// One special power per character, picked in the wardrobe and unlocked with the stars from the levels. The host works everything
// out, so friends see (and feel) each other's powers.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { Player, World, PLAYER } from './world.js';
const V3 = THREE.Vector3, D = R.ColliderDesc, GW = 0x0001ffff, XS = R.QueryFilterFlags.EXCLUDE_SENSORS;
// need: stars it takes; auto: works with the jump button; cd: seconds until it is ready again
export const POWERS = [
  { id: 'hop', icon: '🦘', need: 0, auto: true }, { id: 'glide', icon: '☂️', need: 0, auto: true }, { id: 'dash', icon: '💨', need: 4, cd: 1.2 }, { id: 'cloud', icon: '☁️', need: 9, cd: 0.9 },
  { id: 'tiny', icon: '🐜', need: 15, cd: 0.5 }, { id: 'titan', icon: '🦍', need: 22, cd: 9 }, { id: 'grip', icon: '🪠', need: 30, cd: 0.9 }, { id: 'twin', icon: '🗿', need: 40, cd: 1 }, { id: 'none', icon: '🚫', need: 0 }
];
export const POWER_IDS = POWERS.map(p => p.id), powerOf = id => POWERS.find(p => p.id === id) || POWERS[0];
const P = Player.prototype, W = World.prototype;

