// Survival world: a big untouched island. Forests, meadows, a mountain range, lakes and beaches,
// with only the remains of people: old ruins, shipwrecks on the beaches and abandoned vehicles (two jeeps still run).
import R from './vendor/rapier.mjs';
import { THREE, waterMesh, mulberry, carMesh, gullMesh, rbox } from './gfx.js';
import { Survival } from './survival.js';
import { buildWildTerrain, wfbm } from './wildmap.js';
import { realTerrain, grassCarpet, realTree, realBush, realRock, layerTex, tagFell, fellReset, farForest } from './nature.js';
import { wellMesh } from './fauna.js';
const V3 = THREE.Vector3, PI = Math.PI;
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let WT = null;
export const wildTerrain = () => WT || (WT = buildWildTerrain());
export const WILD_WORLD = { id: 'survival', theme: 'wild', music: 5, build: B => buildWilds(B), world: true, free: true, survival: true, wild: true };

function heightTex(T) {
  const N = T.n + 1, d = new Uint8Array(N * N * 4), lo = -14, hi = 6;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const v = Math.round(Math.max(0, Math.min(1, (T.H[i * N + j] - lo) / (hi - lo))) * 255), k = (j * N + i) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; t.userData.perLevel = true;
  return { tex: t, x0: T.x0, z0: T.z0, size: T.size, hmin: lo, hmax: hi };
}
export const forestOf = T => (x, z) => { const h = T.at(x, z); if (h < 2.2) return 0; const f = wfbm(x * 0.0042 + 21, z * 0.0042 - 8, 4); return sst(0.46, 0.6, f) * sst(2.2, 5, h) * sst(74, 60, h); };

/* ---------------- materials for remains ---------------- */
const MT = {};
function ctex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
function noiseFill(g, w, h, a, seed) { const r = mulberry(seed); const im = g.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * a; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0); }
export function remainsMat(name) {
  if (MT[name]) return MT[name];
  let m;
  if (name === 'ruin') m = new THREE.MeshStandardMaterial({ map: layerTex(2), normalMap: layerTex(2, true), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.9, vertexColors: true, color: '#d8d2c6' });
  else if (name === 'oldwood') m = new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.DoubleSide, map: ctex(256, 256, (g, w, h) => { const r = mulberry(5); for (let i = 0; i < 8; i++) { const v = 105 + r() * 35; g.fillStyle = `rgb(${v + 18},${v + 6},${v - 10})`; g.fillRect(0, i * 32, w, 32); g.fillStyle = 'rgba(20,14,8,.7)'; g.fillRect(0, i * 32, w, 2); } g.strokeStyle = 'rgba(30,20,12,.35)'; for (let i = 0; i < 90; i++) { const y = r() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (r() - 0.5) * 5); g.stroke(); } for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${90 + r() * 40},${110 + r() * 30},${70},.25)`; g.beginPath(); g.arc(r() * w, r() * h, 4 + r() * 14, 0, 7); g.fill(); } noiseFill(g, w, h, 26, 7); }) });
  else if (name === 'rust') m = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.35, side: THREE.DoubleSide, map: ctex(256, 256, (g, w, h) => { const r = mulberry(9); g.fillStyle = '#6c3d22'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const c = [[150, 74, 32], [96, 52, 30], [70, 66, 60], [178, 98, 46], [52, 40, 32]][Math.floor(r() * 5)]; g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.25 + r() * 0.4})`; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 26, 2 + r() * 14, r() * 3, 0, 7); g.fill(); } for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(40,24,14,.4)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 10 + r() * 40); } noiseFill(g, w, h, 30, 11); }) });
  else if (name === 'paintold') m = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.1, side: THREE.DoubleSide, map: ctex(256, 256, (g, w, h) => { const r = mulberry(13); g.fillStyle = '#d9d6cc'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${120 + r() * 40},${100 + r() * 30},${70},${0.15 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 20, 2 + r() * 8, r() * 3, 0, 7); g.fill(); } g.fillStyle = 'rgba(40,70,110,.8)'; g.fillRect(0, h * 0.62, w, 10); noiseFill(g, w, h, 14, 17); }) });
  else if (name === 'canvas') m = new THREE.MeshStandardMaterial({ color: '#8d8466', roughness: 1, side: THREE.DoubleSide });
  else if (name === 'concrete') m = new THREE.MeshStandardMaterial({ map: layerTex(2), roughness: 0.95, color: '#b5b2aa', vertexColors: true });
  m.userData.remains = true;
  return (MT[name] = m);
}

