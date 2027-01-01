// Kino scenos pačiame mamos sode: rytas (kartą per dieną), pastato statyba, naujas lygis, salos atvėrimas. Tik vaizdas – žaidimo būsena jau įrašyta prieš sceną.
// Kol rodoma, langai ir meniu tik paslėpti (body.kino) ir laukia; palietus ekraną scena praleidžiama. Išjungus animacijas scenų nėra.
import * as T from 'three';
const W3 = window.SodasWorld, P = W3.prototype, U = window.SodasUI.prototype, YAW = Math.PI / 4, LOW = matchMedia('(pointer:coarse)').matches, $ = id => document.getElementById(id), R = Math.random;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (x, a = 0, b = 1) => { x = cl((x - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); }, mix = (a, b, k) => a + (b - a) * k, turn = d => Math.atan2(Math.sin(d), Math.cos(d));
const blend = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), yaw: a.yaw + turn(b.yaw - a.yaw) * k, pitch: mix(a.pitch, b.pitch, k), d: a.d * Math.pow(b.d / a.d, k), fov: mix(a.fov, b.fov, k) }); // atstumas kinta kartais, ne metrais
const face = yaw => Math.atan2(-Math.cos(yaw), Math.sin(yaw)); // gyvūnas žiūri į kamerą
const say = k => window.SodasAudio && window.SodasAudio.play(k), LOOKS = [1, 4, 7, 10]; // lygiai, kuriuose keičiasi pastato išvaizda
const COLS = ['#ff8fb8', '#ffd45e', '#fff6e0', '#9fdc6a', '#8fc8ff', '#c9a2ff'].map(c => new T.Color(c));

// ---------- Eiga ----------
P.kinoStart = function (id, arg) {
  if (this.kino || !this.anim || this.ex || this.place || this.tool || this.painting || this.rv && id !== 'sala' || this.fin || !this.models.bruno || !this.models.murze || !this.pets) return false;
  this.fly = this.tw = null; if (id !== 'sala') this.tv = null;
  const k = this.kino = { id, t: 0, in: 1.3, dur: 5, tick() { }, pose: null, junk: [], wk: 0 }; this.kinoUI(); this.kinoFx();
  try { SCENES[id].call(this, k, arg); k.now = k.shot(0); } catch (e) { console.warn('scena:', e.message || e); this.kinoStop(true); return false; }
  document.body.classList.add('kino'); $('kn-txt').textContent = ''; return true;
};
P.kinoStop = function (cut) { // cut – iškart; kitaip kamera sugrįžta į sodo vaizdą
  const k = this.kino; if (!k) return; if (!k.out) { k.out = { t: 0, from: k.now || this.kinoGarden(), dur: k.skip ? .5 : 1.3 }; if (k.end) k.end(); for (const o of k.junk) this.scene.remove(o); if (k.act) this.kinoFree(k.act); document.body.classList.remove('kino'); this.shade = this.dirty = true; }
  if (cut) { this.kino = null; const nx = this.kq; this.kq = null; if (nx) setTimeout(() => this.kinoStart(...nx)); const f = this.kfx; if (f) { f.m.visible = false; f.puffs.forEach(q => { q.visible = false; }); f.L = []; } this.aim(); }
};
P.kinoSkip = function () { const k = this.kino; if (!k || k.out || k.t < .25) return; k.skip = true; if (k.id === 'sala' && this.rv) this.revealEnd(); this.kinoStop(); };
P.kinoGarden = function () { return { ...this.gardenPose(this.cam), fov: 35 }; };
P.kinoStep = function (dt) {
  const k = this.kino; if (!k) return; if (!((k.wk -= dt) > 0)) { k.wk = .5; dispatchEvent(new Event('pointermove')); } // main.js scenos metu nemažina kadrų
  this.kinoDust(dt); if (k.out) { if ((k.out.t += dt) >= k.out.dur) this.kinoStop(true); return; }
  if (!(k.hold && k.hold())) k.t += dt;
  try { k.tick(k.t, dt); k.now = k.shot(k.t, dt); } catch (e) { console.warn('scena:', e.message || e); return this.kinoStop(true); }
  if (k.t >= k.dur) this.kinoStop();
};
P.kinoAim = function () {
  const k = this.kino, C = this.cm, g = this.kinoGarden(), q = k.out ? blend(k.out.from, g, sm(k.out.t / k.out.dur)) : k.t < k.in ? blend(g, k.now || g, sm(k.t / k.in)) : k.now || g, h = Math.cos(q.pitch) * q.d, x = q.x + Math.sin(q.yaw) * h, z = q.z + Math.cos(q.yaw) * h;
  k.focus = { x: q.x, y: q.z, h: q.y }; C.position.set(x, Math.max(q.y + Math.sin(q.pitch) * q.d, this.terr.height(x, z) + .3), z); C.fov = q.fov; C.near = Math.max(.1, q.d * .03); C.far = Math.max(320, q.d * 3 + 200); C.lookAt(q.x, q.y, q.z); C.updateProjectionMatrix(); C.updateMatrixWorld(); this.scene.fog.near = q.d + 24; this.scene.fog.far = q.d + 150;
};
P.kinoSay = function (t) { const e = $('kn-txt'); if (e.textContent !== t) { e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); } };
P.kinoUI = function () {
  if ($('kino')) return; const w = document.createElement('div'); w.id = 'kino'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Trumpa scena');
  w.innerHTML = `<style>#kino{position:fixed;inset:0;z-index:12;display:none;touch-action:none;user-select:none;-webkit-user-select:none}body.kino #kino{display:block}body.kino :is(#hud,#side,#nav,#cam3d,#p-collect,#sheet,#modal,#toast,#placebar,#toolbar),body.kino :is(#hud,#side,#nav,#cam3d,#sheet,#modal) *{visibility:hidden!important}
#kino i{position:absolute;left:0;right:0;height:calc(11vh + env(safe-area-inset-bottom));background:#2b1a0d}/* abi vienodos: kitaip naršyklė apkerpa drobę ne iš tos pusės */#kino .a{top:0;animation:kna .6s both}#kino .b{bottom:0;animation:knb .6s both}@keyframes kna{from{transform:translateY(-100%)}}@keyframes knb{from{transform:translateY(100%)}}
#kn-txt{position:absolute;left:16px;right:16px;bottom:calc(13vh + env(safe-area-inset-bottom));margin:0;text-align:center;color:#fff;font:800 clamp(24px,6.4vw,40px)/1.15 Baloo,sans-serif;text-shadow:0 2px 0 #5a3517,0 0 12px #3b210cdd,0 0 3px #3b210c;opacity:0}#kn-txt.on{animation:knt .5s both}@keyframes knt{from{opacity:0;transform:translateY(16px) scale(.94)}to{opacity:1}}
#kn-go{position:absolute;right:14px;bottom:calc(2.2vh + env(safe-area-inset-bottom));min-height:48px;padding:6px 20px;border-radius:24px;border:3px solid #a3713a;background:linear-gradient(#fffaf0,#f3e3c3);color:#5a3517;font:800 17px Baloo,sans-serif}</style><i class="a"></i><i class="b"></i><p id="kn-txt" aria-live="polite"></p><button id="kn-go">Praleisti</button>`;
  document.body.appendChild(w); w.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); }); w.addEventListener('click', e => { e.stopPropagation(); this.kinoSkip(); }); // click, ne pointerdown – kitaip tas pats palietimas paspaustų mygtuką po scena
  addEventListener('keydown', e => { if (this.kino && !this.kino.out) { e.stopPropagation(); if (/^(Escape|Enter|Space)$/.test(e.code)) { e.preventDefault(); this.kinoSkip(); } } }, true);
  for (const n of ['pointerdown', 'wheel']) this.cv.addEventListener(n, () => { if (this.kino && this.kino.out) this.kinoStop(true); }, { capture: true, passive: true }); // kamera dar grįžta, o mama jau liečia sodą
};

