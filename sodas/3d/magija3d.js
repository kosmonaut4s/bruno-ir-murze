// Pasakiškas sodas: laumelės, sklandančios švieselės, pražystantys gyvūnų pėdsakai ir burtų sūkurys skinant. Tik vaizdas – nieko nesaugoma. Modeliai – tools/magija3d.py.
import * as T from 'three';
import { parts, time } from './mat3d.js';
const P = window.SodasWorld.prototype, LOW = matchMedia('(pointer:coarse)').matches, R = Math.random, N = LOW ? 340 : 600, AIR = LOW ? 46 : 90, STEPS = 28, COL = { gold: '#ffe28a', pink: '#ffa8dc', blue: '#9ad8ff', green: '#c0ff9a', lila: '#d4b0ff' }, CK = Object.keys(COL);
P.fayInit = function () {
  const F = this.fay = { L: [], q: 0, step: 0, old: {} }; for (let i = 0; i < (LOW ? 3 : 4); i++) { const o = this.critter('laumele', .95); F.L.push({ o, u: 1, c: CK[i + 1], ph: i * 2.1, joy: 0, tr: 0 }); }
  // Blizgučiai: vienas Points visiems; kiekvienas skrenda pats (pradžia, greitis, gimimo laikas), judina vaizdo plokštė. Pirmi AIR – švieselės ore aplink kamerą
  const g = F.g = new T.BufferGeometry(), A = (n, k) => { const a = new T.BufferAttribute(new Float32Array((AIR + N) * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }; F.p = A('position', 3); F.v = A('v', 4); F.b = A('b', 3); F.c = A('color', 3);
  const c = new T.Color(); for (let i = 0; i < AIR; i++) { F.p.setXYZ(i, R() * 24, R(), R() * 24); F.v.setXYZW(i, R(), R(), R(), 0); F.b.setXYZ(i, -1, 1, .1 + R() * .1); c.set(COL[CK[i % 5]]); F.c.setXYZ(i, c.r, c.g, c.b); } for (let i = AIR; i < AIR + N; i++) F.b.setXYZ(i, -99, 1, 0);
  const m = F.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true, blending: T.AdditiveBlending, uniforms: { wt: time, o: { value: new T.Vector3() }, vh: { value: 800 } }, // b: gimimo laikas (−1 – oro švieselė), gyvenimo trukmė, dydis
    vertexShader: `attribute vec4 v; attribute vec3 b; uniform float wt, vh; uniform vec3 o; varying vec3 vC; varying float vA; void main() { vec3 p = position; float a;
 if (b.x == -1.) { p.xz = mod(position.xz + vec2(sin(wt * .1 + v.x * 40.) * 1.6 + wt * .16 * (v.y - .3), cos(wt * .13 + v.y * 40.) * 1.6) - o.xz, 24.) - 12.; a = (.3 + .7 * pow(.5 + .5 * sin(wt * (.7 + v.z) + v.x * 60.), 2.)) * smoothstep(12., 8., length(p.xz)) * .8; p.xz += o.xz; p.y = o.y + .35 + position.y * 2.6 + sin(wt * .5 + v.z * 30.) * .3; }
 else { float t = wt - b.x, u = t / b.y; if (u < 0. || u >= 1.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vA = 0.; vC = vec3(0.); return; } float s = v.w * t, c = cos(s), n = sin(s); p.xz += mat2(c, n, -n, c) * v.xz * (1. - exp(-t * 2.2)) ; p.y += v.y * t - .12 * t * t; a = smoothstep(0., .08, u) * (1. - u); }
 vA = a; vC = color; vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = min(64., b.z * projectionMatrix[1][1] * vh * .5 / -q.z); }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = length(p), a = pow(max(0., 1. - d), 2.) * .8 + max(0., 1. - abs(p.x * p.y) * 40.) * pow(max(0., 1. - d), 2.); gl_FragColor = vec4(mix(vC, vec3(1.), a * .5), a * vA); if (gl_FragColor.a < .01) discard;
#include <colorspace_fragment>
}` });
  const o = F.o = new T.Points(g, m), w = new T.Vector2(); o.frustumCulled = false; o.renderOrder = 4; o.name = 'burtai'; o.raycast = () => { }; o.onBeforeRender = r => { m.uniforms.vh.value = r.getDrawingBufferSize(w).y; }; this.scene.add(o);
  // Pražystantys pėdsakai: viena gėlių grupė, kiekviena išauga ir po kelių sekundžių pradingsta
  F.S = []; for (const k of ['geles_violetines', 'geles_rozines', 'geles_baltos']) parts('environment/grass/' + k).then(L => { const M = L.map(([geo, mat]) => { const q = new T.InstancedMesh(geo, mat, STEPS); q.count = 0; q.frustumCulled = false; q.raycast = () => { }; this.scene.add(q); return q; }); F.S.push({ M, L: [] }); }).catch(() => { });
};
P.spark = function (x, h, y, c, v, life = 1.2, size = .1, spin = 0) { // v – [x, aukštyn, z]
  const F = this.fay; if (!F || !this.anim) return; const i = AIR + F.q++ % N, k = spark0.set(COL[c] || c); F.p.setXYZ(i, x, h, y); F.v.setXYZW(i, v[0], v[1], v[2], spin); F.b.setXYZ(i, time.value, life, size); F.c.setXYZ(i, k.r, k.g, k.b); F.up = true;
};
const spark0 = new T.Color();
P.magic = function (x, y, kind) { // burtas virš langelio: skinant – aukštyn kylantis sūkurys, kitur – žiedas iš žiežirbų
  if (!this.fay || this.vis) return; const X = x + .5, Y = y + .5, h = this.terr.height(X, Y), hv = kind === 'harvest', n = hv ? 22 : 12; for (let i = 0; i < n; i++) { const a = i / n * 6.283, r = hv ? .55 : .7; this.spark(X, h + .1 + (hv ? i * .05 : .1), Y, hv ? CK[i % 3] : kind === 'water' ? 'blue' : kind === 'plant' ? 'green' : CK[i % 5], [Math.cos(a) * r, hv ? 1.1 + R() * .5 : .5 + R() * .3, Math.sin(a) * r], hv ? 1.7 : 1.1, .2 + R() * .14, hv ? 3.4 : 1.2); }
};
P.bloomStep = function (x, y) { // po letenėle išdygsta gėlytė
  const F = this.fay; if (!F || !this.anim || !F.S.length || this.terr.kind(Math.floor(x), Math.floor(y)) === 'path' || this.c.isBridge(Math.floor(x), Math.floor(y)) || this.terr.wet(Math.floor(x), Math.floor(y))) return; const s = F.S[F.step++ % F.S.length], a = R() * 6.28; s.L.push([x + Math.cos(a) * .18, y + Math.sin(a) * .18, this.t, a, .34 + R() * .18]); if (s.L.length > STEPS) s.L.shift();
  const h = this.terr.height(x, y); for (let i = 0; i < 2; i++) this.spark(x, h + .05, y, CK[(R() * 5) | 0], [R() * .4 - .2, .5 + R() * .3, R() * .4 - .2], 1, .09);
};
P.bowInit = function () { // vaivorykštė už namų sodo – stovi pasaulyje, todėl matoma ir žiūrint iš viršaus
  const A = this.terr.areas.home; if (!A) return; const b = this.bow = new T.Mesh(new T.RingGeometry(9.5, 12.5, 72, 1, 0, Math.PI), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { o: { value: 0 } },
    vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float o; varying vec2 p; void main() { float r = (length(p) - 9.5) / 3.; vec3 c = clamp(abs(mod((1. - r) * 4.7 + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); gl_FragColor = vec4(mix(c, vec3(1.), .28), o * smoothstep(0., .2, r) * smoothstep(1., .8, r) * smoothstep(0., 3., p.y));
#include <colorspace_fragment>
}` })); b.position.set(A.box[0] + 3, -.5, A.box[1] + 3); b.rotation.y = Math.PI / 4; b.renderOrder = 2; b.raycast = () => { }; this.scene.add(b);
};
const M4 = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), V = new T.Vector3(), SC = new T.Vector3();
P.fayStep = function (dt) {
  if (!this.life.g) return; if (!this.fay) { this.fayInit(); this.bowInit(); } if (this.bow) { this.bow.visible = !this.vis && !this.c.at; this.bow.material.uniforms.o.value = .5 + .1 * Math.sin(this.t * .5); } const F = this.fay, t = this.t, hide = !this.anim || !!this.kino || !!this.vis, c = this.ex ? [this.ex.p.x, this.ex.p.y] : (q => [q.x, q.y])(this.toTile(this.cam.x, this.cam.y)); F.o.visible = this.anim; F.m.uniforms.o.value.set(c[0], this.terr.up(c[0], c[1]), c[1]);
  const near = (x, y) => Math.hypot(x - c[0], y - c[1]) < 9, B = F.B && t < F.bt ? F.B : (F.bt = t + 3, F.B = [...Object.keys(this.c.s.beds).map(k => [...k.split(',').map(Number), this.c.s.beds[k]]).filter(b => b[2].plant && near(b[0], b[1])).map(b => [b[0] + .5, b[1] + .5, this.c.progress(b[2]) >= 1 ? 1 : 0]), ...(this.nat.blooms || []).filter(b => near(b[0], b[2])).slice(0, 20).map(b => [b[0], b[2], 0])]);
  for (const f of F.L) { // laumelės skraido nuo prinokusių augalų prie žiedų; palietus – apsisuka ir pabarsto burtų dulkių
    f.o.visible = !hide && B.length > 0; if (!f.o.visible) { f.u = 1; f.a = null; continue; }
    if (!f.a || f.u >= 1 && !(t < f.wait)) { const r = B.filter(b => b[2]), L = r.length && R() < .7 ? r : B, b = L[Math.floor(R() * L.length)]; f.a = f.a ? [f.x, f.h, f.y] : [b[0] + 3, this.terr.height(b[0], b[1]) + 3, b[1] - 3]; f.b = [b[0] + (R() - .5) * .9, this.terr.height(b[0], b[1]) + 1.15 + R() * .7, b[1] + .35]; f.u = 0; f.dur = Math.max(1.6, Math.hypot(f.b[0] - f.a[0], f.b[2] - f.a[2]) * .62); f.wait = 0; }
    f.u = Math.min(1, f.u + dt / f.dur); if (f.u >= 1 && !f.wait) { f.wait = t + 2.5 + R() * 4; this.magicAt(f); } const e = f.u * f.u * (3 - 2 * f.u), q = (1 - f.u) * f.u * 4, x = f.a[0] + (f.b[0] - f.a[0]) * e + Math.sin(f.u * 6.3 + f.ph) * .5 * q, y = f.a[2] + (f.b[2] - f.a[2]) * e + Math.cos(f.u * 5 + f.ph) * .4 * q, h = f.a[1] + (f.b[1] - f.a[1]) * e + q * .5 + Math.sin(t * 2.3 + f.ph) * .07;
    const mv = f.u < 1, yaw = mv ? Math.atan2(x - (f.x == null ? x : f.x), y - (f.y == null ? y : f.y)) : Math.atan2(this.cm.position.x - x, this.cm.position.z - y); f.x = x; f.y = y; f.h = h; f.yaw = f.yaw == null ? yaw : f.yaw + Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)) * Math.min(1, dt * 5); f.joy = Math.max(0, f.joy - dt); f.o.position.set(x, h + Math.sin(Math.min(1, f.joy) * Math.PI) * .25, y); f.o.rotation.set(mv ? .35 * Math.min(1, q * 2) : 0, f.yaw + f.joy * f.joy * 6, 0);
    f.o.scale.setScalar(.95 * Math.max(1, Math.min(2.1, 1.35 / (this.ex ? 9 : this.cam.z)))); // iš toli – didesnės, kad mama jas matytų
    const w = f.o.userData.w; if (w && w[0] && w[1]) { const s = Math.sin(t * 26 + f.ph) * .55; w[0].rotation.y = s; w[1].rotation.y = -s; } if ((f.tr -= dt) < 0) { f.tr = mv ? .07 : .22; this.spark(x + R() * .16 - .08, h + .05, y + R() * .16 - .08, R() < .5 ? 'gold' : f.c, [R() * .2 - .1, -.18, R() * .2 - .1], 1.3, .07 + R() * .06); }
  }
  if (this.pets && !this.ex) for (const p of this.pets.list) { const o = F.old[p.who] || (F.old[p.who] = [p.x, p.y]); if (!p.hidden && Math.hypot(p.x - o[0], p.y - o[1]) > .9) { F.old[p.who] = [p.x, p.y]; if (near(p.x, p.y) && p.state === 'walk') this.bloomStep(p.x, p.y); } } // ir patys vaikščiodami palieka gėlių taką
  for (const s of F.S) { while (s.L.length && t - s.L[0][2] > 7) s.L.shift(); s.L.forEach(([x, y, b, a, k], i) => { const u = t - b, z = u < .5 ? 1 - Math.exp(-u * 9) * Math.cos(u * 14) : u > 6 ? Math.max(.001, 7 - u) : 1; M4.compose(V.set(x, this.terr.height(x, y) - .03, y), Q.setFromAxisAngle(UP, a), SC.setScalar(Math.max(.001, k * z))); for (const m of s.M) m.setMatrixAt(i, M4); }); for (const m of s.M) { m.count = s.L.length; if (m.count) m.instanceMatrix.needsUpdate = true; } }
  if (F.up) { F.up = false; for (const a of [F.p, F.v, F.b, F.c]) a.needsUpdate = true; }
};
P.magicAt = function (f) { for (let i = 0; i < 7; i++) this.spark(f.b[0] + R() * .5 - .25, f.b[1] - .25, f.b[2] + R() * .5 - .25, i % 2 ? 'gold' : f.c, [R() * .3 - .15, -.25, R() * .3 - .15], 1.5, .1); }; // pabarsto augalą dulkėmis
const ls = P.lifeStep; P.lifeStep = function (dt) { ls.call(this, dt); this.fayStep(dt); };
const tp = P.tap; P.tap = function (sx, sy) {
  const F = this.fay; if (F && !this.ex && !this.tool && !this.place) for (const f of F.L) { if (!f.o.visible || f.h == null) continue; const q = this.project(f.x, f.h + .2, f.y); if (q.on && Math.hypot(q.x - sx, q.y - sy) < 30) { f.joy = 1.4; f.wait = Math.max(f.wait || 0, this.t + 2); const A = window.SodasAudio; if (A) { A.play('dulkes'); A.chime && A.chime(5, 1); } for (let i = 0; i < 18; i++) { const a = i * .7; this.spark(f.x, f.h + .2, f.y, CK[i % 5], [Math.cos(a) * .9, .5 + R() * .7, Math.sin(a) * .9], 1.5, .12, 2); } return; } }
  return tp.call(this, sx, sy);
};
const U = window.SodasUI.prototype, ev = U.event; U.event = function (e) { ev.call(this, e); const w = this.g.world; if (w.magic && e.x != null && /^(harvest|plant|water|fence|fert)$/.test(e.type)) w.magic(e.x, e.y, e.type); };
