// What somebody as tall as a thumb uses as a tool (13.0). Each chapter of the story gives two of them, one to each hero, and neither gets
// far without the other. In the attic: a rubber blower, and the paper parasol from a cocktail.
import R from './vendor/rapier.mjs';
import { THREE, CharacterView } from './gfx.js';
import { Player, World } from './world.js';
import './powers.js';   // first: a parasol is added to what those can do
import { ITEMS } from './party.js';
import { EXT } from './partyview.js';
import { GUN, FIRE, AIM, aimFrom } from './guns.js';
import { MODEL, PART, HOLD, FPV, gunModel, me, mt } from './gunview.js';
import { bake } from './cast.js';
import { canvasTex } from './kit.js';
const V3 = THREE.Vector3, P = Player.prototype, W = World.prototype, C2 = CharacterView.prototype, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, r2 = x => Math.round(x * 100) / 100, XF = R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_KINEMATIC;
export const BLOW = 17, UMB = 18, MINT = 19, SAUCE = 20, REACH = 15;
ITEMS[BLOW] = { id: 'blow', icon: '🌬️', n: 1 }; ITEMS[UMB] = { id: 'umb', icon: '⛱️', n: 1 }; ITEMS[MINT] = { id: 'mint', icon: '❄️', n: 1 }; ITEMS[SAUCE] = { id: 'sauce', icon: '🌶️', n: 1 };
const T0 = { tool: true, hip: 0, aim: 0, bloom: 0, max: 9, kick: 0, push: 0, ko: 0, dmg: 0, head: 0 };
GUN[BLOW] = { ...T0, id: 'blow', cd: 0.19, auto: true, far: REACH, zoom: 1.12 }; GUN[UMB] = { ...T0, id: 'umb', cd: 0.2, far: 8, zoom: 1.0 };
GUN[MINT] = { ...T0, id: 'mint', cd: 0.12, auto: true, far: 13, zoom: 1.12 }; GUN[SAUCE] = { ...T0, id: 'sauce', cd: 0.15, auto: true, far: 13, zoom: 1.12 };
export const isTool = k => !!(GUN[k] && GUN[k].tool);

/* ================================================= what they do ================================================= */
P.toolStep = function (dt, g) {
  const bk = this.input.bk | 0, can = !(this.flop > 0 || this.frozen > 0 || this.held || this.carry || this.swim || this.dead || this.busy); this.itemN = 1; TOOL[g.id](this, dt, can && !!(bk & FIRE), can && !!(bk & AIM), g, can);
};
const spray = kind => (p, dt, fire, aim, g, can) => { p.aiming = aim; p.gunUp = aim || fire ? 1.15 : Math.max(0, (p.gunUp || 0) - dt); if (aim) p.input.bk &= ~8; if (p.gunUp > 0) p.emote = 0; if (fire && can && p.fireCD <= 0) { p.fireCD = g.cd; p.w.spray(p, kind); } };
const TOOL = { mint: spray(0), sauce: spray(1),
  blow(p, dt, fire, aim, g, can) { p.aiming = aim; p.gunUp = aim || fire ? 1.15 : Math.max(0, (p.gunUp || 0) - dt); if (aim) p.input.bk &= ~8; if (p.gunUp > 0) p.emote = 0; if (fire && can && p.fireCD <= 0) { p.fireCD = g.cd; p.w.puff(p); } },
  umb(p, dt, fire, aim) {
    const b = p.body, v = b.linvel(), air = !p.ground && !p.seat && p.launched <= 0, inp = p.input; p.waft = Math.max(0, (p.waft || 0) - dt); p.autoT = Math.max(0, (p.autoT || 0) - dt); p.gunUp = 0;
    const st = aim ? 2 : fire || p.autoT > 0 || air && inp.jump && p.airT > 0.16 && v.y < 1.2 || p.umb === 1 && air && inp.jump ? 1 : 0; if (st !== (p.umb | 0)) { p.w.ev('umbo', p.cur.p, p.slot, st); p.umb = st; } p.aiming = st === 2; if (st) p.emote = 0; if (st === 2) { inp.bk &= ~8; if (p.waft > 0) p.sail = 0.3; } if (st !== 1 || !air) return;
    // it carries, and it carries better on somebody's breath
    let y = v.y; if (p.waft > 0) y += 13.4 * dt; if (y < -0.3) y += (-1.9 - y) * Math.min(1, dt * 9); const mv = Math.hypot(inp.mx, inp.mz), s = 6.6, k = Math.min(1, dt * 2.6) * (mv > 0.05 ? 1 : 0.3); b.setLinvel({ x: v.x + ((mv > 0.05 ? inp.mx * s : 0) - v.x) * k, y, z: v.z + ((mv > 0.05 ? inp.mz * s : 0) - v.z) * k }, true); p.screamed = true; p.airUse = p.airUse || 0;
  }
};
const up = P.usePower; P.usePower = function (dt, mv, hanging) { up.call(this, dt, mv, hanging); if (this.umb === 1 && this.item === UMB && !this.ground) this.gliding = true; else if (this.umb === 1 && this.item === UMB) this.gliding = true; };

