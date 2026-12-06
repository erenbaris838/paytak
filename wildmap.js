// Survival wilderness: one big untouched island far from any town. No houses, no roads -
// only forests, hills, a mountain range, lakes, beaches and what is left of people: ruins, shipwrecks and old vehicles.
// Pure JS (no rendering) so the host and every client build exactly the same island.
export const WMAP = { size: 1400, n: 400, x0: -700, z0: -700, sea: -14 };
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x2c1b3c6d; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export function wfbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1, t = 0; for (let i = 0; i < o; i++) { s += a * vn(x * f + i * 17.3, y * f - i * 9.1); t += a; f *= 2.03; a *= 0.5; } return s / t; }
function ridged(x, y, o = 5) { let s = 0, a = 0.5, f = 1, t = 0, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(vn(x * f + i * 7.7, y * f + i * 3.1) * 2 - 1); n *= n * w; w = Math.min(1, n * 1.6); s += a * n; t += a; f *= 2.1; a *= 0.5; } return s / t; }
export const LAKES = [{ x: -205, z: 95, r: 58, d: -4.5 }, { x: 175, z: -150, r: 44, d: -4 }, { x: 60, z: 255, r: 36, d: -3.6 }, { x: -60, z: -300, r: 30, d: -3.2 }];

// 0 at the coastline, > 0 inland, < 0 out at sea
export function landK(x, z) {
  const qx = x + (wfbm(x * 0.0021 + 31, z * 0.0021 - 7) - 0.5) * 320, qz = z + (wfbm(x * 0.0021 - 13, z * 0.0021 + 19) - 0.5) * 320;
  return 1 - Math.hypot(qx / 575, qz / 520) + (wfbm(x * 0.008 + 5, z * 0.008 + 3) - 0.5) * 0.12;
}
function baseHeight(x, z) {
  const land = landK(x, z);
  if (land < 0) return Math.max(WMAP.sea, -0.5 + land * 55 - (wfbm(x * 0.02, z * 0.02) - 0.5) * 2.5);
  const k = sstep(0, 0.06, land);
  const hills = (wfbm(x * 0.0055 + 2, z * 0.0055 + 9, 5) - 0.45) * 18 * sstep(0.04, 0.2, land);
  const r = ridged(x * 0.003 + 4.2, z * 0.003 - 2.7), big = 0.45 + wfbm(x * 0.0013 + 8, z * 0.0013 - 4, 3) * 0.9;
  const mount = Math.pow(r, 2.4) * 105 * sstep(0.2, 0.62, land) * big;
  let h = 0.7 + land * 21 * k + Math.max(-2.5, hills) * k + mount;
  for (const L of LAKES) { const d = Math.hypot(x - L.x, z - L.z) / L.r * (1 + (wfbm(x * 0.03 + L.x, z * 0.03) - 0.5) * 0.35); if (d < 1.6) h += (L.d - h) * sstep(1.6, 0.6, d); }
  return h;
}
function slopeAt(f, x, z, s = 4) { return Math.abs(f(x + s, z) - f(x - s, z)) + Math.abs(f(x, z + s) - f(x, z - s)); }
// walk from the island centre outwards until the ground goes under water
function coastAt(a, f) { const cx = Math.cos(a), cz = Math.sin(a); let prev = null; for (let d = 60; d < 760; d += 2) { const x = cx * d, z = cz * d, h = f(x, z); if (h < 0.15 && landK(x, z) < 0.03) return prev ? { x: prev.x, z: prev.z, sx: x, sz: z, a } : null; prev = { x, z }; } return null; }

