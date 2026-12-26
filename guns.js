// Guns that lie around (13.0). In the levels whoever gets enough of it sleeps for a while and sees stars; in the open world it is over (life.js).
// The host works out every shot; what it looks and sounds like is in gunview.js.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { Player, World } from './world.js';
import { ITEMS, itemNo } from './party.js';
const V3 = THREE.Vector3, P = Player.prototype, W = World.prototype, XS = R.QueryFilterFlags.EXCLUDE_SENSORS, S = Math.sin, C = Math.cos, PI = Math.PI, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), r2 = x => Math.round(x * 100) / 100;

// n: rounds it comes with, cd: seconds between shots, dmg: of the 100 somebody can take, hip/aim: how far it strays, kick: how far it jumps up, zoom: the view while aiming
ITEMS[13] = { id: 'pist', icon: '🔫', n: 14 }; ITEMS[14] = { id: 'smg', icon: '🔫', n: 45 }; ITEMS[15] = { id: 'pump', icon: '🔫', n: 8 }; ITEMS[16] = { id: 'snipe', icon: '🎯', n: 6 };
export const GUN = {
  13: { id: 'pist', cd: 0.17, dmg: 34, head: 70, hip: 0.013, aim: 0.0035, bloom: 0.012, max: 28, kick: 0.020, push: 2.6, ko: 8.5, far: 70, zoom: 1.35 },
  14: { id: 'smg', cd: 0.082, auto: true, dmg: 12, head: 20, hip: 0.026, aim: 0.011, bloom: 0.0045, max: 90, kick: 0.0085, push: 1.2, ko: 8, far: 60, zoom: 1.3 },
  15: { id: 'pump', cd: 0.86, dmg: 17, head: 22, pellets: 8, hip: 0.055, aim: 0.040, bloom: 0.01, max: 16, kick: 0.062, push: 1.5, ko: 13, far: 26, zoom: 1.2 },
  16: { id: 'snipe', cd: 1.3, dmg: 100, head: 100, hip: 0.045, aim: 0, bloom: 0, max: 12, kick: 0.060, push: 4, ko: 14, far: 320, zoom: 5.4, scope: true }
};
export const FIRE = 4096, AIM = 8192, SOFT = 16384;   // bits of the buttons: the last one is a pad or a finger, which gets more help
export const isGun = k => k > 12;
export const gunNo = id => itemNo(id);
// the camera looks past the shoulder. the same sum here and in main.js, so that what is under the cross is what gets hit
export const SIDE = 0.44, SIDE2 = 0.10, EYE = 0.85, SCOPE_Y = 0.60;

/* ---------------- the way of a shot ---------------- */
// o, d: from where and which way (unit). returns { t, p: the one it hits, head, folk, body, col, n: the normal of the wall }
W.shotRay = function (o, d, max, by, help = 0) {
  let best = { t: max }; const h = this.pw.castRayAndGetNormal(new R.Ray(o, d), max, true, XS, undefined, undefined, undefined, c => { const b = c.parent(); return !(b && (this.isPlayerPart(b) || by && by.seat && b.handle === by.seat.v.body.handle) || this.thin && this.thin.has(c.handle)); }); if (h) best = { t: h.timeOfImpact, n: h.normal, col: h.collider, body: h.collider.parent() };
  // people are upright pills: how close does the line come to their middle
  let bs = 1e9, wall = best.t; for (const p of this.players) { if (p === by || p.held === by) continue; const c = p.cur.p, z = p.sz, x = c.x - o.x, y = c.y - o.y, q = c.z - o.z, t = x * d.x + y * d.y + q * d.z; if (t < 0.1 || t > (p.seat ? wall + 1.6 : wall + 0.3)) continue; const X = d.x * t - x, Y = d.y * t - y, Z = d.z * t - q, flat = p.flop > 0 ? 0.55 : 0.34, side = Math.hypot(X, Z), hi = (p.flop > 0 ? 0.42 : 0.80) * z, lo = (p.flop > 0 ? 0.42 : 0.70) * z, slack = help * t; if (side > flat * z + slack || Y > hi + slack || Y < -lo - slack) continue; const sc = t + side * 6; if (sc < bs) { bs = sc; best = { t, p, head: Y > 0.40 * z && !(p.flop > 0), n: null }; } }
  if (this.folkHit) { const f = this.folkHit(o, d, Math.min(best.t, wall), 0.36 + help * 12); if (f && f[1] < best.t) best = { t: f[1], folk: f[0], head: f[2] }; }
  return best;
};
// what the player is looking at: from past the shoulder (or through the scope) along the camera
export function aimFrom(p, aim, yaw, pitch, out = {}) { const c = p.cur.p, z = p.sz, ey = p.input.ey; if (ey > 0) { out.x = c.x + S(yaw) * 0.10; out.y = c.y + ey; out.z = c.z + C(yaw) * 0.10; return out; } const g = GUN[p.item], k = g && g.scope && aim ? 0 : SIDE + (aim ? SIDE2 : 0), rx = -C(yaw), rz = S(yaw); out.x = c.x + rx * k; out.y = c.y + (g && g.scope && aim ? SCOPE_Y : EYE) * z; out.z = c.z + rz * k; return out; }

