// From the lit scene to the screen, the same way at every quality level: contact shadows from the depth buffer (half size),
// a soft glow, sun shafts, then one last pass that does exposure, film curve, colour grading, vignette and sharpening together.
// The render size can change every frame without a hitch: the game draws into a part of the same buffers.
import * as THREE from 'three';
import { GLOSS } from './shade.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
const DEPTH = 'uniform sampler2D tD; uniform vec4 uP; uniform vec2 uK; float lin(vec2 uv){ float d=texture2D(tD,min(uv,1.)*uK).r; return uP.z*uP.w/(uP.w-d*(uP.w-uP.z)); }';
const AO = `varying vec2 vUv; uniform vec2 uPx; uniform float uR; ${DEPTH} ${IGN}
  vec3 at(vec2 uv){ float z=lin(uv); return vec3((uv*2.-1.)*uP.xy*z,-z); }
  void main(){ vec3 p=at(vUv); float z=-p.z; if(z>95.){ gl_FragColor=vec4(1.,0.,0.,1.); return; }
    vec3 a=at(vUv+vec2(uPx.x,0.))-p,b=p-at(vUv-vec2(uPx.x,0.)),c=at(vUv+vec2(0.,uPx.y))-p,d=p-at(vUv-vec2(0.,uPx.y));
    vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)); float an=ign(gl_FragCoord.xy)*6.2832,occ=0.; vec2 r=min(vec2(uR/z)/uP.xy*.5,vec2(.16));
    for(int i=0;i<TAPS;i++){ float t=(float(i)+.5)/float(TAPS),q=an+float(i)*2.39996; vec3 v=at(vUv+vec2(cos(q),sin(q))*r*t)-p; float l=dot(v,v); occ+=max(0.,dot(v,n)-.012-z*.0016)/(l+.02)*max(0.,1.-l/(uR*uR*1.6)); }
    float ao=clamp(1.-occ*uR*1.15/float(TAPS),0.,1.); ao=mix(ao,1.,smoothstep(45.,95.,z)); gl_FragColor=vec4(ao,clamp(z/100.,0.,1.),0.,1.); }`;
