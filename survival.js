// Survival mode: gather wood and stone, build walls and torches, and live through five nights while zombies hunt you.
// Host-authoritative like everything else: the host runs the zombies and the clock, clients get a compact snapshot.
import R from './vendor/rapier.mjs';
import { THREE, zombieMesh, torchMesh, rbox } from './gfx.js';
const V3 = THREE.Vector3;
export const DAY = 150, NIGHT = 110, NIGHTS = 5, GRID = 1.25;
const G_WORLD = (0x0001 << 16) | 0xffff;
const r2 = v => Math.round(v * 100) / 100;
const COST = { 1: [1, 0], 2: [0, 2], 3: [1, 1] };

export class Survival {
  constructor(w, T) {
    this.w = w; this.T = T; this.clock = 20; this.night = 0; this.isNight = false; this.over = 0; this.lives = 3; this.t = 0;
    this.hp = new Map(); this.res = new Map(); this.zs = []; this.zid = 1; this.blocks = new Map(); this.bid = 1; this.spawnT = 0;
    this.trees = w.trees || []; this.rocks = w.rocks || [];
    this.zvis = new Map(); this.bvis = new Map(); this.lights = [];
    this.cc = w.pw.createCharacterController(0.05); this.cc.enableAutostep(0.4, 0.2, false); this.cc.enableSnapToGround(0.7); this.cc.setSlideEnabled(true); this.cc.setApplyImpulsesToDynamicBodies(true);
    this.matWood = new THREE.MeshStandardMaterial({ map: w.M.get('wood').map, normalMap: w.M.get('wood').normalMap, roughness: 0.8, color: '#c89a66' });
    this.matStone = new THREE.MeshStandardMaterial({ map: w.M.get('stone').map, normalMap: w.M.get('stone').normalMap, roughness: 0.9, color: '#b8b2a8' });
    this.geoBlock = rbox(GRID, GRID, GRID, 0.06);
  }
  dayK() { // 0 = full day, 1 = full night, with 14 s dusk/dawn blends
    const c = this.clock, ramp = 14;
    if (c < DAY - ramp) return c < ramp ? 1 - c / ramp * 1 : 0;
    if (c < DAY) return (c - (DAY - ramp)) / ramp;
    return 1;
  }
  sunArc() { const c = this.clock; return c < DAY ? 0.08 + 0.84 * (c / DAY) : 0.92 + 0.16 * ((c - DAY) / NIGHT); }
  info(p) { if (!this.hp.has(p.id)) { this.hp.set(p.id, 6); this.res.set(p.id, [3, 1]); } return { hp: this.hp.get(p.id), res: this.res.get(p.id) }; }
  /* ---------------- host simulation ---------------- */
  step(dt) {
    const w = this.w, ps = w.players; this.t += dt;
    if (!this.livesSet) { this.livesSet = true; this.lives = 2 + ps.length; }
    if (this.over) { for (const z of this.zs) this.moveZombie(z, dt, null); return; }
    this.clock += dt;
    if (!this.isNight && this.clock >= DAY) { this.isNight = true; this.night++; this.spawnT = 2; w.ev('night', null, -1, this.night); }
    if (this.clock >= DAY + NIGHT) { this.clock -= DAY + NIGHT; this.isNight = false; for (const z of this.zs) z.burn = 0.5 + Math.random() * 3; w.ev('dawn', null, -1, this.night); if (this.night >= NIGHTS) { this.over = 1; w.ev('svwin', null, -1, this.night); } }
    for (const p of ps) this.stepPlayer(p, dt);
    this.stepZombies(dt);
  }
  stepPlayer(p, dt) {
    const w = this.w, me = this.info(p), inp = p.input, bk = inp.bk | 0, prev = p.bkPrev | 0; p.bkPrev = bk;
    // regenerate slowly (fast next to a torch)
    p.hurtT = (p.hurtT || 0) + dt; const nearTorch = this.nearTorch(p.cur.p, 6);
    if (me.hp < 6 && p.hurtT > 7) { p.regT = (p.regT || 0) + dt; if (p.regT > (nearTorch ? 3 : 18)) { p.regT = 0; this.hp.set(p.id, me.hp + 1); } }
    if (p.seat) return;
    // gather: hold R next to a tree or a rock
    if (inp.use) {
      let best = null, bd = 2.4, kind = 0;
      for (const t of this.trees) { if (t.wood <= 0) continue; const d = Math.hypot(t.x - p.cur.p.x, t.z - p.cur.p.z); if (d < bd && Math.abs(t.y - p.cur.p.y) < 3) { bd = d; best = t; kind = 1; } }
      for (const r of this.rocks) { if (r.stone <= 0) continue; const d = Math.hypot(r.x - p.cur.p.x, r.z - p.cur.p.z); if (d < bd && Math.abs(r.y - p.cur.p.y) < 3) { bd = d; best = r; kind = 2; } }
      if (best) { p.gatherT = (p.gatherT || 0) + dt; if (p.gatherT > 0.6) { p.gatherT = 0; if (kind === 1) { best.wood--; me.res[0]++; if (best.wood <= 0) best.regrow = 100; } else { best.stone--; me.res[1]++; if (best.stone <= 0) best.regrow = 140; } w.ev(kind === 1 ? 'chop' : 'mine', { x: best.x, y: best.y + 1.2, z: best.z }, p.slot, kind === 1 ? me.res[0] : me.res[1]); p.facing = Math.atan2(best.x - p.cur.p.x, best.z - p.cur.p.z); } }
    } else p.gatherT = 0;
    // build: B wood block, X stone block, G torch
    const edge = bk & ~prev;
    if (edge & 1) this.build(p, 1); if (edge & 2) this.build(p, 2); if (edge & 4) this.build(p, 3);
    // punch: a fresh press of a grab button swings at zombies in front of you
    const pg = !!(inp.gl || inp.gr), wasG = !!p.punchPrev; p.punchPrev = pg; p.punchCD = (p.punchCD || 0) - dt;
    if (pg && !wasG && p.punchCD <= 0) {
      p.punchCD = 0.35; const fx = Math.sin(p.facing), fz = Math.cos(p.facing);
      for (const z of this.zs) { if (z.dead) continue; const dx = z.x - p.cur.p.x, dz = z.z - p.cur.p.z, d = Math.hypot(dx, dz); if (d > 2.0 || Math.abs(z.y + 0.9 - p.cur.p.y) > 1.8 || (dx * fx + dz * fz) / (d || 1) < 0.25) continue;
        z.hp--; z.kx = dx / (d || 1) * 7; z.kz = dz / (d || 1) * 7; z.hurt = 0.35; w.ev('zpunch', { x: z.x, y: z.y + 1.4, z: z.z }, p.slot, z.id); if (z.hp <= 0) this.killZombie(z, 'zdie'); break; }
    }
  }
  build(p, type) {
    const w = this.w, me = this.info(p), cost = COST[type]; if (me.res[0] < cost[0] || me.res[1] < cost[1]) { w.ev('nores', p.cur.p, p.slot, type); return; }
    const fx = Math.sin(p.facing), fz = Math.cos(p.facing), tx = p.cur.p.x + fx * 1.8, tz = p.cur.p.z + fz * 1.8;
    let x, y, z;
    if (type === 3) { if ([...this.blocks.values()].filter(b => b.t === 3).length >= 30) return; x = tx; z = tz; y = this.groundAt(x, z, p.cur.p.y); }
    else {
      const ix = Math.round(tx / GRID), iz = Math.round(tz / GRID); x = ix * GRID; z = iz * GRID;
      const col = [...this.blocks.values()].filter(b => b.t !== 3 && b.ix === ix && b.iz === iz);
      if (col.length >= 3) return;
      const base = col.length ? col[0].base : this.groundAt(x, z, p.cur.p.y) - 0.12; y = base + col.length * GRID + GRID / 2;
      for (const q of w.players) if (Math.hypot(q.cur.p.x - x, q.cur.p.z - z) < 0.95 && Math.abs(q.cur.p.y - y) < 1.4) return;
      for (const zz of this.zs) if (!zz.dead && Math.hypot(zz.x - x, zz.z - z) < 0.9) return;
      if (base < -0.6) return;
      if (w.pw.intersectionWithShape({ x, y, z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Cuboid(0.58, 0.58, 0.58), R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, c => { const bb = c.parent(); return !!bb && bb.isDynamic(); })) return; // a car, a ball or a friend is in the way
      const b = this.addBlock(this.bid++, type, x, y, z, ix, iz, base); me.res[0] -= cost[0]; me.res[1] -= cost[1]; w.ev('blk', { x, y, z }, p.slot, [b.id, type, ix, iz, r2(base)]); return;
    }
    const b = this.addBlock(this.bid++, 3, x, y, z); me.res[0] -= cost[0]; me.res[1] -= cost[1]; w.ev('blk', { x, y, z }, p.slot, [b.id, 3, 0, 0, 0]);
  }
  groundAt(x, z, fromY) {
    const hit = this.w.pw.castRay(new R.Ray({ x, y: fromY + 4, z }, { x: 0, y: -1, z: 0 }), 12, true, R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, undefined, undefined, c => { const b = c.parent(); return !b || b.isFixed(); });
    return hit ? fromY + 4 - hit.timeOfImpact : this.T.at(x, z);
  }
  addBlock(id, t, x, y, z, ix = 0, iz = 0, base = 0) {
    if (this.blocks.has(id)) return this.blocks.get(id);
    const b = { id, t, x, y, z, ix, iz, base, hp: t === 2 ? 22 : t === 1 ? 9 : 4 };
    if (t !== 3) b.col = this.w.staticCol(R.ColliderDesc.cuboid(GRID / 2, GRID / 2, GRID / 2).setFriction(0.9), x, y, z);
    this.blocks.set(id, b); this.bid = Math.max(this.bid, id + 1);
    let m;
    if (t === 3) { m = torchMesh(); m.position.set(x, y, z); }
    else { m = new THREE.Mesh(this.geoBlock, t === 2 ? this.matStone : this.matWood); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; }
    m.userData.noBatch = true; this.w.root.add(m); this.bvis.set(id, m); b.pop = 0;
    return b;
  }
  removeBlock(id) {
    const b = this.blocks.get(id); if (!b) return; this.blocks.delete(id);
    if (b.col) try { this.w.pw.removeCollider(b.col, true); } catch (e) {}
    const m = this.bvis.get(id); if (m) { this.w.root.remove(m); this.bvis.delete(id); }
  }
  nearRes(p) { const P = p.cur.p, ok = (o, n) => n > 0 && Math.hypot(o.x - P.x, o.z - P.z) < 2.4 && Math.abs(o.y - P.y) < 3; return this.trees.some(t => ok(t, t.wood)) || this.rocks.some(r => ok(r, r.stone)); }
  nearTorch(p, r) { for (const b of this.blocks.values()) if (b.t === 3 && Math.hypot(b.x - p.x, b.z - p.z) < r) return b; return null; }
  /* ---------------- zombies ---------------- */
  stepZombies(dt) {
    const w = this.w, ps = w.players, n = this.night;
    for (const t of this.trees) if (t.regrow > 0 && (t.regrow -= dt) <= 0) t.wood = 6;
    for (const r of this.rocks) if (r.regrow > 0 && (r.regrow -= dt) <= 0) r.stone = 5;
    if (this.isNight && ps.length) {
      const target = Math.min(38, 7 + n * 5 + (ps.length - 1) * 4), alive = this.zs.filter(z => !z.dead).length;
      this.spawnT -= dt; if (alive < target && this.spawnT <= 0) { this.spawnT = Math.max(0.5, 2.2 - n * 0.3); this.spawnZombie(); }
    }
    for (const z of this.zs) {
      if (z.dead) continue;
      if (z.burn > 0) { z.burn -= dt; if (z.burn <= 0) { this.killZombie(z, 'zburn'); continue; } }
      // nearest player
      let tgt = null, td = 70;
      for (const p of ps) { const d = Math.hypot(p.cur.p.x - z.x, p.cur.p.z - z.z); if (d < td) { td = d; tgt = p; } }
      this.moveZombie(z, dt, tgt);
      if (!tgt || tgt.seat) continue;
      z.atk -= dt;
      if (td < 1.3 && Math.abs(tgt.cur.p.y - (z.y + 0.9)) < 1.7 && z.atk <= 0 && !(z.burn > 0)) {
        z.atk = z.run ? 0.8 : 1.1; z.swing = 0.45; const me = this.info(tgt), dmg = n >= 4 ? 2 : 1, hp = Math.max(0, me.hp - dmg); this.hp.set(tgt.id, hp); tgt.hurtT = 0; tgt.regT = 0;
        const dx = tgt.cur.p.x - z.x, dz = tgt.cur.p.z - z.z, d = Math.hypot(dx, dz) || 1; tgt.body.applyImpulse({ x: dx / d * 260, y: 160, z: dz / d * 260 }, true); tgt.startFlop(0.6);
        w.ev('zhit', tgt.cur.p, tgt.slot, hp);
        if (hp <= 0) this.down(tgt);
      }
    }
    // cars run zombies over
    for (const v of w.vehicles) { const lv = v.body.linvel(); if (Math.hypot(lv.x, lv.z) < 6) continue; const t = v.body.translation(); for (const z of this.zs) if (!z.dead && Math.hypot(z.x - t.x, z.z - t.z) < 2.3 && Math.abs(z.y + 1 - t.y) < 2) this.killZombie(z, 'zsplat'); }
    for (const z of this.zs) if (z.dead) z.deadT = (z.deadT || 0) + dt;
    this.zs = this.zs.filter(z => { if (!z.dead || (z.gone >= 0 && z.deadT < 4)) return true; const m = this.zvis.get(z.id); if (m) { this.w.root.remove(m); this.zvis.delete(z.id); } return false; });
  }
  spawnZombie() {
    const ps = this.w.players, p = ps[Math.floor(Math.random() * ps.length)];
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * Math.PI * 2, d = 26 + Math.random() * 22, x = p.cur.p.x + Math.cos(a) * d, z = p.cur.p.z + Math.sin(a) * d, gy = this.T.at(x, z);
      if (gy < 0.8 || this.nearTorch({ x, z }, 12)) continue;
      if (ps.some(q => Math.hypot(q.cur.p.x - x, q.cur.p.z - z) < 20)) continue;
      const g2 = this.groundAt(x, z, gy + 20); if (g2 > gy + 0.4) continue; // a roof, a rock or a tree is standing here
      if (this.w.pw.intersectionWithShape({ x, y: gy + 1.25, z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Capsule(0.5, 0.36), R.QueryFilterFlags.EXCLUDE_SENSORS)) continue;
      return this.addZombie(x, gy + 0.12, z, a + Math.PI, Math.random() < 0.08 + this.night * 0.05);
    }
  }
  addZombie(x, y, z, yaw, run) {
    const id = this.zid++;
    const body = this.w.pw.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + 0.9, z));
    const col = this.w.pw.createCollider(R.ColliderDesc.capsule(0.5, 0.33).setCollisionGroups(G_WORLD), body);
    const z0 = { id, x, y, z, vy: 0, yaw, hp: 3 + Math.floor(this.night / 2), spd: (run ? 4.3 : 2.4) + this.night * 0.18, run, body, col, atk: 0.5, stuck: 0, side: 0, sideT: 0, kx: 0, kz: 0, hurt: 0, swing: 0, st: 0 };
    this.zs.push(z0); this.w.ev('zspawn', { x, y: y + 1, z }, -1, id); return z0;
  }
  moveZombie(z, dt, tgt) {
    if (z.dead) return;
    let dx = 0, dz = 0, spd = z.spd;
    if (tgt && !(z.burn > 0) && !this.over) { dx = tgt.cur.p.x - z.x; dz = tgt.cur.p.z - z.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; if (d < 1.0) { dx *= 0.1; dz *= 0.1; } }
    else { z.wander = (z.wander ?? Math.random() * 6) + dt * 0.3; dx = Math.sin(z.wander); dz = Math.cos(z.wander); spd *= 0.35; }
    if (z.burn > 0) spd *= 0.3;
    if (this.nearTorch(z, 5)) spd *= 0.5;
    if (z.sideT > 0) { z.sideT -= dt; const c = Math.cos(z.side), s = Math.sin(z.side), ndx = dx * c - dz * s, ndz = dx * s + dz * c; dx = ndx; dz = ndz; }
    z.vy = Math.max(-20, z.vy - 18 * dt);
    let mx = dx * spd * dt + z.kx * dt, mz = dz * spd * dt + z.kz * dt; z.kx *= Math.max(0, 1 - dt * 6); z.kz *= Math.max(0, 1 - dt * 6);
    if (z.hurt > 0) { z.hurt -= dt; mx *= 0.3; mz *= 0.3; }
    this.cc.computeColliderMovement(z.col, { x: mx, y: z.vy * dt, z: mz }, R.QueryFilterFlags.EXCLUDE_SENSORS);
    const mv = this.cc.computedMovement(); if (this.cc.computedGrounded()) z.vy = 0;
    const want = Math.hypot(mx, mz), got = Math.hypot(mv.x, mv.z);
    z.x += mv.x; z.y += mv.y; z.z += mv.z; if (z.y < -30) { this.killZombie(z, 'zburn'); return; }
    z.body.setNextKinematicTranslation({ x: z.x, y: z.y + 0.9, z: z.z });
    if (want > 1e-4) { const ty = Math.atan2(dx, dz); let d = ty - z.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); z.yaw += d * Math.min(1, dt * 6); }
    z.moving = got / dt;
    // blocked: chew through player-built blocks, or try to walk around
    if (want > 0.01 * dt && got < want * 0.3 && tgt) {
      z.stuck += dt;
      if (z.stuck > 0.35) {
        let blk = null, bd = 1.7;
        for (const b of this.blocks.values()) { if (b.t === 3) continue; const ex = b.x - z.x, ez = b.z - z.z, d = Math.hypot(ex, ez); if (d < bd && Math.abs(b.y - (z.y + 0.8)) < 1.6 && (ex * dx + ez * dz) / (d || 1) > 0.3) { bd = d; blk = b; } }
        if (blk) { z.chew = (z.chew || 0) + dt; z.swing = Math.max(z.swing, 0.2); if (z.chew > 0.9) { z.chew = 0; blk.hp--; this.w.ev('blkhit', blk, -1, blk.id); if (blk.hp <= 0) { this.removeBlock(blk.id); this.w.ev('blkx', blk, -1, blk.id); } } }
        else if (z.sideT <= 0) { z.side = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.6); z.sideT = 0.9; }
        if (!blk && z.stuck > 2.5) { z.y += 0.3 * dt * 10; z.vy = 0; } // wriggle free of anything it got wedged in
        if (!blk && z.stuck > 8) { this.killZombie(z, 'zgone'); return; }
      }
    } else { z.stuck = 0; z.chew = 0; }
    z.swing = Math.max(0, z.swing - dt);
    z.st = z.swing > 0 ? 1 : z.moving > 0.3 ? 0 : 2;
  }
  killZombie(z, why) {
    if (z.dead) return; z.dead = true; z.gone = 0; try { this.w.pw.removeRigidBody(z.body); } catch (e) {}
    this.w.ev(why, { x: z.x, y: z.y + 1, z: z.z }, -1, z.id);
  }
  down(p) {
    const w = this.w;
    if (this.lives <= 0) { this.over = -1; w.ev('svover', p.cur.p, p.slot, this.night); return; }
    this.lives--; const me = this.info(p); me.res[0] = Math.floor(me.res[0] / 2); me.res[1] = Math.floor(me.res[1] / 2); this.hp.set(p.id, 6);
    w.ev('down', p.cur.p, p.slot, this.lives); w.respawnPlayer(p);
  }
  /* ---------------- network ---------------- */
  snap(s, full) {
    const ps = this.w.players;
    s.sv = { c: Math.round(this.clock * 10) / 10, n: this.night, nt: this.isNight ? 1 : 0, lv: this.lives, ov: this.over, hp: ps.map(p => [p.id, this.info(p).hp]), rs: ps.map(p => [p.id, ...this.info(p).res]), z: this.zs.filter(z => !z.dead).map(z => [z.id, r2(z.x), r2(z.y), r2(z.z), r2(z.yaw), z.st | (z.burn > 0 ? 4 : 0) | (z.run ? 8 : 0)]) };
    if (full) s.sb = [...this.blocks.values()].map(b => [b.id, b.t, r2(b.x), r2(b.y), r2(b.z), b.ix, b.iz, r2(b.base)]);
  }
  apply(s) {
    const v = s.sv; if (!v) return;
    this.clock = v.c; this.night = v.n; this.isNight = !!v.nt; this.lives = v.lv; this.over = v.ov;
    for (const [id, hp] of v.hp) this.hp.set(id, hp); for (const [id, a, b] of v.rs) this.res.set(id, [a, b]);
    const seen = new Set();
    for (const [id, x, y, z, yaw, st] of v.z) { seen.add(id); let q = this.zs.find(o => o.id === id); if (!q) { q = { id, x, y, z, yaw, tx: x, ty: y, tz: z, tyaw: yaw, st }; this.zs.push(q); } q.tx = x; q.ty = y; q.tz = z; q.tyaw = yaw; q.st = st & 3; q.burn = st & 4 ? 1 : 0; q.run = !!(st & 8); }
    for (const q of this.zs) if (!seen.has(q.id) && !q.dead) { q.dead = true; q.gone = 0; }
    if (s.sb) { const ids = new Set(s.sb.map(b => b[0])); for (const id of [...this.blocks.keys()]) if (!ids.has(id)) this.removeBlock(id); for (const [id, t, x, y, z, ix, iz, base] of s.sb) this.addBlock(id, t, x, y, z, ix, iz, base); }
  }
  /* ---------------- visuals (host and clients) ---------------- */
  visual(dt, client) {
    const w = this.w, g = w.gfx;
    if (g.setDayNight) g.setDayNight(this.dayK(), this.sunArc(), w.waterMesh);
    for (const z of this.zs) {
      let m = this.zvis.get(z.id);
      if (!m) { m = zombieMesh(z.id); m.userData.noBatch = true; w.root.add(m); this.zvis.set(z.id, m); m.position.set(z.x, z.y, z.z); m.scale.setScalar(this.instant ? 1 : 0.01); }
      if (client && !z.dead) { const k = Math.min(1, dt * 10); z.x += (z.tx - z.x) * k; z.y += (z.ty - z.y) * k; z.z += (z.tz - z.z) * k; let d = z.tyaw - z.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); z.yaw += d * k; }
      const u = m.userData, prevX = m.position.x, prevZ = m.position.z;
      if (z.dead) { z.gone = (z.gone || 0) + dt; m.rotation.x = Math.min(1.5, z.gone * 4); m.position.y -= dt * (z.gone > 0.5 ? 1.2 : 0); if (z.gone > 1.6) { w.root.remove(m); this.zvis.delete(z.id); z.gone = -1; } continue; }
      m.position.set(z.x, z.y, z.z); m.rotation.y = z.yaw; m.scale.setScalar(Math.min(1, m.scale.x + dt * 3));
      const sp = Math.hypot(m.position.x - prevX, m.position.z - prevZ) / Math.max(dt, 1e-3); u.phase += dt * (1.5 + sp * 2.2);
      const ph = u.phase, walk = Math.min(1, sp / 2);
      u.legs[0].rotation.x = Math.sin(ph) * 0.6 * walk; u.legs[1].rotation.x = -Math.sin(ph) * 0.6 * walk;
      const atk = z.st === 1;
      u.arms.forEach((a, i) => { a.rotation.x = atk ? -1.9 + Math.sin(this.t * 18 + i) * 0.5 : -1.35 + Math.sin(ph + i * 1.7) * 0.12; a.rotation.z = (i ? -1 : 1) * (atk ? 0.15 : 0.08); });
      u.root.rotation.z = Math.sin(ph * 0.5) * 0.09 * (z.run ? 0.5 : 1); u.root.rotation.x = z.run ? 0.25 : 0.12; u.head.rotation.z = Math.sin(ph * 0.5 + 1) * 0.2;
      const burn = z.burn > 0; u.skin.emissive.set(burn ? '#ff5a1f' : '#3b5226'); u.skin.emissiveIntensity = burn ? 0.6 + Math.random() * 0.4 : 0.32;
      if (burn && Math.random() < dt * 14) g.fx.emit({ p: new V3(z.x + (Math.random() - 0.5) * 0.5, z.y + 1 + Math.random(), z.z + (Math.random() - 0.5) * 0.5), v: new V3(0, 1.5 + Math.random(), 0), life: 0.9, size: 0.12, col: Math.random() < 0.5 ? '#ff8a2a' : '#555555', g: 0.01, drag: 0.4 });
    }
    if (client) this.zs = this.zs.filter(z => !(z.dead && z.gone < 0));
    // blocks pop in; torch flames flicker; the nearest torches cast real light
    const cam = [...w.views.values()][0], cp = cam ? cam.root.position : new V3();
    const torches = [];
    for (const b of this.blocks.values()) { const m = this.bvis.get(b.id); if (!m) continue; if (b.pop < 1) { b.pop = this.instant ? 1 : Math.min(1, b.pop + dt * 6); const k = b.pop; m.scale.setScalar(0.3 + 0.7 * k * (1.15 - 0.15 * k)); }
      if (b.t === 3) { const f = m.userData.flame; f.scale.set(1, 0.85 + Math.random() * 0.35, 1); torches.push(b); } }
    torches.sort((a, b) => Math.hypot(a.x - cp.x, a.z - cp.z) - Math.hypot(b.x - cp.x, b.z - cp.z));
    const k = this.dayK();
    for (let i = 0; i < 3; i++) {
      let L = this.lights[i]; if (!L) { L = new THREE.PointLight('#ffae5a', 0, 14, 1.6); L.castShadow = false; w.root.add(L); this.lights[i] = L; }
      const b = torches[i]; if (b) { L.position.set(b.x, b.y + 1.6, b.z); L.intensity = (6 + Math.random() * 1.5) * (0.25 + k); } else L.intensity = 0;
    }
  }
}
