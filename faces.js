// Heads. Every head has the same measures up and down (the chin at y = 0.10, the top at y = 0.76, its middle at 0.44), so eyes, hair, hats and
// glasses know where to go. A head is a surface around its middle: how far away the skin is in every direction, plus what stands out of it.
const PI = Math.PI, S = Math.sin, C = Math.cos, HY = Math.hypot, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, G = (x, s) => Math.exp(-x * x / (2 * s * s));
import { VERT, TRI } from './facedata.js';
import { beastHead, isBeast } from './beasts.js';
export const CY = 0.44;
// a smooth line through [at, value] with rising `at`
const line = T => { const n = T.length, m = T.map((p, i) => i === 0 ? (T[1][1] - p[1]) / (T[1][0] - p[0]) : i === n - 1 ? (p[1] - T[n - 2][1]) / (p[0] - T[n - 2][0]) : (T[i + 1][1] - T[i - 1][1]) / (T[i + 1][0] - T[i - 1][0])); return x => { if (x <= T[0][0]) return T[0][1]; if (x >= T[n - 1][0]) return T[n - 1][1]; let i = 0; while (T[i + 1][0] < x) i++; const h = T[i + 1][0] - T[i][0], t = (x - T[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * T[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * T[i + 1][1] + (t3 - t2) * h * m[i + 1]; }; };

/* ---------------- a real head ---------------- */
// outlines at seven turns, from the front (0) to the back: [height, how far out]
const OUT = [
  [0, [[0.762, 0], [0.757, 0.060], [0.745, 0.113], [0.716, 0.174], [0.672, 0.222], [0.612, 0.252], [0.555, 0.264], [0.506, 0.268], [0.455, 0.254], [0.400, 0.253], [0.345, 0.256], [0.305, 0.256], [0.270, 0.260], [0.235, 0.257], [0.195, 0.249], [0.155, 0.255], [0.121, 0.243], [0.101, 0.206], [0.100, 0.150], [0.114, 0.080], [0.130, 0]]],
  [0.785, [[0.762, 0], [0.755, 0.068], [0.740, 0.120], [0.705, 0.178], [0.655, 0.219], [0.600, 0.239], [0.550, 0.245], [0.505, 0.243], [0.455, 0.234], [0.410, 0.240], [0.370, 0.241], [0.330, 0.233], [0.290, 0.219], [0.250, 0.205], [0.210, 0.189], [0.170, 0.164], [0.136, 0.134], [0.115, 0.100], [0.112, 0.060], [0.125, 0.020], [0.130, 0]]],
  [1.22, [[0.762, 0], [0.752, 0.080], [0.735, 0.124], [0.700, 0.172], [0.655, 0.204], [0.600, 0.222], [0.550, 0.227], [0.500, 0.222], [0.450, 0.219], [0.400, 0.221], [0.360, 0.216], [0.320, 0.208], [0.280, 0.198], [0.240, 0.182], [0.205, 0.156], [0.175, 0.120], [0.155, 0.080], [0.140, 0.030], [0.135, 0]]],
  [1.571, [[0.762, 0], [0.752, 0.080], [0.735, 0.124], [0.700, 0.171], [0.655, 0.202], [0.600, 0.220], [0.550, 0.225], [0.500, 0.220], [0.450, 0.213], [0.400, 0.209], [0.350, 0.204], [0.300, 0.195], [0.260, 0.181], [0.225, 0.155], [0.200, 0.120], [0.180, 0.080], [0.160, 0.030], [0.150, 0]]],
  [2.007, [[0.762, 0], [0.752, 0.080], [0.735, 0.130], [0.700, 0.185], [0.650, 0.222], [0.590, 0.243], [0.530, 0.246], [0.470, 0.236], [0.410, 0.215], [0.350, 0.192], [0.300, 0.172], [0.260, 0.152], [0.225, 0.125], [0.200, 0.090], [0.180, 0.050], [0.170, 0]]],
  [2.443, [[0.762, 0], [0.752, 0.090], [0.735, 0.145], [0.700, 0.210], [0.650, 0.255], [0.580, 0.281], [0.520, 0.284], [0.460, 0.272], [0.400, 0.246], [0.345, 0.214], [0.300, 0.186], [0.260, 0.160], [0.225, 0.130], [0.200, 0.095], [0.185, 0.050], [0.175, 0]]],
  [PI, [[0.762, 0], [0.752, 0.100], [0.735, 0.160], [0.700, 0.225], [0.650, 0.270], [0.580, 0.296], [0.520, 0.298], [0.460, 0.287], [0.400, 0.262], [0.345, 0.231], [0.300, 0.203], [0.260, 0.178], [0.225, 0.148], [0.200, 0.110], [0.185, 0.060], [0.180, 0]]]
];
let RT = null; // how far out for every direction, worked out once
function table() { return RT || (RT = OUT.map(([a, L]) => { const f = line(L.map(([y, h]) => [Math.atan2(y - CY, h), HY(y - CY, h)]).sort((p, q) => p[0] - q[0])), T = new Float32Array(362); for (let i = 0; i <= 361; i++) T[i] = f(-PI / 2 + i / 360 * PI); return [a, T]; })); }
function dist(az, el) { const T = table(), a = Math.abs(az), q = cl((el + PI / 2) / PI, 0, 1) * 360, j = Math.min(359, Math.floor(q)), f = q - j, v = i => T[i][1][j] * (1 - f) + T[i][1][j + 1] * f; let i = 0; while (i < T.length - 2 && T[i + 1][0] < a) i++; const n = T.length, x0 = T[i][0], x1 = T[i + 1][0], h = x1 - x0, t = cl((a - x0) / h), p1 = v(i), p2 = v(i + 1), m1 = i ? (p2 - v(i - 1)) / (x1 - T[i - 1][0]) : 0, m2 = i < n - 2 ? (v(i + 2) - p1) / (T[i + 2][0] - x0) : 0, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * h * m1 + (3 * t2 - 2 * t3) * p2 + (t3 - t2) * h * m2; }

/* ---------------- a face on that skull ---------------- */
// centimetres of the average face -> measures of a head
export const CM = 0.0286, toX = x => x * CM, toY = y => 0.10 + (y + 9.4) * CM, toZ = z => 0.258 + (z - 5.24) * CM;
export const SEAM = -4.265; // the height of the line between the lips
// make a net of triangles finer twice; every point carries `ch` numbers. The net goes through the points it started from
let TOPO = null;
export function topo() { if (TOPO) return TOPO; let F = Array.from(TRI), n = VERT.length / 3; TOPO = []; for (let l = 0; l < 2; l++) { const E = new Map(), nb = Array.from({ length: n }, () => []), opp = [], ends = [], id = (a, b, c) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let e = E.get(k); if (e === undefined) { e = ends.length; E.set(k, e); ends.push([a, b]); opp.push([]); nb[a].push(b); nb[b].push(a); } opp[e].push(c); return e; }, G = []; for (let i = 0; i < F.length; i += 3) { const [a, b, c] = [F[i], F[i + 1], F[i + 2]], x = id(a, b, c) + n, y = id(b, c, a) + n, z = id(c, a, b) + n; G.push(a, x, z, x, b, y, z, y, c, x, y, z); } const edge = Array.from({ length: n }, () => []); ends.forEach(([a, b], i) => { if (opp[i].length === 1) { edge[a].push(b); edge[b].push(a); } }); TOPO.push({ n, nb, edge, ends, opp }); F = G; n += ends.length; } TOPO.F = Uint32Array.from(F); TOPO.n = n; return TOPO; }
export function finer(P, ch) {
  const T = topo(); { // first push the points out by what the smoothing will take away
    const { n, nb, edge } = T[0], Q = P.slice(); for (let i = 0; i < n; i++) { const e = edge[i].length === 2, N = e ? edge[i] : nb[i], k = N.length, bt = k === 3 ? 3 / 16 : 3 / (8 * k), x = e ? 0.2 : 1 / (3 / (8 * bt) + k); for (let c = 0; c < ch; c++) { let s = 0; for (const j of N) s += P[j * ch + c]; const lim = P[i * ch + c] * (1 - (e ? 0.4 : k * x)) + s * x; Q[i * ch + c] += (P[i * ch + c] - lim) * 0.92; } } P = Q; }
  for (const { n, nb, edge, ends, opp } of T.slice(0, 2)) { const Q = new Float32Array((n + ends.length) * ch); for (let i = 0; i < n; i++) { const e = edge[i].length === 2, N = e ? edge[i] : nb[i], k = N.length, bt = e ? 0.125 : k === 3 ? 3 / 16 : 3 / (8 * k), w = 1 - k * bt; for (let c = 0; c < ch; c++) { let s = 0; for (const j of N) s += P[j * ch + c]; Q[i * ch + c] = P[i * ch + c] * w + s * bt; } } ends.forEach(([a, b], i) => { const o = opp[i]; for (let c = 0; c < ch; c++) Q[(n + i) * ch + c] = o.length === 2 ? 0.375 * (P[a * ch + c] + P[b * ch + c]) + 0.125 * (P[o[0] * ch + c] + P[o[1] * ch + c]) : 0.5 * (P[a * ch + c] + P[b * ch + c]); }); P = Q; } return P;
}
const NA = 232, NE = 196, A0 = -1.92, A1 = 1.92, E0 = -1.36, E1 = 0.96, SA = (A1 - A0) / (NA - 1), SE = (E1 - E0) / (NE - 1);
// a face (468 points in centimetres, already the right way round) laid on the skull: how far the skin is, and which place of the average face it is
export function skull(shape) {
  const n = VERT.length / 3, P = new Float32Array(n * 5); for (let i = 0; i < n; i++) { P[i * 5] = toX(shape[i * 3]); P[i * 5 + 1] = toY(shape[i * 3 + 1]) - CY; P[i * 5 + 2] = toZ(shape[i * 3 + 2]); P[i * 5 + 3] = VERT[i * 3]; P[i * 5 + 4] = VERT[i * 3 + 1]; }
  const Q = finer(P, 5), F = topo().F, m = Q.length / 5, az = new Float32Array(m), el = new Float32Array(m), rr = new Float32Array(m); for (let i = 0; i < m; i++) { const x = Q[i * 5], y = Q[i * 5 + 1], z = Q[i * 5 + 2]; rr[i] = HY(x, y, z); az[i] = Math.atan2(x, z); el[i] = Math.asin(y / rr[i]); }
  const N = NA * NE, R = new Float32Array(N), U = new Float32Array(N), V = new Float32Array(N), ds = new Int32Array(N).fill(-1);
  for (let f = 0; f < F.length; f += 3) { const [a, b, c] = [F[f], F[f + 1], F[f + 2]], ax = (az[a] - A0) / SA, ay = (el[a] - E0) / SE, bx = (az[b] - A0) / SA, by = (el[b] - E0) / SE, cx = (az[c] - A0) / SA, cy = (el[c] - E0) / SE, D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-9) continue; const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 1e-4)), x1 = Math.min(NA - 1, Math.floor(Math.max(ax, bx, cx) + 1e-4)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 1e-4)), y1 = Math.min(NE - 1, Math.floor(Math.max(ay, by, cy) + 1e-4)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const w1 = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D, w2 = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D, w0 = 1 - w1 - w2; if (w0 < -1e-3 || w1 < -1e-3 || w2 < -1e-3) continue; const k = y * NA + x, r = w0 * rr[a] + w1 * rr[b] + w2 * rr[c]; if (ds[k] === 0 && R[k] >= r) continue; ds[k] = 0; R[k] = r; U[k] = w0 * Q[a * 5 + 3] + w1 * Q[b * 5 + 3] + w2 * Q[c * 5 + 3]; V[k] = w0 * Q[a * 5 + 4] + w1 * Q[b * 5 + 4] + w2 * Q[c * 5 + 4]; } }
  // around the face the skull takes over little by little
  const B = new Float32Array(N), q = []; for (let y = 0; y < NE; y++) for (let x = 0; x < NA; x++) { const k = y * NA + x, a = A0 + x * SA, e = E0 + y * SE, d = dist(a, e); B[k] = d; if (ds[k] === 0) { const ce = C(e); R[k] -= d; U[k] -= ce * S(a) * (d + R[k]) / CM; V[k] -= (S(e) * (d + R[k]) + CY - 0.10) / CM - 9.4; q.push(k); } }
  for (let h = 0; h < q.length; h++) { const k = q[h], x = k % NA, y = (k / NA) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= NA || Y >= NE) continue; const j = Y * NA + X; if (ds[j] < 0) { ds[j] = ds[k] + 1; R[j] = R[k]; U[j] = U[k]; V[j] = V[k]; q.push(j); } } }
  for (let it = 0; it < 26; it++) for (const T of [R, U, V]) { const O = T.slice(); for (let y = 0; y < NE; y++) for (let x = 0; x < NA; x++) { const k = y * NA + x; if (ds[k] <= 0) continue; T[k] = (O[y * NA + Math.max(0, x - 1)] + O[y * NA + Math.min(NA - 1, x + 1)] + O[Math.max(0, y - 1) * NA + x] + O[Math.min(NE - 1, y + 1) * NA + x]) * 0.25; } }
  for (let k = 0; k < N; k++) { const x = k % NA, y = (k / NA) | 0, ed = Math.min(1, Math.min(x, NA - 1 - x, y, NE - 1 - y) / 14), f = (ds[k] > 0 ? Math.exp(-((ds[k] / 26) ** 2)) : 1) * ed * ed * (3 - 2 * ed); R[k] = B[k] + R[k] * f; U[k] *= f; V[k] *= f; }
  return { R, U, V, ds };
}
const cub = (T, x, y) => { x = cl(x, 0, NA - 1.001); y = cl(y, 0, NE - 1.001); const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, w = t => [((-0.5 * t + 1) * t - 0.5) * t, (1.5 * t - 2.5) * t * t + 1, ((-1.5 * t + 2) * t + 0.5) * t, (0.5 * t - 0.5) * t * t], wx = w(fx), wy = w(fy); let s = 0; for (let b = 0; b < 4; b++) { const Y = cl(j - 1 + b, 0, NE - 1) * NA; let r = 0; for (let a = 0; a < 4; a++) r += wx[a] * T[Y + cl(i - 1 + a, 0, NA - 1)]; s += wy[b] * r; } return s; };
const lin = (T, x, y) => { x = cl(x, 0, NA - 1.001); y = cl(y, 0, NE - 1.001); const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, k = j * NA + i; return (T[k] * (1 - fx) + T[k + 1] * fx) * (1 - fy) + (T[k + NA] * (1 - fx) + T[k + NA + 1] * fx) * fy; };
const wrapA = a => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a; };
// the surface of a real head. f: how deep the eyes are cut out (0 with a photo, where they are painted), neck fat
export function realHead(shape, f = {}) {
  const T = skull(shape), hole = f.hole ?? 0.026, fat = f.fat || 0, inn = (a, e) => a > A0 && a < A1 && e > E0 && e < E1;
  const P = (az, el, p) => { az = wrapA(az); const ce = C(el), dx = ce * S(az), dy = S(el), dz = ce * C(az), t = inn(az, el), x = (az - A0) / SA, y = (el - E0) / SE; let R = t ? cub(T.R, x, y) : dist(az, el); if (fat) R += fat * 0.030 * G(CY + dy * R - 0.20, 0.07) * ss(0.12, -0.10, dz * R) + fat * 0.040 * G(CY + dy * R - 0.112, 0.035) * G(dx * R, 0.12) * (dz > -0.1 ? 1 : 0); p[0] = dx * R; p[1] = CY + dy * R; p[2] = dz * R; if (hole && t && p[2] > 0) { const u = p[0] / CM + lin(T.U, x, y), v = (p[1] - 0.10) / CM - 9.4 + lin(T.V, x, y), a = Math.abs(u) - 3.155, b = v - 2.635 + 0.045 * a, m = 1 - ss(0.62, 1.12, HY(a / 1.42, b / (b > 0 ? 0.52 : 0.47)) / (f.wide || 1)); p[2] -= hole * m; } return p; };
  // which place of the average face this is, in centimetres
  const UV = (az, el, p) => { az = wrapA(az); const x = (az - A0) / SA, y = (el - E0) / SE, t = inn(az, el); return [p[0] / CM + (t ? lin(T.U, x, y) : 0), (p[1] - 0.10) / CM - 9.4 + (t ? lin(T.V, x, y) : 0)]; };
  return { P, UV, T };
}
// faces of people who have no photo: the average one, changed. o: fat, long, jaw, nose, eyes, lips, wide
export function faceShape(o = {}) {
  const V = VERT.slice(), n = V.length / 3; for (let i = 0; i < n; i++) { let x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2]; const s = Math.sign(x), a = Math.abs(x);
    { const ax = Math.min(1, a / 2.46), t = 1 - ax * ax, band = ss(2.75, 2.2, a); if (band > 0 && y < -3.0 && y > -5.9) { const mid = SEAM - 0.075 * ax * ax; if (y > mid) { const q = cl((y - (-3.99 - 0.30 * ax * ax)) / 0.60), y2 = mid + 0.012 + q * (0.80 * t + 0.06) * (o.lips ?? 1) ** 0.6; if (y < -3.30) y = mix(y, Math.min(y2, y + 0.10), band * ss(-3.30, -3.45, y)); } else { const q = cl((-4.54 + 0.20 * ax * ax - y) / 0.84), y2 = mid - 0.012 - q * (1.06 * t + 0.05) * (o.lips ?? 1) ** 0.6; if (y > -5.45) y = mix(y, y2, band * ss(-5.45, -5.30, y)); } } } // closed lips
    if (o.lips) z += (o.lips - 1) * 0.55 * G(x, 1.5) * G(y - SEAM, 0.75);
    if (o.fat) { x += s * o.fat * (1.15 * G(y + 3.4, 3.2) * ss(1.5, 6, a)); z += o.fat * 0.75 * G(a - 4.6, 1.8) * G(y + 3.0, 2.4); if (y < -7) { y -= o.fat * 0.25; z -= o.fat * 0.1; } }
    if (o.jaw) { x += s * o.jaw * 0.85 * G(y + 5.6, 2.2) * ss(2.0, 5.0, a); y -= o.jaw * 0.35 * ss(-6.2, -9, y); z += o.jaw * 0.35 * G(y + 8.6, 1.4) * G(x, 2.2); }
    if (o.taper) x *= 1 - o.taper * 0.17 * ss(1.5, -9.2, y); if (o.long) y += o.long * (y < 2.6 ? (y - 2.6) * 0.055 : 0); if (o.wide) x *= 1 + o.wide * 0.05 * ss(9, 0, Math.abs(y));
    if (o.nose) { const k = G(x, 1.45) * ss(3.2, -0.4, y) * ss(-2.7, -1.7, y); z += o.nose * 0.62 * k * (z > 5.4 ? 1 : 0.55); x += s * o.nose * 0.20 * k * ss(0.4, 1.4, a); y -= o.nose * 0.16 * G(x, 1.0) * G(y + 0.6, 0.8); } if (o.bump) z += o.bump * 0.30 * G(x, 0.55) * G(y - 1.5, 0.75);
    if (o.cheek) { z += o.cheek * 0.30 * G(a - 4.7, 1.3) * G(y - 0.5, 1.2); x -= s * o.cheek * 0.30 * G(y + 3.4, 1.4) * G(a - 5.4, 1.4); }
    V[i * 3] = x; V[i * 3 + 1] = y; V[i * 3 + 2] = z; }
  return V;
}

