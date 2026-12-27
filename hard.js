// The hard way out (13.0): before the picture of the next level comes a parkour that wants to be learned. Every piece of it works
// differently, no level has the same ones, and a flag only stands after every second piece.
import { THREE } from './gfx.js';
import R from './vendor/rapier.mjs';
import { plainW } from './arenas.js';
import { fuse } from './gadgets.js';
import { live } from './kit.js';
const PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, V3 = THREE.Vector3, Q = THREE.Quaternion, E = THREE.Euler, D = R.ColliderDesc, GW = 0x0001ffff, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = k => k * k * (3 - 2 * k), mod = (a, b) => ((a % b) + b) % b;

/* ---------------- what it is made of ---------------- */
const STEEL = 'metal:#9aa4b4:0.38:0.75', DARK = 'plain:#39415a:0.45:0.3', GHOST = { tag: 'ghost' };
export const LOOKS = {
  farm: { deck: 'wood:#d8a672', trim: 'plain:#fff6ea:0.8', post: 'wood:#a87850', hot: 'plain:#e8604a:0.45', body: 'wood:#c08a5c' },
  toys: { deck: 'plain:#ffd35a:0.3', trim: 'plain:#ffffff:0.35', post: 'plain:#4f9dff:0.3', hot: 'plain:#ff5a5f:0.3', body: 'plain:#5fc98a:0.3' },
  rail: { deck: 'metal:#b8bfca:0.45:0.6', trim: 'plain:#ffcf4a:0.5', post: 'plain:#4b5160:0.45:0.5', hot: 'plain:#ffb02e:0.4', body: 'plain:#7a8494:0.45:0.4' },
  leaf: { deck: 'wood:#c99a66', trim: 'plain:#8fc06a:0.7', post: 'bark:#b8926c', hot: 'plain:#f0803c:0.5', body: 'wood:#b07a4c' },
  castle: { deck: 'stone:#d9cfbe', trim: 'plain:#c8454a:0.7', post: 'stone:#b8ac98', hot: 'plain:#e8b54a:0.32:0.65', body: 'stone:#a89c88' },
  temple: { deck: 'stone:#cfc3a0', trim: 'plain:#e3b04f:0.35:0.6', post: 'stone:#a89a78', hot: 'plain:#38b8a0:0.4', body: 'stone:#8f8468' },
  storm: { deck: 'metal:#8a95a8:0.4:0.6', trim: 'plain:#59d0ff:0.3:0:1.2', post: 'plain:#3a4358:0.5:0.4', hot: 'plain:#ff5a6a:0.35', body: 'plain:#566078:0.45:0.4' },
  candy: { deck: 'plain:#ff9fc0:0.35', trim: 'plain:#fffaf0:0.4', post: 'plain:#7fd0ff:0.35', hot: 'plain:#ffcf3a:0.35', body: 'plain:#b48cff:0.35' },
  ice: { deck: 'plain:#d6ecfb:0.2', trim: 'plain:#ffffff:0.35', post: 'plain:#8fb8dc:0.3', hot: 'plain:#ff7a5a:0.4', body: 'plain:#a8d0ee:0.2' },
  lava: { deck: 'stone:#8a7a78', trim: 'plain:#ff8a3a:0.4:0:1.4', post: 'stone:#5f5256', hot: 'plain:#ffb02e:0.4:0:0.8', body: 'stone:#6f6264' },
  moon: { deck: 'plain:#e4e9f2:0.4:0.2', trim: 'plain:#59b0ff:0.3:0:1.6', post: 'plain:#8a92a0:0.45:0.5', hot: 'plain:#ff6a4a:0.4', body: 'plain:#c2cad8:0.4:0.3' },
  brass: { deck: 'plain:#c99a52:0.35:0.6', trim: 'plain:#f0d49a:0.4:0.4', post: 'plain:#8a6432:0.45:0.6', hot: 'plain:#c8454a:0.4', body: 'plain:#a87a3a:0.35:0.7' },
  house: { deck: 'wood:#c08a55:0.42', trim: 'plain:#f7f3ea:0.6', post: 'marble:#efe6d6:0.35', hot: 'plain:#d6554a:0.45', body: 'wood:#8a5b36:0.5' },
  museum: { deck: 'marble:#f1ece2:0.35', trim: 'plain:#e3b04f:0.3:0.7', post: 'marble:#d9cdbb:0.35', hot: 'plain:#2f6f8f:0.4', body: 'marble:#b9ab97:0.4' },
  ship: { deck: 'wood:#b88455', trim: 'plain:#e3b04f:0.35:0.6', post: 'wood:#7c5434', hot: 'plain:#c8454a:0.5', body: 'wood:#8f6440' }
};

