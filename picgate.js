// The levels hang together (13.0): at the end of each one there is a big picture of the next, and you walk (or fly, or fall) into it. While it fills
// the whole screen the next level is built behind it, and then the picture comes to life. Beside the start stands the frame you came out of.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { fuse } from './gadgets.js';
import { movedAt } from './hard.js';
import { roomDoor, gable } from './door.js';
const PI = Math.PI, H = PI / 2, V3 = THREE.Vector3, XS = R.QueryFilterFlags.EXCLUDE_SENSORS, ASPECT = 1.6;

/* ---------------- the pictures (made by .github/store/cards.py) ---------------- */
const IMG = new Map();
// big: the large one, for the picture you walk into. If it is missing the small one from the menu has to do
export function cardImage(id, big) {
  const key = id + (big ? '.big' : ''); let e = IMG.get(key); if (e) return e; e = { img: null, tex: null, done: false, wait: [] }; IMG.set(key, e); const i = new Image(), end = () => { e.done = true; e.wait.splice(0).forEach(f => f(e)); };
  i.onload = () => { e.img = i; e.tex = new THREE.Texture(i); e.tex.colorSpace = THREE.SRGBColorSpace; e.tex.anisotropy = 8; e.tex.needsUpdate = true; end(); };
  i.onerror = () => { if (!big) { IMG.delete(key); end(); return; } const s = cardImage(id), f = () => { e.img = s.img; e.tex = s.tex; if (!s.img) IMG.delete(key); end(); }; if (s.done) f(); else s.wait.push(f); };
  i.src = 'cards/' + key + '.webp'; return e;
}
// the graphics card forgets the pictures of the levels before
export function tidyPictures(keep) { for (const [k, e] of IMG) if (e.tex && !keep.includes(k)) e.tex.dispose(); }
const whenCard = (id, big, f) => { const e = cardImage(id, big); if (e.done) f(e); else e.wait.push(f); };

