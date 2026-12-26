// The island of Paytak (13.0), drawn as a plan: where the land ends, how high it is, where the roads and the river run and where everything
// stands. No drawing in here, so everybody can use it. x: east, z: south, the sea is at 0.
import { fbm, smoothPath } from './islandmap.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
export const IMAP = { size: 920, n: 368, x0: -460, z0: -460 };

/* ---------------- where things stand ---------------- */
// the house on the hill: its own origin, looking south
export const MO = { x: -150, y: 24, z: -168 };
export const LAKE = { x: 78, z: -28, rx: 31, rz: 27 }, FALL = { x: 101.5, z: -47, y: 21 };
export const SQUARE = { x: -20, z: 70, r: 15, y: 6.0 };
export const PEAK = { x: 140, z: -128 };
// closed loops and open lines through [x, z, height]
export const ROADS = [
  { id: 'coast', closed: true, w: 7.4, pts: [[-14, 118, 2.6], [-66, 121, 3.0], [-120, 112, 3.4], [-172, 84, 3.6], [-206, 40, 4.8], [-216, -14, 9.6], [-202, -62, 14], [-162, -92, 18], [-120, -98, 19.4], [-80, -122, 17], [-38, -150, 13.5], [18, -170, 13], [70, -196, 15.5], [122, -210, 18], [178, -194, 19], [222, -152, 16], [244, -92, 13], [250, -28, 9], [238, 36, 6.5], [208, 88, 5.2], [160, 114, 3.8], [104, 110, 3.4], [58, 104, 4.4], [31, 106, 4.9], [10, 113, 3.8]] },
  { id: 'valley', w: 6.4, pts: [[-14, 118, 2.6], [-18, 96, 4.2], [-20, 70, 6.0], [-19, 40, 7.4], [-6, 4, 8.4], [6, -34, 9.4], [22, -72, 11.6], [52, -98, 16.5], [82, -92, 21.5], [100, -72, 25.5], [122, -62, 29.5], [146, -66, 33.5], [166, -78, 35], [186, -80, 32.2], [205, -70, 28.2], [210, -52, 24.6], [196, -38, 21.4], [186, -22, 18], [197, -6, 14.4], [220, 3, 10.6], [246, 2, 7.8]] },
  { id: 'west', w: 5.6, pts: [[-20, 70, 6.0], [-52, 66, 6.2], [-86, 80, 5.0], [-120, 112, 3.4]] },
  { id: 'farm', w: 5.6, pts: [[-20, 70, 6.0], [8, 62, 5.4], [38, 58, 5.0], [84, 66, 6.0], [128, 58, 7.0], [176, 44, 7.6], [238, 36, 6.5]] },
  { id: 'drive', w: 6.0, pts: [[-120, -98, 19.4], [-108, -112, 20.4], [-103, -128, 21.8], [-108, -141, 23], [-122, -145, 23.8], [-138, -144, 24]] },
  { id: 'cape', w: 5.0, pts: [[208, 88, 5.2], [230, 110, 6.6], [246, 132, 9.4], [254, 146, 11]] },
  { id: 'fort', w: 4.6, pts: [[-216, -14, 9.6], [-227, -18, 11.4], [-236, -29, 13.4], [-242, -36, 14.05], [-250, -36, 14.05]] }
];
// houses that stand along a road: [road, metres from its first point, side (1: right hand), kind, what it looks like]
export const HOMES = [
  ['valley', 20, 1, 'bakery', 0], ['valley', 33, 1, 'cottage', 1], ['valley', 19, -1, 'cottage', 2], ['valley', 62, 1, 'cafe', 3], ['valley', 74.5, 1, 'cottage', 4], ['valley', 62, -1, 'cottage', 5], ['valley', 75, -1, 'cottage', 6], ['valley', 89, 1, 'cottage', 7], ['valley', 91, -1, 'cottage', 8],
  ['west', 21, 1, 'cottage', 9], ['west', 33.5, 1, 'market', 10], ['west', 46, 1, 'cottage', 11], ['west', 61, 1, 'cottage', 12], ['west', 41, -1, 'cottage', 13], ['west', 55, -1, 'cottage', 14], ['west', 74, -1, 'cottage', 15],
  ['farm', 19, -1, 'cottage', 16], ['farm', 19, 1, 'cottage', 17], ['farm', 32, -1, 'barber', 18],
  ['coast', 24, 1, 'fish', 19], ['coast', 38, 1, 'cottage', 20], ['coast', 52, 1, 'cottage', 21], ['coast', 84, 1, 'cottage', 22], ['farm', 171, 1, 'cottage', 24]
];
// where the roads cross the river
export const BRIDGES = [[31, 106], [38.5, 58]];
export const HOUSE_W = 8.4, HOUSE_D = 7.2;
export const PLAZA = { x: -34.5, z: 79.5, r: 9.5 };
export const RIVER = [[70, -14], [60, 14], [46, 44], [36, 78], [31, 106], [24, 132], [18, 160]];
// level ground: [x, z, half width, half depth, height, how softly it ends]
export const PADS = [
  [MO.x - 11, MO.z + 4, 47, 32, MO.y - 0.1, 15], [SQUARE.x, SQUARE.z, 13, 13, SQUARE.y - 0.08, 10], [-12, 126, 34, 7, 2.5, 5], [122, 146, 40, 22, 2.8, 12], [160, 72, 30, 20, 7.2, 12], [258, 152, 9, 9, 11, 7], [-254, -36, 15, 14, 14, 9], [-212, 88, 27, 19, 3.2, 9], [-76, 139, 34, 9, 3.0, 6], [-52, -66, 11, 10, 11.4, 9], [150, 12, 9, 9, 13.5, 16], [168, -88, 9, 8, 35, 7]
];
// what is dug out under a house: [x0, x1, z0, z1, down to]
export const IDIGS = [[MO.x - 37.6, MO.x - 7.9, MO.z - 11.6, MO.z + 9.6, MO.y - 2.7], [MO.x - 6.4, MO.x + 9.2, MO.z - 23.9, MO.z - 15.8, MO.y - 2.4], [-43, 18, 134.6, 152, -2.7]];