/* ---------------- a run: one piece after the other, x to the right, z ahead ---------------- */
export class Run {
  constructor(B, P, x, y, z, yaw, look, floor) { Object.assign(this, { B, P, yaw, look: LOOKS[look] || LOOKS.farm, c: C(yaw), s: S(yaw), o: [x, y, z], floor, qy: new Q().setFromAxisAngle(new V3(0, 1, 0), yaw), way: [] }); }
  w(x, y, z) { const [a, b, c] = this.o; return [a + x * this.c + z * this.s, b + y, c - x * this.s + z * this.c]; }
  // where a player is, seen from the piece that starts at o
  loc(p, o) { const c = p.cur.p, dx = c.x - o[0], dz = c.z - o[2]; return [dx * this.c - dz * this.s, c.y - o[1], dx * this.s + dz * this.c]; }
  still(fn) { const [a, b, c] = this.o; this.P.at(a, b, c, this.yaw, fn); }
  // something that moves: at(t, m, dt) fills m = { x, y, z, rx, ry, rz } (from where it was built). Everybody's screen works it out from the
  // time alone, so nothing of it goes over the network - except with o.state, when it depends on who stands on it. o.show: only to look at
  moving(x, y, z, fn, at, o = {}) {
    const B = this.B, [a, b, c] = this.w(x, y, z), cs = this.c, sn = this.s, qy = this.qy.clone(), e = new E(0, 0, 0, 'YXZ'), zero = () => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }), m = zero(), seen = zero(), put = (m, p, q) => { p.set(a + m.x * cs + m.z * sn, b + m.y, c - m.x * sn + m.z * cs); q.setFromEuler(e.set(m.rx, m.ry, m.rz)).premultiply(qy); };
    if (o.show) { const g = new THREE.Group(); g.add(fuse(fn).mesh()); live(g); B.root.add(g); B.anim.push((t, dt) => { at(t, m, dt || 0.016); put(m, g.position, g.quaternion); }); return { m }; }
    const q = B.solid(a, b, c, fn, { yaw: this.yaw }), p = new V3(), k = new Q(); if (o.nograb) B.meta.set(q.b.handle, Object.assign(B.meta.get(q.b.handle) || {}, { nograb: true }));
    if (!o.state) { B.sync.splice(B.sync.indexOf(q), 1); B.anim.push((t, dt) => { at(t, seen, dt || 0.016); put(seen, q.g.position, q.g.quaternion); }); }
    const d = { kind: 'hard', q, m, step: dt => { at(B.time, m, dt); put(m, p, k); q.b.setNextKinematicTranslation(p); q.b.setNextKinematicRotation(k); } }; B.devices.push(d); return d;
  }
  // whoever touches something that hits
  hit(test, pow, up, fl, sound) { const B = this.B, o = this.o.slice(); B.devices.push({ kind: 'hardhit', step: () => { for (const p of B.players) { if (p.flop > 0 || p.seat || (p.hardT || 0) > B.time) continue; const l = this.loc(p, o), h = test(l, p); if (!h) continue; p.hardT = B.time + 0.9; const [hx, hz] = h, L = Math.hypot(hx, hz) || 1; if (p.shove((hx * this.c + hz * this.s) / L, (-hx * this.s + hz * this.c) / L, pow, up, fl, null)) B.ev('smack', p.cur.p, p.slot, 2); } } }); }
  // legs down into the clouds, so that it does not hang in the air
  legs(x, z, w = 0.8, y = -0.4, deep = 13) { const L = this.look; this.still(P => { for (const q of [-1, 1]) { P.box(x + q * w, y - deep / 2, z, 0.2, deep, 0.2, L.post); } for (let i = 0; i < 4; i++) { const h = y - 1.4 - i * 3; P.box(x, h, z, w * 2, 0.14, 0.14, L.post, GHOST); P.post(x - w, h - 0.1, z, x + w, h - 2.9, z, 0.09, STEEL, GHOST); } }); }
  // the piece is over: the next one starts here
  next(z, y = 0) { this.o = this.w(0, y, z); }
  // a place to stand
  pad(cp, o = {}) {
    const L = this.look, w = o.w || 4.6, d = o.d || 3.6; this.still(P => { P.box(0, -0.2, d / 2, w, 0.4, d, L.deck); P.box(0, -0.46, d / 2, w - 0.5, 0.16, d - 0.4, L.body); for (const q of [-1, 1]) { P.box(q * (w / 2 - 0.09), 0.04, d / 2, 0.18, 0.12, d, L.trim); for (const z of [0.25, d - 0.25]) { P.box(q * (w / 2 - 0.12), 0.5, z, 0.2, 1, 0.2, L.post); P.box(q * (w / 2 - 0.12), 1.06, z, 0.28, 0.12, 0.28, L.hot, GHOST); } P.box(q * (w / 2 - 0.12), 0.78, d / 2, 0.1, 0.1, d - 0.5, L.trim, GHOST); } }); this.legs(0, d / 2, w / 2 - 0.5);
    if (cp !== undefined) { const [x, y, z] = this.w(0, 0, d / 2); this.B.checkpoint(x, y, z, cp, { w: w + 0.6, d: d + 0.6, yaw: this.yaw, flag: (([a, , c]) => [a, c])(this.w(w / 2 - 0.5, 0, d - 0.5)) }); } this.go(0, d - 0.7); this.next(d);
  }
  // for the tests only: how somebody gets through
  go(x, z, o) { if (globalThis.PKT) this.way.push(Object.assign({ p: this.w(x, 0, z), x, z, o: this.o.slice(), yaw: this.yaw, piece: this.piece }, o)); }
}

