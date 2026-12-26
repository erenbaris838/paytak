// An attic late in the afternoon, about twenty times too big (13.0). Only the room; what one does there is in levels11.js.
import R from './vendor/rapier.mjs';
import { THREE, mulberry } from './gfx.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex } from './kit.js';
import { plainW } from './arenas.js';
import { Rooms } from './rooms.js';
import { Big, G, HID, BRASS, IRON, STEEL, LEATHER, shade, zoom } from './big.js';
const V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos;
export const HT = { x: 22, z: 50, w: 8.6 }, GR = { x: -13, y: 16.86, z: 61, r: 9.4 };   // the hatch; the record
// half as wide as X1, from Z0 to Z1, the walls KH high at the side, the ridge at RH; no boards between GA and GB
const X1 = 48, Z0 = -80, Z1 = 80, KH = 14, RH = 54, GA = -16, GB = 41, WD = ['#8a6342', '#96694a', '#7d5a3e', '#a0744e', '#8f6848'], OAK = 'veneer:#8a5f3e:0.6', DARK = 'veneer:#5a3a26:0.55';
const roofY = x => KH + (X1 - Math.abs(x)) * (RH - KH) / X1;

// o.more(P, K, Q): what else is to stand there, before everything is melted into a few meshes
export function attic(B, o = {}) {
  const P = plainW(B, 0); P.grain = 6; const K = new Big(B, P, 11), Q = new Rooms(B, zoom(P, 20)); B.killY = -9; shell(B, P, K);
  back(B, P, K, Q); middle(B, P, K, Q); front(B, P, K, Q); lights(B, Q); if (o.more) o.more(P, K, Q); K.finish(); Q.finish(); return { P, K, Q };
}

