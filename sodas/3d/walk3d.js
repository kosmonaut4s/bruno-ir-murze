// Vaikščiojimas po salas kaip Bruno ar Murzė: vairalazdė, kamera iš nugaros, šuolis, letenėlės veiksmas. Taisyklės – tos pačios: viską atlieka ui.tap ir core.
// Kol vaikštoma, gyvūno elgesys (src/pets.js) sustabdytas: ride – kad nebūtų stumiamas nuo lysvių, busy ir left – kad nieko nesugalvotų pats.
const P = window.SodasWorld.prototype, A = Math.atan2, turn = d => A(Math.sin(d), Math.cos(d)), $ = id => document.getElementById(id);
const NAME = { bruno: 'Bruno', murze: 'Murzė' }, SPD = { bruno: 3.1, murze: 3.3 }, JUMP = { bruno: 3.1, murze: 4.7 }, GR = 11;
const FLIGHT = 1.8, ease = (x, a, b) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); }, mix = (a, b, k) => a + (b - a) * k; // kameros skrydis sodas ↔ gyvūnas (kaip „Political Kombat“ žemėlapyje)
const open = () => ['sheet', 'modal'].some(i => $(i) && !$(i).classList.contains('hidden')), say = k => window.SodasAudio && window.SodasAudio.play(k);

P.exStart = function (who) {
  const e = this.ex, L = this.pets.list, b = L[0], m = L[1], p = L.find(q => q.who === who); if (!p || !this.models[who] || this.rv || this.place) return;
  const old = e ? e.old : { ...this.cam }, yaw = e ? e.yaw : this.fly ? this.fly.w.yaw : this.cam.yaw; if (e) this.exFree(e.p); else { this.exUI(); this.tw = this.tv = null; }
  m.greet = false; b.hidden = false; if (p.ride) this.pets.unride(p); const f = this.exOpen(p.x, p.y) ? [p.x - .5, p.y - .5] : this.pets.freeNear(Math.floor(p.x), Math.floor(p.y)); if (f) { p.x = f[0] + .5; p.y = f[1] + .5; }
  Object.assign(p, { path: [], plan: null, want: null, next: null, busy: true, left: 1e9, state: 'sit', ride: { t: 0 } });
  this.ex = { p, who, old, yaw, pitch: .3, dist: 4.6, d: 4.6, h: this.terr.height(p.x, p.y), vy: 0, jx: 0, jy: 0, v: 0, clip: 'look', still: 0, free: 0, key: {}, tt: 0, ft: 0, look: [p.x, p.y] };
  if (!e && this.anim) this.fly = { u: 1, pace: 0, ...this.fly }; // apsigalvojus pakeliui – skrydis tęsiamas iš tos pačios vietos
  document.body.classList.add('walk3d'); $('w3-who').innerHTML = `<b>${who === 'bruno' ? '🐱' : '🐶'}</b>${NAME[who === 'bruno' ? 'murze' : 'bruno']}`; this.exTarget();
};
P.exFree = function (p) { // elgesys grįžta gyvūnui
  p.ride = null; p.busy = false; p.left = .5 + Math.random(); p.state = 'sit'; if (!this.c.walkable(Math.floor(p.x), Math.floor(p.y))) { const f = this.pets.freeNear(Math.floor(p.x), Math.floor(p.y)); if (f) { p.x = f[0] + .5; p.y = f[1] + .5; } }
};
P.exEnd = function () { const e = this.ex; if (!e) return; this.ex = null; if (this.anim && e.w) this.fly = { u: 0, pace: 0, ...this.fly, w: e.w }; else this.fly = null; const w = window.SodasWorld.iso(e.p.x, e.p.y); this.exFree(e.p); Object.assign(this.cam, e.old, w); document.body.classList.remove('walk3d'); this.clamp(); this.dirty = true; };
for (const n of ['glide', 'fitZone', 'focus', 'reveal', 'finale']) { const f = P[n]; P[n] = function (...a) { this.exEnd(); return f.apply(this, a); }; } // meniu nuveda kitur – grįžtama į įprastą vaizdą

