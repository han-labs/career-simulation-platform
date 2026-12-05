import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

const workerSource = readFileSync(new URL('../../../build/service-worker.js', import.meta.url), 'utf8')
const origin = 'https://jobvibe.example'

function startWorker() {
  const handlers = new Map()
  const cache = {
    addAll: vi.fn().mockResolvedValue(undefined),
    match: vi.fn().mockResolvedValue(new Response('Offline')),
  }
  const caches = {
    keys: vi.fn().mockResolvedValue(['unrelated', 'jobvibe-offline-old', 'jobvibe-offline-__JOBVIBE_BUILD__']),
    open: vi.fn().mockResolvedValue(cache),
    delete: vi.fn().mockResolvedValue(true),
  }
  const fetch = vi.fn().mockResolvedValue(new Response('Network'))
  const claim = vi.fn().mockResolvedValue(undefined)
  runInNewContext(workerSource, {
    self: { location: { origin }, addEventListener: (name, handle) => handlers.set(name, handle), clients: { claim } },
    caches, fetch, Response, Request, URL,
  })

  function dispatch(name, extra = {}) {
    const receive = vi.fn()
    handlers.get(name)({ ...extra, waitUntil: receive, respondWith: receive })
    return receive.mock.calls[0]?.[0]
  }

  function request(path, init = {}) {
    return dispatch('fetch', { request: { url: new URL(path, origin).href, method: 'GET', mode: 'navigate', ...init } })
  }

  return { cache, caches, claim, fetch, dispatch, request }
}

describe('JobVibe PWA cache boundary', () => {
  it('preloads only the public offline page, script and icon without credentials', async () => {
    const worker = startWorker()
    await worker.dispatch('install')
    const requests = worker.cache.addAll.mock.calls[0][0]
    expect(requests.map(request => new URL(request.url).pathname)).toEqual([
      '/pwa/offline.html', '/pwa/offline.js', '/pwa/icon-192.png',
    ])
    expect(requests.every(request => request.credentials === 'omit' && request.redirect === 'error')).toBe(true)
  })

  it('attempts navigation over the network and uses the generic page on a failed connection', async () => {
    const worker = startWorker()
    expect(await (await worker.request('/dashboard?tab=cv')).text()).toBe('Network')
    expect(worker.cache.match).not.toHaveBeenCalled()
    worker.fetch.mockRejectedValueOnce(new TypeError('Offline'))
    expect(await (await worker.request('/dashboard?tab=cv')).text()).toBe('Offline')
    expect(worker.cache.match).toHaveBeenCalledWith('/pwa/offline.html')
  })

  it('passes through actual server errors and leaves APIs, uploads, SSE and OAuth alone', async () => {
    const worker = startWorker()
    worker.fetch.mockResolvedValueOnce(new Response('Unavailable', { status: 503 }))
    expect((await worker.request('/enterprise/analytics')).status).toBe(503)
    expect(worker.request('/api/v2/me')).toBeUndefined()
    expect(worker.request('/api/v2/files/42')).toBeUndefined()
    expect(worker.request('/api/v2/files', { method: 'POST', mode: 'cors' })).toBeUndefined()
    expect(worker.request('/api/v2/student/agents/1/executions/2/events', { mode: 'cors' })).toBeUndefined()
    expect(worker.request('/oauth2/authorization/google')).toBeUndefined()
    expect(worker.request('/assessment', { method: 'POST' })).toBeUndefined()
    expect(worker.request('https://other.example/pwa/offline.js')).toBeUndefined()
    expect(worker.request('/pwa/offline.js?anything', { mode: 'cors' })).toBeUndefined()
    expect(worker.fetch).toHaveBeenCalledTimes(1)
    expect(worker.caches.open).not.toHaveBeenCalled()
  })

  it('serves only allowlisted static files and removes only obsolete JobVibe caches', async () => {
    const worker = startWorker()
    await worker.request('/pwa/offline.js', { mode: 'no-cors' })
    expect(worker.cache.match).toHaveBeenCalled()
    await worker.dispatch('activate')
    expect(worker.caches.delete).toHaveBeenCalledExactlyOnceWith('jobvibe-offline-old')
    expect(worker.claim).toHaveBeenCalledOnce()
  })
})