// ---------- Bruno ir Murzė scenoje ----------
P.kinoCast = function () { // elgesys sustabdytas kaip vaikštant (3d/walk3d.js): ride – nestumiami, busy ir left – nieko nesugalvoja
  const [b, m] = this.pets.list; m.greet = false; b.hidden = m.hidden = false; for (const p of [b, m]) { if (p.ride) this.pets.unride(p); Object.assign(p, { path: [], plan: null, want: null, next: null, busy: true, left: 1e9, state: 'sit', ride: { t: 0 }, kc: 'look', kh: 0, ka: null }); } return { b, m };
};
P.kinoFree = function (a) { for (const p of [a.b, a.m]) { p.kc = null; p.kh = 0; p.ka = null; this.models[p.who].userData.sh.position.y = .02; this.exFree(p); } };
const go = (p, a, b, k) => { p.x = mix(a[0], b[0], k); p.y = mix(a[1], b[1], k); };
P.kinoThings = function () { return this.exThings().map(o => ({ ...o, top: o.top - this.terr.up(o.x, o.y) })); }; // aukštis nuo savo salos žemės, ne nuo pasaulio nulio
P.kinoBlock = function (x, y, yaw, pitch, d, skip, s0 = .9) { // kiek daiktų ir aukštų augalų užstoja kamerą
  const c = this.c, S = Math.sin(yaw) * Math.cos(pitch), C = Math.cos(yaw) * Math.cos(pitch); let n = 0; for (let s = s0; s < d + .3; s += .3) { const X = x + S * s, Y = y + C * s, h = .45 + Math.sin(pitch) * s, b = c.s.beds[Math.floor(X) + ',' + Math.floor(Y)]; if (b && b.plant && h < (c.P[b.plant].type === 'tree' ? 2.6 : 1.3)) n++; for (const o of this.kthings) if ((!skip || o.k !== skip) && h < (o.top > 8 ? 4.8 : o.top + .1) && Math.hypot(o.x - X, o.y - Y) < (o.top > 8 ? s > d - 2 ? 1.9 : 1.3 : o.r + .25)) n++; } return n;
};
P.kinoYaw = function (x, y, L, pitch, d, sweep) { let best = L[0], bn = 1e9; for (const a of L) { let n = 0; for (const q of sweep) for (const e of [-.5, .5]) n += this.kinoBlock(x + Math.cos(a) * e, y - Math.sin(a) * e, a + q, pitch, d); /* abu gyvūnai */ if (n < bn) { bn = n; best = a; } } return [best, bn]; };
P.kinoSpot = function (cx, cy, d, sweep = [0]) { // laisva pievelė arti (cx, cy), iš kurios abu gerai matosi
  const c = this.c, s = c.s, T0 = this.kthings = this.kinoThings(), ok = (x, y) => this.exOpen(x + .5, y + .5) && c.walkable(x, y) && !s.beds[x + ',' + y], L = [];
  for (const [x, y] of c.cells()) { const q = Math.hypot(x - cx, y - cy); if (q > 14 || !ok(x, y)) continue; let f = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (ok(x + i, y + j)) f++; const t = Math.min(9, ...T0.map(o => Math.hypot(o.x - x - .5, o.y - y - .5) - o.r)); L.push([q * .5 - f * 1.3 + (t < 1.3 ? 5 : 0), x + .5, y + .5]); }
  L.sort((a, b) => a[0] - b[0]); let best = null; for (const [q, x, y] of L.filter((e, i) => i < 8 || i % 3 === 0).slice(0, 44)) { if (best && best.q <= q) break; /* toliau tik blogesnės */ const [yaw, n] = this.kinoYaw(x, y, [YAW, YAW - .5, YAW + .5, YAW - 1, YAW + 1, YAW + 1.6], .2, d, sweep); if (!best || q + n * 2 < best.q) best = { q: q + n * 2, x, y, yaw }; } if (!best) throw new Error('nėra laisvos vietos'); return best;
};
P.kinoSee = function () { const v = this.toTile(this.cam.x, this.cam.y); return v; }; // sodo vieta, į kurią mama žiūri

