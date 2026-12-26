// Inside the TV (13.0): a sitting room, an old television and the game that runs in it. Who sits on the carpet has the gamepad, the remote control
// and the aerial; who is inside needs all three. Alone, blocks in the game do the same.
import { THREE, mulberry } from './gfx.js';
import R from './vendor/rapier.mjs';
import { LEVELS } from './levels.js';
import { canvasTex, live } from './kit.js';
import { plainW } from './arenas.js';
import { Rooms } from './rooms.js';
import { Big, G, HID, BRASS, STEEL, shade, zoom } from './big.js';
import { Tube } from './tube.js';
const V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, D = R.ColliderDesc, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
LEVELS.push({ id: 'tube', theme: 'parlor', music: 2, build: sitting, free: true, adventure: true, noRoad: true, chain: true, wind: false, indoor: true, wx: ['clear'] });

/* ---------------- the game in the television ---------------- */
// f(c, y): what is at column c, y squares above the bottom. Every part begins where the one before ends
const part = (w, f) => Array.from({ length: 15 }, (_, r) => Array.from({ length: w }, (_, c) => f(c, 14 - r) || '.').join(''));
const has = (L, c, y) => L.some(([a, b, n = 1]) => y === b && c >= a && c < a + n), PARTS = [
  // hello, ants
  part(24, (c, y) => y < 3 ? '#' : has([[9, 5, 3], [13, 6, 5]], c, y) ? 'B' : has([[10, 7], [14, 8], [15, 8], [16, 8], [5, 5], [21, 4]], c, y) ? 'o' : has([[8, 3], [16, 3]], c, y) ? 'a' : c === 2 && y === 3 ? 'F' : 0),
  // the red bridge
  part(30, (c, y) => c < 7 || c > 22 ? y < 3 && '#' || (c === 1 && y === 3 ? 'F' : c === 4 && y === 6 ? '!' : c === 27 && y === 3 ? 'a' : 0) : y === 2 ? 'R' : has([[9, 5], [12, 6], [15, 5], [18, 6]], c, y) ? 'o' : 0),
  // red, blue, red, blue
  part(38, (c, y) => c < 5 || c > 32 ? y < 3 && '#' || (c === 1 && y === 3 ? 'F' : 0) : y === 2 && (has([[7, 2, 2], [17, 2, 2], [27, 2, 2]], c, y) ? 'R' : has([[12, 2, 2], [22, 2, 2]], c, y) ? 'L' : 0) || has([[7, 5], [12, 5], [17, 5], [22, 5], [27, 5]], c, y) && 'o'),
  // the lake
  part(32, (c, y) => y === 0 || (c < 6 || c > 25) && y < 3 ? '#' : y === 2 ? 'W' : y === 1 ? 'w' : c === 1 && y === 3 ? 'F' : c === 4 && y === 6 ? '2' : has([[12, 3], [20, 3]], c, y) ? 'a' : has([[10, 5], [15, 5], [21, 5]], c, y) ? 'o' : 0),
  // the cliff
  part(30, (c, y) => c < 18 ? y < 3 && '#' || (c === 1 && y === 3 ? 'F' : c === 3 && y === 6 ? '3' : has([[10, 4, 3], [5, 6, 3], [11, 8, 3]], c, y) ? 'V' : has([[11, 6], [6, 8], [12, 10]], c, y) ? 'o' : c === 14 && y === 3 ? 'a' : 0) : y < 10 ? 'S' : has([[22, 10], [26, 10]], c, y) && 'o'),
  // the lift
  part(46, (c, y) => c < 4 ? y < 10 && 'S' || (c === 1 && y === 10 ? 'F' : 0) : c >= 41 ? y < 6 && 'S' : y === 0 ? '#' : y === 1 ? '^' : (c === 14 || c === 15 || c === 33 || c === 34) && y > 7 ? 'S' : (c === 24 || c === 25) && y < 8 ? 'S' : c === 4 && y === 9 ? 'P' : has([[10, 6], [19, 7], [24, 11], [29, 8], [38, 7]], c, y) && 'o'),
  // snow on the screen
  part(50, (c, y) => y < (c < 3 ? 6 : 3) ? (c < 3 ? 'S' : '#') : c === 4 && y === 3 ? 'F' : [12, 13, 24, 25, 36, 37].includes(c) ? 'X' : has([[9, 3], [18, 3], [21, 3], [30, 3], [33, 3], [41, 3]], c, y) ? 'a' : has([[17, 6, 4], [29, 6, 4]], c, y) ? 'B' : has([[18, 7], [19, 7], [30, 7], [31, 7], [40, 5], [42, 5]], c, y) ? 'o' : c === 45 && y === 3 && 'E')
], MAP = PARTS[0].map((_, r) => PARTS.map(p => p[r]).join('')), X0 = PARTS.reduce((L, p) => [...L, L[L.length - 1] + p[0].length], [0]);

