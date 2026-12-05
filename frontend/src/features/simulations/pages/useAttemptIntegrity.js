import { useCallback, useEffect, useRef, useState } from 'react'
import { draftKey, readDraft, writeDraft } from '../../../shared/api/coreApi.js'
import { apiRequest, getAccountGeneration } from '../../../shared/api/httpClient.js'

const installedApp = () => Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches)

export default function useAttemptIntegrity({ owner, enrollmentId, taskId, restricted, editing, onPause }) {
  const scope = restricted && owner && enrollmentId ? draftKey(owner, 'attempt-integrity', enrollmentId) : null
  const [state, setState] = useState(null)
  const sending = useRef(new Set())
  const recent = useRef([])
  const acquiredFullscreen = useRef(false)
  const attempt = useRef(null)
  const fullscreenAvailable = typeof document.documentElement.requestFullscreen === 'function' && document.fullscreenEnabled !== false
  const current = state?.scope === scope ? state : null
  const permitted = !editing || current?.status === 'active'

  const flush = useCallback(async () => {
    if (!scope || sending.current.has(scope)) return
    const generation = getAccountGeneration()
    const handled = new Set()
    sending.current.add(scope)
    try {
      while (getAccountGeneration() === generation) {
        const event = (readDraft(scope) ?? []).find(item => !handled.has(item.requestId))
          ?? recent.current.find(item => item.scope === scope && !handled.has(item.event.requestId))?.event
        if (!event) return
        try {
          await apiRequest(`/v2/enrollments/${encodeURIComponent(enrollmentId)}/integrity-events`, {
            method: 'POST', keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(event),
          })
        } catch (error) {
          if (error.code === 'STALE_ACCOUNT' || ![400, 403, 404, 422].includes(error.status)) break
        }
        handled.add(event.requestId)
        writeDraft(scope, (readDraft(scope) ?? []).filter(item => item.requestId !== event.requestId))
        recent.current = recent.current.filter(item => item.event.requestId !== event.requestId)
      }
    } finally {
      sending.current.delete(scope)
    }
  }, [scope, enrollmentId])

  useEffect(() => {
    if (!scope) return
    function retryWhenVisible() { if (!document.hidden) void flush() }
    window.addEventListener('online', retryWhenVisible)
    document.addEventListener('visibilitychange', retryWhenVisible)
    void flush()
    return () => {
      window.removeEventListener('online', retryWhenVisible)
      document.removeEventListener('visibilitychange', retryWhenVisible)
    }
  }, [scope, flush])

  useEffect(() => {
    const activeAttempt = { scope }
    attempt.current = activeAttempt
    return () => {
      attempt.current = null
      if (acquiredFullscreen.current && document.fullscreenElement === document.documentElement) {
        void document.exitFullscreen?.().catch(() => {})
      }
      acquiredFullscreen.current = false
    }
  }, [scope])

  const pausedOrReady = current?.status !== 'active'
  const fullscreen = Boolean(current?.fullscreen)
  useEffect(() => {
    if (!scope || !editing || pausedOrReady) return
    let interrupted = false
    function pause(kind) {
      if (interrupted) return
      interrupted = true
      setState({ scope, status: 'paused', kind })
      onPause()
      const event = { requestId: crypto.randomUUID(), taskId, kind }
      recent.current = [...recent.current.slice(-39), { scope, event }]
      writeDraft(scope, [...(readDraft(scope) ?? []).slice(-39), event])
      void flush()
    }
    function onVisibility() { if (document.hidden) pause('TAB_HIDDEN') }
    function onFullscreen() { if (fullscreen && !document.fullscreenElement) pause('FULLSCREEN_EXIT') }
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('fullscreenchange', onFullscreen)
    onVisibility()
    if (!document.hidden) onFullscreen()
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('fullscreenchange', onFullscreen)
    }
  }, [scope, editing, pausedOrReady, fullscreen, taskId, onPause, flush])

  async function resume() {
    if (!scope || document.hidden || current?.status === 'starting') return
    const activeAttempt = attempt.current
    setState({ ...current, scope, status: 'starting', error: '' })
    try {
      if (!document.fullscreenElement && fullscreenAvailable && !installedApp()) {
        await document.documentElement.requestFullscreen()
        if (attempt.current !== activeAttempt) {
          if (document.fullscreenElement === document.documentElement) await document.exitFullscreen?.()
          return
        }
        if (document.fullscreenElement !== document.documentElement) throw new Error('Fullscreen unavailable')
        acquiredFullscreen.current = true
      }
      if (attempt.current !== activeAttempt) return
      setState({ scope, status: 'active', fullscreen: Boolean(document.fullscreenElement) })
      void flush()
    } catch {
      if (attempt.current === activeAttempt) setState({ scope, status: 'paused', kind: current?.kind, error: 'Enable fullscreen to continue this attempt.' })
    }
  }

  return {
    blocked: Boolean(scope && editing && !permitted),
    canEdit: () => !scope || (permitted && !document.hidden && (!fullscreen || Boolean(document.fullscreenElement))),
    pending: current?.status === 'starting',
    interrupted: Boolean(current?.kind),
    error: current?.error,
    fullscreenAvailable: fullscreenAvailable && !installedApp(),
    resume,
  }
}
