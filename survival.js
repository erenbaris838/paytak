// Survival mode: gather wood, stone and food, craft tools, build walls, torches and spike traps,
// find the three radio parts in supply crates, repair the radio tower and live until the rescue ship comes.
// Host-authoritative like everything else: the host runs the zombies and the clock, clients get a compact snapshot.
import R from './vendor/rapier.mjs';
import { THREE, zombieMesh, torchMesh, rbox } from './gfx.js';
import { berryGeo, berryMat, campfireMesh, deerMesh } from './nature.js';
const V3 = THREE.Vector3;
export const DAY = 150, NIGHT = 110, NIGHTS = 5, GRID = 1.25, PARTS = 3;
const G_WORLD = (0x0001 << 16) | 0xffff;
const r2 = v => Math.round(v * 100) / 100;
// build items (type: cost [wood, stone], hit points)
export const ITEMS = { 1: { cost: [1, 0], hp: 9 }, 2: { cost: [0, 2], hp: 22 }, 3: { cost: [1, 1], hp: 4 }, 4: { cost: [2, 1], hp: 14 }, 5: { cost: [4, 2], hp: 30 } };
// tools: axe chops faster, pickaxe mines faster, sword hits twice as hard and further
export const TOOLS = [{ bit: 1, cost: [3, 2], icon: '🪓' }, { bit: 2, cost: [2, 3], icon: '⛏️' }, { bit: 4, cost: [2, 4], icon: '🗡️' }];
// input bits (p.input.bk)
export const BK = { wood: 1, stone: 2, torch: 4, sprint: 8, spike: 16, craft: 32, axe: 64, pick: 128, sword: 256, fire: 512 };
const BUILD_BITS = [[1, 1], [2, 2], [4, 3], [16, 4], [512, 5]];
// zombie kinds: walker, runner, brute, boss (the Zombie King on the last nights)
const ZT = [
  { hp: n => 3 + Math.floor(n / 2), spd: n => 2.4 + n * 0.18, dmg: n => n >= 4 ? 2 : 1, scale: 1, chew: 1, kb: 1 },
  { hp: n => 2 + Math.floor(n / 2), spd: n => 4.3 + n * 0.18, dmg: n => n >= 4 ? 2 : 1, scale: 0.94, chew: 1, kb: 1 },
  { hp: n => 12 + n * 2, spd: n => 1.9 + n * 0.1, dmg: n => n >= 5 ? 3 : 2, scale: 1.45, chew: 3, kb: 1.6 },
  { hp: () => 70, spd: () => 2.25, dmg: () => 3, scale: 2.3, chew: 6, kb: 2.2 }
];
// the radio tower stands in the town square, right in front of where you wake up
const RADIO = { x: -15, z: 26, f: 1 }; // in the town square, facing the spawn (f: which way the control box faces)

