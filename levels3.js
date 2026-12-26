// The photo levels (13.0): places you can only cross by putting pictures into the world. Every one of them is built from
// blocks that can be photographed, cut, turned and copied (photo.js), so there is nearly always more than one way through.
import { LEVELS } from './levels.js';
import { PhotoWorld } from './photo.js';
const PI = Math.PI;
const base = { free: true, puzzle: true, photo: true, noRoad: true, chain: true, wx: ['clear'] };
export const PHOTO_LEVELS = [
  Object.assign({ id: 'frame', theme: 'morning', music: 3, build: frame }, base),
  Object.assign({ id: 'sideways', theme: 'sunset', music: 5, build: sideways }, base),
  Object.assign({ id: 'copies', theme: 'noon', music: 2, build: copies }, base),
  Object.assign({ id: 'scissors', theme: 'winter', music: 1, build: scissors }, base),
  Object.assign({ id: 'nested', theme: 'dusk', music: 5, build: nested }, base),
  Object.assign({ id: 'selfie', theme: 'jungle', music: 3, build: selfie }, base),
  Object.assign({ id: 'gallery', theme: 'island', music: 2, build: gallery }, base)
];
LEVELS.push(...PHOTO_LEVELS);

/* ---------------- building sets ---------------- */
// a style: walls, trim, floors, roofs, wood, under-rock
const GARDEN = { wall: 'plaster:#f6e8d2', trim: 'marble:#fbf7ee:0.6', floor: 'tiles:#efe4d2', roof: 'roof:#ea8a72', wood: 'wood:#ecc79c', rock: 'stone:#b9ab98', dark: 'plain:#51607a:0.35' };
// ground that no picture can change: flags and doors stand on it
export const HARD = 'plaster:#8b90c4:0.55', GOLD = 'plain:#ffcf5a:0.3:0.6';
// a floating terrace: something green or tiled on top, a stone rim, and rock that gets thinner below
export function isle(P, x, y, z, w, d, s, o = {}) {
  const h = o.h || 1.5, k = o.under ?? Math.min(6, 1.5 + Math.min(w, d) * 0.45), a = w / 2, b = d / 2, t = o.taper || 0.42;
  P.slab(x, y, z, w, d, h * 0.45, o.mat || s.wall, { top: o.top || 'grass', flags: o.flags });
  P.slab(x, y - h * 0.45, z, w - 0.5, d - 0.5, h * 0.55, s.trim, { flags: o.flags });
  if (k > 0) { const T = y - h, B = T - k, p = a - 0.6, q = b - 0.6, u = p * t, v = q * t; P.hull([[x - u, B, z - v], [x + u, B, z - v], [x + p, T, z - q], [x - p, T, z - q], [x - u, B, z + v], [x + u, B, z + v], [x + p, T, z + q], [x - p, T, z + q]], [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]], s.rock, { flags: o.flags }); }
}
// where a flag stands (or the way out): indigo marble with a gold line, and nothing in a picture can touch it
function pad(B, P, x, y, z, i, o = {}) { const w = o.w || 4.4, d = o.d || 4.4, f = { hard: 1, nocap: 1 }; P.slab(x, y + 0.06, z, w, d, 0.9, HARD, { flags: f }); P.slab(x, y + 0.02, z, w + 0.24, d + 0.24, 0.2, GOLD, { flags: f }); if (i !== undefined) B.checkpoint(x, y + 0.06, z, i, Object.assign({ w: w + 1, d: d + 1, flag: [x + w / 2 - 0.4, z + d / 2 - 0.4] }, o)); }
// ground that stays whatever you do, for things that must not fall
function stage(P, x, y, z, w, d) { const f = { hard: 1, nocap: 1 }; P.slab(x, y + 0.05, z, w, d, 0.7, HARD, { flags: f }); P.slab(x, y + 0.01, z, w + 0.2, d + 0.2, 0.16, GOLD, { flags: f }); }
function fixedWall(P, x, y, z, w, h, d) { const f = { hard: 1, nocap: 1 }; P.box(x, y + h / 2, z, w, h, d, HARD, { flags: f }); P.box(x, y + h + 0.06, z, w + 0.16, 0.14, d + 0.16, GOLD, { flags: f }); }
// bars that the lens looks through as if they were not there
function cage(P, x, y, z, w, d, h, door) {   // door: [centre z, width] of an opening in the +x side
  const f = { hard: 1, nocap: 1 }, n = Math.round(w / 0.42), m = Math.round(d / 0.42), t = 0.09, a = z - d / 2, b = z + d / 2, open = v => door && Math.abs(v - door[0]) < door[1] / 2;
  for (let i = 0; i <= n; i++) for (const q of [-1, 1]) P.box(x - w / 2 + w * i / n, y + h / 2, z + q * d / 2, t, h, t, HARD, { flags: f }); for (let i = 1; i < m; i++) for (const q of [-1, 1]) { const v = a + d * i / m; if (q < 0 || !open(v)) P.box(x + q * w / 2, y + h / 2, v, t, h, t, HARD, { flags: f }); } if (door) for (const q of [-1, 1]) P.box(x + w / 2, y + h / 2, door[0] + q * (door[1] / 2 + 0.05), 0.16, h, 0.16, GOLD, { flags: f });
  for (const k of [0.05, h / 2, h]) for (const q of [-1, 1]) { P.box(x, y + k, z + q * d / 2, w + 0.14, 0.12, 0.14, GOLD, { flags: f }); if (q > 0 && door && k < h) { const u = door[0] - door[1] / 2, v = door[0] + door[1] / 2; P.box(x + w / 2, y + k, (a + u) / 2, 0.14, 0.12, u - a, GOLD, { flags: f }); P.box(x + w / 2, y + k, (b + v) / 2, 0.14, 0.12, b - v, GOLD, { flags: f }); } else P.box(x + q * w / 2, y + k, z, 0.14, 0.12, d + 0.14, GOLD, { flags: f }); }
  for (let i = 1; i < n; i++) P.box(x - w / 2 + w * i / n, y + h, z, t, t, d, HARD, { flags: f }); }
