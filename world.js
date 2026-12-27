import R from './vendor/rapier.mjs';
import { HideSeekView } from './hideseek.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Vehicle, Ferry } from './vehicle.js';
import { WX } from './weather.js';
import { THREE, matKey, meld, islandMesh, treeMesh, pineMesh, bushMesh, rockMesh, flowerField, signTexture, rbox, boxUV, faceBox, tex, texN, CharacterView, mulberry, grassField, monsterMesh, RopeVis } from './gfx.js';
import { flatMat, mergeUber, refine, canUber, mergedMat, Vox } from './shade.js';
import { path, bent, wind } from './bend.js';
import { cloudPuffs } from './sky.js';
import { magma, magmaTime } from './magma.js';

export async function initPhysics() { await R.init(); }
export const DT = 1 / 60, GRAV = -18;
const V3 = THREE.Vector3, Q = THREE.Quaternion;
const grp = (m, f) => ((m & 0xffff) << 16) | (f & 0xffff);
const G_WORLD = grp(0x0001, 0xffff);
const G_DECOR = grp(0x8000, 0x0001); // only collides with world: hands ignore
const pBit = s => s < 12 ? 1 + s : 5 + (s & 7), pGroups = s => grp(1 << pBit(s), 0xffff & ~(1 << pBit(s))); // only sixteen of them there are: whoever comes after the twelfth shares one
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerpAng = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };
const r3 = v => Math.round(v * 1000) / 1000, r4 = v => Math.round(v * 10000) / 10000;
const qAxis = (ax, ay, az, a) => { const s = Math.sin(a / 2); return { x: ax * s, y: ay * s, z: az * s, w: Math.cos(a / 2) }; };
// a wooden ship: planked deck on top (y = 0 is the deck's centre), a dark hull below with a pointed bow, rails, and a mast with a sail
function shipMesh(M, w, len, o = {}) {
  const g = new THREE.Group(), h = o.h || 0.4, wood = M.get('wood'), dark = M.get('darkwood');
  const deck = new THREE.Mesh(boxUV(w, h, len, 1.5), wood); g.add(deck);
  const dp = o.depth || 1.8, hull = new THREE.Mesh(rbox(w + 0.3, dp, len, 0.25), dark); hull.position.y = -h / 2 - dp / 2 + 0.05; g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry((w + 0.3) / 2 * 1.1, 3.2, 4, 1), dark); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, 0.75); bow.position.set(0, -h / 2 - 0.6, len / 2 + 1.5); g.add(bow);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.18, len * 0.98), new THREE.MeshStandardMaterial({ color: '#c9a227', roughness: 0.5, metalness: 0.4 })); stripe.position.y = -h / 2 - 0.25; g.add(stripe);
  for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len), dark); rail.position.set(s * (w / 2 - 0.05), 0.75, 0); g.add(rail); for (let k = 0; k <= Math.floor(len / 2); k++) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 6), dark); post.position.set(s * (w / 2 - 0.05), 0.47, -len / 2 + k * 2 + 0.2); g.add(post); } }
  if (o.mast) {
    const mz = o.mastZ || 0, mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 7.5, 10), dark); mast.position.set(0, 3.7, mz); g.add(mast);
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, w * 0.95, 8), dark); yard.rotation.z = Math.PI / 2; yard.position.set(0, 6.3, mz); g.add(yard);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, 3.2, 6, 4), new THREE.MeshStandardMaterial({ color: o.sail || '#f3ead6', roughness: 0.9, side: THREE.DoubleSide }));
    const pa = sail.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.cos(pa.getX(i) / (w * 0.45) * 1.3) * 0.45); sail.geometry.computeVertexNormals(); sail.position.set(0, 4.6, mz + 0.25); g.add(sail);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshStandardMaterial({ color: '#1d1f26', roughness: 0.8, side: THREE.DoubleSide })); flag.position.set(0.45, 7.6, mz); g.add(flag);
  }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
const qMul = (a, b) => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z });
const qRot = (q, v) => { const t = new Q(q.x, q.y, q.z, q.w); return new V3(v.x, v.y, v.z).applyQuaternion(t); };
const qInvRot = (q, v) => { const t = new Q(q.x, q.y, q.z, q.w).invert(); return new V3(v.x, v.y, v.z).applyQuaternion(t); };
const ID = { x: 0, y: 0, z: 0, w: 1 };

// how long the moves you make for fun go on (0: until you move); see party.js
export const EMO_T = [0, 2.2, 0, 2.4, 0, 0, 0, 0, 3.2, 3.4, 0, 2, 0, 2.4, 2.4, 2.2];
export const PLAYER = { half: 0.3, rad: 0.38, speed: 4.8, jump: 8.3, reach: 0.8, density: 100 };

/* =====================================================================
   Player (physics)
   ===================================================================== */
export class Player {
  constructor(w, slot, info, sp) {
    this.w = w; this.slot = slot; this.id = info.id; this.info = info;
    const pw = w.pw, g = pGroups(slot);
    this.body = pw.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(sp.x, sp.y, sp.z).lockRotations().setCcdEnabled(true).setLinearDamping(0.05).setCanSleep(false));
    this.col = pw.createCollider(R.ColliderDesc.capsule(PLAYER.half, PLAYER.rad).setDensity(PLAYER.density).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0).setCollisionGroups(g), this.body);
    this.hands = []; this.ropes = [];
    for (const s of [-1, 1]) {
      const h = pw.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(sp.x + s * 0.4, sp.y, sp.z).setGravityScale(0).setLinearDamping(1.5).setCcdEnabled(true).setCanSleep(false));
      pw.createCollider(R.ColliderDesc.ball(0.14).setDensity(200).setFriction(1.2).setRestitution(0).setCollisionGroups(g), h);
      this.hands.push(h);
      this.ropes.push(pw.createImpulseJoint(R.JointData.rope(1.22, { x: 0, y: 0.27, z: 0 }, { x: 0, y: 0, z: 0 }), this.body, h, true));
    }
    this.parts = new Set([this.body.handle, ...this.hands.map(h => h.handle)]);
    this.grab = [null, null]; this.grabCD = [0, 0]; this.sz = 1; this.str = 1; this.punch = 1; this.pcd = 0; this.airUse = 0; this.cloudN = 0; this.pwid = (info.look && info.look.p) || 'hop';
    this.input = { mx: 0, mz: 0, yaw: sp.yaw || 0, pitch: 0, jump: false, gl: false, gr: false, flop: false, shout: false, emote: 0, dx: 0, dy: 0, use: false };
    this.seat = null; this.swim = false; this.wjump = 0; this.useHeld = false;
    this.facing = sp.yaw || 0; this.ground = false; this.groundBody = null; this.groundCol = -1; this.coyote = 0; this.jumpHeld = false; this.jumpBuf = 0; this.jumpCD = 0;
    this.gvel = new V3(); this.dizzy = 0; this.launched = 0; this.cheer = 0; this.walk = 0; this.lastVy = 0; this.airT = 0;
    // fun state: ragdoll flop, emotes, shouts, screams + stats for the end-of-level awards
    this.flop = 0; this.flopT = 0; this.flopYaw = 0; this.flopHeld = false; this.shoutHeld = false; this.emoteHeld = 0; this.emote = 0; this.emoteT = 0; this.shoutCD = 0; this.screamed = false; this.bounceCD = 0;
    this.stats = { falls: 0, flops: 0, jumps: 0, air: 0, hugs: 0, shouts: 0, emotes: 0, dist: 0, zaps: 0 };
    this.prev = { p: new V3(sp.x, sp.y, sp.z), h: [new V3(), new V3()] }; this.cur = { p: new V3(sp.x, sp.y, sp.z), h: [new V3(), new V3()] };
    this.readCur(); this.prev.p.copy(this.cur.p); this.prev.h[0].copy(this.cur.h[0]); this.prev.h[1].copy(this.cur.h[1]);
    this.vel = new V3();
  }
  readCur() { const p = this.body.translation(); this.cur.p.set(p.x, p.y, p.z); for (let i = 0; i < 2; i++) { const h = this.hands[i].translation(); this.cur.h[i].set(h.x, h.y, h.z); } }
  savePrev() { this.prev.p.copy(this.cur.p); this.prev.h[0].copy(this.cur.h[0]); this.prev.h[1].copy(this.cur.h[1]); }
  filterOwn = (c) => { const b = c.parent(), g = this.w.passFor; return !(b && this.parts.has(b.handle)) && !(g && g.get(c.handle) === (this.slot & 1)); };
  groundCheck() {
    const pw = this.w.pw, p = this.body.translation();
    let best = null, bestD = 9;
    const S = this.sz, u = 0.22 * S, q = 0.62 * S, offs = [[0, 0, 0.7 * S], [u, 0, q], [-u, 0, q], [0, u, q], [0, -u, q]];
    for (const [ox, oz, h] of offs) {
      const ray = new R.Ray({ x: p.x + ox, y: p.y, z: p.z + oz }, { x: 0, y: -1, z: 0 });
      const hit = pw.castRayAndGetNormal(ray, h + 0.13, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.filterOwn);
      if (hit && hit.normal.y > 0.5) { const d = hit.timeOfImpact - h; if (d < bestD) { bestD = d; best = { hit, pt: { x: p.x + ox, y: p.y - hit.timeOfImpact, z: p.z + oz } }; } }
    }
    const v = this.body.linvel();
    this.gvel.set(0, 0, 0); this.groundBody = null; this.groundCol = best ? best.hit.collider.handle : -1;
    if (best) {
      const c = best.hit.collider, b = c.parent();
      if (b && !b.isFixed()) {
        const lv = b.linvel(), av = b.angvel(), com = b.worldCom ? b.worldCom() : b.translation();
        const rx = best.pt.x - com.x, ry = best.pt.y - com.y, rz = best.pt.z - com.z;
        this.gvel.set(lv.x + av.y * rz - av.z * ry, lv.y + av.z * rx - av.x * rz, lv.z + av.x * ry - av.y * rx);
        this.groundBody = b;
      }
      const sv = this.w.surface.get(c.handle); if (sv) this.gvel.add(sv);
    }
    this.ground = !!best && v.y < this.gvel.y + 2.5;
  }
  step(dt) {
    const b = this.body, inp = this.input, m = b.mass();
    let v = b.linvel(); { const q = Math.hypot(v.x, v.y, v.z); if (q > 46) { const k = 14 / q; b.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true); v = b.linvel(); } }   // squeezed out between two things: not into the next county
    // button edges (held states arrive from local devices or the network)
    const flopEdge = !!inp.flop && !this.flopHeld; this.flopHeld = !!inp.flop;
    const shoutEdge = !!inp.shout && !this.shoutHeld; this.shoutHeld = !!inp.shout;
    const em = inp.emote | 0, emoteEdge = em > 0 && em !== this.emoteHeld; this.emoteHeld = em;
    this.shoutCD -= dt; this.bounceCD -= dt;
    if (shoutEdge && this.shoutCD <= 0) { this.shoutCD = 0.55; this.stats.shouts++; if (this.w.onShout) this.w.onShout(this); this.w.ev('shout', this.cur.p, this.slot, Math.floor(this.w.rng() * 8)); }
    if (this.seat) { this.jumpHeld = inp.jump; this.dizzy = 0; this.launched = 0; this.emote = 0; if (this.gunStep) this.gunStep(dt); return; }
    if (this.partyPre && this.partyPre(dt)) return;
    if (this.flop > 0) { this.stepFlop(dt, flopEdge); return; }
    // water: swim when it's too deep to stand
    const W = this.w.waterAt(b.translation());
    if (W != null) { const py = b.translation().y; this.wjump -= dt;
      if (py < W + 0.3 && !(this.wjump > 0 && v.y > 0)) { this.groundCheck(); if (!this.ground || py < W - 0.05) { this.stepSwim(dt); return; } }
      this.swim = false; }
    // knocked over by a sudden sideways hit (pendulum, sails, a friend's throw)
    const hx = v.x - this.vel.x, hz = v.z - this.vel.z;
    if (this.launched <= 0 && Math.hypot(hx, hz) > 6.5) { this.w.ev('bonk', this.cur.p, this.slot); this.startFlop(1.5); this.stepFlop(dt, false); return; }
    if (flopEdge) { this.startFlop(1.5, true); this.stepFlop(dt, false); return; }
    const wasGround = this.ground;
    this.groundCheck();
    if (this.ground) { this.coyote = 0.2; if (!wasGround) { this.landed(this.lastVy); } if (this.flop > 0) return; this.airT = 0; this.screamed = false; } else { this.coyote -= dt; if (!this.grab.some(g => g && g.fixed)) this.airT += dt; else this.airT = 0; this.stats.air = Math.max(this.stats.air, this.airT); }
    // falling a long way: scream
    if (!this.ground && !this.screamed && v.y < -11 && this.airT > 0.45 && this.launched <= 0) { this.screamed = true; this.w.ev('scream', this.cur.p, this.slot); }
    // trampolines
    if (this.ground && this.bounceCD <= 0) { const b0 = this.w.bouncy.get(this.groundCol), soft = b0 < 0, bp = soft ? (inp.jump ? -b0 : this.lastVy < -5 ? -b0 * 0.55 : 0) : b0; if (bp && v.y < 1.5) { const nv = b.linvel(); const up = bp + (inp.jump && !soft ? 3 : 0); b.setLinvel({ x: nv.x, y: up, z: nv.z }, true); this.bounceCD = 0.25; this.ground = false; this.coyote = 0; this.airT = 0.01; this.w.ev('boing', this.cur.p, this.slot, up / 16); const tr = this.w.tramps.get(this.groundCol); if (tr) tr.hit = 1; } }
    this.lastVy = v.y;
    this.jumpCD -= dt; this.dizzy = Math.max(0, this.dizzy - dt); this.launched = Math.max(0, this.launched - dt); this.cheer = Math.max(0, this.cheer - dt);
    // emotes: wave / dance / laugh. Moving, jumping or grabbing cancels them
    if (emoteEdge) { const on = this.emote === em && this.emoteT > 900; this.emote = on ? 0 : em; this.emoteT = EMO_T[em] || 1e9; if (!on) { this.stats.emotes++; this.w.ev('emote', this.cur.p, this.slot, em); } }
    if (this.emote) { this.emoteT -= dt; if (this.emoteT <= 0 || Math.hypot(inp.mx, inp.mz) > 0.3 || inp.jump || inp.gl || inp.gr) this.emote = 0; }
    // facing
    const grabbing = inp.gl || inp.gr || this.gunUp > 0 || inp.ey > 0; let mv = Math.hypot(inp.mx, inp.mz); if (mv > 1) { inp.mx /= mv; inp.mz /= mv; mv = 1; }
    let tf = this.facing; if (grabbing) tf = inp.yaw; else if (mv > 0.15) tf = Math.atan2(inp.mx, inp.mz);
    this.facing = lerpAng(this.facing, tf, Math.min(1, dt * (grabbing ? 16 : 14)));
    // locomotion
    const hanging = !this.ground && this.grab.some(g => g && g.fixed);
    // Shift (or the stick pushed all the way) runs
    const sprint = (inp.bk & 8) && !this.carryHeavy && this.dizzy <= 0 && !hanging ? 1.5 : 1; this.sprinting = sprint > 1 && mv > 0.5;
    const spd = PLAYER.speed * (this.dizzy > 0 ? 0.35 : 1) * (this.carryHeavy ? 0.8 : 1) * sprint;
    const dx = inp.mx * spd, dz = inp.mz * spd;
    let tx, tz, acc;
    this.onIce = this.ground && this.w.icy.has(this.groundCol);
    const wx = this.windX || 0, wz = this.windZ || 0;
    const fr = this.frame;   // whoever is on something that drives moves along with it, in the air too
    if (fr && this.launched <= 0) { tx = dx + fr.x; tz = dz + fr.z; acc = this.ground ? 95 : 60; }
    else if (this.ground) { tx = dx + this.gvel.x + wx; tz = dz + this.gvel.z + wz; acc = this.onIce ? (mv > 0.05 ? 5.5 : 1.4) : mv > 0.05 ? 36 : 28; }
    else if (this.launched > 0) { tx = v.x; tz = v.z; acc = 0; }
    else if (mv > 0.05) { tx = dx; tz = dz; acc = hanging ? 6 : 19; }
    else { tx = v.x; tz = v.z; acc = 0; }
    let ddx = tx - v.x, ddz = tz - v.z; const dl = Math.hypot(ddx, ddz), lim = acc * dt; if (dl > lim) { ddx *= lim / dl; ddz *= lim / dl; }
    // sliding on ice or flying through the air faster than you can run: pushing the stick that way steers but never brakes you
    if (acc > 0 && !fr && mv > 0.05 && (this.onIce || (!this.ground && !hanging))) {
      const ux = inp.mx / mv, uz = inp.mz / mv, along = (v.x - (this.ground ? this.gvel.x : 0)) * ux + (v.z - (this.ground ? this.gvel.z : 0)) * uz, k = ddx * ux + ddz * uz;
      if (along > spd * 0.98 && k < 0) { ddx -= ux * k; ddz -= uz * k; }
    }
    if (acc > 0) b.applyImpulse({ x: m * ddx, y: 0, z: m * ddz }, true);
    // a gust also carries you while you are in the air
    if (!this.ground && (wx || wz)) b.applyImpulse({ x: m * wx * 1.6 * dt, y: 0, z: m * wz * 1.6 * dt }, true);
    if (this.usePower) this.usePower(dt, mv, hanging);
    // jump
    if (inp.jump && !this.jumpHeld) this.jumpBuf = 0.2; else this.jumpBuf -= dt;
    if (this.jumpBuf > 0 && (this.ground || this.coyote > 0) && this.jumpCD <= 0 && this.dizzy <= 0) {
      const nv = b.linvel(); b.setLinvel({ x: nv.x, y: PLAYER.jump + Math.max(0, this.gvel.y), z: nv.z }, true);
      this.jumpCD = 0.3; this.coyote = 0; this.jumpBuf = 0; this.ground = false; this.stats.jumps++; this.jumpAt = this.w.time;
      this.w.ev('jump', this.cur.p, this.slot); if (this.w.onJump) this.w.onJump(this);
    }
    // letting go of jump early makes a smaller hop (only for your own jumps, never trampolines or launches)
    if (!inp.jump && this.jumpHeld && !this.ground && this.launched <= 0 && this.w.time - (this.jumpAt ?? -9) < 0.45) { const nv = b.linvel(); if (nv.y > 3) b.setLinvel({ x: nv.x, y: nv.y * 0.6, z: nv.z }, true); }
    this.jumpHeld = inp.jump;
    // easy mantle: jumping into a ledge that is a little too high pops you up and over it (never while flying fast, e.g. off a ski jump)
    this.mantleCD = (this.mantleCD || 0) - dt;
    if (!this.ground && !hanging && mv > 0.3 && this.launched <= 0 && this.mantleCD <= 0 && v.y < 4 && v.y > -9 && this.airT < 1.2 && Math.hypot(v.x, v.z) < 9 && !(this.w.noMantle && this.w.noMantle(this))) {
      const p = b.translation(), fx = Math.sin(this.facing), fz = Math.cos(this.facing), feet = p.y - (PLAYER.half + PLAYER.rad) * this.sz;
      const hit = this.w.pw.castRayAndGetNormal(new R.Ray({ x: p.x + fx * 0.72, y: feet + 1.45, z: p.z + fz * 0.72 }, { x: 0, y: -1, z: 0 }), 1.45, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.filterOwn);
      if (hit && hit.normal.y > 0.6 && hit.timeOfImpact > 0.05) { const top = feet + 1.45 - hit.timeOfImpact; if (top > feet + 0.2 && top < feet + 1.25) { const up = Math.sqrt(2 * -GRAV * (top - feet + 0.35)); b.setLinvel({ x: fx * 3.4, y: Math.max(v.y, up), z: fz * 3.4 }, true); this.mantleCD = 0.6; this.w.ev('jump', this.cur.p, this.slot); } }
    }
    // hands
    const hsp = fr ? Math.hypot(v.x - fr.x, v.z - fr.z) : Math.hypot(v.x - this.gvel.x, v.z - this.gvel.z);
    this.walk += hsp * dt * 3.1; if (this.ground) this.stats.dist += hsp * dt;
    this.carryHeavy = false;
    for (let i = 0; i < 2; i++) this.stepHand(i, dt, i === 0 ? inp.gl : inp.gr);
    // ledge climb assist: holding a ledge and looking down (or jumping) pulls you up and over
    let ledge = -1e9; for (const g of this.grab) if (g && g.ledge != null) ledge = Math.max(ledge, g.ledge);
    if (ledge > -1e8) {
      const p = b.translation(), bottom = p.y - (PLAYER.half + PLAYER.rad) * this.sz, cv = b.linvel(), f = this.facing;
      const want = inp.pitch < -0.12 || inp.jump;
      if (want && bottom < ledge + 0.08) { const dvy = Math.min(3.8 - cv.y, 40 * dt); if (dvy > 0) b.applyImpulse({ x: 0, y: m * (dvy - GRAV * dt * 0.0), z: 0 }, true); b.applyImpulse({ x: Math.sin(f) * m * 1.2 * dt, y: 0, z: Math.cos(f) * m * 1.2 * dt }, true); this.climbing = 0.35; }
      else if (want && this.climbing > 0) { const ff = 2.4; let dx2 = Math.sin(f) * ff - cv.x, dz2 = Math.cos(f) * ff - cv.z; const l2 = Math.hypot(dx2, dz2), lim2 = 30 * dt; if (l2 > lim2) { dx2 *= lim2 / l2; dz2 *= lim2 / l2; } b.applyImpulse({ x: m * dx2, y: 0, z: m * dz2 }, true); }
      this.climbing = Math.max(0, (this.climbing || 0) - dt);
      // let go automatically once standing on top with the hands behind
      if (this.ground && bottom > ledge - 0.15) for (let i = 0; i < 2; i++) { const g = this.grab[i]; if (g && g.ledge != null) { const h = this.hands[i].translation(); const behind = (h.x - p.x) * Math.sin(f) + (h.z - p.z) * Math.cos(f); if (behind < -0.15) this.release(i); } }
    }
    const cv = b.linvel(); this.vel.set(cv.x, cv.y, cv.z);
    if (this.cur.p.y < this.w.killFor() && !this.w.tied(this)) this.w.respawnPlayer(this);
  }
  stepSwim(dt) {
    const b = this.body, inp = this.input, m = b.mass(), v = b.linvel(), p = b.translation(), W = this.w.waterAt(p);
    if (!this.swim) { this.swim = true; if (v.y < -3.5) this.w.ev('splash', { x: p.x, y: W, z: p.z }, this.slot, Math.min(1, -v.y / 14)); this.airT = 0; this.screamed = false; }
    this.ground = false; this.coyote = 0; this.dizzy = 0; this.launched = 0; this.emote = 0; this.cheer = Math.max(0, this.cheer - dt);
    const surf = W + 0.06 + Math.sin(this.w.time * 2.2 + this.slot) * 0.04;
    const dvy = clamp(clamp((surf - p.y) * 5, -4, 3.5) - v.y, -30 * dt, 40 * dt);
    let mx = inp.mx, mz = inp.mz, mv = Math.hypot(mx, mz); if (mv > 1) { mx /= mv; mz /= mv; mv = 1; }
    let ddx = mx * 2.9 - v.x, ddz = mz * 2.9 - v.z; const dl = Math.hypot(ddx, ddz), lim = 7 * dt; if (dl > lim) { ddx *= lim / dl; ddz *= lim / dl; }
    b.applyImpulse({ x: m * ddx, y: m * dvy, z: m * ddz }, true);
    if (mv > 0.15) this.facing = lerpAng(this.facing, Math.atan2(mx, mz), Math.min(1, dt * 6));
    this.jumpCD -= dt;
    if (inp.jump && !this.jumpHeld && this.jumpCD <= 0 && p.y > W - 0.7) { b.setLinvel({ x: v.x, y: 7.4, z: v.z }, true); this.jumpCD = 0.8; this.wjump = 0.45; this.w.ev('splash', { x: p.x, y: W, z: p.z }, this.slot, 0.3); }
    this.jumpHeld = inp.jump; this.walk += dt * 6;
    for (let i = 0; i < 2; i++) this.stepHand(i, dt, i === 0 ? inp.gl : inp.gr);
    const cv = b.linvel(); this.vel.set(cv.x, cv.y, cv.z); this.lastVy = cv.y;
    if (this.cur.p.y < this.w.killFor() && !this.w.tied(this)) this.w.respawnPlayer(this);
  }
  landed(vy) {
    if (this.w.softs && this.w.softs.has(this.groundCol)) vy = Math.max(vy, -8);
    if (this.dropIn) { this.dropIn = false; if (vy < -12) { this.w.ev('bonk', this.cur.p, this.slot); this.startFlop(0.9); return; } }
    if (this.sz > 1 && vy < -5) { this.quake(vy); return; }
    if (vy < -16.5) { this.w.ev('bonk', this.cur.p, this.slot); this.startFlop(1.4); }
    else if (vy < -12) { this.dizzy = 0.7; this.w.ev('land', this.cur.p, this.slot, 1); }
    else if (vy < -5) this.w.ev('land', this.cur.p, this.slot, Math.min(1, -vy / 15));
  }
  /* ---------- ragdoll flop: the body tips over and tumbles, then gets back up ---------- */
  startFlop(dur, self) {
    if (this.flop > 0) { this.flop = Math.max(this.flop, dur); return; }
    const b = this.body; this.flop = dur; this.flopT = 0; this.flopYaw = this.facing; this.emote = 0; this.stats.flops++;
    this.releaseAll();
    b.lockRotations(false, true); b.setAngularDamping(0.8); this.col.setFriction(0.9); this.col.setRestitution(0.25);
    const v = b.linvel(), f = this.facing; let ax = v.z, az = -v.x; const l = Math.hypot(ax, az);
    if (l < 0.8) { ax = Math.cos(f); az = -Math.sin(f); } else { ax /= l; az /= l; }
    const k = self ? 15 : 20;
    b.applyTorqueImpulse({ x: ax * k, y: (this.w.rng() - 0.5) * 6, z: az * k }, true);
    if (self) b.applyImpulse({ x: Math.sin(f) * b.mass() * 1.4, y: b.mass() * 2.2, z: Math.cos(f) * b.mass() * 1.4 }, true);
    for (const h of this.hands) h.setGravityScale(1, true);
    this.w.ev('flop', this.cur.p, this.slot, self ? 1 : 0);
  }
  stepFlop(dt, again) {
    const b = this.body, inp = this.input, m = b.mass();
    const wy = this.w.waterAt(b.translation()); if (wy != null && b.translation().y < wy - 0.1) { const vv = b.linvel(); b.applyImpulse({ x: -vv.x * m * 2 * dt, y: m * clamp((wy - 0.1 - b.translation().y) * 6 - vv.y, -30 * dt, 45 * dt), z: -vv.z * m * 2 * dt }, true); if (this.flopT > 0.7) { this.getUp(); return; } }
    this.flop -= dt; this.flopT += dt; this.dizzy = 0; this.cheer = Math.max(0, this.cheer - dt); this.launched = Math.max(0, this.launched - dt);
    this.groundCheck();
    const v = b.linvel();
    if (!this.ground) { this.airT += dt; this.stats.air = Math.max(this.stats.air, this.airT); } else this.airT = 0;
    if (!this.ground && !this.screamed && v.y < -11 && this.airT > 0.45) { this.screamed = true; this.w.ev('scream', this.cur.p, this.slot); }
    // feeble wriggling lets you crawl a little
    const mv = Math.hypot(inp.mx, inp.mz);
    if (mv > 0.1 && this.ground) { b.applyImpulse({ x: inp.mx * m * 2.2 * dt, y: 0, z: inp.mz * m * 2.2 * dt }, true); if (this.w.rng() < dt * 3) b.applyTorqueImpulse({ x: (this.w.rng() - 0.5) * 3, y: (this.w.rng() - 0.5) * 2, z: (this.w.rng() - 0.5) * 3 }, true); }
    if (again && this.flopT > 0.4) this.flop = Math.max(this.flop, 0.8);
    // limp hands just dangle on their ropes
    for (const h of this.hands) { const hv = h.linvel(); h.applyImpulse({ x: (v.x - hv.x) * 0.4 * dt * 10, y: 0, z: (v.z - hv.z) * 0.4 * dt * 10 }, true); }
    const sp = Math.hypot(v.x, v.y, v.z), av = b.angvel(), spin = Math.hypot(av.x, av.y, av.z);
    if (this.flop <= 0) { if ((this.ground && sp < 2.2 && spin < 3) || this.flopT > 6) this.getUp(); else this.flop = 0.05; }
    const cv = b.linvel(); this.vel.set(cv.x, cv.y, cv.z); this.lastVy = cv.y; this.walk += dt * 9;
    if (this.cur.p.y < this.w.killFor() && !this.w.tied(this)) this.w.respawnPlayer(this);
  }
  getUp() {
    const b = this.body, p = b.translation(), v = b.linvel();
    let y = p.y;
    const hit = this.w.pw.castRay(new R.Ray({ x: p.x, y: p.y + 0.2, z: p.z }, { x: 0, y: -1, z: 0 }), 2.4, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.filterOwn);
    if (hit) y = Math.max(y, p.y + 0.2 - hit.timeOfImpact + (PLAYER.half + PLAYER.rad) * this.sz + 0.04);
    b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); b.lockRotations(true, true); b.setAngularDamping(0);
    this.col.setFriction(0); this.col.setRestitution(0);
    b.setTranslation({ x: p.x, y, z: p.z }, true); b.setLinvel({ x: v.x * 0.3, y: 2.2, z: v.z * 0.3 }, true);
    this.hands.forEach(h => h.setGravityScale(0, true));
    this.flop = 0; this.flopT = 0; this.facing = this.flopYaw; this.screamed = false; this.ground = false; this.jumpCD = 0.25; this.lastVy = 0; this.vel.set(v.x * 0.3, 2.2, v.z * 0.3);
    this.w.ev('getup', this.cur.p, this.slot);
  }
  stepHand(i, dt, hold) {
    const sl = this.slapQ ? this.slapHand(i) : null, cr = this.carry; if (sl || cr) hold = false;
    const pw = this.w.pw, hb = this.hands[i], b = this.body;
    const p = b.translation(), v = b.linvel(), hp = hb.translation(), hv = hb.linvel();
    const side = i ? 1 : -1, f = this.facing, fx = Math.sin(f), fz = Math.cos(f), rx = -Math.cos(f), rz = Math.sin(f);
    const S = this.sz, shx = p.x + (rx * side * 0.33 + fx * 0.03) * S, shy = p.y + 0.27 * S, shz = p.z + (rz * side * 0.33 + fz * 0.03) * S;
    let tx, ty, tz, kp, kd, fmax;
    const g = this.grab[i], eh = !hold && !sl && !cr && this.emote > 3 && this.emoHand ? this.emoHand(this.emote, i) : null;
    if (cr) { const q = cr.cur.p; tx = q.x + rx * side * 0.34; ty = q.y - 0.3; tz = q.z + rz * side * 0.34; kp = 900; kd = 60; fmax = 420; }
    else if (sl) { tx = shx + rx * side * sl[0] + fx * sl[2]; ty = shy + sl[1]; tz = shz + rz * side * sl[0] + fz * sl[2]; kp = 1500; kd = 60; fmax = 700; }
    else if (eh) { if (eh.at) { tx = eh.at.x; ty = eh.at.y; tz = eh.at.z; } else { tx = shx + rx * side * eh.v[0] + fx * eh.v[2]; ty = shy + eh.v[1]; tz = shz + rz * side * eh.v[0] + fz * eh.v[2]; } kp = 700; kd = 40; fmax = 340; }
    else if (hold) {
      const pitch = clamp(this.input.pitch, -1.3, 1.35), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const reach = PLAYER.reach;
      tx = shx + fx * cp * reach - rx * side * 0.12; ty = shy + sp * reach; tz = shz + fz * cp * reach - rz * side * 0.12;
      kp = 1100; kd = 70; fmax = g ? (g.fixed ? 860 : 560 * this.str) : 380;
      if (!g && this.w.handTo) { const h = this.w.handTo(this, side, shx, shy, shz, hp); if (h) { tx = h[0]; ty = h[1]; tz = h[2]; fmax = 520; } } // small things pull the hands towards them
    } else {
      const t = this.w.time, e = this.emote;
      const sw = this.ground ? Math.sin(this.walk + (i ? Math.PI : 0)) * 0.22 * Math.min(1, Math.hypot(v.x, v.z) / 4) : 0.1;
      const ch = this.cheer > 0; const out = ch ? 0.42 : 0.1;
      tx = shx + fx * (0.06 + sw) + rx * side * out; ty = shy - 0.5 + (ch ? 1.05 + Math.sin(t * 14 + i * 2) * 0.18 : 0); tz = shz + fz * (0.06 + sw + (ch ? 0.12 : 0)) + rz * side * out;
      kp = 320; kd = 26; fmax = 220;
      if (this.gliding) { tx = shx - rx * side * 0.2 + fx * 0.06; ty = shy + 0.8; tz = shz - rz * side * 0.2 + fz * 0.06; kp = 700; kd = 40; fmax = 420; }
      else if (this.swim) { const ph = t * 5 + (i ? Math.PI : 0); tx = shx + fx * (0.22 + Math.sin(ph) * 0.36) + rx * side * 0.3; ty = shy - 0.2 + Math.cos(ph) * 0.17; tz = shz + fz * (0.22 + Math.sin(ph) * 0.36) + rz * side * 0.3; kp = 420; kd = 30; fmax = 260; }
      else if (e === 1 && i === 1) { const wv = Math.sin(t * 13) * 0.22; tx = shx + rx * (0.32 + wv) + fx * 0.15; ty = shy + 0.72; tz = shz + rz * (0.32 + wv) + fz * 0.15; kp = 700; kd = 40; fmax = 320; }
      else if (e === 2) { const ph = t * 8.5 + i * Math.PI; tx = shx + rx * side * 0.42 + fx * 0.2; ty = shy - 0.15 + Math.sin(ph) * 0.5; tz = shz + rz * side * 0.42 + fz * 0.2; kp = 650; kd = 38; fmax = 320; }
      else if (e === 3) { tx = shx + fx * 0.36 - rx * side * 0.14; ty = shy - 0.42 + Math.sin(t * 26 + i) * 0.05; tz = shz + fz * 0.36 - rz * side * 0.14; kp = 600; kd = 36; fmax = 300; }
      else if (!this.ground && this.launched > 0) { tx = shx + fx * 0.55 + rx * side * 0.12; ty = shy + 0.35; tz = shz + fz * 0.55 + rz * side * 0.12; kp = 500; kd = 30; fmax = 300; }
      else if (!this.ground && v.y < -6 && !ch) { const fl = Math.sin(t * 17 + i * 2.1) * 0.28; tx = shx + rx * side * (0.45 + fl) + fx * 0.1; ty = shy + 0.5 + Math.cos(t * 15 + i) * 0.2; tz = shz + rz * side * (0.45 + fl) + fz * 0.1; kp = 520; kd = 30; fmax = 300; }
    }
    if (S !== 1) { tx = shx + (tx - shx) * S; ty = shy + (ty - shy) * S; tz = shz + (tz - shz) * S; }
    let Fx = (tx - hp.x) * kp + (v.x - hv.x) * kd, Fy = (ty - hp.y) * kp + (v.y - hv.y) * kd, Fz = (tz - hp.z) * kp + (v.z - hv.z) * kd;
    const fl = Math.hypot(Fx, Fy, Fz); if (fl > fmax) { const k = fmax / fl; Fx *= k; Fy *= k; Fz *= k; }
    hb.applyImpulse({ x: Fx * dt, y: Fy * dt, z: Fz * dt }, true);
    if (g) {
      if (g.fixed) { const up = Math.max(0, -Fy); b.applyImpulse({ x: -Fx * dt * 0.35, y: up * dt, z: -Fz * dt * 0.35 }, true); }
      else { b.applyImpulse({ x: -Fx * dt, y: -Fy * dt, z: -Fz * dt }, true); if (g.body.mass() > 40 * this.str) this.carryHeavy = true; }
    }
    this.grabCD[i] -= dt;
    if (g && Math.hypot(hp.x - p.x, hp.y - p.y - 0.27, hp.z - p.z) > 1.6) { this.release(i); return; }
    if (hold && !g && this.grabCD[i] <= 0) {
      let found = null;
      pw.intersectionsWithShape(hp, ID, new R.Ball(0.165), c => {
        if (c.isSensor()) return true; const ob = c.parent(); if (!ob || this.parts.has(ob.handle)) return true;
        const meta = this.w.meta.get(ob.handle); if (meta && meta.nograb) return true; if (this.w.noMantle && ob.isFixed() && this.w.noMantle(this)) return true; if ((c.collisionGroups() >>> 16) === 0x8000) return true;
        found = { c, ob }; return !ob.isFixed() ? false : true;
      }, R.QueryFilterFlags.EXCLUDE_SENSORS);
      if (found) {
        const ob = found.ob; let ax = hp.x, ay = hp.y, az = hp.z, ledge = null, ok = true;
        if (ob.isFixed()) {
          // look for a ledge top just above/in front of the hand
          const ray = new R.Ray({ x: hp.x + fx * 0.22, y: hp.y + 0.62, z: hp.z + fz * 0.22 }, { x: 0, y: -1, z: 0 });
          const hit = pw.castRayAndGetNormal(ray, 0.95, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, c => { const bb = c.parent(); return bb && bb.isFixed(); });
          if (hit && hit.normal.y > 0.7 && hit.timeOfImpact > 0.02) { const top = hp.y + 0.62 - hit.timeOfImpact; if (top > hp.y - 0.25) { ledge = top; ax = hp.x + fx * 0.1; ay = top + 0.12; az = hp.z + fz * 0.1; } }
          if (ledge === null) {
            // static wall faces can't be gripped; tops, undersides and ledges can
            const pr = pw.projectPoint(hp, false, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, c => c.handle === found.c.handle);
            if (pr) { const nx = hp.x - pr.point.x, ny = hp.y - pr.point.y, nz = hp.z - pr.point.z, nl = Math.hypot(nx, ny, nz) || 1; if (Math.abs(ny / nl) < 0.55) ok = false; }
          }
        }
        if (ok && this.tapT && this.tapT[i] < 0.2 && this.w.isPlayerPart(ob)) ok = false; // a quick tap is a slap, not a hug
        if (ok) {
          if (ledge !== null) { hb.setTranslation({ x: ax, y: ay, z: az }, true); hb.setLinvel({ x: 0, y: 0, z: 0 }, true); }
          const t = ob.translation(), q = ob.rotation();
          const loc = qInvRot(q, { x: ax - t.x, y: ay - t.y, z: az - t.z });
          const joint = pw.createImpulseJoint(R.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: loc.x, y: loc.y, z: loc.z }), hb, ob, true);
          this.grab[i] = { joint, body: ob, fixed: ob.isFixed() || ob.isKinematic(), ledge };
          if (ob.isDynamic()) ob.wakeUp();
          const friend = this.w.players.find(q => q !== this && q.parts.has(ob.handle));
          if (friend) { this.stats.hugs++; this.w.ev('hug', hp, friend.slot); } else this.w.ev('grab', hp, this.slot);
        }
      }
    } else if (!hold && g) this.release(i);
  }
  release(i) { const g = this.grab[i]; if (!g) return; try { this.w.pw.removeImpulseJoint(g.joint, true); } catch (e) {} this.grab[i] = null; this.grabCD[i] = 0.12; }
  releaseAll() { this.release(0); this.release(1); }
  // drop grabs that reference a body (when it gets removed/teleported)
  dropBody(handle) { for (let i = 0; i < 2; i++) if (this.grab[i] && this.grab[i].body.handle === handle) this.release(i); }
  teleport(x, y, z) {
    this.releaseAll(); if (this.resetPower) this.resetPower();
    this.body.setTranslation({ x, y, z }, true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.hands.forEach((h, i) => { h.setTranslation({ x: x + (i ? 0.4 : -0.4), y, z }, true); h.setLinvel({ x: 0, y: 0, z: 0 }, true); });
    this.vel.set(0, 0, 0); this.lastVy = 0; this.readCur(); this.savePrev();
  }
  destroy() { this.releaseAll(); const pw = this.w.pw; try { this.ropes.forEach(j => pw.removeImpulseJoint(j, true)); pw.removeRigidBody(this.body); this.hands.forEach(h => pw.removeRigidBody(h)); } catch (e) {} }
  // state for rendering / networking
  state(alpha) {
    const a = alpha;
    const q = this.flop > 0 ? this.body.rotation() : null;
    return { pos: new V3().lerpVectors(this.prev.p, this.cur.p, a), hands: [new V3().lerpVectors(this.prev.h[0], this.cur.h[0], a), new V3().lerpVectors(this.prev.h[1], this.cur.h[1], a)], yaw: this.flop > 0 ? this.flopYaw : this.facing, vel: this.vel, gvel: this.gvel, ground: this.ground, grab: this.seat ? [this.seat.i === 0, this.seat.i === 0] : this.item > 12 ? [!!this.aiming, this.gunUp > 0] : [!!this.grab[0], !!this.grab[1]], dizzy: this.dizzy > 0, cheer: this.cheer > 0, look: this.input.pitch, lookYaw: this.input.yaw, flop: this.flop > 0, rot: q ? [q.x, q.y, q.z, q.w] : null, emote: this.emote, fx: this.fxBits ? (this.fxBits() >>> 22) & 1023 : 0, launched: this.launched > 0, sit: !!this.seat, room: this.seat ? this.seat.v.room || 0 : 0, swim: this.swim && !this.seat, sz2: this.szv || 0, mag: this.magOn ? (this.pol || 1) : 0, hookAt: this.hook ? [this.hook.h.x, this.hook.h.y, this.hook.h.z] : null, glide: !!this.gliding, sz: this.sz, towAt: this.tow ? [this.tow.at.x, this.tow.at.y, this.tow.at.z] : null };
  }
}

