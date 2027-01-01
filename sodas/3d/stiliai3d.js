// Sodo stiliai (core.look): paletės salai, pastatams, dekoracijoms ir vandeniui, dangus, lemputės ir papuošimai ant stogų, gerumo žvaigždės. Tik vaizdas – kas atrakinta, sprendžia src/draugai.js.
// Augalai ir gyvūnai nekeičiami: mama visada atpažįsta, kas auga. Visi stiliai šviesūs.
import * as T from 'three';
import { looks, glb } from './mat3d.js';
import { SKIN } from './temos3d.js';
const P = window.SodasWorld.prototype, PI = Math.PI, col = c => new T.Color(c), v3 = c => { const q = new T.Color(c); q.convertLinearToSRGB(); return new T.Vector3(q.r, q.g, q.b).multiply(new T.Vector3(q.r, q.g, q.b)); }; // vandens šešėliuoklė spalvas laiko kvadratu (kaip c1, c2)
// p: šviesu, stogai, mediena, geltona, žalia, mėlyna, švytėjimas; g – žemė (šviesu, –, dirva, –, žolė, –); w: seklu, gilu; sky; f: švytėjimas, raštas
export const LOOK = {
  r50: { p: ['#fff1d8', '#f2665f', '#d08a5e', '#ffd15c', '#6cc79b', '#6fd0cb', '#ffb3c0'], g: ['#fff0d6', '#f2665f', '#b98a5c', '#f7d98c', '#86cf8f', '#7fd8d0'], w: ['#8fe6de', '#2fa3ab'], sky: ['#6fd0cf', '#bdebe2', '#fff1dc'], f: [0, 1] },
  r90: { p: ['#fdf0ff', '#ff4a9c', '#8c60ef', '#ffe046', '#2fcf78', '#22b4f2', '#ff8af0'], g: ['#fbeaff', '#ff4a9c', '#7a4a78', '#ffe27a', '#5fd66a', '#46c4f5'], w: ['#6fe3ff', '#2b7cf0'], sky: ['#5c8ff6', '#a8bbff', '#ffdcf3'], f: [.12, 2] },
  saldu: { p: ['#fff4fa', '#ff74ab', '#c58560', '#ffe08a', '#9fe3b2', '#b79ef5', '#ffd0ea'], g: ['#fff2f8', '#ff74ab', '#8f5238', '#ffe9a8', '#a9e6a4', '#c3b0f7'], w: ['#ffd0e2', '#f183b0'], sky: ['#ff9fcb', '#ffd3e6', '#fff6e6'], f: [.22, 0] },
  cyber: { p: ['#e9f5ff', '#b454ff', '#6b86d8', '#58f2e2', '#35d3b8', '#3a9fff', '#3ff5ff'], g: ['#dcefff', '#b454ff', '#4d4a86', '#8df2ea', '#5fd9b4', '#6fb6ff'], w: ['#7ffbe9', '#1c98e6'], sky: ['#6579f2', '#a6b7ff', '#e8f4ff'], f: [.75, 3], sp: .6 },
  jap: { leaf: '#ffa3c7', p: ['#fbf2e4', '#d8412f', '#74442f', '#e6c060', '#9dbd62', '#f3a0bd', '#ffd9e6'], g: ['#f3e7d0', '#d8412f', '#6b4530', '#e9dcb4', '#a5c56c', '#f3b6cb'], w: ['#a9dccf', '#3f8f92'], sky: ['#f4a9bf', '#fbd6dc', '#fff4e2'], f: [0, 0] },
  space: { p: ['#ece8ff', '#7a58ff', '#7a7cc4', '#ffd35e', '#86a8ee', '#4fc4ff', '#c9a8ff'], g: ['#e6e0ff', '#7a58ff', '#5a4a86', '#d9ccff', '#b9a6f4', '#8fc6ff'], w: ['#b9a4ff', '#4a55e2'], sky: ['#5d50d4', '#a08ff2', '#f6dcff'], f: [.5, 3], sp: 1.4 }
};
const AMT = [0, .62, .86, 1], W0 = [new T.Vector3(.38, .80, .84), new T.Vector3(.10, .50, .72)];
const ramp = { isl: 0, bld: 0, dec: 0, wat: 0 }; // kiek jau perėjo (0–1)
P.lookStep = function (dt) {
  const c = this.c, k = this.anim ? Math.min(1, dt * 1.6) : 1, S = this.lookS || (this.lookS = {});
  for (const part of ['isl', 'bld', 'dec', 'wat']) {
    const L = c.look && c.look(part), id = L ? L.id : '', to = L ? AMT[L.l] : 0; if (S[part] !== id + to) { const same = (S[part] || '').startsWith(id) && id; S[part] = id + to; if (id && !same) ramp[part] = Math.min(ramp[part], .15); if (id) this.paint3(part, LOOK[id], L.l); if (part === 'isl') { this.ns = null; this.dirty = true; this.skyW = null; for (const b in this.bridges) this.bridgeDrop(b); this.isle3(to === 1 ? id : ''); } }
    ramp[part] += (to - ramp[part]) * k; if (Math.abs(to - ramp[part]) < .004) ramp[part] = to;
    if (part === 'wat') { const u = this.terr.waterMat.uniforms, t = this.wT || W0; u.c1.value.copy(W0[0]).lerp(t[0], ramp.wat); u.c2.value.copy(W0[1]).lerp(t[1], ramp.wat); u.sp.value = this.anim ? (this.wSp || 0) * ramp.wat : 0; } else { looks[part].tk.value = ramp[part]; if (part === 'isl') looks.gnd.tk.value = ramp.isl * .6; // žemei tema švelnesnė – kad matytųsi tikra žolė ir takai
       }
  }
  this.dressStep(dt);
};
P.isle3 = function (id) { // 3 lygis: didelė skraidanti stiliaus salelė už sodo (kavinė, magnetofonas, tortas, miestas, pagoda, raketa)
  if (this.i3) { this.scene.remove(this.i3); this.nat.far = this.nat.far.filter(o => o !== this.i3); this.i3 = null; } this.i3id = id; if (!id) return;
  glb('environment/stiliai/' + id + '/salele').then(o => { if (this.i3id !== id || this.i3) return; const m = this.i3 = o.clone(); m.traverse(q => { q.castShadow = q.receiveShadow = false; }); m.position.set(-7.5, 1.4, -7.5); m.scale.setScalar(1.75); m.rotation.y = PI / 4; m.userData = { y: 1.4 }; this.scene.add(m); this.nat.far.push(m); }).catch(e => console.warn('salelė:', e.message || e));
};
P.paint3 = function (part, L, l) {
  if (part === 'wat') { this.wT = L.w.map(v3); this.wSp = l > 1 ? (L.sp || .35) * (l - 1) * .7 : 0; return; }
  const put = (u, a) => { a.forEach((q, i) => u.tp.value[i].copy(col(q))); u.tf.value.set(L.f[0] * (l - 1) / 2, l > 1 ? L.f[1] : 0); }; put(looks[part], part === 'isl' && L.leaf ? L.p.map((q, i) => i === 1 ? L.leaf : q) : L.p); /* sakuros – rožinės, ne stogų raudonumo */ if (part === 'isl') put(looks.gnd, L.g);
};
for (const id in LOOK) Object.assign(SKIN[id], { p: LOOK[id].p, f: LOOK[id].f, sky: LOOK[id].sky }); // salų išvaizdoms – tos pačios paletės
P.lookSky = id => (LOOK[id] || SKIN[id]).sky; // stiliaus dangus (dangus3d.js)

