// Bruno ir Murzė 2.0.19 – offline talpykla (6cb3f4c4e2)
const CACHE = 'bruno-murze-6cb3f4c4e2', FILES = ["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png","pets/anim_bruno_jump.webp","pets/anim_bruno_run.webp","pets/anim_murze_stretch.webp","pets/anim_together_cuddle_lying.webp","pets/anim_together_cuddle_sitting.webp","pets/anim_together_greeting.webp","pets/anim_together_love_hearts.webp","pets/anim_together_play_yarn_01.webp","pets/anim_together_play_yarn_02.webp","pets/bruno_calm.webp","pets/bruno_happy.webp","pets/duo_celebrate.webp","pets/duo_food_bowls.webp","pets/duo_happy.webp","pets/duo_high_five.webp","pets/duo_kiss.webp","pets/duo_laugh.webp","pets/duo_play_yarn.webp","pets/duo_sleep.webp","pets/duo_wave.webp","pets/fr_jonas.webp","pets/fr_kiskis.webp","pets/fr_lape.webp","pets/fr_mikas.webp","pets/fr_onute.webp","pets/fr_sofija.webp","pets/murze_calm.webp","pets/murze_crouch.webp","pets/murze_happy.webp","pets/murze_leap.webp","pets/murze_meow.webp","pets/murze_peek_blanket.webp","pets/murze_play_yarn.webp","pets/murze_sit.webp","pets/murze_sleep.webp","pets/murze_think.webp","pets/murze_walk.webp","pets/ui_deliones.webp","pets/ui_domino.webp","pets/ui_draugai.webp","pets/ui_kelione.webp","pets/ui_level.webp","pets/ui_logo.webp","pets/ui_nav.webp","pets/ui_nav_achs.webp","pets/ui_nav_badge.webp","pets/ui_nav_daily.webp","pets/ui_nav_home.webp","pets/ui_nav_settings.webp","pets/ui_nav_shop.webp","pets/ui_pasas.webp","pets/ui_paws.webp","pets/ui_stars.webp","pets/ui_sudoku.webp"];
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
