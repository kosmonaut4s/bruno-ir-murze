// Radiniai sode: kaimynų staigmenos (dėžutės), Bambeklio pokštai ir gintarėliai močiutės krautuvėlei. Kas ir kur guli – core.nb() (src/draugai.js), palietus – src/kaimynai.js.
import * as T from 'three';
const P = window.SodasWorld.prototype, SZ = { dovana: .95, gintaras: .85, pokstas_zole: 1.05, pokstas_balos: 1, pokstas_dazai: 1, pokstas_nykst: 1.15, kiausinis1: 1, kiausinis2: 1, kiausinis3: 1, parduotuve: 1.5 };
P.finds = function (want) { // kviečia world3d.js sync()
  const b = this.c.s.nb; if (!b || b.fake) return; const put = (k, m, x, y, hit) => want('g:' + k, m, () => { const o = this.async('radiniai/' + m, k); o.userData.find = m; o.userData.z = SZ[m]; o.userData.ph = Math.random() * 6; o.scale.setScalar(SZ[m]); return o; }, { x: +x, y: +y }, hit);
  for (const g of b.sup || []) put(g.u, 'dovana', g.x, g.y, { t: 'sup', u: g.u });
  if (b.pr) for (const q of b.pr.q) put('p' + q, 'pokstas_' + b.pr.k, ...q.split(','), { t: 'prank', q });
  if (b.ah) for (const q of b.ah.q) put('a' + q, 'gintaras', ...q.split(','), { t: 'amb', q });
  const g = this.c.s.px; if (g) { g.q.forEach(q => put('e' + q, 'kiausinis' + (1 + q.charCodeAt(0) % 3), ...q.split(','), { t: 'egg', q })); if (g.shop && this.c.pxOpen(Date.now())) put('px' + g.shop, 'parduotuve', ...g.shop.split(','), { t: 'px' }); } // dienos kiaušiniai ir paslaptinga parduotuvė (src/paslaptis.js)
};
const rd = P.render; P.render = function (dt) { // staigmena pašokinėja, gintaras sukasi ir žėri, pokštai kvatoja
  if (this.anim && !this.vis) { this.gT = (this.gT || 0) + dt; const tw = this.gT > .9; if (tw) this.gT = 0; for (const [k, o] of this.obj) { const m = k[0] === 'g' && o.userData.find; if (!m) continue; const t = this.t + o.userData.ph, z = o.userData.z, y0 = o.userData.y0 == null ? o.userData.y0 = o.position.y : o.userData.y0; if (Math.abs(o.position.y - y0) > .4) o.userData.y0 = o.position.y;
    if (m === 'dovana') { const h = Math.max(0, Math.sin(t * 2.6)) ** 2; o.position.y = o.userData.y0 + h * .16; o.scale.set(z * (1 - h * .06), z * (1 + h * .1), z * (1 - h * .06)); } else if (m === 'gintaras') { o.rotation.y = t * .9; o.position.y = o.userData.y0 + .05 + Math.sin(t * 2) * .035; } else if (m[0] === 'k') { const s = Math.sin(t * 9) * .12 * (Math.sin(t * .9) > .55); o.rotation.z = s; } else if (m !== 'pokstas_dazai' && m !== 'parduotuve') { const s = Math.sin(t * 7) * .05 * (Math.sin(t * .8) > .3); o.scale.set(z * (1 - s), z * (1 + s * 1.6), z * (1 - s)); }
    if (tw && !m.startsWith('pok') && Math.random() < .55) this.burst(o.position.x - .5, o.position.z - .5, 'particles/sparkle', 2, .7); } }
  return rd.call(this, dt);
};
