// The look of every surface.
//  - patterns (stone, wood, plaster, tiles...) are painted by the graphics card at start-up into one texture array, so nearly
//    everything solid shares a single material and a whole level is drawn in a handful of calls
//  - colour, roughness, metal and glow live in the vertices
//  - two shadow maps: a big one for things that never move (redrawn only when you have walked a while) and a small, sharp one
//    around the players for everything that does
//  - light that bounces: when a level is built, rays are traced through a coarse block model of it, so corners darken softly
//    and a red wall tints the floor next to it
//  - haze that takes the colour of the sky and of the sun behind it
import * as THREE from 'three';
import { BEND } from './bend.js';

const V3 = THREE.Vector3, V4 = THREE.Vector4, C = THREE.ShaderChunk;
const ref = v => { v.clone = () => v; return v; };          // uniform values that every material shares instead of copying
const shadowTex = n => { const t = ref(new THREE.DepthTexture(n, n, THREE.UnsignedIntType)); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; return t; };
export const SHADOW_TEX = [shadowTex(1024), shadowTex(512)];
export const SH = {
  uShS: { value: SHADOW_TEX[0] }, uShD: { value: SHADOW_TEX[1] },
  uShP: { value: ref(new V4(1 / 1024, 0.0008, 1 / 512, 0.0012)) },          // texel and bias of both maps
  uFogA: { value: ref(new V4(0, 1, 0, 0.4)) },                              // towards the sun, strength of its glow in the haze
  uFogB: { value: ref(new V4(1, 0.9, 0.8, 0)) },                            // sun colour, share of overhead sky in the haze
  uFogC: { value: ref(new V4(0.3, 0.5, 0.9, 0)) }                           // sky colour overhead
};
Object.assign(SH, BEND);
for (const id of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'sprite', 'points', 'dashed', 'matcap', 'depth', 'distanceRGBA', 'normal']) if (THREE.ShaderLib[id]) Object.assign(THREE.ShaderLib[id].uniforms, SH);

/* ---------------- shader pieces every built-in material uses ---------------- */
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogD;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vFogD = mvPosition.xyz * mat3( viewMatrix );\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying vec3 vFogD; uniform vec4 uFogA, uFogB, uFogC;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
  vec3 pkHaze( vec3 d ) { float s = max( dot( d, uFogA.xyz ), 0.0 ); return mix( fogColor, uFogC.rgb, clamp( d.y * 1.6, 0.0, 1.0 ) * uFogB.w ) + uFogB.rgb * uFogA.w * ( s * s * s * 0.35 + pow( s, 24.0 ) * 0.5 ); }
#endif`;
C.fog_fragment = `#ifdef USE_FOG
  { float fd = length( vFogD );
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fd * fd );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, fd );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, pkHaze( vFogD / max( fd, 1e-3 ) ), fogFactor ); }
#endif`;
C.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  uniform sampler2DShadow uShS; uniform sampler2DShadow uShD; uniform vec4 uShP;
  float pkPcf( sampler2DShadow m, vec3 c, float tx ) {
    vec2 uv = c.xy / tx, b = floor( uv + 0.5 ); float s = uv.x + 0.5 - b.x, t = uv.y + 0.5 - b.y; b = ( b - 0.5 ) * tx;
    vec3 wu = vec3( 4.0 - 3.0 * s, 7.0, 1.0 + 3.0 * s ), wv = vec3( 4.0 - 3.0 * t, 7.0, 1.0 + 3.0 * t );
    vec3 ou = vec3( ( 3.0 - 2.0 * s ) / wu.x - 2.0, ( 3.0 + s ) / 7.0, s / wu.z + 2.0 ) * tx, ov = vec3( ( 3.0 - 2.0 * t ) / wv.x - 2.0, ( 3.0 + t ) / 7.0, t / wv.z + 2.0 ) * tx;
    float r = wu.x * wv.x * texture( m, vec3( b + vec2( ou.x, ov.x ), c.z ) ) + wu.y * wv.x * texture( m, vec3( b + vec2( ou.y, ov.x ), c.z ) ) + wu.z * wv.x * texture( m, vec3( b + vec2( ou.z, ov.x ), c.z ) );
    r += wu.x * wv.y * texture( m, vec3( b + vec2( ou.x, ov.y ), c.z ) ) + wu.y * wv.y * texture( m, vec3( b + vec2( ou.y, ov.y ), c.z ) ) + wu.z * wv.y * texture( m, vec3( b + vec2( ou.z, ov.y ), c.z ) );
    r += wu.x * wv.z * texture( m, vec3( b + vec2( ou.x, ov.z ), c.z ) ) + wu.y * wv.z * texture( m, vec3( b + vec2( ou.y, ov.z ), c.z ) ) + wu.z * wv.z * texture( m, vec3( b + vec2( ou.z, ov.z ), c.z ) );
    return r / 144.0;
  }
  float pkShadow() {
    float r = 1.0; vec3 a = vDirectionalShadowCoord[ 0 ].xyz; vec2 e = abs( a.xy - 0.5 ); float m = max( e.x, e.y );
    if ( m < 0.5 && a.z < 1.0 ) { a.z -= uShP.y; r = mix( pkPcf( uShS, a, uShP.x ), 1.0, smoothstep( 0.42, 0.5, m ) ); }
    a = vDirectionalShadowCoord[ 1 ].xyz; e = abs( a.xy - 0.5 ); m = max( e.x, e.y );
    if ( m < 0.49 && a.z < 1.0 ) { a.z -= uShP.w; r = min( r, mix( pkPcf( uShD, a, uShP.z ), 1.0, smoothstep( 0.43, 0.49, m ) ) ); }
    return r;
  }
#endif`;
{ // the sun is directional light 0; light 1 only carries the second shadow map; any others are plain lights without shadows
  const s = C.lights_fragment_begin, a = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), b = s.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  C.lights_fragment_begin = s.slice(0, a) + `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  DirectionalLight directionalLight = directionalLights[ 0 ]; getDirectionalLightInfo( directionalLight, directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
    if ( receiveShadow ) directLight.color *= pkShadow();
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  #ifdef PK_DOUGH
    { float w = dot( geometryNormal, directLight.direction ); reflectedLight.directDiffuse += mix( directionalLight.color, directLight.color, 0.6 ) * material.diffuseColor * vec3( 0.32, 0.27, 0.25 ) * ( max( 0.0, ( w + 0.6 ) / 1.6 ) - max( w, 0.0 ) * 0.62 ); }
  #endif
  #ifdef PK_LEAF
    // sunlight glowing through leaves and blades that stand against the sun
    reflectedLight.directDiffuse += directLight.color * material.diffuseColor * vec3( 1.0, 1.08, 0.5 ) * pow( saturate( dot( - geometryViewDir, directLight.direction ) ), 3.0 ) * 0.42;
  #endif
#endif
` + s.slice(b);
  C.lights_fragment_maps += `
#ifdef PK_BAKE
  irradiance *= vBk;
  #if defined( RE_IndirectSpecular )
    iblIrradiance *= vBk; radiance *= min( 1.0, dot( vBk, vec3( 0.34 ) ) );
  #endif
#endif`;
}

