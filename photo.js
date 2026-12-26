// Photos you can walk into. Everything in these levels that can be photographed is made of convex blocks (and leaves), so a
// picture's pyramid of view can cut any of it exactly: putting a photo into the world removes what stood inside that pyramid
// and puts the photo's own blocks there, at the same size and in the same place on the screen. Loose things (planks, crates,
// sparks) can be photographed, copied and sliced too - half a boulder really weighs half as much.
// The state is a list of steps (pick up, shoot, place, undo); the host decides them and every screen replays them alike.
import R from './vendor/rapier.mjs';
import { THREE, rbox, treeMesh, pineMesh, bushMesh, grassField, flowerField } from './gfx.js';
import { World } from './world.js';
import { refine, uberGeo, mergedMat, layerOf, Vox, mergeUber } from './shade.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, GW = 0x0001ffff;
export const EYE = 0.47, EYE_H = 1.15, NEAR = 0.3;                 // the eye above a player's centre and above the floor they stand on
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* ---------------- surfaces: 'stone', 'plaster:#ffccaa', 'tiles:#fff:0.5' (pattern : colour : roughness : metal : glow) ---------------- */
const MATS = [], MATI = new Map();
function matOf(s) {
  if (s === 'grass') s = 'grass:' + (Blocks.grass || '#6fae4c'); let i = MATI.get(s); if (i !== undefined) return i; const [l, c, r, m, e] = s.split(':'), k = new THREE.Color(c || '#ffffff'); i = MATS.length;
  MATS.push({ l: layerOf(l), c: [k.r, k.g, k.b], r: r ? +r : 0.86, m: m ? +m : 0, e: e ? +e : 0, name: s }); MATI.set(s, i); return i;
}
// where something was cut you see paper: white, with a breath of the colour outside
function paperOf(m) { const c = MATS[m].c, k = new THREE.Color(c[0] * 0.22 + 0.74, c[1] * 0.22 + 0.72, c[2] * 0.22 + 0.68); return matOf('paper:#' + k.getHexString() + ':0.95'); }

/* ---------------- convex blocks ---------------- */
// S = { f: [{ p: points, n: normal, u, v: pattern directions [x, y, z, offset], m: surface }], flags... }
let SID = 1;
const bounds = S => { if (S.bb) return S.bb; const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const f of S.f) for (const p of f.p) for (let i = 0; i < 3; i++) { if (p[i] < b[i]) b[i] = p[i]; if (p[i] > b[i + 3]) b[i + 3] = p[i]; } return S.bb = b; };
const child = (S, f) => { const o = { id: SID++, f }; for (const k of ['dyn', 'hard', 'nocap', 'whole', 'ghost', 'spark', 'dens', 'tag', 'orig', 'style', 'room']) if (S[k] !== undefined) o[k] = S[k]; return o; };
function volume(S) { let v = 0; const c = [0, 0, 0], o = S.f[0].p[0]; for (const f of S.f) for (let i = 1; i < f.p.length - 1; i++) { const a = sub(f.p[0], o), b = sub(f.p[i], o), d = sub(f.p[i + 1], o), t = dot(a, cross(b, d)) / 6; v += t; for (let k = 0; k < 3; k++) c[k] += (a[k] + b[k] + d[k]) / 4 * t; } return { v, c: v ? [o[0] + c[0] / v, o[1] + c[1] / v, o[2] + c[2] / v] : o }; }
const E = 1e-5;
// cut along a plane (n·p = d): [what is behind it, what is in front of it]
function split(S, n, d) {
  let lo = false, hi = false; for (const f of S.f) for (const p of f.p) { const s = dot(n, p) - d; if (s < -E) lo = true; else if (s > E) hi = true; } if (!hi) return [S, null]; if (!lo) return [null, S];
  const A = [], B = [], cap = [];
  for (const f of S.f) {
    const a = [], b = [], N = f.p.length; for (let i = 0; i < N; i++) {
      const p = f.p[i], q = f.p[(i + 1) % N], s = dot(n, p) - d, t = dot(n, q) - d;
      if (s <= E) a.push(p); if (s >= -E) b.push(p); if (Math.abs(s) <= E) cap.push(p);
      if ((s < -E && t > E) || (s > E && t < -E)) { const x = mix(p, q, s / (s - t)); a.push(x); b.push(x); cap.push(x); }
    }
    if (a.length > 2 && area(a) > 1e-9) A.push(Object.assign({}, f, { p: a })); if (b.length > 2 && area(b) > 1e-9) B.push(Object.assign({}, f, { p: b }));
  }
  const c = [0, 0, 0]; for (const p of cap) for (let k = 0; k < 3; k++) c[k] += p[k] / cap.length;
  const t = unit(cross(n, Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), w = cross(n, t), ang = cap.map(p => { const q = sub(p, c); return [Math.atan2(dot(q, w), dot(q, t)), p]; }).sort((x, y) => x[0] - y[0]), ring = [];
  for (const [, p] of ang) { const l = ring[ring.length - 1]; if (!l || Math.hypot(...sub(p, l)) > 1e-4) ring.push(p); } if (ring.length > 2 && Math.hypot(...sub(ring[0], ring[ring.length - 1])) <= 1e-4) ring.pop();
  if (ring.length > 2 && !S.ghost) { const m = S.spark ? S.f[0].m : paperOf(S.f[0].m), u = [...t.map(x => x / 2), 0], v = [...w.map(x => x / 2), 0]; A.push({ p: ring, n, u, v, m }); B.push({ p: ring.slice().reverse(), n: [-n[0], -n[1], -n[2]], u, v, m }); }
  else if (ring.length > 2) { A.push({ p: ring, n, u: S.f[0].u, v: S.f[0].v, m: S.f[0].m }); B.push({ p: ring.slice().reverse(), n: [-n[0], -n[1], -n[2]], u: S.f[0].u, v: S.f[0].v, m: S.f[0].m }); }
  return [A.length > 3 ? child(S, A) : null, B.length > 3 ? child(S, B) : null];
}
function area(p) { let x = 0, y = 0, z = 0; for (let i = 1; i < p.length - 1; i++) { const c = cross(sub(p[i], p[0]), sub(p[i + 1], p[0])); x += c[0]; y += c[1]; z += c[2]; } return Math.hypot(x, y, z) / 2; }
const sliver = S => { const b = bounds(S), v = Math.abs(volume(S).v); return v < 3e-5 || v / Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < 1e-5; };
// planes with normals pointing out of a convex region: [inside piece | null, outside pieces]
function carve(S, P) { const out = []; let cur = S; for (const [n, d] of P) { const [a, b] = split(cur, n, d); if (!a) return [null, [S]]; if (b) out.push(b); cur = a; } return [cur, out]; }
const outside = (b, P) => P.some(([n, d]) => (n[0] > 0 ? b[0] : b[3]) * n[0] + (n[1] > 0 ? b[1] : b[4]) * n[1] + (n[2] > 0 ? b[2] : b[5]) * n[2] > d);
const move = (m, p) => { const e = m.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; }, turn = (m, p) => { const e = m.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2], e[1] * p[0] + e[5] * p[1] + e[9] * p[2], e[2] * p[0] + e[6] * p[1] + e[10] * p[2]]; };
function xform(S, m) { const t = [m.elements[12], m.elements[13], m.elements[14]], dir = u => { const q = turn(m, u); return [q[0], q[1], q[2], u[3] - dot(t, q)]; }; const o = child(S, S.f.map(f => Object.assign({}, f, { p: f.p.map(p => move(m, p)), n: turn(m, f.n), u: dir(f.u), v: dir(f.v) }))); return o; }

/* ---------------- leaves and other loose triangles: 33 numbers each (3 x place, light direction, picture place, colour) ---------------- */
const TV = 11;   // numbers per corner
function clipTris(T, n, d, keepIn) {
  const out = [], poly = [];
  for (let i = 0; i < T.length; i += 33) {
    const s = [0, 1, 2].map(k => n[0] * T[i + k * TV] + n[1] * T[i + k * TV + 1] + n[2] * T[i + k * TV + 2] - d), sg = keepIn ? 1 : -1; if (s.every(x => x * sg <= 0)) { for (let k = 0; k < 33; k++) out.push(T[i + k]); continue; } if (s.every(x => x * sg >= 0)) continue;
    poly.length = 0; for (let k = 0; k < 3; k++) { const a = i + k * TV, b = i + ((k + 1) % 3) * TV, x = s[k] * sg, y = s[(k + 1) % 3] * sg; if (x <= 0) poly.push(Array.prototype.slice.call(T, a, a + TV)); if ((x < 0 && y > 0) || (x > 0 && y < 0)) { const t = x / (x - y), q = []; for (let j = 0; j < TV; j++) q.push(T[a + j] + (T[b + j] - T[a + j]) * t); poly.push(q); } }
    for (let k = 1; k < poly.length - 1; k++) out.push(...poly[0], ...poly[k], ...poly[k + 1]);
  }
  return out;
}
function carveTris(L, P) { let cur = L.t; const out = []; for (const [n, d] of P) { out.push(...clipTris(cur, n, d, false)); cur = clipTris(cur, n, d, true); if (!cur.length) break; } return [cur, out]; }
function boxTris(L) { if (L.bb) return L.bb; const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < L.t.length; i += TV) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], L.t[i + k]); b[k + 3] = Math.max(b[k + 3], L.t[i + k]); } return L.bb = b; }
function moveTris(L, m, mirror) { const t = new Array(L.t.length); for (let i = 0; i < t.length; i += TV) { const p = move(m, [L.t[i], L.t[i + 1], L.t[i + 2]]), n = turn(m, [L.t[i + 3], L.t[i + 4], L.t[i + 5]]); t[i] = p[0]; t[i + 1] = p[1]; t[i + 2] = p[2]; t[i + 3] = n[0]; t[i + 4] = n[1]; t[i + 5] = n[2]; for (let k = 6; k < TV; k++) t[i + k] = L.t[i + k]; } if (mirror) for (let i = 0; i < t.length; i += 33) for (let k = 0; k < TV; k++) { const q = t[i + k]; t[i + k] = t[i + TV + k]; t[i + TV + k] = q; } return { t, solid: L.solid }; }
function trisOf(geo, m, color) { const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, K = g.attributes.color, t = [], nm = new THREE.Matrix3().getNormalMatrix(m), v = new V3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); t.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); t.push(v.x, v.y, v.z, U.getX(i), U.getY(i), K.getX(i) * color.r, K.getY(i) * color.g, K.getZ(i) * color.b); } return t; }

