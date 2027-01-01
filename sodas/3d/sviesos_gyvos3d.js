// Gyvos šviesos: sodas pats švyti, kai kas nors nutinka (EV), šviesos kelias nuveda ten, kur reikia, ir šviesų juokeliai (JOKES). Langas „Šviesos“ – v_sviesos.
// Piešinys – tos pačios ikonos iš šrifto (tools/ikonos.py), sudėtos iš lempučių. Viskas – tik vaizdas; judina vaizdo plokštė, todėl telefonas nekaista.
import * as T from 'three';
import { time } from './mat3d.js';
const P = window.SodasWorld.prototype, U = window.SodasUI.prototype, LOW = matchMedia('(pointer:coarse)').matches, R = Math.random, M = 700, OFF = 'sodas_sviesos_off', G = () => window.SodasGame, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const say = (k, ...a) => { const S = window.SodasAudio; if (S) k === 'chime' ? S.chime && S.chime(...a) : S.play(k); }, auto = () => { try { return !localStorage.getItem(OFF); } catch (e) { return true; } }, esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// ---------- Sluoksnis: kelio taškeliai (vienas Points), trys spinduliai ir trys lempučių paveikslai ----------
const PIC = new Map(), pic = e => PIC.get(e) || PIC.set(e, document.fonts.load('100px Baloo', e).catch(() => { }).then(() => { // ikona → tekstūra
  const S = 128, cv = document.createElement('canvas'), q = cv.getContext('2d'); cv.width = cv.height = S; q.font = '100px Baloo'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#ffd45e'; q.fillText(e, S / 2, S / 2); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
})).get(e);
P.glowInit = function () {
  const F = this.glo = { q: 0, B: [], I: [], C: [], J: [], hint: 0, joke: 0, last: 0 }, g = F.g = new T.BufferGeometry(), A = (n, k) => { const a = new T.BufferAttribute(new Float32Array(M * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }; F.a = A('position', 3); F.b = A('b', 3); F.c = A('color', 3); F.t = A('t', 4); for (let i = 0; i < M; i++) F.t.setXYZW(i, -99, 1, 0, 0); // t: gimė, kyla, laikosi, dydis
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, vertexColors: true, uniforms: { wt: time, vh: { value: 800 } },
    vertexShader: `attribute vec3 b; attribute vec4 t; uniform float wt, vh; varying vec3 vC; varying float vA; void main() { float s = wt - t.x, e = t.y + t.z; if (s < 0. || s > e + .9) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vA = 0.; vC = vec3(0.); return; }
 vA = smoothstep(0., t.y, s) * (1. - smoothstep(e, e + .9, s)); vC = color; vec4 q = modelViewMatrix * vec4(mix(position, b, smoothstep(0., t.y, s)), 1.); gl_Position = projectionMatrix * q; gl_PointSize = min(46., t.w * projectionMatrix[1][1] * vh * .5 / -q.z); }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main() { float d = length(gl_PointCoord * 2. - 1.); if (d > 1.) discard; gl_FragColor = vec4(mix(vC, vec3(1.), .8 * (1. - smoothstep(0., .5, d))), vA * (1. - smoothstep(.4, .62, d) + .4 * (1. - d)));
#include <colorspace_fragment>
}` }), o = F.o = new T.Points(g, m), v = new T.Vector2(); o.frustumCulled = false; o.renderOrder = 6; o.raycast = () => { }; o.onBeforeRender = r => { m.uniforms.vh.value = r.getDrawingBufferSize(v).y; }; this.scene.add(o);
  for (let i = 0; i < 3; i++) { const u = { wt: time, m: { value: null }, s: { value: 0 }, a: { value: 0 } }, o = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: u, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D m; uniform float wt, s, a; varying vec2 v; void main() { vec2 p = (v - .5) * 1.5 + .5, g = floor(p * 26.), f = fract(p * 26.) - .5; float r = fract(sin(dot(g, vec2(12.99, 78.23))) * 43758.5), on = smoothstep(r, r + .25, s * 1.3), k = 0.; vec3 c = vec3(0.);
 if (p.x > 0. && p.y > 0. && p.x < 1. && p.y < 1.) { vec4 q = texture2D(m, p); c = q.rgb / max(q.a, .01); c = mix(c, c / max(max(c.r, max(c.g, c.b)), .2), .5); k = q.a * on * (1. - .55 * smoothstep(.34, .52, length(f))) * (.82 + .18 * sin(wt * 5. + r * 40.)); c = mix(c, vec3(1.), .3 * (1. - smoothstep(0., .3, length(f)))); }
 float d = .62 * (1. - smoothstep(.45, 1., length(v * 2. - 1.))) * min(1., s * 3.); gl_FragColor = vec4(mix(vec3(.01, .004, .05), c, k), max(d, k) * a);
#include <colorspace_fragment>
}` })); o.visible = false; o.raycast = () => { }; o.renderOrder = 7; this.scene.add(o); F.I.push({ o, u, t: 9, d: 0 }); }
  const cone = new T.CylinderGeometry(1, .45, 9, 20, 1, true).translate(0, 4.5, 0), ring = new T.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2);
  for (let i = 0; i < 3; i++) { const u = { wt: time, c: { value: new T.Color() }, a: { value: 0 } }, mk = (geo, f) => { const q = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: u, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float wt, a; uniform vec3 c; varying vec2 v; void main() { float k; ${f} gl_FragColor = vec4(mix(c, vec3(1.), .35), k * a);\n#include <colorspace_fragment>\n}` })); q.raycast = () => { }; q.renderOrder = 5; return q; }, o = new T.Group(); o.add(mk(cone, 'k = pow(1. - v.y, 1.6) * .5;'), mk(ring, 'float r = length(v * 2. - 1.), w = fract(wt * .6); k = exp(-abs(r - .5) * 22.) * .9 + exp(-abs(r - w) * 18.) * (1. - w);')); o.visible = false; this.scene.add(o); F.B.push({ o, u, t: 9, d: 0 }); }
};
const dot = (F, i, a, b, c, t) => { F.a.setXYZ(i, ...a); F.b.setXYZ(i, ...b); F.c.setXYZ(i, ...c); F.t.setXYZW(i, ...t); F.up = true; }, next = F => F.q++ % M, rgb = new T.Color();
const gone = w => !w.glo || !w.anim || w.kino || w.vis || w.trip;
P.glow = async function (e, x, y, o = {}) { // ikona iš šviesų virš vietos; o: s – dydis, h – aukštis, hold – kiek laikosi (s)
  const m = await pic(e), F = this.glo; if (gone(this)) return false; const s = o.s || (this.ex ? 1.9 : cl(2.9 / this.cam.z, 1.8, 6.5)), i = F.I.reduce((a, b) => a.d - a.t < b.d - b.t ? a : b), g = this.terr.height(x, y);
  i.t = 0; i.d = (o.hold || 2.4) + 1.4; i.u.m.value = m; i.o.scale.setScalar(s); i.h = g + (o.h || .7) + s * .62; i.o.position.set(x, i.h, y); F.n = (F.n || 0) + 1; for (let j = 0; j < 14; j++) { const a = j * .45; this.spark && this.spark(x, g + .15, y, ['gold', 'pink', 'blue', 'green', 'lila'][j % 5], [Math.cos(a) * .9, .9 + R() * .9, Math.sin(a) * .9], 1.5, .14, 2); } return true;
};
P.lamp = function (x, y, c = '#ffd45e', d = 3) { const F = this.glo; if (gone(this)) return; const b = F.B.reduce((a, b) => a.d - a.t < b.d - b.t ? a : b); b.t = 0; b.d = d; b.u.c.value.set(c); b.o.position.set(x, this.terr.height(x, y) + .06, y); };
P.salute = function (x, y) { // šviesų saliutas: raketa pakyla ir pražysta rutuliu iš žiburių
  const F = this.glo; if (gone(this)) return; const g = this.terr.height(x, y), H = g + 3.2 + R() * 1.4, z = cl(.5 / this.cam.z, .22, .8), C = ['#ffd45e', '#ff6fc0', '#6fd8ff', '#a8ff8a', '#c49aff', '#ff9a5a'], c1 = rgb.set(C[R() * 6 | 0]).toArray(), c2 = rgb.set(C[R() * 6 | 0]).toArray(), T0 = time.value; for (let i = 0; i < 7; i++) dot(F, next(F), [x, g + .2, y], [x, H - i * .16, y], c1, [T0 + i * .03, .7, .02, z * (1 - i * .1)]);
  for (let i = 0; i < 54; i++) { const u = 1 - 2 * (i + .5) / 54, w = Math.sqrt(1 - u * u), a = i * 2.4, r = i % 3 ? 1.9 : 1.1; dot(F, next(F), [x, H, y], [x + w * Math.cos(a) * r, H + u * r, y + w * Math.sin(a) * r], i % 3 ? c1 : c2, [T0 + .72, .55, .5 + R() * .5, z * .8]); } setTimeout(() => { say('chime', 5, 1); this.lamp(x, y, C[R() * 6 | 0], 1.6); }, 720);
};
P.salutes = function (n = 7) { const q = this.ex ? this.ex.p : this.toTile(this.cam.x, this.cam.y); for (let i = 0; i < n; i++) setTimeout(() => { const a = i * 2.4, r = 1 + 2.6 * (i / n); this.salute(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r); }, i * 420); };
P.trail = function (x, y, from, c = '#ffc21f') { // kometa bėga pažeme ir palieka šviesų taką; pabaigoje – spindulys
  const F = this.glo; if (gone(this)) return; const q = this.toTile(this.cam.x, this.cam.y), a = from || (this.ex ? [this.ex.p.x, this.ex.p.y] : [q.x, q.y]), D = Math.hypot(x - a[0], y - a[1]); F.C = [{ a, b: [x, y], t: 0, d: cl(D * .13, .7, 2.2), n: 0, c, D }];
};
P.glowStep = function (dt) {
  if (!this.life || !this.life.g) return; if (!this.glo) this.glowInit(); const F = this.glo, off = gone(this); F.o.visible = !off; for (const i of F.I) { i.t += dt; i.o.visible = !off && i.t < i.d; if (i.o.visible) { i.u.s.value = i.t; i.u.a.value = Math.min(1, (i.d - i.t) * 1.6); i.o.quaternion.copy(this.cm.quaternion); i.o.position.y = i.h + Math.sin(this.t * 2) * .06; } } for (const b of F.B) { b.t += dt; b.o.visible = !off && b.t < b.d; if (b.o.visible) { b.u.a.value = Math.min(1, b.t * 4, (b.d - b.t) * 1.5); const k = cl(.8 / this.cam.z, .7, 2); b.o.scale.set(k, this.ex ? .6 : k, k); } } if (off) { F.C = []; return; }
  for (const c of F.C) { c.t += dt; const e = Math.min(1, c.t / c.d), n = Math.ceil(Math.min(90, c.D * 4 + 8) * e), K = rgb.set(c.c); for (; c.n < n; c.n++) { const u = c.n / Math.min(90, c.D * 4 + 8), nx = -(c.b[1] - c.a[1]) / (c.D || 1), ny = (c.b[0] - c.a[0]) / (c.D || 1), w = Math.sin(u * 9) * Math.sin(u * 3.14) * .7, x = c.a[0] + (c.b[0] - c.a[0]) * u + nx * w, y = c.a[1] + (c.b[1] - c.a[1]) * u + ny * w, h = this.terr.height(x, y) + .18, z = cl(.42 / this.cam.z, .2, .7) * (this.ex ? .6 : 1); dot(F, next(F), [x, h, y], [x, h + .12, y], [K.r, K.g, K.b], [time.value, .2, 2.2, z]); } if (e >= 1) { c.end = 1; this.lamp(c.b[0], c.b[1], c.c, 3.5); say('chime', 4, 1); } } F.C = F.C.filter(c => !c.end);
  F.J = F.J.filter(f => f(dt) !== false); this.idleGlow(); if (F.up) { F.up = false; for (const a of [F.a, F.b, F.c, F.t]) a.needsUpdate = true; }
};
const ls = P.lifeStep; P.lifeStep = function (dt) { ls.call(this, dt); this.glowStep(dt); };