const BLUR = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx,uK; void main(){ vec2 c=texture2D(t,vUv*uK).rg; float s=c.r*1.5,w=1.5; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 q=texture2D(t,min(vUv+uPx*float(i),1.)*uK).rg; float k=(1.-abs(float(i))*.2)*max(0.,1.-abs(q.g-c.g)*100./(.25+c.g*4.)); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`;
const DOWN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx,uK; uniform float uT; vec3 g(vec2 o){ return min(texture2D(t,clamp(vUv+o*uPx,vec2(0.),vec2(1.))*uK).rgb,vec3(12.)); }
  void main(){ vec3 c=g(vec2(0.))*.25+(g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.))+g(vec2(0.,2.)))*.0625;
    if(uT>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uT*.8,uT*1.7,l)/(1.+l*.12); } gl_FragColor=vec4(c,1.); }`;
const UP = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx,uK; uniform float uA; vec3 g(vec2 o){ return texture2D(t,clamp(vUv+o*uPx,vec2(0.),vec2(1.))*uK).rgb; }
  void main(){ vec3 c=g(vec2(0.))*4.+(g(vec2(-1.,0.))+g(vec2(1.,0.))+g(vec2(0.,-1.))+g(vec2(0.,1.)))*2.+g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)); gl_FragColor=vec4(c/16.*uA,1.); }`;
// What a polished floor shows of the picture itself. Shiny flat ground writes its gloss as a negative alpha; from there a ray runs through the depth buffer.
const REFL = `varying vec2 vUv; uniform sampler2D tC; uniform vec3 uUp; ${DEPTH} ${IGN}
  vec2 pr(vec3 x){ return x.xy/(-x.z*uP.xy)*.5+.5; }
  void main(){ gl_FragColor=vec4(0.); float g=-texture2D(tC,vUv*uK).a; if(g<.02) return; float z0=lin(vUv); if(z0>80.) return; vec3 p=vec3((vUv*2.-1.)*uP.xy*z0,-z0),v=normalize(p),r=reflect(v,uUp);
    float st=max(.05,z0*.022),t=st*(.35+ign(gl_FragCoord.xy)),t0=0.; bool hit=false; vec2 q=vUv;
    for(int i=0;i<26;i++){ vec3 x=p+r*t; if(x.z>-.15) break; q=pr(x); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) break; float d=-x.z-lin(q);
      if(d>0.&&d<st*1.3+.12){ float a=t0,b=t; for(int j=0;j<4;j++){ float m=(a+b)*.5; vec3 y=p+r*m; vec2 w=pr(y); if(-y.z>lin(w)){ b=m; q=w; } else a=m; } t=b; hit=true; break; }
      t0=t; t+=st; st*=1.16; }
    if(!hit) return; vec2 e=smoothstep(vec2(0.),vec2(.09),q)*smoothstep(vec2(0.),vec2(.09),1.-q);
    float k=clamp(g*(.06+.8*pow(1.-max(0.,-dot(v,uUp)),3.)),0.,1.)*e.x*e.y*smoothstep(80.,50.,z0)*(1.-smoothstep(10.,45.,t)*.6); gl_FragColor=vec4(min(texture2D(tC,q*uK).rgb,vec3(6.))*k,k); }`;
const SHAFT = `varying vec2 vUv; uniform sampler2D tD; uniform vec2 uSun,uK; ${IGN} void main(){ vec2 uv=vUv,d=(uSun-vUv)*.92/20.; uv+=d*ign(gl_FragCoord.xy); float a=0.,w=1.,s=0.; for(int i=0;i<20;i++){ uv+=d; a+=step(.99995,texture2D(tD,clamp(uv,0.,1.)*uK).r)*w; s+=w; w*=.95; } gl_FragColor=vec4(vec3(a/s),1.); }`;
const FINAL = `varying vec2 vUv; uniform sampler2D tC,tB,tA,tS,tR; uniform vec4 uP; uniform vec2 uK,uPx,uSun; uniform vec3 uSunCol,uLo,uHi; uniform float uExp,uBloom,uAo,uShaft,uSat,uCon,uSharp,uFlash,uTime,uVig,uRef,uFilm; uniform vec3 uFilmP; ${IGN}
  // the way film sees: bright colours wash out towards white instead of staying as loud as they are
  vec3 film(vec3 v){ v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(v,0.); v=(clamp(log2(max(v,1e-10)),-12.47393,4.026069)+12.47393)/16.5; vec3 a=v*v,b=a*a; v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232; v=pow(max(v,0.),vec3(uFilmP.x)); float l=dot(v,vec3(.2126,.7152,.0722)); v=l+uFilmP.y*(v-l); v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v; return pow(clamp(v,0.,1.),vec3(2.2)); }
  vec3 tm(vec3 c){ float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<.74) return c; float n=1.-.0676/(p+.26-.74); c*=n/p; float g=1.-1./(.15*(p-n)+1.); return mix(c,vec3(n),g); }
  void main(){ vec2 u=vUv*uK; vec3 c=texture2D(tC,u).rgb;
    if(uSharp>0.){ vec2 h=uK-uPx; vec3 a=texture2D(tC,min(u+vec2(uPx.x,0.),h)).rgb,b=texture2D(tC,u-vec2(uPx.x,0.)).rgb,d=texture2D(tC,min(u+vec2(0.,uPx.y),h)).rgb,e=texture2D(tC,u-vec2(0.,uPx.y)).rgb; vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e))); c=clamp(c+(c*4.-a-b-d-e)*uSharp/(1.+c),lo,hi); }
    if(uAo>0.){ float ao=texture2D(tA,u).r; float l=dot(c,vec3(.3,.6,.1)); c*=mix(vec3(1.),mix(vec3(ao*ao*.55+ao*.45),vec3(ao),vec3(.0,.25,.5)),uAo*(1.-.35*smoothstep(.6,1.6,l))); }
    if(uRef>.5&&texture2D(tC,u).a<-.02){ vec2 h=uPx*2.6,i=vec2(h.x,-h.y); vec4 q=(texture2D(tR,u)*2.+texture2D(tR,min(u+h,uK))+texture2D(tR,max(u-h,0.))+texture2D(tR,min(u+i,uK))+texture2D(tR,max(u-i,0.)))/6.; c=c*(1.-q.a)+q.rgb; }
    c+=texture2D(tB,u).rgb*uBloom;
    if(uShaft>.01){ float s=texture2D(tS,u).r; vec2 q=(vUv-uSun)*vec2(1.6,1.); c+=uSunCol*s*s*uShaft*exp(-dot(q,q)*1.6); }
    c=uFilm>0.?mix(tm(c*uExp),film(c*uExp*uFilmP.z),uFilm):tm(c*uExp); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,uSat)); c=mix(c,c*c*(3.-2.*c),uCon); c+=uHi*smoothstep(.35,1.,l)+uLo*(1.-smoothstep(0.,.45,l));
    vec2 q=vUv-.5; c*=1.-dot(q,q)*uVig; c=mix(c,vec3(1.),uFlash); c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c+(ign(gl_FragCoord.xy+fract(uTime)*61.)-.5)/160.,1.); }`;

export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.Camera(); this.k = 1; this.w = 0; this.h = 0; this.q = ''; this.mips = [];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false;
    const m = (fs, u, o = {}) => new THREE.ShaderMaterial(Object.assign({ vertexShader: VS, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false }, o)), v2 = (x = 1, y = 1) => new THREE.Vector2(x, y), V3 = THREE.Vector3;
    this.P = new THREE.Vector4(1, 1, 0.1, 900); this.K = v2();
    this.m = { ao: m(AO, { tD: null, uP: this.P, uK: this.K, uPx: v2(), uR: 0.85 }, { defines: { TAPS: 10 } }), blur: m(BLUR, { t: null, uK: this.K, uPx: v2() }), down: m(DOWN, { t: null, uK: this.K, uPx: v2(), uT: 0 }), up: m(UP, { t: null, uK: this.K, uPx: v2(), uA: 1 }, { blending: THREE.AdditiveBlending, transparent: true }), shaft: m(SHAFT, { tD: null, uSun: v2(), uK: this.K }), refl: m(REFL, { tC: null, tD: null, uP: this.P, uK: this.K, uUp: new V3(0, 1, 0) }),
      fin: m(FINAL, { tC: null, tB: null, tA: null, tS: null, tR: null, uRef: 0, uP: this.P, uK: this.K, uPx: v2(), uSun: v2(), uSunCol: new V3(1, 0.86, 0.62), uLo: new V3(), uHi: new V3(), uExp: 1, uBloom: 0.5, uAo: 1, uShaft: 0, uSat: 1, uCon: 0, uSharp: 0, uFlash: 0, uTime: 0, uVig: 0.4, uFilm: 0, uFilmP: new V3(1.35, 1.4, 1.5) }) };
  }
  free() { for (const t of [this.rt, this.a, this.b, this.s, this.f, ...this.mips]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } this.rt = this.a = this.b = this.s = this.f = null; this.mips = []; }
  setup(w, h, q) {
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === this.w && h === this.h && q === this.q) return;
    this.free(); this.w = w; this.h = h; this.q = q; const hi = q === 'high', T = THREE, hdr = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }, small = Object.assign({ format: T.RGBFormat, internalFormat: 'R11F_G11F_B10F' }, hdr);
    this.rt = new T.WebGLRenderTarget(w, h, Object.assign({}, hi ? hdr : small, { depthBuffer: true, samples: q === 'low' ? 2 : 4 })); this.rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
    const W = Math.ceil(w / 2), H = Math.ceil(h / 2), rg = { format: T.RGFormat, type: T.UnsignedByteType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    if (q !== 'low') { this.a = new T.WebGLRenderTarget(W, H, rg); this.b = new T.WebGLRenderTarget(W, H, rg); this.s = new T.WebGLRenderTarget(Math.ceil(w / 4), Math.ceil(h / 4), rg); }
    if (hi) this.f = new T.WebGLRenderTarget(W, H, Object.assign({ format: T.RGBAFormat }, hdr));
    let x = W, y = H; for (let i = 0; i < (q === 'low' ? 4 : 5) && Math.min(x, y) > 8; i++) { this.mips.push(new T.WebGLRenderTarget(x, y, small)); x = Math.ceil(x / 2); y = Math.ceil(y / 2); }
    if (this.m.ao.defines.TAPS !== (hi ? 11 : 7)) { this.m.ao.defines.TAPS = hi ? 11 : 7; this.m.ao.needsUpdate = true; }
  }
  pass(mat, rt) {
    const r = this.r; this.quad.material = mat;
    if (rt) { const w = Math.max(1, Math.round(rt.width * this.K.x)), h = Math.max(1, Math.round(rt.height * this.K.y)); rt.viewport.set(0, 0, w, h); rt.scissorTest = false; }
    r.setRenderTarget(rt || null); r.render(this.quad, this.cam);
  }
  // o: { sun: {x, y} | null, sunAmt, sunCol, exposure, flash, grade }
  render(scene, views, o) {
    const r = this.r, rt = this.rt, W = Math.max(16, Math.round(this.w * this.k)), H = Math.max(16, Math.round(this.h * this.k)), one = views.length === 1, M = this.m, ac = r.autoClear;
    this.K.set(W / this.w, H / this.h); r.autoClear = true;
    for (const v of views) {
      const x = Math.round(v.x * W), y = Math.round(v.y * H), w = Math.round(v.w * W), h = Math.round(v.h * H);
      rt.viewport.set(x, y, w, h); rt.scissor.set(x, y, w, h); rt.scissorTest = true; r.setRenderTarget(rt); if (o.before) o.before(v.camera); GLOSS.value = one && this.f ? 1 : 0; r.render(scene, v.camera); GLOSS.value = 0;
    }
    r.autoClear = false; const cam = views[0].camera, pe = cam.projectionMatrixInverse.elements; this.P.set(pe[0], pe[5], cam.near, cam.far);
    const F = M.fin.uniforms, ao = one && this.a && !o.noAo;
    if (ao) {
      M.ao.uniforms.tD.value = rt.depthTexture; M.ao.uniforms.uPx.value.set(1 / (this.a.width * this.K.x), 1 / (this.a.height * this.K.y)); this.pass(M.ao, this.a);
      const B = M.blur.uniforms; B.t.value = this.a.texture; B.uPx.value.set(1 / (this.a.width * this.K.x), 0); this.pass(M.blur, this.b); B.t.value = this.b.texture; B.uPx.value.set(0, 1 / (this.a.height * this.K.y)); this.pass(M.blur, this.a);
    }
    if (one && this.f) { const u = M.refl.uniforms, e = cam.matrixWorldInverse.elements; u.tC.value = rt.texture; u.tD.value = rt.depthTexture; u.uUp.value.set(e[4], e[5], e[6]); this.pass(M.refl, this.f); F.tR.value = this.f.texture; F.uRef.value = 1; } else F.uRef.value = 0;
    const D = M.down.uniforms, U = M.up.uniforms, m = this.mips;
    for (let i = 0; i < m.length; i++) { const src = i ? m[i - 1] : rt; D.t.value = src.texture; D.uT.value = i ? 0 : 1.15; D.uPx.value.set(1 / (src.width * this.K.x), 1 / (src.height * this.K.y)); this.pass(M.down, m[i]); }
    for (let i = m.length - 1; i > 0; i--) { U.t.value = m[i].texture; U.uA.value = 0.85; U.uPx.value.set(1 / (m[i].width * this.K.x), 1 / (m[i].height * this.K.y)); this.pass(M.up, m[i - 1]); }
    let shaft = 0; if (one && this.s && o.sun && o.sunAmt > 0.02) { shaft = o.sunAmt; M.shaft.uniforms.tD.value = rt.depthTexture; M.shaft.uniforms.uSun.value.set(o.sun.x, o.sun.y); this.pass(M.shaft, this.s); F.uSun.value.set(o.sun.x, o.sun.y); F.uSunCol.value.set(o.sunCol.r, o.sunCol.g, o.sunCol.b); F.tS.value = this.s.texture; }
    F.tC.value = rt.texture; F.tB.value = m[0].texture; F.tA.value = ao ? this.a.texture : null; F.uAo.value = ao ? 1 : 0; F.uShaft.value = shaft; F.uPx.value.set(1 / this.w, 1 / this.h); F.uTime.value = o.time % 64; F.uFlash.value = o.flash || 0; F.uExp.value = o.exposure;
    const G = o.grade || {}; F.uSat.value = (G.sat ?? 0.98) - (o.desat || 0); F.uCon.value = G.con ?? 0.2; F.uLo.value.set(...(G.lo || [-0.004, 0, 0.012])); F.uHi.value.set(...(G.hi || [0.012, 0.006, -0.008])); F.uBloom.value = G.bloom ?? 0.32; F.uFilm.value = G.film ?? 0; if (G.filmP) F.uFilmP.value.set(...G.filmP); else F.uFilmP.value.set(1.35, 1.4, 1.5); F.uVig.value = G.vig ?? 0.42;
    F.uSharp.value = this.q === 'low' ? 0.05 : 0.09 + Math.max(0, 1 - this.k * Math.min(1, (this.outW ? this.w / this.outW : 1))) * 0.2;
    this.pass(M.fin, null); r.autoClear = ac;
  }
}