/* =====================================================================
   World + level builder
   ===================================================================== */
export const houseMaker = { fn: null };   // (village.js puts it in, so that nothing has to load in a circle)
export class World {
  constructor(gfx, opts = {}) {
    this.gfx = gfx; this.client = !!opts.client; this.text = opts.text || (k => k); this.hints = !!opts.hints; this.onEvent = opts.onEvent || (() => {});
    const pw = this.pw = new R.World({ x: 0, y: GRAV, z: 0 }); pw.timestep = DT; pw.numSolverIterations = 8;
    this.ground = pw.createRigidBody(R.RigidBodyDesc.fixed());
    this.sync = []; this.devices = []; this.zones = []; this.players = []; this.views = new Map();
    this.signals = {}; this.sigNext = {}; this.surface = new Map(); this.meta = new Map();
    this.checkpoints = []; this.cp = 0; this.time = 0; this.killY = -30; this.finished = false; this.events = [];
    this.signs = []; this.anim = []; this.ropesVis = []; this.ghosts = new Map();
    this.root = gfx.level; this.M = gfx.mats; this.rng = mulberry(5); this.RAY = R.Ray; this.QF = R.QueryFilterFlags;
    this.bouncy = new Map(); this.tramps = new Map(); this.icy = new Set(); this.grassAreas = []; this.awards = null;
    this.vehicles = []; this.ferries = []; this.water = null; this.throws = []; this.thid = 1; this.thVis = new Map();
    this.wx = 'clear'; this.wxAuto = false; this.wxT = 120 + Math.random() * 80; this.wxPool = null;
  }
  // the host changes the weather every few minutes in the open world and in survival
  weatherStep(dt) {
    this.wxT -= dt; if (this.wxT > 0) return;
    this.wxT = 150 + Math.random() * 170;
    const pool = this.wxPool || ['clear', 'clear', 'cloudy', 'cloudy', 'rain', 'rain', 'storm', 'snow', 'fog'];
    let n = this.wx; for (let i = 0; i < 6 && n === this.wx; i++) n = pool[Math.floor(Math.random() * pool.length)];
    if (n !== this.wx) { this.wx = n; this.ev('wx', null, -1, WX.indexOf(n)); }
  }
  ev(type, p, slot, k) { const e = { type, x: p ? r3(p.x) : 0, y: p ? r3(p.y) : 0, z: p ? r3(p.z) : 0, s: slot, k }; this.events.push(e); this.onEvent(e); }
  setSig(name, v) { if (!name) return; this.sigNext[name] = Math.max(this.sigNext[name] || 0, v); }
  sig(name) { if (Array.isArray(name)) return name.every(n => (this.signals[n] || 0) >= 0.5) ? 1 : 0; return this.signals[name] || 0; }

