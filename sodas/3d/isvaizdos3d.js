// Salų išvaizdos 3D (taisyklės – src/isvaizdos.js, spalvos – temos3d.js): perdažymo banga, sklendžiančios dalelės, skraidančios salelės su ženklu, šokinėjantys kamuoliai ir purtomi medžiai.
import * as T from 'three';
import { time, alive } from './mat3d.js';
import { SKIN, NEW } from './temos3d.js';
const P = window.SodasWorld.prototype, LOW = matchMedia('(pointer:coarse)').matches, clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2, R = Math.random, play = n => window.SodasAudio && window.SodasAudio.play(n);
const isles = c => c.at ? [c.at] : c.skIsles ? c.skIsles() : [];

// ---------- Perdažymas: kamera nuplaukia, augalai ir medžiai iššoka ratu nuo salos vidurio ----------
P.skinWave = function (L) {
  const c = this.c, A = L.map(i => this.terr.areas[i]).filter(Boolean); if (!A.length) { this.dirty = true; return; } const b = [Math.min(...A.map(a => a.box[0])), Math.min(...A.map(a => a.box[1])), Math.max(...A.map(a => a.box[2])), Math.max(...A.map(a => a.box[3]))], x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, r = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2;
  const v = this.fitView(b); if (this.anim) { this.glide(v, 1.4); this.nat.wave = { x, y, dur: r / 9 + 1.6, only: L }; } else { this.exEnd && this.exEnd(); Object.assign(this.cam, v); this.clamp(); }
  this.ns = null; this.dirty = true; if (this.anim) for (const i of L) { const a = this.terr.areas[i]; if (a) for (let k = 0; k < 4; k++) { const q = a.cells[Math.floor(R() * a.cells.length)]; setTimeout(() => this.burst(q[0], q[1], 'particles/sparkle', 7), 500 + k * 260); } }
  if (c.s.sk) this.fxSig = '';
};

