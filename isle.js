// The island of Paytak (13.0): a village on a bay, a road all the way round, a river, a mountain with snow-white rocks, woods, a farm, a fort,
// beaches - and houses with open doors everywhere, the biggest of them on the cliff in the north. What stands where is in isleplan.js.
import R from './vendor/rapier.mjs';
import { THREE, waterMesh, mulberry } from './gfx.js';
import { realTerrain, grassCarpet } from './nature.js';
import { isleTerrain, IMAP, MO, LAKE, FALL, SQUARE, PADS, BRIDGES } from './isleplan.js';
import { plainW } from './arenas.js';
import { ghost } from './kit.js';
import { woods, rocks } from './woods.js';
import { lay, stoneBridge, wayOf, Rider } from './roads.js';
import { FolkView, folkOn } from './traffic.js';
import { cityDay, DAY_T } from './cityday.js';
import { Rooms } from './rooms.js';
import { seaHouse, seaGarden } from './homes.js';
import { cityEvent, cityLife } from './citylife.js';
import { villa, villaPalms } from './villa.js';
import { hallSnap, hallApply } from './salon.js';
import { ROAD } from './cars.js';
import { palms, plant, plantAll } from './greens.js';
import { sewAll, SIGNS } from './street.js';
import { village } from './village2.js';
import { places } from './places.js';
import { sagaSetup } from './sagaplot.js';
const V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, D = R.ColliderDesc, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); };
// the same island with the story on it
export const SAGA_WORLD = { id: 'saga', theme: 'bay', music: 7, build: B => isle(B, sagaSetup), world: true, free: true, city: true, isle: true, saga: true, wx: ['clear'] };
export const ISLE_WORLD = { id: 'isle', theme: 'bay', music: 7, build: B => isle(B), world: true, free: true, city: true, isle: true, wx: ['clear', 'clear', 'clear', 'cloudy'] };

function heightTex(T) { const N = T.n + 1, d = new Uint8Array(N * N * 4), lo = -9, hi = 8; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const v = Math.round(cl((T.H[i * N + j] - lo) / (hi - lo)) * 255), k = (j * N + i) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; } const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; t.userData.perLevel = true; return { tex: t, x0: T.x0, z0: T.z0, size: T.size, hmin: lo, hmax: hi }; }

