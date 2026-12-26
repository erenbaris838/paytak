// The open world: a sunny archipelago with a town, roads, a harbour, beaches and little islets.
// Every story level floats in the sky above its balloon station - you can see them all, and step into the ring to fly up and play.
import { pavements, furniture, bunting, cluster } from './village.js';
import { THREE, waterMesh, terrainMesh, roadMesh, palmMesh, starMesh, buoyMesh, ringMesh, dolphinMesh, gullMesh, balloonMesh, meld, mergeStatic, CharacterView, rbox, boxUV, mulberry, waveAt, grassField, HATS, EYES, ACCS, FITS, surf } from './gfx.js';
import { World } from './world.js';
import { Survival } from './survival.js';
import { LEVELS } from './levels.js';
import { realTerrain, grassCarpet, realTree, realRock, realBush } from './nature.js';
import R from './vendor/rapier.mjs';
import { MAP, STATIONS, SPAWN, FERRY, FERRY_STOPS, RACES, STARS, BRIDGE, TOWN, MOUNTAIN, HELIPADS, buildTerrain, smoothPath } from './islandmap.js';

export const OPEN_WORLD = { id: 'world', theme: 'island', music: 7, build: B => buildWorld(B, false), world: true, free: true };
export const SURVIVAL_WORLD = { id: 'survival', theme: 'island', music: 5, build: B => buildWorld(B, true), world: true, free: true, survival: true };
export { STATIONS, STARS, RACES, MAP };
// the winter festival: all of December and the first week of January (?xmas=1 / ?xmas=0 to try it any time)
export function festive(d = new Date()) { const q = typeof location !== 'undefined' && /[?&]xmas=([01])/.exec(location.search); if (q) return q[1] === '1'; const m = d.getMonth(); return m === 11 || (m === 0 && d.getDate() <= 6); }
export function festSeason(d = new Date()) { return d.getFullYear() - (d.getMonth() === 0 ? 1 : 0); }
export const GIFTS = 12;
const V3 = THREE.Vector3, PI = Math.PI;
let TERRAIN = null;
export const terrain = () => TERRAIN || (TERRAIN = buildTerrain());
const LV_COL = { meadow: ['#7fd36b', '#ffffff'], windmill: ['#4f9dff', '#ffffff'], castle: ['#ff6b57', '#ffd04d'], storm: ['#a67cff', '#ffd04d'], lighthouse: ['#3fcf86', '#ffffff'], park: ['#ff6fae', '#ffd04d'], gauntlet: ['#ffb347', '#4f9dff'], sky: ['#9ad8ff', '#ffffff'], lava: ['#ff5a1a', '#3d3538'], moon: ['#2b2f55', '#e8eaf0'], pirate: ['#1d1f26', '#f3ead6'], snow: ['#eaf4ff', '#4f9dff'], clock: ['#d6a243', '#3b2c1a'] };
const NOFX = { emit() {}, puff() {}, dust() {}, sparkle() {}, confetti() {}, bits() {}, stars() {} };

function heightTex(T) {
  const N = T.n + 1, d = new Uint8Array(N * N * 4), lo = -9, hi = 8;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const v = Math.round(Math.max(0, Math.min(1, (T.H[i * N + j] - lo) / (hi - lo))) * 255), k = (j * N + i) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; t.userData.perLevel = true;
  return { tex: t, x0: T.x0, z0: T.z0, size: T.size, hmin: lo, hmax: hi };
}

function buildWorld(B, surv) {
  const T = terrain(), gy = (x, z) => T.at(x, z), r = mulberry(2026);
  B.killY = -40; B.water = 0; B.open = true; B.T = T; B.stars = []; B.races = []; B.stations = []; B.npcs = [];
  B.heightfield(T);
  B.root.add(realTerrain(T, B.gfx.theme, { snowLine: 999, detail: B.gfx.quality === 'low' ? 0 : 1 })); B.chunkSize = 140; B.cullDist = 700;
  const wm = waterMesh(heightTex(T), B.gfx.theme); B.root.add(wm); B.anim.push(t => wm.userData.tick(t)); B.waterMesh = wm;
  B.checkpoint(SPAWN.x, gy(SPAWN.x, SPAWN.z), SPAWN.z, 0, { w: 8, d: 8, yaw: SPAWN.yaw, hidden: true });
  const roadPts = [];
  T.roads.forEach((R, k) => { B.root.add(roadMesh(R.pts.map(p => ({ x: p.x, y: p.y + 0.05 + k * 0.012, z: p.z })), R.w, R.closed)); for (const p of R.pts) roadPts.push(p); });
  const nearRoad = (x, z, d) => { for (const p of roadPts) if (Math.abs(p.x - x) < d && Math.abs(p.z - z) < d && Math.hypot(p.x - x, p.z - z) < d) return true; return false; };
  // keep lamps, signs and benches off the asphalt: anything placed on a road is nudged to the roadside
  const segs = []; for (const R0 of T.roads) { const P = R0.pts, L = P.length; for (let i = 0; i < (R0.closed ? L : L - 1); i++) segs.push([P[i], P[(i + 1) % L], R0.w]); }
  B.roadGap = (x, z) => { let best = 1e9, bp = null; for (const [a, b, w] of segs) { if (Math.abs(a.x - x) > 60 && Math.abs(b.x - x) > 60) continue; const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)), px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz) - w / 2; if (d < best) { best = d; bp = [px, pz, -dz / Math.sqrt(l2), dx / Math.sqrt(l2)]; } } return { d: best, p: bp }; };
  const onBridge = (x, z) => x > BRIDGE.x1 - 1 && x < BRIDGE.x3 + 1 && Math.abs(z - BRIDGE.z) < BRIDGE.w;
  B.offRoad = (x, z, r = 0.5) => { if (onBridge(x, z)) return [x, z]; for (let it = 0; it < 3; it++) { const g = B.roadGap(x, z); if (g.d >= r + 0.3) break; let nx = x - g.p[0], nz = z - g.p[1], L = Math.hypot(nx, nz); if (L < 0.05) { nx = g.p[2]; nz = g.p[3]; L = 1; } const push = r + 0.35 - g.d; x += nx / L * push; z += nz / L * push; } return [x, z]; };
  { const lamp0 = B.lamp.bind(B), sign0 = B.sign.bind(B); B.lamp = (x, y, z, ...a) => { const [nx, nz] = B.offRoad(x, z, 0.45); return lamp0(nx, y + (onBridge(x, z) ? 0 : T.at(nx, nz) - T.at(x, z)), nz, ...a); }; B.sign = (x, y, z, ...a) => { const [nx, nz] = B.offRoad(x, z, 1.3); return sign0(nx, y + (onBridge(x, z) ? 0 : T.at(nx, nz) - T.at(x, z)), nz, ...a); }; }
  bridge(B, T);
  town(B, T, r);
  harbour(B, T, r);
  beachIsland(B, T, r);
  islets(B, T, r);
  mountainTop(B, T);
  if (!surv) STATIONS.forEach((S, i) => station(B, T, S, i));
  ferry(B, T);
  vehicles(B, T);
  if (!surv) HELIPADS.forEach(([x, z, yaw], k) => helipad(B, T, x, z, yaw, k));
  if (!surv) { STARS.forEach((s, i) => star(B, T, s, i)); RACES.forEach((R, i) => race(B, T, R, i)); }
  if (!surv && festive()) winter(B, T);
  football(B, T);
  scatter(B, T, r, nearRoad);
  wildlife(B, T, r);
  if (!surv) npcs(B, T, r);
  if (surv) B.surv = new Survival(B, T);
}