/* ---------------- a doll's head: round, with a big face ---------------- */
export function toyP(az, el, p, noNose) {
  const ce = C(el), x = ce * S(az), y = S(el), z = ce * C(az), t = Math.max(0, -y); let X = x * 0.314, Y = y * (y > 0 ? 0.314 : 0.334), Z = z * 0.306; X *= 1 - 0.20 * t ** 2.2; Z *= z > 0 ? 1 - 0.06 * t * t : 1 - 0.34 * t ** 1.4; Z += 0.020 * t;
  const q = Math.abs(wrapA(az)), d = (a0, e0, s) => Math.exp(-((q - a0) ** 2 + (el - e0) ** 2) / (2 * s * s)), o = 0.013 * d(0.70, -0.46, 0.26) - 0.020 * d(0.40, -0.03, 0.17) + 0.010 * d(0, -0.98, 0.20) - 0.007 * d(0, -0.74, 0.10) + 0.006 * d(0.32, 0.30, 0.14) - 0.008 * d(1.25, 0.05, 0.3); X += x * o; Y += y * o; Z += z * o;
  if (!noNose && q < 0.6 && el < 0.3 && el > -0.7) { const e = el, A = 0.011 * G(e + 0.04, 0.10) + 0.040 * Math.exp(-((e + 0.315) ** 2) / (2 * (e > -0.315 ? 0.115 : 0.052) ** 2)), W = mix(0.058, 0.106, ss(0, -0.27, e)); Z += A * Math.exp(-q * q / (2 * W * W)) + 0.012 * Math.exp(-((q - 0.115) ** 2 + (e + 0.335) ** 2) / (2 * 0.044 ** 2)); }
  p[0] = X; p[1] = CY + Y; p[2] = Z; return p;
}