  /* ---------- core helpers ---------- */
  add(obj, x = 0, y = 0, z = 0) { obj.position.set(x, y, z); this.root.add(obj); return obj; }
  shadow(o, cast = true, recv = true) { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } }); return o; }
  staticCol(desc, x, y, z, rot) { desc.setTranslation(x, y, z).setCollisionGroups(G_WORLD).setFriction(desc.friction ?? 0.8); if (rot) desc.setRotation(rot); return this.pw.createCollider(desc, this.ground); }
  body(desc, x, y, z, rot) { desc.setTranslation(x, y, z); if (rot) desc.setRotation(rot); return this.pw.createRigidBody(desc); }
  track(body, mesh, opts = {}) {
    const t = body.translation(), q = body.rotation();
    const o = { body, mesh, home: { p: new V3(t.x, t.y, t.z), q: new Q(q.x, q.y, q.z, q.w) }, prev: { p: new V3(t.x, t.y, t.z), q: new Q(q.x, q.y, q.z, q.w) }, cur: { p: new V3(t.x, t.y, t.z), q: new Q(q.x, q.y, q.z, q.w) }, respawn: opts.respawn !== false && body.isDynamic(), idx: this.sync.length, sent: null, buf: [] };
    this.sync.push(o); if (mesh) { mesh.userData.noBatch = true; this.root.add(mesh); mesh.position.copy(o.cur.p); mesh.quaternion.copy(o.cur.q); }
    if (opts.meta) this.meta.set(body.handle, opts.meta);
    return o;
  }

  /* ---------- static geometry ---------- */
  island(x, y, z, w, d, o = {}) {
    const h = o.h || 1.2;
    const col = this.staticCol(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2), x, y - h / 2, z);
    const g = islandMesh(this.M, w, d, h, Object.assign({ at: [x, z] }, o)); this.add(g, x, y, z);
    if (o.deco !== false && (!o.topMat || o.topMat === 'grass') && o.grass !== false) this.grassAreas.push({ x, y, z, w, d, col: col.handle });
    if (o.deco !== false) this.decorate(x, y, z, w, d, o);
    return g;
  }
  decorate(x, y, z, w, d, o) {
    const r = this.rng, fl = [];
    const n = Math.floor(w * d / 6) * (o.flowers ?? 1);
    for (let i = 0; i < n; i++) { const fx = x + (r() - 0.5) * (w - 1), fz = z + (r() - 0.5) * (d - 1); if (o.clear && o.clear.some(c => Math.abs(fx - c[0]) < c[2] && Math.abs(fz - c[1]) < c[3])) continue; fl.push([fx, y, fz, Math.floor(r() * 6)]); }
    (this.flowerPts || (this.flowerPts = [])).push(...fl);
  }
  block(x, y, z, w, h, d, o = {}) {
    const rot = o.rot ? (o.rot.w !== undefined ? o.rot : qAxis(0, 1, 0, o.rot)) : null;
    // ice: nothing grips it, so you slide and so do crates
    const c = this.staticCol(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(o.ice ? 0 : o.friction ?? 0.8), x, y, z, rot);
    if (o.ice) { c.setFriction(0); c.setFrictionCombineRule(R.CoefficientCombineRule.Min); this.icy.add(c.handle); }
    const mat = this.M.get(o.mat || (o.ice ? 'ice' : 'stone'));
    const lay = mat.userData.layer, geo = lay && lay !== 'plain' ? boxUV(w, h, d, o.uv || 2) : rbox(w, h, d, o.r ?? 0.06);
    const m = new THREE.Mesh(geo, mat); this.shadow(m); if (rot) m.quaternion.set(rot.x, rot.y, rot.z, rot.w);
    return this.add(m, x, y, z);
  }
  ramp(x, y, z, w, len, rise, yaw = 0, o = {}) {
    const ang = Math.atan2(rise, len), L = Math.hypot(len, rise);
    const q = qMul(qAxis(0, 1, 0, yaw), qAxis(1, 0, 0, -ang));
    return this.block(x, y + rise / 2 - 0.15, z, w, 0.3, L, Object.assign({ rot: q }, o));
  }
  cyl(x, y, z, r, h, o = {}) {
    this.staticCol(R.ColliderDesc.cylinder(h / 2, r), x, y, z);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * (o.taper || 1), h, o.seg || 20), this.M.get(o.mat || 'stoneplain')); this.shadow(m); return this.add(m, x, y, z);
  }
  tree(x, y, z, s = 1, kind) { (this.trees || (this.trees = [])).push({ x, y, z, wood: 6 }); const t = kind === 'pine' ? pineMesh(this.M, s) : treeMesh(this.M, s, Math.floor(x * 7 + z * 13)); this.add(t, x, y, z); t.rotation.y = x * z; this.staticCol(R.ColliderDesc.cylinder(0.8 * s, 0.22 * s).setCollisionGroups(G_WORLD), x, y + 0.8 * s, z); return t; }
  bush(x, y, z, s = 1) { return this.add(bushMesh(this.M, s, Math.floor(x * 3 + z)), x, y, z); }
  rock(x, y, z, s = 1) { (this.rocks || (this.rocks = [])).push({ x, y, z, stone: 5 }); const m = rockMesh(this.M, s); this.add(m, x, y + s * 0.2, z); this.staticCol(R.ColliderDesc.ball(s * 0.42), x, y + s * 0.2, z); return m; }
  fence(x1, z1, x2, z2, y, o = {}) {
    const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), n = Math.max(1, Math.round(L / 1.6));
    const g = new THREE.Group(), mat = this.M.get(o.mat || 'white');
    for (let i = 0; i <= n; i++) { const p = new THREE.Mesh(rbox(0.14, 1.0, 0.14, 0.03), mat); p.position.set(x1 + dx * i / n, y + 0.5, z1 + dz * i / n); g.add(p); }
    for (const hy of [0.4, 0.8]) { const r = new THREE.Mesh(rbox(0.08, 0.1, L, 0.03), mat); r.position.set((x1 + x2) / 2, y + hy, (z1 + z2) / 2); r.rotation.y = yaw; g.add(r); }
    this.shadow(g); this.root.add(g);
    this.staticCol(R.ColliderDesc.cuboid(0.08, 0.55, L / 2), (x1 + x2) / 2, y + 0.55, (z1 + z2) / 2, qAxis(0, 1, 0, yaw));
  }
  house(x, y, z, w, d, h, yaw = 0, o = {}) {
    if (this.gfx.quality !== 'low' && houseMaker.fn && w > 2.6) { const g = houseMaker.fn(this, x, y, z, w, d, h, yaw, o); this.staticCol(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2), x, y + h / 2, z, qAxis(0, 1, 0, yaw)); return g; }
    const g = new THREE.Group(), M = this.M, add = (geo, mat, px, py, pz, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.y = ry; g.add(m); return m; };
    add(rbox(w, h, d, 0.08), M.get('plaster' + (o.wall || '#f4f1ea')), 0, h / 2, 0);
    add(new THREE.BoxGeometry(w + 0.12, 0.42, d + 0.12), M.get('stone'), 0, 0.21, 0);
    const roofH = Math.min(w, d) * 0.45; const roof = add(new THREE.ConeGeometry(Math.max(w, d) * 0.8, roofH, 4, 1), M.get('roof'), 0, h + roofH / 2, 0); roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    if ((Math.abs(x * 13 + z * 7) | 0) % 3 === 0) add(new THREE.BoxGeometry(0.55, roofH * 0.9, 0.55), M.get('stone'), w * 0.22, h + roofH * 0.55, -d * 0.12);
    // door with frame, step and knob
    add(rbox(1.15, 1.85, 0.08, 0.03), M.get('white'), 0, 1.0, d / 2 + 0.02); add(rbox(0.9, 1.65, 0.1, 0.03), M.get('darkwood'), 0, 0.95, d / 2 + 0.04);
    add(new THREE.SphereGeometry(0.05, 8, 6), M.get('#d8b04a'), 0.3, 0.95, d / 2 + 0.11); add(new THREE.BoxGeometry(1.3, 0.14, 0.45), M.get('stone'), 0, 0.07, d / 2 + 0.24);
    // windows on every side, one row per floor
    const glass = M.get('windowglass' + this.gfx.theme.lamps), frame = M.get('white'), floors = h > 5.2 ? 2 : 1;
    const side = (len, nx, nz, ry, off) => {
      const n = Math.max(1, Math.floor(len / 2.3));
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n * len - len / 2; if (ry === 0 && f === 0 && Math.abs(u) < 1.0) continue;
        const wy = floors === 2 ? h * (f ? 0.72 : 0.33) : h * 0.55, cx = nx * off + Math.cos(ry) * u, cz = nz * off - Math.sin(ry) * u;
        add(rbox(0.86, 1.02, 0.06, 0.02), frame, cx, wy, cz, ry); add(new THREE.BoxGeometry(0.7, 0.86, 0.04), glass, cx + nx * 0.025, wy, cz + nz * 0.025, ry);
        add(new THREE.BoxGeometry(0.05, 0.86, 0.03), frame, cx + nx * 0.05, wy, cz + nz * 0.05, ry); add(new THREE.BoxGeometry(0.7, 0.05, 0.03), frame, cx + nx * 0.05, wy + 0.05, cz + nz * 0.05, ry);
        add(new THREE.BoxGeometry(1.0, 0.07, 0.16), frame, cx + nx * 0.06, wy - 0.53, cz + nz * 0.06, ry);
      }
    };
    side(w, 0, 1, 0, d / 2 + 0.02); side(w, 0, -1, Math.PI, d / 2 + 0.02); side(d, 1, 0, Math.PI / 2, w / 2 + 0.02); side(d, -1, 0, -Math.PI / 2, w / 2 + 0.02);
    this.shadow(g); g.rotation.y = yaw; this.add(g, x, y, z);
    this.staticCol(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2), x, y + h / 2, z, qAxis(0, 1, 0, yaw));
    return g;
  }
  lamp(x, y, z, h = 2.6) {
    const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, h, 8), this.M.get('rubber')); pole.position.y = h / 2; g.add(pole);
    const lt = this.gfx.theme.lamps; const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff4cf', emissive: '#ffcf6a', emissiveIntensity: 0.3 + lt * 3, roughness: 0.3 })); bulb.position.y = h + 0.1; g.add(bulb);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 10), this.M.get('rubber')); cap.position.y = h + 0.32; g.add(cap);
    this.shadow(g); this.add(g, x, y, z); this.staticCol(R.ColliderDesc.cylinder(h / 2, 0.08), x, y + h / 2, z); return g;
  }
  balloon(x, y, z, col) {
    const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, clearcoat: 0.8 })); b.scale.set(1, 1.2, 1); b.position.y = 2.4; g.add(b);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2, 4), this.M.get('white')); s.position.y = 1.2; g.add(s); this.shadow(g); this.add(g, x, y, z);
    g.userData.noBatch = true; this.anim.push(t => { g.rotation.z = Math.sin(t * 1.3 + x) * 0.08; g.rotation.x = Math.cos(t * 1.1 + z) * 0.06; }); return g;
  }
  cloud(x, y, z, s = 3) { (this.puffs || (this.puffs = [])).push([x, y, z, s * 3.1]); }
  // (in a cutscene that moves the islands about, their trees go with them; everywhere else both are part of the scenery)
  decoIsland(x, y, z, w, d, o = {}) { const g = islandMesh(this.M, w, d, o.h || 1, Object.assign({ at: [x, z] }, o)), live = this.liveDecos; this.add(g, x, y, z); g.userData.noBatch = !!live; g.userData.far = true; (this.decos || (this.decos = [])).push(g); const r = this.rng; const nt = Math.floor(w * d / 18) + 1; for (let i = 0; i < nt; i++) { const t = r() > 0.6 ? pineMesh(this.M, 0.7 + r() * 0.5) : treeMesh(this.M, 0.7 + r() * 0.6, i * 17 + x); const px = (r() - 0.5) * w * 0.7, pz = (r() - 0.5) * d * 0.7; t.userData.far = true; t.rotation.y = px * 3; t.position.set(live ? px : x + px, live ? 0 : y, live ? pz : z + pz); (live ? g : this.root).add(t); if (!live) { t.userData.host = g; (g.userData.trees || (g.userData.trees = [])).push(t); } } return g; }
  scenery(cx, cz, rad, n, y0 = -6) { if (this.replica) return; const r = this.rng; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = rad * (0.75 + r() * 0.6); const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d * 1.3; if (r() > 0.45) this.decoIsland(x, y0 + (r() - 0.5) * 22, z, 5 + r() * 9, 5 + r() * 9); else this.cloud(x, y0 - 14 + (r() - 0.5) * 30, z, 3 + r() * 5); } }
  sign(x, y, z, yaw, key, o = {}) {
    if (!this.hints && !this.open) return null;   // no boards that explain anything, unless hints are on: players work it out themselves
    const g = new THREE.Group(); const w = o.w || 2.6, h = o.h || 1.3;
    const post = new THREE.Mesh(rbox(0.16, 1.2 + h / 2, 0.14, 0.04), this.M.get('darkwood')); post.position.set(0, (1.2 + h / 2) / 2, -0.13); g.add(post);
    const board = new THREE.Mesh(rbox(w, h, 0.12, 0.05), this.M.get('wood')); board.position.y = 1.2 + h / 2; g.add(board);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.9), new THREE.MeshStandardMaterial({ roughness: 0.8 })); face.position.set(0, 1.2 + h / 2, 0.065); g.add(face);
    this.shadow(g); g.rotation.y = yaw; this.add(g, x, y, z);
    this.staticCol(R.ColliderDesc.cuboid(w / 2, h / 2, 0.08), x, y + 1.2 + h / 2, z, qAxis(0, 1, 0, yaw));
    const s = { face, key, o }; this.signs.push(s); this.renderSign(s); return g;
  }
  renderSign(s) { const txt = this.text(s.key); if (s.face.material.map) s.face.material.map.dispose(); s.face.material.map = signTexture(txt, { h: Math.round(1024 * ((s.o.h || 1.3) / (s.o.w || 2.6))) }); s.face.material.needsUpdate = true; }
  refreshSigns() { this.signs.forEach(s => this.renderSign(s)); }

  /* ---------- dynamic props ---------- */
  crate(x, y, z, s = 1, o = {}) {
    const b = this.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.1).setAngularDamping(0.4).setCcdEnabled(true), x, y + s / 2, z, o.rot ? qAxis(0, 1, 0, o.rot) : null);
    this.pw.createCollider(R.ColliderDesc.roundCuboid(s / 2 - 0.04, s / 2 - 0.04, s / 2 - 0.04, 0.04).setDensity(o.density || 15).setFriction(0.7).setCollisionGroups(G_WORLD), b);
    const m = new THREE.Mesh(faceBox(s, s, s), this.M.get('crate')); this.shadow(m); return this.track(b, m);
  }
  barrel(x, y, z, o = {}) {
    const b = this.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.15).setAngularDamping(0.3).setCcdEnabled(true), x, y + 0.5, z, o.lying ? qAxis(0, 0, 1, Math.PI / 2) : null);
    this.pw.createCollider(R.ColliderDesc.cylinder(0.5, 0.42).setDensity(o.density || 40).setFriction(0.6).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1, 20), this.M.get(o.mat || 'wood')); g.add(body);
    for (const yy of [-0.32, 0.32]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.03, 6, 24), this.M.get('rubber')); ring.rotation.x = Math.PI / 2; ring.position.y = yy; g.add(ring); }
    this.shadow(g); return this.track(b, g);
  }
  ball(x, y, z, r = 0.5, o = {}) {
    const b = this.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.1).setAngularDamping(0.3).setCcdEnabled(true), x, y + r, z);
    this.pw.createCollider(R.ColliderDesc.ball(r).setDensity(o.density || 18).setFriction(0.8).setRestitution(o.bounce ?? 0.3).setCollisionGroups(G_WORLD), b);
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), new THREE.MeshPhysicalMaterial({ color: o.color || '#ff6b6b', roughness: 0.35, clearcoat: 0.5 }));
    if (o.stripe) { const s = new THREE.Mesh(new THREE.TorusGeometry(r * 1.001, r * 0.12, 8, 32), this.M.get('white')); m.add(s); }
    this.shadow(m); return this.track(b, m);
  }
  plank(x, y, z, len, o = {}) {
    const b = this.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.1).setAngularDamping(0.4).setCcdEnabled(true), x, y + 0.1, z, qAxis(0, 1, 0, o.yaw || 0));
    this.pw.createCollider(R.ColliderDesc.cuboid(0.45, 0.08, len / 2).setDensity(o.density || 40).setFriction(0.8).setCollisionGroups(G_WORLD), b);
    const m = new THREE.Mesh(boxUV(0.9, 0.16, len, 1.5), this.M.get('wood')); this.shadow(m); return this.track(b, m);
  }

  // how high the water stands here: a pool, or else the sea
  waterAt(p) { if (this.basins) for (const q of this.basins) if (p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1 && p.y > q.b && p.y < q.y + 1.2) return q.y; return this.water; }

  /* ---------- devices ---------- */
  massOn(x, y, z, hx, hh, hz) {
    let m = 0; const seen = new Set();
    this.pw.intersectionsWithShape({ x, y, z }, ID, new R.Cuboid(hx, hh, hz), c => { const b = c.parent(); if (b && b.isDynamic() && !seen.has(b.handle)) { seen.add(b.handle); m += b.mass(); } return true; }, R.QueryFilterFlags.EXCLUDE_SENSORS);
    return m;
  }
  bodiesIn(x, y, z, hx, hh, hz) {
    const out = [], seen = new Set();
    this.pw.intersectionsWithShape({ x, y, z }, ID, new R.Cuboid(hx, hh, hz), c => { const b = c.parent(); if (b && b.isDynamic() && !seen.has(b.handle)) { seen.add(b.handle); out.push(b); } return true; }, R.QueryFilterFlags.EXCLUDE_SENSORS);
    return out;
  }
  button(x, y, z, sig, o = {}) {
    const r = o.r || 0.9, need = o.need || 10;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.18, r + 0.25, 0.16, 32), this.M.get('stoneplain')); base.position.y = 0.08; this.shadow(base); this.add(base, x, y, z);
    this.staticCol(R.ColliderDesc.cylinder(0.06, r + 0.2), x, y + 0.06, z);
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y + 0.16, z);
    this.pw.createCollider(R.ColliderDesc.cylinder(0.08, r).setFriction(0.9).setCollisionGroups(G_WORLD), b);
    const mat = new THREE.MeshStandardMaterial({ color: o.color || '#ff5f57', roughness: 0.4, emissive: o.color || '#ff5f57', emissiveIntensity: 0.15 });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 32), mat); this.shadow(m);
    const tr = this.track(b, m, { meta: { nograb: true } });
    const d = { kind: 'button', on: false, y0: y + 0.16, h: 0, tr, mat, col: new THREE.Color(o.color || '#ff5f57'), onCol: new THREE.Color('#48e08f'),
      step: (dt) => {
        const mass = this.massOn(x, y + 0.45, z, r * 0.8, 0.28, r * 0.8);
        const on = mass >= need; if (on !== d.on) { d.on = on; this.ev(on ? 'press' : 'unpress', { x, y, z }); }
        d.h += ((on ? -0.09 : 0) - d.h) * Math.min(1, dt * 12);
        b.setNextKinematicTranslation({ x, y: d.y0 + d.h, z });
        this.setSig(sig, on ? 1 : 0);
      },
      visual: () => { const pressed = tr.cur.p.y < d.y0 - 0.04; mat.color.copy(pressed ? d.onCol : d.col); mat.emissive.copy(mat.color); mat.emissiveIntensity = pressed ? 0.5 : 0.12; } };
    this.devices.push(d); return d;
  }
  gate(x, y, z, w, h, d, o = {}) {
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y + h / 2, z, o.yaw ? qAxis(0, 1, 0, o.yaw) : null);
    this.pw.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setCollisionGroups(G_WORLD), b);
    let mesh;
    if (o.style === 'bars') {
      mesh = new THREE.Group(); const mat = this.M.get('rubber'); const n = Math.max(3, Math.round(w / 0.35));
      for (let i = 0; i <= n; i++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 8), mat); bar.position.x = -w / 2 + w * i / n; mesh.add(bar); }
      for (const yy of [-h * 0.35, 0, h * 0.35]) { const bar = new THREE.Mesh(rbox(w, 0.1, 0.1, 0.03), mat); bar.position.y = yy; mesh.add(bar); }
      for (let i = 0; i <= n; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.25, 8), mat); sp.position.set(-w / 2 + w * i / n, -h / 2 - 0.1, 0); sp.rotation.x = Math.PI; mesh.add(sp); }
    } else mesh = new THREE.Mesh(boxUV(w, h, d, 1.5), this.M.get(o.mat || 'wood'));
    this.shadow(mesh);
    const tr = this.track(b, mesh, { meta: { nograb: !!o.nograb } });
    const mv = o.move || [0, -h - 0.05, 0], dist = Math.hypot(...mv), base = { x, y: y + h / 2, z };
    const g = { kind: 'gate', t: 0, moving: false, tr,
      step: (dt) => {
        const target = o.value ? clamp(this.sig(o.sig), 0, 1) : (o.any ? (o.sig.some(s => this.sig(s) >= 0.5) ? 1 : 0) : (this.sig(o.sig) >= 0.5 ? 1 : 0));
        const target2 = o.invert ? 1 - target : target;
        const spd = (o.speed || 2.2) / dist;
        const prev = g.t; if (g.t < target2) g.t = Math.min(target2, g.t + spd * dt); else if (g.t > target2) g.t = Math.max(target2, g.t - spd * dt * (o.closeSpeed || 1));
        const mvng = Math.abs(g.t - prev) > 1e-5; if (mvng && !g.moving) this.ev('gate', base); g.moving = mvng;
        b.setNextKinematicTranslation({ x: base.x + mv[0] * g.t, y: base.y + mv[1] * g.t, z: base.z + mv[2] * g.t });
      } };
    this.devices.push(g); return g;
  }
  lever(x, y, z, axisYaw, sig, o = {}) {
    // base
    const bm = new THREE.Mesh(rbox(0.7, 0.4, 0.7, 0.08), this.M.get('stoneplain')); bm.position.y = 0.2; bm.rotation.y = axisYaw; this.shadow(bm); this.add(bm, x, y, z);
    this.staticCol(R.ColliderDesc.cuboid(0.35, 0.17, 0.35), x, y + 0.17, z, qAxis(0, 1, 0, axisYaw));
    const ax = { x: Math.cos(axisYaw), y: 0, z: -Math.sin(axisYaw) };
    const a0 = o.start ?? -0.55;
    const piv = { x, y: y + 0.4, z };
    const hb = this.body(R.RigidBodyDesc.dynamic().setAngularDamping(2.5).setLinearDamping(0.5).setCcdEnabled(true), piv.x, piv.y, piv.z, qAxis(ax.x, ax.y, ax.z, a0));
    this.pw.createCollider(R.ColliderDesc.capsule(0.4, 0.065).setTranslation(0, 0.58, 0).setDensity(300).setCollisionGroups(G_WORLD), hb);
    this.pw.createCollider(R.ColliderDesc.ball(0.15).setTranslation(0, 1.02, 0).setDensity(300).setCollisionGroups(G_WORLD), hb);
    const j = this.pw.createImpulseJoint(R.JointData.revolute({ x: piv.x, y: piv.y, z: piv.z }, { x: 0, y: 0, z: 0 }, ax), this.ground, hb, true);
    j.setLimits(-0.8, 0.8);
    const g = new THREE.Group(); const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.0, 10), this.M.get('metal')); stick.position.y = 0.5; g.add(stick);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 12), new THREE.MeshPhysicalMaterial({ color: o.color || '#ff5f57', roughness: 0.3, clearcoat: 0.6 })); knob.position.y = 1.02; g.add(knob);
    this.shadow(g);
    const tr = this.track(hb, g, { respawn: false });
    const d = { kind: 'lever', on: false, tr,
      step: () => { const q = hb.rotation(); const ang = 2 * Math.atan2(q.x * ax.x + q.y * ax.y + q.z * ax.z, q.w); const on = ang > 0.3; if (on !== d.on) { d.on = on; this.ev('lever', piv); } this.setSig(sig, on ? 1 : 0); d.ang = ang; } };
    this.devices.push(d); return d;
  }
  capstan(x, y, z, sig, o = {}) {
    const turns = o.turns || 1.5;
    const b = this.body(R.RigidBodyDesc.dynamic().setAngularDamping(1.2).setCcdEnabled(true), x, y + 0.6, z);
    this.pw.createCollider(R.ColliderDesc.cylinder(0.5, 0.35).setDensity(80).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(); const core = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 1.2, 20), this.M.get('wood')); g.add(core);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 20), this.M.get('metal')); cap.position.y = 0.62; g.add(cap);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, cx = Math.cos(a), cz = Math.sin(a);
      this.pw.createCollider(R.ColliderDesc.cuboid(0.85, 0.07, 0.07).setTranslation(cx * 1.15, 0.38, cz * 1.15).setRotation(qAxis(0, 1, 0, -a)).setDensity(60).setCollisionGroups(G_WORLD), b);
      const bar = new THREE.Mesh(rbox(1.7, 0.14, 0.14, 0.05), this.M.get('darkwood')); bar.position.set(cx * 1.15, 0.38, cz * 1.15); bar.rotation.y = -a; g.add(bar);
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), this.M.get('metal')); kn.position.set(cx * 2.0, 0.38, cz * 2.0); g.add(kn);
    }
    this.shadow(g);
    this.pw.createImpulseJoint(R.JointData.revolute({ x, y: y + 0.6, z }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }), this.ground, b, true);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.1, 24), this.M.get('stoneplain')); base.position.y = 0.05; this.add(base, x, y, z);
    const tr = this.track(b, g, { respawn: false });
    const d = { kind: 'capstan', acc: 0, prog: 0, last: 0, tr, lastTick: 0,
      step: () => { const q = b.rotation(); const ang = 2 * Math.atan2(q.y, q.w); let da = ang - d.last; da = Math.atan2(Math.sin(da), Math.cos(da)); d.last = ang; d.acc += da; d.prog = Math.max(d.prog, Math.min(1, Math.abs(d.acc) / (turns * Math.PI * 2))); const tick = Math.floor(d.prog * 12); if (tick > d.lastTick) { d.lastTick = tick; this.ev('tick', { x, y, z }); } this.setSig(sig, d.prog); } };
    this.devices.push(d); return d;
  }
  drawbridge(x, y, z, len, w, yaw, sig, o = {}) {
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y, z, qMul(qAxis(0, 1, 0, yaw), qAxis(1, 0, 0, -Math.PI / 2)));
    this.pw.createCollider(R.ColliderDesc.cuboid(w / 2, 0.14, len / 2).setTranslation(0, -0.14, len / 2).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(); const p = new THREE.Mesh(boxUV(w, 0.28, len, 1.5), this.M.get('wood')); p.position.set(0, -0.14, len / 2); g.add(p);
    for (const s of [-1, 1]) { const rail = new THREE.Mesh(rbox(0.12, 0.12, len, 0.04), this.M.get('darkwood')); rail.position.set(s * (w / 2 - 0.06), 0.02, len / 2); g.add(rail); }
    this.shadow(g);
    for (const s of [-1, 1]) { const post = new THREE.Mesh(rbox(0.3, 2.4, 0.3, 0.06), this.M.get('darkwood')); post.position.set(x + Math.cos(yaw) * s * (w / 2 + 0.3), y + 1.2, z - Math.sin(yaw) * s * (w / 2 + 0.3)); this.shadow(post); this.root.add(post); }
    const tr = this.track(b, g, { meta: { nograb: false } });
    const d = { kind: 'bridge', t: 0, tr, moving: false,
      step: (dt) => { const tgt = this.sig(sig) >= 0.5 ? 1 : 0; const prev = d.t; d.t += clamp(tgt - d.t, -dt * 0.5, dt * 0.5); if (Math.abs(d.t - prev) > 1e-5 && !d.moving) this.ev('gate', { x, y, z }); d.moving = Math.abs(d.t - prev) > 1e-5; const e = d.t < 1 ? d.t * d.t * (3 - 2 * d.t) : 1; b.setNextKinematicRotation(qMul(qAxis(0, 1, 0, yaw), qAxis(1, 0, 0, -Math.PI / 2 * (1 - e)))); } };
    this.devices.push(d); return d;
  }
  mover(x, y, z, w, h, d, o = {}) {
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y - h / 2, z);
    this.pw.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(1).setCollisionGroups(G_WORLD), b);
    const m = new THREE.Mesh(o.mat === 'wood' ? boxUV(w, h, d, 1.5) : rbox(w, h, d, 0.1), this.M.get(o.mat || 'yellow')); this.shadow(m);
    if (o.mat !== 'wood') { const stripe = new THREE.Mesh(rbox(w * 1.002, 0.08, d * 1.002, 0.03), this.M.get('rubber')); stripe.position.y = -h / 2 + 0.06; m.add(stripe); }
    const tr = this.track(b, m);
    const route = (o.path || [[0, 0, 0], [0, 4, 0]]).map(p => new V3(x + p[0], y - h / 2 + p[1], z + p[2]));
    const segL = []; let total = 0; for (let i = 0; i < route.length - 1; i++) { const l = route[i].distanceTo(route[i + 1]); segL.push(l); total += l; }
    const spd = o.speed || 2, wait = o.wait ?? 1.2;
    const dv = { kind: 'mover', s: o.offset ? o.offset * total : 0, dir: 1, pause: 0, active: !o.sig, tr,
      step: (dt) => {
        if (o.sig) { const on = Array.isArray(o.sig) ? o.sig.some(n => this.sig(n) >= 0.5) : this.sig(o.sig) >= 0.5; if (o.latch) { if (on) dv.active = true; } else dv.active = on; }
        if (dv.active) { if (dv.pause > 0) dv.pause -= dt; else { dv.s += dv.dir * spd * dt; if (dv.s >= total) { dv.s = total; dv.dir = -1; dv.pause = wait; } else if (dv.s <= 0) { dv.s = 0; dv.dir = 1; dv.pause = wait; } } }
        else if (o.sig && !o.latch) { dv.s = Math.max(0, dv.s - spd * dt); dv.dir = 1; }
        let s = dv.s, i = 0; while (i < segL.length - 1 && s > segL[i]) { s -= segL[i]; i++; }
        const p = route[i].clone().lerp(route[i + 1], segL[i] ? clamp(s / segL[i], 0, 1) : 0);
        b.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z });
      } };
    this.devices.push(dv); return dv;
  }
  spinner(x, y, z, o = {}) {
    const ax = o.axis || [0, 0, 1], arms = o.arms || 4, len = o.len || 5, w = o.w || 1.1, th = o.th || 0.3, spd = o.speed ?? 0.45;
    let base = ax[2] ? qAxis(0, 0, 1, 0) : ax[0] ? qAxis(0, 1, 0, Math.PI / 2) : qAxis(1, 0, 0, Math.PI / 2);
    if (o.yaw) base = qMul(qAxis(0, 1, 0, o.yaw), base);
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y, z, base);
    const g = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.7, 20), this.M.get('darkwood')); hub.rotation.x = Math.PI / 2; g.add(hub);
    for (let i = 0; i < arms; i++) {
      const a = i / arms * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
      this.pw.createCollider(R.ColliderDesc.cuboid(len / 2, w / 2, th / 2).setTranslation(cx * (len / 2 + 0.4), cy * (len / 2 + 0.4), 0.35).setRotation(qAxis(0, 0, 1, a)).setFriction(1).setCollisionGroups(G_WORLD), b);
      const beam = new THREE.Mesh(rbox(len, 0.22, 0.22, 0.05), this.M.get('darkwood')); beam.position.set(cx * (len / 2 + 0.4), cy * (len / 2 + 0.4), 0.35); beam.rotation.z = a; g.add(beam);
      const sail = new THREE.Mesh(boxUV(len * 0.92, w, th * 0.6, 1.2), this.M.get(o.sail || 'white')); sail.position.set(cx * (len / 2 + 0.55) - cy * 0.0, cy * (len / 2 + 0.55), 0.35); sail.rotation.z = a; g.add(sail);
      const grip = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), this.M.get('red')); grip.position.set(cx * (len + 0.5), cy * (len + 0.5), 0.35); g.add(grip);
    }
    this.shadow(g);
    const tr = this.track(b, g);
    const d = { kind: 'spinner', a: o.phase || 0, tr, step: (dt) => { if (!o.sig || this.sig(o.sig) >= 0.5) d.a += spd * dt; b.setNextKinematicRotation(qMul(base, qAxis(0, 0, 1, d.a))); } };
    this.devices.push(d); return d;
  }
  pendulum(x, y, z, o = {}) {
    const len = o.len || 4, amp = o.amp || 1.0, per = o.period || 2.6, ph = o.phase || 0, yaw = o.yaw || 0;
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y, z, qAxis(0, 1, 0, yaw));
    const lr = o.r || 0.55, ll = o.logLen || 2.2;
    this.pw.createCollider(R.ColliderDesc.cylinder(ll / 2, lr).setTranslation(0, -len, 0).setRotation(qAxis(0, 0, 1, Math.PI / 2)).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(); const log = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr, ll, 18), this.M.get(o.mat || 'wood')); log.rotation.z = Math.PI / 2; log.position.y = -len; g.add(log);
    if (o.mat === 'brass') { for (const s of [-1, 1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(lr * 1.05, 16, 10), this.M.get('brass')); cap.position.set(s * ll / 2, -len, 0); g.add(cap); } const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len, 8), this.M.get('brass')); rod.position.y = -len / 2; g.add(rod); }
    else for (const s of [-1, 1]) { const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 6), this.M.get('rope')); rope.position.set(s * ll * 0.35, -len / 2, 0); g.add(rope); }
    this.shadow(g); const tr = this.track(b, g, { meta: { nograb: true } });
    const d = { kind: 'pendulum', tr, step: () => { const a = Math.sin(this.time * Math.PI * 2 / per + ph) * amp; b.setNextKinematicRotation(qMul(qAxis(0, 1, 0, yaw), qAxis(1, 0, 0, a))); } };
    this.devices.push(d); return d;
  }
  seesaw(x, y, z, len, w, alongX = false, o = {}) {
    const b = this.body(R.RigidBodyDesc.dynamic().setAngularDamping(1.2).setCcdEnabled(true), x, y, z);
    const hx = alongX ? len / 2 : w / 2, hz = alongX ? w / 2 : len / 2;
    this.pw.createCollider(R.ColliderDesc.cuboid(hx, 0.12, hz).setDensity(o.density || 30).setFriction(0.9).setCollisionGroups(G_WORLD), b);
    const ax = alongX ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
    const j = this.pw.createImpulseJoint(R.JointData.revolute({ x, y, z }, { x: 0, y: 0, z: 0 }, ax), this.ground, b, true); j.setLimits(-(o.limit || 0.32), o.limit || 0.32);
    const m = new THREE.Mesh(boxUV(hx * 2, 0.24, hz * 2, 1.5), this.M.get('wood')); this.shadow(m);
    const piv = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.6, 1.0, 3), this.M.get('stoneplain')); piv.rotation.set(0, alongX ? 0 : Math.PI / 2, 0); piv.position.set(x, y - 0.62, z); this.shadow(piv); this.root.add(piv);
    if (o.tilt) b.setRotation(qAxis(ax.x, ax.y, ax.z, o.tilt), true);
    return this.track(b, m, { respawn: false });
  }
  pulley(A, Bp, size, travel, o = {}) {
    const ratio = o.ratio || 4;
    const mk = (p, col) => { const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), p[0], p[1] - 0.15, p[2]); this.pw.createCollider(R.ColliderDesc.cuboid(size / 2, 0.15, size / 2).setFriction(1).setCollisionGroups(G_WORLD), b); const m = new THREE.Mesh(boxUV(size, 0.3, size, 1.5), this.M.get('wood')); const rim = new THREE.Mesh(rbox(size * 1.02, 0.12, size * 1.02, 0.04), this.M.get(col)); rim.position.y = -0.1; m.add(rim); this.shadow(m); return { b, tr: this.track(b, m) }; };
    const pa = mk(A, 'green'), pb = mk(Bp, 'orange');
    const ropes = [];
    for (const [p, top] of [[A, A[1] + travel + 2.2], [Bp, A[1] + travel + 2.2]]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.1, 8, 20), this.M.get('metal')); wheel.position.set(p[0], top, p[2]); wheel.rotation.y = Math.PI / 2; this.shadow(wheel); this.root.add(wheel);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6).translate(0, -0.5, 0), this.M.get('rope')); rope.position.set(p[0], top, p[2]); rope.userData.noBatch = true; this.root.add(rope); ropes.push({ rope, top });
    }
    const beamL = Math.hypot(A[0] - Bp[0], A[2] - Bp[2]);
    const beam = new THREE.Mesh(rbox(0.3, 0.3, beamL + 0.8, 0.06), this.M.get('darkwood')); beam.position.set((A[0] + Bp[0]) / 2, A[1] + travel + 2.6, (A[2] + Bp[2]) / 2); beam.rotation.y = Math.atan2(Bp[0] - A[0], Bp[2] - A[2]); this.shadow(beam); this.root.add(beam);
    const d = { kind: 'pulley', h: 0, v: 0, tr: [pa.tr, pb.tr],
      step: (dt) => {
        const yA = A[1] + d.h, yB = Bp[1] - d.h / ratio;
        const mA = this.massOn(A[0], yA + 0.4, A[2], size * 0.45, 0.4, size * 0.45), mB = this.massOn(Bp[0], yB + 0.4, Bp[2], size * 0.45, 0.4, size * 0.45);
        const f = (mB * ratio - mA - 4) / (mA + mB * ratio + 60);
        d.v += f * 22 * dt; d.v *= Math.pow(0.4, dt); d.v = clamp(d.v, -2.4, 2.4); d.h += d.v * dt;
        if (d.h < 0) { d.h = 0; d.v = Math.max(0, d.v); } if (d.h > travel) { d.h = travel; d.v = Math.min(0, d.v); }
        pa.b.setNextKinematicTranslation({ x: A[0], y: A[1] + d.h - 0.15, z: A[2] }); pb.b.setNextKinematicTranslation({ x: Bp[0], y: Bp[1] - d.h / ratio - 0.15, z: Bp[2] });
      },
      visual: () => { ropes.forEach((r, i) => { const y = (i ? pb : pa).tr.mesh.position.y; r.rope.scale.y = Math.max(0.1, r.top - y - 0.15); }); } };
    this.devices.push(d); return d;
  }
  conveyor(x, y, z, w, len, yaw, speed) {
    const q = qAxis(0, 1, 0, yaw);
    const c = this.staticCol(R.ColliderDesc.cuboid(w / 2, 0.15, len / 2).setFriction(0.9), x, y - 0.15, z, q);
    const dir = new V3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(speed); this.surface.set(c.handle, dir);
    const t = new THREE.CanvasTexture((() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#3d434f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#f2c94c'; g.beginPath(); g.moveTo(10, 44); g.lineTo(32, 20); g.lineTo(54, 44); g.lineTo(44, 44); g.lineTo(32, 31); g.lineTo(20, 44); g.fill(); return cv; })());
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(w / 1.2)), len / 1.2); t.colorSpace = THREE.SRGBColorSpace; t.userData.perLevel = true;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, len), [this.M.get('belt'), this.M.get('belt'), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }), this.M.get('belt'), this.M.get('belt'), this.M.get('belt')]);
    m.position.set(x, y - 0.15, z); m.rotation.y = yaw; this.shadow(m); this.root.add(m);
    for (const s of [-1, 1]) { const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, w + 0.1, 12), this.M.get('metal')); roller.rotation.z = Math.PI / 2; roller.position.set(0, -0.05, s * len / 2); m.add(roller); }
    this.anim.push((tm) => { t.offset.y = -tm * speed / 1.2; });
    const d = { kind: 'conveyor', step: (dt) => { const bs = this.bodiesIn(x, y + 0.3, z, Math.abs(Math.cos(yaw)) * w / 2 + Math.abs(Math.sin(yaw)) * len / 2, 0.3, Math.abs(Math.sin(yaw)) * w / 2 + Math.abs(Math.cos(yaw)) * len / 2); for (const b of bs) { if (this.isPlayerPart(b)) continue; const v = b.linvel(), m = b.mass(); let dx = dir.x - v.x, dz = dir.z - v.z; const l = Math.hypot(dx, dz), lim = 10 * dt; if (l > lim) { dx *= lim / l; dz *= lim / l; } b.applyImpulse({ x: dx * m, y: 0, z: dz * m }, true); } } };
    this.devices.push(d); return d;
  }
  fan(x, y, z, r, height, o = {}) {
    const power = o.power || 31;
    const base = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 10, 40), this.M.get('metal')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.25; base.add(ring);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.4, 36, 1, true), this.M.get('fan')); housing.position.y = 0.05; base.add(housing);
    const grate = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.04, 36), new THREE.MeshStandardMaterial({ color: '#58606c', roughness: 0.5, metalness: 0.5 })); grate.position.y = -0.1; base.add(grate);
    const blades = new THREE.Group(); for (let i = 0; i < 5; i++) { const bl = new THREE.Mesh(rbox(r * 0.85, 0.04, 0.32, 0.02), this.M.get('fan')); bl.position.x = r * 0.45; bl.rotation.x = 0.4; const piv = new THREE.Group(); piv.rotation.y = i / 5 * Math.PI * 2; piv.add(bl); blades.add(piv); } blades.position.y = 0.0; base.add(blades);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), this.M.get('red')); cap.position.y = 0.05; base.add(cap);
    this.shadow(base); base.userData.noBatch = true; this.add(base, x, y, z);
    this.staticCol(R.ColliderDesc.cylinder(0.12, r * 0.98).setFriction(0.9), x, y - 0.12, z);
    this.anim.push((t, dt) => { blades.rotation.y += dt * 18; if (Math.random() < dt * 14) this.gfx.fx.emit({ p: new V3(x + (Math.random() - 0.5) * r * 1.4, y + 0.3, z + (Math.random() - 0.5) * r * 1.4), v: new V3(0, 7 + Math.random() * 4, 0), life: height / 9, size: 0.05, col: '#ffffff', drag: 0.2 }); });
    const H = y + height * (o.hover || 0.62);
    const d = { kind: 'fan', step: (dt) => { for (const b of this.bodiesIn(x, y + height / 2, z, r * 0.8, height / 2, r * 0.8)) { const p = b.translation(); if (Math.hypot(p.x - x, p.z - z) > r) continue; const v = b.linvel(); const vt = clamp((H - p.y) * 2.4, -3.5, 6.5); let vy = v.y + (vt - v.y) * Math.min(1, 5 * dt) - GRAV * dt * b.gravityScale(); b.setLinvel({ x: v.x * 0.995, y: vy, z: v.z * 0.995 }, true); } } };
    this.devices.push(d); return d;
  }
  ropeBridge(p1, p2, w, n, o = {}) {
    const a = new V3(...p1), c = new V3(...p2), dir = c.clone().sub(a); const L = dir.length(); dir.normalize();
    const yaw = Math.atan2(dir.x, dir.z), q = qAxis(0, 1, 0, yaw), seg = L * (o.slack || 1.03) / n, planks = [];
    const mat = this.M.get('wood');
    for (let i = 0; i < n; i++) {
      const p = a.clone().addScaledVector(dir, L * (i + 0.5) / n);
      const b = this.body(R.RigidBodyDesc.dynamic().setAngularDamping(1).setLinearDamping(0.3).setCcdEnabled(true), p.x, p.y, p.z, q);
      this.pw.createCollider(R.ColliderDesc.cuboid(w / 2, 0.08, seg / 2 * 0.9).setDensity(60).setFriction(1).setCollisionGroups(G_WORLD), b);
      const m = new THREE.Mesh(boxUV(w, 0.16, seg * 0.9, 1.2), mat); this.shadow(m); planks.push(this.track(b, m, { respawn: false }));
    }
    const J = (b1, a1, b2, a2) => this.pw.createImpulseJoint(R.JointData.spherical(a1, a2), b1, b2, true);
    const wa = (s, end) => { const r = new V3(Math.cos(yaw) * s, 0, -Math.sin(yaw) * s); return end.clone().add(r); };
    for (const s of [-w / 2 * 0.9, w / 2 * 0.9]) {
      const e1 = wa(s, a), e2 = wa(s, c);
      J(this.ground, { x: e1.x, y: e1.y, z: e1.z }, planks[0].body, { x: s, y: 0, z: -seg / 2 });
      for (let i = 0; i < n - 1; i++) J(planks[i].body, { x: s, y: 0, z: seg / 2 }, planks[i + 1].body, { x: s, y: 0, z: -seg / 2 });
      J(planks[n - 1].body, { x: s, y: 0, z: seg / 2 }, this.ground, { x: e2.x, y: e2.y, z: e2.z });
    }
    // posts + side ropes
    for (const end of [a, c]) for (const s of [-1, 1]) { const pp = wa(s * (w / 2 + 0.15), end); const post = new THREE.Mesh(rbox(0.2, 1.4, 0.2, 0.05), this.M.get('darkwood')); post.position.set(pp.x, pp.y + 0.6, pp.z); this.shadow(post); this.root.add(post); }
    const ropeMat = this.M.get('rope'), segs = [];
    for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 5).translate(0, 0.5, 0).rotateX(Math.PI / 2), ropeMat); r.userData.noBatch = true; this.root.add(r); segs.push({ r, s, i }); }
    const tmp = new V3(), tmp2 = new V3();
    const pt = (i, s, out) => { if (i === 0) return out.copy(wa(s * (w / 2), a)).setY(a.y + 0.9); if (i === n + 0) return out.copy(wa(s * (w / 2), c)).setY(c.y + 0.9); const pl = planks[i - 1].mesh; out.set(s * w / 2, 0.85, seg / 2).applyQuaternion(pl.quaternion).add(pl.position); return out; };
    this.ropesVis.push(() => { for (const g of segs) { pt(g.i, g.s, tmp); pt(Math.min(n, g.i + 1), g.s, tmp2); if (g.i === n) { tmp.copy(wa(g.s * (w / 2), c)).setY(c.y + 0.9); tmp2.copy(tmp); } g.r.position.copy(tmp); const l = tmp.distanceTo(tmp2); g.r.scale.set(1, 1, Math.max(0.01, l)); if (l > 0.001) g.r.lookAt(tmp2); } });
    return planks;
  }
  catapult(x, y, z, yaw, sig, o = {}) {
    const T = o.time || 1.5, target = new V3(...o.target), delay = o.delay ?? 2.4;
    const q0 = qAxis(0, 1, 0, yaw), fwd = new V3(Math.sin(yaw), 0, Math.cos(yaw));
    // frame
    for (const s of [-1, 1]) { const px = x + Math.cos(yaw) * s * 1.3, pz = z - Math.sin(yaw) * s * 1.3; this.block(px, y + 0.9, pz, 0.35, 1.8, 0.35, { mat: 'darkwood' }); }
    // arm (kinematic): pivot at y+1.4, bucket toward -fwd at rest
    const piv = { x, y: y + 1.3, z };
    const REST = -0.345;
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), piv.x, piv.y, piv.z, qMul(q0, qAxis(1, 0, 0, REST)));
    const cols = [];
    cols.push(this.pw.createCollider(R.ColliderDesc.cuboid(0.25, 0.12, 1.25).setTranslation(0, 0, -1.25).setCollisionGroups(G_WORLD), b));
    const g = new THREE.Group(); const arm = new THREE.Mesh(boxUV(0.5, 0.24, 4.0, 1.5), this.M.get('darkwood')); arm.position.z = -1.6; g.add(arm);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.9, 0.5, 20, 1, true), new THREE.MeshStandardMaterial({ map: tex('wood'), side: THREE.DoubleSide, roughness: 0.8 })); bucket.position.set(0, 0.25, -3.4); g.add(bucket);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.8, 12), this.M.get('metal')); axle.rotation.z = Math.PI / 2; g.add(axle);
    this.shadow(g); const tr = this.track(b, g, { meta: { nograb: true } });
    // bucket floor is static at rest so players can stand
    const bucketPos = new V3(x, y, z).addScaledVector(fwd, -3.4);
    const floor = this.staticCol(R.ColliderDesc.cylinder(0.1, 1.0), bucketPos.x, y + 0.1, bucketPos.z);
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.2, 24), this.M.get('wood')); bm.position.set(bucketPos.x, y + 0.1, bucketPos.z); this.shadow(bm); this.root.add(bm);
    const d = { kind: 'catapult', st: 'idle', t: 0, last: 0, tr,
      step: (dt) => {
        const on = this.sig(sig) >= 0.5;
        if (d.st === 'idle' && on && !d.last) { d.st = 'arm'; d.t = 0; this.ev('arm', piv); }
        d.last = on;
        if (d.st === 'arm') { d.t += dt; if (Math.floor(d.t * 2) > Math.floor((d.t - dt) * 2)) this.ev('tick', piv); if (d.t >= delay) { d.st = 'fire'; d.t = 0; this.fire(bucketPos, y, target, T); cols.forEach(c => c.setCollisionGroups(0)); } }
        let k = 0;
        if (d.st === 'fire') { d.t += dt; k = Math.min(1, d.t / 0.18); if (d.t > 0.5) { d.st = 'back'; d.t = 0; } }
        else if (d.st === 'back') { d.t += dt; k = 1 - Math.min(1, d.t / 1.6); if (d.t >= 1.6) { d.st = 'idle'; cols.forEach(c => c.setCollisionGroups(G_WORLD)); } }
        b.setNextKinematicRotation(qMul(q0, qAxis(1, 0, 0, REST + (1.5 - REST) * k)));
      } };
    this.devices.push(d); return d;
  }
  fire(bp, y, target, T) {
    const bs = this.bodiesIn(bp.x, y + 1.0, bp.z, 1.1, 0.9, 1.1);
    for (const b of bs) {
      const p = b.translation(); const vx = (target.x - p.x) / T, vz = (target.z - p.z) / T, vy = (target.y - p.y - 0.5 * GRAV * T * T) / T;
      b.setLinvel({ x: vx, y: vy, z: vz }, true);
      const pl = this.players.find(q => q.body.handle === b.handle); if (pl) { pl.launched = T + 0.1; pl.hands.forEach(h => h.setLinvel({ x: vx, y: vy, z: vz }, true)); this.ev('whee', p, pl.slot); }
    }
    this.ev('launch', bp);
  }
  /* ---------- storm pass: action devices ---------- */
  // stone slab that shakes, then drops away a moment after someone stands on it, and comes back later
  crumble(x, y, z, w = 2.2, d = 2.2, o = {}) {
    const h = 0.45, b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y - h / 2, z);
    const col = this.pw.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(1).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(); const top = new THREE.Mesh(rbox(w, h, d, 0.08), this.M.get(o.mat || 'stone')); g.add(top);
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, d * 0.8), new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, depthWrite: false })); crack.rotation.x = -Math.PI / 2; crack.position.y = h / 2 + 0.005; g.add(crack);
    const under = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.5, 1.1, 6), this.M.get('rock')); under.rotation.x = Math.PI; under.position.y = -h / 2 - 0.5; g.add(under);
    this.shadow(g); const tr = this.track(b, g, { respawn: false });
    const y0 = y - h / 2, wait = o.delay ?? 0.6;
    const dv = { kind: 'crumble', st: 'idle', t: 0, vy: 0, yy: y0, tr,
      step: (dt) => {
        if (dv.st === 'idle') { if (this.players.some(p => p.groundCol === col.handle)) { dv.st = 'shake'; dv.t = 0; this.ev('crumble', { x, y, z }, -1, 0); } b.setNextKinematicTranslation({ x, y: y0, z }); }
        else if (dv.st === 'shake') { dv.t += dt; const j = 0.05 * Math.min(1, dv.t / wait + 0.3); b.setNextKinematicTranslation({ x: x + (this.rng() - 0.5) * j, y: y0 + (this.rng() - 0.5) * j, z: z + (this.rng() - 0.5) * j }); if (dv.t > wait) { dv.st = 'fall'; dv.t = 0; dv.vy = 0; dv.yy = y0; this.ev('crumble', { x, y, z }, -1, 1); } }
        else if (dv.st === 'fall') { dv.t += dt; dv.vy += GRAV * 0.8 * dt; dv.yy += dv.vy * dt; b.setNextKinematicTranslation({ x, y: dv.yy, z }); if (dv.t > 1.4) { dv.st = 'gone'; dv.t = 0; col.setEnabled(false); b.setNextKinematicTranslation({ x, y: y0 - 80, z }); } }
        else if (dv.st === 'gone') { dv.t += dt; if (dv.t > (o.back ?? 3.5) && !this.players.some(p => Math.abs(p.cur.p.x - x) < w / 2 + 0.6 && Math.abs(p.cur.p.z - z) < d / 2 + 0.6 && Math.abs(p.cur.p.y - y) < 2)) { col.setEnabled(true); dv.st = 'idle'; b.setNextKinematicTranslation({ x, y: y0, z }); this.ev('poof', { x, y, z }); } }
      } };
    this.devices.push(dv); return dv;
  }
  // thunder strikes: a warning ring appears under a player, then lightning hits it
  storm(o = {}) {
    const every = o.every || 1.9, warn = o.warn || 1.15, rad = o.r || 1.7, strikes = [];
    const d = { kind: 'storm', t: 2, strikes,
      step: (dt) => {
        d.t -= dt;
        for (let i = strikes.length - 1; i >= 0; i--) { const s = strikes[i]; s.t -= dt; if (s.t <= 0) { strikes.splice(i, 1); this.zap(s.p, rad); } }
        if (d.t > 0) return;
        d.t = every * (0.7 + this.rng() * 0.6);
        if (this.finished || (o.off && this.sig(o.off) >= 0.5)) return;
        const cand = this.players.filter(p => p.flop <= 0 && !p.grab.some(g => g && g.fixed) && !this.checkpoints.some(c => Math.hypot(p.cur.p.x - c.x, p.cur.p.z - c.z) < 3.5 && Math.abs(p.cur.p.y - c.y) < 3) && o.zones.some(z => p.cur.p.x > z[0] && p.cur.p.x < z[2] && p.cur.p.z > z[1] && p.cur.p.z < z[3] && p.cur.p.y > (z[4] ?? -9) && p.cur.p.y < (z[5] ?? 99)));
        if (!cand.length) return;
        const p = cand[Math.floor(this.rng() * cand.length)], v = p.vel;
        const tx = p.cur.p.x + v.x * 0.8 + (this.rng() - 0.5) * 2.4, tz = p.cur.p.z + v.z * 0.8 + (this.rng() - 0.5) * 2.4;
        const hit = this.pw.castRay(new R.Ray({ x: tx, y: p.cur.p.y + 5, z: tz }, { x: 0, y: -1, z: 0 }), 12, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, c => { const bb = c.parent(); return !bb || bb.isFixed() || bb.isKinematic(); });
        if (!hit) return;
        const gp = { x: r3(tx), y: r3(p.cur.p.y + 5 - hit.timeOfImpact), z: r3(tz) }; strikes.push({ p: gp, t: warn }); this.ev('warn', gp, -1, warn);
      } };
    this.devices.push(d); return d;
  }
  zap(p, rad = 1.7) {
    this.ev('zap', p, -1);
    for (const pl of this.players) {
      const dx = pl.cur.p.x - p.x, dz = pl.cur.p.z - p.z, dd = Math.hypot(dx, dz);
      if (dd < rad && Math.abs(pl.cur.p.y - p.y) < 2.6) { const k = 1 - dd / rad * 0.5, nx = dd > 0.05 ? dx / dd : 1, nz = dd > 0.05 ? dz / dd : 0; pl.releaseAll(); pl.body.setLinvel({ x: nx * 6.5 * k, y: 6 * k + 2, z: nz * 6.5 * k }, true); pl.startFlop(1.3); pl.stats.zaps++; this.ev('scream', pl.cur.p, pl.slot); }
    }
    for (const b of this.bodiesIn(p.x, p.y + 0.8, p.z, rad, 1, rad)) if (!this.isPlayerPart(b)) b.applyImpulse({ x: 0, y: b.mass() * 5, z: 0 }, true);
  }
  // a huge rock that waits behind a ledge and rolls after the players once someone crosses the trigger line
  boulder(x, y, z, o = {}) {
    const r = o.r || 1.6, home = { x, y: y + r, z }, trig = o.trigger, push = o.push || [0, 0, 4], vmax = o.max || 5.4;
    const b = this.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.02).setAngularDamping(0.05).setCcdEnabled(true), home.x, home.y, home.z);
    this.pw.createCollider(R.ColliderDesc.ball(r).setDensity(o.density || 30).setFriction(1).setRestitution(0.05).setCollisionGroups(G_WORLD), b);
    const geo = new THREE.IcosahedronGeometry(r, 3), pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) { const v = new V3(pa.getX(i), pa.getY(i), pa.getZ(i)); const n = 1 + Math.sin(v.x * 3.1) * Math.cos(v.z * 2.7) * 0.05 + Math.sin(v.y * 4.3 + v.x) * 0.04; v.multiplyScalar(n); pa.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, o.snow ? new THREE.MeshStandardMaterial({ color: '#f4f8fc', roughness: 0.95, normalMap: texN('stone', 6), normalScale: new THREE.Vector2(0.35, 0.35) }) : new THREE.MeshStandardMaterial({ map: this.M.get('stone').map, normalMap: texN('stone', 6), roughness: 0.9, color: '#b9b0a4', flatShading: false }));
    const tr = this.track(b, m, { respawn: false, meta: { nograb: true } });
    b.setEnabled(false);
    const hitCD = new Map();
    const d = { kind: 'boulder', st: 'armed', t: 0, tr,
      park: () => { b.setEnabled(false); b.setTranslation(home, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); tr.cur.p.set(home.x, home.y, home.z); tr.prev.p.copy(tr.cur.p); d.st = 'armed'; d.t = 0; },
      step: (dt) => {
        if (d.st === 'armed') {
          if (this.players.some(p => p.cur.p.x > trig[0] && p.cur.p.x < trig[2] && p.cur.p.z > trig[1] && p.cur.p.z < trig[3] && p.cur.p.y > (trig[4] ?? -9))) { d.st = 'roll'; d.t = 0; b.setEnabled(true); b.setLinvel({ x: push[0], y: push[1], z: push[2] }, true); b.wakeUp(); this.ev('rumble', home, -1); this.ev('run', home, -1); }
          return;
        }
        d.t += dt; const p = b.translation(), v = b.linvel(), hs = Math.hypot(v.x, v.z);
        if (hs > vmax) b.setLinvel({ x: v.x * vmax / hs, y: v.y, z: v.z * vmax / hs }, true);
        for (const pl of this.players) {
          const dx = pl.cur.p.x - p.x, dy = pl.cur.p.y - p.y, dz = pl.cur.p.z - p.z, dd = Math.hypot(dx, dy, dz);
          if (dd < r + 0.55 && (hitCD.get(pl) || 0) < this.time) { hitCD.set(pl, this.time + 1); const hl = Math.hypot(dx, dz) || 1; pl.releaseAll(); pl.body.setLinvel({ x: v.x * 1.3 + dx / hl * 3, y: 6.5, z: v.z * 1.3 + dz / hl * 3 }, true); pl.startFlop(1.6); this.ev('bonk', pl.cur.p, pl.slot); }
        }
        if (p.y < this.killY || d.t > (o.life || 30)) { this.ev('poof', p); d.park(); }
      } };
    this.devices.push(d); return d;
  }
  /* ---------- the chase monster: follows a path (by z) behind the slowest player and catches stragglers ---------- */
  monster(o) {
    const P = o.path.map(p => new V3(p[0], p[1], p[2]));
    const at = z => { if (z <= P[0].z) return P[0].clone(); for (let i = 1; i < P.length; i++) if (z <= P[i].z) { const a = P[i - 1], b = P[i]; return a.clone().lerp(b, (z - a.z) / ((b.z - a.z) || 1)); } return P[P.length - 1].clone(); };
    const H = o.h ?? 2.45, s0 = o.start ?? P[0].z, end = o.end ?? P[P.length - 1].z, p0 = at(s0);
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), p0.x, p0.y + H, p0.z);
    this.pw.createCollider(R.ColliderDesc.ball(o.r || 2.0).setFriction(0.4).setCollisionGroups(G_WORLD), b);
    const mesh = monsterMesh(o.color); mesh.userData.noBatch = true;
    const tr = this.track(b, mesh, { respawn: false, meta: { nograb: true } });
    const st = this.monsterObj = { s: s0, awake: false, wait: 0, fallT: 0, cd: new Map(), tr, body: b, mesh, at, roarVis: 0, last: mesh.position.clone(), spd: 0, phase: 0, moved: false };
    this.devices.push({ kind: 'monster', step: (dt) => {
      const alive = this.players.filter(p => !p.seat);
      if (!st.awake) { if (alive.some(p => p.cur.p.z > o.wake)) { st.awake = true; st.wait = 1.7; this.ev('roar', b.translation(), -1, 1); } }
      else if (this.finished) st.fallT += dt;
      else if (st.wait > 0) st.wait -= dt;
      else {
        let rear = Infinity; for (const p of alive) rear = Math.min(rear, p.cur.p.z);
        if (rear === Infinity) rear = st.s + 8;
        const gap = rear - st.s;
        if (gap < -4) { st.s = Math.max(s0, rear - (o.back || 15)); st.wait = 1.4; const q = at(st.s); this.ev('dig', { x: q.x, y: q.y + 1, z: q.z }, -1); }
        else st.s = Math.min(end, st.s + (gap > 16 ? o.fast || 7.4 : gap < 6 ? o.slow || 3.9 : o.speed || 4.5) * dt);
        const t = b.translation();
        for (const p of alive) { const q = p.cur.p, d = Math.hypot(q.x - t.x, (q.y - t.y) * 0.75, q.z - t.z); if (d < (o.catchR || 3.15) && (st.cd.get(p) || 0) < this.time) { st.cd.set(p, this.time + 2.5); this.ev('caught', q, p.slot); this.respawnPlayer(p); } }
      }
      const pos = at(st.s), ah = at(st.s + 2.5), yaw = Math.atan2(ah.x - pos.x, (ah.z - pos.z) || 1e-3);
      let y = pos.y + H, z = pos.z;
      if (st.fallT > 0) { z += Math.min(st.fallT, 1) * 2.5; y -= st.fallT * st.fallT * 7; }
      if (y > this.killY - 20) { b.setNextKinematicTranslation({ x: pos.x, y, z }); b.setNextKinematicRotation(qAxis(0, 1, 0, yaw)); }
    } });
    // looks: runs, stomps, roars, snores, eyes follow the nearest player (host and clients alike)
    const _t = new V3();
    this.anim.push((t, dt) => {
      if (!dt) return; const m = mesh, u = m.userData, d = m.position.distanceTo(st.last); st.last.copy(m.position);
      st.spd += (Math.min(d / dt, 9) - st.spd) * Math.min(1, dt * 5); if (st.spd > 0.8) st.moved = true; st.roarVis = Math.max(0, st.roarVis - dt);
      const run = st.spd > 0.8, roar = st.roarVis > 0, sleep = !st.moved && !roar, prev = Math.sin(st.phase);
      st.phase += dt * (run ? 2 + st.spd * 0.85 : 1.2); const ph = st.phase;
      u.root.position.y = run ? Math.abs(Math.sin(ph)) * 0.28 : sleep ? Math.sin(t * 1.3) * 0.07 : 0;
      u.root.rotation.set(run ? 0.14 : sleep ? 0.22 : roar ? -0.12 : 0, 0, run ? Math.sin(ph) * 0.08 : 0);
      for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, a = u.arms[i]; a.rotation.x = roar ? -2.3 + Math.sin(t * 20 + i) * 0.1 : run ? Math.sin(ph) * 0.95 * s - 0.3 : sleep ? 0.25 : Math.sin(t * 2 + i) * 0.15; a.rotation.z = (i ? 1 : -1) * (roar ? -0.55 : 0.22) * -1; u.legs[i].rotation.x = run ? Math.sin(ph + i * Math.PI) * 0.7 : 0; }
      u.jaw.rotation.x = roar ? 0.8 + Math.sin(t * 32) * 0.06 : run ? 0.3 + Math.sin(ph * 2) * 0.15 : sleep ? 0.04 : 0.18;
      u.eyes.forEach(e => { e.scale.y = sleep ? 0.14 : roar ? 1.25 : 1.1; }); u.lids.forEach(l => { l.visible = sleep; });
      let best = null, bd = 1e9; for (const v of this.views.values()) { const q = v.root.position, dd = q.distanceToSquared(m.position); if (dd < bd) { bd = dd; best = q; } }
      u.pupils.forEach(pu => { pu.visible = !sleep; if (best) { _t.copy(best); m.worldToLocal(_t); _t.sub(u.root.position).normalize(); pu.position.set(pu.userData.home.x + clamp(_t.x, -1, 1) * 0.16, pu.userData.home.y + clamp(_t.y, -1, 1) * 0.12, pu.userData.home.z); } });
      const fx = this.gfx.fx;
      if (run && Math.sign(Math.sin(ph)) !== Math.sign(prev)) fx.dust(new V3(m.position.x, m.position.y - 2.5, m.position.z), 6, '#cdb894', 2, 0.18);
      if (sleep && Math.random() < dt * 1.2) fx.emit({ p: new V3(m.position.x + 0.5, m.position.y + 2.2, m.position.z + 1), v: new V3(0.3, 0.9, 0), life: 2.2, size: 0.13, col: '#ffffff', g: 0.01, drag: 0.1 });
    });
    return st;
  }
  /* ---------- a ship's deck that rolls from side to side and pitches a little; the hull and mast ride along ---------- */
  rocker(x, y, z, w, len, o = {}) {
    const h = 0.4, amp = o.amp ?? 0.15, per = o.period || 3.4, pa = o.pitch ?? 0.035, ph = o.phase || 0;
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y - h / 2, z);
    this.pw.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, len / 2).setFriction(1.3).setCollisionGroups(G_WORLD), b);
    if (o.mast !== false) this.pw.createCollider(R.ColliderDesc.cylinder(2.6, 0.22).setTranslation(0, 2.8, o.mastZ ?? 0).setCollisionGroups(G_WORLD), b);
    const g = shipMesh(this.M, w, len, { mast: o.mast !== false, mastZ: o.mastZ ?? 0, sail: o.sail, h, depth: o.depth });
    this.shadow(g); const tr = this.track(b, g, { respawn: false });
    const d = { kind: 'rocker', tr, step: () => { const t = this.time * Math.PI * 2 / per + ph; b.setNextKinematicRotation(qMul(qAxis(0, 0, 1, Math.sin(t) * amp), qAxis(1, 0, 0, Math.sin(t * 0.7 + 1) * pa))); } };
    this.devices.push(d); return d;
  }
  // a static ship (deck you can walk on) with the same hull, mast and sail
  ship(x, y, z, w, len, o = {}) {
    const h = 0.4; this.staticCol(R.ColliderDesc.cuboid(w / 2, h / 2, len / 2).setFriction(1), x, y - h / 2, z);
    if (o.mast !== false) this.staticCol(R.ColliderDesc.cylinder(2.6, 0.22), x, y + 2.6, z + (o.mastZ ?? 0));
    const g = shipMesh(this.M, w, len, { mast: o.mast !== false, mastZ: o.mastZ ?? 0, sail: o.sail, h, depth: o.depth }); this.shadow(g); g.position.set(x, y - h / 2, z); g.userData.noBatch = true; this.root.add(g); return g;
  }
  /* ---------- a kraken arm rising from the sea and sweeping across a deck ---------- */
  tentacle(x, y, z, o = {}) {
    const L = o.len || 8, amp = o.amp ?? 0.9, per = o.period || 3.2, ph = o.phase || 0, yaw0 = o.yaw || 0, hg = o.h ?? 0.75;
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y, z, qAxis(0, 1, 0, yaw0));
    this.pw.createCollider(R.ColliderDesc.capsule(L / 2 - 0.45, 0.42).setRotation(qAxis(0, 0, 1, Math.PI / 2)).setTranslation(L / 2, hg, 0).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: o.color || '#8e3fa3', roughness: 0.55 }), belly = new THREE.MeshStandardMaterial({ color: '#f0b6d8', roughness: 0.6 }), segs = [];
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.75, 4.5, 12), skin); root.position.set(0, hg - 2.1, 0); g.add(root);
    for (let i = 0; i < 12; i++) { const k = i / 11, r = 0.58 * (1 - k * 0.72), s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), skin); s.position.set(k * L, hg, 0); s.scale.set(1.35, 1, 1); g.add(s); segs.push(s);
      if (i % 2 === 0 && i < 11) { const su = new THREE.Mesh(new THREE.SphereGeometry(r * 0.32, 8, 6), belly); su.position.set(0, -r * 0.75, 0); s.add(su); } }
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    const tr = this.track(b, g, { respawn: false, meta: { nograb: true } });
    this.anim.push(t => { segs.forEach((s, i) => { s.position.y = hg + Math.sin(t * 3 + i * 0.7 + ph) * 0.12 * (i / 11) + (i > 9 ? (i - 9) * 0.25 : 0); }); });
    const d = { kind: 'tentacle', tr, step: () => b.setNextKinematicRotation(qAxis(0, 1, 0, yaw0 + Math.sin(this.time * Math.PI * 2 / per + ph) * amp)) };
    this.devices.push(d); return d;
  }
  /* ---------- rising lava: creeps up behind the climbers but never past the last flag; touch it and you're back at the flag ---------- */
  lava(o = {}) {
    const W = o.size || 200, y0 = o.y ?? -4, X = o.x || 0, Z = o.z || 0;
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), X, y0, Z);
    const mat = magma(this.gfx.quality === 'low', { scale: o.scale });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(o.w || W, o.d || W, 1, 1), mat); plane.rotation.x = -Math.PI / 2; plane.receiveShadow = false;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(o.w || W, o.d || W), new THREE.MeshBasicMaterial({ color: '#ff7a2a', transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.6;
    const grp = new THREE.Group(); grp.add(plane, glow);
    const tr = this.track(b, grp, { respawn: false, meta: { nograb: true } });
    const st = this.lavaObj = { y: y0, wait: o.wait ?? 4, started: false, tr, b };
    this.devices.push({ kind: 'lava', step: (dt) => {
      if (!st.started) { if (this.cp > 0 || this.players.some(p => p.cur.p.z > (o.startZ ?? 6) || p.cur.p.y > 2)) { st.started = true; this.ev('lavaGo', { x: X, y: st.y, z: Z }, -1); } }
      else if (st.wait > 0) st.wait -= dt;
      else if (!this.finished) {
        const cp = this.checkpoints[this.cp] || this.checkpoints[0], cap = Math.min(o.top ?? 1e9, cp.y - (o.gap ?? 1.8)), lag = cap - st.y;
        if (lag > 0) st.y = Math.min(cap, st.y + (lag > 7 ? o.fast || 1.1 : o.rate || 0.34) * dt);
      }
      for (const p of this.players) { const q = p.cur.p; if (!p.seat && q.y < st.y + 0.15 && !this.tied(p)) { this.ev('lava', { x: q.x, y: st.y, z: q.z }, p.slot); this.respawnPlayer(p); } }
      this.killY = st.y - 0.6;
      b.setNextKinematicTranslation({ x: X, y: st.y, z: Z });
    } });
    this.anim.push((t, dt) => {
      magmaTime(t); glow.material.opacity = 0.035 + Math.sin(t * 2.6) * 0.012;
      if (!dt || this.replica && !this.views.size) return;
      const ly = grp.position.y;
      for (const v of this.views.values()) { const p = v.root.position; if (p.y - ly > 30) continue; if (Math.random() < dt * 7) this.gfx.fx.emit({ p: new V3(p.x + (Math.random() - 0.5) * 22, ly + 0.05, p.z + (Math.random() - 0.5) * 22), v: new V3((Math.random() - 0.5) * 0.4, 1.4 + Math.random() * 2.2, (Math.random() - 0.5) * 0.4), life: 1.1 + Math.random() * 0.6, size: 0.12 + Math.random() * 0.12, col: Math.random() < 0.5 ? '#ffb347' : '#ff5a1a', g: -0.15, drag: 0.5 }); break; }
    });
    return st;
  }
  /* ---------- magnets: red (+) and blue (-) powers; opposite colours pull, the same colour pushes ---------- */
  magPad(x, y, z, pol, o = {}) {
    const n = new V3(...(o.n || [0, 1, 0])).normalize(), g = new THREE.Group(), col = pol > 0 ? '#ff4a5a' : '#3f8cff';
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(o.r || 0.95, (o.r || 0.95) * 1.08, 0.26, 32), this.M.get('metal')); disc.position.y = 0.13; g.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry((o.r || 0.95) * 0.78, 0.09, 10, 36), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.6, roughness: 0.3 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.27; g.add(ring);
    const bar = (w, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, h), ring.material); m.position.y = 0.27; g.add(m); };
    bar(0.6, 0.14); if (pol > 0) bar(0.14, 0.6);
    g.quaternion.setFromUnitVectors(new V3(0, 1, 0), n); this.shadow(g); this.add(g, x, y, z); g.userData.noBatch = true;
    const c = new V3(0, 0.13, 0).applyQuaternion(g.quaternion);
    this.staticCol(R.ColliderDesc.cylinder(0.13, o.r || 0.95), x + c.x, y + c.y, z + c.z, { x: g.quaternion.x, y: g.quaternion.y, z: g.quaternion.z, w: g.quaternion.w });
    const pad = { x: x + n.x * 0.27, y: y + n.y * 0.27, z: z + n.z * 0.27, nx: n.x, ny: n.y, nz: n.z, pol, range: o.range || 11, push: o.push || 5.5, lift: o.lift ?? 15, ring };
    (this.magPads || (this.magPads = [])).push(pad); this.magnetic = true;
    this.anim.push(t => { ring.material.emissiveIntensity = 1.3 + Math.sin(t * 4 + x) * 0.4; });
    return pad;
  }
  magCrate(x, y, z, pol, o = {}) {
    const s = o.s || 1, col = pol > 0 ? '#ff4a5a' : '#3f8cff';
    const b = this.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.4).setAngularDamping(1.2).setCcdEnabled(true), x, y + s / 2, z);
    this.pw.createCollider(R.ColliderDesc.roundCuboid(s / 2 - 0.05, s / 2 - 0.05, s / 2 - 0.05, 0.05).setDensity(o.density || 60).setFriction(0.7).setCollisionGroups(G_WORLD), b);
    const m = new THREE.Mesh(rbox(s, s, s, 0.08), this.M.get('metal')); const band = new THREE.Mesh(rbox(s * 1.02, s * 0.28, s * 1.02, 0.04), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, roughness: 0.35 })); m.add(band); this.shadow(m);
    const tr = this.track(b, m); (this.magObjs || (this.magObjs = [])).push({ tr, pol }); this.magnetic = true; return tr;
  }
  // a big horseshoe magnet on a post: it snaps on (and stays on) when someone of the opposite colour pulls it
  magHandle(x, y, z, yaw, pol, sig) {
    const col = pol > 0 ? '#ff4a5a' : '#3f8cff';
    const post = new THREE.Mesh(rbox(0.5, 1.6, 0.5, 0.06), this.M.get('stoneplain')); post.position.y = 0.8; this.shadow(post); this.add(post, x, y, z); this.staticCol(R.ColliderDesc.cuboid(0.25, 0.8, 0.25), x, y + 0.8, z);
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y + 2.0, z, qAxis(0, 1, 0, yaw));
    this.pw.createCollider(R.ColliderDesc.cuboid(0.55, 0.45, 0.2).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5, roughness: 0.35 });
    const u = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 12, 28, Math.PI), mat); u.rotation.z = Math.PI; g.add(u);
    for (const s of [-1, 1]) { const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 14), this.M.get('metal')); tip.position.set(s * 0.42, 0.15, 0); g.add(tip); }
    this.shadow(g); const tr = this.track(b, g, { respawn: false, meta: { nograb: true } });
    const h = { x, y: y + 2, z, pol, sig, on: false, a: 0, b, yaw };
    (this.magHandles || (this.magHandles = [])).push(h); this.magnetic = true;
    this.devices.push({ kind: 'maghandle', step: (dt) => { if (h.on) { this.setSig(sig, 1); h.a = Math.min(1, h.a + dt * 3); } const q = qAxis(0, 1, 0, yaw), r = new Q(q.x, q.y, q.z, q.w).multiply(new Q().setFromAxisAngle(new V3(1, 0, 0), -h.a * 1.2)); b.setNextKinematicRotation({ x: r.x, y: r.y, z: r.z, w: r.w }); b.setNextKinematicTranslation({ x, y: y + 2.0 + h.a * 0.3, z }); } });
    return h;
  }
  magnetStep(dt) {
    const ps = this.players, solo = ps.length === 1, G = -GRAV;
    for (const p of ps) { if (!solo) p.pol = p.slot % 2 ? -1 : 1; else if (!p.pol) p.pol = 1; const on = !!p.input.use && !p.seat && !(p.flop > 0); if (on && !p.magOn) this.ev('magon', p.cur.p, p.slot, p.pol); if (!on && p.magOn && p.magPad) { p.lastPad = p.magPad; p.lastPadT = this.time; p.magPad = null; } if (on) p.useT = (p.useT || 0) + dt; else { p.pushHold = false; if (p.magOn && solo && p.useT < 0.22) { p.pol = -p.pol; this.ev('magpol', p.cur.p, p.slot, p.pol); } p.useT = 0; } p.magOn = on; }
    for (const p of ps) {
      if (!p.magOn) continue;
      const b = p.body, m = b.mass(), P = p.cur.p, v = b.linvel();
      let best = null, bd = 1e9, push = null, pd = 1e9; const fx = Math.sin(p.facing), fz = Math.cos(p.facing);
      for (const pad of this.magPads || []) {
        const dx = pad.x - P.x, dy = pad.y - P.y, dz = pad.z - P.z, d = Math.hypot(dx, dy, dz);
        if (pad.pol === p.pol) { if (d < pad.push && d < pd) { pd = d; push = pad; } continue; }
        if (p.pushHold || d > pad.range || (pad === p.lastPad && this.time - p.lastPadT < 2.5 && p.magPad !== pad)) continue;
        const hl = Math.hypot(dx, dz) || 1, sc = d - 5 * Math.max(0, (dx * fx + dz * fz) / hl) - (pad === p.magPad ? 50 : 0);
        if (sc < bd) { bd = sc; best = pad; }
      }
      if (push && !(best && best === p.magPad)) { best = push; bd = pd; } else if (best) bd = Math.hypot(best.x - P.x, best.y - P.y, best.z - P.z);
      if (best && best.pol !== p.pol) {
        const tx = best.x + best.nx * 0.85, ty = best.y + best.ny * 0.85 - (best.ny < -0.5 ? 0.35 : 0), tz = best.z + best.nz * 0.85, ex = tx - P.x, ey = ty - P.y, ez = tz - P.z, el = Math.hypot(ex, ey, ez) || 1, sp = Math.min(12, el * 4.2), k = Math.min(1, dt * 7);
        for (const bb of [b, ...p.hands]) { const mm = bb.mass(), vv = bb.linvel(); bb.applyImpulse({ x: mm * (ex / el * sp - vv.x) * k, y: mm * ((ey / el * sp - vv.y) * k + G * dt), z: mm * (ez / el * sp - vv.z) * k }, true); }
        if (p.magPad !== best) { p.magPad = best; this.ev('magpull', best, p.slot, p.pol); }
        p.airT = 0; p.launched = Math.max(p.launched, 0.2); p.screamed = true;
      } else if (best) {
        const dx = P.x - best.x, dy = P.y - best.y, dz = P.z - best.z, d = Math.max(0.3, bd), f = 1 - d / best.push;
        let ux = dx / d * 0.12 + best.nx, uy = dy / d * 0.12 + best.ny, uz = dz / d * 0.12 + best.nz; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
        const want = best.lift * (0.75 + f * 0.25), along = v.x * ux + v.y * uy + v.z * uz;
        if (p.magPad !== best) { p.magPad = best; this.ev('magpush', best, p.slot, p.pol); const vx = v.x * 0.3 + ux * want, vy = Math.max(v.y, 0) + uy * want, vz = v.z * 0.3 + uz * want; b.setLinvel({ x: vx, y: vy, z: vz }, true); p.hands.forEach(h => h.setLinvel({ x: vx, y: vy, z: vz }, true)); p.launched = 0.7; p.pushHold = true; p.jumpCD = 0.4; p.ground = false; p.coyote = 0; }
        else if (along < want * 0.6) { const dv = Math.min(want * 0.6 - along, 25 * dt); b.applyImpulse({ x: m * ux * dv, y: m * (uy * dv + G * dt * 0.5), z: m * uz * dv }, true); }
      } else p.magPad = null;
      // the other player: opposite colours pull together (the lower one is lifted), same colours bounce apart
      for (const q of ps) {
        if (q === p || !q.magOn) continue; const Q2 = q.cur.p, dx = Q2.x - P.x, dy = Q2.y - P.y, dz = Q2.z - P.z, d = Math.hypot(dx, dy, dz); if (d > 12 || d < 0.9) continue;
        if (q.pol !== p.pol) { const lower = P.y < Q2.y - 0.3, k = lower ? 1 : (P.y > Q2.y + 0.3 ? 0.15 : 0.5), sp = Math.min(10, d * 3.5) * k, kk = Math.min(1, dt * 6); if (d > 1.5) { p.launched = Math.max(p.launched, lower ? 0.2 : 0); } if (d > 1.5) b.applyImpulse({ x: m * (dx / d * sp - v.x * k) * kk, y: m * ((dy / d * sp - v.y * k) * kk + (lower ? G * dt : 0)), z: m * (dz / d * sp - v.z * k) * kk }, true); }
        else if (d < 4) b.applyImpulse({ x: -m * dx / d * 22 * dt, y: m * 9 * dt, z: -m * dz / d * 22 * dt }, true);
      }
    }
    for (const o of this.magObjs || []) {
      const b = o.tr.body, t = b.translation(), m = b.mass(), v = b.linvel();
      for (const p of ps) {
        if (!p.magOn) continue; const P = p.cur.p, dx = P.x - t.x, dy = P.y + 0.6 - t.y, dz = P.z - t.z, d = Math.hypot(dx, dy, dz); if (d > 10) continue;
        if (o.pol !== p.pol) { const tx = P.x + Math.sin(p.facing) * 1.6 - t.x, ty = P.y + 0.45 - t.y, tz = P.z + Math.cos(p.facing) * 1.6 - t.z, td = Math.hypot(tx, ty, tz) || 1, sp = Math.min(8, td * 4), k = Math.min(1, dt * 6); b.applyImpulse({ x: m * (tx / td * sp - v.x) * k, y: m * ((ty / td * sp - v.y) * k + G * dt), z: m * (tz / td * sp - v.z) * k }, true); const av = b.angvel(); b.setAngvel({ x: av.x * 0.9, y: av.y * 0.9, z: av.z * 0.9 }, true); }
        else { const f = Math.max(0, 1 - d / 7); b.applyImpulse({ x: -m * dx / d * 30 * f * dt, y: m * 6 * f * dt, z: -m * dz / d * 30 * f * dt }, true); }
        b.wakeUp(); break;
      }
    }
    for (const h of this.magHandles || []) { if (h.on) continue; for (const p of ps) if (p.magOn && p.pol !== h.pol && Math.hypot(p.cur.p.x - h.x, p.cur.p.y - h.y, p.cur.p.z - h.z) < 4.5) { h.on = true; this.ev('handle', h, p.slot, h.pol); break; } }
  }
  /* ---------- swing hooks: hold R near one to swing from it on a rope ---------- */
  hook(x, y, z, o = {}) {
    const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#ffcf4d', metalness: 0.8, roughness: 0.25, emissive: '#7a5200', emissiveIntensity: 0.4 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 12, 30), gold); g.add(ring);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), this.M.get('metal')); chain.position.y = 1.05; g.add(chain);
    const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), this.M.get('stone')); cap.position.y = 1.85; cap.scale.set(1.3, 0.55, 1.3); g.add(cap);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.72, 32), new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); g.add(halo);
    this.shadow(g); g.userData.noBatch = true; this.add(g, x, y, z);
    const hk = { x, y, z, range: o.range || 6.8, i: (this.hooks || (this.hooks = [])).length };
    this.hooks.push(hk);
    this.anim.push(t => { ring.rotation.y = t * 1.2 + hk.i; gold.emissiveIntensity = 0.35 + 0.25 * Math.sin(t * 4 + hk.i); halo.scale.setScalar(1 + Math.sin(t * 3 + hk.i) * 0.12); });
    return hk;
  }
  nearHook(p) { let best = null, bd = 9; for (const h of this.hooks || []) { const d = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z); if (d < bd) { bd = d; best = h; } } return best ? [best.x, best.y, best.z] : null; }
  hookStep(dt) {
    for (const p of this.players) {
      const want = !!p.input.use && !p.seat && !(p.flop > 0);
      if (!want) { if (p.hook) this.unhook(p, true); p.hookWant = false; continue; }
      if (!p.hook && !p.hookWant) {
        let best = null, bd = 1e9; const P = p.cur.p, fx = Math.sin(p.facing), fz = Math.cos(p.facing);
        for (const h of this.hooks) { const dx = h.x - P.x, dz = h.z - P.z, d = Math.hypot(dx, h.y - P.y, dz); if (d > h.range || h.y < P.y + 0.3) continue; const sc = d - (dx * fx + dz * fz) * 0.35; if (sc < bd) { bd = sc; best = h; } }
        if (best) {
          const d = Math.hypot(best.x - P.x, best.y - P.y, best.z - P.z), L = clamp(d * 0.92, 1.8, best.range);
          p.releaseAll(); p.hook = { h: best, j: this.pw.createImpulseJoint(R.JointData.rope(L, { x: best.x, y: best.y, z: best.z }, { x: 0, y: 0.25, z: 0 }), this.ground, p.body, true) };
          this.ev('hook', best, p.slot, best.i);
        }
      }
      p.hookWant = true;
      if (p.hook) { const b = p.body, m = b.mass(), inp = p.input; b.applyImpulse({ x: m * (inp.mx || 0) * 12 * dt, y: 0, z: m * (inp.mz || 0) * 12 * dt }, true); p.launched = Math.max(p.launched, 0.25); p.airT = 0; p.screamed = true; }
    }
  }
  unhook(p, boost) {
    if (!p.hook) return; try { this.pw.removeImpulseJoint(p.hook.j, true); } catch (e) {}
    if (boost) { const v = p.body.linvel(); p.body.setLinvel({ x: v.x * 1.12, y: Math.max(v.y, 0) + 3.8, z: v.z * 1.12 }, true); p.launched = 0.6; this.ev('unhook', p.cur.p, p.slot); }
    p.hook = null;
  }
  /* ---------- tethered: in some levels friends are tied together in pairs by a rope ---------- */
  tetherMate(p) { if (!this.tethers) return null; for (const t of this.tethers) { if (t.a === p) return t.b; if (t.b === p) return t.a; } return null; }
  tetherStep() {
    const ps = this.players.filter(p => !p.seat).sort((a, b) => a.slot - b.slot), want = [];
    for (let i = 0; i + 1 < ps.length; i += 2) want.push([ps[i], ps[i + 1]]);
    const key = want.map(([a, b]) => a.id + '-' + b.id).join(','); if (key === this.tetherKey) return;
    for (const t of this.tethers || []) { try { this.pw.removeImpulseJoint(t.j, true); } catch (e) {} }
    this.tethers = want.map(([a, b]) => ({ a, b, j: this.pw.createImpulseJoint(R.JointData.rope(this.tetherLen, { x: 0, y: 0.15, z: 0 }, { x: 0, y: 0.15, z: 0 }), a.body, b.body, true) }));
    this.tetherKey = key; if (this.tethers.length) this.ev('tether', this.tethers[0].a.cur.p, -1, this.tethers.length);
  }
  // wave next to a friend: high five!
  highFives() {
    for (const p of this.players) {
      if (p.emote !== 1 || !(p.emoteT > 2.15) || (p.hfT || 0) > this.time) continue;
      for (const q of this.players) { if (q === p || (q.hfT || 0) > this.time) continue; const d = p.cur.p.distanceTo(q.cur.p); if (d > 1.7) continue;
        p.hfT = q.hfT = this.time + 2.5; q.emote = 1; q.emoteT = 2.2; p.cheer = q.cheer = 2.2; p.facing = Math.atan2(q.cur.p.x - p.cur.p.x, q.cur.p.z - p.cur.p.z); q.facing = p.facing + Math.PI;
        this.ev('highfive', { x: (p.cur.p.x + q.cur.p.x) / 2, y: (p.cur.p.y + q.cur.p.y) / 2 + 0.9, z: (p.cur.p.z + q.cur.p.z) / 2 }, p.slot, q.slot); break; }
    }
  }
  ropeVisuals() {
    const pool = this.ropes || (this.ropes = []); let k = 0; const get = () => pool[k] || (pool[k] = new RopeVis(this.root)), A = new V3(), Bv = new V3();
    for (const v of this.views.values()) { if (!v.towAt) continue; const r = get(); k++; A.copy(v.hands[1].position); Bv.set(...v.towAt); r.set(A, Bv, 0.02); }
    for (const [id, v] of this.views) { if (!v.hookAt) continue; const r = get(); k++; A.copy(v.hands[1].position); Bv.set(v.hookAt[0], v.hookAt[1] - 0.35, v.hookAt[2]); r.set(A, Bv, 0.05); }
    const pairs = this.tethers ? this.tethers.map(t => [t.a.id, t.b.id]) : this.tetherIds || [];
    for (const [ia, ib] of pairs) { const va = this.views.get(ia), vb = this.views.get(ib); if (!va || !vb) continue; const r = get(); k++; A.copy(va.root.position).y += 0.1; Bv.copy(vb.root.position).y += 0.1; const d = A.distanceTo(Bv); r.set(A, Bv, Math.max(0.04, ((this.tetherLen || 3.6) - d) * 0.45)); }
    for (let i = k; i < pool.length; i++) pool[i].hide();
  }
  // grab the bar and ride the cable across the gap; it returns once nobody holds it
  zipline(a, c, o = {}) {
    const A = new V3(...a), C = new V3(...c), L = A.distanceTo(C), dir = C.clone().sub(A).normalize(), yaw = Math.atan2(dir.x, dir.z);
    const ropeMat = this.M.get('rubber');
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, L + 2, 6), ropeMat); cab.position.copy(A).add(C).multiplyScalar(0.5).add(new V3(0, 0.62, 0)); cab.lookAt(C.clone().add(new V3(0, 0.62, 0))); cab.rotateX(Math.PI / 2); this.root.add(cab);
    for (const [P, yb] of [[A.clone().addScaledVector(dir, -1), o.baseA ?? A.y - 3], [C.clone().addScaledVector(dir, 1), o.baseC ?? C.y - 3]]) {
      const hgt = P.y + 1.4 - yb; this.block(P.x, yb + hgt / 2, P.z, 0.35, hgt, 0.35, { mat: 'darkwood' });
      const cap = new THREE.Mesh(rbox(1.0, 0.25, 0.5, 0.06), this.M.get('darkwood')); cap.position.set(P.x, P.y + 0.75, P.z); cap.rotation.y = yaw; this.shadow(cap); this.root.add(cap);
    }
    const hb = this.body(R.RigidBodyDesc.kinematicPositionBased(), A.x, A.y, A.z, qAxis(0, 1, 0, yaw));
    this.pw.createCollider(R.ColliderDesc.capsule(0.62, 0.075).setRotation(qAxis(0, 0, 1, Math.PI / 2)).setCollisionGroups(G_WORLD), hb);
    const g = new THREE.Group(); const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.4, 10), this.M.get('yellow')); bar.rotation.z = Math.PI / 2; g.add(bar);
    for (const s of [-1, 1]) { const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 10), this.M.get('rubber')); grip.rotation.z = Math.PI / 2; grip.position.x = s * 0.5; g.add(grip); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 5), this.M.get('metal')); st.position.set(s * 0.25, 0.31, 0); st.rotation.z = s * 0.38; g.add(st); }
    const trol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14), this.M.get('metal')); trol.rotation.z = Math.PI / 2; trol.position.y = 0.62; g.add(trol);
    this.shadow(g); const tr = this.track(hb, g, { respawn: false });
    const d = { kind: 'zip', s: 0, v: 0, st: 'wait', t: 0, tr,
      step: (dt) => {
        const riders = this.players.filter(p => p.grab.some(gg => gg && gg.body.handle === hb.handle));
        if (d.st === 'wait') { if (riders.length) { d.t += dt; if (d.t > 0.25) { d.st = 'go'; this.ev('zip', A, riders[0].slot); } } else d.t = 0; }
        else if (d.st === 'go') { d.v = Math.min(o.speed || 7, d.v + 4.2 * dt); d.s += d.v * dt; if (d.s >= L) { d.s = L; d.v = 0; d.st = 'end'; d.t = 0; } }
        else if (d.st === 'end') { if (!riders.length) { d.t += dt; if (d.t > 1.0) d.st = 'back'; } else { d.t += dt; if (d.t > 6) { riders.forEach(p => p.releaseAll()); } } }
        else if (d.st === 'back') { d.s = Math.max(0, d.s - 5 * dt); if (d.s <= 0) { d.st = 'wait'; d.t = 0; } }
        const p = A.clone().addScaledVector(dir, d.s); hb.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z });
      } };
    this.devices.push(d); return d;
  }
  // spinning padded arms at knee height: jump over them
  sweeper(x, y, z, len = 5, speed = 1.3, o = {}) {
    const arms = o.arms || 2, h = o.h ?? 0.5;
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y, z);
    this.pw.createCollider(R.ColliderDesc.cylinder(0.7, 0.4).setTranslation(0, 0.7, 0).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.4, 18), this.M.get('metal')); post.position.y = 0.7; g.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.M.get('red')); cap.position.y = 1.4; g.add(cap);
    for (let i = 0; i < arms; i++) {
      const a = i / arms * Math.PI * 2, cx = Math.cos(a), cz = -Math.sin(a);
      this.pw.createCollider(R.ColliderDesc.capsule(len / 2, 0.2).setTranslation(cx * (len / 2 + 0.4), h, cz * (len / 2 + 0.4)).setRotation(qMul(qAxis(0, 1, 0, a), qAxis(0, 0, 1, Math.PI / 2))).setFriction(0.5).setCollisionGroups(G_WORLD), b);
      const piv = new THREE.Group(); piv.rotation.y = a; g.add(piv);
      for (let k = 0; k < 5; k++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, len / 5, 14), this.M.get(k % 2 ? 'white' : 'red')); seg.rotation.z = Math.PI / 2; seg.position.set(0.4 + len / 10 + k * len / 5, h, 0); piv.add(seg); }
      const end = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), this.M.get('red')); end.position.set(len + 0.4, h, 0); piv.add(end);
    }
    this.shadow(g); const tr = this.track(b, g, { meta: { nograb: true } });
    const d = { kind: 'sweeper', a: o.phase || 0, tr, step: (dt) => { if (!o.sig || this.sig(o.sig) < 0.5) d.a += speed * dt; b.setNextKinematicRotation(qAxis(0, 1, 0, d.a)); } };
    this.devices.push(d); return d;
  }
  cylDesc(hh, r) { return R.ColliderDesc.cylinder(hh, r); }
  /* ---------- open world: terrain, vehicles, ferry ---------- */
  heightfield(T) { const c = this.staticCol(R.ColliderDesc.heightfield(T.n, T.n, T.H, { x: T.size, y: 1, z: T.size }).setFriction(0.9), T.x0 + T.size / 2, 0, T.z0 + T.size / 2); this.terrainCol = c.handle; return c; }
  car(x, y, z, yaw, o = {}) { const v = new Vehicle(this, 'car', x, y, z, yaw, o); this.vehicles.push(v); return v; }
  boat(x, y, z, yaw, o = {}) { const v = new Vehicle(this, 'boat', x, y, z, yaw, o); this.vehicles.push(v); return v; }
  heli(x, y, z, yaw, o = {}) { const v = new Vehicle(this, 'heli', x, y, z, yaw, o); this.vehicles.push(v); return v; }
  ferry(pts, stops, o = {}) { const f = new Ferry(this, pts, stops, o); this.ferries.push(f); return f; }
  collectStar(idx, p) { const o = this.stars && this.stars.find(q => q.idx === idx); if (!o || o.got) return; o.got = true; o.m.visible = false; this.ev('star', { x: o.x, y: o.y, z: o.z }, p ? p.slot : -1, idx); }
  setStars(list) { for (const o of this.stars || []) { const g = list.includes(o.idx); o.got = g; o.m.visible = !g; } }
  setGifts(list) { for (const o of this.gifts || []) { const g = list.includes(o.idx); o.got = g; o.m.visible = !g; } }
  /* ---------- car fun: whoever rides can throw water balloons, and a fast car sends anyone it hits flying ---------- */
  carFun(dt) {
    for (const v of this.vehicles) {
      const t = v.body.translation(), lv = v.body.linvel(), sp = Math.hypot(lv.x, lv.z);
      for (const p of v.seats) {
        if (!p) continue; const g = !!(p.input.gl || p.input.gr), edge = g && !p.thrHeld; p.thrHeld = g; p.throwCD = (p.throwCD || 0) - dt;
        if (!edge || p.throwCD > 0 || this.throws.length > 24) continue; p.throwCD = 0.45;
        this.toss(p, p.input.yaw ?? v.yaw(), Math.max(-0.6, Math.min(0.5, p.input.pitch || 0)), lv, v.body);
      }
      if (v.kind !== 'car' || sp < 6.5) continue;
      const yaw = v.yaw(), fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (const p of this.players) {
        if (p.seat || (p.runCD || 0) > this.time) continue; const dx = p.cur.p.x - t.x, dz = p.cur.p.z - t.z, dy = p.cur.p.y - t.y; if (Math.abs(dy) > 1.9 || Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
        const along = dx * fx + dz * fz, side = dx * fz - dz * fx; if (Math.abs(along) > 2.5 || Math.abs(side) > 1.35) continue;
        p.runCD = this.time + 1.2; if (p.releaseAll) p.releaseAll(); p.body.setLinvel({ x: lv.x * 1.15 + side * 1.5 * fz, y: 6.5 + sp * 0.18, z: lv.z * 1.15 - side * 1.5 * fx }, true); p.startFlop(2.2); p.launched = 0.5;
        this.ev('runover', p.cur.p, p.slot, v.driver ? v.driver.slot : -1); if (this.mortal && p.hurt && !p.dead && !(p.safe > 0)) { p.hp = (p.hp ?? 100) - Math.max(0, sp - 9) * (p.foe ? 13 : 6); p.hpT = 3.5; if (p.hp <= 0) p.die(lv.x / sp, lv.z / sp, v.driver, 0, 0, 0); }
      }
    }
  }
  // a water balloon: from a car window, a helicopter, or on foot in the balloon fight (vel overrides the aim, for bots)
  toss(p, yaw, pitch, base = null, car = null, vel = null) {
    if (this.throws.length > 48) return null;
    const P = p.cur.p, f = 15, b = { id: this.thid++, x: P.x + Math.sin(yaw) * 0.9, y: P.y + 0.9, z: P.z + Math.cos(yaw) * 0.9, vx: (base ? base.x : 0) + Math.sin(yaw) * f * Math.cos(pitch), vy: (base ? Math.max(0, base.y) : 0) + 4.5 - Math.sin(pitch) * f * 0.6, vz: (base ? base.z : 0) + Math.cos(yaw) * f * Math.cos(pitch), t: 0, owner: p, car };
    if (vel) { b.vx = vel[0]; b.vy = vel[1]; b.vz = vel[2]; }
    this.throws.push(b); this.ev('toss', P, p.slot, 0); return b;
  }
  stepThrows(dt) {
    const keep = [];
    for (const b of this.throws) {
      b.t += dt; const ox = b.x, oy = b.y, oz = b.z; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      let hit = null;
      for (const p of this.players) { if (p === b.owner || p.seat) continue; const q = p.cur.p; if (Math.hypot(q.x - b.x, q.z - b.z) < 0.8 && b.y > q.y - 0.8 && b.y < q.y + 1.0) { hit = p.cur.p; if (p.releaseAll) p.releaseAll(); const lv = p.body.linvel(); p.body.setLinvel({ x: lv.x + b.vx * 0.35, y: Math.max(lv.y, 3.5), z: lv.z + b.vz * 0.35 }, true); if (Math.hypot(b.vx, b.vz) > 12 && !(this.hide && this.hide.kind === 'splash')) p.startFlop(1.2); this.ev('splat', q, p.slot, 1); if (this.hide && this.hide.onHit) this.hide.onHit(b.owner, p); break; } }
      if (!hit && this.surv) hit = this.surv.balloonHit(b);
      if (!hit) { const seg = Math.hypot(b.x - ox, b.y - oy, b.z - oz) || 1e-4, rh = this.pw.castRay(new this.RAY({ x: ox, y: oy, z: oz }, { x: (b.x - ox) / seg, y: (b.y - oy) / seg, z: (b.z - oz) / seg }), seg, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, b.car, c => { const bd = c.parent(); return !(bd && this.players.some(q => q.body === bd || (q.hands && q.hands.includes(bd)))); }); if (rh) { b.x = ox + (b.x - ox) * rh.timeOfImpact / seg; b.y = oy + (b.y - oy) * rh.timeOfImpact / seg; b.z = oz + (b.z - oz) * rh.timeOfImpact / seg; hit = b; } }
      if (!hit && this.water != null && b.y < this.water) hit = b;
      if (hit) { if (hit === b) this.ev('splat', b, -1, 0); continue; }
      if (b.t < 5 && b.y > this.killY) keep.push(b);
    }
    this.throws = keep;
  }
  throwVisuals(dt) {
    const live = new Set(), C = ['#ff5f57', '#4f9dff', '#ffd04d', '#3fcf86', '#ff8ac2', '#a67cff'];
    for (const b of this.throws) {
      live.add(b.id); let m = this.thVis.get(b.id);
      if (!m) { m = new THREE.Mesh(this.thGeo || (this.thGeo = new THREE.SphereGeometry(0.22, 14, 10)), new THREE.MeshStandardMaterial({ color: C[b.id % C.length], roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.88 })); m.scale.set(1, 1.15, 1); m.castShadow = true; this.root.add(m); this.thVis.set(b.id, m); }
      if (this.isClient && b.tx != null) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= 9.8 * dt; const k = Math.min(1, dt * 12); b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k; b.z += (b.tz - b.z) * k; }
      m.position.set(b.x, b.y, b.z); m.rotation.y += dt * 3;
    }
    for (const [id, m] of this.thVis) if (!live.has(id)) { this.root.remove(m); m.material.dispose(); this.thVis.delete(id); }
  }
  extraSnap(s, full) { if (this.bond) s.bd = this.bond.pack(); if (this.lvSnap) s.lv = this.lvSnap(); if (this.party) this.partySnap(s, full); if (this.trainState) s.ts = [r3(this.trainState.s || 0), r3(this.trainState.brake || 0)]; if (this.powers) for (const p of this.players) if (p.tow) (s.tw || (s.tw = {}))[p.id] = [r3(p.tow.at.x), r3(p.tow.at.y), r3(p.tow.at.z)]; if (this.open && !this.surv) s.hs = this.hide && this.hide.snap ? this.hide.snap() : 0; if (this.throws.length) s.th = this.throws.map(b => [b.id, r3(b.x), r3(b.y), r3(b.z), r3(b.vx), r3(b.vy), r3(b.vz)]); if (full && this.stars) s.sg = this.stars.filter(o => o.got).map(o => o.idx); if (full && this.gifts) s.gg = this.gifts.filter(o => o.got).map(o => o.idx); if (full && this.golds) s.gd = this.golds.filter(o => o.got).map(o => o.idx); if (full && this.coins) s.cg = this.coins.filter(c => c.got).map(c => c.i); if (this.tethers) s.tp = this.tethers.map(t => [t.a.id, t.b.id]); if (this.surv) this.surv.snap(s, full); s.wx = WX.indexOf(this.wx); if (this.road) s.ro = this.road.open ? 1 : 0; if (this.pzl) s.pz = this.pzl.map(d => d.save()); }
  applyExtra(s) { if (this.bond) this.bond.net = s.bd || []; if (s.lv !== undefined && this.lvApply) this.lvApply(s.lv); if (this.party) this.partyApply(s); this.tows = s.tw || null; if (s.ts && this.trainState) { this.trainState.net = s.ts[0]; if (s.ts[1] && !this.trainState.brake) this.trainState.brake = s.ts[1]; } if (s.hs !== undefined) { if (s.hs) { if (!this.hide) this.hide = new HideSeekView(); this.hide.apply(s.hs); } else this.hide = null; } { const L = s.th || [], seen = new Set(); for (const [id, x, y, z, vx, vy, vz] of L) { seen.add(id); let b = this.throws.find(o => o.id === id); if (!b) { b = { id, x, y, z, vx, vy, vz }; this.throws.push(b); } Object.assign(b, { tx: x, ty: y, tz: z, vx, vy, vz }); } this.throws = this.throws.filter(b => seen.has(b.id)); } if (s.gd && this.golds) this.setGolds(s.gd); if (s.sg) this.setStars(s.sg); if (s.gg) this.setGifts(s.gg); if (s.cg) for (const i of s.cg) this.gotCoin(i); if (s.tp) this.tetherIds = s.tp; if (this.surv) this.surv.apply(s); if (s.wx != null && WX[s.wx]) this.wx = WX[s.wx]; if (this.road && s.ro != null) this.road.open = !!s.ro; if (s.pz && this.pzl) s.pz.forEach((v, i) => { if (this.pzl[i]) this.pzl[i].load(v); }); }
  /* ---------- gold coins sprinkled along the way from flag to flag (placed on solid ground only) ---------- */
  placeCoins() {
    if (this.coins || this.replica) return;
    if (!this.qpReady) { this.qpReady = true; this.pw.step(); } // ray casts only see colliders after the first physics step
    const pts = this.checkpoints.filter(Boolean).sort((a, b) => a.idx - b.idx).map(c => new V3(c.x, c.y, c.z)); const ex = this.zones.find(z => z.kind === 'gate') || this.zones.find(z => z.kind === 'exit'); if (ex) pts.push(new V3(ex.x, ex.y, ex.z));
    const list = [], fixedOnly = c => { const bb = c.parent(); return !bb || bb.isFixed(); };
    for (let k = 0; k < pts.length - 1; k++) {
      const A = pts[k], B = pts[k + 1], L = A.distanceTo(B), n = Math.floor(L / 2.4);
      for (let i = 1; i < n; i++) {
        const t = i / n, x = A.x + (B.x - A.x) * t + Math.sin(i * 1.7 + k) * 0.8, y = A.y + (B.y - A.y) * t, z = A.z + (B.z - A.z) * t;
        const hit = this.pw.castRayAndGetNormal(new R.Ray({ x, y: Math.max(A.y, B.y) + 6, z }, { x: 0, y: -1, z: 0 }), 16, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, fixedOnly);
        if (!hit || hit.normal.y < 0.75) continue; const gy = Math.max(A.y, B.y) + 6 - hit.timeOfImpact; if (Math.abs(gy - y) > 3.2) continue;
        const prev = list[list.length - 1]; if (prev && Math.hypot(prev.x - x, prev.z - z) < 1.6) continue; list.push({ x, y: gy + 1.0, z });
      }
    }
    if (!list.length) return;
    // a fat coin with a raised rim and a star on both sides
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 + Math.PI / 2, q = i % 2 ? 0.065 : 0.15; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    const geo = mergeGeometries([new THREE.CylinderGeometry(0.27, 0.27, 0.06, 26).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.27, 0.045, 7, 28), new THREE.ExtrudeGeometry(star, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05)].map(g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }));
    const mat = new THREE.MeshStandardMaterial({ color: '#ffd24d', metalness: 0.55, roughness: 0.28, emissive: '#ffa91f', emissiveIntensity: 0.42 });
    const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = true; im.userData.noBatch = true; im.frustumCulled = false; this.root.add(im);
    this.coins = list.map((c, i) => ({ ...c, i, got: false })); this.coinMesh = im; this.coinGot = 0;
    const m4 = new THREE.Matrix4(), q = new Q(), sc = new V3(), pos = new V3(), up = new V3(0, 1, 0);
    this.anim.push(t => { for (const c of this.coins) { const k = c.got ? Math.max(0, (c.fade = (c.fade ?? 1) - 0.08)) : 1; q.setFromAxisAngle(up, t * 2.6 + c.i * 0.7); sc.setScalar(k); pos.set(c.x, c.y + Math.sin(t * 2.2 + c.i) * 0.1 + (1 - k) * 1.2, c.z); m4.compose(pos, q, sc); im.setMatrixAt(c.i, m4); } im.instanceMatrix.needsUpdate = true; });
    this.devices.push({ kind: 'coins', step: () => { for (const c of this.coins) { if (c.got) continue; for (const p of this.players) { const P = p.cur.p; if (Math.abs(P.x - c.x) < 1.05 && Math.abs(P.z - c.z) < 1.05 && Math.abs(P.y - c.y) < 1.4) { this.gotCoin(c.i); this.ev('coin', c, p.slot, c.i); break; } } } } });
  }
  gotCoin(i) { const c = this.coins && this.coins[i]; if (!c || c.got) return; c.got = true; this.coinGot = (this.coinGot || 0) + 1; }
  // a soft golden light beam over the next flag (or the exit) so you always know where to go
  updateGuide(dt) {
    if (!this.guide || this.replica) return;
    if (!this.beacon) {
      const mat = bent(new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'uniform float uT,uA; varying vec2 vUv; void main(){ float a=(1.-vUv.y)*(0.55+0.45*sin(vUv.y*18.-uT*3.)); a*=smoothstep(0.,0.08,vUv.y); gl_FragColor=vec4(vec3(1.,0.82,0.42)*a*uA,1.); }' }));
      const g = new THREE.Group(), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.75, 22, 20, 1, true), mat); beam.position.y = 11; g.add(beam);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.2, 40), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
      g.userData.noBatch = true; this.root.add(g); this.beacon = { g, mat, ring, a: 0 };
    }
    const B = this.beacon; let tgt = null;
    const lim = this.road && !this.road.open ? this.road.cpStart : 1e9; for (const c of this.checkpoints) if (c && c.idx > this.cp && c.idx < lim && (!tgt || c.idx < tgt.idx)) tgt = c;
    if (!tgt) tgt = (this.road && this.road.open && this.zones.find(z => z.kind === 'gate')) || this.zones.find(z => z.kind === 'exit');
    let near = 1e9; for (const v of this.views.values()) near = Math.min(near, tgt ? v.root.position.distanceTo(new V3(tgt.x, tgt.y, tgt.z)) : 0);
    const want = tgt && !this.finished && near > 4 ? Math.min(1, (near - 4) / 6) : 0;
    B.a += (want - B.a) * Math.min(1, dt * 3); B.mat.uniforms.uA.value = B.a * 0.55; B.mat.uniforms.uT.value = this.time; B.ring.material.opacity = B.a * 0.6; B.ring.scale.setScalar(1 + Math.sin(this.time * 3) * 0.12);
    B.g.visible = B.a > 0.01; if (tgt) B.g.position.set(tgt.x, tgt.y, tgt.z);
  }
  nearVehicle(p) {
    let best = null, bd = 9;
    for (const v of this.vehicles) { const t = v.body.translation(), d = Math.hypot(t.x - p.cur.p.x, t.z - p.cur.p.z); if (d < (v.kind === 'boat' ? 3.7 : 3.3) && Math.abs(t.y - p.cur.p.y) < 2.6 && d < bd && v.freeSeat() >= 0) { best = v; bd = d; } }
    return best;
  }
  useAction(p) { if (this.party && this.partyUse(p)) return; if (this.magnetic) return; if (p.seat) { this.leaveSeat(p); return; } if (p.flop > 0) return; if (this.surv && this.surv.nearAction(p)) return; if (this.spots) { const s = this.nearSpot(p.cur.p); if (s) { this.ev('spot', s, p.slot, s.i); s.on(p); return; } } const v = this.nearVehicle(p); if (v) this.enterSeat(p, v); }
  enterSeat(p, v, want) {
    if (v.ai && this.takeCar) this.takeCar(v, p);
    const i = want != null && !v.seats[want] ? want : v.freeSeat(); if (i < 0) return;
    p.releaseAll(); for (const o of this.players) for (let k = 0; k < 2; k++) if (o.grab[k] && p.parts.has(o.grab[k].body.handle)) o.release(k);
    if (p.flop > 0) p.getUp();
    v.seats[i] = p; p.seat = { v, i }; p.swim = false; p.emote = 0;
    p.body.setEnabled(false); p.hands.forEach(h => h.setEnabled(false));
    const s = v.seatPos(i, new V3()); p.body.setTranslation({ x: s.x, y: s.y, z: s.z }, false); p.readCur(); p.savePrev();
    this.ev('enter', s, p.slot, v.kind === 'boat' ? 1 : v.kind === 'heli' ? 2 : 0);
  }
  leaveSeat(p) {
    const st = p.seat; if (!st) return; const v = st.v, i = st.i; v.seats[i] = null; p.seat = null;
    const sp = v.seatPos(i, new V3()), side = i === 0 && v.kind === 'boat' ? 1 : Math.sign(st.v.kind === 'car' ? (i & 1 ? -1 : 1) : st.v.kind !== 'boat' ? (i & 1 ? 1 : -1) : [1, -1, 1, 1][i]);
    const t = v.body.translation(), q = v.body.rotation(), rq = new Q(q.x, q.y, q.z, q.w);
    const cands = [[side * 1.7, 0.1], [-side * 1.7, 0.1], [0, 2.2]].map(([lx, ly]) => { const o = new V3(lx, ly, 0).applyQuaternion(rq); return new V3(sp.x + o.x, Math.max(sp.y + ly, sp.y + o.y), sp.z + o.z); });
    let out = cands[2];
    for (const c of cands) { let free = true; this.pw.intersectionsWithShape({ x: c.x, y: c.y, z: c.z }, ID, new R.Ball(0.45), cc => { const bb = cc.parent(); if (cc.isSensor() || (bb && (bb.handle === v.body.handle || this.isPlayerPart(bb)))) return true; free = false; return false; }); if (free) { out = c; break; } }
    p.body.setEnabled(true); p.hands.forEach(h => h.setEnabled(true));
    p.teleport(out.x, out.y, out.z);
    const lv = v.body.linvel(); p.body.setLinvel({ x: lv.x * 0.85, y: lv.y + 2.5, z: lv.z * 0.85 }, true); p.hands.forEach(h => h.setLinvel({ x: lv.x * 0.85, y: lv.y + 2.5, z: lv.z * 0.85 }, true)); p.vel.set(lv.x, lv.y + 2.5, lv.z);
    p.facing = v.yaw(); p.jumpCD = 0.3; p.useHeld = true;
    if (Math.hypot(lv.x, lv.z) > 7) p.startFlop(1.6);
    this.ev('exit', out, p.slot, v.kind === 'boat' ? 1 : v.kind === 'heli' ? 2 : 0);
  }
  isPlayerPart(b) { for (const p of this.players) if (p.parts.has(b.handle)) return true; return false; }
  checkpoint(x, y, z, idx, o = {}) {
    const w = o.w || 6, d = o.d || 6;
    const cp = { idx, x, y, z, w, d, yaw: o.yaw || 0, spark: o.spark, zx: o.zone ? o.zone[0] : x, zz: o.zone ? o.zone[1] : z, zh: o.zh || 4 };
    this.checkpoints[idx] = cp;
    if (idx > 0 && !o.hidden) {
      const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.6, 8), this.M.get('white')); pole.position.y = 1.3; g.add(pole);
      const flagMat = new THREE.MeshStandardMaterial({ color: '#b9c2cf', roughness: 0.6, side: THREE.DoubleSide });
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55, 8, 1), flagMat); flag.position.set(0.47, 2.25, 0); g.add(flag);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), this.M.get('yellow')); knob.position.y = 2.63; g.add(knob);
      this.shadow(g); g.userData.noBatch = true; const fx = o.flag ? o.flag[0] : x + w / 2 - 0.6, fz = o.flag ? o.flag[1] : z + d / 2 - 0.6; this.add(g, fx, y, fz);
      cp.flagMat = flagMat; cp.flag = flag; cp.flagPos = new V3(fx, y + 2.2, fz);
      const pos = flag.geometry.attributes.position, base = pos.array.slice();
      this.anim.push(t => { for (let i = 0; i < pos.count; i++) { const px = base[i * 3]; pos.array[i * 3 + 2] = Math.sin(t * 6 + px * 5) * 0.08 * (px + 0.45); } pos.needsUpdate = true; });
    }
    return cp;
  }
  spawnPoint(i, slot) {
    const cp = this.checkpoints[i] || this.checkpoints[0];
    const off = [[0, 0], [1.2, 0], [-1.2, 0], [0, -1.2]][slot % 4];
    const ca = Math.cos(cp.yaw), sa = Math.sin(cp.yaw);
    return { x: cp.x + off[0] * ca + off[1] * sa, y: cp.y + 1.2, z: cp.z - off[0] * sa + off[1] * ca, yaw: cp.yaw };
  }
  exit(x, y, z, o = {}) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.18, 16, 48), new THREE.MeshStandardMaterial({ color: '#fff6c8', emissive: '#ffcc55', emissiveIntensity: 2.2, roughness: 0.3 })); ring.position.y = 1.8; g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.45, 48), bent(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float t; varying vec2 vUv; void main(){ vec2 p=vUv-.5; float r=length(p)*2.; float a=atan(p.y,p.x); float s=sin(a*5.+t*3.-r*9.)*.5+.5; vec3 c=mix(vec3(1.,.82,.45),vec3(.55,.85,1.),s); float al=(1.-smoothstep(.7,1.,r))*.75+(s*.2); gl_FragColor=vec4(c*1.6,al); }' })));
    disc.position.y = 1.8; g.add(disc);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.25, 32), this.M.get('stoneplain')); base.position.y = 0.12; g.add(base);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(rbox(0.3, 0.7, 0.3, 0.06), this.M.get('stoneplain')); p.position.set(s * 1.55, 0.4, 0); g.add(p); }
    this.shadow(g); g.userData.noBatch = true; g.rotation.y = o.yaw || 0; this.add(g, x, y, z);
    const col = this.staticCol(R.ColliderDesc.cylinder(0.12, 1.8), x, y + 0.12, z);
    this.anim.push((t) => { const { x, y, z } = g.position; disc.material.uniforms.t.value = t; ring.rotation.z = t * 0.3; if (Math.random() < 0.3) this.gfx.fx.emit({ p: new V3(x + (Math.random() - 0.5) * 2.4, y + 0.6 + Math.random() * 2.4, z + (Math.random() - 0.5) * 0.6), v: new V3(0, 0.6, 0), life: 1.2, size: 0.05, col: '#fff2a8', drag: 0.5 }); });
    this.zones.push({ kind: o.kind || 'exit', x, y, z, r: 1.5, lv: o.lv, need: o.need, col }); if (o.need) this.anim.push(() => { g.visible = !!o.need(); }); (this.gateVis || (this.gateVis = [])).push(g);
    return g;
  }
  spark(x, y, z) {
    const b = this.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.2).setAngularDamping(0.5).setCcdEnabled(true), x, y + 0.35, z);
    this.pw.createCollider(R.ColliderDesc.ball(0.32).setDensity(45).setFriction(0.8).setRestitution(0.2).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(); const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 3), new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#ffc94a', emissiveIntensity: 3.2, roughness: 0.2 })); g.add(core);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffd77a', transparent: true, opacity: 0.18, depthWrite: false })); g.add(halo);
    const light = new THREE.PointLight('#ffcc66', 9, 9, 1.6); g.add(light);
    const tr = this.track(b, g, { respawn: false }); this.sparkObj = tr; tr.spark = true;
    this.anim.push(t => { halo.scale.setScalar(1 + Math.sin(t * 4) * 0.08); });
    return tr;
  }
  lantern(x, y, z) { this.zones.push({ kind: 'lantern', x, y, z, r: 1.1 }); }

  /* ---------- playground devices ---------- */
  trampoline(x, y, z, r = 1.3, power = 14, col = 'blue') {
    const g = new THREE.Group(), H = 0.58;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 10, 44), this.M.get(col)); ring.rotation.x = Math.PI / 2; ring.position.y = H; g.add(ring);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, H - 0.08, 36, 1, true), new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.8, side: THREE.DoubleSide })); skirt.position.y = (H - 0.08) / 2; g.add(skirt);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const st = new THREE.Mesh(new THREE.BoxGeometry(0.07, H - 0.1, 0.02), this.M.get(i % 2 ? 'yellow' : col)); st.position.set(Math.cos(a) * r * 1.01, (H - 0.08) / 2, Math.sin(a) * r * 1.01); st.rotation.y = -a + Math.PI / 2; g.add(st); }
    const fabric = new THREE.Mesh(new THREE.CircleGeometry(r * 0.96, 40), new THREE.MeshStandardMaterial({ color: '#2b3140', roughness: 0.55 })); fabric.rotation.x = -Math.PI / 2; fabric.position.y = H - 0.02; g.add(fabric);
    this.shadow(g); g.userData.noBatch = true; this.add(g, x, y, z);
    const c = this.staticCol(R.ColliderDesc.cylinder(H / 2, r + 0.1).setFriction(0.8), x, y + H / 2, z);
    this.bouncy.set(c.handle, power);
    const tr = { hit: 0, d: 0, v: 0 }; this.tramps.set(c.handle, tr);
    const d = { kind: 'trampoline',
      step: (dt) => {
        for (const b of this.bodiesIn(x, y + H + 0.35, z, r * 0.8, 0.3, r * 0.8)) { if (this.isPlayerPart(b)) continue; const v = b.linvel(); if (v.y < 0.5) { b.setLinvel({ x: v.x, y: power * 0.75, z: v.z }, true); tr.hit = 1; this.ev('boing', b.translation(), 0, 0.6); } }
      },
      visual: () => { if (tr.hit) { tr.v -= 9 * tr.hit; tr.hit = 0; } tr.v += (-tr.d * 220 - tr.v * 10) * (1 / 60); tr.d += tr.v * (1 / 60); fabric.position.y = H - 0.02 + Math.max(-0.35, Math.min(0.15, tr.d)); } };
    this.devices.push(d); return d;
  }
  // stand on the glowing pad: the cannon swallows you and fires you at the target
  cannon(x, y, z, target, o = {}) {
    const T = o.time || 1.7, tgt = new V3(...target), delay = o.delay ?? 1.0;
    const dir = new V3(tgt.x - x, 0, tgt.z - z).normalize(), yaw = Math.atan2(dir.x, dir.z), tilt = o.tilt ?? 0.75;
    const g = new THREE.Group();
    const base = new THREE.Mesh(rbox(2.2, 0.9, 2.6, 0.12), this.M.get('darkwood')); base.position.y = 0.45; g.add(base);
    for (const s of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.22, 24), this.M.get('wood')); wh.rotation.z = Math.PI / 2; wh.position.set(s * 1.2, 0.75, 0.2); g.add(wh); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 12), this.M.get('metal')); hub.rotation.z = Math.PI / 2; hub.position.copy(wh.position); g.add(hub); }
    const barrelG = new THREE.Group(); barrelG.position.set(0, 1.2, 0); barrelG.rotation.x = -tilt; g.add(barrelG);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 3.2, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#3a4150', roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide })); barrel.rotation.x = Math.PI / 2; barrel.position.z = 0.9; barrelG.add(barrel);
    for (const zz of [-0.4, 0.9, 2.3]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.72 - zz * 0.03, 0.07, 8, 28), this.M.get('yellow')); band.position.z = zz; barrelG.add(band); }
    const star = new THREE.Mesh(new THREE.CircleGeometry(0.3, 5), this.M.get('red')); star.position.set(0, 0.74, 0.9); star.rotation.x = -Math.PI / 2; barrelG.add(star);
    this.shadow(g); g.userData.noBatch = true; g.rotation.y = yaw; this.add(g, x, y, z);
    this.staticCol(R.ColliderDesc.cuboid(1.1, 0.45, 1.3), x, y + 0.45, z, qAxis(0, 1, 0, yaw));
    // loading pad behind the cannon
    const pad = new V3(x, y, z).addScaledVector(dir, -2.6);
    const padM = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.12, 32), new THREE.MeshStandardMaterial({ color: '#ffd04d', emissive: '#ffb020', emissiveIntensity: 0.6, roughness: 0.4 })); padM.position.set(pad.x, y + 0.06, pad.z); padM.receiveShadow = true; padM.userData.noBatch = true; this.root.add(padM);
    this.staticCol(R.ColliderDesc.cylinder(0.06, 1.0), pad.x, y + 0.06, pad.z);
    const muzzle = new V3(x, y + 1.2, z).addScaledVector(dir, Math.cos(tilt) * 2.4).add(new V3(0, Math.sin(tilt) * 2.4, 0));
    const d = { kind: 'cannon', t: 0, rec: 0,
      step: (dt) => {
        const ps = this.players.filter(p => Math.hypot(p.cur.p.x - pad.x, p.cur.p.z - pad.z) < 1.05 && p.cur.p.y > y && p.cur.p.y < y + 2.2);
        if (ps.length) { const before = d.t; d.t += dt; if (Math.floor(d.t * 3) > Math.floor(before * 3)) this.ev('tick', pad); } else d.t = 0;
        if (d.t >= delay) {
          d.t = -0.6; d.rec = 1;
          for (const p of ps) {
            if (p.flop > 0) p.getUp();
            p.releaseAll(); p.teleport(muzzle.x + (this.rng() - 0.5) * 0.3, muzzle.y, muzzle.z + (this.rng() - 0.5) * 0.3);
            const vx = (tgt.x - muzzle.x) / T, vz = (tgt.z - muzzle.z) / T, vy = (tgt.y - muzzle.y - 0.5 * GRAV * T * T) / T;
            p.body.setLinvel({ x: vx, y: vy, z: vz }, true); p.hands.forEach(h => h.setLinvel({ x: vx, y: vy, z: vz }, true)); p.vel.set(vx, vy, vz);
            p.launched = T + 0.1; p.facing = yaw; this.ev('whee', muzzle, p.slot);
          }
          this.ev('cannon', muzzle);
        }
      },
      visual: () => { d.rec = Math.max(0, d.rec - 1 / 30); barrelG.position.z = -d.rec * 0.5; padM.material.emissiveIntensity = 0.5 + Math.max(0, d.t) * 2.5 + Math.sin(this.time * 4) * 0.15; } };
    this.devices.push(d); return d;
  }
  // spinning merry-go-round you can ride (ground velocity comes from the body's spin)
  // a big turning gear lying flat: stand on it and it carries you round (gears next to each other turn opposite ways)
  gearPlat(x, y, z, r = 2.4, speed = 0.6, o = {}) {
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y - 0.2, z);
    this.pw.createCollider(R.ColliderDesc.cylinder(0.2, r).setFriction(1).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(), mat = this.M.get(o.mat || 'brass'), teeth = Math.max(10, Math.round(r * 5));
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.4, 36), mat); g.add(disc);
    for (let i = 0; i < teeth; i++) { const a = i / teeth * Math.PI * 2, t = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.4), mat); t.position.set(Math.cos(a) * (r + 0.14), 0, Math.sin(a) * (r + 0.14)); t.rotation.y = -a; g.add(t); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.62, 0.09, 8, 36), this.M.get('darkwood')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.21; g.add(ring);
    for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 1.2, 0.06, 0.22), this.M.get('darkwood')); sp.position.y = 0.22; sp.rotation.y = i * Math.PI / 4; g.add(sp); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 16), this.M.get('red')); hub.position.y = 0.1; g.add(hub);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 30, 10), this.M.get('metal')); axle.position.y = -15.2; g.add(axle);
    this.shadow(g); const tr = this.track(b, g);
    const d = { kind: 'gear', a: o.phase || 0, tr, step: (dt) => { d.a += speed * dt; b.setNextKinematicRotation(qAxis(0, 1, 0, d.a)); } };
    this.devices.push(d); return d;
  }
  carousel(x, y, z, r = 3, speed = 0.7) {
    const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y + 0.2, z);
    this.pw.createCollider(R.ColliderDesc.cylinder(0.2, r).setFriction(1).setCollisionGroups(G_WORLD), b);
    const g = new THREE.Group(), cols = ['red', 'yellow', 'blue', 'green', 'pink', 'orange'];
    for (let i = 0; i < 6; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.4, 12, 1, false, i / 6 * Math.PI * 2, Math.PI / 3), this.M.get(cols[i])); g.add(seg); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.6, 14), this.M.get('white')); hub.position.y = 1.3; g.add(hub);
    const top = new THREE.Mesh(new THREE.ConeGeometry(r * 0.9, 0.9, 6), this.M.get('red')); top.position.y = 2.95; g.add(top);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.5; const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), this.M.get('metal')); pole.position.set(Math.cos(a) * r * 0.75, 1.4, Math.sin(a) * r * 0.75); g.add(pole); this.pw.createCollider(R.ColliderDesc.cylinder(1.2, 0.07).setTranslation(Math.cos(a) * r * 0.75, 1.4, Math.sin(a) * r * 0.75).setCollisionGroups(G_WORLD), b); }
    this.pw.createCollider(R.ColliderDesc.cylinder(1.3, 0.25).setTranslation(0, 1.3, 0).setCollisionGroups(G_WORLD), b);
    this.shadow(g); const tr = this.track(b, g);
    const d = { kind: 'carousel', a: 0, step: (dt) => { d.a += speed * dt; b.setNextKinematicRotation(qAxis(0, 1, 0, d.a)); } };
    this.devices.push(d); return d;
  }
  pins(x, y, z, yaw = 0) {
    const out = []; const ca = Math.cos(yaw), sa = Math.sin(yaw); let k = 0;
    for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) {
      const lx = (i - row / 2) * 0.62, lz = row * 0.55, px = x + lx * ca + lz * sa, pz = z - lx * sa + lz * ca;
      const b = this.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.1).setAngularDamping(0.2).setCcdEnabled(true), px, y + 0.55, pz);
      this.pw.createCollider(R.ColliderDesc.capsule(0.3, 0.17).setDensity(6).setFriction(0.6).setRestitution(0.3).setCollisionGroups(G_WORLD), b);
      const pr = new THREE.LatheGeometry([[0, -0.5], [0.15, -0.48], [0.2, -0.3], [0.16, -0.02], [0.1, 0.12], [0.12, 0.28], [0.1, 0.42], [0, 0.48]].map(p => new THREE.Vector2(p[0], p[1])), 18);
      const m = new THREE.Mesh(pr, this.M.get('white')); const band = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.108, 0.06, 18), this.M.get('red')); band.position.y = 0.2; m.add(band);
      this.shadow(m); out.push(this.track(b, m)); k++;
    }
    return out;
  }

  /* ---------- realistic grass: instanced blades only where an island top is visible ---------- */
  grass(density) {
    if (!density || !this.grassAreas.length) return 0;
    const pw = this.pw, r = mulberry(91), pts = [], fixedOnly = c => { const b = c.parent(); return !b || b.isFixed(); };
    pw.step(); // scene queries only see colliders after a step
    for (const A of this.grassAreas) {
      const cell = 0.5, nx = Math.floor((A.w - 0.5) / cell), nz = Math.floor((A.d - 0.5) / cell);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const cx = A.x - (A.w - 0.5) / 2 + (i + 0.5) * cell, cz = A.z - (A.d - 0.5) / 2 + (j + 0.5) * cell;
        const hit = pw.castRay(new R.Ray({ x: cx, y: A.y + 4, z: cz }, { x: 0, y: -1, z: 0 }), 4.3, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, fixedOnly);
        if (!hit || hit.collider.handle !== A.col) continue;
        const n = Math.round(density * cell * cell * (0.6 + r() * 0.8));
        for (let k = 0; k < n; k++) pts.push([cx + (r() - 0.5) * cell, A.y, cz + (r() - 0.5) * cell, r()]);
      }
    }
    if (pts.length) { const m = grassField(this.M, pts, this.gfx.theme); m.userData.noBatch = true; this.root.add(m); }
    return pts.length;
  }

  // lay the level along a winding path (see bend.js): gentle where it is wide, tight where it is narrow
  windUp(id, o) {
    this.pw.step(); this.qpReady = true; let z0 = 1e9, z1 = -1e9; const W = new Float32Array(path.N); this.pw.forEachCollider(c => { const t = c.translation(), s = c.shape, h = s.halfExtents, r = h ? Math.hypot(h.x, h.z) : s.radius ? s.radius + (s.halfHeight || 0) : 1; if (r > 46 || t.y < this.killY - 4) return; const a = Math.floor(t.z - r + path.O), b = Math.ceil(t.z + r + path.O), m = Math.abs(t.x) + (h ? h.x : r); for (let i = Math.max(0, a); i <= Math.min(path.N - 1, b); i++) W[i] = Math.max(W[i], m); if (c.parent() && c.parent().isFixed()) { z0 = Math.min(z0, t.z - r); z1 = Math.max(z1, t.z + r); } });
    const S = this.checkpoints[0]; z0 = Math.max(z0, (S ? S.z : 0) + 4); if (!wind(id, z0, Math.min(z1, path.N - path.O - 4), z => W[Math.max(0, Math.min(path.N - 1, Math.round(z + path.O)))], o)) return;
    // the far-off islands keep their distance from the path, wherever it goes now
    const P = []; for (let z = z0; z < z1; z += 5) { const q = path.at(z, {}); P.push([q.x, q.z, W[Math.max(0, Math.min(path.N - 1, Math.round(z + path.O)))]]); } const v = new V3(), near = (x, z) => { let d = 1e9; for (const [a, b, w] of P) d = Math.min(d, Math.hypot(a - x, b - z) - Math.min(w, 20)); return d; };
    for (const c of [...this.root.children]) if (c.userData.far && c.isGroup && !c.userData.live && !c.userData.host) { const p = c.position, T = c.userData.trees || []; path.put(v.copy(p)); let k = 0; for (; k < 12 && near(v.x, v.z) < 15; k++) { const a = k * 2.4; v.x += Math.cos(a) * 9; v.z += Math.sin(a) * 9; } if (k >= 12) { this.root.remove(c, ...T); continue; } for (const t of T) { t.position.x += v.x - p.x; t.position.z += v.z - p.z; } p.x = v.x; p.z = v.z; } if (this.puffs) for (const q of this.puffs) { path.put(v.set(q[0], q[1], q[2])); q[0] = v.x; q[1] = v.y; q[2] = v.z; }
  }
  /* ---------- static batching: everything that never moves becomes a few big meshes with baked, bounced light ---------- */
  batchStatic() {
    const root = this.root, solid = new Map(), other = new Map(), victims = [], C = this.chunkSize || 56, none = THREE.Object3D.prototype.onBeforeRender, q = this.gfx.quality; let merged = 0;
    if (this.flowerPts && this.flowerPts.length) root.add(flowerField(this.M, this.flowerPts));
    if (this.puffs && this.puffs.length) { const c = cloudPuffs(this.gfx, this.puffs); c.userData.far = true; root.add(c); }
    root.updateMatrixWorld(true);
    const into = (map, key, o, mat) => { let e = map.get(key); if (!e) map.set(key, e = { mat, list: [], recv: false }); e.list.push(o); e.recv = e.recv || o.receiveShadow; if (key.includes('|far')) e.far = true; };
    const visit = (o, far) => {
      if (o.userData.noBatch) { this.fuse(o); return; }
      far = far || !!o.userData.far; if (!far && path.on && o.isMesh && o.geometry) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); far = o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > 46; }
      if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.geometry && o.onBeforeRender === none) {
        const me = o.matrixWorld.elements, m = o.material, leaf = m.defines && m.defines.PK_LEAF !== undefined, D = far ? C * 2 : C, ck = (far ? 'far' : '') + Math.floor(me[12] / D) + ',' + Math.floor(me[14] / D);
        if (leaf) { into(other, 'leaf|' + ck, o, this.M.get('leafall')); return; }
        if (canUber(m) && !o.geometry.attributes.tid) into(solid, (m.userData.cached || o.geometry.attributes.aP ? '' : '?' + matKey(m)) + '|' + ck + '|' + (o.castShadow ? 1 : 0), o, m);
        else into(other, matKey(m) + '|' + Object.keys(o.geometry.attributes).sort().join(',') + '|' + (o.geometry.index ? 1 : 0) + '|' + ck + '|' + (o.castShadow ? 1 : 0), o, m);
      }
      for (const c of [...o.children]) visit(c, far);
    };
    for (const c of [...root.children]) visit(c, false);
    // a surface with a material of its own may be animated by whoever made it, unless it comes in several copies
    const jobs = new Map(); for (const [k, e] of solid) { const own = k[0] === '?'; if (own && e.list.length < 2) continue; const key = own ? k.slice(k.indexOf('|', k.lastIndexOf('|', k.lastIndexOf('|') - 1))) : k; let j = jobs.get(key); if (!j) jobs.set(key, j = { list: [], cast: key.endsWith('1'), far: key.startsWith('|far') }); j.list.push(...e.list); }
    const area = g => { const P = g.attributes.position.array, I = g.index.array; let A = 0; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; A += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; } return A; };
    const place = (geo, mat, cast, recv, far) => { if (far && path.on) { mat = flatMat(mat); cast = false; } const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; m.userData.noBatch = true; if (far) m.userData.far = true; root.add(m); this.gfx.still(m); if (this.chunkSize) { geo.computeBoundingSphere(); (this.chunkMeshes || (this.chunkMeshes = [])).push(m); } return m; };
    let geos = [...jobs.values()].map(j => { victims.push(...j.list); merged += j.list.length; return { g: mergeUber(j.list.map(o => ({ geo: o.geometry, mat: o.material, m: o.matrixWorld }))), cast: j.cast, far: j.far }; });
    const leaves = [];
    for (const e of other.values()) {
      const leaf = e.mat.defines && e.mat.defines.PK_LEAF !== undefined; if (e.list.length < 2 && !this.chunkSize && !leaf) { if (e.list[0].castShadow) this.gfx.still(e.list[0]); continue; }
      const gs = e.list.map(m => { const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); if (leaf) { const K = g.attributes.color.array, c = m.material.color; for (let i = 0; i < K.length; i += 3) { K[i] *= c.r; K[i + 1] *= c.g; K[i + 2] *= c.b; } } return g; });
      let geo = null; try { geo = mergeGeometries(gs, false); } catch (err) { geo = null; } gs.forEach(g => g.dispose()); if (!geo) continue;
      const mesh = place(geo, e.mat, e.list[0].castShadow, e.recv, e.far); if (e.mat.userData.fellDepth && geo.attributes.tid) mesh.customDepthMaterial = e.mat.userData.fellDepth; if (leaf && !e.list[0].userData.farLeaf) leaves.push(geo);
      victims.push(...e.list); merged += e.list.length;
    }
    if (geos.some(e => !e.far) && !this.open && q !== 'low') {
      const T0 = performance.now(), lap = n => { if (globalThis.PKT) console.log(n, Math.round(performance.now() - T0), 'ms', performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) + 'MB' : ''); };
      const near = geos.filter(e => !e.far); let A = 0; for (const e of near) A += area(e.g); const L = Math.max(1.05, Math.min(3, Math.sqrt(A / (q === 'high' ? 22000 : 13000))));
      const bb = new THREE.Box3(), t = this.gfx.theme, lin = c => { c = new THREE.Color(c); return [c.r, c.g, c.b]; }, sky = lin(t.hemiSky), gnd = lin(t.hemiGround), sun = lin(t.sun), ei = t.env * 0.9, amb = sky.map((v, i) => (v * 0.6 + gnd[i] * 0.4) * (t.hemiInt + ei));
      lap('area ' + Math.round(A) + ' L ' + L.toFixed(2) + ' tris ' + near.reduce((a, e) => a + e.g.index.count / 3, 0)); for (const e of near) { e.g = refine(e.g, L); e.g.computeBoundingBox(); bb.union(e.g.boundingBox); } lap('refined to ' + near.reduce((a, e) => a + e.g.index.count / 3, 0) + ' tris, ' + near.reduce((a, e) => a + e.g.attributes.position.count, 0) + ' points, box ' + [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z].map(Math.round));
      const vox = new Vox(bb.min, bb.max, 0.5); for (const e of near) vox.mesh(e.g); for (const g of leaves) vox.mesh(g, [96, 132, 70]);
      lap('blocks ' + vox.cells.length / 4 + ' bricks ' + vox.n + ' top ' + vox.top.length);
      vox.light(this.gfx.sunDir, sun.map(v => v * t.sunInt), amb); const k = t.hemiInt + ei; for (const e of near) vox.bake(e.g, [...gnd.map(v => v * k), ...sky.map(v => v * k)]); this.vox = vox; lap('baked');
    }
    for (const e of geos) place(e.g, mergedMat(), e.cast, true, e.far);
    for (const m of victims) { if (m.parent) m.parent.remove(m); }
    // drop empty groups
    const prune = (o) => { for (const c of [...o.children]) { prune(c); if (c.isGroup && c.children.length === 0 && !c.userData.noBatch) o.remove(c); } };
    prune(root);
    return merged;
  }
  // a moving thing made of many parts: the parts that sit still on it become one mesh (parts marked `live` move by themselves)
  fuse(o) {
    if (o.userData.live) return; for (const c of [...o.children]) if (c.children.length) this.fuse(c);
    const L = o.children.filter(c => c.isMesh && !c.isInstancedMesh && !c.children.length && !c.userData.live && c.visible && !Array.isArray(c.material) && c.material.userData.cached && canUber(c.material) && c.onBeforeRender === THREE.Object3D.prototype.onBeforeRender); if (L.length < 2) return;
    for (const c of L) c.updateMatrix(); const m = new THREE.Mesh(mergeUber(L.map(c => ({ geo: c.geometry, mat: c.material, m: c.matrix }))), mergedMat()); m.castShadow = L.some(c => c.castShadow); m.receiveShadow = true;
    for (const c of L) o.remove(c); o.add(m);
  }

  /* ---------- simulation ---------- */
  addPlayer(slot, info) {
    const sp = this.spawnPoint(this.cp, slot);
    const p = new Player(this, slot, info, sp); this.players.push(p);
    this.addView(info);
    return p;
  }
  addView(info) {
    if (this.views.has(info.id)) return this.views.get(info.id);
    const look = Object.assign({ c: info.color, hat: info.hat }, info.look || {}); if (info.color) look.c = info.color; if (info.face) look.face = info.face;
    const v = new CharacterView(this.gfx.scene, look, info.showName ? info.name : null); this.views.set(info.id, v); return v;
  }
  removePlayer(id) {
    const p = this.players.find(q => q.id === id); if (p && p.seat) { p.seat.v.seats[p.seat.i] = null; p.seat = null; }
    if (p) { for (const o of this.players) for (let i = 0; i < 2; i++) if (o.grab[i] && p.parts.has(o.grab[i].body.handle)) o.release(i); p.destroy(); this.players = this.players.filter(q => q !== p); }
    const v = this.views.get(id); if (v) { v.dispose(); this.views.delete(id); }
  }
  // on the sky road a fall ends a few metres under the stretch you are on, not far down at the bottom of the world
  killFor() { const R = this.road; if (R && R.floor && this.cp >= R.cpStart) { const f = R.floor[this.cp]; if (f != null) return R.own ? f : Math.max(this.killY, f); } if (this.hard && this.cp >= this.hard.cp) return this.hard.floor; return R && R.kill0 != null ? R.kill0 : this.killY; }
  // a friend holds him by the rope, or is just about to: it is not over yet
  tied(p) { return !!this.bond && this.bond.saves(p); }
  // you come back from above; under a ceiling only from as high as it goes
  dropFrom(sp) { if (!this.qpReady) return 9; const h = this.pw.castRay(new R.Ray({ x: sp.x, y: sp.y, z: sp.z }, { x: 0, y: 1, z: 0 }), 10.4, true, R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC); return h ? Math.max(0, Math.min(9, h.timeOfImpact - 1.1)) : 9; }
  respawnPlayer(p) {
    if (p.seat) this.leaveSeat(p);
    if (p.hook) this.unhook(p); if (p.clearFx) p.clearFx();
    const own = !!(this.mode && this.mode.spawn), by = own ? null : this.bond && this.bond.spawn(p), sp = own ? this.mode.spawn(p) : by || this.spawnPoint(this.cp, p.slot), up = Math.min(this.tale || by ? 1.3 : this.mode ? 2.4 : 9, this.dropFrom(sp)), rnd = this.tale || by ? 0.06 : 0.6;   // (exactly where he stood, or beside the friend: there may not be much room)
    for (const o of this.players) for (let i = 0; i < 2; i++) if (o !== p && o.grab[i] && p.parts.has(o.grab[i].body.handle)) o.release(i);
    p.stats.falls++;
    p.teleport(sp.x + (this.rng() - 0.5) * rnd, sp.y + up, sp.z + (this.rng() - 0.5) * rnd); p.dropIn = true;
    p.input.yaw = sp.yaw; p.facing = sp.yaw; p.respawnYaw = sp.yaw;
    const mate = this.tetherMate && this.tetherMate(p); if (mate) { if (mate.hook) this.unhook(mate); if (mate.seat) this.leaveSeat(mate); mate.teleport(sp.x + Math.cos(sp.yaw) * 1.2, sp.y + up + (up > 3 ? 0.5 : 0), sp.z - Math.sin(sp.yaw) * 1.2); mate.dropIn = true; }
    this.ev('respawn', { x: sp.x, y: sp.y, z: sp.z }, p.slot);
  }
  step() {
    const dt = DT; this.time += dt;
    this.sigNext = {};
    for (const p of this.players) p.windX = p.windZ = 0;
    for (const d of this.devices) d.step(dt);
    this.signals = this.sigNext;
    for (const p of this.players) { const u = !!p.input.use, e = u && !p.useHeld; p.useHeld = u; if (e) this.useAction(p); }
    for (const v of this.vehicles) v.preStep(dt);
    if (this.vehicles.length) this.carFun(dt);
    if (this.throws.length) this.stepThrows(dt);
    for (const f of this.ferries) f.step(dt);
    for (const p of this.players) { p.savePrev(); p.step(dt); }
    if (this.party) this.partyStep(dt);
    if (this.mode && this.mode.step) this.mode.step(dt);
    if (this.magnetic) this.magnetStep(dt);
    if (this.hooks) this.hookStep(dt);
    if (this.tetherLen) this.tetherStep();
    if (this.surv) this.surv.step(dt);
    if (this.hide && this.hide.step) this.hide.step(dt);
    if (this.wxAuto) this.weatherStep(dt);
    this.highFives();
    for (const o of this.sync) { o.prev.p.copy(o.cur.p); o.prev.q.copy(o.cur.q); }
    this.pw.step(); this.qpReady = true;
    for (const v of this.vehicles) v.postStep(dt);
    for (const p of this.players) p.readCur();
    for (const o of this.sync) {
      const t = o.body.translation(), q = o.body.rotation(); o.cur.p.set(t.x, t.y, t.z); o.cur.q.set(q.x, q.y, q.z, q.w);
      if (o.cur.p.y < this.killY && (o.respawn || o.spark)) this.resetObj(o);
    }
    this.checkZones();
  }
  resetObj(o) {
    for (const p of this.players) p.dropBody(o.body.handle);
    let hp = o.home.p;
    if (o.spark) { const cp = this.checkpoints.slice(0, this.cp + 1).reverse().find(c => c && c.spark); if (cp) hp = new V3(...cp.spark); }
    o.body.setTranslation({ x: hp.x, y: hp.y + (o.spark ? 0.4 : 0.3), z: hp.z }, true); o.body.setRotation({ x: o.home.q.x, y: o.home.q.y, z: o.home.q.z, w: o.home.q.w }, true);
    o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    const t = o.body.translation(); o.cur.p.set(t.x, t.y, t.z); o.prev.p.copy(o.cur.p); o.cur.q.copy(o.home.q); o.prev.q.copy(o.home.q);
    this.ev('poof', o.cur.p);
  }
  checkZones() {
    for (const p of this.players) {
      const pp = p.cur.p;
      for (let i = this.cp + 1; i < this.checkpoints.length; i++) { const c = this.checkpoints[i]; if (!c) continue; if (Math.abs(pp.x - (c.zx ?? c.x)) < c.w / 2 && Math.abs(pp.z - (c.zz ?? c.z)) < c.d / 2 && pp.y > c.y - 1 && pp.y < c.y + (c.zh || 4)) { this.cp = i; this.ev('checkpoint', c.flagPos || pp, p.slot, i); } }
      if (!this.finished) for (const z of this.zones) if ((z.kind === 'exit' || z.kind === 'gate') && !(z.need && !z.need()) && Math.hypot(pp.x - z.x, pp.z - z.z) < z.r && pp.y > z.y - 0.5 && pp.y < z.y + (z.h || 4)) { if (z.kind === 'gate' ? (!this.road || this.road.open) : !(this.road && this.road.open)) { if (!this.allHere(p, z)) break; if (z.kind === 'gate') this.finish(p); else this.reachExit(p); break; } }
    }
    if (!this.finished && !(this.road && this.road.open) && this.sparkObj) for (const z of this.zones) if (z.kind === 'lantern' && this.sparkObj.cur.p.distanceTo(new V3(z.x, z.y, z.z)) < z.r) { this.reachExit(null); this.ev('lit', z); }
  }
  // whoever came together leaves together: the way out waits until everybody stands there
  allHere(p, z) {
    if (this.mode || this.together === false || z.any) return true; const L = this.players.filter(q => !q.away && !q.bot); if (L.length < 2) return true; let n = 0; const up = Math.max(5, (z.h || 4) + 1); for (const q of L) { const c = q.cur.p; if (Math.hypot(c.x - z.x, c.z - z.z) < z.r + (z.near || 2.6) && c.y > z.y - 5 && c.y < z.y + up) n++; }
    if (n >= L.length) return true; if (!(this.waitT > this.time)) { this.waitT = this.time + 2.6; this.ev('waitall', p.cur.p, p.slot, [n, L.length]); } return false;
  }
  // the old finish: with a sky road it opens the road to the next level's gate, otherwise the level is done
  reachExit(p) {
    if (!this.road) { this.finish(p); return; }
    if (this.road.open) return;
    this.road.open = true; this.cp = Math.max(this.cp, this.road.cpStart - 1);
    this.players.forEach(q => { q.cheer = 2.5; });
    this.ev('roadopen', p ? p.cur.p : this.road.gate, p ? p.slot : -1, 0);
  }
  nextGoal() {
    const lim = this.road && !this.road.open ? this.road.cpStart : this.checkpoints.length;
    for (let i = this.cp + 1; i < lim; i++) { const c = this.checkpoints[i]; if (c) return { x: c.x, y: c.y, z: c.z }; }
    const z = (this.road && this.road.open && this.zones.find(q => q.kind === 'gate')) || this.zones.find(q => q.kind === 'exit' || q.kind === 'lantern'); return z ? { x: z.x, y: z.y, z: z.z } : null;
  }
  finish(p) { if (this.finished) return; this.finished = true; this.players.forEach(q => { q.cheer = 999; q.emote = 2; q.emoteT = 6; }); this.awards = this.computeAwards(); this.ev('finish', p ? p.cur.p : null, p ? p.slot : -1, this.awards); }
  // funny end-of-level awards: [slot, award, value]
  computeAwards() {
    const ps = this.players; if (!ps.length) return [];
    const out = [], used = new Set();
    const pick = (key, award, min, fmt = v => Math.round(v)) => {
      let best = null; for (const p of ps) { const v = p.stats[key]; if (v >= min && (!best || v > best.stats[key])) best = p; }
      if (best && (ps.length === 1 || !used.has(best.slot) || out.length >= ps.length)) { out.push([best.slot, award, fmt(best.stats[key])]); used.add(best.slot); }
    };
    pick('falls', 'falls', 1); pick('flops', 'flops', 1); pick('air', 'air', 1.2, v => Math.round(v * 10) / 10); pick('hugs', 'hugs', 1);
    pick('zaps', 'zaps', 1); pick('emotes', 'dance', 1); pick('shouts', 'shouts', 2); pick('jumps', 'jumps', 5); pick('dist', 'dist', 1);
    return out.slice(0, Math.max(3, ps.length + 1));
  }

  /* ---------- rendering ---------- */
  render(alpha, dt, cams) {
    // decorations animate with the time of the drawn frame (between two physics steps), so on a 120 Hz+ screen they turn
    // as smoothly as everything else instead of in 60 Hz steps
    this.rtime = this.time - (1 - Math.max(0, Math.min(1, alpha))) * DT;
    for (const o of this.sync) if (o.mesh) { o.mesh.position.lerpVectors(o.prev.p, o.cur.p, alpha); o.mesh.quaternion.slerpQuaternions(o.prev.q, o.cur.q, alpha); }
    for (const p of this.players) { const v = this.views.get(p.id); if (v) v.update(p.state(alpha), dt); }
    for (const v of this.vehicles) v.visual(dt);
    this.visuals(dt);
  }
  // big maps: hide merged chunks that are far from every camera (fog hides the edge)
  cullChunks() {
    const cams = this.gfx._cams; if (!cams || !cams.length) return;
    const fog = this.gfx.scene.fog, q = this.gfx.quality, D = Math.min((this.cullDist || 320) * (q === 'low' ? 0.62 : q === 'medium' ? 0.8 : 1), fog ? fog.far + 60 : 1e9);
    if (this.chunkMeshes || this.chunkSize) this.cullProps(cams, D);
    if (!this.chunkMeshes) return;
    for (const m of this.chunkMeshes) { const bs = m.geometry.boundingSphere; let vis = false; for (const c of cams) { const dx = bs.center.x - c.position.x, dz = bs.center.z - c.position.z; if (dx * dx + dz * dz < (D + bs.radius) * (D + bs.radius)) { vis = true; break; } } m.visible = vis; }
  }
  // big maps: vehicles and the small things that aren't merged into chunks become one single mesh from some way off, and stop
  // drawing when they are far away (or past the fog).
  // Culled objects move to layer 1, which no camera draws, so a game's own visible flags are left alone.
  cullProps(cams, D) {
    if (((this._cullN = (this._cullN || 0) + 1) % 5) !== 1) return; const q = this.gfx.quality;
    if (!this.cullList) {
      this.cullList = []; const box = new THREE.Box3(), sph = new THREE.Sphere();
      const meshesOf = o => { const out = []; o.traverse(c => { if (c.isMesh || c.isPoints || c.isSprite || c.isLine) out.push(c); }); return out; };
      const add = (o, far) => { box.setFromObject(o); if (box.isEmpty()) return; box.getBoundingSphere(sph); const r = sph.radius, e = { o, r, far: r > 30 ? 360 : Math.min(far, 45 + r * 80), near: 24 + r * 9, ms: meshesOf(o), on: 2, dx: sph.center.x - o.position.x, dz: sph.center.z - o.position.z }; if (o.userData.fine) { e.part = new Set([...meshesOf(o.userData.fine), ...meshesOf(o.userData.sw)]); e.near = 38; e.far = 260; } /* a car from afar only loses its small parts */ else if (e.ms.length > 3 && r < 30) { const l = meld(o); if (l.length) { e.low = l[0]; e.low.castShadow = r > 1.5; e.low.layers.mask = 2; o.add(e.low); } } this.cullList.push(e); };
      const vm = new Set(this.vehicles.map(v => v.mesh));
      for (const v of this.vehicles) add(v.mesh, 170);
      for (const n of this.npcs || []) if (n.view && n.view.root) this.cullList.push({ o: n.view.root, r: 1.5, far: 120, near: 1e9, ms: meshesOf(n.view.root), on: 2, dx: 0, dz: 0 });
      for (const c of this.root.children) { if (vm.has(c) || (this.chunkMeshes && this.chunkMeshes.includes(c)) || c.userData.noCull) continue; if (c.userData.big !== undefined && !c.userData.room) { const bs = c.geometry.boundingSphere; if (bs && bs.radius > 0) this.cullList.push({ o: c, cell: true, x: bs.center.x, z: bs.center.z, r: bs.radius, on: 2, far: q === 'low' ? 330 : q === 'medium' ? 560 : 900 }); } else if (c.userData.noBatch || c.isGroup) add(c, 210); }
    }
    for (const e of this.cullList) {
      if (e.cell) { let d = 1e9; for (const c of cams) d = Math.min(d, Math.hypot(e.x - c.position.x, e.z - c.position.z) - e.r); const v = d > Math.min(e.far, D) ? 0 : d > (e.on === 2 ? 132 : 120) ? 1 : 2, G = e.o.geometry; if (v !== e.on || e.g !== G) { e.on = v; e.g = G; e.o.layers.mask = v ? 1 : 2; G.setDrawRange(0, v === 2 ? Infinity : e.o.userData.big); } continue; } // houses: from far away only their big pieces
      const o = e.o, x = o.position.x + e.dx, z = o.position.z + e.dz, lim = Math.min(e.far, D) + e.r; let d = 1e9;
      for (const c of cams) d = Math.min(d, Math.hypot(x - c.position.x, z - c.position.z));
      const vis = d >= lim ? 0 : (e.low || e.part) && d > e.near + (e.on === 2 ? 4 : 0) ? 1 : 2;
      if (vis !== e.on) { e.on = vis; for (const m of e.ms) m.layers.mask = vis === 2 || (vis === 1 && e.part && !e.part.has(m)) ? 1 : 2; if (e.low) e.low.layers.mask = vis === 1 ? 1 : 2; }
    }
  }
  visuals(dt) {
    this.cullChunks();
    for (const d of this.devices) if (d.visual) d.visual();
    { const at = this.rtime ?? this.time; for (const f of this.anim) f(at, dt); }
    this.updateGuide(dt || 0.016);
    if (this.hooks || this.tetherLen || this.powers) this.ropeVisuals();
    if (this.surv) this.surv.visual(dt || 0.016, !!this.isClient);
    if (this.throws.length || this.thVis.size) this.throwVisuals(dt || 0.016);
    if (this.party && this.partyVisuals) this.partyVisuals(dt || 0.016);
    if (this.mode && this.mode.visual) this.mode.visual(dt || 0.016);
    for (const f of this.ropesVis) f();
    for (const c of this.checkpoints) if (c && c.flagMat) { const on = c.idx <= this.cp; c.flagMat.color.set(on ? '#ff6b57' : '#b9c2cf'); }
  }

  /* ---------- networking ---------- */
  snapshot(full) {
    const ps = this.players.map(p => { const s = p.cur, fl = p.flop > 0, f = (p.ground ? 1 : 0) | ((p.item > 12 ? p.aiming : p.grab[0]) ? 2 : 0) | ((p.item > 12 ? p.gunUp > 0 : p.grab[1]) ? 4 : 0) | (p.dizzy > 0 ? 8 : 0) | (p.cheer > 0 ? 16 : 0) | (fl ? 32 : 0) | ((p.emote & 3) << 6) | (p.launched > 0 ? 256 : 0) | (p.seat ? 512 : 0) | (p.swim ? 1024 : 0) | (p.magOn ? 2048 : 0) | ((p.pol || 1) < 0 ? 4096 : 0) | (p.hook ? 8192 : 0) | (p.gliding ? 16384 : 0) | (p.sz > 1 ? 32768 : 0) | (p.sz < 1 ? 65536 : 0) | (p.tow ? 131072 : 0) | (p.fxBits ? p.fxBits() : 0); const a = [p.id, r3(s.p.x), r3(s.p.y), r3(s.p.z), r3(fl ? p.flopYaw : p.facing), r3(s.h[0].x), r3(s.h[0].y), r3(s.h[0].z), r3(s.h[1].x), r3(s.h[1].y), r3(s.h[1].z), f, r3(p.vel.x), r3(p.vel.y), r3(p.vel.z), r3(p.input.pitch), r3(p.gvel.x), r3(p.gvel.z), r3(p.input.yaw)]; if (fl) { const q = p.body.rotation(); a.push(r4(q.x), r4(q.y), r4(q.z), r4(q.w)); } else if (p.seat) a.push(p.seat.v.idx, p.seat.i); return a; });
    const os = [];
    for (const o of this.sync) {
      const c = o.cur; const s = o.sent;
      if (!full && s && Math.abs(s[0] - c.p.x) < 0.002 && Math.abs(s[1] - c.p.y) < 0.002 && Math.abs(s[2] - c.p.z) < 0.002 && Math.abs(s[3] - c.q.x) + Math.abs(s[4] - c.q.y) + Math.abs(s[5] - c.q.z) + Math.abs(s[6] - c.q.w) < 0.002) continue;
      o.sent = [c.p.x, c.p.y, c.p.z, c.q.x, c.q.y, c.q.z, c.q.w];
      os.push([o.idx, r3(c.p.x), r3(c.p.y), r3(c.p.z), r4(c.q.x), r4(c.q.y), r4(c.q.z), r4(c.q.w)]);
    }
    const s = { t: 's', tm: r3(this.time), cp: this.cp, fin: this.finished ? 1 : 0, p: ps, o: os };
    if (this.vehicles.length) s.vs = this.vehicles.map(v => r3(v.steer));
    if (this.extraSnap) this.extraSnap(s, full);
    return s;
  }
  // client: store snapshot into buffers
  applySnapshot(s, now) {
    this.cp = s.cp; this.time = s.tm;
    if (s.vs) s.vs.forEach((st, i) => { const v = this.vehicles[i]; if (v) v.steer = st; });
    if (this.applyExtra) this.applyExtra(s);
    if (s.fin && !this.finished) this.finished = true;
    for (const o of s.o) { const ob = this.sync[o[0]]; if (!ob) continue; ob.buf.push({ t: now, p: new V3(o[1], o[2], o[3]), q: new Q(o[4], o[5], o[6], o[7]) }); if (ob.buf.length > 8) ob.buf.shift(); }
    const seen = new Set();
    for (const a of s.p) {
      seen.add(a[0]); let g = this.ghosts.get(a[0]);
      if (!g) { g = { buf: [] }; this.ghosts.set(a[0], g); }
      g.buf.push({ t: now, p: new V3(a[1], a[2], a[3]), yaw: a[4], h: [new V3(a[5], a[6], a[7]), new V3(a[8], a[9], a[10])], f: a[11], v: new V3(a[12], a[13], a[14]), look: a[15], gv: new V3(a[16], 0, a[17]), ly: a[18], q: a.length > 22 ? new Q(a[19], a[20], a[21], a[22]) : null, seat: (a[11] & 512) ? [a[19], a[20]] : null }); if (g.buf.length > 8) g.buf.shift();
    }
    for (const id of [...this.ghosts.keys()]) if (!seen.has(id)) this.ghosts.delete(id);
  }
  renderClient(now, dt, delay = 0.11) {
    if (this.client && !this.qpReady) { this.qpReady = true; this.pw.step(); } // a friend's world never moves by itself, but its camera has to find the walls
    this.isClient = true; this.rtime = null;
    const rt = now - delay;
    const pick = (buf) => { if (!buf.length) return null; if (buf.length === 1 || rt <= buf[0].t) return [buf[0], buf[0], 0]; for (let i = buf.length - 1; i > 0; i--) { if (buf[i - 1].t <= rt) { const a = buf[i - 1], b = buf[i]; if (rt >= b.t) return [b, b, 0]; return [a, b, (rt - a.t) / Math.max(1e-4, b.t - a.t)]; } } return [buf[buf.length - 1], buf[buf.length - 1], 0]; };
    for (const o of this.sync) { if (!o.mesh) continue; const r = pick(o.buf); if (!r) continue; const [a, b, k] = r; o.mesh.position.lerpVectors(a.p, b.p, k); o.mesh.quaternion.slerpQuaternions(a.q, b.q, k); o.cur.p.copy(o.mesh.position); o.cur.q.copy(o.mesh.quaternion); }
    for (const [id, g] of this.ghosts) {
      const v = this.views.get(id); if (!v) continue; const r = pick(g.buf); if (!r) continue; const [a, b, k] = r;
      let rot = null; if (b.q) { const qq = a.q ? new Q().slerpQuaternions(a.q, b.q, k) : b.q; rot = [qq.x, qq.y, qq.z, qq.w]; }
      const st = { pos: new V3().lerpVectors(a.p, b.p, k), hands: [new V3().lerpVectors(a.h[0], b.h[0], k), new V3().lerpVectors(a.h[1], b.h[1], k)], yaw: b.yaw, vel: b.v, gvel: b.gv, ground: !!(b.f & 1), grab: b.f & 512 ? [!!(b.seat && b.seat[1] === 0), !!(b.seat && b.seat[1] === 0)] : [!!(b.f & 2), !!(b.f & 4)], dizzy: !!(b.f & 8), cheer: !!(b.f & 16), look: b.look, lookYaw: b.ly, flop: !!(b.f & 32), rot, emote: ((b.f >> 6) & 3) | ((b.f >> 18) & 15) << 2, fx: (b.f >>> 22) & 1023, launched: !!(b.f & 256), sit: !!(b.f & 512), room: b.seat && this.vehicles[b.seat[0]] ? this.vehicles[b.seat[0]].room || 0 : 0, swim: !!(b.f & 1024), seat: b.seat, mag: (b.f & 2048) ? ((b.f & 4096) ? -1 : 1) : 0, glide: !!(b.f & 16384), sz: b.f & 32768 ? 1.5 : b.f & 65536 ? 0.5 : 1, towAt: (b.f & 131072) && this.tows ? this.tows[id] : null, hookAt: (b.f & 8192) ? this.nearHook(b.p) : null };
      if (this.gzv && this.gzv[id]) st.sz2 = this.gzv[id][1];
      v.update(st, dt); g.state = st;
    }
    for (const v of this.vehicles) v.visualClient(dt);
    this.visuals(dt);
  }
  destroy() {
    for (const p of this.players) p.destroy();
    for (const v of this.views.values()) v.dispose();
    this.views.clear(); this.players = [];
    if (this.npcs) for (const n of this.npcs) n.view.dispose(); if (this.folkView) this.folkView.dispose();
    try { this.pw.free(); } catch (e) {}
  }
}
let CRACK = null;
function crackTex() {
  if (CRACK) return CRACK;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = mulberry(4);
  g.strokeStyle = 'rgba(40,35,40,.75)'; g.lineWidth = 2.2; g.lineCap = 'round';
  for (let k = 0; k < 4; k++) { let x = 64, y = 64; g.beginPath(); g.moveTo(x, y); const a0 = k * 1.6 + r(); for (let i = 0; i < 6; i++) { x += Math.cos(a0 + (r() - 0.5) * 1.2) * 11; y += Math.sin(a0 + (r() - 0.5) * 1.2) * 11; g.lineTo(x, y); } g.stroke(); }
  CRACK = new THREE.CanvasTexture(c); CRACK.colorSpace = THREE.SRGBColorSpace; return CRACK;
}
