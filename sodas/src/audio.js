// Garsai: tikri gamtos ir gyvūnų įrašai (BigSoundBank, CC0 – assets/garden/sounds/SALTINIAI.txt), ne sintezuoti tonai.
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
    bird: [['bird1', 'bird2', 'bird3'], .18, 'amb', 20000, 0]
  };
  // žaidimo įvykis -> garsas (fail, craftStart ir kt. – tylūs)
  const EV = { bed: 'dig', digUp: 'dig', path: 'path', grass: 'grass', plant: 'plant', water: 'water', fert: 'fert', harvest: 'harvest',
    sell: 'coins', bedSold: 'coins', upgrade: 'build', claim: 'bell', gift: 'bell', level: 'fanfare', find: 'meow', chase: 'fanfare', dangerHit: 'harvest',
    decorate: 'place', bedMove: 'place', zone: 'fanfare', island: 'fanfare', finale: 'fanfare' };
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
  const FARM = { cow: ['moo'], hen: ['cluck'], duck: ['quack'], sheep: ['baa'], goat: ['goat'], pig: ['oink'], goose: ['goose', .72], rabbit: ['bunny', 1.4] }; // žąsis – antis žemiau, triušis – uostymas greičiau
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
    const k = EV[t];
    if (!k || STROKE[k] && stroke[k]) return;
    if (play(k) && STROKE[k]) stroke[k] = 1;
    if (t === 'zone' || t === 'island' || t === 'finale') later('bird', 1500);
  }
  // Rami muzika – ta pati originali valso melodija kaip Mamos namuose (Fa mažoras, 3/4, 16 taktų, švelnus pianino tembras), kad sode skambėtų tai, ką mama jau pažįsta
  const MUS_MEL = [[69, 2], [72, 1], [67, 2], [64, 1], [65, 1], [69, 1], [74, 1], [74, 2], [72, 1], [69, 2], [65, 1], [67, 1], [65, 1], [62, 1], [64, 2], [67, 1], [72, 3],
    [72, 2], [69, 1], [76, 2], [72, 1], [74, 1], [72, 1], [70, 1], [69, 2], [65, 1], [67, 1], [70, 1], [74, 1], [72, 2], [64, 1], [65, 3], [0, 3]];
  const MUS_BARS = [[53, 57, 60], [48, 55, 64], [50, 57, 62], [46, 53, 62], [53, 57, 60], [46, 53, 62], [48, 55, 64], [48, 55, 64], [53, 57, 60], [45, 52, 60], [46, 53, 62], [53, 57, 60], [43, 50, 58], [48, 55, 64], [53, 57, 60], [53, 57, 60]];
  const MUS_BEAT = .62, midiF = m => 440 * 2 ** ((m - 69) / 12);
  let musOut = null, musBus = null, musNext = 0, musBeat = 0, musMel = 0, musMelAt = 0, bachEnd = 0;
  const big = {}; // ilgi įrašai (fonas, Bachas) – parsiunčiami tik kai prireikia
  function getBig(f) { if (!(f in big)) { big[f] = null; fetch(DIR + f + '.mp3').then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(b => { big[f] = b; }).catch(() => { }); } return big[f]; }
  function bus() { if (!musOut) { musBus = AC.createGain(); musBus.connect(AC.destination); musOut = AC.createBiquadFilter(); musOut.type = 'lowpass'; musOut.frequency.value = 2400; musOut.connect(musBus); } }
  function pnote(m, t, dur, vol) {
    bus();
    [[1, 'triangle', 1], [2, 'sine', .3], [3, 'sine', .1]].forEach(([k, ty, g0]) => {
      const o = AC.createOscillator(), g = AC.createGain(); o.type = ty; o.frequency.value = midiF(m) * k;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * g0, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(musOut); o.start(t); o.stop(t + dur + .05);
    });
  }
  setInterval(() => {
    const L = AC ? musLevel() : 0;
    if (musBus) musBus.gain.value = L; // išjungus – nutyla iškart, net skambančios natos
    if (!L || document.hidden || AC.state !== 'running') { musNext = 0; return; }
    if (bachEnd) { if (AC.currentTime < bachEnd) return; bachEnd = 0; musBeat = 0; musNext = 0; } // grojo Bachas – po jo vėl valsas nuo pradžios
    if (musNext < AC.currentTime) musNext = AC.currentTime + .1;
    const bach = getBig('bach');
    while (musNext < AC.currentTime + .7) {
      if (musBeat && musBeat % 96 === 0 && bach) { // po dviejų valso ratų – Bacho preliudas (tikras pianino įrašas), paskui vėl valsas
        bus(); const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = bach; g.gain.value = .5; s.connect(g); g.connect(musBus); s.start(musNext + 2);
        bachEnd = musNext + 2 + bach.duration + 3; break;
      }
      const pos = musBeat % 48, bar = Math.floor(pos / 3), b = pos % 3, ch = MUS_BARS[bar], up = Math.floor(musBeat / 48) % 2;
      if (b === 0) pnote(ch[0] - 12, musNext, 2.6, .045); else { pnote(ch[1], musNext, 1.1, .013); pnote(ch[2], musNext, 1.1, .011); }
      if (pos === 0) { musMel = 0; musMelAt = 0; }
      if (pos === musMelAt && musMel < MUS_MEL.length) { const [m, d] = MUS_MEL[musMel]; if (m) pnote(m + 12 * up, musNext, d * MUS_BEAT + .9, up ? .026 : .036); musMelAt += d; musMel++; }
      musNext += MUS_BEAT; musBeat++;
    }
  }, 200);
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
  let amb = null, ambBus = null;
  function ambStart(k, b, at) {
    const s = AC.createBufferSource(), g = AC.createGain(), e = at + b.duration; s.buffer = b;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(1, at + FADE); g.gain.setValueAtTime(1, e - FADE); g.gain.linearRampToValueAtTime(0.0001, e);
    s.connect(g); g.connect(ambBus); s.start(at); s.stop(e + .1);
    return { k, g, s, end: e };
  }
  setInterval(() => {
    if (!AC) return;
    const st = set(), v = st.sound === false || st.birds === false ? 0 : .5 * level('amb');
    if (ambBus) ambBus.gain.value = v; // išjungus – nutyla iškart
    if (!v || document.hidden || AC.state !== 'running') return;
    if (!ambBus) { ambBus = AC.createGain(); ambBus.gain.value = v; ambBus.connect(AC.destination); }
    const k = AMB(new Date().getHours()), b = getBig(k), now = AC.currentTime; if (!b) return;
    if (amb && amb.k !== k && amb.end > now + FADE) { const g = amb.g.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0.0001, now + FADE); amb.s.stop(now + FADE + .1); amb.end = now; } // atėjo vakaras – švelniai pereina
    if (!amb || amb.end < now) amb = ambStart(k, b, now + .05);
    else if (amb.end - FADE <= now + 1.2) amb = ambStart(k, b, amb.end - FADE);
  }, 1000);
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(e => document.addEventListener(e, unlock, true));
  document.addEventListener('pointerdown', () => { stroke = {}; }, true); // naujas pirštas – naujas brūkšnys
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
  window.SodasAudio = { play, ev, farm, apply, seen, unlock, homeOff };
})();
