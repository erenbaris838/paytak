// Light in rooms and at night (13.0). Real lamps are expensive, so there are two cheap kinds that reach every material at once:
// up to a dozen lamps that light the inside of their own room and nothing behind its walls, and a map of the town seen from above in which
// every street lamp, shop window and neon sign has left its pool of light.
import * as THREE from 'three';
const N = 12, C = THREE.ShaderChunk, own = v => { v.clone = () => v; return v; };
const P = Array.from({ length: N }, () => own(new THREE.Vector4())), K = Array.from({ length: N }, () => own(new THREE.Vector4())), A = Array.from({ length: N }, () => own(new THREE.Vector4())), B = Array.from({ length: N }, () => own(new THREE.Vector4(0, 0, 0, 1)));
const blank = own(new THREE.DataTexture(new Uint8Array(4), 1, 1)); blank.needsUpdate = true;
const POOL = { value: blank }, PK = own(new THREE.Vector4(0, 0, 1, 0)), PY = own(new THREE.Vector4(0, 4, 0, 0)), CNT = own(new THREE.Vector4(0, 0, 0, 0));
// the same objects for every material, so setting them once is enough
export const GLOW = { uLaP: { value: P }, uLaK: { value: K }, uLaA: { value: A }, uLaB: { value: B }, uLaN: { value: CNT }, uPool: POOL, uPoolK: { value: PK }, uPoolY: { value: PY } };
C.lights_pars_begin = `
uniform vec4 uLaP[ ${N} ], uLaK[ ${N} ], uLaA[ ${N} ], uLaB[ ${N} ], uLaN, uPoolK, uPoolY; uniform sampler2D uPool;
// colour of the light, and how much of the daylight gets into this room
vec4 pkGlow( vec3 w, vec3 n ) {
  vec3 L = vec3( 0.0 ); float dim = 1.0; int c = int( uLaN.x );
  for ( int i = 0; i < ${N}; i ++ ) { if ( i >= c ) break; vec3 a = uLaA[ i ].xyz, b = uLaB[ i ].xyz; if ( w.x < a.x || w.y < a.y || w.z < a.z || w.x > b.x || w.y > b.y || w.z > b.z ) continue;
    vec3 d = uLaP[ i ].xyz - w; float q = dot( d, d ), r = uLaP[ i ].w, f = 1.0 - clamp( q / ( r * r ), 0.0, 1.0 ); float c0 = dot( n, d ) / sqrt( q + 0.02 ); L += uLaK[ i ].rgb * ( f * f / ( 1.0 + q * uLaK[ i ].w ) * max( 0.0, ( c0 + 0.42 ) / 1.42 ) + uLaA[ i ].w * smoothstep( -0.85, 0.05, c0 ) ); dim = min( dim, uLaB[ i ].w ); }
  if ( uPoolK.w > 0.003 ) { vec2 u = ( w.xz - uPoolK.xy ) * uPoolK.z; if ( u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0 ) { vec4 pl = textureLod( uPool, u, 0.0 ); float h = max( 0.0, w.y - ( uPoolY.z > 0.5 ? pl.a * uPoolY.z : uPoolY.x ) ); L += pl.rgb * uPoolK.w * exp( - h / uPoolY.y ) * ( 0.42 + 0.58 * max( 0.0, n.y ) ); } }
  return vec4( L, dim ); }
` + C.lights_pars_begin;
C.lights_fragment_end += `
#ifdef STANDARD
if ( uLaN.x > 0.5 || uPoolK.w > 0.003 ) { vec4 pkL = pkGlow( cameraPosition + ( - vViewPosition ) * mat3( viewMatrix ), geometryNormal * mat3( viewMatrix ) ); reflectedLight.indirectDiffuse *= pkL.w; reflectedLight.indirectSpecular *= mix( pkL.w, 1.0, 0.25 ); reflectedLight.directDiffuse += pkL.rgb * BRDF_Lambert( material.diffuseColor ) * PI; }
#endif
`;
for (const id of ['standard', 'physical', 'lambert', 'phong', 'toon']) if (THREE.ShaderLib[id]) Object.assign(THREE.ShaderLib[id].uniforms, GLOW);

