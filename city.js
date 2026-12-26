// Palmiye: a town by the sea to drive, shoot, swim and break into houses in (13.0). A grid of streets between a long beach and the harbour,
// hotels along the shore, towers in the middle, and a villa on the hill where somebody forgot to lock the door.
import R from './vendor/rapier.mjs';
import { THREE, waterMesh, mulberry } from './gfx.js';
import { realTerrain, grassCarpet, realRock } from './nature.js';
import { Y0, KERB, AX, SZ, EDGE, VILLA, colOf, rowOf, cityTerrain } from './cityplan.js';
export { cityTerrain } from './cityplan.js';
import { Walls, STYLE, streetMesh } from './facade.js';
import { plainW } from './arenas.js';
import { ghost } from './kit.js';
import './traffic.js';
import { FolkView } from './traffic.js';
import { cityDay } from './cityday.js';
import { Rooms } from './rooms.js';
import { seaHouse, seaGarden } from './homes.js';
import { cityEvent, cityLife } from './citylife.js';
import { villa, villaPalms } from './villa.js';
import { hallSnap, hallApply } from './salon.js';
import { ROAD } from './cars.js';
import { palms, trees, plant, plantAll } from './greens.js';
import { sewAll, lamps, lights, bench, bin, hydrant, planter, umbrella, sunbed, awning, acUnit, tank, meter, busStop, SIGNS } from './street.js';
const V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, D = R.ColliderDesc, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); }, qY = a => ({ x: 0, y: S(a / 2), z: 0, w: C(a / 2) });

/* ---------------- houses ---------------- */
const PASTEL = ['#f2b8b5', '#f6d9a8', '#bfe0d6', '#f7f0e2', '#c6d6ee', '#f3cfd8', '#e6e0f2', '#f9e3c0', '#b9dbe4'], BRICK = ['#8c5a48', '#96694f', '#74493d', '#a58168'], STONE = ['#d8cdb8', '#c9bfae', '#e6dfd0', '#b9b2a6', '#d9c7a6'], TOWER = ['#c9d2da', '#e6e4de', '#9aa7b3', '#d7c9b5'];
// o: { floors, style, col, gf, shop, roof }
let LOTS = [];
function house(P, W, L, x, z, w, d, o, sides) {
  const fh = o.fh || 3.2, gf = o.gf ?? (o.shop ? 4.2 : 0), h = gf + fh * o.floors + 0.6, y1 = Y0 + KERB + h, y0 = Y0 + KERB; W.box(x, z, w, d, y0, y1, { style: o.style, fh, mw: o.mw || 3, col: o.col, seed: o.seed, gf, shop: o.shop || 0, lit: o.lit ?? 0.42, base: y0 }, sides || 'nesw'); L.push([x, y0 + h / 2, z, w, h, d]); LOTS.push([x, z, w, d, o.style === STYLE.brick ? '#c79a86' : o.style === STYLE.glass ? '#9fb0bd' : '#c3baaa']);
  // the roof: a parapet, gravel, and whatever ends up on roofs
  const TR = o.style === STYLE.brick ? 'stone:#b8a990' : o.style === STYLE.glass ? 'plain:#3a4048:0.5' : 'plaster:#e9e2d4'; P.box(x, y1 - 0.05, z, w, 0.1, d, 'plain:#8f8a82:0.95', ghost); for (const s of [-1, 1]) { P.box(x + s * (w / 2 - 0.1), y1 + 0.28, z, 0.34, 0.66, d + 0.14, TR, ghost); P.box(x, y1 + 0.28, z + s * (d / 2 - 0.1), w + 0.14, 0.66, 0.34, TR, ghost); }
  return { x, z, w, d, y0, y1, gf, fh, o };
}

const BAY = { id: 'city', theme: 'bay', music: 7, build: city, world: true, free: true, city: true, wx: ['clear', 'clear', 'clear', 'cloudy'] };
export { BAY as CITY_WORLD };

