// Kaimynų, stilių ir istorijos langai, žvejyba, naujų salų pastatų mygtukai. Taisyklės – src/draugai.js, apsilankymas 3D – 3d/kaimynai3d.js.
(function () {
  'use strict';
  const A = window.SodasAssets, Core = window.SodasCore, U = window.SodasUI.prototype, $ = s => document.querySelector(s), NB = Core.NB, ST = Core.STYLES, PARTS = Core.PARTS, now = () => Date.now();
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), play = n => window.SodasAudio && window.SodasAudio.play(n);
  const btn = (act, label, data, cls, dis) => `<button class="btn ${cls || ''}" data-act="${act}" ${Object.entries(data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} ${dis ? 'disabled' : ''}>${label}</button>`;
  const row = (ico, title, sub, right, dim) => `<div class="row${dim ? ' dim' : ''}"><div class="ico">${ico}</div><div class="txt"><b>${title}</b><small>${sub}</small></div>${right || ''}</div>`;
  const emo = e => `<span class="emo">${e}</span>`, face = (id, n) => A.has('ui/kaimynai/' + id) ? `<img class="nbp" style="width:${n}px;height:${n}px" src="${A.url('ui/kaimynai/' + id)}" alt="">` : emo(NB[id].emoji), pic = (id, e) => A.has(id) ? `<img src="${A.url(id)}" alt="">` : emo(e);
  const dots = (n, m = 3) => '<i class="dots">' + Array.from({ length: m }, (_, i) => `<s class="${i < n ? 'on' : ''}"></s>`).join('') + '</i>', time = t => { const d = new Date(t), q = new Date(); return (d.toDateString() === q.toDateString() ? '' : `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} `) + d.toTimeString().slice(0, 5); };
  const JOB = { w: ['💧', 'Palaistyti'], h: ['🧺', 'Nuskinti derlių'], r: ['🌿', 'Išrauti piktžoles'], f: ['🔨', 'Pataisyti pastatą'], p: ['🌷', 'Pasodinti gėlę'] };

  // Naujų pastatų nauda (ui.effect)
  Core.prototype.nbEffect = function (id) {
    const c = this; return { pastas: l => `kasdien 🪙 ${30 + 25 * l} ir ${1 + Math.ceil(l / 3)} sėkl.; už atneštą dovaną +${l} 💛`, svetaine: l => `kaimynai palaisto dar ${l} lysv. daugiau`, lieptas: l => `${30 + 3 * l} % – dvi žuvys iš karto`, rukykla: l => `žuvis ruošiama ×${c.prod(1, Math.max(1, l)).toFixed(2)} greičiau`,
      studija: l => `stiliai iki ${l >= 4 ? 3 : l >= 1 ? 2 : 1} lygio, pigiau ${2 * Math.min(10, l)} %`, observatorija: l => `pasirinktas oras laikosi ${(1.5 + .25 * l).toFixed(1).replace('.', ',')} val.` }[id];
  };

  // ---------- Kaimynai ----------
  const TABS = [['kaimynai', '🏘️ Kaimynai'], ['balionas', '🎈 Balionas'], ['stiliai', '🎨 Stiliai'], ['istorija', '📖 Istorija']];
  const karma = c => { const [a, b] = c.goodNext(); return `<div class="karma"><b>💛 ${Math.floor(c.nb().karma)}</b><span>Gerumo lygis ${c.goodLevel()}<i class="bar"><i style="width:${100 * a / b}%"></i></i><small>iki kito: ${Math.ceil(b - a)} 💛</small></span></div>`; };
  U.v_kaimynai = function (o, tab) {
    const c = this.c, s = c.s; if (!tab) return { title: 'Kaimynai', tabs: TABS };
    if (s.level < 2) return { title: 'Kaimynai', tabs: TABS, html: '<p class="note">Kaimynai Aldona ir Jonas atsikraustys, kai pasieksi 2 sodo lygį 🌱</p>' };
    return { title: { kaimynai: 'Kaimynai', balionas: 'Močiutės balionas', stiliai: 'Sodo stiliai', istorija: 'Kaimynų istorija' }[tab], tabs: TABS, html: (tab === 'balionas' ? '' : karma(c)) + this['nb_' + tab]() };
  };
  U.nb_kaimynai = function () {
    const c = this.c, w = now(); return this.nb_radiniai() + c.nbIds().map(id => {
      const N = NB[id], n = c.nb().n[id], L = c.nbLevel(id, w), st = c.nbStyle(id, w), J = Object.keys(c.nbJobs(id, w, c.nbGarden(id, w))).length, a = c.nbAsk(id, w), p = c.P[a.id];
      return `<div class="nbc"><div class="nbh">${face(id, 84)}<div><b>${N.name}</b><small>${N.about}</small><small>🏡 Sodo lygis ${L}${st ? ` · ${ST[st.id].emoji} ${ST[st.id].name}` : ''}</small><small>${N.bad ? '💜 Atšilimas' : '❤️ Draugystė'}: ${c.nbFriend(id)} lygis</small></div></div><details class="nbd"${n.op ? ' open' : ''}><summary>Dienos darbai: ${c.nbDay(id, w).filter(q => q.done).length}/5</summary>${c.nbDay(id, w).map(q => `<div class="${q.done ? 'ok' : ''}">${q.done ? '✔' : time(q.at)} ${q.e} ${esc(q.x)}</div>`).join('')}</details>`
        + `<div class="nbb">${btn('nbvisit', `🎈 Aplankyti${J ? ` · ${J} darbai` : ''}`, { id })}${btn('nbchat', `💌 Laiškai${n.un ? ` (${n.un})` : ''}`, { id }, 'alt')}</div>`
        + (a.done ? `<p class="note">Dovaną jau atnešei. Kito dalyko paprašys ${time(a.next)}.</p>` : row(pic(`plants/${p.id}/icon`, p.emoji), `Prašo: ${esc(p.name)} ×${a.n}`, `Turi ${Math.min(a.have, a.n)}/${a.n} · gausi ${a.karma} 💛`, btn('nbgive', 'Atnešti', { id }, 'small', a.have < a.n))) + '</div>';
    }).join('') + '<p class="note">Kaimynai augina savo sodus ir tada, kai žaidimas uždarytas. Kas 3 valandas pas juos atsiranda naujų darbų. Už pagalbą gauni karmos 💛 – ja keiti savo sodo stilių.</p>';
  };
  // Močiutės Aldonos krautuvėlė: jos veislės ir puošmenos – tik už gintarėlius
  U.nb_balionas = function () {
    const c = this.c, s = c.s, n = c.amb(), h = c.nb().ah, w = now(), left = h && h.d === Core.dayKey(w) ? h.q.length : 0, cost = o => btn('ambbuy', `🟠 ${o.amb}`, { k: o.growthTime ? 'seed' : 'deco', id: o.id }, 'small', n < o.amb);
    return `<div class="gran">${face('aldona', 92)}<div><b>🟠 ${n}</b><span>gintarėlių</span><i>„${pickOne(['Rinkis, vaikeli, viskas iš širdies!', 'Šitas veisles dar mano mama augino.', 'Gintarėlis prie gintarėlio – ir turi sodą kaip pasakoj!'])}“</i></div></div>`
      + '<h3>Kaip gauti gintarėlių</h3>' + row(emo('🔎'), 'Rask savo sode', left ? `Šiandien dar guli: ${left}` : 'Šiandien visi surinkti. Rytoj bus naujų!', left ? btn('ambfind', 'Rodyk', {}, 'small') : '<span class="okk">✔</span>') + row(emo('📜'), 'Įvykdyk turgaus užsakymą', '+1 už kiekvieną', btn('orders', 'Eiti ›', {}, 'small alt')) + row(emo('🎈'), 'Pamojuok skrendančiam balionui', 'Paliesk jį danguje – numes 1 arba 2') + row(emo('💛'), 'Padėk močiutei Aldonai', '+3, kai sutvarkai viską; +3 už dovaną', btn('nbvisit', 'Skristi', { id: 'aldona' }, 'small alt'))
      + '<h3>Močiutės sėklos · 5 vnt.</h3>' + c.D.plants.filter(p => p.amb).sort((a, b) => a.amb - b.amb).map(p => row(pic(`plants/${p.id}/icon`, p.emoji), esc(p.name), `Turi: ${s.inv['seed:' + p.id] || 0} · derlius ×${p.harvestYield}, 🪙 ${p.harvestValue}/vnt.`, cost(p))).join('')
      + '<h3>Močiutės puošmenos</h3>' + c.D.decorations.filter(d => d.amb).map(d => row(pic(`decorations/${d.id}/icon`, d.emoji), esc(d.name), s.inv['deco:' + d.id] ? `Sandėlyje ×${s.inv['deco:' + d.id]} – pastatyk per „Statyti“` : 'Tik pas močiutę', cost(d))).join('');
  };
  U.ambTake = function (q) { const w = this.g.world, [x, y] = q.split(',').map(Number); if (!this.c.ambTake(q)) return; w.burst(x, y, 'particles/sparkle', 10); w.dirty = true; this.g.save(); this.render(); };
  U.nb_radiniai = function () { // staigmenos ir pokštai mamos sode – kad rastų ir iš sąrašo
    const c = this.c, b = c.nb(), p = b.pr; return (b.sup || []).map(g => row(emo('🎁'), `Staigmena: ${NB[g.f].name}`, 'Guli tavo sode', btn('supopen', 'Atidaryti', { u: g.u }, 'small'))).join('') + (p ? row(emo(Core.PRANKS[p.k][0]), `Bambeklio pokštas: ${Core.PRANKS[p.k][1].toLowerCase()}`, `Liko: ${p.q.length} iš ${p.n} · paliesk jas sode`, btn('prfind', 'Rodyk', {}, 'small')) : '');
  };
  U.supOpen = function (u) { const c = this.c, g = c.nbOpen(u); if (!g) return; play('gift'); this.g.world.dirty = true; const N = NB[g.f], it = g.k === 'coins' ? `🪙 ${g.n}` : g.k === 'star' ? '⭐ 1' : g.k === 'deco' ? `${pic(`decorations/${g.id}/icon`, c.DEC[g.id].emoji)} ${esc(c.DEC[g.id].name)}` : `${pic(`plants/${g.id}/icon`, c.P[g.id].emoji)} ${esc(c.P[g.id].name)} – sėklos ×${g.n}`;
    this.modal(`<h2>🎁 Staigmena!</h2><div class="nbh">${face(g.f, 72)}<div><b>${N.name}</b><i>„${N.bad ? 'Čia NE nuo manęs. Suprasta?!' : pickOne(['Tegul diena būna šviesi!', 'Tau, geriausia kaimyne!', 'Pamačiau ir pagalvojau apie tave.'])}“</i></div></div><div class="lines"><div class="supi">${it}</div></div>`, [['Ačiū! 💛', '', null]]); this.g.save(); this.render(); };
  U.prClean = function (q) { const c = this.c, w = this.g.world, [x, y] = q.split(',').map(Number), k = c.nb().pr && c.nb().pr.k, r = c.nbClean(q); if (!r) return; play({ zole: 'dig', balos: 'splash', dazai: 'water', nykst: 'place' }[k]); w.burst(x, y, k === 'zole' ? 'particles/leaf' : 'particles/sparkle', 9); if (w.floatText) w.floatText(x, y, '+1 💛', 15); w.dirty = true; if (r.left) this.toast(`Liko: ${r.left}`); this.g.save(); this.render(); };
  const pickOne = L => L[Math.floor(Math.random() * L.length)], tp = U.tap; U.tap = function (h) { if (h && h.t === 'sup') return this.supOpen(h.u); if (h && h.t === 'prank') return this.prClean(h.q); if (h && h.t === 'amb') return this.ambTake(h.q); return tp.call(this, h); };
  // Darbų sąrašas – 2D vaizde ir kai 3D apsilankyti negalima
  U.v_kaimynas = function (o) {
    const c = this.c, w = now(), N = NB[o.id], g = c.nbGarden(o.id, w), J = c.nbJobs(o.id, w, g), K = Object.keys(J);
    return { title: `${N.gen} sodas`, html: `<div class="nbh">${face(o.id, 84)}<div><b>${N.name}</b><small>🏡 Sodo lygis ${g.s.level}</small><small>${K.length ? `Liko darbų: ${K.length}` : 'Viskas sutvarkyta! 🌟'}</small></div></div>`
      + (K.length ? K.map(k => { const j = J[k], b = g.s.beds[j.q], p = b && b.plant && c.P[b.plant]; return row(p ? pic(`plants/${p.id}/icon`, p.emoji) : emo(JOB[j.t][0]), JOB[j.t][1], p ? esc(p.name) : j.t === 'f' ? esc(c.B[j.q].name) : 'Prie takelio', btn('nbjob', 'Padėti', { id: o.id, k }, 'small')); }).join('') : '<p class="note">Naujų darbų atsiras už kelių valandų.</p>') + `<p>${btn('goto', '‹ Atgal', { to: 'kaimynai' }, 'alt small')}</p>` };
  };
  const QUICK = ['Labas! 👋', 'Kaip sekasi?', 'Padėk palaistyti 💧', 'Ką augini?', 'Ačiū! 💛'];
  U.v_laiskai = function (o) {
    const c = this.c, b = c.nb(), N = NB[o.id], L = b.msg.filter(m => m.w === o.id), t = $('#nb-txt'), v = t ? t.value : ''; if (b.n[o.id].un) { b.n[o.id].un = 0; this.saveSoon = 1; }
    this.chatN = o.id + L.length + !!b.re; setTimeout(() => { const e = $('#sh-body .chat'); if (e) e.scrollTop = 1e6; }, 0);
    return { title: N.name, html: `<div class="chat">${L.map(m => `<div class="${m.me ? 'me' : ''}">${m.me ? '' : face(o.id, 38)}<p class="raw">${esc(m.x)}<small>${time(m.t)}</small></p></div>`).join('') || '<p class="note">Dar nėra laiškų. Parašyk pirma!</p>'}${b.re && b.re.w === o.id ? `<div>${face(o.id, 38)}<p>rašo…</p></div>` : ''}</div>`
      + `<div class="rchips">${QUICK.map(x => btn('nbsend', x, { id: o.id, x }, 'small alt')).join('')}</div><form class="nbf" data-id="${o.id}"><input id="nb-txt" maxlength="200" autocomplete="off" placeholder="Rašyk čia…" aria-label="Laiškas" value="${esc(v)}">${btn('nbsend', 'Siųsti', { id: o.id })}</form>`
      + (this.g.world.vis ? '' : `<p>${btn('nbvisit', '🎈 Aplankyti', { id: o.id }, 'small')} ${btn('goto', '‹ Kaimynai', { to: 'kaimynai' }, 'alt small')}</p>`) };
  };

  // ---------- Stiliai ----------
  U.nb_stiliai = function () {
    const c = this.c, b = c.nb(), any = Object.values(b.on).some(Boolean);
    return '<p class="note">Padėk kaimynams, rink karmą 💛 ir perrenk savo sodą. Kas atrakinta – lieka visam laikui, keisti gali kada nori.</p>'
      + row(emo('🌿'), 'Įprastas sodas', any ? 'Grąžinti pradinę išvaizdą' : 'Dabar uždėtas', any ? btn('stset', 'Grąžinti', { p: '*', id: '' }, 'small alt') : '<span class="okk">✔</span>')
      + Object.values(ST).map(S => {
        const lock = c.goodLevel() < S.good, own = Object.keys(PARTS).filter(p => c.styleLv(S.id, p)), all = own.length > 1 && own.some(p => b.on[p] !== S.id);
        return `<div class="stc${lock ? ' lock' : ''} s-${S.id}"><h3>${S.emoji} ${S.name}</h3><small>${S.desc}</small>` + (lock ? `<p class="lk">🔒 Atsivers nuo ${S.good} gerumo lygio (dabar ${c.goodLevel()})</p>` : '<div class="sg">' + Object.entries(PARTS).map(([p, [e, n]]) => {
          const L = c.styleLv(S.id, p), on = b.on[p] === S.id, why = c.styleWhy(S.id, p), cost = L < 3 ? c.styleCost(S.id, p) : 0;
          return `<div class="${on ? 'on' : ''}"><b>${e} ${n}</b>${dots(L)}${!L ? '' : on ? '<span class="okk">✔ Uždėta</span>' : btn('stset', 'Uždėti', { p, id: S.id }, 'small alt')}${L >= 3 ? '' : why ? `<small>${why}</small>` : btn('stbuy', `${L ? '⬆' : ''} 💛 ${cost}`, { p, id: S.id }, 'small', b.karma < cost)}</div>`;
        }).join('') + '</div>' + (all ? `<p>${btn('stset', '✨ Uždėti viską', { p: '*', id: S.id }, 'alt')}</p>` : '')
          + (own.length ? c.D.decorations.filter(d => d.style === S.id).map(d => row(pic(`decorations/${d.id}/icon`, d.emoji), esc(d.name), `Papuošimas${c.s.inv['deco:' + d.id] ? ` · sandėlyje ×${c.s.inv['deco:' + d.id]}` : ''}`, btn('stdeco', `💛 ${d.karma}`, { id: d.id }, 'small', b.karma < d.karma))).join('') : '')) + '</div>';
      }).join('');
  };

  // ---------- Istorija ----------
  U.nb_istorija = function () {
    const c = this.c, b = c.nb(), q = c.tale(); if (!q) return ''; const p = c.questProgress(q), done = p[0] >= p[1], r = q.reward, T = Core.TALE, ch = [...new Set(T.map(t => t.chap))];
    return `<div class="tale"><small>${esc(q.chap)}</small><div class="nbh">${face(q.who, 84)}<div><b>${esc(q.title)}</b><i>„${esc(q.say)}“</i></div></div><p>${esc(q.text)}</p><div class="bar"><i style="width:${100 * p[0] / p[1]}%"></i></div><p>${p[0]}/${p[1]} · ${[r.coins && `🪙 ${r.coins}`, r.stars && `⭐ ${r.stars}`, r.xp && `XP ${r.xp}`, r.karma && `💛 ${r.karma}`].filter(Boolean).join(' · ')}</p>${done ? btn('claim', '🎁 Atsiimti', { id: q.id }) : btn('show', 'Rodyk', { id: q.id }, 'alt')}</div>`
      + row(emo('🏆'), `Sodo lygis: ${Core.RANKS[c.rank()]}`, q.endless ? 'Istorija tęsiasi: kas 5 užduotys – aukštesnis sodo lygis' : 'Kiekvienas baigtas skyrius pakelia sodo lygį ir padidina sandėlį')
      + '<h3>Skyriai</h3>' + ch.map(n => { const L = T.filter(t => t.chap === n), i0 = T.indexOf(L[0]), k = Math.max(0, Math.min(L.length, b.tale - i0)); return row(emo(k === L.length ? '✅' : k || b.tale === i0 ? '📖' : '🔒'), esc(n), k === L.length ? 'Baigta' : `${k}/${L.length}`, '', b.tale < i0); }).join('');
  };

  // ---------- Naujų pastatų mygtukai ir gerumo žvaigždės ----------
  const vp = U.v_pastatas; U.v_pastatas = function (o) {
    const v = vp.call(this, o), c = this.c, b = c.nb(), L = c.lv(o.id), id = o.id, day = Core.dayKey(now()); if (!L || c.s.level < 2) return v; let h = '';
    if (id === 'pastas') h += row(emo('📦'), 'Dienos siuntinys', b.post === day ? 'Šiandien jau atsiimtas' : 'Monetos ir sėklos', btn('parcel', 'Atsiimti', {}, 'small', b.post === day)) + c.nbIds().map(n => row(face(n, 48), `Laiškai: ${NB[n].name}`, b.n[n].un ? `Naujų: ${b.n[n].un}` : 'Parašyk, kaip sekasi', btn('nbchat', 'Atidaryti', { id: n }, 'small alt'))).join('');
    if (id === 'svetaine') h += c.nbIds().map(n => row(face(n, 48), NB[n].name, `Draugystė: ${c.nbFriend(n)} lygis`, btn('nbvisit', '🎈 Aplankyti', { id: n }, 'small'))).join('');
    if (id === 'lieptas') h += `<p>${btn('fish', '🎣 Žvejoti')}</p>` + row(pic('production/fish/icon', '🐟'), `Žuvys sandėlyje: ${c.s.inv.fish || 0}`, 'Patiekalus gamink Dirbtuvėse', '');
    if (id === 'rukykla') h += `<p>${btn('kitchen', '🐟 Gaminti iš žuvies')}</p>`;
    if (id === 'studija') h += `<p>${btn('goto2', '🎨 Keisti sodo stilių', { to: 'kaimynai', tab: 'stiliai' })}</p>`;
    if (id === 'observatorija') { const w = now(), wait = b.wx && w < b.wx.cd; h += row(emo('🌠'), 'Noras žvaigždei', b.wish === day ? 'Šiandien jau sugalvojai. Kitas – rytoj' : 'Kartą per dieną – maža staigmena', btn('wish', 'Sugalvoti', {}, 'small', b.wish === day)) + `<h3>Kokio oro nori?</h3>${wait ? `<p class="note">Observatorija ilsisi iki ${time(b.wx.cd)}.</p>` : ''}<div class="rchips">` + Object.entries(Core.WX).map(([k, x]) => btn('wxset', `${x.e} ${x.n}`, { id: k }, 'alt', wait)).join('') + '</div>'; }
    const n = c.star(id); h += row(emo('🌟'), `Gerumo žvaigždės ${dots(n)}`, n < 3 ? 'Kiekviena žvaigždė pagerina pastato naudą ir spindi virš stogo' : 'Visos trys žvaigždės – nuostabu!', n < 3 ? btn('starbuy', `💛 ${c.starCost(id)}`, { id }, 'small', b.karma < c.starCost(id)) : '');
    v.html = v.html.replace(/(<p><button class="btn alt small" data-act="bmove")/, h + '$1'); v.html = `<div class="pst">${v.html}</div>`; return v;
  };

  // ---------- Veiksmai ----------
  const act = U.act; U.act = function (a, d, el) {
    const c = this.c, g = this.g, w = g.world, done = r => { if (r) g.save(); this.render(); return r; };
    switch (a) {
      case 'ambbuy': { if (!c.buyAmb(d.k, d.id)) return; play('coin'); if (d.k === 'deco') { this.close(); return g.save(), this.startPlace({ kind: 'deco', id: d.id }); } this.toast(`${c.P[d.id].name}: +5 sėklos 🌱`); this.g.save(); return this.render(); }
      case 'ambfind': { const h = c.nb().ah; if (!h || !h.q.length) return; const [x, y] = h.q[0].split(',').map(Number); if (!w.terr) return this.ambTake(h.q[0]); this.close(); return w.focus(x + .5, y + .5, Math.max(w.cam.z, 1.5)); }
      case 'orders': return this.open('parduotuve', { bid: 'turgelis', tab: 'uzsakymai' });
      case 'supopen': return this.supOpen(d.u);
      case 'prfind': { const p = c.nb().pr; if (!p) return; const [x, y] = p.q[0].split(',').map(Number); this.close(); if (!w.terr) return this.prClean(p.q[0]); return w.focus(x + .5, y + .5, Math.max(w.cam.z, 1.3)); }
      case 'nbvisit': c.nbVisit(d.id, now()); g.save(); if (w.visit) { this.close(); return w.visit(d.id); } return this.open('kaimynas', { id: d.id });
      case 'nbchat': return this.open('laiskai', { id: d.id });
      case 'nbsend': { const t = $('#nb-txt'), x = d.x || (t ? t.value : ''); if (!c.nbWrite(d.id, x, now())) return; if (!d.x && t) t.value = ''; play('ui'); return done(true); }
      case 'nbgive': return done(c.nbGive(d.id, now()));
      case 'nbjob': { const W = now(), r = c.nbHelp(d.id, d.k, W, c.nbGarden(d.id, W)); if (r) { play('bell'); this.toast(`+${r.gain} 💛${r.all ? ' · Viskas sutvarkyta! +5 💛 🌟' : ''}`); } return done(r); }
      case 'stbuy': if (c.s.nb && c.buyStyle(d.id, d.p)) play('fanfare'); return done(true);
      case 'stset': for (const p of d.p === '*' ? Object.keys(PARTS) : [d.p]) if (!d.id || c.styleLv(d.id, p)) c.setStyle(p, d.id); return done(true);
      case 'stdeco': if (c.buyStyleDeco(d.id)) { g.save(); this.startPlace({ kind: 'deco', id: d.id }); } else this.render(); return;
      case 'starbuy': if (c.buyStar(d.id)) play('fanfare'); return done(true);
      case 'upbuy': if (c.buyUp(d.id)) play('fanfare'); return done(true);
      case 'parcel': { const r = c.parcel(now()); if (r) { play('gift'); this.modal(`<h2>📦 Siuntinys!</h2><div class="lines"><div>🪙 ${r.coins}</div><div>${c.P[r.seed].emoji} ${esc(c.P[r.seed].name)} – sėklos ×${r.n}</div></div>`, [['Ačiū!', '', null]]); } return done(r); }
      case 'wish': { const r = c.wish(now()); if (r) { play('fanfare'); this.modal(`<h2>🌠 Krito žvaigždė!</h2><p>Noras išgirstas. O dabar – maža staigmena:</p><div class="lines"><div>${r.karma ? `💛 ${r.karma} karmos` : r.coins ? `🪙 ${r.coins}` : '⭐ 1 žvaigždutė'}</div></div>`, [['Kaip gražu!', '', null]]); } return done(r); }
      case 'wxset': return done(c.setWeather(d.id, now()));
      case 'kitchen': this.rf = 'visi'; for (const r of c.D.recipes.recipes) if (/^fish_/.test(r.out)) this.rf = r.cat; return this.open('pastatas', { id: 'dirbtuves' });
      case 'goto2': return this.open(d.to, { tab: d.tab });
      case 'fish': return this.fishing();
      case 'show': { const t = c.tale(); if (t && t.id === d.id) return this.showStep(t); }
    }
    return act.call(this, a, d, el);
  };
  document.addEventListener('submit', e => { if (e.target.matches('.nbf')) { e.preventDefault(); window.SodasGame.ui.act('nbsend', { id: e.target.dataset.id }); } });
  const ss = U.showStep; U.showStep = function (q) { // „Rodyk“ kaimynų istorijai
    const g = q.goal, [t, at] = g.t.split('@'), c = this.c, w = this.g.world; if (!/^[ne]_\d/.test(q.id)) return ss.call(this, q);
    const to = { nbvisit: 1, help: 1, helpk: 1, helpall: 1, give: 1, good: 1, karma: 1 }[t] ? ['kaimynai', { tab: 'kaimynai' }] : { style: 1, styleon: 1 }[t] ? ['kaimynai', { tab: 'stiliai' }] : t === 'nbwrite' ? ['laiskai', { id: 'aldona' }] : null, b = { fish: 'lieptas', wx: 'observatorija', wish: 'observatorija', fishfood: 'dirbtuves' }[t];
    if (to) return this.open(...to); if (b) { const s = c.s.buildings[b]; this.close(); w.focus(s.x + .5, s.y + .5, Math.max(w.cam.z, 1)); return t === 'fishfood' ? this.act('kitchen', {}) : this.open('pastatas', { id: b }); }
    if (t === 'star') return this.open('statyti', { tab: 'pastatai' });
    if (t === 'visit' || at) { this.close(); w.fitZone(at || g.id); if (c.visit(at || g.id)) this.g.save(); if (t === 'dig') this.setTool('dig'); return; }
    return ss.call(this, q);
  };
  U.ringModal = function (id) { // pasaulio sala: ką duoda, ko reikia, atverti
    const c = this.c, I = c.Z[id], [k, v, so, se] = Core.RING[id], why = c.ringWhy(id), L = c.ringLv(id), n = c.s.cnt['harvest@' + id + ':any'] || 0, nx = Core.RSTEP[L], R = I.ring, ok = b => b ? '✔' : '🔒';
    this.modal(`${A.has(I.img) ? `<img class="hero" src="${A.url(I.img)}" alt="">` : ''}<h2>🌍 ${esc(I.name)}</h2><p>${esc(I.desc)}</p><div class="lines"><div>${se} <b>${so}</b> – ${c.perkText(k, v * Math.max(1, L))}${L ? ` (${L}/3 lygis)` : ''}</div>`
      + (c.s.zones[id] ? `<div>${nx ? `Nuimk čia derliaus: ${Math.min(n, nx)}/${nx} – premija padidės` : 'Premija didžiausia 🌟'}</div>` : `<div>${ok(c.s.zones[R.f])} Kelias per: ${esc(c.Z[R.f].name)}<br>${ok(c.s.level >= R.lv)} ${R.lv} sodo lygis<br>${ok(c.s.coins >= R.cost)} 🪙 ${R.cost}</div>`) + '</div>',
      c.s.zones[id] ? [['Gerai', '', null]] : why ? [['Gerai', '', null]] : [['Tiesti tiltą', '', () => { if (c.openRing(id)) this.g.save(); }], ['Vėliau', 'gray', null]]);
  };
  U.st_patob = function () { // sodo patobulinimai
    const c = this.c; return '<p class="note">Šie patobulinimai veikia visą sodą ir lieka visam laikui.</p>' + Object.entries(Core.UPGR).map(([id, [n, e, k, v, , t]]) => { const L = c.upLv(id), need = 1 + L * 4, cost = L < 5 ? c.upCost(id) : 0; return row(emo(e), `${n} ${dots(L, 5)}`, L < 5 ? `Bus: ${c.perkText(k, v * (L + 1))}` : c.perkText(k, v * L), L >= 5 ? '<span class="okk">✔ Viskas</span>' : c.s.level < need ? `<span class="btn gray small">🔒 Lv. ${need}</span>` : btn('upbuy', `${L ? '⬆' : ''} 🪙 ${cost}`, { id }, 'small', c.s.coins < cost), c.s.level < need); }).join('');
  };
  const vs = U.v_statyti; U.v_statyti = function (o, tab) { const v = vs.call(this, o, tab === 'patob' ? null : tab); v.tabs = [...v.tabs.slice(0, 1), ['patob', '🌟 Patobulinimai'], ...v.tabs.slice(1)]; if (tab === 'patob') v.html = this.st_patob(); return v; };
  const im = U.islandModal; U.islandModal = function (id) { // istorijos sala: kiek liko
    const c = this.c, I = c.Z[id]; if (I.ring) return this.ringModal(id); if (!I.nb) return im.call(this, id); const q = c.tale(), n = q ? Core.TALE.findIndex(t => t.opens === id) - c.nb().tale + 1 : 0, p = q && c.questProgress(q);
    this.modal(`<h2>🔒 ${esc(I.name)}</h2><p>${esc(I.desc)}</p><div class="lines"><div>${q ? `Ši sala atsivers kaimynų istorijoje. Liko užduočių: <b>${n}</b><br>Dabar: <b>${esc(q.title)}</b> (${p[0]}/${p[1]})<br><small>${esc(q.text)}</small>` : 'Kaimynų istorija prasidės nuo 2 sodo lygio.'}</div></div>`, q ? [['Rodyk', 'alt', () => this.showStep(q)], ['Gerai', '', null]] : [['Gerai', '', null]]);
  };

  // ---------- Įvykiai ----------
  const ev = U.event; U.event = function (e) {
    const c = this.c, w = this.g.world;
    switch (e.type) {
      case 'good': play('fanfare'); this.modal(`<h2>💛 ${e.level} gerumo lygis!</h2><p>Tavo geras vardas sklinda po visas salas.</p>${e.styles.length ? '<div class="lines">' + e.styles.map(i => `<div>${ST[i].emoji} Atsivėrė stilius: <b>${ST[i].name}</b></div>`).join('') + '</div>' : ''}`, e.styles.length ? [['Žiūrėti stilius', 'alt', () => this.open('kaimynai', { tab: 'stiliai' })], ['Puiku!', '', null]] : [['Puiku!', '', null]]); this.g.save(); break;
      case 'nbgive': play('gift'); this.toast(`${NB[e.id].name} labai apsidžiaugė! +${e.karma} 💛`); break;
      case 'amb': play('coin'); this.toast(`+${e.n} 🟠 ${e.n > 1 ? 'gintarėliai' : 'gintarėlis'}`); w.dirty = true; this.saveSoon = 1; break;
      case 'ambday': w.dirty = true; this.saveSoon = 1; break;
      case 'prank': w.dirty = true; this.note(`🎩 Bambeklis iškrėtė pokštą: ${Core.PRANKS[e.k][1].toLowerCase()}! Paliesk ir sutvarkyk.`); play('ui'); this.saveSoon = 1; break;
      case 'prankdone': play('fanfare'); this.toast(`Viskas švaru! +4 💛 · 🪙 ${e.coins}`, 4000); break;
      case 'nbleave': w.dirty = true; this.saveSoon = 1; break;
      case 'nbmsg': if (this.cur && this.cur.name === 'laiskai' && this.cur.opts.id === e.id) this.render(); else this.note(`💌 ${NB[e.id].name}: ${e.x}`); play('ui'); this.saveSoon = 1; break;
      case 'style': w.dirty = true; if (e.lv) this.toast(`${ST[e.id].emoji} ${ST[e.id].name}: ${PARTS[e.part][1].toLowerCase()} – ${e.lv} lygis ✨`); break;
      case 'star': { const b = c.s.buildings[e.id]; w.burst(b.x, b.y, 'particles/sparkle', 10); this.toast(`${c.B[e.id].name}: gerumo žvaigždė ${e.n}/3 🌟`); break; }
      case 'perk': this.toast(`${Core.UPGR[e.id][1]} ${Core.UPGR[e.id][0]}: ${e.n} lygis!`); break;
      case 'ringup': play('fanfare'); this.note(`${Core.RING[e.id][3]} ${c.Z[e.id].name}: premija padidėjo iki ${e.n} lygio!`); break;
      case 'lucky': this.toast(e.star ? '🍀 Laimė! +1 ⭐' : `🌱 Dosni žemė: +1 ${c.P[e.item].name}`); break;
      case 'wxset': this.wxId = null; this.toast(`${Core.WX[e.id].e} ${Core.WX[e.id].n} – kaip prašei!`); break;
      case 'rank': this.modal(`<h2>🏆 Naujas sodo lygis!</h2><p>Tavo sodas dabar – <b>${Core.RANKS[e.r]}</b>.</p><div class="lines"><div>📦 Sandėlis didesnis: +10 vietų</div></div>`, [['Valio!', '', null]]); break;
      case 'nbfin': this.modal(`<h2>🎆 Trijų sodų šventė!</h2><div class="lines"><div class="say">${face('aldona', 48)}<span><b>Aldona:</b> Nuo šiol mes – viena šeima!</span></div><div class="say">${face('jonas', 48)}<span><b>Jonas:</b> O darbų sode visada bus. Ir gerai!</span></div></div><p>Istorija tęsiasi: gausi vis naujų užduočių, o sodas augs iki <b>${Core.RANKS[Core.RANKS.length - 1]}</b>.</p>`, [['Valio!', '', () => typeof w.finale === 'function' && w.finale()]]); break;
    }
    return ev.call(this, e);
  };
  const up = U.update; U.update = function () {
    up.call(this); const c = this.c, t = now(); if (t - (this.nbT || 0) > 1000) { this.nbT = t; c.nbTick(t); this.look2(); if (this.cur && this.cur.name === 'laiskai' && this.chatN !== this.cur.opts.id + c.nb().msg.filter(m => m.w === this.cur.opts.id).length + !!c.nb().re) this.render(); }
    const b = c.nb(), n = c.s.level < 2 ? 0 : c.nbIds().reduce((a, i) => a + b.n[i].un, 0), e = $('#nb-badge'); e.textContent = n; e.classList.toggle('hidden', !n); $('#b-nb').classList.toggle('hidden', c.s.level < 2);
  };
  // Stiliai 2D vaizde (3D juos piešia 3d/stiliai3d.js)
  const HUE = { r50: ['#6fd8b4', '#f2665f', '#ff9fb4', '#2fbdb4'], r90: ['#a878ff', '#ff4a9c', '#ffd21f', '#2b7cf0'], saldu: ['#ff9fd0', '#ff74ab', '#b79ef5', '#f183b0'], cyber: ['#3fdcd4', '#7a70ff', '#22cfe8', '#1c8cf0'], jap: ['#d9b35a', '#d8412f', '#f08ab0', '#3f9f9a'], space: ['#a084ff', '#7a58ff', '#4fb4ff', '#5a55ea'] };
  U.look2 = function () { const c = this.c, w = this.g.world; if (w.visit) return; const t = {}; ['isl', 'bld', 'dec', 'wat'].forEach((p, i) => { const L = c.look(p); if (L) t[p] = [HUE[L.id][i], [0, .42, .6, .75][L.l]]; }); const k = JSON.stringify(t); if (k === (this.l2 || '{}')) return; this.l2 = k; A.setTint(t); w.terrain = w.ic = w.gp = w.wk = null; w.gc = {}; w.lay = {}; w.dirty = true; };
  const op = U.open; U.open = function (name, o) { if (this.g.world.vis && !['laiskai', 'statistika'].includes(name)) return; return op.call(this, name, o); }; // svečiuose – tik laiškai

  // ---------- Žvejyba: plūdė supasi; kai pasineria – traukti ----------
  U.fishing = function () {
    if ($('#fishing')) return; this.close(); const c = this.c, el = document.createElement('div'); el.id = 'fishing'; el.innerHTML = `<div class="fw"><i class="rip"></i><i class="rip b"></i><div class="bob"><i></i></div><div class="got"></div></div><p class="ft">Lauk… Kai plūdė pasiners – spausk!</p><div class="fb"><button class="btn big" data-f="pull">🎣 Traukti!</button><button class="btn alt" data-f="end">Baigti</button></div><b class="fn">🐟 ${c.s.inv.fish || 0}</b>`; document.body.appendChild(el);
    const T = t => { el.querySelector('.ft').textContent = t; }, bob = el.querySelector('.bob'), got = el.querySelector('.got'); let st = 'wait', tm = 0;
    const cast = () => { st = 'wait'; got.innerHTML = ''; el.className = 'cast'; T('Lauk… Kai plūdė pasiners – spausk!'); tm = setTimeout(() => { st = 'bite'; el.className = 'bite'; play('splash'); navigator.vibrate && navigator.vibrate(60); T('KIMBA! Trauk!'); tm = setTimeout(() => { st = 'pause'; el.className = 'miss'; T('Pabėgo… Nieko, tuoj vėl kibs.'); tm = setTimeout(cast, 1600); }, 2600); }, 2200 + Math.random() * 3600); }; // 2,6 s – ramiai suspėti
    el.addEventListener('click', e => { const f = e.target.closest('[data-f]'); if (f && f.dataset.f === 'end') { clearTimeout(tm); el.remove(); this.g.save(); return; } if (!f && !e.target.closest('.fw')) return;
      if (st === 'bite') { clearTimeout(tm); st = 'pause'; const n = c.fish(true); el.className = 'catch'; if (!n) { T('Sandėlis pilnas – parduok ką nors.'); return; } play('harvest'); got.innerHTML = Array.from({ length: n }, () => pic('production/fish/icon', '🐟')).join(''); T(n > 1 ? `Oho! Pagavai ${n} žuvis!` : 'Pagavai žuvį! 🎉'); el.querySelector('.fn').textContent = '🐟 ' + (c.s.inv.fish || 0); this.g.save(); tm = setTimeout(cast, 2000); }
      else if (st === 'wait') { T('Dar anksti – palauk, kol pasiners.'); } });
    cast();
  };
})();