P.gunStep = function (dt) {
  const w = this.w, inp = this.input; if (this.hp == null) this.hp = 100; if (this.hp < 100 && !this.dead && (this.hpT = (this.hpT || 0) - dt) <= 0) this.hp = Math.min(100, this.hp + 28 * dt); if (this.kod > 0) { this.kod -= dt; if (this.kod <= 0 || this.flop <= 0) { this.kod = 0; this.safe = Math.max(this.safe || 0, 1.8); w.ev('wake', this.cur.p, this.slot); } }
  const g = GUN[this.item]; this.fireCD = Math.max(0, (this.fireCD || 0) - dt); this.bloom = Math.max(0, (this.bloom || 0) - dt * 0.09); if (!g) { this.aiming = false; this.gunUp = 0; this.trig = true; return; }
  if (g.tool) { this.toolStep(dt, g); return; }
  const bk = inp.bk | 0, fire = !!(bk & FIRE), aim = !!(bk & AIM), can = !(this.flop > 0 || this.frozen > 0 || this.chick > 0 || this.held || this.carry || this.swim || this.rocket > 0); this.aiming = aim && can; this.gunUp = can && (aim || fire) ? 1.15 : Math.max(0, (this.gunUp || 0) - dt); if (this.aiming) inp.bk &= ~8; if (this.gunUp > 0) this.emote = 0;
  if (this.swim) { this.dropGun(1); return; }
  if (fire && !this.trig) this.trigQ = 0.18; else this.trigQ = (this.trigQ || 0) - dt; this.trig = fire; if (!can || this.fireCD > 0 || this.itCD > 0) return;
  if (this.itemN <= 0) { this.gone = (this.gone || 0) + dt; if (this.trigQ > 0) { this.trigQ = 0; w.ev('dry', this.cur.p, this.slot); } if (this.gone > 0.7) { this.gone = 0; w.ev('tossgun', this.cur.p, this.slot, this.item); this.item = 0; this.itemN = 0; } return; } this.gone = 0;
  if (this.trigQ > 0 || (g.auto && fire)) { this.trigQ = 0; this.fireGun(g); }
};
P.fireGun = function (g) {
  const w = this.w, inp = this.input, yaw = inp.yaw, pt = cl(inp.pitch, -1.3, 1.3), aim = this.aiming, soft = !!((inp.bk | 0) & SOFT), c = this.cur.p, k = this.item; this.facing = yaw; this.itemN--; this.fireCD = g.cd; this.stats.shots = (this.stats.shots || 0) + 1;
  const o = aimFrom(this, aim, yaw, pt), run = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 7) * (aim ? 0.35 : 1) + (this.ground ? 0 : 0.8), st = (aim ? g.aim : g.hip) + this.bloom * (aim ? 0.55 : 1) + run * (g.scope && aim ? 0.012 : 0.014), help = (soft ? 0.035 : 0.009) / (g.scope && aim ? 6 : 1); this.bloom = Math.min(0.06, this.bloom + g.bloom);
  // out of the barrel, not out of the eyes: something close in the way takes it
  const f = [S(yaw), C(yaw)], m = { x: c.x - f[1] * 0.14 + f[0] * 0.5, y: c.y + 0.22 * this.sz + S(pt) * 0.4, z: c.z + f[0] * 0.14 + f[1] * 0.5 }, ends = [], hurt = new Map(), n = g.pellets || 1; let what = 0, headed = 0, nailed = -1;
  for (let i = 0; i < n; i++) {
    const a = w.rng() * PI * 2, q = Math.sqrt(w.rng()) * st, ya = yaw + C(a) * q / Math.max(0.3, C(pt)), pa = pt + S(a) * q, d = { x: S(ya) * C(pa), y: S(pa), z: C(ya) * C(pa) }, A = w.shotRay(o, d, g.far + 60, this, help); let E = { x: o.x + d.x * A.t, y: o.y + d.y * A.t, z: o.z + d.z * A.t }, H = A;
    const L = Math.hypot(E.x - m.x, E.y - m.y, E.z - m.z); if (L > 1.2 && !(g.scope && aim)) { const e = { x: (E.x - m.x) / L, y: (E.y - m.y) / L, z: (E.z - m.z) / L }, B = w.shotRay(m, e, L + 0.4, this, help); if (B.t < L - 0.5) { E = { x: m.x + e.x * B.t, y: m.y + e.y * B.t, z: m.z + e.z * B.t }; H = B; } }
    ends.push(r2(E.x), r2(E.y), r2(E.z)); if (H.p) { const r = hurt.get(H.p) || { n: 0, h: 0 }; r.n++; if (H.head) r.h++; r.t = H.t; hurt.set(H.p, r); what = Math.max(what, 2); }
    else if (H.folk) { if (!w.folkKO.has(H.folk.i)) { const kk = g.ko * 0.8; w.folkFall(H.folk, d.x * kk, 3.6 + g.ko * 0.12, d.z * kk, this.slot, 2); this.stats.folk = (this.stats.folk || 0) + 1; if (H.head) headed = 1; } what = 3; }
    else if (H.body && H.body.isDynamic && (H.body.isDynamic() || w.saga && H.body.isKinematic())) { what = Math.max(what, 1); w.shotBody(H.body, E, d, g, this); } else if (H.n) { what = Math.max(what, 1); if (w.onSlap && i < 3) w.onSlap(this, E.x, E.y, E.z, true); if (w.onShot) w.onShot(E, H.n, H.col, this); }
  }
  for (const [p, r] of hurt) { const x = S(yaw), z = C(yaw), dmg = (r.n - r.h) * g.dmg + r.h * g.head, near = n > 1 ? cl(1.35 - r.t / g.far) : 1; const res = p.hurt(dmg * near, this, k, x, z, r.h > 0, r.t); if (res) { nailed = p.slot; if (r.h) headed = 1; if (res === 2) headed |= 2; } }
  w.ev('bang', { x: r2(m.x), y: r2(m.y), z: r2(m.z) }, this.slot, [k, what, headed, nailed, ends]);
  // the big ones push you back
  if (k > 14 && !this.ground) { const v = this.body.linvel(), b = k === 15 ? 6.5 : 4; this.body.setLinvel({ x: v.x - S(yaw) * C(pt) * b, y: Math.max(v.y, v.y - S(pt) * b * 1.35), z: v.z - C(yaw) * C(pt) * b }, true); const q = this.body.linvel(); this.vel.set(q.x, q.y, q.z); this.launched = 0.12; }
};
W.shotBody = function (b, E, d, g, by) {
  const m = Math.min(90, b.mass()), k = g.push * m * 0.35; b.applyImpulseAtPoint({ x: d.x * k, y: d.y * k + k * 0.15, z: d.z * k }, E, true); const v = (this.vehicles || []).find(q => q.body.handle === b.handle); if (!v || v.kind !== 'car') return;
  // through the window of a car that somebody is driving: he has had enough and gets out
  if (v.ai && this.takeCar && E.y > b.translation().y + 0.25) { this.takeCar(v, by); v.idle = 0; return; } if (!v.ai && !v.driver && !(v.alarm > this.time)) { v.alarm = this.time + 7; this.ev('alarm', b.translation(), by.slot, v.idx); }
};