/* ---------------- the pieces ---------------- */
const PIECES = {
  // saw blades run from side to side in their slots
  saws(r) {
    const L = r.look, n = 4, T = 2.35; r.still(P => { P.box(0, -0.18, 6.6, 2.9, 0.36, 13.2, L.deck); for (const q of [-1, 1]) P.box(q * 1.36, -0.1, 6.6, 0.18, 0.3, 13.2, L.trim); for (let i = 0; i < n; i++) { P.box(0, 0.003, 2.4 + i * 2.8, 5.0, 0.01, 0.2, 'plain:#15181f:0.6', GHOST); for (const q of [-1, 1]) { P.box(q * 2.2, -0.24, 2.4 + i * 2.8, 1.6, 0.3, 0.7, L.body); P.box(q * 2.95, 0.02, 2.4 + i * 2.8, 0.24, 0.5, 0.8, L.hot); } } }); r.legs(0, 2.4, 1.1); r.legs(0, 10.8, 1.1);
    const X = (i, t) => S(t * 2 * PI / T + i * 2.1) * 1.75, o = r.o.slice(), Z = i => 2.4 + i * 2.8;
    for (let i = 0; i < n; i++) r.moving(0, 0.12, Z(i), b => { b.tilt(0, 0, 0, H, 0, 0, () => { b.cyl(0, 0, 0, 1.0, 0.05, 'metal:#c8d0dc:0.22:0.9', { seg: 28, tag: 'ghost' }); b.cyl(0, 0, 0, 0.3, 0.12, L.hot, { seg: 16, tag: 'ghost' }); }); for (let k = 0; k < 14; k++) { const a = k / 14 * PI * 2; b.tilt(C(a) * 1.02, S(a) * 1.02, 0, 0, 0, a + 0.5, () => b.box(0, 0, 0, 0.2, 0.1, 0.05, 'metal:#e6ebf2:0.2:0.9', GHOST)); } }, (t, m) => { m.x = X(i, t); m.rz = -t * 11; }, { nograb: true });
    r.hit(([x, y, z]) => { for (let i = 0; i < n; i++) { const dx = x - X(i, r.B.time); if (Math.abs(z - Z(i)) < 0.36 && Math.hypot(dx, y - 0.12) < 1.22) return [Math.sign(dx) || 1, -0.7]; } return null; }, 7.5, 5, 1.3);
    for (let i = 0; i < n; i++) r.go((i % 2 ? -1 : 1) * 0.1, Z(i) - 1.0, { near: 0.25 }), r.go(0, Z(i) + 0.9, { near: 0.25, when: t => { const k = X(i, t + 0.18); return Math.abs(k) > 1.3; }, side: t => -Math.sign(X(i, t + 0.18)) * 1.0 }); r.go(0, 13.6); r.next(13.2);
  },
  // three logs that turn, with nothing between them
  logs(r) {
    const L = r.look, B = r.B; let z = 0; const list = [[0, 1.5, 0.7], [0.9, -1.8, 0.62], [-0.5, 2.1, 0.55]]; for (const [x, sp, rad] of list) { const len = 5, z0 = z + 1.5, [a, b, c] = r.w(x, -rad, z0 + len / 2), body = B.body(R.RigidBodyDesc.kinematicVelocityBased(), a, b, c, r.qy); B.pw.createCollider(D.cylinder(len / 2, rad).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setFriction(1).setCollisionGroups(GW), body); body.setAngvel({ x: r.s * sp, y: 0, z: r.c * sp }, true);
      const f = fuse(k => { k.tilt(0, 0, 0, H, 0, 0, () => { k.cyl(0, 0, 0, rad, len, 'bark:#c09a72', { seg: 22 }); k.cyl(0, 0, 0, rad * 0.94, len + 0.06, 'wood:#e6c294', { seg: 22 }); for (const q of [-1.6, 0, 1.6]) k.cyl(0, q, 0, rad + 0.03, 0.2, STEEL, { seg: 22 }); }); for (let i = 0; i < 6; i++) { const u = i * PI / 3; k.tilt(C(u) * rad, S(u) * rad, 0, 0, 0, u, () => k.box(0, 0, 0, 0.06, 0.12, len - 0.4, L.hot)); } }), g = new THREE.Group(); g.add(f.mesh()); live(g); g.position.set(a, b, c); B.root.add(g); B.meta.set(body.handle, { nograb: true }); const qy = r.qy.clone(), qz = new Q(), zz = new V3(0, 0, 1); B.anim.push(t => { g.quaternion.copy(qy).multiply(qz.setFromAxisAngle(zz, (t * sp) % (PI * 2))); });
      r.still(P => { for (const q of [z0 - 0.16, z0 + len + 0.16]) { P.box(x, -rad, q, 0.4, 0.4, 0.22, DARK, GHOST); P.box(x, -rad - 7, q, 0.3, 14, 0.24, L.post, GHOST); } }); r.go(x, z0 + 0.7, { jump: z0 - 1.5, near: 0.45, hold: 1 }); r.go(x, z0 + len - 0.45, { near: 0.4, hold: 1, lean: sp * 0.16 }); z = z0 + len; } r.go(list[2][0], z + 2.2, { jump: z - 0.4, lean: list[2][1] * 0.16 }); r.next(z + 1.5);
  },
  // a narrow ledge along a wall that punches
  rams(r) {
    const L = r.look, n = 5, T = 2.5, len = 15.4, Z = i => 2.3 + i * 2.75; r.still(P => { P.box(-0.1, -0.2, len / 2, 1.5, 0.4, len, L.deck); P.box(-0.8, -0.04, len / 2, 0.12, 0.16, len, L.trim); P.box(2.2, 0.9, len / 2, 0.5, 3.4, len, L.body); P.box(2.2, 2.7, len / 2, 0.8, 0.24, len + 0.2, L.trim); for (let i = 0; i < n; i++) { P.box(1.93, 0.72, Z(i), 0.06, 1.5, 1.6, DARK, GHOST); for (const q of [-1, 1]) P.box(1.92, 0.72, Z(i) + q * 0.86, 0.12, 1.7, 0.14, L.hot, GHOST); } for (let i = 0; i <= n; i++) P.box(1.5, 0.9, Z(i) - 1.375, 0.95, 3.4, 0.5, L.body); }); r.legs(0.6, 2, 0.9); r.legs(0.6, len - 2, 0.9);
    const K = (i, t) => { const u = mod(t + i * 0.92, T) / T; return u < 0.56 ? 0 : u < 0.6 ? -(u - 0.56) / 0.04 * 0.09 : u < 0.645 ? ease((u - 0.6) / 0.045) : u < 0.78 ? 1 : 1 - ease((u - 0.78) / 0.22); };
    for (let i = 0; i < n; i++) r.moving(2.75, 0.72, Z(i), b => { b.box(0, 0, 0, 1.6, 1.24, 1.3, L.hot); b.box(-0.84, 0, 0, 0.12, 1.36, 1.42, STEEL); for (const [y, z] of [[0.5, 0.52], [0.5, -0.52], [-0.5, 0.52], [-0.5, -0.52]]) b.box(-0.92, y, z, 0.06, 0.12, 0.12, DARK, GHOST); b.box(1.2, 0, 0, 1.2, 0.5, 0.5, STEEL, GHOST); }, (t, m) => { m.x = -K(i, t) * 2.7; }, { nograb: true });
    const o = r.o.slice(); r.hit(([x, y, z]) => { for (let i = 0; i < n; i++) if (Math.abs(z - Z(i)) < 0.95 && y < 1.7 && y > -0.3) { const k = K(i, r.B.time), f = 2.75 - 0.9 - k * 2.7; if (k > 0.25 && K(i, r.B.time - 0.06) < k && x > f - 0.55) return [-1, 0]; } return null; }, 9, 4.5, 1.2);
    for (let i = 0; i < n; i++) r.go(-0.2, Z(i) - 1.35, { near: 0.22 }), r.go(-0.2, Z(i) + 1.3, { near: 0.3, run: 1, when: t => { for (let q = 0; q < 0.62; q += 0.05) if (Math.abs(K(i, t + q)) > 0.12) return false; return true; } }); r.go(0, len + 0.5); r.next(len);
  },
  // boards that hold for a third of a second
  boards(r) {
    const L = r.look, B = r.B, sx = Math.abs(r.c) > 0.5; let z = 0.12; const list = [0, 0, 0.7, 1.2, 0.4, null, -0.6, -1.3, -0.7, null, 0.2, 0.9, 0.3]; r.go(0, 0.2); for (const x of list) { if (x === null) { z += 1.7; continue; } const [a, b, c] = r.w(x, 0, z + 0.5); B.crumble(a, b, c, sx ? 1.7 : 0.95, sx ? 0.95 : 1.7, { delay: 0.3, back: 1.4, mat: L.deck }); r.go(x, z + 0.5, { near: 0.5, run: 1, flow: 1, hop: list[list.indexOf(x) - 1] === null }); z += 1.32; }
    r.still(P => { for (const q of [-1, 1]) { for (let i = 0; i <= 4; i++) { P.box(q * 2.7, 0.2, (z + 0.4) * i / 4, 0.2, 2.6, 0.2, L.post, GHOST); P.box(q * 2.7, -7, (z + 0.4) * i / 4, 0.16, 13, 0.16, L.post, GHOST); } P.box(q * 2.7, 1.42, z / 2, 0.09, 0.09, z, L.trim, GHOST); P.box(q * 2.7, 0.7, z / 2, 0.06, 0.06, z, STEEL, GHOST); } }); r.next(z + 0.5);
  },
  // platforms on chains, swinging across the way
  swings(r) {
    const L = r.look, n = 4, T = 3.8, A = 2.35, hh = 6.4, Z = i => 2.9 + i * 3.7, X = (i, t) => S(t * 2 * PI / T - i * 0.55) * A; r.still(P => { for (let i = 0; i < n; i++) { for (const q of [-1, 1]) { P.box(q * 5, -2, Z(i), 0.3, 17.4, 0.3, L.post, GHOST); P.post(q * 5, 4.4, Z(i), q * 3.2, 6.5, Z(i), 0.16, L.trim, GHOST); } P.box(0, 6.7, Z(i), 10.6, 0.36, 0.4, L.post, GHOST); P.box(0, 6.44, Z(i), 0.7, 0.2, 0.6, STEEL, GHOST); } P.box(0, 6.98, (Z(0) + Z(n - 1)) / 2, 0.3, 0.24, Z(n - 1) - Z(0) + 0.8, L.trim, GHOST); });
    for (let i = 0; i < n; i++) r.moving(0, hh, Z(i), b => { b.box(0, -hh - 0.14, 0, 1.8, 0.28, 1.8, L.deck); b.box(0, -hh - 0.32, 0, 1.5, 0.12, 1.5, L.body); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { b.box(x * 0.82, -hh + 0.04, z * 0.82, 0.18, 0.12, 0.18, L.hot); b.post(x * 0.82, -hh, z * 0.82, 0, -0.1, 0, 0.05, STEEL, GHOST); } }, (t, m) => { const a = Math.asin(X(i, t) / hh); m.rz = a; });
    r.go(1.75, -0.8, { near: 0.2 }); for (let i = 0; i < n; i++) { r.go(0, Z(i), { ride: t => X(i, t), near: 0.6, jump: (i ? Z(i - 1) + 0.7 : -0.35), lead: 0.98, when: t => i ? Math.abs(X(i, t + 0.98) - X(i - 1, t + 0.2)) < 0.6 : Math.abs(X(0, t + 0.98) - 1.95) < 0.4, aim: t => X(i, t + 0.98) }); } r.go(0, Z(n - 1) + 2.9, { jump: Z(n - 1) + 0.65, when: t => Math.abs(X(n - 1, t)) < 1.2 }); r.next(Z(n - 1) + 2.4);
  },
  // panels that turn over, first the one half, then the other
  flips(r) {
    const L = r.look, n = 7, T = 2.7, Z = i => 1.7 + i * 2.35, F = (i, t) => { const u = mod(t + (i % 2) * T / 2, T) / T, n0 = Math.floor((t + (i % 2) * T / 2) / T); return (n0 + ease(cl((u - 0.76) / 0.24))) * PI; }, still = (i, t) => mod(t + (i % 2) * T / 2, T) / T < 0.76; r.still(P => { for (const q of [-1, 1]) { P.box(q * 1.5, -0.12, (Z(0) + Z(n - 1)) / 2, 0.26, 0.3, Z(n - 1) - Z(0) + 2.6, L.post); P.box(q * 1.5, 0.07, (Z(0) + Z(n - 1)) / 2, 0.12, 0.08, Z(n - 1) - Z(0) + 2.6, L.trim, GHOST); for (let i = 0; i < n; i++) P.box(q * 1.3, -0.12, Z(i), 0.3, 0.2, 0.2, STEEL, GHOST); } }); for (const i of [1, 4]) r.legs(0, Z(i), 1.5, -0.3);
    for (let i = 0; i < n; i++) r.moving(0, -0.12, Z(i), b => { b.box(0, 0.045, 0, 2.3, 0.09, 1.9, i % 2 ? L.hot : L.deck); b.box(0, -0.045, 0, 2.3, 0.09, 1.9, i % 2 ? L.deck : L.hot); for (const q of [-1, 1]) b.box(q * 1.05, 0, 0, 0.12, 0.22, 1.96, STEEL); }, (t, m) => { m.rz = F(i, t); }, { nograb: true });
    for (let i = 0; i < n; i++) r.go(0, Z(i), { near: 0.4, run: 1, jump: i ? Z(i) - 1.75 : -0.3, when: t => { const u = mod(t + 0.55 + (i % 2) * T / 2, T) / T; return u < 0.24; }, soon: 1 }); r.go(0, Z(n - 1) + 2.2, { jump: Z(n - 1) + 0.6, run: 1 }); r.next(Z(n - 1) + 1.7);
  },
  // up with the big wheel
  wheel(r) {
    const L = r.look, R0 = 4.5, cy = 3.1, cz = 6, n = 6, w0 = 0.62; r.still(P => { for (const q of [-1, 1]) { P.post(q * 1.7, cy, cz, q * 2.3, -13, cz - 4.6, 0.34, L.post); P.post(q * 1.7, cy, cz, q * 2.3, -13, cz + 4.6, 0.34, L.post); P.box(q * 1.72, cy, cz, 0.4, 0.8, 0.8, L.hot); } P.box(0, cy, cz, 3.8, 0.36, 0.36, STEEL, GHOST); P.box(0, -0.18, 0.8, 2.6, 0.36, 1.6, L.deck); }); 
    r.moving(0, cy, cz, b => { for (const q of [-1, 1]) for (let i = 0; i < n * 2; i++) { const a = i * PI / n, a2 = (i + 1) * PI / n; b.post(q * 1.2, S(a) * R0, C(a) * R0, q * 1.2, S(a2) * R0, C(a2) * R0, 0.14, L.trim, GHOST); if (i % 2 === 0) b.post(q * 1.2, 0, 0, q * 1.2, S(a) * R0, C(a) * R0, 0.1, STEEL, GHOST); } }, (t, m) => { m.rx = t * w0; });
    // (a tray at angle a: z = cos a, y = sin a; it rises on the near side)
    const ang = (i, t) => mod(-t * w0 + i * PI * 2 / n, PI * 2), YZ = (i, t) => { const a = ang(i, t); return [cy + S(a) * R0, cz + C(a) * R0]; };
    for (let i = 0; i < n; i++) r.moving(0, 0, 0, b => { b.box(0, -0.12, 0, 2.0, 0.24, 1.7, L.deck); for (const q of [-1, 1]) { b.box(q * 1.06, 0.2, 0, 0.12, 0.7, 1.5, L.hot); b.box(q * 1.12, 0.5, 0, 0.1, 0.16, 0.16, STEEL, GHOST); } b.box(0, -0.3, 0, 1.6, 0.12, 1.2, L.body); }, (t, m) => { const [y, z] = YZ(i, t); m.y = y; m.z = z; }, { nograb: true });
    r.go(0, 1.0, { near: 0.3 }); r.go(0, 2.9, { tray: t => { for (let i = 0; i < n; i++) { const [y, z] = YZ(i, t + 0.3); if (y > -0.5 && y < 0.45 && z < cz) return i; } return -1; }, YZ }); r.go(0, 11.4, { off: (t, i) => { const [y, z] = YZ(i, t + 0.1); return z > cz + 2.2 && y > cy + 2.4; }, up: 6 }); r.next(10.5, 6.0);
  },
  // gusts from the side, and only posts to hide behind
  gusts(r) {
    const L = r.look, B = r.B, len = 18, T = 3.3, on = t => mod(t, T) < 1.55, posts = [4.2, 8.4, 12.6], o = r.o.slice(); r.still(P => { P.box(0, -0.16, len / 2, 0.86, 0.32, len, L.deck); for (const q of [-1, 1]) P.box(q * 0.46, -0.1, len / 2, 0.08, 0.26, len, L.trim); for (const z of posts) { P.box(-0.2, -0.17, z, 2.0, 0.34, 1.5, L.deck); P.box(-0.95, 0.8, z, 0.24, 1.9, 1.3, L.body); P.box(-0.95, 1.8, z, 0.36, 0.14, 1.44, L.trim); } for (let i = 0; i < 4; i++) { const z = 2.2 + i * 4.5; P.box(-6.4, -5.2, z, 0.5, 11.6, 0.5, L.post, GHOST); P.tilt(-6.2, 1.0, z, 0, 0, H, () => { P.cyl(0, 0, 0, 1.5, 0.5, DARK, { seg: 24, tag: 'ghost' }); P.cyl(0, -0.3, 0, 1.62, 0.16, L.hot, { seg: 24, tag: 'ghost' }); }); } }); r.legs(0, 1.2, 0.35); r.legs(0, 10.5, 0.35); r.legs(0, len - 1.2, 0.35);
    for (let i = 0; i < 4; i++) r.moving(-5.84, 1.0, 2.2 + i * 4.5, b => { for (let k = 0; k < 4; k++) b.tilt(0, 0, 0, k * H, 0, 0, () => b.tilt(0, 0.75, 0, 0, 0.5, 0, () => b.box(0, 0, 0, 0.06, 1.3, 0.42, STEEL, GHOST))); b.box(0, 0, 0, 0.3, 0.4, 0.4, L.hot, GHOST); }, (t, m, dt) => { m.sp = (m.sp ?? 2) + ((on(t + 0.35) ? 26 : 3) - (m.sp ?? 2)) * Math.min(1, dt * 5); m.rx += m.sp * dt; }, { show: true });
    const safe = z => posts.some(q => Math.abs(z - q) < 0.95); let was = false; B.devices.push({ kind: 'gust', step: () => { const k = on(B.time); if (k && !was) B.ev('hiss', { x: o[0], y: o[1] + 1, z: o[2] }, -1, 2); was = k; if (!k) return; for (const p of B.players) { const [x, y, z] = r.loc(p, o); if (z < 0.4 || z > len - 0.3 || Math.abs(x) > 4 || y < -1 || y > 4 || (safe(z) && x > -0.95)) continue; const f = p.ground ? 6.6 : 4.4; p.windX += r.c * f; p.windZ -= r.s * f; } } });
    const wv = [r.c, r.s]; B.anim.push(t => { if (!on(t) || !B.gfx.fx) return; for (let i = 0; i < 2; i++) { const z = Math.random() * len, a = r.at0(o, -5.4, 0.3 + Math.random() * 1.8, z); B.gfx.fx.emit({ p: new V3(...a), v: new V3(wv[0] * 15, 0, -wv[1] * 15), life: 0.75, size: 0.05, col: '#ffffff', drag: 0.2, k: 1, al: 0.6 }); } });
    let z = 0; r.go(0, 0.2, { near: 0.25 }); for (const q of [...posts, len + 0.6]) { r.go(q > len ? 0 : 0.05, q, { near: 0.3, run: 1, when: t => !on(t) && !on(t + 0.9) }); z = q; } r.next(len);
  },
  // rocks (or whatever the place has) come down the slope
  slope(r) {
    const L = r.look, B = r.B, cs = r.c, sn = r.s, len = 19, up = 5.2, a = Math.atan2(up, len), o = r.o.slice(); r.still(P => { P.tilt(0, up / 2 - 0.2, len / 2, -a, 0, 0, () => { P.box(0, 0, 0, 4.4, 0.4, Math.hypot(len, up) + 0.1, L.deck); for (const q of [-1, 1]) P.box(q * 2.32, 0.5, 0, 0.26, 1.3, Math.hypot(len, up) + 0.1, L.body); }); for (const [q, z] of [[-1, 5], [1, 9.6], [-1, 14.2]]) { const y = up * z / len; P.at(q * 1.35, y, z + 1.45, PI / 4, () => { P.box(0, 0.55, 0, 1.3, 2.1, 1.3, L.post); P.box(0, 1.66, 0, 1.46, 0.14, 1.46, L.trim, GHOST); }); } }); r.legs(0, 4, 1.8, 0.4); r.legs(0, 15, 1.8, 3.2, 16);
    const at = r.at0.bind(r, o); B.ballStream({ n: 8, r: 0.66, every: 1.9, first: 0.4, life: 6, pow: 6, dens: 24, at: i => at([-1.35, 0.2, 1.3, -0.5, 0.9][i % 5], up + 1.6, len - 0.6), v: i => { const q = [0.5, -0.4, -0.6, 0.2, 0.3][i % 5]; return [q * cs - sn * 4.6, -1, -q * sn - cs * 4.6]; }, dead: p => (p.x - o[0]) * sn + (p.z - o[2]) * cs < -1.5, mesh: i => { const f = fuse(b => { b.boulderish ? 0 : 0; const n = 3; for (let k = 0; k < n; k++) b.tilt(0, 0, 0, k * 1.1, k * 0.7, k * 0.5, () => b.box(0, 0, 0, 1.14, 1.14, 1.14, i % 2 ? L.body : L.hot, GHOST)); }), g = new THREE.Group(); g.add(f.mesh()); return g; } });
    r.go(0, -0.6); for (const [q, z] of [[-1, 5], [1, 9.6], [-1, 14.2]]) { r.go(q * 1.35, z, { near: 0.4, run: 1, clear: 1, up: z * up / len }); r.go(-q * 0.3, z + 0.9, { near: 0.4, run: 1, clear: 1, up: z * up / len }); } r.go(0, len + 0.9, { run: 1, up, clear: 1 }); r.next(len, up);
  },
  // round tables on one leg
  tables(r) {
    const L = r.look, B = r.B, n = 5, Z = i => 2.5 + i * 3.5, X = i => [0, 1.1, -0.7, 0.9, 0][i]; r.go(0, -0.5); for (let i = 0; i < n; i++) { const st = { ax: 0, az: 0, vx: 0, vz: 0 }, o = r.o.slice(), rad = i === 2 ? 1.15 : 1.4; r.still(P => { P.cyl(X(i), -0.7, Z(i), 0.12, 1.0, STEEL, { seg: 10, tag: 'ghost' }); P.cyl(X(i), -7.6, Z(i), 0.34, 13, L.post, { seg: 12, tag: 'ghost' }); P.cyl(X(i), -1.1, Z(i), 0.46, 0.24, L.hot, { seg: 14, tag: 'ghost' }); });
      const d = r.moving(X(i), -0.2, Z(i), b => { b.cyl(0, 0.08, 0, rad, 0.2, L.deck, { seg: 26 }); b.cyl(0, 0.02, 0, rad + 0.06, 0.12, L.trim, { seg: 26, tag: 'ghost' }); b.cyl(0, -0.12, 0, 0.5, 0.2, STEEL, { seg: 14, r2: 0.8, tag: 'ghost' }); }, (t, m, dt) => { let fx = 0, fz = 0; for (const p of B.players) if (p.ground && p.groundBody && p.groundBody.handle === d.q.b.handle) { const [x, , z] = r.loc(p, o); fx += x - X(i); fz += z - Z(i); } st.vx += (fz * 5.4 - st.ax * 7 - st.vx * 2.6) * dt; st.vz += (-fx * 5.4 - st.az * 7 - st.vz * 2.6) * dt; st.ax = cl(st.ax + st.vx * dt, -0.62, 0.62); st.az = cl(st.az + st.vz * dt, -0.62, 0.62); m.rx = st.ax; m.rz = st.az; }, { nograb: true, state: true });
      r.go(X(i), Z(i), { near: 0.35, jump: (i ? Z(i - 1) + 0.75 : -0.3) }); } r.go(0, Z(n - 1) + 2.8, { jump: Z(n - 1) + 0.7 }); r.next(Z(n - 1) + 2.2);
  },
  // walls with holes come towards you
  walls(r) {
    const L = r.look, B = r.B, len = 24, gap = 7.5, v = 3.5, w = 4.6, n = 5, o = r.o.slice(), KIND = ['l', 'j', 'r', 'm', 'j']; r.still(P => { P.box(0, -0.2, len / 2, w, 0.4, len, L.deck); for (const q of [-1, 1]) { P.box(q * (w / 2 + 0.2), -0.1, len / 2, 0.4, 0.6, len, L.body); P.box(q * (w / 2 + 0.2), 0.24, len / 2, 0.16, 0.08, len, STEEL, GHOST); } for (const z of [0.2, len - 0.2]) { for (const q of [-1, 1]) P.box(q * (w / 2 + 0.5), 1.6, z, 0.5, 3.8, 0.5, L.post, GHOST); P.box(0, 3.6, z, w + 1.6, 0.5, 0.6, L.hot, GHOST); } }); for (const z of [3, 12, 21]) r.legs(0, z, 1.9);
    const span = n * gap, Zt = (i, t) => len - 0.5 - mod(t * v + i * gap, span), part = (b, x, y, ww, h) => { b.box(x, y + h / 2, 0, ww, h, 0.42, L.body); b.box(x, y + h / 2, -0.23, ww - 0.24, h - 0.24, 0.06, L.hot, GHOST); };
    for (let i = 0; i < n; i++) { const k = KIND[i]; r.moving(0, 0.02, 0, b => { if (k === 'l') part(b, 0.75, 0, w - 1.5, 2.5); if (k === 'r') part(b, -0.75, 0, w - 1.5, 2.5); if (k === 'j') { part(b, 0, 0, w, 0.95); part(b, 0, 3.4, w, 0.4); for (const q of [-1, 1]) b.box(q * (w / 2 - 0.1), 2.1, 0, 0.18, 2.6, 0.2, STEEL); } if (k === 'm') { part(b, -1.55, 0, 1.5, 2.5); part(b, 1.55, 0, 1.5, 2.5); part(b, 0, 2.2, w, 0.4); } }, (t, m) => { const z = Zt(i, t); m.z = z; m.y = z < 1.5 ? -4.2 * ease(cl((1.5 - z) / 1.1)) : z > len - 1.9 ? -4.2 * ease(cl((z - len + 1.9) / 1.4)) : 0; }, { nograb: true }); }
    r.go(0, 0.4, { near: 0.3 }); r.go(0, len + 0.8, { walls: (t, z) => { let best = null; for (let i = 0; i < n; i++) { const q = Zt(i, t); if (q > z - 0.4 && (!best || q < best.z)) best = { z: q, k: KIND[i] }; } return best; } }); r.next(len);
  },
  // planks that turn like the hands of a clock
  hands(r) {
    const L = r.look, B = r.B, n = 3, R0 = 3.1, sp = 0.85, Z = i => 3.4 + i * 6.75; for (let i = 0; i < n; i++) { const dir = i % 2 ? -1 : 1; r.still(P => { P.cyl(0, -7.2, Z(i), 0.4, 13.6, L.post, { seg: 14, tag: 'ghost' }); P.cyl(0, -0.5, Z(i), 0.62, 0.3, L.hot, { seg: 18, tag: 'ghost' }); }); r.moving(0, -0.16, Z(i), b => { b.box(0, 0, 0, 0.95, 0.3, R0 * 2, L.deck); for (const q of [-1, 1]) { b.box(q * 0.45, 0.05, 0, 0.1, 0.32, R0 * 2, L.trim); b.box(0, 0.02, q * (R0 - 0.1), 1.05, 0.34, 0.24, L.hot); } b.cyl(0, 0.02, 0, 0.85, 0.32, L.body, { seg: 20 }); }, (t, m) => { m.ry = dir * t * sp + (i === 1 ? 0 : 0); }); }
    const al = t => { const u = mod(t * sp + PI / 2, PI) - PI / 2; return u; }; r.go(0, -0.4, { near: 0.25 }); for (let i = 0; i < n; i++) { r.go(0, Z(i), { near: 0.3, run: 1, when: t => { const u = al(t); return u > -0.5 && u < -0.24; }, along: 1 }); } r.go(0, Z(n - 1) + R0 + 0.9, { near: 0.5, run: 1, when: t => { const u = al(t); return u > -0.5 && u < -0.24; } }); r.next(Z(n - 1) + R0 + 0.35);
  },
  // ledges that go back into the tower
  tower(r) {
    const L = r.look, n = 7, T = 3.8, rise = 1.5, Y = i => (i + 1) * rise - 0.2, X = i => [1.5, -0.5, -2.2, -0.4, 1.6, 0, -1.7][i], top = n * rise + 0.9, zf = 2.6; r.still(P => { P.box(0, top / 2 - 7, zf + 1.6, 7, top + 14, 3.2, L.body); P.box(0, -0.18, 1.2, 6.4, 0.36, 2.4, L.deck); for (let i = 0; i < n; i++) { P.box(X(i), Y(i) - 0.16, zf - 0.01, 1.9, 0.6, 0.06, DARK, GHOST); P.box(X(i), Y(i) + 0.2, zf - 0.03, 2.1, 0.12, 0.12, L.trim, GHOST); } for (const q of [-1, 1]) { P.box(q * 3.3, top / 2, zf - 0.06, 0.4, top, 0.3, L.trim, GHOST); } P.box(0, top + 0.02, zf + 1.6, 7.3, 0.2, 3.5, L.deck); });
    const K = (i, t) => { const u = mod(t - i * 1.0, T) / T; return u < 0.58 ? 1 : u < 0.66 ? 1 - ease((u - 0.58) / 0.08) : u < 0.92 ? 0 : ease((u - 0.92) / 0.08); };
    for (let i = 0; i < n; i++) r.moving(X(i), Y(i) - 0.16, zf + 0.75, b => { b.box(0, 0, 0, 1.7, 0.34, 1.5, L.deck); b.box(0, 0.02, -0.72, 1.76, 0.4, 0.12, L.hot); }, (t, m) => { m.z = -K(i, t) * 1.42; }, { nograb: true });
    r.go(X(0), zf - 2.0, { near: 0.2 }); for (let i = 0; i < n; i++) r.go(X(i), zf - 0.75, { near: 0.35, jumpNow: 1, when: t => K(i, t) > 0.98 && K(i, t + 1.0) > 0.98 && (i === n - 1 || K(i + 1, t + 0.55) < 0.2), up: Y(i), stand: 1 }); r.go(X(n - 1), zf + 1.2, { jumpNow: 1, up: top, near: 0.7, when: () => true }); r.go(0, zf + 2.6, { up: top }); r.next(zf + 3.2, top + 0.12);
  },
  // small trampolines, far apart
  bounce(r) {
    const L = r.look, B = r.B, list = [[0, 3.0], [1.9, 7.6], [-1.2, 11.9], [1.0, 16.4]]; r.still(P => { for (const [x, z] of list) { P.cyl(x, -7.2, z, 0.3, 13.6, L.post, { seg: 12, tag: 'ghost' }); P.cyl(x, -0.42, z, 0.98, 0.22, L.body, { seg: 22, tag: 'ghost' }); } }); for (const [x, z] of list) { const [a, b, c] = r.w(x, -0.3, z); B.trampoline(a, b, c, 0.95, 11, 'orange'); } r.go(0, 0.2); list.forEach(([x, z], i) => r.go(x, z, { air: 1, jump: i ? undefined : -0.3, near: 0.7 })); r.go(0, 20.6, { air: 1 }); r.next(19.6);
  }
};
Run.prototype.at0 = function (o, x, y, z) { return [o[0] + x * this.c + z * this.s, o[1] + y, o[2] - x * this.s + z * this.c]; };

