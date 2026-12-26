// The story of the island (13.0): what is built for it, the missions, the cut scenes. The engine is in saga.js, the words are in lang20.js.
import R from './vendor/rapier.mjs';
import { THREE, rbox } from './gfx.js';
import { Saga, Pilot, FOES, roadNet } from './saga.js';
import { ROAD } from './cars.js';
import { mergedMat } from './shade.js';
import { ghost } from './kit.js';
import { bulbs } from './salon.js';
import { bake } from './cast.js';
import { cl, mix, ss, G, HID, VIO, std, me, cam, still, loose, glue, stick, toss, world, split, road, head, crewIn, hunter, bail, ram, lob, here } from './sagakit.js';
import { setup2, M3, M4, M5, CUTS2, FX2 } from './sagaplot2.js';
import { setup3, M6, M7, M8, M9, CUTS3, FX3 } from './sagaplot3.js';
import './gadgets.js';
const V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, D = R.ColliderDesc, _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _p = new V3();

/* ---------------- what the story needs and nobody sees until then ---------------- */
export function sagaSetup(K) {
  const { B } = K, M = new Saga(B); M.K = K; M.M = MISSIONS;
  M.car('cab', 'classic', { color: '#2b9c97', two: true, seat: '#efe4cf' }); M.car('van', 'van', { color: VIO }); M.car('k1', 'suv', { color: VIO }); M.car('k2', 'sedan', { color: VIO }); M.car('k3', 'sport', { color: '#8a2fd0' }); M.car('ute', 'pickup', { color: '#b9812f' }); M.cars.ute.cap = 2; M.cars.van.foes = M.cars.k1.foes = M.cars.k2.foes = M.cars.k3.foes = true;
  M.car('boat', '', { kind: 'boat', color: '#d9562a' }); M.car('kb1', '', { kind: 'boat', color: VIO }); M.car('kb2', '', { kind: 'boat', color: VIO }); M.car('heli', '', { kind: 'heli', color: VIO }); M.cars.kb1.foes = M.cars.kb2.foes = true;
  // the suitcase: goes where it is told to
  { const g = new THREE.Group(), le = std('#8a4f28', 0.55), br = std('#d8a443', 0.3, 0.8), dk = std('#4a2a15', 0.6); g.add(me(rbox(0.62, 0.42, 0.19, 0.035), le), me(rbox(0.03, 0.43, 0.20, 0.01), dk, -0.19), me(rbox(0.03, 0.43, 0.20, 0.01), dk, 0.19), me(new THREE.TorusGeometry(0.075, 0.014, 8, 18, PI), dk, 0, 0.21, 0), me(rbox(0.05, 0.04, 0.02, 0.006), br, -0.19, 0.12, 0.10), me(rbox(0.05, 0.04, 0.02, 0.006), br, 0.19, 0.12, 0.10)); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(me(rbox(0.07, 0.07, 0.20, 0.02), dk, x * 0.28, y * 0.18, 0)); bake(g); g.scale.setScalar(1.15); still(M, 'case', g); }
  // boxes, barrels and the red ones that do not like to be shot
  for (let i = 0; i < 6; i++) loose(M, 'box' + i, b => b.box(0, 0, 0, 0.74, 0.74, 0.74, 'crate:#c2a074', { s: 0.74 }), 9); for (let i = 0; i < 3; i++) loose(M, 'mel' + i, b => { b.cyl(0, 0, 0, 0.32, 0.92, 'wood:#8a6642:0.8', { seg: 14 }); for (const y of [-0.28, 0.28]) b.cyl(0, y, 0, 0.335, 0.05, 'plain:#4a4e52:0.5:0.6', G(1, { seg: 14 })); }, 9);
  for (let i = 0; i < 8; i++) { const q = loose(M, 'keg' + i, b => { b.cyl(0, 0, 0, 0.30, 0.90, 'plain:#c8242c:0.35:0.2', { seg: 16 }); for (const y of [-0.42, 0, 0.42]) b.cyl(0, y, 0, 0.315, 0.05, 'plain:#8d1a20:0.4:0.3', G(1, { seg: 16 })); b.cyl(0, 0.18, 0, 0.306, 0.16, 'plain:#f4c23a:0.5', G(1, { seg: 16 })); }, 14); q.keg = true; }
  cakeThings(M); wedding(K, M); setup2(K, M); setup3(K, M); for (const v of M.carL) { const f = v.postStep.bind(v); v.postStep = dt => { f(dt); for (const q of M.thingL) if (q.on && q.stick && q.stick.v === v) glue(q); if (v.after) v.after(dt); }; }
  return M;
}
/* ---------------- the cake: three floors that would rather lie on the road ---------------- */
const TIER = [[0.52, 0.30], [0.38, 0.28], [0.25, 0.26]];
function cakeThings(M) {
  const cream = std('#fff6ea', 0.45), pink = std('#ff9db8', 0.5), gold = std('#e2b04a', 0.3, 0.6), ch = std('#d6303c', 0.25), gr = std('#4f9a55', 0.6);
  TIER.forEach(([r, h], i) => { const g = new THREE.Group(); g.add(me(new THREE.CylinderGeometry(r, r, h, 40), cream)); for (let k = 0; k < 14 + (2 - i) * 6; k++) { const a = k / (14 + (2 - i) * 6) * PI * 2; g.add(me(new THREE.SphereGeometry(0.045, 10, 8), i === 1 ? cream : pink, S(a) * r, -h / 2 + 0.03, C(a) * r)); if (k % 2) g.add(me(new THREE.SphereGeometry(0.035, 10, 8), pink, S(a) * (r - 0.02), h / 2 + 0.01, C(a) * (r - 0.02))); } g.add(me(new THREE.TorusGeometry(r + 0.004, 0.012, 8, 44).rotateX(H), gold, 0, 0.02, 0)); for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2 + i; g.add(me(new THREE.SphereGeometry(0.04, 12, 10), ch, S(a) * (r - 0.07), h / 2 + 0.035, C(a) * (r - 0.07))); } if (i === 2) { for (const s of [-1, 1]) { g.add(me(new THREE.ConeGeometry(0.055, 0.17, 14), s > 0 ? std('#ffffff', 0.6) : std('#20242c', 0.6), s * 0.05, h / 2 + 0.10, 0), me(new THREE.SphereGeometry(0.038, 12, 10), std('#eab58a', 0.6), s * 0.05, h / 2 + 0.215, 0)); } g.add(me(new THREE.TorusGeometry(0.13, 0.014, 8, 24, PI), gr, 0, h / 2 + 0.05, -0.03)); } bake(g); still(M, 'cake' + i, g); });
  { const g = new THREE.Group(); g.add(me(new THREE.CylinderGeometry(0.66, 0.60, 0.05, 44), std('#dfe3e8', 0.2, 0.9)), me(rbox(1.5, 0.05, 1.3, 0.02), std('#a77a4c', 0.8), 0, -0.05, 0)); bake(g); still(M, 'tray', g); }
}
// rides on the back of a car and leans against every bend. left(): how many floors are still there
class Cake {
  constructor(M, v, z) { this.M = M; this.v = v; this.z = z; this.y = ROAD + v.spec.belF(z) + 0.08; this.l = [0, 0]; this.s = [0, 0]; this.n = 3; this.pv = null; this.calm = 1.5; stick(M, 'tray', v, [0, this.y, z]); v.after = dt => this.step(dt); this.lay(); }
  lay() { let h = this.y + 0.03; const [x, z] = this.l; _r.setFromAxisAngle(_p.set(-z, 0, -x).normalize().lengthSq() ? _p.set(z, 0, -x).normalize() : _p.set(1, 0, 0), Math.hypot(x, z) * 0.9); for (let i = 0; i < this.n; i++) { const m = h - this.y + TIER[i][1] / 2; stick(this.M, 'cake' + i, this.v, [x * m, h + TIER[i][1] / 2, this.z + z * m], _r.clone()); h += TIER[i][1]; } }
  step(dt) {
    const b = this.v.body, lv = b.linvel(), q = b.rotation(); _q.set(q.x, q.y, q.z, q.w).invert(); const a = _p.set(0, 0, 0); if (this.pv) a.set(lv.x - this.pv.x, lv.y - this.pv.y, lv.z - this.pv.z).divideScalar(dt); this.pv = { x: lv.x, y: lv.y, z: lv.z }; if (a.length() > 60) a.setLength(60); a.y += 9.8; a.applyQuaternion(_q); if (this.calm > 0) { this.calm -= dt; a.set(0, 9.8, 0); } const k = 25, c = 3.4, g = this.M.H2 || 1; for (const [i, f] of [[0, a.x], [1, a.z]]) { this.f = this.f || [0, 0]; this.f[i] += (f - this.f[i]) * Math.min(1, dt * 14); this.s[i] += (-this.f[i] * 0.034 * k * g - this.l[i] * k - this.s[i] * c) * dt; this.l[i] += this.s[i] * dt; } const m = Math.hypot(...this.l), lim = [0.72, 0.56, 0.44][this.n - 1]; this.k = m / lim; if (m > lim && this.n > 0) this.fall(); else if (this.n) this.lay();
  }
  fall() { const M = this.M, i = --this.n, q = M.things['cake' + i], t = q.b.translation(), lv = this.v.body.linvel(); M.away(q); q.stick = null; M.ev('sgfx', { x: t.x, y: t.y, z: t.z }, ['splat', lv.x, lv.z]); this.l = this.l.map(v => v * 0.35); this.s = [0, 0]; this.calm = 1.2; if (this.n) this.lay(); if (this.lost) this.lost(this.n); }
  off() { this.v.after = null; }
}