// a breath of air: from the blower to where its owner is looking
// where it comes out, and which way it goes so that it arrives where one is looking
W.nozzle = function (p) {
  const inp = p.input, yaw = inp.yaw, pt = cl(inp.pitch, -1.3, 1.3), c = p.cur.p, d = { x: S(yaw) * C(pt), y: S(pt), z: C(yaw) * C(pt) }, o = aimFrom(p, p.aiming, yaw, pt), A = this.shotRay(o, d, 30, p, 0.02), E = { x: o.x + d.x * A.t, y: o.y + d.y * A.t, z: o.z + d.z * A.t }, m = { x: c.x + S(yaw) * 0.6, y: c.y + 0.12 + S(pt) * 0.4, z: c.z + C(yaw) * 0.6 }, L = Math.hypot(E.x - m.x, E.y - m.y, E.z - m.z) || 1; if (L > 0.8) { d.x = (E.x - m.x) / L; d.y = (E.y - m.y) / L; d.z = (E.z - m.z) / L; } p.facing = yaw; return { m, d, L };
};
// cold (0) or hot (1) on whatever is in front. w.therms: things that care { x, y, z, r, on(strength, kind, who, d), thru, off }
W.spray = function (p, kind) {
  const { m, d, L } = this.nozzle(p), far = GUN[kind ? SAUCE : MINT].far; this.ev('spr', { x: m.x, y: m.y, z: m.z }, p.slot, [kind, r2(d.x), r2(d.y), r2(d.z), r2(Math.min(far, L))]);
  const hit = (x, y, z, r, thru) => { const X = x - m.x, Y = y - m.y, Z = z - m.z, t = X * d.x + Y * d.y + Z * d.z; if (t < -0.4 || t > far + r) return 0; const q = Math.hypot(X - d.x * t, Y - d.y * t, Z - d.z * t); if (q > r + 0.3 + t * 0.07) return 0; if (!thru) { const l = Math.hypot(X, Y, Z) - r; if (l > 0.3) { const l1 = l + r; if (this.pw.castRay(new R.Ray(m, { x: X / l1, y: Y / l1, z: Z / l1 }), l, true, XF)) return 0; } } return cl(1.1 - t / far * 0.6, 0.3, 1); };
  for (const a of this.therms || []) { if (a.off) continue; const f = hit(a.x, a.y, a.z, a.r, a.thru); if (f) a.on(f, kind, p, d); }
  // what lies flat: water, soup. s: { hit(point, kind, who) }, the first one that the line meets
  for (const s of this.pools || []) { if (s.off || d.y > -0.02) continue; const y = s.y(), t = (y - m.y) / d.y; if (t < 0 || t > far + 4) continue; const x = m.x + d.x * t, z = m.z + d.z * t; if (!s.in(x, z, 0.4)) continue; if (t > 6.5 && this.pw.castRay(new R.Ray({ x: m.x + d.x * 2, y: m.y + d.y * 2, z: m.z + d.z * 2 }, d), t - 3, true, XF)) continue; s.hit(x, z, kind, p); break; }
  for (const q of this.players) { if (q === p || q.away || q.dead) continue; const c = q.cur.p, f = hit(c.x, c.y + 0.2, c.z, 0.45, false); if (f && !(q.idle && this.tale)) q.stung(kind, d, p); }
};
// a friend who gets it by mistake: a block of ice after a while, or a jump and a yell
P.stung = function (kind, d, by) { const T = this.w.time; if (this.busy || this.seat || this.flop > 0 || (this.stT || 0) > T) return; if (T - (this.stL ?? -9) > 0.6) this.stN = 0; this.stL = T; if (++this.stN < (kind ? 4 : 9)) return; this.stN = 0; this.stT = T + 3; if (kind) { const v = this.body.linvel(); this.body.setLinvel({ x: v.x + d.x * 3, y: 8.4, z: v.z + d.z * 3 }, true); this.w.ev('ouchh', this.cur.p, this.slot); } else if (this.freeze) this.freeze(1.5, by); };
W.puff = function (p) {
  const { m, d } = this.nozzle(p);
  this.wind(m, d, p, REACH); this.ev('puf', { x: m.x, y: m.y, z: m.z }, p.slot, [r2(d.x), r2(d.y), r2(d.z)]);
};
// everything light in front of it goes along. w.airs: things that wait for it { x, y, z, r, on(strength, direction, who), thru }
W.wind = function (m, d, by, reach, k0 = 1) {
  const hit = (x, y, z, r, thru) => { const X = x - m.x, Y = y - m.y, Z = z - m.z, t = X * d.x + Y * d.y + Z * d.z; if (t < -0.4 || t > reach + r) return 0; const q = Math.hypot(X - d.x * t, Y - d.y * t, Z - d.z * t); if (q > r + 0.35 + t * 0.15) return 0; if (!thru) { const l = Math.hypot(X, Y, Z) - r; if (l > 0.3) { const L = l + r; if (this.pw.castRay(new R.Ray(m, { x: X / L, y: Y / L, z: Z / L }), l, true, XF)) return 0; } } return cl(1 - t / reach, 0.06, 1) * k0; };
  for (const p of this.players) { if (p === by || p.away) continue; const c = p.cur.p, f = hit(c.x, c.y + 0.3, c.z, 0.75, false); if (f) p.blown(d, f, by); }
  for (const a of this.airs || []) { if (a.off) continue; const f = hit(a.x, a.y, a.z, a.r, a.thru); if (f) a.on(f, d, by); }
  const seen = new Set(), h = reach / 2; for (const b of this.bodiesIn(m.x + d.x * h, m.y + d.y * h, m.z + d.z * h, Math.abs(d.x) * h + 2.4, Math.abs(d.y) * h + 2.4, Math.abs(d.z) * h + 2.4)) { if (!b.isDynamic() || seen.has(b.handle) || this.isPlayerPart(b)) continue; seen.add(b.handle); const t = b.translation(), f = hit(t.x, t.y, t.z, 0.5, true); if (!f) continue; const q = Math.min(b.mass(), 120) * 2.3 * f; b.applyImpulse({ x: d.x * q, y: d.y * q + q * 0.10, z: d.z * q }, true); }
};
P.blown = function (d, f, by) {
  const T = this.w.tale; if (T && T.onBlown && this.flop <= 0 && T.onBlown(this, d, f, by)) return;
  if (this.flop > 0 || this.seat || this.dead) { if (this.flop > 0) this.body.applyImpulse({ x: d.x * f * 60, y: d.y * f * 60, z: d.z * f * 60 }, true); return; } const b = this.body, v = b.linvel(); if (this.item === UMB && this.idle) this.autoT = 1.0; const open = this.item === UMB && (this.umb || this.idle) ? this.umb || 1 : 0; void by;
  if (open === 1) { const U = 7.6 * f; this.waft = 0.34; b.setLinvel({ x: v.x + d.x * 1.7 * f, y: d.y > -0.35 ? Math.max(v.y, Math.min(U * cl(0.42 + d.y * 1.1), v.y + 3.4 * f + 1.2)) : v.y, z: v.z + d.z * 1.7 * f }, true); this.coyote = 0; this.airT = Math.max(this.airT, 0.17); }
  else if (open === 2) { this.waft = 0.3; b.setLinvel({ x: v.x + d.x * 4.4 * f, y: v.y + Math.max(0, d.y) * 2 * f, z: v.z + d.z * 4.4 * f }, true); }
  else b.setLinvel({ x: v.x + d.x * 1.5 * f, y: v.y + Math.max(0, d.y) * 1.0 * f, z: v.z + d.z * 1.5 * f }, true);
  const q = b.linvel(); this.vel.set(q.x, q.y, q.z);
};
// does the parasol of somebody stop what comes from there? (dx, dz: the way it flies)
W.shielded = function (p, dx, dz) { if (p.item !== UMB || p.umb !== 2) return false; const l = Math.hypot(dx, dz) || 1; return -(dx * S(p.input.yaw) + dz * C(p.input.yaw)) / l > 0.35; };

