// Who else is out on the streets (13.0): cars that keep to their lane, stop at red lights and honk at you, and people going about their day.
// Every car is a real one: walk up to it and it is yours. The people walk by the clock, so they are at the same place on everybody's screen.
import R from './vendor/rapier.mjs';
import { THREE, CharacterView, normLook, mulberry, detail } from './gfx.js';
import { Vehicle } from './vehicle.js';
import { World } from './world.js';
import { AX, SZ, EDGE, Y0, KERB, colOf, rowOf } from './cityplan.js';
import { lightOf } from './street.js';
import { ROAD } from './cars.js';
import { randomPerson } from './closet.js';
const V3 = THREE.Vector3, W = World.prototype, PI = Math.PI, S = Math.sin, C = Math.cos, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(S(a), C(a)), mod = (a, b) => ((a % b) + b) % b;

/* ---------------- lanes ---------------- */
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // north, east, south, west
const OUT = 4.9;                                   // where cars wait before a crossing
const NI = AX.length, NJ = SZ.length, ok = (i, j) => i >= 0 && j >= 0 && i < NI && j < NJ;
// how far from the middle of the road a lane is
const laneAt = (Q, k, park) => { const lw = (Q[1] - 0.35 - Q[3]) / Q[2]; return Q[2] === 1 ? Q[1] * 0.47 : Q[3] + 0.2 + lw * ((park ? 0 : k) + 0.5); };
const PARKED = i => i === 0;                       // Ocean Drive: the outer lane is for parking
const lane = (i, j, d, k) => d & 1 ? laneAt(SZ[j], k) : laneAt(AX[i], k, PARKED(i));
// a point on the lane that leaves crossing (i, j) in direction d, s metres after its middle
const onLane = (i, j, d, k, s) => { const [dx, dz] = DIR[d], o = lane(i, j, d, k); return [AX[i][0] + dx * s - dz * o, SZ[j][0] + dz * s + dx * o]; };
const half = (i, j, d) => d & 1 ? AX[i][1] : SZ[j][1];