function dome(P, x, y, z, r, m) { let h = y; for (const [a, b, k] of [[1, 0.94, 0.34], [0.94, 0.76, 0.3], [0.76, 0.46, 0.22], [0.46, 0.06, 0.12]]) { P.cyl(x, h + r * k / 2, z, r * a, r * k, m, { r2: r * b, seg: 14 }); h += r * k; } P.cyl(x, h + 0.2, z, 0.06, 0.5, GOLD, { seg: 6 }); }
function chapel(P, x, y, z, w, h, yaw, s) { P.at(x, y, z, yaw, () => { P.box(0, h / 2, 0, w, h, w, s.wall); P.box(0, h + 0.1, 0, w + 0.4, 0.24, w + 0.4, s.trim); P.cyl(0, h + 0.5, 0, w * 0.44, 0.7, s.wall, { seg: 14 }); dome(P, 0, h + 0.8, 0, w * 0.47, s.roof); P.box(0, 1, w / 2, 1.1, 2, 0.12, s.wood); for (const q of [1, 2, 3]) P.at(0, 0, 0, q * PI / 2, () => window_(P, 0, h * 0.55, w / 2, s)); }); }
export function column(P, x, y, z, h, s, r = 0.32) { P.box(x, y + 0.13, z, r * 3, 0.26, r * 3, s.trim); P.cyl(x, y + h / 2, z, r * 1.08, h - 0.5, s.trim, { r2: r * 0.88, seg: 12 }); P.box(x, y + h - 0.13, z, r * 3, 0.26, r * 3, s.trim); }
// a little house: walls, a gable roof, a door and windows that are only skin deep
export function house(P, x, y, z, w, d, h, yaw, s, o = {}) { P.at(x, y, z, yaw, () => { P.box(0, h / 2, 0, w, h, d, o.wall || s.wall); P.box(0, 0.12, 0, w + 0.24, 0.24, d + 0.24, s.trim); const e = 0.4, a = w / 2 + e, b = d / 2 + e, r = h + w * 0.42; P.hull([[-a, h - 0.12, -b], [a, h - 0.12, -b], [0, r, -b], [-a, h - 0.12, b], [a, h - 0.12, b], [0, r, b]], [[3, 4, 5], [1, 0, 2], [4, 1, 2, 5], [0, 3, 5, 2], [0, 1, 4, 3]], o.roof || s.roof);
  P.box(0, 1, d / 2, 1.1, 2, 0.12, s.wood); P.box(0, 2.08, d / 2 + 0.03, 1.4, 0.16, 0.2, s.trim); for (const q of [-1, 1]) if (w > 3.4) window_(P, q * w * 0.32, h * 0.55, d / 2, s); for (const q of [-1, 1]) for (let i = 0; i < Math.floor(d / 2.6); i++) P.at(q * w / 2, 0, -d / 2 + 1.5 + i * 2.4, q * PI / 2, () => window_(P, 0, h * 0.55, 0, s)); }); }
export function window_(P, x, y, z, s) { P.box(x, y, z, 0.8, 1, 0.1, s.dark); P.box(x, y - 0.56, z + 0.06, 1.05, 0.12, 0.26, s.trim); P.box(x, y + 0.55, z + 0.03, 0.96, 0.1, 0.16, s.trim); P.box(x, y, z + 0.04, 0.06, 1, 0.08, s.trim); }
export function pot(P, x, y, z, s, k = 1, seed = 3) { P.cyl(x, y + 0.24 * k, z, 0.24 * k, 0.48 * k, 'plain:#c9724e:0.8', { r2: 0.34 * k, seg: 10 }); P.tree(x, y + 0.42 * k, z, 0.42 * k, 'bush', seed); }
export function bench(P, x, y, z, yaw, s) { P.at(x, y, z, yaw, () => { for (const q of [-0.7, 0.7]) P.box(q, 0.22, 0, 0.18, 0.44, 0.44, s.trim); P.box(0, 0.48, 0, 1.9, 0.1, 0.52, s.wood); }); }
// a wooden bridge with rails (z ahead)
function bridge(P, x, y, z0, z1, w, s, o = {}) { const m = (z0 + z1) / 2, L = z1 - z0, n = Math.max(2, Math.round(L / 2.6)); P.box(x, y - 0.12, m, w, 0.24, L, s.wood); P.box(x, y - 0.4, m, w * 0.5, 0.36, L - 0.4, s.wood); if (o.rail !== false) for (const q of [-1, 1]) { for (let i = 0; i <= n; i++) P.box(x + q * (w / 2 - 0.1), y + 0.48, z0 + 0.12 + (L - 0.24) * i / n, 0.16, 0.96, 0.16, s.trim); P.box(x + q * (w / 2 - 0.1), y + 1.0, m, 0.2, 0.12, L, s.trim); } }
function tower(P, x, y, z, w, h, s, o = {}) { P.box(x, y + h / 2, z, w, h, w, o.wall || s.wall); for (let k = 0; k * 3.2 < h - 1; k++) { P.box(x, y + 0.14 + k * 3.2, z, w + 0.3, 0.28, w + 0.3, s.trim); if (k * 3.2 + 2.4 < h) for (let q = 0; q < 4; q++) P.at(x, y + k * 3.2, z, q * PI / 2, () => window_(P, 0, 1.7, w / 2, s)); } P.box(x, y + h + 0.1, z, w + 0.5, 0.3, w + 0.5, s.trim); if (o.roof !== false) { const a = w / 2 + 0.35, t = y + h + 0.25; P.hull([[x - a, t, z - a], [x + a, t, z - a], [x + a, t, z + a], [x - a, t, z + a], [x, t + w * 0.75, z]], [[3, 2, 4], [2, 1, 4], [1, 0, 4], [0, 3, 4], [0, 1, 2, 3]], s.roof); } }

/* ---------------- 1. First Frame: a bridge, a staircase and a tower that lies down ---------------- */
function frame(B) {
  B.killY = -24; const P = new PhotoWorld(B), S = GARDEN;
  // the garden you start in
  isle(P, 0, 0, 0, 14, 13, S); pad(B, P, 0, 0, -3.4, 0, { hidden: true }); P.slab(0, 0.04, 2.7, 2.6, 7.4, 0.3, S.floor);
  house(P, -4.4, 0, -3.6, 3.6, 4, 3, PI / 2, S); P.tree(4.9, 0, -4, 1.25, null, 3); P.tree(-5.2, 0, 3.6, 1.05, null, 8); P.tree(5.4, 0, 1.2, 0.8, 'bush', 5); pot(P, 1.8, 0, 5.6, S, 1.1, 2); pot(P, -1.8, 0, 5.6, S, 1.1, 6); bench(P, 4.6, 0, 3.8, -PI / 2, S);
  B.sign(3.3, 0, -0.6, PI - 0.7, 'phFrame', { w: 3, h: 1.7 });
  P.picture(1.9, 0, 0.8, -2.5, b => { bridge(b, 0, 0, 2.3, 19.4, 2.4, S); });
  // the lower court: the way on is up on the terrace, and so is the picture - almost
  isle(P, 0, 0, 27, 15, 12, S); P.slab(0, 0.04, 26.8, 2.6, 11.4, 0.3, S.floor); pad(B, P, 0, 0, 23.6, 1);
  P.box(0, 2.8, 33.8, 15, 5.6, 1.6, S.wall); P.box(0, 5.5, 33.8, 15.3, 0.3, 1.9, S.trim); for (const x of [-6, -2, 2, 6]) column(P, x, 0, 32.75, 5.4, S, 0.3); for (const x of [-4, 0, 4]) { P.arch(x, 0, 33.05, 3.4, 4.6, 0.24, 2.2, 3.6, S.trim); }
  P.box(5.4, 1.65, 27.4, 2.6, 3.3, 2.6, S.wall); P.box(5.4, 3.4, 27.4, 3, 0.24, 3, S.trim); P.crate(2.2, 0, 29.4, 1.15); P.tree(-5.6, 0, 24, 1.15, null, 12); P.tree(-5.4, 0, 29.6, 0.9, 'bush', 3);
  P.picture(5.4, 3.52, 27.4, -PI / 2, b => { b.stairs(0, 2.6, 12, 2.6, 0, 0.3, 0.42, 'tiles:#ffffff'); for (const q of [-1, 1]) b.box(q * 1.45, 0.45, 2.9, 0.4, 0.9, 0.4, 'plain'); b.cyl(-2.6, 1.4, 7, 0.3, 2.8, 'plain'); b.cyl(-2.6, 2.95, 7, 0.55, 0.3, 'plain'); }, { style: 1 });
  // the upper terrace looks out on a gap between two towers' roofs
  isle(P, 0, 5.6, 40.6, 15, 12, S, { h: 5.6, under: 5 }); pad(B, P, 0, 5.6, 37.2, 2); P.slab(0, 5.64, 42.6, 2.6, 6.6, 0.3, S.floor); house(P, -5, 5.6, 38.4, 3.4, 3.8, 2.8, PI / 2, S, { wall: 'plaster:#f3cfa8' }); P.tree(5.6, 5.6, 37.4, 1.1, null, 21); pot(P, 1.8, 5.6, 45.9, S, 1.1, 9); pot(P, -1.8, 5.6, 45.9, S, 1.1, 4);
  P.picture(3.6, 5.6, 42.6, -2.2, b => { tower(b, 0, -9, 14, 2.6, 19, Object.assign({}, S, { wall: 'plaster:#ffb27a', roof: 'roof:#e8604c', dark: 'plain:#3a5fa8' }), { roof: false }); }, { style: 3, far: 17 });
  P.slab(9.2, 6.0, 46, 3, 9, 0.5, S.wood); for (const z of [43.4, 48.6]) column(P, 9.2, -1, z, 6.5, S, 0.4);
  isle(P, 12.4, 7.8, 60, 12.6, 7, S, { h: 1.6 }); P.ramp(9.2, 50.4, 56.6, 3, 6.0, 7.8, S.wood); P.tree(15.6, 7.8, 61.8, 1, null, 31);
  isle(P, -12.4, 7.8, 60, 12.6, 9, S, { h: 1.6 }); pad(B, P, -11.4, 7.8, 60, 3); house(P, -16, 7.8, 62, 3.4, 3.6, 2.8, PI, S); P.tree(-9, 7.8, 63.2, 0.95, null, 14);
  B.exit(-15.4, 7.86, 58, { yaw: PI / 2 });
  B.decoIsland(-34, -6, 20, 9, 8); B.decoIsland(36, 3, 34, 8, 9); B.decoIsland(30, -9, 4, 10, 9); B.scenery(0, 30, 74, 9, -10);
}

