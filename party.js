// Messing about with friends (13.0): slaps, lifting and throwing each other, funny things to use on one another, traps on the floor and
// dances you can do together. The host works everything out; what everybody sees of it is drawn in partyview.js.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { Player, World, PLAYER } from './world.js';
const V3 = THREE.Vector3, P = Player.prototype, W = World.prototype, XS = R.QueryFilterFlags.EXCLUDE_SENSORS;
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), r2 = x => Math.round(x * 100) / 100, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------------- things you can find ---------------- */
// n: how often it works; w: how likely it is when you are first / last (races), or always (arena, levels)
export const ITEMS = [null,
  { id: 'cork', icon: '🔫', n: 1, w: [2, 4] }, { id: 'glove', icon: '🥊', n: 2, w: [2, 3] }, { id: 'banana', icon: '🍌', n: 3, w: [6, 1] }, { id: 'ice', icon: '🧊', n: 2, w: [2, 3] },
  { id: 'hook', icon: '🎣', n: 2, w: [1, 4] }, { id: 'swap', icon: '🔀', n: 1, w: [0, 3] }, { id: 'chick', icon: '🐔', n: 1, w: [1, 3] }, { id: 'bubble', icon: '🛡️', n: 1, w: [5, 1] },
  { id: 'rocket', icon: '🚀', n: 1, w: [0, 4] }, { id: 'pie', icon: '🥧', n: 2, w: [3, 2] }, { id: 'cake', icon: '🎂', n: 1, w: [1, 2] },
  { id: 'tomato', icon: '🍅', n: 99 } // only for those who watch from the balcony
];
export const itemNo = id => ITEMS.findIndex(q => q && q.id === id);
const I = {}; ITEMS.forEach((q, i) => { if (q) I[q.id] = i; });

/* ---------------- moves you can make for fun ---------------- */
// id, icon, how long it goes on (0: until you move)
export const EMOTES = [null, ['wave', '👋', 2.2], ['dance', '💃', 0], ['laugh', '😂', 2.4], ['halay', '🤝', 0], ['robot', '🤖', 0], ['chicken', '🐔', 0], ['zeybek', '🦅', 0], ['flex', '💪', 3.2], ['cry', '😭', 3.4], ['sit', '🧘', 0], ['bow', '🙇', 2], ['spin', '🌀', 0], ['clap', '👏', 2.4], ['point', '👉', 2.4], ['nono', '🙅', 2.2]];
const S = Math.sin, C = Math.cos, beat = 1.9;
// where a hand goes: [sideways away from the body, up, forward] from the shoulder. i: 0 left, 1 right
const HANDS = {
  5: (t, i) => { const q = Math.floor(t * 3.2), a = [[0.35, 0.05, 0.45], [0.55, 0.45, 0.05], [0.1, -0.3, 0.55], [0.6, -0.05, 0.1]][(q + i * 2) % 4]; return a; },
  6: (t, i) => { const f = Math.abs(S(t * beat * Math.PI * 2)); return [0.46 + f * 0.18, -0.12 + f * 0.3, 0.02]; },
  7: (t, i) => { const a = t * 0.9; return [0.92, 0.18 + S(a + i * Math.PI) * 0.16, 0.12 + C(a) * 0.1]; },
  8: (t, i) => { const k = 0.5 + 0.5 * S(t * 4 + i); return [0.42 + k * 0.05, 0.34 + k * 0.1, 0.02]; },
  9: (t, i) => [-0.16, 0.42 + S(t * 22 + i * 2) * 0.03, 0.42],
  10: (t, i) => [0.14, -0.42, 0.3],
  11: (t, i) => [i ? -0.1 : 0.06, i ? -0.2 : -0.45, i ? 0.4 : -0.24],
  12: (t, i) => [0.86, 0.1, 0],
  13: (t, i) => { const k = Math.abs(S(t * 9)); return [-0.24 + k * 0.3, 0.06, 0.52]; },
  14: (t, i) => i ? [-0.02, 0.16, 0.95] : [0.1, -0.5, 0.05],
  15: (t, i) => { const k = S(t * 9) * 0.34; return [-0.1 + (i ? k : -k), 0.2, 0.5]; }
};
P.emoHand = function (e, i) { const t = this.w.time; if (e === 4) return this.haH && this.haH[i] ? { at: this.haH[i] } : { v: [0.62, 0.02 + S(t * beat * Math.PI * 2) * 0.06, 0.05] }; const f = HANDS[e]; return f ? { v: f(t, i) } : null; };