/* ---------------- geometry helpers ---------------- */
// box with world-ish uvs (texture scale k per metre) and vertex colours for moss at the bottom / dirt
function sbox(w, h, d, k = 0.35, moss = 0.6) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); if (ay > 0.5) uv.setXY(i, x * k, z * k); else if (ax > 0.5) uv.setXY(i, z * k, y * k); else uv.setXY(i, x * k, y * k);
    const low = sst(h * 0.5, -h * 0.5, y) * moss, top = ay > 0.5 && n.getY(i) > 0 ? 0.5 : 0; const c = new THREE.Color(1, 1, 1).lerp(new THREE.Color('#6f8a4a'), Math.min(0.75, low * 0.6 + top * 0.6)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
class Kit { // collects meshes + colliders for one structure, placed at (x, y, z) with a yaw
  constructor(B, x, y, z, yaw) { this.B = B; this.g = new THREE.Group(); this.g.position.set(x, y, z); this.g.rotation.y = yaw; this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.c = Math.cos(yaw); this.s = Math.sin(yaw); B.root.add(this.g); }
  wp(lx, ly, lz) { return { x: this.x + this.c * lx + this.s * lz, y: this.y + ly, z: this.z - this.s * lx + this.c * lz }; }
  mesh(geo, mat, lx, ly, lz, rot) { const m = new THREE.Mesh(geo, mat); m.position.set(lx, ly, lz); if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0); m.castShadow = true; m.receiveShadow = true; this.g.add(m); return m; }
  // stone block with a collider (local axis aligned, optional extra yaw)
  block(w, h, d, lx, ly, lz, o = {}) {
    const m = this.mesh(sbox(w, h, d, o.k ?? 0.35, o.moss ?? 0.6), o.mat || remainsMat('ruin'), lx, ly + h / 2, lz, o.rot);
    if (o.col !== false) { const p = this.wp(lx, ly + h / 2, lz), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rot ? o.rot[0] : 0, this.yaw + (o.rot ? o.rot[1] : 0), o.rot ? o.rot[2] : 0)); this.B.staticCol(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2), p.x, p.y, p.z, { x: q.x, y: q.y, z: q.z, w: q.w }); }
    return m;
  }
  // a broken wall from (ax, az) to (bx, bz): uneven height, gaps, fallen stones
  wall(ax, az, bx, bz, h, r, o = {}) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.1)), a = Math.atan2(bx - ax, bz - az), t = o.t || 0.55;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n, x = ax + (bx - ax) * f, z = az + (bz - az) * f; const hh = h * (o.even ? 1 : (0.25 + 0.75 * Math.pow(Math.abs(Math.sin(i * 1.7 + r() * 0.8 + (o.seed || 0))), 0.7))) * (r() < (o.gaps ?? 0.12) ? 0 : 1);
      if (hh < 0.2) { if (r() < 0.6) this.rubble(x + (r() - 0.5) * 1.5, z + (r() - 0.5) * 1.5, r); continue; }
      this.block(L / n + 0.02, hh, t, x, 0, z, { rot: [0, a + PI / 2, 0] });
      if (r() < 0.18) this.block(0.5 + r() * 0.3, 0.4, 0.45, x + Math.cos(a) * (0.9 + r()), 0, z - Math.sin(a) * (0.9 + r()), { rot: [r() * 0.3, r() * 3, r() * 0.3], col: false });
    }
  }
  rubble(lx, lz, r) { const p = this.wp(lx, 0, lz), y = this.B.T.at(p.x, p.z); const m = realRock(Math.floor(r() * 99), 0.5 + r() * 0.6, true); m.position.set(lx, y - this.y + 0.05, lz); this.g.add(m); }
  column(lx, lz, h, rad, r) { this.block(rad * 2.6, 0.35, rad * 2.6, lx, 0, lz); const g = new THREE.CylinderGeometry(rad * 0.9, rad, h, 14, 3); colorUV(g, 0.5); this.mesh(g, remainsMat('ruin'), lx, 0.35 + h / 2, lz); const p = this.wp(lx, 0.35 + h / 2, lz); this.B.staticCol(R.ColliderDesc.cylinder(h / 2, rad), p.x, p.y, p.z); if (h > 3) this.block(rad * 2.4, 0.3, rad * 2.4, lx, 0.35 + h, lz); }
  fallenColumn(lx, lz, len, rad, a) { const g = new THREE.CylinderGeometry(rad * 0.9, rad, len, 14, 2); colorUV(g, 0.5); this.mesh(g, remainsMat('ruin'), lx, rad * 0.9, lz, [0, a, PI / 2]); const p = this.wp(lx, rad * 0.9, lz), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.yaw + a, PI / 2)); this.B.staticCol(R.ColliderDesc.cylinder(len / 2, rad), p.x, p.y, p.z, { x: q.x, y: q.y, z: q.z, w: q.w }); }
}
function colorUV(g, k) { const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { uv.setXY(i, uv.getX(i) * 3, p.getY(i) * k); const low = sst(0.5, -1.5, p.getY(i)); const c = new THREE.Color(1, 1, 1).lerp(new THREE.Color('#6f8a4a'), low * 0.5); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; }

/* ---------------- ruins ---------------- */
// an old stone well with fresh water (hold R to drink and fill your bottles)
function well(B, K, lx, lz) { const p = K.wp(lx, 0, lz), y = B.T.at(p.x, p.z), m = wellMesh(); m.position.set(p.x, y - 0.06, p.z); m.rotation.y = lx + lz; B.root.add(m); B.staticCol(R.ColliderDesc.cylinder(0.42, 0.92), p.x, y + 0.36, p.z); B.svWells.push({ x: p.x, y: y + 0.1, z: p.z }); }
function ruin(B, R0, i) {
  const r = mulberry(i * 131 + 17), K = new Kit(B, R0.x, R0.y - 0.15, R0.z, R0.yaw), loot = (lx, lz) => { const p = K.wp(lx, 0.2, lz); B.svLoot.push({ x: p.x, y: B.T.at(p.x, p.z) + 0.05, z: p.z }); };
  if (R0.kind === 'temple') {
    K.block(16, 0.6, 22, 0, -0.3, 0, { k: 0.25 }); K.block(14, 0.4, 20, 0, 0.3, 0, { k: 0.25 });
    for (let s = 0; s < 3; s++) K.block(6, 0.3, 0.8, 0, -0.3 + s * 0.3, 11.4 + (2 - s) * 0.7);
    for (const sx of [-5.5, 5.5]) for (let k = 0; k < 6; k++) { const lz = -8 + k * 3.2; if (r() < 0.3) { K.block(1.4, 0.4 + r() * 0.8, 1.4, sx, 0.7, lz); if (r() < 0.7) K.fallenColumn(sx + (sx > 0 ? 2.2 : -2.2), lz + (r() - 0.5) * 2, 3 + r() * 2, 0.5, r() * 0.8 - 0.4); } else K.column(sx, lz, 2.5 + r() * 3.2, 0.5, r); }
    K.wall(-6.8, -9.8, 6.8, -9.8, 3.6, r, { t: 0.8 }); K.block(3, 1, 2, 0, 0.7, -7, {}); loot(0, -5.5); loot(3, 6);
  } else if (R0.kind === 'village') {
    const houses = [[-8, -6, 6, 5], [6, -7, 5, 5.5], [-6, 7, 5.5, 6], [8, 6, 6, 4.5]];
    houses.forEach(([cx, cz, w, d], k) => { const h = 2.2 + r() * 1.4; K.wall(cx - w / 2, cz - d / 2, cx + w / 2, cz - d / 2, h, r, { seed: k }); K.wall(cx + w / 2, cz - d / 2, cx + w / 2, cz + d / 2, h, r, { seed: k + 2 }); K.wall(cx + w / 2, cz + d / 2, cx + 0.6, cz + d / 2, h, r, { seed: k + 4 }); K.wall(cx - 0.8, cz + d / 2, cx - w / 2, cz + d / 2, h, r, { seed: k + 1 }); K.wall(cx - w / 2, cz + d / 2, cx - w / 2, cz - d / 2, h, r, { seed: k + 3, gaps: 0.25 }); if (k % 2 === 0) loot(cx, cz); });
    well(B, K, 0, 0);
  } else if (R0.kind === 'tower') {
    const H = 7 + r() * 5, rad = 3.2, n = 18;
    for (let k = 0; k < n; k++) { const a = k / n * PI * 2; if (k === 3 || k === 4) { K.block(1.2, 2.6, 0.8, Math.cos(a) * rad, H * 0.55, Math.sin(a) * rad, { rot: [0, -a + PI / 2, 0] }); continue; } const hh = H * (0.35 + 0.65 * Math.abs(Math.sin(k * 0.9 + 1))); K.block(1.2, hh, 0.85, Math.cos(a) * rad, 0, Math.sin(a) * rad, { rot: [0, -a + PI / 2, 0] }); }
    for (let k = 0; k < 7; k++) K.rubble(Math.cos(k) * (rad + 2 + r() * 3), Math.sin(k) * (rad + 2 + r() * 3), r);
    // a broken staircase inside
    for (let s = 0; s < 6; s++) { const a = s * 0.55 + 1; K.block(1.4, 0.3, 0.9, Math.cos(a) * (rad - 1.2), s * 0.55, Math.sin(a) * (rad - 1.2), { rot: [0, -a, 0] }); }
    loot(0, 0);
  } else if (R0.kind === 'fort') {
    const S = 13; K.wall(-S, -S, S, -S, 3.4, r, { t: 0.9, gaps: 0.18 }); K.wall(S, -S, S, S, 3.4, r, { t: 0.9, seed: 2 }); K.wall(S, S, 2.5, S, 3.4, r, { t: 0.9, seed: 3 }); K.wall(-2.5, S, -S, S, 3.4, r, { t: 0.9, seed: 4 }); K.wall(-S, S, -S, -S, 3.4, r, { t: 0.9, seed: 5, gaps: 0.3 });
    for (const [cx, cz] of [[-S, -S], [S, -S], [S, S], [-S, S]]) K.block(3.4, 3 + r() * 3, 3.4, cx, 0, cz, { k: 0.3 });
    K.block(5, 0.5, 5, 0, 0, 0); loot(-6, -6); loot(6, 4); well(B, K, -6, 6);
  } else if (R0.kind === 'chapel') {
    K.wall(-4, -7, 4, -7, 6.5, r, { t: 0.7, even: false, gaps: 0.05 }); K.wall(4, -7, 4, 7, 4, r, { t: 0.7, seed: 1 }); K.wall(-4, 7, -1, 7, 4, r, { t: 0.7, seed: 2 }); K.wall(1, 7, 4, 7, 4, r, { t: 0.7, seed: 3 }); K.wall(-4, 7, -4, -7, 4, r, { t: 0.7, seed: 4, gaps: 0.2 });
    for (let k = 0; k <= 8; k++) { const a = k / 8 * PI; K.block(0.5, 0.5, 0.75, Math.cos(a) * 1.15, 3.2 + Math.sin(a) * 1.1, 7, { col: false }); }
    K.block(2.2, 0.9, 1.2, 0, 0, -5.4); loot(0, -4); loot(-2.5, 4);
  } else if (R0.kind === 'arch') {
    for (const sx of [-3, 3]) K.block(1.6, 5, 1.6, sx, 0, 0);
    for (let k = 0; k <= 10; k++) { const a = k / 10 * PI; K.block(0.9, 0.8, 1.5, Math.cos(a) * 3, 5 + Math.sin(a) * 2.2, 0, { rot: [0, 0, a - PI / 2], col: k === 5 }); }
    for (let k = 0; k < 6; k++) K.block(1.2, 0.7, 1.2, (r() - 0.5) * 12, 0, 3 + r() * 6, { rot: [r() * 0.4, r() * 3, r() * 0.3] });
    K.wall(-10, -6, -4, -6, 2.4, r, {}); K.wall(4, -6, 10, -6, 2, r, { seed: 3 }); loot(0, -3);
  } else if (R0.kind === 'camp') {
    well(B, K, 3.8, 3.6);
    // abandoned campsite: fire ring, log seats, a torn tent, crates and a barrel
    for (let k = 0; k < 9; k++) { const a = k / 9 * PI * 2; const m = realRock(k, 0.32, true); m.position.set(Math.cos(a) * 0.9, 0.05, Math.sin(a) * 0.9); K.g.add(m); }
    for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2 + 0.4; const lg = new THREE.CylinderGeometry(0.22, 0.24, 1.8, 10); K.mesh(lg, remainsMat('oldwood'), Math.cos(a) * 2.4, 0.22, Math.sin(a) * 2.4, [0, -a, PI / 2]); }
    const tent = new THREE.Group(); tent.position.set(-4.5, 0, -2); tent.rotation.y = 0.4; K.g.add(tent);
    for (const s of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 6), remainsMat('oldwood')); pole.position.set(0, 1.0, s * 1.4); pole.rotation.z = 0; tent.add(pole); const side = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3, 4, 4), remainsMat('canvas')); const sp = side.geometry.attributes.position; for (let q = 0; q < sp.count; q++) sp.setZ(q, Math.sin(sp.getX(q) * 2 + sp.getY(q)) * 0.06); side.geometry.computeVertexNormals(); side.position.set(s * 0.62, 0.95, 0); side.rotation.set(0, PI / 2, s * -0.62); side.castShadow = true; tent.add(side); }
    K.block(0.9, 0.7, 0.9, 3.5, 0, -2.5, { mat: remainsMat('oldwood'), k: 1, moss: 0.2 }); K.block(0.8, 0.6, 0.8, 4.2, 0, -1.4, { mat: remainsMat('oldwood'), k: 1, moss: 0.2, rot: [0, 0.5, 0] });
    const bar = new THREE.CylinderGeometry(0.34, 0.34, 0.95, 16); K.mesh(bar, remainsMat('rust'), 2.6, 0.48, 2.8); const bp = K.wp(2.6, 0.48, 2.8); B.staticCol(R.ColliderDesc.cylinder(0.48, 0.34), bp.x, bp.y, bp.z);
    loot(3.8, -2.2);
  }
  return K;
}