/* ---------------- 2. Sideways World: everything is the wrong way round until you turn the picture ---------------- */
const TERRA = { wall: 'plaster:#f7d6ae', trim: 'plaster:#fff4e4', floor: 'tiles:#f4d2a8', roof: 'roof:#f0a488', wood: 'wood:#e0b48a', rock: 'stone:#cfa386', dark: 'plain:#40606e:0.35' };
function sideways(B) {
  B.killY = -26; const P = new PhotoWorld(B), S = TERRA, E = 1.15;
  // a wall with no door, and a picture of a door that lies on its side
  isle(P, 0, 0, 9, 14, 32, S, { under: 7 }); pad(B, P, 0, 0, -3.6, 0, { hidden: true }); P.slab(0, 0.04, 3.7, 2.6, 9.8, 0.3, S.floor);
  P.box(0, 4, 10, 18, 10, 2, S.wall); P.box(0, 9.1, 10, 18.6, 0.4, 2.6, S.trim); for (const x of [-6.6, -2.2, 2.2, 6.6]) column(P, x, 0, 8.7, 8.8, S, 0.36); for (const x of [-4.4, 4.4]) { window_(P, x, 5.4, 8.96, Object.assign({}, S)); }
  P.tree(-5.4, 0, -4.4, 1.2, null, 4); P.tree(5.2, 0, -4.8, 0.9, 'bush', 7); P.tree(5.3, 0, 5.4, 1.0, null, 16); house(P, 4.6, 0, 0.4, 3.6, 4, 2.9, -PI / 2, S); pot(P, -2, 0, 7.4, S, 1.1, 5);
  B.sign(-3.4, 0, -1.4, PI + 0.6, 'phTurnIt', { w: 3, h: 1.7 });
  P.picture(-2.6, 0, 2.6, 2.5, b => { const m = 'plaster:#9fc4ff'; b.box(0, E - 0.62 - 2, 5.6, 9, 4, 4, m); b.box(0, E + 0.62 + 2, 5.6, 9, 4, 4, m); for (const q of [-1, 1]) b.box(q * 3.05, E, 5.6, 2.9, 1.24, 4, m); for (const q of [-1, 1]) { b.box(0, E + q * 0.7, 3.55, 3.5, 0.16, 0.14, 'plain'); b.box(q * 1.68, E, 3.55, 0.16, 1.5, 0.14, 'plain'); } }, { style: 2 });
  // the court: a chimney full of crates, and a terrace that is too high
  pad(B, P, 0, 0, 14.2, 1); P.tree(-5.4, 0, 13.4, 0.9, 'bush', 2); P.tree(5.4, 0, 14, 1.05, null, 9); stage(P, 0, 0, 22.4, 8.4, 6.2); pot(P, -6.2, 0, 23.6, S, 1.2, 8); pot(P, 6.2, 0, 23.6, S, 1.2, 1);
  P.picture(-3.4, 0, 17.4, 2.2, b => { const m = 'brick:#f0a888', h = 5.2, y1 = 0.9, c = y1 - h / 2; for (const q of [-1, 1]) { b.box(q * 0.86, c, 10.9, 0.2, h, 1.92, m); b.box(0, c, 10.9 + q * 0.86, 1.52, h, 0.2, m); } b.box(0, y1 - h + 0.1, 10.9, 1.7, 0.2, 1.7, m); for (let i = 0; i < 3; i++) b.crate(0, y1 - h + 0.24 + i * 1.37, 10.9, 1.34, { dens: 14 }); b.box(0, -4.6, 9.8, 8, 0.6, 4, 'grass'); b.tree(2.6, -4.3, 10.4, 0.9, null, 5); }, { far: 11.95 });
  isle(P, 0, 6.3, 32.6, 15, 14, S, { h: 6.4, under: 5 }); P.box(0, 6.0, 25.7, 15.3, 0.3, 0.5, S.trim); for (const x of [-5.6, -2.8, 0, 2.8, 5.6]) P.box(x, 3, 25.5, 0.5, 6, 0.5, S.trim);
  // stairs that hang from the ceiling
  pad(B, P, 0, 6.3, 28.6, 2); house(P, 5, 6.3, 30.6, 3.4, 4, 2.8, -PI / 2, S, { roof: 'roof:#e79a7c' }); P.tree(-5.6, 6.3, 28.6, 1.2, null, 22); P.slab(0, 6.34, 35, 2.6, 8, 0.3, S.floor);
  P.picture(-3.2, 6.3, 32.4, 2.2, b => { for (let i = 0; i < 16; i++) { const h = (i + 1) * 0.34; b.box(0, 2 * E - h / 2, 2.6 + (i + 0.5) * 0.5, 2.6, h, 0.5, 'tiles:#ffffff'); } b.box(0, 2 * E + 0.15, 6.7, 3.4, 0.3, 8.6, 'plain'); for (const q of [-1, 1]) for (const z of [4.4, 9.4]) b.box(q * 1.5, 2 * E + 1.4, z, 0.24, 2.4, 0.24, 'plain'); }, { style: 1 });
  isle(P, 0, 13.7, 46.6, 15, 14, S, { h: 7.5, under: 6 }); P.box(0, 13.6, 39.7, 15.3, 0.3, 0.6, S.trim); for (const x of [-4.6, 0, 4.6]) P.arch(x, 6.3, 39.5, 4.4, 6.6, 0.24, 3, 5.2, S.trim);
  // two equal pictures, two gaps, and only one turn is right for each
  pad(B, P, 0, 13.7, 42.4, 3); P.tree(5.6, 13.7, 42, 1.1, null, 27); P.tree(-5.8, 13.7, 50, 0.9, 'bush', 6); P.slab(0, 13.74, 49.2, 2.6, 8.6, 0.3, S.floor);
  const twr = b => tower(b, 1.7, -9, 14, 2.6, 19, Object.assign({}, S, { wall: 'plaster:#ff9f8a', dark: 'plain:#2f6a78' }), { roof: false });
  P.picture(3.4, 13.7, 47, -2.3, twr, { style: 3, far: 15.6 }); P.picture(-3.4, 13.7, 47, 2.3, twr, { style: 3, far: 15.6 });
  isle(P, 11.6, 14.2, 67, 11, 7, S, { h: 1.6 }); P.slab(8.6, 14.2, 54.6, 3, 5, 0.5, S.wood); P.slab(8.6, 14.2, 61, 3, 7, 0.5, S.wood); column(P, 8.6, 6, 57.4, 7.7, S, 0.4);
  isle(P, -11.6, 14.2, 67, 11, 8, S, { h: 1.6 }); pad(B, P, -9.2, 14.2, 67, 4, { w: 4, d: 4 }); P.ramp(-14.6, 70.6, 78.4, 3, 14.2, 18.5, S.wood); column(P, -14.6, 6, 74.4, 9.6, S, 0.4);
  isle(P, -12.2, 18.5, 82, 12, 8, S, { h: 1.6 }); P.tree(-10, 18.5, 84.6, 1, null, 33); isle(P, 12, 18.5, 81.6, 12, 9, S, { h: 1.6 }); pad(B, P, 9.4, 18.5, 81.6, 5, { w: 4, d: 4 }); house(P, 15.4, 18.5, 83.8, 3.6, 3.8, 2.8, PI, S); P.tree(11, 18.5, 84.6, 0.9, null, 11);
  B.exit(14.8, 18.56, 79.6, { yaw: -PI / 2 });
  B.decoIsland(-36, -8, 26, 10, 9); B.decoIsland(34, 2, 40, 9, 9); B.decoIsland(-30, 8, 74, 8, 8); B.scenery(0, 44, 88, 9, -10);
}

