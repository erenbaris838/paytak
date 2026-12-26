// A child's room at night, about twenty times too big (13.0). Only the room; the shadows on its long wall are in levels12.js.
import R from './vendor/rapier.mjs';
import { THREE, mulberry } from './gfx.js';
import { canvasTex, live } from './kit.js';
import { plainW } from './arenas.js';
import { Rooms } from './rooms.js';
import { Big, G, BRASS, IRON, shade, zoom } from './big.js';
const V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, D = R.ColliderDesc;
// from X0 to X1, the long wall is at z = 0, the far one at Z1; CH: how high. WIN: the window in the far wall; DR: the chest of drawers at the end
export const X0 = -58, X1 = 118, Z1 = 64, CH = 46, WIN = { x: 26, y: 24, w: 26, h: 22 }, DR = { x0: 100, x1: 118, y: 9, z: 8 };
const WD = ['#8d6a4a', '#987350', '#836043', '#a07a56'], WALL = '#7f90c4', WHITE = 'plain:#e9e4da:0.55';
let PAPER = null;
// the paper on the walls: moons, stars and clouds, a little lighter than the ground. One picture is 10 x 10
export const wallpaper = () => PAPER || (PAPER = canvasTex(512, 512, (g, N) => { g.fillStyle = '#ead9bd'; g.fillRect(0, 0, N, N); const r = mulberry(9); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,250,235' : '150,120,80'},${r() * 0.06})`; g.fillRect(r() * N, r() * N, 2 + r() * 5, 1 + r() * 2); } const star = (x, y, q, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - H, k = i % 2 ? q * 0.45 : q; g.lineTo(x + C(a) * k, y + S(a) * k); } g.closePath(); g.fill(); }, moon = (x, y, q) => { g.fillStyle = 'rgba(196,162,112,.55)'; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.fillStyle = '#ead9bd'; g.beginPath(); g.arc(x + q * 0.42, y - q * 0.12, q * 0.86, 0, 7); g.fill(); }; for (const [x, y, q] of [[70, 80, 15], [330, 60, 11], [200, 190, 18], [440, 230, 13], [90, 330, 12], [300, 400, 16], [470, 450, 11], [180, 470, 9]]) star(x, y, q, 'rgba(200,164,112,.50)'); moon(390, 150, 26); moon(130, 230, 20); moon(400, 350, 18); moon(230, 310, 14); }, [1, 1]));

export function nursery(B, o = {}) {
  const P = plainW(B, 0); P.grain = 6; const K = new Big(B, P, 23), Q = new Rooms(B, zoom(P, 20)); B.killY = -40; shell(B, P, K); things(B, P, K, Q); light(B, P, K, Q); if (o.more) o.more(P, K, Q); K.finish(); Q.finish(); return { P, K, Q };
}

function shell(B, P, K) {
  const W = X1 - X0, X = (X0 + X1) / 2; K.floor(X0, X1, 0, Z1, 0, WD); PAPER = null; wallpaper().wrapS = wallpaper().wrapT = THREE.RepeatWrapping;
  B.staticCol(D.cuboid(W / 2, 0.5, Z1 / 2), X, -0.485, Z1 / 2); // (one smooth floor over all the boards: wheels do not get caught in the joints)
  B.staticCol(D.cuboid(W / 2 + 4, 40, 1.5), X, 36, -1.5); // the long wall: what one sees of it is made by the theatre
  P.box(X, CH + 0.6, Z1 / 2, W + 8, 1.2, Z1 + 8, 'stucco:#cfd2dc:0.95', { s: 8 });
  // the far wall, with a window in it
  const w0 = WIN.x - WIN.w / 2, w1 = WIN.x + WIN.w / 2, h0 = WIN.y - WIN.h / 2, h1 = WIN.y + WIN.h / 2, M = 'stucco:' + WALL + ':0.95', q = { s: 8 }; P.box((X0 + w0) / 2, CH / 2, Z1 + 1, w0 - X0, CH, 2, M, q); P.box((X1 + w1) / 2, CH / 2, Z1 + 1, X1 - w1, CH, 2, M, q); P.box(WIN.x, h0 / 2, Z1 + 1, WIN.w, h0, 2, M, q); P.box(WIN.x, (h1 + CH) / 2, Z1 + 1, WIN.w, CH - h1, 2, M, q);
  for (const s of [-1, 1]) { P.box(s < 0 ? X0 - 1 : X1 + 1, CH / 2, Z1 / 2, 2, CH, Z1 + 4, M, q); P.box(s < 0 ? X0 + 0.25 : X1 - 0.25, 1.1, Z1 / 2, 0.5, 2.2, Z1, WHITE, { s: 3 }); P.box(s < 0 ? X0 + 0.5 : X1 - 0.5, CH - 0.7, Z1 / 2, 1, 1.4, Z1, WHITE, G(3)); }
  P.box(X, 1.1, Z1 - 0.25, W, 2.2, 0.5, WHITE, { s: 3 }); P.box(X, CH - 0.7, Z1 - 0.5, W, 1.4, 1, WHITE, G(3)); P.box(X, CH - 0.7, 0.5, W, 1.4, 1, WHITE, G(3));
  // window
  for (const s of [-1, 1]) { P.box(WIN.x + s * (WIN.w / 2 + 0.6), WIN.y, Z1 - 0.3, 1.4, WIN.h + 3, 0.9, WHITE, G(3)); P.box(WIN.x, WIN.y + s * (WIN.h / 2 + 0.6), Z1 - 0.3, WIN.w + 2.6, 1.4, 0.9, WHITE, G(3)); P.box(WIN.x + s * WIN.w * 0.5, WIN.y, Z1 + 0.9, 0.9, WIN.h, 0.7, WHITE, G(3)); } P.box(WIN.x, WIN.y, Z1 + 0.9, 0.7, WIN.h, 0.6, WHITE, {}); P.box(WIN.x, WIN.y + 1.5, Z1 + 0.9, WIN.w, 0.7, 0.6, WHITE, {}); P.box(WIN.x, WIN.y - WIN.h / 2 - 1.2, Z1 - 1.6, WIN.w + 5, 0.6, 3.6, WHITE, { s: 3 });
  B.staticCol(D.cuboid(WIN.w / 2, WIN.h / 2, 0.5), WIN.x, WIN.y, Z1 + 1.8);
}
// curtains and other cloth with folds: from (x0, y0) to (x1, y1) at z
function drape(K, x0, x1, y0, y1, z, c, n = 9, d = 0.7) { const g = new THREE.PlaneGeometry(1, 1, n * 8, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, k = 1 - v * 0.45; p.setXYZ(i, x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, z + S(u * n * PI * 2) * d * k + S(u * 7 + v * 3) * 0.2); } g.computeVertexNormals(); K.sew(c, g); }

function things(B, P, K, Q) {
  const r = mulberry(4);
  // the bed along the far wall; somebody has just been put to bed in it, with a torch
  Q.bed(-2.84, 0, 2.68, H, 0.98, '#5f7fb8', 'veneer:#d2a878:0.5'); K.put(new THREE.SphereGeometry(1, 40, 24), 'canvas:#6f8fc8:0.95', -34, 11.4, 53.4, 0, 0, 0, 15, 2.6, 7.4); K.put(new THREE.SphereGeometry(1, 32, 20), 'plain:#7a4a2c:0.95', -50.6, 13.8, 53.6, 0, 0, 0, 2.5, 2.2, 2.6);
  teddy(K, -19.4, 10.6, 50.2, -2.5, 1.5);
  // curtains, a shelf with books, a desk with its chair
  drape(K, WIN.x - 19, WIN.x - 11.5, 5, 39, Z1 - 1.6, '#c75f5a', 5); drape(K, WIN.x + 11.5, WIN.x + 19, 5, 39, Z1 - 1.6, '#c75f5a', 5); K.rod([WIN.x - 21, 39.4, Z1 - 1.6], [WIN.x + 21, 39.4, Z1 - 1.6], 0.35, BRASS, G(1, { seg: 14 }));
  Q.table(1.36, 0, 2.62, 0, 1.5, 0.62, 0.62, 'veneer:#c89a68:0.5'); Q.chair(1.75, 0, 2.46, PI - 0.35, 'veneer:#c89a68:0.5'); K.stack(16, 12.6, 56, 0.2, [[7, 5, 1.2, '#4f6a8a', null], [6.4, 4.6, 0.9, '#b8583f', null, 0.3]]); K.pencil([30, 12.9, 50], [34.6, 12.9, 52.4], '#d8553a', 0.26); K.pencil([31, 12.9, 48.6], [36, 12.9, 49.2], '#3f8f6f', 0.26);
  Q.shelf(3.35, 0, 3.02, PI, 1.7, 1.7, 'veneer:#d2a878:0.5'); Q.wardrobe(4.95, 0, 3.16, PI, 1.5, 'veneer:#dcb88c:0.5');
  // a rug, and what nobody has put away
  Q.rug(0.5, 0, 2.05, 3.2, 1.5, '#b8607a'); Q.rug(-1.9, 0, 1.75, 1.7, 1.0, '#4f7f9a'); K.block(-9, 0, 45, 3.0, 0.4, ['la', 'lb', 'lc', 'lg']); K.block(-5.2, 0, 47.2, 3.0, -0.3, ['ld', 'le', 'lf', 'lh']); K.block(-7.4, 3.0, 46, 3.0, 0.9, ['lm', 'lp', 'ly', 'lt']); K.spool(48, 0, 44, 2.6, '#c8472d', 1, 0.5); K.marble(41, 0, 40, 1.0, '#3f8fd0'); K.marble(43.4, 0, 41.2, 0.8, '#d0583f'); K.marble(-24, 0, 41, 0.9, '#5fae5a');
  for (const [x, z, a, c] of [[52, 40, 0.4, '#d8553a'], [55, 41.6, 1.2, '#e8c24a'], [57.6, 39.2, 2.2, '#4f86c6'], [-14, 40.6, 0.8, '#7fae4f']]) { const l = 3.6; K.rod([x - S(a) * l / 2, 0.34, z - C(a) * l / 2], [x + S(a) * l / 2, 0.34, z + C(a) * l / 2], 0.34, 'plain:' + c + ':0.6', { seg: 14 }); K.rod([x + S(a) * l / 2, 0.34, z + C(a) * l / 2], [x + S(a) * (l / 2 + 0.7), 0.34, z + C(a) * (l / 2 + 0.7)], 0.32, 'plain:' + c + ':0.6', G(1, { seg: 14, r2: 0.10 })); }
  ball(K, B, 88, 4.6, 48, 4.6); K.carton(70, 0, 52, 0.12, 13, 9, 10, { open: 1, flaps: 1.3, pr: 'oyun', c: '#c89f6f' }); teddy(K, 70, 8.0, 52, 2.9, 1.15);
  // the chest of drawers at the end of the long wall
  const w = DR.x1 - DR.x0, X = (DR.x0 + DR.x1) / 2, M = 'veneer:#e0c092:0.5'; P.box(X, DR.y / 2 - 0.1, DR.z / 2, w, DR.y - 0.2, DR.z, M, { s: 5 }); P.box(X - 0.2, DR.y - 0.25, DR.z / 2 + 0.2, w + 0.4, 0.5, DR.z + 0.5, 'veneer:#c99a66:0.45', { s: 5 }); for (let j = 0; j < 2; j++) for (const s of [-1, 1]) { P.box(X + s * 4.4, 2.4 + j * 3.6, DR.z + 0.08, 8.2, 3.2, 0.2, 'veneer:#ecd0a4:0.5', G(4)); K.put(new THREE.SphereGeometry(0.42, 18, 12), BRASS, X + s * 4.4, 2.4 + j * 3.6, DR.z + 0.4); }
  void r; void IRON;
}
function ball(K, B, x, y, z, r) { const t = canvasTex(256, 128, (g, w, h) => { ['#d8453a', '#f7f0df', '#3f7fc8', '#f7f0df', '#e8c24a', '#f7f0df'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * w / 6, 0, w / 6 + 1, h); }); g.fillStyle = '#f7f0df'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7); }); K.put(new THREE.SphereGeometry(r, 40, 28), new THREE.MeshStandardMaterial({ map: t, roughness: 0.32 }), x, y, z, 0.6, 0.4, 0.5); K.col(D.ball(r), x, y, z); }
// an old friend
export function teddy(K, x, y, z, a, k) {
  const F = 'canvas:#a8764a:0.98', L = 'canvas:#e2c094:0.98', B = 'plain:#1d1512:0.25', s = new THREE.SphereGeometry(1, 30, 22); K.at(x, y, z, a, () => { const e = (m, X, Y, Z, a, b, c, rx = 0, ry = 0, rz = 0) => K.put(s, m, X * k, Y * k, Z * k, rx, ry, rz, a * k, b * k, c * k); e(F, 0, 2.0, 0, 1.9, 2.1, 1.6); e(L, 0, 1.9, 0.75, 1.25, 1.45, 1.0); e(F, 0, 4.9, 0.2, 1.75, 1.55, 1.5); e(L, 0, 4.5, 1.45, 0.78, 0.6, 0.6); e(B, 0, 4.78, 1.98, 0.26, 0.2, 0.18); for (const q of [-1, 1]) { e(F, q * 1.3, 6.1, 0, 0.62, 0.62, 0.36); e(L, q * 1.3, 6.1, 0.2, 0.38, 0.38, 0.22); e(B, q * 0.62, 5.2, 1.52, 0.17, 0.2, 0.12); e(F, q * 1.95, 2.7, 0.7, 0.62, 1.35, 0.62, -0.7, 0, q * 0.5); e(F, q * 1.2, 0.72, 1.6, 0.76, 0.72, 1.55, 0, q * 0.25, 0); e(L, q * 1.52, 0.72, 3.02, 0.52, 0.52, 0.16, 0, q * 0.25, 0); } }); K.col(D.ball(1.9 * k), x, y + 2.1 * k, z);
}

