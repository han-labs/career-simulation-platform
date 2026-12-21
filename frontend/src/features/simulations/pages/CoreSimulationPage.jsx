import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowLeft, Check, CheckCircle2, Circle, ClipboardCheck, Clock3, ExternalLink, FileText, Info, LockKeyhole, ShieldAlert, ShieldCheck, Timer, Upload } from 'lucide-react'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import { apiRequest, API_BASE_URL } from '../../../shared/api/httpClient.js'
import { command, draftKey, localized, readDraft, writeDraft } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import SubmissionConfirmationDialog from '../components/SubmissionConfirmationDialog.jsx'
import TaskRichText from '../components/TaskRichText.jsx'
import JobDetailView from '../components/JobDetailView.jsx'
import JobApplyModal from '../components/JobApplyModal.jsx'
import { taskReferenceMaterials } from '../data/referenceMaterials.js'
import { cvLibrary, ownCandidate, savedExperiences } from '../../profiles/profileApi.js'
import useProfileRead from '../../profiles/useProfileRead.js'
import Dialog from '../../../shared/ui/Dialog.jsx'
import Button from '../../../shared/ui/Button.jsx'
import AuthPromptDialog from '../../../shared/ui/AuthPromptDialog.jsx'
import StatusStateView from '../../../shared/ui/StatusStateView.jsx'
import useAttemptIntegrity from './useAttemptIntegrity.js'