// ---------- Kai kas nors nutinka ----------
const EV = { order: ['🪙', 'turgelis'], claim: ['🎁'], find: ['🔮'], lucky: ['🍀'], myth: ['🌟'], dust: ['✨'], good: ['💛'], rank: ['👑'], star: ['⭐'], upgrade: ['🔨'], gift: ['💕'], pet: ['❤️', '', 25], ringup: ['🌍'], nbfin: ['🎉'], dangerHit: ['💪', '', 12], prankdone: ['😄'], craftStart: ['🧁'], nbmsg: ['💌', 'pastas', 60] }, seen = {}; // ikona, pastatas, kas kiek sekundžių ne dažniau
const ev = U.event; U.event = function (e, ...a) {
  const r = ev.call(this, e, ...a), w = this.g.world, F = w.glo; if (!F || !auto()) return r; const V = EV[e.type], t = w.t;
  if (e.type === 'myth' || e.type === 'rank') w.salutes(5); if (e.type === 'harvest') { F.hv = t - (F.ht || -9) < 1.5 ? F.hv + 1 : 1; F.ht = t; if (F.hv === 8) this.glowAt('🧺', e); return r; } // didelis derlius – pintinė
  if (V && t - (seen[e.type] === undefined ? -99 : seen[e.type]) > (V[2] || 3)) { seen[e.type] = t; this.glowAt(V[0], e, V[1]); } return r;
};
U.glowAt = function (e, o, b) { // vieta: pats įvykis, gyvūnas, pastatas arba ekrano vidurys; palaukia, kol baigsis scena ar langas
  const w = this.g.world, c = this.c, s = c.s.buildings[b || o.id], p = o.who && this.g.pets.list.find(p => p.who === o.who), q = w.toTile(w.cam.x, w.cam.y), [x, y] = o.x != null ? [o.x + .5, o.y + .5] : p ? [p.x, p.y] : s && s.lv ? [s.x + .5, s.y + .5] : [q.x, q.y], h = s && o.x == null && !p ? 2.4 : 0, t0 = w.t;
  const go = () => { if (w.t - t0 > 12) return false; if (!document.querySelector('#modal').classList.contains('hidden')) return; w.glow(e, x, y, { h }); w.lamp(x, y, '#ffe08a', 2.6); return false; }; if (!gone(w)) w.glo.J.push(go); else setTimeout(() => { if (!gone(w)) { w.glow(e, x, y, { h }); w.lamp(x, y); } }, 5000);
};

