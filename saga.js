// The story of the island (13.0), the part that whoever opened the room works out: the missions step by step, the people in it, those who are
// against you, their cars, the things that move. How it looks on each screen is in sagaui.js, what happens in sagaplot.js.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { World, Player } from './world.js';
import { GUN, FIRE, AIM } from './guns.js';
import { ROAD } from './cars.js';
import './life.js';
const V3 = THREE.Vector3, PI = Math.PI, S = Math.sin, C = Math.cos, DT = 1 / 60, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(S(a), C(a)), r2 = x => Math.round(x * 100) / 100, XF = R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_KINEMATIC, qY = a => ({ x: 0, y: S(a / 2), z: 0, w: C(a / 2) });
const W = World.prototype, P = Player.prototype;

/* ---------------- who is who ---------------- */
const man = (c, o) => ({ c, look: Object.assign({ k: 'human', head: 'real', fs: 'oval', stuff: 'soft', skin: '#eab58a', hair: 'short', hairc: '#3b2417', eyes: 'round', iris: '#5a3a22', acc: 'none', hat: 'none', fit: 'none', pants: 'jeans', pantc: '#3d5a8c', shoe: '#2d3445', shoek: 'sneaker', build: 'mid', gait: 'normal' }, o, { c }) });
export const CAST = {
  zey: { ink: '#7be0a0', v: 'zey', ...man('#3f8f63', { skin: '#d99c6c', hair: 'curly', hairc: '#1d1a1c', eyes: 'lash', acc: 'glasses', hat: 'headphones', fit: 'hoodie', build: 'slim', shoe: '#f0eee8' }) },
  hala: { ink: '#ff9ac0', v: 'hala', ...man('#c8407a', { fs: 'round', skin: '#f3c8a6', hair: 'topknot', hairc: '#8f8d92', eyes: 'lash', acc: 'shades', fit: 'dress', pants: 'tights', pantc: '#2b2d35', shoe: '#c8407a', build: 'round' }) },
  cev: { ink: '#ffb45a', v: 'cev', ...man('#2f5f86', { fs: 'square', skin: '#c08050', hair: 'buzz', hairc: '#3b2417', acc: 'beard', hat: 'cap', fit: 'overalls', pantc: '#24314f', shoek: 'boot', shoe: '#4a3526', build: 'strong' }) },
  dede: { ink: '#9fd0ff', v: 'dede', ...man('#f3efe4', { fs: 'long', skin: '#eab58a', hair: 'side', hairc: '#f3efe8', acc: 'beard', hat: 'none', fit: 'raincoat', ca: '#e2a81c', cb: '#2b3a55', pantc: '#26324a', shoek: 'boot', shoe: '#23262c', build: 'slim' }) },
  bar: { ink: '#d79bff', v: 'bar', ...man('#5b2a86', { fs: 'sharp', skin: '#fbd9c0', hair: 'side', hairc: '#1d1a1c', acc: 'mustache', fit: 'suit', ca: '#55227e', cb: '#e0b04a', ct: '#f7f2ea', pantc: '#3c1d5c', shoe: '#1b1622', shoek: 'boot', build: 'tall' }) },
  fot: { ink: '#ff8f7a', v: 'fot', ...man('#e6d6b2', { fs: 'big', skin: '#d99c6c', hair: 'none', acc: 'mustache', hat: 'cowboy', fit: 'jacket', ca: '#5d2f8c', cb: '#3a1c59', pantc: '#2b2d35', shoek: 'boot', build: 'big' }) },
  kra: { ink: '#c9b6ff', v: 'kra', ...man('#7a3fa8', { fs: 'long', skin: '#f3c8a6', hair: 'side', hairc: '#6b3f22', acc: 'shades', fit: 'suit', ca: '#6b3fa0', cb: '#f4c23a', pantc: '#2b2d35', shoe: '#1b1622', build: 'slim' }) },
  mem: { ink: '#e6d9a8', v: 'mem', ...man('#8a7a5a', { fs: 'round', skin: '#f3c8a6', hair: 'none', acc: 'glasses', fit: 'suit', ca: '#8a7450', cb: '#3f6f8f', pantc: '#5a4a3a', build: 'short' }) },
  gel: { ink: '#ffffff', v: 'gel', ...man('#f6f2ee', { fs: 'oval', skin: '#f3c8a6', hair: 'long', hairc: '#3b2417', eyes: 'lash', fit: 'dress', pants: 'tights', pantc: '#f6f2ee', shoe: '#f6f2ee', hat: 'flower', build: 'slim' }) },
  dam: { ink: '#b8c4d8', v: 'dam', ...man('#23262c', { fs: 'square', skin: '#d99c6c', hair: 'side', hairc: '#1d1a1c', fit: 'suit', ca: '#1e2027', cb: '#f3eee4', pantc: '#23262c', shoe: '#1b1622', build: 'mid' }) },
  cem: { ink: '#ffd35a', v: 'cem', ...man('#e8a51f', { fs: 'round', skin: '#fbd9c0', hair: 'afro', hairc: '#ff6fae', hat: 'party', fit: 'stripes', pants: 'jogger', pantc: '#4f9dff', shoe: '#c4472b', build: 'mid' }) }
};
for (let i = 0; i < 6; i++) CAST['g' + i] = { ink: '#d8e2ee', v: ['blue', 'yellow', 'green'][i % 3], ...man(['#4f9dff', '#ff6fae', '#8bd450', '#f4f1ea', '#e0a713', '#2fd6d0'][i], { fs: ['oval', 'round', 'long', 'square', 'sharp', 'oval'][i], skin: ['#f3c8a6', '#c08050', '#eab58a', '#75452a', '#fbd9c0', '#d99c6c'][i], hair: ['short', 'long', 'messy', 'afro', 'bob', 'pony'][i], hairc: ['#3b2417', '#1d1a1c', '#a0622d', '#1d1a1c', '#d49a45', '#6b3f22'][i], eyes: i % 2 ? 'lash' : 'round', fit: ['suit', 'dress', 'none', 'suit', 'dress', 'scarf'][i], ca: ['#3f6796', '', '', '#7a746a', '', ''][i], cb: ['#f0c04a', '', '', '#c4472b', '', ''][i], build: ['tall', 'slim', 'round', 'mid', 'short', 'mid'][i] }) };
export const CASTK = Object.keys(CAST);
// the people in purple: hp, gun, how well they shoot
const kad = (o, x) => ({ ...man('#23212b', { fit: 'jacket', ca: '#6b3fa0', cb: '#45246d', pantc: '#2b2d35', shoe: '#1b1622', shoek: 'boot', acc: 'shades', ...o }), hp: 70, gun: 13, ...x });
export const FOES = [
  kad({ skin: '#d99c6c', hair: 'buzz', hairc: '#1d1a1c', build: 'mid' }), kad({ skin: '#f3c8a6', hair: 'side', hairc: '#6b3f22', build: 'tall', acc: 'none' }, { gun: 14 }), kad({ skin: '#75452a', hair: 'short', hairc: '#1d1a1c', build: 'strong' }, { gun: 15, hp: 90 }), kad({ skin: '#eab58a', hair: 'mohawk', hairc: '#c4472b', build: 'slim', acc: 'none' }), kad({ skin: '#c08050', hair: 'pony', hairc: '#1d1a1c', eyes: 'lash', build: 'slim' }, { gun: 14 }), kad({ skin: '#fbd9c0', hair: 'messy', hairc: '#d49a45', build: 'round', acc: 'mustache' }),
  { ...CAST.fot, hp: 420, gun: 14 }, { ...CAST.kra, hp: 320, gun: 13 }, { ...CAST.bar, hp: 700, gun: 15 }
];
export const FOE0 = 200, SLOT0 = 20;   // ids and places of those who are against you

