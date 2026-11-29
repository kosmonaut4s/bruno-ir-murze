// Bruno ir Murzė 2.0.13 – offline talpykla (350c7f3989)
const CACHE = 'bruno-murze-350c7f3989', FILES = ["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('bruno-murze-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Pirmiausia iš talpyklos (veikia lėktuvo režimu); fone patikrinama nauja versija
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('version.json')) return; // versijos failas – visada iš interneto
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request).then(r => { if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => hit || caches.match('index.html'));
    return hit || net;
  }));
});
