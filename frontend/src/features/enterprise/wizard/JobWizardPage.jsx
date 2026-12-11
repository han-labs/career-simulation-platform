import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Clock3, RotateCcw } from 'lucide-react'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { command } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import WizardStepDetails from './WizardStepDetails.jsx'
import WizardStepExperience from './WizardStepExperience.jsx'
import WizardStepQuiz from './WizardStepQuiz.jsx'
import WizardStepPreview from './WizardStepPreview.jsx'
import {
  buildScenarioDraftPayload,
  createBlankWizardState,
  isWizardDraftPopulated,
  slugify,
  validateStep1,
  validateStep2,
  validateStep3,
  versionToWizardState,
} from './wizardUtils.js'
import './jobWizard.css'

const AUTOSAVE_PREFIX = 'jobvibe_wizard_draft_v1'

function readAutosavedDraft(storageKey) {
  if (!storageKey) return null
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.wizardState) return null
    return parsed
  } catch {
    return null
  }
}

function clearAutosavedDraft(storageKey) {
  if (!storageKey) return
  try {
    localStorage.removeItem(storageKey)
  } catch {
    /* Storage disabled cleanly. */
  }
}

export default function JobWizardPage() {
  const { t, locale } = useI18n()
  const { scenarioId } = useParams()
  const [searchParams] = useSearchParams()
  const requestedVersionId = searchParams.get('version')

  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const [me, setMe] = useState(null)
  const [libraryVersions, setLibraryVersions] = useState([])
  const [editingVersion, setEditingVersion] = useState(null)
  const [wizardState, setWizardState] = useState(() => createBlankWizardState())
  const [publishedInfo, setPublishedInfo] = useState(null)
  const [savedDraftInfo, setSavedDraftInfo] = useState(null)
  const [restoredDraftAt, setRestoredDraftAt] = useState(null)
  const [lastAutosavedAt, setLastAutosavedAt] = useState(null)
  const hasUserEditedRef = useRef(false)
  const serverResetRef = useRef(null)

  const storageKey = me?.id ? `${AUTOSAVE_PREFIX}_${me.id}_${scenarioId || 'new'}` : null

  useEffect(() => {
    const controller = new AbortController()
    hasUserEditedRef.current = false
    Promise.all([
      apiRequest('/v2/me', { signal: controller.signal }),
      apiRequest('/v2/enterprise/scenario-versions', { signal: controller.signal }),
    ])
      .then(([user, versions]) => {
        if (controller.signal.aborted) return
        setMe(user)
        const list = Array.isArray(versions) ? versions : []
        setLibraryVersions(list)
        let baseState = createBlankWizardState()
        if (requestedVersionId || scenarioId) {
          const match =
            (requestedVersionId && list.find(v => v.id === requestedVersionId)) ||
            list.find(v => v.scenarioId === scenarioId && v.status === 'DRAFT') ||
            list.find(v => v.scenarioId === scenarioId)
          if (match) {
            setEditingVersion(match)
            baseState = versionToWizardState(match)
          }
        }
        serverResetRef.current = baseState
        const key = user?.id ? `${AUTOSAVE_PREFIX}_${user.id}_${scenarioId || 'new'}` : null
        const saved = readAutosavedDraft(key)
        const sameVersion = !scenarioId || !requestedVersionId || saved?.versionId === requestedVersionId
        if (saved && sameVersion && isWizardDraftPopulated(saved.wizardState)) {
          setWizardState({ ...createBlankWizardState(), ...saved.wizardState })
          if ([1, 2, 3, 4].includes(saved.step)) setStep(saved.step)
          setRestoredDraftAt(saved.savedAt || new Date().toISOString())
        } else {
          setWizardState(baseState)
          setRestoredDraftAt(null)
        }
      })
      .catch(failure => {
        if (!controller.signal.aborted) {
          setError(failure.message || t('Could not load job wizard.'))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [requestedVersionId, scenarioId, t])

  useEffect(() => {
    if (loading || publishedInfo || !storageKey || !hasUserEditedRef.current) return undefined
    const timer = window.setTimeout(() => {
      if (!isWizardDraftPopulated(wizardState)) return
      const nowIso = new Date().toISOString()
      try {
        localStorage.setItem(storageKey, JSON.stringify({
          step,
          wizardState,
          savedAt: nowIso,
          versionId: editingVersion?.id || requestedVersionId || null,
        }))
        setLastAutosavedAt(nowIso)
      } catch {
        /* Ignore quota / private browsing errors cleanly. */
      }
    }, 400)
    return () => window.clearTimeout(timer)
  }, [editingVersion?.id, loading, publishedInfo, requestedVersionId, step, storageKey, wizardState])

  function updateWizardState(updater) {
    hasUserEditedRef.current = true
    setWizardState(updater)
  }

  function discardAutosavedDraft() {
    clearAutosavedDraft(storageKey)
    hasUserEditedRef.current = false
    setRestoredDraftAt(null)
    setLastAutosavedAt(null)
    setStep(1)
    setWizardState(serverResetRef.current || createBlankWizardState())
  }

  async function persistDraft(forPublish = false, { showCompletion = false } = {}) {
    setBusy(true)
    setError('')
    setSaveNotice('')
    if (forPublish) setSavedDraftInfo(null)
    try {
      const needsResetIds = !editingVersion || editingVersion.status !== 'DRAFT'
      const payload = buildScenarioDraftPayload(
        forPublish ? { ...wizardState, provenanceReviewed: true } : wizardState,
        me?.id,
        { resetTaskIds: needsResetIds },
      )
      let saved
      if (!editingVersion) {
        let slug = wizardState.slug?.trim() || slugify(wizardState.targetRole)
        if (!wizardState.slugTouched && libraryVersions.some(v => v.slug === slug)) {
          slug = `${slug}-${Date.now().toString(36).slice(-4)}`
        }
        saved = await command('/v2/enterprise/scenarios', { slug, draft: payload })
      } else if (editingVersion.status === 'DRAFT') {
        saved = await command(
          `/v2/enterprise/scenario-versions/${editingVersion.id}`,
          payload,
          editingVersion.revision,
          'PUT',
        )
      } else {
        const cloned = await command(
          `/v2/enterprise/scenarios/${editingVersion.scenarioId}/versions`,
          { sourceVersionId: editingVersion.id },
        )
        saved = await command(
          `/v2/enterprise/scenario-versions/${cloned.id}`,
          payload,
          cloned.revision,
          'PUT',
        )
      }
      setEditingVersion(saved)
      if (!forPublish && showCompletion) {
        setSavedDraftInfo({
          scenarioId: saved.scenarioId,
          versionId: saved.id,
          slug: saved.slug || wizardState.slug,
        })
      } else if (!forPublish) {
        setSaveNotice(t('Draft saved.'))
      }
      clearAutosavedDraft(storageKey)
      setRestoredDraftAt(null)
      setLastAutosavedAt(null)
      hasUserEditedRef.current = false
      return saved
    } catch (failure) {
      setError(failure.message || t('Could not save draft.'))
      return null
    } finally {
      setBusy(false)
    }
  }

  async function handlePublish() {
    const saved = await persistDraft(true)
    if (!saved) return
    setBusy(true)
    setError('')
    try {
      const published = await command(
        `/v2/enterprise/scenario-versions/${saved.id}/publish`,
        {},
        saved.revision,
      )
      if (published.availabilityStatus !== 'AVAILABLE') {
        await command(
          `/v2/enterprise/scenarios/${published.scenarioId}/availability`,
          { status: 'AVAILABLE' },
          published.scenarioRevision,
        )
      }
      setPublishedInfo({
        scenarioId: published.scenarioId,
        slug: published.slug || saved.slug || editingVersion?.slug || wizardState.slug?.trim() || slugify(wizardState.targetRole),
      })
      clearAutosavedDraft(storageKey)
      setRestoredDraftAt(null)
      setLastAutosavedAt(null)
    } catch (failure) {
      setError(failure.message || t('Could not publish job post.'))
    } finally {
      setBusy(false)
    }
  }

  const step1Check = validateStep1(wizardState)
  const step2Check = validateStep2(wizardState)
  const step3Check = validateStep3(wizardState)
  const includeExp = wizardState.includeExperience !== false

  const visibleSteps = [
    { id: 1, badge: 1, label: t('1. Job details (JD)'), skipped: false },
    { id: 2, badge: 2, label: t('2. Job experience & Rubric'), skipped: !includeExp },
    { id: 3, badge: 3, label: t('3. Quick screening quiz'), skipped: !includeExp },
    { id: 4, badge: 4, label: t('4. Preview & publish'), skipped: false },
  ]

  const effectiveStep = !includeExp && (step === 2 || step === 3) ? 4 : step

  function canAccessStep(targetStep) {
    if (publishedInfo || savedDraftInfo) return false
    if (targetStep === 1) return true
    if (!includeExp) return targetStep === 4 && step1Check.valid
    if (targetStep === 2) return step1Check.valid
    if (targetStep === 3) return step1Check.valid && step2Check.valid
    if (targetStep === 4) return step1Check.valid && step2Check.valid && step3Check.valid
    return false
  }

  return (
    <section className="cs-ui wizard-page" aria-label={t('Create job from JD')}>
      <header className="wizard-header">
        <Link className="back-link" to="/enterprise">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t('Job Posts')}</span>
        </Link>
        <h1 style={{ marginTop: 8 }}>
          {editingVersion ? t('Edit job post & experience') : t('Create job from JD')}
        </h1>
      </header>

      <nav className="wizard-stepper" aria-label={t('Wizard steps')}>
        {visibleSteps.map(item => {
          const isActive = effectiveStep === item.id && !publishedInfo && !savedDraftInfo
          const isDone = Boolean(publishedInfo) || (!item.skipped && effectiveStep > item.id)
          const accessible = canAccessStep(item.id)
          return (
            <button
              key={item.id}
              type="button"
              className={`wizard-step-item${isActive ? ' wizard-step-item--active' : ''}${isDone ? ' wizard-step-item--done' : ''}${item.skipped ? ' wizard-step-item--skipped' : ''}`}
              disabled={!accessible}
              title={item.skipped ? t('Skipped in CV-only mode') : undefined}
              onClick={() => { if (accessible) setStep(item.id) }}
            >
              <span className="wizard-step-badge">{item.badge}</span>
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {!loading && !publishedInfo && !savedDraftInfo && (
        <div className="wizard-mode-bar" role="region" aria-label={t('Hiring mode')}>
          <div className="wizard-mode-bar-copy">
            <strong>{t('Hiring mode')}</strong>
            <span className="profile-muted">
              {includeExp
                ? t('Candidates submit CV plus practical tasks & screening quiz.')
                : t('CV-only mode: Steps 2 & 3 are skipped for fast direct CV applications.')}
            </span>
          </div>
          <div className="wizard-mode-pills" role="group" aria-label={t('Hiring mode')}>
            <button
              type="button"
              className={`wizard-mode-pill${includeExp ? ' is-active' : ''}`}
              aria-pressed={includeExp}
              onClick={() => updateWizardState(prev => ({ ...prev, includeExperience: true }))}
            >
              {t('CV + Job Explore')}
            </button>
            <button
              type="button"
              className={`wizard-mode-pill${!includeExp ? ' is-active' : ''}`}
              aria-pressed={!includeExp}
              onClick={() => updateWizardState(prev => ({ ...prev, includeExperience: false }))}
            >
              {t('CV-only')}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="wizard-warning-box">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{t(error)}</span>
        </div>
      )}

      {restoredDraftAt && !publishedInfo && !savedDraftInfo && (
        <div role="status" className="wizard-autosave-banner">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Clock3 size={16} aria-hidden="true" />
            <span>
              {t('Restored auto-saved draft from')}{' '}
              <strong>
                {new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date(restoredDraftAt))}
              </strong>
            </span>
          </div>
          <Button type="button" variant="quiet" icon={<RotateCcw size={14} />} onClick={discardAutosavedDraft}>
            {t('Start fresh / Clear draft')}
          </Button>
        </div>
      )}

      {saveNotice && !error && !publishedInfo && !savedDraftInfo && (
        <div role="status" className="wizard-info-box">{saveNotice}</div>
      )}

      {!saveNotice && lastAutosavedAt && !publishedInfo && !savedDraftInfo && (
        <div className="wizard-autosave-meta" aria-live="polite">
          <Clock3 size={13} aria-hidden="true" />
          <span>
            {t('Auto-saved locally at')}{' '}
            {new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
              hour: '2-digit',
              minute: '2-digit',
            }).format(new Date(lastAutosavedAt))}
          </span>
        </div>
      )}

      {loading ? (
        <div className="wizard-card" role="status">{t('Loading job wizard...')}</div>
      ) : (
        <>
          {effectiveStep === 1 && (
            <WizardStepDetails
              state={wizardState}
              validation={step1Check}
              busy={busy}
              onChange={updateWizardState}
              onSaveDraft={() => persistDraft(false)}
              onContinue={() => {
                if (step1Check.valid) setStep(includeExp ? 2 : 4)
              }}
            />
          )}
          {effectiveStep === 2 && includeExp && (
            <WizardStepExperience
              state={wizardState}
              validation={step2Check}
              libraryVersions={libraryVersions}
              busy={busy}
              onChange={updateWizardState}
              onEditJd={() => setStep(1)}
              onBack={() => setStep(1)}
              onSaveDraft={() => persistDraft(false)}
              onContinue={() => {
                if (step2Check.valid) setStep(3)
              }}
            />
          )}
          {effectiveStep === 3 && includeExp && (
            <WizardStepQuiz
              state={wizardState}
              onChange={patch => updateWizardState(prev => ({ ...prev, ...patch }))}
              stepError={!step3Check.valid ? step3Check.errors[0] : ''}
              onBack={() => setStep(2)}
              onNext={() => {
                if (step3Check.valid) setStep(4)
              }}
            />
          )}
          {effectiveStep === 4 && (
            <WizardStepPreview
              state={wizardState}
              publishedInfo={publishedInfo}
              savedDraftInfo={savedDraftInfo}
              busy={busy}
              onChange={updateWizardState}
              onBack={() => setStep(includeExp ? 3 : 1)}
              onSaveDraft={() => persistDraft(false, { showCompletion: true })}
              onContinueEditing={() => setSavedDraftInfo(null)}
              onPublish={handlePublish}
            />
          )}
        </>
      )}
    </section>
  )
}
