// The story in chapters (13.0): each chapter is a place of its own with two tools of its own. Nobody gets through alone - whoever plays
// alone is both of them in turn. Here is what all chapters share: how they run, where one comes back, how friends find each other again,
// and the things that want two pairs of hands. The missions of the island are in saga.js; this stands on the same ground.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { World, Player } from './world.js';
import { Saga } from './saga.js';
import { UMB, BLOW, MINT, SAUCE } from './tools.js';
import { FIRE, AIM } from './guns.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, W = World.prototype, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, D = R.ColliderDesc, GW = 0x0001ffff, DT = 1 / 60, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ss = k => k * k * (3 - 2 * k), r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000, XF = R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_KINEMATIC;
export const CHAPTERS = [];   // in order: { n, id (of the level), phases }

export class Tale extends Saga {
  constructor(w, ch) {
    super(w); this.ch = ch; this.M = [ch]; w.tale = this; this.vals = []; this.pulls = []; this.softs = new Set(); this.gentle = true; this.tools = null; this.callOK = true;
    w.floorAt = (x, z) => { const h = w.pw.castRay(new R.Ray({ x, y: 13, z }, { x: 0, y: -1, z: 0 }), 40, true, XF); return h ? 13 - h.timeOfImpact : 0; };
  }
  // a number everybody knows about. what is seen follows it on each screen
  val(v = 0) { const q = { v, s: v }; this.vals.push(q); return q; }
  start(m, p = 0) { this.riding = false; this.hide = 0; this.callIf = null; this.callOK = true; this.later = []; super.start(0, p); }
  // something that happens a moment later
  after(s, fn) { (this.later || (this.later = [])).push([this.t + s, fn]); }
  // In Paytak these are parkours: no scenes, no talk, nobody explains anything. (The story that belongs to them is a game of its own.)
  *cut() { this.hush(); this.env.cut.on = false; this.frozen = false; yield; }
  *shot() { /* there is nothing to wait for */ }
  *cutEnd() { this.frozen = false; yield* this.wait(0.05); }
  line() { /* nobody says it */ }
  *say() { /* nor this */ }
  obj() { /* nor writes it down */ }
  *flow() {
    const M = this.ch; for (; this.ph < M.phases.length; this.ph++) { this.env.save(M.n, this.ph); this.sp = null; this.out = this.wet = null; this.clearPulls(); if (!this.ph) this.retry = true; yield* M.phases[this.ph](this, this.w); this.retry = false; }
    this.mark(null); this.bar(null); this.run = null; this.w.finish(this.live.find(p => !p.idle) || this.live[0] || this.w.players[0]);
  }
  // big letters: the chapter begins
  title() { this.ev('tlt', null, this.ch.n); }
  // everybody gets what he needs: the first and the third the one, the others the other
  give(a, b) { this.tools = a ? [a, b] : null; for (const p of this.crew) { p.item = a ? this.tools[p.slot & 1] : 0; p.itemN = a ? 1 : 0; p.umb = 0; } }
  arm() {}
  clear() { super.clear(); this.clearPulls(); this.spawnFn = this.onBlown = this.helper = this.danger = this.out = this.wet = null; this.riding = false; this.callIf = null; this.callOK = true; for (const p of this.crew) { p.frame = null; p.busy = false; } if (this.tools) this.give(...this.tools); }
  // who is on which side: those with the first tool, those with the second
  side(k) { return this.crew.filter(p => (p.slot & 1) === k); }
  get many() { return this.crew.filter(p => !p.idle).length; }