/* ---------------- weather on surfaces ---------------- */
export const WET = { value: 0 }, SNOWC = { value: 0 }, WIND = { value: 0 }, GLOSS = { value: 0 };   // GLOSS: 1 while the picture is drawn that later gets its reflections
const WX_GLSL = `{ float upv = dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) );
  float wetK = uWet * smoothstep( -0.2, 0.6, upv ); diffuseColor.rgb *= 1.0 - wetK * 0.25; roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.32, wetK );
  float sn = uSnowC * smoothstep( 0.42, 0.82, upv ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.92, 0.95, 1.0 ), sn ); roughnessFactor = mix( roughnessFactor, 0.75, sn ); }`;
// rain collects in the low places of hard, level ground
const PUDDLE_GLSL = `
  if ( uWet > 0.01 && uFine > 0.5 ) { float pd = uWet * ( 1.0 - pkSoft ) * smoothstep( 0.0, 0.09, pkM ) * smoothstep( 0.97, 0.995, dot( nonPerturbedNormal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) ); roughnessFactor = mix( roughnessFactor, 0.05, pd ); diffuseColor.rgb *= 1.0 - pd * 0.4; normal = normalize( mix( normal, nonPerturbedNormal, pd ) ); }`;
// how much of a mirror flat ground is, handed on as a negative alpha (soft things such as grass and hay never are)
const GLOSS_GLSL = `#ifdef OPAQUE
  if ( uGloss > 0.5 ) { float g = smoothstep( 0.62, 0.22, roughnessFactor ) * smoothstep( 0.985, 0.998, dot( nonPerturbedNormal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) ) * step( vC.a, 0.002 ) * ( 1.0 - pkSoft ); gl_FragColor.a = g > 0.02 ? - g : 1.0; }
#endif`;
export function weatherize(mat) {
  if (!mat || mat.transparent || mat.userData.wx) return mat;
  const P = THREE.Material.prototype, prev = mat.onBeforeCompile !== P.onBeforeCompile ? mat.onBeforeCompile : null, key = mat.customProgramCacheKey !== P.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
  mat.userData.wx = true; if (!prev) mat.userData.plain = true;
  mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.uniforms.uWet = WET; sh.uniforms.uSnowC = SNOWC; sh.fragmentShader = 'uniform float uWet, uSnowC;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + WX_GLSL); };
  mat.customProgramCacheKey = () => (key ? key() : '') + '|wx';
  return mat;
}