class Driver {
  constructor(w, v, r, i, j, d) { this.w = w; this.v = v; this.r = r; this.input = { dx: 0, dy: 0, jump: false, shout: false }; this.t = r() * 9; this.wait = 0; this.stuck = 0; this.calm = 8.6 + r() * 3; this.place(i, j, d); }
  // stand on the lane from crossing (i, j) towards d
  place(i, j, d, f = 0.15 + this.r() * 0.6) {
    const [dx, dz] = DIR[d]; this.i = i; this.j = j; this.d = d; this.k = this.r() < 0.5 ? 0 : 1; const L = this.len(), [x, z] = onLane(i, j, d, this.k, half(i, j, d) + 3 + f * (L - half(i, j, d) - 8)), b = this.v.body, a = Math.atan2(dx, dz); b.setTranslation({ x, y: Y0 - ROAD + 0.06, z }, true); b.setRotation({ x: 0, y: S(a / 2), z: 0, w: C(a / 2) }, true); b.setLinvel({ x: dx * 4, y: 0, z: dz * 4 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.path = []; this.ahead(x, z); this.T = [x, z]; this.stuck = 0; this.wait = 0;
  }
  len() { const [dx, dz] = DIR[this.d]; return this.d & 1 ? Math.abs(AX[this.i + dx][0] - AX[this.i][0]) : Math.abs(SZ[this.j + dz][0] - SZ[this.j][0]); }
  // the way up to the next crossing, and through it
  ahead(x, z) {
    const { i, j, d } = this, [dx, dz] = DIR[d], L = this.len(), ni = i + dx, nj = j + dz, end = L - half(ni, nj, d) - OUT, P1 = onLane(i, j, d, this.k, end); this.path.push({ a: [x, z], b: P1, stop: null });
    const opts = [0, 1, 3].map(q => (d + q) % 4).filter(q => ok(ni + DIR[q][0], nj + DIR[q][1])), nd = opts[Math.floor(this.r() * opts.length)], nk = nd === d ? this.k : (nd === (d + 1) % 4 ? 1 : 0), B = onLane(ni, nj, nd, nk, half(ni, nj, nd) + 1.5); const A = P1, turn = nd !== d; const c = turn ? (d & 1 ? [B[0], A[1]] : [A[0], B[1]]) : [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    this.path.push({ a: A, c, b: B, stop: d & 1 ? 1 : 0, turn, done: () => { this.i = ni; this.j = nj; this.d = nd; this.k = nk; this.ahead(B[0], B[1]); } }); this.u = this.u && this.path.length > 2 ? this.u : 0;
  }
  // move the point we drive after along the way; false when a red light holds it
  push(m) {
    const p = this.path[0]; if (!p) return false; if (p.stop !== null && this.u < 0.02) { const l = lightOf(p.stop, this.w.time); if (l === 0 || (l === 1 && this.sp < 7)) return false; }
    const L = Math.max(0.5, Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) * (p.turn ? 1.12 : 1)); this.u += m / L; if (this.u >= 1) { this.u = 0; this.path.shift(); this.T = [...p.b]; if (p.done) p.done(); return true; }
    const u = this.u; if (p.c && p.turn) { const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; this.T = [p.a[0] * a + p.c[0] * b + p.b[0] * c, p.a[1] * a + p.c[1] * b + p.b[1] * c]; } else this.T = [p.a[0] + (p.b[0] - p.a[0]) * u, p.a[1] + (p.b[1] - p.a[1]) * u]; return true;
  }
  step(dt) {
    const v = this.v, w = this.w, t = v.body.translation(), sp = this.sp = v.speed(), yaw = v.yaw(), fx = S(yaw), fz = C(yaw), I = this.input; this.t += dt; const look = 4.4 + Math.max(0, sp) * 0.42; let held = false; for (let n = 0; n < 60; n++) { const d = Math.hypot(this.T[0] - t.x, this.T[1] - t.z), f = (this.T[0] - t.x) * fx + (this.T[1] - t.z) * fz; if (d > look && f > 0) break; if (!this.push(0.35)) { held = true; break; } }
    const ex = this.T[0] - t.x, ez = this.T[1] - t.z, dist = Math.hypot(ex, ez), e = wrap(Math.atan2(ex, ez) - yaw), bend = this.path[0] && this.path[0].turn ? 1 : this.path[0] && this.path[1] && this.path[1].turn && Math.hypot(this.path[0].b[0] - t.x, this.path[0].b[1] - t.z) < 13 ? 1 : 0; let want = bend ? 4.8 : this.calm; if (held) want = Math.min(want, Math.max(0, (dist - 0.9) * 0.9));
    // somebody in the way?
    let gap = 1e9, who = null; for (const o of w.vehicles) { if (o === v || o.kind !== 'car') continue; const q = o.body.translation(), x = q.x - t.x, z = q.z - t.z, f = x * fx + z * fz; if (f < 1 || f > 9 + sp * 1.3) continue; const l = Math.abs(x * fz - z * fx); if (l > 1.75) continue; if (f - 5.0 < gap) { gap = f - 5.0; who = o; } }
    for (const p of w.players) { if (p.seat) continue; const q = p.cur.p, x = q.x - t.x, z = q.z - t.z, f = x * fx + z * fz; if (f < 1 || f > 6 + sp * 1.2 || Math.abs(q.y - t.y) > 2 || Math.abs(x * fz - z * fx) > 1.5) continue; if (f - 3.4 < gap) { gap = f - 3.4; who = p; } }
    if (this.past > 0) { this.past -= dt; if (who && who.body && who.spec) gap = 1e9; } want = Math.min(want, Math.max(0, gap * 0.9)); I.shout = false; if (who && gap < 1.2) { this.wait += dt; if (!who.spec && this.wait > 1.3 && this.t > (this.horn || 0)) { this.horn = this.t + 3 + this.r() * 3; I.shout = true; } if (who.spec && this.wait > 7) { this.past = 2.5; this.wait = 0; } } else this.wait = 0;
    I.dx = cl(-e * 2.3, -1, 1); I.dy = want < 0.25 && sp < 1 ? 0 : cl((want - sp) * 0.55, -1, 0.85); I.jump = want < 0.2 && sp < 0.6;
    // lost, upside down or wedged in: start again somewhere nobody is looking
    if (sp < 0.4 && !held && !who) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2); if (this.stuck > 7 || Math.abs(t.y - (Y0 - ROAD)) > 2.5 || dist > 26) this.again();
  }
  again() { const w = this.w, far = (x, z) => w.players.every(p => Math.hypot(p.cur.p.x - x, p.cur.p.z - z) > 75); for (let n = 0; n < 12; n++) { const i = Math.floor(this.r() * NI), j = Math.floor(this.r() * NJ), d = Math.floor(this.r() * 4); if (!ok(i + DIR[d][0], j + DIR[d][1])) continue; const [x, z] = onLane(i, j, d, 0, 25); if (!far(x, z)) continue; if (w.vehicles.some(o => o !== this.v && Math.hypot(o.body.translation().x - x, o.body.translation().z - z) < 14)) continue; this.place(i, j, d); return; } this.stuck = 2; }
}

/* ---------------- people ---------------- */
const WALK = 14, KO_T = 4.6;                       // how many different people there are; how long somebody lies there
const TOPS = ['#e9e6df', '#23272e', '#8a2f2c', '#2f4a63', '#7d8a72', '#c9b48e', '#56606b', '#d8a89a', '#3f5f55', '#b9c4cc', '#6a4a3a', '#d9c46a', '#9a5a6a', '#41506e'], LEGS = ['#2b3a55', '#1f2430', '#6d6558', '#4a5568', '#b7a888', '#38424a', '#8a8f94'], SHOES = ['#f0eee8', '#23262c', '#7a5236', '#8d2f2a', '#3d4a5c'];
const LOOKS = []; const looks = () => { if (LOOKS.length) return LOOKS; const was = Math.random, r = mulberry(5150); Math.random = r; for (let i = 0; i < WALK; i++) { const q = randomPerson('human', i % 7 === 6 ? 1 : 0); q.gait = i % 5 === 4 ? q.gait : 'normal'; const l = { k: 'human', c: q.color, hat: q.hat, eyes: q.eyes, acc: q.acc, fit: q.fit, shoe: q.shoe }; for (const n of ['head', 'fs', 'stuff', 'build', 'skin', 'hair', 'hairc', 'iris', 'pants', 'pantc', 'shoek', 'gait']) l[n] = q[n]; l.c = TOPS[Math.floor(r() * TOPS.length)]; l.pantc = LEGS[Math.floor(r() * LEGS.length)]; l.shoe = SHOES[Math.floor(r() * SHOES.length)]; if (l.head === 'real' && !['#1d1a1c', '#6b3f22', '#2a1c14', '#c9a05a', '#8a4b2a', '#8d8a86'].includes(l.hairc)) l.hairc = ['#1d1a1c', '#6b3f22', '#2a1c14', '#c9a05a', '#8a4b2a', '#8d8a86'][Math.floor(r() * 6)]; LOOKS.push(normLook(l)); } Math.random = was; return LOOKS; };
const WAYS = []; { // round the blocks and up and down the promenade
  const box = (x0, x1, z0, z1, m) => [[x0 + m, z0 + m], [x1 - m, z0 + m], [x1 - m, z1 - m], [x0 + m, z1 - m]]; for (let i = 0; i < NI - 1; i++) for (let j = 0; j < NJ - 1; j++) WAYS.push(box(...colOf(i), ...rowOf(j), i === 0 ? 2.0 : 1.7)); WAYS.push([[-162.4, EDGE.z0 + 4], [-162.4, EDGE.z1 - 4], [-166.8, EDGE.z1 - 4], [-166.8, EDGE.z0 + 4]]);
}
// ways: closed lines of [x, z]; how many walk on each; gy(x, z): how high the ground is there
export function folkOn(ways, count, gy, wide = 1.1) { const r = mulberry(808), L = []; ways.forEach((P, w) => { const l = P.map((p, i) => Math.hypot(P[(i + 1) % P.length][0] - p[0], P[(i + 1) % P.length][1] - p[1])), M = l.reduce((a, b) => a + b, 0), n = count(w); for (let k = 0; k < n; k++) L.push({ i: L.length, w, P, l, M, gy, s0: r() * M, v: (1.15 + r() * 0.7) * (r() < 0.5 ? -1 : 1), off: (r() - 0.5) * (P.wide || wide), look: L.length % WALK, ph: r() * 40, rest: 16 + r() * 22 }); }); return L; }
let TOWNF = null; const townFolk = () => TOWNF || (TOWNF = folkOn(WAYS, w => w === WAYS.length - 1 ? 9 : w < 4 ? 4 : 3, () => Y0 + KERB));
// where somebody is at a time: [x, z, yaw, how fast]
export function folkAt(q, t, out = []) {
  const T = q.rest + 5, u = t + q.ph, n = Math.floor(u / T), f = u - n * T, go = Math.min(f, q.rest), s = mod(q.s0 + q.v * (n * q.rest + go), q.M), P = q.P, L = q.l; let k = 0, a = s; while (k < P.length - 1 && a > L[k]) { a -= L[k]; k++; } const A = P[k], B = P[(k + 1) % P.length], e = a / L[k], dx = (B[0] - A[0]) / L[k], dz = (B[1] - A[1]) / L[k], g = q.v > 0 ? 1 : -1, sp = f < q.rest ? Math.abs(q.v) : 0;
  out[0] = A[0] + (B[0] - A[0]) * e + dz * q.off; out[1] = A[1] + (B[1] - A[1]) * e - dx * q.off; out[2] = Math.atan2(dx * g, dz * g); out[3] = sp; out[4] = q.gy(out[0], out[1]) + 0.68; return out;
}
// thrown through the air by a car, a slap or a shot; k: seconds since then
const flight = (D0, k, p) => { const g = 15, G0 = D0.g, T = D0.T || (D0.T = Math.max(0.25, (D0.vy + Math.sqrt(D0.vy * D0.vy + 2 * g * Math.max(0.02, D0.y - (G0 - 0.42)))) / g)), u = Math.min(k, T), sl = Math.min(0.5, Math.max(0, k - T)); p.set(D0.x + D0.vx * (u + sl * 0.5), Math.max(G0 - 0.42, D0.y + D0.vy * u - g * u * u / 2), D0.z + D0.vz * (u + sl * 0.5)); return k < T; };

/* ---------------- the world's side ---------------- */
const CARS_T = [['sedan', '#8d949c'], ['sedan', '#e0a713', 'taxi'], ['suv', '#14171c'], ['boxy', '#e9ecef'], ['van', '#e9ecef'], ['sedan', '#1f4fa8'], ['sport', '#d9632a'], ['classic', '#e88aa6', 'two'], ['pickup', '#1d6f5a'], ['sedan', '#e0a713', 'taxi'], ['suv', '#b3161f'], ['boxy', '#c9b48a']];
W.addTraffic = function (n, make) {
  if (make) { const w = this, r = mulberry(31), L = w.drivers = []; for (let k = 0; k < n; k++) { const [model, color, deco] = CARS_T[k % CARS_T.length], v = w.car(0, 60 + k * 4, 0, 0, { model, color, deco, traffic: true }); v.ai = make(w, v, r, k); v.lamps = true; L.push(v); const t = v.body.translation(); v.home = Object.assign(v.home || {}, { x: t.x, y: t.y, z: t.z }); } w.devices.push({ kind: 'traffic', step: dt => { for (const v of L) if (v.ai) { if (!v.driver) v.ai.step(dt); } else if (!v.seats.some(Boolean) && v.idle > 45 && w.players.every(p => p.cur.p.distanceTo(v.tr.cur.p) > 80)) { v.ai = make(w, v, r, Math.floor(r() * 9)); v.ai.again(); w.ev('driver', v.tr.cur.p, -1, v.idx); } } }); return; }
  const w = this, r = mulberry(31), L = w.drivers = []; const spots = []; for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) for (let d = 0; d < 4; d++) if (ok(i + DIR[d][0], j + DIR[d][1])) spots.push([i, j, d]);
  for (let k = 0; k < n && spots.length; k++) { const [i, j, d] = spots.splice(Math.floor(r() * spots.length), 1)[0], [model, color, deco] = CARS_T[k % CARS_T.length], [x, z] = onLane(i, j, d, 0, 24), v = w.car(x, Y0 - ROAD + 0.1, z, 0, { model, color, deco, traffic: true }); v.ai = new Driver(w, v, r, i, j, d); v.lamps = true; L.push(v); }
  w.devices.push({ kind: 'traffic', step: dt => { for (const v of L) if (v.ai) { if (!v.driver) v.ai.step(dt); } else if (!v.seats.some(Boolean) && v.idle > 45 && w.players.every(p => p.cur.p.distanceTo(v.tr.cur.p) > 80)) { v.ai = new Driver(w, v, r, 1, 1, 1); v.ai.again(); w.ev('driver', v.tr.cur.p, -1, v.idx); } } });
};
// somebody opens the door of a car that already has a driver
W.takeCar = function (v, p) { if (!v.ai) return; v.ai = null; const t = v.body.translation(), a = v.yaw(); this.ev('jack', { x: t.x + C(a) * 1.5, y: t.y + 0.4, z: t.z - S(a) * 1.5 }, p.slot, [v.idx, Math.round(a * 100) / 100]); };
// is one of the walkers there? the way of a shot: from o along d (unit), at most max metres. returns [who, metres]
W.folkHit = function (o, d, max, rad = 0.36) { if (!this.folk) return null; let best = null; const q = []; for (const f of this.folkL) { if (this.folkKO && this.folkKO.has(f.i)) continue; folkAt(f, this.time, q); const x = q[0] - o.x, z = q[1] - o.z, L = d.x * d.x + d.z * d.z; if (L < 1e-6) continue; const t = (x * d.x + z * d.z) / L; if (t < 0 || t > max || (best && t > best[1])) continue; if (Math.hypot(o.x + d.x * t - q[0], o.z + d.z * t - q[1]) > rad) continue; const y = o.y + d.y * t; const G0 = q[4]; if (y < G0 - 0.7 || y > G0 + 0.95) continue; best = [f, t, y > G0 + 0.42]; } return best; };
W.folkFall = function (f, vx, vy, vz, slot = -1, how = 0) { if (!this.folkKO) this.folkKO = new Map(); if (this.folkKO.has(f.i)) return; const q = folkAt(f, this.time); if (this.mortal && (how === 2 || how === 1 && Math.hypot(vx, vz) > 13)) how += 2; this.folkKO.set(f.i, this.time + (how > 2 ? 64 : KO_T + 1.2)); this.ev('folk', { x: q[0], y: q[4], z: q[1] }, slot, [f.i, Math.round(vx * 10) / 10, Math.round(vy * 10) / 10, Math.round(vz * 10) / 10, how]); };
W.addFolk = function (list) {
  const w = this, FOLK = w.folkL = list || townFolk(); w.folk = true; w.folkKO = new Map(); const q = []; w.devices.push({ kind: 'folk', n: 0, step() {
    for (const [i, t] of w.folkKO) if (t < w.time) w.folkKO.delete(i); if (++this.n % 2) return;
    for (const v of w.vehicles) { if (v.kind !== 'car') continue; const lv = v.body.linvel(), sp = Math.hypot(lv.x, lv.z); if (sp < 3.4) continue; const t = v.body.translation(), a = v.yaw(), fx = S(a), fz = C(a); for (const f of FOLK) { folkAt(f, w.time, q); if (Math.abs(q[4] - t.y) > 2.2) continue; const x = q[0] - t.x, z = q[1] - t.z; if (Math.abs(x) > 3.4 || Math.abs(z) > 3.4 || w.folkKO.has(f.i)) continue; const al = x * fx + z * fz, la = x * fz - z * fx; if (Math.abs(al) > 2.7 || Math.abs(la) > 1.25) continue; w.folkFall(f, lv.x * 0.85 + fz * la * 1.5, 4.5 + sp * 0.22, lv.z * 0.85 - fx * la * 1.5, v.driver ? v.driver.slot : -1, 1); } }
  } });
  // slaps reach them too
  const was = w.onSlap; w.onSlap = function (p, x, y, z, shot) { let hit = was ? was.call(w, p, x, y, z, shot) : false; for (const f of FOLK) { folkAt(f, w.time, q); if (Math.hypot(q[0] - x, q[1] - z) > (shot ? 0.7 : 0.95) || Math.abs(y - q[4]) > 1.2 || w.folkKO.has(f.i)) continue; const a = p ? p.facing : 0; w.folkFall(f, S(a) * 7, 4.2, C(a) * 7, p ? p.slot : -1, 0); hit = true; } return hit; };
};