/* ================================================= what they look like ================================================= */
const rubber = () => mt('#c2271d', 0.34), black = () => mt('#26262b', 0.5), brass = () => mt('#cf9f48', 0.3, 0.8), stick = () => mt('#dcb785', 0.65), lathe = (L, n = 28) => new THREE.LatheGeometry(L.map(q => new THREE.Vector2(...q)), n);
MODEL.blow = () => [me(lathe([[0.034, 0], [0.05, 0.004], [0.05, 0.028], [0.034, 0.034]]).rotateX(H), brass(), 0.16, 0, 0.17), me(lathe([[0.040, 0.0], [0.034, 0.05], [0.020, 0.21], [0.0165, 0.29], [0.021, 0.298], [0.021, 0.31], [0.010, 0.31]]).rotateX(H), black(), 0.16, 0, 0.19), me(new THREE.CylinderGeometry(0.03, 0.036, 0.03, 16).rotateX(H), black(), 0.16, 0, -0.185)];
PART.blow = () => { const g = new THREE.Group(); g.add(me(lathe([[0.001, -0.18], [0.06, -0.172], [0.115, -0.13], [0.148, -0.055], [0.152, 0.02], [0.130, 0.09], [0.085, 0.145], [0.045, 0.175], [0.03, 0.18]], 36).rotateX(H), rubber()), me(new THREE.TorusGeometry(0.153, 0.006, 8, 40), rubber(), 0, 0, 0.0)); bake(g); g.position.set(0.16, 0, 0); return g; };
HOLD[BLOW] = { at: [0.16, -0.10, 0.34], low: [0.17, -0.24, 0.27], lr: [0.12, 0.10], l: [0.32, -0.005, 0.0], m: [0.16, 0, 0.52], turn: 0.1, k: 1.0, rec: [0.03, 0.02] }; FPV[BLOW] = [[0.30, -0.30, 0.50], [0.22, -0.26, 0.50]];
// a little bottle of mint so cold that everything freezes, and a bottle of the hottest sauce in town
const bottle = (c, cap, band) => () => [me(lathe([[0.001, -0.15], [0.085, -0.148], [0.098, -0.12], [0.098, 0.06], [0.075, 0.10], [0.04, 0.125], [0.001, 0.13]], 30).rotateX(H), c(), 0.16, 0, 0.02), me(lathe([[0.0985, -0.09], [0.1, -0.085], [0.1, 0.03], [0.0985, 0.035]], 30).rotateX(H), band(), 0.16, 0, 0.02), me(new THREE.CylinderGeometry(0.034, 0.045, 0.06, 18).rotateX(H), cap(), 0.16, 0, 0.175), me(new THREE.CylinderGeometry(0.011, 0.018, 0.09, 12).rotateX(H), cap(), 0.16, 0, 0.245), me(new THREE.BoxGeometry(0.022, 0.09, 0.03), cap(), 0.16, 0.065, 0.165)];
MODEL.mint = bottle(() => mt('#d7f3ec', 0.14, 0.0), () => mt('#ffffff', 0.3), () => mt('#1fa58a', 0.35)); MODEL.sauce = bottle(() => mt('#d2261b', 0.12), () => mt('#2f8f3f', 0.35), () => mt('#ffd23f', 0.4));
for (const k of [MINT, SAUCE]) { HOLD[k] = { at: [0.15, -0.08, 0.36], low: [0.17, -0.24, 0.27], lr: [0.08, 0.10], l: [0.16, -0.05, -0.08], m: [0.16, 0, 0.32], turn: 0.05, k: 1.35, rec: [0.008, 0.006] }; FPV[k] = [[0.30, -0.28, 0.52], [0.22, -0.24, 0.52]]; }
let PAPER = null; const paperTex = () => PAPER || (PAPER = canvasTex(1024, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffcf5a'); q.addColorStop(0.45, '#ff8a4a'); q.addColorStop(1, '#e8456a'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { const x = (i + 0.5) * w / 12; for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(255,248,232,.92)'; g.beginPath(); g.ellipse(x + S(k * 1.257) * 15, h * 0.70 + C(k * 1.257) * 15, 11, 7.5, -k * 1.257 + H, 0, 7); g.fill(); } g.fillStyle = '#ffcf3a'; g.beginPath(); g.arc(x, h * 0.70, 6, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,50,40,.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(i * w / 12, 0); g.lineTo(i * w / 12, h); g.stroke(); } g.fillStyle = 'rgba(255,240,215,.85)'; g.fillRect(0, h - 15, w, 7); }), PAPER.userData.perLevel = false, PAPER);
let CAN = null; function canopy() { if (CAN) return CAN; const N = 24, K = 7, P0 = [], U = [], I = []; for (let j = 0; j <= K; j++) for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, k = j / K, rib = i % 2 ? 1 : 0, r = 1.02 * k, y = -0.36 * k ** 1.35 - (rib ? 0.05 * k * k : 0); P0.push(C(a) * r, S(a) * r, y); U.push(i / N, k); } for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i, t = q + N + 1; I.push(q, t, q + 1, q + 1, t, t + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return CAN = g; }
let UM = null; const paperMat = () => UM || (UM = new THREE.MeshStandardMaterial({ map: paperTex(), roughness: 0.85, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: paperTex(), emissiveIntensity: 0.03 }));
MODEL.umb = () => [me(new THREE.CylinderGeometry(0.024, 0.026, 1.62, 10).rotateX(H), stick(), 0, 0, 0.62), me(new THREE.ConeGeometry(0.024, 0.10, 10).rotateX(H), stick(), 0, 0, 1.47), me(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 12).rotateX(H), mt('#c2475f', 0.8), 0, 0, 1.05)];
PART.umb = () => { const g = new THREE.Group(), top = new THREE.Mesh(canopy(), paperMat()); top.castShadow = true; g.add(top); const ribs = new THREE.Group(); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, q = me(new THREE.BoxGeometry(0.80, 0.012, 0.018), stick(), C(a) * 0.40, S(a) * 0.40, -0.15); q.rotation.set(0, 0, a); q.rotateY(0.40); ribs.add(q); } bake(ribs); g.add(ribs); g.position.set(0, 0, 1.42); return g; };
HOLD[UMB] = { m: [0, 0, 1.4], k: 1 }; for (const k of [BLOW, UMB, MINT, SAUCE]) EXT[ITEMS[k].id] = () => gunModel(k);

