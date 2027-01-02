// Garsai: tikri gamtos ir gyvūnų įrašai (BigSoundBank, CC0 – assets/garden/sounds/SALTINIAI.txt), ne sintezuoti tonai. Muzika, pasakiški varpeliai ir lietus, bangos, vėjas – tools/muzika.py.
// Variklis kuriamas tik po pirmo palietimo (Android: pointerdown dar nėra gestas), paslėpus sodą – sustabdomas: jokių garsų „iš niekur“.
// Jungikliai: sodo Nustatymai (settings.sound, settings.birds) IR Mamos namų „Garsai“ bei kanalų garsumas ui | pet | amb – pastarieji tik skaitomi.
(function () {
  'use strict';
  const DIR = 'assets/garden/sounds/';
  // vardas: [failai, garsumas 0–1, Mamos namų kanalas, mažiausias tarpas ms, svarba – tame pačiame kadre svarbesnis nustelbia (lygis > derlius)]
  const S = {
    dig: [['dig', 'dig2'], .45, 'ui', 300, 1], path: [['path'], .35, 'ui', 300, 1], grass: [['harvest2'], .3, 'ui', 300, 1],
    plant: [['plant'], .4, 'ui', 300, 1], water: [['water'], .4, 'ui', 600, 1], harvest: [['harvest', 'harvest2'], .45, 'ui', 200, 1],
    place: [['plant'], .3, 'ui', 300, 1], honey: [['bee'], .2, 'ui', 2000, 1], fert: [['path'], .25, 'ui', 300, 1], // trąšų granulės – tylus žvyro traškesys
    coins: [['coins', 'coins2'], .3, 'ui', 400, 2], build: [['build'], .35, 'ui', 1000, 2], bell: [['bell'], .35, 'ui', 800, 2],
    fanfare: [['ding'], .4, 'ui', 1500, 3], // tas pats „pergalės“ skambutis kaip Mamos namuose
    bark: [['bark'], .5, 'pet', 1500, 2], squeak: [['squeak'], .45, 'pet', 1500, 2], sniff: [['sniff'], .5, 'pet', 1500, 1],
    meow: [['meow', 'meow2'], .55, 'pet', 1200, 2], purr: [['purr'], .7, 'pet', 2400, 2],
    sniffIdle: [['sniff'], .3, 'pet', 40000, 1], meowIdle: [['meow', 'meow2'], .35, 'pet', 60000, 1], // Bruno ir Murzė patys – retai
    moo: [['moo', 'moo2'], .45, 'pet', 700, 2], cluck: [['cluck', 'cluck2'], .45, 'pet', 700, 2], quack: [['quack'], .45, 'pet', 700, 2], // ūkio gyvūnai – bakstelėjus (farm)
    baa: [['baa', 'baa2', 'baa3'], .45, 'pet', 700, 2], goat: [['goat', 'goat2'], .45, 'pet', 700, 2], oink: [['oink', 'oink2'], .45, 'pet', 700, 2],
    goose: [['quack'], .5, 'pet', 700, 2], bunny: [['sniff'], .45, 'pet', 700, 2],
    harpa: [['harpa'], .3, 'ui', 2500, 2], dulkes: [['dulkes'], .26, 'ui', 700, 1], vejelis: [['vejelis'], .3, 'ui', 900, 1], burbulas: [['burbulas'], .3, 'ui', 500, 1],
    tuk: [['tuk'], .15, 'ui', 90, 0], step: [['path'], .07, 'ui', 200, 0], stepG: [['harvest2'], .05, 'ui', 200, 0], // mygtukas; žingsneliai taku ir žole
    bird: [['bird1', 'bird2', 'bird3'], .18, 'amb', 20000, 0]
  };
  // žaidimo įvykis -> garsas (fail, craftStart ir kt. – tylūs)
  const EV = { bed: 'dig', digUp: 'dig', path: 'path', grass: 'grass', plant: 'plant', water: 'water', fert: 'fert', harvest: 'harvest',
    sell: 'coins', bedSold: 'coins', upgrade: 'build', claim: 'bell', gift: 'bell', level: 'fanfare', find: 'meow', chase: 'fanfare', dangerHit: 'harvest',
    decorate: 'place', bedMove: 'place', zone: 'fanfare', island: 'fanfare', finale: 'fanfare',
    fence: 'dulkes', myth: 'dulkes', lucky: 'dulkes', brush: 'dulkes', star: 'dulkes', ringup: 'dulkes', perk: 'dulkes', dust: 'dulkes', amb: 'dulkes', skinnew: 'harpa', skin: 'vejelis', style: 'vejelis', nbgive: 'bell', nbmsg: 'burbulas', prankdone: 'bell' };
  const STROKE = { dig: 1, path: 1, grass: 1 }; // vedant pirštu per 10 langelių – vienas garsas, ne 10
  const buf = {}, last = {}, busy = { ui: [-1e9, 0], pet: [-1e9, 0] };
  let AC = null, loaded = false, home = null, nextBird = 0, prevBird = '', stroke = {};
  const set = () => { const G = window.SodasGame; return G && G.core && G.core.s ? G.core.s.settings : {}; };
  const level = ch => { if (!home) return 1; if (home.sound === false) return 0; const v = (home.vol || {})[ch]; return typeof v === 'number' ? v || .35 : 1; }; // kaip Mamos namų volLv
  const musLevel = () => { const st = set(); if (st.music === false) return 0; if (!home) return 1; if (home.music === false) return 0; const v = (home.vol || {}).music; return typeof v === 'number' ? v || .35 : 1; };
  function readHome() { try { const m = window.SodasGame.wallet.read(); home = m && m.settings || null; } catch (e) { home = null; } }
  function unlock() {
    if (document.hidden || set().sound === false && set().music === false) return;
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } readHome(); }
    if (AC.state !== 'running' && AC.state !== 'closed') AC.resume().catch(() => { });
    if (loaded) return; loaded = true;
    const files = new Set(); for (const k in S) S[k][0].forEach(f => files.add(f));
    for (const k of ['harpa', 'dezute', 'marimba', 'kotas', 'stiklas', 'gitara']) files.add('n_' + k);
    files.forEach(f => fetch(DIR + f + '.mp3').then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(b => { buf[f] = b; }).catch(() => { })); // trūksta failo – tas garsas tiesiog tyli
  }
  function play(k, o) {
    const d = S[k], now = performance.now(), st = set(), b = d && busy[d[2]]; o = o || {};
    if (!d || !AC || AC.state !== 'running' || document.hidden || st.sound === false || (d[2] === 'amb' && st.birds === false)) return '';
    if (now - (last[k] || -1e9) < d[3]) return ''; // tas pats garsas per dažnai: 12 lysvių vienu bakstelėjimu – vienas garsas
    if (b && now - b[0] < 150 && d[4] <= b[1]) return ''; // tame pačiame kadre tame kanale jau skamba toks pat ar svarbesnis
    const v = d[1] * (o.vol || 1) * level(d[2]), fs = d[0].filter(f => buf[f] && f !== o.not), f = fs[Math.floor(Math.random() * fs.length)];
    if (v <= 0 || !f) return '';
    const s = AC.createBufferSource(), g = AC.createGain();
    s.buffer = buf[f]; s.playbackRate.value = o.rate || .95 + Math.random() * .1; g.gain.value = v; // nedidelis skirtumas – kartojamas garsas neerzina
    s.connect(g); g.connect(AC.destination); s.start();
    if (k === 'bird') { const W = window.SodasGame && window.SodasGame.world; W && W.birdSong && W.birdSong(buf[f].duration / s.playbackRate.value); } // matomas paukštis gieda kartu (♪)
    last[k] = now; if (b) { b[0] = now; b[1] = d[4]; }
    return f;
  }
  const FARM = { cow: ['moo'], hen: ['cluck'], duck: ['quack'], sheep: ['baa'], goat: ['goat'], pig: ['oink'], goose: ['goose', .72], rabbit: ['bunny', 1.4], horse: ['bunny', .62], alpaca: ['bunny', .9] }; // žąsis – antis žemiau, triušis – uostymas greičiau
  function farm(kd, vol) { const f = FARM[kd]; return f ? play(f[0], { vol, rate: f[1] && f[1] * (.96 + Math.random() * .08) }) : ''; } // vol – patys prabylant tyliau
  function ev(e) { // iš UI.event – kiekvienas žaidimo įvykis
    const t = e.type, later = (k, ms) => setTimeout(() => play(k), ms);
    if (t === 'order') return play('coins', { vol: 1.3 });
    if (t === 'collect') return play(e.id === 'honey' ? 'honey' : 'bell');
    if (t === 'pet') { // kaip Mamos namuose: Bruno – loja, žaislas cypia, uosto; Murzė – murkia, miaukia
      const B = e.who === 'bruno', K = e.kind;
      play(B ? (K === 'play' ? 'squeak' : K === 'feed' ? 'sniff' : 'bark') : (K === 'pet' ? 'purr' : 'meow'));
      if (B && K === 'play') later('bark', 600);
      if (e.levelUp) later('bell', 1200);
      return;
    }
    if (t === 'level' || t === 'zone' || t === 'island' || t === 'finale' || t === 'style') later('harpa', 450);
    if (t === 'skin' || t === 'style') { styleAt = -1e9; musSkip(); } // perdažyta sala – iškart jos muzika
    if (CH[t]) chime(...CH[t]);
    const k = EV[t];
    if (!k || STROKE[k] && stroke[k]) return;
    if (play(k) && STROKE[k]) stroke[k] = 1;
    if (t === 'zone' || t === 'island' || t === 'finale') later('bird', 1500);
  }
  // ---------- Muzika: kiekvienas salos stilius turi savo melodiją, instrumentą ir gamtos foną ----------
  // [pavadinimas, tonacija pustoniais nuo C, kada atsirakina bendrame sąraše (sužaista minučių; be skaičiaus – visada), vakarinė]
  const TUNES = { valsas: ['Sodo valsas', 5, 0, 1], bach: ['Bacho preliudas', 0, 0, 1], gimnopedija: ['Vakaro rasa', 2, 0, 1], rytas: ['Rytas', 4, 20], pavasaris: ['Pavasaris', 4, 60], lopsine: ['Lopšinė', 5, 100, 1], kanonas: ['Kanonas', 2, 160, 1], magija: ['Stebuklų sodas', 2, 240, 1],
    laume: ['Laumių šokis', 4, 330], menuetas: ['Menuetas', 7, 430], ruduo: ['Auksinis ruduo', 9, 540], sakura: ['Sakura', 9, 660, 1], dunojus: ['Balių valsas', 2, 800], regtaimas: ['Linksmuolis', 0, 960], atograzos: ['Saulės sala', 0, 1150], zvaigzdes: ['Žvaigždžių tyla', 4, 1400, 1] };
  // salos išvaizda, visatos stilius arba pasaulio sala: [melodija, natų instrumentas, papildomas fonas]
  const H = 'harpa', D = 'dezute', MA = 'marimba', K = 'kotas', G6 = 'stiklas', GT = 'gitara', WV = 'amb_bangos', WD = 'amb_vejas', UP = 'amb_upelis';
  const STYLE = { pavasaris: ['pavasaris', H, UP], gintaras: ['ruduo', GT, WV], ruduo: ['ruduo', GT, WD], r50: ['regtaimas', MA], ziema: ['laume', D, WD], dzungles: ['atograzos', MA, UP], oaze: ['atograzos', K, UP], r90: ['zvaigzdes', G6], saldu: ['dunojus', D, UP], rifas: ['gimnopedija', G6, WV], grybai: ['magija', D], siulai: ['menuetas', H], cyber: ['zvaigzdes', G6],
    jap: ['sakura', K, UP], knygos: ['menuetas', H], muzika: ['dunojus', GT], karnavalas: ['regtaimas', D], space: ['zvaigzdes', G6, WD], kristalai: ['laume', G6], debesys: ['kanonas', H, WD], sodas: ['magija', H], sala_havajai: ['atograzos', GT, WV], sala_balis: ['atograzos', MA, WV], sala_okinava: ['sakura', K, WV], sala_mijadzima: ['sakura', K, WV], sala_islandija: ['laume', G6, WD],
    sala_santorinis: ['atograzos', GT, WV], sala_kreta: ['ruduo', GT, WV], sala_venecija: ['pavasaris', GT, UP], sala_burano: ['pavasaris', GT, UP], sala_manhatanas: ['regtaimas', MA], sala_trakai: ['menuetas', H, UP], sala_rusne: ['ruduo', GT, WV], sala_zveju: ['ruduo', GT, WV], sala_zvaigzdziu: ['zvaigzdes', G6], sala_siltnamis: ['atograzos', MA], sala_ukis: ['rytas', GT], sala_turgus: ['dunojus', D], sala_draugu: ['magija', H], sala_vaismedziai: ['valsas', H] };
  let styleAt = -1e9, styleId = '';
  function style() { // kurią salą mama dabar mato (tikrinama ne dažniau kaip kas 2 s)
    const now = performance.now(); if (now - styleAt < 2000) return STYLE[styleId]; styleAt = now;
    try { const G = window.SodasGame, w = G.world, c = G.core, q = w.toTile(w.cam.x, w.cam.y), I = c.islandOf(Math.floor(q.x), Math.floor(q.y)), id = I ? I.id : 'home', l = c.skinLook(id); styleId = c.skinAt(id) || (STYLE[id] ? id : l && l.id || ''); } catch (e) { styleId = ''; } // be žemėlapio (testai) – be stiliaus
    return STYLE[styleId];
  }
  // Kiek laiko žaista: sess – šį kartą (min.), muz.m – iš viso (įrašoma; nuo jos atsirakina melodijos)
  let sess = 0, touched = 0;
  const muz = () => { const s = window.SodasGame && window.SodasGame.core && window.SodasGame.core.s; return s ? s.muz || (s.muz = { m: (s.level || 0) * 12 }) : { m: 0 }; }; // jau seniai žaidžiančiai – pagal lygį
  const open = m => Object.keys(TUNES).filter(k => TUNES[k][2] <= m);
  function minute() {
    if (document.hidden || performance.now() - touched > 180000) return; // niekas nežaidžia
    sess++; const z = muz(), a = open(z.m).length; z.m++; const n = open(z.m);
    if (n.length > a) { const k = n[n.length - 1], ui = window.SodasGame.ui; want = k; ui && ui.toast && ui.toast('🎵 Nauja sodo melodija: „' + TUNES[k][0] + '“'); play('harpa'); }
  }
  setInterval(minute, 60000);
  const layer = () => Math.min(1, .12 + sess / 20); // kuo ilgiau žaidžiama, tuo turtingiau: prisideda stygos, varpeliai, antras balsas
  let cur = null, want = '', wantSt = '', musNext = 0, turn = 0, lastTune = '', musBus = null, big = {};
  function getBig(f) { if (!(f in big)) { big[f] = null; fetch(DIR + f + '.mp3').then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(b => { big[f] = b; }).catch(() => { setTimeout(() => { delete big[f]; }, 20000); }); } return big[f]; } // ilgi įrašai – tik kai prireikia; nepavyko – po 20 s dar kartą
  function pick() { // pakaitomis: salos melodija ir atrakinta bendro sąrašo; vakare ir po 45 min. – tik ramios
    const st = style(), h = new Date().getHours(), soft = h >= 20 || h < 6 || sess > 45; wantSt = st ? st[0] : '';
    if (st && turn++ % 2 === 0) return st[0];
    const L = open(muz().m).filter(k => k !== lastTune && k !== wantSt && (!soft || TUNES[k][3])); return L[Math.floor(Math.random() * L.length)] || 'valsas';
  }
  const file = k => k === 'bach' ? 'bach' : 'm_' + k;
  function musStop(sec) { if (!cur) return; const t = AC.currentTime, g = cur.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.0001, t + sec); try { cur.src.stop(t + sec + .1); } catch (e) { } delete big[file(cur.k)]; lastTune = cur.k; cur = null; }
  function musSkip(k) { if (!AC) return; musStop(1.5); turn = 0; want = k || ''; musNext = AC.currentTime + 1.6; }
  function musStart(k, b) {
    const t = AC.currentTime + .1, src = AC.createBufferSource(), out = AC.createGain(), a = AC.createGain(), l = AC.createGain(); src.buffer = b; out.gain.value = k === 'bach' ? .5 : .62;
    if (b.numberOfChannels === 2) { const sp = AC.createChannelSplitter(2), pan = (n, v) => { if (!AC.createStereoPanner) return n.connect(out); const p = AC.createStereoPanner(); p.pan.value = v; n.connect(p); p.connect(out); }; src.connect(sp); sp.connect(a, 0); sp.connect(l, 1); pan(a, -.12); pan(l, .25); } else src.connect(out); // kairysis kanalas – pagrindas, dešinysis – sluoksnis
    l.gain.value = layer(); out.connect(musBus); src.start(t); cur = { k, src, out, l, t, end: t + b.duration, st: wantSt };
  }
  setInterval(() => {
    const L = AC ? musLevel() : 0;
    if (musBus) musBus.gain.value = L; // išjungus – nutyla iškart
    if (!L && cur) musStop(.01);
    if (!L || document.hidden || AC.state !== 'running') return;
    if (!musBus) { musBus = AC.createGain(); musBus.gain.value = L; musBus.connect(AC.destination); }
    const now = AC.currentTime;
    if (cur) {
      cur.l.gain.value += (layer() - cur.l.gain.value) * .02;
      if (now >= cur.end) { delete big[file(cur.k)]; lastTune = cur.k; cur = null; musNext = now + 5 + Math.random() * 8; } // tarp melodijų – kelios sekundės gamtos
      else { const st = style(), id = st ? st[0] : ''; if (id && id !== cur.st && id !== cur.k && now - cur.t > 25) { if (!cur.mv) cur.mv = now; else if (now - cur.mv > 8) { musStop(3); turn = 0; want = ''; musNext = now + 2; } } else cur.mv = 0; } // nukeliavo į kitokią salą – po truputį jos muzika
      return;
    }
    if (now < musNext) return;
    if (!want) want = pick();
    const b = getBig(file(want)); if (b) { const k = want; want = ''; musStart(k, b); }
  }, 200);
  // Pasakiškos natos: sodinant, laistant, skinant – salos instrumentu, skambančios melodijos tonacijoje; dirbant be pertraukos kyla aukštyn
  const CH = { plant: [1, 1], water: [3, -1], harvest: [4, 1], fert: [2, 1], decorate: [2, 1], claim: [3, 1], collect: [2, 1], fence: [5, 1] }, PENTA = [0, 2, 4, 7, 9];
  let chS = 0, chT = -1e9, chL = -1e9;
  function chime(n, dir) {
    const now = performance.now(), st = style(), b = buf['n_' + (st ? st[1] : 'harpa')], v = .17 * level('ui'); if (!AC || AC.state !== 'running' || document.hidden || set().sound === false || !b || v <= 0 || now - chL < 120) return '';
    chS = now - chT < 2500 ? (chS + 1) % 6 : 0; chT = chL = now; const key = TUNES[cur ? cur.k : 'bach'][1], root = key > 6 ? key - 12 : key;
    for (let i = 0; i < n; i++) { const d = dir > 0 ? chS + i : chS + n - 1 - i, s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; s.playbackRate.value = 2 ** ((root + PENTA[d % 5] + 12 * Math.floor(d / 5)) / 12); g.gain.value = v * (i ? .8 : 1); s.connect(g); g.connect(AC.destination); s.start(AC.currentTime + i * .085); }
    return n;
  }
  const song = () => { const n = open(muz().m).length; return { k: cur ? cur.k : want, name: cur ? TUNES[cur.k][0] : '', n, all: Object.keys(TUNES).length, next: n < Object.keys(TUNES).length ? Math.max(1, TUNES[Object.keys(TUNES)[n]][2] - muz().m) : 0 }; };
  // Gamta: dieną (6–21 val.) paukščio giesmelė kas 30–70 s; tik matomame sode, tik kai ką tik niekas neskambėjo; tas pats įrašas iš eilės nekartojamas
  setInterval(() => {
    const now = performance.now(), h = new Date().getHours();
    if (!AC || AC.state !== 'running' || document.hidden || h < 6 || h >= 21) return;
    if (!nextBird) nextBird = now + 8000 + Math.random() * 7000;
    if (now < nextBird || now - Math.max(busy.ui[0], busy.pet[0]) < 3000) return;
    nextBird = now + 30000 + Math.random() * 40000;
    prevBird = play('bird', { not: prevBird }) || prevBird;
  }, 1000);
  // Fonas: tyli gamtos kilpa pagal paros laiką (diena / vakaras / naktis); kiekvienas ratas persidengia 4 s su ankstesniu – sandūros negirdėti. Jungiklis – kaip paukščių (settings.birds), kanalas amb
  const AMB = h => h >= 6 && h < 19 ? 'amb_day' : h >= 19 && h < 22 ? 'amb_eve' : 'amb_night', FADE = 4;
  const rain = () => { try { return !!window.SodasGame.core.weather().rain; } catch (e) { return false; } };
  const SLOT = [{ k: () => AMB(new Date().getHours()), v: .5 }, { k: () => rain() ? 'amb_lietus' : (style() || [])[2] || '', v: .3 }]; // paros fonas ir virš jo – lietus arba salos gamta (bangos, vėjas, upelis)
  function ambStart(o, k, b, at) {
    const s = AC.createBufferSource(), g = AC.createGain(), e = at + b.duration; s.buffer = b;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(1, at + FADE); g.gain.setValueAtTime(1, e - FADE); g.gain.linearRampToValueAtTime(0.0001, e);
    s.connect(g); g.connect(o.bus); s.start(at); s.stop(e + .1);
    o.a = { k, g, s, end: e };
  }
  setInterval(() => {
    if (!AC) return;
    const st = set(), on = st.sound === false || st.birds === false ? 0 : level('amb'), now = AC.currentTime;
    for (const o of SLOT) {
      if (o.bus) o.bus.gain.value = o.v * on; // išjungus – nutyla iškart
      if (!on || document.hidden || AC.state !== 'running') continue;
      if (!o.bus) { o.bus = AC.createGain(); o.bus.gain.value = o.v * on; o.bus.connect(AC.destination); }
      const k = o.k(), b = k && getBig(k);
      if (o.a && o.a.k !== k && o.a.end > now) { const g = o.a.g.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0.0001, now + FADE); o.a.s.stop(now + FADE + .1); delete big[o.a.k]; o.a = null; } // atėjo vakaras, nustojo lyti ar kita sala – švelniai pereina
      if (!b) continue;
      if (!o.a || o.a.end < now) ambStart(o, k, b, now + .05);
      else if (o.a.end - FADE <= now + 1.2) ambStart(o, k, b, o.a.end - FADE);
    }
  }, 1000);
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(e => document.addEventListener(e, unlock, true));
  document.addEventListener('pointerdown', () => { stroke = {}; touched = performance.now(); }, true); // naujas pirštas – naujas brūkšnys
  document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('button, .btn, [data-act]')) play('tuk'); }, true); // mygtukas – tylus medinis „tuk“
  document.addEventListener('visibilitychange', () => {
    if (!AC) return;
    if (document.hidden) AC.suspend().catch(() => { });
    else { readHome(); nextBird = 0; if (set().sound !== false || set().music !== false) AC.resume().catch(() => { }); }
  });
  addEventListener('pageshow', () => AC && readHome()); // grįžus „Atgal“ iš Mamos namų – jų nustatymai galėjo pasikeisti
  // Nustatymai (k – ką mama ką tik perjungė; paleidžiant k nėra): išjungus – nutyla iškart, net jau skambantys; įjungus – trumpas garsas, kad girdėtųsi, jog veikia
  function apply(k) {
    if (!AC) return k && unlock(); // paleidžiant – jokio variklio iki palietimo
    if (set().sound === false && set().music === false) return AC.suspend().catch(() => { }); // garsai ir muzika atskirai – kaip Mamos namuose
    AC.resume().then(() => { if (k === 'sound' || k === 'birds' && set().birds) play(k === 'birds' ? 'bird' : 'bell'); }).catch(() => { });
  }
  function seen(x, y) { // gyvūnas ekrane ir mama nekasa – tik tada jo „savi“ garsai
    const w = window.SodasGame && window.SodasGame.world; if (!w || w.painting) return false;
    const p = window.SodasWorld.iso(x, y), q = w.worldToScreen(p.x, p.y);
    return q.x > 0 && q.x < w.W && q.y > 0 && q.y < w.H;
  }
  const homeOff = k => { readHome(); return !!home && home[k || 'sound'] === false; }; // Mamos namuose „Garsai“ (ar „Rami muzika“) išjungti – sodo jungiklis nieko nekeistų
  window.SodasAudio = { play, ev, farm, apply, seen, unlock, homeOff, chime, song, minute, nextSong: () => { const L = open(muz().m).filter(k => k !== (cur && cur.k)); musSkip(L[Math.floor(Math.random() * L.length)]); } };
})();
