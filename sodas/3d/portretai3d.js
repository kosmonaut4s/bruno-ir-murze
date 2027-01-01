// Augalo augimo vaizdai kortelėms: nupiešiami tuo pačiu WebGL iš tų pačių modelių, todėl kortelėje matai tiksliai tai, kas auga lysvėje, ir ryškiai bet kokiame ekrane.
import * as T from 'three';
import { glb } from './mat3d.js';
const DIR = { vegetable: 'vegetables', flower: 'flowers', berry: 'berries', tree: 'trees', herb: 'herbs', mushroom: 'mushrooms', grain: 'grains' }, memo = new Map(); let S, C, RT, N;
export async function growth(gl, p) { // -> [4 paveikslai (data URL)]
  if (memo.has(p.id)) return memo.get(p.id);
  const L = await Promise.all([1, 2, 3, 4].map(s => glb(`plants/${DIR[p.type]}/${p.id}_s${s}`)));
  if (!S) { N = Math.min(320, Math.round(112 * (window.devicePixelRatio || 1))); S = new T.Scene(); S.add(new T.HemisphereLight('#eaf4ff', '#a8b080', 2.2)); const u = new T.DirectionalLight('#fff0d8', 2.7); u.position.set(-2, 6, 4); S.add(u); C = new T.OrthographicCamera(); C.near = .1; C.far = 30; RT = new T.WebGLRenderTarget(N, N, { samples: 4 }); RT.texture.colorSpace = T.SRGBColorSpace; RT.texture.internalFormat = 'RGBA8'; RT.isXRRenderTarget = true; /* kad spalvos būtų kaip ekrane, ne tiesinės */ }
  const box = new T.Box3().setFromObject(L[3]), H = Math.max(box.max.y, box.max.x - box.min.x, box.max.z - box.min.z), out = [], old = gl.getRenderTarget(), cc = new T.Color(), ca = gl.getClearAlpha(), sh = gl.shadowMap.autoUpdate; gl.getClearColor(cc);
  for (const o of L) {
    const g = o.clone(), b = new T.Box3().setFromObject(g), h = Math.max(b.max.y, (b.max.x - b.min.x) * .9, (b.max.z - b.min.z) * .9), z = (h * .45 + H * .55) * .6, m = b.getCenter(new T.Vector3()); m.y = Math.min(m.y, z * .86); // maži daigai šiek tiek priartinti, bet augimas matyti
    C.left = C.bottom = -z; C.right = C.top = z; C.position.set(m.x + 4.2, m.y + 3.6, m.z + 7.6); C.lookAt(m); C.updateProjectionMatrix(); S.add(g); gl.setRenderTarget(RT); gl.setClearColor(0, 0); gl.clear(); gl.render(S, C); S.remove(g);
    const px = new Uint8Array(N * N * 4); gl.readRenderTargetPixels(RT, 0, 0, N, N, px); const cv = document.createElement('canvas'), q = cv.getContext('2d'), im = q.createImageData(N, N); cv.width = cv.height = N; for (let y = 0; y < N; y++) im.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); q.putImageData(im, 0, 0); out.push(cv.toDataURL('image/png'));
  }
  gl.setRenderTarget(old); gl.setClearColor(cc, ca); gl.shadowMap.autoUpdate = sh; memo.set(p.id, out); if (memo.size > 40) memo.delete(memo.keys().next().value); return out;
}
