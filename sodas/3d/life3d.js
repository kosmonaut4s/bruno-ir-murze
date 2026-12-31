// Gyva aplinka: paukščiai, žuvys, bitės, vandens ratilai, varnos ir audra (taisyklės – kaip src/world.js), fontano srovės, atrakcionai Bruno ir Murzei. Viskas tik vaizdas – niekas nesaugoma.
import * as T from 'three';
import { glb } from './mat3d.js';
const P = window.SodasWorld.prototype, U = 'environment/life/', R = Math.random, any = a => a[Math.floor(R() * a.length)], sm = t => t * t * (3 - 2 * t), LOW = matchMedia('(pointer:coarse)').matches, UP = new T.Vector3(0, 1, 0);
const BIRD = ['raudongurkle', 'zyle', 'zvirblis'];
P.lifeInit = function () {
  const l = this.life; Object.assign(l, { birds: [], fish: [], bees: [], rings: [], nb: 4 }); l.g = new T.Group(); this.scene.add(l.g);
  const rg = new T.RingGeometry(.86, 1, 28).rotateX(-Math.PI / 2); for (let i = 0; i < 14; i++) { const m = new T.Mesh(rg, new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.renderOrder = 3; l.g.add(m); l.rings.push(m); }
  l.drops = new T.InstancedMesh(new T.IcosahedronGeometry(.028, 0), new T.MeshBasicMaterial({ color: '#e9fbff' }), 90); l.drops.frustumCulled = false; l.drops.count = 0; l.dp = []; l.g.add(l.drops);
};
P.critter = function (name, s = 1) { const o = new T.Group(); o.scale.setScalar(s); glb(U + name).then(m => { const c = m.clone(); c.traverse(q => { q.castShadow = false; }); o.add(c); o.userData.w = [c.getObjectByName('sparnasK'), c.getObjectByName('sparnasD')]; o.userData.t = c.getObjectByName('uodega'); }).catch(e => console.warn('3D modelis neįkeltas:', name, e.message || e)); this.life.g.add(o); return o; };
P.ring = function (x, y, r = .5, h = -.115) { if (!this.life.rings) return; const m = this.life.rings.find(q => !q.visible) || this.life.rings[0]; m.visible = true; m.userData = { t: 0, r }; m.position.set(x, h, y); };
P.splash = function (x, y, h = -.1, n = 10, v = 1) { for (let i = 0; i < n && this.life.dp.length < 60; i++) { const a = R() * 6.28, s = .25 + R() * .5; this.life.dp.push({ x, y: h, z: y, a: Math.cos(a) * s, b: (1.1 + R()) * v, c: Math.sin(a) * s, f: h - .05 }); } };
const flap = (o, a) => { const w = o.userData.w; if (w && w[0] && w[1]) { w[0].rotation.z = -a; w[1].rotation.z = a; } };

// ---------- Atrakcionai: vieta daikto koordinatėse (tools/dekor3d.py play_tower, kiddie_pool) ----------
// Ūkio gyvūnai be skeleto: kojas ir kaklą lenkia vaizdo plokštė. [klubo aukštis, kaklo pradžia z, kaklo pabaiga z, kaklo ašies y, lenkimo kampas, keturkojis]
const GAIT = { cow: [.27, .16, .34, .42, .95, 1], goat: [.21, .08, .17, .3, 1, 1], sheep: [.14, .13, .22, .27, .75, 1], pig: [.11, .1, .2, .2, .45, 1], hen: [.085, .01, .05, .15, 1.9, 0], rooster: [.1, .01, .06, .18, 1.9, 0], goose: [.1, .02, .07, .17, 2.1, 0], duck: [.05, .02, .06, .13, 1.7, 0] };
P.gait = function (m, f) { // grąžina valdiklį: x – žingsnio fazė, y – žingsnio stiprumas, z – kaklo lenkimas 0..1
  const g = GAIT[f]; if (!g) return null; const an = { value: new T.Vector3() }, A1 = { value: new T.Vector3(g[0], g[4], g[5]) }, A2 = { value: new T.Vector3(g[1], g[2], g[3]) };
  m.traverse(o => { if (!o.isMesh) return; const one = q => { const k = q.clone(); k.onBeforeCompile = s => { Object.assign(s.uniforms, { an, ga: A1, gb: A2 }); s.vertexShader = 'uniform vec3 an, ga, gb;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float lg = clamp((ga.x - position.y) / ga.x, 0., 1.), ph = an.x + (position.x * (ga.z > .5 ? position.z : 1.) < 0. ? 3.1416 : 0.);
    transformed.z += sin(ph) * lg * ga.x * .5 * an.y; transformed.y += max(0., cos(ph)) * lg * ga.x * .28 * an.y;
    float nk = smoothstep(gb.x, gb.y, position.z) * (ga.z > .5 ? step(ga.x * .9, position.y) : smoothstep(gb.z * .85, gb.z * 1.2, position.y)) * an.z * ga.y, ny = transformed.y - gb.z, nz = transformed.z - gb.x;
    transformed.y = gb.z + ny * cos(nk) - nz * sin(nk); transformed.z = gb.x + ny * sin(nk) + nz * cos(nk);`); }; return k; }; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
  return an.value;
};
P.rideFun = function (d, t, who, from) { // {x, h, y, clip, f – kryptis (dx, dy), end}
  const o = this.obj.get(d.uid), m = o && o.children[0], F = this.c.DEC[d.id].fun; if (!m || !F) return null; o.updateMatrixWorld(true);
  const at = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(m.matrixWorld), mix = (a, b, k) => a.clone().lerp(b, k), out = (p, clip, a, b, e) => ({ x: p.x, h: p.y, y: p.z, clip, f: [b.x - a.x, b.z - a.z], end: e });
  if (F.kind === 'slide') {
    const foot = at(-.52, 0, 0), step = at(-.34, .52, 0), top = at(-.02, .55, 0), lip = at(0, .56, .3), end = at(0, .06, 1.02), off = at(0, 0, 1.3);
    if (t < 1.5) return out(mix(foot, step, t / 1.5), 'walk', foot, step); if (t < 1.9) return out(mix(step, top, (t - 1.5) / .4), 'walk', foot, step); if (t < 2.8) return out(top, 'wag', top, end); if (t < 3) return out(mix(top, lip, (t - 2.8) / .2), 'sit', top, end);
    if (t < 3.7) { const k = (t - 3) / .7; return out(mix(lip, end, k * k), 'sit', lip, end); } if (t < 4) return out(mix(end, off, (t - 3.7) / .3), 'walk', end, off); return out(off, 'wag', lip, off, t > 4.8);
  }
  const c = at(0, .06, 0), e = new T.Vector3(from[0], this.terr.height(...from), from[1]), T1 = 6.5, j = t < .5 ? t / .5 : t > T1 ? 1 - (t - T1) / .5 : 1; if (j < 1) { const p = mix(e, c, Math.max(0, j)); p.y += Math.sin(Math.max(0, j) * Math.PI) * .45; return out(p, 'hop', t > T1 ? c : e, t > T1 ? e : c, t > T1 + .5); }
  const a = t * 1.1, q = at(Math.cos(a) * .13, .06, Math.sin(a) * .13); if (R() < .1) this.splash(q.x, q.z, c.y + .2, 3, .8); if (Math.floor(t * 2) !== Math.floor((t - .02) * 2)) this.ring(q.x, q.z, .32, at(0, .215, 0).y); return { x: q.x, h: q.y, y: q.z, clip: t % 3 < 1.6 ? 'play' : 'wag', f: [-Math.sin(a), Math.cos(a)] };
};

// ---------- Kas kadrą ----------
P.lifeStep = function (dt) {
  const l = this.life, c = this.c, t = this.t, X = new T.Matrix4(); if (!l.birds) this.lifeInit(); const ctr = this.ex ? [this.ex.p.x, this.ex.p.y] : (q => [q.x, q.y])(this.toTile(this.cam.x, this.cam.y)), D = (x, y) => Math.hypot(x - ctr[0], y - ctr[1]);
  for (const m of l.rings) if (m.visible) { const u = m.userData; u.t += dt / 1.5; m.scale.setScalar(.05 + u.r * u.t); m.material.opacity = (1 - u.t) * .7; if (u.t >= 1) m.visible = false; }
  // žuvys: tvenkinio ir upės gilumoje, tik šalia matomos vietos; kartais iššoka
  if (!(t < l.wT)) { l.wT = t + 3; const wet = (x, y) => this.terr.wet(x, y); l.deep = [...c.HC, ...this.terr.extraCells()].filter(([x, y]) => wet(x, y) && wet(x + 1, y) && wet(x - 1, y) && wet(x, y + 1) && wet(x, y - 1) && !c.s.beds[x + ',' + y]); const n = Math.min(LOW ? 5 : 9, Math.floor(l.deep.length / 4)); while (l.fish.length < n) { const q = any(l.deep); l.fish.push({ o: this.critter('zuvis' + (l.fish.length % 2 + 1), 1.1), x: q[0] + .5, y: q[1] + .5, a: R() * 6, v: .3, j: 0, nj: t + 4 + R() * 14, to: q }); } }
  for (const f of l.fish) {
    if (!f.to || Math.hypot(f.to[0] + .5 - f.x, f.to[1] + .5 - f.y) < .4) { const N = l.deep.filter(q => Math.hypot(q[0] + .5 - f.x, q[1] + .5 - f.y) < 3); f.to = N.length ? any(N) : null; }
    if (f.to) { const g = Math.atan2(f.to[0] + .5 - f.x, f.to[1] + .5 - f.y) - f.a; f.a += Math.atan2(Math.sin(g), Math.cos(g)) * Math.min(1, dt * 1.8); } const v = f.v * (f.flee > t ? 3.5 : 1) * dt, nx = f.x + Math.sin(f.a) * v, ny = f.y + Math.cos(f.a) * v; if (this.terr.wet(Math.floor(nx), Math.floor(ny))) { f.x = nx; f.y = ny; } else f.a += dt * 3;
    if (t > f.nj) { f.nj = t + 9 + R() * 22; if (D(f.x, f.y) < 14) { f.j = .001; this.ring(f.x, f.y, .5); this.splash(f.x, f.y); } } let h = -.17; f.o.rotation.set(0, f.a, 0); if (f.j) { f.j += dt / .75; h = -.17 + Math.sin(Math.min(1, f.j) * Math.PI) * .55; f.o.rotation.x = Math.cos(f.j * Math.PI) * -.9; f.o.rotation.order = 'YXZ'; if (f.j >= 1) { f.j = 0; this.ring(f.x, f.y, .7); this.splash(f.x, f.y); } }
    f.o.position.set(f.x, h, f.y); f.o.visible = D(f.x, f.y) < 24; if (f.o.userData.t) f.o.userData.t.rotation.y = Math.sin(t * (f.flee > t ? 22 : 9) + f.nj) * .5;
  }
  // paukščiai: atskrenda, nutupia ant žolės ar stogo, lesa, gieda; pabaidyti – nuskrenda
  const hr = new Date().getHours(); if (t > l.nb) { l.nb = t + 9 + R() * 16; if (l.birds.length < 4 && hr >= 6 && hr < 21) this.spawnBird(); }
  l.birds = l.birds.filter(b => {
    const o = b.o; if (b.st !== 'sit') { b.u = Math.min(1, b.u + dt / b.dur); const u = b.st === 'in' ? Math.sin(b.u * 1.5708) : 1 - Math.cos(b.u * 1.5708), A = b.a, B = b.b, k = 1 - u; const nx = k * k * A[0] + 2 * u * k * (A[0] + B[0]) / 2 + u * u * B[0], nz = k * k * A[2] + 2 * u * k * (A[2] + B[2]) / 2 + u * u * B[2], ny = k * k * A[1] + 2 * u * k * Math.max(A[1], B[1]) * .8 + u * u * B[1]; if (Math.hypot(nx - o.position.x, nz - o.position.z) > .001) o.rotation.y = Math.atan2(nx - o.position.x, nz - o.position.z); o.position.set(nx, ny, nz); o.rotation.x = b.st === 'in' && b.u > .8 ? -.4 : 0; flap(o, Math.sin(t * 24 + b.ph) * .95 + .1); if (b.u >= 1) { if (b.st === 'in') { b.st = 'sit'; b.left = 8 + R() * 14; b.hop = 0; } else { l.g.remove(o); return false; } } return true; }
    b.left -= dt; flap(o, -1.25); const g = this.pets && this.pets.list.some(p => !p.hidden && Math.hypot(p.x - o.position.x, p.y - o.position.z) < 1.5 && b.ground); if (b.ground) { if (t > b.pk) b.pk = t + .5 + R() * 2.4; o.rotation.x = b.pk - t < .3 ? .75 : 0; if (R() < dt * .5) { b.hop = .2; o.rotation.y += (R() - .5) * 2; } if (b.hop > 0) { b.hop -= dt; o.position.x += Math.sin(o.rotation.y) * dt * .8; o.position.z += Math.cos(o.rotation.y) * dt * .8; o.position.y = this.terr.height(o.position.x, o.position.z) + Math.sin(Math.max(0, b.hop) / .2 * Math.PI) * .08; } } else if (R() < dt * .3) o.rotation.y += (R() - .5) * 2;
    if (t < b.sing && !(t < b.note)) { b.note = t + .55; const q = this.toTileXY(o.position.x, o.position.z); this.fx.push({ o: q, x: 6, y: -o.position.y * 32 - 14, txt: R() < .5 ? '♪' : '♫', size: 11, t: 0, life: 1.4 }); }
    if (g || b.left < 0 || this.place) { const a = R() * 6.28; Object.assign(b, { st: 'out', u: 0, dur: g ? 2.2 : 3.4, a: o.position.toArray(), b: [o.position.x + Math.cos(a) * 16, 9 + R() * 4, o.position.z + Math.sin(a) * 16] }); if (g && window.SodasAudio) window.SodasAudio.play('dust'); } return true;
  });
  // bitės prie avilio ir žiedų
  const hv = this.obj.get('b:avilys'), want = hv && c.lv('avilys') && !c.weather().rain && hr >= 6 && hr < 21 ? 6 : 0; while (l.bees.length < want) l.bees.push({ o: this.critter('bite', 1.5), u: 1, i: l.bees.length, a: null }); const F = this.nat.blooms || [];
  for (const b of l.bees) { b.o.visible = !!want; if (!want) continue; const H = [hv.position.x, 1, hv.position.z]; if ((b.u += dt / (b.dur || 1)) >= 1 && !(t < b.rest)) { const from = b.b || H, go = b.home ? any(F.filter(q => Math.hypot(q[0] - H[0], q[2] - H[2]) < 11)) : 0, to = go ? [go[0], go[1] + .32, go[2]] : H; b.home = !go; b.a = from; b.b = to; b.u = 0; b.dur = Math.max(1, Math.hypot(to[0] - from[0], to[2] - from[2]) / 1.6); b.rest = t + b.dur + 1 + R() * 2.5; } const k = sm(Math.min(1, b.u)), z = b.a || H, y = b.b || H, x = z[0] + (y[0] - z[0]) * k, w = z[2] + (y[2] - z[2]) * k; if (Math.hypot(x - b.o.position.x, w - b.o.position.z) > .003) b.o.rotation.y = Math.atan2(x - b.o.position.x, w - b.o.position.z); b.o.position.set(x, z[1] + (y[1] - z[1]) * k + Math.sin(k * Math.PI) * .5 + Math.sin(t * 7 + b.i) * .03, w); flap(b.o, Math.sin(t * 60 + b.i) * .8 + .3); }
  this.dangerStep3(dt, ctr);
  // lašai: purslai ir fontano srovės
  let n = 0; const put = (x, y, z) => { if (n < 90) l.drops.setMatrixAt(n++, X.makeTranslation(x, y, z)); }; l.dp = l.dp.filter(q => { q.b -= 6 * dt; q.x += q.a * dt; q.y += q.b * dt; q.z += q.c * dt; if (q.y < q.f) return false; put(q.x, q.y, q.z); return true; });
  for (const d of c.s.decos) if (d.id === 'fountain' && D(d.x, d.y) < 16) { const o = this.obj.get(d.uid); if (!o || !o.children[0]) continue; const v = new T.Vector3(); for (let i = 0; i < 20; i++) { const u = (t * 1.3 + i * .618) % 1, a = i * 2.4, r = u * .27; v.set(Math.cos(a) * r, .86 + .5 * u * (1 - u) * 2 - u * u * .28, Math.sin(a) * r).applyMatrix4(o.children[0].matrixWorld); put(v.x, v.y, v.z); } }
  l.drops.count = n; l.drops.instanceMatrix.needsUpdate = true;
  if (!(t < l.vT)) { l.vT = t + 22 + R() * 30; const v = l.farm.filter(a => D(a.u, a.v) < 7); if (v.length && t > 5 && window.SodasAudio) window.SodasAudio.farm(any(v).kd, .45); } // ūkis kartais prabyla pats
};
P.toTileXY = (x, y) => [x, y];
P.spawnBird = function () { // vieta – matoma žolė (toliau nuo gyvūnų) arba pastato stogas
  const l = this.life, c = this.c; if (!l.birds) return null; const o = this.ex ? this.ex.p : this.toTile(this.cam.x, this.cam.y), rad = this.ex ? 7 : Math.min(12, 7 / this.cam.z + 2); let q = null, roof = R() < .35 && any([...this.obj.values()].filter(b => b.userData.hit && b.userData.hit.t === 'building' && b.userData.top && Math.hypot(b.position.x - o.x, b.position.z - o.y) < rad));
  if (roof) q = [roof.position.x, roof.userData.top - .06, roof.position.z]; for (let i = 0; i < 12 && !q; i++) { const x = o.x + (R() - .5) * 2 * rad, y = o.y + (R() - .5) * 2 * rad, i0 = Math.floor(x), j0 = Math.floor(y); if (c.walkable(i0, j0) && c.tileKind(i0, j0) !== 'bridge' && !this.pets.list.some(p => Math.hypot(p.x - x, p.y - y) < 3)) q = [x, this.terr.height(x, y), y]; } if (!q) return null;
  const a = R() * 6.28, b = { o: this.critter(any(BIRD), 1.15), st: 'in', u: 0, dur: 3, ph: R() * 6, ground: !roof, pk: 0, a: [q[0] + Math.cos(a) * 15, 9, q[2] + Math.sin(a) * 15], b: q }; b.o.position.set(...b.a); l.birds.push(b); return b;
};
P.birdSong = function (sec) { const l = this.life; if (!l.birds || !this.anim) return; const b = l.birds.find(b => b.st === 'sit') || l.birds.length < 4 && this.spawnBird(); if (b) { b.sing = this.t + (b.st === 'in' ? 3 : 0) + (sec || 2); b.left = Math.max(b.left || 0, (sec || 2) + 2); } };
P.waterTap = function (wx, wy) { const q = this.toTile(wx, wy); if (!this.life.fish) return; this.ring(q.x, q.y, .9); this.ring(q.x, q.y, .5); this.splash(q.x, q.y, -.1, 12); for (const f of this.life.fish) if (Math.hypot(f.x - q.x, f.y - q.y) < 2.5) { f.a = Math.atan2(f.x - q.x, f.y - q.y); f.flee = this.t + 1.2; f.to = null; } if (window.SodasAudio) window.SodasAudio.play('water', { vol: .5 }); };

// ---------- Varnos ir audra: tos pačios taisyklės kaip 2D (nuo 3 lygio, kas 7–15 min., nieko neatima) ----------
P.dangerStep3 = function (dt, ctr) {
  const c = this.c, t = this.t, l = this.life; let D = this.dz; if (c.s.level < 3) return;
  if (!D) { if (l.dz) { l.g.remove(l.dz.g); l.dz = null; } if (this.dzNext == null) this.dzNext = t + 120 + R() * 120; if (t < this.dzNext || this.rv || this.place || this.tool) return; const kind = R() < .5 ? 'crows' : 'storm', a = R() * 6.28, u = ctr[0] + Math.cos(a) * (this.ex ? 4 : 2), v = ctr[1] + Math.sin(a) * (this.ex ? 4 : 2), p = window.SodasWorld.iso(u, v); D = this.dz = { kind, x: p.x, y: p.y, u, v, hp: kind === 'storm' ? 6 : 5, t0: t, hit: -9, end: 0 }; D.max = D.hp; c.emit('danger', { kind }); }
  if (D.u == null) { const q = this.toTile(D.x, D.y); D.u = q.x; D.v = q.y; } if (!D.end && t - D.t0 > 75) D.end = t; const out = D.end ? (t - D.end) / 1.8 : 0; if (out >= 1) { this.dz = null; this.dzNext = t + 420 + R() * 480; return; }
  let Z = l.dz; if (!Z || Z.D !== D) {
    if (Z) l.g.remove(Z.g); Z = l.dz = { D, g: new T.Group() }; l.g.add(Z.g); if (D.kind === 'crows') Z.b = [0, 1, 2, 3].map(() => { const o = this.critter('varna'); Z.g.add(o); return o; }); else {
      Z.c = new T.Group(); Z.g.add(Z.c); const tex = this.nat.clouds[0].material.map; for (const [x, y, z, w, col] of [[0, .1, 0, 4.4, '#7d86a6'], [-.7, -.05, .3, 3.2, '#666f90'], [.75, 0, .3, 3.3, '#6c7595'], [0, -.12, .6, 3.4, '#565e7e'], [.1, .35, -.2, 3, '#98a1bd']]) { const m = new T.Sprite(new T.SpriteMaterial({ map: tex, color: col, transparent: true, depthWrite: false, opacity: .92, fog: false })); m.position.set(x, y, z); m.scale.set(w, w * .5, 1); Z.c.add(m); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(80 * 6), 3)); Z.r = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#b8cdf0', transparent: true, opacity: .7 })); Z.r.frustumCulled = false; Z.g.add(Z.r); Z.s = Array.from({ length: 80 }, () => [(R() - .5) * 2.4, R(), (R() - .5) * 1.5]);
      const z = new T.BufferGeometry().setFromPoints([[0, 0, 0], [-.22, -.75, .05], [.1, -.85, 0], [-.2, -1.6, .05], [.12, -1.7, 0], [-.08, -2.6, 0]].map(q => new T.Vector3(...q))); z.computeBoundingSphere(); const tube = new T.TubeGeometry(new T.CatmullRomCurve3(z.attributes.position.count ? [...Array(6)].map((_, i) => new T.Vector3().fromBufferAttribute(z.attributes.position, i)) : [], false, 'catmullrom', .01), 30, .035, 4); Z.z = new T.Mesh(tube, new T.MeshBasicMaterial({ color: '#fff2a0' })); Z.g.add(Z.z);
    } }
  const h0 = this.terr.height(D.u, D.v), shake = t - D.hit < .35 ? Math.sin((t - D.hit) * 55) * .12 : 0, a = Math.min(1, (t - D.t0) / 1.6), away = out * out * 12; Z.g.position.set(D.u + shake + away * .8, h0, D.v - away * .4); D.h = D.kind === 'storm' ? 3 : 1.7;
  if (D.kind === 'crows') Z.b.forEach((o, i) => { o.visible = i < 3 || D.hp > 3; const g = t * 1.5 + i * 1.571, r = 1.5 + Math.sin(t * .7 + i) * .2; o.position.set(Math.cos(g) * r + (1 - a) * 9, 1.7 + Math.sin(t * 1.9 + i * 2) * .3 + (1 - a) * 4 + away * .35, Math.sin(g) * r); o.rotation.set(0, D.end ? 1.2 : Math.atan2(-Math.sin(g), Math.cos(g)), .3); flap(o, Math.sin(t * 11 + i * 2) * .8 + .15); });
  else { const s = (.6 + .4 * Math.max(0, D.hp) / D.max) * a * (1 - out * .6); Z.c.scale.setScalar(s); Z.c.position.y = 3 + Math.sin(t * .8) * .08 + away * .2; Z.r.visible = D.hp > 0; Z.z.visible = D.hp > 0 && (t + D.t0) % 3.1 < .14; Z.z.position.set(Math.sin(D.t0 + Math.floor(t / 3.1) * 2) * .6, 2.8, 0); const p = Z.r.geometry.attributes.position; Z.s.forEach(([x, u, z], i) => { const y = 2.8 * (1 - (u + t * 1.5) % 1); p.setXYZ(i * 2, x * s, y, z * s); p.setXYZ(i * 2 + 1, x * s - .02, Math.max(0, y - .2), z * s); }); p.needsUpdate = true; if (D.hp > 0 && R() < dt * 9) this.splash(D.u + (R() - .5) * 2 * s, D.v + (R() - .5) * s, h0 + .03, 1, .5); }
};
P.dangerHit3 = function () { const D = this.dz; if (!D || D.end || D.u == null) return null; const p = this.project(D.u, this.terr.height(D.u, D.v) + D.h, D.v), q = this.project(D.u, this.terr.height(D.u, D.v), D.v), r = Math.max(48, Math.abs(p.y - q.y) * .7); return p.on && [p.x - r, p.y - r * .8, p.x + r, p.y + r * .8]; };
