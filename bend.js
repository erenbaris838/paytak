// Winding worlds. The physics of a level runs along one axis, which is simple and exact; the picture is laid along a winding path:
// every point is turned and shifted by the path at its own place, so roads snake left and right, double back and climb,
// and nobody can feel a seam, because players, camera, light and shadows all go through the same map.
import * as THREE from 'three';
const N = 1024, O = 64, C = THREE.ShaderChunk, V3 = THREE.Vector3, data = new Float32Array(N * 4), tex = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat, THREE.FloatType);
tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.clone = () => tex; tex.needsUpdate = true;
const K = new THREE.Vector4(0, 0, 0, 0); K.clone = () => K;
export const BEND = { uBend: { value: tex }, uBendK: { value: K } };
export const BEND_GLSL = `#ifndef PK_BEND
#define PK_BEND
uniform highp sampler2D uBend; uniform vec4 uBendK;
vec4 pkB( float z ) { float t = clamp( z + ${O}.0, 0.0, ${N - 2}.0 ), i = floor( t ); return mix( texelFetch( uBend, ivec2( int( i ), 0 ), 0 ), texelFetch( uBend, ivec2( int( i ) + 1, 0 ), 0 ), t - i ); }
vec3 pkBend( vec3 w ) {
#ifndef PK_FLAT
  if ( uBendK.x > 0.5 ) { vec4 b = pkB( w.z ); float c = cos( b.z ), s = sin( b.z ), e = w.z + ${O}.0 - clamp( w.z + ${O}.0, 0.0, ${N - 2}.0 ); return vec3( b.x + c * w.x + s * e, w.y + b.w, b.y - s * w.x + c * e ); }
#endif
  return w; }
#endif
`;
C.clipping_planes_pars_vertex += '\n' + BEND_GLSL;
const swap = (k, a, b) => { if (!C[k].includes(a)) console.warn('bend: ' + k); C[k] = C[k].replace(a, b); };
swap('project_vertex', 'mvPosition = modelViewMatrix * mvPosition;', 'mvPosition = modelMatrix * mvPosition; mvPosition.xyz = pkBend( mvPosition.xyz ); mvPosition = viewMatrix * mvPosition;');
swap('worldpos_vertex', 'worldPosition = modelMatrix * worldPosition;', 'worldPosition = modelMatrix * worldPosition; worldPosition.xyz = pkBend( worldPosition.xyz );');
C.defaultnormal_vertex += `
#ifndef PK_FLAT
if ( uBendK.x > 0.5 ) { vec4 pkw = vec4( position, 1.0 );
  #ifdef USE_INSTANCING
    pkw = instanceMatrix * pkw;
  #endif
  float pkh = pkB( ( modelMatrix * pkw ).z ).z, pkc = cos( pkh ), pks = sin( pkh ); mat3 pkv = mat3( viewMatrix ); vec3 pkn = transpose( pkv ) * transformedNormal; transformedNormal = pkv * vec3( pkc * pkn.x + pks * pkn.z, pkn.y, - pks * pkn.x + pkc * pkn.z ); }
#endif`;
{ const s = THREE.ShaderLib.sprite, a = 'vec4 mvPosition = modelViewMatrix[ 3 ];', b = 'vec4 mvPosition = viewMatrix * vec4( pkBend( modelMatrix[ 3 ].xyz ), 1.0 );'; for (const o of [s, C]) { const k = o === s ? 'vertexShader' : 'sprite_vert'; if (o[k].includes(a)) o[k] = o[k].replace(a, b); } }
// materials with a vertex shader of their own that is nothing special
export const bent = m => { m.uniforms.uBend = BEND.uBend; m.uniforms.uBendK = BEND.uBendK; m.vertexShader = BEND_GLSL + m.vertexShader.replace(/projectionMatrix\s*\*\s*modelViewMatrix\s*\*\s*vec4\(\s*position\s*,\s*1\.0?\s*\)/, 'projectionMatrix * viewMatrix * vec4( pkBend( ( modelMatrix * vec4( position, 1.0 ) ).xyz ), 1.0 )'); return m; };

