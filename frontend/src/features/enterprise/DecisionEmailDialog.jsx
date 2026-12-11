import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Bold, CheckCircle2, FileUp, List, Mail, Send, XCircle } from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Dialog from '../../shared/ui/Dialog.jsx'
import Button from '../../shared/ui/Button.jsx'
import { applyTextFormatting, parseUploadedTemplateFile, renderInterpolatedSegments } from './recruitmentApi.js'

const PLACEHOLDERS = ['{{candidateName}}', '{{jobTitle}}', '{{companyName}}', '{{feedback}}']

const FALLBACK_TEMPLATES = {
  INVITE: {
    subject: 'Interview Invitation: {{jobTitle}} at {{companyName}}',
    body:
      'Hello {{candidateName}},\n\nThank you for applying for {{jobTitle}} at {{companyName}}. We reviewed your profile and practical work sample and would love to invite you to an upcoming interview.\n\n{{feedback}}\n\nBest regards,\n{{companyName}} Hiring Team',
  },
  REJECT: {
    subject: 'Application Update: {{jobTitle}} at {{companyName}}',
    body:
      'Hello {{candidateName}},\n\nThank you for taking the time to apply for {{jobTitle}} at {{companyName}}.\n\nAfter reviewing all submissions carefully, we are unable to move forward with your application at this time.\n\n{{feedback}}\n\nWishing you all the best in your career journey,\n{{companyName}} Hiring Team',
  },
}

function InterpolatedText({ text, variables }) {
  const segments = useMemo(() => renderInterpolatedSegments(text, variables), [text, variables])
  return (
    <>
      {segments.map((seg, idx) =>
        seg.type === 'var' ? (
          <mark key={`${seg.token}-${idx}`} className="decision-var-pill">
            {seg.text}
          </mark>
        ) : (
          <span key={idx}>{seg.text}</span>
        ),
      )}
    </>
  )
}

function hasActiveDecision(target) {
  if (!target || target.resubmittedAfterReview) return false
  return target.hrDecision === 'SHORTLISTED' || target.hrDecision === 'NOT_SUITABLE'
}

function decisionDisplayLabel(decision, t) {
  if (decision === 'SHORTLISTED' || decision === 'INVITE') return t('Invited / Shortlisted')
  if (decision === 'NOT_SUITABLE' || decision === 'REJECT') return t('Not suitable')
  return decision || ''
}