/* ---------------- the room ---------------- */
const TV = { x: -6, y: 18, z: 25.2, w: 30 }, WALLP = '#c9a878';
function sitting(B) {
  const P = plainW(B, 0); P.grain = 6; const K = new Big(B, P, 31), Q = new Rooms(B, zoom(P, 20)), w = B; B.killY = -30;
  room(B, P, K, Q); set(B, P, K); B.checkpoint(-2, 0, 66, 0, { w: 6, d: 5, yaw: PI, hidden: true });
  const L6 = X0[5], T = new Tube(B, { map: MAP, x: TV.x, y: TV.y, z: TV.z, w: TV.w, out: [-14, 37.6, 14, H], beat: [X0[2] + 3, X0[3] - 4], noise: X0[6] + 5, path: [[5.5, 9.7], [10.4, 5.0], [20.2, 5.0], [20.6, 8.9], [28.6, 8.9], [30.2, 5.0], [38.0, 5.0], [38.6, 5.7]].map(([x, y]) => [L6 + x, y]) });
  pad(B, P, K, T); remote(B, P, K, T); aerial(B, P, K, T);
  // the way in: cassettes for a staircase
  tape(P, K, -17, 0, 32.4, 0.3, 'ÇİZGİ FİLM', '#c8472d'); tape(P, K, -14.6, 1.9, 31.6, 0.12, 'DÜĞÜN 1994', '#3f7f9a'); tape(P, K, -9.5, 4, 27.4, -0.05, 'MAÇ', '#5fae5a', 7.5); tape(P, K, -3, 4, 27.5, 0.04, 'KAYDET!', '#e8a83a', 7.5);
  // out on top of it
  B.checkpoint(-13, 37.4, 14, 1, { w: 6, d: 7, yaw: H, flag: [-16, 19] }); B.exit(12, 37.4, 13.5, { yaw: -H }); K.finish(); Q.finish(); { const g = B.goldStar(X0[2] + 17.8, 8.6, -60), h = B.goldStar(X0[4] + 8.5, 12.6, -60); for (const s of [g, h]) s.m.traverse(m => { if (m.isMesh) m.layers.enable(24); }); } void w;
}
function tape(P, K, x, y, z, a, s, c, w = 9) { P.at(x, y, z, a, () => { P.box(0, 0.95, 0, w, 1.9, 5, 'plain:#24262e:0.45', { s: 3 }); P.box(0, 0.95, 2.52, w * 0.86, 1.2, 0.05, 'plain:#f3ead6:0.7', G(2)); P.box(-w * 0.30, 0.95, 2.55, w * 0.2, 1.2, 0.04, 'plain:' + c + ':0.6', G(2)); P.box(0, 1.91, 0, w * 0.55, 0.04, 2.4, 'plain:#3a3d48:0.25', G(2)); for (const s of [-1, 1]) P.cyl(s * w * 0.14, 1.93, 0, 0.7, 0.04, 'plain:#f3ead6:0.5', G(1, { seg: 20 })); }); void s; void K; }

