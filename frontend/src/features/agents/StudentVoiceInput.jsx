import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Mic, Square, X } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import { adminVoiceAvailability, mapVoiceErrorMessage, transcribeVoice, voiceProviders, voiceStatus, voiceUnavailableLabel } from './jobiVoiceApi.js'
import useVoiceRecorder from './useVoiceRecorder.js'
import VoiceRecorderBanner from './VoiceRecorderBanner.jsx'
import './jobiVoice.css'

const selectedProvider = status => status?.available && Object.hasOwn(voiceProviders, status.provider) ? status.provider : null

function consentKey(owner, provider) {
  return provider ? `careersim_voice_consent_${owner || 'current'}_${provider}` : ''
}

function hasStoredConsent(owner, provider) {
  const key = consentKey(owner, provider)
  if (!key) return false
  try {
    return sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function saveStoredConsent(owner, provider) {
  const key = consentKey(owner, provider)
  if (!key) return
  try {
    sessionStorage.setItem(key, '1')
  } catch {
    /* Private browsing may restrict sessionStorage. */
  }
}

function clearStoredConsent(owner, provider) {
  const key = consentKey(owner, provider)
  if (!key) return
  try {
    sessionStorage.removeItem(key)
  } catch {
    /* Ignore sessionStorage restrictions. */
  }
}

export default function StudentVoiceInput({ owner, id, visible, disabled, onTranscript }) {
  const { t } = useI18n()
  const feedbackId = useId()
  const [provider, setProvider] = useState(null)
  const [unavailableReason, setUnavailableReason] = useState(null)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [feedback, setFeedback] = useState({ kind: 'idle', message: '' })
  const ready = visible && !disabled
  const [wasReady, setWasReady] = useState(ready)
  if (ready !== wasReady) {
    setWasReady(ready)
    setNoticeOpen(false)
    setFeedback({ kind: 'idle', message: '' })
  }

  const deliverRef = useRef(onTranscript)
  const cancelButtonRef = useRef(null)
  const microphoneRef = useRef(null)
  const providerRef = useRef(provider)
  const lastCheckRef = useRef(0)
  useEffect(() => { deliverRef.current = onTranscript }, [onTranscript])
  useEffect(() => { providerRef.current = provider }, [provider])

  const supported = typeof navigator !== 'undefined'
    && Boolean(navigator.mediaDevices?.getUserMedia && globalThis.MediaRecorder)

  const checkStatus = useCallback((signal, force = false) => {
    if (!supported || !id) return Promise.resolve(null)
    const now = Date.now()
    if (!force && now - lastCheckRef.current < 1500) return Promise.resolve(null)
    lastCheckRef.current = now
    return voiceStatus(id, signal)
      .then(result => {
        if (!signal?.aborted) {
          const next = selectedProvider(result)
          setProvider(next)
          setUnavailableReason(next ? null : (result?.reason || 'NOT_CONFIGURED'))
        }
        return result
      })
      .catch(() => {
        if (!signal?.aborted) {
          setProvider(null)
          setUnavailableReason('NOT_CONFIGURED')
        }
        return null
      })
  }, [id, supported])

  useEffect(() => {
    if (!visible || !supported) return undefined
    const controller = new AbortController()
    void checkStatus(controller.signal, true)
    const onFocus = () => {
      if (visible && !document.hidden) void checkStatus(controller.signal, false)
    }
    window.addEventListener('focus', onFocus)
    return () => {
      controller.abort()
      window.removeEventListener('focus', onFocus)
    }
  }, [visible, supported, checkStatus])

  void adminVoiceAvailability

  const recorder = useVoiceRecorder({
    enabled: Boolean(visible && !disabled && provider),
    onAbortReset: () => {
      setNoticeOpen(false)
      setFeedback({ kind: 'idle', message: '' })
    },
    onRecorded: async ({ parts, mimeType, signal }) => {
      const currentProvider = providerRef.current
      try {
        const result = await transcribeVoice(id, parts, mimeType, currentProvider, signal)
        if (signal.aborted) return
        const text = typeof result?.text === 'string' ? result.text.trim() : ''
        if (!text) {
          setFeedback({ kind: 'warning', message: 'No transcript was available. Try recording again or type your message.' })
          return
        }
        if (deliverRef.current?.(text)) {
          setFeedback({ kind: 'success', message: 'Transcript ready — review and press Send.' })
        } else {
          setFeedback({ kind: 'warning', message: 'Your draft is too long to add this transcript. Shorten it and record again.' })
        }
      } catch (failure) {
        if (signal.aborted) return
        if (failure?.status === 409) {
          clearStoredConsent(owner, currentProvider)
          const latest = await voiceStatus(id, signal).catch(() => null)
          if (signal.aborted) return
          setProvider(selectedProvider(latest))
          setFeedback({ kind: 'warning', message: 'The voice provider changed. Confirm again before recording.' })
          return
        }
        setFeedback({ kind: 'error', message: mapVoiceErrorMessage(failure) })
      }
    },
  })

  useEffect(() => {
    if (recorder.phase === 'permission') cancelButtonRef.current?.focus()
    if (recorder.phase === 'recording') microphoneRef.current?.focus()
  }, [recorder.phase])

  function handleStartRecording() {
    if (disabled || !visible || !provider || document.hidden) return
    saveStoredConsent(owner, provider)
    setNoticeOpen(false)
    setFeedback({ kind: 'idle', message: '' })
    void recorder.start({
      onDenied: () => setFeedback({ kind: 'error', message: 'Microphone access was denied. You can still type.' }),
      onUnavailable: () => setFeedback({ kind: 'error', message: 'Microphone is unavailable. You can still type.' }),
    })
  }

  function handleCancel() {
    recorder.cancel()
    setNoticeOpen(false)
    setFeedback({ kind: 'idle', message: '' })
    microphoneRef.current?.focus()
  }

  if (!visible) return null

  const phase = disabled ? 'idle' : (noticeOpen && recorder.phase === 'idle' ? 'notice' : recorder.phase)
  const label = t(!provider || !supported
    ? voiceUnavailableLabel(unavailableReason, supported)
    : phase === 'recording' ? 'Stop and transcribe' : 'Voice input')

  return (
    <div className="jobi-voice">
      <Button
        ref={microphoneRef}
        className="student-icon-button jobi-voice-mic"
        type="button"
        aria-label={label}
        title={label}
        disabled={!provider || !supported || disabled || phase === 'permission' || phase === 'transcribing'}
        aria-controls={phase === 'notice' ? feedbackId : undefined}
        aria-pressed={phase === 'recording'}
        icon={phase === 'recording' ? <Square size={15} fill="currentColor" /> : <Mic size={19} />}
        onClick={() => {
          if (phase === 'recording') {
            recorder.stop()
          } else if (phase === 'notice') {
            setNoticeOpen(false)
          } else if (hasStoredConsent(owner, provider)) {
            handleStartRecording()
          } else {
            setFeedback({ kind: 'idle', message: '' })
            setNoticeOpen(true)
          }
        }}
      />

      {phase === 'notice' && (
        <div id={feedbackId} className="jobi-voice-feedback">
          <p>{t('Record up to 45 seconds. When you stop, JobVibe sends the clip to {provider} for transcription. Review the draft before sending.').replace('{provider}', voiceProviders[provider])}</p>
          <div className="jobi-voice-notice-actions">
            <Button type="button" variant="primary" onClick={handleStartRecording}>{t('Start recording')}</Button>
            <Button type="button" aria-label={t('Cancel voice input')} onClick={handleCancel}>{t('Cancel')}</Button>
          </div>
        </div>
      )}

      {phase === 'permission' && !disabled && (
        <div className="jobi-voice-feedback">
          <p role="status">{t('Waiting for microphone permission…')}</p>
          <Button
            ref={cancelButtonRef}
            type="button"
            className="student-icon-button"
            aria-label={t('Cancel voice input')}
            title={t('Cancel voice input')}
            icon={<X size={16} />}
            onClick={handleCancel}
          />
        </div>
      )}

      {(phase === 'recording' || phase === 'transcribing') && !disabled && (
        <VoiceRecorderBanner
          phase={phase}
          formattedElapsed={recorder.formattedElapsed}
          formattedMax={recorder.formattedMax}
          onStop={recorder.stop}
          onCancel={handleCancel}
        />
      )}

      {phase === 'idle' && feedback.message && !disabled && (
        <div className={`jobi-voice-feedback jobi-voice-feedback--${feedback.kind}`}>
          <p role="status">{t(feedback.message)}</p>
        </div>
      )}
    </div>
  )
}