/* ---------------- what can happen to somebody ---------------- */
P.fxBits = function () { const e = (this.emote | 0) >> 2; return ((e & 15) << 18) | (this.frozen > 0 ? 1 << 22 : 0) | (this.chick > 0 ? 1 << 23 : 0) | (this.flat > 0 ? 1 << 24 : 0) | (this.shield > 0 ? 1 << 25 : 0) | (this.rocket > 0 ? 1 << 26 : 0) | (((this.item | 0) & 31) << 27); };
// pushed by somebody or something. pow: how fast, up, fl: seconds on the floor (0: stays on the feet), by: who did it
P.shove = function (dx, dz, pow, up, fl, by, k) {
  const w = this.w; if (this.seat || this.safe > 0) return false;
  if (this.shield > 0) { this.shield = 0; this.safe = 0.5; w.ev('pop', this.cur.p, this.slot); if (by && by !== this) by.shove(-dx, -dz, 7, 4, 0, null); return false; }
  if (this.held) this.freeSelf(true); if (this.carry) this.drop(); this.releaseAll();
  const b = this.body, v = b.linvel(), z = this.sz > 1 ? 0.45 : this.sz < 1 ? 1.35 : 1, s = this.frozen > 0 ? 1.35 : 1; pow *= z * s; up *= z;
  const nv = { x: v.x * 0.25 + dx * pow, y: Math.max(v.y * 0.4, up), z: v.z * 0.25 + dz * pow }; b.setLinvel(nv, true); this.vel.set(nv.x, nv.y, nv.z);
  this.hitBy = by ? by.id : 0; this.hitT = w.time; this.emote = 0; this.rocket = 0;
  if (fl && !(this.frozen > 0)) { if (this.flop > 0) this.flop = Math.max(this.flop, fl); else { this.startFlop(fl); b.setLinvel(nv, true); this.vel.set(nv.x, nv.y, nv.z); } } else this.launched = Math.max(this.launched, 0.3);
  if (w.onShove) w.onShove(this, by, k); return true;
};
P.freeze = function (s, by) { if (this.seat || this.safe > 0) return false; if (this.shield > 0) return this.shove(0, 1, 0, 0, 0, by); if (this.flop > 0) this.getUp(); if (this.held) this.freeSelf(true); if (this.carry) this.drop(); this.releaseAll(); this.frozen = s; this.emote = 0; this.hitBy = by ? by.id : 0; this.hitT = this.w.time; this.w.ev('freeze', this.cur.p, this.slot); if (this.w.onShove) this.w.onShove(this, by, 'ice'); return true; };
P.toChicken = function (s, by) { if (this.seat || this.safe > 0) return false; if (this.shield > 0) return this.shove(0, 1, 0, 0, 0, by); if (this.held) this.freeSelf(true); if (this.carry) this.drop(); this.releaseAll(); this.titanT = 0; this.setSize(0.5); this.chick = s; this.cluck = 0.2; this.w.ev('chick', this.cur.p, this.slot); if (this.w.onShove) this.w.onShove(this, by, 'chick'); return true; };
P.flatten = function (s, by) { if (this.seat || this.safe > 0 || this.flat > 0) return false; if (this.shield > 0) return this.shove(0, 1, 0, 0, 0, by); if (this.flop > 0) this.getUp(); this.releaseAll(); this.flat = s; this.dizzy = Math.max(this.dizzy, s); this.w.ev('flat', this.cur.p, this.slot); if (this.w.onShove) this.w.onShove(this, by, 'flat'); return true; };
P.clearFx = function () { if (this.gz) this.gazeDrop(); if (this.pin && this.pin.by && this.pin.by.gz) this.pin.by.gazeDrop(); this.frozen = this.flat = this.shield = this.rocket = 0; if (this.chick > 0) { this.chick = 0; this.setSize(1); } if (this.held) this.freeSelf(true); if (this.carry) this.drop(); this.slapQ = null; this.haH = null; };

/* ---------------- one step of all that. true: the ordinary step is left out ---------------- */
P.partyPre = function (dt) {
  if (this.pin && this.pinStep(dt)) { this.pjHeld = !!this.input.jump; return true; } if (this.gz) this.gazeStep(dt);
  const w = this.w, inp = this.input, b = this.body, je = !!inp.jump && !this.pjHeld; this.pjHeld = !!inp.jump; this.itCD = Math.max(0, (this.itCD || 0) - dt); this.slapCD = Math.max(0, (this.slapCD || 0) - dt); this.safe = Math.max(0, (this.safe || 0) - dt);
  if (this.shield > 0) this.shield -= dt;
  if (this.flat > 0) { this.flat -= dt; if (this.flat <= 0) { this.flat = 0; this.dizzy = 0; w.ev('unflat', this.cur.p, this.slot); } }
  if (this.chick > 0) { this.chick -= dt; inp.gl = inp.gr = false; this.cluck -= dt; if (this.cluck <= 0) { this.cluck = 0.5 + w.rng() * 1.1; w.ev('cluck', this.cur.p, this.slot); } if (inp.jump && !this.ground && this.vel.y < -2) { const v = b.linvel(); b.setLinvel({ x: v.x, y: Math.max(v.y, -2.4), z: v.z }, true); } if (this.chick <= 0) { this.chick = 0; if (!this.setSize(1)) this.wantBig = true; w.ev('unchick', this.cur.p, this.slot); } }
  // inside the ice you slide; every jump cracks it a little
  if (this.frozen > 0) {
    this.frozen -= dt + (je ? 0.22 : 0); if (je) w.ev('crack', this.cur.p, this.slot); this.groundCheck(); const v = b.linvel(), k = this.ground ? 1 - 0.35 * dt : 1; b.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true); const q = b.linvel(); this.vel.set(q.x, q.y, q.z); this.lastVy = q.y; this.launched = 0; this.airT = this.ground ? 0 : this.airT + dt;
    for (let i = 0; i < 2; i++) { const h = this.hands[i], hp = h.translation(), hv = h.linvel(), m = h.mass(), s = i ? 1 : -1, x = this.cur.p.x - C(this.facing) * s * 0.4, z = this.cur.p.z + S(this.facing) * s * 0.4; h.applyImpulse({ x: m * ((x - hp.x) * 14 + q.x - hv.x) * 0.5, y: m * ((this.cur.p.y - 0.15 - hp.y) * 14 + q.y - hv.y) * 0.5, z: m * ((z - hp.z) * 14 + q.z - hv.z) * 0.5 }, true); }
    if (this.frozen <= 0) { this.frozen = 0; w.ev('thaw', this.cur.p, this.slot); } if (this.cur.p.y < w.killFor()) w.respawnPlayer(this); return true;
  }
  if (this.held) { this.heldStep(dt, je); return true; }
  if (this.emote === 12) this.facing = wrap(this.facing + dt * 12.5); else if (this.emote === 7) this.facing = wrap(this.facing + dt * 0.8);
  this.tapStep(dt); if (this.slapQ) this.slapStep(dt); this.liftStep(dt);
  if (this.rocket > 0 && this.flop <= 0) {
    this.rocket -= dt; const a = Math.hypot(inp.mx, inp.mz) > 0.2 ? Math.atan2(inp.mx, inp.mz) : inp.yaw; this.facing += wrap(a - this.facing) * Math.min(1, dt * 5); const v = b.linvel(), sp = Math.hypot(v.x, v.z), f = this.facing; this.rkT = (this.rkT || 0) + dt;
    if (this.rkT > 0.3 && sp < 5) { this.rocket = 0; this.shove(-S(f), -C(f), 5, 5, 1.2, null); w.ev('bonk', this.cur.p, this.slot); return false; }
    b.setLinvel({ x: S(f) * 16, y: this.ground ? 0.6 : v.y, z: C(f) * 16 }, true); this.vel.set(S(f) * 16, v.y, C(f) * 16); this.launched = Math.max(this.launched, 0.06);
    for (const q of w.players) if (q !== this && !(q.rkHit > w.time)) { const d = q.cur.p, x = d.x - this.cur.p.x, z = d.z - this.cur.p.z; if (Math.hypot(x, z) < 1.25 && Math.abs(d.y - this.cur.p.y) < 1.3) { q.rkHit = w.time + 1; q.shove(S(f), C(f), 12, 6.5, 1.5, this, 'rocket'); w.ev('smack', d, q.slot, 2); } }
    if (this.rocket <= 0) this.rocket = 0;
  }
  // the birthday cake makes you big; land on somebody and they are flat as paper
  if (this.sz > 1 && this.lastVy < -3) for (const q of w.players) if (q !== this && q.sz <= 1) { const a = q.cur.p, c = this.cur.p; if (c.y - a.y > 0.75 && c.y - a.y < 1.9 && Math.hypot(a.x - c.x, a.z - c.z) < 0.95) q.flatten(3, this); }
  return false;
};

