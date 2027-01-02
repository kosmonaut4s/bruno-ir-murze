// Dangaus banginis su mažyliu praplaukia virš sodo ir pabarsto žvaigždžių dulkių; burtų banga – vaivorykštinis ratas, nubėgantis per žolę; žvaigždutės iš po piršto. Tik vaizdas – nieko nesaugoma. Modelis – tools/banginis3d.py.
import * as T from 'three';
import { wave } from './mat3d.js';
const P = window.SodasWorld.prototype, R = Math.random, CK = ['gold', 'pink', 'blue', 'green', 'lila'], V = new T.Vector3(), X = new T.Vector3(), Z = new T.Vector3(), play = n => window.SodasAudio && window.SodasAudio.play(n);
P.waveGo = function (x, y) { if (this.anim && !this.vis) this.wv = { x, y, t: 0 }; };
P.waveStep = function (dt) {
  const w = this.wv, g = this.glz; if (g) g.up += ((w ? 1 : 0) - g.up) * Math.min(1, dt * 2); if (!w) return; w.t += dt; const r = w.t * 6.5; if (w.t > 4.5) { this.wv = null; wave.value.w = 0; return; } wave.value.set(w.x, w.y, r, Math.min(1, w.t * 3) * Math.min(1, (4.5 - w.t) * .7));
  for (let i = 0; i < 3; i++) { const a = R() * 6.283, x = w.x + Math.cos(a) * r, y = w.y + Math.sin(a) * r, k = this.terr.kind(Math.floor(x), Math.floor(y)); if (k && r < 16) this.spark(x, this.terr.height(x, y) + .1, y, CK[i + (R() * 3 | 0)], [0, .9 + R() * .8, 0], 1.5, .16 + R() * .12); }
};
P.whaleGo = function () {
  const W = this.whale || (this.whale = { L: [0, 1].map(i => ({ o: this.critter('banginis'), s: i ? .42 : 1, d: i ? 1.15 : 0 })) }), c = this.cm, ex = this.ex, t = ex ? { x: ex.p.x, y: ex.p.y } : this.toTile(this.cam.x, this.cam.y), h = ex ? ex.h : this.lh || 0, D = ex ? 34 : V.set(t.x, h, t.y).distanceTo(c.position), dir = R() < .5 ? 1 : -1;
  c.matrixWorld.extractBasis(X, V, Z); X.setY(0).normalize(); Z.setY(0).normalize().negate(); const half = D * Math.tan(c.fov * Math.PI / 360) * Math.max(.55, c.aspect) + D * .16, f = ex ? D * .75 : 0;
  Object.assign(W, { u: 0, T: 17, z: Math.max(1.2, Math.min(9, D * .125)), a: new T.Vector3(t.x, h + (ex ? 9 : D * .1), t.y).addScaledVector(Z, f).addScaledVector(X, -half * dir), v: X.clone().multiplyScalar(2 * half * dir), side: Z.clone(), joy: 0, tr: 0, wave: 0, g: [t.x, t.y] });
};
P.whaleStep = function (dt) {
  const W = this.whale, busy = this.kino || this.vis || this.rv || this.fin || this.place || this.tool || this.photo; if (this.whaleT == null) this.whaleT = this.t + 22;
  if (!W || W.u == null) { if (this.t > this.whaleT && !busy && !this.c.at && this.fay && this.life.g) { this.whaleT = this.t + 150 + R() * 90; this.whaleGo(); } return; }
  if (this.kino || this.vis) { W.u = null; for (const q of W.L) q.o.visible = false; return; }
  W.u += dt / W.T; W.joy = Math.max(0, W.joy - dt); if (W.u > 1.25) { W.u = null; for (const q of W.L) q.o.visible = false; return; }
  for (const q of W.L) { // mažylis plaukia iš paskos
    const u = W.u - (q.d ? .13 : 0), z = W.z * q.s, t = this.t * (q.d ? 1.7 : 1), o = q.o, at = (k, v) => v.copy(W.a).addScaledVector(W.v, k).addScaledVector(W.side, Math.sin(k * 5 + q.d) * W.z * .35), b = at(u + .02, X), p = at(u, V); p.y += Math.sin(t * .9 + q.d) * z * .12 - (q.d ? W.z * .28 : 0) + Math.sin(Math.min(1, W.joy / 1.6) * Math.PI) * z * .5; o.visible = true; o.position.copy(p); o.scale.setScalar(z);
    o.rotation.set(-Math.cos(t * .9 + q.d) * .1, Math.atan2(b.x - p.x, b.z - p.z), Math.sin(t * .6) * .07 + (W.joy ? Math.sin(W.joy * 3.9) * .25 : 0), 'YXZ'); const w = o.userData.w, a = Math.sin(t * 1.5) * .38; if (w && w[0] && w[1]) { w[0].rotation.z = a; w[1].rotation.z = -a; } if (o.userData.t) o.userData.t.rotation.x = Math.sin(t * 1.8) * .34; if (!q.d) W.p = p.clone();
  }
  if ((W.tr -= dt) < 0) { W.tr = .05; for (const q of W.L) { const o = q.o.position, z = W.z * q.s; this.spark(o.x + (R() - .5) * z * .6, o.y - z * .1, o.z + (R() - .5) * z * .6, CK[R() * 5 | 0], [(R() - .5) * .3, -.35 - R() * .4, (R() - .5) * .3], 3, .05 * z + R() * .05 * z, .4); } }
  if (!W.wave && W.u > .5) { W.wave = 1; this.waveGo(...W.g); }
};
const ls = P.lifeStep; P.lifeStep = function (dt) { ls.call(this, dt); if (!this.fay) return; this.whaleStep(dt); this.waveStep(dt); };
const tp = P.tap; P.tap = function (sx, sy) {
  const W = this.whale; if (W && W.u != null && W.p && !this.tool && !this.place) { const q = this.project(W.p.x, W.p.y, W.p.z), r = W.z * this.H / (2 * Math.tan(this.cm.fov * Math.PI / 360) * this.cm.position.distanceTo(W.p)) * .38; if (q.on && Math.hypot(q.x - sx, q.y - sy) < Math.max(34, r)) { W.joy = 1.6; play('dulkes'); const A = window.SodasAudio; A && A.chime && A.chime(6, 1); for (let i = 0; i < 46; i++) { const a = i * 2.4, v = .3 + R() * .9; this.spark(W.p.x, W.p.y + W.z * .2, W.p.z, CK[i % 5], [Math.cos(a) * v * W.z * .3, W.z * (.35 + R() * .35), Math.sin(a) * v * W.z * .3], 2.2, W.z * .07, 1); } this.waveGo(...W.g); return; } }
  return tp.call(this, sx, sy);
};
const bi = P.bindInput; P.bindInput = function () { // žvaigždučių takas iš po piršto
  bi.call(this); let last = 0; this.cv.addEventListener('pointermove', e => { const t = performance.now(); if (!this.pointers.size || t - last < 45 || !this.fay || this.ex || this.kino || this.pointers.size > 1) return; last = t; const r = this.cv.getBoundingClientRect(), q = this.toTile(...(p => [p.x, p.y])(this.plane(e.clientX - r.left, e.clientY - r.top, (this.lh || 0) + .4))), z = Math.min(3, 1 / this.cam.z); for (let i = 0; i < 2; i++) this.spark(q.x + (R() - .5) * .3 * z, (this.lh || 0) + .4, q.y + (R() - .5) * .3 * z, CK[R() * 5 | 0], [(R() - .5) * .5 * z, .25 * z, (R() - .5) * .5 * z], .9, (.09 + R() * .09) * z, 2); }, { passive: true });
};
const U = window.SodasUI.prototype, ev = U.event; U.event = function (e) { ev.call(this, e); const w = this.g.world; if (w.waveGo && /^(level|myth|zone|island)$/.test(e.type)) { const q = w.toTile(w.cam.x, w.cam.y); w.waveGo(q.x, q.y); } };