/* ---------------- tables with a long cloth, thin golden chairs, flowers, plates and glasses ---------------- */
function dining(B, TB, CH) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), inst = (parts, L, o = {}) => { for (const [g, mt] of parts) { const im = new THREE.InstancedMesh(g, mt, L.length); L.forEach(([x, y, z, a], i) => im.setMatrixAt(i, m.compose(new V3(x, y, z), q.setFromAxisAngle(up, a || 0), new V3(1, 1, 1)))); im.castShadow = o.cast !== false; im.receiveShadow = true; im.userData.noBatch = true; im.computeBoundingSphere(); B.root.add(im); } };
  // the cloth falls in folds
  const N = 72, R1 = [[0, 0.80], [0.86, 0.80], [0.905, 0.795], [0.93, 0.77], [0.945, 0.6], [0.965, 0.3], [0.985, 0.03]], pos = [], uv = [], ix = []; R1.forEach(([r, y], j) => { for (let i = 0; i <= N; i++) { const t = i / N * PI * 2, k = Math.max(0, j - 2) / 4, f = r + (S(t * 12) * 0.045 + S(t * 7 + 1) * 0.02) * k; pos.push(S(t) * f, y, C(t) * f); uv.push(i / N * 6, j < 3 ? r : 1 + (0.8 - y)); } }); for (let j = 0; j < R1.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const cl0 = new THREE.BufferGeometry(); cl0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cl0.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cl0.setIndex(ix); cl0.computeVertexNormals(); const g = new THREE.Group(), gold = std('#caa055', 0.32, 0.75), pink = std('#ff9db8', 0.7), wht = std('#fffaf2', 0.7), leaf = std('#4f8a4a', 0.75), ch = std('#ffffff', 0.18), gl = new THREE.MeshStandardMaterial({ color: '#dfeef2', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.42 });
  g.add(me(new THREE.CylinderGeometry(0.075, 0.055, 0.14, 18), gold, 0, 0.87, 0)); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 0.17; g.add(me(new THREE.IcosahedronGeometry(0.048 + (i % 3) * 0.008, 1), i % 3 === 0 ? wht : i % 5 === 1 ? leaf : pink, S(a) * r, 0.99 + (0.17 - r) * 0.55, C(a) * r)); } for (let i = 0; i < 4; i++) { const t = i * H + 0.6; g.add(me(new THREE.CylinderGeometry(0.135, 0.10, 0.016, 28), ch, S(t) * 0.62, 0.812, C(t) * 0.62), me(new THREE.CylinderGeometry(0.085, 0.085, 0.004, 24), gold, S(t) * 0.62, 0.822, C(t) * 0.62)); for (const [u, h] of [[0.34, 0.13], [0.46, 0.10]]) g.add(me(new THREE.CylinderGeometry(0.034, 0.024, h, 14, 1, true), gl, S(t + u) * 0.56, 0.81 + h / 2, C(t + u) * 0.56)); } const tb = split(g);
  inst([[cl0, std('#fdfaf3', 0.86, 0, { side: THREE.DoubleSide })], ...tb], TB);
  // the chair
  const c = new THREE.Group(), leg = (x, z, h, y0 = 0) => me(new THREE.CylinderGeometry(0.0145, 0.011, h, 8), gold, x, y0 + h / 2, z); for (const s of [-1, 1]) { c.add(leg(s * 0.18, 0.18, 0.44), leg(s * 0.175, -0.19, 0.98)); for (const y of [0.13, 0.25]) c.add(me(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 6), gold, s * 0.18, y, 0, H)); c.add(me(new THREE.CylinderGeometry(0.009, 0.009, 0.36, 6), gold, 0, 0.19, s * 0.18, 0, 0, H)); } for (const [y, r] of [[0.62, 0.009], [0.93, 0.016]]) c.add(me(new THREE.CylinderGeometry(r, r, 0.36, 8), gold, 0, y, -0.19, 0, 0, H)); for (let i = -2; i <= 2; i++) c.add(me(new THREE.CylinderGeometry(0.0065, 0.0065, 0.31, 6), gold, i * 0.058, 0.775, -0.19)); c.add(me(rbox(0.40, 0.025, 0.40, 0.012), gold, 0, 0.445, 0), me(rbox(0.385, 0.05, 0.385, 0.024), wht, 0, 0.475, 0)); inst(split(c), CH);
}
/* ---------------- a wedding in the meadow by the farm ---------------- */
export const WED = { x: 142, z: 68 };
function wedding(K, M) {
  const { B, P, keep, at } = K, { x, z } = WED, y = at(x, z) + 0.02, WH = 'plain:#fbf8f0:0.6', WO = 'wood:#b48a5c:0.8'; keep.push([x, z, 17]); P.box(x, y + 0.02, z, 9.4, 0.14, 9.4, 'parquet:#b98a55:0.5', { s: 3 });
  // the arch
  P.at(x, y, z - 9.6, 0, () => { P.box(0, 0.06, 0, 4.2, 0.16, 2.6, WO, { s: 2 }); for (const s of [-1, 1]) for (const d of [-0.5, 0.5]) P.box(s * 1.5, 1.35, d, 0.12, 2.6, 0.12, WH, {}); for (const d of [-0.5, 0.5]) P.box(0, 2.68, d, 3.3, 0.12, 0.12, WH, ghost); for (let i = 0; i < 6; i++) P.box(-1.4 + i * 0.56, 2.78, 0, 0.08, 0.06, 1.5, WH, ghost); });
  const fl = []; for (let i = 0; i < 90; i++) { const a = i / 90, s = i % 2 ? 1 : -1, u = a * 2.6, px = u < 1.3 ? s * 1.5 : s * mix(1.5, 0, (u - 1.3) / 1.3), py = u < 1.3 ? 0.6 + u * 1.6 : 2.72; fl.push([x + px + (Math.sin(i * 9.1) * 0.13), y + py + Math.sin(i * 5.3) * 0.10, z - 9.6 + Math.cos(i * 7.7) * 0.55]); } { const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.10, 1), std('#ffffff', 0.7), fl.length), m = new THREE.Matrix4(), c = new THREE.Color(); fl.forEach((p, i) => { im.setMatrixAt(i, m.makeScale(1 + (i % 3) * 0.2, 0.8, 1 + (i % 2) * 0.3).setPosition(...p)); im.setColorAt(i, c.set(['#ff8fb0', '#ffffff', '#f7c6d6', '#7fb069', '#ffffff'][i % 5])); }); im.castShadow = true; im.userData.noBatch = true; im.frustumCulled = false; B.root.add(im); }
  // round tables, chairs, lights on strings
  const TB = [], CH = [];
  for (const [a, b] of [[-7.6, -4.4], [-8.2, 1.2], [-6.6, 6.6], [7.6, -4.4], [8.2, 1.2], [6.6, 6.6]]) { const ty = at(x + a, z + b) + 0.01; P.cyl(x + a, ty + 0.40, z + b, 0.86, 0.80, 'canvas:#fdfaf2:0.9', { seg: 16, ...HID }); TB.push([x + a, ty, z + b, a]); for (let i = 0; i < 4; i++) { const t = i * H + 0.6, cx = x + a + S(t) * 1.36, cz = z + b + C(t) * 1.36, cy = at(cx, cz) + 0.01; P.at(cx, cy, cz, t + PI, () => { P.box(0, 0.24, 0, 0.42, 0.48, 0.42, WH, HID); P.box(0, 0.72, -0.19, 0.40, 0.5, 0.05, WH, HID); }); CH.push([cx, cy, cz, t + PI]); } } dining(B, TB, CH);
  P.box(x + 4.6, y + 0.42, z - 8.2, 2.6, 0.84, 1.1, 'canvas:#fdfaf2:0.9', { s: 2 }); M.cakeAt = [x + 4.6, y + 0.87, z - 8.2]; const L = []; const post = [[-6.2, -7.2], [6.2, -7.2], [6.2, 8.4], [-6.2, 8.4]]; for (const [a, b] of post) P.cyl(x + a, y + 1.9, z + b, 0.06, 3.8, 'wood:#6f523a:0.8', { seg: 10 }); post.forEach(([a, b], i) => { for (const [c, d] of [post[(i + 1) % 4], post[(i + 2) % 4]]) for (let k = 0; k <= 16; k++) { const u = k / 16; L.push([x + mix(a, c, u), y + 3.72 - S(u * PI) * 0.62, z + mix(b, d, u)]); } }); bulbs(B, L, { r: 0.06 }); B.pools.push([x, z, 11, '#ffd9a0', 0.8]); M.wedY = y + 0.09;
}