// ---------- Žiedlapiai ir dulkės ----------
P.kinoFx = function () {
  if (this.kfx) return; const N = 110, g = new T.CircleGeometry(.055, 7); g.scale(1, .62, 1); const m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide }), N); m.frustumCulled = false; m.visible = false; m.setColorAt(0, COLS[0]); this.scene.add(m);
  const cv = document.createElement('canvas'), q = cv.getContext('2d'); cv.width = cv.height = 64; const r = q.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(.55, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); const map = new T.CanvasTexture(cv);
  this.kfx = { m, N, L: [], puffs: Array.from({ length: 16 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map, color: '#f1e2c4', transparent: true, depthWrite: false })); s.visible = false; this.scene.add(s); return s; }) };
};
P.kinoPetals = function (x, h, y, n, v, up, wide = 0) { const L = this.kfx.L; for (let i = 0; i < n && L.length < this.kfx.N; i++) { const a = R() * 6.28, s = v * (.4 + R() * .6); L.push({ t: 0, x: x + (R() - .5) * wide, h: h + R() * .3 * (1 + wide), y: y + (R() - .5) * wide, u: Math.cos(a) * s, w: Math.sin(a) * s, v: up * (.6 + R() * .5), r: R() * 6, s: 2 + R() * 5, k: .8 + R() * .7, c: COLS[Math.floor(R() * COLS.length)] }); } };
P.kinoPuff = function (x, h, y, big = 1) { const s = this.kfx.puffs.find(q => !q.visible); if (!s) return; s.visible = true; s.userData = { t: 0, x, h, y, u: (R() - .5) * 1.1, w: (R() - .5) * 1.1, big }; };
const M4 = new T.Matrix4(), V3 = new T.Vector3(), Q4 = new T.Quaternion(), E3 = new T.Euler(), S3 = new T.Vector3();
P.kinoDust = function (dt) {
  const f = this.kfx; f.L = f.L.filter(p => (p.t += dt) < 4.5 && p.h > -1); f.m.count = f.L.length; f.m.visible = f.L.length > 0;
  f.L.forEach((p, i) => { const q = Math.min(dt, .1), d = Math.exp(-q * 1.6); p.v = p.v * d - 1.5 * q; p.u *= d; p.w *= d; p.x += (p.u + Math.sin(p.t * 3 + p.r) * .25) * q; p.y += (p.w + Math.cos(p.t * 2.6 + p.r) * .25) * q; p.h += p.v * q; const g = this.terr.height(p.x, p.y) + .03; if (p.h < g && p.h > g - .4) { p.h = g; p.s = 0; } f.m.setMatrixAt(i, M4.compose(V3.set(p.x, p.h, p.y), Q4.setFromEuler(E3.set(p.r + p.t * p.s, p.r * 2 + p.t * p.s * .6, 0)), S3.setScalar(p.k * cl((4.5 - p.t) * 2)))); f.m.setColorAt(i, p.c); });
  if (f.L.length) { f.m.instanceMatrix.needsUpdate = true; f.m.instanceColor.needsUpdate = true; }
  for (const s of f.puffs) if (s.visible) { const p = s.userData, u = (p.t += dt) / 1.1; if (u >= 1) { s.visible = false; continue; } s.position.set(p.x + p.u * u, p.h + u * .55, p.y + p.w * u); s.scale.setScalar(p.big * (.45 + u * .9)); s.material.opacity = Math.min(1, u * 8) * (1 - u) * .85; }
};
const hammer = () => { // plaktukas: medinis kotas, plieninė galva
  const g = new T.Group(), wood = new T.MeshLambertMaterial({ color: '#b9793f' }), steel = new T.MeshPhongMaterial({ color: '#8e98a6', specular: '#ffffff', shininess: 60 }), add = (geo, mat, x, y, rz) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, 0); m.rotation.z = rz; g.add(m); };
  add(new T.CapsuleGeometry(.035, .52, 4, 10), wood, 0, .3, 0); add(new T.CylinderGeometry(.075, .085, .2, 14), steel, -.09, .62, Math.PI / 2); add(new T.CylinderGeometry(.03, .075, .16, 14), steel, .09, .62, -Math.PI / 2); add(new T.CylinderGeometry(.09, .09, .05, 14), steel, -.2, .62, Math.PI / 2); return g;
};

