// A wall that plays along (13.0). Whoever walks into the light on it becomes a shadow there, and whatever stands between the lamp and the wall is
// ground under the shadow's feet: push a toy towards the lamp and its shadow grows, move the lamp and all of them walk. The picture of the shadows
// is taken from where the lamp is, so it is right by itself; what one stands on is worked out from the same lamp.
// The people in the wall really are behind it (z = ZS), where nothing else is. Everybody's own screen can tell from where they are.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { live } from './kit.js';
const V3 = THREE.Vector3, D = R.ColliderDesc, S = Math.sin, C = Math.cos, PI = Math.PI, H = PI / 2, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
export const ZS = -14;
const LT = 20, LP = 21, LF = 22, FOOT = 0.68, NP = 6;   // layers: what throws a shadow from the lamp; people in the wall; flat things that live in the wall
const inWall = p => p.z < -6;

/* ---------------- flat shapes ---------------- */
// the outline round some points, anticlockwise
export function hull2(P) {
  const L = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), X = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = L => { const h = []; for (const p of L) { while (h.length > 1 && X(h[h.length - 2], h[h.length - 1], p) <= 1e-6) h.pop(); h.push(p); } h.pop(); return h; };
  return L.length < 3 ? L : half(L).concat(half(L.reverse()));
}
const poly = p => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { p, x0, x1, y0, y1 }; };
// how high it is at x
function topAt(q, x) { let t = -1e9; const P = q.p; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (x < Math.min(a[0], b[0]) || x > Math.max(a[0], b[0])) continue; const w = b[0] - a[0], y = Math.abs(w) < 1e-6 ? Math.max(a[1], b[1]) : a[1] + (b[1] - a[1]) * (x - a[0]) / w; if (y > t) t = y; } return t; }
// how deep a point is inside it (< 0: outside)
function depth(q, x, y) { let d = 1e9; const P = q.p; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1; d = Math.min(d, (ex * (y - a[1]) - ey * (x - a[0])) / l); } return d; }