/* ---------------- 3. Copies of Light: a camera, never enough film, and one light for many lamps ---------------- */
const COAST = { wall: 'plaster:#e9ebe8', trim: 'plain:#cddbe6:0.7', floor: 'tiles:#d3dce4', roof: 'plain:#4f8fdc:0.38', wood: 'wood:#a9c4dd', rock: 'stone:#cfc3b0', dark: 'plain:#2f6fb8:0.3' };
function copies(B) {
  B.killY = -24; const P = new PhotoWorld(B), S = COAST, X = -39.5;
  isle(P, 0, 0, 0, 14, 12, S); pad(B, P, 0, 0, -3, 0, { hidden: true }); chapel(P, -4.6, 0, -2.8, 3.4, 3, PI / 2, S); P.tree(5, 0, -3.6, 1.1, null, 6); P.tree(5.2, 0, 2.4, 0.9, 'bush', 3); pot(P, -1.9, 0, 5.2, S, 1, 4); pot(P, 1.9, 0, 5.2, S, 1, 2); P.slab(0, 0.04, 2.6, 2.6, 6.8, 0.3, S.floor); B.sign(3.4, 0, -0.4, PI - 0.7, 'phCopy', { w: 3, h: 1.7 });
  // the bridge that is there ... and the one that is missing
  P.slab(0, 0.0, 12, 2.8, 12.2, 0.5, S.wall, { top: S.floor }); for (const q of [-1, 1]) P.box(q * 1.3, 0.3, 12, 0.24, 0.6, 12.1, S.wall); for (let i = 0; i < 3; i++) P.at(0, -3.6, 8 + i * 4, PI / 2, () => P.arch(0, 0, 0, 4, 3.4, 2.4, 2.9, 2.7, S.wall));
  isle(P, 0, 0, 24, 14, 12, S); pad(B, P, 0, 0, 21.6, 1); P.tree(5.2, 0, 27.6, 1.15, null, 13); chapel(P, 4.8, 0, 22, 3, 2.6, -PI / 2, S); P.tree(-1, 0, 28.6, 0.9, 'bush', 5);
  P.camera(2.4, 0, 25.6, 2.6, 1, { far: 27.4 });
  isle(P, -25, 0, 24, 12, 12, S); P.tree(-22, 0, 28, 1, null, 17); P.tree(-28, 0, 20, 0.9, null, 8);
  // a light behind bars
  isle(P, X, 0, 24, 14, 14, S); pad(B, P, -35, 0, 23, 2); fixedWall(P, X - 4.4, 0, 31, 5.4, 4.2, 0.7); fixedWall(P, X + 4.4, 0, 31, 5.4, 4.2, 0.7); fixedWall(P, X, 3.6, 31, 3.6, 0.6, 0.7); B.gate(X, 0, 31, 3.4, 3.6, 0.4, { sig: 'lb', mat: 'wood', nograb: true });
  cage(P, -44, 0, 20.4, 2.8, 2.8, 2.8); P.box(-44, 0.45, 20.4, 0.9, 0.9, 0.9, S.wall); P.box(-44, 0.95, 20.4, 1.1, 0.12, 1.1, S.trim); P.spark(-44, 1.02, 20.4); P.socket(-35.4, 0, 28.6, 'lb'); P.camera(-39.4, 0, 20.4, 0.6, 1, { far: 11 }); P.tree(-44.4, 0, 27.4, 1, null, 19);
  // one light, four lamps, two pictures
  P.slab(X, 0, 32.6, 3.6, 3.4, 0.4, S.wall, { top: S.floor }); isle(P, X, 0, 44, 17, 19, S, { top: S.floor }); pad(B, P, X, 0, 37, 3); for (const q of [-1, 1]) { P.tree(X + q * 7, 0, 36, 0.9, 'bush', 5 + q); for (const z of [39.5, 48.5]) { isle(P, X + q * 14.2, 0, z, 4.4, 4.4, S, { h: 1 }); P.socket(X + q * 14.8, 0, z, 'q' + (q > 0 ? 'a' : 'b') + (z > 44 ? 1 : 0)); } }
  P.box(X, 0.3, 43.6, 1.6, 0.6, 1.6, S.wall); P.box(X, 0.65, 43.6, 1.8, 0.12, 1.8, S.trim); P.spark(X, 0.72, 43.6); P.camera(X + 3, 0, 41, -2.4, 2, { far: 10 });
  fixedWall(P, X - 4.9, 0, 53.6, 6.4, 4.2, 0.7); fixedWall(P, X + 4.9, 0, 53.6, 6.4, 4.2, 0.7); fixedWall(P, X, 3.6, 53.6, 3.6, 0.6, 0.7); B.gate(X, 0, 53.6, 3.4, 3.6, 0.4, { sig: ['qa0', 'qa1', 'qb0', 'qb1'], mat: 'wood', nograb: true });
  // two columns, equally high, equally far: one has the light, the other has the lamp
  isle(P, X, 0, 61, 30, 14, S); pad(B, P, X, 0, 56.6, 4); const f = { hard: 1, nocap: 1 };
  for (const q of [-1, 1]) { const x = X + q * 11, z = 65.6; P.cyl(x, 0.02, z, 1.1, 0.14, S.trim, { seg: 20 }); P.cyl(x, 0.05, z, 0.7, 0.14, q > 0 ? 'plain:#ffd36b:0.4' : 'plain:#8fb8e8:0.4', { seg: 20 }); const cz = z + 14; P.cyl(x, 0.6, cz, 0.62, 10.4, HARD, { r2: 0.5, seg: 14, flags: f }); P.cyl(x, 5.8, cz, 0.85, 0.24, GOLD, { seg: 14, flags: f }); if (q > 0) { P.cyl(x, 6.2, cz, 0.42, 0.6, HARD, { seg: 12, flags: f }); P.spark(x, 6.52, cz); } else P.socket(x, 5.92, cz, 'far'); }
  P.camera(X, 0, 61.6, 0, 1, { far: 20 }); P.tree(X - 5, 0, 64.4, 1, null, 23); P.tree(X + 5, 0, 64.8, 0.9, null, 25); chapel(P, X + 12, 0, 57.4, 3.6, 3.2, PI, S);
  fixedWall(P, X - 15.4, 0, 59, 0.7, 4.2, 4); fixedWall(P, X - 15.4, 0, 64, 0.7, 4.2, 3); fixedWall(P, X - 15.4, 3.6, 61.75, 0.7, 0.6, 1.8); B.gate(X - 15.4, 0, 61.75, 0.4, 3.6, 1.7, { sig: 'far', mat: 'wood', nograb: true });
  isle(P, X - 21, 0, 61.6, 9, 9, S); pad(B, P, X - 19, 0, 61.6, 5, { w: 3.4, d: 4 }); P.slab(X - 16, 0, 61.7, 1.6, 2.6, 0.4, S.wall, { top: S.floor }); B.exit(X - 23, 0.06, 61.6, { yaw: PI / 2 });
  B.decoIsland(34, -6, 30, 10, 9); B.decoIsland(-8, 4, 66, 9, 8); B.decoIsland(-70, -5, 26, 9, 9); B.scenery(-22, 34, 86, 9, -10);
}