// ---------- Scenos ----------
export const SCENES = {
  rytas(k) { // iš debesų žemyn: Murzė pabunda, Bruno atbėga
    const tall = this.W < this.H, d = tall ? 5 : 3.8, h0 = this.c.s.buildings.bruno_namelis, s = this.kinoSpot(h0.x + .5, h0.y + 1.5, d), g = this.terr.height(s.x, s.y), side = [Math.cos(s.yaw), -Math.sin(s.yaw)], a = k.act = this.kinoCast(); k.in = 0; k.dur = 9;
    const B = [s.x - side[0] * .5, s.y - side[1] * .5], M = [s.x + side[0] * .5, s.y + side[1] * .5]; let from = B, far = 0; // Bruno atbėga laisvu tiesiu keliu, geriausia – iš gilumos
    for (let i = 0; i < 16; i++) { const q = i / 16 * 6.283, dx = Math.sin(s.yaw + q), dy = Math.cos(s.yaw + q); let l = 0; while (l < 7 && this.exOpen(B[0] + dx * (l + .4), B[1] + dy * (l + .4)) && !this.c.s.beds[Math.floor(B[0] + dx * (l + .4)) + ',' + Math.floor(B[1] + dy * (l + .4))] && (l < .3 || Math.hypot(M[0] - B[0] - dx * l, M[1] - B[1] - dy * l) > .8) && !this.kthings.some(o => Math.hypot(o.x - B[0] - dx * l, o.y - B[1] - dy * l) < o.r + .2)) l += .25; const v = l - (Math.cos(q) > .6 ? 3 : 0); if (v > far) { far = v; from = [B[0] + dx * l, B[1] + dy * l]; } }
    const run = cl(Math.hypot(from[0] - B[0], from[1] - B[1]) / 2.6, .5, 2.8), t1 = 5.2, t0 = t1 - run; a.b.x = from[0]; a.b.y = from[1]; a.m.x = M[0]; a.m.y = M[1]; const A = face(s.yaw); this.models.murze.userData.ang = A - .5;
    const path = spin => t => { const e = sm(t, 0, 4.2); return { x: s.x, y: g + mix(0, .42, e), z: s.y, yaw: s.yaw + mix(spin, 0, e) + Math.max(0, t - 4.2) * .035, pitch: mix(1.05, .24, sm(t, .6, 4.2)), d: 46 * Math.pow(d / 46, e), fov: mix(40, tall ? 50 : 42, e) }; };
    const hit = spin => { let n = 0; for (let t = 1; t < 4.3; t += .08) { const p = path(spin)(t), h = Math.cos(p.pitch) * p.d, X = p.x + Math.sin(p.yaw) * h, Y = p.z + Math.cos(p.yaw) * h, Z = p.y + Math.sin(p.pitch) * p.d; for (const o of this.kthings) if (Z < (o.top > 8 ? 4.6 : o.top + .6) && Math.hypot(o.x - X, o.y - Y) < (o.top > 8 ? 2.1 : o.r + .7)) n++; } return n; }; // kad kamera leisdamasi nelėktų kiaurai medžio
    k.shot = path([-1.5, 1.5, -.9, .9, -2.2, 2.2, 0].map(q => [hit(q), q]).sort((a, b) => a[0] - b[0])[0][1]);
    const map = this.nat.cloudTex; for (let i = 0; i < 11; i++) { const p = k.shot(.5 + i * .17), h = Math.cos(p.pitch) * p.d, m = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, opacity: .9 })), z = 9 + R() * 9; m.position.set(p.x + Math.sin(p.yaw) * h + (R() - .5) * 13, p.y + Math.sin(p.pitch) * p.d - 3 - R() * 4, p.z + Math.cos(p.yaw) * h + (R() - .5) * 13); m.scale.set(z, z * .5, 1); this.scene.add(m); k.junk.push(m); }
    const hr = new Date().getHours(), hi = hr < 11 ? 'Labas rytas!' : hr < 18 ? 'Laba diena!' : 'Labas vakaras!';
    k.tick = t => {
      const r = cl((t - t0) / run); go(a.b, from, B, r); a.b.kc = r <= 0 ? 'look' : r < 1 ? 'run' : t < t1 + 1.3 ? 'wag' : 'sit'; if (r >= 1) a.b.ka = A - .25;
      a.m.kc = t < 3.6 ? 'sleep' : t < t1 ? 'look' : t < t1 + 1.6 ? 'groom' : 'sit'; a.m.ka = t < 3.6 ? A - .5 : A + .25; k.junk.forEach(q => { q.material.opacity = .9 * (1 - sm(t, 2.2, 3.4)); });
      if (t > 2.6) this.kinoSay(t < t1 + .3 ? hi : 'Bruno ir Murzė tavęs laukė'); if (r >= 1 && !k.bark) { k.bark = 1; say('bark'); this.kinoPetals(s.x, g + 1.5, s.y, 26, .8, .5, 1.8); } if (t > 6.7 && !k.meow) { k.meow = 1; say('meow'); }
    };
  },
  svente(k) { // balionų paradas: nuo Bruno ir Murzės kamera kyla spirale, pro šalį skrenda balionai, virš visų salų sprogsta fejerverkai
    const tall = this.W < this.H, d0 = tall ? 5 : 4, h0 = this.c.s.buildings.bruno_namelis, s = this.kinoSpot(h0.x + .5, h0.y + 1.5, d0), g = this.terr.height(s.x, s.y), S = [Math.cos(s.yaw), -Math.sin(s.yaw)], a = k.act = this.kinoCast(), A = face(s.yaw), HC = this.c.HC, cx = HC.reduce((n, q) => n + q[0], 0) / HC.length, cy = HC.reduce((n, q) => n + q[1], 0) / HC.length; k.dur = 17; k.in = .8;
    [[a.b, -.5], [a.m, .5]].forEach(([p, q]) => { p.x = s.x + S[0] * q; p.y = s.y + S[1] * q; p.ka = A; this.models[p.who].userData.ang = A; });
    const B = Array.from({ length: LOW ? 6 : 9 }, (_, i) => { const bad = i === 5, o = this.guestPart(bad ? 'balionas2' : 'balionas', bad ? 1.6 : 1.7 + i % 3 * .3); k.junk.push(o); return { g: { k: bad ? 'bambeklis' : 'x', bl: o, lift: 9, dt: 0 }, o, a: i * 2.4, r: i ? 6 + i * 2.1 : 3.4, h: i ? 5 + i * 5 % 9 : 3.2, t0: 1.2 + i * .55 }; });
    const N = LOW ? 420 : 800, geo = new T.OctahedronGeometry(.26), F = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ fog: false, toneMapped: false }), N), P1 = [], CF = ['#ff1f66', '#ffb700', '#0a8bff', '#1fbf3a', '#9a2cff', '#ff6a00'].map(c => new T.Color(c)); F.frustumCulled = false; F.count = 0; F.setColorAt(0, CF[0]); this.scene.add(F); k.junk.push(F); let next = 5.2, last = 0;
    const boom = () => { const w = R() * 6.28, q = 6 + R() * 16, x = cx + Math.cos(w) * q, y = cy + Math.sin(w) * q, h = 11 + R() * 9, c = CF[Math.floor(R() * 6)], c2 = CF[Math.floor(R() * 6)], n = LOW ? 46 : 74, hrt = R() < .4; for (let i = 0; i < n && P1.length < N; i++) { let u, v, z; if (hrt) { const e = i / n * 6.283; u = Math.pow(Math.sin(e), 3) * 9.5; z = (13 * Math.cos(e) - 5 * Math.cos(2 * e) - 2 * Math.cos(3 * e) - Math.cos(4 * e)) / 16 * 9.5; const yw = k.now ? k.now.yaw : YAW; v = -u * Math.sin(yw); u *= Math.cos(yw); } else { const e = i * 2.39996, f = 1 - 2 * (i + .5) / n, m = Math.sqrt(1 - f * f), V = 8.5 + R() * 1.5; u = Math.cos(e) * m * V; v = Math.sin(e) * m * V; z = f * V; } P1.push({ x, y, h, u, v, z, t: 0, c: i % 3 ? c : c2 }); } say(R() < .5 ? 'sparkle' : 'pop'); };
    k.shot = t => { const e = sm(t, 2.6, 9.5), r = sm(t, 9, 17); return { x: mix(s.x, cx, e), y: mix(g + .7 + sm(t, 1, 3) * .5, 3, e), z: mix(s.y, cy, e), yaw: s.yaw + e * (YAW - s.yaw + 1.1) + r * .55, pitch: mix(.12, .5, e), d: d0 * Math.pow((tall ? 62 : 46) / d0, e), fov: tall ? 54 : 46 }; };
    k.tick = t => {
      const dt = Math.min(.05, Math.max(0, t - last)); last = t;
      for (const b of B) { const q = Math.max(0, t - b.t0), w = b.a + q * .11, u = sm(t, 3, 9), X = mix(s.x, cx, u) + Math.cos(w) * b.r * (1 + u * .7), Y = mix(s.y, cy, u) + Math.sin(w) * b.r * (1 + u * .7), H = -3 + (b.h + 3) * (1 - Math.exp(-q * .7)) + Math.sin(t * .8 + b.a) * .35; b.o.visible = q > 0 && !!b.o.userData.n; b.o.position.set(X, Math.max(H, this.terr.height(X, Y) + .2), Y); b.o.rotation.set(Math.sin(t + b.a) * .04, w, Math.cos(t * .9 + b.a) * .04); b.o.scale.setScalar((b.g.k === 'x' ? 1.7 : 1.5) * sm(q, 0, 1.2) + .001); b.g.dt = dt; this.balFx(b.g); }
      if (t > next && t < 15.2) { next += LOW ? .42 : .3; boom(); } let n = 0; for (let i = P1.length - 1; i >= 0; i--) if ((P1[i].t += dt) > 2.1) P1.splice(i, 1);
      for (const p of P1) { const f = Math.exp(-dt * 1.5); p.u *= f; p.v *= f; p.z = p.z * f - dt * 1.5; p.x += p.u * dt; p.y += p.v * dt; p.h += p.z * dt; const z = (1 - p.t / 2.1) * (p.t > 1.1 && Math.sin(p.t * 40 + n) > .3 ? 1.6 : 1); F.setMatrixAt(n, M4.compose(V3.set(p.x, p.h, p.y), Q4.identity(), S3.setScalar(z * 1.25))); F.setColorAt(n++, p.c); } F.count = n; F.instanceMatrix.needsUpdate = true; if (F.instanceColor) F.instanceColor.needsUpdate = true;
      const up = t > 1.6; for (const [p, z] of [[a.b, 0], [a.m, .3]]) { const j = up && t < 6 && (t + z) % 1.3 < .7; p.kc = j ? 'hop' : up ? 'wag' : 'look'; p.kh = j ? Math.abs(Math.sin((t + z) % 1.3 * 4.5)) * .35 : 0; } if (up && !k.bark) { k.bark = 1; say('bark'); say('bell'); this.kinoPetals(s.x, g + 2.4, s.y, 60, 1.6, .6, 4); } if (t > 5.4 && !k.fan) { k.fan = 1; say('fanfare'); }
      this.kinoSay(t < 3.6 ? 'Žiūrėk į dangų!' : t < 9.5 ? 'Balionai atskrido pas tave!' : t < 13.4 ? 'Tavo sodas jau kaip visas pasaulis' : 'Su meile – Bruno ir Murzė');
    };
  },
  statyba(k, { id, lv }) { // seną vaizdą (ar statybvietę) apgaubia dulkės, dunksi plaktukai – ir iššoka naujas namas
    const st = this.c.s.buildings[id], old = this.buildModel(id, lv - 1), key = 'b:' + id, tall = this.W < this.H, d = tall ? 9.4 : 6.6, front = this.turn(st); this.kthings = this.kinoThings(); this.put(old, st); this.scene.add(old); k.junk.push(old); k.dur = 6.4;
    const x = old.position.x, y = old.position.z, g = old.position.y , [, yaw, pt] = [.36, .55, .8].flatMap(p => [.4, -.4, .7, -.7, .1, 1, -1].map(q => [this.kinoBlock(x, y, front + q, p, d * 1.12, key, 2.4) * 1.5 + Math.abs(q) + p * 5, front + q, p])).sort((a, b) => a[0] - b[0])[0] /* geriau iš aukščiau nei pro medį */, a = k.act = this.kinoCast(), S = [Math.cos(yaw), -Math.sin(yaw)], F = [Math.sin(yaw), Math.cos(yaw)], A = face(yaw), P0 = 3; let used = null;
    [[a.b, -1], [a.m, 1]].forEach(([p, q]) => { const w = tall ? .75 : 1.5, tx = x + F[0] * 1.9 + S[0] * q * w, ty = y + F[1] * 1.9 + S[1] * q * w; let f = null, fb = 1e9; for (let i = -14; i < 15; i++) for (let j = -14; j < 15; j++) { const X = x + i * .25, Y = y + j * .25, n = Math.hypot(X - tx, Y - ty) + (Math.abs((X - x) * S[0] + (Y - y) * S[1]) > (tall ? 1.3 : 2.6) ? 4 : 0); if (n >= fb || !this.exOpen(X, Y) || [-.22, .22].some(m => this.c.s.beds[Math.floor(X + m) + ',' + Math.floor(Y)] || this.c.s.beds[Math.floor(X) + ',' + Math.floor(Y + m)]) || this.kthings.some(o => Math.hypot(o.x - X, o.y - Y) < o.r + .25) || used && Math.hypot(used[0] - X, used[1] - Y) < .8) continue; const v = n + this.kinoBlock(X, Y, yaw, pt, d - 2); if (v < fb) { fb = v; f = [X, Y]; } } if (f) { p.x = f[0]; p.y = f[1]; used = f; } /* arčiausia matoma vieta prie pastato */ p.ka = Math.atan2(-(y - p.y), x - p.x); this.models[p.who].userData.ang = p.ka; });
    const H = [-1, 1].map(q => { const h = hammer(), o = new T.Group(); o.add(h); o.position.set(x + F[0] * 1.35 + S[0] * q * .75, g + .55, y + F[1] * 1.35 + S[1] * q * .75); o.rotation.y = yaw + (q > 0 ? Math.PI : 0); o.scale.setScalar(1.05); this.scene.add(o); k.junk.push(o); return h; });
    const real = () => this.obj.get(key), base = () => (st.sc || 1) * 1.3; let next = 1.2, waited = 0; k.hold = () => { const o = real(); return k.t >= P0 - .05 && k.t < P0 && !(o && o.children.length) && (waited += .016) < 4; }; // lėtas ryšys: naujas modelis dar siunčiamas
    k.shot = t => ({ x, y: g + .95, z: y, yaw: yaw + (t - 3) * .07, pitch: pt, d: d * (1 - .07 * sm(t, 1, 2.8) + .1 * sm(t, 3, 3.5)), fov: tall ? 50 : 42 });
    k.tick = t => {
      const o = real(), up = t >= P0, q = t - P0; if (o) { o.visible = up; if (up) { const e = q < 1.4 ? 1 - Math.exp(-q * 5) * Math.cos(q * 11) * .55 : 1; o.scale.set(base() * (2 - e), base() * e, base() * (2 - e)); if (q < 1.6) this.shade = true; } } old.visible = !up;
      if (!up) { const j = t > 1.2 ? Math.abs(Math.sin(t * 11)) * .05 : 0; old.scale.set(base() * (1 + j * .5), base() * (1 - j), base() * (1 + j * .5)); }
      H.forEach((h, i) => { h.parent.visible = t > .8 && !up; h.rotation.z = .15 + Math.abs(Math.sin(t * 5.5 + i * 1.57)) * 1.05; });
      if (!up && t > next) { next += .17; const w = R() * 6.28; this.kinoPuff(x + Math.cos(w) * 1.15, g + .15 + R() * .5, y + Math.sin(w) * 1.15, 1.3); if ((k.n = (k.n || 0) + 1) % 4 === 1) say('place'); }
      if (up && !k.pop) { k.pop = 1; say('fanfare'); for (let i = 0; i < 9; i++) { const w = i / 9 * 6.28; this.kinoPuff(x + Math.cos(w) * 1.3, g + .2, y + Math.sin(w) * 1.3, 1.9); } this.kinoPetals(x, g + 1.9, y, 70, 2.6, 3.4, .8); this.kinoSay(lv === 1 ? `Pastatyta: ${this.c.B[id].name}!` : `${this.c.B[id].name} – ${lv} lygis!`); }
      for (const [p, z] of [[a.b, 0], [a.m, .35]]) { const j = up && q > z && q < 2.6 + z; p.kc = j ? 'hop' : up ? 'wag' : 'look'; p.kh = j ? Math.abs(Math.sin((q - z) * 5)) * .3 : 0; if (up) p.ka = A; }
    };
    k.end = () => { const o = real(); if (o) { o.visible = true; o.scale.setScalar(base()); } };
  },
  lygis(k, L) { // abu šokinėja tarp žiedlapių, kamera juos apsuka
    const v = this.kinoSee(), tall = this.W < this.H, d = tall ? 5 : 4, s = this.kinoSpot(v.x, v.y, d * 1.1, [-.55, -.3, 0, .2, .4]), g = this.terr.height(s.x, s.y), S = [Math.cos(s.yaw), -Math.sin(s.yaw)], a = k.act = this.kinoCast(), A = face(s.yaw); k.dur = 5.6; let next = .9;
    [[a.b, -.5], [a.m, .5]].forEach(([p, q]) => { p.x = s.x + S[0] * q; p.y = s.y + S[1] * q; this.models[p.who].userData.ang = A; });
    k.shot = t => ({ x: s.x, y: g + .5, z: s.y, yaw: s.yaw + mix(-.55, .4, sm(t, .4, 5.4)), pitch: .2, d: d * mix(1.12, .94, sm(t, .8, 4.5)), fov: tall ? 50 : 42 });
    k.tick = t => {
      const q = t - 1.2; for (const [p, z, w] of [[a.b, 0, 1], [a.m, .3, -1]]) { const j = q > z && q < 3.1; p.kc = j ? 'hop' : q > 0 ? 'wag' : 'look'; p.kh = j ? Math.abs(Math.sin((q - z) * 4.6)) * .42 : 0; p.ka = A + w * sm(q, 1.1 + z, 2 + z) * 6.283; }
      if (t > next && t < 4) { next += .22; this.kinoPetals(s.x, g + 2.1, s.y, 6, .7, .4, 2.6); } if (q > 0 && !k.pop) { k.pop = 1; say('bark'); this.kinoPetals(s.x, g + .3, s.y, 40, 1.8, 3.2, .8); this.kinoSay(`${L} lygis!`); } if (q > 1.3 && !k.meow) { k.meow = 1; say('meow'); }
    };
  },
  zona(k, e) { // nauja sodo teritorija: kamera sukasi aplink, cukraus vatos debesys pakyla ir prasisklaido
    const id = k.zone = e.id, b = this.zoneBox(id), m = this.zoneCenter(id), tall = this.W < this.H, w = Math.max(b[2] - b[0], b[3] - b[1]) + 2, d = Math.max(8, w * (tall ? 2.1 : 1.45)), g = this.terr.height(m.x, m.y); k.dur = 7.4; let next = 1.7;
    k.shot = t => ({ x: m.x, y: g + mix(1.4, .3, sm(t, 1.5, 4.5)), z: m.y, yaw: YAW + mix(-.5, .35, sm(t, .3, 6.2)), pitch: mix(.5, .62, sm(t, 1.5, 5)), d: d * mix(1, 1.12, sm(t, 1.4, 4.6)), fov: tall ? 50 : 42 });
    k.tick = t => { if (t > 1.5 && !k.pop) { k.pop = 1; say('fanfare'); this.kinoPetals(m.x, g + 1.6, m.y, 60, 3, 3.6, w * .5); this.kinoSay(`Atsivėrė ${this.c.Z[id].name}!`); } if (t > next && t < 4) { next += .3; this.kinoPetals(m.x, g + 3.5, m.y, 7, 1, .4, w * .8); } };
  },
  stilius(k, e) { // sodas persirengia: kamera pakyla, o nuo namų ratu iššoka nauji medžiai, tvorelės ir gėlės
    const isl = e.part === 'isl', H = this.c.HC, x = H.reduce((a, q) => a + q[0], 0) / H.length, y = H.reduce((a, q) => a + q[1], 0) / H.length, tall = this.W < this.H, d = tall ? 34 : 25, S = window.SodasCore.STYLES[e.id], N = window.SodasCore.PARTS[e.part]; k.dur = isl ? 8.6 : 5.4; k.in = .9; let next = 1.1, wait = 0;
    if (isl) { this.nat.wave = { x, y, dur: 5.5 }; this.ns = null; this.dirty = true; } k.hold = () => isl && k.t > .85 && k.t < .95 && !(this.nat.wave && this.nat.wave.L) && (wait += .016) < 5;
    k.shot = t => ({ x, y: .4, z: y, yaw: YAW + mix(-.7, .25, sm(t, 0, k.dur)), pitch: mix(.5, .78, sm(t, 0, k.dur * .7)), d: d * mix(.62, 1.25, sm(t, .5, k.dur * .8)), fov: tall ? 50 : 42 });
    k.tick = t => { if (t > 1 && !k.pop) { k.pop = 1; say('fanfare'); this.kinoSay(`${S.emoji} ${S.name}: ${N[1].toLowerCase()}!`); } if (t > next && t < k.dur - 1.6) { next += .28; const a = R() * 6.28, r = isl ? cl((t - 1) * 5, 1, 13) : 2 + R() * 9; this.kinoPetals(x + Math.cos(a) * r, 1, y + Math.sin(a) * r, 16, 2.4, 4.6, 1.2); this.kinoPuff(x + Math.cos(a) * r, .5, y + Math.sin(a) * r, 2.2); } };
  },
  sala(k) { // kamera eina kartu su dedamomis lentomis, tada paskui Bruno per tiltą ir pakyla virš salos; laikas – iš revealTick (src/world.js)
    const I = this.rv.I, D = this.deck(I), l = Math.hypot(D.ta[0] - D.tb[0], D.ta[1] - D.tb[1]), dx = (D.ta[0] - D.tb[0]) / l, dy = (D.ta[1] - D.tb[1]) / l, back = Math.atan2(-dx, -dy), tall = this.W < this.H, F = tall ? 54 : 44, z = tall ? 1.25 : 1; k.in = 1.5; k.dur = 16; let p = null;
    k.shot = (t, dt = 0) => {
      const r = this.rv; if (!r) { k.dur = 0; return p; } const b = this.pets.list[0]; let q;
      if (r.t < 4.3) { const u = cl((r.t - 1.6) / 2.4) * l; q = { x: D.tb[0] + dx * (u + .6), z: D.tb[1] + dy * (u + .6), y: .3 + this.terr.up(D.tb[0] + dx * u, D.tb[1] + dy * u), yaw: back + .55, pitch: I.ring ? 1 : .42, d: (I.ring ? 9 : 6) * z }; } // pasaulio salų tiltai prasideda už medžių – žiūrim iš aukščiau
      else if (r.t < 7.4) q = { x: b.x + dx * .4, z: b.y + dy * .4, y: .45 + this.terr.up(b.x, b.y), yaw: back + .4, pitch: I.ring ? .9 : .34, d: (I.ring ? 8 : 5) * z };
      else q = { x: I.o[0] + I.w / 2, z: I.o[1] + I.h / 2, y: I.up || 0, yaw: back + .9, pitch: .74, d: 21 * z }; q.fov = F;
      p = p ? blend(p, q, 1 - Math.exp(-dt * (r.t < 7.4 ? 3.4 : 1.9))) : q; return p;
    };
    k.tick = () => { const r = this.rv; if (!r) return; this.kinoSay(r.t < 4.3 ? this.terr.cable(...I.deck[0]) ? 'Tiesiamas keltuvas…' : 'Tiesiamas tiltas…' : r.t < 7.4 ? this.terr.cable(...I.deck[0]) ? 'Keliaujam!' : 'Bėgam!' : I.name); if (r.t > 4.3 && !k.bark) { k.bark = 1; say('bark'); } if (r.t > 7.6 && !k.pop) { k.pop = 1; this.kinoPetals(I.land[0] + .5, 1.4 + (I.up || 0), I.land[1] + .5, 60, 2.2, 3, 3); } };
  }
};

