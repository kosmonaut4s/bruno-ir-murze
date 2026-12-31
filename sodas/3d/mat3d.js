// Bendros medžiagos ir GLB įkėlimas. Modelių (tools/kit3d.py) medžiagos pakeičiamos pagal vardą: flat, leaf, glass, glow, water – todėl visas sodas naudoja tas pačias kelias programas ir tekstūras.
import * as T from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const LOW = matchMedia('(pointer:coarse)').matches, S = LOW ? 256 : 512, N = 10, px = () => new T.DataArrayTexture(new Uint8Array(N * 4).fill(128), 1, 1, N);
export const time = { value: 0 };
const det = { dc: { value: px() }, dn: { value: px() } };
function strip(url, key) { // juosta su sluoksniais žemyn → tekstūrų masyvas
  const im = new Image(); im.onload = () => {
    const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true }); cv.width = S; cv.height = S * N; g.drawImage(im, 0, 0, S, S * N);
    const t = new T.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, S, S * N).data.buffer), S, S, N); Object.assign(t, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: LOW ? 2 : 4, needsUpdate: true }); det[key].value = t;
  }; im.src = url;
}
strip('assets3d/materials/detail_c.webp', 'dc'); strip('assets3d/materials/detail_n.webp', 'dn');
const HEAD = 'uniform mediump sampler2DArray dc, dn; varying vec2 dUv;\nvec3 bump(vec3 n, vec3 q, vec2 uv, vec3 m) { vec3 a = dFdx(q), b = dFdy(q); vec2 s = dFdx(uv), t = dFdy(uv); vec3 A = cross(b, n), B = cross(n, a), X = A * s.x + B * t.x, Y = A * s.y + B * t.y; float k = max(dot(X, X), dot(Y, Y)); return k < 1e-12 ? n : normalize(mat3(X / sqrt(k), Y / sqrt(k), n) * m); }\n';
// sluoksnis – viršūnės spalvos alfoje (0 – be tekstūros); detail(i, uv) padaugina spalvą ir palinksta normalę
export function detail(m) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, det); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 dUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\ndUv = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <color_fragment>', 'float dl = -1.;\n#ifdef USE_COLOR_ALPHA\n dl = floor(vColor.a * 255. + .5) - 1.; diffuseColor.rgb *= vColor.rgb;\n if (dl >= 0.) diffuseColor.rgb *= 2. * texture(dc, vec3(dUv, dl)).rgb;\n#else\n#include <color_fragment>\n#endif')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (dl >= 0.) normal = bump(normal, -vViewPosition, dUv, texture(dn, vec3(dUv, dl)).xyz * 2. - 1.);');
  }; return m;
}
export { det, HEAD };
export const flat = detail(new T.MeshLambertMaterial({ vertexColors: true }));
const leafTex = new T.TextureLoader().load('assets3d/materials/leaf.png'); Object.assign(leafTex, { colorSpace: T.SRGBColorSpace, flipY: false, anisotropy: 4 });
export const leaf = new T.MeshLambertMaterial({ vertexColors: true, map: leafTex, alphaTest: .42, side: T.DoubleSide });
leaf.onBeforeCompile = s => { // lapija: normalės nuo kamuolio centro (švelni šviesa), vėjas
  s.uniforms.wt = time; s.vertexShader = 'uniform float wt;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 wp = vec4(position, 1.);
    #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
    #endif
    wp = modelMatrix * wp; float wh = clamp(position.y, 0., 1.6); transformed.xz += vec2(sin(wt * 1.5 + wp.x * .9 + wp.z * .6), cos(wt * 1.2 + wp.z * .9)) * .022 * wh + vec2(sin(wt * 3.1 + wp.x * 7. + wp.y * 5.)) * .006;`);
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.0;'));
};
export const glass = new T.MeshPhongMaterial({ color: '#c4eef4', transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide, specular: '#ffffff', shininess: 60 });
export const glow = new T.MeshBasicMaterial({ color: '#ffd98a' });
export const water = new T.MeshPhongMaterial({ color: '#3fb8e6', transparent: true, opacity: .88, specular: '#ffffff', shininess: 90 });
const MAT = { flat, leaf, glass, glow, water };

const mgr = new T.LoadingManager(); mgr.setURLModifier(u => u.endsWith('leaf.png') ? 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC' : u); // lapų atlasas jau įkeltas kartą visiems
const L = new GLTFLoader(mgr), cache = {};
const read = async (url, l) => { // leidimui .glb gali būti suspaustas gzip (tools/pack3d.js) – atpažįstama iš pirmų baitų, nes ne kiekvienas serveris suspaudžia pats
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); let b = await r.arrayBuffer(); const u = new Uint8Array(b, 0, 2);
  if (u[0] === 0x1f && u[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return l.parseAsync(b, url.slice(0, url.lastIndexOf('/') + 1));
};
export const load = (url, l = L) => { const A = window.SodasAssets; if (A) A.pending++; return read(url, l).finally(() => { if (A) A.pending--; }); }; // pending – „Kraunamas sodas“ uždanga laukia ir 3D modelių (main.js, ne ilgiau 12 s)
export const glb = path => cache[path] || (cache[path] = load('assets3d/' + path + '.glb').then(g => { g.scene.traverse(m => { if (m.isMesh && MAT[m.material.name]) { m.material = MAT[m.material.name]; m.castShadow = m.material === flat || m.material === leaf; m.receiveShadow = m.castShadow; } else if (m.isMesh) { const o = m.material; m.material = new T.MeshLambertMaterial({ map: o.map, color: o.color, vertexColors: o.vertexColors, side: o.side }); m.castShadow = m.receiveShadow = true; } }); return g.scene; }));
export const parts = path => glb(path).then(o => { const r = []; o.traverse(m => m.isMesh && r.push([m.geometry, m.material])); return r; }); // kopijavimui (InstancedMesh)
