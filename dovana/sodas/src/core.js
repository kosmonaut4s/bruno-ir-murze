// Spielkern: reine Logik ohne DOM (läuft im Browser und in Node-Tests).
// Alle Zeiten im Spielzustand sind SPIELZEIT in Sekunden (s.gt). Die Spieluhr läuft nur vorwärts:
// beim Start wird die Abwesenheit begrenzt gutgeschrieben, eine zurückgestellte Uhr bringt nichts.
(function (root) {
  'use strict';
  const SAVE_VERSION = 1;
  const MIN_REPORT = 300; // Rückkehrfenster erst ab 5 Minuten Abwesenheit

  function Core(D, rng) {
    this.D = D;
    this.rng = rng || Math.random;
    this.P = idx(D.plants); this.B = idx(D.buildings); this.Z = idx(D.zones.zones);
    this.DEC = idx(D.decorations); this.IT = idx(D.recipes.items); this.REC = idx(D.recipes.recipes);
    this.TREAS = D.quests.collections.find(c => c.id === 'murze_treasures').items;
    this.map = D.zones.map;
    this.events = [];
    // 2026-12-07 salos: langeliai už namų žemėlapio (tik ten, kur namuose nėra simbolio). IC "x,y" → {I, c: 'g' žolė | 'b' nusileidimas/denis}
    const home = (x, y) => { const c = (this.map[y] || '')[x]; return !!c && c !== '.'; };
    this.ISL = []; this.FLY = []; this.IC = {}; this.ROAD = {}; this.HEAD = {}; this.HC = [];
    this.map.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (home(x, y)) this.HC.push([x, y]); });
    for (const raw of (D.zones.islands || []).concat(D.zones.fly || [])) { // fly – skrydžių salos (src/skrydziai.js): atskirai nuo ISL, jų žemėlapyje nesimato
      const I = Object.assign({ island: true, beds: [], unlockLevel: 0, cost: 0, stars: 0 }, raw, { deck: [], road: new Set(), cells: [] }), [ox, oy] = I.o;
      const cell = (x, y, c) => { if (!home(x, y)) { this.IC[k(x, y)] = { I, c }; I.cells.push([x, y]); } };
      I.mask.forEach((r, ly) => { for (let lx = 0; lx < r.length; lx++) if (r[lx] === 'g' || r[lx] === 'b') cell(ox + lx, oy + ly, r[lx]); });
      const ex = I.head[0] - I.land[0], ey = I.head[1] - I.land[1], n = Math.max(Math.abs(ex), Math.abs(ey)); // denis: tarp nusileidimo ir galvos (be jų), tiesus
      for (let i = 1; i < n; i++) { const x = I.land[0] + Math.sign(ex) * i, y = I.land[1] + Math.sign(ey) * i; I.deck.push([x, y]); cell(x, y, 'b'); }
      for (const [x0, y0, x1, y1] of raw.road) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) { I.road.add(k(x, y)); (this.ROAD[k(x, y)] = this.ROAD[k(x, y)] || []).push(I.id); }
      this.HEAD[k(I.head[0], I.head[1])] = I.id;
      this.Z[I.id] = I; (I.fly ? this.FLY : this.ISL).push(I);
    }
    this.LINKS = (D.zones.links || []).map(raw => { // tiltai tarp salų: atsiranda, kai atvertos abi; galvos – salų langeliai, ant kurių nieko nestatoma
      const L = Object.assign({ link: true }, raw, { deck: [] }), ex = L.head[0] - L.land[0], ey = L.head[1] - L.land[1], n = Math.max(Math.abs(ex), Math.abs(ey));
      for (let i = 1; i < n; i++) { const x = L.land[0] + Math.sign(ex) * i, y = L.land[1] + Math.sign(ey) * i; L.deck.push([x, y]); this.IC[k(x, y)] = { I: this.Z[L.b], c: 'b', L }; }
      this.HEAD[k(...L.head)] = this.HEAD[k(...L.land)] = L.id; return L;
    });
  }
  function idx(a) { const o = {}; a.forEach(x => o[x.id] = x); return o; }
  const k = (x, y) => x + ',' + y;
  Core.key = k;

  // ---------- Zustand ----------
  Core.prototype.newState = function (wall) {
    const s = {
      v: SAVE_VERSION, created: wall, lastWall: wall, maxWall: wall, gt: 0,
      coins: 60, stars: 0, xp: 0, level: 1, lvSeen: 1, inv: {}, beds: {}, buildings: {}, zones: { flower_garden: true }, // lvSeen – iki kurio lygio langas jau parodytas
      decos: [], uid: 1, craft: null, hive: { t: 0 }, made: {}, lay4: 1, lay5: 1, lay6: 1, lay7: 1, lay8: 1, lay9: 1, lay10: 1,
      pets: { bruno: { hearts: 0, cd: {}, rew: 1 }, murze: { hearts: 0, cd: {}, rew: 1 } },
      q: { si: 0, base: {}, day: '', daily: [], dclaimed: {}, week: '', wclaimed: {} },
      cnt: {}, col: { flower_atlas: {}, murze_treasures: {}, claimed: {} },
      tiles: {}, treasures: { day: '', spots: [] }, orders: [], report: null, settings: { anim: true, fps30: false, sound: true, birds: true, music: true },
      isl: { done: {}, b: '', v: {}, r: {} } // salos: atlikti žingsniai, žingsnis su nustatyta baze, aplankytos, parodyta atvėrimo animacija
    };
    for (const b of this.D.buildings) s.buildings[b.id] = { lv: b.startLevel, x: b.tile[0], y: b.tile[1] };
    for (const z of this.D.zones.zones) if (s.zones[z.id]) for (const b of z.beds) if (b[2] === 0 && !b[3]) s.beds[k(b[0], b[1])] = { bought: true, z: z.id, paid: 0 };
    this.s = s;
    this.questBase(this.story());
    return s;
  };

  // Laden mit Migration und Plausibilitätsprüfung. Wirft bei kaputten Daten (Aufrufer nimmt dann die Sicherung).
  Core.prototype.load = function (raw, wall) {
    const s = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!s || typeof s !== 'object' || typeof s.v !== 'number') throw new Error('kein Spielstand');
    if (s.v > SAVE_VERSION) throw new Error('Spielstand aus neuerer Version');
    // Migrationen: if (s.v === 1) { ...; s.v = 2 }
    for (const f of ['gt', 'coins', 'stars', 'xp', 'level', 'lastWall', 'maxWall'])
      if (typeof s[f] !== 'number' || !isFinite(s[f]) || s[f] < 0) throw new Error('ungültiges Feld ' + f);
    if (typeof s.lvSeen !== 'number') s.lvSeen = s.level; // seni įrašai savo lygio langą jau matė (ne iš newState – kitaip rodytų iš naujo)
    const mig4 = !('lay4' in s), mig5 = !('lay5' in s), mig6 = !('lay6' in s), mig7 = !('lay7' in s), mig8 = !('lay8' in s), mig9 = !('lay9' in s), mig10 = !('lay10' in s), fresh = this.newState(wall);
    for (const f in fresh) if (!(f in s)) s[f] = fresh[f];
    s.settings = Object.assign({}, fresh.settings, s.settings); // nauji jungikliai (garsai) seniems išsaugojimams – kitaip pirmas „Išjungti“ nieko nedarytų
    const added = this.D.buildings.filter(b => !s.buildings[b.id]).map(b => b.id); for (const id of added) s.buildings[id] = fresh.buildings[id];
    if (!s.lay2) { // 2026-12-06: sandėlis ir vandens bokštas stovėjo vienas už kito – perkeliami, jei mama jų nejudino ir vieta laisva
      s.lay2 = 1; const OLD = { sandelis: [19, 15], vandens_bokstas: [20, 16] };
      for (const id in OLD) { const st = s.buildings[id], to = this.D.buildings.find(b => b.id === id).tile;
        if (st && st.x === OLD[id][0] && st.y === OLD[id][1] && !s.decos.some(d => d.x === to[0] && d.y === to[1]) && !Object.values(s.buildings).some(o => o.x === to[0] && o.y === to[1])) { st.x = to[0]; st.y = to[1]; } }
    }
    if (!s.lay3) { // 2026-12-06: upė nuo tvenkinio iki krioklio – daiktai ant jos į sandėlį; Bruno namelis nuo vidurio prie upės
      s.lay3 = 1;
      for (const d of s.decos.slice()) if ((this.map[d.y] || '')[d.x] === 'r') { s.decos = s.decos.filter(o => o !== d); s.inv['deco:' + d.id] = (s.inv['deco:' + d.id] || 0) + 1; }
      const st = s.buildings.bruno_namelis, to = this.D.buildings.find(b => b.id === 'bruno_namelis').tile;
      if (st && st.x === 10 && st.y === 15 && !s.decos.some(d => d.x === to[0] && d.y === to[1]) && !Object.values(s.buildings).some(o => o.x === to[0] && o.y === to[1])) { st.x = to[0]; st.y = to[1]; }
    }
    const relay = (BM, HM) => { // lysvės (su augalais) ir nejudinti namai į naujas vietas
      const nb = {}; for (const key in s.beds) nb[BM[key] || key] = s.beds[key]; s.beds = nb;
      for (const id in HM) { const st = s.buildings[id], m = HM[id]; if (st && st.x === m[0] && st.y === m[1]) { st.x = m[2]; st.y = m[3]; } }
    };
    if (mig4) { // 2026-12-06: ChatGPT perpiešta sala – lysvės ant pieštos žemės, namai prie takų
      s.lay4 = 1;
      relay({"14,14":"18,16","15,14":"17,16","16,14":"19,17","14,15":"19,16","15,15":"18,15","16,15":"17,15","14,18":"19,14","15,18":"15,20","14,19":"19,21","15,19":"15,21","8,19":"13,21","9,19":"13,20","10,19":"12,21","11,19":"12,20","15,11":"18,13","15,12":"18,12","16,11":"17,13","16,12":"19,13","1,15":"3,19","3,15":"2,16","5,15":"4,16","2,18":"2,19","4,19":"1,16","2,20":"5,16","9,9":"11,12","11,10":"13,11","10,11":"13,9","14,1":"17,3","15,1":"17,4","14,2":"18,3","15,2":"18,4","16,1":"16,4","16,2":"17,2","14,4":"18,2","15,4":"17,5","16,4":"16,2","14,5":"18,5","15,5":"16,5","16,5":"17,1","2,9":"4,12","3,9":"3,10","4,11":"4,10","2,12":"2,12","9,2":"12,4","10,2":"13,4","9,4":"12,2","11,4":"13,2","2,2":"3,2","3,2":"2,2","2,3":"3,3","3,3":"2,3"}, {"sandelis":[18,14,16,14],"turgelis":[19,19,21,20],"bruno_namelis":[8,15,7,14],"siltnamis":[19,3,22,3]});
    }
    if (mig5) { // 2026-12-06: mamai per daug sugrūsta – lysvės ir namai išsklaidyti su tarpais
      s.lay5 = 1;
      relay({"18,16":"19,21","17,16":"18,15","19,17":"19,17","19,16":"15,20","18,15":"21,22","17,15":"17,20","19,14":"17,18","15,20":"23,17","19,21":"24,19","15,21":"20,15","13,21":"12,20","13,20":"11,17","12,21":"13,17","12,20":"10,20","18,13":"18,12","18,12":"22,10","17,13":"19,9","19,13":"19,7","3,19":"3,19","2,16":"5,19","4,16":"4,16","2,19":"2,16","1,16":"3,21","5,16":"1,18","11,12":"9,9","13,11":"11,8","13,9":"11,10","17,3":"18,4","17,4":"18,2","18,3":"16,2","18,4":"16,4","16,4":"17,6","17,2":"21,4","18,2":"22,6","17,5":"24,3","16,2":"24,5","18,5":"25,1","16,5":"23,1","17,1":"15,6","4,12":"3,10","3,10":"4,12","4,10":"2,12","2,12":"5,9","12,4":"11,2","13,4":"12,4","12,2":"13,2","13,2":"9,5","3,2":"3,3","2,2":"2,1","3,3":"2,5","2,3":"4,6"},
        {"vandens_bokstas":[20,18,23,23],"avilys":[20,14,23,14],"dirbtuves":[18,20,18,23],"bruno_namelis":[7,14,11,15],"murzes_namelis":[19,9,22,8],"siltnamis":[22,3,21,2]});
    }
    if (mig6) { // 2026-12-06: lysvę statosi pati – kiekviena lysvė žino savo teritoriją ir kiek už ją mokėta; nauja sala be pieštų lysvių, kiti takai
      s.lay6 = 1;
      const L5 = {"19,21":[0,0],"18,15":[0,0],"19,17":[0,0],"15,20":[0,0],"21,22":[0,40],"17,20":[0,80],"17,18":[0,150],"23,17":[0,250],"24,19":[0,400],"20,15":[0,600],"12,20":[1,0],"11,17":[1,0],"13,17":[1,120],"10,20":[1,200],"18,12":[2,0],"22,10":[2,0],"19,9":[2,150],"19,7":[2,250],"3,19":[3,0],"5,19":[3,0],"4,16":[3,200],"2,16":[3,300],"3,21":[3,400],"1,18":[3,500],"9,9":[4,0],"11,8":[4,0],"11,10":[4,400],"18,4":[5,0],"18,2":[5,0],"16,2":[5,0],"16,4":[5,0],"17,6":[5,0],"21,4":[5,0],"22,6":[5,0],"24,3":[5,0],"24,5":[5,0],"25,1":[5,0],"23,1":[5,0],"15,6":[5,0],"3,10":[6,0],"4,12":[6,0],"2,12":[6,500],"5,9":[6,800],"11,2":[7,0],"12,4":[7,0],"13,2":[7,800],"9,5":[7,1200],"3,3":[8,0],"2,1":[8,0],"2,5":[8,1500],"4,6":[8,2500]};
      for (const key in s.beds) { const b = s.beds[key], d = L5[key]; if (b.z) continue; b.z = d ? this.D.zones.zones[d[0]].id : this.zoneAt(...key.split(',').map(Number)) || 'flower_garden'; b.paid = d ? d[1] : 0; }
      // lysvė, atsidūrusi ant naujo tako ar vandens – į artimiausią laisvą savo teritorijos langelį (su augalu)
      const ok = (z, x, y) => this.zoneAt(x, y) === z && this.tileKind(x, y) === (z === 'pond' ? 'water' : 'grass');
      const taken = (x, y) => s.beds[x + ',' + y] || Object.values(s.buildings).some(o => o.x === x && o.y === y);
      for (const key of Object.keys(s.beds)) {
        const b = s.beds[key], [x, y] = key.split(',').map(Number); if (ok(b.z, x, y)) continue;
        let best = null, bd = 1e9;
        for (let yy = 0; yy < this.map.length; yy++) for (let xx = 0; xx < this.map.length; xx++) if (ok(b.z, xx, yy) && !taken(xx, yy)) { const dd = Math.hypot(xx - x, yy - y); if (dd < bd) { bd = dd; best = xx + ',' + yy; } }
        if (best) { delete s.beds[key]; s.beds[best] = b; }
      }
    }
    if (mig4 || mig5 || mig6) { // kas atsidūrė ant tako, vandens ar lysvės: namai į numatytą vietą, dekoracijos į sandėlį
      const bad = (x, y) => this.tileKind(x, y) !== 'grass' || !!s.beds[x + ',' + y]; // ne this.bedDef: čia this.s dar naujo žaidimo
      for (const id in s.buildings) { const st = s.buildings[id], b = this.D.buildings.find(o => o.id === id); if (b && (bad(st.x, st.y) || this.zoneAt(st.x, st.y) !== b.zone)) { st.x = b.tile[0]; st.y = b.tile[1]; } }
      for (const d of s.decos.slice()) if (bad(d.x, d.y) || Object.values(s.buildings).some(o => o.x === d.x && o.y === d.y)) { s.decos = s.decos.filter(o => o !== d); s.inv['deco:' + d.id] = (s.inv['deco:' + d.id] || 0) + 1; }
      s.treasures.spots = s.treasures.spots.filter(t => !bad(t.x, t.y));
    }
    for (const p of ['bruno', 'murze']) s.pets[p] = Object.assign({ hearts: 0, cd: {}, rew: 1 }, s.pets[p]);
    this.s = s;
    if (mig7) { s.lay7 = 1; this.moveIslands(LAY7); } // 2026-12-09: salos po vieną prie kiekvieno namų šono – jų lysvės, takai, daiktai ir pastatai keliauja kartu
    if (mig8) { s.lay8 = 1; this.moveIslands(LAY8); } // 2027-01-01: salos sulygiuotos į eiles ir keliais aukštais
    if (mig9) { s.lay9 = 1; this.moveIslands(LAY9); } // 2027-01-01: trys aiškūs aukštai, trumpesni tiltai
    if (mig10) { s.lay10 = 1; this.moveIslands(LAY10); this.clearHeads(); } // 2027-01-01: gyvūnų tiltai – 3 langelių
    for (const id of added) { const o = s.buildings[id]; [o.x, o.y] = this.B[id].tile; if (!this.canPlace(o.x, o.y, 'b:' + id)) { const p = this.nearest(o.x, o.y, (x, y) => this.zoneAt(x, y) === this.B[id].zone && this.canPlace(x, y)); if (p) [o.x, o.y] = p; } } // naujas pastatas sename sode – ne ant mamos lysvės, tako ar dekoracijos
    // 2026-12-07 salos: papildomas būvis; atliktas žingsnis su „opens“ – sala atverta (jei programėlė užsidarė); tilto galvos laisvos
    const I = s.isl = Object.assign({ done: {}, b: '', v: {}, r: {} }, s.isl);
    if (!this.mainDone()) { // 2.0.288 salas pradėjo nuo 3 lygio: kol ne visi sodai – atvertos salos vėl užrakinamos (jų lysvės, takai, dekoracijos – I.st, grįš atsivėrus), pristatymas ir butelis – iš naujo vėliau
      delete I.i; s.treasures.spots = s.treasures.spots.filter(t => !t.q && !this.IC[k(t.x, t.y)]);
      for (const L of this.ISL) if (s.zones[L.id] && !L.nb) this.stash(L.id); const PZ = {}; for (const pl of this.D.plants) PZ[pl.id] = pl.zone;
      s.orders = s.orders.filter(o => Object.keys(o.items).every(i => !PZ[i] || s.zones[PZ[i]]));  this.refreshOrders(); // užsakymas su užrakintos salos augalu – neįvykdomas, vietoj jo naujas
    } else this.reopen();
    this.freeB(); this.undressZones();
    for (const d of s.decos.slice()) if (this.HEAD[k(d.x, d.y)]) { s.decos = s.decos.filter(o => o !== d); this.add('deco:' + d.id, 1); this.emit('stored', { id: d.id }); } // ui praneša, kur ją rasti
    for (const id in s.buildings) { // pastatas nuo galvos: į savo vietą, o jei ji užimta – į artimiausią laisvą, iš kur paveikslas neuždengia tilto
      const st = s.buildings[id], b = this.B[id]; if (!b || !this.HEAD[k(st.x, st.y)]) continue;
      const z = this.zoneAt(st.x, st.y), own = this.Z[z] && this.Z[z].island && this.Z[z].cells.filter(([x, y]) => this.canPlace(x, y)).sort((a, q) => Math.hypot(a[0] - st.x, a[1] - st.y) - Math.hypot(q[0] - st.x, q[1] - st.y))[0]; // saloje – lieka toje pačioje saloje
      const p = own || !this.occupied(...b.tile) && !this.HEAD[k(...b.tile)] ? own || b.tile : this.nearest(st.x, st.y, (x, y) => this.canPlace(x, y) && ![[x - 1, y - 1], [x, y - 1], [x - 1, y]].some(([a, q]) => this.HEAD[k(a, q)] || this.isBridge(a, q)));
      if (p) { st.x = p[0]; st.y = p[1]; }
    }
    return s;
  };

  Core.prototype.serialize = function () {
    const json = JSON.stringify(this.s);
    return JSON.stringify({ sum: hash(json), data: json });
  };
  Core.unwrap = function (txt) {
    const o = JSON.parse(txt);
    if (!o || typeof o.data !== 'string' || hash(o.data) !== o.sum) throw new Error('Prüfsumme falsch');
    return o.data;
  };
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---------- Spieluhr und Offline ----------
  Core.prototype.offlineCap = function () { const L = this.lv('sandelis'); return Math.round((8 + (Math.max(L, 1) - 1) * 16 / 9) * 3600); };

  // Rechnet die Abwesenheit an und erstellt das Rückkehrfenster (einmalig, s.report.id gegen Doppelanzeige).
  Core.prototype.resume = function (wall) {
    const s = this.s;
    const away = (wall - s.lastWall) / 1000;
    let credit = 0, clockBack = false;
    if (wall + 120000 < s.maxWall) clockBack = true;      // Uhr zurückgestellt -> nichts gutschreiben
    else credit = Math.max(0, Math.min(away, this.offlineCap()));
    const before = this.snapshot();
    s.gt += credit;
    s.lastWall = wall; s.maxWall = Math.max(s.maxWall, wall);
    this.daily(wall);
    if (away >= MIN_REPORT || clockBack) {
      const after = this.snapshot();
      s.report = {
        id: s.uid++, away: Math.round(away), credit: Math.round(credit), capped: away > credit + 1, clockBack,
        grown: after.ready - before.ready, readyNow: after.ready, honey: Math.floor(after.honey) - Math.floor(before.honey), made: Object.fromEntries(Object.keys(after.made).map(i => [i, after.made[i] - (before.made[i] || 0)]).filter(e => e[1] > 0)),
        crafted: !before.craftDone && after.craftDone, value: after.value, quests: this.questsDone().length,
        treasures: s.treasures.spots.length, seen: false
      };
    }
    return s.report;
  };
  Core.prototype.snapshot = function () {
    let ready = 0, value = 0;
    for (const key in this.s.beds) { const b = this.s.beds[key]; if (b.plant && this.progress(b) >= 1) { ready++; value += this.P[b.plant].harvestYield * this.P[b.plant].harvestValue; } }
    const honey = this.honey(), made = {};
    for (const id of this.makers()) { const it = this.B[id].make.item, n = Math.floor(this.stock(id)); made[it] = (made[it] || 0) + n; value += n * this.IT[it].value; }
    return { ready, honey, made, value: Math.round(value + Math.floor(honey) * this.IT.honey.value), craftDone: !!(this.s.craft && this.s.gt >= this.s.craft.t0 + this.s.craft.dur) };
  };
  // Laufende Sitzung: dt aus performance.now (monoton). Große Sprünge (Tab schlief) übernimmt resume().
  Core.prototype.tick = function (dt, wall) {
    const s = this.s, d = Math.min(Math.max(dt, 0), 5);
    s.gt += d;
    s.lastWall = wall; s.maxWall = Math.max(s.maxWall, wall);
    if ((this.wxAcc = (this.wxAcc || 0) + d) >= 1) { this.wxGrow(this.wxAcc); this.wxAcc = 0; }
  };
  // Oras (2026-12-08): keičiasi kas 40 min pagal laikrodį (išsaugoti nereikia). Kiekvienas kai kuriems augalams padeda (auga 1,5× greičiau, derlius +1), kitiems trukdo (0,8×).
  // Veikia, kol sode žaidžiama (tick); nesant – augama kaip visada
  const WX = Core.WX = {
    saule: { e: '☀️', ic: 'wx_sun', deg: 24, n: 'Saulėta', fast: ['flower', 'tree'], slow: ['vegetable', 'herb'], tip: 'gėlės ir vaismedžiai auga greičiau ir duoda daugiau, daržovės ir žolelės – lėčiau' },
    lietus: { e: '🌧️', ic: 'wx_rain', deg: 14, n: 'Lietus', fast: ['vegetable', 'herb'], slow: ['flower'], rain: 1, tip: 'lysvės palaistomos pačios, daržovės ir žolelės auga greičiau ir duoda daugiau, gėlės – lėčiau' },
    debesuota: { e: '⛅', ic: 'wx_cloud', deg: 17, n: 'Debesuota', fast: ['berry', 'mushroom'], slow: ['tree'], tip: 'uogos ir grybai auga greičiau ir duoda daugiau, vaismedžiai – lėčiau' },
    vejas: { e: '🌬️', ic: 'wx_wind', deg: 19, n: 'Vėjuota', fast: ['tree', 'grain'], slow: ['berry'], tip: 'vaismedžiai ir grūdai auga greičiau ir duoda daugiau, uogos – lėčiau' }
  }, WXK = Object.keys(WX), WX_MS = 40 * 60000;
  Core.prototype.weather = function (wall) {
    const n = Math.floor((wall || this.s.lastWall || Date.now()) / WX_MS), h = Math.imul(n ^ (n >>> 7), 2654435761) >>> 0;
    return Object.assign({ id: WXK[h % 4], next: (n + 1) * WX_MS }, WX[WXK[h % 4]]);
  };
  Core.prototype.wxMult = function (p, w) { w = w || this.weather(); return w.fast.includes(p.type) ? 1.5 : w.slow.includes(p.type) ? .8 : 1; };
  Core.prototype.wxGrow = function (sec) {
    const w = this.weather();
    for (const key in this.s.beds) {
      const b = this.s.beds[key]; if (!b.plant || this.progress(b) >= 1) continue;
      b.boost += sec * (this.wxMult(this.P[b.plant], w) - 1);
      if (w.rain && this.needsWater(b)) { b.boost += this.remaining(b) * this.waterFrac(); b.water++; } // lietus palaisto (be garso ir skaičiavimo)
    }
  };
  // Pavojai (varnos, audros debesis): nuvijus – atlygis pagal lygį
  Core.prototype.chase = function (kind) {
    const coins = 15 + this.s.level * 3, xp = 5 + this.s.level;
    this.s.coins += coins; this.gainXp(xp); this.count('chase', kind);
    this.emit('chase', { kind, coins, xp });
    return coins;
  };

  // ---------- Hilfen ----------
  Core.prototype.lv = function (id) { return this.s.buildings[id] ? this.s.buildings[id].lv : 0; };
  Core.prototype.need = function (L) { return Math.round(20 * Math.pow(1.25, L - 1)); };
  Core.prototype.cost = function (base, L) { return Math.round(base * Math.pow(1.35, L - 1)); };
  Core.prototype.prod = function (base, L) { return base * Math.pow(1.15, L - 1); };
  Core.prototype.capacity = function () { return 50 + 25 * (Math.max(this.lv('sandelis'), 1) - 1); };
  Core.prototype.stored = function () { let n = 0; for (const i in this.s.inv) if (!i.includes(':')) n += this.s.inv[i]; return n; };
  Core.prototype.space = function () { return this.capacity() - this.stored(); };
  Core.prototype.add = function (item, n) { this.s.inv[item] = (this.s.inv[item] || 0) + n; if (this.s.inv[item] <= 0) delete this.s.inv[item]; };
  Core.prototype.itemInfo = function (id) {
    if (this.P[id]) return { id, name: this.P[id].name, emoji: this.P[id].emoji, value: this.P[id].harvestValue, icon: 'plants/' + id + '/icon', kind: 'harvest' };
    if (this.IT[id]) return { id, name: this.IT[id].name, emoji: this.IT[id].emoji, value: this.IT[id].value, icon: 'production/' + id + '/icon', kind: 'product' };
    return { id, name: id, emoji: '❔', value: 0, icon: '', kind: '?' };
  };
  Core.prototype.zoneAt = function (x, y) {
    const c = (this.map[y] || '')[x];
    if (!c || c === '.') { const i = this.ic(x, y); return i ? i.I.id : null; } // salos langelis – zona yra salos id
    if (c === '~') return 'pond';
    if (c === 'r') return null; // upė – niekieno, visada matoma, ant jos nieko nestatoma
    if (c === '=') return this.zoneAt(x + 1, y); // tiltelis priklauso tako teritorijai
    const n = c >= '1' && c <= '9' ? +c : c.charCodeAt(0) - 96;
    return this.D.zones.zones[n - 1].id;
  };
  Core.prototype.tileKind = function (x, y) {
    const o = this.s && this.s.tiles && this.s.tiles[k(x, y)]; // mamos takai / užsėta žolė (setTile)
    if (o) return o[0] === 'p' ? 'path' : o === 'w' ? 'water' : 'grass'; // w – mamos iškastas vanduo // p, pc, pg, ps, pw – takų rūšys
    return this.baseKind(x, y);
  };
  Core.prototype.linkOpen = function (L) { const z = this.s && this.s.zones; return !!z && !!z[L.a] && !!z[L.b]; };
  Core.prototype.ic = function (x, y) { const i = this.IC[k(x, y)]; return i && i.L && !this.linkOpen(i.L) ? undefined : i; }; // salos langelis; dar nenutiesto tilto tarp salų nėra
  Core.prototype.baseKind = function (x, y) {
    const c = (this.map[y] || '')[x];
    if (!c || c === '.') { const i = this.ic(x, y); return i ? (i.c === 'g' ? 'grass' : 'bridge') : null; } // salos: 'bridge' – nusileidimas ir denis (nieko nekasama ir nestatoma)
    return c === '~' || c === 'r' ? 'water' : c === '=' ? 'path' : 'grass'; // a–i – buvę nupiešti takai: nuo 2026-12-08 sala be takų, visur žolė (takus tiesia mama)
  };
  Core.prototype.isBridge = function (x, y) { const i = this.ic(x, y); return (this.map[y] || '')[x] === '=' || !!i && i.c === 'b'; };
  // salos: kuriai sričiai priklauso langelis (podėliams ir parašams), sala, keliai, tilto galvos
  Core.prototype.area = function (x, y) { const c = (this.map[y] || '')[x], i = this.ic(x, y); return c && c !== '.' ? 'home' : i ? i.I.id : null; };
  Core.prototype.islandOf = function (x, y) { const i = this.ic(x, y); return i ? i.I : null; };
  Core.prototype.isOpen = function (id) { return !!this.s.zones[id]; };
  Core.prototype.roadOpen = function (x, y) { const r = this.ROAD[k(x, y)]; return !!r && r.some(id => !!this.s.zones[id]); };
  Core.prototype.isHead = function (x, y) { return !!this.HEAD[k(x, y)]; };
  Core.prototype.cells = function () { return this.HC.concat(...this.ISL.filter(I => this.s.zones[I.id]).map(I => I.cells)); }; // namai + atvertos salos (su deniu)
  Core.prototype.emit = function (type, data) { this.events.push(Object.assign({ type }, data)); };
  Core.prototype.count = function (t, id, n) {
    const c = this.s.cnt; n = n || 1;
    c[t + ':any'] = (c[t + ':any'] || 0) + n;
    if (id) c[t + ':' + id] = (c[t + ':' + id] || 0) + n;
  };
  Core.prototype.countAt = function (t, zone, n) { if (this.Z[zone] && this.Z[zone].island) this.count(t + '@' + zone, null, n); }; // „dig@sala_x:any“ – tik salose
  Core.prototype.gainXp = function (n) {
    const s = this.s; s.xp += n;
    while (s.xp >= this.need(s.level)) { s.xp -= this.need(s.level); s.level++; this.emit('level', { level: s.level }); }
  };
  Core.prototype.reward = function (r, who) {
    if (!r) return;
    this.s.coins += r.coins || 0; this.s.stars += r.stars || 0;
    if (r.hearts && who) { this.s.pets[who].hearts += r.hearts; this.friendRewards(who); }
    if (r.xp) this.gainXp(r.xp);
  };
  Core.prototype.fail = function (msg) { this.emit('fail', { msg }); return false; };

  // ---------- Lysvės und Pflanzen ----------
  // Lysvės: zonos sąraše (zones.json) – kiek jų galima ir kainos (koordinatės – tik pradinės nemokamų vietos); kur stovi, renkasi žaidėja.
  Core.BED_SELL_LV = 8;
  Core.prototype.bedDef = function (x, y) { const b = this.s.beds[k(x, y)]; return b ? { zone: b.z || this.zoneAt(x, y) } : null; };
  Core.prototype.bedSlots = function (zone) { return this.Z[zone].beds.map(b => ({ cost: b[2], needGh: b[3] || 0 })).sort((a, b) => a.needGh - b.needGh || a.cost - b.cost); };
  Core.prototype.bedCount = function (zone) { let n = 0; for (const key in this.s.beds) if (this.s.beds[key].z === zone) n++; return n; };
  Core.prototype.nextBed = function (zone) { return this.bedSlots(zone)[this.bedCount(zone)] || null; };
  Core.prototype.canPlaceBed = function (zone, x, y, ignoreKey) {
    if (this.zoneAt(x, y) !== zone || !this.s.zones[zone] || this.HEAD[k(x, y)]) return false;
    const kind = this.tileKind(x, y); if (zone === 'pond' ? kind !== 'water' : kind !== 'grass' && kind !== 'path') return false; // tvenkinyje – vandens lelijos ant vandens; kitur ir ant takų
    return !this.occupied(x, y, ignoreKey ? 'bed:' + ignoreKey : undefined);
  };
  Core.prototype.sellBed = function (x, y) {
    const key = k(x, y), b = this.s.beds[key];
    if (!b) return false;
    if (this.s.level < Core.BED_SELL_LV) return this.fail('Lysves parduoti galima nuo ' + Core.BED_SELL_LV + ' lygio');
    const back = Math.floor((b.paid || 0) / 2);
    delete this.s.beds[key]; this.s.coins += back;
    this.emit('bedSold', { x, y, coins: back });
    return true;
  };
  // 2026-12-07 laisvas sodas: mama pati kasa lysves bet kurioje žolėje (pigiai, be ribos), vėl užsėja žole, tiesia ir ardo takus.
  // Tvenkinys (lelijos) ir šiltnamis (priklauso nuo šiltnamio lygio) lieka su senais lysvių sąrašais.
  Core.DIG_COST = 5; Core.FENCE_COST = 8; // tvorelė – už langelį
  Core.SLOT_ZONES = { pond: 1 }; // 2026-12-08: šiltnamio teritorijoje mama kasa ir tiesia takus kaip visur
  Core.prototype.canEdit = function (x, y) { const z = this.zoneAt(x, y); return !!z && !!this.s.zones[z] && !Core.SLOT_ZONES[z] && !this.isBridge(x, y) && !this.HEAD[k(x, y)]; }; // tilto galva – visada laisva
  Core.prototype.dig = function (x, y) {
    if (!this.canEdit(x, y)) return this.fail(Core.SLOT_ZONES[this.zoneAt(x, y)] ? 'Čia lysvės statomos per „Statyti“' : 'Čia kasti negalima');
    const kind = this.tileKind(x, y);
    if (kind === 'path') return this.fail('Čia takas – pirma jį užsėk žole');
    if (kind !== 'grass' || this.occupied(x, y)) return this.fail('Čia kasti negalima');
    const cost = this.digCost ? this.digCost() : Core.DIG_COST; if (this.s.coins < cost) return this.fail('Trūksta monetų');
    const z = this.zoneAt(x, y);
    this.s.coins -= cost; this.s.beds[k(x, y)] = { bought: true, z, paid: cost, dug: 1 };
    this.count('dig'); this.countAt('dig', z); this.emit('bed', { x, y, dug: true });
    return true;
  };
  // Tvorelė aplink iškastą plotą: kaina už kiekvieną dar neaptvertą langelį; nuimti – nemokamai (be grąžinimo)
  Core.prototype.fenceCells = function (x, y) { return this.plot(x, y).filter(([a, b]) => { const B = this.s.beds[k(a, b)]; return B && !B.fence; }); };
  Core.prototype.fencePlot = function (x, y) {
    const L = this.fenceCells(x, y), cost = Core.FENCE_COST * L.length; if (!L.length) return false;
    if (this.s.coins < cost) return this.fail('Trūksta monetų');
    this.s.coins -= cost; for (const [a, b] of L) this.s.beds[k(a, b)].fence = 1;
    this.count('fence', null, L.length); this.emit('fence', { x, y, n: L.length }); return true;
  };
  Core.prototype.unfencePlot = function (x, y) {
    let n = 0; for (const [a, b] of this.plot(x, y)) { const B = this.s.beds[k(a, b)]; if (B && B.fence) { delete B.fence; n++; } }
    if (n) this.emit('fence', { x, y, n: 0 }); return n > 0;
  };
  Core.prototype.grassOver = function (x, y) { // tuščia lysvė arba takas → vėl žolė
    const key = k(x, y), b = this.s.beds[key];
    if (b) {
      if (b.plant) return this.fail('Pirma nuimk derlių');
      if (Core.SLOT_ZONES[b.z]) return this.fail('Šią lysvę galima tik perkelti');
      const back = Math.floor((b.paid || 0) / 2);
      delete this.s.beds[key]; this.s.coins += back;
      this.emit('grass', { x, y, coins: back });
      return true;
    }
    if (!this.canEdit(x, y) || this.tileKind(x, y) !== 'path' && (this.s.tiles || {})[k(x, y)] !== 'w') return false;
    this.setTile(x, y, 'g'); this.emit('grass', { x, y });
    return true;
  };
  Core.PATHS = ['p', 'pc', 'pg', 'ps', 'pw', 'pa', 'w', 'p1', 'pc1', 'pg1', 'ps1', 'pw1', 'pa1']; // w – vanduo (tik pagrindinėje saloje); …1 – siauras takelis (3D)
  Core.prototype.pathOf = function (x, y) { return this.tileKind(x, y) === 'path' ? (this.s.tiles || {})[k(x, y)] || 'p' : null; };
  Core.prototype.layPath = function (x, y, v) {
    v = Core.PATHS.includes(v) ? v : 'p';
    if (!this.canEdit(x, y)) return this.fail('Čia tako tiesti negalima');
    if (v === 'w' && this.area(x, y) !== 'home') return this.fail('Vandenį kasti galima tik pagrindinėje saloje');
    if (v === 'w' && this.occupied(x, y)) return this.fail('Čia užimta');
    const kind = this.tileKind(x, y);
    if (kind === 'water' && v !== 'w' && (this.s.tiles || {})[k(x, y)] === 'w') { this.setTile(x, y, v); this.emit('path', { x, y, w: 1 }); return true; } // vanduo → takas
    if (kind === 'path') { if (this.pathOf(x, y) === v || this.baseKind(x, y) === 'path') return false; this.setTile(x, y, v); this.emit('path', { x, y, w: v === 'w' }); return true; } // kita rūšis – perklojama nemokamai
    if (kind !== 'grass') return this.fail('Čia tako tiesti negalima');
    if (this.s.beds[k(x, y)]) return this.fail('Čia lysvė – pirma ją užsėk žole');
    for (const id in this.s.buildings) { const b = this.s.buildings[id]; if (b.x === x && b.y === y) return this.fail('Čia pastatas'); }
    this.setTile(x, y, v); if (v !== 'w') { this.count('path'); this.countAt('path', this.zoneAt(x, y)); } this.emit('path', { x, y, w: v === 'w' });
    return true;
  };
  Core.prototype.setTile = function (x, y, v) { // v: 'p' takas, 'g' žolė; jei sutampa su piešta sala – įrašas nereikalingas
    const t = this.s.tiles || (this.s.tiles = {}), key = k(x, y); delete t[key];
    if (this.tileKind(x, y) !== (v[0] === 'p' ? 'path' : v === 'w' ? 'water' : 'grass') || v.length > 1) t[key] = v;
  };
  // Vienas plotas: visos gretimos (be įstrižų) lysvės aplink x,y – „sodinti visame plote“
  Core.prototype.plot = function (x, y) {
    const out = [], seen = new Set([k(x, y)]), q = [[x, y]];
    while (q.length) { const [a, b] = q.pop(); out.push([a, b]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = k(a + dx, b + dy); if (!seen.has(n) && this.s.beds[n] && !Core.SLOT_ZONES[this.s.beds[n].z]) { seen.add(n); q.push([a + dx, b + dy]); } } }
    return out;
  };
  Core.prototype.speed = function (zone) {
    let m = 1 + 0.02 * (this.friend('bruno') - 1);
    if (zone === 'greenhouse') m *= this.prod(1, this.lv('siltnamis'));
    m *= 1 + 0.02 * this.lv('kompostine'); // komposto dėžė – visame sode
    return m;
  };
  Core.prototype.progress = function (b) { if (!b.plant) return 0; return Math.min(1, Math.max(0, (this.s.gt - b.t0 + b.boost) / b.dur)); };
  Core.prototype.stage = function (b) {
    const p = this.P[b.plant], n = p.growthStages.length, pr = this.progress(b);
    const st = pr >= 1 ? n - 1 : Math.min(n - 2, Math.floor(pr * (n - 1)));
    return Math.max(st, b.regrow ? n - 2 : 0);
  };
  Core.prototype.remaining = function (b) { return Math.max(0, b.dur - (this.s.gt - b.t0 + b.boost)); };
  // 2026-12-10: salų augalai (agurkas, paprika, baklažanas, kviečiai) – nuo savo lygio ir be salos (mama įstrigo: agurkų reikėjo užsakymams)
  Core.prototype.zOpen = function (p) { return !!this.s.zones[p.zone] || !!(this.Z[p.zone] || {}).island; };
  Core.prototype.canPlant = function (id, zone) {
    const p = this.P[id];
    if (!p) return 'nėra';
    if (!this.allows(p, zone)) return p.zone === 'pond' ? 'tik vandenyje' : 'ne vandenyje';
    if (p.amb && !(this.s.inv['seed:' + id] > 0)) return 'tik iš močiutės baliono'; if (p.mg && !(this.s.inv['seed:' + id] > 0)) return 'tik iš Stebuklų knygos'; // jos veislės – už gintarėlius (draugai.js)
    if (!this.zOpen(p)) return (this.Z[p.zone] || {}).name ? 'atrakink: ' + this.Z[p.zone].name : 'užrakinta'; // augalas atsiranda atrakinus jo teritoriją ar salą
    if (this.s.level < p.unlockLevel) return 'Lv. ' + p.unlockLevel;
    return '';
  };
  // 2026-12-08 mama: sodinti viską visur; vandens augalai – tik vandenyje (tvenkinio lysvėse), kiti – ne vandenyje
  Core.prototype.allows = function (p, zone) { return (p.zone === 'pond') === (zone === 'pond'); };
  // Augalų grupės lysvės kortelėje ir atlase (šia tvarka)
  Core.CATS = [['vaisiai', '🍎 Vaisiai ir uogos'], ['geles', '🌸 Gėlės'], ['darzoves', '🥕 Daržovės'], ['miskas', '🍄 Miško gėrybės'], ['zoleles', '🌿 Žolelės'], ['grudai', '🌾 Grūdai'], ['kita', '🌱 Kiti augalai']];
  const CAT_ID = { berry_blueberry: 'miskas', forest_mushroom: 'miskas', veg_watermelon: 'vaisiai' }, CAT_TYPE = { vegetable: 'darzoves', flower: 'geles', tree: 'vaisiai', berry: 'vaisiai', herb: 'zoleles', mushroom: 'miskas', grain: 'grudai' };
  Core.catOf = p => CAT_ID[p.id] || CAT_TYPE[p.type] || 'kita';
  Core.prototype.buyBed = function (zone, x, y, off) {
    const d = this.Z[zone] && this.nextBed(zone);
    if (!this.Z[zone] || !this.s.zones[zone]) return this.fail('Teritorija dar neatrakinta');
    if (!d) return this.fail('Šioje teritorijoje daugiau lysvių nebetelpa');
    if (d.needGh && this.lv('siltnamis') < d.needGh) return this.fail('Reikia šiltnamio ' + d.needGh + ' lygio');
    if (this.s.coins < d.cost) return this.fail('Trūksta monetų');
    if (!this.canPlaceBed(zone, x, y)) return this.fail('Čia lysvės statyti negalima');
    this.s.coins -= d.cost; this.s.beds[k(x, y)] = { bought: true, z: zone, paid: d.cost }; nudge(this.s.beds[k(x, y)], off);
    this.emit('bed', { x, y });
    return true;
  };
  Core.prototype.plant = function (x, y, id) {
    const key = k(x, y), b = this.s.beds[key], d = this.bedDef(x, y), p = this.P[id];
    if (!b || !d || b.plant) return false;
    const why = this.canPlant(id, d.zone);
    if (why) return this.fail('Negalima: ' + why);
    const seed = 'seed:' + id;
    if (this.s.inv[seed] > 0) this.add(seed, -1);
    else if (this.s.coins >= p.seedCost) this.s.coins -= p.seedCost;
    else return this.fail('Trūksta monetų sėklai');
    Object.assign(b, { plant: id, t0: this.s.gt, dur: p.growthTime / this.speed(d.zone), boost: 0, water: 0, regrow: false, fert: 0 }); this.fxApply(x, y);
    this.count('plant', id); this.countAt('plant', d.zone);
    this.emit('plant', { x, y, id });
    return true;
  };
  Core.prototype.buySeed = function (id, n) {
    const p = this.P[id]; n = n || 1; if (p.amb || p.mg) return false;
    if (this.s.level < p.unlockLevel) return this.fail('Reikia ' + p.unlockLevel + ' lygio');
    if (this.s.coins < p.seedCost * n) return this.fail('Trūksta monetų');
    this.s.coins -= p.seedCost * n; this.add('seed:' + id, n);
    return true;
  };
  Core.prototype.waterFrac = function () { const L = this.lv('vandens_bokstas'); return L ? Math.min(0.5, this.prod(0.15, L)) : 0.1; };
  Core.prototype.water = function (x, y) {
    const b = this.s.beds[k(x, y)];
    if (!b || !b.plant || this.progress(b) >= 1) return false;
    const p = this.P[b.plant];
    if (b.water >= p.water) return this.fail(p.water ? 'Jau palaistyta' : 'Šiam augalui vandens nereikia');
    b.boost += this.remaining(b) * this.waterFrac(); b.water++;
    this.count('water', b.plant);
    this.emit('water', { x, y });
    return true;
  };
  Core.prototype.bedTiles = function (x, y) { const b = this.s.beds[k(x, y)]; return !b ? [] : Core.SLOT_ZONES[b.z] ? [[x, y]] : this.plot(x, y); }; // „visa lysvė“: sujungtas plotas; tvenkinyje ir šiltnamyje – tik ši
  Core.prototype.needsWater = function (b) { return !!b.plant && this.progress(b) < 1 && b.water < this.P[b.plant].water; };
  Core.prototype.waterPlot = function (x, y) { // visas sujungtas plotas vienu kartu; kam vandens nereikia – praleidžiama be pranešimų
    let n = 0;
    for (const [a, q] of this.bedTiles(x, y)) if (this.needsWater(this.s.beds[k(a, q)]) && this.water(a, q)) n++;
    return n;
  };
  // Klaidingai pasodintas augalas iškasamas: lysvė lieka tuščia, sėkla grįžta į sandėlį (sėklos sandėlio vietos neužima), užaugimas prarandamas
  Core.prototype.digUp = function (x, y) {
    const b = this.s.beds[k(x, y)], id = b && b.plant;
    if (!id || this.progress(b) >= 1) return false; // užaugęs – nuimamas derlius, ne iškasamas (kitaip derlius dingtų)
    this.add('seed:' + id, 1); unplant(b);
    this.emit('digUp', { x, y, id });
    return true;
  };
  Core.prototype.digUpPlot = function (x, y) { let n = 0; for (const [a, q] of this.bedTiles(x, y)) if (this.digUp(a, q)) n++; return n; }; // „Iškasti visus“: visi augalai visoje lysvėje
  // Trąšos už monetas: likęs augimo laikas – perpus, kartą per augimą (po derliaus ar pasodinus – vėl galima)
  Core.prototype.fertCost = function (p) { return Math.max(1, Math.ceil(p.seedCost / 2)); };
  Core.prototype.canFert = function (b) { return !!b.plant && !b.fert && this.progress(b) < 1; };
  Core.prototype.fertilize = function (x, y) {
    const b = this.s.beds[k(x, y)];
    if (!b || !b.plant || this.progress(b) >= 1) return false;
    if (b.fert) return this.fail('Jau patręšta');
    const p = this.P[b.plant], cost = this.fertCost(p);
    if (this.s.coins < cost) return this.fail('Trūksta monetų');
    this.s.coins -= cost; b.boost += this.remaining(b) * 0.5; b.fert = 1;
    this.count('fert', p.id); this.emit('fert', { x, y, id: p.id });
    return true;
  };
  Core.prototype.fertPlan = function (x, y) { // ką ir už kiek patręštų „Visą lysvę“
    const T = this.bedTiles(x, y).filter(([a, q]) => this.canFert(this.s.beds[k(a, q)]));
    return { T, cost: T.reduce((n, [a, q]) => n + this.fertCost(this.P[this.s.beds[k(a, q)].plant]), 0) };
  };
  Core.prototype.fertilizePlot = function (x, y) { // viskas arba nieko: pritrūkus monetų nepatręšiamas nė vienas
    const { T, cost } = this.fertPlan(x, y);
    if (T.length && this.s.coins < cost) { this.fail('Trūksta monetų: reikia 🪙 ' + cost); return 0; }
    for (const [a, q] of T) this.fertilize(a, q);
    return T.length;
  };
  Core.prototype.harvest = function (x, y) {
    const b = this.s.beds[k(x, y)];
    if (!b || !b.plant || this.progress(b) < 1) return false;
    const p = this.P[b.plant], n = p.harvestYield + (this.wxMult(p) > 1 ? 1 : 0) + (this.fxNear(x, y, 'yield') ? 1 : 0); // palankus oras / derlingas kaimynas – vienu daugiau
    if (this.space() < n) return this.fail('Sandėlis pilnas! Parduok ką nors turgelyje arba patobulink sandėlį.');
    this.add(p.id, n);
    this.count('harvest', p.id, n); this.countAt('harvest', this.bedDef(x, y).zone, n);
    this.gainXp(p.xp);
    if (p.zone === 'flower_garden' && !p.mg) this.s.col.flower_atlas[p.id] = true;
    const seed = !p.regrowTime && this.rng() < 0.03 * this.lv('sekline'); if (seed) this.add('seed:' + p.id, 1); // sėklų namelis – sėkla dovanai
    this.emit('harvest', { x, y, id: p.id, n, seed });
    if (p.regrowTime) { Object.assign(b, { t0: this.s.gt, dur: p.regrowTime / this.speed(this.bedDef(x, y).zone), boost: 0, water: 0, regrow: true, fert: 0 }); this.fxApply(x, y); }
    else unplant(b);
    return true;
  };
  // 2026-12-09 augalai su funkcija (plants.json fx): veikia 8 gretimas lysves
  Core.FX = { grow: { emoji: '🌿', txt: 'Kaimynės auga 20 % greičiau' }, water: { emoji: '💧', txt: 'Kaimynės palaistomos savaime' }, yield: { emoji: '🧺', txt: 'Kaimynės duoda +1 derliaus' }, honey: { emoji: '🐝', txt: 'Avilys neša +10 % medaus (iki +100 %)' } };
  Core.prototype.near = function (x, y) { const o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const b = (dx || dy) && this.s.beds[k(x + dx, y + dy)]; if (b && b.plant) o.push(b); } return o; };
  Core.prototype.fxNear = function (x, y, f) { return this.near(x, y).some(b => this.P[b.plant] && this.P[b.plant].fx === f); };
  Core.prototype.autoWater = function (b) { const p = this.P[b.plant]; while (b.water < p.water && this.progress(b) < 1) { b.boost += this.remaining(b) * this.waterFrac(); b.water++; } };
  Core.prototype.fxApply = function (x, y) { // ką tik pasodinta (ar vėl auga): gauna kaimynų naudą ir pati padeda kaimynėms
    const b = this.s.beds[k(x, y)], p = this.P[b.plant];
    if (this.fxNear(x, y, 'grow')) b.dur *= .8;
    if (this.fxNear(x, y, 'water')) this.autoWater(b);
    if (p.fx === 'grow') for (const n of this.near(x, y)) if (this.progress(n) < 1) n.boost += this.remaining(n) * .2;
    if (p.fx === 'water') for (const n of this.near(x, y)) this.autoWater(n);
  };
  const unplant = b => { for (const f of ['plant', 't0', 'dur', 'boost', 'water', 'regrow', 'fert']) delete b[f]; };
  Core.prototype.readyBeds = function () {
    const r = [];
    for (const key in this.s.beds) { const b = this.s.beds[key]; if (b.plant && this.progress(b) >= 1) r.push(key.split(',').map(Number)); }
    return r;
  };
  // „Surinkti viską“: alles Fertige mit einem Tipp (Ernte, Honig, Werkstatt). Gibt Anzahl zurück.
  Core.prototype.collectAll = function () {
    let n = 0;
    for (const [x, y] of this.readyBeds()) if (this.harvest(x, y)) n++; else break;
    if (this.collectHoney()) n++;
    if (this.collectCraft()) n++;
    for (const id of this.makers()) if (this.collectStock(id, true)) n++;
    return n;
  };

  // ---------- Gebäude, Produktion ----------
  Core.prototype.upgradeCost = function (id) { const L = this.lv(id); return L >= this.B[id].maxLevel ? 0 : this.cost(this.B[id].baseCost, L + 1); };
  Core.prototype.upgrade = function (id) {
    const b = this.B[id], L = this.lv(id);
    if (L >= b.maxLevel) return this.fail('Jau aukščiausias lygis');
    if (!this.s.zones[b.zone]) return this.fail('Teritorija dar neatrakinta');
    if (this.s.level < b.unlockLevel) return this.fail('Reikia ' + b.unlockLevel + ' lygio');
    const c = this.upgradeCost(id);
    if (this.s.coins < c) return this.fail('Trūksta monetų');
    if (id === 'avilys' && L) this.collectHoney(true);
    if (b.make && L) this.collectStock(id, true);
    this.s.coins -= c; this.s.buildings[id].lv = L + 1;
    if (id === 'avilys' && !L) this.s.hive.t = this.s.gt;
    if (b.make && !L) this.s.made[id] = this.s.gt;
    this.count('upgrade', id);
    this.gainXp(5 + 3 * L);
    this.emit('upgrade', { id, lv: L + 1 });
    return true;
  };
  Core.prototype.honeyRate = function () { const L = this.lv('avilys'); if (!L) return 0; let n = 0; for (const key in this.s.beds) { const b = this.s.beds[key]; if (b.plant && this.P[b.plant] && this.P[b.plant].fx === 'honey') n++; } return this.prod(4, L) * (1 + .1 * Math.min(10, n)); }; // je Stunde; medingi augalai – daugiau
  Core.prototype.honey = function () {
    const r = this.honeyRate(); if (!r) return 0;
    return Math.min(r * (this.s.gt - this.s.hive.t) / 3600, r * this.offlineCap() / 3600);
  };
  Core.prototype.collectHoney = function (silent) {
    const h = Math.floor(this.honey()), n = Math.min(h, this.space());
    if (n <= 0) { if (h > 0 && !silent) this.fail('Sandėlis pilnas!'); return false; }
    this.add('honey', n); this.count('collect', 'honey', n);
    // Rest bleibt im Stock: Startzeit um den entnommenen Anteil vorrücken
    this.s.hive.t = this.s.gt - (this.honey() - n) * 3600 / this.honeyRate();
    this.emit('collect', { id: 'honey', n });
    return true;
  };
  Core.prototype.makeRate = function (id) { const b = this.B[id], L = this.lv(id); return b && b.make && L && this.s.zones[b.zone] ? this.prod(b.make.rate, L) : 0; }; // per valandą
  Core.prototype.stock = function (id) { const r = this.makeRate(id); return r ? Math.max(0, Math.min(r * (this.s.gt - (this.s.made[id] || 0)) / 3600, r * this.offlineCap() / 3600)) : 0; };
  Core.prototype.collectStock = function (id, silent) {
    const h = Math.floor(this.stock(id)), n = Math.min(h, this.space()), it = this.B[id].make.item;
    if (n <= 0) { if (h > 0 && !silent) this.fail('Sandėlis pilnas!'); return false; }
    this.add(it, n); this.count('collect', it, n); this.count('make', id, n); // make:<pastatas> – salų užduotims „surink iš ančių namelio“
    this.s.made[id] = this.s.gt - (this.stock(id) - n) * 3600 / this.makeRate(id);
    this.emit('collect', { id: it, n });
    return true;
  };
  Core.prototype.feedAnimal = function (id, key) { // paglostyti / pašerti ūkio gyvūną: kiekvienas kartą per 3 val. duoda 1 savo produkto
    const s = this.s, b = this.B[id], f = s.fed || (s.fed = {}); if (!b || !b.make || !this.lv(id)) return ''; this.count('farmpet', b.herd && b.herd.kd); // salų užduotis „paglostyk gyvūnus“
    if (this.space() < 1 || s.gt - (f[key] ?? -1e9) < 3 * 3600) return '';
    f[key] = s.gt; this.add(b.make.item, 1); this.count('collect', b.make.item, 1); this.count('make', id, 1); this.emit('farmFeed', { id: b.make.item, n: 1 }); return b.make.item;
  };
  Core.prototype.makers = function () { return this.D.buildings.filter(b => b.make && this.makeRate(b.id)).map(b => b.id); };
  Core.prototype.craftTime = function (r) { const nb = this.REC[r].need, x = nb && !this.B[nb].make ? this.prod(1, this.lv(nb)) : 1; return this.REC[r].time / this.prod(1, Math.max(1, this.lv('dirbtuves'))) / x; }; // verpykla, malūnas – jų lygis greitina savo receptus
  Core.prototype.herdN = function (id, L) { const h = this.B[id].herd; return Math.min(h.n[1], h.n[0] + Math.floor((Math.max(L, 1) - 1) / 3)); }; // gyvūnų skaičius: +1 kas 3 lygius
  Core.prototype.craft = function (rid) {
    const r = this.REC[rid];
    if (!this.lv('dirbtuves')) return this.fail('Pirmiausia pastatyk dirbtuves');
    if (this.s.craft) return this.fail('Dirbtuvės užimtos');
    if (this.s.level < r.unlockLevel) return this.fail('Reikia ' + r.unlockLevel + ' lygio');
    if (r.need && !this.lv(r.need)) return this.fail('Pirmiausia pastatyk: ' + this.B[r.need].name);
    for (const i in r.in) if ((this.s.inv[i] || 0) < r.in[i]) return this.fail('Trūksta: ' + this.itemInfo(i).name);
    for (const i in r.in) this.add(i, -r.in[i]);
    this.s.craft = { r: rid, t0: this.s.gt, dur: this.craftTime(rid) };
    this.emit('craftStart', { id: rid });
    return true;
  };
  Core.prototype.collectCraft = function () {
    const c = this.s.craft;
    if (!c || this.s.gt < c.t0 + c.dur) return false;
    if (this.space() < 1) return this.fail('Sandėlis pilnas!');
    const r = this.REC[c.r];
    this.add(r.out, 1); this.s.craft = null;
    this.count('craft', r.id); this.gainXp(r.xp);
    this.emit('collect', { id: r.out, n: 1 });
    return true;
  };

  // ---------- Handel ----------
  Core.prototype.price = function (id) { return Math.round(this.itemInfo(id).value * (1 + 0.03 * (Math.max(1, this.lv('turgelis')) - 1))); };
  Core.prototype.sell = function (id, n) {
    n = Math.min(n, this.s.inv[id] || 0);
    if (n <= 0 || id.includes(':')) return false;
    this.add(id, -n); this.s.coins += this.price(id) * n;
    this.count('sell', id, n);
    this.emit('sell', { id, n });
    return true;
  };
  Core.prototype.orderSlots = function () { const P = this.s.zones.sala_turgus ? this.lv('prekystalis') : 0; return 2 + Math.floor((Math.max(1, this.lv('turgelis')) - 1) / 3) + (P ? 1 + Math.floor((P - 1) / 4) : 0); }; // prekystalis Šventės saloje – dar užsakymų
  Core.prototype.refreshOrders = function () {
    const s = this.s;
    const pool = this.D.plants.filter(p => !p.amb && !p.mg && this.zOpen(p) && s.level >= p.unlockLevel).map(p => p.id);
    if (this.lv('avilys')) pool.push('honey');
    if (this.lv('dirbtuves')) this.D.recipes.recipes.filter(r => s.level >= r.unlockLevel && (!r.need || this.lv(r.need)) && Object.keys(r.in).every(i => !this.P[i] || !this.canPlant(i, this.P[i].zone))).forEach(r => pool.push(r.out));
    const raw = new Set(['honey']); for (const id of this.makers()) { const it = this.B[id].make.item; raw.add(it); if (!pool.includes(it)) pool.push(it); } // kiaušiniai, pienas – kaip medus, po kelis
    while (s.orders.length < this.orderSlots()) {
      const items = {}, kinds = 1 + (this.rng() < 0.4 ? 1 : 0);
      for (let i = 0; i < kinds; i++) {
        const id = pool[Math.floor(this.rng() * pool.length)];
        items[id] = (items[id] || 0) + (this.IT[id] && !raw.has(id) ? 1 : 3 + Math.floor(this.rng() * 5));
      }
      let v = 0; for (const i in items) v += this.itemInfo(i).value * items[i];
      s.orders.push({ id: s.uid++, items, coins: Math.round(v * 1.6), xp: Math.max(3, Math.round(v / 8)) });
    }
  };
  Core.prototype.fulfill = function (oid) {
    const o = this.s.orders.find(o => o.id === oid);
    if (!o) return false;
    for (const i in o.items) if ((this.s.inv[i] || 0) < o.items[i]) return this.fail('Trūksta: ' + this.itemInfo(i).name);
    let n = 0;
    for (const i in o.items) { this.add(i, -o.items[i]); n += o.items[i]; }
    this.s.coins += o.coins; this.gainXp(o.xp);
    this.count('sell', null, n); this.count('order');
    this.s.orders = this.s.orders.filter(x => x !== o);
    this.refreshOrders();
    this.emit('order', { coins: o.coins });
    return true;
  };

  // ---------- Teritorijos ----------
  Core.prototype.unlockZone = function (id) {
    const z = this.Z[id];
    if (!z || z.island) return false; // salos atsiveria tik per salų grandinę (openIsland)
    if (this.s.zones[id]) return false;
    if (this.s.level < z.unlockLevel) return this.fail('Reikia ' + z.unlockLevel + ' lygio');
    if (this.s.coins < z.cost) return this.fail('Trūksta monetų');
    if (this.s.stars < z.stars) return this.fail('Trūksta sodo žvaigždžių (gausi už užduotis)');
    this.s.coins -= z.cost; this.s.stars -= z.stars; this.s.zones[id] = true;
    if (this.mainDone()) this.reopen(); // paskutinis sodas – anksčiau atvertos salos grįžta su savo turiniu
    for (const b of z.beds) if (b[2] === 0 && !b[3] && this.canPlaceBed(id, b[0], b[1])) this.s.beds[k(b[0], b[1])] = { bought: true, z: id, paid: 0 };
    this.gainXp(10 * z.num);
    this.emit('zone', { id });
    return true;
  };

  // ---------- Dekoracijos und Platzierung ----------
  // 2.0.310 teritorijų papuošimai – vartotojas jų nenori (2026-12-08): s.zdec įraše – išimti tą bloką (iš eilės uid, rinkinio tvarka; mamos pirktos lieka)
  const ZDEC = {"flower_garden": ["flower_pot", "terracotta_pot", "bench", "round_bush", "pots_stack", "watering_can"], "bruno_playground": ["bone", "ball", "bench", "round_bush", "hedge", "ball"], "murze_corner": ["scratching_post", "lantern", "flower_jar", "birdhouse", "garden_gnome"], "orchard": ["harvest_basket", "wheelbarrow", "pumpkin", "vegetable_box", "scarecrow"], "pond": ["snail", "round_bush", "bench", "lantern", "flower_pot"], "greenhouse": ["garden_cloche", "raised_bed", "watering_can", "shovel", "pots_stack"], "enchanted_forest": ["mushroom_patch", "mushroom_big", "lantern", "snail", "birdhouse"], "fairy_garden": ["flower_jar", "mushroom_patch", "garden_gnome", "lantern", "statue"], "sky_garden": ["statue", "fountain", "birdhouse", "flower_jar", "bench"]}; // teritorija -> 2.0.310 rinkinys (tvarka svarbi)
  Core.prototype.undressZones = function () {
    const s = this.s; if (!s.zdec) return; delete s.zdec;
    const ZN = Object.keys(ZDEC), n = d => +String(d.uid).slice(1), drop = new Set(), D = s.decos.slice().sort((a, b) => n(a) - n(b));
    const pos = d => { const z = this.zoneAt(d.x, d.y), L = ZDEC[z]; return L ? [ZN.indexOf(z), L] : null; }; // padėta savo teritorijoje
    for (let i = 0; i < D.length;) {
      const p0 = pos(D[i]); let q = p0 ? p0[1].indexOf(D[i].id) : -1; if (q < 0) { i++; continue; }
      let zi = p0[0], j = i;
      while (j + 1 < D.length && n(D[j + 1]) === n(D[j]) + 1) {
        const p = pos(D[j + 1]); if (!p || p[0] < zi) break;
        const q2 = p[1].indexOf(D[j + 1].id, p[0] === zi ? q + 1 : 0); if (q2 < 0) break;
        zi = p[0]; q = q2; j++;
      }
      if (j - i >= 2) for (let m = i; m <= j; m++) drop.add(D[m]);
      i = j + 1;
    }
    s.decos = s.decos.filter(d => !drop.has(d));
  };
  Core.BSIZE = [.7, 1.4]; // pastato dydžio ribos
  Core.prototype.sizeBuilding = function (id, d) { // d: +1 / -1 – po 10 %
    const st = this.s.buildings[id]; if (!st || !st.lv) return false;
    const v = Math.round(((st.sc || 1) + d * .1) * 10) / 10; if (v < Core.BSIZE[0] - 1e-9 || v > Core.BSIZE[1] + 1e-9) return false;
    if (v === 1) delete st.sc; else st.sc = v; this.emit('bsize', { id, sc: v }); return true;
  };
  Core.prototype.occupied = function (x, y, ignoreUid) {
    const s = this.s;
    if (s.beds[k(x, y)] && ignoreUid !== 'bed:' + k(x, y)) return 'bed';
    for (const id in s.buildings) { const b = s.buildings[id]; if (b.x === x && b.y === y && ignoreUid !== 'b:' + id) return 'building'; }  // auch unbebaute Bauplätze
    for (const d of s.decos) if (d.x === x && d.y === y && d.uid !== ignoreUid) return 'deco';
    return '';
  };
  Core.prototype.canPlace = function (x, y, ignoreUid) {
    const z = this.zoneAt(x, y);
    const kind = this.tileKind(x, y); // bet kur atrakintoje žemėje – ir ant takų (mama nori statyti kur nori)
    return !!z && this.s.zones[z] && (kind === 'grass' || kind === 'path') && !this.occupied(x, y, ignoreUid) && !this.HEAD[k(x, y)];
  };
  Core.prototype.buyDeco = function (id) {
    const d = this.DEC[id]; if (d.style || d.amb) return false; // stilių dekoracijos – už karmą (draugai.js)
    if (this.s.level < d.unlockLevel) return this.fail('Reikia ' + d.unlockLevel + ' lygio');
    if (this.s.coins < d.cost) return this.fail('Trūksta monetų');
    this.s.coins -= d.cost; this.add('deco:' + id, 1);
    return true;
  };
  const turned = r => Math.abs(Math.sin(r * Math.PI / 180)) > .71; // 2D sodas moka tik dvi puses – artimesnė
  const nudge = (o, off) => { if (!off) return; if (Number.isFinite(off.r)) { o.r = (Math.round(off.r) % 360 + 360) % 360; o.flip = turned(o.r); } else if (o.r != null && o.flip !== turned(o.r)) delete o.r; // r – laisvas pasukimas laipsniais (3D); apvertus 2D sode – vėl dvi pusės
    const v = n => Math.max(-.5, Math.min(.5, +n || 0)); o.ox = v(off.ox); o.oy = v(off.oy); }; // laisvas poslinkis langelio viduje (mama derina „milimetru“)
  Core.prototype.placeDeco = function (id, x, y, flip, off) {
    if ((this.s.inv['deco:' + id] || 0) < 1 || !this.canPlace(x, y)) return false;
    this.add('deco:' + id, -1);
    this.s.decos.push({ uid: 'd' + this.s.uid++, id, x, y, flip: !!flip }); nudge(this.s.decos[this.s.decos.length - 1], off);
    this.count('decorate', id); this.countAt('decorate', this.zoneAt(x, y)); this.count('arrange');
    this.emit('decorate', { id, x, y });
    return true;
  };
  Core.prototype.moveObj = function (uid, x, y, flip, off) {
    if (uid.startsWith('bed:')) { // lysvė keliauja su augalu, tik savo teritorijoje
      const key = uid.slice(4), b = this.s.beds[key];
      if (!b || !this.canPlaceBed(b.z, x, y, key)) return false;
      delete this.s.beds[key]; this.s.beds[k(x, y)] = b; nudge(b, off);
      return true;
    }
    if (!this.canPlace(x, y, uid)) return false;
    if (uid.startsWith('b:')) { const b = this.s.buildings[uid.slice(2)]; b.x = x; b.y = y; b.flip = !!flip; nudge(b, off); }
    else { const d = this.s.decos.find(d => d.uid === uid); if (!d) return false; d.x = x; d.y = y; d.flip = !!flip; nudge(d, off); }
    this.count('arrange'); // salų grandinė: „perkelk dekoracijas ar pastatus“ (lysvės nesiskaito)
    return true;
  };
  // Visas sujungtas plotas keliauja kartu su augalais, kaip pastatas – ir į kitą teritoriją (x,y – paimtas langelis, nx,ny – kur jis atsiduria)
  const WHERE = { flower_garden: 'Gėlių sode', bruno_playground: 'Bruno žaidimų sode', murze_corner: 'Murzės paslapčių kampelyje', orchard: 'Vaismedžių sode', pond: 'Tvenkinio sode', greenhouse: 'Didžiajame šiltnamyje', enchanted_forest: 'Stebuklingoje giraitėje', fairy_garden: 'Pasakų sode', sala_siltnamis: 'Šiltnamio saloje', sala_ukis: 'Ūkio saloje', sala_vaismedziai: 'Vaismedžių saloje', sala_turgus: 'Šventės saloje', sky_garden: 'Dangaus sode' }; // vietininkas pranešimui
  Core.prototype.canMovePlot = function (x, y, nx, ny) {
    const s = this.s, b0 = s.beds[k(x, y)];
    if (!b0 || Core.SLOT_ZONES[b0.z]) return 'Šios lysvės taip perkelti negalima';
    const P = this.plot(x, y), own = new Set(P.map(([a, b]) => k(a, b)));
    for (const [a, b] of P) {
      const tx = a + nx - x, ty = b + ny - y, z = this.zoneAt(tx, ty), kind = this.tileKind(tx, ty), bd = s.beds[k(a, b)], p = bd.plant && this.P[bd.plant];
      if (z && !s.zones[z]) return 'Teritorija dar neatrakinta';
      if (!this.canEdit(tx, ty) || kind !== 'grass' && kind !== 'path') return 'Čia lysvės dėti negalima';
      if (this.occupied(tx, ty, own.has(k(tx, ty)) ? 'bed:' + k(tx, ty) : undefined)) return 'Čia užimta – tempk kitur';
      if (p && z !== bd.z && !this.allows(p, z)) return `${p.emoji} ${p.name} auga tik ${WHERE[p.zone] || this.Z[p.zone].name} – pirma ${p.regrowTime ? 'iškask' : 'nuimk derlių arba iškask'}`; // savo teritorijoje – visada (seni išsaugojimai su „svetimu“ augalu); medis po derliaus lieka
    }
    return '';
  };
  Core.prototype.movePlot = function (x, y, nx, ny) {
    const why = this.canMovePlot(x, y, nx, ny); if (why) return this.fail(why);
    const s = this.s, T = this.plot(x, y).map(([a, b]) => [a + nx - x, b + ny - y, k(a, b), s.beds[k(a, b)]]);
    for (const t of T) delete s.beds[t[2]]; // pirma visi seni raktai – plotas gali užeiti ant savęs
    for (const [a, b, , bd] of T) { bd.z = this.zoneAt(a, b); delete bd.ox; delete bd.oy; s.beds[k(a, b)] = bd; }
    for (const [a, b] of T) if (s.treasures.spots.some(t => t.x === a && t.y === b)) this.findTreasure(a, b); // kaip kasant: lysvė ant blizgučio jį iškasa
    this.emit('bedMove', { x: nx, y: ny, n: T.length });
    return true;
  };
  Core.prototype.storeDeco = function (uid) {
    const d = this.s.decos.find(d => d.uid === uid); if (!d) return false;
    this.s.decos = this.s.decos.filter(x => x !== d); this.add('deco:' + d.id, 1);
    return true;
  };

  // ---------- Bruno und Murzė ----------
  Core.prototype.friend = function (who) { const h = this.s.pets[who].hearts, T = this.D.characters.hearts; let L = 1; while (L < T.length && h >= T[L]) L++; return L; };
  Core.prototype.cooldown = function (who, kind) { const c = this.s.pets[who].cd[kind]; return c ? Math.max(0, c - this.s.gt) : 0; };
  Core.prototype.interact = function (who, kind) {
    const I = this.D.characters.interactions[kind], pet = this.s.pets[who];
    if (this.cooldown(who, kind) > 0) return this.fail(this.D.characters.pets[who].name + ' dar ilsisi po ankstesnio karto');
    if (this.s.coins < I.cost) return this.fail('Trūksta monetų');
    this.s.coins -= I.cost;
    const before = this.friend(who);
    pet.hearts += I.hearts + Math.floor(this.lv(who === 'bruno' ? 'bruno_namelis' : 'murzes_namelis') / 3);
    pet.cd[kind] = this.s.gt + I.cooldown;
    this.count(kind, who);
    let found = null;
    if (who === 'bruno' && kind === 'play' && this.friend('bruno') >= 4 && this.rng() < 0.5) {  // Bruno randa sėklų
      const ok = this.D.plants.filter(p => !p.amb && !p.mg && this.zOpen(p) && this.s.level >= p.unlockLevel);
      found = ok[Math.floor(this.rng() * ok.length)].id; this.add('seed:' + found, 1);
    }
    this.friendRewards(who);
    this.emit('pet', { who, kind, levelUp: this.friend(who) > before, seed: found });
    return true;
  };
  Core.prototype.friendRewards = function (who) {
    const pet = this.s.pets[who], L = this.friend(who);
    const gifts = { bruno: { 3: 'ball', 5: 'bone' }, murze: { 3: 'scratching_post', 5: 'flower_pot' } }[who];
    while (pet.rew < L) { pet.rew++; if (gifts[pet.rew]) { this.add('deco:' + gifts[pet.rew], 1); this.emit('gift', { who, id: gifts[pet.rew] }); } }
  };

  // ---------- Tagesaufgaben, Murzės Schätze ----------
  Core.dayKey = function (wall) { const d = new Date(wall); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  Core.weekKey = function (wall) { return 'w' + Math.floor((wall / 86400000 + 3) / 7); };
  Core.prototype.daily = function (wall) {
    const s = this.s, day = Core.dayKey(wall), Q = this.D.quests;
    if (s.q.day !== day) {
      s.q.day = day; s.q.dclaimed = {};
      const pool = Q.dailyPool.filter(d => (!d.needBuilding || this.lv(d.needBuilding)) && s.level >= (d.minLevel || 0) && (!d.goal.id || !this.P[d.goal.id] || !this.canPlant(d.goal.id, this.P[d.goal.id].zone)));
      let h = 0; for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      const a = h % pool.length, b = (a + 1 + (h >>> 8) % Math.max(1, pool.length - 1)) % pool.length; s.q.daily = Q.dailyFixed.map(d => d.id).concat(pool[a].id, pool.length > 1 ? pool[b].id : []); // 2026-12-09: dvi atsitiktinės
      for (const id of s.q.daily) this.questBase(this.quest(id));
      this.spawnTreasures(day);
      this.refreshOrders();
    }
    const wk = Core.weekKey(wall);
    if (s.q.week !== wk) { s.q.week = wk; s.q.wclaimed = {}; for (const w of Q.weekly) this.questBase(w); }
  };
  Core.prototype.walkable = function (x, y, pass) { // pass – tik praeiti (pets.walkTo): atvertos salos kelias ir tiltas – ir per daiktą, lysvę ar už pastato, kitaip Bruno ir Murzė liktų saloje; stovėti ten – ne
    const z = this.zoneAt(x, y), t = this.tileKind(x, y);
    if (!z || !this.s.zones[z] && !this.roadOpen(x, y) || t === 'water') return false; // atvertos salos kelias – praeinamas ir užrakintoje zonoje
    if (this.HEAD[k(x, y)] || pass && (this.roadOpen(x, y) || this.isBridge(x, y))) return true; // tilto galva visada praeinama (ir su sena lysve)
    if (this.occupied(x, y)) return false; // ne per lysves, pastatus ir dekoracijas
    // ir ne už pastatų (aukštas paveikslėlis uždengia langelius už jo)
    for (const id in this.s.buildings) { const b = this.s.buildings[id]; if (this.lv(id) && (x === b.x - 1 || x === b.x) && (y === b.y - 1 || y === b.y)) return false; }
    return !(this.solid && this.solid(x, y)); // 3D: ir tikras pastato, medžio ar daikto plotis (3d/walk3d.js solidStep)
  };
  Core.prototype.clearWay = function (x0, y0, x1, y1) { // ar tiesia linija nueisi nekliudęs daikto; iš daikto vidaus – galima išeiti
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 5); let out = false;
    for (let i = 0; i <= n; i++) { const ok = this.walkable(Math.floor(x0 + (x1 - x0) * i / (n || 1)), Math.floor(y0 + (y1 - y0) * i / (n || 1))); if (ok) out = true; else if (out) return false; }
    return out;
  };
  Core.prototype.spawnTreasures = function (day) {
    const s = this.s, keep = s.treasures.spots.filter(t => t.q), free = []; // užduočių lobiai (butelis) lieka
    for (const [x, y] of this.cells()) if (this.s.zones[this.zoneAt(x, y)] && this.walkable(x, y) && !this.occupied(x, y) && this.tileKind(x, y) !== 'bridge' && !keep.some(t => t.x === x && t.y === y)) free.push([x, y]);
    const n = 2 + Math.floor((this.friend('murze') - 1) / 3), notFound = this.TREAS.filter(t => !s.col.murze_treasures[t.id]);
    s.treasures = { day, spots: keep };
    for (let i = 0; i < n && free.length; i++) {
      const [x, y] = free.splice(Math.floor(this.rng() * free.length), 1)[0];
      const src = notFound.length ? notFound : this.TREAS;
      s.treasures.spots.push({ x, y, item: src[Math.floor(this.rng() * src.length)].id });
    }
  };
  Core.prototype.findTreasure = function (x, y) {
    const s = this.s, i = s.treasures.spots.findIndex(t => t.x === x && t.y === y);
    if (i < 0) return false;
    const t = s.treasures.spots.splice(i, 1)[0], dup = !t.q && !!s.col.murze_treasures[t.item];
    if (!t.q) s.col.murze_treasures[t.item] = true; // užduoties daiktas (q) – ne Murzės kolekcijai
    if (dup) s.coins += 15;
    this.count('find', t.item); this.gainXp(5);
    this.emit('find', t.q ? { item: t.item, quest: true, x, y } : { item: t.item, dup, x, y });
    return true;
  };

  // ---------- Aufgaben ----------
  Core.prototype.story = function () { return this.D.quests.story[this.s.q.si] || null; };
  Core.prototype.quest = function (id) {
    const Q = this.D.quests;
    return Q.story.concat(Q.dailyFixed, Q.dailyPool, Q.weekly).find(q => q.id === id);
  };
  const STATE_GOALS = { build: 1, upgrade: 1, unlockZone: 1, level: 1, visit: 1 };
  Core.prototype.questBase = function (q) { if (q && !STATE_GOALS[q.goal.t]) this.s.q.base[q.id] = this.s.cnt[q.goal.t + ':' + (q.goal.id || 'any')] || 0; };
  Core.prototype.questProgress = function (q) {
    const g = q.goal, s = this.s;
    if (g.t === 'build') return [this.lv(g.id) >= 1 ? 1 : 0, 1];
    if (g.t === 'upgrade') return [Math.min(this.lv(g.id), g.n), g.n];
    if (g.t === 'unlockZone') return [s.zones[g.id] ? 1 : 0, 1];
    if (g.t === 'level') return [Math.min(s.level, g.n), g.n];
    if (g.t === 'visit') return [s.isl.v[g.id] ? 1 : 0, 1];
    const have = (s.cnt[g.t + ':' + (g.id || 'any')] || 0) - (s.q.base[q.id] || 0);
    return [Math.min(have, g.n), g.n];
  };
  Core.prototype.questOpen = function () {
    const s = this.s, r = [], st = this.story(), is = this.islandStep();
    if (st && !STATE_GOALS[st.goal.t] && s.q.base[st.id] == null) this.questBase(st); // nauja istorijos dalis po visų atliktų: skaičiuojama nuo dabar
    if (st) r.push({ q: st, kind: 'story' });
    if (is) r.push({ q: is, kind: 'island' });
    for (const id of s.q.daily) r.push({ q: this.quest(id), kind: 'daily', claimed: !!s.q.dclaimed[id] });
    for (const w of this.D.quests.weekly) r.push({ q: w, kind: 'weekly', claimed: !!s.q.wclaimed[w.id] });
    return r.map(e => Object.assign(e, { p: this.questProgress(e.q) }));
  };
  Core.prototype.questsDone = function () { return this.questOpen().filter(e => !e.claimed && e.p[0] >= e.p[1]); };
  Core.prototype.claim = function (id) {
    const e = this.questOpen().find(e => e.q.id === id);
    if (!e || e.claimed || e.p[0] < e.p[1]) return false;
    if (e.kind === 'story') { this.s.q.si++; this.questBase(this.story()); }
    else if (e.kind === 'island') this.s.isl.done[id] = 1;
    else if (e.kind === 'daily') this.s.q.dclaimed[id] = true;
    else this.s.q.wclaimed[id] = true;
    this.reward(e.q.reward, e.q.who);
    this.emit('claim', { id, reward: e.q.reward });
    if (e.kind === 'island') { if (e.q.opens) this.openIsland(e.q.opens); if (e.q.finale) this.emit('finale', {}); this.islandStep(); }
    return true;
  };

  // ---------- Salų grandinė (2026-12-07) ----------
  // Pirmas neatliktas žingsnis (nuo islandsStart lygio). Pirmą kartą pamačius – bazė skaitikliams; „find“ žingsniui – lobis prie upelio.
  Core.prototype.islandStep = function () {
    const s = this.s, Q = this.D.quests;
    if (!Q.islands || s.level < Q.islandsStart.level || !this.mainDone()) return null;
    const st = Q.islands.find(q => !s.isl.done[q.id]); if (!st) return null;
    if (s.isl.b !== st.id) { s.isl.b = st.id; if (s.q.base[st.id] == null) this.questBase(st); } // jau pradėto žingsnio bazė lieka: įterpus naujų žingsnių prieš jį, pažanga nedingsta
    const g = st.goal;
    if (g.t === 'find' && this.qItem(g.id) && this.questProgress(st)[0] < g.n && !s.treasures.spots.some(t => t.q && t.item === g.id)) {
      const ok = ([x, y]) => this.walkable(x, y) && !this.occupied(x, y) && !s.treasures.spots.some(t => t.x === x && t.y === y);
      let p = (st.spot || []).find(ok);
      if (!p && st.spot) { let bd = 1e9; const [sx, sy] = st.spot[0]; for (const q of this.cells()) if (this.s.zones[this.zoneAt(...q)] && ok(q)) { const d = Math.hypot(q[0] - sx, q[1] - sy); if (d < bd) { bd = d; p = q; } } } // visur užstatyta – artimiausias laisvas
      if (p) s.treasures.spots.unshift({ x: p[0], y: p[1], item: g.id, q: 1 });
    }
    return st;
  };
  Core.prototype.mainDone = function () { return this.D.zones.zones.every(z => this.s.zones[z.id]); }; // salų grandinė – tik atrakinus visas pagrindinės salos teritorijas (vartotojas 2026-12-08); jau atvertos salos lieka
  Core.prototype.nextIsland = function () { if (!this.islandStep()) return null; const st = this.D.quests.islands.find(q => q.opens && !this.s.zones[q.opens]); return st ? st.opens : null; };
  Core.prototype.stash = function (id) { // salos turinys – į s.isl.st[id]; pastatas saloje – į savo vietą
    const s = this.s, on = (x, y) => { const L = this.islandOf(x, y); return !!L && L.id === id; }, st = { beds: {}, tiles: {}, decos: [] };
    for (const n of ['beds', 'tiles']) for (const key in s[n]) if (on(...key.split(',').map(Number))) { st[n][key] = s[n][key]; delete s[n][key]; }
    st.decos = s.decos.filter(d => on(d.x, d.y)); s.decos = s.decos.filter(d => !on(d.x, d.y));
    for (const b in s.buildings) { const o = s.buildings[b]; if (on(o.x, o.y) && this.B[b]) { const T = this.B[b].tile, p = !this.occupied(...T) ? T : this.nearest(...T, (x, y) => this.canPlace(x, y)); if (p) [o.x, o.y] = p; } }
    const old = (s.isl.st || {})[id]; if (old) { Object.assign(st.beds, old.beds); Object.assign(st.tiles, old.tiles); st.decos.push(...old.decos); }
    (s.isl.st = s.isl.st || {})[id] = st; delete s.zones[id];
  };
  Core.prototype.reopen = function () { for (const st of this.D.quests.islands || []) if (st.opens && this.s.isl.done[st.id] && !this.s.zones[st.opens]) { this.s.zones[st.opens] = true; this.unstash(st.opens); } }; // atliktas žingsnis su „opens“ – sala atverta (ir kai programėlė užsidarė)
  Core.prototype.unstash = function (id) {
    const s = this.s, st = s.isl.st && s.isl.st[id]; if (!st) return;
    for (const n of ['beds', 'tiles']) for (const key in st[n]) if (!s[n][key]) s[n][key] = st[n][key];
    for (const d of st.decos) if (!this.occupied(d.x, d.y)) s.decos.push(d); else this.add('deco:' + d.id, 1);
    delete s.isl.st[id]; if (!Object.keys(s.isl.st).length) delete s.isl.st;
    this.freeB();
  };
  Core.prototype.freeB = function () { // pastatas, ant kurio vietos lysvė (salos turinys grįžo) – į artimiausią laisvą savo teritorijos langelį
    const s = this.s;
    for (const id in s.buildings) {
      const o = s.buildings[id], b = this.B[id]; if (!b || !s.zones[b.zone] || !s.beds[k(o.x, o.y)]) continue;
      let best = null, bd = 1e9; for (const [x, y] of this.cells()) if (this.zoneAt(x, y) === b.zone && this.canPlace(x, y)) { const d = Math.hypot(x - o.x, y - o.y); if (d < bd) { bd = d; best = [x, y]; } }
      if (best) [o.x, o.y] = best;
    }
  };
  // 2026-12-09 salų perkėlimas: [sena kilmė x, y, poslinkis dx, dy]; salos 12×12, senos vietos nepersidengia nei tarpusavyje, nei su namais
  const LAY7 = { sala_ukis: [-2, -18, 12, -7], sala_siltnamis: [-18, -3, -7, 10], sala_vaismedziai: [16, -18, 24, 24], sala_turgus: [-18, 14, 32, 26] }; // tiltai 14 langelių (mama: „didesni atstumai, nauji tiltai“)
  const LAY8 = { sala_trakai: [-23, -28, -1, 2], sala_rusne: [-40, -29, -4, 3], sala_islandija: [-42, -12, -2, 2], sala_manhatanas: [27, -28, 0, 2], sala_santorinis: [43, -28, 0, 2], sala_kreta: [43, -12, 0, 1], sala_havajai: [44, 39, -1, 0], sala_balis: [41, 56, 2, 0], sala_okinava: [23, 57, -1, -1], sala_venecija: [-43, 9, -1, 0], sala_burano: [-41, 27, -3, 4], sala_mijadzima: [-22, 37, -1, 1], sala_stiliu: [-27, -8, 2, 0], sala_zvaigzdziu: [-6, -28, 0, 3] };
  const LAY9 = { sala_siltnamis: [-25, 7, 7, 0], sala_ukis: [10, -25, 0, 7], sala_vaismedziai: [40, 6, -7, 0], sala_turgus: [14, 40, 0, -7], sala_draugu: [40, 20, -7, 0], sala_zveju: [-3, 40, 0, -7], sala_stiliu: [-25, -8, 5, 0], sala_zvaigzdziu: [-6, -25, 0, 5], sala_trakai: [-24, -26, 0, 3], sala_rusne: [-44, -26, 4, 3], sala_islandija: [-44, -10, 4, 3], sala_manhatanas: [27, -26, -20, -12], sala_santorinis: [43, -26, -52, -12], sala_kreta: [43, -11, -67, -27], sala_havajai: [43, 39, -5, 1], sala_balis: [43, 56, 11, -16], sala_okinava: [22, 56, 32, -32], sala_venecija: [-44, 9, 65, 46], sala_burano: [-44, 31, 82, 24], sala_mijadzima: [-23, 38, 77, 17] };
  const LAY10 = { sala_siltnamis: [-18, 7, 3, 0], sala_ukis: [10, -18, 0, 3], sala_vaismedziai: [33, 6, -3, 0], sala_turgus: [14, 33, 0, -3], sala_draugu: [33, 20, -3, 0], sala_zveju: [-3, 33, 0, -3], sala_stiliu: [-20, -8, 3, 0], sala_zvaigzdziu: [-6, -20, 0, 3], sala_trakai: [-24, -23, 2, 2], sala_rusne: [-40, -23, 4, 2], sala_islandija: [-40, -7, 4, 0], sala_manhatanas: [7, -38, -1, 3], sala_santorinis: [-9, -38, 1, 3], sala_kreta: [-24, -38, 2, 3], sala_havajai: [38, 40, -2, 0], sala_balis: [54, 40, -4, 0], sala_okinava: [54, 24, -4, 2], sala_venecija: [21, 55, 1, -1], sala_burano: [38, 55, -2, -1], sala_mijadzima: [54, 55, -4, -1] };
  Core.prototype.moveIslands = function (M) {
    const s = this.s, mv = (x, y) => { for (const id in M) { const [ox, oy, dx, dy] = M[id], I = this.Z[id]; if (x >= ox && x < ox + I.w && y >= oy && y < oy + I.h) return [x + dx, y + dy]; } return null; }; // vienu ėjimu – naujos vietos persidengia su senomis
    const keys = o => { const n = {}; for (const key in o) { const p = mv(...key.split(',').map(Number)); n[p ? k(p[0], p[1]) : key] = o[key]; } return n; };
    const pts = a => { for (const o of a || []) { const p = mv(o.x, o.y); if (p) [o.x, o.y] = p; } };
    s.beds = keys(s.beds); s.tiles = keys(s.tiles); pts(s.decos); pts(Object.values(s.buildings)); pts(s.treasures.spots);
    for (const id in (s.isl.st || {})) { const st = s.isl.st[id]; st.beds = keys(st.beds); st.tiles = keys(st.tiles); pts(st.decos); }
    const q = s.nb; if (q) { pts(q.sup); for (const n of ['pr', 'ah']) if (q[n] && q[n].q) q[n].q = q[n].q.map(t => { const p = mv(...t.split(',').map(Number)); return p ? k(...p) : t; }); } // kaimynų staigmenos ir pokštai – kartu su sala
  };
  Core.prototype.clearHeads = function () { const s = this.s; // tik po paskutinio perkėlimo: tarpinėse vietose tiltų galvos dar ne ten
    for (const H of [...this.ISL, ...this.LINKS].flatMap(I => [I.head, I.land])) { const hk = k(...H), b = s.beds[hk]; if (!b) continue; // naujoje tilto galvoje stovėjusi namų lysvė – į artimiausią laisvą savo vietą
      const p = this.nearest(...H, (x, y) => this.canPlaceBed(b.z, x, y)); if (p) { delete s.beds[hk]; s.beds[k(p[0], p[1])] = b; } }
    for (const id in s.buildings) { const o = s.buildings[id]; if (this.HEAD[k(o.x, o.y)] && this.B[id]) { const p = this.nearest(o.x, o.y, (x, y) => this.canPlace(x, y)); if (p) [o.x, o.y] = p; } }
    for (const d of s.decos.slice()) if (this.HEAD[k(d.x, d.y)]) { s.decos = s.decos.filter(o => o !== d); s.inv['deco:' + d.id] = (s.inv['deco:' + d.id] || 0) + 1; } // ant galvos – į sandėlį
  };
  Core.prototype.openIsland = function (id) {
    this.s.zones[id] = true; this.unstash(id); this.emit('island', { id });
    const [hx, hy] = this.Z[id].head, hk = k(hx, hy), b = this.s.beds[hk]; // sena lysvė ant tilto galvos – su augalu į artimiausią laisvą savo teritorijos langelį (nėra vietos – lieka, galva vis tiek praeinama)
    const p = b && this.nearest(hx, hy, (x, y) => this.canPlaceBed(b.z, x, y) && !this.s.treasures.spots.some(t => t.x === x && t.y === y));
    if (p) { delete this.s.beds[hk]; this.s.beds[k(p[0], p[1])] = b; this.emit('bedMove', { x: p[0], y: p[1], n: 1 }); }
  };
  Core.prototype.nearest = function (x0, y0, ok) { // artimiausias namų langelis ne ant salų kelio, kuriam tinka ok (lygūs – eilės tvarka, kaip mig6)
    let best = null, bd = 1e9;
    for (const [x, y] of this.HC) if (!this.ROAD[k(x, y)] && ok(x, y)) { const d = Math.hypot(x - x0, y - y0); if (d < bd) { bd = d; best = [x, y]; } }
    return best;
  };
  // paleidžiant: lygio langas, kurio dar nematė (perkrauta per salos atvėrimą), arba – jau nuo islandsStart lygio žaidžiantiems – salų pristatymas, kol jo nematė (ui nustato s.lvSeen ir s.isl.i, kai langas uždaromas)
  Core.prototype.startPopups = function () {
    const s = this.s;
    if (s.lvSeen < s.level) this.emit('level', { level: s.level });
    else if (!s.isl.i && this.islandStep()) this.emit('islandIntro', {});
  };
  Core.prototype.visit = function (id) { // pirmas apsilankymas atvertoje saloje (įvykis tik kartą)
    const I = this.Z[id], v = this.s.isl.v;
    if (!I || !I.island || !this.s.zones[id] || v[id]) return false;
    v[id] = 1; this.emit('visit', { id });
    return true;
  };
  Core.prototype.qItem = function (id) { return (this.D.quests.qitems || []).find(i => i.id === id) || null; };

  // ---------- Sammlungen ----------
  Core.prototype.collections = function () {
    return this.D.quests.collections.map(c => {
      const items = c.items || this.D.plants.filter(p => p.zone === c.zone && !p.mg).map(p => ({ id: p.id, name: p.name, emoji: p.emoji, icon: 'plants/' + p.id + '/icon' }));
      const got = this.s.col[c.id] || {};
      return { c, items: items.map(i => Object.assign({ got: !!got[i.id] }, i)), done: items.every(i => got[i.id]), claimed: !!this.s.col.claimed[c.id] };
    });
  };
  Core.prototype.claimCollection = function (id) {
    const e = this.collections().find(e => e.c.id === id);
    if (!e || !e.done || e.claimed) return false;
    this.s.col.claimed[id] = true; this.reward(e.c.reward);
    this.emit('claim', { id, reward: e.c.reward });
    return true;
  };

  // Retumo lygiai – visiems augalams, pastatams ir dekoracijoms (laukas „rarity“): daugiau žvaigždučių – retesnis
  Core.RARE = { common: { n: 'Paprastas', p: 'Paprasti', s: 1 }, uncommon: { n: 'Gražus', p: 'Gražūs', s: 2 }, rare: { n: 'Retas', p: 'Reti', s: 3 }, epic: { n: 'Ypatingas', p: 'Ypatingi', s: 4 }, legendary: { n: 'Pasakiškas', p: 'Pasakiški', s: 5 }, diamond: { n: 'Deimantinis', p: 'Deimantiniai', s: 6 } };
  Core.SAVE_VERSION = SAVE_VERSION;
  if (typeof module !== 'undefined') module.exports = Core; else root.SodasCore = Core;
})(this);
