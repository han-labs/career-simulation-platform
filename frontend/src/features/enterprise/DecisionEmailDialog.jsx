import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileUp, Mail, Send, Sparkles, XCircle } from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Dialog from '../../shared/ui/Dialog.jsx'
import Button from '../../shared/ui/Button.jsx'
import { parseUploadedTemplateFile } from './recruitmentApi.js'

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

export default function DecisionEmailDialog({
  mode = 'single',
  targets = [],
  initialDecision = 'INVITE',
  initialFeedback = '',
  onClose,
  onCompleted,
}) {
  const { t } = useI18n()
  const fileRef = useRef(null)
  const normalizedInitial = initialDecision === 'REJECT' || initialDecision === 'NOT_SUITABLE' ? 'REJECT' : 'INVITE'
  const [decisionKind, setDecisionKind] = useState(normalizedInitial)
  const [templates, setTemplates] = useState([])
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [emailConfig, setEmailConfig] = useState(null)
  const [feedbackNote, setFeedbackNote] = useState(initialFeedback || '')
  const [subject, setSubject] = useState(FALLBACK_TEMPLATES[normalizedInitial].subject)
  const [body, setBody] = useState(() =>
    FALLBACK_TEMPLATES[normalizedInitial].body.replace('{{feedback}}', initialFeedback || '').trim(),
  )
  const [sendEmail, setSendEmail] = useState(true)
  const [busy, setBusy] = useState(false)
  const [draftingAi, setDraftingAi] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const singleTarget = mode === 'single' ? targets[0] : null
  const matchingTemplates = templates.filter(tpl => tpl.templateType === decisionKind)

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
        setBody((def.bodyTemplate || '').replaceAll('{{feedback}}', initialFeedback || '').trim())
      }
    })
    return () => controller.abort()
  }, [normalizedInitial, initialFeedback])

  function applyDecisionKind(nextDecision) {
    setDecisionKind(nextDecision)
    const note = feedbackNote.trim()
    const def = templates.find(item => item.templateType === nextDecision && item.defaultTemplate)
      || templates.find(item => item.templateType === nextDecision)
    if (def) {
      setSelectedTemplateId(def.id)
      setSubject(def.subjectTemplate || '')
      setBody((def.bodyTemplate || '').replaceAll('{{feedback}}', note).trim())
    } else {
      setSelectedTemplateId('')
      setSubject(FALLBACK_TEMPLATES[nextDecision].subject)
      setBody(FALLBACK_TEMPLATES[nextDecision].body.replaceAll('{{feedback}}', note).trim())
    }
  }

  function applyTemplateChoice(tplId) {
    setSelectedTemplateId(tplId)
    const match = templates.find(item => item.id === tplId)
    if (!match) return
    setSubject(match.subjectTemplate || '')
    setBody((match.bodyTemplate || '').replaceAll('{{feedback}}', feedbackNote.trim()).trim())
  }

  async function handleUploadTemplateFile(file) {
    if (!file) return
    try {
      const parsed = parseUploadedTemplateFile(file.name, await file.text())
      if (parsed.subject) setSubject(parsed.subject)
      setBody(parsed.body)
      setSelectedTemplateId('')
    } catch {
      setError(t('Could not read the uploaded template file.'))
    }
  }

  async function handleGenerateAi() {
    if (!singleTarget?.reference) return
    setDraftingAi(true)
    setError('')
    try {
      const updated = await command(
        `/v2/enterprise/applications/${encodeURIComponent(singleTarget.reference)}/feedback-draft`,
        { hrDecision: decisionKind === 'INVITE' ? 'SHORTLISTED' : 'NOT_SUITABLE' },
      )
      const draft = updated?.feedbackDraft || ''
      if (draft) setFeedbackNote(draft)
      if (body.includes('{{feedback}}')) {
        setBody(body.replaceAll('{{feedback}}', draft).trim())
      } else {
        setBody(current => `${current.trimEnd()}\n\n${draft}`.trim())
      }
    } catch (failure) {
      setError(failure.message || t('Could not draft feedback.'))
    } finally {
      setDraftingAi(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!targets.length) return
    setBusy(true)
    setError('')
    try {
      const apiDecision = decisionKind === 'INVITE' ? 'SHORTLISTED' : 'NOT_SUITABLE'
      const cleanSubject = subject.trim().slice(0, 300)
      const cleanBody = body.trim().slice(0, 10000)
      const cleanBodyWithoutToken = cleanBody.replaceAll('{{feedback}}', '').trim()
      const feedbackText = (feedbackNote.trim() || cleanBodyWithoutToken || cleanSubject).slice(0, 5000)
      const resolvedCustomBody = feedbackNote.trim() ? cleanBody : (cleanBodyWithoutToken || cleanSubject)

      if (mode === 'bulk') {
        const res = await command('/v2/enterprise/applications/bulk-decision', {
          enrollmentIds: targets.map(item => item.reference),
          decision: apiDecision,
          feedbackText,
          sendEmail,
          templateId: selectedTemplateId || null,
          customSubject: cleanSubject,
          customBody: resolvedCustomBody,
        })
        setResult(res)
      } else {
        const res = await command(
          `/v2/enterprise/applications/${encodeURIComponent(singleTarget.reference)}/decision`,
          {
            decision: apiDecision,
            feedbackText,
            sendEmail,
            templateId: selectedTemplateId || null,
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
        const failedCount = mode === 'bulk'
          ? (result.failedCount ?? bulkResults.filter(item => !item.succeeded).length)
          : 0
        const emailFailedCount = mode === 'bulk'
          ? bulkResults.filter(item => item.emailStatus === 'FAILED').length
          : 0
        const totalCount = mode === 'bulk' ? (result.total ?? bulkResults.length) : 1
        const succeededCount = mode === 'bulk'
          ? (result.succeededCount ?? result.processedCount ?? result.processed ?? bulkResults.filter(item => item.succeeded).length)
          : 1
        const effectiveEmailStatus = mode === 'bulk'
          ? (emailFailedCount > 0 || failedCount > 0 ? 'FAILED' : sentCount > 0 ? 'SENT' : 'IN_APP_ONLY')
          : (result.emailStatus || 'IN_APP_ONLY')
        return (
        <div className="enterprise-modal-form">
          <div className={effectiveEmailStatus === 'FAILED' ? 'wizard-warning-box' : 'enterprise-form-success'}>
            {effectiveEmailStatus === 'FAILED' ? <AlertTriangle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
            <div>
              <strong>
                {effectiveEmailStatus === 'SENT'
                  ? t('Real email sent and in-app notification delivered.')
                  : effectiveEmailStatus === 'FAILED'
                    ? t('In-app notification delivered, but external email delivery failed.')
                    : t('Decision saved and in-app notification delivered to candidate.')}
              </strong>
              {result.emailError && <p style={{ margin: '4px 0 0', fontSize: '0.85rem' }}>{result.emailError}</p>}
              {mode === 'bulk' && Number.isFinite(succeededCount) && (
                <p style={{ margin: '4px 0 0', fontSize: '0.85rem' }}>
                  {t('Processed')}: {succeededCount} / {totalCount}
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

          <div className="enterprise-modal-grid2">
            <label className="cs-field">
              <span>{t('Saved email template')}</span>
              <select value={selectedTemplateId} onChange={e => applyTemplateChoice(e.target.value)}>
                <option value="">{t('Custom message / starter copy')}</option>
                {matchingTemplates.map(tpl => (
                  <option key={tpl.id} value={tpl.id}>{tpl.name}</option>
                ))}
              </select>
            </label>
            <div className="enterprise-decision-tools">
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
              {mode === 'single' && (
                <Button type="button" icon={<Sparkles size={14} />} busy={draftingAi} onClick={handleGenerateAi}>
                  {t('Draft feedback with AI')}
                </Button>
              )}
            </div>
          </div>

          <label className="cs-field">
            <span>{t('Email subject')}</span>
            <input required maxLength={240} value={subject} onChange={e => setSubject(e.target.value)} />
          </label>

          <label className="cs-field">
            <span>{t('Message content')}</span>
            <textarea required rows={7} value={body} onChange={e => setBody(e.target.value)} />
          </label>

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
            <Button type="submit" variant="primary" busy={busy} icon={<Send size={15} />}>
              {t(decisionKind === 'INVITE' ? 'Send invitation' : 'Send polite response')}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