/* ---------------- frames: no two levels have the same ---------------- */
const F = {   // [beams, inner line, thickness, corners, extras]
  gold: ['plain:#e8b54a:0.32:0.65', 'plain:#fff1c4:0.5', 0.34, 'plain:#ffd98a:0.28:0.7'], wood: ['wood:#c98f5c', 'wood:#f0d2a4', 0.3, 'plain:#59616e:0.4:0.6'], paper: ['paper:#f6f1e6:0.95', 'paper:#ffffff:0.95', 0.22, null, 'tape'], stone: ['stone:#c8bca8', 'stone:#e8dfd0', 0.44, 'stone:#a89c88'], crayon: ['plain:#ff8a5a:0.8', 'plain:#ffe08a:0.8', 0.26, 'plain:#4fa8ff:0.8', 'pins'],
  iron: ['plain:#4b5160:0.4:0.6', 'plain:#8a93a2:0.4:0.6', 0.3, 'plain:#ffcf4a:0.5'], neon: ['plain:#2a2450:0.4', 'plain:#59d0ff:0.3:0:2.6', 0.26, 'plain:#ff6ac8:0.3:0:2.6'], ice: ['plain:#bfe0fb:0.12', 'plain:#ffffff:0.3', 0.36, 'plain:#e8f6ff:0.1'], brass: ['plain:#b8863a:0.35:0.7', 'plain:#f0d49a:0.4:0.4', 0.32, 'plain:#d9a441:0.3:0.75'], marble: ['marble:#fbf7ee:0.4', 'plain:#e8b54a:0.32:0.65', 0.38, 'plain:#e8b54a:0.32:0.65'],
  red: ['plain:#d8443a:0.5', 'plain:#fff4e2:0.6', 0.3, 'plain:#ffcf5a:0.4:0.4'], moon: ['plain:#dfe5ee:0.4:0.2', 'plain:#59b0ff:0.3:0:1.8', 0.3, 'plain:#8a92a0:0.5:0.4'], leaf: ['bark:#b8926c', 'leaves:#8fc06a', 0.34, 'leaves:#7fb35a']
};
const STYLE = { drop: 'wood', frame: 'gold', toys: 'crayon', train: 'iron', meadow: 'leaf', windmill: 'wood', temple: 'stone', castle: 'gold', sideways: 'paper', chroma: 'neon', storm: 'iron', copies: 'marble', laser: 'neon', lighthouse: 'red', park: 'crayon', scissors: 'paper', portals: 'moon', chase: 'leaf', nested: 'gold', rhythm: 'neon', magnet: 'iron', selfie: 'paper', ropes: 'wood', gauntlet: 'red', sky: 'brass', lava: 'stone', moon: 'moon', pirate: 'wood', snow: 'ice', clock: 'brass', gallery: 'gold', house: 'wood', home: 'gold', museum: 'marble' };
function frameMesh(w, h, id, feet) {
  const [m, inner, t, corner, extra] = F[STYLE[id]] || F.gold, a = w / 2, b = h / 2, k = Math.max(1, w / 5.5), T = t * k, D = 0.24 * k;
  return fuse(P => {
    for (const q of [-1, 1]) { P.box(0, q * (b + T / 2), 0, w + 2 * T, T, D, m, { along: false }); P.box(q * (a + T / 2), 0, 0, T, h, D, m); P.box(0, q * (b - 0.03 * k), 0.07 * k, w, 0.09 * k, 0.14 * k, inner); P.box(q * (a - 0.03 * k), 0, 0.07 * k, 0.09 * k, h, 0.14 * k, inner); }
    if (corner) for (const q of [-1, 1]) for (const s of [-1, 1]) { P.box(q * (a + T / 2), s * (b + T / 2), 0.02, T * 1.25, T * 1.25, D * 1.35, corner); P.tilt(q * (a + T / 2), s * (b + T / 2), D * 0.7, 0, 0, PI / 4, () => P.box(0, 0, 0, T * 0.5, T * 0.5, D * 0.3, inner)); }
    if (extra === 'tape') for (const [q, s, r] of [[-1, 1, 0.7], [1, 1, -0.7], [-1, -1, -0.7], [1, -1, 0.7]]) P.tilt(q * (a + T * 0.4), s * (b + T * 0.4), D * 0.6, 0, 0, r, () => P.box(0, 0, 0, 1.1 * k, 0.3 * k, 0.03, 'plain:#ffd98a:0.7'));
    if (extra === 'pins') for (const [q, s, c] of [[-1, 1, '#ff5a5a'], [1, 1, '#4fa8ff'], [-1, -1, '#ffd04a'], [1, -1, '#5fd08a']]) P.tilt(q * (a + T * 0.5), s * (b + T * 0.5), D * 0.9, H, 0, 0, () => P.cyl(0, 0, 0, 0.16 * k, 0.2 * k, 'plain:' + c + ':0.35', { r2: 0.1 * k, seg: 12 }));
    if (feet) for (const q of [-1, 1]) { P.box(q * a * 0.62, -b - T - feet / 2, 0, 0.2, feet + 0.06, 0.26, m); P.box(q * a * 0.62, -b - T - feet + 0.06, 0, 0.3, 0.12, 1.1, m); for (const r of [-1, 1]) P.post(q * a * 0.62, -b - T - feet + 0.1, r * 0.5, q * a * 0.62, -b - T * 0.35, r * D * 0.3, 0.13, m); }
  });
}
// a picture of level `id` standing at (x, y, z): y is its bottom edge, or its middle when it floats. It looks towards `yaw`; pitch 1 = lying on its back, -1 = face down
export function hangPicture(B, id, x, y, z, yaw, w, o = {}) {
  const h = w / ASPECT, floats = o.float || o.pitch, feet = floats ? 0 : 0.3, [, , t] = F[STYLE[id]] || F.gold, T = t * Math.max(1, w / 5.5), cy = floats ? y : y + feet + T + h / 2, g = new THREE.Group(), fr = new THREE.Mesh(frameMesh(w, h, id, feet).geo, fuse(P => P.box(0, 0, 0, 0.01, 0.01, 0.01)).mesh().material); fr.castShadow = fr.receiveShadow = true; g.add(fr);
  const mat = new THREE.MeshBasicMaterial({ color: '#6f8fb8', fog: false, toneMapped: false }), pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); pic.position.z = 0.04; g.add(pic); { const bk = new THREE.Mesh(pic.geometry, mat); bk.position.z = -0.04; bk.rotation.y = PI; g.add(bk); } g.position.set(x, cy, z); g.rotation.set(o.pitch ? -o.pitch * H : 0, yaw, 0, 'YXZ'); g.userData.noBatch = true; B.root.add(g);
  const E = 1 / Math.max(0.4, (B.gfx.renderer.toneMappingExposure || 1) * 1.12); const show = e => { if (!e.tex || (mat.map && !o.big)) return; const had = !!mat.map; mat.map = e.tex; mat.color.setScalar(E); if (!had) mat.needsUpdate = true; }; if (o.big) { const S = IMG.get(id); if (S && S.tex) show(S); } whenCard(id, o.big, show);
  const n = new V3(0, 0, 1).applyQuaternion(g.quaternion), P = { g, pic, id, w, h, c: new V3(x, cy, z), n, up: new V3(0, 1, 0).applyQuaternion(g.quaternion), yaw, pitch: o.pitch || 0 };
  if (floats && !o.still) { const y0 = cy; B.anim.push(t => { g.position.y = y0 + Math.sin(t * 0.8 + x) * 0.12 * Math.min(2, w / 6); }); }
  if (o.solid !== false && !floats) B.staticCol(R.ColliderDesc.cuboid(w / 2 + T, h / 2 + T, 0.1), x - n.x * 0.12, cy, z - n.z * 0.12, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
  return P;
}