/* ---------------- slaps: a quick tap of a hand. Holding still takes hold of things ---------------- */
P.tapStep = function (dt) {
  const w = this.w, inp = this.input; if (!this.tapT) { this.tapT = [9, 9]; this.tapOn = [false, false]; this.tapG = [false, false]; }
  const can = !w.surv && !w.magnetic && !(w.hide && w.hide.kind === 'splash') && !this.seat && !this.swim && !(this.chick > 0);
  for (let i = 0; i < 2; i++) {
    const on = !!(i ? inp.gr : inp.gl); if (on && !this.tapOn[i]) { this.tapOn[i] = true; this.tapT[i] = 0; this.tapG[i] = false; } if (on) { this.tapT[i] += dt; if (this.grab[i]) this.tapG[i] = true; continue; }
    if (!this.tapOn[i]) { this.tapT[i] = 9; continue; } this.tapOn[i] = false; const t = this.tapT[i]; this.tapT[i] = 9; if (!can || t > 0.24 || this.tapG[i] || this.flop > 0 || this.carry || this.dizzy > 0 && !(this.flat > 0)) continue;
    if (this.slapQ && this.slapQ.i !== i && !this.slapQ.hit && this.slapQ.t < 0.09) { this.slapQ.both = true; continue; } if (this.slapCD > 0) continue; this.slapCD = 0.34; this.slapQ = { i, t: 0, hit: false, both: false }; this.facing = inp.yaw;
  }
};
P.slapStep = function (dt) {
  const q = this.slapQ, w = this.w; q.t += dt; if (q.t > 0.26) { this.slapQ = null; return; } if (q.hit || q.t < 0.08) return; q.hit = true;
  const c = this.cur.p, f = this.input.yaw, fx = S(f), fz = C(f), v = this.vel, run = Math.hypot(v.x, v.z) > 6.4, air = !this.ground, big = this.sz > 1; let best = null, bd = 9;
  for (const o of w.players) { if (o === this || o.seat || o.held === this) continue; const d = o.cur.p, x = d.x - c.x, z = d.z - c.z, l = Math.hypot(x, z) || 1e-3; if (l > (big ? 2.4 : 1.75) || Math.abs(d.y - c.y) > 1.3 || (x * fx + z * fz) / l < 0.25) continue; if (l < bd) { bd = l; best = o; } }
  if (best) {
    const d = best.cur.p, l = bd, x = (d.x - c.x) / l * 0.6 + fx * 0.4, z = (d.z - c.z) / l * 0.6 + fz * 0.4, hard = q.both || run && air, k = hard ? 2 : run || air || big ? 1 : 0; this.stats.slaps = (this.stats.slaps || 0) + 1;
    best.shove(x, z, [6.2, 8.6, 11][k] * (big ? 1.4 : 1), [3.4, 4.2, 5.4][k], k === 2 || big ? 1.25 : 0, this, 'slap'); if (k < 2) best.dizzy = Math.max(best.dizzy, 0.22); w.ev('smack', { x: d.x, y: d.y + 0.35, z: d.z }, best.slot, k); if (hard && air) this.launched = 0; return;
  }
  // nobody there: whatever stands in the way gets it
  let n = 0; for (const b of w.bodiesIn(c.x + fx * 0.95, c.y, c.z + fz * 0.95, 0.5, 0.6, 0.5)) { if (w.isPlayerPart(b)) continue; const m = Math.min(b.mass(), 55); b.applyImpulseAtPoint({ x: fx * m * 4.5, y: m * 1.8, z: fz * m * 4.5 }, this.hands[q.i].translation(), true); n++; }
  if (w.onSlap) n += w.onSlap(this, c.x + fx * 0.95, c.y, c.z + fz * 0.95) ? 1 : 0; w.ev(n ? 'smack' : 'whiff', this.hands[q.i].translation(), this.slot, 0);
};
// the hand of a slap comes from the outside and goes across; a push goes straight ahead with both
P.slapHand = function (i) { const q = this.slapQ; if (!q || (q.i !== i && !q.both)) return null; const k = q.t / 0.24; if (q.both) return k < 0.3 ? [0.12, 0.02, 0.1] : [-0.02, 0.1, 1.12]; return k < 0.32 ? [0.62, 0.26, 0.15] : [0.5 - (k - 0.32) * 1.5, 0.2, 0.85 - Math.abs(k - 0.6) * 0.5]; };

