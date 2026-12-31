// Mamos leidimas: vietoj src/main.js (įrašo Mamos-namai/build.js). Paleidžia 3D sodą, o jei telefonas jo nepaveža – įprastą 2D. Išsaugojimas tas pats.
(function () {
  'use strict';
  const K = 'sodas_vaizdas', TRY = 'sodas_3d_try', get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } };
  const D = window.SODAS_DATA, V = '2026-12-31k';
  if (!D.news || D.news.v < V) D.news = { v: V, items: ['🌈 Naujas dangus! Kiekvienam orui – vis kitoks: saulėta jūra su debesimis, rožinis debesų laukas, lietus su vaivorykšte, žydras vėjas.', '🎈 Aldona ir Jonas dabar turi visas tokias pačias salas kaip tu – tik tvarkosi savaip: stato, sodina, perstato. Skrisk pas juos ir padėk visose salose! Mygtukas „Kitas darbas“ parodo, kur eiti.', '🏘️ Turi du kaimynus – Aldoną ir Joną! Jie augina savo sodus net tada, kai žaidimas uždarytas. Aplankyk juos, padėk ir rašyk laiškus – jie atrašys. Mygtukas „Kaimynai“ dešinėje.', '💛 Už pagalbą gauni karmos. Už ją perrenk savo sodą: 50-ųjų, 90-ųjų, saldainių, japoniškas, kibernetinis ar kosminis!', '🏝️ Keturios naujos salos: Draugų, Žvejų, Stilių ir Žvaigždžių. Jos atsiveria einant kaimynų istorija – o jai pasibaigus žaidimas tęsiasi.', '🎣 Naujuose pastatuose gali žvejoti, gauti siuntinių, pasirinkti orą ir sugalvoti norą žvaigždei.', '🎈 Pas tave užsuka svečiai! Kaimynė atskrenda oro balionu, ežiukas ateina prie uogų ir grybų, voverė – prie medelių, o gandras nutupia prie vandens. Paliesk juos – atsakys!', '☁️ Dar neatvertas salas ir sodus dengia cukraus vatos debesys. Dabar matosi visos keturios salos, kurios tavęs laukia! Atvėrus – debesys gražiai prasisklaido.', '💦 Vanduo teka tikroviškai: tvenkinys ir krioklys – vienas vanduo.', '🎬 Kasdien pirmą kartą atidarius sodą, Bruno ir Murzė pasisveikina trumpa scena.', '🏡 Trumpos scenos rodomos ir pastačius pastatą, pasiekus naują lygį ar atvėrus salą. Paliesk ekraną – ir scena praleidžiama.', '🐶 Bruno namas dabar atrodo kaip pats Bruno: pūkuotas, baltais antakiais ir su raudonu antkakliu.', '🐱 Murzės namas – kaip Murzė: margas, geltonai žaliomis akimis, su draskykle.', '🏡 Visi 22 pastatai perdaryti: iš karto matosi, kas ten gyvena ar gaminama.', '🥕 Virš kiekvienos lysvės – paveikslas, kas joje auga, kiek bus derliaus ir kiek liko laukti. Matosi iškart pasėjus!', '🍓 Visi 85 augalai perdaryti: vaisiai, daržovės, gėlės ir grybai atrodo kaip savo paveiksluose.', '🌲 Naujos eglės, ryškesnė žolė ir gražūs šešėliai.', '🎥 Paspaudus „Eiti“, vaizdas sklandžiai nusileidžia prie Bruno ar Murzės, o paspaudus „Grįžti“ – vėl pakyla virš sodo.', '🌻 Visi 85 augalai nauji: tikri žiedlapiai, lapai su gyslelėmis, blizgantys vaisiai. Jie linguoja vėjyje, prasiskiria prieš Bruno ir Murzę, o užaugę smagiai pašoka.', '🐾 Bruno ir Murzė vėl vaikšto į priekį, ne atbulomis.', '🏝️ Sodas dabar tikras 3D! Suk vaizdą, artink ir žiūrėk iš visų pusių. Viskas, ką pasodinai ir pastatei, liko vietoje.', '🐾 Paspausk „Eiti“ ir vaikščiok po salas kaip Bruno ar Murzė.', '🌸 Jei labiau patinka senas vaizdas: „Daugiau“ → „3D vaizdas“ → „Išjungti“.'] };
  const go = v => { set(K, v); set(TRY, null); const G = window.SodasGame; try { G && G.save(); } catch (e) { } location.reload(); };
  const can = () => { try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false; const x = g.getExtension('WEBGL_lose_context'); x && x.loseContext(); return typeof DecompressionStream === 'function' && HTMLScriptElement.supports && HTMLScriptElement.supports('importmap'); } catch (e) { return false; } };
  const ok3 = can();

  const U = window.SodasUI.prototype, v0 = U.v_nustatymai, a0 = U.act; // „Daugiau“: jungiklis
  U.v_nustatymai = function () { const v = v0.call(this), on = !!window.Sodas3D; if (ok3) v.html = v.html.replace('<h3>Nustatymai</h3>', m => m + `<div class="row"><div class="ico"><span class="emo">🏝️</span></div><div class="txt"><b>3D vaizdas</b><small>${on ? 'Įjungtas' : 'Išjungtas'}</small></div><button class="btn small" data-act="vaizdas3d">${on ? 'Išjungti' : 'Įjungti'}</button></div>`); return v; };
  U.act = function (a, ...r) { return a === 'vaizdas3d' ? go(window.Sodas3D ? '2d' : '3d') : a0.call(this, a, ...r); };

  const flat = () => { window.Sodas3D = false; const s = document.createElement('script'); s.src = 'src/main.js'; document.body.appendChild(s); };
  const cached = async () => { // be interneto 3D leidžiamas tik visas atsisiųstas – kitaip trūktų pusės sodo
    if (navigator.onLine) return true;
    try { const l = await (await fetch('assets3d/manifests/integrated.json')).json(); return (await Promise.all(['3d/world3d.js', '3d/vendor/three.module.js', ...l.map(f => 'assets3d/' + f)].map(f => caches.match(new URL(f, location).href, { ignoreSearch: true })))).every(Boolean); } catch (e) { return false; }
  };
  if (get(TRY)) { set(TRY, null); set(K, '2d'); } // praeitą kartą naršyklė užlūžo beleidžiant 3D
  if (!ok3 || get(K) === '2d') return flat();
  cached().then(y => {
    if (!y) return flat();
    window.Sodas3D = true; set(TRY, '1');
    const done = () => set(TRY, null); addEventListener('pagehide', done); document.addEventListener('visibilitychange', () => { if (document.hidden) done(); }); setTimeout(done, 25000);
    setTimeout(() => { const s = navigator.serviceWorker; s && s.controller && s.controller.postMessage('sodas3d'); }, 20000); // likusius 3D failus – fone, kad veiktų ir be interneto
    const m = document.createElement('script'); m.type = 'importmap'; m.textContent = JSON.stringify({ imports: { three: new URL('3d/vendor/three.module.js', location).href } }); document.head.appendChild(m);
    for (const f of ['world3d', 'nature3d', 'terrain3d', 'mat3d', 'dangus3d', 'bloom3d', 'life3d', 'walk3d', 'kino3d', 'debesys3d', 'sveciai3d', 'stiliai3d', 'kaimynai3d', 'vendor/three.module', 'vendor/three.core', 'vendor/loaders/GLTFLoader', 'vendor/utils/BufferGeometryUtils', 'vendor/utils/SkeletonUtils']) { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = '3d/' + f + '.js'; document.head.appendChild(l); } // visas kodas iškart – kitaip kiekvienas failas laukia ankstesnio
    import(new URL('3d/world3d.js', location).href).then(watch, e => { console.error('3D sodas nepasileido', e); if (navigator.onLine) go('2d'); else { done(); location.reload(); } });
  });

  function watch() { // dingęs vaizdas → 2D; ilgai labai stringa → pasiūlyti 2D (vieną kartą)
    let lost = 0, slow = 0, n = 0, t0 = performance.now(), asked = get('sodas_3d_ask');
    const w = () => window.SodasGame && window.SodasGame.world;
    setInterval(() => {
      const t = performance.now(), W = w(); if (document.hidden || !W || !W.gl) { n = 0; t0 = t; return; }
      lost = W.gl.getContext().isContextLost() ? lost + 1 : 0; if (lost >= 2) return go('2d');
      const fps = n * 1000 / (t - t0); n = 0; t0 = t; slow = !W.calm && fps < 13 ? slow + 1 : Math.max(0, slow - 1); // ramybėje (calm) žaidimas pats retina kadrus
      if (slow >= 4 && !asked && !document.querySelector('#modal:not(.hidden)')) { asked = 1; set('sodas_3d_ask', '1'); window.SodasGame.ui.modal('<h2>Sodas stringa?</h2><p>Šis telefonas 3D vaizdą rodo lėtai. Galima įjungti įprastą sodo vaizdą – niekas nedings.</p>', [['Įprastas vaizdas', '', () => go('2d')], ['Palikti 3D', 'alt', null]]); }
    }, 5000);
    const wait = setInterval(() => { const W = w(); if (!W || !W.render) return; clearInterval(wait); const r = W.render; W.render = function (d) { n++; return r.call(this, d); }; }, 200);
  }
})();
