import { useId, useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import Dialog from '../../../shared/ui/Dialog.jsx'
import FeedbackPanel from '../../../shared/ui/FeedbackPanel.jsx'
import FormField from '../../../shared/ui/FormField.jsx'
import { platformCommand } from '../agentPlatform/platformApi.js'

const modelsPath = '/v2/admin/agent-platform/models'
const testMessages = {
  PROVIDER_AUTH_REJECTED: 'The provider rejected this API key.',
  PROVIDER_PERMISSION_REJECTED: 'This API key lacks access to the model.',
  PROVIDER_PAYMENT_REQUIRED: 'The provider requires an active billing account.',
  PROVIDER_MODEL_UNAVAILABLE: 'This model ID is unavailable to the provider.',
  PROVIDER_RATE_LIMITED: 'The provider rate limit or quota was reached.',
  PROVIDER_TRANSPORT_DEADLINE: 'The model test timed out.',
  PROVIDER_NOT_CONFIGURED: 'No usable key is configured for this model.',
  PROVIDER_DISABLED: 'This provider is disabled on the server.',
  PROVIDER_HTTP_UNAVAILABLE: 'The provider is temporarily unavailable (5xx). Try again later or use another model.',
  PROVIDER_NETWORK_UNAVAILABLE: 'JobVibe could not reach the provider. Check connectivity and retry.',
  PROVIDER_REJECTED: 'The provider rejected the request. Check the model ID and its availability.',
  MALFORMED_OUTPUT: 'The provider returned no usable test response.',
}

function TestResult({ result }) {
  const { t } = useI18n()
  if (!result) return null
  const message = result.connected
    ? t('Model responded.') + ' ' + result.elapsedMs + ' ms'
    : t(testMessages[result.status] || result.message || 'The model could not respond. Try again.')
  return <FeedbackPanel kind={result.connected ? 'success' : 'error'}>{message}</FeedbackPanel>
}

export function SavedModelTest({ model, testLabel, disabled, children }) {
  const { t } = useI18n()
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState(null)

  async function run() {
    if (testing || disabled || !model?.available) return
    setTesting(true)
    setResult(null)
    try {
      setResult(await platformCommand(modelsPath + '/test', { modelKey: model.key }))
    } catch (failure) {
      setResult({ message: failure.message })
    } finally {
      setTesting(false)
    }
  }

  const testButton = <Button icon={<FlaskConical size={16} />} variant="quiet" title={t('Test')} aria-label={testLabel} busy={testing}
    disabled={disabled || !model?.available} onClick={run} />
  return <>{children(testButton, testing)}<TestResult result={result} /></>
}

export function ModelConnectionDialog({ initialProvider, selection, lockProvider = false, onClose, onSaved }) {
  const { t } = useI18n()
  const formId = useId()
  const [provider, setProvider] = useState(selection?.provider ?? (initialProvider === 'openai' ? 'openai' : 'gemini'))
  const [model, setModel] = useState(selection?.model ?? '')
  const [apiKey, setApiKey] = useState('')
  const [busy, setBusy] = useState('')
  const [test, setTest] = useState(null)
  const [error, setError] = useState('')
  const ready = Boolean(model.trim() && apiKey.trim())
  const rotation = selection?.managed && selection.provider === provider && selection.model === model.trim()

  function update(setter, value) {
    setter(value)
    setTest(null)
    setError('')
  }

  async function submit(operation) {
    if (!ready || busy) return
    setBusy(operation)
    setError('')
    if (operation === 'test') setTest(null)
    const input = { provider, model: model.trim(), apiKey: apiKey.trim() }
    try {
      if (operation === 'test') {
        setTest(await platformCommand(modelsPath + '/test', input))
      } else {
        const saved = rotation
          ? await platformCommand(modelsPath + '/credentials', { modelKey: selection.key, apiKey: input.apiKey }, undefined, 'PUT')
          : await platformCommand(modelsPath, input)
        onSaved(saved)
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy('')
    }
  }

  return <Dialog title={t(selection ? 'Edit connection' : 'Add model')} closeLabel={t('Close dialog')} busy={Boolean(busy)} onRequestClose={onClose}
    footer={<>
      <Button disabled={Boolean(busy)} onClick={onClose}>{t('Cancel')}</Button>
      <Button icon={<FlaskConical size={16} />} busy={busy === 'test'} disabled={!ready || Boolean(busy)} onClick={() => submit('test')}>{t('Test model')}</Button>
      <Button variant="primary" type="submit" form={formId} busy={busy === 'save'} disabled={!ready || Boolean(busy)}>{t('Save')}</Button>
    </>}>
    <form className="cs-stack" id={formId} onSubmit={event => { event.preventDefault(); void submit('save') }}>
      <div className="agent-form-columns">
        <FormField label={t('Provider')}>
          <select value={provider} disabled={lockProvider || Boolean(busy)} onChange={event => update(setProvider, event.target.value)}>
            <option value="gemini">Google Gemini</option>
            <option value="openai">OpenAI</option>
          </select>
        </FormField>
        <FormField label={t('Model ID')} required>
          <input required maxLength={128} value={model} autoComplete="off" spellCheck={false} disabled={Boolean(busy)} onChange={event => update(setModel, event.target.value)} />
        </FormField>
      </div>
      <FormField label={t('API key')} required hint={t('Saved securely on the server. The key is never shown again.')}>
        <input required type="password" autoComplete="new-password" maxLength={4096} value={apiKey} disabled={Boolean(busy)} onCopy={event => event.preventDefault()} onCut={event => event.preventDefault()} onChange={event => update(setApiKey, event.target.value)} />
      </FormField>
      <TestResult result={test} />
      {error && <FeedbackPanel kind="error">{t(error)}</FeedbackPanel>}
    </form>
  </Dialog>
}