function isle(B, more) {
  const T = isleTerrain(), at = T.at, r = mulberry(4711), q = B.gfx.quality; T.lots.length = T.spots.length = 0; B.pools = [];
  B.killY = -30; B.water = 0; B.open = true; B.town = true; B.T = T; B.stars = []; B.races = []; B.stations = []; B.npcs = []; B.chunkSize = 120; B.cullDist = 780; const P = plainW(B, 0); P.grain = 2;
  B.heightfield(T); B.root.add(realTerrain(T, B.gfx.theme, { snowLine: 999, detail: q === 'low' ? 0 : 1 })); const wm = waterMesh(heightTex(T), B.gfx.theme); B.root.add(wm); B.anim.push(t => wm.userData.tick(t)); B.waterMesh = wm;
  B.checkpoint(-14, at(-14, 131), 131, 0, { w: 8, d: 8, yaw: PI, hidden: true });
  lay(B, T.roads, { drive: 'pave', fort: 'dirt' });
  // K.keep: where nothing grows, [x, z, radius] or [x0, x1, z0, z1]
  const K = { B, P, T, r, at, Q: new Rooms(B, P), keep: [], PL: [], later: [], ways: [] }; const Q = K.Q;
  for (const [x, z] of BRIDGES) { const c = T.road(x, z), [px, pz, dx, dz, y] = c.p; stoneBridge(P, px, pz, Math.atan2(dx, dz), 25, c.R.w, y); K.keep.push([px, pz, 15]); }
  K.spot = (x, y, z, r1, t, on) => { const s = { i: B.spots.length, x, y, z, r: r1, t, on }; B.spots.push(s); return s; }; waterfall(K); village(K); places(K); for (const [x, , z, s] of villaPalms(MO)) K.PL.push([x, at(x, z), z, s]); villa(K, MO); K.keep.push([MO.x - 58, MO.x + 34, MO.z - 28, MO.z + 36]); void Q;
  if (more) more(K); B.mortal = true; B.safeAt = [[-31, 88, 2.4], [-14, 128, PI], [-86, 148, 0], [116, 128, 0], [-200, 100, PI], [150, 76, 0], [MO.x + 14, MO.z + 24, PI], [250, 142, 0.8], [-228, -30, -H], [-40, -60, 0], [60, -92, 1.2], [210, 60, -1], [150, 22, 2]].map(([x, z, yaw]) => ({ x, y: 0, z, yaw }));
  greenery(K); SIGNS.flush(B); sewAll(B); palms(B, K.PL); for (const [x, y, z] of K.PL) B.staticCol(D.cylinder(1.6, 0.17), x, y + 1.6, z); plantAll(B);
  // cars that wait for somebody, cars that go round
  B.addTraffic(more ? (q === 'low' ? 3 : 4) : q === 'low' ? 5 : 8, traffic(B, T)); B.DAY_T = DAY_T; walks(K); if (K.ways.length) { B.addFolk(folkOn(K.ways, i => q === 'low' ? Math.ceil(K.ways[i].n / 2) : K.ways[i].n, floorOf(B, at))); B.folkView = new FolkView(B, B.gfx); }
  { const fl = floorOf(B, at); for (const s of B.safeAt) s.y = fl(s.x, s.z); B.floorAt = fl; }
  cityDay(B, B.pools, { x0: IMAP.x0, z0: IMAP.z0, size: IMAP.size, y: 3, at });
  B.arenaEv = (e, v3, fx, c) => (B.folkView && B.folkView.event(e, c, fx, v3)) || cityEvent(B, e, v3, fx, c); cityLife(B); if (!B.drivers) B.drivers = [];
  B.lvSnap = () => ({ d: B.drivers.map(v => v.ai ? 1 : 0).join(''), s: (B.switches || []).map(s => s.v).join(','), h: Math.round(B.dayShift), g: hallSnap(B) }); B.lvApply = o => { if (!o) return; hallApply(B, o.g); B.drivers.forEach((v, i) => { const d = B.folkView && B.folkView.drv.get(v); if (d) d.root.visible = o.d[i] === '1'; }); (o.s || '').split(',').forEach((v, i) => { const s = B.switches && B.switches[i]; if (s && v !== '') s.to(+v); }); B.dayShift = o.h; };
}
const traffic = (B, T) => { const E = T.roads, W0 = wayOf(E, [['coast', -14, 118, 250, -28, true], ['coast', 250, -28, -14, 118]]), W1 = wayOf(E, [['coast', -14, 118, 246, 2, true], ['valley', 246, 2, -14, 118]]), rev = w => wayRev(w); const L = [W0, rev(W0), W1, rev(W1)]; B.carWays = L; return (w, v, r, k) => new Rider(w, v, r, L, k % L.length); };
const wayRev = w => new w.constructor(w.P.slice().reverse());