/* ---------------- the roads as a net ---------------- */
let NET = null; export function roadNet(T) {
  if (NET && NET.T === T) return NET; const N = [], link = (a, b) => { const d = Math.hypot(N[a].x - N[b].x, N[a].z - N[b].z); N[a].e.push([b, d]); N[b].e.push([a, d]); }, B = T.roads.map(q => { const a = N.length; q.pts.forEach((p, i) => { N.push({ x: p.x, y: p.y, z: p.z, e: [], q }); if (i) link(a + i - 1, a + i); }); if (q.closed) link(N.length - 1, a); return [a, N.length]; });
  T.roads.forEach((q, i) => { if (q.closed) return; for (const k of [B[i][0], B[i][1] - 1]) { let b = -1, bd = 12; for (let j = 0; j < N.length; j++) { if (N[j].q === q) continue; const d = Math.hypot(N[j].x - N[k].x, N[j].z - N[k].z); if (d < bd) { bd = d; b = j; } } if (b >= 0) link(k, b); } });
  const near = (x, z) => { let b = 0, bd = 1e9; for (let i = 0; i < N.length; i++) { const d = (N[i].x - x) ** 2 + (N[i].z - z) ** 2; if (d < bd) { bd = d; b = i; } } return [b, Math.sqrt(bd)]; };
  // the way from one place to another: points on the roads
  const route = (x0, z0, x1, z1) => { const [a] = near(x0, z0), [b] = near(x1, z1), D = new Float32Array(N.length).fill(1e9), P = new Int32Array(N.length).fill(-1), H = [[0, a]]; D[a] = 0; const h = i => Math.hypot(N[i].x - N[b].x, N[i].z - N[b].z); while (H.length) { let m = 0; for (let i = 1; i < H.length; i++) if (H[i][0] < H[m][0]) m = i; const [, i] = H[m]; H[m] = H[H.length - 1]; H.pop(); if (i === b) break; for (const [j, l] of N[i].e) { const d = D[i] + l; if (d < D[j] - 1e-4) { D[j] = d; P[j] = i; H.push([d + h(j), j]); } } } const L = []; for (let i = b; i >= 0; i = P[i]) L.push(N[i]); return L.reverse(); };
  return NET = { T, N, near, route };
}

/* ---------------- somebody behind a wheel ---------------- */
// follows a list of points, or hunts somebody. gives { dx, dy, jump }
export class Pilot {
  constructor(G, v, o = {}) { this.G = G; this.v = v; this.o = o; this.i = 0; this.stuck = 0; this.back = 0; this.I = { dx: 0, dy: 0, jump: false }; this.want = o.v || 14; this.lane = o.lane ?? 0; this.path = o.path || null; this.done = false; this.tr = 0; if (this.path) this.snap(); }
  snap() { const t = this.v.body.translation(); let b = 0, bd = 1e9; this.path.forEach((p, i) => { const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < bd) { bd = d; b = i; } }); this.i = b; }
  pt(i, q) { const P = this.path, n = P.length, a = P[Math.min(n - 1, i)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.x = a.x - (b.z - a.z) / l * this.lane; q.z = a.z + (b.x - a.x) / l * this.lane; q.y = a.y; return q; }
  step(dt) {
    const v = this.v, t = v.body.translation(), sp = v.speed(), yaw = v.yaw(), fx = S(yaw), fz = C(yaw), I = this.I, o = this.o, q = this.q || (this.q = {}); let want = typeof this.want === 'function' ? this.want(this, sp) : this.want, tx, tz, near = false; I.jump = false;
    if (o.hunt) { const T = o.hunt(); if (!T) { I.dx = 0; I.dy = 0; I.jump = true; return I; } const d = Math.hypot(T.x - t.x, T.z - t.z); this.dist = d; this.lost = d > 72 || d > 34 && this.tr > 1 ? (this.lost || 0) + dt : 0;
      if (this.lost > 1.6 && !v.wreck) { const g = this.G, b = g.back(54); if (b && g.live.every(p => Math.hypot(p.cur.p.x - b.x, p.cur.p.z - b.z) > 30)) { const hp = v.hp, max = v.max; g.put(v, b.x, b.z, b.yaw, { hp, v: Math.max(11, Math.min(22, Math.hypot(T.vx, T.vz))) }); v.max = max; this.lost = -2; this.tr = this.stuck = this.back = 0; } } // left behind: he knows a short cut
      if (d < 26 || !this.G.trail.length) { // comes up beside him, and now and then pushes
        near = true; const k = cl(d / 22, 0, 1.0), l = Math.hypot(T.vx, T.vz), ux = l > 3 ? T.vx / l : fx, uz = l > 3 ? T.vz / l : fz, al = (t.x - T.x) * ux + (t.z - T.z) * uz, la = (t.x - T.x) * -uz + (t.z - T.z) * ux; if (!this.sd || Math.abs(la) > 3.4 && Math.sign(la) !== this.sd) this.sd = la < 0 ? -1 : 1; this.push = (this.push ?? 2.5) - dt; if (this.push < -0.7) this.push = 2.2 + this.G.w.rng() * 2.4; const by = this.push < 0 && Math.abs(al) < 4.5 || l < 3 ? 0 : 3.1 * this.sd; if (this.push < 0 && Math.abs(al) >= 4.5) this.push = 0; tx = T.x + T.vx * k - uz * by; tz = T.z + T.vz * k + ux * by; this.al = al; } else { const L = this.G.trail; let b = 0, bd = 1e9; for (let i = L.length - 1; i >= 0; i--) { const e = Math.hypot(L[i].x - t.x, L[i].z - t.z); if (e < bd) { bd = e; b = i; } } const g = L[Math.min(L.length - 1, b + 3)]; tx = g.x; tz = g.z; if (bd > 40) { const s = L[Math.max(0, L.length - 12)]; tx = s.x; tz = s.z; } } want = Math.max(want, Math.min(o.max || 30, Math.hypot(T.vx, T.vz) + (near && Math.hypot(T.vx, T.vz) > 3 ? cl((1.2 - this.al) * 0.7, -4, 9) : cl((d - 7) * 0.5, -1.5, 9)))); }
    else { const P = this.path, look = 5.5 + Math.max(0, sp) * 0.5; while (this.i < P.length - 1) { this.pt(this.i, q); const ex = q.x - t.x, ez = q.z - t.z; if (Math.hypot(ex, ez) > look && ex * fx + ez * fz > -2) break; this.i++; } this.pt(this.i, q); tx = q.x; tz = q.z; if (this.i >= P.length - 2) { this.done = true; if (o.stop !== false) want = 0; } // bends
      let bend = 0; for (let k = 2; k < 10; k++) { const a = P[Math.min(P.length - 1, this.i + k - 3)] || P[0], b = P[Math.min(P.length - 1, this.i + k)], c = P[Math.min(P.length - 1, this.i + k + 3)], l = Math.hypot(b.x - a.x, b.z - a.z), m = Math.hypot(c.x - b.x, c.z - b.z); if (l < 1 || m < 1) break; bend = Math.max(bend, Math.abs(wrap(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z))) / (l + m) * 2); } want = Math.min(want, Math.sqrt((o.grip || 7.5) / Math.max(0.008, bend))); }
    const e = wrap(Math.atan2(tx - t.x, tz - t.z) - yaw); if (this.back > 0) { this.back -= dt; I.dy = -1; I.dx = cl(e * 2, -1, 1); return I; }
    I.dx = cl(-e * 2.5, -1, 1); if (Math.abs(e) > 1.9 && near && this.dist < 14) want = Math.min(want, 7); I.dy = want < 0.3 && Math.abs(sp) < 1 ? 0 : cl((want - sp) * 0.65, -1, 1); if (want < 0.3 && Math.abs(sp) < 1.2) I.jump = true;
    if (Math.abs(sp) < 0.9 && want > 2) { this.stuck += dt; if (this.stuck > 1.1) { this.stuck = 0; this.back = 1.1; this.tr++; } } else { this.stuck = Math.max(0, this.stuck - dt); if (sp > 5) this.tr = 0; } return I;
  }
}