// ---------- Dalelės: viena programa ir vienas piešimas visoms saloms, juda vaizdo plokštė ----------
const GL = ['flake', 'petal', 'leaf', 'conf', 'bubble', 'note', 'heart', 'star', 'spark', 'dot', 'page', 'pix'];
function atlas() { // 4 × 3 balti ženklai
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), N = 64; cv.width = 4 * N; cv.height = 3 * N; g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  GL.forEach((n, i) => { g.save(); g.translate((i % 4 + .5) * N, (Math.floor(i / 4) + .5) * N); g.beginPath();
    if (n === 'flake') { g.lineWidth = 5; for (let k = 0; k < 6; k++) { g.rotate(TAU / 6); g.moveTo(0, 0); g.lineTo(0, 25); g.moveTo(-8, 20); g.lineTo(0, 12); g.lineTo(8, 20); } g.stroke(); }
    else if (n === 'petal') { g.moveTo(0, 24); g.bezierCurveTo(-26, 4, -16, -22, 0, -18); g.bezierCurveTo(16, -22, 26, 4, 0, 24); g.fill(); }
    else if (n === 'leaf') { for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, q = k % 2 ? 11 : 25; g.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } g.fill(); g.lineWidth = 4; g.moveTo(0, 8); g.lineTo(0, 29); g.stroke(); }
    else if (n === 'conf') { g.rotate(.5); g.fillRect(-9, -19, 18, 38); }
    else if (n === 'bubble') { g.globalAlpha = .3; g.arc(0, 0, 23, 0, TAU); g.fill(); g.globalAlpha = 1; g.lineWidth = 4; g.stroke(); g.beginPath(); g.arc(-8, -9, 5, 0, TAU); g.fill(); }
    else if (n === 'note') { g.ellipse(-8, 16, 10, 7.5, -.4, 0, TAU); g.fill(); g.lineWidth = 5; g.beginPath(); g.moveTo(0, 15); g.lineTo(0, -23); g.quadraticCurveTo(14, -14, 13, 0); g.stroke(); }
    else if (n === 'heart') { g.moveTo(0, 22); g.bezierCurveTo(-36, -4, -16, -28, 0, -10); g.bezierCurveTo(16, -28, 36, -4, 0, 22); g.fill(); }
    else if (n === 'star') { for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, q = k % 2 ? 11 : 26; g.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } g.fill(); }
    else if (n === 'spark') { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, q = k % 2 ? 5 : 28; g.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } g.fill(); }
    else if (n === 'dot') { const q = g.createRadialGradient(0, 0, 2, 0, 0, 27); q.addColorStop(0, '#fff'); q.addColorStop(.3, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.arc(0, 0, 28, 0, TAU); g.fill(); }
    else if (n === 'page') { g.rotate(-.25); g.fillRect(-15, -20, 30, 40); g.fillStyle = 'rgba(120,90,60,.7)'; for (let k = 0; k < 5; k++) g.fillRect(-10, -14 + k * 7, k % 2 ? 14 : 20, 2.5); }
    else g.fillRect(-14, -14, 28, 28);
    g.restore(); });
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; return t;
}
let FM = null; const fxMat = () => FM || (FM = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, map: { value: atlas() } },
  vertexShader: `attribute vec3 o, col; attribute vec4 a; uniform float t; varying vec2 u; varying vec3 c; varying float k; // o – vieta, a: x – ženklas, y – judesys, z – sėkla, w – aukštis
    void main(){ float s=a.z, q=fract(t*(.05+.05*fract(s*7.3))*(a.y>1.5?.6:1.)+s), H=a.w; vec3 p=o; float e=s*40.;
      if(a.y<.5){ p.y+=H*(1.-q); p.x+=sin(t*.9+e)*.45; p.z+=cos(t*.7+e*1.3)*.4; } else if(a.y<1.5){ p.y+=H*q*.8; p.x+=sin(t*1.3+e)*.22; p.z+=cos(t*1.1+e)*.22; }
      else if(a.y<2.5){ p.x+=sin(t*.31+e)*1.1+sin(t*.83+e*2.)*.35; p.z+=cos(t*.27+e*1.7)*1.1; p.y+=.35+H*.28*(.5+.5*sin(t*.5+e)); } else { p.y+=H*(.3+.5*fract(s*3.1))+sin(t*.6+e)*.25; p.x+=(q-.5)*4.; p.z+=sin(q*6.28+e)*.6; }
      k=smoothstep(0.,.12,q)*(1.-smoothstep(.85,1.,q)); if(a.y>1.5&&a.y<2.5) k=.35+.65*pow(.5+.5*sin(t*2.1+e),2.);
      float r=(a.y<.5||a.y>2.5)?t*(.6+fract(s*5.))+e:sin(t*.8+e)*.35, z=.115+.06*fract(s*11.); vec2 c2=position.xy*z; if(a.y<.5) c2.x*=.45+.55*abs(cos(t*1.7+e)); c2=mat2(cos(r),-sin(r),sin(r),cos(r))*c2;
      vec4 m=modelViewMatrix*vec4(p,1.); m.xy+=c2; gl_Position=projectionMatrix*m; float i=a.x; u=(vec2(mod(i,4.),2.-floor(i/4.))+uv)/vec2(4.,3.); c=col; k*=1.-smoothstep(34.,60.,-m.z); if(k<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
  fragmentShader: 'uniform sampler2D map; varying vec2 u; varying vec3 c; varying float k; void main(){ vec4 q=texture2D(map,u); if(q.a*k<.02) discard; gl_FragColor=vec4(c*q.rgb,q.a*k*.92);\n#include <colorspace_fragment>\n}' }));
P.fxSync = function () {
  const c = this.c, sig = isles(c).map(i => c.skinAt(i)).join() + Object.keys(this.terr.areas).length + (c.nbId || ''); if (sig === this.fxSig) return; this.fxSig = sig; if (this.fxM) { this.scene.remove(this.fxM); this.fxM.geometry.dispose(); this.fxM = null; }
  const o = [], a = [], col = [], K = new T.Color(); for (const i of isles(c)) { const s = SKIN[c.skinAt(i)], A = this.terr.areas[i]; if (!s || !A) continue; const [g, mv, C] = s.fx, n = Math.round(Math.min(90, A.cells.length * .32) * (LOW || (this.dq || 1) < .8 ? .5 : 1)); for (let k = 0; k < n; k++) { const q = A.cells[Math.floor((k + .5) / n * A.cells.length)]; o.push(q[0] + R(), this.terr.height(q[0] + .5, q[1] + .5), q[1] + R()); a.push(GL.indexOf(g), mv, R(), 3.2 + R() * 1.4); K.set(C[k % C.length]); col.push(K.r, K.g, K.b); } }
  if (!o.length) return; const p = new T.PlaneGeometry(2, 2), G = new T.InstancedBufferGeometry(); G.index = p.index; G.setAttribute('position', p.attributes.position); G.setAttribute('uv', p.attributes.uv); G.setAttribute('o', new T.InstancedBufferAttribute(new Float32Array(o), 3)); G.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(a), 4)); G.setAttribute('col', new T.InstancedBufferAttribute(new Float32Array(col), 3)); G.instanceCount = o.length / 3;
  const m = this.fxM = new T.Mesh(G, fxMat()); m.frustumCulled = false; m.renderOrder = 4; m.name = 'dalelės'; this.scene.add(m);
};

// ---------- Skraidanti salelė su išvaizdos ženklu šalia kiekvienos perdažytos salos ----------
P.isletSync = function () {
  const c = this.c, S = this.islets || (this.islets = {}), want = {}; for (const i of isles(c)) { const s = c.skinAt(i); if (s && this.terr.areas[i]) want[i] = s; }
  for (const i in S) if (want[i] !== S[i].skin) { this.scene.remove(S[i].g); delete S[i]; }
  for (const i in want) if (!S[i]) {
    const s = want[i], A = this.terr.areas[i], up = c.Z[i] && c.Z[i].up || 0, B = new Set([...c.HC, ...c.ISL.flatMap(I => [...I.cells, ...I.deck]), ...c.LINKS.flatMap(L => L.deck), ...this.terr.xl].map(q => q[0] + ',' + q[1])), free = (x, y) => { for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) if (B.has(Math.floor(x + a) + ',' + Math.floor(y + b))) return false; return true; };
    const P0 = Object.values(S).filter(q => q.g).map(q => [q.g.position.x, q.g.position.z]), e = A.rim.filter(e => e.i === 1 && e.nx + e.ny < .2).map(e => [e.x + e.nx * 3.3, e.y + e.ny * 3.3, Math.abs(e.nx - e.ny) + (e.nx + e.ny)]).filter(q => free(q[0], q[1]) && P0.every(p => Math.hypot(p[0] - q[0], p[1] - q[1]) > 5)).sort((a, b) => a[2] - b[2])[0];
    const g = new T.Group(); S[i] = { skin: s, g, y: up + .5, ph: (e ? e[0] : 0) * 1.7 }; if (!e) continue; g.position.set(e[0], up + .5, e[1]); this.scene.add(g); const put = (f, k, y) => { const m = this.async('environment/stiliai/' + s + '/' + f, f); m.scale.setScalar(k); m.position.y = y; m.rotation.y = Math.PI / 4; g.add(m); };
    if (NEW(s)) { put('uola1', 2.5, -1.5); put('zenklas', 1, -.1); } else put('salele', .52, 0);
  }
};

// ---------- Kamuoliai: tikra fizika – krinta, atšoka, rieda, susiploja, plūduriuoja; nenukrenta nuo salos ----------
const RB = .27, UPV = new T.Vector3(0, 1, 0), AX = new T.Vector3(), Q = new T.Quaternion();
P.ballSync = function () {
  const c = this.c, L = this.balls || (this.balls = []), want = {}; if (!c.nbId && !this.vis) for (const i of isles(c)) { const s = c.skinAt(i) || (i === 'home' ? 'r50' : ''); if (s && this.terr.areas[i] && c.s.level > 4) want[i] = s; }
  this.balls = L.filter(b => { if (want[b.i] === b.s) return true; this.scene.remove(b.g); this.scene.remove(b.sh); return false; });
  for (const i in want) if (!this.balls.some(b => b.i === i)) {
    const A = this.terr.areas[i], set = new Set(A.cells.map(q => q[0] + ',' + q[1])), ok = A.cells.filter(([x, y]) => this.terr.kind(x, y) === 'grass' && !c.s.beds[x + ',' + y] && !(c.occupied && c.occupied(x, y)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => set.has((x + a) + ',' + (y + b)))), q = ok[Math.floor((.35 + .3 * R()) * ok.length)] || A.cells[0]; if (!q) continue;
    const g = new T.Group(), m = new T.Group(), k = this.async('environment/stiliai/' + want[i] + '/zaislas', 'zaislas'); k.scale.setScalar(RB / .3); m.add(k); g.add(m); const sh = new T.Mesh(SHG, SHM); sh.renderOrder = 2; this.scene.add(g, sh);
    this.balls.push({ i, s: want[i], g, m, sh, set, x: q[0] + .5, y: q[1] + .5, h: this.terr.height(q[0] + .5, q[1] + .5) + RB, vx: 0, vy: 0, vh: 0, sq: 0, sv: 0, on: 1 });
  }
};
const SHG = new T.CircleGeometry(RB * 1.05, 18).rotateX(-Math.PI / 2), SHM = new T.MeshBasicMaterial({ color: '#2a2038', transparent: true, opacity: .26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
P.kick = function (b, dx, dy, v = 3.4, up = 3.6) { const l = Math.hypot(dx, dy) || 1; b.vx = dx / l * v; b.vy = dy / l * v; b.vh = Math.max(b.vh, up); b.on = 1; b.sv -= 4; };
P.ballStep = function (dt) {
  const t = Math.min(.05, dt), n = Math.ceil(t / .017), d = t / n, pets = this.pets ? this.pets.list.filter(p => !p.hidden) : []; let Ob = null;
  for (const b of this.balls) {
    for (const p of pets) { const x = b.x - p.x, y = b.y - p.y, l = Math.hypot(x, y), m = Math.hypot(p.x - (p.bx == null ? p.x : p.bx), p.y - (p.by == null ? p.y : p.by)); if (l < .5 && m > .001 && b.h - this.terr.height(b.x, b.y) < .8) this.kick(b, x + (R() - .5) * .3, y + (R() - .5) * .3, 2 + Math.min(2.6, m / Math.max(dt, .001)), 1.6); }
    if (!b.on && b.put) continue; b.put = 1; Ob = Ob || (this.obT > this.t ? this.obL : (this.obT = this.t + 1.5, this.obL = this.exThings())); const near = Ob.filter(o => Math.abs(o.x - b.x) < 2.5 && Math.abs(o.y - b.y) < 2.5);
    for (let k = 0; k < n; k++) {
      const inn = (x, y) => b.set.has(Math.floor(x) + ',' + Math.floor(y)); let x = b.x + b.vx * d, y = b.y + b.vy * d; const ex = Math.sign(b.vx) * RB, ey = Math.sign(b.vy) * RB; if (!inn(x + ex, b.y)) { b.vx *= -.72; x = b.x; } if (!inn(x, y + ey)) { b.vy *= -.72; y = b.y; }
      for (const o of near) { const a = x - o.x, e = y - o.y, l = Math.hypot(a, e), r = o.r + RB; if (l < r && b.h < o.top + this.terr.height(o.x, o.y)) { const nx = a / (l || 1), ny = e / (l || 1), v = b.vx * nx + b.vy * ny; if (inn(o.x + nx * r, o.y + ny * r)) { x = o.x + nx * r; y = o.y + ny * r; } if (v < 0) { b.vx -= 1.65 * v * nx; b.vy -= 1.65 * v * ny; b.sv += v * .8; } } }
      b.x = x; b.y = y; const wet = this.terr.wet(Math.floor(x), Math.floor(y)), G = wet ? this.terr.up(x, y) - .02 + Math.sin(this.t * 2) * .03 : this.terr.height(x, y) + RB; b.vh -= 11 * d; b.h += b.vh * d;
      if (b.h <= G) { const v = b.vh; b.h = G; if (v < -1.1 && !wet) { b.vh = -v * .62; b.sv += v * 1.1; if (v < -2.4) play('place'); } else { if (wet && v < -1.5) { play('splash'); this.ring && this.ring(x, y, .7); } b.vh = 0; const f = Math.exp(-d * (wet ? 1.6 : 1.05)); b.vx *= f; b.vy *= f; } }
      const sp = Math.hypot(b.vx, b.vy); if (sp > .01) { AX.set(b.vy / sp, 0, -b.vx / sp); b.m.quaternion.premultiply(Q.setFromAxisAngle(AX, sp * d / RB)); }
      b.sv += (-b.sq * 260 - b.sv * 11) * d; b.sq = clamp(b.sq + b.sv * d, -.38, .3); if (sp < .05 && b.vh === 0 && Math.abs(b.sq) < .004 && Math.abs(b.sv) < .05 && !wet) { b.on = 0; b.vx = b.vy = b.sq = b.sv = 0; }
    }
    const H = this.terr.height(b.x, b.y), w = this.terr.wet(Math.floor(b.x), Math.floor(b.y)); b.g.position.set(b.x, b.h + b.sq * RB, b.y); const s = 1 + b.sq, q = 1 / Math.sqrt(s); b.g.scale.set(q, s, q); b.sh.position.set(b.x, (w ? b.h - .05 : H) + .02, b.y); b.sh.scale.setScalar(clamp(1.1 - (b.h - RB - H) * .3, .35, 1.1)); b.sh.visible = !w;
  }
  for (const p of pets) { p.bx = p.x; p.by = p.y; } const u = this.balls.find(b => b.on) || this.balls[0]; if (u && this.anim) alive.push.value[3].set(u.x, u.y, clamp(1.2 - (u.h - RB - this.terr.height(u.x, u.y)) * 2, 0, 1)); else alive.push.value[3].z = 0;
};

// ---------- Purtomas medis: plastiškai pasilenkia ir atšoka, pabyra lapai ----------
const M4 = new T.Matrix4(), MB = new T.Matrix4(), SH = new T.Matrix4();
P.treeAt = function (sx, sy) { const H = this.castAt(sx, sy).intersectObjects(this.nat.g.children.filter(m => m.userData.tree && m.visible), false)[0]; if (!H) return null; H.object.getMatrixAt(H.instanceId, M4); return [M4.elements[12], M4.elements[14], H.distance]; };
P.shakeTree = function (x, y) {
  const L = this.shk || (this.shk = []); if (L.some(s => s.x === x && s.y === y)) return false; const I = []; for (const m of this.nat.g.children) if (m.userData.tree) for (let i = 0; i < m.count; i++) { const a = m.instanceMatrix.array, k = i * 16; if (Math.abs(a[k + 12] - x) < .01 && Math.abs(a[k + 14] - y) < .01) I.push([m, i, a.slice(k, k + 16)]); }
  if (!I.length) return false; L.push({ x, y, I, t: 0, a: R() * TAU }); play('harvest'); for (let k = 0; k < 2; k++) this.burst(Math.floor(x), Math.floor(y), 'particles/leaf', 5); return true;
};
P.shakeStep = function (dt) {
  const L = this.shk; if (!L || !L.length) return; for (const s of L) { s.t += Math.min(dt, .05); const e = s.t > 1.5 ? 0 : Math.exp(-s.t * 2.9), b = e * Math.sin(s.t * 15) * .3, q = 1 + e * Math.cos(s.t * 19) * .13, r = 1 / Math.sqrt(q);
    for (const [m, i, B] of s.I) { MB.fromArray(B); const px = B[12], py = B[13], pz = B[14]; SH.set(r, b * Math.sin(s.a), 0, 0, 0, q, 0, 0, 0, b * Math.cos(s.a), r, 0, 0, 0, 0, 1); M4.makeTranslation(-px, -py, -pz).premultiply(SH).premultiply(SH.identity().makeTranslation(px, py, pz)).multiply(MB); m.setMatrixAt(i, e ? M4 : MB); m.instanceMatrix.needsUpdate = true; } }
  this.shk = L.filter(s => s.t <= 1.5);
};
P.chase = function (b) { // artimesnis laisvas augintinis atbėga pažaisti – atbėgęs pats stumteli kamuolį
  const p = !this.ex && this.pets && this.pets.list.filter(p => !p.busy && !p.ride && !p.hidden && this.c.area(Math.floor(p.x), Math.floor(p.y)) === b.i).sort((a, q) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0]; if (!p || b.chT > this.t) return; b.chT = this.t + 3;
  setTimeout(() => { const x = Math.floor(b.x), y = Math.floor(b.y); if (!p.busy && this.balls.includes(b) && this.c.walkable(x, y, true)) this.pets.walkTo(p, x, y, 'happy', 1.6); }, 1100);
};
const tap = P.tap; P.tap = function (sx, sy) {
  const c = this.c; if (!this.tool && !this.place && !this.vis && !this.rv && !this.kino) {
    let best = null; for (const b of this.balls || []) { const p = this.project(b.x, b.h, b.y), q = this.project(b.x, b.h + RB, b.y), d = Math.hypot(p.x - sx, p.y - sy), r = Math.max(17, Math.abs(p.y - q.y) * 1.3); if (p.on && d < r && (!best || d < best.d)) best = { b, d }; }
    if (best) { const b = best.b, g = this.cm.position, a = (R() - .5) * 1.1, x = b.x - g.x, y = b.y - g.z; this.kick(b, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)); this.chase(b); c.toyPlay && c.toyPlay('ball'); return; }
    const h = this.pick(sx, sy); if (h && h.t === 'tile' && !c.s.beds[h.x + ',' + h.y]) { const q = this.treeAt(sx, sy); if (q && this.shakeTree(q[0], q[1])) { c.toyPlay && c.toyPlay('tree'); return; } }
  } return tap.call(this, sx, sy);
};
const rd = P.render; P.render = function (dt) {
  if ((this.skT = (this.skT || 0) - dt) < 0) { this.skT = .4; if (this.terr.areas.home) { this.fxSync(); this.isletSync(); this.ballSync(); } }
  if (this.balls) this.ballStep(dt); this.shakeStep(dt); if (this.anim) for (const i in this.islets) { const s = this.islets[i]; s.g.position.y = s.y + Math.sin(this.t * .7 + s.ph) * .14; s.g.rotation.y = Math.sin(this.t * .23 + s.ph) * .12; } if (this.fxM) this.fxM.visible = this.anim && !this.photo;
  return rd.call(this, dt);
};
