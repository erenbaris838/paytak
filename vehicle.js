// Things you can ride: open-top buggies (Rapier ray-cast vehicle), speedboats (buoyancy) and the island ferry (kinematic ship you walk onto).
import R from './vendor/rapier.mjs';
import { THREE, ferryMesh, waveAt, mergeStatic } from './gfx.js';
import { buildCar, CARS, ROAD } from './cars.js';
import { speedboat, chopper } from './crafts.js';
const V3 = THREE.Vector3, Q = THREE.Quaternion;
const grp = (m, f) => ((m & 0xffff) << 16) | (f & 0xffff);
const G_WORLD = grp(0x4000, 0xffff), G_NONE = grp(0, 0), G_WHEEL = grp(0xffff, 0xdfff); // broken bits (0x2000) lie under the wheels without jamming them
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const qYaw = a => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
const _q = new Q(), _v = new V3(), _w = new V3();
const toWorld = (b, lx, ly, lz, out = new V3()) => { const t = b.translation(), q = b.rotation(); _q.set(q.x, q.y, q.z, q.w); return out.set(lx, ly, lz).applyQuaternion(_q).add(_w.set(t.x, t.y, t.z)); };
// seat = where the bean's centre sits (vehicle-local); hands = resting spots
const SEATS = {
  boat: [[0, 1.02, -0.65], [-0.45, 1.02, -1.72], [0.45, 1.02, -1.72], [0, 1.0, 1.25]],
  heli: [[-0.38, 0.22, 0.6], [0.38, 0.22, 0.6], [-0.38, 0.24, -0.6], [0.38, 0.24, -0.6]]
};
// a car's own places: seats, wheels and how high the springs are fixed
const SIT = 0.62, REST = 0.17;
const HULL = [[-0.85, -0.38, 2.1], [0.85, -0.38, 2.1], [-0.9, -0.38, 0], [0.9, -0.38, 0], [-0.85, -0.38, -2.3], [0.85, -0.38, -2.3]];
export const VKIND = { car: 0, boat: 1, heli: 2 };