/* ---------------- the winter festival: a big tree on the plaza and twelve gifts hidden along the roads ---------------- */
const GIFT_COLS = [['#d8432f', '#ffd35a'], ['#2f8f4e', '#f4f1ea'], ['#3a6fd8', '#ffd35a'], ['#ffd35a', '#d8432f'], ['#a24bd8', '#f4f1ea'], ['#f4f1ea', '#d8432f']];
function giftMesh(k, s = 1) {
  const [c1, c2] = GIFT_COLS[k % GIFT_COLS.length], g = new THREE.Group(), box = new THREE.MeshStandardMaterial({ color: c1, roughness: 0.55 }), rib = new THREE.MeshStandardMaterial({ color: c2, roughness: 0.35, metalness: 0.3 });
  const b = new THREE.Mesh(rbox(0.7 * s, 0.6 * s, 0.7 * s, 0.04 * s), box); g.add(b);
  const lid = new THREE.Mesh(rbox(0.76 * s, 0.14 * s, 0.76 * s, 0.03 * s), box); lid.position.y = 0.32 * s; g.add(lid);
  for (const r of [0, PI / 2]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.76 * s, 0.78 * s), rib); band.rotation.y = r; band.position.y = 0.03 * s; g.add(band); }
  for (const a of [-1, 1]) { const loop = new THREE.Mesh(new THREE.TorusGeometry(0.12 * s, 0.04 * s, 6, 14), rib); loop.position.set(a * 0.1 * s, 0.48 * s, 0); loop.rotation.set(0, PI / 2, a * 0.6); g.add(loop); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.userData.noBatch = true; return g;
}
function xmasTree(B, x, y, z) {
  const g = new THREE.Group(), green = new THREE.MeshStandardMaterial({ color: '#2d7a3e', roughness: 0.85, flatShading: true }), r = mulberry(1225);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.4, 10), new THREE.MeshStandardMaterial({ color: '#6b4428', roughness: 0.9 })); trunk.position.y = 0.7; g.add(trunk);
  const layers = [[2.7, 2.4, 1.9], [2.2, 2.2, 3.3], [1.7, 2.0, 4.6], [1.15, 1.8, 5.75]];
  for (const [rad, h, cy] of layers) { const c = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 14, 1), green); c.position.y = cy; c.rotation.y = r() * 3; g.add(c); }
  // baubles and fairy lights sit on the cone surfaces (one instanced draw each)
  const onCone = (t, a) => { const L = layers[Math.min(3, Math.floor(t * 4))], k = (t * 4) % 1, rad = L[0] * (1 - k) * 0.96, yy = L[2] - L[1] / 2 + k * L[1] * 0.92; return new V3(Math.cos(a) * rad, yy, Math.sin(a) * rad); };
  const nb = 34, bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.21, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.65 }), nb), mx = new THREE.Matrix4(), col = new THREE.Color(), BC = ['#d8432f', '#ffd35a', '#3a6fd8', '#e8e8f0', '#c2185b'];
  for (let i = 0; i < nb; i++) { const p = onCone(0.08 + 0.86 * r(), r() * PI * 2); mx.makeTranslation(p.x * 1.04, p.y - 0.16, p.z * 1.04); bm.setMatrixAt(i, mx); bm.setColorAt(i, col.set(BC[i % BC.length])); }
  bm.castShadow = true; g.add(bm);
  const nl = 80, lm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.095, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), nl), LC = ['#ff5a4d', '#ffd35a', '#6fd3ff', '#7dff9a', '#ff8ac2'];
  for (let i = 0; i < nl; i++) { const t = i / nl, p = onCone(0.04 + t * 0.92, t * PI * 2 * 7); mx.makeTranslation(p.x * 1.02, p.y, p.z * 1.02); lm.setMatrixAt(i, mx); lm.setColorAt(i, col.set(LC[i % LC.length])); }
  g.add(lm);
  // a golden garland winding up the tree
  const gp = []; for (let i = 0; i <= 90; i++) { const t = 0.03 + i / 90 * 0.9, p = onCone(t, t * PI * 2 * 4.5 + 1); gp.push(new V3(p.x * 1.05, p.y - 0.05, p.z * 1.05)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gp), 260, 0.055, 6, false), new THREE.MeshStandardMaterial({ color: '#ffd35a', metalness: 0.85, roughness: 0.25, emissive: '#6b4a00', emissiveIntensity: 0.4 })));
  const st = starMesh(); st.scale.setScalar(1.4); st.position.y = 7.15; g.add(st);
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.4, gm = giftMesh(i, 0.75 + (i % 3) * 0.18); gm.position.set(Math.cos(a) * 1.9, 0.24 + (i % 3) * 0.07, Math.sin(a) * 1.9); gm.rotation.y = a * 2; g.add(gm); }
  g.traverse(o => { if (o.isMesh && o !== lm) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(x, y, z); g.userData.noBatch = true; B.root.add(g);
  B.staticCol(R.ColliderDesc.cuboid(0.45, 1.4, 0.45), x, y + 1.4, z);
  let tw = 0; B.anim.push(t => { st.userData.spin.rotation.y = t * 0.9; if ((tw -= 1 / 60) > 0) return; tw = 0.45; for (let i = 0; i < nl; i++) { const on = Math.sin(t * 2.2 + i * 1.7) > -0.35; lm.setColorAt(i, col.set(on ? LC[(i + Math.floor(t * 0.5)) % LC.length] : '#2a2a30')); } lm.instanceColor.needsUpdate = true; });
}
function snowman(B, x, y, z, yaw) {
  const g = new THREE.Group(), snow = new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 0.9 }), coal = new THREE.MeshStandardMaterial({ color: '#1d1d22', roughness: 0.6 }), wood = new THREE.MeshStandardMaterial({ color: '#6b4428', roughness: 0.9 });
  [[0.62, 0.55], [0.46, 1.42], [0.34, 2.08]].forEach(([r, yy]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), snow); b.position.y = yy; b.scale.y = 0.92; g.add(b); });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), coal); e.position.set(s * 0.12, 2.17, 0.3); g.add(e); const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.8, 5), wood); arm.position.set(s * 0.68, 1.6, 0); arm.rotation.z = s * -1.0; g.add(arm); }
  for (let i = 0; i < 3; i++) { const bt = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), coal); bt.position.set(0, 1.25 + i * 0.2, 0.44 - Math.abs(i - 1) * 0.02); g.add(bt); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 8), new THREE.MeshStandardMaterial({ color: '#ff8a2a', roughness: 0.6 })); nose.rotation.x = PI / 2; nose.position.set(0, 2.08, 0.46); g.add(nose);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 18), coal), top = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.36, 18), coal), band = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.07, 18), new THREE.MeshStandardMaterial({ color: '#d8432f', roughness: 0.6 }));
  brim.position.y = 2.36; top.position.y = 2.55; band.position.y = 2.42; g.add(brim, top, band);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 8, 20), new THREE.MeshStandardMaterial({ color: '#2f8f4e', roughness: 0.8 })); scarf.rotation.x = PI / 2; scarf.position.y = 1.78; g.add(scarf);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.position.set(x, y, z); g.rotation.y = yaw; g.userData.noBatch = true; B.root.add(g);
  B.staticCol(R.ColliderDesc.cuboid(0.5, 1.1, 0.5), x, y + 1.1, z);
}
function winter(B, T) {
  B.festive = true; B.gifts = [];
  const cx = TOWN.x, cz = 18, a = PI / 4, py = T.at(cx, cz) + 0.12; xmasTree(B, cx + Math.cos(a) * 13.4, py, cz + Math.sin(a) * 13.4);
  { const b = PI * 0.75; snowman(B, cx + Math.cos(b) * 13.4, py, cz + Math.sin(b) * 13.4, 0.6); }
  // gifts: spread along the road shoulders, as far from each other as possible (the same on every machine)
  const pts = []; for (const Rd of T.roads) { const P = Rd.pts; for (let i = 2; i < P.length - 2; i += 3) { const p = P[i], q = P[i + 1], d = Math.hypot(q.x - p.x, q.z - p.z) || 1, side = i % 2 ? 1 : -1, off = Rd.w / 2 + 1.6, x = p.x - (q.z - p.z) / d * off * side, z = p.z + (q.x - p.x) / d * off * side, y = T.at(x, z); if (y > 0.9 && Math.abs(y - p.y) < 1.2 && Math.hypot(x - cx, z - cz) > 20) pts.push({ x, y, z }); } }
  const pick = [{ x: SPAWN.x, z: SPAWN.z }];
  for (let k = 0; k < GIFTS && pts.length; k++) { let best = null, bd = -1; for (const c of pts) { let m = 1e9; for (const q of pick) m = Math.min(m, Math.hypot(c.x - q.x, c.z - q.z)); if (m > bd) { bd = m; best = c; } } pick.push(best); }
  pick.slice(1).forEach((p, idx) => {
    const m = giftMesh(idx); m.position.set(p.x, p.y + 0.55, p.z); B.root.add(m);
    const o = { idx, x: p.x, y: p.y + 0.55, z: p.z, m, got: false }; B.gifts.push(o);
    B.anim.push(t => { if (o.got) return; m.rotation.y = t * 1.1 + idx; m.position.y = o.y + Math.sin(t * 2 + idx) * 0.1; if (Math.random() < 0.05) B.gfx.fx.emit({ p: new V3(p.x + (Math.random() - 0.5), o.y + 0.6, p.z + (Math.random() - 0.5)), v: new V3(0, 0.8, 0), life: 1, size: 0.05, col: '#fff2a8', drag: 0.4 }); });
    B.devices.push({ kind: 'gift', step: () => { if (o.got) return; for (const pl of B.players) { const q = pl.cur.p; if (Math.abs(q.x - p.x) < 1.6 && Math.abs(q.z - p.z) < 1.6 && Math.abs(q.y - o.y) < 2) { o.got = true; m.visible = false; B.ev('gift', { x: p.x, y: o.y, z: p.z }, pl.slot, idx); break; } } } });
  });
}