/* ---------------- a whole parkour ---------------- */
// list: names; 'turn:1' / 'turn:-1' turns right or left on the next resting place. Returns where it ends.
export function hardWay(B, at, yaw, list, look, o = {}) {
  const P = B.photo || plainW(B, 0), r = new Run(B, P, at[0], at[1], at[2], yaw, look); let cp = B.checkpoints.length, k = 0; const first = cp, low = [];
  r.pad(cp++, { d: 4 }); low.push(r.o[1]); for (const q of list) { if (q.startsWith('turn')) { const s = +q.slice(5) || 1; r.still(P => { P.box(0, -0.2, 2.2, 4.4, 0.4, 4.4, r.look.deck); P.box(0, 0.04, 4.31, 4.4, 0.12, 0.18, r.look.trim); }); r.go(0, 2.2); r.o = r.w(s * 2.2, 0, 2.2); r.yaw += s * -H * -1; r.yaw = yaw + Math.round((r.yaw - yaw) / H) * H; r.c = Math.round(C(r.yaw)); r.s = Math.round(S(r.yaw)); r.qy.setFromAxisAngle(new V3(0, 1, 0), r.yaw); continue; } r.piece = q; PIECES[q](r); r.piece = ''; k++; low.push(r.o[1]); r.pad(k % 2 === 0 ? cp++ : undefined, { d: k % 2 ? 2.6 : 3.8 }); }
  // islands that float where the way goes now drift off
  { const [ax, , az] = at, [bx, , bz] = r.o, L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1; for (const c of [...B.root.children]) if (c.userData.far && c.isGroup && !c.userData.live) { const k = cl(((c.position.x - ax) * (bx - ax) + (c.position.z - az) * (bz - az)) / L2), d = Math.hypot(c.position.x - ax - (bx - ax) * k, c.position.z - az - (bz - az) * k); if (d < 17) { B.root.remove(c, ...(c.userData.trees || [])); } } }
  if (o.shift) B.moved = { a: [...o.shift, 0], b: [...r.o, 0], only: true };
  if (o.end) { r.pad(undefined, { w: 9, d: 7 }); r.next(-4.2); }
  B.hard = { cp: first, last: cp - 1, floor: Math.min(...low) - (o.hall ? 7.5 : 11), end: r.o.slice(), yaw: r.yaw, look: r.look }; if (o.hall) hall(P, at, yaw, (r.o[0] - at[0]) * S(yaw) + (r.o[2] - at[2]) * C(yaw) + 4.2, r.o[1] - at[1], HALLS[o.hall]); if (globalThis.PKT) B.hardWayPts = (B.hardWayPts || []).concat(r.way); return { end: r.o.slice(), yaw: r.yaw, run: r };
}
export const PIECE_NAMES = Object.keys(PIECES);