// ---------- Kur galima eiti ----------
P.exOpen = function (x, y) { const c = this.c, i = Math.floor(x), j = Math.floor(y), z = c.zoneAt(i, j); if (this.terr.cable(x, y)) return false; if (!z) { const k = this.terr.extra.get(i + ',' + j); return k === 'grass' && this.terr.extraCells().some(e => e[0] === i && e[1] === j); } return (!!c.s.zones[z] || c.roadOpen(i, j)) && c.tileKind(i, j) !== 'water'; };
P.exThings = function () { // apvalūs kliuviniai: pastatai, dekoracijos (ant žemų galima užšokti), medžių kamienai
  const L = []; for (const [k, o] of this.obj) { const u = o.userData; if (!o.children.length || u.find) continue; /* staigmenos ir pokštai kelio neužtveria */ if (u.wb !== u.sig) { const b = this.box(o); u.wb = u.sig; u.wr = u.hit.t === 'building' ? Math.min(1.05, Math.min(b.x, b.z) * .46) : Math.min(.6, Math.max(b.x, b.z) * .42); u.wt = b.top; u.wx = b.x * .4; u.wz = b.z * .4; } L.push({ x: o.position.x, y: o.position.z, r: u.wr, top: u.wt, hit: u.hit, k, hx: u.wx, hz: u.wz }); }
  for (const [x, y, r] of this.nat.trunks || []) L.push({ x, y, r, top: 1e9 }); return L;
};
// Kietų daiktų langeliai – Bruno, Murzei, kaimynams, svečiams ir ūkio gyvūnams (core.walkable): kas 1,2 s iš tikrų modelių dydžių
P.solidStep = function () {
  if (this.sdC !== this.c) { if (this.sdC) this.sdC.solid = null; this.sdC = this.c; this.sdT = 0; this.sd = new Set(); this.sdL = []; this.c.solid = (x, y) => this.sd.has(x + ',' + y); }
  if (this.t < this.sdT) return; this.sdT = this.t + 1.2; const S = new Set(), L = this.sdL = this.exThings();
  for (const o of L) { const b = o.hit && o.hit.t === 'building', hx = b ? o.hx + .1 : o.r + .1, hy = b ? o.hz + .1 : hx; for (let y = Math.floor(o.y - hy); y <= o.y + hy; y++) for (let x = Math.floor(o.x - hx); x <= o.x + hx; x++) { const dx = Math.abs(x + .5 - o.x), dy = Math.abs(y + .5 - o.y); if (b ? dx < hx && dy < hy : Math.hypot(dx, dy) < hx) S.add(x + ',' + y); } } this.sd = S;
};
P.hitsThing = function (x0, y0, x1, y1) { // ar tiesi linija tikrai kliudo modelį (tiksliau nei langeliais); iš vidaus – galima išeiti
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, l = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(l * 6), L = (this.sdL || []).filter(o => Math.hypot(o.x - mx, o.y - my) < l / 2 + 2); let out = false;
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / (n || 1), y = y0 + (y1 - y0) * i / (n || 1), b = L.some(o => o.hit && o.hit.t === 'building' ? Math.abs(o.x - x) < o.hx && Math.abs(o.y - y) < o.hz : Math.hypot(o.x - x, o.y - y) < o.r + .05); if (!b) out = true; else if (out || i === n) return true; } return false;
};
P.climb = function (x, y) { let h = 0; for (const o of this.sdL || []) { const d = Math.hypot(o.x - x, o.y - y); if (d < o.r && o.hit) h = Math.max(h, (Math.min(o.top, this.terr.height(x, y) + 1.5) - this.terr.height(x, y)) * Math.min(1, (1 - d / o.r) * 2.5)); } return h; }; // vienintelis kelias per daiktą – perlipa viršumi
P.exFree2 = function (e, x, y) { // ar galima atsistoti taške (iš kliuvinio vidaus – tik tolyn)
  for (const [i, j] of [[.2, 0], [-.2, 0], [0, .2], [0, -.2]]) if (!this.exOpen(x + i, y + j)) return false;
  for (const o of e.things) { const d = Math.hypot(o.x - x, o.y - y); if (d < o.r + .14 && e.h < o.top - .1 && d < Math.hypot(o.x - e.p.x, o.y - e.p.y)) return false; } return true;
};
P.exFloor = function (e) { let h = this.c.isBridge(Math.floor(e.p.x), Math.floor(e.p.y)) ? .16 + this.terr.up(e.p.x, e.p.y) : this.terr.height(e.p.x, e.p.y); for (const o of e.things) if (o.hit && o.hit.t === 'deco' && Math.hypot(o.x - e.p.x, o.y - e.p.y) < o.r && e.h > o.top - .12) h = Math.max(h, o.top); return h; };

