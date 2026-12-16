import { useEffect, useId, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import FeedbackPanel from '../../../shared/ui/FeedbackPanel.jsx'
import FormField from '../../../shared/ui/FormField.jsx'
import {
  TTS_MODES,
  TTS_MODEL_SUGGESTIONS,
  TTS_VOICES,
  createTtsController,
  fetchAdminTtsConfig,
  saveAdminTtsConfig,
} from '../../agents/ttsPlayer.js'

const MODE_LABELS = {
  BROWSER: 'Browser speech (Free)',
  OPENAI: 'OpenAI Audio',
  DISABLED: 'Disabled',
}

export default function AdminVoiceTtsCard() {
  const { t } = useI18n()
  const datalistId = useId()
  const [loaded, setLoaded] = useState(false)
  const [mode, setMode] = useState('BROWSER')
  const [model, setModel] = useState('gpt-4o-mini-tts')
  const [voice, setVoice] = useState('alloy')
  const [stored, setStored] = useState(false)
  const [canReuseOpenAiKey, setCanReuseOpenAiKey] = useState(false)
  const [reuseVoiceKey, setReuseVoiceKey] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [sampleText, setSampleText] = useState('Xin chào! Tôi là Jobi, trợ lý khám phá nghề nghiệp trên JobVibe.')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [playback, setPlayback] = useState({ id: null, status: 'idle', error: '' })
  const controllerRef = useRef(null)

  useEffect(() => {
    controllerRef.current = createTtsController({ onStateChange: setPlayback })
    return () => controllerRef.current?.stop()
  }, [])

  useEffect(() => {
    let active = true
    fetchAdminTtsConfig()
      .then(data => {
        if (!active || !data) return
        setMode(TTS_MODES.includes(data.mode) ? data.mode : 'BROWSER')
        if (data.model) setModel(data.model)
        if (data.voice) setVoice(data.voice)
        setStored(Boolean(data.stored))
        setCanReuseOpenAiKey(Boolean(data.canReuseOpenAiKey))
        setReuseVoiceKey(Boolean(data.reuseVoiceKey))
        setLoaded(true)
      })
      .catch(() => {
        if (active) setLoaded(true)
      })
    return () => { active = false }
  }, [])

  async function save(event) {
    event.preventDefault()
    if (busy) return
    setBusy('save')
    setError('')
    setStatusMessage('')
    try {
      const payload = {
        mode,
        model: mode === 'OPENAI' ? model.trim() || 'gpt-4o-mini-tts' : model.trim(),
        voice: voice || 'alloy',
        apiKey: mode === 'OPENAI' && !reuseVoiceKey ? apiKey.trim() : '',
        reuseVoiceKey: mode === 'OPENAI' ? reuseVoiceKey : false,
      }
      const saved = await saveAdminTtsConfig(payload)
      setMode(TTS_MODES.includes(saved?.mode) ? saved.mode : mode)
      if (saved?.model) setModel(saved.model)
      if (saved?.voice) setVoice(saved.voice)
      setStored(Boolean(saved?.stored))
      if (saved?.canReuseOpenAiKey !== undefined) setCanReuseOpenAiKey(Boolean(saved.canReuseOpenAiKey))
      if (saved?.reuseVoiceKey !== undefined) setReuseVoiceKey(Boolean(saved.reuseVoiceKey))
      setApiKey('')
      setStatusMessage('Text-to-speech settings saved.')
    } catch (failure) {
      setError(failure?.message || 'Could not save text-to-speech settings.')
    } finally {
      setBusy('')
    }
  }

  async function testPlayback() {
    if (busy || mode === 'DISABLED' || !sampleText.trim()) return
    setError('')
    setStatusMessage('')
    setBusy('test')
    try {
      const result = await controllerRef.current?.play({
        id: 'admin-tts-test',
        text: sampleText,
        mode,
        testPath: '/v2/admin/jobi-voice/tts/test',
        testBody: {
          mode,
          model: model.trim() || 'gpt-4o-mini-tts',
          voice: voice || 'alloy',
          apiKey: mode === 'OPENAI' && !reuseVoiceKey ? apiKey.trim() : '',
          reuseVoiceKey: mode === 'OPENAI' ? reuseVoiceKey : false,
          text: sampleText.trim(),
        },
      })
      if (result?.ok) {
        setStatusMessage('Text-to-speech playback succeeded.')
      } else if (result && !result.aborted) {
        setError(result.error || 'Text-to-speech test failed.')
      }
    } catch (failure) {
      setError(failure?.message || 'Text-to-speech test failed.')
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="cs-surface cs-stack agent-voice-section" aria-label={t('Text to speech (Read Replies Aloud)')}>
      <div className="agent-voice-heading">
        <div>
          <h2>{t('Text to speech (Read Replies Aloud)')}</h2>
          <p className="cs-caption" style={{ margin: '4px 0 0' }}>
            {t('Choose how Jobi reads answers aloud for candidates.')}
          </p>
        </div>
        <span className="agent-connection-status">{t(MODE_LABELS[mode] ?? 'Browser speech (Free)')}</span>
      </div>

      <form className="cs-stack agent-voice-form" onSubmit={save}>
        <div className="agent-form-columns">
          <FormField label={t('Speech output mode')}>
            <select value={mode} disabled={!loaded || Boolean(busy)} onChange={e => { setMode(e.target.value); setError(''); setStatusMessage('') }}>
              {TTS_MODES.map(value => (
                <option key={value} value={value}>{t(MODE_LABELS[value])}</option>
              ))}
            </select>
          </FormField>

          {mode === 'OPENAI' ? (
            <FormField label={t('Voice profile')}>
              <select value={voice} disabled={Boolean(busy)} onChange={e => setVoice(e.target.value)}>
                {TTS_VOICES.map(item => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </FormField>
          ) : mode === 'BROWSER' ? (
            <FormField label={t('Voice profile')}>
              <p className="cs-caption" style={{ margin: '6px 0 0' }}>
                {t('Using the candidate’s browser/system voice automatically.')}
              </p>
            </FormField>
          ) : null}
        </div>

        {mode === 'OPENAI' && (
          <>
            <div className="agent-form-columns">
              <FormField label={t('TTS Model ID')} required>
                <input
                  required
                  maxLength={128}
                  list={datalistId}
                  value={model}
                  disabled={Boolean(busy)}
                  onChange={e => setModel(e.target.value)}
                />
              </FormField>

              {!reuseVoiceKey && (
                <FormField
                  label={t('OpenAI TTS API key')}
                  required={!stored}
                  hint={t(stored ? 'A key is stored. Enter a new key to replace it.' : 'Saved securely on the server. The key is never shown again.')}
                >
                  <input
                    required={!stored}
                    type="password"
                    autoComplete="new-password"
                    maxLength={4096}
                    value={apiKey}
                    disabled={Boolean(busy)}
                    onCopy={e => e.preventDefault()}
                    onCut={e => e.preventDefault()}
                    onChange={e => setApiKey(e.target.value)}
                  />
                </FormField>
              )}
            </div>

            {canReuseOpenAiKey && (
              <label className="agent-key-mode-option">
                <input
                  type="checkbox"
                  checked={reuseVoiceKey}
                  disabled={Boolean(busy)}
                  onChange={e => setReuseVoiceKey(e.target.checked)}
                />
                <span>{t('Reuse saved OpenAI API key from model pool')}</span>
              </label>
            )}
            <datalist id={datalistId}>
              {TTS_MODEL_SUGGESTIONS.map(item => <option key={item} value={item} />)}
            </datalist>
          </>
        )}

        <div className="agent-tts-test-row">
          <FormField label={t('Sample phrase to read aloud')}>
            <input
              maxLength={400}
              value={sampleText}
              disabled={mode === 'DISABLED' || Boolean(busy)}
              onChange={e => setSampleText(e.target.value)}
            />
          </FormField>
          <Button
            type="button"
            variant="secondary"
            disabled={mode === 'DISABLED' || !sampleText.trim() || Boolean(busy)}
            busy={busy === 'test' || playback.status === 'loading'}
            icon={<Volume2 size={16} />}
            onClick={testPlayback}
          >
            {t('Test TTS playback')}
          </Button>
        </div>

        {playback.status === 'error' && playback.error && !error && <FeedbackPanel kind="error">{t(playback.error)}</FeedbackPanel>}
        {error && <FeedbackPanel kind="error">{t(error)}</FeedbackPanel>}
        {statusMessage && !error && <FeedbackPanel kind="success">{t(statusMessage)}</FeedbackPanel>}

        <div className="cs-actions agent-voice-actions">
          <Button variant="primary" type="submit" busy={busy === 'save'} disabled={Boolean(busy)}>
            {t('Save TTS settings')}
          </Button>
        </div>
      </form>
    </section>
  )
}
