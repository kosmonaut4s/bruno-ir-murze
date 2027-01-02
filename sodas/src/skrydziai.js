// Skrydžių salos: kiekvienai reikia savo laivo (pastatomas kartą), o kiekvienas skrydis kainuoja. Duomenys – data/zones.json „fly“, augalai su fly:1 auga tik savo saloje.
// c.at – kurioje skrydžių saloje mama dabar ('' – namuose); neįrašoma. Skrydis ir vaizdas – 3d/skrydziai3d.js, modeliai – tools/skrydziai3d.py.
(function () {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, Core = node ? require('./ekonomika.js') : window.SodasCore, P = Core.prototype;
  P.at = '';
  const fl = c => c.s.fly || (c.s.fly = { n: {}, sq: {}, day: '', w: 0, b: 0 }), key = (x, y) => x + ',' + y, xy = k => k.split(',').map(Number);
  const today = (c, wall) => { const g = fl(c), d = Core.dayKey(wall); if (g.day !== d) Object.assign(g, { day: d, w: 0, b: 0 }); return g; };
  const pay = (c, n) => c.s.coins < n ? c.fail(`Trūksta monetų: ${Math.ceil(n - c.s.coins)}`) : (c.s.coins -= n, true), need = (c, id) => c.lv(id) > 0 || c.fail('Pirmiausia pastatyk: ' + c.B[id].name);
  P.flyAt = function (x, y) { const i = this.IC[key(x, y)]; return i && i.I.fly ? i.I.id : ''; }; // kuriai skrydžių salai priklauso langelis

  // ---------- Laivas ir skrydis ----------
  P.flyCost = function (id) { return fl(this).n[id] ? Math.round(this.Z[id].fly.cost * (1 - this.flyOff()) / 10) * 10 : 0; }; // pirmas – nemokamas
  P.flyOff = function () { const L = this.lv('skrydziu_centras'); return L ? .1 + .04 * L : 0; };
  P.flyBuild = function (id) {
    const I = this.Z[id], s = this.s; if (!I || !I.fly || s.zones[id]) return false; if (s.level < I.fly.lv) return this.fail(`Reikia ${I.fly.lv} lygio`); if (!pay(this, I.fly.build)) return false;
    s.zones[id] = true; for (const [i, j] of [[3, 5], [4, 5], [5, 5], [3, 6], [4, 6], [5, 6]]) { const k = key(I.o[0] + i, I.o[1] + j); if (!s.beds[k]) s.beds[k] = { bought: true, z: id, paid: 0 }; } // šešios lysvės jau laukia
    this.count('ship_built', id); this.emit('flyBuilt', { id }); return true;
  };
  P.flyGo = function (id) { const I = this.Z[id]; if (!I || !I.fly || !this.s.zones[id] || this.at === id) return false; if (!pay(this, this.flyCost(id))) return false; const n = fl(this).n; n[id] = (n[id] || 0) + 1; this.at = id; this.count('flight', id); return true; };
  P.flyReady = function (id) { let n = 0; for (const k in this.s.beds) { const b = this.s.beds[k]; if (b.plant && this.flyAt(...xy(k)) === id && this.progress(b) >= 1) n++; } return n; };

  // ---------- Augalai: sėjami tik savo saloje; užsakymuose, užduotyse ir dovanose jų neprašoma ----------
  { const o = P.zOpen; P.zOpen = function (p) { return p.fly ? false : o.call(this, p); }; }
  { const o = P.canPlant; P.canPlant = function (id, zone) { const p = this.P[id]; if (!p || !p.fly) return o.call(this, id, zone); return zone !== p.zone ? 'tik čia: ' + this.Z[p.zone].name : !this.s.zones[p.zone] ? 'pirma nuskrisk' : this.s.level < p.unlockLevel ? 'Lv. ' + p.unlockLevel : ''; }; }
  { const o = P.allows; P.allows = function (p, zone) { return p.fly ? zone === p.zone : o.call(this, p, zone); }; }
  { const o = P.readyBeds; P.readyBeds = function () { return o.call(this).filter(([x, y]) => this.flyAt(x, y) === this.at); }; } // renkama ir rodoma ten, kur mama dabar
  { const o = P.cells; P.cells = function () { return this.at ? this.Z[this.at].cells : o.call(this); }; }
  for (const n of ['spawnTreasures', 'islandStep']) { const o = P[n]; P[n] = function (...a) { const t = this.at; this.at = ''; try { return o.apply(this, a); } finally { this.at = t; } }; } // namų lobiai lieka namuose

  // ---------- Salų pastatai ----------
  const SQ = Core.SQUADS = { sunu_akademija: ['🐶', 'Šuniukų būrys', 'ieško lobių'], kaciu_pilis: ['🐱', 'Kačiukų būrys', 'medžioja žvaigždes'] }, WISH = Core.WISH = { coins: ['🪙', 'Maišelis letenėlių'], dust: ['✨', 'Stebuklų dulkės'], seed: ['🌱', 'Retos sėklos'] };
  const seed = (c, n) => { const L = c.D.plants.filter(p => !p.amb && !p.mg && c.zOpen(p) && p.unlockLevel <= c.s.level), R = L.filter(p => p.rarity !== 'common'), Q = R.length ? R : L, p = Q[Math.floor(c.rng() * Q.length)]; c.add('seed:' + p.id, n); return { seed: p.id, n }; };
  P.wishN = function (k) { const L = this.lv('feju_namelis'); return k === 'coins' ? 150 + 60 * L : k === 'dust' ? 1 + Math.ceil(L / 3) : 2 + Math.ceil(L / 3); };
  P.wish = function (k, wall) { const g = today(this, wall); if (!WISH[k] || !need(this, 'feju_namelis')) return null; if (g.w) return this.fail('Fėja ilsisi iki rytojaus') || null; g.w = 1; const n = this.wishN(k); this.count('wish'); if (k === 'seed') return seed(this, n); if (k === 'coins') this.s.coins += n; else this.addDust(n); return { [k]: n }; };
  P.squadTime = function (id) { return 4 * 3600 - 12 * 60 * this.lv(id); };
  P.squad = function (id) { const t = fl(this).sq[id]; return !t ? 'namie' : this.s.gt >= t ? 'grįžo' : t - this.s.gt; };
  P.squadGo = function (id) { if (!SQ[id] || !need(this, id) || this.squad(id) !== 'namie') return false; fl(this).sq[id] = this.s.gt + this.squadTime(id); return true; };
  P.squadGet = function (id) {
    if (this.squad(id) !== 'grįžo') return null; delete fl(this).sq[id]; const L = this.lv(id), r = {}; this.count('squad', id);
    if (id === 'sunu_akademija') { r.coins = 80 + 45 * L; this.s.coins += r.coins; if (this.rng() < .3 + .03 * L) Object.assign(r, seed(this, 2)); } else { r.dust = 1 + Math.floor(L / 4); this.addDust(r.dust); if (this.rng() < .4) { r.amb = 2; this.addAmb(2, 'kačiukai'); } } return r;
  };
  P.brewOf = function () { return this.D.plants.filter(p => (this.s.inv[p.id] || 0) >= 4).sort((a, b) => a.harvestValue - b.harvestValue).slice(0, 3); }; // trys pigiausios rūšys
  P.brewMax = function () { return 1 + Math.floor(this.lv('raganos_katilas') / 5); };
  P.brewPct = function () { return .15 + .01 * this.lv('raganos_katilas'); };
  P.brew = function (wall) {
    const g = today(this, wall), Q = this.brewOf(); if (!need(this, 'raganos_katilas')) return false; if (g.b >= this.brewMax()) return this.fail('Katilas vėsta iki rytojaus'); if (Q.length < 3) return this.fail('Reikia trijų rūšių derliaus po 4 vnt.');
    g.b++; for (const p of Q) this.add(p.id, -4); const k = this.brewPct(); for (const q in this.s.beds) { const b = this.s.beds[q]; if (b.plant && this.progress(b) < 1) b.boost += this.remaining(b) * k; } this.count('brew'); return true;
  };
  P.iceRoom = function (L) { return L ? 40 + 20 * L : 0; };
  { const o = P.capacity; P.capacity = function () { return o.call(this) + this.iceRoom(this.lv('ledo_rusys')); }; }
  { const o = P.price; P.price = function (id) { return Math.round(o.call(this, id) * (1 + .01 * this.lv('drakono_lizdas'))); }; }
  { const o = P.skinAt; P.skinAt = function (i) { const I = this.Z[i]; return I && I.fly && !this.nbId ? I.fly.sk : o.call(this, i); }; } // sala visada turi savo išvaizdą
  { const o = P.skinTheme; P.skinTheme = function () { return this.at ? this.skinAt(this.at) : o.call(this); }; } // ir savo dangų
  const EFF = {
    feju_namelis: l => `noras: 🪙 ${150 + 60 * Math.max(1, l)}, ✨ ${1 + Math.ceil(Math.max(1, l) / 3)} arba sėklos`, sunu_akademija: l => `🪙 ${80 + 45 * Math.max(1, l)} kas ${Math.round((240 - 12 * Math.max(1, l)) / 6) / 10} val.`, kaciu_pilis: l => `✨ ${1 + Math.floor(Math.max(1, l) / 4)} kas ${Math.round((240 - 12 * Math.max(1, l)) / 6) / 10} val.`,
    ledo_rusys: l => `sandėlyje telpa +${40 + 20 * Math.max(1, l)}`, raganos_katilas: l => `augalams liks ${15 + Math.max(1, l)} % trumpiau, per dieną ${1 + Math.floor(Math.max(1, l) / 5)}`, skrydziu_centras: l => `skrydžiai pigesni ${10 + 4 * Math.max(1, l)} %`,
    perlu_sodykla: l => `${(.5 * Math.pow(1.15, Math.max(1, l) - 1)).toFixed(1)} perlo per valandą`, drakono_lizdas: l => `varnų nebėra, kainos +${Math.max(1, l)} %`
  };
  { const o = P.nbEffect; P.nbEffect = function (id) { return EFF[id] || (o && o.call(this, id)); }; }
  if (node) { module.exports = Core; return; }

  // ---------- Langai ----------
  const A = window.SodasAssets, U = window.SodasUI.prototype, { esc, btn } = window.SodasUI.kit, play = n => window.SodasAudio && window.SodasAudio.play(n), now = () => Date.now(), num = n => n.toLocaleString('lt-LT'), emo = e => `<span class="emo">${e}</span>`;
  const row = (ico, t, s, b, cls) => `<div class="row ${cls || ''}"><div class="ico">${ico}</div><div class="txt"><b>${t}</b><small>${s}</small></div>${b || ''}</div>`, pic = (id, e) => { const u = A.url(id); return u ? `<img src="${u}" alt="">` : emo(e); }, left = s => s >= 3600 ? Math.floor(s / 3600) + ' val. ' + Math.ceil(s % 3600 / 60) + ' min.' : Math.ceil(s / 60) + ' min.';
  U.v_skrydziai = function () {
    const c = this.c, s = c.s, L = c.FLY, nx = L.find(I => !s.zones[I.id]), one = I => {
      const f = I.fly, n = c.flyReady(I.id), ps = c.D.plants.filter(p => p.zone === I.id).map(p => p.emoji).join(' '), im = pic('ships/' + I.id, f.e), k = c.flyCost(I.id), d = `${esc(I.desc)}<br>Ten auga: ${ps}`;
      if (c.at === I.id) return row(im, `${esc(I.name)} · tu čia`, d, btn('sk-namo', '🏡 Namo', {}, 'small'));
      if (s.zones[I.id]) return row(im, esc(I.name) + (n ? ` · 🧺 ${n}` : ''), `${esc(f.n)}<br>${n ? 'Derlius jau laukia!' : d}`, btn('sk-skristi', k ? `Skristi 🪙 ${num(k)}` : 'Skristi nemokamai', { id: I.id }, 'small', s.coins < k));
      const ok = s.level >= f.lv; return row(im, `🔒 ${esc(I.name)}`, `Reikia laivo: ${esc(f.n.toLowerCase())}<br>${I === nx || ok ? d : ''}`, ok ? btn('sk-statyti', `🔨 🪙 ${num(f.build)}`, { id: I.id }, 'small', s.coins < f.build) : `<span class="btn gray small">🔒 ${f.lv} lygis</span>`, ok ? '' : 'locked');
    };
    return { title: '🚀 Skrydžių salos', html: '<p class="note">Šios salos toli, pėsčiomis nenueisi. Pastatyk laivą ir skrisk. Pirmas skrydis nemokamas, o namo visada grįši dykai.</p>' + L.map(one).join('') };
  };
  { const o = U.v_zemelapis; U.v_zemelapis = function (q) { const r = o.call(this, q); if (this.g.world.terr) r.html = row(emo('🚀'), 'Skrydžių salos', 'Fėjos, raganos, kosmosas ir kitos tolimos salos', btn('goto', 'Skristi ›', { to: 'skrydziai' }, 'small')) + r.html; return r; }; }
  const WIN = {
    feju_namelis(c) { const g = fl(c).day === Core.dayKey(now()) && fl(c).w; return g ? row(emo('🧚'), 'Noras išpildytas', 'Fėja ilsisi. Rytoj vėl!', '<span class="okk">✔</span>') : '<h3>Ko norėtum šiandien?</h3>' + Object.entries(WISH).map(([k, [e, t]]) => row(emo(e), t, `+${c.wishN(k)}`, btn('sk-noras', 'Noriu!', { k }, 'small'))).join(''); },
    raganos_katilas(c) { const g = fl(c), n = c.brewMax() - (g.day === Core.dayKey(now()) ? g.b : 0), Q = c.brewOf(); return row(emo('🧪'), 'Augimo viralas', n ? (Q.length < 3 ? 'Reikia trijų rūšių derliaus po 4 vnt.' : `Į katilą: ${Q.map(p => p.emoji + ' ' + esc(p.name) + ' ×4').join(', ')}`) : 'Katilas vėsta. Rytoj vėl!', n ? btn('sk-virti', 'Virti', {}, 'small', Q.length < 3) : '<span class="okk">✔</span>'); },
    skrydziu_centras() { return `<p>${btn('goto', '🚀 Visi skrydžiai', { to: 'skrydziai' }, 'small')}</p>`; }
  };
  for (const id in SQ) WIN[id] = c => { const q = c.squad(id), [e, n, t] = SQ[id]; return row(emo(e), n, q === 'namie' ? 'Pasiruošęs kelionei' : q === 'grįžo' ? 'Grįžo! Kažką parnešė' : `Dabar ${t}. Grįš po ${left(q)}`, q === 'namie' ? btn('sk-burys', 'Išsiųsti', { id }, 'small') : q === 'grįžo' ? btn('sk-gauti', '🎁 Atidaryti', { id }, 'small') : ''); };
  const vp = U.v_pastatas; U.v_pastatas = function (o) { const v = vp.call(this, o), f = WIN[o.id]; if (f && this.c.lv(o.id)) { const r = '<div class="row', h = v.html, i = h.indexOf(r, h.indexOf(r) + 5), j = i > 0 ? i : h.indexOf('<p>'); v.html = h.slice(0, j) + f(this.c) + h.slice(j); } return v; };
  const got = (c, r) => [r.coins && `🪙 +${r.coins}`, r.dust && `✨ +${r.dust}`, r.amb && `🟠 +${r.amb}`, r.seed && `🌱 ${c.P[r.seed].name} ×${r.n}`].filter(Boolean).join(', ');
  const act = U.act; U.act = function (a, d, el) {
    if (!a.startsWith('sk-')) return act.call(this, a, d, el); const c = this.c, w = this.g.world, done = (ok, s, m) => { if (ok) { play(s); w.dirty = true; this.g.save(); if (m) this.toast(m, 4000); } this.render(); };
    if (a === 'sk-statyti') { const I = c.Z[d.id]; return done(c.flyBuild(d.id), 'fanfare', `${I.fly.e} ${I.fly.n} jau laukia! Pirmas skrydis nemokamas`); }
    if (a === 'sk-skristi') return w.flyTo && w.flyTo(d.id); if (a === 'sk-namo') { this.close(); return w.flyHome && w.flyHome(); }
    if (a === 'sk-noras') { const r = c.wish(d.k, now()); return done(r, 'gift', r && '🧚 ' + got(c, r)); } if (a === 'sk-virti') return done(c.brew(now()), 'dulkes', '🧪 Visas sodas paūgėjo!');
    if (a === 'sk-burys') return done(c.squadGo(d.id), 'bell', 'Būrys iškeliavo!'); if (a === 'sk-gauti') { const r = c.squadGet(d.id); return done(r, 'gift', r && got(c, r)); }
  };
})();