P.exStep = function (dt) {
  const e = this.ex, p = e.p, K = e.key; if ((e.ride || e.still === 0) && !((e.wk = (e.wk || 0) - dt) > 0)) { e.wk = 1; dispatchEvent(new Event('pointermove')); } // einant ir važiuojant main.js nemažina kadrų, nors pirštas nejuda
  if (e.ride) return this.exRide(dt); if (this.place || this.tool || this.rv || this.fin) return this.exEnd(); if (!((e.tt -= dt) > 0)) { e.tt = .2; e.things = this.exThings(); this.exTarget(); }
  let jx = e.jx + (K.d || 0) - (K.a || 0), jy = e.jy + (K.s || 0) - (K.w || 0), l = Math.hypot(jx, jy); if (open() || e.act && e.act.stop) l = 0; if (l > 1) { jx /= l; jy /= l; l = 1; }
  const run = l < .12 ? 0 : l, v = run * SPD[e.who]; e.v += (v - e.v) * Math.min(1, dt * 9);
  if (run) {
    const s = Math.sin(e.yaw), c = Math.cos(e.yaw), dx = (c * jx + s * jy) / l, dy = (-s * jx + c * jy) / l, X = p.x + dx * e.v * dt, Y = p.y + dy * e.v * dt; e.dx = dx; e.dy = dy;
    if (this.exFree2(e, X, Y)) { p.x = X; p.y = Y; } else if (this.exFree2(e, X, p.y)) p.x = X; else if (this.exFree2(e, p.x, Y)) p.y = Y;
    const q = turn(A(-dx, -dy) - e.yaw); if ((e.free -= dt) < 0 && Math.abs(q) < 2.3) e.yaw += q * Math.min(1, dt * .9 * run); // kamera pamažu atsisuka už nugaros
    if ((e.ft -= dt) < 0) { e.ft = 1; dispatchEvent(new Event('wheel')); const I = this.c.islandOf(Math.floor(p.x), Math.floor(p.y)); if (I && this.c.visit(I.id)) window.SodasGame.save(); } // wheel – kad main.js nelaikytų ramybės (15 kadrų), kol pirštas laiko vairalazdę
  }
  if (run && !e.air && (e.stp = (e.stp || 0) + e.v * dt) > .85) { e.stp = 0; say(this.terr.kind(Math.floor(p.x), Math.floor(p.y)) === 'path' ? 'step' : 'stepG'); this.bloomStep && this.bloomStep(p.x, p.y, e.who); } // žingsnelis: garsas ir pražystantis pėdsakas
  e.still = run || e.act || e.air ? 0 : e.still + dt; const f = this.exFloor(e); // aukštis: šuolis, kritimas, laipteliai
  if (e.air) { e.vy -= GR * dt; e.h += e.vy * dt; if (e.h <= f && e.vy < 0) { e.h = f; e.air = false; } } else if (e.h > f + .22) { e.air = true; e.vy = 0; } else e.h += (f - e.h) * Math.min(1, dt * 14);
  if (e.act && (e.act.left -= dt) < 0) e.act = null; e.clip = e.air ? 'hop' : run ? 'walk' : e.act ? e.act.clip : e.still > 18 ? 'lie' : e.still > 6 ? e.who === 'murze' && e.still > 12 ? 'groom' : 'sit' : 'look';
  p.path.length = 0; p.left = 1e9; const w = window.SodasWorld.iso(p.x, p.y); this.cam.x = w.x; this.cam.y = w.y; this.cam.z = 1.6;
  const o = this.pets.list.find(q => q !== p); if (!((e.fol = (e.fol || 0) - dt) > 0)) { e.fol = 1.5; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d > 3.5 && !o.ride && !o.hidden && !o.plan && o.state !== 'walk') { const g = this.pets.freeNear(Math.floor(p.x - (e.dx || 0) * 1.6), Math.floor(p.y - (e.dy || 0) * 1.6)); if (g) this.pets.walkTo(o, g[0], g[1], 'sit', Math.min(3, d / 3)); } } // draugas seka iš paskos
  e.look[0] += (p.x - e.look[0]) * Math.min(1, dt * 10); e.look[1] += (p.y - e.look[1]) * Math.min(1, dt * 10); e.lh = e.lh == null ? e.h : e.lh + (e.h - e.lh) * Math.min(1, dt * 6);
};
P.exRide = function (dt) { // laipynė, baseinėlis ar keltuvas: juda pats, kamera seka
  const e = this.ex, p = e.p, r = e.ride; if (r.lift) { this.cableRide(dt); const w = window.SodasWorld.iso(p.x, p.y); this.cam.x = w.x; this.cam.y = w.y; e.look[0] = p.x; e.look[1] = p.y; e.lh = e.h; return; } r.t += dt;  const q = this.rideFun(r.d, r.t, p.who, [r.x, r.y]), d = r.d; if (!q || q.end) { e.ride = null; const f = q && this.exOpen(q.x, q.y) ? [q.x, q.y] : [r.x, r.y]; p.x = f[0]; p.y = f[1]; e.h = this.terr.height(p.x, p.y); e.air = false; e.act = { clip: 'wag', left: 1 }; return; } p.x = q.x; p.y = q.y; e.h = q.h; e.still = 0; const w = window.SodasWorld.iso(p.x, p.y); this.cam.x = w.x; this.cam.y = w.y; e.look[0] += (p.x - e.look[0]) * Math.min(1, dt * 6); e.look[1] += (p.y - e.look[1]) * Math.min(1, dt * 6); e.lh = e.lh == null ? e.h : e.lh + (e.h - e.lh) * Math.min(1, dt * 5);
};
P.exAim = function () { // kamera iš nugaros; jei tarp jos ir gyvūno pastatas ar medis – priartėja
  const e = this.ex, C = this.cm, [x, y] = e.look, h = e.lh == null ? e.h : e.lh, cp = Math.cos(e.pitch), dir = [Math.sin(e.yaw) * cp, Math.sin(e.pitch), Math.cos(e.yaw) * cp], R = e.ride && e.ride.d && this.obj.get(e.ride.d.uid); let w = e.ride ? Math.max(e.dist, 5.5) : e.dist;
  if (!((e.ry = (e.ry || 0) - 1) > 0)) { e.ry = 4; const r = this.ray, L = [...this.obj.values(), ...this.nat.g.children.filter(m => m.userData.tree)].filter(o => o !== R && (o.isInstancedMesh || Math.hypot(o.position.x - x, o.position.z - y) < e.dist + 2)); r.ray.origin.set(x, h + .5, y); r.ray.direction.set(...dir); r.camera = C; r.far = w; const i = r.intersectObjects(L, true)[0]; r.far = Infinity; e.hit = i ? Math.max(1.3, i.distance * .9) : null; }
  if (e.hit) w = Math.min(w, e.hit); e.d += (w - e.d) * (w < e.d ? .35 : .06);
  const fov = this.W < this.H ? 58 : 46; e.w = { x, y: h + .5, z: y, yaw: e.yaw, pitch: e.pitch, d: e.d, fov }; if (this.fly) return this.flyAim(e.w, e.old);
  const cx = x + dir[0] * e.d, cy = y + dir[2] * e.d; C.position.set(cx, Math.max(h + .5 + dir[1] * e.d, this.terr.height(cx, cy) + .35), cy); C.fov = fov; C.near = .1; C.far = 320; C.lookAt(x, h + .55, y); C.updateProjectionMatrix(); C.updateMatrixWorld(); this.scene.fog.near = 30; this.scene.fog.far = 170;
};