  /* ---------- where one comes back ---------- */
  spawn(p) { if (this.spawnFn) return this.spawnFn(p); const t = this.t, again = t - (p.spT ?? -9) < 3.5; p.spN = again ? (p.spN || 0) + 1 : 0; p.spT = t; const s = p.spN > 1 && p.okF || p.okAt; if (p.spN > 1 && p.okF) p.okAt = p.okN = p.okF; /* (twice in a row from the same narrow place: then from where there is room to stand) */ if (s && !this.sp0) return s; const m = this.live.find(q => q !== p && q.flop <= 0 && q.ground); if (m) return { x: m.cur.p.x - S(m.facing) * 1.2, y: m.cur.p.y - 0.68, z: m.cur.p.z - C(m.facing) * 1.2, yaw: m.facing }; const q = this.sp0 || this.sp; return q ? { x: q.x, y: q.y ?? this.floor(q.x, q.z), z: q.z, yaw: q.yaw } : null; }
  // is there floor all round him?
  firm(c, p) { let n = 0; for (const [x, z] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) { const h = this.w.pw.castRay(new R.Ray({ x: c.x + x, y: c.y, z: c.z + z }, { x: 0, y: -1, z: 0 }), 1.1, true, XF, undefined, undefined, undefined, p.filterOwn); if (h && h.timeOfImpact > 0.3 && !(h.collider.parent() && !h.collider.parent().isFixed())) n++; } return n > 3; }
  died(p) { this.falls = (this.falls || 0) + 1; if (p) p.okN = null; if (!this.run || this.bad || this.gentle) return; if (this.crew.every(q => q.dead || q.idle)) this.fail('sgDead'); }
  place(x, z, yaw, o = {}) { super.place(x, z, yaw, o); for (const p of this.crew) { p.okAt = p.okN = p.okF = p.okFn = { x, y: (o.y ?? this.floor(x, z)) + 0.05, z, yaw }; p.umb = 0; if (this.tools) { p.item = this.tools[p.slot & 1]; p.itemN = 1; } } }
  // the one who waits comes over
  call(id) {
    const p = this.w.players.find(q => q.id === id); if (!p || p.dead || this.frozen || !this.callOK || !p.ground || p.seat || this.callIf && this.crew.some(q => q !== p && q.idle && !this.callIf(p, q))) { if (p) this.w.ev('tlno', p.cur.p, p.slot); return; } const f = p.facing; let n = 0;
    for (const q of this.crew) if (q !== p && q.idle && !q.dead && !q.busy) { const s = n++ % 2 ? -1 : 1, x = p.cur.p.x - S(f) * 0.25 + C(f) * s * 1.1, z = p.cur.p.z - C(f) * 0.25 - S(f) * s * 1.1, a = q.cur.p, from = [r2(a.x), r2(a.y), r2(a.z)], y = p.cur.p.y + 0.12; if (q.seat) this.w.leaveSeat(q); if (q.flop > 0) q.getUp(true); const free = !this.w.pw.castRay(new R.Ray(p.cur.p, { x: (x - p.cur.p.x) / 1.13, y: 0, z: (z - p.cur.p.z) / 1.13 }), 1.45, true, XF); q.teleport(free ? x : p.cur.p.x, y, free ? z : p.cur.p.z); q.facing = q.input.yaw = f; q.umb = 0; this.w.ev('tlc', { x, y, z }, q.slot, from); }
  }