/* ---------------- 4. Scissors: pictures of nothing at all, which is exactly what you need ---------------- */
const LODGE = { wall: 'wood:#dcb48c', trim: 'stone:#e6ebf2', floor: 'stone:#dfe5ee', roof: 'plain:#f7fbff:0.9', wood: 'wood:#c08a5c', rock: 'stone:#aab4c4', dark: 'plain:#4a5a78:0.35' };
function scissors(B) {
  B.killY = -26; const P = new PhotoWorld(B), S = LODGE, SN = 'plain:#f4f8ff:0.95', sky = b => {}, f = { hard: 1, nocap: 1 };
  const land = (x, y, z, w, d, o) => isle(P, x, y, z, w, d, S, Object.assign({ top: SN, mat: S.trim }, o));
  // solid rock across the path: cut a hole into it, but keep the ground you walk on
  land(0, 0, 8, 15, 30, { h: 3, under: 7 }); pad(B, P, 0, 0, -3.4, 0, { hidden: true }); house(P, -4.8, 0, -2.6, 3.8, 4.2, 2.8, PI / 2, S); for (const [x, z, k] of [[5.4, -4, 1.2], [6, -0.6, 0.9], [-6, 3.6, 1], [5.8, 4.4, 1.1]]) P.tree(x, 0, z, k, 'pine', 3); P.boulder(3, 0, 4.6, 0.5, { dyn: 0, mat: 'plaster:#c8d2e0' });
  P.box(0, 3.4, 10, 18, 10, 3.4, 'stone:#b8c2d2'); P.box(0, 8.5, 10, 18.6, 0.5, 4, SN); P.box(-6, 4.6, 8.4, 4, 9, 1.2, 'stone:#a9b4c6'); P.box(5.6, 3.6, 8.5, 5, 7.6, 1, 'stone:#c2cbd9');
  B.sign(3.2, 0, -1.2, PI - 0.7, 'phCut', { w: 3, h: 1.7 });
  P.picture(-2.4, 0, 1.6, 2.6, sky, { far: 8.4 });
  // a boulder held back by a beam, a chute, and a plate that wants something heavy
  pad(B, P, 0, 0, 14.6, 1); fixedWall(P, -4.6, 0, 23, 6, 4.4, 0.7); fixedWall(P, 4.6, 0, 23, 6, 4.4, 0.7); fixedWall(P, 0, 3.6, 23, 3.4, 0.8, 0.7); B.gate(0, 0, 23, 3.2, 3.6, 0.4, { sig: 'w1', mat: 'wood', nograb: true });
  stage(P, 0, 0, 19.8, 5.2, 4.4); B.button(0, 0.05, 19.8, 'w1', { r: 0.95, need: 125 });
  P.at(7.4, 0, 19.8, -PI / 2, () => { const h = { flags: f };                      // (here z runs down the chute)
    P.ramp(0, -0.3, 2, 2.3, 3.95, 3.6, HARD, Object.assign({ under: 0.4 }, h)); P.ramp(0, 2, 5.8, 2.3, 3.6, 0.55, HARD, Object.assign({ under: 0.4 }, h));
    for (const q of [-1, 1]) { P.ramp(q * 1.25, -0.3, 2, 0.2, 4.85, 4.5, GOLD, Object.assign({ under: 1.2 }, h)); P.ramp(q * 1.25, 2, 5.8, 0.2, 4.5, 1.45, GOLD, Object.assign({ under: 1.2 }, h)); P.box(q * 1.25, 0.7, 7.2, 0.2, 1.4, 2.9, GOLD, h); }
    P.box(0, 4.5, -0.4, 2.7, 1.6, 0.2, GOLD, h); P.box(0, 0.8, 8.7, 2.7, 1.6, 0.2, GOLD, h); for (const [q, z, t] of [[-1, 0, 3.6], [1, 0, 3.6], [-1, 3.4, 2.2], [1, 3.4, 2.2]]) P.box(q * 1.05, t / 2, z, 0.24, t, 0.24, HARD, h);
    P.box(0, 4.55, 2.2, 2.26, 1.9, 0.14, 'wood:#e0a878'); P.boulder(0, 3.86, 0.95, 0.9, { mat: 'plaster:#cfd8e6', dens: 60 }); });
  P.picture(-3.6, 0, 15.4, 2.2, sky, { far: 13 }); P.tree(-6, 0, 20.6, 1.1, 'pine', 4); P.tree(-6.2, 0, 13.4, 0.9, 'pine', 7);
  // a cliff without a path: dig your own, upwards
  land(0, 0, 41.5, 15, 35, { h: 3, under: 8 }); P.slab(0, 0, 23.6, 4, 1.4, 0.5, S.trim); pad(B, P, 0, 0, 27, 2); P.box(0, 5, 45, 15, 10, 28, 'stone:#b4bfd0', { top: SN }); for (const [x, w, h, d] of [[-6, 3, 7.4, 1.6], [6.2, 2.8, 6, 1.4], [3.2, 2, 3.4, 0.9], [-3.4, 1.6, 4.6, 0.8]]) P.box(x, h / 2, 31 - d / 2 + 0.1, w, h, d, 'stone:#c6cfdd', { top: SN });
  P.picture(-3.4, 0, 27.6, 2.4, sky, { far: 36 }); P.tree(6, 0, 26, 1.1, 'pine', 2); P.tree(-6.2, 0, 25.4, 1, 'pine', 9);
  for (const [x, z, k] of [[-6, 42, 1.2], [6, 45, 1], [-5.6, 50, 0.9], [6.2, 52, 1.2]]) P.tree(x, 10, z, k, 'pine', 5); house(P, 5, 10, 56.2, 3.6, 4, 2.8, -PI / 2, S);
  // a scale: the stone is far too heavy to lift - as it is
  pad(B, P, 0, 10, 54.6, 3); stage(P, 0, 10, 65.6, 12, 5.2); land(0, 10, 66, 15, 14.1, { h: 3, under: 7 }); P.boulder(4.4, 10, 61, 0.9, { mat: 'plaster:#cfd8e6', dens: 42 }); P.picture(-3.2, 10, 60.2, 2.3, sky, { far: 9 });
  B.pulley([-2.8, 10.35, 66.6], [2.8, 11.45, 66.6], 2.6, 6.6, { ratio: 6 }); B.sign(-5.6, 10, 62.4, PI + 0.5, 'phScale', { w: 2.8, h: 1.6 });
  P.box(0, 13.4, 71.6, 15, 6.8, 3.4, S.trim, { flags: f }); isle(P, 0, 16.9, 75, 15, 10, S, { top: SN, mat: S.trim, h: 2.2, under: 7 }); P.box(0, 16.8, 69.8, 15.2, 0.3, 0.5, GOLD, { flags: f }); pad(B, P, -2.4, 16.9, 73.6, 4, { w: 4, d: 4 }); house(P, 4.6, 16.9, 77, 4, 4, 3, PI, S); P.tree(-6, 16.9, 77.6, 1.2, 'pine', 3); P.tree(-3.4, 16.9, 78.6, 0.9, 'pine', 8);
  B.exit(0.6, 16.96, 77.4, { yaw: PI });
  B.decoIsland(-34, -4, 24, 9, 9); B.decoIsland(34, 4, 44, 9, 8); B.scenery(0, 38, 80, 9, -10);
}

