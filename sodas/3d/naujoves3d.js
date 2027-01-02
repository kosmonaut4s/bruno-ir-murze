// Naujovių lenta ir statybos – kaip „Baustelle“ „Political Kombat“ Berlyne: kas nauja, „Nueiti“, „Patinka“ arba „Taisyti“; kur dabar kas nors kuriama, ten stovi kranas ir mama gauna pranešimą.
// Ką tikrinti – data/news.json („test“). Kas statoma – version.json laukas „statybos“ (tools/statybos.js Mamos namuose), jį kas minutę parsiunčia build.js įrašytas naujinimų tikrintuvas.
import * as T from 'three';
import { glb } from './mat3d.js';
const P = window.SodasWorld.prototype, U = window.SodasUI.prototype, R = Math.random, KEY = 'sodas_naujoves', SEEN = 'sodas_statybos', $ = id => document.getElementById(id);
const get = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), tests = () => (window.SODAS_DATA.news || {}).test || [], G = () => window.SodasGame;
const row = (emo, t, s, b) => `<div class="row"><div class="ico"><span class="emo">${emo}</span></div><div class="txt"><b>${t}</b><small>${s}</small></div>${b}</div>`, btn = (a, t, d = '', cls = '') => `<button class="btn small ${cls}" data-act="${a}" ${d}>${t}</button>`;