  /* ---------- something hangs down on a string: jump, hold on, and your weight does the rest ---------- */
  // o: { len: string above it, on(p), need: how many have to hang there, drop: how far it comes down, c: colour }
  pull(x, y, z, o = {}) {
    const w = this.w, k = this.val(0), hot = this.val(0), c = { x, y, z, k, hot, o, on: false, done: false, who: [], drop: o.drop ?? 1.6 }; this.pulls.push(c); const g = new THREE.Group(), M = w.M, col = o.c || '#e0483a'; const add = (geo, m, X = 0, Y = 0, Z = 0) => { const q = new THREE.Mesh(geo, typeof m === 'string' ? M.get(m) : m); q.position.set(X, Y, Z); q.castShadow = true; g.add(q); return q; };
    const L = o.len || 14; add(new THREE.CylinderGeometry(0.045, 0.045, L, 8), 'canvas:#d9cba8:0.9', 0, L / 2 + 0.3, 0); add(new THREE.LatheGeometry([[0.001, -0.62], [0.20, -0.56], [0.34, -0.36], [0.36, -0.14], [0.24, 0.10], [0.13, 0.30], [0.10, 0.42], [0.001, 0.44]].map(p => new THREE.Vector2(...p)), 26), 'veneer:#c98a4a:0.35'); for (const v of [-0.40, -0.02]) add(new THREE.TorusGeometry(v < -0.2 ? 0.335 : 0.315, 0.035, 8, 28).rotateX(H), 'plain:' + col + ':0.4', 0, v, 0); const ring = add(new THREE.TorusGeometry(0.62, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false }), 0, -0.1, 0); ring.castShadow = false; g.position.set(x, y, z); g.userData.noBatch = true; w.root.add(g); c.g = g;
    w.anim.push((t, dt) => { k.s += (k.v - k.s) * Math.min(1, dt * 14); g.position.y = y - k.s * c.drop; const sw = (1 - k.v) * 0.05; g.rotation.set(S(t * 1.3 + x) * sw, 0, S(t * 1.1 + z) * sw); hot.s += (hot.v - hot.s) * Math.min(1, dt * 6); ring.visible = hot.s > 0.02; ring.material.opacity = hot.s * (0.55 + S(t * 4) * 0.25); ring.scale.setScalar(1 + S(t * 4) * 0.08); ring.rotation.y = t * 1.2; }); return c;
  }
  // from now on it can be used, or it cannot
  hang2(c, on = true) { for (const p of c.who) { p.busy = false; p.offT = this.t + 1; } c.on = on; c.done = false; c.k.v = 0; c.hot.v = on ? 1 : 0; c.t = 0; c.who.length = 0; return c; }
  clearPulls() { for (const c of this.pulls) { for (const p of c.who) p.busy = false; c.who.length = 0; } }
  pullStep(dt) {
    for (const c of this.pulls) {
      if (!c.on) continue; const need = Math.min(c.o.need ? c.o.need(this) : 1, this.crew.length), hy = c.y - c.k.v * c.drop; if (!c.done) for (const p of this.crew) { if (p.busy || p.dead || p.flop > 0 || p.ground || c.who.includes(p) || (p.offT || 0) > this.t) continue; const q = p.cur.p; if (Math.hypot(q.x - c.x, q.z - c.z) < 1.15 && Math.abs(q.y + 0.95 - hy) < 1.05) { c.who.push(p); p.busy = true; p.umb = 0; this.w.ev('tlh', { x: c.x, y: hy, z: c.z }, p.slot); } }
      // whoever only waits comes along when all of them have to hang there
      if (!c.done && c.who.length && c.who.length < need) { const q = this.crew.find(p => p.idle && !p.dead && !p.busy && !c.who.includes(p)); if (q && (c.wt = (c.wt || 0) + dt) > 0.45) { c.wt = 0; const a = q.cur.p, from = [r2(a.x), r2(a.y), r2(a.z)]; if (q.flop > 0) q.getUp(true); q.teleport(c.x + 0.5, hy - 1.0, c.z); q.umb = 0; q.busy = true; c.who.push(q); this.w.ev('tlc', { x: c.x + 0.5, y: hy - 1, z: c.z }, q.slot, from); this.w.ev('tlh', { x: c.x, y: hy, z: c.z }, q.slot); } } else c.wt = 0;
      const n = c.who.length; if (n) { const want = n >= need ? 1 : 0.22 * n / need; c.k.v += cl(want - c.k.v, -dt * 1.5, dt * (n >= need ? 2.1 : 0.8)); } else if (!c.done) c.k.v = Math.max(0, c.k.v - dt * 1.4);
      c.who.forEach((p, i) => { const a = i / Math.max(1, n) * PI * 2, X = c.x + (n > 1 ? S(a) * 0.55 : 0), Z = c.z + (n > 1 ? C(a) * 0.55 : 0), b = p.body, q = b.translation(), Y = c.y - c.k.v * c.drop - 1.0; b.setLinvel({ x: (X - q.x) * 14, y: (Y - q.y) * 14, z: (Z - q.z) * 14 }, true); p.vel.set(0, 0, 0); p.launched = 0; p.airT = 0.05; p.lastVy = 0; if (p.input.jump && !p.jumpHeld && !c.done && (c.k.v < 0.9 || c.o.keep)) { p.offT = this.t + 0.5; p.busy = false; b.setLinvel({ x: S(p.facing) * 3, y: 6, z: C(p.facing) * 3 }, true); c.who[i] = null; } p.jumpHeld = p.input.jump; }); c.who = c.who.filter(Boolean);
      if (!c.done && !c.o.keep && n >= need && c.k.v >= 0.999) { c.done = true; c.t = 0; c.hot.v = 0; this.w.ev('tlk', { x: c.x, y: hy, z: c.z }, c.who[0].slot); if (c.o.on) c.o.on(c.who[0]); } if (c.done) { c.t += dt; if (c.t > 0.25 && c.who.length) { for (const p of c.who) { p.busy = false; p.offT = this.t + 1; p.airT = 0.2; } c.who.length = 0; } if (c.o.back && c.t > c.o.back) this.hang2(c); }
    }
  }

  /* ---------- a paper windmill: blown at, it turns, and slows down again ---------- */
  mill(x, y, z, yaw, r, o = {}) {
    const w = this.w, k = this.val(0), g = new THREE.Group(), rot = new THREE.Group(), M = w.M, cols = o.cols || ['#e0483a', '#f3c23a', '#3f8fd0', '#4fae62'], N = 8; const A = [], B = [], I = []; for (let i = 0; i < N; i++) { const a = i / N * PI * 2, b = (i + 0.62) / N * PI * 2, c1 = (i + 1) / N * PI * 2, P = [], K = [], q = 7; for (let u = 0; u <= q; u++) for (let v = 0; v <= 3; v++) { const e = u / q, an = mix(a, b, v / 3 * 0.9), rr = r * e, tw = (v / 3) ** 1.6 * e * r * 0.26; P.push(C(an) * rr, S(an) * rr, tw + 0.04); K.push(...new THREE.Color(cols[i % cols.length]).multiplyScalar(v === 3 ? 0.82 : 1).toArray()); } const n0 = A.length / 3; A.push(...P); B.push(...K); for (let u = 0; u < q; u++) for (let v = 0; v < 3; v++) { const s = n0 + u * 4 + v; I.push(s, s + 4, s + 1, s + 1, s + 4, s + 5); } void c1; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(B, 3)); geo.setIndex(I); geo.computeVertexNormals(); const f = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })); f.castShadow = true; rot.add(f); const pin = new THREE.Mesh(new THREE.SphereGeometry(r * 0.09, 18, 12), M.get('plain:#c99a45:0.3:0.75')); pin.position.z = r * 0.22; rot.add(pin); g.add(rot); if (o.pole !== 0) { const L = o.pole ?? y, s = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, L, 12), M.get('veneer:#dcb785:0.6')); s.position.set(0, -L / 2, -0.16); s.castShadow = true; g.add(s); } g.position.set(x, y, z); g.rotation.y = yaw; g.userData.noBatch = true; w.root.add(g);
    let a = 0; w.anim.push((t, dt) => { k.s += (k.v - k.s) * Math.min(1, dt * 6); a += k.s * dt * 15; rot.rotation.z = -a; }); const q = { k, x, y, z, off: false, power: o.power ?? 0.24 }; (w.airs || (w.airs = [])).push({ x, y, z, r: r * 0.92, on: s => { if (!q.off) { k.v = Math.min(1, k.v + q.power * (0.35 + 0.65 * s)); q.fed = this.t; } } }); w.devices.push({ kind: 'mill', step: dt => { if (this.t - (q.fed ?? -9) > 0.35) k.v = Math.max(0, k.v - dt * (o.slow ?? 0.30)); } }); return q;
  }

  /* ---------- something that goes from one place to another: a plank that falls, a lift, a flap ---------- */
  // at(k) gives { p: [x, y, z], rx, ry, rz }; it is told with .to(k, seconds, how)
  piece(fn, at, o = {}) {
    const w = this.w, a0 = at(0), q = w.solid(...a0.p, fn, {}), e = new THREE.Euler(0, 0, 0, 'YXZ'), z = new Q4(), T = { k: 0, a: 0, b: 0, t: 0, T: 0, q, ease: ss }; const put = (k, jump) => { const m = at(k), p = { x: m.p[0], y: m.p[1], z: m.p[2] }; z.setFromEuler(e.set(m.rx || 0, m.ry || 0, m.rz || 0)); if (jump) { q.b.setTranslation(p, true); q.b.setRotation(z, true); for (const c of [q.prev, q.cur]) { c.p.set(p.x, p.y, p.z); c.q.copy(z); } } else { q.b.setNextKinematicTranslation(p); q.b.setNextKinematicRotation(z); } }; if (o.cam !== false) (w.camSolid || (w.camSolid = new Set())).add(q.b.handle); if (o.nograb !== false) w.meta.set(q.b.handle, Object.assign(w.meta.get(q.b.handle) || {}, { nograb: true }));
    T.set = k => { T.k = T.a = T.b = k; T.T = 0; T.then = null; put(k, true); }; T.to = (k, sec, ease, then) => { T.a = T.k; T.b = k; T.t = 0; T.T = sec; T.ease = ease || ss; T.then = then; }; T.go = k => { T.k = k; T.T = 0; put(k); }; w.devices.push({ kind: 'piece', step: dt => { if (!T.T) { if (T.live) put(T.k); return; } T.t += dt; const u = cl(T.t / T.T); T.k = mix(T.a, T.b, T.ease(u)); put(T.k); if (u >= 1) { T.T = 0; T.k = T.b; const f = T.then; T.then = null; if (f) f(); } } }); put(0, true); return T;
  }

  /* ---------- whoever plays alone: the other one lends a hand ---------- */
  // he goes on blowing when he was left blowing; he blows at a parasol that opens in front of him; carried by a breath, he steers for the
  // thing that wants to be pulled; and he holds the paper against whatever flies at him
  mate(p) {
    const I = p.input, c = p.cur.p, see = (x, y, z) => { const X = x - c.x, Y = y - c.y - 0.2, Z = z - c.z, L = Math.hypot(X, Y, Z); return L < 0.6 || !this.w.pw.castRay(new R.Ray({ x: c.x, y: c.y + 0.2, z: c.z }, { x: X / L, y: Y / L, z: Z / L }), L - 0.5, true, XF); }; I.mx = I.mz = 0; I.jump = false; I.bk = 0; if (this.frozen || p.busy || p.seat || p.dead || p.flop > 0) return; const face = (x, y, z) => { I.yaw = Math.atan2(x - c.x, z - c.z); I.pitch = Math.atan2(y - c.y - 0.15, Math.hypot(x - c.x, z - c.z)); };
    if (this.helper && this.helper(p, I, face, see)) return;
    if (p.item === BLOW) {
      let b = null, bd = 13.5; for (const q of this.crew) { if (q === p || q.dead || q.item !== UMB || !q.umb) continue; const e = q.cur.p, d = Math.hypot(e.x - c.x, e.y - c.y, e.z - c.z); if (d < bd && see(e.x, e.y, e.z)) { bd = d; b = q; } } if (b) { const e = b.cur.p; face(e.x, e.y - 0.1, e.z); I.bk = FIRE; p.kept = null; return; }
      if (p.kept) { I.yaw = p.kept[0]; I.pitch = p.kept[1]; I.bk = FIRE; } return;
    }
    // a bottle that was left spraying goes on
    if ((p.item === MINT || p.item === SAUCE) && p.kept) { I.yaw = p.kept[0]; I.pitch = p.kept[1]; I.bk = FIRE; return; }
    if (p.item === UMB) {
      if (p.waft > 0 || p.umb === 1 && !p.ground) { let b = null, bd = 15; for (const q of this.pulls) if (q.on && !q.done) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < bd && q.y > c.y - 2.5) { bd = d; b = q; } } for (const q of this.lands || []) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < bd && c.y - 0.6 > q.y) { bd = d; b = q; } } if (b) { const X = b.x - c.x, Z = b.z - c.z, L = Math.hypot(X, Z) || 1, k = Math.min(1, L / 1.6); I.mx = X / L * k; I.mz = Z / L * k; I.yaw = Math.atan2(X, Z); if (b.y != null && !b.k && L < 0.9) p.autoT = 0; } else { const v = p.body.linvel(); I.mx = cl(-v.x * 0.12, -0.6, 0.6); I.mz = cl(-v.z * 0.12, -0.6, 0.6); } }
      const d = this.danger && this.danger(p); if (d) { I.yaw = Math.atan2(-d.x, -d.z); I.pitch = 0; I.bk = AIM; }
    }
  }

  step(dt) {
    for (const p of this.crew) if (p.idle) this.mate(p); else p.kept = null;
    // the last solid ground somebody stood on
    for (const p of this.crew) { if (p.ground && p.flop <= 0 && !p.dead && !p.busy && !p.groundBody && !this.softs.has(p.groundCol)) { if ((p.okT = (p.okT || 0) + dt) > 0.28) { p.okT = 0; const c = p.cur.p; if (p.okN) p.okAt = p.okN; p.okN = { x: c.x, y: c.y - 0.66, z: c.z, yaw: p.facing }; if (!p.okAt) p.okAt = p.okN; if (this.firm(c, p)) { p.okF = p.okFn || p.okN; p.okFn = p.okN; } } } else p.okT = Math.min(0, p.okT || 0); if (this.tools && !p.dead && p.item !== this.tools[p.slot & 1]) { p.item = this.tools[p.slot & 1]; p.itemN = 1; } }
    if (this.later && this.later.length) { const L = this.later; this.later = []; for (const q of L) if (q[0] <= this.t) q[1](); else this.later.push(q); }
    this.pullStep(dt); super.step(dt);
  }
  pack() { const o = super.pack(); o.v = this.vals.map(q => r3(q.v)); o.hd = this.hide | 0; o.ph = this.ph; return o; }
}
// a friend's screen: the numbers from over there
const applyX = W.applyExtra; W.applyExtra = function (s) { applyX.call(this, s); if (this.tale && s.sg && this.tale.net && this.tale.net.v) this.tale.net.v.forEach((v, i) => { if (this.tale.vals[i]) this.tale.vals[i].v = v; }); };
// bouncing at the end of a fall
export const thud = u => { const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) return n * (u -= 1.5 / d) * u + 0.75; if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + 0.9375; return n * (u -= 2.625 / d) * u + 0.984375; };
export { UMB, BLOW }; void V3; void D; void GW; void DT; void Player;