function room(B, P, K, Q) {
  const X = 58, Z1 = 92, CH = 52, q = { s: 8 }, M = 'stucco:' + WALLP + ':0.95', W = 'veneer:#6f4a30:0.55'; K.floor(-X, X, 0, Z1, 0, ['#7a5236', '#855b3d', '#704a30', '#8d6242']); B.staticCol(D.cuboid(X, 0.5, Z1 / 2), 0, -0.485, Z1 / 2);
  // paper with rings on it, the way it was in those days
  const paper = canvasTex(256, 256, (g, n) => { g.fillStyle = '#d9b98a'; g.fillRect(0, 0, n, n); for (const [x, y] of [[64, 64], [192, 192]]) for (const [r, c] of [[58, '#c8743a'], [44, '#e8c48a'], [30, '#a8542a'], [16, '#e8c48a']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } for (const [x, y] of [[192, 64], [64, 192]]) for (const [r, c] of [[34, '#cfa66e'], [20, '#d9b98a']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }, [14, 6]), pm = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.95 }), wall = (w, h, x, y, z, a) => { const m = live(new THREE.Mesh(new THREE.PlaneGeometry(w, h), pm)); m.position.set(x, y, z); m.rotation.y = a; m.receiveShadow = true; B.root.add(m); };
  wall(X * 2, CH, 0, CH / 2, 0.02, 0); wall(Z1, CH, -X + 0.02, CH / 2, Z1 / 2, H); wall(Z1, CH, X - 0.02, CH / 2, Z1 / 2, -H); P.box(0, CH / 2, -1, X * 2 + 4, CH, 2, M, q); for (const s of [-1, 1]) P.box(s * (X + 1), CH / 2, Z1 / 2, 2, CH, Z1 + 4, M, q); P.box(0, CH + 0.6, Z1 / 2, X * 2 + 4, 1.2, Z1 + 4, 'stucco:#e8dcc6:0.95', q);
  { const w0 = 14, w1 = 44, h0 = 14, h1 = 42; P.box((-X + w0) / 2, CH / 2, Z1 + 1, w0 + X, CH, 2, M, q); P.box((X + w1) / 2, CH / 2, Z1 + 1, X - w1, CH, 2, M, q); P.box(29, h0 / 2, Z1 + 1, 30, h0, 2, M, q); P.box(29, (h1 + CH) / 2, Z1 + 1, 30, CH - h1, 2, M, q); for (const s of [-1, 0, 1]) P.box(29 + s * 15, 28, Z1 + 0.6, 1, 29, 1.2, 'plain:#efe6d4:0.6', G(3)); for (const y of [h0, 30, h1]) P.box(29, y, Z1 + 0.6, 31, 1, 1.2, 'plain:#efe6d4:0.6', G(3)); B.staticCol(D.cuboid(15, 14, 0.5), 29, 28, Z1 + 2); }
  for (const z of [0.3]) P.box(0, 1.1, z, X * 2, 2.2, 0.5, W, { s: 3 }); for (const s of [-1, 1]) P.box(s * (X - 0.3), 1.1, Z1 / 2, 0.5, 2.2, Z1, W, { s: 3 });
  Q.rug(-0.2, 0, 2.35, 4.6, 2.3, '#a8463a'); Q.sofa(-0.55, 0, 4.12, PI, 2.5, '#7a8f5a', '#e0a040'); Q.table(1.75, 0, 3.0, 0.1, 0.9, 0.9, 0.45, 'veneer:#8a5f3e:0.45'); Q.shelf(-2.35, 0, 0.22, 0, 0.95, 1.9, 'veneer:#8a5f3e:0.5'); Q.shelf(2.38, 0, 0.22, 0, 0.8, 1.9, 'veneer:#8a5f3e:0.5'); Q.pot(2.45, 0, 1.75, 'agave', 1.5, '#c9764a'); Q.art(-1.95, 2.2, 0.03, 0, 0.5, 0.36, 0); Q.art(1.75, 2.15, 0.03, 0, 0.42, 0.5, 5); Q.lamp('floor', -2.4, 1.5, 3.2, [-X / 20, -0.6, 0.02, X / 20, CH / 20, Z1 / 20], { c: '#ffc27a', k: 2.4, r: 5.2, fall: 0.22, amb: 0.03, dim: 1, day: 1, near: 900 });
  const all = [-X / 20, -0.6, 0.02, X / 20, CH / 20, Z1 / 20]; Q.lamp('none', 1.4, 2.2, 3.4, all, { c: '#ff9f6a', k: 1.9, r: 4.6, fall: 0.25, amb: 0.03, dim: 1, day: 1, near: 900 }); Q.lamp('none', 0, 2.3, 1.7, all, { c: '#ffd9a8', k: 1.0, r: 5.0, fall: 0.2, amb: 0.03, dim: 1, day: 1, near: 900 });
  // popcorn and a mug that wait on the carpet; socks
  const r = mulberry(8); P.cyl(-30, 2.2, 66, 3.4, 4.4, 'plain:#e9e4da:0.4', { seg: 30, r2: 4.6 }); K.put(new THREE.SphereGeometry(1, 28, 18), 'plain:#fff1c8:0.9', -30, 4.2, 66, 0, 0, 0, 4.2, 1.5, 4.2); for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = i < 16 ? r() * 3.8 : 5 + r() * 6; K.put(new THREE.IcosahedronGeometry(0.55, 1), 'plain:#fff6dc:0.9', -30 + S(a) * d, i < 16 ? 5.2 + r() * 0.8 : 0.45, 66 + C(a) * d, r() * 3, r() * 3, 0, 1, 0.8, 1.1); } void BRASS; void shade;
}
// the television itself: wood, a grille, two knobs, feet
function set(B, P, K) {
  const o = 'veneer:#9a6238:0.35', d = 'plain:#2a2420:0.5', { x, y, w } = TV, h = w * 0.75, z0 = 2.6, z1 = 24.6, X0 = -24.4, X1 = 24.4, Y0 = 4, Y1 = 37.4; P.box(0, 2, 14, 76, 4, 28, 'veneer:#6f4528:0.45', { s: 6 }); P.box(0, 3.9, 14.2, 77, 0.3, 28.8, 'veneer:#8a5a34:0.4', { s: 6 }); for (const q of [-1, 1]) P.box(q * 22, 2, 28.2, 20, 2.8, 0.3, 'veneer:#7d5030:0.45', G(4));
  // the box round the glass
  P.box(0, (Y0 + Y1) / 2, z0 + 9, X1 - X0, Y1 - Y0, 18, o, { s: 6 }); P.box(0, Y1 - 0.75, z1 - 2, X1 - X0, 1.5, 5.4, o, { s: 6 }); P.box(0, Y0 + 0.75, z1 - 2, X1 - X0, 1.5, 5.4, o, { s: 6 }); for (const [a, b] of [[X0, X0 + 1.6], [X1 - 1.6, X1]]) P.box((a + b) / 2, (Y0 + Y1) / 2, z1 - 2, b - a, Y1 - Y0, 5.4, o, { s: 6 });
  P.box(x, y + h / 2 + 1.4, z1 - 2.2, w + 5.4, 2.8, 5, d, { s: 4 }); P.box(x, y - h / 2 - 1.2, z1 - 2.2, w + 5.4, 2.4, 5, d, { s: 4 }); for (const s of [-1, 1]) P.box(x + s * (w / 2 + 1.35), y, z1 - 2.2, 2.7, h, 5, d, { s: 4 }); B.staticCol(D.cuboid(w / 2, h / 2, 1), x, y, z1 - 2.6);
  // the board with the knobs
  P.box(17.2, (Y0 + Y1) / 2, z1 - 2.4, 11.4, Y1 - Y0 - 3, 5, 'plain:#c9bfa8:0.45', { s: 4 }); for (const [Y, r] of [[30, 3.2], [22, 2.6]]) { P.tilt(17.2, Y, z1 + 0.5, H, 0, 0, () => { P.cyl(0, 0, 0, r, 1.0, 'plain:#3a3632:0.4', { seg: 30 }); P.cyl(0, 0.7, 0, r * 0.72, 0.8, 'plain:#c9ced3:0.28:0.8', { seg: 26 }); P.box(0, 1.2, -r * 0.3, 0.4, 0.3, r * 0.8, 'plain:#c8472d:0.4', G(1)); }); for (let i = 0; i < 12; i++) P.box(17.2 + S(i * PI / 6) * (r + 0.8), Y + C(i * PI / 6) * (r + 0.8), z1 + 0.12, 0.3, 0.3, 0.1, 'plain:#3a3632:0.6', G(1)); }
  for (let i = 0; i < 9; i++) P.box(17.2, 8 + i * 1.15, z1 + 0.14, 8.4, 0.5, 0.2, 'plain:#4a4338:0.7', G(2)); { const m = live(new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: '#ff5030', toneMapped: false }))); m.position.set(12.8, 35, z1 + 0.2); B.root.add(m); }
  // it lights the room
  B.glow = B.glow || []; const g = { x, y, z: z1 + 9, r: 46, c: '#8fc4ff', k: 1.5, fall: 0.012, amb: 0.02, dim: 1, near: 900, box: [-58, -1, z1 + 0.2, 58, 52, 92], on: () => 0.85 + 0.15 * S(B.time * 9) * S(B.time * 3.1) }; B.glow.push(g); const cs = ['#a8d8ff', '#a8b8ff', '#ffc0dc']; B.anim.push(() => { if (B.tube) g.c = cs[B.tube.st.ch]; }); void K;
}
/* ---------------- what lies on the carpet ---------------- */
// a button one stands on. down(): once, when it goes in. on: how it looks; returns { on: how many stand on it }
function press(B, x, y, z, fn, down, o = {}) {
  const q = B.solid(x, y, z, fn, { yaw: o.yaw || 0 }), st = { k: 0, was: false, n: 0 }, hx = o.hx || 2, hz = o.hz || hx, c = C(o.yaw || 0), s = S(o.yaw || 0); B.meta.set(q.b.handle, { nograb: true });
  B.devices.push({ kind: 'press', step: dt => { const L = B.players.filter(p => { if (!p.ground || p.cur.p.z < -40) return false; const dx = p.cur.p.x - x, dz = p.cur.p.z - z, u = dx * c - dz * s, v = dx * s + dz * c; return Math.abs(u) < hx && Math.abs(v) < hz && Math.abs(p.cur.p.y - FOOT - y - (o.top || 0.5) + st.k * 0.5) < 0.6; }); st.n = L.length; const on = L.length > 0; st.k += ((on ? 1 : 0) - st.k) * Math.min(1, dt * 14); if (on && !st.was && down) { down(L[0]); } if (on !== st.was) B.ev(on ? 'press' : 'unpress', { x, y: y + 1, z }, -1, 1); st.was = on; q.b.setNextKinematicTranslation({ x, y: y - st.k * 0.5, z }); } }); return st;
}
const FOOT = 0.68, col = (c, e = 0) => 'plain:' + c + ':0.32' + (e ? ':0:' + e : '');
function pad(B, P, K, T) {
  const X = -5, Z = 50, h = 2.2, M = 'plain:#5a5f70:0.4', L = 'plain:#d9dce4:0.4'; for (const s of [-1, 1]) { P.cyl(X + s * 11, h / 2, Z, 7.6, h, L, { seg: 36, r2: 7.2 }); P.cyl(X + s * 11, h + 0.03, Z, 6.0, 0.08, 'plain:#c2c7d4:0.4', G(3, { seg: 36 })); } P.box(X, h / 2, Z - 0.4, 22, h, 13.2, L, { s: 5 }); P.box(X, h + 0.04, Z - 3.6, 9, 0.1, 3.4, M, G(3)); for (const s of [-1, 1]) P.box(X + s * 10, h * 0.6, Z - 7.6, 8, h * 0.8, 1.6, M, { s: 3 });
  // the cross: four arms
  const p = [0, 0], arm = [[-1, 0], [1, 0], [0, 1], [0, -1]].map(([a, b], i) => press(B, X - 11 + a * 2.9, h, Z - b * 2.9, q => { q.box(0, 0.2, 0, 2.7, 1.0, 2.7, col('#34384a'), { s: 2 }); q.at(0, 0.74, 0, [H, -H, PI, 0][i], () => { q.hull([[-0.7, 0, 0.5], [0.7, 0, 0.5], [0, 0, -0.7], [-0.7, 0.06, 0.5], [0.7, 0.06, 0.5], [0, 0.06, -0.7]], [[3, 4, 5], [2, 1, 0], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]], col('#9fe8ff', 0.9), G(1)); }); }, null, { hx: 1.4, top: 0.7 })); P.box(X - 11, h + 0.15, Z, 2.9, 0.7, 2.9, col('#34384a'), { s: 2 }); T.pad = () => { p[0] = (arm[1].n ? 1 : 0) - (arm[0].n ? 1 : 0); p[1] = (arm[2].n ? 1 : 0) - (arm[3].n ? 1 : 0); return p; };
  // A: red and blue change places. B: everybody in the game jumps. In the middle: pause
  press(B, X + 14.4, h, Z - 2.0, q => { q.cyl(0, 0.25, 0, 2.3, 1.1, col('#ff5a4a', 0.25), { seg: 32, r2: 2.1 }); q.box(0, 0.83, 0.1, 0.4, 0.06, 2.0, col('#ffffff'), G(1)); q.box(0, 0.83, -0.9, 1.4, 0.06, 0.36, col('#ffffff'), G(1)); for (const s of [-1, 1]) q.box(s * 0.7, 0.83, 0.15, 0.36, 0.06, 1.9, col('#ffffff'), G(1)); q.box(0, 0.835, 0.1, 0.42, 0.06, 0.0 + 2.1, col('#ff5a4a'), G(1)); q.box(0, 0.84, 0.25, 1.2, 0.05, 0.36, col('#ffffff'), G(1)); }, () => T.toggle(), { hx: 2.0, top: 0.8 });
  press(B, X + 8.6, h, Z + 2.4, q => { q.cyl(0, 0.25, 0, 2.3, 1.1, col('#ffc93a', 0.2), { seg: 32, r2: 2.1 }); for (const y of [-0.9, 0.05, 1.0]) q.box(0.1, 0.83, y, 1.2, 0.06, 0.34, col('#5a3a10'), G(1)); q.box(-0.55, 0.83, 0.05, 0.36, 0.06, 2.2, col('#5a3a10'), G(1)); for (const y of [-0.42, 0.54]) q.box(0.72, 0.83, y, 0.34, 0.06, 0.66, col('#5a3a10'), G(1)); }, () => T.hop(), { hx: 2.0, top: 0.8 });
  press(B, X, h, Z - 3.6, q => { q.box(0, 0.12, 0, 4.6, 0.8, 2.0, col('#2a2d38'), { s: 2 }); for (const s of [-1, 1]) q.box(s * 0.4, 0.54, 0, 0.36, 0.06, 1.1, col('#ffffff'), G(1)); }, () => { T.st.pause = T.st.pause > 0 ? 0 : 5; B.ev('click', { x: X, y: 4, z: Z }, -1, 1); }, { hx: 2.2, hz: 1.0, top: 0.52 });
  K.cable([[X, 1.2, Z - 7.6], [X + 2, 0.4, Z - 12], [X - 7, 0.35, Z - 13.5], [X - 24, 0.35, Z - 11], [-36, 0.4, 32], [-41, 0.6, 24], [-41, 4, 12], [-30, 6, 6]], 0.34, 'plain:#2a2d38:0.6'); P.at(X - 20.5, 0, Z + 5, 0.4, () => { P.box(0, 0.55, 0, 4, 1.1, 2.6, 'plain:#c8472d:0.5', { s: 3 }); }); P.box(X + 21, 0.55, Z + 4, 3.2, 1.1, 3.2, 'plain:#4f86c6:0.5', { s: 3 });
}
function remote(B, P, K, T) {
  const x = 27, z = 47, a = -0.35, h = 1.5; P.at(x, 0, z, a, () => { P.box(0, h / 2, 0, 7.6, h, 24, 'plain:#23252d:0.42', { s: 4 }); P.box(0, h + 0.03, 0, 7.0, 0.06, 23.2, 'plain:#30333e:0.45', G(4)); P.cyl(0, h + 0.1, -9.6, 0.9, 0.3, col('#ff4a3a', 0.6), G(1, { seg: 20 })); for (let i = 0; i < 6; i++) P.cyl(-2 + (i % 3) * 2, h + 0.12, 7 + Math.floor(i / 3) * 2.2, 0.7, 0.24, col('#5a5f70'), G(1, { seg: 16 })); P.box(0, h * 0.5, -12.1, 5, 0.9, 0.4, 'plain:#5a1a1a:0.15', G(2)); P.box(-6.2, 0.4, 3, 3.4, 0.8, 5, 'plain:#e8c24a:0.6', { s: 3 }); });
  const pic = { sun: q => { q.cyl(0, 0.72, 0, 0.75, 0.06, col('#fff3b0', 0.8), G(1, { seg: 22 })); for (let i = 0; i < 8; i++) q.at(0, 0.72, 0, i * PI / 4, () => q.box(0, 0, 1.25, 0.24, 0.06, 0.5, col('#fff3b0', 0.8), G(1))); }, snow: q => { for (let i = 0; i < 3; i++) q.at(0, 0.72, 0, i * PI / 3, () => { q.box(0, 0, 0, 0.24, 0.06, 2.8, col('#ffffff', 0.8), G(1)); for (const s of [-1, 1]) q.box(0, 0, s * 1.0, 0.9, 0.06, 0.2, col('#ffffff', 0.8), G(1)); }); }, bloom: q => { for (let i = 0; i < 5; i++) q.at(0, 0, 0, i * PI * 0.4, () => q.cyl(0, 0.71, 0.85, 0.56, 0.06, col('#ffd0e8', 0.6), G(1, { seg: 18 }))); q.cyl(0, 0.74, 0, 0.5, 0.08, col('#ffe14a', 0.8), G(1, { seg: 18 })); } };
  [['sun', '#e8a02e'], ['snow', '#4a7fe0'], ['bloom', '#d85a92']].forEach(([k, c], i) => { const d = -5.6 + i * 4.6; press(B, x + S(a) * d, h, z + C(a) * d, q => { q.box(0, 0.2, 0, 5.4, 1.0, 3.6, col(c, 0.12), { s: 3 }); pic[k](q); }, p => T.channel(i, { x: p.cur.p.x, y: 3, z: p.cur.p.z }), { hx: 2.6, hz: 1.7, yaw: a, top: 0.7 }); }); void K;
}
// the aerial: a board on a pivot. The picture is clear only while it leans the right way, and the right way wanders
function aerial(B, P, K, T) {
  const x = -34, z = 47, y = 3.6, st = { a: 0, v: 0, s: 1 }, want = t => 0.20 * S(t * 0.42) + 0.06 * S(t * 1.1); P.cyl(x, 0.9, z, 4.2, 1.8, 'plain:#3a3632:0.45', { seg: 30, r2: 3.4 }); P.cyl(x, 2.4, z, 1.2, 1.6, STEEL, { seg: 20, r2: 0.7 }); P.box(x + 7.6, 0.8, z + 2.6, 4, 1.6, 4, 'plain:#c8472d:0.5', { s: 3 }); P.box(x - 7.6, 0.8, z + 2.6, 4, 1.6, 4, 'plain:#4f86c6:0.5', { s: 3 });
  const q = B.solid(x, y, z, b => { b.box(0, 0, 0, 19, 0.5, 5.0, 'veneer:#a87a4e:0.5', { s: 4 }); b.box(0, 0.35, 0, 3.2, 0.5, 3.2, 'plain:#3a3632:0.45', { s: 2 }); for (const s of [-1, 1]) { b.box(s * 9.1, 0.3, 0, 0.5, 0.5, 5.0, col(s < 0 ? '#4f86c6' : '#c8472d'), { s: 2 }); b.tilt(s * 4.6, 7.6, -1.5, 0, 0, -s * 0.52, () => { b.cyl(0, 0, 0, 0.16, 15, STEEL, { seg: 12, tag: 'ghost' }); b.cyl(0, -4, 0, 0.26, 7, STEEL, { seg: 12, tag: 'ghost' }); b.cyl(0, 7.6, 0, 0.36, 0.5, col('#c8472d'), { seg: 14, tag: 'ghost' }); }); } }); B.meta.set(q.b.handle, { nograb: true });
  B.devices.push({ kind: 'aerial', step: dt => { let m = 0; for (const p of B.players) if (p.ground && p.groundBody && p.groundBody.handle === q.b.handle) m += cl(p.cur.p.x - x, -9, 9); const to = cl(m * 0.045, -0.36, 0.36); st.v += ((to - st.a) * 14 - st.v * 6) * dt; st.a = cl(st.a + st.v * dt, -0.38, 0.38); q.b.setNextKinematicRotation({ x: 0, y: 0, z: S(-st.a / 2), w: C(st.a / 2) }); const near = Math.abs(st.a - want(B.time)) < 0.12; st.s = near ? 1 : 0; } }); T.aerial = () => st.s;
  // three lamps on the foot, and an arrow that shows where the signal is
  const g = live(new THREE.Group()), ar = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 4), new THREE.MeshStandardMaterial({ color: '#7fff8a', emissive: '#4fff6a', emissiveIntensity: 1.4 })); g.add(ar); B.root.add(g); g.position.set(x, 0, z); B.anim.push(t => { const on = B.tube && B.tube.st.far && !B.tube.solo, a = want(t), r = q.g.quaternion, c = -2 * Math.asin(cl(r.z, -1, 1)); g.visible = !!on; ar.position.set(cl(a / 0.045, -8.6, 8.6), 4.9 + 0.3 * S(t * 5) - a * 8 * 0, 0); ar.position.y = 6.2 + 0.3 * S(t * 5); ar.rotation.set(PI, 0, 0); ar.material.color.set(Math.abs(c - a) < 0.12 ? '#7fff8a' : '#ff6a4a'); ar.material.emissive.copy(ar.material.color); }); void V3; void K; void HID;
}