/* ---------------- the pictures ---------------- */
const NOISE = `float hs(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + vec2(1., 1.)), f.x), f.y); }`;
function wallMat(s, base) {
  const m = new THREE.MeshStandardMaterial(base); m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, s.u); sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = `varying vec3 vWp; uniform sampler2D thMask; uniform vec4 thBox, thPool; uniform vec3 thCol; uniform float thOn, thT; uniform vec4 thP[ ${NP} ]; uniform vec3 thC[ ${NP} ];
      vec2 mk( vec2 p ) { vec2 u = ( p - thBox.xy ) / thBox.zw; return u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0 ? vec2( 0.0 ) : texture2D( thMask, u ).rg; }
      vec2 soft( vec2 p, float e ) { vec2 s = mk( p ) * 2.0; for ( int i = 0; i < 8; i ++ ) { float a = float( i ) * 0.7853982 + 0.3; s += mk( p + vec2( cos( a ), sin( a ) ) * e * ( i % 2 == 0 ? 1.0 : 0.55 ) ); } return s / 10.0; }
      ${NOISE}
      ` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 pkS = soft( vWp.xy, 0.055 ); float pkK = length( ( vWp.xy - thPool.xy ) / thPool.zw ), pkI = ( 1.0 - smoothstep( 0.86, 1.0, pkK ) ) * mix( 1.18, 0.62, pkK * pkK ) + 0.10 * ( 1.0 - smoothstep( 0.98, 1.35, pkK ) );
      pkI *= 1.0 - 0.10 * smoothstep( 0.60, 0.66, pkK ) * ( 1.0 - smoothstep( 0.70, 0.78, pkK ) ); totalEmissiveRadiance += diffuseColor.rgb * thCol * thOn * pkI * ( 1.0 - pkS.r * 0.985 );`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      gl_FragColor.rgb *= 1.0 - 0.45 * pkS.r * thOn * min( 1.0, pkI * 1.4 ); float pkW = soft( vWp.xy, 0.20 ).g; vec3 pkR = vec3( 0.0 ); float pkD = 1e3, pkE = 0.0;
      if ( pkW > 0.002 ) { for ( int i = 0; i < ${NP}; i ++ ) { if ( thP[ i ].z == 0.0 ) continue; vec2 q = vWp.xy - thP[ i ].xy; float d = dot( q, q ); if ( d < pkD ) { pkD = d; pkR = thC[ i ]; vec2 e = ( q - vec2( thP[ i ].z * 0.115, 0.56 ) ) / vec2( 0.046, 0.074 * thP[ i ].w ); pkE = 1.0 - smoothstep( 0.75, 1.0, length( e ) ); } } }
      gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 0.004, 0.003, 0.012 ), pkS.g ); gl_FragColor.rgb += pkR * clamp( pkW - pkS.g * 0.72, 0.0, 1.0 ) * 1.5; gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 2.6 ), pkE * step( 0.5, pkS.g ) );`);
  }; m.customProgramCacheKey = () => 'shadowwall'; return m;
}
const DOOR_W = 1.12, DOOR_H = 1.95;
const doorMat = u => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: `varying vec2 p; uniform float t, near; ${NOISE}
    void main() { vec2 q = p; float d = q.y < ${DOOR_H.toFixed(2)} ? abs( q.x ) - ${DOOR_W.toFixed(2)} : length( q - vec2( 0.0, ${DOOR_H.toFixed(2)} ) ) - ${DOOR_W.toFixed(2)}; d += ( ns( q * 3.0 + t * 0.7 ) - 0.5 ) * 0.09;
      float in_ = 1.0 - smoothstep( -0.05, 0.0, d ), rim = exp( - abs( d ) * 9.0 ), glow = exp( - max( d, 0.0 ) * 2.6 ) * 0.40; float s = ns( vec2( q.x * 2.2 + sin( q.y * 2.0 + t ) * 0.5, q.y * 1.3 - t * 0.9 ) ) * ns( vec2( q.x * 4.0, q.y * 3.0 - t * 1.6 ) );
      vec3 c = mix( vec3( 0.010, 0.006, 0.035 ), vec3( 0.24, 0.12, 0.55 ), s * 1.6 ); vec3 g = mix( vec3( 1.0, 0.70, 0.28 ), vec3( 0.55, 0.85, 1.0 ), 0.5 + 0.5 * sin( t * 1.1 + q.y * 1.4 ) );
      float v = abs( q.x ), a = fract( t * 1.3 ), k = near * smoothstep( 0.10, 0.05, abs( q.y - ( 1.62 - a * 0.7 ) - v * 0.8 ) ) * step( v, 0.42 ) * ( 1.0 - abs( a * 2.0 - 1.0 ) );
      vec3 o = c * in_ + g * ( rim * ( 1.5 + near ) + glow * 0.7 ) + vec3( 1.6 ) * k; gl_FragColor = vec4( o, clamp( in_ * 0.96 + rim + glow * 0.8, 0.0, 1.0 ) ); if ( q.y < 0.0 ) discard; }` });

