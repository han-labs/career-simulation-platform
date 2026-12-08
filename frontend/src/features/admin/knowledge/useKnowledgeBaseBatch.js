import { useCallback, useEffect, useRef, useState } from 'react'
import { draftKey } from '../../../shared/api/coreApi.js'
import { apiRequest, subscribeAccount } from '../../../shared/api/httpClient.js'
import { executionPath, kbPath } from '../agentPlatform/platformApi.js'

export const MAX_BATCH_CASES = 20
export const MAX_QUESTION_LENGTH = 2000
const POLL_INTERVAL_MS = 1500
const POLL_LIMIT = 80
const REQUEST_TIMEOUT_MS = 15000
// Reserve bandwidth for other requests under the shared gateway's two requests per second.
const REQUEST_SPACING_MS = 800
const pending = status => status === 'ACCEPTED' || status === 'RUNNING'

function readBatch(key) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key))
    if (!saved?.settings || !Array.isArray(saved.rows)) return null
    return { ...saved, rows: saved.rows.slice(0, MAX_BATCH_CASES).map(row => ({
      ...row,
      stage: row.executionId ? 'SAVED' : row.stage === 'QUEUED' ? 'STOPPED' : row.stage === 'SENDING' ? 'UNCONFIRMED' : row.stage,
    })) }
  } catch { return null }
}

function saveBatch(key, batch) {
  try {
    const rows = batch.rows.map(({ requestId, query, position, expected, stage, executionId, error }) => ({
      requestId, query, position, expected, stage, executionId, error,
    }))
    sessionStorage.setItem(key, JSON.stringify({ ...batch, rows }))
  } catch { /* The in-memory run continues if browser storage is unavailable. */ }
}

function pause(ms, signal) {
  if (signal.aborted) return Promise.resolve()
  return new Promise(resolve => {
    function end() {
      clearTimeout(timer)
      signal.removeEventListener('abort', end)
      resolve()
    }
    const timer = setTimeout(end, ms)
    signal.addEventListener('abort', end, { once: true })
  })
}

