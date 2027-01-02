// Dangus: viso ekrano fonas už salų – debesų jūra apačioje, horizontas ir saulė viršuje. Kiekvienam orui – savas; pereina per kelias sekundes.
// Debesų raštas (sunkus triukšmas) nupiešiamas vieną kartą į tekstūrą, todėl kadre lieka tik keli tekstūros skaitymai – telefonas nekaista.
import * as T from 'three';
import { time } from './mat3d.js';
const P = window.SodasWorld.prototype, LOW = matchMedia('(pointer:coarse)').matches, N = LOW ? 512 : 1024, SUN = new T.Vector3(17, 15, -7).normalize();
// top – viršus, hor – horizontas ir migla, deep – jūra apačioje, lit – saulėta debesų pusė, sh – šešėlinė; cov – kiek debesų, sp – vėjas, st – ištempimas, sun, bow – vaivorykštė, sea – jūros blizgesys, star – žvaigždelės
const SKY = {
  saule: { top: '#1f86e6', hor: '#d9f4ff', deep: '#12a0d6', lit: '#fffdf6', sh: '#8fbdf0', cov: .58, sp: 1, st: 1, sun: 1, bow: 0, sea: 1, star: 0 },
  debesuota: { top: '#7a9be6', hor: '#ffd9bd', deep: '#7a7fd8', lit: '#ffe9d2', sh: '#a287d2', cov: .86, sp: .7, st: 1, sun: .45, bow: 0, sea: .2, star: 0 },
  lietus: { top: '#5f86ae', hor: '#dcebf2', deep: '#3f7f9c', lit: '#dfeaf3', sh: '#6786ad', cov: .74, sp: 1.6, st: .8, sun: 0, bow: 1, sea: .25, star: 0 },
  vejas: { top: '#0b9fc4', hor: '#fbffd6', deep: '#10b7a0', lit: '#ffffff', sh: '#6cc3dc', cov: .64, sp: 5, st: .55, sun: .6, bow: 0, sea: .8, star: 0 }
};
const COL = ['top', 'hor', 'deep', 'lit', 'sh'], NUM = ['cov', 'sun', 'bow', 'sea', 'star', 'st'], hex = c => { const n = parseInt(c.slice(1), 16); return new T.Vector3(n >> 16, n >> 8 & 255, n & 255).divideScalar(255); };
const PAL = {}, pal = (id, q) => PAL[id + (q || '')] || (PAL[id + (q || '')] = (() => { const o = {}, s = SKY[id] || SKY.saule; for (const c of COL) o[c] = hex(s[c]); for (const n of NUM) o[n] = s[n]; o.sp = s.sp;
  if (q) { const W = new T.Vector3(1, 1, 1), [a, b, c] = q.map(hex); o.top = a; o.hor = c; o.deep = a.clone().lerp(b, .55); o.lit = c.clone().lerp(W, .6); o.sh = b.clone().lerp(a, .25).lerp(W, .25); o.sea = .3; } return o; })());
const QUAD = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }';
const BAKE = `precision highp float; varying vec2 v; uniform vec2 px;
  vec2 h22(vec2 p,float n){ p=mod(p,n); vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
  float vn(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h22(i,n).x,h22(i+vec2(1,0),n).x,f.x),mix(h22(i+vec2(0,1),n).x,h22(i+vec2(1,1),n).x,f.x),f.y); }
  float wo(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p); float d=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),o=g+h22(i+g,n)-f; d=min(d,dot(o,o)); } return 1.-min(1.,sqrt(d)); }
  float H(vec2 p){ vec2 q=p+.02*vec2(vn(p,9.),vn(p+.37,9.)); float b=vn(p,4.)*.6+vn(p+.5,8.)*.4; float c=wo(q,7.)*.5+wo(q+.3,15.)*.27+wo(q+.7,31.)*.15+wo(q+.1,63.)*.08; return clamp(b*.85+c*.75-.32,0.,1.); }
  void main(){ float h=H(v),l=0.; for(int i=1;i<5;i++){ float k=float(i); l+=max(0.,H(v+vec2(.0062,.0044)*k)-h)/k; } gl_FragColor=vec4(h,clamp(1.-l*2.1,0.,1.),vn(v,48.)*.5+vn(v,96.)*.5,vn(v,3.)*.6+vn(v,6.)*.4); }`;
