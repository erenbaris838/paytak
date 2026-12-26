// The story of the island (13.0), missions three to five: a night at the harbour, a lighthouse that has to be held, a car that must not slow down.
import R from './vendor/rapier.mjs';
import { THREE, rbox } from './gfx.js';
import { Pilot } from './saga.js';
import { bake } from './cast.js';
import { eyes, G, cl, mix, ss, std, me, cam, still, stick, world, road, head, crewIn, hunter, ram, dense, here } from './sagakit.js';
const V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos;

/* ---------------- things only these need ---------------- */
export function setup2(K, M) {
  M.car('ded', 'classic', { color: '#c8242c', seat: '#efe4cf' });
  // a box of the archive: cardboard, a label, papers that do not fit in any more
  for (let i = 0; i < 3; i++) { const g = new THREE.Group(), cb = std('#c19a63', 0.9), pa = std('#f4efe2', 0.85), la = std('#5b2a86', 0.6); g.add(me(rbox(0.56, 0.36, 0.40, 0.012), cb, 0, 0.18, 0), me(rbox(0.60, 0.07, 0.44, 0.012), std('#a98350', 0.9), 0, 0.37, 0), me(new THREE.BoxGeometry(0.22, 0.12, 0.005), pa, 0, 0.20, 0.203), me(new THREE.BoxGeometry(0.16, 0.02, 0.006), la, 0, 0.22, 0.206)); for (let k = 0; k < 6; k++) g.add(me(new THREE.BoxGeometry(0.40, 0.17, 0.004), pa, (k - 2.5) * 0.012, 0.44 + (k % 3) * 0.012, -0.12 + k * 0.05, 0.08 * (k - 2), 0, 0.06 * ((k % 3) - 1))); bake(g); still(M, 'arc' + i, g); }
}
// everybody in one car at the first of some points, looking along the way
export const setOut = (M, name, L, o = {}) => { const N = road(M, ...L), v = M.cars[name]; M.put(v, N[0].x, N[0].z, head(N), { v: o.v || 0 }); crewIn(M, v); M.look(head(N)); return v; };
const allOut = M => { for (const p of M.crew) if (p.seat) M.w.leaveSeat(p); };
// a red keg that swims: whoever comes too close with a boat regrets it
const mine = (M, i, x, z) => { const q = M.things['keg' + i]; M.lay(q, x, 0.1, z); q.fuse = 0; q.rad = 5; q.dmg = 60; q.at = () => { const t = M.t; q.b.setTranslation({ x: x + S(t * 0.6 + i) * 0.3, y: 0.18 + S(t * 1.7 + i * 2) * 0.12, z: z + C(t * 0.5 + i) * 0.3 }, true); q.b.setLinvel({ x: 0, y: 0, z: 0 }, true); q.b.setAngvel({ x: 0, y: 0.4, z: 0 }, true); q.b.setRotation({ x: S(0.09), y: 0, z: S(t * 1.1 + i) * 0.08, w: 1 }, true); for (const v of M.carL) { if (v.parked || v.kind !== 'boat' || q.fuse) continue; const c = v.body.translation(); if (Math.hypot(c.x - x, c.z - z) < 2.7) { q.fuse = 0.02; M.hitCar(v, v.foes ? 240 : 0, null); } } }; return q; };

