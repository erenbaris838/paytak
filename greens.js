// Everything green in the town (13.0): palms close up with every leaflet, far ones simpler; trees along the side streets, hedges and flower
// boxes that are made of leaves and not of cones, lawns, bougainvillea on the walls.
import R from './vendor/rapier.mjs';
import { THREE, mulberry } from './gfx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { layerMat } from './shade.js';
import { realTree } from './nature.js';
const V3 = THREE.Vector3, PI = Math.PI, S = Math.sin, C = Math.cos, D = R.ColliderDesc, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), UP = new V3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3(), _p = new V3();
const TIME = { value: 0 };

/* ---------------- many of the same thing, close ones with more detail ---------------- */
// parts: [{ near: geometry, far: geometry | null, mat }], L: [[x, y, z, yaw, size]], dist: where the simple one takes over, end: where it stops
export function manyLod(B, parts, L, dist, end = 900) {
  if (!L.length) return; const N = L.length, M = L.map(e => new THREE.Matrix4().compose(_p.set(e[0], e[1], e[2]), _q.setFromAxisAngle(UP, e[3] || 0), _s.setScalar(e[4] || 1))), sets = [];
  for (const p of parts) for (const far of [0, 1]) { const g = far ? p.far : p.near; if (!g) continue; const im = new THREE.InstancedMesh(g, p.mat, N); im.castShadow = false; im.receiveShadow = p.recv !== false; im.frustumCulled = false; im.userData.noBatch = im.userData.noCull = true; im.count = 0; B.root.add(im); sets.push({ im, far }); }
  // shadows are drawn from the simple ones, all of them, once
  for (const p of parts) { if (p.cast === false) continue; const g = p.far || p.near, im = new THREE.InstancedMesh(g, p.mat, N); M.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.frustumCulled = false; im.userData.noBatch = im.userData.noCull = true; im.layers.set(9); B.root.add(im); B.gfx.still(im); }
  const at = new V3(1e9, 0, 0); let dirty = true; const fill = cams => { const c = cams[0]; if (!dirty && at.distanceToSquared(c.position) < 25) return; dirty = false; at.copy(c.position); for (const s of sets) { let n = 0; for (let i = 0; i < N; i++) { const e = L[i], d = Math.min(...cams.map(q => Math.hypot(q.position.x - e[0], q.position.z - e[2]))); if (d < end && (d > dist) === !!s.far || (s.far === 0 && !parts[0].far && d < end)) s.im.setMatrixAt(n++, M[i]); } s.im.count = n; s.im.instanceMatrix.needsUpdate = true; } };
  B.anim.push(() => { const cams = B.gfx._cams; fill(cams && cams.length ? cams : [B.gfx.camera]); });
}