const FRAG = `precision highp float; varying vec2 v; uniform sampler2D m; uniform vec3 c0,cx,cy,cp,L,top,hor,deep,lit,sh; uniform float px,t,w,cov,sun,bow,sea,star,st;
  vec4 lay(vec3 d,float y,float sc,vec2 off,float cv){ // debesų sluoksnis aukštyje y: spalva ir tankis
    float k=(y-cp.y)/d.y; vec2 p=(cp.xz+d.xz*k)/sc; p=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8)*vec2(st,1.)+off; vec4 a=texture2D(m,p), b=texture2D(m,p*2.7+off*.6+.3);
    float h=a.r+(b.r-.42)*.34+(a.a-.5)*.42, e=1.02-cv*.72, q=smoothstep(e,e+.09,h), up=smoothstep(e,e+.42,h), l=smoothstep(.12,.95,a.g*.62+b.g*.38); vec3 c=mix(sh*.93,sh,up); c=mix(c,lit,clamp(l*(.38+.95*up),0.,1.)); c+=.10*smoothstep(.72,1.,l)*up; return vec4(c,q*exp(-k*k/9e5)); }
  float hgt(vec2 p,float ld){ vec4 a=textureLod(m,p,ld), b=textureLod(m,p*3.1+.3,ld+1.63); float e=1.-cov*.7; float h=clamp((a.r+(a.a-.5)*.45+(b.r-.42)*.22-e)/.42,0.,1.); return h*(2.-h); }
  vec4 vat(vec3 d,vec2 W){ // debesų jūra su tikru tūriu: spindulys žingsniais ieško vatos paviršiaus tarp aukščių TOP ir BOT
    const float TOP=-36., BOT=-52., SC=230.; float ka=max(0.,(TOP-cp.y)/d.y), kb=(BOT-cp.y)/d.y, ld=log2(max(1.,kb*px/SC*float(${N})/max(.35,-d.y)))+.3, n=1., h=0., pn=1., ph=0.; mat2 R=mat2(.8,.6,-.6,.8); vec2 s2=vec2(st,1.), p; bool hit=false; float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); // pradžia kiekvienam taškui kitokia – tolumoje nesimato laiptelių
    for(int i=0;i<${LOW ? 9 : 20};i++){ n=1.-(float(i)+.15+.7*jt)/${LOW ? '9.' : '20.'}; p=R*((cp.xz+d.xz*mix(kb,ka,n))/SC)*s2+W; h=hgt(p,ld); if(h>=n){ hit=true; break; } pn=n; ph=h; }
    if(!hit&&h<.02) return vec4(0.); if(hit){ float lo=n; for(int i=0;i<3;i++){ n=(pn+lo)*.5; h=hgt(R*((cp.xz+d.xz*mix(kb,ka,n))/SC)*s2+W,ld); if(h>=n) lo=n; else pn=n; } n=(pn+lo)*.5; p=R*((cp.xz+d.xz*mix(kb,ka,n))/SC)*s2+W; h=hgt(p,ld); }
    vec2 q=normalize(R*L.xz)*s2; float s1=hgt(p+q*.018,ld), s3=hgt(p+q*.05,ld+.5), b=textureLod(m,p*3.1+.3,ld+1.).g, l=clamp(.62+(h-s1)*2.6-max(0.,s3-h)*1.1,0.,1.)*mix(.7,1.,b); vec3 c=mix(sh*mix(.86,1.,h),lit,clamp(l*(.45+.75*h),0.,1.)); c+=.12*smoothstep(.75,1.,l*h); return vec4(c,smoothstep(.02,.16,h)); }
  void main(){ vec3 d=normalize(c0+cx*(v.x*2.-1.)+cy*(v.y*2.-1.)), c; float s=max(0.,dot(d,L)); vec2 W=vec2(w,w*.35);
    if(d.y<-.004){ float k=(-160.-cp.y)/d.y; vec2 p=cp.xz+d.xz*k; float hz=exp(-k/900.);
      vec4 I=texture2D(m,p/760.+.13), J=texture2D(m,p/150.); float is=I.a*.8+I.r*.35+J.r*.16; c=mix(deep,top,.25+.35*I.a); c=mix(c,vec3(.42,.93,.88),sea*.75*smoothstep(.72,.9,is)); c=mix(c,vec3(1.,.93,.72),sea*smoothstep(.89,.905,is)); c=mix(c,mix(vec3(.30,.62,.24),vec3(.58,.80,.34),J.g),sea*smoothstep(.925,.945,is)); float wat=1.-smoothstep(.88,.9,is); c=mix(hor,c,hz); // jūra su salelėmis apačioje
       vec4 g=texture2D(m,p/70.+W*2.); float gl=texture2D(m,p/23.-W*3.).b*g.b; c+=sea*wat*hz*(smoothstep(.34,.62,gl)*.55+g.a*.06)*mix(vec3(1.),lit,.5);
      vec4 A=lay(d,-120.,330.,W*.6+.2,cov*.92); c=mix(c,mix(A.rgb,mix(deep,hor,.5),.38),A.a*.75);
      vec4 B=vat(d,W); float under=lay(d,-60.,170.,W+vec2(-.03,.022),cov*.95).a; c=mix(c,c*mix(deep,vec3(1.),.45),.42*under*(1.-B.a)); c=mix(c,B.rgb,B.a*.96);
      c=mix(c,hor,smoothstep(-.16,-.004,d.y)*.85);
    } else { float e=sqrt(clamp(d.y,0.,1.)); c=mix(hor,top,smoothstep(.0,.8,e)); float a=atan(d.x,d.z)/6.28318; vec4 f=texture2D(m,vec2(a*3.+w*.15,d.y*1.5+.12)),g=texture2D(m,vec2(a*8.+w*.2,d.y*4.)); float h=f.r*.8+g.r*.3+f.a*.35, q=smoothstep(.62,.8,h+cov*.35-d.y*1.7); c=mix(c,mix(sh,lit,clamp(.25+f.g*f.g*.9,0.,1.)),q*.95); if(d.y>.12){ vec4 C=lay(d,260.,900.,W*.5,cov*.6); c=mix(c,lit,C.a*.5*smoothstep(.12,.35,d.y)); }
      float ab=d.y-.2-.09*sin(a*19.+t*.05)-.05*sin(a*43.-t*.08), ar=texture2D(m,vec2(a*9.+t*.003,.21)).b*.6+texture2D(m,vec2(a*23.-t*.005,.63)).b*.4; c=mix(c,mix(vec3(.45,1.,.82),vec3(.86,.6,1.),smoothstep(.02,.3,ab)),.62*smoothstep(0.,.05,ab)*smoothstep(.42,.06,ab)*smoothstep(.3,.68,ar)); } // pašvaistė
    float ang=atan(dot(d,normalize(cross(L,vec3(0.,1.,0.)))),d.y-L.y*s); c+=sun*(pow(s,6.)*.16+pow(s,60.)*.35+smoothstep(.9985,.9993,s))*vec3(1.,.9,.62); c+=sun*.10*pow(s,2.5)*texture2D(m,vec2(ang*.35,t*.004)).a*vec3(1.,.88,.6);
    if(bow>0.){ float r=(acos(clamp(dot(d,-L),-1.,1.))-.62)/.085; if(r>0.&&r<1.){ vec3 b=clamp(abs(mod((1.-r)*4.7+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); c=mix(c,b*.62+c*.62,bow*.5*smoothstep(0.,.22,r)*smoothstep(1.,.78,r)); } }
    if(star>0.){ float z=texture2D(m,vec2(atan(d.x,d.z)*1.9,d.y*3.1)*2.3).b; c+=star*smoothstep(.74,.8,z)*(.6+.4*sin(t*2.+z*400.)); }
    gl_FragColor=vec4(min(c,1.),1.); }`;