export default function useKnowledgeBaseBatch({ owner, id, active, viewActive }) {
  const key = draftKey(owner, 'kb-batch', id)
  const [batch, setBatch] = useState(() => readBatch(key))
  const [operation, setOperation] = useState('')
  const [notice, setNotice] = useState('')
  const currentBatch = useRef(batch), currentOperation = useRef(null)

  const update = useCallback(next => {
    currentBatch.current = next
    saveBatch(key, next)
    setBatch(next)
  }, [key])

  const adjustRow = useCallback((rowId, patch) => {
    const previous = currentBatch.current
    update({ ...previous, rows: previous.rows.map(row => row.requestId === rowId ? { ...row, ...patch } : row) })
  }, [update])

  const perform = useCallback(async (label, work) => {
    if (!active || currentOperation.current) return
    const run = { controller: new AbortController(), stopped: false }
    currentOperation.current = run
    setOperation(label)
    setNotice('')
    try { await work(run) }
    finally {
      if (currentOperation.current === run) {
        currentOperation.current = null
        setOperation('')
      }
    }
  }, [active])

  const readExecution = useCallback(async (run, row, executionId, shouldPoll) => {
    const { signal } = run.controller
    const read = () => apiRequest(executionPath(executionId), { signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]) })
    try {
      if (shouldPoll) await pause(REQUEST_SPACING_MS, signal)
      for (let attempt = 0; !signal.aborted && attempt < POLL_LIMIT; attempt += 1) {
        if (attempt) await pause(POLL_INTERVAL_MS, signal)
        if (signal.aborted) return false
        let execution
        try { execution = await read() }
        catch (error) {
          if (shouldPoll || error.status !== 429 || signal.aborted || error.retryAfterMs > 60000) throw error
          // Rechecking a saved ID is safe. New executions are never automatically retried.
          await pause((error.retryAfterMs || 10000) + 250, signal)
          if (signal.aborted) return false
          execution = await read()
        }
        if (signal.aborted) return false
        if (execution.executionMode !== 'KB_TEST' || execution.knowledgeBaseId !== id || String(execution.initiatedByUserId) !== String(owner)) {
          adjustRow(row.requestId, { stage: 'UNAVAILABLE', execution: null, executionId: null, error: 'Saved execution is unavailable.' })
          return false
        }
        adjustRow(row.requestId, { stage: execution.status, execution, error: '' })
        if (!pending(execution.status) || !shouldPoll) return true
      }
      if (!signal.aborted) adjustRow(row.requestId, { stage: 'CHECK_REQUIRED', error: 'This run is taking longer than expected. Refresh results to check it.' })
    } catch (error) {
      if (signal.aborted) return false
      const unavailable = [403, 404].includes(error.status)
      adjustRow(row.requestId, { stage: unavailable ? 'UNAVAILABLE' : 'CHECK_REQUIRED', execution: null, error: error.message })
    }
    return false
  }, [adjustRow, id, owner])

  const refresh = useCallback(() => {
    const rows = currentBatch.current?.rows.filter(row => row.executionId) ?? []
    if (!rows.length) return
    return perform('refresh', async run => {
      for (const [index, row] of rows.entries()) {
        if (index) await pause(REQUEST_SPACING_MS, run.controller.signal)
        if (run.controller.signal.aborted) return
        const available = await readExecution(run, row, row.executionId, false)
        if (run.controller.signal.aborted) return
        if (!available && currentBatch.current.rows.find(item => item.requestId === row.requestId)?.stage !== 'UNAVAILABLE') break
      }
    })
  }, [perform, readExecution])

  useEffect(() => {
    function release() {
      currentOperation.current?.controller.abort()
      currentOperation.current = null
    }
    const unsubscribe = subscribeAccount(() => {
      release()
      currentBatch.current = null
      setBatch(null)
      setOperation('')
      setNotice('')
    })
    return () => { release(); unsubscribe() }
  }, [active, key])

  useEffect(() => {
    if (!viewActive) return
    let mounted = true
    queueMicrotask(() => { if (mounted) refresh() })
    window.addEventListener('focus', refresh)
    return () => { mounted = false; window.removeEventListener('focus', refresh) }
  }, [refresh, viewActive])

  function stop() {
    if (!currentOperation.current) return
    currentOperation.current.stopped = true
    setNotice('Batch stopped. An accepted execution may still finish.')
    const previous = currentBatch.current
    update({ ...previous, rows: previous.rows.map(row => row.stage === 'QUEUED' ? { ...row, stage: 'STOPPED' } : row) })
  }

  function start(rows, settings) {
    return perform('run', async run => {
      update({ settings, rows })
      const { signal } = run.controller
      for (const [index, row] of rows.entries()) {
        if (index) await pause(REQUEST_SPACING_MS, signal)
        if (signal.aborted || run.stopped) return
        adjustRow(row.requestId, { stage: 'SENDING' })
        let accepted
        try {
          accepted = await apiRequest(kbPath(id) + '/tests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
            body: JSON.stringify({ ...settings, requestId: row.requestId, query: row.query }),
          })
          if (!accepted?.id) throw new Error('The server did not confirm this execution.')
        } catch (error) {
          if (signal.aborted) return
          const rejected = error.status >= 400 && error.status < 500
          adjustRow(row.requestId, { stage: rejected ? 'REQUEST_ERROR' : 'UNCONFIRMED', error: error.message })
          if ([400, 422].includes(error.status)) continue
          stop()
          return
        }
        if (signal.aborted) return
        adjustRow(row.requestId, { executionId: accepted.id, stage: 'ACCEPTED' })
        const resolved = await readExecution(run, row, accepted.id, true)
        if (signal.aborted) return
        if (!resolved) { stop(); return }
      }
    })
  }

  const awaitingResult = batch?.rows.some(row => row.executionId && (pending(row.stage) || ['SAVED', 'CHECK_REQUIRED'].includes(row.stage)))
  return { batch, operation, notice, awaitingResult, start, stop, refresh }
}