/* ---------------- the story ---------------- */
export class Saga {
  // env: { time(key, args): seconds a line takes, cut: { on, i }, save(m, p), skip }
  constructor(w) {
    this.w = w; w.saga = this; this.foes = []; this.men = new Map(); this.cars = {}; this.carL = []; this.things = {}; this.thingL = []; this.trail = []; this.trT = 0; this.t = 0; this.q = []; this.cur = null; this.st = { o: null, k: null, b: null, x: 0 }; this.mi = -1; this.ph = 0; this.run = null; this.bad = null; this.frozen = false; this.last = ''; this.lastA = 0; this.H = 0.36; this.env = { time: () => 2, cut: { on: false, i: -1 }, save() {}, skip: false }; this.autos = []; this.M = [];
    w.peace = true; w.mortal = true; w.foeGoes = 6; w.foeGone = p => { p.goner = true; }; w.onDie = (p, by) => this.died(p, by); w.devices.push({ kind: 'saga', step: dt => this.step(dt) });
    // the missions can listen to what happens in the world
    this.ears = {}; const ev = w.ev; w.ev = (t, p, s, k) => { const f = this.ears[t]; if (f) f(p, s, k); return ev.call(w, t, p, s, k); }; this.rope = null;
  }
  /* ---------- things made before it starts, put away until somebody needs them ---------- */
  car(name, model, o = {}) { const k = this.carL.length, v = this.w[o.kind || 'car'](900 + k * 12, -240, 900, 0, { model, ...o }); v.name = name; v.home.y = -240; this.cars[name] = v; this.carL.push(v); this.park(v); return v; }
  thing(name, tr, o = {}) { const q = { name, tr, b: tr.body || tr.b, on: false, k: this.thingL.length, ...o }; this.things[name] = q; this.thingL.push(q); this.away(q); return q; }
  park(v) { for (const p of v.seats.slice()) if (p) this.w.leaveSeat(p); v.parked = true; v.hp = null; v.wreck = 0; v.ai = null; const b = v.body; b.setLinvel({ x: 0, y: 0, z: 0 }, false); b.setAngvel({ x: 0, y: 0, z: 0 }, false); b.setTranslation({ x: 900 + v.idx * 12, y: -240, z: 900 }, false); b.setEnabled(false); v.mesh.visible = false; }
  away(q) { q.on = false; q.b.setTranslation({ x: 700 + q.k * 5, y: -240, z: 700 }, false); if (q.b.isDynamic()) { q.b.setLinvel({ x: 0, y: 0, z: 0 }, false); q.b.setAngvel({ x: 0, y: 0, z: 0 }, false); } q.b.setEnabled(false); if (q.tr.mesh) q.tr.mesh.visible = false; }
  floor(x, z) { return this.w.floorAt ? this.w.floorAt(x, z) : this.w.T.at(x, z); }
  // y: how high the ground is there, if it is not the ground
  put(v, x, z, yaw, o = {}) { const y = (o.y ?? (v.kind === 'boat' ? 0.5 : this.floor(x, z))) + (v.kind === 'car' ? -ROAD + 0.16 : v.kind === 'heli' ? 1.12 : 0), b = v.body; v.parked = false; b.setEnabled(true); b.setTranslation({ x, y, z }, true); b.setRotation(qY(yaw), true); b.setLinvel({ x: S(yaw) * (o.v || 0), y: 0, z: C(yaw) * (o.v || 0) }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); v.steer = 0; if (v.kind === 'heli') { v.hyaw = yaw; v.yawV = 0; v.rotor = o.v ? 1 : 0; } v.home = { x, y, z, yaw }; v.idle = 0; v.wetT = 0; v.flipT = 0; v.hp = o.hp ?? null; v.max = v.hp; v.wreck = 0; v.burst = 0; v.boomAt = 0; v.mesh.visible = true; const c = v.tr; c.prev.p.set(x, y, z); c.cur.p.set(x, y, z); c.prev.q.set(0, S(yaw / 2), 0, C(yaw / 2)); c.cur.q.copy(c.prev.q); return v; }
  lay(q, x, y, z, o = {}) { q.on = true; q.b.setEnabled(true); q.b.setTranslation({ x, y, z }, true); q.b.setRotation(o.q || qY(o.yaw || 0), true); if (q.b.isDynamic()) { q.b.setLinvel(o.v || { x: 0, y: 0, z: 0 }, true); q.b.setAngvel(o.w || { x: 0, y: 0, z: 0 }, true); } if (q.tr.mesh) q.tr.mesh.visible = true; const c = q.tr; c.prev.p.set(x, y, z); c.cur.p.set(x, y, z); q.t = this.t; return q; }
  sit(p, v, i) { if (p.seat) this.w.leaveSeat(p); if (p.flop > 0) p.getUp(true); this.w.enterSeat(p, v, i); return p; }