// grass and flowers grow on every face painted as grass, at spots that belong to the block: they stay the same when it is cut, copied or turned
function turf(L, dens) {
  const G = layerOf('grass'), pts = [], fl = []; if (!dens) return [pts, fl];
  for (const S of L) { if (S.dyn || S.ghost || S.style) continue; for (const f of S.f) {
    if (MATS[f.m].l !== G) continue; const P = f.p, u = f.u, v = f.v, lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v[0], v[1], v[2]), q = P.map(p => [dot(p, u) + u[3], dot(p, v) + v[3]]), a0 = Math.min(...q.map(x => x[0])), a1 = Math.max(...q.map(x => x[0])), b0 = Math.min(...q.map(x => x[1])), b1 = Math.max(...q.map(x => x[1]));
    const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of P) for (let k = 0; k < 3; k++) { bb[k] = Math.min(bb[k], p[k] - 0.08); bb[k + 3] = Math.max(bb[k + 3], p[k] + 0.08); }
    const near = L.filter(T => { if (T === S || T.ghost || T.dyn) return false; const b = bounds(T); return b[0] < bb[3] && b[3] > bb[0] && b[1] < bb[4] && b[4] > bb[1] && b[2] < bb[5] && b[5] > bb[2]; }), sg = Math.sign((q[1][0] - q[0][0]) * (q[2][1] - q[1][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[1][0])) || 1, cu = 0.5 * lu, cv = 0.5 * lv;
    for (let i = Math.floor(a0 / cu); i * cu < a1; i++) for (let j = Math.floor(b0 / cv); j * cv < b1; j++) {
      let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; const r = () => { h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; r(); const n = Math.round(dens * 0.25 * (0.6 + r() * 0.8)), flower = r() < 0.075;
      for (let k = 0; k <= n; k++) { const a = (i + r()) * cu, b = (j + r()) * cv, w = r(); if (k === n && !flower) break; let ok = true; for (let e = 0; e < q.length && ok; e++) { const A = q[e], B = q[(e + 1) % q.length]; if (((B[0] - A[0]) * (b - A[1]) - (B[1] - A[1]) * (a - A[0])) * sg < 0.02 * lu * Math.hypot(B[0] - A[0], B[1] - A[1])) ok = false; } if (!ok) continue;
        const s = (a - q[0][0]) / (lu * lu), t = (b - q[0][1]) / (lv * lv), p = [P[0][0] + u[0] * s + v[0] * t, P[0][1] + u[1] * s + v[1] * t, P[0][2] + u[2] * s + v[2] * t], z = [p[0] + f.n[0] * 0.05, p[1] + f.n[1] * 0.05, p[2] + f.n[2] * 0.05];
        if (near.some(T => { const c = bounds(T); return z[0] > c[0] && z[0] < c[3] && z[1] > c[1] && z[1] < c[4] && z[2] > c[2] && z[2] < c[5] && T.f.every(g => dot(g.n, z) < dot(g.n, g.p[0])); })) continue;
        if (k === n) fl.push([p[0], p[1], p[2], Math.floor(w * 60), f.n, w]); else pts.push([p[0], p[1], p[2], w, f.n, Math.sin(a / lu * 0.7 + Math.sin(b / lv * 0.5) * 1.3) * 0.5 + 0.5]); }
    } } }
  return [pts, fl];
}
const lushness = g => ({ high: 13, medium: 8, low: 3 }[g.quality] ?? 8);