function city(B) {
  const T = cityTerrain(), r = mulberry(4242), w = B; LOTS = T.lots; LOTS.length = T.spots.length = 0; B.pools = []; const P = plainW(B, 0), W = new Walls(), SOL = []; P.grain = 2;
  B.killY = -30; B.mortal = true; B.water = 0; B.open = true; B.town = true; B.T = T; B.stars = []; B.races = []; B.stations = []; B.npcs = []; B.chunkSize = 120; B.cullDist = 720;
  B.heightfield(T); B.root.add(realTerrain(T, B.gfx.theme, { snowLine: 999, detail: B.gfx.quality === 'low' ? 0 : 1 })); const wm = waterMesh(heightTex(T), B.gfx.theme); B.root.add(wm); B.anim.push(t => wm.userData.tick(t)); B.waterMesh = wm;
  B.checkpoint(-29, 13.1, -193, 0, { w: 8, d: 8, yaw: PI, hidden: true });
  // one level floor under the whole town; streets are painted on it, pavements stand on it
  B.staticCol(D.cuboid((176 + 171.5) / 2, 1, (150 + 136) / 2), (176 - 171.5) / 2, Y0 - 1, (150 - 136) / 2); B.root.add(streetMesh(EDGE.x0, EDGE.x1, EDGE.z0, EDGE.z1, Y0 + 0.004, AX, SZ));
  const PAVE = 'pave:#cfc8bb:0.95', KST = 'concrete:#c9c4ba:0.9', pave = (x0, x1, z0, z1, m = PAVE) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wd = x1 - x0, d = z1 - z0; P.box(cx, Y0 + KERB / 2 - 0.1, cz, wd - 0.3, KERB + 0.2, d - 0.3, m, { tag: 'ghost', s: 6 }); for (const s of [-1, 1]) { P.box(cx + s * (wd / 2 - 0.11), Y0 + KERB / 2 - 0.1, cz, 0.22, KERB + 0.21, d, KST, ghost); P.box(cx, Y0 + KERB / 2 - 0.1, cz + s * (d / 2 - 0.11), wd, KERB + 0.21, 0.22, KST, ghost); } B.staticCol(D.cuboid(wd / 2, KERB / 2, d / 2), cx, Y0 + KERB / 2, cz); };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) pave(...colOf(i), ...rowOf(j));
  // the boulevard's green strip, the promenade, the quay, the southern strip
  for (let j = 0; j < 4; j++) { const [z0, z1] = rowOf(j); pave(-16.2, -11.8, z0 + 1.5, z1 - 1.5, 'grass:#5c7838:1'); } pave(-171.5, EDGE.x0, EDGE.z0, EDGE.z1, 'pave:#e2cfae:0.95'); pave(EDGE.x1, 176, EDGE.z0, EDGE.z1, 'concrete:#b4afa6:0.95'); pave(-171.5, 176, EDGE.z1, 150, 'pave:#cbc3b4:0.95');
  const K = { B, P, W, SOL, r, T };
  shore(K); for (let i = 1; i < 4; i++) for (let j = 0; j < 4; j++) blockOf(K, i, j);
  B.root.add(W.mesh()); for (const [x, y, z, a, b, c] of SOL) B.staticCol(D.cuboid(a / 2, b / 2, c / 2), x, y, z);
  dress(K); gardens(K); places(K); villa(K); SIGNS.flush(B); sewAll(B); plantAll(B);
  // cars at the kerb, cars in the lanes, people on the pavements
  const PK = [['sport', '#b3161f', ''], ['classic', '#6fb7d6', 'two'], ['suv', '#14171c', ''], ['sport', '#e0a713', 'stripes'], ['boxy', '#e9ecef', ''], ['sedan', '#1f4fa8', ''], ['pickup', '#d9632a', ''], ['sport', '#e9ecef', ''], ['classic', '#e9c23a', 'two'], ['van', '#6fb7d6', '']], park = (x, z, yaw, k) => { const [model, color, deco] = PK[k % PK.length]; B.car(x, Y0 - ROAD + 0.05, z, yaw, { model, color, deco, two: deco === 'stripes' ? '#14171c' : '#f3efe4' }); };
  park(-144.6, 22, PI, 0); park(-144.6, 14.5, PI, 1); [[-144.6, 44, PI], [-155.4, 6 + 12, 0], [-144.6, -28, PI], [-155.4, -40, 0], [-144.6, 92, PI], [-155.4, 100, 0], [-144.6, -100, PI], [-155.4, -88, 0], [-77.4, 30, 0], [-86.6, -30, PI]].forEach(([x, z, a], k) => park(x, z, a, k + 2));
  B.gunAt('pist', -142.6, Y0 + KERB, 33.5, 0.6); B.gunAt('smg', -143.2, Y0 + KERB, 48, 2.2); B.gunAt('pump', -141.0, Y0 + KERB, 41.5, -0.8); B.gunAt('snipe', -163.5, Y0 + KERB, 36, 1.0);
  cityDay(B, B.pools);
  B.addTraffic(B.gfx.quality === 'low' ? 7 : 11); B.addFolk(); B.folkView = new FolkView(B, B.gfx); B.arenaEv = (e, v3, fx, c, view) => B.folkView.event(e, c, fx, v3) || cityEvent(B, e, v3, fx, c); cityLife(B);
  B.lvSnap = () => ({ d: B.drivers.map(v => v.ai ? 1 : 0).join(''), s: (B.switches || []).map(s => s.v).join(','), h: Math.round(B.dayShift), g: hallSnap(B) }); B.lvApply = o => { if (!o) return; hallApply(B, o.g); B.drivers.forEach((v, i) => { const d = B.folkView.drv.get(v); if (d) d.root.visible = o.d[i] === '1'; }); (o.s || '').split(',').forEach((v, i) => { const s = B.switches && B.switches[i]; if (s && v !== '') s.to(+v); }); B.dayShift = o.h; };
}
function heightTex(T) { const N = T.n + 1, d = new Uint8Array(N * N * 4), lo = -9, hi = 8; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const v = Math.round(cl((T.H[i * N + j] - lo) / (hi - lo)) * 255), k = (j * N + i) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; } const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; t.userData.perLevel = true; return { tex: t, x0: T.x0, z0: T.z0, size: T.size, hmin: lo, hmax: hi }; }