/* ---------------- up you go: hold a friend with both hands and you lift them over your head ---------------- */
P.liftStep = function (dt) {
  const w = this.w, inp = this.input;
  if (this.carry) { const q = this.carry; if (!w.players.includes(q) || q.held !== this) { this.carry = null; return; } if (this.flop > 0 || this.dizzy > 0 || this.seat || this.swim) { this.drop(); return; } if (!inp.gl || !inp.gr) this.hurl(false); return; }
  if (w.hide && w.hide.kind === 'splash' || !inp.gl || !inp.gr || !this.ground || this.flop > 0 || this.dizzy > 0 || w.noLift) { this.liftT = 0; return; }
  let q = null; for (const g of this.grab) if (g && !g.fixed) q = q || w.players.find(o => o !== this && o.body.handle === g.body.handle);
  if (!q || q.seat || q.held || q.carry || q.sz > this.sz || q.swim || q.grab.some(g => g && g.fixed) || q.shield > 0) { this.liftT = 0; return; }
  this.liftT = (this.liftT || 0) + dt; if (this.liftT < 0.28) return; this.liftT = 0; this.releaseAll(); q.releaseAll(); q.held = this; this.carry = q; q.esc = 0; q.heldT = 0; q.emote = 0; if (q.flop > 0) q.getUp(); q.startFlop(9); q.stats.flops--; w.ev('uplift', q.cur.p, q.slot, this.slot);
};
P.heldStep = function (dt, je) {
  const c = this.held, w = this.w, b = this.body; if (!w.players.includes(c) || c.carry !== this) { this.held = null; this.flop = 0.3; return; }
  this.heldT += dt; if (je) { this.esc += 0.21; w.ev('wriggle', this.cur.p, this.slot); } this.esc = Math.max(0, this.esc - dt * 0.12); if (this.esc >= 1 || this.heldT > 9) { c.dizzy = 0.6; this.freeSelf(); return; }
  const p = c.cur.p, f = c.facing, z = c.sz, t = b.translation(), k = Math.min(1, dt * 60), wob = S(w.time * 13 + this.slot) * (0.08 + this.esc * 0.22), X = p.x + S(f) * 0.12, Yy = p.y + 1.3 * z + 0.02, Z = p.z + C(f) * 0.12;
  let vx = (X - t.x) * 16 + c.vel.x, vy = (Yy - t.y) * 16 + Math.max(-6, c.vel.y), vz = (Z - t.z) * 16 + c.vel.z; const l = Math.hypot(vx, vy, vz); if (l > 22) { vx *= 22 / l; vy *= 22 / l; vz *= 22 / l; } b.setLinvel({ x: vx, y: vy, z: vz }, true);
  // lying across the lifter's hands, face up, kicking
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + wob, 0, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), f + Math.PI / 2 + wob)); b.setRotation(new THREE.Quaternion().copy(b.rotation()).slerp(q, Math.min(1, dt * 14)), true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
  this.flopYaw = 0; this.flop = 0.5; this.flopT = 0.1; this.vel.set(vx, vy, vz); this.lastVy = 0; this.airT = 0; this.ground = false; this.walk += dt * 9; for (const h of this.hands) { const hv = h.linvel(); h.applyImpulse({ x: (vx - hv.x) * h.mass() * 0.3, y: (vy - hv.y) * h.mass() * 0.3, z: (vz - hv.z) * h.mass() * 0.3 }, true); }
  if (this.cur.p.y < w.killFor()) { this.freeSelf(true); w.respawnPlayer(this); }
};
// let go of the one you carry: put down, or thrown the way you look (r: as hard as you can)
P.hurl = function (hard) {
  const q = this.carry, w = this.w; this.carry = null; if (!q) return; q.held = null; const f = this.input.yaw, pt = cl(this.input.pitch, -0.7, 0.9), run = Math.hypot(this.vel.x, this.vel.z), pow = hard ? 13.5 : 5.5 + run * 0.7, up = hard ? 7 + Math.max(0, pt) * 7 : 4.6 + Math.max(0, pt) * 7;
  const v = { x: S(f) * pow, y: up, z: C(f) * pow }; q.body.setLinvel(v, true); q.vel.set(v.x, v.y, v.z); q.flopYaw = f; q.hitBy = this.id; q.hitT = w.time; q.safe = 0.15; this.stats.throws = (this.stats.throws || 0) + 1;
  if (hard) { q.flop = 1.5; q.flopT = 0; q.body.setAngvel({ x: C(f) * 9, y: 2, z: -S(f) * 9 }, true); } else { q.getUp(); q.body.setLinvel(v, true); q.vel.set(v.x, v.y, v.z); q.launched = 0.9; q.facing = f; }
  this.slapCD = 0.5; this.itCD = 0.5; w.ev('hurl', q.cur.p, q.slot, hard ? 2 : 1); if (w.onShove) w.onShove(q, this, 'hurl');
};
P.drop = function () { const q = this.carry; this.carry = null; if (q && q.held === this) { q.held = null; q.flop = 0.6; } };
P.freeSelf = function (quiet) { const c = this.held; this.held = null; if (c && c.carry === this) c.carry = null; this.flop = 0.01; this.getUp(); const v = this.body.linvel(); this.body.setLinvel({ x: v.x, y: 6, z: v.z }, true); this.vel.set(v.x, 6, v.z); if (!quiet) { this.launched = 0.2; this.w.ev('escape', this.cur.p, this.slot); } };

