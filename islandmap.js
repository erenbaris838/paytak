// Map data + terrain generator for the open world (pure JS: no rendering, so it can be checked headless).
// Metres. Sea level y = 0. North is -z.
export const MAP = { size: 840, n: 336, x0: -420, z0: -420, sea: -9 };
export const ISLANDS = [
  { id: 'main', x: 0, z: 0, rx: 180, rz: 135, top: 3.0, hills: 6 },
  { id: 'beach', x: 285, z: 30, rx: 84, rz: 62, top: 1.6, hills: 1.2 },
  { id: 'stormI', x: 215, z: -262, rx: 34, rz: 30, top: 2.6, hills: 3 },
  { id: 'lightI', x: -138, z: 302, rx: 36, rz: 32, top: 2.4, hills: 2 },
  { id: 'i1', x: -300, z: -170, rx: 22, rz: 18, top: 2.2, hills: 2 }, { id: 'i2', x: 330, z: 252, rx: 18, rz: 15, top: 1.8, hills: 1 },
  { id: 'i3', x: -330, z: 150, rx: 20, rz: 17, top: 2.2, hills: 2 }, { id: 'i4', x: 75, z: 338, rx: 15, rz: 13, top: 1.6, hills: 1 },
  { id: 'i5', x: -70, z: -345, rx: 18, rz: 15, top: 2, hills: 1.5 }, { id: 'i6', x: 62, z: -300, rx: 15, rz: 13, top: 1.8, hills: 1 }
];
export const MOUNTAIN = { x: 112, z: -76, amp: 30, sig: 30 };
export const TOWN = { x: -15, z: 15, r: 58, h: 3.2 };
// roads: closed loops or open polylines through control points (smoothed later)
export const ROADS = [
  { id: 'ring', closed: true, w: 8, pts: [[-140, 12], [-126, -48], [-82, -84], [-12, -97], [52, -88], [86, -42], [130, -8], [140, 38], [108, 84], [42, 104], [-28, 106], [-94, 92], [-134, 58]] },
  { id: 'main', w: 8, pts: [[-138, 22], [-80, 20], [-15, 18], [60, 22], [139, 34], [160.5, 32.8]] },
  { id: 'north', w: 7, pts: [[-15, -96], [-16, -40], [-15, 18], [-12, 70], [-10, 104], [-10, 118]] },
  { id: 'beach', closed: true, w: 7, pts: [[226, 32], [262, -6], [312, -4], [344, 28], [318, 62], [262, 64]] }
];
export const BRIDGE = { x1: 160, x2: 212, x3: 226, z: 32.6, y: 4.2, w: 8.5 };
// balloon stations under each floating level: ground position, the way the level extends (yaw) and how high it floats
export const STATIONS = [
  { lv: 'meadow', x: -151.2, z: 13.1, yaw: -Math.PI / 2, h: 34 },
  { lv: 'windmill', x: -4, z: -112, yaw: Math.PI, h: 46 },
  { lv: 'castle', x: 334.1, z: 30.5, yaw: Math.PI / 2, h: 40 },
  { lv: 'storm', x: 210, z: -262, yaw: 2.5, h: 54 },
  { lv: 'lighthouse', x: -140, z: 300, yaw: -0.52, h: 42 },
  { lv: 'park', x: -62.8, z: 90.6, yaw: 0.25, h: 36 },
  { lv: 'chase', x: -95, z: -52, yaw: -2.4, h: 60 },
  { lv: 'magnet', x: 60, z: 66, yaw: 0.9, h: 50 },
  { lv: 'ropes', x: 239.9, z: 64, yaw: -2.6, h: 45 },
  // 8.0: small ground stations (no sky stairs) for the party levels
  { lv: 'gauntlet', x: -60, z: -28, yaw: 0.6, h: 0, compact: true },
  { lv: 'sky', x: 16, z: 76, yaw: 2.8, h: 0, compact: true },
  { lv: 'lava', x: 108, z: 48, yaw: -1.2, h: 0, compact: true },
  { lv: 'moon', x: -112, z: -8, yaw: 1.2, h: 0, compact: true },
  { lv: 'pirate', x: -36, z: -72, yaw: 0.4, h: 0, compact: true },
  // 11.0
  { lv: 'snow', x: -106, z: 47, yaw: 1.88, h: 0, compact: true },
  { lv: 'clock', x: 76, z: 4, yaw: -1.42, h: 0, compact: true }
];
export const SPAWN = { x: -15, z: 44, yaw: Math.PI };
// helipads (x, z, yaw): a helicopter waits on each one
export const HELIPADS = [[-84, 40, -1.2], [272, 16, 1.9], [16, -76, 1.57]];
// ferry loop (waypoints offshore) and its stops as path fractions (filled in by the world builder)
export const FERRY = [[-10, 170], [120, 162], [262, 120], [352, 136], [410, 30], [356, -140], [276, -222], [205, -188], [130, -182], [-10, -190], [-150, -142], [-232, -40], [-236, 120], [-180, 258], [-140, 222], [-84, 212]];
export const FERRY_STOPS = [0, 2, 6, 13];
// car race along the ring road, boat race around the beach island
export const RACES = [
  { id: 'carRace', kind: 'car', start: [-118, 74], gates: 'ring' },
  { id: 'boatRace', kind: 'boat', start: [214, 108], gates: [[262, 118], [345, 112], [392, 40], [388, -36], [330, -72], [258, -70], [206, -38], [196, 60]] },
  { id: 'heliRace', kind: 'heli', start: [-72, 30, 14], gates: [[-40, -20, 24], [10, -60, 30], [70, -55, 48], [125, -20, 35], [120, 45, 20], [50, 110, 16], [-10, 140, 12], [-75, 125, 20], [-115, 80, 18]] }
];
export const STARS = [
  [-15, 15, 'fountain'], [112, -76, 'peak'], [196, 32, 'bridge'], [-300, -170, 'islet'], [330, 252, 'islet'], [-330, 150, 'islet'], [75, 338, 'islet'], [-70, -345, 'islet'], [62, -300, 'islet'],
  [228, -270, 'rocks'], [-150, 312, 'lighthouse'], [-48, -6, 'roof'], [24, 46, 'roof'], [300, 30, 'tower'], [250, 46, 'ramp'], [60, 212, 'buoy'], [-205, -232, 'pillar'], [-200, 210, 'buoy'],
  [-104, -30, 'grove'], [62, -32, 'hill'], [128, -104, 'cliff'], [-110, 98, 'cove'], [12, 128, 'pier'], [348, 58, 'beach'], [262, -10, 'dune'], [-80, -70, 'grove'], [86, 70, 'field'], [-148, -72, 'beach'],
  [140, 60, 'lookout'], [-26, -150, 'reef']
];