/* ---------------- the path ---------------- */
export const path = {
  on: false, k: 0,
  at(z, o = {}) { const t = Math.max(0, Math.min(N - 2, z + O)), i = Math.floor(t), f = t - i, a = i * 4, e = z + O - t; for (let j = 0; j < 4; j++) this._s[j] = data[a + j] + (data[a + 4 + j] - data[a + j]) * f; const s = this._s; o.h = s[2]; o.x = s[0] + Math.sin(s[2]) * e; o.z = s[1] + Math.cos(s[2]) * e; o.y = s[3]; return o; }, _s: [0, 0, 0, 0], _o: {},
  // a place in the level -> where it is drawn
  put(v) { if (!this.on) return v; const o = this.at(v.z, this._o), c = Math.cos(o.h), s = Math.sin(o.h); return v.set(o.x + c * v.x, v.y + o.y, o.z - s * v.x); },
  turn(z) { return this.on ? this.at(z, this._o).h : 0; },
  // a camera that was set up in the level's own space, looking at something at `t`
  cam(cam, t) { if (!this.on) return; const o = this.at(t.z, this._o), c = Math.cos(o.h), s = Math.sin(o.h), p = cam.position, dx = p.x - t.x, dz = p.z - t.z, bx = o.x + c * t.x, bz = o.z - s * t.x; p.set(bx + c * dx + s * dz, p.y + o.y, bz - s * dx + c * dz); cam.quaternion.premultiply(this._q.setFromAxisAngle(UP, o.h)); }, _q: new THREE.Quaternion(),
  off() { this.on = false; K.x = 0; this.k = 0; },
  // heads: turning per metre at each metre from -O on; ups: height offsets
  set(turns, ups, h0 = 0) { let h = h0, x = 0, z = -O; this.k = 0; for (let i = 0; i < N; i++) { data.set([x, z, h, ups ? ups[i] || 0 : 0], i * 4); const d = turns[i] || 0; this.k = Math.max(this.k, Math.abs(d)); const m = h + d / 2; x += Math.sin(m); z += Math.cos(m); h += d; } tex.needsUpdate = true; this.on = this.k > 0; K.x = this.on ? 1 : 0; },
  O, N
};
const UP = new V3(0, 1, 0);
// what the camera sees has to be worked out where things are drawn, not where they are in the level
{ const F = THREE.Frustum.prototype, os = F.intersectsSphere, oo = F.intersectsObject, op = F.intersectsSprite, S = new THREE.Sphere(); let flat = false;
  F.intersectsSphere = function (s) { if (!path.on || flat) return os.call(this, s); S.copy(s); path.put(S.center); S.radius = s.radius * 1.04 + s.radius * s.radius * 0.6 * path.k; return os.call(this, S); };
  F.intersectsObject = function (o) { flat = !!(o.material && o.material.defines && o.material.defines.PK_FLAT !== undefined); const r = oo.call(this, o); flat = false; return r; };
  F.intersectsSprite = function (s) { return op.call(this, s); }; }
{ const P = THREE.PointLight.prototype, up = THREE.Object3D.prototype.updateMatrixWorld, v = new V3(); P.updateMatrixWorld = function (f) { up.call(this, f); if (path.on) { v.setFromMatrixPosition(this.matrixWorld); path.put(v); this.matrixWorld.setPosition(v); } }; }

// the shape of a level's path: bends where the level is narrow, straight where it is wide, never through itself.
// wide(z) = how far things reach to the side; the same id always gives the same path
export function wind(id, z0, z1, wide, o = {}) {
  let hs = 2166136261; for (const c of id) { hs ^= c.charCodeAt(0); hs = Math.imul(hs, 16777619); } const rnd = () => { hs = Math.imul(hs ^ (hs >>> 15), 2246822519); hs ^= hs >>> 13; return (hs >>> 0) / 4294967296; };
  const w = new Float32Array(N); for (let i = 0; i < N; i++) { let m = 6; for (let k = -9; k <= 9; k += 3) m = Math.max(m, wide(i - O + k)); w[i] = Math.min(o.max || 0.026, 0.42 / m); }
  let best = null, score = -1; const from = Math.round(z0 + O), to = Math.round(z1 + O);
  for (let q = 0; q < 90; q++) { const t = new Float32Array(N); let i = from + 6, dir = rnd() < 0.5 ? 1 : -1; while (i < to) { const len = 26 + rnd() * 60, rest = 4 + rnd() * 12, a = 0.7 + rnd() * 0.3; for (let k = 0; k < len && i < to; k++, i++) t[i] = dir * w[i] * a * Math.min(1, k / 7, (len - k) / 7); i += rest; dir = rnd() < 0.72 ? -dir : dir; }
    let h = 0, x = 0, z = 0; const P = []; for (let k = from; k <= to; k++) { x += Math.sin(h); z += Math.cos(h); h += t[k]; if ((k - from) % 6 === 0) P.push([x, z]); } let near = 1e9; for (let a = 0; a < P.length; a++) for (let b = a + 9; b < P.length; b++) near = Math.min(near, Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1])); if (near < 40) continue; let turn = 0; for (const v of t) turn += Math.abs(v); const L = to - from, e = Math.hypot(P[P.length - 1][0], P[P.length - 1][1]) / Math.max(1, L), sc = turn / L * 40 + (1 - e) * 1.6; if (sc > score) { score = sc; best = t; } }
  if (!best) return null; const up = new Float32Array(N), amp = o.hills ?? 2.6; let a = rnd() * 6; for (let i = 0; i < N; i++) { const k = Math.min(1, Math.max(0, (i - from) / 24)) * Math.min(1, Math.max(0, (to - i) / 24)); up[i] = amp * k * (Math.sin((i - from) * 0.045 + a) - Math.sin(a) * (1 - Math.min(1, (i - from) / 30))); } path.set(best, amp ? up : null); return best;
}