/* ---------------- where it hangs in each level ---------------- */
// levels whose end is up in the air, far down or somewhere special; all the others stand on the ground behind the last step
const AT = {
  drop: { x: 2, y: 57, z: 122, w: 36 }, toys: { x: 0, y: 21, z: 88, w: 26 }, home: { x: -9.6, y: 15.4, z: 135.7, w: 17.2, still: true }, windmill: { x: -15, y: 27.6, z: 211, w: 10 }, castle: { x: 0, y: 28, z: 141.5, w: 17 }, sky: { x: 0, y: -139.3, z: 149.9, w: 24, pitch: 1 }, lava: { x: 0, y: 74, z: 108.4, w: 20, pitch: -1 }, moon: { x: -17, y: 16.6, z: 238.6, w: 11 }, snow: { x: 13, y: -29.6, z: 373, w: 11 }, clock: { x: 0, y: -8, z: 216.6, w: 9, pitch: 1 }, storm: { w: 4.4 }
};
const free = (B, x, y, z, yaw, w, h, d) => !B.pw.intersectionWithShape({ x, y, z }, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, new R.Cuboid(w / 2, h / 2, d), XS);
export function pictureOf(B, id, next) {
  if (B.picGate) return B.picGate; if (id === 'train') return B.picGate = trainPicture(B, next);
  const Z = B.zones.find(z => z.kind === 'gate') || B.zones.find(z => z.kind === 'exit'), A = AT[id] || {}, C = B.checkpoints.filter(Boolean).sort((a, b) => a.idx - b.idx), l = C[C.length - 1]; if (!Z && A.x == null) return null; let yaw = PI;
  if (A.x != null) { const [x, y, z, a] = movedAt(B, A.x, A.y, A.z); if (id === 'toys' && next === 'attic') return B.picGate = gable(B, next, x, y, z, PI + a); return B.picGate = hangPicture(B, next, x, y, z, PI + a, A.w, { float: true, pitch: A.pitch, still: A.still, big: true }); }
  if (l) { yaw = Math.atan2(l.x - Z.x, l.z - Z.z); const q = Math.round(yaw / H) * H; if (Math.abs(yaw - q) < 0.6) yaw = q; }
  // from one room of the giant house into the next: a real door
  { const D = roomDoor(B, id, next, Z, yaw); if (D) return B.picGate = D; }
  // on the ground just behind the spot that takes you on, as big as there is room for; if there is no ground it floats
  B.pw.step(); B.qpReady = true; const bx = Math.sin(yaw), bz = Math.cos(yaw), far = 0.9, x = Z.x - bx * far, z = Z.z - bz * far, hit = B.pw.castRay(new R.Ray({ x, y: Z.y + 2.4, z }, { x: 0, y: -1, z: 0 }), 5, true, XS), y0 = hit ? Z.y + 2.4 - hit.timeOfImpact : null; for (const v of B.gateVis || []) if (Math.hypot(v.position.x - Z.x, v.position.z - Z.z) < 3) v.visible = false;
  if (y0 == null) return B.picGate = hangPicture(B, next, x, Z.y + 2, z, yaw, A.w || 6.4, { float: true, big: true }); let w = A.w || 0; if (!w) { w = 4.6; for (const q of [7.4, 6.6, 5.8, 5.2]) if (free(B, x, y0 + 0.9 + q / ASPECT / 2, z, yaw, q + 0.9, q / ASPECT, 0.12)) { w = q; break; } }
  return B.picGate = hangPicture(B, next, x, y0, z, yaw, w, { solid: false, big: true });
}
// the train: the picture stands across the end of the line. It is in sight as soon as somebody pulls the brake, and the engine drives right into it
function trainPicture(B, next) {
  const T = B.trainState; if (!T) return null; const P = hangPicture(B, next, 0, 4.4, T.ze + 110, PI, 17, { float: true, still: true, big: true }), way = []; let v = T.vt, s = 0; for (let t = 0; t < 5.6; t += 1 / 60) { v += ((t > 3.4 ? T.vt * 1.9 : 6) - v) * 0.015; s += v / 60; way.push(s); }
  // seen from beside the engine, and in the end the picture swallows the whole train
  const E = B.eye = { k: 0, p: new V3(7.6, 6.6, T.ze + 7), t: new V3(0, 3.6, T.ze + 30) }; let gone = 0;
  P.g.visible = false; B.anim.push(() => { const b = T.brake || 0; P.g.visible = b > 0; if (!b) return; const q = Math.min(1, b / 1.3); E.k = q * q * (3 - 2 * q); P.g.position.z = T.ze + 25.2 + s - way[Math.min(way.length - 1, Math.floor(b * 60))] - gone; P.g.scale.setScalar(Math.min(1, 0.15 + b * 1.6)); });
  P.sweep = k => { P.g.position.z += gone; gone = 26 * k; P.g.position.z -= gone; if (k > 0.45) for (const c of T.cars) if (c.mid < T.ze) c.g.visible = false; };
  return P;
}
// the frame you came out of, a little to the side of the start and turned towards it. Where there is no room it hangs in the air
export function pictureBack(B, from) {
  const s = B.checkpoints[0]; if (!s || !from) return null; const a = s.yaw || 0, fx = Math.sin(a), fz = Math.cos(a), lx = Math.cos(a), lz = -Math.sin(a), w = 3.2, h = w / ASPECT; B.pw.step(); B.qpReady = true;
  for (const [side, back] of [[-3.4, 1.3], [3.4, 1.3], [-3.2, 0], [3.2, 0], [-3.1, -1.4], [3.1, -1.4], [-2.6, -2.6], [2.6, -2.6]]) {
    const x = s.x + lx * side + fx * back, z = s.z + lz * side + fz * back, yaw = Math.atan2(s.x - fx * 2.4 - x, s.z - fz * 2.4 - z), hit = B.pw.castRay(new R.Ray({ x, y: s.y + 2.6, z }, { x: 0, y: -1, z: 0 }), 4, true, XS), y = hit ? s.y + 2.6 - hit.timeOfImpact : null; if (y == null || Math.abs(y - s.y) > 0.5 || !free(B, x, y + 1.5, z, yaw, w + 0.6, 2.6, 0.55)) continue;
    return B.picBack = hangPicture(B, from, x, y, z, yaw, w, {});
  }
  for (const up of [3.2, 4.4, 5.6]) for (const [side, back] of [[2.7, 0.6], [-2.7, 0.6], [3, 2.4], [-3, 2.4], [0, 3.4]]) { const x = s.x + lx * side + fx * back, z = s.z + lz * side + fz * back, yaw = Math.atan2(s.x - x, s.z - z); if (free(B, x, s.y + up, z, yaw, w + 0.8, h + 0.8, 0.5)) return B.picBack = Object.assign(hangPicture(B, from, x, s.y + up, z, yaw, w, { float: true }), { high: true }); }
  return null;
}