/* ---------------- what a head is made of ---------------- */
// P the surface, RX and RZ its half width and depth, eye { x, y, z, r }, hat: how much a hat is squeezed
const zOf = H => { const q = [0, 0, 0]; return (x, y, nose = true) => { let el = Math.asin(cl((y - CY) / (y > CY ? 0.314 : 0.334), -0.99, 0.99)), az = Math.asin(cl(x / (H.RX * Math.max(0.3, C(el))), -0.98, 0.98)); for (let i = 0; i < 7; i++) { H.P(az, el, q, nose); az += (x - q[0]) / (H.RZ * 0.98); el += (y - q[1]) / 0.32; } H.P(az, el, q, nose); return q[2]; }; };
const HEADS = new Map();
// six faces to choose from, and what a thin or a fat body does to one
export const FACES = { oval: {}, round: { fat: 0.45, wide: 0.6, nose: -0.35, long: -0.6 }, square: { jaw: 1, wide: 0.3, cheek: 0.4 }, long: { long: 1.3, nose: 0.35, cheek: 0.6, wide: -0.7 }, sharp: { taper: 0.75, cheek: 0.8, nose: -0.2, lips: 1.2 }, big: { nose: 1.5, bump: 0.7, lips: 1.1, jaw: 0.3 } };
const BODY = { slim: { fat: -0.35, cheek: 0.5 }, tall: { long: 0.7, cheek: 0.6, fat: -0.2, nose: 0.3 }, big: { fat: 0.80 }, round: { fat: 1.30, long: -0.2 }, short: { fat: 0.25 }, strong: { jaw: 1.0, wide: 0.3 } };
export function headOf(L) {
  if (isBeast(L.head) && !L.shape3) return beastHead(L.head, zOf);
  const id = L.head !== 'real' ? 'toy' : L.shape3 ? 'me:' + L.shape3 : 'real' + (L.fs || 'oval') + L.build + (L.eyes === 'lash' ? 'f' : ''); let H = HEADS.get(id); if (H) return H;
  if (id === 'toy') H = { P: toyP, RX: 0.314, RZ: 0.306, eye: { x: 0.118, y: 0.43, z: 0.203, r: 0.10, iris: 0.66, up: 0.60, lo: -0.92 }, brow: { x0: 0.046, x1: 0.200, y: 0.532, h: 0.024, cx: 0.120, cy: 0.548 }, hat: [1, 1, 1], nu: 54, nv: 42, dense: 0.60 };
  else { const fem = L.eyes === 'lash', a = FACES[L.fs] || {}, b = BODY[L.build] || {}, c = fem ? { taper: 0.85, nose: -0.62, lips: 1.30, cheek: 0.12, long: -1.0, wide: 0.2 } : {}, o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b), ...Object.keys(c)])) o[k] = k === 'lips' ? (a[k] || 1) * (b[k] || 1) * (c[k] || 1) : (a[k] || 0) + (b[k] || 0) + (c[k] || 0); const mine = L.shape3 ? decodeShape(L.shape3) || faceShape({}) : null, q = realHead(mine || faceShape(o), { hole: mine ? 0 : 0.026, wide: fem ? 1.08 : 1, fat: Math.max(0, (b.fat || 0)) * (mine ? 0.5 : 1) });
    H = { real: true, photo: !!mine, P: q.P, UV: q.UV, RX: 0.224, RZ: 0.285, eye: fem ? { x: 0.0905, y: 0.4445, z: 0.1735, r: 0.0480, iris: 0.445, up: 0.385, lo: -0.355 } : { x: 0.0902, y: 0.4445, z: 0.1750, r: 0.0458, iris: 0.430, up: 0.315, lo: -0.350 }, brow: fem ? { x0: 0.036, x1: 0.158, y: 0.5070, h: 0.021, cx: 0.098, cy: 0.518, th: 0.0062 } : { x0: 0.034, x1: 0.160, y: 0.5045, h: 0.014, cx: 0.098, cy: 0.512, th: 0.0100 }, hat: [0.76, 0.96, 0.95], nu: 92, nv: 80, dense: 0.72 }; }
  H.id = H.key = id; H.z = zOf(H); if (HEADS.size > 40) HEADS.delete([...HEADS.keys()].find(k => k.startsWith('me:')) || 'x'); HEADS.set(id, H); return H;
}
// somebody's own face: how far every point is from the average one, a byte each (a thirtieth of a centimetre)
export const encodeShape = V => { let s = ''; for (let i = 0; i < V.length; i++) s += String.fromCharCode(cl(Math.round((V[i] - VERT[i]) * 30) + 128, 0, 255)); return btoa(s); };
export function decodeShape(b) { try { const s = atob(b); if (s.length !== VERT.length) return null; const V = new Float32Array(s.length); for (let i = 0; i < s.length; i++) V[i] = VERT[i] + (s.charCodeAt(i) - 128) / 30; return V; } catch (e) { return null; } }
