// Kaimynai, karma, stiliai ir istorija (2026-12-31). Tik taisyklės, be DOM – veikia ir naršyklėje, ir Node testuose.
// Kaimynų sodai nesaugomi: jie apskaičiuojami iš laiko, todėl auga ir uždarius žaidimą. Mamos įraše yra tik s.nb (karma, draugystė, laiškai, stiliai).
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', Core = node ? require('./core.js') : root.SodasCore, P = Core.prototype;
  const HR = 3600e3, SLOT = 3 * HR, ASK = 8 * HR, k = (x, y) => x + ',' + y;
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
  const rn = (...a) => hash(a.join('|')) / 4294967296, pick = (L, r) => L[Math.floor(r * L.length) % L.length], cap = (v, a, b) => Math.max(a, Math.min(b, v));

  const NB = Core.NB = {
    aldona: { id: 'aldona', name: 'Aldona', gen: 'Aldonos', dat: 'Aldonai', loc: 'pas Aldoną', emoji: '👩‍🌾', about: 'Myli gėles, uogienę ir senas dainas.', fem: 1, like: ['flower', 'berry', 'herb'], styles: [[6, 'r50'], [12, 'saldu'], [18, 'jap']] },
    jonas: { id: 'jonas', name: 'Jonas', gen: 'Jono', dat: 'Jonui', loc: 'pas Joną', emoji: '👨‍🌾', about: 'Myli daržoves, žvejybą ir visokius išradimus.', fem: 0, like: ['vegetable', 'grain', 'herb'], styles: [[7, 'r90'], [13, 'cyber'], [20, 'space']] }
  };
  const IDS = Core.NBIDS = Object.keys(NB);
  // Stiliai: good – kokio gerumo lygio reikia
  const ST = Core.STYLES = {
    r50: { id: 'r50', name: '50-ųjų sodas', emoji: '🎷', good: 2, desc: 'Mėtinė, koralinė ir kreminė, šachmatiniai takai, muzikos automatas.' },
    r90: { id: 'r90', name: '90-ųjų sodas', emoji: '📼', good: 3, desc: 'Ryškios spalvos, kasetės, disko rutulys ir linksmi raštai.' },
    saldu: { id: 'saldu', name: 'Saldainių sodas', emoji: '🍭', good: 4, desc: 'Ledinukai, glajus ir braškinio pieno upelis.' },
    cyber: { id: 'cyber', name: 'Kibernetinis sodas', emoji: '🤖', good: 5, desc: 'Šviesūs neoniniai kraštai, hologramos ir robotukas.' },
    jap: { id: 'jap', name: 'Japoniškas sodas', emoji: '🌸', good: 6, desc: 'Sakuros, raudoni vartai ir akmeniniai žibintai.' },
    space: { id: 'space', name: 'Kosmoso sodas', emoji: '🚀', good: 7, desc: 'Mėnulio žolė, raketa, planetos ir žvaigždžių vanduo.' }
  };
  const PARTS = Core.PARTS = { isl: ['🏝️', 'Sala ir augmenija'], bld: ['🏡', 'Pastatai'], dec: ['🎀', 'Dekoracijos'], wat: ['💧', 'Vanduo'] };
  const SCOST = [20, 40, 80], SIDX = Object.keys(ST);
  const RANKS = Core.RANKS = ['Kiemelis', 'Darželis', 'Sodelis', 'Gražus sodas', 'Didysis sodas', 'Svajonių sodas', 'Stebuklų sodas', 'Sodų karalystė', 'Žvaigždžių sodas', 'Amžinasis sodas'];

  // ---------- Būsena ----------
  P.nb = function () {
    const s = this.s, n = s.nb || (s.nb = {}), w = s.lastWall || Date.now(), D = { v: 1, t0: w, last: w, karma: 0, sum: 0, n: {}, msg: [], own: {}, on: { isl: '', bld: '', dec: '', wat: '' }, stars: {}, tale: 0, end: 0 };
    for (const f in D) if (n[f] == null) n[f] = D[f];
    for (const id of IDS) if (!n.n[id]) n.n[id] = { xp: 0, fr: 0, lv: 0, done: { s: -1, k: [] }, ask: -1, un: 0 };
    return n;
  };
  P.goodLevel = function () { let L = 1; const S = this.nb().sum; while (S >= 7.5 * L * (L + 1)) L++; return L; };
  P.goodNext = function () { const L = this.goodLevel(); return [this.nb().sum - 7.5 * L * (L - 1), 15 * L]; };
  P.addKarma = function (n) {
    const b = this.nb(), L = this.goodLevel(); b.karma += n; b.sum += n; this.count('karma', null, n);
    if (this.goodLevel() > L) this.emit('good', { level: this.goodLevel(), styles: SIDX.filter(i => ST[i].good > L && ST[i].good <= this.goodLevel()) });
  };
  P.rank = function () { const b = this.nb(); return Math.min(RANKS.length - 1, TALE.slice(0, b.tale).filter(q => q.chapEnd).length + Math.floor(b.end / 5)); };

  // ---------- Kaimyno sodas (iš laiko) ----------
  // Augimas: pradžioje greitesnis, paskui lėtėja; mamos pagalba (xp) paspartina
  P.nbLevel = function (id, wall) { const b = this.nb(), h = Math.max(0, (wall - b.t0) / HR) + 20 + b.n[id].xp * .35; return Math.floor(Math.sqrt(h / 2.2)) + 1; };
  P.nbStyle = function (id, wall) { const L = this.nbLevel(id, wall), a = NB[id].styles.filter(q => q[0] <= L).pop(); if (!a) return null; return { id: a[1], l: cap(1 + Math.floor((L - a[0]) / 2), 1, 3) }; };
  const ZN = [['flower_garden', 'Gėlynas', 1], ['bruno_playground', 'Daržas', 1], ['murze_corner', 'Uogynas', 9], ['orchard', 'Vaismedžiai', 6], ['pond', 'Tvenkinys', 1]];
  const ISLQ = { aldona: [['nb_rozyne', 'Rožių sala', 12], ['nb_salos2', 'Uogienių sala', 18]], jonas: [['nb_zvejyba', 'Žvejų sala', 12], ['nb_dirbtuves', 'Išradimų sala', 18]] };
  const HOUSES = [['turgelis', 'flower_garden', 1], ['sandelis', 'flower_garden', 2], ['vandens_bokstas', 'bruno_playground', 3], ['avilys', 'flower_garden', 4], ['dirbtuves', 'bruno_playground', 5], ['arbatine', 'pond', 6], ['sekline', 'orchard', 7], ['kompostine', 'orchard', 8], ['verpykla', 'murze_corner', 9], ['vistide', 'murze_corner', 10], ['malunas', 0, 12], ['avide', 0, 14], ['prekystalis', 1, 18], ['karvide', 1, 20]];
  const HOUSEJ = [['turgelis', 'flower_garden', 1], ['dirbtuves', 'flower_garden', 2], ['sandelis', 'bruno_playground', 3], ['vandens_bokstas', 'bruno_playground', 4], ['kompostine', 'pond', 5], ['malunas', 'orchard', 6], ['sekline', 'orchard', 8], ['karvide', 'murze_corner', 9], ['ozkide', 'murze_corner', 11], ['anciu_namelis', 0, 12], ['avilys', 0, 14], ['prekystalis', 1, 18], ['kiaulide', 1, 20]];
  const MAPS = {};
  function nbMap(id) { // salos forma: Aldonos – keturlapis, Jono – banguota su upeliu iki krašto
    if (MAPS[id]) return MAPS[id]; const N = 27, C = 13, M = [], A = id === 'aldona', px = A ? 13 : 8, py = A ? 7 : 15;
    const land = (x, y) => { const a = Math.atan2(y - C, x - C), r = Math.hypot(x - C, y - C); return r < (A ? 10.6 + 1.5 * Math.cos(4 * a) : 10.6 + 1.1 * Math.sin(3 * a + 1) + .7 * Math.cos(5 * a)); };
    for (let y = 0; y < N; y++) { let r = ''; for (let x = 0; x < N; x++) {
      if (!land(x, y)) { r += '.'; continue; } const w = Math.hypot((x - px) / (A ? 2.9 : 2.3), (y - py) / 2.2);
      if (w < 1) { r += '~'; continue; } if (!A && y === py && x < px) { r += 'r'; continue; } if (w < 1.75) { r += '5'; continue; }
      const q = Math.hypot(x - C, y - C) < 4.4 ? 0 : Math.floor((Math.atan2(y - C, x - C) + 2 * Math.PI) % (2 * Math.PI) / (Math.PI / 2)); r += [1, 2, 4, 3][q];
    } M.push(r); } return MAPS[id] = M;
  }
  function nbData(D, id) { // D kaimynui: savas žemėlapis, teritorijos ir salos; augalai, dekoracijos ir pastatų rūšys – tos pačios
    const M = nbMap(id), last = (f) => { for (let i = 26; i >= 0; i--) if (f(i)) return i; }, first = f => { for (let i = 0; i < 27; i++) if (f(i)) return i; }, on = (x, y) => (M[y] || '')[x] !== '.' && !!(M[y] || '')[x];
    const disc = bx => Array.from({ length: 11 }, (_, y) => Array.from({ length: 11 }, (_, x) => x === bx[0] && y === bx[1] ? 'b' : Math.hypot(x - 5, y - 5) < 5.2 + .4 * Math.sin(Math.atan2(y - 5, x - 5) * 3) ? 'g' : '.').join('')), hx = last(x => on(x, 13)), hy = first(y => on(13, y));
    const I = ISLQ[id], isl = [{ id: I[0][0], name: I[0][1], o: [hx + 9, 8], w: 11, h: 11, head: [hx, 13], land: [hx + 9, 13], mask: disc([0, 5]) }, { id: I[1][0], name: I[1][1], o: [8, hy - 19], w: 11, h: 11, head: [13, hy], land: [13, hy - 9], mask: disc([5, 10]) }].map((q, i) => Object.assign({ desc: '', img: '-', say: {}, allow: {}, road: [[...q.head, 13, 13]], need: I[i][2] }, q));
    return Object.assign({}, D, { zones: { map: M, zones: ZN.map(([i, name, need], n) => ({ id: i, num: n + 1, name, desc: '', unlockLevel: need, cost: 0, stars: 0, beds: [] })), islands: isl }, buildings: [] });
  }
  const LAY = {};
  function layout(D, id) { // vietos parenkamos vieną kartą: pastatai, takai, lysvės, dekoracijos; lygis tik atidengia
    if (LAY[id]) return LAY[id]; const D2 = nbData(D, id), c = new Core(D2); c.newState(0); for (const z of [...D2.zones.zones, ...D2.zones.islands]) c.s.zones[z.id] = true;
    const I = D2.zones.islands.map(q => q.id), all = c.cells(), used = new Set(), Z = {}; for (const [x, y] of all) { const z = c.zoneAt(x, y); if (c.tileKind(x, y) === 'grass' && !c.HEAD[k(x, y)]) (Z[z] = Z[z] || []).push([x, y]); }
    const ok = (z, x, y, w, h, p) => { for (let j = -p; j < h + p; j++) for (let i = -p; i < w + p; i++) { const a = x + i, b = y + j, edge = i < 0 || j < 0 || i >= w || j >= h; if (used.has(k(a, b)) || c.isBridge(a, b) || c.tileKind(a, b) !== 'grass' || !edge && (c.zoneAt(a, b) !== z || c.HEAD[k(a, b)])) return false; } return true; };
    const put = (z, w, h, p, tag, near) => { const L = (Z[z] || []).filter(q => ok(z, q[0], q[1], w, h, p)); if (!L.length) return null; const [x, y] = L.sort((a, b) => (near ? near(a) - near(b) : 0) || rn(id, tag, a) - rn(id, tag, b))[0]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used.add(k(x + i, y + j)); return [x, y]; };
    const B = []; for (const [b, z, lv] of id === 'aldona' ? HOUSES : HOUSEJ) { const zz = typeof z === 'number' ? I[z] : z, p = put(zz, 1, 1, 1, b, q => -B.filter(o => Math.hypot(o.p[0] - q[0], o.p[1] - q[1]) < 3.5).length * -1); if (p) B.push({ b, z: zz, lv, p }); }
    const path = new Map(), kind = id === 'aldona' ? 'pc' : 'pg', walk = (x, y, lv) => { const q = k(x, y); if (used.has(q) || c.tileKind(x, y) !== 'grass' || c.isBridge(x, y)) return; if (!path.has(q)) path.set(q, lv); };
    for (const o of B) { let [x, y] = [o.p[0], o.p[1] + 1]; const isle = c.islandOf(...o.p), [tx, ty] = isle ? isle.land : [13, 13]; for (let g = 0; g < 60 && (x !== tx || y !== ty); g++) { walk(x, y, o.lv); if (Math.abs(x - tx) > Math.abs(y - ty)) x += Math.sign(tx - x); else y += Math.sign(ty - y); } }
    for (const q of path.keys()) used.add(q);
    const plots = []; for (let r = 0; r < 4; r++) for (const z of [...ZN.map(q => q[0]), ...I]) { const [w, h] = pick([[3, 2], [2, 3], [2, 2], [4, 2]], rn(id, 'd', z, r)), p = put(z, w, h, 1, 'p' + r); if (p) plots.push({ z, p, w, h, n: plots.length, lv: 1 + r * 3 + (I.includes(z) ? 12 : 0) }); }
    const decos = [], DL = id === 'aldona' ? ['bench', 'flower_pot', 'birdhouse', 'flower_jar', 'fountain', 'terracotta_pot', 'snail', 'statue', 'lantern', 'round_bush'] : ['wheelbarrow', 'scarecrow', 'lantern', 'garden_gnome', 'vegetable_box', 'watering_can', 'pumpkin', 'bench', 'shovel', 'play_tower'];
    for (let r = 0; r < 5; r++) for (const z of [...ZN.map(q => q[0]), ...I]) { const p = put(z, 1, 1, 0, 'k' + r, q => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => path.has(k(q[0] + i, q[1] + j))) ? 0 : 1); if (p) decos.push({ id: pick(DL, rn(id, 'kd', z, r)), p, lv: 1 + decos.length * .45 }); }
    return LAY[id] = { D2, B, path, kind, plots, decos, I, need: Object.fromEntries([...ZN.map(q => [q[0], q[2]]), ...ISLQ[id].map(q => [q[0], q[2]])]) };
  }
  const cropsOf = {};
  function crop(D, id, z, L, r) { const T = z === 'orchard' ? ['tree', 'berry'] : z === 'murze_corner' ? ['berry'] : NB[id].like, q = [id, z, Math.min(30, L)].join(), A = cropsOf[q] || (cropsOf[q] = D.plants.filter(p => T.includes(p.type) && p.zone !== 'pond' && p.unlockLevel <= L + 2 && p.water > 0)); return pick(A, r); }
  P.nbGarden = function (id, wall) { // pilnas kaimyno sodas šiai akimirkai – atskiras Core, mamos įrašo neliečia
    const L = this.nbLevel(id, wall), Y = layout(this.D, id), open = z => L >= Y.need[z], D2 = Object.assign({}, Y.D2, { buildings: Y.B.filter(o => o.lv <= L + 1).map(o => Object.assign({}, this.B[o.b], { zone: o.z, tile: o.p, unlockLevel: o.lv })) });
    for (const h of ['bruno_namelis', 'murzes_namelis']) D2.buildings.push(Object.assign({}, this.B[h], { zone: '-', tile: [-99, -99] }));
    const c = new Core(D2, this.rng), s = c.newState(wall), gt = wall / 1000; s.gt = gt; s.level = L; s.orders = []; s.settings = this.s.settings; s.zones = {}; for (const z in Y.need) if (open(z)) s.zones[z] = true;
    for (const w of IDS && ['bruno', 'murze']) s.pets[w] = JSON.parse(JSON.stringify(this.s.pets[w]));
    for (const o of Y.B) if (o.lv <= L + 1) s.buildings[o.b].lv = o.lv > L ? 0 : cap(1 + Math.floor((L - o.lv) * .8), 1, 15);
    for (const [q, lv] of Y.path) if (lv <= L && open(c.zoneAt(...q.split(',').map(Number)))) s.tiles[q] = Y.kind;
    for (const d of Y.decos) if (d.lv <= L && open(c.zoneAt(...d.p))) s.decos.push({ uid: 'd' + s.uid++, id: d.id, x: d.p[0], y: d.p[1], flip: rn(id, d.p) < .5 });
    for (const p of Y.plots) if (p.lv <= L && open(p.z)) {
      const per = (5 + rn(id, 'per', p.n) * 4) * HR, at = wall / per + rn(id, 'off', p.n), cyc = Math.floor(at), f = at - cyc, pl = crop(this.D, id, p.z, L, rn(id, p.n, cyc));
      for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) s.beds[k(p.p[0] + i, p.p[1] + j)] = { bought: true, z: p.z, paid: 0, plant: pl.id, t0: gt - f * per / 1000, dur: .62 * per / 1000, boost: 0, water: pl.water, regrow: false, fert: 0, cyc, fence: p.n % 3 === 0 ? 1 : undefined };
    }
    s.nb = { fake: 1 }; c.nbId = id; c.nbLook = this.nbStyle(id, wall); c.weather = () => this.weather(); return c;
  };
  // Darbai pas kaimyną: kas 3 val. nauji. Parenkami pagal laikotarpio pradžią, todėl nesikeičia, kol mama dirba.
  P.nbJobs = function (id, wall, c) { // c – nbGarden; pažymi sausas lysves ir pašalina tai, kas jau padaryta; grąžina likusius darbus
    const slot = Math.floor(wall / SLOT), w0 = slot * SLOT, n = this.nb().n[id], done = new Set(n.done.s === slot ? n.done.k : []), c0 = this.nbGarden(id, w0), B0 = c0.s.beds, J = {}, by = (L, tag) => L.sort((a, b) => rn(id, slot, tag, a) - rn(id, slot, tag, b)), keys = Object.keys(B0);
    for (const q of by(keys.filter(q => c0.progress(B0[q]) < .7), 'w').slice(0, 4)) J['w' + q] = { t: 'w', q };
    for (const q of by(keys.filter(q => c0.progress(B0[q]) >= 1), 'h').slice(0, 5)) J['h' + q] = { t: 'h', q };
    const free = by(c0.HC.filter(([x, y]) => c0.walkable(x, y) && c0.tileKind(x, y) === 'grass' && Math.hypot(x - 13, y - 13) < 10).map(q => q.join()), 'r'); for (const q of free.slice(0, 5)) J['r' + q] = { t: 'r', q };
    const hs = by(c0.D.buildings.filter(b => c0.lv(b.id) && c0.s.zones[b.zone]).map(b => b.id), 'f'); if (hs[0]) J.f = { t: 'f', q: hs[0] }; if (slot % 2 && free[6]) J.p = { t: 'p', q: free[6] };
    for (const j in J) { const o = J[j], b = c.s.beds[o.q]; if (o.t === 'w' && (!b || b.cyc !== B0[o.q].cyc || c.progress(b) >= 1) || o.t === 'h' && (!b || b.cyc !== B0[o.q].cyc)) { delete J[j]; continue; } if (done.has(j)) { if (o.t === 'h') for (const f of ['plant', 't0', 'dur', 'boost', 'water']) delete b[f]; delete J[j]; continue; } if (o.t === 'w') b.water = this.P[b.plant].water - 1; }
    return J;
  };
  const GAIN = { w: 1, h: 1, r: 1, f: 3, p: 3 };
  P.nbHelp = function (id, key, wall, c) { // mama padeda kaimynui; c – tas pats sodas, kurį ji mato
    const b = this.nb(), n = b.n[id], slot = Math.floor(wall / SLOT), J = this.nbJobs(id, wall, c), o = J[key]; if (!o) return null;
    if (n.done.s !== slot) n.done = { s: slot, k: [] }; n.done.k.push(key); const g = GAIN[o.t], bed = c.s.beds[o.q]; let item = null;
    if (o.t === 'h') { item = bed.plant; if (this.space() > 0) this.add(item, 1); } else if (o.t === 'w') bed.water++;
    delete J[key]; const all = !Object.keys(J).length; if (o.t === 'h') for (const f of ['plant', 't0', 'dur', 'boost', 'water']) delete bed[f];
    n.xp += g; n.fr += g; this.count('help', id); this.count('helpk', o.t); this.addKarma(g + (all ? 5 : 0)); this.gainXp(2 + g);
    if (all) { this.count('helpall', id); this.nbSay(id, pick(T.thanksAll, this.rng()), wall + 4000); }
    return { t: o.t, gain: g, all, left: Object.keys(J).length, item };
  };
  P.nbAsk = function (id, wall) { // ko kaimynas prašo atnešti (kas 8 val.); vis iš to, ką mama gali užauginti
    const s = this.s, slot = Math.floor(wall / ASK), L = this.D.plants.filter(p => p.zone !== 'pond' && this.zOpen(p) && p.unlockLevel <= s.level && p.growthTime <= 3600), p = pick(L, rn(id, 'ask', slot)), n = 2 + Math.floor(rn(id, 'an', slot) * 4);
    return { id: p.id, n, karma: 5 + this.lv('pastas'), have: s.inv[p.id] || 0, done: this.nb().n[id].ask === slot, slot, next: (slot + 1) * ASK };
  };
  P.nbGive = function (id, wall) {
    const a = this.nbAsk(id, wall), n = this.nb().n[id]; if (a.done) return false; if (a.have < a.n) return this.fail('Trūksta: ' + this.P[a.id].name);
    this.add(a.id, -a.n); n.ask = a.slot; n.xp += 6; n.fr += 5; this.count('give', id); this.addKarma(a.karma); this.nbSay(id, pick(T.thanksGift, this.rng()).replace('{x}', this.P[a.id].name.toLowerCase()), wall + 3000); this.emit('nbgive', { id, karma: a.karma }); return true;
  };
  P.nbFriend = function (id) { return 1 + Math.floor(Math.sqrt(this.nb().n[id].fr / 8)); };
  P.nbVisit = function (id, wall) { this.count('nbvisit', id); this.nb().n[id].seen = wall; };

  // ---------- Kaimynas padeda mamai ----------
  P.nbHelpNow = function (id, max, at) { let n = 0; for (const q in this.s.beds) { if (n >= max) break; if (at && q !== at) continue; const b = this.s.beds[q], p = b.plant && this.P[b.plant]; if (p && this.progress(b) < 1 && b.water < p.water) { b.boost += this.remaining(b) * this.waterFrac(); b.water++; n++; } } return n; }; // tylus laistymas – be mamos skaitiklių
  const rs = P.resume; P.resume = function (wall) {
    const s = this.s, away = (wall - s.lastWall) / HR; let L = []; if (!s.nb || !s.nb.fake) this.nb();
    if (s.nb && !s.nb.fake && s.level >= 2 && away >= 1 && wall >= s.maxWall) for (const id of IDS) if (rn(id, 'hlp', Math.floor(wall / HR)) < .55 + .04 * this.nbFriend(id)) {
      const n = this.nbHelpNow(id, 2 + this.nbFriend(id) + this.lv('svetaine')), N = NB[id], day = Core.dayKey(wall), o = this.nb().n[id];
      if (n) { L.push(`${N.emoji} ${N.name} užsuko ir palaistė lysvių: ${n}`); this.nbSay(id, `Buvau užsuk${N.fem ? 'usi' : 'ęs'} pas tave. Palaisčiau lysvių: ${n} 💧`, wall - 60000, 1); }
      if (o.gift !== day && rn(id, 'gf', day) < .7) { o.gift = day; const p = pick(this.D.plants.filter(p => this.zOpen(p) && p.unlockLevel <= s.level), rn(id, 'gs', day)); this.add('seed:' + p.id, 2); L.push(`${N.emoji} ${N.name} paliko dovanų: ${p.name} – 2 sėklos`); this.nbSay(id, `Palikau tau dovanėlę – 2 sėklas: ${p.name} ${p.emoji}`, wall - 30000, 1); }
    }
    const r = rs.call(this, wall); if (r && L.length && !r.seen) r.nb = L; if (s.nb && !s.nb.fake) this.nbTick(wall); return r;
  };

  // ---------- Laiškai ----------
  const T = Core.NBTEXT = {
    thanksAll: ['Oho, kaip viską sutvarkei! Labai ačiū, kaimyne! 💛', 'Mano sodas dabar kaip iš paveiksliuko. Ačiū tau!', 'Be tavęs nespėčiau. Tu – auksinė kaimynė! 🌟'],
    thanksGift: ['Ačiū už {x}! Kaip tik šito trūko 💛', 'Kokia gražuolė ta tavo derliaus dėžė! Ačiū už {x}.', '{x} – pats gardumas! Kitą kartą aš tau atnešiu.'],
    aldona: ['Šiandien pražydo {c}. Kvepia visas kiemas! 🌸', 'Verdu uogienę ir dainuoju. Užeik paragauti! 🍓', 'Ar tavo Murzė vakar nebuvo pas mane? Radau pėdučių ant takelio 🐾', 'Jau {L} lygis mano sode! O tavo – {M}. Šaunuolės mes abi!', 'Pastebėjau, kad pas mane vėl dygsta piktžolės… Jei turėsi laiko, užsuk 🌿', 'Pasodinau {c}. Pažiūrėsim, kas išeis!', 'Kokia pas tave gražu iš viršaus – mačiau skrisdama balionu! 🎈', 'Išgėriau ramunėlių arbatos ir vėl į sodą. O tu ką veiki?', 'Jonas vėl kažką meistrauja. Net pas mane girdisi 😄'],
    jonas: ['Pasodinau {c}. Bus derlius kaip kalnas! 🥕', 'Šiandien taisiau tvorą. Rankos juodos, bet širdis linksma!', 'Tavo Bruno man padėjo kasti duobę. Geras darbininkas! 🐶', 'Mano sodas jau {L} lygio! Tavo {M} – neatsilikit, kaimyne 😄', 'Kažkas vėl girgžda pas mane… Gal užsuktum su plaktuku? 🔨', 'Galvoju statyti dar vieną namelį. Kaip manai, kur?', 'Vakar pagavau tokią žuvį, kad vos ištraukiau! 🎣', 'Aldona vaišino uogiene. Tikras gėris!', 'Orai geri, žemė minkšta – pats laikas sėti.'],
    up: ['Pasiekiau {L} lygį! 🎉{u}', 'Žiūrėk, kaip auga – jau {L} lygis!{u}'],
    ans: [[/labas|sveik|labuk|laba/i, ['Labas, kaimyne! Kaip gera tave girdėti 😊', 'Sveika! O aš kaip tik apie tave galvojau.']], [/ačiū|aciu|dėkui|dekui/i, ['Nėra už ką! Kaimynai tam ir yra 💛', 'Visada prašom!']], [/sekasi|kaip tu|laikais/i, ['Puikiai! Sodas auga, diena graži. O tau?', 'Gerai, tik darbų daug. Jau {L} lygis mano sode!']], [/ką veiki|ka veiki|ką darai|augin|sodin/i, ['Prižiūriu, kaip auga {c}. Ateik pažiūrėti!', 'Laistau, raviu ir šypsausi 😄']], [/bruno|murz/i, ['Tavo Bruno ir Murzė – patys mieliausi! Perduok nuo manęs paglostymą 🐾']], [/ateis|užsuk|uzsuk|aplank/i, ['Lauksiu! Išvirsiu arbatos ☕', 'Puiku, vartai atviri!']], [/gražu|grazu|patinka|šaun|saun/i, ['Oi, kaip malonu girdėti! Ačiū 🥰']], [/oras|lietus|saul/i, ['Oras kaip oras – augalams visko reikia. Žvilgtelk viršuje, kas šiandien palanku.']], [/labanak|iki|ate|viso/i, ['Iki! Gero vakaro tau 🌙', 'Iki pasimatymo, kaimyne!']]],
    any: ['Smagu, kad parašei! 💛', 'Tikrai taip!', 'Oi, kaip įdomu. Papasakok daugiau, kai užsuksi!', 'Sutinku su tavim, kaimyne 😊', 'Eisiu dabar laistyti, bet apie tai pagalvosiu!'],
    help: ['Jau bėgu! Palaisčiau lysvių: {n} 💧', 'Padaryta! Lysvių palaisčiau: {n}. Ilsėkis 😊'], helpNo: ['Apėjau tavo sodą – viskas jau palaistyta. Šaunuolė!'], helpWait: ['Ką tik padėjau – duok man valandėlę atsikvėpti 😅']
  };
  P.nbSay = function (id, x, t, quiet) { const b = this.nb(); b.msg.push({ w: id, x, t }); b.msg.sort((a, q) => a.t - q.t); if (b.msg.length > 80) b.msg.splice(0, b.msg.length - 80); b.n[id].un++; if (!quiet) this.emit('nbmsg', { id, x, t }); };
  P.nbFill = function (id, x, wall) { const L = this.nbLevel(id, wall), p = crop(this.D, id, 'flower_garden', L, rn(id, 'c', Math.floor(wall / SLOT))); return x.replace('{c}', p.name.toLowerCase()).replace('{L}', L).replace('{M}', this.s.level); };
  P.nbTick = function (wall) { // naujienos iš kaimynų: atsakymai ir tai, kas nutiko jų soduose, kol žaidimas buvo uždarytas
    const b = this.nb(); if (this.s.level < 2 || b.fake) return;
    if (!b.hi) { b.hi = 1; b.t0 = b.last = wall; for (const id of IDS) b.n[id].lv = this.nbLevel(id, wall); this.nbSay('aldona', 'Labas, kaimyne! Aš – Aldona. Mano sala visai netoli tavosios. Užsuk pasižiūrėti! 🎈', wall - 2000); this.nbSay('jonas', 'Sveika! Čia Jonas. Irgi turiu sodą. Jei ko reikės – rašyk, padėsiu.', wall - 1000); }
    if (b.re && b.re.t <= wall) { const r = b.re; b.re = null; this.nbSay(r.w, r.x, wall); }
    const S = 5 * HR, a = Math.floor(b.last / S), z = Math.floor(wall / S);
    for (let i = Math.max(a + 1, z - 1); i <= z; i++) for (const id of IDS) if (rn(id, 'm', i) < .6) this.nbSay(id, this.nbFill(id, pick(T[id], rn(id, 'mt', i)), i * S), Math.min(wall, i * S + rn(id, i) * HR), 1);
    for (const id of IDS) { const n = b.n[id], L = this.nbLevel(id, wall); if (L > n.lv && n.lv) { const Y = layout(this.D, id), N = NB[id], u = []; for (const q of Y.D2.zones.zones.concat(Y.D2.zones.islands)) { const nd = Y.need[q.id]; if (nd > n.lv && nd <= L) u.push((q.o ? 'nauja sala – ' : 'nauja vieta – ') + q.name); } for (const q of Y.B) if (q.lv > n.lv && q.lv <= L) u.push('pastatas – ' + this.B[q.b].name); for (const [l, st] of N.styles) if (l > n.lv && l <= L) u.push('naujas stilius – ' + ST[st].name); this.nbSay(id, pick(T.up, rn(id, L)).replace('{L}', L).replace('{u}', u.length ? ' Štai kas nauja: ' + u.slice(0, 3).join(', ') + '.' : ''), wall); } n.lv = Math.max(n.lv, L); }
    b.last = Math.max(b.last, wall);
  };
  P.nbWrite = function (id, x, wall) { // mama parašo; atsakymas ateina po kelių sekundžių
    x = String(x || '').trim().slice(0, 200); if (!x) return false; const b = this.nb(), n = b.n[id]; b.msg.push({ w: id, x, t: wall, me: 1 }); this.count('nbwrite', id); let a;
    if (b.re) { const r = b.re; b.re = null; this.nbSay(r.w, r.x, wall, 1); }
    if (/padėk|padek|pagalb/i.test(x)) { if (wall - (n.hw || 0) < HR) a = pick(T.helpWait, this.rng()); else { const q = this.nbHelpNow(id, 3 + this.nbFriend(id) + this.lv('svetaine')); if (q) n.hw = wall; a = pick(q ? T.help : T.helpNo, this.rng()).replace('{n}', q); } }
    else { const m = T.ans.find(q => q[0].test(x)); a = this.nbFill(id, pick(m ? m[1] : T.any, this.rng()), wall); }
    b.re = { w: id, x: a, t: wall + 2500 + this.rng() * 3500 }; return true;
  };

  // ---------- Stiliai ir gerumo žvaigždės ----------
  P.styleMax = function () { const L = this.lv('studija'); return L >= 4 ? 3 : L >= 1 ? 2 : 1; };
  P.styleLv = function (id, part) { return (this.nb().own[id] || {})[part] || 0; };
  P.styleCost = function (id, part) { return Math.round(SCOST[this.styleLv(id, part)] * (1 + .2 * SIDX.indexOf(id)) * (1 - .02 * Math.min(10, this.lv('studija')))); };
  P.styleWhy = function (id, part) { const L = this.styleLv(id, part); return this.goodLevel() < ST[id].good ? `Reikia ${ST[id].good} gerumo lygio` : L >= 3 ? 'Aukščiausias lygis' : L >= this.styleMax() ? L < 1 ? '' : `Reikia Stilių studijos ${L < 2 ? 1 : 4} lygio` : ''; };
  P.buyStyle = function (id, part) {
    const b = this.nb(), why = !ST[id] || !PARTS[part] ? 'nėra' : this.styleWhy(id, part); if (why) return this.fail(why); const c = this.styleCost(id, part);
    if (b.karma < c) return this.fail(`Trūksta karmos: reikia 💛 ${c}`); b.karma -= c; (b.own[id] = b.own[id] || {})[part] = this.styleLv(id, part) + 1; b.on[part] = id; this.count('style'); this.emit('style', { id, part, lv: b.own[id][part] }); return true;
  };
  P.setStyle = function (part, id) { if (!PARTS[part] || id && !this.styleLv(id, part)) return false; this.nb().on[part] = id || ''; this.emit('style', { id, part }); return true; };
  P.look = function (part) { if (this.nbId) return this.nbLook; const b = this.s.nb; const id = b && b.on && b.on[part]; return id ? { id, l: this.styleLv(id, part) } : null; }; // kaip dabar atrodo dalis
  P.star = function (id) { const b = this.s.nb; return b && b.stars && b.stars[id] || 0; };
  P.starCost = function (id) { return 25 * 2 ** this.star(id); };
  P.buyStar = function (id) { const b = this.nb(), n = this.star(id); if (!this.lv(id)) return this.fail('Pirmiausia pastatyk'); if (n >= 3) return this.fail('Jau trys žvaigždės'); const c = this.starCost(id); if (b.karma < c) return this.fail(`Trūksta karmos: reikia 💛 ${c}`); b.karma -= c; b.stars[id] = n + 1; this.count('star', id); this.emit('star', { id, n: n + 1 }); return true; };
  P.buyStyleDeco = function (id) { const d = this.DEC[id], b = this.nb(); if (!d || !d.style) return false; if (!Object.keys(b.own[d.style] || {}).length) return this.fail('Pirma atrakink šį stilių'); if (b.karma < d.karma) return this.fail(`Trūksta karmos: reikia 💛 ${d.karma}`); b.karma -= d.karma; this.add('deco:' + id, 1); return true; };
  // Žvaigždė – +10 % pastato naudos
  const kb = (c, id) => 1 + .1 * c.star(id), mul = (f, id) => { const o = P[f]; P[f] = function (...a) { return o.apply(this, a) * kb(this, id || a[0]); }; };
  mul('makeRate'); mul('honeyRate', 'avilys'); { const o = P.capacity; P.capacity = function () { return Math.round(o.call(this) * kb(this, 'sandelis')) + (this.s.nb && !this.s.nb.fake ? 10 * this.rank() : 0); }; }
  { const o = P.craftTime; P.craftTime = function (r) { const nb = this.REC[r].need; return o.call(this, r) / kb(this, 'dirbtuves') / (nb ? kb(this, nb) : 1); }; } { const o = P.waterFrac; P.waterFrac = function () { return Math.min(.6, o.call(this) * kb(this, 'vandens_bokstas')); }; } { const o = P.price; P.price = function (id) { return Math.round(o.call(this, id) * (1 + .05 * this.star('turgelis') + .05 * this.star('prekystalis'))); }; } { const o = P.speed; P.speed = function (z) { return o.call(this, z) * (1 + .03 * this.star('kompostine') + .02 * this.star('sekline')) * (z === 'greenhouse' ? kb(this, 'siltnamis') : 1); }; }

  // ---------- Naujų salų pastatai ----------
  const wx = P.weather; P.weather = function (w) { const o = this.s && this.s.nb && this.s.nb.wx, t = w || this.s && this.s.lastWall || Date.now(); return o && t < o.until && t >= o.from ? Object.assign({ id: o.id, next: o.until, mine: 1 }, Core.WX[o.id]) : wx.call(this, w); };
  P.setWeather = function (id, wall) { const b = this.nb(), L = this.lv('observatorija'); if (!L || !Core.WX[id]) return false; if (b.wx && wall < b.wx.cd) return this.fail('Observatorija dar ilsisi'); b.wx = { id, from: Math.min(wall, this.s.lastWall || wall), until: wall + (1.5 + .25 * L) * HR, cd: wall + 8 * HR }; this.count('wx'); this.emit('wxset', { id }); return true; };
  P.wish = function (wall) { const b = this.nb(), d = Core.dayKey(wall), L = this.lv('observatorija'); if (!L || b.wish === d) return null; b.wish = d; this.count('wish'); const r = this.rng(), k0 = r < .4 ? { karma: 5 + L } : r < .75 ? { coins: 60 + 40 * L } : { stars: 1 }; if (k0.karma) this.addKarma(k0.karma); this.reward(k0); return k0; };
  P.parcel = function (wall) { const b = this.nb(), d = Core.dayKey(wall), L = this.lv('pastas'); if (!L || b.post === d) return null; b.post = d; this.count('parcel'); const p = pick(this.D.plants.filter(p => this.zOpen(p) && p.unlockLevel <= this.s.level), this.rng()), g = { coins: 30 + 25 * L, seed: p.id, n: 1 + Math.ceil(L / 3) }; this.s.coins += g.coins; this.add('seed:' + p.id, g.n); return g; };
  P.fish = function (ok) { // žvejyba: laiku patraukus – 1–3 žuvys
    if (!this.lv('lieptas')) return 0; const n = ok ? Math.min(this.space(), 1 + (this.rng() < .3 + .03 * this.lv('lieptas') ? 1 : 0) + (this.rng() < .1 ? 1 : 0)) : 0; if (ok && n < 1) return this.fail('Sandėlis pilnas!'); if (n) { this.add('fish', n); this.count('fish', null, n); this.gainXp(3); } return n;
  };

  // ---------- Istorija „Kaimynų salos“ ir begalinės užduotys ----------
  const TALE = Core.TALE = [
    { t: 'Nauji kaimynai', chap: '1. Nauji kaimynai', x: 'Aplankyk Aldoną: „Kaimynai“ → „Aplankyti“.', g: ['nbvisit', 1, 'aldona'], r: { coins: 80, xp: 20 }, who: 'aldona', say: 'Labas! Ateik pas mane – parodysiu savo gėlyną.' },
    { t: 'Ištroškę gėlynai', x: 'Padėk Aldonai 4 kartus: palaistyk, nuskink ar išravėk.', g: ['help', 4, 'aldona'], r: { coins: 80, xp: 20, karma: 3 }, who: 'aldona', say: 'Vandens lašelis – ir gėlė jau šypsosi. Padėsi?' },
    { t: 'Kaimynas Jonas', x: 'Aplankyk Joną.', g: ['nbvisit', 1, 'jonas'], r: { coins: 80, xp: 20 }, who: 'jonas', say: 'Sveika! Pas mane daržas, tvora girgžda, bet jauku.' },
    { t: 'Jono daržas', x: 'Padėk Jonui 5 kartus.', g: ['help', 5, 'jonas'], r: { coins: 100, xp: 25, karma: 3 }, who: 'jonas', say: 'Piktžolės auga greičiau už morkas. Gelbėk!' },
    { t: 'Pirmas laiškas', x: 'Parašyk kaimynui: „Kaimynai“ → „Laiškai“.', g: ['nbwrite', 1], r: { coins: 60, xp: 15, karma: 2 }, who: 'aldona', say: 'Parašyk man, kaip sekasi. Visada atsakau!' },
    { t: 'Geros širdies lygis', x: 'Pasiek 2 gerumo lygį – padėdama kaimynams.', g: ['good', 2], r: { coins: 150, xp: 30, stars: 1 }, who: 'jonas', say: 'Kas kitam padeda, tam ir pačiam sodas žydi.' },
    { t: 'Naujas sodo rūbas', x: 'Atrakink pirmą stilių: „Kaimynai“ → „Stiliai“.', g: ['style', 1], r: { coins: 200, xp: 40, stars: 2 }, who: 'aldona', say: '50-ųjų stilius! Kaip mano jaunystėje, su muzika.', chapEnd: 1 },
    { t: 'Dovanos iš širdies', chap: '2. Draugystės tiltas', x: 'Atnešk kaimynams, ko jie prašo – 2 kartus.', g: ['give', 2], r: { coins: 150, xp: 40, karma: 4 }, who: 'jonas', say: 'Pritrūkau daržovių sriubai… Gal turi?' },
    { t: 'Lentos tiltui', x: 'Padėk kaimynams 12 kartų – jie padės pastatyti tiltą.', g: ['help', 12], r: { coins: 250, xp: 60, stars: 2 }, who: 'jonas', say: 'Aš pjaunu lentas, Aldona mezga virves. Pastatysim tiltą!', opens: 'sala_draugu' },
    { t: 'Draugystės sala', x: 'Aplankyk Draugystės salą.', g: ['visit', 1, 'sala_draugu'], r: { coins: 100, xp: 30 }, who: 'aldona', say: 'Čia susitiksim visi trys. Ir Bruno su Murze!' },
    { t: 'Draugystės paštas', x: 'Pastatyk Draugystės paštą – kasdien ateis siuntinys.', g: ['build', 1, 'pastas'], r: { coins: 200, xp: 50, stars: 1 }, who: 'aldona', say: 'Siųsiu tau sėklų! Tik reikia pašto dėžutės.' },
    { t: 'Salos daržas', x: 'Iškask 6 lysves Draugystės saloje.', g: ['dig@sala_draugu', 6], r: { coins: 150, xp: 40 }, who: 'jonas', say: 'Žemė čia juoda ir puri. Kask drąsiai!' },
    { t: 'Svečių namelis', x: 'Pastatyk Svečių namelį – kaimynai tau dažniau padės.', g: ['build', 1, 'svetaine'], r: { coins: 250, xp: 60, stars: 2 }, who: 'jonas', say: 'Jei turėsiu kur prisėsti, lankysiu dažniau.', chapEnd: 1 },
    { t: 'Jono paslaptis', chap: '3. Žvejų sala', x: 'Pataisyk, kas sugedo pas kaimynus – 2 kartus (🔨).', g: ['helpk', 2, 'f'], r: { coins: 200, xp: 50, karma: 4 }, who: 'jonas', say: 'Turiu seną žvejų žemėlapį. Pataisyk man stogą – parodysiu.' },
    { t: 'Kelias prie ežero', x: 'Surink 15 derlių savo sode, kad užtektų žvejams pietų.', g: ['harvest', 15], r: { coins: 250, xp: 60, stars: 2 }, who: 'jonas', say: 'Žvejys be pietų – ne žvejys!', opens: 'sala_zveju' },
    { t: 'Lieptas į ežerą', x: 'Pastatyk Žvejybos lieptą Žvejų saloje.', g: ['build', 1, 'lieptas'], r: { coins: 200, xp: 50 }, who: 'jonas', say: 'Atsisėsk ant krašto, nuleisk kojas. Gražu, ar ne?' },
    { t: 'Kimba!', x: 'Pagauk 5 žuvis (paliesk lieptą → „Žvejoti“).', g: ['fish', 5], r: { coins: 250, xp: 60, stars: 1 }, who: 'jonas', say: 'Kai plūdė pasineria – trauk!' },
    { t: 'Dūmelis virš ežero', x: 'Pastatyk Rūkyklą.', g: ['build', 1, 'rukykla'], r: { coins: 250, xp: 60 }, who: 'aldona', say: 'Rūkyta žuvis su šviežia duona… Mmm!' },
    { t: 'Žvejų vaišės', x: 'Pagamink 2 žuvies patiekalus dirbtuvėse.', g: ['fishfood', 2], r: { coins: 400, xp: 80, stars: 2 }, who: 'aldona', say: 'Pakviesim visus prie ilgo stalo!', chapEnd: 1 },
    { t: 'Dailininkės akys', chap: '4. Stilių sala', x: 'Pasiek 3 gerumo lygį.', g: ['good', 3], r: { coins: 300, xp: 70, karma: 5 }, who: 'aldona', say: 'Tu turi gerą skonį. Žinau vieną salą kaip tik tau.' },
    { t: 'Spalvų tiltas', x: 'Padėk kaimynams sutvarkyti viską iki galo – 2 kartus.', g: ['helpall', 2], r: { coins: 300, xp: 80, stars: 2 }, who: 'aldona', say: 'Kai viskas švaru – matosi, kokios spalvos trūksta.', opens: 'sala_stiliu' },
    { t: 'Stilių studija', x: 'Pastatyk Stilių studiją – stiliai galės augti iki 2 lygio.', g: ['build', 1, 'studija'], r: { coins: 300, xp: 70, karma: 5 }, who: 'jonas', say: 'Dažai, teptukai, lemputės – viską sunešiau!' },
    { t: 'Visas naujas', x: 'Pakeisk stilių keturiems dalykams: salai, pastatams, dekoracijoms ir vandeniui.', g: ['styleon', 4], r: { coins: 500, xp: 100, stars: 3 }, who: 'aldona', say: 'Nepažinčiau tavo sodo! Kaip iš filmo!', chapEnd: 1 },
    { t: 'Krentanti žvaigždė', chap: '5. Žvaigždžių sala', x: 'Įvykdyk 6 turgelio užsakymus.', g: ['order', 6], r: { coins: 350, xp: 80, stars: 1 }, who: 'jonas', say: 'Vakar nukrito žvaigždė. Mačiau, kur!' },
    { t: 'Laiptai į dangų', x: 'Pasiek 4 gerumo lygį.', g: ['good', 4], r: { coins: 400, xp: 100, stars: 2 }, who: 'jonas', say: 'Tokiai kaimynei ir žvaigždes parodysiu.', opens: 'sala_zvaigzdziu' },
    { t: 'Observatorija', x: 'Pastatyk Observatoriją.', g: ['build', 1, 'observatorija'], r: { coins: 400, xp: 90 }, who: 'jonas', say: 'Pro šitą vamzdį net rytojaus orą matyti!' },
    { t: 'Oro burtininkė', x: 'Pasirink orą Observatorijoje.', g: ['wx', 1], r: { coins: 300, xp: 70, karma: 5 }, who: 'aldona', say: 'Man, prašau, truputį saulytės!' },
    { t: 'Noras žvaigždei', x: 'Sugalvok norą Observatorijoje.', g: ['wish', 1], r: { coins: 300, xp: 70, stars: 2 }, who: 'aldona', say: 'Tik niekam nesakyk, ko panorai. Tada išsipildys!', chapEnd: 1 },
    { t: 'Trijų sodų šventė', chap: '6. Trys sodai – viena šeima', x: 'Padėk kaimynams 30 kartų – ruošiam šventę!', g: ['help', 30], r: { coins: 600, xp: 150, stars: 3 }, who: 'jonas', say: 'Girliandos, stalai, muzika… Darbo visiems!' },
    { t: 'Gerumo žvaigždė', x: 'Už karmą suteik pastatui žvaigždę (paliesk pastatą).', g: ['star', 1], r: { coins: 400, xp: 100, karma: 10 }, who: 'aldona', say: 'Tegul spindi tavo darbas!' },
    { t: 'Šventinis stalas', x: 'Pagamink 5 gaminius dirbtuvėse.', g: ['craft', 5], r: { coins: 800, xp: 200, stars: 5, karma: 15 }, who: 'aldona', say: 'Už mus tris, už Bruno ir Murzę – ir už sodus, kurie niekada nesibaigia!', chapEnd: 1, fin: 1 }
  ].map((q, i) => ({ id: 'n_' + (i + 1), title: q.t, text: q.x, goal: { t: q.g[0], n: q.g[1], id: q.g[2] }, reward: q.r, who: q.who, say: q.say, chap: q.chap, chapEnd: q.chapEnd, opens: q.opens, fin: q.fin }));
  { let ch = ''; for (const q of TALE) q.chap = ch = q.chap || ch; }
  const END = [['help', 8, 'Geri kaimynai', 'Padėk kaimynams {n} kartų.'], ['harvest', 25, 'Gausus derlius', 'Nuimk {n} derlių.'], ['give', 2, 'Pilnas krepšys', 'Atnešk kaimynams, ko jie prašo – {n} kartus.'], ['order', 4, 'Turgaus diena', 'Įvykdyk {n} užsakymus.'], ['karma', 20, 'Šilta širdis', 'Surink {n} karmos.'], ['craft', 3, 'Darbščios rankos', 'Pagamink {n} gaminius.'], ['plant', 20, 'Žalias pavasaris', 'Pasodink {n} augalų.'], ['fish', 5, 'Ramus ežeras', 'Pagauk {n} žuvis.', 'lieptas'], ['helpall', 1, 'Švaru ir gražu', 'Sutvarkyk viską pas kaimyną – {n} kartą.'], ['water', 20, 'Gaivus rytas', 'Palaistyk {n} kartų.']];
  P.tale = function () { // dabartinis žingsnis: istorija, o jai pasibaigus – vis nauja užduotis
    const b = this.nb(); if (this.s.level < 2) return null; if (b.tale < TALE.length) return TALE[b.tale];
    const i = b.end, L = END.filter(e => !e[4] || this.lv(e[4])), e = L[(i + Math.floor(rn('e', Math.floor(i / L.length)) * L.length)) % L.length], n = Math.min(60, Math.round(e[1] * (1 + .04 * i))), who = IDS[i % 2];
    return { id: 'e_' + i, title: e[2], text: e[3].replace('{n}', n), goal: { t: e[0], n }, reward: { coins: Math.min(3000, 250 + 25 * i), xp: 60 + 6 * i, stars: 2, karma: 6 }, who, say: pick(['Kiekviena diena sode – nauja istorija!', 'Kartu ir darbas – pusė darbo.', 'Žiūrėk, kiek jau užauginom!', 'Dar truputis – ir naujas sodo lygis!'], rn('es', i)), chap: `Sodo lygis: ${RANKS[this.rank()]} (${i % 5}/5)`, endless: 1 };
  };
  const NSTATE = { good: c => c.goodLevel(), styleon: c => Object.values(c.nb().on).filter(Boolean).length };
  const qp = P.questProgress; P.questProgress = function (q) { const g = q.goal; if (NSTATE[g.t]) return [Math.min(g.n, NSTATE[g.t](this)), g.n]; const p = qp.call(this, q); return [Math.max(0, p[0]), p[1]]; };
  const qo = P.questOpen; P.questOpen = function () { const L = qo.call(this), t = this.s.nb && !this.s.nb.fake && this.tale(); if (t) { if (this.s.q.base[t.id] == null) this.questBase(t); L.splice(L[0] && L[0].kind === 'story' ? 1 : 0, 0, { q: t, kind: 'tale', p: this.questProgress(t) }); } return L; };
  const cl = P.claim; P.claim = function (id) {
    const t = this.s.nb && !this.s.nb.fake && this.tale(); if (!t || t.id !== id) return cl.call(this, id); const p = this.questProgress(t); if (p[0] < p[1]) return false;
    const b = this.nb(), R = this.rank(); if (t.endless) b.end++; else b.tale++; delete this.s.q.base[id]; this.reward(t.reward); if (t.reward.karma) this.addKarma(t.reward.karma); this.emit('claim', { id, reward: t.reward });
    if (t.opens && !this.s.zones[t.opens]) this.openIsland(t.opens); if (this.rank() > R) this.emit('rank', { r: this.rank() }); if (t.fin) this.emit('nbfin', {}); const n = this.tale(); this.questBase(n); return true;
  };
  const ct = P.count; P.count = function (t, id, n) { ct.call(this, t, id, n); if (t === 'craft' && /^fish_/.test(id || '')) ct.call(this, 'fishfood', null, n); };
  if (node) module.exports = Core;
})(this);
