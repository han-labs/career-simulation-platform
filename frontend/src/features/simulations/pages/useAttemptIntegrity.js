import { useCallback, useEffect, useRef, useState } from 'react'
import { draftKey, readDraft, writeDraft } from '../../../shared/api/coreApi.js'
import { apiRequest, getAccountGeneration } from '../../../shared/api/httpClient.js'

const installedApp = () => Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches)
const BLUR_DEBOUNCE_MS = 300
const PRINTSCREEN_DEDUPE_MS = 600

function countStorageKey(scope) {
  return scope ? `careersim_integrity_counts_${scope}` : ''
}

function readCounts(scope, initialCount = 0) {
  const safeInitial = Math.max(0, Number(initialCount) || 0)
  const fallback = { scope, total: safeInitial, tabHidden: 0, fullscreenExit: 0 }
  const storageKey = countStorageKey(scope)
  if (!storageKey) return fallback
  try {
    const raw = sessionStorage.getItem(storageKey)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    const tabHidden = Number(parsed?.tabHidden) || 0
    const fullscreenExit = Number(parsed?.fullscreenExit) || 0
    const storedTotal = Number(parsed?.total) || (tabHidden + fullscreenExit)
    return {
      scope,
      total: Math.max(safeInitial, storedTotal),
      tabHidden,
      fullscreenExit,
    }
  } catch {
    return fallback
  }
}

function saveCounts(scope, counts) {
  const storageKey = countStorageKey(scope)
  if (!storageKey) return
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({
      total: counts.total,
      tabHidden: counts.tabHidden,
      fullscreenExit: counts.fullscreenExit,
    }))
  } catch {
    /* Ignore sessionStorage quota or private-mode restrictions. */
  }
}

function isDevToolsShortcut(event) {
  if (!event) return false
  if (event.key === 'F12') return true
  const mod = Boolean(event.ctrlKey || event.metaKey)
  if (!mod) return false
  const lower = String(event.key || '').toLowerCase()
  if (event.shiftKey && (lower === 'i' || lower === 'j')) return true
  if (!event.shiftKey && !event.altKey && lower === 'u') return true
  return false
}

function isPrintScreenKey(event) {
  return Boolean(event && (event.key === 'PrintScreen' || event.code === 'PrintScreen'))
}

function isEditableInputTarget(target) {
  const tag = target?.tagName
  return tag === 'TEXTAREA' || tag === 'INPUT'
}