/* ---------------- patterns, painted once into a texture array ---------------- */
export const LAYERS = ['plain', 'grass', 'dirt', 'stone', 'wood', 'crate', 'metal', 'roof', 'hay', 'plaster', 'leaves', 'tiles', 'bark', 'brick', 'marble', 'paper', 'pave', 'asphalt', 'stucco', 'concrete', 'palm', 'canvas', 'carpet', 'parquet', 'veneer'];
export const layerOf = n => Math.max(0, LAYERS.indexOf(n));
const PATTERNS = `
  varying vec2 vUv; uniform int L;
  float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float H(vec2 p,float P){ return h1(mod(p,P)+.37); }
  float vn(vec2 p,float P){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(H(i,P),H(i+vec2(1,0),P),f.x),mix(H(i+vec2(0,1),P),H(i+vec2(1,1),P),f.x),f.y); }
  float fb(vec2 p,float P){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*vn(p,P); p=p*2.+vec2(3.,7.); P*=2.; a*=.5; } return v; }
  vec3 vor(vec2 p,float P){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=i+g; vec2 r=g+vec2(H(c,P),H(c+vec2(P*3.+.5,1.),P*7.))*.84+.08-f; float d=dot(r,r); if(d<a){b=a;a=d;id=H(c+vec2(.21,.63),P);} else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b)-sqrt(a),id); }
  float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
  // rows of blocks: returns distance to the joint (x), the block's random number (y) and the position inside it (zw)
  vec4 rows(vec2 p,float n,float m,float shift,float gap,float r){ float y=floor(p.y*n); float x=p.x*m+shift*mod(y,2.); float c=mod(floor(x),m); vec2 f=vec2(fract(x),fract(p.y*n)); vec2 s=vec2(1./m,1./n); float d=-box((f-.5)*s,s*.5-gap,r); return vec4(d,h1(vec2(c,y)+.5),f); }
  void main(){ vec2 p=vUv; vec3 c=vec3(1.); float h=.5,r=1.,n=fb(p*8.,8.),f=fb(p*48.,48.);
    if(L==0){ float g=fb(p*150.,150.),s=vn(vec2(p.x*7.+n*2.,p.y*190.),190.)*vn(p*9.,9.),d=smoothstep(.80,.86,vn(p*70.,70.)); c=vec3(.945+.07*n)*(1.-.10*d*n)*(.985+.03*f); h=.5+.10*n+.06*f+.05*g-.05*d*step(.5,n)+.03*s; r=.90+.20*n+.05*g; }
    else if(L==1){ float a=fb(p*5.+fb(p*7.,7.)*.6,5.),b=fb(vec2(p.x*90.,p.y*36.),90.); c=mix(vec3(.80,.90,.74),vec3(1.07,1.05,.93),smoothstep(.3,.72,a)); c*=.86+.26*b; h=b*.6+a*.3; }
    else if(L==2){ float w=p.y*7.+(fb(p*3.,3.)-.5)*1.5,b=vn(vec2(w*2.,3.),64.); vec3 v=vor(p*14.,14.); float peb=smoothstep(.34,.2,v.x)*step(.62,v.z); c=mix(vec3(.76,.68,.60),vec3(1.03,.96,.86),b*.6+n*.4); c=mix(c,vec3(.98,.95,.9)*(.72+.35*v.z),peb*.8); c*=.88+.22*f; h=b*.25+n*.3+peb*.5*(1.-v.x*2.)+f*.12; }
    else if(L==3){ vec4 b=rows(p,8.,4.,.5,.0045,.02); float e=smoothstep(0.,.014,b.x),v=b.y; c=mix(vec3(.65,.63,.61),vec3(.80,.775,.735),v*.7+n*.45); c=mix(c,vec3(.74,.70,.69),step(.8,v)*.6); c*=.93+.13*f; c=mix(vec3(.55,.52,.48),c,e); h=e*(.52+.14*v+.18*n+.08*f)+(1.-e)*.18; r=.96-.08*e*n; }
    else if(L==4){ vec4 b=rows(p,8.,1.,.37,.004,.006); float v=b.y,e=smoothstep(0.,.009,b.x); float g=fb(vec2(p.x*4.+v*9.,p.y*72.+fb(p*6.,6.)*3.),72.),k=vn(vec2(p.x*3.+v*5.,p.y*150.),150.); c=mix(vec3(.52,.335,.195),vec3(.80,.57,.355),g*.75+v*.38); c*=.90+.16*k; c=mix(vec3(.25,.15,.09),c,e); h=e*(.55+.22*g+.08*k)+.1*v; r=.86+.14*g; }
    else if(L==5){ vec2 q=p-.5; float fr=max(abs(q.x),abs(q.y)); float dg=abs(q.x-q.y)*.7071; vec4 b=rows(p,5.,1.,0.,.004,.006); bool F=fr>.395,D=!F&&dg<.062; vec2 gp=F?(abs(q.x)>abs(q.y)?p.yx:p):D?vec2(q.x+q.y,q.x-q.y)*.7071+.5:p; float g=fb(vec2(gp.x*5.,gp.y*64.),64.); float e=F?smoothstep(.395,.408,fr)*smoothstep(.5,.492,fr):D?smoothstep(.062,.05,dg):smoothstep(0.,.01,b.x)*smoothstep(.062,.085,dg)*smoothstep(.395,.375,fr); c=mix(vec3(.60,.385,.215),vec3(.85,.605,.365),g); c*=F||D?1.:.84+.16*b.y; c=mix(vec3(.27,.165,.09),c,.25+.75*e); h=(F?.82:D?.74:.42)+.12*g-(1.-e)*.25; vec2 nl=abs(abs(q)-.447); float ns=length(nl); if(ns<.016){ c=vec3(.40,.40,.43); h=.95; r=.5; } }
    else if(L==6){ vec2 q=fract(p*2.)-.5; float d=-box(q,vec2(.488),.03),e=smoothstep(0.,.014,d); float b=vn(vec2(p.x*6.,p.y*220.),220.); vec2 rv=abs(abs(q)-.41); float s=smoothstep(.03,.022,length(rv)); c=vec3(.53,.565,.61)*(.88+.14*b+.10*n); c=mix(vec3(.24,.26,.29),c,e); c=mix(c,vec3(.68,.70,.73),s*.8); h=e*.55+s*.4+b*.03; r=.80+.3*b-.15*s; }
    else if(L==7){ float y=p.y*8.,row=floor(y),fy=fract(y); float x=p.x*8.+.5*mod(row,2.),cx=mod(floor(x),8.),fx=fract(x)-.5; float v=h1(vec2(cx,row)+.7); float edge=fy-(.06+.42*fx*fx*2.); float e=smoothstep(-.02,.05,edge); c=mix(vec3(.63,.25,.175),vec3(.86,.42,.285),v*.65+n*.35)*(.9+.15*f); c*=mix(.5,1.,e)*(.84+.22*fy); h=e*(.32+.55*(1.-fy))+.10*(1.-4.*fx*fx); r=.82; }
    else if(L==8){ float a=vn(vec2(p.x*20.+vn(p*8.,8.)*5.,p.y*170.),170.),b=vn(vec2(p.x*150.,p.y*24.),150.); c=mix(vec3(.66,.49,.16),vec3(1.,.83,.42),a*.7+b*.3)*(.85+.25*n); h=a*.6+b*.3; }
    else if(L==9){ vec2 w=p+(vec2(fb(p*5.,5.),fb(p*5.+2.,5.))-.5)*.16; float s=fb(vec2(w.x*9.,w.y*20.),20.),a=abs(s-.5)*2.; c=vec3(.93+.09*n)*(.965+.05*s); h=.45+.22*s-.10*a+.09*f; r=.95+.05*s; }
    else if(L==10){ vec3 v=vor(p*13.+(n-.5),13.); float d=1.-v.x; c=mix(vec3(.42,.50,.36),vec3(.92,1.,.76),v.z*.45+d*.55); c*=.55+.6*smoothstep(0.,.25,v.y); h=d*.7+v.z*.3; }
    else if(L==11){ vec2 q=p*4.; vec2 i=floor(q); float k=mod(i.x+i.y,2.),v=h1(i+.5); float d=-box(fract(q)-.5,vec2(.485),.03),e=smoothstep(0.,.02,d); c=mix(vec3(.985,.955,.90),vec3(.80,.765,.71),k)*(.95+.05*v+.05*n); c=mix(vec3(.60,.56,.51),c,e); h=e*(.6+.03*v)+.03*f; r=mix(1.,.52+.2*n,e); }
    else if(L==12){ float w=p.x*9.+(fb(vec2(p.x*6.,p.y*3.),6.)-.5)*2.4; float g=abs(fract(w)-.5)*2.; float k=fb(vec2(p.x*34.,p.y*9.),34.); c=mix(vec3(.34,.235,.165),vec3(.70,.53,.395),g*.7+k*.45); h=g*.6+k*.4; }
    else if(L==13){ vec4 b=rows(p,14.,7.,.5,.0045,.007); float e=smoothstep(0.,.009,b.x),v=b.y; c=mix(vec3(.62,.31,.225),vec3(.83,.49,.36),v*.75+n*.35); c=mix(c,vec3(.70,.52,.44),step(.88,v)*.5); c*=.9+.16*f; c=mix(vec3(.80,.76,.69),c,e); h=e*(.58+.13*v+.12*f)+.1; }
    else if(L==14){ vec3 v=vor(p*22.,22.),u=vor(p*46.+9.,46.); float a=smoothstep(.33,.25,v.x)*step(.45,v.z),b=smoothstep(.28,.2,u.x)*step(.5,u.z); c=vec3(.965,.95,.925)*(.96+.05*n); vec3 k1=mix(vec3(.90,.56,.42),vec3(.45,.60,.62),step(.72,v.z)),k2=mix(vec3(.72,.66,.58),vec3(.92,.78,.52),step(.75,u.z)); c=mix(c,k2,b*.75); c=mix(c,k1,a*.8); h=.5+.02*f; r=.5+.12*n; }
    else if(L==16){ vec2 q=p*4.,i=floor(q),w=fract(q)-.5; float v=h1(i+.5),v2=h1(i+7.1),d=-box(w,vec2(.4935),.012),e=smoothstep(0.,.009,d),dirt=smoothstep(.13,0.,d),g=fb(p*160.,160.),sp=smoothstep(.60,.82,vn(p*230.,230.)),st=smoothstep(.48,.80,fb(p*5.+3.,5.)); vec3 k=vor(p*24.,24.),cr=vor(p*6.+n*.35,6.); float gum=smoothstep(.15,.11,k.x)*step(.94,k.z),ck=(1.-smoothstep(0.,.010,cr.y+.012*f))*step(.74,v2);
      c=vec3(.80,.785,.755)*(.88+.16*v+.08*n); c=mix(c,vec3(.86,.79,.68),step(.84,v2)*.22); c*=1.-.20*st; c*=.90+.18*g; c=mix(c,vec3(.52,.51,.49),sp*.28); c*=1.-.20*dirt*(.5+n); c=mix(c,vec3(.17,.16,.155),gum*.78); c=mix(c,vec3(.27,.25,.22),ck*.75); c=mix(vec3(.24,.22,.19),c,e); h=e*(.60+.06*v+.10*g-.22*ck); r=mix(1.,.90+.10*g-.10*st,e); }
    else if(L==17){ vec3 k=vor(p*150.,150.),k2=vor(p*88.+5.,88.); float s=smoothstep(.48,.20,k.x),s2=smoothstep(.42,.20,k2.x)*step(.52,k2.z),t=fb(p*4.,4.); c=mix(vec3(.31,.305,.30),mix(vec3(.44,.435,.43),vec3(.66,.64,.61),k.z*k.z),s*.8); c=mix(c,mix(vec3(.40,.39,.385),vec3(.70,.67,.62),k2.z*k2.z),s2*.55); c*=.84+.30*t; h=.22+s*.34*(.4+k.z*.6)+s2*.24; r=.96-.12*s; }
    else if(L==18){ float g=fb(p*110.,110.),b=vn(p*64.+n*4.,64.),m=fb(p*3.,3.); vec3 k=vor(p*70.,70.); float gr=smoothstep(.5,.15,k.x); c=vec3(.93+.05*n)*(.92+.13*m)*(.95+.07*g); c*=1.-.07*(1.-gr); h=.35+.28*gr+.20*g+.12*b; r=.96; }
    else if(L==19){ float g=fb(p*140.,140.),m=fb(p*3.+1.,3.),dr=vn(vec2(p.x*42.,p.y*3.),42.)*vn(p*7.,7.); vec3 k=vor(p*60.,60.); float pit=smoothstep(.16,.09,k.x)*step(.80,k.z); vec2 q=abs(fract(p*vec2(2.,1.))-.5); float ln=min(.5-q.x,(.5-q.y)*2.),e=smoothstep(.0015,.006,ln); vec2 o=abs(abs(fract(p*vec2(2.,1.))-.5)-vec2(.27,.29)); float th=smoothstep(.018,.014,length(o*vec2(1.,2.))); c=vec3(.73,.725,.71)*(.82+.30*m)*(.93+.12*g); c*=1.-.24*dr; c=mix(c,vec3(.30,.29,.28),pit*.7); c=mix(c,vec3(.33,.32,.31),th*.7); c=mix(c*.62,c,e); h=(.55+.10*g+.10*m-.30*pit-.4*th)*(.7+.3*e); r=.93-.06*m; }
    else if(L==20){ float y=p.y*9.+(fb(vec2(p.x*4.,p.y*3.),4.)-.5)*.9,fy=fract(y),id=h1(vec2(mod(floor(y),9.),3.)),fi=vn(vec2(p.x*90.,p.y*7.),90.),fc=vn(vec2(p.x*34.+n*3.,p.y*20.),34.); float rg=smoothstep(.0,.10,fy)*smoothstep(1.,.72,fy); c=mix(vec3(.38,.33,.27),vec3(.72,.66,.57),rg*(.55+.45*id)*(.55+.6*fc)); c*=.78+.36*fi; float ck=smoothstep(.62,.70,vn(vec2(p.x*22.,p.y*5.),22.)); c*=1.-.35*ck; h=rg*.45+.25*fi+.15*fc-.2*ck; r=.95; }
    else if(L==21){ vec2 w=p*130.; float a=.5+.5*sin(w.x*6.2832),b=.5+.5*sin(w.y*6.2832),k=mod(floor(w.x)+floor(w.y),2.); float t=mix(a,b,k),m=fb(p*4.,4.),wr=fb(vec2(p.x*3.,p.y*8.),8.); c=vec3(.90+.10*t)*(.90+.14*m); h=.3+.10*t+.5*wr; r=.96; }
    else if(L==22){ float a=fb(p*170.,170.),b=vn(p*90.,90.),m=fb(p*5.,5.); c=vec3(.78+.34*a)*(.92+.12*m); h=.3+.45*a+.2*b; r=1.; }
    else if(L==23){ vec2 q=p*vec2(6.,6.); float s=1./3.; vec2 g=floor(q); float o=mod(g.x+g.y,2.); vec2 f=fract(q); float ax=o>.5?f.x:f.y,ay=o>.5?f.y:f.x; float k=floor(ay*4.),fk=fract(ay*4.),v=h1(g*7.+k+.3); float e=smoothstep(.0,.05,min(fk,1.-fk))*smoothstep(0.,.012,min(ax,1.-ax)); float gr=fb(vec2(ax*3.+v*9.,ay*30.+v*5.),60.); c=mix(vec3(.50,.31,.17),vec3(.80,.56,.34),gr*.7+v*.45)*(.92+.12*n); c=mix(vec3(.20,.12,.07),c,e); h=e*(.6+.08*gr+.05*v); r=.42+.22*gr; }
    else if(L==24){ float w=fb(p*vec2(2.,3.),2.),g=fb(vec2(p.x*3.+w*1.2,p.y*30.+w*7.),30.),k=vn(vec2(p.x*7.,p.y*200.),200.),po=smoothstep(.72,.80,vn(vec2(p.x*30.,p.y*220.),220.)); c=mix(vec3(.55,.365,.215),vec3(.86,.645,.425),clamp(g*1.15-.05,0.,1.))*(.93+.12*k); c*=1.-.16*po; h=.5+.10*g+.05*k-.10*po; r=.60+.22*g; }
    else { float a=vn(vec2(p.x*120.+n*6.,p.y*26.),120.),b=vn(vec2(p.x*22.,p.y*140.+n*5.),140.); c=vec3(.955+.05*n)*(.965+.045*(a+b)*.5); h=a*.3+b*.3; }
    gl_FragColor=vec4(c,h+floor(clamp(r,0.,1.5)*32.)*2.); }`;     // height below 2, roughness packed above it
