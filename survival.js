// Survival mode: gather wood and stone, pick berries, hunt, fish, cook and drink, craft tools, a bow and armour,
// build walls, torches, spike traps and campfires, find the three radio parts, repair the radio tower and live
// until the rescue ship comes. Zombies rise out of the ground at night, wolves hunt in packs, boars charge.
// Host-authoritative like everything else: the host runs the creatures and the clock, clients get a compact snapshot.
import R from './vendor/rapier.mjs';
import { THREE, torchMesh, rbox, surf } from './gfx.js';
import { berryGeo, berryMat, campfireMesh, FELL, fellSet, fellGrow } from './nature.js';
import { zombieRig, animZombie, zombieMatState, zombieShadows, deerRig, wolfRig, boarRig, dogRig, animQuad, toolMesh, armorMesh, lanternMesh } from './fauna.js';
const V3 = THREE.Vector3;
export const DAY = 150, NIGHT = 110, NIGHTS = 5, GRID = 1.25, PARTS = 3;
const G_WORLD = (0x0001 << 16) | 0xffff;
const r2 = v => Math.round(v * 100) / 100;
// difficulty: zombie count, hunger/thirst rates, extra lives, boss health, spawn interval, attack cooldown, wolf packs
export const DIFF = [
  { zc: 0.6, hun: 0.72, thi: 0.72, lives: 2, boss: 0.7, spawn: 1.5, atk: 1.35, wolves: 0.5, lurk: 0.5 },
  { zc: 1, hun: 1, thi: 1, lives: 0, boss: 1, spawn: 1, atk: 1, wolves: 1, lurk: 1 },
  { zc: 1.35, hun: 1.2, thi: 1.25, lives: -1, boss: 1.3, spawn: 0.75, atk: 0.85, wolves: 1.4, lurk: 1.4 }
];
// inventory slots: wood, stone, berries, raw meat/fish, cooked food, water bottles, arrows, hides
export const INV = { wood: 0, stone: 1, berry: 2, raw: 3, cooked: 4, water: 5, arrows: 6, hide: 7, ammo: 8 };
// build items (type: cost [wood, stone], hit points)
// 6: a door (opens for players, zombies have to chew through it), 7: a roof/floor plank laid on top of the walls
export const ITEMS = { 1: { cost: [1, 0], hp: 9 }, 2: { cost: [0, 2], hp: 22 }, 3: { cost: [1, 1], hp: 4 }, 4: { cost: [2, 1], hp: 14 }, 5: { cost: [4, 2], hp: 30 }, 6: { cost: [2, 0], hp: 14 }, 7: { cost: [1, 0], hp: 8 } };
const WALL = t => t === 1 || t === 2 || t === 6;
// crafting: tools are bits in d.tools, arrows are a consumable; cost [wood, stone, hide]
export const RECIPES = [
  { bit: 1, cost: [3, 2, 0], icon: '🪓', key: 'svAxe' }, { bit: 2, cost: [2, 3, 0], icon: '⛏️', key: 'svPick' }, { bit: 4, cost: [2, 4, 0], icon: '🗡️', key: 'svSword' },
  { bit: 8, cost: [3, 1, 0], icon: '🎣', key: 'svRod' }, { bit: 16, cost: [4, 1, 0], icon: '🏹', key: 'svBow' }, { bit: 0, cost: [1, 1, 0], give: [6, 5], icon: '➶', key: 'svArrows' },
  { bit: 32, cost: [2, 0, 3], icon: '🦺', key: 'svArmor' }, { bit: 64, cost: [3, 2, 1], icon: '🏮', key: 'svLantern' },
  { bit: 128, cost: [1, 2, 0], icon: '🔦', key: 'svTorchL' }, { bit: 256, cost: [4, 6, 1], icon: '⚔️', key: 'svBattle' }
];
// what you can hold in your hands (the hotbar): 0 = bare hands / best weapon automatically
export const HELD = [{ bit: 0, icon: '✊', key: 'svHand' }, { bit: 4, icon: '🗡️', key: 'svSword' }, { bit: 256, icon: '⚔️', key: 'svBattle' }, { bit: 16, icon: '🏹', key: 'svBow' }, { bit: 512, icon: '🎯', key: 'svRifle' }, { bit: 128, icon: '🔦', key: 'svTorchL' }];
export const owns = (d, i) => i === 0 || !!(d.tools & HELD[i].bit);
export const TOOLS = RECIPES.slice(0, 3);
// input bits (p.input.bk)
export const BK = { wood: 1, stone: 2, torch: 4, sprint: 8, spike: 16, craft: 32, axe: 64, pick: 128, sword: 256, fire: 512, door: 1024, roof: 2048 };
const BUILD_BITS = [[1, 1], [2, 2], [4, 3], [16, 4], [512, 5], [1024, 6], [2048, 7]];
// zombie kinds: walker, runner, brute, boss (the Zombie King on the last nights), spitter (spits acid from afar),
// leaper (pounces from a few metres away) and the stone golem (huge, smashes walls, throws you around)
export const ZT = [
  { hp: n => 3 + Math.floor(n / 2), spd: n => 2.4 + n * 0.18, dmg: n => n >= 4 ? 2 : 1, scale: 1, chew: 1, kb: 1 },
  { hp: n => 2 + Math.floor(n / 2), spd: n => 4.3 + n * 0.18, dmg: n => n >= 4 ? 2 : 1, scale: 0.94, chew: 1, kb: 1 },
  { hp: n => 12 + n * 2, spd: n => 1.9 + n * 0.1, dmg: n => n >= 5 ? 3 : 2, scale: 1.45, chew: 3, kb: 1.6 },
  { hp: () => 70, spd: () => 2.25, dmg: () => 3, scale: 2.3, chew: 6, kb: 2.2 },
  { hp: n => 4 + Math.floor(n / 2), spd: n => 2.1 + n * 0.12, dmg: () => 1, scale: 1.08, chew: 1, kb: 1, spit: 13 },
  { hp: n => 3 + Math.floor(n / 3), spd: n => 4.6 + n * 0.15, dmg: n => n >= 5 ? 2 : 1, scale: 0.9, chew: 1, kb: 1, leap: 7 },
  { hp: n => 34 + n * 4, spd: n => 1.7 + n * 0.06, dmg: () => 3, scale: 1.95, chew: 5, kb: 2.6 }
];
// animals: deer flee, wolves hunt in packs at night (and fear fire), boars charge when you come close;
// lost dogs wait in the ruins: feed one meat and it follows you, barks at zombies and fights by your side
const AT = [{ hp: 2, meat: 3, run: 7.6 }, { hp: 3, meat: 2, run: 6.8 }, { hp: 4, meat: 3, run: 8.2 }];
const RADIO = { x: -15, z: 26, f: 1 };
const LIM = 735; // edge of the playable sea around the island
const NAVF = R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_KINEMATIC;

