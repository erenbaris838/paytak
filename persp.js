// Things that are as big as they look (13.0). Look through Klik's eye, take something, and it keeps its size on the screen, not in the world:
// let go of it against a far wall and it is huge, at your feet and it fits in your hand. Everything is found by looking along the outline of
// the thing until something is in the way. The host decides who may take what; everybody else is told where it landed and how big it is now.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { World } from './world.js';
import { fuse } from './gadgets.js';
import { bounds } from './photo.js';
const V3 = THREE.Vector3, Q = THREE.Quaternion, W = World.prototype, D = R.ColliderDesc, GW = 0x0001ffff, Y = new V3(0, 1, 0), cl = (x, a, b) => Math.max(a, Math.min(b, x)), r3 = x => Math.round(x * 1e3) / 1e3;
export const GRIP = { kind: 'grip', id: -1, fov: 50, far: 90, film: 0 };

// where a ray first meets a convex block (planes of its faces); miss = Infinity
function hitHull(F, o, d, max) { let a = 0, b = max; for (const [n, k] of F) { const s = n[0] * o[0] + n[1] * o[1] + n[2] * o[2] - k, v = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; if (Math.abs(v) < 1e-7) { if (s > 0) return Infinity; continue; } const t = -s / v; if (v < 0) { if (t > a) a = t; } else if (t < b) b = t; if (a > b) return Infinity; } return a > 1e-4 ? a : Infinity; }
const planes = S => S.pk || (S.pk = S.f.map(f => [f.n, f.n[0] * f.p[0][0] + f.n[1] * f.p[0][1] + f.n[2] * f.p[0][2]]));
function hitBox(b, o, d, max) { let a = 0, c = max; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < b[i] || o[i] > b[i + 3]) return false; continue; } let t = (b[i] - o[i]) / d[i], u = (b[i + 3] - o[i]) / d[i]; if (t > u) [t, u] = [u, t]; if (t > a) a = t; if (u < c) c = u; if (a > c) return false; } return true; }

