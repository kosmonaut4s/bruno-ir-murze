// Oberfläche: Kopfzeile, Navigation, Bottom-Sheets, Tipp-Aktionen, Rückmeldungen. Alle Spieltexte auf Litauisch.
(function () {
  'use strict';
  const A = window.SodasAssets, $ = s => document.querySelector(s), fmtT = window.SodasWorld.fmtT;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => Math.floor(n).toLocaleString('lt-LT');
  // 2026-12-09: dažniausi jaustukai languose -> ChatGPT piktogramos ui/ic (tik tekste, ne žymų atributuose)
  const EI = { '🪙': 'coin', '🔒': 'lock', '🌱': 'sprout', '✔': 'check', '✅': 'check', '⭐': 'star', '🌴': 'island', '💧': 'drop', '🧺': 'basket', '✋': 'tap', '❤': 'heart', '📦': 'crate', '🧪': 'fert', '⛏': 'pick', '🎉': 'party', '🍯': 'honey', '⏱': 'timer', '🪵': 'logs', '🌿': 'leaf', '🏠': 'house', '🏡': 'house', '🛠': 'tools', '✨': 'dust', '💛': 'karma', '🟠': 'amber', '💎': 'credit', '📜': 'scroll', '☀': 'sun', '🎁': 'gift', '🪩': 'disco', '🎥': 'kamera', '🐾': 'eiti', '⬇': 'zemyn', '🥚': 'kiausinis', '🎪': 'palapine' };
  const EIRX = new RegExp('(<[^>]*>)|(' + Object.keys(EI).join('|') + ')️?', 'gu');
  const eic = h => String(h).replace(EIRX, (m, tag, e) => tag || (A.has('ui/ic/' + EI[e]) ? `<img class="ei" src="${A.url('ui/ic/' + EI[e])}" alt="${e}">` : m));
  const ic = (id, emoji) => A.has(id) ? `<img src="${A.url(id)}" alt="">` : `<span class="emo">${emoji || '❔'}</span>`;
  const RARE = window.SodasCore.RARE, star = r => '★'.repeat(RARE[r].s), rrb = r => `<span class="rrb r-${r}">${star(r)} ${RARE[r].n}</span>`; // retumo ženkliukas
  // augintinio portretas: pirmas idle kadras, apkirptas per <img> (telefonas ignoruoja santykinius url() CSS kintamuosiuose)
  const port = (who, box) => { if (A.has('ui/kaimynai/' + who)) return `<img class="nbp" style="width:${box}px;height:${box}px" src="${A.url('ui/kaimynai/' + who)}" alt="">`; const r = A.reg[`characters/${who}/idle`], f = r && r.fr; if (!f) return `<span class="emo">${who === 'bruno' ? '🐶' : '🐱'}</span>`;
    const k = box / Math.max(f.fw, f.fh), h = Math.round(f.fh * k); return `<span class="pt" style="width:${Math.round(f.fw * k)}px;height:${h}px"><img src="${r.f}" alt="" style="width:${Math.round(r.w * k)}px;height:${h}px"></span>`; };
  const QIMG = { q_butelis: ['ui/story/bottle', 'ui/story/map_a'] }; // užduoties radinio paveikslai lange

  function UI(g) {
    this.g = g; this.c = g.core; this.cur = null; this.moveMode = false; this.last = 0;
    document.querySelectorAll('img[data-asset]').forEach(im => { const u = A.url(im.dataset.asset); if (u) im.src = u; else im.remove(); });
    document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => this.open(b.dataset.open)));
    { let n = 0, t0 = 0; const L = document.querySelector('.tb-lvl'); if (L) L.addEventListener('click', () => { const t = Date.now(); n = t - t0 < 600 ? n + 1 : 1; t0 = t; if (n >= 5) { n = 0; setTimeout(() => this.open('admin'), 0); } }); } // admin: 5 greiti bakstelėjimai į lygio ženklelį
    $('#sh-close').onclick = () => this.close();
    $('#sh-body').insertAdjacentHTML('beforebegin', '<div id="sh-top"></div>'); $('#sh-body').insertAdjacentHTML('afterend', '<div id="sh-foot"></div>'); // neslenkančios kortelės dalys
    for (const q of ['#sh-top', '#sh-body', '#sh-foot']) $(q).addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) this.act(b.dataset.act, b.dataset, b); });
    $('#sh-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b && this.cur) { this.cur.tab = b.dataset.tab; this.render(); } });
    $('#p-collect').onclick = () => { const n = this.c.collectAll(); if (n) this.toast('Surinkta! 🧺'); this.g.save(); };
    $('#pb-flip').onclick = () => { this.g.world.place.flip = !this.g.world.place.flip; };
    const rot = $('#pb-range'), turn = r => { const p = this.g.world.place; if (!p) return; r = (r % 360 + 360) % 360; const m = Math.round(r / 90) * 90; p.r = (Math.abs(r - m) < 5 ? m : r) % 360; rot.value = (360 - p.r) % 360; }; // prie tiesių kampų prilimpa
    rot.oninput = () => turn(360 - rot.value); $('#pb-l').onclick = () => turn(Math.round(this.g.world.place.r / 15) * 15 + 15); $('#pb-r').onclick = () => turn(Math.round(this.g.world.place.r / 15) * 15 - 15);
    $('#pb-no').onclick = () => this.endPlace();
    $('#pb-ok').onclick = () => this.confirmPlace();
    $('#pb-store').onclick = () => { const p = this.g.world.place; if (p.uid && !p.uid.startsWith('b:')) { this.c.storeDeco(p.uid); this.toast('Padėta į sandėlį'); } this.endPlace(); };
    $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') this.closeModal(); });
    $('#b-dig').onclick = () => this.setTool('dig');
    $('#hud').addEventListener('click', e => { const b = e.target.closest('[data-cur]'); if (b) this.toast(`${b.dataset.cur}: ${num(this.purse()[b.querySelector('b').id])} – ${b.dataset.tip}`); });
    $('#tb-cost').textContent = window.SodasCore.DIG_COST; // tikslią kainą įrašo setTool ir kasimas
    $('#toolbar').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) this.setTool(this.g.world.tool === b.dataset.tool ? null : b.dataset.tool); }); // aktyvų dar kartą – išjungia
    $('#tb-done').onclick = () => this.endTool();
  }

  // ---------- Kopfzeile, laufend ----------
  UI.prototype.purse = function () { const c = this.c; return { 'h-coins': c.s.coins, 'h-stars': c.s.stars, 'h-dust': c.dust(), 'h-karma': Math.floor(c.nb().karma), 'h-amb': c.amb(), 'h-credits': c.credits() }; }; // visos mamos valiutos viršuje
  UI.prototype.update = function () {
    const c = this.c, s = c.s;
    $('#h-lvl').textContent = s.level;
    $('#h-xp').style.setProperty('--p', Math.min(1, s.xp / c.need(s.level))); $('#h-xpt').textContent = `${num(s.xp)} / ${num(c.need(s.level))} XP`;
    for (const [e, v] of Object.entries(this.purse())) { const t = v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace('.', ',') + ' mln' : num(v), b = $('#' + e); if (b.textContent !== t) { b.textContent = t; b.style.setProperty('--n', t.length); } } // --n – skaitmenų kiekis: šriftas mažėja, kad didelis skaičius tilptų rėmelyje
    const st = c.stored(), cap = c.capacity();
    const sb = $('#h-store'), sl = `${st}/${cap}`; if (sb.textContent !== sl) { sb.textContent = sl; sb.style.setProperty('--n', sl.length); } $('#p-store').classList.toggle('full', st >= cap);
    const ready = c.readyBeds().length + (c.honey() >= 1 ? 1 : 0) + c.makers().filter(id => c.stock(id) >= 1).length + (s.craft && s.gt >= s.craft.t0 + s.craft.dur ? 1 : 0);
    $('#p-collect').classList.toggle('hidden', ready < 2);
    $('#p-collect').textContent = `🧺 Surinkti viską (${ready})`;
    const open = c.questOpen().filter(e => !e.claimed), q = open.find(e => e.p[0] >= e.p[1]) || open[0];
    if (q) {
      $('#q-title').textContent = q.p[0] >= q.p[1] ? '✔ Atsiimk apdovanojimą!' : { story: 'Pagrindinė užduotis', tale: 'Kaimynų istorija', island: 'Salų užduotis', daily: 'Dienos užduotis', weekly: 'Savaitės užduotis' }[q.kind];
      $('#q-name').textContent = q.q.title; $('#q-bar').style.width = (100 * q.p[0] / q.p[1]) + '%'; $('#q-count').textContent = q.p[0] + '/' + q.p[1];
      $('#quest').classList.toggle('done', q.p[0] >= q.p[1]);
    } else { $('#q-title').textContent = 'Visos užduotys atliktos ✔'; $('#q-name').textContent = 'Naujos – rytoj'; $('#q-bar').style.width = '100%'; $('#q-count').textContent = ''; $('#quest').classList.remove('done'); } // visos atsiimtos – ne senas „Atsiimk“
    const badge = c.questsDone().length + c.collections().filter(e => e.done && !e.claimed).length;
    $('#n-badge').textContent = badge; $('#n-badge').classList.toggle('hidden', !badge);
    const now = performance.now();
    if (this.cur && now - this.last > 1000 && ['pastatas', 'gyvunai'].includes(this.cur.name)) this.render();
    if (this.cur && this.cur.name === 'lysve') { const o = this.cur.opts.bed, b = s.beds[o.x + ',' + o.y]; if (!b || !b.plant || c.progress(b) >= 1) this.close(); } // užaugo – kortelė užsidaro (ne perpiešiama: mygtukai po pirštu nesikeičia)
    if (this.g.world.place) { const p = this.g.world.place; $('#pb-text').textContent = !p.ok ? '🚫 ' + (p.why || 'Čia užimta – tempk kitur') : p.join ? '🔗 Čia susijungs su kita lysve' : 'Tempk pirštu kur nori ir spausk „Padėti“'; }
    if (!this.g.world.painting) { this.noCoins = 0; if (this.saveSoon) { this.saveSoon = 0; this.g.save(); } } // sodo darbai: išsaugoma pakėlus pirštą, ne už kiekvieną langelį
  };

  // ---------- Sheets ----------
  UI.prototype.peek = function (x, y) { // atidaryta kortelė neuždengia paliesto augalo: kamera pakyla
    const w = this.g.world, p = window.SodasWorld.iso(x + .5, y + .5), s = w.worldToScreen(p.x, p.y), top = $('#sheet').getBoundingClientRect().top - w.cv.getBoundingClientRect().top;
    if (s.y > top - 25) { w.cam.y += (s.y - (top - 40)) / w.cam.z; w.clamp(); w.dirty = true; }
  };
  UI.prototype.open = function (name, opts) {
    if (name === 'sodas') { this.close(); return; }
    if (this.g.world.place) this.endPlace();
    this.endTool();
    this.cur = { name, opts: opts || {}, tab: (opts && opts.tab) || null };
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.open === name));
    $('#sheet').classList.remove('hidden');
    $('#sh-body').scrollTop = 0;
    this.render();
  };
  UI.prototype.close = function () {
    this.cur = null; $('#sheet').classList.add('hidden');
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.open === 'sodas'));
  };
  UI.prototype.render = function () {
    if (!this.cur) return;
    const v = this['v_' + this.cur.name];
    const out = v.call(this, this.cur.opts);
    const tabs = out.tabs || [];
    if (tabs.length && !this.cur.tab) this.cur.tab = tabs[0][0];
    $('#sh-title').textContent = out.title;
    if (out.icon && A.has(out.icon)) $('#sh-title').insertAdjacentHTML('afterbegin', `<img class="ei" src="${A.url(out.icon)}" alt=""> `); // tikra augalo piktograma vietoj jaustuko
    $('#sh-tabs').innerHTML = tabs.map(([k, t]) => `<button data-tab="${k}" class="${k === this.cur.tab ? 'on' : ''}">${A.has('ui/tab/' + k) ? `<img src="${A.url('ui/tab/' + k)}" alt="">` : ''}<span>${eic(t)}</span></button>`).join('');
    const body = $('#sh-body'), sc = body.scrollTop, focus = document.activeElement && document.activeElement.id;
    const t = out.tabs && v.call(this, this.cur.opts, this.cur.tab); if (t && t.title && t.title !== out.title) $('#sh-title').textContent = t.title; // kortelė gali turėti savo pavadinimą
    body.innerHTML = eic(t ? t.html : out.html); $('#sh-top').innerHTML = eic(out.top || ''); $('#sh-foot').innerHTML = eic(out.foot || ''); $('#sheet').classList.toggle('sow', !!out.foot);
    body.scrollTop = sc; this.fillGrow();
    if (focus === 'inv-q') { const i = $('#inv-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    this.last = performance.now();
  };
  const row = (ico, title, sub, right, dim) => `<div class="row${dim ? ' dim' : ''}"><div class="ico">${ico}</div><div class="txt"><b>${title}</b><small>${sub}</small></div>${right || ''}</div>`;
  const RCAT = [['visi', 'Visi'], ['galiu', '✅ Galiu gaminti'], ['saldu', '🍯 Saldumynai'], ['kepiniai', '🥧 Kepiniai'], ['gerimai', '🧃 Gėrimai'], ['virtuve', '🥗 Virtuvė'], ['geles', '💐 Gėlės'], ['ukis', '🧀 Ūkis']]; // dirbtuvių filtrai
  const btn = (act, label, data, cls, dis) => `<button class="btn ${cls || ''}" data-act="${act}" ${Object.entries(data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} ${dis ? 'disabled' : ''}>${label}</button>`;
  const cats = list => window.SodasCore.CATS.map(([id, t]) => [t, list.filter(p => window.SodasCore.catOf(p) === id)]).filter(g => g[1].length); // [[antraštė, augalai], …] be tuščių grupių

  const fxT = p => { if (p.mg) return `<br><b>✨ ${window.SodasCore.prototype.perkText(p.mg.k, p.mg.v)}</b>`; const F = p.fx && window.SodasCore.FX[p.fx]; return F ? `<br><b>${F.emoji} ${F.txt}</b>` : ''; }; // augalo funkcija (Core.FX)
  const chip = (e, t, k) => `<span class="ch ${k || ''}">${e} ${t}</span>`, rar = p => p.mg ? window.SodasCore.TIER[p.mg.t].n : RARE[p.rarity].n;
  UI.prototype.byRare = function (list, fn) { // skiltys pagal retumą: viršuje mygtukai, po jais – grupės nuo paprastų iki deimantinių
    const K = Object.keys(RARE).filter(r => list.some(x => x.rarity === r)), f = K.includes(this.rf) ? this.rf : '', b = (r, t) => `<button data-act="rfilter" data-f="${r}" class="r-${r || 'all'}${r === f ? ' on' : ''}" aria-pressed="${r === f}">${t}</button>`;
    return (K.length > 1 ? `<div class="rrf">${b('', 'Visi')}${K.map(r => b(r, `<i>${star(r)}</i>${RARE[r].p}`)).join('')}</div>` : '') + K.filter(r => !f || r === f).map(r => { const L = list.filter(x => x.rarity === r); return `<h3 class="rrh r-${r}"><i>${star(r)}</i> ${RARE[r].p} · ${L.length}</h3>` + L.map(fn).join(''); }).join('');
  };
  const STG = ['Pasodinta', 'Dygsta', 'Auga', 'Derlius!'];
  const stages = (p, now, sm) => `<div class="stg${sm ? ' sm' : ''}" data-grow="${p.id}">` + STG.map((t, i) => `<div class="${i < now ? 'ok' : i === now ? 'now' : ''}"><img src="${A.url(`plants/${p.id}/stage${i + 1}`)}" alt=""><small>${t}</small></div>`).join('') + '</div>'; // 3D sode paveikslus pakeičia tikri modeliai (fillGrow)
  UI.prototype.icons = function () { const S = this.c.s.settings; S.noicons = !S.noicons; this.g.applySettings(); this.g.save(); this.toast(S.noicons ? 'Augalų ženkleliai paslėpti. Paspausk „Ženklai“ dar kartą, ir vėl matysis' : 'Augalų ženkleliai vėl rodomi'); }; // visose salose; įrašoma
  UI.prototype.fillGrow = function () { const w = this.g.world; if (!w.growth) return; document.querySelectorAll('#sh-body [data-grow]').forEach(e => w.growth(e.dataset.grow).then(L => e.querySelectorAll('img').forEach((m, i) => { m.src = L[i]; })).catch(() => { })); };
  // ---------- Sodinimo langelis: viršuje visos kategorijos, viduryje augalai plytelėmis, apačioje – pasirinktas augalas ir „Sodinti“ ----------
  const T1 = t => t < 90 ? Math.round(t) + ' sek.' : t < 5400 ? Math.round(t / 60) + ' min.' : fmtT(t); // „48 min.“, ne „48:05“
  const CAT_PIC = { vaisiai: 'tree_apple', geles: 'flower_tulip', darzoves: 'veg_carrot', miskas: 'forest_mushroom', zoleles: 'herb_mint', grudai: 'grain_wheat' };
  UI.prototype.sowView = function (o) {
    const Core = window.SodasCore, c = this.c, s = c.s, cur = this.cur, { x, y } = o.bed, b = s.beds[x + ',' + y], d = c.bedDef(x, y), free = Math.max(1, this.plotFree(x, y).length), wx = c.weather();
    const why = p => c.canPlant(p.id, d.zone), seeds = p => s.inv['seed:' + p.id] || 0, okP = p => !why(p) && (seeds(p) > 0 || s.coins >= p.seedCost), good = p => c.wxMult(p, wx) > 1;
    const last = Object.values(s.beds).reduce((m, q) => q.plant && q.t0 > (m ? m.t0 : -1) ? q : m, null), lastId = last && last.plant; // ką sodino paskutinį kartą – pirmas ir iš karto pasirinktas
    const L = c.D.plants.filter(p => c.allows(p, d.zone) && (!p.mg || seeds(p))), rank = p => (why(p) ? 1e4 + p.unlockLevel : p.id === lastId ? 0 : p.mg ? 1 : good(p) ? 2 : p.zone === d.zone ? 3 : 4), R = new Map(L.map(p => [p, rank(p)])); L.sort((a, q) => R.get(a) - R.get(q));
    const C = Core.CATS.filter(([k]) => L.some(p => Core.catOf(p) === k)), inC = k => L.filter(p => k === 'visi' || (k === 'tinka' ? okP(p) : Core.catOf(p) === k));
    let f = this.pf || 'tinka'; if (!inC(f).length) f = inC('tinka').length ? 'tinka' : 'visi';
    const list = inC(f), p = list.find(q => q.id === cur.sel) || list.find(okP) || list[0]; cur.sel = p.id;
    const cat = (k, pic, t) => `<button data-act="pfilter" data-f="${k}" class="${k === f ? 'on' : ''}" aria-pressed="${k === f}">${pic}<span>${t}</span></button>`;
    const top = C.length < 2 ? '' : '<div class="sw-cats">' + cat('tinka', '<i>✅</i>', 'Galiu dabar') + C.map(([k, t]) => cat(k, ic(`plants/${CAT_PIC[k]}/icon`, t.split(' ')[0]), k === 'miskas' ? 'Miškas' : t.split(' ')[1])).join('') + cat('visi', '<i>🧺</i>', 'Visi') + '</div>';
    const tile = q => { const w = why(q), n = seeds(q); return `<button data-act="ppick" data-id="${q.id}" class="${q === p ? 'on' : ''}${w ? ' no' : okP(q) ? '' : ' poor'}" aria-pressed="${q === p}">${!w && good(q) ? `<em>${wx.e}</em>` : ''}${ic(`plants/${q.id}/icon`, q.emoji)}<b>${esc(q.name)}</b><small>${w ? '🔒 ' + (w.startsWith('Lv. ') ? w.slice(4) + ' lygis' : '') : n ? `🌱 ×${n}` : `🪙 ${q.seedCost}`}</small></button>`; };
    const w = why(p), n = seeds(p), m = c.wxMult(p, wx), all = Math.min(free, n + Math.floor(s.coins / Math.max(1, p.seedCost))), cost = Math.max(0, all - n) * p.seedCost, fence = c.fenceCells(x, y).length * Core.FENCE_COST;
    const foot = cur.bm ? `<div class="sw-sel"><div class="sw-t"><b>Ši lysvė</b></div>${btn('bedmenu', 'Atgal', {}, 'gray small')}</div><div class="sw-bed">${btn('bedmove', '✋ Perkelti', {}, 'alt')}${fence ? btn('bedfence', `🌸 Aptvaras · 🪙 ${fence}`, {}, '', s.coins < fence) : btn('bedunfence', '🌸 Nuimti aptvarą', {}, 'gray')}${!Core.SLOT_ZONES[d.zone] ? (b.plant ? '' : btn('bedgrass', '🌿 Užsėti žole')) : s.level >= Core.BED_SELL_LV ? btn('bedsell', '🪙 Parduoti', {}, 'gray') : `<span class="btn gray">🔒 Parduoti nuo ${Core.BED_SELL_LV} lyg.</span>`}</div>`
      : `<div class="sw-sel">${ic(`plants/${p.id}/icon`, p.emoji)}<div class="sw-t"><p><b>${esc(p.name)}</b>${btn('bedmenu', '🛠 Lysvė', {}, 'gray small')}</p><span class="chs">${p.mg ? '' : rrb(p.rarity)}${chip('⏱', T1(p.growthTime / c.speed(d.zone)))}${chip('🧺', `${p.harvestYield} vnt.`, 'g')}${chip('🪙', `po ${p.harvestValue}`)}${p.regrowTime ? chip('🔁', 'atauga pats', 'g') : ''}</span></div></div>`
      + (m !== 1 || p.fx || p.mg ? `<p class="sw-fx">${m > 1 ? `<b>${wx.e} Dabar auga greičiau, derlius +1</b>` : m < 1 ? `${wx.e} Dabar auga lėčiau` : ''}${m !== 1 ? fxT(p) : fxT(p).replace('<br>', '')}</p>` : '')
      + `<div class="sw-go">${w ? `<span class="btn gray">🔒 ${w.replace('Lv. ', 'Nuo lygio ')}</span>` : !okP(p) ? `<span class="btn gray">Trūksta 🪙 ${p.seedCost - s.coins}</span>` : btn('plant', 'Sodinti · ' + (n ? '🌱 1' : `🪙 ${p.seedCost}`), { id: p.id }) + (all > 1 ? btn('plantall', `Visur ×${all} · ` + (cost ? `🪙 ${cost}` : `🌱 ${all}`), { id: p.id }, 'alt') : '')}</div>`;
    return { title: 'Ką sodinsime?', top, html: `<div class="sw-list">${list.map(tile).join('')}</div>`, foot };
  };
  UI.prototype.v_augalai = function (o) {
    const c = this.c, s = c.s;
    if (o.bed) return this.sowView(o);
    let html = '<p class="note">Augalų atlasas: visi augalai ir kur jie auga. Sodinti – bakstelk laisvą lysvę sode.</p>';
    html += this.byRare(cats(c.D.zones.zones.concat(c.ISL.filter(I => s.zones[I.id] || I.id === c.nextIsland()), this.g.world.terr ? c.FLY : []).flatMap(z => c.D.plants.filter(p => p.zone === z.id && !p.mg))).flatMap(q => q[1]), p => row(/* tolimesnės salos – staigmena */ic(`plants/${p.id}/icon`, p.emoji), esc(p.name) + (s.col.flower_atlas[p.id] ? ' ✔' : ''),
        `${esc(c.Z[p.zone].name)}${c.zOpen(p) ? '' : ' 🔒'} · Lv. ${p.unlockLevel} · ⏱ ${fmtT(p.growthTime)} · ×${p.harvestYield} · 🪙 ${p.harvestValue} ${p.regrowTime ? ' · derlius kartojasi' : ''}${fxT(p)}`, '', s.level < p.unlockLevel || !s.zones[p.zone]));
    return { title: 'Augalai', html };
  };
  UI.prototype.v_lysve = function (o) { // augantis augalas: laistyti, tręšti, iškasti – šį ar visą sujungtą lysvę
    const c = this.c, s = c.s, { x, y } = o.bed, b = s.beds[x + ',' + y];
    if (!b || !b.plant || c.progress(b) >= 1) { this.close(); return { title: '', html: '' }; } // iškasta ar jau užaugo
    const p = c.P[b.plant], L = c.bedTiles(x, y), B = L.map(([a, q]) => s.beds[a + ',' + q]), n = B.filter(e => e.plant).length, wk = B.filter(e => c.needsWater(e)).length;
    const F = c.fertPlan(x, y), fc = c.fertCost(p), free = L.filter(([a, q]) => !s.beds[a + ',' + q].plant), near = free.sort((a, q) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(q[0] - x, q[1] - y))[0]; // visos sujungtos lysvės laisvos vietos – ir kitoje teritorijoje (rinkiklis rodo tos vietos augalus)
    const two = (act, one, all, d1, d2) => n > 1 ? `<span class="two">${btn(act, one, {}, '', d1)}${btn(act, all, { all: 1 }, 'alt', d2)}</span>` : btn(act, one, {}, '', d1);
    return { title: A.has(`plants/${p.id}/icon`) ? p.name : `${p.emoji} ${p.name}`, icon: `plants/${p.id}/icon`, html: `<div class="lysve"><div class="grow">${stages(p, c.stage(b))}<div class="gbar"><i style="width:${Math.round(c.progress(b) * 100)}%"></i><span>${b.regrow ? 'Atauga' : 'Auga'} · liko ${fmtT(c.remaining(b))}</span></div><p class="gwill">Užaugs: <b>${esc(p.name)} ×${p.harvestYield}</b> · parduosi už 🪙 <b>${c.price(p.id) * p.harvestYield}</b></p><div class="chs">${p.water ? chip('💧', b.water < p.water ? `ištroškęs (${b.water}/${p.water})` : 'palaistytas', b.water < p.water ? 'w' : 'b') : ''}${b.fert ? chip('🧪', 'patręštas', 'g') : ''}${p.regrowTime ? chip('🔁', 'po derliaus ataugs pats', 'g') : ''}</div>${fxT(p).replace('<br>', '')}</div>` +
      (p.water ? row('<span class="emo">💧</span>', 'Palaistyti', 'Augalas užaugs greičiau', two('lwater', 'Šį', `Visą lysvę (${wk})`, !c.needsWater(b), !wk)) : '') +
      row('<span class="emo">🧪</span>', 'Patręšti', 'Likęs augimo laikas sutrumpėja perpus', two('lfert', `Šį · 🪙 ${fc}`, `Visą lysvę (${F.T.length})${F.T.length ? ' · 🪙 ' + F.cost : ''}`, !c.canFert(b) || s.coins < fc, !F.T.length || s.coins < F.cost)) +
      `<p>${near ? btn('lplant', `🌱 Sodinti (${free.length})`, { x: near[0], y: near[1] }) + ' ' : ''}${btn('bedmove', '✋ Perkelti lysvę', {}, 'alt')}</p>` + // virš retojo iškasimo, abu – vienoje eilutėje (trumpas užrašas): telefone (ir 390x770) matosi neslenkant
      row('<span class="emo">⛏️</span>', 'Iškasti', 'Sėkla grįš į sandėlį', two('ldig', 'Šį', `Visus (${n})`)) + '</div>' };
  };

  UI.prototype.v_parduotuve = function (o, tab) {
    const c = this.c, s = c.s, T = [['parduoti', 'Parduoti'], ['uzsakymai', 'Užsakymai'], ['seklos', 'Sėklos'], ['dekoracijos', 'Dekoracijos']];
    if (!tab) return { title: 'Parduotuvė', tabs: T };
    let html = '';
    if (tab === 'parduoti') {
      const items = Object.keys(s.inv).filter(i => !i.includes(':'));
      html = items.length ? items.map(i => { const it = c.itemInfo(i), n = s.inv[i]; return row(ic(it.icon, it.emoji), `${esc(it.name)} ×${n}`, `🪙 ${c.price(i)} už vnt.`, btn('sell', 'Parduoti 1', { id: i, n: 1 }, 'alt small') + ' ' + btn('sell', `Visus · 🪙 ${c.price(i) * n}`, { id: i, n }, 'small')); }).join('')
        : '<p class="note">Sandėlis tuščias. Nuimk derlių ir grįžk čia.</p>';
    } else if (tab === 'uzsakymai') {
      html = '<p class="note">Užsakymai moka daugiau nei paprastas pardavimas. Įvykdžius atsiranda naujas.</p>' + s.orders.map(o => {
        const ok = Object.entries(o.items).every(([i, n]) => (s.inv[i] || 0) >= n);
        const need = Object.entries(o.items).map(([i, n]) => { const it = c.itemInfo(i); return `${it.emoji} ${esc(it.name)} ${Math.min(s.inv[i] || 0, n)}/${n}`; }).join(' · ');
        return row('<span class="emo">📜</span>', `🪙 ${o.coins} · ⭐ XP ${o.xp}`, need, btn('order', 'Atiduoti', { id: o.id }, '', !ok));
      }).join('');
    } else if (tab === 'seklos') {
      html = '<p class="note">Sėklas gali nusipirkti iš anksto. Sodinant pirmiausia naudojamos jos.</p>' + this.byRare(c.D.plants.filter(p => !p.amb && !p.mg && (c.zOpen(p) || p.fly && p.zone === c.at)), p =>
        row(ic(A.has(`plants/${p.id}/seeds`) ? `plants/${p.id}/seeds` : `plants/${p.id}/icon`, p.emoji), `Sėklos: ${esc(p.name)}`, `Turi: ${s.inv['seed:' + p.id] || 0} · Lv. ${p.unlockLevel}`,
          s.level < p.unlockLevel ? `<span class="btn gray small">🔒 Lv. ${p.unlockLevel}</span>` : btn('seed', `🪙 ${p.seedCost}`, { id: p.id }, 'small', s.coins < p.seedCost), s.level < p.unlockLevel));
    } else {
      html = '<p class="note">Nupirkta dekoracija iškart dedama į sodą. Ją galima perkelti ir pasukti.</p>' + this.byRare(c.D.decorations.filter(d => !d.style && !d.amb && (!d.isl || s.zones[d.isl])), d =>
        row(ic(`decorations/${d.id}/icon`, d.emoji), esc(d.name), `${esc(d.cat)}${s.inv['deco:' + d.id] ? ' · sandėlyje ×' + s.inv['deco:' + d.id] : ''}`,
          s.level < d.unlockLevel ? `<span class="btn gray small">🔒 Lv. ${d.unlockLevel}</span>` : btn('decobuy', `🪙 ${d.cost}`, { id: d.id }, 'small', s.coins < d.cost), s.level < d.unlockLevel));
    }
    if (o && o.bid) html += this.bsz(o.bid, '🏠 Pastato dydis');
    return { title: 'Parduotuvė', tabs: T, html };
  };

  UI.prototype.v_gyvunai = function (o) {
    const c = this.c, C = c.D.characters;
    let html = '';
    for (const who of ['bruno', 'murze']) {
      const P = C.pets[who], L = c.friend(who), h = c.s.pets[who].hearts, next = C.hearts[L], prev = C.hearts[L - 1];
      const acts = Object.entries(C.interactions).map(([k, I]) => { const cd = c.cooldown(who, k); return btn('pet', cd ? `${I.emoji} ${fmtT(cd)}` : `${I.emoji} ${I.name}${I.cost ? ' · 🪙' + I.cost : ''}`, { who, kind: k }, cd ? 'gray small' : 'small', cd > 0); }).join('');
      html += `<div class="pet" ${o.who === who ? 'style="box-shadow:0 0 0 3px #5fb236"' : ''}>${A.has(`ui/${who}_portrait`) ? `<img class="port" src="${A.url(`ui/${who}_portrait`)}" alt="">` : ''}
        <div style="flex:1;min-width:0"><b style="font-size:19px">${P.name}</b> · Draugystė ${L} lygis<br><small class="note">${esc(P.about)}</small>
        <div class="bar"><i style="width:${next ? 100 * (h - prev) / (next - prev) : 100}%"></i></div><small>❤️ ${h}${next ? ' / ' + next : ''} · ${esc(P.bonus)}</small>
        <div class="acts">${acts}${btn('petgo', '📍 Rasti', { who }, 'alt small')}</div>
        <small class="note">Kitas lygis: ${esc(P.levels[L] || 'pasiektas aukščiausias')}</small></div></div>`;
    }
    html += this.bsz('bruno_namelis', '🏠 Bruno namelio dydis') + this.bsz('murzes_namelis', '🏠 Murzės namelio dydis');
    return { title: 'Bruno ir Murzė', html };
  };

  UI.prototype.v_uzduotys = function (o, tab) {
    const c = this.c, T = [['uzduotys', 'Užduotys'], ['kolekcijos', 'Kolekcijos']];
    if (!tab) return { title: 'Dovanos ir užduotys', tabs: T };
    const rw = r => [r.coins && `🪙 ${r.coins}`, r.stars && `⭐ ${r.stars}`, r.xp && `XP ${r.xp}`, r.hearts && `❤️ ${r.hearts}`, r.karma && `💛 ${r.karma}`].filter(Boolean).join(' · ');
    let html = '';
    if (tab === 'uzduotys') {
      const K = { story: '📖 Istorija', tale: '💛 Kaimynų istorija', island: '🌴 Salos', daily: '☀️ Šiandien', weekly: '📅 Savaitė' };
      html += `<p class="note">⭐ Žvaigždutes gauni už užduotis: istorijos, kasdienes (4 per dieną) ir savaitės. Už jas atrakinamos naujos sodo teritorijos (žemėlapyje). Dabar turi: ⭐ ${c.s.stars}</p>`;
      let last = '';
      for (const e of c.questOpen()) {
        if (e.kind !== last) { html += `<h3>${K[e.kind]}</h3>`; last = e.kind; }
        const done = e.p[0] >= e.p[1], isl = e.kind === 'island' || e.kind === 'tale', who = e.q.who; // salos žingsnis: augintinio portretas ir žodžiai, „Rodyk“ – kur tai daryti
        html += row(isl && who ? port(who, 50) : `<span class="emo">${e.claimed ? '✅' : e.q.goal && e.q.goal.t === 'make' && c.B[e.q.goal.id] ? c.itemInfo(c.B[e.q.goal.id].make.item).emoji : done ? '🎁' : who === 'bruno' ? '🐶' : who === 'murze' ? '🐱' : isl ? '🌴' : '🌱'}</span>`, esc(e.q.title),
          `${e.q.text ? esc(e.q.text) + '<br>' : ''}${isl && who && e.q.say ? `<i>${esc((c.D.characters.pets[who] || window.SodasCore.NB[who]).name)}: „${esc(e.q.say)}“</i><br>` : ''}${e.p[0]}/${e.p[1]} · ${rw(e.q.reward)}<div class="bar"><i style="width:${100 * e.p[0] / e.p[1]}%"></i></div>`,
          e.claimed ? '' : isl && !done ? btn('show', 'Rodyk', { id: e.q.id }, 'alt') : btn('claim', 'Atsiimti', { id: e.q.id }, '', !done), e.claimed);
      }
      if (!c.story()) html += '<p class="note">Visos istorijos užduotys atliktos – naujos atsiras kitame etape.</p>';
      const ZZ = c.D.zones.zones, zn = ZZ.filter(z => c.s.zones[z.id]).length, IS = c.D.quests.islandsStart;
      if (IS && c.s.level >= IS.level && zn < ZZ.length) html += `<p class="note">🌴 Kelionė į salas prasidės, kai atrakinsi visas sodo teritorijas (${zn}/${ZZ.length}).</p>`;
    } else {
      for (const e of c.collections()) {
        html += `<h3>${esc(e.c.name)} (${e.items.filter(i => i.got).length}/${e.items.length})</h3><p class="note">${esc(e.c.desc)} Apdovanojimas: ${rw(e.c.reward)}</p>
          <div class="grid">${e.items.map(i => `<div class="cell ${i.got ? '' : 'no'}">${i.icon && A.has(i.icon) ? `<img src="${A.url(i.icon)}" alt="">` : `<span class="e emo">${i.emoji}</span>`}${esc(i.name)}</div>`).join('')}</div>
          <p>${e.claimed ? '✅ Atsiimta' : btn('claimcol', 'Atsiimti apdovanojimą', { id: e.c.id }, '', !e.done)}</p>`;
      }
    }
    return { title: 'Dovanos ir užduotys', tabs: T, html };
  };

  UI.prototype.v_admin = function () { // paslėpta: 5× greitai bakstelėti lygio ženklelį
    const b = (k, label) => btn('adm', label, { k }, 'small');
    const r = (emo, title, sub, ...B) => row(`<span class="emo">${emo}</span>`, title, sub, '<span style="display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end">' + B.join('') + '</span>');
    return { title: '🔧 Admin', html: '<p class="note">Bandymams. Viskas iškart išsaugoma.</p>'
      + r('🪙', 'Monetos', num(this.c.s.coins), b('c1', '+1 000'), b('c10', '+10 000'))
      + r('⭐', 'Žvaigždutės', num(this.c.s.stars), b('s10', '+10'), b('s100', '+100'))
      + r('🏅', 'Lygis', this.c.s.level + ' lygis', b('lv1', '+1'), b('lv5', '+5'))
      + r('🌱', 'Augalai', 'Visi užauga ir palaistomi', b('grow', 'Užauginti'))
      + r('⏩', 'Laikas', 'Gamyba baigta, avilys pilnas', b('time', 'Prasukti'))
      + r('🧺', 'Sandėlis', 'Po 10 visko, kiek telpa', b('inv', '+10 visko'))
      + r('🏡', 'Teritorijos', 'Atverti visus namų sodus', b('zones', 'Atverti'))
      + r('🐶', 'Bruno ir Murzė', 'Be laukimo · draugystė', b('pets', 'Nuimti laukimą'), b('hearts', '+10 ❤️'))
      + '<h3>Salos</h3>' + r('🏝️', 'Salų grandinė', (this.c.islandStep() || {}).title || 'Visos atliktos', b('islstep', 'Kitas žingsnis'), b('islall', 'Atverti visas'))
      + '<h3>Užduotys</h3>' + r('📜', 'Istorija', (this.c.story() || {}).title || 'Visos atliktos', b('story', 'Atlikti'))
      + r('📅', 'Dienos užduotys', 'Naujos šiandien', b('daily', 'Atnaujinti'))
      + '<h3>Pastatai ir daiktai</h3>' + r('🏗️', 'Pastatai', 'Visi pastatyti, aukščiausio lygio', b('bmax', 'Maksimaliai'))
      + r('🌰', 'Sėklos', 'Po 10 kiekvieno augalo', b('seeds', '+10 sėklų'))
      + r('🎀', 'Dekoracijos', 'Po 1 kiekvienos į inventorių', b('decos', '+1 visų')) };
  };
  UI.prototype.v_statistika = function () { // paspaudus lygio ženklelį
    const c = this.c, s = c.s, n = t => num(s.cnt[t + ':any'] || 0), B = Object.values(s.beds);
    const r = (emo, label, v) => row(`<span class="emo">${emo}</span>`, label, '', `<b style="font-size:20px">${v}</b>`);
    return { title: 'Mano statistika', html: `<h3>⭐ ${s.level} lygis · ${num(s.xp)} / ${num(c.need(s.level))} XP</h3>`
      + r('🪙', 'Monetos', num(s.coins)) + r('⭐', 'Žvaigždutės', num(s.stars))
      + r('🌱', 'Lysvių sode', num(B.length) + ' (auga ' + num(B.filter(b => b.plant).length) + ')')
      + r('🏡', 'Atkurtų teritorijų', c.D.zones.zones.filter(z => s.zones[z.id]).length + ' / 9') + r('🎀', 'Dekoracijų sode', num(s.decos.length))
      + '<h3>Ką nuveikei</h3>' + r('🌱', 'Pasodinta', n('plant')) + r('🧺', 'Nuimta derliaus', n('harvest')) + r('💧', 'Palaistyta', n('water'))
      + r('⛏️', 'Iškasta lysvių', n('dig')) + r('🧱', 'Nutiesta takų', n('path')) + r('💰', 'Parduota', n('sell')) + r('📦', 'Įvykdyta užsakymų', n('order'))
      + r('🛠️', 'Pagaminta', n('craft')) + r('⬆️', 'Patobulinta pastatų', n('upgrade')) + r('🔎', 'Murzės radinių', n('find')) };
  };
  UI.prototype.v_zemelapis = function () {
    const c = this.c, s = c.s, nx = c.nextIsland(), isl = c.ISL.filter(I => s.zones[I.id] || I.id === nx || I.nb && s.level >= 2); // atvertos salos ir kita (tolimesnės – staigmena)
    const n = c.D.zones.zones.filter(z => s.zones[z.id]).length;
    return { title: `Sodo žemėlapis · atkurta ${n}/${c.D.zones.zones.length}`, html: (isl.length ? '<h3>🌴 Salos</h3>' + isl.map(I => s.zones[I.id] ? row(ic(I.img, '🌴'), esc(I.name) + ' ✔', esc(I.desc), btn('zonego', 'Eiti ›', { id: I.id }, 'alt small'))
      : row(ic(I.img, '🌴'), '🔒 ' + esc(I.name), esc(I.desc), btn('islmodal', 'Kaip atverti?', { id: I.id }, 'small'))).join('') + '<h3>🏡 Namų sodas</h3>' : '') + c.D.zones.zones.map(z => {
      const open = s.zones[z.id], can = s.level >= z.unlockLevel;
      return row(`<b style="font-size:22px">${String(z.num).padStart(2, '0')}</b>`, esc(z.name) + (open ? ' ✔' : ''), esc(z.desc) + (open ? '' : `<br>Lv. ${z.unlockLevel} · 🪙 ${z.cost} · ⭐ ${z.stars}`),
        open ? btn('zonego', 'Eiti ›', { id: z.id }, 'alt small') : can ? btn('zone', 'Atkurti', { id: z.id }, 'small', s.coins < z.cost || s.stars < z.stars) : `<span class="btn gray small">🔒 Lv. ${z.unlockLevel}</span>`, !open && !can);
    }).join('') };
  };

  UI.prototype.v_statyti = function (o, tab) {
    const c = this.c, s = c.s, Core = window.SodasCore, T = [['darbai', 'Sodo darbai'], ['lysves', 'Lysvės'], ['pastatai', 'Pastatai'], ['dekoracijos', 'Mano dekoracijos']];
    if (!tab) return { title: 'Statyti ir tobulinti', tabs: T };
    let html = '';
    const job = (t, emo, title, sub) => `<div data-act="tool" data-t="${t}">${row(ic('ui/tool_' + t, emo), title, sub, '<span class="btn">Pradėti</span>')}</div>`; // visa eilutė – didelis mygtukas
    if (tab === 'darbai') {
      html = '<p class="note">Sodas – tavo! Kask lysves, tiesk takus ir vėl sėk žolę, kur tik nori. Gretimos lysvės susijungia į vieną didelį daržą.</p>' +
        job('dig', '⛏️', 'Kasti lysves', `Bakstelk ar vesk pirštu per žolę · 🪙 ${c.digCost()} už langelį`) +
        job('mow', '🌾', 'Pjauti žolę', 'Šviežia žolė ar šienas gyvūnams · nemokamai') +
        job('path', '🧱', 'Tiesti takus', 'Vesk pirštu per žolę · nemokamai') +
        job('grass', '🌿', 'Užsėti žole', 'Tuščia lysvė ar takas vėl taps žole · už lysvę grąžinama pusė kainos');
    } else if (tab === 'lysves') {
      html = `<p class="note">Kitur lysves kasi pati: „Sodo darbai“ → „Kasti“. Čia – tvenkinio lelijos ir šiltnamio lysvės, jų skaičius ribotas. Nuo ${Core.BED_SELL_LV} lygio jas galima parduoti (grąžinama pusė kainos).</p><p>${btn('tool', '⛏️ Kasti lysves', { t: 'dig' }, 'alt')}</p>` +
        (c.D.zones.zones.filter(z => s.zones[z.id] && Core.SLOT_ZONES[z.id]).map(z => {
          const n = c.bedCount(z.id), max = z.beds.length, nx = c.nextBed(z.id), gh = nx && nx.needGh && c.lv('siltnamis') < nx.needGh;
          return row(`<b style="font-size:22px">${String(z.num).padStart(2, '0')}</b>`, esc(z.name), `${z.id === 'pond' ? 'Vandens lelijos' : 'Lysvės'}: ${n} / ${max}`,
            !nx ? '<span class="btn gray small">Visos pastatytos</span>' : gh ? `<span class="btn gray small">🔒 Šiltnamis ${nx.needGh} lyg.</span>`
              : btn('bedbuy', `🌱 Statyti · ${nx.cost ? '🪙 ' + nx.cost : 'nemokamai'}`, { zone: z.id }, 'small', s.coins < nx.cost));
        }).join('') || '<p class="note">Tvenkinys ir šiltnamis dar neatkurti.</p>');
    } else if (tab === 'pastatai') {
      html = this.byRare(c.D.buildings.filter(b => !c.Z[b.zone].fly || this.g.world.terr), b => {
        const L = c.lv(b.id), cost = c.upgradeCost(b.id), lock = !s.zones[b.zone] ? '🔒 ' + c.Z[b.zone].name : s.level < b.unlockLevel ? `🔒 Lv. ${b.unlockLevel}` : '';
        return row(ic(`buildings/${b.id}/icon`, b.emoji), `${esc(b.name)} · ${L ? L + ' lygis' : 'nepastatyta'}`, `${esc(b.desc)}<br>${this.effect(b.id)}`,
          lock ? `<span class="btn gray small">${lock}</span>` : L >= b.maxLevel ? '<span class="btn gray small">MAX</span>' : btn('upgrade', `${L ? '⬆' : '🔨'} 🪙 ${cost}`, { id: b.id }, 'small', s.coins < cost), !!lock);
      });
    } else {
      const decos = Object.keys(s.inv).filter(i => i.startsWith('deco:'));
      html = `<p>${btn('movemode', this.moveMode ? '✔ Baigti perkėlimą' : '✋ Perkelti objektus sode', {}, 'alt')}</p><p class="note">Įjungus perkėlimą uždėk pirštą ant dekoracijos, pastato ar lysvės ir tempk. Ir be šio mygtuko: palaikyk pirštą ant daikto, kol jis pakils, ir tempk.</p>` +
        (decos.length ? this.byRare(decos.map(i => c.DEC[i.slice(5)]).filter(Boolean), d => { const i = 'deco:' + d.id; return row(ic(`decorations/${d.id}/icon`, d.emoji), `${esc(d.name)} ×${s.inv[i]}`, esc(d.cat), btn('decoplace', 'Padėti', { id: d.id }, 'small')); })
          : '<p class="note">Sandėlyje dekoracijų nėra. Jų rasi Parduotuvėje → Dekoracijos.</p>');
    }
    return { title: 'Statyti ir tobulinti', tabs: T, html };
  };
  UI.prototype.effect = function (id) {
    const c = this.c, L = c.lv(id), pct = x => Math.round(x * 100) + ' %';
    const f = {
      sandelis: l => `talpa ${50 + 25 * (Math.max(l, 1) - 1)}, offline ${Math.round(8 + (Math.max(l, 1) - 1) * 16 / 9)} val.`,
      turgelis: l => `užsakymai ${2 + Math.floor((Math.max(l, 1) - 1) / 3)}, kainos +${3 * (Math.max(l, 1) - 1)} %`,
      vandens_bokstas: l => `laistymas −${pct(l ? Math.min(.5, c.prod(.15, l)) : .1)} likusio laiko`,
      avilys: l => `${l ? c.prod(4, l).toFixed(1) : 0} medaus/val.`,
      dirbtuves: l => `gamyba ×${c.prod(1, Math.max(1, l)).toFixed(2)} greičiau`,
      bruno_namelis: l => `+${Math.floor(l / 3)} ❤️ už sąveiką`, murzes_namelis: l => `+${Math.floor(l / 3)} ❤️ už sąveiką`,
      verpykla: l => `mezgimas ×${c.prod(1, Math.max(1, l)).toFixed(2)} greičiau`, malunas: l => `kepimas ×${c.prod(1, Math.max(1, l)).toFixed(2)} greičiau`,
      kompostine: l => `augalai auga ×${(1 + 0.02 * l).toFixed(2)} greičiau`, sekline: l => `${3 * l} % tikimybė gauti sėklą`, arbatine: l => `virimas ×${c.prod(1, Math.max(1, l)).toFixed(2)} greičiau`,
      prekystalis: l => `+${l ? 1 + Math.floor((l - 1) / 4) : 0} užsakymai turgelyje`,
      siltnamis: l => `lysvės ${Math.min(12, 4 + 2 * (Math.max(l, 1) - 1))}, augimas ×${c.prod(1, Math.max(1, l)).toFixed(2)}`
    }[id] || (c.nbEffect && c.nbEffect(id)) || (b => l => `${l ? c.prod(b.make.rate, l).toFixed(1) : 0} ${c.itemInfo(b.make.item).name.toLowerCase()}/val., gyvūnų ${c.herdN(b.id, l)}`)(c.B[id]); // ūkio pastatai – iš buildings.json
    return `<b style="display:inline;font-size:13px">Dabar:</b> ${f(L)}${L < c.B[id].maxLevel ? ` → <b style="display:inline;font-size:13px">${L + 1} lyg.:</b> ${f(L + 1)}` : ''}`;
  };

  UI.prototype.bsz = function (id, label = 'Dydis') { // pastato dydžio eilutė (tik pastatytam)
    const c = this.c; if (!c.lv(id)) return '';
    const BS = window.SodasCore.BSIZE, sc = c.s.buildings[id].sc || 1;
    return `<p>${label}: <b>${Math.round(sc * 100)} %</b> ${btn('bsize', '➖ Mažinti', { id, d: -1 }, 'alt small', sc <= BS[0] + 1e-9)} ${btn('bsize', '➕ Didinti', { id, d: 1 }, 'alt small', sc >= BS[1] - 1e-9)}</p>`;
  };
  UI.prototype.v_pastatas = function (o) {
    const c = this.c, s = c.s, b = c.B[o.id], L = c.lv(o.id), cost = c.upgradeCost(o.id);
    let html = row(ic(`buildings/${b.id}/icon`, b.emoji), `${esc(b.name)} · ${L ? L + ' lygis' : 'nepastatyta'}`, `${esc(b.desc)}<br>${this.effect(b.id)}`,
      L >= b.maxLevel ? '' : btn('upgrade', `${L ? '⬆ Tobulinti' : '🔨 Statyti'} · 🪙 ${cost}`, { id: b.id }, 'small', s.coins < cost || s.level < b.unlockLevel));
    if (o.id === 'avilys' && L) html += row('<span class="emo">🍯</span>', `Medus avilyje: ${Math.floor(c.honey())}`, `Gamina ${c.honeyRate().toFixed(1)}/val., kaupia iki ${Math.round(c.offlineCap() / 3600)} val.`, btn('honey', 'Surinkti', {}, 'small', c.honey() < 1));
    if (b.make && L) { const it = c.itemInfo(b.make.item), n = Math.floor(c.stock(o.id)); html += row(`<span class="emo">${it.emoji}</span>`, `${esc(it.name)}: ${n}`, `Gamina ${c.makeRate(o.id).toFixed(1)}/val., kaupia iki ${Math.round(c.offlineCap() / 3600)} val.`, btn('stock', 'Surinkti', { id: o.id }, 'small', n < 1)); }
    if (o.id === 'dirbtuves' && L) {
      if (s.craft) { const done = s.gt >= s.craft.t0 + s.craft.dur, r = c.REC[s.craft.r]; html += row(`<span class="emo">${c.itemInfo(r.out).emoji}</span>`, esc(r.name), done ? 'Paruošta!' : `Liko ${fmtT(s.craft.t0 + s.craft.dur - s.gt)}<div class="bar"><i style="width:${100 * (s.gt - s.craft.t0) / s.craft.dur}%"></i></div>`, btn('craftget', 'Paimti', {}, 'small', !done)); }
      // receptai pagal kategorijas; filtras viršuje (this.rf), pirma – kuriuos jau galima gaminti, užrakinti – gale
      const has = r => Object.entries(r.in).every(([i, n]) => (s.inv[i] || 0) >= n), open = r => s.level >= r.unlockLevel && (!r.need || c.lv(r.need)), f = this.rf || 'visi';
      const RL = c.D.recipes.recipes.filter(r => f === 'visi' || (f === 'galiu' ? open(r) && has(r) : r.cat === f)).sort((a, b) => (open(b) && has(b)) - (open(a) && has(a)) || open(b) - open(a) || a.unlockLevel - b.unlockLevel);
      html += '<h3>Receptai</h3><div class="rchips">' + RCAT.map(([k, n]) => btn('rfilter', n, { f: k }, 'small' + (k === f ? ' on' : ''))).join('') + '</div>'
        + (RL.length ? '' : '<p class="note">Kol kas nieko – užaugink ir surink ingredientų 🌱</p>') + RL.map(r => {
        const need = Object.entries(r.in).map(([i, n]) => { const it = c.itemInfo(i); return `${it.emoji} ${Math.min(s.inv[i] || 0, n)}/${n}`; }).join(' · ');
        const ok = has(r);
        return row(ic(`production/${r.out}/icon`, c.itemInfo(r.out).emoji), `${esc(r.name)} · 🪙 ${c.itemInfo(r.out).value}`, `${need} · ⏱ ${fmtT(c.craftTime(r.id))}<br><small>${esc(r.chain)}</small>`,
          s.level < r.unlockLevel ? `<span class="btn gray small">🔒 Lv. ${r.unlockLevel}</span>` : r.need && !c.lv(r.need) ? `<span class="btn gray small">🔒 ${esc(c.B[r.need].name)}</span>` : btn('craft', 'Gaminti', { id: r.id }, 'small', !ok || !!s.craft), s.level < r.unlockLevel);
      }).join('');
    }
    html += `<p>${btn('bmove', '✋ Perkelti kitur', { id: b.id }, 'alt small')}</p>`;
    html += this.bsz(b.id);
    if (o.id === 'turgelis') html += `<p>${btn('goto', '🧺 Atidaryti turgelį', { to: 'parduotuve' })}</p>`;
    if (o.id === 'sandelis') html += `<p>${btn('goto', '📦 Atidaryti inventorių', { to: 'inventorius' })}</p>`;
    return { title: b.name, html };
  };

  UI.prototype.v_inventorius = function (o, tab) {
    const c = this.c, s = c.s, T = [['derlius', 'Derlius'], ['produktai', 'Produktai'], ['seklos', 'Sėklos'], ['dekoracijos', 'Dekoracijos'], ['lobiai', 'Lobiai']];
    if (!tab) return { title: 'Inventorius', tabs: T };
    const q = (this.invQ || '').toLowerCase(), sort = this.invSort || 'name';
    let items = [];
    for (const i in s.inv) {
      let it;
      if (i.startsWith('seed:')) { if (tab !== 'seklos') continue; const p = c.P[i.slice(5)]; it = { name: 'Sėklos: ' + p.name, emoji: p.emoji, icon: `plants/${p.id}/seeds` }; }
      else if (i.startsWith('deco:')) { if (tab !== 'dekoracijos') continue; const d = c.DEC[i.slice(5)]; it = { name: d.name, emoji: d.emoji, icon: `decorations/${d.id}/icon` }; }
      else { it = c.itemInfo(i); if ((tab === 'derlius') !== (it.kind === 'harvest') || tab === 'seklos' || tab === 'dekoracijos' || tab === 'lobiai') continue; }
      items.push(Object.assign({ n: s.inv[i] }, it));
    }
    if (tab === 'lobiai') items = c.TREAS.filter(t => s.col.murze_treasures[t.id]).map(t => ({ name: t.name, emoji: t.emoji, n: 1, icon: '' }));
    items = items.filter(i => !q || i.name.toLowerCase().includes(q)).sort((a, b) => sort === 'n' ? b.n - a.n : a.name.localeCompare(b.name, 'lt'));
    const full = c.stored() >= c.capacity();
    const html = (full ? '<div class="warn">📦 Sandėlis pilnas! Parduok derlių turgelyje arba patobulink sandėlį.</div>' : '') +
      `<p class="note">Sandėlyje ${c.stored()} / ${c.capacity()} (sėklos, dekoracijos ir lobiai vietos neužima)</p>
      <input type="search" id="inv-q" placeholder="🔎 Paieška…" value="${esc(this.invQ || '')}">
      <p>${btn('sort', sort === 'n' ? 'Rikiuoti: pagal kiekį' : 'Rikiuoti: pagal pavadinimą', {}, 'alt small')}</p>` +
      (items.length ? `<div class="grid">${items.map(i => `<div class="cell">${i.icon && A.has(i.icon) ? `<img src="${A.url(i.icon)}" alt="">` : `<span class="e emo">${i.emoji}</span>`}${esc(i.name)}<br><b>×${i.n}</b></div>`).join('')}</div>` : '<p class="note">Čia kol kas nieko nėra.</p>');
    setTimeout(() => { const i = $('#inv-q'); if (i && !i.oninput) i.oninput = () => { this.invQ = i.value; this.render(); }; });
    return { title: 'Inventorius', tabs: T, html };
  };

  UI.prototype.v_nustatymai = function () {
    const st = this.c.s.settings;
    const t = (k, label, emo = '⚙️') => row(`<span class="emo">${emo}</span>`, label, st[k] ? 'Įjungta' : 'Išjungta', btn('set', st[k] ? 'Išjungti' : 'Įjungti', { k }, 'small'));
    const AU = window.SodasAudio, off = (emo, label, txt) => row(`<span class="emo">${emo}</span>`, label, txt + ' Mamos namuose (Nustatymai → ' + label + ')'),
      snd = !AU ? '' : (AU.homeOff() ? off('🔊', 'Garsai', 'Išjungti') : t('sound', 'Garsai', '🔊') + t('birds', 'Paukščių čiulbėjimas', '🐦')) + (AU.homeOff('music') ? off('🎵', 'Rami muzika', 'Išjungta') : t('music', 'Rami muzika', '🎵') + (st.music !== false ? (q => row('<span class="emo">🎼</span>', 'Sodo melodijos', (q.name ? `Dabar groja „${q.name}“. ` : '') + `Atrasta ${q.n} iš ${q.all}` + (q.next ? ' – kitos atsiras bežaidžiant' : ''), btn('nextsong', 'Kita', {}, 'small')))(AU.song()) : ''));
    return { title: 'Daugiau', html: row(ic('ui/btn_map', '🗺️'), 'Žemėlapis', 'Visos salos ir teritorijos', btn('goto', 'Atidaryti', { to: 'zemelapis' }, 'small'))
      + row('<span class="emo">📷</span>', 'Nuotrauka', 'Nufotografuok savo sodą', btn('photo', 'Fotografuoti', {}, 'small')) + '<h3>Nustatymai</h3>' + row('<span class="emo">🌊</span>', 'Animacijos', (st.anim ? 'Įjungtos' : 'Išjungtos') + ' – vanduo ir krioklys, vėjas, skrydžiai, kino scenos', btn('set', st.anim ? 'Išjungti' : 'Įjungti', { k: 'anim' }, 'small')) + row('<span class="emo">🏷️</span>', 'Augalų ženkleliai', st.noicons ? 'Paslėpti visose salose' : 'Rodomi virš lysvių', btn('icons', st.noicons ? 'Rodyti' : 'Slėpti', {}, 'small')) + snd + t('fps30', 'Taupus režimas (30 FPS)') +
      row('<span class="emo">🏷️</span>', 'Rodyti trūkstamų grafikų ID', 'Kūrėjui: ant laikinų vaizdų rodomas failo pavadinimas', btn('ids', A.showIds ? 'Išjungti' : 'Įjungti', {}, 'small')) +
      row('<span class="emo">🖼️</span>', 'Grafikų peržiūra', 'Kurios grafikos yra, kurių trūksta', '<a class="btn small" href="tools/vorschau.html" target="_blank">Atidaryti</a>') +
      row('<span class="emo">💾</span>', 'Išsaugoti į failą', 'Atsarginė kopija', btn('export', 'Atsisiųsti', {}, 'small')) +
      row('<span class="emo">📂</span>', 'Atkurti iš failo', 'Pakeičia dabartinį sodą', '<label class="btn small alt">Pasirinkti<input type="file" id="imp" accept=".json" hidden></label>') +
      row('<span class="emo">🗑️</span>', 'Pradėti iš naujo', 'Ištrina visą sodo progresą', btn('reset', 'Ištrinti', {}, 'small gray')) +
      `<p class="note">Bruno ir Murzės sodas · išsaugojimo versija ${window.SodasCore.SAVE_VERSION}${this.g.world.gpu ? '<br>' + this.g.world.gpu() : ''}</p>` };
  };

  // ---------- Aktionen ----------
  UI.prototype.act = function (a, d) {
    const c = this.c, g = this.g;
    const done = r => { if (r) g.save(); this.render(); return r; };
    const act_bmove = id => { const b = c.s.buildings[id]; g.world.focus(b.x + .5, b.y + .5, Math.max(g.world.cam.z, 1)); return this.startPlace({ kind: 'building', id, uid: 'b:' + id, x: b.x, y: b.y, flip: b.flip }); };
    switch (a) {
      case 'adm': { const s = c.s, k = d.k;
        if (k === 'c1' || k === 'c10') s.coins += k === 'c1' ? 1000 : 10000;
        else if (k === 's10' || k === 's100') s.stars += k === 's10' ? 10 : 100;
        else if (k === 'lv1' || k === 'lv5') for (let i = k === 'lv1' ? 1 : 5; i--;) c.gainXp(c.need(s.level) - s.xp);
        else if (k === 'grow') for (const key in s.beds) { const B = s.beds[key]; if (B.plant) { B.boost = (B.boost || 0) + B.dur; B.water = c.P[B.plant].water; } }
        else if (k === 'time') { if (s.craft) s.craft.t0 -= s.craft.dur; s.hive.t -= 24 * 3600; }
        else if (k === 'inv') { const L = c.D.plants.map(p => p.id).concat(Object.keys(c.IT)); for (let i = 0; i < 10; i++) for (const id of L) if (c.space() > 0) c.add(id, 1); } // tik iki sandėlio talpos – kitaip derliaus nebenuimsi
        else if (k === 'zones') { const L = s.level; for (const z of c.D.zones.zones) if (!z.island && !s.zones[z.id]) { s.level = Math.max(L, z.unlockLevel); s.coins += z.cost; s.stars += z.stars; c.unlockZone(z.id); } s.level = Math.max(L, s.level); }
        else if (k === 'pets') for (const id in s.pets) s.pets[id].cd = {};
        else if (k === 'hearts') for (const id in s.pets) { s.pets[id].hearts += 10; c.friendRewards(id); }
        else if (k === 'islstep' || k === 'islall') { // salų žingsniai – be laukimo; atvertos salos – be animacijos
          s.level = Math.max(s.level, c.D.quests.islandsStart.level); for (const z of c.D.zones.zones) s.zones[z.id] = true; // grandinė prasideda tik atvėrus namų sodus
          let st; while ((st = c.islandStep())) { s.isl.done[st.id] = 1; if (st.opens) { c.openIsland(st.opens); s.isl.r[st.opens] = 1; s.isl.v[st.opens] = 1; } if (k === 'islstep') break; }
          c.events = c.events.filter(e => e.type !== 'island'); c.islandStep(); }
        else if (k === 'story') { if (c.story()) { s.q.si++; c.questBase(c.story()); } }
        else if (k === 'daily') { s.q.day = ''; s.q.week = ''; c.daily(Date.now()); }
        else if (k === 'bmax') for (const B of c.D.buildings) { const o = s.buildings[B.id] || (s.buildings[B.id] = { lv: 0, x: B.tile[0], y: B.tile[1] }); o.lv = B.maxLevel; }
        else if (k === 'seeds') for (const p of c.D.plants) c.add('seed:' + p.id, 10);
        else if (k === 'decos') for (const d of c.D.decorations) c.add('deco:' + d.id, 1);
        g.world.dirty = true; g.save(); this.toast('Atlikta ✔'); this.render(); return; }
      case 'plant': if (c.plant(this.cur.opts.bed.x, this.cur.opts.bed.y, d.id)) { g.save(); this.close(); } else this.render(); return;
      case 'plantall': { const o = this.cur.opts.bed; let n = 0; // pirma sėklos, tada monetos; pritrūkus – sustojama
        for (const [x, y] of this.plotFree(o.x, o.y)) { if (!c.plant(x, y, d.id)) break; n++; }
        if (!n) return this.render(); g.save(); this.close(); this.toast(`Pasodinta: ${n} 🌱`); return; }
      case 'bedfence': { const o = this.cur.opts.bed; if (c.fencePlot(o.x, o.y)) { g.save(); this.toast('Magiškas aptvaras sužydo 🌸'); } this.render(); return; }
      case 'bedunfence': { const o = this.cur.opts.bed; if (c.unfencePlot(o.x, o.y)) g.save(); this.render(); return; }
      case 'bedgrass': { const o = this.cur.opts.bed; if (c.grassOver(o.x, o.y)) { g.save(); this.close(); } else this.render(); return; }
      case 'tool': return this.setTool(d.t);
      case 'sell': return done(c.sell(d.id, +d.n));
      case 'order': return done(c.fulfill(+d.id));
      case 'seed': return done(c.buySeed(d.id));
      case 'decobuy': if (c.buyDeco(d.id)) { g.save(); this.startPlace({ kind: 'deco', id: d.id }); } else this.render(); return;
      case 'decoplace': return this.startPlace({ kind: 'deco', id: d.id });
      case 'bedbuy': return this.startPlace({ kind: 'bed', zone: d.zone });
      case 'bedmove': { const o = this.cur.opts.bed; return this.pickUp({ t: 'bed', x: o.x, y: o.y }); }
      case 'lplant': return this.open('augalai', { bed: { x: +d.x, y: +d.y } });
      case 'lwater': { const o = this.cur.opts.bed, n = d.all ? c.waterPlot(o.x, o.y) : +c.water(o.x, o.y); if (n) { g.save(); this.toast(`Palaistyta: ${n} 💧`); } return this.render(); } // vienas pranešimas už paspaudimą, ne už langelį
      case 'lfert': { const o = this.cur.opts.bed, m = c.s.coins, n = d.all ? c.fertilizePlot(o.x, o.y) : +c.fertilize(o.x, o.y); if (n) { g.save(); this.toast(`Patręšta: ${n} 🧪 · −🪙 ${m - c.s.coins}`); } return this.render(); }
      case 'ldig': { const o = this.cur.opts.bed, p = c.P[c.s.beds[o.x + ',' + o.y].plant], T = d.all ? c.bedTiles(o.x, o.y) : [[o.x, o.y]], B = T.map(([a, q]) => c.s.beds[a + ',' + q]).filter(b => b.plant), r = B.filter(b => c.progress(b) >= 1).length;
        return this.modal(`<h2>${d.all ? `Iškasti visus augalus šioje lysvėje (${B.length})?` : 'Iškasti šį augalą?'}</h2><p>${d.all ? 'Sėklos grįš' : `${p.emoji} ${esc(p.name)} · sėkla grįš`} į sandėlį.${r ? ` Užaugusių (${r}) derlius bus nuimtas.` : ''}</p>`,
          [['Taip, iškasti', 'gray', () => { let h = 0; for (const [a, q] of T) if (c.progress(c.s.beds[a + ',' + q]) >= 1) { if (!c.harvest(a, q)) break; h++; } // užaugę – pirma derlius (core užaugusio neiškasa); sandėlis pilnas – lieka
            const k = d.all ? c.digUpPlot(o.x, o.y) : +c.digUp(o.x, o.y); g.save(); const m = [h && `Nuimta: ${h}`, k && `Iškasta: ${k} · ${k > 1 ? 'sėklos grįžo' : 'sėkla grįžo'} į sandėlį`].filter(Boolean).join(' · '); if (m) this.toast(m); this.render(); }], ['Ne', '', null]]); }
      case 'bedsell': { const o = this.cur.opts.bed, b = c.s.beds[o.x + ',' + o.y];
        return this.modal(`<h2>Parduoti lysvę?</h2><p>Gausi 🪙 ${Math.floor((b.paid || 0) / 2)}.${b.plant ? ' Augalas joje dings.' : ''} Vėliau galėsi pasistatyti naują kitoje vietoje.</p>`,
          [['Parduoti', 'gray', () => { if (c.sellBed(o.x, o.y)) { g.save(); this.close(); } }], ['Ne', '', null]]); }
      case 'upgrade': { const first = !c.lv(d.id); if (!c.upgrade(d.id)) return this.render(); g.save();
        if (first) { this.toast('Pastatyta! Pasirink, kur jis stovės ✋'); return act_bmove(d.id); } return this.render(); }
      case 'bmove': return act_bmove(d.id);
      case 'bsize': if (c.sizeBuilding(d.id, +d.d)) { g.world.dirty = true; g.save(); } return this.render();
      case 'honey': return done(c.collectHoney());
      case 'stock': return done(c.collectStock(d.id));
      case 'craft': return done(c.craft(d.id));
      case 'icons': this.icons(); return this.render();
      case 'rfilter': this.rf = d.f; return this.render();
      case 'pfilter': this.pf = d.f; $('#sh-body').scrollTop = 0; return this.render();
      case 'ppick': this.cur.sel = d.id; this.cur.bm = 0; return this.render();
      case 'bedmenu': this.cur.bm = !this.cur.bm; return this.render();
      case 'craftget': return done(c.collectCraft());
      case 'pet': if (c.interact(d.who, d.kind)) g.pets.react(d.who, d.kind); return done(true);
      case 'petgo': { const p = g.pets.list.find(p => p.who === d.who); g.world.focus(p.x, p.y, Math.max(g.world.cam.z, 1.4)); this.close(); return; }
      case 'claim': return done(c.claim(d.id));
      case 'claimcol': return done(c.claimCollection(d.id));
      case 'zone': if (c.unlockZone(d.id)) { g.save(); this.close(); } else this.render(); return;
      case 'zonego': this.close(); g.world.fitZone(d.id); if (c.visit(d.id)) g.save(); return; // į salą – tai ir apsilankymas
      case 'show': return this.showStep(c.D.quests.islands.find(q => q.id === d.id) || c.tale());
      case 'islmodal': return this.islandModal(d.id);
      case 'movemode': this.moveMode = !this.moveMode; if (this.moveMode) { this.close(); this.toast('Uždėk pirštą ant daikto ir tempk ✋'); } else this.render(); return;
      case 'goto': return this.open(d.to);
      case 'photo': this.close(); return this.snap();
      case 'sort': this.invSort = this.invSort === 'n' ? 'name' : 'n'; return this.render();
      case 'nextsong': window.SodasAudio.nextSong(); this.toast('Tuoj skambės kita melodija 🎵'); return;
      case 'set': c.s.settings[d.k] = !c.s.settings[d.k]; g.applySettings(); if (window.SodasAudio) window.SodasAudio.apply(d.k); return done(true);
      case 'ids': A.showIds = !A.showIds; return this.render();
      case 'export': { const blob = new Blob([c.serialize()], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = 'sodas-' + new Date().toISOString().slice(0, 10) + '.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); return; }
      case 'reset': return this.modal('<h2>Ištrinti visą sodą?</h2><p>Šio veiksmo atšaukti negalima.</p>', [['Taip, ištrinti', 'gray', () => g.reset()], ['Ne', '', null]]);
    }
  };
  document.addEventListener('change', e => { if (e.target.id === 'imp' && e.target.files[0]) e.target.files[0].text().then(t => window.SodasGame.importSave(t)); });

  // ---------- Tippen in der Welt ----------
  UI.prototype.tap = function (h) {
    const c = this.c, s = c.s, g = this.g;
    if (h.t === 'placeTile') return;
    if (this.moveMode && this.pickUp(h)) return;
    if (h.t === 'treasure') { c.findTreasure(h.x, h.y); g.save(); return; }
    if (h.t === 'pet') return this.open('gyvunai', { who: h.who });
    if (h.t === 'danger') return g.world.hitDanger();
    if (h.t === 'farm') return g.world.farmTap(h.key); // ūkio gyvūnas atsiliepia
    if (h.t === 'zone') return this.zoneModal(h.id);
    if (h.t === 'island') return this.islandModal(h.id); // kitos salos ženklas
    if (h.t === 'building') {
      if (['bruno_namelis', 'murzes_namelis'].includes(h.id) && c.lv(h.id)) return this.open('gyvunai', { who: h.id.startsWith('bruno') ? 'bruno' : 'murze' });
      if (h.id === 'avilys' && c.honey() >= 1) { c.collectHoney(); g.save(); return; }
      if (c.B[h.id].make && c.stock(h.id) >= 1) { c.collectStock(h.id); g.save(); return; }
      if (h.id === 'dirbtuves' && c.collectCraft()) { g.save(); return; }
      if (h.id === 'turgelis' || h.id === 'prekystalis' && c.lv(h.id)) return this.open('parduotuve', { bid: h.id, tab: s.orders.some(o => Object.entries(o.items).every(([i, n]) => (s.inv[i] || 0) >= n)) ? 'uzsakymai' : 'parduoti' });
      return this.open('pastatas', { id: h.id });
    }
    if (h.t === 'deco') {
      const d = s.decos.find(d => d.uid === h.uid), D = c.DEC[d.id];
      return this.modal(`<h2>${esc(D.name)}</h2><p class="note">${esc(D.cat)} </p><p>${rrb(D.rarity)}</p>`, [['✋ Perkelti', 'alt', () => this.startPlace({ kind: 'deco', id: d.id, uid: d.uid, x: d.x, y: d.y, flip: d.flip })], ['📦 Į sandėlį', 'gray', () => { c.storeDeco(d.uid); g.save(); }], ['Uždaryti', '', null]]);
    }
    const x = h.x, y = h.y, key = x + ',' + y, def = c.bedDef(x, y), I = c.islandOf(x, y);
    if (I && !s.zones[I.id]) { if (this.g.world.terr || I.id === c.nextIsland()) this.islandModal(I.id); return; } // užrakintos salos: 3D matosi visos, 2D – tik kita (§5)
    if (I && c.visit(I.id)) g.save();
    if (!def) { const z = c.zoneAt(x, y); if (z && !s.zones[z]) this.zoneModal(z); return; }
    if (!s.zones[def.zone]) return this.zoneModal(def.zone);
    const b = s.beds[key];
    if (!b.plant) { return this.open('augalai', { bed: { x, y } }); } // langelis aukštas – kameros nekeliam
    if (c.progress(b) >= 1) { c.harvest(x, y); g.save(); return; }
    if (g.world.tool) return this.toast(`${c.P[b.plant].emoji} ${c.P[b.plant].name}: liko ${fmtT(c.remaining(b))}`); // kasant (lapai dengia gretimą žolę) – kortelė neatsidaro, įrankis lieka
    this.open('lysve', { bed: { x, y } }); this.peek(x, y); // mama renkasi: šį augalą ar visą lysvę
  };
  UI.prototype.zoneModal = function (id) {
    if (this.c.Z[id].island) return this.islandModal(id);
    const c = this.c, z = c.Z[id], s = c.s, can = s.level >= z.unlockLevel;
    this.modal(`<h2>${String(z.num).padStart(2, '0')} · ${esc(z.name)}</h2><p>${esc(z.desc)}</p><div class="lines"><div>Reikia: Lv. ${z.unlockLevel} ${s.level >= z.unlockLevel ? '✔' : '✖'}</div><div>🪙 ${z.cost} ${s.coins >= z.cost ? '✔' : '✖'} · ⭐ ${z.stars} ${s.stars >= z.stars ? '✔' : '✖'}</div></div>`,
      can ? [['Atkurti teritoriją', '', () => { c.unlockZone(id); this.g.save(); }], ['Vėliau', 'gray', null]] : [['Gerai', '', null]]);
  };

  // ---------- Salos (2026-12-07) ----------
  UI.prototype.say = function (who, txt) { return `<div class="say">${port(who, 48)}<span><b>${esc(this.c.D.characters.pets[who].name)}:</b> ${esc(txt)}</span></div>`; };
  const hero = id => A.has(id) ? `<img class="hero" src="${A.url(id)}" alt="">` : '';
  UI.prototype.islandModal = function (id) { // kita (užrakinta) sala: kas ji ir kas liko iki atvėrimo
    const c = this.c, I = c.Z[id], e = c.questOpen().find(e => e.kind === 'island'), L = c.D.quests.islands, n = e ? L.findIndex(q => q.opens === id) - L.indexOf(e.q) + 1 : 0; // n – kiek žingsnių iki atvėrimo (su dabartiniu)
    this.modal(`${hero(I.img)}<h2>🔒 ${esc(I.name)}</h2><p>${esc(I.desc)}</p>` + (e ? `<div class="lines"><div>${n > 1 ? `Iki atvėrimo liko užduočių: <b>${n}</b><br>Dabar: ` : 'Kad atsivertų: '}<b>${esc(e.q.title)}</b> (${e.p[0]}/${e.p[1]})<br><small>${esc(e.q.text)}</small></div></div>` : '<div class="lines"><div>Pirmiausia atkurk visus savo sodus – tada prasidės kelionė į salas.</div></div>'),
      e ? [['Rodyk', 'alt', () => this.showStep(e.q)], ['Gerai', '', null]] : [['Gerai', '', null]]);
  };
  UI.prototype.showStep = function (q) { // „Rodyk“ (§6): lysvė, sala, Murzės radinys, pastatas, langas, kur tai daroma, arba pagrindinis sodas; kasti ir tiesti – iškart su įrankiu
    const c = this.c, s = c.s, w = this.g.world, g = q.goal, t = g.t.split('@')[0], tr = t === 'find' && s.treasures.spots.find(o => o.q && o.item === g.id);
    const bid = { upgrade: g.id, build: g.id, make: g.id, craft: 'dirbtuves', collect: 'avilys' }[t], b = bid && s.buildings[bid];
    const bed = (t === 'plant' || t === 'harvest') && Object.keys(s.beds).map(k => k.split(',').map(Number)).find(([x, y]) => c.area(x, y) === (q.at || 'home') && (t === 'plant' ? !s.beds[x + ',' + y].plant : c.progress(s.beds[x + ',' + y]) >= 1)); // tuščia ar subrendusi lysvė
    const sh = { sell: ['parduotuve', 'parduoti'], order: ['parduotuve', 'uzsakymai'], feed: ['gyvunai'], arrange: ['statyti', 'dekoracijos'], decorate: [Object.keys(s.inv).some(i => i.startsWith('deco:')) ? 'statyti' : 'parduotuve', 'dekoracijos'] }[t]; // dekoracija: iš sandėlio, o jei ten nėra – iš parduotuvės
    this.close();
    if (bed) { w.focus(bed[0] + .5, bed[1] + .5, Math.max(w.cam.z, 1.2)); if (t === 'plant') this.open('augalai', { bed: { x: bed[0], y: bed[1] } }); }
    else if (q.at) { w.fitZone(q.at); if (t === 'visit' && c.visit(q.at)) this.g.save(); } // kaip „Eiti ›“: nuvesta į salą – tai ir apsilankymas
    else if (tr) w.focus(tr.x + .5, tr.y + .5, Math.max(w.cam.z, 1.2));
    else if (b) { w.focus(b.x + .5, b.y + .5, Math.max(w.cam.z, 1)); this.open('pastatas', { id: bid }); }
    else if (sh) this.open(sh[0], { tab: sh[1] });
    else w.fitZone('flower_garden');
    if (t === 'mow' || t === 'hay') return this.setTool('mow'); if (t === 'feedherd') return this.open('zole');
    if (t === 'dig' || t === 'path' || t === 'plant' && !bed) this.setTool(t === 'path' ? 'path' : 'dig'); // sodinti nėra kur – pirma iškasti lysvę
  };
  UI.prototype.reveal = function (id) { // atvėrimas (§9): jau išsaugota (main.js), pasaulio animacija, tada langas; s.isl.r – parodyta, po perkrovimo nekartojama
    const c = this.c, g = this.g, w = g.world, I = c.Z[id];
    let once = 0;
    const done = () => {
      if (once++) return; c.s.isl.r[id] = 1; g.save();
      this.modal(`${hero(I.img)}<h2>Atsivėrė ${esc(I.name)}!</h2><div class="lines">${this.say('bruno', I.say.bruno)}${this.say('murze', I.say.murze)}</div>`,
        [['Eime!', '', () => { c.visit(id); g.save(); w.fitZone(id); }]]);
    };
    this.close(); this.park();
    typeof w.reveal === 'function' ? w.reveal(id, done) : done();
  };
  UI.prototype.islandFly = function () { const c = this.c, w = this.g.world, nx = c.nextIsland(); if (nx) w.anim ? w.glide(w.fitView(w.zoneBox(nx)), 1.5) : w.fitZone(nx); }; // „Puiku!“ – skrydis prie debesyse paslėptos salos
  UI.prototype.stoLine = function () { // daiktai nuo tilto galvų ('stored') – visi vienoje eilutėje: po eilutę kiekvienam (3–4) „Puiku!“ nuslinkdavo už ekrano (390x770)
    const n = [...new Set((this.sto || []).splice(0))];
    return n.length ? [`${n.join(', ')} – sandėlyje: kur stovėjo, bus tiltas į salą. Rasi „Statyti“ → „Mano dekoracijos“`] : [];
  };
  UI.prototype.islandIntro = function () { // jau ≥ islandsStart lygio žaidėjai (atnaujinus): tas pats pristatymas kaip 3 lygio lange – kol jo neuždarė (s.isl.i)
    const c = this.c, I = c.Z[c.nextIsland()]; if (!I || this.islQ) return; this.islQ = 1;
    this.modal(`${hero(I.img)}<h2>🌴 Kelionė į salas</h2><p>Už sodo, debesyse, slepiasi salos. Atlik užduotis – ir jos atsivers viena po kitos.</p><div class="lines"><div>🌴 Kelionė į salas – užduotys skiltyje „Dovanos“</div>${this.stoLine().map(m => `<div>${esc(m)}</div>`).join('')}</div>`,
      [['Puiku!', '', () => this.islandFly()]], () => { c.s.isl.i = 1; this.g.save(); });
  };
  UI.prototype.finale = function () { // visos salos atvertos: fejerverkai (world), po akimirkos – šventės langas
    const w = this.g.world; this.close(); this.park();
    if (typeof w.finale === 'function') w.finale();
    setTimeout(() => this.modal(`${hero('ui/story/bell')}<h2>Šventė visose salose!</h2><div class="lines">${this.say('bruno', 'Au! Mes tai padarėm – visi kartu!')}${this.say('murze', 'Dabar visos salos – mūsų. Kaip gražu…')}</div>`,
      [['Valio!', '', null]]), w.anim ? 2500 : 0);
  };

  // ---------- Platzieren ----------
  UI.prototype.pickUp = function (h) { // daiktas paimamas perkelti: perkėlimo režime arba ilgai palaikius pirštą
    const c = this.c, s = c.s;
    if (!h) return false;
    if ((h.t === 'bed' || h.t === 'tile') && s.beds[h.x + ',' + h.y]) { // žemėje – visas sujungtas plotas (plot[0] – paimtas langelis); tvenkinyje ir šiltnamyje – viena lysvė
      const key = h.x + ',' + h.y, z = c.bedDef(h.x, h.y).zone;
      this.startPlace({ kind: 'bed', zone: z, key, uid: 'bed:' + key, x: h.x, y: h.y, plot: !window.SodasCore.SLOT_ZONES[z] && c.plot(h.x, h.y) }); return true;
    }
    if (h.t === 'building' && s.buildings[h.id]) { const b = s.buildings[h.id]; this.startPlace({ kind: 'building', id: h.id, uid: 'b:' + h.id, x: b.x, y: b.y, flip: b.flip }); return true; }
    const d = h.t === 'deco' && s.decos.find(d => d.uid === h.uid);
    if (d) { this.startPlace({ kind: 'deco', id: d.id, uid: d.uid, x: d.x, y: d.y, flip: d.flip }); return true; }
    return false;
  };
  UI.prototype.startPlace = function (p) {
    const c = this.c, w = this.g.world;
    this.close(); this.endTool();
    if (p.x == null) {
      const ctr = w.screenToWorld(w.W / 2, w.H / 2), t = w.toTile(ctr.x, ctr.y);
      let best = null, bd = 1e9;
      const free = p.kind === 'bed' ? (x, y) => c.canPlaceBed(p.zone, x, y) : (x, y) => c.canPlace(x, y);
      if (p.kind === 'bed' && c.zoneAt(Math.floor(t.x), Math.floor(t.y)) !== p.zone) { const z = w.zoneCenter(p.zone); t.x = z.x; t.y = z.y; } // lysvė – savo teritorijoje
      for (const [x, y] of c.cells()) if (free(x, y)) { const d = Math.hypot(x - t.x, y - t.y); if (d < bd) { bd = d; best = [x, y]; } } // namai ir atvertos salos
      if (!best) { this.toast('Nėra laisvos vietos'); return; }
      [p.x, p.y] = best;
      if (p.kind === 'bed') w.focus(best[0] + .5, best[1] + .5, Math.max(w.cam.z, 1));
    }
    if (p.uid && p.ox == null) { const o = p.uid.startsWith('bed:') ? c.s.beds[p.key] : p.uid.startsWith('b:') ? c.s.buildings[p.id] : c.s.decos.find(d => d.uid === p.uid); if (o) { p.ox = o.ox || 0; p.oy = o.oy || 0; p.r = o.r; } } // perkeliant – nuo ten, kur stovi
    w.place = p;
    $('#placebar').classList.remove('hidden');
    $('#pb-store').classList.toggle('hidden', p.kind !== 'deco' || !p.uid);
    const free = !!this.g.world.rideFun && p.kind !== 'bed'; if (free) { if (p.r == null) p.r = p.flip ? 90 : 0; $('#pb-range').value = (360 - p.r) % 360; } // 3D – sukasi laisvai, 2D – dvi pusės
    $('#pb-rot').classList.toggle('hidden', !free); $('#pb-flip').classList.toggle('hidden', free || p.kind === 'bed');
  };
  UI.prototype.confirmPlace = function () {
    const c = this.c, p = this.g.world.place;
    if (p.plot) { if (c.movePlot(p.plot[0][0], p.plot[0][1], p.x, p.y)) { this.g.save(); this.endPlace(); } return; } // nepavyko – priežastį parodo core („fail“)
    const off = { ox: p.ox, oy: p.oy, r: this.g.world.rideFun ? p.r : undefined }, ok = p.kind === 'bed' && !p.uid ? c.buyBed(p.zone, p.x, p.y, off) : p.uid ? c.moveObj(p.uid, p.x, p.y, p.flip, off) : c.placeDeco(p.id, p.x, p.y, p.flip, off);
    if (!ok) return this.toast(p.kind === 'bed' ? (c.s.zones[p.zone] ? 'Lysvę statyk ant žolės savo teritorijoje' : 'Čia negalima') : 'Čia padėti negalima');
    if (p.uid && window.SodasAudio) window.SodasAudio.play('place'); // perkeltas daiktas; naujas skamba per core įvykį
    if (p.kind === 'bed') this.g.world.dirty = true; // žolės kuokštai po lysve perpiešiami
    this.g.save(); this.endPlace();
  };
  UI.prototype.endPlace = function () { this.g.world.place = null; $('#placebar').classList.add('hidden'); };

  // ---------- Sodo darbai: kasti, tiesti takus, užsėti žole (vienu pirštu – bakstelint ar vedant) ----------
  const HINT = { dig: `Bakstelk ar vesk pirštu per žolę – iškasi lysvę`, path: 'Vesk pirštu per žolę – nutiesi taką', grass: 'Bakstelk tuščią lysvę ar taką – vėl užaugs žolė', '': 'Pasirink darbą. Sodą slink pirštu.' };
  const PK = [['p', 'Žemė'], ['pa', 'Smėlis'], ['pc', 'Akmenukai'], ['pg', 'Žvyras'], ['ps', 'Akmenys'], ['pw', 'Drožlės'], ['w', 'Vanduo']]; // takų rūšys (Core.PATHS)
  UI.prototype.setTool = function (t) { // t null – juosta lieka, įrankis išjungtas
    this.close(); if (this.g.world.place) this.endPlace(); this.moveMode = false;
    const w = this.g.world; w.tool = t || null;
    if (t && w.cam.z < .9) w.zoomAt(w.W / 2, w.H * .45, .9); // iš toli langelis tik 29×14 px – pirštas užkabintų kelis (ir kasimas kainuoja)
    $('#toolbar').classList.remove('hidden'); document.body.classList.add('tools'); $('#side').classList.add('hidden'); $('#tb-cost').textContent = this.c.digCost();
    document.querySelectorAll('#toolbar [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
    $('#tb-hint').innerHTML = HINT[t || ''] + (t ? '<small>Vienu pirštu – slinkti · palaikyk ir vesk – daug langelių</small>' : '') + (t === 'path' ? '<span class="pk">' + PK.map(([v, n]) => `<button data-pk="${v}" class="${(this.pathKind || 'p').replace('1', '') === v ? 'on' : ''}">${n}</button>`).join('') + '</span>' + (w.terr && this.pathKind !== 'w' ? `<span class="pk">${[['', 'Platus takas'], ['1', 'Siauras takelis']].map(([v, n]) => `<button data-pn="${v}" class="${(this.slim || '') === v ? 'on' : ''}" aria-pressed="${(this.slim || '') === v}">${n}</button>`).join('')}</span>` : '') : '');
    if (!this.pkBound) { this.pkBound = 1; $('#tb-hint').addEventListener('click', e => { const b = e.target.closest('[data-pk],[data-pn]'); if (b) { if (b.dataset.pn != null) this.slim = b.dataset.pn; const v = b.dataset.pk || (this.pathKind || 'p').replace('1', ''); this.pathKind = v === 'w' ? v : v + (this.slim || ''); this.setTool('path'); } }); }
  };
  UI.prototype.endTool = function () { this.g.world.tool = null; document.body.classList.remove('tools'); $('#toolbar').classList.add('hidden'); $('#side').classList.remove('hidden'); };
  UI.prototype.toolAt = function (x, y, drag) {
    const c = this.c, w = this.g.world, t = w.tool, Core = window.SodasCore, b = c.s.beds[x + ',' + y], kind = c.tileKind(x, y), occ = c.occupied(x, y);
    if (drag) { // vedant pirštu – tik ten, kur pavyks: be pranešimų lavinos
      const ok = t === 'dig' ? c.canEdit(x, y) && kind === 'grass' && !occ : t === 'path' ? c.canEdit(x, y) && (kind === 'grass' && (!occ || occ === 'deco') || kind === 'path' && c.pathOf(x, y) !== (this.pathKind || 'p') || kind === 'water' && c.s.tiles[x + ',' + y] === 'w' && this.pathKind !== 'w') && (this.pathKind !== 'w' || !occ && c.area(x, y) === 'home')
        : t === 'grass' && (b ? !b.plant && !Core.SLOT_ZONES[c.bedDef(x, y).zone] : c.canEdit(x, y) && (kind === 'path' || c.s.tiles[x + ',' + y] === 'w'));
      if (!ok) return false;
      if (t === 'dig' && c.s.coins < c.digCost()) { if (!this.noCoins) { this.noCoins = 1; this.toast('Trūksta monetų'); } return false; } // vienas pranešimas per brūkšnį
    }
    const n = c.events.length, r = t === 'dig' ? c.dig(x, y) : t === 'path' ? c.layPath(x, y, this.pathKind || 'p') : t === 'grass' && c.grassOver(x, y);
    if (r) {
      w.dirty = true; this.saveSoon = 1;
      const I = c.islandOf(x, y); if (I) c.visit(I.id); // dirba saloje – vadinasi, joje apsilankė
      if (t === 'dig' && c.s.treasures.spots.some(o => o.x === x && o.y === y)) c.findTreasure(x, y); // ant tuščios lysvės blizgutis nebepaspaudžiamas – iškasamas
    } else if (!drag && c.events.length === n) this.toast(t === 'path' ? 'Čia jau takas' : kind === 'grass' ? 'Čia jau auga žolė 🌿' : 'Čia negalima'); // core neatsakė – vis tiek paaiškinam
    return r;
  };
  UI.prototype.plotFree = function (x, y) { // „Visame plote“: tuščios to paties ploto ir tos pačios teritorijos lysvės (pirma – bakstelėtoji)
    const c = this.c, z = c.bedDef(x, y).zone;
    return window.SodasCore.SLOT_ZONES[z] ? [] : c.plot(x, y).filter(([a, b]) => !c.s.beds[a + ',' + b].plant && c.bedDef(a, b).zone === z);
  };

  // ---------- Rückmeldungen ----------
  UI.prototype.toast = function (msg, ms) {
    const t = document.createElement('div'); t.innerHTML = eic(esc(msg)); $('#toast').appendChild(t);
    setTimeout(() => t.remove(), ms || 2600);
    while ($('#toast').children.length > 3) $('#toast').firstChild.remove();
  };
  // 📷 Sodo nuotrauka – kaip kambario nuotrauka Mamos namuose: į tą patį albumą (IndexedDB „bruno_murze“), skiltį „Mano nuotraukos“
  UI.prototype.snap = async function () {
    if (this.snapBusy) return; this.snapBusy = true; // dvigubas palietimas – viena nuotrauka; atleidžiama, kai nuotrauka baigta
    const w = this.g.world, src = w.cv, now = Date.now(); let W = Math.min(1080, src.width), H = Math.round(W * src.height / src.width), data, big = '';
    try {
      if (w.shot) { this.toast('📸 Fotografuoju labai ryškiai…'); await new Promise(r => setTimeout(r, 60)); const c8 = w.shot(), k = Math.min(1, 3840 / Math.max(c8.width, c8.height)); big = `${c8.width} × ${c8.height}`; W = Math.round(c8.width * k); H = Math.round(c8.height * k); let c4 = c8; if (k < 1) { c4 = document.createElement('canvas'); c4.width = W; c4.height = H; c4.getContext('2d').drawImage(c8, 0, 0, W, H); this.shotBlob = await new Promise(r => c8.toBlob(r, 'image/jpeg', .92)); } else this.shotBlob = null; data = c4.toDataURL('image/jpeg', .9); } // 3D sode – 4K į albumą, kompiuteryje siunčiama 8K
      else {
      const sky = await new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = 'assets/garden/world/sky_bg.webp'; });
      w.photo = true; w.render(0); w.photo = false; w.dirty = true; // vienas kadras be užrašų virš lysvių
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
      const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#8fd0f0'); gr.addColorStop(.55, '#c6ebf7'); gr.addColorStop(1, '#eaf7e2'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
      if (sky) { const k = Math.max(W / sky.width, H / sky.height); x.drawImage(sky, (W - sky.width * k) / 2, (H - sky.height * k) / 2, sky.width * k, sky.height * k); } // dangus – kaip #sky (cover)
      x.drawImage(src, 0, 0, W, H);
      data = cv.toDataURL('image/jpeg', .88); }
    } catch (e) { w.photo = false; this.snapBusy = false; return this.toast('Šį kartą nufotografuoti nepavyko. Pabandyk dar kartą.'); }
    if (this.c.s.settings.anim) { const fl = document.createElement('div'); fl.className = 'snapfl'; document.body.appendChild(fl); setTimeout(() => fl.remove(), 700); }
    let saved = true;
    try {
      const db = await new Promise((res, rej) => { const q = indexedDB.open('bruno_murze', 1); q.onupgradeneeded = () => q.result.createObjectStore('photos', { keyPath: 'id' }); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      await new Promise((res, rej) => { const tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').put({ id: 's' + now, name: 'Sodas', cat: 'albumas', data, created: now }); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
      db.close();
    } catch (e) { saved = false; }
    const share = () => { // tik pačiai paspaudus „Siųsti“: telefono „Bendrinti“ meniu, kitaip – į atsisiuntimus
      const bin = this.shotBlob ? '' : atob(data.split(',')[1]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const f = new File([this.shotBlob || u], `sodas-${new Date(now).toISOString().slice(0, 10)}.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: 'Bruno ir Murzės sodas' }).catch(() => { });
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      this.toast('Nuotrauka išsaugota į atsisiuntimų aplanką');
    };
    this.modal(`<h2>📸 ${saved ? 'Nuotrauka išsaugota!' : 'Nuotrauka'}</h2><img class="snapimg" src="${data}" alt="Sodo nuotrauka"><p>${saved ? 'Ją rasi Mamos namų albume, skiltyje „Mano nuotraukos“.' : 'Į albumą išsaugoti nepavyko, bet ją gali nusiųsti.'}</p>`, [['📤 Siųsti', 'alt', share], ['Puiku!', '', null]]);
    this.snapBusy = false;
  };
  UI.prototype.modal = function (html, buttons, seen) { // seen – kai langas uždaromas (mygtuku ar šalia): įrašyti, kad parodytas
    if (this.g.world.rv || !$('#modal').classList.contains('hidden')) return void (this.mq = this.mq || []).push([html, buttons, seen]); // jau rodomas langas ar vyksta salos atvėrimas (pvz. lygis ir sala vienu metu) – šis palauks eilėje
    this.cm = [html, buttons, seen]; this.endTool();
    const box = $('#md-box'); box.innerHTML = eic(html) + '<div class="acts"></div>';
    for (const [label, cls, fn] of buttons) { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; b.onclick = () => { this.closeModal(); fn && fn(); }; box.querySelector('.acts').appendChild(b); }
    $('#modal').classList.remove('hidden'); box.scrollTop = 0; // eilėje laukęs langas kitaip atsidarydavo nuslinktas kaip ankstesnis (be antraštės)
  };
  UI.prototype.closeModal = function () {
    const f = this.cm && this.cm[2]; $('#modal').classList.add('hidden'); if (f) f();
    const n = this.mq && this.mq.shift(); if (n) this.modal(n[0], n[1], n[2]);
    else if (this.nq) for (const m of this.nq.splice(0)) this.toast(m, 6000); // pranešimai, laukę, kol bus uždaryti visi langai
  };
  UI.prototype.note = function (msg) { // ilgesnis pranešimas ne ant lango: kol rodomas langas ar salos atvėrimas – palauks
    if (this.g.world.rv || !$('#modal').classList.contains('hidden')) (this.nq = this.nq || []).push(msg); else this.toast(msg, 6000);
  };
  UI.prototype.park = function () { // salos atvėrimas ir šventė neuždengiami: jau atidarytas langas (lygis, grįžimo ataskaita) grįžta į eilės priekį
    if ($('#modal').classList.contains('hidden')) return;
    (this.mq = this.mq || []).unshift(this.cm); $('#modal').classList.add('hidden');
  };
  UI.prototype.news = function (fresh) { // „Kas naujo“ – kartą po naujos versijos (eilėje po „Sveika sugrįžusi“)
    const N = window.SODAS_DATA.news, K = 'sodas_news'; if (!N || !N.items || !N.items.length) return;
    let seen = null; try { seen = localStorage.getItem(K); } catch (e) { }
    const mark = () => { try { localStorage.setItem(K, N.v); } catch (e) { } };
    if (seen === N.v) return; if (fresh) return mark(); // naujam sodui – tik įvadas
    this.modal(`<h2>✨ Kas naujo sode</h2><div class="lines news">${N.items.slice().reverse().map(i => `<div>${esc(i)}</div>`).join('')}</div>`, N.test && this.v_naujoves ? [['🔎 Išbandyti', '', () => this.open('naujoves')], ['Vėliau', 'gray', null]] : [['Puiku!', '', null]], mark);
    setTimeout(() => { for (let e = document.querySelector('.lines.news'); e; e = e.parentElement) e.scrollTop = e.scrollHeight; }, 50); // seniausios viršuje, naujausios apačioje – atsidaro prie „Puiku!“ (mamos prašymu)
  };
  UI.prototype.report = function (r) {
    if (!r || r.seen) return;
    const h = Math.floor(r.away / 3600), m = Math.floor(r.away % 3600 / 60), cr = Math.round(r.credit / 3600 * 10) / 10;
    const L = [];
    if (r.clockBack) L.push('⏰ Telefono laikrodis buvo pasuktas atgal – šis laikas neįskaitytas.');
    if (r.capped) L.push(`🕰️ Sodas dirbo ${cr} val. (daugiau leidžia didesnis sandėlis).`);
    if (r.grown) L.push(`🌱 Užaugo augalų: ${r.grown} (iš viso paruošta ${r.readyNow})`);
    if (r.honey) L.push(`🍯 Bitės pagamino medaus: ${r.honey}`);
    for (const i in r.made || {}) { const it = this.c.itemInfo(i); L.push(`${it.emoji} Ūkyje laukia: ${it.name.toLowerCase()} ×${r.made[i]}`); }
    if (r.crafted) L.push('🛠️ Dirbtuvėse produktas paruoštas');
    if (r.value) L.push(`🪙 Laukia derliaus už ≈ ${num(r.value)} monetų`);
    if (r.treasures) L.push(`🐱 Murzė paslėpė ${r.treasures} daiktus – ieškok blizgučių sode`);
    L.push('🐶 Bruno laukė tavęs prie vartelių!');
    for (const l of r.nb || []) L.push(l); // kaimynai padėjo, kol mamos nebuvo
    if (r.quests) L.push(`✅ Įvykdytos užduotys: ${r.quests}`);
    r.seen = true; this.g.save();
    this.modal(`${A.has('ui/nav_animals') ? `<img class="hero" src="${A.url('ui/nav_animals')}" alt="">` : ''}<h2>Sveika sugrįžusi!</h2><p>Tavęs nebuvo ${h ? h + ' val. ' : ''}${m} min.</p><div class="lines">${L.map(l => `<div>${esc(l)}</div>`).join('')}</div>`,
      [['🧺 Surinkti viską', '', () => { const n = this.c.collectAll(); if (n) this.toast('Surinkta! 🧺'); this.g.save(); }], ['Vėliau', 'gray', null]]);
  };
  UI.prototype.event = function (e) {
    if (window.SodasAudio) window.SodasAudio.ev(e); // garsas pagal įvykį (src/audio.js)
    const c = this.c, w = this.g.world, now = performance.now();
    const dust = k => typeof w.dust === 'function' && w.dust(e.x, e.y, k);
    const coin = txt => { if (now - (this.coinT || 0) > 400) { this.coinT = now; w.floatText(e.x, e.y, txt); } }; // vedant pirštu – ne virš kiekvieno langelio
    switch (e.type) {
      case 'fail': this.toast(e.msg); break;
      case 'harvest': w.floatText(e.x, e.y, `+${e.n} ${c.P[e.id].emoji}${e.seed ? ' +🌰' : ''}`); w.burst(e.x, e.y, 'particles/leaf', 5); break;
      case 'plant': w.burst(e.x, e.y, 'particles/blossom', 4); break;
      case 'water': w.floatText(e.x, e.y, '💧💧'); w.burst(e.x, e.y, 'particles/water', 4, .7); break; // purslai (be animacijų – ne)
      case 'fert': w.burst(e.x, e.y, 'particles/blossom', 3); coin('🧪'); break;
      case 'digUp': dust('dig'); break;
      case 'sell': this.toast(`+${num(c.price(e.id) * e.n)} 🪙`); break;
      case 'order': this.toast(`Užsakymas įvykdytas! +${num(e.coins)} 🪙`); break;
      case 'collect': this.toast(`+${e.n} ${c.itemInfo(e.id).emoji} ${c.itemInfo(e.id).name}`); break;
      case 'craftStart': this.toast('Gamyba pradėta 🛠️'); break;
      case 'upgrade': this.toast(`${c.B[e.id].name}: ${e.lv} lygis! 🎉`); break;
      case 'bed': w.dirty = true; if (e.dug) { dust('dig'); coin(`-${(c.s.beds[e.x + ',' + e.y] || {}).paid || 5} 🪙`); $('#tb-cost').textContent = c.digCost(); } else this.toast('Nauja lysvė! 🌱'); break;
      case 'grass': w.dirty = true; w.reWater(); dust('grass'); if (e.coins) coin(`+${e.coins} 🪙`); break;
      case 'path': w.dirty = true; if (e.w) w.reWater(); dust('path'); break;
      case 'bedMove': w.dirty = true; break;
      case 'bedSold': w.dirty = true; this.toast(`Lysvė parduota · +${num(e.coins)} 🪙`); break;
      case 'zone': w.dirty = true; w.fitZone(e.id); this.toast(`Atkurta: ${c.Z[e.id].name}! 🎉`); if (!c.s.isl.i) this.islandIntro(); break; // paskutinė teritorija – prasideda salos (jei ta pati akimirka kėlė lygį, pristatymas jau lygio lange)
      case 'claim': this.toast('Apdovanojimas gautas! 🎁'); break;
      case 'danger': this.toast(e.kind === 'storm' ? 'Atslenka audros debesis! ⛈️ Bakstelėk jį kelis kartus – nupūsk' : 'Atskrido varnos! 🐦‍⬛ Bakstelėk jas kelis kartus – nuvyk', 5000); break;
      case 'chase': this.toast(`${e.kind === 'storm' ? 'Debesis nupūstas, vėl šviečia saulė! ☀️' : 'Varnos nuvytos! 🎉'} +${num(e.coins)} 🪙`); break;
      case 'find': { const t = c.TREAS.find(t => t.id === e.item) || c.qItem(e.item); w.floatText(e.x, e.y, t.emoji, 16);
        if (e.quest) { const st = (c.D.quests.islands || []).find(q => q.goal.id === e.item && q.who && q.say); // užduoties radinys (butelis): paveikslai, tekstas ir kas rado
          this.modal(`${(QIMG[e.item] || []).map(hero).join('')}<h2>${esc(t.name)}</h2><p>${esc(t.text)}</p>${st ? `<div class="lines">${this.say(st.who, st.say)}</div>` : ''}`, [['Puiku!', '', null]]); }
        else this.toast(e.dup ? `Murzė vėl rado ${t.emoji} ${t.name} · +15 🪙` : `Murzė rado: ${t.emoji} ${t.name}!`); break; }
      case 'island': this.reveal(e.id); break;
      case 'finale': this.finale(); break;
      case 'pet': { const p = this.g.pets.list.find(p => p.who === e.who); w.floatText(p.x - .5, p.y - .5, '❤️', 14);
        if (e.levelUp) this.toast(`Draugystė su ${c.D.characters.pets[e.who].name}: ${c.friend(e.who)} lygis! ❤️`);
        if (e.seed) this.toast(`Bruno iškasė sėklą: ${c.P[e.seed].emoji} ${c.P[e.seed].name}!`); break; }
      case 'gift': this.toast(`Dovana: ${c.DEC[e.id].name} – rasi „Statyti“ → „Mano dekoracijos“`); break;
      case 'stored': (this.sto = this.sto || []).push(c.DEC[e.id] ? c.DEC[e.id].name : 'Dekoracija');
        setTimeout(() => { for (const m of this.stoLine()) this.note(m); }); break; // nuo tilto galvos (core.load); po visų įkėlimo įvykių – ne ant lango; salų pristatymas (tuo pat paleidimu) juos pasiima į savo eilutes – kitaip pranešimas uždengtų salą, prie kurios skrendama
      case 'islandIntro': this.islandIntro(); break;
      case 'level': {
        const L = e.level, isl = !!c.islandStep() && !c.s.isl.i && !this.islQ; // salų pradžia (kol pristatymo nematė) – pirmoje eilutėje, o „Puiku!“ parodo debesyse paslėptą salą
        if (isl) this.islQ = 1;
        const un = [...(isl ? ['🌴 Kelionė į salas – užduotys skiltyje „Dovanos“'] : []), ...c.D.plants.filter(p => !p.amb && !p.mg && p.unlockLevel === L && c.zOpen(p)).map(p => p.emoji + ' ' + p.name), ...c.D.buildings.filter(b => b.unlockLevel === L).map(b => b.emoji + ' ' + b.name),
          ...c.D.decorations.filter(d => d.unlockLevel === L && !d.style && !d.amb).map(d => d.emoji + ' ' + d.name), ...c.D.zones.zones.filter(z => z.unlockLevel === L).map(z => '🗺️ ' + z.name)];
        const sto = isl ? this.stoLine() : []; // daiktai nuo tilto galvų – šiame lange, ne pranešimu ant salos skrydžio metu (žr. 'stored')
        this.modal(`<h2>🎉 ${L} lygis!</h2>${un.length ? '<p>Atrakinta:</p><div class="lines">' + un.map(u => `<div>${esc(u)}</div>`).join('') + '</div>' : ''}${sto.length ? '<div class="lines">' + sto.map(u => `<div>${esc(u)}</div>`).join('') + '</div>' : ''}`,
          [['Puiku!', '', isl ? () => this.islandFly() : null]], () => { c.s.lvSeen = Math.max(c.s.lvSeen, L); if (isl) c.s.isl.i = 1; this.g.save(); }); // uždarytas – po perkrovimo nebekartojamas (core.startPopups)
        break;
      }
    }
    if (this.cur && e.type !== 'fail') this.render();
  };

  UI.kit = { esc, btn, row, fmtT, eic };
  window.SodasUI = UI;
})();