/* ---------------- town, roads, landmarks ---------------- */
function bridge(B, T) {
  const { x1, x2, x3, z, y, w } = BRIDGE, L = x2 - x1;
  B.block((x1 + x2) / 2, y - 0.3, z, L, 0.6, w, { mat: 'stoneplain' });
  B.ramp((x2 + x3) / 2, 1.5, z, w, x3 - x2 + 0.4, y - 1.5, -PI / 2, { mat: 'stoneplain' });
  B.root.add(roadMesh([{ x: x1, y: y + 0.02, z }, { x: x2, y: y + 0.02, z }], w - 1.2, false));
  for (let x = x1 + 6; x < x2 - 2; x += 10) for (const s of [-1, 1]) B.cyl(x, -4.5 + (y + 3.9) / 2, z + s * 3.2, 0.55, y + 3.9, { mat: 'stoneplain' });
  for (const s of [-1, 1]) { B.fence(x1 + 2, z + s * (w / 2 - 0.15), x2, z + s * (w / 2 - 0.15), y, { mat: 'white' }); }
  for (let x = x1 + 4; x < x2; x += 16) for (const s of [-1, 1]) B.lamp(x, y, z + s * (w / 2 - 0.12), 3.2);
}
const PASTEL = ['#f7d9a8', '#f4b9a8', '#bfe0f5', '#d6efc4', '#f3e3f7', '#ffe9a8', '#e8d4c0', '#c9e6e2'];
function town(B, T, r) {
  const cx = TOWN.x, cz = 18, y = T.at(cx, cz);
  // plaza + fountain
  const pg = new THREE.CylinderGeometry(17, 17, 0.2, 48); { const Q = pg.attributes.position, U = pg.attributes.uv; for (let i = 0; i < Q.count; i++) U.setXY(i, Q.getX(i) / 2.6, Q.getZ(i) / 2.6); }
  const plaza = new THREE.Mesh(pg, surf('stone', { color: '#d5cbbb', roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  plaza.position.set(cx, y + 0.06, cz); plaza.receiveShadow = true; B.root.add(plaza);
  B.cyl(cx, y + 0.4, cz, 3.4, 0.8, { mat: 'stoneplain', seg: 32 }); B.cyl(cx, y + 1.5, cz, 0.45, 2.2, { mat: 'stoneplain' }); B.cyl(cx, y + 2.65, cz, 1.3, 0.3, { mat: 'stoneplain', seg: 24 });
  const wmat = new THREE.MeshStandardMaterial({ color: '#6fd3ea', emissive: '#2a8fb8', emissiveIntensity: 0.25, roughness: 0.1, transparent: true, opacity: 0.85 });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(3.1, 32), wmat); pool.rotation.x = -PI / 2; pool.position.set(cx, y + 0.72, cz); B.root.add(pool);
  B.anim.push(() => { if (Math.random() < 0.6) { const a = Math.random() * 6.28; B.gfx.fx.emit({ p: new V3(cx, y + 2.85, cz), v: new V3(Math.cos(a) * 1.4, 2.6 + Math.random(), Math.sin(a) * 1.4), life: 1.1, size: 0.06, col: '#bfefff', g: -9, drag: 0.2 }); } });
  // the two streets cross here: a roundabout lane runs round the fountain and the benches sit between the street mouths
  { const ring = []; for (let i = 0; i < 32; i++) { const a = i / 32 * PI * 2; ring.push({ x: cx + Math.cos(a) * 8, y: y + 0.23, z: cz + Math.sin(a) * 8 }); } const lift = m => { m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.polygonOffset = true; o.material.polygonOffsetFactor = -8; o.material.polygonOffsetUnits = -8; } }); B.root.add(m); };
    lift(roadMesh(ring, 5.6, true));
    // the streets carry on across the paving up to the roundabout
    for (const Rd of T.roads) { let run = []; const flush = () => { if (run.length > 1) lift(roadMesh(run, Rd.w, false)); run = []; }; for (const q of Rd.pts) { const d = Math.hypot(q.x - cx, q.z - cz); if (d > 10.2 && d < 17.6) run.push({ x: q.x, y: y + 0.23, z: q.z }); else flush(); } flush(); } }
  for (let i = 0; i < 8; i++) { const a = (i * 2 + 1) / 16 * PI * 2 + (i % 2 ? 0.12 : -0.12); if (i === 0 || i === 3) continue; bench(B, cx + Math.cos(a) * 14, y, cz + Math.sin(a) * 14, -a + PI / 2); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; B.lamp(cx + Math.cos(a) * 15.5, y, cz + Math.sin(a) * 15.5, 3); }
  // houses along the two streets
  const houses = [];
  for (const side of [-1, 1]) {
    for (let x = -80; x <= 55; x += 13) { if (Math.abs(x - cx) < 24) continue; houses.push([x + r() * 2, cz + side * (14 + r() * 2), side < 0 ? 0 : PI]); }
    for (let z = -70; z <= 95; z += 13) { if (Math.abs(z - cz) < 24) continue; houses.push([cx + side * (14 + r() * 2), z + r() * 2, side < 0 ? PI / 2 : -PI / 2]); }
  }
  for (const [x, z, yaw] of houses) {
    const w = 7 + r() * 3, d = 6.5 + r() * 2.5, h = 3.4 + r() * 2.8, gy = T.at(x, z);
    const nice = B.gfx.quality !== 'low', wall = PASTEL[Math.floor(r() * PASTEL.length)], shop = r() < 0.35 && ['#ff5f57', '#4f9dff', '#3fcf86', '#ffb020'][Math.floor(r() * 4)]; B.house(x, gy - 0.1, z, w, d, h, yaw, { wall, shop: nice && shop });
    if (shop && !nice) awning(B, x + Math.sin(yaw) * (d / 2 + 0.6), gy + 2.2, z + Math.cos(yaw) * (d / 2 + 0.6), w * 0.8, yaw, shop);
    if (r() < 0.5) rtree(B, x + Math.sin(yaw) * (d / 2 + 3) + Math.cos(yaw) * (w / 2 + 1.5), gy, z + Math.cos(yaw) * (d / 2 + 3) - Math.sin(yaw) * (w / 2 + 1.5), 0.6 + r() * 0.25, r() < 0.4 ? 'birch' : 'oak', Math.floor(x * 7 + z));
  }
  if (B.gfx.quality !== 'low') street(B, T, r, cx, cz, y);
  // climbable crates up to a roof star
  const sx = -48, sz = -6; B.crate(sx + 4, T.at(sx + 4, sz + 4), sz + 4, 1.2); B.crate(sx + 5.4, T.at(sx + 5.4, sz + 4.2), sz + 4.2, 1); B.barrel(sx + 4.8, T.at(sx + 4.8, sz + 6), sz + 6);
  // playground
  const px = 18, pz = -16, py = T.at(px, pz);
  B.trampoline(px - 5, py, pz, 1.4, 13, 'pink'); B.trampoline(px + 4, py, pz - 3, 1.2, 12, 'green'); B.carousel(px + 1, py, pz + 7, 2.3, 0.7);
  B.ball(px - 3, py, pz + 6, 0.6, { color: '#4f9dff', stripe: true, bounce: 0.7, density: 6 }); B.ball(px + 6, py, pz + 4, 0.45, { color: '#ffd04d', bounce: 0.8, density: 8 });
  B.seesaw(px - 6, py + 0.5, pz + 8, 3.6, 1.0, true, { limit: 0.25 }); B.sign(px - 9, py, pz - 4, PI / 2 + 0.4, 'wPlay');
  B.sign(cx + 6, y, cz + 17.5, 0.2, 'wTown');
  // bowling lane
  const bx = -50, bz = 46, by = T.at(bx, bz); B.block(bx, by + 0.1, bz + 6, 3.2, 0.2, 16, { mat: 'wood' }); B.pins(bx, by + 0.2, bz + 11, 0); B.ball(bx, by + 0.2, bz, 0.5, { color: '#2b3140', density: 30, bounce: 0.1 });
}
// pavements, lamps, and what else stands along a street; flags over the four ways into the square
function street(B, T, r, cx, cz, y) {
  const at = pavements(B, T, cx, cz, 18.4, 82), cells = new Map(); at.forEach(([x, py, z, yaw, k]) => { const c = Math.floor(x / 36) + ',' + Math.floor(z / 36); let l = cells.get(c); if (!l) cells.set(c, l = []); l.push([x, py, z, yaw, b => furniture(b, k, r, B.gfx.theme.lamps > 0.4)]); }); for (const l of cells.values()) cluster(B, l);
  cluster(B, [[0, 0, 0, 0, b => { for (const [x, z, ax] of [[20, 0, 0], [-20, 0, 0], [0, 20, 1], [0, -20, 1], [31, 0, 0], [-31, 0, 0], [0, 31, 1], [0, -31, 1]]) { const p = s => ax ? [cx + s * 6.4, 0, cz + z] : [cx + x, 0, cz + s * 6.4], A = p(-1), C2 = p(1); A[1] = T.at(A[0], A[2]) + 5.6; C2[1] = T.at(C2[0], C2[2]) + 5.6; for (const q of [A, C2]) { b.cyl(q[0], q[1] - 2.8, q[2], 0.08, 5.8, 'plain:#fbf5ea:0.5', { seg: 8, tag: 'ghost' }); b.cyl(q[0], q[1] + 0.16, q[2], 0.16, 0.2, 'plain:#e3b04f:0.3:0.6', { seg: 8, tag: 'ghost' }); } bunting(b, A, C2, 0.7, 14); } }]]);
}
function bench(B, x, y, z, yaw) {
  if (B.offRoad) [x, z] = B.offRoad(x, z, 1.0);
  const g = new THREE.Group(), w = B.M.get('wood'), m = B.M.get('rubber');
  const seat = new THREE.Mesh(boxUV(1.8, 0.1, 0.5, 1), w); seat.position.y = 0.48; g.add(seat); const back = new THREE.Mesh(boxUV(1.8, 0.45, 0.08, 1), w); back.position.set(0, 0.8, -0.22); g.add(back);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.45), m); l.position.set(s * 0.8, 0.24, 0); g.add(l); }
  g.rotation.y = yaw; B.shadow(g); B.add(g, x, y, z); B.staticCol(B.cylDesc(0.3, 0.6), x, y + 0.3, z);
}
function awning(B, x, y, z, w, yaw, col) {
  const g = new THREE.Group(); const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x2 = c.getContext('2d'); for (let i = 0; i < 8; i++) { x2.fillStyle = i % 2 ? '#ffffff' : col; x2.fillRect(i * 8, 0, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 1.4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); m.rotation.x = 0.35; g.add(m);
  g.rotation.y = yaw; B.shadow(g); B.add(g, x, y, z);
}
function harbour(B, T, r) {
  // boardwalk along the shore + two jetties with low pontoons for the boats
  const y = 1.75, wood = { mat: 'wood' };
  B.block(-8, y - 0.25, 126, 70, 0.5, 6, wood); for (let x = -40; x <= 24; x += 8) B.cyl(x, -3.5, 128.6, 0.25, 10, { mat: 'darkwood' });
  for (const jx of [-32, 14]) {
    B.block(jx, y - 0.25, 140, 3.2, 0.5, 22, wood); for (let z = 132; z <= 150; z += 6) for (const s of [-1, 1]) B.cyl(jx + s * 1.4, -3.5, z, 0.22, 10, { mat: 'darkwood' });
    for (const s of [-1, 1]) B.block(jx + s * 3.6, 0.2, 143, 3.6, 0.4, 12, wood);
    for (const z of [134, 146]) B.cyl(jx + 1.7, y + 0.25, z, 0.18, 0.5, { mat: 'rubber' });
  }
  B.sign(-2, y, 123.6, 0, 'wHarbour');
  // warehouses, containers, a crane
  B.house(41.3, T.at(41.3, 93.5) - 0.2, 93.5, 12, 9, 5.5, 0.1, { wall: '#c9d6e3' }); B.house(58.9, T.at(58.9, 90.9) - 0.2, 90.9, 9, 8, 4.5, 0.3, { wall: '#e3c9b4' });
  const cc = ['#d9433a', '#2d6fb6', '#3fae6e', '#f0a830'];
  for (let i = 0; i < 6; i++) { const x = 28 + (i % 3) * 3.2, z = 112 + Math.floor(i / 3) * 7, gy = T.at(x, z); B.block(x, gy + 1.3, z, 2.8, 2.6, 6, { mat: cc[i % 4] }); if (i < 2) B.block(x, gy + 3.9, z, 2.8, 2.6, 6, { mat: cc[(i + 2) % 4] }); }
  const crane = new THREE.Group(), cm = B.M.get('#f0a830'); const mast = new THREE.Mesh(new THREE.BoxGeometry(0.8, 12, 0.8), cm); mast.position.y = 6; crane.add(mast); const jib = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 14), cm); jib.position.set(0, 12, 4); crane.add(jib); B.shadow(crane); B.add(crane, 22, T.at(22, 118), 118); B.staticCol(B.cylDesc(6, 0.5), 22, T.at(22, 118) + 6, 118);
  B.anim.push(t => { crane.rotation.y = Math.sin(t * 0.1) * 0.8; });
}
function beachIsland(B, T, r) {
  const cx = 285, cz = 30;
  for (let i = 0; i < 46; i++) { const a = r() * PI * 2, d = 0.55 + r() * 0.42, x = cx + Math.cos(a) * 84 * d, z = cz + Math.sin(a) * 62 * d, y = T.at(x, z); if (y < 0.6 || B.roadGap(x, z).d < 1.6) continue; palm(B, x, y, z, 0.8 + r() * 0.5, i); }
  const cols = ['#ff5f57', '#4f9dff', '#ffd04d', '#3fcf86', '#ff8ac2'];
  for (let i = 0; i < 9; i++) { const a = -0.4 + i * 0.32, x = cx + Math.cos(a + PI / 2) * 70, z = cz + Math.sin(a + PI / 2) * 52, y = T.at(x, z); if (y < 0.4 || B.roadGap(x, z).d < 2) continue; umbrella(B, x, y, z, cols[i % 5]); }
  // lifeguard tower with a star on top
  const tx = 300, tz = 30 + 50, ty = T.at(tx, tz);
  for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.cyl(tx + ox, ty + 1.6, tz + oz, 0.12, 3.2, { mat: 'white' });
  B.block(tx, ty + 3.3, tz, 2.8, 0.25, 2.8, { mat: 'wood' }); B.block(tx, ty + 4.6, tz, 3, 0.15, 3, { mat: 'red' });
  B.ramp(tx, ty, tz - 3.4, 1.2, 3.2, 3.2, PI, { mat: 'wood' });
  // volleyball
  const vx = 270, vz = 72, vy = T.at(vx, vz); for (const s of [-1, 1]) B.cyl(vx + s * 4.5, vy + 1.2, vz, 0.08, 2.4, { mat: 'white' });
  const net = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.9), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, side: THREE.DoubleSide })); net.position.set(vx, vy + 2.0, vz); B.root.add(net); B.staticCol(B.cylDesc(0.45, 0.05).setTranslation(0, 0, 0), vx, vy + 2, vz);
  B.ball(vx + 3, vy + 1, vz + 4, 0.42, { color: '#ffffff', stripe: true, bounce: 0.75, density: 3 });
  // stunt ramp
  const rx = 250, rz = 30, ry = T.at(rx, rz - 8); B.ramp(rx, ry - 0.1, rz - 8, 6, 12, 3.4, 0, { mat: 'wood' }); B.sign(rx + 5, ry, rz - 14, 0, 'wJump');
  B.sign(cx - 12, T.at(cx - 12, cz - 26), cz - 26, PI, 'wBeach');
  // beach hut
  B.house(316.5, T.at(316.5, 7.7) - 0.1, 7.7, 6, 5, 3, -0.3, { wall: '#ffe2a6' });
}
function palm(B, x, y, z, s, seed) { (B.trees || (B.trees = [])).push({ x, y, z, wood: 6 }); const p = palmMesh(B.M, s, seed); B.add(p, x, y, z); B.staticCol(B.cylDesc(1.6 * s, 0.22 * s), x, y + 1.6 * s, z); }
function umbrella(B, x, y, z, col) {
  const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), B.M.get('white')); pole.position.y = 1.2; g.add(pole);
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 10, 1, true), new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, side: THREE.DoubleSide })); top.position.y = 2.4; g.add(top);
  const towel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 1.8), B.M.get(col)); towel.position.set(1.2, 0.02, 0.3); g.add(towel);
  B.shadow(g); B.add(g, x, y, z);
}
function islets(B, T, r) {
  for (const I of [[-300, -170], [330, 252], [-330, 150], [75, 338], [-70, -345], [62, -300]]) {
    const [x, z] = I; for (let k = 0; k < 3; k++) { const a = r() * PI * 2, d = 5 + r() * 7, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; palm(B, px, T.at(px, pz), pz, 0.7 + r() * 0.4, k + x); }
    for (let k = 0; k < 4; k++) { const a = r() * PI * 2, d = 8 + r() * 6, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; rrock(B, px, T.at(px, pz) - 0.2, pz, 0.9 + r() * 1.2, k); }
  }
  // storm islet: dark rocks; lighthouse islet: an old little lighthouse
  for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2, px = 215 + Math.cos(a) * (14 + r() * 8), pz = -262 + Math.sin(a) * (12 + r() * 8); rrock(B, px, T.at(px, pz) - 0.3, pz, 1.4 + r() * 1.6, k + 5); }
  const lx = -150, lz = 314, ly = T.at(lx, lz);
  for (let i = 0; i < 4; i++) B.cyl(lx, ly + 1 + i * 2, lz, 1.6 - i * 0.15, 2, { mat: i % 2 ? 'red' : 'white' });
  B.cyl(lx, ly + 9.2, lz, 1.1, 0.4, { mat: 'rubber' }); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), B.M.get('glow')); lamp.position.set(lx, ly + 9.9, lz); B.root.add(lamp);
  // sea pillar with a star (climb from the boat)
  B.block(-205, -2, -232, 3.2, 14, 3.2, { mat: 'stone' }); B.block(-205, 5.4, -232, 4, 0.8, 4, { mat: 'stone' });
  for (const [x, z] of [[-203, -229.5], [-207.4, -233.4]]) B.block(x, 0.6, z, 1.6, 1.2, 1.6, { mat: 'stone' });
  B.block(-201.8, 2.0, -232, 1.2, 1.6, 2.4, { mat: 'stone' }); B.block(-203.2, 3.4, -234.6, 1.4, 1.4, 1.4, { mat: 'stone' });
}
function mountainTop(B, T) {
  const x = MOUNTAIN.x, z = MOUNTAIN.z, y = T.at(x, z);
  B.block(x, y + 0.1, z, 6, 0.4, 6, { mat: 'wood' });
  for (const [ox, oz] of [[-2.8, -2.8], [2.8, -2.8], [-2.8, 2.8], [2.8, 2.8]]) B.cyl(x + ox, y - 1, z + oz, 0.15, 2.6, { mat: 'darkwood' });
  B.fence(x - 3, z - 3, x + 3, z - 3, y + 0.3); B.fence(x - 3, z + 3, x + 3, z + 3, y + 0.3); B.fence(x - 3, z - 3, x - 3, z + 1, y + 0.3);
  B.sign(x + 1, y + 0.3, z + 2.4, PI * 0.8, 'wPeak');
}