const PACK_C = 'varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=vec4(clamp(texture2D(t,vUv).rgb,0.,1.),1.); }';
const PACK_N = `varying vec2 vUv; uniform sampler2D t; uniform float k,px; float ht(vec2 o){ return mod(texture2D(t,vUv+o*px).a,2.); }
  void main(){ float a=texture2D(t,vUv).a; vec2 g=vec2(ht(vec2(-1,0))-ht(vec2(1,0)),ht(vec2(0,-1))-ht(vec2(0,1)))*k; vec3 n=normalize(vec3(g,1.)); gl_FragColor=vec4(n.xy*.5+.5,mod(a,2.),floor(a/2.)/32./1.5); }`;
const BUMP = [1.9, 2.6, 5, 7, 4.5, 6, 3.5, 6, 5, 3.4, 6, 4, 6, 6, 0.8, 1.6, 3.4, 5.5, 0.85, 3.2, 6.5, 2.4, 3.2, 2.0, 1.2];
export const ATLAS = { uAtlas: { value: null }, uAtlasN: { value: null } }; let PAINTED = []; export const FINE = { value: 1 };
export function paintAtlas(renderer, size = 512) {
  const n = LAYERS.length, mk = srgb => { const rt = new THREE.WebGLArrayRenderTarget(size, size, n, { depthBuffer: false }), t = rt.texture; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return rt; };
  const A = mk(true), N = mk(false), tmp = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
  const mp = mat(PATTERNS, { L: { value: 0 } }), mc = mat(PACK_C, { t: { value: tmp.texture } }), mn = mat(PACK_N, { t: { value: tmp.texture }, k: { value: 1 }, px: { value: 1 / size } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mp), cam = new THREE.Camera(), prev = renderer.getRenderTarget(); quad.frustumCulled = false;
  for (let i = 0; i < n; i++) {
    mp.uniforms.L.value = i; quad.material = mp; renderer.setRenderTarget(tmp); renderer.render(quad, cam);
    quad.material = mc; renderer.setRenderTarget(A, i); renderer.render(quad, cam);
    mn.uniforms.k.value = BUMP[i] * size / 512; quad.material = mn; renderer.setRenderTarget(N, i); renderer.render(quad, cam);
  }
  renderer.setRenderTarget(prev); tmp.dispose(); mp.dispose(); mc.dispose(); mn.dispose(); quad.geometry.dispose();
  ATLAS.uAtlas.value = A.texture; ATLAS.uAtlasN.value = N.texture; for (const t of PAINTED) t.dispose(); PAINTED = [A, N];
}

/* ---------------- the shared material ---------------- */
const UBER_VS = ['attribute vec4 aC, aP, aB; varying vec4 vC, vP; varying vec3 vBk; varying vec2 vUvA;\n', '#include <begin_vertex>\n vC = vec4( aC.rgb * aC.rgb, aC.a ); vP = aP; vBk = aB.rgb * 2.0; vUvA = uv;'];
const UBER_FS = `uniform sampler2DArray uAtlas, uAtlasN; uniform float uWet, uSnowC, uFine, uGloss; varying vec4 vC, vP; varying vec3 vBk; varying vec2 vUvA;
  mat3 pkTbn( vec3 eye, vec3 N, vec2 uv ) { vec3 q0 = dFdx( eye ), q1 = dFdy( eye ); vec2 a = dFdx( uv ), b = dFdy( uv ); vec3 p1 = cross( q1, N ), p0 = cross( N, q0 ); vec3 T = p1 * a.x + p0 * b.x, B = p1 * a.y + p0 * b.y; float d = max( dot( T, T ), dot( B, B ) ), s = d == 0.0 ? 0.0 : inversesqrt( d ); return mat3( T * s, B * s, N ); }\n`;
// things that came out of a drawing keep looking drawn: 1 pencil, 2 blueprint, 3 comic, 4 pixels
const STYLE_FS = `
vec3 pkStyle( vec3 lit, vec3 base, vec2 uv, float id ) {
  vec2 p = uv * 2.0; float l = clamp( dot( lit, vec3( 0.3, 0.6, 0.1 ) ) / 1.05, 0.0, 1.4 ), b = dot( base, vec3( 0.3, 0.6, 0.1 ) );
  if ( id < 1.5 ) { vec2 w = p + 0.02 * sin( p.yx * 9.0 ) + 0.012 * sin( p.yx * 23.0 ); float k = clamp( l * mix( 1.0, 0.6 + b * 0.5, 0.6 ), 0.0, 1.2 ), aa = fwidth( w.x + w.y ) * 11.0 + 0.02, fade = 1.0 - smoothstep( 0.5, 1.6, aa );
    float h1 = smoothstep( 0.62 - aa, 0.62 + aa, abs( fract( ( w.x + w.y ) * 11.0 ) - 0.5 ) * 2.0 ), h2 = smoothstep( 0.62 - aa, 0.62 + aa, abs( fract( ( w.x - w.y * 0.8 ) * 11.0 ) - 0.5 ) * 2.0 );
    float s1 = 1.0 - smoothstep( 0.46, 0.80, k ), s2 = 1.0 - smoothstep( 0.2, 0.46, k ), ink = mix( 0.4 * ( s1 + s2 ) * 0.5, min( 1.0, h1 * s1 + h2 * s2 ), fade ); return mix( vec3( 0.93, 0.90, 0.83 ) * ( 0.82 + 0.2 * min( l, 1.0 ) ), vec3( 0.13, 0.14, 0.19 ), ink * 0.72 ); }
  if ( id < 2.5 ) { vec2 g = abs( fract( p * 2.0 ) - 0.5 ), aw = fwidth( p * 2.0 ) + 0.012; float line = 1.0 - min( smoothstep( 0.5 - aw.x * 1.4, 0.5 - aw.x * 0.4, g.x ), 1.0 ); line = 1.0 - max( 1.0 - line, smoothstep( 0.5 - aw.y * 1.4, 0.5 - aw.y * 0.4, g.y ) ); return mix( vec3( 0.30, 0.52, 0.92 ), vec3( 0.035, 0.115, 0.36 ), line * 0.9 + 0.1 ) * ( 0.55 + 0.6 * l ) + vec3( 0.0, 0.008, 0.03 ); }
  if ( id < 3.5 ) { vec3 c = base / max( 0.25, max( base.r, max( base.g, base.b ) ) ); c = mix( vec3( dot( c, vec3( 0.33 ) ) ), c, 1.35 ); float k = l / max( 0.2, b ); vec2 q = mat2( 0.82, 0.57, -0.57, 0.82 ) * p * 7.0; float r = length( fract( q ) - 0.5 ), aa = fwidth( q.x ) + 0.02, dark = 1.0 - smoothstep( 0.35, 0.95, k ), d = 1.0 - smoothstep( dark * 0.62 - aa, dark * 0.62 + aa, r ); return c * mix( 0.95, 0.42, mix( d, dark, smoothstep( 0.4, 1.2, aa ) ) ); }
  vec2 c = floor( p * 6.0 ); float n = fract( sin( dot( c, vec2( 12.99, 78.23 ) ) ) * 43758.5 ); float q = floor( clamp( l / max( 0.2, b ), 0.0, 1.3 ) * 4.0 + 0.5 ) / 4.0; return floor( base * ( 0.72 + 0.42 * n ) * 10.0 + 0.5 ) / 10.0 * ( 0.25 + q * 0.85 );
}
`;
// A mesh that is not joined with others has no pattern and colour values in its vertices and takes them from the defaults of its material. Those
// belong to the graphics context, not to the mesh, and three.js sets them only once per mesh: set them again before every draw.
function everyDraw(r, scene, cam, geo) { if (geo.attributes.aP) return; const p = r.properties.get(this).currentProgram; if (!p) return; const gl = r.getContext(), A = p.getAttributes(), D = this.defaultAttributeValues; for (const k in D) { const a = A[k]; if (a) gl.vertexAttrib4fv(a.location, D[k]); } }
export function uberize(m) {   // give a standard material the shared shader; its own colour/roughness/metal still count
  m.defines = { STANDARD: '', PK_BAKE: '' };
  m.defaultAttributeValues = { aC: new Float32Array([1, 1, 1, 0]), aP: new Float32Array([layerOf(m.userData.layer || 'plain') / 255, 1, 1, 1]), aB: new Float32Array([0.5, 0.5, 0.5, 0]) }; m.onBeforeRender = everyDraw;
  m.userData.uber = true;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ATLAS, { uWet: WET, uSnowC: SNOWC, uFine: FINE, uGloss: GLOSS });
    sh.vertexShader = UBER_VS[0] + sh.vertexShader.replace('#include <begin_vertex>', UBER_VS[1]);
    sh.fragmentShader = UBER_FS + STYLE_FS + sh.fragmentShader
      .replace('#include <opaque_fragment>', 'if ( vC.a > 0.002 ) outgoingLight = pkStyle( outgoingLight, diffuseColor.rgb, vUvA, vC.a * 255.0 );\n#include <opaque_fragment>')
      .replace('#include <map_fragment>', `vec3 pkUv = vec3( vUvA, floor( vP.x * 255.0 + 0.5 ) ); float pkSoft = pkUv.z == 1.0 || pkUv.z == 8.0 || pkUv.z == 10.0 || pkUv.z == 12.0 ? 1.0 : 0.0; vec4 pkN = texture( uAtlasN, pkUv ); // a pattern lends its own colour only to plain paint: a red brick tint on red bricks would be twice as red as any brick
        vec3 pkA = texture( uAtlas, pkUv ).rgb; float pkX = max( vC.r, max( vC.g, vC.b ) ), pkS = ( pkX - min( vC.r, min( vC.g, vC.b ) ) ) / ( pkX + 0.001 ), pkL = dot( pkA, vec3( 0.3, 0.59, 0.11 ) ); pkA = mix( pkA, vec3( pkL ) * mix( 1.75, 1.0, smoothstep( 0.1, 0.8, pkL ) ), pkS * 0.72 );
        // and large soft stains, so that the same metre of wall never looks the same twice
        float pkM = 0.0; if ( uFine > 0.5 ) pkM = textureLod( uAtlasN, vec3( vUvA * 0.121, 0.0 ), 2.0 ).b + textureLod( uAtlasN, vec3( vUvA.yx * 0.043 + 0.3, 0.0 ), 2.0 ).b - 1.0; diffuseColor.rgb *= vC.rgb * pkA * clamp( 1.0 + pkM * 0.85, 0.82, 1.14 );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( roughness * vP.y * pkN.a * 1.5 * ( 1.0 - pkM * 0.5 ), 0.04, 1.0 );')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vP.z;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize( pkTbn( - vViewPosition, normal, vUvA ) * vec3( pkN.xy * 2.0 - 1.0, 1.0 ) );\n' + WX_GLSL + PUDDLE_GLSL)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + GLOSS_GLSL)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vP.w * mix( vec3( 1.0 ), vC.rgb, step( 3.5, emissive.r ) );');
  };
  m.customProgramCacheKey = () => 'uber';
  return m;
}
// one of the painted patterns on something of its own (instanced things, cloth): colours of the vertices still count
const LMAT = new Map(); export function layerMat(layer, o = {}) {
  const key = [layer, o.color, o.rough, o.sx, o.sy, o.vc, o.side, o.k, o.key].join(); if (!o.fresh && LMAT.has(key)) return LMAT.get(key); const L = layerOf(layer).toFixed(1), m = new THREE.MeshStandardMaterial({ color: o.color || '#ffffff', roughness: 1, metalness: o.metal || 0, vertexColors: !!o.vc, side: o.side ?? THREE.FrontSide }); if (o.leaf) m.defines = { STANDARD: '', PK_LEAF: '' };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ATLAS); if (o.sh) o.sh(sh); sh.vertexShader = 'varying vec2 vLuv;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n vLuv = uv * vec2( ${(o.sx || 1).toFixed(3)}, ${(o.sy || 1).toFixed(3)} );`);
    sh.fragmentShader = 'uniform sampler2DArray uAtlas, uAtlasN; varying vec2 vLuv;\n' + UBER_FS.slice(UBER_FS.indexOf('  mat3 pkTbn')) + sh.fragmentShader.replace('#include <map_fragment>', `vec4 lyN = texture( uAtlasN, vec3( vLuv, ${L} ) ); diffuseColor.rgb *= texture( uAtlas, vec3( vLuv, ${L} ) ).rgb * ${(o.k || 1).toFixed(3)};`).replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp( ${(o.rough || 0.9).toFixed(3)} * lyN.a * 1.5, 0.04, 1.0 );`).replace('#include <normal_fragment_maps>', 'normal = normalize( pkTbn( - vViewPosition, normal, vLuv ) * vec3( lyN.xy * 2.0 - 1.0, 1.0 ) );'); };
  m.customProgramCacheKey = () => 'layer' + key; if (!o.fresh) LMAT.set(key, m); return m;
}
let MERGED = null, MERGED_FLAT = null;
// the same surface for things far away, which stay where they are when the level's path winds
const FLAT = new Map(); export function flatMat(m) { let f = FLAT.get(m); if (!f) { f = m.clone(); f.defines = Object.assign({}, m.defines, { PK_FLAT: '' }); f.onBeforeCompile = m.onBeforeCompile; const k = m.customProgramCacheKey; f.customProgramCacheKey = () => k.call(m) + '|flat'; f.userData = Object.assign({}, m.userData); if (m.defaultAttributeValues) { f.defaultAttributeValues = m.defaultAttributeValues; f.onBeforeRender = m.onBeforeRender; } FLAT.set(m, f); } return f; }
export const mergedMat = () => MERGED || (MERGED = uberize(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 1, emissive: new THREE.Color(4, 4, 4) })));

// one geometry out of many: [{ geo, mat, m }], everything moved by its matrix; colour and finish go into the vertices
const _v = new V3(), _n = new V3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
const enc = v => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255)));
export function mergeUber(list) {
  let nv = 0, ni = 0; const src = list.map(e => { let g = e.geo; if (e.mat.flatShading && g.index) { g = g.toNonIndexed(); g.computeVertexNormals(); } if (!g.attributes.normal) g.computeVertexNormals(); nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; return g; });
  const pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), uv = new Float32Array(nv * 2), aC = new Uint8Array(nv * 4), aP = new Uint8Array(nv * 4), aB = new Uint8Array(nv * 4).fill(128), idx = new Uint32Array(ni);
  let o = 0, k = 0;
  list.forEach((e, q) => {
    const g = src[q], P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, K = e.mat.vertexColors && g.attributes.color, M = e.mat, n = P.count, flip = e.m.determinant() < 0, C0 = g.attributes.aC, P0 = g.attributes.aP; _nm.getNormalMatrix(e.m);
    const glow = M.emissive && M.emissiveIntensity > 0 && (M.emissive.r + M.emissive.g + M.emissive.b) > 0.02 ? M.emissiveIntensity * Math.max(M.emissive.r, M.emissive.g, M.emissive.b) : 0, base = glow > 0.8 ? M.emissive : M.color;
    const p0 = layerOf(M.userData.layer || 'plain'), p1 = Math.round(M.roughness * 255), p2 = Math.round(M.metalness * 255), p3 = Math.min(255, Math.round(glow / 4 * 255));
    for (let i = 0; i < n; i++) {
      const j = o + i; _v.fromBufferAttribute(P, i).applyMatrix4(e.m); pos[j * 3] = _v.x; pos[j * 3 + 1] = _v.y; pos[j * 3 + 2] = _v.z;
      _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); nor[j * 4] = _n.x * 32767; nor[j * 4 + 1] = _n.y * 32767; nor[j * 4 + 2] = _n.z * 32767;
      if (U) { uv[j * 2] = U.getX(i); uv[j * 2 + 1] = U.getY(i); }
      let r = base.r, gr = base.g, b = base.b; if (K) { r *= K.getX(i); gr *= K.getY(i); b *= K.getZ(i); }
      const c = j * 4; if (P0) { for (let w = 0; w < 4; w++) { aC[c + w] = C0.array[i * 4 + w]; aP[c + w] = P0.array[i * 4 + w]; } continue; }   // already has its colours and patterns
      aC[c] = enc(r); aC[c + 1] = enc(gr); aC[c + 2] = enc(b); aC[c + 3] = 0; aP[c] = p0; aP[c + 1] = p1; aP[c + 2] = p2; aP[c + 3] = p3;
    }
    const I = g.index; for (let i = 0, c = I ? I.count : n; i < c; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; idx[k++] = o + a; idx[k++] = o + (flip ? d : b); idx[k++] = o + (flip ? b : d); }
    o += n; if (g !== e.geo) g.dispose();
  });
  return uberGeo(pos, nor, uv, aC, aP, aB, idx);
}
export function uberGeo(pos, nor, uv, aC, aP, aB, idx) {
  const g = new THREE.BufferGeometry(), A = THREE.BufferAttribute;
  g.setAttribute('position', new A(pos, 3)); g.setAttribute('normal', new A(nor, 4, true)); g.setAttribute('uv', new A(uv, 2));
  g.setAttribute('aC', new A(aC, 4, true)); g.setAttribute('aP', new A(aP, 4, true)); g.setAttribute('aB', new A(aB, 4, true)); g.setIndex(new A(idx, 1)); return g;
}
// can this material's surface go into the shared mesh?
export const canUber = m => !!m && !m.transparent && !(m.alphaTest > 0) && (m.userData.uber || (m.type === 'MeshStandardMaterial' && m.side === THREE.FrontSide && !m.map && !m.normalMap && !m.emissiveMap && (m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile || m.userData.plain)));

// split long edges (the same way on both sides of an edge, so no cracks open) to give the baked light somewhere to live
export function refine(g, L) {
  const L2 = L * L, names = Object.keys(g.attributes), A = names.map(n => Array.from(g.attributes[n].array)), S = names.map(n => g.attributes[n].itemSize), P = A[names.indexOf('position')], done = []; let I = g.index ? Array.from(g.index.array) : Array.from({ length: P.length / 3 }, (_, i) => i);
  for (let pass = 0; pass < 7 && I.length; pass++) {
    const mid = new Map(), next = [], d2 = (a, b) => { const x = P[a * 3] - P[b * 3], y = P[a * 3 + 1] - P[b * 3 + 1], z = P[a * 3 + 2] - P[b * 3 + 2]; return x * x + y * y + z * z; };
    const thin = (a, b, c, m) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; return x * x + y * y + z * z < m * 0.035; };   // narrow strips (soft edges, rails) stay as they are
    const half = (a, b) => { const key = a < b ? a * 67108864 + b : b * 67108864 + a; let m = mid.get(key); if (m !== undefined) return m; m = P.length / 3; mid.set(key, m); for (let k = 0; k < A.length; k++) { const K = A[k], s = S[k]; for (let i = 0; i < s; i++) K.push((K[a * s + i] + K[b * s + i]) / 2); } return m; };
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2], e0 = d2(a, b), e1 = d2(b, c), e2 = d2(c, a), ab = e0 > L2, bc = e1 > L2, ca = e2 > L2, n = ab + bc + ca;
      if (!n || thin(a, b, c, Math.max(e0, e1, e2))) { done.push(a, b, c); continue; }
      const x = ab ? half(a, b) : -1, y = bc ? half(b, c) : -1, z = ca ? half(c, a) : -1;
      if (n === 3) next.push(a, x, z, x, b, y, z, y, c, x, y, z);
      else if (n === 1) { if (ab) next.push(a, x, c, x, b, c); else if (bc) next.push(a, b, y, a, y, c); else next.push(a, b, z, z, b, c); }
      else if (!ab) next.push(z, y, c, a, b, y, a, y, z); else if (!bc) next.push(a, x, z, x, b, c, x, c, z); else next.push(x, b, y, a, x, y, a, y, c);
    }
    I = next;
  }
  for (const v of I) done.push(v);
  const out = new THREE.BufferGeometry(); names.forEach((n, i) => { const o = g.attributes[n]; out.setAttribute(n, new THREE.BufferAttribute(new o.array.constructor(A[i]), S[i], o.normalized)); }); out.setIndex(new THREE.BufferAttribute(new Uint32Array(done), 1)); g.dispose(); return out;
}

/* ---------------- bounced light: a coarse block model of the level and rays through it ---------------- */
export class Vox {
  constructor(min, max, s = 0.5) {
    this.s = s; this.ox = min.x - 2; this.oy = min.y - 2; this.oz = min.z - 2; const B = 8 * s;
    this.nx = Math.ceil((max.x + 2 - this.ox) / B); this.ny = Math.ceil((max.y + 2 - this.oy) / B); this.nz = Math.ceil((max.z + 2 - this.oz) / B);
    this.top = new Int32Array(this.nx * this.ny * this.nz); this.n = 1; this.occ = new Uint8Array(512 * 256); this.col = new Uint8Array(512 * 256 * 3); this.lit = null; this.cells = [];
  }
  put(x, y, z, r, g, b) {
    const X = (x - this.ox) / this.s | 0, Y = (y - this.oy) / this.s | 0, Z = (z - this.oz) / this.s | 0, bi = (X >> 3) + this.nx * ((Y >> 3) + this.ny * (Z >> 3)); if (X < 0 || Y < 0 || Z < 0 || (X >> 3) >= this.nx || (Y >> 3) >= this.ny || (Z >> 3) >= this.nz) return;
    let k = this.top[bi]; if (!k) { k = this.top[bi] = this.n++; if (this.n * 512 > this.occ.length) { const o = new Uint8Array(this.occ.length * 2); o.set(this.occ); this.occ = o; const c = new Uint8Array(this.col.length * 2); c.set(this.col); this.col = c; } }
    const c = k * 512 + ((X & 7) | ((Y & 7) << 3) | ((Z & 7) << 6)); if (!this.occ[c]) { this.occ[c] = 1; this.cells.push(c, X, Y, Z); } this.col[c * 3] = r; this.col[c * 3 + 1] = g; this.col[c * 3 + 2] = b;
  }
  mesh(g, tint) {   // every triangle, sampled finely enough to leave no holes
    const P = g.attributes.position.array, K = tint ? null : g.attributes.aC.array, I = g.index.array, st = this.s * 0.7;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, k = I[i] * 4, ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az;
      const n = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / st));
      for (let p = 0; p <= n; p++) for (let q = 0; q <= n - p; q++) { const u = p / n, w = q / n; if (tint) this.put(ax + ux * u + vx * w, ay + uy * u + vy * w, az + uz * u + vz * w, tint[0], tint[1], tint[2]); else this.put(ax + ux * u + vx * w, ay + uy * u + vy * w, az + uz * u + vz * w, K[k], K[k + 1], K[k + 2]); }
    }
  }
  full(x, y, z) { if (x < 0 || y < 0 || z < 0) return false; const bx = x >> 3, by = y >> 3, bz = z >> 3; if (bx >= this.nx || by >= this.ny || bz >= this.nz) return false; const k = this.top[bx + this.nx * (by + this.ny * bz)]; return !!k && !!this.occ[k * 512 + ((x & 7) | ((y & 7) << 3) | ((z & 7) << 6))]; }
  trace(x, y, z, dx, dy, dz, far) {   // in cells; the block it hits, or -1 for open sky
    const { top, occ, nx, ny, nz } = this; let t = 0;
    while (t < far) {
      const X = x + dx * t, Y = y + dy * t, Z = z + dz * t; if (X < 0 || Y < 0 || Z < 0) return -1; const bx = X >> 3, by = Y >> 3, bz = Z >> 3; if (bx >= nx || by >= ny || bz >= nz) return -1;
      const k = top[bx + nx * (by + ny * bz)];
      if (!k) { const tx = dx > 0 ? ((bx + 1) * 8 - X) / dx : dx < 0 ? (bx * 8 - X) / dx : 1e9, ty = dy > 0 ? ((by + 1) * 8 - Y) / dy : dy < 0 ? (by * 8 - Y) / dy : 1e9, tz = dz > 0 ? ((bz + 1) * 8 - Z) / dz : dz < 0 ? (bz * 8 - Z) / dz : 1e9; t += Math.min(tx, ty, tz) + 0.03; continue; }
      const c = k * 512 + ((X & 7) | ((Y & 7) << 3) | ((Z & 7) << 6)); if (occ[c]) return c; t += 0.8;
    }
    return -1;
  }
  // what each block sends out: its colour times the sun it sees plus the sky
  light(sun, sunK, amb) {
    this.lit = new Float32Array(this.n * 512 * 3); const C = this.cells, L = this.lit, col = this.col;
    for (let i = 0; i < C.length; i += 4) {
      const c = C[i], see = this.trace(C[i + 1] + 0.5 + sun.x * 2.2, C[i + 2] + 0.5 + sun.y * 2.2, C[i + 3] + 0.5 + sun.z * 2.2, sun.x, sun.y, sun.z, 160) < 0;
      for (let j = 0; j < 3; j++) { const a = col[c * 3 + j] / 255; L[c * 3 + j] = a * a * ((see ? sunK[j] * 0.55 : 0) + amb[j] * 0.55); }
      const g = (L[c * 3] * 0.3 + L[c * 3 + 1] * 0.6 + L[c * 3 + 2] * 0.1) * 0.42; for (let j = 0; j < 3; j++) L[c * 3 + j] = L[c * 3 + j] * 0.58 + g;   // (a white step beside a lawn gets a breath of green, not a coat of paint)
    }
  }
  // fills aB of a merged geometry: how much more or less light each point gets from around it than under the open sky
  bake(g, sky, from = 0) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, B = g.attributes.aB, n = P.length / 3, cen = new Float32Array(n * 4), s = this.s, L = this.lit, bad = new Uint8Array(n); let nb = 0;
    for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2]; for (const q of [a, b, c]) { cen[q * 4] += P[a * 3] + P[b * 3] + P[c * 3]; cen[q * 4 + 1] += P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]; cen[q * 4 + 2] += P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]; cen[q * 4 + 3] += 3; } }
    for (let i = from; i < n; i++) {
      const nx = N[i * 4] / 32767, ny = N[i * 4 + 1] / 32767, nz = N[i * 4 + 2] / 32767, w = cen[i * 4 + 3] || 1; let cx = cen[i * 4] / w - P[i * 3], cy = cen[i * 4 + 1] / w - P[i * 3 + 1], cz = cen[i * 4 + 2] / w - P[i * 3 + 2]; const cl = Math.hypot(cx, cy, cz) || 1, ck = Math.min(0.45, cl * 0.8) / cl;
      const x = (P[i * 3] + cx * ck + nx * s * 1.05 - this.ox) / s, y = (P[i * 3 + 1] + cy * ck + ny * s * 1.05 - this.oy) / s, z = (P[i * 3 + 2] + cz * ck + nz * s * 1.05 - this.oz) / s;
      let tx = Math.abs(ny) > 0.9 ? 1 : 0, ty = tx ? 0 : 1; let ax = ty * nz, ay = -tx * nz, az = tx * ny - ty * nx; const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al; const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
      // (a corner that is stuck inside something else knows nothing about light: it asks its neighbours afterwards)
      if (this.full(x, y, z)) { bad[i] = 1; nb++; continue; }
      let r = 0, gr = 0, bl = 0, w0 = 0, w1 = 0, w2 = 0;
      for (let k = 0; k < RAYS.length; k += 3) {
        const u = RAYS[k], v = RAYS[k + 1], h = RAYS[k + 2], dx = ax * u + bx * v + nx * h, dy = ay * u + by * v + ny * h, dz = az * u + bz * v + nz * h, sk = dy * 0.5 + 0.5, s0 = sky[0] + (sky[3] - sky[0]) * sk, s1 = sky[1] + (sky[4] - sky[1]) * sk, s2 = sky[2] + (sky[5] - sky[2]) * sk;
        w0 += s0; w1 += s1; w2 += s2; const c = this.trace(x, y, z, dx, dy, dz, 30); if (c < 0) { r += s0; gr += s1; bl += s2; } else { r += L[c * 3]; gr += L[c * 3 + 1]; bl += L[c * 3 + 2]; }
      }
      const j = i * 4, q = B.array; q[j] = Math.min(188, r / w0 * 127.5); q[j + 1] = Math.min(188, gr / w1 * 127.5); q[j + 2] = Math.min(188, bl / w2 * 127.5);
    }
    for (let pass = 0; nb && pass < 5; pass++) { const sum = new Map(), q = B.array; for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k]; if (!bad[a] || a < from) continue; for (let m = 1; m < 3; m++) { const b = I[i + (k + m) % 3]; if (bad[b]) continue; let e = sum.get(a); if (!e) sum.set(a, e = [0, 0, 0, 0]); e[0] += q[b * 4]; e[1] += q[b * 4 + 1]; e[2] += q[b * 4 + 2]; e[3]++; } } if (!sum.size) break; for (const [a, e] of sum) { bad[a] = 0; nb--; for (let k = 0; k < 3; k++) q[a * 4 + k] = e[k] / e[3] * 0.94; } }
    B.needsUpdate = true;
  }
}
const RAYS = (() => { const o = [], n = 22; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, r = Math.sqrt(u * 0.97), a = i * 2.39996; o.push(Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - r * r)); } return new Float32Array(o); })();