/* ================================================= the missions ================================================= */
const RIDE = [[-70, -129], [-132, -96], [-196, -70], [-215, -24], [-212, 23], [-174, 82], [-110, 115], [-63, 121]], FLEE = [[-63, 121], [-14, 118], [33, 106], [104, 110], [174, 110], [214, 81], [236, 41], [246, 4], [210, 0], [191, -11], [209, -50], [182, -81], [139, -64], [95, -77], [54, -99], [10, -46], [-13, 23], [-20, 70], [-14, 112]];
const M1 = {
  late: true, after: 7, phases: [
    // a morning by the sea
    function* (M, w) {
      const cab = M.cars.cab, R1 = road(M, ...RIDE); M.gentle = true; M.day(0.972); M.music(7); w.wx = 'clear'; M.put(cab, R1[0].x, R1[0].z, head(R1), { v: 12 }); crewIn(M, cab); stick(M, 'case', cab, [-0.05, ROAD + 0.98, -1.08], new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, 0.25, 0))); const P = M.drive(cab, R1, { v: 13.5, lane: 1.6 });
      yield* M.cut('open'); yield* M.cutEnd(); M.autos.length = 0; void P; for (const p of M.crew) { p.respawnYaw = cab.yaw(); } M.ev('sgt', null, 0); M.obj('sg1a'); M.mark(-75, 120, 8, { t: 'go' }); M.line('zey', 'sg1z1'); M.line('zey', 'sg1z2'); M.line('zey', 'sg1z3');
      yield* M.until(() => { const p = M.lead, c = p.cur.p; return c.z > 88 && c.x > -132 && c.x < -40 && Math.hypot(c.x + 75, c.z - 120) < 42; }); M.mark(null);
    },
    // the hook, and after them
    function* (M, w) {
      const cab = M.cars.cab, van = M.cars.van, F = road(M, ...FLEE), again = M.retry; let car = M.lead.seat ? M.lead.seat.v : cab; M.gentle = true; const N0 = road(M, [-92, 118], [-14, 118]), begin = () => { M.put(cab, N0[0].x, N0[0].z, head(N0), { v: 11 }); crewIn(M, cab); car = cab; }; if (again) { M.day(0.02); begin(); } else if (car.parked || !M.lead.seat) begin();
      const t = car.body.translation(), N = road(M, [t.x, t.z], [-14, 118]), yaw = car.yaw(); if (car !== cab || !M.things.case.stick) stick(M, 'case', car, [0, ROAD + 1.0, -1.0]);
      // two of them in a van
      const bx = t.x - S(yaw) * 15 + C(yaw) * 3.4, bz = t.z - C(yaw) * 15 - S(yaw) * 3.4; M.put(van, bx, bz, yaw, { hp: 560, v: 20 }); const fo = M.foe(6, bx, bz, yaw, { mode: 'none', gun: 0 }), kr = M.foe(7, bx, bz, yaw, { mode: 'none', gun: 0 }); M.sit(fo, van, 0); M.sit(kr, van, 1); const roof = [0, ROAD + van.spec.hi + 0.28, -0.3];
      if (!again) {
        const Pc = M.drive(car, N, { v: 12, lane: 1.8 }), Pv = M.drive(van, N, { v: 21, lane: -1.9 }); void Pc; void Pv; yield* M.cut('hook'); yield* M.wait(1.45); M.ev('sgfx', null, ['rope', van.idx, 'case', 0.95]); yield* M.wait(0.35); toss(M, 'case', () => world(van, ...roof), 0.75, 1.5, () => stick(M, 'case', van, roof)); yield* M.cutEnd(); if (!M.things.case.stick) stick(M, 'case', van, roof); M.autos.length = 0;
      } else { const q = F[14]; M.put(van, q.x, q.z, H, { hp: 560, v: 12 }); stick(M, 'case', van, roof); }
      const P = M.drive(van, F, { v: (q, sp) => { const [, d] = M.near(van.body.translation().x, van.body.translation().z); return d < 14 ? 23 : d < 34 ? 19.5 : d < 60 ? 15.5 : d < 95 ? 11 : 7; }, grip: 8.5, stop: false }); void P; M.music(5); M.arm(13, 40); M.obj('sg1b'); M.follow('car', van.idx); M.line('zey', 'sg1z4'); M.line('kra', 'sg1k1'); M.line('fot', 'sg1f1'); M.line('zey', 'sg1z5');
      let far = 0, junk = 3, h1 = 0, h2 = 0, say = 0; const things = ['box0', 'mel0', 'box1', 'box2', 'mel1', 'box3', 'mel2', 'box4']; let jn = 0;
      M.tick = dt => {
        const a = van.body.translation(), l = van.body.linvel(), [, d] = M.near(a.x, a.z); far = d > 150 ? far + dt : 0; if (far > 7) M.fail('sgLost'); M.bar('sg1bar', van.hp / van.max); ram(M, van, 26, dt); bail(M); for (const k of ['k1', 'k2']) ram(M, M.cars[k], 22, dt);
        if (d < 40 && !van.wreck && (junk -= dt) <= 0) { junk = 2.6 + w.rng() * 2.4; const q = M.things[things[jn++ % things.length]], p = world(van, (w.rng() - 0.5) * 0.8, 0.5, -3.1), y = van.yaw(); M.lay(q, p.x, p.y, p.z, { v: { x: l.x * 0.45 - S(y) * 2 + (w.rng() - 0.5) * 3, y: 3.2, z: l.z * 0.45 - C(y) * 2 + (w.rng() - 0.5) * 3 }, w: { x: 3, y: 2, z: 1 } }); q.life = 16; if (say === 0) { say = 1; M.line('fot', 'sg1f2'); } }
        const i = P.i / F.length; if (!h1 && i > 0.17) { h1 = 1; const q = M.back(50) || { x: a.x, z: a.z, yaw: van.yaw() }; hunter(M, 'k1', [0, 3], q.x, q.z, q.yaw, { v: 14 }); M.line('zey', 'sg1z6'); } if (!h2 && i > 0.50) { h2 = 1; const q = M.back(50) || { x: a.x, z: a.z, yaw: van.yaw() }; hunter(M, 'k2', [5, 1], q.x, q.z, q.yaw, { v: 14 }); M.line('kra', 'sg1k2'); } if (say === 1 && i > 0.4) { say = 2; M.line('fot', 'sg1f3'); M.line('kra', 'sg1k3'); } if (say === 2 && i > 0.72) { say = 3; M.line('zey', 'sg1z7'); }
      };
      yield* M.until(() => van.wreck || P.i >= F.length - 3); if (!van.wreck) M.hitCar(van, 9999, null); M.tick = null; M.bar(null); M.mark(null); M.obj(null); M.line('fot', 'sg1f4'); yield* M.until(() => Math.abs(van.speed()) < 1.2 || van.wreck > 3.2);
    },
    // and still too late
    function* (M, w) {
      const van = M.cars.van, he = M.cars.heli; M.gentle = true; M.music(3); if (M.retry) { M.put(van, -19.4, 90, 0, { hp: 1 }); stick(M, 'case', van, [0, ROAD + van.spec.hi + 0.28, -0.3]); } M.let(van, true); { const F = road(M, ...FLEE), t = van.body.translation(); let b = 0, bd = 1e9; F.forEach((p, i) => { const d = Math.hypot(p.x - t.x, p.z - t.z); if (i > F.length * 0.7 && d < bd) { bd = d; b = i; } }); const p = F[Math.max(0, b - 5)], q = F[Math.max(1, b - 4)], v = M.lead.seat ? M.lead.seat.v : M.cars.cab; M.put(v, p.x, p.z, Math.atan2(q.x - p.x, q.z - p.z)); if (!M.lead.seat) crewIn(M, v); } M.clearFoes(); for (const k of ['k1', 'k2']) if (!M.cars[k].parked) M.park(M.cars[k]);
      const a = van.body.translation(), y = van.yaw(), side = (u, f) => [a.x + C(y) * u + S(y) * f, a.z - S(y) * u + C(y) * f], [fx, fz] = side(1.9, 1.0), [kx, kz] = side(2.4, -0.5); van.wreck = 1; M.man('fot', fx, fz, y + H, { mood: 'sad' }); M.man('kra', kx, kz, y + H + 0.3, { face: 'fot' });
      // the one it is all about comes from above
      he.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true); M.put(he, a.x, a.z, y, { y: a.y + 30, v: 1 }); he.puppet = true; M.man('bar', a.x, a.z, 0); M.ride('bar', he, 1); let u = 0, off = 0; const from = side(9, 66), to = side(0.3, 6.6), away = [-150, -168]; const hover = dt => { u += dt; const k = ss(cl(u / 4.2)), o = off > 0 ? ss(cl((off += dt) / 6)) : 0, x = mix(mix(from[0], to[0], k), away[0], o), z = mix(mix(from[1], to[1], k), away[1], o), hgt = mix(mix(24, 8.2, k), 40, o) + S(u * 1.7) * 0.12, face = off > 0 ? Math.atan2(away[0] - to[0], away[1] - to[1]) : y + PI - 0.75 * k; he.hyaw += Math.atan2(S(face - he.hyaw), C(face - he.hyaw)) * Math.min(1, dt * 1.6); he.rotor = 1; he.steer = 1; he.spin += dt * 55; he.tp = off > 0 ? 0.2 : 0.02; he.body.setNextKinematicTranslation({ x, y: a.y + hgt, z }); he.body.setNextKinematicRotation({ x: 0, y: S(he.hyaw / 2), z: 0, w: C(he.hyaw / 2) }); }; M.tick = hover;
      yield* M.cut('caught'); yield* M.shot(3); toss(M, 'case', () => world(he, -0.2, 0.2, 0.4), 1.5, 2.4, () => stick(M, 'case', he, [0.2, -0.1, -0.5])); M.men.get('fot').act = 'reach'; yield* M.shot(6); off = 0.01; yield* M.cutEnd(); M.tick = null; M.gone('fot', 'kra', 'bar'); he.puppet = false; he.body.setBodyType(R.RigidBodyType.Dynamic, true); M.park(he); M.away(M.things.case); M.things.case.stick = null;
      yield* M.say(['zey', 'sg1z8'], ['zey', 'sg1z9'], ['zey', 'sg1z10']);
    }
  ]
};
export const AUNT = [-98.6, 147.4];
const M2 = {
  after: 7, phases: [
    // to the aunt
    function* (M, w) {
      M.day(0.30); M.music(4); if (!here(M, -40, 110, 110)) M.place(-60, 118, -H); const [q] = M.near(0, 0), c = q.cur.p, cab = M.cars.cab; if (!M.crew.some(p => p.seat) && (cab.parked || Math.hypot(cab.body.translation().x - c.x, cab.body.translation().z - c.z) > 45)) { const [i] = roadNet(w.T).near(c.x, c.z), n = roadNet(w.T).N[i]; M.put(cab, n.x, n.z, 1); }
      const [x, z] = AUNT; M.man('hala', x, z, PI, { face: 1 }); M.obj('sg2a'); M.line('zey', 'sg2z1'); yield* M.go(x, z, 4.2, { t: 'man', foot: true, one: true }); M.men.get('hala').act = 'cheer'; yield* M.cut('hala'); yield* M.shot(2); M.men.get('hala').act = 'hips'; yield* M.shot(4); M.men.get('hala').act = 'point'; yield* M.cutEnd(); M.men.get('hala').act = '';
    },
    // the cake
    function* (M, w) {
      const ute = M.cars.ute, cab = M.cars.cab; M.gentle = true; M.man('hala', AUNT[0], AUNT[1], PI, { face: 1 }); if (M.retry) M.place(-96, 126, 0); M.put(ute, -92, 120.6, H + 0.12, { hp: null }); if (!M.crew.some(p => p.seat && p.seat.v === cab)) M.put(cab, -100.5, 119.2, H + 0.2); const K = new Cake(M, ute, -1.57); M.cake = K; M.obj('sg2b'); M.line('hala', 'sg2h7'); yield* M.board(ute, { one: true });
      M.obj('sg2c'); M.line('hala', 'sg2h8'); M.music(1); M.bar('sg2bar', 1); K.lost = n => { M.line('zey', n === 2 ? 'sg2z2' : 'sg2z3'); if (!n) M.fail('sg2f'); }; let hunt = 0, far = 0; const [gx, gz] = [124, 60]; M.clock(130);
      M.tick = dt => { M.bar('sg2bar', K.n ? (K.n - 1 + cl(1 - (K.k || 0) * 0.9)) / 3 : 0); const t = ute.body.translation(); if (!hunt && t.x > 20 && ute.seats[0]) { hunt = 1; const q = M.back(52); if (q) { hunter(M, 'k2', [5], q.x, q.z, q.yaw, { v: 12, max: 19, hp: 200 }); M.line('zey', 'sg2z4'); } } bail(M); ram(M, M.cars.k2, 24, dt); far = t.y < -0.3 ? far + dt : 0; if (far > 2) M.fail('sg2w'); };
      M.mark(gx, gz, 7, { t: 'cake' }); yield* M.until(() => { const t = ute.body.translation(); return Math.hypot(t.x - gx, t.z - gz) < 7.5 && Math.abs(ute.speed()) < 3.4; }); M.tick = null; M.tm = null; M.left = K.n; M.mark(null); M.bar(null);
    },
    // the wedding
    function* (M, w) {
      const { x, z } = WED, y = M.wedY, K = M.cake, ute = M.cars.ute; M.gentle = true; M.day(0.44); if (!M.cars.k2.parked) { M.clearFoes(); M.park(M.cars.k2); } if (M.left == null) M.left = 3; if (K) { K.off(); for (let i = 0; i < 3; i++) { M.away(M.things['cake' + i]); M.things['cake' + i].stick = null; } M.away(M.things.tray); M.things.tray.stick = null; } M.cake = null;
      { let h = M.cakeAt[1] + 0.05; M.lay(M.things.tray, M.cakeAt[0], h, M.cakeAt[2]); h += 0.03; for (let i = 0; i < M.left; i++) { M.lay(M.things['cake' + i], M.cakeAt[0], h + TIER[i][1] / 2, M.cakeAt[2]); h += TIER[i][1]; } }
      M.man('gel', x - 0.75, z - 9.0, 0, { y: y + 0.08 }); M.man('dam', x + 0.75, z - 9.0, 0, { y: y + 0.08 }); M.man('mem', x, z - 10.3, 0, { y: y + 0.08 }); M.man('hala', x + 3.2, z - 6.6, -2.2, { y }); for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; M.man('g' + i, x + s * (1.6 + (i >> 1) * 1.25), z - 4.4 - (i % 3) * 0.5, PI, { y }); }
      for (const p of M.crew) if (p.seat) w.leaveSeat(p); M.place(x, z + 2.6, PI, { y: y - 0.02 }); if (!M.retry) { yield* M.cut('wedding', { a: [M.left] }); yield* M.shot(4); for (let i = 0; i < 6; i++) M.men.get('g' + i).em = 13; M.men.get('hala').act = 'cheer'; yield* M.cutEnd(); } if (ute.parked === false) M.put(ute, 122, 50, 1.4);
      // everybody dances
      const ring = ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'gel', 'dam', 'hala']; M.music(2); ring.forEach((id, i) => { const a = i / ring.length * PI * 2; M.walk(id, x + S(a) * 3.0, z + C(a) * 3.0, 2.6); }); M.obj('sg2d'); M.mark(x, z, 4.4, { t: 'flag', y }); M.line('hala', 'sg2h9'); let fun = 0, spin = 0; M.tick = dt => { spin += dt * 0.35; ring.forEach((id, i) => { const a = i / ring.length * PI * 2 + spin, m = M.men.get(id); if (m.to) return; m.em = 4; const dx = x + S(a) * 3 - m.x, dz = z + C(a) * 3 - m.z, l = Math.hypot(dx, dz), s = Math.min(l, dt * 2.6); if (l > 1e-4) { m.x += dx / l * s; m.z += dz / l * s; } m.y = y; m.yaw = a + PI; }); const n = M.live.filter(p => p.emote > 1 && Math.hypot(p.cur.p.x - x, p.cur.p.z - z) < 5.4).length; fun = cl(fun + (n ? dt / 7.5 : -dt / 40)); M.bar('sg2fun', fun); }; yield* M.until(() => fun >= 1); M.bar(null); M.mark(null);
    },
    // and then the others come
    function* (M, w) {
      const { x, z } = WED, y = M.wedY, ring = ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'gel', 'dam', 'hala']; if (M.retry) { M.place(x, z + 1.5, PI, { y: y - 0.02 }); ring.forEach((id, i) => { const a = i / ring.length * PI * 2; M.man(id, x + S(a) * 3, z + C(a) * 3, a + PI, { y }); }); } M.gentle = false; M.tick = null; M.safeAt(x, z - 6, 0); M.day(0.50);
      ring.forEach((id, i) => { const m = M.men.get(id), a = -0.9 + i * 0.22; m.em = 0; m.mood = 'scared'; M.walk(id, x + S(PI + a) * 9.2, z - 1.5 + C(PI + a) * 9.2, 3.4); }); M.put(M.cars.k1, 120, 58, H, { v: 5 }); M.put(M.cars.k2, 113, 61, H, { v: 5 }); M.music(5); if (!M.retry) { M.man('kra', 124.4, 61.6, 1.35, { act: 'point' }); M.man('fot', 125.4, 63.4, 1.5, {}); yield* M.cut('crash'); yield* M.shot(2); M.men.get('hala').act = 'point'; yield* M.cutEnd(); M.gone('kra', 'fot'); } M.men.get('hala').act = 'cheer'; for (const p of M.crew) { p.item = 10; p.itemN = 40; } M.obj('sg2e'); M.line('hala', 'sg2h10');
      // the guests do not just watch
      let aid = 3; M.tick = dt => { if ((aid -= dt) > 0) return; aid = 1.5 + w.rng() * 1.3; const L = ring.filter(id => id !== 'gel').map(id => M.men.get(id)).filter(m => m && !m.to), m = L[Math.floor(w.rng() * L.length)]; if (!m) return; let q = null, bd = 24; for (const f of M.alive) { const d = Math.hypot(f.cur.p.x - m.x, f.cur.p.z - m.z); if (d < bd) { bd = d; q = f; } } if (q) lob(M, m, q); for (const p of M.crew) if (!p.itemN) { p.item = 10; p.itemN = 20; } };
      const wave = (n, from) => { for (let i = 0; i < n; i++) { const p = M.foe([0, 3, 5, 4, 1][i % 5], from[0] + (i - n / 2) * 1.4, from[1] + (i % 2) * 1.6, H, { gun: 10, alert: true, hp: 60, range: 40, B: { throwIt: 1.5, with: 10, close: 6, slow: 0.86 } }); p.itemN = 99; } }; M.H = 0.5; const more = M.crew.length - 1; wave(3 + more, [127, 64]); yield* M.beat(); M.line('fot', 'sg2f5'); wave(4 + more, [128, 72]); yield* M.wait(5); M.foe(6, 127, 66, H, { gun: 10, alert: true, hp: 190, range: 45, B: { throwIt: 1.0, with: 10, close: 5, slow: 0.8 } }).itemN = 999; M.obj('sg2f0'); yield* M.beat(); M.tick = null; M.H = 0.36; M.obj(null); M.music(4);
      ring.forEach((id, i) => { const m = M.men.get(id); m.mood = 'happy'; m.em = 13; void i; }); const m = M.men.get('mem') || M.man('mem', x, z - 10.3, 0, { y: y + 0.08 }); M.walk('mem', x, z - 5, 2.2); m.face = 1; yield* M.wait(1.2); yield* M.cut('key'); yield* M.cutEnd(); for (const p of M.crew) { p.item = 0; p.itemN = 0; }
    }
  ]
};
export const MISSIONS = [M1, M2, M3, M4, M5, M6, M7, M8, M9];

