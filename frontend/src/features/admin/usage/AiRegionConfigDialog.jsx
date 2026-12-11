import { useState } from 'react'
import { CheckCircle2, FlaskConical, ShieldAlert } from 'lucide-react'
import { command } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import Dialog from '../../../shared/ui/Dialog.jsx'
import FeedbackPanel from '../../../shared/ui/FeedbackPanel.jsx'
import FormField from '../../../shared/ui/FormField.jsx'

const PROVIDERS = ['SYSTEM_DEFAULT', 'GEMINI', 'OPENAI', 'GROQ', 'DISABLED']

export default function AiRegionConfigDialog({ region, onClose, onSaved }) {
  const { t } = useI18n()
  const regionKey = region?.regionKey

  const [provider, setProvider] = useState(region?.provider || 'SYSTEM_DEFAULT')
  const [modelName, setModelName] = useState(region?.modelName || '')
  const [baseUrl, setBaseUrl] = useState(region?.baseUrl || '')
  const [apiKey, setApiKey] = useState('')
  const [clearApiKey, setClearApiKey] = useState(false)
  const [enabled, setEnabled] = useState(region?.enabled !== false)
  const [timeoutMs, setTimeoutMs] = useState(region?.timeoutMs ?? 25000)

  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [error, setError] = useState('')
  const [savedNotice, setSavedNotice] = useState('')
  const [testResult, setTestResult] = useState(null)

  async function handleSave(event) {
    event.preventDefault()
    if (!regionKey) return
    setSaving(true)
    setError('')
    setSavedNotice('')
    try {
      const payload = {
        provider,
        modelName: modelName.trim(),
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        clearApiKey: Boolean(clearApiKey),
        enabled: Boolean(enabled),
        timeoutMs: Math.min(120000, Math.max(1000, Number(timeoutMs) || 25000)),
      }
      const updated = await command(
        `/v2/admin/ai-regions/${encodeURIComponent(regionKey)}/config`,
        payload,
        undefined,
        'PUT',
      )
      setApiKey('')
      setClearApiKey(false)
      setSavedNotice(t('AI region configuration saved.'))
      onSaved?.(updated)
    } catch (failure) {
      setError(failure.message || t('Could not save AI region configuration.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleTest() {
    if (!regionKey) return
    setTesting(true)
    setError('')
    setTestResult(null)
    try {
      const res = await command(
        `/v2/admin/ai-regions/${encodeURIComponent(regionKey)}/test`,
        {},
      )
      setTestResult(res)
    } catch (failure) {
      setError(failure.message || t('Could not test AI region connection.'))
    } finally {
      setTesting(false)
    }
  }

  return (
    <Dialog
      className="ai-region-dialog"
      title={`${t('Configure API / Model')} · ${region?.displayName || regionKey}`}
      description={region?.description || undefined}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      <form className="ai-region-config-form" onSubmit={handleSave}>
        {region?.managedBy === 'AGENT_BUILDER' && (
          <FeedbackPanel kind="info">
            {t('Core agent prompts and model routing for this region are primarily managed in Agent Builder.')}
          </FeedbackPanel>
        )}

        {error && <p role="alert" className="ai-region-alert">{error}</p>}
        {savedNotice && (
          <p role="status" className="ai-region-success">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{savedNotice}</span>
          </p>
        )}

        <div className="ai-region-form-grid">
          <FormField label={t('Provider')}>
            <select
              aria-label={t('Provider')}
              value={provider}
              onChange={e => setProvider(e.target.value)}
            >
              {PROVIDERS.map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </FormField>

          <FormField label={t('Model')}>
            <input
              aria-label={t('Model')}
              maxLength={140}
              placeholder="gemini-2.5-flash"
              value={modelName}
              onChange={e => setModelName(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label={t('Custom base URL (Optional)')}>
          <input
            aria-label={t('Custom base URL (Optional)')}
            type="url"
            maxLength={300}
            placeholder="https://api.openai.com/v1"
            value={baseUrl}
            onChange={e => setBaseUrl(e.target.value)}
          />
        </FormField>

        <FormField
          label={t('Provider API Key')}
          hint={
            region?.hasApiKey
              ? t('Encrypted key is saved on server. Leave blank to keep it unchanged.')
              : t('No custom key stored. Leave blank to use server environment config.')
          }
        >
          <input
            aria-label={t('Provider API Key')}
            type="password"
            autoComplete="new-password"
            disabled={clearApiKey}
            placeholder={region?.hasApiKey ? t('Enter new API key to replace existing') : t('Enter provider API key')}
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
          />
        </FormField>

        {region?.hasApiKey && (
          <label className="ai-region-check">
            <input
              type="checkbox"
              checked={clearApiKey}
              onChange={e => {
                setClearApiKey(e.target.checked)
                if (e.target.checked) setApiKey('')
              }}
            />
            <span>{t('Clear stored API key')}</span>
          </label>
        )}

        <div className="ai-region-form-grid">
          <FormField label={t('Timeout (ms)')}>
            <input
              aria-label={t('Timeout (ms)')}
              type="number"
              min={1000}
              max={120000}
              step={500}
              value={timeoutMs}
              onChange={e => setTimeoutMs(Number(e.target.value))}
            />
          </FormField>

          <div className="ai-region-enable-wrap">
            <label className="ai-region-check">
              <input
                type="checkbox"
                checked={enabled}
                onChange={e => setEnabled(e.target.checked)}
              />
              <span>{t('Enable this AI region')}</span>
            </label>
          </div>
        </div>

        {testResult && (
          <div
            role="status"
            className={testResult.ok ? 'ai-region-test-ok' : 'ai-region-test-fail'}
          >
            <div className="ai-region-test-head">
              {testResult.ok ? <CheckCircle2 size={16} aria-hidden="true" /> : <ShieldAlert size={16} aria-hidden="true" />}
              <strong>
                {testResult.ok ? t('Connection probe succeeded') : t('Connection probe reported an issue')}
              </strong>
              <span>
                {testResult.provider} · {testResult.modelName || '—'} · {testResult.latencyMs ?? 0} ms
              </span>
            </div>
            {testResult.message && <p>{testResult.message}</p>}
          </div>
        )}

        <div className="ai-region-modal-footer">
          <Button
            type="button"
            icon={<FlaskConical size={15} />}
            busy={testing}
            disabled={saving}
            onClick={handleTest}
          >
            {t('Test connection')}
          </Button>
          <div className="cs-actions">
            <Button type="button" disabled={saving || testing} onClick={onClose}>
              {t('Close')}
            </Button>
            <Button type="submit" variant="primary" busy={saving} disabled={testing}>
              {t('Save configuration')}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  )
}