export class Survival {
  constructor(w, T) {
    this.w = w; this.T = T; this.clock = 20; this.night = 0; this.isNight = false; this.over = 0; this.lives = 3; this.t = 0;
    this.pd = new Map(); this.zs = []; this.zid = 1; this.blocks = new Map(); this.bid = 1; this.spawnT = 0;
    this.crates = []; this.cid = 1; this.parts = 0; this.radioFixed = false; this.radioK = 0; this.bossSpawned = false; this.boss = null;
    this.stats = { kills: 0, built: 0, crates: 0 };
    this.trees = w.trees || []; this.rocks = w.rocks || [];
    for (const t of this.trees) t.max = t.wood; for (const r of this.rocks) r.max = r.stone;
    this.radioPos = w.svRadio || RADIO; this.lootSpots = w.svLoot || []; this.bushes = w.bushes || []; this.animals = []; this.aid = 1; this.bbDirty = true; this.avis = new Map();
    if (this.bushes.length) { const im = this.berryIM = new THREE.InstancedMesh(berryGeo(), berryMat(), this.bushes.length), mx = new THREE.Matrix4(); im.userData.noBatch = true; im.castShadow = false; im.receiveShadow = true; this.bushes.forEach((b, i) => { b.i = i; b.shown = true; mx.makeTranslation(b.x, b.y - 0.05, b.z); im.setMatrixAt(i, mx); }); im.computeBoundingSphere(); w.root.add(im); }
    this.zvis = new Map(); this.bvis = new Map(); this.cvis = new Map(); this.lights = []; this.groanT = 2;
    this.cc = w.pw.createCharacterController(0.05); this.cc.enableAutostep(0.4, 0.2, false); this.cc.enableSnapToGround(0.7); this.cc.setSlideEnabled(true); this.cc.setApplyImpulsesToDynamicBodies(true);
    this.matWood = new THREE.MeshStandardMaterial({ map: w.M.get('wood').map, normalMap: w.M.get('wood').normalMap, roughness: 0.8, color: '#c89a66' });
    this.matStone = new THREE.MeshStandardMaterial({ map: w.M.get('stone').map, normalMap: w.M.get('stone').normalMap, roughness: 0.9, color: '#b8b2a8' });
    this.geoBlock = rbox(GRID, GRID, GRID, 0.06);
    this.buildRadio();
  }
  dayK() { // 0 = full day, 1 = full night, with 14 s dusk/dawn blends
    const c = this.clock, ramp = 14;
    if (c < DAY - ramp) return c < ramp ? 1 - c / ramp * 1 : 0;
    if (c < DAY) return (c - (DAY - ramp)) / ramp;
    return 1;
  }
  sunArc() { const c = this.clock; return c < DAY ? 0.08 + 0.84 * (c / DAY) : 0.92 + 0.16 * ((c - DAY) / NIGHT); }
  info(p) { const id = p.id ?? p; let d = this.pd.get(id); if (!d) { d = { hp: 6, hunger: 6, inv: [3, 1, 2], tools: 0, down: 0, kills: 0, useT: 0, useK: 0, useKind: '', hurtT: 9, regT: 0, starveT: 0 }; this.pd.set(id, d); } return d; }
  alive(p) { const d = this.info(p); return d.down <= 0; }
  /* ---------------- radio tower ---------------- */
  buildRadio() {
    const w = this.w, RP = this.radioPos, x = RP.x, z = RP.z, y = this.T.at(x, z) + 0.12; this.radio = { x, y, z };
    const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: '#8d969f', metalness: 0.75, roughness: 0.4 }), red = new THREE.MeshStandardMaterial({ color: '#d8432f', roughness: 0.6 });
    const H = 8.5, F = RP.f, legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [sx, sz] of legs) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, H, 6), metal); leg.position.set(sx * 0.62, H / 2, sz * 0.62); leg.rotation.z = -sx * 0.06; leg.rotation.x = sz * 0.06; g.add(leg); }
    for (let i = 1; i < 7; i++) { const yy = i * H / 7, s = 1.24 - yy * 0.06; for (let k = 0; k < 4; k++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, s * 1.45, 5), i % 2 ? metal : red); bar.position.set(Math.sin(k * Math.PI / 2) * s * 0.5, yy, Math.cos(k * Math.PI / 2) * s * 0.5); bar.rotation.set(0, k * Math.PI / 2, Math.PI / 2 + (i % 2 ? 0.5 : -0.5)); g.add(bar); } }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3, 6), metal); mast.position.y = H + 1.4; g.add(mast);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshStandardMaterial({ color: '#e7ebef', metalness: 0.4, roughness: 0.35, side: THREE.DoubleSide })); dish.position.set(0, H - 0.6, 0.62 * F); dish.rotation.x = Math.PI / 2.3 * F; g.add(dish);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff3020', toneMapped: false })); lamp.position.y = H + 2.95; g.add(lamp);
    const box = new THREE.Mesh(rbox(1.3, 1.2, 0.8, 0.06), new THREE.MeshStandardMaterial({ color: '#4d5a52', roughness: 0.7, metalness: 0.3 })); box.position.set(0, 0.6, 1.4 * F); g.add(box);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.42), new THREE.MeshBasicMaterial({ color: '#2a1612', toneMapped: false })); screen.position.set(0, 0.82, 1.81 * F); if (F < 0) screen.rotation.y = Math.PI; g.add(screen);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.22, 24), w.M.get('stoneplain')); plate.position.y = 0.05; g.add(plate);
    g.traverse(o => { if (o.isMesh) { o.castShadow = o !== lamp && o !== screen; o.receiveShadow = true; } });
    g.userData.noBatch = true; w.add(g, x, y, z);
    w.staticCol(R.ColliderDesc.cuboid(0.7, 0.6, 0.42), x, y + 0.6, z + 1.4 * F);
    w.staticCol(R.ColliderDesc.cuboid(0.75, H / 2, 0.75), x, y + H / 2, z);
    // radio waves once it works
    const waves = []; for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 40), new THREE.MeshBasicMaterial({ color: '#7dffb0', transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); r.rotation.x = Math.PI / 2; r.position.y = H + 2.9; g.add(r); waves.push(r); }
    this.radioVis = { g, lamp, screen, waves };
  }
  nearRadio(P, r = 2.6) { const R0 = this.radio; return Math.hypot(P.x - R0.x, P.z - (R0.z + 1.4 * this.radioPos.f)) < r && Math.abs(P.y - R0.y) < 3; }
  /* ---------------- host simulation ---------------- */
  step(dt) {
    const w = this.w, ps = w.players; this.t += dt;
    if (!this.livesSet) { this.livesSet = true; this.lives = 2 + ps.length; this.dropCrates(true); this.fillLoot(); }
    if (this.over) { for (const z of this.zs) this.moveZombie(z, dt, null); return; }
    this.clock += dt;
    if (!this.isNight && this.clock >= DAY) { this.isNight = true; this.night++; this.spawnT = 2; w.ev('night', null, -1, this.night); }
    if (this.isNight && this.night >= NIGHTS && !this.bossSpawned && this.clock >= DAY + NIGHT * 0.35) { this.bossTry = (this.bossTry || 0) - dt; if (this.bossTry <= 0) { this.bossTry = 1; if (this.spawnZombie(3)) this.bossSpawned = true; } }
    if (this.clock >= DAY + NIGHT) {
      this.clock -= DAY + NIGHT; this.isNight = false; this.bossSpawned = false;
      for (const z of this.zs) z.burn = (z.kind === 3 ? 7 : 0.5) + Math.random() * 3;
      w.ev('dawn', null, -1, this.night);
      if (this.radioFixed && this.night >= NIGHTS) { this.over = 1; w.ev('svwin', null, -1, this.night); return; }
      this.dropCrates(false); this.fillLoot();
    }
    for (const p of ps) this.stepPlayer(p, dt);
    this.stepCrates(dt);
    this.stepZombies(dt);
    this.stepSpikes(dt);
    this.stepAnimals(dt);
    for (const b of this.bushes) if (b.regrow > 0 && (b.regrow -= dt) <= 0) { b.berries = 3; this.bbDirty = true; }
  }
  stepPlayer(p, dt) {
    const w = this.w, d = this.info(p), inp = p.input, bk = inp.bk | 0, prev = p.bkPrev | 0; p.bkPrev = bk;
    // knocked down: lie still until a friend helps you up, or the timer runs out
    if (d.down > 0) {
      d.down -= dt; if (!(p.flop > 0) && !p.seat) p.startFlop(2); p.flop = Math.max(p.flop, 0.6);
      if (d.down <= 0) { d.down = 0; p.getUp(); this.down(p); }
      return;
    }
    if (d.safeT > 0) d.safeT = Math.max(0, d.safeT - dt); if (d.ifr > 0) d.ifr -= dt;
    // hunger: eat automatically when it gets low, starve slowly at zero; snow makes you hungry faster
    const wx = w.wx, cold = wx === 'snow' && !this.nearFire(p.cur.p, 7) ? 1.3 : 1;
    d.hunger = Math.max(0, d.hunger - dt / 42 * cold * (bk & BK.sprint ? 1.35 : 1));
    if (d.hunger <= 3.5 && d.inv[2] > 0) { d.inv[2]--; d.hunger = Math.min(6, d.hunger + 2.5); w.ev('eat', p.cur.p, p.slot, d.inv[2]); }
    if (d.hunger <= 0) { d.starveT += dt; if (d.starveT > 14) { d.starveT = 0; this.hurt(p, 1, 'starve'); } } else d.starveT = 0;
    // heal slowly when fed (much faster next to a torch)
    d.hurtT += dt; const nearTorch = this.nearTorch(p.cur.p, 6);
    if (d.hp < 6 && d.hurtT > 7 && d.hunger >= 2) { d.regT += dt; if (d.regT > (nearTorch ? 3 : 16)) { d.regT = 0; d.hp++; } }
    if (p.seat) { d.useT = 0; d.useK = 0; return; }
    // hold R: help a friend up, repair the radio, open a crate, gather, or take a block apart
    if (inp.use) this.useHold(p, d, dt); else { d.useT = 0; d.useK = 0; d.useKind = ''; d.gatherT = 0; }
    // build when the build key is released (holding it shows where the block will go)
    const rel = prev & ~bk, press = bk & ~prev;
    for (const [bit, type] of BUILD_BITS) if (rel & bit) this.build(p, type);
    if (press & BK.craft) this.craft(p, -1); if (press & BK.axe) this.craft(p, 0); if (press & BK.pick) this.craft(p, 1); if (press & BK.sword) this.craft(p, 2);
    // punch / sword: a fresh press of a grab button swings at the zombies in front of you
    const pg = !!(inp.gl || inp.gr), wasG = !!p.punchPrev; p.punchPrev = pg; p.punchCD = (p.punchCD || 0) - dt;
    if (pg && !wasG && p.punchCD <= 0) {
      const sword = d.tools & 4, reach = sword ? 2.6 : 2.0, dmg = sword ? 2 : 1, yaw = inp.yaw ?? p.facing;
      p.punchCD = sword ? 0.3 : 0.38; const fx = Math.sin(yaw), fz = Math.cos(yaw); w.ev('swing', p.cur.p, p.slot, sword ? 1 : 0);
      let best = null, bd = 1e9;
      for (const z of this.zs) { if (z.dead) continue; const sc = ZT[z.kind].scale, dx = z.x - p.cur.p.x, dz = z.z - p.cur.p.z, dd = Math.hypot(dx, dz); if (dd > reach + sc * 0.35 || Math.abs(z.y + 0.9 * sc - p.cur.p.y) > 1.6 * sc || (dx * fx + dz * fz) / (dd || 1) < 0.2) continue; if (dd < bd) { bd = dd; best = z; } }
      if (!best) { let ba = null, bad = 1e9; for (const a of this.animals) { if (a.dead) continue; const dx = a.x - p.cur.p.x, dz = a.z - p.cur.p.z, dd = Math.hypot(dx, dz); if (dd > reach + 0.7 || Math.abs(a.y + 0.8 - p.cur.p.y) > 1.9 || (dx * fx + dz * fz) / (dd || 1) < 0.15) continue; if (dd < bad) { bad = dd; ba = a; } } if (ba) this.hitAnimal(ba, p, dmg); }
      if (best) { const z = best, dx = z.x - p.cur.p.x, dz = z.z - p.cur.p.z, dd = Math.hypot(dx, dz) || 1, kb = 7 / ZT[z.kind].kb; z.hp -= dmg; z.kx = dx / dd * kb; z.kz = dz / dd * kb; z.hurt = 0.35; w.ev('zpunch', { x: z.x, y: z.y + 1.4 * ZT[z.kind].scale, z: z.z }, p.slot, z.id); if (z.hp <= 0) { d.kills++; this.killZombie(z, 'zdie'); } }
    }
  }
  useHold(p, d, dt) {
    const w = this.w, P = p.cur.p;
    // pick the most useful thing within reach
    let kind = '', target = null, need = 1;
    const mate = w.players.find(q => q !== p && this.info(q).down > 0 && q.cur.p.distanceTo(P) < 2.1);
    if (mate) { kind = 'revive'; target = mate; need = 2.5; }
    else if (!this.radioFixed && this.parts >= PARTS && this.nearRadio(P)) { kind = 'radio'; target = this.radio; need = 3.2; }
    else { const c = this.crates.find(c => !c.open && c.h <= 0 && Math.hypot(c.x - P.x, c.z - P.z) < 2 && Math.abs(c.y - P.y) < 2.5); if (c) { kind = 'crate'; target = c; need = 1.2; } }
    if (!kind && this.bushes.length) { const bb = this.nearBush(P); if (bb) { kind = 'berry'; target = bb; need = 0.8; } }
    if (!kind) { const r = this.nearRes(p, true); if (r) { kind = r.kind === 1 ? 'chop' : 'mine'; target = r.o; need = (r.kind === 1 ? d.tools & 1 : d.tools & 2) ? 0.33 : 0.75; } }
    if (!kind) { const b = this.aimBlock(p); if (b) { kind = 'dismantle'; target = b; need = 1.0; } }
    if (kind !== d.useKind || target !== d.useTarget) { d.useKind = kind; d.useTarget = target; d.useT = 0; }
    if (!kind) { d.useK = 0; return; }
    d.useT += dt; d.useK = Math.min(1, d.useT / need);
    if (d.useT < need) return;
    d.useT = 0;
    if (kind === 'revive') { const m = this.info(target); m.down = 0; m.hp = 3; m.hurtT = 0; m.safeT = 4; target.getUp(); w.ev('revive', target.cur.p, p.slot, target.slot); }
    else if (kind === 'radio') { this.radioFixed = true; w.ev('radio', { x: this.radio.x, y: this.radio.y + 3, z: this.radio.z }, p.slot, this.night); }
    else if (kind === 'crate') this.openCrate(target, p, d);
    else if (kind === 'berry') { const b = target; if (b.berries > 0) { b.berries--; d.inv[2]++; if (b.berries <= 0) b.regrow = 150; this.bbDirty = true; w.ev('berry', { x: b.x, y: b.y + 0.8, z: b.z }, p.slot, d.inv[2]); } }
    else if (kind === 'chop' || kind === 'mine') {
      const o = target; if (kind === 'chop') { o.wood--; d.inv[0]++; if (Math.random() < 0.28) { d.inv[2]++; w.ev('fruit', { x: o.x, y: o.y + 2, z: o.z }, p.slot, d.inv[2]); } if (o.wood <= 0) o.regrow = 100; }
      else { o.stone--; d.inv[1]++; if (o.stone <= 0) o.regrow = 140; }
      w.ev(kind, { x: o.x, y: o.y + 1.2, z: o.z }, p.slot, kind === 'chop' ? d.inv[0] : d.inv[1]); p.facing = Math.atan2(o.x - P.x, o.z - P.z);
    } else if (kind === 'dismantle') { const b = target, c = ITEMS[b.t].cost; d.inv[0] += c[0]; d.inv[1] += c[1]; this.removeBlock(b.id); w.ev('blkx', b, p.slot, b.id); d.useKind = ''; }
  }
  // the block your camera points at (to take it apart)
  aimBlock(p) {
    const P = p.cur.p, yaw = p.input.yaw ?? p.facing, fx = Math.sin(yaw), fz = Math.cos(yaw); let best = null, bd = 2.4;
    for (const b of this.blocks.values()) { const dx = b.x - P.x, dz = b.z - P.z, dd = Math.hypot(dx, dz); if (dd > bd || Math.abs(b.y - P.y) > 2.2 || (dx * fx + dz * fz) / (dd || 1) < 0.5) continue; bd = dd; best = b; }
    return best;
  }
  hurt(p, dmg, why) {
    const d = this.info(p); if (d.down > 0 || d.safeT > 0 || (why === 'zombie' && d.ifr > 0)) return; if (why === 'zombie') d.ifr = 0.55; d.hp = Math.max(0, d.hp - dmg); d.hurtT = 0; d.regT = 0;
    this.w.ev('zhit', p.cur.p, p.slot, d.hp);
    if (d.hp <= 0) this.knockout(p);
  }
  knockout(p) {
    const w = this.w, d = this.info(p), friends = w.players.filter(q => q !== p && this.alive(q));
    if (friends.length) { d.down = 22; d.hp = 0; p.startFlop(3); w.ev('downed', p.cur.p, p.slot, 22); }
    else this.down(p);
  }
  craft(p, idx) {
    const w = this.w, d = this.info(p);
    if (idx < 0) { idx = TOOLS.findIndex(t => !(d.tools & t.bit)); if (idx < 0) return; }
    const T = TOOLS[idx]; if (d.tools & T.bit) return;
    if (d.inv[0] < T.cost[0] || d.inv[1] < T.cost[1]) { w.ev('nores', p.cur.p, p.slot, 10 + idx); return; }
    d.inv[0] -= T.cost[0]; d.inv[1] -= T.cost[1]; d.tools |= T.bit; w.ev('craft', p.cur.p, p.slot, idx);
  }
  // where a block would go: one step in front of you along the camera direction, snapped to the grid and stacked up to 3 high
  cellFor(P, yaw, type) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), tx = P.x + fx * 2.0, tz = P.z + fz * 2.0;
    if (type >= 3) { const y = this.groundAt(tx, tz, P.y); let ok = y > -0.2 && Math.abs(y - P.y) < 3 && (type !== 3 || [...this.blocks.values()].filter(b => b.t === 3).length < 30) && (type !== 5 || [...this.blocks.values()].filter(b => b.t === 5).length < 8); if (ok && type === 5 && this.nearRadio({ x: tx, y, z: tz }, 3)) ok = false; return { x: tx, y, z: tz, ix: 0, iz: 0, base: 0, ok }; }
    const ix = Math.round(tx / GRID), iz = Math.round(tz / GRID), x = ix * GRID, z = iz * GRID;
    const col = [...this.blocks.values()].filter(b => (b.t === 1 || b.t === 2) && b.ix === ix && b.iz === iz);
    const base = col.length ? col[0].base : this.groundAt(x, z, P.y) - 0.12, y = base + col.length * GRID + GRID / 2;
    let ok = col.length < 3 && base > -0.6 && Math.abs(base - P.y) < 4;
    if (ok) for (const q of this.w.players) if (Math.hypot(q.cur.p.x - x, q.cur.p.z - z) < 0.95 && Math.abs(q.cur.p.y - y) < 1.4) ok = false;
    if (ok && this.w.views) for (const v of this.w.views.values()) if (Math.hypot(v.root.position.x - x, v.root.position.z - z) < 0.95 && Math.abs(v.root.position.y - y) < 1.4) ok = false;
    if (ok) for (const zz of this.zs) if (!zz.dead && Math.hypot(zz.x - x, zz.z - z) < 0.9 * ZT[zz.kind || 0].scale) ok = false;
    if (ok && this.nearRadio({ x, y, z }, 2.2)) ok = false;
    return { x, y, z, ix, iz, base, ok };
  }
  build(p, type) {
    const w = this.w, d = this.info(p), cost = ITEMS[type].cost; if (d.inv[0] < cost[0] || d.inv[1] < cost[1]) { w.ev('nores', p.cur.p, p.slot, type); return; }
    const c = this.cellFor(p.cur.p, p.input.yaw ?? p.facing, type); if (!c.ok) { w.ev('nobuild', p.cur.p, p.slot, type); return; }
    if (type === 1 || type === 2) { if (w.pw.intersectionWithShape({ x: c.x, y: c.y, z: c.z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Cuboid(0.58, 0.58, 0.58), R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, cc => { const bb = cc.parent(); return !!bb && bb.isDynamic(); })) { w.ev('nobuild', p.cur.p, p.slot, type); return; } }
    const b = this.addBlock(this.bid++, type, c.x, c.y, c.z, c.ix, c.iz, c.base); d.inv[0] -= cost[0]; d.inv[1] -= cost[1]; this.stats.built++;
    w.ev('blk', { x: c.x, y: c.y, z: c.z }, p.slot, [b.id, type, c.ix, c.iz, r2(c.base)]);
  }
  groundAt(x, z, fromY) {
    const hit = this.w.pw.castRay(new R.Ray({ x, y: fromY + 4, z }, { x: 0, y: -1, z: 0 }), 12, true, R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, undefined, undefined, c => { const b = c.parent(); return !b || b.isFixed(); });
    return hit ? fromY + 4 - hit.timeOfImpact : this.T.at(x, z);
  }
  addBlock(id, t, x, y, z, ix = 0, iz = 0, base = 0) {
    if (this.blocks.has(id)) return this.blocks.get(id);
    const b = { id, t, x, y, z, ix, iz, base, hp: ITEMS[t] ? ITEMS[t].hp : 9 };
    if (t === 1 || t === 2) b.col = this.w.staticCol(R.ColliderDesc.cuboid(GRID / 2, GRID / 2, GRID / 2).setFriction(0.9), x, y, z);
    this.blocks.set(id, b); this.bid = Math.max(this.bid, id + 1);
    let m;
    if (t === 3) { m = torchMesh(); m.position.set(x, y, z); }
    else if (t === 4) { m = this.spikeMesh(); m.position.set(x, y, z); }
    else if (t === 5) { m = campfireMesh(); m.position.set(x, y, z); }
    else { m = new THREE.Mesh(this.geoBlock, t === 2 ? this.matStone : this.matWood); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; }
    m.userData.noBatch = true; this.w.root.add(m); this.bvis.set(id, m); b.pop = 0;
    return b;
  }
  spikeMesh() {
    const g = new THREE.Group(), wood = this.matWood, metal = this.spikeMat || (this.spikeMat = new THREE.MeshStandardMaterial({ color: '#b9c0c7', metalness: 0.85, roughness: 0.3 })), cone = this.spikeGeo || (this.spikeGeo = new THREE.ConeGeometry(0.07, 0.42, 6));
    const base = new THREE.Mesh(rbox(1.15, 0.12, 1.15, 0.03), wood); base.position.y = 0.06; g.add(base);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(cone, metal); s.position.set(-0.42 + i * 0.28, 0.32, -0.42 + k * 0.28); s.rotation.set((k - 1.5) * 0.08, 0, (i - 1.5) * -0.08); g.add(s); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
  }
  removeBlock(id) {
    const b = this.blocks.get(id); if (!b) return; this.blocks.delete(id);
    if (b.col) try { this.w.pw.removeCollider(b.col, true); } catch (e) {}
    const m = this.bvis.get(id); if (m) { this.w.root.remove(m); this.bvis.delete(id); }
  }
  nearRes(p, full) {
    const P = p.cur.p; let best = null, bd = 2.4;
    for (const t of this.trees) { if (t.wood <= 0) continue; const d = Math.hypot(t.x - P.x, t.z - P.z); if (d < bd && Math.abs(t.y - P.y) < 3) { bd = d; best = { o: t, kind: 1 }; } }
    for (const r of this.rocks) { if (r.stone <= 0) continue; const d = Math.hypot(r.x - P.x, r.z - P.z); if (d < bd && Math.abs(r.y - P.y) < 3) { bd = d; best = { o: r, kind: 2 }; } }
    return full ? best : !!best;
  }
  // anything R does here (so R doesn't get you into a car by accident)
  nearAction(p) { const P = p.cur.p; return this.nearRes(p) || this.crates.some(c => !c.open && Math.hypot(c.x - P.x, c.z - P.z) < 2.2) || this.nearRadio(P) || this.w.players.some(q => q !== p && this.info(q).down > 0 && q.cur.p.distanceTo(P) < 2.3); }
  nearTorch(p, r) { for (const b of this.blocks.values()) { if (b.t !== 3 && b.t !== 5) continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < (b.t === 5 ? r * 1.6 : r)) return b; } return null; }
  nearFire(p, r) { for (const b of this.blocks.values()) if (b.t === 5 && Math.hypot(b.x - p.x, b.z - p.z) < r) return b; return null; }
  nearBush(P) { for (const b of this.bushes) { if (b.berries <= 0 || Math.abs(b.x - P.x) > 1.9 || Math.abs(b.z - P.z) > 1.9) continue; if (Math.hypot(b.x - P.x, b.z - P.z) < 1.9 && Math.abs(b.y - P.y) < 2.5) return b; } return null; }
  // old chests in ruins and wrecks: filled at the start and again every dawn
  fillLoot() { for (const sp of this.lootSpots) { if (this.crates.some(c => c.kind === 3 && !c.open && Math.hypot(c.x - sp.x, c.z - sp.z) < 1)) continue; this.crates.push({ id: this.cid++, x: r2(sp.x), y: r2(sp.y), z: r2(sp.z), kind: 3, open: false, h: 0, openT: 0 }); } }
  /* ---------------- wildlife: deer graze in the meadows and run from you; hunt them for meat ---------------- */
  stepAnimals(dt) {
    const w = this.w, ps = w.players; if (!ps.length || !w.wild) return;
    const want = this.isNight ? 4 : 9; this.animT = (this.animT || 0) - dt;
    if (this.animT <= 0) { this.animT = 2.5; const live = this.animals.filter(a => !a.dead); if (live.length < want) this.spawnAnimal(); for (const a of live) if (!ps.some(p => Math.hypot(p.cur.p.x - a.x, p.cur.p.z - a.z) < 230)) { a.dead = 2; a.deadT = 99; } }
    for (const a of this.animals) {
      if (a.dead) { a.deadT += dt; continue; }
      let tx = 0, tz = 0, scared = false;
      for (const p of ps) { const dx = a.x - p.cur.p.x, dz = a.z - p.cur.p.z, d = Math.hypot(dx, dz); if (d < (p.seat ? 24 : (p.input.bk & BK.sprint ? 18 : 12))) { scared = true; tx += dx / (d || 1); tz += dz / (d || 1); } }
      for (const z of this.zs) { if (z.dead) continue; const dx = a.x - z.x, dz = a.z - z.z, d = Math.hypot(dx, dz); if (d < 10) { scared = true; tx += dx / (d || 1); tz += dz / (d || 1); } }
      a.t -= dt;
      if (scared) { a.st = 2; a.fear = 3.5; a.dir = Math.atan2(tx, tz) + (Math.random() - 0.5) * 0.25; }
      else if (a.fear > 0) { a.fear -= dt; a.st = 2; if (a.fear <= 0) { a.st = 1; a.t = 2; } }
      else if (a.t <= 0) { a.t = 3 + Math.random() * 6; a.st = Math.random() < 0.55 ? 0 : 1; if (a.st === 1) a.dir += (Math.random() - 0.5) * 2.2; }
      const spd = a.st === 2 ? 7.6 : a.st === 1 ? 1.3 : 0;
      if (spd) {
        const nx = a.x + Math.sin(a.dir) * spd * dt, nz = a.z + Math.cos(a.dir) * spd * dt, ny = this.T.at(nx, nz);
        if (ny < 0.7 || Math.abs(ny - a.y) > spd * dt * 2.2 + 0.25) { a.dir += Math.PI * (0.6 + Math.random() * 0.8); a.t = 0.6; }
        else { a.x = nx; a.z = nz; a.y = ny; }
      }
      let dy = a.dir - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * Math.min(1, dt * (a.st === 2 ? 8 : 3));
      for (const v of w.vehicles) { if (v.kind !== 'car') continue; const t = v.body.translation(), lv = v.body.linvel(); if (Math.abs(t.x - a.x) < 2.2 && Math.abs(t.z - a.z) < 2.2 && Math.abs(t.y - a.y - 0.6) < 2 && Math.hypot(lv.x, lv.z) > 5) { this.hitAnimal(a, v.driver, 9); break; } }
    }
    this.animals = this.animals.filter(a => !a.dead || a.deadT < 6);
  }
  spawnAnimal() {
    const ps = this.w.players, p = ps[Math.floor(Math.random() * ps.length)], T = this.T;
    for (let k = 0; k < 16; k++) {
      const a = Math.random() * Math.PI * 2, d = 45 + Math.random() * 90, x = p.cur.p.x + Math.cos(a) * d, z = p.cur.p.z + Math.sin(a) * d, y = T.at(x, z);
      if (y < 2 || y > 55 || Math.abs(T.at(x + 3, z) - T.at(x - 3, z)) + Math.abs(T.at(x, z + 3) - T.at(x, z - 3)) > 2.5 || ps.some(q => Math.hypot(q.cur.p.x - x, q.cur.p.z - z) < 35)) continue;
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) { const x2 = x + (Math.random() - 0.5) * 6, z2 = z + (Math.random() - 0.5) * 6; this.animals.push({ id: this.aid++, x: x2, y: T.at(x2, z2), z: z2, yaw: Math.random() * 6.28, dir: Math.random() * 6.28, st: 0, t: Math.random() * 3, hp: 2, fear: 0, buck: Math.random() < 0.35, dead: 0, deadT: 0 }); }
      return;
    }
  }
  hitAnimal(a, p, dmg) {
    if (a.dead) return; a.hp -= dmg; a.fear = 5; a.st = 2; if (p) a.dir = Math.atan2(a.x - p.cur.p.x, a.z - p.cur.p.z);
    this.w.ev('deerhit', { x: a.x, y: a.y + 1, z: a.z }, p ? p.slot : -1, a.id);
    if (a.hp <= 0) { a.dead = 1; a.deadT = 0; if (p) { const d = this.info(p); d.inv[2] += 3; this.w.ev('meat', { x: a.x, y: a.y + 1, z: a.z }, p.slot, d.inv[2]); } }
  }
  /* ---------------- supply crates ---------------- */
  dropCrates(first) {
    const w = this.w, ps = w.players; if (!ps.length) return;
    const n = Math.min(8 - this.crates.filter(c => !c.open && c.kind !== 3).length, (first ? 2 : 3) + Math.max(0, ps.length - 1));
    let partNeed = PARTS - this.parts - this.crates.filter(c => c.kind === 1 && !c.open).length;
    for (let i = 0; i < n; i++) { const kind = partNeed > 0 && i === 0 ? 1 : 0; if (this.dropCrate(kind, first ? 22 : 30, first ? 60 : 95)) { if (kind) partNeed--; } }
    w.ev('crates', null, -1, n);
  }
  dropCrate(kind, dmin, dmax, at) {
    const ps = this.w.players;
    for (let k = 0; k < 30; k++) {
      let x, z;
      if (at) { x = at.x; z = at.z; } else { const p = ps[Math.floor(Math.random() * ps.length)], a = Math.random() * Math.PI * 2, dd = dmin + Math.random() * (dmax - dmin); x = p.cur.p.x + Math.cos(a) * dd; z = p.cur.p.z + Math.sin(a) * dd; }
      const gy = this.T.at(x, z); if (!at && (gy < 1.4 || this.groundAt(x, z, gy + 25) > gy + 0.4 || this.crates.some(c => !c.open && Math.hypot(c.x - x, c.z - z) < 14) || this.nearRadio({ x, y: gy, z }, 6))) continue;
      const y = at ? at.y : gy;
      const c = { id: this.cid++, x: r2(x), y: r2(y), z: r2(z), kind, open: false, h: at ? 0 : 36, openT: 0 };
      this.crates.push(c); return c;
    }
    return null;
  }
  stepCrates(dt) {
    for (const c of this.crates) { if (c.h > 0) c.h = Math.max(0, c.h - dt * 5); if (c.open) c.openT += dt; }
    this.crates = this.crates.filter(c => !c.open || c.openT < 3);
  }
  openCrate(c, p, d) {
    const w = this.w; c.open = true; c.openT = 0; this.stats.crates++;
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    let k = c.kind;
    if (c.kind === 1) { this.parts = Math.min(PARTS, this.parts + 1); d.inv[2] += 1; k = 10 + this.parts; }
    else if (c.kind === 2) { d.inv[0] += 10; d.inv[1] += 10; d.inv[2] += 4; }
    else if (c.kind === 3) { d.inv[0] += rnd(1, 4); d.inv[1] += rnd(1, 3); d.inv[2] += rnd(1, 3); if (this.parts + this.crates.filter(q => q.kind === 1 && !q.open).length < PARTS && Math.random() < 0.2) { this.parts++; k = 10 + this.parts; } }
    else { d.inv[0] += rnd(3, 6); d.inv[1] += rnd(2, 5); d.inv[2] += rnd(1, 3); }
    w.ev('crate', { x: c.x, y: c.y + 1, z: c.z }, p.slot, k);
  }
  /* ---------------- zombies ---------------- */
  stepZombies(dt) {
    const w = this.w, ps = w.players, n = this.night;
    for (const t of this.trees) if (t.regrow > 0 && (t.regrow -= dt) <= 0) t.wood = t.max || 6;
    for (const r of this.rocks) if (r.regrow > 0 && (r.regrow -= dt) <= 0) r.stone = r.max || 5;
    if (this.isNight && ps.length) {
      const target = Math.min(40, 3 + n * 4 + (ps.length - 1) * 3), alive = this.zs.filter(z => !z.dead).length;
      this.spawnT -= dt; if (alive < target && this.spawnT <= 0) { this.spawnT = Math.max(0.5, 2.2 - n * 0.3); this.spawnZombie(); }
    }
    // by day a few zombies lurk in the ruins: loot carefully
    if (!this.isNight && w.wild && this.T.poi && ps.length) { this.lurkT = (this.lurkT || 0) - dt; if (this.lurkT <= 0) { this.lurkT = 3; const L = this.lurked || (this.lurked = new Set());
      this.T.poi.ruins.forEach((R0, i) => { const key = i + ':' + this.night; if (R0.kind === 'camp' || L.has(key)) return; const near = ps.some(p => { const d = Math.hypot(p.cur.p.x - R0.x, p.cur.p.z - R0.z); return d < 80 && d > 28; }); if (!near) return; L.add(key);
        const n = 1 + (this.night >= 2 ? 1 : 0) + (Math.random() < 0.4 ? 1 : 0);
        for (let k = 0, made = 0; k < 12 && made < n; k++) { const a = Math.random() * 6.28, d = 3 + Math.random() * 6, x = R0.x + Math.cos(a) * d, z = R0.z + Math.sin(a) * d, gy = this.groundAt(x, z, R0.y + 6); if (Math.abs(gy - R0.y) > 2.5) continue; if (w.pw.intersectionWithShape({ x, y: gy + 1.25, z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Capsule(0.5, 0.36), R.QueryFilterFlags.EXCLUDE_SENSORS)) continue; this.addZombie(x, gy + 0.12, z, a + Math.PI, 0); made++; } }); } }
    this.boss = null;
    for (const z of this.zs) {
      if (z.dead) continue;
      if (z.kind === 3) this.boss = z;
      if (z.burn > 0) { z.burn -= dt; if (z.burn <= 0) { this.killZombie(z, 'zburn'); continue; } }
      // nearest player who is still standing
      let tgt = null, td = z.kind === 3 ? 140 : this.isNight ? 70 : 26;
      for (const p of ps) { if (!this.alive(p) || this.info(p).safeT > 0) continue; const d = Math.hypot(p.cur.p.x - z.x, p.cur.p.z - z.z); if (d < td) { td = d; tgt = p; } }
      this.moveZombie(z, dt, tgt);
      if (!tgt || tgt.seat) continue;
      const Z = ZT[z.kind], sc = Z.scale; z.atk -= dt;
      if (td < 1.1 + sc * 0.3 && Math.abs(tgt.cur.p.y - (z.y + 0.9 * sc)) < 1.2 + sc * 0.6 && z.atk <= 0 && !(z.burn > 0)) {
        z.atk = z.kind === 1 ? 1.0 : z.kind === 3 ? 1.5 : 1.35; z.swing = 0.45;
        const dx = tgt.cur.p.x - z.x, dz = tgt.cur.p.z - z.z, d = Math.hypot(dx, dz) || 1, kb = Z.kb;
        tgt.body.applyImpulse({ x: dx / d * 150 * kb, y: 80 * kb, z: dz / d * 150 * kb }, true); tgt.dizzy = Math.max(tgt.dizzy || 0, 0.3); if (kb > 1.5) tgt.launched = 0.4;
        this.hurt(tgt, Z.dmg(n), 'zombie');
      }
    }
    // cars run zombies over (not the king)
    for (const v of w.vehicles) { const lv = v.body.linvel(); if (Math.hypot(lv.x, lv.z) < 6) continue; const t = v.body.translation(); for (const z of this.zs) if (!z.dead && z.kind !== 3 && Math.hypot(z.x - t.x, z.z - t.z) < 2.3 && Math.abs(z.y + 1 - t.y) < 2) { if (z.kind === 2) { z.hp -= 4; z.kx = lv.x * 0.6; z.kz = lv.z * 0.6; if (z.hp > 0) continue; } this.killZombie(z, 'zsplat'); } }
    for (const z of this.zs) if (z.dead) z.deadT = (z.deadT || 0) + dt;
    this.zs = this.zs.filter(z => { if (!z.dead || (z.gone >= 0 && z.deadT < 4)) return true; const m = this.zvis.get(z.id); if (m) { this.w.root.remove(m); this.zvis.delete(z.id); } return false; });
  }
  // spike traps hurt any zombie that walks over them and wear out
  stepSpikes(dt) {
    for (const b of this.blocks.values()) {
      if (b.t !== 4) continue;
      for (const z of this.zs) {
        if (z.dead) continue; const sc = ZT[z.kind].scale;
        if (Math.hypot(z.x - b.x, z.z - b.z) > 0.6 + sc * 0.35 || Math.abs(z.y - b.y) > 1) continue;
        z.spikeT = (z.spikeT || 0) - dt; if (z.spikeT > 0) continue;
        z.spikeT = 0.6; z.hp -= 1; z.hurt = 0.25; b.hp--; this.w.ev('spike', { x: z.x, y: z.y + 0.6, z: z.z }, -1, z.id);
        if (z.hp <= 0) this.killZombie(z, 'zdie');
        if (b.hp <= 0) { this.removeBlock(b.id); this.w.ev('blkx', b, -1, b.id); break; }
      }
    }
  }
  spawnZombie(force) {
    const w = this.w, ps = w.players.filter(p => this.alive(p)), all = ps.length ? ps : w.players; if (!all.length) return;
    const p = all[Math.floor(Math.random() * all.length)], fog = w.wx === 'fog', n = this.night;
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * Math.PI * 2, d = (fog ? 18 : 26) + Math.random() * 22, x = p.cur.p.x + Math.cos(a) * d, z = p.cur.p.z + Math.sin(a) * d, gy = this.T.at(x, z);
      if (gy < 0.8 || this.nearTorch({ x, z }, 12)) continue;
      if (w.players.some(q => Math.hypot(q.cur.p.x - x, q.cur.p.z - z) < (fog ? 14 : 20))) continue;
      const g2 = this.groundAt(x, z, gy + 20); if (g2 > gy + 0.4) continue; // a roof, a rock or a tree is standing here
      const kind = force ?? (n >= 3 && Math.random() < 0.12 + (n - 3) * 0.04 ? 2 : Math.random() < 0.08 + n * 0.05 ? 1 : 0);
      const sc = ZT[kind].scale;
      if (w.pw.intersectionWithShape({ x, y: gy + 1.25 * sc, z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Capsule(0.5 * sc, 0.36 * sc), R.QueryFilterFlags.EXCLUDE_SENSORS)) continue;
      const zb = this.addZombie(x, gy + 0.12, z, a + Math.PI, kind);
      if (kind === 3) { zb.hp += Math.max(0, w.players.length - 1) * 25; zb.maxHp = zb.hp; w.ev('boss', { x, y: gy + 2, z }, -1, zb.id); }
      return zb;
    }
  }
  addZombie(x, y, z, yaw, kind = 0) {
    if (kind === true) kind = 1; else if (kind === false) kind = 0;
    const id = this.zid++, Z = ZT[kind], sc = Z.scale, n = this.night;
    const body = this.w.pw.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + 0.9 * sc, z));
    const col = this.w.pw.createCollider(R.ColliderDesc.capsule(0.5 * sc, 0.33 * sc).setCollisionGroups(G_WORLD), body);
    const z0 = { id, x, y, z, vy: 0, yaw, kind, hp: Z.hp(n), spd: Z.spd(n), run: kind === 1, body, col, atk: 0.5, stuck: 0, side: 0, sideT: 0, kx: 0, kz: 0, hurt: 0, swing: 0, st: 0 };
    z0.maxHp = z0.hp;
    this.zs.push(z0); this.w.ev('zspawn', { x, y: y + 1, z }, -1, id); return z0;
  }
  moveZombie(z, dt, tgt) {
    if (z.dead) return;
    const Z = ZT[z.kind], sc = Z.scale, wx = this.w.wx;
    let dx = 0, dz = 0, spd = z.spd * (wx === 'rain' || wx === 'storm' ? 1.08 : 1);
    if (tgt && !(z.burn > 0) && !this.over) { dx = tgt.cur.p.x - z.x; dz = tgt.cur.p.z - z.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; if (d < 0.9 + sc * 0.2) { dx *= 0.1; dz *= 0.1; } }
    else { z.wander = (z.wander ?? Math.random() * 6) + dt * 0.3; dx = Math.sin(z.wander); dz = Math.cos(z.wander); spd *= 0.35; }
    if (z.burn > 0) spd *= 0.3;
    if (this.nearTorch(z, 5) && z.kind !== 3) spd *= 0.5;
    if (z.sideT > 0) { z.sideT -= dt; const c = Math.cos(z.side), s = Math.sin(z.side), ndx = dx * c - dz * s, ndz = dx * s + dz * c; dx = ndx; dz = ndz; }
    z.vy = Math.max(-20, z.vy - 18 * dt);
    let mx = dx * spd * dt + z.kx * dt, mz = dz * spd * dt + z.kz * dt; z.kx *= Math.max(0, 1 - dt * 6); z.kz *= Math.max(0, 1 - dt * 6);
    if (z.hurt > 0) { z.hurt -= dt; mx *= 0.3; mz *= 0.3; }
    this.cc.computeColliderMovement(z.col, { x: mx, y: z.vy * dt, z: mz }, R.QueryFilterFlags.EXCLUDE_SENSORS);
    const mv = this.cc.computedMovement(); if (this.cc.computedGrounded()) z.vy = 0;
    const want = Math.hypot(mx, mz), got = Math.hypot(mv.x, mv.z);
    z.x += mv.x; z.y += mv.y; z.z += mv.z; if (z.y < -30) { this.killZombie(z, 'zburn'); return; }
    z.body.setNextKinematicTranslation({ x: z.x, y: z.y + 0.9 * sc, z: z.z });
    if (want > 1e-4) { const ty = Math.atan2(dx, dz); let d = ty - z.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); z.yaw += d * Math.min(1, dt * 6); }
    z.moving = got / dt;
    // blocked: chew through player-built blocks, or try to walk around
    if (want > 0.01 * dt && got < want * 0.3 && tgt) {
      z.stuck += dt;
      if (z.stuck > 0.35) {
        let blk = null, bd = 1.2 + sc * 0.5;
        for (const b of this.blocks.values()) { if (b.t !== 1 && b.t !== 2) continue; const ex = b.x - z.x, ez = b.z - z.z, d = Math.hypot(ex, ez); if (d < bd && Math.abs(b.y - (z.y + 0.8 * sc)) < 1.2 + sc * 0.4 && (ex * dx + ez * dz) / (d || 1) > 0.3) { bd = d; blk = b; } }
        if (blk) { z.chew = (z.chew || 0) + dt; z.swing = Math.max(z.swing, 0.2); if (z.chew > 0.9) { z.chew = 0; blk.hp -= Z.chew; this.w.ev('blkhit', blk, -1, blk.id); if (blk.hp <= 0) { this.removeBlock(blk.id); this.w.ev('blkx', blk, -1, blk.id); } } }
        else if (z.sideT <= 0) { z.side = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.6); z.sideT = 0.9; }
        if (!blk && z.stuck > 2.5) { z.y += 0.3 * dt * 10; z.vy = 0; } // wriggle free of anything it got wedged in
        if (!blk && z.stuck > 8 && z.kind !== 3) { this.killZombie(z, 'zgone'); return; }
      }
    } else { z.stuck = 0; z.chew = 0; }
    z.swing = Math.max(0, z.swing - dt);
    z.st = z.swing > 0 ? 1 : z.moving > 0.3 ? 0 : 2;
  }
  killZombie(z, why) {
    if (z.dead) return; z.dead = true; z.gone = 0; try { this.w.pw.removeRigidBody(z.body); } catch (e) {}
    if (why === 'zdie' || why === 'zsplat') this.stats.kills++;
    this.w.ev(why, { x: z.x, y: z.y + 1, z: z.z }, -1, z.id);
    if (z.kind === 3 && why !== 'zgone') { this.dropCrate(2, 0, 0, { x: z.x, y: z.y, z: z.z }); this.w.ev('bossdie', { x: z.x, y: z.y + 2, z: z.z }, -1, z.id); }
  }
  // a life is used: respawn at the radio tower with half your things
  down(p) {
    const w = this.w;
    if (this.lives <= 0) { this.over = -1; w.ev('svover', p.cur.p, p.slot, this.night); return; }
    this.lives--; const d = this.info(p); d.inv[0] = Math.floor(d.inv[0] / 2); d.inv[1] = Math.floor(d.inv[1] / 2); d.hp = 6; d.hunger = Math.max(d.hunger, 4); d.down = 0; d.safeT = 10;
    w.ev('down', p.cur.p, p.slot, this.lives); w.respawnPlayer(p);
    const fires = [...this.blocks.values()].filter(b => b.t === 5), a = Math.random() * Math.PI * 2;
    if (fires.length) { const f = fires[fires.length - 1]; p.teleport(f.x + Math.cos(a) * 2.2, f.y + 1.4, f.z + Math.sin(a) * 2.2); for (const z of this.zs) { if (z.dead || z.kind === 3) continue; const dx = z.x - f.x, dz = z.z - f.z, dd = Math.hypot(dx, dz); if (dd < 12) { z.kx = dx / (dd || 1) * 14; z.kz = dz / (dd || 1) * 14; z.hurt = 0.6; } } }
    else if (!this.w.wild) p.teleport(this.radio.x + Math.cos(a) * 3, this.radio.y + 1.4, this.radio.z + (3.5 + Math.sin(a) * 1.5) * this.radioPos.f);
  }
  /* ---------------- network ---------------- */
  snap(s, full) {
    const ps = this.w.players;
    s.sv = { c: Math.round(this.clock * 10) / 10, n: this.night, nt: this.isNight ? 1 : 0, lv: this.lives, ov: this.over, pt: this.parts, rf: this.radioFixed ? 1 : 0,
      pl: ps.map(p => { const d = this.info(p); return [p.id, d.hp, Math.round(d.hunger * 10), d.inv[0], d.inv[1], d.inv[2], d.tools, Math.ceil(d.down), d.kills, Math.round(d.useK * 100), d.useKind]; }),
      z: this.zs.filter(z => !z.dead).map(z => [z.id, r2(z.x), r2(z.y), r2(z.z), r2(z.yaw), z.st | (z.burn > 0 ? 4 : 0) | (z.kind << 3)]),
      bh: this.boss ? [Math.max(0, this.boss.hp), this.boss.maxHp] : 0,
      cr: this.crates.map(c => [c.id, c.x, c.y, c.z, c.kind, c.open ? 1 : 0, Math.round(c.h * 10) / 10]),
      st: [this.stats.kills, this.stats.built, this.stats.crates] };
    if (this.animals.length || full) s.sv.an = this.animals.map(a => [a.id, r2(a.x), r2(a.y), r2(a.z), r2(a.yaw), a.dead ? 3 : a.st, a.buck ? 1 : 0]);
    if (this.bushes.length && (full || this.bbDirty)) { s.sv.bb = this.bushes.map(b => b.berries).join(''); this.bbDirty = false; }
    if (full) s.sb = [...this.blocks.values()].map(b => [b.id, b.t, r2(b.x), r2(b.y), r2(b.z), b.ix, b.iz, r2(b.base)]);
  }
  apply(s) {
    const v = s.sv; if (!v) return;
    this.clock = v.c; this.night = v.n; this.isNight = !!v.nt; this.lives = v.lv; this.over = v.ov; this.parts = v.pt | 0; this.radioFixed = !!v.rf;
    for (const a of v.pl || []) { const d = this.info(a[0]); d.hp = a[1]; d.hunger = a[2] / 10; d.inv = [a[3], a[4], a[5]]; d.tools = a[6]; d.down = a[7]; d.kills = a[8]; d.useK = a[9] / 100; d.useKind = a[10] || ''; }
    const seen = new Set();
    for (const [id, x, y, z, yaw, st] of v.z) { seen.add(id); let q = this.zs.find(o => o.id === id); if (!q) { q = { id, x, y, z, yaw, tx: x, ty: y, tz: z, tyaw: yaw, st, kind: st >> 3 }; this.zs.push(q); } q.tx = x; q.ty = y; q.tz = z; q.tyaw = yaw; q.st = st & 3; q.burn = st & 4 ? 1 : 0; q.kind = (st >> 3) & 3; q.run = q.kind === 1; }
    for (const q of this.zs) if (!seen.has(q.id) && !q.dead) { q.dead = true; q.gone = 0; }
    this.bossHp = v.bh || 0;
    const cs = new Set(); for (const [id, x, y, z, kind, open, h] of v.cr || []) { cs.add(id); let c = this.crates.find(o => o.id === id); if (!c) { c = { id, x, y, z, kind, open: !!open, h, openT: 0 }; this.crates.push(c); } c.open = !!open; c.h = h; }
    this.crates = this.crates.filter(c => cs.has(c.id) || (c.open && c.openT < 3));
    if (v.st) this.stats = { kills: v.st[0], built: v.st[1], crates: v.st[2] };
    if (v.an) { const seenA = new Set(); for (const [id, x, y, z, yaw, st, buck] of v.an) { seenA.add(id); let a = this.animals.find(o => o.id === id); if (!a) { a = { id, x, y, z, yaw, buck: !!buck, deadT: 0 }; this.animals.push(a); } a.tx = x; a.ty = y; a.tz = z; a.tyaw = yaw; a.st = st; if (st === 3 && !a.dead) { a.dead = 1; a.deadT = 0; } } for (const a of this.animals) if (!seenA.has(a.id)) { a.dead = 2; a.deadT = 99; } this.animals = this.animals.filter(a => seenA.has(a.id)); }
    if (typeof v.bb === 'string') this.bushes.forEach((b, i) => { b.berries = +v.bb[i] || 0; });
    if (s.sb) { const ids = new Set(s.sb.map(b => b[0])); for (const id of [...this.blocks.keys()]) if (!ids.has(id)) this.removeBlock(id); for (const [id, t, x, y, z, ix, iz, base] of s.sb) this.addBlock(id, t, x, y, z, ix, iz, base); }
  }
  /* ---------------- visuals (host and clients) ---------------- */
  crateMesh(kind) {
    const g = new THREE.Group(), gold = kind === 1, wood = this.matWood;
    if (kind === 3) { // an old chest with iron bands
      const old = this.chestMat || (this.chestMat = new THREE.MeshStandardMaterial({ map: wood.map, color: '#8a6a4a', roughness: 0.85 })), iron = this.ironMat || (this.ironMat = new THREE.MeshStandardMaterial({ color: '#3d3b38', metalness: 0.7, roughness: 0.55 }));
      const box = new THREE.Mesh(rbox(1.0, 0.55, 0.62, 0.03), old); box.position.y = 0.28; g.add(box);
      const lid = new THREE.Group(); lid.position.set(0, 0.55, -0.31); g.add(lid); const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 1.0, 12, 1, false, 0, Math.PI), old); lm.rotation.z = Math.PI / 2; lm.position.z = 0.31; lid.add(lm);
      for (const sx of [-0.36, 0.36]) { const b = new THREE.Mesh(rbox(0.07, 0.58, 0.66, 0.01), iron); b.position.set(sx, 0.28, 0); g.add(b); }
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.05), iron); lock.position.set(0, 0.5, 0.33); g.add(lock);
      g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.rotation.y = (kind * 13 + this.cid) % 6;
      g.userData = { lid, chute: new THREE.Group(), beam: { material: {} }, noBatch: true }; return g;
    }
    const box = new THREE.Mesh(rbox(1.1, 0.85, 0.8, 0.05), gold ? new THREE.MeshStandardMaterial({ color: '#d9a43a', metalness: 0.5, roughness: 0.45, map: wood.map }) : kind === 2 ? new THREE.MeshStandardMaterial({ color: '#8a5ad6', roughness: 0.5, map: wood.map }) : wood); box.position.y = 0.43; g.add(box);
    const band = new THREE.MeshStandardMaterial({ color: '#59636d', metalness: 0.8, roughness: 0.35 });
    for (const s of [-1, 1]) { const b = new THREE.Mesh(rbox(0.08, 0.88, 0.84, 0.02), band); b.position.set(s * 0.4, 0.43, 0); g.add(b); }
    const sym = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ color: gold ? '#ffffff' : '#ff4d4d', transparent: true, opacity: 0.9 })); sym.position.set(0, 0.45, 0.41); g.add(sym);
    // parachute while falling
    const chute = new THREE.Group(); const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ color: gold ? '#ffcf4d' : '#e8eef3', roughness: 0.8, side: THREE.DoubleSide })); canopy.position.y = 3.2; chute.add(canopy);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, line = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.6, 3), band); line.position.set(Math.cos(a) * 0.7, 2.05, Math.sin(a) * 0.7); line.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); chute.add(line); }
    g.add(chute);
    // a light beam so you can spot it from far away
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.5, 30, 12, 1, true), new THREE.MeshBasicMaterial({ color: gold ? '#ffd35a' : kind === 2 ? '#c69bff' : '#bfe6ff', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })); beam.position.y = 15; g.add(beam);
    g.traverse(o => { if (o.isMesh && o !== beam) { o.castShadow = true; o.receiveShadow = true; } });
    g.userData = { chute, beam, noBatch: true }; return g;
  }
  // the local player's build preview (set by the game every frame while a build key is held)
  setPreview(pos, yaw, type) { this.prev = type ? { pos, yaw, type } : null; }
  visual(dt, client) {
    const w = this.w, g = w.gfx;
    if (g.setDayNight) g.setDayNight(this.dayK(), this.sunArc(), w.waterMesh);
    const cam = [...w.views.values()][0], cp = cam ? cam.root.position : new V3();
    for (const z of this.zs) {
      let m = this.zvis.get(z.id); const Z = ZT[z.kind || 0];
      if (!m) {
        m = zombieMesh(z.id); m.userData.noBatch = true; w.root.add(m); this.zvis.set(z.id, m); m.position.set(z.x, z.y, z.z); m.scale.setScalar(this.instant ? Z.scale : 0.01);
        if (z.kind === 2) { m.userData.skin.color.multiplyScalar(0.78); m.userData.cloth.color.set('#4a3f38'); }
        if (z.kind === 3) { const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#ffcf4d', metalness: 0.9, roughness: 0.25, emissive: '#7a5200', emissiveIntensity: 0.6, side: THREE.DoubleSide })); crown.position.y = 0.3; m.userData.head.add(crown); m.userData.skin.color.set('#6f8a5c'); m.userData.cloth.color.set('#5b1f2a'); }
      }
      if (client && !z.dead) { const k = Math.min(1, dt * 10); z.x += (z.tx - z.x) * k; z.y += (z.ty - z.y) * k; z.z += (z.tz - z.z) * k; let d = z.tyaw - z.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); z.yaw += d * k; }
      const u = m.userData, prevX = m.position.x, prevZ = m.position.z;
      if (z.dead) { z.gone = (z.gone || 0) + dt; m.rotation.x = Math.min(1.5, z.gone * 4); m.position.y -= dt * (z.gone > 0.5 ? 1.2 : 0); if (z.gone > 1.6) { w.root.remove(m); this.zvis.delete(z.id); z.gone = -1; } continue; }
      m.position.set(z.x, z.y, z.z); m.rotation.y = z.yaw; m.scale.setScalar(Math.min(Z.scale, m.scale.x + dt * 3 * Z.scale));
      const sp = Math.hypot(m.position.x - prevX, m.position.z - prevZ) / Math.max(dt, 1e-3) / Z.scale; u.phase += dt * (1.5 + sp * 2.2);
      const ph = u.phase, walk = Math.min(1, sp / 2);
      u.legs[0].rotation.x = Math.sin(ph) * 0.6 * walk; u.legs[1].rotation.x = -Math.sin(ph) * 0.6 * walk;
      const atk = z.st === 1;
      u.arms.forEach((a, i) => { a.rotation.x = atk ? -1.9 + Math.sin(this.t * 18 + i) * 0.5 : -1.35 + Math.sin(ph + i * 1.7) * 0.12; a.rotation.z = (i ? -1 : 1) * (atk ? 0.15 : 0.08); });
      u.root.rotation.z = Math.sin(ph * 0.5) * 0.09 * (z.run ? 0.5 : 1); u.root.rotation.x = z.run ? 0.25 : z.kind >= 2 ? 0.2 : 0.12; u.head.rotation.z = Math.sin(ph * 0.5 + 1) * 0.2;
      const burn = z.burn > 0; u.skin.emissive.set(burn ? '#ff5a1f' : '#3b5226'); u.skin.emissiveIntensity = burn ? 0.6 + Math.random() * 0.4 : 0.32;
      if (burn && Math.random() < dt * 14) g.fx.emit({ p: new V3(z.x + (Math.random() - 0.5) * 0.5, z.y + 1 + Math.random(), z.z + (Math.random() - 0.5) * 0.5), v: new V3(0, 1.5 + Math.random(), 0), life: 0.9, size: 0.12, col: Math.random() < 0.5 ? '#ff8a2a' : '#555555', g: 0.01, drag: 0.4 });
    }
    if (client) this.zs = this.zs.filter(z => !(z.dead && z.gone < 0));
    // zombie groans nearby
    this.t += client ? dt : 0; this.groanT -= dt;
    if (this.groanT <= 0) { this.groanT = 1.6 + Math.random() * 2.4; const near = this.zs.filter(z => !z.dead && Math.hypot(z.x - cp.x, z.z - cp.z) < 26); if (near.length && w.sfxLocal) { const z = near[Math.floor(Math.random() * near.length)]; w.sfxLocal(z.kind === 3 ? 'zroar' : 'zgroan', { x: z.x, y: z.y + 1.5, z: z.z }, z.kind); } }
    // blocks pop in; torch flames flicker; the nearest torches cast real light
    const torches = [];
    for (const b of this.blocks.values()) { const m = this.bvis.get(b.id); if (!m) continue; if (b.pop < 1) { b.pop = this.instant ? 1 : Math.min(1, b.pop + dt * 6); const k = b.pop; m.scale.setScalar(0.3 + 0.7 * k * (1.15 - 0.15 * k)); }
      if (b.t === 3 || b.t === 5) { const f = m.userData.flame; f.scale.set(1, 0.85 + Math.random() * 0.35, 1); torches.push(b); if (b.t === 5) { f.rotation.y += dt * 2; if (Math.random() < dt * 9) g.fx.emit({ p: new V3(b.x + (Math.random() - 0.5) * 0.4, b.y + 0.5, b.z + (Math.random() - 0.5) * 0.4), v: new V3((Math.random() - 0.5) * 0.4, 1.6 + Math.random() * 1.4, (Math.random() - 0.5) * 0.4), life: 1.2, size: 0.03, col: '#ffb347', drag: 0.3 }); } } }
    torches.sort((a, b) => Math.hypot(a.x - cp.x, a.z - cp.z) - Math.hypot(b.x - cp.x, b.z - cp.z));
    const k = this.dayK();
    for (let i = 0; i < 4; i++) {
      let L = this.lights[i]; if (!L) { L = new THREE.PointLight('#ffae5a', 0, 14, 1.6); L.castShadow = false; w.root.add(L); this.lights[i] = L; }
      const b = torches[i]; if (b) { const fire = b.t === 5; L.position.set(b.x, b.y + (fire ? 1.0 : 1.6), b.z); L.distance = fire ? 24 : 14; L.color.set(fire ? '#ff9a48' : '#ffae5a'); L.intensity = (fire ? 13 + Math.random() * 4 : 6 + Math.random() * 1.5) * (0.25 + k); } else L.intensity = 0;
    }
    // supply crates: parachute down, then glow until opened
    const live = new Set();
    for (const c of this.crates) {
      live.add(c.id); let m = this.cvis.get(c.id);
      if (!m) { m = this.crateMesh(c.kind); w.root.add(m); this.cvis.set(c.id, m); m.userData.y = c.y + c.h; }
      if (client && c.open) c.openT += dt;
      const ty = c.y + c.h; m.userData.y += (ty - m.userData.y) * Math.min(1, dt * 8); m.position.set(c.x, m.userData.y, c.z);
      if (c.kind === 3) { if (c.open) { m.userData.lid.rotation.x = Math.max(-1.9, m.userData.lid.rotation.x - dt * 6); if (c.openT > 1.5) m.scale.setScalar(Math.max(0.01, 1 - (c.openT - 1.5) * 0.7)); } continue; }
      m.userData.chute.visible = c.h > 0.05; m.rotation.y = c.h > 0 ? Math.sin(this.t * 0.8 + c.id) * 0.25 : m.rotation.y; m.rotation.z = c.h > 0 ? Math.sin(this.t * 1.3 + c.id) * 0.06 : 0;
      m.userData.beam.material.opacity = c.open ? Math.max(0, 0.22 - c.openT * 0.1) : 0.16 + Math.sin(this.t * 3 + c.id) * 0.06;
      if (c.open) { m.scale.setScalar(Math.max(0.01, 1 - c.openT * 0.6)); }
    }
    for (const [id, m] of this.cvis) if (!live.has(id)) { w.root.remove(m); this.cvis.delete(id); }
    // deer
    const liveA = new Set();
    for (const a of this.animals) {
      liveA.add(a.id); let m = this.avis.get(a.id);
      if (!m) { m = deerMesh(a.buck); w.root.add(m); this.avis.set(a.id, m); m.position.set(a.x, a.y, a.z); m.userData.ph = Math.random() * 6; }
      if (client && a.tx != null && !a.dead) { const kk = Math.min(1, dt * 10); a.x += (a.tx - a.x) * kk; a.y += (a.ty - a.y) * kk; a.z += (a.tz - a.z) * kk; let dy = a.tyaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * kk; }
      if (client && a.dead) a.deadT += dt;
      const u = m.userData, sp = Math.hypot(a.x - m.position.x, a.z - m.position.z) / Math.max(dt, 1e-3);
      m.position.set(a.x, a.y, a.z); m.rotation.y = a.yaw;
      if (a.dead) { m.rotation.z = Math.min(1.45, m.rotation.z + dt * 5); m.position.y = a.y - Math.max(0, a.deadT - 3.5) * 0.4; continue; }
      u.ph += dt * (sp > 4 ? 11 : 2.2 + sp * 3); const run = sp > 4, k2 = Math.min(1, sp / 1.5);
      u.legs.forEach((L, i) => { const ph = u.ph + (run ? (i < 2 ? 0 : Math.PI * 0.85) + (i % 2) * 0.35 : (i === 0 || i === 3 ? 0 : Math.PI)); L.piv.rotation.x = Math.sin(ph) * (run ? 0.8 : 0.42) * k2; L.lo.rotation.x = Math.max(0, -Math.cos(ph)) * (run ? 0.9 : 0.5) * k2; });
      const graze = a.st === 0; u.neck.rotation.x += ((graze ? 1.05 + Math.sin(this.t * 0.7 + a.id) * 0.08 : run ? 0.25 : -0.1) - u.neck.rotation.x) * Math.min(1, dt * 3);
      m.position.y += run ? Math.abs(Math.sin(u.ph)) * 0.12 : 0;
    }
    for (const [id, m] of this.avis) if (!liveA.has(id)) { w.root.remove(m); this.avis.delete(id); }
    // berries come and go
    if (this.berryIM) { let dirty = false; const mx = this.mx4 || (this.mx4 = new THREE.Matrix4()); for (const b of this.bushes) { const on = b.berries > 0; if (on === b.shown) continue; b.shown = on; mx.makeTranslation(b.x, b.y - 0.05, b.z); if (!on) mx.scale(new V3(0.001, 0.001, 0.001)); this.berryIM.setMatrixAt(b.i, mx); dirty = true; } if (dirty) this.berryIM.instanceMatrix.needsUpdate = true; }
    // the radio: blinking red until it's repaired, then green with radio waves
    const rv = this.radioVis;
    if (rv) { const on = this.radioFixed; rv.lamp.material.color.set(on ? '#3dff7a' : (Math.sin(this.t * 4) > 0 ? '#ff3020' : '#3a0a06')); rv.screen.material.color.set(on ? '#1d6b3a' : this.parts >= PARTS ? '#6b5a1d' : '#2a1612');
      rv.waves.forEach((r, i) => { const ph = ((this.t * 0.6 + i / 3) % 1); r.scale.setScalar(0.5 + ph * 5); r.material.opacity = on ? (1 - ph) * 0.7 : 0; }); }
    // build preview
    const pv = this.prev;
    if (pv) {
      const c = this.cellFor(pv.pos, pv.yaw, pv.type);
      if (!this.ghost) { this.ghost = new THREE.Mesh(rbox(GRID, GRID, GRID, 0.06), new THREE.MeshBasicMaterial({ color: '#7dff9a', transparent: true, opacity: 0.32, depthWrite: false })); this.ghostFlat = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 16), this.ghost.material); w.root.add(this.ghost); w.root.add(this.ghostFlat); }
      const flat = pv.type === 3 || pv.type === 4; this.ghost.visible = !flat; this.ghostFlat.visible = flat;
      (flat ? this.ghostFlat : this.ghost).position.set(c.x, flat ? c.y + 0.06 : c.y, c.z);
      this.ghost.material.color.set(c.ok ? '#7dff9a' : '#ff6b6b'); this.ghost.material.opacity = 0.26 + Math.sin(this.t * 8) * 0.06;
    } else if (this.ghost) { this.ghost.visible = false; this.ghostFlat.visible = false; }
  }
}
