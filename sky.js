// The sky: real three-dimensional clouds, marched once into a panorama when a level starts (and again, a strip per frame, when
// the weather turns), so drawing the sky afterwards costs almost nothing. Below the horizon lies a sea of clouds.
// The first march is a little grainy; a few more, a thin strip per frame, are averaged into it while the game already runs.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const NOISE = `varying vec2 vUv; uniform float z; vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float wor(vec3 p,float P){ vec3 i=floor(p),f=fract(p); float d=1.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int k=-1;k<=1;k++){ vec3 g=vec3(x,y,k),r=g+h3(mod(i+g,P)+P)-f; d=min(d,dot(r,r)); } return 1.-sqrt(d); }
  float vn(vec3 p,float P){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float r=0.; for(int k=0;k<8;k++){ vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1); vec3 w=mix(1.-f,f,o); r+=h3(mod(i+o,P)+P*2.).x*w.x*w.y*w.z; } return r; }
  void main(){ vec3 p=vec3(vUv,z); float v=vn(p*4.,4.)*.55+vn(p*8.,8.)*.28+vn(p*16.,16.)*.17,w=wor(p*4.,4.)*.62+wor(p*8.,8.)*.27+wor(p*16.,16.)*.11,e=wor(p*8.,8.)*.55+wor(p*16.,16.)*.3+wor(p*28.,28.)*.15;
    gl_FragColor=vec4(clamp(w+(v-.5)*.75,0.,1.),e,v,1.); }`;
const MARCH = `precision highp sampler3D; varying vec2 vUv; uniform sampler3D tN; uniform vec3 sunDir,cLit,cShade,hor,sunCol; uniform float cover,seed,sea,amt; uniform vec3 jit; uniform int N;
  float ign(vec2 p){ p+=5.588238*jit.z; return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  float shell(vec3 d,float h,float R){ float b=R*d.y,c=2.*R*h+h*h,q=b*b+c; return q<0.?-1.:h>0.?-b+sqrt(q):-b-sqrt(q); }      // distance to the sphere h above (or below) the eye
  float up(vec3 p,float h){ vec3 q=p*.056+seed; float b=texture(tN,q).r*.62+texture(tN,q*.33+.4).r*.38; float t=.545-cover*.27; float s=smoothstep(t,t+.20,b*(1.-.20*h)+.03)*smoothstep(0.,.07,h)*smoothstep(1.,.45,h); if(s<=.001) return 0.; float e=texture(tN,q*4.1).g*.60+texture(tN,q*10.7).g*.40; return clamp(s-(1.-e)*.74*(1.-s*.72),0.,1.); }
  float lo(vec3 p,float h){ vec3 q=p*.30+seed*1.7; float b=texture(tN,q).r*.58+texture(tN,q*.23).r*.42; float top=.30+.70*smoothstep(.30,.76,b); float s=smoothstep(top,top-.22,h); if(s<=.001) return 0.; float e=texture(tN,q*3.3).g*.62+texture(tN,q*8.9).g*.38; return clamp(s-(1.-e)*.80*(1.-s*.55),0.,1.); }
  vec4 march(vec3 d,bool U,float t0,float t1,float a0,float a1,float R){
    int n=U?N:N+N/2; float st=(t1-t0)/float(N),t=t0+st*(U?ign(gl_FragCoord.xy):.5*ign(gl_FragCoord.xy)),T=1.; vec3 L=vec3(0.); float cs=dot(d,sunDir),ph=.80+.45*pow(max(cs,0.),6.)+.9*pow(max(cs,0.),40.); bool fine=false; int gap=0;
    for(int i=0;i<n;i++){ vec3 p=d*t; float r=length(p+vec3(0.,R,0.))-R,h=(r-a0)/(a1-a0); if(!U&&h<0.) break; float e=U?up(p,h):lo(p,h);
      if(e>.004){ if(!fine){ fine=true; gap=0; t-=st*.8; st*=.3; continue; } gap=0;                                                // found an edge: go back and look closer
        float o=0.,l=(a1-a0)*(U?.10:.15); for(int j=1;j<=4;j++){ vec3 q=p+sunDir*l*float(j); float hh=(length(q+vec3(0.,R,0.))-R-a0)/(a1-a0); if(hh<1.&&hh>0.) o+=U?up(q,hh):lo(q,hh); }
        float sh=smoothstep(.0,.90,exp(-o*(U?1.7:1.5))),pw=1.-exp(-e*7.); vec3 c=mix(cShade*1.04,cLit*mix(vec3(1.),sunCol,.4)*ph,sh*mix(.6,1.,pw)); c*=U?.88+.12*clamp(h*1.5,0.,1.):.84+.16*clamp(h*1.3,0.,1.);
        float f=1.-exp(-t*(U?.016:.040)); c=mix(c,hor,f); float a=1.-exp(-e*st*(U?9.:26.)); L+=c*a*T; T*=1.-a; if(T<.02) break; }
      else if(fine&&++gap>4){ fine=false; st/=.3; }                                                                                  // through it: stride on
      t+=st; if(t>t1) break; }
    return vec4(L,1.-T); }
  void main(){ float u=(vUv.x+jit.x-.5)*6.2831853,v=(vUv.y+jit.y-.5)*3.14159265; vec3 d=vec3(cos(u)*cos(v),sin(v),sin(u)*cos(v)); vec4 c=vec4(0.);
    if(d.y>-.03){ float a=shell(d,1.5,150.),b=shell(d,5.2,150.); if(a>0.) c=march(d,true,a,min(b,a+40.),1.5,5.2,150.)*amt*smoothstep(-.03,.04,d.y); }
    if(sea<.5&&d.y<.0){ float a=shell(d,-.62,1500.); vec4 q=vec4(hor,1.); if(a>0.){ q=march(d,false,a,a+min(8.,1.1/max(.05,-d.y)),-1.35,-.62,1500.); q.rgb+=cShade*(1.-q.a); q.a=1.; float f=a*.042; q.rgb=mix(q.rgb,hor,1.-exp(-f*f-f*.35)); } c=mix(c,q,smoothstep(0.,-.022,d.y)); }
    gl_FragColor=vec4(c.rgb/1.6,c.a); }`;

export const DOME_FS = `uniform vec3 top,horizon,bottom,sunDir,sunCol,envGround,cTint; uniform float stars,time,envMode,mixK,sea,envGrey; uniform sampler2D cA,cB; varying vec3 vD;
  void main(){ vec3 d=normalize(vD); float h=d.y; vec3 c=h>0.?mix(horizon,top,pow(clamp(h,0.,1.),.5)):mix(horizon,bottom,pow(clamp(-h,0.,1.),.45));
    vec3 sd=normalize(sunDir); float s=max(dot(d,sd),0.); float a=time*.0003; vec3 r=vec3(d.x*cos(a)-d.z*sin(a),d.y,d.x*sin(a)+d.z*cos(a)); vec2 uv=vec2(atan(r.z,r.x)*.15915494+.5,asin(clamp(r.y,-1.,1.))*.31830989+.5);
    vec4 k=mix(textureLod(cA,uv,0.),textureLod(cB,uv,0.),mixK); vec3 g=sunCol*(pow(s,1400.)*9.+pow(s,60.)*.32+pow(s,7.)*.13);
    if(envMode>.5){ if(h<0.) { c=mix(horizon*.85,envGround,smoothstep(0.,.25,-h)); k=vec4(0.); } g*=.25; }
    if(stars>0.&&envMode<.5){ vec3 q=d*190.,id=floor(q); float n=fract(sin(dot(id,vec3(127.1,311.7,74.7)))*43758.5453); vec3 f=fract(q)-.5; c+=vec3(step(.994,n)*smoothstep(.22,0.,length(f))*smoothstep(.04,.35,h)*stars*1.6*(.65+.35*sin(time*2.+n*60.))); }
    c+=g*(1.-k.a*.86); c=c*(1.-k.a)+k.rgb*1.6*cTint; if(envMode>.5) c=mix(c,vec3(dot(c,vec3(.25,.55,.2))),envGrey); gl_FragColor=vec4(c,1.); }`;

let NOISE_TEX = null;
function noise3(r) {
  if (NOISE_TEX) return NOISE_TEX;
  const n = 64, rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }), t = rt.texture; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: NOISE, uniforms: { z: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), cam = new THREE.Camera(), prev = r.getRenderTarget(); q.frustumCulled = false;
  for (let i = 0; i < n; i++) { m.uniforms.z.value = (i + 0.5) / n; r.setRenderTarget(rt, i); r.render(q, cam); }
  r.setRenderTarget(prev); m.dispose(); q.geometry.dispose(); return NOISE_TEX = t;
}

export class Sky {
  // u: the uniforms of the sky dome (top, horizon, bottom, sunDir, sunCol, clouds, cover, cA, cB, mixK, cTint)
  constructor(r, u) {
    this.r = r; this.u = u; this.rt = [null, null]; this.cur = 0; this.row = -1; this.key = ''; this.fade = 1; this.W = 0; this.ref = 0; this.refRow = 0;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: MARCH, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.ConstantAlphaFactor, blendDstAlpha: THREE.OneMinusConstantAlphaFactor, transparent: true, uniforms: { tN: { value: null }, jit: { value: new V3() }, sunDir: { value: new V3() }, sunCol: { value: new THREE.Color() }, cLit: { value: new THREE.Color() }, cShade: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, cover: { value: 0 }, seed: { value: 0 }, sea: { value: 0 }, amt: { value: 1 }, N: { value: 40 } } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.cam = new THREE.Camera();
  }
  size(W) { if (W === this.W) return; this.W = W; for (const t of this.rt) if (t) t.dispose(); this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(W, W / 2, { depthBuffer: false, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); this.u.cA.value = this.rt[0].texture; this.u.cB.value = this.rt[1].texture; this.key = ''; }
  // p: { lit, shade, cover, seed, sea, amt }; now = finish it before the next frame
  want(p, now) {
    const key = [p.lit, p.shade, Math.round(p.cover * 7), Math.round(p.amt * 5), p.seed, p.sea ? 1 : 0].join(); if (key === this.key) return; this.key = key;
    const m = this.mat.uniforms, u = this.u; m.tN.value = noise3(this.r); m.sunDir.value.copy(u.sunDir.value).normalize(); m.sunCol.value.copy(u.sunCol.value); m.cLit.value.set(p.lit).multiplyScalar(1.42); m.cShade.value.set(p.shade); m.hor.value.copy(u.horizon.value); m.cover.value = p.cover; m.seed.value = (p.seed % 97) * 0.137; m.sea.value = p.sea ? 1 : 0; m.amt.value = p.amt; m.N.value = this.W >= 4096 ? 44 : this.W >= 2048 ? 34 : 22;
    this.row = 0; this.ref = 0; if (now) { this.step(99); this.fade = 1; u.mixK.value = this.cur; }
  }
  step(rows) {
    if (this.row < 0) return; const back = 1 - this.cur, K = 32, n = Math.min(K, this.row + rows); this.strip(this.rt[back], this.row / K, n / K, 0);
    this.row = n; if (n >= K) { this.row = -1; this.cur = back; this.fade = 0; this.ref = 1; this.refRow = 0; }
  }
  // march the rows from a to b (0…1) of this picture; the k-th time they are averaged with what is there
  strip(rt, a, b, k) {
    const r = this.r, H = this.W / 2, y0 = Math.round(a * H), y1 = Math.round(b * H), prev = r.getRenderTarget(), ac = r.autoClear, h = (i, n) => { let f = 1, x = 0; for (; i > 0; i = Math.floor(i / n)) x += (i % n) * (f /= n); return x; };
    this.mat.blendAlpha = 1 / (k + 1); this.mat.uniforms.jit.value.set(k ? (h(k, 2) - 0.5) / this.W : 0, k ? (h(k, 3) - 0.5) / H : 0, k);
    rt.scissor.set(0, y0, this.W, y1 - y0); rt.scissorTest = true; r.autoClear = false; r.setRenderTarget(rt); r.render(this.quad, this.cam); r.setRenderTarget(prev); r.autoClear = ac;
  }
  refine() {
    if (this.row >= 0 || !this.ref || this.ref > 5) return; const K = this.W >= 4096 ? 96 : 48; this.strip(this.rt[this.cur], this.refRow / K, (this.refRow + 1) / K, this.ref);
    if (++this.refRow >= K) { this.refRow = 0; this.ref++; }
  }
  update(dt) { this.refine(); this.step(1); if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / 4); this.u.mixK.value = this.cur ? this.fade : 1 - this.fade; } }
}

/* ---------------- single clouds drifting between the islands: four of them, marched once and then drawn as flat pictures ---------------- */
const PUFF = `precision highp sampler3D; varying vec2 vUv; uniform sampler3D tN; uniform float k;
  float den(vec3 p){ vec3 e=p/vec3(.86,.50+.1*k*.3,.62); float d=1.-length(e+vec3(0.,.18*max(0.,-p.y)*3.,0.)); if(d<-.35) return 0.; vec3 q=p*.27+k*.31; float b=texture(tN,q).r*.65+texture(tN,q*2.3).g*.35; float s=smoothstep(.02,.34,d*1.15+(b-.52)*1.5); s*=smoothstep(-.42,-.22,p.y); return clamp(s-(1.-texture(tN,q*5.5).g)*.5*(1.-s*.7),0.,1.); }
  void main(){ vec2 a=vUv*2.-1.; vec3 L=normalize(vec3(.38,.86,.34)); float T=1.,l=0.; for(int i=0;i<46;i++){ vec3 p=vec3(a.x,a.y*.72,-1.+2.*(float(i)+.5)/46.); float e=den(p); if(e>.005){ float o=0.; for(int j=1;j<=5;j++) o+=den(p+L*.09*float(j)); float w=1.-exp(-e*.62); l+=T*w*exp(-o*.62)*(.8+.2*smoothstep(-.4,.4,p.y)); T*=1.-w; } } gl_FragColor=vec4(l,0.,0.,1.-T); }`;
let PUFF_TEX = null;
function puffTex(r) {
  if (PUFF_TEX) return PUFF_TEX;
  const S = 256, rt = new THREE.WebGLRenderTarget(S * 2, S * 2, { depthBuffer: false, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: PUFF, uniforms: { tN: { value: noise3(r) }, k: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), cam = new THREE.Camera(), prev = r.getRenderTarget(), ac = r.autoClear; q.frustumCulled = false; r.autoClear = false;
  for (let i = 0; i < 4; i++) { m.uniforms.k.value = i; rt.viewport.set((i % 2) * S, (i >> 1) * S, S, S); r.setRenderTarget(rt); r.render(q, cam); }
  r.setRenderTarget(prev); r.autoClear = ac; m.dispose(); q.geometry.dispose(); return PUFF_TEX = rt.texture;
}
// list: [x, y, z, half width]
export function cloudPuffs(gfx, list) {
  const g = new THREE.InstancedBufferGeometry(), f = gfx.floorMat.uniforms, F = gfx.scene.fog; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = list.length;
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false, uniforms: { t: { value: puffTex(gfx.renderer) }, time: gfx.skyMat.uniforms.time, lit: f.col, shade: f.shade, tint: gfx.skyMat.uniforms.cTint, hor: gfx.skyMat.uniforms.horizon },
    vertexShader: 'attribute vec4 aP; uniform float time; varying vec2 vU; varying float vA,vF; void main(){ float k=fract(aP.x*.37+aP.z*.71); vec3 c=aP.xyz+vec3(sin(time*.006+k*20.)*5.,sin(time*.05+k*9.)*.4,0.); vec4 mv=viewMatrix*vec4(c,1.); mv.xy+=position.xy*aP.w*vec2(1.,.72); float s=floor(k*3.999); vU=(vec2(mod(s,2.),floor(s/2.))+position.xy*.496+.5)*.5; if(fract(k*7.)>.5) vU.x=(mod(s,2.)+.5-position.x*.496)*.5; vF=-mv.z; vA=smoothstep(3.,16.,vF); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform sampler2D t; uniform vec3 lit,shade,tint,hor; varying vec2 vU; varying float vA,vF; void main(){ vec4 c=texture2D(t,vU); if(c.a<.004) discard; float l=c.r/max(c.a,.001); vec3 k=mix(shade,lit*1.28,smoothstep(.12,.72,l))*tint; k=mix(k,hor,smoothstep(80.,420.,vF)*.75); gl_FragColor=vec4(k,1.)*c.a*vA; }' });
  const M = new THREE.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 1; M.userData.noBatch = true; return M;
}
