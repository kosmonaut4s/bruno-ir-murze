// 3D vaizdas vietoj src/world.js piešimo. Paveldi SodasWorld (kameros ribos, perkėlimas, įrankiai, salos atvėrimas, užrašai), todėl core, pets, ui, audio ir main nekeičiami.
// Kameros taškas lieka tose pačiose „iso“ koordinatėse (cam.x, cam.y, cam.z), pridėti yaw ir pitch. Taisyklių čia nėra – viskas klausiama iš core.
import * as T from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { Terrain } from './terrain3d.js';
import { Nature, lo } from './nature3d.js';
import { glb, load, parts, time, alive, themed, dress, skinLook, twin } from './mat3d.js';
import { SKIN } from './temos3d.js';
import { Bloom } from './bloom3d.js';
import { growth } from './portretai3d.js';

const Base = window.SodasWorld, iso = Base.iso, A = window.SodasAssets;
const YAW = Math.PI / 4, PITCH = .72, UP = 1.5, UNIT = 45.25, TAN = Math.tan(17.5 * Math.PI / 180); // UNIT – vieno langelio kraštinė „iso“ taškais, kai z = 1
const CLIP = { walk: 'walk', chase_ball: 'run', stalk: 'walk', sit: 'sit', sleep: 'sleep', watch: 'sit', eat: 'eat', happy: 'wag', play: 'play', interact: 'wag', jump: 'hop', sniff: 'sniff', dig: 'dig', groom: 'groom' }; // kitos būsenos – look
const PDIR = { vegetable: 'vegetables', flower: 'flowers', berry: 'berries', tree: 'trees', herb: 'herbs', mushroom: 'mushrooms', grain: 'grains' }, HERD = { hen: 'chickens', cow: 'cows', sheep: 'sheep', pig: 'pigs', duck: 'ducks', goat: 'goats', goose: 'geese', rabbit: 'rabbits', horse: 'horses', alpaca: 'alpacas' };
const LOW = matchMedia('(pointer:coarse)').matches; // telefonas: mažiau taškų, šešėlio ir uolų (nature3d.js)
// three kas kadrą iš naujo skaičiuoja visų ~2700 daiktų matricas; nejudančių – nebe (telefonui tai penktadalis kadro)
{ const u = T.Object3D.prototype.updateMatrix; T.Object3D.prototype.updateMatrix = function () {
  const p = this.position, q = this.quaternion, s = this.scale, o = this.was; if (o && o[10] === this.parent && o[0] === p.x && o[1] === p.y && o[2] === p.z && o[3] === q.x && o[4] === q.y && o[5] === q.z && o[6] === q.w && o[7] === s.x && o[8] === s.y && o[9] === s.z) return;
  u.call(this); const w = o || (this.was = []); w[0] = p.x; w[1] = p.y; w[2] = p.z; w[3] = q.x; w[4] = q.y; w[5] = q.z; w[6] = q.w; w[7] = s.x; w[8] = s.y; w[9] = s.z; w[10] = this.parent; }; }
const centre = o => [o.x + .5 + (o.ox || 0), o.y + .5 + (o.oy || 0)];

function World3D(core, canvas) {
  this.c = core; this.cv = canvas; this.N = core.map.length;
  this.cam = { x: 0, y: 0, z: 1, yaw: YAW, pitch: PITCH };
  this.qTop = LOW ? Math.max(1, Math.min(1.5, (window.devicePixelRatio || 1) / 1.5)) : 1; this.qLow = LOW ? .7 : .4; Object.assign(this, { fx: [], hits: [], signs: [], place: null, t: 0, pets: null, sel: null, dirty: true, onTap() { }, onPress: null, onHold: null, drag: null, water: null, pointers: new Map() });
  this.gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: LOW ? 'low-power' : 'high-performance' });
  this.gl.debug.checkShaderErrors = false; /* klaidų tikrinimas laukia vaizdo plokštės – stringa; ar programos veikia, rodo gpu() */ this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = T.PCFShadowMap; this.gl.shadowMap.autoUpdate = false;
  this.scene = new T.Scene(); this.cm = new T.PerspectiveCamera(35, 1, 1, 900); this.ray = new T.Raycaster();
  this.scene.add(new T.HemisphereLight('#dcecff', '#8a9a68', 1.2));
  const sun = this.sun = new T.DirectionalLight('#ffe2b0', 3.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(LOW ? 2048 : 4096); sun.shadow.bias = -.0004; this.scene.add(sun, sun.target); const fill = new T.DirectionalLight('#fff0d8', .9); fill.position.set(-2, 7, 16); this.scene.add(fill); // švelni šviesa pastatų priekiui – šešėlio nemeta
 
  this.terr = new Terrain(core, this.scene); this.nat = new Nature(core, this.scene, this.terr); this.nat.done = () => { this.shade = this.warm = true; }; this.scene.fog = new T.Fog('#cfe8f8', 60, 160); this.obj = new Map(); this.inst = new Map(); this.bridges = {}; this.models = {}; this.plantG = {}; this.life = { farm: [] };
  this.ov = document.createElement('canvas'); this.ov.id = 'world3d-ui'; this.ov.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'; canvas.after(this.ov); this.ctx = this.ov.getContext('2d'); // užrašai virš 3D
  this.ghost = new T.Group(); this.tiles = new T.Group(); this.scene.add(this.ghost, this.tiles);
  canvas.addEventListener('webglcontextrestored', () => { if (this.sky3) { this.scene.remove(this.sky3.m); this.sky3 = null; } this.shade = this.dirty = this.warm = true; }); // telefonas grįžus iš kitos programėlės kartais atima vaizdo atmintį: dangus nupiešiamas iš naujo, visa kita three atkuria pats
  this.load(); this.bindInput(); this.buttons(); this.resize();
}
World3D.prototype = Object.create(Base.prototype); World3D.prototype.constructor = World3D; World3D.iso = iso;
const P = World3D.prototype;