/* ================================================= the roof ================================================= */
function shell(B, P, K) {
  K.floor(-X1, X1, Z0, GA, 0, WD); { const h = HT.w / 2, a = HT.x - h, b = HT.x + h; K.floor(-X1, a, GB, Z1, 0, WD); K.floor(b, X1, GB, Z1, 0, WD); K.floor(a, b, GB, HT.z - h, 0, WD); K.floor(a, b, HT.z + h, Z1, 0, WD); for (const s of [-1, 1]) { P.box(HT.x + s * (h + 0.1), -3.2, HT.z, 0.4, 6.4, HT.w + 0.4, 'veneer:#5f4129:0.85', { s: 5 }); P.box(HT.x, -3.2, HT.z + s * (h + 0.1), HT.w + 0.4, 6.4, 0.4, 'veneer:#5f4129:0.85', { s: 5 }); } }
  // the floor is open in the middle: only the joists are left, and wool against the cold between them
  for (const z of [-12, -6, 12, 18]) P.box(0, -1.4, z, X1 * 2, 2.8, 1.6, 'veneer:#7a5539:0.8', { s: 4 }); for (const z of [0, 6, 24, 30, 36]) for (const s of [-1, 1]) P.tilt(s * (X1 - 1.6), -1.4, z, 0, s * 0.03, s * 0.05, () => P.box(0, 0, 0, 3.4, 2.8, 1.6, 'veneer:#7a5539:0.8', G(4)));
  for (const z of [GA + 0.6, GB - 0.6]) P.box(0, -5.2, z, X1 * 2, 8.4, 1.0, 'veneer:#5f4129:0.85', { s: 5 }); P.box(0, -10.4, (GA + GB) / 2, X1 * 2, 1, GB - GA + 4, 'plain:#2a1c14:1', { s: 6 }); wool(B);
  // side walls
  for (const s of [-1, 1]) { P.box(s * (X1 + 0.8), KH / 2 - 4, 0, 1.6, KH + 14, Z1 - Z0 + 4, 'stucco:#b79d80:0.95', { s: 7 }); P.box(s * (X1 - 0.7), KH - 0.7, 0, 1.6, 1.8, Z1 - Z0, 'veneer:#6b4a32:0.8', G(4, { along: true })); P.box(s * (X1 - 0.2), 0.9, 0, 0.5, 1.8, Z1 - Z0, 'veneer:#7a5a3e:0.7', G(4, { along: true })); }
  // rafters, and what is nailed to them from outside
  const L = Math.hypot(X1, RH - KH), a = Math.atan2(RH - KH, X1), bay = 16, n = (Z1 - Z0) / bay, wins = [[1, 2], [1, 6]];
  for (let i = 0; i <= n; i++) { const z = Z0 + i * bay; for (const s of [-1, 1]) P.tilt(s * X1 / 2, (RH + KH) / 2 - 1.2, z, 0, 0, -s * a, () => P.box(0, 0, 0, L + 1, 2.6, 1.7, 'veneer:#6f4c33:0.8', { s: 4 })); P.box(0, 40, z, 34, 2.2, 1.5, 'veneer:#6f4c33:0.8', { s: 4 }); }
  P.box(0, RH - 1.6, 0, 1.8, 3.4, Z1 - Z0, 'veneer:#6b4a32:0.8', { s: 4, along: true });
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const N = 9, w = L / N; for (let j = 0; j < N; j++) { if (wins.some(([q, k]) => q === s && k === i) && j >= 3 && j <= 5) continue; const u = (j + 0.5) * w - L / 2, z = Z0 + (i + 0.5) * bay; P.tilt(s * X1 / 2, (RH + KH) / 2 + 0.7, z, 0, 0, -s * a, () => P.box(-s * u, 0, 0, w - 0.05, 0.7, bay, 'veneer:' + ['#9b7552', '#8a6748', '#a57f5a', '#93704f'][(i * 3 + j * 5 + (s > 0 ? 1 : 0)) % 4] + ':0.85', { s: 5, along: true })); } }
  // windows in the roof: a frame, and a pane that has not been cleaned for a while
  for (const [s, i] of wins) { const z = Z0 + (i + 0.5) * bay, w = L / 9 * 3; P.tilt(s * X1 / 2, (RH + KH) / 2 + 0.7, z, 0, 0, -s * a, () => { for (const q of [-1, 1]) { P.box(0, -0.2, q * (bay / 2 - 0.8), w, 1.6, 0.9, 'veneer:#e9dcc2:0.6', G(3)); P.box(q * (w / 2 - 0.4), -0.2, 0, 0.9, 1.6, bay, 'veneer:#e9dcc2:0.6', G(3)); } P.box(0, 0, 0, w, 0.6, 0.5, 'veneer:#e9dcc2:0.6', G(3)); }); }
  gable(P, Z0 - 0.8, null); gable(P, Z1 + 0.8, [0, 32, 13]);
  // cobwebs where nobody gets with a broom
  for (const [z, s] of [[-64, 1], [-48, -1], [-32, 1], [-16, -1], [0, 1], [16, -1], [32, 1], [48, -1], [64, 1]]) { K.web(s * 6, 41.1, z + 0.4, [s, 0, 0], [0, 1, 0], 9); K.web(s * (X1 - 1), KH, z + 0.4, [-s, 0, 0], [0, -1, 0], 7); K.web(s * 17, 38.8, z - 0.4, [0, 0, -1], [-s * 0.4, 1, 0], 6); }
}
// a wall under the roof at z, with a round hole [x, y, r]
function gable(P, z, o) {
  const out = [[-X1 - 1.6, -4], [X1 + 1.6, -4], [X1 + 1.6, KH], [0, RH + 2], [-X1 - 1.6, KH]], M = 'brick:#a5806a:0.95', t = 0.8;
  const slab = q => { const n = q.length, F = [Array.from({ length: n }, (_, i) => i + n), Array.from({ length: n }, (_, i) => n - 1 - i)]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([i, j, n + j, n + i]); } P.hull([...q.map(p => [p[0], p[1], z - t]), ...q.map(p => [p[0], p[1], z + t])], F, M, { s: 11 }); };
  if (!o) { slab(out); return; } const N = 40, [cx, cy, r] = o;
  // from the middle of the hole outwards: where a ray meets the outline
  const hit = an => { const dx = C(an), dy = S(an); let best = 1e9; for (let i = 0; i < out.length; i++) { const [ax, ay] = out[i], [bx, by] = out[(i + 1) % out.length], ex = bx - ax, ey = by - ay, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-6) continue; const u = ((ax - cx) * ey - (ay - cy) * ex) / d, v = ((ax - cx) * dy - (ay - cy) * dx) / d; if (u > 0 && v >= -1e-6 && v <= 1 + 1e-6) best = Math.min(best, u); } return [cx + dx * best, cy + dy * best]; };
  const A = new Set(); for (let i = 0; i < N; i++) A.add(i / N * PI * 2); for (const [x, y] of out) A.add((Math.atan2(y - cy, x - cx) + PI * 2) % (PI * 2)); const L = [...A].sort((a, b) => a - b); L.forEach((a, i) => { const b = i + 1 < L.length ? L[i + 1] : L[0] + PI * 2; if (b - a < 1e-4) return; slab([[cx + C(a) * r, cy + S(a) * r], hit(a), hit(b), [cx + C(b) * r, cy + S(b) * r]]); });
  for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * PI * 2; P.tilt(cx + C(a) * (r + 0.2), cy + S(a) * (r + 0.2), z - 0.6, 0, 0, a, () => P.box(0, 0, 0, 1.6, (r + 1) * PI * 2 / N + 0.1, 2.6, 'veneer:#efe4cf:0.6', G(3))); } P.box(cx, cy, z, 0.9, r * 2, 0.9, 'veneer:#efe4cf:0.6', G(3)); P.box(cx, cy, z, r * 2, 0.9, 0.9, 'veneer:#efe4cf:0.6', G(3));
}
// what keeps the house warm: pink wool, soft and bottomless
function wool(B) {
  const r = mulberry(9); let g = new THREE.IcosahedronGeometry(1, 2); g = mergeVertices(g, 1e-3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.11 * S(x * 9 + z * 4) * S(y * 8) + 0.08 * S(z * 15 + y * 5) + 0.05 * S(x * 19); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals();
  // threads of glass, this way and that
  const tex = canvasTex(256, 256, (c, w) => { c.fillStyle = '#e9b4b0'; c.fillRect(0, 0, w, w); for (let i = 0; i < 1500; i++) { const x = r() * w, y = r() * w, a = r() * 6.3, l = 10 + r() * 34, b = (r() - 0.5) * 26; c.strokeStyle = r() < 0.5 ? 'rgba(255,238,234,.40)' : 'rgba(150,70,76,.26)'; c.lineWidth = 0.7 + r() * 1.5; for (const [u, v] of [[0, 0], [w, 0], [0, w], [-w, 0], [0, -w]]) { c.beginPath(); c.moveTo(x + u, y + v); c.quadraticCurveTo(x + u + C(a) * l * 0.5 - S(a) * b, y + v + S(a) * l * 0.5 + C(a) * b, x + u + C(a) * l, y + v + S(a) * l); c.stroke(); } } }); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 2);
  const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 2.2, roughness: 1 }), cells = new Map(); for (let z = GA + 2; z < GB; z += 3.0) for (let x = -X1 + 1; x < X1; x += 3.3) { const k = Math.floor((x + X1) / 24.1) + 4 * (z > 12 ? 1 : 0); (cells.get(k) || cells.set(k, []).get(k)).push([x + (r() - 0.5) * 2, -6.4 + r() * 1.3, z + (r() - 0.5) * 1.8, 2.5 + r() * 1.1]); }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), E = new THREE.Euler(); for (const L of cells.values()) { const m = new THREE.InstancedMesh(g, mat, L.length); L.forEach((e, i) => { q.setFromEuler(E.set(r() * 6, r() * 6, r() * 6)); m.setMatrixAt(i, M.compose(new V3(e[0], e[1], e[2]), q, new V3(e[3], e[3] * 0.72, e[3]))); m.setColorAt(i, c.set(['#ffffff', '#fbeceb', '#fff2ea', '#f3dcdc'][Math.floor(r() * 4)])); }); m.receiveShadow = true; m.userData.noBatch = true; m.computeBoundingSphere(); B.root.add(m); }
}

