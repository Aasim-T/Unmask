// Generated worker. On a dedicated root origin, cache only explicitly listed public files.
const prefix = 'unmask-shell-'
const current = prefix + '__VERSION__'
const manifest = __FILES__.map((file) => new URL(file, self.registration.scope).href)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(current)
      .then((cache) => cache.addAll(manifest.map((url) => new Request(url, { cache: 'reload' })))),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== current) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  // A fragment chooses the local entry screen. Only the public shell is cached.
  const url = new URL(req.url)
  url.hash = ''
  const key = url.href === self.registration.scope ? manifest[0] : url.href
  if (!manifest.includes(key)) return
  event.respondWith(
    caches.open(current).then(async (cache) => (await cache.match(key)) ?? fetch(req)),
  )
})