  /* ---------- everybody who plays ---------- */
  get crew() { return this.w.players.filter(p => !p.foe && !p.away); }
  get live() { return this.crew.filter(p => !p.dead); }
  // the middle of them, or whoever is nearest to a place
  near(x, z) { let b = null, bd = 1e9; for (const p of this.live) { const d = Math.hypot(p.cur.p.x - x, p.cur.p.z - z); if (d < bd) { bd = d; b = p; } } return [b, bd]; }
  get lead() { const L = this.live; return L.find(p => p.seat && p.seat.i === 0) || L[0] || this.crew[0]; }
  // a place on the way the crew has come, that many metres back, and where the way leads from there
  back(m) { const L = this.trail, n = L.length; if (n < 5) return null; let d = 0, i = n - 1; while (i > 0 && d < m) { d += Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z); i--; } const a = L[i], b = L[Math.min(n - 1, i + 2)]; return { x: a.x, z: a.z, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; }
  place(x, z, yaw, o = {}) { const L = this.crew, n = L.length; L.forEach((p, i) => { if (p.seat) this.w.leaveSeat(p); if (p.dead) p.revive(100); if (p.flop > 0) p.getUp(true); const a = (i - (n - 1) / 2) * 1.3, X = x + C(yaw) * a, Z = z - S(yaw) * a; p.teleport(X, (o.y ?? this.floor(X, Z)) + 0.75, Z); p.facing = p.input.yaw = p.respawnYaw = yaw; p.hp = 100; p.safe = 1.5; }); this.look(yaw); }
  // which way everybody looks
  look(yaw) { this.ev('sgy', null, r2(yaw)); }
  // nothing to shoot with is left lying about
  sweep() { const g = this.w.party && this.w.party.guns; if (g) this.w.party.guns = g.filter(q => q.fix); }
  arm(k, n) { for (const p of this.crew) { p.item = k; p.itemN = n ?? (GUN[k] ? GUN[k].max : 3); p.fireCD = 0; } }
  safeAt(x, z, yaw = 0, y) { this.sp = { x, z, yaw, y }; }
  spawn(p) { const m = this.live.find(q => q !== p && !q.seat && q.flop <= 0); if (m) return { x: m.cur.p.x - S(m.facing) * 1.4, y: m.cur.p.y - 0.68, z: m.cur.p.z - C(m.facing) * 1.4, yaw: m.facing }; const s = this.sp; return s ? { x: s.x, y: s.y ?? this.floor(s.x, s.z), z: s.z, yaw: s.yaw } : null; }
  died(p) { if (p.foe) { this.kills = (this.kills || 0) + 1; return; } this.falls = (this.falls || 0) + 1; if (!this.run || this.bad || this.gentle) return; if (this.crew.every(q => q.dead)) this.fail('sgDead'); }

