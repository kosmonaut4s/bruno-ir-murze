// Cukraus vatos debesys virš visų dar neatvertų salų ir sodo teritorijų. Kamuoliai – tikri 3D: kvėpuoja, plaukia, subanguoja palietus; atvėrus prasisklaido (sceną rodo kino3d.js). Tik vaizdas.
import * as T from 'three';
import { noise, hash } from './terrain3d.js';
const P = window.SodasWorld.prototype, LOW = matchMedia('(pointer:coarse)').matches, CLEAR = 4.2; // CLEAR – per kiek sekundžių prasisklaido
P.isles = function () { return this.isl || (this.isl = this.c.ISL.slice()); }; // 3D matosi visos salos – ir tos, kurios dar laukia (kamera jas pasiekia)

const relief = new T.TextureLoader().load('assets3d/materials/debesis.webp'); relief.wrapS = relief.wrapT = T.RepeatWrapping; relief.anisotropy = 4; // tools/debesis_tex.py: R, G – nuolydis, B – aukštis
const time = { value: 0 }, tap = { value: new T.Vector3(0, 0, -99) };
const N3 = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
// a: vieta ir spindulys; b: fazė, spalva, atstumas nuo vidurio (0–1), rūšis (sprite: 0 – pūkas, 1 – žiburėlis). go: 0 – uždengta, 1 – išsisklaidę
const MOVE = `attribute vec4 a, b; uniform float t, go; uniform vec2 mid; uniform vec3 tap; varying float hue, gone;
  vec4 place(){ vec3 c=a.xyz; float r=a.w, k=clamp(go*1.75-b.z*.75,0.,1.), e=k*k*(3.-2.*k); c.x+=sin(t*.31+b.x)*.13; c.z+=cos(t*.27+b.x*1.7)*.13; c.y+=sin(t*.62+b.x*2.3)*.09; r*=1.+.045*sin(t*.85+b.x*3.1);
    float q=t-tap.z, d=distance(c.xz,tap.xy); if(q<2.5){ float w=exp(-q*1.8)*exp(-d*.45)*sin(q*9.-d*2.2); c.y+=w*.35; r*=1.+w*.22; }
    vec2 o=c.xz-mid; float an=e*.8, l=length(o)+.4; c.xz=mid+mat2(cos(an),sin(an),-sin(an),cos(an))*o+o/l*e*4.5; c.y+=e*3.4; r*=(1.+.35*sin(k*3.1416))*(1.-.45*e)*step(k,.999); hue=b.y; gone=e; return vec4(c,r); }`;
