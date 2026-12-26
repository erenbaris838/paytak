// Side trips: at some flags a way leads off to the side, to an island that nobody has to visit. There is a star on it.
// Each kind asks for something different, and a level never has the same kind twice.
import R from './vendor/rapier.mjs';
import './stars.js';
import './gadgets.js';
const PLAN = { meadow: ['bounce', 'wall'], windmill: ['pend', 'tower'], castle: ['spin', 'crumble'], storm: ['roll', 'lift'], lighthouse: ['tower', 'beams'], park: ['bounce', 'spin'], chase: ['crumble', 'pend'], magnet: ['lift', 'roll'], ropes: ['beams', 'wall'], gauntlet: ['crumble', 'gears'], sky: ['fan', 'gears'], lava: ['tower', 'roll'], moon: ['fan', 'spin'], pirate: ['pend', 'beams'], snow: ['roll', 'bounce'], clock: ['gears', 'lift'] };
// each kind: how long it is, how much room it needs above and below, and what it is made of. u runs away from the level, v along it
const KIND = {
  bounce: { L: 19, up: 13, f: (B, S) => { [[2.6, 0, 11], [7.4, 2.2, 12], [12, 4.6, 12]].forEach(([u, y, p], i) => { S.isle(u, y - 0.4, 0, 3, 3); B.trampoline(S.x(u), S.y + y - 0.4, S.z, 1.15, p, ['orange', 'blue', 'red'][i]); }); S.isle(17, 7.2, 0, 4.4, 4.4); S.star(17, 7.2, 0); } },
  wall: { L: 18, up: 7, f: (B, S) => { S.isle(3.2, 0, 0, 4.6, 5); S.isle(9.4, 0.4, 0, 5, 6); B.planks(S.x(9.4), S.y + 0.4, S.z, Math.PI / 2, 5.6, 3.4, { need: 220, seed: 9 }); for (const v of [-2.9, 2.9]) B.block(S.x(9.4), S.y + 2.1, S.z + v, 0.5, 3.4, 0.5, { mat: 'darkwood' }); B.block(S.x(9.4), S.y + 4, S.z, 0.6, 0.4, 6.4, { mat: 'darkwood' }); S.isle(15.4, 0.8, 0, 4.4, 5); B.planks(S.x(14), S.y + 0.8, S.z, Math.PI / 2, 4.4, 1.2, { need: 200, seed: 4 }); S.star(16, 0.8, 0); } },
  pend: { L: 20, up: 9, f: (B, S) => { B.block(S.x(7.4), S.y - 0.25, S.z, 13, 0.5, 1.15, { mat: 'wood' }); for (const [u, p] of [[4, 0], [7.6, 1.6], [11, 3.1]]) B.pendulum(S.x(u), S.y + 5.4, S.z, { len: 4.2, amp: 0.95, period: 2.7, phase: p, r: 0.5, logLen: 1.5, mat: 'wood' }); S.isle(17, 0, 0, 5, 5); S.star(17, 0, 0); } },
  tower: { L: 14, up: 14, f: (B, S) => { S.isle(7, 0, 0, 9, 8); const h = [2.4, 4.9, 7.4]; [[4.8, -2], [8.6, -1.6], [7.4, 1.9]].forEach(([u, v], i) => B.block(S.x(u), S.y + h[i] / 2, S.z + v, 2.7, h[i], 2.7, { mat: 'stone' })); B.block(S.x(10.4), S.y + 5, S.z + 2, 2.4, 10, 2.4, { mat: 'stone' }); S.star(10.4, 10, 2); } },
  spin: { L: 20, up: 6, f: (B, S) => { S.isle(3, -0.2, 0, 4, 4); B.cyl(S.x(9.6), S.y - 0.4, S.z, 3.6, 0.8, { mat: 'stone' }); B.sweeper(S.x(9.6), S.y, S.z, 3.4, 1.7, {}); S.isle(17, 0.4, 0, 5, 5); S.star(17, 0.4, 0); } },
  crumble: { L: 21, up: 6, f: (B, S) => { [[2.4, 0, -0.6], [5.4, 0.4, 0.8], [8.4, 0.8, -0.6], [11.4, 1.2, 0.8], [14.2, 1.6, 0]].forEach(([u, y, v]) => B.crumble(S.x(u), S.y + y, S.z + v, 1.9, 1.9)); S.isle(18.6, 1.6, 0, 4.6, 5); S.star(18.6, 1.6, 0); S.back(18.6, 1.6); } },
  roll: { L: 20, up: 6, f: (B, S) => { S.isle(2.6, 0, 0, 3, 5); B.roller(S.x(9.4), S.y - 0.78, S.z, 0.8, 9.4, 1.3, true); S.isle(17.2, 0, 0, 5, 5); S.star(17.2, 0, 0); } },
  lift: { L: 18, up: 12, f: (B, S) => { B.mover(S.x(3), S.y - 0.1, S.z, 2.4, 0.4, 2.4, { path: [[0, 0, 0], [0, 4.4, 0]], speed: 2, wait: 0.9 }); B.mover(S.x(6.6), S.y + 4.3, S.z, 2.2, 0.4, 2.2, { path: [[0, 0, 0], [S.q * 5, 1.6, 0]], speed: 2.4, wait: 0.7 }); S.isle(15.4, 6.6, 0, 4.6, 5); S.star(15.4, 6.6, 0); } },
  beams: { L: 21, up: 6, f: (B, S) => { B.block(S.x(4.6), S.y - 0.2, S.z, 8, 0.4, 0.42, { mat: 'wood' }); S.isle(9.6, 0, 0, 2.6, 2.6); B.block(S.x(12.6), S.y + 0.2, S.z + 1.6, 4.6, 0.4, 0.42, { mat: 'wood', ry: 0 }); B.block(S.x(14.6), S.y + 0.6, S.z, 0.42, 0.4, 4, { mat: 'wood' }); S.isle(18.4, 1, -1, 4.6, 4.6); S.star(18.4, 1, -1); } },
  fan: { L: 13, up: 17, f: (B, S) => { S.isle(3.4, 0, 0, 5.4, 5); B.fan(S.x(3.8), S.y, S.z, 1.3, 15.8); S.isle(9.4, 7.4, 0, 4.4, 5); S.star(9.8, 7.4, 0); } },
  gears: { L: 20, up: 6, f: (B, S) => { [[4, 2.3, 0.7], [9, 2.3, -0.9], [13.8, 2, 1.1]].forEach(([u, r, s], i) => B.gearPlat(S.x(u), S.y + i * 0.3, S.z + (i % 2 ? 0.7 : -0.5), r, s)); S.isle(18.2, 0.9, 0, 4, 5); S.star(18.2, 0.9, 0); } }
};
const fixed = c => { const b = c.parent(); return !b || b.isFixed(); }, XS = R.QueryFilterFlags.EXCLUDE_SENSORS;
export function buildSides(B, id, only) {
  const plan = only || PLAN[id]; if (!plan || B.photo) return 0; B.pw.step(); B.qpReady = true; const lim = B.road ? B.road.cpStart : 1e9, C = B.checkpoints.filter(c => c && c.idx < lim).sort((a, b) => a.idx - b.idx), used = new Set(); let made = 0;
  plan.forEach((kind, n) => { const K = KIND[kind], order = C.map((c, i) => ({ c, s: Math.abs(i / Math.max(1, C.length - 1) - (0.25 + n * 0.45)) })).filter(o => !used.has(o.c.idx)).sort((a, b) => a.s - b.s);
    for (const { c } of order) for (const q of n % 2 ? [1, -1] : [-1, 1]) for (const dz of [0, 1.6, -1.6, 3]) { const z = c.z + dz, e = edge(B, c, q, z); if (e == null) continue; const L = K.L, up = K.up, hit = B.pw.intersectionWithShape({ x: e + q * (1.1 + L / 2), y: c.y + up / 2 - 2.6, z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Cuboid(L / 2, up / 2 + 1, 4.4), XS); if (hit) continue; const S = { q, y: c.y, z, x: u => e + q * u, isle: (u, y, v, w, d) => B.island(e + q * u, c.y + y, z + v, w, d, { h: 0.9, depth: 2.4 }), star: (u, y, v) => B.goldStar(e + q * u, c.y + y + 1.15, z + v), back: () => {} }; K.f(B, S); used.add(c.idx); made++; B.pw.step(); return; } });
  return made;
}
// where the ground beside a flag ends
function edge(B, c, q, z) { let last = null; for (let d = 0; d < 16; d += 0.35) { const x = c.x + q * d, h = B.pw.castRay(new R.Ray({ x, y: c.y + 2.2, z }, { x: 0, y: -1, z: 0 }), 3.4, true, XS, undefined, undefined, undefined, fixed), y = h ? c.y + 2.2 - h.timeOfImpact : null; if (y == null || y < c.y - 0.7) { return last != null && d > 1.5 ? c.x + q * (d - 0.35) : null; } if (y > c.y + 0.9) { if (d > 2.5 && y < c.y + 1.4) { last = d; continue; } return null; } last = d; } return null; }
export const SIDE_LEVELS = Object.keys(PLAN);
