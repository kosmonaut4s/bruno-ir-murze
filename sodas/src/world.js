// Isometrische Welt: Kamera, Gelände-Cache, Tiefensortierung, Trefferprüfung, Touch/Maus, Platzieren.
(function () {
  'use strict';
  const A = window.SodasAssets;
  const HW = 32, HH = 16, CLIFF = 34, TS = 2, TM = 96; // TM – paraštė aplink rūko debesis (kitaip nukerpami ties drobės kraštu) // halbe Kachel (64×32 logisch), Felskante, Cache-Auflösung

  function World(core, canvas) {
    this.c = core; this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.N = core.map.length;
    this.cam = { x: 0, y: 0, z: 1 };
    this.fx = []; this.hits = []; this.place = null; this.t = 0; this.pets = null; this.sel = null;
    this.onTap = () => {}; this.terrain = null; this.dirty = true;
    this.onPress = null; this.onHold = null; this.drag = null; // perkėlimas: daiktas tempiamas pirštu (drag), ne bakstelint langelius
    this.pointers = new Map();
    this.bindInput();
    this.resize();
  }
  const iso = (x, y) => ({ x: (x - y) * HW, y: (x + y) * HH });
  World.iso = iso;
  const at = (o, x = o.x, y = o.y) => iso(x + .5 + (o.ox || 0), y + .5 + (o.oy || 0)); // daikto vieta: langelis + laisvas poslinkis jame (ox, oy ∈ [-.5, .5]) – mama derina „milimetru“
  const dep = (o, x = o.x, y = o.y) => x + y + (o.ox || 0) + (o.oy || 0);
  World.prototype.toTile = function (wx, wy) { return { x: (wx / HW + wy / HH) / 2, y: (wy / HH - wx / HW) / 2 }; };
  const BD = { a: [.0612, .26], b: [.9526, .8732] }, LAMP = [[.07, .09], [.95, .7]]; // tilto (islands/tiltas) denio galai ir žibintai paveikslo dalimis: a – salos galas, b – namų (WP2 matavimas)
  const POST = [0, 0, .12, .33]; // salos galo stulpas su žibintu (ir galo rąstas) paveikslo dalimis [x0, y0, x1, y1]
  const ease = q => (q = Math.max(0, Math.min(1, q)), q * q * (3 - 2 * q));

  // ---------- Kamera ----------
  World.prototype.resize = function () {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), r = this.cv.getBoundingClientRect();
    this.W = r.width; this.H = r.height; this.dpr = dpr;
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    this.clamp();
  };
  World.prototype.focus = function (tx, ty, z) {
    const p = iso(tx, ty); this.cam.x = p.x; this.cam.y = p.y; this.tw = null;
    if (z) this.cam.z = z;
    this.clamp();
  };
  // salos, kurios piešiamos ir įeina į kameros ribas: atvertos ir kita (nextIsland), nuo galinės (A, B, D, C – taip skaičiuotos kaukės); tolimesnės – staigmena
  World.prototype.isles = function (nx = this.c.nextIsland()) {
    const c = this.c, L = this.isl || (this.isl = c.ISL.slice().sort((a, b) => iso(a.o[0], a.o[1]).y - iso(b.o[0], b.o[1]).y));
    return L.filter(I => c.s.zones[I.id] || I.id === nx);
  };
  World.prototype.isleBox = function (I) { const r = A.reg[I.img]; if (!r) return null; const o = iso(I.o[0], I.o[1]), h = r.wu * r.h / r.w, x = o.x - r.wu * r.a[0], y = o.y - h * r.a[1]; return [x, y, x + r.wu, y + h]; }; // salos paveikslo stačiakampis pasaulyje (kaip drawIsle)
  World.prototype.bounds = function () { // kameros centro ribos: namų viršus + atvertų ir kitos salos rombų stačiakampiai
    const N = this.N, b = { x0: -N * HW, y0: 0, x1: N * HW, y1: N * HH * 2 };
    for (const I of this.isles()) for (const [u, v] of [[0, 0], [I.w, 0], [0, I.h], [I.w, I.h]]) {
      const p = iso(I.o[0] + u, I.o[1] + v); b.x0 = Math.min(b.x0, p.x); b.x1 = Math.max(b.x1, p.x); b.y0 = Math.min(b.y0, p.y); b.y1 = Math.max(b.y1, p.y);
    }
    return b;
  };
  World.prototype.zoneBox = function (zid) { // teritorijos ar salos langelių ribos [x0, y0, x1, y1] (imtinai)
    const I = this.c.Z[zid], b = [Infinity, Infinity, -Infinity, -Infinity];
    if (I && I.island) return [I.o[0], I.o[1], I.o[0] + I.w - 1, I.o[1] + I.h - 1];
    for (let y = 0; y < this.N; y++) for (let x = 0; x < this.N; x++) if (this.c.zoneAt(x, y) === zid) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
    return b;
  };
  World.prototype.fitView = function (b) { // kamera, kurioje telpa langelių stačiakampis b
    const w = (b[2] - b[0] + b[3] - b[1] + 2) * HW, p = iso((b[0] + b[2] + 1) / 2, (b[1] + b[3] + 1) / 2);
    return { x: p.x, y: p.y, z: Math.min(this.maxZ, Math.max(this.minZ, Math.min(this.W / (w * 1.05), (this.H - 200) / (w * .55)))) };
  };
  World.prototype.fitZone = function (zid) { Object.assign(this.cam, this.fitView(this.zoneBox(zid))); this.tw = null; this.clamp(); };
  World.prototype.glide = function (v, d) { this.tw = { a: Object.assign({}, this.cam), b: v, t: 0, d }; }; // kamera sklandžiai į v per d s (render)
  World.prototype.clamp = function () {
    const c = this.cam, b = this.bounds();
    this.minZ = Math.min(this.W / (b.x1 - b.x0 + 40), this.H / (b.y1 - b.y0 + 120)); this.maxZ = Math.max(2.6, this.minZ * 4); // atvėrus salą – galima atitolinti daugiau
    c.z = Math.max(this.minZ, Math.min(this.maxZ, c.z));
    c.x = Math.max(b.x0, Math.min(b.x1, c.x));
    c.y = Math.max(b.y0, Math.min(b.y1, c.y));
  };
  World.prototype.screenToWorld = function (sx, sy) { const c = this.cam; return { x: (sx - this.W / 2) / c.z + c.x, y: (sy - this.H / 2) / c.z + c.y }; };
  World.prototype.worldToScreen = function (wx, wy) { const c = this.cam; return { x: (wx - c.x) * c.z + this.W / 2, y: (wy - c.y) * c.z + this.H / 2 }; };

  // ---------- Gelände (einmal in ein Offscreen-Canvas, neu nur bei Freischaltung) ----------
  // box [x, y, w, h] – perpiešiamas tik šis stačiakampis (kasant, tiesiant takus, užsėjant: vedant pirštu turi būti greita)
  World.prototype.buildTerrain = function (box) {
    const N = this.N, c = this.c, W = N * HW * 2, H = N * HH * 2 + CLIFF + 8, CW = W + TM * 2, CH = H + TM;
    const cv = this.terrain || document.createElement('canvas');
    if (!box) { cv.width = CW * TS; cv.height = CH * TS; }
    const g = cv.getContext('2d');
    g.setTransform(TS, 0, 0, TS, CW / 2 * TS, TM * TS);
    if (box) { g.save(); g.beginPath(); g.rect(box[0], box[1], box[2], box[3]); g.clip(); g.clearRect(box[0], box[1], box[2], box[3]); } // kraštai – sveiki taškai, todėl be siūlių
    else g.clearRect(-CW, -TM, CW * 2, CH);
    const near = (x, y, m = 64) => { if (!box) return true; const p = iso(x + .5, y + .5); return p.x > box[0] - m && p.x < box[0] + box[2] + m && p.y > box[1] - m && p.y < box[1] + box[3] + m; }; // kas gali užkliūti už stačiakampio
    const grass = A.img('world/terrain/grass'), pat = grass && g.createPattern(grass, 'repeat');
    if (pat && pat.setTransform) pat.setTransform(new DOMMatrix().scale(128 / grass.width));
    const isl = A.img('world/terrain/island'); // vienas paveikslas: žolė + kraštai + uolos + krioklys
    const und = A.img('world/terrain/underside');
    let rock = null; if (und && !isl) { // sienelėms – tik uolos juosta be krioklio (kitaip kartojosi krioklio gabaliukai)
      const sx = und.width * .4, sw = und.width * .32, sh = und.height * .3; rock = document.createElement('canvas'); rock.width = sw; rock.height = sh;
      const rg = rock.getContext('2d'); rg.drawImage(und, sx, 0, sw, sh, 0, 0, sw, sh); rg.globalCompositeOperation = 'destination-over'; rg.fillStyle = '#b8743a'; rg.fillRect(0, 0, sw, sh);
    }
    const tex = { path: A.img('world/paths/path'), water: A.img('world/water/water'), cliff: rock || A.img('world/terrain/cliff') }; // sienelės – ta pati uola kaip salos apačia
    const pats = {}; for (const k in tex) if (tex[k]) { pats[k] = g.createPattern(tex[k], 'repeat'); pats[k].setTransform && pats[k].setTransform(k === 'cliff' && rock ? new DOMMatrix().translate(0, -6).scale(300 / und.width) : new DOMMatrix().scale(128 / tex[k].width)); }
    const locked = (x, y) => !!c.tileKind(x, y) && !!c.zoneAt(x, y) && !c.s.zones[c.zoneAt(x, y)]; // upė (be teritorijos) niekada po rūku
    const void_ = (x, y) => !c.tileKind(x, y); // visa sala visada matoma; užrakintos teritorijos tik po rūku (mamai nepatiko, kad sala „auga“ iš debesų lopo)
    // salos viršus = viso žemėlapio apvalkalas (be laiptuotų kraštų), priekinės briaunos – uolų sienelė, ant kurios remiasi apačios paveikslas
    const bridges = [];
    const pts = []; if (!isl) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (c.tileKind(x, y)) pts.push(iso(x, y), iso(x + 1, y), iso(x, y + 1), iso(x + 1, y + 1));
    const hull = isl ? [] : convexHull(pts);
    if (hull.length > 2) {
      const cx = hull.reduce((t, q) => t + q.x, 0) / hull.length, cy = hull.reduce((t, q) => t + q.y, 0) / hull.length;
      for (let i = 0; i < hull.length; i++) {
        const a = hull[i], b = hull[(i + 1) % hull.length]; let nx = a.y - b.y, ny = b.x - a.x;
        if (nx * (cx - a.x) + ny * (cy - a.y) > 0) { nx = -nx; ny = -ny; } // normalė į išorę
        if (ny > 0 && a.x !== b.x) face(g, a.x < b.x ? a : b, a.x < b.x ? b : a, pats.cliff || grad(g, a.y, '#9b6a3c', '#5e3b1f')); // tik apatinės (matomos) briaunos
      }
      g.beginPath(); hull.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath();
      g.lineJoin = 'round'; g.strokeStyle = '#5d9a3a'; g.lineWidth = 3; g.stroke();
      g.fillStyle = pat || '#7cbf4a'; g.fill(); g.fillStyle = 'rgba(232,240,250,.38)'; g.fill(); // rūkas – atrakinti langeliai piešiami ant viršaus be jo
    }
    // permatomi sluoksniai (atspalvis, rūkas) – vienu keliu per spalvą, kitaip tarp langelių matosi tinklelio linijos
    const paths = [], sown = [], veil = new Map(), addVeil = (st, x, y) => { let P = veil.get(st); if (!P) veil.set(st, P = new Path2D()); const a = iso(x, y), b = iso(x + 1, y), q = iso(x + 1, y + 1), d = iso(x, y + 1); P.moveTo(a.x, a.y); P.lineTo(b.x, b.y); P.lineTo(q.x, q.y); P.lineTo(d.x, d.y); P.closePath(); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const kind = c.tileKind(x, y); if (!kind || !near(x, y)) continue;
      if (isl && kind === 'grass' && c.baseKind(x, y) === 'path') sown.push([x, y]); // nupieštas takas užsėtas žole
      const z = c.Z[c.zoneAt(x, y)] || {};
      diamond(g, x, y, 0);
      if (kind === 'water') { if (!isl) { g.fillStyle = pats.water || '#5fb9e3'; g.fill(); } } // salos paveiksle vanduo jau nupieštas
      else {
        if (!isl) { g.fillStyle = pat || '#7cbf4a'; g.fill(); }
        if (z.tint && z.tint.length === 9 && z.tint.slice(7) !== '00' && kind !== 'path' && !c.isBridge(x, y)) addVeil(z.tint, x, y); // takų nedažom (jie jau nupiešti)
        if (c.isBridge(x, y)) { if (isl) continue; diamond(g, x, y, 0); g.fillStyle = pats.water || '#5fb9e3'; g.fill(); bridges.push([x, y]); }
        else if (kind === 'path') paths.push([x, y]);
      }
    }
    if (!isl) { // takai – linijos tarp gretimų tako langelių centrų, apvalūs galai; pirma tamsesnis žolės kraštas, tada takas
      const isP = (x, y) => c.tileKind(x, y) === 'path' && !c.isBridge(x, y), T = new Path2D();
      for (const [x, y] of paths) {
        const a = iso(x + .5, y + .5); T.moveTo(a.x, a.y); T.lineTo(a.x + .01, a.y);
        for (const [dx, dy] of [[1, 0], [0, 1]]) if (isP(x + dx, y + dy) || c.isBridge(x + dx, y + dy)) { const b = iso(x + dx + .5, y + dy + .5); T.moveTo(a.x, a.y); T.lineTo(b.x, b.y); }
        for (const [dx, dy] of [[-1, 0], [0, -1]]) if (c.isBridge(x + dx, y + dy)) { const b = iso(x + dx + .5, y + dy + .5); T.moveTo(a.x, a.y); T.lineTo(b.x, b.y); }
      }
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(70,105,25,.45)'; g.lineWidth = 26; g.stroke(T);   // žolės šešėlis prie krašto
      g.strokeStyle = '#a9733f'; g.lineWidth = 22; g.stroke(T);                 // žemės kraštas
      g.strokeStyle = pats.path || '#e9d4a6'; g.lineWidth = 19; g.stroke(T);
      g.strokeStyle = 'rgba(214,150,80,.35)'; g.lineWidth = 19; g.stroke(T);   // šiltesnė žemė
      g.strokeStyle = 'rgba(255,236,190,.22)'; g.lineWidth = 8; g.stroke(T);   // šviesesnis vidurys – išmintas takas
      g.restore();
    } else { // ant salos paveikslo: užsėta žolė ir mamos takai (nupiešti takai jau paveiksle)
      for (const [x, y] of sown) this.grassPatch(g, x, y, isl);
      this.ownPaths(g, paths.filter(([x, y]) => c.baseKind(x, y) !== 'path'));
    }
    { // žolės kuokštai, gėlytės, akmenukai – pseudoatsitiktinai pagal langelį, ne ant lysvių/pastatų/takų
      const busy = new Set(Object.keys(c.s.beds));
      for (const id in c.s.buildings) { const b = c.s.buildings[id]; busy.add(b.x + ',' + b.y); }
      for (const d of c.s.decos) busy.add(d.x + ',' + d.y);
      const SC = [['tuft1', 22], ['tuft2', 22], ['tuft3', 20], ['tuft4', 20], ['tuft1', 18], ['tuft3', 18], ['daisy', 20], ['buttercup', 20], ['bell', 19], ['stones', 18], ['fern', 26]];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const kind = c.tileKind(x, y); if (!kind || !near(x, y) || kind === 'water' || kind === 'path' || c.isBridge(x, y) || busy.has(x + ',' + y) || x === N - 1 || y === N - 1) continue; // ne ant salos krašto lapų
        let h = (x * 92837111 ^ y * 689287499) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
        if (rnd() > .42) continue;
        const [nm, w] = SC[Math.floor(rnd() * SC.length)], id = 'world/deco/' + nm, im = A.img(id); if (!im) continue;
        const p = iso(x + .25 + rnd() * .5, y + .25 + rnd() * .5), r = A.reg[id], ww = w * (.9 + rnd() * .25), hh = ww * r.h / r.w;
        g.save(); if (rnd() < .5) { g.translate(p.x, 0); g.scale(-1, 1); g.translate(-p.x, 0); }
        g.drawImage(im, p.x - ww * r.a[0], p.y - hh * r.a[1], ww, hh); g.restore();
      }
    }
    for (const [st, P] of veil) { g.fillStyle = st; g.fill(P); }
    for (const [x, y] of bridges) drawBridge(g, x, y);
    // upė nubėga per salos kraštą – vandens sienelė virš krioklio paveikslo
    const falls = this.falls = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!isl && c.tileKind(x, y) === 'water' && !c.tileKind(x, y + 1)) {
      const L = iso(x, y + 1), B = iso(x + 1, y + 1); falls.push({ L, B, m: { x: (L.x + B.x) / 2, y: (L.y + B.y) / 2 } });
      if (A.img('world/terrain/waterfall')) continue;
      const gr = g.createLinearGradient(0, L.y, 0, L.y + CLIFF);
      gr.addColorStop(0, '#8fd6f5'); gr.addColorStop(1, 'rgba(120,200,240,.85)');
      g.beginPath(); g.moveTo(L.x, L.y); g.lineTo(B.x, B.y); g.lineTo(B.x, B.y + CLIFF); g.lineTo(L.x, L.y + CLIFF * .8); g.closePath(); g.fillStyle = gr; g.fill();
    }
    const fence = this.fence = [], seg = Math.hypot(HW, HH), open = c.ISL.filter(I => c.s.zones[I.id]);
    const heads = open.map(I => iso(I.head[0] + .5 - .5 * Math.sign(I.head[0] - I.land[0]), I.head[1] + .5 - .5 * Math.sign(I.head[1] - I.land[1]))); // atvertų tiltų galvos – namų krašte
    if (hull.length > 2) {
      const cx = hull.reduce((t, q) => t + q.x, 0) / hull.length, cy = hull.reduce((t, q) => t + q.y, 0) / hull.length;
      for (let i = 0; i < hull.length; i++) {
        const a = hull[i], b = hull[(i + 1) % hull.length], len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.round(len / seg);
        if (n < 1 || a.x === b.x) continue;
        let ny = b.x - a.x, nx = a.y - b.y; if (nx * (cx - a.x) + ny * (cy - a.y) > 0) { ny = -ny; }
        const l = a.x < b.x ? a : b, r = a.x < b.x ? b : a, type = r.y > l.y ? 'a' : 'b'; // a: krenta į dešinę, b: kyla į dešinę
        for (let k = 0; k < n; k++) {
          const m = { x: l.x + (r.x - l.x) * (k + .5) / n, y: l.y + (r.y - l.y) * (k + .5) / n };
          if (falls.some(f => Math.hypot(f.m.x - m.x, f.m.y - m.y) < seg * .9) || heads.some(h => Math.hypot(h.x - m.x, h.y - m.y) < seg * .9)) continue; // ties kriokliu ir atvertu tiltu – tarpas
          fence.push({ x: m.x, y: m.y, type, front: ny > 0, d: m.y / HH + .05 });
        }
      }
    }
    // rūko kamuoliai ant užrakintų teritorijų (atsitiktinumas pagal langelį – kiekvieną kartą tie patys)
    const road = new Set(); // ≤2 langeliai (Chebyshev) nuo atvertos salos kelio – be rūko: kelias iki tilto matosi (su 1 kaimynų debesys jį uždengdavo)
    for (const I of open) for (const q of I.road) { const [x, y] = q.split(',').map(Number); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) road.add((x + i) + ',' + (y + j)); }
    g.save(); // pirmieji 2.0.256 „vatos“ debesys – mama nori būtent šių
    for (let sum = 0; sum < N * 2; sum++) for (let x = 0; x <= sum; x++) {
      const y = sum - x; if (y >= N || x >= N || !locked(x, y) || !near(x, y, 140) || road.has(x + ',' + y)) continue;
      let h = (x * 73856093 ^ y * 19349663) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
      const p = iso(x + .5, y + .5), cid = 'world/terrain/cloud_' + (1 + (h % 8));
      if (A.img(cid)) { if ((x + y) % 2 === 0) A.draw(g, cid, p.x + (rnd() - .5) * 20, p.y + (rnd() - .5) * 8, 140 + rnd() * 50, rnd() < .5); continue; } // ChatGPT debesys (g_722)
      for (let k = 0; k < 2; k++) {
        const cx = p.x + (rnd() - .5) * 36, cy = p.y + (rnd() - .5) * 12 - 4, r = 24 + rnd() * 14;
        g.fillStyle = 'rgba(176,206,232,.35)'; g.beginPath(); g.ellipse(cx, cy + 6, r, r * .62, 0, 0, 7); g.fill();
        const gr = g.createRadialGradient(cx - r * .2, cy - r * .3, r * .1, cx, cy, r);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.65, 'rgba(250,252,255,.9)'); gr.addColorStop(1, 'rgba(240,247,255,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, r, r * .62, 0, 0, 7); g.fill();
      }
    }
    g.restore();
    this.drawSoil(g, this.soilSet('home'), box && near); // iškasta žemė – podėlyje (kas kadrą piešti 200 lysvių telefonui per sunku); virš rūko kraštų, kaip lysvės
    // Wasser-Glanz (Platzhalter ohne Textur)
    if (!pats.water) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (c.tileKind(x, y) === 'water' && near(x, y)) {
      const p = iso(x + .5, y + .5); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(p.x - 6, p.y - 2, 7, 1.4, 0, 0, 7); g.fill();
    }
    // skraidančios salos uolėta apačia: tiek pločio, kiek atrakinta sala; viršus – ties šoniniais kampais (už uolų sienelių)
    let x0 = 1e9, x1 = -1e9, ySide = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!void_(x, y)) {
      const L = iso(x, y + 1), R = iso(x + 1, y);
      if (L.x < x0) { x0 = L.x; } if (R.x > x1) { x1 = R.x; }
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!void_(x, y)) { const L = iso(x, y + 1), R = iso(x + 1, y); if (L.x === x0 || R.x === x1) ySide = Math.max(ySide, L.x === x0 ? L.y : R.y); }
    this.under = !isl && x1 > x0 ? { x: x0 - 6, y: ySide + CLIFF * .4, w: x1 - x0 + 12 } : null;
    if (box) g.restore(); else { this.st = this.tileState(); this.sig = this.terrainSig(); } // nuo ko lyginama, kas pasikeitė
    this.terrain = cv; this.tW = CW; this.tH = CH; this.dirty = false;
    function diamond(g, x, y, ins) {
      const a = iso(x + ins, y + ins), b = iso(x + 1 - ins, y + ins), cc = iso(x + 1 - ins, y + 1 - ins), d = iso(x + ins, y + 1 - ins);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(cc.x, cc.y); g.lineTo(d.x, d.y); g.closePath();
    }
    function face(g, p, q, fill) {
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.lineTo(q.x, q.y + CLIFF); g.lineTo(p.x, p.y + CLIFF * .8); g.closePath();
      g.fillStyle = fill; g.fill();
      g.strokeStyle = '#5d9a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y + .5); g.lineTo(q.x, q.y + .5); g.stroke();
    }
    function drawBridge(g, x, y) { // medinis tiltelis išilgai x (takas eina per upę); paveikslas, jei yra, kitaip piešiamas
      const im = A.img('world/terrain/bridge');
      if (im) { const p = iso(x + .5, y + .5), w = HW * 2.5, h = w * im.height / im.width; g.drawImage(im, p.x - w / 2, p.y - h * .55, w, h); return; }
      const q = (u, v) => iso(x + u, y + v), poly = (pts, fill) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fillStyle = fill; g.fill(); };
      poly([q(-.1, .22), q(1.1, .22), q(1.1, .78), q(-.1, .78)], '#b9844d');
      g.strokeStyle = '#7a4f26'; g.lineWidth = .8;
      for (let u = -.1; u <= 1.1; u += .15) { const a = q(u, .22), b = q(u, .78); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
      g.lineWidth = 2; for (const v of [.22, .78]) { const a = q(-.1, v), b = q(1.1, v); g.beginPath(); g.moveTo(a.x, a.y - 6); g.lineTo(b.x, b.y - 6); g.stroke(); for (const u of [-.1, .5, 1.1]) { const p = q(u, v); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - 7); g.stroke(); } }
    }
    function convexHull(P) { // monotone chain
      P = P.slice().sort((a, b) => a.x - b.x || a.y - b.y);
      const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), lo = [], up = [];
      for (const q of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
      for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
      return lo.slice(0, -1).concat(up.slice(0, -1));
    }
    function grad(g, y, a, b) { const gr = g.createLinearGradient(0, y - 10, 0, y + CLIFF); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; }
  };
  // dirty: viską iš naujo tik pasikeitus teritorijoms ar įkėlus paveikslą; kitaip – tik pakitę langeliai su kaimynais (keli ms)
  World.prototype.refresh = function () {
    const st = this.tileState(), old = this.st;
    if (!this.terrain || !old || this.terrainSig() !== this.sig || !A.img('world/terrain/island')) return this.buildTerrain(); // retai: atrakinta teritorija ar įkeltas paveikslas
    const ch = []; for (let i = 0; i < st.length; i++) if (st[i] !== old[i]) ch.push(i);
    if (ch.length > 40 && !this.painting) return this.buildTerrain();
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; // vienas stačiakampis visiems pakitusiems (keliant visą lysvę keičiasi 20–40 langelių iš karto – po vieną buvo lėta)
    for (const i of ch) { const x = i % this.N, y = (i - x) / this.N; u0 = Math.min(u0, x - y); u1 = Math.max(u1, x - y); v0 = Math.min(v0, x + y); v1 = Math.max(v1, x + y); }
    if (ch.length) this.buildTerrain([(u0 - 3) * HW, (v0 - 2) * HH, (u1 - u0 + 6) * HW, (v1 - v0 + 6) * HH]); // 3×3 langeliai aplink
    this.st = st; this.dirty = false;
  };
  World.prototype.terrainSig = function () { // kas keičia visą reljefą: atrakintos teritorijos ir įkelti pasaulio paveikslai
    const s = this.c.s; let k = '';
    for (const z in s.zones) if (s.zones[z]) k += z + ',';
    for (const id in A.reg) if (id.startsWith('world/')) k += A.img(id) ? 1 : 0;
    return k;
  };
  World.prototype.tileState = function () { // langelio būsena podėliui: rūšis + dirva / užimta (kuokštams)
    const c = this.c, s = c.s, soil = this.soilSet(), busy = new Set(Object.keys(s.beds)), out = [];
    for (const id in s.buildings) busy.add(s.buildings[id].x + ',' + s.buildings[id].y);
    for (const d of s.decos) busy.add(d.x + ',' + d.y);
    for (let y = 0; y < this.N; y++) for (let x = 0; x < this.N; x++) { const k = x + ',' + y; out.push((c.tileKind(x, y) || '-')[0] + (soil.has(k) ? 's' : busy.has(k) ? 'b' : '')); }
    return out;
  };
  World.prototype.moving = function () { const pl = this.place; return new Set(!pl ? [] : pl.plot ? pl.plot.map(t => t[0] + ',' + t[1]) : pl.key ? [pl.key] : []); }; // perkeliamos lysvės: visas plotas arba viena (tvenkinys, šiltnamis)
  World.prototype.soilSet = function (area) { // žemės lysvės (ne vandens), be šiuo metu perkeliamų; area – tik namų ('home') ar vienos salos
    const c = this.c, out = new Set(), mv = this.moving();
    for (const key in c.s.beds) if (!mv.has(key)) { const [x, y] = key.split(',').map(Number); if (c.tileKind(x, y) !== 'water' && (!area || c.area(x, y) === area)) out.add(key); }
    return out;
  };
  // Mamos takai ant salos paveikslo: margas smėlis paveikslo takų spalvos, akmenukai, žolės kuokšteliai pakraščiuose; jungiasi su gretimais takais, į nupieštus įsilieja
  World.prototype.ownPaths = function (g, list) {
    if (!list.length) return;
    const c = this.c, tone = this.sandCol().tone, mine = (x, y) => c.tileKind(x, y) === 'path' && c.baseKind(x, y) !== 'path', pt = (x, y) => c.tileKind(x, y) === 'path' && !c.isBridge(x, y);
    const R = new Path2D(), fade = [], cells = [];
    for (const [x, y] of list) {
      const a = iso(x + .5, y + .5); R.moveTo(a.x, a.y); R.lineTo(a.x + .01, a.y); cells.push([a.x, a.y, x * 7 + y * 13]); // taškas – ir pavienis langelis apvalus
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (pt(x + dx, y) && pt(x, y + dy) && pt(x + dx, y + dy)) { const m = iso(x + .5 + dx / 2, y + .5 + dy / 2); R.moveTo(m.x, m.y); R.lineTo(m.x + .01, m.y); } // platus takas: 2×2 vidurys (kitaip žolės skylutė)
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (c.tileKind(nx, ny) !== 'path') continue;
        const b = iso(nx + .5, ny + .5), f = mine(nx, ny) ? .5 : .32, m = [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, x * 5 + y * 11 + dx * 3 + dy];
        if (f < .5) { fade.push([a, b]); cells.push(m); } // į nupieštą taką: kraštai baigiasi ties riba, smėlis įsilieja ir išblunka
        else if (dx + dy > 0) { R.moveTo(a.x, a.y); R.lineTo(b.x, b.y); cells.push(m); }
      }
    }
    g.save(); g.lineJoin = 'round';
    for (const [m, al, w, far] of [[[.42, .62, .3], .2, 30, .5], [[.94, .82, .66], 1, 24.5, .5], [[.985, .94, .86], 1, 21.5, .85]]) { // žolės šešėlis, tamsesnis smėlio kraštas, smėlis
      g.strokeStyle = tone(m, al); g.lineWidth = w; g.lineCap = 'round'; g.stroke(R);
      g.lineCap = far < .6 ? 'butt' : 'round';
      for (const [a, b] of fade) {
        const e = { x: a.x + (b.x - a.x) * far, y: a.y + (b.y - a.y) * far }, gr = g.createLinearGradient(a.x, a.y, e.x, e.y);
        gr.addColorStop(0, tone(m, al)); gr.addColorStop(far < .6 ? .7 : .55, tone(m, al)); gr.addColorStop(1, tone(m, 0));
        g.strokeStyle = gr; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(e.x, e.y); g.stroke();
      }
    }
    const L = new Path2D(), Dk = new Path2D(); // smėlio margumas: šviesesnės ir tamsesnės dėmės be kontūrų (kaip paveiksle, ne geometrinės plytelės)
    for (const [x, y, sd] of cells) {
      let h = (sd * 2654435761) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
      for (let i = 0; i < 3; i++) { const P = i ? Dk : L, r = i ? 2.2 + rnd() * 2.2 : 5.5 + rnd() * 3, px = x + (rnd() - .5) * (i ? 12 : 5), py = y + (rnd() - .5) * (i ? 5 : 2); P.moveTo(px + r, py); P.ellipse(px, py, r, r * .55, 0, 0, 7); }
    }
    g.fillStyle = tone([1.25, 1.28, 1.25], .32); g.fill(L); g.fillStyle = tone([.88, .7, .52], .22); g.fill(Dk);
    for (const [x, y] of list) { // smėlio taškeliai ir akmenukai (pagal langelį – kiekvieną kartą tie patys)
      let h = (x * 73856093 ^ y * 83492791) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
      for (let i = 0; i < 8; i++) { const q = iso(x + .5 + (rnd() - .5) * .45, y + .5 + (rnd() - .5) * .45); g.fillStyle = i % 2 ? tone([.7, .5, .35], .5) : tone([1.5, 1.5, 1.45], .7); g.beginPath(); g.ellipse(q.x, q.y, .6 + rnd() * .5, .4 + rnd() * .25, 0, 0, 7); g.fill(); }
      for (let i = rnd() < .7 ? 1 + (rnd() < .4) : 0; i > 0; i--) {
        const q = iso(x + .5 + (rnd() - .5) * .45, y + .5 + (rnd() - .5) * .45), rx = 2.2 + rnd() * 2.2, ry = rx * (.5 + rnd() * .1), r = (rnd() - .5) * .4;
        g.fillStyle = 'rgba(110,70,20,.35)'; g.beginPath(); g.ellipse(q.x + .5, q.y + .9, rx, ry, r, 0, 7); g.fill(); // šešėlis
        g.fillStyle = '#d6cfbf'; g.strokeStyle = 'rgba(95,75,55,.7)'; g.lineWidth = .7; g.beginPath(); g.ellipse(q.x, q.y, rx, ry, r, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#eee9de'; g.beginPath(); g.ellipse(q.x - rx * .2, q.y - ry * .3, rx * .55, ry * .45, r, 0, 7); g.fill(); // šviesus viršus
      }
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { // žolės kuokšteliai užlenda ant tako krašto – kraštas gyvas, kaip paveiksle
        const id = 'world/deco/tuft' + (1 + Math.floor(rnd() * 4)), im = A.img(id); if (rnd() > .62 || !im || c.tileKind(x + dx, y + dy) === 'path') continue;
        const q = iso(x + .5 + dx * .4 + (rnd() - .5) * .3 * dy, y + .5 + dy * .4 + (rnd() - .5) * .3 * dx), r = A.reg[id], ww = 15 + rnd() * 6, hh = ww * r.h / r.w;
        g.save(); if (rnd() < .5) { g.translate(q.x, 0); g.scale(-1, 1); g.translate(-q.x, 0); }
        g.drawImage(im, q.x - ww * r.a[0], q.y - hh * r.a[1], ww, hh); g.restore();
      }
    }
    g.restore();
  };
  World.prototype.sandCol = function () { // takų smėlio spalva – iš salos paveikslo (vidurinių nupieštų takų langelių mediana)
    const isl = A.img('world/terrain/island'), c = this.c, N = this.N;
    if (this.sand && this.sand.im === isl) return this.sand;
    let rgb = [246, 205, 68];
    try {
      const pts = [], k = N / 21, sc = isl.width / (1640 * k), P = (x, y) => c.baseKind(x, y) === 'path' && !c.isBridge(x, y);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (P(x, y) && P(x + 1, y) && P(x - 1, y) && P(x, y + 1) && P(x, y - 1)) pts.push(iso(x + .5, y + .5));
      if (pts.length) {
        const cv = document.createElement('canvas'); cv.width = pts.length * 8; cv.height = 5;
        const g = cv.getContext('2d', { willReadFrequently: true });
        pts.forEach((p, i) => g.drawImage(isl, (p.x + 820 * k) * sc - 6, (p.y + 80 * k) * sc - 4, 12, 8, i * 8, 0, 8, 5));
        const d = g.getImageData(0, 0, cv.width, 5).data, av = pts.map((p, i) => { const o = [0, 0, 0]; for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 8; xx++) for (let j = 0; j < 3; j++) o[j] += d[((yy * cv.width) + i * 8 + xx) * 4 + j]; return o.map(v => v / 40); });
        rgb = [0, 1, 2].map(j => Math.round(av.map(o => o[j]).sort((a, b) => a - b)[av.length >> 1])); // mediana – ne akmuo, ne žolės kuokštas
      }
    } catch (e) { } // file:// – paveikslo taškai neprieinami: lieka numatytoji
    const tone = (m, a) => `rgba(${rgb.map((v, j) => Math.round(m[j] < 1 ? v * m[j] : v + (255 - v) * (m[j] - 1)))},${a})`; // m < 1 – tamsiau, m > 1 – šviesiau
    return this.sand = { im: isl, rgb, tone };
  };
  World.prototype.grassPatch = function (g, x, y, isl) { // nupieštas takas užsėtas: artimiausios grynos žolės gabalas iš to paties paveikslo, minkštais netaisyklingais kraštais
    const RW = 56, RH = 31, p = iso(x + .5, y + .5), gp = this.gp && this.gp.im === isl ? this.gp : (this.gp = new Map(), this.gp.im = isl, this.gp);
    let t = gp.get(x + ',' + y); // langelio gabalas paruošiamas vieną kartą (su blur – brangu)
    if (!t) { gp.set(x + ',' + y, t = document.createElement('canvas')); this.grassCut(t, x, y, isl, RW, RH); }
    g.drawImage(t, p.x - RW, p.y - RH, RW * 2, RH * 2);
  };
  World.prototype.grassCut = function (t, x, y, isl, RW, RH) {
    const c = this.c, pure = (u, v) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (c.baseKind(u + i, v + j) !== 'grass') return false; return true; };
    let src = null, bd = 1e9;
    for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d = i * i + j * j; if (d < bd && pure(x + i, y + j)) { bd = d; src = iso(x + i + .5, y + j + .5); } }
    t.width = RW * 2 * TS; t.height = RH * 2 * TS;
    const tg = t.getContext('2d'); tg.setTransform(TS, 0, 0, TS, RW * TS, RH * TS);
    let h = (x * 19349663 ^ y * 83492791) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
    if ('filter' in tg) tg.filter = `blur(${3 * TS}px)`; // minkštas kraštas
    tg.fillStyle = '#000'; tg.beginPath(); const E = 1.32; tg.moveTo(-HW * E, 0); tg.lineTo(0, -HH * E); tg.lineTo(HW * E, 0); tg.lineTo(0, HH * E); tg.closePath(); tg.fill();
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + rnd(), r = 5 + rnd() * 5; tg.beginPath(); tg.ellipse(Math.cos(a) * HW * 1.15, Math.sin(a) * HH * 1.15, r, r * .6, 0, 0, 7); tg.fill(); } // netaisyklingi kraštai
    tg.filter = 'none'; tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'source-in';
    if (src) { const k = this.N / 21, sc = isl.width / (1640 * k); tg.drawImage(isl, (src.x - RW + 820 * k) * sc, (src.y - RH + 80 * k) * sc, RW * 2 * sc, RH * 2 * sc, 0, 0, t.width, t.height); }
    else { tg.fillStyle = '#8fcf3a'; tg.fillRect(0, 0, t.width, t.height); }
  };

  // ---------- Zeichnen ----------
  World.prototype.render = function (dt) {
    this.t += dt;
    const ctx = this.ctx, c = this.c, s = c.s, cam = this.cam, now = this.t * 1000;
    const pu = this.place && this.place.uid, mv = this.moving(), AK = this.ak || (this.ak = {}), ar = k => AK[k] || (AK[k] = c.area(...k.split(',').map(Number)) || '-');
    let gk = pu + '|'; const ik = {}; // lysvės ir takai – podėlyje: pasikeitus perpiešiama ir be dirty. Namų parašas – tik namų (kasant saloje didelis namų podėlis neperpiešiamas), salų – atskirai (ik)
    for (const k in s.beds) { const a = ar(k); if (a === 'home') gk += k + ';'; else ik[a] = (ik[a] || '') + k + (mv.has(k) ? '*;' : ';'); } // perkeliamas visas plotas – salos podėlis be jo
    for (const k in s.tiles) { const a = ar(k); if (a === 'home') gk += k + s.tiles[k]; else ik[a] = (ik[a] || '') + k + s.tiles[k]; }
    for (const z in s.zones) if (s.zones[z]) gk += '|' + z; // atverta sala ar teritorija – rūkas ir tvorelė perpiešiami ir be ui (w.dirty)
    if (gk !== this.gk) { this.gk = gk; this.dirty = true; }
    if (this.dirty || !this.terrain) this.refresh();
    if (this.drag && this.place) { // tempiant prie ekrano krašto vaizdas slenka kartu – galima nunešti bet kur
      const d = this.drag, r = this.cv.getBoundingClientRect(), v = 420 * dt / cam.z;
      const ex = d.x < r.left + 44 ? -1 : d.x > r.right - 44 ? 1 : 0, ey = d.y < r.top + 150 ? -1 : d.y > r.bottom - 230 ? 1 : 0;
      if (ex || ey) { cam.x += ex * v; cam.y += ey * v; this.clamp(); this.dragPlace(); }
    }
    if (this.rv) this.revealTick(dt);
    if (this.fin) this.finaleTick(dt);
    if (this.tw) { const w = this.tw, q = Math.min(1, (w.t += dt) / w.d), e = ease(q); cam.x = w.a.x + (w.b.x - w.a.x) * e; cam.y = w.a.y + (w.b.y - w.a.y) * e; cam.z = w.a.z * Math.pow(w.b.z / w.a.z, e); this.clamp(); if (q >= 1) this.tw = null; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, this.cv.width, this.cv.height); // alfa – jei ankstesnis kadras nutrūko po save(), sodas neliktų blyškus
    const k = this.dpr * cam.z, zm = k !== this.lk; this.lk = k; // zm – mastelis kinta (artinama ar tolinama)
    ctx.setTransform(k, 0, 0, k, this.dpr * (this.W / 2 - cam.x * cam.z), this.dpr * (this.H / 2 - cam.y * cam.z));
    ctx.imageSmoothingQuality = 'high';
    // sichtbarer Ausschnitt in Weltkoordinaten (für Culling)
    const v0 = this.screenToWorld(-80, -120), v1 = this.screenToWorld(this.W + 80, this.H + 60);
    const vis = (x, y) => { const p = iso(x + .5, y + .5); return p.x > v0.x && p.x < v1.x && p.y > v0.y && p.y < v1.y; };
    const off = (x, y, w, h) => x > v1.x || x + w < v0.x || y > v1.y || y + h < v0.y, rv = this.rv;
    const nx = c.nextIsland(), IS = this.isles(nx), bk = I => I.id === nx ? 0 : rv && rv.I === I ? 1 : 2; // salos – už namų: pirma jų paveikslai, tada namai
    for (const I of [...IS].sort((a, b) => bk(a) - bk(b))) this.drawIsle(ctx, I, I.id === nx, off); // pusiau permatomos (kita, atveriama) – pirmos: atvertos dengia jas, ne matosi kiaurai
    const ui = this.under && A.img('world/terrain/underside');
    if (ui) ctx.drawImage(ui, this.under.x, this.under.y, this.under.w, this.under.w * ui.height / ui.width);
    const isl = A.img('world/terrain/island');
    if (isl) { const k = this.N / 21; ctx.drawImage(isl, -820 * k, -80 * k, 1640 * k, 1560 * k); } // paveikslas 21 mastelio // tools: scratchpad island.py – drobė x -820..820, y -80..1480
    ctx.drawImage(this.terrain, -this.tW / 2, -TM, this.tW, this.tH);
    const wf = A.img('world/terrain/waterfall');
    if (wf) for (const f of this.falls || []) { // viršus – virš upės krašto, vanduo ištempiamas žemyn, puta – natūralaus dydžio
      const w = 46, cut = .72, top = f.m.y - 9, hTop = 210, hFoam = w * wf.height * (1 - cut) / wf.width;
      ctx.drawImage(wf, 0, 0, wf.width, wf.height * cut, f.m.x - w / 2, top, w, hTop);
      ctx.drawImage(wf, 0, wf.height * cut, wf.width, wf.height * (1 - cut), f.m.x - w / 2, top + hTop - 2, w, hFoam);
    }
    const fenceDraw = f => { const im = A.img('world/terrain/fence_' + f.type); if (!im) return; const w = 42, h = w * im.height / im.width * .8; ctx.drawImage(im, f.x - w * (f.type === 'a' ? .515 : .485), f.y - h * .68, w, h); };
    for (const I of IS) if (s.zones[I.id]) { // atvertų salų žemė (dirva, takai) ir tiltai – po namų, prieš daiktus (gyvūnai eina per tiltą viršum jo)
      this.drawGround(ctx, I, ik[I.id], off);
      const d = this.deck(I), mine = rv && rv.I === I; if (off(d.x0, d.y0, d.w, d.h)) continue;
      this.drawDeck(ctx, d, mine ? (rv.t - 1.6) / 2.4 : 1);
      if (mine && rv.t >= 4 && rv.t < 4.6) for (const [fx, fy] of LAMP) A.draw(ctx, 'particles/sparkle', d.x0 + (d.fl ? 1 - fx : fx) * d.w, d.y0 + fy * d.h + 14, 56, false, Math.sin(Math.PI * (rv.t - 4) / .6)); // žibintai užsidega
    }
    for (const f of this.fence || []) if (!f.front) fenceDraw(f);
    if (this.tool) this.drawTool(ctx);
    const list = [], hits = []; this.signs = [];
    const bub = (r, x, y) => { if (r) hits.push({ t: 'bub', x, y, r, d: 1e4 + x + y }); }; // užrašai (kaina, ⏱, 💧) virš visko: bakstelėjus – jų lysvė
    const push = (depth, fn) => list.push({ d: depth, fn });
    for (const f of this.fence || []) if (f.front) push(f.d, () => fenceDraw(f));
    for (const I of IS) if (s.zones[I.id] && !(rv && rv.I === I && rv.t < 4)) { const d = this.deck(I); push(d.ta[0] + d.ta[1] - .2, () => this.drawDeck(ctx, d, 1, POST)); } // salos galo stulpas su žibintu dar kartą – daiktų eilėje: dengia augalą už tilto galo (denis lieka žemėje – gyvūnai eina ant jo; gylis – nusileidimo langelio, gyvūnai ant jo – priekyje). Namų galo – ne: jo plote eina gyvūnai paskutine lenta

    // Lysvės (Bodenebene) + Pflanzen (Objekte)
    { // lysvės stovi ten, kur jas pasistatė žaidėja (s.beds raktas „x,y“)
      const soil = this.soilSet(), mv = this.moving(); // 2026-12-07: žemės lysvės – iškasta dirva (nupiešta reljefo podėlyje); gretimos susilieja į vieną plotą su mediniu rėmu
      const emptySoil = (x, y) => soil.has(x + ',' + y) && !s.beds[x + ',' + y].plant;
      const tag = b => b.plant + (c.progress(b) >= 1 ? 1 : b.water < c.P[b.plant].water ? 2 : 3), same = (x, y, g) => soil.has(x + ',' + y) && !!s.beds[x + ',' + y].plant && tag(s.beds[x + ',' + y]) === g; // tas pats augalas ir būsena
      for (const key in s.beds) {
        const [x, y] = key.split(',').map(Number); if (!vis(x, y) || mv.has(key)) continue;
        const b = s.beds[key], water = !soil.has(key), p = water ? at(b, x, y) : iso(x + .5, y + .5), dd = water ? dep(b, x, y) + 1 : x + y + 1;
        if (water) this.drawBed(ctx, x + (b.ox || 0), y + (b.oy || 0), water, false);
        if (b.plant) push(dd, () => {
          const r = this.drawPlant(ctx, b, p.x, p.y + (water ? 6 : 2)), m = r && r.id && this.mask(r.id); // dirvoje – per vidurį pakeltos žemės
          if (r) hits.push({ t: 'bed', x, y, r, d: dd });
          const g = tag(b); // plote – vienas užrašas priekiniame kampe (kitaip 14 vienodų laikmačių kalnas), virš matomo augalo, ne kadro
          if (water || !same(x + 1, y, g) && !same(x, y + 1, g)) bub(this.bedBubble(ctx, b, p.x, (r ? r[1] + (m ? m.top * (r[3] - r[1]) : 0) : p.y - 20) - 2), x, y);
        });
        else if (cam.z > .55 && (water || !emptySoil(x + 1, y) && !emptySoil(x, y + 1))) push(dd, () => bub(this.bubble(ctx, p.x, p.y - 6, '+ Sodinti', 'go'), x, y)); // didelame plote – vienas užrašas priekiniame kampe
      }
    }
    // Gebäude
    for (const bd of c.D.buildings) {
      const st = s.buildings[bd.id]; if (!s.zones[bd.zone] || !vis(st.x, st.y)) continue;
      if (this.place && this.place.uid === 'b:' + bd.id) continue;
      const p = at(st);
      push(dep(st) + 1, () => {
        const r = this.drawBuilding(ctx, bd, st, p.x, p.y + 8, 1);
        if (st.lv) tufts(ctx, p.x, p.y + 6, (r[2] - r[0]) * .8, 3, st.x * 17 + st.y);
        hits.push({ t: 'building', id: bd.id, r, d: dep(st) + 1 });
        const note = this.buildingNote(bd.id);
        if (note && cam.z > .45) this.bubble(ctx, p.x, r[1] - 2, note.txt, note.cls);
      });
    }
    // Dekorationen
    for (const d of s.decos) {
      if (!vis(d.x, d.y) || (this.place && this.place.uid === d.uid)) continue;
      const p = at(d);
      push(dep(d) + 1, () => { const r = this.drawDeco(ctx, d.id, p.x, p.y + 6, d.flip, 1); hits.push({ t: 'deco', uid: d.uid, r, d: dep(d) + 1 }); });
    }
    // Murzės Schätze (glitzern)
    for (const t of s.treasures.spots) {
      if (!vis(t.x, t.y) || !s.zones[c.zoneAt(t.x, t.y)]) continue;
      const p = iso(t.x + .5, t.y + .5);
      push(t.x + t.y + (t.q ? 3.1 : .9), () => { const r = this.drawSparkle(ctx, p.x, p.y, now); hits.push({ t: 'treasure', x: t.x, y: t.y, r, d: t.q ? 998 : t.x + t.y + 2, q: t.q }); }); // užduoties butelis – priešais gyvūnus ir laimi bakstelėjimą (Murzė sėdi ant jo, Bruno miega prieš jį)
    }
    // Bruno und Murzė
    if (this.pets) for (const pt of this.pets.list) {
      if (pt.hidden) continue;
      push(pt.x + pt.y + .05, () => { const r = this.pets.draw(ctx, pt, now); if (r) hits.push({ t: 'pet', who: pt.who, r, d: pt.x + pt.y + 3 }); });
    }
    // kitos salos lentelė (bakstelėjus – salos langas); atveriant – dar ne
    if (nx && !rv && cam.z >= .3) {
      const I = c.Z[nx], p = iso(I.o[0] + I.w / 2, I.o[1] + I.h / 2);
      push(I.o[0] + I.o[1] + I.w + 50, () => { const r = this.lockSign(ctx, I, p.x, p.y); if (r) hits.push({ t: 'island', id: nx, r, d: 999 }); });
    }
    // Schilder gesperrter Teritorijos (atveriant salą ir per šventę – ne: dengtų statomą tiltą ir salas)
    const ct = this.toTile(cam.x, cam.y), avoid = IS.some(I => ct.x >= I.o[0] && ct.x < I.o[0] + I.w && ct.y >= I.o[1] && ct.y < I.o[1] + I.h) ? IS.map(I => this.isleBox(I)).filter(Boolean) : null; // žiūrima į salą: namų lentelė ant salos paveikslo kabotų po sala ir atrodytų kaip jos dalis
    if (!rv && !this.fin) for (const z of c.D.zones.zones) if (!s.zones[z.id]) {
      const cz = this.zoneCenter(z.id), p = iso(cz.x, cz.y);
      push(cz.x + cz.y + 50, () => { const r = this.lockSign(ctx, z, p.x, p.y, avoid); if (r) hits.push({ t: 'zone', id: z.id, r, d: 999 }); });
    }
    // Platzier-Vorschau
    if (this.place && this.place.plot) { // visas plotas: langeliai žali/raudoni, dirva vienu gabalu, augalai – naujose vietose
      const pl = this.place, [fx, fy] = pl.plot[0], T = pl.plot.map(([x, y]) => [x + pl.x - fx, y + pl.y - fy, s.beds[x + ',' + y]]);
      pl.why = c.canMovePlot(fx, fy, pl.x, pl.y); pl.ok = !pl.why;
      const D = T.map(t => t[0] + t[1]), top = Math.max(...D) + 1.01, own = this.moving(), set = new Set(T.map(t => t[0] + ',' + t[1])), E = new Path2D();
      pl.join = pl.ok && T.some(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = (x + dx) + ',' + (y + dy); return s.beds[n] && !own.has(n) && !c.constructor.SLOT_ZONES[s.beds[n].z]; })); // padėta šalia kitos lysvės – susijungs (rodoma juostoje)
      for (const [x, y] of T) for (const [dx, dy, a, b] of [[0, -1, [0, 0], [1, 0]], [1, 0, [1, 0], [1, 1]], [0, 1, [0, 1], [1, 1]], [-1, 0, [0, 0], [0, 1]]]) if (!set.has((x + dx) + ',' + (y + dy))) { const p = iso(x + a[0], y + a[1]), q = iso(x + b[0], y + b[1]); E.moveTo(p.x, p.y - 3); E.lineTo(q.x, q.y - 3); }
      push(top + .1, () => { ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 3.5 / cam.z; ctx.strokeStyle = pl.ok ? '#45b52c' : '#e0462f'; ctx.stroke(E); ctx.restore(); }); // kontūras virš augalų: ir pilnai apsodintos spalva matosi
      push(pl.ok ? Math.min(...D) + 1.01 : top, () => { // spalva – ant dirvos (po ja nesimato); netinkama vieta – virš pastato, kad raudona matytųsi
        ctx.save(); ctx.globalAlpha = pl.ok ? .85 : .55; this.drawSoil(ctx, set); ctx.globalAlpha = 1; ctx.beginPath();
        for (const [x, y] of T) { const a = iso(x, y), b = iso(x + 1, y), cc = iso(x + 1, y + 1), dd = iso(x, y + 1); ctx.moveTo(a.x, a.y - 3); ctx.lineTo(b.x, b.y - 3); ctx.lineTo(cc.x, cc.y - 3); ctx.lineTo(dd.x, dd.y - 3); ctx.closePath(); }
        ctx.fillStyle = pl.ok ? 'rgba(120,220,90,.45)' : 'rgba(240,90,70,.5)'; ctx.fill(); ctx.restore();
      });
      for (const [x, y, b] of T) if (b && b.plant) push(pl.ok ? x + y + 1.02 : top + .01 + (x + y) / 1000, () => { const q = iso(x + .5, y + .5); ctx.save(); ctx.globalAlpha = .85; this.drawPlant(ctx, b, q.x, q.y + 2); ctx.restore(); }); // raudona dirva – virš visko, tad augalai virš jos (kitaip „nugrimzta“)
    } else if (this.place) {
      const pl = this.place, p = at(pl), land = pl.kind === 'bed' && c.tileKind(pl.x, pl.y) !== 'water', qx = pl.x + (land ? 0 : pl.ox || 0), qy = pl.y + (land ? 0 : pl.oy || 0); // q – tikra (laisva) vieta, pl.x/pl.y – langelis logikai; žemės lysvė – visada langelyje
      pl.ok = pl.kind === 'bed' ? c.canPlaceBed(pl.zone, pl.x, pl.y, pl.key) : c.canPlace(pl.x, pl.y, pl.uid);
      push(dep(pl) + 1.01, () => {
        ctx.save(); ctx.beginPath(); const a = iso(qx, qy), b = iso(qx + 1, qy), cc = iso(qx + 1, qy + 1), dd = iso(qx, qy + 1);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(cc.x, cc.y); ctx.lineTo(dd.x, dd.y); ctx.closePath();
        ctx.fillStyle = pl.ok ? 'rgba(120,220,90,.45)' : 'rgba(240,90,70,.45)'; ctx.fill(); ctx.restore();
        if (pl.kind === 'bed') { ctx.save(); ctx.globalAlpha = .85; if (!land) this.drawBed(ctx, qx, qy, true, false); else this.drawSoil(ctx, new Set([pl.x + ',' + pl.y])); ctx.restore(); }
        else if (pl.kind === 'building') { const bd = c.B[pl.id]; this.drawBuilding(ctx, bd, Object.assign({}, s.buildings[pl.id], { flip: pl.flip }), p.x, p.y + 8, .8); }
        else this.drawDeco(ctx, pl.id, p.x, p.y + 6, pl.flip, .8);
      });
    }
    list.sort((a, b) => a.d - b.d);
    for (const e of list) e.fn();
    this.drawButterflies(ctx);
    // Effekte (schwebende Texte, Partikel)
    this.fx = this.fx.filter(f => (f.t += dt) < f.life);
    for (const f of this.fx) {
      const q = f.t / f.life;
      ctx.save(); ctx.globalAlpha = 1 - q * q;
      if (f.img && A.img(f.img)) { const s2 = f.size; ctx.translate(f.x + f.vx * f.t, f.y + f.vy * f.t + 40 * f.t * f.t); ctx.rotate(f.t * f.spin); ctx.drawImage(A.img(f.img), -s2 / 2, -s2 / 2, s2, s2); }
      else if (f.col) { ctx.translate(f.x + f.vx * f.t, f.y + f.vy * f.t + 120 * f.t * f.t); ctx.rotate(f.t * f.spin); ctx.fillStyle = f.col; ctx.beginPath(); ctx.ellipse(0, 0, f.r, f.r * f.k, 0, 0, 7); ctx.fill(); } // dust()
      else if (f.txt) { const M = ctx.getTransform(), e = ftext(f.txt, f.size, M.a, zm), s = M.a / e.k; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(e.cv, Math.round(M.a * f.x + M.e) - e.x * s, Math.round(M.d * (f.y - 22 * q) + M.f) - e.y * s, e.cv.width * s, e.cv.height * s); } // iš podėlio, ekrano taškais 1:1 – ryšku (artinant – ištemptas, s ≠ 1); be txt – burst() dalelė, kurios paveikslas dar kraunasi: praleidžiama
      ctx.restore();
    }
    this.hits = hits; // naktinis patamsinimas pašalintas: vakare mamai buvo sunku įžiūrėti
  };

  // ---------- Salos (2026-12-07): paveikslai, žemė, tiltai, atvėrimas, šventė ----------
  const CL = [[2.5, 7, 200], [7.5, 2.5, 180], [5.5, 10, 210], [10, 6, 170]]; // debesys virš kitos salos: vieta (langeliais nuo kilmės) ir plotis
  World.prototype.drawIsle = function (ctx, I, ghost, off) { // kita sala – pusiau permatoma po lėtai slenkančiais debesimis; atveriama – debesys išsiskiria, paveikslas ryškėja
    const r = A.reg[I.img], o = iso(I.o[0], I.o[1]); if (!r) return;
    const w = r.wu, h = w * r.h / r.w; if (off(o.x - w * r.a[0], o.y - h * r.a[1], w, h)) return; // už ekrano – nepiešiama ir nekraunama
    A.img(I.img); // salų paveikslai (4 salos + tiltas ~23 MB) laikomi: atlaisvinus po „Eiti ›“ telefone ~1 s matėsi tuščias dangus; ekrane – kraunama ir kol šmėkla dar nematoma (atveriant ji pasirodo po 4,6 s): iki pirmo piešimo paveikslas jau iššifruotas
    const rv = this.rv, t = rv ? rv.t : 0, mine = !!rv && rv.I === I, al = ghost ? .5 * (rv ? ease((t - 4.6) / 1.4) : 1) : mine ? .5 + .5 * ease((t - 4.6) / 1.4) : 1;
    if (al > 0) A.draw(ctx, I.img, o.x, o.y, w, false, al); // jokio ctx.filter – telefone lėta
    const ca = ghost ? al * 2 : mine ? 1 - ease((t - .4) / 1.6) : 0; if (ca <= 0) return;
    const m = iso(I.o[0] + I.w / 2, I.o[1] + I.h / 2), n = this.c.ISL.indexOf(I);
    CL.forEach(([u, v, cw], j) => {
      const p = iso(I.o[0] + u, I.o[1] + v), dx = Math.sin(this.t * Math.PI / 4 + j * 1.7 + n) * 30 + (mine ? Math.sign(p.x - m.x) * 60 * (1 - ca) : 0); // ±30 per 8 s; išsiskirdami – į šonus
      A.draw(ctx, 'world/terrain/cloud_' + (1 + (n * 3 + j) % 8), p.x + dx, p.y, cw, j % 2 === 1, ca);
    });
  };
  World.prototype.deck = function (I) { // tiltas: galai langeliais (ta – saloje, tb – namuose; stulpai 0,3 langelio ant žolės) ir paveikslo vieta (B, C – denis išilgai y, apverstas)
    const dx = Math.sign(I.head[0] - I.land[0]), dy = Math.sign(I.head[1] - I.land[1]);
    const ta = [I.land[0] + .5 + .2 * dx, I.land[1] + .5 + .2 * dy], tb = [I.head[0] + .5 - .2 * dx, I.head[1] + .5 - .2 * dy], a = iso(ta[0], ta[1]), b = iso(tb[0], tb[1]);
    const fl = !!dy, ax = fl ? 1 - BD.a[0] : BD.a[0], bx = fl ? 1 - BD.b[0] : BD.b[0], w = (b.x - a.x) / (bx - ax), h = (b.y - a.y) / (BD.b[1] - BD.a[1]);
    return { ta, tb, a, b, fl, w, h, x0: a.x - ax * w, y0: a.y - BD.a[1] * h };
  };
  World.prototype.drawDeck = function (ctx, d, p, q) { // p – kokia tilto dalis jau yra nuo namų pusės (0..1); q – tik ši paveikslo dalis [x0, y0, x1, y1] (stulpas)
    const im = A.img('islands/tiltas'); if (!im || p <= 0) return;
    ctx.save();
    if (p < 1) { const m = d.b.x + (d.a.x - d.b.x) * (-.1 + 1.2 * p), e = d.b.x + Math.sign(d.b.x - d.a.x) * 2000; ctx.beginPath(); ctx.rect(Math.min(m, e), d.y0 - 500, Math.abs(e - m), d.h + 1000); ctx.clip(); } // stulpai ir turėklai – kartu su lentomis po jais
    if (d.fl) { ctx.translate(2 * d.x0 + d.w, 0); ctx.scale(-1, 1); }
    if (q) ctx.drawImage(im, q[0] * im.width, q[1] * im.height, (q[2] - q[0]) * im.width, (q[3] - q[1]) * im.height, d.x0 + q[0] * d.w, d.y0 + q[1] * d.h, (q[2] - q[0]) * d.w, (q[3] - q[1]) * d.h);
    else ctx.drawImage(im, d.x0, d.y0, d.w, d.h);
    ctx.restore();
  };
  World.prototype.drawGround = function (ctx, I, sig, off) { // salos žemė (iškasta dirva, mamos takai): savas podėlis TS 1,5, perpiešiamas tik pasikeitus šios salos lysvėms ar takams
    if (!sig) return; // nieko nėra – podėlio nereikia
    const G = this.gc || (this.gc = {}), TG = 1.5, M = 40, c = this.c, g = G[I.id] || (G[I.id] = { cv: document.createElement('canvas'), w: 0 });
    if (g.sig !== sig || g.base !== this.sig) { // podėlis – tik turinio rėmo dydžio: visos salos dydžio drobė kas kadrą kainavo ~40 ms (CPU×4); this.sig – įkelti pasaulio paveikslai (dirva, kuokštai)
      const soil = this.soilSet(I.id), paths = I.cells.filter(([u, v]) => c.tileKind(u, v) === 'path'), st = new Map(), old = g.base === this.sig && g.w && g.st;
      for (const k of soil) st.set(k, 's'); for (const [u, v] of paths) st.set(u + ',' + v, 'p');
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const k of st.keys()) { const [u, v] = k.split(',').map(Number); x0 = Math.min(x0, iso(u, v + 1).x); x1 = Math.max(x1, iso(u + 1, v).x); y0 = Math.min(y0, iso(u, v).y); y1 = Math.max(y1, iso(u + 1, v + 1).y); }
      const ch = old ? [...new Set([...st.keys(), ...old.keys()])].filter(k => st.get(k) !== old.get(k)) : [];
      Object.assign(g, { sig, st, base: this.sig }); if (x0 > x1) { g.w = 0; return; }
      const x = g.cv.getContext('2d');
      if (old && ch.length <= 40 && x0 - M >= g.x0 && y0 - M >= g.y0 && x1 + M <= g.x0 + g.w && y1 + M <= g.y0 + g.h) for (const k of ch) { // telpa – tik pakitęs langelis su kaimynais (kaip namų refresh), kitaip kasant kiekviena lysvė perpiešdavo visą salą (~27 ms CPU×4)
        const [u, v] = k.split(',').map(Number), b = [(u - v - 3) * HW, (u + v - 2) * HH, 6 * HW, 6 * HH], near = (p, q) => { const a = iso(p + .5, q + .5); return a.x > b[0] - 64 && a.x < b[0] + b[2] + 64 && a.y > b[1] - 64 && a.y < b[1] + b[3] + 64; };
        x.save(); x.setTransform(TG, 0, 0, TG, -g.x0 * TG, -g.y0 * TG); x.beginPath(); x.rect(b[0], b[1], b[2], b[3]); x.clip(); x.clearRect(b[0], b[1], b[2], b[3]); // kraštai – sveiki taškai, be siūlių
        this.drawSoil(x, soil, near); this.ownPaths(x, paths.filter(([p, q]) => near(p, q))); x.restore();
      } else {
        Object.assign(g, { x0: x0 - M, y0: y0 - M, w: x1 - x0 + 2 * M, h: y1 - y0 + 2 * M });
        g.cv.width = Math.ceil(g.w * TG); g.cv.height = Math.ceil(g.h * TG); // naujas dydis išvalo drobę
        x.setTransform(TG, 0, 0, TG, -g.x0 * TG, -g.y0 * TG);
        this.drawSoil(x, soil); this.ownPaths(x, paths);
      }
    }
    if (g.w && !off(g.x0, g.y0, g.w, g.h)) ctx.drawImage(g.cv, g.x0, g.y0, g.w, g.h);
  };
  // atvėrimas (§9): sala jau atverta ir išsaugota; čia – tik vaizdas. Bakstelėjus – iškart pabaiga; done() – visada ir tik vieną kartą (prieš jį s.isl.r[id] = 1)
  World.prototype.reveal = function (id, done) {
    let once = false; const fin = () => { if (once) return; once = true; this.c.s.isl.r[id] = 1; if (done) done(); };
    this.revealEnd(); // ankstesnė – iškart iki galo
    const I = this.c.Z[id];
    if (!I || !I.island) return fin();
    if (!this.anim) { this.fitZone(id); return fin(); } // be animacijų – iškart vaizdas į salą
    const d = this.deck(I), m = iso((d.ta[0] + d.tb[0]) / 2, (d.ta[1] + d.tb[1]) / 2); let hw = Math.abs(d.b.x - m.x) + 96, hh = Math.abs(d.b.y - m.y) + 64; // tilto vidurys; matosi namų kraštas ir visa sala
    for (const [u, v] of [[0, 0], [I.w, 0], [0, I.h], [I.w, I.h]]) { const p = iso(I.o[0] + u, I.o[1] + v); hw = Math.max(hw, Math.abs(p.x - m.x)); hh = Math.max(hh, Math.abs(p.y - m.y) + (u || v ? 0 : 200)); } // + orientyrai virš galinio kampo
    this.rv = { I, t: 0, k: 0, done: fin };
    this.glide({ x: m.x, y: m.y, z: Math.min(this.maxZ, Math.max(this.minZ, Math.min(this.W / (2.1 * hw), (this.H - 200) / (2.1 * hh)))) }, 1.2);
  };
  World.prototype.revealTick = function (dt) {
    const r = this.rv, t = r.t += dt;
    while (r.k < 7 && t >= 1.6 + r.k * .4) { // kas 0,4 s – dulkės ir žiburėliai ties naujausia lenta
      const d = this.deck(r.I), q = Math.max(0, Math.min(1, -.1 + .2 * r.k)), x = d.tb[0] + (d.ta[0] - d.tb[0]) * q - .5, y = d.tb[1] + (d.ta[1] - d.tb[1]) * q - .5;
      this.dust(x, y, 'wood'); this.burst(x, y, 'particles/sparkle', 3); r.k++;
    }
    if (t >= 8.2 && !r.z) { r.z = 1; this.glide(this.fitView(this.zoneBox(r.I.id)), .8); } // ne 6 s (§9): Bruno ir Murzė dar bėga per tiltą – langas jų neuždengia
    if (t >= 9) this.revealEnd();
  };
  World.prototype.revealEnd = function () { const r = this.rv; if (!r) return; this.rv = null; this.fitZone(r.I.id); r.done(); };
  World.prototype.finale = function () { // §9 pabaiga: ~6 s fejerverkai virš kiekvienos atvertos salos; vaizdas atitolinamas – matosi visos
    const L = this.c.ISL.filter(I => this.c.s.zones[I.id]); if (!L.length) return;
    this.fin = { t: 0, k: 0, L }; this.clamp();
    const b = this.bounds(); if (this.anim) this.glide({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: this.minZ }, 1.5);
  };
  World.prototype.finaleTick = function (dt) {
    const f = this.fin; f.t += dt;
    for (; f.k * .15 < Math.min(f.t, 6); f.k++) { // kas 0,15 s – pliūpsnis vis kitoje saloje; dalelės tokio dydžio, kad matytųsi ir iš toli
      const I = f.L[f.k % f.L.length], [x, y] = I.cells[Math.floor(Math.random() * I.cells.length)];
      this.burst(x, y - 1, f.k % 2 ? 'particles/blossom' : 'particles/sparkle', 9, Math.max(1, 3 / this.cam.z));
    }
    if (f.t > 6) this.fin = null;
  };
  // Įrankio režimas: švelnus kontūras, kur galima kasti / tiesti takus, ir langelis po pirštu (žalias – pavyks, baltas – jau padaryta, raudonas – negalima)
  World.prototype.drawTool = function (ctx) {
    const c = this.c, s = c.s, z = this.cam.z; let zk = '';
    for (const k in s.zones) if (s.zones[k]) zk += k + ',';
    if (!this.editP || this.editP.k !== zk) { // ribos tarp redaguojamų ir kitų langelių – vienas Path2D, perskaičiuojamas tik atrakinus teritoriją
      const P = new Path2D(), ed = (x, y) => c.canEdit(x, y) && !!c.tileKind(x, y);
      for (const [x, y] of c.cells()) if (ed(x, y)) for (const [dx, dy, a, b] of [[0, -1, [0, 0], [1, 0]], [1, 0, [1, 0], [1, 1]], [0, 1, [0, 1], [1, 1]], [-1, 0, [0, 0], [0, 1]]]) {
        if (ed(x + dx, y + dy)) continue;
        const p = iso(x + a[0], y + a[1]), q = iso(x + b[0], y + b[1]); P.moveTo(p.x, p.y); P.lineTo(q.x, q.y);
      }
      this.editP = { k: zk, P };
    }
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(40,70,10,.22)'; ctx.lineWidth = 4 / z; ctx.stroke(this.editP.P);
    ctx.setLineDash([7 / z, 6 / z]); ctx.strokeStyle = 'rgba(255,255,235,.75)'; ctx.lineWidth = 1.6 / z; ctx.stroke(this.editP.P); ctx.setLineDash([]);
    const h = this.painting && this.hover;
    if (h) {
      const st = this.toolState(h.x, h.y), a = iso(h.x, h.y), b = iso(h.x + 1, h.y), q = iso(h.x + 1, h.y + 1), d = iso(h.x, h.y + 1);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(q.x, q.y); ctx.lineTo(d.x, d.y); ctx.closePath();
      ctx.fillStyle = st === 'ok' ? 'rgba(205,255,135,.55)' : st === 'done' ? 'rgba(255,255,255,.3)' : 'rgba(250,110,90,.5)'; ctx.fill();
      ctx.strokeStyle = st === 'ok' ? 'rgba(40,120,10,.5)' : st === 'no' ? 'rgba(150,35,25,.45)' : 'rgba(60,60,40,.25)'; ctx.lineWidth = 4.5 / z; ctx.stroke(); // tamsus kraštas – matosi ir ant žolės
      ctx.strokeStyle = st === 'no' ? 'rgba(255,225,215,.95)' : 'rgba(255,255,240,.95)'; ctx.lineWidth = 2 / z; ctx.stroke();
    }
    ctx.restore();
  };
  World.prototype.toolState = function (x, y) { // 'ok' – įrankis čia suveiks, 'done' – jau taip yra, 'no' – negalima
    const c = this.c, s = c.s, K = c.constructor, t = this.tool, kind = c.tileKind(x, y), b = s.beds[x + ',' + y], occ = c.occupied(x, y), ed = c.canEdit(x, y);
    if (t === 'dig') return b && !K.SLOT_ZONES[b.z] ? 'done' : ed && kind === 'grass' && !occ && s.coins >= K.DIG_COST ? 'ok' : 'no';
    if (t === 'path') return ed && kind === 'path' ? 'done' : ed && kind === 'grass' && !b && occ !== 'building' ? 'ok' : 'no';
    if (b) return !b.plant && !K.SLOT_ZONES[b.z] ? 'ok' : 'no';
    return ed && kind === 'path' ? 'ok' : ed && kind === 'grass' ? 'done' : 'no';
  };

  function tufts(ctx, x, y, w, n, seed) { // kuokštai priekiniame daikto krašte – daiktas „įaugęs“ į žolę
    const ids = ['tuft1', 'tuft2', 'tuft3', 'tuft4']; let h = (seed * 2654435761) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n * 2 - 1 + (rnd() - .5) * .25, id = 'world/deco/' + ids[Math.floor(rnd() * 4)];
      const im = A.img(id); if (!im) continue;
      const r = A.reg[id], ww = w * (.24 + rnd() * .08), hh = ww * r.h / r.w, px = x + t * w * .44, py = y + (1 - Math.abs(t)) * w * .2 - w * .03;
      ctx.drawImage(im, px - ww * r.a[0], py - hh * r.a[1], ww, hh);
    }
  }
  function ground(ctx, x, y, w, alpha, v) { // išmintos žemės dėmė po pastatu, minkštais kraštais į žolę – pastatas „įaugęs“ į vietą
    if (A.draw(ctx, 'world/terrain/base_' + (1 + v % 3), x, y, w * 1.3, false, alpha)) return; // ChatGPT pamatas; v – pagal pastatą, ne vietą (tempiant nemirguliuoja)
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.translate(x, y); ctx.scale(1, .5);
    const r = w / 2, g = ctx.createRadialGradient(0, 0, r * .15, 0, 0, r);
    g.addColorStop(0, 'rgba(190,146,88,.55)'); g.addColorStop(.55, 'rgba(176,138,80,.35)'); g.addColorStop(.8, 'rgba(120,140,50,.15)'); g.addColorStop(1, 'rgba(120,140,50,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore();
  }
  function shadow(ctx, x, y, w, a) { // minkštas šešėlis po daiktu: elipsė su gradientu (be filter – greita telefone)
    ctx.save(); ctx.translate(x + 2, y + 2); ctx.scale(1, .45);
    const r = w / 2, gr = ctx.createRadialGradient(0, 0, r * .2, 0, 0, r);
    gr.addColorStop(0, `rgba(67,80,43,${a || .28})`); gr.addColorStop(1, 'rgba(67,80,43,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore();
  }
  World.prototype.drawButterflies = function (ctx) {
    const c = this.c, t = this.t, L = c.D.zones.zones.filter(z => c.s.zones[z.id]).slice(0, 3).map((z, i) => ['obw'[i % 3], z.id]);
    for (const I of c.ISL) if (c.s.zones[I.id]) { if (I.id === 'sala_siltnamis') L.push(['g', I.id], ['g', I.id]); else L.push(['obw'[L.length % 3], I.id]); } // atvertose salose – po drugelį, Šiltnamio – du auksiniai
    L.forEach(([col, zid], i) => {
      const id = 'world/fx/butterfly_' + col, im = A.img(id); if (!im) return;
      const cz = this.zoneCenter(zid), c0 = iso(cz.x, cz.y), k = .13 + i % 3 * .04, ph = i * 2.1;
      const x = c0.x + Math.sin(t * k * 2 + ph) * 90 + Math.sin(t * k * 5.3) * 18, y = c0.y - 30 + Math.sin(t * k * 3 + ph) * 40 + Math.sin(t * 2.2 + ph) * 4;
      const r = A.reg[id], w = 18, h = w * r.h / r.w, f = .35 + .65 * Math.abs(Math.sin(t * 11 + ph)); // sparnų plasnojimas
      ctx.save(); ctx.translate(x, y); ctx.scale(f * (Math.cos(t * k * 2 + ph) < 0 ? -1 : 1), 1); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
    });
  };
  World.prototype.drawBed = function (ctx, x, y, water, locked) {
    const p = iso(x + .5, y + .5);
    if (!water && !locked) { A.draw(ctx, 'world/terrain/base_' + (4 + (Math.round(x) * 7 + Math.round(y) * 13) % 3), p.x, p.y + 3, 90); shadow(ctx, p.x, p.y + 4, 68); }
    const id = water ? (locked && A.has('world/terrain/lilypad_locked') ? 'world/terrain/lilypad_locked' : 'world/terrain/lilypad') : locked ? 'world/terrain/bed_locked' : 'world/terrain/bed';
    if (A.draw(ctx, A.has(id) ? id : 'world/terrain/bed', p.x, p.y, water ? 58 : 64, false, locked && !id.endsWith('_locked') ? .5 : 1)) return;
    // Platzhalter-Lysvė: Holzrahmen + Erde (prozedural)
    ctx.save();
    const d = (ins, dy) => { const a = iso(x + ins, y + ins), b = iso(x + 1 - ins, y + ins), cc = iso(x + 1 - ins, y + 1 - ins), e = iso(x + ins, y + 1 - ins); ctx.beginPath(); ctx.moveTo(a.x, a.y + dy); ctx.lineTo(b.x, b.y + dy); ctx.lineTo(cc.x, cc.y + dy); ctx.lineTo(e.x, e.y + dy); ctx.closePath(); };
    if (water) { ctx.fillStyle = locked ? 'rgba(80,160,80,.35)' : '#5aa845'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 20, 9, 0, .3, Math.PI * 2 - .1); ctx.lineTo(p.x, p.y); ctx.fill(); ctx.restore(); return; }
    if (locked) { d(.1, 0); ctx.setLineDash([3, 2]); ctx.strokeStyle = 'rgba(110,70,30,.7)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = 'rgba(120,80,40,.18)'; ctx.fill(); ctx.restore(); return; }
    d(.06, 2); ctx.fillStyle = '#7a4a24'; ctx.fill();
    d(.06, 0); ctx.fillStyle = '#b07a45'; ctx.fill();
    d(.15, 0); ctx.fillStyle = '#6b4226'; ctx.fill();
    ctx.strokeStyle = 'rgba(60,35,15,.35)'; ctx.lineWidth = .7;
    for (let i = 1; i < 4; i++) { const a = iso(x + .15 + i * .175, y + .2), b = iso(x + .15 + i * .175, y + .8); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.restore();
  };
  // Iškastos žemės plotai: viena dirvos dėmė per visas gretimas lysves (be siūlių), aplink – žemas medinis rėmas, kaip pakeltos lysvės.
  // Viskas surenkama į kelis Path2D ir piešiama keliais kvietimais; dažniausiai – į reljefo podėlį (buildTerrain), kas kadrą tik perkeliama lysvė.
  World.prototype.drawSoil = function (ctx, set, vis) {
    if (!set.size) return;
    const RISE = 3, T = 5.5, has = (x, y) => set.has(x + ',' + y), P = () => new Path2D();
    const soil = P(), wS = P(), wE = P(), seam = P(), foot = P(), back = P(), rim = P(), ridge = P(), groove = P(), cD = P(), cB = P(), cL = P(), pL = P(), pR = P(), pC = P();
    const line = (Q, a, b, dy) => { Q.moveTo(a.x, a.y + dy); Q.lineTo(b.x, b.y + dy); }, oval = (Q, x, y, rx, ry) => { Q.moveTo(x + rx, y); Q.ellipse(x, y, rx, ry, 0, 0, 7); };
    for (const key of set) {
      const [x, y] = key.split(',').map(Number); if (vis && !vis(x, y)) continue;
      const A0 = iso(x, y), B0 = iso(x + 1, y), C0 = iso(x + 1, y + 1), D0 = iso(x, y + 1), n = !has(x, y - 1), e = !has(x + 1, y), s = !has(x, y + 1), w = !has(x - 1, y);
      soil.moveTo(A0.x, A0.y - RISE); soil.lineTo(B0.x, B0.y - RISE); soil.lineTo(C0.x, C0.y - RISE); soil.lineTo(D0.x, D0.y - RISE); soil.closePath();
      for (const [open, a, b, W] of [[e, B0, C0, wE], [s, D0, C0, wS]]) if (open) { // priekinės sienelės (pietų šviesesnė, rytų – šešėlyje)
        W.moveTo(a.x, a.y - T); W.lineTo(b.x, b.y - T); W.lineTo(b.x, b.y + 1.5); W.lineTo(a.x, a.y + 1.5); W.closePath();
        line(seam, a, b, -1); line(foot, a, b, 2.8); line(rim, a, b, -T);
      }
      if (n) { line(back, A0, B0, -RISE); line(rim, A0, B0, -T); }
      if (w) { line(back, A0, D0, -RISE); line(rim, A0, D0, -T); }
      for (let i = 0; i < 3; i++) { const f = (i + .5) / 3, a = iso(x + f, y), b = iso(x + f, y + 1); line(ridge, a, b, -RISE - .8); line(groove, a, b, -RISE + 2.4); } // vagos išilgai y – gretimose lysvėse susijungia į ilgas eiles
      let h = (x * 92837111 ^ y * 689287499) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
      for (let i = 0; i < 4; i++) { const q = iso(x + .12 + rnd() * .76, y + .12 + rnd() * .76), r = 1.2 + rnd() * 1.1; oval(cD, q.x + .5, q.y - RISE + .7, r, r * .6); oval(cB, q.x, q.y - RISE, r, r * .62); oval(cL, q.x - r * .3, q.y - RISE - r * .25, r * .45, r * .25); } // grumstai
      for (const [open, q] of [[n && w, A0], [n && e, B0], [e && s, C0], [w && s, D0]]) if (open) { // kampų stulpeliai
        const t = q.y - T - 2.6; pL.rect(q.x - 2.1, t, 2.1, q.y + 1.5 - t); pR.rect(q.x, t, 2.1, q.y + 1.5 - t);
        pC.moveTo(q.x - 2.1, t); pC.lineTo(q.x, t - 1.05); pC.lineTo(q.x + 2.1, t); pC.lineTo(q.x, t + 1.05); pC.closePath();
      }
    }
    const tex = A.img('world/terrain/soil');
    if (tex && (!this.soilPat || this.soilPat.im !== tex)) { this.soilPat = ctx.createPattern(tex, 'repeat'); this.soilPat.im = tex; this.soilPat.setTransform && this.soilPat.setTransform(new DOMMatrix().scale(96 / tex.width)); }
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(38,52,8,.3)'; ctx.lineWidth = 3.6; ctx.stroke(foot);      // šešėlis žolėje prie sienelių
    ctx.fillStyle = '#b5743d'; ctx.fill(wS); ctx.fillStyle = '#82491f'; ctx.fill(wE);
    ctx.strokeStyle = 'rgba(60,30,10,.5)'; ctx.lineWidth = .7; ctx.stroke(seam);       // dvi lentos
    ctx.fillStyle = tex ? this.soilPat : '#6e4224'; ctx.fill(soil);
    ctx.save(); ctx.clip(soil);
    ctx.strokeStyle = 'rgba(28,12,3,.42)'; ctx.lineWidth = 9; ctx.stroke(back);       // galinis rėmas meta šešėlį į žemę
    if (!tex) {
      ctx.strokeStyle = 'rgba(150,100,58,.9)'; ctx.lineWidth = 4.4; ctx.stroke(ridge);  // vagų keteros
      ctx.translate(0, -1.5); ctx.strokeStyle = 'rgba(200,150,98,.45)'; ctx.lineWidth = 1.1; ctx.stroke(ridge); ctx.translate(0, 1.5); // šviesa ant keterų
      ctx.strokeStyle = 'rgba(36,16,5,.65)'; ctx.lineWidth = 1.6; ctx.stroke(groove);   // vagos
      ctx.fillStyle = 'rgba(35,16,5,.5)'; ctx.fill(cD); ctx.fillStyle = '#93603a'; ctx.fill(cB); ctx.fillStyle = 'rgba(214,160,104,.75)'; ctx.fill(cL);
    }
    ctx.restore();
    ctx.strokeStyle = '#4a250c'; ctx.lineWidth = 4.4; ctx.stroke(rim);               // lentos briauna: tamsus kontūras, medis, šviesus kraštas
    ctx.strokeStyle = '#c98c4d'; ctx.lineWidth = 2.9; ctx.stroke(rim);
    ctx.translate(0, -.75); ctx.strokeStyle = 'rgba(255,214,150,.85)'; ctx.lineWidth = .9; ctx.stroke(rim); ctx.translate(0, .75);
    ctx.fillStyle = '#a86a33'; ctx.fill(pL); ctx.fillStyle = '#6f3c16'; ctx.fill(pR); ctx.strokeStyle = 'rgba(55,25,6,.8)'; ctx.lineWidth = .5; ctx.stroke(pL); ctx.stroke(pR);
    ctx.fillStyle = '#efbf84'; ctx.fill(pC); ctx.stroke(pC);
    ctx.restore();
  };
  World.prototype.drawPlant = function (ctx, b, x, y) {
    const c = this.c, p = c.P[b.plant], st = c.stage(b), n = p.growthStages.length, id = `plants/${p.id}/stage${st + 1}`;
    const tree = p.type === 'tree'; // medžio šaknų kauburys platesnis už lysvę – mažiau ir aukščiau, kad augtų lysvės viduje
    const yy = tree ? y - 7 : y, sw = Math.sin(this.t * (tree ? 1.1 : 1.6) + x * .37 + y * .21) * (tree ? .02 : .035);
    ctx.save(); ctx.translate(x, yy); ctx.rotate(sw); ctx.translate(-x, -yy);
    const r = A.draw(ctx, id, x, yy, (A.reg[id] && A.reg[id].wu || 64) * (tree ? .8 : 1));
    ctx.restore();
    if (r) { r.id = id; return r; } // id – matomai daliai (mask)
    if (st === 0) { // Saat: drei Erdhäufchen
      ctx.fillStyle = '#4a2d17'; for (const dx of [-9, 0, 9]) { ctx.beginPath(); ctx.ellipse(x + dx, y - 6 + Math.abs(dx) / 3, 3, 1.6, 0, 0, 7); ctx.fill(); }
      return [x - 14, y - 12, x + 14, y];
    }
    const sz = 16 + 26 * st / (n - 1);
    return A.placeholder(ctx, x, y - 4, sz, sz, { icon: `plants/${p.id}/icon`, emoji: p.emoji, id, iconScale: .9, fill: 'rgba(255,255,255,.25)' });
  };
  World.prototype.mask = function (id) { // matoma paveikslo dalis: maža alfa kaukė (32 px, alfa > 60 – tiksliausia tankiame plote); file:// – null, tada visas kadras
    const M = this.masks || (this.masks = {}); if (id in M) return M[id];
    const im = A.img(id); if (!im) return null;
    let m = null;
    try {
      const W = 32, T = 60, h = Math.ceil(W * im.height / im.width), cv = document.createElement('canvas'); cv.width = W; cv.height = h;
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, W, h);
      const d = g.getImageData(0, 0, W, h).data, a = new Uint8Array(W * h); for (let i = 0; i < W * h; i++) a[i] = d[i * 4 + 3] > T;
      const i = a.indexOf(1); m = { w: W, h, a, top: i < 0 ? 1 : Math.floor(i / W) / h }; // top – viršutinė matoma eilutė (užrašui)
    } catch (e) { }
    return M[id] = m;
  };
  World.prototype.drawBuilding = function (ctx, bd, st, x, y, alpha) {
    const L = st.lv || 0;
    if (!L) { // Bauplatz
      ctx.save(); ctx.globalAlpha = .9 * alpha;
      const r = A.placeholder(ctx, x, y, 44, 40, { icon: `buildings/${bd.id}/icon`, emoji: bd.emoji, id: `buildings/${bd.id}/lv1`, fill: 'rgba(255,240,200,.4)', iconScale: .7 });
      ctx.restore(); return r;
    }
    let id = null;
    for (const lv of bd.levelArt) if (lv <= L && A.has(`buildings/${bd.id}/lv${lv}`)) id = `buildings/${bd.id}/lv${lv}`;
    const w = 64 * bd.size[0] * 1.3 * (1 + .03 * (L - 1));
    if (id) { ground(ctx, x, y - 3, (A.reg[id].wu || w) * 1.05, alpha, bd.id.length);shadow(ctx, x, y - 2, (A.reg[id].wu || w) * .75, .3); const r = A.draw(ctx, id, x, y, A.reg[id].wu ? A.reg[id].wu * (1 + .03 * (L - 1)) : w, st.flip, alpha); if (r) return r; }
    return A.placeholder(ctx, x, y, w * .8, w * .8, { icon: `buildings/${bd.id}/icon`, emoji: bd.emoji, id: `buildings/${bd.id}/lv1`, iconScale: .75 });
  };
  World.prototype.drawDeco = function (ctx, id, x, y, flip, alpha) {
    const wid = `decorations/${id}/world`, d = this.c.DEC[id];
    if (A.img(wid)) shadow(ctx, x, y - 2, (A.reg[wid].wu || 48) * .65, .25 * (alpha == null ? 1 : alpha));
    const r = A.draw(ctx, wid, x, y, A.reg[wid] && A.reg[wid].wu || 48, flip, alpha);
    return r || A.placeholder(ctx, x, y, 34, 34, { icon: `decorations/${id}/icon`, emoji: d.emoji, id: wid });
  };
  World.prototype.drawSparkle = function (ctx, x, y, now) {
    const tw = .6 + .4 * Math.sin(now / 250 + x);
    if (A.draw(ctx, 'particles/sparkle', x, y, 26 * tw)) return [x - 16, y - 30, x + 16, y + 4];
    ctx.save(); ctx.translate(x, y - 12); ctx.rotate(now / 900);
    ctx.fillStyle = `rgba(255,240,140,${tw})`; ctx.shadowColor = '#fff6b0'; ctx.shadowBlur = 8;
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 3 : 9 * tw; ctx.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r); } ctx.fill();
    ctx.restore();
    return [x - 16, y - 28, x + 16, y + 4];
  };
  World.prototype.zoneCenter = function (zid) {
    const I = this.c.Z[zid]; if (I && I.island) return { x: I.o[0] + I.w / 2, y: I.o[1] + I.h / 2 }; // salos rombo centras
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < this.N; y++) for (let x = 0; x < this.N; x++) if (this.c.zoneAt(x, y) === zid) { sx += x + .5; sy += y + .5; n++; }
    return { x: sx / n, y: sy / n };
  };
  // lentelės ant debesų (ChatGPT g_731): kremo plotas tekstui [x0, y0, x1, y1] paveikslo dalimis ir plotis/aukštis
  const SIGN = { 1: [.199, .348, .819, .672, 2.153], 2: [.114, .35, .882, .755, 2.112], 3: [.126, .648, .874, .926, 1.219], 4: [.097, .248, .9, .868, 2.026], 5: [.105, .339, .892, .864, 1.958], 6: [.169, .439, .823, .762, 1.951] };
  World.prototype.lockSign = function (ctx, z, x, y, avoid) { // avoid – salų paveikslų stačiakampiai, ant kurių lentelė nepiešiama
    if (this.photo) return null; // nuotraukoje – be lentelių
    const c = this.c, isl = !!z.island, ok = !isl && c.s.level >= z.unlockLevel; // sala (kita): atsiveria tik per salų grandinę
    // 2026-12-06: didesnė, aiški lentelė (mama sakė – sunkiai skaitoma); užrakintos – 4 rūšys pakaitomis, atrakinamos – švytinčios
    const k = Math.max(1, .9 / this.cam.z); // nutolinus – lentelė nemažėja tiek, kad būtų neįskaitoma
    const i = isl ? c.ISL.indexOf(z) : c.D.zones.zones.indexOf(z), sid = ok ? (i % 2 ? 5 : 6) : 1 + i % 4, im = A.img('world/sign_' + sid), f = SIGN[sid];
    ctx.save(); ctx.textAlign = 'center';
    const t1 = (im ? '' : ok ? '🔓 ' : '🔒 ') + z.name, t2 = isl ? 'atsivers atlikus užduotis' : ok ? `Atkurti: 🪙 ${z.cost}  ⭐ ${z.stars}` : `atsirakina ${z.unlockLevel} lygyje`;
    ctx.font = '800 13px Baloo, sans-serif'; const w1 = ctx.measureText(t1).width; ctx.font = '800 10px Baloo, sans-serif';
    const tw = Math.max(w1, ctx.measureText(t2).width);
    let w = tw + 22, h = 38;
    if (im) { w = Math.max(140, (tw + 12) / ((f[2] - f[0]) * .9), 27 / (f[3] - f[1]) * f[4]); h = w / f[4]; } // tekstas telpa kremo plote
    // rodoma tik visa (ne nukirsta krašte, ne po viršutine juosta ar mygtukais) ir neužlendanti ant kitos lentelės ar salos (avoid); visos teritorijos – „Žemėlapyje“
    const lo = this.screenToWorld(4, Math.min(200, this.H * .25)), hi = this.screenToWorld(this.W - 4 - (this.W < 700 ? 70 : 0), this.H - 110);
    const box = [x - w / 2 * k, y - h * k, x + w / 2 * k, y];
    if (box[0] < lo.x || box[2] > hi.x || box[1] < lo.y || box[3] > hi.y || this.signs.concat(avoid || []).some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) { ctx.restore(); return null; }
    this.signs.push(box);
    ctx.translate(x, y); ctx.scale(k, k);
    if (im) {
      ctx.drawImage(im, -w / 2, -h, w, h);
      const cx = -w / 2 + (f[0] + f[2]) / 2 * w, cy = -h + (f[1] + f[3]) / 2 * h;
      ctx.font = '800 13px Baloo, sans-serif'; ctx.fillStyle = '#5a3517'; ctx.fillText(t1, cx, cy - 1);
      ctx.font = '800 10px Baloo, sans-serif'; ctx.fillStyle = ok ? '#2f7a1a' : '#8a5426'; ctx.fillText(t2, cx, cy + 11);
      ctx.restore(); return box;
    }
    ctx.fillStyle = 'rgba(60,35,15,.3)'; A.rr(ctx, -w / 2, -h + 3, w, h, 10); ctx.fill();
    ctx.fillStyle = ok ? '#4f9a2a' : '#8a5426'; A.rr(ctx, -w / 2, -h, w, h, 10); ctx.fill();
    ctx.strokeStyle = ok ? '#d9f7b8' : '#f3cf8e'; ctx.lineWidth = 2; A.rr(ctx, -w / 2 + 2, -h + 2, w - 4, h - 4, 8); ctx.stroke();
    ctx.font = '800 13px Baloo, sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(t1, 0, -h + 17);
    ctx.font = '800 10px Baloo, sans-serif'; ctx.fillStyle = '#fff2d6'; ctx.fillText(t2, 0, -h + 31);
    ctx.restore();
    return [x - w / 2 * k, y - h * k, x + w / 2 * k, y];
  };
  World.prototype.bubble = function (ctx, x, y, txt, cls, frac) {
    if (this.cam.z < .45 || this.photo) return null; // nuotraukoje – be užrašų
    ctx.save(); ctx.font = '800 8px Baloo, "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(txt).width + (frac != null ? 30 : 10), h = 13, x0 = x - w / 2, y0 = y - h - 4;
    ctx.fillStyle = cls === 'go' ? '#5fb236' : cls === 'ok' ? '#f0ffe4' : cls === 'buy' ? 'rgba(255,248,230,.92)' : '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
    A.rr(ctx, x0, y0, w, h, 6.5); ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.beginPath(); ctx.moveTo(x - 3, y0 + h); ctx.lineTo(x, y0 + h + 3.5); ctx.lineTo(x + 3, y0 + h); ctx.fill();
    if (cls === 'ok') { ctx.strokeStyle = '#5fb236'; ctx.lineWidth = 1.2; A.rr(ctx, x0, y0, w, h, 6.5); ctx.stroke(); }
    ctx.fillStyle = cls === 'go' ? '#fff' : '#5a3517';
    ctx.fillText(txt, frac != null ? x0 + 4 + ctx.measureText(txt).width / 2 : x, y0 + 9.5);
    if (frac != null) { const bx = x0 + w - 24; ctx.fillStyle = '#e6dcc8'; A.rr(ctx, bx, y0 + 5, 20, 3.5, 1.7); ctx.fill(); ctx.fillStyle = '#6cc43a'; A.rr(ctx, bx, y0 + 5, Math.max(2, 20 * frac), 3.5, 1.7); ctx.fill(); }
    ctx.restore();
    return [x0, y0, x0 + w, y0 + h + 4];
  };
  World.prototype.bedBubble = function (ctx, b, x, y) {
    const c = this.c, p = c.P[b.plant], pr = c.progress(b);
    if (pr >= 1) return this.bubble(ctx, x, y, `${p.emoji} ×${p.harvestYield} ✔`, 'ok');
    if (this.cam.z > .7) return this.bubble(ctx, x, y, (b.water < p.water ? '💧 ' : '⏱ ') + fmtT(c.remaining(b)), '', pr);
  };
  World.prototype.buildingNote = function (id) {
    const c = this.c, s = c.s;
    if (!c.lv(id)) return s.level >= c.B[id].unlockLevel ? { txt: '🔨 Statyti', cls: 'go' } : null;
    if (id === 'avilys' && c.honey() >= 1) return { txt: `🍯 ×${Math.floor(c.honey())}`, cls: 'ok' };
    if (id === 'dirbtuves' && s.craft) return s.gt >= s.craft.t0 + s.craft.dur ? { txt: c.itemInfo(c.REC[s.craft.r].out).emoji + ' paruošta ✔', cls: 'ok' } : { txt: '⏱ ' + fmtT(s.craft.t0 + s.craft.dur - s.gt), cls: '' };
    if (id === 'turgelis') return { txt: `Turgelis · ${s.orders.length} užs.`, cls: '' };
    return null;
  };
  function fmtT(sec) { sec = Math.ceil(sec); if (sec < 60) return sec + ' s'; if (sec < 3600) return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); const h = Math.floor(sec / 3600); return h + ' val. ' + Math.floor(sec % 3600 / 60) + ' min.'; }
  World.fmtT = fmtT;

  // Effekte
  // skraidantis tekstas („-5 🪙“, „💧💧“): kas kadrą rasterizuoti spalvotą emoji su blėstančiu globalAlpha lėta (Windows – ~25 ms kadrui),
  // todėl kiekvienas skirtingas tekstas (ir dydis, ekrano mastelis k = dpr × z) vieną kartą nupiešiamas į mažą drobę su alpha 1; seniausi išmetami
  const FT = new Map(), EMO = /(\p{Extended_Pictographic}[\uFE0F\u200D\u{1F3FB}-\u{1F3FF}\p{Extended_Pictographic}]*)/u; // emoji su odos spalva ir ZWJ sekos – vienas gabalas
  if (typeof document !== 'undefined' && document.fonts) document.fonts.addEventListener('loadingdone', () => FT.clear()); // Baloo įsikėlė vėliau – be jo nupiešti tekstai netinka
  function ftext(txt, size, k, zm) {
    const b = txt + '|' + size, key = b + '|' + k.toFixed(2); let e = FT.get(key);
    if (!e && zm) for (const v of FT.values()) if (v.b === b && Math.abs(k / v.k - 1) < .25) e = v; // artinant ar tolinant tinka ir kito mastelio (ištempiamas ≤25 %) – ne nauja drobė kas kadrą
    if (e) { FT.delete(e.key); FT.set(e.key, e); return e; } // naujausias – gale
    const cv = document.createElement('canvas'), F = `700 ${size}px Baloo, "Segoe UI Emoji", sans-serif`, p = 3; // p – brūkšnys (1,5) ir glotninimas
    let g = cv.getContext('2d'); g.font = F; g.textAlign = 'center';
    const m = g.measureText(txt), half = m.width / 2, x = Math.ceil((Math.max(m.actualBoundingBoxLeft || 0, half) + p) * k), y = Math.ceil((Math.max(m.actualBoundingBoxAscent || 0, size) + p) * k);
    cv.width = x + Math.ceil((Math.max(m.actualBoundingBoxRight || 0, half) + p) * k); cv.height = y + Math.ceil((Math.max(m.actualBoundingBoxDescent || 0, size * .3) + p) * k);
    g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, x, y); // dydžio keitimas atstatė būseną; (x, y) – teksto taškas (centras, bazinė linija) sveikais taškais
    g.font = F; g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = 'rgba(70,40,10,.8)'; g.fillStyle = '#fff'; let tx = -half;
    for (const s of txt.split(EMO)) if (s) { if (!EMO.test(s)) g.strokeText(s, tx, 0); g.fillText(s, tx, 0); tx += g.measureText(s).width; } // spalvotas emoji kontūro neturi (strokeText jį tik nupiešia antrą kartą), o Windows (COLR) tai kainavo ~3 kartus daugiau
    FT.set(key, e = { cv, x, y, k, b, key });
    if (FT.size > 64) FT.delete(FT.keys().next().value);
    return e;
  }
  World.prototype.floatText = function (tx, ty, txt, size) { const p = iso(tx + .5, ty + .5); this.fx.push({ x: p.x, y: p.y - 24, txt, size: size || 11, t: 0, life: 1.4 }); };
  World.prototype.burst = function (tx, ty, img, n, k = 1) { // k – mastelis (šventė iš toli)
    if (!this.anim) return;
    const p = iso(tx + .5, ty + .5);
    for (let i = 0; i < (n || 6); i++) this.fx.push({ x: p.x, y: p.y - 12 * k, img, size: (7 + Math.random() * 5) * k, vx: (Math.random() - .5) * 50 * k, vy: (-30 - Math.random() * 30) * k, spin: (Math.random() - .5) * 8, t: 0, life: 1 });
  };
  World.prototype.dust = function (tx, ty, kind) { // kasant – žemės grumsteliai, tiesiant taką – akmenukai, užsėjant – žoliukės (be paveikslų)
    if (!this.anim) return;
    const p = iso(tx + .5, ty + .5), C = { dig: ['#7a4824', '#5a3318', '#9c6a3e'], path: ['#e9dfca', '#cfc3a9', '#b8a98c'], grass: ['#7cc443', '#5aa52e', '#a8dc5c'], wood: ['#c98c4d', '#a86a33', '#7a4f26'] }[kind] || ['#d8c8a8'];
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * 6.28, sp = 18 + Math.random() * 26;
      this.fx.push({ x: p.x + Math.cos(a) * 9, y: p.y + Math.sin(a) * 4.5 - 2, vx: Math.cos(a) * sp, vy: -28 - Math.random() * 30, col: C[i % C.length], r: kind === 'grass' ? 2 + Math.random() : 1 + Math.random() * 1.3, k: kind === 'grass' ? .32 : .75, spin: (Math.random() - .5) * 14, t: 0, life: .45 + Math.random() * .2 });
    }
  };

  // ---------- Eingabe: Tippen, Ziehen, Zwei-Finger-Zoom, Mausrad ----------
  World.prototype.bindInput = function () {
    const cv = this.cv, P = this.pointers;
    let start = null, pinch = null;
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.tw = null;
      if (this.rv) { this.revealEnd(); start = null; return; } // atvėrimo animacija: bakstelėjimas – iškart pabaiga (ir nieko daugiau)
      if (P.size === 1) {
        const st = start = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false, tool: !!this.tool };
        const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, h = this.place || this.tool ? null : this.pick(sx, sy, true); // tik perkeliami daiktai – gyvūnas prieš būdą netrukdo; įrankio režime nieko nepakelia
        if (this.tool) { this.painting = true; this.hoverAt(sx, sy); } // langelis po pirštu paryškinamas (drawTool)
        if (h && this.onPress) this.onPress(h); // perkėlimo režime daiktas paimamas vos prisilietus
        if (h && !this.place && this.onHold) st.hold = setTimeout(() => { // ilgas paspaudimas – pastatas (ir turgelis, būdos, kurių bakstelėjimas atidaro meniu), dekoracija ar lysvė pakyla tempti
          if (start === st && !st.moved && P.size === 1 && this.onHold(h)) { navigator.vibrate && navigator.vibrate(25); this.grabAt(st, sx, sy); }
        }, 550);
        this.grabAt(st, sx, sy);
      }
      if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; if (start) { start.moved = true; start.grab = null; start.pinch = true; clearTimeout(start.hold); } this.drag = null; this.painting = false; } // po dviejų pirštų likęs pirštas nebekasa
    });
    cv.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId)) return;
      P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (P.size === 2 && pinch) {
        const [a, b] = [...P.values()], r = this.cv.getBoundingClientRect(), mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
        this.zoomAt(mx, my, pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d);
        this.cam.x -= ((a.x + b.x) / 2 - pinch.mx) / this.cam.z; this.cam.y -= ((a.y + b.y) / 2 - pinch.my) / this.cam.z; pinch.mx = (a.x + b.x) / 2; pinch.my = (a.y + b.y) / 2; this.clamp(); // dviem pirštais – ir slinkti (įrankio režime vienas pirštas kasa)
      } else if (start && P.size === 1) {
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.hypot(dx, dy) > 8) { start.moved = true; clearTimeout(start.hold); }
        if (start.moved && start.grab && this.place) { this.drag = { x: e.clientX, y: e.clientY, g: start.grab }; this.dragPlace(); }
        else if (start.moved && this.tool && this.onTool && !start.pinch) { // įrankis: vedant pirštu kasama / tiesiamas takas per visus langelius po pirštu
          const r = cv.getBoundingClientRect(), a = start.lp || [start.x, start.y], n = Math.ceil(Math.hypot(e.clientX - a[0], e.clientY - a[1]) / Math.min(6, 8 * this.cam.z)); // greitas brūkštelėjimas – ir tarpiniai langeliai
          for (let i = start.lp ? 1 : 0; i <= n; i++) {
            const t = this.hoverAt(a[0] + (e.clientX - a[0]) * i / (n || 1) - r.left, a[1] + (e.clientY - a[1]) * i / (n || 1) - r.top), l = start.lt;
            if (l && l.x === t.x && l.y === t.y) continue;
            if (l && l.x !== t.x && l.y !== t.y) this.onTool(t.x, l.y, true); // įstrižai per kampą – pirma šalia, kad takas / lysvė nenutrūktų
            this.onTool(t.x, t.y, true); start.lt = t;
          }
          start.lp = [e.clientX, e.clientY];
        }
        else if (start.moved && (!start.tool || start.pinch)) { this.cam.x = start.cx - dx / this.cam.z; this.cam.y = start.cy - dy / this.cam.z; this.clamp(); } // kasti pradėjęs pirštas kameros nestumia ir užsidarius įrankiui (brūkšnio viduryje atsidarė langas)
      }
    });
    const up = e => {
      if (!P.has(e.pointerId)) return;
      P.delete(e.pointerId);
      if (P.size < 2) pinch = null;
      this.drag = null;
      if (P.size === 1 && start) { const [q] = [...P.values()]; start.x = q.x; start.y = q.y; start.cx = this.cam.x; start.cy = this.cam.y; } // po dviejų pirštų – slenka toliau be šuolio
      if (P.size === 0) { this.painting = false; this.hover = null; }
      if (P.size === 0 && start) {
        clearTimeout(start.hold);
        if (!start.moved && !start.grab) { const r = this.cv.getBoundingClientRect(); this.tap(e.clientX - r.left, e.clientY - r.top); }
        start = null;
      }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.tw = null; const r = cv.getBoundingClientRect(); this.zoomAt(e.clientX - r.left, e.clientY - r.top, this.cam.z * Math.pow(1.0015, -e.deltaY)); }, { passive: false });
  };
  World.prototype.zoomAt = function (sx, sy, z) {
    this.clamp(); // ribos (minZ) – ir ką tik atvertai salai
    const before = this.screenToWorld(sx, sy);
    this.cam.z = Math.max(this.minZ, Math.min(this.maxZ, z));
    const after = this.screenToWorld(sx, sy);
    this.cam.x += before.x - after.x; this.cam.y += before.y - after.y; this.clamp();
  };
  World.prototype.grabAt = function (st, sx, sy) { // pirštas ant perkeliamo daikto? – įsimenam poslinkį ir tempsim jį
    const pl = this.place; if (!pl) return;
    const w = this.screenToWorld(sx, sy), p = at(pl), t = this.toTile(w.x, w.y);
    const on = pl.plot && pl.plot.some(([x, y]) => x + pl.x - pl.plot[0][0] === Math.floor(t.x) && y + pl.y - pl.plot[0][1] === Math.floor(t.y)); // didelį plotą galima paimti už bet kurio langelio
    if (on || Math.abs(w.x - p.x) < 64 && w.y > p.y - 130 && w.y < p.y + 40) st.grab = { ox: w.x - p.x, oy: w.y - p.y };
  };
  World.prototype.moveTo = function (t) { // daiktas laisvai, be langelių žingsnio: langelis (x, y) – zonai ir užimtumui, poslinkis (ox, oy) – akiai
    const c = this.c, I = c.ISL.find(I => c.s.zones[I.id] && t.x >= I.o[0] && t.x < I.o[0] + I.w && t.y >= I.o[1] && t.y < I.o[1] + I.h), o = I ? I.o : [0, 0], w = I ? I.w : this.N, h = I ? I.h : this.N; // virš atvertos salos – jos ribose, kitaip – namų
    const pl = this.place, cx = Math.max(o[0], Math.min(o[0] + w - .01, t.x)), cy = Math.max(o[1], Math.min(o[1] + h - .01, t.y)), x = Math.floor(cx), y = Math.floor(cy);
    pl.ox = Math.round((cx - x - .5) * 100) / 100; pl.oy = Math.round((cy - y - .5) * 100) / 100;
    if (x !== pl.x || y !== pl.y) { pl.x = x; pl.y = y; this.onTap({ t: 'placeTile', x, y }); }
  };
  World.prototype.dragPlace = function () { // daiktas po pirštu (su paėmimo poslinkiu)
    const d = this.drag, pl = this.place; if (!d || !pl) return;
    const r = this.cv.getBoundingClientRect(), w = this.screenToWorld(d.x - r.left, d.y - r.top);
    this.moveTo(this.toTile(w.x - d.g.ox, w.y - d.g.oy));
  };
  World.prototype.hoverAt = function (sx, sy) { const w = this.screenToWorld(sx, sy), t = this.toTile(w.x, w.y); return this.hover = { x: Math.floor(t.x), y: Math.floor(t.y) }; }; // langelis po pirštu (įrankiui)
  World.prototype.tap = function (sx, sy) {
    const w = this.screenToWorld(sx, sy);
    if (this.place) return this.moveTo(this.toTile(w.x, w.y));
    const h = this.pick(sx, sy);
    if (this.tool && this.onTool) { // įrankis – langeliui po pirštu; augalas ar užrašas – savo lysvei. Kasant bakstelėta tuščia lysvė atsidaro kaip visada (sodinti), užaugęs – nuimamas
      const t = this.toTile(w.x, w.y), on = (h.t === 'bed' || h.t === 'tile') && !!this.c.s.beds[h.x + ',' + h.y];
      return on && this.tool === 'dig' ? this.onTap(h) : this.onTool(on ? h.x : Math.floor(t.x), on ? h.y : Math.floor(t.y), false);
    }
    this.onTap(h);
  };
  World.prototype.pick = function (sx, sy, movable) { // kas po pirštu: daiktas, lysvė ar langelis (movable – tik pastatai/dekoracijos/lysvės)
    const w = this.screenToWorld(sx, sy), t = this.toTile(w.x, w.y), tx = Math.floor(t.x), ty = Math.floor(t.y);
    const pad = 4 / this.cam.z;
    const opaque = h => { // augalas – tik ten, kur jis tikrai nupieštas, ne visas 64×86 kadras (tankiame plote kadrai dengia 2–3 eiles)
      const m = h.t === 'bed' && h.r.id && this.mask(h.r.id); if (!m) return true;
      const u = (w.x - h.r[0]) / (h.r[2] - h.r[0]), v = (w.y - h.r[1]) / (h.r[3] - h.r[1]);
      return u >= 0 && u < 1 && v >= 0 && v < 1 && !!m.a[Math.floor(v * m.h) * m.w + Math.floor(u * m.w)];
    };
    let hit = this.hits.filter(h => (!movable || h.t === 'building' || h.t === 'deco') && w.x >= h.r[0] - pad && w.x <= h.r[2] + pad && w.y >= h.r[1] - pad && w.y <= h.r[3] + pad && opaque(h)).sort((a, b) => b.d - a.d)[0];
    // lysvė po pirštu laimi prieš ant jos atsidūrusį gyvūną ar daiktą (mamai buvo sunku nuimti derlių), bet ne prieš augalą, kurio lapai ar žiedas po pirštu
    // vandens lelija gali būti pastumta iki pusės langelio – imam tą, kurios plotas po pirštu (artimiausią); žemės lysvė visada piešiama langelyje
    const S = this.c.s.beds; let bx = tx, by = ty, best = 1;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const o = S[(tx + i) + ',' + (ty + j)]; if (!o) continue;
      const f = this.c.tileKind(tx + i, ty + j) === 'water' ? 1 : 0, ex = Math.abs(t.x - tx - i - .5 - f * (o.ox || 0)), ey = Math.abs(t.y - ty - j - .5 - f * (o.oy || 0));
      if (ex < .5 && ey < .5 && ex + ey < best) { best = ex + ey; bx = tx + i; by = ty + j; }
    }
    const b = S[bx + ',' + by], onBed = best < 1;
    if (hit && hit.t === 'bub') hit = { t: 'tile', x: hit.x, y: hit.y }; // užrašas virš lysvės (🪙 600, + Sodinti) priklauso savo lysvei, ne tai, ant kurios nupieštas
    else if (hit && hit.t === 'bed' && onBed && (!b.plant || this.c.progress(b) >= 1) && (hit.x !== bx || hit.y !== by) && this.c.tileKind(bx, by) !== 'water') hit = null; // tuščia lysvė ar užaugęs augalas po pirštu laimi prieš kaimyno lapus (užaugusį nuimame, ne atidarome kaimyno kortelę): tankiame plote užaugę augalai užstoja laisvus langelius
    else if (hit && onBed && hit.t !== 'zone' && hit.t !== 'island' && hit.t !== 'bed' && !hit.q) hit = b && b.plant ? { t: 'bed', x: bx, y: by } : null;
    return hit || { t: 'tile', x: bx, y: by };
  };

  window.SodasWorld = World;
})();