function light(B, P, K, Q) {
  // little lamps on a string along the far wall, and a night lamp beside the bed
  const cols = ['#ffd27a', '#ff9f7a', '#9fd8ff', '#ffe9a8', '#c8a8ff'], c1 = K.cable([[X0 + 1, 36, 62], [-40, 31, 62.6], [-22, 35, 62.6], [-4, 30.5, 62.6], [WIN.x - 20, 35, 62.4]], 0.07, 'plain:#2a2f3a:0.8'); K.lampsOn(c1, 26, cols, 0.42); const c2 = K.cable([[WIN.x + 20, 35, 62.4], [62, 31, 62.6], [80, 36, 62.6], [98, 31, 62.6], [X1 - 1, 36, 62]], 0.07, 'plain:#2a2f3a:0.8'); K.lampsOn(c2, 26, cols, 0.42); B.anim.push(t => { if (K.lights) K.lights.material.emissiveIntensity = 1.5 + 0.35 * S(t * 1.7); });
  const all = [X0 / 20, -0.6, 0.02, X1 / 20, CH / 20 + 0.1, Z1 / 20 + 0.1]; Q.lamp('none', -1.6, 1.6, 2.9, all, { c: '#ffb77a', k: 1.5, r: 3.4, fall: 0.35, amb: 0.015, dim: 1, day: 1, near: 900 }); Q.lamp('none', 3.6, 1.6, 2.9, all, { c: '#ffc08a', k: 1.3, r: 3.6, fall: 0.35, amb: 0.015, dim: 1, day: 1, near: 900 }); Q.lamp('none', WIN.x / 20, 1.3, 2.6, all, { c: '#9fb8ff', k: 1.5, r: 3.6, fall: 0.35, amb: 0.02, dim: 1, day: 1, near: 900 });
  const m = live(new THREE.Mesh(new THREE.SphereGeometry(3.0, 40, 28), new THREE.MeshStandardMaterial({ color: '#fff2cf', emissive: '#ffd58a', emissiveIntensity: 1.5, roughness: 0.6 }))); m.position.set(60, 24.6, 58); B.root.add(m); P.cyl(60, 21.2, 58, 1.3, 0.9, 'veneer:#8a5f3e:0.5', { seg: 24 }); void V3; void shade;
}