// ---------- Kada rodoma ----------
const ev = U.event; U.event = function (e) { // langai ir pranešimai – kaip visada, tik palaukia už scenos
  ev.call(this, e); const w = this.g.world; if (!w.kinoStart) return;
  if (e.type === 'level') w.kinoStart('lygis', e.level); else if (e.type === 'zone') { if (!w.kinoStart('zona', e) && w.kino && w.anim) w.kq = ['zona', e]; } else if (e.type === 'style' && e.id && !w.vis) { if (w.anim) this.close(); w.kinoStart('stilius', e); } else if (e.type === 'upgrade' && LOOKS.includes(e.lv)) w.kinoStart('statyba', e);
};
const rv = P.reveal; P.reveal = function (id, done) { this.kinoStop(true); rv.call(this, id, done); if (this.rv) { this.rv.end = 11.4; this.kinoStart('sala'); } };
const FEST = 'sodas_kino_svente', DAY = 'sodas_kino_rytas', EVE = 'sodas_kino_vakaras', rd = P.render; P.kinoWait = 12; // rytas – kartą per dieną, pirmą kartą atidarius sodą, kai jau yra gyvūnai ir medžiai. Jei mama spėjo ką nors paliesti ar kraunasi per ilgai – šįkart nerodoma
addEventListener('pointerdown', () => { P.kinoWait = 0; }, { capture: true, once: true });
P.render = function (dt) {
  if (this.kinoWait > 0 && !document.hidden) {
    this.kinoWait -= dt; const now = new Date().toDateString(); let seen = true; try { seen = localStorage.getItem(DAY) === now; } catch (e) { } let eve = new Date().getHours() >= 17; try { eve = eve && localStorage.getItem(EVE) !== now; } catch (e) { eve = false; } if (eve) seen = false; // vakare – šviesų šou (3d/sviesos3d.js), irgi kartą per dieną
    let fst = false; try { fst = localStorage.getItem(FEST) !== '1' && this.c.s.level >= 2; } catch (e) { } if (seen && !fst || !this.anim || this.rv) this.kinoWait = 0; else if (this.t > .3 && !window.SodasAssets.pending && this.nat.g.children.length > 5 && this.models.bruno && this.models.murze) { this.kinoWait = 0; if (this.kinoStart(fst ? 'svente' : eve ? 'sviesos' : 'rytas')) try { if (eve && !fst) localStorage.setItem(EVE, now); localStorage.setItem(DAY, now); localStorage.setItem(FEST, '1'); } catch (e) { } }
  }
  return rd.call(this, dt);
};
