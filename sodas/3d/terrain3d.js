// 3D žemė: salos viršus (kauburėliai, krantai, lysvės), uolėta apačia, vanduo ir kriokliai – iš core būsenos (tileKind, beds, tiles), nieko nesaugo.
// Ašys: langelis (x, y) → three (x, aukštis, y). Viskas skaičiuojama iš tų pačių langelių, kuriuos naudoja core.
import * as T from 'three';
import { flat as rockFlat, det, soil as SOIL, HEAD, themed, wave } from './mat3d.js';
import { SKIN, paintSkin, FORM } from './temos3d.js';

const G = 190, OFF = 50, SUB = 3; // pagalbinis tinklelis (visi namų ir salų langeliai), padalos langelyje
export const WATER_Y = -.13;
const gi = (x, y) => (y + OFF) * G + x + OFF;
export const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const sm = t => t * t * (3 - 2 * t), clamp = (v, a, b) => v < a ? a : v > b ? b : v, step = (a, b, v) => sm(clamp((v - a) / (b - a), 0, 1));
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

// Papildoma žemė salų pakraščiuose – tik vaizdas (core jos nežino, statyti ir kasti čia negalima): orientyrų vietos ir natūralus namų krantas
const LAND = { // [eilutė, nuo x, iki x, rūšis] nuo salos kilmės taško
  sala_siltnamis: [[8, 0, 2], [9, 0, 3], [10, -1, 3], [11, 0, 6], [12, 1, 4]], sala_ukis: [[9, 0, 1], [10, 0, 2], [11, 0, 5], [12, 0, 4]], sala_turgus: [[7, 0, 1], [8, -1, 2], [9, -1, 3], [10, -1, 3], [11, 0, 6], [12, 1, 5]],
  sala_vaismedziai: [[-3, 3, 7], [-2, 2, 8], [-1, 2, 8], [0, 2, 9], [1, 2, 8], [2, 2, 6], [9, 0, 4], [10, -1, 4], [11, 0, 5], [12, 1, 4], [-2, 4, 6, 'water'], [-1, 3, 7, 'water'], [0, 3, 7, 'water'], [1, 4, 6, 'water']],
  sala_draugu: [[9, 0, 0], [10, -1, 1], [11, -1, 1], [12, 0, 3], [13, 1, 6]], sala_zveju: [[5, 5, 8, 'water'], [6, 4, 9, 'water'], [7, 3, 9, 'water'], [8, 4, 9, 'water'], [9, 5, 8, 'water'], [11, 0, 1], [12, 0, 2], [13, 1, 6], [14, 2, 7]],
  sala_stiliu: [[8, 0, 1], [9, 0, 3], [10, -1, 3], [11, 0, 4], [12, 1, 5]], sala_zvaigzdziu: [[9, 0, 1], [10, 0, 2], [11, 0, 3], [12, 1, 4], [13, 2, 6]]
};
const RING_LAND = [[8, 0, 2], [9, -1, 3], [10, -1, 3], [11, 0, 5], [12, 1, 4]]; // pasaulio salų žiedas (tools/ziedas.py)
export const MARKS = [ // [sala, modelis, x, y, sukimas, mastelis, kliūties spindulys, užrašas, piktograma, judesys]
  ['sala_siltnamis', 'senas_siltnamis', 2, 10.6, .15, 1.15, 1.3, 'Pauostyti', '🌿', 'sniff'], ['sala_ukis', 'sieno_kampas', 2, 11.6, .2, 1.1, 1.15, 'Kapstyti', '🌾', 'dig'], ['sala_vaismedziai', 'senolis', 2.5, 11, .4, 1.05, .6, 'Pauostyti', '🌳', 'sniff'],
  ['sala_draugu', 'ilgas_stalas', 1.2, 11.7, .25, 1.1, 1.1, 'Pavaišinti', '🥧', 'eat'], ['sala_zveju', 'tinklai', 3.8, 13.6, -.1, 1.1, .8, 'Pauostyti', '🐟', 'sniff'], ['sala_stiliu', 'molbertas', 1.9, 10.7, .5, 1.15, .7, 'Pažaisti', '🎨', 'play'], ['sala_zvaigzdziu', 'zvaigzde', 2.6, 12, .2, 1.15, .7, 'Pauostyti', '🌟', 'sniff'],
  ['sala_turgus', 'sulinys', 1.2, 9.6, .3, 1.1, .6, 'Atsigerti', '💧', 'eat'], ['sala_turgus', 'ratelis', 3.9, 12, -.4, 1.1, .5, 'Žaisti', '🧶', 'play'], ['sala_turgus', 'arka', 6.5, .42, 0, 1.1, 0], ['sala_turgus', 'girlianda', 2.1, 12.4, .1, 1.05, 0], ['sala_turgus', 'girlianda', .1, 9.9, 1.75, 1.05, 0],
  ...[['trakai', 'Pauostyti', '🏰', 'sniff'], ['rusne', 'Pasveikinti gandrą', '🪶', 'sniff'], ['islandija', 'Pasišildyti', '♨️', 'sleep'], ['manhatanas', 'Pauostyti taksi', '🚕', 'sniff'], ['santorinis', 'Pasidairyti', '⛪', 'sniff'], ['kreta', 'Pauostyti', '🏺', 'sniff'], ['havajai', 'Pažaisti', '🏄', 'play'], ['balis', 'Pauostyti', '🍚', 'sniff'], ['okinava', 'Pasveikinti liūtukus', '🦁', 'play'], ['venecija', 'Pažaisti', '🎭', 'play'], ['burano', 'Pauostyti', '🏘️', 'sniff'], ['mijadzima', 'Pabūti', '⛩️', 'sleep']].map(([n, l, i, a]) => ['sala_' + n, n, 1.7, 10.7, .5, 1.3, 1.25, l, i, a])
];
export class Terrain {
  constructor(core, scene) {
    this.c = core; this.scene = scene; this.areas = {}; this.time = { value: 0 };
    this.water = new Float32Array(G * G); this.near = new Float32Array(G * G); this.bed = new Float32Array(G * G); this.lev = new Float32Array(G * G); this.rt = new Uint8Array(G * G);
    this.rockMat = themed(rockFlat, 'isl'); this.spread();
    this.waterMat = waterMaterial(this.time);
  }
  floors() { // aukštai: kiekvieno langelio aukštis – artimiausios salos (data/zones.json „up“); keltuvų takas kyla tiesiai nuo krašto iki krašto
    const c = this.c, up = id => c.Z[id] && c.Z[id].up || 0; this.lev.fill(0); this.rt.fill(0); this.routes = [];
    let q = []; const seen = new Uint8Array(G * G), put = (x, y, h) => { const k = gi(x, y); if (x < -OFF || y < -OFF || x >= G - OFF || y >= G - OFF || seen[k]) return; seen[k] = 1; this.lev[k] = h; q.push([x, y, h]); };
    for (const id of ['home', ...[...c.ISL, ...c.FLY].map(I => I.id)]) for (const [x, y] of this.cellsOf(id)) put(x, y, up(id)); while (q.length) { const L = q; q = []; for (const [x, y, h] of L) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + i, y + j, h); }
    for (const I of [...c.ISL, ...c.LINKS]) { const a = I.head, b = I.land, h0 = this.lev[gi(...a)], h1 = this.lev[gi(...b)]; if (h0 === h1) continue; this.routes.push({ id: I.id, I, a: [a[0] + .5, a[1] + .5], b: [b[0] + .5, b[1] + .5], h0, h1 }); for (const [x, y] of I.deck) this.rt[gi(x, y)] = this.routes.length; }
    this.floor = [...new Set([0, ...c.ISL.map(I => I.up || 0)])].sort((a, b) => b - a);
  }
  up(x, y) { const k = gi(Math.floor(x), Math.floor(y)), r = this.rt[k] && this.routes[this.rt[k] - 1]; return r ? r.h0 + (r.h1 - r.h0) * this.along(r, x, y) : this.lev[k] || 0; }
  along(r, x, y) { const dx = r.b[0] - r.a[0], dy = r.b[1] - r.a[1]; return clamp(((x - r.a[0]) * dx + (y - r.a[1]) * dy) / (dx * dx + dy * dy), 0, 1); } // kiek nuvažiuota: 0 – pradžioje, 1 – gale
  cable(x, y) { const k = this.rt[gi(Math.floor(x), Math.floor(y))]; return k ? this.routes[k - 1] : null; }
  cellsOf(id) { return (id === 'home' ? this.c.HC : this.c.Z[id].cells.filter(([x, y]) => !this.c.Z[id].deck.some(d => d[0] === x && d[1] === y))).concat(this.xl.filter(e => e[2] === id)); }
  kind(x, y) { return this.c.tileKind(x, y) || this.extra.get(x + ',' + y) || null; }
  wet(x, y) { return this.kind(x, y) === 'water'; }
  extraCells() { const s = this.c.s; return this.xl.filter(e => e[2] === 'home' || s.zones[e[2]]); }
  spread() { // namų krantas: gylis nuo krašto – banguotas, viduryje platesnis; ne prie tiltų ir ne ten, kur krenta upė
    const c = this.c, X = this.extra = new Map(), L = this.xl = [], put = (x, y, k, id) => { const q = x + ',' + y; if (c.tileKind(x, y) || X.has(q)) { if (k === 'water' && X.has(q)) X.set(q, k); return; } X.set(q, k); L.push([x, y, id]); };
    for (const I of c.ISL) for (const [r, a, b, k] of LAND[I.id] || (I.ring ? RING_LAND : [])) for (let x = a; x <= b; x++) put(I.o[0] + x, I.o[1] + r, k || 'grass', I.id);
    const home = new Set(c.HC.map(q => q.join())), no = [...c.ISL.flatMap(I => [...I.deck, I.land]), ...c.LINKS.flatMap(L => L.deck), ...c.HC.filter(([x, y]) => c.tileKind(x, y) === 'water' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => !home.has((x + i) + ',' + (y + j))))], xs = c.HC.map(q => q[0]), ys = c.HC.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (const [x, y] of c.HC) for (const [i, j, s] of [[1, 0, 1], [-1, 0, 2], [0, 1, 3], [0, -1, 4]]) if (!home.has((x + i) + ',' + (y + j))) { const u = i ? (y - y0) / (y1 - y0) : (x - x0) / (x1 - x0), n = Math.round(Math.sin(Math.max(.02, Math.min(.98, u)) * Math.PI) ** .6 * 1.7 + (noise((i ? y : x) * .23 + s * 9, s * 5) - .42) * 3.6); for (let k = 1; k <= n; k++) { const a = x + i * k, b = y + j * k; if (no.some(q => Math.abs(q[0] - a) < 3 && Math.abs(q[1] - b) < 3)) break; put(a, b, 'grass', 'home'); } }
    this.floors();
  }
  sig(id) { // kas keičia šio ploto išvaizdą
    const s = this.c.s, a = this.ar || (this.ar = {}), of = k => a[k] || (a[k] = this.c.area(...k.split(',').map(Number)) || '-');
    let r = (this.c.skinAt ? this.c.skinAt(id) : '') + '/';
    for (const k in s.beds) if (of(k) === id) r += k + (s.beds[k].fence ? 'f;' : ';');
    for (const k in s.tiles) if (of(k) === id) r += k + s.tiles[k];
    if (id === 'home') for (const z in s.zones) if (s.zones[z]) r += '|' + z;
    return r;
  }
  update(ids) { // perstato tik pasikeitusius plotus; true – kas nors pasikeitė
    let ch = false;
    for (const id of ids) { const g = this.sig(id), A = this.areas[id]; if (!A || A.sig !== g) { this.build(id, g); ch = true; } }
    for (const id in this.areas) if (!ids.includes(id)) { this.drop(id); ch = true; }
    return ch;
  }
  drop(id) { const A = this.areas[id]; if (!A) return; this.scene.remove(A.group); A.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (A.ctl) A.ctl.forEach(t => t.dispose()); if (A.top) A.top.material.dispose(); delete this.areas[id]; }

  lerp(F, x, y) { // reikšmė taške – tarp langelių centrų
    const u = x - .5, v = y - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = gi(i, j);
    return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + G] * (1 - a) + F[k + G + 1] * a) * b;
  }
  height(x, y) { return x < -OFF + 2 || y < -OFF + 2 || x > G - OFF - 3 || y > G - OFF - 3 ? 0 : this.local(x, y) + this.up(x, y); }
  local(x, y) { // be aukšto – salos viduje (build)
    const hill = (noise(x * .17 + 3, y * .17 + 8) * .8 + noise(x * .45, y * .45) * .2) * .62, w = this.lerp(this.water, x, y);
    return hill * (1 - step(0, .55, this.lerp(this.near, x, y))) + this.lerp(this.bed, x, y) * .07 - step(.28, .8, w) * .55;
  }
  fields(id, cells) { // vandens ir lysvių laukai šiam plotui; už krašto – artimiausio langelio reikšmė (upė teka iki pat krašto)
    const c = this.c, own = new Set(cells.map(([x, y]) => gi(x, y)));
    const wet = (x, y) => this.wet(x, y) ? 1 : 0;
    for (const [x, y] of cells) { const k = gi(x, y), b = c.s.beds[x + ',' + y]; this.water[k] = wet(x, y); this.bed[k] = b && !this.water[k] ? 1 : 0; }
    for (const [x, y] of cells) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = gi(x + i, y + j); if (!own.has(k)) { this.water[k] = wet(x, y); this.bed[k] = 0; } }
    for (const [x, y] of cells) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      let n = 0; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) n += this.water[gi(x + i + p, y + j + q)];
      this.near[gi(x + i, y + j)] = Math.min(1, n / 8);
    }
    return own;
  }
  build(id, sig) {
    const sk = SKIN[this.c.skinAt ? this.c.skinAt(id) : ''], old = this.areas[id], cells = this.cellsOf(id), own = this.fields(id, cells), has = (x, y) => own.has(gi(x, y));
    const group = new T.Group(); group.name = 'plotas_' + id; group.position.y = this.c.Z[id] && this.c.Z[id].up || 0;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of cells) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
    const box = [x0 - 1, y0 - 1, x1 + 1, y1 + 1], W = box[2] - box[0], H = box[3] - box[1];
    // atstumas iki krašto (langeliais) – uolos gyliui
    const dist = {}; let q = cells.filter(([x, y]) => !has(x + 1, y) || !has(x - 1, y) || !has(x, y + 1) || !has(x, y - 1)), dm = 1; q.forEach(([x, y]) => dist[gi(x, y)] = 1);
    while (q.length) { const n = []; for (const [x, y] of q) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = gi(x + i, y + j); if (own.has(k) && !dist[k]) { dm = Math.max(dm, dist[k] = dist[gi(x, y)] + 1); n.push([x + i, y + j]); } } q = n; }
    const S = SUB, V = new Map(), top = { p: [], uv: [], i: [] }, bot = { p: [], c: [], i: [] };
    const deep = id === 'home' ? 9 : 6.5, [C1, C2, C3] = (sk ? sk.rk : ['#a9825c', '#6d5470', '#5f9a3c']).map(c => new T.Color(c)), form = sk && FORM[sk.form], col = new T.Color();
    const isl = (u, v) => { let d = 0, n = 0; for (const [i, j] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const k = gi(Math.floor(u + i + (Number.isInteger(u) ? 0 : i ? 1 : 0)), Math.floor(v + j + (Number.isInteger(v) ? 0 : j ? 1 : 0))); d += dist[k] || 0; n++; } return d / n; };
    const vert = (a, b) => { // viršūnė (a, b) – padalomis; krašte pastumiama į išorę, kad kontūras būtų natūralus
      const k = a + ',' + b; let r = V.get(k); if (r) return r;
      const x = a / S, y = b / S, ax = a % S === 0, by = b % S === 0;
      const L = has(Math.floor(x - (ax ? 1 : 0)), Math.floor(y)) || by && has(Math.floor(x - (ax ? 1 : 0)), y - 1), R = has(Math.floor(x), Math.floor(y)) || by && has(Math.floor(x), y - 1), U = has(Math.floor(x), Math.floor(y - (by ? 1 : 0))) || ax && has(x - 1, Math.floor(y - (by ? 1 : 0))), D = has(Math.floor(x), Math.floor(y)) || ax && has(x - 1, Math.floor(y));
      let nx = (R ? 0 : 1) - (L ? 0 : 1), ny = (D ? 0 : 1) - (U ? 0 : 1);
      const four = [[-1, -1], [0, -1], [-1, 0], [0, 0]].map(([i, j]) => has(ax ? x + i : Math.floor(x), by ? y + j : Math.floor(y))), edge = four.includes(false);
      if (edge && !nx && !ny) { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j], n) => { if (!four[n]) { nx += i; ny += j; } }); }
      const l = Math.hypot(nx, ny) || 1, o = edge ? .12 + .5 * noise(x * .8 + 40, y * .8 + 9) : 0, px = x + nx / l * o, py = y + ny / l * o, h = this.local(x, y) - (edge ? .1 : 0);
      const d = edge ? 0 : clamp((isl(x, y) - .5) / dm, 0, 1), ro = noise(x * .55 + 7, y * .55 + 2), depth = .9 + (edge ? ro * .7 : form ? form(d, ro, hash(a + 7, b + 3), deep) : 1 + Math.pow(d, .75) * deep * (.55 + .75 * ro) + noise(x * 1.7, y * 1.7) * .7);
      top.p.push(px, h, py); top.uv.push((px - box[0]) / W, 1 - (py - box[1]) / H);
      const j = edge ? .1 : .35; bot.p.push(px + (hash(a, b) - .5) * j - nx / l * (edge ? .18 : 0), -depth, py + (hash(b, a) - .5) * j - ny / l * (edge ? .18 : 0));
      col.copy(C1).lerp(C2, clamp(depth / deep + (hash(a + 3, b) - .5) * .25, 0, 1)); bot.c.push(col.r, col.g, col.b, 5 / 255);
      V.set(k, r = { n: V.size, edge }); return r;
    };
    const rim = [], edge = [];
    for (const [cx, cy] of cells) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const a = cx * S + i, b = cy * S + j, v = [vert(a, b), vert(a + 1, b), vert(a + 1, b + 1), vert(a, b + 1)].map(o => o.n);
      top.i.push(v[0], v[3], v[1], v[1], v[3], v[2]); bot.i.push(v[0], v[1], v[3], v[1], v[2], v[3]);
      if (j === 0 && !has(cx, cy - 1)) rim.push([v[0], v[1], 0, -1, cx, cy, i]); if (i === S - 1 && !has(cx + 1, cy)) rim.push([v[1], v[2], 1, 0, cx, cy, j]);
      if (j === S - 1 && !has(cx, cy + 1)) rim.push([v[2], v[3], 0, 1, cx, cy, S - 1 - i]); if (i === 0 && !has(cx - 1, cy)) rim.push([v[3], v[0], -1, 0, cx, cy, S - 1 - j]);
    }
    const at = q => [top.p[q * 3], top.p[q * 3 + 2]], ends = {}; for (const [a, b, nx, ny, cx, cy, i] of rim) { const k = [nx, ny, cx, cy], q = ends[k] = ends[k] || {}; if (!i) q.a = at(a); if (i === S - 1) q.b = at(b); }
    for (const [a, b, nx, ny, cx, cy, i] of rim) { const p = at(a), q = at(b), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, e = ends[[nx, ny, cx, cy]]; edge.push({ x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, nx: (q[1] - p[1]) / l, ny: -(q[0] - p[0]) / l, cx, cy, i, ax: e.a[0], ay: e.a[1], bx: e.b[0], by: e.b[1] }); }
    const n = V.size; // uolos siena: žolės kraštas → tarpinė juosta → apačia
    for (let i = 0; i < n; i++) { bot.p.push(top.p[i * 3], top.p[i * 3 + 1], top.p[i * 3 + 2]); col.copy(C3).multiplyScalar(.9); bot.c.push(col.r, col.g, col.b, 5 / 255); }
    for (let i = 0; i < n; i++) { bot.p.push(top.p[i * 3], Math.min(top.p[i * 3 + 1] - .16, -.05) - hash(i, 5) * .16, top.p[i * 3 + 2]); col.copy(C1).multiplyScalar(1.05); bot.c.push(col.r, col.g, col.b, 5 / 255); }
    for (const [a, b] of rim) bot.i.push(a + n, b + n, a + 2 * n, b + n, b + 2 * n, a + 2 * n, a + 2 * n, b + 2 * n, a, b + 2 * n, b, a);
    const gt = geo(top.p, top.i); gt.setAttribute('uv', new T.Float32BufferAttribute(top.uv, 2)); gt.computeVertexNormals();
    const gb = geo(bot.p, bot.i); gb.setAttribute('color', new T.Float32BufferAttribute(bot.c, 4)); gb.setAttribute('uv', new T.Float32BufferAttribute(Array.from({ length: bot.p.length / 3 }, (_, i) => [(bot.p[i * 3] + bot.p[i * 3 + 2] * .8) * .5, (bot.p[i * 3 + 1] + bot.p[i * 3 + 2] * .3) * .5]).flat(), 2)); gb.computeVertexNormals();
    const ctl = this.control(id, cells, box), map = this.painted(id, box, sk);
    const mt = new T.Mesh(gt, sk ? ground(map, ctl, sk) : themed(ground(map, ctl), 'gnd')), mb = new T.Mesh(gb, sk ? rockFlat : this.rockMat);
    mt.receiveShadow = true; mt.castShadow = false; group.add(mt, mb);
    this.addWater(group, cells, has, sk && this.waterOf(this.c.skinAt(id))); this.scene.add(group);
    if (old) this.drop(id);
    this.areas[id] = { group, sig, rim: edge, map, ctl, top: mt, box, cells };
  }
  painted(id, box, sk) { // raštas nepriklauso nuo lysvių ir takų, todėl iškasus lysvę neperpiešiamas
    const P = this.pics || (this.pics = new Map()), k = box.join() + (sk ? this.c.skinAt(id) : ''), e = P.get(id); if (e && e.k === k) return e.map; if (e) e.map.dispose(); const map = new T.CanvasTexture(this.paint(box, sk)); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; P.set(id, { k, map }); return map;
  }
  paint(box, sk) { // žolės atspalviai (ar salos išvaizdos raštas); smulkmenos – tekstūrose
    const P = sk ? 44 : 14, cv = document.createElement('canvas'), g = cv.getContext('2d'), R3 = (x, y, k) => hash(x + k * 17.3, y - k * 7.7); cv.width = (box[2] - box[0]) * P; cv.height = (box[3] - box[1]) * P; g.setTransform(P, 0, 0, P, -box[0] * P, -box[1] * P);
    if (sk) paintSkin(g, box, sk, R3); else {
      g.fillStyle = '#7fb24a'; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
      for (let y = box[1]; y < box[3]; y += .25) for (let x = box[0]; x < box[2]; x += .25) { const v = noise(x * .3 + 20, y * .3) * .7 + noise(x * .9, y * .9 + 7) * .3 - .5; g.fillStyle = v > 0 ? `rgba(206,200,96,${v * .7})` : `rgba(44,112,58,${-v * .7})`; g.fillRect(x, y, .25, .25); }
      const C = [['#ff8fd0', '#ffd0ee', '#ff6fa8'], ['#b48cff', '#e2ccff', '#8f7bff'], ['#ffd94a', '#fff3b0', '#ffae4a'], ['#ffffff', '#ffe9f6', '#fff6c0'], ['#6fc4ff', '#c4ecff', '#7f9cff']]; // gėlių kilimai pievose: matosi ir iš viršaus, o nieko nekainuoja
      for (let y = box[1]; y < box[3]; y += .2) for (let x = box[0]; x < box[2]; x += .2) { const m = noise(x * .24 + 40, y * .24 + 7) - .5, r = R3(x, y, 1); if (r > Math.min(.34, m * 1.7)) continue; const L = C[Math.floor(noise(x * .11 + 90, y * .11 + 3) * 11 + R3(x, y, 2) * .8) % 5], X = x + R3(x, y, 3) * .2, Y = y + R3(x, y, 4) * .2, k = .05 + R3(x, y, 5) * .045; g.fillStyle = L[Math.floor(R3(x, y, 6) * 3)]; g.beginPath(); g.arc(X, Y, k, 0, 7); g.fill(); }
    } return cv;
  }
  control(id, cells, box) { // kur kuri danga: 8 kaukės dviejose tekstūrose – žemė, smėlis, akmenukai, žvyras | akmenys, drožlės, dirva, dar neatkurta
    const c = this.c, s = c.s, P = 10, W = (box[2] - box[0]) * P, H = (box[3] - box[1]) * P, cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true }), D = [new Uint8Array(W * H * 4), new Uint8Array(W * H * 4)]; cv.width = W; cv.height = H; g.setTransform(P, 0, 0, P, -box[0] * P, -box[1] * P);
    const blob = (L, grow, r, diag) => { // gretimi langeliai susilieja į vieną dėmę apvaliais kampais
      const S = new Set(L.map(([x, y]) => x + ',' + y)), p = new Path2D();
      for (const [x, y] of L) {
        p.roundRect(x - grow, y - grow, 1 + 2 * grow, 1 + 2 * grow, r);
        if (S.has((x + 1) + ',' + y)) p.rect(x + .5, y - grow, 1, 1 + 2 * grow); if (S.has(x + ',' + (y + 1))) p.rect(x - grow, y + .5, 1 + 2 * grow, 1);
        if (diag) for (const i of [1, -1]) if (S.has((x + i) + ',' + (y + 1)) && !(S.has((x + i) + ',' + y) && S.has(x + ',' + (y + 1)))) { const X = i > 0 ? x + 1 : x; p.moveTo(X + .42, y + 1); p.arc(X, y + 1, .42, 0, 7); } // kampais besiliečiantys takai – be žolės įpjovos
      } return p;
    };
    const near = (x, y) => this.kind(x, y) === 'path' || c.isBridge(x, y), lanes = L => { // siauri takeliai: vingiuoja per langelių vidurius ir prisijungia prie visų gretimų takų
      const p = new Path2D(); for (const [x, y] of L) { const M = [[1, 0], [0, 1], [-1, 0], [0, -1]].filter(([i, j]) => near(x + i, y + j)); for (const [i, j] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) if (near(x + i, y + j) && !near(x + i, y) && !near(x, y + j)) M.push([i, j]);
        const X = x + .5, Y = y + .5, q = M.map(([i, j]) => [X + i * .56, Y + j * .56]); if (q.length === 2) { p.moveTo(...q[0]); p.quadraticCurveTo(X, Y, ...q[1]); } else if (q.length) for (const e of q) { p.moveTo(X, Y); p.lineTo(...e); } else { p.moveTo(X - .1, Y); p.lineTo(X + .1, Y); } } return p;
    };
    const roads = L => { const S = L.filter(([x, y]) => (c.pathOf(x, y) || '').endsWith('1')), B = S.length ? L.filter(e => !S.includes(e)) : L; if (B.length) g.fill(blob(B, .02, .32, 1)); if (S.length) { g.lineWidth = .44; g.lineCap = g.lineJoin = 'round'; g.stroke(lanes(S)); } };
    const put = (n, L, grow, r, road) => { if (!L || !L.length) return; g.clearRect(box[0], box[1], W, H); road ? roads(L) : g.fill(blob(L, grow, r)); const d = g.getImageData(0, 0, W, H).data, o = D[n >> 2]; for (let i = n & 3, k = 3; k < d.length; i += 4, k += 4) if (d[k] > o[i]) o[i] = d[k]; };
    const by = {}, wet = [], soil = []; for (const [x, y] of cells) { const k = this.kind(x, y); if (k === 'water') wet.push([x, y]); else if (k === 'path') { const v = (c.pathOf(x, y) || 'p').replace('1', ''); (by[v] = by[v] || []).push([x, y]); } if (s.beds[x + ',' + y] && k !== 'water') soil.push([x, y]); }
    put(1, wet, .2, .5); const PV = ['p', 'pa', 'pc', 'pg', 'ps', 'pw'], all = PV.flatMap(v => by[v] || []), kinds = PV.filter(v => by[v]).length;
    if (kinds < 2) PV.forEach((v, n) => put(n, by[v], .02, .32, 1)); else { // skirtingos dangos: kontūras bendras visiems takams, o viduje danga pereina į dangą banguota riba (maišo ground())
      const at = new Map(all.map(([x, y]) => [x + ',' + y, PV.indexOf((c.pathOf(x, y) || 'p').replace('1', ''))])); g.clearRect(box[0], box[1], W, H); roads(all); const d = g.getImageData(0, 0, W, H).data, q = new Float32Array(6);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 4, a = d[o + 3]; if (!a) continue; const x = box[0] + (i + .5) / P, y = box[1] + (j + .5) / P, fx = x - .5 + (noise(x * 1.9 + 3, y * 1.9) - .5) * .7, fy = y - .5 + (noise(x * 1.9, y * 1.9 + 31) - .5) * .7, X = Math.floor(fx), Y = Math.floor(fy), u = fx - X, v = fy - Y; let m = 0; q.fill(0);
        for (let e = 0; e < 4; e++) { const n = at.get((X + (e & 1)) + ',' + (Y + (e >> 1))); if (n !== undefined) m = Math.max(m, q[n] += (e & 1 ? u : 1 - u) * (e >> 1 ? v : 1 - v)); }
        if (!m) { const n = at.get(Math.floor(x) + ',' + Math.floor(y)); if (n === undefined) continue; q[n] = m = 1; } for (let n = 0; n < 6; n++) { const t = D[n >> 2], z = o + (n & 3), w = a * q[n] / m; if (w > t[z]) t[z] = w; } }
    }
    put(6, soil, 0, .1);
    if (id === 'home') put(7, cells.filter(([x, y]) => { const z = c.zoneAt(x, y); return z && !s.zones[z]; }), .12, .55);
    return D.map(d => Object.assign(new T.DataTexture(d, W, H), { minFilter: T.LinearFilter, magFilter: T.LinearFilter, needsUpdate: true }));
  }
  waterOf(id) { // tas pats vanduo, savos spalvos
    const M = this.wm || (this.wm = {}); if (M[id]) return M[id]; const m = M[id] = this.waterMat.clone(), lin = h => { const c = new T.Color(h); c.convertLinearToSRGB(); return new T.Vector3(c.r * c.r, c.g * c.g, c.b * c.b); }; m.uniforms.t = this.time; m.uniforms.c1.value = lin(SKIN[id].w[0]); m.uniforms.c2.value = lin(SKIN[id].w[1]); m.uniforms.sp.value = /^(cyber|space|kristalai|debesys|rifas)$/.test(id) ? .8 : .25; return m;
  }
  addWater(group, cells, has, mat) { // tvenkinys ir krioklys – vienas paviršius ir viena medžiaga: vanduo perlinksta per kraštą ir teka toliau
    const wetc = cells.filter(([x, y]) => this.water[gi(x, y)]); if (!wetc.length) return;
    const p = [], sh = [], i = [], q = [], nn = [], fl = [], S = 2, V = new Map(), lips = [], N = new Map(); // q – vieta raštui, nn – tėkmės kryptis, fl: x – kiek teka (0–1), y – kelias nuo krašto, z – laisvas krioklio šonas
    for (const [x, y] of wetc) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!has(x + dx, y + dy)) { const m = [x + .5 + dx * .5, y + .5 + dy * .5], a = [m[0] + dy * .5, m[1] - dx * .5], b = [m[0] - dy * .5, m[1] + dx * .5]; lips.push({ a, b, dx, dy }); for (const e of [a, b]) { const k = e.join(), o = N.get(k) || { x: 0, y: 0, n: 0 }; o.x += dx; o.y += dy; o.n++; if (o.n === 2 && (o.x === 2 * dx || o.y === 2 * dy)) { o.x = dx; o.y = dy; } N.set(k, o); } }
    const put = (x, h, y, s, qx, qy, nx, ny, f, v, e) => { p.push(x, h, y); sh.push(s); q.push(qx, qy); nn.push(nx, ny); fl.push(f, v, e); return sh.length - 1; };
    const v = (a, b) => { const k = a + ',' + b; if (V.has(k)) return V.get(k); const x = a / S, y = b / S; let d = 1.6, n = null; for (const l of lips) { const u = l.dx ? y - l.a[1] : x - l.a[0], w = l.dx ? l.b[1] - l.a[1] : l.b[0] - l.a[0], g = Math.max(0, Math.min(1, u / w)), e = Math.hypot(x - l.a[0] - (l.b[0] - l.a[0]) * g, y - l.a[1] - (l.b[1] - l.a[1]) * g); if (e < d) { d = e; n = l; } } const c = n && N.get(k.split(',').map(z => z / S).join()), r = put(x, WATER_Y, y, this.lerp(this.water, x, y), x, y, c ? c.x : n ? n.dx : 0, c ? c.y : n ? n.dy : 0, 1 - step(0, 1.6, d), -d, 0); V.set(k, r); return r; };
    const near = new Set(); for (const [x, y] of wetc) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (has(x + a, y + b)) near.add((x + a) + ',' + (y + b)); // pusė langelio po krantu – kad nesimatytų vandens krašto
    for (const k of near) { const [x, y] = k.split(',').map(Number); for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) { const c = [v(x * S + a, y * S + b), v(x * S + a + 1, y * S + b), v(x * S + a + 1, y * S + b + 1), v(x * S + a, y * S + b + 1)]; i.push(c[0], c[3], c[1], c[1], c[3], c[2]); } }
    const R = 18, C = 4, way = Array.from({ length: R + 1 }, (_, k) => { const u = Math.max(0, k - 3) / (R - 3); return k < 3 ? [k / 3 * .5, -.05 * (k / 3) ** 2] : [.5 + 1.05 * (1 - Math.exp(-2.6 * u)), -.05 - 11 * u * u]; }); // iš pradžių beveik lygiai (uždengia žemės kraštą), paskui krenta
    for (const l of lips) { const A = N.get(l.a.join()), B = N.get(l.b.join()), b0 = sh.length; let len = 0;
      way.forEach(([o, h], k) => { if (k) len += Math.hypot(o - way[k - 1][0], h - way[k - 1][1]); for (let c = 0; c <= C; c++) { const g = c / C, x = l.a[0] + (l.b[0] - l.a[0]) * g, y = l.a[1] + (l.b[1] - l.a[1]) * g, nx = A.x + (B.x - A.x) * g, ny = A.y + (B.y - A.y) * g; put(x + nx * o, WATER_Y + h, y + ny * o, this.lerp(this.water, x, y), x, y, nx, ny, 1, len, Math.max(A.n < 2 ? 1 - g * 2.5 : 0, B.n < 2 ? 1 - (1 - g) * 2.5 : 0, 0)); } });
      for (let k = 0; k < R; k++) for (let c = 0; c < C; c++) { const a = b0 + k * (C + 1) + c; i.push(a, a + C + 1, a + 1, a + 1, a + C + 1, a + C + 2); }
    }
    const g = geo(p, i); for (const [n, a, k] of [['sh', sh, 1], ['q', q, 2], ['nn', nn, 2], ['fl', fl, 3]]) g.setAttribute(n, new T.Float32BufferAttribute(a, k)); const m = new T.Mesh(g, mat || this.waterMat); m.renderOrder = 1; group.add(m);
  }
}
const LAWN = 'vec2 gu = dUv * .42; vec3 gt = texture(gc, vec3(gu, 0.)).rgb / textureLod(gc, vec3(.5, .5, 0.), 12.).rgb, g2 = texture(gc, vec3(vec2(dUv.x * .8 - dUv.y * .6, dUv.x * .6 + dUv.y * .8) * .16, 0.)).rgb / textureLod(gc, vec3(.5, .5, 0.), 12.).rgb; diffuseColor.rgb *= mix(vec3(1.), gt, .9) * mix(vec3(1.), g2, .35); vec3 gm = texture(gn, vec3(gu, 0.)).xyz; vec2 gq = gu;';
const tinted = (h, k) => { const c = new T.Color(h || '#fff'); return new T.Vector4(c.r, c.g, c.b, h ? k : 0); };
function ground(map, ctl, sk) { // žemė: žolė ar salos raštas, ant jos – danga pagal kaukes (control); riba – žolės stiebeliais, todėl ryški bet kokiu atstumu
  const green = !sk || sk.det === 6 || sk.det === 10, m = new T.MeshLambertMaterial({ map }); m.customProgramCacheKey = () => 'zeme' + (green ? '' : sk.det); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, det, SOIL, { wave, w1: { value: ctl[0] }, w2: { value: ctl[1] }, kp: { value: tinted(sk && sk.pt, .55) }, ks: { value: tinted(sk && sk.so, .5) } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 dUv; varying vec3 dPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\ndUv = position.xz; dPos = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + 'uniform mediump sampler2DArray gc, gn; uniform sampler2D w1, w2; uniform vec4 kp, ks, wave;').replace('#include <color_fragment>', `#include <color_fragment>
  ${green ? LAWN : `vec2 gq = dUv * .55; diffuseColor.rgb *= mix(vec3(1.), 2. * texture(dc, vec3(gq, ${sk.det}.)).rgb, .7); vec3 gm = texture(dn, vec3(gq, ${sk.det}.)).xyz; vec3 gt = texture(gc, vec3(dUv * .42, 0.)).rgb / .4;`}
  vec2 cu = vec2(vMapUv.x, 1. - vMapUv.y); vec4 A = texture2D(w1, cu), B = texture2D(w2, cu); float k = 1., w = A.x, k2 = 0., wb = 0.;
#define MASK(v, n) if (v > w) { k2 = k; wb = w; k = n; w = v; } else if (v > wb) { k2 = n; wb = v; }
  MASK(A.y, 2.) MASK(A.z, 3.) MASK(A.w, 4.) MASK(B.x, 5.) MASK(B.y, 6.) if (B.z > w) { k = 7.; w = B.z; }
#undef MASK
  float sc = k == 7. ? .5 : k == 5. ? .4 : k == 6. || k == 4. ? .62 : .5, rag = k == 7. ? 0. : clamp(gt.g - 1., -.8, .8) * .28; vec2 su = dUv * sc; vec3 lc = textureGrad(gc, vec3(su, k), dFdx(dUv) * sc, dFdy(dUv) * sc).rgb, lm = textureGrad(gn, vec3(su, k), dFdx(dUv) * sc, dFdy(dUv) * sc).xyz;
  if (k < 7. && wb > .02) { float s2 = k2 == 5. ? .4 : k2 == 6. || k2 == 4. ? .62 : .5; vec3 c2 = textureGrad(gc, vec3(dUv * s2, k2), dFdx(dUv) * s2, dFdy(dUv) * s2).rgb, n2 = textureGrad(gn, vec3(dUv * s2, k2), dFdx(dUv) * s2, dFdy(dUv) * s2).xyz; float h = dot(lc - c2, vec3(.33)), mx = .5 * (1. - smoothstep(0., .7, (w - wb) / max(w, .01) + h * .5)); lc = mix(lc, c2, mx); lm = mix(lm, n2, mx); } // takų sandūra: dangos susilieja
  vec4 kt = k == 7. ? ks : kp; lc = mix(lc, lc / textureLod(gc, vec3(.5, .5, k), 12.).rgb * kt.rgb, kt.a); float on = smoothstep(.44, .56, w - rag);
  diffuseColor.rgb *= 1. - .38 * smoothstep(.0, .5, w) * (1. - on); diffuseColor.rgb = mix(diffuseColor.rgb, lc * mix(.72, 1., smoothstep(.5, .95, w - rag * .5)), on); // šešėlis po žole ties kraštu
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.67, .76, .76), .42 * B.w);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (wave.w > 0.) { float wd = length(dUv - wave.xy) - wave.z; totalEmissiveRadiance += wave.w * .68 * (exp(-wd * wd * 2.2) * .9 + (wd < 0. ? .3 * exp(wd * .55) : 0.)) * (.55 + .45 * cos(vec3(0., 2.1, 4.2) + wd * 1.1 + wave.z * .5)) * (.35 + .9 * gt.g); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = on > .5 ? bump(normal, -vViewPosition, su, lm * 2. - 1.) : bump(normal, -vViewPosition, gq, gm * 2. - 1.);'); }; return m;
}
function geo(p, i) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(i); return g; }

const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
function waterMaterial(time) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: time, c1: { value: new T.Vector3(.38, .80, .84) }, c2: { value: new T.Vector3(.10, .50, .72) }, sp: { value: 0 } }, defines: matchMedia('(pointer:coarse)').matches ? {} : { SMULKU: 1 }, // SMULKU – antras bangelių sluoksnis (telefone taupoma); c1 – seklu, c2 – gilu, sp – blizgučiai (stiliai)
    vertexShader: `attribute float sh; attribute vec2 q, nn; attribute vec3 fl; varying float s; varying vec2 w, m; varying vec3 f, wp; uniform float t; void main(){ vec3 p=position; p.y+=(sin(p.x*2.3+t*1.4)+cos(p.z*2.9-t*1.1))*.012*(1.-fl.x); p.xz+=nn*sin((q.x+q.y)*3.1+fl.y*.7-t*2.)*.05*smoothstep(.6,3.,fl.y); w=q; m=nn; f=fl; s=sh; wp=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying float s; varying vec2 w, m; varying vec3 f, wp; uniform float t, sp; uniform vec3 c1, c2; ${NOISE}
      void main(){ float go=f.x, v=f.y, still=1.-go; vec2 p=w; float a=n2(p*2.2+vec2(t*.25,t*.5)),b=n2(p*3.1-vec2(t*.3,-t*.35));
      vec3 c=mix(c1,c2,smoothstep(.45,1.,s)); c*=.95+.1*mix(.5,a,still); // ta pati spalva tvenkinyje ir krioklyje
      float r=abs(n2(p*1.6+vec2(a*.9-t*.12,b*.9+t*.1))-.5); c+=((1. - smoothstep(.0, .16, r))*.07*vec3(.8,1.,1.)+pow(a*b,3.)*.5)*still;
      if(still>.01){ // ramus vanduo: bangelių nuolydis atspindi dangų ir saulę, seklumoje – šviesos tinklas, gilumoje – burtų spalvos ir žvaigždės
        vec2 k1=p*1.9+vec2(t*.11,-t*.07); float n0=n2(k1); vec2 gr=vec2(n2(k1+vec2(.3,0.))-n0,n2(k1+vec2(0.,.3))-n0)*1.5;
        #ifdef SMULKU
        vec2 k2=p*5.3-vec2(t*.21,t*.13); float n3=n2(k2); gr+=vec2(n2(k2+vec2(.3,0.))-n3,n2(k2+vec2(0.,.3))-n3)*.7;
        #endif
        vec3 N=normalize(vec3(-gr.x,1.6,-gr.y)), V=normalize(cameraPosition-wp), R=reflect(-V,N); float h=n2(p*.42+vec2(t*.035,a*.25)), deep=smoothstep(.5,.95,s), ca=1.-min(1.,(abs(n2(p*2.7+vec2(t*.2+b*.6,-t*.13))-.5)+abs(n2(p*3.4-vec2(t*.16,t*.1+a*.6))-.5))*2.1);
        vec3 mg=.5+.5*cos(6.283*(h*1.5+t*.025+vec3(.55,.28,.0))), sky=mix(vec3(.95,.70,.86),vec3(.30,.62,.95),smoothstep(.1,.85,R.y)); sky=mix(sky,vec3(1.),.5*smoothstep(.55,.8,n2(R.xz*4.+vec2(t*.03,0.))));
        c*=mix(1.,.82,deep); c=mix(c,mg*vec3(.75,.85,1.15),.30*deep*still); c+=vec3(.75,1.,.9)*pow(ca,4.)*.34*(1.-.75*deep)*still;
        c=mix(c,sky,clamp(.10+1.1*pow(1.-max(dot(N,V),0.),3.),0.,.62)*still); float sun=max(dot(R,normalize(vec3(-.4,.78,.42))),0.); c+=vec3(1.,.95,.8)*(pow(sun,160.)*1.1+pow(sun,22.)*.10)*still;
        vec2 g=floor(p*2.6), q=fract(p*2.6)-.5; float z=h2(g); q-=(vec2(h2(g+3.),h2(g+7.))-.5)*.5; float tw=pow(.5+.5*sin(t*1.3+z*80.),8.)*step(.6,z); c+=mix(vec3(1.,.95,.75),mg+.35,.5)*tw*(exp(-dot(q,q)*90.)+.8*max(0.,1.-abs(q.x*q.y)*900.)*max(0.,1.-length(q)*3.4))*still; }
      float al=mix(w.x,w.y,m.x*m.x/(dot(m,m)+1e-4)), y=v<0.?.95+1.9*v:1.9*sqrt(max(0.,v+.25)); // krisdamas vanduo greitėja – raštas ištįsta
      float st=n2(vec2(al*3.3,y*1.1-t*1.3))*.5+n2(vec2(al*8.7+3.,y*1.6-t*2.))*.32+n2(vec2(al*19.,y*2.6-t*2.9))*.18, fall=smoothstep(.2,6.,v);
      c*=1.-.14*(1. - smoothstep(.25, .5, st))*go; c=mix(c,vec3(.86,.96,1.),smoothstep(.5,.82,st+fall*.1)*go*mix(.22,.72,smoothstep(-.8,3.5,v)));
      c+=.10*exp(-(v-.5)*(v-.5)/.09)*go; c=mix(c,vec3(.88,.96,1.),smoothstep(4.,11.,v)*.55);
      float e=(1. - smoothstep(.5, .6, s+(a-.5)*.2))*(.55+.45*sin(s*46.-t*1.6)); c=mix(c,vec3(.93,1.,1.),max(e*.5,(1. - smoothstep(.47, .56, s+(a-.5)*.12))*.75)*(1.-smoothstep(0.,1.2,v)*.6));
      if(sp>0.){ vec2 g=floor(w*9.); float k=h2(g); c+=sp*step(.93,k)*pow(.5+.5*sin(t*2.+k*90.),6.)*(1. - smoothstep(.1, .45, length(fract(w*9.)-.5)))*still; }
      float o=mix(.78,.9,s); o=mix(o,.93,smoothstep(-.2,.8,v)); o*=(1. - smoothstep(.5, 1., v/11.6+(st-.5)*.5))*(1.-smoothstep(.35,.95,f.z+(st-.5)*.7)*smoothstep(.2,1.4,v)); gl_FragColor=vec4(c,o);
      #include <colorspace_fragment>
      }` });
}
