// Kaimynai, karma, stiliai ir istorija (2026-12-31). Tik taisyklės, be DOM – veikia ir naršyklėje, ir Node testuose.
// Kaimynų sodai nesaugomi: jie apskaičiuojami iš laiko, todėl auga ir uždarius žaidimą. Mamos įraše yra tik s.nb (karma, draugystė, laiškai, stiliai).
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', Core = node ? require('./core.js') : root.SodasCore, P = Core.prototype;
  const HR = 3600e3, SLOT = 3 * HR, ASK = 8 * HR, k = (x, y) => x + ',' + y;
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
  const rn = (...a) => hash(a.join('|')) / 4294967296, pick = (L, r) => L[Math.floor(r * L.length) % L.length], cap = (v, a, b) => Math.max(a, Math.min(b, v));

  const NB = Core.NB = {
    aldona: { id: 'aldona', name: 'Aldona', gen: 'Aldonos', dat: 'Aldonai', loc: 'pas Aldoną', emoji: '👩‍🌾', about: 'Myli gėles, uogienę ir senas dainas.', fem: 1, like: ['flower', 'berry', 'herb'], styles: [[6, 'r50'], [12, 'saldu'], [18, 'jap']], at: [18, 19] },
    jonas: { id: 'jonas', name: 'Jonas', gen: 'Jono', dat: 'Jonui', loc: 'pas Joną', emoji: '👨‍🌾', about: 'Myli daržoves, žvejybą ir visokius išradimus.', fem: 0, like: ['vegetable', 'grain', 'herb'], styles: [[7, 'r90'], [13, 'cyber'], [20, 'space']], at: [12, 19] },
    bambeklis: { id: 'bambeklis', name: 'Bambeklis', gen: 'Bambeklio', dat: 'Bambekliui', loc: 'pas Bambeklį', emoji: '🎩', about: 'Burba, krečia pokštus ir pavydi tavo rožių. Bet širdis gal ir minkšta…', fem: 0, bad: 1, from: 4, like: ['mushroom', 'vegetable', 'herb'], styles: [[9, 'cyber'], [15, 'space'], [22, 'r90']], at: [15, 20] } // pokštininkas: tikrų mamos daiktų niekada neliečia
  };
  const IDS = Core.NBIDS = Object.keys(NB), BAD = 'bambeklis';
  P.nbIds = function () { return IDS.filter(id => this.s.level >= (NB[id].from || 2)); }; // jau atsikraustę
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
  P.nbLevel = function (id, wall) { const b = this.nb(), h = Math.max(0, (wall - (b.n[id].t0 || b.t0)) / HR) + 20 + b.n[id].xp * .35; return Math.floor(Math.sqrt(h / 2.2)) + 1; };
  P.nbStyle = function (id, wall) { const L = this.nbLevel(id, wall), a = NB[id].styles.filter(q => q[0] <= L).pop(); if (!a) return null; return { id: a[1], l: cap(1 + Math.floor((L - a[0]) / 2), 1, 3) }; };
  // Salos – tos pačios kaip mamos (data/zones.json), bet kiekvienas atveria savo eile ir stato savaip. Skaičius – nuo kurio kaimyno lygio.
  const OPEN = {
    aldona: { flower_garden: 1, bruno_playground: 1, pond: 1, murze_corner: 2, orchard: 3, greenhouse: 5, enchanted_forest: 7, fairy_garden: 9, sky_garden: 11, sala_siltnamis: 1, sala_vaismedziai: 3, sala_turgus: 5, sala_stiliu: 6, sala_draugu: 8, sala_ukis: 10, sala_zvaigzdziu: 12, sala_zveju: 14, sala_venecija: 9, sala_burano: 13, sala_mijadzima: 15, sala_havajai: 15, sala_balis: 16, sala_okinava: 17, sala_trakai: 17, sala_rusne: 18, sala_islandija: 19, sala_manhatanas: 20, sala_santorinis: 21, sala_kreta: 22 },
    jonas: { bruno_playground: 1, flower_garden: 1, pond: 1, greenhouse: 2, orchard: 3, murze_corner: 5, sky_garden: 7, enchanted_forest: 9, fairy_garden: 11, sala_ukis: 1, sala_zveju: 3, sala_draugu: 5, sala_vaismedziai: 6, sala_siltnamis: 8, sala_turgus: 10, sala_zvaigzdziu: 12, sala_stiliu: 14, sala_manhatanas: 9, sala_santorinis: 11, sala_kreta: 13, sala_havajai: 13, sala_trakai: 15, sala_rusne: 16, sala_islandija: 17, sala_venecija: 18, sala_burano: 19, sala_mijadzima: 20, sala_balis: 21, sala_okinava: 22 }
  };
  OPEN[BAD] = Object.assign({}, OPEN.jonas, { flower_garden: 1, murze_corner: 1, enchanted_forest: 2, orchard: 4, greenhouse: 6, sky_garden: 8, fairy_garden: 10, sala_zveju: 2, sala_turgus: 4, sala_siltnamis: 7, sala_ukis: 9, sala_draugu: 14, sala_vaismedziai: 11, sala_islandija: 12, sala_trakai: 10 });
  const HOUSE = { // kur kuris pastatas; tos pačios vietos antras – 2 lygiais vėliau, trečias – 4
    aldona: { flower_garden: 'turgelis sandelis avilys kompostine', bruno_playground: 'vandens_bokstas dirbtuves', greenhouse: 'siltnamis', murze_corner: 'sekline triuside', orchard: 'arbatine', enchanted_forest: 'zasu_namelis', fairy_garden: 'malunas', sky_garden: 'verpykla', sala_siltnamis: 'vistide avide', sala_vaismedziai: 'anciu_namelis ozkide', sala_turgus: 'prekystalis', sala_stiliu: 'studija', sala_draugu: 'svetaine pastas', sala_ukis: 'karvide kiaulide', sala_zvaigzdziu: 'observatorija', sala_zveju: 'lieptas rukykla' },
    jonas: { bruno_playground: 'dirbtuves turgelis vandens_bokstas', flower_garden: 'sandelis kompostine arbatine', greenhouse: 'siltnamis', orchard: 'sekline avilys', murze_corner: 'triuside', sky_garden: 'malunas', enchanted_forest: 'zasu_namelis', fairy_garden: 'verpykla', sala_ukis: 'karvide kiaulide avide', sala_zveju: 'lieptas rukykla', sala_draugu: 'svetaine pastas', sala_vaismedziai: 'ozkide', sala_siltnamis: 'vistide anciu_namelis', sala_turgus: 'prekystalis', sala_zvaigzdziu: 'observatorija', sala_stiliu: 'studija' }
  };
  HOUSE[BAD] = Object.assign({}, HOUSE.jonas, { flower_garden: 'sandelis turgelis kompostine', bruno_playground: 'vandens_bokstas arbatine dirbtuves' });
  const SIZES = { aldona: [[2, 2], [3, 2], [2, 3]], jonas: [[4, 2], [3, 3], [4, 3], [2, 3]], bambeklis: [[3, 2], [2, 2], [3, 1]] }; // Aldona – maži gėlynai, Jonas – dideli laukai
  const DECO = { aldona: ['bench', 'flower_pot', 'birdhouse', 'flower_jar', 'fountain', 'terracotta_pot', 'snail', 'statue', 'lantern', 'round_bush'], jonas: ['wheelbarrow', 'scarecrow', 'lantern', 'garden_gnome', 'vegetable_box', 'watering_can', 'pumpkin', 'bench', 'shovel', 'play_tower'], bambeklis: ['scarecrow', 'lantern', 'mushroom_big', 'pumpkin', 'garden_gnome', 'mushroom_patch', 'statue', 'hedge'] };
  // Perstatymas: kiekvienas daiktas turi dvi rezervuotas vietas ir kas kelias dienas persikelia į kitą (abi laisvos, todėl niekas nesusiduria)
  const DAY = 24 * HR, ep = (wall, days, ...tag) => Math.floor((wall - wall % SLOT) / (days * DAY) + rn(...tag)), spot = (L, e) => L[e % L.length], bspot = (id, o, wall) => spot(o.p, ep(wall, 20, id, 'mv', o.b));
  const LAY = {};
  function layout(D, id) { // vietos parenkamos vieną kartą: pastatai, takai, lysvės, dekoracijos; lygis tik atidengia
    if (LAY[id]) return LAY[id]; const need = OPEN[id], zs = Object.keys(need), D2 = Object.assign({}, D, { buildings: [] }), c = new Core(D2), C = NB[id].at; c.s = c.newState(0); for (const z of zs) c.s.zones[z] = true;
    const used = new Set(), path = new Map(), kind = { aldona: 'pc', jonas: 'pg' }[id] || 'ps', Z = {}; for (const [x, y] of c.cells()) if (c.tileKind(x, y) === 'grass' && !c.HEAD[k(x, y)]) (Z[c.zoneAt(x, y)] = Z[c.zoneAt(x, y)] || []).push([x, y]);
    const ok = (z, x, y, w, h, p) => { for (let j = -p; j < h + p; j++) for (let i = -p; i < w + p; i++) { const a = x + i, b = y + j, edge = i < 0 || j < 0 || i >= w || j >= h; const q = k(a, b); if (used.has(q) || !edge && (path.has(q) || c.tileKind(a, b) !== 'grass' || c.isBridge(a, b) || c.zoneAt(a, b) !== z || c.HEAD[q])) return false; } return true; };
    const put = (z, w, h, p, tag, near) => { const L = (Z[z] || []).filter(q => ok(z, q[0], q[1], w, h, p)); if (!L.length) return null; const [x, y] = L.map(q => [q, near ? near(q) : 0, rn(id, tag, q)]).sort((a, b) => a[1] - b[1] || a[2] - b[2])[0][0]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used.add(k(x + i, y + j)); return [x, y]; };
    const two = (...a) => [0, 1].map(i => put(a[0], a[1], a[2], a[3], a[4] + i, a[5])).filter(Boolean);
    const free = (x, y) => !used.has(k(x, y)) && c.tileKind(x, y) === 'grass' && !c.isBridge(x, y), pave = (x, y, lv) => { if (free(x, y)) path.set(k(x, y), Math.min(lv, path.get(k(x, y)) || 99)); };
    const lay = (x, y, [tx, ty], lv) => { for (pave(x, y, lv); x !== tx || y !== ty; pave(x, y, lv)) { const h = Math.abs(x - tx), v = Math.abs(y - ty); if (h > 0) x += Math.sign(tx - x); else y += Math.sign(ty - y); } }; // pagrindiniai takai – tiesūs
    for (const I of c.ISL) { const G = I.cells.filter(q => free(...q)), m = [0, 1].map(i => G.reduce((s, q) => s + q[i], 0) / G.length); lay(I.head[0], I.head[1], C, need[I.id]); lay(I.land[0], I.land[1], G.sort((a, b) => Math.hypot(a[0] - m[0], a[1] - m[1]) - Math.hypot(b[0] - m[0], b[1] - m[1]))[0], need[I.id]); } pave(C[0], C[1], 1);
    const cen = L => [0, 1].map(i => L.reduce((n, q) => n + q[i], 0) / Math.max(1, L.length)), B = [];
    for (const z of zs) { // pastatų gatvelė: viena tiesi eilė zonos gale, vienodi tarpai, priekyje grindinys; kiekvienam po dvi vietas (kas kelias dienas persistato)
      const H = (HOUSE[id][z] || '').split(' ').filter(Boolean), row = {}, S = []; if (!H.length) continue; const lie = H.includes('lieptas'), W = H.filter(b => b !== 'lieptas'), need2 = W.length * 2; if (lie) { const t = D.buildings.find(q => q.id === 'lieptas').tile; used.add(k(...t)); B.push({ b: 'lieptas', z, lv: need[z], p: [t] }); }
      for (const [x, y] of Z[z] || []) if (free(x, y) && !path.has(k(x, y)) && c.zoneAt(x, y + 1) === z && free(x, y + 1)) (row[y] = row[y] || []).push(x);
      const R = Object.keys(row).map(Number).map(y => { const o = []; for (const x of row[y].sort((a, b) => a - b)) if (!o.length || x - o[o.length - 1] >= 3) o.push(x); return [y, o]; }).sort((a, b) => Math.min(need2, b[1].length) - Math.min(need2, a[1].length) || a[0] - b[0]);
      for (const [y, o] of R) for (const x of o) if (S.length < need2 && S.every(q => q[1] === y || Math.abs(q[1] - y) >= 3 || Math.abs(q[0] - x) >= 3) && !B.some(q => q.p.some(e => Math.hypot(e[0] - x, e[1] - y) < 2.2))) S.push([x, y]);
      W.forEach((b, i) => { const p = [S[i], S[i + W.length]].filter(Boolean); if (!p.length) p.push(...two(z, 1, 1, 0, b)); if (!p.length) return; p.forEach(q => used.add(k(...q))); B.push({ b, z, lv: need[z] + i * 2, p }); });
      for (const y of new Set(S.map(q => q[1]))) { const X = S.filter(q => q[1] === y).map(q => q[0]); for (let x = Math.min(...X); x <= Math.max(...X); x++) if (c.zoneAt(x, y + 1) === z) pave(x, y + 1, need[z]); }
    } B.sort((a, b) => a.lv - b.lv);
    for (const o of B) for (const p of o.p) { // nuo durų – trumpiausiu keliu iki jau esamo tako
      const from = { [k(p[0], p[1] + 1)]: null }, Q = [[p[0], p[1] + 1]]; for (const [x, y] of Q) { if (!free(x, y)) continue; const q = k(x, y); if (path.get(q) <= o.lv) { for (let w = q; w; w = from[w]) pave(...w.split(',').map(Number), o.lv); break; } for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = k(x + i, y + j); if (!(n in from)) { from[n] = q; Q.push([x + i, y + j]); } } } }
    const plots = [], decos = [], link = (x, y, lv) => { const from = { [k(x, y)]: null }, Q = [[x, y]]; for (const [a, b] of Q) { if (!free(a, b)) continue; const q = k(a, b); if ((a !== x || b !== y) && path.has(q) && !ring.has(q)) { for (let w = q; w; w = from[w]) pave(...w.split(',').map(Number), lv); return; } for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = k(a + i, b + j); if (!(n in from)) { from[n] = q; Q.push([a + i, b + j]); } } } }; let ring = new Set();
    for (const z of zs) { if (z === 'pond') continue; // daržai: vienodi stačiakampiai tiksliu tinkleliu, tarp jų – takeliai
      const L = (Z[z] || []).filter(([x, y]) => free(x, y) && !path.has(k(x, y))), S = new Set(L.map(q => k(...q))), fits = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!S.has(k(x + i, y + j))) return false; for (let i = -1; i <= w; i++) for (const j of [-1, h]) if (B.some(o => o.p.some(e => e[0] === x + i && e[1] === y + j))) return false; return true; }; let best = null;
      SIZES[id].concat([[2, 2], [2, 1]]).forEach(([w, h], si) => { for (let ox = 0; ox <= w; ox++) for (let oy = 0; oy <= h; oy++) { const A = L.filter(([x, y]) => ((x - ox) % (w + 1) + w + 1) % (w + 1) === 0 && ((y - oy) % (h + 1) + h + 1) % (h + 1) === 0 && fits(x, y, w, h)); if (!A.length) continue; const m = cen(A); A.sort((a, b) => Math.hypot(a[0] - m[0], a[1] - m[1]) - Math.hypot(b[0] - m[0], b[1] - m[1]) || a[1] - b[1] || a[0] - b[0]); const T = A.slice(0, 6), v = T.length * w * h - T.reduce((n, q) => n + Math.hypot(q[0] - m[0], q[1] - m[1]), 0) * .35 - si * .5; if (!best || v > best.v) best = { v, w, h, T }; } });
      if (!best) continue; ring = new Set(); const { w, h, T } = best; T.forEach(([x, y], r) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used.add(k(x + i, y + j)); plots.push({ z, p: [[x, y]], w, h, n: plots.length, lv: need[z] + (r >> 1) * 2, f: id !== 'bambeklis' && (r >> 1) % 2 === 0 }); });
      T.forEach(([x, y], r) => { for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) if ((i < 0 || j < 0 || i === w || j === h) && c.zoneAt(x + i, y + j) === z && free(x + i, y + j)) { const q = k(x + i, y + j); if (!path.has(q)) ring.add(q); pave(x + i, y + j, need[z] + (r >> 1) * 2); } }); const st = [...ring][0]; if (st) link(...st.split(',').map(Number), need[z]);
    }
    zs.forEach((z, zi) => { // puošmenos poromis abipus takų, vienodais tarpais
      const L = (Z[z] || []).filter(([x, y]) => free(x, y) && !path.has(k(x, y)) && (x + y) % 3 === 0 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => path.has(k(x + i, y + j)))), m = cen(L); L.sort((a, b) => Math.hypot(a[0] - m[0], a[1] - m[1]) - Math.hypot(b[0] - m[0], b[1] - m[1]) || a[0] - b[0]).slice(0, 10).forEach((q, i) => { used.add(k(...q)); decos.push({ n: decos.length, p: [q], z, k: zi + (i >> 1) % 2, lv: need[z] + Math.floor(i / 2) }); });
    });
    return LAY[id] = { D2, B, path, kind, plots, decos, need, zones: [...D.zones.zones, ...D.zones.islands] };
  }
  const cropsOf = {};
  function crop(D, id, z, L, r) { const I = D.zones.islands.find(q => q.id === z), al = I && I.allow && I.allow.types, T = z === 'orchard' ? ['tree', 'berry'] : z === 'murze_corner' ? ['berry'] : al || NB[id].like, q = [id, z, Math.min(30, L)].join(), A = cropsOf[q] || (cropsOf[q] = D.plants.filter(p => !p.mg && !p.fly && (!p.amb || id === 'aldona') && T.includes(p.type) && p.zone !== 'pond' && p.unlockLevel <= L + 2 && p.water > 0)); return pick(A, r); }
  P.nbGarden = function (id, wall) { // pilnas kaimyno sodas šiai akimirkai – atskiras Core, mamos įrašo neliečia
    const L = this.nbLevel(id, wall), Y = layout(this.D, id), open = z => L >= Y.need[z], BL = Y.B.filter(o => open(o.z) && o.lv <= L + 1), D2 = Object.assign({}, Y.D2, { buildings: BL.map(o => Object.assign({}, this.B[o.b], { zone: o.z, tile: bspot(id, o, wall), unlockLevel: o.lv })) });
    for (const h of ['bruno_namelis', 'murzes_namelis']) D2.buildings.push(Object.assign({}, this.B[h], { zone: '-', tile: [-99, -99] }));
    const c = new Core(D2, this.rng), s = c.newState(wall), gt = wall / 1000; s.gt = gt; s.level = L; s.orders = []; s.beds = {}; s.decos = []; s.tiles = {}; s.settings = this.s.settings; s.zones = {}; for (const z in Y.need) if (open(z)) s.zones[z] = true;
    for (const w of IDS && ['bruno', 'murze']) s.pets[w] = JSON.parse(JSON.stringify(this.s.pets[w]));
    for (const o of BL) s.buildings[o.b].lv = o.lv > L ? 0 : cap(1 + Math.floor((L - o.lv) * 1.1), 1, 15);
    for (const [q, lv] of Y.path) if (lv <= L && open(c.zoneAt(...q.split(',').map(Number)))) s.tiles[q] = Y.kind;
    for (const d of Y.decos) if (d.lv <= L && open(d.z)) { const e = ep(wall, 6, id, 'dk', d.n), [x, y] = spot(d.p, e); s.decos.push({ uid: 'd' + s.uid++, id: DECO[id][(d.k + e) % DECO[id].length], x, y, flip: false }); } // poromis – vienodi
    for (const p of Y.plots) if (p.lv <= L && open(p.z)) {
      const per = (5 + rn(id, 'per', p.n) * 4) * HR, at = wall / per + rn(id, 'off', p.n), cyc = Math.floor(at), f = at - cyc, pl = crop(this.D, id, p.z, L, rn(id, p.n, cyc)), [px, py] = spot(p.p, Math.floor(cyc / 14 + rn(id, 'pm', p.n))); // kas ~14 derlių lysvę perkasa kitur
      for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) s.beds[k(px + i, py + j)] = { bought: true, z: p.z, paid: 0, plant: pl.id, t0: gt - f * per / 1000, dur: .62 * per / 1000, boost: 0, water: pl.water, regrow: false, fert: 0, cyc, fence: p.f ? 1 : undefined };
    }
    s.nb = { fake: 1 }; c.nbId = id; c.nbLook = this.nbStyle(id, wall); c.weather = () => this.weather(); return c;
  };
  // Darbai pas kaimyną: kas 3 val. nauji. Parenkami pagal laikotarpio pradžią, todėl nesikeičia, kol mama dirba.
  P.nbJobs = function (id, wall, c) { // c – nbGarden; pažymi sausas lysves ir pašalina tai, kas jau padaryta; grąžina likusius darbus
    const slot = Math.floor(wall / SLOT), w0 = slot * SLOT, n = this.nb().n[id], done = new Set(n.done.s === slot ? n.done.k : []), c0 = this.nbGarden(id, w0), B0 = c0.s.beds, J = {}, by = (L, tag) => L.sort((a, b) => rn(id, slot, tag, a) - rn(id, slot, tag, b)), keys = Object.keys(B0);
    for (const q of by(keys.filter(q => c0.progress(B0[q]) < .7), 'w').slice(0, 4)) J['w' + q] = { t: 'w', q };
    for (const q of by(keys.filter(q => c0.progress(B0[q]) >= 1), 'h').slice(0, 5)) J['h' + q] = { t: 'h', q };
    const free = by(c0.cells().filter(([x, y]) => c0.s.zones[c0.zoneAt(x, y)] && c0.walkable(x, y) && c0.tileKind(x, y) === 'grass').map(q => q.join()), 'r'), at = {}, far = free.filter(q => { const a = c0.area(...q.split(',').map(Number)), n = at[a] = (at[a] || 0) + 1; return n <= (a === 'home' ? 2 : 1); }), weeds = far.concat(free.filter(q => !far.includes(q))); // piktžolės – vis kitoje saloje
    for (const q of weeds.slice(0, 5)) J['r' + q] = { t: 'r', q };
    const hs = by(c0.D.buildings.filter(b => c0.lv(b.id) && c0.s.zones[b.zone]).map(b => b.id), 'f'); if (hs[0]) J.f = { t: 'f', q: hs[0] }; if (slot % 2 && weeds[6]) J.p = { t: 'p', q: weeds[6] };
    for (const j in J) { const o = J[j], b = c.s.beds[o.q]; if ('rp'.includes(o.t) && b || o.t === 'w' && (!b || b.cyc !== B0[o.q].cyc || c.progress(b) >= 1) || o.t === 'h' && (!b || b.cyc !== B0[o.q].cyc)) { delete J[j]; continue; } if (done.has(j)) { if (o.t === 'h') for (const f of ['plant', 't0', 'dur', 'boost', 'water']) delete b[f]; delete J[j]; continue; } if (o.t === 'w') b.water = this.P[b.plant].water - 1; }
    return J;
  };
  const GAIN = { w: 1, h: 1, r: 1, f: 3, p: 3 };
  P.nbHelp = function (id, key, wall, c) { // mama padeda kaimynui; c – tas pats sodas, kurį ji mato
    const b = this.nb(), n = b.n[id], slot = Math.floor(wall / SLOT), J = this.nbJobs(id, wall, c), o = J[key]; if (!o) return null;
    if (n.done.s !== slot) n.done = { s: slot, k: [] }; n.done.k.push(key); const g = GAIN[o.t], bed = c.s.beds[o.q]; let item = null;
    if (o.t === 'h') { item = bed.plant; if (this.space() > 0) this.add(item, 1); } else if (o.t === 'w') bed.water++;
    delete J[key]; const all = !Object.keys(J).length; if (o.t === 'h') for (const f of ['plant', 't0', 'dur', 'boost', 'water']) delete bed[f];
    n.xp += g; n.fr += g; this.count('help', id); this.count('helpk', o.t); this.addKarma(g + (all ? 5 : 0)); this.gainXp(2 + g);
    if (all) { this.count('helpall', id); if (id === 'aldona') this.addAmb(3, 'pagalba'); this.nbSay(id, pick(id === BAD ? T.blog.thanksAll : T.thanksAll, this.rng()), wall + 4000); }
    return { t: o.t, gain: g, all, left: Object.keys(J).length, item };
  };
  P.nbAsk = function (id, wall) { // ko kaimynas prašo atnešti (kas 8 val.); vis iš to, ką mama gali užauginti
    const s = this.s, slot = Math.floor(wall / ASK), L = this.D.plants.filter(p => !p.amb && !p.mg && p.zone !== 'pond' && this.zOpen(p) && p.unlockLevel <= s.level && p.growthTime <= 3600), p = pick(L, rn(id, 'ask', slot)), n = 2 + Math.floor(rn(id, 'an', slot) * 4);
    return { id: p.id, n, karma: 5 + this.lv('pastas'), have: s.inv[p.id] || 0, done: this.nb().n[id].ask === slot, slot, next: (slot + 1) * ASK };
  };
  P.nbGive = function (id, wall) {
    const a = this.nbAsk(id, wall), n = this.nb().n[id]; if (a.done) return false; if (a.have < a.n) return this.fail('Trūksta: ' + this.P[a.id].name);
    this.add(a.id, -a.n); n.ask = a.slot; n.xp += 6; n.fr += 5; this.count('give', id); this.addKarma(a.karma); if (id === 'aldona') this.addAmb(3, 'dovana'); this.nbSay(id, pick(id === BAD ? T.blog.thanksGift : T.thanksGift, this.rng()).replace('{x}', this.P[a.id].name.toLowerCase()), wall + 3000); this.emit('nbgive', { id, karma: a.karma }); return true;
  };
  P.nbFriend = function (id) { return 1 + Math.floor(Math.sqrt(this.nb().n[id].fr / 8)); };
  P.nbVisit = function (id, wall) { this.count('nbvisit', id); this.nb().n[id].seen = wall; };

  // ---------- Kaimynas padeda mamai ----------
  P.nbHelpNow = function (id, max, at) { let n = 0; for (const q in this.s.beds) { if (n >= max) break; if (at && q !== at) continue; const b = this.s.beds[q], p = b.plant && this.P[b.plant]; if (p && this.progress(b) < 1 && b.water < p.water) { b.boost += this.remaining(b) * this.waterFrac(); b.water++; n++; } } return n; }; // tylus laistymas – be mamos skaitiklių
  const rs = P.resume; P.resume = function (wall) {
    const s = this.s, away = (wall - s.lastWall) / HR; let L = []; if (!s.nb || !s.nb.fake) this.nb();
    if (s.nb && !s.nb.fake && s.level >= 2 && away >= 1 && wall >= s.maxWall) for (const id of this.nbIds()) if ((!NB[id].bad || this.nbFriend(id) >= 5) && rn(id, 'hlp', Math.floor(wall / HR)) < .55 + .04 * this.nbFriend(id)) {
      const n = this.nbHelpNow(id, 2 + this.nbFriend(id) + this.lv('svetaine')), N = NB[id], day = Core.dayKey(wall), o = this.nb().n[id];
      if (n) { L.push(`${N.emoji} ${N.name} užsuko ir palaistė lysvių: ${n}`); this.nbSay(id, `Buvau užsuk${N.fem ? 'usi' : 'ęs'} pas tave. Palaisčiau lysvių: ${n} 💧`, wall - 60000, 1); }
      if (o.gift !== day && rn(id, 'gf', day) < .7) { o.gift = day; if (this.nbLeave(id, wall)) { L.push(`${N.emoji} ${N.name} paliko sode staigmeną 🎁`); this.nbSay(id, pick(T.leave, this.rng()), wall - 30000, 1); } }
    }
    const r = rs.call(this, wall); if (r && L.length && !r.seen) r.nb = L; if (s.nb && !s.nb.fake) this.nbTick(wall); return r;
  };

  // ---------- Staigmenos ir pokštai (guli mamos sode; nieko tikro neužima ir negadina) ----------
  const PSL = 9 * HR, PR = Core.PRANKS = { zole: ['🌿', 'Juokingos piktžolės', 'Išrauk'], balos: ['🫧', 'Violetinės gličių balutės', 'Nuvalyk'], dazai: ['🎨', 'Dažų dėmės', 'Nuplauk'], nykst: ['🤪', 'Nykštukai iškištais liežuviais', 'Išnešk'] };
  P.nbSpots = function (n, r, near) { // laisvi pagrindinės salos langeliai: žolė ar takas, ne tilto galva
    const b = this.nb(), T0 = new Set([...(b.sup || []).map(q => k(q.x, q.y)), ...(b.pr ? b.pr.q : []), ...(b.ah ? b.ah.q : []), ...(this.s.px ? [...this.s.px.q, this.s.px.shop] : [])]), L = this.HC.filter(([x, y]) => this.s.zones[this.zoneAt(x, y)] && this.walkable(x, y) && !this.s.beds[k(x, y)] && !this.HEAD[k(x, y)] && !T0.has(k(x, y))), o = [];
    if (near) L.sort((a, q) => Math.hypot(a[0] - near[0], a[1] - near[1]) - Math.hypot(q[0] - near[0], q[1] - near[1])); while (o.length < n && L.length) { const i = near ? 0 : Math.floor(r() * L.length), [q] = L.splice(i, 1); if (near || o.every(p => Math.hypot(p[0] - q[0], p[1] - q[1]) > 2.5)) o.push(q); } return o;
  };
  P.nbLeave = function (id, wall, at) { // kaimynas padeda dėžutę: sėklos, monetos, dekoracija ar žvaigždė
    const b = this.nb(), L = b.sup || (b.sup = []), s = this.s; if (L.length >= 4) return null; const q = this.nbSpots(1, this.rng, at || NB[id].at)[0]; if (!q) return null; const r = this.rng(), D = this.D.decorations.filter(d => !d.style && !d.amb && d.cost && d.cost <= 60 + s.level * 20 && (d.unlockLevel || 1) <= s.level), p = pick(this.D.plants.filter(p => !p.amb && !p.mg && this.zOpen(p) && p.unlockLevel <= s.level), this.rng());
    const g = r < .12 && D.length ? { k: 'deco', id: pick(D, this.rng()).id, n: 1 } : r < .2 ? { k: 'star', n: 1 } : r < .5 ? { k: 'coins', n: 20 + 10 * s.level + 5 * this.nbFriend(id) } : { k: 'seed', id: p.id, n: 2 + Math.floor(this.nbFriend(id) / 3) }; g.f = id; g.u = 'g' + s.uid++; [g.x, g.y] = q; g.t = wall; L.push(g); this.emit('nbleave', { id, u: g.u }); return g;
  };
  P.nbOpen = function (u) { const L = this.nb().sup || [], i = L.findIndex(g => g.u === u); if (i < 0) return null; const [g] = L.splice(i, 1); if (g.k === 'coins') this.s.coins += g.n; else if (g.k === 'star') this.s.stars += g.n; else this.add(g.k + ':' + g.id, g.n); this.count('surprise', g.f); this.nb().n[g.f].fr += 1; return g; };
  P.nbPrank = function (wall, at) { const b = this.nb(); if (b.pr || this.s.level < NB[BAD].from) return null; const q = this.nbSpots(5, this.rng, at); if (q.length < 3) return null; b.pr = { k: pick(Object.keys(PR), this.rng()), q: q.map(q => k(...q)), n: q.length, t: wall }; b.prs = Math.floor(wall / PSL); this.emit('prank', { k: b.pr.k, n: q.length }); return b.pr; };
  P.nbClean = function (q) { // mama sutvarko vieną pokštą; visus – Bambeklis nustemba, o draugystė paauga
    const b = this.nb(), p = b.pr, i = p ? p.q.indexOf(q) : -1; if (i < 0) return null; p.q.splice(i, 1); this.count('prank'); this.addKarma(1); if (p.q.length) return { left: p.q.length }; b.pr = null; const c = 20 + 5 * this.s.level; this.s.coins += c; this.addKarma(4); b.n[BAD].fr += 4; this.count('prankall'); this.nbSay(BAD, pick(this.nbFriend(BAD) >= 5 ? T.blog.soft : T.blog.done, this.rng()), (this.s.lastWall || Date.now()) + 3000); this.emit('prankdone', { coins: c }); return { left: 0, coins: c };
  };
  // ---------- Gintarėliai – močiutės Aldonos valiuta (jos baliono krautuvėlė) ----------
  P.amb = function () { return this.nb().amb || 0; };
  P.addAmb = function (n, why) { const b = this.nb(); b.amb = (b.amb || 0) + n; this.count('amb', null, n); this.emit('amb', { n, why }); return n; };
  P.ambDay = function (wall) { const b = this.nb(), d = Core.dayKey(wall); if (this.s.level < 2 || b.ah && b.ah.d === d) return; b.ah = { d, q: this.nbSpots(3, this.rng).map(q => k(...q)) }; this.emit('ambday', {}); }; // kasryt sode – trys gintarėliai
  P.ambTake = function (q) { const h = this.nb().ah, i = h ? h.q.indexOf(q) : -1; if (i < 0) return 0; h.q.splice(i, 1); return this.addAmb(h.q.length ? 1 : 2, 'rado'); }; // paskutinis – dvigubas
  P.ambFly = function (wall) { const b = this.nb(), h = Math.floor(wall / HR); if (b.af === h) return 0; b.af = h; return this.addAmb(1 + (this.rng() < .3 ? 1 : 0), 'balionas'); }; // pamojavus skrendančiam balionui – kartą per valandą
  P.buyAmb = function (kind, id) { const o = kind === 'seed' ? this.P[id] : this.DEC[id], b = this.nb(); if (!o || !o.amb) return false; if (this.amb() < o.amb) return this.fail(`Trūksta gintarėlių: reikia 🟠 ${o.amb}`); b.amb -= o.amb; this.add(kind + ':' + id, kind === 'seed' ? 5 : 1); this.count('ambbuy', id); return true; };
  const ff = P.fulfill; P.fulfill = function (oid) { const r = ff.call(this, oid); if (r && this.s.nb && !this.s.nb.fake && this.s.level >= 2) this.addAmb(1, 'turgus'); return r; };

  // Dienos darbai: kaimynas juos pasidaro pats, po vieną per dieną – ir uždarius žaidimą
  P.nbDay = function (id, wall) {
    const d = Core.dayKey(wall), D = new Date(wall), t0 = new Date(D.getFullYear(), D.getMonth(), D.getDate()).getTime(), L = this.nbLevel(id, wall), Y = layout(this.D, id), nb = Y.plots.filter(p => p.lv <= L).reduce((n, p) => n + p.w * p.h, 0), bs = Y.B.filter(o => o.lv <= L), p = crop(this.D, id, 'flower_garden', L, rn(id, 'dc', d)), v = f => NB[id].fem ? f + 'o' : f + 'o';
    const A = id === BAD ? [['😤', 'Suburbėjo ant saulės'], ['🍄', `Palaistė grybus: ${Math.ceil(nb * .6)} lysv.`], ['🔍', 'Pašnipinėjo tavo sodą pro žiūroną'], ['🎩', 'Išvalė cilindrą ir ūsus'], ['🫣', 'Slapta palesino žvirblius. Tik niekam nesakyk!']]
      : [['💧', `Palaistė lysves: ${Math.ceil(nb * .8)}`], ['🧺', `Nuėmė derlių: ${p.name.toLowerCase()} ×${4 + L}`], ['📦', `Įvykdė turgaus užsakymus: ${2 + Math.floor(L / 4)}`], ['🔨', bs.length ? `Patobulino: ${this.B[pick(bs, rn(id, 'db', d)).b].name.toLowerCase()}` : 'Sutaisė tvorelę'], ['🌿', 'Nušlavė takelius ir apkarpė krūmus']];
    return A.map(([e, x], i) => ({ e, x, at: t0 + (6.5 + i * 2.9 + rn(id, d, i) * 2) * HR })).map(q => Object.assign(q, { done: wall >= q.at }));
  };

  // ---------- Laiškai ----------
  const T = Core.NBTEXT = {
    thanksAll: ['Oho, kaip viską sutvarkei! Labai ačiū, kaimyne! 💛', 'Mano sodas dabar kaip iš paveiksliuko. Ačiū tau!', 'Be tavęs nespėčiau. Tu – auksinė kaimynė! 🌟'],
    thanksGift: ['Ačiū už {x}! Kaip tik šito trūko 💛', 'Kokia gražuolė ta tavo derliaus dėžė! Ačiū už {x}.', '{x} – pats gardumas! Kitą kartą aš tau atnešiu.'],
    aldona: ['Šiandien pražydo {c}. Kvepia visas kiemas! 🌸', 'Verdu uogienę ir dainuoju. Užeik paragauti! 🍓', 'Ar tavo Murzė vakar nebuvo pas mane? Radau pėdučių ant takelio 🐾', 'Jau {L} lygis mano sode! O tavo – {M}. Šaunuolės mes abi!', 'Pastebėjau, kad pas mane vėl dygsta piktžolės… Jei turėsi laiko, užsuk 🌿', 'Pasodinau {c}. Pažiūrėsim, kas išeis!', 'Kokia pas tave gražu iš viršaus – mačiau skrisdama balionu! 🎈', 'Išgėriau ramunėlių arbatos ir vėl į sodą. O tu ką veiki?', 'Jonas vėl kažką meistrauja. Net pas mane girdisi 😄'],
    jonas: ['Pasodinau {c}. Bus derlius kaip kalnas! 🥕', 'Šiandien taisiau tvorą. Rankos juodos, bet širdis linksma!', 'Tavo Bruno man padėjo kasti duobę. Geras darbininkas! 🐶', 'Mano sodas jau {L} lygio! Tavo {M} – neatsilikit, kaimyne 😄', 'Kažkas vėl girgžda pas mane… Gal užsuktum su plaktuku? 🔨', 'Galvoju statyti dar vieną namelį. Kaip manai, kur?', 'Vakar pagavau tokią žuvį, kad vos ištraukiau! 🎣', 'Aldona vaišino uogiene. Tikras gėris!', 'Orai geri, žemė minkšta – pats laikas sėti.'],
    leave: ['Palikau tau sode staigmeną. Surask! 🎁', 'Buvau užsukęs į tavo sodą… Žvilgtelk, gal ką rasi 🎁'.replace('Buvau užsukęs', 'Užsukau'), 'Vėjas atnešė dėžutę su kaspinu. Tikrai ne aš! 🎁'],
    bambeklis: ['Mano grybai didesni už tavo. Va taip! 🍄', 'Kas čia vakar juokėsi? Aš? Niekada! 😤', 'Tavo rožės per garsiai kvepia. Skundžiuosi.', 'Aš VISAI nežiūrėjau į tavo sodą pro žiūroną.', 'Kažkas pridarė išdaigų? Ne aš. Kepurės tokios net neturiu. 🎩', 'Šiandien pasodinau {c}. Ne tau rodyti!', 'Tavo šuo ant manęs lojo. Teisingai darė, bet vis tiek!', 'Jau {L} lygis! Tuoj aplenksiu. Pavydėk! 😏'],
    draugas: ['Na gerai, tavo sodas… pakenčiamas. Gal net gražus. 🎩', 'Šiandien nepridariau NĖ VIENO pokšto. Didžiuokis manim!', 'Atnešiau tau kai ką. Tik nesakyk Jonui, kad aš geras.', 'Aldona pavaišino pyragu. Man… kažkas į akį įkrito. 🥲', 'Pasodinau {c}. Kai užaugs, vieną gausi. Vieną!'],
    blog: { up: ['Aš jau {L} lygio! Ha!{u}', '{L} lygis! Pavydi? Turėtum!{u}'], done: ['KĄ?! Jau viską sutvarkei? Taip greitai?! 😱', 'Grrr… Kitą kartą sugalvosiu ką nors gudresnio! 🎩', 'Tu sugadinai mano geriausią pokštą. Gerai padirbėta… t. y. BLOGAI!'], soft: ['Na ką, vėl laimėjai. Žinai… man net patinka, kai tvarkai. 🎩', 'Gerai gerai, čia buvo paskutinis kartas. Beveik.'], thanksAll: ['Aš tavęs NEPRAŠIAU padėti! …Bet ačiū. Tyliai.', 'Hm. Švaru. Kam tu tokia gera?! 😤', 'Na štai, dabar neturiu dėl ko burbėti!'], thanksGift: ['{x}? Man? …Čia tikriausiai klaida. Bet neatiduosiu!', 'Hmpf. {x}. Skanu. Niekam nesakyk, kad taip sakiau.'], help: ['Padėjau. Lysvių: {n}. Nesijuok!'],
      ans: [[/labas|sveik|labuk|laba/i, ['Ko nori? 😤', 'Hmpf. Labas.']], [/ačiū|aciu|dėkui|dekui/i, ['Už ką čia dėkoji?! Aš blogiukas!', 'Nedėkok. Man nuo to niežti ūsus.']], [/sekasi|kaip tu|laikais/i, ['Blogai! T. y. puikiai. Blogiukams taip ir turi būti.']], [/padėk|padek|pagalb/i, ['Padėti? AŠ? Cha cha cha! 🎩']], [/bruno|murz/i, ['Tas gauruotas mane nuolat užuodžia! Bet uodegą vizgina gražiai…']], [/gražu|grazu|patinka|šaun|saun|geras/i, ['Nustok! Aš raudonuoju. Tai yra – pykstu!']], [/ką veiki|ka veiki|ką darai|augin|sodin/i, ['Kuriu pokštus. O dar auginu {c}, bet čia paslaptis.']]], any: ['Hmpf!', 'Bla bla bla. Rašyk dar.', 'Įdomu… T. y. visai neįdomu!', 'Eik geriau savo rožių laistyt! 🌹'] },
    up: ['Pasiekiau {L} lygį! 🎉{u}', 'Žiūrėk, kaip auga – jau {L} lygis!{u}'],
    ans: [[/labas|sveik|labuk|laba/i, ['Labas, kaimyne! Kaip gera tave girdėti 😊', 'Sveika! O aš kaip tik apie tave galvojau.']], [/ačiū|aciu|dėkui|dekui/i, ['Nėra už ką! Kaimynai tam ir yra 💛', 'Visada prašom!']], [/sekasi|kaip tu|laikais/i, ['Puikiai! Sodas auga, diena graži. O tau?', 'Gerai, tik darbų daug. Jau {L} lygis mano sode!']], [/ką veiki|ka veiki|ką darai|augin|sodin/i, ['Prižiūriu, kaip auga {c}. Ateik pažiūrėti!', 'Laistau, raviu ir šypsausi 😄']], [/bruno|murz/i, ['Tavo Bruno ir Murzė – patys mieliausi! Perduok nuo manęs paglostymą 🐾']], [/ateis|užsuk|uzsuk|aplank/i, ['Lauksiu! Išvirsiu arbatos ☕', 'Puiku, vartai atviri!']], [/gražu|grazu|patinka|šaun|saun/i, ['Oi, kaip malonu girdėti! Ačiū 🥰']], [/oras|lietus|saul/i, ['Oras kaip oras – augalams visko reikia. Žvilgtelk viršuje, kas šiandien palanku.']], [/labanak|iki|ate|viso/i, ['Iki! Gero vakaro tau 🌙', 'Iki pasimatymo, kaimyne!']]],
    any: ['Smagu, kad parašei! 💛', 'Tikrai taip!', 'Oi, kaip įdomu. Papasakok daugiau, kai užsuksi!', 'Sutinku su tavim, kaimyne 😊', 'Eisiu dabar laistyti, bet apie tai pagalvosiu!'],
    help: ['Jau bėgu! Palaisčiau lysvių: {n} 💧', 'Padaryta! Lysvių palaisčiau: {n}. Ilsėkis 😊'], helpNo: ['Apėjau tavo sodą – viskas jau palaistyta. Šaunuolė!'], helpWait: ['Ką tik padėjau – duok man valandėlę atsikvėpti 😅']
  };
  P.nbSay = function (id, x, t, quiet) { const b = this.nb(); b.msg.push({ w: id, x, t }); b.msg.sort((a, q) => a.t - q.t); if (b.msg.length > 80) b.msg.splice(0, b.msg.length - 80); b.n[id].un++; if (!quiet) this.emit('nbmsg', { id, x, t }); };
  P.nbFill = function (id, x, wall) { const L = this.nbLevel(id, wall), p = crop(this.D, id, 'flower_garden', L, rn(id, 'c', Math.floor(wall / SLOT))); return x.replace('{c}', p.name.toLowerCase()).replace('{L}', L).replace('{M}', this.s.level); };
  P.nbTick = function (wall) { // naujienos iš kaimynų: atsakymai ir tai, kas nutiko jų soduose, kol žaidimas buvo uždarytas
    const b = this.nb(); if (this.s.level < 2 || b.fake) return;
    if (!b.hi) { b.hi = 1; b.t0 = b.last = wall; for (const id of IDS) if (!NB[id].bad) b.n[id].lv = this.nbLevel(id, wall); this.nbSay('aldona', 'Labas, kaimyne! Aš – Aldona. Mano sala visai netoli tavosios. Užsuk pasižiūrėti! 🎈', wall - 2000); this.nbSay('jonas', 'Sveika! Čia Jonas. Irgi turiu sodą. Jei ko reikės – rašyk, padėsiu.', wall - 1000); }
    this.ambDay(wall);
    if (b.re && b.re.t <= wall) { const r = b.re; b.re = null; this.nbSay(r.w, r.x, wall); }
    if (!b.hi2 && this.s.level >= NB[BAD].from) { b.hi2 = 1; b.n[BAD].t0 = wall - 30 * HR; b.n[BAD].lv = this.nbLevel(BAD, wall); this.nbSay(BAD, 'Ha! Aš – Bambeklis. Apsigyvenau čia pat, už debesies. Tavo sodas per gražus. Man tai NEPATINKA! 😤', wall - 500); this.nbPrank(wall); }
    if (b.hi2 && !b.pr) { const q = Math.floor(wall / PSL); if (b.prs == null) b.prs = q; if (b.prs !== q) { b.prs = q; if (rn('pr', q) < (this.nbFriend(BAD) >= 5 ? .3 : .75)) this.nbPrank(wall); else if (this.nbFriend(BAD) >= 5) this.nbLeave(BAD, wall); } }
    const S = 5 * HR, a = Math.floor(b.last / S), z = Math.floor(wall / S);
    for (let i = Math.max(a + 1, z - 1); i <= z; i++) for (const id of this.nbIds()) if (rn(id, 'm', i) < .6) this.nbSay(id, this.nbFill(id, pick(id === BAD && this.nbFriend(id) >= 5 ? T.draugas : T[id], rn(id, 'mt', i)), i * S), Math.min(wall, i * S + rn(id, i) * HR), 1);
    for (const id of this.nbIds()) { const n = b.n[id], L = this.nbLevel(id, wall); if (L > n.lv && n.lv) { const Y = layout(this.D, id), N = NB[id], u = []; for (const q of Y.zones) { const nd = Y.need[q.id]; if (nd > n.lv && nd <= L) u.push((q.o ? 'nauja sala – ' : 'nauja vieta – ') + q.name); } for (const q of Y.B) if (q.lv > n.lv && q.lv <= L) u.push('pastatas – ' + this.B[q.b].name); for (const [l, st] of N.styles) if (l > n.lv && l <= L) u.push('naujas stilius – ' + ST[st].name); this.nbSay(id, pick(id === BAD ? T.blog.up : T.up, rn(id, L)).replace('{L}', L).replace('{u}', u.length ? ' Štai kas nauja: ' + u.slice(0, 3).join(', ') + '.' : ''), wall); } n.lv = Math.max(n.lv, L); }
    for (const id of this.nbIds()) { const o = wall - b.last < 30 * DAY && layout(this.D, id).B.find(o => o.lv <= b.n[id].lv && o.p.length > 1 && bspot(id, o, wall) !== bspot(id, o, b.last)); if (o) this.nbSay(id, `Šiandien perstačiau sodą – ${this.B[o.b].name} dabar stovi kitoje vietoje. Užsuk pažiūrėti! 🔨`, wall); }
    b.last = Math.max(b.last, wall);
  };
  P.nbWrite = function (id, x, wall) { // mama parašo; atsakymas ateina po kelių sekundžių
    x = String(x || '').trim().slice(0, 200); if (!x) return false; const b = this.nb(), n = b.n[id]; b.msg.push({ w: id, x, t: wall, me: 1 }); this.count('nbwrite', id); let a;
    if (b.re) { const r = b.re; b.re = null; this.nbSay(r.w, r.x, wall, 1); }
    if (id === BAD && this.nbFriend(id) < 5) { const m = T.blog.ans.find(q => q[0].test(x)); a = this.nbFill(id, pick(m ? m[1] : T.blog.any, this.rng()), wall); }
    else if (/padėk|padek|pagalb/i.test(x)) { if (wall - (n.hw || 0) < HR) a = pick(T.helpWait, this.rng()); else { const q = this.nbHelpNow(id, 3 + this.nbFriend(id) + this.lv('svetaine')); if (q) n.hw = wall; a = pick(id === BAD ? T.blog.help : q ? T.help : T.helpNo, this.rng()).replace('{n}', q); } }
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

  // ---------- Pasaulio salų žiedas ir sodo patobulinimai ----------
  // Premija (perk) – trupmena arba vienetai; ją duoda patobulinimai (mama perka už monetas) ir pasaulio salos (auga nuo derliaus jose)
  const UP = Core.UPGR = {
    zeme: ['Derlinga žemė', '🌱', 'crop', .04, 200, 'papildomas derlius – {p} tikimybė'], saule: ['Šilta saulutė', '☀️', 'speed', .03, 250, 'augalai auga {p} greičiau'], laistytuvas: ['Didysis laistytuvas', '💧', 'water', .08, 150, 'laistymas {p} stipresnis'], krepsys: ['Erdvus krepšys', '🧺', 'cap', 10, 200, 'sandėlyje +{n} vietų'],
    svarstykles: ['Auksinės svarstyklės', '🪙', 'price', .03, 300, 'parduodi {p} brangiau'], irankiai: ['Meistrės įrankiai', '🛠️', 'craft', .06, 250, 'dirbtuvės {p} greitesnės'], pasaras: ['Gardus pašaras', '🌾', 'make', .06, 250, 'gyvūnai duoda {p} daugiau'], zibintas: ['Naktinis žibintas', '🏮', 'off', 1, 200, 'sodas dirba be tavęs +{n} val.'],
    kompostas: ['Stebuklingas kompostas', '🍂', 'fert', .08, 120, 'trąšos {p} pigesnės'], uzrasai: ['Sodininkės užrašai', '📖', 'xp', .04, 200, '{p} daugiau patirties'], sirdis: ['Šilta širdis', '💛', 'karma', .06, 300, '{p} daugiau karmos'], pasaga: ['Laimės pasagėlė', '🍀', 'star', .004, 500, 'derlius su žvaigždute – {p} tikimybė']
  };
  const RING = Core.RING = { // sala: [kas, kiek už lygį, suvenyras]
    sala_trakai: ['price', .02, 'Trakų kibinas', '🥟'], sala_rusne: ['make', .04, 'Gandro plunksna', '🪶'], sala_islandija: ['speed', .02, 'Šiltas geizerio akmenukas', '🌋'], sala_manhatanas: ['craft', .04, 'Geltonas taksi', '🚕'], sala_santorinis: ['price', .02, 'Mėlynas kupolas', '⛪'], sala_kreta: ['crop', .03, 'Alyvmedžio šakelė', '🫒'],
    sala_havajai: ['speed', .02, 'Gėlių vėrinys', '🌺'], sala_balis: ['water', .05, 'Ryžių puodynėlė', '🍚'], sala_okinava: ['xp', .03, 'Liūtukas šysa', '🦁'], sala_venecija: ['cap', 10, 'Kaukė', '🎭'], sala_burano: ['off', 1, 'Nėrinių servetėlė', '🧵'], sala_mijadzima: ['karma', .04, 'Raudoni varteliai', '⛩️']
  };
  const RSTEP = Core.RSTEP = [0, 20, 80], PTXT = Object.fromEntries(Object.values(UP).map(u => [u[2], u[5]]));
  P.perkText = (k, v) => PTXT[k].replace('{n}', v).replace('{p}', (Math.round(v * 1000) / 10 + ' %').replace('.', ','));
  P.ringLv = function (id) { return this.s.zones[id] ? RSTEP.filter(n => (this.s.cnt['harvest@' + id + ':any'] || 0) >= n).length : 0; };
  P.upLv = function (id) { return this.s.up && this.s.up[id] || 0; };
  P.perk = function (k) { if (this.nbId || !this.s.up && !this.s.isl) return 0; let v = 0; if (this.s.up) for (const id in UP) if (UP[id][2] === k) v += UP[id][3] * this.upLv(id); for (const id in RING) if (RING[id][0] === k && this.s.zones[id]) v += RING[id][1] * this.ringLv(id); return v; };
  P.upCost = function (id) { return UP[id][4] * [1, 2.5, 5, 9, 15][this.upLv(id)]; };
  P.buyUp = function (id) {
    if (!UP[id]) return false; const n = this.upLv(id), c = this.upCost(id), L = 1 + n * 4; if (n >= 5) return this.fail('Jau aukščiausias lygis'); if (this.s.level < L) return this.fail(`Reikia ${L} sodo lygio`); if (this.s.coins < c) return this.fail('Trūksta monetų: ' + (c - this.s.coins));
    this.s.coins -= c; (this.s.up = this.s.up || {})[id] = n + 1; this.count('perk'); this.emit('perk', { id, n: n + 1 }); return true;
  };
  P.ringWhy = function (id) { const r = (this.Z[id] || {}).ring; return !r ? 'nėra' : this.s.zones[id] ? 'Jau atverta' : !this.s.zones[r.f] ? 'Pirma atverk: ' + this.Z[r.f].name : this.s.level < r.lv ? `Reikia ${r.lv} sodo lygio` : this.s.coins < r.cost ? `Trūksta monetų: ${r.cost - this.s.coins}` : ''; };
  P.openRing = function (id) { const why = this.ringWhy(id); if (why) return this.fail(why); this.s.coins -= this.Z[id].ring.cost; this.s.stars += 2; this.count('ring'); this.openIsland(id); this.addKarma(5); return true; };
  { const o = P.speed; P.speed = function (z) { return o.call(this, z) * (1 + this.perk('speed')); }; } { const o = P.price; P.price = function (id) { return Math.round(o.call(this, id) * (1 + this.perk('price'))); }; } { const o = P.capacity; P.capacity = function () { return o.call(this) + this.perk('cap'); }; } { const o = P.makeRate; P.makeRate = function (id) { return o.call(this, id) * (1 + this.perk('make')); }; }
  { const o = P.craftTime; P.craftTime = function (r) { return o.call(this, r) / (1 + this.perk('craft')); }; } { const o = P.waterFrac; P.waterFrac = function () { return Math.min(.75, o.call(this) * (1 + this.perk('water'))); }; } { const o = P.offlineCap; P.offlineCap = function () { return o.call(this) + 3600 * this.perk('off'); }; } { const o = P.fertCost; P.fertCost = function (p) { return Math.max(1, Math.round(o.call(this, p) * (1 - this.perk('fert')))); }; }
  { const o = P.gainXp; P.gainXp = function (n) { const k = this.perk('xp'); return o.call(this, k ? Math.round(n * (1 + k)) : n); }; } { const o = P.addKarma; P.addKarma = function (n) { const b = this.nb(), k = this.perk('karma'); if (k) { b.kf = (b.kf || 0) + n * k; const w = Math.floor(b.kf + 1e-9); b.kf -= w; n += w; } return o.call(this, n); }; }
  { const o = P.countAt; P.countAt = function (t, z, n) { const L = t === 'harvest' && RING[z] ? this.ringLv(z) : 0; o.call(this, t, z, n); if (L && this.ringLv(z) > L) this.emit('ringup', { id: z, n: L + 1 }); }; }
  { const o = P.harvest; P.harvest = function (x, y) { const b = this.s.beds[k(x, y)], id = b && b.plant, r = o.call(this, x, y); if (r && id) { const c = this.perk('crop'), q = this.perk('star'); if (c && this.space() > 0 && this.rng() < c) { this.add(id, 1); this.emit('lucky', { x, y, item: id }); } if (q && this.rng() < q) { this.s.stars++; this.emit('lucky', { x, y, star: 1 }); } } return r; }; }

  // ---------- Naujų salų pastatai ----------
  const wx = P.weather; P.weather = function (w) { const o = this.s && this.s.nb && this.s.nb.wx, t = w || this.s && this.s.lastWall || Date.now(); return o && t < o.until && t >= o.from ? Object.assign({ id: o.id, next: o.until, mine: 1 }, Core.WX[o.id]) : wx.call(this, w); };
  P.setWeather = function (id, wall) { const b = this.nb(), L = this.lv('observatorija'); if (!L || !Core.WX[id]) return false; if (b.wx && wall < b.wx.cd) return this.fail('Observatorija dar ilsisi'); b.wx = { id, from: Math.min(wall, this.s.lastWall || wall), until: wall + (1.5 + .25 * L) * HR, cd: wall + 8 * HR }; this.count('wx'); this.emit('wxset', { id }); return true; };
  P.wish = function (wall) { const b = this.nb(), d = Core.dayKey(wall), L = this.lv('observatorija'); if (!L || b.wish === d) return null; b.wish = d; this.count('wish'); const r = this.rng(), k0 = r < .4 ? { karma: 5 + L } : r < .75 ? { coins: 60 + 40 * L } : { stars: 1 }; if (k0.karma) this.addKarma(k0.karma); this.reward(k0); return k0; };
  P.parcel = function (wall) { const b = this.nb(), d = Core.dayKey(wall), L = this.lv('pastas'); if (!L || b.post === d) return null; b.post = d; this.count('parcel'); const p = pick(this.D.plants.filter(p => !p.amb && !p.mg && this.zOpen(p) && p.unlockLevel <= this.s.level), this.rng()), g = { coins: 30 + 25 * L, seed: p.id, n: 1 + Math.ceil(L / 3) }; this.s.coins += g.coins; this.add('seed:' + p.id, g.n); return g; };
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