// ---------- Skrydis tarp sodo ir gyvūno ----------
P.flyStep = function (dt) { // tolygus greitis, niekada nepasikeičia staiga
  const f = this.fly; if (!f) return; f.pace += ((this.ex ? -1 : 1) / FLIGHT - f.pace) * (1 - Math.exp(-dt * 9)); f.u += f.pace * dt; if (this.ex ? f.u <= 0 : f.u >= 1) this.fly = null;
  else if (!((f.wk = (f.wk || 0) - dt) > 0)) { f.wk = .5; dispatchEvent(new Event('pointermove')); } // main.js tuo metu nemažina kadrų
};
P.flyAim = function (w, cam) { // w – vaizdas iš nugaros, cam – sodo vaizdas; pirma pakrypsta virš gyvūno, tada kyla (kad nekliudytų namelių); atstumas kinta kartais, ne metrais
  const u = this.fly.u, tilt = ease(u, 0, .5), rise = ease(u, .14, 1), g = this.gardenPose(cam), C = this.cm, d = w.d * Math.pow(g.d / w.d, rise), yaw = w.yaw + turn(g.yaw - w.yaw) * ease(u, 0, .7), pitch = Math.min(1.5, mix(w.pitch, g.pitch, tilt) + .3 * Math.sin(Math.PI * tilt) * (1 - rise)), x = mix(w.x, g.x, rise), y = mix(w.y, g.y, rise), z = mix(w.z, g.z, rise), q = Math.cos(pitch) * d, cx = x + Math.sin(yaw) * q, cz = z + Math.cos(yaw) * q;
  C.position.set(cx, Math.max(y + Math.sin(pitch) * d, this.terr.height(cx, cz) + .35), cz); C.fov = mix(w.fov, 35, rise); C.near = Math.max(.1, d * .03); C.far = Math.max(320, g.d * 3 + 200); C.lookAt(x, y + .05 * (1 - rise), z); C.updateProjectionMatrix(); C.updateMatrixWorld(); this.scene.fog.near = mix(30, g.d + 22, rise); this.scene.fog.far = mix(170, g.d + 150, rise);
};