/* ---------------- balloon stations + floating level replicas ---------------- */
function station(B, T, S, idx) {
  const lvIdx = LEVELS.findIndex(L => L.id === S.lv), def = LEVELS[lvIdx], y = T.at(S.x, S.z), top = y + 0.45;
  B.cyl(S.x, y - 0.4, S.z, 5.4, 1.7, { mat: 'stoneplain', seg: 36 });
  const ring = B.exit(S.x, top, S.z, { kind: 'portal', lv: lvIdx, yaw: S.yaw });
  const [c1, c2] = LV_COL[S.lv] || ['#ff6b57', '#ffd04d'];
  const bal = balloonMesh(c1, c2), bx = S.x + Math.cos(S.yaw) * 3.6, bz = S.z - Math.sin(S.yaw) * 3.6; bal.position.set(bx, top + 2.2, bz); bal.scale.setScalar(0.8); bal.userData.noBatch = true; mergeStatic(bal, [bal.userData.flame]); B.root.add(bal);
  B.anim.push(t => { bal.position.y = top + 2.2 + Math.sin(t * 0.9 + idx) * 0.25; bal.rotation.y = Math.sin(t * 0.3 + idx) * 0.3; bal.userData.flame.scale.setScalar(0.8 + Math.random() * 0.4); });
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 4), B.M.get('rope')); rope.position.set(bx, top + 1.1, bz); B.root.add(rope);
  const fx = S.x - Math.cos(S.yaw) * 4.2, fz = S.z + Math.sin(S.yaw) * 4.2, face = Math.atan2(-S.x, -S.z);
  B.sign(fx, top, fz, face, 'lv_' + S.lv, { w: 3, h: 1.1 });
  for (const s of [-1, 1]) B.lamp(S.x + Math.sin(S.yaw + PI / 2) * 4.6 * s, top, S.z + Math.cos(S.yaw + PI / 2) * 4.6 * s, 2.8);
  const st = { idx, lv: lvIdx, x: S.x, y: top, z: S.z, yaw: S.yaw, t: 0, cd: 0, ring };
  B.stations.push(st);
  B.devices.push({ kind: 'portal', step: (dt) => {
    st.cd -= dt; const on = B.players.filter(p => !p.seat && Math.hypot(p.cur.p.x - S.x, p.cur.p.z - S.z) < 1.6 && p.cur.p.y > top - 0.5 && p.cur.p.y < top + 3);
    if (on.length && st.cd <= 0) { const b4 = st.t; st.t += dt; if (Math.floor(st.t * 2) > Math.floor(b4 * 2)) B.ev('ptick', { x: S.x, y: top, z: S.z }, on[0].slot, st.t); if (st.t >= 1.6) { st.t = 0; st.cd = 6; B.ev('portal', { x: S.x, y: top, z: S.z }, on[0].slot, idx); } } else st.t = Math.max(0, st.t - dt * 2);
  } });
  if (S.compact) return;
  if (B.gfx.quality !== 'low' && def) replica(B, def, S.x, S.z + 0, y + S.h, S.yaw);
  skyStairs(B, S, idx, lvIdx, y, y + S.h);
}
// sky stairs: hop your way up from the balloon station to the floating level, then walk the bridge into it
function skyStairs(B, S, idx, lvIdx, y0, topY) {
  const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), W = (lx, lz) => [S.x + lx * cy + lz * sy, S.z - lx * sy + lz * cy];
  const R0 = 7.2, dA = 0.46, rise = 1.05, endY = topY - 10, n = Math.max(0, Math.floor((endY - (y0 + rise)) / rise));
  for (let i = 0; i <= n; i++) {
    const th = -Math.PI / 2 - (n - i) * dA, hy = endY - (n - i) * rise, big = i % 10 === 5;
    // the lowest steps tuck in toward the station where they would hang over a road
    let rr = R0, [x, z] = W(rr * Math.sin(th), rr * Math.cos(th)); if (B.roadGap && hy - y0 < 3.4) while (rr > 5.7 && B.roadGap(x, z).d < 1.7) { rr -= 0.3; [x, z] = W(rr * Math.sin(th), rr * Math.cos(th)); }
    B.block(x, hy - 0.25, z, big ? 3.4 : 2.3, 0.5, big ? 3.4 : 2.3, { mat: i % 2 ? 'wood' : 'stoneplain', rot: S.yaw - th });
  }
  for (let k = 1; k <= 9; k++) { const [x, z] = W(-R0 - 2.25 * k, 0); B.block(x, endY + k * rise - 0.25, z, 2.3, 0.5, 2.3, { mat: k % 2 ? 'wood' : 'stoneplain', rot: S.yaw }); }
  const px = -R0 - 2.25 * 9 - 2.6, [tx, tz] = W(px, 0); B.block(tx, topY - 0.3, tz, 4, 0.6, 4, { mat: 'stoneplain', rot: S.yaw });
  const bx0 = px + 2, bx1 = -9.6, [mx, mz] = W((bx0 + bx1) / 2, 0); B.block(mx, topY - 0.2, mz, bx1 - bx0, 0.4, 2.2, { mat: 'wood', rot: S.yaw });
  for (const sd of [-1, 1]) { const [a1, b1] = W(bx0, sd * 1.05), [a2, b2] = W(bx1, sd * 1.05); B.fence(a1, b1, a2, b2, topY, { mat: 'white' }); }
  const [rx, rz] = W(-11, 0); B.exit(rx, topY, rz, { kind: 'portal', lv: lvIdx, yaw: S.yaw + Math.PI / 2 });
  const [sx, sz] = W(-R0 - 2.4, 1.6); B.sign(sx, y0, sz, S.yaw + Math.PI, 'wStairs', { w: 2.6, h: 1 });
  const st = { t: 0, cd: 0 };
  B.devices.push({ kind: 'skyportal', step: (dt) => {
    st.cd -= dt; const on = B.players.filter(p => !p.seat && Math.hypot(p.cur.p.x - rx, p.cur.p.z - rz) < 1.7 && p.cur.p.y > topY - 0.5 && p.cur.p.y < topY + 3);
    if (on.length && st.cd <= 0) { const b4 = st.t; st.t += dt; if (Math.floor(st.t * 2) > Math.floor(b4 * 2)) B.ev('ptick', { x: rx, y: topY, z: rz }, on[0].slot, st.t); if (st.t >= 1.2) { st.t = 0; st.cd = 6; B.ev('portal', { x: rx, y: topY, z: rz }, on[0].slot, idx); } } else st.t = Math.max(0, st.t - dt * 2);
  } });
}
// build a level's scenery in its own throwaway physics world and keep only the meshes
function replica(B, def, x, z, y, yaw) {
  const g = new THREE.Group(); g.userData.noBatch = true;
  const fake = { level: g, mats: B.M, theme: B.gfx.theme, quality: B.gfx.quality, fx: NOFX, scene: B.gfx.scene };
  let tw;
  try {
    tw = new World(fake, { text: B.text }); tw.replica = true; def.build(tw);
    for (const f of tw.ropesVis) { try { f(); } catch (e) {} }
    // up there it is scenery: one mesh for everything solid and one for the leaves, nothing moves, nothing small
    const parts = meld(g, { min: 0.3, leafMat: B.M.get('leafall') }); for (const c of [...g.children]) g.remove(c); g.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); for (const m of parts) g.add(m);
  } catch (e) { console.warn('replica', def.id, e); }
  if (tw) try { tw.pw.free(); } catch (e) {}
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; } });
  g.position.set(x, y, z); g.rotation.y = yaw; B.root.add(g);
  B.replicas = (B.replicas || []).concat([{ id: def.id, g }]);
}

