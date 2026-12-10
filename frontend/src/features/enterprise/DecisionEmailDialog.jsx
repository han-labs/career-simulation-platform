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
  const [decision, setDecision] = useState(initialDecision)
  const [templates, setTemplates] = useState([])
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [emailConfig, setEmailConfig] = useState(null)
  const [subject, setSubject] = useState(FALLBACK_TEMPLATES[initialDecision].subject)
  const [body, setBody] = useState(() =>
    FALLBACK_TEMPLATES[initialDecision].body.replace('{{feedback}}', initialFeedback || ''),
  )
  const [sendEmail, setSendEmail] = useState(true)
  const [busy, setBusy] = useState(false)
  const [draftingAi, setDraftingAi] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const singleTarget = mode === 'single' ? targets[0] : null
  const matchingTemplates = templates.filter(tpl => tpl.kind === decision)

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
      const def = rows.find(item => item.kind === initialDecision && item.isDefault)
        || rows.find(item => item.kind === initialDecision)
      if (def) {
        setSelectedTemplateId(def.id)
        setSubject(def.subject || '')
        setBody((def.body || '').replaceAll('{{feedback}}', initialFeedback || ''))
      }
    })
    return () => controller.abort()
  }, [initialDecision, initialFeedback])

  function applyDecisionKind(nextDecision) {
    setDecision(nextDecision)
    const def = templates.find(item => item.kind === nextDecision && item.isDefault)
      || templates.find(item => item.kind === nextDecision)
    if (def) {
      setSelectedTemplateId(def.id)
      setSubject(def.subject || '')
      setBody((def.body || '').replaceAll('{{feedback}}', initialFeedback || ''))
    } else {
      setSelectedTemplateId('')
      setSubject(FALLBACK_TEMPLATES[nextDecision].subject)
      setBody(FALLBACK_TEMPLATES[nextDecision].body.replaceAll('{{feedback}}', initialFeedback || ''))
    }
  }

  function applyTemplateChoice(tplId) {
    setSelectedTemplateId(tplId)
    const match = templates.find(item => item.id === tplId)
    if (!match) return
    setSubject(match.subject || '')
    setBody((match.body || '').replaceAll('{{feedback}}', initialFeedback || ''))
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
        { hrDecision: decision === 'INVITE' ? 'SHORTLISTED' : 'NOT_SUITABLE' },
      )
      const draft = updated?.feedbackDraft || ''
      if (body.includes('{{feedback}}')) {
        setBody(body.replaceAll('{{feedback}}', draft))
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
      if (mode === 'bulk') {
        const res = await command('/v2/enterprise/applications/bulk-decision', {
          enrollmentIds: targets.map(item => item.reference),
          decision,
          subject: subject.trim(),
          body: body.trim(),
          templateId: selectedTemplateId || null,
          sendEmail,
        })
        setResult(res)
      } else {
        const res = await command(
          `/v2/enterprise/applications/${encodeURIComponent(singleTarget.reference)}/decision`,
          {
            decision,
            subject: subject.trim(),
            body: body.trim(),
            templateId: selectedTemplateId || null,
            sendEmail,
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

  const emailNotConfigured = emailConfig && (!emailConfig.configured || emailConfig.provider === 'NONE')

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
        const effectiveEmailStatus = result.emailStatus || (result.failedCount > 0 && !result.emailSentCount ? 'FAILED' : result.emailSentCount > 0 ? 'SENT' : 'IN_APP_ONLY')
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
              {mode === 'bulk' && Number.isFinite(result.processedCount ?? result.processed) && (
                <p style={{ margin: '4px 0 0', fontSize: '0.85rem' }}>
                  {t('Processed')}: {result.processedCount ?? result.processed}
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
              aria-checked={decision === 'INVITE'}
              className={`enterprise-decision-tab${decision === 'INVITE' ? ' is-invite' : ''}`}
              onClick={() => applyDecisionKind('INVITE')}
            >
              <Mail size={15} aria-hidden="true" />
              <span>{t('Invite to interview')}</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={decision === 'REJECT'}
              className={`enterprise-decision-tab${decision === 'REJECT' ? ' is-reject' : ''}`}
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
              {t(decision === 'INVITE' ? 'Send invitation' : 'Send polite response')}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
