// Asset-Registry im Browser: lädt Grafiken bei Bedarf, zeichnet Sprites/Animationen und erkennbare Platzhalter.
(function () {
  'use strict';
  const REG = window.SODAS_ASSETS || {};
  const imgs = {}, MIP = new WeakMap(); // kopijos pagal paveikslo objektą – nauja sala (naujas drobės objektas) turi savo kopijas
  const A = {
    reg: REG, showIds: false, onLoad: null, pending: 0, // pending – kiek grafikų dar kraunasi (įkėlimo uždanga laukia 0)
    has(id) { return !!REG[id]; },
    url(id) { return REG[id] ? REG[id].f : null; },
    // Bild holen (lädt beim ersten Aufruf). Gibt null, solange nicht geladen oder nicht vorhanden.
    img(id) {
      const r = REG[id]; if (!r) return null;
      if (!imgs[id]) {
        if (/^islands\//.test(id) && window.createImageBitmap) { // salos (~5,6 MB iššifravus): iššifruojama ne pagrindinėje gijoje – su Image pirmas piešimas stabdydavo kadrą 100–300 ms
          imgs[id] = {}; A.pending++;
          fetch(r.f).then(q => q.blob()).then(b => createImageBitmap(b)).then(bm => { A.pending--; bm.ok = true; imgs[id] = bm; A.onLoad && A.onLoad(id); }, () => { A.pending--; load(id, r); }); // nepavyko (file://, sena naršyklė) – įprastas Image
        } else load(id, r);
      }
      return imgs[id].ok ? tinted(id, imgs[id]) : null;
    },
    preload(ids) { ids.forEach(id => A.img(id)); },
    // Iš anksto sumažinta kopija, kai piešiama gerokai mažiau nei šaltinis: 200 px augalas kas kadrą mažinamas iki ~18 px – lėtai, ypač nutolinus.
    // dev – plotis ekrane (ekrano taškais). Kopija – ketvirtadalio oktavos žingsniais, tad ekrane ≤19 % didesnė nei reikia; kiekvienam dydžiui – viena kopija.
    mip(im, dev) {
      const ratio = im.width / dev; if (!(ratio >= 2)) return im;
      const q = Math.floor(4 * Math.log2(ratio)); let m = MIP.get(im); if (!m) MIP.set(im, m = []);
      if (m[q]) return m[q];
      const f = Math.pow(2, q / 4), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(im.width / f)); cv.height = Math.max(1, Math.ceil(im.height / f));
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cv.width, cv.height);
      return m[q] = cv;
    },
    unmip(im) { MIP.delete(im); }, // perpieštai drobei (reljefo podėlis tas pats objektas) – senos kopijos nebetinka
    // Animationsbild zur Zeit t (ms). Nicht-Schleifen bleiben auf dem letzten Bild stehen.
    frame(r, t) {
      const f = r.fr; if (!f) return 0;
      const total = f.durs.reduce((a, b) => a + b, 0);
      if (!f.loop && t >= total) return f.n - 1;
      let x = t % total;
      for (let i = 0; i < f.n; i++) { x -= f.durs[i]; if (x < 0) return i; }
      return f.n - 1;
    },
    animLength(id) { const r = REG[id]; return r && r.fr ? r.fr.durs.reduce((a, b) => a + b, 0) : 2000; },
    // Sprite mit Ankerpunkt an (x,y) und Weltbreite w zeichnen. Gibt Rechteck für die Trefferprüfung zurück oder null.
    draw(ctx, id, x, y, w, flip, alpha) {
      const r = REG[id], im = A.img(id);
      if (!im) return null;
      const h = w * r.h / r.w, ax = r.a[0], ay = r.a[1];
      const x0 = x - w * ax, y0 = y - h * ay;
      ctx.save();
      if (alpha != null) ctx.globalAlpha *= alpha;
      if (flip) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      const m = ctx.getTransform(); // m.a, m.b – ekrano mastelis (skersai nekeičia)
      ctx.drawImage(A.mip(im, w * Math.hypot(m.a, m.b)), x0, y0, w, h);
      ctx.restore();
      return [x0, y0, x0 + w, y0 + h];
    },
    // Animationsstreifen: Bildhöhe in Weltpixeln = fh * scale
    drawAnim(ctx, id, t, x, y, scale, flip) {
      const r = REG[id], im = A.img(id);
      if (!im || !r.fr) return null;
      const f = r.fr, i = A.frame(r, t), w = f.fw * scale, h = f.fh * scale;
      const x0 = x - w * r.a[0], y0 = y - h * r.a[1];
      ctx.save();
      if (flip) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      ctx.drawImage(im, i * f.fw, 0, f.fw, f.fh, x0, y0, w, h);
      ctx.restore();
      return [x0, y0, x0 + w, y0 + h];
    },
    // Platzhalter: bewusst „unfertig“ (gestrichelt, halbtransparent), zeigt Icon oder Emoji und optional die Asset-ID.
    placeholder(ctx, x, y, w, h, opt) {
      opt = opt || {};
      const x0 = x - w / 2, y0 = y - h;
      ctx.save();
      ctx.fillStyle = opt.fill || 'rgba(255,255,255,.35)';
      ctx.strokeStyle = 'rgba(90,60,30,.55)'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]);
      rr(ctx, x0, y0, w, h, Math.min(8, w / 4)); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      const s = Math.min(w, h) * (opt.iconScale || 0.8);
      const ic = opt.icon && A.img(opt.icon);
      if (ic) ctx.drawImage(ic, x - s / 2, y0 + (h - s) / 2, s, s);
      else if (opt.emoji) { ctx.fillStyle = '#000'; ctx.font = `${Math.round(s * .8)}px Baloo,"Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(opt.emoji, x, y0 + h / 2 + 1); }
      if (A.showIds && opt.id) { ctx.font = '5px sans-serif'; ctx.fillStyle = '#5a2c0e'; ctx.textAlign = 'center'; ctx.fillText(opt.id, x, y0 - 2); }
      ctx.restore();
      return [x0, y0, x0 + w, y0 + h];
    }
  };
  function load(id, r) {
    const im = imgs[id] = new Image();
    let once = 0, left = 1; A.pending++; const dec = () => { if (left) { left = 0; A.pending--; } };
    const fin = x => { dec(); x.ok = true; imgs[id] = x; A.onLoad && A.onLoad(id); };
    const done = () => { if (once++) return; const g = grade(id, im); if (g !== im || !window.createImageBitmap) return fin(g); createImageBitmap(im).then(fin, () => fin(im)); }; // ImageBitmap lieka iššifruotas – Image naršyklė išmesdavo ir vėl iššifruodavo kadre (strigtelėjimai)
    im.onerror = () => { dec(); im.bad = true; console.warn('Asset nicht ladbar:', r.f); };
    im.src = r.f; // decode() – iššifruojama fone; anksčiau pirmas drawImage tai darydavo kadre ir sodas strigtelėdavo, kai kamera užkliūdavo naują vietą
    if (im.decode) im.decode().then(done, () => { im.onload = done; if (im.complete && im.naturalWidth) done(); }); else im.onload = done;
  }
  // Sodo stiliai 2D vaizde: salos, pastatų, dekoracijų ir vandens paveikslai vieną kartą perdažomi (kopija laikoma, kol stilius uždėtas)
  const PART = [[/^world\/(water\/|terrain\/(water|waterfall))/, 'wat'], [/^(islands\/|world\/(paths\/|terrain\/(?!cloud|bed|lilypad)))/, 'isl'], [/^buildings\/.*\/lv/, 'bld'], [/^decorations\/.*\/world/, 'dec']];
  let tint = {}, TC = {};
  A.setTint = t => { tint = t; TC = {}; }; // {dalis: [spalva, stiprumas]}
  function tinted(id, im) {
    let p; for (const k in tint) { p = PART.find(q => q[0].test(id)); break; } const q = p && tint[p[1]]; if (!q || REG[id].fr) return im; if (TC[id]) return TC[id];
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = im.width; cv.height = im.height; g.drawImage(im, 0, 0); g.globalCompositeOperation = 'color'; g.globalAlpha = q[1]; g.fillStyle = q[0]; g.fillRect(0, 0, cv.width, cv.height); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); cv.ok = true; return TC[id] = cv;
  }
  const GRADE = /^(buildings|decorations|plants)\/|^world\/terrain\/(bed|bridge|lilypad)/;
  function grade(id, im) { // pritaikymas prie ryškios salos; jei naršyklė nemoka filter – paliekam kaip yra
    if (!GRADE.test(id) || REG[id].fr) return im;
    try {
      const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
      const g = cv.getContext('2d'); if (!('filter' in g)) return im;
      g.filter = 'saturate(1.18) contrast(1.08) brightness(1.04)'; g.drawImage(im, 0, 0); cv.ok = true; return cv;
    } catch (e) { return im; }
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  A.rr = rr;
  window.SodasAssets = A;
})();