/* ---------------- terrain ---------------- */
function hash(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); f *= 2.03; a *= 0.5; } return s / 0.9375; }
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function baseHeight(x, z) {
  let h = MAP.sea;
  for (const I of ISLANDS) {
    const dx = (x - I.x) / I.rx, dz = (z - I.z) / I.rz; let d = Math.hypot(dx, dz); if (d > 1.6) continue;
    d *= 1 + (fbm(x * 0.011 + I.x * 0.01, z * 0.011) - 0.5) * 0.24;
    let y;
    if (d < 0.75) y = I.top + (fbm(x * 0.009 + 3, z * 0.009 + 7) - 0.45) * I.hills * sstep(0.75, 0.45, d);
    else if (d < 1) y = I.top + (-0.35 - I.top) * sstep(0.75, 1, d);
    else y = -0.35 + (MAP.sea + 0.35) * sstep(1, 1.42, d);
    if (y > h) h = y;
  }
  const M = MOUNTAIN, md = Math.hypot(x - M.x, z - M.z); if (md < M.sig * 3.2) { const k = M.amp * Math.exp(-md * md / (2 * M.sig * M.sig)) * (0.8 + fbm(x * 0.05, z * 0.05) * 0.4); if (h > -2) h = Math.max(h, h + k * sstep(-2, 2, h)); else h += k * 0.5; }
  const td = Math.hypot(x - TOWN.x, z - TOWN.z); if (td < TOWN.r + 30) h += (TOWN.h - h) * sstep(TOWN.r + 30, TOWN.r, td);
  return h;
}
// Catmull-Rom resample of a control polyline into points every `step` metres
export function smoothPath(pts, closed, step = 2.5) {
  const P = pts.map(p => ({ x: p[0], z: p[1] })), n = P.length, out = [];
  const get = i => closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2), L = Math.hypot(p2.x - p1.x, p2.z - p1.z), m = Math.max(2, Math.ceil(L / step));
    for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t; const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) }); }
  }
  if (!closed) out.push({ x: P[n - 1].x, z: P[n - 1].z });
  return out;
}
export function buildTerrain() {
  const { n, size, x0, z0 } = MAP, N = n + 1, cell = size / n, H = new Float32Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) H[i * N + j] = baseHeight(x0 + i * cell, z0 + j * cell);
  const at = (x, z) => { const fx = (x - x0) / cell, fz = (z - z0) / cell, i = Math.max(0, Math.min(n - 1, Math.floor(fx))), j = Math.max(0, Math.min(n - 1, Math.floor(fz))), u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j)); const a = H[i * N + j], b = H[(i + 1) * N + j], c = H[i * N + j + 1], d = H[(i + 1) * N + j + 1]; return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); };
  // roads: smooth the height profile along each road, then flatten the ground under it
  const roads = ROADS.map(R => {
    const pts = smoothPath(R.pts, R.closed, 2.5); let ys = pts.map(p => Math.max(1.6, baseHeight(p.x, p.z)));
    for (let pass = 0; pass < 6; pass++) ys = ys.map((y, i) => { let s = 0, c = 0; for (let k = -4; k <= 4; k++) { const j = R.closed ? (i + k + ys.length) % ys.length : Math.max(0, Math.min(ys.length - 1, i + k)); s += ys[j]; c++; } return s / c; });
    if (R.id === 'main') { const L = pts.length; for (let i = 0; i < L; i++) { const p = pts[i]; if (p.x > 150) ys[i] += (BRIDGE.y - ys[i]) * sstep(150, 160, p.x); } }
    pts.forEach((p, i) => { p.y = ys[i]; }); return { id: R.id, w: R.w, closed: !!R.closed, pts };
  });
  // where roads meet, the later road eases to the height of the earlier one so the junction is level
  for (let r = 1; r < roads.length; r++) for (const p of roads[r].pts) for (let q = 0; q < r; q++) {
    const Q = roads[q].pts, L = Q.length; let bd = 1e9, by = 0;
    for (let s = 0; s < (roads[q].closed ? L : L - 1); s++) { const a = Q[s], b = Q[(s + 1) % L], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)), d = Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t); if (d < bd) { bd = d; by = a.y + (b.y - a.y) * t; } }
    if (bd < 16 && !(roads[r].id === 'main' && p.x > 150)) p.y += (by - p.y) * sstep(16, 6, bd);
  }
  // flatten the ground under every road: each grid point takes the height of the nearest road segment, blending out over a few metres
  const fall = 7, bestD = new Float32Array(N * N).fill(1e9), tgt = new Float32Array(N * N), hwk = new Float32Array(N * N);
  for (const R of roads) {
    const hw = R.w / 2 + 2.2, P = R.pts, L = P.length, segs = R.closed ? L : L - 1;
    for (let s = 0; s < segs; s++) {
      const a = P[s], b = P[(s + 1) % L], minx = Math.min(a.x, b.x) - hw - fall, maxx = Math.max(a.x, b.x) + hw + fall, minz = Math.min(a.z, b.z) - hw - fall, maxz = Math.max(a.z, b.z) + hw + fall;
      const i0 = Math.max(0, Math.floor((minx - x0) / cell)), i1 = Math.min(n, Math.ceil((maxx - x0) / cell)), j0 = Math.max(0, Math.floor((minz - z0) / cell)), j1 = Math.min(n, Math.ceil((maxz - z0) / cell));
      const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const x = x0 + i * cell, z = z0 + j * cell; const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)); const px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz);
        if (d > hw + fall) continue;
        if (R.id === 'main' && px > 168 && px < BRIDGE.x2 - 6) continue; // under the bridge stays sea
        const k = i * N + j; if (d - hw < bestD[k] - hwk[k]) { bestD[k] = d; hwk[k] = hw; tgt[k] = a.y + (b.y - a.y) * t - 0.05; }
      }
    }
  }
  for (let k = 0; k < N * N; k++) if (bestD[k] < 1e8) { const w = sstep(hwk[k] + fall, hwk[k], bestD[k]); H[k] += (tgt[k] - H[k]) * w; }
  // the road surface follows the flattened ground exactly, so grass never pokes through it and crossings line up
  for (const R of roads) for (const p of R.pts) if (!(R.id === 'main' && p.x > 166)) p.y = at(p.x, p.z) + 0.05;
  return { n, size, x0, z0, cell, H, at, roads };
}