P.load = function () {
  const L = new GLTFLoader(), fail = n => e => console.warn('3D modelis neįkeltas:', n, e.message || e);
  for (const w of ['bruno', 'murze']) load(`assets3d/characters/${w}/${w}.glb`, L).then(g => {
    const o = g.scene, mx = new T.AnimationMixer(o), act = {}; o.traverse(m => { if (m.isMesh) { m.castShadow = false; m.frustumCulled = false; const s = m.material; m.material = new T.MeshLambertMaterial({ map: s.map, side: T.DoubleSide }); } });
    for (const a of g.animations) act[a.name] = mx.clipAction(a);
    const root = new T.Group() /* modelio nosis – -X (petclips.py), žaidimo priekis – +X */, sh = new T.Mesh(new T.CircleGeometry(.34, 18).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#23401a', transparent: true, opacity: .28, depthWrite: false })); sh.position.y = .02; o.scale.setScalar(.72); o.rotation.y = Math.PI; root.add(o, sh); root.userData = { sh, mx, act, ang: 0, hit: { t: 'pet', who: w } }; this.scene.add(root); this.models[w] = root;
  }).catch(fail(w));
};

// ---------- Kamera ----------
P.resize = function () {
  const r = this.cv.getBoundingClientRect(); this.W = r.width || 1; this.H = r.height || 1; this.dpr = (d => LOW ? Math.min(d, 1.5 * (this.dq || 1)) : Math.min(Math.max(d, 2), Math.max(1, 3840 / Math.max(this.W, this.H))) * (this.dq || 1))(window.devicePixelRatio || 1); /* kompiuteryje – iki 4K, telefone pradedama nuo 1,5 ir didinama, kol spėja (main.js) */ // šešėlių čia neišjungti: pasikeitus šviesoms perkompiliuojamos visos programos ir vaizdas sustingsta sekundėms
  this.gl.setPixelRatio(this.dpr); this.gl.setSize(this.W, this.H, false); this.od = Math.min(window.devicePixelRatio || 1, (this.dq || 1) < .8 ? 2 : 3); this.ov.width = Math.round(this.W * this.od); this.ov.height = Math.round(this.H * this.od); // užrašai – visa ekrano raiška, nors 3D piešiamas mažesne
  this.cm.aspect = this.W / this.H; this.clamp();
};
P.clamp = function () { const c0 = this.cam, m = this.mk; if (!this.holding && !this.tw && !this.ex && (!m || Math.hypot(c0.x - m[0], c0.y - m[1]) > .01) && !this.pointers.size) this.lh = this.terr.up(...Object.values(this.toTile(c0.x, c0.y))); // kamera perkelta kitur – iškart to aukšto lygyje
  Base.prototype.clamp.call(this); this.mk = [c0.x, c0.y]; this.cam.pitch = Math.max(.3, Math.min(UP, this.cam.pitch)); this.aim(); };
const SUN = new T.Vector3(17, 15, -7).normalize(), SR = new T.Vector3(0, 1, 0).cross(SUN).normalize(), SU = SUN.clone().cross(SR); // saulė iš šono: šešėliai matomi šalia daiktų
P.gardenPose = function (c) { const t = this.toTile(c.x, c.y); return { x: t.x, y: this.lh || 0, z: t.y, yaw: c.yaw, pitch: c.pitch, d: this.H / (2 * TAN * UNIT * c.z) }; };
P.gpu = function () { // „Daugiau“ apačioje: kuo piešiama ir ar visos programos susikompiliavo – kai telefone kažko nesimato, užtenka ekrano nuotraukos
  const x = this.gl.getContext(), e = x.getExtension('WEBGL_debug_renderer_info'), bad = this.gl.info.programs.filter(p => !x.getProgramParameter(p.program, x.LINK_STATUS)).length, n = String(x.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : x.RENDERER)).replace(/[<>&]/g, '');
  return `3D vaizdas · ${n}${bad ? ' · neveikia piešimo programų: ' + bad : ''}`;
};
P.aim = function () { // kamera iš cam: atstumas toks, kad langelis centre būtų tokio dydžio kaip 2D
  if (this.kino) return this.kinoAim(); if (this.ex) return this.exAim(); if (this.fly) return this.flyAim(this.fly.w, this.cam);
  const c = this.cam, t = this.toTile(c.x, c.y), d = this.H / (2 * TAN * UNIT * c.z), h = Math.cos(c.pitch) * d, l = this.lh || 0;
  this.cm.position.set(t.x + Math.sin(c.yaw) * h, l + Math.sin(c.pitch) * d, t.y + Math.cos(c.yaw) * h); this.cm.fov = 35; this.cm.near = Math.max(.1, d * .05); this.cm.far = d * 3 + 200; this.scene.fog.near = d + 22; this.scene.fog.far = d + 150; this.cm.lookAt(t.x, l, t.y); this.cm.updateProjectionMatrix(); this.cm.updateMatrixWorld();
};
const V = new T.Vector3(), V2 = new T.Vector2();
P.castAt = function (sx, sy) { V2.set(sx / this.W * 2 - 1, 1 - sy / this.H * 2); this.ray.setFromCamera(V2, this.cm); return this.ray; };
P.ground = function (sx, sy) { // langelio taškas po pirštu – ant tikros žemės
  const T0 = this.terr, r = this.castAt(sx, sy).ray, dy = Math.min(-.03, r.direction.y), hit = l => { let h = l, x = 0, y = 0; for (let i = 0; i < 4; i++) { const k = (r.origin.y - h) / -dy; x = r.origin.x + r.direction.x * k; y = r.origin.z + r.direction.z * k; h = T0.local(x, y) + l; } return { x, y, h: l }; };
  for (const l of T0.floor) { if (l > r.origin.y) continue; const g = hit(l), i = Math.floor(g.x), j = Math.floor(g.y); if (Math.abs(g.x) < 136 && Math.abs(g.y) < 136 && T0.kind(i, j) && T0.up(g.x, g.y) === l) return g; } // nuo viršutinio aukšto žemyn – pirma pataikyta sala
  return hit(this.lh || 0);
};
P.plane = function (sx, sy, l) { const r = this.castAt(sx, sy).ray, k = (r.origin.y - l) / -Math.min(-.03, r.direction.y); return iso(r.origin.x + r.direction.x * k, r.origin.z + r.direction.z * k); };
P.screenToWorld = function (sx, sy) { const g = this.ground(sx, sy), p = iso(g.x, g.y); p.l = g.h + this.terr.local(g.x, g.y); return p; };
P.level = function (dt) { // vaizdo centras užslinko ant kito aukšto: kamera tolygiai pasislenka pagal savo žiūrėjimo liniją – vaizdas nešokteli
  const c = this.cam; if (this.ex || this.kino || this.fly || this.trip || this.tw) return; const g = this.ground(this.W / 2, this.H / 2), d = (g.h - (this.lh || 0)) * (this.anim ? 1 - Math.exp(-Math.min(dt, .1) * 5) : 1); if (Math.abs(d) < .0005) { this.lh = g.h; return; }
  const k = d / Math.tan(c.pitch), t = this.toTile(c.x, c.y), p = iso(t.x + Math.sin(c.yaw) * k, t.y + Math.cos(c.yaw) * k); this.lh = (this.lh || 0) + d; c.x = p.x; c.y = p.y; this.holding = true; this.clamp(); this.holding = false;
};
P.project = function (x, h, y) { V.set(x, h, y).project(this.cm); return { x: (V.x + 1) / 2 * this.W, y: (1 - V.y) / 2 * this.H, on: V.z < 1 }; };
P.worldToScreen = function (wx, wy) { const t = this.toTile(wx, wy); return this.project(t.x, this.terr.height(t.x, t.y), t.y); };
P.view = function (yaw, pitch) { const c = this.cam, d = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)); this.tv = { a: c.yaw, b: c.yaw + d, p: c.pitch, q: pitch, t: 0 }; };
P.buttons = function () { // sukti, iš viršaus, įprastas vaizdas
  const b = this.bar = document.createElement('div'); b.id = 'cam3d'; b.innerHTML = '<style>#cam3d{position:fixed;left:10px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:6px;z-index:3}#cam3d button{width:62px;height:62px;border-radius:50%;border:3px solid #a3713a;background:linear-gradient(#fffaf0,#f3e3c3);color:#5a3517;font:800 11.5px Baloo,sans-serif;line-height:1.05;box-shadow:0 3px 8px #0004}#cam3d b{display:block;font-size:26px;line-height:1;margin-bottom:1px}#cam3d [data-k=v]{display:none}@media(max-width:700px),(max-height:500px){#cam3d [data-k=v]{display:block}#cam3d:not(.on) .c{display:none}}</style>'
    + [['l', '↺', 'Sukti'], ['r', '↻', 'Sukti'], ['t', '⬇', 'Iš viršaus'], ['n', '🏠', 'Įprastai'], ['v', '🎥', 'Vaizdas'], ['w', '🐾', 'Eiti'], ['i', '🏷️', 'Ženklai']].map(([k, i, t]) => `<button data-k="${k}"${'lrtn'.includes(k) ? ' class="c"' : ''}${k === 'v' ? ' aria-expanded="false"' : ''} aria-label="${k === 'l' ? 'Sukti į kairę' : k === 'r' ? 'Sukti į dešinę' : t}"><b>${i}</b>${t}</button>`).join('');
  b.onclick = e => { const k = (e.target.closest('button') || { dataset: {} }).dataset.k, c = this.cam, y = this.tv ? this.tv.b : c.yaw; if (k === 'v') e.target.closest('button').setAttribute('aria-expanded', b.classList.toggle('on')); if (k === 'w') this.exStart('bruno'); if (k === 'l') this.view(y - YAW, c.pitch); if (k === 'r') this.view(y + YAW, c.pitch); if (k === 't') this.view(y, UP); if (k === 'n') { this.view(YAW, PITCH); this.glide(this.fitView(this.zoneBox('flower_garden')), .5); } };
  b.addEventListener('click', e => { if (e.target.closest('[data-k=i]')) window.SodasGame.ui.icons(); }); document.body.appendChild(b); this.iconBtn();
};
P.iconBtn = function () { const e = this.bar && this.bar.querySelector('[data-k=i]'), on = !(this.c.s && this.c.s.settings.noicons); if (e) { e.setAttribute('aria-pressed', on); e.setAttribute('aria-label', on ? 'Slėpti augalų ženklelius' : 'Rodyti augalų ženklelius'); e.classList.toggle('offi', !on); } };
P.zoomAt = function (sx, sy, z) { const a = this.screenToWorld(sx, sy); this.cam.z = z; this.holding = true; this.clamp(); this.hold(a, sx, sy); };
P.hold = function (a, sx, sy) { const b = this.plane(sx, sy, a.l || 0); this.cam.x += a.x - b.x; this.cam.y += a.y - b.y; this.holding = true; this.clamp(); this.holding = false; }; // žemės taškas a lieka po pirštu