export class Vehicle {
  constructor(w, kind, x, y, z, yaw, o = {}) {
    this.w = w; this.kind = kind; this.idx = w.vehicles.length; this.spec = kind === 'car' ? CARS[o.model] || CARS.sedan : null; this.S = this.spec ? this.spec.seats.map(([a, b]) => [a, ROAD + this.spec.hip + SIT, b]) : SEATS[kind]; this.seats = this.S.map(() => null);
    this.room = this.spec && !this.spec.open ? 0.88 + this.spec.hi - 1.47 - (this.spec.hip - 0.40) : 0;   // who is taller than this ducks
    this.steer = 0; this.spin = 0; this.thr = 0; this.home = { x, y, z, yaw }; this.idle = 0; this.flipT = 0; this.wetT = 0; this.color = o.color || '#ff5f57';
    const car = kind === 'car';
    const b = this.body = w.pw.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(qYaw(yaw)).setCcdEnabled(true).setLinearDamping(car ? 0.04 : 0.1).setAngularDamping(car ? 0.5 : 1.4));
    if (car) {
      const m = this.spec, W = m.widF(0) - 0.09, lo = m.lowF(0) + 0.10, hi = m.belF(0) - 0.02, hh = (hi - lo) / 2 - 0.08, hl = (m.L[1] - m.L[0]) / 2 - 0.12, mz = (m.L[0] + m.L[1]) / 2, vol = 8 * W * hh * hl;
      w.pw.createCollider(R.ColliderDesc.roundCuboid(W, hh, hl, 0.08).setTranslation(0, ROAD + (lo + hi) / 2, mz).setDensity(150 * (m.kg || 1) / vol).setFriction(0.6).setRestitution(0.1).setCollisionGroups(G_WORLD), b);
      // a roof to stand on, and to roll over on
      if (!m.open) { const [, z1, z2] = m.cab, a = m.hi - m.belF(0); w.pw.createCollider(R.ColliderDesc.roundCuboid(m.w1 - 0.06, a / 2 - 0.08, (z1 - z2) / 2 + 0.10, 0.08).setTranslation(0, ROAD + m.belF(0) + a / 2 - 0.02, (z1 + z2) / 2).setDensity(8).setFriction(0.8).setCollisionGroups(G_WORLD), b); }
      w.pw.createCollider(R.ColliderDesc.cuboid(0.5, 0.05, 1.2).setTranslation(0, -0.32, 0).setDensity(1500).setCollisionGroups(G_NONE), b); // ballast: low centre of mass
      const vc = this.vc = w.pw.createVehicleController(b); vc.setIndexForwardAxis = 2;
      this.hard = ROAD + m.r + REST; this.grip = m.grip; for (const [wx, wz] of [[-m.tr, m.ax[1]], [m.tr, m.ax[1]], [-m.tr, m.ax[0]], [m.tr, m.ax[0]]]) vc.addWheel({ x: wx, y: this.hard, z: wz }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.32, m.r);
      for (let k = 0; k < 4; k++) { vc.setWheelSuspensionStiffness(k, 30); vc.setWheelSuspensionCompression(k, 2.3); vc.setWheelSuspensionRelaxation(k, 3.0); vc.setWheelMaxSuspensionForce(k, 1e5); vc.setWheelFrictionSlip(k, m.grip); vc.setWheelMaxSuspensionTravel(k, 0.3); }
      this.mesh = buildCar(m.id, { color: this.color, deco: o.deco, two: o.two, seat: o.seat, roof: o.roof });
    } else if (kind === 'heli') {
      // only the yaw is free: the cabin leans in the mesh, never in the physics, so it can't tumble
      b.setEnabledRotations(false, false, false, true); b.setLinearDamping(0.15); b.enableCcd(false); // the heading is steered directly; CCD would snag on the riders inside the cabin
      w.pw.createCollider(R.ColliderDesc.roundCuboid(0.8, 0.5, 1.3, 0.12).setTranslation(0, 0.15, 0).setDensity(40).setFriction(0.7).setCollisionGroups(G_WORLD), b);
      w.pw.createCollider(R.ColliderDesc.cuboid(0.85, 0.06, 1.2).setTranslation(0, -0.94, 0.05).setDensity(40).setFriction(0.9).setCollisionGroups(G_WORLD), b);
      w.pw.createCollider(R.ColliderDesc.capsule(1.2, 0.18).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setTranslation(0, 0.4, -2.75).setDensity(4).setCollisionGroups(G_WORLD), b);
      this.mesh = chopper(this.color); this.rotor = 0; this.alt = 0; this.tp = 0; this.tr2 = 0; this.hyaw = yaw; this.yawV = 0;
    } else {
      w.pw.createCollider(R.ColliderDesc.roundCuboid(0.92, 0.32, 2.5, 0.08).setDensity(95).setFriction(0.5).setCollisionGroups(G_WORLD), b);
      this.mesh = speedboat(this.color);
    }
    { const u = this.mesh.userData; if (kind === 'car') { /* already melted */ } else if (kind === 'heli') { mergeStatic(u.tilt, [u.rotor, u.tail, u.disc, ...u.stick]); mergeStatic(u.rotor); } else mergeStatic(this.mesh, [u.prop, u.sw]); }
    this.tr = w.track(b, this.mesh, { respawn: false });
    this.wheelState = [0, 1, 2, 3].map(() => ({ y: this.spec ? ROAD + this.spec.r : -0.45, rot: 0 }));
  }
  get driver() { return this.seats[0]; }
  speed() { const v = this.body.linvel(), q = this.body.rotation(); _q.set(q.x, q.y, q.z, q.w); _v.set(0, 0, 1).applyQuaternion(_q); return v.x * _v.x + v.y * _v.y + v.z * _v.z; }
  yaw() { const q = this.body.rotation(); _q.set(q.x, q.y, q.z, q.w); _v.set(0, 0, 1).applyQuaternion(_q); return Math.atan2(_v.x, _v.z); }
  up() { const q = this.body.rotation(); _q.set(q.x, q.y, q.z, q.w); return _v.set(0, 1, 0).applyQuaternion(_q).y; }
  freeSeat() { return this.seats.findIndex((s, i) => !s && i < (this.cap || 9)); }
  preStep(dt) {
    if (this.parked) return; const drv = this.driver || (this.split ? this.seats[1] : null), inp = this.split ? this.split() : drv ? drv.input : this.ai ? this.ai.input : null, b = this.body;
    const off = this.wreck > 0, thr = inp && !off ? clamp(inp.dy || 0, -1, 1) : 0, st = inp && !off ? clamp(inp.dx || 0, -1, 1) : off ? 0.5 : 0, hand = !!(inp && inp.jump) || off;
    this.thr = thr; if (this.ai || this.seats.some(Boolean)) { this.idle = 0; if (b.isSleeping()) b.wakeUp(); } else this.idle += dt;
    if (inp && inp.shout && !this.hornHeld) this.w.ev('horn', b.translation(), drv ? drv.slot : -1, this.kind === 'boat' ? 1 : 0); this.hornHeld = !!(inp && inp.shout);
    if (this.kind === 'car') this.stepCar(dt, thr, st, hand); else if (this.kind === 'heli') this.stepHeli(dt, thr, st, hand, !!(inp && inp.flop)); else this.stepBoat(dt, thr, st);
    // flipped over: put it back on its wheels
    if (this.up() < 0.35 && Math.hypot(b.linvel().x, b.linvel().z) < 3) { this.flipT += dt; if (this.flipT > 1.6) this.upright(); } else this.flipT = 0;
    // abandoned far away, sunk or stuck: drive itself home (poof)
    const t = b.translation(), wet = this.kind !== 'boat' && this.w.water != null && t.y < this.w.water - 0.5;
    if (wet) { this.wetT += dt; if (this.wetT > 1.4) for (const p of this.seats) if (p) this.w.leaveSeat(p); } else this.wetT = 0;
    if (t.y < this.w.killY - 1 && this.seats.some(Boolean)) for (const p of this.seats.slice()) if (p) { this.w.leaveSeat(p); this.w.respawnPlayer(p); }
    if (!this.seats.some(Boolean) && ((wet && this.wetT > 6) || (!this.w.surv && this.idle > 150 && Math.hypot(t.x - this.home.x, t.z - this.home.z) > 40) || t.y < this.w.killY)) this.goHome();
  }
  stepCar(dt, thr, st, hand) {
    const vc = this.vc, sp = vc.currentVehicleSpeed(), drv = this.driver || this.ai;
    const maxSt = 0.62 / (1 + Math.abs(sp) * 0.075);
    this.steer += (-st * maxSt - this.steer) * Math.min(1, dt * 7);
    let eng = 0, brk = drv ? 0.6 : 14;
    if (thr > 0.05) { if (sp < -0.8) brk = 28 * thr; else eng = thr * this.spec.eng * Math.max(0, 1 - sp / this.spec.vmax); }
    else if (thr < -0.05) { if (sp > 0.8) brk = 28 * -thr; else eng = thr * 1100 * Math.max(0, 1 + sp / 9); }
    for (let k = 0; k < 4; k++) {
      if (k < 2) vc.setWheelSteering(k, this.steer);
      vc.setWheelEngineForce(k, k >= 2 ? eng : 0);
      vc.setWheelBrake(k, hand && k >= 2 ? 40 : brk);
      vc.setWheelFrictionSlip(k, hand && k >= 2 ? 1.1 : this.grip);
    }
    vc.updateVehicle(dt, R.QueryFilterFlags.EXCLUDE_SENSORS, G_WHEEL);
    this.spin += sp * dt / this.spec.r; this.brk = thr * sp < -0.3 || hand ? 1 : 0;
  }
  // helicopter: the rotor spools up when someone takes the controls. Jump climbs, flop sinks, nothing held keeps the height
  // (pushing forward near the ground lifts off by itself); the nose sets the way and sideways slip dies out
  stepHeli(dt, thr, st, up, down) {
    const b = this.body, m = b.mass(), lv = b.linvel(), t = b.translation(), on = !!this.driver;
    this.rotor += ((on ? 1 : 0) - this.rotor) * Math.min(1, dt * (on ? 0.9 : 0.25));
    const R0 = this.rotor, lift = R0 > 0.45 ? 1 : R0 / 0.45 * 0.8;
    const hit = this.w.pw.castRay(new R.Ray({ x: t.x, y: t.y - 1.05, z: t.z }, { x: 0, y: -1, z: 0 }), 80, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, b);
    let alt = hit ? hit.timeOfImpact : 80; if (this.w.water != null) alt = Math.min(alt, Math.max(0, t.y - 1.05 - this.w.water));
    this.alt = alt; this.steer = R0; this.spin += R0 * dt * 55;
    if (R0 < 0.04) return;
    let vyT;
    if (!on) vyT = alt > 0.4 ? -2.6 : -0.6;
    else if (up) vyT = 6.5; else if (down) vyT = alt < 1.6 ? -1.4 : -6.5;
    else vyT = alt < 2.6 && Math.abs(thr) > 0.1 ? 3 : 0;
    if (t.y > 175 && vyT > 0) vyT = 0;
    const G = -this.w.pw.gravity.y, ay = clamp((vyT - lv.y) * 3, -14, 12);
    let iy = m * (G + ay) * lift * dt; if (!on && alt < 0.25) iy = Math.min(iy, m * G * dt * 0.9);
    const yaw = this.hyaw, fx = Math.sin(yaw), fz = Math.cos(yaw), vf = lv.x * fx + lv.z * fz, vs = lv.x * fz - lv.z * fx;
    const air = alt > 0.4 ? 1 : 0.12, vfT = on ? (thr > 0 ? thr * 27 : thr * 9) : vf * 0.97;
    const af = clamp((vfT - vf) * 1.15, -15, 15) * lift * air, as = -vs * 2.4 * lift * air;
    b.applyImpulse({ x: m * (af * fx + as * fz) * dt, y: iy, z: m * (af * fz - as * fx) * dt }, true);
    const want = on && alt > 0.3 ? -st * 1.9 * lift : 0; this.yawV += (want - this.yawV) * Math.min(1, dt * 4); this.hyaw += this.yawV * dt;
    b.setRotation(qYaw(this.hyaw), true);
    if (b.isSleeping()) b.wakeUp();
    // the cabin leans: nose down when speeding up, into the turn when turning
    this.tp += (clamp(af * 0.022, -0.3, 0.3) + clamp(vf / 27, -0.4, 1) * 0.08 - this.tp) * Math.min(1, dt * 3);
    this.tr2 += (clamp(-st * 0.28 * air, -0.3, 0.3) - this.tr2) * Math.min(1, dt * 3);
  }
  stepBoat(dt, thr, st) {
    const b = this.body, W = this.w.water, m = b.mass(), tm = this.w.time;
    if (W == null) return;
    const q = b.rotation(); _q.set(q.x, q.y, q.z, q.w); const t = b.translation(), lv = b.linvel(), av = b.angvel();
    let sub = 0;
    for (const [lx, ly, lz] of HULL) {
      const p = _v.set(lx, ly, lz).applyQuaternion(_q).add(_w.set(t.x, t.y, t.z));
      const d = W + waveAt(p.x, p.z, tm) - p.y; if (d <= 0) continue; sub++;
      const rx = p.x - t.x, ry = p.y - t.y, rz = p.z - t.z, vy = lv.y + av.z * rx - av.x * rz;
      const f = (Math.min(d, 0.9) * 18 * 2.25 - vy * 2.4) * m / HULL.length;
      b.applyImpulseAtPoint({ x: 0, y: f * dt, z: 0 }, { x: p.x, y: p.y, z: p.z }, true);
    }
    this.wetK = sub / HULL.length;
    if (!sub) return;
    const k = this.wetK, fx = _w.set(0, 0, 1).applyQuaternion(_q), fwdX = fx.x, fwdZ = fx.z, fl = Math.hypot(fwdX, fwdZ) || 1, ux = fwdX / fl, uz = fwdZ / fl;
    const vf = lv.x * ux + lv.z * uz, vs = lv.x * uz - lv.z * ux;
    // keel: kill sideways slip, light forward drag; thrust from the motor when the stern is in the water
    const df = (0.12 * vf + 0.022 * vf * Math.abs(vf)) * k, ds = vs * 2.6 * k;
    let ix = -ux * df - uz * ds, iz = -uz * df + ux * ds;
    const thrust = this.driver ? (thr > 0 ? thr * 9.2 : thr * 4) : 0;
    ix += ux * thrust * k; iz += uz * thrust * k;
    b.applyImpulse({ x: ix * m * dt, y: 0, z: iz * m * dt }, true);
    // rudder: turn rate grows with speed; lean into the turn a little
    const want = -st * clamp(0.35 + Math.abs(vf) * 0.11, 0, 1.5) * (vf < -0.5 ? -1 : 1);
    this.steer += (-st * 0.5 - this.steer) * Math.min(1, dt * 6);
    const ny = av.y + (want - av.y) * Math.min(1, dt * 2.6 * k);
    b.setAngvel({ x: av.x * (1 - dt * 2), y: ny, z: av.z * (1 - dt * 2) }, true);
    this.spin += (this.driver ? thr : 0) * dt * 40;
  }
  upright() {
    const b = this.body, t = b.translation(), a = this.yaw();
    b.setTranslation({ x: t.x, y: t.y + 1.4, z: t.z }, true); b.setRotation(qYaw(a), true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.flipT = 0; this.w.ev('poof', b.translation());
  }
  goHome() {
    const b = this.body, h = this.home; b.setTranslation({ x: h.x, y: h.y, z: h.z }, true); b.setRotation(qYaw(h.yaw), true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.idle = 0; this.wetT = 0; this.hyaw = h.yaw; this.yawV = 0; this.rotor = 0; const tr = this.tr; const tt = b.translation(); tr.cur.p.set(tt.x, tt.y, tt.z); tr.prev.p.copy(tr.cur.p);
  }
  seatPos(i, out) { const s = this.S[i]; return toWorld(this.body, s[0], s[1], s[2], out); }
  // after the physics step: carry the passengers along
  postStep() {
    if (this.parked) return; const b = this.body, lv = b.linvel(), yaw = this.yaw(), sp = Math.hypot(lv.x, lv.z), car = this.kind === 'car', heli = this.kind === 'heli';
    for (let i = 0; i < this.seats.length; i++) {
      const p = this.seats[i]; if (!p) continue;
      const s = this.seatPos(i, new V3());
      p.body.setTranslation({ x: s.x, y: s.y, z: s.z }, false);
      const wave = !car || i > 0 ? sp > 11 : false;
      for (let h = 0; h < 2; h++) {
        const side = h ? 1 : -1; let hp;
        if (i === 0) { const u = this.mesh.userData.sw && this.mesh.userData.sw.position, sw = car ? [this.S[0][0], ROAD + u.y, u.z - 0.02] : [0, 1.0, -0.26], a = (h ? Math.PI - 0.3 : 0.3) - clamp(this.steer * 2.2, -1.1, 1.1), R = car ? 0.17 : 0.15; hp = heli ? toWorld(b, h ? -0.40 : -0.09, h ? 0.05 : -0.17, h ? 0.95 : 0.88, new V3()) : toWorld(b, sw[0] + Math.cos(a) * R, sw[1] + Math.sin(a) * R * 0.91, sw[2] - Math.sin(a) * R * 0.41, new V3()); }
        else if (wave) { const ss = this.S[i]; hp = toWorld(b, ss[0] + side * 0.36, ss[1] + 0.75 + Math.sin(this.w.time * 9 + h * 2 + i) * 0.08, ss[2] + 0.1, new V3()); }
        else { const ss = this.S[i]; hp = toWorld(b, ss[0] + side * 0.36, ss[1] - 0.12, ss[2] + 0.22, new V3()); }
        p.hands[h].setTranslation({ x: hp.x, y: hp.y, z: hp.z }, false);
      }
      p.facing = yaw; p.vel.set(lv.x, lv.y, lv.z); p.ground = true; p.cheer = wave ? 0.2 : 0;
    }
    if (car) { const vc = this.vc; for (let k = 0; k < 4; k++) { const ws = this.wheelState[k]; ws.y = this.hard - (vc.wheelSuspensionLength(k) ?? 0.32); } }
  }
  // wheels / propeller / steering wheel
  visual(dt) {
    const u = this.mesh.userData;
    if (this.kind === 'heli') { u.rotor.rotation.y = this.spin; u.tail.rotation.x = this.spin * 1.6; u.tilt.rotation.set(this.tp, 0, this.tr2); u.disc.material.opacity = Math.max(0, this.steer - 0.5) * 0.35; return; }
    if (this.kind === 'car') { const on = this.seats.some(Boolean) || this.lamps ? 1 : 0, br = this.brk && on ? 1 : 0; u.lit.x += (on * (this.w.gfx.night > 0.3 ? 1 : 0.35) - u.lit.x) * Math.min(1, dt * 6); u.lit.y += (on * 0.25 + br * 0.9 - u.lit.y) * Math.min(1, dt * 12); for (let k = 0; k < 4; k++) { const W = u.wheels[k]; W.piv.position.y += (this.wheelState[k].y - W.piv.position.y) * Math.min(1, dt * 20); W.piv.rotation.y = k < 2 ? this.steer : 0; W.spin.rotation.x = this.spin; } }
    else u.prop.rotation.z = this.spin;
    u.sw.rotation.z = -this.steer * 2.2; if (u.ndl) { const v = this.body.linvel(), k = Math.min(1, Math.hypot(v.x, v.z) / 36), e = this.seats.some(Boolean) ? 0.12 + Math.min(0.8, Math.abs(this.thr || 0) * 0.35 + (k * 4 % 1) * 0.5) : 0; u.ndl[0].rotation.z += (2.45 - e * 4.5 - u.ndl[0].rotation.z) * Math.min(1, dt * 7); u.ndl[1].rotation.z = 2.45 - k * 4.5; }
  }
  // client: guess wheel spin and suspension from the interpolated motion
  visualClient(dt) {
    const tr = this.tr, m = this.mesh; if (!tr.lastP) tr.lastP = m.position.clone();
    const d = m.position.clone().sub(tr.lastP); tr.lastP.copy(m.position);
    _v.set(0, 0, 1).applyQuaternion(m.quaternion); const f = d.x * _v.x + d.z * _v.z;
    if (this.kind === 'heli') { this.spin += this.steer * dt * 55; const vf = f / Math.max(dt, 1e-3), dy = Math.atan2(_v.x, _v.z); this._vf = (this._vf || 0) + (vf - (this._vf || 0)) * Math.min(1, dt * 4); const turn = Math.atan2(Math.sin(dy - (this._ly ?? dy)), Math.cos(dy - (this._ly ?? dy))) / Math.max(dt, 1e-3); this._ly = dy; this.tp += (clamp(this._vf / 27, -0.4, 1) * 0.16 - this.tp) * Math.min(1, dt * 3); this.tr2 += (clamp(turn * 0.15, -0.3, 0.3) - this.tr2) * Math.min(1, dt * 3); this.visual(dt); return; }
    this.spin += this.kind === 'car' ? f / this.spec.r : (Math.abs(f) > 0.01 ? dt * 30 : 0);
    if (this.kind === 'car') for (const ws of this.wheelState) ws.y = ROAD + this.spec.r;
    this.visual(dt);
  }
}

/* ---------------- the ferry: sails a loop, waits at each pier ---------------- */
export class Ferry {
  constructor(w, pts, stops, o = {}) {
    this.w = w; this.curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], 0, p[1])), true, 'centripetal', 0.5);
    this.L = this.curve.getLength(); this.stops = stops.slice().sort((a, b) => a - b); this.u = o.start ?? this.stops[0]; this.v = 0; this.wait = 6; this.vmax = o.speed || 7.5;
    const p = this.curve.getPointAt(this.u), tg = this.curve.getTangentAt(this.u); this.yaw = Math.atan2(tg.x, tg.z);
    const b = this.body = w.pw.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, 0, p.z).setRotation(qYaw(this.yaw)));
    const hull = []; for (const [x, z] of [[-3.6, -12], [3.6, -12], [3.7, 5], [2.6, 10], [0, 12.6], [-2.6, 10], [-3.7, 5]]) hull.push(x, 1.62, z, x * 0.85, -2, z * 0.95);
    w.pw.createCollider(R.ColliderDesc.convexHull(new Float32Array(hull)).setFriction(1).setCollisionGroups(G_WORLD), b);
    const box = (hx, hy, hz, x, y, z) => w.pw.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.8).setCollisionGroups(G_WORLD), b);
    box(2.7, 1.25, 3.6, 0, 2.85, -4.6); box(1.8, 0.8, 1.6, 0, 4.9, -3.4); box(0.8, 1.3, 0.8, 0, 5.4, -7.2);
    for (const s of [-1, 1]) { box(0.06, 0.5, 6.6, s * 3.4, 2.12, -5); box(0.06, 0.5, 2.8, s * 2.85, 2.12, 7.6); }
    box(3.4, 0.5, 0.06, 0, 2.12, -11.6);
    this.mesh = ferryMesh(); mergeStatic(this.mesh, [this.mesh.userData.flag]); this.tr = w.track(b, this.mesh, { respawn: false, meta: { nograb: false } });
    this.deckY = 1.62;
  }
  nextStop() { for (const s of this.stops) if (s > this.u + 1e-4) return s; return this.stops[0] + 1; }
  step(dt) {
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.w.ev('horn', this.body.translation(), -1, 2); }
    else {
      const d = (this.nextStop() - this.u) * this.L, a = 0.9;
      const vt = Math.min(this.vmax, Math.sqrt(2 * a * Math.max(0, d)) + 0.25);
      this.v += clamp(vt - this.v, -a * 2 * dt, a * dt);
      const du = this.v * dt / this.L;
      if (du * this.L >= d) { this.u = (this.nextStop()) % 1; this.v = 0; this.wait = o_wait; }
      else this.u = (this.u + du) % 1;
    }
    const p = this.curve.getPointAt(this.u), tg = this.curve.getTangentAt(this.u), ty = Math.atan2(tg.x, tg.z);
    let dy = ty - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy;
    const tm = this.w.time, roll = Math.sin(tm * 0.8) * 0.012, pitch = Math.sin(tm * 0.63 + 1) * 0.008;
    const q = new Q().setFromEuler(new THREE.Euler(pitch, this.yaw, roll, 'YXZ'));
    this.body.setNextKinematicTranslation({ x: p.x, y: Math.sin(tm * 0.9) * 0.05, z: p.z }); this.body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
  }
  // where the ship's side is when it waits at stop u (for building the pier)
  berth(u, side = 1) { const p = this.curve.getPointAt(u), tg = this.curve.getTangentAt(u), yaw = Math.atan2(tg.x, tg.z); const rx = Math.cos(yaw) * side, rz = -Math.sin(yaw) * side; return { x: p.x, z: p.z, yaw, rx, rz }; }
}
const o_wait = 10;
