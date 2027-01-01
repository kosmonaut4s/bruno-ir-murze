// Tūriniai debesys virš visų dar neatvertų salų ir sodo teritorijų: kiekvienas kamuolys – apskaičiuotas debesies tūris su šviesa iš 6 pusių (tools/debesys_turis.py), todėl saulė juos apšviečia iš bet kurios kameros. Banguoja, subanguoja palietus; atvėrus prasisklaido (sceną rodo kino3d.js). Tik vaizdas.
import * as T from 'three';
import { noise, hash } from './terrain3d.js';
const P = window.SodasWorld.prototype, LOW = matchMedia('(pointer:coarse)').matches, CLEAR = 4.2; // CLEAR – per kiek sekundžių prasisklaido
P.isles = function () { return this.isl || (this.isl = this.c.ISL.slice()); }; // 3D matosi visos salos – ir tos, kurios dar laukia (kamera jas pasiekia)

const tex = n => { const x = new T.TextureLoader().load('assets3d/materials/' + n + '.webp'); x.generateMipmaps = true; x.premultiplyAlpha = false; return x; }, relief = tex('debesis'), LA = tex('debesys_a'), LB = tex('debesys_b'); relief.wrapS = relief.wrapT = T.RepeatWrapping; LA.anisotropy = LB.anisotropy = LOW ? 1 : 4; LA.flipY = LB.flipY = false; // debesis.webp – sklandus triukšmas kraštams banguoti
const time = { value: 0 }, tap = { value: new T.Vector3(0, 0, -99) };
const look = new T.Vector3(), SUN = new T.Vector3(.5, .72, .42).normalize();
// a: vieta ir spindulys; b: fazė, spalva, atstumas nuo vidurio (0–1), rūšis (sprite: 1 – žiburėlis, 2 – saulės spindulys, 3 – vaivorykštė). go: 0 – uždengta, 1 – išsisklaidę
const MOVE = `attribute vec4 a, b; uniform float t, go; uniform vec2 mid; uniform vec3 tap; varying float hue, gone;
  vec4 place(){ vec3 c=a.xyz; float r=a.w, k=clamp(go*1.75-b.z*.75,0.,1.), e=k*k*(3.-2.*k); c.x+=sin(t*.31+b.x)*.13; c.z+=cos(t*.27+b.x*1.7)*.13; c.y+=sin(t*.62+b.x*2.3)*.09; r*=1.+.045*sin(t*.85+b.x*3.1);
    float q=t-tap.z, d=distance(c.xz,tap.xy); if(q<2.5){ float w=exp(-q*1.8)*exp(-d*.45)*sin(q*9.-d*2.2); c.y+=w*.35; r*=1.+w*.22; }
    vec2 o=c.xz-mid; float an=e*.8, l=length(o)+.4; c.xz=mid+mat2(cos(an),sin(an),-sin(an),cos(an))*o+o/l*e*4.5; c.y+=e*3.4; r*=(1.+.35*sin(k*3.1416))*(1.-.45*e)*step(k,.999); hue=b.y; gone=e; return vec4(c,r); }`;
