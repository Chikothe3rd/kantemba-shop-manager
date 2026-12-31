// Network first, so updates arrive when there is signal; the saved copy is used when there isn't.
const CACHE = 'kantemba-v1';
const FILES = ['./', 'index.html', 'style.css', 'src/app.js', 'src/dom.js', 'src/shop.js', 'src/example.js', 'fonts/rubik-latin-400-normal.woff2', 'fonts/rubik-latin-700-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
// Only this app's old copies are removed, because other apps on the same address keep theirs here too.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE.split('-v')[0]) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return res;
  }).catch(async () => (await caches.match(e.request)) ?? Response.error()));
});