// ---------- Šviesos kelias ----------
for (const [n, z] of [['focus', 0], ['fitZone', 1]]) { const f = P[n]; P[n] = function (...a) { const r = f.apply(this, a); this.gt = z ? (m => m && [m.x, m.y, 1])(this.zoneCenter(a[0])) : [a[0], a[1], 0]; return r; }; }
const guided = (ui, f) => { // kamera ne šoka, o plaukia paskui šviesą
  const w = ui.g.world, c = { x: w.cam.x, y: w.cam.y, z: w.cam.z }, q = w.toTile(c.x, c.y); w.gt = null; const r = f(), g = w.gt; w.gt = null; if (!g || gone(w) || w.place || w.ex || !auto()) return r;
  if (!g[2]) { const b = { x: w.cam.x, y: w.cam.y, z: w.cam.z }; Object.assign(w.cam, c); w.glide(b, 1.1); } w.trail(g[0], g[1], [q.x, q.y]); return r;
};
const act = U.act; U.act = function (...a) { return guided(this, () => act.apply(this, a)); }; const ss = U.showStep; U.showStep = function (q) { return guided(this, () => ss.call(this, q)); };
P.hintAt = function () { // kas laukia arčiausiai: derlius, statybos
  const q = this.ex ? this.ex.p : this.toTile(this.cam.x, this.cam.y), L = this.c.readyBeds().map(([x, y]) => [x + .5, y + .5]).concat((this.sites || []).filter(o => o.q).map(o => [o.x, o.y])); let b = null, d = 1e9; for (const p of L) { const e = Math.hypot(p[0] - q.x, p[1] - q.y); if (e < d && (e > 2.5 || !this.ex)) { d = e; b = p; } } return d < 26 ? b : null;
};
let touch = performance.now(); for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => { touch = performance.now(); }, true);
P.idleGlow = function () { // mama nieko neliečia: po 9 s šviesa parodo, kas laukia, o kartais – juokelis; ilgiau ramybėje – nieko (telefonas ilsisi)
  const F = this.glo, now = performance.now(), i = now - touch, ui = G().ui; if (i < 9000 || i > 19000 || F.C.length || F.J.length || !auto() || this.tool || this.place || this.painting || ui.cur || document.hidden || !document.querySelector('#modal').classList.contains('hidden') || document.getElementById('njbar')) return;
  if (now - (F.joke || (F.joke = now - 2e5)) > 240000) { F.joke = now; return void this.joke(); } if (now - F.hint > 75000) { const a = ui.svHint(); F.hint = now; if (a && a.x != null && (!this.ex || this.hintAt())) this.trail(a.x + .5, a.y + .5); } // Švieselė pasako, kas dabar verta, ir nuskrenda parodyti
};