// ---------- Statybos ----------
P.sites = [];
P.siteSpot = function (zone) { // laisva pievelė arčiausiai teritorijos vidurio; jei mama jos dar neatvėrė – arčiausia jos pačios žemė
  const c = this.c, m = this.zoneCenter(zone), ok = (x, y) => c.walkable(x, y) && c.tileKind(x, y) === 'grass' && !c.occupied(x, y) && !c.s.beds[x + ',' + y]; let best = null, bq = 1e9;
  for (const [x, y] of c.cells()) { if (!c.s.zones[c.zoneAt(x, y)] || !ok(x, y)) continue; let f = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (ok(x + i, y + j)) f++; const q = Math.hypot(x + .5 - m.x, y + .5 - m.y) + (9 - f) * 1.2; if (q < bq) { bq = q; best = [x, y]; } } return best;
};
P.setSites = function (L) { // L: [{id, zona, kas, zingsnis}] – iš interneto, todėl tikrinama
  L = (Array.isArray(L) ? L : []).filter(s => s && typeof s.id === 'string' && this.c.Z[s.zona] && s.kas).slice(0, 4);
  for (const o of this.sites) if (!L.some(s => s.id === o.s.id)) this.scene.remove(o.g);
  this.sites = L.map(s => { const o = this.sites.find(e => e.s.id === s.id); if (o) { o.s = s; return o; } const g = new T.Group(), n = { s, g, t: R() * 9, chk: 0 }; this.scene.add(g); glb('environment/magija/kranas').then(m => { const k = m.clone(); g.add(k); n.arm = k.getObjectByName('strele'); n.hook = k.getObjectByName('kablys'); this.shade = true; }).catch(e => console.warn('kranas:', e.message || e)); return n; });
  const ui = G() && G().ui; if (!ui) return; const old = get(SEEN), now = {}; for (const s of L) { now[s.id] = { kas: String(s.kas), zona: s.zona }; if (old[s.id]) continue;
    ui.modal(`<h2>🏗️ Čia vyksta statybos!</h2><p><b>${esc(s.kas)}</b><br>${esc(this.c.Z[s.zona].name)}</p><p>Tuoj čia bus fantastika! ✨ Kai bus baigta, pranešiu.</p>`, [['Parodyk', '', () => ui.siteGo(s.id)], ['Gerai', 'gray', null]]); }
  for (const id in old) if (!now[id]) { const z = this.c.Z[old[id].zona]; ui.modal(`<h2>🎉 Statybos baigtos!</h2><p><b>${esc(old[id].kas)}</b><br>${esc(z ? z.name : '')}</p><p>Eime pažiūrėti?</p>`, [['Su šviesų šou!', '', () => { const m = this.zoneCenter(z && this.c.s.zones[z.id] ? z.id : 'flower_garden'); this.kinoStart('sviesos', { x: m.x, y: m.y, r: 6 }); }], ['Vėliau', 'gray', null]]); }
  put(SEEN, now); if (ui.cur && ui.cur.name === 'naujoves') ui.render();
};
const ls = P.lifeStep; P.lifeStep = function (dt) { // kranas sukasi, kibirkščiuoja burtai, dunksi plaktukai
  ls.call(this, dt); for (const o of this.sites) {
    if ((o.chk -= dt) < 0) { o.chk = 3; const c = this.c, q = o.q; if (!q || c.occupied(...q) || c.s.beds[q] || c.tileKind(...q) !== 'grass') { o.q = this.siteSpot(o.s.zona); if (o.q) { o.x = o.q[0] + .5; o.y = o.q[1] + .5; o.h = this.terr.height(o.x, o.y); o.g.position.set(o.x, o.h, o.y); this.shade = true; } } }
    o.g.visible = !!o.q && !this.vis && !this.c.at; if (!o.g.visible) continue; const t = o.t += dt, a = Math.sin(t * .35) * 1.5 + Math.sin(t * .13) * .9, u = .5 - .5 * Math.cos(t * .8);
    if (o.arm) o.arm.rotation.y = a; if (o.hook) { const r = .9 + .6 * Math.sin(t * .27); o.hook.position.set(Math.cos(a) * r, 2.4 - u * .55, -Math.sin(a) * r); o.hook.rotation.z = Math.sin(t * 1.9) * .1; }
    if (this.fay && (o.sp = (o.sp || 0) - dt) < 0) { o.sp = .16; const e = t * 1.7; this.spark(o.x + Math.cos(e) * .8, o.h + .1, o.y + Math.sin(e) * .8, ['gold', 'pink', 'blue', 'lila'][Math.floor(R() * 4)], [-Math.sin(e) * .3, .9 + R() * .9, Math.cos(e) * .3], 1.9, .13 + R() * .1, 1.5); }
  }
};
const lb = P.labels; P.labels = function (dt) { // lentelė virš statybų; palietus – kas čia bus
  lb.call(this, dt); if (this.kino || this.photo || this.vis || this.ex || this.c.at) return; const g = this.ctx, d = this.dpr;
  for (const o of this.sites) { if (!o.q) continue; const p = this.project(o.x, o.h + 3.25, o.y); if (!p.on || p.x < -90 || p.x > this.W + 90 || p.y < 0 || p.y > this.H + 40) continue; const k = Math.max(1.5, Math.min(2.1, this.cam.z * 1.5)), z = this.cam.z; g.setTransform(d * k, 0, 0, d * k, p.x * d, p.y * d); this.cam.z = 1; const r = this.bubble(g, 0, 0, '🏗️ Tuoj čia bus fantastika!', 'buy'); this.cam.z = z; if (r) this.hits.unshift({ t: 'site', id: o.s.id, r: [p.x + r[0] * k, p.y + r[1] * k, p.x + r[2] * k, p.y + r[3] * k] }); }
};
const tap = U.tap; U.tap = function (h) { if (h && h.t === 'site') { const o = this.g.world.sites.find(e => e.s.id === h.id); return o && this.modal(`<h2>🏗️ ${esc(o.s.kas)}</h2><p>${o.s.zingsnis ? 'Dabar: ' + esc(o.s.zingsnis) + '.<br>' : ''}Tuoj čia bus fantastika! ✨</p>`, [['Gerai', '', null]]); } return tap.call(this, h); };
U.siteGo = function (id) { const w = this.g.world, o = w.sites.find(e => e.s.id === id); this.close(); if (!o) return; o.q = o.q || w.siteSpot(o.s.zona); if (o.q) w.focus(o.q[0] + .5, o.q[1] + .5, 1.1); };