/* ---------------- the hotels on the shore ---------------- */
const YS = Y0 + KERB, WHT = 'plaster:#fbf7ee:0.8', NEON = ['#ff3d9a', '#29d3ff', '#ffb13d', '#7dff6a', '#b06bff', '#ff5a4a'];
function shore(K) {
  const { B, P, W, SOL, r } = K, names = ['FLAMINGO', 'MAVİ', 'PALMİYE', 'YAKAMOZ', 'MERCAN', 'GÜNBATIMI', 'DENİZATI', 'MARTI', 'LAGÜN', 'SEDEF', 'MEHTAP', 'KUMSAL']; let n = 0;
  for (let j = 0; j < 4; j++) {
    const [z0, z1] = rowOf(j), [x0, x1] = colOf(0), len = z1 - z0, lots = 3, lw = len / lots;
    for (let k = 0; k < lots; k++) { const c = z0 + (k + 0.5) * lw, floors = 3 + (n * 7 + k) % 3, dp = 20, x = x0 + 7.4 + dp / 2, wd = lw - 1.4, col = PASTEL[n % PASTEL.length], b = house(P, W, SOL, x, c, dp, wd, { floors, style: STYLE.deco, mw: 2.7, col, seed: 0.13 * n + 0.07, gf: 4.4, shop: 2, lit: 0.55 }, 'nesw'), f = x0 + 7.4, nc = NEON[n % NEON.length];
      // ledges over the windows, a stepped middle with a fin that carries the name, a terrace in front
      for (let q = 0; q < floors; q++) { const y = YS + b.gf + q * b.fh + b.fh * 0.83; P.box(f - 0.28, y, c, 0.62, 0.13, wd + 0.5, WHT, ghost); for (const s of [-1, 1]) P.box(f + 3, y, c + s * (wd / 2 + 0.14), 6, 0.13, 0.4, WHT, ghost); } P.box(f - 0.5, YS + b.gf - 0.15, c, 1.4, 0.3, wd + 0.3, WHT, ghost); const top = b.y1, fin = 2.6 + (n % 3) * 0.8; P.box(f + 0.15, (YS + b.gf + top + fin) / 2, c, 0.9, top + fin - YS - b.gf, 2.0, WHT, ghost); for (const s of [-1, 0, 1]) P.box(f - 0.36, (YS + b.gf + top + fin) / 2 + 0.2, c + s * 0.6, 0.14, top + fin - YS - b.gf - 0.8, 0.16, 'plain:' + PASTEL[(n + 3) % 9] + ':0.7', ghost); P.box(f + 0.1, top + 0.9, c, 0.6, 1.4, 5.4, WHT, ghost); P.box(f + 0.1, top + 1.8, c, 0.6, 0.6, 3.6, WHT, ghost);
      SIGNS.neon(B, f - 0.52, top + fin * 0.35 - 1.0, c, -H, names[n % names.length], nc, 1.0, true); B.pools.push([f - 2.5, c, 9, nc, 0.62, 0.8, 1.15], [f - 1.5, c, 6, '#ffd9a0', 0.55, 1, wd / 9]); for (const y of [YS + b.gf - 0.02, top - 0.35]) SIGNS.tube(B, f - (y < top - 1 ? 1.24 : 0.12), y, c, wd - 0.3, nc);
      P.box(f - 3.0, YS + 0.12, c, 4.8, 0.24, wd - 2.2, 'tiles:#e9dcc6:0.8'); for (const s of [-1, 1]) { planter(P, f - 5.0, YS + 0.24, c + s * (wd / 2 - 2.3), 0, 1.9, B); if ((n + s) % 3 === 0) for (let q = 0; q < 2; q++) plant(B, 'vine', f - 0.16, YS + b.gf - 1.25 + q * 0.05, c + s * (wd / 2 - 0.9 - q * 1.2), H, 0.92); } for (const [dx, dz, q] of [[-3.4, -3.6, 0], [-3.4, 3.6, 1], [-1.7, -5.4, 2], [-1.7, 5.4, 3]]) if (Math.abs(dz) < wd / 2 - 1.6) umbrella(P, f + dx, YS + 0.24, c + dz, ['#efe9dc', '#c94a40', '#2f7f8c', '#d99a34'][(n + q) % 4], true, B); for (const s of [-1, 1]) P.cyl(f - 0.9, YS + b.gf / 2 - 0.15, c + s * 1.7, 0.17, b.gf - 0.3, WHT, { seg: 12, tag: 'ghost' });
      roofs(P, b, r); n++; }
    // behind the hotels: plainer houses towards the next avenue
    for (let k = 0; k < 2; k++) { const c = z0 + (k + 0.5) * len / 2, b = house(P, W, SOL, x1 - 3.6 - 7.5, c, 15, len / 2 - 2.4, { floors: 3 + ((j * 3 + k * 5) % 4), style: k % 2 ? STYLE.flats : STYLE.brick, mw: 2.9, col: k % 2 ? PASTEL[(j + 4) % 9] : BRICK[(j + k) % 4], seed: 0.31 * j + 0.17 * k, shop: 1 }); roofs(P, b, r); shopFronts(K, b, 'e'); }
  }
}
// signs and awnings over the shops of one side of a house
function shopFronts(K, b, side) {
  const { B, P, r } = K, along = side === 'n' || side === 's', L = along ? b.w : b.d, n = Math.max(1, Math.floor(L / 4.6)), sw = L / n, yaw = { n: PI, s: 0, e: H, w: -H }[side], fx = side === 'e' ? b.x + b.w / 2 : side === 'w' ? b.x - b.w / 2 : b.x, fz = side === 's' ? b.z + b.d / 2 : side === 'n' ? b.z - b.d / 2 : b.z;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) * sw - L / 2, x = fx + C(yaw) * u, z = fz - S(yaw) * u; if (r() < 0.62) awning(P, x, b.y0 + b.gf - 1.02, z, yaw, sw - 0.5, ['#a83a36', '#2c6a58', '#2b4f86', '#c98f2c', '#5f3a70', '#c0683a'][Math.floor(r() * 6)], B); SIGNS.board(B, x, b.y0 + b.gf - 0.49, z, yaw, sw - 0.8, Math.floor(r() * 1e4)); B.pools.push([x + S(yaw) * 1.6, z + C(yaw) * 1.6, 4.4, r() < 0.6 ? '#ffd7a2' : '#d8e4ff', 0.5]); }
}
function roofs(P, b, r) { const y = b.y1, n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const x = b.x + (r() - 0.5) * (b.w - 5), z = b.z + (r() - 0.5) * (b.d - 5), k = r(); if (k < 0.5) acUnit(P, x, y, z, r() < 0.5 ? 0 : H); else if (k < 0.75) { P.box(x, y + 1.2, z, 3, 2.4, 2.6, 'plaster:#d8d0c2', ghost); P.box(x, y + 2.45, z, 3.3, 0.14, 2.9, 'plain:#6d6a66:0.8', ghost); } else if (b.o.floors < 9) tank(P, x, y, z); else for (let q = 0; q < 3; q++) P.box(x + q * 0.5, y + 2 + q * 0.7, z, 0.06, 4 + q * 1.4, 0.06, 'plain:#8a9097:0.4:0.6', ghost); } }