export class Persp {
  constructor(w) { this.w = w; this.L = []; this.hold = new Map(); this.tell = null; w.devices.push({ kind: 'persp', step: dt => this.step(dt), visual: () => this.visual() }); }
  /* ---------- looking ---------- */
  // how far you can see from o along d: walls first, then the other things
  see(o, d, max, not) {
    let t = max; const P = this.w.photo; if (P && P.sol) for (const S of P.sol) { if (S.tag === 'ghost' || S.glass) continue; if (hitBox(bounds(S), o, d, t)) t = Math.min(t, hitHull(planes(S), o, d, t)); }
    if (!this.w.client && this.w.qpReady) { const h = this.w.pw.castRay(new R.Ray({ x: o[0], y: o[1], z: o[2] }, { x: d[0], y: d[1], z: d[2] }), t, true, R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC); if (h) t = Math.min(t, h.timeOfImpact); }
    let who = null; for (const e of this.L) { if (e === not || e.held) continue; const h = this.meet(e, o, d, t); if (h < t) { t = h; who = e; } } return [t, who];
  }
  meet(e, o, d, max) { const c = e.tr.cur, p = _a.set(o[0] - c.p.x, o[1] - c.p.y, o[2] - c.p.z); if (Math.abs(p.x * d[0] + p.y * d[1] + p.z * d[2]) - e.rad * e.sz > max) return Infinity; const q = _q.copy(c.q).invert(); p.applyQuaternion(q).divideScalar(e.sz); const u = _b.set(d[0], d[1], d[2]).applyQuaternion(q).divideScalar(e.sz), O = [p.x, p.y, p.z], U = [u.x, u.y, u.z]; let t = max; for (const F of e.F) t = Math.min(t, hitHull(F, O, U, t)); return t; }
  static ray(pose) { const c = Math.cos(pose[4]); return [[pose[0], pose[1], pose[2]], [Math.sin(pose[3]) * c, Math.sin(pose[4]), Math.cos(pose[3]) * c]]; }
  // what is in the middle of the view
  target(pose) { const [o, d] = Persp.ray(pose), [t, e] = this.see(o, d, 90); return e && t < 90 && !e.fast ? e : null; }
  /* ---------- the player's side ---------- */
  aim(id, pose, dt) {
    const H = this.hold.get(id); if (!H || H.wait) return H; const e = H.e, [o, u] = Persp.ray(pose), a = pose[3] - H.yaw + (H.turn || 0), ca = Math.cos(a), sa = Math.sin(a); H.ta = (H.ta ?? a) + (Math.atan2(Math.sin(a - (H.ta ?? a)), Math.cos(a - (H.ta ?? a)))) * 1; let f = 90 / H.d;
    for (const p of H.pts) { const x = u[0] * H.d + p[0] * ca + p[2] * sa, y = u[1] * H.d + p[1], z = u[2] * H.d - p[0] * sa + p[2] * ca, l = Math.hypot(x, y, z), [t] = this.see(o, [x / l, y / l, z / l], Math.min(90, l * f), e); f = Math.min(f, t / l); }
    f = cl(f * 0.985 - 0.004, Math.max(e.min / H.s, 0.62 / H.d), e.max / H.s); H.f = H.f === undefined ? 1 : H.f + (f - H.f) * Math.min(1, dt * 16); H.g = f; H.p = new V3(o[0] + u[0] * H.d * H.f, o[1] + u[1] * H.d * H.f, o[2] + u[2] * H.d * H.f); H.q = new Q().setFromAxisAngle(Y, a).multiply(H.q0); H.eye = o; H.u = u; const m = e.mesh; m.visible = true; m.position.copy(H.p); m.quaternion.copy(H.q); m.scale.setScalar(H.s * H.f); return H;
  }
  // a click: take what you look at, or let go of what you hold. ask(op) goes to the host
  click(id, pose, ask) { const H = this.hold.get(id); if (H) { if (!H.wait) this.letGo(id, ask); return H ? 'put' : ''; } const e = this.target(pose); if (!e) return ''; ask({ k: 'lift', i: this.L.indexOf(e), pose }); return 'lift'; }
  letGo(id, ask) { const H = this.hold.get(id); if (!H || H.wait) return; H.wait = true; const f = H.g ?? 1, o = H.eye, u = H.u; if (!o) { ask({ k: 'put', i: this.L.indexOf(H.e), p: null }); return; } ask({ k: 'put', i: this.L.indexOf(H.e), p: [o[0] + u[0] * H.d * f, o[1] + u[1] * H.d * f, o[2] + u[2] * H.d * f].map(r3), q: [H.q.x, H.q.y, H.q.z, H.q.w].map(r3), s: Math.round(H.s * f * 1e4) / 1e4 }); }
  turn(id, k) { const H = this.hold.get(id); if (H) H.turn = (H.turn || 0) + k * Math.PI / 4; }
  /* ---------- the host's side ---------- */
  act(by, op) {
    const e = this.L[op.i | 0], p = this.w.players.find(q => q.id === by); if (!e || !p) return false; const n = v => typeof v === 'number' && isFinite(v);
    if (op.k === 'lift') { if (e.held || !Array.isArray(op.pose) || !op.pose.every(n)) return false; for (const q of this.L) if (q.held === by) return false; for (const q of this.w.players) q.dropBody(e.b.handle); const c = e.tr.cur; op = { k: 'lift', i: op.i | 0, by, pose: op.pose.slice(0, 5).map(r3), p: [c.p.x, c.p.y, c.p.z].map(r3), q: [c.q.x, c.q.y, c.q.z, c.q.w].map(x => Math.round(x * 1e4) / 1e4) }; }
    else if (op.k === 'put') { if (e.held !== by) return false; if (!op.p || !op.p.every(n) || !op.q.every(n) || !n(op.s) || Math.hypot(op.p[0] - p.cur.p.x, op.p[1] - p.cur.p.y, op.p[2] - p.cur.p.z) > 120) { const c = e.tr.cur; op = { k: 'put', i: op.i, p: [c.p.x, c.p.y, c.p.z], q: [c.q.x, c.q.y, c.q.z, c.q.w], s: e.sz }; } op = { k: 'put', i: op.i | 0, by, p: op.p, q: op.q, s: cl(op.s, e.min, e.max) }; } else return false;
    this.do(op); if (this.tell) this.tell(op); return true;
  }
  do(op) {
    const e = this.L[op.i], w = this.w; if (!e) return;
    if (op.k === 'lift') {
      e.held = op.by; e.free = true; e.b.setEnabled(false); e.tr.mesh = null; e.mesh.visible = false; w.ev('thlift', { x: op.p[0], y: op.p[1], z: op.p[2] }, w.slotOf ? w.slotOf(op.by) : -1, e.sz); const me = w.mine && w.mine(op.by); if (!me) return; const C = new V3(...op.p), q = new Q(...op.q), E = new V3(op.pose[0], op.pose[1], op.pose[2]);
      this.hold.set(op.by, { e, d: Math.max(0.5, C.distanceTo(E)), s: e.sz, yaw: op.pose[3], q0: q, pts: e.pts.map(p => { const v = _a.set(...p).multiplyScalar(e.sz).applyQuaternion(q); return [v.x, v.y, v.z]; }) }); return;
    }
    this.hold.delete(op.by); e.held = 0; this.size(e, op.s); const p = { x: op.p[0], y: op.p[1], z: op.p[2] }, q = { x: op.q[0], y: op.q[1], z: op.q[2], w: op.q[3] }, b = e.b; b.setEnabled(true); b.setTranslation(p, true); b.setRotation(q, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); if (e.still) { e.still = false; b.setGravityScale(1, true); }
    const t = e.tr; for (const k of ['cur', 'prev']) { t[k].p.set(p.x, p.y, p.z); t[k].q.set(q.x, q.y, q.z, q.w); } t.buf = []; t.mesh = e.mesh; e.mesh.visible = true; e.mesh.position.set(p.x, p.y, p.z); e.mesh.quaternion.set(q.x, q.y, q.z, q.w); w.ev('thput', p, w.slotOf ? w.slotOf(op.by) : -1, e.sz * e.rad);
  }
  size(e, s) { e.sz = s; e.mesh.scale.setScalar(s); const w = this.w; for (const c of e.cols) w.pw.removeCollider(c, false); e.cols = []; for (const H of e.H) { const d = D.convexHull(new Float32Array(H.map(v => v * s))); if (d) e.cols.push(w.pw.createCollider(d.setDensity(e.dens).setFriction(0.9).setCollisionGroups(GW), e.b)); } }
  joinInfo() { return this.L.some(e => e.sz !== e.s0 || e.held) ? { t: 'pxl', s: this.L.map(e => [e.sz, e.held]) } : null; }
  join(m) { m.s.forEach(([s, h], i) => { const e = this.L[i]; if (!e) return; this.size(e, s); if (h) { e.held = h; e.tr.mesh = null; e.mesh.visible = false; } }); }
  step(dt) {
    const w = this.w; if (w.client) return; for (const e of this.L) { if (e.held) { if (!w.players.some(p => p.id === e.held)) { const c = e.tr.cur; this.do({ k: 'put', i: this.L.indexOf(e), by: e.held, p: [c.p.x, c.p.y, c.p.z], q: [c.q.x, c.q.y, c.q.z, c.q.w], s: e.sz }); } continue; }
      if (e.tr.cur.p.y < w.killY + 2) this.home(e); if (e.door) this.enter(e); }
  }
  home(e) { const h = e.tr.home, op = { k: 'put', i: this.L.indexOf(e), by: 0, p: [h.p.x, h.p.y, h.p.z], q: [h.q.x, h.q.y, h.q.z, h.q.w], s: e.s0 }; this.do(op); if (e.floats) { e.still = true; e.b.setGravityScale(0, true); } if (this.tell) this.tell(op); this.w.ev('poof', { x: h.p.x, y: h.p.y, z: h.p.z }, -1); }
  // a door in a thing: once it is big enough you can walk in
  enter(e) { const w = this.w, O = e.door, c = e.tr.cur, q = _q.copy(c.q).invert(); for (const p of w.players) { if ((p.pxT || 0) > w.time) continue; const v = _a.set(p.cur.p.x - c.p.x, p.cur.p.y - 0.68 * p.sz - c.p.y, p.cur.p.z - c.p.z).applyQuaternion(q).divideScalar(e.sz), dx = v.x - O.p[0], dy = v.y - O.p[1], dz = v.z - O.p[2], n = dx * O.n[0] + dz * O.n[1], s = dx * O.n[1] - dz * O.n[0]; if (O.h * e.sz < 1.2 * p.sz || Math.abs(s) > O.w / 2 || dy < -0.3 / e.sz || dy > O.h * 0.7 || n > 0.42 / e.sz || n < -0.5 / e.sz) continue; p.pxT = w.time + 1.2; p.releaseAll(); p.teleport(O.to[0] + (p.slot - 0.5) * 0.7 * (w.players.length > 1 ? 1 : 0), O.to[1] + 0.7, O.to[2]); p.warp = O.to[3]; w.ev('tele', { x: O.to[0], y: O.to[1] + 1, z: O.to[2] }, p.slot); w.ev('indoor', p.cur.p, p.slot, O.to[3]); } }
  visual() { const t = this.w.rtime ?? this.w.time; for (const e of this.L) if (e.still && !e.held) { e.mesh.rotation.y = t * 0.12; } }
}
const _a = new V3(), _b = new V3(), _q = new Q();

