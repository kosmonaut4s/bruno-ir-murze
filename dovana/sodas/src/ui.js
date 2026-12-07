// Oberfläche: Kopfzeile, Navigation, Bottom-Sheets, Tipp-Aktionen, Rückmeldungen. Alle Spieltexte auf Litauisch.
(function () {
  'use strict';
  const A = window.SodasAssets, $ = s => document.querySelector(s), fmtT = window.SodasWorld.fmtT;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => Math.floor(n).toLocaleString('lt-LT');
  const ic = (id, emoji) => A.has(id) ? `<img src="${A.url(id)}" alt="">` : `<span class="emo">${emoji || '❔'}</span>`;
  const RAR = { common: 'Įprastas', uncommon: 'Neįprastas', rare: 'Retas', epic: 'Epinis', legendary: 'Legendinis' };

  function UI(g) {
    this.g = g; this.c = g.core; this.cur = null; this.moveMode = false; this.last = 0;
    document.querySelectorAll('img[data-asset]').forEach(im => { const u = A.url(im.dataset.asset); if (u) im.src = u; else im.remove(); });
    document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => this.open(b.dataset.open)));
    $('#sh-close').onclick = () => this.close();
    $('#sh-body').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) this.act(b.dataset.act, b.dataset, b); });
    $('#sh-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { this.cur.tab = b.dataset.tab; this.render(); } });
    $('#p-collect').onclick = () => { const n = this.c.collectAll(); if (n) this.toast('Surinkta! 🧺'); this.g.save(); };
    $('#pb-flip').onclick = () => { this.g.world.place.flip = !this.g.world.place.flip; };
    $('#pb-no').onclick = () => this.endPlace();
    $('#pb-ok').onclick = () => this.confirmPlace();
    $('#pb-store').onclick = () => { const p = this.g.world.place; if (p.uid && !p.uid.startsWith('b:')) { this.c.storeDeco(p.uid); this.toast('Padėta į sandėlį'); } this.endPlace(); };
    $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') this.closeModal(); });
    $('#b-dig').onclick = () => this.setTool('dig');
    $('#tb-cost').textContent = window.SodasCore.DIG_COST;
    $('#toolbar').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) this.setTool(this.g.world.tool === b.dataset.tool ? null : b.dataset.tool); }); // aktyvų dar kartą – išjungia
    $('#tb-done').onclick = () => this.endTool();
  }

  // ---------- Kopfzeile, laufend ----------
  UI.prototype.update = function () {
    const c = this.c, s = c.s;
    $('#h-lvl').textContent = s.level;
    $('#h-xp').style.setProperty('--p', Math.min(1, s.xp / c.need(s.level))); // plotis – CSS (ChatGPT juosta su gėlyte kairėje)
    $('#h-coins').textContent = num(s.coins); $('#h-stars').textContent = num(s.stars);
    const st = c.stored(), cap = c.capacity();
    $('#p-store').textContent = `📦 ${st} / ${cap}`; $('#p-store').style.color = st >= cap ? '#c0301e' : '';
    const ready = c.readyBeds().length + (c.honey() >= 1 ? 1 : 0) + (s.craft && s.gt >= s.craft.t0 + s.craft.dur ? 1 : 0);
    $('#p-collect').classList.toggle('hidden', ready < 2);
    $('#p-collect').textContent = `🧺 Surinkti viską (${ready})`;
    const open = c.questOpen().filter(e => !e.claimed), q = open.find(e => e.p[0] >= e.p[1]) || open[0];
    if (q) {
      $('#q-title').textContent = q.p[0] >= q.p[1] ? '✔ Atsiimk apdovanojimą!' : { story: 'Pagrindinė užduotis', daily: 'Dienos užduotis', weekly: 'Savaitės užduotis' }[q.kind];
      $('#q-name').textContent = q.q.title; $('#q-bar').style.width = (100 * q.p[0] / q.p[1]) + '%'; $('#q-count').textContent = q.p[0] + '/' + q.p[1];
      $('#quest').classList.toggle('done', q.p[0] >= q.p[1]);
    }
    const badge = c.questsDone().length + c.collections().filter(e => e.done && !e.claimed).length;
    $('#n-badge').textContent = badge; $('#n-badge').classList.toggle('hidden', !badge);
    const now = performance.now();
    if (this.cur && now - this.last > 1000 && ['pastatas', 'gyvunai'].includes(this.cur.name)) this.render();
    if (this.g.world.place) { const p = this.g.world.place; $('#pb-text').textContent = p.ok ? 'Tempk pirštu kur nori ir spausk „Padėti“' : '🚫 Čia užimta – tempk kitur'; }
    if (!this.g.world.painting) { this.noCoins = 0; if (this.saveSoon) { this.saveSoon = 0; this.g.save(); } } // sodo darbai: išsaugoma pakėlus pirštą, ne už kiekvieną langelį
  };

  // ---------- Sheets ----------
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
    $('#sh-tabs').innerHTML = tabs.map(([k, t]) => `<button data-tab="${k}" class="${k === this.cur.tab ? 'on' : ''}">${t}</button>`).join('');
    const body = $('#sh-body'), sc = body.scrollTop, focus = document.activeElement && document.activeElement.id;
    body.innerHTML = out.tabs ? v.call(this, this.cur.opts, this.cur.tab).html : out.html;
    body.scrollTop = sc;
    if (focus === 'inv-q') { const i = $('#inv-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    this.last = performance.now();
  };
  const row = (ico, title, sub, right, dim) => `<div class="row${dim ? ' dim' : ''}"><div class="ico">${ico}</div><div class="txt"><b>${title}</b><small>${sub}</small></div>${right || ''}</div>`;
  const btn = (act, label, data, cls, dis) => `<button class="btn ${cls || ''}" data-act="${act}" ${Object.entries(data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} ${dis ? 'disabled' : ''}>${label}</button>`;

  UI.prototype.v_augalai = function (o) {
    const c = this.c, s = c.s;
    if (o.bed) {
      const Core = window.SodasCore, b = s.beds[o.bed.x + ',' + o.bed.y], d = c.bedDef(o.bed.x, o.bed.y), free = this.plotFree(o.bed.x, o.bed.y).length;
      const list = c.D.plants.filter(p => p.zone === d.zone || (d.zone === 'greenhouse' && p.type !== 'tree'));
      return { title: 'Ką sodinsime? 🌱', html: `<p class="note">${esc(c.Z[d.zone].name)} · laistymas sutrumpina augimą</p>` + list.map(p => {
        const why = c.canPlant(p.id, d.zone), seeds = s.inv['seed:' + p.id] || 0, poor = !seeds && s.coins < p.seedCost;
        const one = btn('plant', seeds ? `Sodinti (sėkla ×${seeds})` : `🪙 ${p.seedCost}`, { id: p.id }, '', poor);
        return row(ic(`plants/${p.id}/icon`, p.emoji), `${esc(p.name)} <small style="display:inline">· ${RAR[p.rarity]}</small>`,
          `⏱ ${fmtT(p.growthTime / c.speed(d.zone))} · derlius ×${p.harvestYield} · 🪙 ${p.harvestValue}/vnt. · 💧×${p.water}`,
          why ? `<span class="btn gray small">🔒 ${why}</span>` : free > 1 ? `<span class="two">${one}${btn('plantall', `Visame plote (${free})`, { id: p.id }, 'alt', poor)}</span>` : one, !!why);
      }).join('') + `<h3>Ši lysvė</h3><p>${btn('bedmove', '✋ Perkelti lysvę', {}, 'alt small')} ${!Core.SLOT_ZONES[d.zone] ? (b.plant ? '' : btn('bedgrass', '🌿 Užsėti žole', {}, 'small'))
        : s.level >= Core.BED_SELL_LV ? btn('bedsell', '🪙 Parduoti lysvę', {}, 'gray small') : `<span class="btn gray small">🔒 Parduoti nuo ${Core.BED_SELL_LV} lyg.</span>`}</p>` };
    }
    let html = '<p class="note">Augalų atlasas: visi augalai ir kur jie auga. Sodinti – bakstelk laisvą lysvę sode.</p>';
    for (const z of c.D.zones.zones) {
      const ps = c.D.plants.filter(p => p.zone === z.id); if (!ps.length) continue;
      html += `<h3>${z.num}. ${esc(z.name)} ${s.zones[z.id] ? '' : '🔒'}</h3>` + ps.map(p => row(ic(`plants/${p.id}/icon`, p.emoji), esc(p.name) + (s.col.flower_atlas[p.id] ? ' ✔' : ''),
        `Lv. ${p.unlockLevel} · ⏱ ${fmtT(p.growthTime)} · ×${p.harvestYield} · 🪙 ${p.harvestValue} · ${RAR[p.rarity]}${p.regrowTime ? ' · derlius kartojasi' : ''}`, '', s.level < p.unlockLevel || !s.zones[z.id])).join('');
    }
    return { title: 'Augalai', html };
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
      html = '<p class="note">Sėklas gali nusipirkti iš anksto. Sodinant pirmiausia naudojamos jos.</p>' + c.D.plants.filter(p => s.zones[p.zone]).map(p =>
        row(ic(A.has(`plants/${p.id}/seeds`) ? `plants/${p.id}/seeds` : `plants/${p.id}/icon`, p.emoji), `${esc(p.name)} sėklos`, `Turi: ${s.inv['seed:' + p.id] || 0} · Lv. ${p.unlockLevel}`,
          s.level < p.unlockLevel ? `<span class="btn gray small">🔒 Lv. ${p.unlockLevel}</span>` : btn('seed', `🪙 ${p.seedCost}`, { id: p.id }, 'small', s.coins < p.seedCost), s.level < p.unlockLevel)).join('');
    } else {
      html = '<p class="note">Nupirkta dekoracija iškart dedama į sodą. Ją galima perkelti ir pasukti.</p>' + c.D.decorations.map(d =>
        row(ic(`decorations/${d.id}/icon`, d.emoji), esc(d.name), `${esc(d.cat)} · ${RAR[d.rarity]}${s.inv['deco:' + d.id] ? ' · sandėlyje ×' + s.inv['deco:' + d.id] : ''}`,
          s.level < d.unlockLevel ? `<span class="btn gray small">🔒 Lv. ${d.unlockLevel}</span>` : btn('decobuy', `🪙 ${d.cost}`, { id: d.id }, 'small', s.coins < d.cost), s.level < d.unlockLevel)).join('');
    }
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
    return { title: 'Bruno ir Murzė', html };
  };

  UI.prototype.v_uzduotys = function (o, tab) {
    const c = this.c, T = [['uzduotys', 'Užduotys'], ['kolekcijos', 'Kolekcijos']];
    if (!tab) return { title: 'Dovanos ir užduotys', tabs: T };
    const rw = r => [r.coins && `🪙 ${r.coins}`, r.stars && `⭐ ${r.stars}`, r.xp && `XP ${r.xp}`, r.hearts && `❤️ ${r.hearts}`].filter(Boolean).join(' · ');
    let html = '';
    if (tab === 'uzduotys') {
      const K = { story: '📖 Istorija', daily: '☀️ Šiandien', weekly: '📅 Savaitė' };
      let last = '';
      for (const e of c.questOpen()) {
        if (e.kind !== last) { html += `<h3>${K[e.kind]}</h3>`; last = e.kind; }
        const done = e.p[0] >= e.p[1];
        html += row(`<span class="emo">${e.claimed ? '✅' : done ? '🎁' : e.q.who === 'bruno' ? '🐶' : e.q.who === 'murze' ? '🐱' : '🌱'}</span>`, esc(e.q.title),
          `${e.q.text ? esc(e.q.text) + '<br>' : ''}${e.p[0]}/${e.p[1]} · ${rw(e.q.reward)}<div class="bar"><i style="width:${100 * e.p[0] / e.p[1]}%"></i></div>`,
          e.claimed ? '' : btn('claim', 'Atsiimti', { id: e.q.id }, '', !done), e.claimed);
      }
      if (!c.story()) html += '<p class="note">Visos istorijos užduotys atliktos – naujos atsiras kitame etape.</p>';
    } else {
      for (const e of c.collections()) {
        html += `<h3>${esc(e.c.name)} (${e.items.filter(i => i.got).length}/${e.items.length})</h3><p class="note">${esc(e.c.desc)} Apdovanojimas: ${rw(e.c.reward)}</p>
          <div class="grid">${e.items.map(i => `<div class="cell ${i.got ? '' : 'no'}">${i.icon && A.has(i.icon) ? `<img src="${A.url(i.icon)}" alt="">` : `<span class="e emo">${i.emoji}</span>`}${esc(i.name)}</div>`).join('')}</div>
          <p>${e.claimed ? '✅ Atsiimta' : btn('claimcol', 'Atsiimti apdovanojimą', { id: e.c.id }, '', !e.done)}</p>`;
      }
    }
    return { title: 'Dovanos ir užduotys', tabs: T, html };
  };

  UI.prototype.v_zemelapis = function () {
    const c = this.c, s = c.s;
    const n = c.D.zones.zones.filter(z => s.zones[z.id]).length;
    return { title: `Sodo žemėlapis · atkurta ${n}/9`, html: c.D.zones.zones.map(z => {
      const open = s.zones[z.id], can = s.level >= z.unlockLevel;
      return row(`<b style="font-size:22px">${String(z.num).padStart(2, '0')}</b>`, esc(z.name) + (open ? ' ✔' : ''), esc(z.desc) + (open ? '' : `<br>Lv. ${z.unlockLevel} · 🪙 ${z.cost} · ⭐ ${z.stars}`),
        open ? btn('zonego', 'Eiti ›', { id: z.id }, 'alt small') : can ? btn('zone', 'Atkurti', { id: z.id }, 'small', s.coins < z.cost || s.stars < z.stars) : `<span class="btn gray small">🔒 Lv. ${z.unlockLevel}</span>`, !open && !can);
    }).join('') };
  };

  UI.prototype.v_statyti = function (o, tab) {
    const c = this.c, s = c.s, Core = window.SodasCore, T = [['darbai', 'Sodo darbai'], ['lysves', 'Lysvės'], ['pastatai', 'Pastatai'], ['dekoracijos', 'Mano dekoracijos']];
    if (!tab) return { title: 'Statyti ir tobulinti', tabs: T };
    let html = '';
    const job = (t, emo, title, sub) => `<div data-act="tool" data-t="${t}">${row(`<span class="emo">${emo}</span>`, title, sub, '<span class="btn">Pradėti</span>')}</div>`; // visa eilutė – didelis mygtukas
    if (tab === 'darbai') {
      html = '<p class="note">Sodas – tavo! Kask lysves, tiesk takus ir vėl sėk žolę, kur tik nori. Gretimos lysvės susijungia į vieną didelį daržą.</p>' +
        job('dig', '⛏️', 'Kasti lysves', `Bakstelk ar vesk pirštu per žolę · 🪙 ${Core.DIG_COST} už langelį`) +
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
      html = c.D.buildings.map(b => {
        const L = c.lv(b.id), cost = c.upgradeCost(b.id), lock = !s.zones[b.zone] ? '🔒 ' + c.Z[b.zone].name : s.level < b.unlockLevel ? `🔒 Lv. ${b.unlockLevel}` : '';
        return row(ic(`buildings/${b.id}/icon`, b.emoji), `${esc(b.name)} · ${L ? L + ' lygis' : 'nepastatyta'}`, `${esc(b.desc)}<br>${this.effect(b.id)}`,
          lock ? `<span class="btn gray small">${lock}</span>` : L >= b.maxLevel ? '<span class="btn gray small">MAX</span>' : btn('upgrade', `${L ? '⬆' : '🔨'} 🪙 ${cost}`, { id: b.id }, 'small', s.coins < cost), !!lock);
      }).join('');
    } else {
      const decos = Object.keys(s.inv).filter(i => i.startsWith('deco:'));
      html = `<p>${btn('movemode', this.moveMode ? '✔ Baigti perkėlimą' : '✋ Perkelti objektus sode', {}, 'alt')}</p><p class="note">Įjungus perkėlimą uždėk pirštą ant dekoracijos, pastato ar lysvės ir tempk. Ir be šio mygtuko: palaikyk pirštą ant daikto, kol jis pakils, ir tempk.</p>` +
        (decos.length ? decos.map(i => { const d = c.DEC[i.slice(5)]; return row(ic(`decorations/${d.id}/icon`, d.emoji), `${esc(d.name)} ×${s.inv[i]}`, esc(d.cat), btn('decoplace', 'Padėti', { id: d.id }, 'small')); }).join('')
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
      siltnamis: l => `lysvės ${Math.min(12, 4 + 2 * (Math.max(l, 1) - 1))}, augimas ×${c.prod(1, Math.max(1, l)).toFixed(2)}`
    }[id];
    return `<b style="display:inline;font-size:13px">Dabar:</b> ${f(L)}${L < c.B[id].maxLevel ? ` → <b style="display:inline;font-size:13px">${L + 1} lyg.:</b> ${f(L + 1)}` : ''}`;
  };

  UI.prototype.v_pastatas = function (o) {
    const c = this.c, s = c.s, b = c.B[o.id], L = c.lv(o.id), cost = c.upgradeCost(o.id);
    let html = row(ic(`buildings/${b.id}/icon`, b.emoji), `${esc(b.name)} · ${L ? L + ' lygis' : 'nepastatyta'}`, `${esc(b.desc)}<br>${this.effect(b.id)}`,
      L >= b.maxLevel ? '' : btn('upgrade', `${L ? '⬆ Tobulinti' : '🔨 Statyti'} · 🪙 ${cost}`, { id: b.id }, 'small', s.coins < cost || s.level < b.unlockLevel));
    if (o.id === 'avilys' && L) html += row('<span class="emo">🍯</span>', `Medus avilyje: ${Math.floor(c.honey())}`, `Gamina ${c.honeyRate().toFixed(1)}/val., kaupia iki ${Math.round(c.offlineCap() / 3600)} val.`, btn('honey', 'Surinkti', {}, 'small', c.honey() < 1));
    if (o.id === 'dirbtuves' && L) {
      if (s.craft) { const done = s.gt >= s.craft.t0 + s.craft.dur, r = c.REC[s.craft.r]; html += row(`<span class="emo">${c.itemInfo(r.out).emoji}</span>`, esc(r.name), done ? 'Paruošta!' : `Liko ${fmtT(s.craft.t0 + s.craft.dur - s.gt)}<div class="bar"><i style="width:${100 * (s.gt - s.craft.t0) / s.craft.dur}%"></i></div>`, btn('craftget', 'Paimti', {}, 'small', !done)); }
      html += '<h3>Receptai</h3>' + c.D.recipes.recipes.map(r => {
        const need = Object.entries(r.in).map(([i, n]) => { const it = c.itemInfo(i); return `${it.emoji} ${Math.min(s.inv[i] || 0, n)}/${n}`; }).join(' · ');
        const ok = Object.entries(r.in).every(([i, n]) => (s.inv[i] || 0) >= n);
        return row(ic(`production/${r.out}/icon`, c.itemInfo(r.out).emoji), `${esc(r.name)} · 🪙 ${c.itemInfo(r.out).value}`, `${need} · ⏱ ${fmtT(c.craftTime(r.id))}<br><small>${esc(r.chain)}</small>`,
          s.level < r.unlockLevel ? `<span class="btn gray small">🔒 Lv. ${r.unlockLevel}</span>` : btn('craft', 'Gaminti', { id: r.id }, 'small', !ok || !!s.craft), s.level < r.unlockLevel);
      }).join('');
    }
    html += `<p>${btn('bmove', '✋ Perkelti kitur', { id: b.id }, 'alt small')}</p>`;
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
      if (i.startsWith('seed:')) { if (tab !== 'seklos') continue; const p = c.P[i.slice(5)]; it = { name: p.name + ' sėklos', emoji: p.emoji, icon: `plants/${p.id}/seeds` }; }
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
    const AU = window.SodasAudio, snd = !AU ? '' : AU.homeOff() ? row('<span class="emo">🔊</span>', 'Garsai', 'Išjungti Mamos namuose (Nustatymai → Garsai)') : t('sound', 'Garsai', '🔊') + t('birds', 'Paukščių čiulbėjimas', '🐦');
    return { title: 'Nustatymai', html: snd + t('anim', 'Animacijos') + t('fps30', 'Taupus režimas (30 FPS)') +
      row('<span class="emo">🏷️</span>', 'Rodyti trūkstamų grafikų ID', 'Kūrėjui: ant laikinų vaizdų rodomas failo pavadinimas', btn('ids', A.showIds ? 'Išjungti' : 'Įjungti', {}, 'small')) +
      row('<span class="emo">🖼️</span>', 'Grafikų peržiūra', 'Kurios grafikos yra, kurių trūksta', '<a class="btn small" href="tools/vorschau.html" target="_blank">Atidaryti</a>') +
      row('<span class="emo">💾</span>', 'Išsaugoti į failą', 'Atsarginė kopija', btn('export', 'Atsisiųsti', {}, 'small')) +
      row('<span class="emo">📂</span>', 'Atkurti iš failo', 'Pakeičia dabartinį sodą', '<label class="btn small alt">Pasirinkti<input type="file" id="imp" accept=".json" hidden></label>') +
      row('<span class="emo">🗑️</span>', 'Pradėti iš naujo', 'Ištrina visą sodo progresą', btn('reset', 'Ištrinti', {}, 'small gray')) +
      `<p class="note">Bruno ir Murzės sodas · išsaugojimo versija ${window.SodasCore.SAVE_VERSION}</p>` };
  };

  // ---------- Aktionen ----------
  UI.prototype.act = function (a, d) {
    const c = this.c, g = this.g;
    const done = r => { if (r) g.save(); this.render(); return r; };
    const act_bmove = id => { const b = c.s.buildings[id]; g.world.focus(b.x + .5, b.y + .5, Math.max(g.world.cam.z, 1)); return this.startPlace({ kind: 'building', id, uid: 'b:' + id, x: b.x, y: b.y, flip: b.flip }); };
    switch (a) {
      case 'plant': if (c.plant(this.cur.opts.bed.x, this.cur.opts.bed.y, d.id)) { g.save(); this.close(); } else this.render(); return;
      case 'plantall': { const o = this.cur.opts.bed; let n = 0; // pirma sėklos, tada monetos; pritrūkus – sustojama
        for (const [x, y] of this.plotFree(o.x, o.y)) { if (!c.plant(x, y, d.id)) break; n++; }
        if (!n) return this.render(); g.save(); this.close(); this.toast(`Pasodinta: ${n} 🌱`); return; }
      case 'bedgrass': { const o = this.cur.opts.bed; if (c.grassOver(o.x, o.y)) { g.save(); this.close(); } else this.render(); return; }
      case 'tool': return this.setTool(d.t);
      case 'sell': return done(c.sell(d.id, +d.n));
      case 'order': return done(c.fulfill(+d.id));
      case 'seed': return done(c.buySeed(d.id));
      case 'decobuy': if (c.buyDeco(d.id)) { g.save(); this.startPlace({ kind: 'deco', id: d.id }); } else this.render(); return;
      case 'decoplace': return this.startPlace({ kind: 'deco', id: d.id });
      case 'bedbuy': return this.startPlace({ kind: 'bed', zone: d.zone });
      case 'bedmove': { const o = this.cur.opts.bed, key = o.x + ',' + o.y; return this.startPlace({ kind: 'bed', zone: c.bedDef(o.x, o.y).zone, key, uid: 'bed:' + key, x: o.x, y: o.y }); }
      case 'bedsell': { const o = this.cur.opts.bed, b = c.s.beds[o.x + ',' + o.y];
        return this.modal(`<h2>Parduoti lysvę?</h2><p>Gausi 🪙 ${Math.floor((b.paid || 0) / 2)}.${b.plant ? ' Augalas joje dings.' : ''} Vėliau galėsi pasistatyti naują kitoje vietoje.</p>`,
          [['Parduoti', 'gray', () => { if (c.sellBed(o.x, o.y)) { g.save(); this.close(); } }], ['Ne', '', null]]); }
      case 'upgrade': { const first = !c.lv(d.id); if (!c.upgrade(d.id)) return this.render(); g.save();
        if (first) { this.toast('Pastatyta! Pasirink, kur jis stovės ✋'); return act_bmove(d.id); } return this.render(); }
      case 'bmove': return act_bmove(d.id);
      case 'honey': return done(c.collectHoney());
      case 'craft': return done(c.craft(d.id));
      case 'craftget': return done(c.collectCraft());
      case 'pet': if (c.interact(d.who, d.kind)) g.pets.react(d.who, d.kind); return done(true);
      case 'petgo': { const p = g.pets.list.find(p => p.who === d.who); g.world.focus(p.x, p.y, Math.max(g.world.cam.z, 1.4)); this.close(); return; }
      case 'claim': return done(c.claim(d.id));
      case 'claimcol': return done(c.claimCollection(d.id));
      case 'zone': if (c.unlockZone(d.id)) { g.save(); this.close(); } else this.render(); return;
      case 'zonego': this.close(); g.world.fitZone(d.id); return;
      case 'movemode': this.moveMode = !this.moveMode; if (this.moveMode) { this.close(); this.toast('Uždėk pirštą ant daikto ir tempk ✋'); } else this.render(); return;
      case 'goto': return this.open(d.to);
      case 'sort': this.invSort = this.invSort === 'n' ? 'name' : 'n'; return this.render();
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
    if (h.t === 'zone') return this.zoneModal(h.id);
    if (h.t === 'building') {
      if (['bruno_namelis', 'murzes_namelis'].includes(h.id) && c.lv(h.id)) return this.open('gyvunai', { who: h.id.startsWith('bruno') ? 'bruno' : 'murze' });
      if (h.id === 'avilys' && c.honey() >= 1) { c.collectHoney(); g.save(); return; }
      if (h.id === 'dirbtuves' && c.collectCraft()) { g.save(); return; }
      if (h.id === 'turgelis') return this.open('parduotuve', { tab: s.orders.some(o => Object.entries(o.items).every(([i, n]) => (s.inv[i] || 0) >= n)) ? 'uzsakymai' : 'parduoti' });
      return this.open('pastatas', { id: h.id });
    }
    if (h.t === 'deco') {
      const d = s.decos.find(d => d.uid === h.uid), D = c.DEC[d.id];
      return this.modal(`<h2>${esc(D.name)}</h2><p class="note">${esc(D.cat)} · ${RAR[D.rarity]}</p>`, [['✋ Perkelti', 'alt', () => this.startPlace({ kind: 'deco', id: d.id, uid: d.uid, x: d.x, y: d.y, flip: d.flip })], ['📦 Į sandėlį', 'gray', () => { c.storeDeco(d.uid); g.save(); }], ['Uždaryti', '', null]]);
    }
    const x = h.x, y = h.y, key = x + ',' + y, def = c.bedDef(x, y);
    if (!def) { const z = c.zoneAt(x, y); if (z && !s.zones[z]) this.zoneModal(z); return; }
    if (!s.zones[def.zone]) return this.zoneModal(def.zone);
    const b = s.beds[key];
    if (!b.plant) return this.open('augalai', { bed: { x, y } });
    if (c.progress(b) >= 1) { c.harvest(x, y); g.save(); return; }
    const p = c.P[b.plant];
    if (b.water < p.water) { c.water(x, y); g.save(); return; }
    this.toast(`${p.emoji} ${p.name}: liko ${fmtT(c.remaining(b))}`);
  };
  UI.prototype.zoneModal = function (id) {
    const c = this.c, z = c.Z[id], s = c.s, can = s.level >= z.unlockLevel;
    this.modal(`<h2>${String(z.num).padStart(2, '0')} · ${esc(z.name)}</h2><p>${esc(z.desc)}</p><div class="lines"><div>Reikia: Lv. ${z.unlockLevel} ${s.level >= z.unlockLevel ? '✔' : '✖'}</div><div>🪙 ${z.cost} ${s.coins >= z.cost ? '✔' : '✖'} · ⭐ ${z.stars} ${s.stars >= z.stars ? '✔' : '✖'}</div></div>`,
      can ? [['Atkurti teritoriją', '', () => { c.unlockZone(id); this.g.save(); }], ['Vėliau', 'gray', null]] : [['Gerai', '', null]]);
  };

  // ---------- Platzieren ----------
  UI.prototype.pickUp = function (h) { // daiktas paimamas perkelti: perkėlimo režime arba ilgai palaikius pirštą
    const c = this.c, s = c.s;
    if (!h) return false;
    if ((h.t === 'bed' || h.t === 'tile') && s.beds[h.x + ',' + h.y]) { const key = h.x + ',' + h.y; this.startPlace({ kind: 'bed', zone: c.bedDef(h.x, h.y).zone, key, uid: 'bed:' + key, x: h.x, y: h.y }); return true; }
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
      for (let y = 0; y < w.N; y++) for (let x = 0; x < w.N; x++) if (free(x, y)) { const d = Math.hypot(x - t.x, y - t.y); if (d < bd) { bd = d; best = [x, y]; } }
      if (!best) { this.toast('Nėra laisvos vietos'); return; }
      [p.x, p.y] = best;
      if (p.kind === 'bed') w.focus(best[0] + .5, best[1] + .5, Math.max(w.cam.z, 1));
    }
    if (p.uid && p.ox == null) { const o = p.uid.startsWith('bed:') ? c.s.beds[p.key] : p.uid.startsWith('b:') ? c.s.buildings[p.id] : c.s.decos.find(d => d.uid === p.uid); if (o) { p.ox = o.ox || 0; p.oy = o.oy || 0; } } // perkeliant – nuo ten, kur stovi
    w.place = p;
    $('#placebar').classList.remove('hidden');
    $('#pb-store').classList.toggle('hidden', p.kind !== 'deco' || !p.uid);
    $('#pb-flip').classList.toggle('hidden', p.kind === 'bed');
  };
  UI.prototype.confirmPlace = function () {
    const c = this.c, p = this.g.world.place;
    const off = { ox: p.ox, oy: p.oy }, ok = p.kind === 'bed' && !p.uid ? c.buyBed(p.zone, p.x, p.y, off) : p.uid ? c.moveObj(p.uid, p.x, p.y, p.flip, off) : c.placeDeco(p.id, p.x, p.y, p.flip, off);
    if (!ok) return this.toast(p.kind === 'bed' ? (c.s.zones[p.zone] ? 'Lysvę statyk ant žolės savo teritorijoje' : 'Čia negalima') : 'Čia padėti negalima');
    if (p.uid && window.SodasAudio) window.SodasAudio.play('place'); // perkeltas daiktas; naujas skamba per core įvykį
    if (p.kind === 'bed') this.g.world.dirty = true; // žolės kuokštai po lysve perpiešiami
    this.g.save(); this.endPlace();
  };
  UI.prototype.endPlace = function () { this.g.world.place = null; $('#placebar').classList.add('hidden'); };

  // ---------- Sodo darbai: kasti, tiesti takus, užsėti žole (vienu pirštu – bakstelint ar vedant) ----------
  const HINT = { dig: `Bakstelk ar vesk pirštu per žolę – iškasi lysvę (🪙\u00a0${window.SodasCore.DIG_COST}\u00a0už\u00a0langelį)`, path: 'Vesk pirštu per žolę – nutiesi taką', grass: 'Bakstelk tuščią lysvę ar taką – vėl užaugs žolė', '': 'Pasirink darbą. Sodą slink pirštu.' };
  UI.prototype.setTool = function (t) { // t null – juosta lieka, įrankis išjungtas
    this.close(); if (this.g.world.place) this.endPlace(); this.moveMode = false;
    const w = this.g.world; w.tool = t || null;
    if (t && w.cam.z < .9) w.zoomAt(w.W / 2, w.H * .45, .9); // iš toli langelis tik 29×14 px – pirštas užkabintų kelis (ir kasimas kainuoja)
    $('#toolbar').classList.remove('hidden'); $('#side').classList.add('hidden');
    document.querySelectorAll('#toolbar [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
    $('#tb-hint').innerHTML = HINT[t || ''] + (t ? '<small>Dviem pirštais – slinkti ir didinti</small>' : '');
  };
  UI.prototype.endTool = function () { this.g.world.tool = null; $('#toolbar').classList.add('hidden'); $('#side').classList.remove('hidden'); };
  UI.prototype.toolAt = function (x, y, drag) {
    const c = this.c, w = this.g.world, t = w.tool, Core = window.SodasCore, b = c.s.beds[x + ',' + y], kind = c.tileKind(x, y), occ = c.occupied(x, y);
    if (drag) { // vedant pirštu – tik ten, kur pavyks: be pranešimų lavinos
      const ok = t === 'dig' ? c.canEdit(x, y) && kind === 'grass' && !occ : t === 'path' ? c.canEdit(x, y) && kind === 'grass' && (!occ || occ === 'deco')
        : t === 'grass' && (b ? !b.plant && !Core.SLOT_ZONES[c.bedDef(x, y).zone] : c.canEdit(x, y) && kind === 'path');
      if (!ok) return false;
      if (t === 'dig' && c.s.coins < Core.DIG_COST) { if (!this.noCoins) { this.noCoins = 1; this.toast('Trūksta monetų'); } return false; } // vienas pranešimas per brūkšnį
    }
    const n = c.events.length, r = t === 'dig' ? c.dig(x, y) : t === 'path' ? c.layPath(x, y) : t === 'grass' && c.grassOver(x, y);
    if (r) {
      w.dirty = true; this.saveSoon = 1;
      if (t === 'dig' && c.s.treasures.spots.some(o => o.x === x && o.y === y)) c.findTreasure(x, y); // ant tuščios lysvės blizgutis nebepaspaudžiamas – iškasamas
    } else if (!drag && c.events.length === n) this.toast(t === 'path' ? 'Čia jau takas' : kind === 'grass' ? 'Čia jau auga žolė 🌿' : 'Čia negalima'); // core neatsakė – vis tiek paaiškinam
    return r;
  };
  UI.prototype.plotFree = function (x, y) { // „Visame plote“: tuščios to paties ploto ir tos pačios teritorijos lysvės (pirma – bakstelėtoji)
    const c = this.c, z = c.bedDef(x, y).zone;
    return window.SodasCore.SLOT_ZONES[z] ? [] : c.plot(x, y).filter(([a, b]) => !c.s.beds[a + ',' + b].plant && c.bedDef(a, b).zone === z);
  };

  // ---------- Rückmeldungen ----------
  UI.prototype.toast = function (msg) {
    const t = document.createElement('div'); t.textContent = msg; $('#toast').appendChild(t);
    setTimeout(() => t.remove(), 2600);
    while ($('#toast').children.length > 3) $('#toast').firstChild.remove();
  };
  UI.prototype.modal = function (html, buttons) {
    this.endTool();
    const box = $('#md-box'); box.innerHTML = html + '<div class="acts"></div>';
    for (const [label, cls, fn] of buttons) { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; b.onclick = () => { this.closeModal(); fn && fn(); }; box.querySelector('.acts').appendChild(b); }
    $('#modal').classList.remove('hidden');
  };
  UI.prototype.closeModal = function () { $('#modal').classList.add('hidden'); };
  UI.prototype.report = function (r) {
    if (!r || r.seen) return;
    const h = Math.floor(r.away / 3600), m = Math.floor(r.away % 3600 / 60), cr = Math.round(r.credit / 3600 * 10) / 10;
    const L = [];
    if (r.clockBack) L.push('⏰ Telefono laikrodis buvo pasuktas atgal – šis laikas neįskaitytas.');
    if (r.capped) L.push(`🕰️ Sodas dirbo ${cr} val. (daugiau leidžia didesnis sandėlis).`);
    if (r.grown) L.push(`🌱 Užaugo augalų: ${r.grown} (iš viso paruošta ${r.readyNow})`);
    if (r.honey) L.push(`🍯 Bitės pagamino medaus: ${r.honey}`);
    if (r.crafted) L.push('🛠️ Dirbtuvėse produktas paruoštas');
    if (r.value) L.push(`🪙 Laukia derliaus už ≈ ${num(r.value)} monetų`);
    if (r.treasures) L.push(`🐱 Murzė paslėpė ${r.treasures} daiktus – ieškok blizgučių sode`);
    L.push('🐶 Bruno laukė tavęs prie vartelių!');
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
      case 'harvest': w.floatText(e.x, e.y, `+${e.n} ${c.P[e.id].emoji}`); w.burst(e.x, e.y, 'particles/leaf', 5); break;
      case 'plant': w.burst(e.x, e.y, 'particles/blossom', 4); break;
      case 'water': w.floatText(e.x, e.y, '💧💧'); break;
      case 'sell': this.toast(`+${num(c.price(e.id) * e.n)} 🪙`); break;
      case 'order': this.toast(`Užsakymas įvykdytas! +${num(e.coins)} 🪙`); break;
      case 'collect': this.toast(`+${e.n} ${c.itemInfo(e.id).emoji} ${c.itemInfo(e.id).name}`); break;
      case 'craftStart': this.toast('Gamyba pradėta 🛠️'); break;
      case 'upgrade': this.toast(`${c.B[e.id].name}: ${e.lv} lygis! 🎉`); break;
      case 'bed': w.dirty = true; if (e.dug) { dust('dig'); coin(`-${window.SodasCore.DIG_COST} 🪙`); } else this.toast('Nauja lysvė! 🌱'); break;
      case 'grass': w.dirty = true; dust('grass'); if (e.coins) coin(`+${e.coins} 🪙`); break;
      case 'path': w.dirty = true; dust('path'); break;
      case 'bedSold': w.dirty = true; this.toast(`Lysvė parduota · +${num(e.coins)} 🪙`); break;
      case 'zone': w.dirty = true; w.fitZone(e.id); this.toast(`Atkurta: ${c.Z[e.id].name}! 🎉`); break;
      case 'claim': this.toast('Apdovanojimas gautas! 🎁'); break;
      case 'find': { const t = c.TREAS.find(t => t.id === e.item); w.floatText(e.x, e.y, t.emoji, 16); this.toast(e.dup ? `Murzė vėl rado ${t.emoji} ${t.name} · +15 🪙` : `Murzė rado: ${t.emoji} ${t.name}!`); break; }
      case 'pet': { const p = this.g.pets.list.find(p => p.who === e.who); w.floatText(p.x - .5, p.y - .5, '❤️', 14);
        if (e.levelUp) this.toast(`Draugystė su ${c.D.characters.pets[e.who].name}: ${c.friend(e.who)} lygis! ❤️`);
        if (e.seed) this.toast(`Bruno iškasė sėklą: ${c.P[e.seed].emoji} ${c.P[e.seed].name}!`); break; }
      case 'gift': this.toast(`Dovana: ${c.DEC[e.id].name} – rasi „Statyti“ → „Mano dekoracijos“`); break;
      case 'level': {
        const L = e.level, un = [...c.D.plants.filter(p => p.unlockLevel === L).map(p => p.emoji + ' ' + p.name), ...c.D.buildings.filter(b => b.unlockLevel === L).map(b => b.emoji + ' ' + b.name),
          ...c.D.decorations.filter(d => d.unlockLevel === L).map(d => d.emoji + ' ' + d.name), ...c.D.zones.zones.filter(z => z.unlockLevel === L).map(z => '🗺️ ' + z.name)];
        this.modal(`<h2>🎉 ${L} lygis!</h2>${un.length ? '<p>Atrakinta:</p><div class="lines">' + un.map(u => `<div>${esc(u)}</div>`).join('') + '</div>' : ''}`, [['Puiku!', '', null]]);
        break;
      }
    }
    if (this.cur && e.type !== 'fail') this.render();
  };

  window.SodasUI = UI;
})();