/* ---------------- palms ---------------- */
function frondGeo(o, c, top, yaw, up, len, n, age, r, fine) {
  const fx = S(yaw), fz = C(yaw), sx = C(yaw), sz = -S(yaw), tw = (r() - 0.5) * 0.5, P = t => [top[0] + fx * len * (t - 0.10 * t * t), top[1] + len * (up * t - (0.60 + age * 0.55) * t * t), top[2] + fz * len * (t - 0.10 * t * t)], dry = age > 1, G = dry ? ['#6f5c38', '#a08a58'] : age > 0.55 ? ['#41602a', '#8a9a4c'] : ['#2c5a26', '#7ba046'], c0 = new THREE.Color(G[0]), c1 = new THREE.Color(G[1]), q = new THREE.Color();
  const v = (p, k) => { o.push(p[0], p[1], p[2]); q.copy(c0).lerp(c1, k); c.push(q.r, q.g, q.b); };
  for (let i = 0; i < 8; i++) { const a = P(i / 8), b = P((i + 1) / 8), w = 0.032 * (1 - i / 9), w2 = 0.032 * (1 - (i + 1) / 9); for (const [x, y, z] of [[[a, -w], [a, w], [b, w2]], [[a, -w], [b, w2], [b, -w2]]]) for (const [p, k] of [x, y, z]) v([p[0] + sx * k, p[1], p[2] + sz * k], 0.85); }
  for (let i = 0; i < n; i++) { const t = 0.10 + 0.89 * (i + 0.5) / n, a = P(t), L = (0.34 + 0.92 * S(Math.min(1, t * 1.18) * PI * 0.88)) * len * 0.25 * (0.86 + r() * 0.28), w = (fine ? 0.017 : 0.040) * len / 3; for (const s of [-1, 1]) {
    const dr = 0.30 + age * 0.55 + r() * 0.22 + t * 0.15 + s * tw * 0.4, fw = 0.42 + t * 0.35, dx = (sx * s * 0.86 + fx * fw), dz = (sz * s * 0.86 + fz * fw), m = [a[0] + dx * L * 0.55, a[1] - dr * L * 0.38 + 0.02, a[2] + dz * L * 0.55], e = [a[0] + dx * L * 0.98, a[1] - dr * L * 1.12, a[2] + dz * L * 0.98], k = 0.45 + r() * 0.5;
    if (fine) { const A = [a[0] - fx * w * 0.7, a[1], a[2] - fz * w * 0.7], A2 = [a[0] + fx * w * 0.7, a[1], a[2] + fz * w * 0.7], M0 = [m[0] - fx * w * 1.25, m[1], m[2] - fz * w * 1.25], M1 = [m[0] + fx * w * 1.25, m[1], m[2] + fz * w * 1.25]; v(A, 0.05); v(A2, 0.05); v(M1, k * 0.7); v(A, 0.05); v(M1, k * 0.7); v(M0, k * 0.7); v(M0, k * 0.7); v(M1, k * 0.7); v(e, k); }
    else { v([a[0] - fx * w, a[1], a[2] - fz * w], 0.05); v([a[0] + fx * w, a[1], a[2] + fz * w], 0.05); v(e, k); } } }
}
function palmGeo(k, fine) {
  const r = mulberry(171 + k * 13), Ht = [9.8, 8.2, 6.8][k], lean = [0.35, 1.5, 0.7][k], a0 = k * 2.1, at = t => new V3(S(a0) * lean * t * t, Ht * t, C(a0) * lean * t * t), n = fine ? 40 : 10, seg = fine ? 14 : 7, pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const t = i / n, p = at(t), rr = (0.205 - 0.085 * t + 0.13 * Math.exp(-t * 16) + 0.05 * Math.exp(-(1 - t) * 14)) * (fine ? 1 + (i % 2 ? 0.045 : -0.02) : 1); for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2, w = 1 + 0.05 * S(a * 3 + k); pos.push(p.x + S(a) * rr * w, p.y, p.z + C(a) * rr * w); uv.push(j / seg, t * Ht / 1.5); } } for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + 1, u = a + seg + 1; idx.push(a, b, u, b, u + 1, u); }
  const tr = new THREE.BufferGeometry(); tr.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tr.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tr.setIndex(idx); tr.computeVertexNormals();
  const top = at(1), o = [], c = [], F = fine ? 21 : 12; for (let i = 0; i < F; i++) frondGeo(o, c, [top.x + S(i * 2.4) * 0.07, top.y + 0.10, top.z + C(i * 2.4) * 0.07], i * 2.39996 + r() * 0.3, 1.20 - (i / F) * 1.45, 2.75 + r() * 0.55, fine ? 30 : 9, i / F * 0.8, r, fine); for (let i = 0; i < (fine ? 9 : 4); i++) frondGeo(o, c, [top.x, top.y - 0.08, top.z], i * 2.1 + 1, -0.75 - r() * 0.5, 1.25 + r() * 0.45, fine ? 11 : 4, 1.5, r, fine);
  const lf = new THREE.BufferGeometry(); lf.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); lf.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); lf.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(o.length / 3 * 2), 2)); lf.computeVertexNormals(); { const N = lf.attributes.normal; for (let i = 0; i < N.count; i++) { if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); N.setY(i, N.getY(i) + 0.35); } lf.normalizeNormals(); }
  for (const g of [tr, lf]) g.userData.shared = true; return { trunk: tr, leaf: lf };
}
const sway = (sh, k) => { sh.uniforms.uTm = TIME; sh.vertexShader = 'uniform float uTm;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n #ifdef USE_INSTANCING\n { vec3 o = vec3( instanceMatrix[3].x, 0.0, instanceMatrix[3].z ); float h = position.y * 0.1, a = uTm * 1.1 + o.x * 0.05 + o.z * 0.07; transformed.x += h * h * 0.16 * sin( a ); transformed.z += h * h * 0.10 * sin( a * 0.8 + 1.0 ); ${k ? 'float l = length( position.xz ); transformed.y += l * 0.050 * sin( uTm * 2.6 + o.x + position.x * 1.7 + position.z * 1.3 ); transformed.x += l * 0.024 * sin( uTm * 3.7 + position.z * 2.0 );' : ''} }\n #endif`); };
let PALM = null; export function palms(B, L) {
  if (!PALM) PALM = [0, 1, 2].map(k => [palmGeo(k, true), palmGeo(k, false)]); if (!B.palmTick) { B.palmTick = true; B.anim.push(t => { TIME.value = t; }); }
  const bark = layerMat('palm', { color: '#cbbda6', rough: 0.95, k: 1.25, sx: 1, sy: 1, sh: s => sway(s, 0), key: 'pb' }), lm = PALM.leafMat || (PALM.leafMat = (() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.50, side: THREE.DoubleSide, defines: { STANDARD: '', PK_LEAF: '' } }); m.onBeforeCompile = sh => sway(sh, 1); m.customProgramCacheKey = () => 'palmleaf2'; return m; })()), low = B.gfx.quality === 'low';
  const r = mulberry(L.length), by = [[], [], []]; L.forEach(([x, y, z, s], i) => by[(i * 7 + Math.floor(r() * 3)) % 3].push([x, y - 0.1, z, r() * 6.28, s || 1])); by.forEach((q, k) => manyLod(B, [{ near: PALM[k][low ? 1 : 0].trunk, far: PALM[k][1].trunk, mat: bark }, { near: PALM[k][low ? 1 : 0].leaf, far: PALM[k][1].leaf, mat: lm, recv: false }], q, B.gfx.quality === 'high' ? 62 : 38));
}

