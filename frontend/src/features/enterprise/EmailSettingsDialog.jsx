import { useEffect, useState } from 'react'
import { CheckCircle2, Info, Mail, Send, ShieldCheck } from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Dialog from '../../shared/ui/Dialog.jsx'
import Button from '../../shared/ui/Button.jsx'

export default function EmailSettingsDialog({ onClose, onSaved }) {
  const { t } = useI18n()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [error, setError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const [testResult, setTestResult] = useState(null)

  const [provider, setProvider] = useState('DISABLED')
  const [fromName, setFromName] = useState('')
  const [fromEmail, setFromEmail] = useState('')
  const [replyTo, setReplyTo] = useState('')
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com')
  const [smtpPort, setSmtpPort] = useState(587)
  const [smtpUsername, setSmtpUsername] = useState('')
  const [smtpPassword, setSmtpPassword] = useState('')
  const [smtpTls, setSmtpTls] = useState(true)
  const [resendApiKey, setResendApiKey] = useState('')
  const [hasSmtpPassword, setHasSmtpPassword] = useState(false)
  const [hasResendApiKey, setHasResendApiKey] = useState(false)
  const [testToEmail, setTestToEmail] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/v2/enterprise/email-config', { signal: controller.signal })
      .then(cfg => {
        if (controller.signal.aborted || !cfg) return
        setProvider(cfg.provider === 'NONE' || !cfg.provider ? 'DISABLED' : cfg.provider)
        setFromName(cfg.fromName || '')
        setFromEmail(cfg.fromEmail || '')
        setReplyTo(cfg.replyTo || '')
        setSmtpHost(cfg.smtpHost || 'smtp.gmail.com')
        setSmtpPort(cfg.smtpPort || 587)
        setSmtpUsername(cfg.smtpUsername || '')
        setSmtpTls(cfg.smtpTls !== false)
        setHasSmtpPassword(Boolean(cfg.hasSmtpPassword))
        setHasResendApiKey(Boolean(cfg.hasResendApiKey))
      })
      .catch(failure => {
        if (!controller.signal.aborted) {
          setError(failure.message || t('Could not load email configuration.'))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [t])

  async function handleSave(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSaveNotice('')
    setTestResult(null)
    try {
      const saved = await command(
        '/v2/enterprise/email-config',
        {
          provider,
          fromName: fromName.trim(),
          fromEmail: fromEmail.trim(),
          replyTo: replyTo.trim(),
          smtpHost: provider === 'SMTP' ? smtpHost.trim() : '',
          smtpPort: provider === 'SMTP' ? (Number(smtpPort) || 587) : 587,
          smtpUsername: provider === 'SMTP' ? smtpUsername.trim() : '',
          smtpPassword: provider === 'SMTP' && smtpPassword
            ? (/^[a-z0-9]{4}(?:\s+[a-z0-9]{4}){3}$/i.test(smtpPassword.trim()) ? smtpPassword.replace(/\s+/g, '') : smtpPassword)
            : '',
          smtpTls: provider === 'SMTP' ? Boolean(smtpTls) : true,
          resendApiKey: provider === 'RESEND' && resendApiKey ? resendApiKey : '',
        },
        undefined,
        'PUT',
      )
      setHasSmtpPassword(Boolean(saved?.hasSmtpPassword))
      setHasResendApiKey(Boolean(saved?.hasResendApiKey))
      setSmtpPassword('')
      setResendApiKey('')
      setSaveNotice(t('Email configuration saved.'))
      onSaved?.(saved)
    } catch (failure) {
      setError(failure.message || t('Could not save email configuration.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleTestSend() {
    if (!testToEmail.trim()) {
      setError(t('Enter a destination email address to run a test send.'))
      return
    }
    setTesting(true)
    setError('')
    setTestResult(null)
    try {
      const res = await command('/v2/enterprise/email-config/test', { toEmail: testToEmail.trim() })
      setTestResult(res)
    } catch (failure) {
      setTestResult({ sent: false, message: failure.message || t('Test email failed.') })
    } finally {
      setTesting(false)
    }
  }

  return (
    <Dialog
      className="enterprise-modal enterprise-modal--md"
      title={t('Email Settings')}
      description={t('Configure SMTP or Resend to send real interview invitations and feedback emails directly to candidates.')}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      {loading ? (
        <p role="status">{t('Loading email configuration…')}</p>
      ) : (
        <form onSubmit={handleSave} className="enterprise-modal-form">
          <div className="enterprise-provider-grid" role="radiogroup" aria-label={t('Email delivery provider')}>
            {[
              { id: 'DISABLED', label: 'In-app notifications only', desc: 'Deliver updates via candidate bell without external email.' },
              { id: 'SMTP', label: 'SMTP (Gmail / Custom)', desc: 'Use Gmail App Password or your company SMTP server.' },
              { id: 'RESEND', label: 'Resend API', desc: 'Send transactional HR emails via verified Resend domain.' },
            ].map(item => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={provider === item.id}
                className={`enterprise-provider-card${provider === item.id ? ' is-selected' : ''}`}
                onClick={() => { setProvider(item.id); setSaveNotice(''); setTestResult(null) }}
              >
                <strong>{t(item.label)}</strong>
                <span>{t(item.desc)}</span>
              </button>
            ))}
          </div>

          {provider !== 'DISABLED' && (
            <div className="enterprise-modal-grid2">
              <label className="cs-field">
                <span>{t('Sender name')}</span>
                <input
                  required
                  maxLength={120}
                  value={fromName}
                  onChange={e => setFromName(e.target.value)}
                  placeholder="Talent Acquisition · Company"
                />
              </label>
              <label className="cs-field">
                <span>{t('Sender email')}</span>
                <input
                  required
                  type="email"
                  maxLength={254}
                  value={fromEmail}
                  onChange={e => setFromEmail(e.target.value)}
                  placeholder="hr@company.com"
                />
              </label>
            </div>
          )}

          {provider === 'SMTP' && (
            <div className="enterprise-modal-section">
              <div className="enterprise-secret-note" role="note">
                <Info size={16} aria-hidden="true" />
                <div>
                  <div>{t('Gmail SMTP setup: enable 2-Step Verification and create a 16-character Google App Password (spaces are stripped automatically).')}</div>
                  <div>{t('Path: Google Account → Security → 2-Step Verification → App passwords')}</div>
                </div>
              </div>
              <div className="enterprise-modal-grid2">
                <label className="cs-field">
                  <span>{t('SMTP host')}</span>
                  <input required maxLength={160} value={smtpHost} onChange={e => setSmtpHost(e.target.value)} />
                </label>
                <label className="cs-field">
                  <span>{t('SMTP port')}</span>
                  <input required type="number" min={1} max={65535} value={smtpPort} onChange={e => setSmtpPort(Number(e.target.value))} />
                </label>
                <label className="cs-field">
                  <span>{t('SMTP username')}</span>
                  <input required maxLength={254} value={smtpUsername} onChange={e => setSmtpUsername(e.target.value)} />
                </label>
                <label className="cs-field">
                  <span>{t('SMTP password / App Password')}</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    required={!hasSmtpPassword}
                    value={smtpPassword}
                    onChange={e => setSmtpPassword(e.target.value)}
                    placeholder={hasSmtpPassword ? t('Encrypted secret saved — leave blank to keep') : 'xxxx xxxx xxxx xxxx'}
                  />
                </label>
              </div>
              <label className="enterprise-check-inline">
                <input type="checkbox" checked={smtpTls} onChange={e => setSmtpTls(e.target.checked)} />
                <span>{t('Use STARTTLS encryption')}</span>
              </label>
            </div>
          )}

          {provider === 'RESEND' && (
            <div className="enterprise-modal-section">
              <label className="cs-field">
                <span>{t('Resend API Key')}</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  required={!hasResendApiKey}
                  value={resendApiKey}
                  onChange={e => setResendApiKey(e.target.value)}
                  placeholder={hasResendApiKey ? t('Encrypted secret saved — leave blank to keep') : 're_...'}
                />
              </label>
            </div>
          )}

          <div className="enterprise-secret-note">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>{t('Credentials are encrypted on the server and never returned in plaintext.')}</span>
          </div>

          {error && <p role="alert" className="enterprise-form-alert">{error}</p>}
          {saveNotice && (
            <p role="status" className="enterprise-form-success">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{saveNotice}</span>
            </p>
          )}

          <div className="enterprise-modal-actions">
            <Button type="button" onClick={onClose}>{t('Close')}</Button>
            <Button type="submit" variant="primary" busy={saving} icon={<Mail size={15} />}>
              {t('Save email configuration')}
            </Button>
          </div>

          {provider !== 'DISABLED' && (
            <div className="enterprise-test-send-box">
              <strong>{t('Send a test email')}</strong>
              <div className="enterprise-test-send-row">
                <input
                  type="email"
                  aria-label={t('Test recipient email')}
                  placeholder="your-email@example.com"
                  value={testToEmail}
                  onChange={e => setTestToEmail(e.target.value)}
                />
                <Button type="button" busy={testing} icon={<Send size={14} />} onClick={handleTestSend}>
                  {t('Send test email')}
                </Button>
              </div>
              {testResult && (
                <p
                  role="status"
                  className={testResult.sent ? 'enterprise-form-success' : 'enterprise-form-alert'}
                >
                  {testResult.message || t(testResult.sent ? 'Test email delivered.' : 'Test email could not be delivered.')}
                </p>
              )}
            </div>
          )}
        </form>
      )}
    </Dialog>
  )
}