/* ---------------- people who go for a walk ---------------- */
// the height of whatever one can stand on: measured once for each half metre, smooth in between
export function floorOf(B, at) {
  const M = new Map(), E = R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_KINEMATIC, g = 0.5, h = (i, j) => { const k = i * 4096 + j; let v = M.get(k); if (v === undefined) { const x = i * g, z = j * g, rd = B.T.road(x, z), y = Math.max(at(x, z), rd.d < 0.3 && rd.p ? rd.p[4] : -99); if (!B.qpReady) { B.qpReady = true; B.pw.step(); } const t = B.pw.castRay(new R.Ray({ x, y: y + 1.5, z }, { x: 0, y: -1, z: 0 }), 2.6, true, E); v = t ? y + 1.5 - t.timeOfImpact : y; M.set(k, v); } return v; };
  return (x, z) => { const u = x / g, v = z / g, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
}
function walks(K) {
  const { T } = K, add = (n, P, w) => { P.n = n; P.wide = w; K.ways.push(P); };
  // down one side of a road and back on the other
  const along = (n, id, s0, s1, off = 0.3) => { const Q = T.roads.find(q => q.id === id), L = [], Z = []; let s = 0; for (let i = 0; i < Q.pts.length - 1; i++) { const a = Q.pts[i], b = Q.pts[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, o = Q.w / 2 + off; if (s >= s0 && s <= s1) { L.push([a.x - dz * o, a.z + dx * o]); Z.push([a.x + dz * o, a.z - dx * o]); } s += l; } add(n, [...L, ...Z.reverse()], 0.3); };
  along(8, 'valley', 12, 42); along(6, 'valley', 58, 104); along(6, 'west', 20, 88); along(5, 'farm', 20, 44); along(5, 'coast', 66, 106);
  add(6, [[-31, 126.3], [-10, 126.3], [10.5, 126.3], [10.5, 128.8], [-10, 129.7], [-31, 129.7]]); // the quay
  add(7, WALKS.fair); add(4, WALKS.hotel); add(4, WALKS.beach); add(4, WALKS.sea);
}
// in the funfair, before the hotel, on the sand
const WALKS = { fair: [[116, 126], [118.4, 134], [118.4, 143], [126, 146], [133, 147.5], [126, 150], [112, 149.5], [104, 148.5], [113.6, 144], [114.4, 134]], hotel: [[-226, 96], [-200, 97], [-184, 99], [-184, 103], [-206, 103], [-226, 101]], beach: [[64, 128], [78, 143], [86, 152], [88, 157], [76, 147], [63, 131]], sea: [[-108, 149.4], [-90, 149.8], [-79, 149.8], [-79, 152.4], [-90, 152.4], [-108, 152.2]] };

/* ---------------- the water that comes down from the mountain ---------------- */
function waterfall(K) {
  const { B, P } = K, x0 = FALL.x, z0 = FALL.z, y1 = K.at(x0 + 3, z0 - 3), a = Math.atan2(LAKE.x - x0, LAKE.z - z0), n = 18, w = 6.2, pos = [], uv = [], idx = []; const top = Math.max(12, y1 - 0.5); for (let i = 0; i <= n; i++) { const t = i / n, y = top * (1 - t * t) - 0.2, f = 1.5 + 6.5 * t; for (let j = 0; j <= 6; j++) { const u = (j / 6 - 0.5) * w * (1 + t * 0.35), b = S(j * 2.1 + i) * 0.12; pos.push(x0 + S(a) * (f + b) + C(a) * u, y, z0 + C(a) * (f + b) - S(a) * u); uv.push(j / 6, t * top / 6); } if (i) for (let j = 0; j < 6; j++) { const c = i * 7 + j, d = c - 7; idx.push(d, c, d + 1, d + 1, c, c + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const c = document.createElement('canvas'); c.width = 256; c.height = 512; { const x = c.getContext('2d'), r = mulberry(3); x.clearRect(0, 0, 256, 512); for (let i = 0; i < 700; i++) { const X = r() * 256, Y = r() * 512, l = 30 + r() * 140, q = 0.08 + r() * 0.4, e = Math.min(1, Math.min(X, 256 - X) / 30); x.strokeStyle = `rgba(255,255,255,${q * e})`; x.lineWidth = 1 + r() * 5; for (const o of [0, -512]) { x.beginPath(); x.moveTo(X, Y + o); x.lineTo(X + (r() - 0.5) * 8, Y + l + o); x.stroke(); } } } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.userData.perLevel = true;
  for (const [k, s, o] of [['#cfeaf2', 1.6, 0.95], ['#ffffff', 2.3, 0.7]]) { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: o > 0.9 ? t : t.clone(), color: k, transparent: true, opacity: o, roughness: 0.25, depthWrite: false, side: THREE.DoubleSide })); m.material.map.needsUpdate = true; if (o < 0.9) { m.position.y = 0.05; m.position.x += S(a) * 0.25; m.position.z += C(a) * 0.25; } m.userData.noBatch = m.userData.noCull = true; m.renderOrder = 3; B.root.add(m); B.anim.push(q => { m.material.map.offset.y = (q * s * 0.55) % 1; }); }
  const foot = new V3(x0 + S(a) * 8.2, 0.3, z0 + C(a) * 8.2), lip = new V3(x0 + S(a) * 1.8, top, z0 + C(a) * 1.8); B.anim.push(() => { const cam = B.gfx._cams && B.gfx._cams[0]; if (!cam || cam.position.distanceTo(foot) > 70) return; for (let i = 0; i < 2; i++) { const u = (Math.random() - 0.5) * w * 1.3; B.gfx.fx.emit({ p: foot.clone().add(new V3(C(a) * u, Math.random() * 0.6, -S(a) * u)), v: new V3((Math.random() - 0.5) * 2 + S(a), 1.2 + Math.random() * 2, (Math.random() - 0.5) * 2 + C(a)), life: 1.4, size: 0.5, grow: 1.4, col: '#f4fbff', k: 1, al: 0.30, drag: 1.2, g: 0.8 }); } }); B.fallAt = foot; void lip; void P;
  K.rk = []; const r = mulberry(17); for (let i = 0; i < 46; i++) { const u = (r() - 0.5) * 34, h = r(), f = -1.5 + h * 9, X = x0 + S(a) * f + C(a) * (u + Math.sign(u) * 4.2), Z = z0 + C(a) * f - S(a) * (u + Math.sign(u) * 4.2); K.rk.push([X, K.at(X, Z) + (h < 0.4 ? 0.4 : -0.4), Z, 1.3 + r() * 2.4, r() < 0.4]); }
}

/* ---------------- everything that grows ---------------- */
function greenery(K) {
  const { B, T, r, at, keep } = K, q = B.gfx.quality, slope = (x, z) => Math.max(Math.abs(at(x + 1.5, z) - at(x - 1.5, z)), Math.abs(at(x, z + 1.5) - at(x, z - 1.5))) / 3, free = (x, z, m = 0) => { for (const k of keep) if (k.length === 3 ? Math.hypot(k[0] - x, k[1] - z) < k[2] + m : x > k[0] - m && x < k[1] + m && z > k[2] - m && z < k[3] + m) return false; return T.road(x, z).d > 2.2 + m; }; K.free = free;
  const L = [], cellOf = new Set(), want = q === 'high' ? 1150 : q === 'medium' ? 760 : 420; for (let i = 0; i < 26000 && L.length < want; i++) { const x = -290 + r() * 580, z = -230 + r() * 410, h = at(x, z); if (h < 2.9 || h > 54) continue; const f = T.forest(x, z), p = f * 0.95 + 0.045 + (z > 90 ? 0.02 : 0); if (r() > p) continue; if (slope(x, z) > 0.62) continue; const c = Math.floor(x / 3.4) + ',' + Math.floor(z / 3.4); if (cellOf.has(c) || !free(x, z, 1.6)) continue; cellOf.add(c); const pine = ss(9, 24, h) * 0.85 + ss(-60, -140, z) * 0.4, k = r() < pine ? 'pine' : r() < 0.24 ? 'birch' : 'oak'; L.push([x, h - 0.12, z, k === 'pine' ? 0.62 + r() * 0.55 : 0.66 + r() * 0.42, k]); }
  const nb = q === 'high' ? 520 : q === 'medium' ? 300 : 120; for (let i = 0, n = 0; i < 9000 && n < nb; i++) { const x = -280 + r() * 560, z = -225 + r() * 400, h = at(x, z); if (h < 2.6 || h > 48 || slope(x, z) > 0.7 || !free(x, z, 0.4)) continue; const f = T.forest(x, z); if (r() > 0.25 + f * 0.7) continue; n++; L.push([x, h - 0.08, z, 0.7 + r() * 0.8, 'bush']); } K.trees = woods(B, L);
  // rocks: along the cliffs, on the mountain, a few in the meadows
  const R0 = K.rk || []; for (let i = 0; i < 9000 && R0.length < (q === 'low' ? 160 : 330); i++) { const x = -300 + r() * 600, z = -240 + r() * 430, h = at(x, z), s = slope(x, z); if (h > -1.6 && h < 4 && s > 0.45) R0.push([x, h - 0.2, z, 1.0 + r() * r() * 3.4, r() < 0.3]); else if (h > 26 && s > 0.55 && r() < 0.35) R0.push([x, h - 0.3, z, 0.8 + r() * 2.6, r() < 0.3]); else if (h > 3 && r() < 0.012 && free(x, z, 1)) R0.push([x, h - 0.1, z, 0.35 + r() * 0.9, r() < 0.4]); } rocks(B, R0);
  // palms on the beaches
  for (let i = 0, n = 0; i < 4000 && n < 74; i++) { const x = -280 + r() * 560, z = 30 + r() * 150, h = at(x, z); if (h < 1.5 || h > 3.0 || !free(x, z, 1) || K.PL.some(p => Math.hypot(p[0] - x, p[2] - z) < 4.5)) continue; n++; K.PL.push([x, h - 0.05, z, 0.85 + r() * 0.4]); }
  if (q !== 'low') { const o = { radius: q === 'high' ? 34 : 24, count: q === 'high' ? 36000 : 15000, c1: '#3a5a26', c2: '#86a24c' }, d = (x, z) => { const h = at(x, z); if (h < 2.1 || h > 50) return 0; const s = slope(x, z); if (s > 0.75) return 0; for (const k of keep) if (k.length === 4 ? x > k[0] && x < k[1] && z > k[2] && z < k[3] : k[3] !== 1 && Math.hypot(k[0] - x, k[1] - z) < k[2]) return 0; const rd = T.road(x, z).d; return ss(0.75, 0.4, s) * ss(2.1, 3.1, h) * ss(0.7, 1.8, rd) * (1 - T.forest(x, z) * 0.45); }, A = grassCarpet(T, d, o); B.root.add(A); B.anim.push(() => { const c = B.gfx._cams; if (c && c[0]) A.userData.follow(c[0], c.length > 1); }); }
  void ghost; void plant; void PADS; void SQUARE; void ROAD; void H; void seaHouse; void seaGarden;
}