function formatDecisionTime(iso, locale) {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

export default function DecisionEmailDialog({
  mode = 'single',
  targets = [],
  initialDecision = 'INVITE',
  initialFeedback = '',
  jobTitle = '',
  companyName = '',
  onClose,
  onCompleted,
}) {
  const { t, locale } = useI18n()
  const fileRef = useRef(null)
  const customBodyRef = useRef(null)
  const normalizedInitial = initialDecision === 'REJECT' || initialDecision === 'NOT_SUITABLE' ? 'REJECT' : 'INVITE'
  const [decisionKind, setDecisionKind] = useState(normalizedInitial)
  const [composerMode, setComposerMode] = useState('template')
  const [templates, setTemplates] = useState([])
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [emailConfig, setEmailConfig] = useState(null)
  const [feedbackNote, setFeedbackNote] = useState(initialFeedback || '')
  const [subject, setSubject] = useState(FALLBACK_TEMPLATES[normalizedInitial].subject)
  const [body, setBody] = useState(FALLBACK_TEMPLATES[normalizedInitial].body)
  const [sendEmail, setSendEmail] = useState(true)
  const [overrideAlreadyDecided, setOverrideAlreadyDecided] = useState(false)
  const [confirmReversal, setConfirmReversal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const singleTarget = mode === 'single' ? targets[0] : null
  const previewTarget = singleTarget || targets[0] || null
  const matchingTemplates = templates.filter(tpl => tpl.templateType === decisionKind)
  const alreadyDecidedTargets = useMemo(
    () => (mode === 'bulk' ? targets.filter(hasActiveDecision) : []),
    [mode, targets],
  )
  const pendingTargets = useMemo(
    () => (mode === 'bulk' ? targets.filter(item => !hasActiveDecision(item)) : []),
    [mode, targets],
  )
  const singleHasDecision = mode === 'single' && hasActiveDecision(singleTarget)
  const singlePrevDecision = singleHasDecision ? singleTarget.hrDecision : null
  const nextApiDecision = decisionKind === 'INVITE' ? 'SHORTLISTED' : 'NOT_SUITABLE'
  const isReversal = Boolean(singlePrevDecision && singlePrevDecision !== nextApiDecision)
  const singleDecisionTimestamp = singleHasDecision
    ? formatDecisionTime(singleTarget.decisionAt || singleTarget.feedbackSentAt, locale)
    : ''

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      apiRequest('/v2/enterprise/email-templates', { signal: controller.signal }).catch(() => []),
      apiRequest('/v2/enterprise/email-config', { signal: controller.signal }).catch(() => null),
    ]).then(([tplList, cfg]) => {
      if (controller.signal.aborted) return
      const rows = Array.isArray(tplList) ? tplList : []
      setTemplates(rows)
      setEmailConfig(cfg)
      const def = rows.find(item => item.templateType === normalizedInitial && item.defaultTemplate)
        || rows.find(item => item.templateType === normalizedInitial)
      if (def) {
        setSelectedTemplateId(def.id)
        setSubject(def.subjectTemplate || '')
        setBody(def.bodyTemplate || '')
      }
    })
    return () => controller.abort()
  }, [normalizedInitial])

  function applyDecisionKind(nextDecision) {
    setDecisionKind(nextDecision)
    setConfirmReversal(false)
    const def = templates.find(item => item.templateType === nextDecision && item.defaultTemplate)
      || templates.find(item => item.templateType === nextDecision)
    if (def) {
      setSelectedTemplateId(def.id)
      setSubject(def.subjectTemplate || '')
      setBody(def.bodyTemplate || '')
    } else {
      setSelectedTemplateId('')
      setSubject(FALLBACK_TEMPLATES[nextDecision].subject)
      setBody(FALLBACK_TEMPLATES[nextDecision].body)
    }
  }

  function applyTemplateChoice(tplId) {
    setSelectedTemplateId(tplId)
    const match = templates.find(item => item.id === tplId)
    if (match) {
      setSubject(match.subjectTemplate || '')
      setBody(match.bodyTemplate || '')
    } else {
      setSubject(FALLBACK_TEMPLATES[decisionKind].subject)
      setBody(FALLBACK_TEMPLATES[decisionKind].body)
    }
  }

  function switchComposerMode(nextMode) {
    setComposerMode(nextMode)
    if (nextMode === 'custom') {
      const note = feedbackNote.trim()
      if (note && body.includes('{{feedback}}')) {
        setBody(prev => prev.replaceAll('{{feedback}}', note))
      }
    }
  }

  function insertToken(token) {
    const el = customBodyRef.current
    const current = body || ''
    const start = el && typeof el.selectionStart === 'number' ? el.selectionStart : current.length
    const end = el && typeof el.selectionEnd === 'number' ? el.selectionEnd : current.length
    const next = current.slice(0, start) + token + current.slice(end)
    setBody(next)
    window.requestAnimationFrame(() => {
      if (!customBodyRef.current) return
      customBodyRef.current.focus()
      const pos = start + token.length
      customBodyRef.current.setSelectionRange(pos, pos)
    })
  }

  async function handleUploadTemplateFile(file) {
    if (!file) return
    try {
      const parsed = parseUploadedTemplateFile(file.name, await file.text())
      if (parsed.subject) setSubject(parsed.subject)
      setBody(parsed.body)
      setSelectedTemplateId('')
      setComposerMode('custom')
    } catch {
      setError(t('Could not read the uploaded template file.'))
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!targets.length || (isReversal && !confirmReversal)) return
    setBusy(true)
    setError('')
    try {
      const apiDecision = decisionKind === 'INVITE' ? 'SHORTLISTED' : 'NOT_SUITABLE'
      const cleanSubject = subject.trim().slice(0, 300)
      const note = feedbackNote.trim()
      const hydratedBody = note
        ? body.replaceAll('{{feedback}}', note)
        : body.replaceAll('{{feedback}}', '')
      const cleanBody = hydratedBody.replace(/\n{3,}/g, '\n\n').trim().slice(0, 10000)
      const feedbackText = (note || body.replaceAll('{{feedback}}', '').trim() || cleanSubject).slice(0, 5000)
      const resolvedCustomBody = cleanBody || cleanSubject
      const resolvedTemplateId = composerMode === 'template' ? (selectedTemplateId || null) : null

      if (mode === 'bulk') {
        const res = await command('/v2/enterprise/applications/bulk-decision', {
          enrollmentIds: targets.map(item => item.reference),
          decision: apiDecision,
          feedbackText,
          sendEmail,
          templateId: resolvedTemplateId,
          customSubject: cleanSubject,
          customBody: resolvedCustomBody,
          skipAlreadyDecided: !overrideAlreadyDecided,
        })
        setResult(res)
      } else {
        const res = await command(
          `/v2/enterprise/applications/${encodeURIComponent(singleTarget.reference)}/decision`,
          {
            decision: apiDecision,
            feedbackText,
            sendEmail,
            templateId: resolvedTemplateId,
            customSubject: cleanSubject,
            customBody: resolvedCustomBody,
          },
        )
        setResult(res)
      }
      onCompleted?.()
    } catch (failure) {
      setError(failure.message || t('Could not deliver candidate decision.'))
    } finally {
      setBusy(false)
    }
  }

  const emailNotConfigured = emailConfig && (!emailConfig.configured || emailConfig.provider === 'DISABLED' || emailConfig.provider === 'NONE')

  const previewVariables = useMemo(() => ({
    candidateName: previewTarget?.applicantName || previewTarget?.displayName || t('Candidate'),
    jobTitle: previewTarget?.targetRole || previewTarget?.scenarioTitle || jobTitle || t('Target Role'),
    companyName: previewTarget?.companyName || companyName || t('Hiring Team'),
    feedback: feedbackNote.trim() || t('Optional feedback note'),
  }), [previewTarget, jobTitle, companyName, feedbackNote, t])

  return (
    <Dialog
      className="enterprise-modal enterprise-modal--md"
      title={t(mode === 'bulk' ? 'Bulk candidate decision' : 'Send HR decision & email')}
      description={
        mode === 'bulk'
          ? `${targets.length} ${t('selected candidates (up to 50 per batch)')}`
          : [singleTarget?.applicantName || singleTarget?.displayName || `#${singleTarget?.reference}`, singleTarget?.applicantEmail].filter(Boolean).join(' · ')
      }
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      {result ? (() => {
        const bulkResults = Array.isArray(result.results) ? result.results : []
        const sentCount = bulkResults.filter(item => item.succeeded && item.emailStatus === 'SENT').length
        const skippedCount = mode === 'bulk'
          ? (result.skippedCount ?? bulkResults.filter(item => item.status === 'SKIPPED_ALREADY_DECIDED').length)
          : 0
        const failedCount = mode === 'bulk'
          ? (result.failedCount ?? bulkResults.filter(item => !item.succeeded && item.status !== 'SKIPPED_ALREADY_DECIDED').length)
          : 0
        const emailFailedCount = mode === 'bulk'
          ? bulkResults.filter(item => item.emailStatus === 'FAILED').length
          : 0
        const totalCount = mode === 'bulk' ? (result.total ?? bulkResults.length) : 1
        const succeededCount = mode === 'bulk'
          ? (result.succeededCount ?? result.processedCount ?? result.processed ?? bulkResults.filter(item => item.succeeded && item.status !== 'SKIPPED_ALREADY_DECIDED').length)
          : 1
        const allSkipped = mode === 'bulk' && succeededCount === 0 && skippedCount > 0 && failedCount === 0
        const effectiveEmailStatus = mode === 'bulk'
          ? (emailFailedCount > 0 || failedCount > 0 ? 'FAILED' : sentCount > 0 ? 'SENT' : 'IN_APP_ONLY')
          : (result.emailStatus || 'IN_APP_ONLY')
        return (
          <div className="enterprise-modal-form">
            <div className={effectiveEmailStatus === 'FAILED' ? 'wizard-warning-box' : allSkipped ? 'decision-guard-banner' : 'enterprise-form-success'}>
              {effectiveEmailStatus === 'FAILED' || allSkipped ? <AlertTriangle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
              <div>
                <strong>
                  {allSkipped
                    ? t('Already-decided candidates were safely skipped.')
                    : effectiveEmailStatus === 'SENT'
                      ? t('Real email sent and in-app notification delivered.')
                      : effectiveEmailStatus === 'FAILED'
                        ? t('In-app notification delivered, but external email delivery failed.')
                        : t('Decision saved and in-app notification delivered to candidate.')}
                </strong>
                {result.emailError && <p style={{ margin: '4px 0 0', fontSize: '0.85rem' }}>{result.emailError}</p>}
                {mode === 'bulk' && Number.isFinite(succeededCount) && (
                  <p style={{ margin: '4px 0 0', fontSize: '0.85rem' }}>
                    {t('Processed')}: {succeededCount} / {totalCount}
                    {skippedCount > 0 ? ` · ${t('Skipped (already decided)')}: ${skippedCount}` : ''}
                    {sentCount > 0 ? ` · ${t('Email sent')}: ${sentCount}` : ''}
                    {failedCount > 0 ? ` · ${t('Some candidates failed to process.')} (${failedCount})` : ''}
                  </p>
                )}
              </div>
            </div>
            <div className="enterprise-modal-actions">
              <Button type="button" variant="primary" onClick={onClose}>{t('Done')}</Button>
            </div>
          </div>
        )
      })() : (
        <form onSubmit={handleSubmit} className="enterprise-modal-form">
          {error && <p role="alert" className="enterprise-form-alert">{error}</p>}

          <div className="enterprise-decision-tabs" role="radiogroup" aria-label={t('HR decision')}>
            <button
              type="button"
              role="radio"
              aria-checked={decisionKind === 'INVITE'}
              className={`enterprise-decision-tab${decisionKind === 'INVITE' ? ' is-invite' : ''}`}
              onClick={() => applyDecisionKind('INVITE')}
            >
              <Mail size={15} aria-hidden="true" />
              <span>{t('Invite to interview')}</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={decisionKind === 'REJECT'}
              className={`enterprise-decision-tab${decisionKind === 'REJECT' ? ' is-reject' : ''}`}
              onClick={() => applyDecisionKind('REJECT')}
            >
              <XCircle size={15} aria-hidden="true" />
              <span>{t('Polite rejection')}</span>
            </button>
          </div>

          {mode === 'bulk' && alreadyDecidedTargets.length > 0 && (
            <div className="decision-guard-banner" role="region" aria-label={t('Already-decided conflict guard')}>
              <AlertTriangle size={18} aria-hidden="true" />
              <div className="decision-guard-content">
                <strong>
                  {alreadyDecidedTargets.length} {t('selected candidate(s) already received a decision')}
                </strong>
                <p>
                  {t('By default, already-decided candidates are skipped safely.')} ({pendingTargets.length} {t('pending')}, {alreadyDecidedTargets.length} {t('already decided')})
                </p>
                <ul className="decision-guard-list">
                  {alreadyDecidedTargets.slice(0, 4).map(item => (
                    <li key={item.reference}>
                      {item.applicantName || item.displayName || `#${item.reference}`} — {decisionDisplayLabel(item.hrDecision, t)}
                    </li>
                  ))}
                  {alreadyDecidedTargets.length > 4 && (
                    <li>+{alreadyDecidedTargets.length - 4} {t('more')}</li>
                  )}
                </ul>
                <label className="enterprise-check-inline">
                  <input
                    type="checkbox"
                    checked={overrideAlreadyDecided}
                    onChange={e => setOverrideAlreadyDecided(e.target.checked)}
                  />
                  <span>
                    {t('Also include & override')} {alreadyDecidedTargets.length} {t('already-decided candidate(s)')}
                  </span>
                </label>
              </div>
            </div>
          )}

          {singleHasDecision && (
            <div className="decision-guard-banner" role="region" aria-label={t('Previous decision warning')}>
              <AlertTriangle size={18} aria-hidden="true" />
              <div className="decision-guard-content">
                <strong>
                  {isReversal ? t('Decision change warning') : t('Previous HR decision exists')}
                </strong>
                <p>
                  {t('Current status')}: <strong>{decisionDisplayLabel(singlePrevDecision, t)}</strong>
                  {singleDecisionTimestamp ? ` · ${singleDecisionTimestamp}` : ''}.{' '}
                  {isReversal
                    ? `${t('Switching to')} ${decisionDisplayLabel(nextApiDecision, t)} ${t('will update the candidate status and notify them.')}`
                    : t('Submitting will update and send the notification again.')}
                </p>
                {isReversal && (
                  <label className="enterprise-check-inline">
                    <input
                      type="checkbox"
                      checked={confirmReversal}
                      onChange={e => setConfirmReversal(e.target.checked)}
                    />
                    <span>{t('Confirm decision change')}</span>
                  </label>
                )}
              </div>
            </div>
          )}

          <div className="decision-mode-bar">
            <div className="wizard-mode-pills" role="tablist" aria-label={t('Email composer mode')}>
              <button
                type="button"
                role="tab"
                aria-selected={composerMode === 'template'}
                className={`wizard-mode-pill${composerMode === 'template' ? ' is-active' : ''}`}
                onClick={() => switchComposerMode('template')}
              >
                {t('Use Email Template')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={composerMode === 'custom'}
                className={`wizard-mode-pill${composerMode === 'custom' ? ' is-active' : ''}`}
                onClick={() => switchComposerMode('custom')}
              >
                {t('Write Custom Message')}
              </button>
            </div>
          </div>

          {composerMode === 'template' ? (
            <div className="enterprise-modal-grid2">
              <label className="cs-field">
                <span>{t('Saved email template')}</span>
                <select value={selectedTemplateId} onChange={e => applyTemplateChoice(e.target.value)}>
                  <option value="">{t('Starter template')}</option>
                  {matchingTemplates.map(tpl => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}{tpl.defaultTemplate ? ` (${t('Default')})` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cs-field">
                <span>{t('Candidate feedback note')}</span>
                <textarea
                  rows={2}
                  value={feedbackNote}
                  maxLength={500}
                  placeholder={t('Optional personalized note inserted at {{feedback}}')}
                  onChange={e => setFeedbackNote(e.target.value)}
                />
              </label>
            </div>
          ) : (
            <>
              <div className="enterprise-decision-tools" style={{ justifyContent: 'space-between' }}>
                <div className="enterprise-tpl-chips">
                  <button
                    type="button"
                    className="enterprise-tpl-fmt-btn"
                    aria-label={t('Bold')}
                    onClick={() => applyTextFormatting(customBodyRef.current, body, setBody, 'bold')}
                  >
                    <Bold size={13} aria-hidden="true" />
                    <span>{t('Bold')}</span>
                  </button>
                  <button
                    type="button"
                    className="enterprise-tpl-fmt-btn"
                    aria-label={t('Bullets')}
                    onClick={() => applyTextFormatting(customBodyRef.current, body, setBody, 'bullets')}
                  >
                    <List size={13} aria-hidden="true" />
                    <span>{t('Bullets')}</span>
                  </button>
                  {PLACEHOLDERS.map(token => (
                    <button key={token} type="button" className="enterprise-tpl-chip" onClick={() => insertToken(token)}>
                      {token}
                    </button>
                  ))}
                </div>
                <div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".txt,.html,.htm"
                    style={{ display: 'none' }}
                    onChange={e => handleUploadTemplateFile(e.target.files?.[0])}
                  />
                  <Button type="button" icon={<FileUp size={14} />} onClick={() => fileRef.current?.click()}>
                    {t('Upload .txt / .html')}
                  </Button>
                </div>
              </div>

              <label className="cs-field">
                <span>{t('Email subject')}</span>
                <input required maxLength={240} value={subject} onChange={e => setSubject(e.target.value)} />
              </label>

              <label className="cs-field">
                <span>{t('Message content')}</span>
                <textarea ref={customBodyRef} required rows={6} value={body} onChange={e => setBody(e.target.value)} />
              </label>
            </>
          )}

          <section className="decision-preview-card" aria-label={t('Live Email Preview')}>
            <div className="decision-preview-head">
              <strong>{t('Live Email Preview')}</strong>
              {mode === 'bulk' && (
                <span className="cs-caption">
                  {t('Sample shown for first selected applicant')}
                </span>
              )}
            </div>
            <div className="decision-preview-subject">
              <span className="cs-caption">{t('Subject')}: </span>
              <strong>
                <InterpolatedText text={subject} variables={previewVariables} />
              </strong>
            </div>
            <div className="decision-preview-body">
              <InterpolatedText text={body} variables={previewVariables} />
            </div>
          </section>

          <label className="enterprise-check-inline">
            <input type="checkbox" checked={sendEmail} onChange={e => setSendEmail(e.target.checked)} />
            <span>{t('Send real email via Email Settings (and deliver web notification)')}</span>
          </label>

          {sendEmail && emailNotConfigured && (
            <div className="wizard-warning-box">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{t('SMTP / Resend is not configured yet. Submitting will save your decision and notify candidates on the web.')}</span>
            </div>
          )}

          <div className="enterprise-modal-actions">
            <Button type="button" disabled={busy} onClick={onClose}>{t('Cancel')}</Button>
            <Button type="submit" variant="primary" busy={busy} disabled={busy || (isReversal && !confirmReversal)} icon={<Send size={15} />}>
              {t(decisionKind === 'INVITE' ? 'Send invitation' : 'Send polite response')}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