/* ---------------- a great hall around it ---------------- */
const HALLS = {
  house: { wall: 'plaster:#5f9a94', pier: 'plaster:#f4efe2:0.8', trim: 'plain:#f7f3ea:0.6', gold: 'plain:#e3b04f:0.3:0.7', ceil: 'plaster:#efe6d2:0.9:0:0.14', beam: 'wood:#8a5b36:0.5', floor: ['marble:#e6dac6:0.3', 'marble:#54483e:0.3'] },
  museum: { wall: 'plaster:#a8434a', pier: 'marble:#f1ece2:0.35', trim: 'plain:#f7f3ea:0.6', gold: 'plain:#e3b04f:0.3:0.7', ceil: 'plaster:#f3ead8:0.9:0:0.14', beam: 'plain:#e3b04f:0.35:0.6', floor: ['marble:#f1ece2:0.3', 'marble:#7d8a94:0.3'] }
};
// piers with tall windows between them, lamps on chains, and a chequered floor a long way down. L: how long, up: how much higher it ends
function hall(P, o, yaw, L, up, H) {
  const W = 7.6, y0 = Math.min(0, up) - 10.5, y1 = Math.max(0, up) + 9, n = Math.max(2, Math.round(L / 8)), s = L / n, Y = z => up * cl(z / L);
  P.at(o[0], o[1], o[2], yaw, () => {
    const col = (x, a, b, z, w, d, m) => P.box(x, (a + b) / 2, z, w, b - a, d, m);
    for (const q of [-1, 1]) { for (let i = 0; i <= n; i++) { const z = cl(i * s, 0.5, L - 0.5); col(q * (W + 0.1), y0, y1, z, 0.9, 1.5, H.pier); P.box(q * (W - 0.1), y1 - 0.8, z, 1.5, 0.5, 1.9, H.trim); P.box(q * (W - 0.1), y0 + 0.5, z, 1.5, 1, 1.9, H.trim); }
      for (let i = 0; i < n; i++) { const z = (i + 0.5) * s, a = Y(z) + 0.4, b = Math.min(y1 - 1.4, a + 6.6), w = s - 1.4, g = q * (W - 0.02); col(q * (W + 0.3), y0, a, z, 0.4, w, H.wall); col(q * (W + 0.3), b, y1, z, 0.4, w, H.wall); P.box(g, a, z, 0.7, 0.16, w, H.trim); P.box(g, b, z, 0.6, 0.22, w, H.trim); P.box(q * (W + 0.3), (a + b) / 2, z, 0.12, b - a, 0.14, H.trim); for (const k of [0.33, 0.66]) P.box(q * (W + 0.3), a + (b - a) * k, z, 0.12, 0.12, w, H.trim); P.box(g, a - 1.5, z, 0.1, 0.1, w - 0.8, H.gold, GHOST); P.box(g, a - 3.6, z, 0.1, 0.1, w - 0.8, H.gold, GHOST); for (const e of [-1, 1]) P.box(g, a - 2.55, z + e * (w / 2 - 0.4), 0.1, 2.2, 0.1, H.gold, GHOST); } }
    P.box(0, y1 + 0.2, L / 2, W * 2 + 1.4, 0.4, L + 0.8, H.ceil); for (let i = 0; i <= n; i++) P.box(0, y1 - 0.35, cl(i * s, 0.5, L - 0.5), W * 2, 0.7, 0.7, H.beam);
    for (let i = 0; i < Math.ceil(L / 3.8); i++) for (let j = 0; j < 4; j++) P.box(-W + W / 4 + j * W / 2, y0 - 0.2, 1.9 + i * 3.8, W / 2, 0.4, 3.8, H.floor[(i + j) % 2]);
    // the ends: a door where you come in, a wall where the picture hangs
    for (const e of [-1, 1]) col(e * (W / 2 + 0.85), y0, y1, 0.1, W - 1.5, 0.4, H.wall); col(0, y0, -0.5, 0.1, 3.2, 0.4, H.wall); col(0, 3.5, y1, 0.1, 3.2, 0.4, H.wall); for (const e of [-1, 1]) P.box(e * 1.68, 1.7, 0.1, 0.18, 3.6, 0.6, H.trim); P.box(0, 3.55, 0.1, 3.6, 0.2, 0.6, H.trim); col(0, y0, y1, L, W * 2 + 1, 0.4, H.wall);
    for (let i = 1; i < n; i += 2) { const z = i * s, y = Y(z) + 7.4; P.box(0, (y + y1) / 2, z, 0.07, y1 - y, 0.07, H.gold, GHOST); P.cyl(0, y - 0.1, z, 1.1, 0.12, H.gold, { seg: 24, tag: 'ghost' }); P.cyl(0, y - 0.24, z, 0.85, 0.16, 'plain:#fff1cc:0.5:0:1.6', { seg: 24, tag: 'ghost' }); }
  });
}