/* ================================================= where it starts ================================================= */
function back(B, P, K, Q) {
  machine(B, P, K, -20, 0, -64, 0.42);
  // what lies around it
  K.paper('blue', -4.5, 0.05, -60, -H, 0, 0.5, 13, 13, { n: 12, bend: (u, v) => 0.05 + 0.5 * Math.max(0, u - 0.8) ** 1.5 * 6 + 0.35 * Math.max(0, 0.2 - v) * 3 });
  K.pencil([-2.5, 0.25, -56.5], [-9.4, 0.25, -53.2], '#2f6fa8'); K.screw(-12.6, 0.42, -48.6, 2.6, H, 0.7, 0); K.screw(-11.4, 0.4, -53.4, 1.9, H, 2.3, 0, 0.17); K.screw(12.8, 0.34, -46.0, 1.5, H, 4, 0, 0.15); for (const [x, z, r] of [[-14.4, -51.4, 0.9], [11.6, -48.4, 0.6], [-10.5, -50.5, 0.7]]) { K.put(new THREE.TorusGeometry(r, r * 0.34, 8, 6), STEEL, x, r * 0.3, z, H, 0, r); }
  mug(P, K, 17.6, 0, -65, 1.0, '#c8472d'); K.stack(19.5, 0, -73, 0.1, [[9, 12.5, 2.0, '#24505f', null], [8.4, 12, 1.5, '#8a2f2a', null, 0.2], [8, 11.4, 2.3, '#4f6a3a', null, -0.12], [7.2, 10, 1.1, '#5a3f7a', 'b3', 0.3]]);
  // boxes, some of them on top of each other
  for (const [x, y, z, a, w, h, d, o] of [[-37, 0, -33, 0.06, 15, 12, 13, { pr: 'kis', left: 'up' }], [-36.5, 12, -33, -0.1, 12, 8, 10, { pr: 'foto' }], [-19.5, 0, -36.5, -0.18, 9, 7.5, 8, { pr: 'oyun', open: 1, flaps: 1.4 }], [-39, 0, -50, 0.12, 14, 10, 14, { pr: 'kir', side: 'up' }], [-40, 10, -50.5, 0.3, 9, 7, 9, { pr: 'yil', open: 1 }], [-41, 0, -68, 0, 12, 15, 14, {}], [42, 0, -68, -0.1, 10, 13, 12, { pr: 'yil', left: 'kir' }]]) K.carton(x, y, z, a, w, h, d, o);
  // out of the box with the toys
  for (const [x, z, s, a, L] of [[-18.6, -29.6, 2.2, 0.4, ['lm', 'lp', 'la', 'lt']], [-15.7, -30.8, 2.2, 1.1, ['lb', 'lh', 'ly']], [-21.4, -30.2, 2.2, 0.1, ['lc', 'lg', 'lz']], [-26.6, -29.4, 2.2, 0.8, ['lk', 'le', 'lf']]]) K.block(x, 0, z, s, a, L); K.block(-17.4, 2.2, -30.0, 2.2, 0.8, ['lz', 'lg', 'ld', 'la']); K.marble(-13.0, 0, -29.6, 0.9, '#3f8fd0'); K.marble(-24.2, 0, -31.0, 0.75, '#d0583f'); K.marble(-13.8, 0, -36.4, 0.8, '#5fae5a'); K.die(7.6, 0.62, -22.2, 1.24, 0, 0.5, 0); K.die(9.7, 0.62, -21.0, 1.24, H, 0.2, 0);
  tower(K);
  // the suitcase that one climbs first, and the trunk behind it
  K.suitcase(27, 0, -47, 0.0, 25, 8, 17, '#7a4a30', { st: [['st0', -7, 3, 0.2, 4.2], ['st1', 2, -4, -0.3, 4.4], ['st2', 8.4, 3.6, 0.1, 3.8], ['post', -3, -5, 0.4, 6]] }); trunk(B, P, K);
  { const x = 33.4, z = -49.8, y = 8; P.cyl(x, y + 1.9, z, 3.3, 3.8, 'paper:#e8d3b0:0.85', { seg: 36 }); for (let i = 0; i < 18; i++) P.at(x, y + 1.8, z, i / 18 * PI * 2, () => P.box(0, 0, 3.27, 0.55, 3.4, 0.09, 'plain:#b8485a:0.8', G(1))); P.cyl(x, y + 3.95, z, 3.5, 0.9, 'paper:#b8485a:0.8', { seg: 36 }); P.box(x, y + 4.44, z, 7.0, 0.06, 0.9, 'plain:#f0dcb0:0.6', G(1)); P.box(x, y + 4.44, z, 0.9, 0.06, 7.0, 'plain:#f0dcb0:0.6', G(1)); for (const s of [-1, 1]) K.put(new THREE.TorusGeometry(0.75, 0.2, 8, 22).scale(1.2, 0.7, 1), 'plain:#f0dcb0:0.6', x + s * 0.85, y + 4.75, z, 0.2, s * 0.4, s * 0.3); }
  // old furniture under sheets, a shelf nobody dusts, pictures against the wall
  K.sheet(-14, 0, -76, 0, 22, 17, 9, '#ddd3c1', 3); Q.shelf(1.75, 0, -3.93, 0, 1.15, 1.5, 'veneer:#7f5b3e:0.6'); Q.art(-2.36, 0.42, -0.95, H * 0.98, 0.9, 0.65, 3); K.sheet(44.7, 0, -30, 0, 6.2, 21, 15, '#e2d8c6', 8, (x, z) => 2.4 * Math.exp(-(x * x + z * z) / 12)); rolls(P, K);
}
// carpets that are rolled up and lean in a corner
function rolls(P, K) { for (const [x, z, c, r, h] of [[45.2, -56.5, '#8a3b34', 2.1, 30], [44.8, -52.0, '#2f5f6a', 1.8, 26]]) { K.rod([x, 0, z], [x - 5.5, h, z + 0.6], r, 'carpet:' + c + ':1', { seg: 22, s: 3 }); K.rod([x - 5.5 * 0.3, h * 0.3, z + 0.18], [x - 5.5 * 0.31, h * 0.31, z + 0.18], r * 1.05, 'plain:#d9c49a:0.8', G(1, { seg: 22 })); } }
function mug(P, K, x, y, z, s, c) { const L = [[0, 0.06], [1.7, 0], [1.86, 0.14], [1.9, 0.5], [1.9, 4.0], [1.80, 4.12], [1.70, 4.0], [1.68, 0.6], [0, 0.45]].map(p => new THREE.Vector2(p[0] * s, p[1] * s)); K.put(new THREE.LatheGeometry(L, 40), 'plain:' + c + ':0.18', x, y, z); K.put(new THREE.TorusGeometry(1.15 * s, 0.26 * s, 10, 26, PI), 'plain:' + c + ':0.18', x + 1.75 * s, y + 2.1 * s, z, 0, 0, -H); P.cyl(x, y + 2.0 * s, z, 1.9 * s, 4.1 * s, 'plain', Object.assign({ seg: 20 }, HID)); K.put(new THREE.CircleGeometry(1.7 * s, 32), 'plain:#3a2112:0.12', x, y + 3.2 * s, z, -H); }
// Grandpa's life's work: a cupboard, a boiler, glowing tubes, and a lens on an arm
function machine(B, P, K, x, y, z, a) {
  P.at(x, y, z, a, () => {
    P.box(0, 6.6, 0, 25, 11.6, 13, 'veneer:#6d3b28:0.45', { s: 5 }); P.box(0, 0.7, 0, 26.4, 1.4, 14.2, DARK, { s: 5 }); P.box(0, 12.7, 0, 26.6, 0.8, 14.4, DARK, { s: 5 }); for (const s of [-1, 1]) for (const t of [-1, 1]) P.box(s * 12.2, 6.6, t * 6.2, 1.3, 11.2, 1.3, BRASS, G(2)); for (let i = 0; i < 3; i++) { P.box(-6.4, 3.4 + i * 3.4, 6.58, 9.4, 3.0, 0.3, 'veneer:#7d4731:0.45', G(4)); P.cyl(-6.4, 3.4 + i * 3.4, 6.95, 0.42, 0.5, BRASS, G(1, { seg: 16 })); }
    // the front: dials, a switch, a slot
    P.box(5.6, 7.2, 6.6, 11.2, 8.2, 0.34, 'plain:#c9a25a:0.32:0.7', G(3)); for (const [u, v, r] of [[2.4, 9.0, 1.7], [6.6, 9.0, 1.7]]) { K.put(new THREE.TorusGeometry(r, 0.24, 10, 36), BRASS, u, v, 6.85); K.paper('gauge', u, v, 6.82, 0, 0, 0, r * 1.86, r * 1.86); } for (let i = 0; i < 4; i++) K.put(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshStandardMaterial({ color: ['#ff5f4a', '#ffd24a', '#6fe08a', '#7ab8ff'][i], emissive: ['#ff3a2a', '#ffb01a', '#2fd06a', '#3a8aff'][i], emissiveIntensity: 1.4, roughness: 0.3 }), 1.4 + i * 1.35, 5.4, 6.9); P.box(9.6, 6.0, 6.85, 1.6, 4.6, 0.2, 'plain:#4a2f1c:0.7', G(1));
    // the boiler lies on top, rivets and all
    P.tilt(-5.5, 17.6, -0.5, 0, 0, H, () => { P.cyl(0, 0, 0, 4.1, 11.5, 'plain:#b0703c:0.28:0.85', { seg: 36 }); for (const s of [-1, 1]) K.put(new THREE.SphereGeometry(4.1, 32, 14, 0, PI * 2, 0, H), 'plain:#b0703c:0.28:0.85', 0, s * 5.75, 0, s > 0 ? 0 : PI, 0, 0, 1, 0.42, 1); for (const v of [-4.2, 0, 4.2]) { K.put(new THREE.TorusGeometry(4.14, 0.24, 8, 48), BRASS, 0, v, 0, H); } }); for (const u of [-9.5, -1.5]) P.box(u, 13.9, -0.5, 1.4, 2.2, 7.0, IRON, G(2));
    for (const [u, v] of [[-8.5, -0.5], [-2.8, 0.5]]) { P.cyl(u, 23.6, v, 0.75, 4.4, BRASS, G(1, { seg: 18 })); K.put(new THREE.SphereGeometry(1.1, 20, 14), BRASS, u, 26, v); } K.cable([[-8.5, 26, -0.5], [-6.5, 31, -1], [-0.5, 32.5, -2], [4.6, 29.4, -2.6], [6.2, 24.6, -2.4]], 0.42, 'plain:#b0703c:0.3:0.85');
    // two tubes with something in them that glows
    for (const [u, c, e] of [[6.2, '#9a6bff', '#7a3cff'], [9.6, '#6fe6c0', '#1fd69a']]) { K.glass.push(new THREE.CylinderGeometry(1.36, 1.36, 9.2, 28, 1, true).applyMatrix4(K.m(u, 18.6, -2.4)).toNonIndexed()); const q = K.put(new THREE.CylinderGeometry(1.14, 1.14, 7.6, 24), new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: 1.1, roughness: 0.2 }), u, 17.6, -2.4); q.userData.noBatch = true; B.anim.push(t => { q.material.emissiveIntensity = 0.95 + S(t * 2.3 + u) * 0.3; }); for (const v of [13.7, 23.6]) { P.cyl(u, v, -2.4, 1.7, 0.8, BRASS, G(1, { seg: 26 })); } P.cyl(u, 18.6, -2.4, 1.4, 10, 'plain', HID); }
    // the arm with the lens, and the lever nobody may touch
    K.cable([[11.4, 13, 1.5], [13.4, 22, 2.0], [12.4, 30.5, 5.0], [8.4, 33.6, 10.4], [5.4, 32.0, 14.0]], 0.62, BRASS); K.put(new THREE.TorusGeometry(5.0, 0.6, 14, 56), BRASS, 3.4, 29.0, 17.6, 0.98, 0, 0); for (let i = 0; i < 8; i++) { const q = i / 8 * PI * 2; K.put(new THREE.SphereGeometry(0.42, 12, 8), 'plain:#8a6a2f:0.35:0.8', 3.4 + C(q) * 5.0, 29.0 + S(q) * 5.0 * C(0.98), 17.6 + S(q) * 5.0 * S(0.98)); }
    B.taleLens = K.m(3.4, 29.0, 17.6, 0.98, 0, 0); P.box(9.6, 8.6, 7.4, 0.5, 5.4, 0.5, STEEL, G(1)); K.put(new THREE.SphereGeometry(0.95, 22, 16), 'plain:#d8281f:0.18', 9.6, 11.6, 7.4);
  });
}
// the trunk with his things: its lid stands open, and the front comes down when somebody pulls the catch
export const TK = { x: 27, z: -27, w: 27, d: 15, h: 15, f: 4.6 };
function trunk(B, P, K) {
  const { x, z, w, d, h, f } = TK, M = 'veneer:#6b4429:0.55', t = 0.9, q = { s: 5 }; P.at(x, 0, z, 0, () => {
    P.box(0, 0.5, 0, w, 1.0, d, M, q); P.box(0, h / 2, -d / 2 + t / 2, w, h, t, M, q); for (const s of [-1, 1]) P.box(s * (w / 2 - t / 2), h / 2, 0, t, h, d, M, q); for (const s of [-1, 1]) P.box(s * (w / 4 + 2.2), h / 2, d / 2 - t / 2, w / 2 - 4.4, h, t, M, q); P.box(0, h - 1.6, d / 2 - t / 2, 8.9, 3.2, t, M, q); P.box(0, (f - 0.4) / 2, d / 2 - t / 2, 8.9, f - 0.4, t, M, q);
    for (const s of [-1, 1]) for (const u of [-1, 1]) P.box(s * (w / 2 - 0.4), h / 2, u * (d / 2 - 0.4), 1.5, h + 0.1, 1.5, IRON, G(2)); for (const v of [1.0, h - 0.5]) { for (const u of [-1, 1]) if (!(u > 0 && v < 2)) P.box(0, v, u * (d / 2 + 0.08), w + 0.3, 1.1, 0.24, IRON, G(2)); for (const s of [-1, 1]) P.box(s * (w / 2 + 0.08), v, 0, 0.24, 1.1, d + 0.3, IRON, G(2)); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) K.put(new THREE.SphereGeometry(0.26, 12, 8), IRON, s * (w / 2 - 0.4), 1.8 + i * 2.3, d / 2 + 0.38);
    // the lid leans back
    P.tilt(0, h, -d / 2, -1.92, 0, 0, () => { P.box(0, 0.5, d / 2, w, 1.0, d, M, q); for (const s of [-1, 1]) P.box(s * (w / 2 - 0.5), -1.2, d / 2, 1.0, 3.0, d, M, q); P.box(0, -1.2, d - 0.5, w, 3.0, 1.0, M, q); P.box(0, -0.08, d / 2, w - 2, 0.16, d - 1.6, 'paper:#b9a37a:0.9', G(4)); K.paper('map', -5.4, -0.18, d / 2 - 0.5, H, 0, 0, 12, 6); K.paper('sep1', 6.6, -0.18, d / 2 + 1.4, H, 0, 0.12, 6, 4); });
    // the lining: striped cloth, and what he pinned to it over the years
    { const y0 = f - 0.6, y1 = h - 0.7, hy = (y0 + y1) / 2, hh = y1 - y0, L1 = 'canvas:#d8c39a:0.95', L2 = 'canvas:#8f3f3a:0.95', zb = -d / 2 + t + 0.06, xs = w / 2 - t - 0.06, zf = d / 2 - t - 0.06; P.box(0, hy, zb, w - 2 * t, hh, 0.12, L1, G(3)); for (let i = 0; i < 10; i++) P.box(-w / 2 + t + 1.5 + i * 2.49, hy, zb + 0.07, 1.1, hh, 0.04, L2, G(3)); for (const s of [-1, 1]) { P.box(s * xs, hy, 0, 0.12, hh, d - 2 * t, L1, G(3)); for (let i = 0; i < 5; i++) P.box(s * (xs - 0.07), hy, -d / 2 + t + 1.5 + i * 2.6, 0.04, hh, 1.1, L2, G(3)); P.box(s * (w / 4 + 2.0), hy, zf, w / 2 - 5.0, hh, 0.12, L1, G(3)); for (let i = 0; i < 3; i++) P.box(s * (6.1 + i * 2.6), hy, zf - 0.07, 1.1, hh, 0.04, L2, G(3)); }
      for (const [k, x, y, r, a, b] of [['sep0', -7.6, 10.2, 0.08, 4.2, 2.9], ['sep2', 1.2, 10.8, -0.10, 4.6, 3.1], ['post', 7.2, 9.4, 0.14, 4.4, 2.9], ['st3', -1.9, 7.6, 0.3, 1.9, 1.9]]) K.paper(k, x, y, zb + 0.12, 0, 0, r, a, b); K.paper('sep1', xs - 0.13, 10.2, -1.4, 0, -H, -0.07, 4.6, 3.1); K.paper('st0', -xs + 0.13, 9.8, 2.6, 0, H, 0.1, 2.8, 2.8); }
    // clothes, albums, an old hat: what one falls on
    P.box(0, f - 1.8, 0, w - 2, 3.4, d - 2, 'canvas:#7a4a5a:0.95', { s: 3 }); const r = mulberry(5); for (let i = 0; i < 11; i++) { const c = ['#a8443a', '#3f6a78', '#d9b26a', '#5f7a4a', '#e6dccb', '#4a4a6a'][i % 6]; P.tilt((r() - 0.5) * (w - 9), f - 0.2 + r() * 0.35, (r() - 0.5) * (d - 7.5), (r() - 0.5) * 0.10, r() * 3, (r() - 0.5) * 0.10, () => P.box(0, 0, 0, 5 + r() * 3.6, 0.42 + r() * 0.36, 4 + r() * 2.4, 'canvas:' + c + ':0.95', { s: 2.2 })); }
    K.book(-8.6, f + 0.5, -3.6, 0.5, 6.4, 8.4, 1.3, '#4a2f1e', null); K.paper('sep0', 8.8, f + 0.95, 3.4, -H, 0, 0.3, 5.4, 3.6); K.paper('sep2', 5.4, f + 0.9, 4.4, -H, 0, -0.4, 5.0, 3.3); K.button(-3.6, f + 1.0, 4.2, 1.2, '#3f6fa8', 0.1, 0.05); K.button(9.8, f + 1.1, -3.4, 1.0, '#c8472d', -0.08, 0.1); K.coin(-10.4, f + 0.95, 3.2, 0.95, 0.1, 0.12);
  });
}