/* ---------------- using what you found ---------------- */
P.give = function (k) { const it = ITEMS[k]; if (!it) return; this.item = k; this.itemN = it.n; this.itCD = 0.25; this.w.ev('got', this.cur.p, this.slot, k); };
// somebody in front of you, not too far away
P.aimAt = function (max, cone) { const c = this.cur.p, f = this.input.yaw; let best = null, bs = 1e9; for (const o of this.w.players) { if (o === this || o.seat || o.dead || this.w.peace && !o.foe === !this.foe || (this.w.mode && this.w.mode.friends && this.w.mode.friends(this, o))) continue; const d = o.cur.p, x = d.x - c.x, y = d.y - c.y, z = d.z - c.z, l = Math.hypot(x, z); if (l > max || Math.abs(y) > l * 0.8 + 1.5) continue; const a = Math.abs(wrap(Math.atan2(x, z) - f)); if (a > cone) continue; const s = l * (1 + a * 3); if (s < bs) { bs = s; best = o; } } return best; };
P.useItem = function () {
  const it = ITEMS[this.item | 0], w = this.w; if (!it || this.itCD > 0 || this.frozen > 0 || this.chick > 0 || this.flop > 0 || this.held) return false; const G = w.party, c = this.cur.p, h = this.sz * 0.25; let f = this.input.yaw, pt = cl(this.input.pitch, -0.7, 1); this.facing = f; const id = it.id;
  const aim = (sp, grav, max) => { const o = this.aimAt(max, 0.34); if (!o) return { x: S(f) * C(pt) * sp, y: S(pt) * sp + (grav > 5 ? 3.4 : 0.6), z: C(f) * C(pt) * sp }; const d = o.cur.p, T = Math.max(0.05, Math.hypot(d.x - c.x, d.z - c.z) / sp), x = d.x + o.vel.x * T * 0.8 - c.x, z = d.z + o.vel.z * T * 0.8 - c.z, l = Math.hypot(x, z) || 1; this.facing = f = Math.atan2(x, z); return { x: x / l * sp, y: (d.y + 0.2 - c.y - h) / T + grav * T / 2, z: z / l * sp }; };
  const shot = (k, v, o) => { const s = Object.assign({ id: G.id++, k, x: c.x + S(f) * 0.7, y: c.y + h + 0.05, z: c.z + C(f) * 0.7, vx: v.x, vy: v.y, vz: v.z, t: 0, by: this }, o); G.shots.push(s); return s; };
  if (id === 'cork') { shot(I.cork, aim(34, 3, 40), { r: 0.42, g: 3, life: 1.6 }); const v = this.body.linvel(), k = this.ground ? 5 : 9; this.body.setLinvel({ x: v.x - S(f) * k, y: Math.max(v.y, 3.2), z: v.z - C(f) * k }, true); this.launched = 0.18; }
  else if (id === 'glove') shot(I.glove, { x: S(f) * 26, y: 0, z: C(f) * 26 }, { r: 0.6, g: 0, life: 0.24, own: true });
  else if (id === 'banana') { const back = this.input.pitch < 0.25, a = back ? f + Math.PI : f; shot(I.banana, back ? { x: S(a) * 3, y: 2.5, z: C(a) * 3 } : { x: S(f) * 11, y: 6 + pt * 4, z: C(f) * 11 }, { r: 0.2, g: 18, life: 4, x: c.x + S(a) * 0.8, z: c.z + C(a) * 0.8, peel: true }); }
  else if (id === 'ice') shot(I.ice, aim(21, 9, 26), { r: 0.42, g: 9, life: 3 });
  else if (id === 'pie') shot(I.pie, aim(18, 11, 22), { r: 0.45, g: 11, life: 3 });
  else if (id === 'tomato') { shot(I.tomato, aim(17, 12, 30), { r: 0.4, g: 12, life: 3 }); this.itCD = 0.8; }
  else if (id === 'hook') shot(I.hook, aim(36, 0, 18), { r: 0.5, g: 0, life: 0.5, own: true });
  else if (id === 'chick') { const o = this.aimAt(30, 1.2); shot(I.chick, { x: S(f) * 13, y: 2, z: C(f) * 13 }, { r: 0.55, g: 0, life: 3, home: o }); }
  else if (id === 'swap') { const o = w.mode && w.mode.swapWith ? w.mode.swapWith(this) : this.aimAt(60, 3.2); if (!o || o.seat) { w.ev('nopw', c, this.slot); return true; } if (o.shield > 0) { o.shove(0, 1, 0, 0, 0, this); } else { const a = this.body.translation(), b = o.body.translation(), A = { x: a.x, y: a.y, z: a.z }, B = { x: b.x, y: b.y, z: b.z }; w.ev('swap', A, this.slot, o.slot); for (const [q, t] of [[this, B], [o, A]]) { if (q.held) q.freeSelf(true); if (q.carry) q.drop(); if (q.flop > 0) q.getUp(); const y = q.facing; q.teleport(t.x, t.y + 0.05, t.z); q.facing = y; } if (w.mode && w.mode.swapped) w.mode.swapped(this, o); o.hitBy = this.id; o.hitT = w.time; } }
  else if (id === 'bubble') { this.shield = 9; w.ev('bubble', c, this.slot); }
  else if (id === 'rocket') { this.rocket = 2.1; this.rkT = 0; w.ev('rocket', c, this.slot); }
  else if (id === 'cake') { if (!this.setSize(1.5)) { w.ev('nopw', c, this.slot); return true; } this.titanT = 8; this.punch = 4; this.str = 2.6; w.ev('titan', c, this.slot); }
  if (['cork', 'glove', 'banana', 'ice', 'pie', 'hook', 'chick', 'tomato'].includes(id)) w.ev('shoot', { x: c.x + S(f) * 0.8, y: c.y + h, z: c.z + C(f) * 0.8 }, this.slot, this.item);
  this.itCD = Math.max(this.itCD, 0.4); this.stats.items = (this.stats.items || 0) + 1; if (--this.itemN <= 0) { this.item = 0; this.itemN = 0; } return true;
};