/* ---------------- the theatre of a level ---------------- */
export class Theatre {
  constructor(B) {
    this.B = B; this.stages = []; this.doors = []; this.n = 0; this.w = new Map(); B.theatre = this; B.camHook = (L, v, dt) => this.camera(L, v, dt);
    const basic = o => new THREE.MeshBasicMaterial(Object.assign({ depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }, o)), add = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true };
    this.mt = basic({ color: '#ff0000' }); this.mp = basic(Object.assign({ color: '#00ff00' }, add)); this.pc = new THREE.PerspectiveCamera(50, 1, 0.3, 200); this.oc = new THREE.OrthographicCamera(-1, 1, 1, 0, 0.1, 40);
    this.pc.layers.set(LT); this.oc.layers.set(LP); this.pc.matrixAutoUpdate = this.oc.matrixAutoUpdate = true;
    B.devices.push({ kind: 'theatre', step: dt => this.step(dt) }); B.anim.push((t, dt) => this.draw(t, dt || 0.016));
  }
  // a piece of the wall from x0 to x1, h high. o.lamp: { q: something that moves (or nothing), x, y, z: from there }, o.pool: [middle x, y, half width, half height]
  stage(x0, x1, h, o) {
    const B = this.B, hi = B.gfx.quality === 'high', N = hi ? 1792 : B.gfx.quality === 'medium' ? 1408 : 1024, T = new THREE.WebGLRenderTarget(N, Math.round(N * h / (x1 - x0)), { depthBuffer: false, samples: B.gfx.quality === 'low' ? 0 : 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    T.texture.userData.perLevel = true; const s = { x0, x1, h, T, q: o.lamp.q || null, o: o.lamp, lamp: new V3(), pup: [], on: 0, act: false, col: o.col || '#ffd08a', pool: o.pool || [(x0 + x1) / 2, h * 0.42, (x1 - x0) * 0.5, h * 0.62], k: o.k || 1.55 }, c = new THREE.Color(s.col).multiplyScalar(s.k);
    s.u = { thMask: { value: T.texture }, thBox: { value: new THREE.Vector4(x0, 0, x1 - x0, h) }, thPool: { value: new THREE.Vector4(...s.pool) }, thCol: { value: new V3(c.r, c.g, c.b) }, thOn: { value: 0 }, thT: { value: 0 }, thP: { value: Array.from({ length: NP }, () => new THREE.Vector4()) }, thC: { value: Array.from({ length: NP }, () => new V3()) } };
    const [wa, wb] = o.wx || [x0, x1], hh = o.H || h, m = live(new THREE.Mesh(new THREE.PlaneGeometry(wb - wa, hh).translate((wa + wb) / 2, hh / 2, 0.02), wallMat(s, o.wall))); { const U = m.geometry.attributes.uv, P = m.geometry.attributes.position, k = o.rep || 0.1; for (let i = 0; i < U.count; i++) U.setXY(i, P.getX(i) * k, P.getY(i) * k); } m.receiveShadow = true; B.root.add(m); s.mesh = m;
    B.staticCol(D.cuboid((x1 - x0) / 2 + 2, 1, 8), (x0 + x1) / 2, -1, ZS); for (const [x, d] of [[x0, -1], [x1, 1]]) B.staticCol(D.cuboid(1, 40, 8), x + d, 40, ZS); s.keep = o.keep || 0; this.lampAt(s); this.beam(s); this.stages.push(s);
    // the light of the lamp on everything else in the room
    B.glow = B.glow || []; s.glow = { x: s.lamp.x, y: s.lamp.y, z: s.lamp.z, r: 46, c: s.col, k: 2.6, fall: 0.012, amb: 0.02, dim: 1, near: 900, box: [x0 - 6, -1, 0.6, x1 + 6, 60, 70], on: () => s.on }; B.glow.push(s.glow); return s;
  }
  lampAt(s) { const o = s.o; if (s.q) { const g = s.q.g.position; s.lamp.set(g.x + o.x, g.y + o.y, g.z + o.z); } else s.lamp.set(o.x, o.y, o.z); return s.lamp; }
  // what the lamp's light looks like in the dust of the room
  beam(s) {
    const n = 40, g = new THREE.BufferGeometry(), P = new Float32Array((n + 1) * 6), A = new Float32Array((n + 1) * 2), I = []; for (let i = 0; i <= n; i++) { A[i * 2] = 0; A[i * 2 + 1] = 1; if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 1)); g.setIndex(I);
    const m = live(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(s.col) }, on: s.u.thOn }, vertexShader: 'attribute float a; varying float k; varying vec3 w; void main() { k = a; w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: `varying float k; varying vec3 w; uniform vec3 c; uniform float on; ${NOISE} void main() { float d = 0.75 + 0.5 * ns( w.xy * 0.35 + w.z * 0.2 ); vec3 v = cameraPosition - w; float l = length( v ); d *= smoothstep( 0.04, 0.55, abs( dot( normalize( cross( dFdx( w ), dFdy( w ) ) ), v / l ) ) ) * smoothstep( 2.0, 16.0, l ); gl_FragColor = vec4( c * on * d * mix( 0.12, 0.012, pow( k, 0.45 ) ) * smoothstep( 0.5, 12.0, w.z ), 1.0 ); }` }))); m.frustumCulled = false; m.renderOrder = 8; this.B.root.add(m); s.beam = m; s.bAt = new V3(1e9);
  }
  aim(s) { const L = s.lamp, P = s.beam.geometry.attributes.position, n = P.count / 2 - 1, [cx, cy, rx, ry] = s.pool; if (s.bAt.distanceToSquared(L) < 1e-4) return; s.bAt.copy(L); for (let i = 0; i <= n; i++) { const a = i / n * PI * 2; P.setXYZ(i * 2, L.x + C(a) * 0.55, L.y + S(a) * 0.55, L.z - 0.4); P.setXYZ(i * 2 + 1, cx + C(a) * rx, Math.max(0, cy + S(a) * ry), 0.1); } P.needsUpdate = true; }
  col() { return this.B.staticCol(D.cuboid(0.5, 0.5, 0.5).setFriction(0.6), 0, -400, ZS); }
  // something that stands in the light. q: made with B.solid (or tracked: { b, g }), P: [[x, y, z], ...] for every convex piece of it, seen from q
  puppet(s, q, P, o = {}) { const u = Object.assign({ q, P, polys: P.map(() => null), cols: P.map(() => this.col()), at: new THREE.Matrix4().set(...Array(16).fill(9)), lamp: new V3(1e9), solid: true, seen: true }, o); s.pup.push(u); if (q.g) this.tag(q.g, true); return u; }
  // the convex pieces of something drawn with blocks (B.solid keeps them in q.sol)
  static pieces(sol, all) { return sol.filter(S => all ? S.tag !== 'thin' : S.tag !== 'ghost' && S.tag !== 'thin').map(S => { const m = new Map(); for (const f of S.f) for (const p of f.p) m.set(p.map(v => v.toFixed(3)).join(), p); return [...m.values()]; }); }
  tag(o, on) { o.traverse(m => { if (m.isMesh) m.layers[on ? 'enable' : 'disable'](LT); }); }
  // something flat that lives in the wall itself. F: [[[x, y], ...], ...] convex pieces; at: () => [x, y, turned by]; colour does not matter, it is a shadow
  flat(s, F, at, o = {}) {
    const g = live(new THREE.Group()), P = [], I = []; for (const f of (o.draw || []).concat(F)) { const b = P.length / 3; for (const [x, y] of f) P.push(x, y, 0); for (let i = 1; i < f.length - 1; i++) I.push(b, b + i, b + i + 1); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); const m = new THREE.Mesh(G, this.mt); m.layers.set(LF); m.frustumCulled = false; g.add(m); this.B.root.add(g); g.position.z = ZS;
    const u = Object.assign({ F, at, g, polys: F.map(() => null), cols: o.air ? [] : F.map(() => this.col()), last: [1e9, 0, 0], on: () => true, solid: !o.air, seen: true }, o); s.pup.push(u); return u;
  }
  // a way in and out: at x on the wall, y above the floor. o.out: false: only inwards; o.z: how far from the wall one lands outside
  door(x, y, o = {}) {
    const u = { t: { value: 0 }, near: { value: 0 } }, m = live(new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5).translate(0, 2.0, 0), doorMat(u))); m.position.set(x, y, 0.07); m.renderOrder = 6; this.B.root.add(m); const d = Object.assign({ x, y, z: 1.7, u, m, on: () => true }, o); this.doors.push(d); return d;
  }
  stageAt(x) { let b = null, e = 1e9; for (const s of this.stages) { const d = Math.max(0, s.x0 - x, x - s.x1); if (d < e) { e = d; b = s; } } return b; }

  /* ---------- sixty times a second, where the game is worked out ---------- */
  put(c, q) { const P = q.p, n = P.length, v = new Float32Array(n * 6); for (let i = 0; i < n; i++) { v[i * 6] = v[i * 6 + 3] = P[i][0]; v[i * 6 + 1] = v[i * 6 + 4] = P[i][1]; v[i * 6 + 2] = -8; v[i * 6 + 5] = 8; } try { c.setShape(new R.ConvexPolyhedron(v, null)); } catch (e) { return false; } return true; }
  set(u, i, p) { const c = u.cols[i], q = p && p.length > 2 ? poly(p) : null, ok = q && q.x1 - q.x0 > 0.05 && q.y1 - q.y0 > 0.05 && q.y1 > 0.02; u.polys[i] = ok ? q : null; if (!c) return; if (ok && u.solid && this.put(c, q)) { c.setTranslationWrtParent({ x: 0, y: 0, z: ZS }); c.setEnabled(true); } else c.setEnabled(false); }
  cast(s, u) {   // from the lamp through every corner to the wall
    const L = s.lamp, b = u.q.b, t = b ? b.translation() : u.q.g.position, r = b ? b.rotation() : u.q.g.quaternion; _m.compose(_a.set(t.x, t.y, t.z), _q.set(r.x, r.y, r.z, r.w), _one); if (u.lamp.distanceToSquared(L) < 1e-7 && same(_m, u.at)) return; u.lamp.copy(L); u.at.copy(_m);
    u.P.forEach((P, i) => { const o = []; let out = false; for (const p of P) { _a.set(p[0], p[1], p[2]).applyMatrix4(_m); if (_a.z > L.z - 0.5 || _a.z < 0) { out = true; break; } const k = L.z / (L.z - _a.z); o.push([L.x + (_a.x - L.x) * k, L.y + (_a.y - L.y) * k]); } if (out) { this.set(u, i, null); return; } const h = hull2(o), q = h.length > 2 ? poly(h) : null; this.set(u, i, q && q.x1 > (u.from ?? s.x0 - 1) && q.x0 < s.x1 + 1 && q.y0 < s.h + 8 ? h : null); });
  }
  body(s, p) {   // a friend who stands in the light is a mountain
    let u = s.pup.find(q => q.pl === p.id); if (!u) { u = { pl: p.id, polys: [null, null], cols: [this.col(), this.col()], solid: true }; s.pup.push(u); } const c = p.cur.p, L = s.lamp; if (c.z > L.z - 0.8 || c.z < 0.2 || p.flop > 0) { this.set(u, 0, null); this.set(u, 1, null); return u; }
    const k = L.z / (L.z - c.z), z = p.sz || 1, at = (x, y) => [L.x + (c.x + x * z - L.x) * k, L.y + (c.y + y * z - L.y) * k], ring = (y0, y1, r, n = 7) => { const o = []; for (const [y, d] of [[y0, 1], [y1, 0]]) for (let i = 0; i <= n; i++) { const a = PI * (i / n) + d * PI; o.push(at(C(a) * r, y + S(a) * r)); } return hull2(o); }; this.set(u, 0, ring(-0.40, 0.20, 0.27)); this.set(u, 1, ring(0.56, 0.60, 0.20)); return u;
  }
  under(p) { const c = p.cur.p, f = c.y - FOOT * (p.sz || 1); let b = null; for (const s of this.stages) { if (!s.act || c.x < s.x0 - 2 || c.x > s.x1 + 2) continue; for (const u of s.pup) if (u.solid) u.polys.forEach((q, i) => { if (!q || c.x < q.x0 - 0.22 || c.x > q.x1 + 0.22) return; const X = cl(c.x, q.x0 + 1e-3, q.x1 - 1e-3), t = topAt(q, X); if (t > f - 0.30 && t < f + 0.26 && (!b || t > b.t)) b = { u, i, t, X, k: (X - q.x0) / (q.x1 - q.x0) }; }); } return b; }
  step(dt) {
    const B = this.B, W = B.players.filter(p => inWall(p.cur.p)); for (const s of this.stages) { this.lampAt(s); if (s.q && s.q.b) { const t = s.q.b.translation(); s.lamp.set(t.x + s.o.x, t.y + s.o.y, t.z + s.o.z); } s.act = B.players.some(p => p.cur.p.x > s.x0 - 14 && p.cur.p.x < s.x1 + 14); }
    const on = W.map(p => p.ground || p.wallOn ? this.under(p) : null);
    for (const s of this.stages) { if (!s.act) continue; for (const u of s.pup) { if (u.pl != null) continue; if (u.F) { const [x, y, a] = u.at(B.time, dt), l = u.last, w = u.on(); if (w !== u.was) { u.was = w; u.solid = w && !u.air; l[0] = 1e9; } if (l[0] !== x || l[1] !== y || l[2] !== a) { u.last = [x, y, a]; const c = C(a), n = S(a); if (u.cols.length || !u.air) u.F.forEach((f, i) => this.set(u, i, w ? f.map(([X, Y]) => [x + X * c - Y * n, y + X * n + Y * c]) : null)); } } else { const w = !u.on || u.on(); if (w !== u.was) { u.was = w; u.solid = w; u.lamp.x = 1e9; } this.cast(s, u); } }
      for (const p of B.players) if (!inWall(p.cur.p) && p.cur.p.x > s.x0 - 8 && p.cur.p.x < s.x1 + 8) this.body(s, p).see = B.time; for (const u of s.pup) if (u.pl != null && u.see !== B.time && u.polys.some(Boolean)) { this.set(u, 0, null); this.set(u, 1, null); } }
    W.forEach((p, n) => {
      const b = p.body, t = b.translation(), v = b.linvel(), o = on[n]; let x = t.x, y = t.y, vy = v.y; p.wallOn = false;
      if (o && o.u.polys[o.i]) { const q = o.u.polys[o.i], X = q.x0 + (q.x1 - q.x0) * o.k, T = topAt(q, X), vx = cl((X - o.X) / dt, -26, 26), up = (T - o.t) / dt; p.frame = p.frame || { x: 0, z: 0 }; p.frame.x += (vx - p.frame.x) * 0.6; p.frame.z = 0; if (Math.abs(up) < 45 && Math.abs(up) > 0.02 && v.y < 3.5) { y += T - o.t; if (up > 3.4) { vy = Math.max(vy, Math.min(17, up)); if (up > 7) B.ev('launch', p.cur.p, p.slot, 0.5); } } p.wallOn = v.y < 3.5; } else { p.frame = p.frame || { x: 0, z: 0 }; if (p.ground) p.frame.x *= 0.8; }
      // swallowed by a shadow that grew: out at the top
      let d = y < FOOT - 0.12 ? 1 : 0; const s = this.stageAt(x); for (const u of s.pup) if (u.solid) for (const q of u.polys) if (q && x > q.x0 && x < q.x1) for (const h of [0, 0.42]) if (y + h > q.y0 && y + h < q.y1) d = Math.max(d, depth(q, x, y + h)); p.wallIn = d > 0.12 ? (p.wallIn || 0) + dt : 0; if (p.wallIn > 0.16) { let T = -1e9; for (const u of s.pup) if (u.solid) for (const q of u.polys) if (q && x > q.x0 && x < q.x1) { const h = topAt(q, x); if (h > y - 0.7 && h > T && h < y + 12) T = h; } if (T < -1e8 && y < FOOT) T = 0; if (T > -1e8) { y = T + FOOT + 0.06; vy = 3; p.wallIn = 0; B.ev('pop', p.cur.p, p.slot); } }
      if (Math.abs(t.z - ZS) > 1e-4 || y !== t.y || x !== t.x) b.setTranslation({ x, y, z: ZS }, true); b.setLinvel({ x: v.x, y: vy, z: 0 }, true); const i = p.input; p.wallCD = Math.max(0, (p.wallCD || 0) - dt); p.wallT = 0;
      const dr = p.wallCD <= 0 && p.ground && p.flop <= 0 && Math.abs(i.mz) > 0.5 && Math.abs(i.mx) < 0.75 ? this.doors.find(q => q.out !== false && q.on() && Math.abs(q.x - x) < 1.05 && Math.abs(q.y + FOOT - y) < 0.7) : null; i.mz = 0; if (dr) this.leave(p, dr);
    });
    for (const p of B.players) { if (inWall(p.cur.p)) continue; if (p.frame && p.wallF) { p.frame = null; p.wallF = false; } p.wallCD = Math.max(0, (p.wallCD || 0) - dt); const c = p.cur.p; if (c.z > 1.15 || p.wallCD > 0 || p.flop > 0 || p.seat) { p.wallT = 0; continue; } const d = this.doors.find(q => q.on() && Math.abs(q.x - c.x) < 1.15 && Math.abs(q.y + FOOT - c.y) < 0.9); if (!d || p.input.mz > -0.25) { p.wallT = 0; continue; } p.wallT = (p.wallT || 0) + dt; if (p.wallT > 0.1) this.enter(p, d); }
    // flat again only behind the wall: whoever is put back to a flag stands in the room
  }
  enter(p, d) { const B = this.B; B.ev('intoPic', { x: d.x, y: d.y + 1, z: 0.6 }, p.slot, 1); B.ev('poof', { x: d.x, y: d.y + 1.2, z: 0.6 }, p.slot); p.teleport(d.x, d.y + FOOT + 0.05, ZS); p.facing = p.input.yaw = H; p.wallCD = 0.6; p.frame = { x: 0, z: 0 }; p.wallF = true; if (d.into) d.into(p); }
  leave(p, d) { const B = this.B; p.frame = null; p.wallF = false; B.ev('outPic', { x: d.x, y: d.y + 1, z: 0.6 }, p.slot, 1); B.ev('poof', { x: d.x, y: d.y + 1.2, z: 0.8 }, p.slot); p.teleport(d.x, d.y + FOOT + 0.05, d.z); p.facing = 0; p.wallCD = 1.0; if (d.outof) d.outof(p); }

  /* ---------- once per picture, on every screen ---------- */
  draw(t, dt) {
    const B = this.B, g = B.gfx, r = g.renderer, cams = g._cams || []; this.n++; const W = [];
    let i = 0; for (const [id, v] of B.views) { const w = inWall(v.root.position); if (v._tl !== w || (this.n + i) % 24 === 0) { v._tl = w; for (const o of [v.root, v.limbs]) if (o) o.traverse(m => { if (m.isMesh && !(m.material && m.material.transparent && m.material.depthWrite === false)) { m.layers[w ? 'disable' : 'enable'](LT); m.layers[w ? 'enable' : 'disable'](LP); } }); } if (w) W.push([id, v]); i++; }
    for (const d of this.doors) { d.m.visible = !!d.on(); d.u.t.value = t; const n = W.some(([, v]) => Math.abs(v.root.position.x - d.x) < 1.2 && Math.abs(v.root.position.y - d.y - FOOT) < 0.9) ? 1 : 0; d.u.near.value += (n - d.u.near.value) * Math.min(1, dt * 8); }
    const A = []; for (const s of this.stages) {
      this.lampAt(s); this.aim(s); s.glow.x = s.lamp.x; s.glow.y = s.lamp.y; s.glow.z = s.lamp.z; let near = false; for (const [, v] of B.views) { const p = v.root.position; if (p.x > s.x0 - 12 && p.x < s.x1 + 12) near = true; } if (!B.views.size) near = true; if (near && !s.lit) { s.lit = true; if (this.n > 3 && B.onLamp) B.onLamp(s); } if (!near) s.lit = false; s.on += ((near ? 1 : 0) - s.on) * Math.min(1, dt * (near ? 5 : 2)); if (this.n < 4 && near) s.on = 1; s.u.thOn.value = s.on * (0.985 + 0.015 * S(t * 21)); s.beam.visible = s.on > 0.02; s.u.thT.value = t;
      for (const u of s.pup) if (u.F) { const [x, y, a] = u.at(t, 0); u.g.position.set(x, y, ZS); u.g.rotation.z = a; u.g.visible = u.on() && u.seen; if (u.vis) u.vis(t, dt, u); } else if (u.on && u.q && u.q.g) { const w = u.on(); if (w !== u.tw) { u.tw = w; this.tag(u.q.g, w); } }
      if (s.on < 0.02) continue; let see = !cams.length; for (const c of cams) if (c.position.z > -1 && c.position.x > s.x0 - 60 && c.position.x < s.x1 + 60) see = true; if (see) A.push(s); }
    for (const s of A) s.u.thP.value.forEach((q, k) => { const w = W[k]; if (!w) { q.z = 0; return; } const v = w[1], p = v.root.position, f = S(v.yaw) >= 0 ? 1 : -1; q.set(p.x, p.y, f, v.blink > 0 ? 0.12 : 1); _c.set(v.color || '#ffffff').lerp(_w, 0.25); s.u.thC.value[k].set(_c.r, _c.g, _c.b); });
    if (!A.length || !r) return; const sc = g.scene, K = { rt: r.getRenderTarget(), ac: r.autoClear, om: sc.overrideMaterial, sh: g._shN, bg: sc.background, ca: r.getClearAlpha(), mu: sc.matrixWorldAutoUpdate }; r.getClearColor(_k); g._shN = g.frameN; r.autoClear = false; sc.background = null; r.setClearColor(0, 0);
    try { A.forEach((s, n) => { const L = s.lamp, c = this.pc, o = this.oc, q = 0.3 / L.z; c.position.copy(L); c.updateMatrixWorld(); c.projectionMatrix.makePerspective((s.x0 - L.x) * q, (s.x1 - L.x) * q, (s.h - L.y) * q, -L.y * q, 0.3, L.z - 0.02); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); r.setRenderTarget(s.T); r.clear(true, false, false); if (n) sc.matrixWorldAutoUpdate = false; sc.overrideMaterial = this.mt; r.render(sc, c); sc.matrixWorldAutoUpdate = false;
      o.left = s.x0; o.right = s.x1; o.top = s.h; o.bottom = 0; o.position.set(0, 0, -2); o.updateProjectionMatrix(); o.updateMatrixWorld(); if (s.pup.some(u => u.F && u.g.visible)) { o.layers.set(LF); r.render(sc, o); } if (W.some(([, v]) => v.root.position.x > s.x0 - 1 && v.root.position.x < s.x1 + 1)) { o.layers.set(LP); sc.overrideMaterial = this.mp; r.render(sc, o); } }); }
    finally { sc.overrideMaterial = K.om; sc.background = K.bg; sc.matrixWorldAutoUpdate = K.mu; g._shN = K.sh; r.autoClear = K.ac; r.setClearColor(_k, K.ca); r.setRenderTarget(K.rt); }
  }
  // the camera of somebody in the wall stands in front of it. What is between the two is not in the way: it begins to draw just before the wall
  camera(L, v, dt) {
    const p = v.root.position, w = inWall(p), Dz = 13.4; flatCam(L, w, dt, Dz - 4.4, fresh => {
      const sp = v.prevVel ? v.prevVel.x : 0, cam = L.cam; if (fresh || Math.abs(p.x - L._tx) > 14) { L._tx = p.x; L._ty = Math.max(4.9, p.y + 1.3); } L._td = (L._td || 0) + (cl(sp * 0.30, -2.6, 2.6) - (L._td || 0)) * Math.min(1, dt * 2.2); const X = p.x + L._td, Y = Math.max(4.9, p.y + 1.3); L._tx += (X - L._tx) * Math.min(1, dt * 7); L._ty += (Y - L._ty) * Math.min(1, dt * 5); cam.position.set(L._tx, L._ty + 0.7, Dz); cam.lookAt(L._tx, L._ty, 0); cam.fov = 50; });
  }
}
// on: this player is in a flat place now; aim(first time) puts the camera where it belongs then; near: from where on it draws. In between it flies
export function flatCam(L, on, dt, near, aim) {
  const cam = L.cam, first = L._t0 === undefined; let fresh = first; if (first) { L._t0 = on; L._ta = 1; L._tn = cam.near; } if (L._t0 !== on) { L._t0 = on; fresh = true; L._ta = L._tl ? 0 : 1; L._tf = L._tl ? { p: L._tl.p.clone(), q: L._tl.q.clone(), f: L._tl.f } : null; L.fc = 0; }
  if (on) { aim(fresh); L.yaw = PI; L.pitch = -0.12; L.tgt = null; }
  if (L._ta < 1 && L._tf) { L._ta = Math.min(1, L._ta + dt / 0.75); const k = ease(L._ta), f = L._tf; _a.copy(cam.position); _q.copy(cam.quaternion); cam.position.lerpVectors(f.p, _a, k); cam.quaternion.slerpQuaternions(f.q, _q, k); cam.fov = mix(f.f, cam.fov, k); }
  const nr = on ? mix(L._tn, near, ease(cl((L._ta - 0.45) / 0.55))) : L._tn; if (Math.abs(cam.near - nr) > 1e-4) cam.near = nr;
  if (!L._tl) L._tl = { p: new V3(), q: new THREE.Quaternion(), f: 0 }; L._tl.p.copy(cam.position); L._tl.q.copy(cam.quaternion); L._tl.f = cam.fov;
}
const _m = new THREE.Matrix4(), _a = new V3(), _q = new THREE.Quaternion(), _one = new V3(1, 1, 1), _c = new THREE.Color(), _w = new THREE.Color('#ffffff'), _k = new THREE.Color(), same = (a, b) => { const x = a.elements, y = b.elements; for (let i = 0; i < 16; i++) if (Math.abs(x[i] - y[i]) > 1e-5) return false; return true; };