// Lietimas: kaip src/world.js bindInput, tik slinkimas – „paimta žemė“, du pirštai dar ir suka; pele – dešinys mygtukas suka
P.bindInput = function () {
  const cv = this.cv, Q = this.pointers; let st = null, pin = null; const rel = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, buzz = () => navigator.vibrate && navigator.vibrate(25);
  const two = () => { const [a, b] = [...Q.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  cv.addEventListener('contextmenu', e => e.preventDefault());
  let pan = false; cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); const [sx, sy] = rel(e); Q.set(e.pointerId, { x: sx, y: sy }); this.tw = this.tv = null;
    if (this.rv) { this.revealEnd(); st = null; return; }
    if (Q.size === 1) {
      const s = st = { x: sx, y: sy, g: this.screenToWorld(sx, sy), rot: e.button === 2, yaw: this.cam.yaw, pitch: this.cam.pitch }; if (s.rot) return;
      const h = this.place || this.tool ? null : this.pick(sx, sy, true);
      if (this.tool) s.pt = setTimeout(() => { if (st === s && !s.moved && Q.size === 1) { s.paint = this.painting = true; this.hoverAt(sx, sy); buzz(); } }, 350);
      if (h && this.onPress) this.onPress(h);
      if (h && !this.place && this.onHold) s.hold = setTimeout(() => { if (st === s && !s.moved && Q.size === 1 && this.onHold(h)) { buzz(); this.grabAt(s, sx, sy); } }, 550);
      this.grabAt(s, sx, sy);
    } else if (Q.size === 2) { pin = Object.assign(two(), { z: this.cam.z, yaw: this.cam.yaw }); pin.g = this.screenToWorld(pin.x, pin.y); if (st) { st.moved = st.pinch = true; st.grab = null; clearTimeout(st.hold); clearTimeout(st.pt); } this.drag = null; this.painting = false; }
  });
  cv.addEventListener('pointermove', e => {
    if (!Q.has(e.pointerId)) return; const [sx, sy] = rel(e); Q.set(e.pointerId, { x: sx, y: sy });
    if ((Q.size === 2 || st && st.moved && !st.paint && !st.grab) && !this.place && !pan) { pan = true; document.body.classList.add('pan'); } // slenkant sodą – skydeliai permatomi
    if (Q.size === 2 && pin) { const n = two(); this.cam.z = pin.z * n.d / pin.d; this.cam.yaw = pin.yaw + n.a - pin.a; this.clamp(); this.hold(pin.g, n.x, n.y); return; }
    if (!st || Q.size !== 1) return; const s = st, dx = sx - s.x, dy = sy - s.y;
    if (Math.hypot(dx, dy) > 8) { s.moved = true; clearTimeout(s.hold); clearTimeout(s.pt); } if (!s.moved) return;
    if (s.rot) { this.cam.yaw = s.yaw - dx * .006; this.cam.pitch = s.pitch + dy * .005; this.clamp(); }
    else if (s.grab && this.place) { this.drag = { x: e.clientX, y: e.clientY, g: s.grab }; this.dragPlace(); }
    else if (s.paint && this.tool && this.onTool && !s.pinch) {
      const a = s.lp || [s.x, s.y], n = Math.ceil(Math.hypot(sx - a[0], sy - a[1]) / Math.min(6, 8 * this.cam.z));
      for (let i = s.lp ? 1 : 0; i <= n; i++) { const t = this.hoverAt(a[0] + (sx - a[0]) * i / (n || 1), a[1] + (sy - a[1]) * i / (n || 1)), l = s.lt; if (l && l.x === t.x && l.y === t.y) continue; if (l && l.x !== t.x && l.y !== t.y) this.onTool(t.x, l.y, true); this.onTool(t.x, t.y, true); s.lt = t; }
      s.lp = [sx, sy];
    } else if (!s.paint || s.pinch) this.hold(s.g, sx, sy);
  });
  const up = e => {
    if (!Q.delete(e.pointerId)) return; if (Q.size < 2) pin = null; this.drag = null;
    if (Q.size === 1 && st) { const [q] = [...Q.values()]; st.x = q.x; st.y = q.y; st.g = this.screenToWorld(q.x, q.y); }
    if (!Q.size && pan) { pan = false; document.body.classList.remove('pan'); }
    if (!Q.size) { this.painting = false; this.hover = null; if (st) { const s = st; st = null; clearTimeout(s.hold); clearTimeout(s.pt); if (!s.moved && !s.grab && !s.rot && e.type === 'pointerup') this.tap(...rel(e)); } }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); this.tw = null; this.zoomAt(...rel(e), this.cam.z * Math.pow(1.0015, -e.deltaY)); }, { passive: false });
};
P.grabAt = function (s, sx, sy) { const p = this.place; if (!p) return; const g = this.ground(sx, sy), [x, y] = p.plot ? [p.x + .5, p.y + .5] : centre(p), w = iso(g.x, g.y), q = iso(x, y); if (Math.hypot(g.x - x, g.y - y) < 1.7 || p.plot && p.plot.some(([a, b]) => a + p.x - p.plot[0][0] === Math.floor(g.x) && b + p.y - p.plot[0][1] === Math.floor(g.y))) s.grab = { ox: w.x - q.x, oy: w.y - q.y }; };
P.pick = function (sx, sy, movable) { // kas po pirštu; lysvė laimi prieš ant jos atsidūrusį gyvūną ar daiktą (kaip 2D)
  if (!movable) for (const h of this.hits) if (sx >= h.r[0] && sx <= h.r[2] && sy >= h.r[1] && sy <= h.r[3]) return h.t === 'bub' ? { t: 'tile', x: h.x, y: h.y } : h;
  const g = this.ground(sx, sy), x = Math.floor(g.x), y = Math.floor(g.y), S = this.c.s.beds, b = S[x + ',' + y];
  if (b && (!b.plant || this.c.progress(b) >= 1)) return b.plant ? { t: 'bed', x, y } : { t: 'tile', x, y };
  const L = [...this.obj.values()]; if (!movable) L.push(...[...this.inst.values()], ...this.life.farm.map(a => a.o), ...['bruno', 'murze'].map(w => this.models[w]).filter(m => m && m.visible));
  for (const i of this.castAt(sx, sy).intersectObjects(L, true)) { let o = i.object; if (o.userData.beds) { const [a, c] = o.userData.beds[i.instanceId]; return { t: 'bed', x: a, y: c }; } while (o && !o.userData.hit) o = o.parent; if (o) return b && b.plant ? { t: 'bed', x, y } : o.userData.hit; }
  return { t: b && b.plant ? 'bed' : 'tile', x, y };
};

