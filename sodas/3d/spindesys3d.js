// Paskutinis vaizdo žingsnis: ryškumas (tekstūros kraštai), sodresnės spalvos ir švelnus švytėjimas aplink šviesius spalvotus daiktus. Ir nuotrauka 4K / 8K raiška – sudedama iš kelių gabalų.
import * as T from 'three';
const P = window.SodasWorld.prototype, LOW = matchMedia('(pointer:coarse)').matches;
const VS = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', mat = (u, f) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 v; uniform vec2 px; uniform sampler2D s;\n' + f, depthTest: false, depthWrite: false, toneMapped: false });
P.glossInit = function () {
  const o = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false }, g = this.glz = { a: new T.WebGLRenderTarget(4, 4, o), b: new T.WebGLRenderTarget(4, 4, o), q: new T.Mesh(new T.PlaneGeometry(2, 2)), sc: new T.Scene(), up: 0 }; g.q.frustumCulled = false; g.sc.add(g.q);
  const U = e => Object.assign({ s: { value: null }, px: { value: new T.Vector2() } }, e);
  g.pick = mat(U(), 'vec3 k(vec2 o) { vec3 c = texture2D(s, v + o * px).rgb; float a = max(c.r, max(c.g, c.b)), i = min(c.r, min(c.g, c.b)); return c * smoothstep(.72, 1., a) * mix(.16, 1., smoothstep(.12, .6, a - i)); } void main() { gl_FragColor = vec4((k(vec2(-2., -2.)) + k(vec2(2., -2.)) + k(vec2(-2., 2.)) + k(vec2(2., 2.))) * .25, 1.); }'); // balti debesys beveik nešvyti – kitaip vaizdas apsitrauktų migla
  g.blur = mat(U({ d: { value: new T.Vector2() } }), 'uniform vec2 d; void main() { vec2 e = d * px; gl_FragColor = vec4(texture2D(s, v).rgb * .227 + (texture2D(s, v + e * 1.385).rgb + texture2D(s, v - e * 1.385).rgb) * .316 + (texture2D(s, v + e * 3.231).rgb + texture2D(s, v - e * 3.231).rgb) * .0705, 1.); }');
  g.end = mat(U({ b: { value: null }, k: { value: .5 }, sh: { value: LOW ? .55 : .35 } }), `uniform sampler2D b; uniform float k, sh; void main() { vec3 c = texture2D(s, v).rgb, n = texture2D(s, v + vec2(0., px.y)).rgb, e = texture2D(s, v + vec2(px.x, 0.)).rgb, w = texture2D(s, v - vec2(px.x, 0.)).rgb, z = texture2D(s, v - vec2(0., px.y)).rgb;
 vec3 lo = min(c, min(min(n, z), min(e, w))), hi = max(c, max(max(n, z), max(e, w))); c = clamp(c + (c - (n + e + w + z) * .25) * sh, lo, hi);
 float l = dot(c, vec3(.3, .59, .11)), q = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)); c = clamp(mix(vec3(l), c, 1. + .22 * (1. - q)), 0., 1.); gl_FragColor = vec4(1. - (1. - c) * (1. - min(texture2D(b, v).rgb * k, 1.)), 1.); }`);
};
P.gloss = function (k = 1) { // kviečia P.frame iškart po piešimo; kai telefonas nespėja (dq sumažintas) – praleidžiama
  if ((this.dq || 1) < .85 && !this.shooting || this.c.s.settings.fps30) return; const gl = this.gl, g = this.glz || (this.glossInit(), this.glz), w = this.cv.width, h = this.cv.height;
  if (g.w !== w || g.h !== h) { g.w = w; g.h = h; if (g.t) g.t.dispose(); g.t = new T.FramebufferTexture(w, h); g.t.minFilter = g.t.magFilter = T.LinearFilter; g.t.generateMipmaps = false; for (const r of [g.a, g.b]) r.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); }
  gl.copyFramebufferToTexture(g.t); const ar = gl.info.autoReset, sm = gl.shadowMap.needsUpdate; gl.info.autoReset = false; gl.shadowMap.needsUpdate = false;
  const go = (m, s, rt, x, y) => { g.q.material = m; m.uniforms.s.value = s; m.uniforms.px.value.set(1 / x, 1 / y); gl.setRenderTarget(rt); gl.render(g.sc, this.cm); }, W = g.a.width, H = g.a.height;
  go(g.pick, g.t, g.a, w, h); for (const r of LOW ? [1.3] : [1, 2.2]) { const u = g.blur.uniforms.d.value; u.set(r, 0); go(g.blur, g.a.texture, g.b, W, H); u.set(0, r); go(g.blur, g.b.texture, g.a, W, H); }
  const u = g.end.uniforms; u.b.value = g.a.texture; u.k.value = (.5 + .35 * g.up) * k; go(g.end, g.t, null, w, h); gl.info.autoReset = ar; gl.shadowMap.needsUpdate = sm;
};
// Nuotrauka: telefone ilgesnė kraštinė 3840 (4K), kompiuteryje 7680 (8K)
P.shot = function (long = LOW ? 3840 : 7680) {
  const c = this.cm, S = this.sky3.u, buf = { x: this.cv.width, y: this.cv.height }, k = long / Math.max(this.W, this.H), W = Math.round(this.W * k), H = Math.round(this.H * k), M = 48, tw = buf.x - 2 * M, th = buf.y - 2 * M, cv = document.createElement('canvas'), g = (cv.width = W, cv.height = H, cv.getContext('2d')), o = {}; if (!g || tw < 64 || th < 64) throw new Error('nuotrauka');
  this.photo = true; this.shooting = true; this.render(0); for (const n of ['c0', 'cx', 'cy']) o[n] = S[n].value.clone();
  try {
    for (let y = 0; y < H; y += th) for (let x = 0; x < W; x += tw) { // kiekvienas gabalas – su kraštu M, kad nesimatytų siūlių
      const X = x - M, Y = y - M; c.setViewOffset(W, H, X, Y, buf.x, buf.y); const ax = (2 * X + buf.x) / W - 1, ay = 1 - (2 * Y + buf.y) / H; S.c0.value.copy(o.c0).addScaledVector(o.cx, ax).addScaledVector(o.cy, ay); S.cx.value.copy(o.cx).multiplyScalar(buf.x / W); S.cy.value.copy(o.cy).multiplyScalar(buf.y / H);
      this.gl.render(this.scene, c); this.gloss(); g.drawImage(this.cv, M, M, tw, th, x, y, tw, th);
    }
  } finally { c.clearViewOffset(); for (const n in o) S[n].value.copy(o[n]); this.photo = this.shooting = false; this.dirty = true; }
  return cv;
};
