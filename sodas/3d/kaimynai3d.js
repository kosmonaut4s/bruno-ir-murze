// Apsilankymas kaimyno sode: tas pats 3D pasaulis laikinai rodo kaimyno Core (core.nbGarden). Mamos sodas, įrašas ir laikas eina toliau (main.js) – jų čia niekas nekeičia.
// Darbai – ženkleliai virš vietos; palietus Bruno ar Murzė atbėga ir darbas padaromas (core.nbHelp).
import * as T from 'three';
import { glb } from './mat3d.js';
import { host } from './sveciai3d.js';
const P = window.SodasWorld.prototype, Core = window.SodasCore, NB = Core.NB, SLOT = 3 * 3600e3, $ = s => document.querySelector(s);
const JOB = { w: ['💧', 'Palaistyti'], h: ['🧺', 'Nuskinti'], r: ['🌿', 'Išrauti'], f: ['🔨', 'Pataisyti'], p: ['🌷', 'Pasodinti'] };

P.swapCore = function (c, pets) { // visas matomas pasaulis perstatomas iš kito Core
  this.tw = this.tv = this.sel = this.hover = null; if (this.place || this.tool) { window.SodasGame.ui.endPlace(); window.SodasGame.ui.endTool(); }
  for (const g of this.guests ? [...this.guests.L] : []) this.guestGone(g); for (const k of [...this.obj.keys()]) this.drop(k); for (const m of this.inst.values()) { this.scene.remove(m); m.children.forEach(q => q.dispose()); } this.inst.clear();
  for (const id in this.bridges) { this.scene.remove(this.bridges[id].parent); delete this.bridges[id]; } for (const a of this.life.farm) this.scene.remove(a.o); this.life.farm = []; for (const f of this.life.fish || []) this.scene.remove(f.o), this.life.g.remove(f.o); if (this.life.fish) this.life.fish = []; this.life.wT = 0;
  for (const id in this.cots || {}) this.cloudDrop(this.cots[id]); for (const id in this.terr.areas) this.terr.drop(id); for (const m of [...this.nat.g.children]) { this.nat.g.remove(m); m.dispose(); }
  this.c = this.terr.c = this.nat.c = c; this.pets = pets; this.N = c.map.length; this.isl = this.czone = this.ns = this.skyW = this.dressSig = this.sh = null; this.terr.ar = null; this.terr.spread(); this.fx = []; this.hits = []; this.fT = 0; if (this.bloom) this.bloom.st = null;
  for (const w of ['bruno', 'murze']) if (this.models[w]) this.models[w].userData.x = null; this.dirty = this.shade = true;
};
P.visit = function (id) {
  if (this.vis || this.visB || this.rv || this.kino && !this.kino.out) return; if (this.ex) this.exEnd(); this.fly = null; const G = window.SodasGame, wall = Date.now(), N = NB[id];
  this.voyage(id === 'aldona' ? -1 : 1, `Skrendame ${N.loc}… 🎈`, () => {
    if (this.kino) this.kinoStop(true); const c = G.core.nbGarden(id, wall), J = G.core.nbJobs(id, wall, c), old = { c: this.c, pets: this.pets, cam: { ...this.cam }, tap: this.onTap, press: this.onPress, hold: this.onHold };
    c.s.treasures.spots = []; const pets = new window.SodasPets(c), at = pets.freeNear(...N.at) || N.at; pets.anim = this.anim; pets.list.forEach((p, i) => { const f = pets.freeNear(at[0] + 1 + i, at[1] + 1) || at; p.x = f[0] + .5; p.y = f[1] + .5; });
    this.vis = { id, c, J, pets, old, at: [at[0] + .5, at[1] + .5], slot: Math.floor(wall / SLOT), wd: new Map(), all: !Object.keys(J).length }; this.swapCore(c, pets);
    this.onTap = h => this.visTap(h); this.onPress = this.onHold = null; document.body.classList.add('visiting'); this.visBar(); this.cam.yaw = Math.PI / 4; this.cam.pitch = .72; this.fitHome(); this.guestCome(id === 'aldona' ? 'kaimyne' : id, host);
  });
};
P.fitHome = function () { const L = this.c.HC, X = L.map(q => q[0]), Y = L.map(q => q[1]); Object.assign(this.cam, this.fitView([Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)])); this.cam.z = Math.max(this.cam.z, .52); const p = window.SodasWorld.iso(...this.vis.at); this.cam.x = p.x; this.cam.y = p.y; this.clamp(); };
P.visitEnd = function () {
  const v = this.vis; if (!v || this.visB) return; window.SodasGame.ui.close(); this.voyage(v.id === 'aldona' ? 1 : -1, 'Grįžtame namo… 🏡', () => {
    for (const o of v.wd.values()) this.scene.remove(o); this.vis = null; this.swapCore(v.old.c, v.old.pets); Object.assign(this.cam, v.old.cam); this.onTap = v.old.tap; this.onPress = v.old.press; this.onHold = v.old.hold; if (this.guests) this.guests.next = this.t + 30; this.clamp();
    document.body.classList.remove('visiting'); const b = $('#visitbar'); if (b) b.remove(); window.SodasGame.save();
  });
};
// ---------- Skrydis pas kaimyną: atitolinti → nuskristi pro debesis → priartinti ----------
const OUT = 2.3, IN = 3, ez = u => { u = Math.max(0, Math.min(1, u)); return u * u * u * (u * (u * 6 - 15) + 10); };
P.voyage = function (dir, txt, fn) { // dir: −1 kaimynas kairėje, 1 – dešinėje; fn perstato pasaulį, kai jį uždengia debesys
  if (!this.anim) return this.cloudVeil(fn); this.visB = 1; let e = $('#vcloud'); if (!e) { e = document.createElement('div'); e.id = 'vcloud'; document.body.appendChild(e); }
  e.className = 'fly'; e.style.setProperty('--d', -dir); e.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i>' + `<b>${txt}</b>`; document.body.classList.add('trip'); this.tw = this.tv = null; this.trip = { s: 0, t: 0, dir, fn, z: this.cam.z, x: 0 }; this.tripStep(0);
};
P.tripStep = function (dt) {
  const q = this.trip, e = $('#vcloud'), c = this.cam, zf = Math.min(c.z, this.minZ * 1.15), D = 1.3 * this.W / (45 * zf) + 30, mix = (a, b, k) => a * Math.pow(b / a, k); q.t += Math.min(dt, .06); // po pasaulio keitimo kadras ilgas – skrydis nešokteli
  if (q.s === 0) { const u = q.t / OUT; q.z = mix(c.z, zf, ez(u / .8)); q.x = q.dir * D * Math.max(0, (u - .4) / .6) ** 2; if (u > .68) e.classList.add('on'); if (u >= 1) { q.s = 1; q.t = 0; q.w = performance.now(); try { q.fn(); } catch (err) { console.error(err); } } return; }
  if (q.s === 1) { q.z = zf; q.x = -q.dir * D; const ok = this.nat.g.children.length > 3 && this.obj.size && [...this.obj.values()].every(o => o.children.length); if (q.t > .7 && ok || performance.now() - q.w > 9000) { q.s = 2; q.t = 0; e.classList.remove('on'); } return; }
  const u = q.t / IN; q.x = -q.dir * D * (1 - Math.min(1, u / .62)) ** 3; q.z = mix(zf, c.z, ez((u - .35) / .65)); if (u >= 1) { this.trip = null; this.visB = 0; document.body.classList.remove('trip'); e.className = ''; e.innerHTML = ''; }
};
const am = P.aim; P.aim = function () { const q = this.trip; if (!q) return am.call(this); const c = this.cam, W = window.SodasWorld.iso, o = W(0, 0), p = W(Math.cos(c.yaw) * q.x, -Math.sin(c.yaw) * q.x); this.cam = { ...c, z: q.z, x: c.x + p.x - o.x, y: c.y + p.y - o.y }; am.call(this); this.cam = c; };
P.cloudVeil = function (fn) { // debesis uždengia, pasaulis pasikeičia, debesis prasisklaido
  this.visB = 1; let e = $('#vcloud'); if (!e) { e = document.createElement('div'); e.id = 'vcloud'; document.body.appendChild(e); void e.offsetWidth; } e.classList.add('on');
  setTimeout(() => { try { fn(); } finally { const t0 = performance.now(), go = () => { const ok = this.nat.g.children.length > 3 && this.obj.size && [...this.obj.values()].every(o => o.children.length); if (!ok && performance.now() - t0 < 7000) return setTimeout(go, 120); setTimeout(() => { e.classList.remove('on'); this.visB = 0; }, 150); }; setTimeout(go, 350); } }, this.anim ? 600 : 60);
};
P.visBar = function () {
  const v = this.vis, N = NB[v.id], n = Object.keys(v.J).length, st = v.c.nbLook; let b = $('#visitbar'); if (!b) { b = document.createElement('div'); b.id = 'visitbar'; document.body.appendChild(b); b.onclick = e => { const q = e.target.closest('[data-v]'); if (!q) return; if (q.dataset.v === 'home') this.visitEnd(); else if (q.dataset.v === 'next') this.visNext(); else window.SodasGame.ui.open('laiskai', { id: v.id }); }; }
  b.innerHTML = `<div class="t"><b>${N.gen} sodas</b><small>${v.c.s.level} lygis${st ? ` · ${Core.STYLES[st.id].emoji} ${Core.STYLES[st.id].name}` : ''}</small><small>${n ? `Liko darbų: ${n}` : 'Viskas sutvarkyta! 🌟'}</small></div>${n ? '<button class="btn alt small" data-v="next" >🔎 Kitas darbas</button>' : ''}<button class="btn alt small" data-v="chat" aria-label="Rašyti laišką">💌</button><button class="btn" data-v="home">🏡 Namo</button>`;
};
P.visNext = function () { // kamera nuneša prie kito darbo – sala po salos
  const v = this.vis, c = v.c, L = Object.keys(v.J).map(k => [k, this.visSpot(v.J[k])]).sort((a, b) => { const s = q => { const A = c.area(Math.floor(q[1][0]), Math.floor(q[1][1])); return (A === 'home' ? 0 : 1 + c.ISL.findIndex(I => I.id === A)) * 1e4 + q[1][0] + q[1][1]; }; return s(a) - s(b); }); if (!L.length || this.visB) return;
  const i = L.findIndex(q => q[0] === v.at2), [key, [x, y]] = L[(i + 1) % L.length]; v.at2 = key; const p = window.SodasWorld.iso(x, y), z = Math.max(1.25, Math.min(1.8, this.cam.z)), I = c.islandOf(Math.floor(x), Math.floor(y)); if (this.anim) this.glide({ x: p.x, y: p.y, z }, 1.1); else { Object.assign(this.cam, p, { z }); this.clamp(); } if (I) window.SodasGame.ui.toast(I.name);
};
P.visSpot = function (j) { if (j.t === 'f') { const b = this.c.s.buildings[j.q]; return [b.x + .5 + (b.ox || 0), b.y + .5 + (b.oy || 0)]; } const [x, y] = j.q.split(',').map(Number); return [x + .5, y + .5]; };
P.visTap = function (h) {
  const v = this.vis, G = window.SodasGame, ui = G.ui, c = v.c; if (!v || this.visB) return; let key = h.t === 'job' && h.key;
  if (!key) for (const k in v.J) { const j = v.J[k]; if ((h.t === 'bed' || h.t === 'tile') && j.q === h.x + ',' + h.y || h.t === 'building' && j.t === 'f' && j.q === h.id) key = k; }
  if (key && v.J[key]) {
    const j = v.J[key], [x, y] = this.visSpot(j), i = Math.floor(x), k = Math.floor(y), p = v.pets.list[j.t === 'w' || j.t === 'p' ? 1 : 0], f = v.pets.freeNear(i, k); if (Math.floor(Date.now() / SLOT) !== v.slot) { ui.toast('Kaimynas jau rado naujų darbų – užsuk dar kartą'); return this.visitEnd(); }
    const r = G.core.nbHelp(v.id, key, Date.now(), c); if (!r) return; v.J = Object.fromEntries(Object.entries(v.J).filter(e => e[0] !== key)); if (f && !p.busy) v.pets.walkTo(p, f[0], f[1], j.t === 'r' ? 'dig' : 'happy', 2); this.dirty = true;
    const A = window.SodasAudio; if (A) A.play({ w: 'water', h: 'harvest', r: 'dig', f: 'build', p: 'plant' }[j.t]); if (j.t === 'w') this.burst(i, k, 'particles/water', 8, .8); else if (j.t === 'h') this.burst(i, k, 'particles/leaf', 8); else if (j.t === 'p') this.burst(i, k, 'particles/blossom', 8); else this.dust(i, k, j.t === 'r' ? 'grass' : 'wood'); this.floatText(i, k, `+${r.gain} 💛${r.item ? ' ' + c.P[r.item].emoji : ''}`, 15);
    const g = this.guests && this.guests.L[0]; if (g) { g.joy = this.t + 1.2; g.wave = this.t + 1.4; if (r.all) this.say3(g, NB[v.id].bad ? 'Ką?! Taip švaru?! 😳' : 'Labai ačiū! 💛'); else if (Math.random() < .35) this.say3(g, (N => N.bad ? ['Hmpf!', 'Aš ir pats galėjau!', 'Na… ačiū.'] : ['Ačiū!', 'Oi, kaip gražu!', 'Tu – auksinė!'])(NB[v.id])[Math.floor(Math.random() * 3)]); }
    if (r.all) { ui.toast('Viskas sutvarkyta! +5 💛 🌟', 4000); for (let q = 0; q < 6; q++) this.burst(i - 2 + q, k - 1 + q % 3, 'particles/sparkle', 6); } this.visBar(); G.save(); return;
  }
  if (h.t === 'pet') { v.pets.react && v.pets.react(h.who, 'pet'); const p = v.pets.list.find(p => p.who === h.who); return this.floatText(p.x - .5, p.y - .5, '❤️', 14); }
  if (h.t === 'building') { const n = c.lv(h.id); return ui.toast(`${c.B[h.id].emoji} ${c.B[h.id].name} · ${n ? n + ' lygis' : 'dar statoma'}`); }
  if (h.t === 'farm') return this.farmTap(h.key); if (h.t === 'deco') { const d = c.s.decos.find(d => d.uid === h.uid); return d && ui.toast(c.DEC[d.id].name); }
  if (h.t === 'bed') { const b = c.s.beds[h.x + ',' + h.y]; return b && b.plant && ui.toast(`${c.P[b.plant].emoji} ${c.P[b.plant].name}`); }
  const z = h.x == null ? null : c.zoneAt(h.x, h.y); if (z && !c.s.zones[z]) ui.toast(`🔒 ${c.Z[z].name}: ${NB[v.id].name} ją atvers vėliau`);
};
P.visStep = function (dt) {
  const v = this.vis, c = v.c; c.s.gt = Date.now() / 1000; c.events.length = 0; v.pets.anim = this.anim; v.pets.update(dt);
  for (const [k, o] of v.wd) if (!v.J[k]) { if (k[0] === 'r') { o.scale.multiplyScalar(Math.max(0, 1 - dt * 6)); if (o.scale.x < .05) { this.scene.remove(o); v.wd.delete(k); } } }
  for (const k in v.J) if ('rp'.includes(k[0]) && !v.wd.has(k)) { const [x, y] = this.visSpot(v.J[k]), g = new T.Group(); g.position.set(x, this.terr.height(x, y), y); this.scene.add(g); v.wd.set(k, g); if (k[0] === 'r') for (const [m, i, j, s] of [['zole_auksta', -.2, -.1, 1.5], ['zole_auksta', .2, .12, 1.7], ['zole_auksta', .05, -.24, 1.3], ['krumas1', 0, .06, .5]]) glb('environment/grass/' + m).then(o => { const q = o.clone(); q.position.set(i, -.02, j); q.scale.setScalar(s); q.rotation.y = i * 20; g.add(q); this.shade = true; }); }
  for (const [k, g] of v.wd) if (k[0] === 'p' && !v.J[k] && !g.userData.on) { g.userData.on = 1; glb('environment/grass/geles_rozines').then(o => { const q = o.clone(); q.scale.setScalar(1.5); g.add(q); this.shade = true; }); }
};
const BC = new Map(), badge = (g, [e, n], near, k, dpr, x, y) => { // didelis kreminis ženkliukas su auksiniu krašteliu – matomas ant bet kokio stiliaus žolės
  const key = e + near + k.toFixed(1) + dpr; let o = BC.get(key);
  if (!o) { const c = document.createElement('canvas'), q = c.getContext('2d'), F = s => `800 ${s}px Baloo, "Segoe UI Emoji", sans-serif`; q.font = F(12); const w = near ? q.measureText(n).width + 36 : 28, h = 28, s = k * dpr; c.width = Math.ceil((w + 12) * s); c.height = Math.ceil((h + 18) * s); q.scale(s, s); q.translate(6, 5); q.shadowColor = '#0006'; q.shadowBlur = 4 * s; q.shadowOffsetY = 2 * s; q.fillStyle = '#fffaf0'; q.beginPath(); q.roundRect(0, 0, w, h, 14); q.moveTo(w / 2 - 6, h - 1); q.lineTo(w / 2, h + 7); q.lineTo(w / 2 + 6, h - 1); q.fill(); q.shadowColor = 'transparent'; q.lineWidth = 2.4; q.strokeStyle = '#f0a51a'; q.beginPath(); q.roundRect(0, 0, w, h, 14); q.stroke(); q.textBaseline = 'middle'; q.textAlign = 'center'; q.fillStyle = '#5a3517'; q.font = F(16); q.fillText(e, 14, h / 2 + 1); if (near) { q.font = F(12); q.textAlign = 'left'; q.fillText(n, 27, h / 2 + 1); } o = { c, w: c.width / dpr, h: c.height / dpr }; BC.set(key, o); if (BC.size > 60) BC.delete(BC.keys().next().value); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.drawImage(o.c, x - o.w / 2, y - o.h, o.w, o.h); return [x - o.w / 2, y - o.h, x + o.w / 2, y];
};
const lb = P.labels; P.labels = function (dt) { // darbų ženkleliai – virš visko, dideli
  if (this.trip) { this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.ov.width, this.ov.height); this.hits = []; return; }
  lb.call(this, dt); const v = this.vis; if (!v || this.photo) return; const g = this.ctx, k = Math.max(1.15, Math.min(1.6, this.cam.z * 1.3));
  for (const key in v.J) { const j = v.J[key], [x, y] = this.visSpot(j), o = j.t === 'f' && this.obj.get('b:' + j.q), h = o && o.children.length ? 1.9 : j.t === 'h' || j.t === 'w' ? .9 : .7, p = this.project(x, this.terr.height(x, y) + h, y); if (!p.on || p.x < -60 || p.x > this.W + 60 || p.y < -40 || p.y > this.H + 60) continue;
    const b = this.anim ? Math.sin(this.t * 2.6 + x * 3) * 3 : 0, r = badge(g, JOB[j.t], this.cam.z > 1.15, k, this.dpr, p.x, p.y + b); if (r) this.hits.unshift({ t: 'job', key, r: [r[0] - 6, r[1] - 6, r[2] + 6, r[3] + 10] }); }
};
const rd = P.render; P.render = function (dt) { if (this.trip) this.tripStep(dt); if (this.vis) this.visStep(dt); return rd.call(this, dt); };
for (const n of ['guestStep']) { const f = P[n]; P[n] = function (dt) { if (this.vis && this.guests) this.guests.next = 1e9; return f.call(this, dt); }; }
if (P.dangerStep3) { const f = P.dangerStep3; P.dangerStep3 = function (...a) { if (this.vis) { this.dz = null; return; } return f.apply(this, a); }; }
const ks = P.kinoStart; P.kinoStart = function (...a) { return this.vis || this.visB ? false : ks.apply(this, a); }; // svečiuose scenos nerodomos
