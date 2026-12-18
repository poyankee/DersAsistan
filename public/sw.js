/*
 * Ders Asistanı — çevrimdışı çalışma (iPhone / web).
 * Uygulama dosyaları önbelleğe alınır; internet yokken de açılır. Veriler önbelleğe girmez:
 * hesap sunucusuna giden istekler (api.*) hiç önbelleğe alınmaz, doğrudan ağa gider.
 * Sayfa (index.html) her açılışta önce ağdan istenir; böylece yeni sürüm hemen gelir.
 */
const CACHE = 'ders-asistani-v1'
const SHELL = ['./', './index.html', './splash.js', './manifest.webmanifest', './icon.svg', './apple-touch-icon.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  // Yalnızca bu sitenin GET istekleri; sunucu (hesap/eşitleme) istekleri dokunulmadan geçer
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  if (req.mode === 'navigate') {
    // Sayfa: önce ağ (yeni sürüm), olmazsa önbellek
    e.respondWith(
      fetch(req)
        .then((r) => {
          if (r.ok) caches.open(CACHE).then((c) => c.put('./index.html', r.clone()))
          return r
        })
        .catch(() => caches.match('./index.html')),
    )
    return
  }
  if (url.pathname.includes('/assets/')) {
    // Adında içerik özeti olan dosyalar değişmez: önce önbellek
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((r) => {
        if (r.ok) caches.open(CACHE).then((c) => c.put(req, r.clone()))
        return r
      })),
    )
    return
  }
  // Diğerleri: önbellekteki hemen, arkada yenilenir
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((r) => {
        if (r.ok) caches.open(CACHE).then((c) => c.put(req, r.clone()))
        return r
      }).catch(() => hit)
      return hit || net
    }),
  )
})