const PASTEL = `vec3 pastel(float h){ vec3 p=vec3(1.,.66,.82),w=vec3(1.,.90,.95),v=vec3(.84,.76,1.),s=vec3(.70,.89,1.),c=h<.4?mix(p,w,h/.4):h<.7?mix(w,v,(h-.4)/.3):mix(v,s,(h-.7)/.3); return c*c; }`;
const uni = mid => ({ t: time, tap, go: { value: 0 }, mid: { value: mid }, rel: { value: relief }, la: { value: LA }, lb: { value: LB }, sun: { value: SUN } });
const puffMat = u => new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
  vertexShader: `${MOVE} uniform vec3 sun; varying vec2 q, cell, wp; varying vec3 L; varying float ph, near; void main(){ vec4 c=place(); ph=b.x; float R=c.w*1.32, an=sin(b.x*5.1)*.38+sin(t*.16+b.x)*.05+gone*sin(b.x*9.)*1.2, fl=fract(b.x*3.7)<.5?-1.:1.; vec2 k=position.xy*2.; q=vec2(k.x*fl,-k.y)*.5+.5; float id=floor(fract(b.x*1.37)*8.); cell=vec2(mod(id,4.),floor(id/4.));
    mat2 M=mat2(cos(an),sin(an),-sin(an),cos(an)); vec4 p=viewMatrix*vec4(c.xyz,1.); float D=-p.z; near=smoothstep(1.2,4.5,D); p.xy+=M*k*R; p.xyz*=1.-min(.5,R*.75/max(D,.1)); wp=c.xz+k*R*.7; // arčiau kameros, tas pats vaizdas – žemė debesies neperkerta
    vec3 s=normalize((viewMatrix*vec4(sun,0.)).xyz+vec3(-.45,.35,-.35)); s.xy=s.xy*M; s.x*=fl; L=s; gl_Position=projectionMatrix*p; }`,
  fragmentShader: `${PASTEL} uniform sampler2D rel, la, lb; uniform float t; varying vec2 q, cell, wp; varying vec3 L; varying float hue, gone, ph, near;
    void main(){ vec3 w=texture2D(rel,q*.55+vec2(ph*.37+t*.006,ph*.71-t*.004)).rgb; vec2 v=clamp(q+(w.rg-.5)*(.07+gone*.25),.004,.996), uv=(cell+v)*vec2(.25,.5); vec4 A=texture2D(la,uv), B=texture2D(lb,uv);
    float al=A.a*near*smoothstep(gone*1.3-.3,gone*1.3,B.a*.65+w.b*.5); if(al<.012) discard;
    vec3 P=max(L,0.), N=max(-L,0.); P*=P; N*=N; float l=P.x*A.r+N.x*A.g+P.y*A.b+N.y*B.r+P.z*B.g+N.z*B.b, k=smoothstep(.2,.7,l); vec3 p=pastel(hue);
    vec3 c=mix(mix(vec3(.30,.27,.60),p*vec3(.52,.44,.86),.6),mix(p,vec3(1.,.95,.89),.42)*.95,k); c=mix(c,vec3(1.,.985,.95),smoothstep(.56,.86,l)*.6);
    c+=(1.-B.a)*A.b*vec3(1.,.80,.55)*.16; // ploni kraštai praleidžia saulę
    float s=sin(wp.x*.42+wp.y*.27-t*.55)*sin(wp.x*.19-wp.y*.36+t*.31); c+=smoothstep(.45,.95,s)*(.3+.7*k)*vec3(.20,.14,.05); // saulės dėmės slenka per debesis
    float g=pow(max(0.,sin(t*.42+ph*5.)),28.); c+=g*B.a*(1.-k*.6)*vec3(1.,.58,.40)*.9; // švytėjimas iš vidaus
    gl_FragColor=vec4(min(c,1.),al);
    #include <colorspace_fragment>
    }` });
const wispMat = u => new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
  vertexShader: `${MOVE} varying vec2 u; varying float al, star; void main(){ vec4 c=place(); if(b.w>1.5){ star=b.w; hue=b.y; vec2 q=position.xy+.5; u=q; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])), w; if(b.w<2.5){ al=(.35+.65*pow(.5+.5*sin(t*.4+b.x*4.),2.))*(1.-gone); w=vec3(a.x,a.y,a.z)+r*((q.x-.5)*a.w*(.55+q.y*.9)+q.y*1.3+sin(t*.2+b.x)*.3)+vec3(0.,q.y*a.w*4.2,0.); } else { al=(.62+.2*sin(t*.5))*(1.-smoothstep(.0,.5,gone)); w=a.xyz+r*(q.x-.5)*2.*a.w+vec3(0.,q.y*a.w*1.02,0.); } gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); return; } float life=fract(t*(b.w>.5?.23:.055)+b.x), tw=sin(life*3.1416); u=position.xy+.5; star=b.w; al=b.w>.5?pow(tw,3.):tw*.72; al*=1.-smoothstep(.75,1.,gone); if(b.w<.5) c.y+=life*.6; float r=b.w>.5?.3*(1.+gone*2.5)*tw*step(.001,1.-gone):max(c.w,.5*gone*(1.-gone)*4.)*2.1; vec4 p=viewMatrix*vec4(c.xyz,1.); float q=b.x*6.3+t*.08; vec2 k=mat2(cos(q),sin(q),-sin(q),cos(q))*position.xy; p.xy+=(b.w>.5?position.xy:k)*r; p.z+=c.w*.7; gl_Position=projectionMatrix*p; }`,
  fragmentShader: `${PASTEL} varying vec2 u; varying float al, star, hue, gone; void main(){ vec4 c; if(star>2.5){ vec2 p=vec2(u.x*2.-1.,u.y*1.02); float r=length(p), k=(r-.8)/.18; if(k<0.||k>1.) discard; vec3 w=clamp(abs(mod((1.-k)*.82*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); c=vec4(mix(vec3(1.),w,.62),al*sin(k*3.1416)*smoothstep(0.,.3,u.y)); } else if(star>1.5){ float x=1.-abs(u.x*2.-1.); c=vec4(1.,.9,.62,al*.5*x*x*(.7+.3*sin(u.x*21.+hue*9.))*smoothstep(0.,.12,u.y)*pow(1.-u.y,1.4)); } else if(star>.5){ vec2 p=abs(u-.5)*2.; float s=max(0.,1.-length(p))*.6+max(0.,.06/(p.x*p.y*9.+.05)-.12)*max(0.,1.-length(p)); c=vec4(1.,.97,.8,clamp(s,0.,1.)*al); } else discard; gl_FragColor=c;
    #include <colorspace_fragment>
    }` });