const PASTEL = `vec3 pastel(float h){ vec3 p=vec3(1.,.66,.82),w=vec3(1.,.90,.95),v=vec3(.84,.76,1.),s=vec3(.70,.89,1.),c=h<.4?mix(p,w,h/.4):h<.7?mix(w,v,(h-.4)/.3):mix(v,s,(h-.7)/.3); return c*c; }`;
const uni = mid => ({ t: time, tap, go: { value: 0 }, mid: { value: mid }, map: { value: null }, rel: { value: relief } });
const puffMat = u => new T.ShaderMaterial({ uniforms: u,
  vertexShader: `${N3} ${MOVE} varying vec3 n, o, e, wp; varying float ph; void main(){ vec4 c=place(); vec3 m=normalize(position), s=m*1.9+b.x*7.; float d=n3(s+t*.07)*.62+n3(s*2.6-t*.05)*.26; o=m; ph=b.x; vec3 p=m*c.w*(.74+d*.42); p.y*=.84; n=normalize(m*vec3(1.,1.19,1.)); vec3 w=c.xyz+p; wp=w; e=cameraPosition-w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
  fragmentShader: `${PASTEL} uniform sampler2D rel; uniform float t; varying vec3 n, o, e, wp; varying float hue, gone, ph;
    vec4 tri(vec3 p, vec3 k){ vec3 a=texture2D(rel,p.zy).rgb, b=texture2D(rel,p.xz).rgb, c=texture2D(rel,p.xy).rgb; a.rg=a.rg*2.-1.; b.rg=b.rg*2.-1.; c.rg=c.rg*2.-1.; return vec4(k.x*vec3(0.,a.g,a.r)+k.y*vec3(b.r,0.,b.g)+k.z*vec3(c.rg,0.), k.x*a.b+k.y*b.b+k.z*c.b); } // reljefas iš trijų pusių – be siūlių
    void main(){ vec3 m=normalize(o), k=m*m; k*=k; k/=k.x+k.y+k.z; vec4 r=tri(m*.8+ph*vec3(1.7,2.3,.9)+t*vec3(.006,.004,.003),k); ${LOW ? '' : 'vec4 r2=tri(m*2.1+ph*2.1,k); r=vec4(r.xyz+r2.xyz*.45,r.w*.72+r2.w*.28);'} float h=r.w;
    if(gone>.01&&h*1.15<gone*1.15) discard; // vata plyšta kuokštais
    vec3 V=normalize(e), N0=normalize(n); float nv=dot(N0,V); if(nv<(.62-h)*.62) discard; // gumburiuotas, pūkuotas kraštas
    vec3 N=normalize(N0-1.5*r.xyz), L=normalize(vec3(.5,.72,.42)); float d=dot(N,L), l=smoothstep(-.3,1.02,d), top=smoothstep(-.5,.7,N0.y), ao=smoothstep(.12,.62,h), rim=pow(1.-clamp(nv,0.,1.),2.4); vec3 p=pastel(hue);
    vec3 c=mix(p*vec3(.30,.27,.62),mix(p,vec3(1.,.95,.88),.3)*.94,l); c*=mix(vec3(.45,.42,.74),vec3(1.),ao)*mix(.5,1.,top); // violetinis šešėlis įdubose ir apačioje, saulė – kremiška
    c+=pow(max(d,0.),7.)*ao*vec3(.20,.17,.10); c+=rim*mix(vec3(.55,.42,.62),vec3(1.,.82,.52),l)*.3; // sidabrinis kraštas
    float s=sin(wp.x*.42+wp.z*.27-t*.55)*sin(wp.x*.19-wp.z*.36+t*.31); c+=smoothstep(.45,.95,s)*(.35+.65*l)*vec3(.26,.18,.06); // saulės dėmės slenka per debesis
    float q=pow(max(0.,sin(t*.42+ph*5.)),28.); c+=q*(1.-ao*.55)*vec3(1.,.62,.38)*(.35+.65*nv); // švytėjimas iš vidaus
    gl_FragColor=vec4(min(c+gone*.06,1.),1.);
    #include <colorspace_fragment>
    }` });
const wispMat = u => new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
  vertexShader: `${MOVE} varying vec2 u; varying float al, star; void main(){ vec4 c=place(); if(b.w>1.5){ star=b.w; hue=b.y; vec2 q=position.xy+.5; u=q; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])), w; if(b.w<2.5){ al=(.35+.65*pow(.5+.5*sin(t*.4+b.x*4.),2.))*(1.-gone); w=vec3(a.x,a.y,a.z)+r*((q.x-.5)*a.w*(.55+q.y*.9)+q.y*1.3+sin(t*.2+b.x)*.3)+vec3(0.,q.y*a.w*4.2,0.); } else { al=(.62+.2*sin(t*.5))*(1.-smoothstep(.0,.5,gone)); w=a.xyz+r*(q.x-.5)*2.*a.w+vec3(0.,q.y*a.w*1.02,0.); } gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); return; } float life=fract(t*(b.w>.5?.23:.055)+b.x), tw=sin(life*3.1416); u=position.xy+.5; star=b.w; al=b.w>.5?pow(tw,3.):tw*.72; al*=1.-smoothstep(.75,1.,gone); if(b.w<.5) c.y+=life*.6; float r=b.w>.5?.3*(1.+gone*2.5)*tw*step(.001,1.-gone):max(c.w,.5*gone*(1.-gone)*4.)*2.1; vec4 p=viewMatrix*vec4(c.xyz,1.); float q=b.x*6.3+t*.08; vec2 k=mat2(cos(q),sin(q),-sin(q),cos(q))*position.xy; p.xy+=(b.w>.5?position.xy:k)*r; p.z+=c.w*.7; gl_Position=projectionMatrix*p; }`,
  fragmentShader: `${PASTEL} uniform sampler2D map; varying vec2 u; varying float al, star, hue, gone; void main(){ vec4 c; if(star>2.5){ vec2 p=vec2(u.x*2.-1.,u.y*1.02); float r=length(p), k=(r-.8)/.18; if(k<0.||k>1.) discard; vec3 w=clamp(abs(mod((1.-k)*.82*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); c=vec4(mix(vec3(1.),w,.62),al*sin(k*3.1416)*smoothstep(0.,.3,u.y)); } else if(star>1.5){ float x=1.-abs(u.x*2.-1.); c=vec4(1.,.9,.62,al*.5*x*x*(.7+.3*sin(u.x*21.+hue*9.))*smoothstep(0.,.12,u.y)*pow(1.-u.y,1.4)); } else if(star>.5){ vec2 p=abs(u-.5)*2.; float s=max(0.,1.-length(p))*.6+max(0.,.06/(p.x*p.y*9.+.05)-.12)*max(0.,1.-length(p)); c=vec4(1.,.97,.8,clamp(s,0.,1.)*al); } else c=vec4(mix(pastel(hue),vec3(1.,.95,.97),.3),texture2D(map,u).a*al); gl_FragColor=c;
    #include <colorspace_fragment>
    }` });
let fluff = null; const fluffTex = () => { // vatos kuokštas: daug plonų plaušelių
  if (fluff) return fluff; const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = 128; g.lineCap = 'round';
  for (let i = 0; i < 260; i++) { const a = hash(i, 1) * 6.28, r = Math.sqrt(hash(i, 2)) * 44, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, b = a + 1.2 + hash(i, 3), l = 8 + hash(i, 4) * 16; g.strokeStyle = `rgba(255,255,255,${.05 + (1 - r / 46) * .16})`; g.lineWidth = 2 + hash(i, 5) * 6; g.beginPath(); g.moveTo(x - Math.cos(b) * l * .5, y - Math.sin(b) * l * .5); g.quadraticCurveTo(x + Math.cos(b + 1.5) * 5, y + Math.sin(b + 1.5) * 5, x + Math.cos(b) * l * .5, y + Math.sin(b) * l * .5); g.stroke(); }
  return fluff = new T.CanvasTexture(cv);
};
const inst = (base, A, B, mat) => { const g = new T.InstancedBufferGeometry(); g.index = base.index && base.index.clone(); g.setAttribute('position', base.attributes.position.clone()); /* savo kopija – dispose() nepaliečia kitų debesų */ g.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('b', new T.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4; const m = new T.Mesh(g, mat); return m; };
const [BALL, NEAR, FAR] = (LOW ? [2, 4, 1] : [4, 8, 2]).map(n => new T.IcosahedronGeometry(1, n)), /* arti kameros – tankesnis, kad kraštai nebūtų kampuoti */ QUAD = new T.PlaneGeometry(1, 1);

P.cloudCells = function (id) { // langeliai, kuriuos dengia; namų pakraštys – prie artimiausios teritorijos
  const c = this.c; if (c.Z[id].island) return this.terr.cellsOf(id); if (!this.czone) { const by = this.czone = {}, H = c.HC.map(([x, y]) => [x, y, c.zoneAt(x, y)]).filter(q => q[2]); for (const [x, y, z] of H) (by[z] = by[z] || []).push([x, y]); for (const e of this.terr.xl) if (e[2] === 'home') { let b = 1e9, z = null; for (const q of H) { const d = (q[0] - e[0]) ** 2 + (q[1] - e[1]) ** 2; if (d < b) { b = d; z = q[2]; } } if (b < 40) by[z].push([e[0], e[1]]); } } return this.czone[id] || [];
};
P.cloudMake = function (id) {
  const L = this.cloudCells(id), S = new Set(L.map(q => q[0] + ',' + q[1])), has = (x, y) => S.has(x + ',' + y), A = [], B = [], C = [], D = [], n = L.length; if (!n) return null; const mx = L.reduce((s, q) => s + q[0] + .5, 0) / n, my = L.reduce((s, q) => s + q[1] + .5, 0) / n, far = Math.max(1, ...L.map(q => Math.hypot(q[0] + .5 - mx, q[1] + .5 - my))); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of L) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); let e = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (!has(x + i, y + j)) e++; const u = hash(x * 3, y * 5), v = hash(x * 7, y + 2), w = noise(x * .33 + 5, y * .33 + 9), d = Math.hypot(x + .5 - mx, y + .5 - my) / far; // e – kiek kaimynų trūksta (kraštas)
    if (!e && (((x % 2) + 2) % 2 || ((y % 2) + 2) % 2) && u < .72) { if (u < .12) { C.push(x + .5, 2 + w, y + .5, .3); D.push(u * 9, 0, d, 1); } continue; } // viduje – rečiau, bet dideli kamuoliai
    const r = e ? .82 + u * .28 : 1.25 + w * .5 + v * .35, q = e ? .15 : .6, h = this.terr.height(x + .5, y + .5) + r * .4 + (e ? 0 : w * .9 + v * .5), hue = (noise(x * .21 + 30, y * .21 + 4) * 1.5 + u * .25 - .3 + 1) % 1, X = x + .5 + (u - .5) * q, Y = y + .5 + (v - .5) * q; A.push(X, h, Y, r); B.push(u * 6 + v * 3, hue, d, 0);
    for (let k = 0; k < (LOW ? 1 : 2); k++) if (hash(x + k * 9, y * 3) < .75) { C.push(X + (hash(x, y + k * 5) - .5) * r, h + r * (.2 + k * .35), Y + (hash(y, x + k * 7) - .5) * r, r * (.95 + k * .2)); D.push(v * 5 + u + k * .4, hue, d, 0); } if (v < .1) { C.push(X, h + r, Y, .3); D.push(v * 60, 0, d, 1); }
    if (!e) for (let k = 0; k < (LOW ? 2 : 4); k++) { const f = u * 6.28 + k * (LOW ? 3 : 1.6), z = .42 + hash(x * 5 + k, y * 9) * .22; A.push(X + Math.cos(f) * r * .72, h + r * (.2 + hash(x + k, y) * .42), Y + Math.sin(f) * r * .72, r * z); B.push(u * 9 + k * 2.1, (hue + .9 + hash(k, x + y) * .2) % 1, d, 0); } // maži kamuoliukai ant didelių – kaip vasaros debesis
  }
  for (const [x, y] of L) if (hash(x * 11, y * 13) < 1 / 22) { C.push(x + .5, this.terr.height(x + .5, y + .5) + .9, y + .5, 1.1 + hash(x, y) * .7); D.push(hash(y, x) * 9, hash(x, y), .3, 2); } // saulės spinduliai pro debesis
  if (n > 60) { C.push(mx, .6, my, Math.min(5.2, far * .72)); D.push(0, 0, 0, 3); } // vaivorykštė virš salos
  const mid = new T.Vector2(mx, my), u = uni(mid), g = new T.Group(), a = inst(BALL, A, B, puffMat(u)), fine = inst(NEAR, A, B, a.material).geometry, wide = inst(FAR, A, B, a.material).geometry, b = inst(QUAD, C, D, wispMat(u)); u.map.value = fluffTex(); const sp = new T.Sphere(new T.Vector3((x0 + x1 + 1) / 2, 1, (y0 + y1 + 1) / 2), Math.hypot(x1 - x0 + 3, y1 - y0 + 3) / 2 + 5); a.geometry.boundingSphere = fine.boundingSphere = wide.boundingSphere = sp; b.geometry.boundingSphere = sp; b.renderOrder = 4; g.add(a, b); g.name = 'debesys_' + id; this.scene.add(g); return { id, g, u, a, sp, geo: [a.geometry, fine, wide], n: 0 };
};
P.cloudDrop = function (o) { this.scene.remove(o.g); for (const q of o.geo) q.dispose(); for (const m of o.g.children) { m.geometry.dispose(); m.material.dispose(); } delete this.cots[o.id]; };
P.cloudHold = function (id) { const k = this.kino, q = this.kq; return !!(this.rv && this.rv.I.id === id && this.rv.t < 6.4 || k && k.id === 'zona' && k.zone === id && !k.out && k.t < 1.5 || q && q[1].id === id); }; // scena dar neatėjo iki prasisklaidymo
P.cloudStep = function (dt) {
  const c = this.c, s = c.s, M = this.cots || (this.cots = {}); time.value = this.t % 3600;
  for (const z of [...c.D.zones.zones, ...c.ISL]) { let o = M[z.id];
    if (o) { const d = this.cm.position.distanceTo(o.sp.center) - o.sp.radius; o.a.geometry = o.geo[d < (o.a.geometry === o.geo[1] ? 11 : 8) ? 1 : d > (o.a.geometry === o.geo[2] ? 36 : 42) ? 2 : 0]; }
    if (!s.zones[z.id]) { if (o && o.n) { this.cloudDrop(o); o = null; } if (!o) { o = this.cloudMake(z.id); if (o) M[z.id] = o; } }
    else if (o) { if (!this.anim) { this.cloudDrop(o); continue; } if (this.cloudHold(z.id)) continue; o.n += dt / CLEAR; o.u.go.value = Math.min(1, o.n); if (o.n >= 1) this.cloudDrop(o); } }
};
const tp = P.tap; P.tap = function (sx, sy) { const g = this.ground(sx, sy); tap.value.set(g.x, g.y, this.t % 3600); tp.call(this, sx, sy); };