  /* ---------- those who are against you ---------- */
  foe(kind, x, z, yaw = 0, o = {}) {
    let n = 0; while (this.foes.some(p => p.id === FOE0 + n)) n++; const K = FOES[kind], w = this.w, p = w.addPlayer(SLOT0 + n, { id: FOE0 + n, name: '', color: K.c, look: K.look, showName: false }); p.bot = p.foe = true; p.kind = kind; p.hp = p.maxHp = o.hp ?? K.hp; p.item = o.gun ?? K.gun; p.itemN = p.item ? 999 : 0; p.kn = n; this.foes.push(p); p.B = { mode: o.mode || 'hold', see: 0, t: w.rng() * 2, shot: 0.6 + w.rng(), side: w.rng() < 0.5 ? 1 : -1, home: [x, z, yaw], range: o.range || 30, path: o.path || null, pi: 0, wait: 0, err: 0.1, alert: !!o.alert, slow: o.slow || 1, ...o.B };
    p.teleport(x, (o.y ?? this.floor(x, z)) + 0.72, z); p.facing = p.input.yaw = yaw; p.safe = 0; return p;
  }
  drop(p) { const i = this.foes.indexOf(p); if (i < 0) return; this.foes.splice(i, 1); this.w.ev('sgp', { x: p.cur.p.x, y: p.cur.p.y - 0.4, z: p.cur.p.z }, -1, 0); this.w.removePlayer(p.id); }
  clearFoes() { for (const p of this.foes.slice()) { this.foes.splice(this.foes.indexOf(p), 1); this.w.removePlayer(p.id); } }
  get alive() { return this.foes.filter(p => !p.dead); }
  // can he see him: a line from head to head that nothing stands in
  sees(p, q) { const a = p.cur.p, b = q.cur.p, x = b.x - a.x, y = b.y + 0.1 - a.y - 0.45, z = b.z - a.z, l = Math.hypot(x, y, z); if (l < 1.2) return true; const h = this.w.pw.castRay(new R.Ray({ x: a.x, y: a.y + 0.45, z: a.z }, { x: x / l, y: y / l, z: z / l }), l - 0.5, true, XF, undefined, undefined, undefined, this.w.thin ? c => !this.w.thin.has(c.handle) : undefined); return !h; }
  // free way in a direction, for whoever walks
  free(p, a, l) { const c = p.cur.p; for (const h of [-0.32, 0.35]) if (this.w.pw.castRay(new R.Ray({ x: c.x, y: c.y + h, z: c.z }, { x: S(a), y: 0, z: C(a) }), l, true, XF)) return false; const X = c.x + S(a) * l, Z = c.z + C(a) * l, g = this.w.pw.castRay(new R.Ray({ x: X, y: c.y + 0.5, z: Z }, { x: 0, y: -1, z: 0 }), 4, true, XF); if (!g) return false; const wy = this.w.waterAt({ x: X, y: 0, z: Z }); return !(wy != null && c.y + 0.5 - g.timeOfImpact < wy - 0.6); }
  steer(p, a, dt) { const B = p.B; if ((B.stT = (B.stT || 0) - dt) <= 0) { B.stT = 0.18 + this.w.rng() * 0.1; B.st = 0; for (const d of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.3, -2.3]) { const e = d * (B.side || 1); if (this.free(p, a + e, 1.5)) { B.st = e; break; } } } return a + (B.st || 0); }
  brain(p, dt) {
    const w = this.w, I = p.input, B = p.B, c = p.cur.p; Object.assign(I, { mx: 0, mz: 0, jump: false, gl: false, gr: false, use: false, flop: false, bk: 0, dx: 0, dy: 0, shout: false, emote: B.emote | 0, ey: 0 }); if (p.dead || p.flop > 0 || this.bad) return; B.t += dt;
    if (p.seat && p.seat.i === 0) { if (B.pilot) { const q = B.pilot.step(dt); I.dx = q.dx; I.dy = q.dy; I.jump = q.jump; I.shout = !!q.shout; } if (!B.gunner) return; }
    if (B.mode === 'none' || this.frozen) { if (B.look) { I.yaw = Math.atan2(B.look.x - c.x, B.look.z - c.z); I.ey = 0.01; } return; }
    // whom
    if ((B.see -= dt) <= 0) { B.see = 0.22 + w.rng() * 0.12; let b = null, bd = B.range * (B.alert ? 1.7 : 1); for (const q of this.live) { const d = q.cur.p.distanceTo(c); if (d > bd) continue; if (!B.alert && !p.seat) { const f = Math.abs(wrap(Math.atan2(q.cur.p.x - c.x, q.cur.p.z - c.z) - p.facing)); if (B.torch ? !(f < 0.42 && d < 12 || f < 1.15 && d < 3.8 || d < 0.9) : f > (B.cone || 1.1) && d > 4.5) continue; } if (this.sees(p, q)) { b = q; bd = d; } } if (b) { B.last = [b.cur.p.x, b.cur.p.z]; if (!B.alert) { B.sus = (B.sus || 0) + (B.quick ? 1 : B.torch ? 0.20 + 0.42 * (1 - bd / 12) : 0.34 + 0.5 * (1 - bd / B.range)); if (B.sus >= 1) { B.alert = true; w.ev('sga', { x: c.x, y: c.y, z: c.z }, p.slot, 1); if (this.onSeen) this.onSeen(p, b); } } } else if (!B.alert) B.sus = Math.max(0, (B.sus || 0) - 0.2); B.tg = b; B.d = bd; }
    const T = B.tg && !B.tg.dead ? B.tg : null;
    if (!B.alert) { // walks up and down, or stands and looks
      if (B.path && B.path.length) { const q = B.path[B.pi % B.path.length], dx = q[0] - c.x, dz = q[1] - c.z, d = Math.hypot(dx, dz); if (d < 0.7) { B.wait += dt; if (B.wait > (q[2] ?? 1.6)) { B.wait = 0; B.pi++; } } else { const a = this.steer(p, Math.atan2(dx, dz), dt); I.mx = S(a) * 0.42; I.mz = C(a) * 0.42; I.yaw = a; } } else { I.yaw = B.home[2] + S(B.t * 0.5) * 0.5; I.ey = 0.01; } if (B.sus > 0.1 && T) { I.mx = I.mz = 0; I.yaw = Math.atan2(T.cur.p.x - c.x, T.cur.p.z - c.z); I.ey = 0.01; } return;
    }
    const g = GUN[p.item], G = T ? T.cur.p : null; if (T) { B.lost = 0; B.err = Math.max(B.aim ?? 0.048 - 0.005 * Math.min(4, this.crew.length), B.err - dt * 0.05); } else { B.lost = (B.lost || 0) + dt; B.err = 0.14; }
    if (!p.seat) { let a = null, k = 1; const go = B.goal && !(T && B.d < 13), gd = go ? Math.hypot(B.goal[0] - c.x, B.goal[1] - c.z) : 0; B.bang = false; if (go) { B.lost = 0; if (gd > 2.3) a = Math.atan2(B.goal[0] - c.x, B.goal[1] - c.z); else { B.bang = true; I.yaw = Math.atan2(B.goal[2] - c.x, B.goal[3] - c.z); I.gr = Math.floor(B.t * 3) % 2 === 0; } } else if (T) { const to = Math.atan2(G.x - c.x, G.z - c.z), best = B.close ?? (p.item === 15 ? 6 : p.item === 16 ? 60 : 13); if (!g && !B.throwIt) { a = to; k = B.d > 1.5 ? 1 : 0; } else if (B.d > best + 4) a = to; else if (B.d < best - 5) { a = to + PI; k = 0.8; } else { if ((B.mv = (B.mv || 0) - dt) <= 0) { B.mv = 0.8 + w.rng() * 1.6; B.dir = w.rng() < 0.25 ? 0 : w.rng() < 0.5 ? 1 : -1; } if (B.dir) { a = to + B.dir * 1.5; k = 0.7; } } } else if (B.last && B.lost < 9) { const dx = B.last[0] - c.x, dz = B.last[1] - c.z; if (Math.hypot(dx, dz) > 1.4) a = Math.atan2(dx, dz); else B.last = null; } else if (B.chase !== false) { const [q, d] = this.near(c.x, c.z); if (q && d < 90) a = Math.atan2(q.cur.p.x - c.x, q.cur.p.z - c.z); } if (B.stay) { const dx = B.home[0] - c.x, dz = B.home[1] - c.z; if (Math.hypot(dx, dz) > B.stay) a = Math.atan2(dx, dz); else if (!T) a = null; } if (a != null) { const e = this.steer(p, a, dt), s = k * B.slow; I.mx = S(e) * s; I.mz = C(e) * s; I.yaw = e; if (g && !T || !g && !B.throwIt) I.bk |= 8 * (B.d > 9 || !T ? 1 : 0); if (p.ground && Math.hypot(p.vel.x, p.vel.z) < 0.5 && k > 0.5) { B.jam = (B.jam || 0) + dt; if (B.jam > 0.5) { I.jump = true; B.jam = 0; B.side = -B.side; } } else B.jam = 0; } }
    if (!T) return; const v = T.vel, tt = B.d / 60, ax = G.x + v.x * tt - c.x, ay = G.y + (T.flop > 0 ? -0.3 : 0.12) - c.y - 0.5 * p.sz, az = G.z + v.z * tt - c.z, wb = B.err * (1 + (p.seat ? 1.3 : 0)); I.yaw = Math.atan2(ax, az) + S(B.t * 2.3 + p.slot) * wb; I.pitch = Math.atan2(ay, Math.hypot(ax, az)) + S(B.t * 3.1 + p.slot * 2) * wb * 0.6; I.ey = 0.6;
    if (!g) { if (B.d < 1.7 && (B.hit = (B.hit || 0) - dt) <= 0) { B.hit = 1.1 + w.rng() * 0.8; I.gr = true; } else if (B.hit > 0.95) I.gr = true; if (B.throwIt && B.d > 3 && B.d < 16 && (B.thr = (B.thr || 1.5) - dt) <= 0) { B.thr = B.throwIt + w.rng() * 1.6; p.item = B.with; p.itemN = 9; I.use = true; } return; }
    // in bursts, never without a pause
    if ((B.shot -= dt) <= 0) { if (B.on) { B.on = false; B.shot = (B.rest || 0.9) + w.rng() * 0.9; } else { B.on = true; B.shot = g.auto ? 0.35 + w.rng() * 0.4 : g.pellets ? 0.12 : 0.55; } } const held = this.foes.filter(q => q.B && q.B.on && !q.dead).length; I.bk |= AIM | (B.on && held < (this.guns ?? 2 + Math.min(3, this.crew.length)) && B.d < (g.far || 60) && (g.auto || Math.floor(B.t * 5) % 2) ? FIRE : 0);
  }

  /* ---------- people of the story ---------- */
  man(id, x, z, yaw = 0, o = {}) { let m = this.men.get(id); if (!m) this.men.set(id, m = { id, act: '', em: 0, mood: '' }); Object.assign(m, { x, z, y: o.y ?? this.floor(x, z), yaw, to: null, sp: 0, v: null, si: 0, hold: 0 }, o); return m; }
  walk(id, x, z, sp = 2.4) { const m = this.men.get(id); if (m) { m.to = [x, z]; m.sp0 = sp; m.v = null; } return m; }
  ride(id, v, i) { const m = this.men.get(id) || this.man(id, 0, 0); m.v = v; m.si = i; m.to = null; return m; }
  gone(...L) { for (const id of L) this.men.delete(id); }
  stepMen(dt) { for (const m of this.men.values()) { if (m.v) continue; if (m.to) { const dx = m.to[0] - m.x, dz = m.to[1] - m.z, d = Math.hypot(dx, dz), s = Math.min(m.sp0, d * 5 + 0.3); if (d < 0.1) { m.to = null; m.sp = 0; } else { m.sp = s; m.x += dx / d * s * dt; m.z += dz / d * s * dt; m.yaw += wrap(Math.atan2(dx, dz) - m.yaw) * Math.min(1, dt * 9); m.y += (this.floor(m.x, m.z) - m.y) * Math.min(1, dt * 14); } } else if (m.face) { const p = m.face === 1 ? this.near(m.x, m.z)[0] : this.men.get(m.face) ? { cur: { p: this.men.get(m.face) } } : null; if (p) m.yaw += wrap(Math.atan2(p.cur.p.x - m.x, p.cur.p.z - m.z) - m.yaw) * Math.min(1, dt * 4); } } }

  /* ---------- what is said ---------- */
  line(who, key, ...a) { this.q.push([who, key, a]); }
  hush() { this.q.length = 0; this.cur = null; this.w.ev('sgl', null, -1, 0); }
  get talking() { return !!this.cur || this.q.length > 0; }
  stepLines(dt) { if (this.cur && (this.cur.t -= dt) <= 0) this.cur = null; if (!this.cur && this.q.length) { const [who, key, a] = this.q.shift(); this.cur = { who, key, t: this.env.time(key, a, who) + 0.25 }; this.w.ev('sgl', null, -1, [who, key, a]); } }

  /* ---------- what one is told to do ---------- */
  obj(key, ...a) { this.st.o = key ? [key, ...a] : null; }
  mark(x, z, r = 5, o = {}) { this.st.k = x == null ? null : [r2(x), r2(o.y ?? this.floor(x, z)), r2(z), r, o.t || 'go']; }
  follow(t, i) { this.st.k = [0, 0, 0, 0, t, i]; }   // t: 'car' (its number), 'foe' (his id) or 'all'
  bar(key, v) { this.st.b = key ? [key, Math.round(cl(v) * 1000) / 10] : null; }
  clock(t) { this.tm = t; }
  day(u) { const w = this.w; if (!w.dayU) return; let d = u - w.dayU(); while (d < -0.5) d += 1; while (d > 0.5) d -= 1; w.dayShift += d * (w.DAY_T || 600); }
  music(n) { if (this.mu === n) return; this.mu = n; this.w.ev('sgm', null, -1, n); }
  ev(t, p, k) { this.w.ev(t, p || null, -1, k); }

  /* ---------- building blocks for missions (they wait until it is done) ---------- */
  *wait(t) { while (t > 0) { t -= DT; yield; } }
  *until(f, max = 1e9) { let t = 0; while (!f()) { if ((t += DT) > max) return false; yield; } return true; }
  *say(...L) { for (const l of L) this.line(...l); yield* this.until(() => !this.talking); }
  // everybody there. o: { one: one is enough, stop: the car has to stand, t: what kind of mark, h: height }
  *go(x, z, r = 6, o = {}) { const y = o.y ?? this.floor(x, z); this.mark(x, z, r, { t: o.t, y }); const d = p => Math.hypot(p.cur.p.x - x, p.cur.p.z - z), at = p => d(p) < r && Math.abs(p.cur.p.y - y) < (o.h || 5); for (;;) { const L = this.live, a = L.filter(at); if (a.length && (!o.foot || a.every(p => !p.seat)) && (!o.stop || a.every(p => Math.hypot(p.vel.x, p.vel.z) < 2.5)) && (o.one || L.every(p => at(p) || d(p) < Math.max(26, r * 2.5)))) break; if (o.each) o.each(); yield; } this.mark(null); }
  // somebody behind the wheel, everybody in who fits
  *board(v, o = {}) { this.follow('car', v.idx); const n = Math.min(v.seats.length, this.live.length); yield* this.until(() => v.seats[0] && !v.seats[0].foe && (o.one || v.seats.filter(p => p && !p.foe).length >= Math.min(n, this.live.length) || this.live.every(p => p.seat))); this.mark(null); }
  *beat(L = this.foes.slice()) { this.follow('all', 0); yield* this.until(() => L.every(p => p.dead || !this.foes.includes(p))); this.mark(null); }
  *cut(id, o = {}) { this.frozen = true; this.hush(); this.env.skip = false; const c = this.env.cut; c.on = true; c.i = -1; this.cutId = id; this.ev('sgc', null, [id, ...(o.a || [])]); yield; }
  *shot(n) { yield* this.until(() => !this.env.cut.on || this.env.cut.i >= n || this.env.skip); }
  *cutEnd() { yield* this.until(() => !this.env.cut.on || this.env.skip); this.ev('sge', null, 0); this.cutId = null; this.env.cut.on = false; this.frozen = false; this.env.skip = false; yield* this.wait(0.05); }
  drive(v, path, o = {}) { const P = new Pilot(this, v, { path, ...o }); this.autos.push([v, P]); return P; }
  // nobody steers it any more; still: it stands
  let(v, still) { this.autos = this.autos.filter(q => q[0] !== v); v.ai = null; if (still) { const l = v.body.linvel(); v.body.setLinvel({ x: 0, y: Math.min(0, l.y), z: 0 }, true); v.body.setAngvel({ x: 0, y: 0, z: 0 }, true); } }
  // something hangs on a rope under a helicopter
  hang(v, q, len) { this.unhang(); const R0 = q.hook || 0.5; this.rope = { v, q, j: this.w.pw.createImpulseJoint(R.JointData.rope(len, { x: 0, y: -0.9, z: 0 }, { x: 0, y: R0, z: 0 }), v.body, q.b, true) }; q.b.wakeUp(); this.ev('unhook', q.b.translation()); return this.rope; }
  unhang() { if (!this.rope) return; try { this.w.pw.removeImpulseJoint(this.rope.j, true); } catch { /* gone already */ } this.rope = null; }
  // black for a moment; what happens in it nobody sees
  *dip(fn, t = 0.35) { this.ev('sgb', null, 1); this.frozen = true; yield* this.wait(0.42); if (fn) fn(); yield* this.wait(t); this.frozen = false; this.ev('sgb', null, 0); }
  route(...L) { const N = roadNet(this.w.T), O = []; for (let i = 0; i < L.length - 1; i++) { const q = N.route(L[i][0], L[i][1], L[i + 1][0], L[i + 1][1]); O.push(...(i ? q.slice(1) : q)); } return O; }
  // bang: { r: how far, d: how much of the hundred }
  boom(x, y, z, r = 5, d = 90, by = null) { const w = this.w; w.ev('sgx', { x, y, z }, -1, r); if (w.blast) w.blast(x, y, z, r, d, by); for (const v of w.vehicles) { if (v.parked) continue; const t = v.body.translation(), dx = t.x - x, dy = t.y - y, dz = t.z - z, l = Math.hypot(dx, dy, dz); if (l > r + 2) continue; const k = (1 - l / (r + 2.5)) * v.body.mass(); v.body.applyImpulse({ x: dx / (l || 1) * k * 7, y: k * 6, z: dz / (l || 1) * k * 7 }, true); if (v.hp != null) this.hitCar(v, d * 2.2 * (1 - l / (r + 2.5)), by); } for (const q of this.thingL) { if (!q.on || !q.b.isDynamic()) continue; const t = q.b.translation(), dx = t.x - x, dz = t.z - z, l = Math.hypot(dx, t.y - y, dz); if (l < r + 1) { const m = q.b.mass(); q.b.applyImpulse({ x: dx / (l || 1) * m * 6, y: m * 7, z: dz / (l || 1) * m * 6 }, true); if (q.keg && !q.fuse && l < r * 0.8) q.fuse = 0.25 + w.rng() * 0.2; } } }
  hitCar(v, d, by) { if (v.hp == null || v.wreck || d <= 0) return; v.hp -= d; v.hitBy = by; if (v.hp <= 0) { v.hp = 0; v.wreck = 0.01; const t = v.body.translation(); this.w.ev('sgw', { x: t.x, y: t.y, z: t.z }, -1, v.idx); if (v.kind === 'boat') for (const p of v.seats.slice()) if (p && p.foe && p.die) p.die(this.w.rng() - 0.5, this.w.rng() - 0.5, by && by.w ? by : null, 0, 0, 0); if (this.onWreck) this.onWreck(v, by); } }

  /* ---------- the missions ---------- */
  start(m, p = 0) { this.clear(); this.mi = m; this.ph = p; this.retry = p > 0; this.falls = this.kills = 0; this.t0 = this.t; this.run = this.flow(); }
  *flow() { const M = this.M[this.mi]; if (!this.retry) this.ev('sgt', null, this.mi); for (; this.ph < M.phases.length; this.ph++) { this.env.save(this.mi, this.ph); this.sp = null; yield* M.phases[this.ph](this, this.w); this.retry = false; } this.obj(null); this.mark(null); this.bar(null); this.tm = null; this.music(M.after ?? 7); this.ev('sgd', null, [this.mi, Math.round(this.t - this.t0), this.falls | 0, this.kills | 0]); const n = this.mi + 1; this.env.save(n, 0); yield* this.wait(M.last ? 3 : 6.5); if (n < this.M.length) { this.keep(); this.mi = n; this.ph = 0; this.retry = false; this.falls = this.kills = 0; this.t0 = this.t; this.run = this.flow(); } else this.run = null; }
  fail(key) { if (this.bad || !this.run) return; this.bad = { t: 3.6, key }; this.hush(); this.ev('sgf', null, key); }
  again() { this.bad = null; const m = this.mi, p = this.ph; this.clear(); this.mi = m; this.ph = p; this.retry = true; this.run = this.flow(); this.ev('sgr', null, 0); }
  // everything away, or only what belongs to the mission that is over
  keep() { this.sweep(); this.unhang(); this.ears = {}; this.onTime = null; this.clearFoes(); this.autos.length = 0; this.trail.length = 0; this.tm = null; this.gentle = false; this.onSeen = this.onWreck = null; this.tick = null; for (const q of this.thingL) if (q.on) this.away(q); const used = new Set(this.crew.map(p => p.seat && p.seat.v)); for (const v of this.carL) if (!v.parked && !used.has(v) && !v.stays) this.park(v); this.men.clear(); }
  clear() { if (this.cutId) { this.ev('sge', null, 0); this.cutId = null; this.env.cut.on = false; } this.frozen = false; this.keep(); this.hush(); this.obj(null); this.mark(null); this.bar(null); for (const v of this.carL) if (!v.parked) this.park(v); for (const p of this.crew) { if (p.seat) this.w.leaveSeat(p); if (p.dead) p.revive(100); p.hp = 100; p.item = 0; p.itemN = 0; } }

  step(dt) {
    this.t += dt; const w = this.w; if (this.frozen) for (const p of this.crew) Object.assign(p.input, { mx: 0, mz: 0, dx: 0, dy: 0, jump: !!(p.seat && p.seat.v.kind === 'car'), gl: false, gr: false, use: false, flop: false, shout: false, bk: 0, emote: 0 });
    // where the first of them has been: those who hunt come the same way
    if ((this.trT -= dt) <= 0) { this.trT = 0.2; const p = this.lead; if (p) { const c = p.cur.p, l = this.trail[this.trail.length - 1]; if (!l || Math.hypot(l.x - c.x, l.z - c.z) > 2.4) { this.trail.push({ x: c.x, z: c.z }); if (this.trail.length > 90) this.trail.shift(); } } }
    for (const [v, P] of this.autos) { const I = P.step(dt), d = v.driver; if (d) { d.input.dx = I.dx; d.input.dy = I.dy; d.input.jump = I.jump; } else v.ai = { input: I, step() {} }; }
    for (const v of this.carL) if (v.wreck && !v.parked) { v.wreck += dt; if (v.boomAt && v.wreck > v.boomAt && !v.burst) { v.burst = 1; const t = v.body.translation(); this.boom(t.x, t.y + 0.3, t.z, 5, 70); v.body.applyImpulse({ x: 0, y: v.body.mass() * 7, z: 0 }, true); } }
    for (const q of this.thingL) { if (!q.on) continue; if (q.fuse && (q.fuse -= dt) <= 0) { q.fuse = 0; const t = q.b.translation(); this.away(q); this.boom(t.x, t.y, t.z, q.rad || 5.5, q.dmg || 110); } if (q.life && this.t - q.t > q.life) this.away(q); else if (q.at) q.at(q, dt); }
    for (const p of this.foes.slice()) if (p.goner) this.drop(p);
    this.stepMen(dt); this.stepLines(dt); if (this.tm != null && !this.bad) { this.tm -= dt; if (this.tm <= 0) { this.tm = null; if (this.onTime) this.onTime(); else this.fail('sgLate'); } }
    if (this.bad) { if ((this.bad.t -= dt) <= 0) this.again(); return; } if (this.tick) this.tick(dt); if (this.run) this.run.next(); void w;
  }

  /* ---------- for the others ---------- */
  pack() {
    const s = this.st, o = { m: this.mi, o: s.o, k: s.k, b: s.b, t: this.tm != null ? Math.ceil(this.tm) : null, z: this.frozen ? 1 : 0, c: this.carL.map(v => v.parked ? 0 : 1).join(''), p: this.thingL.map(q => q.on ? 1 : 0).join(''), f: this.foes.map(p => [p.id, p.kind, p.dead ? 0 : Math.max(1, Math.round(p.hp / p.maxHp * 100)), p.B.alert ? 1 : Math.min(9, Math.round((p.B.sus || 0) * 10)) / 10, p.B.torch && !p.dead && p.flop <= 0 ? 1 : 0]), r: this.rope ? [this.rope.v.idx, this.rope.q.k] : 0, h: this.carL.filter(v => !v.parked && v.hp != null).map(v => [v.idx, Math.round(v.hp / v.max * 100)]), a: [...this.men.values()].map(m => [m.id, r2(m.x), r2(m.y), r2(m.z), r2(m.yaw), r2(m.sp || 0), m.act || '', m.em | 0, m.mood || '', m.v ? m.v.idx : -1, m.si | 0, r2(m.k || 1), m.snap | 0]), x: s.x }; return o;
  }
}