/* ---------------- ferry + piers ---------------- */
function ferry(B, T) {
  const curve = new THREE.CatmullRomCurve3(FERRY.map(p => new V3(p[0], 0, p[1])), true, 'centripetal', 0.5);
  const uOf = (px, pz) => { let best = 0, bd = 1e9; for (let i = 0; i < 4000; i++) { const u = i / 4000, p = curve.getPointAt(u), d = (p.x - px) ** 2 + (p.z - pz) ** 2; if (d < bd) { bd = d; best = u; } } return best; };
  const stops = FERRY_STOPS.map(i => uOf(FERRY[i][0], FERRY[i][1]));
  const f = B.ferry(FERRY, stops, { start: stops[0], speed: 7.5 });
  B.ferryObj = f;
  // a pier from each berth to the shore, lined up with the gangway gap
  for (const u of stops) {
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u), yaw = Math.atan2(tg.x, tg.z), fx = Math.sin(yaw), fz = Math.cos(yaw), xx = Math.cos(yaw), xz = -Math.sin(yaw);
    let best = null;
    for (const s of [-1, 1]) { for (let d = 4; d < 75; d += 1) { const x = p.x + fx * 3.3 + xx * s * d, z = p.z + fz * 3.3 + xz * s * d; if (T.at(x, z) > 1.45) { if (!best || d < best.d) best = { s, d }; break; } } }
    if (!best) continue;
    const L = best.d - 3.9 + 1.5, cx = p.x + fx * 3.3 + xx * best.s * (3.95 + L / 2), cz = p.z + fz * 3.3 + xz * best.s * (3.95 + L / 2), py = f.deckY;
    B.block(cx, py - 0.25, cz, L, 0.5, 4, { mat: 'wood', rot: yaw });
    for (let k = 0; k < L; k += 4) for (const e of [-1, 1]) { const x = p.x + fx * (3.3 + e * 1.7) + xx * best.s * (4.4 + k), z = p.z + fz * (3.3 + e * 1.7) + xz * best.s * (4.4 + k); B.cyl(x, -4, z, 0.22, 11.2, { mat: 'darkwood' }); }
    const sx = p.x + fx * 6 + xx * best.s * 5.2, sz = p.z + fz * 6 + xz * best.s * 5.2; B.sign(sx, py, sz, yaw + PI, 'wFerry', { w: 2.2, h: 0.9 });
  }
}