/* ---------------- a scene made of blocks: what a level is built from, and what a photo holds ---------------- */
export class Blocks {
  constructor() { this.sol = []; this.dyn = []; this.leaf = []; this.pics = []; this.o = new M4(); this.defs = {}; }
  put(S) { if (this.style) S.style = this.style; if (this.fix) S.hard = S.nocap = 1; const s = xform(S, this.o); if (this.room) s.room = this.room; if (s.dyn) this.dyn.push(s); else this.sol.push(s); return s; }
  // everything added inside fn is shifted (and turned about the up axis) by this much
  at(x, y, z, yaw, fn) { const k = this.o; this.o = k.clone().multiply(new M4().makeRotationY(yaw).setPosition(x, y, z)); fn(this); this.o = k; return this; }
  tilt(x, y, z, rx, ry, rz, fn) { const k = this.o; this.o = k.clone().multiply(new M4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); fn(this); this.o = k; return this; }
  // a convex block from corner points and faces (lists of corner numbers, seen from outside anticlockwise)
  hull(pts, faces, mat, o = {}) {
    const side = matOf(mat), top = o.top ? matOf(o.top) : side, sc = 1 / (o.s || 2), f = faces.map(ix => { const p = ix.map(i => pts[i]), n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))); let u, v;
      if (Math.abs(n[1]) > 0.75) { u = o.along ? [0, 0, 1] : [1, 0, 0]; v = o.along ? [1, 0, 0] : [0, 0, 1]; const k = dot(u, n); u = unit([u[0] - n[0] * k, u[1] - n[1] * k, u[2] - n[2] * k]); v = unit(cross(n, u)); } else { u = unit(cross([0, 1, 0], n)); v = cross(n, u); if (o.turn) { const q = u; u = v; v = q; } }
      if (o.fit) { const fit = a => { const q = p.map(z => dot(z, a)), lo = Math.min(...q), k = 1 / (Math.max(...q) - lo || 1); return [...a.map(x => x * k), -lo * k]; }; return { p, n, u: fit(u), v: fit(v), m: side }; }
      return Object.assign({ p, n, u: [...u.map(x => x * sc), 0], v: [...v.map(x => x * sc), 0], m: n[1] > 0.7 ? top : side }, o.round && ix.length === 4 ? { r: 1 } : {}); });
    return this.put(Object.assign({ f }, o.flags || {}, o.hard ? { hard: 1 } : {}, o.nocap ? { nocap: 1 } : {}, o.dyn ? { dyn: 1, dens: o.dens } : {}, o.tag ? { tag: o.tag } : {}));
  }
  // centre, width, height, depth; `top` gives the upper side its own surface
  box(x, y, z, w, h, d, mat = 'plaster', o = {}) {
    const a = w / 2, b = h / 2, c = d / 2, P = [[x - a, y - b, z - c], [x + a, y - b, z - c], [x + a, y + b, z - c], [x - a, y + b, z - c], [x - a, y - b, z + c], [x + a, y - b, z + c], [x + a, y + b, z + c], [x - a, y + b, z + c]];
    return this.hull(P, [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]], mat, Object.assign({ along: d > w * 1.2, turn: h > w * 1.2 && h > d * 1.2 && mat.charCodeAt(0) === 118 }, o));   // the grain of a post runs up
  }
  slab(x, top, z, w, d, h, mat, o) { return this.box(x, top - h / 2, z, w, h, d, mat, o); }
  // a walkable slope from (x, y0, z0) up to (x, y1, z1), `w` wide, solid down to `under` metres below it
  ramp(x, z0, z1, w, y0, y1, mat = 'wood', o = {}) { const a = w / 2, u = o.under ?? 0.3, P = [[x - a, y0 - u, z0], [x + a, y0 - u, z0], [x + a, y0, z0], [x - a, y0, z0], [x - a, y1 - u, z1], [x + a, y1 - u, z1], [x + a, y1, z1], [x - a, y1, z1]]; const F = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]]; return this.hull(P, z1 > z0 ? F : F.map(f => f.slice().reverse()), mat, Object.assign({ along: true }, o)); }
  stairs(x, z0, n, w, y0, rise, run, mat = 'plaster', o = {}) { for (let i = 0; i < n; i++) { const h = (i + 1) * rise; this.box(x, y0 + h / 2 - (o.under || 0) / 2, z0 + (i + 0.5) * run, w, h + (o.under || 0), Math.abs(run), mat, o); } return this; }
  cyl(x, y, z, r, h, mat = 'plaster', o = {}) { const n = o.seg || 12, r2 = o.r2 ?? r, P = []; for (const [yy, rr] of [[y - h / 2, r], [y + h / 2, r2]]) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.283185; P.push([x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr]); } o = Object.assign({ round: n }, o); const F = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([i, n + i, n + j, j]); } F.push(Array.from({ length: n }, (_, i) => n + n - 1 - i), Array.from({ length: n }, (_, i) => i)); return this.hull(P, F, mat, o); }
  cone(x, y, z, r, h, mat = 'roof', o = {}) { return this.cyl(x, y + h / 2, z, r, h, mat, Object.assign({ r2: 0.02 }, o)); }
  // a wall in the x direction with an arched opening in the middle
  arch(x, y, z, w, h, d, ow, oh, mat = 'plaster', o = {}) { const s = (w - ow) / 2, r = ow / 2, n = 6, sp = oh - r; this.box(x - ow / 2 - s / 2, y + h / 2, z, s, h, d, mat, o); this.box(x + ow / 2 + s / 2, y + h / 2, z, s, h, d, mat, o);
    for (let i = 0; i < n; i++) { const a0 = Math.PI * (1 - i / n), a1 = Math.PI * (1 - (i + 1) / n), xa = x + Math.cos(a0) * r, xb = x + Math.cos(a1) * r, ya = y + sp + Math.sin(a0) * r, yb = y + sp + Math.sin(a1) * r, t = y + h, c = d / 2; this.hull([[xa, ya, z - c], [xb, yb, z - c], [xb, t, z - c], [xa, t, z - c], [xa, ya, z + c], [xb, yb, z + c], [xb, t, z + c], [xa, t, z + c]], [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]], mat, o); } return this; }
  post(x, y, z, x2, y2, z2, t, mat = 'wood', o = {}) { const L = Math.hypot(x2 - x, y2 - y, z2 - z), e = new THREE.Euler().setFromQuaternion(new Q().setFromUnitVectors(new V3(0, 0, 1), new V3(x2 - x, y2 - y, z2 - z).normalize())); return this.tilt((x + x2) / 2, (y + y2) / 2, (z + z2) / 2, e.x, e.y, e.z, () => this.box(0, 0, 0, t, t, L, mat, Object.assign({ along: true }, o))); }
  tree(x, y, z, s = 1, kind, seed = 1) {
    const M = Blocks.mats, g = kind === 'pine' ? pineMesh(M, s) : kind === 'bush' ? bushMesh(M, s, seed) : treeMesh(M, s, seed); g.position.set(x, y, z); g.rotation.y = seed * 1.7; g.updateMatrixWorld(true); const t = [], core = [];
    g.traverse(o => { if (!o.isMesh) return; const m = this.o.clone().multiply(o.matrixWorld); if (o.material.alphaTest > 0) t.push(...trisOf(o.geometry, m, o.material.color)); else core.push({ geo: o.geometry, mat: o.material, m }); });
    this.leaf.push({ t }); if (core.length) { const c = mergeUber(core), A = c.attributes, tt = []; for (const i of c.index.array) { tt.push(...A.position.array.slice(i * 3, i * 3 + 3), ...[0, 1, 2].map(k => A.normal.array[i * 4 + k] / 32767), A.uv.array[i * 2], A.uv.array[i * 2 + 1], ...[0, 1, 2].map(k => (A.aC.array[i * 4 + k] / 255) ** 2)); } this.leaf.push({ t: tt, solid: A.aP.array[0] }); c.dispose(); }
    if (kind !== 'bush') this.cyl(x, y + 0.9 * s, z, 0.18 * s, 1.8 * s, 'plain', { seg: 6, flags: { ghost: 1 } }); return this;
  }
  plank(x, y, z, len, w = 0.7, o = {}) { return this.box(x, y, z, o.cross ? len : w, 0.16, o.cross ? w : len, 'wood:#f0c89a', Object.assign({ dyn: 1, dens: o.dens || 12, along: !o.cross }, o)); }
  crate(x, y, z, s = 1, o = {}) { return this.box(x, y + s / 2, z, s, s, s, 'crate', Object.assign({ dyn: 1, dens: o.dens || 14, fit: 1 }, o)); }
  // a photo standing in a photo (`it` comes from PhotoWorld.picture with x = null)
  pic(x, y, z, yaw, it) { this.pics.push({ from: it, m: new M4().makeRotationY(yaw).setPosition(x, y - EYE_H, -z) }); return this; }
  // a picture that stands in itself
  mirror(it, x, y, z) { return { from: it, m: new M4().setPosition(x, y - EYE_H, -z) }; }
  boulder(x, y, z, r = 0.8, o = {}) { const P = new THREE.IcosahedronGeometry(r, 1).attributes.position, T = [], pts = [], F = []; for (let i = 0; i < P.count; i++) { let p = [x + P.getX(i), y + r + P.getY(i), z + P.getZ(i)], k = pts.findIndex(q => Math.hypot(...sub(q, p)) < 1e-4); if (k < 0) { k = pts.length; pts.push(p); } T.push(k); } for (let i = 0; i < T.length; i += 3) F.push([T[i], T[i + 1], T[i + 2]]); return this.hull(pts, F, o.mat || 'plaster:#c9b8a4', Object.assign({ dyn: 1, dens: o.dens || 60 }, o)); }
  // the little light that powers gates
  spark(x, y, z) { const r = 0.27, P = [[x + r, y + r, z], [x - r, y + r, z], [x, y + r * 2.3, z], [x, y - r * 0.05, z], [x, y + r, z + r], [x, y + r, z - r]]; return this.hull(P, [[2, 4, 0], [2, 1, 4], [2, 5, 1], [2, 0, 5], [3, 0, 4], [3, 4, 1], [3, 1, 5], [3, 5, 0]], 'plain:#ffd36b:0.35:0:3', { dyn: 1, dens: 26, flags: { spark: 1, whole: 1 } }); }
}

/* ---------------- one pose: where the eye is and which way it looks; 90° turns of the picture ---------------- */
export function poseMatrix(p) {   // [x, y, z, yaw, pitch, quarter turns] -> camera space (x right, y up, looking down -z) to the world
  const [x, y, z, a, b, k] = p, f = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], r = [-Math.cos(a), 0, Math.sin(a)], u = cross(r, f), m = new M4();
  m.set(r[0], u[0], -f[0], x, r[1], u[1], -f[1], y, r[2], u[2], -f[2], z, 0, 0, 0, 1); if (k) m.multiply(new M4().makeRotationZ(k * Math.PI / 2)); return m;
}
function viewPlanes(m, fov, far) { const a = fov * Math.PI / 360, c = Math.cos(a), s = Math.sin(a), o = move(m, [0, 0, 0]); return [[[c, 0, s], 0], [[-c, 0, s], 0], [[0, c, s], 0], [[0, -c, s], 0], [[0, 0, 1], -NEAR], [[0, 0, -1], far]].map(([n, d]) => { const w = turn(m, n); return [w, dot(w, o) + d]; }); }