/* ================================================= over the wool ================================================= */
function middle(B, P, K, Q) {
  radio(P, K, 27, 0, 17.5); void Q;
  // things that fell in long ago
  K.spool(-12, -4.8, 4, 3.4, '#c8472d', 1, 0.7); K.block(-24, -5.2, 22, 4, 0.6, ['ly', 'lt', 'lm']); K.playing('ck', 38, -4.6, 4, -1.2, 0.5, 0.1, 1.1); K.bauble(-34, -3.8, -6, 2.6, '#b8281f'); K.bauble(4, -4.2, 27, 2.2, '#c99a2f'); K.pencil([-6, -4.6, 16], [-13, -3.0, 21], '#3f8f4f', 0.3); K.playing('c7', -30, -4.4, 30, -1.35, 0.2, 0.9, 1.1); K.tin(-40, -6, 12, 4.2, 9, 'tea');
  // a clothes line somebody never took down, a lamp, the chimney
  chimney(P, -30, 8); K.cable([[-40, 26, 40], [-10, 22.6, 30], [16, 25, 38], [40, 21, 44]], 0.13, 'plain:#d9cfb8:0.9'); for (let i = 0; i < 7; i++) { const u = -30 + i * 9.6, y = 24.2 - S(i * 0.9) * 0.8, z = 35 + (i % 3) * 2; P.box(u, y - 0.6, z, 0.5, 2.6, 0.7, 'veneer:#e3c591:0.6', G(1)); }
}
function chimney(P, x, z) { P.box(x, 20, z, 13, 62, 13, 'brick:#9a6a55:0.95', { s: 5.2 }); P.box(x, 38, z, 14.4, 1.6, 14.4, 'brick:#8f6250:0.95', { s: 5.2 }); P.box(x, 1.5, z, 14.2, 5, 14.2, 'brick:#8f6250:0.95', { s: 5.2 }); }
// a wireless on its back, right across two joists
function radio(P, K, x, y, z) { P.at(x, y - 2.2, z, 0, () => { P.box(0, 4.7, 0, 17, 5.0, 10.4, 'veneer:#8a4f2c:0.35', { s: 5 }); P.box(0, 7.26, -0.2, 16, 0.16, 9.4, 'canvas:#c9b184:0.95', G(1.4)); for (let i = 0; i < 9; i++) P.box(-7 + i * 1.1, 7.42, -0.2, 0.26, 0.24, 8.4, 'veneer:#6b3a1e:0.4', G(3)); P.box(5.2, 7.45, -2.2, 5.4, 0.3, 4.0, 'plain:#f2e4ba:0.3:0:0.5', G(1)); for (let i = 0; i < 11; i++) P.box(2.9 + i * 0.46, 7.62, -2.2, 0.06, 0.04, i % 5 ? 1.2 : 2.6, 'plain:#3a2614:1', G(1)); P.box(4.4, 7.64, -2.2, 0.12, 0.06, 3.6, 'plain:#d8281f:0.5', G(1)); for (const u of [3.8, 6.8]) P.cyl(u, 7.9, 2.4, 1.1, 1.0, 'plain:#efe2c4:0.3', { seg: 28, r2: 1.0 }); for (const s of [-1, 1]) for (const t of [-1, 1]) P.box(s * 8.1, 4.7, t * 4.8, 1.2, 5.1, 1.2, 'veneer:#6b3a1e:0.4', G(3)); }); void K; }
// books that somebody meant to take downstairs one day
function tower(K) { K.stack(7.4, 0, -31.4, 0.05, [[10.4, 12.6, 3.4, '#6b2f2a', null], [9.8, 12, 2.7, '#24505f', null, 0.10], [10.2, 12.2, 3.6, '#4f4a3a', null, -0.07], [9.4, 11.4, 2.3, '#8a6a2f', null, 0.16], [9.6, 11.8, 3.0, '#3f5a4a', 'b1', -0.04]]); }