/* ---------------- shipwrecks ---------------- */
// open hull shell: length along z (bow +z), U-shaped cross sections; `cut` removes a broken section
function hullGeo(L, Bw, D, o = {}) {
  const NS = 26, NC = 14, pos = [], uv = [], idx = [], keep = [];
  for (let i = 0; i <= NS; i++) {
    const t = i / NS, zz = (t - 0.5) * L, bow = t > 0.5 ? Math.pow((t - 0.5) * 2, o.sharp || 2.2) : Math.pow((0.5 - t) * 2, o.stern || 5);
    const hw = Bw / 2 * Math.max(0.04, 1 - bow), dd = D * (1 - bow * 0.35) + (t > 0.85 ? (t - 0.85) * D * 0.8 : 0);
    for (let j = 0; j <= NC; j++) { const a = (j / NC - 0.5) * PI, sx = Math.sin(a), cx = Math.cos(a); const x = hw * Math.sign(sx) * Math.pow(Math.abs(sx), o.box ? 0.25 : 0.85), y = -dd * Math.pow(cx, o.box ? 0.3 : 0.9) + (o.sheer ? o.sheer * (t - 0.5) * (t - 0.5) * 4 : 0); pos.push(x, y, zz); uv.push(zz * 0.25, j / NC * (Bw + D) * 0.32); }
  }
  const brk = o.cut;
  for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) {
    const t = (i + 0.5) / NS, jj = (j + 0.5) / NC;
    if (brk && t > brk[0] && t < brk[1] && (jj < brk[2] || jj > 1 - brk[2] || ((i * 7 + j * 3) % 5 === 0))) continue;
    const a = i * (NC + 1) + j, b = a + NC + 1; idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function wreck(B, W, i) {
  const T = B.T, gy = T.at(W.x, W.z), kinds = { galleon: [26, 7, 4.6], trawler: [18, 5.4, 3.2], barge: [24, 8, 2.6], yacht: [12, 3.8, 1.9] }, [L, Bw, D] = kinds[W.kind];
  const y = Math.max(gy, -1.3) + D * 0.68, roll = W.kind === 'yacht' ? 1.05 : W.tilt * (i % 2 ? 1 : -1), pitch = (i % 3 - 1) * 0.06;
  const g = new THREE.Group(); g.position.set(W.x, y, W.z); g.rotation.set(pitch, W.yaw, roll, 'YXZ'); B.root.add(g);
  const mat = W.kind === 'galleon' ? remainsMat('oldwood') : W.kind === 'yacht' ? remainsMat('paintold') : remainsMat('rust');
  const add = (geo, m, x, yy, z, rot) => { const ms = new THREE.Mesh(geo, m); ms.position.set(x, yy, z); if (rot) ms.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0); ms.castShadow = true; ms.receiveShadow = true; g.add(ms); return ms; };
  add(hullGeo(L, Bw, D, { cut: W.kind === 'galleon' ? [0.38, 0.58, 0.32] : W.kind === 'trawler' ? [0.2, 0.3, 0.2] : null, box: W.kind === 'barge', sheer: W.kind === 'galleon' ? 1.4 : 0.4, stern: W.kind === 'galleon' ? 6 : 4 }), mat, 0, 0, 0);
  const floorY = -D * 0.5, deck = new THREE.BoxGeometry(Bw * 0.82, 0.12, L * 0.8); const dm = add(deck, W.kind === 'galleon' ? remainsMat('oldwood') : remainsMat('rust'), 0, floorY, 0);
  if (W.kind === 'galleon') {
    // ribs in the broken middle, a stern castle, broken masts
    for (let k = 0; k < 6; k++) { const z = (0.4 + k * 0.03 - 0.5) * L; const rib = new THREE.TorusGeometry(Bw * 0.46, 0.12, 6, 14, PI); add(rib, remainsMat('oldwood'), 0, -D * 0.1, z, [0, 0, PI]); }
    add(rbox(Bw * 0.86, 2.2, 5, 0.1), remainsMat('oldwood'), 0, 0.6, -L * 0.36);
    add(new THREE.CylinderGeometry(0.28, 0.34, 6.5, 10), remainsMat('oldwood'), 0, 2.2, L * 0.12, [0.25, 0, 0.15]);
    add(new THREE.CylinderGeometry(0.22, 0.26, 4.5, 10), remainsMat('oldwood'), 0.4, 1.2, -L * 0.18, [-0.5, 0, -0.3]);
    add(new THREE.CylinderGeometry(0.2, 0.22, 7, 8), remainsMat('oldwood'), Bw * 0.9, -D * 0.4, L * 0.1, [0, 0, PI / 2 - 0.15]);
  } else if (W.kind === 'trawler') {
    add(rbox(3.4, 2.6, 4, 0.08), remainsMat('rust'), 0, 0.9, -L * 0.18); add(new THREE.BoxGeometry(3.42, 0.6, 3.6), new THREE.MeshStandardMaterial({ color: '#1d2226', roughness: 0.3 }), 0, 1.5, -L * 0.18);
    add(new THREE.CylinderGeometry(0.12, 0.14, 6, 8), remainsMat('rust'), 0, 3.4, L * 0.1, [0.12, 0, 0]); add(new THREE.CylinderGeometry(0.06, 0.06, 4, 6), remainsMat('rust'), 0, 3.6, L * 0.1, [0, 0, PI / 2]);
  } else if (W.kind === 'barge') {
    for (const [z, c] of [[-5, '#5d6f7a'], [2, '#8a4b33'], [2, '#6d7a52']]) { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0.3 }); add(new THREE.BoxGeometry(2.4, 2.5, 6), m, (z === 2 && c === '#6d7a52') ? 2.6 : -1.3, floorY + 1.3, z, [0, 0.1, z === 2 ? 0.05 : -0.03]); }
  } else if (W.kind === 'yacht') {
    add(rbox(2.6, 1.1, 4.5, 0.3), remainsMat('paintold'), 0, 0.4, -0.6); add(new THREE.BoxGeometry(2.62, 0.4, 3.6), new THREE.MeshStandardMaterial({ color: '#1d2226', roughness: 0.25 }), 0, 0.65, -0.4);
  }
  // colliders in the wreck's frame: a floor you can stand on inside, and the two sides
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, W.yaw, roll, 'YXZ')), rot = { x: q.x, y: q.y, z: q.z, w: q.w };
  const at = (lx, ly, lz) => new V3(lx, ly, lz).applyQuaternion(q).add(new V3(W.x, y, W.z));
  const f = at(0, floorY - 0.6, 0); B.staticCol(R.ColliderDesc.cuboid(Bw * 0.41, 0.6, L * 0.4), f.x, f.y, f.z, rot);
  for (const s of [-1, 1]) { const p = at(s * Bw * 0.47, -D * 0.25, 0); B.staticCol(R.ColliderDesc.cuboid(0.18, D * 0.42, L * 0.36), p.x, p.y, p.z, rot); }
  const lp = at(0, floorY + 0.15, W.kind === 'galleon' ? -L * 0.25 : 0); if (lp.y > 0.2) B.svLoot.push({ x: lp.x, y: lp.y, z: lp.z }); else { const s = at(0, 0, 0); B.svLoot.push({ x: s.x - W.sea.x * 9, y: T.at(s.x - W.sea.x * 9, s.z - W.sea.z * 9) + 0.05, z: s.z - W.sea.z * 9 }); }
  // debris on the beach: planks, a barrel
  const r = mulberry(i * 7 + 3);
  for (let k = 0; k < 5; k++) { const dx = W.x - W.sea.x * (6 + r() * 10) + (r() - 0.5) * 10, dz = W.z - W.sea.z * (6 + r() * 10) + (r() - 0.5) * 10, hh = T.at(dx, dz); if (hh < 0.1) continue; const pl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 2 + r() * 1.5), W.kind === 'galleon' ? remainsMat('oldwood') : remainsMat('rust')); pl.position.set(dx, hh + 0.03, dz); pl.rotation.set(0, r() * 3, (r() - 0.5) * 0.2); pl.castShadow = true; pl.receiveShadow = true; B.root.add(pl); }
  return g;
}