/* ================================================= the cut scenes ================================================= */
// each one gets V (sagaui.js, play) and returns shots for story.js. cam(k, t): k runs from 0 to 1
export const CUTS = {
  open: V => { const c = V.car('cab'), P = c.position, a = new V3(), run = f => () => { a.copy(P); return f; }; void run; return [
    { dur: 5.4, line: 'sg1r1', who: 'rad', enter: () => V.ui.show('<small>MİAVA</small><b>PAYTAK</b>', 'logo', 5.4), cam: k => { const e = ss(k); return cam(new V3(mix(-338, -262, e), mix(3.2, 17, e), mix(-214, -150, e)), new V3(mix(-150, -166, e), mix(20, 24, e), mix(-150, -120, e)), 44, 80); } },
    { dur: 4.6, line: 'sg1r2', who: 'rad', cam: k => cam(V.at(c, mix(-11, -7.5, k), mix(7.5, 4.6, k), mix(-15, -10, k)), V.at(c, 0, 0.4, 5), 46, 40) },
    { dur: 3.6, line: null, cam: k => cam(V.at(c, 3.3, 0.85, mix(2.7, 1.2, k)), V.at(c, 0, 0.42, -0.35), 38, 14) },
    { dur: 2.4, cam: k => { const e = ss(k); return cam(V.at(c, mix(1.9, 0, e), mix(0.7, 2.7, e), mix(5.4, -7.1, e) * (e < 0.5 ? 1 : 1)).add(new V3(0, S(e * PI) * 2.2, 0)), V.at(c, 0, 0.9, mix(0, 4, e)), 54, 30); } }
  ]; },
  hook: V => { const v = V.car('van'), q = V.thing('case'), c = V.w.vehicles.find(o => o.seats && !o.parked && o.mesh !== v && V.me().distanceTo(o.mesh.position) < 3); const m = c ? c.mesh : V.car('cab'); return [
    { dur: 1.5, cam: () => cam(V.at(m, -2.6, 0.9, 5.2), V.at(m, 0.6, 0.4, -5), 48, 30) },
    { dur: 1.5, cam: k => cam(V.at(m, mix(-4.6, -5.4, k), 1.9, mix(-2.0, 1.4, k)), V.at(m, 1.6, 0.8, 0.2), 52, 24) },
    { dur: 1.1, cam: () => cam(V.at(v, 1.5, 2.6, 4.2), q ? q.position : V.at(v, 0, 1.5, 0), 40, 20) }
  ]; },
  caught: V => { const v = V.car('van'), h = V.car('heli'); return [
    { dur: 2.2, line: 'sg1k4', who: 'kra', cam: k => cam(V.at(v, 5.2, 0.8, mix(4.2, 3.4, k)), V.at(v, 1.9, 0.35, 0.3), 36, 20) },
    { dur: 2.2, line: 'sg1f5', who: 'fot', cam: k => cam(V.at(v, mix(4.3, 4.0, k), 0.75, 2.6), V.at(v, 1.9, 0.55, 1.0), 30, 14) },
    { dur: 2.6, line: 'sg1b1', who: 'bar', cam: k => cam(V.at(v, mix(-2.3, -2.0, k), 0.75, mix(-7.6, -6.6, k)), v.position.clone().lerp(h.position, 0.62), 56, 40) },
    { dur: 2.0, line: null, cam: k => { const c = V.thing('case'); return cam(V.at(v, mix(2.6, 2.9, k), 0.5, mix(-4.4, -5.2, k)), c.position.clone().lerp(h.position, 0.45), 60, 30); } },
    { dur: 2.6, line: 'sg1b2', who: 'bar', cam: k => cam(V.at(h, mix(-3.6, -3.1, k), 0.75, mix(3.3, 2.7, k)), V.at(h, 0.36, 0.35, 0.5), 32, 12) },
    { dur: 2.6, line: 'sg1b3', who: 'bar', cam: () => cam(V.at(h, -2.5, 0.55, 2.4), V.at(h, 0.4, 0.42, 0.55), 26, 12) },
    { dur: 4.2, line: null, cam: k => cam(V.at(v, 3.6, 1.4, -6.4), h.position.clone(), 46, 60) }
  ]; },
  hala: V => { const h = V.man('hala'), p = h.pos, f = new V3(S(h.yaw), 0, C(h.yaw)), r = new V3(-f.z, 0, f.x), at = (a, y, b) => p.clone().addScaledVector(r, a).addScaledVector(f, b).add(new V3(0, y, 0)), face = () => at(0, 0.50, 0); return [
    { dur: 2, line: 'sg2h1', who: 'hala', cam: k => cam(at(mix(1.9, 1.5, k), 0.75, mix(4.2, 3.4, k)), at(0, 0.25, 0), 40, 20) },
    { dur: 2, line: 'sg2h2', who: 'hala', cam: () => cam(at(-0.5, 0.62, 1.75), face(), 32, 10) },
    { dur: 2, line: 'sg2h3', who: 'hala', cam: () => cam(at(0.7, 0.55, 1.55), face(), 30, 10) },
    { dur: 2, line: 'sg2h4', who: 'hala', cam: () => cam(at(-0.9, 0.5, 1.9), face(), 32, 10) },
    { dur: 2, line: 'sg2h5', who: 'hala', cam: k => cam(at(mix(2.4, 1.2, k), 0.9, 2.6), at(0, 0.4, 0), 40, 14) },
    { dur: 2, line: 'sg2h6', who: 'hala', cam: () => cam(at(0.3, 0.60, 1.5), face(), 28, 10) }
  ]; },
  wedding: (V, n) => { const { x, z } = WED, y = V.w.saga.wedY, at = (a, h, b) => new V3(x + a, y + h, z + b); return [
    { dur: 3.4, line: null, cam: k => cam(at(mix(-13, -6, ss(k)), mix(7.5, 3.2, ss(k)), mix(12, 6, ss(k))), at(0, 1.2, -7), 46, 40) },
    { dur: 2, line: 'sg2m1', who: 'mem', cam: k => cam(at(mix(1.9, 1.5, k), 1.55, -7.2), at(-0.1, 1.15, -9.8), 38, 16) },
    { dur: 1.6, line: 'sg2d1', who: 'dam', cam: () => cam(at(-0.6, 1.35, -7.1), at(0.75, 1.2, -9), 30, 12) },
    { dur: 1.8, line: 'sg2g1', who: 'gel', cam: () => cam(at(0.7, 1.35, -7.1), at(-0.75, 1.2, -9), 30, 12) },
    { dur: 2.0, line: 'sg2m2', who: 'mem', cam: k => cam(at(mix(-3, 3, ss(k)), 2.2, -3), at(0, 1.1, -9), 46, 20) },
    { dur: 2.4, line: n === 3 ? 'sg2h11' : n === 2 ? 'sg2h12' : 'sg2h13', who: 'hala', cam: k => cam(at(mix(2.0, 2.6, k), 1.8, -5.6), at(4.6, 1.15, -8.2), 40, 14) }
  ]; },
  crash: V => { const { x, z } = WED, y = V.w.saga.wedY, k1 = V.car('k1'), at = (a, h, b) => new V3(x + a, y + h, z + b); return [
    { dur: 2.0, line: 'sg2k1', who: 'kra', cam: k => { const m = V.man('kra'), f = V.man('fot'), c = m.pos.clone().lerp(f.pos, 0.35); return cam(c.clone().add(new V3(mix(5.2, 4.2, k), 0.35, 0.6)), c.add(new V3(-0.4, 0.25, 0)), 40, 30); } },
    { dur: 2.0, line: 'sg2f1', who: 'fot', cam: k => { const f = V.man('fot'); return cam(f.pos.clone().add(new V3(mix(2.1, 1.9, k), 0.45, 0.75)), f.pos.clone().add(new V3(0, 0.42, 0)), 32, 14); } },
    { dur: 2.0, line: 'sg2h14', who: 'hala', cam: () => { const m = V.man('hala'); return cam(m.pos.clone().add(new V3(-1.3, 0.6, 1.3)), m.pos.clone().add(new V3(0, 0.45, 0)), 30, 12); } }
  ]; },
  key: V => { const m = V.man('mem'), f = () => new V3(S(m.yaw), 0, C(m.yaw)), at = (a, y, b) => m.pos.clone().addScaledVector(f(), b).add(new V3(f().z * -a, y, f().x * a)); return [
    { dur: 2, line: 'sg2m3', who: 'mem', cam: k => cam(at(mix(1.3, 0.8, k), 0.55, 2.3), at(0, 0.32, 0), 36, 12) },
    { dur: 2, line: 'sg2m4', who: 'mem', cam: () => cam(at(-0.5, 0.45, 1.6), at(0, 0.38, 0), 32, 10) },
    { dur: 2, line: 'sg2z5', who: 'zey', cam: k => cam(at(mix(2.6, 3.4, k), 1.6, 5.2), at(0, 0.4, 0), 46, 20) }
  ]; },
  // things that only have to be looked at
  _fx: {
    rope: (ui, v3, fx, vi, name, T) => { const v = ui.veh(vi), q = ui.w.saga.things[name]; if (!v || !q) return; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6).rotateX(H).translate(0, 0, 0.5), std('#d9c9a0', 0.8)), hk = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 18, PI * 1.4), std('#c9ced6', 0.25, 0.9)); m.userData.noBatch = true; ui.w.gfx.scene.add(m, hk); const t0 = performance.now(), f = () => { const k = (performance.now() - t0) / 1000 / T; if (k >= 1 || ui.w !== ui.w.saga.w && false) { m.removeFromParent(); hk.removeFromParent(); return; } v.mesh.updateMatrixWorld(); const a = new V3(-0.6, 1.4, -1.2).applyMatrix4(v.mesh.matrixWorld), b = q.tr.mesh.position.clone(); b.lerpVectors(a, b, cl(k * 3.4)); m.position.copy(a); m.lookAt(b); m.scale.set(1, 1, Math.max(0.05, a.distanceTo(b))); hk.position.copy(b); requestAnimationFrame(f); }; f(); },
    splat: (ui, p, fx, vx, vz) => { ui.c.sfx('splat', p, 0); for (let i = 0; i < 34; i++) { const a = i * 2.4; fx.emit({ p: p.clone(), v: new V3(vx * 0.5 + S(a) * (1 + Math.random() * 3), 1 + Math.random() * 3.5, vz * 0.5 + C(a) * (1 + Math.random() * 3)), life: 1 + Math.random() * 0.5, size: 0.10 + Math.random() * 0.14, g: 11, col: ['#fff6ea', '#ff9db8', '#fff6ea', '#e7b98a'][i % 4], k: 1, al: 1, drag: 0.4 }); } }
  }
};
Object.assign(CUTS, CUTS2, CUTS3); Object.assign(CUTS._fx, FX2, FX3);
void ghost; void mergedMat; void FOES; void D; void bulbs;
