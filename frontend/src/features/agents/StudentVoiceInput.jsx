import { useEffect, useId, useRef, useState } from 'react'
import { Mic, Square, X } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import { transcribeVoice, voiceProviders, voiceStatus, VOICE_RECORDING_MS, VOICE_TYPES } from './jobiVoiceApi.js'
import './jobiVoice.css'

const blank = { phase: 'idle', message: '' }
const selectedProvider = status => status?.available && Object.hasOwn(voiceProviders, status.provider) ? status.provider : null

function release(operation) {
  if (!operation) return
  clearTimeout(operation.timer)
  if (operation.recorder) {
    operation.recorder.ondataavailable = null
    operation.recorder.onstop = null
    operation.recorder.onerror = null
    if (operation.recorder.state !== 'inactive') operation.recorder.stop()
  }
  operation.stream?.getTracks().forEach(track => track.stop())
  operation.controller.abort()
  operation.parts.length = 0
}

export default function StudentVoiceInput({ id, visible, disabled, onTranscript }) {
  const { t } = useI18n()
  const feedbackId = useId()
  const [provider, setProvider] = useState(null)
  const [state, setState] = useState(blank)
  const ready = visible && !disabled
  const [wasReady, setWasReady] = useState(ready)
  if (ready !== wasReady) {
    setWasReady(ready)
    setState(blank)
  }
  const active = useRef(null)
  const deliver = useRef(null)
  const cancelButton = useRef(null)
  const microphone = useRef(null)
  useEffect(() => { deliver.current = onTranscript }, [onTranscript])
  const supported = Boolean(navigator.mediaDevices?.getUserMedia && globalThis.MediaRecorder)

  useEffect(() => {
    if (!visible || !supported) return
    const controller = new AbortController()
    voiceStatus(id, controller.signal).then(result => {
      if (!controller.signal.aborted) setProvider(selectedProvider(result))
    }).catch(() => {
      if (!controller.signal.aborted) setProvider(null)
    })
    return () => controller.abort()
  }, [id, supported, visible])

  useEffect(() => {
    function discard() {
      const old = active.current
      active.current = null
      release(old)
    }
    function onHidden() {
      if (document.hidden) {
        discard()
        setState(blank)
      }
    }
    function onAccountChanged() {
      discard()
      setState(blank)
    }
    window.addEventListener('careersim:account-changed', onAccountChanged)
    document.addEventListener('visibilitychange', onHidden)
    if (!visible || disabled) discard()
    return () => {
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('careersim:account-changed', onAccountChanged)
      discard()
    }
  }, [visible, disabled])

  useEffect(() => {
    if (state.phase === 'permission') cancelButton.current?.focus()
    if (state.phase === 'recording') microphone.current?.focus()
  }, [state.phase])

  function cancel() {
    const old = active.current
    active.current = null
    release(old)
    setState(blank)
    microphone.current?.focus()
  }

  function finish(operation, message) {
    if (active.current !== operation) return
    active.current = null
    release(operation)
    setState({ phase: 'idle', message })
  }

  async function start() {
    if (active.current || disabled || !visible || !provider || document.hidden) return
    const operation = { controller: new AbortController(), parts: [] }
    active.current = operation
    setState({ phase: 'permission', message: 'Waiting for microphone permission…' })
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (active.current !== operation) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      operation.stream = stream
      const mimeType = VOICE_TYPES.find(type => MediaRecorder.isTypeSupported?.(type))
      const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 64_000, ...(mimeType && { mimeType }) })
      operation.recorder = recorder
      recorder.ondataavailable = event => {
        if (active.current === operation && event.data.size) operation.parts.push(event.data)
      }
      recorder.onerror = () => finish(operation, 'Microphone is unavailable. You can still type.')
      recorder.onstop = async () => {
        clearTimeout(operation.timer)
        stream.getTracks().forEach(track => track.stop())
        if (active.current !== operation) return
        setState({ phase: 'transcribing', message: 'Transcribing…' })
        try {
          const result = await transcribeVoice(id, operation.parts, recorder.mimeType || operation.parts[0]?.type || mimeType || '', provider, operation.controller.signal)
          if (active.current !== operation) return
          const text = typeof result?.text === 'string' ? result.text.trim() : ''
          const message = !text ? 'No transcript was available. Try recording again or type your message.'
            : deliver.current?.(text) ? 'Transcript added to your draft.' : 'Your draft is too long to add this transcript. Shorten it and record again.'
          finish(operation, message)
        } catch (failure) {
          if (failure.status === 409) {
            const latest = await voiceStatus(id, operation.controller.signal).catch(() => null)
            if (active.current !== operation) return
            setProvider(selectedProvider(latest))
            finish(operation, 'The voice provider changed. Confirm again before recording.')
            return
          }
          const message = failure.message === 'VOICE_SIZE' ? 'The recording was empty or too large. Try a shorter clip.'
            : failure.status === 422 ? 'No transcript was available. Try recording again or type your message.'
              : 'Could not transcribe the recording. You can still type.'
          finish(operation, message)
        }
      }
      recorder.start()
      operation.timer = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, VOICE_RECORDING_MS)
      setState({ phase: 'recording', message: 'Recording…' })
    } catch (failure) {
      finish(operation, failure.name === 'NotAllowedError' || failure.name === 'SecurityError'
        ? 'Microphone access was denied. You can still type.' : 'Microphone is unavailable. You can still type.')
    }
  }

  if (!visible) return null
  const phase = disabled ? 'idle' : state.phase
  const label = t(!provider || !supported ? 'Voice input unavailable' : phase === 'recording' ? 'Stop and transcribe' : 'Voice input')
  return <div className="jobi-voice">
    <Button ref={microphone} className="student-icon-button jobi-voice-mic" type="button"
      aria-label={label} title={label} disabled={!provider || !supported || disabled || phase === 'permission' || phase === 'transcribing'}
      aria-controls={phase === 'notice' ? feedbackId : undefined}
      aria-pressed={phase === 'recording'} icon={phase === 'recording' ? <Square size={15} fill="currentColor" /> : <Mic size={19} />}
      onClick={() => {
        if (phase === 'recording') {
          if (active.current?.recorder.state === 'recording') active.current.recorder.stop()
        } else setState({ phase: phase === 'notice' ? 'idle' : 'notice', message: '' })
      }} />
    {phase === 'notice' && <div id={feedbackId} className="jobi-voice-feedback">
      <p>{t('Record up to 45 seconds. When you stop, JobVibe sends the clip to {provider} for transcription. Review the draft before sending.').replace('{provider}', voiceProviders[provider])}</p>
      <div className="jobi-voice-notice-actions">
        <Button onClick={start}>{t('Start recording')}</Button>
        <Button aria-label={t('Cancel voice input')} onClick={cancel}>{t('Cancel')}</Button>
      </div>
    </div>}
    {phase !== 'notice' && state.message && !disabled && <div className="jobi-voice-feedback">
      <p role="status">{t(state.message)}</p>
      {phase !== 'idle' && <Button ref={cancelButton} className="student-icon-button" aria-label={t('Cancel voice input')} title={t('Cancel voice input')} icon={<X size={16} />} onClick={cancel} />}
    </div>}
  </div>
}