export default function useAttemptIntegrity({
  owner,
  enrollmentId,
  taskId,
  restricted,
  editing,
  onPause,
  initialInterruptionCount = 0,
}) {
  const scope = restricted && owner && enrollmentId ? draftKey(owner, 'attempt-integrity', enrollmentId) : null
  const serverCount = Math.max(0, Number(initialInterruptionCount) || 0)
  const [state, setState] = useState(null)
  const [countsState, setCountsState] = useState(() => readCounts(scope, serverCount))
  const [noticeState, setNoticeState] = useState({ scope: null, message: '' })
  const sending = useRef(new Set())
  const recent = useRef([])
  const acquiredFullscreen = useRef(false)
  const attempt = useRef(null)
  const noticeTimer = useRef(null)
  const lastPrintScreenAt = useRef(0)
  const fullscreenAvailable = typeof document.documentElement.requestFullscreen === 'function' && document.fullscreenEnabled !== false
  const current = state?.scope === scope ? state : null
  const permitted = !editing || current?.status === 'active'
  const effectiveCounts = countsState?.scope === scope ? countsState : readCounts(scope, serverCount)
  const interruptionCount = Math.max(serverCount, effectiveCounts.total)

  const showViolationNotice = useCallback((message) => {
    if (!scope || !message) return
    clearTimeout(noticeTimer.current)
    setNoticeState({ scope, message })
    noticeTimer.current = setTimeout(() => {
      setNoticeState(prev => (prev.scope === scope ? { scope, message: '' } : prev))
    }, 5000)
  }, [scope])

  useEffect(() => () => clearTimeout(noticeTimer.current), [])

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

  const appendIntegrityEvent = useCallback((kind) => {
    if (!scope) return
    setCountsState(prev => {
      const base = prev?.scope === scope ? prev : readCounts(scope, serverCount)
      const baseTotal = Math.max(serverCount, base.total)
      const next = {
        scope,
        total: baseTotal + 1,
        tabHidden: base.tabHidden + (kind === 'TAB_HIDDEN' ? 1 : 0),
        fullscreenExit: base.fullscreenExit + (kind === 'FULLSCREEN_EXIT' ? 1 : 0),
      }
      saveCounts(scope, next)
      return next
    })
    const event = { requestId: crypto.randomUUID(), taskId, kind }
    recent.current = [...recent.current.slice(-39), { scope, event }]
    writeDraft(scope, [...(readDraft(scope) ?? []).slice(-39), event])
    void flush()
  }, [scope, serverCount, taskId, flush])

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
    let blurTimer = null
    let blurPending = false

    function pause(kind) {
      if (interrupted) return
      interrupted = true
      clearTimeout(blurTimer)
      blurPending = false
      setState({ scope, status: 'paused', kind })
      onPause()
      appendIntegrityEvent(kind)
    }
    function onVisibility() { if (document.hidden) pause('TAB_HIDDEN') }
    function onFullscreen() { if (fullscreen && !document.fullscreenElement) pause('FULLSCREEN_EXIT') }
    function onWindowBlur() {
      if (interrupted) return
      blurPending = true
      clearTimeout(blurTimer)
      blurTimer = setTimeout(() => {
        if (blurPending && !interrupted) pause('TAB_HIDDEN')
      }, BLUR_DEBOUNCE_MS)
    }
    function onWindowFocus() {
      blurPending = false
      clearTimeout(blurTimer)
    }
    function handlePrintScreen(event) {
      const now = Date.now()
      if (now - lastPrintScreenAt.current < PRINTSCREEN_DEDUPE_MS) return
      lastPrintScreenAt.current = now
      event.preventDefault?.()
      showViolationNotice('Screen capture (PrintScreen) is prohibited in Closed-Book mode. This incident has been recorded.')
      appendIntegrityEvent('TAB_HIDDEN')
    }
    function onKeyDown(event) {
      if (isPrintScreenKey(event)) {
        handlePrintScreen(event)
        return
      }
      if (isDevToolsShortcut(event)) {
        event.preventDefault()
        showViolationNotice('Developer tools shortcuts are disabled during Closed-Book mode.')
      }
    }
    function onKeyUp(event) {
      if (isPrintScreenKey(event)) {
        handlePrintScreen(event)
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('fullscreenchange', onFullscreen)
    window.addEventListener('blur', onWindowBlur)
    window.addEventListener('focus', onWindowFocus)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    onVisibility()
    if (!document.hidden) onFullscreen()
    return () => {
      clearTimeout(blurTimer)
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('fullscreenchange', onFullscreen)
      window.removeEventListener('blur', onWindowBlur)
      window.removeEventListener('focus', onWindowFocus)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [scope, editing, pausedOrReady, fullscreen, onPause, appendIntegrityEvent, showViolationNotice])

  function handlePaste(event) {
    if (!scope || !editing || !permitted) return
    event.preventDefault()
    showViolationNotice('External paste is disabled during Closed-Book mode. Type your response directly — your draft is preserved.')
  }

  function handleContextMenu(event) {
    if (!scope || !editing || !permitted) return
    event.preventDefault()
    showViolationNotice('Right-click context menu is disabled during Closed-Book mode.')
  }

  function handleCopyCut(event) {
    if (!scope || !editing || !permitted) return
    if (isEditableInputTarget(event.target)) return
    event.preventDefault()
    showViolationNotice('Copying question content is disabled in Closed-Book mode.')
  }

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
    interruptionCount,
    interruptionBreakdown: { tabHidden: effectiveCounts.tabHidden, fullscreenExit: effectiveCounts.fullscreenExit },
    violationNotice: noticeState.scope === scope ? noticeState.message : '',
    handlePaste,
    handleContextMenu,
    handleCopyCut,
    error: current?.error,
    fullscreenAvailable: fullscreenAvailable && !installedApp(),
    resume,
  }
}
