// Bruno und Murzė: eigenständiges Verhalten (laufen, ruhen, schnüffeln, sich begrüßen) und Reaktionen auf den Spieler.
(function () {
  'use strict';
  const A = window.SodasAssets, iso = window.SodasWorld.iso;

  function Pets(core) {
    this.c = core; this.anim = true;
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

  Pets.prototype.freeNear = function (x, y) {
    for (let r = 0; r < 5; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (this.c.walkable(x + dx, y + dy)) return [x + dx, y + dy];
    return null;
  };
  Pets.prototype.update = function (dt) {
    const [b, m] = this.list;
    for (const p of this.list) {
      p.t += dt * 1000;
      if (!this.c.walkable(Math.floor(p.x), Math.floor(p.y)) && p.state !== 'walk') { const f = this.freeNear(Math.floor(p.x), Math.floor(p.y)); if (f) { p.x = f[0] + .5; p.y = f[1] + .5; } }
      if (p.state === 'walk') this.step(p, dt);
      else if ((p.left -= dt) <= 0) this.decide(p);
    }
    // Begegnung: stehen beide nah beieinander, begrüßen sie sich (gemeinsame Animation)
    if (!m.greet && !b.hidden && b.state !== 'sleep' && m.state !== 'sleep' && b.state !== 'walk' && m.state !== 'walk' &&
        Math.hypot(b.x - m.x, b.y - m.y) < 1.8 && Math.random() < dt * 0.15 && A.has('characters/murze/interact')) {
      m.greet = true; b.hidden = true; this.set(m, 'interact'); m.left = A.animLength('characters/murze/interact') * 2 / 1000;
      m.gx = (b.x + m.x) / 2; m.gy = (b.y + m.y) / 2;
    }
    if (m.greet && m.state !== 'interact') { m.greet = false; b.hidden = false; this.set(b, 'happy'); }
  };
  Pets.prototype.set = function (p, st, secs) {
    p.state = st; p.anim = st; p.t = 0;
    const d = DUR[st] || [2, 4];
    p.left = secs || d[0] + Math.random() * (d[1] - d[0]);
  };
  Pets.prototype.decide = function (p) {
    const c = this.c, hr = new Date().getHours(), night = hr >= 21 || hr < 6;
    if (night && Math.random() < .85) {
      const home = c.s.buildings[p.cfg.home], h = this.freeNear(home.x, home.y + 1);
      if (h && Math.hypot(h[0] + .5 - p.x, h[1] + .5 - p.y) > 1.2 && this.walkTo(p, h[0], h[1])) return;
      return this.set(p, 'sleep');
    }
    const w = Object.assign({}, BEHAVIOR[p.who]);
    for (const k in NEEDS_FRIEND) if (w[k] && c.friend(p.who) < NEEDS_FRIEND[k]) delete w[k];
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0), pick = 'idle';
    for (const k in w) { r -= w[k]; if (r <= 0) { pick = k; break; } }
    if (pick === 'walk' || pick === 'stalk') {
      const tgt = pick === 'stalk' && c.s.treasures.spots[0] ? [c.s.treasures.spots[0].x, c.s.treasures.spots[0].y] : this.randomTile(p);
      if (tgt && this.walkTo(p, tgt[0], tgt[1], pick === 'stalk')) return;
      pick = 'idle';
    }
    this.set(p, pick);
  };
  Pets.prototype.randomTile = function (p) {
    const c = this.c, home = c.s.buildings[p.cfg.home];
    for (let i = 0; i < 20; i++) {
      const near = Math.random() < .6, x = near ? Math.floor(p.x) + Math.round((Math.random() - .5) * 8) : home.x + Math.round((Math.random() - .5) * 10);
      const y = near ? Math.floor(p.y) + Math.round((Math.random() - .5) * 8) : home.y + Math.round((Math.random() - .5) * 10);
      if (c.walkable(x, y)) return [x, y];
    }
    return null;
  };
  // Breitensuche auf dem Kachelraster (21×21 – billig)
  Pets.prototype.walkTo = function (p, tx, ty, stalk) {
    const c = this.c, sx = Math.floor(p.x), sy = Math.floor(p.y), N = c.map.length, prev = new Map(), q = [[sx, sy]];
    prev.set(sx + ',' + sy, null);
    while (q.length) {
      const [x, y] = q.shift();
      if (x === tx && y === ty) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || prev.has(key) || !c.walkable(nx, ny)) continue;
        prev.set(key, [x, y]); q.push([nx, ny]);
      }
    }
    if (!prev.has(tx + ',' + ty) || (tx === sx && ty === sy)) return false;
    const path = []; let cur = [tx, ty];
    while (cur) { path.unshift([cur[0] + .5, cur[1] + .5]); cur = prev.get(cur[0] + ',' + cur[1]); }
    p.path = path.slice(1).slice(0, 14); p.state = 'walk'; p.after = stalk ? 'watch' : null;
    return true;
  };
  Pets.prototype.step = function (p, dt) {
    const tgt = p.path[0];
    if (!tgt) { this.set(p, p.after || 'idle'); return; }
    const dx = tgt[0] - p.x, dy = tgt[1] - p.y, d = Math.hypot(dx, dy), v = p.cfg.speed * dt;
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
  // Spieler-Aktion -> passende Animation
  Pets.prototype.react = function (who, kind) {
    const p = this.list.find(p => p.who === who); if (!p) return;
    if (p.greet) { p.greet = false; this.list[0].hidden = false; }
    const map = { bruno: { pet: 'happy', play: 'chase_ball', feed: 'eat' }, murze: { pet: 'sit', play: 'play', feed: 'eat' } }[who];
    const st = map[kind]; p.path = [];
    this.set(p, st, Math.max(DUR[st] ? DUR[st][0] : 3, A.animLength(`characters/${who}/${st}`) / 1000 + .3));
  };
  Pets.prototype.draw = function (ctx, p, now) {
    let id = `characters/${p.who}/${p.anim}`;
    if (!A.has(id)) id = `characters/${p.who}/idle`;
    const x = p.greet ? p.gx : p.x, y = p.greet ? p.gy : p.y, w = iso(x, y), sc = p.cfg.scale;
    // Schatten
    ctx.save(); ctx.fillStyle = 'rgba(40,60,20,.25)'; ctx.beginPath(); ctx.ellipse(w.x, w.y, 13, 5, 0, 0, 7); ctx.fill(); ctx.restore();
    // Spiegeln, wenn Laufrichtung und Blickrichtung des Streifens (Begleitdatei "faces", Standard rechts) nicht passen
    const r = A.has(id) ? A.drawAnim(ctx, id, this.anim ? p.t : 0, w.x, w.y + 2, sc, !!p.left_ !== /left/.test(A.reg[id].faces || '')) : null;
    return r || A.placeholder(ctx, w.x, w.y, 30, 32, { emoji: p.who === 'bruno' ? '🐶' : '🐱', id });
  };

  window.SodasPets = Pets;
})();