/* ---------------- the world's side ---------------- */
// everybody can read who did what to whom
W.onShove = function (p, by, k) { if (by && by !== p && k && k !== 'slap') this.ev('feed', p.cur.p, p.slot, [by.slot, k]); if (this.mode && this.mode.hit) this.mode.hit(p, by, k); };
W.initParty = function (o) { if (!this.party) this.party = { shots: [], traps: [], boxes: [], id: 1, levers: [] }; return Object.assign(this.party, o); };
// a present to pick up. o.item: always the same thing; o.back: seconds until the next one (0: never)
W.giftBox = function (x, y, z, o = {}) { const G = this.initParty(), B = { i: G.boxes.length, x, y, z, k: o.item ? itemNo(o.item) : 0, back: o.back ?? 6, t: 0, on: o.on !== false, sky: !!o.sky, auto: o.auto !== false }; G.boxes.push(B); return B; };
W.partyUse = function (p) { if (p.pin) return true; if (p.gz) return p.gazeUse(); if (p.carry) { p.hurl(true); return true; } { const c = p.cur.p, L = !p.seat && (this.party.levers || []).find(q => Math.hypot(q.x - c.x, q.z - c.z) < 1.5 && Math.abs(q.y - c.y) < 1.6 && q.t <= 0); if (L && this.pressLever(L, p)) return true; } if (p.item && !p.seat) return p.useItem(); if (this.gaze && p.gazeUse && p.gazeUse()) return true; return false; };
W.pickItem = function (p) {
  const M = this.mode; if (M && M.pick) return M.pick(p); const L = ITEMS.map((q, i) => q && q.w && !(M && M.no && M.no.includes(q.id)) ? [i, (q.w[0] + q.w[1]) / 2] : null).filter(Boolean); let s = L.reduce((a, q) => a + q[1], 0) * this.rng(); for (const [i, k] of L) { s -= k; if (s <= 0) return i; } return 1;
};
W.partyStep = function (dt) {
  const G = this.party, ps = this.players;
  for (const B of G.boxes) { if (!B.on) { if (B.auto && B.back) { B.t -= dt; if (B.t <= 0) B.on = true; } continue; } for (const p of ps) { if (p.item || p.seat || p.chick > 0 || p.itCD > 0) continue; const c = p.cur.p; if (Math.hypot(c.x - B.x, c.z - B.z) < 1.15 && Math.abs(c.y - B.y - 0.3) < 1.5) { B.on = false; B.t = B.back; p.give(B.k || this.pickItem(p)); break; } } }
  // things flying through the air
  const keep = []; for (const s of G.shots) {
    s.t += dt; if (s.home && s.home.cur && ps.includes(s.home)) { const d = s.home.cur.p, x = d.x - s.x, y = d.y + 0.2 - s.y, z = d.z - s.z, l = Math.hypot(x, y, z) || 1, k = Math.min(1, dt * 7); s.vx += (x / l * 15 - s.vx) * k; s.vy += (y / l * 15 - s.vy) * k; s.vz += (z / l * 15 - s.vz) * k; }
    const ox = s.x, oy = s.y, oz = s.z; s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; let dead = s.t > s.life, hit = null; const seg = Math.hypot(s.x - ox, s.y - oy, s.z - oz) || 1e-4;
    for (const p of ps) { if (p === s.by && (s.t < 0.5 || s.own || s.peel) || p.seat || p.held === s.by) continue; const c = p.cur.p, k = cl(((c.x - ox) * (s.x - ox) + (c.y - oy) * (s.y - oy) + (c.z - oz) * (s.z - oz)) / (seg * seg), 0, 1), x = ox + (s.x - ox) * k, y = oy + (s.y - oy) * k, z = oz + (s.z - oz) * k; if (Math.hypot(c.x - x, c.z - z) < 0.45 * p.sz + s.r && Math.abs(c.y - y) < 0.75 * p.sz + s.r) { hit = p; s.x = x; s.y = y; s.z = z; break; } }
    if (hit && s.peel) hit = null;
    if (hit) { if (this.shotHits(s, hit) === 'back') { keep.push(s); continue; } dead = true; }
    else { const h = this.pw.castRayAndGetNormal(new R.Ray({ x: ox, y: oy, z: oz }, { x: (s.x - ox) / seg, y: (s.y - oy) / seg, z: (s.z - oz) / seg }), seg + (s.peel ? 0.12 : 0), true, XS, undefined, undefined, undefined, c => { const b = c.parent(); return !(b && this.isPlayerPart(b)); });
      if (h) { s.x = ox + (s.x - ox) * h.timeOfImpact / seg; s.y = oy + (s.y - oy) * h.timeOfImpact / seg; s.z = oz + (s.z - oz) * h.timeOfImpact / seg; const b = h.collider.parent(); if (b && b.isDynamic()) { const m = Math.min(70, b.mass()) * 0.35; b.applyImpulseAtPoint({ x: s.vx * m, y: s.vy * m + m, z: s.vz * m }, { x: s.x, y: s.y, z: s.z }, true); }
        if (s.peel) { if (h.normal.y > 0.5) { G.traps.push({ id: s.id, k: 1, x: s.x, y: s.y, z: s.z, t: 0, by: s.by }); while (G.traps.length > 16) G.traps.shift(); dead = true; } else { s.vx *= -0.2; s.vz *= -0.2; s.x = ox; s.z = oz; } }
        else { if (this.onSlap && s.k !== I.pie) this.onSlap(s.by, s.x, s.y, s.z, true); this.ev('fizz', s, -1, s.k); dead = true; if (s.k === I.hook) { const p = s.by, c = p.cur.p, l = Math.hypot(s.x - c.x, s.y - c.y, s.z - c.z); if (l > 2.5 && !(b && b.isDynamic())) { p.body.setLinvel({ x: (s.x - c.x) / l * Math.min(17, l * 1.7), y: Math.max(4.5, (s.y - c.y) * 1.6 + 4), z: (s.z - c.z) / l * Math.min(17, l * 1.7) }, true); const v = p.body.linvel(); p.vel.set(v.x, v.y, v.z); p.launched = 0.35; } } } } }
    if (!dead) keep.push(s);
  } G.shots = keep;
  // on the floor
  for (let i = G.traps.length - 1; i >= 0; i--) { const T = G.traps[i]; T.t += dt; if (T.t > 45) { G.traps.splice(i, 1); continue; } for (const p of ps) { if (p === T.by && T.t < 1 || p.seat || p.flop > 0 || p.held || p.frozen > 0) continue; const c = p.cur.p; if (Math.hypot(c.x - T.x, c.z - T.z) > 0.5 * p.sz + 0.2 || Math.abs(c.y - 0.68 * p.sz - T.y) > 0.45) continue; const v = p.vel, l = Math.hypot(v.x, v.z), f = l > 0.5 ? Math.atan2(v.x, v.z) : p.facing; G.traps.splice(i, 1); if (p.shield > 0) { p.shove(0, 1, 0, 0, 0, null); break; } this.ev('slip', c, p.slot); p.shove(S(f), C(f), Math.max(7, l + 3), 3.4, 1.35, T.by, 'banana'); p.body.setAngvel({ x: -C(f) * 14, y: 0, z: S(f) * 14 }, true); break; } }
  // two beans bump into each other in the air and bounce off
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { const a = ps[i], b = ps[j]; if (a.ground || b.ground || a.held || b.held || a.carry || b.carry || a.seat || b.seat || a.flop > 0 || b.flop > 0 || a.grab.some(Boolean) || b.grab.some(Boolean) || (a.bumpT || 0) > this.time || a.sky || b.sky) continue; const x = b.cur.p.x - a.cur.p.x, z = b.cur.p.z - a.cur.p.z, d = Math.hypot(x, z); if (d > 0.95 * (a.sz + b.sz) / 2 || Math.abs(b.cur.p.y - a.cur.p.y) > 0.9 || d < 0.01) continue; if ((b.vel.x - a.vel.x) * x + (b.vel.z - a.vel.z) * z > -2.2 * d) continue; a.bumpT = b.bumpT = this.time + 0.5; const k = 6.4; for (const [p, s] of [[a, -1], [b, 1]]) { const v = p.body.linvel(); p.body.setLinvel({ x: x / d * s * k, y: Math.max(v.y, 4.6), z: z / d * s * k }, true); const n = p.body.linvel(); p.vel.set(n.x, n.y, n.z); p.launched = 0.25; } this.ev('belly', { x: (a.cur.p.x + b.cur.p.x) / 2, y: a.cur.p.y + 0.2, z: (a.cur.p.z + b.cur.p.z) / 2 }, a.slot, b.slot); }
  this.halayStep(dt);
};
W.shotHits = function (s, p) {
  const l = Math.hypot(s.vx, s.vz) || 1, x = s.vx / l, z = s.vz / l, by = s.by, k = s.k; if (p.safe > 0) return 0;
  if (p.shield > 0) { p.shield = 0; p.safe = 0.6; this.ev('pop', p.cur.p, p.slot); if (s.own) return 0; s.vx *= -1; s.vz *= -1; s.vy = Math.max(1.5, s.vy); s.x += s.vx * 0.03; s.z += s.vz * 0.03; s.home = by; s.by = p; s.t = 0; s.life = 1.6; return 'back'; }
  if (k === I.cork) { p.shove(x, z, 16.5, 7, 1.9, by, 'cork'); this.ev('smack', p.cur.p, p.slot, 3); }
  else if (k === I.glove) { p.shove(x, z, 13.5, 5.6, 1.5, by, 'glove'); this.ev('smack', p.cur.p, p.slot, 2); }
  else if (k === I.ice) p.freeze(2.8, by);
  else if (k === I.pie) { p.shove(x, z, 4, 2.6, 0, by, 'pie'); this.ev('pie', p.cur.p, p.slot); }
  else if (k === I.tomato) { p.shove(x, z, 3.4, 2.2, 0, by, null); this.ev('tomato', p.cur.p, p.slot); }
  else if (k === I.chick) p.toChicken(5.5, by);
  else if (k === I.hook) { const c = by.cur.p, d = p.cur.p, L = Math.hypot(c.x - d.x, c.z - d.z) || 1; p.shove((c.x - d.x) / L, (c.z - d.z) / L, cl(L * 2.1, 6, 21), 5.4, 0, by, 'hook'); p.launched = 0.6; this.ev('yank', d, p.slot, by.slot); }
  return 1;
};