/* ---------------- what everybody sees of it ---------------- */
const SAY = { hit: ['Hop!', 'Aaa!', 'Oha!', 'Yavaş!', 'Pes!'], up: ['Bir özür?', 'Nüfusum…', 'Gördünüz mü?!', 'Şikâyetçiyim!', 'Dizim!'], jack: ['Arabam!', 'Dur yahu!', 'Taksitleri bitmedi!'] };
export class FolkView {
  constructor(w, gfx) { this.w = w; this.gfx = gfx; this.V = []; this.fly = new Map(); this.q = []; this.on = []; const was = detail(gfx.quality === 'low' ? 0.28 : 0.36); looks().forEach((l, i) => { const v = new CharacterView(gfx.scene, l, null); v.root.visible = false; this.V.push({ v, k: i, f: null }); }); this.drv = new Map(); detail(was); }
  // the ones behind the steering wheels sit still
  seat(car) { if (this.drv.has(car) || !car.ai && !car.manned) return; const was = detail(0.28), m = car.spec, v = new CharacterView(this.gfx.scene, looks()[(car.idx * 5 + 3) % WALK], null); detail(was); const [x, z] = m.seats[0], y = m.hip + ROAD + 0.62 - Math.max(0, car.room && v.person ? v.person.top - car.room : 0); v.yaw = 0; if (v.person) v.person.fresh = true; const h = [1, -1].map(s => new V3(x + s * 0.165, car.mesh.userData.sw.position.y + ROAD + 0.045, car.mesh.userData.sw.position.z - 0.04)); for (let i = 0; i < 30; i++) v.update({ pos: new V3(x, y, z), yaw: 0, vel: new V3(), gvel: null, ground: true, hands: h, grab: [true, true], look: 0, lookYaw: 0, sit: true, sz: 1, fx: 0, emote: 0 }, 1 / 60); car.mesh.userData.fine.add(v.root); v.root.position.y -= ROAD; this.drv.set(car, v); }
  event(e, c) {
    if (e.type === 'folk') { const [i, vx, vy, vz, how] = e.k; this.fly.set(i, { x: e.x, y: e.y, z: e.z, vx, vy, vz, t: 0, yaw: folkAt(this.w.folkL[i], this.w.time)[2], g: e.y, how, spin: 4 + Math.abs(vx + vz) * 0.4 }); c.sfx(how ? 'smack' : 'smack', e, e.s, 2); return true; }
    if (e.type === 'jack') { const car = this.w.vehicles[e.k[0]], v = this.drv.get(car); if (v) v.root.visible = false; if (car) car.manned = false; const a = e.k[1]; this.out = { x: e.x, y: e.y + 0.4, z: e.z, vx: C(a) * 5, vy: 4, vz: -S(a) * 5, t: 0, g: e.y + 0.28, yaw: a, look: v ? (car.idx * 5 + 3) % WALK : 0, spin: 5 }; c.sfx('smack', e, e.s, 1); return true; }
    if (e.type === 'driver') { const v = this.drv.get(this.w.vehicles[e.k]); if (v) v.root.visible = true; return true; } return false;
  }
  update(dt, cams, say) {
    const w = this.w, t = w.rtime ?? w.time, q = this.q; for (const v of w.vehicles) if (v.spec && (v.ai || v.manned)) this.seat(v); const R0 = this.gfx.quality === 'low' ? 48 : 72, near = []; let cam = cams[0]; if (!cam) return; cam = cam.position;
    for (const f of w.folkL || []) { folkAt(f, t, q); const F = this.fly.get(f.i), d = F ? Math.hypot(F.x - cam.x, F.z - cam.z) : Math.hypot(q[0] - cam.x, q[1] - cam.z); if (d < R0) near.push([d, f]); } near.sort((a, b) => a[0] - b[0]);
    // the nearest one with a face gets the body that goes with it
    const used = new Set(), want = new Map(); if (this.out) want.set(this.out.look, null); for (const [, f] of near) if (!want.has(f.look)) want.set(f.look, f);
    for (const e of this.V) { let f = want.get(e.k), o = e.k === (this.out && this.out.look) ? this.out : null; if (!f && !o) { if (e.v.root.visible) e.v.root.visible = false; e.f = null; continue; } used.add(e); const v = e.v, fresh = e.f !== (f || o); e.f = f || o; v.root.visible = true; const F = o || this.fly.get(f.i), st = { gvel: null, dizzy: false, cheer: false, look: 0, flop: false, rot: null, emote: 0, launched: false, sit: false, swim: false, sz: 1, fx: 0, grab: [false, false] };
      if (F) { F.t += dt; const p = e.p || (e.p = new V3()), gone = F.how > 2, up = !gone && F.t > KO_T, air = flight(F, F.t, p); if (gone && F.t > 9) { if (!F.told) { F.told = 1; for (let i = 0; i < 12; i++) this.gfx.fx.emit({ p: p.clone().add(new V3((Math.random() - 0.5) * 0.9, 0.1, (Math.random() - 0.5) * 0.9)), v: new V3(0, 0.5 + Math.random(), 0), life: 0.9, size: 0.16, grow: 1.2, col: '#f4f2ee', drag: 2, k: 1, al: 0.5 }); } v.root.visible = false; if (F.t > 62) this.fly.delete(f.i); continue; } if (up) { const k = cl((F.t - KO_T) / 0.6); p.y = F.g; if (F.t > KO_T + 0.4 && !F.told) { F.told = 1; say(v, SAY[o ? 'jack' : 'up'][Math.floor(Math.random() * (o ? 3 : 5))]); } if (o ? F.t > 9 : k >= 1 && F.t > KO_T + 1.2) { if (o) this.out = null; else { this.fly.delete(f.i); } } } else if (!F.said) { F.said = 1; say(v, SAY.hit[Math.floor(Math.random() * 5)]); }
        const a = Math.min(H2, F.t * F.spin), dir = Math.atan2(F.vx, F.vz), Q = e.r || (e.r = new THREE.Quaternion()), ax = e.a || (e.a = new V3()); ax.set(C(dir), 0, -S(dir)); Q.setFromAxisAngle(ax, air ? F.t * F.spin * 1.4 : H2); st.pos = p; st.vel = new V3(air ? F.vx : 0, air ? 1 : 0, air ? F.vz : 0); st.yaw = F.yaw; st.lookYaw = F.yaw; st.ground = !air; st.flop = !up; st.rot = up ? null : [Q.x, Q.y, Q.z, Q.w]; void a; if (o && up) { st.vel.set(S(F.yaw) * 3.4, 0, C(F.yaw) * 3.4); F.x2 = (F.x2 ?? p.x) + st.vel.x * dt; F.z2 = (F.z2 ?? p.z) + st.vel.z * dt; p.x = F.x2; p.z = F.z2; }
      } else { folkAt(f, t, q); st.pos = (e.p || (e.p = new V3())).set(q[0], q[4], q[1]); st.yaw = q[2]; const sp = q[3]; st.vel = new V3(S(q[2]) * sp, 0, C(q[2]) * sp); const dx = cam.x - q[0], dz = cam.z - q[1], d2 = Math.hypot(dx, dz); st.lookYaw = d2 < 7 && sp === 0 ? Math.atan2(dx, dz) : q[2]; st.ground = true; st.emote = sp === 0 && (f.i % 4 === 1) ? 13 : 0; }
      const y = st.yaw, sx = C(y), sz = -S(y); st.hands = [1, -1].map(s => new V3(st.pos.x + sx * s * 0.42, st.pos.y - 0.22, st.pos.z + sz * s * 0.42)); if (fresh) { v.yaw = y; if (v.person) v.person.fresh = true; } v.update(st, dt); }
  }
  dispose() { for (const e of this.V) e.v.dispose(); for (const v of this.drv.values()) v.dispose(); this.V = []; this.drv.clear(); }
}
const H2 = PI / 2; void Vehicle; void R;