// ---------- Juokeliai ----------
const pet = who => G().pets.list.find(p => p.who === who && !p.hidden && !p.ride), seq = (w, L) => { let t = 0, i = 0; w.glo.J.push(dt => { t += dt; while (i < L.length && t >= L[i][0]) L[i++][1](); return i < L.length; }); }, cap = t => G().ui.toast(t, 3600), red = [1, .12, .16];
const spotNear = (w, x, y, r) => { for (let i = 0; i < 30; i++) { const a = R() * 6.28, d = r * (.5 + R() * .5), X = Math.floor(x + Math.cos(a) * d), Y = Math.floor(y + Math.sin(a) * d); if (w.c.walkable(X, Y)) return [X, Y]; } return null; };
const JOKES = {
  lazeris(w, b, m) { // Murzė gaudo raudoną taškelį
    let p = [m.x + .6, m.y], g = null, n = 0, t = 0, e = 0; cap('Murzė pamatė lazerio taškelį! 🔴'); w.glo.J.push(dt => { t += dt; if (!g || Math.hypot(g[0] - p[0], g[1] - p[1]) < .15 && (e += dt) > .5) { e = 0; if (++n > 5) { w.glow('😹', m.x, m.y); cap('Ir vėl pabėgo! Murzė apsimeta, kad jai neįdomu'); return false; } const s = spotNear(w, m.x, m.y, 3.2); g = s ? [s[0] + .5, s[1] + .5] : p; if (s) G().pets.walkTo(m, s[0], s[1], null, 2.2); }
      const k = Math.min(1, dt * 5); p = [p[0] + (g[0] - p[0]) * k, p[1] + (g[1] - p[1]) * k]; const h = w.terr.height(p[0], p[1]) + .12; dot(w.glo, next(w.glo), [p[0], h, p[1]], [p[0], h, p[1]], red, [time.value, .01, .05, cl(.5 / w.cam.z, .3, .9)]); return t < 20; }); },
  ateiviai(w, b) { cap('Oi! Virš Bruno – neatpažintas skraidantis objektas…'); seq(w, [[0, () => w.glow('🛸', b.x, b.y, { h: 1.8, hold: 3.6 })], [.8, () => w.lamp(b.x, b.y, '#7dff9a', 3.4)], [4.6, () => { w.glow('👽', b.x, b.y); cap('Ateiviai norėjo tik paglostyti Bruną 👽'); }]]); },
  sypsena(w, b, m, x, y) { seq(w, [[0, () => w.glow('😄', x, y, { hold: 1.2 })], [2.3, () => w.glow('😉', x, y, { hold: 1.2 })], [4.6, () => { w.glow('😜', x, y); cap('Sodas Tau siunčia šypseną!'); }]]); },
  disko(w, b, m, x, y) { const C = ['#ff5fb8', '#4fd8ff', '#ffd45e', '#7dffb0']; cap('Disko sode! Visi šoka'); seq(w, [[0, () => w.glow('🪩', b.x, b.y, { h: 1.6, hold: 5 })], ...Array.from({ length: 12 }, (_, i) => [.3 + i * .5, () => { const q = i % 3 === 2 ? b : m, a = i * 2.1; w.lamp(q.x + Math.cos(a) * 1.2, q.y + Math.sin(a) * 1.2, C[i % 4], 1.3); say('chime', 2, i % 2 ? 1 : -1); }])]); for (const p of [b, m]) G().pets.set(p, 'play', 6); },
  svajone(w, b, m) { cap('Apie ką svajoja Bruno ir Murzė?'); seq(w, [[0, () => w.glow('🦴', b.x, b.y)], [3, () => w.glow('🐟', m.x, m.y)], [6, () => w.glow('😋', b.x, b.y)]]); },
  vaiduoklis(w, b, m, x, y) { cap('Kas ten šviečia?'); seq(w, [[.6, () => w.glow('👻', x, y)], [3.6, () => { w.glow('😂', x, y); cap('Bū! Tai tik šviesų vaiduokliukas'); }]]); }
}; let last = '';
P.joke = function (id) { const b = pet('bruno'), m = pet('murze'); if (gone(this) || !b || !m) return false; const q = this.toTile(this.cam.x, this.cam.y), near = p => Math.hypot(p.x - q.x, p.y - q.y) < 9 / Math.min(1, this.cam.z), two = near(b) && near(m), K = Object.keys(JOKES).filter(k => k !== last && (two || /sypsena|vaiduoklis/.test(k))); id = JOKES[id] ? id : K[Math.floor(R() * K.length)]; last = id; say('dulkes'); JOKES[id](this, b, m, q.x, q.y); return id; };

