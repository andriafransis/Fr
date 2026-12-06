// Service Worker — بيخزّن شكل البرنامج بس (HTML/CSS/JS) عشان يفتح بسرعة.
// مش بيخزّن أي بيانات حالات خالص (كل طلبات Supabase بتروح للنت مباشرة).
const CACHE = 'majlis-shell-v1'

self.addEventListener('install', (e) => { self.skipWaiting() })
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return
  // الشبكة أولاً، والكاش احتياطي لو النت فاصل
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)) }
      return res
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('./')))
  )
})