/* ---------------- the ground ---------------- */
const LAND = [[-20, 8, 212, 146], [132, -112, 128, 104], [-150, -122, 112, 92], [198, 40, 80, 96], [-186, 36, 84, 98], [230, 118, 40, 38], [258, 152, 30, 27], [-250, -36, 38, 34], [122, 140, 88, 54], [-76, 128, 62, 38], [-6, -130, 84, 56]];
// little islands to sail to: [x, z, rx, rz, height]
export const ISLETS = [[-118, 300, 34, 28, 3.2], [132, 292, 42, 34, 2.6], [-352, -150, 26, 22, 9], [330, -250, 30, 26, 11], [352, 96, 24, 20, 2.4]];
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ell = (x, z, [cx, cz, rx, rz]) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
const ridge = (x, z, f) => { let s = 0, a = 0.55, q = f; for (let i = 0; i < 4; i++) { s += a * (1 - Math.abs(fbm(x * q + i * 31, z * q - i * 17, 2) * 2 - 1)); q *= 2.1; a *= 0.48; } return s; };
function ground(x, z) {
  let d = 1e9; for (const e of LAND) d = smin(d, ell(x, z, e), 26); const bay = ell(x, z, [12, 182, 60, 52]); d = -smin(-d, bay, 18);
  const wob = (fbm(x * 0.021 + 3, z * 0.021, 3) - 0.5) * 20 + (fbm(x * 0.075, z * 0.075 + 9, 2) - 0.5) * 6; d += wob * ss(150, 90, Math.hypot(x - 6, z - 128) + 40);
  // cliffs in the north and at the two capes, beaches everywhere else
  const cf = cl(Math.max(ss(-84, -138, z - x * 0.10), Math.exp(-((x - 262) ** 2 + (z - 156) ** 2) / 900), Math.exp(-((x + 258) ** 2 + (z + 38) ** 2) / 1300), ss(210, 250, x) * ss(60, -30, z))), s = -d; let h;
  if (s > 0) { const top = 10.5 + 7 * fbm(x * 0.03, z * 0.03, 3); h = mix(-0.4 + 3.1 * ss(-3, 30, s), -0.4 + top * ss(-1, 7 + 5 * fbm(x * 0.09, z * 0.09, 2), s), cf); h += (fbm(x * 0.013 + 11, z * 0.013 + 4, 3) - 0.35) * 9 * ss(26, 90, s) * (1 - cf * 0.5); }
  else h = -0.4 - 9 * ss(0, mix(58, 22, cf), -s);
  // the mountain with its shoulders
  const m = (cx, cz, a, r, p) => a * Math.exp(-Math.pow(Math.hypot(x - cx, z - cz) / r, p)), rk = ridge(x, z, 0.016); const mt = m(PEAK.x, PEAK.z, 60, 44, 1.5) * (0.62 + 0.55 * rk) + m(98, -106, 17, 30, 2) * (0.8 + 0.4 * rk) + m(196, -140, 24, 36, 2) * (0.75 + 0.5 * rk) + m(150, -62, 12, 34, 2); if (s > -6) h += mt * ss(-2, 26, s);
  if (s > 34) h = Math.max(h, 3.3 + 0.6 * fbm(x * 0.05, z * 0.05, 2)); h += m(150, 12, 7, 28, 2) + m(-52, -70, 4, 40, 2) + m(-250, -36, 5, 24, 2) + m(-104, 16, 5, 36, 2);
  for (const [cx, cz, rx, rz, t] of ISLETS) { const e = Math.hypot((x - cx) / rx, (z - cz) / rz) * (1 + (fbm(x * 0.05, z * 0.05, 2) - 0.5) * 0.4); if (e < 1.9) h = Math.max(h, e < 1 ? -0.4 + (t + 0.4 + (fbm(x * 0.07, z * 0.07, 2) - 0.4) * t * 0.6) * ss(1, 0.35, e) : -0.4 - 9 * ss(1, 1.9, e)); }
  return h;
}
let TER = null; export function isleTerrain() {
  if (TER) return TER; const { n, size, x0, z0 } = IMAP, N = n + 1, cell = size / n, Hh = new Float32Array(N * N), each = fn => { for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) fn(i * N + j, x0 + i * cell, z0 + j * cell, i, j); }; each((k, x, z) => { Hh[k] = ground(x, z); });
  const box = (x, z, [cx, cz, hw, hd]) => { const a = Math.abs(x - cx) - hw, b = Math.abs(z - cz) - hd; return Math.max(a, b) > 0 && Math.min(a, b) > 0 ? Math.hypot(a, b) : Math.max(a, b); };
  for (const p of PADS) each((k, x, z) => { let d = box(x, z, p); if (d > 0) d *= 1 + (fbm(x * 0.05 + 7, z * 0.05, 2) - 0.5) * 0.9; if (d < p[5]) Hh[k] = mix(Hh[k], p[4], ss(p[5], 0, d)); });
  // the lake lies at the height of the sea, with a wall of rock behind it where the water comes down
  each((k, x, z) => { const e = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) * (1 + (fbm(x * 0.06, z * 0.06, 2) - 0.5) * 0.22); if (e > 1.75) return; const ne = ss(0.15, 0.75, ((x - LAKE.x) * 0.72 - (z - LAKE.z) * 0.69) / (28 * Math.max(0.6, e))); const bank = mix(ss(1.0, 1.6, e), ss(0.98, 1.16, e), ne); Hh[k] = e < 1 ? -0.3 - 3.4 * ss(1, 0.55, e) : mix(-0.3, Math.max(Hh[k], ne > 0.4 ? 17 + 5 * ne : 1.2), bank); });
  const roads = ROADS.map(R => { const P = smoothPath(R.pts, R.closed, 2.5), C = R.pts, m = C.length; // heights run smoothly from point to point
    const seg = R.closed ? m : m - 1, cum = [0]; for (let i = 0; i < seg; i++) cum.push(cum[i] + Math.max(2, Math.ceil(Math.hypot(C[(i + 1) % m][0] - C[i][0], C[(i + 1) % m][1] - C[i][1]) / 2.5))); let y = P.map((p, i) => { let k = 0; while (k < seg - 1 && i >= cum[k + 1]) k++; const u = cl((i - cum[k]) / (cum[k + 1] - cum[k])); return mix(C[k][2], C[(k + 1) % m][2], u); }); for (let q = 0; q < 5; q++) y = y.map((v, i) => { let s = 0, c = 0; for (let e = -4; e <= 4; e++) { const j = R.closed ? (i + e + y.length) % y.length : cl(i + e, 0, y.length - 1); s += y[j]; c++; } return s / c; }); P.forEach((p, i) => { p.y = y[i]; }); return { id: R.id, w: R.w, closed: !!R.closed, pts: P }; });
  // where two roads meet the later one takes the height of the earlier one
  const near = (R, x, z) => { let bd = 1e9, by = 0; const L = R.pts.length; for (let s = 0; s < (R.closed ? L : L - 1); s++) { const a = R.pts[s], b = R.pts[(s + 1) % L]; if (Math.abs(a.x - x) > 40 || Math.abs(a.z - z) > 40) continue; const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = cl(((x - a.x) * dx + (z - a.z) * dz) / l2), q = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (q < bd) { bd = q; by = a.y + (b.y - a.y) * t; } } return [bd, by]; };
  for (let r = 1; r < roads.length; r++) for (const p of roads[r].pts) for (let q = 0; q < r; q++) { const [bd, by] = near(roads[q], p.x, p.z); if (bd < 15) p.y = mix(p.y, by, ss(15, 5, bd)); }
  // over the river the road is level, so nothing sticks out where a bridge begins
  for (const [x, z] of BRIDGES) { let R0 = null, b = 0, bd = 1e9; for (const R of roads) R.pts.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = i; R0 = R; } }); const n = R0.pts.length, yb = R0.pts[b].y; for (const s of [1, -1]) { let l = 0, q = R0.pts[b]; for (let k = s; Math.abs(k) < 26; k += s) { const p = R0.pts[R0.closed ? (b + k + n) % n : cl(b + k, 0, n - 1)]; l += Math.hypot(p.x - q.x, p.z - q.z); q = p; if (l > 36) break; p.y = mix(yb, p.y, ss(14.5, 34, l)); } } }
  const bestD = new Float32Array(N * N).fill(1e9), tgt = new Float32Array(N * N), hwk = new Float32Array(N * N), fall = 9; for (const R of roads) { const hw = R.w / 2 + 1.9, P = R.pts, L = P.length; for (let s = 0; s < (R.closed ? L : L - 1); s++) { const a = P[s], b = P[(s + 1) % L], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - hw - fall - x0) / cell)), i1 = Math.min(n, Math.ceil((Math.max(a.x, b.x) + hw + fall - x0) / cell)), j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - hw - fall - z0) / cell)), j1 = Math.min(n, Math.ceil((Math.max(a.z, b.z) + hw + fall - z0) / cell)); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const x = x0 + i * cell, z = z0 + j * cell, t = cl(((x - a.x) * dx + (z - a.z) * dz) / l2), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - hw, k = i * N + j; if (d < bestD[k]) { bestD[k] = d; tgt[k] = a.y + (b.y - a.y) * t; hwk[k] = hw; } } } }
  for (let k = 0; k < N * N; k++) if (bestD[k] < fall) Hh[k] = mix(Hh[k], tgt[k] - 0.04, ss(fall, 0, bestD[k]));
  // houses stand level with their street; the plaza too
  const homes = HOMES.map(([id, s, side, kind, seed]) => { const R0 = roads.find(q => q.id === id), P = R0.pts; let i = 0, l = 0; for (; i < P.length - 2; i++) { const d = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].z - P[i].z); if (l + d >= s) break; l += d; } const a = P[i], b = P[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, t = cl((s - l) / d), dx = (b.x - a.x) / d, dz = (b.z - a.z) / d, o = R0.w / 2 + 1.9 + HOUSE_D / 2, x = a.x + (b.x - a.x) * t - dz * side * o, z = a.z + (b.z - a.z) * t + dx * side * o; return { x, z, y: a.y + (b.y - a.y) * t + 0.06, yaw: Math.atan2(dz * side, -dx * side), kind, seed }; });
  { const rdD = new Float32Array(N * N); for (let k = 0; k < N * N; k++) rdD[k] = bestD[k]; const pad = (x, z, y, c, s, hw, hd, f) => { const R1 = Math.hypot(hw, hd) + f; for (let i = Math.max(0, Math.floor((x - R1 - x0) / cell)); i <= Math.min(n, Math.ceil((x + R1 - x0) / cell)); i++) for (let j = Math.max(0, Math.floor((z - R1 - z0) / cell)); j <= Math.min(n, Math.ceil((z + R1 - z0) / cell)); j++) { const dx = x0 + i * cell - x, dz = z0 + j * cell - z, u = dx * c - dz * s, v = dx * s + dz * c, d = Math.max(Math.abs(u) - hw, Math.abs(v) - hd), k = i * N + j; if (d < f) Hh[k] = mix(Hh[k], y, ss(f, 0, d) * ss(-1.6, 0.4, rdD[k])); } }; for (const h of homes) pad(h.x, h.z, h.y - 0.05, Math.cos(h.yaw), Math.sin(h.yaw), HOUSE_W / 2 + 2.2, HOUSE_D / 2 + 2.4, 5); for (const h of homes) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const dx = x0 + i * cell - h.x, dz = z0 + j * cell - h.z; if (Math.abs(dx) > 7 || Math.abs(dz) > 7) continue; const c = Math.cos(h.yaw), s = Math.sin(h.yaw); if (Math.abs(dx * c - dz * s) < HOUSE_W / 2 + 0.2 && Math.abs(dx * s + dz * c) < HOUSE_D / 2 + 0.2) Hh[i * N + j] = h.y - 0.75; } pad(PLAZA.x, PLAZA.z, 5.55, 1, 0, PLAZA.r - 0.5, PLAZA.r - 0.5, 5); }
  // the river runs under the bridges
  const rv = smoothPath(RIVER, false, 3), rd = (x, z) => { let b = 1e9; for (let i = 0; i < rv.length - 1; i++) { const a = rv[i], c = rv[i + 1], dx = c.x - a.x, dz = c.z - a.z, t = cl(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)); b = Math.min(b, Math.hypot(x - a.x - dx * t, z - a.z - dz * t)); } return b; }; each((k, x, z) => { if (x < -10 || x > 100 || z < -30 || z > 176) return; const d = rd(x, z); if (d < 13) Hh[k] = Math.min(Hh[k], mix(-2.3, Math.max(Hh[k], 0.6), ss(3.6, 11.5, d))); });
  for (const [a, b, c, d, y] of IDIGS) each((k, x, z) => { if (x > a && x < b && z > c && z < d) Hh[k] = Math.min(Hh[k], y); });
  const at = (x, z) => { const fx = (x - x0) / cell, fz = (z - z0) / cell, i = Math.max(0, Math.min(n - 1, Math.floor(fx))), j = Math.max(0, Math.min(n - 1, Math.floor(fz))), u = cl(fx - i), v = cl(fz - j), a = Hh[i * N + j], b = Hh[(i + 1) * N + j], c = Hh[i * N + j + 1], d = Hh[(i + 1) * N + j + 1]; return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); };
  // how far the next road is (to its edge) and where; a coarse grid makes it quick
  const G = 20, grid = new Map(); for (const R of roads) { const L = R.pts.length; for (let s = 0; s < (R.closed ? L : L - 1); s++) { const a = R.pts[s], b = R.pts[(s + 1) % L], q = [a, b, R.w / 2, R]; for (let i = Math.floor((Math.min(a.x, b.x) - 26) / G); i <= Math.floor((Math.max(a.x, b.x) + 26) / G); i++) for (let j = Math.floor((Math.min(a.z, b.z) - 26) / G); j <= Math.floor((Math.max(a.z, b.z) + 26) / G); j++) { const k = i + ',' + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); } } }
  const road = (x, z) => { let d = 99, p = null, o = null; for (const [a, b, hw, R] of grid.get(Math.floor(x / G) + ',' + Math.floor(z / G)) || []) { const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = cl(((x - a.x) * dx + (z - a.z) * dz) / l2), q = Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - hw; if (q < d) { d = q; p = [a.x + dx * t, a.z + dz * t, dx / Math.sqrt(l2), dz / Math.sqrt(l2), a.y + (b.y - a.y) * t]; o = R; } } return { d, p, R: o }; };
  // woods: dense in the north and on the slopes
  const forest = (x, z) => { const h = at(x, z); if (h < 3.4) return 0; const a = ss(0.42, 0.62, fbm(x * 0.017 + 40, z * 0.017 - 12, 3)), n1 = ss(-10, -90, z) * ss(90, 40, Math.abs(x + 20)), n2 = ss(120, 60, Math.hypot(x - 140, z + 128)) * ss(62, 40, h), n3 = ss(46, 20, Math.hypot(x + 104, z - 16)); return cl(Math.max(n1, n2 * 0.9, n3 * 0.8) * a * 1.25); };
  const lots = [], spots = [], hs = (i, j) => Hh[cl(i, 0, n) * N + cl(j, 0, n)];
  const mapPaint = (g, S) => { const k = S / size, X = x => (x - x0) * k, Z = z => (z - z0) * k, im = g.createImageData(S, S); for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) { const x = x0 + (px + 0.5) / k, z = z0 + (py + 0.5) / k, h = at(x, z), sh = cl(1 + (at(x - 2.5, z - 2.5) - at(x + 2.5, z + 2.5)) * -0.045, 0.72, 1.22), i = (py * S + px) * 4; let c; if (h < 0) { const q = Math.min(1, -h / 8); c = [104 - 62 * q, 190 - 78 * q, 216 - 40 * q]; } else { const f = forest(x, z); c = h < 1.9 ? [238, 222, 178] : h > 46 ? [176, 166, 152] : [150 - f * 48 + h * 0.5, 186 - f * 34 - h * 0.7, 112 - f * 26]; c = c.map(v => v * sh); } im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255; } g.putImageData(im, 0, 0);
    g.lineCap = g.lineJoin = 'round'; for (const [w, c] of [[2.6, '#b9a988'], [0, '#fffaf0']]) for (const R of roads) { g.strokeStyle = c; g.lineWidth = (R.w + w) * k * 1.15; g.beginPath(); R.pts.forEach((p, i) => i ? g.lineTo(X(p.x), Z(p.z)) : g.moveTo(X(p.x), Z(p.z))); if (R.closed) g.closePath(); g.stroke(); } for (const [x, z, w, d, c, a] of lots) { g.save(); g.translate(X(x), Z(z)); if (a) g.rotate(-a); g.shadowColor = 'rgba(50,40,30,.4)'; g.shadowBlur = 3; g.shadowOffsetX = g.shadowOffsetY = 1.5; g.fillStyle = c || '#c0785a'; g.fillRect(-w * k / 2, -d * k / 2, w * k, d * k); g.restore(); } }; void hs;
  return TER = { lots, spots, homes, mapPaint, n, size, x0, z0, cell, H: Hh, at, roads, road, river: rv, rd, forest, deep: -8.8, sand: (x, z, h, n1) => ss(2.7, 1.7, h + (n1 - 0.5) * 0.9) * (rd(x, z) < 16 && z < 100 ? 0.25 : 1) };
}