function choiceDefinition(task, d) { const properties = d.validationConfig?.jsonSchema?.properties; return task.taskType === 'QUIZ' && properties && Object.keys(properties).length > 0 && Object.values(properties).every(p => p.type === 'string' && Array.isArray(p.enum)) }
function resourceLink(resource) { return resource.fileAssetId ? `${API_BASE_URL}/v2/files/${resource.fileAssetId}/download?useType=TASK_RESOURCE&useId=${resource.id}` : resource.externalUrl }
function requiredFormat(definition, t) {
  const formats = { TEXT: t('Text response'), URL: t('Web link'), JSON: t('JSON document'), FILE: t('File upload') }
  return `${formats[definition.format] || definition.format} · ${t(definition.required ? 'Required' : 'Optional')}`
}
function allowedFileFormats(mimeTypes) {
  const labels = {
    'text/plain': 'TXT/PY',
    'application/pdf': 'PDF',
    'image/png': 'PNG',
    'image/jpeg': 'JPEG',
    'application/zip': 'ZIP',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
  }
  return mimeTypes.map(mime => labels[mime] ?? mime).join(', ')
}
function definitionHasValue(definition, value) {
  if (!definition.required) return true
  if (!value) return false
  if (definition.format === 'TEXT') return Boolean(value.contentText?.trim()) && (!definition.validationConfig?.maxLength || value.contentText.length <= definition.validationConfig.maxLength)
  if (definition.format === 'URL') {
    try { return ['http:', 'https:'].includes(new URL(value.contentUrl).protocol) } catch { return false }
  }
  if (definition.format === 'FILE') return Boolean(value.fileAssetId)
  if (definition.format === 'JSON') {
    if (value.contentJson) {
      const required = definition.validationConfig?.jsonSchema?.required ?? []
      return required.every(name => value.contentJson[name] !== undefined && value.contentJson[name] !== '')
    }
    try { return Boolean(value.jsonText?.trim()) && JSON.parse(value.jsonText) !== null } catch { return false }
  }
  return false
}
function readableObjectives(value) {
  if (typeof value !== 'string' || !value.trim()) return { items: [], text: '' }
  const document = new DOMParser().parseFromString(value, 'text/html')
  const items = [...document.body.querySelectorAll('li')].map(item => {
    const copy = item.cloneNode(true)
    copy.querySelectorAll('ul, ol').forEach(list => list.remove())
    return copy.textContent.replace(/\s+/g, ' ').trim()
  }).filter(Boolean)
  return items.length ? { items, text: '' } : { items: [], text: document.body.textContent.trim() }
}
function wistiaEmbed(value) {
  return typeof value === 'string' && /^https:\/\/fast\.wistia\.(net|com)\/embed\/iframe\/[A-Za-z0-9]+$/.test(value) ? value : null
}
function parseScreeningQuestions(task) {
  if (task?.taskType !== 'SCREENING_QUIZ' || typeof task.instructions !== 'string') return null
  try {
    const parsed = JSON.parse(task.instructions)
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null
  } catch {
    return null
  }
}
function formatElapsed(seconds) {
  const mins = String(Math.floor(seconds / 60)).padStart(2, '0')
  const secs = String(seconds % 60).padStart(2, '0')
  return `${mins}:${secs}`
}
export default function CoreSimulationPage() {
  const { t, locale } = useI18n(), { slug } = useParams(), [search, setSearch] = useSearchParams()
  const navigate = useNavigate()
  const role = useOutletContext()?.role
  const enrollmentId = search.get('enrollment')
  const [catalog, setCatalog] = useState(null), [loadedEnrollment, setEnrollment] = useState(null), [owner, setOwner] = useState(null)
  const enrollment = loadedEnrollment?.id === enrollmentId ? loadedEnrollment : null
  const [taskId, setTaskId] = useState(null), [submission, setSubmission] = useState(null), [values, setValues] = useState({})
  const [released, setReleased] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const [confirmFinal, setConfirmFinal] = useState(false), [detailRetry, setDetailRetry] = useState(0)
  const [loadedResults, setResults] = useState({ status: 'idle', data: null })
  const results = loadedResults.enrollmentId === enrollment?.id ? loadedResults : { status: 'idle', data: null }
  const completion = results.status === 'ready' ? results.data?.completion : null
  const [resultsRetry, setResultsRetry] = useState(0)
  const [accessDenied, setAccessDenied] = useState(false)
  const [requiresSignIn, setRequiresSignIn] = useState(false)
  const [applyModal, setApplyModal] = useState(null)
  const [existingState, setExistingState] = useState({ versionId: null, item: null })
  const [bookmarkAuthOpen, setBookmarkAuthOpen] = useState(false)
  const closeApplyModal = useCallback(() => setApplyModal(null), [])
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [fallbackStartState, setFallbackStartState] = useState({ id: null, ms: null })
  const [retakeConflictMsg, setRetakeConflictMsg] = useState('')
  useEffect(() => {
    if (!enrollmentId) return undefined
    const timer = setInterval(() => {
      setElapsedSeconds(s => s + 1)
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [enrollmentId])
  const savedList = useProfileRead(role === 'STUDENT' && !enrollmentId ? savedExperiences : null)
  const isSaved = Array.isArray(savedList.data) && savedList.data.some(item => item.id === catalog?.id)
  useEffect(() => { let active = true
    const request = enrollmentId ? Promise.all([apiRequest('/v2/me'), apiRequest(`/v2/enrollments/${enrollmentId}`)]) : apiRequest(`/v2/scenarios/${encodeURIComponent(slug)}`).then(c => [null, c])
    request.then(([me, data]) => { if (!active) return; setRequiresSignIn(false); if (me) { setAccessDenied(false); setOwner(me.id); setEnrollment(data); setFallbackStartState(prev => (prev.id === data.id ? prev : { id: data.id, ms: Date.now() })); setTaskId(data.progression?.find(p => p.accessible && !p.reviewed)?.taskId ?? data.tasks[0]?.id) } else { setCatalog(data) } }).catch(e => { if (active) { setRequiresSignIn(e.status === 401); setAccessDenied(Boolean(enrollmentId && [403, 404].includes(e.status))); setError(enrollmentId ? [403, 404].includes(e.status) ? 'You do not have permission to view these job experience results.' : e.message : [403, 404].includes(e.status) ? 'This job experience is unavailable.' : 'Job experience details could not be loaded. Please try again.') } })
    return () => { active = false }
  }, [slug, enrollmentId, detailRetry])
  useEffect(() => {
    const versionId = catalog?.scenarioVersionId
    if (role !== 'STUDENT' || enrollmentId || !versionId) {
      return undefined
    }
    let active = true
    apiRequest(`/v2/enrollments?scenarioVersionId=${encodeURIComponent(versionId)}&limit=5`)
      .then(data => {
        if (!active) return
        const items = Array.isArray(data) ? data : (data?.items ?? [])
        setExistingState({
          versionId,
          item: items.find(item => item.scenarioVersionId === versionId) ?? items[0] ?? null,
        })
      })
      .catch(() => { if (active) setExistingState({ versionId, item: null }) })
    return () => { active = false }
  }, [role, enrollmentId, catalog?.scenarioVersionId])
  const existingEnrollment =
    role === 'STUDENT' && !enrollmentId && catalog?.scenarioVersionId && existingState.versionId === catalog.scenarioVersionId
      ? existingState.item
      : null
  useEffect(() => { if (!owner || !enrollmentId || !taskId) return; let active = true
    apiRequest(`/v2/enrollments/${enrollmentId}/tasks/${taskId}/submission`).then(s => {
      if (!active) return; setSubmission(s); setReleased(null)
      const local = readDraft(draftKey(owner, 'task', `${enrollmentId}_${taskId}`))
      const saved = Object.fromEntries(s.items.map(i => [i.definitionId, i.contentJson ? { ...i, jsonText: JSON.stringify(i.contentJson, null, 2) } : i]))
      setValues(s.status === 'FINAL' ? saved : { ...saved, ...local?.values })
    }).catch(e => { if (active) setError(e.message) }); return () => { active = false }
  }, [owner, enrollmentId, taskId])
  useEffect(() => {
    if (!enrollment || !owner) return
    let active = true
    apiRequest(`/v2/enrollments/${enrollment.id}/results`).then(data => {
      if (active) setResults({ enrollmentId: enrollment.id, status: 'ready', data })
    }).catch(e => { if (active) setResults({ enrollmentId: enrollment.id, status: [403, 404].includes(e.status) ? 'denied' : 'error', data: null }) })
    return () => { active = false }
  }, [enrollment, owner, resultsRetry])
  const progression = enrollment?.progression ?? []
  const orderedTasks = [...(enrollment?.tasks ?? [])].sort((a, b) => a.position - b.position)
  const task = orderedTasks.find(task => task.id === taskId), locked = submission?.status === 'FINAL'
  const metadata = enrollment?.metadata ?? catalog?.metadata
  const isRecruitment = metadata?.experienceMode === 'RECRUITMENT' || enrollment?.progressionMode === 'RECRUITMENT'
  const restricted = metadata?.researchAllowed === false
  const closedBookPolicy = enrollment?.closedBookPolicy ?? metadata?.closedBookPolicy ?? null
  const closedBookLimitMinutes = Number(closedBookPolicy?.timeLimitMinutes ?? metadata?.estimatedMinutes) || 45
  const maxInterruptions = Number(closedBookPolicy?.maxInterruptions) || 3
  const deadlineMs = (() => {
    if (!restricted || !enrollment) return null
    if (enrollment.deadlineAt) {
      const parsed = Date.parse(enrollment.deadlineAt)
      if (!Number.isNaN(parsed)) return parsed
    }
    const anchorStr = enrollment.startedAt || enrollment.enrolledAt
    if (anchorStr) {
      const anchor = Date.parse(anchorStr)
      if (!Number.isNaN(anchor)) return anchor + closedBookLimitMinutes * 60_000
    }
    if (fallbackStartState.id === enrollment.id && fallbackStartState.ms) {
      return fallbackStartState.ms + closedBookLimitMinutes * 60_000
    }
    return null
  })()
  const remainingSeconds = deadlineMs != null ? Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000)) : null
  const isTimeExpired = Boolean(restricted && !locked && remainingSeconds === 0)
  const dismissFinal = useCallback(() => setConfirmFinal(false), [])
  const resumeAttempt = useRef(null)
  const integrity = useAttemptIntegrity({
    owner, enrollmentId: enrollment?.id, taskId: task?.id, restricted,
    editing: Boolean(task && !locked && !isTimeExpired && (submission || !progression.find(progress => progress.taskId === task.id)?.finalized)),
    onPause: dismissFinal,
    initialInterruptionCount: enrollment?.interruptionCount ?? 0,
  })
  const interruptionExceeded = Boolean(restricted && integrity.interruptionCount > maxInterruptions)
  const key = owner && taskId && draftKey(owner, 'task', `${enrollmentId}_${taskId}`)
  const canFinalize = Boolean(submission && !locked && task?.definitions.every(definition => definitionHasValue(definition, values[definition.id])))
  function selectTask(id) {
    if (busy || id === taskId) return
    if (progression.find(p => p.taskId === id)?.accessible === false) { setNotice(''); setError('Please confirm your self-review before continuing.'); return }
    setTaskId(id); setSubmission(null); setReleased(null); setValues({}); setError(''); setNotice('')
  }
  function taskStatus(item) {
    const progress = progression.find(p => p.taskId === item.id)
    const saved = results.data?.tasks?.find(p => p.taskId === item.id)
    return progress?.accessible === false ? 'Locked' : progress?.reviewed || saved?.reviewedAt ? 'Self-review recorded' : progress?.finalized || saved?.status === 'FINAL' ? 'Final submission' : saved?.status === 'DRAFT' ? 'Draft' : 'Not started'
  }
  function statusIcon(status) {
    if (status === 'Locked') return <LockKeyhole aria-hidden="true" />
    if (status === 'Self-review recorded' || status === 'Final submission') return <Check aria-hidden="true" />
    if (status === 'Draft') return <Clock3 aria-hidden="true" />
    return <Circle aria-hidden="true" />
  }
  function update(id, value) { if (isTimeExpired) return; const next = { ...values, [id]: { definitionId: id, ...value } }; setValues(next); writeDraft(key, { ...readDraft(key), values: next }); setNotice('Local draft. Save to keep it on the server.') }
  function toEnrollBody(submission) {
    if (!submission) return {}
    if (typeof submission === 'string') return { cvId: submission }
    return submission
  }
  async function start(version, submission) {
    const enrollment = await command(`/v2/scenario-versions/${version}/enrollments`, toEnrollBody(submission))
    setExistingState({ versionId: version, item: enrollment })
    if (metadata?.experienceMode === 'CV_ONLY' || enrollment?.metadata?.experienceMode === 'CV_ONLY') {
      closeApplyModal()
      navigate(`/simulations/${encodeURIComponent(slug)}/results?enrollment=${encodeURIComponent(enrollment.id)}`)
      return
    }
    setEnrollment(enrollment)
    setTaskId(enrollment.tasks[0]?.id)
    setSearch({ enrollment: enrollment.id })
  }
  async function enroll(selection) {
    setBusy(true)
    setError('')
    setRetakeConflictMsg('')
    try {
      if (selection?.version) {
        if (selection.version !== catalog.scenarioVersionId) return
        await start(selection.version, selection.payload ?? selection.id)
        closeApplyModal()
      } else {
        const [me, cvs, profile] = await Promise.all([
          apiRequest('/v2/me'),
          apiRequest(cvLibrary),
          apiRequest(ownCandidate).catch(() => null),
        ])
        setOwner(me.id)
        setApplyModal({
          version: catalog.scenarioVersionId,
          user: me,
          profile,
          cvs: Array.isArray(cvs) ? cvs : [],
          resubmit: Boolean(selection?.resubmit),
        })
      }
    } catch (e) {
      if (e.status === 401) {
        try { sessionStorage.setItem('careersim_pending_simulation_path', `/simulations/${encodeURIComponent(slug)}`) } catch { /* Login remains available when tab storage is blocked. */ }
        navigate('/account')
      } else if (e.status === 409) {
        closeApplyModal()
        setRetakeConflictMsg(e.message || t('This Closed-Book assessment allows limited attempts.'))
      } else {
        closeApplyModal()
        setError(e.message)
      }
    } finally { setBusy(false) }
  }
  async function saveForLater(submission) {
    setBusy(true)
    setError('')
    setRetakeConflictMsg('')
    try {
      const saved = await command(`/v2/scenario-versions/${catalog.scenarioVersionId}/enrollments`, toEnrollBody(submission))
      setExistingState({ versionId: catalog.scenarioVersionId, item: saved })
      closeApplyModal()
      navigate('/dashboard?tab=activity')
    } catch (e) {
      closeApplyModal()
      if (e.status === 409) {
        setRetakeConflictMsg(e.message || t('This Closed-Book assessment allows limited attempts.'))
      } else {
        setError(e.message)
      }
    } finally { setBusy(false) }
  }
  async function bookmark() {
    if (role !== 'STUDENT') {
      setBookmarkAuthOpen(true)
      return
    }
    setBusy(true)
    setError('')
    try {
      await apiRequest(savedExperiences + '/' + catalog.id, { method: isSaved ? 'DELETE' : 'PUT' })
      const current = Array.isArray(savedList.data) ? savedList.data : []
      savedList.update(isSaved ? current.filter(item => item.id !== catalog.id) : [...current, catalog])
    } catch (err) {
      if (err?.status === 401) setBookmarkAuthOpen(true)
      else setError(err.message)
    } finally { setBusy(false) }
  }
  async function upload(id, file, maxBytes) {
    if (!file || !integrity.canEdit()) return
    if (file.size > maxBytes) { setError('The selected file exceeds the 10 MiB limit.'); return }
    setBusy(true); setError('')
    try { const body = new FormData(); body.set('file', file); const asset = await apiRequest('/v2/files', { method: 'POST', body }); update(id, { fileAssetId: asset.id }) }
    catch (e) { setError(e.status === 413 ? 'The selected file exceeds the 10 MiB limit.' : e.message) }
    finally { setBusy(false) }
  }
  async function save(finalizing) {
    if (!integrity.canEdit() && !(finalizing && isTimeExpired)) return
    setBusy(true); setError(''); setRequiresSignIn(false)
    try {
      const items = Object.values(values).map(({ jsonText, ...item }) => jsonText === undefined ? item : { definitionId: item.definitionId, contentJson: JSON.parse(jsonText) })
      const base = `/v2/enrollments/${enrollmentId}/tasks/${taskId}/submission`
      let body = { items }
      if (finalizing) { const requestId = readDraft(key)?.requestId ?? crypto.randomUUID(); writeDraft(key, { values, requestId }); body = { items, requestId } }
      const s = await command(finalizing ? `${base}/finalize` : base, body, submission.revision, finalizing ? 'POST' : 'PUT')
      setSubmission(s); setNotice('Saved on the server.')
      const updatedEnrollment = await apiRequest(`/v2/enrollments/${enrollmentId}`)
      setEnrollment(updatedEnrollment); setResultsRetry(value => value + 1)
      if (finalizing && isRecruitment && updatedEnrollment?.completionId) {
        navigate(`/simulations/${encodeURIComponent(slug)}/results?enrollment=${encodeURIComponent(enrollmentId)}`)
      }
    } catch (e) {
      const revisionConflict = e.status === 409 && e.code === 'CONFLICT'
      setRequiresSignIn(e.status === 401)
      setError(e.status === 422 || e instanceof SyntaxError ? 'Please complete the required task response before submitting.' : revisionConflict ? 'The server has a newer version of this task. Your local work is preserved.' : e.code === 'FINAL_SUBMISSION_LOCKED' ? e.message : finalizing ? 'Your submission could not be confirmed. Please try again.' : e.message)
      if (revisionConflict) {
        try {
          const latest = await apiRequest(`/v2/enrollments/${enrollmentId}/tasks/${taskId}/submission`)
          setSubmission(latest)
          setNotice('The latest server revision was loaded. Review your preserved work and try again.')
        } catch { setNotice('Your draft is preserved. Reload the attempt before retrying a conflict.') }
      } else setNotice('Your work is preserved locally. Review the error and try again.')
    } finally { setBusy(false) }
  }
  const resources = taskReferenceMaterials(metadata, task, locked).filter(resource => !restricted || resource.fileAssetId)
  const learningObjectives = readableObjectives(metadata ? localized(metadata, locale, 'learningObjectives') : '')
  const screeningQuestions = parseScreeningQuestions(task)
  const hasUnsavedLocal = notice === 'Local draft. Save to keep it on the server.'
  void wistiaEmbed(catalog?.media?.overviewVideoUrl)
  return <main className={`feature-page core-flow${enrollment ? ' core-simulation-page' : ' section-shell core-simulation-public'}`}>
    {enrollment && (
      <div className="core-simulation-page__topbar">
        <button
          type="button"
          className="core-simulation-exit-btn"
          onClick={() => {
            if (hasUnsavedLocal && !window.confirm(t('You have unsaved local changes. Exit anyway?'))) return
            navigate('/simulations')
          }}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t('Exit')}</span>
        </button>
        <span className="core-simulation-page__topbar-title">
          {[localized(metadata, locale, 'targetRole') || localized(metadata, locale, 'title'), catalog?.enterpriseName].filter(Boolean).join(' · ')}
        </span>
        <span className="core-simulation-page__topbar-status">
          {restricted && (
            <span className={`job-detail-pill ${interruptionExceeded ? 'core-closed-book-pill--danger' : 'core-closed-book-pill'}`}>
              <ShieldCheck size={14} aria-hidden="true" />
              <span>{t('Closed-Book Active')} · {t('Interruptions')}: {integrity.interruptionCount}</span>
            </span>
          )}
          <span className="job-detail-pill">{hasUnsavedLocal ? t('Local draft') : t('Saved')}</span>
          <span
            className={`job-detail-pill${
              restricted && remainingSeconds != null
                ? remainingSeconds < 60
                  ? ' core-timer-pill--danger'
                  : remainingSeconds < 300
                    ? ' core-timer-pill--warning'
                    : ''
                : ''
            }`}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            <Timer size={14} aria-hidden="true" />
            <span>
              {restricted && remainingSeconds != null
                ? `${t('Remaining')}: ${formatElapsed(remainingSeconds)}`
                : formatElapsed(elapsedSeconds)}
            </span>
          </span>
        </span>
      </div>
    )}
    {!metadata && error ? (
      <StatusStateView
        variant={requiresSignIn ? 'unauthorized' : accessDenied ? 'forbidden' : error === 'This job experience is unavailable.' ? 'not-found' : 'error'}
        eyebrow={requiresSignIn ? '401' : accessDenied ? '403' : undefined}
        isAlert
        title={t(requiresSignIn ? 'Sign in required' : accessDenied ? 'Access restricted' : 'Something needs your attention')}
        description={t(error)}
        primaryAction={requiresSignIn
          ? { label: t('Sign in'), to: '/account' }
          : accessDenied
            ? { label: t('Return to my job experience history'), to: '/dashboard' }
            : !enrollmentId && error === 'Job experience details could not be loaded. Please try again.'
              ? { label: t('Try again'), onClick: () => { setError(''); setCatalog(null); setDetailRetry(value => value + 1) } }
              : { label: t('Browse more jobs'), to: '/simulations' }}
        secondaryAction={requiresSignIn || accessDenied
          ? { label: t('Browse more jobs'), to: '/simulations' }
          : { label: t('Back to home'), to: '/' }}
        compact
      />
    ) : (
      <>
        {retakeConflictMsg && (
          <div className="core-feedback core-feedback--warning" role="alert">
            <ShieldAlert aria-hidden="true" />
            <div style={{ display: 'grid', gap: 8 }}>
              <div>
                <strong>{t('Closed-Book attempt limit reached')}</strong>
                <p>{retakeConflictMsg}</p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {existingEnrollment?.id && (
                  <Link
                    className="cs-button cs-button--secondary"
                    to={`/simulations/${encodeURIComponent(slug)}/results?enrollment=${encodeURIComponent(existingEnrollment.id)}`}
                  >
                    {t('View existing submission')}
                  </Link>
                )}
                <Link className="cs-button cs-button--quiet" to="/dashboard?tab=activity">
                  {t('View in Activity')}
                </Link>
              </div>
            </div>
          </div>
        )}
        {interruptionExceeded && (
          <div className="core-feedback core-feedback--error core-integrity-exceeded-banner" role="alert">
            <ShieldAlert aria-hidden="true" />
            <div>
              <strong>{t('Integrity warning threshold exceeded')}</strong>
              <p>
                {`${t('Warning: Interruption limit exceeded')} (${integrity.interruptionCount}/${maxInterruptions}). ${t('Your attempt integrity flag will be highlighted to HR.')}`}
              </p>
            </div>
          </div>
        )}
        {isTimeExpired && (
          <div className="core-feedback core-feedback--warning" role="alert">
            <Clock3 aria-hidden="true" />
            <div>
              <strong>{t('Time limit reached')}</strong>
              <p>{t('Time limit reached. Please review and submit your saved work.')}</p>
            </div>
          </div>
        )}
        {error && <div className="core-feedback core-feedback--error" role="alert"><AlertCircle aria-hidden="true" /><div><strong>{t('Something needs your attention')}</strong><p>{t(error)} {requiresSignIn && <Link to="/account">{t('Sign in')}</Link>}</p></div></div>}
        {integrity.violationNotice && (
          <div className="core-feedback core-feedback--warning" role="status">
            <ShieldAlert aria-hidden="true" />
            <div>
              <strong>{t('Closed-Book protection')}</strong>
              <p>{t(integrity.violationNotice)}</p>
            </div>
          </div>
        )}
        {notice && <div className="core-feedback core-feedback--status" role="status"><Info aria-hidden="true" /><div><strong>{t('Progress update')}</strong><p>{t(notice)}</p></div></div>}
        {!metadata && !error && <p>{t('Loading job experience...')}</p>}
      </>
    )}
    {!enrollment && catalog && (
      <JobDetailView
        key={catalog.id}
        catalog={catalog}
        metadata={metadata}
        existingEnrollment={existingEnrollment}
        savedList={savedList}
        isSaved={isSaved}
        isAuthenticated={role === 'STUDENT' || Boolean(savedList.data)}
        canBookmark={!role || role === 'STUDENT'}
        role={role}
        busy={busy}
        onApply={() => {
          if (existingEnrollment?.status === 'COMPLETED') {
            navigate(`/simulations/${encodeURIComponent(slug)}/results?enrollment=${encodeURIComponent(existingEnrollment.id)}`)
            return
          }
          if (existingEnrollment?.id) {
            navigate(`/simulations/${encodeURIComponent(slug)}?enrollment=${encodeURIComponent(existingEnrollment.id)}`)
            return
          }
          enroll()
        }}
        onReapply={() => enroll({ resubmit: true })}
        onBookmark={bookmark}
      />
    )}
    {enrollment && <div className="core-simulation-layout">
      <aside className="core-task-sidebar" aria-label={t('Job experience tasks')}>
        <div className="core-task-sidebar__brand"><span aria-hidden="true">JV</span><div><strong>{localized(metadata, locale, 'title')}</strong><small>{localized(metadata, locale, 'targetRole') || t('Job Experience')}</small></div></div>
        <nav aria-label={t('Ordered task list')}>{orderedTasks.map((item, index) => { const status = taskStatus(item); const isQuiz = item.taskType === 'SCREENING_QUIZ'; return <button key={item.id} type="button" className={item.id === taskId ? 'is-active' : ''} disabled={busy || status === 'Locked'} aria-label={`${index + 1}. ${isQuiz ? t('Quick quiz for HR') : localized(item, locale, 'title')} — ${t(status)}`} aria-current={item.id === taskId ? 'step' : undefined} onClick={() => selectTask(item.id)}><span className={`core-task-status core-task-status--${status.toLowerCase().replaceAll(' ', '-')}`}>{isQuiz ? <ClipboardCheck aria-hidden="true" /> : statusIcon(status)}</span><span><small>{isQuiz ? t('Quick quiz for HR') : `${t('Task')} ${index + 1}`}</small><strong>{isQuiz ? t('Quick quiz for HR') : localized(item, locale, 'title')}</strong><em>{t(status)}</em></span></button>})}</nav>
      </aside>
      <section
        className="core-task-main"
        aria-label={t('Task workspace')}
        onPaste={integrity.handlePaste}
        onCopy={integrity.handleCopyCut}
        onCut={integrity.handleCopyCut}
        onContextMenu={integrity.handleContextMenu}
      >
      {task && <>
        <header className="core-task-header"><div><p>{task.taskType === 'SCREENING_QUIZ' ? t('Quick quiz for HR') : `${t('Task')} ${orderedTasks.findIndex(item => item.id === task.id) + 1} / ${orderedTasks.length}`}</p><h1>{task.taskType === 'SCREENING_QUIZ' ? t('Quick quiz for HR') : localized(task, locale, 'title')}</h1></div></header>
        {task.taskType === 'SCREENING_QUIZ' ? (
          <div className="wizard-info-box" style={{ marginBottom: 16 }}>
            {t('A few quick questions to help HR know your availability and preferences before scheduling an interview (not graded).')}
          </div>
        ) : (
          <>
            <section className={`core-task-section${restricted ? ' core-closed-book-prompt' : ''}`} aria-labelledby="task-background-heading"><p className="core-eyebrow">{t('Task overview')}</p><h2 id="task-background-heading">{t('Here is the background information on your task')}</h2><div className="core-background-grid"><article><span className="core-section-icon" aria-hidden="true"><FileText /></span><div><h3>{t("What you'll learn")}</h3>{learningObjectives.items.length ? <ul className="core-compact-list">{learningObjectives.items.map((objective, index) => <li key={`${index}_${objective}`}>{objective}</li>)}</ul> : <p>{learningObjectives.text}</p>}</div></article><article><span className="core-section-icon" aria-hidden="true"><CheckCircle2 /></span><div><h3>{t("What you'll do")}</h3><TaskRichText allowLinks={!restricted} value={localized(task, locale, 'workplaceContext')} /></div></article></div></section>
            <section className={`core-task-section${restricted ? ' core-closed-book-prompt' : ''}`} aria-labelledby="task-instructions-heading"><p className="core-eyebrow">{t('Instructions')}</p><h2 id="task-instructions-heading">{t('Here is your task')}</h2><TaskRichText allowLinks={!restricted} className="core-task-instructions" value={localized(task, locale, 'instructions')} /></section>
            <section className={`core-task-section${restricted ? ' core-closed-book-prompt' : ''}`} aria-labelledby="task-resources-heading"><p className="core-eyebrow">{t('Reference material')}</p><h2 id="task-resources-heading">{t('Resources')}</h2><div className="core-resource-list">{resources.map(r => <a key={r.id} href={resourceLink(r)} download={restricted || undefined} target={restricted ? undefined : '_blank'} rel="noreferrer"><FileText aria-hidden="true" /><span><strong>{t(r.title)}</strong><small>{r.externalUrl ? `${t('Reference source')} · ` : ''}{t(restricted ? 'Download attachment' : 'Opens in a new tab')}</small></span>{!restricted && <ExternalLink aria-hidden="true" />}</a>)}</div>{!resources.length && <p>{t('No resources are available for this task.')}</p>}</section>
          </>
        )}
        {submission && <section className="core-task-section core-submission" aria-labelledby="task-submission-heading"><p className="core-eyebrow">{t('Required work')}</p><h2 id="task-submission-heading">{task.taskType === 'SCREENING_QUIZ' ? t('Your responses') : t('Your submission')}</h2><p>{t('Save draft keeps your work editable. Final submission locks this task.')}</p><form onSubmit={e => { e.preventDefault(); if (!busy && !locked && (integrity.canEdit() || isTimeExpired)) setConfirmFinal(true) }}><fieldset disabled={busy || locked || integrity.blocked || isTimeExpired}>
          {task.definitions.map(d => { const allowedMimeTypes = Array.isArray(d.validationConfig?.allowedMimeTypes) && d.validationConfig.allowedMimeTypes.length ? d.validationConfig.allowedMimeTypes : null; return <div className="core-deliverable" key={d.id} role="group" aria-label={t(d.name)}><span><strong>{t(d.name)}</strong><small>{requiredFormat(d, t)}</small></span>
            {d.format === 'TEXT' && <textarea aria-label={`${t(d.name)} ${d.required ? '*' : t('(optional)')}`} value={values[d.id]?.contentText ?? ''} maxLength={d.validationConfig.maxLength} onChange={e => update(d.id, { contentText: e.target.value })} />}
            {d.format === 'URL' && <input type="url" aria-label={`${t(d.name)} ${d.required ? '*' : t('(optional)')}`} value={values[d.id]?.contentUrl ?? ''} onChange={e => update(d.id, { contentUrl: e.target.value })} />}
            {d.format === 'JSON' && screeningQuestions && (
              <div className="core-quiz-list">
                {screeningQuestions.map((q, qIdx) => {
                  const keyName = q.id || `q${qIdx + 1}`
                  const currentVal = values[d.id]?.contentJson?.[keyName] ?? ''
                  return (
                    <fieldset key={keyName} className="core-quiz-card">
                      <legend className={`core-quiz-legend${restricted ? ' core-closed-book-prompt' : ''}`}>
                        {t(q.question)} {q.required ? '*' : t('(optional)')}
                      </legend>
                      {q.type === 'SINGLE_CHOICE' && q.options?.length ? (
                        <div className="core-quiz-options">
                          {q.options.map(opt => {
                            const selectedOpt = currentVal === opt
                            return (
                              <label
                                key={opt}
                                className={`core-quiz-option-card${selectedOpt ? ' is-selected' : ''}`}
                              >
                                <input
                                  type="radio"
                                  name={`screening-${keyName}`}
                                  value={opt}
                                  checked={selectedOpt}
                                  onChange={() => update(d.id, { contentJson: { ...values[d.id]?.contentJson, [keyName]: opt } })}
                                />
                                <span>{t(opt)}</span>
                              </label>
                            )
                          })}
                        </div>
                      ) : (
                        <textarea
                          className="core-quiz-textarea"
                          rows={2}
                          aria-label={t(q.question)}
                          required={q.required}
                          value={currentVal}
                          onChange={e => update(d.id, { contentJson: { ...values[d.id]?.contentJson, [keyName]: e.target.value } })}
                        />
                      )}
                    </fieldset>
                  )
                })}
              </div>
            )}
            {d.format === 'JSON' && !screeningQuestions && choiceDefinition(task, d) && <fieldset><legend>{t(d.name)}</legend>{Object.entries(d.validationConfig.jsonSchema.properties).map(([name, schema]) => <label key={name}>{t(name)}<select required={d.validationConfig.jsonSchema.required?.includes(name)} value={values[d.id]?.contentJson?.[name] ?? ''} onChange={e => update(d.id, { contentJson: { ...values[d.id]?.contentJson, [name]: e.target.value } })}><option value="">{t('Select an answer')}</option>{schema.enum?.map(option => <option key={option} value={option}>{t(option)}</option>)}</select></label>)}</fieldset>}
            {d.format === 'JSON' && !screeningQuestions && !choiceDefinition(task, d) && <><textarea aria-label={`${t(d.name)} JSON`} value={values[d.id]?.jsonText ?? ''} onChange={e => update(d.id, { jsonText: e.target.value })} /><small>{JSON.stringify(d.validationConfig.jsonSchema)}</small></>}
            {d.format === 'FILE' && (allowedMimeTypes ? <><small>{t('Allowed formats')}: {allowedFileFormats(allowedMimeTypes)} · {t('Maximum file size')}: 10 MiB</small><span className="core-file-control"><Upload aria-hidden="true" /><input type="file" aria-label={`${t(d.name)} ${d.required ? '*' : t('(optional)')}`} accept={allowedMimeTypes.join(',')} onChange={e => upload(d.id, e.target.files[0], d.validationConfig.maxBytes)} /></span><span>{values[d.id]?.fileAssetId ? t('File uploaded') : t('No file selected')}</span></> : <p role="alert">{t('This task has an invalid file-upload configuration. Please contact the administrator.')}</p>)}
            {!d.required && values[d.id] && <button type="button" onClick={() => { const next = { ...values }; delete next[d.id]; setValues(next); writeDraft(key, { ...readDraft(key), values: next }) }}>{t('Remove optional item')}</button>}
          </div> })}
        </fieldset>
          <div className="core-submission__actions"><button className="button button--secondary" type="button" disabled={busy || locked || integrity.blocked || isTimeExpired} onClick={() => save(false)}>{t('Save draft')}</button>{canFinalize && <button className="button" type="submit" disabled={busy || locked || integrity.blocked}>{task.taskType === 'SCREENING_QUIZ' ? t('Complete & send to recruiter') : t('Submit task')}</button>}</div>
          {!locked && !canFinalize && <p className="core-submission__hint">{t('Complete all required deliverables to submit this task as final.')}</p>}
        </form>{locked && <div className="core-submission-complete"><CheckCircle2 aria-hidden="true" /><span><strong>{t('Submission complete')}</strong><small>{t('Final work is read only.')}</small></span></div>}</section>}
        {!isRecruitment && submission?.quizResult && <p>{t('Quiz score')}: {submission.quizResult.correct}/{submission.quizResult.total} · {t('Completion does not depend on this score.')}</p>}
        {!isRecruitment && <section className="core-task-section core-example-answer" aria-labelledby="model-answer-heading"><p className="core-eyebrow">{t('Self-review')}</p><h2 id="model-answer-heading">{t('Example answer')}</h2>{!locked && <p><LockKeyhole aria-hidden="true" /> {t('Finalize this task before viewing its model answer.')}</p>}{locked && !released && <><p>{t('Your final work is locked. Open the reviewed answer when you are ready to compare approaches.')}</p><button className="button button--secondary" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { setReleased(await apiRequest(`/v2/enrollments/${enrollmentId}/tasks/${taskId}/model-answer`)) } catch (e) { setError(e.message) } finally { setBusy(false) } }}>{t('View model answer')}</button></>}{released && <article><TaskRichText allowLinks={!restricted} value={released.answer ? localized(released.answer, locale, 'content') : t('No model answer was provided.')} /><div className="core-resource-list">{released.resources.filter(r => !restricted || r.fileAssetId).map(r => <a key={r.id} href={resourceLink(r)} download={restricted || undefined} target={restricted ? undefined : "_blank"} rel="noreferrer"><FileText aria-hidden="true" /><span><strong>{t(r.title)}</strong><small>{t(restricted ? 'Download attachment' : 'Opens in a new tab')}</small></span>{!restricted && <ExternalLink aria-hidden="true" />}</a>)}</div></article>}{locked && enrollment.progressionMode === 'ORDERED_SELF_REVIEW' && <div className="core-self-review-actions"><p>{t(submission.reviewedAt ? 'Self-review recorded. The next task is available.' : 'Compare your work with the example, then confirm self-review to unlock the next task.')}</p><button className="button" disabled={busy || Boolean(submission.reviewedAt)} onClick={async () => { setBusy(true); setError(''); setNotice(''); try { const reviewed = await command(`/v2/enrollments/${enrollmentId}/tasks/${taskId}/self-review`, {}); setSubmission(reviewed); setEnrollment(await apiRequest(`/v2/enrollments/${enrollmentId}`)); setResultsRetry(value => value + 1); setNotice('Self-review recorded. The next task is now available.') } catch (e) { setError(e.message) } finally { setBusy(false) } }}>{t(submission.reviewedAt ? 'Self-review recorded' : 'Confirm self-review')}</button></div>}</section>}
        <nav className="core-task-footer" aria-label={t('Task navigation')}><button className="button button--secondary" type="button" disabled={busy || orderedTasks[0]?.id === taskId} onClick={() => selectTask(orderedTasks[orderedTasks.findIndex(item => item.id === taskId) - 1].id)}>{t('Previous')}</button><button className="button" type="button" disabled={busy || orderedTasks.at(-1)?.id === taskId} onClick={() => selectTask(orderedTasks[orderedTasks.findIndex(item => item.id === taskId) + 1].id)}>{t('Next task')}</button></nav>
      </>}
      {completion && <section className="core-completion-action" aria-labelledby="complete-simulation-heading"><CheckCircle2 aria-hidden="true" /><div><h2 id="complete-simulation-heading">{t('All required tasks are complete')}</h2><p>{t('Finish the job experience to view your completion record.')}</p></div><button className="button" type="button" onClick={() => navigate(`/simulations/${encodeURIComponent(slug)}/results?enrollment=${encodeURIComponent(enrollmentId)}`)}>{t('View completion record')}</button></section>}
      </section></div>}
    {integrity.blocked && <Dialog title={t(integrity.interrupted ? 'Attempt paused' : 'Restricted attempt')}
      initialFocusRef={resumeAttempt} busy={integrity.pending} closeLabel={t('Leave attempt')} onRequestClose={() => navigate('/dashboard')}
      footer={<Button ref={resumeAttempt} variant="primary" busy={integrity.pending} onClick={integrity.resume}>
        {t(integrity.interrupted ? 'Resume attempt' : 'Enter attempt')}
      </Button>}>
      <p>{t(integrity.interrupted
        ? 'Your draft is preserved. Resume when you are ready to work in this tab.'
        : 'Use this tab and the provided attachments. Browser interruptions are recorded for employer review when you share your work.')}</p>
      <div className="core-closed-book-pledge">
        <strong>{t('Closed-Book Commitment')}</strong>
        <p>{t('Stay inside this tab, type answers directly without external paste, and keep browser developer tools closed. Focus losses and fullscreen exits are logged cleanly for employer review.')}</p>
      </div>
      <p className="cs-caption">{t(integrity.fullscreenAvailable
        ? 'This attempt uses fullscreen.'
        : 'This device uses tab visibility to pause the attempt.')}</p>
      {integrity.error && <p role="alert">{t(integrity.error)}</p>}
    </Dialog>}
    <SubmissionConfirmationDialog open={confirmFinal && !integrity.blocked} title="Submit this task?" message="A final submission becomes read only and cannot be changed." onCancel={() => setConfirmFinal(false)} onConfirm={() => { setConfirmFinal(false); save(true) }} />
    {!enrollment && Boolean(applyModal) && (
      <JobApplyModal
        open
        catalog={catalog}
        metadata={metadata}
        user={applyModal.user}
        initialProfile={applyModal.profile}
        initialCvs={applyModal.cvs}
        existingEnrollment={existingEnrollment}
        isResubmit={Boolean(applyModal.resubmit)}
        busy={busy}
        onClose={closeApplyModal}
        onSaveForLater={saveForLater}
        onStartExperience={payload => enroll({ version: applyModal.version, payload })}
      />
    )}
    <AuthPromptDialog
      open={bookmarkAuthOpen}
      title={t('Sign in to save jobs')}
      description={t('Sign in or create a free candidate account to save this IT job and revisit it later.')}
      returnToPath={`/simulations/${encodeURIComponent(slug)}`}
      onClose={() => setBookmarkAuthOpen(false)}
    />
  </main>
}
