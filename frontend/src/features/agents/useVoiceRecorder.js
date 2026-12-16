import { useCallback, useEffect, useRef, useState } from 'react'
import { VOICE_RECORDING_MS, VOICE_TYPES } from './jobiVoiceApi.js'

export function formatVoiceElapsed(ms) {
  const totalSeconds = Math.max(0, Math.floor((Number(ms) || 0) / 1000))
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0')
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

function releaseOperation(operation) {
  if (!operation) return
  clearTimeout(operation.timer)
  clearInterval(operation.tickTimer)
  if (operation.recorder) {
    operation.recorder.ondataavailable = null
    operation.recorder.onstop = null
    operation.recorder.onerror = null
    if (operation.recorder.state !== 'inactive') {
      try {
        operation.recorder.stop()
      } catch {
        /* Ignore already-stopped MediaRecorder instance. */
      }
    }
  }
  operation.stream?.getTracks().forEach(track => track.stop())
  operation.controller.abort()
  operation.parts.length = 0
}

export default function useVoiceRecorder({
  enabled = true,
  maxDurationMs = VOICE_RECORDING_MS,
  onRecorded,
  onAbortReset,
} = {}) {
  const [phase, setPhase] = useState('idle')
  const [elapsedMs, setElapsedMs] = useState(0)
  const activeRef = useRef(null)
  const onRecordedRef = useRef(onRecorded)
  const onAbortResetRef = useRef(onAbortReset)

  useEffect(() => { onRecordedRef.current = onRecorded }, [onRecorded])
  useEffect(() => { onAbortResetRef.current = onAbortReset }, [onAbortReset])

  const supported = typeof navigator !== 'undefined'
    && Boolean(navigator.mediaDevices?.getUserMedia && globalThis.MediaRecorder)

  const discard = useCallback(() => {
    const old = activeRef.current
    activeRef.current = null
    releaseOperation(old)
    setElapsedMs(0)
    setPhase('idle')
  }, [])

  useEffect(() => {
    function handleHidden() {
      if (document.hidden && activeRef.current) {
        discard()
        onAbortResetRef.current?.()
      }
    }
    function handleAccountChanged() {
      if (activeRef.current) {
        discard()
        onAbortResetRef.current?.()
      }
    }
    window.addEventListener('careersim:account-changed', handleAccountChanged)
    document.addEventListener('visibilitychange', handleHidden)
    return () => {
      document.removeEventListener('visibilitychange', handleHidden)
      window.removeEventListener('careersim:account-changed', handleAccountChanged)
      const old = activeRef.current
      activeRef.current = null
      releaseOperation(old)
    }
  }, [discard])

  useEffect(() => {
    if (!enabled && activeRef.current) {
      const old = activeRef.current
      activeRef.current = null
      releaseOperation(old)
    }
  }, [enabled])

  const stop = useCallback(() => {
    const operation = activeRef.current
    if (operation?.recorder && operation.recorder.state === 'recording') {
      clearInterval(operation.tickTimer)
      clearTimeout(operation.timer)
      operation.recorder.stop()
    }
  }, [])

  const cancel = useCallback(() => {
    discard()
    onAbortResetRef.current?.()
  }, [discard])

  const start = useCallback(async ({ onDenied, onUnavailable, onTranscriptDone } = {}) => {
    if (activeRef.current || !enabled || !supported || document.hidden) return
    const operation = { controller: new AbortController(), parts: [], startedAt: 0 }
    activeRef.current = operation
    setElapsedMs(0)
    setPhase('permission')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (activeRef.current !== operation) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      operation.stream = stream
      const mimeType = VOICE_TYPES.find(type => MediaRecorder.isTypeSupported?.(type))
      const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 64_000, ...(mimeType && { mimeType }) })
      operation.recorder = recorder
      recorder.ondataavailable = event => {
        if (activeRef.current === operation && event.data?.size) operation.parts.push(event.data)
      }
      recorder.onerror = () => {
        if (activeRef.current !== operation) return
        activeRef.current = null
        releaseOperation(operation)
        setElapsedMs(0)
        setPhase('idle')
        onUnavailable?.()
      }
      recorder.onstop = async () => {
        clearTimeout(operation.timer)
        clearInterval(operation.tickTimer)
        stream.getTracks().forEach(track => track.stop())
        if (activeRef.current !== operation) return
        setPhase('transcribing')
        try {
          const detectedFormat = recorder.mimeType || operation.parts[0]?.type || mimeType || ''
          await onRecordedRef.current?.({
            parts: operation.parts,
            mimeType: detectedFormat,
            signal: operation.controller.signal,
            elapsedMs: Date.now() - operation.startedAt,
          })
          onTranscriptDone?.()
        } finally {
          if (activeRef.current === operation) {
            activeRef.current = null
            releaseOperation(operation)
            setElapsedMs(0)
            setPhase('idle')
          }
        }
      }
      operation.startedAt = Date.now()
      recorder.start(250)
      operation.tickTimer = setInterval(() => {
        if (activeRef.current === operation) {
          setElapsedMs(Math.min(maxDurationMs, Date.now() - operation.startedAt))
        }
      }, 250)
      operation.timer = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, maxDurationMs)
      setPhase('recording')
    } catch (failure) {
      if (activeRef.current === operation) {
        activeRef.current = null
        releaseOperation(operation)
        setElapsedMs(0)
        setPhase('idle')
      }
      if (failure?.name === 'NotAllowedError' || failure?.name === 'SecurityError') {
        onDenied?.(failure)
      } else {
        onUnavailable?.(failure)
      }
    }
  }, [enabled, maxDurationMs, supported])

  const effectivePhase = enabled ? phase : 'idle'

  return {
    supported,
    phase: effectivePhase,
    elapsedMs,
    formattedElapsed: formatVoiceElapsed(elapsedMs),
    formattedMax: formatVoiceElapsed(maxDurationMs),
    start,
    stop,
    cancel,
  }
}
