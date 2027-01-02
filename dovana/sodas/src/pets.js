// Bruno und Murzė: eigenständiges Verhalten (laufen, ruhen, schnüffeln, sich begrüßen), Reaktionen auf den Spieler und auf das, was im Garten neu entsteht.
(function () {
  'use strict';
  const A = window.SodasAssets, iso = window.SodasWorld.iso;
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function Pets(core) {
    this.c = core; this.anim = true; this.clock = 0;
    const C = core.D.characters.pets;
    this.list = ['bruno', 'murze'].map(who => {
      const home = core.s.buildings[C[who].home], start = this.freeNear(home.x, home.y + 1) || [16, 16];
      return { who, cfg: C[who], x: start[0] + .5, y: start[1] + .5, path: [], state: 'idle', left: 1 + Math.random() * 2, t: 0, anim: 'idle' };
    });
  }
  // Verhalten: Gewichte je Zustand. Nachts (21–6 Uhr) schlafen beide meist im eigenen Bereich.
  const BEHAVIOR = {
    bruno: { walk: 40, sniff: 14, sit: 10, happy: 6, play: 5, dig: 7, sleep: 4 },
    murze: { walk: 32, groom: 14, watch: 10, sit: 12, jump: 5, stalk: 10, sleep: 10, idle: 8 }
  };
  const DUR = { idle: [3, 6], sit: [5, 9], sleep: [20, 40], sniff: [3, 5], groom: [4, 7], watch: [3, 5], happy: [2, 3], play: [3, 5], eat: [4, 5], dig: [3, 4], jump: [1.5, 2], chase_ball: [3, 4], interact: [3, 4], stalk: [3, 5] };
  const NEEDS_FRIEND = { dig: 2, jump: 2 };
  // Garten-Reaktionen (event): Animation am Ziel, danach optional eine zweite. Erst nach CALM s Ruhe – malt die Spielerin 30 Felder, zählt nur das letzte.
  const REACT = { path: ['sniff', 'happy'], soil: ['watch', 'sit'], plant: ['sniff'], harvest: ['happy'], nap: ['sit', 'sleep'] };
  const CALM = 1.5, TROT = 1.6;

  Pets.prototype.freeNear = function (x, y) {
    for (let r = 0; r < 5; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (this.c.walkable(x + dx, y + dy)) return [x + dx, y + dy];
    return null;
  };
  // Kern-Ereignisse (main.js reicht jedes durch): Bruno läuft zum neuen Weg, Murzė setzt sich an frisch umgegrabene Erde
  Pets.prototype.event = function (e) {
    const [b, m] = this.list, t = this.clock;
    if (e.type === 'path') {
      if (!(b.love > t)) b.fresh = [];
      b.fresh.push([e.x, e.y]); if (b.fresh.length > 40) b.fresh.shift();
      b.love = t + 90; b.want = { k: 'path', x: e.x, y: e.y, t };
    } else if (e.type === 'bed' && e.dug) { m.fav = [e.x, e.y]; m.want = { k: 'soil', x: e.x, y: e.y, t }; if (this.c.islandOf(e.x, e.y)) b.want = { k: 'plant', x: e.x, y: e.y, t }; } // saloje atbėga ir Bruno – pauostyti (§10)
    else if (e.type === 'harvest' || e.type === 'plant' && Math.random() < .5) b.want = { k: e.type, x: e.x, y: e.y, t };
    else if (e.type === 'island') this.cross(e.id);
    else if (e.type === 'decorate' && (this.c.DEC[e.id] || {}).fun) for (const p of this.list) p.want = { k: 'fun', x: e.x, y: e.y, t: t - CALM + (p === m ? 2.5 : 0) }; // Murzė – kiek vėliau
  };
  // Salos atvėrimas (§9–10): abu laukia prie tilto galvos, kol sudedamos lentos (~4 s); Bruno bėga pirmas, Murzė paskui – denio viduryje pažiūri, tada į salą.
  // plan: eilė {at | wait, x, y, a, f} – vykdoma update(), be setTimeout
  Pets.prototype.cross = function (id) {
    const c = this.c, I = c.Z[id], [b, m] = this.list, t = this.clock + (this.anim ? 4 : 0), [hx, hy] = I.head, [lx, ly] = I.land, mid = I.deck[I.deck.length >> 1] || I.land;
    const nb = D4.map(([dx, dy]) => [hx + dx, hy + dy]).find(([x, y]) => I.road.has(x + ',' + y) && c.walkable(x, y)) || I.head; // Murzė – kelio langelyje šalia galvos
    for (const [p, [x, y]] of [[b, I.head], [m, nb]]) { p.ride = null; p.x = x + .5; p.y = y + .5; p.path = []; p.want = null; p.next = null; p.busy = true; p.greet = false; p.hidden = false; this.set(p, 'sit', t - this.clock + 1); }
    b.plan = [{ at: t, x: lx, y: ly, a: 'happy', f: 3 }];
    m.plan = [{ at: t + .6, x: mid[0], y: mid[1], a: 'watch', f: 2 }, { wait: 2, x: lx, y: ly, a: A.has('characters/murze/sniff') ? 'sniff' : 'sit', f: 2 }];
  };
  Pets.prototype.update = function (dt) {
    const [b, m] = this.list, G = window.SodasGame, painting = G && G.world && G.world.painting;
    this.clock += dt;
    for (const p of this.list) {
      p.t += dt * 1000 * Math.min(3, p.fast || 1); // kojos – ne greičiau nei ×3 (per tiltą lekia greičiau)
      const o = p.plan && p.plan[0]; // salos choreografija: kitas žingsnis, kai ankstesnis baigtas ir atėjo laikas
      if (o && p.state !== 'walk' && this.clock >= (o.at = o.at || this.clock + o.wait)) { p.plan.shift(); if (!p.plan.length) p.plan = null; p.busy = true; this.walkTo(p, o.x, o.y, o.a, o.f); }
      // Garten-Reaktion: nie im Schlaf, bei der Begrüßung, während einer eigenen Reaktion oder Spielerin-Aktion
      const w = p.want;
      if (w && this.clock - w.t > 60) p.want = null;
      else if (w && this.clock - w.t > CALM && !painting && !p.busy && !p.greet && !p.hidden && p.state !== 'sleep') { p.want = null; if (w.k === 'fun') { const d = this.c.s.decos.find(d => d.x === w.x && d.y === w.y); if (d) this.fun(p, d, true); } else this.go(p, w); }
      if (!p.ride && !this.c.walkable(Math.floor(p.x), Math.floor(p.y)) && p.state !== 'walk') { // z. B. Erde unter den Pfoten umgegraben – herunterlaufen, Angefangenes bleibt liegen
        const f = this.freeNear(Math.floor(p.x), Math.floor(p.y)); p.next = null; p.busy = false;
        if (f && !this.walkTo(p, f[0], f[1])) { p.x = f[0] + .5; p.y = f[1] + .5; }
      }
      if (p.ride) p.ride.t += dt;
      if (p.state === 'walk') this.step(p, dt);
      else if ((p.left -= dt) <= 0) this.decide(p);
    }
    // Begegnung: stehen beide nah beieinander, begrüßen sie sich (gemeinsame Animation)
    if (!m.greet && !b.hidden && !b.ride && !m.ride && !b.plan && !m.plan && b.state !== 'sleep' && m.state !== 'sleep' && b.state !== 'walk' && m.state !== 'walk' &&
        Math.hypot(b.x - m.x, b.y - m.y) < 1.8 && Math.random() < dt * 0.15 && A.has('characters/murze/interact')) {
      m.greet = true; b.hidden = true; this.set(m, 'interact'); m.left = A.animLength('characters/murze/interact') * 2 / 1000;
      m.gx = (b.x + m.x) / 2; m.gy = (b.y + m.y) / 2;
    }
    if (m.greet && m.state !== 'interact') { m.greet = false; b.hidden = false; this.set(b, 'happy'); }
  };
  Pets.prototype.set = function (p, st, secs) {
    if (st === 'fun') return this.ride(p);
    if (p.ride) this.unride(p);
    p.state = st; p.anim = st; p.t = 0; p.fast = 0;
    const AU = window.SodasAudio; // retkarčiais savaime: Bruno pauosto, Murzė pasisveikina – tik kai matosi ekrane
    if (AU && (st === 'sniff' && p.who === 'bruno' && Math.random() < .3 || st === 'interact' && p.who === 'murze') && AU.seen(p.x, p.y)) AU.play(st === 'sniff' ? 'sniffIdle' : 'meowIdle');
    const d = DUR[st] || [2, 4];
    p.left = secs || d[0] + Math.random() * (d[1] - d[0]);
  };
  Pets.prototype.decide = function (p) {
    if (p.ride) this.unride(p);
    if (p.next) { const n = p.next; p.next = null; return this.set(p, n); } // zweiter Teil der Garten-Reaktion
    p.busy = false;
    const c = this.c, hr = new Date().getHours(), night = hr >= 21 || hr < 6;
    if (night && Math.random() < .85) {
      const home = c.s.buildings[p.cfg.home], h = this.freeNear(home.x, home.y + 1);
      if (h && Math.hypot(h[0] + .5 - p.x, h[1] + .5 - p.y) > 1.2 && this.walkTo(p, h[0], h[1])) return;
      return this.set(p, 'sleep');
    }
    if (Math.random() < .22 && this.fun(p)) return;
    const w = Object.assign({}, BEHAVIOR[p.who]);
    for (const k in NEEDS_FRIEND) if (w[k] && c.friend(p.who) < NEEDS_FRIEND[k]) delete w[k];
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0), pick = 'idle';
    for (const k in w) { r -= w[k]; if (r <= 0) { pick = k; break; } }
    if (p.fav && (pick === 'sleep' || pick === 'sit') && Math.random() < .5) { // Murzė döst gern am Rand ihrer frisch umgegrabenen Erde
      if (!c.s.beds[p.fav.join()]) p.fav = null;
      else if (this.go(p, { k: 'nap', x: p.fav[0], y: p.fav[1] })) return;
    }
    if (pick === 'walk' || pick === 'stalk') {
      const tgt = pick === 'stalk' && c.s.treasures.spots[0] ? [c.s.treasures.spots[0].x, c.s.treasures.spots[0].y] : this.randomTile(p);
      if (tgt && this.walkTo(p, tgt[0], tgt[1], pick === 'stalk' ? 'watch' : null)) return;
      pick = 'idle';
    }
    this.set(p, pick);
  };
  Pets.prototype.randomTile = function (p) {
    const c = this.c, home = c.s.buildings[p.cfg.home], fav = this.liked(p);
    if (fav) return fav;
    for (let i = 0; i < 20; i++) {
      const near = Math.random() < .6, x = near ? Math.floor(p.x) + Math.round((Math.random() - .5) * 8) : home.x + Math.round((Math.random() - .5) * 10);
      const y = near ? Math.floor(p.y) + Math.round((Math.random() - .5) * 8) : home.y + Math.round((Math.random() - .5) * 10);
      if (c.walkable(x, y)) return [x, y];
    }
    return null;
  };
  // Lieblingsplätze: Bruno läuft gern Wege entlang (nach einem neuen Weg eine Weile auf ihm hin und her),
  // Murzė mag ruhige Plätze – neben Beeten und Blumen, bei Deko, auf warmen Wegsteinen
  Pets.prototype.liked = function (p) {
    const c = this.c, x0 = Math.floor(p.x), y0 = Math.floor(p.y), ok = (x, y) => c.tileKind(x, y) === 'path' && c.walkable(x, y);
    if (p.love > this.clock) { // zum anderen Ende des neuen Weges
      let best = null, bd = 1;
      for (const [x, y] of p.fresh) { const d = Math.hypot(x - x0, y - y0); if (d > bd && ok(x, y)) { bd = d; best = [x, y]; } }
      if (best) return best;
    }
    if (Math.random() > .6) return null;
    const out = [];
    for (let y = y0 - 6; y <= y0 + 6; y++) for (let x = x0 - 6; x <= x0 + 6; x++)
      if (ok(x, y) || p.who === 'murze' && c.walkable(x, y) && D4.some(([dx, dy]) => /bed|deco/.test(c.occupied(x + dx, y + dy)))) out.push([x, y]);
    return out.length ? out[Math.floor(Math.random() * out.length)] : null;
  };
  // Garten-Reaktion: hintraben (Beete sind nicht begehbar – an den Rand daneben, Blick zur Erde), dort schnuppern, freuen, zuschauen …
  Pets.prototype.go = function (p, w) {
    const c = this.c, R = REACT[w.k].map(s => A.has(`characters/${p.who}/${s}`) ? s : 'sit');
    const e = c.walkable(w.x, w.y) ? [w.x, w.y, w.x, w.y] : this.edge(w.x, w.y);
    if (!e || !this.walkTo(p, e[0], e[1], R[0], w.k === 'nap' ? 1 : TROT)) return false;
    if (e[2] !== e[0] || e[3] !== e[1]) p.path.push([e[0] + .5 + (e[2] - e[0]) * .35, e[1] + .5 + (e[3] - e[1]) * .35]);
    const far = c.area(w.x, w.y) !== c.area(Math.floor(p.x), Math.floor(p.y)); // per tiltą (į salą ar namo) – ir greičiau nei ×3, kitaip ~40 langelių užtruktų 30 s (§14: ≤ 8 s)
    if (w.k !== 'nap') p.fast = Math.min(far ? 20 : 3, Math.max(TROT, p.path.length / (5 * p.cfg.speed))); // iš toli – greičiau: atbėga per ~5 s, kol mama dar žiūri
    p.next = R[1] || null; p.busy = true;
    return true;
  };
  // nächster begehbarer Platz am Rand des Feldes (zusammenhängende Beete) um x,y – samt Beet daneben.
  // Lieber dahinter (−x/−y): davor verdeckt das Tier die Erde und „+ Sodinti“.
  Pets.prototype.edge = function (x, y) {
    const c = this.c; let best = null, bd = 1e9;
    for (const [a, b] of c.plot(x, y)) for (const [dx, dy] of D4) {
      const d = Math.hypot(a + dx - x, b + dy - y) + (dx + dy > 0 ? .6 : 0);
      if (d < bd && c.walkable(a + dx, b + dy)) { bd = d; best = [a + dx, b + dy, a, b]; }
    }
    return best;
  };
  // Wegsuche auf dem Kachelraster (Dijkstra mit Eimern, Haus + offene Inseln – billig). Bruno geht lieber über Wege (Schritt 2 statt 3).
  // fast: Garten-Reaktion – ganzer Weg (sonst höchstens 14 Schritte), Tempo ×fast, auch „schon da“ gilt
  Pets.prototype.walkTo = function (p, tx, ty, after, fast) {
    const c = this.c, sx = Math.floor(p.x), sy = Math.floor(p.y), s0 = sx + ',' + sy, prev = new Map([[s0, null]]), dist = new Map([[s0, 0]]), Q = [[[sx, sy]]];
    search: for (let d = 0; d < Q.length; d++) for (const [x, y] of Q[d] || []) {
      if (x === tx && y === ty) break search;
      if (dist.get(x + ',' + y) < d) continue; // veralteter Eintrag
      for (const [dx, dy] of D4) {
        const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
        const free = c.walkable(nx, ny); if (!free && !c.walkable(nx, ny, true)) continue; // per daiktą – tik kai kito kelio nėra (+60; 3D tada perlipa per viršų); walkable atmeta ne langelius (ir salose – neigiamos koordinatės); true – atvertos salos kelias ir tiltas praeinami ir per daiktą (kitaip lieka saloje)
        const nd = d + (p.who === 'bruno' && c.tileKind(nx, ny) === 'path' ? 2 : 3) + (free ? 0 : 60);
        if (dist.has(key) && dist.get(key) <= nd) continue;
        dist.set(key, nd); prev.set(key, [x, y]); (Q[nd] = Q[nd] || []).push([nx, ny]);
      }
    }
    if (!prev.has(tx + ',' + ty) || (tx === sx && ty === sy && !fast)) return false;
    const path = []; let cur = [tx, ty];
    while (cur) { path.unshift([cur[0] + .5, cur[1] + .5]); cur = prev.get(cur[0] + ',' + cur[1]); }
    p.path = path.slice(1, fast ? undefined : 15); p.state = 'walk'; p.after = after || null; p.fast = fast || 0;
    return true;
  };
  Pets.prototype.step = function (p, dt) {
    const tgt = p.path[0];
    if (!tgt) { this.set(p, p.after || 'idle'); return; }
    const dx = tgt[0] - p.x, dy = tgt[1] - p.y, d = Math.hypot(dx, dy), v = p.cfg.speed * (p.fast || 1) * dt;
    // Blickrichtung aus der Bildschirmbewegung
    const sx = dx - dy, sy = (dx + dy) / 2;
    let anim = 'walk';
    if (Math.abs(sy) > Math.abs(sx) * .45) {
      const id = sy > 0 ? 'walk_down' : 'walk_up';
      if (A.has(`characters/${p.who}/${id}`)) anim = id;
    }
    p.anim = anim; p.left_ = sx < 0;
    if (d <= v) { p.x = tgt[0]; p.y = tgt[1]; p.path.shift(); } else { p.x += dx / d * v; p.y += dy / d * v; }
  };
  // Spieler-Aktion -> passende Animation (Garten-Reaktionen warten, bis sie vorbei ist)
  Pets.prototype.react = function (who, kind) {
    const p = this.list.find(p => p.who === who); if (!p) return;
    if (p.greet) { p.greet = false; this.list[0].hidden = false; }
    const map = { bruno: { pet: 'happy', play: 'chase_ball', feed: 'eat' }, murze: { pet: 'sit', play: 'play', feed: 'eat' } }[who];
    const st = map[kind]; p.path = []; p.next = null; p.busy = true;
    this.set(p, st, Math.max(DUR[st] ? DUR[st][0] : 3, A.animLength(`characters/${who}/${st}`) / 1000 + .3));
  };
  // Atrakcionai (decorations.json „fun“): baseinėlis – Bruno maudosi, Murzė tik žiūri nuo krašto (katė vandens nemėgsta);
  // laipynė – kopetėlėmis aukštyn, aikštelėje pasidairo, čiuožykla žemyn. Taškai fun.* – dalimis nuo paveikslo (tools/attractions_pack.py).
  const RIDE = { pool: 7, slide: 5 };
  Pets.prototype.fun = function (p, d, now) {
    const c = this.c, here = c.area(Math.floor(p.x), Math.floor(p.y));
    if (!d) {
      const L = c.s.decos.filter(d => (c.DEC[d.id] || {}).fun && Math.hypot(d.x - p.x, d.y - p.y) < 14 && c.area(d.x, d.y) === here);
      if (!L.length) return false; d = L[Math.floor(Math.random() * L.length)];
    }
    const F = c.DEC[d.id].fun, a = (d.r != null ? d.r : d.flip ? 90 : 0) * Math.PI / 180, front = F.kind === 'slide' ? [Math.round(Math.sin(a)), Math.round(Math.cos(a))] : null; // kopetėlės – kairėje ekrano pusėje
    const N = (front ? [front] : []).concat(D4).map(([dx, dy]) => [d.x + dx, d.y + dy]).filter(([x, y]) => c.walkable(x, y));
    const e = N.sort((a, b) => (front && b[0] === d.x + front[0] && b[1] === d.y + front[1]) - (front && a[0] === d.x + front[0] && a[1] === d.y + front[1]) || Math.hypot(a[0] + .5 - p.x, a[1] + .5 - p.y) - Math.hypot(b[0] + .5 - p.x, b[1] + .5 - p.y))[0];
    if (!e) return false;
    const after = F.kind === 'pool' && p.who === 'murze' ? 'watch' : 'fun';
    p.funD = d;
    if (Math.floor(p.x) === e[0] && Math.floor(p.y) === e[1]) { this.set(p, after); p.busy = true; return true; }
    if (!this.walkTo(p, e[0], e[1], after, now ? TROT : 0)) return false;
    if (now) { const far = c.area(d.x, d.y) !== here; p.fast = Math.min(far ? 20 : 3, Math.max(TROT, p.path.length / (5 * p.cfg.speed))); }
    p.busy = true; return true;
  };
  Pets.prototype.ride = function (p) {
    const d = p.funD, c = this.c;
    if (!d || !c.s.decos.includes(d) || Math.hypot(d.x + .5 - p.x, d.y + .5 - p.y) > 1.6) return this.set(p, 'happy'); // nenuėjo iki galo (kelias ribotas 14 žingsnių)
    const kind = c.DEC[d.id].fun.kind;
    p.ride = { d, kind, t: 0, x: p.x, y: p.y }; p.state = 'fun'; p.left = RIDE[kind]; p.fast = 0;
    p.x = d.x + .5 + (d.ox || 0); p.y = d.y + .5 + (d.oy || 0); // piešimo eilė – po atrakciono
    const AU = window.SodasAudio; if (AU && p.who === 'bruno' && AU.seen(p.x, p.y)) AU.play('sniffIdle');
  };
  Pets.prototype.unride = function (p) {
    const r = p.ride, d = r.d, c = this.c; p.ride = null;
    const q = d.r * Math.PI / 180, out = r.kind === 'slide' ? (d.r != null ? [d.x + Math.round(Math.cos(q)), d.y - Math.round(Math.sin(q))] : d.flip ? [d.x, d.y + 1] : [d.x + 1, d.y]) : [Math.floor(r.x), Math.floor(r.y)]; // nuo čiuožyklos – į jos galo pusę
    const f = c.walkable(out[0], out[1]) ? out : this.freeNear(Math.floor(r.x), Math.floor(r.y)) || [Math.floor(r.x), Math.floor(r.y)];
    p.x = f[0] + .5; p.y = f[1] + .5;
  };
  // ekrano taškas atrakcione: deko piešiama ties at(d) + 6 px, inkaras [.5, .9], plotis wu
  Pets.prototype.spot = function (d, k) {
    const id = `decorations/${d.id}/world`, r = A.reg[id], F = this.c.DEC[d.id].fun, w = r && r.wu || 48, h = r ? w * r.h / r.w : w;
    const o = iso(d.x + .5 + (d.ox || 0), d.y + .5 + (d.oy || 0)), fx = d.flip ? 1 - F[k][0] : F[k][0];
    return { x: o.x + (fx - .5) * w, y: o.y + 6 + (F[k][1] - .9) * h };
  };
  // grąžina [x, y, anim, veidrodis, vanduo] arba null
  Pets.prototype.rideAt = function (p) {
    const r = p.ride, t = r.t, d = r.d, lerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    if (r.kind === 'slide') {
      const foot = this.spot(d, 'foot'), top = this.spot(d, 'top'), end = this.spot(d, 'end');
      if (t < 1.6) { const q = lerp(foot, top, t / 1.6); return [q.x, q.y, 'walk_up', foot.x > top.x]; }
      if (t < 2.6) return [top.x, top.y, p.who === 'bruno' ? 'happy' : 'watch', end.x < top.x];
      if (t < 3.3) { const k = (t - 2.6) / .7, q = lerp(top, end, k * k); return [q.x, q.y, 'sit', end.x < top.x]; }
      return [end.x, end.y, p.who === 'bruno' ? 'happy' : 'jump', end.x < top.x];
    }
    const wa = this.spot(d, 'water'), edge = iso(r.x, r.y), k = Math.min(1, t / .45), j = Math.min(1, Math.max(0, (t - RIDE.pool + .5) / .45));
    if (k < 1) { const q = lerp(edge, wa, k); return [q.x, q.y + k * 19 - Math.sin(k * Math.PI) * 22, 'happy', wa.x < edge.x, k > .55 ? wa.y + 1 : null]; }
    if (j > 0) { const q = lerp(wa, edge, j); return [q.x, q.y + (1 - j) * 19 - Math.sin(j * Math.PI) * 22, 'happy', edge.x < wa.x, j < .45 ? wa.y + 1 : null]; }
    return [wa.x + Math.sin(t * 1.3) * 7, wa.y + 19 + Math.sin(t * 5) * 1.5, t % 3 < 1.5 ? 'play' : 'happy', Math.cos(t * 1.3) < 0, wa.y + 1];
  };
  Pets.prototype.draw = function (ctx, p, now) {
    if (p.ride) return this.drawRide(ctx, p, now);
    let id = `characters/${p.who}/${p.anim}`;
    if (!A.has(id)) id = `characters/${p.who}/idle`;
    const x = p.greet ? p.gx : p.x, y = p.greet ? p.gy : p.y, w = iso(x, y), sc = p.cfg.scale;
    // Schatten
    ctx.save(); ctx.fillStyle = 'rgba(40,60,20,.25)'; ctx.beginPath(); ctx.ellipse(w.x, w.y, 13, 5, 0, 0, 7); ctx.fill(); ctx.restore();
    // Spiegeln, wenn Laufrichtung und Blickrichtung des Streifens (Begleitdatei "faces", Standard rechts) nicht passen
    const r = A.has(id) ? A.drawAnim(ctx, id, this.anim ? p.t : 0, w.x, w.y + 2, sc, !!p.left_ !== /left/.test(A.reg[id].faces || '')) : null;
    return r || A.placeholder(ctx, w.x, w.y, 30, 32, { emoji: p.who === 'bruno' ? '🐶' : '🐱', id });
  };

  Pets.prototype.drawRide = function (ctx, p, now) {
    const R = this.rideAt(p), [x, y, an, flip, water] = R, sc = p.cfg.scale;
    let id = `characters/${p.who}/${an}`; if (!A.has(id)) id = `characters/${p.who}/${an === 'walk_up' ? 'walk' : 'idle'}`;
    if (!A.has(id)) return A.placeholder(ctx, x, y, 30, 32, { emoji: p.who === 'bruno' ? '🐶' : '🐱', id });
    if (water == null) { ctx.save(); ctx.fillStyle = 'rgba(40,60,20,.2)'; ctx.beginPath(); ctx.ellipse(x, y, 11, 4, 0, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.save();
    if (water != null) { ctx.beginPath(); ctx.rect(x - 200, y - 400, 400, water - y + 400); ctx.clip(); } // po vandeniu – nesimato
    const r = A.drawAnim(ctx, id, this.anim ? p.t : 0, x, y + 2, sc, !!flip !== /left/.test(A.reg[id].faces || ''));
    ctx.restore();
    if (water != null) { // ratilai ir purslai
      const ph = (p.ride.t * 1.2) % 1;
      ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${.75 * (1 - ph)})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(x, water, 10 + ph * 14, 3 + ph * 4, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(230,248,255,.9)';
      for (let i = 0; i < 4; i++) { const a = p.ride.t * 3 + i * 1.7, u = (p.ride.t * 2 + i * .25) % 1; ctx.beginPath(); ctx.arc(x + Math.cos(a) * (8 + u * 10), water - Math.sin(u * Math.PI) * 12, 1.6, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    return r;
  };
  window.SodasPets = Pets;
})();
