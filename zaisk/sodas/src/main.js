// Start, Spielschleife, Speichern (mit Sicherungskopie), Rückkehr aus dem Hintergrund.
(function () {
  'use strict';
  const KEY = 'bms_sodas_v1', BAK = KEY + '_bak';
  const D = window.SODAS_DATA, Core = window.SodasCore;
  const core = new Core(D);
  const G = window.SodasGame = { core };

  // Laden: Hauptstand, sonst Sicherung, sonst neues Spiel. Kaputte Stände werden nie überschrieben, sondern beiseitegelegt.
  function load() {
    const now = Date.now();
    for (const k of [KEY, BAK]) {
      const txt = localStorage.getItem(k); if (!txt) continue;
      try { core.load(Core.unwrap(txt), now); return k === BAK ? 'backup' : 'ok'; }
      catch (e) { console.warn('Spielstand', k, 'unbrauchbar:', e.message); localStorage.setItem(k + '_defekt_' + now, txt); }
    }
    core.newState(now); return 'new';
  }
  // Bendros letenėlės su Mamos namais: sodas atidaromas iš …/sodas/, ta pati naršyklės saugykla. Atskirai paleistas sodas (be Mamos namų įrašo) turi savo monetas.
  const WKEY = /\/dovana\//.test(location.pathname) ? 'bmd_v1' : 'bm_jolita_v1';
  const wallet = G.wallet = {
    read() { try { const o = JSON.parse(localStorage.getItem(WKEY)); return o && o.v && typeof o.paws === 'number' && isFinite(o.paws) ? o : null; } catch (e) { return null; } },
    pull() { // Mamos namų letenėlės -> sodo monetos; pirmą kartą sodo monetos pridedamos prie letenėlių
      const m = this.read(), s = core.s; if (!m) return;
      if (!s.walletMerged) { m.paws += Math.max(0, Math.floor(s.coins)); s.walletMerged = 1; localStorage.setItem(WKEY, JSON.stringify(m)); }
      s.coins = m.paws; this.credits = Math.floor(m.credits) || 0;
      // draugystė: Mamos namų care[who].xp (lygis = ⌊√(xp/30)⌋+1) -> sodo širdelės, kad sodo lygis sutaptų; 1 širdelė = 3 XP
      m.care = m.care || {}; let ch = !s.friendMerged;
      for (const who of ['bruno', 'murze']) {
        const c = m.care[who] = m.care[who] || { xp: 0 };
        if (!s.friendMerged) c.xp += Math.max(0, Math.floor(s.pets[who].hearts)) * XP_PER_HEART;
        s.pets[who].hearts = this.heartsBase[who] = heartsFor(c.xp);
      }
      if (ch) { s.friendMerged = 1; localStorage.setItem(WKEY, JSON.stringify(m)); }
    },
    note(k, a) { // mamos atsakymas apie naujovę – į Mamos namų knygos kopiją; ją Mamos namai patys nusiunčia
      const m = this.read(); if (!m) return false;
      (m.book = m.book || {})['sodas_' + k] = { a, d: new Date().toISOString() }; (m.sync = m.sync || {}).dirty = 1;
      try { localStorage.setItem(WKEY, JSON.stringify(m)); return true; } catch (e) { return false; }
    },
    heartsBase: {},
    addCredits(n) { // kiaušiniai ir paslaptinga parduotuvė; iškart į Mamos namus
      const m = this.read(), v = m && (Math.floor(m.credits) || 0) + n; if (!m || v < 0) return false; m.credits = v; (m.sync = m.sync || {}).dirty = 1;
      try { localStorage.setItem(WKEY, JSON.stringify(m)); this.credits = v; return true; } catch (e) { return false; }
    },
    push() { // sodo monetos ir naujos širdelės -> Mamos namai (keičiami tik šie laukai)
      const m = this.read(), s = core.s; if (!m || !s.walletMerged) return;
      let ch = m.paws !== s.coins; m.paws = Math.max(0, Math.floor(s.coins));
      if (s.friendMerged && m.care) for (const who of ['bruno', 'murze']) {
        const d = Math.floor(s.pets[who].hearts - (this.heartsBase[who] || 0)), c = m.care[who];
        if (d > 0 && c) { c.xp += d * XP_PER_HEART; ch = true; }
        if (c) s.pets[who].hearts = this.heartsBase[who] = heartsFor(c.xp); // sodo lygis visada = Mamos namų lygis
      }
      if (ch) localStorage.setItem(WKEY, JSON.stringify(m));
    }
  };
  core.bank = { get: () => wallet.credits == null ? null : wallet.credits, add: n => wallet.addCredits(n) };
  const XP_PER_HEART = 3;
  function heartsFor(xp) { // Mamos namų lygis ir pažanga jame -> tiek pat sodo lygio pagal širdelių slenksčius
    const T = D.characters.hearts, L = Math.min(T.length, Math.floor(Math.sqrt(Math.max(0, xp) / 30)) + 1);
    if (L >= T.length) return T[T.length - 1];
    const lo = 30 * (L - 1) ** 2, hi = 30 * L ** 2;
    return T[L - 1] + Math.floor((xp - lo) / (hi - lo) * (T[L] - T[L - 1]));
  }
  let locked = false; // nach Reset/Import: pagehide beim Neuladen darf den neuen Stand nicht überschreiben
  G.save = function () {
    if (locked) return;
    try { wallet.push(); } catch (e) { console.error('Letenėlės neįrašytos', e); }
    try {
      const cur = localStorage.getItem(KEY);
      if (cur) localStorage.setItem(BAK, cur);
      localStorage.setItem(KEY, core.serialize());
    } catch (e) { console.error('Speichern fehlgeschlagen', e); G.ui && G.ui.toast('⚠️ Nepavyko išsaugoti'); }
  };
  G.reset = function () { locked = true; localStorage.removeItem(KEY); localStorage.removeItem(BAK); location.reload(); };
  G.importSave = function (txt) {
    try { const c2 = new Core(D); c2.load(Core.unwrap(txt), Date.now()); G.save(); locked = true; localStorage.setItem(KEY, txt); location.reload(); }
    catch (e) { G.ui.toast('Failas netinka: ' + e.message); }
  };
  G.applySettings = function () {
    const st = core.s.settings;
    document.body.classList.toggle('noanim', !st.anim); if (G.world.iconBtn) G.world.iconBtn();
    if (G.world.anim !== st.anim) G.world.dirty = true; // siūbuojantys kuokštai – į reljefo podėlį arba iš jo
    G.world.anim = G.pets.anim = st.anim;
  };

  const state = load();
  const world = G.world = new window.SodasWorld(core, document.getElementById('world'));
  const pets = G.pets = new window.SodasPets(core);
  world.pets = pets;
  const ui = G.ui = new window.SodasUI(G);
  world.onTap = h => ui.tap(h);
  world.onPress = h => { if (ui.moveMode) ui.pickUp(h); }; // perkėlimo režime: prisilietus prie daikto jis iškart tempiamas
  world.onHold = h => !world.tool && ui.pickUp(h); // ilgas paspaudimas – bet kurį daiktą galima paimti ir tempti (ir tuos, kurių bakstelėjimas atidaro meniu); sodo darbų metu pirštas – įrankis
  world.onTool = (x, y, drag) => ui.toolAt(x, y, drag); // kasti / takas / žolė: bakstelint (drag false) ar vedant pirštu
  window.SodasAssets.onLoad = id => { if (id.startsWith('world/')) world.dirty = true; };
  G.applySettings();
  // Wichtige Grafiken vorladen (Rest bei Bedarf)
  window.SodasAssets.preload(Object.keys(window.SODAS_ASSETS).filter(id => /^(world|particles|characters\/\w+\/(idle|walk))/.test(id))); // particles – kad pirmas derlius nebūtų be dalelių

  const report = core.resume(Date.now());
  wallet.pull();
  world.resize(); world.fitZone('flower_garden');
  if (state === 'backup') ui.toast('Atkurta iš atsarginės kopijos');
  G.save();
  const pend = core.ISL.find(I => core.s.zones[I.id] && !core.s.isl.r[I.id]); // atvėrimas nutrūko (uždaryta animacijos metu) – parodyti dar kartą
  if (pend) core.emit('island', { id: pend.id });
  core.startPopups(); // nutrūkęs lygio langas arba salų pristatymas jau ≥3 lygio žaidėjams – įvykiai pirmame kadre, po ataskaitos lango (eilėje)

  let last = performance.now(), saveT = 0, uiT = 0;
  const QK = 'sodas_raiska', [q0, c0, d0] = (() => { try { return JSON.parse(localStorage.getItem(QK)) || []; } catch (e) { return []; } })(), day = Math.floor(Date.now() / 864e5); let qCap = d0 > day - 7 && c0 || world.qTop || 1, qDay = d0 > day - 7 ? d0 : day; if (q0 && world.qTop) { world.dq = Math.min(q0, qCap); world.resize(); } const keepQ = () => { if (world.qTop) try { localStorage.setItem(QK, JSON.stringify([world.dq, qCap, qDay])); } catch (e) { } }; // kokią raišką šis įrenginys ištraukia be strigimo – prisimenama, po savaitės bandoma aukštesnė
  let slow = 0, smooth = 0, downs = 0, touchT = performance.now(); for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(ev, () => { touchT = performance.now(); }, { passive: true, capture: true });
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = (now - last) / 1000, step = Math.min(.2, dt), idle = now - touchT;
    const calm = now - touchT > 2500 && !world.tw && !world.rv && !world.fin && !world.visB && !world.fx.length; // niekas neliečia, kamera stovi, nėra efektų – užtenka 30 kadrų (telefonas nekaista)
    world.calm = calm; if (dt < (core.s.settings.fps30 || calm ? (calm && idle > 60000 ? 1 / 8 : calm && idle > 20000 ? 1 / 16 : 1 / 34) : 1 / 65)) return; // ilgiau niekas neliečia – 15, po minutės 7 kadrai (telefonas kaito nuo nuolatinių 30) // 1/34: 120 Hz ekrane – kas 4-as kadras tolygiai (1/31 kartais praleisdavo 5) // ne daugiau 60 FPS: 120 Hz telefonai kitaip piešia dvigubai; Taupus režimas ir ramybė – 30
    last = now;
    core.tick(step, Date.now());
    pets.update(step);
    for (const e of core.events.splice(0)) { if (e.type === 'pet' || e.type === 'island' || e.type === 'finale') G.save(); ui.event(e); pets.event && pets.event(e); } // draugystė iškart į Mamos namus; sala – išsaugota prieš animaciją; Bruno ir Murzė reaguoja į viską
    world.render(step);
    if (boot && (now - t0 > 300 && !window.SodasAssets.pending || now - t0 > 12000)) { boot.style.transition = 'opacity .35s'; boot.style.opacity = 0; const b = boot; boot = null; setTimeout(() => b.remove(), 400); } // uždanga – kol pasikraus matomos grafikos (kitaip trumpai matyti seni jaustukai ir plokščios plytelės); lėtam tinklui – ne ilgiau 12 s
    if (!calm && !core.s.settings.fps30 && now - t0 > 15000) { slow = step > 1 / 40 ? slow + 1 : Math.max(0, slow - .5); if (slow > 90 && (world.dq || 1) > (world.qLow || .7)) { slow = 0; if (world.dq > 1) { qCap = world.dq - .15; qDay = day; } world.dq = (world.dq || 1) - .15; world.resize(); smooth = 0; downs++; keepQ(); } smooth = step < 1 / 42 ? smooth + step : Math.max(0, smooth - step * 4); if (smooth > 25 && (world.dq || 1) < qCap - .01 && downs < 4) { smooth = 0; world.dq = Math.min(qCap, (world.dq || 1) + .15); world.resize(); keepQ(); } } // ilgai strigčioja judinant – piešiam mažesne raiška (iki 70 %)
    if ((uiT += step) > .25) { uiT = 0; ui.update(); }
    if ((saveT += step) > 15) { saveT = 0; G.save(); }
  }
  let boot = document.getElementById('boot'), t0 = performance.now();
  requestAnimationFrame(t => { last = t; frame(t); });
  addEventListener('resize', () => world.resize());
  // Hintergrund: speichern; Rückkehr: Abwesenheit über resume() anrechnen (gleiche Regeln wie offline)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) G.save();
    else { const r = core.resume(Date.now()); last = performance.now(); if (r && !r.seen) ui.report(r); }
  });
  addEventListener('pagehide', G.save);
  ui.update();
  if (report && !report.seen) ui.report(report);
  else if (state === 'new') ui.modal(`${window.SodasAssets.has('ui/nav_animals') ? `<img class="hero" src="${window.SodasAssets.url('ui/nav_animals')}" alt="">` : ''}<h2>Bruno ir Murzės sodas</h2>
    <p>Bruno ir Murzė rado seną, apleistą sodą ant debesų salos. Padėk jį atkurti!</p>
    <div class="lines"><div>🌱 Bakstelk lysvę ir pasodink ramunę</div><div>💧 Bakstelk augantį augalą – palaistysi ar patręši</div><div>🧺 Subrendusį – nuimsi derlių</div><div>⛏️ „Kasti“ – iškask tiek lysvių, kiek nori</div><div>🐶🐱 Bakstelk Bruno ar Murzę</div></div>`, [['Pradėti', '', null]]);
  ui.news(state === 'new');
})();