/* ---------------- the blocks behind ---------------- */
function blockOf(K, i, j) {
  const { B, P, W, SOL, r } = K, [x0, x1] = colOf(i), [z0, z1] = rowOf(j), wd = x1 - x0, d = z1 - z0, sd = i * 7 + j * 3, m = 3.6;
  const mid = i === 2 && (j === 1 || j === 2), tall = mid || (i === 3 && j === 1) || (i === 1 && j === 2);
  if (tall) { // towers on a low base
    const bx = (x0 + x1) / 2, bz = (z0 + z1) / 2, t = [[wd * 0.42, d * 0.42, 17 + sd % 9, STYLE.glass], [wd * 0.36, d * 0.5, 11 + sd % 7, STYLE.office]]; const [a, b] = t; let h = house(P, W, SOL, x0 + m + a[0] / 2, z0 + m + a[1] / 2, a[0], a[1], { floors: a[2], style: a[3], fh: 3.6, mw: 1.8, col: TOWER[sd % 4], seed: sd * 0.21, gf: 6, shop: 2, lit: 0.35 }); roofs(P, h, r); h = house(P, W, SOL, x1 - m - b[0] / 2, z1 - m - b[1] / 2, b[0], b[1], { floors: b[2], style: b[3], fh: 3.4, mw: 2.0, col: TOWER[(sd + 1) % 4], seed: sd * 0.37, gf: 5, shop: 1, lit: 0.4 }); roofs(P, h, r); shopFronts(K, h, 's'); shopFronts(K, h, 'e');
    h = house(P, W, SOL, x1 - m - 9, z0 + m + 7, 18, 14, { floors: 5 + sd % 4, style: STYLE.tower, mw: 3.4, col: '#ece8df', seed: sd * 0.11, shop: 1 }); roofs(P, h, r); shopFronts(K, h, 'n'); h = house(P, W, SOL, x0 + m + 8, z1 - m - 6.5, 16, 13, { floors: 4 + sd % 3, style: STYLE.brick, mw: 2.6, col: BRICK[sd % 4], seed: sd * 0.19, shop: 1 }); roofs(P, h, r); shopFronts(K, h, 's'); shopFronts(K, h, 'w'); void bx; void bz; return; }
  // rows of houses along the northern and the southern street, a yard between them
  for (const s of [0, 1]) { const dp = 15, z = s ? z1 - m - dp / 2 : z0 + m + dp / 2; let x = x0 + m; const n = 3 + (sd + s) % 2, end = x1 - m; for (let k = 0; k < n; k++) { const left = n - k, w = k === n - 1 ? end - x : (end - x) / left * (0.86 + r() * 0.28), st = [STYLE.flats, STYLE.brick, STYLE.flats, STYLE.tower, STYLE.brick][Math.floor(r() * 5)], h = house(P, W, SOL, x + w / 2, z, w - 0.02, dp, { floors: 2 + Math.floor(r() * 5), style: st, mw: 2.5 + r() * 0.9, col: st === STYLE.brick ? BRICK[Math.floor(r() * 4)] : r() < 0.6 ? PASTEL[Math.floor(r() * 9)] : STONE[Math.floor(r() * 5)], seed: r() * 9, shop: r() < 0.75 ? 1 : 0 }); roofs(P, h, r); if (h.gf) { shopFronts(K, h, s ? 's' : 'n'); if (k === 0) shopFronts(K, h, 'w'); if (k === n - 1) shopFronts(K, h, 'e'); } x += w; } }
}

