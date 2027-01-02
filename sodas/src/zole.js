// Žolė ir šienas: kiekvienas laisvas žolės langelis auga penkiais lygiais (0 nupjauta … 4 brandi). Jauna pjaunama šviežia žolė, brandi guli pradalge ir džiūsta į šieną. Pašerti gyvūnai 8 val. gamina pusantro karto daugiau.
// s.zole: g, h – žolės ir šieno atsargos (ne sandėlyje), t0 – kada pradėjo augti, b – lietaus dovanotos sekundės, c – kada pjauta, d – kada išdžius, f – kas iki kada pašerta. Vaizdas – 3d/zole3d.js.
(function () {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, Core = node ? require('./skrydziai.js') : window.SodasCore, P = Core.prototype, H = 3600, key = (x, y) => x + ',' + y, xy = k => k.split(',').map(Number);
  const LV = Core.GRASS_LV = [0, .25 * H, 2 * H, 6 * H, 12 * H], NAMES = Core.GRASS_N = ['Ką tik nupjauta', 'Želia', 'Vešli', 'Aukšta', 'Brandi, tinka šienui'], FULL = 8 * H, DRY = 40 * 60, MORE = .5;
  const FOOD = Core.FOOD = { hen: 'g', duck: 'g', goose: 'g', rabbit: 'g', pig: 'g', cow: 'h', sheep: 'h', goat: 'h', horse: 'h', alpaca: 'h' }, FN = Core.FOOD_N = { g: ['🌿', 'šviežios žolės'], h: ['🌾', 'šieno'] };
  Core.ECO_B.push('darzine', 'arklide', 'alpaku_namelis'); // naujas pastatas sename sode nestatomas ant mamos daiktų (ekonomika.js load)
  const Z = c => c.s.zole || (c.s.zole = { g: 0, h: 0, t0: c.s.gt, b: 0, c: {}, d: {}, f: {} }), now = c => c.s.gt + Z(c).b, hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  P.grassTile = function (x, y) { const z = this.zoneAt(x, y); return !!z && !!this.s.zones[z] && this.tileKind(x, y) === 'grass' && !this.flyAt(x, y) && !this.occupied(x, y); };
  P.grassAge = function (x, y) { const z = Z(this), t = z.c[key(x, y)]; return now(this) - (t == null ? z.t0 - hash(x, y) * 11 * H : t); }; // pradžioje – įvairaus aukščio pieva
  P.grassLv = function (x, y) { if (Z(this).d[key(x, y)] != null) return 0; const a = this.grassAge(x, y); let l = 4; while (a < LV[l]) l--; return l; };
  P.grassMap = function (cells) { // daugeliui langelių iškart: −1 – ne pieva, 0–4 – lygis, 5 – džiūsta, 6 – sausas šienas
    const s = this.s, B = new Set(Object.keys(s.beds)); for (const id in s.buildings) B.add(key(s.buildings[id].x, s.buildings[id].y)); for (const d of s.decos) B.add(key(d.x, d.y));
    return cells.map(([x, y]) => { const z = this.zoneAt(x, y); return !z || !s.zones[z] || this.tileKind(x, y) !== 'grass' || B.has(key(x, y)) || this.flyAt(x, y) ? -1 : { 'džiūsta': 5, sausas: 6 }[this.hayAt(x, y)] || this.grassLv(x, y); });
  };
  P.hayAt = function (x, y) { const t = Z(this).d[key(x, y)]; return t == null ? '' : this.s.gt >= t ? 'sausas' : 'džiūsta'; };
  P.grassCap = function () { return 80 + 40 * this.lv('darzine'); };
  P.grassHas = function (k) { return Z(this)[k]; };
  P.mowR = function () { return this.lv('arklide') ? 1 : 0; }; // arklys traukia šienapjovę: 3 × 3 langeliai
  const put = (c, k, n) => { const z = Z(c), m = Math.min(n, c.grassCap() - z[k]); z[k] += m; return m; };
  P.takeHay = function (x, y) { const z = Z(this), k = key(x, y); if (this.hayAt(x, y) !== 'sausas') return 0; const n = put(this, 'h', 3); if (!n) return 0; delete z.d[k]; z.c[k] = now(this); this.count('hay', 'hay', n); return n; };
  P.mow = function (x0, y0) { // → { g, h, dry, L: [[x, y, lygis]], seed } arba false
    const z = Z(this), R = this.mowR(), r = { g: 0, h: 0, dry: 0, L: [] }; let full = 0, wait = 0, low = 0;
    for (let x = x0 - R; x <= x0 + R; x++) for (let y = y0 - R; y <= y0 + R; y++) {
      if (!this.grassTile(x, y)) continue; const k = key(x, y), w = this.hayAt(x, y); if (w) { if (w === 'sausas') { const n = this.takeHay(x, y); if (n) { r.h += n; r.L.push([x, y, 5]); } else full = 'h'; } else wait = 1; continue; }
      const l = this.grassLv(x, y); if (!l) { low = 1; continue; } if (l === 4) { z.d[k] = this.s.gt + DRY * (1 - .05 * this.lv('darzine')); r.dry++; } else { const n = put(this, 'g', l); if (!n) { full = 'g'; continue; } r.g += n; } z.c[k] = now(this); r.L.push([x, y, l]);
    }
    if (!r.L.length) return this.fail(full ? `Daugiau ${FN[full][1]} netelpa. Pašerk gyvūnus arba didink daržinę` : wait ? 'Šienas dar džiūsta' : low ? 'Žolė dar maža' : 'Čia žolės nėra');
    this.count('mow', 'mow', r.L.length); if (this.rng() < .02 * r.L.length) { const Q = this.D.plants.filter(p => !p.amb && !p.mg && !p.fly && p.rarity === 'common' && p.unlockLevel <= this.s.level); if (Q.length) { r.seed = Q[Math.floor(this.rng() * Q.length)].id; this.add('seed:' + r.seed, 1); } } return r;
  };

  // ---------- Šėrimas ----------
  const herd = (c, id) => { const b = c.B[id]; return b && b.herd && FOOD[b.herd.kd] && c.makeRate(id) ? b.herd : null; };
  P.farms = function () { return this.D.buildings.filter(b => herd(this, b.id)).map(b => b.id); };
  P.feedCost = function (id) { return 3 * this.herdN(id, this.lv(id)); };
  P.fedLeft = function (id) { const f = Z(this).f[id]; return f ? Math.max(0, f[1] - this.s.gt) : 0; };
  P.feedHerd = function (id) {
    const h = herd(this, id), z = Z(this); if (!h) return false; const k = FOOD[h.kd], n = this.feedCost(id); if (this.fedLeft(id) > H) return this.fail('Dar sotūs'); if (z[k] < n) return this.fail(`Trūksta ${FN[k][1]}: ${n - z[k]}`);
    z[k] -= n; const f = z.f[id], x = f ? extra(this, id) : 0; z.f[id] = [this.s.gt, this.s.gt + FULL, x]; this.count('feedherd', id); this.gainXp(3); return { k, n };
  };
  const extra = (c, id) => { const f = Z(c).f[id]; return f ? (f[2] || 0) + c.makeRate(id) * MORE * Math.max(0, Math.min(c.s.gt, f[1]) - f[0]) / H : 0; }; // sotiems – papildomai, nuo paskutinio surinkimo
  { const o = P.stock; P.stock = function (id) { const r = o.call(this, id); return r && this.s.zole && herd(this, id) ? r + extra(this, id) : r; }; }
  { const o = P.collectStock; P.collectStock = function (id, silent) { const r = o.call(this, id, silent), f = r && Z(this).f[id]; if (f) { if (f[1] <= this.s.gt) delete Z(this).f[id]; else { f[0] = this.s.gt; f[2] = 0; } } return r; }; } // likutis jau perkeltas į s.made
  { const o = P.tick; P.tick = function (dt, wall) {
    const g = this.s.gt, r = o.call(this, dt, wall), z = Z(this), d = this.s.gt - g; if (this.weather(wall).rain) { z.b += d; for (const k in z.d) if (z.d[k] > this.s.gt) z.d[k] += d; } // lyjant žolė auga dvigubai, šienas nedžiūsta
    if ((this.zlAcc = (this.zlAcc || 0) + d) >= 5) { this.zlAcc = 0; const L = this.lv('darzine'); if (L >= 3) for (const k in z.d) this.takeHay(...xy(k)); if (L >= 5) for (const id of this.farms()) if (!this.fedLeft(id) && z[FOOD[this.B[id].herd.kd]] >= this.feedCost(id)) this.feedHerd(id); } return r;
  }; }
  { const o = P.load; P.load = function (d, wall) { const r = o.call(this, d, wall), z = Z(this), n = now(this); for (const k in z.c) if (n - z.c[k] > 24 * H && z.d[k] == null) delete z.c[k]; for (const k in z.d) if (!this.grassTile(...xy(k))) delete z.d[k]; return r; }; } // seniai pjauta – vis tiek brandi
  const EFF = { darzine: l => { l = Math.max(1, l); return `telpa po ${80 + 40 * l}${l >= 3 ? ', sausą šieną suveža pati' : ''}${l >= 5 ? ', gyvūnus pašeria pati' : ''}`; }, arklide: l => `pjauna iškart 3 × 3 langelius` };
  { const o = P.nbEffect; P.nbEffect = function (id) { return EFF[id] || (o && o.call(this, id)); }; }
  if (node) { module.exports = Core; return; }

  // ---------- Langai ir įrankis ----------
  const A = window.SodasAssets, U = window.SodasUI.prototype, W = window.SodasWorld.prototype, { esc, btn } = window.SodasUI.kit, play = n => window.SodasAudio && window.SodasAudio.play(n), emo = e => `<span class="emo">${e}</span>`, left = s => s >= H ? Math.floor(s / H) + ' val. ' + Math.ceil(s % H / 60) + ' min.' : Math.ceil(s / 60) + ' min.';
  const row = (ico, t, s, b) => `<div class="row"><div class="ico">${ico}</div><div class="txt"><b>${t}</b><small>${s}</small></div>${b || ''}</div>`, pic = (id, e) => { const u = A.url(id); return u ? `<img src="${u}" alt="">` : emo(e); };
  const bar = c => `<p class="note">🌿 Šviežia žolė <b>${c.grassHas('g')}/${c.grassCap()}</b> · 🌾 Šienas <b>${c.grassHas('h')}/${c.grassCap()}</b></p>`;
  const one = (c, id) => { const b = c.B[id], k = FOOD[b.herd.kd], n = c.feedCost(id), t = c.fedLeft(id); return row(pic('buildings/' + id + '/icon', b.emoji), esc(b.name), t ? `Sotūs dar ${left(t)}<br>Duoda pusantro karto daugiau` : `Nori ${FN[k][1]}`, t > H ? '<span class="okk">✔</span>' : btn('zl-serti', `${FN[k][0]} ${n}`, { id }, 'small', c.grassHas(k) < n)); };
  U.v_zole = function () { const c = this.c, L = c.farms(), can = L.some(id => !c.fedLeft(id) && c.grassHas(FOOD[c.B[id].herd.kd]) >= c.feedCost(id)); return { title: '🌾 Žolė ir šienas', html: bar(c) + `<p>${btn('zl-pjauti', '✂️ Pjauti žolę', {}, 'small')} ${can ? btn('zl-visus', '🐄 Pašerti visus', {}, 'small alt') : ''}</p>` + (L.length ? '<h3>Kas alkanas?</h3>' + L.map(id => one(c, id)).join('') : '<p class="note">Kai turėsi vištų, triušių ar karvių, žolė ir šienas bus jų maistas.</p>') + '<h3>Kaip auga žolė?</h3><p class="note">Jauną žolę pjauk triušiams, paukščiams ir paršeliams. Po 12 valandų ji subręsta: nupjauta džiūsta 40 minučių ir virsta šienu karvėms, avims, ožkoms, arkliams ir alpakoms. Lyjant žolė auga dvigubai greičiau, bet šienas nedžiūsta.</p>' }; };
  { const vp = U.v_pastatas; U.v_pastatas = function (o) { const v = vp.call(this, o), c = this.c, id = o.id; if (c.lv(id) && (id === 'darzine' || id === 'arklide' || herd(c, id))) { const add = (herd(c, id) ? one(c, id) : '') + bar(c) + `<p>${btn('goto', '🌾 Žolė ir šienas', { to: 'zole' }, 'small')}</p>`, r = '<div class="row', h = v.html, i = h.indexOf(r, h.indexOf(r) + 5), j = i > 0 ? i : h.indexOf('<p>'); v.html = j < 0 ? h + add : h.slice(0, j) + add + h.slice(j); } return v; }; }
  const cheer = (w, id, r) => { for (const a of w.life && w.life.farm || []) if (a.id === id) { a.joy = w.t + .6; a.st = 1; a.eat = 1; a.left = 4; w.fx.push({ x: a.x, y: a.y - a.h.w - 10, txt: '💕', size: 14, t: 0, life: 1.6 }); } play(r.k === 'g' ? 'dust' : 'gift'); };
  { const act = U.act; U.act = function (a, d, el) {
    if (!a.startsWith('zl-')) return act.call(this, a, d, el); const c = this.c, w = this.g.world; if (a === 'zl-pjauti') return this.setTool('mow');
    const L = a === 'zl-visus' ? c.farms().filter(id => !c.fedLeft(id) && c.grassHas(FOOD[c.B[id].herd.kd]) >= c.feedCost(id)) : [d.id]; let n = 0; for (const id of L) { const r = c.feedHerd(id); if (r) { n++; cheer(w, id, r); } } if (n) { this.g.save(); this.toast(n > 1 ? 'Visi gyvūnai pašerti!' : 'Skanu! Gyvūnai sotūs 8 valandas'); } this.render();
  }; }
  { const ft = W.farmTap; W.farmTap = function (k) { // palietus alkaną gyvūną – pašeriamas visas jo būrys
    const a = this.life && (this.life.farm || []).find(f => f.key === k), c = this.c; if (a && !(this.t < a.joy) && herd(c, a.id) && !c.fedLeft(a.id)) { const q = FOOD[a.kd], n = c.feedCost(a.id); if (c.grassHas(q) >= n) { const r = c.feedHerd(a.id); ft.call(this, k); cheer(this, a.id, r); this.fx.push({ x: a.x, y: a.y - a.h.w - 44, txt: `${FN[q][0]} −${n}`, size: 15, t: 0, life: 2 }); window.SodasGame.save(); return; } ft.call(this, k); this.fx.push({ x: a.x, y: a.y - a.h.w - 44, txt: `Noriu ${FN[q][0]}`, size: 14, t: 0, life: 2.2 }); return; } return ft.call(this, k);
  }; }
  { const ts = W.toolState; W.toolState = function (x, y) { if (this.tool !== 'mow') return ts.call(this, x, y); const c = this.c; if (!c.grassTile(x, y)) return 'no'; const h = c.hayAt(x, y); return h ? h === 'sausas' ? 'ok' : 'done' : c.grassLv(x, y) ? 'ok' : 'done'; }; }
  U.mowFx = function (x, y, r) { const w = this.g.world, T = [r.g && `🌿 +${r.g}`, r.h && `🌾 +${r.h}`].filter(Boolean).join('  '); if (T) w.floatText(x, y, T); if (r.seed) this.toast(`Žolėje radai sėklą: ${this.c.P[r.seed].name}`); if (w.mowed) w.mowed(r.L); w.dirty = true; const t = performance.now(); if (!(t < this.mowS)) { this.mowS = t + 170; play(r.h ? 'gift' : 'dust'); } };
  { const ta = U.toolAt; U.toolAt = function (x, y, drag) { if (this.g.world.tool !== 'mow') return ta.call(this, x, y, drag); if (drag && this.g.world.toolState(x, y) !== 'ok') return false; const e = this.c.events.length, r = this.c.mow(x, y); if (!r && drag) this.c.events.length = e; if (r) { this.mowFx(x, y, r); this.saveSoon = 1; this.toolHint(); } return !!r; }; }
  U.toolHint = function () { const c = this.c, h = document.getElementById('tb-hint'); if (h && this.g.world.tool === 'mow') h.innerHTML = window.SodasUI.kit.eic(`Vesk pirštu per žolę · 🌿 ${c.grassHas('g')}/${c.grassCap()} · 🌾 ${c.grassHas('h')}/${c.grassCap()}`); };
  { const st = U.setTool; U.setTool = function (t) { const r = st.call(this, t); this.toolHint(); return r; }; }
  { const tp = W.tap; W.tap = function (sx, sy) { // sausą šieną galima paimti ir be įrankio
    const h = this.ground && !this.tool && !this.place && !this.vis && !this.ex && this.pick(sx, sy); if (h === null || h && h.t === 'tile') { const t = this.ground(sx, sy), x = Math.floor(t.x), y = Math.floor(t.y); if (this.c.hayAt(x, y) === 'sausas') { const n = this.c.takeHay(x, y), ui = window.SodasGame.ui; if (n) ui.mowFx(x, y, { g: 0, h: n, L: [[x, y, 5]] }); else ui.toast('Daugiau šieno netelpa'); window.SodasGame.save(); return; } } return tp.call(this, sx, sy);
  }; }
})();