P.skyInit = function () {
  const rt = new T.WebGLRenderTarget(N, N, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: LOW ? 2 : 8 }), geo = new T.PlaneGeometry(2, 2), b = new T.ShaderMaterial({ uniforms: { px: { value: 1 / N } }, vertexShader: QUAD, fragmentShader: BAKE, depthTest: false }), sc = new T.Scene(), q = new T.Mesh(geo, b); q.frustumCulled = false; sc.add(q);
  const old = this.gl.getRenderTarget(); this.gl.setRenderTarget(rt); this.gl.render(sc, this.cm); this.gl.setRenderTarget(old); b.dispose();
  const a = pal('saule'), u = { m: { value: rt.texture }, t: time, px: { value: .001 }, w: { value: 0 }, L: { value: SUN } }; for (const n of ['c0', 'cx', 'cy', 'cp']) u[n] = { value: new T.Vector3() }; for (const n of COL) u[n] = { value: a[n].clone() }; for (const n of NUM) u[n] = { value: a[n] };
  const mat = new T.ShaderMaterial({ uniforms: u, vertexShader: QUAD, fragmentShader: FRAG, depthWrite: false }); let m = new T.Mesh(geo, mat); m.frustumCulled = false;
  if (LOW) { // telefone dangus piešiamas puse raiškos į atskirą paveikslą, o kai kamera stovi – tik kas trečią kadrą
    const s2 = new T.Scene(), r2 = new T.WebGLRenderTarget(4, 4, { depthBuffer: false }), sz = new T.Vector2(), last = new T.Vector3(), la = new T.Vector3(); let n = 0; s2.add(m); mat.depthTest = false; m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: { s: { value: r2.texture } }, vertexShader: QUAD, fragmentShader: 'precision highp float; varying vec2 v; uniform sampler2D s; void main(){ gl_FragColor=vec4(texture2D(s,v).rgb,1.); }', depthWrite: false })); m.frustumCulled = false;
    m.onBeforeRender = (gl, sc, cam) => { gl.getDrawingBufferSize(sz); const w = Math.max(2, sz.x >> 1), h = Math.max(2, sz.y >> 1), ch = r2.width !== w || r2.height !== h; if (ch) r2.setSize(w, h); if (!ch && n++ % 3 && last.equals(u.cp.value) && la.equals(u.c0.value)) return; last.copy(u.cp.value); la.copy(u.c0.value); const o = gl.getRenderTarget(), a = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; gl.setRenderTarget(r2); gl.render(s2, cam); gl.setRenderTarget(o); gl.shadowMap.autoUpdate = a; };
  }
  m.renderOrder = 100; m.name = 'dangus'; this.scene.add(m); // po visų nepermatomų daiktų – spalvinami tik neuždengti taškai
  return this.sky3 = { m, u, sp: 1 };
};
P.skyStep = function (dt) {
  const S = this.sky3 || this.skyInit(), u = S.u, w = this.c.weather(), th = this.c.skinTheme && !this.c.nbId && this.c.skinTheme(), L = th ? { id: th } : this.c.look && this.c.look('isl'), q = L && P.lookSky ? P.lookSky(L.id) : null, a = pal(w.id, q), k = S.on ? 1 - Math.exp(-dt * 1.3) : 1; S.on = 1;
  for (const n of COL) u[n].value.lerp(a[n], k); for (const n of NUM) u[n].value += ((n === 'star' ? (L && L.id === 'space' ? .9 : 0) : a[n]) - u[n].value) * k; S.sp += (a.sp - S.sp) * k; if (this.anim) u.w.value = (u.w.value + dt * S.sp * .0016) % 1000;
  const h = u.hor.value; this.scene.fog.color.setRGB(h.x, h.y, h.z, T.SRGBColorSpace);
};
const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3();
const am = P.aim; P.aim = function () { // fono spinduliai – iš tos pačios kameros
  am.call(this); const S = this.sky3; if (!S) return; const c = this.cm, h = Math.tan(c.fov * Math.PI / 360); c.matrixWorld.extractBasis(X, Y, Z); S.u.c0.value.copy(Z).negate(); S.u.cx.value.copy(X).multiplyScalar(h * c.aspect); S.u.cy.value.copy(Y).multiplyScalar(h); S.u.cp.value.copy(c.position); S.u.px.value = 2 * h / Math.max(1, this.H * this.dpr);
};