/* ---------------- places you can go into ---------------- */
function places(K) {
  const { B, P } = K, Q = new Rooms(B, P); K.Q = Q;
  const L = [[-142, { wall: 'stucco:#f4dcc0:0.95', roof: '#c08a6c', door: '#2f6f86', trim: '#ffffff', sofa: '#4f7480', pillow: '#dba54a', seed: 1 }], [-124, { wall: 'stucco:#cfe0dc:0.95', roof: '#8f979c', door: '#c8553a', trim: '#fbf8f0', sofa: '#a8644a', pillow: '#e9dcc0', rug: '#2f5f6a', rug2: '#9a4a3a', kit: '#c9b48a', in2: 'stucco:#e8d8c0:0.95', in3: 'stucco:#cfd9e2:0.95', bed: '#b5694a', cur: '#d9c9a8', arm: '#5f7a5a', seed: 2 }], [-106, { wall: 'stucco:#f0c9c4:0.95', roof: '#a87c68', door: '#e0a832', trim: '#ffffff', sofa: '#7a6a8a', pillow: '#e88aa6', rug: '#5a4a7a', kit: '#8a9fb0', in2: 'stucco:#e6d0da:0.95', bed: '#8a7aa0', cur: '#e9d4dc', fr: '#d9705a', seed: 3 }]];
  P.rooms = P.rooms || {}; for (const [x, o] of L) { o.room = 'sea' + o.seed; seaHouse(Q, x, YS, 146, PI, o); const pane = Q.dusk(); Q.finish(); P.rooms[o.room] = { box: [x - 6.3, YS, 141.2, x + 6.3, YS + 6.6, 150.8], d: 34, not: pane }; seaGarden(Q, x, YS, 146, PI, o); B.T.lots.push([x, 146, 12, 9, '#d9b08a']); } Q.finish();
}

