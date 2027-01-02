// Ekonomika: šeši pastatai su savo funkcijomis (kur leisti letenėles), lysvių kaina pagal jų skaičių ir Švieselės patarimas, kam taupyti. Modeliai – tools/ekonomika3d.py.
(function () {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, Core = node ? require('./paslaptis.js') : window.SodasCore, P = Core.prototype;
  const NEW = Core.ECO_B = ['fontanas', 'nykstukai', 'kalykla', 'muziejus', 'uostas', 'burtu_bokstas'], BLESS = Core.BLESS = { yield: ['🧺', 'Gausos palaima', 'kiekviena lysvė duoda vienu daugiau'], price: ['🪙', 'Prekybos palaima', 'viskas parduodama 25 % brangiau'], grow: ['🌿', 'Augimo palaima', 'visiems augalams liko ketvirčiu trumpiau'], dust: ['✨', 'Dulkių lietus', 'pribiro stebuklų dulkių'] };
  const eco = c => c.s.eco || (c.s.eco = { don: 0, bl: null, mz: {}, day: '', f: 0, k: 0, d: 0, ship: null }), beds = c => Object.keys(c.s.beds).filter(k => !c.flyAt || !c.flyAt(...k.split(',').map(Number))).length; // skrydžių salų lysvės nebrangina
  const today = (c, wall) => { const g = eco(c), d = Core.dayKey(wall); if (g.day !== d) Object.assign(g, { day: d, f: 0, k: 0, d: 0 }); return g; };
  const pay = (c, n) => c.s.coins < n ? c.fail(`Trūksta monetų: ${Math.ceil(n - c.s.coins)}`) : (c.s.coins -= n, true), need = (c, id) => c.lv(id) > 0 || c.fail('Pirmiausia pastatyk: ' + c.B[id].name);

  // ---------- Lysvės: pirmos keturiasdešimt – po 5, kiekviena kita – viena letenėle brangesnė ----------
  P.digCost = function () { return Core.DIG_COST + Math.max(0, beds(this) - 40); };

  { const o = P.load; P.load = function (d, wall) { // senas įrašas: naujas pastatas gal patektų ant mamos lysvės ar dekoracijos – tada greta
    if (typeof d === 'string') d = JSON.parse(d); const had = Object.assign({}, d && d.buildings), r = o.call(this, d, wall), s = this.s; for (const id of NEW) { const b = s.buildings[id]; if (had[id] || !b) continue; const free = (x, y) => { b.x = b.y = -999; return this.canPlace(x, y) && !this.HEAD[x + ',' + y]; }, t = this.B[id].tile; if (free(...t)) { b.x = t[0]; b.y = t[1]; continue; } const C = this.HC.concat(Object.values(this.Z).flatMap(z => z.cells || [])).filter(([x, y]) => this.zoneAt(x, y) === this.B[id].zone && free(x, y)).sort((a, q) => Math.hypot(a[0] - t[0], a[1] - t[1]) - Math.hypot(q[0] - t[0], q[1] - t[1]))[0] || t; b.x = C[0]; b.y = C[1]; } return r;
  }; }

  // ---------- Norų fontanas: atsitiktinė palaima visam sodui; kaina pagal sodo dydį, tą pačią dieną brangsta ----------
  P.bless = function (k) { const b = this.s.eco && this.s.eco.bl; return !!b && b.k === k && this.s.gt < b.t; };
  P.fountMax = function () { return 3 + Math.floor(this.lv('fontanas') / 5); };
  P.fountCost = function (wall) { return (50 + beds(this) * Math.min(10, 2 + this.s.level)) * (1 + today(this, wall).f); };
  P.fountain = function (wall) {
    const g = today(this, wall), L = this.lv('fontanas'); if (!need(this, 'fontanas')) return null; if (g.f >= this.fountMax()) return this.fail('Fontanas ilsisi iki rytojaus') || null; if (!pay(this, this.fountCost(wall))) return null;
    g.f++; const K = Object.keys(BLESS), k = K[Math.floor(this.rng() * K.length)], min = 30 + 5 * L, r = { k, min: k === 'yield' || k === 'price' ? min : 0 };
    if (r.min) g.bl = { k, t: this.s.gt + min * 60 }; else if (k === 'dust') r.n = this.addDust(2 + Math.ceil(L / 2)); else for (const q in this.s.beds) { const b = this.s.beds[q]; if (b.plant && this.progress(b) < 1) b.boost += this.remaining(b) * .25; }
    this.count('fountain'); this.emit('bless', r); return r;
  };

  // ---------- Nykštukų namelis: lysvė atsimena paskutinį nuimtą augalą (b.last), nykštukai parą sodina jį – iškart arba vos tik užtenka letenėlių ----------
  P.gnomes = function () { return this.lv('nykstukai') > 0 && this.s.gt < eco(this).don; };
  P.gnomeCost = function () { return 60 + 3 * beds(this); };
  P.hireGnomes = function () { if (!need(this, 'nykstukai')) return false; if (this.gnomes()) return this.fail('Nykštukai jau dirba'); if (!pay(this, this.gnomeCost())) return false; eco(this).don = this.s.gt + 86400; this.count('gnome'); return true; };
  { const o = P.harvest; P.harvest = function (x, y) {
    const b = this.s.beds[x + ',' + y], id = b && b.plant, r = o.call(this, x, y); if (!r || !id) return r; const p = this.P[id];
    if (!p.mg && this.bless('yield') && this.space() > 0) this.add(id, 1);
    if (!b.plant) { b.last = id; if (this.gnomes()) { if (!p.mg && !p.amb && this.rng() < .03 * this.lv('nykstukai')) this.add('seed:' + id, 1); this.gnomeSow(x, y); } } return r;
  }; }
  { const o = P.digUp; P.digUp = function (x, y) { const r = o.call(this, x, y); if (r) delete this.s.beds[x + ',' + y].last; return r; }; } // iškasė pati – nori tuščios
  P.gnomeWhy = function (x, y) { const b = this.s.beds[x + ',' + y], p = this.P[b.last]; return !p ? 'nežino' : this.canPlant(p.id, this.bedDef(x, y).zone) || (this.s.inv['seed:' + p.id] > 0 || this.s.coins >= p.seedCost ? '' : 'letenėlės'); };
  P.gnomeSow = function (x, y) { return !this.gnomeWhy(x, y) && this.plant(x, y, this.s.beds[x + ',' + y].last) && (this.emit('gnome', { x, y }), true); };
  P.gnomeWait = function () { const o = { all: 0, no: 0, need: 0 }; for (const q in this.s.beds) { const b = this.s.beds[q]; if (b.plant) continue; const [x, y] = q.split(',').map(Number); if (!this.bedDef(x, y) || !this.s.zones[this.bedDef(x, y).zone]) continue; const w = this.gnomeWhy(x, y); o.all++; if (w === 'nežino') o.no++; if (w === 'letenėlės') o.need += this.P[b.last].seedCost; } return o; };
  P.gnomeWork = function () { // kas sekundę: pasodina iki šešių lysvių, kurios liko tuščios
    if (!this.gnomes()) return 0; let n = 0, poor = 0; for (const q in this.s.beds) { const b = this.s.beds[q]; if (b.plant || !b.last) continue; const [x, y] = q.split(',').map(Number), d = this.bedDef(x, y); if (!d || !this.s.zones[d.zone]) continue; if (this.gnomeWhy(x, y) === 'letenėlės') poor++; else if (this.gnomeSow(x, y) && ++n >= 6) break; }
    if (poor && !this.gnPoor) this.fail('Nykštukams trūksta letenėlių sėkloms'); this.gnPoor = poor > 0; return n;
  };
  { const o = P.tick; P.tick = function (dt, wall) { const r = o.call(this, dt, wall); if ((this.gnT = (this.gnT || 0) + dt) >= 1) { this.gnT = 0; this.gnomeWork(); } return r; }; }

  // ---------- B&M kalykla: letenėlės → kreditai, pigiau nei Mamos namų keitykloje (10 000), bet ribotai ----------
  P.mintCost = function () { return 9600 - 300 * Math.max(1, this.lv('kalykla')); };
  P.mintMax = function () { const L = this.lv('kalykla'); return L >= 10 ? 3 : L >= 5 ? 2 : 1; };
  P.mint = function (wall) { const g = today(this, wall), n = this.mintCost(); if (!need(this, 'kalykla')) return false; if (g.k >= this.mintMax()) return this.fail('Šiandien jau nukalta. Ateik rytoj'); if (this.s.coins < n) return pay(this, n); if (!this.addCredits(1)) return this.fail('Kredito įrašyti nepavyko'); this.s.coins -= n; g.k++; this.count('mint'); return true; };

  // ---------- Sodo muziejus: eksponatas – 5 vnt. derliaus ir letenėlės; kas keturi – +1 % pardavimo kainai visam laikui ----------
  P.musCost = function (id) { return 100 + 25 * this.P[id].harvestValue; };
  P.musN = function () { return Object.keys(eco(this).mz).length; };
  P.musBonus = function () { return Math.floor(this.musN() / 4) / 100; };
  P.exhibit = function (id) { const g = eco(this), p = this.P[id]; if (!need(this, 'muziejus') || !p || p.mg || p.amb || g.mz[id]) return false; if (this.musN() >= 10 * this.lv('muziejus')) return this.fail('Salės pilnos – patobulink muziejų'); if ((this.s.inv[id] || 0) < 5) return this.fail('Reikia 5 vnt.: ' + p.name); if (!pay(this, this.musCost(id))) return false; this.add(id, -5); g.mz[id] = 1; this.gainXp(10); this.count('exhibit', id); return true; };
  { const o = P.price; P.price = function (id) { return Math.round(o.call(this, id) * (1 + (this.s.eco ? this.musBonus() : 0)) * (this.bless('price') ? 1.25 : 1)); }; }

  // ---------- Prekybos uostas: kasdien laivas prašo trijų krovinių; moka ne letenėlėmis ----------
  P.ship = function (wall) {
    const g = eco(this), d = Core.dayKey(wall), L = this.lv('uostas'); if (!L) return null; if (g.ship && g.ship.d === d) return g.ship;
    const Q = this.D.plants.filter(p => !p.mg && !p.amb && p.growthTime <= 10800 && this.zOpen(p) && p.unlockLevel <= this.s.level), C = []; while (C.length < 3 && Q.length) { const p = Q.splice(Math.floor(this.rng() * Q.length), 1)[0]; C.push({ id: p.id, n: Math.min(40, 8 + 2 * L + Math.floor(this.s.level / 2)), ok: 0 }); }
    return g.ship = { d, C, cr: this.rng() < .15 ? 1 : 0 };
  };
  P.load3 = function (i, wall) { // pakrauti vieną krovinį
    const S = this.ship(wall), o = S && S.C[i], L = this.lv('uostas'); if (!o || o.ok) return null; if ((this.s.inv[o.id] || 0) < o.n) return this.fail(`Trūksta: ${this.P[o.id].name}`) || null;
    this.add(o.id, -o.n); o.ok = 1; this.count('cargo'); const r = { dust: this.addDust(2 + Math.ceil(L / 3)), all: S.C.every(q => q.ok) }; if (r.all) { r.amb = 5 + L; this.addAmb(r.amb, 'uostas'); this.s.stars++; if (S.cr) { r.cr = 1; this.addCredits(1); } this.count('ship'); } return r;
  };

  // ---------- Burtų bokštas: letenėlės → stebuklų dulkės ----------
  P.dustMax = function () { return 1 + Math.ceil(this.lv('burtu_bokstas') / 2); };
  P.dustCost = function (wall) { return 500 + 150 * today(this, wall).d; };
  P.conjure = function (wall) { const g = today(this, wall); if (!need(this, 'burtu_bokstas')) return false; if (g.d >= this.dustMax()) return this.fail('Burtai išseko iki rytojaus'); if (!pay(this, this.dustCost(wall))) return false; g.d++; this.addDust(1); this.count('conjure'); return true; };

  const EFF = {
    fontanas: l => `palaima ${30 + 5 * l} min., ${3 + Math.floor(l / 5)} kartai per dieną`, nykstukai: l => `${3 * l} % sėklų nykštukai randa patys`, kalykla: l => `kreditas 🪙 ${9600 - 300 * Math.max(1, l)}, per dieną ${l >= 10 ? 3 : l >= 5 ? 2 : 1}`,
    muziejus: l => `vietos ${10 * l} eksponatams`, uostas: l => `už krovinį ✨ ${2 + Math.ceil(l / 3)}, už visą laivą 🟠 ${5 + l}`, burtu_bokstas: l => `iki ✨ ${1 + Math.ceil(l / 2)} per dieną`
  };
  { const o = P.nbEffect; P.nbEffect = function (id) { return EFF[id] || (o && o.call(this, id)); }; }

  // ---------- Švieselė: kam išleisti santaupas; o likus visai be nieko – parama ----------
  P.spendTip = function () {
    const s = this.s, m = s.coins; if (m < 600) return null; const ok = b => s.zones[b.zone] && s.level >= b.unlockLevel && this.lv(b.id) < b.maxLevel && this.upgradeCost(b.id) <= m * (this.lv(b.id) ? .4 : .8), B = this.D.buildings.filter(ok), c = (a, b) => this.upgradeCost(a.id) - this.upgradeCost(b.id);
    const b = B.filter(b => !this.lv(b.id)).sort((a, b) => NEW.includes(b.id) - NEW.includes(a.id) || c(a, b))[0] || (m >= 3000 && B.sort(c)[0]); return b || null;
  };
  P.broke = function () { const s = this.s; return s.coins < 5 && !this.stored() && !Object.values(s.beds).some(b => b.plant) && !Object.keys(s.inv).some(i => i.startsWith('seed:') && s.inv[i] > 0); };
  P.aid = function () { if (!this.broke()) return false; this.s.coins += 60; return true; };
  { const o = P.advice; P.advice = function (wall) {
    const L = o.call(this, wall), b = this.spendTip(), s = this.s, A = (e, t, b, a, d) => ({ e, t, b, a, d: d || {} }); if (b) { const i = A(b.emoji, this.lv(b.id) ? `Turi nemažai letenėlių. ${b.name} gali tapti dar geresnis!` : `Gali pastatyti: ${b.name}. ${b.desc}`, this.lv(b.id) ? 'Tobulinti' : 'Statyti', 'pg-eik', { to: 'pastatas', bid: b.id }); L.splice(Math.min(1, L.length), L[0] && L[0].a === 'pg-juok' ? 1 : 0, i); }
    if (this.lv('uostas')) { const S = this.ship(wall); if (S.C.some(q => !q.ok && (s.inv[q.id] || 0) >= q.n)) L.splice(1, 0, A('⛵', 'Turi krovinį, kurio laukia laivas!', 'Į uostą', 'pg-eik', { to: 'pastatas', bid: 'uostas' })); }
    if (this.broke()) L.unshift(A('🎁', 'Baigėsi letenėlės? Nieko tokio, aš padėsiu!', 'Ačiū!', 'ek-parama')); return L;
  }; }
  if (node) { module.exports = Core; return; }

  // ---------- Langai ----------
  const A = window.SodasAssets, U = window.SodasUI.prototype, { esc, btn } = window.SodasUI.kit, play = n => window.SodasAudio && window.SodasAudio.play(n), now = () => Date.now(), num = n => n.toLocaleString('lt-LT');
  const row = (ico, t, s, b, cls) => `<div class="row ${cls || ''}"><div class="ico">${ico}</div><div class="txt"><b>${t}</b><small>${s}</small></div>${b || ''}</div>`, emo = e => `<span class="emo">${e}</span>`, pic = id => `<img src="${A.url(`plants/${id}/icon`)}" alt="">`, left = s => s >= 3600 ? Math.ceil(s / 3600) + ' val.' : Math.ceil(s / 60) + ' min.';
  const WIN = {
    fontanas(c) { const g = today(c, now()), b = g.bl && c.s.gt < g.bl.t && BLESS[g.bl.k], n = c.fountCost(now()), full = g.f >= c.fountMax(); return (b ? row(emo(b[0]), b[1], `${b[2]} – dar ${left(g.bl.t - c.s.gt)}`, '', 'pxw') : '') + row(emo('⛲'), 'Mesk letenėles į fontaną', full ? 'Fontanas ilsisi. Rytoj vėl!' : `Gausi vieną iš keturių palaimų. Šiandien dar: ${c.fountMax() - g.f}`, full ? '' : btn('ek-font', `🪙 ${num(n)}`, {}, 'small', c.s.coins < n)) + Object.values(BLESS).map(b => row(emo(b[0]), b[1], b[2])).join(''); },
    nykstukai(c) {
      const on = c.gnomes(), n = c.gnomeCost(), w = c.gnomeWait(); return row(emo('🧑‍🌾'), on ? 'Nykštukai dirba!' : 'Pasamdyk nykštukus parai', on ? `Dar ${left(eco(c).don - c.s.gt)} Nuskynus derlių, jie iškart pasodina tą patį` : 'Jie pasodins tą patį augalą, kurį nuskynei. Sėklas perka iš tavo letenėlių', on ? '<span class="okk">✔</span>' : btn('ek-nyk', `🪙 ${num(n)}`, {}, 'small', c.s.coins < n))
        + (w.need ? row(emo('🪙'), 'Sėkloms trūksta letenėlių', `Laukiančioms lysvėms reikia dar ${num(Math.max(1, w.need - c.s.coins))}. Gausi letenėlių – nykštukai pasodins patys`) : '') + (w.no ? row(emo('🌱'), `Tuščios lysvės: ${w.no}`, 'Nykštukai nežino, kas jose augo. Pasodink jas kartą pati, o toliau jie atsimins') : '');
    },
    kalykla(c) { const g = today(c, now()), n = c.mintCost(), full = g.k >= c.mintMax(); return row(emo('💎'), 'Nukalk B&amp;M kreditą', full ? 'Šiandien jau nukalta. Rytoj vėl!' : `Šiandien dar: ${c.mintMax() - g.k}. Turi 💎 ${c.credits()}`, full ? '<span class="okk">✔</span>' : btn('ek-kalk', `🪙 ${num(n)}`, {}, 'small', c.s.coins < n)) + (c.pxOpen(now()) ? `<p>${btn('pg-eik', '🎪 Paslaptinga parduotuvė', { to: 'paslaptis' }, 'alt small')}</p>` : ''); },
    muziejus(c) {
      const g = eco(c), L = c.D.plants.filter(p => !p.amb && !p.mg), can = L.filter(p => !g.mz[p.id] && (c.s.inv[p.id] || 0) > 0).sort((a, b) => Math.min(5, c.s.inv[b.id]) - Math.min(5, c.s.inv[a.id]) || c.musCost(a.id) - c.musCost(b.id)), N = c.musN(), full = N >= 10 * c.lv('muziejus');
      return row(emo('🏛️'), `Eksponatai: ${N} iš ${L.length}`, `Parduodi ${Math.round(c.musBonus() * 100)} % brangiau. Kas keturi eksponatai – dar 1 %`) + (full ? '<p class="note">Salės pilnos. Patobulink muziejų, ir tilps dar dešimt.</p>' : '') + (can.length ? '<h3>Galima eksponuoti</h3>' : '<p class="note">Atnešk 5 vnt. derliaus, kurio muziejuje dar nėra.</p>')
        + can.slice(0, 12).map(p => { const h = Math.min(5, c.s.inv[p.id]), n = c.musCost(p.id); return row(pic(p.id), esc(p.name), `Sandėlyje ${h} / 5`, btn('ek-muz', `🪙 ${num(n)}`, { id: p.id }, 'small', h < 5 || full || c.s.coins < n)); }).join('') + (N ? `<h3>Salėse</h3><div class="grid">${L.filter(p => g.mz[p.id]).map(p => `<div class="cell">${pic(p.id)}${esc(p.name)}</div>`).join('')}</div>` : '');
    },
    uostas(c) { const S = c.ship(now()), L = c.lv('uostas'), all = S.C.every(q => q.ok); return row(emo('⛵'), all ? 'Laivas išplaukė! Rytoj atplauks kitas' : 'Laivas laukia iki vakaro', `Už krovinį ✨ ${2 + Math.ceil(L / 3)}. Už visus tris dar 🟠 ${5 + L} ir ⭐ 1${S.cr ? ', o šiandien ir 💎 1' : ''}`) + S.C.map((q, i) => { const h = c.s.inv[q.id] || 0; return row(pic(q.id), `${esc(c.P[q.id].name)} ×${q.n}`, `Sandėlyje ${h}`, q.ok ? '<span class="okk">✔</span>' : btn('ek-kraut', 'Pakrauti', { i }, 'small', h < q.n)); }).join(''); },
    burtu_bokstas(c) { const g = today(c, now()), n = c.dustCost(now()), full = g.d >= c.dustMax(); return row(emo('✨'), 'Paversk letenėles dulkėmis', full ? 'Burtai išseko. Rytoj vėl!' : `Viena stebuklų dulkė. Šiandien dar: ${c.dustMax() - g.d}. Turi ✨ ${c.dust()}`, full ? '<span class="okk">✔</span>' : btn('ek-burt', `🪙 ${num(n)}`, {}, 'small', c.s.coins < n)) + `<p>${btn('pg-eik', '📖 Stebuklų knyga', { to: 'augalai', tab: 'stebuklai' }, 'alt small')}</p>`; }
  };
  // pastato darbas – iškart po jo aprašymo
  const vp = U.v_pastatas; U.v_pastatas = function (o) { const v = vp.call(this, o), f = WIN[o.id]; if (f && this.c.lv(o.id)) { const r = '<div class="row', h = v.html, i = h.indexOf(r, h.indexOf(r) + 5), j = i > 0 ? i : h.indexOf('<p>'); v.html = h.slice(0, j) + f(this.c) + h.slice(j); } return v; };
  const ev = U.event; U.event = function (e) { if (e.type !== 'gnome') return ev.call(this, e); this.g.world.floatText(e.x, e.y, '🧑‍🌾 🌱'); this.g.save(); };
  const act = U.act; U.act = function (a, d, el) {
    if (!a.startsWith('ek-')) return act.call(this, a, d, el); const c = this.c, w = this.g.world, t = now(), done = (ok, s, m) => { if (ok) { play(s); w.dirty = true; this.g.save(); if (m) this.toast(m); } this.render(); };
    if (a === 'ek-font') { const r = c.fountain(t), b = r && BLESS[r.k]; if (r && w.salutes) w.salutes(4); return done(r, 'gift', b && `${b[0]} ${b[1]}: ${b[2]}${r.n ? ` (+${r.n})` : ''}!`); }
    if (a === 'ek-nyk') return done(c.hireGnomes(), 'coins', 'Nykštukai jau laksto po sodą!'); if (a === 'ek-kalk') return done(c.mint(t), 'fanfare', '💎 Nukaltas naujas B&M kreditas!'); if (a === 'ek-muz') return done(c.exhibit(d.id), 'gift', 'Naujas eksponatas muziejuje!'); if (a === 'ek-burt') return done(c.conjure(t), 'dulkes', '✨ +1');
    if (a === 'ek-kraut') { const r = c.load3(+d.i, t); if (r && r.all && w.salutes) w.salutes(5); return done(r, r && r.all ? 'fanfare' : 'coins', r && (r.all ? `⛵ Laivas pilnas! 🟠 +${r.amb}, ⭐ +1${r.cr ? ', 💎 +1' : ''}` : `✨ +${r.dust}`)); }
    if (a === 'ek-parama') { const r = c.aid(); this.svHide(); return done(r, 'coins', '🪙 +60'); }
  };
})();