/* ================================================= 3: a night at the harbour ================================================= */
const ARC = [[-42.0, 124.8, 2.66], [17.0, 126.4, 2.56], [-2.0, 163.2, 1.82]], GATES = [[6, 205], [46, 238], [98, 236], [150, 230], [204, 252], [244, 222], [214, 192]], BEACH = [206, 172];
export const M3 = {
  after: 4, phases: [
    function* (M) {
      M.gentle = true; yield* M.dip(() => { M.day(0.69); setOut(M, 'cab', [[118, 62], [40, 58], [-20, 70], [-14, 118]]); }); M.music(8); M.obj('sg3a'); M.line('zey', 'sg3z1'); M.line('zey', 'sg3z2'); yield* M.go(-4, 119.5, 10);
    },
    // past the lanterns
    function* (M, w) {
      M.gentle = false; M.day(0.72); M.music(8); M.safeAt(1, 111.5, 0); if (M.retry) { M.put(M.cars.cab, 9, 115.6, -H); M.place(-1, 111.5, 0); }
      const post = [[4, -37, 132.4, [[-36.5, 132.4, 1.2], [-43.6, 132.4, 2.4]]], [1, -20, 131.2, [[-29, 131.2, 1.2], [-15.4, 131.2, 1.8]]], [0, 0, 127, [[-8.4, 127, 1.4], [3, 127, 1.4]]], [2, 12, 127, [[13.2, 127.4, 2.6], [7.2, 128.8, 1.6]]], [3, -2, 150, [[-2, 140, 1.4], [-2, 160, 2.6]], 1.82]]; for (const [k, x, z, path, y] of post) M.foe(k, x, z, 0, { y, range: 26, B: { torch: true, path } });
      const box = ARC.map(([x, z, y], i) => M.lay(M.things['arc' + i], x, y, z, { yaw: i * 0.7 })); if (!M.retry) { yield* M.cut('harbour'); yield* M.cutEnd(); } allOut(M); M.obj('sg3b', 0); M.line('zey', 'sg3z3'); let got = 0, loud = false;
      const alarm = () => { if (loud) return; loud = true; M.hush(); M.music(5); M.line('zey', 'sg3z4'); if (got < 3) M.obj('sg3c', got); for (const f of M.foes) { f.B.alert = true; f.B.torch = false; } M.arm(13, 28); for (let i = 0; i < 1 + M.crew.length; i++) M.foe(i % 6, -17 + i * 1.7, 113.5, 0, { gun: i % 2 ? 14 : 13, alert: true, range: 60 }); };
      M.onSeen = alarm; M.tick = () => { let b = null, bd = 1e9; for (const q of box) { if (!q.on) continue; const t = q.b.translation(); for (const p of M.live) { const c = p.cur.p; if (p.seat || p.flop > 0 || Math.hypot(c.x - t.x, c.z - t.z) > 1.3 || Math.abs(c.y - t.y) > 1.6) continue; M.ev('sgfx', { x: t.x, y: t.y + 0.4, z: t.z }, ['got']); M.away(q); got++; M.line('zey', ['sg3z5', 'sg3z6', 'sg3z7'][got - 1]); M.obj(loud ? 'sg3c' : 'sg3b', got); break; } if (!q.on) continue; const [, d] = M.near(t.x, t.z); if (d < bd) { bd = d; b = t; } } if (b) M.mark(b.x, b.z, 0, { t: 'box', y: b.y + 0.9 }); };
      yield* M.until(() => got >= 3); M.tick = null; if (!loud) { M.line('fot', 'sg3f1'); alarm(); } const bo = M.put(M.cars.boat, 1.9, 166.5, 0.1); M.obj('sg3d'); M.follow('car', bo.idx); const afloat = p => p.seat && p.seat.v.kind === 'boat'; yield* M.until(() => M.live.some(p => afloat(p) && !p.seat.i) && M.live.every(afloat)); M.mark(null);
    },
    // across the bay, round the little islands
    function* (M) {
      M.gentle = false; M.H = 0.62; M.day(0.79); M.music(5); M.onSeen = null; M.clearFoes(); let bo = M.lead.seat && M.lead.seat.v.kind === 'boat' ? M.lead.seat.v : null; if (!bo) { bo = M.put(M.cars.boat, 4, 178, 0.1, { v: 7 }); crewIn(M, bo); } M.arm(14, 160); [[28, 222], [74, 244], [118, 240], [131, 226], [178, 246], [224, 244], [234, 206], [20, 196]].forEach(([x, z], i) => mine(M, i, x, z)); M.obj('sg3g'); M.line('kra', 'sg3k1'); M.line('zey', 'sg3z8');
      const chase = (n, kinds, x, z, yaw) => { const v = hunter(M, n, kinds, x, z, yaw, { hp: 230, v: 9, max: 19, gun: 14 }); v.boomAt = 0.5; return v; }; let a = 0, b = 0, k = 0, wet = 0; chase('kb1', [0, 2], -26, 190, 0.6);
      M.tick = dt => { const p = M.lead, c = p.cur.p, g = GATES[k]; if (g && Math.hypot(g[0] - c.x, g[1] - c.z) < 15) { k++; M.ev('sgfx', null, ['gate']); if (k === 2) M.line('fot', 'sg3f2'); if (k === 3 && !a++) { chase('kb2', [5, 1], 196, 268, -2.0); M.line('zey', 'sg3z9'); } if (k === 5) M.line('kra', 'sg3k2'); if (k === 6 && !b++) M.line('zey', 'sg3z10'); } const n = GATES[k]; if (n) M.mark(n[0], n[1], 13, { t: 'boat', y: 0.15 }); for (const q of ['kb1', 'kb2']) ram(M, M.cars[q], 26, dt); wet = M.live.every(q => !q.seat) ? wet + dt : 0; if (wet > 6) { wet = 0; const v = M.cars.boat; M.put(v, c.x + 3, c.z, 0.5); } };
      yield* M.until(() => k >= GATES.length); M.tick = null; yield* M.go(BEACH[0], BEACH[1], 13, { t: 'home', y: 0.1, h: 6 });
    },
    // the sun comes up, and somebody is at home
    function* (M) {
      M.clearFoes(); M.gentle = true; M.day(0.965); M.music(6); for (const n of ['kb1', 'kb2']) if (!M.cars[n].parked) M.park(M.cars[n]); for (const p of M.crew) { p.item = 0; p.itemN = 0; } if (!here(M, 230, 165)) M.place(210, 158, 1.2); M.man('dede', 253.2, 150.4, -1.9, {}); M.obj('sg3e'); M.line('zey', 'sg3z11'); yield* M.go(250.4, 148.4, 4.6, { t: 'home', foot: true, one: true });
      yield* M.cut('dede'); yield* M.shot(2); M.men.get('dede').act = 'hips'; yield* M.shot(4); M.men.get('dede').act = 'point'; yield* M.cutEnd(); M.men.get('dede').act = '';
    }
  ]
};