// ---------- Lemputės aplink pastatą (2 lygis), papuošimas virš stogo (3 lygis), auksinės gerumo žvaigždės ----------
const star = (n, r, q, d) => { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / n * PI + PI / 2, e = i % 2 ? q : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * e, Math.sin(a) * e); } s.closePath(); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2 }).center(); };
const join = L => { const p = [], n = []; for (const g of L) { const q = g.index ? g.toNonIndexed() : g; p.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); } const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(p, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return r; };
const TOP = { r50: () => star(5, .17, .075, .06), r90: () => join([new T.OctahedronGeometry(.16), new T.TorusGeometry(.2, .018, 6, 18).rotateX(1.2)]), saldu: () => join([new T.SphereGeometry(.14, 14, 10).translate(0, .1, 0), new T.CylinderGeometry(.018, .018, .24, 7).translate(0, -.12, 0)]), cyber: () => join([new T.TorusGeometry(.17, .022, 6, 24), new T.TorusGeometry(.17, .022, 6, 24).rotateY(PI / 2), new T.OctahedronGeometry(.07)]),
  jap: () => join([0, 1, 2, 3, 4].map(i => new T.SphereGeometry(.075, 10, 8).scale(1, 1, .4).translate(Math.sin(i * PI * .4) * .1, Math.cos(i * PI * .4) * .1, 0)).concat(new T.SphereGeometry(.045, 8, 6))), space: () => join([new T.SphereGeometry(.13, 16, 12), new T.TorusGeometry(.21, .022, 6, 28).rotateX(1.25)]) };