// ---------- Langas „Šviesos“ ----------
const row = (e, t, s, b) => `<div class="row"><div class="ico"><span class="emo">${e}</span></div><div class="txt"><b>${t}</b><small>${s}</small></div>${b}</div>`, btn = (a, t, d = '', cls = '') => `<button class="btn small ${cls}" data-act="${a}" ${d}>${t}</button>`;
U.v_sviesos = function () {
  const w = this.g.world, to = (k, t) => btn('sv-kelias', t, `data-to="${k}"`, 'alt'), q = this.c.questOpen().find(e => !e.claimed && e.q && e.q.goal);
  return { title: 'Šviesos', html: row('🪩', 'Didysis šviesų šou', 'Sutemsta, ir visas sodas sušvinta', btn('sviesos', 'Žiūrėti')) + row('🎆', 'Šviesų saliutas', 'Virš sodo pražysta žiburių gėlės', btn('sv-saliutas', 'Paleisti')) + row('💌', 'Parašyk šviesomis', 'Tavo žodis sužibs danguje', btn('sv-zodis', 'Rašyti')) + row('😄', 'Šviesų juokelis', 'Kas bus – staigmena', btn('sv-juokas', 'Prajuokink'))
    + `<h3>Šviesa, parodyk kelią</h3><div class="rchips">${(q ? to('uzduotis', '📜 Užduotis') : '') + to('derlius', '🧺 Derlius') + to('bruno', '🐶 Bruno') + to('murze', '🐱 Murzė') + (w.sites && w.sites.length ? to('statybos', '🏗️ Statybos') : '')}</div>`
    + row('💡', 'Šviesos pačios', 'Švyti, kai kas nors nutinka, rodo kelią ir juokauja', btn('sv-auto', auto() ? 'Įjungta' : 'Išjungta', `aria-pressed="${auto()}"`, auto() ? '' : 'gray')) };
};
const a2 = U.act; U.act = function (a, d, ...r) {
  const w = this.g.world; if (!/^sv-/.test(a)) return a2.call(this, a, d, ...r); if (a === 'sv-auto') { try { auto() ? localStorage.setItem(OFF, '1') : localStorage.removeItem(OFF); } catch (e) { } return this.render(); }
  if (!w.anim) return this.toast('Šviesos rodomos, kai įjungtos animacijos (Daugiau → Animacijos)'); this.close(); if (a === 'sv-saliutas') return w.salutes(9); if (a === 'sv-juokas') return void (w.joke() || this.toast('Bruno ir Murzė dabar užsiėmę – pabandyk po minutėlės'));
  if (a === 'sv-zodis') { this.modal(`<h2>💌 Parašyk šviesomis</h2><p>Vienas ar du trumpi žodžiai</p><p><input id="sv-in" maxlength="14" aria-label="Žodis danguje" placeholder="Pvz.: Myliu" style="width:100%;box-sizing:border-box;font:inherit;font-size:20px;text-align:center;padding:10px;border-radius:14px;border:2px solid #c9a56a;background:#fff;color:#3a2412"></p>`, [['Sužibink!', '', () => { const t = ($in.value || '').trim(); if (t) w.kinoStart('sviesos', { text: t }); }], ['Vėliau', 'gray', null]]); const $in = document.getElementById('sv-in'); return; }
  const k = d.to, p = k === 'bruno' || k === 'murze' ? pet(k) : null; if (k === 'uzduotis') { const q = this.c.questOpen().find(e => !e.claimed && e.q && e.q.goal); return q && this.showStep(q.q); } if (k === 'statybos') return this.act('nj-site', { id: w.sites[0].s.id });
  const h = p ? [p.x, p.y] : k === 'derlius' ? w.hintAt() : null; if (!h) return this.toast(k === 'derlius' ? 'Derlius dar auga 🌱' : 'Dabar ilsisi namelyje'); const q = w.toTile(w.cam.x, w.cam.y), c = { ...w.cam }; w.focus(h[0], h[1], Math.max(w.cam.z, 1.2)); w.gt = null; const b = { x: w.cam.x, y: w.cam.y, z: w.cam.z }; Object.assign(w.cam, { x: c.x, y: c.y, z: c.z }); w.glide(b, 1.1); w.trail(h[0], h[1], [q.x, q.y]);
};
{ const b = document.getElementById('b-show'); if (b) { b.onclick = () => G().ui.open('sviesos'); b.querySelector('small').textContent = 'Šviesos'; b.setAttribute('aria-label', 'Šviesos'); } }