/* ---------------- 5. A Picture in a Picture: what you need stands in there, on an easel of its own ---------------- */
const MUSEUM = { wall: 'plaster:#e6dcf0', trim: 'plain:#fff4e6:0.7', floor: 'tiles:#dcd0ea', roof: 'plain:#8a78c8:0.6', wood: 'wood:#c99a88', rock: 'stone:#a99cc0', dark: 'plain:#3d3768:0.3' };
function nested(B) {
  B.killY = -26; const P = new PhotoWorld(B), S = MUSEUM, f = { hard: 1, nocap: 1 };
  isle(P, 0, 0, 0, 14, 13, S); pad(B, P, 0, 0, -3.4, 0, { hidden: true }); chapel(P, -4.6, 0, -3, 3.4, 3.2, PI / 2, S); P.tree(5, 0, -3.8, 1.15, null, 4); P.tree(-5.2, 0, 3.8, 0.9, 'bush', 7); P.slab(0, 0.04, 2.7, 2.6, 7.4, 0.3, S.floor); pot(P, 1.8, 0, 5.6, S, 1.1, 1); pot(P, -1.8, 0, 5.6, S, 1.1, 3); B.sign(3.3, 0, -0.6, PI - 0.7, 'phNest', { w: 3, h: 1.7 });
  // a little gallery with a picture of a bridge in it
  const N1 = P.picture(null, 0, 0, 0, b => bridge(b, 0, 0, 2.3, 18.6, 2.4, S), { style: 4 });
  P.picture(1.9, 0, 1, -2.5, b => { b.slab(0, 0, 5.7, 5.4, 6.4, 0.5, S.floor); b.box(0, 2, 8.8, 5.6, 4, 0.3, S.wall); b.box(0, 4.06, 8.8, 6, 0.24, 0.6, S.trim); for (const q of [-1, 1]) { column(b, q * 2.3, 0, 8.2, 3.9, S, 0.24); pot(b, q * 1.5, 0, 8, S, 0.9, 4 + q); } b.pic(0, 0, 6.6, 0, N1); });
  isle(P, 0, 0, 27.6, 15, 13, S); pad(B, P, 0, 0, 23.8, 1); P.tree(5.4, 0, 30.6, 1.1, null, 9); P.tree(-5.6, 0, 24, 1, null, 12); bench(P, -4.8, 0, 28, PI / 2, S); P.slab(0, 0.04, 30, 2.6, 8, 0.3, S.floor);
  // a lift shaft without a lift. The picture hangs at the top - as long as up is up
  const N2 = P.picture(null, 0, 0, 0, b => { b.ramp(0, 2.35, 16.6, 2.4, 0, 3.7, S.wood, { under: 0.35 }); for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const z = 2.8 + i * 2.7; b.box(q * 1.1, (z - 2.35) * 0.26 + 0.45, z, 0.16, 0.9, 0.16, 'plain'); } }, { style: 1 });
  P.picture(3.2, 0, 26.4, -2.4, b => { const m = 'tiles:#cfe0f6'; b.box(-1.35, 1.8, 7.7, 0.4, 10.4, 10.6, m); b.box(3.4, 1.8, 7.7, 0.4, 10.4, 10.6, m); b.box(1, 1.8, 13, 5, 10.4, 0.4, 'tiles:#b6cdf0'); b.box(-0.45, 4.52, 11.4, 1.4, 0.16, 1.7, 'plain'); for (let k = -2; k < 7; k += 1.6) b.box(1, k, 12.7, 4.2, 0.1, 0.2, 'plain'); b.pic(-0.42, 4.62, 11.5, 0, N2); }, { style: 2 });
  // the picture that contains itself: as many bridges as you like, wherever you like
  isle(P, 0, 3.6, 57.4, 15, 13, S, { h: 1.6 }); pad(B, P, 0, 3.6, 53.6, 2); P.tree(5.6, 3.6, 54, 1.1, null, 15); chapel(P, -5, 3.6, 59, 3.2, 3, PI / 2, S); P.slab(0, 3.64, 59.6, 2.6, 8.6, 0.3, S.floor); B.sign(4.6, 3.6, 57.4, -PI / 2 - 0.5, 'phDroste', { w: 3, h: 1.7 });
  const D = P.picture(-2.4, 3.6, 57, 2.4, b => { b.slab(0, 0, 5.75, 2.9, 6.9, 0.34, 'tiles:#ffd9a8'); for (const q of [-1, 1]) { b.box(q * 1.38, 0.14, 5.75, 0.18, 0.3, 6.9, 'plain:#ff8f7a'); b.box(q * 1.38, 0.5, 9.05, 0.24, 1, 0.24, 'plain:#ff8f7a'); } b.box(0, -0.4, 5.75, 1.2, 0.5, 6.2, 'plain:#ff8f7a'); }, { style: 3, far: 9.3 });
  D.c.pics.push(P.mirror(D, 0.72, 0, 8.3));
  const Z = 84; for (const [x, y, w, h] of [[-9.5, 14, 12, 34], [9.5, 14, 12, 34], [0, 4.4, 7, 14.8], [0, 23.4, 7, 15.2]]) P.box(x, y, Z, w, h, 1.2, HARD, { flags: f }); for (const [x, y, w, h] of [[-3.4, 13.8, 0.24, 4.2], [3.4, 13.8, 0.24, 4.2], [0, 11.8, 7, 0.24], [0, 15.8, 7, 0.24]]) P.box(x, y, Z, w, h, 1.5, GOLD, { flags: f });
  B.pendulum(0, 21, Z + 5, { len: 7, amp: 0.95, period: 3.4 });
  const y = 18.4; P.slab(-9, y, 106, 11, 10, 1, HARD, { flags: f }); P.slab(-9, y + 0.02, 106, 11.3, 10.3, 0.2, GOLD, { flags: f }); isle(P, -9, y - 1, 106, 10, 9, S, { top: S.wall, under: 6 }); B.checkpoint(-9, y, 103.6, 3, { w: 8, d: 5, flag: [-5, 102] }); chapel(P, -12.4, y, 109, 3.2, 3, PI, S); P.tree(-5.6, y, 109, 1.1, null, 18);
  B.exit(-9, y + 0.02, 108, { yaw: PI });
  B.decoIsland(-32, -6, 24, 9, 9); B.decoIsland(33, 2, 46, 9, 8); B.decoIsland(26, 10, 92, 9, 9); B.scenery(0, 50, 92, 10, -10);
}