/* ---------------- vehicles ---------------- */
const CAR_SET = [{ model: 'sport', color: '#b3161f' }, { model: 'classic', color: '#6fb7d6', deco: 'two' }, { model: 'suv', color: '#14171c' }, { model: 'sedan', color: '#e0a713', deco: 'taxi' }, { model: 'boxy', color: '#e9ecef' }, { model: 'pickup', color: '#d9632a' }, { model: 'sport', color: '#e0a713', deco: 'stripes', two: '#14171c' }, { model: 'van', color: '#e9ecef' }, { model: 'sedan', color: '#1f4fa8' }, { model: 'classic', color: '#e88aa6', deco: 'two' }, { model: 'suv', color: '#1d6f5a' }, { model: 'sport', color: '#e9ecef' }];
const CAR_COLS = ['#ff5f57', '#4f9dff', '#ffd04d', '#3fcf86', '#ff8ac2', '#a67cff', '#ff9a3c', '#f4f1ea'];
// a round concrete pad with a big H, a windsock and lights, and a helicopter parked on it
let HTEX = null;
function helipad(B, T, x, z, yaw, k) {
  const y = T.at(x, z), top = y + 0.32;
  B.cyl(x, y - 0.35, z, 5.2, 1.35, { mat: 'stoneplain', seg: 36 });
  if (!HTEX) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#5d636e'; g.beginPath(); g.arc(128, 128, 126, 0, 6.29); g.fill(); g.strokeStyle = '#ffd04d'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 104, 0, 6.29); g.stroke(); g.fillStyle = '#ffffff'; g.font = '900 150px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 128, 136); HTEX = new THREE.CanvasTexture(c); HTEX.colorSpace = THREE.SRGBColorSpace; }
  const pad = new THREE.Mesh(new THREE.CircleGeometry(4.9, 40), new THREE.MeshStandardMaterial({ map: HTEX, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 })); pad.rotation.x = -Math.PI / 2; pad.rotation.z = yaw; pad.position.set(x, top + 0.005, z); pad.receiveShadow = true; pad.userData.noBatch = true; B.root.add(pad);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? '#7dff9a' : '#ffd04d', toneMapped: false })); l.position.set(x + Math.cos(a) * 4.95, top + 0.05, z + Math.sin(a) * 4.95); B.root.add(l); }
  // windsock on a pole at the edge
  const sx = x + Math.cos(yaw + 2.4) * 6.6, sz = z + Math.sin(yaw + 2.4) * 6.6, sy = T.at(sx, sz);
  B.block(sx, sy + 2.2, sz, 0.12, 4.4, 0.12, { mat: 'metal' });
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.5, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#ff7a2a', roughness: 0.7, side: THREE.DoubleSide })); sock.rotation.z = -Math.PI / 2; sock.position.set(sx + 0.75, sy + 4.2, sz); sock.userData.noBatch = true; B.root.add(sock);
  B.anim.push(t => { sock.rotation.y = Math.sin(t * 0.4 + k) * 0.6; sock.rotation.x = Math.sin(t * 2.3 + k) * 0.08; });
  B.heli(x, top + 1.08, z, yaw, { color: ['#ff5f57', '#4f9dff', '#ffd04d'][k % 3] });
}
function vehicles(B, T) {
  const car = (x, z, yaw, k) => B.car(x, T.at(x, z) + 1.05, z, yaw, CAR_SET[k % CAR_SET.length]);
  const boat = (x, z, yaw, k) => B.boat(x, 0.35, z, yaw, { color: CAR_COLS[(k + 3) % CAR_COLS.length] });
  [[64, 31.5], [68, 31.8], [72, 32.1], [76, 32.4]].forEach(([x, z], k) => car(x, z, PI, k));
  car(34, 98, -0.4, 4); car(-112, 76, 0.3, 5); car(300, 58, PI / 2, 6); car(262, 6, -PI / 2, 7); car(-10, -96, 0, 1); car(-140, 30, PI / 2, 2); car(80, -30, 0.5, 3);
  boat(-39.8, 141, 0, 0); boat(-24.2, 143, 0, 1); boat(6.4, 141, 0, 2); boat(21.6, 143, 0, 3);
  boat(258, 104, PI / 2, 4); boat(236, -238, 1.2, 5); boat(-172, 280, -0.6, 6); boat(-194, 20, PI, 7); boat(384, 30, PI / 2, 1); boat(-18, -152, PI, 2); boat(-84, 142, PI / 2, 3);
}

