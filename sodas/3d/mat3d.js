// Bendros medžiagos ir GLB įkėlimas. Modelių (tools/kit3d.py) medžiagos pakeičiamos pagal vardą: flat, leaf, glass, glow, water – todėl visas sodas naudoja tas pačias kelias programas ir tekstūras.
import * as T from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const LOW = matchMedia('(pointer:coarse)').matches, S = LOW ? 256 : 512, N = 27, px = () => new T.DataArrayTexture(new Uint8Array(N * 4).fill(128), 1, 1, N);
export const time = { value: 0 }, wave = { value: new T.Vector4(0, 0, 0, 0) }; // wave – burtų banga žolėje (banginis3d.js): x, y, spindulys, stiprumas
const det = { dc: { value: px() }, dn: { value: px() } };
export const soil = { gc: { value: px() }, gn: { value: px() } }; // žemės sluoksniai (tools/zeme3d.py): žolė, žemė, smėlis, akmenukai, žvyras, akmenys, drožlės, dirva
// tekstūrų juostos išpakuojamos atskiroje gijoje: pagrindinėje telefonas dėl to kraunant sustingdavo kelioms sekundėms. Nepavykus (sena naršyklė) – kaip anksčiau
let WK = null, wid = 0; const wait = new Map(), unpack = async (url, S, H) => {
  const bl = await (await fetch(url)).blob(); if (!WK) { WK = new Worker(URL.createObjectURL(new Blob([`onmessage = async e => { const { id, bl, S, H } = e.data; try { const im = await createImageBitmap(bl), c = new OffscreenCanvas(S, H), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, H); const d = g.getImageData(0, 0, S, H).data.buffer; postMessage({ id, d }, [d]); } catch (q) { postMessage({ id }); } }`]))); WK.onmessage = e => { const f = wait.get(e.data.id); wait.delete(e.data.id); f(e.data.d); }; WK.onerror = () => { for (const f of wait.values()) f(); wait.clear(); }; }
  return new Promise((r, no) => { const id = ++wid; wait.set(id, d => d ? r(d) : no(new Error('gija'))); WK.postMessage({ id, bl, S, H }); });
};
function strip(url, key, U = det, n = N, S = LOW ? 256 : 512) { // juosta su sluoksniais žemyn → tekstūrų masyvas
  const set = d => {
    const t = new T.DataArrayTexture(new Uint8Array(d), S, S, n); Object.assign(t, { colorSpace: key === 'gc' ? T.SRGBColorSpace : T.NoColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: LOW ? 2 : 4, needsUpdate: true }); U[key].value = t; done();
  }, old = () => { const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true }); cv.width = S; cv.height = S * n; g.drawImage(im, 0, 0, S, S * n); set(g.getImageData(0, 0, S, S * n).data.buffer); }; im.onerror = done; im.src = url; }; const A = window.SodasAssets, done = () => { if (A) A.pending--; }; if (A) A.pending++; unpack(url, S, S * n).then(set, old);
}
strip('assets3d/materials/detail_c.webp', 'dc', det, N, 512); strip('assets3d/materials/detail_n.webp', 'dn'); strip('assets3d/materials/zeme_c.webp', 'gc', soil, 8, 1024); strip('assets3d/materials/zeme_n.webp', 'gn', soil, 8, 512);
const HEAD = 'uniform mediump sampler2DArray dc, dn; varying vec2 dUv; varying vec3 dPos;\nvec3 bump(vec3 n, vec3 q, vec2 uv, vec3 m) { vec3 a = dFdx(q), b = dFdy(q); vec2 s = dFdx(uv), t = dFdy(uv); vec3 A = cross(b, n), B = cross(n, a), X = A * s.x + B * t.x, Y = A * s.y + B * t.y; float k = max(dot(X, X), dot(Y, Y)); return k < 1e-12 ? n : normalize(mat3(X / sqrt(k), Y / sqrt(k), n) * m); }\n';
// iš arti – antras, smulkesnis tos pačios tekstūros sluoksnis (telefone ne: taupo šilumą)
const FINE = LOW ? '' : '\n diffuseColor.rgb *= mix(vec3(1.), .4 + 1.2 * texture(dc, vec3(dq * 3.7 + .37, dl)).rgb, step(dl, 16.5) * .7 * (1. - smoothstep(6., 22., length(vViewPosition))));';
// sluoksnis – viršūnės spalvos alfoje (0 – dažų ir glazūros potėpiai, koordinatės – iš padėties); detail(i, uv) padaugina spalvą ir palinksta normalę
export function detail(m) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, det); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 dUv; varying vec3 dPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\ndUv = uv; dPos = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <color_fragment>', 'float dl = -1.; vec2 dq = dUv;\n#ifdef USE_COLOR_ALPHA\n dl = floor(vColor.a * 255. + .5) - 1.; diffuseColor.rgb *= vColor.rgb;\n if (dl < 0.) { vec3 fn = abs(cross(dFdx(dPos), dFdy(dPos))); dq = (fn.y > fn.x && fn.y > fn.z ? dPos.xz : fn.x > fn.z ? dPos.zy : dPos.xy) * 1.6; dl = 11.; }\n diffuseColor.rgb *= 2. * texture(dc, vec3(dq, dl)).rgb;' + FINE + '\n#else\n#include <color_fragment>\n#endif')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (dl >= 0.) normal = bump(normal, -vViewPosition, dq, texture(dn, vec3(dq, dl)).xyz * 2. - 1.);');
  }; return m;
}
export { det, HEAD };
export const flat = detail(new T.MeshLambertMaterial({ vertexColors: true }));
const leafTex = new T.TextureLoader().load('assets3d/materials/leaf.webp'); Object.assign(leafTex, { colorSpace: T.SRGBColorSpace, flipY: false, anisotropy: 4 });
export const leaf = new T.MeshLambertMaterial({ vertexColors: true, map: leafTex, alphaTest: .42, side: T.DoubleSide });
leaf.onBeforeCompile = s => { // lapija: normalės nuo kamuolio centro (švelni šviesa), vėjas
  s.uniforms.wt = time; s.uniforms.push = alive.push; s.vertexShader = 'uniform float wt; uniform vec3 push[4];\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 wp = vec4(position, 1.);
    #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
    #endif
    wp = modelMatrix * wp; float wh = clamp(position.y, 0., 1.6); transformed.xz += vec2(sin(wt * 1.5 + wp.x * .9 + wp.z * .6), cos(wt * 1.2 + wp.z * .9)) * .022 * wh + vec2(sin(wt * 3.1 + wp.x * 7. + wp.y * 5.)) * .006;
    #ifdef USE_INSTANCING
    { float h = wp.y - instanceMatrix[3].y; if (h > 0. && h < .7) { vec3 f = vec3(0.); for (int i = 0; i < 4; i++) if (i != 2) { vec2 d = wp.xz - push[i].xy; float l = length(d) + .001, q = (1. - smoothstep(.15, .6, l)) * h * (1. - h / .7) * push[i].z; f += vec3(d.x / l, -.6, d.y / l) * q; } transformed += transpose(mat3(instanceMatrix)) * f / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz); } } // žolė prasiskiria prieš Bruno, Murzę ir kamuolį
    #endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.0;'));
};
export const glass = new T.MeshPhongMaterial({ color: '#c4eef4', transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide, specular: '#ffffff', shininess: 60 });
export const glow = new T.MeshBasicMaterial({ color: '#ffd98a' });
export const neon = new T.MeshBasicMaterial({ vertexColors: true }); // švytinčios spalvos (stilių salos): banguoja nuo vietos ir laiko
neon.onBeforeCompile = s => { s.uniforms.wt = time; s.vertexShader = 'varying float nP;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 q = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
    q = instanceMatrix * q;
    #endif
    q = modelMatrix * q; nP = q.x * .7 + q.z * .5 + q.y * 2.; }`); s.fragmentShader = 'uniform float wt; varying float nP;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), .12 + .16 * sin(wt * 1.8 - nP));'); };
export const water = new T.MeshPhongMaterial({ color: '#3fb8e6', transparent: true, opacity: .88, specular: '#ffffff', shininess: 90 });

// ---------- Augalai: „plant“ (lapai, žiedlapiai), „stem“ (stiebai, žemė), „fruit“ (vaisiai: matinė odelė, blizga tik kristalai) – visi trys juda kartu ----------
// grow (kiekvienam augalui): x – gimimo laikas (0 – be animacijos), y – subrendęs, z – kiek ūgio užauga (1 – nuo žemės). alive.push: Bruno, Murzė, paskutinis palietimas (x, y, laikas)
export const alive = { wt: time, push: { value: [new T.Vector3(0, 0, 0), new T.Vector3(0, 0, 0), new T.Vector3(0, 0, -99), new T.Vector3(0, 0, 0)] } }; // [3] – kamuolys
const SWAY = `uniform float wt; uniform vec3 push[4]; attribute vec3 grow; varying float vRipe;
vec3 sway(vec3 p, mat4 im, float leafy) {
  vec3 o = im[3].xyz; float sc = dot(im[0].xyz, im[0].xyz), age = wt - grow.x, ph = o.x * 1.7 + o.z * 2.3; vRipe = grow.y * (.5 + .5 * sin(wt * 2.2 + ph));
  if (wt == 0.) return p;
  if (grow.x > 0. && age < 1.4) { float a = max(age, 0.), e = exp(-4.6 * a) * grow.z; p.y *= 1. - e * cos(a * 10.); p.xz *= 1. - e * cos(a * 8.); }
  float h = max(p.y, 0.) * sqrt(sc), k = min(h * h / (h * 1.6 + .5), .45 + h * .06), gust = .5 + .5 * sin(wt * .9 - o.x * .32 - o.z * .21); gust *= gust;
  vec2 f = k * (vec2(.07, .03) * gust + (.035 + .09 * gust) * vec2(sin(wt * 1.8 + ph), .7 * cos(wt * 1.45 + ph)));
  f += leafy * min(h, .5) * (.012 + .02 * gust) * vec2(sin(wt * 5.2 + p.x * 11. + p.y * 8. + ph), cos(wt * 4.6 + p.z * 11. + ph));
  vec3 w = (im * vec4(p, 1.)).xyz; float down = 0.;
  for (int i = 0; i < 4; i++) if (i != 2) { vec2 d = w.xz - push[i].xy; float l = length(d) + .001, q = (1. - smoothstep(.12, .62, l)) * min(h, .5) * push[i].z; f += d / l * q * .75; down += q * .35; }
  float a = wt - push[2].z; if (a < 2.5) { float l = length(o.xz - push[2].xy); f += k * .5 * exp(-a * 2.4) * (1. - smoothstep(.4, 1.6, l)) * vec2(sin(a * 17.), cos(a * 14.)); }
  return p + (transpose(mat3(im)) * vec3(f.x, -down, f.y)) / sc;
}
`;
const lively = (m, leafy, frag) => { const b = m.onBeforeCompile; m.onBeforeCompile = s => { if (b) b(s); s.uniforms.wt = time; s.uniforms.push = alive.push; s.vertexShader = SWAY + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 transformed = sway(transformed, instanceMatrix, ${leafy});
#else
 transformed = sway(transformed, modelMatrix, ${leafy});
#endif`); s.fragmentShader = 'varying float vRipe;\n' + s.fragmentShader; if (frag) frag(s); }; m.customProgramCacheKey = () => 'gyvas' + m.name; return m; };
const plantTex = new T.Texture(); Object.assign(plantTex, { colorSpace: T.SRGBColorSpace, flipY: false, anisotropy: LOW ? 2 : 8 }); { const U = 'assets3d/materials/augalai.webp', set = im => { plantTex.image = im; plantTex.needsUpdate = true; }; fetch(U).then(r => r.blob()).then(b => createImageBitmap(b, LOW ? { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high', premultiplyAlpha: 'none' } : { premultiplyAlpha: 'none' })).then(set, () => { const im = new Image(); im.onload = () => set(im); im.src = U; }); } // išpakuojama fone, telefonui – perpus mažesnė
const named = (m, name) => Object.assign(m, { name });
// odelė ar lapo gyslos: sluoksnis viršūnės spalvos alfoje (255 – be jų), kiek stipriai – k. Alfa čia ne permatomumas
const SKIN = (s, k) => { Object.assign(s.uniforms, det); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 dUv; varying vec3 dPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\ndUv = uv; dPos = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <map_fragment>', '#ifdef USE_MAP\n if (vColor.a > .99) diffuseColor *= texture2D(map, vMapUv);\n#endif')
    .replace('#include <color_fragment>', `float dl = floor(vColor.a * 255. + .5) - 1.; float od = step(dl, 250.); dl = min(dl, 26.); diffuseColor.rgb *= vColor.rgb; diffuseColor.rgb *= mix(vec3(1.), max(vec3(0.), 1. + (2. * texture(dc, vec3(dUv, dl)).rgb - 1.) * ${k}), od);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n if (od > .5) normal = bump(normal, -vViewPosition, dUv, texture(dn, vec3(dUv, dl)).xyz * 2. - 1.);`); };
export const stem = lively(named(detail(new T.MeshLambertMaterial({ vertexColors: true })), 'stem'), '0.');
export const plant = lively(named(new T.MeshLambertMaterial({ vertexColors: true, map: plantTex, alphaTest: .4, side: T.DoubleSide }), 'plant'), '1.', s => { SKIN(s, '1.15'); // normalės – iš modelio (abiem pusėms), saulė persišviečia pro lapą
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.0;'))
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
 { vec3 L = directionalLights[0].direction; float back = max(dot(-normal, L), 0.) * .35 + pow(max(dot(-normalize(vViewPosition), L), 0.), 3.) * .5; reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * back * .32; }
#endif`);
});
export const fruit = lively(named(new T.MeshPhongMaterial({ vertexColors: true, specular: '#8a8478', shininess: 55 }), 'fruit'), '0.', s => { SKIN(s, '1.5'); // subrendęs vaisius vos vos šviesėja; atspindys – tik be odelės (kristalai)
  s.fragmentShader = s.fragmentShader.replace('#include <specularmap_fragment>', 'float specularStrength = 1. - od;');
  s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * mix(.05 + .16 * vRipe, .03 + .05 * vRipe, od) + (1. - od) * vec3(1., .95, .8) * pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.) * .10;');
});
export const aura = lively(named(new T.MeshBasicMaterial({ vertexColors: true }), 'aura'), '0.', s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), .1 + .35 * vRipe);'); }); // stebuklingų augalų švytinčios dalys
const MAT = { flat, leaf, glass, glow, neon, aura, water, stem, plant, fruit };

// ---------- Stiliai: tas pats modelis, kita paletė. Dalys: isl (augmenija, uolos, tiltai), gnd (žemė), bld (pastatai), dec (dekoracijos). tk 0 – įprasta išvaizda, 1 – visa tema ----------
// tp: 0 šviesūs ir pilki, 1 raudoni (stogai), 2 rudi (mediena, dirva), 3 geltoni, 4 žali, 5 mėlyni ir violetiniai, 6 kraštų švytėjimas; tf: x – švytėjimas, y – raštas (1 taškai, 2 juostos, 3 bėganti šviesa)
const looks = {}; for (const p of ['isl', 'gnd', 'bld', 'dec']) looks[p] = { tk: { value: 0 }, tf: { value: new T.Vector2() }, tp: { value: Array.from({ length: 7 }, () => new T.Color()) }, wt: time };
export { looks };
export function skinLook(kind, id, s) { const k = kind + ':' + id; if (!looks[k]) { const L = looks[k] = { tk: { value: 1 }, tf: { value: new T.Vector2(s.f[0], s.f[1]) }, tp: { value: s.p.map(c => new T.Color(c)) }, wt: time }; L.kind = kind; } return k; } // salos išvaizda (temos3d.js): sava paletė, ta pati programa
const THEME = `uniform float tk; uniform vec2 tf; uniform vec3 tp[7]; varying vec3 tW;
vec3 theme(vec3 c) { if (tk <= 0.) return c; float a = max(c.r, max(c.g, c.b)), i = min(c.r, min(c.g, c.b)), d = a - i, s = d / (a + 1e-4), l = dot(c, vec3(.3, .59, .11));
  float h = d < 1e-4 ? 0. : a == c.r ? (c.g - c.b) / d : a == c.g ? 2. + (c.b - c.r) / d : 4. + (c.r - c.g) / d; // −1…5
  vec3 t = tp[5]; float r = .22; float k = (1. - smoothstep(2.5, 2.9, h)); t = mix(t, tp[4], k); r = mix(r, .17, k); k = (1. - smoothstep(.95, 1.2, h)); t = mix(t, tp[3], k); r = mix(r, .5, k); k = (1. - smoothstep(.5, .72, h)); t = mix(t, tp[2], k); r = mix(r, .16, k); k = (1. - smoothstep(.08, .2, h)) * smoothstep(-1.1, -.7, h); t = mix(t, tp[1], k); r = mix(r, .16, k);
  k = (1. - smoothstep(.2, .42, s)); t = mix(t, tp[0], k); r = mix(r, .6, k); float q = l / r; q = .45 + .55 * min(q, 1.9); return mix(c, t * q, tk); }
vec3 motif(vec3 c) { if (tf.y == 1.) { vec2 q = fract(vec2(tW.x + tW.z, tW.y * 1.4) * 3.2) - .5; c = mix(c, tp[0], (1. - smoothstep(.13, .17, length(q))) * .55 * tk); } if (tf.y == 2.) { float q = fract((tW.x + tW.y + tW.z) * 1.7); c = mix(c, tp[3], (1. - smoothstep(.0, .02, abs(q - .5) - .05)) * .5 * tk); } return c; }
`;
const VAR = new WeakMap();
export function themed(m, part) { // medžiagos variantas daliai (programa bendra, skiriasi tik spalvos); stiklas, švytėjimas ir vanduo – savi
  const kind = part.split(':')[0]; if (!looks[part] || m === glass || m === water || !m.isMeshLambertMaterial && !m.isMeshPhongMaterial) return m; let P = VAR.get(m); if (!P) VAR.set(m, P = {}); if (P[part]) return P[part];
  const v = P[part] = m.clone(), b = m.onBeforeCompile, key = 'tema' + (m === flat ? 'f' : m === leaf ? 'l' : m.name + b.toString().length + !!m.map); v.name = m.name;
  v.onBeforeCompile = s => { b.call(v, s); const { tk, tf, tp, wt } = looks[part]; Object.assign(s.uniforms, { tk, tf, tp, wt }); s.vertexShader = 'varying vec3 tW;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 q = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
    q = instanceMatrix * q;
    #endif
    tW = (modelMatrix * q).xyz; }`);
    s.fragmentShader = (/uniform float wt;/.test(s.fragmentShader) ? '' : 'uniform float wt;\n') + THEME + s.fragmentShader.replace('#include <alphatest_fragment>', `diffuseColor.rgb = ${kind === 'bld' || kind === 'dec' ? 'motif(theme(diffuseColor.rgb))' : 'theme(diffuseColor.rgb)'};\n#include <alphatest_fragment>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    if (tf.x > 0.) { float r = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.6); totalEmissiveRadiance += tp[6] * tf.x * tk * (r${kind === 'gnd' ? ' * .15' : ''}${kind === 'gnd' ? '' : ' + (tf.y == 3. ? .9 * smoothstep(.985, 1., sin(tW.y * 2.2 - wt * 1.3 + tW.x * .15)) : 0.)'}); }`); };
  v.customProgramCacheKey = () => key + (kind === 'bld' || kind === 'dec' ? 1 : kind === 'gnd' ? 2 : 3); return v;
}
// Ta pati medžiaga pakaitomis naudojama kopijuojamiems ir paprastiems daiktams verčia three kas kadrą iš naujo skaičiuoti programą – todėl kiekvienam atvejui savas dvynys (programa ir spalvos bendros)
const TWIN = new WeakMap(); export const twin = (m, geo, inst = true) => { const c = geo.attributes.color, k = (inst ? 'i' : 'p') + (m.vertexColors && c ? c.itemSize : 0); let L = TWIN.get(m); if (!L) TWIN.set(m, L = {}); if (L[k]) return L[k]; const v = L[k] = m.clone(); v.name = m.name; v.onBeforeCompile = m.onBeforeCompile; v.customProgramCacheKey = m.customProgramCacheKey; TWIN.set(v, { i3: v, i4: v, i0: v, p3: v, p4: v, p0: v }); return v; };
export const dress = (o, part) => { o.traverse(m => { if (m.isMesh) m.material = themed(m.material, part); }); return o; };

const mgr = new T.LoadingManager(); mgr.setURLModifier(u => u.endsWith('leaf.png') ? 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC' : u); // lapų atlasas jau įkeltas kartą visiems
const L = new GLTFLoader(mgr), cache = {};
const read = async (url, l) => { // leidimui .glb gali būti suspaustas gzip (tools/pack3d.js) – atpažįstama iš pirmų baitų, nes ne kiekvienas serveris suspaudžia pats
  let b; for (let i = 0; ; i++) try { const r = await fetch(url); if (!r.ok) throw Object.assign(new Error(url + ' ' + r.status), { no: r.status < 500 }); b = await r.arrayBuffer(); break; } catch (e) { if (e.no || i > 6) throw e; await new Promise(r => setTimeout(r, Math.min(30, 2 ** i) * 1000)); } // dingęs ryšys – bandoma dar ~2 min., kad daiktas neliktų nematomas
  const u = new Uint8Array(b, 0, 2);
  if (u[0] === 0x1f && u[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return l.parseAsync(b, url.slice(0, url.lastIndexOf('/') + 1));
};
export const load = (url, l = L) => { const A = window.SodasAssets; if (A) A.pending++; return read(url, l).finally(() => { if (A) A.pending--; }); }; // pending – „Kraunamas sodas“ uždanga laukia ir 3D modelių (main.js, ne ilgiau 12 s)
export const glb = path => cache[path] || (cache[path] = load('assets3d/' + path + '.glb').then(g => { g.scene.traverse(m => { if (m.isMesh && MAT[m.material.name]) { m.material = MAT[m.material.name]; m.castShadow = [flat, leaf, stem, plant, fruit].includes(m.material); m.receiveShadow = m.castShadow; } else if (m.isMesh) { const o = m.material; m.material = new T.MeshLambertMaterial({ map: o.map, color: o.color, vertexColors: o.vertexColors, side: o.side }); m.castShadow = m.receiveShadow = true; } }); return g.scene; }).catch(e => { delete cache[path]; throw e; }));
export const parts = path => glb(path).then(o => { const r = []; o.traverse(m => m.isMesh && r.push([m.geometry, m.material])); return r; }); // kopijavimui (InstancedMesh)