/* ---------------- lawns, trees and flower beds ---------------- */
function gardens(K) {
  const { B, P, r, T } = K, TR = []; void P;
  for (const i of [1, 3, 4]) for (let j = 0; j < 4; j++) { const [a, b] = rowOf(j); for (let z = a + 9; z < b - 6; z += 11.5) for (const s of [-1, 1]) if (r() < 0.8 && !(i === 4 && s > 0)) TR.push([AX[i][0] + s * (AX[i][1] + 1.35), YS, z + s * 2, 0.50 + r() * 0.14, r() < 0.25 ? 'birch' : 'oak']); }
  for (let j = 0; j < 5; j++) if (j !== 2) for (let i = 1; i < 4; i++) { const [a, b] = colOf(i); for (let x = a + 12; x < b - 8; x += 13) TR.push([x, YS, SZ[j][0] + (j % 2 ? 1 : -1) * (SZ[j][1] + 1.35), 0.48 + r() * 0.14, 'oak']); } trees(B, TR);
  for (const [x, y, z] of TR) { P.box(x, y + 0.02, z, 1.1, 0.06, 1.1, 'dirt:#4a3828:1', ghost); for (const s of [-1, 1]) { P.box(x + s * 0.57, y + 0.04, z, 0.07, 0.09, 1.2, 'concrete:#a9a49a:0.9', ghost); P.box(x, y + 0.04, z + s * 0.57, 1.2, 0.09, 0.07, 'concrete:#a9a49a:0.9', ghost); } }
  // the boulevard: clipped hedges, agaves between the palms
  for (let j = 0; j < 4; j++) { const [a, b] = rowOf(j); for (let z = a + 3; z < b - 3; z += 0.98) for (const s of [-1, 1]) if (Math.abs((z - a) % 14 - 7) > 1.6) plant(B, 'hedge', -14 + s * 1.65, YS - 0.02, z, H + (r() - 0.5) * 0.06, 0.62 + r() * 0.04); for (let z = a + 4; z < b - 4; z += 5) { plant(B, r() < 0.5 ? 'agave' : 'mixed', -14 + (r() - 0.5) * 0.9, YS, z + 1.4, r() * 6, 1 + r() * 0.4); } }
  // the hill: rocks, bushes, pines
  const pine = []; for (let i = 0; i < 150; i++) { const x = -190 + r() * 380, z = -330 + r() * 190, h = T.at(x, z); if (h < 2.4 || z > -141 || Math.abs(x - VILLA.x + 4) < 58 && Math.abs(z - VILLA.z + 6) < 42 || T.hill.some(p => Math.hypot(p.x - x, p.z - z) < 7)) continue; const k = r(); if (k < 0.45) pine.push([x, h, z, 0.55 + r() * 0.35, r() < 0.7 ? 'pine' : 'oak']); else if (k < 0.75) { for (let q = 0; q < 3; q++) plant(B, 'round', x + (r() - 0.5) * 2.4, T.at(x, z) - 0.05, z + (r() - 0.5) * 2.4, r() * 6, 1.3 + r() * 1.2); } else { const s = 0.5 + r() * 1.3; B.add(realRock(i, s, r() < 0.5), x, h - s * 0.2, z); B.staticCol(D.ball(s * 0.6), x, h, z); } } trees(B, pine);
  const q = B.gfx.quality; if (q !== 'low') { const o = { radius: q === 'high' ? 34 : 24, count: q === 'high' ? 34000 : 15000, c1: '#3a5a26', c2: '#86a24c' }, near = { x0: -149, z0: -137, size: 270, at: T.at }, A = grassCarpet(near, (x, z) => Math.abs(x + 14) < 1.75 && !SZ.some(s => Math.abs(z - s[0]) < s[1] + 2) ? 1 : 0, o), Z = grassCarpet(T, (x, z) => z < -141 && T.at(x, z) > 3.6 && !T.hill.some(p => Math.hypot(p.x - x, p.z - z) < 5) && !(Math.abs(x - VILLA.x + 4) < 47 && Math.abs(z - VILLA.z + 6) < 31) ? 0.9 : 0, o); B.root.add(A, Z);
    B.anim.push(() => { const c = B.gfx._cams; if (!c || !c[0]) return; const p = c[0].position; A.visible = Math.abs(p.x + 14) < 40 && p.z > EDGE.z0 - 20; Z.visible = p.z < -112; for (const g of [A, Z]) if (g.visible) g.userData.follow(c[0], c.length > 1); }); }
}