export function buildWildTerrain() {
  const { n, size, x0, z0 } = WMAP, N = n + 1, cell = size / n, H = new Float32Array(N * N);
  // points of interest are chosen on the raw heights, then the ground is levelled under them
  const wrecks = [], ruins = [], cars = [], boats = [];
  const WK = ['galleon', 'trawler', 'galleon', 'barge', 'yacht', 'trawler'];
  [0.35, 1.45, 2.55, 3.4, 4.35, 5.4].forEach((a, i) => { const c = coastAt(a, baseHeight); if (!c) return; const dx = c.sx - c.x, dz = c.sz - c.z, l = Math.hypot(dx, dz) || 1; wrecks.push({ kind: WK[i], x: c.x + dx / l * 3, z: c.z + dz / l * 3, yaw: Math.atan2(dz, dx) + (i % 2 ? 1.2 : -1.0), tilt: 0.18 + (i % 3) * 0.06, sea: { x: dx / l, z: dz / l } }); });
  const w0 = wrecks[0], spawn = { x: w0.x - w0.sea.x * 22, z: w0.z - w0.sea.z * 22, yaw: Math.atan2(-w0.sea.x, -w0.sea.z) };
  // ruins: flat spots inland, spread out (greedy farthest-point pick)
  const cand = [];
  for (let x = -520; x <= 520; x += 16) for (let z = -480; z <= 480; z += 16) { const h = baseHeight(x, z), L = landK(x, z); if (L < 0.14 || h < 3 || h > 34) continue; if (slopeAt(baseHeight, x, z, 6) > 2.4) continue; if (LAKES.some(o => Math.hypot(x - o.x, z - o.z) < o.r * 1.7)) continue; cand.push({ x, z, h }); }
  const far = (p, list) => list.reduce((m, q) => Math.min(m, Math.hypot(p.x - q.x, p.z - q.z)), 1e9);
  let radio = null; { let best = -1; for (const c of cand) { if (Math.hypot(c.x - spawn.x, c.z - spawn.z) < 380 || c.h < 14) continue; const s = c.h - slopeAt(baseHeight, c.x, c.z, 6) * 2; if (s > best) { best = s; radio = { x: c.x, z: c.z }; } } if (!radio) radio = cand.reduce((a, b) => (b.h > a.h ? b : a), cand[0]); }
  const RK = ['temple', 'village', 'tower', 'fort', 'chapel', 'village', 'arch', 'tower', 'camp'];
  const taken = [spawn, radio];
  for (let i = 0; i < RK.length && cand.length; i++) { let best = null, bd = -1; for (const c of cand) { const d = far(c, taken); if (d > bd) { bd = d; best = c; } } if (!best || bd < 110) break; taken.push(best); ruins.push({ kind: RK[i], x: best.x, z: best.z, yaw: (hash(i, 3) - 0.5) * 3 }); }
  // a first little camp ruin close to the beach so the start is not empty
  { const a = spawn.yaw; for (let d = 40; d < 120; d += 6) { const x = spawn.x + Math.sin(a) * d, z = spawn.z + Math.cos(a) * d; if (baseHeight(x, z) > 2 && slopeAt(baseHeight, x, z, 6) < 2.2) { ruins.unshift({ kind: 'camp', x, z, yaw: a }); break; } } }
  // old vehicles: two jeeps that still run next to ruins, rusty wrecks everywhere else
  ruins.forEach((r, i) => { const a = r.yaw + 1.3 + i; const d = r.kind === 'camp' ? 9 : 15; cars.push({ x: r.x + Math.cos(a) * d, z: r.z + Math.sin(a) * d, yaw: a * 1.7, live: i === 0 || i === 3 || i === 6 }); });
  for (let i = 0; i < 10; i++) { const a = hash(i, 11) * 6.283, d = 120 + hash(i, 12) * 330, x = Math.cos(a) * d, z = Math.sin(a) * d; if (baseHeight(x, z) < 2 || slopeAt(baseHeight, x, z, 4) > 2.5) continue; cars.push({ x, z, yaw: hash(i, 13) * 6.28, live: false, deep: true }); }
  wrecks.forEach((wk, i) => { if (i % 2) return; const s = wk.sea; boats.push({ x: wk.x + s.z * 14 + s.x * 6, z: wk.z - s.x * 14 + s.z * 6, yaw: Math.atan2(s.x, s.z) }); });
  const flats = [...ruins.map(r => ({ x: r.x, z: r.z, r: r.kind === 'village' || r.kind === 'fort' ? 20 : 14 })), { x: radio.x, z: radio.z, r: 13 }, { x: spawn.x, z: spawn.z, r: 6 }];
  for (const f of flats) f.y = baseHeight(f.x, f.z);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = x0 + i * cell, z = z0 + j * cell; let h = baseHeight(x, z);
    for (const f of flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + 14) h += (f.y - h) * sstep(f.r + 14, f.r, d); }
    H[i * N + j] = h;
  }
  const at = (x, z) => { const fx = (x - x0) / cell, fz = (z - z0) / cell, i = Math.max(0, Math.min(n - 1, Math.floor(fx))), j = Math.max(0, Math.min(n - 1, Math.floor(fz))), u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j)); const a = H[i * N + j], b = H[(i + 1) * N + j], c = H[i * N + j + 1], d = H[(i + 1) * N + j + 1]; return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); };
  for (const r of ruins) r.y = at(r.x, r.z); radio.y = at(radio.x, radio.z); spawn.y = at(spawn.x, spawn.z);
  for (const c of cars) c.y = at(c.x, c.z);
  return { n, size, x0, z0, cell, H, at, roads: [], deep: -10.5, wild: true, poi: { wrecks, ruins, radio, spawn, cars, boats, lakes: LAKES } };
}