/* ---------------- old vehicles ---------------- */
function carWreck(B, C, i) {
  const r = mulberry(i * 17 + 5), m = carMesh('#6b4a33'), rust = remainsMat('rust');
  m.traverse(o => { if (o.isMesh) { if (o.material && (o.material.isMeshPhysicalMaterial || o.material.transparent)) { if (o.material.transparent) o.visible = false; else o.material = rust; } else if (o.material && o.material.emissive && o.material.emissiveIntensity > 0.5) o.material = new THREE.MeshStandardMaterial({ color: '#3a3a36', roughness: 0.6 }); } });
  const wh = m.userData.wheels; wh.forEach((w, k) => { if (r() < 0.45) w.piv.visible = false; });
  const y = B.T.at(C.x, C.z) + 0.35, tilt = (r() - 0.5) * 0.25;
  m.position.set(C.x, y, C.z); m.rotation.set(tilt, C.yaw, (r() - 0.5) * 0.2); m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); B.root.add(m);
  const q = new THREE.Quaternion().setFromEuler(m.rotation); B.staticCol(R.ColliderDesc.cuboid(0.95, 0.45, 2.05), C.x, y + 0.05, C.z, { x: q.x, y: q.y, z: q.z, w: q.w });
  // plants growing through
  for (let k = 0; k < 2; k++) { const b = realBush(i * 3 + k, 0.55 + r() * 0.3); b.position.set(C.x + (r() - 0.5) * 2.6, B.T.at(C.x, C.z) - 0.05, C.z + (r() - 0.5) * 3.6); B.root.add(b); }
}