// ---------- Letenėlė: kas arčiausiai ----------
P.exTarget = function () {
  const e = this.ex, p = e.p, c = this.c, s = c.s, ui = window.SodasGame.ui, B = e.who === 'bruno', fx = p.x + (e.dx || 0) * .45, fy = p.y + (e.dy || 0) * .45, D = (x, y) => Math.hypot(x - fx, y - fy); let best = null; const offer = (d, max, w, ic, label, run) => { if (d < max && (!best || d - w < best.s)) best = { s: d - w, ic, label, run }; };
  for (const q of s.treasures.spots) offer(D(q.x + .5, q.y + .5), 1.4, 3, '✨', 'Iškasti', () => { this.exAct(B ? 'dig' : 'dig', 1); ui.tap({ t: 'treasure', x: q.x, y: q.y }); });
  for (const a of this.life.farm) offer(D(a.u, a.v), 1.2, 1.2, '💕', 'Pasisveikinti', () => { this.exAct('wag', 1.4); this.farmTap(a.key); });
  const o = this.pets.list.find(q => q !== p); if (!o.hidden && !o.ride) offer(D(o.x, o.y), 1.1, .7, '🎾', 'Žaisti', () => { this.exAct('play', 2); this.pets.set(o, 'play', 2); this.floatText(p.x - .5, p.y - .5, '💛'); say(B ? 'bark' : 'meow'); });
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const x = Math.floor(fx) + i, y = Math.floor(fy) + j, b = s.beds[x + ',' + y]; if (!b) continue; const d = D(x + .5, y + .5); if (b.plant && c.progress(b) >= 1) offer(d, 1.1, 1, '🧺', 'Nuimti', () => { this.exAct('dig', .6); ui.tap({ t: 'bed', x, y }); }); else if (!b.plant) offer(d, 1, .2, '🌱', 'Sodinti', () => ui.tap({ t: 'tile', x, y })); else if (c.needsWater(b)) offer(d, 1.1, .4, '💧', 'Palaistyti', () => { this.exAct('wag', .8); c.water(x, y); }); }
  for (const q of e.things || []) { if (!q.hit) continue; const d = D(q.x, q.y) - q.r; if (q.hit.t === 'building') offer(d, .8, .3, '🏠', 'Užeiti', () => ui.tap(q.hit)); else if ((c.DEC[(s.decos.find(d => d.uid === q.hit.uid) || {}).id] || {}).fun) { const dd = s.decos.find(d => d.uid === q.hit.uid), pool = c.DEC[dd.id].fun.kind === 'pool'; offer(d, .9, .9, pool ? '💦' : '🛝', pool ? 'Maudytis' : 'Čiuožti', () => { e.ride = { d: dd, t: 0, x: p.x, y: p.y }; e.lab = $('w3-paw').innerHTML = pool ? '<b>💦</b>Smagu!' : '<b>🛝</b>Smagu!'; say(B ? 'bark' : 'meow'); }); } else if (B || q.top - e.h > 1.2 || q.top - e.h < .1) offer(d, .5, .3, '👃', 'Pauostyti', () => { this.exAct('sniff', 1.6); say(B ? 'sniff' : 'purr'); }); else offer(d, .7, .3, '🐾', 'Užšokti', () => { e.things = e.things.filter(t => t !== q); const n = Math.sqrt(2 * GR * (q.top - e.h + .35)); e.vy = n; e.air = true; p.x += (q.x - p.x) * .5; p.y += (q.y - p.y) * .5; setTimeout(() => { if (this.ex === e) { p.x = q.x; p.y = q.y; e.things = this.exThings(); } }, 260); }); }
  const lift = this.cableOffer(p); if (lift) offer(lift[0], 1.5, 1.6, '🚡', this.terr.up(...lift[1][lift[2] ? 'b' : 'a']) > this.terr.up(p.x, p.y) ? 'Kilti' : 'Leistis', () => this.cableGo(lift[1], lift[2]));
  const Z = this.dz; if (Z && !Z.end && Z.u != null) offer(D(Z.u, Z.v), 3.4, 4, Z.kind === 'storm' ? '💨' : '📣', Z.kind === 'storm' ? 'Nupūsti' : 'Nubaidyti', () => { this.exAct('play', .5); this.hitDanger(); say(B ? 'bark' : 'meow'); });
  for (const m of this.nat.marks || []) if (m.label) offer(D(m.x, m.y) - m.r, .8, .4, m.ic, m.label, () => { this.exAct(m.clip, 1.8); say(B ? 'sniff' : 'purr'); });
  for (const [i, j] of [[.7, 0], [-.7, 0], [0, .7], [0, -.7]]) if (this.terr.wet(Math.floor(fx + i), Math.floor(fy + j))) { offer(.6, 1, 0, '💧', 'Atsigerti', () => { this.exAct('eat', 1.8); this.ring && this.ring(fx + i, fy + j, .5); say('water'); }); break; }
  if (!best) best = { ic: '🐾', label: B ? 'Paloti' : 'Miauktelėti', run: () => { this.exAct('wag', 1.4); say(B ? 'bark' : 'meow'); } };
  e.go = best.run; const k = best.ic + best.label; if (k !== e.lab) { e.lab = k; $('w3-paw').innerHTML = `<b>${best.ic}</b>${best.label}`; }
};
P.exAct = function (clip, left) { this.ex.act = { clip, left, stop: left < 1.2 }; this.ex.still = 0; };
P.exJump = function () { const e = this.ex; if (!e || e.air || e.ride || open()) return; e.air = true; e.vy = JUMP[e.who]; e.h += .02; e.act = null; };
P.exPaw = function () { const e = this.ex; if (e && !e.ride && !open()) { this.exTarget(); e.go(); e.tt = 0; } };