/* ---------------- what it does to somebody. 1: ouch, 2: good night ---------------- */
const BARE = { id: 'pie', push: 3, ko: 5 };   // something thrown, a fall
P.hurt = function (dmg, by, k, dx, dz, head, far) {
  const w = this.w, g = GUN[k] || BARE; if (this.safe > 0 || this.kod > 0 || dmg <= 0) return 0; if (by && w.mode && w.mode.friends && w.mode.friends(by, this)) return 0; if (this.shield > 0) { this.shield = 0; this.safe = 0.5; w.ev('pop', this.cur.p, this.slot); return 0; }
  if (this.seat) { if (w.mortal) dmg *= this.foe ? 0.7 : 0.45; if ((w.mortal || dmg < 30) && this.hp > dmg) { this.hp -= dmg; this.hpT = 3.5; w.ev('hurt', { x: this.cur.p.x, y: this.cur.p.y, z: this.cur.p.z }, this.slot, Math.round(this.hp)); return 1; } if (!w.mortal) w.leaveSeat(this); } this.hp = (this.hp ?? 100) - dmg; this.hpT = 3.5; const c = this.cur.p;
  if (this.hp > 0) { const v = this.body.linvel(), b = Math.min(3.4, g.push); this.body.setLinvel({ x: v.x * 0.7 + dx * b, y: v.y + (this.ground ? 0.8 : 0), z: v.z * 0.7 + dz * b }, true); const q = this.body.linvel(); this.vel.set(q.x, q.y, q.z); this.emote = 0; this.hitBy = by ? by.id : 0; this.hitT = w.time; w.ev('hurt', { x: c.x, y: c.y, z: c.z }, this.slot, Math.round(this.hp)); return 1; }
  if (w.mortal && this.die) return this.die(dx, dz, by, k, head, far);
  this.hp = 100; this.knock(dx, dz, g.ko, k === 16 ? 6.6 : 5.6, k === 16 ? 4.6 : 3.8, by, g.id, head); this.stats.kod = (this.stats.kod || 0) + 1; if (by) { by.stats.kos = (by.stats.kos || 0) + 1; } w.ev('ko', { x: c.x, y: c.y, z: c.z }, this.slot, [by ? by.slot : -1, k, head ? 1 : 0, Math.round(far || 0)]); return 2;
};
P.knock = function (dx, dz, pow, up, sec, by, how, head) { if (isGun(this.item | 0)) this.dropGun(2); if (!this.shove(dx, dz, pow, up, sec, by, how)) return; this.kod = sec + 0.3; { const q = head ? 14 : 9; this.body.setAngvel({ x: dz * q, y: (this.w.rng() - 0.5) * 9, z: -dx * q }, true); } };
// a friend who is out cold wakes up from a good slap
const shove = P.shove; P.shove = function (dx, dz, pow, up, fl, by, k) { if (k === 'slap' && this.kod > 0 && this.kod < 60) { this.kod = 0; this.flop = 0.35; this.safe = 0; const r = shove.call(this, dx * 0.4, dz * 0.4, 3, 2.5, 0, by, k); this.safe = 1.5; this.w.ev('wake', this.cur.p, this.slot); return r; } return shove.call(this, dx, dz, pow, up, fl, by, k); };

