// Things of a house as somebody sees them who is as tall as a thumb (13.0): planks as wide as a road, books like walls, buttons to sit on.
// About twenty times life size, and a little larger where that is more fun.
import R from './vendor/rapier.mjs';
import { THREE, rbox, mulberry } from './gfx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex } from './kit.js';
import { layerMat } from './shade.js';
import { Prints } from './prints.js';
const V3 = THREE.Vector3, M4 = THREE.Matrix4, Q4 = THREE.Quaternion, E3 = THREE.Euler, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, D = R.ColliderDesc, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, UP = new V3(0, 1, 0), ONE = new V3(1, 1, 1);
export const G = (s, o) => Object.assign({ tag: 'ghost', s }, o), HID = { tag: 'hidden', flags: { ghost: 1 } };
export const BRASS = 'plain:#c99a45:0.30:0.75', IRON = 'plain:#3b3a3d:0.45:0.7', STEEL = 'plain:#b9bec6:0.26:0.85', CARD = 'paper:#c49a6a:0.92', PAGE = 'paper:#efe6cf:0.95', LEATHER = 'canvas:#5f3a22:0.6';
export const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

/* ---------------- a painter whose numbers are those of the real thing, k times as large in the world ---------------- */
// t: how much larger the pattern of a surface gets
export function zoom(P, k, t = k * 0.3) {
  const m = new M4().makeScale(k, k, k), T = o => Object.assign({}, o, { s: (o && o.s || 2) * t }), Z = { k, sol: P, get o() { return P.o.clone().multiply(m); }, get room() { return P.room; }, set room(v) { P.room = v; },
    at: (x, y, z, a, fn) => { P.at(x * k, y * k, z * k, a, () => fn(Z)); return Z; }, tilt: (x, y, z, rx, ry, rz, fn) => { P.tilt(x * k, y * k, z * k, rx, ry, rz, () => fn(Z)); return Z; },
    hull: (p, f, mat, o) => P.hull(p.map(q => q.map(v => v * k)), f, mat, T(o)), box: (x, y, z, w, h, d, mat, o) => P.box(x * k, y * k, z * k, w * k, h * k, d * k, mat, T(o)), cyl: (x, y, z, r, h, mat, o) => P.cyl(x * k, y * k, z * k, r * k, h * k, mat, Object.assign(T(o), o && o.r2 != null ? { r2: o.r2 * k } : {}, { seg: Math.max(o && o.seg || 12, 20) })),
    post: (x, y, z, x2, y2, z2, w, mat, o) => P.post(x * k, y * k, z * k, x2 * k, y2 * k, z2 * k, w * k, mat, T(o)), ramp: (x, z0, z1, w, y0, y1, mat, o) => P.ramp(x * k, z0 * k, z1 * k, w * k, y0 * k, y1 * k, mat, Object.assign(T(o), { under: (o && o.under != null ? o.under : 0.3) * k })) }; return Z;
}

let WEB = null; const webTex = () => WEB || (WEB = canvasTex(512, 512, (g, N) => { g.clearRect(0, 0, N, N); const r = mulberry(5), L = [0, 0.16, 0.33, 0.52, 0.7, 0.86, 1].map(k => k * H), q = L.map(() => 0.86 + r() * 0.14); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.7; L.forEach((a, i) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(C(a) * N * q[i], S(a) * N * q[i]); g.stroke(); }); for (let k = 1; k < 15; k++) { const d = k / 15 * N * 0.95; g.strokeStyle = `rgba(255,255,255,${0.30 + r() * 0.35})`; g.lineWidth = 1 + r() * 0.7; for (let i = 0; i < L.length - 1; i++) { if (r() < 0.09) continue; const a = L[i], b = L[i + 1], A = d * Math.min(1, q[i] + 0.05), Z = d * Math.min(1, q[i + 1] + 0.05), m = (a + b) / 2, z = (A + Z) / 2 * 0.86; g.beginPath(); g.moveTo(C(a) * A, S(a) * A); g.quadraticCurveTo(C(m) * z, S(m) * z, C(b) * Z, S(b) * Z); g.stroke(); } } }), WEB.userData.perLevel = false, WEB);

