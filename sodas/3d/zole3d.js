// Auganti žolė 3D sode: aukštis – iš core lygio (src/zole.js), nupjauta guli pradalgėmis, pjaunant važiuoja šienapjovė (turint arklidę – su žirgu). Modeliai – tools/ukis3d.py.
import * as T from 'three';
import { glb, skinLook } from './mat3d.js';
import { SKIN as TEMA } from './temos3d.js';
const P = window.SodasWorld.prototype, LOW = matchMedia('(pointer:coarse)').matches, G = 'grass/', R = (x, y, k = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const open = w => !w.vis && !w.c.at && !!w.c.grassMap;
P.meadow = async function (id) { // vienos salos žolė; kviečiama tik pasikeitus lygiams
  const A = this.terr.areas[id], c = this.c, M = this.zl, m = A && c.grassMap(A.cells), sig = m && m.join(''); if (!m || M.sig[id] === sig) return; const old = M.sig[id]; M.sig[id] = sig; const run = M.run[id] = (M.run[id] || 0) + 1, L = {}, H = (x, y) => this.terr.height(x, y), add = (k, ...a) => (L[G + k] = L[G + k] || []).push(a);
  A.cells.forEach(([x, y], i) => { const l = m[i]; if (l < 1) return; if (l > 4) return add(l === 5 ? 'pradalge' : 'sienas', x + .5, H(x + .5, y + .5) - .01, y + .5, Math.PI / 2 * (R(x, y, 3) > .5) + (R(x, y, 4) - .5) * .3, 1);
    for (let q = 0, n = l === 1 ? 1 + !LOW : LOW ? 2 : 3; q < n; q++) { const px = x + .14 + R(x, y, 20 + q) * .72, py = y + .14 + R(y, x, 30 + q) * .72, s = .85 + R(x, y, 50 + q) * .3, k = l === 4 && q < (LOW ? 1 : 2) ? 'zole_brandi' : l > 2 ? 'zole_auksta' : 'zole'; add(k, px, H(px, py) - .015, py, R(x, y, 60 + q) * 6.3, l === 1 ? s * .7 : l === 2 ? [s * 1.5, s * 1.35, s * 1.5] : l === 3 ? [s * 1.35, s * 1.3, s * 1.35] : k === 'zole_brandi' ? [s * 1.45, s * 1.4, s * 1.45] : [s * 1.4, s * 1.45, s * 1.4]); } });
  const s = c.skinAt && c.skinAt(id), v = TEMA[s], N = await this.nat.put(L, false, v ? skinLook('isl', s, v) : null).catch(e => { console.warn('žolė', id, e); M.sig[id] = old; return null; }); if (!N || M.run[id] !== run) return N && N.forEach(o => o.dispose());
  for (const o of M.g.children.filter(o => o.userData.isl === id)) { M.g.remove(o); o.dispose(); } for (const o of N) { o.userData.isl = id; o.userData.lod = 1; o.raycast = () => { }; M.g.add(o); }
};
P.mowed = function (L) { // core jau nupjovė: žolė krinta, šienapjovė atvažiuoja
  const M = this.zl; if (!M || !open(this)) return; const c = this.c, n = Math.max(1, Math.round(26 / L.length)); let x = 0, y = 0;
  for (const [i, j, l] of L) { x += i + .5; y += j + .5; M.now.add(c.area(i, j)); const h = this.terr.height(i + .5, j + .5); if (this.spark) for (let q = 0; q < n; q++) this.spark(i + Math.random(), h + .12, j + Math.random(), l > 3 ? 'gold' : 'green', [Math.random() * .8 - .4, .6 + Math.random() * .5, Math.random() * .8 - .4], .9, .1, 1.5); }
  const w = this.mower(); w.to = [x / L.length, y / L.length]; if (w.hide) { w.hide = false; w.p = [w.to[0] - .5, w.to[1] - .2]; w.k = 0; } w.left = 2.2;
};
P.mower = function () {
  const M = this.zl; if (M.w) return M.w; const o = new T.Group(), w = M.w = { o, hide: true, k: 0, ang: 0, p: [0, 0] }; o.visible = false; this.scene.add(o); glb('environment/grass/pjove').then(m => { w.m = m.clone(); w.m.scale.setScalar(1.15); o.add(w.m); this.shade = true; }); return w;
};
P.meadowStep = function (dt) {
  if (!this.nat || !this.terr.areas) return; let M = this.zl; if (!M) { M = this.zl = { g: new T.Group(), sig: {}, run: {}, now: new Set(), q: 0, t: 0 }; M.g.name = 'zole'; M.g.updateMatrixWorld = () => { }; this.scene.add(M.g); }
  const on = M.g.visible = open(this); if (!on) { if (M.w) M.w.o.visible = false; return; } this.nat.cull.call(M, this.cm.position);
  if (M.now.size) { for (const id of M.now) this.meadow(id); M.now.clear(); } else if ((M.t -= dt) < 0) { M.t = .7; const L = Object.keys(this.terr.areas); this.meadow(L[M.q++ % L.length]); }
  const w = M.w; if (!w || w.hide) return; const horse = this.c.lv('arklide') > 0; if (horse && !w.h) { w.h = new T.Group(); w.h.position.z = .62; w.o.add(w.h); glb('animals/horses/horse').then(m => { const q = m.clone(); w.h.add(q); w.g = this.gait(q, 'horse'); this.shade = true; }); }
  const dx = w.to[0] - w.p[0], dy = w.to[1] - w.p[1], d = Math.hypot(dx, dy), v = Math.min(d, Math.max(2.4, d * 5) * dt), go = d > .04; if (go) { w.p[0] += dx / d * v; w.p[1] += dy / d * v; const a = Math.atan2(dx, dy) - w.ang; w.ang += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 9); } else w.left -= dt;
  w.k = Math.max(0, Math.min(1, w.k + dt * (w.left > 0 ? 5 : -4))); if (!w.k && w.left <= 0) { w.hide = true; w.o.visible = false; this.shade = true; return; }
  w.o.visible = true; w.o.scale.setScalar(Math.max(.01, w.k)); w.o.position.set(w.p[0], this.terr.height(...w.p) + (go ? Math.abs(Math.sin(this.t * 22)) * .012 : 0), w.p[1]); w.o.rotation.y = w.ang; if (w.g) { w.g.x = this.t * 11; w.g.y += ((go ? 1 : 0) - w.g.y) * Math.min(1, dt * 8); } this.shade = true;
};
const fs = P.farmStep; P.farmStep = function (dt) { fs.call(this, dt); this.meadowStep(dt); };
const sy = P.sync; P.sync = function (...a) { const r = sy.apply(this, a); if (this.zl && open(this)) { const n = this.ns; if (n !== this.zl.ns) { this.zl.ns = n; for (const id in this.terr.areas) this.zl.now.add(id); } } return r; }; // iškasta, pastatyta ar atverta – žolė persitvarko iškart