// a thing: fn builds it standing on the floor around x = z = 0. o: { yaw, s (size to begin with), min, max, dens, door: { p, n, w, h, to }, float (hangs in the air until somebody takes it) }
W.thing = function (x, y, z, fn, o = {}) {
  const w = this, P = w.persp || (w.persp = new Persp(w)), F = fuse(fn), box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const S of F.sol) for (const f of S.f) for (const p of f.p) for (let i = 0; i < 3; i++) { box[i] = Math.min(box[i], p[i]); box[i + 3] = Math.max(box[i + 3], p[i]); }
  const c = [0, 1, 2].map(i => (box[i] + box[i + 3]) / 2), s = o.s || 1, H = [], pl = [], pts = new Map(), add = p => pts.set(p.map(v => Math.round(v * 50)).join(), p); F.geo.translate(-c[0], -c[1], -c[2]);
  for (const S of F.sol) { if (S.tag === 'ghost') continue; const h = []; for (const f of S.f) { const m = [0, 0, 0]; f.p.forEach((p, i) => { const q = p.map((v, k) => v - c[k]), r = f.p[(i + 1) % f.p.length]; h.push(...q); add(q); add(q.map((v, k) => (v + r[k] - c[k]) / 2)); q.forEach((v, k) => { m[k] += v / f.p.length; }); }); add(m); } H.push(h); pl.push(S.f.map(f => { const p = f.p[0]; return [f.n, f.n[0] * (p[0] - c[0]) + f.n[1] * (p[1] - c[1]) + f.n[2] * (p[2] - c[2])]; })); }
  let L = [...pts.values()]; if (L.length > 90) { const far = p => Math.hypot(...p); L = L.sort((a, b) => far(b) - far(a)).filter((p, i) => i < 50 || i % Math.ceil(L.length / 50) === 0).slice(0, 100); }
  const yaw = o.yaw || 0, off = new V3(c[0] * s, c[1] * s, c[2] * s).applyAxisAngle(Y, yaw), b = w.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.15).setAngularDamping(0.7).setCcdEnabled(true), x + off.x, y + off.y, z + off.z, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }), m = F.mesh(), g = new THREE.Group(); g.add(m); const tr = w.track(b, g, { respawn: false });
  const e = { b, tr, mesh: g, H, F: pl, pts: L, cols: [], sz: s, s0: s, min: o.min || 0.12, max: o.max || 12, dens: o.dens || 9, rad: Math.max(...L.map(p => Math.hypot(...p))), held: 0, door: o.door ? Object.assign({}, o.door, { p: o.door.p.map((v, i) => v - c[i]) }) : null, still: !!o.float, floats: !!o.float, name: o.name || '' }; P.L.push(e); P.size(e, s); if (o.float) b.setGravityScale(0, true); return e;
};
// a stretch of corridor that makes you smaller (or bigger) while it does the same itself: you only notice at the other end
W.shrink = function (x0, x1, y0, y1, z0, z1, s0, s1) { const w = this; w.devices.push({ kind: 'shrink', step: () => { for (const p of w.players) { const c = p.cur.p; if (c.x < x0 || c.x > x1 || c.y < y0 || c.y > y1 || c.z < z0 - 1.2 || c.z > z1 + 1.2) continue; const k = cl((c.z - z0) / (z1 - z0), 0, 1), s = Math.round((s0 + (s1 - s0) * k) * 20) / 20; if (Math.abs(p.sz - s) > 0.02 && !(p.titanT > 0)) p.setSize(s); } } }); };
// a room in which everybody has a certain size (also after a fall)
W.sizeRoom = function (x0, x1, y0, y1, z0, z1, s) { const w = this; w.devices.push({ kind: 'sizeRoom', step: () => { for (const p of w.players) { const c = p.cur.p; if (c.x > x0 && c.x < x1 && c.y > y0 && c.y < y1 && c.z > z0 && c.z < z1 && Math.abs(p.sz - s) > 0.02) p.setSize(s); } } }); };