// stone copies wait below the world until somebody needs one; they exist from the start so that everybody has the same list of bodies
W.initPowers = function (on) {
  this.powers = !!on; if (!on) return; this.twins = [];
  for (let s = 0; s < 4; s++) {
    const g = new THREE.Group(), m = this.M.get('stoneplain'), put = (geo, x, y, z, k = 1) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.scale.setScalar(k); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    put(new THREE.CapsuleGeometry(0.4, 0.34, 8, 22), 0, -0.1, 0); put(new THREE.SphereGeometry(0.33, 22, 16), 0, 0.5, 0).scale.set(1, 1.12, 1); put(new THREE.CylinderGeometry(0.52, 0.56, 0.14, 22), 0, -0.62, 0); for (const q of [-1, 1]) { put(new THREE.CapsuleGeometry(0.075, 0.42, 4, 10), q * 0.44, -0.05, 0.06).rotation.z = q * 0.22; put(new THREE.SphereGeometry(0.06, 10, 8), q * 0.12, 0.56, 0.29); }
    const b = this.body(R.RigidBodyDesc.fixed().setLinearDamping(0.1).setAngularDamping(1.5), s * 3, -900, 0); this.pw.createCollider(D.cylinder(0.68, 0.46).setDensity(100).setFriction(1).setCollisionGroups(GW), b); this.twins.push(this.track(b, g, { respawn: false }));
  }
};
// a cloud to stand on: solid for a few seconds (only the host needs the body, everybody draws it when the event arrives)
function cloudAt(w, x, y, z, slot) {
  const b = w.pw.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z)), c = w.pw.createCollider(D.cuboid(0.85, 0.16, 0.85).setFriction(1).setCollisionGroups(GW), b), o = { b, c, t: 4.4, h: c.handle };
  (w.clouds || (w.clouds = [], w.devices.push({ kind: 'clouds', step: dt => { for (let i = w.clouds.length - 1; i >= 0; i--) { const q = w.clouds[i]; q.t -= dt; if (q.t <= 0) { for (const p of w.players) p.dropBody(q.b.handle); w.pw.removeRigidBody(q.b); w.clouds.splice(i, 1); } } } }), w.clouds)).push(o); w.ev('cloud', { x, y, z }, slot, 4.4); return o;
}
const free = (p, y1) => { const c = p.body.translation(); for (const [x, z] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (p.w.pw.castRay(new R.Ray({ x: c.x + x, y: c.y, z: c.z + z }, { x: 0, y: 1, z: 0 }), y1, true, XS, undefined, undefined, undefined, p.filterOwn)) return false; return true; };
P.setSize = function (k) {
  const o = this.sz; if (o === k) return true; if (k > o && !free(this, 1.36 * k - 0.68 * o)) return false; const p = this.body.translation(); this.releaseAll(); this.sz = k;
  // a new collider, not setShape: contacts that are kept from the step before would still have the old size and push the body back up
  const c = this.col, pw = this.w.pw, n = D.capsule(PLAYER.half * k, PLAYER.rad * k).setDensity(PLAYER.density / (k * k * k)).setFriction(c.friction()).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(c.restitution()).setCollisionGroups(c.collisionGroups()); pw.removeCollider(c, false); this.col = pw.createCollider(n, this.body);
  this.body.setTranslation({ x: p.x, y: p.y + 0.68 * (k - o) + (k > o ? 0.03 : 0), z: p.z }, true); this.readCur(); return true;
};
// called every step before the jump is worked out
P.usePower = function (dt, mv, hanging) {
  { const h = this.w.hard; if (h && this.w.cp >= h.cp && this.w.cp <= h.last) return; }   // on the hard way everybody has only two hands and a jump
  const w = this.w, inp = this.input, b = this.body, id = w.powers && !this.sky ? this.pwid : 'none', key = !!(inp.bk & 4), edge = key && !this.pkHeld; this.pkHeld = key; this.pcd = Math.max(0, this.pcd - dt); this.gliding = false;
  if (this.ground || hanging) { this.airUse = 0; if (!(w.clouds && w.clouds.some(c => c.h === this.groundCol))) this.cloudN = 0; }
  if (this.dashT > 0) { this.dashT -= dt; if (this.dashT <= 0) { const v = b.linvel(), s = Math.hypot(v.x, v.z), k = s > 8 ? 8 / s : 1; b.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true); this.punch = this.sz > 1 ? 4 : 1; } }
  if (this.titanT > 0) { this.titanT -= dt; if (this.titanT <= 0) { this.setSize(1); this.punch = 1; this.str = 1; this.pcd = 9; w.ev('shrink', this.cur.p, this.slot); } }
  if (this.wantBig && this.setSize(1)) { this.wantBig = false; w.ev('grow', this.cur.p, this.slot); }
  if (this.tow) { this.stepTow(dt); return; }
  if (id === 'none') return; const v = b.linvel(), je = inp.jump && !this.jumpHeld;
  if (id === 'hop') { if ((je || edge) && !this.ground && this.coyote <= 0 && !this.airUse && !hanging && this.launched <= 0 && this.dizzy <= 0) { this.airUse = 1; b.setLinvel({ x: v.x + inp.mx * 1.2, y: 8.7, z: v.z + inp.mz * 1.2 }, true); this.jumpAt = w.time; this.jumpBuf = 0; this.airT = 0.05; this.screamed = false; this.stats.jumps++; w.ev('hop', this.cur.p, this.slot); } return; }
  if (id === 'glide') { if ((inp.jump || key) && !this.ground && !hanging && this.launched <= 0 && this.airT > 0.16 && v.y < -0.4) { this.gliding = true; const s = mv > 0.05 ? 7.4 : 0, k = Math.min(1, dt * 2.4); b.setLinvel({ x: v.x + (inp.mx * s - v.x) * k * (mv > 0.05 ? 1 : 0.25), y: v.y + (-1.9 - v.y) * Math.min(1, dt * 9), z: v.z + (inp.mz * s - v.z) * k * (mv > 0.05 ? 1 : 0.25) }, true); this.screamed = true; } return; }
  if (!edge || this.pcd > 0 || this.dizzy > 0) { if (edge && this.pcd > 0) w.ev('nopw', this.cur.p, this.slot); return; }
  const f = this.facing, dx = mv > 0.2 ? inp.mx / mv : Math.sin(f), dz = mv > 0.2 ? inp.mz / mv : Math.cos(f), c = this.cur.p, cd = powerOf(id).cd;
  if (id === 'dash') { if (!this.ground && this.airUse) return; this.airUse = 1; this.releaseAll(); b.setLinvel({ x: dx * 17.5, y: this.ground ? 1.4 : Math.max(1.6, v.y * 0.3), z: dz * 17.5 }, true); this.facing = Math.atan2(dx, dz); this.launched = 0.24; this.dashT = 0.24; this.punch = 3.4; this.pcd = cd; w.ev('dash', c, this.slot, Math.round(this.facing * 100) / 100); }
  else if (id === 'cloud') { const air = !this.ground && !hanging; if (air && this.cloudN >= 3) return; this.cloudN++; const fy = c.y - 0.68 * this.sz; if (air) { cloudAt(w, c.x, fy - 0.2, c.z, this.slot); if (v.y < 0) b.setLinvel({ x: v.x * 0.6, y: 0, z: v.z * 0.6 }, true); } else cloudAt(w, c.x + dx * 1.7, fy + 1.15, c.z + dz * 1.7, this.slot); this.pcd = cd; }
  else if (id === 'tiny') { if (this.sz < 1) { if (!this.setSize(1)) { this.wantBig = true; return; } w.ev('grow', c, this.slot); } else { this.setSize(0.5); w.ev('shrink', c, this.slot); } this.pcd = cd; }
  else if (id === 'titan') { if (!this.setSize(1.5)) return; this.titanT = 9; this.punch = 4; this.str = 2.6; this.pcd = 9; w.ev('titan', c, this.slot); }
  else if (id === 'grip') { if (this.shootGrip()) this.pcd = cd; else { this.pcd = 0.35; w.ev('nopw', c, this.slot); } }
  else if (id === 'twin') { const t = w.twins[this.slot & 3]; if (!t) return; if (!free(this, 2.1)) return; for (const q of w.players) q.dropBody(t.body.handle); const s = Math.sin(f / 2), co = Math.cos(f / 2), y = c.y - 0.68 * this.sz + 0.7; t.body.setBodyType(R.RigidBodyType.Dynamic, true); t.body.setTranslation({ x: c.x, y, z: c.z }, true); t.body.setRotation({ x: 0, y: s, z: 0, w: co }, true); t.body.setLinvel({ x: 0, y: 0, z: 0 }, true); t.body.setAngvel({ x: 0, y: 0, z: 0 }, true); t.buf.length = 0; this.releaseAll(); b.setTranslation({ x: c.x, y: y + 0.68 + 0.68 * this.sz + 0.06, z: c.z }, true); b.setLinvel({ x: 0, y: 3.4, z: 0 }, true); this.hands.forEach((h, i) => h.setTranslation({ x: c.x + (i ? 0.4 : -0.4), y: y + 1.5, z: c.z }, true)); this.readCur(); this.savePrev(); this.pcd = cd; w.ev('twin', { x: c.x, y, z: c.z }, this.slot); }
};
// the sucker: shoots where you look, sticks to anything and pulls you there; light things are pulled to you instead
P.shootGrip = function () {
  const w = this.w, c = this.cur.p, o = { x: c.x, y: c.y + 0.85, z: c.z }, yw = this.input.yaw, pt = this.input.pitch; let best = null;
  for (const [a, e] of [[0, 0], [0, 0.07], [0.07, 0], [-0.07, 0], [0, -0.07], [0, 0.15], [0.14, 0.05], [-0.14, 0.05], [0, 0.24]]) { const cy = Math.cos(pt + e), d = { x: Math.sin(yw + a) * cy, y: Math.sin(pt + e), z: Math.cos(yw + a) * cy }, h = w.pw.castRayAndGetNormal(new R.Ray(o, d), 17, true, XS, undefined, undefined, undefined, this.filterOwn); if (h && h.timeOfImpact > 1.6) { best = { h, d, t: h.timeOfImpact }; break; } }
  if (!best) return false; const b = best.h.collider.parent(), pt3 = { x: o.x + best.d.x * best.t, y: o.y + best.d.y * best.t, z: o.z + best.d.z * best.t }, light = b && b.isDynamic() && b.mass() < 70 && !w.isPlayerPart(b); let loc = null; if (b) { const t = b.translation(), q = new THREE.Quaternion().copy(b.rotation()).invert(); loc = new V3(pt3.x - t.x, pt3.y - t.y, pt3.z - t.z).applyQuaternion(q); }
  this.releaseAll(); this.tow = { b, loc, at: new V3(pt3.x, pt3.y, pt3.z), t: 0, light, best: 1e9, stuck: 0, up: best.h.normal.y > 0.6 }; w.ev('grip', pt3, this.slot); return true;
};
P.stepTow = function (dt) {
  const T = this.tow, w = this.w, b = this.body, c = this.cur.p; T.t += dt; let ok = true; if (T.b) { try { const t = T.b.translation(), q = T.b.rotation(); T.at.copy(T.loc).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)).add(new V3(t.x, t.y, t.z)); } catch (e) { ok = false; } }
  const dx = T.at.x - c.x, dy = T.at.y + (T.up ? 0.8 : 0.35) - c.y, dz = T.at.z - c.z, d = Math.hypot(dx, dy, dz) || 1; if (d > T.best - 0.02) T.stuck += dt; else { T.stuck = 0; T.best = d; }
  if (T.light && ok) { const m = T.b.mass(), v = T.b.linvel(), s = Math.min(15, d * 5); T.b.applyImpulse({ x: m * (-dx / d * s - v.x) * Math.min(1, dt * 9), y: m * ((-dy / d * s + 1.6) - v.y) * Math.min(1, dt * 9), z: m * (-dz / d * s - v.z) * Math.min(1, dt * 9) }, true); if (d < 1.7 || T.t > 1.6 || this.input.jump) this.tow = null; return; }
  if (!ok || d < (T.up ? 0.7 : 1.15) || T.t > 1.7 || T.stuck > 0.22 || (this.input.jump && !this.jumpHeld)) { this.tow = null; const v = b.linvel(), s = Math.hypot(v.x, v.z), k = s > 4.4 ? 4.4 / s : 1; /* slower than the bonk that knocks you over */ b.setLinvel({ x: v.x * k, y: T.up ? Math.max(2, v.y * 0.3) : 8.4, z: v.z * k }, true); this.vel.set(v.x * k, 8.4, v.z * k); this.launched = 0; this.airT = 0.05; this.lastVy = 0; this.screamed = false; return; }
  const v = b.linvel(), s = Math.min(19, 7 + T.t * 40), k = Math.min(1, dt * 14); b.setLinvel({ x: v.x + (dx / d * s - v.x) * k, y: v.y + (dy / d * s + 0.6 - v.y) * k, z: v.z + (dz / d * s - v.z) * k }, true); this.launched = Math.max(this.launched, 0.1); this.airT = 0.05; this.facing = Math.atan2(dx, dz);
};
// a giant lands: loose things fly up, whatever can break breaks
P.quake = function (vy) { const w = this.w, c = this.cur.p, r = 4.2, seen = new Set(); for (const b of w.bodiesIn(c.x, c.y - 0.6, c.z, r, 1.6, r)) { if (this.parts.has(b.handle) || seen.has(b.handle) || !b.isDynamic()) continue; seen.add(b.handle); const t = b.translation(), dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz) || 1, k = Math.max(0, 1 - d / r), m = Math.min(90, b.mass()), pl = w.isPlayerPart(b); b.applyImpulse({ x: dx / d * m * 4 * k, y: m * (pl ? 5 : 6) * k, z: dz / d * m * 4 * k }, true); } for (const g of w.smashes || []) if (!g.broken) { const b = g.box, dx = Math.max(0, b[0] - c.x, c.x - b[3]), dy = Math.max(0, b[1] - c.y, c.y - b[4] - 1), dz = Math.max(0, b[2] - c.z, c.z - b[5]); if (Math.hypot(dx, dy, dz) < 2) g.hit({ x: c.x, y: c.y - 0.6, z: c.z }, { x: 0, y: -8, z: 0 }, 1.4); } w.ev('quake', { x: c.x, y: c.y - 0.68 * this.sz, z: c.z }, this.slot, Math.min(1, -vy / 14)); };
P.resetPower = function () { this.tow = null; this.dashT = 0; this.titanT = 0; this.wantBig = false; this.punch = 1; this.str = 1; this.gliding = false; if (this.sz !== 1) this.setSize(1); };