/* ================================================= 4: hold the lighthouse ================================================= */
const LX = 258, LZ = 152, topOf = w => w.T.at(LX, LZ) + 0.05 + 0.2 + 17.5, DOOR = [253.2, 152, 255.4, 152], ALONG = [[160, 114], [208, 88], [230, 110], [246, 132], [250, 140]];
// a boat or a car brings some; they get out and run to the door
const bring = (M, name, kinds, path, o = {}) => {
  const a = path[0], b = path[1], v = M.put(M.cars[name], a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z), { hp: o.hp || 240, v: 9 }); v.boomAt = 0.5; const L = kinds.map((k, i) => { const p = M.foe(k, a.x, a.z, 0, { alert: true, gun: i ? 14 : 0, range: 70, B: { gunner: i > 0, rest: 1.6, aim: 0.05 } }); M.sit(p, v, i); return p; }), P = new Pilot(M, v, { path, v: o.v || 13, grip: 6 }); L[0].B.pilot = P; let slow = 0;
  return dt => { slow = Math.abs(v.speed()) < 1.4 ? slow + dt : 0; if (v.wreck || P.done && Math.abs(v.speed()) < 5 || slow > 1.6) for (const p of L) if (p.seat && !p.dead) { M.w.leaveSeat(p); p.item = p.kind % 2 ? 14 : 13; p.itemN = 999; Object.assign(p.B, { gunner: false, pilot: null, alert: true, goal: DOOR, close: 9 }); } };
};
export const M4 = {
  after: 4, phases: [
    function* (M, w) {
      M.gentle = true; M.day(0.015); M.music(5); const top = topOf(w); if (!here(M, 250, 148)) M.place(249, 147, 1.2); M.man('dede', 253.4, 150.2, -1.9, {}); M.line('dede', 'sg4d1'); M.line('dede', 'sg4d2'); M.obj('sg4a'); yield* M.go(LX, LZ, 4.3, { y: top, h: 2.6, one: true, t: 'gun' });
    },
    function* (M, w) {
      M.gentle = false; M.H = 0.26; M.day(0.03); M.music(5); const top = topOf(w), n = M.crew.length, more = Math.min(2, n - 1); M.safeAt(LX + 1.4, LZ, -H, top + 0.12); if (M.retry) M.place(LX - 2.6, LZ, -H, { y: top + 0.12 }); for (const p of M.crew) { p.item = p.cur.p.y > top - 2.5 ? 16 : 14; p.itemN = p.item === 16 ? 90 : 240; } M.man('dede', LX + 2.7, LZ - 1.2, -H, { y: top + 0.12 });
      let door = 1, runs = [], warn = 0; const V = (...L) => dense(L.map(([x, z]) => ({ x, y: 0, z }))), upTo = V([150, 262], [180, 226], [204, 190], [206, 176]), up2 = V([196, 280], [206, 240], [214, 200], [213, 174]);
      M.tick = dt => { for (const f of runs) f(dt); const b = M.alive.filter(p => p.B.bang).length; if (b) { door = Math.max(0, door - b * dt * 0.020); if (!warn) { warn = 1; M.line('dede', 'sg4d6'); } } M.bar('sg4bar', door); if (door <= 0) M.fail('sg4f'); for (const p of M.crew) if (p.item === 16 && p.itemN < 12) p.itemN = 60; };
      M.obj('sg4b'); M.line('dede', 'sg4d3'); runs = [bring(M, 'kb1', [0, 2, 3].slice(0, 2 + more), upTo, { v: 12 })]; yield* M.wait(6); runs.push(bring(M, 'kb2', [1, 4, 5].slice(0, 2 + more), up2, { v: 11 })); M.follow('all', 0); yield* M.until(() => !M.alive.length); M.line('dede', 'sg4d4');
      // by road, past something red
      yield* M.wait(2.5); M.obj('sg4c'); M.line('kra', 'sg4k1'); [[233.6, 110], [241.6, 122.5], [250.6, 131]].forEach(([x, z], i) => { const q = M.lay(M.things['keg' + i], x, M.floor(x, z) + 0.46, z); q.rad = 7; q.dmg = 260; q.at = null; }); M.line('dede', 'sg4d5'); const R1 = road(M, ...ALONG); runs = [bring(M, 'k1', [2, 0, 3].slice(0, 2 + more), R1, { hp: 420, v: 13 })]; yield* M.wait(5.5); runs.push(bring(M, 'k2', [5, 4, 1].slice(0, 2 + more), R1, { hp: 360, v: 14 })); yield* M.until(() => !M.alive.length); yield* M.wait(1.5);
      // from above
      M.obj('sg4e'); M.line('fot', 'sg4f1'); const he = M.cars.heli; he.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true); M.put(he, LX, LZ + 120, PI, { y: top + 12, v: 1, hp: 420 + 160 * more }); he.puppet = true; he.foes = true; const kr = M.foe(7, LX, LZ + 120, 0, { alert: true, gun: 14, range: 90, hp: 9999, B: { gunner: true, rest: 1.4, aim: 0.06 } }); M.sit(kr, he, 1); let u = 0, dr = 5, k = 3, fall = 0; const at = new V3(LX, top + 12, LZ + 120), to = new V3(), was = M.tick; M.follow('car', he.idx);
      M.tick = dt => { was(dt); u += dt; if (he.wreck) { fall += dt; to.set(LX - 60 - fall * 22, Math.max(-6, top + 10 - fall * fall * 2.6), LZ + 60 + fall * 14); if (Math.random() < dt * 30) M.ev('sgfx', at, ['smoke']); } else { const a = u * 0.42; to.set(LX + S(a) * 30, top + 6.5 + S(u * 0.8) * 2.2, LZ + C(a) * 30); } at.lerp(to, Math.min(1, dt * (he.wreck ? 3 : 1.1))); const dx = to.x - at.x, dz = to.z - at.z, face = he.wreck ? he.hyaw + 3 : Math.atan2(dx, dz); he.hyaw += Math.atan2(S(face - he.hyaw), C(face - he.hyaw)) * Math.min(1, dt * 2); he.rotor = 1; he.steer = 1; he.spin += dt * 55; he.tp = 0.14; he.body.setNextKinematicTranslation({ x: at.x, y: at.y, z: at.z }); he.body.setNextKinematicRotation({ x: 0, y: S(he.hyaw / 2), z: 0, w: C(he.hyaw / 2) });
        if (!he.wreck && (dr -= dt) <= 0) { dr = 4.2 - Math.min(1.4, more * 0.6) + w.rng() * 2; const q = M.things['keg' + (k = 3 + (k - 2) % 5)], T = 1.25, g = 18, tx = LX + (w.rng() - 0.5) * 4, tz = LZ + (w.rng() - 0.5) * 4; q.rad = 3.6; q.dmg = 34; q.at = null; M.lay(q, at.x, at.y - 1.6, at.z, { v: { x: (tx - at.x) / T, y: (top + 0.5 - at.y + 1.6) / T + g * T / 2, z: (tz - at.z) / T }, w: { x: 4, y: 1, z: 2 } }); q.fuse = T + 0.5; } };
      yield* M.until(() => he.wreck); M.mark(null); M.line('kra', 'sg4k2'); yield* M.until(() => fall > 4.4); const e = he.body.translation(); M.ev('sgx', { x: e.x, y: Math.max(0.5, e.y), z: e.z }, 7); M.tick = null; M.bar(null); M.clearFoes(); he.puppet = false; he.foes = false; he.body.setBodyType(R.RigidBodyType.Dynamic, true); M.park(he); yield* M.wait(1.2);
    },
    function* (M, w) {
      M.gentle = true; M.music(6); M.day(0.05); const top = topOf(w); if (M.retry) M.place(LX - 2.6, LZ, -H, { y: top + 0.12 }); M.man('dede', LX + 2.7, LZ - 0.6, -H, { y: top + 0.12 }); for (const p of M.crew) { p.item = 0; p.itemN = 0; } yield* M.cut('eye'); yield* M.cutEnd();
    }
  ]
};