/* ---------------- the photo world of a level ---------------- */
export class PhotoWorld extends Blocks {
  constructor(B) {
    super(); this.w = B; Blocks.mats = B.M; Blocks.grass = B.gfx.theme.grass; B.photo = this; this.ents = []; this.items = []; this.nid = 1; this.eid = 1; this.log = []; this.hist = []; this.cols = new Map(); this.riddles = []; this.queue = []; this.tick = 0; this.ready = false; this.sockets = []; this.tripods = [];
    B.devices.push({ kind: 'photo', step: dt => this.step(dt), visual: () => this.visual() });
  }
  // a picture waiting on an easel. fn builds its scene as seen from the lens: x to the right, y above the floor, z straight ahead
  picture(x, y, z, yaw, fn, o = {}) { const b = new Blocks(); b.style = o.style || 0; fn(b); const c = this.toLens(b, o); return this.addItem({ kind: 'pic', c, fov: o.fov || 50, far: o.far || Math.max(4, ...[...c.sol, ...c.dyn].map(S => 0.05 - bounds(S)[2])), style: o.style || 0, at: x === null ? null : [x, y, z, yaw] }); }
  // builders think in "x right, z ahead"; the lens looks down its own -z with x to the right
  toLens(b, o) { const m = new M4().makeRotationX(-(o.pitch || 0)).multiply(new M4().set(1, 0, 0, 0, 0, 1, 0, -(o.eye ?? EYE_H), 0, 0, -1, 0, 0, 0, 0, 1)), P = viewPlanes(new M4(), o.fov || 50, o.far || 60), c = { sol: [], dyn: [], leaf: [], pics: [] };
    // (z ahead means a mirror image, so every face is turned round again)
    const flip = S => { const t = xform(S, m); for (const f of t.f) f.p.reverse(); return t; };
    for (const S of [...b.sol, ...b.dyn]) { const s = flip(S); if (s.whole) { c.dyn.push(s); continue; } const [a] = carve(s, P); if (a && !sliver(a)) (a.dyn ? c.dyn : c.sol).push(a); }
    for (const L of b.leaf) { const q = moveTris(L, m, true); if (b.style && b.style !== 3) for (let i = 8; i < q.t.length; i += TV) { const g = Math.min(1, (q.t[i] * 0.3 + q.t[i + 1] * 0.6 + q.t[i + 2] * 0.1) * 2.2); const c = b.style === 1 ? [0.5 + g * 0.4, 0.5 + g * 0.38, 0.5 + g * 0.33] : b.style === 2 ? [0.05 + g * 0.2, 0.14 + g * 0.35, 0.42 + g * 0.5] : [q.t[i], q.t[i + 1], q.t[i + 2]]; q.t[i] = c[0]; q.t[i + 1] = c[1]; q.t[i + 2] = c[2]; } const [a] = carveTris(q, P); if (a.length) c.leaf.push({ t: a, solid: L.solid }); }
    for (const p of b.pics) c.pics.push(p); return c; }
  addItem(it) { it.id = this.nid++; it.own = it.own || 0; it.used = false; this.items.push(it); return it; }
  // the instant camera, lying about until somebody picks it up; `film` pictures and it is empty
  camera(x, y, z, yaw, film, o = {}) { return this.addItem({ kind: 'cam', film, max: film, fov: o.fov || 50, far: o.far || 60, at: [x, y, z, yaw], seat: o.seat, give: o.give, only: o.only, zone: o.zone }); }
  // (seat: only every other player may have it. give: each picture goes to a friend, and there is no end to the film. zone: from z0 to z1)
  here(it, p) { return !it.zone || !p || (p.cur.p.z > it.zone[0] && p.cur.p.z < it.zone[1]); }
  friend(by) { const me = this.w.players.find(p => p.id === by); if (!me) return by; const L = this.w.players.filter(p => !p.away && !p.bot && (p.slot & 1) !== (me.slot & 1)).sort((a, b) => a.cur.p.distanceTo(me.cur.p) - b.cur.p.distanceTo(me.cur.p)); return L.length ? L[0].id : by; }
  // an empty frame to look through: finds the spot from which painted smears line up into something real
  viewer(x, y, z, yaw) { return this.addItem({ kind: 'eye', film: 0, max: 0, fov: 50, far: 60, at: [x, y, z, yaw] }); }
  /* ---------- where the sparks go, and gates that ask for them ---------- */
  socket(x, y, z, sig) { const g = new THREE.Group(), M = this.w.M, p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.55, 20), M.get('stoneplain')), ring = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.06, 8, 32), new THREE.MeshStandardMaterial({ color: '#7f8aa0', roughness: 0.4 })); p.position.y = 0.27; ring.rotation.x = Math.PI / 2; ring.position.y = 0.57; g.add(p, ring); this.w.shadow(g); g.userData.noBatch = true; this.w.add(g, x, y, z); this.w.staticCol(R.ColliderDesc.cylinder(0.275, 0.46), x, y + 0.275, z); const s = { x, y, z, sig, ring, on: false }; this.sockets.push(s); return s; }
  // a camera on legs: step on the plate, and after three seconds it takes a picture of whatever stands in front of it - you too
  tripod(x, y, z, yaw, pitch, plate, out, o = {}) { const g = new THREE.Group(), M = this.w.M, body = new THREE.Mesh(rbox(0.6, 0.42, 0.4, 0.06), M.get('red')), lens = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.24, 18), M.get('rubber')), h = o.h || EYE_H; lens.rotation.x = Math.PI / 2; lens.position.set(0, h, 0.3); body.position.y = h; g.add(body, lens); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, h, 6), M.get('darkwood')); l.position.set(Math.sin(a) * 0.22, h / 2, Math.cos(a) * 0.22); l.rotation.set(Math.cos(a) * 0.38, 0, -Math.sin(a) * 0.38); g.add(l); } this.w.shadow(g); g.rotation.y = yaw; g.userData.noBatch = true; this.w.add(g, x, y, z);
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.1, 28), new THREE.MeshStandardMaterial({ color: '#ff8a7a', emissive: '#ff4a3a', emissiveIntensity: 0.3, roughness: 0.5 })); pl.position.set(plate[0], plate[1] + 0.05, plate[2]); pl.userData.noBatch = true; pl.receiveShadow = true; this.w.root.add(pl); const t = { pose: [x + Math.sin(yaw) * 0.45, y + h, z + Math.cos(yaw) * 0.45, yaw, pitch, 0], plate, out, t: 0, wait: false, pl, only: true, fov: o.fov || 50, far: o.far || 60 }; this.tripods.push(t); return t; }
  // blocks that exist only as a painting: seen from the right spot the smears line up into a thing, and then it is one
  riddle(eye, fn, o = {}) { const b = new Blocks(); fn(b); this.riddles.push({ eye, sol: b.sol, dyn: b.dyn, done: false, tol: o.tol || 0.55, ang: o.ang || 0.09, fov: o.fov || 50 }); return this.riddles[this.riddles.length - 1]; }

  /* ---------- making the state real ---------- */
  start() { if (this.ready) return; this.ready = true; const w = this.w; this.cells = new Map(); this.leafMesh = new THREE.Mesh(new THREE.BufferGeometry(), w.M.get('leafall')); for (const m of [this.leafMesh]) { m.userData.noBatch = true; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; w.root.add(m); w.gfx.still(m); }
    for (const S of this.dyn) { S.orig = 1; this.spawn(S); } this.dyn = []; this.paint(); this.sync(); for (const it of this.items) this.show(it); }
  collider(S) { const n = []; for (const f of S.f) for (const p of f.p) n.push(p[0], p[1], p[2]); return R.ColliderDesc.convexHull(new Float32Array(n)); }
  // colliders and pictures follow the list of blocks
  sync() {
    const w = this.w, live = new Set(this.sol); for (const [S, c] of this.cols) if (!live.has(S)) { if (c) w.pw.removeCollider(c, true); this.cols.delete(S); }
    for (const S of this.sol) if (!this.cols.has(S)) { if (S.tag === 'ghost' && (this.plain || (S.hard && S.nocap))) { this.cols.set(S, null); continue; } const d = this.collider(S); if (d) { const c = w.pw.createCollider(d.setFriction(0.9).setCollisionGroups(GW), w.ground); this.cols.set(S, c); } } if (w.client) w.qpReady = false;
    this.redraw();
  }
  redraw() {
    if (!this.ready || this.quiet) return; const L = this.sol.filter(S => !S.ghost), decals = this.riddles.filter(r => !r.done).flatMap(r => r.decal || []), all = decals.length ? [...L, ...decals] : L;
    // one mesh for each 40 m of level (what no lens can see gets meshes of its own: prints leave those out), rebuilt only where something changed
    const G = new Map(), C = 40; for (const S of all) { const b = bounds(S), k = (S.nocap ? 'n' : '') + (S.ns ? 's' : '') + (S.room ? 'r' + S.room + '|' : '') + Math.floor((b[0] + b[3]) / 2 / C) + ',' + Math.floor((b[2] + b[5]) / 2 / C); let l = G.get(k); if (!l) G.set(k, l = []); l.push(S); }
    for (const [k, c] of this.cells) if (!G.has(k)) { c.mesh.visible = false; c.sig = ''; } for (const [k, l] of G) { let c = this.cells.get(k); const sig = l.map(S => S.id).join(); if (!c) { const m = new THREE.Mesh(new THREE.BufferGeometry(), mergedMat()); m.userData.noBatch = true; m.receiveShadow = true; m.castShadow = !l[0].ns; m.userData.nocap = k[0] === 'n'; if (l[0].room) m.userData.room = l[0].room; this.w.root.add(m); this.w.gfx.still(m); this.cells.set(k, c = { mesh: m, sig: '' }); } if (c.sig !== sig) { const rm = l[0].room && this.rooms && this.rooms[l[0].room]; if (rm && !rm.built) { c.todo = l; c.mesh.visible = false; } else this.fill(c.mesh, l); c.sig = sig; } }
    // leaves
    const leaf = this.leaf.filter(l => l.solid === undefined), core = this.leaf.filter(l => l.solid !== undefined); this.leafMesh.geometry.dispose(); this.leafMesh.geometry = triGeo(leaf); this.leafMesh.visible = leaf.length > 0;
    if (core.length || this.core) { if (!this.core) { this.core = new THREE.Mesh(new THREE.BufferGeometry(), mergedMat()); this.core.userData.noBatch = true; this.core.receiveShadow = true; this.core.frustumCulled = false; this.w.root.add(this.core); } this.core.geometry.dispose(); this.core.geometry = triUber(core); }
    if (this.green) { this.w.root.remove(this.green); this.green.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); } const [pts, fl] = turf(L, lushness(this.w.gfx) * (this.lush ?? 1)); this.green = new THREE.Group(); if (pts.length) this.green.add(grassField(this.w.M, pts, this.w.gfx.theme)); if (fl.length) this.green.add(flowerField(this.w.M, fl)); this.green.userData.noBatch = true; this.w.root.add(this.green);
    this.w.gfx.shDirty = true; this.relight(L);
  }
  // big pieces first: from far away only those are drawn (world.js cullProps)
  fill(mesh, L) {
    if (L.length > 40) { const big = S => { const b = bounds(S), d = [b[3] - b[0], b[4] - b[1], b[5] - b[2]].sort((x, y) => y - x); return d[0] * d[1] > 1.3; }; const A = [], Z = []; for (const S of L) (big(S) ? A : Z).push(S); L = [...A, ...Z]; mesh.userData.bigN = A.length; } else mesh.userData.bigN = L.length;
    let nv = 0, ni = 0, nb = 0, sn = 0; for (const S of L) { if (!S.geo) S.geo = this.build(S); nv += S.geo.attributes.position.count; ni += S.geo.index.count; if (++sn === mesh.userData.bigN) nb = ni; }
    mesh.userData.big = nb;
    const a = [new Float32Array(nv * 3), new Int16Array(nv * 4), new Float32Array(nv * 2), new Uint8Array(nv * 4), new Uint8Array(nv * 4), new Uint8Array(nv * 4)], idx = new Uint32Array(ni), names = ['position', 'normal', 'uv', 'aC', 'aP', 'aB'], sz = [3, 4, 2, 4, 4, 4]; let o = 0, k = 0;
    for (const S of L) { const g = S.geo, n = g.attributes.position.count; names.forEach((q, i) => a[i].set(g.attributes[q].array, o * sz[i])); const I = g.index.array; for (let i = 0; i < I.length; i++) idx[k + i] = I[i] + o; S.at = o; S.in = mesh; k += I.length; o += n; }
    mesh.geometry.dispose(); mesh.geometry = uberGeo(...a, idx); mesh.geometry.computeBoundingSphere(); mesh.visible = ni > 0;
  }
  build(S) {
    const pos = [], nor = [], uv = [], c = [], p = [], idx = [], st = S.style || 0; for (const f of S.f) { const m = MATS[f.m], b = pos.length / 3; for (const q of f.p) { pos.push(...q); nor.push(f.n[0] * 32767, f.n[1] * 32767, f.n[2] * 32767, 0); uv.push(dot(q, f.u) + f.u[3], dot(q, f.v) + f.v[3]); c.push(...m.c.map(x => Math.min(255, Math.round(Math.sqrt(x) * 255))), st); p.push(m.l, Math.round(m.r * 255), Math.round(m.m * 255), Math.min(255, Math.round(m.e / 4 * 255))); } for (let i = 1; i < f.p.length - 1; i++) idx.push(b, b + i, b + i + 1);
      // ink along the edges of drawn things
      if (st && st < 4) { const N = f.p.length, mid = [0, 1, 2].map(k => f.p.reduce((a, q) => a + q[k], 0) / N), ink = st === 2 ? [225, 238, 255] : [36, 38, 52], vd = unit(f.v); for (let i = 0; i < N; i++) { const A = f.p[i], B = f.p[(i + 1) % N], e = sub(B, A), L = Math.hypot(...e); if (L < 0.03) continue; const d = e.map(x => x / L); if (f.r && Math.abs(dot(d, vd)) > 0.98) continue; let q = cross(f.n, d); if (dot(q, sub(mid, A)) < 0) q = q.map(x => -x); const w = 0.028, lift = 0.004, o = pos.length / 3; for (const [s, k] of [[A, 0], [B, 0], [B, 1], [A, 1]]) { pos.push(s[0] + q[0] * w * k + f.n[0] * lift, s[1] + q[1] * w * k + f.n[1] * lift, s[2] + q[2] * w * k + f.n[2] * lift); nor.push(f.n[0] * 32767, f.n[1] * 32767, f.n[2] * 32767, 0); uv.push(0, 0); c.push(...ink, 0); p.push(0, 230, 0, st === 2 ? 40 : 0); } if (dot(cross(d, q), f.n) > 0) idx.push(o, o + 1, o + 2, o, o + 2, o + 3); else idx.push(o, o + 2, o + 1, o, o + 3, o + 2); } } }
    const n = pos.length / 3; return refine(uberGeo(new Float32Array(pos), new Int16Array(nor), new Float32Array(uv), new Uint8Array(c), new Uint8Array(p), new Uint8Array(n * 4).fill(128), new Uint32Array(idx)), this.grain || 1.25);
  }
  // bounced light, a few milliseconds per frame: the new pieces first
  relight(L) {
    const w = this.w; if (w.gfx.quality === 'low') return; const t = w.gfx.theme, lin = c => { c = new THREE.Color(c); return [c.r, c.g, c.b]; }, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const S of L) { const q = bounds(S); for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], q[i]); b[i + 3] = Math.max(b[i + 3], q[i + 3]); } } if (b[0] > b[3]) return;
    const vox = this.vox = new Vox({ x: b[0], y: b[1], z: b[2] }, { x: b[3], y: b[4], z: b[5] }, 0.5); for (const S of L) if (S.geo && !S.ns) vox.mesh(S.geo); for (const l of this.leaf) if (l.solid === undefined) for (let i = 0; i < l.t.length; i += 33) vox.put((l.t[i] + l.t[i + 11] + l.t[i + 22]) / 3, (l.t[i + 1] + l.t[i + 12] + l.t[i + 23]) / 3, (l.t[i + 2] + l.t[i + 13] + l.t[i + 24]) / 3, 96, 132, 70);
    const sky = lin(t.hemiSky), gnd = lin(t.hemiGround), k = t.hemiInt + t.env * 0.9; vox.light(w.gfx.sunDir, lin(t.sun).map(v => v * t.sunInt), sky.map((v, i) => (v * 0.6 + gnd[i] * 0.4) * k)); this.ambient = [...gnd.map(v => v * k), ...sky.map(v => v * k)];
    this.queue = L.filter(S => !S.nocap && S.geo && S.in).sort((x, y) => (x.gi ? 1 : 0) - (y.gi ? 1 : 0) || y.id - x.id); this.bakeSome(this.first === undefined ? 1e9 : 22); this.first = 1;
  }
  bakeSome(ms) {
    if (!this.queue.length || !this.vox) return; const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < ms) { const S = this.queue.shift(); if (!S.geo) continue; this.vox.bake(S.geo, this.ambient); S.gi = true; const B = S.in.geometry.attributes.aB; B.array.set(S.geo.attributes.aB.array, S.at * 4); B.needsUpdate = true; }
  }
  /* ---------- loose things ---------- */
  spawn(S, pose, vel) {   // S in world space, or in its own space with a pose
    const w = this.w; let L = S, p = pose; if (!p) { const c = volume(S).c; L = xform(S, new M4().makeTranslation(-c[0], -c[1], -c[2])); p = [c[0], c[1], c[2], 0, 0, 0, 1]; }
    const b = w.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.1).setAngularDamping(S.spark ? 0.8 : 0.4).setCcdEnabled(true), p[0], p[1], p[2], { x: p[3], y: p[4], z: p[5], w: p[6] }), d = this.collider(L); if (d) w.pw.createCollider(d.setDensity(S.dens || 14).setFriction(S.spark ? 0.9 : 0.75).setCollisionGroups(GW), b);
    if (vel) { b.setLinvel({ x: vel[0], y: vel[1], z: vel[2] }, true); b.setAngvel({ x: vel[3], y: vel[4], z: vel[5] }, true); } L.geo = null; const g = this.build(L), m = new THREE.Mesh(g, mergedMat()); m.castShadow = m.receiveShadow = true;
    if (S.spark) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffd77a', transparent: true, opacity: 0.16, depthWrite: false })); m.add(h); }
    const tr = w.track(b, m, { respawn: false }), e = { id: this.eid++, S: L, tr, spark: !!S.spark, home: p.slice() }; this.ents.push(e); return e;
  }
  drop(e) { const w = this.w, b = e.tr.body; for (const p of w.players) p.dropBody(b.handle); w.root.remove(e.tr.mesh); e.tr.mesh.geometry.dispose(); w.meta.delete(b.handle); w.pw.removeRigidBody(b); const c = e.tr.cur; e.tr.body = { handle: -1, translation: () => c.p, rotation: () => c.q, linvel: () => ({ x: 0, y: 0, z: 0 }), angvel: () => ({ x: 0, y: 0, z: 0 }), isDynamic: () => false, isFixed: () => true, isKinematic: () => false }; e.tr.mesh = null; e.tr.dead = true; e.tr.respawn = false; this.ents.splice(this.ents.indexOf(e), 1); }
  poseOf(e) { const c = e.tr.cur; return [c.p.x, c.p.y, c.p.z, c.q.x, c.q.y, c.q.z, c.q.w]; }
  worldOf(e, p) { return xform(e.S, new M4().compose(new V3(p[0], p[1], p[2]), new Q(p[3], p[4], p[5], p[6]), new V3(1, 1, 1))); }
  /* ---------- the steps ---------- */
  who(pose, src, not) { const m = poseMatrix(pose), P = viewPlanes(m, src.fov, src.far), inv = m.clone().invert(), r = x => Math.round(x * 1e3) / 1e3, L = this.w.players.filter(p => { const c = p.cur.p; return p.id !== not && !p.bot && P.every(([n, d]) => dot(n, [c.x, c.y, c.z]) < d + 0.2); }); return L.length ? L.map(p => [p.id, ...move(inv, [p.cur.p.x, p.cur.p.y, p.cur.p.z]).map(r)]) : null; }
  // a step that came over the network: only what belongs in it, and only from where that player really stands
  clean(o, p) {
    if (!o || typeof o !== 'object' || !['shoot', 'place', 'riddle', 'undo'].includes(o.k)) return null; const op = { k: o.k }; if (o.k === 'undo') return op; if (o.k === 'riddle') { op.i = o.i | 0; return op; }
    if (!Array.isArray(o.pose) || o.pose.length !== 6 || !o.pose.every(x => typeof x === 'number' && isFinite(x))) return null; op.it = o.it | 0; op.pose = o.pose.map(x => Math.round(x * 1e4) / 1e4); op.pose[5] = ((op.pose[5] | 0) % 4 + 4) % 4; const c = p.cur.p; return Math.hypot(op.pose[0] - c.x, op.pose[1] - EYE - c.y, op.pose[2] - c.z) < 3.5 && Math.abs(op.pose[4]) < 1.4 ? op : null;
  }
  // for somebody who joins later: every step that still counts, and which moving thing has which number
  joinInfo() { return { t: 'phl', ops: this.log, ids: this.ents.map(e => e.tr.idx), n: this.w.sync.length }; }
  join(m) { this.replay(m.ops); const s = this.w.sync, none = i => ({ idx: i, mesh: null, dead: true, buf: [], cur: { p: new V3(), q: new Q() }, prev: { p: new V3(), q: new Q() } }); for (const e of this.ents) s[e.tr.idx] = none(e.tr.idx); while (s.length < m.n) s.push(none(s.length)); s.length = Math.max(m.n, s.length); this.ents.forEach((e, i) => { const k = m.ids[i]; if (k != null) { s[k] = e.tr; e.tr.idx = k; } }); }
  // what the host adds to a step so that everyone else can repeat it exactly
  stamp(op) { op.d = this.ents.map(e => { const v = e.tr.body.linvel(), a = e.tr.body.angvel(), r = x => Math.round(x * 1e4) / 1e4; return [...this.poseOf(e).map(r), r(v.x), r(v.y), r(v.z), r(a.x), r(a.y), r(a.z)]; }); return op; }
  can(id, op) {   // is this step allowed right now? (asked by the host)
    if (op.k === 'undo') return this.hist.length > 0; if (op.k === 'riddle') { const r = this.riddles[op.i]; return !!r && !r.done; }
    if (op.k === 'timer') return true; const it = this.items.find(i => i.id === op.it); if (!it || it.used) return false; const p = this.w.players.find(q => q.id === id); if (op.k === 'pick') return !it.own && (it.seat == null || !p || (p.slot & 1) === it.seat); if (!this.here(it, p)) return false; return it.own === id && (op.k === 'shoot' ? it.kind === 'cam' && it.film > 0 : it.kind === 'pic');
  }
  do(op) {
    const it = op.it ? this.items.find(i => i.id === op.it) : null;
    if (op.k === 'undo') { const h = this.hist.pop(); if (h) { this.log.length = h.n; this.nid = h.nid; this.restore(h); } return; }   // (as if it had never been done: whoever joins later need not know)
    const n = this.log.push(op) - 1; if (op.k === 'pick') { if (it) { it.own = op.by; this.show(it); } return; }
    this.hist.push({ n, nid: this.nid, sol: this.sol, leaf: this.leaf, ents: this.ents.map((e, i) => ({ S: e.S, spark: e.spark, p: op.d ? op.d[i].slice(0, 7) : this.poseOf(e) })), items: this.items.map(i => ({ ref: i, own: i.own, used: i.used, film: i.film, at: i.at })), ridd: this.riddles.map(r => r.done), pl: op.pl, by: op.by }); if (this.hist.length > 40) this.hist.shift();
    if (op.k === 'riddle') { const r = this.riddles[op.i]; r.done = true; this.sol = [...this.sol, ...r.sol]; for (const S of r.dyn) this.spawn(S); this.sync(); return; }
    if (op.k === 'shoot' || op.k === 'timer') { const T = op.k === 'timer' ? this.tripods[op.i] : null, src = T || it, c = this.shoot(op, src); if (T) for (const q of this.items) if (q.at === T.out && !q.own && !q.used) { q.used = true; this.show(q); } if (it && !it.give && --it.film < 1) it.used = true; const p = this.addItem({ kind: 'pic', c, fov: src.fov, far: src.far, only: src.only, own: T ? 0 : op.to ?? op.by, at: T ? T.out : null, shot: op.pose, zone: src.zone, given: it && it.give ? 1 : 0 }); if (p.given) { const L = this.items.filter(q => q.given && q.own === p.own && !q.used); while (L.length > 3) L.shift().used = true; } if (op.me) p.me = op.me; this.fresh = p; if (T) this.show(p); return; }
    if (op.k === 'place') { it.used = true; this.place(op, it); }
  }
  shoot(op, src) {   // copy what the lens sees, in the lens's own space
    const m = poseMatrix(op.pose), P = viewPlanes(m, src.fov, src.far), inv = m.clone().invert(), c = { sol: [], dyn: [], leaf: [], pics: [] };
    // (a portrait camera sees nothing but its round tile and whoever stands there)
    for (const S of this.sol) { if (S.nocap || (src.only && S.tag !== 'tile') || outside(bounds(S), P)) continue; const [a] = carve(S, P); if (a && !sliver(a)) { const q = xform(a, inv); if (src.give) delete q.hard; c.sol.push(q); } }
    this.ents.forEach((e, i) => { const S = this.worldOf(e, op.d ? op.d[i] : this.poseOf(e)); if (src.only || S.nocap || outside(bounds(S), P)) return; if (S.whole) { const q = volume(S).c; if (P.every(([n, d]) => dot(n, q) < d + 0.12)) { const k = xform(S, inv); if (src.give) { delete k.hard; delete k.orig; } c.dyn.push(k); } return; } const [a] = carve(S, P); if (a && !sliver(a)) c.dyn.push(xform(a, inv)); });
    if (src.only) return c;
    for (const L of this.leaf) { if (outside(boxTris(L), P)) continue; const [a] = carveTris(L, P); if (a.length) { c.leaf.push(moveTris({ t: a, solid: L.solid }, inv)); } }
    for (const i of this.items) if (i.at && !i.own && !i.used && i.kind === 'pic') { const q = [i.at[0], i.at[1] + 1.0, i.at[2]]; if (P.every(([n, d]) => dot(n, q) < d)) c.pics.push({ from: i, m: inv.clone().multiply(new M4().makeRotationY(i.at[3]).setPosition(i.at[0], i.at[1], i.at[2])) }); }
    return c;
  }
  place(op, it) {
    const m = poseMatrix(op.pose), P = viewPlanes(m, it.fov, it.far), sol = [], leaf = [], ents = this.ents.slice();
    for (const S of this.sol) { if (S.hard || outside(bounds(S), P)) { sol.push(S); continue; } const [a, out] = carve(S, P); if (!a) sol.push(S); else for (const q of out) if (!sliver(q)) sol.push(q); }
    for (const S of it.c.sol) sol.push(xform(S, m));
    for (const L of this.leaf) { if (outside(boxTris(L), P)) { leaf.push(L); continue; } const [, out] = carveTris(L, P); if (out.length) leaf.push({ t: out, solid: L.solid }); } for (const L of it.c.leaf) leaf.push(moveTris(L, m));
    const spawn = []; ents.forEach((e, i) => { const d = op.d ? op.d[i] : this.poseOf(e), S = this.worldOf(e, d), v = op.d ? d.slice(7) : null; if (S.hard || outside(bounds(S), P)) return; if (S.whole) { const q = volume(S).c; if (P.every(([n, k]) => dot(n, q) < k)) this.drop(e); return; } const [a, out] = carve(S, P); if (!a) return; this.drop(e); for (const q of out) if (!sliver(q)) spawn.push([q, v]); });
    for (const [q, v] of spawn) this.spawn(q, null, v); for (const S of it.c.dyn) this.spawn(xform(S, m)); if (it.given) { const L = this.ents.filter(e => e.spark && !e.S.orig); while (L.length > 5) this.drop(L.shift()); }
    for (const q of it.c.pics) { const w = m.clone().multiply(q.m), e = w.elements, n = this.addItem({ kind: 'pic', c: q.from.c, fov: q.from.fov, far: q.from.far, style: q.from.style, tex: q.from.tex, thumb: q.from.thumb, me: q.from.me, at: [e[12], e[13], e[14], Math.atan2(e[8], e[10])] }); this.show(n); }
    this.sol = sol; this.leaf = leaf; this.sync(); this.clearOut(P);
    // someone who was in the picture is now where the picture is
    if (it.me && !this.w.client) for (const [id, ...at] of it.me) { const p = this.w.players.find(q => q.id === id); if (p) { const q = move(m, at); p.releaseAll(); if (p.flop > 0) p.getUp(); p.teleport(q[0], q[1] + 0.05, q[2]); this.w.ev('tele', { x: q[0], y: q[1], z: q[2] }, p.slot); } }
  }
  // nobody may end up inside a new block: push them up to where there is room
  clearOut(P) { const w = this.w; if (w.client) return; for (const p of w.players) { if (p.grab.some(g => g && g.fixed)) p.releaseAll(); const c = p.cur.p, q = [c.x, c.y, c.z]; if (!P.every(([n, d]) => dot(n, q) < d + 0.6)) continue; for (let i = 0; i < 40; i++) { const y = c.y + i * 0.25; if (!this.inBlock(c.x, y, c.z)) { if (i) p.teleport(c.x, y + 0.1, c.z); break; } } } }
  inBlock(x, y, z, r = 0.3) { return this.sol.some(S => { const b = bounds(S); if (x < b[0] - r || x > b[3] + r || y < b[1] - 0.6 || y > b[4] + 0.6 || z < b[2] - r || z > b[5] + r) return false; return [-0.42, 0, 0.42].some(h => S.f.every(f => dot(f.n, [x, y + h, z]) < dot(f.n, f.p[0]) + r * 0.6)); }); }
  restore(h) {
    for (const e of this.ents.slice()) this.drop(e); this.sol = h.sol; this.leaf = h.leaf; const known = new Set(h.items.map(i => i.ref)); for (const i of this.items) if (!known.has(i)) { i.used = true; this.show(i); } this.items = h.items.map(s => { Object.assign(s.ref, { own: s.own, used: s.used, film: s.film, at: s.at }); return s.ref; }); this.riddles.forEach((r, i) => { r.done = h.ridd[i]; });
    for (const s of h.ents) this.spawn(s.S, s.p); this.sync(); for (const i of this.items) this.show(i);
    if (h.pl && !this.w.client) { const p = this.w.players.find(q => q.id === h.by); if (p) { p.releaseAll(); if (p.flop > 0) p.getUp(); p.teleport(...h.pl); } }
  }
  replay(ops) { this.quiet = true; for (const o of ops) this.do(o); this.quiet = false; for (const S of this.sol) S.gi = false; this.redraw(); }
  /* ---------- painted riddles: the drawing is the thing's outline thrown onto everything behind it ---------- */
  paint() {
    for (const r of this.riddles) { const e = r.eye, out = [], faces = [...r.sol, ...r.dyn].flatMap(S => S.f.map(f => ({ f, d: Math.max(...f.p.map(p => Math.hypot(...sub(p, e)))) }))).filter(x => dot(x.f.n, sub(x.f.p[0], e)) < -1e-3).sort((a, b) => b.d - a.d); let k = 0;
      for (const { f } of faces) { k++; const P = f.p.map((p, i) => { const q = f.p[(i + 1) % f.p.length], n = unit(cross(sub(p, e), sub(q, e))); return [n, dot(n, e)]; }), mid = f.p.reduce((a, p) => [a[0] + p[0] / f.p.length, a[1] + p[1] / f.p.length, a[2] + p[2] / f.p.length], [0, 0, 0]); for (const q of P) if (dot(q[0], mid) > q[1]) { q[0] = q[0].map(x => -x); q[1] = -q[1]; }
        for (const S of this.sol) { if (S.ghost) continue; for (const g of S.f) { if (dot(g.n, sub(g.p[0], e)) > -1e-3) continue; let poly = g.p; for (const [n, d] of P) { const nx = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], s = dot(n, a) - d, t = dot(n, b) - d; if (s <= 0) nx.push(a); if ((s < 0 && t > 0) || (s > 0 && t < 0)) nx.push(mix(a, b, s / (s - t))); } poly = nx; if (poly.length < 3) break; } if (poly.length > 2 && area(poly) > 1e-4) { const lift = 0.004 + k * 0.0006, c = MATS[f.m], sh = 0.72 + 0.28 * Math.max(0, f.n[1]) + 0.1 * f.n[0]; out.push({ p: poly.map(p => [p[0] + g.n[0] * lift, p[1] + g.n[1] * lift, p[2] + g.n[2] * lift]), n: g.n, u: f.u, v: f.v, m: matOf('plain:#' + new THREE.Color(c.c[0] * sh, c.c[1] * sh, c.c[2] * sh).getHexString() + ':0.9') }); } } } }
      r.decal = out.length ? [{ id: SID++, f: out }] : []; }
  }
  // which riddle (if any) lines up from here?
  aligned(pose) { const f = [Math.sin(pose[3]) * Math.cos(pose[4]), Math.sin(pose[4]), Math.cos(pose[3]) * Math.cos(pose[4])]; return this.riddles.findIndex(r => { if (r.done || Math.hypot(pose[0] - r.eye[0], (pose[1] - r.eye[1]) * 0.6, pose[2] - r.eye[2]) > r.tol) return false; const c = [...r.sol, ...r.dyn].map(S => volume(S).c), m = c.reduce((a, p) => [a[0] + p[0] / c.length, a[1] + p[1] / c.length, a[2] + p[2] / c.length], [0, 0, 0]); return dot(f, unit(sub(m, pose))) > Math.cos(0.36); }); }
  /* ---------- pictures and cameras standing about ---------- */
  show(it) {
    if (!this.ready) return; const w = this.w; if (it.view) { w.root.remove(it.view); it.view = null; } if (it.own || it.used || !it.at) return; const g = new THREE.Group(), M = w.M, [x, y, z, yaw] = it.at; g.userData.noBatch = true;
    if (it.kind === 'cam') { const put = (geo, mat, px, py, pz, rx = 0) => { const m = new THREE.Mesh(geo, typeof mat === 'string' ? M.get(mat) : mat); m.position.set(px, py, pz); m.rotation.x = rx; g.add(m); return m; }, H = Math.PI / 2;
      put(rbox(0.66, 0.46, 0.3, 0.07), 'stoneplain', 0, 0, 0); put(rbox(0.68, 0.15, 0.36, 0.05), 'red', 0, -0.2, 0.03); put(rbox(0.2, 0.13, 0.2, 0.04), 'red', 0.17, 0.27, -0.02); put(rbox(0.14, 0.09, 0.03, 0.02), 'rubber', 0.17, 0.27, 0.09); put(rbox(0.17, 0.11, 0.03, 0.02), new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#ffe9b0', emissiveIntensity: 1.2 }), -0.19, 0.12, 0.155);
      put(new THREE.CylinderGeometry(0.17, 0.18, 0.1, 28), 'rubber', 0.02, 0.0, 0.19, H); put(new THREE.CylinderGeometry(0.13, 0.15, 0.1, 28), 'metal', 0.02, 0.0, 0.26, H); put(new THREE.SphereGeometry(0.12, 20, 12, 0, 6.283, 0, 1.1), new THREE.MeshStandardMaterial({ color: '#1d3050', roughness: 0.05, metalness: 0.3 }), 0.02, 0.0, 0.25, H); put(rbox(0.46, 0.03, 0.02, 0.01), 'rubber', 0, -0.2, 0.215); put(rbox(0.4, 0.012, 0.22, 0.004), 'paper', 0, -0.2, 0.28);
      g.position.set(x, y + 1.0, z); it.float = true; }
    else if (it.kind === 'eye') { for (const [px, py, w, h] of [[0, 0.46, 1.04, 0.12], [0, -0.46, 1.04, 0.12], [0.46, 0, 0.12, 0.82], [-0.46, 0, 0.12, 0.82]]) { const m = new THREE.Mesh(rbox(w, h, 0.09, 0.03), M.get('yellow')); m.position.set(px, py, 0); g.add(m); } g.position.set(x, y + 1.0, z); it.float = true; }
    else { const fr = new THREE.Mesh(rbox(1.06, 1.24, 0.05, 0.02), M.get('paper')), pic = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false })); fr.position.y = 1.05; pic.position.set(0, 1.12, 0.03); it.pic = pic; pic.material.map = it.tex ? it.tex.texture : null; g.add(fr, pic); for (const s of [-1, 1]) { const l = new THREE.Mesh(rbox(0.06, 1.5, 0.06, 0.02), M.get('darkwood')); l.position.set(s * 0.36, 0.72, -0.1); l.rotation.x = 0.1; l.rotation.z = s * 0.1; g.add(l); } const bk = new THREE.Mesh(rbox(0.06, 1.4, 0.06, 0.02), M.get('darkwood')); bk.position.set(0, 0.68, -0.36); bk.rotation.x = -0.34; const sh = new THREE.Mesh(rbox(0.9, 0.05, 0.14, 0.02), M.get('darkwood')); sh.position.set(0, 0.42, 0.02); g.add(bk, sh); g.position.set(x, y, z); }
    g.rotation.y = yaw; w.shadow(g); if (it.pic) it.pic.castShadow = false; w.root.add(g); it.view = g; w.fuse(g);
  }
  fed(s) { for (const e of this.ents) if (e.spark) { const c = e.tr.cur.p; if (Math.hypot(c.x - s.x, c.z - s.z) < 0.5 && c.y > s.y + 0.4 && c.y < s.y + 1.3) return true; } return false; }
  step(dt) {
    if (!this.ready) return; const w = this.w; if (w.client) return;
    for (const it of this.items) if (it.at && !it.own && !it.used) for (const p of w.players) { const c = p.cur.p; if (Math.hypot(c.x - it.at[0], c.z - it.at[2]) < 1.05 && Math.abs(c.y - 0.68 - it.at[1]) < 1.2 && this.act(p.id, { k: 'pick', it: it.id })) break; }
    for (const s of this.sockets) { const on = this.fed(s); if (on !== s.on) { s.on = on; w.ev(on ? 'solved' : 'unpress', { x: s.x, y: s.y + 0.6, z: s.z }, -1, on ? 2 : 0); } w.setSig(s.sig, on ? 1 : 0); }
    this.tripods.forEach((t, i) => { const on = w.players.some(p => Math.hypot(p.cur.p.x - t.plate[0], p.cur.p.z - t.plate[2]) < 0.85 && Math.abs(p.cur.p.y - 0.75 - t.plate[1]) < 0.6); if (on && !t.was && t.t <= 0) { t.t = 3.2; w.ev('selfie', { x: t.plate[0], y: t.plate[1], z: t.plate[2] }, -1, i); } t.was = on; if (t.t > 0) { const b = Math.ceil(t.t); t.t -= dt; if (Math.ceil(t.t) !== b && t.t > 0) w.ev('tick', { x: t.pose[0], y: t.pose[1], z: t.pose[2] }, -1); if (t.t <= 0) this.act(0, { k: 'timer', i, pose: t.pose }); } });
    // lamps pull a light that is close enough into their middle
    for (const s of this.sockets) for (const e of this.ents) if (e.spark) { const c = e.tr.cur.p, dx = s.x - c.x, dz = s.z - c.z; if (Math.hypot(dx, dz) < 0.85 && c.y > s.y + 0.3 && c.y < s.y + 1.5 && !w.players.some(p => p.grab.some(g => g && g.body && g.body.handle === e.tr.body.handle))) { const v = e.tr.body.linvel(); e.tr.body.setLinvel({ x: dx * 5, y: v.y, z: dz * 5 }, true); } }
    // the level's own things and every light come back when they fall, copies are gone
    for (const e of this.ents) { const b = e.tr.body, y = e.tr.cur.p.y; if (y < w.killY + 3 && (e.spark || e.S.orig)) { const h = e.home; for (const p of w.players) p.dropBody(b.handle); b.setTranslation({ x: h[0], y: h[1] + 0.4, z: h[2] }, true); b.setRotation({ x: h[3], y: h[4], z: h[5], w: h[6] }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); w.ev('poof', { x: h[0], y: h[1], z: h[2] }, -1); } else if (y < w.killY - 12 && b.isDynamic()) { for (const p of w.players) p.dropBody(b.handle); b.setBodyType(R.RigidBodyType.Fixed, false); } }
  }
  // the host's way in: check, stamp, do, tell the others
  act(by, op) { op.by = by; if (!this.can(by, op)) return false; if (op.k !== 'pick' && op.k !== 'undo') this.stamp(op); if (op.k === 'shoot' || op.k === 'timer') { const cam = op.k === 'timer' ? this.tripods[op.i] : this.items.find(i => i.id === op.it), me = cam.give && !cam.only ? null : this.who(op.pose, cam, by); if (me) op.me = me; if (cam.give) op.to = this.friend(by); } const p = this.w.players.find(q => q.id === by); if (p && op.k !== 'pick') op.pl = [p.cur.p.x, p.cur.p.y + 0.02, p.cur.p.z]; this.do(op); if (this.tell) this.tell(op); this.w.ev('photo', p ? p.cur.p : null, p ? p.slot : -1, op.k); return true; }
  // what stands in a house is only drawn when somebody is close enough to look in: rooms[name] = { box: [x0, y0, z0, x1, y1, z1], d }
  roomStep() { const cams = this.w.gfx._cams || []; if (!cams.length) return; if ((this._rs = (this._rs | 0) + 1) < 3) return; for (const k in this.rooms) { const r = this.rooms[k], b = r.box, on = cams.some(c => { const p = c.position; return Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[3]), Math.max(b[1] - p.y, 0, p.y - b[4]), Math.max(b[2] - p.z, 0, p.z - b[5])) < r.d + (r.on ? 6 : 0) + (r.built ? 0 : 26); }); if (!r.built) { if (on) this.roomBuild(k, r, cams); if (!r.built) { if (r.on === undefined) { r.on = false; if (r.also) for (const m of r.also) m.visible = false; } continue; } } if (on === r.on) continue; r.on = on; for (const c of this.cells.values()) if (c.mesh.userData.room === k) c.mesh.visible = on; if (r.also) for (const m of r.also) m.visible = on; if (r.not) for (const m of r.not) m.visible = !on; this.w.gfx.shDirty = true; } }
  // the pieces of a room become a mesh, little by little (at once when nothing is being shown yet)
  roomBuild(k, r, cams) { const t0 = performance.now(), b = r.box, d = Math.min(...cams.map(c => Math.hypot(Math.max(b[0] - c.position.x, 0, c.position.x - b[3]), Math.max(b[2] - c.position.z, 0, c.position.z - b[5])))), ms = this.hurry ? 1e9 : d < r.d * 0.6 ? 14 : 3.5; if (!r.cells) { r.cells = [...this.cells.values()].filter(c => c.mesh.userData.room === k && c.todo); r.i = r.j = 0; } while (r.i < r.cells.length) { const l = r.cells[r.i].todo; while (r.j < l.length) { if (!l[r.j].geo) l[r.j].geo = this.build(l[r.j]); r.j++; if (performance.now() - t0 > ms) return; } r.i++; r.j = 0; } for (const c of r.cells) { this.fill(c.mesh, c.todo); c.mesh.visible = false; if (this.vox && this.w.gfx.quality !== 'low') { for (const S of c.todo) this.vox.mesh(S.geo); this.queue.push(...c.todo.filter(S => !S.nocap)); } c.todo = null; } r.built = true; r.on = false; r.cells = null; }
  visual() {
    if (!this.ready) return; if (this.rooms) this.roomStep(); this.bakeSome(2.5); const t = this.w.rtime ?? this.w.time;
    for (const it of this.items) if (it.view) { if (it.float) { it.view.position.y = it.at[1] + 1.0 + Math.sin(t * 2) * 0.08; it.view.rotation.y = it.at[3] + t * 0.8; } if (it.pic && !it.pic.material.map && it.tex) { it.pic.material.map = it.tex.texture; it.pic.material.needsUpdate = true; } if (Math.random() < 0.05) this.w.gfx.fx.emit({ p: new V3(it.at[0] + (Math.random() - 0.5), it.at[1] + 0.6 + Math.random(), it.at[2] + (Math.random() - 0.5) * 0.4), v: new V3(0, 0.5, 0), life: 1, size: 0.04, col: '#fff2a8', drag: 0.5 }); }
    if (this.w.client) { const n = performance.now(), dt = Math.min(0.1, (n - (this._lt || n)) / 1000); this._lt = n; for (const s of this.sockets) s.on = this.fed(s); for (const k of this.tripods) if (k.t > 0) k.t -= dt; }
    for (const s of this.sockets) { const c = s.on ? '#ffc94a' : '#7f8aa0'; s.ring.material.color.set(c); s.ring.material.emissive.set(s.on ? '#ff9d1a' : '#000000'); s.ring.material.emissiveIntensity = s.on ? 2 : 0; }
    for (const k of this.tripods) k.pl.material.emissiveIntensity = k.t > 0 ? (Math.sin(k.t * 18) > 0 ? 2.5 : 0.4) : 0.35;
  }
}
function triGeo(L) { let n = 0; for (const l of L) n += l.t.length / TV; const p = new Float32Array(n * 3), N = new Float32Array(n * 3), u = new Float32Array(n * 2), c = new Float32Array(n * 3); let k = 0; for (const l of L) for (let i = 0; i < l.t.length; i += TV, k++) { p.set(l.t.slice(i, i + 3), k * 3); N.set(l.t.slice(i + 3, i + 6), k * 3); u.set(l.t.slice(i + 6, i + 8), k * 2); c.set(l.t.slice(i + 8, i + 11), k * 3); } const g = new THREE.BufferGeometry(); [['position', p, 3], ['normal', N, 3], ['uv', u, 2], ['color', c, 3]].forEach(([q, a, s]) => g.setAttribute(q, new THREE.BufferAttribute(a, s))); return g; }
function triUber(L) { const g = triGeo(L), n = g.attributes.position.count, N = new Int16Array(n * 4), aC = new Uint8Array(n * 4), aP = new Uint8Array(n * 4), idx = new Uint32Array(n); let k = 0; for (const l of L) for (let i = 0; i < l.t.length; i += TV, k++) { for (let j = 0; j < 3; j++) { N[k * 4 + j] = l.t[i + 3 + j] * 32767; aC[k * 4 + j] = Math.min(255, Math.sqrt(Math.max(0, l.t[i + 8 + j])) * 255); } aP[k * 4] = l.solid; aP[k * 4 + 1] = 240; idx[k] = k; } return uberGeo(g.attributes.position.array, N, g.attributes.uv.array, aC, aP, new Uint8Array(n * 4).fill(128), idx); }
// for the lens: the photo's own scene as one little group (in lens space)
export function photoGroup(c, mats, gfx) { const G = new THREE.Group(), tmp = { build: PhotoWorld.prototype.build }, L = [...c.sol, ...c.dyn].filter(S => !S.ghost); for (const S of L) { const m = new THREE.Mesh(tmp.build(S), mergedMat()); m.castShadow = m.receiveShadow = true; G.add(m); } const leaf = c.leaf.filter(l => l.solid === undefined), core = c.leaf.filter(l => l.solid !== undefined); if (leaf.length) { const m = new THREE.Mesh(triGeo(leaf), mats.get('leafall')); m.castShadow = m.receiveShadow = true; G.add(m); } if (core.length) G.add(new THREE.Mesh(triUber(core), mergedMat())); const [pts, fl] = turf(c.sol, lushness(gfx)); if (pts.length) G.add(grassField(mats, pts, gfx.theme)); if (fl.length) G.add(flowerField(mats, fl)); return G; }
export { split, carve, xform, volume, viewPlanes, bounds };