const _x = new V3(), _y = new V3(), _z = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new V3();
// closed over the shoulder, open over the head, or held against whatever comes
C2.umbPose = function (s, dt) {
  const F = this.gun || (this.gun = { k: 0, a: 0, rec: 0, v: 0, p: new V3(), q: new THREE.Quaternion(), m: new V3(), t: 9, on: false }); F.on = false; if (s.flop || s.sit && !s.glide || s.swim || ((s.fx | 0) & 7)) { F.k = 0; return; } if (F.it !== UMB) { F.it = UMB; F.k = 0.2; F.open = 0.12; F.w = [1, 0, 0]; } F.k = Math.min(1, F.k + dt * 5); F.t += dt;
  const st = s.grab && s.grab[0] ? 2 : s.glide ? 1 : 0, ks = this.ks || 1, ly = s.lookYaw ?? s.yaw, D = this.person ? this.person.D : null, sy = (D ? D.sh_ : 0.27) * ks; F.open += ((st ? 1 : 0.13) - F.open) * Math.min(1, dt * (st ? 15 : 10)); for (let i = 0; i < 3; i++) F.w[i] += ((i === st ? 1 : 0) - F.w[i]) * Math.min(1, dt * 14);
  if (st === 2) { let d = ly - s.yaw; d = Math.atan2(S(d), C(d)); s.yaw += d; } const y = this.yaw, f = _x.set(S(y), 0, C(y)), r = _y.set(-C(y), 0, S(y)), w = F.w, pt = s.look || 0, bob = S(this.time * 9) * 0.02 * cl(Math.hypot(s.vel.x, s.vel.z) / 6), vx = cl(s.vel.x * 0.035, -0.4, 0.4), vz = cl(s.vel.z * 0.035, -0.4, 0.4);
  // where the hand is and which way the stick points, in each of the three
  const hx = w[0] * 0.25 + w[1] * 0.05 + w[2] * 0.05, hy = w[0] * (-0.16 + bob) + w[1] * 0.20 + w[2] * -0.06, hz = w[0] * 0.17 + w[1] * 0.20 + w[2] * 0.36; F.p.copy(s.pos).addScaledVector(r, hx * ks).addScaledVector(f, hz * ks); F.p.y += sy + hy * ks;
  const dir = _z.set(0, 0, 0).addScaledVector(f, w[0] * -0.62 + w[2] * C(pt)).addScaledVector(r, w[0] * 0.10); dir.y += w[0] * 0.78 + w[1] + w[2] * S(pt); dir.x += vx * w[1]; dir.z += vz * w[1]; dir.normalize(); _v.copy(Math.abs(dir.y) > 0.9 ? f : new V3(0, 1, 0)); const a = _v.cross(dir).normalize(), b = dir.clone().cross(a); _m.makeBasis(a, b, dir); F.q.setFromRotationMatrix(_m); _q.setFromAxisAngle(dir, this.time * (st === 1 && s.vel.y < -0.5 ? 1.6 : 0)); F.q.premultiply(_q);
  const E = this.fp; if (E && E.k > 0.02) { const X = new V3(S(E.yaw), 0, C(E.yaw)), Y = new V3(-C(E.yaw), 0, S(E.yaw)); _v.copy(E.at).addScaledVector(Y, w[0] * 0.34 + w[1] * 0.16 + w[2] * 0.02).addScaledVector(X, w[0] * 0.55 + w[1] * 0.34 + w[2] * 0.5); _v.y += w[0] * -0.46 + w[1] * 0.02 + w[2] * -0.20; F.p.lerp(_v, E.k); }
  F.sc = ks * (0.4 + 0.6 * F.k); F.m.copy(dir).multiplyScalar(1.3).add(F.p); const h = (z, i) => new V3(i ? -0.02 : 0.02, 0, z).multiplyScalar(F.sc).applyQuaternion(F.q).add(F.p); s.hands[1] = h(0, 1); if (st) { s.hands[0] = h(st === 2 ? 0.22 : -0.10, 0); s.grab = [true, true]; } else s.grab = [false, true]; F.on = true; F.up = st > 0; F.aim = st === 2;
};
void mix;