const inst = (base, A, B, mat) => { const g = new T.InstancedBufferGeometry(); g.index = base.index && base.index.clone(); g.setAttribute('position', base.attributes.position.clone()); /* savo kopija – dispose() nepaliečia kitų debesų */ g.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('b', new T.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4; const m = new T.Mesh(g, mat); return m; };
const QUAD = new T.PlaneGeometry(1, 1);

P.cloudCells = function (id) { // langeliai, kuriuos dengia; namų pakraštys – prie artimiausios teritorijos
  const c = this.c; if (c.Z[id].island) return this.terr.cellsOf(id); if (!this.czone) { const by = this.czone = {}, H = c.HC.map(([x, y]) => [x, y, c.zoneAt(x, y)]).filter(q => q[2]); for (const [x, y, z] of H) (by[z] = by[z] || []).push([x, y]); for (const e of this.terr.xl) if (e[2] === 'home') { let b = 1e9, z = null; for (const q of H) { const d = (q[0] - e[0]) ** 2 + (q[1] - e[1]) ** 2; if (d < b) { b = d; z = q[2]; } } if (b < 40) by[z].push([e[0], e[1]]); } } return this.czone[id] || [];
};
P.cloudMake = function (id) {
  const L = this.cloudCells(id), S = new Set(L.map(q => q[0] + ',' + q[1])), has = (x, y) => S.has(x + ',' + y), A = [], B = [], C = [], D = [], n = L.length; if (!n) return null; const mx = L.reduce((s, q) => s + q[0] + .5, 0) / n, my = L.reduce((s, q) => s + q[1] + .5, 0) / n, far = Math.max(1, ...L.map(q => Math.hypot(q[0] + .5 - mx, q[1] + .5 - my))); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of L) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); let e = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (!has(x + i, y + j)) e++; const u = hash(x * 3, y * 5), v = hash(x * 7, y + 2), w = noise(x * .33 + 5, y * .33 + 9), d = Math.hypot(x + .5 - mx, y + .5 - my) / far; // e – kiek kaimynų trūksta (kraštas)
    if (u < .05) { C.push(x + .5, 2 + w + this.terr.up(x, y), y + .5, .3); D.push(u * 190, 0, d, 1); }
    if (((x % 2) + 2) % 2 !== ((y % 2) + 2) % 2 && !(e > 2)) continue; // šachmatais – kamuoliai dideli ir persidengia
    const r = e ? 1.35 + u * .35 : 1.75 + w * .55 + v * .35, h = this.terr.height(x + .5, y + .5) + (e ? .42 : .75) + (e ? u * .25 : w * 1.1 + v * .5), hue = (noise(x * .21 + 30, y * .21 + 4) * 1.5 + u * .25 - .3 + 1) % 1; A.push(x + .5 + (u - .5) * .6, h, y + .5 + (v - .5) * .6, r); B.push(u * 6 + v * 3, hue, d, 0);
    if (!e && u > .55) { A.push(x + .5 + (v - .5) * 1.6, h + r * .55, y + .5 + (u - .77) * 3, r * .62); B.push(u * 9 + v * 5, (hue + .93) % 1, d, 0); } // bokšteliai – kaip vasaros debesis
  }
  for (const [x, y] of L) if (hash(x * 11, y * 13) < 1 / 22) { C.push(x + .5, this.terr.height(x + .5, y + .5) + .9, y + .5, 1.1 + hash(x, y) * .7); D.push(hash(y, x) * 9, hash(x, y), .3, 2); } // saulės spinduliai pro debesis
  if (n > 60) { C.push(mx, .6 + this.terr.up(mx, my), my, Math.min(5.2, far * .72)); D.push(0, 0, 0, 3); } // vaivorykštė virš salos
  const mid = new T.Vector2(mx, my), u = uni(mid), g = new T.Group(), a = inst(QUAD, A, B, puffMat(u)), b = inst(QUAD, C, D, wispMat(u)), sp = new T.Sphere(new T.Vector3((x0 + x1 + 1) / 2, 1 + this.terr.up(...L[0]), (y0 + y1 + 1) / 2), Math.hypot(x1 - x0 + 3, y1 - y0 + 3) / 2 + 5);
  for (const m of [a, b]) { m.position.copy(sp.center); m.geometry.boundingSphere = new T.Sphere(new T.Vector3(), sp.radius); } /* šeideris vietos nenaudoja – ji tik piešimo eilei tarp debesų */ a.renderOrder = 2; /* virš vandens */ b.renderOrder = 4; g.add(a, b); g.name = 'debesys_' + id; this.scene.add(g); return { id, g, u, a, sp, A, B, n: 0 };
};
const ord = (o, f) => { // kamuoliai piešiami nuo tolimiausio; f – kameros žvilgsnis
  const n = o.A.length / 4, d = i => o.A[i * 4] * f.x + o.A[i * 4 + 1] * f.y + o.A[i * 4 + 2] * f.z, L = Array.from({ length: n }, (_, i) => [i, d(i)]).sort((a, b) => b[1] - a[1]), a = o.a.geometry.attributes.a, b = o.a.geometry.attributes.b;
  L.forEach(([i], k) => { for (let j = 0; j < 4; j++) { a.array[k * 4 + j] = o.A[i * 4 + j]; b.array[k * 4 + j] = o.B[i * 4 + j]; } }); a.needsUpdate = b.needsUpdate = true; o.f = f.clone();
};
P.cloudDrop = function (o) { this.scene.remove(o.g); for (const m of o.g.children) { m.geometry.dispose(); m.material.dispose(); } delete this.cots[o.id]; };
P.cloudHold = function (id) { const k = this.kino, q = this.kq; return !!(this.rv && this.rv.I.id === id && this.rv.t < 6.4 || k && k.id === 'zona' && k.zone === id && !k.out && k.t < 1.5 || q && q[1].id === id); }; // scena dar neatėjo iki prasisklaidymo
P.cloudStep = function (dt) {
  const c = this.c, s = c.s, M = this.cots || (this.cots = {}); time.value = this.t % 3600; const f = this.cm.getWorldDirection(look);
  for (const z of [...c.D.zones.zones, ...c.ISL]) { let o = M[z.id];
    if (o && (!o.f || o.f.dot(f) < .996)) ord(o, f);
    if (!s.zones[z.id]) { if (o && o.n) { this.cloudDrop(o); o = null; } if (!o) { o = this.cloudMake(z.id); if (o) ord(M[z.id] = o, f); } }
    else if (o) { if (!this.anim) { this.cloudDrop(o); continue; } if (this.cloudHold(z.id)) continue; o.n += dt / CLEAR; o.u.go.value = Math.min(1, o.n); if (o.n >= 1) this.cloudDrop(o); } }
};
const tp = P.tap; P.tap = function (sx, sy) { const g = this.ground(sx, sy); tap.value.set(g.x, g.y, this.t % 3600); tp.call(this, sx, sy); };