/* ================================================= 5: a car that must not slow down ================================================= */
const LIM = 11, ROUND = [[236, 36], [250, -28], [222, -152], [122, -210], [18, -170], [-80, -122], [-162, -92], [-216, -14], [-172, 84], [-120, 112], [-52, 66]];
// the needle that must not fall; gives a function for every step. S5: { fuse }
const bomb = (M, v, s) => dt => { const slow = v.speed() < LIM; s.fuse = cl(s.fuse + (slow ? -dt / 3.6 : dt / 7)); M.bar('sg5bar', s.fuse); if (slow && (s.b = (s.b || 0) - dt) <= 0) { s.b = 0.12 + s.fuse * 0.4; M.ev('sgfx', null, ['beep']); } if (s.fuse <= 0 && !M.bad) { const t = v.body.translation(); M.boom(t.x, t.y, t.z, 6, 300); v.body.applyImpulse({ x: 0, y: v.body.mass() * 9, z: 0 }, true); M.fail('sg5f'); } };
// once round the island, in two halves
const round = (k0, k1, from) => function* (M, w) {
  M.gentle = true; M.day(k0 ? 0.56 : 0.53); M.music(5); let v = M.lead.seat ? M.lead.seat.v : null; if (M.retry || !v || v.kind !== 'car') v = setOut(M, 'ded', from, { v: 15 }); v.cap = 9; const s = { fuse: 1 }, b = bomb(M, v, s); let k = k0, k3 = 0; if (!k0) M.line('zey', 'sg5z1'); M.obj('sg5c', Math.round(LIM * 3.6));
  // somebody has left his boxes on the road
  const wall = (x, z, n0) => { const N = M.route([x, z], [x + 1, z])[0] || { x, z }, r = w.T.road(N.x, N.z).p, a = Math.atan2(r[2], r[3]); for (let i = 0; i < 3; i++) { const q = M.things['box' + (n0 + i)], u = (i - 1) * 0.86 + 1.4; if (!q) continue; const X = N.x + C(a) * (i < 2 ? u : 0.97), Z = N.z - S(a) * (i < 2 ? u : 0.97); M.lay(q, X, M.floor(X, Z) + (i < 2 ? 0.38 : 1.14), Z, { yaw: a }); } }; if (!k0) { wall(232, -128, 0); for (const [i, x, z] of [[0, 118, -209], [1, 121, -207]]) M.lay(M.things['mel' + i], x, M.floor(x, z) + 0.5, z); } else { wall(-60, -136, 3); M.lay(M.things.mel2, -160, M.floor(-160, -93) + 0.5, -93); }
  M.tick = dt => { b(dt); const c = v.body.translation(), g = ROUND[k]; if (g && k < k1 && Math.hypot(g[0] - c.x, g[1] - c.z) < 27) { k++; if (k === 1) M.line('zey', 'sg5z2'); if (k === 2) M.line('zey', 'sg5z3'); if (k === 4) M.line('cev', 'sg5c1'); if (k === 5) M.line('zey', 'sg5z4'); if (k === 6 && !k3++) { const N = road(M, [-174, -86], [-202, -62], [-216, -14], [-172, 84]), e = M.put(M.cars.k3, N[0].x, N[0].z, head(N), { hp: 260, v: 12 }), d = M.foe(7, N[0].x, N[0].z, 0, { alert: true, gun: 0 }); e.boomAt = 0.6; M.sit(d, e, 0); d.B.pilot = new Pilot(M, e, { path: N, v: q => { const o = e.body.translation(), l = Math.hypot(o.x - c.x, o.z - c.z); q.lane = S(M.t * 1.1) * 2.0; return l > 40 ? 9 : 13.4; }, grip: 8, stop: false }); M.line('kra', 'sg5k3'); } if (k === 9) M.line('cev', 'sg5c2'); } const n = ROUND[k]; if (n) M.mark(n[0], n[1], 7, { t: 'go' }); ram(M, M.cars.k3, 30, dt); };
  yield* M.until(() => k >= k1);
};
export const M5 = {
  after: 1, phases: [
    function* (M) {
      M.gentle = true; yield* M.dip(() => { M.day(0.50); M.place(251, 143, 2.6); M.put(M.cars.ded, 248.6, 137.4, Math.atan2(-8, -14)); M.man('dede', 252.6, 139.6, -1.6, { face: 1 }); }); M.music(7); const v = M.cars.ded; M.line('dede', 'sg5d1'); M.line('dede', 'sg5d2'); M.obj('sg5a'); yield* M.board(v); M.obj('sg5b'); M.mark(208, 90, 8); yield* M.until(() => v.speed() > 10); yield* M.wait(2.4); M.line('kra', 'sg5k1'); M.line('fot', 'sg5f1'); M.line('kra', 'sg5k2'); M.line('fot', 'sg5f2'); yield* M.until(() => !M.talking); M.mark(null);
    },
    round(0, 5, [[212, 92], [208, 88], [236, 36]]), round(5, ROUND.length, [[40, -178], [18, -170], [-38, -150]]),
    // down the street and off the end of the world
    function* (M) {
      M.gentle = true; M.day(0.585); M.music(5); let v = M.lead.seat ? M.lead.seat.v : null; if (M.retry || !v || v.kind !== 'car') v = setOut(M, 'ded', [[-62, 68], [-52, 66], [-20, 70]], { v: 14 }); M.clearFoes(); if (!M.cars.k3.parked) M.park(M.cars.k3); const s = { fuse: 1 }, b = bomb(M, v, s); M.obj('sg5e', Math.round(LIM * 3.6)); M.line('cev', 'sg5c3'); let st = 0, up = false, out = 0; const W1 = [[-20.4, 70, 6], [-17.6, 98, 5], [-12.7, 126.4, 3.4]];
      M.tick = dt => { const c = v.body.translation(); if (!up) b(dt); const g = W1[st]; if (g) { M.mark(g[0], g[1], g[2], { t: st === 2 ? 'flag' : 'go' }); if (Math.hypot(g[0] - c.x, g[1] - c.z) < g[2] + 5) st++; } if (c.z > 133.4 && c.y > 4.1 && Math.abs(c.x + 11.3) < 5) up = true; else if (c.z > 137 && !up && (out += dt) > 0.5) M.fail('sg5m'); };
      yield* M.until(() => up); M.tick = null; M.bar(null); M.mark(null); M.obj(null); M.music(0); yield* M.cut('jump'); yield* M.wait(0.42); const l = v.body.linvel(); for (const p of M.crew) if (p.seat && p.seat.v === v) { M.w.leaveSeat(p); const q = M.crew.indexOf(p); p.body.setLinvel({ x: l.x * 0.5 + (q % 2 ? 2 : -2.4), y: 8.2, z: l.z * 0.55 }, true); if (p.startFlop) p.startFlop(1.6); } yield* M.wait(0.62); const t = v.body.translation(); M.ev('sgx', { x: t.x, y: t.y, z: t.z }, 6); M.ev('sgfx', { x: t.x, y: t.y + 6, z: t.z + 6 }, ['works', 12]); M.park(v); yield* M.cutEnd(); yield* M.say(['zey', 'sg5z5'], ['fot', 'sg5f3'], ['kra', 'sg5k4']);
    }
  ]
};