/* ---------------- halay: friends who dance it next to each other take hands and step together ---------------- */
W.halayStep = function (dt) {
  const L = this.players.filter(p => p.emote === 4 && p.flop <= 0 && !p.held && !p.seat); for (const p of L) p.haH = null; if (!L.length) return;
  const left = new Set(L), t = this.time * beat, b = t % 4, step = b < 2 ? 1.15 : b < 3 ? -0.7 : 0, hop = b >= 3 && b < 3.12;
  while (left.size) {
    const row = [], st = [[...left].sort((p, q) => p.slot - q.slot)[0]]; left.delete(st[0]); while (st.length) { const p = st.pop(); row.push(p); for (const q of [...left]) if (q.cur.p.distanceTo(p.cur.p) < 2.7) { left.delete(q); st.push(q); } }
    const a = row[0], f = a.facing, rx = -C(f), rz = S(f); row.sort((p, q) => (p.cur.p.x - a.cur.p.x) * rx + (p.cur.p.z - a.cur.p.z) * rz - (q.cur.p.x - a.cur.p.x) * rx - (q.cur.p.z - a.cur.p.z) * rz); const n0 = row.indexOf(a);
    row.forEach((p, n) => {
      const B = p.body, v = B.linvel(), m = B.mass(), k = (n - n0) * 0.92, X = a.cur.p.x + rx * k, Z = a.cur.p.z + rz * k; let vx = rx * step, vz = rz * step; if (p !== a) { p.facing += wrap(f - p.facing) * Math.min(1, dt * 8); vx += cl((X - p.cur.p.x) * 5, -4, 4); vz += cl((Z - p.cur.p.z) * 5, -4, 4); }
      if (p.ground) { const g = 0.35; B.applyImpulse({ x: m * (vx + p.gvel.x - v.x) * g, y: 0, z: m * (vz + p.gvel.z - v.z) * g }, true); if (hop && p.jumpCD <= 0) { B.setLinvel({ x: v.x, y: 3.1, z: v.z }, true); p.jumpCD = 0.3; } }
      const hand = (q, s) => { const h = 0.12 + S(t * Math.PI * 2) * 0.07; return q ? { x: (p.cur.p.x + q.cur.p.x) / 2 - rx * 0.03 * s, y: (p.cur.p.y + q.cur.p.y) / 2 + h, z: (p.cur.p.z + q.cur.p.z) / 2 - rz * 0.03 * s } : null; }; const lt = hand(row[n - 1], -1), rt = hand(row[n + 1], 1);
      // the one at the end waves a handkerchief
      p.haH = [lt, rt || (row.length > 1 && n === row.length - 1 ? { x: p.cur.p.x + rx * 0.5, y: p.cur.p.y + 1 + Math.abs(S(t * Math.PI * 2)) * 0.16, z: p.cur.p.z + rz * 0.5 } : null)]; p.haN = row.length;
    });
  }
};