/* ---------------- 6. Self-Portrait: whoever is in the picture goes where the picture goes ---------------- */
const RUIN = { wall: 'stone:#e4dbbc', trim: 'plaster:#f4ecd4', floor: 'tiles:#dcd3b2', roof: 'roof:#f0b888', wood: 'wood:#d8a878', rock: 'stone:#a89e84', dark: 'plain:#4a5a4a:0.4' };
// a camera on legs with its stage: only the round tile (and whoever stands on it) gets into the picture
function studio(P, x, y, z, yaw, dist, out, o = {}) {
  const s = Math.sin(yaw), c = Math.cos(yaw), tx = x + s * (dist + 0.45), tz = z + c * (dist + 0.45); if (o.stage !== false) P.at(x, y, z, yaw, () => stage(P, 0, 0, dist / 2 + 0.4, 3.4, dist + 4)); P.cyl(tx, y + 0.07, tz, 0.95, 0.16, 'tiles:#ffcf9a', { seg: 18, tag: 'tile' });
  return P.tripod(x, y + 0.05, z, yaw, 0, o.plate || [tx, y + 0.15, tz], out, Object.assign({ far: dist + 1.4 }, o));
}
function selfie(B) {
  B.killY = -24; const P = new PhotoWorld(B), S = RUIN, H = PI / 2;
  const ruin = (x, y, z, h, k) => { column(P, x, y, z, h, S, 0.38); if (k) P.box(x + k / 2, y + h + 0.2, z, Math.abs(k) + 1, 0.5, 1, S.trim); };
  isle(P, 0, 0, 0, 16, 16, S); pad(B, P, 0, 0, -5, 0, { hidden: true }); studio(P, 5, 0, 0.6, -H, 6.4, [-5, 0, 4, 2.2]); ruin(-6.6, 0, -6, 4.4, 4.2); ruin(-2.4, 0, -6.9, 4.4); ruin(6.8, 0, -5.4, 2.6); P.tree(6, 0, 5.6, 1.2, null, 5); P.tree(-6.6, 0, 6.4, 0.9, 'bush', 2); B.sign(3.6, 0, -4, PI - 0.6, 'phSelf', { w: 3, h: 1.7 });
  // three seconds: long enough to be somewhere else
  isle(P, 0, 0, 24.6, 16, 15, S); pad(B, P, 0, 0, 19.8, 1); stage(P, 0, 0, 27, 14, 3.4); P.cyl(-8.9, 0.07, 27, 0.95, 0.16, 'tiles:#ffcf9a', { seg: 18, tag: 'tile' }); P.cyl(0.6, 0.07, 27, 0.95, 0.16, 'tiles:#ffcf9a', { seg: 18, tag: 'tile' }); P.cyl(-8.9, -2.6, 27, 0.7, 5.2, S.trim, { flags: { hard: 1, nocap: 1 } }); P.tripod(5, 0.05, 27, -H, 0, [0.6, 0.11, 27], [4.6, 0, 22.4, -2.4], { far: 15 }); ruin(6.8, 0, 30.6, 5, -4.4); ruin(2.4, 0, 30.6, 5); P.tree(-6.4, 0, 20, 1.1, null, 11); P.tree(-6, 0, 30.6, 0.9, 'bush', 5); B.sign(-3.4, 0, 22.6, PI + 0.5, 'phRun', { w: 2.8, h: 1.6 });
  // up there
  isle(P, 0, 0, 55, 16, 15, S); pad(B, P, 0, 0, 50, 2); studio(P, -6, 0, 54.4, H, 9.2, [-4.4, 0, 57.6, 2.4], { far: 10.6 }); ruin(-7, 0, 50, 3.2); P.tree(6.6, 0, 50.4, 1.2, null, 19);
  P.box(0, 3, 67, 12, 9, 8, S.wall); for (const x of [-5, -1.7, 1.7, 5]) column(P, x, -1, 62.8, 8.4, S, 0.4); P.box(0, 7.55, 67, 12.8, 0.4, 9.2, S.trim);
  isle(P, 0, 7.8, 72, 16, 18, S, { h: 1.4 }); pad(B, P, 0, 7.8, 65.6, 3); P.tree(6.4, 7.8, 65, 1, null, 23); P.tree(-6.4, 7.8, 64.6, 0.9, 'bush', 9);
  // into the cage, and not with empty hands
  studio(P, 5.4, 7.8, 70, -H, 6, [5.6, 7.8, 73, -2.6]); P.box(-5.8, 8.1, 69.6, 0.9, 0.6, 0.9, S.wall); P.box(-5.8, 8.45, 69.6, 1.1, 0.12, 1.1, S.trim); P.spark(-5.8, 8.52, 69.6);
  stage(P, -1.6, 7.8, 77.4, 6.4, 5.2); cage(P, -1.6, 7.86, 77.6, 5, 4.2, 3, [77.6, 1.7]); P.socket(-1.6, 7.86, 78.6, 'in'); fixedWall(P, -4.6, 7.8, 80.9, 6.6, 4.2, 0.6); fixedWall(P, 5, 7.8, 80.9, 6, 4.2, 0.6); fixedWall(P, 0.35, 11.4, 80.9, 3.4, 0.6, 0.6); B.gate(0.35, 7.8, 80.9, 3.3, 3.6, 0.4, { sig: 'in', mat: 'wood', nograb: true });
  B.gate(0.9, 7.95, 77.6, 0.12, 2.8, 1.66, { sig: 'in', mat: 'wood', nograb: true });
  isle(P, 0.4, 7.8, 87, 12, 11.4, S, { h: 1.4 }); pad(B, P, 0.4, 7.8, 84.4, 4, { w: 4, d: 4 }); ruin(-4, 7.8, 90, 4.6, 4); ruin(0, 7.8, 90.6, 4.6); P.tree(5, 7.8, 90, 1.1, null, 31);
  B.exit(3, 7.86, 88.6, { yaw: PI });
  B.decoIsland(-34, -5, 22, 10, 9); B.decoIsland(34, 3, 40, 9, 9); B.decoIsland(-30, 6, 74, 9, 8); B.scenery(0, 42, 84, 10, -10);
}