const GEO = {}, geoOf = id => GEO[id] || (GEO[id] = TOP[id]()), BULB = new T.IcosahedronGeometry(.032, 1), GOLD = star(5, .085, .04, .03), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), ONE = new T.Vector3(1, 1, 1);
P.dressStep = function (dt) {
  const c = this.c, s = c.s, L = c.look && c.look('bld'), sig = JSON.stringify([L, s.nb && s.nb.stars, [...this.obj].filter(o => o[0].startsWith('b:')).map(o => [o[0], o[1].userData.sig, o[1].children.length])]);
  if (this.dressSig !== sig) {
    this.dressSig = sig; for (const m of this.dressM || []) { this.scene.remove(m); m.dispose(); } this.dressM = []; const bulbs = [], tops = [], golds = [], C = L ? [1, 3, 5].map(i => col(LOOK[L.id].p[i]).lerp(col('#ffffff'), .25)) : [];
    for (const [key, o] of this.obj) { if (!key.startsWith('b:') || !o.children.length) continue; const id = key.slice(2), lv = c.lv(id); if (!lv) continue; const n = c.star ? c.star(id) : 0; if (!n && !(L && L.l > 1)) continue;
      o.updateMatrixWorld(true); const b = new T.Box3().setFromObject(o), x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2, w = (b.max.x - b.min.x) / 2, d = (b.max.z - b.min.z) / 2, h0 = o.position.y;
      if (L && L.l > 1) { const N = 18, h = h0 + (b.max.y - h0) * .16; for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, q = .97; bulbs.push([x + Math.sin(a) * w * q, h + Math.abs(Math.sin(a * 3)) * .1, z + Math.cos(a) * d * q, i]); } }
      if (L && L.l > 2) tops.push([x, b.max.y + .24, z, tops.length]); for (let i = 0; i < n; i++) golds.push([x + (i - (n - 1) / 2) * .22, b.max.y + (L && L.l > 2 ? .56 : .2), z, i]); }
    const mk = (geo, mat, A) => { if (!A.length) return; const m = new T.InstancedMesh(geo, mat, A.length); m.frustumCulled = false; m.userData.A = A; A.forEach((q, i) => m.setMatrixAt(i, M.makeTranslation(q[0], q[1], q[2]))); this.scene.add(m); this.dressM.push(m); return m; };
    const bm = mk(BULB, new T.MeshBasicMaterial(), bulbs); if (bm) bulbs.forEach((q, i) => bm.setColorAt(i, C[q[3] % 3]));
    if (tops.length) { const m = mk(geoOf(L.id), new T.MeshLambertMaterial({ color: LOOK[L.id].p[L.id === 'cyber' ? 6 : 1], emissive: LOOK[L.id].p[L.id === 'cyber' ? 6 : 1], emissiveIntensity: .35 }), tops); m.userData.spin = 1; }
    const g = mk(GOLD, new T.MeshLambertMaterial({ color: '#ffcf3a', emissive: '#ffb400', emissiveIntensity: .4 }), golds); if (g) g.userData.spin = 2; this.dressT = 1;
  }
  if (!this.anim && !this.dressT) return; this.dressT = 0; for (const m of this.dressM) { const k = m.userData.spin; if (!k) continue; m.userData.A.forEach((q, i) => m.setMatrixAt(i, M.compose(V.set(q[0], q[1] + Math.sin(this.t * 1.6 + i) * .03, q[2]), Q.setFromEuler(E.set(0, this.t * (k > 1 ? 1.2 : .7) + i, 0)), ONE))); m.instanceMatrix.needsUpdate = true; }
};
const rd = P.render; P.render = function (dt) { this.lookStep(dt); this.nat.grow(dt); if (this.nat.wave && this.nat.wave.L) this.shade = true; return rd.call(this, dt); };