// ---------- Lenta ----------
U.v_naujoves = function () {
  const D = get(KEY), L = tests(), todo = L.filter(t => !D[t.id]), done = L.filter(t => D[t.id]), S = this.g.world.sites, go = t => btn('nj-go', D[t.id] ? 'Dar kartą' : 'Išbandyti', `data-id="${esc(t.id)}"`, D[t.id] ? 'alt' : '');
  return { title: 'Naujovės', html: (S.length ? '<h3>Dabar statoma</h3>' + S.map(o => row('🏗️', esc(o.s.kas), esc(this.c.Z[o.s.zona].name) + (o.s.zingsnis ? ' · ' + esc(o.s.zingsnis) : ''), btn('nj-site', 'Nueiti', `data-id="${esc(o.s.id)}"`))).join('') : '')
    + `<h3>Išbandyk (${todo.length})</h3>` + (todo.map(t => row(t.e || '✨', esc(t.t), esc(t.how), go(t))).join('') || '<p class="note">Viską jau išbandei. Ačiū! 💛</p>')
    + (done.length ? '<h3>Jau išbandei</h3>' + done.map(t => row(D[t.id].v === 'ok' ? '😍' : '🔧', esc(t.t), D[t.id].v === 'ok' ? 'Patinka' : 'Taisyti: ' + esc(D[t.id].w), go(t))).join('') : '')
    + row('💡', 'Turiu idėją', 'Ko dar norėtum savo sode?', btn('nj-wish', 'Parašyti', '', 'alt')) + (window.SodasCheck ? row('🔄', 'Nauja versija', 'Patikrinti, ar jau yra kas nors naujo', btn('nj-upd', 'Tikrinti', '', 'alt')) : '') };
};
const say = { naujausia: 'Turi pačią naujausią versiją 👍', siunciama: 'Yra nauja versija! Siunčiu… 🎁', yra: 'Nauja versija paruošta – spausk „Atnaujinti“ viršuje ✨', rysys: 'Nėra interneto ryšio' };
U.njSave = function (id, v, w) { // telefone ir Mamos namų knygos kopijoje: ją Mamos namai nusiunčia patys (cloudPush)
  const t = tests().find(e => e.id === id); if (t) { const D = get(KEY); D[id] = { v, w, d: Date.now() }; put(KEY, D); }
  return this.g.wallet.note('nj_' + (t ? id : 'noras_' + Date.now().toString(36)), t ? (v === 'ok' ? '😍 Patinka: ' : '🔧 Taisyti: ') + t.t + (w ? ' – ' + w : '') : '💡 Idėja: ' + w);
};
U.njBar = function (t) { // juostelė apačioje, kol mama bando; t be id – idėja
  const ui = this, old = $('njbar'); if (old) old.remove(); if (!t) return; const b = document.createElement('div'), ask = on => { b.classList.toggle('ask', on); if (on) b.querySelector('textarea').focus(); }; b.id = 'njbar'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Naujovės vertinimas');
  b.innerHTML = `<style>#njbar{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom,0px) + 112px);z-index:6;max-width:520px;margin:auto;padding:12px 14px;border-radius:20px;background:#fff6e0;border:3px solid #c98f4f;box-shadow:0 4px 14px #0006;color:#5a3517;text-align:center;font-size:16px}body.kino #njbar{display:none}#njbar b{display:block;font-size:18px;padding:0 40px}#njbar p{margin:4px 0 8px}#njbar .x{position:absolute;right:4px;top:4px;width:48px;height:48px;border:0;background:none;color:#5a3517;font-size:20px}#njbar textarea{display:none;width:100%;box-sizing:border-box;font:inherit;padding:8px;border-radius:12px;border:2px solid #c9a56a;background:#fff;color:#3a2412;margin-bottom:8px}#njbar.ask textarea{display:block}#njbar .s,#njbar.ask .j{display:none}#njbar.ask .s{display:inline-flex}#njbar .a{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}</style><button class="x" aria-label="Uždaryti">✕</button><b></b><p></p><textarea rows="3" maxlength="600"></textarea><div class="a"><button class="btn j" data-k="ok">😍 Patinka</button><button class="btn alt j" data-k="fix">🔧 Taisyti</button><button class="btn s" data-k="send">Siųsti</button></div>`;
  const A = b.querySelector('textarea'), M = b.querySelector('p'); b.querySelector('b').textContent = t.t; M.textContent = t.how || ''; A.setAttribute('aria-label', A.placeholder = t.id ? 'Kas turėtų būti kitaip?' : 'Rašyk čia…');
  b.onclick = e => { const k = (e.target.closest('button') || { dataset: {} }).dataset.k; if (e.target.closest('.x')) return b.remove(); if (!k) return; if (k === 'fix') return ask(true); const w = A.value.trim(); if (k === 'send' && !w) { M.textContent = 'Parašyk kelis žodžius, kad žinotume, ką keisti.'; return A.focus(); }
    const sent = ui.njSave(t.id, k === 'ok' ? 'ok' : 'fix', w); b.remove(); ui.toast(sent ? 'Ačiū! Atsakymas iškeliaus, kai grįši į Mamos namus 💛' : 'Ačiū! Išsaugota šiame telefone 💛'); const n = t.id && tests().find(q => !get(KEY)[q.id]); if (n) ui.modal(`<h2>Ačiū! 💛</h2><p>Kitas: <b>${esc(n.t)}</b></p>`, [['Išbandyti', '', () => ui.njGo(n.id)], ['Vėliau', 'gray', null]]); };
  document.body.appendChild(b); if (!t.id) ask(true);
};
U.njGo = function (id) {
  const t = tests().find(e => e.id === id), w = this.g.world, c = this.c, a = t && t.at || {}; if (!t) return; this.close(); this.njBar(t);
  if (a.show) return void w.kinoStart('sviesos'); if (a.open) return this.open(a.open);
  if (a.bed) { const k = Object.keys(c.s.beds).sort((x, y) => !!c.s.beds[y].plant - !!c.s.beds[x].plant)[0]; if (k) { const [x, y] = k.split(',').map(Number); return w.focus(x + .5, y + .5, 1.3); } }
  w.glide(w.fitView(w.zoneBox(a.zone && c.s.zones[a.zone] ? a.zone : 'flower_garden')), .8);
};
const act = U.act; U.act = function (a, d, ...r) {
  if (a === 'sviesos') { this.close(); const w = this.g.world; if (!w.anim) return this.toast('Šou rodomas, kai įjungtos animacijos (Daugiau → Animacijos)'); return void w.kinoStart('sviesos'); }
  if (a === 'nj-go') return this.njGo(d.id); if (a === 'nj-site') return this.siteGo(d.id); if (a === 'nj-wish') { this.close(); return this.njBar({ t: '💡 Tavo idėja', how: 'Ko dar norėtum savo sode?' }); }
  if (a === 'nj-upd') return window.SodasCheck(k => this.toast(say[k] || say.rysys)); return act.call(this, a, d, ...r);
};
const vn = U.v_nustatymai; U.v_nustatymai = function () { const v = vn.call(this), n = tests().filter(t => !get(KEY)[t.id]).length; v.html = row('🪩', 'Šviesų šou', 'Sutemsta, ir sodas sušvinta', btn('sviesos', 'Žiūrėti')) + row('🔎', 'Naujovės', n ? `Dar neišbandyta: ${n}` : 'Viskas išbandyta', btn('goto', 'Atidaryti', 'data-to="naujoves"')) + v.html; return v; };
{ const b = document.createElement('button'); b.className = 'round'; b.id = 'b-show'; b.innerHTML = '<span class="emo">🪩</span><small>Šou</small>'; b.setAttribute('aria-label', 'Šviesų šou'); b.onclick = () => G().ui.act('sviesos', {}); $('side').appendChild(b); }
const news = e => { const g = G(); if (g && g.ui) g.world.setSites(e.detail); }; addEventListener('sodas-statybos', news);
const wait = setInterval(() => { if (!G() || !G().ui) return; clearInterval(wait); if (window.SodasSite) G().world.setSites(window.SodasSite); }, 500); // tikrintuvas galėjo atsakyti anksčiau, nei įsikrovė 3D
