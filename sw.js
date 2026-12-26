// Cache only this game's unmodified, standalone page. Never store draw results.
const home = self.registration.scope
const cacheName = 'football-draw-v1:' + home

async function refresh() {
  const response = await fetch(home, { cache: 'no-cache', credentials: 'omit' })
  if (!response.ok || response.redirected ||
      !(response.headers.get('Content-Type') || '').includes('text/html') ||
      !(await response.clone().text()).includes('<meta name="football-draw" content="standalone">')) {
    throw new Error('Unexpected response for football draw')
  }
  const cache = await caches.open(cacheName)
  await cache.put(home, response.clone())
  return response
}

self.addEventListener('install', event => {
  event.waitUntil(refresh().then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || req.mode !== 'navigate') return
  const url = new URL(req.url)
  const path = url.origin + url.pathname
  if (path !== home && path !== home + 'index.html') return

  // Return the last good page immediately even if the connection is timing out.
  const update = refresh()
  event.waitUntil(update.catch(() => {}))
  event.respondWith(caches.open(cacheName)
    .then(cache => cache.match(home))
    .then(saved => saved || update)
    .catch(() => fetch(req)))
})