/* ---------------- lamps of a world ---------------- */
// w.glow = [{ x, y, z, r: how far it reaches, c: colour, k: strength, fall: how fast it fades, amb: what the room gets everywhere, box: [x0, y0, z0, x1, y1, z1], on: () => 0..1, near: how close you have to be }]
const col = new THREE.Color(), HMAX = 80;
export function glowStep(w, cams) {
  const L = w.glow; if (!L || !L.length || !cams.length) { CNT.x = 0; return; } const S = [];
  for (const q of L) { let d = 1e9; for (const c of cams) { const p = c.position, b = q.box, x = Math.max(b[0] - p.x, 0, p.x - b[3]), y = Math.max(b[1] - p.y, 0, p.y - b[4]), z = Math.max(b[2] - p.z, 0, p.z - b[5]); d = Math.min(d, Math.hypot(x, y, z) + Math.hypot(q.x - p.x, q.z - p.z) * 0.12); } const on = q.on ? q.on() : 1; if (d < (q.near || 60) && (on > 0.004 || q.dim < 1)) S.push([d, q, on]); }
  S.sort((a, b) => a[0] - b[0]); const n = Math.min(N, S.length); CNT.x = n; for (let i = 0; i < n; i++) { const [d, q, on] = S[i], f = on * Math.min(1, ((q.near || 60) - d) / 12) * q.k; col.set(q.c); P[i].set(q.x, q.y, q.z, q.r); K[i].set(col.r * f, col.g * f, col.b * f, q.fall ?? 0.16); A[i].set(q.box[0], q.box[1], q.box[2], q.amb ?? 0.05); B[i].set(q.box[3], q.box[4], q.box[5], 1 - (1 - (q.dim ?? 1)) * Math.min(1, ((q.near || 60) - d) / 12)); }
}
// L: [x, z, radius, colour, strength]; a picture of all pools of light, seen from above
// at(x, z): how high the ground is, for land with hills (kept in the picture's transparency)
export function poolMap(L, x0, z0, size, n = 1024, at) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), s = n / size; g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter';
  for (const [x, z, r, co, k, w, d] of L) { col.set(co); const X = (x - x0) * s, Y = (z - z0) * s, R = r * s, f = a => `rgba(${Math.round(col.r ** 0.4545 * 255)},${Math.round(col.g ** 0.4545 * 255)},${Math.round(col.b ** 0.4545 * 255)},${(a * k).toFixed(3)})`; g.save(); g.translate(X, Y); if (w) g.scale(w, d || 1); const q = g.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, f(1)); q.addColorStop(0.25, f(0.62)); q.addColorStop(0.6, f(0.18)); q.addColorStop(1, f(0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, 6.3); g.fill(); g.restore(); }
  let t; if (at) { const d = g.getImageData(0, 0, n, n).data, a = new Uint8Array(n * n * 4); a.set(d); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a[(j * n + i) * 4 + 3] = Math.max(0, Math.min(255, Math.round((at(x0 + (i + 0.5) / s, z0 + (j + 0.5) / s) + 0.4) / HMAX * 255))); t = own(new THREE.DataTexture(a, n, n, THREE.RGBAFormat)); t.needsUpdate = true; } else t = own(new THREE.CanvasTexture(c)); PY.z = at ? HMAX : 0; t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; POOL.value = t; PK.set(x0, z0, 1 / size, 0); return t;
}
export const poolOn = (k, y = 3, fall = 5) => { PK.w = k; PY.x = y; PY.y = fall; };
export function glowOff() { CNT.x = 0; PK.w = 0; if (POOL.value !== blank) { POOL.value.dispose(); POOL.value = blank; } }