/* ---------------- how it hangs on the world ---------------- */
const extra = W.extraSnap; W.extraSnap = function (s, full) { extra.call(this, s, full); const G = this.saga; if (G) { const j = JSON.stringify(G.pack()); if (full || j !== G.last) { G.last = j; s.sg = j; } } };
const applyX = W.applyExtra; W.applyExtra = function (s) { applyX.call(this, s); if (s.sg && this.saga) { try { this.saga.net = JSON.parse(s.sg); } catch { return; } } };
const shot = W.shotBody; W.shotBody = function (b, E, d, g, by) { const G = this.saga; if (G) { const v = G.carL.find(q => q.body.handle === b.handle); if (v) { if (v.hp != null && !(by && by.foe && v.foes)) G.hitCar(v, g.dmg * (by && by.foe ? 0.35 : 1), by); } else { const q = G.thingL.find(q => q.on && q.b.handle === b.handle); if (q && q.keg && !q.fuse) q.fuse = 0.04; if (q && q.shot) q.shot(q, by); } } return shot.call(this, b, E, d, g, by); };
// a cake in the face counts too; and nobody needs to read a list of who hit whom
const hits = W.shotHits; W.shotHits = function (s, p) { const r = hits.call(this, s, p); if (this.saga && r === 1 && s.by && !s.by.foe !== !p.foe && !p.dead) { const l = Math.hypot(s.vx, s.vz) || 1; p.hurt(p.foe ? 34 : 24, s.by, 0, s.vx / l, s.vz / l, false, 0); } return r; };
// a slap. somebody who has not noticed anything goes to sleep right away
const sh0 = P.shove; P.shove = function (dx, dz, pow, up, fl, by, k) { const G = this.w.saga; if (G && k === 'slap' && by && !by.foe !== !this.foe && !this.dead && !(this.safe > 0)) { const B = this.B, asleep = this.foe && B && !B.alert && B.mode !== 'none'; this.hurt(asleep ? 9999 : this.foe ? 24 : 30, by, 0, dx, dz, false, 0); if (this.dead) return true; if (B && !B.alert && B.mode !== 'none') B.alert = true; } return sh0.call(this, dx, dz, pow, up, fl, by, k); };
// whoever sits in the helicopter is well protected; the helicopter is not
const hurt0 = P.hurt; P.hurt = function (d, by, ...a) { const v = this.foe && this.seat && this.seat.v; if (v && v.puppet && by && !by.foe) { this.w.saga.hitCar(v, d * 0.85, by); return 1; } return hurt0.call(this, d, by, ...a); };
const shoved = W.onShove; W.onShove = function (p, by, k) { if (this.saga && (p.foe || by && by.foe)) return; return shoved.call(this, p, by, k); };
void V3; void mix;