/* ---------------- shrubs, hedges, flowers ---------------- */
// n leaves on the outside of a lump (or a box), turned roughly outwards; bloom: share of petals among them
function shrub(seed, n, o = {}) {
  const r = mulberry(seed), P = [], K = [], Nn = [], cA = new THREE.Color(o.a || '#1f4a1e'), cB = new THREE.Color(o.b || '#6f9a3e'), q = new THREE.Color(), pet = (o.pet || ['#e0338a']).map(x => new THREE.Color(x)), d = new V3(), t = new V3(), b = new V3(), p = new V3(), nn = new V3(), W = o.w || 0.5, H = o.h || 0.5, Dp = o.d || 0.5;
  for (let i = 0; i < n; i++) {
    if (o.box) { const f = r() * (W * H * 2 + Dp * H * 2 + W * Dp), u = r() - 0.5, v = r(); if (f < W * Dp) { p.set(u * W, H, (v - 0.5) * Dp); d.set(0, 1, 0); } else if (f < W * Dp + W * H * 2) { const s = r() < 0.5 ? -1 : 1; p.set(u * W, v * H, s * Dp / 2); d.set(0, 0.15, s); } else { const s = r() < 0.5 ? -1 : 1; p.set(s * W / 2, v * H, u * Dp); d.set(s, 0.15, 0); } p.addScaledVector(d, (r() - 0.6) * 0.07); }
    else { const a = r() * PI * 2, y = r() * 1.25 - 0.25, s = Math.sqrt(Math.max(0, 1 - y * y)); d.set(S(a) * s, y, C(a) * s); const k = 0.72 + 0.32 * r(); p.set(d.x * W * k, H * 0.42 + d.y * H * 0.58 * k, d.z * Dp * k); }
    const bl = o.bloom && r() < o.bloom, L = (o.leaf || 0.095) * (0.7 + r() * 0.6) * (bl ? 0.72 : 1), wd = L * (bl ? 0.42 : 0.27); t.set(r() - 0.5, r() * 0.8 - 0.1, r() - 0.5).addScaledVector(d, 0.55).normalize(); b.crossVectors(d, t).normalize(); nn.crossVectors(t, b).normalize(); if (nn.dot(d) < 0) nn.negate(); nn.lerp(d, 0.55); nn.y += 0.25; nn.normalize();
    const dark = cl((p.y / H) * 0.75 + 0.25) * (0.75 + 0.25 * r()), ca = bl ? q.copy(pet[Math.floor(r() * pet.length)]) : q.copy(cA).lerp(cB, r() * 0.9); const R0 = ca.r * dark, G0 = ca.g * dark, B0 = ca.b * dark, a0 = p.clone().addScaledVector(t, -L / 2), e = p.clone().addScaledVector(t, L / 2).addScaledVector(d, -L * 0.18), l = p.clone().addScaledVector(b, wd).addScaledVector(d, L * 0.10), m = p.clone().addScaledVector(b, -wd).addScaledVector(d, L * 0.10);
    for (const x of [a0, l, m, l, e, m]) { P.push(x.x, x.y, x.z); Nn.push(nn.x, nn.y, nn.z); const h = x === e ? 1.12 : x === a0 ? 0.78 : 1; K.push(R0 * h, G0 * h, B0 * h); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g;
}
const core = (g, geo, c = '#16301a') => { const n = geo.attributes.position.count, a = new Float32Array(n * 3), q = new THREE.Color(c); for (let i = 0; i < n; i++) q.toArray(a, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv'); return mergeGeometries([g, geo.index ? geo.toNonIndexed() : geo]); };
const KIND = {
  round: f => core(shrub(11, f ? 520 : 150, { w: 0.42, h: 0.62, d: 0.42, leaf: f ? 0.088 : 0.16 }), new THREE.SphereGeometry(0.30, 8, 6).scale(1, 0.85, 1).translate(0, 0.27, 0)),
  pink: f => core(shrub(12, f ? 560 : 160, { w: 0.46, h: 0.66, d: 0.46, leaf: f ? 0.086 : 0.16, bloom: 0.34, pet: ['#d92f86', '#ee5aa4', '#c4247a'] }), new THREE.SphereGeometry(0.31, 8, 6).scale(1, 0.85, 1).translate(0, 0.28, 0)),
  mixed: f => core(shrub(13, f ? 540 : 160, { w: 0.42, h: 0.52, d: 0.42, leaf: f ? 0.080 : 0.15, bloom: 0.20, pet: ['#e6402e', '#f4b31e', '#ffffff', '#e8579c'] }), new THREE.SphereGeometry(0.28, 8, 6).scale(1, 0.75, 1).translate(0, 0.22, 0)),
  hedge: f => core(shrub(14, f ? 1150 : 300, { box: true, w: 1.0, h: 0.78, d: 0.52, leaf: f ? 0.078 : 0.15, a: '#1c421d', b: '#54803a' }), new THREE.BoxGeometry(0.96, 0.72, 0.46).translate(0, 0.37, 0)),
  vine: f => shrub(15, f ? 1500 : 420, { box: true, w: 1.35, h: 1.25, d: 0.24, leaf: f ? 0.105 : 0.18, bloom: 0.5, pet: ['#d92f86', '#ee5aa4', '#b81d74', '#f27ab8'], a: '#24502a', b: '#5f8f3c' }),
  agave: f => { const P = [], K = [], N = [], r = mulberry(5), a0 = new THREE.Color('#3f6a52'), b0 = new THREE.Color('#9ab88a'); for (let i = 0; i < (f ? 26 : 13); i++) { const a = i * 2.39996, up = 0.35 + 0.9 * (1 - i / 26), L = 0.55 + r() * 0.2, sx = C(a), sz = -S(a), pt = t => [S(a) * L * t * (1.1 - up * 0.4), 0.03 + L * (up * t - 0.35 * t * t * (1.4 - up)), C(a) * L * t * (1.1 - up * 0.4)], w = t => 0.055 * (0.6 + 1.2 * t) * (1 - t) * 1.9; for (let j = 0; j < 4; j++) { const t0 = j / 4, t1 = (j + 1) / 4, A = pt(t0), B = pt(t1), w0 = w(t0) + 0.012, w1 = w(t1); const q = [[A, -w0], [A, w0], [B, w1], [A, -w0], [B, w1], [B, -w1]]; for (const [p, k] of q) { P.push(p[0] + sx * k, p[1] + Math.abs(k) * 0.35, p[2] + sz * k); N.push(S(a) * 0.3, 0.9, C(a) * 0.3); const c = a0.clone().lerp(b0, (p === B ? t1 : t0) * 0.8 + 0.1); K.push(c.r, c.g, c.b); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g; }
};
const GEO = new Map(), geoOf = (k, f) => { const key = k + f; if (!GEO.has(key)) { const g = KIND[k](f); g.userData.shared = true; GEO.set(key, g); } return GEO.get(key); };
let LEAF = null; const leafMat = () => LEAF || (LEAF = (() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, defines: { STANDARD: '', PK_LEAF: '' } }); m.onBeforeCompile = sh => { sh.uniforms.uTm = TIME; sh.vertexShader = 'uniform float uTm;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float k = position.y * 0.02; transformed.x += k * sin( uTm * 2.1 + position.z * 7.0 + position.x * 5.0 ); transformed.z += k * cos( uTm * 1.7 + position.x * 8.0 ); }'); }; m.customProgramCacheKey = () => 'shrub'; return m; })());
// collected while the town is built: B.greens = { kind: [[x, y, z, yaw, size]] }
export const plant = (B, k, x, y, z, a = 0, s = 1) => { const G = B.greens || (B.greens = {}); (G[k] || (G[k] = [])).push([x, y, z, a, s]); };
export function plantAll(B) { const G = B.greens || {}, near = B.gfx.quality === 'high' ? 34 : 20, low = B.gfx.quality === 'low'; for (const k in G) manyLod(B, [{ near: geoOf(k, low ? 0 : 1), far: geoOf(k, 0), mat: leafMat(), cast: k !== 'agave' }], G[k], near, low ? 90 : 230); if (!B.palmTick) { B.palmTick = true; B.anim.push(t => { TIME.value = t; }); } B.greens = {}; }
// trees with a crown of leaves along the side streets
export function trees(B, L) { L.forEach(([x, y, z, s, kind], i) => { const m = realTree(i * 7 + 3, s, kind || 'oak'); B.add(m, x, y - 0.1, z); B.staticCol(D.cylinder(1.4, 0.2 * s + 0.05), x, y + 1.4, z); }); }
void cl;