// ---------- Vaizdas iš core būsenos ----------
P.drop = function (k) { const o = this.obj.get(k); if (!o) return; this.scene.remove(o); if (!o.userData.glb) o.traverse(m => m.geometry && m.geometry.dispose()); this.obj.delete(k); };
P.async = function (path, id, part) { // tuščia grupė, kurioje modelis atsiranda įkeltas; geometrija bendra – drop() jos netrina
  const r = new T.Group(); r.userData = { glb: true }; glb(path).then(o => { r.add(part ? dress(o.clone(), part) : o.clone()); r.userData.top = null; this.dressSig = ''; this.shade = this.dirty = this.warm = true; }).catch(e => console.warn('3D modelis neįkeltas:', id, e.message || e)); return r;
};
P.partAt = function (kind, d) { const c = this.c, s = c.skinAt && d ? c.skinAt(c.area(d.x, d.y) || '') : '', v = SKIN[s]; return v ? skinLook(kind, s, v) : kind; }; // daiktas dažomas pagal salą, ant kurios stovi
P.decoModel = function (id, d) { // dydis – kaip 2D paveikslo (wu), kad mamos išdėliotos dekoracijos nesikeistų
  const r = this.async('decorations/' + id, id, this.partAt('dec', d)), a = A.reg[`decorations/${id}/world`] || {}, w = (this.c.DEC[id].wu || a.wu || 48) * Math.max(1, a.h / a.w || 1) / UNIT; glb('decorations/' + id).then(o => { const s = o.userData.sz || (o.userData.sz = new T.Box3().setFromObject(o).getSize(new T.Vector3())); r.children.forEach(m => m.scale.setScalar(w / Math.max(s.x, s.y, s.z))); }).catch(() => { }); return r;
};
const KIND = { main: ['bruno_namelis', 'murzes_namelis', 'siltnamis', 'sandelis', 'vandens_bokstas'], animals: ['vistide', 'karvide', 'avide', 'kiaulide', 'ozkide', 'anciu_namelis', 'zasu_namelis', 'triuside', 'avilys', 'darzine', 'arklide', 'alpaku_namelis'] };
P.buildModel = function (id, lv, d) { const r = this.async(lv ? `buildings/${KIND.main.includes(id) ? 'main' : KIND.animals.includes(id) ? 'animals' : 'production'}/${id}_lv${lv >= 10 ? 10 : lv >= 7 ? 7 : lv >= 4 ? 4 : 1}` : 'buildings/statybviete', id, this.partAt('bld', d)); r.userData.big = id === 'observatorija' || id === 'studija' || id === 'pastas' ? 1.7 : 1.3; return r; };
P.box = function (o) { const b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3()); s.top = b.max.y; return s; };
P.turn = d => (d.r != null ? d.r : d.flip ? 90 : 0) * Math.PI / 180;
P.put = function (o, d) { const [x, y] = centre(d); o.position.set(x, this.terr.height(x, y), y); o.rotation.y = this.turn(d); o.scale.setScalar((d.sc || 1) * (o.userData.big || 1)); };
P.sync = function () {
  const c = this.c, s = c.s, pu = this.place && this.place.uid, mv = this.moving(), seen = new Set(), ids = [...(c.at ? [] : ['home']), ...this.isles().map(I => I.id)]; const hold = LOW && this.painting && this.t < (this.tuT || 0); let ch = !hold && this.terr.update(ids); if (ch) this.tuT = this.t + .3; // vedant pirštu žemė perstatoma 3 kartus per sekundę, ne kas langelį
  const sk = d => { const s = c.skinAt ? c.skinAt(c.area(d.x, d.y) || '') : ''; return s && '@' + s; };
  const want = (k, sig, make, d, hit) => { seen.add(k); let o = this.obj.get(k); const ps = sig + '|' + [d.x, d.y, d.ox, d.oy, d.flip, d.r, d.sc]; if (o && o.userData.sig === ps && !ch) return; if (!o || o.userData.sg !== sig) { this.drop(k); o = make(); this.obj.set(k, o); this.scene.add(o); } Object.assign(o.userData, { sig: ps, sg: sig, hit }); this.put(o, d); this.shade = true; };
  for (const b of c.D.buildings) { const st = s.buildings[b.id]; if (s.zones[b.zone] && pu !== 'b:' + b.id && this.here(st.x, st.y)) want('b:' + b.id, 'lv' + (st.lv || 0) + sk(st), () => this.buildModel(b.id, st.lv || 0, st), st, { t: 'building', id: b.id }); }
  for (const d of s.decos) if (d.uid !== pu && this.here(d.x, d.y)) want(d.uid, d.id + sk(d), () => this.decoModel(d.id, d), d, { t: 'deco', uid: d.uid });
  if (this.finds) this.finds(want);
  for (const k of [...this.obj.keys()]) if (!seen.has(k)) { this.drop(k); this.shade = true; }
  // augalai: viena InstancedMesh kiekvienai rūšiai ir stadijai
  const by = {}, live = [], bl = this.bloom = this.bloom || new Bloom(this.scene); for (const k in s.beds) { const b = s.beds[k]; if (b.plant && !mv.has(k) && this.here(...k.split(','))) { const st = c.stage(b), g = b.plant + '|' + st, e = [...k.split(',').map(Number), b]; (by[g] = by[g] || []).push(e); live.push([e[0], e[1], b, st]); } }
  for (const [x, y, st] of bl.track(live).slice(0, 12)) this.burst(x, y, st === 3 ? 'particles/sparkle' : 'particles/leaf', 5); // paaugo – blizgučiai
  bl.fill(live.filter(e => e[3] > 1).map(([x, y, b, st]) => [x + .5, this.terr.height(x + .5, y + .5), y + .5, b.plant, c.P[b.plant].type, st === 3, c.P[b.plant].mg && c.P[b.plant].mg.c])); this.nat.extra = bl.spots; bl.m.uniforms.px.value = this.cv.height / (2 * TAN);
  const X = new T.Matrix4(), Qn = new T.Quaternion(), S1 = new T.Vector3(1, 1, 1), Y = new T.Vector3(0, 1, 0);
  for (const [k, m] of this.inst) if (!by[k]) { this.scene.remove(m); m.children.forEach(q => q.dispose()); this.inst.delete(k); this.shade = true; }
  for (const k in by) {
    const L = by[k], sig = L.map(b => [b[0], b[1], b[2].ox, b[2].oy]).join(); let m = this.inst.get(k); if (m && m.userData.sig === sig && !ch) continue; const [id, st] = k.split('|'), pt = this.plantG[k]; if (!pt) { this.plantG[k] = []; parts(`plants/${PDIR[c.P[id].type]}/${id}_s${+st + 1}`).then(r => { this.plantG[k] = r.map(([g, m]) => { const q = new T.BufferGeometry(); q.setIndex(g.index); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; const f = m.name === 'fruit' ? LOW ? lo(q, m, 30, true) : q : lo(q, m, 17, true); return [q, m, f]; }); /* f – lengva kopija vaizdui iš toli, vaisiai lieka tikri */ this.dirty = true; }).catch(e => { console.warn('augalas neįkeltas:', k, e.message || e); setTimeout(() => { delete this.plantG[k]; this.dirty = true; }, 20000); }); continue; } if (!pt.length) continue;
    if (m) { this.scene.remove(m); m.children.forEach(q => q.dispose()); } m = new T.Group(); m.userData = { sig }; for (const [g, mat, f] of pt) { const q = new T.InstancedMesh(g, twin(mat, g), L.length); q.castShadow = q.receiveShadow = true; q.userData = { beds: L, hi: g, lo: f }; m.add(q); }
    const gr = new T.InstancedBufferAttribute(new Float32Array(L.length * 3), 3); L.forEach(([x, y], i) => { const [t, z] = bl.born(x, y, this.anim ? this.t : 0); gr.setXYZ(i, t, st === '3' ? 1 : 0, z); });
    for (const q of m.children) { q.userData.hi.setAttribute('grow', gr); q.userData.lo.setAttribute('grow', gr); }
    L.forEach(([x, y, b], i) => { const w = c.tileKind(x, y) === 'water', u = x + .5 + (w && b.ox || 0), v = y + .5 + (w && b.oy || 0); X.compose(new T.Vector3(u, w ? -.12 + this.terr.up(u, v) : this.terr.height(u, v) - .01, v), Qn.setFromAxisAngle(Y, id === 'flower_sunflower' ? YAW + Math.sin(x * 2.1 + y * 1.3) * .35 : x * 2.1 + y * 1.3), S1); m.children.forEach(q => q.setMatrixAt(i, X)); }); m.children.forEach(q => q.computeBoundingSphere()); this.inst.set(k, m); this.scene.add(m); this.shade = true;
  }
  const BR = c.at ? [] : [...c.ISL.filter(I => s.zones[I.id]), ...c.LINKS.filter(L => c.linkOpen(L))]; for (const id in this.bridges) if (!BR.some(I => I.id === id)) { this.bridgeDrop(id); }
  for (const I of BR) if (!this.bridges[I.id]) { if (this.cableMake && this.cableMake(I)) continue; const { ta, tb } = this.deck(I), n = Math.hypot(ta[0] - tb[0], ta[1] - tb[1]), ry = Math.atan2(-(ta[1] - tb[1]), ta[0] - tb[0]), g = new T.Group(), b = this.bridgeModel(n, I.id, ry); b.userData.born = I.link && this.t > 8 ? this.t + 2 : -9; g.add(b); g.position.set(tb[0], .12 + this.terr.up(...tb), tb[1]); g.rotation.y = ry; this.scene.add(g); this.bridges[I.id] = b; }
  this.chim = []; for (const [k, o] of this.obj) { const d = k.startsWith('b:') && o.getObjectByName('dumai'); if (d) { o.updateMatrixWorld(true); this.chim.push(d.getWorldPosition(new T.Vector3())); } }
  const ns = ch + '|' + JSON.stringify([s.decos.map(d => [d.x, d.y]), c.D.buildings.map(b => [s.buildings[b.id].x, s.buildings[b.id].y]), ids]); if (ch || ns !== this.ns) { this.ns = ns; this.nat.update(ids).catch(e => { console.warn('gamta:', e.message || e); setTimeout(() => { this.ns = ''; }, 20000); }); }
};
const quad = new T.PlaneGeometry(.96, .96).rotateX(-Math.PI / 2), matOf = {}; const tint = c => matOf[c] || (matOf[c] = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .55, depthTest: false }));
// Tiltas – gyvūnas (tools/gyvunu_tiltai3d.py): kūnas ištempiamas per visą ilgį, galva ir uodega – šone, žiūrovo pusėje. grow(k) – kiek jau nutįsęs (0–1)
const BEAST = { sala_siltnamis: 'viksras', sala_ukis: 'taksas', sala_vaismedziai: 'driezas', sala_turgus: 'gyvate', sala_draugu: 'katinas', sala_zveju: 'banginis', sala_stiliu: 'krokodilas', sala_zvaigzdziu: 'drakonas', sala_rusne: 'banginis', sala_islandija: 'krokodilas', sala_santorinis: 'katinas', sala_kreta: 'gyvate', sala_balis: 'driezas', sala_okinava: 'viksras', sala_burano: 'taksas', sala_mijadzima: 'drakonas', t_kreta_trakai: 'taksas', t_mijadzima_balis: 'gyvate', t_stiliu_siltnamis: 'driezas', t_zvaigzdziu_ukis: 'katinas', t_vaismedziai_draugu: 'banginis', t_zveju_turgus: 'viksras' };
P.bridgeModel = function (n, id, ry) {
  const g = new T.Group(), N = Math.ceil(n / .46), side = Math.sin(ry) + Math.cos(ry) < 0 ? -1 : 1, who = BEAST[id] || 'drakonas', part = {}; g.userData.n = g.count = N; g.userData.part = part; g.userData.side = side; g.userData.ry = ry; g.userData.ph = n * 7 + id.length * 1.7;
  g.grow = k => { const { k: b, g: h, u } = part; if (b) { b.visible = k > .02; b.scale.x = Math.max(.01, n * k); } if (h) { h.visible = k > .02; h.position.x = n * k; } if (u) u.visible = k > 0; };
  for (const p of ['k', 'g', 'u']) glb('environment/gyvunai/' + who + '_' + p).then(o => { const m = part[p] = o.clone(); m.scale.z = side; g.add(m); if (p === 'g') part.h = m.getObjectByName('galva'); this.shade = true; }).catch(e => console.warn('tiltas:', who, e.message || e)); return g;
};
P.marks = function () { // langelio spalva po įrankiu ir statomas daiktas
  const c = this.c, pl = this.place, L = []; this.tiles.clear();
  if (this.tool && this.painting && this.hover) L.push([this.hover.x, this.hover.y, { ok: '#c8ff80', done: '#ffffff', no: '#f0604a' }[this.toolState(this.hover.x, this.hover.y)]]);
  if (pl) {
    if (pl.plot) {
      const [fx, fy] = pl.plot[0], own = this.moving(), T1 = pl.plot.map(([x, y]) => [x + pl.x - fx, y + pl.y - fy]); pl.why = c.canMovePlot(fx, fy, pl.x, pl.y); pl.ok = !pl.why;
      pl.join = pl.ok && T1.some(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => { const n = (x + i) + ',' + (y + j); return c.s.beds[n] && !own.has(n) && !c.constructor.SLOT_ZONES[c.s.beds[n].z]; })); for (const [x, y] of T1) L.push([x, y, pl.ok ? '#78dc5a' : '#f05a46']);
    } else { pl.ok = pl.kind === 'bed' ? c.canPlaceBed(pl.zone, pl.x, pl.y, pl.key) : c.canPlace(pl.x, pl.y, pl.uid); L.push([pl.x, pl.y, pl.ok ? '#78dc5a' : '#f05a46']); }
  }
  for (const [x, y, col] of L) { const m = new T.Mesh(quad, tint(col)); m.position.set(x + .5, this.terr.height(x + .5, y + .5) + .05, y + .5); m.renderOrder = 5; this.tiles.add(m); }
  const st = pl && pl.kind === 'building' && c.s.buildings[pl.id], gs = pl ? [pl.kind, pl.id, pl.uid, st && st.lv].join() : ''; if (gs !== this.gs) { this.gs = gs; this.ghost.clear(); if (pl && !pl.plot && pl.kind !== 'bed') this.ghost.add(st ? this.buildModel(pl.id, st.lv || 0) : this.decoModel(pl.id)); }
  if (this.ghost.children[0]) this.put(this.ghost.children[0], Object.assign({ sc: st && st.sc }, { x: pl.x, y: pl.y, ox: pl.ox, oy: pl.oy, flip: pl.flip, r: pl.r }));
};
P.petStep = function (dt) {
  alive.push.value[0].z = alive.push.value[1].z = 0; if (this.pets) for (const p of this.pets.list) {
    const o = this.models[p.who]; if (!o) continue; const u = o.userData, dx = p.x - (u.x == null ? p.x : u.x), dy = p.y - (u.y == null ? p.y : u.y); u.x = p.x; u.y = p.y;
    if (Math.hypot(dx, dy) > .002) { const a = Math.atan2(-dy, dx); u.ang += Math.atan2(Math.sin(a - u.ang), Math.cos(a - u.ang)) * Math.min(1, dt * 9); }
    o.visible = !p.hidden || this.pets.list.some(q => q.greet); const on = this.c.isBridge(Math.floor(p.x), Math.floor(p.y)); const lf = this.terr.up(p.x, p.y); o.position.set(p.x, on ? .16 + lf : Math.max(-.12 + lf, this.terr.height(p.x, p.y)), p.y); const cb = on && this.cableSeat && this.cableSeat(p); if (cb) o.position.set(cb[0], cb[1], cb[2]); o.rotation.y = u.ang;
    const e = this.ex && this.ex.p === p ? this.ex : null; if (e) { o.visible = true; o.position.y = e.h; u.sh.position.y = .02 + this.exFloor(e) - e.h; } if (!e && !p.ride && p.state === 'walk' && this.climb) o.position.y += this.climb(p.x, p.y); if (p.kc) { o.position.y += p.kh; u.sh.position.y = .02 - p.kh; if (p.ka != null) u.ang += Math.atan2(Math.sin(p.ka - u.ang), Math.cos(p.ka - u.ang)) * Math.min(1, dt * 9); } let n = e ? e.clip : p.kc || CLIP[p.state] || 'look'; const v = dt > 0 ? Math.hypot(dx, dy) / dt : 0, r = e ? e.ride && !e.ride.lift ? e.ride : null : p.ride && p.ride.d ? p.ride : null; if (cb && cb[3] && !e) n = 'sit'; if (e && e.ride && e.ride.lift) u.sh.position.y = .02;
    if (r) { const q = this.rideFun(r.d, r.t, p.who, [r.x, r.y]); if (q) { o.visible = true; o.position.set(q.x, q.h, q.y); u.sh.position.y = .02; n = q.clip; if (Math.hypot(...q.f) > .01) { const a = Math.atan2(-q.f[1], q.f[0]); u.ang += Math.atan2(Math.sin(a - u.ang), Math.cos(a - u.ang)) * Math.min(1, dt * 9); } } } else if (!e && p.state === 'jump' && this.anim) o.position.y += Math.abs(Math.sin(this.t * 5)) * .3;
    if (o.visible && this.anim) alive.push.value[p.who === 'bruno' ? 0 : 1].set(o.position.x, o.position.z, Math.max(0, 1 - Math.max(0, o.position.y - this.terr.height(o.position.x, o.position.z)) * 2)); // augalai prasiskiria
    if (!r && n === 'walk' && v > 1.15) n = 'run'; if (!u.act[n]) n = 'look';
    if (n !== u.clip) { const a = u.act[n]; a.reset().fadeIn(.22).play(); if (u.clip) u.act[u.clip].fadeOut(.22); u.clip = n; } if (this.anim) u.mx.update(dt * (r ? 1 : n === 'walk' ? Math.max(.7, Math.min(3, v / .34)) : n === 'run' ? Math.max(.8, Math.min(2, v / 1.9)) : 1)); // žingsniai pagal tikrą greitį
  }
};
P.farmStep = function (dt) { if (this.solidStep) this.solidStep(); // ūkio gyvūnai: vaikšto po žolę prie savo namelio, lesa, ilsisi; kiekis – core.herdN; bakstelėjimas – farmTap iš src/world.js
  const c = this.c, s = c.s, F = this.life.farm; if (!((this.fT = (this.fT || 0) - dt) > 0)) {
    this.fT = 2; const want = {}; for (const b of c.D.buildings) { const lv = c.lv(b.id); if (b.herd && lv && s.zones[b.zone] && !c.at) for (let i = 0, n = c.herdN(b.id, lv); i < n; i++) want[b.id + i] = [b, i % 3 === 1 && { hen: 'rooster', rabbit: 'rabbit2', horse: 'horse2', alpaca: 'alpaca2' }[b.herd.kd] || b.herd.kd]; }
    for (const a of F) if (!want[a.key]) this.scene.remove(a.o); this.life.farm = F.filter(a => want[a.key]); const have = new Set(this.life.farm.map(a => a.key));
    for (const key in want) if (!have.has(key)) { const [b, f] = want[key], kd = b.herd.kd, m = this.async(`animals/${HERD[kd]}/${f}`, f), o = new T.Group(); o.add(m); o.userData.hit = { t: 'farm', key }; this.scene.add(o); const st = s.buildings[b.id], pond = b.herd.swim ? this.terr.xl.filter(e => e[2] === b.zone && this.terr.wet(e[0], e[1])) : [], q0 = pond[(i0 => i0 % pond.length)(+key.match(/\d+$/)[0] * 5 + 6)]; this.life.farm.push({ key, f, id: b.id, kd, h: b.herd, o, m, sw: q0 && pond, u: q0 ? q0[0] + .5 : st.x + .5, v: q0 ? q0[1] + .5 : st.y + 1.6, home: st, left: Math.random() * 2, ang: Math.random() * 6, ph: Math.random() * 6, st: 1, joy: 0 }); }
  }
  for (const a of this.life.farm) {
    const free = (x, y) => { const i = Math.floor(x), j = Math.floor(y); if (a.sw) return this.terr.wet(i, j) && this.terr.wet(Math.floor(x + .3), Math.floor(y + .3)) && this.terr.wet(Math.floor(x - .3), Math.floor(y - .3)); return c.zoneAt(i, j) && (c.tileKind(i, j) === 'grass' || c.tileKind(i, j) === 'path') && !c.occupied(i, j); };
    if (a.st && !a.sw && c.solid && c.solid(Math.floor(a.u), Math.floor(a.v)) && this.pets) { const f = this.pets.freeNear(Math.floor(a.u), Math.floor(a.v)); if (f) { a.u = f[0] + .5; a.v = f[1] + .5; } } // ką tik pastatytas ar perkeltas daiktas – gyvūnas šalia, ne viduje
    if (a.st) { if (this.anim && (a.left -= dt) < 0) for (let i = 0; i < 6; i++) { const q = Math.random() * 6.28, r = .9 + Math.random() * 2.2, w = a.sw && a.sw[Math.floor(Math.random() * a.sw.length)], x = w ? w[0] + Math.random() : a.home.x + .5 + Math.cos(q) * r, y = w ? w[1] + Math.random() : a.home.y + .5 + Math.sin(q) * r; if (free(x, y) && (a.sw || c.clearWay(a.u, a.v, x, y) && !this.hitsThing(a.u, a.v, x, y)) && !this.life.farm.some(b => b !== a && Math.hypot((b.tu || b.u) - x, (b.tv || b.v) - y) < .6)) { a.tu = x; a.tv = y; a.st = 0; break; } a.left = 1; } }
    else { const dx = a.tu - a.u, dy = a.tv - a.v, d = Math.hypot(dx, dy), v = a.h.sp / UNIT * dt; if (d < v + .01) { a.st = 1; a.eat = Math.random() < .7; a.left = 2 + Math.random() * 5; } else { a.u += dx / d * v; a.v += dy / d * v; const g = Math.atan2(dx, dy) - a.ang; a.ang += Math.atan2(Math.sin(g), Math.cos(g)) * Math.min(1, dt * 5); } }
    const p = iso(a.u, a.v), t = this.t + a.ph, w = !a.st, jy = this.t < a.joy ? Math.sin((a.joy - this.t) / .6 * Math.PI) * .22 : 0; a.x = p.x; a.y = p.y; a.o.position.set(a.u, (a.sw ? -.2 + this.terr.up(a.u, a.v) + Math.sin(t * 2) * .012 : this.terr.height(a.u, a.v)) + jy, a.v); if (a.sw && w && this.ring && Math.random() < dt * .8) this.ring(a.u, a.v, .4); a.o.rotation.y = a.ang; const small = a.h.w < 26, f = small ? 13 : 8;
    a.m.position.y = w && !a.sw ? Math.abs(Math.sin(t * f * .5)) * (a.h.hop ? .12 : .018) : 0; a.m.rotation.z = w ? Math.sin(t * f * .5) * (small ? .07 : .03) : 0; if (!a.g && !a.g0 && a.m.children.length) { a.g = this.gait(a.m, a.f); a.g0 = 1; } if (a.g) { a.g.x = t * f; a.g.y += ((w && !a.sw ? 1 : 0) - a.g.y) * Math.min(1, dt * 7); const e = !w && a.eat && this.anim ? (small ? .55 + .45 * Math.sin(t * 6) : .88 + .12 * Math.sin(t * 3)) : 0; a.g.z += (e - a.g.z) * Math.min(1, dt * (small ? 9 : 3)); }
    a.m.rotation.x = !a.g && !w && a.eat && this.anim ? (small ? Math.max(0, Math.sin(t * 5)) * .3 : .09 + Math.sin(t * 2) * .02) : 0;
  }
};
P.render = function (dt) {
  const c0 = this.c; c0.memo = {}; try { this.frame(dt); } finally { c0.memo = null; } // memo – per kadrą nesikeičiantys skaičiavimai (stebuklai.js mgOn)
};
P.bootWait = function () { // už „Kraunamas sodas“ uždangos: pirmas kadras piešiamas tik paruošus visas programas – kitaip naršyklė lauktų jų po vieną ir stingtų
  const t = performance.now(); if (!this.boot) { this.boot = t; A.pending++; } if (t - this.boot < 9000 && document.getElementById('boot') && (A.pending > 1 || !this.nat.g.children.length || this.warm || !this.gl.info.programs.every(p => p.isReady()))) return true;
  this.boot = 0; A.pending--; return false;
};
P.frame = function (dt) {
  this.t += dt; this.terr.time.value = time.value = this.anim ? this.t : 0; if (this.anim) { this.nat.step(this.t); this.nat.life(this.t, this.chim || [], !this.c.weather().rain); } this.skyStep(dt); this.ov.style.transform = this.cv.style.transform; const cam = this.cam;
  if (this.drag && this.place) { const d = this.drag, r = this.cv.getBoundingClientRect(), v = 420 * dt, ex = d.x < r.left + 44 ? -1 : d.x > r.right - 44 ? 1 : 0, ey = d.y < r.top + 150 ? -1 : d.y > r.bottom - 230 ? 1 : 0; if (ex || ey) { const a = this.plane(this.W / 2 + ex * v, this.H / 2 + ey * v, this.lh || 0); cam.x = a.x; cam.y = a.y; this.clamp(); this.dragPlace(); } }
  if (this.rv) this.revealTick(dt); if (this.fin) this.finaleTick(dt);
  if (this.tw) { const w = this.tw, q = Math.min(1, (w.t += dt) / w.d), e = q * q * (3 - 2 * q); cam.x = w.a.x + (w.b.x - w.a.x) * e; cam.y = w.a.y + (w.b.y - w.a.y) * e; cam.z = w.a.z * Math.pow(w.b.z / w.a.z, e); if (w.h == null) { w.h = this.lh || 0; w.g = this.terr.up(...Object.values(this.toTile(w.b.x, w.b.y))); } this.lh = w.h + (w.g - w.h) * e; this.clamp(); if (q >= 1) this.tw = null; }
  if (this.tv) { const v = this.tv, q = Math.min(1, v.t += dt * 2.4), e = q * q * (3 - 2 * q); cam.yaw = v.a + (v.b - v.a) * e; cam.pitch = v.p + (v.q - v.p) * e; this.clamp(); if (q >= 1) this.tv = null; }
  if (this.dirty || (this.syT = (this.syT || 0) + dt) > .25) { this.dirty = false; this.syT = 0; this.sync(); }
  this.level(dt); if (this.ex) this.exStep(dt); this.flyStep(dt); if (this.cableStep) this.cableStep(dt); if (this.kino) this.kinoStep(dt); this.cloudStep(dt); const cz = this.kino ? 1 : this.ex && this.fly ? this.ex.old.z : cam.z; this.marks(); this.petStep(dt); this.farmStep(dt); if (this.anim) this.lifeStep(dt); this.guestStep(dt); this.aim(); this.nat.cull(this.cm.position, cz); { const f = !this.ex && !this.kino && cam.z < (LOW ? .62 : .45) ? 'lo' : 'hi'; if (!(this.farL && this.farL.on)) for (const m of this.inst.values()) for (const q of m.children) if (q.geometry !== q.userData[f]) q.geometry = q.userData[f]; }
  for (const id in this.bridges) { const b = this.bridges[id]; b.count = this.rv && this.rv.I.id === id ? Math.round(b.userData.n * Math.max(0, Math.min(1, (this.rv.t - 1.6) / 2.4))) : b.userData.born > 0 ? Math.round(b.userData.n * Math.max(0, Math.min(1, (this.t - b.userData.born) / 3))) : b.userData.n; if (b.grow) { b.grow(b.count / b.userData.n); const U = b.userData, { h, u } = U.part, q = this.t * .9 + U.ph, o = b.parent.position; if (h) { let a = Math.atan2(this.cm.position.x - o.x, this.cm.position.z - o.z) - U.ry; a = Math.atan2(Math.sin(a), Math.cos(a) * U.side); a = Math.max(-1, Math.min(1, a)); h.rotation.set(this.anim ? Math.sin(q * .7) * .05 : 0, a + (this.anim ? Math.sin(q * .6) * .16 : 0), this.anim ? Math.sin(q * .43) * .07 : 0, 'YXZ'); } /* galva žiūri į žiūrovą */ if (this.anim && u) u.rotation.y = Math.sin(q * 1.3) * .06; } }
  const mill = this.obj.get('b:malunas'), sp = mill && mill.getObjectByName('sparnai'); if (sp && this.anim) sp.rotation.z -= dt * .8;
  const t = this.kino && this.kino.focus || this.toTile(cam.x, cam.y), R = Math.pow(1.3, Math.round(Math.log(Math.min(46, Math.max(9, 14 / cz))) / Math.log(1.3))), s = this.sun, lh = this.ex ? this.ex.h : t.h != null ? t.h : this.lh || 0; // šešėlis – tik matomai vietai, perskaičiuojamas pasikeitus
  if (this.shade && !(LOW && this.t - this.shT < .12) /* telefone judančio daikto šešėlis – 8 kartus per sekundę */ || !this.sh || Math.hypot(t.x - this.sh[0], t.y - this.sh[1]) > R * .25 || R !== this.sh[2] || Math.abs(lh - this.sh[3]) > R * .2) { this.sh = [t.x, t.y, R, lh]; this.shT = this.t; const px = 2.6 * R / s.shadow.mapSize.x, rl = t.x * SR.x + t.y * SR.z, ul = t.x * SU.x + lh * SU.y + t.y * SU.z, c = s.target.position.set(t.x, lh, t.y).addScaledVector(SR, Math.round(rl / px) * px - rl).addScaledVector(SU, Math.round(ul / px) * px - ul); s.position.copy(c).addScaledVector(SUN, 45); s.shadow.normalBias = px * 1.6; /* centras – ant šešėlio taškų tinklelio, kad kraštai nemirgėtų stumiant vaizdą */ s.target.updateMatrixWorld(); Object.assign(s.shadow.camera, { left: -R * 1.3, right: R * 1.3, top: R * 1.3, bottom: -R * 1.3, near: 1, far: 110 }); s.shadow.camera.updateProjectionMatrix(); this.gl.shadowMap.needsUpdate = true; this.shade = false; }
  if (this.warm && !(this.warmT > this.t)) { this.warm = false; this.warmT = this.t + .5; this.scene.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && !WARM.has(o.material)) { WARM.add(o.material); this.gl.compile(o, this.cm, this.scene); } }); } // naujų daiktų programos ruošiamos iš anksto, ne tada, kai daiktas pirmą kartą pasirodo ekrane
  this.farStep(); if (this.boot !== 0 && this.bootWait()) return; this.gl.render(this.scene, this.cm); if (this.gloss) this.gloss(); const d3 = this.dpr; this.dpr = this.od; this.labels(dt); this.dpr = d3;
};
// Visas sodas iš toli: pastatas ekrane vos kelių taškų, todėl telefone daiktai, tiltai, gyvūnai ir augalai keičiami labai lengvomis kopijomis. Kopijos daromos iš anksto, po truputį.
P.farStep = function () {
  if (!LOW) return; const F = this.farL || (this.farL = { on: false, t: 0, n: 0, q: [] }), on = !this.ex && !this.kino && !this.fly && this.cam.z < (F.on ? .3 : .27), each = f => { const go = (o, n) => o.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && m.geometry.index) f(m, n); }); for (const o of this.obj.values()) go(o, 22); for (const id in this.bridges) if (this.bridges[id].grow) go(this.bridges[id], 36); /* keltuvų virvės plonos – kopijoje dingtų */ for (const a of this.life.farm) go(a.o, 9); for (const o of this.inst.values()) go(o, 12); };
  if (F.on !== on || this.t > F.t) { F.t = this.t + .5; F.on = on; F.q.length = 0; each((m, n) => { const u = m.userData, g = u.near || (u.near = u.hi || m.geometry), k = tiny.get(g); if (!k) F.q.push([g, m.material, n]); if (!on) { if (!u.hi && m.geometry !== g) m.geometry = g; return; } if (k && m.geometry !== k) { if (g.attributes.grow) k.setAttribute('grow', g.attributes.grow); m.geometry = k; } }); }
  const t0 = performance.now(); while (F.q.length && performance.now() - t0 < 2) { const [g, m, n] = F.q.pop(); if (!tiny.has(g)) tiny.set(g, lo(g, m, n, true, tiny)); }
};
const tiny = new WeakMap(), WARM = new WeakSet();
// Lysvės ženklelis: derliaus paveikslas matomas nuo pasėjimo – mama žino, kas auga ir kiek nuims. Iš toli – tik paveikslas, arčiau – laikas, iš arti – ir pavadinimas.
P.growth = function (id) { return growth(this.gl, this.c.P[id]); };
const BADGE = new Map(), BQ = 5;
P.bedBubble = function (g, b, x, y) {
  if (this.photo || this.vis) return null; const c = this.c, p = c.P[b.plant], pr = c.progress(b), z = this.cam.z, ok = pr >= 1, dry = !ok && b.water < p.water, lv = this.ex || z > 1 ? 2 : z > .65 ? 1 : 0, im = A.img(`plants/${p.id}/icon`), fq = Math.round(pr * 20) / 20;
  const name = lv > 1 ? `${p.name} ×${p.harvestYield}` : '', sub = !lv ? '' : ok ? (lv > 1 ? 'Galima nuimti ✔' : `×${p.harvestYield} ✔`) : (dry ? '💧 ' : '⏱ ') + fmtT(c.remaining(b)), key = [p.id, name, sub, ok, dry, fq, !!im].join('|'); let e = BADGE.get(key);
  if (!e) {
    const cv = document.createElement('canvas'), q = cv.getContext('2d'), F = n => `800 ${n}px Baloo, "Segoe UI Emoji", sans-serif`, wd = (t, n) => { q.font = F(n); return t ? q.measureText(t).width : 0; }, I = lv ? 19 : 17, tw = Math.max(wd(name, 7.5), wd(sub, 8)), w = lv ? I + 8 + tw + 3 : I + 5, h = lv > 1 ? 25 : lv ? 22 : I + 5, P0 = 4;
    cv.width = Math.ceil((w + 2 * P0) * BQ); cv.height = Math.ceil((h + 4 + 2 * P0) * BQ); q.scale(BQ, BQ); q.translate(P0, P0); q.fillStyle = ok ? '#f0ffdf' : '#fffaf0'; q.shadowColor = 'rgba(0,0,0,.35)'; q.shadowBlur = 3 * BQ; q.shadowOffsetY = BQ; A.rr(q, 0, 0, w, h, lv ? 8 : h / 2); q.fill(); q.shadowColor = 'transparent';
    q.beginPath(); q.moveTo(w / 2 - 3, h - .2); q.lineTo(w / 2, h + 3.5); q.lineTo(w / 2 + 3, h - .2); q.fill(); q.strokeStyle = ok ? '#4fae2c' : dry ? '#3f9ee0' : '#c9a56a'; q.lineWidth = ok ? 1.6 : 1.1; A.rr(q, 0, 0, w, h, lv ? 8 : h / 2); q.stroke();
    if (im) { const iw = im.width || 1, ih = im.height || 1, s = Math.min(I / iw, I / ih); q.drawImage(im, 2.5 + (I - iw * s) / 2, (h - (lv && !ok ? 3 : 0) - ih * s) / 2, iw * s, ih * s); } else { q.font = F(13); q.textAlign = 'center'; q.fillStyle = '#000'; q.fillText(p.emoji, 2.5 + I / 2, h / 2 + 4.5); }
    q.textAlign = 'left'; q.fillStyle = '#5a3517'; if (name) { q.font = F(7.5); q.fillText(name, I + 6, 9); } if (sub) { q.font = F(8); q.fillStyle = ok ? '#3a8a1c' : '#5a3517'; q.fillText(sub, I + 6, lv > 1 ? 18 : ok ? 14 : 12); }
    if (lv && !ok) { q.fillStyle = '#e6dcc8'; A.rr(q, 5, h - 4.6, w - 10, 2.6, 1.3); q.fill(); q.fillStyle = '#6cc43a'; A.rr(q, 5, h - 4.6, Math.max(2.6, (w - 10) * fq), 2.6, 1.3); q.fill(); }
    e = { cv, w, h, P0 }; BADGE.set(key, e); if (BADGE.size > 140) BADGE.delete(BADGE.keys().next().value);
  }
  const x0 = x - e.w / 2, y0 = y - e.h - 4; g.drawImage(e.cv, x0 - e.P0, y0 - e.P0, e.cv.width / BQ, e.cv.height / BQ); return [x0, y0, x0 + e.w, y0 + e.h + 4];
};
const fmtT = s => { s = Math.ceil(s); return s < 60 ? s + ' s' : s < 3600 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : Math.floor(s / 3600) + ' val. ' + Math.floor(s % 3600 / 60) + ' min.'; };
P.labels = function (dt) { // užrašai, lentelės ir dalelės – 2D drobėje virš 3D
  const g = this.ctx, c = this.c, s = c.s, z = this.cam.z, H = []; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.ov.width, this.ov.height); const kn = this.kino && !this.kino.out;
  const k = Math.max(1.05, Math.min(2.2, z * 1.3)), at = (x, h, y, fn) => { if (this.ex && Math.hypot(x - this.ex.p.x, y - this.ex.p.y) > 5) return; const p = this.project(x, this.terr.height(x, y) + h, y); if (!p.on || p.x < -80 || p.y < -20 || p.x > this.W + 80 || p.y > this.H + 80) return; g.setTransform(this.dpr * k, 0, 0, this.dpr * k, p.x * this.dpr, p.y * this.dpr); const r = fn(p); return r && [p.x + r[0] * k, p.y + r[1] * k, p.x + r[2] * k, p.y + r[3] * k]; };
  const add = (r, h) => { if (r) H.unshift(Object.assign(h, { r })); };
  if (!kn) {
    const tag = b => b.plant ? b.plant + (c.progress(b) >= 1 ? 1 : b.water < c.P[b.plant].water ? 2 : 3) : 'x', seen = new Set(); // vienodų lysvių plotui – vienas užrašas
    for (const key in s.settings.noicons ? {} : s.beds) { const [x, y] = key.split(',').map(Number), b = s.beds[key], t = tag(b); if (seen.has(key) || !b.plant && z < .65 || !this.here(x, y)) continue; const L = [[x, y]]; seen.add(key); for (const [a, e] of L) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = (a + i) + ',' + (e + j), o = s.beds[q]; if (o && !seen.has(q) && tag(o) === t) { seen.add(q); L.push([a + i, e + j]); } }
      const mx = L.reduce((a, e) => a + e[0], 0) / L.length, my = L.reduce((a, e) => a + e[1], 0) / L.length, [bx, by] = L.reduce((a, e) => Math.hypot(e[0] - mx, e[1] - my) < Math.hypot(a[0] - mx, a[1] - my) ? e : a); /* ploto vidurys – gretimų augalų ženkleliai nedengia vienas kito */ add(at(bx + .5, b.plant ? [.2, .5, .8, 1][c.stage(b)] * (c.P[b.plant].type === 'tree' ? 2.2 : 1) : .1, by + .5, () => b.plant ? this.bedBubble(g, b, 0, 0) : this.vis ? null : this.bubble(g, 0, 0, '+ Sodinti', 'go')), { t: 'bub', x: bx, y: by }); }
    if (z > .65) for (const b of c.D.buildings) { const st = s.buildings[b.id], n = !this.vis && s.zones[b.zone] && this.buildingNote(b.id), o = this.obj.get('b:' + b.id); if (n && o) { const [x, y] = centre(st); if (o.userData.top == null || o.userData.ts !== o.userData.sig) { o.userData.ts = o.userData.sig; o.userData.top = new T.Box3().setFromObject(o).max.y; } add(at(x, o.userData.top - this.terr.height(x, y) + .1, y, () => this.bubble(g, 0, 0, n.txt, n.cls)), { t: 'building', id: b.id }); } }
  }
  for (const q of s.treasures.spots) if (!kn && !c.at && s.zones[c.zoneAt(q.x, q.y)]) add(at(q.x + .5, .1, q.y + .5, () => this.drawSparkle(g, 0, 0, this.anim ? this.t * 1000 : 0)), { t: 'treasure', x: q.x, y: q.y, q: q.q });
  const ph = this.photo || kn || this.vis; this.signs = [];
  if (!ph && !this.ex && !this.rv && !this.fin && !c.at) for (const Z of [...c.D.zones.zones.filter(q => !s.zones[q.id]), ...c.ISL.filter(I => !s.zones[I.id])]) { const m = this.zoneCenter(Z.id), p = this.project(m.x, 2.4 + this.terr.up(m.x, m.y), m.y); if (!p.on) continue; const wh = this.cam, w0 = this.screenToWorld; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.cam = { z: 1 }; this.screenToWorld = (x, y) => ({ x, y }); const r = this.lockSign(g, Z, p.x, p.y); this.cam = wh; this.screenToWorld = w0; add(r, { t: Z.island ? 'island' : 'zone', id: Z.id }); } // lentelė piešiama ekrano taškais
  this.fx = this.fx.filter(f => (f.t += dt) < f.life);
  for (const f of this.fx) { // dalelės: o – langelis, x/y – poslinkis nuo jo
    const q = f.t / f.life, w = f.o || this.toTile(f.x, f.y), p = this.project(w[0] == null ? w.x : w[0], this.terr.height(w[0] == null ? w.x : w[0], w[0] == null ? w.y : w[1]), w[0] == null ? w.y : w[1]), X = f.o ? f.x : 0, Yy = f.o ? f.y : 0, d = this.dpr; g.setTransform(d * z, 0, 0, d * z, p.x * d, p.y * d); g.globalAlpha = 1 - q * q;
    if (f.txt) { g.scale(k / z, k / z); g.font = `800 ${f.size * 1.3}px Baloo, "Segoe UI Emoji", sans-serif`; g.textAlign = 'center'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = '#5a3517'; g.fillStyle = '#fff'; g.strokeText(f.txt, X, Yy - 22 * q); g.fillText(f.txt, X, Yy - 22 * q); }
    else if (f.img && A.img(f.img)) { g.translate(X + f.vx * f.t, Yy + f.vy * f.t + 40 * f.t * f.t); g.rotate(f.t * f.spin); g.drawImage(A.img(f.img), -f.size / 2, -f.size / 2, f.size, f.size); }
    else if (f.col) { g.translate(X + f.vx * f.t, Yy + f.vy * f.t + 120 * f.t * f.t); g.rotate(f.t * f.spin); g.fillStyle = f.col; g.beginPath(); g.ellipse(0, 0, f.r, f.r * f.k, 0, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1; if (this.anim) this.rainDraw(g); const dg = this.anim && this.dangerHit3(); if (dg) H.unshift({ t: 'danger', r: dg }); this.hits = H;
};
P.tap = function (sx, sy) { const g = this.ground(sx, sy); alive.push.value[2].set(g.x, g.y, this.t); Base.prototype.tap.call(this, sx, sy); }; // palietus augalai suvirpa
for (const n of ['floatText', 'burst', 'dust']) P[n] = function (x, y, ...a) { const i = this.fx.length, p = iso(x + .5, y + .5); Base.prototype[n].call(this, x, y, ...a); for (const f of this.fx.slice(i)) { f.o = [x + .5, y + .5]; f.x -= p.x; f.y -= p.y; } };

{ // „Daugiau“ apačioje – laisvų modelių autoriai (CC-BY to reikalauja)
  const U = window.SodasUI.prototype, v0 = U.v_nustatymai; let L = null; const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  U.v_nustatymai = function () { const v = v0.call(this); if (!L) { L = []; fetch('assets3d/manifests/LICENSES.json').then(r => r.json()).then(d => { L = (d.assets || d).filter(e => e.license === 'CC-BY'); this.render(); }).catch(() => { L = null; }); } if (L && L.length) v.html += `<details class="note"><summary>3D modelių autoriai</summary>${L.map(e => `<a href="${esc(e.source)}" target="_blank" rel="noopener">${esc(e.name)}</a> – ${esc(e.author)}`).join('<br>')}<br>Licencija <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC-BY 3.0</a>, modeliai pritaikyti sodui. Tekstūros – Poly Haven (CC0).</details>`; return v; };
}
const pre = A.preload; A.preload = ids => pre.call(A, ids.filter(id => !/^(world|characters)\//.test(id) || /sky/.test(id))); // 2D reljefo ir gyvūnų paveikslų (~5 MB) 3D nepiešia
window.SodasWorld = World3D; await import('./dangus3d.js'); await import('./life3d.js'); await import('./isvaizdos3d.js'); await import('./walk3d.js'); await import('./debesys3d.js'); await import('./keltuvas3d.js'); await import('./sveciai3d.js'); await import('./radiniai3d.js'); await import('./kino3d.js'); await import('./stiliai3d.js'); await import('./kaimynai3d.js'); await import('./magija3d.js'); await import('./sviesos3d.js'); await import('./naujoves3d.js'); await import('./sviesos_gyvos3d.js'); await import('./sviesele3d.js'); await import('./skrydziai3d.js'); await import('./zole3d.js'); await import('./spindesys3d.js'); await import('./banginis3d.js');
const sc = document.createElement('script'); sc.src = 'src/main.js'; document.body.appendChild(sc);
