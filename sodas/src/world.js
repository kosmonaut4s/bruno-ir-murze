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
  const WL = [[.125, .145], [.79, .82]], WP = [0, 0, .2, .4], BDS = { // platūs salų tiltai (ChatGPT 2026-12-09): denio galai; žibintai WL ir salos galo stulpai WP – bendri
    'islands/tiltas_ukis': { a: [.13, .23], b: [.846, .69] }, 'islands/tiltas_siltnamis': { a: [.133, .234], b: [.862, .73] },
    'islands/tiltas_vaismedziai': { a: [.13, .22], b: [.86, .715] }, 'islands/tiltas_turgus': { a: [.15, .23], b: [.875, .7] } };
  const ease = q => (q = Math.max(0, Math.min(1, q)), q * q * (3 - 2 * q));

  // ---------- Kamera ----------
  World.prototype.resize = function () {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * (this.dq || 1), r = this.cv.getBoundingClientRect(); // dq – raiškos mažinimas, kai telefonas nespėja (main.js)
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
    for (const I of this.isles()) { const r = this.isleBox(I); if (r) { b.x0 = Math.min(b.x0, r[0]); b.x1 = Math.max(b.x1, r[2]); } } // šonų salų paveikslas platesnis už langelius – nutolinus telpa visas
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
    const isl = this.islImg(); // salos kūnas + žaidimo nupieštas vanduo (žr. islImg)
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
        if (c.isBridge(x, y)) { if (isl) { bridges.push([x, y]); continue; } diamond(g, x, y, 0); g.fillStyle = pats.water || '#5fb9e3'; g.fill(); bridges.push([x, y]); }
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
      const lawn = null; // 2026-12-08: mamai vientisa žolė nedera prie salos paveikslo – išjungta (tekstūra world/terrain/lawn lieka) // vientisa žolė be nupieštų gėlių – tas pats laukas kaip takų: kraštai lygūs, į salos paveikslą įsilieja
      if (lawn) {
        const L = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const kd = c.tileKind(x, y); if (kd && kd !== 'water' && !c.isBridge(x, y) && near(x, y, 200)) L.push([x, y]); }
        const lp = g.createPattern(lawn, 'repeat'), s = 4 / lawn.width; lp.setTransform(new DOMMatrix([HW * s, HH * s, -HW * s, HH * s, 0, 0])); // 1 kartojimas = 4×4 langeliai, guli ant žemės
        this.blob(g, L, [[.42, lp, .2]]);
      } else for (const [x, y] of sown) this.grassPatch(g, x, y, isl);
      { const a = iso(0, 0), b = iso(N, 0), q = iso(N, N), d = iso(0, N); g.save(); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(q.x, q.y); g.lineTo(d.x, d.y); g.closePath(); g.clip(); } // ištrypta žemė ir takai – tik salos viršuje (prie krašto išlįsdavo už jo ir nebuvo kuo ištrinti)
      const dirt = A.img('world/terrain/island_dirt'); // ištrypta žemė aplink pastatus – žolė „žino“, kad čia stovi namas
      if (dirt) {
        const k = this.N / 21, sc = dirt.width / (1640 * k), dp = g.createPattern(dirt, 'no-repeat'); dp.setTransform(new DOMMatrix([1 / sc, 0, 0, 1 / sc, -820 * k, -80 * k]));
        for (const id in c.s.buildings) {
          const b = c.s.buildings[id], z = c.Z[c.zoneAt(b.x, b.y)]; if (!b.lv || !z || z.island || !near(b.x, b.y, 260)) continue;
          const C = [[b.x, b.y], [b.x + 1, b.y], [b.x, b.y + 1]]; if ((b.sc || 1) > 1.15) C.push([b.x + 1, b.y + 1], [b.x - 1, b.y], [b.x, b.y - 1]); // priekis (durys) į žiūrovą
          this.blob(g, C.filter(([u, v]) => c.tileKind(u, v) === 'grass' || c.tileKind(u, v) === 'path'), [[.58, dp, .1]]);
        }
      }
      this.ownPaths(g, paths.filter(([x, y]) => c.baseKind(x, y) !== 'path'));
      g.restore();
    }
    { // žolės kuokštai, gėlytės, akmenukai – pseudoatsitiktinai pagal langelį, ne ant lysvių/pastatų/takų
      const busy = new Set(Object.keys(c.s.beds));
      for (const id in c.s.buildings) { const b = c.s.buildings[id]; busy.add(b.x + ',' + b.y); }
      for (const d of c.s.decos) busy.add(d.x + ',' + d.y);
      const SC = [['tuft1', 22], ['tuft2', 22], ['tuft3', 20], ['tuft4', 20], ['tuft1', 18], ['tuft3', 18], ['tuft2', 20], ['tuft4', 18], ['stones', 18], ['fern', 26]]; // be gėlyčių – mamai atrodė nerealistiškai (2026-12-08);
      const fogNear = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (locked(x + i, y + j)) return true; return false; }; // prie rūko – lieka podėlyje: gyvas kuokštas būtų nupieštas ant debesų
      const tl = this.tufts = []; // siūbuojantys kuokštai – ne podėlyje, o kas kadrą (drawTufts); sąrašas visada visas, net perpiešiant tik dalį
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const kind = c.tileKind(x, y), z = c.Z[c.zoneAt(x, y)] || {}; if (!kind || kind === 'water' || kind === 'path' || c.isBridge(x, y) || busy.has(x + ',' + y) || x === N - 1 || y === N - 1) continue; // ne ant salos krašto lapų
        let h = (x * 92837111 ^ y * 689287499) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
        if (rnd() > .42) continue;
        const [nm, w] = SC[Math.floor(rnd() * SC.length)], id = 'world/deco/' + nm, im = A.img(id); if (!im) continue;
        const p = iso(x + .25 + rnd() * .5, y + .25 + rnd() * .5), r = A.reg[id], ww = w * (.9 + rnd() * .25), hh = ww * r.h / r.w, fl = rnd() < .5; // rnd() tvarka – ta pati, kitaip visi kuokštai persikeltų
        if (this.anim && nm !== 'stones' && !fogNear(x, y) && !(z.tint && parseInt(z.tint.slice(7) || '0', 16) > 0x22)) { tl.push([p.x, p.y, id, ww, hh, fl ? -1 : 1, nm === 'daisy' || nm === 'buttercup' || nm === 'bell']); if (!this.lod) continue; } // ryškiai nudažytose teritorijose – po atspalviu, podėlyje; nutolinus (lod) – podėlyje, bet sąraše lieka (gėlytės – bitėms)
        if (!near(x, y)) continue;
        g.save(); if (fl) { g.translate(p.x, 0); g.scale(-1, 1); g.translate(-p.x, 0); }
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
    A.unmip(cv); this.terrain = cv; this.tW = CW; this.tH = CH; this.dirty = false;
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
    const s = this.c.s; let k = this.anim ? (this.lod ? 'l' : 'a') : ''; // animacijos: siūbuojantys kuokštai – ne podėlyje (nutolinus – podėlyje, bet sąraše: gėlytės – bitėms)
    for (const z in s.zones) if (s.zones[z]) k += z + ',';
    for (const id in A.reg) if (id.startsWith('world/')) k += A.img(id) ? 1 : 0;
    return k;
  };
  World.prototype.tileState = function () { // langelio būsena podėliui: rūšis + dirva / užimta (kuokštams)
    const c = this.c, s = c.s, soil = this.soilSet(), busy = new Set(Object.keys(s.beds)), out = [];
    const bld = new Map(); for (const id in s.buildings) { const o = s.buildings[id]; if (o.lv) bld.set(o.x + ',' + o.y, 'B' + (o.sc || 1)); else busy.add(o.x + ',' + o.y); } // pastatas – ištrypta žemė (ir jos dydis) podėlyje
    for (const d of s.decos) busy.add(d.x + ',' + d.y);
    for (let y = 0; y < this.N; y++) for (let x = 0; x < this.N; x++) { const k = x + ',' + y; out.push((c.tileKind(x, y) || '-')[0] + (soil.has(k) ? (s.beds[k] && s.beds[k].fence ? 'f' : 's') : bld.get(k) || (busy.has(k) ? 'b' : ''))); }
    return out;
  };
  World.prototype.moving = function () { const pl = this.place; return new Set(!pl ? [] : pl.plot ? pl.plot.map(t => t[0] + ',' + t[1]) : pl.key ? [pl.key] : []); }; // perkeliamos lysvės: visas plotas arba viena (tvenkinys, šiltnamis)
  World.prototype.soilSet = function (area) { // žemės lysvės (ne vandens), be šiuo metu perkeliamų; area – tik namų ('home') ar vienos salos
    const c = this.c, out = new Set(), mv = this.moving();
    for (const key in c.s.beds) if (!mv.has(key)) { const [x, y] = key.split(',').map(Number); if (c.tileKind(x, y) !== 'water' && (!area || c.area(x, y) === area)) out.add(key); }
    return out;
  };
  // Mamos takai ant salos paveikslo: margas smėlis paveikslo takų spalvos, akmenukai, žolės kuokšteliai pakraščiuose; jungiasi su gretimais takais, į nupieštus įsilieja
  // Lygus laukas: kiekvienas langelis – gauso dėmė (σ ≈ .45 langelio, izometrijoje), suma kerpama ties lygiais → minkšti banguoti kraštai; kiekvienam lygiui – savo užpildas
  World.prototype.blob = function (g, cells, layers, S = 1) { // S – taškų tankis vienetui (salos paveikslui – jo mastelis)
    if (!cells.length) return;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of cells) { const a = iso(x, y + 1), b = iso(x + 1, y), q = iso(x, y), d = iso(x + 1, y + 1); x0 = Math.min(x0, a.x); x1 = Math.max(x1, b.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, d.y); }
    x0 -= 24; y0 -= 12; x1 += 24; y1 += 12;
    const W = Math.ceil((x1 - x0) * S), H = Math.ceil((y1 - y0) * S); if (W < 2 || H < 2 || W * H > 6e6) return; // shortcut: drobė ~1 px/iso vnt.; per didelė – nepiešiama
    const m = document.createElement('canvas'); m.width = W; m.height = H; const mx = m.getContext('2d', { willReadFrequently: true });
    mx.setTransform(S * HW, S * HH, -S * HW, S * HH, -x0 * S, -y0 * S); mx.globalCompositeOperation = 'lighter';
    const gr = mx.createRadialGradient(0, 0, 0, 0, 0, 1.35); // exp(-r²/0.405)
    for (const [r, v] of [[0, 1], [.2, .906], [.4, .674], [.6, .411], [.8, .206], [1, .085], [1.2, .029], [1.35, 0]]) gr.addColorStop(r / 1.35, `rgba(255,255,255,${v})`);
    mx.fillStyle = gr;
    for (const [x, y] of cells) { mx.save(); mx.translate(x + .5, y + .5); mx.beginPath(); mx.arc(0, 0, 1.35, 0, 7); mx.fill(); mx.restore(); }
    const src = mx.getImageData(0, 0, W, H).data;
    for (const [T, fill, B = .04] of layers) { // B – kraštinės juostos plotis (žolei – platus, įsilieja į paveikslą)
      const o = document.createElement('canvas'); o.width = W; o.height = H; const ox = o.getContext('2d'), im = ox.createImageData(W, H), d = im.data;
      for (let i = 3; i < d.length; i += 4) { const v = src[i] / 255, a = (v - T + B) / (2 * B); d[i] = a <= 0 ? 0 : a >= 1 ? 255 : 255 * a * a * (3 - 2 * a); } // smoothstep – kraštas be laiptelių
      ox.putImageData(im, 0, 0); ox.globalCompositeOperation = 'source-in'; ox.setTransform(S, 0, 0, S, -x0 * S, -y0 * S); ox.fillStyle = fill; ox.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.drawImage(o, x0, y0, x1 - x0, y1 - y0);
    }
  };
  World.prototype.islImg = function () { // 2.0.320: salos paveikslas – tik kūnas su tuščia veja; upę ir tvenkinį čia nupiešia žaidimas tomis pačiomis dangomis
    const im = A.img('world/terrain/island'), wt = A.img('world/terrain/water_top'); if (!im) return null;
    if (this.ic && this.ic.im === im && this.ic.wt === wt) return this.ic.cv;
    if (!wt) return im; // vandens tekstūra dar nepakrauta – kitame kadre
    const c = this.c, N = this.N, k = N / 21, sc = im.width / (1640 * k), cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
    const g = cv.getContext('2d'); g.drawImage(im, 0, 0); g.setTransform(sc, 0, 0, sc, 820 * k * sc, 80 * k * sc);
    const W = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (c.tileKind(x, y) === 'water' || c.isBridge(x, y)) { W.push([x, y]); if (y === N - 1) W.push([x, y + 1], [x, y + 2]); if (x === N - 1) W.push([x + 1, y], [x + 2, y]); } // upė išteka per kraštą – į nupieštą krioklį
    const hs = (x, y, i) => { const v = Math.sin(x * 127.1 + y * 311.7 + i * 74.7) * 43758.5453; return v - Math.floor(v) - .5; }; for (const [x, y] of W.slice()) W.push([x + hs(x, y, 1) * .8, y + hs(x, y, 2) * .8]); // antras taškas su poslinkiu – krantas banguotas, ne laiptuotas
    const e = .25, a = iso(-e, -e), b = iso(N + e, -e), q = iso(N + e, N + e), d = iso(-e, N + e); g.save(); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(q.x, q.y); g.lineTo(d.x, d.y); g.closePath(); g.clip(); // tik salos viršus
    const wp = g.createPattern(wt, 'repeat'), s = 3 / wt.width; wp.setTransform(new DOMMatrix([HW * s, HH * s, -HW * s, HH * s, 0, 0])); // 1 kartojimas = 3×3 langeliai, guli ant žemės
    this.blob(g, W, [[.26, 'rgba(58,96,30,.45)', .1], [.36, '#cdb27a', .03], [.42, '#a8875a', .02], [.46, wp, .025]], sc); // drėgna žolė, smėlio krantas, tamsesnė briauna, vanduo
    g.restore(); this.ic = { im, wt, cv }; this.terrain = null; this.wk = null; return cv; // reljefas ir vandens kaukė – iš naujo
  };
  World.prototype.reWater = function () { clearTimeout(this.rwT); this.rwT = setTimeout(() => { this.ic = null; this.dirty = true; }, 300); }; // mama kasė vandenį – salos paveikslą perpiešiam, kai nustoja vesti pirštu
  World.prototype.ownPaths = function (g, list) {
    if (!list.length) return;
    const c = this.c, tone = this.sandCol().tone, pt = (x, y) => c.tileKind(x, y) === 'path' && !c.isBridge(x, y);
    const dirt = A.img('world/terrain/island_dirt'); let dp = null;
    if (dirt) { const k = this.N / 21, sc = dirt.width / (1640 * k); dp = g.createPattern(dirt, 'no-repeat'); dp.setTransform(new DOMMatrix([1 / sc, 0, 0, 1 / sc, -820 * k, -80 * k])); } // tas pats salos vaizdas be žolės: takas atidengia žemę
    const F = new Set(), add = (x, y) => F.add(x + ',' + y); // lauko langeliai: patys takai + kaimynai iki 2 (dalinis perpiešimas – kraštas toks pat kaip pilname)
    for (const [x, y] of list) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (pt(x + dx, y + dy) || c.isBridge(x + dx, y + dy)) add(x + dx, y + dy);
    g.save();
    const all = [...F].map(k => k.split(',').map(Number)), by = {};
    for (const [x, y] of all) { const v = c.isBridge(x, y) ? 'p' : c.pathOf(x, y) || 'p'; (by[v] = by[v] || []).push([x, y]); }
    this.blob(g, all, [[.40, tone([.78, .62, .45], 1)]]); // bendras žemės kraštas visiems takams
    for (const v in by) { // kiekviena rūšis – savo užpildas; akmenukai/žvyras/plokštės/drožlės – kartojama tekstūra (~2 langeliai)
      let f = dp || tone([.985, .94, .86], 1);
      if (v !== 'p') { const im = A.img('world/terrain/path_' + v); if (im) { f = g.createPattern(im, 'repeat'); const s = 2 / im.width; f.setTransform(new DOMMatrix([HW * s, HH * s, -HW * s, HH * s, 0, 0])); } }
      this.blob(g, by[v], [[.60, f]]);
    }
    for (const [x, y] of list) { // smėlio taškeliai ir akmenukai (pagal langelį – kiekvieną kartą tie patys)
      if (c.pathOf(x, y) && c.pathOf(x, y) !== 'p') continue; // kitos rūšys – tekstūroje jau yra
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
    const isl = this.islImg(), c = this.c, N = this.N;
    if (this.sand && this.sand.im === isl) return this.sand;
    let rgb = [246, 205, 68]; // senų nupieštų takų mediana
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
    if (rgb[1] > rgb[0]) rgb = [246, 205, 68]; // naujoje saloje takai nenupiešti – mediana būtų žolė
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
    this.skyStep(dt);
    const ctx = this.ctx, c = this.c, s = c.s, cam = this.cam, now = this.anim ? this.t * 1000 : 0; // be animacijų – ir žvaigždutės nemirga
    const pu = this.place && this.place.uid, mv = this.moving(), AK = this.ak || (this.ak = {}), ar = k => AK[k] || (AK[k] = c.area(...k.split(',').map(Number)) || '-');
    let gk = pu + '|'; const ik = {}; // lysvės ir takai – podėlyje: pasikeitus perpiešiama ir be dirty. Namų parašas – tik namų (kasant saloje didelis namų podėlis neperpiešiamas), salų – atskirai (ik)
    for (const k in s.beds) { const a = ar(k), f = s.beds[k].fence ? 'f' : ''; if (a === 'home') gk += k + f + ';'; else ik[a] = (ik[a] || '') + k + f + (mv.has(k) ? '*;' : ';'); } // perkeliamas visas plotas – salos podėlis be jo
    for (const k in s.tiles) { const a = ar(k); if (a === 'home') gk += k + s.tiles[k]; else ik[a] = (ik[a] || '') + k + s.tiles[k]; }
    for (const z in s.zones) if (s.zones[z]) gk += '|' + z; // atverta sala ar teritorija – rūkas ir tvorelė perpiešiami ir be ui (w.dirty)
    if (gk !== this.gk) { this.gk = gk; this.dirty = true; }
    if (this.anim && (this.lod ? cam.z > .32 : cam.z < .28)) { this.lod = !this.lod; this.dirty = true; } // nutolinus (lod): kuokštai – į podėlį, vandens smulkmenų mažiau (80 kuokštų ir ~100 vandens piešinių kadrui – per brangu telefonui); 0,28/0,32 – suspaudžiant pirštais podėlis neperstatinėjamas pakaitomis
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
    const fr = I => I.o[0] >= c.map.length || I.o[1] >= c.map.length, isles = [...IS].sort((a, b) => bk(a) - bk(b)); // fr – sala prieš namus (apatiniai šonai): piešiama po namų salos ir jos uolos
    for (const I of isles) if (!fr(I)) this.drawIsle(ctx, I, I.id === nx, off); // pusiau permatomos (kita, atveriama) – pirmos: atvertos dengia jas, ne matosi kiaurai
    const ui = this.under && A.img('world/terrain/underside');
    if (ui) ctx.drawImage(ui, this.under.x, this.under.y, this.under.w, this.under.w * ui.height / ui.width);
    const isl = this.islImg();
    if (isl) { const k = this.N / 21, m = ctx.getTransform(); ctx.drawImage(A.mip(isl, 1640 * k * Math.hypot(m.a, m.b)), -820 * k, -80 * k, 1640 * k, 1560 * k); } // nutolinus – sumažinta kopija (pilnas ~10 Mpx drobės piešimas kas kadrą stabdė) // paveikslas 21 mastelio // tools: scratchpad island.py – drobė x -820..820, y -80..1480
    // if (isl) this.drawFall(ctx); // 2026-12-08: mama prašė grąžinti nupieštą krioklį (island.webp su kriokliu)
    if (isl && this.anim) this.drawWater(ctx, isl, dt); // vanduo – tarp salos paveikslo ir reljefo podėlio: rūko debesys, kranto kuokštai ir lelijos lieka viršuje
    const tm = ctx.getTransform(); ctx.drawImage(A.mip(this.terrain, this.tW * Math.hypot(tm.a, tm.b)), -this.tW / 2, -TM, this.tW, this.tH);
    const wf = A.img('world/terrain/waterfall');
    if (wf) for (const f of this.falls || []) { // viršus – virš upės krašto, vanduo ištempiamas žemyn, puta – natūralaus dydžio
      const w = 46, cut = .72, top = f.m.y - 9, hTop = 210, hFoam = w * wf.height * (1 - cut) / wf.width;
      ctx.drawImage(wf, 0, 0, wf.width, wf.height * cut, f.m.x - w / 2, top, w, hTop);
      ctx.drawImage(wf, 0, wf.height * cut, wf.width, wf.height * (1 - cut), f.m.x - w / 2, top + hTop - 2, w, hFoam);
    }
    for (const I of isles) if (fr(I)) this.drawIsle(ctx, I, I.id === nx, off);
    if (this.tufts && !this.lod) this.layer(ctx, 'tufts', this.tufts, g => this.drawTufts(g, k)); // ant žemės, po salų tiltais ir daiktais – kaip podėlio kuokštai
    const fenceDraw = f => { const im = A.img('world/terrain/fence_' + f.type); if (!im) return; const w = 42, h = w * im.height / im.width * .8; ctx.drawImage(im, f.x - w * (f.type === 'a' ? .515 : .485), f.y - h * .68, w, h); };
    for (const I of IS) if (s.zones[I.id]) { // atvertų salų žemė (dirva, takai) ir tiltai – po namų, prieš daiktus (gyvūnai eina per tiltą viršum jo)
      this.drawGround(ctx, I, ik[I.id], off);
      const d = this.deck(I), mine = rv && rv.I === I; if (off(d.x0, d.y0, d.w, d.h)) continue;
      this.drawDeck(ctx, d, mine ? (rv.t - 1.6) / 2.4 : 1);
      if (mine && rv.t >= 4 && rv.t < 4.6) for (const [fx, fy] of d.lamp) { const g = fx < .5 ? d.seg[0] : d.seg[d.seg.length - 1]; A.draw(ctx, 'particles/sparkle', g.x0 + (d.fl ? 1 - fx : fx) * g.w, g.y0 + fy * g.h + 14, 56, false, Math.sin(Math.PI * (rv.t - 4) / .6)); } // žibintai užsidega
    }
    for (const f of this.fence || []) if (!f.front) fenceDraw(f);
    if (this.tool) this.drawTool(ctx);
    const list = [], hits = []; this.signs = [];
    const bub = (r, x, y) => { if (r) hits.push({ t: 'bub', x, y, r, d: 1e4 + x + y }); }; // užrašai (kaina, ⏱, 💧) virš visko: bakstelėjus – jų lysvė
    const push = (depth, fn) => list.push({ d: depth, fn });
    for (const f of this.fence || []) if (f.front) push(f.d, () => fenceDraw(f));
    for (const I of IS) if (s.zones[I.id] && !(rv && rv.I === I && rv.t < 4)) { const d = this.deck(I); push(d.ta[0] + d.ta[1] - .2, () => this.drawDeck(ctx, d, 1, d.post)); } // salos galo stulpas su žibintu dar kartą – daiktų eilėje: dengia augalą už tilto galo (denis lieka žemėje – gyvūnai eina ant jo; gylis – nusileidimo langelio, gyvūnai ant jo – priekyje). Namų galo – ne: jo plote eina gyvūnai paskutine lenta

    // Lysvės (Bodenebene) + Pflanzen (Objekte)
    { // lysvės stovi ten, kur jas pasistatė žaidėja (s.beds raktas „x,y“)
      const soil = this.soilSet(), mv = this.moving(); // 2026-12-07: žemės lysvės – iškasta dirva (nupiešta reljefo podėlyje); gretimos susilieja į vieną plotą su mediniu rėmu
      const emptySoil = (x, y) => soil.has(x + ',' + y) && !s.beds[x + ',' + y].plant;
      const tag = b => b.plant + (c.progress(b) >= 1 ? 1 : b.water < c.P[b.plant].water ? 2 : 3), same = (x, y, g) => soil.has(x + ',' + y) && !!s.beds[x + ',' + y].plant && tag(s.beds[x + ',' + y]) === g; // tas pats augalas ir būsena
      for (const key in s.beds) {
        const [x, y] = key.split(',').map(Number); if (!vis(x, y) || mv.has(key)) continue;
        const b = s.beds[key], water = !soil.has(key), bob = water && this.anim ? Math.sin(this.t * 1.2 + x * 1.7 + y * 2.3) * .025 : 0, p = water ? at(b, x + bob, y + bob) : iso(x + .5, y + .5), dd = water ? dep(b, x, y) + 1 : x + y + 1; // lelijos lapas supasi vandenyje (±0,8 px)
        if (water) this.drawBed(ctx, x + (b.ox || 0) + bob, y + (b.oy || 0) + bob, water, false);
        if (b.plant) push(dd, () => {
          const fb = !water && b.fence; if (fb) { // tvorelės lysvė: augalo žemė – už priekinio rėmo (neišlenda per lentas)
            const F = (u, v) => { const o = s.beds[u + ',' + v]; return soil.has(u + ',' + v) && o && o.fence; }, dS = F(x, y + 1) ? 400 : -5.5, dE = F(x + 1, y) ? 400 : -5.5;
            const D0 = iso(x, y + 1), C0 = iso(x + 1, y + 1), B0 = iso(x + 1, y), top = D0.y - 1e4, Q = new Path2D();
            Q.moveTo(D0.x - 300, top); Q.lineTo(D0.x - 300, D0.y + dS); Q.lineTo(D0.x, D0.y + dS); Q.lineTo(C0.x, C0.y + dS); Q.lineTo(C0.x, C0.y + dE); Q.lineTo(B0.x, B0.y + dE); Q.lineTo(B0.x + 300, B0.y + dE); Q.lineTo(B0.x + 300, top); Q.closePath();
            ctx.save(); ctx.clip(Q);
          }
          const r = this.drawPlant(ctx, b, p.x, p.y + (water ? 6 : 2)), m = r && r.id && this.mask(r.id); // dirvoje – per vidurį pakeltos žemės
          if (fb) ctx.restore();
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
      push(dep(d) + 1, () => { const r = this.drawDeco(ctx, d.id, p.x, p.y + 6, d.flip, 1); hits.push({ t: 'deco', uid: d.uid, r, d: dep(d) + 1 }); if (d.id === 'fountain' && this.anim && A.img('decorations/fountain/world')) this.drawJets(ctx, p.x, p.y + 6); });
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
    const life = this.anim && this.lifeStep(dt); // gyvūnėliai: tupintis paukštis – rūšiuojamas kartu su daiktu, skrendantys – virš visko
    if (life) for (const b of life.birds) if (b.st === 'sit') push(b.d, () => this.drawBird(ctx, b));
    if (life) for (const a of life.farm || []) if (a.on) push(a.d, () => hits.push({ t: 'farm', key: a.key, r: this.drawFarm(ctx, a), d: a.d + 1 })); // bakstelėjus – farmTap
    list.sort((a, b) => a.d - b.d);
    for (const e of list) e.fn();
    if (life) this.drawLife(ctx, life);
    if (this.anim) this.dangerStep(dt, ctx, hits);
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
    if (this.anim) this.rainDraw(ctx);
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
      const p = iso(I.o[0] + u, I.o[1] + v), dx = Math.sin((this.anim ? this.t : 0) * Math.PI / 4 + j * 1.7 + n) * 30 + (mine ? Math.sign(p.x - m.x) * 60 * (1 - ca) : 0); // ±30 per 8 s; išsiskirdami – į šonus
      A.draw(ctx, 'world/terrain/cloud_' + (1 + (n * 3 + j) % 8), p.x + dx, p.y, cw, j % 2 === 1, ca);
    });
  };
  World.prototype.deck = function (I) { // tiltas: galai langeliais (ta – saloje, tb – namuose; stulpai 0,3 langelio ant žolės) ir paveikslo vieta (B, C – denis išilgai y, apverstas)
    const dx = Math.sign(I.head[0] - I.land[0]), dy = Math.sign(I.head[1] - I.land[1]);
    const ta = [I.land[0] + .5 + .2 * dx, I.land[1] + .5 + .2 * dy], tb = [I.head[0] + .5 - .2 * dx, I.head[1] + .5 - .2 * dy], a = iso(ta[0], ta[1]), b = iso(tb[0], tb[1]);
    const img = I.bridge && A.reg[I.bridge] ? I.bridge : 'islands/tiltas', bd = BDS[img] || BD, lamp = BDS[img] ? WL : LAMP, post = BDS[img] ? WP : POST;
    const fl = !!dy, ax = fl ? 1 - bd.a[0] : bd.a[0], bx = fl ? 1 - bd.b[0] : bd.b[0], geo = (a, b) => { const w = (b.x - a.x) / (bx - ax), h = (b.y - a.y) / (bd.b[1] - bd.a[1]); return { w, h, x0: a.x - ax * w, y0: a.y - bd.a[1] * h }; };
    const n = Math.max(1, Math.round(Math.hypot(tb[0] - ta[0], tb[1] - ta[1]) / 6.6 / (BDS[img] ? 2 : 1))), at = f => iso(ta[0] + (tb[0] - ta[0]) * f, ta[1] + (tb[1] - ta[1]) * f); // ilgas tiltas – kelios įprasto (7 langelių) ilgio atkarpos su stulpais sandūrose, ne vienas ištemptas platus
    const sw = a.y > b.y, G = (u, v) => sw ? geo(v, u) : geo(u, v); // sala žemiau namų – paveikslas tiesus (galai sukeisti), ne neigiamo dydžio: kitaip stulpo kopija – iš kito kampo
    const seg = Array.from({ length: n }, (_, i) => G(at(i / n), at((i + 1) / n))), all = G(a, b), box = { x0: Math.min(...seg.map(g => g.x0)), y0: Math.min(...seg.map(g => g.y0)) };
    return Object.assign({ ta, tb, a, b, fl, seg, img, lamp, post: sw ? [1 - post[2], 1 - post[3], 1 - post[0], 1 - post[1]] : post }, all, box, { w: Math.max(...seg.map(g => g.x0 + g.w)) - box.x0, h: Math.max(...seg.map(g => g.y0 + g.h)) - box.y0 });
  };
  World.prototype.drawDeck = function (ctx, d, p, q) { // p – kokia tilto dalis jau yra nuo namų pusės (0..1); q – tik ši paveikslo dalis [x0, y0, x1, y1] (stulpas)
    const im = A.img(d.img); if (!im || p <= 0) return;
    ctx.save();
    if (p < 1) { const m = d.b.x + (d.a.x - d.b.x) * (-.1 + 1.2 * p), e = d.b.x + Math.sign(d.b.x - d.a.x) * 2000; ctx.beginPath(); ctx.rect(Math.min(m, e), d.y0 - 500, Math.abs(e - m), d.h + 1000); ctx.clip(); } // stulpai ir turėklai – kartu su lentomis po jais
    for (const g of q ? d.seg.slice(0, 1) : d.seg.slice().reverse()) { // nuo namų – tolimesnės atkarpos pirmos; stulpas – tik salos gale (atkarpa 0)
      ctx.save(); if (d.fl) { ctx.translate(2 * g.x0 + g.w, 0); ctx.scale(-1, 1); }
      if (q) ctx.drawImage(im, q[0] * im.width, q[1] * im.height, (q[2] - q[0]) * im.width, (q[3] - q[1]) * im.height, g.x0 + q[0] * g.w, g.y0 + q[1] * g.h, (q[2] - q[0]) * g.w, (q[3] - q[1]) * g.h);
      else ctx.drawImage(im, g.x0, g.y0, g.w, g.h);
      ctx.restore();
    }
    ctx.restore();
  };
  World.prototype.drawGround = function (ctx, I, sig, off) { // salos žemė (iškasta dirva, mamos takai): savas podėlis TS 1,5, perpiešiamas tik pasikeitus šios salos lysvėms ar takams
    if (!sig) return; // nieko nėra – podėlio nereikia
    const G = this.gc || (this.gc = {}), TG = 1.5, M = 40, c = this.c, g = G[I.id] || (G[I.id] = { cv: document.createElement('canvas'), w: 0 });
    if (g.sig !== sig || g.base !== this.sig) { // podėlis – tik turinio rėmo dydžio: visos salos dydžio drobė kas kadrą kainavo ~40 ms (CPU×4); this.sig – įkelti pasaulio paveikslai (dirva, kuokštai)
      const soil = this.soilSet(I.id), paths = I.cells.filter(([u, v]) => c.tileKind(u, v) === 'path'), st = new Map(), old = g.base === this.sig && g.w && g.st;
      for (const k of soil) st.set(k, c.s.beds[k] && c.s.beds[k].fence ? 'f' : 's'); for (const [u, v] of paths) st.set(u + ',' + v, c.pathOf(u, v) || 'p');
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
  function bldTufts(ctx, x, y, w, seed, alpha) { // žolės kuokšteliai priekyje prie pastato pagrindo – „įaugęs“ į žolę
    let h = (seed * 2654435761) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    for (let i = 0; i < 5; i++) {
      const ang = Math.PI * (.12 + .76 * (i + rnd() * .6) / 5), px = x + Math.cos(ang) * w * .42 * (rnd() < .5 ? 1 : -1), py = y - 2 + Math.sin(ang) * w * .14;
      const id = 'world/deco/tuft' + (1 + Math.floor(rnd() * 4)), im = A.img(id), r = A.reg[id]; if (!im || !r) continue;
      const tw = w * (.13 + rnd() * .07), th = tw * r.h / r.w; ctx.drawImage(im, px - tw * r.a[0], py - th * r.a[1], tw, th);
    }
    ctx.restore();
  }
  function shadow(ctx, x, y, w, a) { // minkštas šešėlis po daiktu: elipsė su gradientu (be filter – greita telefone)
    ctx.save(); ctx.translate(x + 2, y + 2); ctx.scale(1, .45);
    const r = w / 2, gr = ctx.createRadialGradient(0, 0, r * .2, 0, 0, r);
    gr.addColorStop(0, `rgba(67,80,43,${a || .28})`); gr.addColorStop(1, 'rgba(67,80,43,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore();
  }
  // ---------- Gyvybė (2026-12-08): vėjas, siūbuojanti žolė, paukščiai, bitės, drugeliai, laumžirgiai, krentantys lapai ----------
  // Laikas – this.t (paslėptame puslapyje rAF stoja, tad stoja ir viskas); be animacijų (this.anim) nieko nejuda ir nepiešiama. Tik atmintyje – neišsaugoma.
  const SMALL = {}; // vieną kartą sumažinti paveikslai: kas kadrą mažinti 290 px paveikslą iki 20 px – brangu
  function small(id, tint) { // tint – žvirblis skrendant: mėlyno paukščio kadrai nudažomi rudai (šviesumas lieka)
    const key = tint ? id + tint : id; if (SMALL[key]) return SMALL[key];
    const im = A.img(id); if (!im) return null;
    const cv = document.createElement('canvas'); cv.width = Math.min(128, im.width); cv.height = Math.round(cv.width * im.height / im.width);
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cv.width, cv.height);
    if (tint) { g.globalCompositeOperation = tint[0] === 'm' ? 'multiply' : 'color'; g.fillStyle = tint.replace('m', ''); g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0, cv.width, cv.height); }
    return SMALL[key] = cv;
  }
  function spr(ctx, id, x, y, w, flip, rot, tint) { // paveikslas žiūri į kairę (flip – į dešinę); inkaras – kaip registre
    const im = small(id, tint); if (!im) return false;
    const r = A.reg[id], h = w * r.h / r.w;
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1); if (rot) ctx.rotate(rot); ctx.drawImage(im, -w * r.a[0], -h * r.a[1], w, h); ctx.restore();
    return true;
  }
  World.prototype.front = function () { const t = this.t, n = Math.floor(t / 20); return (t - n * 20 - n * 7 % 5) * 380 - 1500; }; // vėjo gūsio frontas (world x): kas ~20 s perbėga per salas iš kairės į dešinę
  World.prototype.wind = function (x, y) { // ~-0.85..0.85 švelnus siūbavimas + gūsis (iki +2) – augalai pasilenkia vienas po kito, kaip banga
    if (!this.anim) return 0;
    const t = this.t, g = this.front() - x;
    return (this.c.weather().id === 'vejas' ? 1.7 : 1) * Math.sin(t * 1.4 + x * .011 + y * .017) * .6 + Math.sin(t * 2.3 + x * .027 - y * .01) * .25 + (g > -450 && g < 450 ? Math.cos(g / 450 * 1.5708) ** 2 * 1.2 : 0);
  };
  World.prototype.layer = function (ctx, key, src, fn) { // gyvybės sluoksnis (vanduo, kuokštai): perpiešiamas ≤30 k/s, pasikeitus vaizdui ar turiniui (src); kitais kadrais – vienas drawImage. Lėti, smulkūs judesiai – 30 k/s nesimato, o piešinių kadrui ~perpus
    const L = (this.lay || (this.lay = {}))[key] || (this.lay[key] = { cv: document.createElement('canvas') }), cv = L.cv, m = ctx.getTransform(), W = this.cv.width, H = this.cv.height;
    const sig = m.a + ',' + m.b + ',' + m.c + ',' + m.d + ',' + m.e + ',' + m.f;
    const mv = sig !== L.last; L.last = sig;
    if (mv) { ctx.save(); fn(ctx); ctx.restore(); return; } // kamera juda – piešiam tiesiai (be viso ekrano valymo ir perkėlimo: telefono GPU kas kadrą dvigubai mažiau darbo)
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; L.sig = null; }
    if (sig !== L.sig || src !== L.src || !(this.t - L.t < .03)) { // .03: 60 Hz – kas antrą kadrą, taupus 30 k/s – kiekvieną
      const g = L.g || (L.g = cv.getContext('2d'));
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(m); g.imageSmoothingQuality = ctx.imageSmoothingQuality;
      fn(g); L.sig = sig; L.src = src; L.t = this.t;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(cv, 0, 0); ctx.setTransform(m);
  };
  World.prototype.drawTufts = function (ctx, k) { // žolės kuokštai ir gėlytės lenkiasi nuo pagrindo (skew); viena setTransform kuokštui, be save/restore
    const m = ctx.getTransform(), amp = .1 * Math.max(1, .7 / this.cam.z), a = this.screenToWorld(0, 0), b = this.screenToWorld(this.W, this.H); // nutolinus – stipriau, kad ir mažame ekrane matytųsi
    for (const [x, y, id, w, h, fl] of this.tufts) {
      if (x < a.x - 32 || x > b.x + 32 || y < a.y - 6 || y > b.y + 30) continue; // tik ekrane (± kuokštas su palinkimu): su bendra 80–120 px parašte ~40 % piešta už krašto
      const im = small(id); if (!im) continue;
      const r = A.reg[id], s = this.wind(x, y) * amp;
      ctx.setTransform(k * fl, 0, -k * s, k, k * x + m.e, k * y + m.f);
      ctx.drawImage(im, -w * r.a[0], -h * r.a[1], w, h);
    }
    ctx.setTransform(m);
  };
  const PERCH_NO = { shovel: 1, bone: 1, ball: 1, snail: 1, watering_can: 1, pots_stack: 1 }; // per maži nutūpti
  World.prototype.perches = function (ok) { // kur gali nutūpti paukštis: dekoracijų, pastatų, medžių viršūnės (pirmas nepermatomas taškas ties viduriu) ir takai
    const c = this.c, s = c.s, L = this.life, out = [];
    const top = (id, x, y, w, d, flip, keep) => { // keep – ar vieta dar ta pati (tupintis paukštis tikrina kas kadrą: padėjus į sandėlį, iškasus, pakeitus lygį – išskrenda, nekabo ore)
      const r = A.reg[id], m = r && this.mask(id); if (!m) return;
      const h = w * r.h / r.w, x0 = x - w * r.a[0], y0 = y - h * r.a[1];
      for (let j = 0; j < m.h; j++) for (const i of [16, 15, 17, 14, 18]) if (m.a[j * m.w + i]) {
        const px = x0 + ((flip ? m.w - 1 - i : i) + .5) / m.w * w, py = y0 + (j + .6) / m.h * h;
        if (ok(px, py)) out.push({ x: px, y: py, gy: y, d, keep }); return;
      }
    };
    for (const d of s.decos) if (!PERCH_NO[d.id]) { const p = at(d), id = `decorations/${d.id}/world`; top(id, p.x, p.y + 6, A.reg[id] && A.reg[id].wu || 48, dep(d) + 1.001, d.flip, () => this.c.s.decos.includes(d)); } // perkeliant – išgąsdina place
    for (const bd of c.D.buildings) {
      const st = s.buildings[bd.id], lv = st.lv; if (!lv || !s.zones[bd.zone] || this.buildingNote(bd.id)) continue; // ant užrašo netupia
      let id = null; for (const v of bd.levelArt) if (v <= lv && A.has(`buildings/${bd.id}/lv${v}`)) id = `buildings/${bd.id}/lv${v}`;
      if (id && A.reg[id].wu) { const p = at(st); top(id, p.x, p.y + 8, A.reg[id].wu * (1 + .03 * (lv - 1)), dep(st) + 1.001, st.flip, () => this.c.s.buildings[bd.id] === st && st.lv === lv && !this.buildingNote(bd.id)); }
    }
    if (this.cam.z <= .7) for (const key in s.beds) { // priartinus virš medžių – laikmačio užrašai, o virš užaugusio – visada
      const b = s.beds[key]; if (!b.plant || c.P[b.plant].type !== 'tree' || c.stage(b) < 2 || c.progress(b) >= 1) continue;
      const [x, y] = key.split(',').map(Number), p = iso(x + .5, y + .5), g = c.stage(b), id = `plants/${b.plant}/stage${g + 1}`;
      top(id, p.x, p.y - 5, (A.reg[id] && A.reg[id].wu || 64) * .8, x + y + 1.001, false, () => this.cam.z <= .7 && this.c.s.beds[key] === b && c.stage(b) === g && c.progress(b) < 1);
    }
    for (let n = 0; n < 8; n++) { // takas matomoje dalyje – lesa ant žemės
      const wx = L.lo.x + Math.random() * (L.hi.x - L.lo.x), wy = L.lo.y + Math.random() * (L.hi.y - L.lo.y), q = this.toTile(wx, wy), x = Math.floor(q.x), y = Math.floor(q.y);
      if (c.tileKind(x, y) === 'path' && c.walkable(x, y) && ok(wx, wy)) out.push({ x: wx, y: wy, gy: wy, d: x + y + .9, ground: 1 });
    }
    return out;
  };
  World.prototype.sky = function (x0, y0, x1, y1) { // skrydžio lankas (kaip lifeStep) ekrane – ne virš rūko; ±9 – paukščio dydis ir praskrendančiojo bangavimas
    const L = this.life, cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 40 * L.sz, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 12);
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = (1 - u) * (1 - u) * x0 + 2 * u * (1 - u) * cx + u * u * x1, y = (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * cy + u * u * y1;
      for (const e of [0, -9, 9]) { const yy = y + e * L.sz; if (x > L.s0.x && x < L.s1.x && yy > L.s0.y && yy < L.s1.y && L.fog(x, yy)) return false; }
    }
    return true;
  };
  World.prototype.spawnBird = function () {
    const L = this.life, sz = L.sz, lo = L.lo, hi = L.hi, P = this.perches((x, y) => x > lo.x + 20 * sz && x < hi.x - 20 * sz && y > lo.y + 30 * sz && y < hi.y && !L.fog(x, y));
    for (let k = 0; k < 8; k++) { // keli bandymai: iš kurios pusės ir kokiame aukštyje atskristi, kad kelias nebūtų virš rūko
      const p = P.length && Math.random() < .85 ? P[Math.floor(Math.random() * P.length)] : null, dir = Math.random() < .5 ? 1 : -1;
      const sx = dir > 0 ? lo.x - 40 * sz : hi.x + 40 * sz, sy = lo.y + (hi.y - lo.y) * Math.random();
      const px = p ? p.x : dir > 0 ? hi.x + 40 * sz : lo.x - 40 * sz, py = p ? p.y : sy + (Math.random() - .5) * 100 * sz;
      if (!this.sky(sx, sy, px, py)) continue;
      const b = { st: p ? 'in' : 'by', u: 0, dir, ph: Math.random() * 6, sx, sy, px, py, x: sx, y: sy, sing: 0, peck: 0, hop: 0, alt: 150 * sz, sp: Math.random() < .3 }; // sp – žvirblis
      Object.assign(b, p ? { gy: p.gy, d: p.d, ground: p.ground, keep: p.keep, dur: Math.max(1.8, Math.hypot(px - sx, py - sy) / (170 * sz)) } : { gy: 0, dur: (hi.x - lo.x) / (140 * sz) });
      L.birds.push(b); return b;
    }
    return null;
  };
  World.prototype.birdSong = function (sec) { // SodasAudio: pasigirdo giesmė – gieda matomas paukštis (♪), o jei tokio nėra – atskrenda giedodamas
    const L = this.anim && this.life; if (!L) return;
    const b = L.birds.find(b => b.st !== 'out' && b.x > L.lo.x && b.x < L.hi.x && b.y > L.lo.y && b.y < L.hi.y) || L.birds.length < 3 && this.spawnBird();
    if (b) b.sing = this.t + sec;
  };
  World.prototype.lifeStep = function (dt) {
    const L = this.life || (this.life = { birds: [], bugs: [], leaves: [], dfl: [], nb: this.t + 3 + Math.random() * 5, nl: 0, gn: -1 }), t = this.t, c = this.c, s = c.s;
    const sz = L.sz = 1 / Math.sqrt(Math.min(1, this.cam.z)); // nutolinus gyvūnėliai mažėja lėčiau už sodą (kitaip 8 px drugelis nesimato)
    const lo = L.lo = this.screenToWorld(0, this.H * .2), hi = L.hi = this.screenToWorld(this.W, this.H * .88); // matoma sodo dalis tarp viršutinės juostos ir meniu
    L.s0 = this.screenToWorld(0, 0); L.s1 = this.screenToWorld(this.W, this.H);
    const inV = (x, y, m = 0) => x > lo.x - m && x < hi.x + m && y > lo.y - m && y < hi.y + m, any = a => a[Math.floor(Math.random() * a.length)];
    const T = (x, y) => { const q = this.toTile(x, y); return [Math.floor(q.x), Math.floor(q.y)]; }, rv = this.rv && this.rv.I.id;
    const shut = (u, v) => { const z = c.zoneAt(u, v); return !!z && (!s.zones[z] || z === rv); }; // neatverta teritorija ar sala (ir ką tik atveriama)
    const fog = L.fog = (x, y) => shut(...T(x, y)); // paukščiams: dangus ir upė – ne rūkas
    const land = L.land = (x, y, m = 0) => { const [u, v] = T(x, y); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) if (!c.tileKind(u + i, v + j) || shut(u + i, v + j)) return false; return true; }; // atverta žemė ar upė; m – paraštė langeliais
    const path = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 24); for (let i = 1; i <= n; i++) if (!land(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 1)) return false; return true; }; // vabzdžiams: ne per rūką ir ne virš dangaus
    if (!(t < L.flT)) { L.flT = t + 3; L.fl = []; L.trees = []; // gėlės (bitėms, drugeliams) ir medžiai (lapams) – kas 3 s, ne kas kadrą
      for (const key in s.beds) {
        const b = s.beds[key], p = b.plant && c.P[b.plant]; if (!p || c.stage(b) < 2) continue;
        const [x, y] = key.split(',').map(Number), q = iso(x + .5, y + .5);
        if (p.type === 'flower') L.fl.push([q.x, q.y - 20, c.area(x, y)]); else if (p.type === 'tree') L.trees.push([q.x, q.y, p.id]);
      }
      for (const q of this.tufts || []) if (q[6]) L.fl.push([q[0], q[1] - q[4] * .6, 'home']);
      L.fl = L.fl.filter(f => land(f[0], f[1], 1));
    }
    const fl = L.fl.filter(f => inV(f[0], f[1])), hb = c.B.avilys, hv = s.buildings.avilys, hp = hv && hv.lv && s.zones[hb.zone] && at(hv), hive = hp && [hp.x, hp.y - 14]; // bitės kartais grįžta į avilį
    const pick = (g, jump) => { // kur skristi: matoma gėlė (bitė kartais – į avilį) ar atverta žemė; jump – atsiranda iškart
      const F = g.area ? fl.filter(f => f[2] === g.area) : fl;
      for (let i = 0; i < 6; i++) {
        const fw = i < 3 && F.length, f = fw ? (g.bee && hive && !i && Math.random() < .25 ? hive : any(F)) : [lo.x + Math.random() * (hi.x - lo.x), lo.y + Math.random() * (hi.y - lo.y)];
        if (land(f[0], f[1], fw ? 1 : 2) && (!g.area || c.area(...T(f[0], f[1])) === g.area) && (jump || path(g.x, g.y, f[0], f[1]))) return f; // ne prie gėlės – 2 langeliai nuo rūko: debesų paveikslai išlenda virš upės iki 2 langelių
      }
      return null;
    };
    // paukščiai
    for (const b of L.birds) {
      if (b.st !== 'sit') {
        b.u = Math.min(1, b.u + dt / b.dur); const u = b.st === 'in' ? Math.sin(b.u * 1.5708) : b.st === 'out' ? 1 - Math.cos(b.u * 1.5708) : b.u; // nutupia lėtėdamas, pakyla greitėdamas
        const cx = (b.sx + b.px) / 2, cy = Math.min(b.sy, b.py) - 40 * sz, nx = (1 - u) * (1 - u) * b.sx + 2 * u * (1 - u) * cx + u * u * b.px;
        b.y = (1 - u) * (1 - u) * b.sy + 2 * u * (1 - u) * cy + u * u * b.py + (b.st === 'by' ? Math.sin(t * 2 + b.ph) * 6 * sz : 0);
        if (Math.abs(nx - b.x) > .05) b.dir = nx > b.x ? 1 : -1; b.x = nx;
        b.alt = b.st === 'in' ? (1 - u) * 150 * sz + u * (b.gy - b.py) : b.st === 'out' ? (b.gy - b.sy) + u * 150 * sz : 150 * sz;
        if (b.u >= 1) { if (b.st === 'in') { b.st = 'sit'; b.left = 7 + Math.random() * 10; } else b.gone = 1; }
      } else { // sėdi: lesa, kartais apsisuka; ant tako – pastrikinėja
        b.left -= dt;
        if (t > b.peck + .6 && Math.random() < dt * (b.ground ? 1.4 : .6)) b.peck = t + .22;
        if (Math.random() < dt * .12) b.dir = -b.dir;
        if (b.ground && t > b.hop + .6 && Math.random() < dt * .35 && !fog(b.x + b.dir * 3 * sz, b.y)) { b.hop = t + .3; b.x += b.dir * 3 * sz; }
        const scared = this.place || this.painting || b.keep && !b.keep() || this.pets && this.pets.list.some(p => { const q = iso(p.x, p.y); return !p.hidden && Math.hypot(q.x - b.x, q.y - b.gy) < 45; }); // mama tempia daiktą ar kasa, vietos nebeliko (sandėlis, iškasta, kitas lygis), prieina Bruno ar Murzė
        if (scared) b.left = 0;
        if (b.left <= 0) { // išskrenda ten, kur kelias ne virš rūko (pirma – aukštyn į artimesnį šoną); išgąsdintas – ir be tokio kelio
          const nr = b.x < (lo.x + hi.x) / 2 ? -1 : 1, E = [[nr, -1], [-nr, -1], [nr, .4], [-nr, .4], [nr, .9], [-nr, .9]].map(([sd, k]) => [sd > 0 ? hi.x + 40 * sz : lo.x - 40 * sz, k < 0 ? lo.y - 60 * sz : lo.y + (hi.y - lo.y) * k]);
          const e = E.find(e => this.sky(b.x, b.y, e[0], e[1])) || scared && E[0];
          if (e) Object.assign(b, { st: 'out', u: 0, sx: b.x, sy: b.y, px: e[0], py: e[1], dur: 2.6 }); else b.left = 2;
        }
      }
      if (t < b.sing && !(t < b.note)) { b.note = t + .55; this.fx.push({ x: b.x + b.dir * 6 * sz, y: b.y - 12 * sz, txt: Math.random() < .5 ? '♪' : '♫', size: 13 * sz, t: 0, life: 1.5 }); }
    }
    L.birds = L.birds.filter(b => !b.gone);
    if (t > L.nb) { L.nb = t + 25 + Math.random() * 35; const h = new Date().getHours(); if (L.birds.length < 2 && h >= 6 && h < 21) this.spawnBird(); } // tylūs svečiai dieną (kaip giesmės audio.js); giesmės – birdSong
    // ūkio gyvūnai (2 etapas): pastačius vištidę, karvidę ar ančių namelį – jų gyventojai vaikšto po savo salą prie namelio, lesa, ėda žolę, ilsisi
    const pondPts = () => L.pond || (L.pond = c.HC.filter(([x, y]) => c.zoneAt(x, y) === 'pond' && c.tileKind(x, y) === 'water').map(([x, y]) => iso(x + .5, y + .5))); // tvenkinio langelių vidurio taškai
    const isPond = z => { const I = c.Z[z]; return I && I.pond; }, inPond = z => { const I = c.Z[z], [px, py, rx, ry] = I.pond, o = iso(I.o[0], I.o[1]), r = Math.sqrt(Math.random()), u = Math.random() * 6.283; return { x: o.x + px + rx * r * Math.cos(u), y: o.y + py + ry * r * Math.sin(u) }; }; // salos paveiksle nupieštas tvenkinėlis (zones.json "pond": centras nuo kilmės ir pusašės, pasaulio taškais)
    if (!(t < L.farmT)) { L.farmT = t + 2; const want = {};
      for (const b of c.D.buildings) { const id = b.id, st = s.buildings[id], lv = c.lv(id); if (!b.herd || !lv || !s.zones[b.zone] || b.zone === rv) continue; for (let i = 0, n = c.herdN(id, lv); i < n; i++) want[id + i] = [id, b.herd.kd, st]; }
      L.farm = (L.farm || []).filter(a => want[a.key]);
      for (const key in want) if (!L.farm.some(a => a.key === key)) { const [id, kd, st] = want[key], sw = c.B[id].herd.swim && isPond(c.B[id].zone) ? inPond(c.B[id].zone) : null, q = sw || iso(st.x + .5 + (Math.random() - .5) * 1.6, st.y + 1.3 + Math.random()); L.farm.push({ key, id, kd, h: c.B[id].herd, home: st, zone: c.B[id].zone, x: q.x, y: q.y, tx: q.x, ty: q.y, st: 1, left: Math.random() * 3, dir: Math.random() < .5 ? -1 : 1, eat: 0, ph: Math.random() * 6, sw: !!sw }); } // sw – antys plaukioja savo salos tvenkinėlyje
    }
    if (!(t < L.voiceT)) { L.voiceT = t + 25 + Math.random() * 35; const v = (L.farm || []).filter(a => a.on); if (v.length && t > 5 && window.SodasAudio) window.SodasAudio.farm(any(v).kd, .45); } // matomas ūkis kartais prabyla pats – tyliau
    for (const a of L.farm || []) {
      const [u, v] = T(a.x, a.y); a.d = u + v + .95; a.on = inV(a.x, a.y, 80);
      if (a.st) { // stovi: lesa / ėda / ilsisi, paskui eina kitur (±3 langeliai nuo namelio, tik savo salos žolė)
        if ((a.left -= dt) > 0) continue;
        if (a.sw) { const p = inPond(a.zone); a.tx = p.x; a.ty = p.y; a.st = 0; continue; } // lėtai plaukia į kitą tvenkinėlio vietą (elipsė iškila – kelias neišeina į krantą)
        for (let n = 0; n < 6; n++) { const x = a.home.x + Math.floor(Math.random() * 7) - 3, y = a.home.y + Math.floor(Math.random() * 7) - 2;
          if (c.zoneAt(x, y) === a.zone && c.walkable(x, y) && !(x === a.home.x && y === a.home.y)) { const q = iso(x + .2 + Math.random() * .6, y + .2 + Math.random() * .6); a.tx = q.x; a.ty = q.y; a.st = 0; break; } }
        if (a.st) a.left = 1;
      } else {
        const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), sp = a.h.sp * (a.sw ? .5 : 1) * dt; // plaukia lėčiau nei vaikšto
        if (Math.abs(dx) > 1) a.dir = dx > 0 ? 1 : -1;
        if (d <= sp) { a.x = a.tx; a.y = a.ty; a.st = 1; a.eat = Math.random() < .6; a.left = (a.h.rt || 2.5) + Math.random() * 5; }
        else { a.x += dx / d * sp; a.y += dy / d * sp; }
      }
    }
    // bitės ir drugeliai: skraido nuo gėlės prie gėlės; nuslinkus vaizdui – atsiranda prie matomų gėlių. Šiltnamio saloje – du auksiniai (tik joje)
    if (!L.bugs.length) L.bugs = ['bee', 'bee', 'bee', 'butterfly_o', 'butterfly_b', 'butterfly_w'].map((k, i) => ({ id: 'world/fx/' + k, bee: k === 'bee', x: 0, y: 0, st: 1, left: 0, ph: i * 1.7, vx: 1, off: 9, a0: 0 }));
    if (s.zones.sala_siltnamis && !L.gold) { L.gold = 1; for (const ph of [1, 4]) L.bugs.push({ id: 'world/fx/butterfly_g', area: 'sala_siltnamis', x: 0, y: 0, st: 1, left: 0, ph, vx: 1, off: 9, a0: 0 }); }
    for (const g of L.bugs) {
      g.off = inV(g.x, g.y, 60) && !fog(g.x, g.y) ? 0 : g.off + dt;
      if (g.off > 1.5) { const f = pick(g, true); if (f) Object.assign(g, { x: f[0], y: f[1], st: 1, left: Math.random() * 3, off: 0, a0: t }); else g.off = 1; } // už ekrano – atsiranda prie gėlės; nėra kur (upė tarp rūko) – lieka paslėptas, bando po 0,5 s
      if (g.st) { if ((g.left -= dt) <= 0) { const f = pick(g); if (f) { g.tx = f[0] + (Math.random() - .5) * 8; g.ty = f[1]; g.st = 0; } else g.left = 1; } }
      else {
        const dx = g.tx - g.x, dy = g.ty - g.y, d = Math.hypot(dx, dy), v = (g.bee ? 65 : 42) * sz * dt;
        if (d <= v * 2) { g.x = g.tx; g.y = g.ty; g.st = 1; g.left = g.bee ? .8 + Math.random() * 1.6 : 2 + Math.random() * 4; }
        else { const wob = Math.sin(t * (g.bee ? 8 : 4.5) + g.ph) * (g.bee ? .9 : 1.3); g.x += (dx - dy * wob) / d * v; g.y += (dy + dx * wob) / d * v; if (Math.abs(dx) > 3) g.vx = dx; }
      }
    }
    // laumžirgiai: virš atverto tvenkinio vandens 1–2, kybo ir šauna
    const vk = lo.x + ',' + lo.y + ',' + hi.x + ',' + hi.y; // matomi tvenkinio taškai – tik pajudėjus vaizdui (kas kadrą – ~40 langelių su kaimynais)
    const pw = !s.zones.pond ? [] : L.vk === vk ? L.pw : (L.vk = vk, L.pw = pondPts().filter(p => inV(p.x, p.y) && land(p.x, p.y, 1)));
    if (!L.dfl.length) L.dfl = [{ ph: 0, off: 1 }, { ph: 3, off: 1 }];
    L.dfl.forEach((d, i) => {
      if (pw.length <= i * 8) { d.off = 1; return; } // antras – tik kai matosi didesnis tvenkinys
      if (d.off || !inV(d.x, d.y, 40)) { const p = any(pw); Object.assign(d, { x: p.x, y: p.y - 8, tx: null, left: Math.random() * 2, a: Math.random() * 6, off: 0, a0: t }); }
      if (d.tx == null) { if ((d.left -= dt) <= 0) { const p = any(pw), tx = p.x + (Math.random() - .5) * 30, ty = p.y - 8 + (Math.random() - .5) * 12; if (path(d.x, d.y, tx, ty)) Object.assign(d, { tx, ty, a: Math.atan2(tx - d.x, d.y - ty) }); else d.left = .3; } } // galva – skrydžio kryptimi
      else { const dx = d.tx - d.x, dy = d.ty - d.y, l = Math.hypot(dx, dy), v = 200 * sz * dt; if (l <= v) { d.x = d.tx; d.y = d.ty; d.tx = null; d.left = 1 + Math.random() * 2; } else { d.x += dx / l * v; d.y += dy / l * v; } }
    });
    // lapai nuo matomų medžių; vėjo gūsis neša žiedlapius per sodą (virš rūko – dingsta)
    if (t > L.nl) { L.nl = t + 2.5 + Math.random() * 3; const TR = L.trees.filter(q => inV(q[0], q[1])); if (TR.length) { const [x, y, id] = any(TR); L.leaves.push({ x: x + (Math.random() - .5) * 27, y: y - 45 - Math.random() * 25, gy: y, id: id === 'tree_cherry' ? 'particles/blossom' : 'particles/leaf', ph: Math.random() * 6, t: 0, fall: 1 }); } }
    const gn = Math.floor(t / 20), fx = this.front();
    if (gn !== L.gn && fx > lo.x - 60) { L.gn = gn; for (let i = 0; i < 4; i++) { const x = fx - Math.random() * 60, y = lo.y + (hi.y - lo.y) * (.2 + Math.random() * .7); if (!fog(x, y)) L.leaves.push({ x, y, id: i % 2 ? 'particles/blossom' : 'particles/leaf', ph: Math.random() * 6, t: 0, vx: 330 + Math.random() * 80 }); } }
    for (const f of L.leaves) {
      f.t += dt;
      if (f.fall) { f.y += 15 * dt; f.x += Math.sin(f.t * 1.8 + f.ph) * 16 * dt; if (f.y > f.gy + 6 || f.t > 8) f.gone = 1; }
      else { f.x += f.vx * dt; f.y += Math.sin(f.t * 5 + f.ph) * 22 * dt; if (f.x > hi.x + 40 || f.t > 7) f.gone = 1; }
      if (fog(f.x, f.y)) f.gone = 1; // ir nuo medžio prie rūko: vainikas ekrane dengia rūką už jo
    }
    L.leaves = L.leaves.filter(f => !f.gone);
    return L;
  };
  World.prototype.drawBird = function (ctx, b) {
    const L = this.life, sz = L.sz, t = this.t, F = 'world/fx/', K = .1 * sz; // naujieji kadrai – vieno lapo ir vieno mastelio: paveikslo taškas = 0,1 pasaulio
    if (b.st === 'sit') { // dairosi ir gieda (bird_sing), lesa (bird_peck); žvirblis – vienas kadras, lesdamas pasilenkia
      const hop = t < b.hop ? Math.sin((b.hop - t) / .3 * Math.PI) * 3 * sz : 0, pk = t < b.peck, id = F + (b.sp ? 'sparrow' : pk ? 'bird_peck' : 'bird_sing');
      if (!A.reg[id] || !spr(ctx, id, b.x, b.y - hop, A.reg[id].w * K, b.dir > 0, b.sp && pk ? -.5 : 0)) spr(ctx, F + 'bird', b.x, b.y - hop, 19 * sz, b.dir > 0);
      return;
    }
    const gx = b.x + b.alt * .12, gy = b.y + b.alt;
    if (b.alt > 6 && L.land(gx, gy)) { ctx.save(); ctx.globalAlpha = Math.max(0, .16 - b.alt / 2500); ctx.fillStyle = '#2d3a1a'; ctx.beginPath(); ctx.ellipse(gx, gy, 7 * sz, 2.6 * sz, 0, 0, 7); ctx.fill(); ctx.restore(); } // šešėlis – tik ant žemės
    const id = F + (b.st === 'in' && b.u > .8 ? 'bird_glide' : 'bird_fly/f' + [1, 2, 3, 2][Math.floor(t * 11 + b.ph) & 3]); // leisdamasis – išskėstais sparnais
    if (A.reg[id]) spr(ctx, id, b.x, b.y, A.reg[id].w * K, b.dir > 0, 0, b.sp && '#8c5a30');
  };
  // ūkio gyvūnai – buildings.json "herd": kd paveikslas, n [1 lygyje, daugiausia], sp greitis ir w plotis (pasaulio taškais), rest poilsio kadras, rt poilsio s, hop šuolio aukštis, blink – lesa su pertraukom
  World.prototype.drawFarm = function (ctx, a) {
    const t = this.t, F = 'world/fx/', walk = !a.st, rest = a.st && a.eat, h = a.h, w = h.w, big = w > 40, joy = t < a.joy ? Math.sin((a.joy - t) / .6 * Math.PI) * (big ? 4 : 8) : 0; // joy – pašoka bakstelėjus (farmTap)
    if (a.sw) { // plaukia: siūbuoja ant vandens, aplink – ratilas
      const bob = Math.sin(t * 2.4 + a.ph) * 1.2;
      ctx.save(); ctx.globalAlpha = .45; ctx.strokeStyle = '#eaf7ff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(a.x, a.y + 1, w * (.5 + .08 * Math.sin(t * 2 + a.ph)), w * .17, 0, 0, 7); ctx.stroke(); ctx.restore();
      spr(ctx, A.reg[F + a.kd + h.rest] ? F + a.kd + h.rest : F + a.kd, a.x, a.y + 3 - bob - joy, w, a.dir > 0, Math.sin(t * 1.7 + a.ph) * .04);
      return [a.x - Math.max(14, w * .6), a.y - w - joy, a.x + Math.max(14, w * .6), a.y + 6];
    }
    const id = F + a.kd + (rest && !h.swim && (!h.blink || Math.sin(t * 5 + a.ph) > .2) ? h.rest : ''); // plaukiančių kadras ant žolės netinka
    const hop = (walk ? Math.abs(Math.sin(t * (big ? 5 : 11) + a.ph)) * (h.hop || (big ? 1 : 2.2)) : 0) + joy;
    ctx.save(); ctx.globalAlpha = .22; ctx.fillStyle = '#2d3a1a'; ctx.beginPath(); ctx.ellipse(a.x, a.y, w * .42, w * .14, 0, 0, 7); ctx.fill(); ctx.restore();
    spr(ctx, A.reg[id] ? id : F + a.kd, a.x, a.y - hop, w, a.dir > 0, walk ? Math.sin(t * 9 + a.ph) * .05 : 0);
    return [a.x - Math.max(14, w * .55), a.y - w * .9 - hop, a.x + Math.max(14, w * .55), a.y + 4];
  };
  // bakstelėtas ūkio gyvūnas: pašoka, sustoja ir atsiliepia savo balsu
  const FARM_SAY = { hen: 'Kud-kudak!', cow: 'Mūūū!', duck: 'Kvak kvak!', sheep: 'Bėėė!', pig: 'Kriu kriu!', goat: 'Mėėė!', goose: 'Ga-ga-ga!', rabbit: '💕' };
  World.prototype.farmTap = function (key) {
    const a = this.life && (this.life.farm || []).find(f => f.key === key); if (!a || this.t < a.joy) return;
    a.joy = this.t + .6; a.st = 1; a.eat = 0; a.left = 1.5 + Math.random() * 2;
    this.fx.push({ x: a.x, y: a.y - a.h.w - 10, txt: FARM_SAY[a.kd] || '💕', size: 13, t: 0, life: 1.4 });
    const it = this.c.feedAnimal(a.id, a.key); if (it) this.fx.push({ x: a.x, y: a.y - a.h.w - 28, txt: '+1 ' + this.c.itemInfo(it).emoji, size: 15, t: 0, life: 1.8 }); // dovanėlė – kartą per 3 val.
    if (window.SodasAudio) window.SodasAudio.farm(a.kd); // ir balsas – ne tik užrašas
  };
  // Skrydis (2026-12-08): sala lėtai sklando – visa sodo drobė pakyla ir nusileidžia keliais taškais (CSS poslinkis: podėliai nepersipiešia, bakstelėjimai skaičiuojami nuo drobės vietos);
  // danguje pro šalį plaukia tolimos salos ir debesys – lyg sala skristų. Atskira drobė #sky viduje, 30 k/s, vienas sluoksnis (telefone daug sluoksnių mirga)
  // Skrydis (2026-12-08): sala sklando (CSS poslinkis drobei – podėliai nepersipiešia) ir skrenda į priekį: visas dangus artėja į mus iš horizonto ekrano viduryje.
  // Atskira drobė #sky viduje, 30 k/s, vienas sluoksnis (telefone daug sluoksnių mirga)
  const SKY = []; // 2026-12-10 mama: skraidančios salos ir debesys horizonte labai stringa – išimta, dangus nejuda (buvo [['world/far/isl_', 10, 5, 260, .25, .9], ['world/terrain/cloud_', 8, 11, 420, -.9, .9]]) // [paveikslai, kiek rūšių, kiek vienu metu, plotis arti, aukštis nuo–iki (− virš horizonto)]
  const ZF = 7, ZN = .55, SKY_V = .32, BG_P = 34; // tolimiausias ir artimiausias gylis; artėjimo greitis (gylio/s); fono ciklas, s
  World.prototype.skyStep = function (dt) {
    const cv = this.cv;
    if (!this.anim) { if (this.bob) { cv.style.transform = ''; this.bob = 0; } return; }
    const t = this.t; this.bob = Math.sin(t * .55) * 3.2 + Math.sin(t * .21 + 1) * 2.2;
    cv.style.transform = `translate3d(0,${this.bob.toFixed(1)}px,0)`;
    const F = this.fly || (this.fly = { acc: 1, L: null });
    if (!F.cv) {
      const host = document.getElementById('sky'); if (!host) return;
      F.cv = document.createElement('canvas'); F.cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; host.appendChild(F.cv);
      F.bgs = {};
    }
    F.acc += dt; if (F.acc < (this.calm ? 1 / 15 : 1 / 30)) return; // ramybėje – 15 k/s (lėti debesys)
    const ft = Math.min(F.acc, .5), W = this.W, H = this.H, d = Math.min(1, this.dpr), vx = W / 2, vy = H * .42; F.acc = 0; // dangus – minkštas fonas: 1× raiška (anksčiau 2×, keturgubai daugiau taškų)
    const Rn = Math.random, spawn = (o, S, z) => { o.id = S[0] + (1 + Math.floor(Rn() * S[1])); o.z = z; o.w = S[3] * (.7 + Rn() * .6); o.f = Rn() < .5;
      o.y = S[4] + Rn() * (S[5] - S[4]); o.x = (Rn() < .5 ? -1 : 1) * (.25 + Rn() * .95); }; // ne tiesiai prieš mus – pro šonus
    if (!F.L) F.L = SKY.map(S => Array.from({ length: S[2] }, (_, i) => { const o = {}; spawn(o, S, ZN + (ZF - ZN) * (i + Rn() * .8) / S[2]); return o; }));
    if (F.cv.width !== Math.round(W * d) || F.cv.height !== Math.round(H * d)) { F.cv.width = Math.round(W * d); F.cv.height = Math.round(H * d); }
    const g = F.cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingQuality = 'high';
    const img = id => { const B = F.bgs; if (!B[id]) { const im = B[id] = new Image(); im.src = 'assets/garden/world/' + (id === 'saule' ? 'sky_bg' : 'sky_' + id) + '.webp'; im.onerror = () => { B[id] = B.saule || img('saule'); }; im.decode().then(() => window.createImageBitmap ? createImageBitmap(im) : im).then(bm => { bm.ok = 1; if (B[id] === im) B[id] = bm; }, () => { im.ok = 1; }); } return B[id]; }; // ImageBitmap – iššifruota vieną kartą (Image naršyklė vis išmesdavo ir iššifruodavo kadre ~25 ms)
    const wid = this.c.weather().id; if (!F.wid) F.wid = wid;
    if (wid !== F.wid && !F.from) { F.from = F.wid; F.wid = wid; F.mix = 0; } // oras pasikeitė – senas fonas lėtai užleidžia vietą
    if (F.from) { F.mix += ft / 20; if (F.mix >= 1) F.from = null; }
    const q = t / BG_P % 1, p2 = (q + .5) % 1, a1 = 1 - Math.abs(2 * q - 1), a2 = 1 - a1;
    const sky = (bg, al) => { // fonas artėja: du to paties paveikslo sluoksniai, pusę ciklo vienas nuo kito – kai vienas išauga, kitas jau perėmęs
      if (!bg.ok) return false;
      const c0 = Math.max(W / bg.width, H / bg.height);
      const lay = (ph, a) => { ph = 0; const s = c0 * (1 + .35 * ph), w = bg.width * s, h = bg.height * s; g.globalAlpha = a; g.drawImage(bg, vx - w / 2, vy - h * .42, w, h); };
      if (a1 >= a2) { lay(q, al); lay(p2, a2 * al); } else { lay(p2, al); lay(q, a1 * al); }
      return true;
    };
    const key = [W, H, F.wid, F.from, F.from && F.mix.toFixed(2), (F.bgs[F.wid] || {}).ok].join();
    if (F.key === key) return; F.key = key; // dangus stovi – perpiešiamas tik pasikeitus orui, dydžiui ar užsikrovus paveikslui
    g.clearRect(0, 0, W, H);
    const old = F.from && sky(img(F.from), 1); sky(img(F.wid), old ? F.mix : 1);
    const all = [];
    SKY.forEach((S, li) => { for (const o of F.L[li]) { o.z -= SKY_V * ft * (1 + (ZF - o.z) * .04); if (o.z < ZN) spawn(o, S, ZF); all.push(o); } });
    all.sort((a, b) => b.z - a.z); // tolimiausi – pirmi
    for (const o of all) {
      const im = A.img(o.id); if (!im) continue;
      const s = 1 / o.z, w = o.w * s, h = w * im.height / im.width, x = vx + o.x * W * .5 * s - w / 2, y = vy + o.y * H * .5 * s - h / 2;
      if (x > W || x + w < 0 || y > H || y + h < 0) { o.z = Math.min(o.z, ZN + .01); continue; } // išskrido pro kraštą – greit atsinaujins
      g.globalAlpha = Math.min(1, (ZF - o.z) / 1.5) * Math.min(1, (o.z - ZN) / .4) * (o.id.includes('far') ? .9 : .8); // iš toli išryškėja, prieš pat mus – ištirpsta
      if (o.f) { g.save(); g.translate(x + w / 2, 0); g.scale(-1, 1); g.drawImage(im, -w / 2, y, w, h); g.restore(); } else g.drawImage(im, x, y, w, h);
    }
    g.globalAlpha = 1;
  };
  World.prototype.rainDraw = function (ctx) { // lietus – įstrižos brūkšniai ekrane (be sluoksnių, vienas kelias)
    const wx = this.c.weather(), D = this.dz, storm = D && D.kind === 'storm' && D.hp > 0;
    if (!wx.rain && !storm) return;
    const W = this.W, H = this.H, t = this.t, d = this.dpr;
    ctx.save(); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.strokeStyle = 'rgba(110,140,190,.45)'; ctx.lineWidth = 1.3; ctx.beginPath();
    if (wx.rain) for (let i = 0; i < 70; i++) { const x = ((i * 97.3 - t * 90) % W + W) % W, y = (i * 53.7 + t * 620) % (H + 40) - 20; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); }
    ctx.stroke(); ctx.restore();
  };
  // Pavojai (2026-12-08): retkarčiais atskrenda varnų pulkas (sukasi virš lysvių) ar audros debesis (lyja, žaibuoja). Mama bakstelėjimais juos nuveja ir gauna 🪙 ir patirties.
  // Nepaisomi – po ~75 s patys pasitraukia ir nieko neatima (sode jokių baudų)
  World.prototype.dangerStep = function (dt, ctx, hits) {
    const c = this.c, t = this.t, z = this.cam.z, R = Math.random;
    if (c.s.level < 3) return;
    let D = this.dz;
    if (!D) {
      if (this.dzNext == null) this.dzNext = t + 120 + R() * 120;
      if (t < this.dzNext || this.rv || this.place || this.tool) return;
      const lo = this.screenToWorld(this.W * .3, this.H * .35), hi = this.screenToWorld(this.W * .7, this.H * .55), kind = R() < .5 ? 'crows' : 'storm';
      D = this.dz = { kind, x: lo.x + R() * (hi.x - lo.x), y: lo.y + R() * (hi.y - lo.y), hp: kind === 'storm' ? 6 : 5, t0: t, hit: -9, end: 0 };
      D.max = D.hp; c.emit('danger', { kind });
    }
    if (!D.end && t - D.t0 > 75) D.end = t; // nepaisytas – pasitraukia
    const out = D.end ? (t - D.end) / 1.6 : 0;
    if (out >= 1) { this.dz = null; this.dzNext = t + 420 + R() * 480; return; }
    const a = Math.min(1, (t - D.t0) / 1.5) * (1 - out), sh = t - D.hit < .3 ? Math.sin((t - D.hit) * 60) * 6 / z : 0, k = 1 / Math.min(1, z), fly = out * 500 / z;
    ctx.save(); ctx.globalAlpha = a;
    if (D.kind === 'storm') {
      const s = .6 + .4 * Math.max(0, D.hp) / D.max, w = 230 * k * s, x = D.x + sh + fly, y = D.y - 120 * k + Math.sin(t * .8) * 4;
      const im = small('world/terrain/cloud_' + (2 + (D.t0 * 10 | 0) % 6), 'm#5a6076'); // tamsus debesis (be ctx.filter – telefone lėta)
      if (D.hp > 0) { // lietus po debesiu ir žaibas kas ~3 s
        ctx.strokeStyle = 'rgba(170,190,230,.7)'; ctx.lineWidth = 1.4 / z; ctx.beginPath();
        for (let i = 0; i < 26; i++) { const rx = x - w * .35 + (i * 37 % 100) / 100 * w * .7, ry = y + 20 * k + (i * 29 + t * 260 * k) % (110 * k); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3 * k, ry + 12 * k); }
        ctx.stroke();
        if ((t + D.t0) % 3.1 < .12) { ctx.strokeStyle = '#fff6b0'; ctx.lineWidth = 3 / z; ctx.beginPath(); ctx.moveTo(x, y + 15 * k); ctx.lineTo(x - 12 * k, y + 55 * k); ctx.lineTo(x + 6 * k, y + 60 * k); ctx.lineTo(x - 8 * k, y + 110 * k); ctx.stroke(); }
      }
      if (im) { const h = w * im.height / im.width; ctx.drawImage(im, x - w / 2, y - h / 2, w, h); }
      if (!D.end) hits.push({ t: 'danger', r: [x - w / 2, y - w * .3, x + w / 2, y + 120 * k], d: 1e5 });
    } else {
      const n = 3 + (D.hp > 3), F = 'world/fx/bird_fly/f';
      for (let i = 0; i < n; i++) {
        const ang = t * 1.4 + i * 6.283 / n, x = D.x + Math.cos(ang) * 55 * k + sh + fly * (1 + i * .3), y = D.y - 40 * k + Math.sin(ang) * 22 * k - fly * .4;
        spr(ctx, F + [1, 2, 3, 2][Math.floor(t * 9 + i) & 3], x, y, 30 * k, Math.sin(ang) < 0, 0, 'm#3a3a44');
      }
      if (!D.end) hits.push({ t: 'danger', r: [D.x - 90 * k, D.y - 85 * k, D.x + 90 * k, D.y + 5 * k], d: 1e5 });
    }
    ctx.restore();
  };
  World.prototype.hitDanger = function () {
    const D = this.dz; if (!D || D.end) return;
    D.hp--; D.hit = this.t;
    this.fx.push({ x: D.x, y: D.y - 60, txt: D.kind === 'storm' ? '💨' : '👏', size: 16, t: 0, life: .9 });
    if (D.hp > 0) return void this.c.emit('dangerHit', { kind: D.kind });
    D.end = this.t; const coins = this.c.chase(D.kind);
    this.fx.push({ x: D.x, y: D.y - 90, txt: `+${coins} 🪙`, size: 14, t: 0, life: 1.6 });
  };
  World.prototype.drawLife = function (ctx, L) {
    const t = this.t, sz = L.sz;
    for (const b of L.birds) if (b.st !== 'sit' && !L.fog(b.x, b.y)) this.drawBird(ctx, b); // virš rūko (išgąsdintas be švaraus kelio, nuslinkus vaizdui) – paslėptas debesyje
    for (const g of L.bugs) {
      const im = !g.off && small(g.id); if (!im) continue; // ne savo vietoje (už ekrano) – nepiešiamas
      const r = A.reg[g.id], w = (g.bee ? 13 : 18) * sz, h = w * r.h / r.w;
      let sx = g.bee ? (g.vx > 0 ? -1 : 1) : 1, k = 1, y = g.y; // bitė paveiksle žiūri į kairę; drugelis – iš viršaus, plasnoja (siaurėja)
      if (g.bee) y += g.st ? Math.sin(t * 6 + g.ph) * 1.2 - 3 : Math.sin(t * 11 + g.ph) * 1.5;
      else { k = g.st ? .2 + .8 * Math.abs(Math.cos(t * 1.7 + g.ph)) : .35 + .65 * Math.abs(Math.sin(t * 13 + g.ph)); if (!g.st) y += Math.sin(t * 3 + g.ph) * 2; }
      ctx.save(); ctx.globalAlpha = Math.min(1, (t - g.a0) * 2); ctx.translate(g.x, y); ctx.scale(sx * k, 1); ctx.rotate(g.bee ? 0 : Math.max(-.35, Math.min(.35, g.vx / 300))); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
    }
    for (const d of L.dfl) if (!d.off) { ctx.globalAlpha = Math.min(1, (t - d.a0) * 2); spr(ctx, 'world/fx/dragonfly/f' + (1 + (Math.floor(t * 20 + d.ph) & 1)), d.x, d.y + (d.tx == null ? Math.sin(t * 9 + d.ph) * 1.2 : 0), 22 * sz, false, d.a); ctx.globalAlpha = 1; } // iš viršaus, galva aukštyn – sukamas
    for (const f of L.leaves) {
      const im = small(f.id), a = Math.min(1, (f.fall ? 8 : 7) - f.t, f.t * 3); if (!im || a <= 0) continue;
      const w = 9 * sz;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(f.x, f.y); ctx.rotate(f.fall ? Math.sin(f.t * 2.4 + f.ph) * .9 : f.t * 7 + f.ph); ctx.drawImage(im, -w / 2, -w / 2, w, w); ctx.restore();
    }
  };
  // ---------- Vanduo (2026-12-08): upė teka į krioklį, krioklys krenta, tvenkinyje ratilai ir blizgesys, plaukioja karpiai; upėje žuvelės stovi prieš srovę ----------
  // Piešiama tarp salos paveikslo ir reljefo podėlio: rūko debesys, kranto kuokštai ir lelijos lieka viršuje. Kaukė – iš nupieštų vandens spalvų (tiksliai pagal krantą ir akmenis; langelių rombai užlįstų ant akmenų).
  const FLOW = [-.894, .447], FALL = [-690, 610, 370, 1100]; // upė teka išilgai +y langelių (ekrane žemyn į kairę); krioklio sritis paveiksle (world x, y, w, h) nuo slenksčio žemyn – aukščiau ta pati spalva jau upė (flood fill – tik pats krioklys)
  World.prototype.waterBuild = function (isl) { // vieną kartą ir atvėrus teritoriją: CPU×4 pirmą kartą ~40 ms, vėliau ~15 ms (kaukė 0,5 px vienetui, krioklys 0,25)
    const c = this.c, s = c.s, N = this.N, K = N / 21, SC = isl.width / (1640 * K), MS = .5, t0 = performance.now(), G2 = N + 2;
    const kind = new Uint8Array(G2 * G2), gate = new Uint8Array(G2 * G2), shut = (x, y) => { const z = c.zoneAt(x, y); return !!z && !s.zones[z]; };
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const ch = c.map[y][x]; if (ch !== 'r' && !(ch === '~' && s.zones.pond)) continue; // upė – visada, tvenkinys – atvertas
      kind[(y + 1) * G2 + x + 1] = ch === '~' ? 1 : 2; const p = iso(x + .5, y + .5);
      bx0 = Math.min(bx0, p.x - 48); bx1 = Math.max(bx1, p.x + 48); by0 = Math.min(by0, p.y - 32); by1 = Math.max(by1, p.y + 32);
      for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) gate[(y + j) * G2 + x + i] = 1; // ±1 langelis: nupieštas krantas išeina už rombų
    }
    if (bx0 > bx1) return null;
    for (let o = 0; o < G2 * G2; o++) if (gate[o]) { const x = o % G2 - 1, y = (o - x - 1) / G2 - 1; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (shut(x + i, y + j)) gate[o] = 0; } // po rūko debesimis ir šalia – nieko: nesimato ir nebakstelima
    const MW = Math.ceil((bx1 - bx0) * MS), MH = Math.ceil((by1 - by0) * MS), wm = new Uint8Array(MW * MH), deep = new Uint8Array(MW * MH), h = new Uint8Array(MW * MH), RX = 6, RY = 4;
    const pix = (x, y, w, hh, W, H) => { const e = document.createElement('canvas'); e.width = W; e.height = H; const g = e.getContext('2d'); g.drawImage(isl, (x + 820 * K) * SC, (y + 80 * K) * SC, w * SC, hh * SC, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; }; // be willReadFrequently: GPU kelyje skaitoma iš jau įkelto paveikslo (~12 ms), kitaip visa sala iškoduojama CPU (~0,5 s)
    let d; try { d = pix(bx0, by0, bx1 - bx0, by1 - by0, MW, MH); } catch (e) { return null; } // file:// – paveikslo taškai neprieinami: vanduo lieka tik nupieštas
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
      const wx = i / MS + bx0, wy = j / MS + by0, u = Math.floor((wx / HW + wy / HH) / 2), v = Math.floor((wy / HH - wx / HW) / 2), o = (j * MW + i) * 4, r = d[o], g = d[o + 1], b = d[o + 2];
      wm[j * MW + i] = u >= -1 && v >= -1 && u <= N && v <= N && gate[(v + 1) * G2 + u + 1] && (b > 150 && b > r + 60 && b > g - 10 && g > 90 || r > 200 && g > 225 && b > 235 && b >= r) ? 1 : 0; // mėlynas vanduo ar balta puta
    }
    for (let j = 0; j < MH; j++) for (let i = -RX, n = 0; i < MW + RX; i++) { if (i + RX < MW) n += wm[j * MW + i + RX]; if (i - RX - 1 >= 0) n -= wm[j * MW + i - RX - 1]; if (i >= 0 && i < MW) h[j * MW + i] = n === 2 * RX + 1 ? 1 : 0; } // gilu: ≥12×8 px nuo kranto – žuvims, ratilams
    for (let i = 0; i < MW; i++) for (let j = -RY, n = 0; j < MH + RY; j++) { if (j + RY < MH) n += h[(j + RY) * MW + i]; if (j - RY - 1 >= 0) n -= h[(j - RY - 1) * MW + i]; if (j >= 0 && j < MH) deep[j * MW + i] = n === 2 * RY + 1 ? 1 : 0; }
    const on = (m, x, y) => { const i = Math.round((x - bx0) * MS), j = Math.round((y - by0) * MS); return i >= 0 && j >= 0 && i < MW && j < MH && m[j * MW + i] === 1; };
    const kd = (x, y) => { const u = Math.floor((x / HW + y / HH) / 2), v = Math.floor((y / HH - x / HW) / 2); return u >= 0 && v >= 0 && u < N && v < N ? kind[(v + 1) * G2 + u + 1] : 0; }; // 1 – tvenkinys, 2 – upė
    const pond = [], river = [], rdeep = [];
    for (let j = 0; j < MH; j += 3) for (let i = 0; i < MW; i += 3) if (deep[j * MW + i]) { const x = i / MS + bx0, y = j / MS + by0, k = kd(x, y); (k === 1 ? pond : river).push([x, y]); if (k === 2) rdeep.push([x, y]); }
    let FM = null; const FW = Math.ceil(FALL[2] * .25), FH = Math.ceil(FALL[3] * .25);
    const rows = []; // nupieštas krioklys ištrintas iš salos paveikslo – tekantį vandenį piešia drawFall
    const cv = (w, hh) => { const e = document.createElement('canvas'); e.width = w * 2; e.height = hh * 2; const g = e.getContext('2d'); g.scale(2, 2); return [e, g]; }; // 2× – ryšku ir priartinus
    const dash = (L, H, cu) => { // minkštas baltas potėpis tėkmei
      const [e, g] = cv(L + 8, H + 8); g.filter = 'blur(2.4px)'; g.lineCap = 'round'; g.strokeStyle = '#fff';
      for (let i = 0; i < 3; i++) { g.lineWidth = H * (1 - i * .3); g.globalAlpha = .35 + i * .3; g.beginPath(); g.moveTo(4 + L * (.08 + i * .05), 4 + H / 2 + cu); g.quadraticCurveTo(4 + L / 2, 4 + H / 2 - cu, 4 + L * (.92 - i * .05), 4 + H / 2 + cu); g.stroke(); }
      return e;
    };
    const [S, sg] = cv(10, 70), gr = sg.createLinearGradient(0, 0, 0, 70); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    sg.filter = 'blur(2px)'; sg.fillStyle = gr; sg.fillRect(3, 0, 4, 70);
    const R = Math.random, any = a => a[Math.floor(R() * a.length)], fish = [], t = this.t, rot = a => [Math.cos(a), Math.sin(a), -Math.sin(a) * .7, Math.cos(a) * .7]; // potėpio posūkis ir suplojimas – setTransform be save/restore
    if (pond.length) for (let i = 1; i <= 4; i++) { const p = any(pond); fish.push({ id: 'world/fx/koi_' + i, x: p[0], y: p[1], a: R() * 6.28, v: 6, tv: 6, L: 26 + R() * 6, ph: R() * 6, al: .62, rest: 0, flee: 0, surf: 0, tset: 0 }); }
    if (rdeep.length) for (let i = 1; i <= 2; i++) { const p = any(rdeep); fish.push({ id: 'world/fx/fish_' + i, river: 1, x: p[0], y: p[1], bx: p[0], by: p[1], hx: p[0], hy: p[1], L: 13 + R() * 3, ph: R() * 6, al: .7, next: t + 2 + R() * 4, flee: 0, a: 0 }); }
    return { pond: !!s.zones.pond, buildMs: +(performance.now() - t0).toFixed(1), pondPts: pond, riverPts: river, all: pond.concat(river), riverDeep: rdeep, rows, fish, rings: [], glints: [], flows: [], streaks: [], next: { r: t + 1, g: t, s: t + 6, f: t, d: t, k: t },
      isWater: (x, y) => on(wm, x, y), koiOk: (x, y) => on(deep, x, y) && kd(x, y) === 1, fishOk: (x, y) => on(deep, x, y) && kd(x, y) === 2,
      dash: [dash(44, 3.6, 1.5), dash(32, 3, 1), dash(56, 4, 2)], streak: S, inFall: (x, y) => { const i = Math.floor((x - FALL[0]) * .25), j = Math.floor((y - FALL[1]) * .25); return !!FM && i >= 0 && j >= 0 && i < FW && j < FH && FM[j * FW + i] === 1; }, mf: rot(Math.atan2(FLOW[1], FLOW[0])), md: rot(.25) };
  };
  World.prototype.waterStep = function (dt) {
    const W = this.water, t = this.t, c = this.c, R = Math.random, any = a => a[Math.floor(R() * a.length)], N = W.next;
    const ring = (x, y, r, a) => { W.rings.push({ x, y, t: 0, life: 2.2, r, a }); if (W.rings.length > 12) W.rings.shift(); };
    if (t > N.r && W.all.length) { N.r = t + 1.6 + R() * 2.4; // ratilas – dažnai prie lelijos lapo krašto
      const L = []; for (const k in c.s.beds) { const [x, y] = k.split(',').map(Number); if (c.tileKind(x, y) === 'water') L.push(at(c.s.beds[k], x, y)); }
      const a = R() * 6.28, p = L.length && R() < .45 ? any(L) : null, q = p ? [p.x + Math.cos(a) * 22, p.y + Math.sin(a) * 11] : any(W.all);
      if (W.isWater(q[0], q[1])) ring(q[0], q[1], 14, .6);
    }
    if (t > N.g && W.all.length) { N.g = t + .25 + R() * .5; const p = any(W.all); W.glints.push({ x: p[0], y: p[1], t: 0, life: .7 + R() * .5, s: 2 + R() * 2 }); if (W.glints.length > 10) W.glints.shift(); }
    if (t > N.f && W.riverPts.length) { N.f = t + (this.lod ? .16 : .08); const p = any(W.riverPts); W.flows.push({ x: p[0], y: p[1], t: 0, life: 1.8 + R() * 1.4, v: 16 + R() * 8, d: FLOW, m: W.mf, im: any(W.dash), k: .75 + R() * .25 }); } // nutolinus – perpus mažiau tėkmių (ir krioklio srovių)
    if (t > N.d && W.pondPts.length) { N.d = t + .45; const p = any(W.pondPts); W.flows.push({ x: p[0], y: p[1], t: 0, life: 2.5 + R() * 2, v: 2.5, d: [.969, .247], m: W.md, im: any(W.dash), k: .45 + R() * .25 }); } // tvenkinyje – vos dreifuoja
    if (W.flows.length > 60) W.flows.shift();
    if (t > N.k) { N.k = t + (this.lod ? .08 : .04); for (let n = 0; n < 4; n++) { const j = Math.floor(R() * W.rows.length * .85), r = W.rows[j]; if (r && r[1] - r[0] > 12) { W.streaks.push({ x: r[0] + 6 + R() * (r[1] - r[0] - 12), y: FALL[1] + j * 4, t: 0, life: .9 + R() * .6, v: 120 + R() * 60, h: 30 + R() * 40 }); break; } } if (W.streaks.length > 50) W.streaks.shift(); }
    for (const r of W.rings) r.t += dt; for (const g of W.glints) g.t += dt;
    for (const f of W.flows) { f.t += dt; f.x += f.d[0] * f.v * dt; f.y += f.d[1] * f.v * dt; if (!W.isWater(f.x, f.y)) f.t = Math.max(f.t, f.life - .3); } // užplaukęs ant kranto – greit išblunka
    for (const s of W.streaks) { s.t += dt; s.y += s.v * dt; }
    for (const a of [W.rings, W.glints, W.flows, W.streaks]) for (let i = a.length - 1; i >= 0; i--) if (a[i].t > a[i].life) a.splice(i, 1);
    if (t > N.s) { N.s = t + 7 + R() * 9; const f = any(W.fish.filter(f => !f.river)); if (f) f.surf = 1.4; } // karpis kartais iškyla
    for (const f of W.fish) {
      if (f.flee > 0) f.flee -= dt;
      if (f.river) { // upės žuvelė stovi prieš srovę ir pasiūbuoja pasroviui; kas 4–9 s (išgąsdinta – iškart) šauna į kitą vietą netoliese
        if (t > f.next) { f.next = t + 4 + R() * 5; const P = W.riverDeep.filter(p => Math.hypot(p[0] - f.bx, p[1] - f.by) < 60); if (P.length) [f.hx, f.hy] = any(P); }
        const dx = f.hx - f.bx, dy = f.hy - f.by, d = Math.hypot(dx, dy), v = Math.min(d, (f.flee > 0 ? 60 : 40) * dt);
        if (d > .5) { const nx = f.bx + dx / d * v, ny = f.by + dy / d * v; if (W.fishOk(nx, ny)) { f.bx = nx; f.by = ny; } else { f.hx = f.bx; f.hy = f.by; } }
        f.a = d > 2 && dx < -1 ? Math.PI : 0; // galva prieš srovę (aukštyn upe – į dešinę); tik šaudama pasroviui – į kairę
        const sw = Math.sin(t * .7 + f.ph) * 5, x = f.bx + FLOW[0] * sw, y = f.by + FLOW[1] * sw;
        if (W.fishOk(x, y)) { f.x = x; f.y = y; } else { f.x = f.bx; f.y = f.by; }
        continue;
      }
      if (f.rest > 0) { f.rest -= dt; f.tv = .6; }
      else if (!f.tset || Math.hypot(f.tx - f.x, f.ty - f.y) < 10) { const p = any(W.pondPts); f.tx = p[0]; f.ty = p[1]; f.tset = 1; if (R() < .35) f.rest = 1 + R() * 2.5; f.tv = 5 + R() * 5; } // plaukia į atsitiktinę gilią vietą, kartais pastovi
      let da = (Math.atan2((f.ty - f.y) * 2, f.tx - f.x) - f.a) % 6.2832; if (da > 3.1416) da -= 6.2832; else if (da < -3.1416) da += 6.2832; // kryptis žemės plokštumoje (y ×2)
      f.a += Math.max(-1.2 * dt, Math.min(1.2 * dt, da));
      f.v += ((f.flee > 0 ? 34 : f.tv) - f.v) * Math.min(1, dt * (f.flee > 0 ? 6 : 1.5));
      const nx = f.x + Math.cos(f.a) * f.v * dt, ny = f.y + Math.sin(f.a) * f.v * dt * .5;
      if (W.koiOk(nx + Math.cos(f.a) * 8, ny + Math.sin(f.a) * 4)) { f.x = nx; f.y = ny; } else { f.a += 2.2 * dt * (f.ph > 3 ? 1 : -1); f.tset = 0; } // priekyje krantas – suka ir renkasi kitą tikslą (200 s modeliavime – 0 išplaukimų)
      if (f.surf > 0) { const was = f.surf; f.surf -= dt; if (was > .7 && f.surf <= .7) ring(f.x + Math.cos(f.a) * f.L * .4, f.y + Math.sin(f.a) * f.L * .2, 14, .6); }
      f.al = .62 + .36 * Math.max(0, Math.sin(Math.max(0, f.surf) / 1.4 * Math.PI)); // po vandeniu pusiau permatomas, iškilęs – beveik ne
    }
  };
  World.prototype.drawWater = function (ctx, isl, dt) {
    let n = 0; for (const z in this.c.s.zones) if (this.c.s.zones[z] && !(this.c.Z[z] || {}).island) n++; // salos kaukės nekeičia: jų atvėrimas vandens neperstato (žuvys neperšoka per salos atidengimą)
    if (this.wk !== n && (this.wf = (this.wf || 0) + 1) > 1) { this.wk = n; this.wf = 0; this.water = this.waterBuild(isl); } // atverta teritorija – kaukė iš naujo (vanduo po rūku į ją neįeina); antrame kadre: sala jau nupiešta pagrindinėje drobėje – skaitymas jos neiškoduoja antrą kartą (anksčiau – po 20 kadrų: lėtame telefone kelias sekundes nebuvo nei žuvų, nei bakstelėjimo)
    const W = this.water; if (!W) return;
    if (dt > 0) this.waterStep(dt); // nuotraukos kadras (dt 0) – du vienodi
    this.layer(ctx, 'water', W, g => this.paintWater(g, W));
  };
  // Krioklys: vanduo nuo upės slenksčio krenta per salos kraštą – dvi slenkančios srovės juostos (pasvirusios kaip krioklys), balta lūpa viršuje, apačioje putos ir lašai
  const FR = [[494.0, -525.0, -524.5], [500.0, -525.5, -512.5], [506.0, -525.5, -500.5], [512.0, -525.5, -488.5], [518.0, -525.0, -476.5], [524.0, -525.0, -464.5], [530.0, -525.0, -452.5], [536.0, -524.5, -440.5], [542.0, -524.0, -428.5], [548.0, -523.0, -425.0], [554.0, -522.0, -424.5], [560.0, -521.0, -423.5], [566.0, -520.0, -422.5], [572.0, -519.5, -421.5], [578.0, -518.5, -420.5], [584.0, -517.0, -419.0], [590.0, -516.0, -418.0], [596.0, -515.5, -416.5], [602.0, -514.5, -416.0], [608.0, -513.0, -414.5], [614.0, -512.5, -413.5], [620.0, -511.5, -412.0], [626.0, -510.5, -410.5], [632.0, -509.5, -409.0], [638.0, -508.0, -408.0], [644.0, -507.0, -407.0], [650.0, -506.5, -405.5], [656.0, -505.5, -404.0], [662.0, -504.5, -403.5], [668.0, -504.0, -402.0], [674.0, -502.5, -401.0], [680.0, -502.0, -399.5], [686.0, -501.0, -398.5], [692.0, -500.0, -397.0], [698.0, -499.0, -396.0], [704.0, -498.0, -395.0], [710.0, -497.0, -393.5], [716.0, -495.5, -392.5], [722.0, -495.0, -391.0], [728.0, -494.0, -390.0], [734.0, -493.0, -389.5], [740.0, -492.0, -388.0], [746.0, -491.0, -386.5], [752.0, -490.5, -385.5], [758.0, -489.0, -384.5], [764.0, -488.0, -383.5], [770.0, -487.5, -382.0], [776.0, -486.0, -381.0], [782.0, -485.5, -380.5], [788.0, -484.5, -379.5], [794.0, -483.5, -378.0], [800.0, -482.5, -376.5], [806.0, -481.5, -376.0], [812.0, -480.5, -374.0], [818.0, -480.0, -372.5], [824.0, -478.5, -371.5], [830.0, -477.5, -370.0], [836.0, -477.0, -369.0], [842.0, -476.0, -368.0], [848.0, -473.5, -367.0], [854.0, -472.0, -366.0], [860.0, -471.5, -365.0], [866.0, -470.0, -364.0], [872.0, -469.5, -362.5], [878.0, -468.5, -361.5], [884.0, -467.5, -360.5], [890.0, -467.0, -359.0], [896.0, -466.0, -359.5], [902.0, -465.5, -359.5], [908.0, -464.0, -358.0], [914.0, -464.0, -357.0], [920.0, -462.5, -356.5], [926.0, -462.0, -355.0], [932.0, -461.0, -353.5], [938.0, -459.5, -352.5], [944.0, -459.0, -352.0], [950.0, -458.0, -350.5], [956.0, -456.5, -349.0], [962.0, -456.0, -348.5], [968.0, -454.5, -347.5], [974.0, -453.0, -346.0], [980.0, -451.5, -345.5], [986.0, -451.5, -344.5], [992.0, -450.0, -343.0], [998.0, -449.0, -341.5], [1004.0, -448.0, -340.0], [1010.0, -447.0, -340.0], [1016.0, -447.0, -338.5], [1022.0, -445.5, -337.0], [1028.0, -444.0, -336.0], [1034.0, -443.0, -335.0], [1040.0, -442.5, -333.5], [1046.0, -441.0, -332.5], [1052.0, -439.5, -332.0], [1058.0, -438.5, -330.5], [1064.0, -438.0, -330.0], [1070.0, -436.5, -329.0], [1076.0, -436.0, -327.5], [1082.0, -435.0, -326.0], [1088.0, -433.0, -324.5], [1094.0, -433.0, -324.0], [1100.0, -431.5, -323.0], [1106.0, -431.5, -321.5], [1112.0, -445.5, -320.5], [1118.0, -448.5, -320.0], [1124.0, -450.0, -318.5], [1130.0, -449.5, -317.0], [1136.0, -447.5, -316.0], [1142.0, -447.5, -315.5], [1148.0, -456.0, -314.0], [1154.0, -459.0, -312.0], [1160.0, -459.5, -311.0], [1166.0, -458.0, -310.5], [1172.0, -456.0, -309.0], [1178.0, -453.0, -307.5], [1184.0, -450.0, -306.0], [1190.0, -445.0, -306.0], [1196.0, -436.0, -304.5], [1202.0, -412.0, -290.0], [1208.0, -408.5, -285.0], [1214.0, -409.0, -283.0], [1220.0, -410.0, -283.0], [1226.0, -410.5, -281.5], [1232.0, -409.0, -276.0], [1238.0, -406.5, -272.5], [1244.0, -403.5, -271.0], [1250.0, -399.5, -269.5], [1256.0, -394.0, -269.5], [1262.0, -359.0, -270.0], [1268.0, -357.0, -272.5], [1274.0, -354.5, -279.5], [1280.0, -350.5, -309.0], [1286.0, -344.5, -311.5], [1292.0, -338.0, -315.5]]; // [v, u0, u1] – 21 mastelio pasaulio vienetai (tools: scratchpad fall_shape.py iš seno paveikslo)
  const FSL = (FR[FR.length - 1][1] + FR[FR.length - 1][2] - FR[8][1] - FR[8][2]) / 2 / (FR[FR.length - 1][0] - FR[8][0]); // krioklio nuolydis (dx/dy)
  const fallTex = (w, h, n, light) => { // vertikalios srovės juostos; kartojasi aukštyn-žemyn be siūlės
    const e = document.createElement('canvas'); e.width = w; e.height = h; const g = e.getContext('2d');
    if (!light) { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#5cc4f0'); gr.addColorStop(.5, '#8fdcfb'); gr.addColorStop(1, '#4bb3e6'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const x = R() * w, y = R() * h, L = h * (.25 + R() * .5), lw = 1.5 + R() * (light ? 3 : 5);
      const col = light ? `rgba(255,255,255,${.35 + R() * .5})` : R() < .5 ? `rgba(255,255,255,${.25 + R() * .35})` : `rgba(40,140,200,${.2 + R() * .3})`;
      for (const dy of [-h, 0, h]) { const gr = g.createLinearGradient(0, y + dy, 0, y + dy + L); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, col); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - lw / 2, y + dy, lw, L); }
    }
    return e;
  };
  World.prototype.drawFall = function (ctx) {
    const K = this.N / 21, t = this.anim ? this.t : 0;
    const F = this.fall && this.fall.K === K ? this.fall : (this.fall = (() => {
      const p = new Path2D(); FR.forEach((r, i) => i ? p.lineTo(r[1] * K, r[0] * K) : p.moveTo(r[1] * K, r[0] * K)); for (let i = FR.length - 1; i >= 0; i--) p.lineTo(FR[i][2] * K, FR[i][0] * K); p.closePath();
      const A1 = fallTex(96, 256, 46, 0), A2 = fallTex(96, 256, 22, 1), L = FR[FR.length - 1];
      const foam = []; for (let i = 0; i < 12; i++) foam.push({ x: (L[1] - 12 + (L[2] - L[1] + 24) * (i / 11) + (i % 2 ? 10 : -10)) * K, y: (L[0] - 80 + (i * 37 % 75)) * K, r: (20 + i * 7 % 18) * K, ph: i * 1.7 });
      return { K, p, foam, P1: ctx.createPattern(A1, 'repeat'), P2: ctx.createPattern(A2, 'repeat'), top: FR[0], bot: L };
    })());
    ctx.save();
    ctx.clip(F.p);
    const mv = (P, v, sc) => { P.setTransform && P.setTransform(new DOMMatrix([sc, 0, FSL * sc, sc, F.top[1] * K, F.top[0] * K + (t * v) % (256 * sc)])); ctx.fillStyle = P; ctx.fill(F.p); };
    mv(F.P1, 150 * K, 1.1 * K); ctx.globalAlpha = .85; mv(F.P2, 260 * K, 1.1 * K); ctx.globalAlpha = 1;
    const y0 = F.top[0] * K, lip = ctx.createLinearGradient(0, y0, 0, y0 + 70 * K); lip.addColorStop(0, 'rgba(255,255,255,.85)'); lip.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = lip; ctx.fillRect(F.top[1] * K - 40, y0, 400 * K, 70 * K); // lūpa – vanduo persilenkia per kraštą
    ctx.restore();
    ctx.save(); ctx.fillStyle = '#fff'; // putos – burbuliuoja; lašai – krenta ir išnyksta
    for (const f of F.foam) { const s = 1 + Math.sin(t * 3 + f.ph) * .14; ctx.globalAlpha = .85; ctx.beginPath(); ctx.arc(f.x + Math.sin(t * 1.7 + f.ph) * 3 * K, f.y, f.r * s, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#c9efff';
    for (let i = 0; i < 16; i++) { const q = (t * .7 + i / 16) % 1, h = (i * 97 % 100) / 100 - .5, x = ((F.bot[1] + F.bot[2]) / 2 + h * 90 + q * h * 60) * K, y = (F.bot[0] - 20 + q * 140 + q * q * 90) * K;
      ctx.globalAlpha = (1 - q) * .9; ctx.beginPath(); ctx.ellipse(x, y, 3 * K, 4.5 * K, 0, 0, 7); ctx.fill(); }
    ctx.restore();
  };
  World.prototype.paintWater = function (ctx, W) {
    const t = this.t, m = ctx.getTransform(), k = m.a, a = this.screenToWorld(0, 0), b = this.screenToWorld(this.W, this.H), inV = (x, y, e) => x > a.x - e && x < b.x + e && y > a.y - e && y < b.y + e; // tik ekrane ± piešinio pusė (e): su bendra 80–120 px parašte daug piešta už krašto
    ctx.save();
    if (!this.lod) for (const f of W.fish) if (inV(f.x, f.y, 20)) this.drawFish(ctx, f, t); // nutolinus žuvys – vos keli taškai, o kainuoja kaip 15 piešinių: nepiešiamos
    for (const f of W.flows) { if (!inV(f.x, f.y, 36)) continue; const q = f.m, im = f.im; ctx.globalAlpha = f.k * Math.sin(Math.min(1, f.t / f.life) * Math.PI); ctx.setTransform(k * q[0], k * q[1], k * q[2], k * q[3], k * f.x + m.e, k * f.y + m.f); ctx.drawImage(im, -im.width / 4, -im.height / 4, im.width / 2, im.height / 2); }
    ctx.setTransform(m); ctx.fillStyle = '#fff';
    for (const r of W.rings) {
      if (r.t < 0 || !inV(r.x, r.y, 30)) continue; const q = r.t / r.life, rr = 2 + (r.r - 2) * (1 - (1 - q) * (1 - q));
      ctx.globalAlpha = r.a * (1 - q) * (1 - q * .3); ctx.beginPath(); ctx.ellipse(r.x, r.y, rr, rr * .5, 0, 0, 7);
      ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
    for (const g of W.glints) { // saulės blyksnis – keturkampė žvaigždutė
      if (!inV(g.x, g.y, 10)) continue; const q = Math.sin(g.t / g.life * Math.PI), s = g.s * q, x = g.x, y = g.y; ctx.globalAlpha = .9 * q; ctx.beginPath();
      ctx.moveTo(x - s, y); ctx.lineTo(x, y - s * .28); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s * .28); ctx.closePath(); ctx.moveTo(x - s * .2, y); ctx.lineTo(x, y - s * .9); ctx.lineTo(x + s * .2, y); ctx.lineTo(x, y + s * .9); ctx.closePath(); ctx.fill();
    }
    for (const s of W.streaks) if (inV(s.x, s.y, 80)) { // nukerpama ties krioklio apačia (salos kraštu) – žemiau dangus; ≤8 px tarpai kaukėje (akmenukai krioklyje) – ne kraštas
      let e = s.y; const y0 = s.y - s.h / 2, y1 = s.y + s.h / 2; if (W.inFall(s.x, e)) while (e < y1 && (W.inFall(s.x, e + 4) || W.inFall(s.x, e + 8) || W.inFall(s.x, e + 12))) e += 4; else while (e > y0 && !W.inFall(s.x, e)) e -= 4;
      const q = Math.min(1, (e + 4 - y0) / s.h); if (e <= y0 || q <= 0) continue; const S = W.streak;
      ctx.globalAlpha = .85 * Math.sin(s.t / s.life * Math.PI); ctx.drawImage(S, 0, 0, S.width, S.height * q, s.x - 4, y0, 8, s.h * q);
    }
    ctx.restore();
  };
  World.prototype.drawFish = function (ctx, f, t) { // karpis – iš viršaus, guli vandens plokštumoje (sukamas, uodega mojuoja: 2 dalys); upės žuvelė – iš šono, tik apverčiama
    const im = small(f.id); if (!im) return;
    const L = f.L, H = L * im.height / im.width;
    ctx.save(); ctx.translate(f.x, f.y); ctx.globalAlpha = f.al;
    if (f.river) { ctx.scale(f.a ? -1 : 1, 1); ctx.rotate(Math.sin(t * 2.6 + f.ph) * .06); ctx.drawImage(im, -L / 2, -H / 2, L, H); ctx.restore(); return; }
    const sx = im.width * .45, wig = Math.sin(t * (4 + f.v * .5) + f.ph) * (.16 + Math.min(.2, f.v * .015));
    ctx.scale(1, .5); ctx.rotate(f.a + wig * .3);
    ctx.save(); ctx.translate(-L * .05, 0); ctx.rotate(wig * 1.3); ctx.drawImage(im, 0, 0, sx, im.height, -L * .45, -H / 2, L * .45 + .5, H); ctx.restore(); // uodega lenkiasi, galva tiesi
    ctx.drawImage(im, sx, 0, im.width - sx, im.height, -L * .05, -H / 2, L * .55, H);
    ctx.restore();
  };
  World.prototype.waterTap = function (x, y) { // bakstelėtas atviras vanduo: dvigubas ratilas, žuvys išsibaido, pliūkštelėjimas
    const W = this.water, t = this.t;
    W.rings.push({ x, y, t: 0, life: 1.6, r: 26, a: .9 }, { x, y, t: -.25, life: 1.6, r: 18, a: .7 }); if (W.rings.length > 12) W.rings.splice(0, W.rings.length - 12);
    for (const f of W.fish) {
      const dx = f.x - x, dy = (f.y - y) * 2; if (Math.hypot(dx, dy) > 90) continue;
      if (!f.river) { f.a = Math.atan2(dy, dx); f.flee = 1.1; f.tset = 0; continue; }
      let b = null, bd = -1; for (const p of W.riverDeep) { const e = Math.hypot(p[0] - x, p[1] - y); if (e > bd && Math.hypot(p[0] - f.bx, p[1] - f.by) < 80) { bd = e; b = p; } } // kuo toliau nuo piršto, bet netoli
      if (b) { f.hx = b[0]; f.hy = b[1]; f.flee = .8; f.next = t + 3 + Math.random() * 4; }
    }
    if (window.SodasAudio) window.SodasAudio.play('water', { vol: .5 });
  };
  World.prototype.drawJets = function (ctx, x, y) { // fontano lašai (paveikslas wu 48, inkaras .5/.9): lankais iš čiaupo į viršutinį dubenį, nupieštomis kraštinėmis srovėmis – į apatinį; apatiniame – ratilas
    const t = this.t; ctx.save(); ctx.fillStyle = '#f4fbff';
    for (let i = 0; i < 8; i++) {
      const s = i & 1 ? 1 : -1, q = (t / .9 + i * .29) % 1, up = i < 6; ctx.globalAlpha = .9 * Math.sin(q * Math.PI);
      ctx.beginPath(); ctx.arc(up ? x + s * (2 + 10 * q) : x + s * 9.4, up ? y - 55 + 15 * q - 16 * q * (1 - q) : y - 38.5 + 7.5 * q * q, .7, 0, 7); ctx.fill();
    }
    const q = t / 1.5 % 1; ctx.globalAlpha = .55 * (1 - q); ctx.strokeStyle = '#fff'; ctx.lineWidth = .5; ctx.beginPath(); ctx.ellipse(x + 7, y - 31, 1 + 4 * q, .5 + 2 * q, 0, 0, 7); ctx.stroke();
    ctx.restore();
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
    const BD = this.c.s.beds, nat = key => { const b = BD[key]; return !!b && !b.fence; }; // iškasta be tvorelės – tikra dirva iš salos paveikslo, be rėmo
    const RISE = 3, T = 5.5, has = (x, y) => set.has(x + ',' + y) && !nat(x + ',' + y), P = () => new Path2D();
    let nN = 0; const soilN = P(), edgeN = P(), rN = P(), gN = P(), kN = P(), kL = P(), tuftN = [], isN = (x, y) => set.has(x + ',' + y) && nat(x + ',' + y);
    const soil = P(), wS = P(), wE = P(), seam = P(), foot = P(), back = P(), rim = P(), ridge = P(), groove = P(), cD = P(), cB = P(), cL = P(), pL = P(), pR = P(), pC = P();
    const line = (Q, a, b, dy) => { Q.moveTo(a.x, a.y + dy); Q.lineTo(b.x, b.y + dy); }, oval = (Q, x, y, rx, ry) => { Q.moveTo(x + rx, y); Q.ellipse(x, y, rx, ry, 0, 0, 7); };
    for (const key of set) {
      const [x, y] = key.split(',').map(Number); if (vis && !vis(x, y)) continue;
      if (nat(key)) {
        nN++; const a = iso(x, y), b = iso(x + 1, y), q = iso(x + 1, y + 1), d = iso(x, y + 1);
        soilN.moveTo(a.x, a.y); soilN.lineTo(b.x, b.y); soilN.lineTo(q.x, q.y); soilN.lineTo(d.x, d.y); soilN.closePath();
        let h = (x * 73856093 ^ y * 19349663) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
        for (let i = 0; i < 3; i++) { const f = (i + .5) / 3, u = iso(x + f, y), v = iso(x + f, y + 1); rN.moveTo(u.x, u.y - .6); rN.lineTo(v.x, v.y - .6); gN.moveTo(u.x, u.y + 2.2); gN.lineTo(v.x, v.y + 2.2); } // vagos išilgai y – gretimose susijungia
        for (let i = 0; i < 5; i++) { const g = iso(x + .1 + rnd() * .8, y + .1 + rnd() * .8), r = .9 + rnd() * 1.2; kN.moveTo(g.x + r, g.y); kN.ellipse(g.x, g.y, r, r * .6, 0, 0, 7); kL.moveTo(g.x - r * .3 + r * .45, g.y - r * .25); kL.ellipse(g.x - r * .3, g.y - r * .25, r * .45, r * .25, 0, 0, 7); } // grumsteliai
        for (const [open, p0, p1] of [[!isN(x, y - 1), a, b], [!isN(x + 1, y), b, q], [!isN(x, y + 1), d, q], [!isN(x - 1, y), a, d]]) if (open) {
          edgeN.moveTo(p0.x, p0.y); edgeN.lineTo(p1.x, p1.y);
          for (let i = 0; i < 2; i++) if (rnd() < .8) { const f = .18 + rnd() * .64; tuftN.push([p0.x + (p1.x - p0.x) * f, p0.y + (p1.y - p0.y) * f + 2, rnd(), rnd(), rnd()]); }
        }
        continue;
      }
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
    const sim = A.img('world/terrain/island_soil'); let sp = null; // ta pati sala, visa iškasta – dirva dera prie salos šviesos
    if (sim) { const k = this.N / 21, sc = sim.width / (1640 * k); sp = ctx.createPattern(sim, 'no-repeat'); sp.setTransform(new DOMMatrix([1 / sc, 0, 0, 1 / sc, -820 * k, -80 * k])); }
    if (nN) {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.fillStyle = tex ? this.soilPat : sp || '#6e4224'; ctx.fill(soilN); // salos dirva turi ilgas vagas – per kelias lysves atrodė kaip lentos
      ctx.save(); ctx.clip(soilN); // įdubusi dirva: tamsesni kraštai prie žolės
            ctx.fillStyle = 'rgba(40,18,5,.45)'; ctx.fill(kN); ctx.fillStyle = 'rgba(205,150,100,.45)'; ctx.fill(kL);
      ctx.strokeStyle = 'rgba(30,14,4,.28)'; ctx.lineWidth = 16; ctx.stroke(edgeN);
      ctx.strokeStyle = 'rgba(30,14,4,.4)'; ctx.lineWidth = 6; ctx.stroke(edgeN); ctx.restore();
      ctx.strokeStyle = 'rgba(58,96,18,.55)'; ctx.lineWidth = 2.4; ctx.stroke(edgeN); // žolės kraštelis
      for (const [px, py, r1, r2, r3] of tuftN) { // žolės kuokšteliai užlenda ant dirvos krašto
        const id = 'world/deco/tuft' + (1 + Math.floor(r1 * 4)), im = A.img(id), r = A.reg[id]; if (!im || !r) continue;
        const ww = 12 + r2 * 7, hh = ww * r.h / r.w; ctx.save(); if (r3 < .5) { ctx.translate(px, 0); ctx.scale(-1, 1); ctx.translate(-px, 0); }
        ctx.drawImage(im, px - ww * r.a[0], py - hh * r.a[1], ww, hh); ctx.restore();
      }
      ctx.restore();
    }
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
    const yy = tree ? y - 7 : y, sw = this.wind(x, yy) * (tree ? .025 : .045); // vėjyje lenkiasi nuo pagrindo (šaknys vietoje), ne sukasi; be animacijų – stovi
    ctx.transform(1, 0, -sw, 1, sw * yy, 0); // šlytis ir tiksliai atvirkštinė – be save/restore (48 augalai kadrui)
    const r = A.draw(ctx, id, x, yy, (A.reg[id] && A.reg[id].wu || 64) * (tree ? .8 : 1));
    ctx.transform(1, 0, sw, 1, -sw * yy, 0);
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
    const SC = st.sc || 1, w = 64 * bd.size[0] * 1.3 * (1 + .03 * (L - 1)) * SC; // st.sc – mamos pasirinktas dydis
    if (id) {
      const ww = (A.reg[id].wu || w / SC) * SC; shadow(ctx, x, y - 2, ww * .85, .42); // be pamato plokštės – pastatas stovi tiesiai ant žolės
      const r = A.draw(ctx, id, x, y, A.reg[id].wu ? A.reg[id].wu * (1 + .03 * (L - 1)) * SC : w, st.flip, alpha);
      if (r) { bldTufts(ctx, x, y, ww, bd.id.length * 7 + bd.id.charCodeAt(0), alpha); return r; }
    }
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
  const BC = new Map(), BS = 4; // burbuliukų podėlis: tekstas su šešėliu ir jaustuku piešiamas kartą (BS – raiška), kadre – tik drawImage (anksčiau ~120 shadowBlur+emoji kadre)
  if (typeof document !== 'undefined' && document.fonts) document.fonts.addEventListener('loadingdone', () => BC.clear()); // Baloo įsikėlė – perpiešti
  World.prototype.bubble = function (ctx, x, y, txt, cls, frac) {
    if (this.cam.z < .45 || this.photo) return null; // nuotraukoje – be užrašų
    const fq = frac != null ? Math.round(frac * 20) / 20 : null, key = txt + '|' + cls + '|' + fq;
    let e = BC.get(key);
    if (!e) {
      const cv = document.createElement('canvas'), g = cv.getContext('2d'); g.font = '800 8px Baloo, "Segoe UI Emoji", sans-serif';
      const tw = g.measureText(txt).width, w = tw + (fq != null ? 30 : 10), h = 13, P = 5;
      cv.width = Math.ceil((w + 2 * P) * BS); cv.height = Math.ceil((h + 4 + 2 * P) * BS);
      g.scale(BS, BS); g.translate(P, P); g.font = '800 8px Baloo, "Segoe UI Emoji", sans-serif'; g.textAlign = 'center';
      const x0 = 0, y0 = 0, xm = w / 2;
      g.fillStyle = cls === 'go' ? '#5fb236' : cls === 'ok' ? '#f0ffe4' : cls === 'buy' ? 'rgba(255,248,230,.92)' : '#fff';
      g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 3 * BS; g.shadowOffsetY = BS;
      A.rr(g, x0, y0, w, h, 6.5); g.fill(); g.shadowColor = 'transparent';
      g.beginPath(); g.moveTo(xm - 3, y0 + h); g.lineTo(xm, y0 + h + 3.5); g.lineTo(xm + 3, y0 + h); g.fill();
      if (cls === 'ok') { g.strokeStyle = '#5fb236'; g.lineWidth = 1.2; A.rr(g, x0, y0, w, h, 6.5); g.stroke(); }
      g.fillStyle = cls === 'go' ? '#fff' : '#5a3517';
      g.fillText(txt, fq != null ? x0 + 4 + tw / 2 : xm, y0 + 9.5);
      if (fq != null) { const bx = x0 + w - 24; g.fillStyle = '#e6dcc8'; A.rr(g, bx, y0 + 5, 20, 3.5, 1.7); g.fill(); g.fillStyle = '#6cc43a'; A.rr(g, bx, y0 + 5, Math.max(2, 20 * fq), 3.5, 1.7); g.fill(); }
      e = { cv, w, h, P }; BC.set(key, e); if (BC.size > 300) BC.delete(BC.keys().next().value); // laikmačiai keičiasi kas sekundę – seniausi išmetami
    }
    const x0 = x - e.w / 2, y0 = y - e.h - 4;
    ctx.drawImage(e.cv, x0 - e.P, y0 - e.P, e.cv.width / BS, e.cv.height / BS);
    return [x0, y0, x0 + e.w, y0 + e.h + 4];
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
    if (c.B[id].make && c.stock(id) >= 1) return { txt: `${c.itemInfo(c.B[id].make.item).emoji} ×${Math.floor(c.stock(id))}`, cls: 'ok' };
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
        if (this.tool) st.pt = setTimeout(() => { // palaikius pirštą vietoje – vedant kasama / tiesiamas takas; kitaip vienas pirštas slenka žemėlapį
          if (start === st && !st.moved && P.size === 1) { st.paint = true; this.painting = true; this.hoverAt(sx, sy); navigator.vibrate && navigator.vibrate(25); }
        }, 350);
        if (h && this.onPress) this.onPress(h); // perkėlimo režime daiktas paimamas vos prisilietus
        if (h && !this.place && this.onHold) st.hold = setTimeout(() => { // ilgas paspaudimas – pastatas (ir turgelis, būdos, kurių bakstelėjimas atidaro meniu), dekoracija ar lysvė pakyla tempti
          if (start === st && !st.moved && P.size === 1 && this.onHold(h)) { navigator.vibrate && navigator.vibrate(25); this.grabAt(st, sx, sy); }
        }, 550);
        this.grabAt(st, sx, sy);
      }
      if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; if (start) { start.moved = true; start.grab = null; start.pinch = true; clearTimeout(start.hold); clearTimeout(start.pt); } this.drag = null; this.painting = false; } // po dviejų pirštų likęs pirštas nebekasa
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
        if (Math.hypot(dx, dy) > 8) { start.moved = true; clearTimeout(start.hold); clearTimeout(start.pt); }
        if (start.moved && start.grab && this.place) { this.drag = { x: e.clientX, y: e.clientY, g: start.grab }; this.dragPlace(); }
        else if (start.moved && start.paint && this.tool && this.onTool && !start.pinch) { // įrankis: vedant pirštu kasama / tiesiamas takas per visus langelius po pirštu
          const r = cv.getBoundingClientRect(), a = start.lp || [start.x, start.y], n = Math.ceil(Math.hypot(e.clientX - a[0], e.clientY - a[1]) / Math.min(6, 8 * this.cam.z)); // greitas brūkštelėjimas – ir tarpiniai langeliai
          for (let i = start.lp ? 1 : 0; i <= n; i++) {
            const t = this.hoverAt(a[0] + (e.clientX - a[0]) * i / (n || 1) - r.left, a[1] + (e.clientY - a[1]) * i / (n || 1) - r.top), l = start.lt;
            if (l && l.x === t.x && l.y === t.y) continue;
            if (l && l.x !== t.x && l.y !== t.y) this.onTool(t.x, l.y, true); // įstrižai per kampą – pirma šalia, kad takas / lysvė nenutrūktų
            this.onTool(t.x, t.y, true); start.lt = t;
          }
          start.lp = [e.clientX, e.clientY];
        }
        else if (start.moved && (!start.paint || start.pinch)) { this.cam.x = start.cx - dx / this.cam.z; this.cam.y = start.cy - dy / this.cam.z; this.clamp(); } // kasti pradėjęs pirštas kameros nestumia ir užsidarius įrankiui (brūkšnio viduryje atsidarė langas)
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
        clearTimeout(start.hold); clearTimeout(start.pt);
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
    if (this.anim && this.water && h.t === 'tile' && !this.c.s.beds[h.x + ',' + h.y] && this.water.isWater(w.x, w.y)) this.waterTap(w.x, w.y); // atviras vanduo; lelijos lysvė – kaip anksčiau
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
