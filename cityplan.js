// The plan of the town (13.0): where the streets run and how high the ground is. No drawing in here, so everybody can use it.
import { fbm, smoothPath } from './islandmap.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); };
/* ---------------- the plan ---------------- */
export const Y0 = 3, KERB = 0.16;       // the streets lie at this height, the pavements a little above
// [middle, half width, lanes a side, half of the green strip]
export const AX = [[-150, 7.5, 2, 0], [-82, 6, 1, 0], [-14, 11, 2, 2.2], [54, 6, 1, 0], [122, 6, 1, 0]], SZ = [[-130, 6, 1, 0], [-66, 6, 1, 0], [-2, 9, 2, 0], [62, 6, 1, 0], [126, 6, 1, 0]];
export const EDGE = { x0: -157.5, x1: 128, z0: -136, z1: 132 };
export const colOf = i => [AX[i][0] + AX[i][1], AX[i + 1][0] - AX[i + 1][1]], rowOf = j => [SZ[j][0] + SZ[j][1], SZ[j + 1][0] - SZ[j + 1][1]];
export const CMAP = { size: 760, n: 304, x0: -380, z0: -380 };
export const VILLA = { x: -34, z: -214, y: 13 }, HILLROAD = [[-14, -136], [-14, -150], [2, -164], [14, -180], [8, -196], [-10, -200], [-22, -200]];
// where the house on the hill has its own origin (VO), and what is dug out below it: [x0, x1, z0, z1, down to]
export const VO = { x: VILLA.x, y: VILLA.y, z: VILLA.z - 10 }, DIGS = [[VO.x - 37.6, VO.x - 7.9, VO.z - 11.6, VO.z + 9.6, VO.y - 2.7], [VO.x - 6.4, VO.x + 9.2, VO.z - 23.9, VO.z - 15.8, VO.y - 2.4]];
const inTown = (x, z) => x > EDGE.x0 - 15 && x < 178 && z > EDGE.z0 - 3 && z < 152;
function land(x, z) {
  // the shore: a long soft beach in the west, quays in the east, a hill in the north
  const wob = (fbm(x * 0.012 + 5, z * 0.012, 3) - 0.5) * 26, west = x + 172 + (Math.abs(z) > 150 ? (Math.abs(z) - 150) * 0.35 : 0), dz = Math.abs(z + 14) - 214 + wob * 0.6, de = x - 178; let h;
  const beach = Y0 - 0.12 - 3.6 * ss(0, -46, west) - 8 * ss(-46, -110, west);
  h = Math.min(beach, Y0 - 0.12 - 12 * ss(0, 60, de)); if (dz > -40) h = Math.min(h, Y0 - 0.12 - 3.4 * ss(-40, 6, dz) - 8 * ss(6, 70, dz));
  const hx = (x - VILLA.x) / 118, hz = (z + 226) / 62, r = Math.hypot(hx, hz); if (r < 1.25) { const k = ss(1.2, 0.30, r) * (1 + (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 0.35); h += (11.5) * k * ss(-137, -152, z); }
  return h;
}
let TER = null; export function cityTerrain() {
  if (TER) return TER; const { n, size, x0, z0 } = CMAP, N = n + 1, cell = size / n, Hh = new Float32Array(N * N), road = smoothPath(HILLROAD, false, 3); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) Hh[i * N + j] = land(x0 + i * cell, z0 + j * cell);
  // the villa stands on level ground and the road up to it is smooth
  const flat = (cx, cz, hw, hd, y, f) => { for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + i * cell, z = z0 + j * cell, d = Math.max(Math.abs(x - cx) - hw, Math.abs(z - cz) - hd); if (d < f) { const k = ss(f, 0, d); Hh[i * N + j] += (y - Hh[i * N + j]) * k; } } }; flat(VILLA.x - 4, VILLA.z - 6, 46, 30, VILLA.y - 0.1, 16);
  let L = 0; const len = [0]; for (let i = 1; i < road.length; i++) { L += Math.hypot(road[i].x - road[i - 1].x, road[i].z - road[i - 1].z); len.push(L); } road.forEach((p, i) => { p.y = Y0 + (VILLA.y - Y0) * ss(0.06, 0.92, len[i] / L); });
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + i * cell, z = z0 + j * cell; if (z > -128 || Math.abs(x) > 70) continue; let b = 1e9, y = 0; for (const p of road) { const d = Math.hypot(p.x - x, p.z - z); if (d < b) { b = d; y = p.y; } } if (b < 16) Hh[i * N + j] += (y - 0.12 - Hh[i * N + j]) * ss(16, 7, b); }
  for (const [a, b, c, d, y] of DIGS) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + i * cell, z = z0 + j * cell; if (x > a && x < b && z > c && z < d) Hh[i * N + j] = Math.min(Hh[i * N + j], y); }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + i * cell, z = z0 + j * cell; if (x > EDGE.x0 - 14 && x < 176 && z > EDGE.z0 - 1 && z < 150) Hh[i * N + j] = Math.min(Hh[i * N + j], Y0 - 0.35); }
  const raw = (x, z) => { const fx = (x - x0) / cell, fz = (z - z0) / cell, i = Math.max(0, Math.min(n - 1, Math.floor(fx))), j = Math.max(0, Math.min(n - 1, Math.floor(fz))), u = cl(fx - i), v = cl(fz - j), a = Hh[i * N + j], b = Hh[(i + 1) * N + j], c = Hh[i * N + j + 1], d = Hh[(i + 1) * N + j + 1]; return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); };
  const paved = (x, z) => x > EDGE.x0 && x < EDGE.x1 && z > EDGE.z0 && z < EDGE.z1, onStreet = (x, z) => AX.some(a => Math.abs(x - a[0]) < a[1] - (a[3] && Math.abs(x - a[0]) < a[3] ? 99 : 0)) || SZ.some(a => Math.abs(z - a[0]) < a[1]);
  const at = (x, z) => { if (paved(x, z)) return onStreet(x, z) ? Y0 : Y0 + KERB; if (x > EDGE.x0 - 14 && x <= EDGE.x0 && z > EDGE.z0 && z < EDGE.z1) return Y0 + KERB; if (x >= EDGE.x1 && x < 176 && z > EDGE.z0 && z < 132) return Y0 + KERB; if (z >= EDGE.z1 && z < 150 && x > EDGE.x0 - 14 && x < 176) return Y0 + KERB; return raw(x, z); };
  // the map of the town: water, sand, blocks, houses (put in by the builder), streets
  const lots = [], spots = [], paint = (g, S) => {
    const k = S / size, X = x => (x - x0) * k, Z = z => (z - z0) * k, im = g.createImageData(S, S); for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) { const x = x0 + (px + 0.5) / k, z = z0 + (py + 0.5) / k, h = raw(x, z), q = Math.min(1, Math.max(0, -h) / 7), i = (py * S + px) * 4, sandy = x < -168 || Math.abs(z + 5) > 150 && h < 4.5; const c = h < 0 ? [86 - 52 * q, 178 - 78 * q, 214 - 44 * q] : sandy ? [240, 224, 178] : h > 3.4 ? [150 + h * 2, 188 - h, 118] : [214, 209, 198]; im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255; } g.putImageData(im, 0, 0);
    const box = (a, b, c, d, f) => { g.fillStyle = f; g.fillRect(X(a), Z(c), (b - a) * k, (d - c) * k); }; box(EDGE.x0 - 14, 176, EDGE.z0, 150, '#ddd7ca'); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; g.lineWidth = 9 * k; g.beginPath(); road.forEach((p, i) => i ? g.lineTo(X(p.x), Z(p.z)) : g.moveTo(X(p.x), Z(p.z))); g.stroke();
    for (const a of AX) box(a[0] - a[1], a[0] + a[1], EDGE.z0, EDGE.z1, '#ffffff'); for (const a of SZ) box(EDGE.x0, EDGE.x1, a[0] - a[1], a[0] + a[1], '#ffffff'); box(-16.2, -11.8, EDGE.z0, EDGE.z1, '#a9cf8e'); for (const [x, z, w, d, c] of lots) { g.save(); g.shadowColor = 'rgba(60,50,40,.35)'; g.shadowBlur = 4; g.shadowOffsetX = g.shadowOffsetY = 2; box(x - w / 2, x + w / 2, z - d / 2, z + d / 2, c || '#b9b0a2'); g.restore(); }
  };
  return TER = { lots, spots, mapPaint: paint, n, size, x0, z0, cell, H: Hh, at, roads: [...AX.map(a => ({ w: a[1] * 2, pts: [{ x: a[0], z: EDGE.z0 }, { x: a[0], z: EDGE.z1 }] })), ...SZ.map(a => ({ w: a[1] * 2, pts: [{ x: EDGE.x0, z: a[0] }, { x: EDGE.x1, z: a[0] }] })), { w: 7, pts: road }], hill: road, deep: -9.5, sand: (x, z, h, n) => ss(-168, -174, x + (n - 0.5) * 3) * ss(176, 150, Math.abs(z)) };
}