/* ---------------- 7. The Great Exhibition: three wings, three lights, and a staircase you have to copy into the sky ---------------- */
const GRAND = { wall: 'plaster:#f6e6cc', trim: 'plain:#fffaf0:0.7', floor: 'tiles:#efdfc4', roof: 'roof:#f0a08c', wood: 'wood:#dcb088', rock: 'stone:#c2b196', dark: 'plain:#4a6486:0.3' };
function gallery(B) {
  B.killY = -28; const P = new PhotoWorld(B), S = GRAND, H = PI / 2, f = { hard: 1, nocap: 1 };
  // the hall: a round court around a locked tower
  isle(P, 0, 0, 0, 25, 25, S, { h: 1.6, under: 9 }); P.cyl(0, 0.02, 0, 8.6, 0.24, S.floor, { seg: 24 }); P.cyl(0, 0.05, 0, 3.9, 0.24, HARD, { seg: 24, flags: f }); pad(B, P, 0, 0, -9.6, 0, { hidden: true });
  for (const [x, z] of [[-10.6, -10.6], [10.6, -10.6], [-10.6, 10.6], [10.6, 10.6]]) { column(P, x, 0, z, 5, S, 0.42); pot(P, x, 5, z, S, 1.2, 3); } for (const [x, z, k] of [[6.6, -9.8, 1.1], [-7, -10, 1], [-10.4, 5.6, 1.1], [3.4, 10.8, 0.9]]) P.tree(x, 0, z, k, null, Math.round(x * 3 + 40)); bench(P, 5.4, 0, -6.4, PI - 0.7, S); bench(P, -5.4, 0, -6.4, PI + 0.7, S);
  fixedWall(P, -2.3, 0, 0, 0.4, 5, 5); fixedWall(P, 2.3, 0, 0, 0.4, 5, 5); fixedWall(P, 0, 0, 2.3, 4.2, 5, 0.4); fixedWall(P, 0, 3.4, -2.3, 4.2, 1.6, 0.4); fixedWall(P, -1.6, 0, -2.3, 1, 3.4, 0.4); fixedWall(P, 1.6, 0, -2.3, 1, 3.4, 0.4); B.gate(0, 0.05, -2.3, 2.2, 3.4, 0.3, { sig: ['g1', 'g2', 'g3'], mat: 'wood', nograb: true });
  P.camera(0, 0.05, 0.9, PI, 3, { far: 16.4 }); P.socket(5.6, 0.12, -2.6, 'g1'); P.socket(-5.6, 0.12, -2.6, 'g2'); P.socket(0, 0.12, 6, 'g3'); B.sign(3.2, 0, -8.6, PI - 0.6, 'phHall', { w: 3, h: 1.7 });
  // west: stairs that are only paint on four screens, until you stand in the right place
  P.viewer(8.6, 0, -3.4, 0.6); const eye = [7.6, 1.2, 8.6];
  for (const [x, y, z, w, h, a, m] of [[17.4, 3, -7.2, 7, 13, 0.18, '#eadfd2'], [24.6, 4.4, -9.6, 8, 15, -0.12, '#d8e2ea'], [31.6, 5.6, -6.8, 7, 16, 0.2, '#efe2c8'], [37.6, 7, -10.6, 8, 18, -0.1, '#dfe6da']]) P.at(x, y, z, a, () => { P.box(0, 0, 0, w, h, 0.5, 'plaster:' + m); P.box(0, h / 2 + 0.1, 0, w + 0.3, 0.24, 0.8, S.trim); });
  P.riddle(eye, b => { for (let i = 0; i < 20; i++) { const h = (i + 1) * 0.325; b.box(13 + (i + 0.5) * 0.7, h - 0.45, 0, 0.7, 0.9, 2.6, i % 2 ? 'tiles:#ff9a86' : 'tiles:#ffd98a'); } });
  isle(P, 31, 6.5, 0, 8, 8, S, { h: 1.4, under: 5 }); P.box(32, 6.8, 0, 1, 0.6, 1, S.wall); P.box(32, 7.16, 0, 1.2, 0.12, 1.2, S.trim); P.spark(32, 7.23, 0); P.tree(33.4, 6.5, 2.6, 0.9, null, 8); column(P, 28.4, 6.5, 3, 3, S, 0.3); column(P, 28.4, 6.5, -3, 3, S, 0.3);
  // north: a light in a wooden cell, and one picture of nothing. Cut the cell, not the light
  P.slab(0, 0, 14.2, 3, 4, 0.4, S.floor); isle(P, 0, 0, 23, 17, 14.2, S, { h: 1.4 }); for (let i = 0; i < 6; i++) for (const q of [-1, 1]) { P.box(5 + (i - 2.5) * 0.66, 1.9, 20 + q * 1.9, 0.46, 3.8, 0.24, 'wood:#e6b98e'); P.box(5 + q * 1.9, 1.9, 20 + (i - 2.5) * 0.66, 0.24, 3.8, 0.46, 'wood:#e6b98e'); } P.box(5, 3.94, 20, 4.4, 0.24, 4.4, S.roof); stage(P, 5, 0, 20, 4.6, 4.6); P.spark(5, 0.06, 20); P.picture(-3.4, 0, 19, 2.4, b => {}, { far: 11 }); P.tree(-6.8, 0, 26.6, 1, null, 27); P.tree(-6.6, 0, 18, 0.9, 'bush', 3);
  // east: the light sits in a cage. In you go - by post
  P.slab(-14.2, 0, 0, 4, 3, 0.4, S.floor); isle(P, -24, 0, 0, 16, 17, S, { h: 1.4 }); studio(P, -18, 0, -5.4, -H, 6, [-18.6, 0, -2, -2.2]); stage(P, -26, 0, 3.4, 6.4, 6.4); cage(P, -26, 0.06, 3.4, 5.4, 5.4, 3.2, [3.4, 2]); P.spark(-27.6, 0.08, 4.8); B.button(-26, 0.05, 2.6, 'dc', { r: 0.7, need: 30 }); B.gate(-23.3, 0.14, 3.4, 0.12, 3, 1.96, { sig: 'dc', mat: 'wood', nograb: true, closeSpeed: 0.14, speed: 3.4 }); P.tree(-30.4, 0, -6, 1.1, null, 35);
  // and then up: one staircase, three pictures of it
  B.checkpoint(0, 0, 25.4, 1, { w: 6, d: 3, flag: [2.6, 26.4] }); for (let i = 0; i < 22; i++) { const h = (i + 1) * 0.3; P.box(0, h - 0.5, 28 + (i + 0.5) * 0.5, 2.6, 1, 0.5, 'tiles:#fff1d8'); } P.slab(0, 6.6, 40.2, 2.6, 2.4, 1, 'tiles:#ffcf9a'); for (const q of [-1, 1]) P.box(q * 1.18, 7, 41.3, 0.24, 0.8, 0.24, 'plain:#ff9a86'); B.checkpoint(0, 6.6, 40.2, 2, { w: 3, d: 2.4, flag: [-1.5, 41.2] });
  const y = 26.4, Z = 93; P.slab(0, y, Z, 13, 12, 1, HARD, { flags: f }); P.slab(0, y + 0.02, Z, 13.3, 12.3, 0.2, GOLD, { flags: f }); isle(P, 0, y - 1, Z, 12, 11, S, { top: S.wall, under: 7 }); for (const q of [-1, 1]) { column(P, q * 5.4, y, Z + 4.6, 6, S, 0.45); column(P, q * 5.4, y, Z - 4.6, 6, S, 0.45); pot(P, q * 3, y, Z + 4.6, S, 1.2, 5 + q); } P.arch(0, y, Z + 4.8, 8, 7, 0.6, 4.6, 5.4, S.trim); B.checkpoint(0, y, Z - 3, 3, { w: 10, d: 5, flag: [4.4, Z - 4.6] }); B.exit(0, y + 0.02, Z + 2.6, { yaw: PI });
  B.decoIsland(-36, -8, 30, 10, 9); B.decoIsland(38, -4, 34, 10, 10); B.decoIsland(-30, 12, 70, 9, 8); B.decoIsland(30, 18, 78, 8, 9); B.scenery(0, 34, 96, 10, -12);
}
