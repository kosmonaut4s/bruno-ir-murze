// Skrydžių salos 3D sode: skrendant pasaulis perstatomas tik vienai salai (kaip svečiuose – kaimynai3d.js), o namai lieka toli. Taisyklės – src/skrydziai.js, laivai – tools/skrydziai3d.py.
import { glb } from './mat3d.js';
import * as T from 'three';
const P = window.SodasWorld.prototype, iso = window.SodasWorld.iso, U = window.SodasUI.prototype, ui = () => window.SodasGame.ui;
const SEAT = { sk_raganu: [1, .5], sk_kosmoso: [1.25, 0], sk_kaciu: [1.3, 0], sk_undiniu: [1.1, .1], sk_drakonu: [1.2, .1] }; // laivo mastelis ir aukštis prie salos krašto

P.here = function (x, y) { return this.c.flyAt(Math.floor(x), Math.floor(y)) === this.c.at; }; // ar langelis priklauso pasauliui, kuriame mama dabar
const busy = w => w.vis || w.visB || w.rv || w.fin || w.kino && !w.kino.out;
const move = (w, at) => { // pasaulis keičiasi, kai jį uždengia debesys
  const c = w.c, L = w.pets, I = c.Z[at]; if (w.kino) w.kinoStop(true); c.at = at; w.swapCore(c, L); document.body.classList.toggle('away', !!at);
  const h = I ? I.head : [c.s.buildings.bruno_namelis.x, c.s.buildings.bruno_namelis.y + 1]; L.list.forEach((p, i) => { const q = L.freeNear(h[0] + (I ? i * 2 - 1 : i), h[1] - (I ? 1 : 0)) || h; Object.assign(p, { x: q[0] + .5, y: q[1] + .5, path: [], ride: null, plan: null, want: null, next: null, busy: false, greet: false, hidden: false }); L.set(p, 'happy', 3); });
  for (const m of w.nat.far) { const o = m.userData.o0 || (m.userData.o0 = [m.position.x, m.position.z]); m.position.x = o[0] + (I ? I.o[0] - 6 : 0); m.position.z = o[1] + (I ? I.o[1] - 14 : 0); m.visible = !I || m.userData.big === 2; } // žalios salelės tolimame pasaulyje ne savo vietoje, lieka tik balionai; namie – tolimos salelės – aplink tą vietą, kur esama
  if (w.ship) { w.scene.remove(w.ship); w.ship = null; }
  if (I) { const s = w.ship = new T.Group(), [k, y] = SEAT[at] || [1.1, .15]; s.userData = { y }; s.position.set(h[0] + .5, y, h[1] + 2.3); s.rotation.y = -.6; w.scene.add(s); glb('laivai/' + at).then(o => { const m = o.clone(); m.scale.setScalar(k); s.add(m); w.shade = true; }).catch(e => console.warn('laivas:', e.message || e)); }
  w.cam.yaw = I ? .3 : Math.PI / 4; w.cam.pitch = .72; w.lh = 0; if (w.guests) w.guests.next = w.t + 30;
};
P.flyTo = function (id) {
  const c = this.c, from = c.at, I = c.Z[id]; if (busy(this)) return; if (!c.flyGo(id)) return ui().render(); c.at = from; window.SodasGame.save(); if (this.ex) this.exEnd(); ui().close(); // sumokėta; sala pasikeis debesyse
  if (window.SodasAudio) window.SodasAudio.play('fanfare');
  this.voyage(1, `<img class="ship" src="${window.SodasAssets.url('ships/' + id)}" alt=""><br>${I.name}`, () => { move(this, id); view(this, id); this.cam.z *= 1.3; this.clamp(); });
};
P.flyHome = function (then) {
  const id = this.c.at; if (!id || busy(this)) return; if (this.ex) this.exEnd(); ui().close();
  this.voyage(-1, `<img class="ship back" src="${window.SodasAssets.url('ships/' + id)}" alt=""><br>Skrendame namo… 🏡`, () => { move(this, ''); view(this, 'flower_garden'); if (then) then(); window.SodasGame.save(); });
};
{ const f = P.bounds; P.bounds = function () { const I = this.c.at && this.c.Z[this.c.at]; if (!I) return f.call(this); const p = [[-4, -4], [I.w + 4, -4], [-4, I.h + 4], [I.w + 4, I.h + 4]].map(([x, y]) => iso(I.o[0] + x, I.o[1] + y)); return { x0: Math.min(...p.map(q => q.x)), x1: Math.max(...p.map(q => q.x)), y0: Math.min(...p.map(q => q.y)), y1: Math.max(...p.map(q => q.y)) }; }; }
{ const f = P.isles; P.isles = function () { return this.c.at ? [this.c.Z[this.c.at]] : f.call(this); }; }
// Meniu nori parodyti vietą kitame pasaulyje: iš salos – pirma namo, į salą – skrydžių langas
const view = (w, z) => { Object.assign(w.cam, w.fitView(w.zoneBox(z))); w.tw = null; w.clamp(); }, TO = { fitZone: (w, z) => (w.c.Z[z] || {}).fly ? z : '', focus: (w, x, y) => w.c.flyAt(Math.floor(x), Math.floor(y)), glide: (w, v) => { const t = w.toTile(v.x, v.y); return w.c.flyAt(Math.floor(t.x), Math.floor(t.y)); }, reveal: () => '', finale: () => '', visit: () => '' };
for (const n in TO) { const f = P[n]; P[n] = function (...a) { const c = this.c, to = c.flyAt && !this.vis ? TO[n](this, ...a) : c.at; if (to === c.at) return f.apply(this, a); if (c.at && !to) return this.flyHome(() => f.apply(this, a)); ui().open('skrydziai'); }; }
{ const f = P.kinoStart; P.kinoStart = function (id, ...a) { return this.c.at && id !== 'sviesos' ? false : f.call(this, id, ...a); }; } // kino scenos – namuose
{ const f = P.guestStep; P.guestStep = function (dt) { if (!this.c.at) f.call(this, dt); }; }
{ const f = P.cloudStep; P.cloudStep = function (dt) { if (!this.c.at) f.call(this, dt); }; }
{ const f = P.finds; P.finds = function (want) { if (!this.c.at) f.call(this, want); }; }
{ const f = P.lifeStep; P.lifeStep = function (dt) { f.call(this, dt); const s = this.ship; if (s) { s.position.y = s.userData.y + Math.sin(this.t * 1.3) * .07; s.rotation.z = Math.sin(this.t * .9) * .03; } }; }
{ const f = P.buttons; P.buttons = function () { f.call(this); const b = document.createElement('button'); b.className = 'home'; b.innerHTML = '<b>🏡</b>Namo'; b.onclick = e => { e.stopPropagation(); this.flyHome(); }; this.bar.prepend(b); }; }
{ const f = U.event; U.event = function (e) { if (e.type === 'flyBuilt') return; return f.call(this, e); }; }