/* ---------------- what stands in the streets ---------------- */
function dress(K) {
  const { B, P, r, T } = K, PL = [], LP = []; void T;
  for (let z = EDGE.z0 + 6; z < EDGE.z1 - 2; z += 9.2) { PL.push([-159.6, YS, z, 1 + r() * 0.25]); if (!SZ.some(q => Math.abs(z - q[0]) < q[1] + 2)) PL.push([-140.8, YS, z + 4, 0.9 + r() * 0.3]); } for (let j = 0; j < 4; j++) { const [a, b] = rowOf(j); for (let z = a + 6; z < b - 4; z += 10) PL.push([-14, YS, z, 1.05 + r() * 0.3]); } for (let i = 0; i < 46; i++) { const z = EDGE.z0 + 4 + r() * 260, x = -178 - r() * 12; PL.push([x, T.at(x, z), z, 0.85 + r() * 0.4]); }
  for (const [x, , z, s] of villaPalms()) PL.push([x, T.at(x, z), z, s]); palms(B, PL); for (const [x, y, z] of PL) B.staticCol(D.cylinder(1.6, 0.17), x, y + 1.6, z);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const [a, b] = rowOf(j); for (const q of [0.2, 0.5, 0.8]) { const z = a + (b - a) * q; for (const s of [-1, 1]) if (!(i === 4 && s > 0 && q === 0.5)) LP.push([AX[i][0] + s * (AX[i][1] + 0.7), YS, z, s > 0 ? -H : H]); } } for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { const [a, b] = colOf(i); for (const q of [0.25, 0.75]) { const x = a + (b - a) * q; LP.push([x, YS, SZ[j][0] - SZ[j][1] - 0.7, 0]); LP.push([x, YS, SZ[j][0] + SZ[j][1] + 0.7, PI]); } } lamps(B, LP);
  const TL = []; for (const a of AX) for (const z of SZ) for (const [sx, sz, yw] of [[1, 1, PI], [-1, -1, 0], [1, -1, H], [-1, 1, -H]]) TL.push([a[0] + sx * (a[1] + 0.6), YS, z[0] + sz * (z[1] + 0.6), yw, yw === 0 || yw === PI ? 0 : 1]); lights(B, TL);
  for (let j = 0; j < 4; j++) { const [a, b] = rowOf(j); for (let i = 0; i < 5; i++) { const x = AX[i][0] + AX[i][1] + 1.0, xx = AX[i][0] - AX[i][1] - 1.0; if (i < 4) { bench(P, x + 0.2, YS, a + (b - a) * 0.36, H); bin(P, x, YS, a + (b - a) * 0.41); hydrant(P, x - 0.2, YS, a + (b - a) * 0.67); } if (i) { bench(P, xx - 0.2, YS, a + (b - a) * 0.64, -H); bin(P, xx, YS, a + (b - a) * 0.59); } } for (let k = 0; k < 7; k++) meter(P, -142.0, YS, a + 5 + k * 6.4, -H); }
  for (let z = EDGE.z0 + 10; z < EDGE.z1; z += 18.4) { bench(P, -169.6, YS, z, H * 3); bin(P, -169.4, YS, z + 1.6); } busStop(B, P, -28.6, YS, 28, -H); busStop(B, P, 1.4 - 0.8, YS, -40, H);
  // the beach
  const col = ['#e8574a', '#f0b43c', '#2f8f9f', '#f2efe6', '#e88aa6']; for (let z = EDGE.z0 + 8; z < EDGE.z1 - 4; z += 6.2) for (const x of [-187, -194.5, -201]) { if (r() < 0.32) continue; const X = x + (r() - 0.5) * 2.4, Z = z + (r() - 0.5) * 2, y = T.at(X, Z), c = col[Math.floor(r() * 5)]; umbrella(P, X, y - 0.05, Z, c, false, B); for (const s of [-1, 1]) sunbed(P, X + 0.3, y, Z + s * 1.1, -H + (r() - 0.5) * 0.3, c); }
}
