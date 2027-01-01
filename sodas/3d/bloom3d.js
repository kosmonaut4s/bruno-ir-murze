// Augalų gyvybė: žiedlapiai, žiedadulkės ir blizgučiai virš lysvių (vienas Points – vienas piešimo kvietimas, juda vaizdo plokštėje) ir augimo animacijos duomenys (mat3d.js „grow“).
import * as T from 'three';
import { time } from './mat3d.js';
const LOW = matchMedia('(pointer:coarse)').matches, MAX = LOW ? 90 : 240;
const TINT = { flower_rose: '#ff5a72', flower_tulip: '#ff8a9c', flower_poppy: '#ff6a4a', flower_peony: '#ffb4d4', flower_sunflower: '#ffd04a', flower_lavender: '#b48cf0', flower_cornflower: '#8fa8ff', flower_daisy: '#ffffff', flower_dahlia: '#ff9a5a', flower_calendula: '#ffb04a', flower_daffodil: '#ffec8a', flower_iris: '#a08cf0', flower_lily: '#fff0e4', flower_pansy: '#b07cf0', flower_hyacinth: '#a894f4', flower_orchid: '#a8c4ff', flower_waterlily: '#ffa8cc', flower_nasturtium: '#ff9a4a', flower_clover: '#eaa0d4', herb_chamomile: '#ffffff', tree_maple: '#f08a2c' };
export class Bloom {
  constructor(scene) {
    const g = this.g = new T.BufferGeometry(); for (const [n, k] of [['position', 3], ['color', 3], ['kind', 2]]) g.setAttribute(n, new T.BufferAttribute(new Float32Array(MAX * k), k)); g.setDrawRange(0, 0);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true, uniforms: { wt: time, px: { value: 600 } }, // kind: x – 0 blizgutis, 1 žiedlapis; y – sėkla
      vertexShader: `uniform float wt, px; attribute vec2 kind; varying vec3 vC; varying vec3 vK;
void main() { float s = kind.y, L = mix(2.6, 6.5, kind.x), u = fract(wt / L + s * 7.31), n = floor(wt / L + s * 7.31); vec3 p = position; float a = fract(sin(n * 12.9 + s * 78.2) * 43758.5) * 6.283, r = .12 + .28 * fract(s * 57.3 + n * .37);
 p.xz += vec2(sin(a), cos(a)) * r; float fade;
 if (kind.x > .5) { p.y *= 1. - u * .92; p.x += sin(u * 9. + s * 20.) * .14 + u * .55; p.z += cos(u * 7. + s * 9.) * .1 + u * .2; fade = smoothstep(0., .08, u) * (1. - smoothstep(.85, 1., u)); }
 else { p.y += u * .35; fade = pow(sin(u * 3.1416), 3.); }
 vC = color; vK = vec3(kind.x, fade, u * 11. + s * 30.); vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = wt > 0. ? px * mix(.12, .075, kind.x) * mix(fade, 1., kind.x) / -q.z : 0.; }`,
      fragmentShader: `varying vec3 vC; varying vec3 vK; void main() { vec2 p = gl_PointCoord * 2. - 1.; float a;
 if (vK.x > .5) { float c = cos(vK.z), s = sin(vK.z); p = mat2(c, s, -s, c) * p; p.x /= .35 + .3 * abs(sin(vK.z * .7)); a = 1. - smoothstep(.8, 1., length(p + vec2(0., .15 * p.x * p.x))); gl_FragColor = vec4(vC * (.86 + .2 * p.y), a * vK.y); }
 else { float d = length(p); a = pow(max(0., 1. - d), 3.) + .8 * max(0., 1. - abs(p.x * p.y) * 60.) * max(0., 1. - d); gl_FragColor = vec4(mix(vC, vec3(1.), a * .6), min(1., a) * vK.y); }
 if (gl_FragColor.a < .01) discard;
 #include <colorspace_fragment>
}` });
    this.m = m; this.o = new T.Points(g, m); this.o.frustumCulled = false; this.o.name = 'ziedlapiai'; this.o.raycast = () => { }; scene.add(this.o); this.st = null; this.spots = []; this.key = '';
  }
  halo(L) { // stebuklingi augalai: švytintis ratas po augalu (vienas piešimo kvietimas)
    const M = L.filter(e => e[6]); if (!M.length && !this.h) return;
    if (!this.h) { this.h = new T.InstancedMesh(new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { wt: time }, vertexShader: 'varying vec2 u; varying vec3 c; varying float s; void main() { u = uv * 2. - 1.; c = instanceColor; s = instanceMatrix[3].x + instanceMatrix[3].z; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float wt; varying vec2 u; varying vec3 c; varying float s; void main() { float r = length(u), a = atan(u.y, u.x), g = pow(max(0., 1. - r), 1.6) * .55 + smoothstep(.1, 0., abs(r - .78)) * (.35 + .35 * sin(a * 6. + wt * 1.2 + s)) * .6; gl_FragColor = vec4(c, g * (.75 + .25 * sin(wt * 1.7 + s))); if (gl_FragColor.a < .01) discard; }' }), 64); this.h.setColorAt(0, new T.Color()); this.h.name = 'svytejimas'; this.h.renderOrder = 1; this.h.raycast = () => { }; this.o.parent.add(this.h); }
    const m = new T.Matrix4(), c = new T.Color(); this.h.count = Math.min(64, M.length); for (let i = 0; i < this.h.count; i++) { const e = M[i], k = e[5] ? 1 : .7; this.h.setMatrixAt(i, m.makeScale(k, 1, k).setPosition(e[0], e[1] + .14, e[2])); this.h.setColorAt(i, c.set(e[6])); } this.h.instanceMatrix.needsUpdate = this.h.instanceColor.needsUpdate = true; this.h.computeBoundingSphere();
  }
  // Kas pasikeitė nuo praeito karto: L – [x, y, lysvė, stadija]; pirmą kartą (įėjus) nieko neanimuoja. Grąžina užaugusius.
  track(L, t) {
    const first = !this.st, old = this.st || new Map(), now = this.st = new Map(), up = [];
    for (const [x, y, b, s] of L) { const k = x + ',' + y, o = old.get(k), sg = b.plant + '|' + s; if (o && o.sg === sg) { now.set(k, o); continue; } const grew = !!o && o.id === b.plant; now.set(k, { sg, id: b.plant, wait: !first, from: grew ? .45 : 1, born: 0 }); if (!first && grew) up.push([x, y, s]); }
    return up;
  }
  born(x, y, t) { const o = this.st && this.st.get(x + ',' + y); if (!o) return [0, 1]; if (o.wait) { o.wait = false; o.born = t; } return [o.born, o.from]; } // laikas skaičiuojamas nuo tada, kai modelis tikrai parodytas
  fill(L) { // L – [x, aukštis, z, augalas, tipas, subrendęs]; didžiausiam sodui dalelės paskirstomos tolygiai
    const key = L.map(e => e[0] + e[3] + e[2] + e[5]).join(); if (key === this.key) return; this.key = key; this.halo(L); const P = this.g.attributes, c = new T.Color(), n = Math.min(MAX, L.length * 2), step = L.length * 2 / Math.max(1, n);
    for (let i = 0; i < n; i++) { const j = Math.floor(i * step), [x, y, z, id, tp, ripe] = L[j >> 1], mg = L[j >> 1][6], petal = !mg && TINT[id] && (j & 1 || !ripe) || !mg && tp === 'tree' && !ripe, s = (Math.sin(j * 91.7 + x * 12.3 + z * 45.1) * 4375.85) % 1; const h = tp === 'tree' ? 1.05 : .5; P.position.setXYZ(i, x, y + (petal ? h : h * .75), z); c.set(petal ? TINT[id] || '#ffe4ee' : mg || '#fff0a8'); P.color.setXYZ(i, c.r, c.g, c.b); P.kind.setXY(i, petal ? 1 : 0, Math.abs(s)); }
    for (const k in P) P[k].needsUpdate = true; this.g.setDrawRange(0, n); this.spots = L.filter(e => TINT[e[3]]).map(e => [e[0], e[1] - .05, e[2]]);
  }
}