/* ---------------- collectibles + races + football ---------------- */
function star(B, T, s, idx) {
  const [x, z, kind] = s; let y = Math.max(0.6, T.at(x, z)) + 1.3;
  if (kind === 'fountain') y = T.at(x, 18) + 3.6; else if (kind === 'bridge') y = 1.6; else if (kind === 'roof') y = T.at(x, z) + 6.8; else if (kind === 'tower') y = T.at(x, 80) + 5.6; else if (kind === 'ramp') y = T.at(250, 22) + 7.5; else if (kind === 'buoy') y = 2.6; else if (kind === 'pillar') y = 6.9; else if (kind === 'peak') y = T.at(x, z) + 1.6; else if (kind === 'pier') y = 3.1; else if (kind === 'reef') y = 1.4;
  const zz = kind === 'fountain' ? 18 : kind === 'tower' ? 80 : kind === 'ramp' ? 22 : z, xx = kind === 'tower' ? 300 : kind === 'ramp' ? 250 : kind === 'pier' ? 14 : x;
  const zf = kind === 'pier' ? 150 : zz;
  if (kind === 'roof') { B.block(xx, y - 1.1, zf, 3, 0.3, 3, { mat: 'wood' }); }
  if (kind === 'buoy') { const b = buoyMesh('#ffd04d'); b.position.set(xx, 0, zf); B.root.add(b); B.anim.push(t => { b.position.y = waveAt(xx, zf, t) - 0.1; b.rotation.z = Math.sin(t * 1.3 + xx) * 0.08; }); }
  const m = starMesh(); m.position.set(xx, y, zf); m.userData.noBatch = true; B.root.add(m);
  const o = { idx, x: xx, y, z: zf, m, got: false }; B.stars.push(o);
  B.anim.push(t => { if (o.got) return; m.userData.spin.rotation.y = t * 2 + idx; m.position.y = y + Math.sin(t * 2 + idx) * 0.12; });
  B.devices.push({ kind: 'star', step: () => { if (o.got) return; for (const p of B.players) { const q = p.cur.p; if (Math.abs(q.x - xx) < 1.6 && Math.abs(q.z - zf) < 1.6 && Math.abs(q.y - y) < 1.9) { B.collectStar(idx, p); break; } } } });
}
function race(B, T, R, ri) {
  let gates;
  if (R.gates === 'ring') { const road = T.roads.find(q => q.id === 'ring').pts; const L = road.length; let s0 = 0, bd = 1e9; road.forEach((p, i) => { const d = Math.hypot(p.x - R.start[0], p.z - R.start[1]); if (d < bd) { bd = d; s0 = i; } }); gates = []; const n = 12; for (let k = 0; k < n; k++) { const i = (s0 + Math.round(k * L / n)) % L, p = road[i], q = road[(i + 2) % L]; gates.push({ x: p.x, y: p.y + 2.2, z: p.z, yaw: Math.atan2(q.x - p.x, q.z - p.z) }); } }
  else { const pts = [R.start].concat(R.gates); gates = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return { x: p[0], y: p[2] ?? 1.6, z: p[1], yaw: Math.atan2(q[0] - p[0], q[1] - p[1]) }; }); }
  const rc = { idx: ri, id: R.id, kind: R.kind, gates, runs: new Map(), cool: new Map() };
  gates.forEach((g, i) => {
    const m = ringMesh(i === 0 ? 4.6 : 4.2); m.position.set(g.x, g.y, g.z); m.rotation.y = g.yaw; m.userData.noBatch = true; B.root.add(m); g.m = m; m.material.opacity = i === 0 ? 0.9 : 0.35;
    if (R.kind === 'boat') for (const s of [-1, 1]) { const b = buoyMesh(i === 0 ? '#ffd04d' : '#ff5f57'); const bx = g.x + Math.cos(g.yaw) * 4.8 * s, bz = g.z - Math.sin(g.yaw) * 4.8 * s; b.position.set(bx, 0, bz); B.root.add(b); B.anim.push(t => { b.position.y = waveAt(bx, bz, t) - 0.1; }); }
  });
  const g0 = gates[0]; const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({ map: checkerTex(), side: THREE.DoubleSide })); flag.position.set(g0.x, g0.y + 3.4, g0.z); flag.rotation.y = g0.yaw; B.root.add(flag);
  B.races.push(rc);
  B.devices.push({ kind: 'race', step: (dt) => {
    for (const p of B.players) {
      if (!p.seat || p.seat.i !== 0 || p.seat.v.kind !== R.kind) { if (rc.runs.has(p.id) && !p.seat) rc.runs.delete(p.id); continue; }
      const run = rc.runs.get(p.id), q = p.cur.p;
      const hit = g => Math.hypot(q.x - g.x, q.z - g.z) < 5.2 && Math.abs(q.y - g.y) < 4.5;
      if (!run) { const cd = rc.cool.get(p.id) || 0; if (cd > 0) { rc.cool.set(p.id, hit(g0) ? 2 : cd - dt); continue; } if (hit(g0)) { rc.runs.set(p.id, { next: 1, t: 0 }); B.ev('race', g0, p.slot, { r: ri, n: gates.length }); } continue; }
      run.t += dt; if (run.t > 400) { rc.runs.delete(p.id); continue; }
      const g = gates[run.next % gates.length];
      if (hit(g)) { if (run.next === gates.length) { B.ev('raceEnd', g, p.slot, { r: ri, t: Math.round(run.t * 10) / 10 }); rc.runs.delete(p.id); rc.cool.set(p.id, 2); } else { B.ev('racegate', g, p.slot, { r: ri, i: run.next }); run.next++; } }
    }
  } });
}
let CHECK = null; function checkerTex() { if (CHECK) return CHECK; const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 8, j * 8, 8, 8); } CHECK = new THREE.CanvasTexture(c); CHECK.colorSpace = THREE.SRGBColorSpace; CHECK.magFilter = THREE.NearestFilter; return CHECK; }
function football(B, T) {
  const cx = 40, cz = -34; let top = -1e9, sum = 0, cnt = 0; for (let x = -22; x <= 22; x += 4) for (let z = -14; z <= 14; z += 4) { const h = T.at(cx + x, cz + z); top = Math.max(top, h); sum += h; cnt++; } top = (top + sum / cnt) / 2 + 0.12;
  // mown in stripes, with a wall of stone round it
  B.block(cx, top - 1.6, cz, 44, 3.2, 28, { mat: 'stoneplain' }); for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 27.4).rotateX(-PI / 2), surf('grass', { color: i % 2 ? '#a9d67c' : '#8cc463', roughness: 0.95 })); { const U = m.geometry.attributes.uv, Q = m.geometry.attributes.position; for (let j = 0; j < U.count; j++) U.setXY(j, (Q.getX(j) + i * 4) / 2.4, Q.getZ(j) / 2.4); } m.position.set(cx - 20 + i * 4, top + 0.012, cz); m.receiveShadow = true; B.root.add(m); }
  const lineM = new THREE.MeshBasicMaterial({ color: '#f4f8f0' }); const line = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineM); m.rotation.x = -PI / 2; m.position.set(cx + x, top + 0.02, cz + z); B.root.add(m); };
  line(40, 0.15, 0, -12); line(40, 0.15, 0, 12); line(0.15, 24, -20, 0); line(0.15, 24, 20, 0); line(0.15, 24, 0, 0);
  const circ = new THREE.Mesh(new THREE.RingGeometry(3.9, 4.05, 40), lineM); circ.rotation.x = -PI / 2; circ.position.set(cx, top + 0.02, cz); B.root.add(circ);
  const goals = [];
  for (const s of [-1, 1]) {
    const gx = cx + s * 21.2; for (const e of [-1, 1]) B.cyl(gx, top + 1.1, cz + e * 3, 0.1, 2.2, { mat: 'white' });
    B.block(gx, top + 2.25, cz, 0.2, 0.2, 6.2, { mat: 'white' }); B.block(gx + s * 1.5, top + 1.1, cz, 0.1, 2.2, 6, { mat: '#e8eef2' }); for (const e of [-1, 1]) B.block(gx + s * 0.75, top + 1.1, cz + e * 3, 1.5, 2.2, 0.08, { mat: '#e8eef2' });
    goals.push({ x: gx + s * 0.75, z: cz, s });
  }
  const ball = B.ball(cx, top + 0.2, cz, 0.55, { color: '#ffffff', stripe: true, bounce: 0.6, density: 4 }); ball.home.p.set(cx, top + 0.6, cz);
  let cool = 0; B.devices.push({ kind: 'goal', step: (dt) => { cool -= dt; const p = ball.cur.p; if (cool > 0) { if (cool < 0.1) B.resetObj(ball); return; } for (const g of goals) if (Math.abs(p.x - g.x) < 0.75 && Math.abs(p.z - g.z) < 2.9 && p.y < top + 2.2) { B.ev('goal', { x: p.x, y: p.y, z: p.z }, -1, g.s); cool = 2.2; } if (Math.hypot(p.x - cx, p.z - cz) > 40) B.resetObj(ball); } });
  B.sign(cx - 4, top, cz + 15, 0, 'wFootball');
}

