import { useEffect, useState } from 'react'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { command } from '../../../shared/api/coreApi.js'
import { STT_MODEL_SUGGESTIONS } from '../../agents/ttsPlayer.js'
import AdminVoiceTtsCard from './AdminVoiceTtsCard.jsx'
import { voiceProviders } from '../../agents/jobiVoiceApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import FeedbackPanel from '../../../shared/ui/FeedbackPanel.jsx'
import FormField from '../../../shared/ui/FormField.jsx'

const path = '/v2/admin/jobi-voice/connection'
const emptyResults = { key: false, transcript: '', saved: false, error: '' }

export default function AdminVoiceCheck() {
  const { t } = useI18n()
  const [providerChoice, setProviderChoice] = useState('')
  const [settings, setSettings] = useState(null)
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [busy, setBusy] = useState('')
  const [results, setResults] = useState(emptyResults)
  const [readFailed, setReadFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const secure = window.isSecureContext !== false
  const provider = providerChoice || settings?.provider || 'groq'
  const loaded = settings?.provider === provider && !readFailed
  const canTest = loaded && model.trim() && (apiKey.trim() || settings.stored || settings.available)
  const canSave = loaded && model.trim() && (apiKey.trim() || settings.stored)
  const disabled = !secure || Boolean(busy)

  useEffect(() => {
    const request = new AbortController()
    const query = providerChoice ? '?provider=' + encodeURIComponent(providerChoice) : ''
    apiRequest(path + query, { signal: request.signal, cache: 'no-store' }).then(result => {
      if (!request.signal.aborted) {
        setSettings(result)
        setModel(result.model)
      }
    }).catch(() => {
      if (!request.signal.aborted) setReadFailed(true)
    })
    return () => request.abort()
  }, [providerChoice, reload])

  function changeProvider(next) {
    setProviderChoice(next)
    setSettings(null)
    setModel('')
    setApiKey('')
    setResults(emptyResults)
    setReadFailed(false)
  }

  async function perform(action) {
    if (disabled || (action === 'save' ? !canSave : !canTest)) return
    setBusy(action)
    const field = { key: 'key', voice: 'transcript', save: 'saved' }[action]
    setResults(current => ({ ...current, error: '', [field]: emptyResults[field] }))
    const input = { provider, model: model.trim(), apiKey: apiKey.trim() || null }
    try {
      if (action === 'save') {
        const result = await command(path, input, undefined, 'PUT')
        setSettings(result)
        setModel(result.model)
        setApiKey('')
        setResults(current => ({ ...current, saved: true }))
      } else if (action === 'key') {
        await command(path + '/test-key', input)
        setResults(current => ({ ...current, key: true }))
      } else {
        const result = await command(path + '/test-voice', input)
        setResults(current => ({ ...current, transcript: result.text }))
      }
    } catch (failure) {
      setResults(current => ({ ...current, error: failure.message }))
    } finally {
      setBusy('')
    }
  }

  return <div className="agent-voice-sections">
  <section className="cs-surface cs-stack agent-settings">
    <div className="agent-voice-heading">
      <h2>{t('Speech to text')}</h2>
      {loaded && settings.activeProvider && <span className="agent-connection-status">
        {t('Active provider')} · {voiceProviders[settings.activeProvider]}
      </span>}
    </div>
    <p className="cs-caption">
      {t('Platform-wide voice setting — saving here activates immediately without needing a new Agent version.')}
    </p>
    {readFailed && <FeedbackPanel kind="error" action={<Button onClick={() => { setReadFailed(false); setReload(n => n + 1) }}>{t('Retry')}</Button>}>
      {t('Could not check the voice connection. Try again.')}
    </FeedbackPanel>}
    <form className="cs-stack agent-voice-form" onSubmit={event => { event.preventDefault(); void perform('save') }}>
      <div className="agent-form-columns">
        <FormField label={t('Provider')}>
          <select value={provider} disabled={Boolean(busy) || (!settings && !readFailed)} onChange={event => changeProvider(event.target.value)}>
            {Object.entries(voiceProviders).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </FormField>
        <FormField label={t('Model ID')} required>
          <input value={model} required maxLength={128} list="stt-model-suggestions" disabled={!loaded || disabled} autoComplete="off" spellCheck={false}
            onChange={event => { setModel(event.target.value); setResults(emptyResults) }} />
        </FormField>
      </div>
      <datalist id="stt-model-suggestions">
        {STT_MODEL_SUGGESTIONS.map(item => <option key={item} value={item} />)}
      </datalist>
      <FormField label={t('API key')} hint={loaded && settings.stored ? t('A key is stored. Enter a new key to replace it.') : undefined}>
        <input type="password" value={apiKey} maxLength={4096} autoComplete="new-password" disabled={!loaded || disabled}
          onCopy={event => event.preventDefault()} onCut={event => event.preventDefault()}
          onChange={event => { setApiKey(event.target.value); setResults(emptyResults) }} />
      </FormField>
      {!secure && <p className="cs-caption">{t('Use HTTPS or localhost to enter model keys.')}</p>}
      <div className="cs-actions agent-voice-actions">
        <Button disabled={disabled || !canTest} busy={busy === 'key'} onClick={() => perform('key')}>{t('Test API key')}</Button>
        <Button disabled={disabled || !canTest} busy={busy === 'voice'} onClick={() => perform('voice')}>{t('Test voice')}</Button>
        <Button variant="primary" type="submit" disabled={disabled || !canSave} busy={busy === 'save'}>{t('Save and activate')}</Button>
      </div>
    </form>
    {results.error && <FeedbackPanel kind="error">{t(results.error)}</FeedbackPanel>}
    {results.key && <FeedbackPanel kind="success">{t('API key can access this model.')}</FeedbackPanel>}
    {results.transcript && <FeedbackPanel kind="success" title={t('Sample transcript')}>{results.transcript}</FeedbackPanel>}
    {results.saved && <FeedbackPanel kind="success">{t('Voice input is configured.')}</FeedbackPanel>}
  </section>
  <AdminVoiceTtsCard />
  </div>
}