/* ================================================= the cut scenes ================================================= */
export const CUTS2 = {
  harbour: () => [
    { dur: 3.4, line: 'sg3k3', who: 'kra', cam: k => cam(new V3(mix(30, 20, ss(k)), mix(11, 7.5, ss(k)), mix(150, 143, ss(k))), new V3(-8, 2.6, 129), 44, 50) },
    { dur: 2.4, line: 'sg3f3', who: 'fot', cam: k => cam(new V3(mix(-22, -17, k), 4.2, 121.5), new V3(-12, 3.0, 130.5), 42, 30) },
    { dur: 2.2, line: 'sg3k4', who: 'kra', cam: k => cam(new V3(2.4, mix(3.2, 2.7, k), 166.2), new V3(-2.0, 2.1, 162.6), 34, 14) }
  ],
  dede: V => { const m = V.man('dede'), f = new V3(S(m.yaw), 0, C(m.yaw)), r = new V3(-f.z, 0, f.x), at = (a, y, b) => m.pos.clone().addScaledVector(r, a).addScaledVector(f, b).add(new V3(0, y, 0)); return [
    { dur: 3.2, line: 'sg3z12', who: 'zey', cam: k => { const e = ss(k), c = cam(new V3(mix(232, 238, e), mix(20, 15, e), mix(170, 163, e)), new V3(257, mix(22, 17, e), 152), 46, 60); c.free = true; return c; } },
    { dur: 2, line: 'sg3d1', who: 'dede', cam: k => cam(at(mix(-0.8, -0.5, k), 0.5, 2.5), at(0, 0.30, 0), 34, 14) },
    { dur: 2, line: 'sg3z13', who: 'zey', cam: k => cam(at(mix(2.2, 1.8, k), 0.7, 3.4), at(-0.2, 0.25, 0), 40, 16) },
    { dur: 2, line: 'sg3d2', who: 'dede', cam: () => cam(at(0.5, 0.5, 1.7), at(0, eyes(m) - 0.05, 0), 30, 10) },
    { dur: 2, line: 'sg3d3', who: 'dede', cam: k => cam(at(mix(-1.4, -1.1, k), 0.6, 2.0), at(0, 0.36, 0), 34, 12) },
    { dur: 2, line: 'sg3d4', who: 'dede', cam: () => cam(at(0.3, eyes(m) + 0.04, 1.5), at(0, eyes(m) - 0.05, 0), 30, 10) }
  ]; },
  eye: V => { const m = V.man('dede'), f = new V3(S(m.yaw), 0, C(m.yaw)), r = new V3(-f.z, 0, f.x), at = (a, y, b) => m.pos.clone().addScaledVector(r, a).addScaledVector(f, b).add(new V3(0, y, 0)); return [
    { dur: 3.0, line: 'sg4d7', who: 'dede', cam: k => { const c = cam(new V3(mix(284, 278, ss(k)), 33.5, mix(174, 169, ss(k))), new V3(LX, 30, LZ), 40, 40); c.free = true; return c; } },
    { dur: 2, line: 'sg4d8', who: 'dede', cam: () => cam(at(0.35, eyes(m) + 0.05, 1.5), at(0, eyes(m) - 0.05, 0), 30, 10) },
    { dur: 2, line: 'sg4d9', who: 'dede', cam: k => cam(at(mix(-1.3, -0.9, k), 0.55, 1.6), at(0, eyes(m) - 0.08, 0), 32, 10) },
    { dur: 2, line: 'sg4d10', who: 'dede', cam: () => cam(at(0.1, eyes(m) + 0.02, 1.35), at(0, eyes(m) - 0.03, 0), 30, 10) },
    { dur: 2, line: 'sg4d11', who: 'dede', cam: k => cam(at(mix(0.9, 1.2, k), eyes(m) + 0.08, 1.9), at(0, eyes(m) - 0.1, 0), 36, 12) }
  ]; },
  jump: V => { const c = V.w.vehicles.find(o => o.kind === 'car' && !o.parked && o.mesh.position.z > 128 && o.mesh.position.z < 170 && Math.abs(o.mesh.position.x + 11) < 9), P = c ? c.mesh.position : new V3(-11, 6, 140), h = P.clone(); return [
    { dur: 1.25, line: null, cam: () => { if (P.y > 0) h.copy(P); const q = cam(new V3(-1.2, 4.6, 146.5), h, 52, 30); q.free = true; return q; } },
    { dur: 4.2, line: 'sg5z6', who: 'zey', cam: k => { const q = cam(new V3(mix(-23, -21, k), 5.0, mix(133, 131.6, k)), new V3(-8, mix(8, 13, ss(k)), 156), 62, 60); q.free = true; return q; } }
  ]; }
};
export const FX2 = {
  beep: ui => ui.c.sfx('beep', null, 0, 0), gate: ui => ui.c.sfx('racegate', null, 0, 0),
  got: (ui, p, fx) => { ui.c.sfx('coin', p, 0, 2); fx.sparkle(p, 22, '#ffd84a'); },
  smoke: (ui, p, fx) => { fx.emit({ p: p.clone(), v: new V3((Math.random() - 0.5) * 2, 1.4, (Math.random() - 0.5) * 2), life: 2, size: 0.8, grow: 2, col: '#3a3a3e', to: '#8a8a8e', k: 1, al: 0.75, drag: 0.6 }); fx.flame(p, 1, 0.8, 0.4); },
  works: (ui, p, fx, n) => { const C0 = ['#ffd84a', '#ff5f8a', '#6fd0ff', '#8dff9a', '#c88aff', '#ffb04a']; for (let i = 0; i < n; i++) setTimeout(() => { if (!ui.w) return; const q = p.clone().add(new V3((Math.random() - 0.5) * 26, 5 + Math.random() * 12, (Math.random() - 0.5) * 22)); fx.firework(q, C0[i % 6], 6 + Math.random() * 4); ui.c.sfx('sgpop', q, 0, i % 3); }, 160 + i * 330 + Math.random() * 160); }
};
void G; void stick; void world;
