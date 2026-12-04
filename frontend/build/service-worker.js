const cachePrefix = 'jobvibe-offline-'
const cacheName = `${cachePrefix}__JOBVIBE_BUILD__`
const offlinePage = '/pwa/offline.html'
const offlineAssets = [offlinePage, '/pwa/offline.js', '/pwa/icon-192.png']
const pageSections = new Set([
  '', 'account', 'admin', 'agents', 'assessment', 'companies', 'dashboard',
  'enterprise', 'guidance', 'profiles', 'simulation', 'simulations',
])

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(
    offlineAssets.map(asset => new Request(new URL(asset, self.location.origin), {
      cache: 'reload',
      credentials: 'omit',
      redirect: 'error',
    })),
  )))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(async (names) => {
    await Promise.all(names
      .filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)))
    await self.clients.claim()
  }))
})

async function fetchPage(request) {
  try {
    return await fetch(request)
  } catch {
    const cache = await caches.open(cacheName)
    return (await cache.match(offlinePage)) ?? Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (!url.search && offlineAssets.includes(url.pathname)) {
    event.respondWith(caches.open(cacheName).then(async cache =>
      (await cache.match(request)) ?? fetch(request),
    ))
    return
  }

  // Only SPA navigations receive generic offline HTML. Data, files and writes
  // always go directly to the network and never reach Cache Storage.
  if (request.mode === 'navigate' && pageSections.has(url.pathname.split('/')[1])) {
    event.respondWith(fetchPage(request))
  }
})