export class Survival {
  constructor(w, T) {
    this.w = w; this.T = T; this.clock = 20; this.night = 0; this.isNight = false; this.over = 0; this.lives = 3; this.t = 0; this.diff = 1; this.endless = false;
    this.pd = new Map(); this.zs = []; this.zid = 1; this.blocks = new Map(); this.bid = 1; this.spawnT = 0; this.blockCols = new Set();
    this.crates = []; this.cid = 1; this.parts = 0; this.radioFixed = false; this.radioK = 0; this.bossSpawned = false; this.boss = null;
    this.stats = { kills: 0, built: 0, crates: 0 };
    this.trees = w.trees || []; this.rocks = w.rocks || [];
    this.trees.forEach((t, i) => { t.max = t.wood; t.fid = i + 1; }); this.rocks.forEach((r, i) => { r.max = r.stone; r.fid = 4001 + i; });
    this.radioPos = w.svRadio || RADIO; this.lootSpots = w.svLoot || []; this.bushes = w.bushes || []; this.wells = w.svWells || []; this.lakes = (T.poi && T.poi.lakes) || [];
    this.animals = []; this.aid = 1; this.bbDirty = true; this.avis = new Map(); this.shots = []; this.sid = 1; this.svis = new Map(); this.swingT = new Map();
    if (this.bushes.length) { const im = this.berryIM = new THREE.InstancedMesh(berryGeo(), berryMat(), this.bushes.length), mx = new THREE.Matrix4(); im.userData.noBatch = true; im.castShadow = false; im.receiveShadow = true; this.bushes.forEach((b, i) => { b.i = i; b.shown = true; mx.makeTranslation(b.x, b.y - 0.05, b.z); im.setMatrixAt(i, mx); }); im.computeBoundingSphere(); w.root.add(im); }
    this.zvis = new Map(); this.bvis = new Map(); this.cvis = new Map(); this.lights = []; this.groanT = 2;
    this.cc = w.pw.createCharacterController(0.05); this.cc.enableAutostep(0.4, 0.2, false); this.cc.enableSnapToGround(0.7); this.cc.setSlideEnabled(true); this.cc.setApplyImpulsesToDynamicBodies(true);
    this.matWood = surf('wood', { roughness: 0.8, color: '#ecc79c' });
    this.matStone = surf('stone', { roughness: 0.9, color: '#d8d2c8' });
    this.geoBlock = rbox(GRID, GRID, GRID, 0.06);
    this.buildRadio();
  }
  get D() { return DIFF[this.diff] || DIFF[1]; }
  dayK() { // 0 = full day, 1 = full night, with 14 s dusk/dawn blends
    const c = this.clock, ramp = 14;
    if (c < DAY - ramp) return c < ramp ? 1 - c / ramp * 1 : 0;
    if (c < DAY) return (c - (DAY - ramp)) / ramp;
    return 1;
  }
  sunArc() { const c = this.clock; return c < DAY ? 0.08 + 0.84 * (c / DAY) : 0.92 + 0.16 * ((c - DAY) / NIGHT); }
  info(p) { const id = p.id ?? p; let d = this.pd.get(id); if (!d) { d = { hp: 6, hunger: 6, water: 6, inv: [3, 1, 2, 0, 0, 1, 0, 0, 0], tools: 0, sel: 0, down: 0, kills: 0, useT: 0, useK: 0, useKind: '', hurtT: 9, regT: 0, starveT: 0, thirstT: 0 }; this.pd.set(id, d); } return d; }
  alive(p) { const d = this.info(p); return d.down <= 0; }
  dogOf(id) { return this.animals.find(a => a.type === 3 && !a.dead && a.pet === id) || null; }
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
    const waves = []; for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 40), new THREE.MeshBasicMaterial({ color: '#7dffb0', transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); r.rotation.x = Math.PI / 2; r.position.y = H + 2.9; g.add(r); waves.push(r); }
    this.radioVis = { g, lamp, screen, waves };
  }
  nearRadio(P, r = 2.6) { const R0 = this.radio; return Math.hypot(P.x - R0.x, P.z - (R0.z + 1.4 * this.radioPos.f)) < r && Math.abs(P.y - R0.y) < 3; }
  /* ---------------- host simulation ---------------- */
  step(dt) {
    const w = this.w, ps = w.players; this.t += dt;
    if (!this.livesSet) { this.livesSet = true; this.lives = Math.max(1, 2 + ps.length + this.D.lives); this.seen = new Set(ps.map(p => p.id)); this.dropCrates(true); this.fillLoot(); }
    for (const p of ps) if (!this.seen.has(p.id)) { this.seen.add(p.id); this.lives++; } // a friend joined: one more life for the team
    if (this.over) { for (const z of this.zs) this.moveZombie(z, dt, null); return; }
    this.clock += dt;
    if (!this.isNight && this.clock >= DAY) { this.isNight = true; this.night++; this.spawnT = 2; w.ev('night', null, -1, this.night); }
    if (this.isNight && (this.endless ? this.night % NIGHTS === 0 : this.night >= NIGHTS) && !this.bossSpawned && this.clock >= DAY + NIGHT * 0.35) { this.bossTry = (this.bossTry || 0) - dt; if (this.bossTry <= 0) { this.bossTry = 1; if (this.spawnZombie(3)) this.bossSpawned = true; } }
    if (this.clock >= DAY + NIGHT) {
      this.clock -= DAY + NIGHT; this.isNight = false; this.bossSpawned = false;
      for (const z of this.zs) z.burn = (z.kind === 3 ? 7 : 0.5) + Math.random() * 3;
      for (const a of this.animals) if (a.type === 1) a.leave = 1;
      w.ev('dawn', null, -1, this.night);
      if (this.radioFixed && this.night >= NIGHTS && !this.endless) { this.over = 1; w.ev('svwin', null, -1, this.night); return; }
      if (this.endless && this.radioFixed) this.dropCrate(2, 18, 40); // endless: the repaired radio calls in a supply drop every dawn
      if (this.endless && this.night % NIGHTS === 0) { this.lives++; w.ev('lifeup', null, -1, this.lives); } // and every 5 nights survived earns a life
      this.dropCrates(false); this.fillLoot();
    }
    for (const p of ps) this.stepPlayer(p, dt);
    this.stepEdge(dt);
    this.stepCrates(dt);
    this.stepZombies(dt);
    this.stepSpikes(dt);
    this.stepDoors(dt);
    this.stepAnimals(dt);
    this.stepShots(dt);
    for (const b of this.bushes) if (b.regrow > 0 && (b.regrow -= dt) <= 0) { b.berries = 3; this.bbDirty = true; }
  }
  // the island is surrounded by stormy sea: swim or sail too far and the current pushes you back
  stepEdge(dt) {
    if (!this.w.wild) return; this.edgeT = (this.edgeT || 0) - dt;
    const push = (P, slot, f) => { const ax = Math.abs(P.x) - LIM, az = Math.abs(P.z) - LIM; if (ax <= 0 && az <= 0) return null; if (this.edgeT <= 0 && slot >= 0) { this.edgeT = 4; this.w.ev('edge', P, slot, 0); } return { x: ax > 0 ? -Math.sign(P.x) * Math.min(1, ax / 12) * f : 0, z: az > 0 ? -Math.sign(P.z) * Math.min(1, az / 12) * f : 0 }; };
    for (const p of this.w.players) { if (p.seat) continue; const v = push(p.cur.p, p.slot, 7); if (v) { const lv = p.body.linvel(); p.body.setLinvel({ x: v.x || lv.x, y: lv.y, z: v.z || lv.z }, true); } }
    for (const vh of this.w.vehicles) { const t = vh.body.translation(), v = push(t, vh.driver ? vh.driver.slot : -1, 9); if (v) { const lv = vh.body.linvel(); vh.body.setLinvel({ x: v.x ? v.x : lv.x, y: lv.y, z: v.z ? v.z : lv.z }, true); } }
  }
  stepPlayer(p, dt) {
    const w = this.w, d = this.info(p), inp = p.input, bk = inp.bk | 0, prev = p.bkPrev | 0, D = this.D; p.bkPrev = bk;
    // knocked down: lie still until a friend helps you up, or the timer runs out
    if (d.down > 0) {
      d.down -= dt; if (!(p.flop > 0) && !p.seat) p.startFlop(2); p.flop = Math.max(p.flop, 0.6);
      if (d.down <= 0) { d.down = 0; p.getUp(); this.down(p); }
      return;
    }
    if (d.safeT > 0) d.safeT = Math.max(0, d.safeT - dt); if (d.ifr > 0) d.ifr -= dt; if (d.bowT > 0) d.bowT -= dt;
    // hunger and thirst: eat and drink automatically when they get low; snow makes you hungry faster, rain fills your bottles
    const wx = w.wx, P = p.cur.p, cold = wx === 'snow' && !this.nearFire(P, 7) ? 1.3 : 1, run = bk & BK.sprint ? 1.35 : 1;
    d.hunger = Math.max(0, d.hunger - dt / 42 * cold * run * D.hun);
    d.water = Math.max(0, d.water - dt / 58 * run * D.thi);
    if ((wx === 'rain' || wx === 'storm') && !p.seat) { d.water = Math.min(6, d.water + dt / 30); d.rainT = (d.rainT || 0) + dt; if (d.rainT > 40 && d.inv[5] < 3) { d.rainT = 0; d.inv[5]++; } }
    if (d.hunger <= 3.5) {
      if (d.inv[4] > 0) { d.inv[4]--; d.hunger = Math.min(6, d.hunger + 3.5); w.ev('eat', P, p.slot, 1); }
      else if (d.inv[2] > 0) { d.inv[2]--; d.hunger = Math.min(6, d.hunger + 1.6); d.water = Math.min(6, d.water + 0.4); w.ev('eat', P, p.slot, 0); }
      else if (d.hunger <= 1.2 && d.inv[3] > 0) { d.inv[3]--; d.hunger = Math.min(6, d.hunger + 1.5); w.ev('eat', P, p.slot, 2); if (Math.random() < 0.35) { this.hurt(p, 1, 'sick'); w.ev('sick', P, p.slot, 0); } }
    }
    if (d.water <= 3 && d.inv[5] > 0) { d.inv[5]--; d.water = Math.min(6, d.water + 3); w.ev('drink', P, p.slot, d.inv[5]); }
    if (d.hunger <= 0) { d.starveT += dt; if (d.starveT > 14) { d.starveT = 0; this.hurt(p, 1, 'starve'); } } else d.starveT = 0;
    if (d.water <= 0) { d.thirstT += dt; if (d.thirstT > 12) { d.thirstT = 0; this.hurt(p, 1, 'thirst'); } } else d.thirstT = 0;
    // heal slowly when fed and watered (much faster next to a torch or campfire)
    d.hurtT += dt; const nearTorch = this.nearTorch(P, 6);
    if (d.hp < 6 && d.hurtT > 7 && d.hunger >= 2 && d.water >= 1.5) { d.regT += dt; if (d.regT > (nearTorch ? 3 : 16)) { d.regT = 0; d.hp++; } }
    if (p.seat) { d.useT = 0; d.useK = 0; return; }
    // hold R: help a friend up, repair the radio, open a crate, cook, drink, gather, fish, or take a block apart
    if (inp.use) this.useHold(p, d, dt); else { d.useT = 0; d.useK = 0; d.useKind = ''; }
    // build when the build key is released (holding it shows where the block will go)
    const rel = prev & ~bk, press = bk & ~prev;
    for (const [bit, type] of BUILD_BITS) if (rel & bit) this.build(p, type);
    if (press & BK.craft) this.craft(p, -1); if (press & BK.axe) this.craft(p, 0); if (press & BK.pick) this.craft(p, 1); if (press & BK.sword) this.craft(p, 2);
    const cq = inp.cq | 0; if (cq !== (p.cqPrev | 0)) { p.cqPrev = cq; if (cq) this.craft(p, cq & 31); }
    { const sel = (inp.sel | 0) % HELD.length; d.sel = owns(d, sel) ? sel : 0; }
    // attack: a fresh press of a grab button punches or swings the sword; out of reach, the bow shoots
    const pg = !!(inp.gl || inp.gr), wasG = !!p.punchPrev; p.punchPrev = pg; p.punchCD = (p.punchCD || 0) - dt;
    if (pg && !wasG && p.punchCD <= 0 && d.sel === 4 && (d.tools & 512)) { // the rifle: one loud, long shot
      if (d.inv[8] > 0) { d.inv[8]--; p.punchCD = 1.05; this.fire(p, inp.yaw ?? p.facing, inp.pitch || 0); } else { p.punchCD = 0.5; w.ev('noammo', P, p.slot, 0); }
    } else if (pg && !wasG && p.punchCD <= 0 && d.sel === 3 && (d.tools & 16)) { // the bow, chosen in the hotbar: always shoot
      if (d.inv[6] > 0) { p.punchCD = 0.7; d.inv[6]--; d.bowT = 0.6; this.shoot(p, inp.yaw ?? p.facing, inp.pitch || 0); w.ev('swing', P, p.slot, p.id * 4 + 2); } else { p.punchCD = 0.5; w.ev('noammo', P, p.slot, 1); }
    } else if (pg && !wasG && p.punchCD <= 0) {
      // melee: the chosen weapon, or (bare-hands slot) the best one you own
      const axe2 = (d.sel === 2 || (d.sel === 0 && (d.tools & 256))) && (d.tools & 256), sword = !axe2 && (d.sel === 1 || d.sel === 0) && (d.tools & 4);
      const reach = axe2 ? 2.9 : sword ? 2.6 : 2.0, dmg = axe2 ? 4 : sword ? 2 : 1, yaw = inp.yaw ?? p.facing;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      let best = null, bd = 1e9;
      for (const z of this.zs) { if (z.dead || z.rise < 0.6) continue; const sc = ZT[z.kind].scale, dx = z.x - P.x, dz = z.z - P.z, dd = Math.hypot(dx, dz); if (dd > reach + sc * 0.35 || Math.abs(z.y + 0.9 * sc - P.y) > 1.6 * sc || (dx * fx + dz * fz) / (dd || 1) < 0.2) continue; if (dd < bd) { bd = dd; best = z; } }
      let ba = null; if (!best) { let bad = 1e9; for (const a of this.animals) { if (a.dead || a.type === 3) continue; const dx = a.x - P.x, dz = a.z - P.z, dd = Math.hypot(dx, dz); if (dd > reach + 0.7 || Math.abs(a.y + 0.6 - P.y) > 1.9 || (dx * fx + dz * fz) / (dd || 1) < 0.15) continue; if (dd < bad) { bad = dd; ba = a; } } }
      if (!best && !ba && d.sel === 0 && (d.tools & 16) && d.inv[6] > 0) { p.punchCD = 0.7; d.inv[6]--; d.bowT = 0.6; this.shoot(p, yaw, inp.pitch || 0); w.ev('swing', P, p.slot, p.id * 4 + 2); }
      else {
        p.punchCD = axe2 ? 0.62 : sword ? 0.3 : 0.38; w.ev('swing', P, p.slot, p.id * 4 + (axe2 ? 3 : sword ? 1 : 0));
        if (ba) this.hitAnimal(ba, p, dmg);
        const hitZ = z => { const dx = z.x - P.x, dz = z.z - P.z, dd = Math.hypot(dx, dz) || 1, kb = (axe2 ? 11 : 7) / ZT[z.kind].kb; z.hp -= dmg; z.kx = dx / dd * kb; z.kz = dz / dd * kb; z.hurt = 0.35; this.alert(z, P, 6); w.ev('zpunch', { x: z.x, y: z.y + 1.4 * ZT[z.kind].scale, z: z.z }, p.slot, z.id); if (z.hp <= 0) { d.kills++; this.killZombie(z, 'zdie'); } };
        if (best) { hitZ(best); if (axe2) for (const z of this.zs) { if (z === best || z.dead || z.rise < 0.6) continue; const dx = z.x - P.x, dz = z.z - P.z, dd = Math.hypot(dx, dz); if (dd < reach + 0.4 && (dx * fx + dz * fz) / (dd || 1) > 0.35) { hitZ(z); break; } } } // the battle axe cleaves a second one
      }
    }
  }
  // fresh water: wells in the ruins and the lakes inland (the sea is salty)
  nearFresh(P) {
    for (const wl of this.wells) if (Math.hypot(wl.x - P.x, wl.z - P.z) < 2.3 && Math.abs(wl.y - P.y) < 2.5) return true;
    for (const L of this.lakes) if (Math.hypot(L.x - P.x, L.z - P.z) < L.r * 1.6 && this.T.at(P.x, P.z) < 1.3 && P.y < 2.6) return true;
    return false;
  }
  facingWater(p) { const P = p.cur.p, yaw = p.input.yaw ?? p.facing, ax = P.x + Math.sin(yaw) * 2.8, az = P.z + Math.cos(yaw) * 2.8; return P.y < 3.2 && this.T.at(ax, az) < -0.5; }
  useHold(p, d, dt) {
    const w = this.w, P = p.cur.p;
    // pick the most useful thing within reach
    let kind = '', target = null, need = 1;
    const mate = w.players.find(q => q !== p && this.info(q).down > 0 && q.cur.p.distanceTo(P) < 2.1);
    if (mate) { kind = 'revive'; target = mate; need = 2.5; }
    else if (!this.radioFixed && this.parts >= PARTS && this.nearRadio(P)) { kind = 'radio'; target = this.radio; need = 3.2; }
    else { const c = this.crates.find(c => !c.open && c.h <= 0 && Math.hypot(c.x - P.x, c.z - P.z) < 2 && Math.abs(c.y - P.y) < 2.5); if (c) { kind = 'crate'; target = c; need = 1.2; } }
    if (!kind && (d.inv[3] > 0 || d.inv[4] > 0) && !this.dogOf(p.id)) { const dg = this.animals.find(a => a.type === 3 && !a.dead && a.pet == null && Math.hypot(a.x - P.x, a.z - P.z) < 2.4); if (dg) { kind = 'tame'; target = dg; need = 1.5; } }
    if (!kind && d.inv[3] > 0) { const f = this.nearFire(P, 2.8); if (f) { kind = 'cook'; target = f; need = 1.8; } }
    if (!kind && (d.water < 5.8 || d.inv[5] < 3) && this.nearFresh(P)) { kind = 'drink'; target = 'water'; need = 1.4; }
    if (!kind && this.bushes.length) { const bb = this.nearBush(P); if (bb) { kind = 'berry'; target = bb; need = 0.8; } }
    if (!kind) { const r = this.nearRes(p, true); if (r) { kind = r.kind === 1 ? 'chop' : 'mine'; target = r.o; need = (r.kind === 1 ? d.tools & 1 : d.tools & 2) ? 0.33 : 0.75; } }
    if (!kind && (d.tools & 8) && this.facingWater(p)) { kind = 'fish'; target = 'sea'; need = d.fishNeed || (d.fishNeed = 3.5 + Math.random() * 4); }
    if (!kind) { const dg = this.dogOf(p.id); if (dg && Math.hypot(dg.x - P.x, dg.z - P.z) < 2.3) { kind = 'pet'; target = dg; need = dg.ko > 0 ? 1.6 : 1.0; } }
    if (!kind) { const b = this.aimBlock(p); if (b) { kind = 'dismantle'; target = b; need = 1.0; } }
    if (kind !== d.useKind || target !== d.useTarget) { d.useKind = kind; d.useTarget = target; d.useT = 0; }
    if (!kind) { d.useK = 0; return; }
    d.useT += dt; d.useK = Math.min(1, d.useT / need);
    if (d.useT < need) return;
    d.useT = 0;
    if (kind === 'revive') { const m = this.info(target); m.down = 0; m.hp = 3; m.hurtT = 0; m.safeT = 4; target.getUp(); w.ev('revive', target.cur.p, p.slot, target.slot); }
    else if (kind === 'radio') { this.radioFixed = true; w.ev('radio', { x: this.radio.x, y: this.radio.y + 3, z: this.radio.z }, p.slot, this.night); }
    else if (kind === 'crate') this.openCrate(target, p, d);
    else if (kind === 'tame') { const a = target; if (a.pet == null && !this.dogOf(p.id)) { if (d.inv[3] > 0) d.inv[3]--; else d.inv[4]--; a.pet = p.id; a.hp = 8; a.ko = 0; a.st = 0; a.met = true; w.ev('tame', { x: a.x, y: a.y + 0.9, z: a.z }, p.slot, a.id); } d.useKind = ''; }
    else if (kind === 'pet') { const a = target; if (a.ko > 0) a.ko = Math.min(a.ko, 0.4); else a.hp = Math.min(8, a.hp + 2); a.st = 0; w.ev('pet', { x: a.x, y: a.y + 0.9, z: a.z }, p.slot, a.id); }
    else if (kind === 'cook') { d.inv[3]--; d.inv[4]++; w.ev('cook', { x: target.x, y: target.y + 0.8, z: target.z }, p.slot, d.inv[4]); }
    else if (kind === 'drink') { d.water = 6; d.inv[5] = Math.max(d.inv[5], 3); w.ev('drink', P, p.slot, 9); }
    else if (kind === 'fish') { d.fishNeed = 0; d.inv[3]++; w.ev('fish', { x: P.x + Math.sin(p.input.yaw ?? p.facing) * 3, y: 0.3, z: P.z + Math.cos(p.input.yaw ?? p.facing) * 3 }, p.slot, d.inv[3]); }
    else if (kind === 'berry') { const b = target; if (b.berries > 0) { b.berries--; d.inv[2]++; if (b.berries <= 0) b.regrow = 150; this.bbDirty = true; w.ev('berry', { x: b.x, y: b.y + 0.8, z: b.z }, p.slot, d.inv[2]); } }
    else if (kind === 'chop' || kind === 'mine') {
      const o = target; if (kind === 'chop') { o.wood--; d.inv[0]++; if (Math.random() < 0.28) { d.inv[2]++; w.ev('fruit', { x: o.x, y: o.y + 2, z: o.z }, p.slot, d.inv[2]); } if (o.wood <= 0) o.regrow = 100; }
      else { o.stone--; d.inv[1]++; if (o.stone <= 0) o.regrow = 140; }
      w.ev(kind, { x: o.x, y: o.y + 1.2, z: o.z }, p.slot, o.fid || 0); p.facing = Math.atan2(o.x - P.x, o.z - P.z);
      if ((kind === 'chop' ? o.wood : o.stone) <= 0 && o.fid) { const a = Math.atan2(o.z - P.z, o.x - P.x), q = ((Math.round(a / (Math.PI / 8)) % 16) + 16) % 16; w.ev('fell', { x: o.x, y: o.y + 1, z: o.z }, p.slot, o.fid * 16 + q); }
    } else if (kind === 'dismantle') { const b = target, c = ITEMS[b.t].cost; d.inv[0] += c[0]; d.inv[1] += c[1]; this.removeBlock(b.id); w.ev('blkx', b, p.slot, b.id); d.useKind = ''; }
  }
  // the block your camera points at (to take it apart)
  aimBlock(p) {
    const P = p.cur.p, yaw = p.input.yaw ?? p.facing, fx = Math.sin(yaw), fz = Math.cos(yaw); let best = null, bd = 2.4;
    for (const b of this.blocks.values()) { const dx = b.x - P.x, dz = b.z - P.z, dd = Math.hypot(dx, dz); if (dd > bd || Math.abs(b.y - P.y) > 2.2 || (dx * fx + dz * fz) / (dd || 1) < 0.5) continue; bd = dd; best = b; }
    return best;
  }
  hurt(p, dmg, why) {
    const d = this.info(p), beast = why === 'zombie' || why === 'wolf' || why === 'boar' || why === 'acid';
    if (d.down > 0 || d.safeT > 0 || (beast && d.ifr > 0)) return; if (beast) d.ifr = 0.55;
    if (beast && (d.tools & 32)) { if (dmg >= 2) dmg--; else if (Math.random() < 0.4) { this.w.ev('block', p.cur.p, p.slot, 0); return; } }
    d.hp = Math.max(0, d.hp - dmg); d.hurtT = 0; d.regT = 0;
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
    const T = RECIPES[idx]; if (!T || (T.bit && (d.tools & T.bit))) return;
    if (d.inv[0] < T.cost[0] || d.inv[1] < T.cost[1] || d.inv[7] < T.cost[2]) { w.ev('nores', p.cur.p, p.slot, 10 + idx); return; }
    d.inv[0] -= T.cost[0]; d.inv[1] -= T.cost[1]; d.inv[7] -= T.cost[2]; if (T.bit) d.tools |= T.bit; if (T.give) d.inv[T.give[0]] += T.give[1];
    { const hi = HELD.findIndex(h => h.bit && h.bit === T.bit); if (hi > 0) d.selHint = (d.selHint | 0) + 1; }
    w.ev('craft', p.cur.p, p.slot, idx);
  }
  // where a block would go: one step in front of you along the camera direction, snapped to the grid and stacked up to 3 high
  cellFor(P, yaw, type) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), tx = P.x + fx * 2.0, tz = P.z + fz * 2.0;
    if (type === 7) { // a roof plank: on top of the nearest walls (or two blocks up), continuing any roof next to it
      const ix = Math.round(tx / GRID), iz = Math.round(tz / GRID), x = ix * GRID, z = iz * GRID; let top = -1e9, roof = -1e9, g = this.T.at(x, z);
      for (const b of this.blocks.values()) { if (Math.abs(b.ix - ix) > 1 || Math.abs(b.iz - iz) > 1) continue; if (WALL(b.t)) { top = Math.max(top, b.y + GRID / 2); g = Math.min(g, b.base + 0.12); } else if (b.t === 7) roof = Math.max(roof, b.y - 0.1); }
      const y = (roof > -1e8 ? roof : top > -1e8 ? top : g + GRID * 2) + 0.1;
      const ok = y - g > 1.1 && y - g < 8 && Math.abs(g - P.y) < 4 && ![...this.blocks.values()].some(b => b.t === 7 && b.ix === ix && b.iz === iz && Math.abs(b.y - y) < 0.6);
      return { x, y, z, ix, iz, base: g, ok };
    }
    if (type >= 3 && type !== 6) { const y = this.groundAt(tx, tz, P.y); let ok = y > -0.2 && Math.abs(y - P.y) < 3 && (type !== 3 || [...this.blocks.values()].filter(b => b.t === 3).length < 30) && (type !== 5 || [...this.blocks.values()].filter(b => b.t === 5).length < 8); if (ok && type === 5 && this.nearRadio({ x: tx, y, z: tz }, 3)) ok = false; return { x: tx, y, z: tz, ix: 0, iz: 0, base: 0, ok }; }
    const ix = Math.round(tx / GRID), iz = Math.round(tz / GRID), x = ix * GRID, z = iz * GRID;
    const col = [...this.blocks.values()].filter(b => WALL(b.t) && b.ix === ix && b.iz === iz);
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
    if (WALL(type) || type === 7) { if (w.pw.intersectionWithShape({ x: c.x, y: c.y, z: c.z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Cuboid(0.58, 0.58, 0.58), R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, cc => { const bb = cc.parent(); return !!bb && bb.isDynamic(); })) { w.ev('nobuild', p.cur.p, p.slot, type); return; } }
    const rot = type === 6 ? Math.round((p.input.yaw ?? p.facing) / (Math.PI / 2)) * (Math.PI / 2) : 0;
    const b = this.addBlock(this.bid++, type, c.x, c.y, c.z, c.ix, c.iz, c.base, rot); d.inv[0] -= cost[0]; d.inv[1] -= cost[1]; this.stats.built++;
    w.ev('blk', { x: c.x, y: c.y, z: c.z }, p.slot, [b.id, type, c.ix, c.iz, r2(c.base), r2(rot)]);
  }
  groundAt(x, z, fromY) {
    const hit = this.w.pw.castRay(new R.Ray({ x, y: fromY + 4, z }, { x: 0, y: -1, z: 0 }), 12, true, R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, undefined, undefined, c => { const b = c.parent(); return !b || b.isFixed(); });
    return hit ? fromY + 4 - hit.timeOfImpact : this.T.at(x, z);
  }
  addBlock(id, t, x, y, z, ix = 0, iz = 0, base = 0, rot = 0) {
    if (this.blocks.has(id)) return this.blocks.get(id);
    const b = { id, t, x, y, z, ix, iz, base, rot, hp: ITEMS[t] ? ITEMS[t].hp : 9 };
    if (WALL(t)) { b.col = this.w.staticCol(R.ColliderDesc.cuboid(GRID / 2, GRID / 2, t === 6 ? 0.16 : GRID / 2).setFriction(0.9), x, y, z, t === 6 ? { x: 0, y: Math.sin((b.rot || 0) / 2), z: 0, w: Math.cos((b.rot || 0) / 2) } : undefined); if (b.col) this.blockCols.add(b.col.handle); }
    if (t === 7) { b.col = this.w.staticCol(R.ColliderDesc.cuboid(GRID / 2, 0.1, GRID / 2).setFriction(0.9), x, y, z); if (b.col) this.blockCols.add(b.col.handle); }
    this.blocks.set(id, b); this.bid = Math.max(this.bid, id + 1);
    let m;
    if (t === 3) { m = torchMesh(); m.position.set(x, y, z); }
    else if (t === 4) { m = this.spikeMesh(); m.position.set(x, y, z); }
    else if (t === 5) { m = campfireMesh(); m.position.set(x, y, z); }
    else if (t === 6) { m = this.doorMesh(); m.position.set(x, y, z); m.rotation.y = b.rot || 0; }
    else if (t === 7) { m = this.roofMesh(); m.position.set(x, y, z); }
    else { m = new THREE.Mesh(this.geoBlock, t === 2 ? this.matStone : this.matWood); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; }
    m.userData.noBatch = true; this.w.root.add(m); this.bvis.set(id, m); b.pop = 0;
    return b;
  }
  // the island's lights (torch and campfire glow, lanterns, flashlight beams, headlights) all exist from the start, switched
  // off: adding a light later changes every shader in the scene, which froze the game for a moment the first time
  ensureLights() {
    const w = this.w;
    if (!this.llights) this.llights = [0, 1].map(() => { const L = new THREE.PointLight('#ffcf7a', 0, 16, 1.5); L.castShadow = false; w.root.add(L); return L; });
    for (let i = 0; i < 4; i++) if (!this.lights[i]) { const L = new THREE.PointLight('#ffae5a', 0, 14, 1.6); L.castShadow = false; w.root.add(L); this.lights[i] = L; }
    if (!this.spots) this.spots = [0, 1, 2, 3].map(i => { const L = new THREE.SpotLight(i < 2 ? '#fff4d6' : '#fff1c4', 0, i < 2 ? 34 : 46, i < 2 ? 0.42 : 0.55, 0.55, 1.1); L.castShadow = false; w.root.add(L); w.root.add(L.target); return L; });
  }
  // one of everything that only shows up later (night zombies of every kind, animals, built pieces, tools): the game draws
  // them once while the island is still loading, so their shaders and models are ready before they first appear
  warmSet() {
    this.ensureLights();
    const out = [];
    for (let k = 0; k < ZT.length; k++) for (let s = 0; s < 4; s++) out.push(zombieRig(k, s));
    { const a = zombieRig(0, 0), b = zombieRig(0, 1); zombieMatState(a, 1); zombieMatState(b, 2); out.push(a, b); }
    out.push(deerRig(false), deerRig(true), wolfRig(), boarRig(), dogRig(0), dogRig(1));
    out.push(torchMesh(), campfireMesh(), this.spikeMesh(), this.doorMesh(), this.roofMesh(), new THREE.Mesh(this.geoBlock, this.matWood), new THREE.Mesh(this.geoBlock, this.matStone));
    for (const n of ['axe', 'pick', 'sword', 'battleaxe', 'bow', 'rifle', 'flashlight', 'rod', 'arrow']) out.push(toolMesh(n));
    out.push(armorMesh(), lanternMesh());
    return out;
  }
  spikeMesh() {
    const g = new THREE.Group(), wood = this.matWood, metal = this.spikeMat || (this.spikeMat = new THREE.MeshStandardMaterial({ color: '#b9c0c7', metalness: 0.85, roughness: 0.3 })), cone = this.spikeGeo || (this.spikeGeo = new THREE.ConeGeometry(0.07, 0.42, 6));
    const base = new THREE.Mesh(this.spikeBase || (this.spikeBase = rbox(1.15, 0.12, 1.15, 0.03)), wood); base.position.y = 0.06; g.add(base);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(cone, metal); s.position.set(-0.42 + i * 0.28, 0.32, -0.42 + k * 0.28); s.rotation.set((k - 1.5) * 0.08, 0, (i - 1.5) * -0.08); g.add(s); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
  }
  doorMesh() {
    const g = new THREE.Group(), wood = this.matWood, dark = this.doorDark || (this.doorDark = surf('wood', { color: '#a87f68', roughness: 0.85 }));
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(rbox(0.16, GRID, 0.34, 0.03), wood); post.position.x = sx * (GRID / 2 - 0.08); g.add(post); }
    const lintel = new THREE.Mesh(rbox(GRID, 0.16, 0.34, 0.03), wood); lintel.position.y = GRID / 2 - 0.08; g.add(lintel);
    const hinge = new THREE.Group(); hinge.position.set(-GRID / 2 + 0.16, 0, 0); g.add(hinge);
    const panel = new THREE.Mesh(rbox(GRID - 0.34, GRID - 0.2, 0.1, 0.02), dark); panel.position.set((GRID - 0.34) / 2, -0.06, 0); hinge.add(panel);
    for (const yy of [-0.35, 0.3]) { const band = new THREE.Mesh(new THREE.BoxGeometry(GRID - 0.36, 0.06, 0.12), this.ironMat || (this.ironMat = new THREE.MeshStandardMaterial({ color: '#3d3b38', metalness: 0.7, roughness: 0.55 }))); band.position.set((GRID - 0.34) / 2, yy, 0); hinge.add(band); }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), this.ironMat); knob.position.set(GRID - 0.5, -0.05, 0.08); hinge.add(knob);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.userData.hinge = hinge; return g;
  }
  roofMesh() {
    const g = new THREE.Group(), wood = this.matWood;
    for (let i = 0; i < 4; i++) { const pl = new THREE.Mesh(this.plankGeo || (this.plankGeo = rbox(GRID / 4 - 0.02, 0.18, GRID, 0.02)), wood); pl.position.x = -GRID / 2 + GRID / 8 + i * GRID / 4; pl.position.y = (i % 2) * 0.012; g.add(pl); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
  }
  // doors open when a player walks up (and no zombie is right there), and shut behind them
  stepDoors(dt) {
    for (const b of this.blocks.values()) {
      if (b.t !== 6) continue;
      const pl = this.w.players.some(p => !p.seat && Math.hypot(p.cur.p.x - b.x, p.cur.p.z - b.z) < 1.9 && Math.abs(p.cur.p.y - b.y) < 2.2);
      const zb = this.zs.some(z => !z.dead && Math.hypot(z.x - b.x, z.z - b.z) < 1.4);
      const open = pl && !zb; if (open === !!b.open) continue;
      b.open = open; if (b.col) b.col.setEnabled(!open); this.w.ev('door', b, -1, b.id * 2 + (open ? 1 : 0));
    }
  }
  setDoor(id, open) { const b = this.blocks.get(id); if (b) b.open = !!open; }
  removeBlock(id) {
    const b = this.blocks.get(id); if (!b) return; this.blocks.delete(id);
    if (b.col) { this.blockCols.delete(b.col.handle); try { this.w.pw.removeCollider(b.col, true); } catch (e) {} }
    const m = this.bvis.get(id); if (m) { this.w.root.remove(m); this.bvis.delete(id); }
  }
  nearRes(p, full) {
    const P = p.cur.p; let best = null, bd = 2.4;
    for (const t of this.trees) { if (t.wood <= 0) continue; const d = Math.hypot(t.x - P.x, t.z - P.z); if (d < bd && Math.abs(t.y - P.y) < 3) { bd = d; best = { o: t, kind: 1 }; } }
    for (const r of this.rocks) { if (r.stone <= 0) continue; const d = Math.hypot(r.x - P.x, r.z - P.z); if (d < bd && Math.abs(r.y - P.y) < 3) { bd = d; best = { o: r, kind: 2 }; } }
    return full ? best : !!best;
  }
  // anything R does here (so R doesn't get you into a car by accident)
  nearAction(p) { const P = p.cur.p, d = this.info(p); return this.nearRes(p) || this.crates.some(c => !c.open && Math.hypot(c.x - P.x, c.z - P.z) < 2.2) || this.nearRadio(P) || this.w.players.some(q => q !== p && this.info(q).down > 0 && q.cur.p.distanceTo(P) < 2.3) || !!this.nearBush(P) || (d.inv[3] > 0 && !!this.nearFire(P, 2.8)) || this.nearFresh(P) || ((d.tools & 8) && this.facingWater(p)) || this.animals.some(a => a.type === 3 && !a.dead && Math.hypot(a.x - P.x, a.z - P.z) < 2.4 && (a.pet === p.id || (a.pet == null && (d.inv[3] > 0 || d.inv[4] > 0) && !this.dogOf(p.id)))); }
  nearTorch(p, r) { for (const b of this.blocks.values()) { if (b.t !== 3 && b.t !== 5) continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < (b.t === 5 ? r * 1.6 : r)) return b; } return null; }
  nearFire(p, r) { for (const b of this.blocks.values()) if (b.t === 5 && Math.hypot(b.x - p.x, b.z - p.z) < r) return b; return null; }
  nearBush(P) { for (const b of this.bushes) { if (b.berries <= 0 || Math.abs(b.x - P.x) > 1.9 || Math.abs(b.z - P.z) > 1.9) continue; if (Math.hypot(b.x - P.x, b.z - P.z) < 1.9 && Math.abs(b.y - P.y) < 2.5) return b; } return null; }
  fillLoot() { for (const sp of this.lootSpots) { if (this.crates.some(c => c.kind === 3 && !c.open && Math.hypot(c.x - sp.x, c.z - sp.z) < 1)) continue; this.crates.push({ id: this.cid++, x: r2(sp.x), y: r2(sp.y), z: r2(sp.z), kind: 3, open: false, h: 0, openT: 0 }); } }
  /* ---------------- arrows ---------------- */
  shoot(p, yaw, pitch) {
    const P = p.cur.p, fx = Math.sin(yaw), fz = Math.cos(yaw), o = { x: P.x + fx * 0.6, y: P.y + 0.45, z: P.z + fz * 0.6 };
    // aim assist: the closest creature inside a 30° cone ahead gets the arrow
    let tgt = null, best = 1e9;
    const cand = [...this.zs.filter(z => !z.dead && z.rise >= 1).map(z => ({ x: z.x, y: z.y + 1.1 * ZT[z.kind].scale, z: z.z })), ...this.animals.filter(a => !a.dead && a.type !== 3).map(a => ({ x: a.x, y: a.y + 0.7, z: a.z }))];
    for (const c of cand) { const dx = c.x - o.x, dz = c.z - o.z, dd = Math.hypot(dx, dz); if (dd < 1 || dd > 38 || (dx * fx + dz * fz) / dd < 0.86) continue; const s = dd * (2 - (dx * fx + dz * fz) / dd); if (s < best) { best = s; tgt = c; } }
    const SP = 34; let v;
    if (tgt) { const dx = tgt.x - o.x, dy = tgt.y - o.y, dz = tgt.z - o.z, dd = Math.hypot(dx, dz), tt = dd / SP; v = { x: dx / tt, y: dy / tt + 4.9 * tt, z: dz / tt }; }
    else { const up = 0.06 - Math.max(-0.4, Math.min(0.4, pitch)) * 0.25; v = { x: fx * SP, y: up * SP, z: fz * SP }; }
    this.shots.push({ id: this.sid++, x: o.x, y: o.y, z: o.z, vx: v.x, vy: v.y, vz: v.z, t: 0, stuck: 0, owner: p });
  }
  stepShots(dt) {
    const w = this.w;
    for (const s of this.shots) {
      s.t += dt; if (s.stuck) continue;
      const ox = s.x, oy = s.y, oz = s.z; s.vy -= 9.8 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      const seg = Math.hypot(s.x - ox, s.y - oy, s.z - oz), dir = { x: (s.x - ox) / seg, y: (s.y - oy) / seg, z: (s.z - oz) / seg };
      // creatures along the segment
      const near = (cx, cy0, cy1, cz, r) => { const t = Math.max(0, Math.min(seg, (cx - ox) * dir.x + (cz - oz) * dir.z)), px = ox + dir.x * t, py = oy + dir.y * t, pz = oz + dir.z * t; return Math.hypot(px - cx, pz - cz) < r && py > cy0 && py < cy1; };
      let hit = false;
      if (s.acid) {
        for (const p of w.players) { if (!this.alive(p) || p.seat) continue; const q = p.cur.p; if (!near(q.x, q.y - 0.7, q.y + 0.9, q.z, 0.7)) continue; this.hurt(p, 1, 'acid'); w.ev('acid', q, p.slot, 1); hit = true; break; }
        if (hit) { s.t = 99; continue; }
      } else
      for (const z of this.zs) { if (z.dead || z.rise < 1) continue; const sc = ZT[z.kind].scale; if (!near(z.x, z.y, z.y + 2.1 * sc, z.z, 0.45 * sc)) continue; z.hp -= 2; z.hurt = 0.35; const l = Math.hypot(s.vx, s.vz) || 1; z.kx = s.vx / l * 4 / ZT[z.kind].kb; z.kz = s.vz / l * 4 / ZT[z.kind].kb; w.ev('arrow', { x: z.x, y: z.y + 1.2 * sc, z: z.z }, s.owner ? s.owner.slot : -1, 1); if (z.hp <= 0) { if (s.owner) this.info(s.owner).kills++; this.killZombie(z, 'zdie'); } hit = true; break; }
      if (!hit && !s.acid) for (const a of this.animals) { if (a.dead || a.type === 3 || !near(a.x, a.y, a.y + 1.3, a.z, 0.6)) continue; this.hitAnimal(a, s.owner, 2); w.ev('arrow', { x: a.x, y: a.y + 0.8, z: a.z }, s.owner ? s.owner.slot : -1, 1); hit = true; break; }
      if (hit) { s.t = 99; continue; }
      const g = this.T.at(s.x, s.z); if (s.y < g || s.y < -0.3) { s.y = Math.max(g, -0.3); s.stuck = 1; s.t = Math.max(s.t, s.acid ? 99 : 1.2); w.ev(s.acid ? 'acid' : 'arrow', s, -1, 0); continue; }
      const rh = w.pw.castRay(new R.Ray({ x: ox, y: oy, z: oz }, dir), seg, true, NAVF);
      if (rh) { s.x = ox + dir.x * rh.timeOfImpact; s.y = oy + dir.y * rh.timeOfImpact; s.z = oz + dir.z * rh.timeOfImpact; s.stuck = 1; s.t = Math.max(s.t, 1.2);
        if (s.acid) { s.t = 99; w.ev('acid', s, -1, 0); const bl = [...this.blocks.values()].find(b => b.col && b.col.handle === rh.collider.handle); if (bl) { bl.hp -= 2; w.ev('blkhit', bl, -1, bl.id); if (bl.hp <= 0) { this.removeBlock(bl.id); w.ev('blkx', bl, -1, bl.id); } } }
        else w.ev('arrow', s, -1, 0); }
    }
    this.shots = this.shots.filter(s => s.t < 4.5);
  }
  /* ---------------- wildlife: deer graze, boars charge, wolves hunt in packs at night ---------------- */
  stepAnimals(dt) {
    const w = this.w, ps = w.players; if (!ps.length || !w.wild) return;
    if (!this.dogsPlaced) { this.dogsPlaced = true; this.placeDogs(); }
    this.animT = (this.animT || 0) - dt;
    if (this.animT <= 0) {
      this.animT = 2.5; const live = this.animals.filter(a => !a.dead), wolves = live.filter(a => a.type === 1).length;
      const wantW = this.isNight && this.night >= 2 ? Math.round((1 + Math.min(4, this.night)) * this.D.wolves) : 0;
      if (wolves < wantW) this.spawnAnimal(1); else if (live.filter(a => a.type !== 1 && a.type !== 3).length < (this.isNight ? 4 : 10)) this.spawnAnimal(this.isNight || Math.random() > 0.25 ? 0 : 2);
      for (const a of live) if (a.type !== 3 && !ps.some(p => Math.hypot(p.cur.p.x - a.x, p.cur.p.z - a.z) < (a.leave ? 90 : 230))) { a.dead = 2; a.deadT = 99; }
    }
    for (const a of this.animals) {
      if (a.dead) { a.deadT += dt; continue; }
      a.t -= dt; a.atkT = Math.max(0, (a.atkT || 0) - dt); a.navT = (a.navT || 0) - dt; if (a.avoidT > 0) a.avoidT -= dt;
      const T = AT[a.type]; let spd = 0, tgt = null;
      // who is near and who is scary
      let tx = 0, tz = 0, scared = false;
      if (a.type === 3) spd = this.stepDog(a, dt);
      else if (a.type === 0) {
        for (const p of ps) { const dx = a.x - p.cur.p.x, dz = a.z - p.cur.p.z, d = Math.hypot(dx, dz); if (d < (p.seat ? 24 : (p.input.bk & BK.sprint ? 18 : 12))) { scared = true; tx += dx / (d || 1); tz += dz / (d || 1); } }
        for (const z of this.zs) { if (z.dead) continue; const dx = a.x - z.x, dz = a.z - z.z, d = Math.hypot(dx, dz); if (d < 10) { scared = true; tx += dx / (d || 1); tz += dz / (d || 1); } }
        for (const b of this.animals) { if ((b.type !== 1 && !(b.type === 3 && b.mv > 4)) || b.dead) continue; const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d < 20) { scared = true; tx += dx / (d || 1); tz += dz / (d || 1); } }
        if (scared) { a.st = 2; a.fear = 3.5; a.dir = Math.atan2(tx, tz) + (Math.random() - 0.5) * 0.25; }
        else if (a.fear > 0) { a.fear -= dt; a.st = 2; if (a.fear <= 0) { a.st = 1; a.t = 2; } }
        else if (a.t <= 0) { a.t = 3 + Math.random() * 6; a.st = Math.random() < 0.55 ? 0 : 1; if (a.st === 1) a.dir += (Math.random() - 0.5) * 2.2; }
        spd = a.st === 2 ? T.run : a.st === 1 ? 1.3 : 0;
      } else {
        // predators: nearest standing player who isn't driving
        let bd = a.type === 1 ? (this.isNight || a.angry > 0 ? 150 : 0) : 7;
        for (const p of ps) { if (!this.alive(p) || p.seat || this.info(p).safeT > 0) continue; const d = Math.hypot(p.cur.p.x - a.x, p.cur.p.z - a.z); if (d < bd) { bd = d; tgt = p; } }
        if (a.angry > 0) a.angry -= dt;
        if (a.leave) { tgt = null; a.st = 2; const p0 = ps[0].cur.p; a.dir = Math.atan2(a.x - p0.x, a.z - p0.z); spd = T.run; }
        else if (a.fear > 0) { a.fear -= dt; a.st = 2; spd = T.run * 0.85; if (tgt) a.dir = Math.atan2(a.x - tgt.cur.p.x, a.z - tgt.cur.p.z); }
        else if (a.type === 1 && tgt) {
          const P = tgt.cur.p, d = Math.hypot(P.x - a.x, P.z - a.z), fire = this.nearTorch(P, 6.5) || this.nearTorch(a, 5) || ((this.info(tgt).tools & 64) && this.dayK() > 0.3) || (this.info(tgt).sel === 5 && (this.info(tgt).tools & 128) && this.dayK() > 0.3);
          if (fire) { // afraid of fire: circle at a distance and howl
            const ang = Math.atan2(a.x - P.x, a.z - P.z) + 0.6, want = 11; a.dir = Math.atan2(P.x + Math.sin(ang) * want - a.x, P.z + Math.cos(ang) * want - a.z); a.st = 1; spd = d < 8 ? 5 : 2.2;
            this.howlT = (this.howlT || 0) - dt; if (this.howlT <= 0 && Math.random() < dt) { this.howlT = 9; w.ev('wolf', { x: a.x, y: a.y + 1, z: a.z }, -1, 0); }
          } else if (d < 1.6) { a.st = a.atkT > 0.9 ? 4 : 1; spd = 0; a.dir = Math.atan2(P.x - a.x, P.z - a.z); if (a.atkT <= 0) { a.atkT = 1.4; a.st = 4; const k = 1 / (d || 1); tgt.body.applyImpulse({ x: (P.x - a.x) * k * 60, y: 30, z: (P.z - a.z) * k * 60 }, true); this.hurt(tgt, 1, 'wolf'); w.ev('wbite', { x: P.x, y: P.y, z: P.z }, tgt.slot, 0); } }
          else { a.st = 2; spd = T.run; a.dir = Math.atan2(P.x - a.x, P.z - a.z) + Math.sin(this.t * 1.7 + a.id) * 0.25; }
        } else if (a.type === 2 && (a.charge > 0 || (tgt && !a.calm))) {
          // boar: snort, then charge straight at you
          if (!(a.charge > 0) && !(a.wind > 0)) { a.wind = 0.7; w.ev('boar', { x: a.x, y: a.y + 0.6, z: a.z }, -1, 0); }
          if (a.wind > 0) { a.wind -= dt; a.st = 4; spd = 0; if (tgt) a.dir = Math.atan2(tgt.cur.p.x - a.x, tgt.cur.p.z - a.z); if (a.wind <= 0) { a.charge = 2.4; a.ct = tgt; } }
          else { a.charge -= dt; a.st = 2; spd = T.run; const q = a.ct && this.alive(a.ct) ? a.ct : tgt; if (q) { const P = q.cur.p, d = Math.hypot(P.x - a.x, P.z - a.z); a.dir += Math.atan2(Math.sin(Math.atan2(P.x - a.x, P.z - a.z) - a.dir), Math.cos(Math.atan2(P.x - a.x, P.z - a.z) - a.dir)) * Math.min(1, dt * 2.5); if (d < 1.4) { const k = 1 / (d || 1); q.body.applyImpulse({ x: (P.x - a.x) * k * 220, y: 120, z: (P.z - a.z) * k * 220 }, true); q.launched = 0.4; this.hurt(q, 1, 'boar'); w.ev('boar', { x: P.x, y: P.y, z: P.z }, q.slot, 1); a.charge = 0; a.fear = 2.5; a.calm = 6; } } if (a.charge <= 0) { a.charge = 0; a.calm = 5; } }
        } else {
          if (a.calm > 0) a.calm -= dt;
          if (a.t <= 0) { a.t = 3 + Math.random() * 6; a.st = Math.random() < 0.5 ? 0 : 1; if (a.st === 1) a.dir += (Math.random() - 0.5) * 2.2; }
          spd = a.st === 1 ? (a.type === 1 ? 1.8 : 1.1) : 0;
        }
      }
      // steer around trees, rocks and walls
      if (spd > 0.5 && a.navT <= 0) { a.navT = 0.25; const ray = (ang) => { const dx = Math.sin(ang), dz = Math.cos(ang); return w.pw.castRay(new R.Ray({ x: a.x, y: a.y + 0.55, z: a.z }, { x: dx, y: 0, z: dz }), 1.4 + spd * 0.15, true, NAVF, undefined, undefined, undefined, c => !(c.shapeType && c.shapeType() === R.ShapeType.HeightField)); };
        if (ray(a.dir)) { for (const o of [0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) { const s = o * (a.side || 1); if (!ray(a.dir + s)) { a.avoid = s; a.avoidT = 0.6; a.side = Math.sign(s); break; } } } }
      const dir = a.dir + (a.avoidT > 0 ? a.avoid : 0);
      if (spd) {
        const nx = a.x + Math.sin(dir) * spd * dt, nz = a.z + Math.cos(dir) * spd * dt, ny = this.T.at(nx, nz);
        if (ny < 0.7 || Math.abs(ny - a.y) > spd * dt * 2.2 + 0.25) { a.dir += Math.PI * (0.6 + Math.random() * 0.8); a.t = 0.6; }
        else { a.x = nx; a.z = nz; a.y = ny; }
      }
      a.mv = spd;
      let dy = dir - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * Math.min(1, dt * (a.st === 2 ? 8 : 3));
      if (a.type !== 3) for (const v of w.vehicles) { if (v.kind !== 'car') continue; const t = v.body.translation(), lv = v.body.linvel(); if (Math.abs(t.x - a.x) < 2.2 && Math.abs(t.z - a.z) < 2.2 && Math.abs(t.y - a.y - 0.6) < 2 && Math.hypot(lv.x, lv.z) > 5) { this.hitAnimal(a, v.driver, 9); break; } }
    }
    this.animals = this.animals.filter(a => !a.dead || a.deadT < 6);
  }
  /* ---------------- the lost dogs ---------------- */
  placeDogs() {
    // one waits by the old camp near where you wash up, another at the nearest ruin
    const p0 = this.w.players[0], all = (this.T.poi && this.T.poi.ruins) || [], ruins = all.filter(r => r.kind !== 'camp'); if (!p0 || !all.length) return;
    const P = p0.cur.p; ruins.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); ruins.unshift(...all.filter(r => r.kind === 'camp'));
    let made = 0;
    for (const R0 of ruins) { if (made >= 2) break; for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28, d = 2.5 + Math.random() * 4, x = R0.x + Math.cos(a) * d, z = R0.z + Math.sin(a) * d, y = this.T.at(x, z); if (y < 1.2 || this.groundAt(x, z, y + 6) > y + 0.4) continue; this.addDog(x, z, null, 8, made + Math.floor(Math.random() * 3)); made++; break; } }
  }
  addDog(x, z, pet, hp, v) { const a = { id: this.aid++, type: 3, x, y: this.T.at(x, z), z, yaw: Math.random() * 6.28, dir: Math.random() * 6.28, st: 0, t: 1, hp: hp || 8, fear: 0, dead: 0, deadT: 0, home: { x, z }, pet: pet ?? null, v: (v | 0) % 3, ko: 0, atkT: 0 }; this.animals.push(a); return a; }
  hurtDog(a, owner) { a.hp--; if (a.hp <= 0) { a.hp = 0; a.ko = 22; a.st = 5; a.prey = null; this.w.ev('dogko', { x: a.x, y: a.y + 0.6, z: a.z }, owner ? owner.slot : -1, a.id); } }
  // returns the speed it wants this frame; a.dir and a.st are set here
  stepDog(a, dt) {
    const w = this.w, ps = w.players;
    if (a.ko > 0) { a.ko -= dt; a.st = 5; if (a.ko <= 0) { a.ko = 0; a.hp = Math.max(a.hp, 5); a.st = 0; const o = ps.find(p => p.id === a.pet); w.ev('dogup', { x: a.x, y: a.y + 0.8, z: a.z }, o ? o.slot : -1, a.id); } return 0; }
    a.barkT = (a.barkT || 0) - dt; a.regT = (a.regT || 0) + dt; a.fightT = (a.fightT || 0) + dt;
    if (a.hp < 8 && a.fightT > 6 && a.regT > 8) { a.regT = 0; a.hp++; }
    let owner = a.pet != null ? ps.find(p => p.id === a.pet) : null;
    if (a.pet != null && !owner) { a.pet = null; a.home = { x: a.x, z: a.z }; } // its friend left: it waits here for someone new
    if (!owner) {
      // a lost dog: stays by its ruin, wags at anyone who comes close and whimpers for food
      let near = null, nd = 14;
      for (const p of ps) { const d = Math.hypot(p.cur.p.x - a.x, p.cur.p.z - a.z); if (d < nd) { nd = d; near = p; } if (d < 34 && !a.met) { a.met = true; w.ev('dognear', { x: a.x, y: a.y + 0.8, z: a.z }, p.slot, a.id); } }
      if (near) { a.st = 0; a.dir = Math.atan2(near.cur.p.x - a.x, near.cur.p.z - a.z); if (a.barkT <= 0) { a.barkT = 5 + Math.random() * 4; w.ev('whine', { x: a.x, y: a.y + 0.7, z: a.z }, -1, 0); } return 0; }
      const hx = a.home.x - a.x, hz = a.home.z - a.z;
      if (Math.hypot(hx, hz) > 6) { a.st = 1; a.dir = Math.atan2(hx, hz); return 1.6; }
      if (a.t <= 0) { a.t = 3 + Math.random() * 5; a.st = Math.random() < 0.6 ? 0 : 1; if (a.st === 1) a.dir += (Math.random() - 0.5) * 2.4; }
      return a.st === 1 ? 1.4 : 0;
    }
    const P = owner.cur.p, od = Math.hypot(P.x - a.x, P.z - a.z);
    // left far behind (or its friend drove off): catch up in a blink, landing just behind them
    a.lostT = od > 14 ? (a.lostT || 0) + dt : 0;
    if (od > (owner.seat ? 30 : 60) || a.lostT > 7) {
      const back = (owner.input.yaw ?? owner.facing) + Math.PI;
      for (const off of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) { const x = P.x + Math.sin(back + off) * 2.4, z = P.z + Math.cos(back + off) * 2.4, y = this.T.at(x, z); if (y < 0.7 || Math.abs(y - P.y) > 2.5) continue; a.x = x; a.z = z; a.y = y; a.lostT = 0; return 0; }
    }
    // foes: zombies and wolves close to its friend, or the animal its friend is hunting
    if (a.prey && (a.prey.dead || Math.hypot(a.prey.x - a.x, a.prey.z - a.z) > 35)) a.prey = null;
    let foe = null, fd = 1e9, fz = false;
    for (const z of this.zs) { if (z.dead || z.rise < 1 || z.burn > 0 || Math.hypot(z.x - P.x, z.z - P.z) > 10) continue; const d = Math.hypot(z.x - a.x, z.z - a.z); if (d < fd) { fd = d; foe = z; fz = true; } }
    if (!foe) for (const b of this.animals) { if (b.dead || b.type !== 1 || b.leave || Math.hypot(b.x - P.x, b.z - P.z) > 10) continue; const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < fd) { fd = d; foe = b; } }
    if (!foe && a.prey) { foe = a.prey; fd = Math.hypot(foe.x - a.x, foe.z - a.z); }
    // a warning bark when zombies come close to its friend
    if (a.barkT <= 0 && this.zs.some(z => !z.dead && z.rise >= 1 && Math.hypot(z.x - P.x, z.z - P.z) < 22)) { a.barkT = 3.5 + Math.random() * 2.5; w.ev('bark', { x: a.x, y: a.y + 0.8, z: a.z }, owner.slot, 0); }
    if (foe && od < 24) {
      a.fightT = 0; const sc = fz ? ZT[foe.kind].scale : 1, reach = fz ? 1.0 + sc * 0.35 : 1.3;
      a.dir = Math.atan2(foe.x - a.x, foe.z - a.z);
      if (fd > reach) { a.st = 2; return fd > 3 ? 8.8 : 4.5; }
      a.st = a.atkT > 0.6 ? 4 : 1;
      if (a.atkT <= 0) {
        a.atkT = 0.95; a.st = 4;
        if (fz) { const z = foe, dx = z.x - a.x, dz = z.z - a.z, dd = Math.hypot(dx, dz) || 1; z.hp -= 1; z.hurt = 0.3; z.kx = dx / dd * 3 / ZT[z.kind].kb; z.kz = dz / dd * 3 / ZT[z.kind].kb; w.ev('dogbite', { x: z.x, y: z.y + 0.9 * sc, z: z.z }, owner.slot, z.id); if (z.hp <= 0) { this.info(owner).kills++; this.killZombie(z, 'zdie'); } else if (Math.random() < [0.12, 0.12, 0.3, 0.45][z.kind]) this.hurtDog(a, owner); }
        else { const wolf = foe.type === 1; this.hitAnimal(foe, owner, 1); w.ev('dogbite', { x: foe.x, y: foe.y + 0.6, z: foe.z }, owner.slot, 0); if (wolf && !foe.dead && Math.random() < 0.28) this.hurtDog(a, owner); }
      }
      return 0;
    }
    // follow its friend: trot along a little behind and to the side, sit down when close
    if (od > 3.2) { const yaw = owner.input.yaw ?? owner.facing, side = (a.id & 1 ? 1 : -1) * 1.1, tx = P.x - Math.sin(yaw) * 1.6 + Math.cos(yaw) * side, tz = P.z - Math.cos(yaw) * 1.6 - Math.sin(yaw) * side; a.dir = Math.atan2(tx - a.x, tz - a.z); a.st = od > 7 ? 2 : 1; return od > 7 ? Math.min(9.5, 4 + od * 0.5) : 3.4; }
    a.st = 0; a.dir = Math.atan2(P.x - a.x, P.z - a.z); return 0;
  }
  spawnAnimal(type) {
    const ps = this.w.players, p = ps[Math.floor(Math.random() * ps.length)], T = this.T;
    for (let k = 0; k < 16; k++) {
      const a = Math.random() * Math.PI * 2, d = (type === 1 ? 60 : 45) + Math.random() * 80, x = p.cur.p.x + Math.cos(a) * d, z = p.cur.p.z + Math.sin(a) * d, y = T.at(x, z);
      if (y < 2 || y > 55 || Math.abs(T.at(x + 3, z) - T.at(x - 3, z)) + Math.abs(T.at(x, z + 3) - T.at(x, z - 3)) > 2.5 || ps.some(q => Math.hypot(q.cur.p.x - x, q.cur.p.z - z) < 35)) continue;
      const n = type === 1 ? 2 + Math.floor(Math.random() * 2) : type === 2 ? 1 + (Math.random() < 0.3 ? 1 : 0) : 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) { const x2 = x + (Math.random() - 0.5) * 6, z2 = z + (Math.random() - 0.5) * 6; this.animals.push({ id: this.aid++, type, x: x2, y: T.at(x2, z2), z: z2, yaw: Math.random() * 6.28, dir: Math.random() * 6.28, st: 0, t: Math.random() * 3, hp: AT[type].hp, fear: 0, buck: type === 0 && Math.random() < 0.35, dead: 0, deadT: 0 }); }
      if (type === 1) this.w.ev('wolf', { x, y: y + 1, z }, -1, 0);
      return;
    }
  }
  hitAnimal(a, p, dmg) {
    if (a.dead || a.type === 3) return; a.hp -= dmg;
    if (p) { const dg = this.dogOf(p.id); if (dg && !(dg.ko > 0)) dg.prey = a; }
    if (a.type === 0) { a.fear = 5; a.st = 2; if (p) a.dir = Math.atan2(a.x - p.cur.p.x, a.z - p.cur.p.z); }
    else if (a.type === 1) { a.angry = 30; a.fear = 1.1; for (const b of this.animals) if (b.type === 1 && Math.hypot(b.x - a.x, b.z - a.z) < 30) b.angry = 30; }
    else { a.calm = 0; if (!(a.charge > 0)) { a.wind = 0.35; } }
    this.w.ev('deerhit', { x: a.x, y: a.y + 1, z: a.z }, p ? p.slot : -1, a.id);
    if (a.hp <= 0) { a.dead = 1; a.deadT = 0; if (p) { const d = this.info(p); d.inv[3] += AT[a.type].meat; d.inv[7] += 1; this.w.ev('meat', { x: a.x, y: a.y + 1, z: a.z }, p.slot, d.inv[3]); this.w.ev('kill', { x: a.x, y: a.y + 1, z: a.z }, p.slot, a.type); } }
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
      const gy = this.T.at(x, z); if (!at && (gy < 1.4 || Math.abs(x) > LIM - 40 || Math.abs(z) > LIM - 40 || this.groundAt(x, z, gy + 25) > gy + 0.4 || this.crates.some(c => !c.open && Math.hypot(c.x - x, c.z - z) < 14) || this.nearRadio({ x, y: gy, z }, 6))) continue;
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
    else if (c.kind === 2) { d.inv[0] += 10; d.inv[1] += 10; d.inv[4] += 4; d.inv[6] += 10; d.inv[8] += 8; if (!(d.tools & 512)) { d.tools |= 512; k = 20; } }
    else if (c.kind === 3) { d.inv[0] += rnd(1, 4); d.inv[1] += rnd(1, 3); d.inv[2] += rnd(1, 3); if (Math.random() < 0.35) d.inv[5]++; if (Math.random() < 0.3) d.inv[6] += rnd(2, 4); if (!(d.tools & 512) && Math.random() < 0.09) { d.tools |= 512; d.inv[8] += 5; k = 20; } else if ((d.tools & 512) && Math.random() < 0.3) d.inv[8] += rnd(2, 4); if (!(d.tools & 128) && Math.random() < 0.12) { d.tools |= 128; k = k === 20 ? k : 21; } if (this.parts + this.crates.filter(q => q.kind === 1 && !q.open).length < PARTS && Math.random() < 0.2) { this.parts++; k = 10 + this.parts; } }
    else { d.inv[0] += rnd(3, 6); d.inv[1] += rnd(2, 5); d.inv[2] += rnd(1, 3); d.inv[5] += rnd(0, 2); if (Math.random() < 0.5) d.inv[4] += 1; }
    w.ev('crate', { x: c.x, y: c.y + 1, z: c.z }, p.slot, k);
  }
  /* ---------------- zombies ---------------- */
  stepZombies(dt) {
    const w = this.w, ps = w.players, n = this.night, D = this.D;
    for (const t of this.trees) if (t.regrow > 0 && (t.regrow -= dt) <= 0) { t.wood = t.max || 6; if (t.fid) w.ev('regrow', t, -1, t.fid); }
    for (const r of this.rocks) if (r.regrow > 0 && (r.regrow -= dt) <= 0) { r.stone = r.max || 5; if (r.fid) w.ev('regrow', r, -1, r.fid); }
    if (this.isNight && ps.length) {
      const target = Math.min(40, Math.round(((n <= 1 ? 4 : 3 + n * 4) + (ps.length - 1) * 3) * D.zc)), alive = this.zs.filter(z => !z.dead).length;
      this.spawnT -= dt; if (alive < target && this.spawnT <= 0) { this.spawnT = (n <= 1 ? 3.2 : Math.max(0.5, 2.2 - n * 0.3)) * D.spawn; this.spawnZombie(); }
    }
    // by day a few stragglers roam the island too, so there is always something to fight
    if (!this.isNight && w.wild && ps.length && this.clock > 25 && !this.over) { this.dayT = (this.dayT || 0) - dt; if (this.dayT <= 0) { this.dayT = 6;
      const want = Math.min(7, Math.round((2 + this.night * 0.8 + (ps.length - 1)) * D.zc)), roam = this.zs.filter(z => !z.dead && z.day).length;
      if (roam < want) { const zb = this.spawnZombie(this.night >= 2 && Math.random() < 0.25 ? 5 : this.night >= 3 && Math.random() < 0.2 ? 4 : 0, 38, 68); if (zb) zb.day = true; } } }
    // by day a few zombies lurk in the ruins: loot carefully
    if (!this.isNight && w.wild && this.T.poi && ps.length) { this.lurkT = (this.lurkT || 0) - dt; if (this.lurkT <= 0) { this.lurkT = 3; const L = this.lurked || (this.lurked = new Set());
      this.T.poi.ruins.forEach((R0, i) => { const key = i + ':' + this.night; if (R0.kind === 'camp' || L.has(key)) return; const near = ps.some(p => { const d = Math.hypot(p.cur.p.x - R0.x, p.cur.p.z - R0.z); return d < 80 && d > 28; }); if (!near) return; L.add(key);
        const n = Math.max(1, Math.round((1 + (this.night >= 2 ? 1 : 0) + (Math.random() < 0.4 ? 1 : 0)) * D.lurk));
        for (let k = 0, made = 0; k < 12 && made < n; k++) { const a = Math.random() * 6.28, d = 3 + Math.random() * 6, x = R0.x + Math.cos(a) * d, z = R0.z + Math.sin(a) * d, gy = this.groundAt(x, z, R0.y + 6); if (Math.abs(gy - R0.y) > 2.5) continue; if (w.pw.intersectionWithShape({ x, y: gy + 1.25, z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Capsule(0.5, 0.36), R.QueryFilterFlags.EXCLUDE_SENSORS)) continue; this.addZombie(x, gy + 0.12, z, a + Math.PI, 0); made++; } }); } }
    this.boss = null;
    for (const z of this.zs) {
      if (z.dead) continue;
      if (z.kind === 3) this.boss = z;
      if (z.burn > 0) { z.burn -= dt; if (z.burn <= 0) { this.killZombie(z, 'zburn'); continue; } }
      if (z.calm > 0) z.calm -= dt;
      // nearest player who is still standing
      let tgt = null, td = z.kind === 3 ? 140 : this.isNight ? 70 : 26;
      if (!(z.calm > 0)) for (const p of ps) { if (!this.alive(p) || this.info(p).safeT > 0) continue; const d = Math.hypot(p.cur.p.x - z.x, p.cur.p.z - z.z); if (d < td) { td = d; tgt = p; } }
      // a zombie that spots you calls the others nearby; one that loses you goes to where it last saw you
      if (tgt) { this.alert(z, tgt.cur.p, 6); if (!z.seen) { z.seen = 1; for (const q of this.zs) if (q !== z && !q.dead && Math.hypot(q.x - z.x, q.z - z.z) < 15) this.alert(q, tgt.cur.p, 5); } } else z.seen = 0;
      if (z.alertT > 0) z.alertT -= dt;
      this.moveZombie(z, dt, tgt);
      if (!tgt || tgt.seat || z.rise < 1) continue;
      const Z = ZT[z.kind], sc = Z.scale; z.atk -= dt;
      // spitters lob acid from a distance; leapers pounce
      if (Z.spit && !(z.burn > 0)) { z.spitT = (z.spitT ?? 1.5) - dt; if (td < Z.spit && td > 3.2 && z.spitT <= 0) { z.spitT = 2.4 + Math.random() * 1.2; z.swing = 0.45; this.spit(z, tgt); } }
      if (Z.leap && !(z.burn > 0)) { z.leapT = (z.leapT ?? 1.5) - dt; if (td < Z.leap && td > 2.0 && z.leapT <= 0 && z.grounded) { z.leapT = 3 + Math.random(); const dx = tgt.cur.p.x - z.x, dz = tgt.cur.p.z - z.z, dd = Math.hypot(dx, dz) || 1; z.vy = 7.2; z.kx = dx / dd * 12; z.kz = dz / dd * 12; z.leaping = 0.9; z.swing = 0.45; w.ev('leap', { x: z.x, y: z.y + 1, z: z.z }, -1, z.id); } }
      if (td < 1.1 + sc * 0.3 && Math.abs(tgt.cur.p.y - (z.y + 0.9 * sc)) < 1.2 + sc * 0.6 && z.atk <= 0 && !(z.burn > 0)) {
        z.atk = (z.kind === 1 || z.kind === 5 ? 1.0 : z.kind === 3 || z.kind === 6 ? 1.6 : 1.35) * D.atk; z.swing = 0.45;
        if (z.kind === 6) { w.ev('stomp', { x: z.x, y: z.y + 0.3, z: z.z }, -1, z.id); for (const q of ps) { if (q === tgt || !this.alive(q) || q.seat) continue; const ex = q.cur.p.x - z.x, ez = q.cur.p.z - z.z, ed = Math.hypot(ex, ez); if (ed < 3.4) { q.body.applyImpulse({ x: ex / (ed || 1) * 200, y: 160, z: ez / (ed || 1) * 200 }, true); q.launched = 0.4; } } }
        const dx = tgt.cur.p.x - z.x, dz = tgt.cur.p.z - z.z, d = Math.hypot(dx, dz) || 1, kb = Z.kb;
        tgt.body.applyImpulse({ x: dx / d * 150 * kb, y: 80 * kb, z: dz / d * 150 * kb }, true); tgt.dizzy = Math.max(tgt.dizzy || 0, 0.3); if (kb > 1.5) tgt.launched = 0.4;
        this.hurt(tgt, Z.dmg(n), 'zombie');
      }
    }
    // cars run zombies over (not the king)
    for (const v of w.vehicles) { const lv = v.body.linvel(); if (Math.hypot(lv.x, lv.z) < 6) continue; const t = v.body.translation(); for (const z of this.zs) if (!z.dead && z.kind !== 3 && Math.hypot(z.x - t.x, z.z - t.z) < 2.3 && Math.abs(z.y + 1 - t.y) < 2) { if (z.kind === 2) { z.hp -= 4; z.kx = lv.x * 0.6; z.kz = lv.z * 0.6; if (z.hp > 0) continue; } this.killZombie(z, 'zsplat'); } }
    for (const z of this.zs) if (z.dead) z.deadT = (z.deadT || 0) + dt;
    this.zs = this.zs.filter(z => { if (!z.dead || (z.gone >= 0 && z.deadT < 5)) return true; const m = this.zvis.get(z.id); if (m) { this.w.root.remove(m); this.zvis.delete(z.id); } return false; });
  }
  // spike traps hurt any zombie that walks over them and wear out
  stepSpikes(dt) {
    for (const b of this.blocks.values()) {
      if (b.t !== 4) continue;
      for (const z of this.zs) {
        if (z.dead || z.rise < 1) continue; const sc = ZT[z.kind].scale;
        if (Math.hypot(z.x - b.x, z.z - b.z) > 0.6 + sc * 0.35 || Math.abs(z.y - b.y) > 1) continue;
        z.spikeT = (z.spikeT || 0) - dt; if (z.spikeT > 0) continue;
        z.spikeT = 0.6; z.hp -= 1; z.hurt = 0.25; b.hp--; this.w.ev('spike', { x: z.x, y: z.y + 0.6, z: z.z }, -1, z.id);
        if (z.hp <= 0) this.killZombie(z, 'zdie');
        if (b.hp <= 0) { this.removeBlock(b.id); this.w.ev('blkx', b, -1, b.id); break; }
      }
    }
  }
  // which kind of zombie rises: more variety (and the occasional golem) as the nights go on
  pickKind(n) {
    const r = Math.random(), alive = k => this.zs.filter(q => !q.dead && q.kind === k).length;
    if (n >= 3 && alive(6) < (n >= 5 ? 2 : 1) && r < 0.06 + (n - 3) * 0.02) return 6;
    if (n >= 2 && r < 0.2) return 4;
    if (n >= 2 && r < 0.33) return 5;
    if (n >= 3 && r < 0.45 + (n - 3) * 0.04) return 2;
    return Math.random() < 0.08 + n * 0.05 ? 1 : 0;
  }
  // a water balloon from a car knocks a zombie back (and finishes a weak one)
  balloonHit(b) {
    for (const z of this.zs) { if (z.dead || z.rise < 1) continue; const sc = ZT[z.kind].scale; if (Math.hypot(z.x - b.x, z.z - b.z) > 0.6 * sc + 0.3 || b.y < z.y || b.y > z.y + 2 * sc) continue;
      z.hp -= 1; z.hurt = 0.35; const l = Math.hypot(b.vx, b.vz) || 1; z.kx = b.vx / l * 7 / ZT[z.kind].kb; z.kz = b.vz / l * 7 / ZT[z.kind].kb; this.w.ev('splat', { x: z.x, y: z.y + 1.2 * sc, z: z.z }, -1, 2);
      if (z.hp <= 0) { if (b.owner) this.info(b.owner).kills++; this.killZombie(z, 'zdie'); } return b; }
    return null;
  }
  alert(z, P, t) { z.lastX = P.x; z.lastZ = P.z; z.alertT = Math.max(z.alertT || 0, t); }
  // a spitter's acid: a slow green glob on an arc that splashes players and eats into walls
  spit(z, tgt) {
    const sc = ZT[z.kind].scale, o = { x: z.x + Math.sin(z.yaw) * 0.4, y: z.y + 1.55 * sc, z: z.z + Math.cos(z.yaw) * 0.4 }, P = tgt.cur.p, SP = 15;
    const dx = P.x - o.x, dy = P.y - o.y, dz = P.z - o.z, dd = Math.hypot(dx, dz) || 1, tt = dd / SP;
    this.shots.push({ id: this.sid++, x: o.x, y: o.y, z: o.z, vx: dx / tt, vy: dy / tt + 4.9 * tt, vz: dz / tt, t: 0, stuck: 0, owner: null, acid: 1 });
    this.w.ev('spit', o, -1, z.id);
  }
  // the rifle: a hitscan shot along the camera with a little aim assist; the bang wakes every zombie around
  fire(p, yaw, pitch) {
    const w = this.w, P = p.cur.p, o = { x: P.x, y: P.y + 0.55, z: P.z }, cp = Math.cos(pitch);
    let dir = { x: Math.sin(yaw) * cp, y: -Math.sin(pitch) + 0.03, z: Math.cos(yaw) * cp }; const L = Math.hypot(dir.x, dir.y, dir.z); dir = { x: dir.x / L, y: dir.y / L, z: dir.z / L };
    const MAX = 95, wh = w.pw.castRay(new R.Ray(o, dir), MAX, true, NAVF, undefined, undefined, p.body, c => { const b = c.parent(); return !(b && w.players.some(q => q.body === b)); });
    let bt = wh ? wh.timeOfImpact : MAX, best = null, kind = 0;
    const test = (cx, cy, cz, r) => { const dx = cx - o.x, dy = cy - o.y, dz = cz - o.z, t = dx * dir.x + dy * dir.y + dz * dir.z; if (t < 0.5 || t > bt) return null; const d = Math.hypot(o.x + dir.x * t - cx, o.y + dir.y * t - cy, o.z + dir.z * t - cz); return d < r + t * 0.03 ? t : null; };
    for (const z of this.zs) { if (z.dead || z.rise < 0.8) continue; const sc = ZT[z.kind].scale, t = test(z.x, z.y + 1.0 * sc, z.z, 0.55 * sc); if (t != null && t < bt) { bt = t; best = z; kind = 1; } }
    for (const a of this.animals) { if (a.dead || a.type === 3) continue; const t = test(a.x, a.y + 0.7, a.z, 0.6); if (t != null && t < bt) { bt = t; best = a; kind = 2; } }
    const hx = o.x + dir.x * bt, hy = o.y + dir.y * bt, hz = o.z + dir.z * bt;
    if (kind === 1) { const z = best, d = this.info(p); z.hp -= 7; z.hurt = 0.4; z.kx = dir.x * 9 / ZT[z.kind].kb; z.kz = dir.z * 9 / ZT[z.kind].kb; if (z.hp <= 0) { d.kills++; this.killZombie(z, 'zdie'); } }
    else if (kind === 2) this.hitAnimal(best, p, 6);
    w.ev('rifle', { x: hx, y: hy, z: hz }, p.slot, [r2(o.x), r2(o.y), r2(o.z), kind]);
    for (const z of this.zs) if (!z.dead && Math.hypot(z.x - P.x, z.z - P.z) < 60) this.alert(z, P, 10);
  }
  spawnZombie(force, dmin, dmax) {
    const w = this.w, ps = w.players.filter(p => this.alive(p) && !(this.info(p).safeT > 0)), all = ps.length ? ps : w.players; if (!all.length) return;
    const p = all[Math.floor(Math.random() * all.length)], fog = w.wx === 'fog', n = Math.min(this.night, 10);
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * Math.PI * 2, d = dmin != null ? dmin + Math.random() * (dmax - dmin) : (fog ? 18 : 26) + Math.random() * 22, x = p.cur.p.x + Math.cos(a) * d, z = p.cur.p.z + Math.sin(a) * d, gy = this.T.at(x, z);
      if (gy < 0.8 || this.nearTorch({ x, z }, 12)) continue;
      if (w.players.some(q => Math.hypot(q.cur.p.x - x, q.cur.p.z - z) < (fog ? 14 : 20))) continue;
      const g2 = this.groundAt(x, z, gy + 20); if (g2 > gy + 0.4) continue; // a roof, a rock or a tree is standing here
      const kind = force ?? this.pickKind(n);
      const sc = ZT[kind].scale;
      if (w.pw.intersectionWithShape({ x, y: gy + 1.25 * sc, z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Capsule(0.5 * sc, 0.36 * sc), R.QueryFilterFlags.EXCLUDE_SENSORS)) continue;
      const zb = this.addZombie(x, gy + 0.12, z, a + Math.PI, kind);
      if (kind === 3) { zb.hp = Math.round((zb.hp + Math.max(0, w.players.length - 1) * 25) * this.D.boss); zb.maxHp = zb.hp; w.ev('boss', { x, y: gy + 2, z }, -1, zb.id); }
      return zb;
    }
  }
  addZombie(x, y, z, yaw, kind = 0) {
    if (kind === true) kind = 1; else if (kind === false) kind = 0;
    const id = this.zid++, Z = ZT[kind], sc = Z.scale, n = Math.min(this.night, 10);
    const body = this.w.pw.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + 0.9 * sc, z));
    const col = this.w.pw.createCollider(R.ColliderDesc.capsule(0.5 * sc, 0.33 * sc).setCollisionGroups(G_WORLD), body);
    const z0 = { id, x, y, z, vy: 0, yaw, kind, hp: Z.hp(n), spd: Z.spd(n), run: kind === 1, body, col, atk: 0.5, stuck: 0, side: 0, sideT: 0, kx: 0, kz: 0, hurt: 0, swing: 0, st: 0, flank: Math.random() * 2 - 1, rise: this.instant ? 1 : 0 };
    z0.maxHp = z0.hp;
    this.zs.push(z0); this.w.ev('zspawn', { x, y: y + 0.3, z }, -1, id); return z0;
  }
  // can a zombie walk this way? (player-built blocks don't count: it will chew through them)
  clear(z, ang, sc) {
    const dx = Math.sin(ang), dz = Math.cos(ang), len = 1.3 + sc * 0.5;
    for (const h of [0.45, 1.3]) { const hit = this.w.pw.castRay(new R.Ray({ x: z.x, y: z.y + h * sc, z: z.z }, { x: dx, y: 0, z: dz }), len, true, NAVF, undefined, undefined, z.body, c => !this.blockCols.has(c.handle) && !(c.shapeType && c.shapeType() === R.ShapeType.HeightField)); if (hit) return false; }
    return true;
  }
  moveZombie(z, dt, tgt) {
    if (z.dead) return;
    const Z = ZT[z.kind], sc = Z.scale, wx = this.w.wx;
    if (z.rise < 1) { z.rise = Math.min(1, z.rise + dt / 1.3); z.body.setNextKinematicTranslation({ x: z.x, y: z.y + 0.9 * sc, z: z.z }); z.moving = 0; z.st = 2; return; }
    let dx = 0, dz = 0, spd = z.spd * (wx === 'rain' || wx === 'storm' ? 1.08 : 1) * (this.night <= 1 ? 0.85 : 1);
    const chase = tgt ? tgt.cur.p : z.alertT > 0 && z.lastX != null && Math.hypot(z.lastX - z.x, z.lastZ - z.z) > 2 ? { x: z.lastX, z: z.lastZ } : null;
    if (chase && !(z.burn > 0) && !this.over) {
      dx = chase.x - z.x; dz = chase.z - z.z; let d = Math.hypot(dx, dz) || 1;
      // the horde spreads out and comes at you from the sides instead of queuing up in a line
      if (tgt && d > 5) { const off = z.flank * Math.min(5, d * 0.35), px = -dz / d, pz = dx / d; dx += px * off; dz += pz * off; d = Math.hypot(dx, dz) || 1; }
      dx /= d; dz /= d; if (tgt && d < 0.9 + sc * 0.2) { dx *= 0.1; dz *= 0.1; } if (!tgt) spd *= 0.9;
      // look ahead and pick a way around trees, rocks and ruin walls
      z.navT = (z.navT || 0) - dt;
      if (d > 2 && z.navT <= 0) { z.navT = 0.22; const base = Math.atan2(dx, dz); if (this.clear(z, base, sc)) z.steer = 0; else if (!z.steer || !this.clear(z, base + z.steer, sc)) { z.steer = 0; for (const o of [0.55, 1.1, 1.65, 2.3]) { const s = (z.pref || 1); if (this.clear(z, base + o * s, sc)) { z.steer = o * s; break; } if (this.clear(z, base - o * s, sc)) { z.steer = -o * s; z.pref = -s; break; } } } }
      if (z.steer && d > 2) { const c = Math.cos(z.steer), s = Math.sin(z.steer), ndx = dx * c + dz * s, ndz = -dx * s + dz * c; dx = ndx; dz = ndz; }
    }
    else if (z.calm > 0 && this.w.players.length) { const p0 = this.w.players.reduce((a, b) => Math.hypot(a.cur.p.x - z.x, a.cur.p.z - z.z) < Math.hypot(b.cur.p.x - z.x, b.cur.p.z - z.z) ? a : b); dx = z.x - p0.cur.p.x; dz = z.z - p0.cur.p.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; spd *= 0.6; }
    else { z.wander = (z.wander ?? Math.random() * 6) + dt * 0.3; dx = Math.sin(z.wander); dz = Math.cos(z.wander); spd *= 0.35; }
    if (z.burn > 0) spd *= 0.3;
    if (this.nearTorch(z, 5) && z.kind !== 3) spd *= 0.5;
    if (z.sideT > 0) { z.sideT -= dt; const c = Math.cos(z.side), s = Math.sin(z.side), ndx = dx * c - dz * s, ndz = dx * s + dz * c; dx = ndx; dz = ndz; }
    z.vy = Math.max(-20, z.vy - 18 * dt);
    if (z.leaping > 0) { z.leaping -= dt; spd *= 0.2; }
    let mx = dx * spd * dt + z.kx * dt, mz = dz * spd * dt + z.kz * dt; const kd = z.leaping > 0 ? 1.2 : 6; z.kx *= Math.max(0, 1 - dt * kd); z.kz *= Math.max(0, 1 - dt * kd);
    if (z.hurt > 0) { z.hurt -= dt; mx *= 0.3; mz *= 0.3; }
    this.cc.computeColliderMovement(z.col, { x: mx, y: z.vy * dt, z: mz }, R.QueryFilterFlags.EXCLUDE_SENSORS);
    const mv = this.cc.computedMovement(); z.grounded = this.cc.computedGrounded(); if (z.grounded && z.vy < 0) z.vy = 0;
    const want = Math.hypot(mx, mz), got = Math.hypot(mv.x, mv.z);
    z.x += mv.x; z.y += mv.y; z.z += mv.z; if (z.y < -30) { this.killZombie(z, 'zburn'); return; }
    z.body.setNextKinematicTranslation({ x: z.x, y: z.y + 0.9 * sc, z: z.z });
    if (want > 1e-4) { const ty = Math.atan2(dx, dz); let d = ty - z.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); z.yaw += d * Math.min(1, dt * 6); }
    z.moving = got / dt;
    // blocked: chew through player-built blocks, or try to walk around
    if (want > 0.01 * dt && got < want * 0.3 && chase) {
      z.stuck += dt;
      if (z.stuck > 0.35) {
        let blk = null, bd = 1.2 + sc * 0.5;
        for (const b of this.blocks.values()) { if (!WALL(b.t)) continue; const ex = b.x - z.x, ez = b.z - z.z, d = Math.hypot(ex, ez); if (d < bd && Math.abs(b.y - (z.y + 0.8 * sc)) < 1.2 + sc * 0.4 && (ex * dx + ez * dz) / (d || 1) > 0.3) { bd = d; blk = b; } }
        if (blk) { z.chew = (z.chew || 0) + dt; z.swing = Math.max(z.swing, 0.2); if (z.chew > 0.9) { z.chew = 0; blk.hp -= Z.chew; this.w.ev('blkhit', blk, -1, blk.id); if (blk.hp <= 0) { this.removeBlock(blk.id); this.w.ev('blkx', blk, -1, blk.id); } } }
        else if (z.sideT <= 0) { z.side = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.6); z.sideT = 0.9; }
        if (!blk && z.stuck > 2.5) { z.y += 0.3 * dt * 10; z.vy = 0; } // wriggle free of anything it got wedged in
        if (!blk && z.stuck > 9 && z.kind !== 3) { this.killZombie(z, 'zgone'); return; }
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
  // a life is used: wake up somewhere safe (by your newest campfire, or away from the horde) with half your wood and stone
  down(p) {
    const w = this.w;
    if (this.lives <= 0) { this.over = -1; w.ev('svover', p.cur.p, p.slot, this.isNight ? this.night : this.night + 1); return; } // the game shows k - 1 nights survived
    this.lives--; const d = this.info(p); d.inv[0] = Math.floor(d.inv[0] / 2); d.inv[1] = Math.floor(d.inv[1] / 2); d.hp = 6; d.hunger = Math.max(d.hunger, 4); d.water = Math.max(d.water, 4); d.down = 0; d.safeT = 15;
    w.ev('down', p.cur.p, p.slot, this.lives); w.respawnPlayer(p);
    const danger = (x, z) => { let k = 0; for (const q of this.zs) if (!q.dead && Math.hypot(q.x - x, q.z - z) < 30) k += ZT[q.kind].scale; for (const a of this.animals) if (!a.dead && a.type === 1 && Math.hypot(a.x - x, a.z - z) < 25) k++; return k; };
    const fires = [...this.blocks.values()].filter(b => b.t === 5); let spot = null;
    if (fires.length) { const f = fires.reduce((a, b) => danger(b.x, b.z) <= danger(a.x, a.z) ? b : a, fires[fires.length - 1]), a = Math.random() * Math.PI * 2; spot = { x: f.x + Math.cos(a) * 2.2, z: f.z + Math.sin(a) * 2.2, y: f.y }; }
    else if (w.wild) {
      const P = p.cur.p, cands = [{ x: P.x, z: P.z }];
      for (let k = 0; k < 24; k++) { const a = Math.random() * Math.PI * 2, r = 45 + k * 6 + Math.random() * 20; cands.push({ x: P.x + Math.cos(a) * r, z: P.z + Math.sin(a) * r }); }
      for (const R0 of (this.T.poi.ruins || [])) if (R0.kind === 'camp') cands.push({ x: R0.x + 4, z: R0.z + 4 });
      for (const c of cands) { const g = this.T.at(c.x, c.z); if (g < 1.4 || Math.abs(c.x) > LIM - 60 || Math.abs(c.z) > LIM - 60) continue; if (danger(c.x, c.z) === 0) { spot = { x: c.x, z: c.z, y: this.groundAt(c.x, c.z, g + 30) }; break; } }
    } else { const a = Math.random() * Math.PI * 2; spot = { x: this.radio.x + Math.cos(a) * 3, z: this.radio.z + (3.5 + Math.sin(a) * 1.5) * this.radioPos.f, y: this.radio.y }; }
    if (spot) p.teleport(spot.x, spot.y + 1.4, spot.z);
    // the horde loses interest for a while and backs off
    const S0 = spot || p.cur.p;
    for (const z of this.zs) { if (z.dead || z.kind === 3) continue; const dx = z.x - S0.x, dz = z.z - S0.z, dd = Math.hypot(dx, dz); if (dd < 40) { z.calm = 15; z.kx = dx / (dd || 1) * 10; z.kz = dz / (dd || 1) * 10; z.hurt = 0.6; } }
    for (const a of this.animals) if (!a.dead && a.type !== 0 && Math.hypot(a.x - S0.x, a.z - S0.z) < 30) { a.fear = 6; a.angry = 0; a.charge = 0; }
  }
  /* ---------------- save / continue (solo or host) ---------------- */
  serialize() {
    const ps = this.w.players, p0 = ps[0], pd = {};
    for (const p of ps) { const d = this.info(p); pd[p.id] = { hp: d.hp, hunger: r2(d.hunger), water: r2(d.water), inv: d.inv.slice(), tools: d.tools, kills: d.kills, sel: d.sel | 0 }; }
    return { v: 7, diff: this.diff, endless: this.endless ? 1 : 0, clock: r2(this.clock), night: this.night, isNight: this.isNight, lives: this.lives, parts: this.parts, radioFixed: this.radioFixed, stats: this.stats, pd,
      pos: p0 ? [r2(p0.cur.p.x), r2(p0.cur.p.y), r2(p0.cur.p.z)] : null, wx: this.w.wx,
      blocks: [...this.blocks.values()].map(b => [b.t, r2(b.x), r2(b.y), r2(b.z), b.ix, b.iz, r2(b.base), b.hp, r2(b.rot || 0)]),
      trees: this.trees.map((t, i) => t.wood < t.max ? [i, t.wood, Math.round(t.regrow || 0)] : null).filter(Boolean),
      rocks: this.rocks.map((t, i) => t.stone < t.max ? [i, t.stone, Math.round(t.regrow || 0)] : null).filter(Boolean),
      bushes: this.bushes.map(b => b.berries).join(''), at: Date.now(),
      dogs: this.animals.filter(a => a.type === 3 && !a.dead).map(a => [r2(a.x), r2(a.z), a.pet != null ? Math.max(0, ps.findIndex(p => p.id === a.pet)) : -1, a.hp, a.v | 0]) };
  }
  restore(o) {
    if (!o || o.v !== 7) return false;
    this.diff = o.diff | 0; this.endless = !!o.endless; this.clock = o.clock; this.night = o.night | 0; this.isNight = !!o.isNight; this.parts = o.parts | 0; this.radioFixed = !!o.radioFixed; if (o.stats) this.stats = o.stats;
    for (const b of o.blocks || []) { const nb = this.addBlock(this.bid++, b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[8] || 0); nb.hp = b[7] || nb.hp; nb.pop = 1; }
    for (const [i, wood, rg] of o.trees || []) if (this.trees[i]) { this.trees[i].wood = wood; this.trees[i].regrow = rg || (wood <= 0 ? 100 : 0); }
    for (const [i, st, rg] of o.rocks || []) if (this.rocks[i]) { this.rocks[i].stone = st; this.rocks[i].regrow = rg || (st <= 0 ? 140 : 0); }
    if (typeof o.bushes === 'string') this.bushes.forEach((b, i) => { b.berries = +o.bushes[i] || 0; if (!b.berries) b.regrow = 120; }); this.bbDirty = true;
    const ps = this.w.players;
    if (Array.isArray(o.dogs)) { this.dogsPlaced = true; for (const [x, z, oi, hp, v] of o.dogs) { const pet = oi >= 0 && ps.length ? (ps[oi] || ps[0]).id : null, dg = this.addDog(x, z, pet, hp || 8, v); dg.met = true; } }
    for (const p of ps) { const s = o.pd && (o.pd[p.id] || (p === ps[0] && o.pd[Object.keys(o.pd)[0]])); if (!s) continue; const d = this.info(p); Object.assign(d, { hp: Math.max(1, s.hp), hunger: s.hunger, water: s.water ?? 6, inv: (s.inv || []).concat([0, 0, 0, 0, 0, 0, 0, 0, 0]).slice(0, 9), tools: s.tools | 0, kills: s.kills | 0, sel: s.sel | 0 }); d.safeT = 6; }
    this.fellAll();
    if (o.pos && ps[0]) ps[0].teleport(o.pos[0], o.pos[1] + 0.5, o.pos[2]);
    this.livesSet = true; this.lives = Math.max(1, o.lives | 0); this.seen = new Set(ps.map(p => p.id)); this.dropCrates(true); this.fillLoot();
    return true;
  }
  /* ---------------- network ---------------- */
  snap(s, full) {
    const ps = this.w.players;
    s.sv = { c: Math.round(this.clock * 10) / 10, n: this.night, nt: this.isNight ? 1 : 0, lv: this.lives, ov: this.over, pt: this.parts, rf: this.radioFixed ? 1 : 0, df: this.diff, en: this.endless ? 1 : 0,
      pl: ps.map(p => { const d = this.info(p); return [p.id, d.hp, Math.round(d.hunger * 10), Math.round(d.water * 10), d.tools, Math.ceil(d.down), d.kills, Math.round(d.useK * 100), d.useKind, d.inv, d.sel | 0, d.selHint | 0]; }),
      z: this.zs.filter(z => !z.dead).map(z => [z.id, r2(z.x), r2(z.y), r2(z.z), r2(z.yaw), z.st | (z.burn > 0 ? 4 : 0) | (z.rise < 1 ? 32 : 0) | (z.hurt > 0 ? 64 : 0) | (z.kind << 8)]),
      bh: this.boss ? [Math.max(0, this.boss.hp), this.boss.maxHp] : 0,
      cr: this.crates.map(c => [c.id, c.x, c.y, c.z, c.kind, c.open ? 1 : 0, Math.round(c.h * 10) / 10]),
      ar: this.shots.map(a => [a.id, r2(a.x), r2(a.y), r2(a.z), r2(a.vx), r2(a.vy), r2(a.vz), a.stuck, a.acid ? 1 : 0]),
      dr: [...this.blocks.values()].filter(b => b.t === 6 && b.open).map(b => b.id),
      st: [this.stats.kills, this.stats.built, this.stats.crates] };
    if (this.animals.length || full) s.sv.an = this.animals.map(a => { const r = [a.id, r2(a.x), r2(a.y), r2(a.z), r2(a.yaw), a.dead ? 3 : a.st, a.type | (a.buck ? 4 : 0)]; if (a.type === 3) r.push(a.pet ?? -1, a.hp, a.v | 0); return r; });
    if (this.bushes.length && (full || this.bbDirty)) { s.sv.bb = this.bushes.map(b => b.berries).join(''); this.bbDirty = false; }
    if (full) { s.sb = [...this.blocks.values()].map(b => [b.id, b.t, r2(b.x), r2(b.y), r2(b.z), b.ix, b.iz, r2(b.base), r2(b.rot || 0)]); s.sv.fl = [...this.trees.filter(t => t.wood <= 0), ...this.rocks.filter(r => r.stone <= 0)].map(o => o.fid); }
  }
  // trees and rocks that are already gone (loaded game, late join) are hidden at once
  fellAll(list) { const now = FELL.t.value, ids = list || [...this.trees.filter(t => t.wood <= 0), ...this.rocks.filter(r => r.stone <= 0)].map(o => o.fid); for (const id of ids) if (id) fellSet(id, now, (id * 2.39) % 6.28, id > 4000, true); }
  // a felled tree tips over (or a mined-out rock crumbles), and grows back later
  fellFx(k) { const id = k >> 4, q = k & 15; if (id) fellSet(id, FELL.t.value, q * Math.PI / 8, id > 4000); }
  regrowFx(id) { if (id) fellGrow(id, FELL.t.value); }
  apply(s) {
    const v = s.sv; if (!v) return;
    this.clock = v.c; this.night = v.n; this.isNight = !!v.nt; this.lives = v.lv; this.over = v.ov; this.parts = v.pt | 0; this.radioFixed = !!v.rf; this.diff = v.df ?? 1; this.endless = !!v.en;
    for (const a of v.pl || []) { const d = this.info(a[0]); d.hp = a[1]; d.hunger = a[2] / 10; d.water = a[3] / 10; d.tools = a[4]; d.down = a[5]; d.kills = a[6]; d.useK = a[7] / 100; d.useKind = a[8] || ''; if (Array.isArray(a[9])) d.inv = a[9]; d.sel = a[10] | 0; d.selHint = a[11] | 0; }
    const seen = new Set();
    for (const [id, x, y, z, yaw, st] of v.z) { seen.add(id); let q = this.zs.find(o => o.id === id); if (!q) { q = { id, x, y, z, yaw, tx: x, ty: y, tz: z, tyaw: yaw, st, kind: st >> 8, rise: st & 32 ? 0 : 1 }; this.zs.push(q); } q.tx = x; q.ty = y; q.tz = z; q.tyaw = yaw; if ((st & 3) === 1 && q.st !== 1) q.swing = 0.45; q.st = st & 3; q.burn = st & 4 ? 1 : 0; q.kind = st >> 8; q.run = q.kind === 1 || q.kind === 5; q.hurt = st & 64 ? 0.2 : 0; }
    for (const q of this.zs) if (!seen.has(q.id) && !q.dead) { q.dead = true; q.gone = 0; }
    this.bossHp = v.bh || 0;
    const cs = new Set(); for (const [id, x, y, z, kind, open, h] of v.cr || []) { cs.add(id); let c = this.crates.find(o => o.id === id); if (!c) { c = { id, x, y, z, kind, open: !!open, h, openT: 0 }; this.crates.push(c); } c.open = !!open; c.h = h; }
    this.crates = this.crates.filter(c => cs.has(c.id) || (c.open && c.openT < 3));
    if (v.ar) { const sa = new Set(); for (const [id, x, y, z, vx, vy, vz, stuck, ac] of v.ar) { sa.add(id); let a = this.shots.find(o => o.id === id); if (!a) { a = { id, x, y, z, vx, vy, vz, stuck, t: 0, acid: ac | 0 }; this.shots.push(a); } Object.assign(a, { tx: x, ty: y, tz: z, vx, vy, vz, stuck }); } this.shots = this.shots.filter(a => sa.has(a.id)); }
    if (v.st) this.stats = { kills: v.st[0], built: v.st[1], crates: v.st[2] };
    if (v.an) { const seenA = new Set(); for (const [id, x, y, z, yaw, st, f, pet, hp, dv] of v.an) { seenA.add(id); let a = this.animals.find(o => o.id === id); if (!a) { a = { id, x, y, z, yaw, type: f & 3, buck: !!(f & 4), deadT: 0, v: dv | 0 }; this.animals.push(a); } a.tx = x; a.ty = y; a.tz = z; a.tyaw = yaw; a.st = st; if (a.type === 3) { a.pet = pet >= 0 ? pet : null; a.hp = hp; a.ko = st === 5 ? 1 : 0; } if (st === 3 && !a.dead) { a.dead = 1; a.deadT = 0; } } for (const a of this.animals) if (!seenA.has(a.id)) { a.dead = 2; a.deadT = 99; } this.animals = this.animals.filter(a => seenA.has(a.id)); }
    if (typeof v.bb === 'string') this.bushes.forEach((b, i) => { b.berries = +v.bb[i] || 0; });
    if (v.fl) this.fellAll(v.fl);
    if (v.dr) { const op = new Set(v.dr); for (const b of this.blocks.values()) if (b.t === 6) b.open = op.has(b.id); }
    if (s.sb) { const ids = new Set(s.sb.map(b => b[0])); for (const id of [...this.blocks.keys()]) if (!ids.has(id)) this.removeBlock(id); for (const [id, t, x, y, z, ix, iz, base, rot] of s.sb) this.addBlock(id, t, x, y, z, ix, iz, base, rot || 0); }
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
    const band = this.bandMat || (this.bandMat = new THREE.MeshStandardMaterial({ color: '#59636d', metalness: 0.8, roughness: 0.35 }));
    for (const s of [-1, 1]) { const b = new THREE.Mesh(rbox(0.08, 0.88, 0.84, 0.02), band); b.position.set(s * 0.4, 0.43, 0); g.add(b); }
    const sym = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ color: gold ? '#ffffff' : '#ff4d4d', transparent: true, opacity: 0.9 })); sym.position.set(0, 0.45, 0.41); g.add(sym);
    const chute = new THREE.Group(); const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ color: gold ? '#ffcf4d' : '#e8eef3', roughness: 0.8, side: THREE.DoubleSide })); canopy.position.y = 3.2; chute.add(canopy);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, line = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.6, 3), band); line.position.set(Math.cos(a) * 0.7, 2.05, Math.sin(a) * 0.7); line.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); chute.add(line); }
    g.add(chute);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.5, 30, 12, 1, true), new THREE.MeshBasicMaterial({ color: gold ? '#ffd35a' : kind === 2 ? '#c69bff' : '#bfe6ff', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })); beam.position.y = 15; g.add(beam);
    g.traverse(o => { if (o.isMesh && o !== beam) { o.castShadow = true; o.receiveShadow = true; } });
    g.userData = { chute, beam, noBatch: true }; return g;
  }
  // the local player's build preview (set by the game every frame while a build key is held)
  setPreview(pos, yaw, type) { this.prev = type ? { pos, yaw, type } : null; }
  // a swing (punch, sword, bow) of the player behind this view: drives the held-item animation
  swingView(view, kind) { this.swingT.set(view, { t: 0, kind }); }
  visual(dt, client) {
    const w = this.w, g = w.gfx; FELL.t.value = performance.now() / 1000;
    if (g.setDayNight) g.setDayNight(this.dayK(), this.sunArc(), w.waterMesh);
    const cam = [...w.views.values()][0], cp = cam ? cam.root.position : new V3();
    this.t += client ? dt : 0;
    // zombies
    for (const z of this.zs) {
      let m = this.zvis.get(z.id); const Z = ZT[z.kind || 0];
      if (!m) { m = zombieRig(z.kind || 0, z.id); w.root.add(m); this.zvis.set(z.id, m); m.position.set(z.x, z.y, z.z); m.scale.setScalar(Z.scale); m.rotation.y = z.yaw; if (this.instant) z.rise = 1; }
      if (client && !z.dead) { const k = Math.min(1, dt * 10); z.x += (z.tx - z.x) * k; z.y += (z.ty - z.y) * k; z.z += (z.tz - z.z) * k; let d = z.tyaw - z.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); z.yaw += d * k; if (z.rise < 1) z.rise = Math.min(1, z.rise + dt / 1.3); if (z.swing > 0) z.swing -= dt; }
      if (z.dead) { z.gone = (z.gone || 0) + dt; if (z.gone > 2.4) { w.root.remove(m); this.zvis.delete(z.id); z.gone = -1; continue; } }
      const prevX = m.position.x, prevZ = m.position.z; m.position.set(z.x, z.y, z.z); if (!z.dead) m.rotation.y = z.yaw;
      const sp = z.dead ? 0 : Math.hypot(m.position.x - prevX, m.position.z - prevZ) / Math.max(dt, 1e-3) / Z.scale;
      const near = Math.hypot(z.x - cp.x, z.z - cp.z);
      zombieShadows(m, near < 20); zombieMatState(m, z.burn > 0 ? 1 : z.hurt > 0 ? 2 : 0);
      if (near > 140 && !z.dead) { m.visible = false; continue; } m.visible = true;
      animZombie(m, { sp: Math.min(6, sp), atk: z.swing > 0 ? z.swing / 0.45 : 0, hurt: Math.max(0, Math.min(1, (z.hurt || 0) / 0.35)), dead: z.dead ? z.gone : -1, rise: z.rise ?? 1, t: this.t, dt });
      if (z.burn > 0 && Math.random() < dt * 14) g.fx.emit({ p: new V3(z.x + (Math.random() - 0.5) * 0.5, z.y + 1 + Math.random(), z.z + (Math.random() - 0.5) * 0.5), v: new V3(0, 1.5 + Math.random(), 0), life: 0.9, size: 0.12, col: Math.random() < 0.5 ? '#ff8a2a' : '#555555', g: 0.01, drag: 0.4 });
      if ((z.rise ?? 1) < 1 && Math.random() < dt * 18) g.fx.emit({ p: new V3(z.x + (Math.random() - 0.5) * 0.9, z.y + 0.05, z.z + (Math.random() - 0.5) * 0.9), v: new V3((Math.random() - 0.5) * 1.5, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5), life: 0.8, size: 0.07, col: Math.random() < 0.5 ? '#5a4632' : '#3d3024', g: 0.5, drag: 0.2 });
    }
    if (client) this.zs = this.zs.filter(z => !(z.dead && z.gone < 0));
    // zombie groans nearby
    this.groanT -= dt;
    if (this.groanT <= 0) { this.groanT = 1.6 + Math.random() * 2.4; const near = this.zs.filter(z => !z.dead && Math.hypot(z.x - cp.x, z.z - cp.z) < 26); if (near.length && w.sfxLocal) { const z = near[Math.floor(Math.random() * near.length)]; w.sfxLocal(z.kind === 3 ? 'zroar' : 'zgroan', { x: z.x, y: z.y + 1.5, z: z.z }, z.kind); } }
    // blocks pop in; torch flames flicker; the nearest torches cast real light
    const torches = [];
    for (const b of this.blocks.values()) { const m = this.bvis.get(b.id); if (!m) continue; if (b.pop < 1) { b.pop = this.instant ? 1 : Math.min(1, b.pop + dt * 6); const k = b.pop; m.scale.setScalar(0.3 + 0.7 * k * (1.15 - 0.15 * k)); }
      if (b.t === 6 && m.userData.hinge) { const hg = m.userData.hinge, want = b.open ? -1.55 : 0; hg.rotation.y += (want - hg.rotation.y) * Math.min(1, dt * 9); }
      if (b.t === 3 || b.t === 5) { const f = m.userData.flame; f.scale.set(1, 0.85 + Math.random() * 0.35, 1); torches.push(b); if (b.t === 5) { f.rotation.y += dt * 2; if (Math.random() < dt * 9) g.fx.emit({ p: new V3(b.x + (Math.random() - 0.5) * 0.4, b.y + 0.5, b.z + (Math.random() - 0.5) * 0.4), v: new V3((Math.random() - 0.5) * 0.4, 1.6 + Math.random() * 1.4, (Math.random() - 0.5) * 0.4), life: 1.2, size: 0.03, col: '#ffb347', drag: 0.3 }); } } }
    torches.sort((a, b) => Math.hypot(a.x - cp.x, a.z - cp.z) - Math.hypot(b.x - cp.x, b.z - cp.z));
    const k = this.dayK();
    this.ensureLights();
    for (let i = 0; i < 4; i++) {
      const L = this.lights[i];
      const b = torches[i]; if (b) { const fire = b.t === 5; L.position.set(b.x, b.y + (fire ? 1.0 : 1.6), b.z); L.distance = fire ? 24 : 14; L.color.set(fire ? '#ff9a48' : '#ffae5a'); L.intensity = (fire ? 13 + Math.random() * 4 : 6 + Math.random() * 1.5) * (0.25 + k); } else L.intensity = 0;
    }
    // fireflies drift about on calm nights
    if (w.wild && k > 0.6 && !['rain', 'storm', 'snow'].includes(w.wx) && Math.random() < dt * 8) { const a = Math.random() * 6.28, r = 5 + Math.random() * 12, x = cp.x + Math.cos(a) * r, z = cp.z + Math.sin(a) * r, gy = this.T.at(x, z); if (gy > 0.6) g.fx.emit({ p: new V3(x, gy + 0.4 + Math.random() * 1.8, z), v: new V3((Math.random() - 0.5) * 0.6, (Math.random() - 0.3) * 0.3, (Math.random() - 0.5) * 0.6), life: 3.5 + Math.random() * 2, size: 0.06, col: Math.random() < 0.7 ? '#d6ff6a' : '#fff3a0', drag: 0.15, blink: 2.5 + Math.random() * 2.5 }); }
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
    for (const [id, m] of this.cvis) if (!live.has(id)) { w.root.remove(m); this.cvis.delete(id); const keep = [this.matWood, this.bandMat, this.chestMat, this.ironMat]; m.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose && !keep.includes(o.material)) o.material.dispose(); }); }
    // animals
    const liveA = new Set();
    for (const a of this.animals) {
      liveA.add(a.id); let m = this.avis.get(a.id);
      if (!m) { m = a.type === 3 ? dogRig(a.v) : a.type === 1 ? wolfRig() : a.type === 2 ? boarRig() : deerRig(a.buck); w.root.add(m); this.avis.set(a.id, m); m.position.set(a.x, a.y, a.z); }
      if (client && a.tx != null && !a.dead) { const kk = Math.min(1, dt * 10); a.x += (a.tx - a.x) * kk; a.y += (a.ty - a.y) * kk; a.z += (a.tz - a.z) * kk; let dy = a.tyaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * kk; }
      if (client && a.dead) a.deadT += dt;
      const sp = Math.hypot(a.x - m.position.x, a.z - m.position.z) / Math.max(dt, 1e-3);
      m.position.set(a.x, a.y, a.z); m.rotation.y = a.yaw;
      const far = Math.hypot(a.x - cp.x, a.z - cp.z); m.visible = far < 160; if (!m.visible) continue;
      const ko = a.type === 3 && a.st === 5; animQuad(m, { sp: Math.min(10, sp), st: a.st, dead: !!a.dead || ko, deadT: ko ? 0 : a.deadT || 0, t: this.t + a.id, dt });
    }
    for (const [id, m] of this.avis) if (!liveA.has(id)) { w.root.remove(m); this.avis.delete(id); }
    // arrows in flight
    const liveS = new Set(), up = new V3(0, 1, 0), dv = new V3();
    for (const s of this.shots) {
      liveS.add(s.id); let m = this.svis.get(s.id); if (!m) { m = s.acid ? new THREE.Mesh(this.acidGeo || (this.acidGeo = new THREE.IcosahedronGeometry(0.16, 1)), this.acidMat || (this.acidMat = new THREE.MeshBasicMaterial({ color: '#9bff3a', toneMapped: false }))) : toolMesh('arrow'); m.castShadow = false; w.root.add(m); this.svis.set(s.id, m); }
      if (s.acid && !s.stuck && Math.random() < dt * 30) g.fx.emit({ p: new V3(s.x, s.y, s.z), v: new V3((Math.random() - 0.5) * 0.5, -0.3, (Math.random() - 0.5) * 0.5), life: 0.5, size: 0.06, col: '#8be03a', g: -4, drag: 0.5 });
      if (client && s.tx != null) { if (!s.stuck) { s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy -= 9.8 * dt; } const kk = Math.min(1, dt * 12); s.x += (s.tx - s.x) * kk; s.y += (s.ty - s.y) * kk; s.z += (s.tz - s.z) * kk; }
      m.position.set(s.x, s.y, s.z); if (!s.stuck && !s.acid) { dv.set(s.vx, s.vy, s.vz).normalize(); m.quaternion.setFromUnitVectors(up, dv); m.position.addScaledVector(dv, -0.6); }
    }
    for (const [id, m] of this.svis) if (!liveS.has(id)) { w.root.remove(m); this.svis.delete(id); }
    // what everybody holds: the tool for the job, swung in time with the work
    this.heldVisual(dt, client);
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
      const flat = pv.type >= 3; this.ghost.visible = !flat; this.ghostFlat.visible = flat; this.ghostFlat.scale.setScalar(pv.type === 5 ? 1.35 : 1);
      (flat ? this.ghostFlat : this.ghost).position.set(c.x, flat ? c.y + 0.06 : c.y, c.z);
      this.ghost.material.color.set(c.ok ? '#7dff9a' : '#ff6b6b'); this.ghost.material.opacity = 0.26 + Math.sin(this.t * 8) * 0.06;
    } else if (this.ghost) { this.ghost.visible = false; this.ghostFlat.visible = false; }
  }
  // fishing: a red-and-white float bobs out on the water on a line from the rod tip, and dips when a fish bites
  bobber(v, d) {
    let B = v.svBob;
    if (!d) { if (B) B.g.visible = false; return; }
    if (!B) {
      const g = new THREE.Group(), bob = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: '#e8402f', roughness: 0.4 }), white = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.4 });
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), red), bot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), white), stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 5), red); stick.position.y = 0.11; bob.add(top, bot, stick);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 10 }, () => new V3())), new THREE.LineBasicMaterial({ color: '#e8e8e8', transparent: true, opacity: 0.8 }));
      line.frustumCulled = false; g.add(bob, line); this.w.root.add(g); B = v.svBob = { g, bob, line, tip: new V3(), dip: 0 };
    }
    B.g.visible = true; const P = v.root.position, yaw = v.yaw, t = this.t, bite = (d.useK || 0) > 0.88;
    B.dip += ((bite ? 1 : 0) - B.dip) * 0.25;
    const bx = P.x + Math.sin(yaw) * 3.4, bz = P.z + Math.cos(yaw) * 3.4, by = 0.03 + Math.sin(t * 2.6 + P.x) * 0.03 - B.dip * (0.1 + Math.abs(Math.sin(t * 22)) * 0.06);
    B.bob.position.set(bx, by, bz); B.bob.rotation.z = Math.sin(t * 1.7) * 0.15 + B.dip * Math.sin(t * 30) * 0.3;
    if (bite && Math.random() < 0.3) this.w.gfx.fx.emit({ p: new V3(bx + (Math.random() - 0.5) * 0.3, 0.05, bz + (Math.random() - 0.5) * 0.3), v: new V3((Math.random() - 0.5) * 0.8, 1 + Math.random(), (Math.random() - 0.5) * 0.8), life: 0.5, size: 0.04, col: '#e6f6ff', g: -6, drag: 0.3 });
    // the line hangs from the rod tip to the float with a little sag
    const H = v.svHeld; if (H && H.mesh) { H.mesh.updateWorldMatrix(true, false); B.tip.set(0, 2.05, 0).applyMatrix4(H.mesh.matrixWorld); } else B.tip.set(P.x, P.y + 1.5, P.z);
    const pos = B.line.geometry.attributes.position; for (let i = 0; i < 10; i++) { const k = i / 9; pos.setXYZ(i, B.tip.x + (bx - B.tip.x) * k, B.tip.y + (by + 0.06 - B.tip.y) * k - Math.sin(k * Math.PI) * (0.35 - B.dip * 0.3), B.tip.z + (bz - B.tip.z) * k); } pos.needsUpdate = true;
  }
  heldVisual(dt, client) {
    const w = this.w, q = new THREE.Quaternion(), e = new THREE.Euler(), nightK = this.dayK(), lit = [], beams = [];
    for (const [id, v] of w.views) {
      if (!v.hands || !v.limbs) continue;
      { const dd = this.info(id), on = !!(dd.tools & 64) && nightK > 0.25 && !(dd.down > 0) && v.root.visible !== false;
        if (on && !v.svLamp) { v.svLamp = lanternMesh(); v.limbs.add(v.svLamp); } else if (!on && v.svLamp) { v.limbs.remove(v.svLamp); v.svLamp = null; }
        if (v.svLamp) { const hp = v.hands[0].position; v.svLamp.position.set(hp.x, hp.y - 0.12, hp.z); v.svLamp.rotation.set(Math.sin(this.t * 3 + id) * 0.12, v.yaw, Math.cos(this.t * 2.3) * 0.1); lit.push(v.svLamp.position); } }
      const d = this.info(id), sw = this.swingT.get(v); if (sw) { sw.t += dt; if (sw.t > 0.5) this.swingT.delete(v); }
      const uk = d.useKind;
      let name = uk === 'chop' ? (d.tools & 1 ? 'axe' : null) : uk === 'mine' ? (d.tools & 2 ? 'pick' : null) : uk === 'fish' ? 'rod' : uk === 'cook' ? 'meat' : null;
      const sel = owns(d, d.sel | 0) ? d.sel | 0 : 0;
      if (!uk && sw && sw.kind === 2) name = 'bow';
      else if (!uk && !name) name = sel === 1 ? 'sword' : sel === 2 ? 'battleaxe' : sel === 3 ? 'bow' : sel === 4 ? 'rifle' : sel === 5 ? 'flashlight' : d.tools & 256 ? 'battleaxe' : d.tools & 4 ? 'sword' : d.tools & 1 ? 'axe' : d.tools & 2 ? 'pick' : null;
      if (d.down > 0 || v.root.visible === false) name = null;
      let H = v.svHeld; if (!H || H.name !== name) { if (H && H.mesh) v.limbs.remove(H.mesh); H = v.svHeld = { name, mesh: name ? toolMesh(name, (name === 'rifle' ? 1.25 : name === 'flashlight' ? 1.3 : 1.45) * (v.person ? 0.74 : 1)) : null }; if (H.mesh) v.limbs.add(H.mesh); }
      // armour vest
      const arm = !!(d.tools & 32); if (arm && !v.svArmor) { v.svArmor = armorMesh(); if (v.person) { const D = v.person.D, g = v.svArmor; g.scale.set(0.43 * Math.max(D.ws, D.ww * 0.92) + 0.03, (D.sh_ - D.hip_) / 0.50, 0.40 * Math.max(D.ds, D.dw * 0.92) + 0.03); g.position.y = (D.sh_ + D.hip_) / 2 + 0.02; v.chest.add(g); } else v.inner.add(v.svArmor); } else if (!arm && v.svArmor) { v.svArmor.removeFromParent(); v.svArmor = null; }
      this.bobber(v, uk === 'fish' && H.name === 'rod' ? d : null);
      if (!H.mesh) continue;
      const hand = v.hands[1].position; H.mesh.position.copy(hand);
      // swing angle: chopping and mining follow the work timer, the sword slashes on attack, the rod bobs, idle tools rest
      let pitch = 0.35, roll = -0.25;
      if (uk === 'chop' || uk === 'mine') { const u = d.useK || 0, ph = (this.t * (d.tools & (uk === 'chop' ? 1 : 2) ? 3 : 1.35)) % 1; pitch = -0.5 + Math.pow(ph, 2.2) * 2.3; roll = -0.1; }
      else if (uk === 'fish') { pitch = 0.95 + Math.sin(this.t * 2) * 0.05; roll = 0; }
      else if (uk === 'cook') { pitch = 1.25 + Math.sin(this.t * 3) * 0.08; roll = 0; }
      else if (name === 'bow') { pitch = 1.45; roll = Math.PI / 2; }
      else if (name === 'rifle' || name === 'flashlight') { const lp = v.face ? Math.max(-1, Math.min(1, -v.face.rotation.x * 4)) : 0; pitch = Math.PI / 2 + lp * 0.8 - (sw && name === 'rifle' ? Math.max(0, 0.3 - sw.t) * 1.2 : 0); roll = 0; if (name === 'flashlight') beams.push({ v, mesh: H.mesh, lp }); }
      else if (sw) { const k = Math.min(1, sw.t / 0.22); pitch = -0.6 + Math.sin(k * Math.PI * 0.5) * 2.2 - Math.max(0, sw.t - 0.22) * 2; roll = -0.4 + k * 0.6; }
      e.set(pitch, v.yaw, roll, 'YXZ'); q.setFromEuler(e); H.mesh.quaternion.copy(q);
    }
    const cam = [...w.views.values()][0], cp = cam ? cam.root.position : null; if (cp) lit.sort((a, b) => a.distanceTo(cp) - b.distanceTo(cp));
    (this.llights || []).forEach((L, i) => { const P = lit[i]; if (P) { L.position.set(P.x, P.y + 0.15, P.z); L.intensity = (5 + Math.random() * 0.8) * nightK; } else L.intensity = 0; });
    // spot lights: two flashlight beams (nearest first) and the headlights of the two nearest cars with someone in them
    this.ensureLights();
    if (cp) beams.sort((a, b) => a.v.root.position.distanceTo(cp) - b.v.root.position.distanceTo(cp));
    const fw = this._fw || (this._fw = new V3());
    for (let i = 0; i < 2; i++) { const L = this.spots[i], B = beams[i]; if (!B) { L.intensity = 0; continue; } B.mesh.updateWorldMatrix(true, false); L.position.set(0, 0.3, 0).applyMatrix4(B.mesh.matrixWorld); fw.set(0, 6, 0).applyMatrix4(B.mesh.matrixWorld); L.target.position.copy(fw); L.target.updateMatrixWorld(); L.intensity = 38 * (0.25 + nightK); }
    const cars = cp ? w.vehicles.filter(vh => vh.kind === 'car' && vh.seats.some(Boolean)).sort((a, b) => a.mesh.position.distanceTo(cp) - b.mesh.position.distanceTo(cp)) : [];
    for (let i = 0; i < 2; i++) { const L = this.spots[2 + i], C = cars[i]; if (!C || nightK < 0.15) { L.intensity = 0; continue; } const m = C.mesh; m.updateWorldMatrix(true, false); L.position.set(0, 0.3, 2.2).applyMatrix4(m.matrixWorld); L.target.position.set(0, -1.6, 16).applyMatrix4(m.matrixWorld); L.target.updateMatrixWorld(); L.intensity = 70 * nightK; }
  }
}
