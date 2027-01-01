// Keltuvai tarp skirtingo aukščio salų: dvi stotelės, lynai ir po savą kabiną Bruno ir Murzei. Takas – tie patys tilto langeliai (src/core.js), todėl gyvūnai juo keliauja patys; kabina atvažiuoja jų pasiimti.
// Vaikštant – letenėlė „Kilti“ / „Leistis“ (walk3d.js). Modeliai – tools/keltuvas3d.py.
import * as T from 'three';
import { glb } from './mat3d.js';
const P = window.SodasWorld.prototype, LANE = .47, DOCK = 1.6, FL = .1, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = k => k * k * (3 - 2 * k), rope = new T.MeshStandardMaterial({ color: '#5a5f6c', roughness: .7 });

P.cableMake = function (I) { // true – čia keltuvas, ne tiltas
  const r = this.terr.routes.find(q => q.id === I.id); if (!r) return false;
  const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), d = [(r.b[0] - r.a[0]) / L, (r.b[1] - r.a[1]) / L], g = new T.Group(), b = new T.Group(); Object.assign(r, { L, d }); b.userData = { n: 10, born: I.link && this.t > 8 ? this.t + 2 : -9, r, cars: {} }; b.count = 10; b.name = 'keltuvas_' + I.id; g.add(b);
  const at = (q, h, x, z) => [q[0] + d[0] * x - d[1] * z, h, q[1] + d[1] * x + d[0] * z], ang = Math.atan2(-d[1], d[0]), mk = (path, k, put) => glb('environment/keltuvas/' + path).then(o => { if (!b.parent) return; const m = o.clone(); put(m); m.userData.from = k; b.add(m); this.shade = true; }).catch(e => console.warn('keltuvas:', e.message || e));
  mk('stotis', .1, m => { m.position.set(...at(r.a, r.h0 + FL, .75, 0)); m.rotation.y = ang; }); mk('stotis', .6, m => { m.position.set(...at(r.b, r.h1 + FL, -.75, 0)); m.rotation.y = ang + Math.PI; });
  for (const z of [-LANE, LANE]) { const C = new T.CatmullRomCurve3([at(r.a, r.h0 + FL + 1.98, 1.05, z), at(r.a, r.h0 + FL + 1.93, DOCK, z), at(r.b, r.h1 + FL + 1.93, -DOCK, z), at(r.b, r.h1 + FL + 1.98, -1.05, z)].map(q => new T.Vector3(...q)), false, 'catmullrom', 0), m = new T.Mesh(new T.TubeGeometry(C, 30, .016, 5), rope); /* lynas eina tiksliai virš kabinos ratukų */ m.userData.from = .8; m.castShadow = true; b.add(m); }
  for (const [who, lane, s] of [['bruno', -LANE, 0], ['murze', LANE, 1]]) mk(who, .99, m => { m.rotation.order = 'YXZ'; m.rotation.y = ang; b.userData.cars[who] = Object.assign(m.userData, { m, lane, s, v: 0, end: s, wait: 3 + s * 2 }); });
  this.scene.add(g); this.bridges[I.id] = b; return true;
};
const spot = (r, d, lane) => { // vieta kelyje: d – langeliai nuo pradžios; prie stotelės – platforma, toliau – kabina savo pusėje
  const s = clamp((d - DOCK) / (r.L - 2 * DOCK), 0, 1), e = Math.min(d, r.L - d), z = lane * soft(clamp((e - .5) / (DOCK - .5), 0, 1)); return [r.a[0] + r.d[0] * d - r.d[1] * z, r.h0 + (r.h1 - r.h0) * s, r.a[1] + r.d[1] * d + r.d[0] * z, s, e >= DOCK - .15];
};
P.bridgeDrop = function (id) { const b = this.bridges[id]; this.scene.remove(b.parent); for (const m of b.children) if (m.userData.from === .8) m.geometry.dispose(); delete this.bridges[id]; }; // lynai – savi kiekvienam keltuvui, kiti modeliai bendri
P.cableSeat = function (p) { // gyvūnas, einantis keltuvo langeliais
  const r = this.terr.cable(p.x, p.y); if (!r || !r.d || !this.bridges[r.id]) return null; const d = this.terr.along(r, p.x, p.y) * r.L, lane = p.who === 'bruno' ? -LANE : LANE, q = spot(r, d, lane); return [q[0], q[1] + (q[4] ? FL + .05 : FL + .02), q[2], q[4]];
};
P.cableStep = function (dt) {
  for (const id in this.bridges) { const b = this.bridges[id], u = b.userData, r = u.r; if (!r) continue; const k = b.count / u.n; for (const m of b.children) m.visible = k >= m.userData.from;
    for (const who in u.cars) { const c = u.cars[who], p = this.pets && this.pets.list.find(q => q.who === who), R = this.ex && this.ex.ride; let want = null, max = .7, near = false;
      if (R && R.lift === r && this.ex.who === who) { c.s = R.s; c.v = 0; c.end = R.to; c.wait = 4; near = true; } else if (p && !p.hidden) {
        if (this.terr.cable(p.x, p.y) === r) { want = clamp((this.terr.along(r, p.x, p.y) * r.L - DOCK) / (r.L - 2 * DOCK), 0, 1); near = Math.abs(want - c.s) < .12; max = 9; c.end = want > .5 ? 1 : 0; c.wait = 4; if (near) { c.s = want; c.v = 0; } }
        else { const n = p.path.find(q => this.terr.cable(q[0], q[1]) === r); if (n || this.ex && this.ex.who === who && this.cableNear(p, r) != null) { const e = n ? this.terr.along(r, n[0], n[1]) > .5 ? 1 : 0 : this.cableNear(p, r); want = e; max = 3.5; c.end = e; c.wait = 3; } } // kviečiama iš anksto
      }
      if (!near && this.anim) { if (want == null) { if (Math.abs(c.s - c.end) < .004) { if ((c.wait -= dt) < 0) { c.end = 1 - c.end; c.wait = 5; } } want = c.end; } const l = r.L - 2 * DOCK, q = (want - c.s) * l, v = Math.sign(q) * Math.min(max, Math.abs(q) * (max > 5 ? 8 : 1.6) + .04); c.v += (v - c.v) * Math.min(1, dt * 3); c.s = clamp(c.s + (Math.abs(q) < .01 ? q : c.v * dt) / l, 0, 1); }
      const q = spot(r, DOCK + c.s * (r.L - 2 * DOCK), c.lane); c.m.position.set(q[0], q[1] + FL, q[2]); c.m.rotation.x = this.anim ? Math.sin(this.t * 1.3 + c.lane * 4) * .025 * (1 + Math.abs(c.v)) : 0; c.m.rotation.z = this.anim ? Math.sin(this.t * .9 + c.lane) * .012 : 0;
    } }
};
// ---------- vaikštant ----------
P.cableNear = function (p, r) { for (const [q, e] of [[r.a, 0], [r.b, 1]]) if (Math.hypot(p.x - q[0], p.y - q[1]) < 2.2) return e; return null; };
P.cableOffer = function (p) { // [atstumas, keltuvas, į kurį galą]
  let o = null; for (const r of this.terr.routes) { const b = this.bridges[r.id]; if (!b || !r.d || b.count < b.userData.n) continue; for (const [q, e] of [[r.a, 1], [r.b, 0]]) { const d = Math.hypot(p.x - q[0], p.y - q[1]); if (!o || d < o[0]) o = [d, r, e]; } } return o;
};
P.cableGo = function (r, to) { const e = this.ex; e.ride = { lift: r, to, s: 1 - to, t: 0, x: e.p.x, y: e.p.y, T: Math.max(4.5, r.L * .55) }; const A = window.SodasAudio; A && A.play('bell'); document.getElementById('w3-paw').innerHTML = e.lab = '<b>🚡</b>Važiuojam!'; };
P.cableRide = function (dt) { // įlipa, važiuoja, išlipa; kamera apsisuka veidu į kelionę
  const e = this.ex, R = e.ride, r = R.lift, p = e.p, f = R.to ? 1 : -1, IN = 1.1; R.t += dt; const a = clamp(R.t / IN, 0, 1), m = clamp((R.t - IN) / R.T, 0, 1), z = clamp((R.t - IN - R.T) / IN, 0, 1), D0 = R.to ? DOCK : r.L - DOCK, D1 = R.to ? r.L - DOCK : DOCK, out = R.to ? r.L - .05 : .05, d = z ? D1 + (out - D1) * z : D0 + (D1 - D0) * soft(m), q = spot(r, d, e.who === 'bruno' ? -LANE : LANE), x = a < 1 ? R.x + (q[0] - R.x) * a : q[0], y = a < 1 ? R.y + (q[2] - R.y) * a : q[2];
  p.x = x; p.y = y; e.h = q[1] + FL + (a < 1 || z ? .03 : .05); R.s = clamp((d - DOCK) / (r.L - 2 * DOCK), 0, 1); R.sit = a >= 1 && !z; e.still = 0; e.clip = R.sit ? 'sit' : 'walk';
  const up = R.to ? r.h1 > r.h0 : r.h0 > r.h1, w0 = Math.atan2(r.d[0] * f, r.d[1] * f) + (up ? Math.PI + 1.05 : 1.1) - e.yaw; if (!(e.free > 0)) e.yaw += Math.atan2(Math.sin(w0), Math.cos(w0)) * Math.min(1, dt * (up ? 1.2 : 2.6)); else e.free -= dt; // leidžiantis žiūrima iš priekio – kamera nelenda į viršutinę salą
  e.dx = r.d[0] * f; e.dy = r.d[1] * f; if (z >= 1) { e.ride = null; e.air = false; e.vy = 0; e.act = { clip: 'wag', left: 1 }; e.lab = ''; const w = this.pets.list.find(o => o !== p); if (w && !w.hidden && !w.ride) { const g = this.pets.freeNear(Math.floor(p.x), Math.floor(p.y)); if (g) this.pets.walkTo(w, g[0], g[1], 'sit', 3); } } // draugas atvažiuoja savo kabina
};