/* ---------------- the island ---------------- */
function buildWilds(B) {
  const T = wildTerrain(), P = T.poi, r = mulberry(606);
  T.forest = forestOf(T);
  B.killY = -40; B.water = 0; B.open = true; B.wild = true; B.T = T; B.stars = []; B.races = []; B.stations = []; B.npcs = []; B.svLoot = []; B.bushes = []; B.svWells = [];
  B.chunkSize = 110; B.cullDist = 330; fellReset();
  B.heightfield(T);
  B.root.add(realTerrain(T, B.gfx.theme, { snowLine: 62, detail: B.gfx.quality === 'low' ? 0 : 1 }));
  const wm = waterMesh(heightTex(T), B.gfx.theme); B.root.add(wm); B.anim.push(t => wm.userData.tick(t)); B.waterMesh = wm;
  const sp = P.spawn; B.checkpoint(sp.x, sp.y, sp.z, 0, { w: 8, d: 8, yaw: sp.yaw, hidden: true });
  // keep clear spots around everything people left behind
  const avoid = [[sp.x, sp.z, 9], [P.radio.x, P.radio.z, 17]];
  for (const R0 of P.ruins) avoid.push([R0.x, R0.z, R0.kind === 'village' || R0.kind === 'fort' ? 24 : R0.kind === 'temple' ? 20 : 15]);
  for (const c of P.cars) avoid.push([c.x, c.z, 4.5]);
  const free = (x, z) => !avoid.some(([ax, az, ar]) => (x - ax) * (x - ax) + (z - az) * (z - az) < ar * ar);
  P.ruins.forEach((R0, i) => ruin(B, R0, i));
  P.wrecks.forEach((W, i) => wreck(B, W, i));
  // radio station: concrete pad and broken fence around the old mast
  { const K = new Kit(B, P.radio.x, P.radio.y - 0.1, P.radio.z, 0.3); K.block(9, 0.35, 9, 0, -0.2, 0, { mat: remainsMat('concrete'), k: 0.2, moss: 0.3 }); K.wall(-6, 3, -6, -5, 1.6, r, { t: 0.3, gaps: 0.3 }); K.wall(-5, -6, 4, -6, 1.3, r, { t: 0.3, seed: 2, gaps: 0.35 });
    for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; if (k === 2 || k === 7) continue; K.mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), remainsMat('rust'), Math.cos(a) * 8, 0.8, Math.sin(a) * 8, [r() * 0.3, 0, r() * 0.3]); }
    B.svRadio = { x: P.radio.x + 1.5, z: P.radio.z + 1.5, f: 1 }; }
  P.cars.forEach((C, i) => { if (C.live) B.car(C.x, C.y + 1.05, C.z, C.yaw, { color: ['#5f6b45', '#7b6a4a', '#4d5f6b'][i % 3], model: i % 2 ? 'pickup' : 'suv' }); else carWreck(B, C, i); });
  P.boats.forEach((S, i) => B.boat(S.x, 0.35, S.z, S.yaw, { color: ['#8a9096', '#9b7b55'][i % 2] }));
  // forests, meadows, rocks
  const forest = T.forest, slope = (x, z) => Math.abs(T.at(x + 3, z) - T.at(x - 3, z)) + Math.abs(T.at(x, z + 3) - T.at(x, z - 3));
  const tree = (x, y, z, s, kind, seed) => { const T0 = B.trees || (B.trees = []); T0.push({ x, y, z, wood: kind === 'dead' ? 3 : 6, kind, s }); const m = realTree(seed, s, kind); tagFell(m, T0.length, x, y - 0.15, z); B.add(m, x, y - 0.15, z); B.staticCol(R.ColliderDesc.cylinder(1.6 * s, (kind === 'pine' ? 0.3 : 0.36) * s), x, y + 1.5 * s, z); };
  const rock = (x, y, z, s, seed, flat) => { const R1 = B.rocks || (B.rocks = []); R1.push({ x, y, z, stone: 5 }); const m = realRock(seed, s, flat); tagFell(m, 4000 + R1.length, x, y - s * 0.2, z); B.add(m, x, y - s * 0.2, z); B.staticCol(R.ColliderDesc.ball(s * (flat ? 0.55 : 0.68)), x, y + s * 0.05, z); };
  const bush = (x, y, z, s, seed, berry) => { const m = realBush(seed, s, false); B.add(m, x, y - 0.05, z); if (berry) B.bushes.push({ x, y, z, berries: 3, regrow: 0, m: m.userData.berries }); };
  let nT = 0, nR = 0, nB = 0;
  const STEP = 8.5;
  for (let gx = T.x0 + 4; gx < T.x0 + T.size - 4; gx += STEP) for (let gz = T.z0 + 4; gz < T.z0 + T.size - 4; gz += STEP) {
    const x = gx + (r() - 0.5) * STEP * 0.9, z = gz + (r() - 0.5) * STEP * 0.9, h = T.at(x, z), roll = r(), roll2 = r(), seed = Math.floor(r() * 1000);
    if (h < 1.4 || !free(x, z)) continue;
    const sl = slope(x, z), fk = forest(x, z);
    if (sl > 3.6) { if (roll < 0.16) { rock(x, h, z, 1 + roll2 * 2.2, seed, false); nR++; } continue; }
    if (h > 68) { if (roll < 0.05) { rock(x, h, z, 0.8 + roll2 * 1.6, seed, roll2 > 0.5); nR++; } continue; }
    if (h < 2.2) { if (roll < 0.012) { tree(x, h, z, 0.7 + roll2 * 0.3, 'dead', seed); nT++; } else if (roll < 0.03) { rock(x, h, z, 0.5 + roll2 * 0.8, seed, true); nR++; } continue; }
    const pT = 0.018 + fk * 0.6;
    if (roll < pT) {
      const pineK = sst(16, 34, h) * 0.85 + 0.12, kind = roll2 < pineK ? 'pine' : (wfbm(x * 0.01, z * 0.01, 2) > 0.55 ? 'birch' : 'oak');
      tree(x, h, z, kind === 'pine' ? 0.85 + r() * 0.4 : 0.8 + r() * 0.45, r() < 0.025 ? 'dead' : kind, seed); nT++;
    } else if (roll < pT + 0.03 + fk * 0.05) { bush(x, h, z, 0.7 + roll2 * 0.6, seed, roll2 < 0.22); nB++; }
    else if (roll < pT + 0.045 + fk * 0.04) { rock(x, h, z, 0.45 + roll2 * 1.1, seed, roll2 > 0.4); nR++; }
  }
  B.wildStats = { trees: nT, rocks: nR, bushes: nB };
  // wooded hills all the way to the horizon
  { const ff = farForest(B.trees, (B.cullDist || 330) - 30); B.root.add(ff); B.farForest = ff; }
  // grass everywhere it can grow (not on sand, rock, snow, under dense forest or in the ruins)
  const q = B.gfx.quality;
  if (q !== 'low') {
    const dens = (x, z) => { const h = T.at(x, z); if (h < 1.8 || h > 60) return 0; const sl = slope(x, z); return sst(2.6, 1.2, sl) * sst(1.8, 3, h) * (1 - forest(x, z) * 0.55) * sst(60, 48, h); };
    const g = grassCarpet(T, dens, { count: q === 'high' ? 52000 : 26000, radius: q === 'high' ? 34 : 26, c1: '#3d5a21', c2: '#859b47' }); B.root.add(g); B.grassCarpet = g;
    B.anim.push(() => { const cams = B.gfx._cams; if (cams && cams[0]) g.userData.follow(cams[0], cams.length > 1); });
  }
  // gulls over the beaches
  for (const W of P.wrecks) for (let k = 0; k < 2; k++) { const gl = gullMesh(), rr = 12 + k * 7, sp2 = 0.22 + r() * 0.15, ph = r() * 6; gl.userData.noBatch = true; B.root.add(gl); B.anim.push(t => { const a = t * sp2 + ph; gl.position.set(W.x + Math.cos(a) * rr, 14 + Math.sin(t * 0.7 + k) * 2, W.z + Math.sin(a) * rr); gl.rotation.set(0, -a, 0.35); const fl = Math.sin(t * 9 + k) * 0.5; gl.userData.wings[0].rotation.z = fl; gl.userData.wings[1].rotation.z = -fl; }); }
  B.surv = new Survival(B, T);
}
