// Salų išvaizdos: kiekvieną salą galima perdažyti į vieną iš 20 išvaizdų (modeliai – tools/isvaizdos3d.py ir stiliai3d.py, vaizdas – 3d/isvaizdos3d.js). Išvaizda išmokstama už monetas ir dulkes, sala dažoma teptukais – po truputį.
// Kas kartą nudažyta – lieka: perjungti tarp tos salos išvaizdų galima nemokamai. Kiekviena išvaizda duoda premiją, o viena tema ar didelis mišinys ją sustiprina.
(function () {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, Core = node ? require('./stebuklai.js') : window.SodasCore, P = Core.prototype;
  const TIER = Core.SKT = [null, { n: 'Paprasta', lv: 5, coins: 500, dust: 3, br: 1 }, { n: 'Reta', lv: 8, coins: 1500, dust: 8, br: 1 }, { n: 'Epinė', lv: 12, coins: 4000, dust: 20, br: 2 }, { n: 'Legendinė', lv: 16, coins: 9000, dust: 40, br: 2 }, { n: 'Stebuklinga', lv: 20, coins: 18000, dust: 80, br: 3 }];
  // [pavadinimas, jaustukas, pakopa, premija, kiek už salą, papildoma sąlyga {good – gerumo lygis, isl – atvertos salos, myth – užauginti stebuklai, harv – nuskinta iš viso}, aprašas]
  const SK = Core.SKINS = Object.fromEntries(Object.entries({
    pavasaris: ['Tulpių pavasaris', '🌷', 1, 'speed', .01, {}, 'Žydintys medeliai, tulpės ir vėjo malūnas.'],
    gintaras: ['Gintaro krantas', '⛵', 1, 'amber', 1, { isl: 1 }, 'Kopos, pušys, gintaro akmenys ir kuršių laivelis.'],
    ruduo: ['Rudens derlius', '🎃', 1, 'crop', .02, { harv: 150 }, 'Auksiniai klevai, moliūgai ir derliaus vežimas.'],
    r50: ['50-ųjų sala', '🎷', 1, 'cap', 5, { good: 2 }, 'Palmės, šachmatiniai takai ir pastelinės uolos.'],
    ziema: ['Žiemos pasaka', '⛄', 2, 'off', 1, { isl: 2 }, 'Apsnigtos eglės, varvekliai, besmegeniai ir ledo pilis.'],
    dzungles: ['Džiunglių šventykla', '🗿', 2, 'make', .03, { isl: 3 }, 'Bananai, vijokliai, samanoti akmenys ir auksinė kaukė.'],
    oaze: ['Dykumos oazė', '🐪', 2, 'water', .05, { harv: 400 }, 'Datulės, žydintys kaktusai ir rūmai prie tvenkinėlio.'],
    r90: ['90-ųjų sala', '📼', 2, 'seed', .015, { good: 3 }, 'Ryškūs raštai, kasetės ir diskotekos spalvos.'],
    saldu: ['Saldainių sala', '🍭', 2, 'price', .01, { good: 4 }, 'Ledinukai, glajus ir braškinio pieno upelis.'],
    rifas: ['Jūros rifas', '🐚', 3, 'star', .004, { isl: 5 }, 'Koralai, jūros žolės, burbulai ir didelis perlas.'],
    grybai: ['Grybų pasaka', '🍄', 3, 'dust', .1, { myth: 1 }, 'Milžiniški grybai, švytintys varpeliai ir grybo namelis.'],
    siulai: ['Siūlų sala', '🧶', 3, 'craft', .03, { isl: 6 }, 'Siūlų kamuoliai, virbalai ir sagų gėlės – Murzės svajonė.'],
    cyber: ['Kibernetinė sala', '🤖', 3, 'craft', .03, { good: 5 }, 'Neoniniai kraštai ir hologramos.'],
    jap: ['Japoniška sala', '🌸', 3, 'speed', .015, { good: 6 }, 'Sakuros, bambukai ir akmeniniai žibintai.'],
    knygos: ['Knygų sala', '📚', 4, 'xp', .03, { harv: 1500 }, 'Medžiai iš knygų, pieštukų tvorelė ir pasakų pilis.'],
    muzika: ['Muzikos sala', '🎹', 4, 'karma', .03, { isl: 9 }, 'Klavišai, natų medžiai, būgnai ir rojalis.'],
    karnavalas: ['Karnavalo sala', '🎪', 4, 'price', .015, { isl: 10 }, 'Balionai, girliandos ir cirko palapinė.'],
    space: ['Kosmoso sala', '🚀', 4, 'dust', .15, { good: 7 }, 'Mėnulio žolė, planetos ir žvaigždžių vanduo.'],
    kristalai: ['Krištolų sala', '💎', 5, 'double', .015, { myth: 5 }, 'Švytintys krištolai vietoj medžių ir uolų.'],
    debesys: ['Debesų karalystė', '🌈', 5, 'fert', .05, { myth: 8 }, 'Debesėlių medžiai, vaivorykštės takai ir žvaigždės.']
  }).map(([id, [name, e, t, k, v, need, txt]]) => [id, { id, name, e, t, k, v, need, txt }]));
  const MAXN = Core.SKMAX = 3, st = c => c.s.sk || (c.s.sk = { own: {}, on: {}, done: {}, br: 0, day: '', ord: 0, toy: {} });
  P.skIsles = function () { return ['home', ...this.ISL.filter(I => this.s.zones[I.id]).map(I => I.id)]; };
  P.skName = function (isl) { return isl === 'home' ? 'Namų sala' : this.Z[isl].name; };
  P.brush = function () { return this.s.sk ? this.s.sk.br : 0; };
  P.addBrush = function (n, why) { st(this).br += n; this.emit('brush', { n, why }); };
  P.skinAt = function (isl) { const s = this.s.sk; return !this.nbId && s && s.on[isl] || ''; };
  P.skinLook = function (isl) { const id = this.skinAt(isl); return id ? { id, l: 3, sk: 1 } : this.look('isl'); }; // salos išvaizda nugali bendrą sodo stilių
  P.skinOwn = function (id) { return !!(this.s.sk && this.s.sk.own[id]); };
  P.skinDone = function (isl, id) { const d = this.s.sk && this.s.sk.done[isl]; return !!(d && d[id]); };
  P.skinCost = (id, isl) => TIER[SK[id].t].br * (isl === 'home' ? 2 : 1); // namų sala didelė
  P.skinNeed = function (id) { // ko dar trūksta, kad būtų galima išmokti (be kainos)
    const S = SK[id], n = S.need, T = TIER[S.t], isl = this.skIsles().length - 1, h = this.s.cnt['harvest:any'] || 0, m = this.mgList().filter(p => this.mgGot(p.id)).length;
    return this.s.level < T.lv ? `Reikia ${T.lv} sodo lygio` : n.good && this.goodLevel() < n.good ? `Reikia ${n.good} gerumo lygio (dabar ${this.goodLevel()})` : n.isl > isl ? `Atverk salų: ${n.isl} (dabar ${isl})` : n.harv > h ? `Nuskink iš viso ${n.harv} (dabar ${h})` : n.myth > m ? `Užaugink stebuklingų augalų: ${n.myth} (dabar ${m})` : '';
  };
  P.skinWhy = function (id) { const S = SK[id]; if (!S) return 'nėra'; if (this.skinOwn(id)) return 'Jau moki'; const T = TIER[S.t]; return this.skinNeed(id) || (this.s.coins < T.coins ? `Trūksta monetų: ${T.coins - this.s.coins}` : this.dust() < T.dust ? `Trūksta ${T.dust - this.dust()} dulkių` : ''); };
  P.learnSkin = function (id) { const w = this.skinWhy(id); if (w) return this.fail(w); const T = TIER[SK[id].t]; this.s.coins -= T.coins; if (T.dust) this.s.mg.dust -= T.dust; st(this).own[id] = 1; this.count('skin', id); this.emit('skinnew', { id }); return true; };
  P.paintWhy = function (isl, id) { return !SK[id] || !this.skIsles().includes(isl) ? 'nėra' : !this.skinOwn(id) ? 'Pirma išmok šią išvaizdą' : this.skinDone(isl, id) || this.brush() >= this.skinCost(id, isl) ? '' : `Trūksta teptukų: ${this.skinCost(id, isl) - this.brush()}`; };
  const put = (c, isl, id) => { const s = st(c); if (!(s.done[isl] || (s.done[isl] = {}))[id]) { s.br -= c.skinCost(id, isl); s.done[isl][id] = 1; c.count('paint', id); } s.on[isl] = id; };
  P.paintSkin = function (isl, id) { // '' – grąžinti įprastą
    if (!id) { if (!this.skinAt(isl)) return false; delete st(this).on[isl]; this.emit('skin', { isl: [isl], id: '' }); return true; }
    const w = this.paintWhy(isl, id); if (w) return this.fail(w); if (this.skinAt(isl) === id) return false; put(this, isl, id); this.emit('skin', { isl: [isl], id }); return true;
  };
  P.themeAll = function (id) { const L = this.skIsles().filter(i => this.skinAt(i) !== id && !this.paintWhy(i, id) && (put(this, i, id), true)); if (!L.length) return this.fail('Trūksta teptukų – sala dažoma po truputį'); this.emit('skin', { isl: L, id, all: 1 }); return L.length; };
  P.mixAll = function () { // kiekvienai salai – vis kita išvaizda: pirmiausia jau nudažytos, tada už teptukus
    const own = Object.keys(SK).filter(id => this.skinOwn(id)), use = {}, L = []; if (own.length < 2) return this.fail('Išmok bent dvi išvaizdas');
    for (const i of this.skIsles()) { const q = own.filter(id => !this.paintWhy(i, id)).sort((a, b) => (use[a] || 0) - (use[b] || 0) || this.skinDone(i, b) - this.skinDone(i, a) || this.skinCost(a, i) - this.skinCost(b, i))[0]; if (!q) continue; use[q] = (use[q] || 0) + 1; if (this.skinAt(i) !== q) { put(this, i, q); L.push(i); } }
    if (!L.length) return this.fail('Trūksta teptukų – sala dažoma po truputį'); this.emit('skin', { isl: L, id: 'mix', all: 1 }); return L.length;
  };
  P.skinSet = function () { // derinys: viena tema visose salose (bent 3) arba bent 4 skirtingos – visos išvaizdų premijos pusantro karto didesnės
    const L = this.skIsles().map(i => this.skinAt(i)), k = new Set(L.filter(Boolean)); return L.length > 2 && k.size === 1 && L.every(Boolean) ? 'theme' : k.size > 3 ? 'multi' : '';
  };
  P.skinTheme = function () { return this.skinSet() === 'theme' ? this.skinAt('home') : ''; };
  P.skinPerks = function () { const n = {}, o = {}, m = this.skinSet() ? 1.5 : 1; for (const i of this.skIsles()) { const id = this.skinAt(i); if (id) n[id] = Math.min(MAXN, (n[id] || 0) + 1); } for (const id in n) o[SK[id].k] = (o[SK[id].k] || 0) + SK[id].v * n[id] * m; return o; };
  const perk = P.perk; P.perk = function (q) { const a = perk.call(this, q); if (this.nbId || !this.s.sk) return a; const v = this.skinPerks()[q] || 0; return a + (q === 'cap' || q === 'off' || q === 'amber' ? Math.round(v) : v); };
  // Teptukai: kasdien, už lygį, kas ketvirtą užsakymą ir už dienos žaidimą su kamuoliu ir medžiais
  P.skDay = function (wall) { if (this.s.level < 5 || this.nbId) return; const s = st(this), d = Core.dayKey(wall); if (s.day === d) return; const first = !s.day; s.day = d; s.toy = {}; this.addBrush(first ? 2 : 1, first ? 'first' : 'day'); };
  { const o = P.nbTick; P.nbTick = function (wall) { const r = o.call(this, wall); if (!(this.s.nb && this.s.nb.fake)) this.skDay(wall); return r; }; }
  { const o = P.gainXp; P.gainXp = function (n) { const a = this.s.level, r = o.call(this, n); if (this.s.level > a && this.s.level >= 5 && !this.nbId) this.addBrush(2 * (this.s.level - a), 'level'); return r; }; }
  { const o = P.fulfill; P.fulfill = function (id) { const r = o.call(this, id); if (r && this.s.level >= 5) { const s = st(this); if (++s.ord % 4 === 0) this.addBrush(1, 'order'); } return r; }; }
  P.toyPlay = function (k) { // k: ball – paspirtas kamuolys, tree – papurtytas medis; po tris abiejų per dieną – teptukas
    if (this.nbId || this.s.level < 5) return null; const t = st(this).toy; if (t.won) return null; t[k] = Math.min(3, (t[k] || 0) + 1); if ((t.ball || 0) > 2 && (t.tree || 0) > 2) { t.won = 1; this.addBrush(1, 'toy'); } this.emit('toy', { k }); return t;
  };
  if (node) { module.exports = Core; return; }

  // ---------- Langas ----------
  const A = window.SodasAssets, U = window.SodasUI.prototype, K = window.SodasUI.kit, esc = K.esc, btn = K.btn, play = n => window.SodasAudio && window.SodasAudio.play(n), pic = id => `<img src="${A.url('skins/' + id)}" alt="" loading="lazy">`;
  // 2D vaizdas: temos spalva ant žemės ir ženklas salos gale (3D modeliai – 3d/isvaizdos3d.js)
  const C2 = { pavasaris: '#a8e878', gintaras: '#f0d48a', ruduo: '#e08a3a', ziema: '#eef7ff', dzungles: '#3f9a44', oaze: '#f6cf8a', rifas: '#8fe6d4', grybai: '#8fd06a', siulai: '#ffc4d4', knygos: '#f0d8a4', muzika: '#9aded0', karnavalas: '#ffe070', kristalai: '#c0a8f4', debesys: '#e8eaff', r50: '#a8e8c4', r90: '#8ff07a', saldu: '#ffc8e0', cyber: '#7fe0e4', jap: '#c8dc84', space: '#c0acf8' }, iso = window.SodasWorld.iso;
  window.SodasWorld.prototype.skins2 = function (ctx, off) {
    const c = this.c, G = this.sk2 || (this.sk2 = {}); if (!c.s.sk || c.nbId || this.visit) return;
    for (const i of c.skIsles()) { const id = c.skinAt(i); if (!id) continue; let g = G[i]; if (!g) { // langelių kontūras – vieną kartą
      const L = (i === 'home' ? c.HC : c.Z[i].cells).filter(([x, y]) => !/water|bridge/.test(c.tileKind(x, y) || '')), p = new Path2D(); let t = L[0], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of L) { const P = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => iso(q[0] + a, q[1] + b)); P.forEach((v, n) => { p[n ? 'lineTo' : 'moveTo'](v.x, v.y); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }); p.closePath(); if (q[0] + q[1] < t[0] + t[1]) t = q; } g = G[i] = { p, t: iso(t[0] + .5, t[1] + .5), b: [x0, y0, x1 - x0, y1 - y0] }; }
      if (off(g.b[0], g.b[1] - 90, g.b[2], g.b[3] + 90)) continue; ctx.save(); ctx.globalAlpha = .5; ctx.fillStyle = C2[id]; ctx.fill(g.p); ctx.restore(); const im = A.img('skins/' + id); if (im) ctx.drawImage(im, g.t.x - 62, g.t.y - 92, 124, 124); }
  };
  const WHY = { first: 'Dovana pradžiai', day: 'Dienos dovana', level: 'Už naują lygį', order: 'Už užsakymus', toy: 'Už žaidimą sode' };
  U.nb_isvaizdos = function () {
    const c = this.c; if (c.s.level < 5) return '<p class="note">Salas perdažyti galėsi nuo 5 sodo lygio 🖌️</p>';
    const L = c.skIsles(), I = this.skI = L.includes(this.skI) ? this.skI : L[0], all = Object.values(SK), own = all.filter(S => c.skinOwn(S.id)).length, set = c.skinSet(), pk = Object.entries(c.skinPerks()), t = c.s.sk && c.s.sk.toy || {}, now = c.skinAt(I);
    return `<div class="mgh"><div><b>🖌️ ${c.brush()}</b><span>teptukų</span></div><div><b>${own}/${all.length}</b><span>išvaizdų</span></div><div><b>${L.filter(i => c.skinAt(i)).length}/${L.length}</b><span>salų nudažyta</span></div></div>`
      + `<details class="mgd"><summary>Kaip gauti teptukų ir kaip tai veikia?</summary><p>🖌️ Teptukų gauni kasdien, už naują lygį ir kas ketvirtą užsakymą.</p>${!this.g.world.skinWave ? '' : `<p>⚽ Šiandien: paspirk kamuolį ${t.ball || 0}/3, papurtyk medį ${t.tree || 0}/3${t.won ? ' ✔' : ' – gausi teptuką'}.</p>`}<p>🏝️ Kas nudažyta – lieka visam laikui, keisti gali kada nori ir nemokamai. Viena išvaizda premiją duoda ne daugiau kaip iš ${MAXN} salų.</p><p>✨ Visos salos viena tema arba bent 4 skirtingos – premijos pusantro karto didesnės.</p>${this.g.world.skinWave ? '' : '<p>👀 Visus medžius, uolas ir efektus matysi 3D sode.</p>'}</details>`
      + (pk.length ? `<div class="skp">${set ? `<b>${set === 'theme' ? '🎨 Viena tema' : '🌍 Margas pasaulis'} – premijos ×1,5</b>` : ''}${pk.map(([k, v]) => `<span>✔ ${c.perkText(k, v)}</span>`).join('')}</div>` : '')
      + `<h3>1. Pasirink salą</h3><div class="ski">${L.map(i => { const id = c.skinAt(i); return `<button class="${i === I ? 'on' : ''}" data-act="skisl" data-id="${i}">${id ? pic(id) : '<i>🌱</i>'}<b>${esc(c.skName(i))}</b></button>`; }).join('')}</div>`
      + `<h3>2. Pasirink išvaizdą</h3><p class="note">${esc(c.skName(I))}: ${now ? esc(SK[now].name) : 'įprasta išvaizda'}</p><p class="skb">${now ? btn('skput', '🌱 Grąžinti įprastą', { id: '' }, 'small alt') : ''}${own > 1 ? btn('skmix', '🌍 Sumaišyti visas', {}, 'small alt') : ''}</p>`
      + TIER.map((T, n) => !T ? '' : `<h3 class="mgt t${n}">${T.n}</h3><div class="mgs">` + all.filter(S => S.t === n).map(S => {
        const has = c.skinOwn(S.id), on = now === S.id, w = has ? c.paintWhy(I, S.id) : c.skinWhy(S.id), far = !has && c.skinNeed(S.id), done = c.skinDone(I, S.id);
        return `<div class="mgc skc t${n}${far ? ' far' : ''}${on ? ' on' : ''}"><div class="mgi">${pic(S.id)}</div><b>${S.e} ${esc(S.name)}</b><em>${c.perkText(S.k, S.v)}</em><small>${esc(S.txt)}</small>`
          + (on ? '<span class="mgon">✔ Uždėta</span>' : has ? btn('skput', done ? 'Uždėti' : `🖌️ ${c.skinCost(S.id, I)} Nudažyti`, { id: S.id }, 'small', !!w) : far ? '' : btn('sklearn', `🪙 ${T.coins} · ✨ ${T.dust}`, { id: S.id }, 'small', !!w)) + (w ? `<small class="mgw">${far ? '🔒 ' : ''}${w}</small>` : '') + (has && L.length > 2 && c.skinTheme() !== S.id ? btn('skall', 'Visoms saloms', { id: S.id }, 'small alt') : '') + '</div>';
      }).join('') + '</div>').join('');
  };
  const vk = U.v_kaimynai; U.v_kaimynai = function (o, tab) { const r = vk.call(this, o, tab === 'isvaizdos' ? '' : tab), i = r.tabs.findIndex(q => q[0] === 'stiliai'); r.tabs = [...r.tabs.slice(0, i), ['isvaizdos', '🏝️ Salos'], ...r.tabs.slice(i)]; return tab === 'isvaizdos' ? { title: 'Salų išvaizdos', tabs: r.tabs, html: this.nb_isvaizdos() } : r; };
  const vm = U.v_zemelapis; U.v_zemelapis = function (o) { const r = vm.call(this, o); if (this.c.s.level >= 5) r.html = `<div class="row"><div class="ico">${pic(this.c.skinAt('home') || 'pavasaris')}</div><div class="txt"><b>Salų išvaizdos</b><small>20 temų: perdažyk salas po vieną</small></div>${btn('skopen', `🖌️ ${this.c.brush()}`, {}, 'small')}</div>` + r.html; return r; };
  const act = U.act; U.act = function (a, d, el) {
    const c = this.c, g = this.g; switch (a) {
      case 'skopen': if (d.id) this.skI = d.id; return this.open('kaimynai', { tab: 'isvaizdos' });
      case 'skisl': this.skI = d.id; return this.render();
      case 'skput': c.paintSkin(this.skI, d.id); return;
      case 'skmix': c.mixAll(); return;
      case 'skall': c.themeAll(d.id); return;
      case 'sklearn': { const S = SK[d.id], T = TIER[S.t]; return this.modal(`<h2>${S.e} ${esc(S.name)}</h2><img class="hero sq" src="${A.url('skins/' + S.id)}" alt=""><p>${esc(S.txt)}</p><div class="lines"><div>${c.perkText(S.k, S.v)}</div><div>🪙 ${T.coins} · ✨ ${T.dust}</div></div>`, [['Dar pagalvosiu', 'alt', null], ['Išmokti', '', () => { if (!c.learnSkin(d.id)) return; g.save(); if (this.cur) this.render(); }]]); }
    } return act.call(this, a, d, el);
  };
  const ev = U.event; U.event = function (e) {
    const c = this.c, w = this.g.world; switch (e.type) {
      case 'brush': this.saveSoon = 1; this.toast(`+${e.n} 🖌️ ${WHY[e.why] || ''}`); break;
      case 'skinnew': play('fanfare'); this.toast(`${SK[e.id].e} ${SK[e.id].name}: dabar gali dažyti salas!`, 4500); this.saveSoon = 1; break;
      case 'skin': play(e.id ? 'fanfare' : 'place'); this.g.save(); if (e.all) this.toast(`🏝️ Perdažyta salų: ${e.isl.length}`); if (w.skinWave) { this.close(); w.skinWave(e.isl, e.id); } else { w.dirty = true; if (this.cur) this.render(); } break;
      case 'toy': { const t = c.s.sk.toy; this.saveSoon = 1; if (!t.won) this.toast(e.k === 'ball' ? `⚽ ${t.ball}/3` : `🌳 ${t.tree}/3`, 1200); break; }
    } return ev.call(this, e);
  };
})();