/* ---------------- which level has which ---------------- */
const HARD = {
  frame: 'castle: tables bounce', meadow: 'leaf: logs hands slope swings', windmill: 'farm: gusts wheel boards tables', temple: 'temple: tower rams saws tables', castle: 'castle: swings walls tower logs', sideways: 'candy: flips hands', chroma: 'storm: flips walls bounce tower', house: 'house: walls hands swings tower',
  storm: 'storm: gusts logs swings boards', copies: 'temple: tables saws', laser: 'storm: rams walls flips saws', lighthouse: 'ship: swings boards wheel gusts', park: 'candy: bounce wheel tables slope', scissors: 'ice: hands boards', portals: 'moon: bounce flips tower hands', chase: 'leaf: slope logs boards saws', sky: 'brass: swings hands bounce flips', lava: 'lava: slope rams boards saws', clock: 'brass: hands wheel rams flips',
  nested: 'castle: tower swings', rhythm: 'storm: flips rams hands bounce', magnet: 'rail: rams saws walls logs', selfie: 'temple: tables gusts', ropes: 'leaf: boards swings gusts tower', gauntlet: 'castle: saws walls rams slope flips tables', moon: 'moon: bounce tables wheel hands', pirate: 'ship: swings logs gusts saws', snow: 'ice: slope hands logs tables', gallery: 'museum: walls tower swings saws'
};
export const hardPar = id => HARD[id] ? HARD[id].split(' ').length * 13 : 0;
// something that was placed behind the old last step, seen from the new one
export function movedAt(B, x, y, z) { const M = B.moved; if (!M) return [x, y, z, 0]; const d = M.b[3] - M.a[3], c = C(d), s = S(d), dx = x - M.a[0], dz = z - M.a[2]; return [M.b[0] + dx * c + dz * s, y + M.b[1] - M.a[1], M.b[2] - dx * s + dz * c, d]; }
// the last step of a level moves to the far end of such a parkour. It starts where the ground behind the old last step ends
export function harden(B, id) {
  if (!HARD[id] || B.hard || B.replica) return null; const Z = B.zones.find(z => z.kind === 'exit') || B.zones.find(z => z.kind === 'gate'), l = B.checkpoints.filter(Boolean).sort((a, b) => b.idx - a.idx)[0]; if (!Z || !l) return null;
  const [look, ...list] = HARD[id].split(/:? /), y0 = Math.round(Math.atan2(Z.x - l.x, Z.z - l.z) / H) * H, XS = R.QueryFilterFlags.EXCLUDE_SENSORS, ball = new R.Ball(0.42), room = new R.Cuboid(2.4, 2.6, 2), id0 = { x: 0, y: 0, z: 0, w: 1 }; B.pw.step(); B.qpReady = true;
  // straight on, if nothing is in the way there, otherwise to one side
  const look2 = yaw => { const s = Math.round(S(yaw)), c = Math.round(C(yaw)); let y = Z.y, d = 0, miss = 0, last = 0, bad = 0; for (d = 0; d < 18 && miss < 3; d += 0.25) { const h = B.pw.castRay(new R.Ray({ x: Z.x + s * d, y: y + 1.6, z: Z.z + c * d }, { x: 0, y: -1, z: 0 }), 2.8, true, XS); if (h && h.timeOfImpact > 0.3) { y = y + 1.6 - h.timeOfImpact; last = d; miss = 0; if (d > 1.9 && B.pw.intersectionWithShape({ x: Z.x + s * d, y: y + 0.95, z: Z.z + c * d }, id0, ball, XS)) bad += 3; } else miss++; }
    const q = { x: 0, y: S(yaw / 2), z: 0, w: C(yaw / 2) }; for (let k = 0; k < 16; k++) { const e = last + 2.6 + k * 4; if (B.pw.intersectionWithShape({ x: Z.x + s * e, y: y + 2.2 + k * 0.35, z: Z.z + c * e }, q, room, XS)) bad += k < 5 ? 2 : 1; } return { yaw, s, c, y, last, bad }; };
  const { yaw, s, c, y, last } = [y0, y0 + H, y0 - H].map(look2).reduce((a, b) => b.bad < a.bad ? b : a);
  const P = B.photo, own = P && !P.plain; if (own) P.fix = 1; const r = hardWay(B, [Z.x + s * (last + 0.1), y, Z.z + c * (last + 0.1)], yaw, list, look, { end: true, hall: HALLS[look] ? look : '' }).run; if (own) P.fix = 0; if (r.P.ready) r.P.sync(); else r.P.start(); const [x, y1, z] = r.o, vis = (B.gateVis || []).find(v => Math.hypot(v.position.x - Z.x, v.position.z - Z.z) < 0.1);
  B.moved = { a: [Z.x, Z.y, Z.z, Math.atan2(Z.x - l.x, Z.z - l.z)], b: [x, y1, z, r.yaw] };
  if (vis) { vis.position.set(x, y1, z); vis.rotation.y = r.yaw + PI; } if (Z.col) Z.col.setTranslationWrtParent({ x, y: y1 + 0.12, z }); Object.assign(Z, { x, y: y1, z }); if (Z.kind === 'gate') { Z.r = Math.max(1.7, Math.min(Z.r, 2.4)); if (B.road && B.road.gate) Object.assign(B.road.gate, { x, y: y1, z }); } return r;
}