P.exSnap = function () { if (this.ex && !open()) window.SodasGame.ui.snap(); }; // nuotrauka į Mamos namų albumą
P.exUI = function () {
  if ($('walk3d')) return; const w = document.createElement('div'); w.id = 'walk3d';
  w.innerHTML = `<style>#walk3d{display:none;position:fixed;inset:0;z-index:4;touch-action:none;user-select:none;-webkit-user-select:none}body.walk3d #walk3d{display:block;animation:w3in .5s .9s both}body.noanim #walk3d{animation:none!important}@keyframes w3in{from{opacity:0}}body.walk3d :is(#hud,#side,#nav,#cam3d,#p-collect){visibility:hidden!important}
#walk3d button{position:absolute;border-radius:50%;border:3px solid #a3713a;background:linear-gradient(#fffaf0,#f3e3c3);color:#5a3517;font:800 14px/1.05 Baloo,sans-serif;box-shadow:0 4px 10px #0005;padding:4px;touch-action:none}#walk3d button:active{transform:scale(.94)}#walk3d b{display:block;font-size:30px;line-height:1.1}
#w3-joy{position:absolute;left:max(18px,env(safe-area-inset-left));bottom:calc(26px + env(safe-area-inset-bottom));width:146px;height:146px;border-radius:50%;background:#fff6;border:4px solid #fffb;box-shadow:0 3px 14px #0004;touch-action:none}#w3-nub{position:absolute;left:50%;top:50%;width:68px;height:68px;margin:-34px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fffdf6,#e9cf9c);border:3px solid #a3713a}
#w3-paw{right:20px;bottom:calc(30px + env(safe-area-inset-bottom));width:118px;height:118px;background:linear-gradient(#8fd14f,#4f9a2a)!important;color:#fff!important;border-color:#3b7a1f!important;font-size:16px!important;text-shadow:0 1px 2px #0007}#w3-paw b{font-size:42px}#w3-jump{right:146px;bottom:calc(36px + env(safe-area-inset-bottom));width:80px;height:80px}#w3-who{right:20px;top:calc(16px + env(safe-area-inset-top));width:84px;height:84px}#w3-cam{right:26px;top:calc(110px + env(safe-area-inset-top));width:72px;height:72px;font-size:12px!important}#w3-cam b{font-size:24px!important}#w3-back{left:16px;top:calc(16px + env(safe-area-inset-top));width:84px;height:84px}
@media(max-width:380px){#w3-joy{width:128px;height:128px}#w3-paw{width:104px;height:104px;right:12px}#w3-jump{right:122px;width:70px;height:70px}}@media(max-height:500px){#w3-who,#w3-back,#w3-cam{top:10px;width:66px;height:66px;font-size:12px!important}#w3-cam{right:96px}#walk3d :is(#w3-who,#w3-back) b{font-size:24px}#w3-paw{width:96px;height:96px;bottom:18px;font-size:14px!important}#w3-paw b{font-size:34px}#w3-jump{right:126px;width:68px;height:68px;bottom:20px}#w3-joy{width:128px;height:128px;bottom:16px}}</style><div id="w3-joy"><div id="w3-nub"></div></div><button id="w3-back" aria-label="Grįžti į sodo valdymą"><b>⌂</b>Grįžti</button><button id="w3-who" aria-label="Pakeisti gyvūną"></button><button id="w3-cam" aria-label="Nufotografuoti"><b>📷</b>Foto</button><button id="w3-jump"><b>⤴</b>Šokti</button><button id="w3-paw"></button>`;
  document.body.appendChild(w); const joy = $('w3-joy'), nub = $('w3-nub'), tap = (id, f) => $(id).addEventListener('pointerdown', q => { q.preventDefault(); q.stopPropagation(); f(); });
  tap('w3-back', () => this.exEnd()); tap('w3-who', () => this.exStart(this.ex.who === 'bruno' ? 'murze' : 'bruno')); tap('w3-jump', () => this.exJump()); tap('w3-paw', () => this.exPaw()); tap('w3-cam', () => this.exSnap());
  for (const [id, f] of [['w3-back', 'exEnd'], ['w3-jump', 'exJump'], ['w3-paw', 'exPaw'], ['w3-cam', 'exSnap']]) $(id).addEventListener('click', q => { if (!q.detail) this[f](); }); // klaviatūra ir ekrano skaitytuvas
  const mv = q => { const r = joy.getBoundingClientRect(), m = r.width / 2 - 20; let x = q.clientX - r.left - r.width / 2, y = q.clientY - r.top - r.height / 2; const l = Math.hypot(x, y); if (l > m) { x *= m / l; y *= m / l; } nub.style.transform = `translate(${x}px,${y}px)`; if (this.ex) { this.ex.jx = x / m; this.ex.jy = y / m; } }, end = () => { nub.style.transform = ''; if (this.ex) this.ex.jx = this.ex.jy = 0; };
  joy.addEventListener('pointerdown', q => { q.stopPropagation(); joy.setPointerCapture(q.pointerId); mv(q); }); joy.addEventListener('pointermove', q => { if (joy.hasPointerCapture(q.pointerId)) mv(q); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) joy.addEventListener(n, end);
  const Q = new Map(); let pin = 0; // likęs ekranas – kamera: vienas pirštas suka, du artina
  w.addEventListener('pointerdown', q => { if (q.target !== w) return; w.setPointerCapture(q.pointerId); Q.set(q.pointerId, [q.clientX, q.clientY]); pin = 0; });
  w.addEventListener('pointermove', q => { const a = Q.get(q.pointerId), e = this.ex; if (!a || !e) return; const dx = q.clientX - a[0], dy = q.clientY - a[1]; Q.set(q.pointerId, [q.clientX, q.clientY]); if (Q.size === 1) { e.yaw -= dx * .006; e.pitch = Math.max(.08, Math.min(1.25, e.pitch + dy * .005)); e.free = 2.5; } else { const [m, n] = [...Q.values()], d = Math.hypot(m[0] - n[0], m[1] - n[1]); if (pin) e.dist = Math.max(2.4, Math.min(10, e.dist * pin / d)); pin = d; } });
  for (const n of ['pointerup', 'pointercancel']) w.addEventListener(n, q => { Q.delete(q.pointerId); pin = 0; }); w.addEventListener('wheel', q => { if (this.ex) this.ex.dist = Math.max(2.4, Math.min(10, this.ex.dist * Math.pow(1.001, q.deltaY || 0))); }, { passive: true });
  const M = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd' }; for (const [n, v] of [['keydown', 1], ['keyup', 0]]) addEventListener(n, q => { const e = this.ex; if (!e || open() || /INPUT|TEXTAREA/.test(q.target.tagName)) return; if (M[q.code]) { e.key[M[q.code]] = v; q.preventDefault(); } else if (v && !q.repeat) { if (q.code === 'Space') { q.preventDefault(); this.exJump(); } if (q.code === 'KeyE' || q.code === 'Enter') { q.preventDefault(); this.exPaw(); } if (q.code === 'Escape') this.exEnd(); } }); addEventListener('blur', () => { if (this.ex) { this.ex.key = {}; end(); } });
};