export class Big {
  constructor(B, P, seed = 7) { this.B = B; this.P = P; this.r = mulberry(seed); this.pr = new Prints(B); this.cloths = new Map(); this.webs = []; this.glass = []; this.bulbs = []; }
  pick(L) { return L[Math.floor(this.r() * L.length)]; }
  at(x, y, z, a, fn) { this.P.at(x, y, z, a, fn); return this; }
  // where something in the frame of the painter is in the world
  m(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, k = 1) { return this.P.o.clone().multiply(new M4().compose(new V3(x, y, z), new Q4().setFromEuler(new E3(rx, ry, rz)), new V3(k, k, k))); }
  // a smooth thing, and something in its way
  put(g, mat, x, y, z, rx, ry, rz, sx = 1, sy = sx, sz = sx) { const o = new THREE.Mesh(g, typeof mat === 'string' ? this.B.M.get(mat) : mat); this.P.o.clone().multiply(new M4().compose(new V3(x, y, z), new Q4().setFromEuler(new E3(rx || 0, ry || 0, rz || 0)), new V3(sx, sy, sz))).decompose(o.position, o.quaternion, o.scale); o.castShadow = o.receiveShadow = true; this.B.root.add(o); return o; }
  col(d, x, y, z, rx = 0, ry = 0, rz = 0) { const p = new V3(), q = new Q4(), s = new V3(); this.m(x, y, z, rx, ry, rz).decompose(p, q, s); return this.B.staticCol(d, p.x, p.y, p.z, { x: q.x, y: q.y, z: q.z, w: q.w }); }
  paper(k, x, y, z, rx, ry, rz, w, h, o) { this.pr.flat(k, this.m(x, y, z, rx, ry, rz), w, h, o); }
  finish() { this.pr.finish(); for (const [c, L] of this.cloths) { const m = new THREE.Mesh(mergeGeometries(L), layerMat('canvas', { color: c, rough: 0.95, k: 0.42, side: THREE.DoubleSide, key: 'bg' + c })); m.castShadow = m.receiveShadow = true; m.userData.noBatch = true; this.B.root.add(m); this.B.gfx.still(m); }
    if (this.webs.length) { const m = new THREE.Mesh(mergeGeometries(this.webs), new THREE.MeshStandardMaterial({ map: webTex(), color: '#e8e2d8', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, roughness: 1 })); m.userData.noBatch = true; m.renderOrder = 4; this.B.root.add(m); }
    if (this.glass.length) { const m = new THREE.Mesh(mergeGeometries(this.glass), new THREE.MeshStandardMaterial({ color: '#dff0ee', transparent: true, opacity: 0.20, roughness: 0.05, metalness: 0.15, envMapIntensity: 2.6, side: THREE.DoubleSide, depthWrite: false })); m.userData.noBatch = true; m.renderOrder = 5; this.B.root.add(m); }
    if (this.bulbs.length) { const L = this.bulbs, m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10).scale(1, 1.7, 1), new THREE.MeshStandardMaterial({ roughness: 0.25, emissive: '#ffffff', emissiveIntensity: 0 }), L.length), X = new M4(), c = new THREE.Color(); L.forEach((e, i) => { m.setMatrixAt(i, X.compose(new V3(e[0], e[1], e[2]), new Q4(), new V3(e[3], e[3], e[3]))); m.setColorAt(i, c.set(e[4])); }); m.userData.noBatch = true; m.castShadow = true; m.computeBoundingSphere(); this.B.root.add(m); this.lights = m; } }

  /* ---------- floors ---------- */
  // a board of a floor or a roof: long side along z. tone: colour of the wood
  board(x, y, z, w, h, l, tone, o = {}) { this.P.box(x, y - h / 2, z, w, h, l, 'veneer:' + tone + ':' + (o.r || 0.66), Object.assign({ s: o.s || 4.2, along: true }, o.g || {})); }
  // boards between x0..x1, z0..z1: each row has joints of its own
  floor(x0, x1, z0, z1, y, tones, o = {}) {
    const w = o.w || 3.2, L = o.l || 38, n = Math.round((x1 - x0) / w), ww = (x1 - x0) / n, gap = 0.07;
    this.P.box((x0 + x1) / 2, y - 1.5, (z0 + z1) / 2, x1 - x0, 1.0, z1 - z0, 'plain:#1c130d:1', G(6));
    for (let i = 0; i < n; i++) { let z = z0, first = this.r() * L * 0.8 + 6; while (z < z1 - 0.5) { let e = Math.min(z1, z + first); if (z1 - e < 5) e = z1; first = L * (0.75 + this.r() * 0.5); const X = x0 + (i + 0.5) * ww, t = shade(this.pick(tones), 0.86 + this.r() * 0.26); this.board(X, y, (z + e) / 2, ww - gap, 1.0, e - z - gap, t); for (const q of [z + 1.1, e - 1.1]) for (const s of [-1, 1]) this.P.cyl(X + s * ww * 0.3, y + 0.03, q, 0.16, 0.04, IRON, G(1, { seg: 10 })); z = e; } }
  }

  /* ---------- sticks and strings ---------- */
  // something round between two points
  rod(a, b, r, mat, o = {}) { const A = new V3(...a), Z = new V3(...b), d = Z.clone().sub(A), L = d.length(), e = new E3().setFromQuaternion(new Q4().setFromUnitVectors(UP, d.normalize())); this.P.tilt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, e.x, e.y, e.z, () => this.P.cyl(0, 0, 0, r, L, mat, Object.assign({ seg: 12 }, o))); return this; }
  pencil(a, b, c = '#e0a02e', r = 0.24) { const A = new V3(...a), Z = new V3(...b), d = Z.clone().sub(A), L = d.length(), at = k => A.clone().lerp(Z, k / L).toArray(), W = 'plain:#d9b382:0.8'; this.rod(at(1.05), at(L - 0.9), r, 'plain:' + c + ':0.38', { seg: 6 }); this.rod(at(0.62), at(1.08), r * 1.02, BRASS, G(1, { seg: 16 })); this.rod(at(0), at(0.64), r * 0.98, 'plain:#d98a90:0.9', { seg: 16 }); this.rod(at(L - 0.92), at(L - 0.25), r * 0.99, W, G(1, { seg: 12, r2: r * 0.34 })); this.rod(at(L - 0.27), at(L), r * 0.34, 'plain:#2a2a2e:0.5', G(1, { seg: 8, r2: 0.02 })); return this; }
  // a tube along points; col: something you can walk on or hold
  cable(pts, r, mat, col, n) { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'centripetal'), N = n || pts.length * 8; this.put(new THREE.TubeGeometry(c, N, r, 8), mat, 0, 0, 0); if (col) { const L = c.getSpacedPoints(Math.max(2, Math.round(c.getLength() / 2.2))); for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], d = b.clone().sub(a), l = d.length(), q = new Q4().setFromUnitVectors(UP, d.normalize()), p = new V3(), pq = new Q4(), s = new V3(); this.P.o.clone().multiply(new M4().compose(a.clone().add(b).multiplyScalar(0.5), q, ONE)).decompose(p, pq, s); this.B.staticCol(D.capsule(l / 2, r), p.x, p.y, p.z, pq); } } return c; }
  // little lamps hanging on a cable
  lampsOn(c, n, cols, r = 0.24) { for (let i = 0; i < n; i++) { const p = c.getPointAt((i + 0.5) / n).applyMatrix4(this.P.o); this.bulbs.push([p.x, p.y - r * 1.9, p.z, r, cols[i % cols.length]]); } return this; }

  /* ---------- paper ---------- */
  // lies there, w wide (x), d deep (z), t thick; y is the table it lies on. pr: what is on the cover
  book(x, y, z, a, w, d, t, c, pr, o = {}) {
    const P = this.P, cv = 'canvas:' + c + ':0.7', e = Math.min(0.14, t * 0.14), dk = shade(c, 0.72); P.at(x, y, z, a, () => {
      P.box(0, e / 2, 0, w, e, d, cv, { s: 3 }); P.box(0, t - e / 2, 0, w, e, d, cv, { s: 3 }); P.box(0.10, t / 2, 0, w - 0.34, t - e * 2, d - 0.36, PAGE, { s: 1 }); P.box(-w / 2 + 0.07, t / 2, 0, 0.16, t, d, cv, G(3)); for (const s of [-0.34, -0.20, 0.22, 0.36]) P.box(-w / 2 - 0.02, t / 2, s * d, 0.03, t * 0.96, 0.10, s === 0.22 ? 'plain:' + dk + ':0.6' : BRASS, G(1));
      if (o.lines !== false) for (let i = 1; i < Math.min(7, t / 0.12); i++) for (const s of [-1, 1]) P.box(0.1, e + (t - 2 * e) * i / Math.min(7, t / 0.12), s * (d / 2 - 0.175), w - 0.4, 0.012, 0.012, 'plain:#cbbd98:1', G(1));
      if (pr) this.paper(pr, 0.06, t + 0.012, 0, -H, 0, 0, w - 0.34, d - 0.30); }); return this;
  }
  // books on top of each other, each a little askew
  stack(x, y, z, a, L) { for (const [w, d, t, c, pr, da = 0] of L) { this.book(x, y, z, a + da, w, d, t, c, pr); y += t; } return y; }
  playing(k, x, y, z, rx, ry, rz, s = 1) { this.P.tilt(x, y, z, rx, ry, rz, () => { this.P.box(0, 0, 0, 2.5 * s, 3.6 * s, 0.05, 'plain:#f6f1e4:0.5', {}); this.paper(k, 0, 0, 0.032, 0, 0, 0, 2.44 * s, 3.54 * s); this.paper('cb', 0, 0, -0.032, 0, PI, 0, 2.44 * s, 3.54 * s); }); return this; }
  // a box of cardboard. o.open: flaps up and out; o.pr: written on the front (+z); o.side: on the right
  carton(x, y, z, a, w, h, d, o = {}) {
    const P = this.P, t = 0.22, M = 'paper:' + (o.c || this.pick(['#c89f6f', '#bf9566', '#cfa878'])) + ':0.92', q = { s: 5 }; P.at(x, y, z, a, () => {
      if (o.open) { P.box(0, t / 2, 0, w, t, d, M, q); for (const s of [-1, 1]) { P.box(s * (w / 2 - t / 2), h / 2, 0, t, h, d, M, q); P.box(0, h / 2, s * (d / 2 - t / 2), w - t * 2, h, t, M, q); }
        const fl = o.flaps ?? 1.1; for (const s of [-1, 1]) { P.tilt(s * w / 2, h, 0, 0, 0, -s * fl, () => P.box(s * w * 0.23, 0.02, 0, w * 0.46, 0.14, d - 0.1, M, q)); P.tilt(0, h, s * d / 2, s * (fl + 0.35), 0, 0, () => P.box(0, 0.02, s * d * 0.23, w - 0.1, 0.14, d * 0.46, M, q)); } }
      else { P.box(0, h / 2, 0, w, h, d, M, q); P.box(0, h + 0.012, 0, 0.05, 0.03, d - 0.1, 'plain:#6b4c2e:1', G(1)); P.box(0, h + 0.02, 0, 1.5, 0.03, d + 0.03, 'plain:#d8b98a:0.30', G(2)); for (const s of [-1, 1]) P.box(0, h * 0.86, s * (d / 2 + 0.012), 1.5, h * 0.28, 0.03, 'plain:#d8b98a:0.30', G(2)); }
      if (o.pr) this.paper(o.pr, 0, h * (o.py ?? 0.46), d / 2 + 0.03, 0, 0, 0, Math.min(w * 0.72, h * 0.9), Math.min(w * 0.72, h * 0.9) * 0.667); if (o.side) this.paper(o.side, w / 2 + 0.03, h * 0.5, 0, 0, H, 0, Math.min(d, h) * 0.5, Math.min(d, h) * 0.5); if (o.left) this.paper(o.left, -w / 2 - 0.03, h * 0.5, 0, 0, -H, 0, Math.min(d, h) * 0.5, Math.min(d, h) * 0.5); }); return this;
  }

  /* ---------- small change ---------- */
  block(x, y, z, s, a, L = ['la', 'lb', 'lc', 'lg'], o = {}) { const P = this.P; P.at(x, y + s / 2, z, a, () => { P.box(0, 0, 0, s, s, s, 'veneer:#e3c591:0.6', Object.assign({ s: 2.4 }, o)); const h = s / 2 + 0.006, q = s * 0.94; this.paper(L[0], 0, 0, h, 0, 0, 0, q, q); this.paper(L[1 % L.length], h, 0, 0, 0, H, 0, q, q); this.paper(L[2 % L.length], 0, 0, -h, 0, PI, 0, q, q); this.paper(L[3 % L.length], -h, 0, 0, 0, -H, 0, q, q); this.paper(L[1 % L.length], 0, h, 0, -H, 0, 0, q, q); }); return this; }
  die(x, y, z, s, rx, ry, rz) { this.P.tilt(x, y, z, rx, ry, rz, () => { this.P.box(0, 0, 0, s, s, s, 'plain:#f4efe2:0.35', {}); const h = s / 2 + 0.005, q = s * 0.93; [['pip1', 0, 0, h, 0, 0], ['pip6', 0, 0, -h, 0, PI], ['pip2', h, 0, 0, 0, H], ['pip5', -h, 0, 0, 0, -H], ['pip3', 0, h, 0, -H, 0], ['pip4', 0, -h, 0, H, 0]].forEach(([k, X, Y, Z, a, b]) => this.paper(k, X, Y, Z, a, b, 0, q, q)); }); return this; }
  coin(x, y, z, r = 0.8, rx = 0, rz = 0, c = '#c79a3f') { this.P.tilt(x, y, z, rx, 0, rz, () => { this.P.cyl(0, 0, 0, r, 0.13, 'plain:' + c + ':0.32:0.8', { seg: 28 }); this.put(new THREE.TorusGeometry(r - 0.06, 0.05, 6, 32), 'plain:' + c + ':0.3:0.85', 0, 0.07, 0, H); for (let i = 0; i < 5; i++) this.P.box(C(i * 1.257) * r * 0.36, 0.075, S(i * 1.257) * r * 0.36, r * 0.24, 0.03, r * 0.24, 'plain:' + shade(c, 1.15) + ':0.3:0.8', G(1)); }); return this; }
  button(x, y, z, r, c, rx = 0, rz = 0, o = {}) { this.P.tilt(x, y, z, rx, 0, rz, () => { const h = r * 0.24; this.P.cyl(0, 0, 0, r, h, 'plain:' + c + ':0.28', Object.assign({ seg: 28, r2: r * 0.96 }, o)); this.put(new THREE.TorusGeometry(r * 0.86, h * 0.42, 8, 34), 'plain:' + c + ':0.25', 0, h * 0.5, 0, H); for (const [u, v] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) this.P.cyl(u * r * 0.2, h * 0.52, v * r * 0.2, r * 0.095, 0.02, 'plain:#2a1c16:1', G(1, { seg: 12 })); }); return this; }
  spool(x, y, z, s, c, lie = 0, a = 0) { const P = this.P; P.tilt(x, y + (lie ? s * 0.52 : s * 0.8), z, 0, a, lie ? H : 0, () => { for (const k of [-1, 1]) { P.cyl(0, k * s * 0.7, 0, s * 0.52, s * 0.18, 'veneer:#d9b27a:0.55', { seg: 24, r2: k > 0 ? s * 0.44 : s * 0.52 }); P.cyl(0, k * s * 0.80, 0, s * 0.14, 0.02, 'plain:#3a2614:1', G(1, { seg: 14 })); } P.cyl(0, 0, 0, s * 0.40, s * 1.24, 'canvas:' + c + ':0.8', { seg: 24, s: 1 }); for (let i = 0; i < 7; i++) this.put(new THREE.TorusGeometry(s * 0.405, s * 0.028, 5, 28), 'plain:' + shade(c, i % 2 ? 0.8 : 1.12) + ':0.8', 0, (i - 3) * s * 0.17, 0, H, 0, 0); }); return this; }
  marble(x, y, z, r, c) { const g = new THREE.SphereGeometry(r, 24, 18); this.put(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.72, envMapIntensity: 2 }), x, y + r, z); this.put(new THREE.TorusKnotGeometry(r * 0.42, r * 0.13, 40, 8, 1, 2), 'plain:' + shade(c, 1.6) + ':0.4', x, y + r, z, 0.7, 0.4, 0.2); this.col(D.ball(r), x, y + r, z); return this; }
  bauble(x, y, z, r, c) { this.put(new THREE.SphereGeometry(r, 32, 22), new THREE.MeshStandardMaterial({ color: c, roughness: 0.10, metalness: 0.75, envMapIntensity: 1.6 }), x, y, z); this.P.cyl(x, y + r * 1.02, z, r * 0.17, r * 0.22, BRASS, G(1, { seg: 14 })); this.put(new THREE.TorusGeometry(r * 0.12, r * 0.026, 6, 16), 'plain:#c99a45:0.3:0.8', x, y + r * 1.22, z); this.col(D.ball(r), x, y, z); return this; }
  screw(x, y, z, l, rx, ry, rz, r = 0.2) { this.P.tilt(x, y, z, rx, ry, rz, () => { this.P.cyl(0, l / 2, 0, r * 2, r * 0.9, STEEL, { seg: 20, r2: r * 1.5 }); this.P.box(0, l / 2 + r * 0.42, 0, r * 3.0, r * 0.12, r * 0.45, 'plain:#3b3a3d:0.6:0.5', G(1)); this.P.cyl(0, -0.05, 0, r * 0.8, l, STEEL, { seg: 14, r2: r }); for (let i = 0; i < l / (r * 0.62) - 2; i++) this.put(new THREE.TorusGeometry(r * 0.98, r * 0.16, 5, 16), 'plain:#a9aeb6:0.3:0.85', 0, l / 2 - r * 1.2 - i * r * 0.62, 0, H + 0.12); }); return this; }
  match(x, y, z, a, l = 2.6, burnt = 0) { this.P.at(x, y + 0.11, z, a, () => { this.P.box(0, 0, 0, 0.2, 0.2, l, 'veneer:#ecd2a0:0.7', { s: 1.5 }); this.put(new THREE.SphereGeometry(0.19, 14, 10), burnt ? 'plain:#1f1a18:0.9' : 'plain:#a5281f:0.75', 0, 0, l / 2 + 0.05, 0, 0, 0, 0.8, 0.8, 1.25); }); return this; }
  matchbox(x, y, z, a, s = 1, out = 0) { const P = this.P, w = 5.4 * s, h = 1.5 * s, d = 3.6 * s; P.at(x, y, z, a, () => { P.box(0, h / 2, 0, w, h, d, 'paper:#b8302a:0.8', { s: 3 }); this.paper('match', 0, h + 0.012, 0, -H, 0, 0, w * 0.985, d * 0.985); for (const q of [-1, 1]) P.box(0, h / 2, q * (d / 2 + 0.008), w * 0.94, h * 0.7, 0.02, 'plain:#3a2a26:0.95', G(1)); if (out) { P.box(w / 2 + out / 2, h * 0.45, 0, out, h * 0.10, d * 0.9, 'paper:#e3d3ae:0.9', {}); for (const q of [-1, 1]) P.box(w / 2 + out / 2, h * 0.45, q * d * 0.44, out, h * 0.72, 0.10 * s, 'paper:#e3d3ae:0.9', {}); P.box(w / 2 + out, h * 0.45, 0, 0.1 * s, h * 0.72, d * 0.9, 'paper:#e3d3ae:0.9', {}); } }); return this; }

  /* ---------- tin and glass ---------- */
  tin(x, y, z, r, h, pr, o = {}) { const P = this.P; P.cyl(x, y + h / 2, z, r, h, 'plain:' + (o.c || '#1c4f38') + ':0.35:0.5', { seg: 32 }); if (pr) this.pr.round(pr, this.m(x, y + h * 0.5, z), r + 0.012, h * 0.86); for (const q of [0.05, h - 0.05]) this.put(new THREE.TorusGeometry(r, 0.07, 6, 40), 'plain:#c9ced3:0.25:0.8', x, y + q, z, H); P.cyl(x, y + h + 0.02, z, r * 0.93, 0.05, 'plain:#c9ced3:0.28:0.8', { seg: 32 }); return this; }
  jar(x, y, z, r, h, o = {}) { const L = [[0, 0.04], [r * 0.86, 0.02], [r, 0.12 * r], [r, h * 0.78], [r * 0.80, h * 0.90], [r * 0.80, h]].map(p => new THREE.Vector2(...p)); this.glass.push(new THREE.LatheGeometry(L, 36).applyMatrix4(this.m(x, y, z)).toNonIndexed()); if (o.lid !== false) { this.P.cyl(x, y + h + 0.05, z, r * 0.86, h * 0.13, 'plain:' + (o.lid || '#b8862f') + ':0.35:0.6', { seg: 32 }); } if (!o.free) this.col(D.cylinder(h / 2, r), x, y + h / 2, z); return this; }
  /* ---------- luggage: lies on its side, w along x, d along z ---------- */
  suitcase(x, y, z, a, w, h, d, c, o = {}) {
    const P = this.P, M = (o.m || 'canvas') + ':' + c + ':0.75', TR = o.trim || LEATHER, q = { s: 4 }, st = o.st || []; P.at(x, y, z, a, () => {
      if (!o.open) { P.box(0, h / 2, 0, w, h, d, M, q); P.box(0, h * 0.56, 0, w + 0.06, 0.16, d + 0.06, 'plain:#d9b46a:0.35:0.6', G(1)); }
      const top = o.open ? null : h; for (const s of [-1, 1]) for (const t of [-1, 1]) for (const v of top == null ? [0.5] : [0.5, h - 0.5]) P.box(s * (w / 2 - 0.62), v, t * (d / 2 - 0.62), 1.4, 1.12, 1.4, TR, G(2)); 
      if (top != null) for (const s of [-0.28, 0.28]) { P.box(s * w, h / 2, 0, 1.25, h + 0.14, d + 0.14, TR, G(2)); P.box(s * w, h * 0.5, d / 2 + 0.12, 1.9, 1.5, 0.16, BRASS, G(1)); P.box(s * w, h * 0.5, d / 2 + 0.17, 1.1, 0.8, 0.16, TR, G(1)); }
      // the handle and the locks
      for (const s of [-1, 1]) { P.box(s * w * 0.14, h * 0.52, d / 2 + 0.08, 1.4, 1.1, 0.18, BRASS, G(1)); P.cyl(s * w * 0.075, h * 0.5, d / 2 + 0.32, 0.30, 0.5, BRASS, G(1, { seg: 14 })); } this.put(new THREE.TorusGeometry(w * 0.075, 0.34, 10, 26, PI), 'canvas:#4a2c1a:0.55', 0, h * 0.5, d / 2 + 0.34, H * 0.92, 0, 0, 1, 1.15, 1);
      st.forEach(([k, X, Z, r = 0, s = 3.6]) => this.paper(k, X, (top ?? h) + 0.012, Z, -H, 0, r, s, k[0] === 's' && k[1] === 't' ? s : s * 0.66)); }); return this;
  }
  /* ---------- cloth ---------- */
  sew(c, g) { g.applyMatrix4(this.P.o); if (!this.cloths.has(c)) this.cloths.set(c, []); this.cloths.get(c).push(g.index ? g.toNonIndexed() : g); return g; }
  // a sheet over something: w x d on the floor, h high. what is under it one can only guess
  sheet(x, y, z, a, w, h, d, c = '#e6ddcc', seed = 1, bump) { const N = 64, K = 18, P = [], I = [], r = mulberry(seed), f1 = 7 + Math.floor(r() * 4), f2 = 15 + Math.floor(r() * 6), p1 = r() * 6, p2 = r() * 6; const pt = (u, v) => { const an = u * PI * 2, cs = C(an), sn = S(an), e = 0.32, sx = Math.sign(cs) * Math.abs(cs) ** e, sz = Math.sign(sn) * Math.abs(sn) ** e, dn = cl((v - 0.42) / 0.58), top = cl(v / 0.42), q = top ** 0.75 * (1 + dn * 0.10), fold = dn * (0.045 * S(an * f1 + p1) + 0.03 * S(an * f2 + p2 + dn * 2)), k = q + fold, X = sx * w / 2 * k, Z = sz * d / 2 * k; let Y = h * (1 - dn ** 1.15) - (v < 0.42 ? 0 : 0); if (bump) Y += bump(X, Z) * (1 - dn); Y += (1 - dn) * 0.10 * S(X * 0.9 + p1) * S(Z * 0.8 + p2); return [X, Math.max(0.04 + r() * 0, Y), Z]; }; for (let j = 0; j <= K; j++) for (let i = 0; i <= N; i++) P.push(...pt(i / N, j / K)); for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i, t = q + N + 1; I.push(q, q + 1, t, q + 1, t + 1, t); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const uv = []; for (let i = 0; i < P.length; i += 3) uv.push((P[i] + P[i + 1] * 0.7) * 0.5, (P[i + 2] + P[i + 1] * 0.7) * 0.5); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals(); this.P.at(x, y, z, a, () => { this.sew(c, g); this.P.box(0, h / 2 - 0.1, 0, w * 0.92, h - 0.2, d * 0.92, 'plain', HID); }); return this; }
  // cobwebs: a quarter of a wheel in the corner of two directions
  web(x, y, z, u, v, s) { const g = new THREE.PlaneGeometry(1, 1), p = g.attributes.position, U = new V3(...u).normalize(), W = new V3(...v).normalize(), o = new V3(x, y, z); for (let i = 0; i < 4; i++) { const a = p.getX(i) + 0.5, b = p.getY(i) + 0.5, q = o.clone().addScaledVector(U, a * s).addScaledVector(W, b * s); p.setXYZ(i, q.x, q.y, q.z); g.attributes.uv.setXY(i, a, 1 - b); } g.computeVertexNormals(); this.webs.push(g.applyMatrix4(this.P.o)); return this; }
}
void cl; void mix; void rbox; void STEEL; void CARD;