/* ================================================= by the window ================================================= */
function front(B, P, K, Q) {
  // the table with the gramophone
  const TX = -13, TZ = 61, T = 14; P.at(TX, 0, TZ, 0, () => { P.box(0, T - 0.6, 0, 38, 1.2, 28, OAK, { s: 6 }); P.box(0, T - 2.4, 0, 34, 2.4, 24, DARK, { s: 6 }); for (const s of [-1, 1]) for (const t of [-1, 1]) { P.cyl(s * 16, (T - 1.2) / 2, t * 11, 1.3, T - 1.2, DARK, { seg: 20, r2: 1.6 }); K.put(new THREE.SphereGeometry(1.75, 22, 16), DARK, s * 16, 3.2, t * 11); K.put(new THREE.TorusGeometry(1.5, 0.3, 8, 28), DARK, s * 16, 8.6, t * 11, H); } });
  for (const [x, y, z, a, w, h, d, o] of [[40, 0, 70, 0.08, 13, 11, 13, { pr: 'oyun' }], [42.6, 0, 50.5, -0.12, 9, 8, 9, { pr: 'kir', left: 'foto' }]]) K.carton(x, y, z, a, w, h, d, o); Q.shelf(1.72, 0, 3.92, PI, 1.0, 1.35, 'veneer:#7f5b3e:0.6'); K.sheet(-39, 0, 69, 0, 15, 22, 16, '#ddd3c1', 13, (x, z) => 4 * Math.exp(-((x - 2) ** 2 + z * z) / 12)); Q.art(0.55, 0.36, 3.94, PI, 0.7, 0.55, 6);
  gramo(P, K); K.book(36.2, 11, 64.75, 0.04, 3.0, 2.0, 0.85, '#2f6fa8', null); K.matchbox(36.4, 0, 44.6, 0.3, 1.0, 1.8); K.match(31.4, 0, 47.4, 1.1); K.match(30.4, 0, 53.4, 2.2, 2.6, 1); K.spool(28.6, 0, 60.6, 2.6, '#2f6fa8'); K.spool(24.6, 0, 60.2, 2.4, '#d9a441', 1, 0.5); K.button(18.6, 0.22, 60.4, 1.4, '#8a4a9a'); K.button(3.4, 0.2, 53.4, 1.1, '#3f8f4f'); K.coin(33.4, 0.08, 52.8, 1.0); K.playing('ca', 17.4, 0.05, 76, -H, 0, 0.6); K.jar(44.4, 11, 74, 2.0, 5.2, { lid: false });
}
// a gramophone, all but its record
function gramo(P, K) {
  P.at(GR.x, 14, GR.z, 0, () => {
    P.box(0, 1.15, 0, 22, 2.3, 22, 'veneer:#7a4527:0.35', { s: 6 }); P.box(0, 0.25, 0, 23.2, 0.5, 23.2, 'veneer:#5a3018:0.35', { s: 5 }); P.box(0, 2.34, 0, 22.4, 0.2, 22.4, 'veneer:#8f5530:0.3', { s: 6 }); for (const s of [-1, 1]) for (const t of [-1, 1]) K.put(new THREE.SphereGeometry(0.8, 18, 12), BRASS, s * 10.6, 2.3, t * 10.6, 0, 0, 0, 1, 0.5, 1); P.cyl(0, 2.45, 0, 9.0, 0.1, 'canvas:#3f6a4a:1', G(1, { seg: 48 })); P.box(-11.6, 1.2, -2, 0.7, 0.7, 2.4, BRASS, G(1)); K.rod([-12.2, 1.2, -2], [-14.4, 1.2, -2], 0.18, STEEL, G(1)); K.rod([-14.3, 1.2, -2], [-14.3, -1.9, -2], 0.18, STEEL, G(1)); K.rod([-14.3, -1.9, -2], [-15.9, -1.9, -2], 0.3, 'veneer:#3a2114:0.4', G(1));
    // the horn, larger than a house
    const c = new THREE.CatmullRomCurve3([[-9.8, 2.2, 10.2], [-10.4, 6.5, 11.4], [-10.2, 12, 11.8], [-8.2, 16.4, 9.6], [-4.4, 18.6, 6.0], [-0.2, 19.6, 2.0]].map(p => new V3(...p))), N = 46, M0 = 30, A = [], U = [], I = [], F = c.computeFrenetFrames(N, false); for (let i = 0; i <= N; i++) { const u = i / N, p = c.getPointAt(u), r = 0.55 + 1.1 * u + 5.9 * Math.pow(Math.max(0, (u - 0.45) / 0.55), 2.5); for (let j = 0; j <= M0; j++) { const a = j / M0 * PI * 2, w = u > 0.72 ? 1 + 0.045 * Math.cos(a * 10) * (u - 0.72) / 0.28 : 1, n = F.normals[i], b = F.binormals[i]; A.push(p.x + (n.x * C(a) + b.x * S(a)) * r * w, p.y + (n.y * C(a) + b.y * S(a)) * r * w, p.z + (n.z * C(a) + b.z * S(a)) * r * w); U.push(j / M0, u); } } for (let i = 0; i < N; i++) for (let j = 0; j < M0; j++) { const s = i * (M0 + 1) + j, t = s + M0 + 1; I.push(s, s + 1, t, s + 1, t + 1, t); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); K.put(g, new THREE.MeshStandardMaterial({ color: '#d9a548', roughness: 0.24, metalness: 0.85, side: THREE.DoubleSide, envMapIntensity: 1.25 }), 0, 0, 0); P.cyl(-9.8, 3.0, 10.2, 1.3, 1.4, BRASS, { seg: 24 }); P.cyl(-10.3, 7.5, 11.5, 1.1, 9, 'plain', HID);
  });
}
// sunlight that one can see: long soft stripes from each window, always turned towards whoever looks, and the dust that dances in them
const SUN = new V3(0.22, 0.46, 0.86).normalize();
export function beams(B, L, dir = SUN, col = '#ffdca8', dust = 170) {
  const n = L.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; const a = [], b = []; for (const [x, y, z, w, l, k] of L) { a.push(x, y, z, w); b.push(l, k, a.length * 1.7 % 6.28); } g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(b), 3)); g.boundingSphere = new THREE.Sphere(new V3(), 1e5);
  const U = { d: { value: dir.clone().negate() }, c: { value: new THREE.Color(col) }, t: { value: 0 } }, o = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...o, uniforms: U, vertexShader: 'attribute vec4 a; attribute vec3 b; uniform vec3 d; varying vec2 v; varying float k; varying float q; uniform float t; void main() { vec3 p = a.xyz + d * b.x * position.y; vec3 e = normalize(cross(d, cameraPosition - p)); float w = a.w * (1.0 + 0.10 * position.y); vec4 m = viewMatrix * vec4(p + e * position.x * w, 1.0); v = vec2(position.x, position.y); k = b.y * (0.86 + 0.14 * sin(t * 0.35 + b.z)); q = -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 v; varying float k; varying float q; uniform vec3 c; void main() { float s = 1.0 - v.x * v.x; float f = s * s * smoothstep(0.0, 0.05, v.y) * (1.0 - smoothstep(0.35, 1.0, v.y)); gl_FragColor = vec4(c * f * k * smoothstep(3.0, 16.0, q), 1.0); }' }));
  m.frustumCulled = false; m.renderOrder = 8; m.userData.noBatch = true; B.root.add(m);
  const r = mulberry(21), P = [], S0 = [], q = new V3(); for (let i = 0; i < dust; i++) { const e = L[Math.floor(r() * n)], u = 0.04 + r() * 0.8; q.set(e[0], e[1], e[2]).addScaledVector(dir, -e[4] * u); P.push(q.x + (r() - 0.5) * e[3] * 1.5, q.y + (r() - 0.5) * e[3], q.z + (r() - 0.5) * e[3]); S0.push(r()); } const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); d.setAttribute('s', new THREE.Float32BufferAttribute(S0, 1));
  const f = new THREE.Points(d, new THREE.ShaderMaterial({ ...o, uniforms: { c: U.c, t: U.t }, vertexShader: 'attribute float s; uniform float t; varying float k; void main() { vec3 p = position + vec3(sin(t * 0.21 + s * 40.0) * 1.6, sin(t * 0.16 + s * 70.0) * 1.3 - mod(t * 0.12 * s, 3.0), cos(t * 0.18 + s * 55.0) * 1.6); vec4 m = viewMatrix * vec4(p, 1.0); k = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (0.7 + s) + s * 90.0), 2.0)) * smoothstep(1.0, 5.0, -m.z) * (1.0 - smoothstep(60.0, 110.0, -m.z)); gl_PointSize = clamp((60.0 + 70.0 * s) / -m.z, 1.0, 9.0); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float k; uniform vec3 c; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float f = max(0.0, 1.0 - dot(p, p)); gl_FragColor = vec4(c * f * f * k * 0.9, 1.0); }' })); f.frustumCulled = false; f.renderOrder = 8; f.userData.noBatch = true; B.root.add(f); B.anim.push(t => { U.t.value = t; });
}
function lights(B, Q) {
  // through the round window, and through the two panes in the roof
  const L = []; for (const [x, y, w, k] of [[-8.6, 32, 3.2, 0.10], [-4.2, 38.6, 2.8, 0.085], [-4.6, 27, 3.4, 0.11], [0, 33, 4.4, 0.085], [4.4, 38, 2.8, 0.09], [5.0, 26.6, 3.2, 0.105], [9.0, 32.4, 3.0, 0.09]]) L.push([x, y, 79.6, w, 66, k * 1.45]); for (const z of [-40, 24]) for (const [u, w, k] of [[-5, 2.4, 0.12], [0, 3.0, 0.10], [5, 2.4, 0.12]]) L.push([X1 / 2 - 0.6, 33.4, z + u, w, 58, k * 1.45]); beams(B, L);
  // daylight does not reach everywhere: what comes in at the round window fills the room softly, an old lamp helps at the back
  const all = [-X1 / 20 - 0.1, -0.6, Z0 / 20 - 0.1, X1 / 20 + 0.1, RH / 20 + 0.1, Z1 / 20 + 0.1]; Q.lamp('none', 0, 1.5, 3.4, all, { c: '#ffe0bd', k: 2.3, r: 8.4, fall: 0.10, amb: 0.10, dim: 1, day: 1, near: 900 }); Q.lamp('none', 0.6, 1.9, -1.6, all, { c: '#d8e2ff', k: 1.5, r: 5.2, fall: 0.18, amb: 0.06, dim: 1, day: 1, near: 900 }); Q.lamp('none', -1.0, 1.35, -2.7, all, { c: '#b48cff', k: 0.75, r: 2.2, fall: 0.6, amb: 0, dim: 1, day: 1, near: 900 });
}
void R; void HID; void LEATHER; void shade; void roofY; void STEEL;