/* ---------------- lying on the ground ---------------- */
W.gunAt = function (id, x, y, z, yaw = 0, o = {}) { const G = this.initParty(); if (!G.guns) { G.guns = []; G.gid = 1; } const q = { id: -G.guns.length - 1, k: gunNo(id), x, y, z, yaw, n: 0, on: true, fix: true, back: o.back ?? 40, t: 0, tilt: o.tilt || 0 }; G.guns.push(q); return q; };
P.dropGun = function (sp = 2) { if (GUN[this.item] && GUN[this.item].tool) return; if (this.foe && this.itemN > 60) this.itemN = Math.round(ITEMS[this.item] ? ITEMS[this.item].n * 0.6 : 9); const G = this.w.initParty(), c = this.cur.p, f = this.facing; if (!isGun(this.item | 0)) return; if (!G.guns) { G.guns = []; G.gid = 1; } if (this.itemN > 0) { G.guns.push({ id: (G.gid = (G.gid || 1) + 1), k: this.item, x: c.x + S(f) * 0.5, y: c.y, z: c.z + C(f) * 0.5, vx: S(f) * sp + this.vel.x * 0.4, vy: 2.6, vz: C(f) * sp + this.vel.z * 0.4, yaw: f + 1.2, n: this.itemN, on: true, t: 0, by: this }); const D = G.guns.filter(q => !q.fix); if (D.length > 10) G.guns.splice(G.guns.indexOf(D[0]), 1); } this.item = 0; this.itemN = 0; this.aiming = false; this.gunUp = 0; this.itCD = 0.5; this.w.ev('gundown', c, this.slot); };
P.takeGun = function (q) { if (this.foe || GUN[this.item] && GUN[this.item].tool) return false; const G = this.w.party, same = this.item === q.k, n = q.fix ? ITEMS[q.k].n : q.n; if (same) { const mx = GUN[q.k].max; if (this.itemN >= mx) return false; this.itemN = Math.min(mx, this.itemN + n); } else { if (isGun(this.item | 0)) this.dropGun(2.5); this.item = q.k; this.itemN = n; this.fireCD = 0.35; this.itCD = 0.15; this.bloom = 0; } if (q.fix) { q.on = false; q.t = q.back; } else G.guns.splice(G.guns.indexOf(q), 1); this.w.ev('gunup', this.cur.p, this.slot, [q.k, same ? 1 : 0]); return true; };
W.gunsStep = function (dt) {
  const G = this.party; if (!G || !G.guns) return; const L = G.guns;
  for (let i = L.length - 1; i >= 0; i--) {
    const q = L[i]; if (q.fix) { if (!q.on) { if (q.back) { q.t -= dt; if (q.t <= 0) q.on = true; } continue; } } else { q.t += dt; if (q.t > 60) { L.splice(i, 1); continue; } if (q.vy != null) { q.vy -= 16 * dt; const h = this.pw.castRay(new R.Ray({ x: q.x, y: q.y + 0.2, z: q.z }, { x: 0, y: -1, z: 0 }), 0.32 + Math.max(0, -q.vy * dt), true, XS, undefined, undefined, undefined, c => { const b = c.parent(); return !(b && this.isPlayerPart(b)); }); if (h && q.vy < 0) { q.y = q.y + 0.2 - h.timeOfImpact + 0.05; q.vy = null; } else { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < this.killFor()) { L.splice(i, 1); continue; } } } }
    for (const p of this.players) { if (p.seat || p.flop > 0 || p.chick > 0 || p.frozen > 0 || p.itCD > 0 || p.swim || (q.by === p && q.t < 1.2)) continue; const c = p.cur.p; if (Math.hypot(c.x - q.x, c.z - q.z) > 1.05 || Math.abs(c.y - 0.6 * p.sz - q.y) > 1.1) continue; if (p.item && p.item !== q.k) continue; if (p.takeGun(q)) break; }
  }
};
// change the one in your hands for one on the ground
W.gunNear = function (c, k) { const G = this.party; if (!G || !G.guns) return null; let b = null, bd = 1.6; for (const q of G.guns) { if (!q.on || q.k === k) continue; const d = Math.hypot(c.x - q.x, c.z - q.z); if (d < bd && Math.abs(c.y - 0.6 - q.y) < 1.3) { bd = d; b = q; } } return b; };
const use = W.partyUse; W.partyUse = function (p) { if (GUN[p.item] && GUN[p.item].tool) return false; if (!p.seat && p.flop <= 0 && this.spots && this.spots.length && (p.item | 0) && !isGun(p.item | 0) && this.nearSpot(p.cur.p)) return false; if (!p.seat && !p.carry && !p.pin && p.flop <= 0) { const q = this.gunNear(p.cur.p, p.item); if (q && p.takeGun(q)) return true; } if (isGun(p.item | 0) && !p.seat) { if (this.nearVehicle && this.nearVehicle(p) || this.spots && this.nearSpot(p.cur.p)) return false; if (p.itCD <= 0 && p.flop <= 0) p.dropGun(3.2); return true; } return use.call(this, p); };
const pre = P.partyPre; P.partyPre = function (dt) { this.gunStep(dt); return pre.call(this, dt); };
const step = W.partyStep; W.partyStep = function (dt) { step.call(this, dt); this.gunsStep(dt); };
const bot = P.clearFx; P.clearFx = function () { this.kod = 0; this.hp = 100; return bot.call(this); };