/* ---------------- trees, rocks, grass ---------------- */
function scatter(B, T, r, nearRoad) {
  const avoid = [[TOWN.x, 18, 30], [40, -34, 26], [-8, 126, 30], [MOUNTAIN.x, MOUNTAIN.z, 6], [40, 108, 22], [50, 92, 17], [18, -16, 14], [-50, 52, 10]].concat(STATIONS.map(s => [s.x, s.z, 9]), HELIPADS.map(h => [h[0], h[1], 10]));
  const ok = (x, z) => !avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar);
  let n = 0;
  for (let i = 0; i < 900 && n < 210; i++) {
    const x = -175 + r() * 350, z = -130 + r() * 260, y = T.at(x, z); if (y < 2.2 || !ok(x, z) || nearRoad(x, z, 7)) continue;
    const sl = Math.abs(T.at(x + 2, z) - T.at(x - 2, z)) + Math.abs(T.at(x, z + 2) - T.at(x, z - 2)); if (sl > 3) { if (r() < 0.5) rrock(B, x, y - 0.2, z, 0.8 + r() * 1.4, i); continue; }
    if (y > 9) rtree(B, x, y - 0.1, z, 0.75 + r() * 0.4, 'pine', i); else if (r() < 0.75) rtree(B, x, y - 0.1, z, 0.7 + r() * 0.45, r() < 0.3 ? 'pine' : r() < 0.3 ? 'birch' : 'oak', i); else { const b = realBush(i, 0.8 + r() * 0.5); B.add(b, x, y - 0.05, z); }
    n++;
  }
  // sandy coast palms on the main island
  for (let i = 0; i < 400 && n < 260; i++) { const a = r() * PI * 2, x = Math.cos(a) * 180 * (0.84 + r() * 0.08), z = Math.sin(a) * 135 * (0.84 + r() * 0.08), y = T.at(x, z); if (y < 0.7 || y > 2.4 || !ok(x, z) || nearRoad(x, z, 6) || (z > 110 && Math.abs(x + 8) < 50)) continue; palm(B, x, y, z, 0.75 + r() * 0.4, i); n++; }
  // grass blades around the town and fields
  const q = B.gfx.quality; if (q === 'low') return;
  // road mask on a coarse grid so grass never grows on the asphalt
  const S = 512, mask = new Uint8Array(S * S), cs = T.size / S;
  for (const R0 of T.roads) { for (const p of R0.pts) { const rad = R0.w / 2 + (Math.hypot(p.x - TOWN.x, p.z - 18) < 84 ? 2.5 : 1.2), rc = Math.ceil(rad / cs); const ci = Math.floor((p.x - T.x0) / cs), cj = Math.floor((p.z - T.z0) / cs); for (let a = -rc; a <= rc; a++) for (let b = -rc; b <= rc; b++) { const ii = ci + a, jj = cj + b; if (ii < 0 || jj < 0 || ii >= S || jj >= S) continue; if (Math.hypot(a, b) * cs <= rad) mask[jj * S + ii] = 1; } } }
  const onRoad = (x, z) => { const ii = Math.floor((x - T.x0) / cs), jj = Math.floor((z - T.z0) / cs); return ii >= 0 && jj >= 0 && ii < S && jj < S && mask[jj * S + ii] === 1; };
  const dens = (x, z) => { const y = T.at(x, z); if (y < 2.0 || y > 30 || onRoad(x, z) || Math.hypot(x - TOWN.x, z - 18) < 18 || (Math.abs(x - 40) < 23 && Math.abs(z + 34) < 15)) return 0; const sl = Math.abs(T.at(x + 2, z) - T.at(x - 2, z)) + Math.abs(T.at(x, z + 2) - T.at(x, z - 2)); return Math.max(0, 1 - sl / 2.4) * Math.min(1, (y - 2.0) * 1.5); };
  const g = grassCarpet(T, dens, { count: q === 'high' ? 48000 : 24000, radius: q === 'high' ? 32 : 24, c1: '#4d7a2a', c2: '#9cbb55' }); B.root.add(g);
  B.anim.push(() => { const cams = B.gfx._cams; if (cams && cams[0]) g.userData.follow(cams[0], cams.length > 1); });
}

/* ---------------- dolphins, gulls ---------------- */
function wildlife(B, T, r) {
  for (const [cx, cz, a0] of [[60, 196, 0.2], [380, 80, 1.8], [-250, 40, -1.4]]) {
    for (let k = 0; k < 3; k++) {
      const d = dolphinMesh(), ph = k * 0.7 + r() * 0.3; d.userData.noBatch = true; B.root.add(d);
      B.anim.push(t => { const T0 = 7, s = ((t + ph * 2.3) % T0) / T0, ang = a0 + Math.floor((t + ph * 2.3) / T0) * 0.9; const along = (s - 0.5) * 40, x = cx + Math.sin(ang) * along + Math.cos(ang) * k * 2.2, z = cz + Math.cos(ang) * along - Math.sin(ang) * k * 2.2;
        const jump = Math.max(0, Math.sin(s * PI * 5)) * (k === 1 ? 2.2 : 1.5), y = jump - 0.9 + (jump > 0 ? 0.6 : 0); d.position.set(x, y, z); d.rotation.set(-Math.cos(s * PI * 5) * 0.8 * (jump > 0 ? 1 : 0), ang, 0, 'YXZ'); d.visible = y > -1.4; });
    }
  }
  for (const [cx, cz, h] of [[-8, 140, 16], [285, 40, 18], [112, -76, 40], [-15, 18, 22]]) {
    for (let k = 0; k < 3; k++) { const g = gullMesh(), rr = 14 + k * 6, sp = 0.25 + r() * 0.15, ph = r() * 6; g.userData.noBatch = true; B.root.add(g);
      B.anim.push(t => { const a = t * sp + ph; g.position.set(cx + Math.cos(a) * rr, h + Math.sin(t * 0.7 + k) * 2, cz + Math.sin(a) * rr); g.rotation.set(0, -a, 0.35); const fl = Math.sin(t * 9 + k) * 0.5; g.userData.wings[0].rotation.z = fl; g.userData.wings[1].rotation.z = -fl; }); }
  }
}

/* ---------------- townsfolk: cosmetic beans walking around (not simulated, not synced) ---------------- */
function npcs(B, T, r) {
  const paths = [
    { pts: smoothPath([[-15 + 12, 18], [-15, 30], [-15 - 12, 18], [-15, 6]], true, 1) },
    { pts: smoothPath([[-70, 26], [-30, 25], [10, 26], [50, 27], [10, 28], [-30, 28]], true, 1) },
    { pts: smoothPath([[-9, -60], [-9, -25], [-8, 45], [-7, 90], [-8, 45], [-9, -25]], true, 1) },
    { pts: smoothPath([[260, 70], [300, 82], [330, 60], [300, 70]], true, 1) },
    { pts: smoothPath([[-30, 122], [20, 122], [-5, 124]], true, 1) },
    { pts: smoothPath([[12, -10], [24, -20], [26, -8], [14, -24]], true, 1) }
  ];
  const cols = ['#ffb4a2', '#8bd450', '#f4f1ea', '#2fd6d0', '#b57bff', '#f45b69'];
  paths.forEach((P, i) => {
    const look = { c: cols[i], hat: B.festive && i % 3 !== 2 ? (i % 4 === 1 ? 'antlers' : 'santa') : HATS[(i * 5 + 3) % HATS.length], eyes: EYES[i % EYES.length], acc: ACCS[(i * 2) % ACCS.length], fit: FITS[(i * 3 + 1) % FITS.length] };
    const view = new CharacterView(B.gfx.scene, look, null);
    const n = { view, P: P.pts, s: r() * P.pts.length, sp: 1.2 + r() * 0.5, said: 0, wave: 0 };
    B.npcs.push(n);
  });
}
// called every rendered frame by the game (works on host and clients alike)
export function updateNpcs(w, dt, near, say) {
  if (!w.npcs) return;
  for (const n of w.npcs) {
    const L = n.P.length; n.s = (n.s + n.sp * dt) % L; const i = Math.floor(n.s), k = n.s - i, a = n.P[i], b = n.P[(i + 1) % L];
    const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = terrain().at(x, z) + 0.69, yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const v = n.view; const far = near && near.distanceToSquared(new V3(x, y, z)) > 120 * 120; v.root.visible = !far; v.limbs.visible = !far; if (far) continue;
    n.said -= dt; n.wave = Math.max(0, n.wave - dt);
    if (near && n.said <= 0 && near.distanceToSquared(new V3(x, y, z)) < 9) { n.said = 25; n.wave = 2.2; say(v); }
    const t = performance.now() / 1000, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw), sw = Math.sin(t * 7 + n.s) * 0.22;
    const hands = [-1, 1].map((s, h) => (n.wave > 0 && h === 1) ? new V3(x + rx * s * 0.4 + fx * 0.15, y + 0.95 + Math.sin(t * 13) * 0.08, z + rz * s * 0.4 + fz * 0.15) : new V3(x + rx * s * 0.42 + fx * (sw * s), y - 0.22, z + rz * s * 0.42 + fz * (sw * s)));
    const vel = new V3(fx * n.sp, 0, fz * n.sp);
    v.update({ pos: new V3(x, y, z), yaw, vel: n.wave > 0 ? new V3() : vel, gvel: null, ground: true, hands, grab: [false, false], dizzy: false, cheer: false, look: 0, lookYaw: yaw, flop: false, rot: null, emote: 0, launched: false }, dt);
  }
}

function rtree(B, x, y, z, s, kind, seed) { const m = realTree(seed, s, kind); B.add(m, x, y - 0.1, z); B.staticCol(R.ColliderDesc.cylinder(1.6 * s, (kind === 'pine' ? 0.3 : 0.36) * s), x, y + 1.5 * s, z); }
function rrock(B, x, y, z, s, seed) { const m = realRock(seed, s * 0.9, false); B.add(m, x, y - s * 0.15, z); B.staticCol(R.ColliderDesc.ball(s * 0.6), x, y + s * 0.05, z); }