/* ---------------- what goes over the wire ---------------- */
W.partySnap = function (s, full) {
  const G = this.party; if (G.shots.length) s.ps = G.shots.map(q => [q.id, q.k, r2(q.x), r2(q.y), r2(q.z), r2(q.vx), r2(q.vy), r2(q.vz), q.own ? q.by.id : 0]); if (G.traps.length) s.pt = G.traps.map(q => [q.id, q.k, r2(q.x), r2(q.y), r2(q.z)]);
  if (this.looks) s.lk = this.looks.map(q => q.on ? 1 : 0).join(''); { let g = null; for (const p of this.players) if (p.gz) (g || (g = [])).push([p.gz.q.id, r2(p.gz.q.szv || 1), p.id]); if (g) s.gz = g; }
  if (G.boxes.length) s.pb = G.boxes.map(q => q.on ? 1 : 0).join(''); if (this.mode && this.mode.snap) s.md = this.mode.snap(full);
};
W.partyApply = function (s) {
  const G = this.party, live = new Set(); for (const [id, k, x, y, z, vx, vy, vz, own] of s.ps || []) { live.add(id); let q = G.shots.find(o => o.id === id); if (!q) { q = { id, k, x, y, z }; G.shots.push(q); } Object.assign(q, { tx: x, ty: y, tz: z, vx, vy, vz, ownId: own }); } G.shots = G.shots.filter(q => live.has(q.id));
  G.traps = (s.pt || []).map(([id, k, x, y, z]) => ({ id, k, x, y, z })); if (s.pb) G.boxes.forEach((B, i) => { B.on = s.pb[i] === '1'; }); if (this.mode && this.mode.apply) this.mode.apply(s.md || null);
  if (s.lk && this.looks) this.looks.forEach((L, i) => { const on = s.lk[i] === '1'; if (on !== L.on) { L.on = on; L.c.setEnabled(on); } }); this.gzv = null; if (s.gz) { this.gzv = {}; for (const [a, z, b] of s.gz) this.gzv[a] = [b, z]; }
};