/* ---------------- over the wire: which ones lie there, what somebody dropped, how many rounds are left ---------------- */
const snap = W.partySnap; W.partySnap = function (s, full) { snap.call(this, s, full); const G = this.party; if (G.guns && G.guns.length) { const F = G.guns.filter(q => q.fix), D = G.guns.filter(q => !q.fix); if (F.length) s.gf = F.map(q => q.on ? 1 : 0).join(''); if (D.length) s.gd = D.map(q => [q.id, q.k, r2(q.x), r2(q.y), r2(q.z), r2(q.yaw)]); } let n = null; for (const p of this.players) if (isGun(p.item | 0) || p.hp < 100) (n || (n = {}))[p.id] = [p.itemN | 0, Math.round(p.hp ?? 100)]; if (n) s.gn = n; };
const apply = W.partyApply; W.partyApply = function (s) { apply.call(this, s); const G = this.party; if (s.gf && G.guns) G.guns.filter(q => q.fix).forEach((q, i) => { q.on = s.gf[i] === '1'; }); if (s.gd || (G.guns && G.guns.some(q => !q.fix))) { if (!G.guns) G.guns = []; const D = s.gd || [], keep = G.guns.filter(q => q.fix); for (const [id, k, x, y, z, yaw] of D) { const o = G.guns.find(q => q.id === id); keep.push(Object.assign(o || { id, on: true }, { k, x, y, z, yaw })); } G.guns = keep; } this.gnv = s.gn || null; };
W.roundsOf = function (id) { const p = this.players.find(q => q.id === id); if (p) return [p.itemN | 0, p.hp ?? 100]; return this.gnv && this.gnv[id] || [0, 100]; };
void V3;
