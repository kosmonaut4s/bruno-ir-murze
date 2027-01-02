// Stebuklingi augalai (plants.json „mg“): 25 rūšys penkiose pakopose ir 6 šviesos augalai (pakopa 6 – tik iš kiaušinių ir paslaptingos parduotuvės, paslaptis.js), perkamos už stebuklų dulkes, monetas ir žvaigždes. Kol subrendęs augalas stovi sode, veikia jo galia (viena rūšis – vieną kartą).
(function () {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, Core = node ? require('./draugai.js') : window.SodasCore, P = Core.prototype, k = (x, y) => x + ',' + y;
  // pakopa: pavadinimas, kiek skirtingų ankstesnės pakopos augalų jau turi būti užauginta
  const TIER = Core.TIER = [null, { n: 'Retas', e: '💠', need: 0 }, { n: 'Ypatingas', e: '🔮', need: 2 }, { n: 'Pasakiškas', e: '👑', need: 3 }, { n: 'Brunčesko', e: '🐶', need: 3 }, { n: 'Murzelino', e: '🐱', need: 3 }, { n: 'Šviesos augalai', e: '💡', need: 0 }];
  const TXT = { dust: 'dulkių randi {p} dažniau', seed: '{p} tikimybė nuskynus gauti sėklą', rain: 'visos lysvės palaistomos pačios', amber: 'gintarėlių kasdien: +{n}', fetch: 'Bruno pats nuneša prinokusį derlių', coins: 'Bruno kasdien iškasa monetų', double: '{p} tikimybė gauti dvigubą derlių', all: 'kitų stebuklingų augalų galios {p} stipresnės' };
  const pt = P.perkText; P.perkText = function (q, v) { return TXT[q] ? TXT[q].replace('{n}', Math.round(v)).replace('{p}', Math.round(v * 100) + ' %') : pt.call(this, q, q === 'cap' || q === 'off' ? Math.round(v) : v); };
  const st = c => c.s.mg || (c.s.mg = { dust: 0, got: {}, day: '' });
  P.dust = function () { return this.s.mg ? this.s.mg.dust : 0; };
  P.addDust = function (n) { st(this).dust += n; this.emit('dust', { n }); return n; };
  P.mgGot = function (id) { return !!(this.s.mg && this.s.mg.got[id]); };
  P.mgList = function (t) { return this.D.plants.filter(p => p.mg && (!t || p.mg.t === t)); };
  P.mgOn = function () { const e = this.memo; return e ? e.mg || (e.mg = this.mgAll()) : this.mgAll(); };
  P.mgAll = function () { const o = {}; if (!this.s.mg || this.nbId) return o; for (const q in this.s.beds) { const b = this.s.beds[q], p = b.plant && this.P[b.plant]; if (p && p.mg && !o[p.id] && (b.regrow || this.progress(b) >= 1)) o[p.id] = p; } return o; }; // ataugantis po derliaus – jau subrendęs
  const mine = (c, q) => { const on = c.mgOn(); let v = 0, m = 1; for (const id in on) { const g = on[id].mg; if (g.k === q) v += g.v; if (g.k === 'all' && q !== 'all') m += g.v; } return v && v * m; };
  const perk = P.perk; P.perk = function (q) { const a = perk.call(this, q); if (this.nbId || !this.s.mg) return a; const v = mine(this, q); return a + (q === 'cap' ? Math.round(v) : v); };
  P.mgWhy = function (id) {
    const p = this.P[id], g = p && p.mg, s = this.s; if (!g) return 'nėra'; if (g.t === 6) return 'Sėklų ieškok kiaušiniuose ir paslaptingoje parduotuvėje'; const T = TIER[g.t], have = g.t > 1 ? this.mgList(g.t - 1).filter(q => this.mgGot(q.id)).length : 0;
    return s.level < p.unlockLevel ? `Reikia ${p.unlockLevel} sodo lygio` : have < T.need ? `Pirma užaugink ${T.need} „${TIER[g.t - 1].n}“ augalus (turi ${have})` : this.dust() < g.dust ? `Trūksta ${g.dust - this.dust()} dulkių` : s.coins < p.seedCost ? `Trūksta monetų: ${p.seedCost - s.coins}` : s.stars < g.stars ? `Trūksta žvaigždžių: ${g.stars - s.stars}` : '';
  };
  P.buyMyth = function (id) { const w = this.mgWhy(id); if (w) return this.fail(w); const p = this.P[id]; st(this).dust -= p.mg.dust; this.s.coins -= p.seedCost; this.s.stars -= p.mg.stars; this.add('seed:' + id, 1); this.count('mgbuy', id); return true; };
  { const o = P.fertCost; P.fertCost = function (p) { return p.mg ? 150 * (p.mg.t === 6 ? 2 : p.mg.t) : o.call(this, p); }; }
  { const o = P.fxApply; P.fxApply = function (x, y) { o.call(this, x, y); if (this.s.mg && this.perk('rain')) this.autoWater(this.s.beds[k(x, y)]); }; }
  { const o = P.fulfill; P.fulfill = function (id) { const r = o.call(this, id); if (r && this.s.level >= 4) this.addDust(1); return r; }; }
  { const o = P.harvest; P.harvest = function (x, y) {
    const b = this.s.beds[k(x, y)], id = b && b.plant, r = o.call(this, x, y); if (!r || !id || this.nbId) return r; const p = this.P[id], R = () => this.rng();
    if (p.mg) { const g = st(this); this.addDust(p.mg.t === 6 ? 2 : p.mg.t); if (!g.got[id]) { g.got[id] = 1; this.emit('myth', { id, x, y }); } return r; }
    if (this.s.level >= 4 && R() < .06 * (1 + this.perk('dust'))) this.addDust(1);
    if (!this.s.mg) return r;
    const q = this.perk('seed'), d = this.perk('double'); if (q && R() < q) { this.add('seed:' + id, 1); this.emit('lucky', { x, y, seed: id }); }
    if (d && R() < d) { const n = Math.min(this.space(), p.harvestYield); if (n > 0) { this.add(id, n); this.emit('lucky', { x, y, item: id, n }); } } return r;
  }; }
  // Dienos dovana ir Bruno pagalba (kol žaidžiama)
  P.mgDay = function (wall) {
    if (this.s.level < 4) return null; const g = st(this), d = Core.dayKey(wall); if (g.day === d) return null; g.day = d; const r = { dust: 1, amber: Math.round(this.perk('amber')), coins: this.perk('coins') ? Math.round((60 + 12 * this.s.level) * this.perk('coins')) : 0 };
    g.dust += 1; if (r.amber) this.addAmb(r.amber, 'azuolas'); this.s.coins += r.coins; this.emit('mgday', r); return r;
  };
  P.mgFetch = function () { if (!this.perk('fetch')) return null; const q = this.readyBeds().find(([x, y]) => { const p = this.P[this.s.beds[k(x, y)].plant]; return !p.mg && this.space() > p.harvestYield; }); return q && this.harvest(...q) ? q : null; }; // shortcut: po vieną lysvę kas minutę, dažniau – jei mamai bus per lėta
  { const o = P.nbTick; P.nbTick = function (wall) { const r = o.call(this, wall); if (this.s.nb && this.s.nb.fake) return r; this.mgDay(wall); if (wall - (this.mgF || (this.mgF = wall)) > 60000) { this.mgF = wall; const q = this.mgFetch(); if (q) this.emit('mgfetch', { x: q[0], y: q[1] }); } return r; }; }
  if (node) { module.exports = Core; return; }

  // ---------- Stebuklų knyga ----------
  const A = window.SodasAssets, U = window.SodasUI.prototype, K = window.SodasUI.kit, esc = K.esc, btn = K.btn, play = n => window.SodasAudio && window.SodasAudio.play(n), pic = p => `<img src="${A.url(`plants/${p.id}/icon`)}" alt="">`;
  U.stebuklai = function () {
    const c = this.c, s = c.s, on = c.mgOn(), all = c.mgList(), n = all.filter(p => c.mgGot(p.id)).length;
    if (s.level < 4) return '<p class="note">Stebuklų knyga atsivers nuo 4 sodo lygio ✨</p>';
    return `<div class="mgh"><div><b>✨ ${c.dust()}</b><span>stebuklų dulkių</span></div><div><b>${n}/${all.length}</b><span>užauginta</span></div><div><b>${Object.keys(on).length}</b><span>galių veikia</span></div></div>`
      + '<details class="mgd"><summary>Kaip gauti dulkių ir kaip veikia galios?</summary><p>✨ Dulkių kartais randi skindama derlių, po vieną gauni už kiekvieną užsakymą ir kiekvieną dieną.</p><p>🌱 Nusipirk sėklą, pasodink į bet kurią lysvę ir palauk. Kai augalas subręsta, jo galia ima veikti visame sode.</p><p>🧺 Nuskintas jis neišnyksta: atauga, o galia veikia toliau.</p></details>'
      + TIER.map((T, t) => !T ? '' : `<h3 class="mgt t${t}">${T.e} ${T.n}</h3>${T.need ? `<p class="note">Atsiveria užauginus ${T.need} „${TIER[t - 1].n}“ augalus.</p>` : ''}<div class="mgs">` + c.mgList(t).map(p => {
        const g = p.mg, w = c.mgWhy(p.id), seed = s.inv['seed:' + p.id] || 0, got = c.mgGot(p.id), far = /^(Reikia|Pirma)/.test(w);
        return `<div class="mgc t${t}${far && !got ? ' far' : ''}${on[p.id] ? ' on' : ''}"><div class="mgi">${pic(p)}${got ? '<i>✔</i>' : ''}</div><b>${esc(p.name)}</b><em>${c.perkText(g.k, g.v)}</em><small>${esc(g.txt)}</small>${on[p.id] ? '<span class="mgon">✨ Galia veikia</span>' : seed ? `<span class="mgon s">🌱 Turi sėklą – bakstelk tuščią lysvę</span>` : ''}`
          + `<small class="mgp">⏱ auga ${K.fmtT(p.growthTime)} · derlius ×${p.harvestYield}, 🪙 ${p.harvestValue}/vnt.</small>${seed || on[p.id] ? '' : t === 6 ? btn('pg-eik', '🎪 Parduotuvė', { to: 'paslaptis' }, 'small') + `<small class="mgw">${w}</small>` : btn('mgbuy', `✨ ${g.dust} · 🪙 ${p.seedCost}${g.stars ? ` · ⭐ ${g.stars}` : ''}`, { id: p.id }, 'small', !!w) + (w ? `<small class="mgw">${w}</small>` : '')}</div>`;
      }).join('') + '</div>').join('');
  };
  const va = U.v_augalai; U.v_augalai = function (o, tab) { if (o.bed) return va.call(this, o); const tabs = [['atlasas', '📖 Atlasas'], ['stebuklai', '✨ Stebuklų knyga']]; if (!tab) return { title: 'Augalai', tabs }; return tab === 'stebuklai' ? { title: 'Stebuklų knyga', tabs, html: this.stebuklai() } : Object.assign(va.call(this, o), { tabs }); };
  const act = U.act; U.act = function (a, d, el) {
    const c = this.c, g = this.g; if (a === 'mgopen') return this.open('augalai', { tab: 'stebuklai' }); if (a !== 'mgbuy') return act.call(this, a, d, el); const p = c.P[d.id];
    const ask = `<h2>${esc(p.name)}</h2><img class="hero sq" src="${A.url(`plants/${p.id}/icon`)}" alt=""><p>${c.perkText(p.mg.k, p.mg.v)}</p><div class="lines"><div>✨ ${p.mg.dust} · 🪙 ${p.seedCost}${p.mg.stars ? ` · ⭐ ${p.mg.stars}` : ''}</div></div>`; // brangu – pasitikslinama
    this.modal(ask, [['Dar pagalvosiu', 'alt', null], ['Pirkti sėklą', '', () => { if (!c.buyMyth(d.id)) return; play('fanfare'); this.toast(`🌱 ${p.name}: sėkla tavo! Bakstelk tuščią lysvę.`, 4500); g.save(); if (this.cur) this.render(); }]]);
  };
  const ev = U.event; U.event = function (e) {
    const c = this.c, w = this.g.world;
    switch (e.type) {
      case 'dust': this.saveSoon = 1; if (!this.dustT || Date.now() - this.dustT > 2500) { this.dustT = Date.now(); this.toast(`+${e.n} ✨ stebuklų dulkės`); } break;
      case 'mgday': this.saveSoon = 1; if (e.amber || e.coins) this.note(`✨ Stebuklingas sodas dovanoja: ${[e.coins ? `🪙 ${e.coins}` : '', e.amber ? `🟠 ${e.amber}` : ''].filter(Boolean).join(' ir ')}`); break;
      case 'mgfetch': w.burst(e.x, e.y, 'particles/sparkle', 6); this.saveSoon = 1; break;
      case 'lucky': if (e.seed) { this.toast(`🌺 Paparčio žiedas: sėkla „${c.P[e.seed].name}“`); return; } if (e.n) { this.toast(`🌙 Dvigubas derlius: +${e.n} ${c.P[e.item].name}`); return; } break;
      case 'myth': { const p = c.P[e.id]; play('fanfare'); w.burst(e.x, e.y, 'particles/sparkle', 14); this.modal(`<h2>✨ Užauginai stebuklą!</h2><img class="hero sq" src="${A.url(`plants/${p.id}/icon`)}" alt=""><h3 class="mgt t${p.mg.t}">${TIER[p.mg.t].e} ${esc(p.name)}</h3><p>${esc(p.mg.txt)}</p><div class="lines"><div>Galia: <b>${c.perkText(p.mg.k, p.mg.v)}</b></div></div>`, [['Valio!', '', null]]); this.saveSoon = 1; break; }
    }
    return ev.call(this, e);
  };
})();
