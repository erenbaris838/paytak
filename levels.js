// Level definitions. Coordinates in meters; players travel toward +Z.
// Player: walk 4.6 m/s, jump lifts ~1.6 m, comfortable gaps <= 3 m, grab reach ~3.3 m when jumping.
import R from './vendor/rapier.mjs';
import { THREE, stormCloudMesh, rbox } from './gfx.js';
const PI = Math.PI;

export const LEVELS = [
  { id: 'meadow', theme: 'morning', music: 0, build: meadow, story: true },
  { id: 'windmill', theme: 'noon', music: 1, build: windmill, story: true },
  { id: 'castle', theme: 'sunset', music: 2, build: castle, story: true },
  { id: 'storm', theme: 'storm', music: 5, build: storm, story: true },
  { id: 'lighthouse', theme: 'dusk', music: 3, build: lighthouse, story: true },
  { id: 'park', theme: 'noon', music: 0, build: park, free: true },
  { id: 'chase', theme: 'jungle', music: 5, build: chase, free: true },
  { id: 'magnet', theme: 'noon', music: 2, build: magnet, free: true },
  { id: 'ropes', theme: 'sunset', music: 1, build: ropes, free: true },
  { id: 'gauntlet', theme: 'noon', music: 1, build: gauntlet, free: true },
  { id: 'sky', theme: 'morning', music: 0, build: sky, free: true, wx: ['clear', 'clear', 'cloudy'] },
  { id: 'lava', theme: 'dusk', music: 5, build: lava, free: true, wx: ['clear', 'cloudy'] },
  { id: 'moon', theme: 'space', music: 3, build: moon, free: true, wx: ['clear'] },
  { id: 'pirate', theme: 'sunset', music: 1, build: pirate, free: true, wx: ['clear', 'clear', 'cloudy'] },
  { id: 'snow', theme: 'winter', music: 3, build: snow, free: true, wx: ['snow'] },
  { id: 'clock', theme: 'dusk', music: 2, build: clock, free: true, wx: ['clear', 'clear', 'cloudy'] }
];
export const MENU_LEVEL = { id: 'menu', theme: 'morning', music: 0, build: menuIsland };

/* ---------------- menu ---------------- */
function menuIsland(B) {
  B.killY = -25;
  B.island(0, 0, 0, 16, 14, { h: 1.6 });
  B.checkpoint(0, 0, 0, 0, { w: 10, d: 8, hidden: true });
  B.tree(-5.5, 0, -4, 1.2); B.tree(5.8, 0, -3.5, 1); B.tree(-6, 0, 3.5, 0.9, 'pine'); B.tree(6.3, 0, 4.2, 1.1, 'pine');
  B.house(-2.5, 0, -4.6, 3.4, 2.8, 2.4, 0.15); B.bush(2.5, 0, -5.4, 1.2); B.bush(-6.5, 0, 0.5);
  B.crate(3, 0, 1.5, 1); B.crate(3.2, 1, 1.4, 0.7); B.ball(-2.5, 0, 2.5, 0.45, { color: '#4f9dff', stripe: true });
  B.lamp(4.5, 0, -2); B.balloon(-4.5, 0, 5, '#ff6b6b'); B.balloon(-3.8, 0, 5.6, '#ffd04d');
  B.decoIsland(-22, 4, 18, 9, 8); B.decoIsland(24, -3, 22, 11, 9); B.decoIsland(10, 8, 40, 8, 8); B.decoIsland(-14, -8, 38, 12, 10);
  B.scenery(0, 10, 55, 18);
}

/* ---------------- 1. Meadow (tutorial) ---------------- */
function meadow(B) {
  B.killY = -25;
  // start island
  B.island(0, 0, 0, 14, 14, { h: 1.6 });
  B.checkpoint(0, 0, 0, 0, { w: 12, d: 12, yaw: 0, hidden: true });
  B.sign(-3.4, 0, 4.6, PI + 0.25, 'sMove');
  B.tree(-5.4, 0, -5.2, 1.2); B.tree(5.6, 0, -1.4, 1.0); B.tree(-5.8, 0, 3.6, 0.9, 'pine'); B.bush(5.6, 0, 3.2, 1.1); B.bush(4.6, 0, -5.6, 0.9);
  B.house(-4.9, 0, -4.3, 3.0, 2.8, 2.3, PI / 2 + 0.45); B.lamp(1.2, 0, 5.6);
  B.ball(3.2, 0, 2.2, 0.45, { color: '#4f9dff', stripe: true });
  // narrow walkway
  B.island(0, 0, 11, 3.2, 8, { h: 0.8, depth: 3, flowers: 0 });
  // island 1 with jump sign
  B.island(0, 0, 20, 10, 10, { h: 1.2 });
  B.sign(3.0, 0, 23.0, PI - 0.3, 'sJump');
  B.tree(-3.8, 0, 17.5, 0.9); B.bush(3.6, 0, 16.8);
  // gap 2.6 m
  B.island(0, 0, 32.5, 10, 9.8, { h: 1.4 });
  B.checkpoint(0, 0, 31, 1, { w: 10, d: 7, flag: [-4.2, 28.6] });
  B.crate(-2.4, 0, 33, 1); B.crate(2.4, 0, 31.5, 1);
  B.sign(3.6, 0, 29.2, PI - 0.35, 'sGrab');
  // raised island (1.9 m wall) - crate step or climb
  B.island(0, 1.9, 41.4, 10, 8, { h: 3.6 });
  B.sign(-3.2, 1.9, 43.6, PI + 0.3, 'sClimb');
  B.bush(3.8, 1.9, 39.2, 0.9);
  // climb wall 2.6 m
  B.island(0, 4.5, 51.4, 12, 12, { h: 3.2 });
  B.checkpoint(0, 4.5, 49.0, 2, { w: 12, d: 6, flag: [5.2, 46.2] });
  B.button(-3.4, 4.5, 52.4, 'g1');
  B.crate(3.4, 4.5, 50.8, 1);
  B.sign(-4.6, 4.5, 48.2, PI + 0.4, 'sButton');
  // gate wall
  B.block(-3.7, 6.3, 56.8, 5.0, 3.6, 0.9, { mat: 'stone' });
  B.block(3.7, 6.3, 56.8, 5.0, 3.6, 0.9, { mat: 'stone' });
  B.block(0, 8.35, 56.8, 12.4, 0.5, 1.1, { mat: 'stone' });
  B.gate(0, 4.5, 56.8, 2.4, 3.6, 0.35, { sig: 'g1', style: 'bars', move: [0, -3.75, 0], speed: 2.4 });
  B.lamp(-1.6, 4.5, 55.6, 2.2); B.lamp(1.6, 4.5, 55.6, 2.2);
  // bridge
  B.island(0, 4.5, 61, 3.0, 6.4, { h: 0.8, depth: 3, flowers: 0 });
  // lever + drawbridge
  B.island(0, 4.5, 68, 12, 8, { h: 1.6 });
  B.checkpoint(0, 4.5, 67, 3, { w: 12, d: 6, flag: [-5.2, 64.6] });
  B.lever(3.2, 4.5, 68.6, 0, 'br1');
  B.sign(-3.4, 4.5, 66.4, PI + 0.3, 'sLever');
  B.drawbridge(0, 4.5, 72, 7.6, 3, 0, 'br1');
  // goal
  B.island(0, 4.5, 84.5, 12, 11, { h: 1.6 });
  B.exit(0, 4.5, 86.5);
  B.balloon(-3, 4.5, 84, '#ff6b6b'); B.balloon(3.2, 4.5, 83.5, '#ffd04d'); B.balloon(-3.6, 4.5, 88.5, '#4f9dff'); B.balloon(3.6, 4.5, 89, '#a67cff');
  B.tree(-5, 4.5, 89, 1.1); B.tree(5, 4.5, 80.5, 0.9, 'pine'); B.seesaw(-3.8, 5.0, 81.5, 3.6, 1.0, true, { limit: 0.25 });
  // scenery
  B.scenery(0, 45, 60, 26, -4);
  B.decoIsland(-18, 2, 20, 8, 7); B.decoIsland(19, -2, 38, 10, 8); B.decoIsland(-20, 6, 62, 9, 9); B.decoIsland(17, 9, 78, 7, 7);
  landmark(B, 'windmill', 34, 20, 250, 2);
}

/* ---------------- 2. Windmill Hill ---------------- */
function windmill(B) {
  B.killY = -25;
  B.island(0, 0, 0, 14, 14, { h: 1.6 });
  B.checkpoint(0, 0, 0, 0, { w: 12, d: 12, hidden: true });
  B.house(-4.6, 0, -3.8, 3.4, 3, 2.6, 0.25); B.tree(5.5, 0, -4.5, 1.1); B.tree(-6, 0, 3.4, 0.9, 'pine');
  B.fence(-6.8, -6.5, -6.8, 6.5, 0); B.fence(6.8, -6.5, 6.8, 6.5, 0);
  // plank to carry across a 3.8 m gap
  B.plank(3.0, 0, 2.6, 5.2, { yaw: 0.2 });
  B.sign(-2.6, 0, 5.4, PI + 0.3, 'sPlank');
  B.crate(-4.4, 0, 1.4, 1);
  // gap 7..10.8, windmill island z 10.8..26
  B.island(0, 0, 18.4, 13, 15.2, { h: 1.6 });
  B.checkpoint(0, 0, 14.5, 1, { w: 12, d: 6, flag: [5.2, 12] });
  B.sign(4.4, 0, 17.2, PI - 0.3, 'sWindmill');
  // windmill: hub (0, 8.6, 24.3); sails sweep the plane z = 24.5..24.8
  B.block(0, 4.3, 25.9, 2.8, 8.6, 2.0, { mat: 'stone' });
  B.add(windmillCap(B), 0, 8.6, 25.9);
  B.spinner(0, 8.6, 24.3, { axis: [0, 0, 1], arms: 4, len: 6.8, w: 1.1, th: 0.3, speed: 0.42 });
  B.tree(5, 0, 20.5, 1); B.bush(-5.3, 0, 13.5, 1.2);
  // balcony in front of the sails: let go above it (x -19.5..-3.5, z 19.55..24.25, top 10)
  B.island(-11.5, 10, 21.9, 16, 4.7, { h: 1.0, depth: 3.5 });
  for (const x of [-4.2, -10, -16]) B.block(x, 5, 20.2, 0.35, 10, 0.35, { mat: 'darkwood' });
  B.checkpoint(-11.5, 10, 21.9, 2, { w: 15, d: 4, flag: [-18.8, 20.2] });
  B.sign(-6.4, 10, 20.0, PI, 'sPulley');
  B.crate(-16.2, 10, 21.0, 1); B.crate(-13.2, 10, 22.6, 1); B.crate(-9.6, 10, 21.1, 1);
  // pulley: A (green) rises when B (orange) is heavier
  B.pulley([-17.5, 10, 26.0], [-13.5, 10, 26.0], 3, 6, { ratio: 4 });
  // upper cliff z 27.6..37.6
  B.island(-15, 16, 32.6, 10, 10, { h: 6.5, depth: 7 });
  B.mover(-10.0, 10, 26.0, 2.5, 0.3, 2.5, { path: [[0, 0, 0], [0, 6, 0]], speed: 1.6, wait: 2, sig: 'lift', latch: true, mat: 'yellow' });
  B.button(-11.8, 16, 29.6, 'lift', { color: '#ffb347' });
  B.sign(-18.2, 16, 29.4, PI + 0.3, 'sHelp');
  B.checkpoint(-15, 16, 33, 3, { w: 9, d: 7, flag: [-19.2, 36.4] });
  // swinging logs bridge z 37.7..52.9
  B.island(-15, 16, 45.3, 2.8, 15.2, { h: 0.8, depth: 3, flowers: 0 });
  B.block(-15, 22.0, 45.3, 0.4, 0.4, 15.4, { mat: 'darkwood' });
  for (const zz of [38.1, 52.5]) for (const s of [-1, 1]) B.block(-15 + s * 1.7, 19.0, zz, 0.35, 6.0, 0.35, { mat: 'darkwood' });
  B.pendulum(-15, 21.8, 41.3, { len: 4.9, amp: 0.95, period: 2.8, phase: 0, yaw: PI / 2, r: 0.5, logLen: 2.0 });
  B.pendulum(-15, 21.8, 45.3, { len: 4.9, amp: 0.95, period: 2.8, phase: 2.1, yaw: PI / 2, r: 0.5, logLen: 2.0 });
  B.pendulum(-15, 21.8, 49.3, { len: 4.9, amp: 0.95, period: 2.8, phase: 4.2, yaw: PI / 2, r: 0.5, logLen: 2.0 });
  // goal z 53.3..63.3
  B.island(-15, 16, 58.3, 12, 10, { h: 1.6 });
  B.exit(-15, 16, 59.8);
  B.balloon(-18.5, 16, 56.4, '#ff6b6b'); B.balloon(-11, 16, 56.8, '#ffd04d'); B.tree(-19.5, 16, 61.8, 1); B.tree(-10, 16, 62, 0.9, 'pine');
  B.scenery(-6, 32, 62, 26, 0);
  B.decoIsland(16, -2, 10, 10, 9); B.decoIsland(14, 6, 40, 9, 8); B.decoIsland(-32, 12, 48, 10, 9);
  landmark(B, 'castle', -30, 26, 250, 2); landmark(B, 'meadow', 20, -6, -170, 2);
}
function windmillCap(B) {
  const g = new THREE.Group();
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.4, 4), B.M.get('roof')); roof.rotation.y = PI / 4; roof.position.y = 1.2; g.add(roof);
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 2.6), B.M.get('darkwood')); g.add(top);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/* ---------------- 3. Sky Castle ---------------- */
function castle(B) {
  B.killY = -25;
  B.island(0, 0, 0, 14, 12, { h: 1.6 });     // z -6..6
  B.checkpoint(0, 0, -1, 0, { w: 12, d: 9, hidden: true });
  B.capstan(4.2, 0, 1.6, 'cap', { turns: 1.25 });
  B.sign(-3.4, 0, 2.6, PI + 0.3, 'sCapstan');
  B.tree(-5.4, 0, -4.4, 1); B.tree(5.6, 0, -4.2, 0.9, 'pine'); B.bush(-5.6, 0, 1.6);
  B.island(0, 0, 9, 4, 6, { h: 0.8, depth: 3, flowers: 0 });   // bridge z 6..12
  // courtyard island z 12..47
  B.island(0, 0, 29.5, 24, 35, { h: 2.0, depth: 10, topMat: 'grass', flowers: 0.4 });
  // front wall with portcullis
  B.block(-7.5, 2.5, 12.6, 11, 5, 1.2, { mat: 'stone' });
  B.block(7.5, 2.5, 12.6, 11, 5, 1.2, { mat: 'stone' });
  B.block(0, 4.75, 12.6, 4.2, 0.5, 1.2, { mat: 'stone' });
  B.gate(0, 0, 12.6, 4, 4.5, 0.3, { sig: 'cap', value: true, style: 'bars', move: [0, 4.6, 0], speed: 3, nograb: true });
  for (const s of [-1, 1]) { B.cyl(s * 12.2, 3.6, 12.6, 1.7, 7.2, { mat: 'stone' }); B.add(coneRoof(B, 2.1, 2.6), s * 12.2, 7.2, 12.6); }
  B.checkpoint(0, 0, 16, 1, { w: 10, d: 5, flag: [-4.8, 14.2] });
  // two buttons open the keep door
  B.button(-7.5, 0, 22, 'b1'); B.button(7.5, 0, 22, 'b2');
  B.barrel(-3, 0, 19); B.barrel(3.4, 0, 18.6); B.barrel(0.4, 0, 25.5, { lying: true });
  B.crate(-9.5, 0, 27.5, 1); B.crate(9.6, 0, 27.0, 1);
  B.sign(0, 0, 17.6, PI, 'sTwo');
  // keep wall
  B.block(-7, 3, 32.6, 10, 6, 1.2, { mat: 'stone' });
  B.block(7, 3, 32.6, 10, 6, 1.2, { mat: 'stone' });
  B.block(0, 5.25, 32.6, 4.2, 1.5, 1.2, { mat: 'stone' });
  B.gate(0, 0, 32.6, 4, 4.5, 0.4, { sig: ['b1', 'b2'], move: [0, 4.7, 0], speed: 2.2, mat: 'wood', nograb: true });
  for (const s of [-1, 1]) B.block(s * 11.4, 2.5, 22.4, 1.2, 5, 19.2, { mat: 'stone' });
  for (const x of [-10.5, -7.5, -4.5, 4.5, 7.5, 10.5]) B.block(x, 6.4, 32.6, 1.2, 0.8, 1.2, { mat: 'stone' });
  // inner keep + catapult
  B.checkpoint(0, 0, 36, 2, { w: 10, d: 5, flag: [5.2, 34.4] });
  for (const s of [-1, 1]) B.block(s * 11.4, 1.0, 40, 1.2, 2, 14, { mat: 'stone' });
  B.block(-6.5, 0.6, 46.6, 9.6, 1.2, 0.8, { mat: 'stone' }); B.block(6.5, 0.6, 46.6, 9.6, 1.2, 0.8, { mat: 'stone' }); B.block(0, 0.3, 46.6, 3.4, 0.6, 0.8, { mat: 'stone' });
  B.catapult(0, 0, 42.4, 0, 'fire', { target: [0, 3.9, 62.5], time: 1.5, delay: 2.4 });
  B.button(3.4, 0, 37.6, 'fire', { color: '#ffb347' });
  B.sign(-4.4, 0, 37.4, PI + 0.3, 'sCatapult');
  B.lamp(-8, 0, 38); B.lamp(8, 0, 44);
  // tower island
  B.island(0, 3, 65, 16, 16, { h: 2.4, depth: 9 });    // z 57..73
  B.checkpoint(0, 3, 61.5, 3, { w: 12, d: 7, flag: [-6.8, 58.2] });
  for (const [x, z] of [[-1.6, 61.4], [1.4, 62.6], [0, 63.4]]) B.add(hayPile(B), x, 3, z);
  // ascending platforms around central tower (top y = 14)
  B.cyl(0, 8.5, 67.5, 2.6, 11, { mat: 'stone', seg: 28 });
  B.add(crenels(B, 2.6), 0, 14, 67.5);
  B.block(4.6, 3.65, 64.2, 2.6, 1.3, 2.6, { mat: 'stone' });                 // top 4.3
  B.block(5.4, 4.95, 67.4, 2.6, 1.3, 2.6, { mat: 'stone' });                 // top 5.6 (steps up)
  B.block(5.4, 5.6, 70.6, 2.6, 2.6, 2.6, { mat: 'stone' });                  // top 6.9
  B.mover(3.4, 6.9, 73.2, 2.4, 0.3, 2.4, { path: [[0, 0, 0], [-6.8, 0, 0]], speed: 1.4, wait: 1.4, mat: 'yellow' });
  B.block(-5.4, 5.6, 70.6, 2.6, 2.6, 2.6, { mat: 'stone' });                 // top 6.9
  B.block(-5.6, 7.55, 67.2, 2.6, 1.3, 2.6, { mat: 'stone' });               // top 8.2
  B.block(-5.0, 8.3, 63.6, 2.8, 0.6, 2.8, { mat: 'stone' });                // top 8.6
  B.block(-4.0, 9.4, 60.4, 3.0, 2.8, 2.6, { mat: 'stone' });                // top 10.8 (climb 2.2)
  B.mover(-0.7, 10.8, 62.0, 2.2, 0.3, 2.2, { path: [[0, 0, 0], [0, 3.3, 0]], speed: 1.2, wait: 1.6, mat: 'yellow' });
  B.sign(6.4, 3, 61.2, PI - 0.5, 'sTower');
  B.exit(0, 14, 67.5, { yaw: PI });
  B.add(flagPole(B), 1.8, 14, 69.2);
  B.scenery(0, 36, 64, 26, -2);
  B.decoIsland(-22, 4, 4, 9, 8); B.decoIsland(24, -4, 30, 10, 10); B.decoIsland(-24, 10, 60, 9, 8); B.decoIsland(20, 12, 72, 8, 8);
  landmark(B, 'storm', 20, 24, 270, 2); landmark(B, 'windmill', -26, 0, -160, 2);
}
function coneRoof(B, r, h) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 16), B.M.get('roof')); m.position.y = h / 2; m.castShadow = true; return m; }
function crenels(B, r) { const g = new THREE.Group(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.4), B.M.get('stone')); m.position.set(Math.cos(a) * (r - 0.2), 0.3, Math.sin(a) * (r - 0.2)); m.rotation.y = -a; m.castShadow = true; g.add(m); } return g; }
function hayPile(B) { const m = new THREE.Mesh(new THREE.SphereGeometry(1.5, 18, 10, 0, PI * 2, 0, PI / 2), B.M.get('hay')); m.scale.set(1, 0.55, 1); m.castShadow = true; m.receiveShadow = true; return m; }
function flagPole(B) {
  const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 4, 8), B.M.get('white')); pole.position.y = 2; g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1, 10, 1), new THREE.MeshStandardMaterial({ color: '#ff6b57', side: THREE.DoubleSide })); flag.position.set(0.82, 3.4, 0); g.add(flag);
  const pos = flag.geometry.attributes.position, base = pos.array.slice(); let t = 0;
  flag.onBeforeRender = () => { const nt = performance.now() / 1000; if (nt === t) return; t = nt; for (let i = 0; i < pos.count; i++) { const px = base[i * 3]; pos.array[i * 3 + 2] = Math.sin(t * 6 + px * 4) * 0.12 * (px + 0.8); } pos.needsUpdate = true; };
  g.userData.noBatch = true; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}

/* ---------------- 4. Cloud Lighthouse ---------------- */
function lighthouse(B) {
  B.liveDecos = true;   // the finale pulls the islands home
  B.killY = -25;
  B.island(0, 0, 0, 14, 12, { h: 1.6 });     // z -6..6
  B.checkpoint(0, 0, -2, 0, { w: 12, d: 7, hidden: true, spark: [0, 0.9, 2.6] });
  B.add(pedestal(B), 0, 0, 2.6); B.block(0, 0.4, 2.6, 0.9, 0.8, 0.9, { mat: 'stoneplain' });
  B.spark(0, 0.85, 2.6);
  B.sign(-3.6, 0, 3.6, PI + 0.3, 'sSpark');
  B.tree(-5.4, 0, -4, 1, 'pine'); B.tree(5.5, 0, -4.4, 1.1); B.lamp(-2, 0, 5.4); B.lamp(2, 0, 5.4);
  // rope bridge z 6..22
  B.ropeBridge([0, -0.05, 6.2], [0, -0.05, 21.8], 2.2, 14, { slack: 1.03 });
  // island 1 with fan
  B.island(0, 0, 29, 12, 14, { h: 1.6 });    // z 22..36
  B.checkpoint(0, 0, 26, 1, { w: 10, d: 6, flag: [-5, 23], spark: [3.6, 0.9, 25.5] });
  B.add(pedestal(B), 3.6, 0, 25.5); B.block(3.6, 0.4, 25.5, 0.9, 0.8, 0.9, { mat: 'stoneplain' });
  B.fan(0, 0, 34.4, 1.4, 10, { power: 31 });
  B.sign(-3.8, 0, 30.6, PI + 0.3, 'sFan');
  B.lamp(-4.8, 0, 34); B.lamp(4.8, 0, 34);
  // high island
  B.island(0, 5, 42.2, 12, 12, { h: 3.0, depth: 8 });   // z 36.2..48.2
  B.checkpoint(0, 5, 40, 2, { w: 10, d: 6, flag: [5, 37.2], spark: [-3.8, 5.9, 40] });
  B.add(pedestal(B), -3.8, 5, 40); B.block(-3.8, 5.4, 40, 0.9, 0.8, 0.9, { mat: 'stoneplain' });
  // conveyor gauntlet toward -Z with rolling barrels
  B.conveyor(0, 5, 55.2, 3.2, 14, PI, 2.4);   // z 48.2..62.2
  for (const s of [-1, 1]) B.block(s * 1.85, 5.35, 55.2, 0.4, 0.7, 14, { mat: 'metal' });
  barrelDrop(B, [0, 5.3, 61.2], 3, 3.0);
  B.sign(3.6, 5, 46.4, PI - 0.3, 'sBelt');
  // island 3
  B.island(0, 5, 68.2, 12, 12, { h: 1.6 });   // z 62.2..74.2
  B.checkpoint(0, 5, 66, 3, { w: 10, d: 6, flag: [-5, 63.2], spark: [3.8, 5.9, 66.5] });
  B.add(pedestal(B), 3.8, 5, 66.5); B.block(3.8, 5.4, 66.5, 0.9, 0.8, 0.9, { mat: 'stoneplain' });
  B.lamp(-4.6, 5, 72); B.lamp(4.6, 5, 72);
  // moving platform across the void
  B.mover(0, 5, 75.6, 3.4, 0.35, 3.4, { path: [[0, 0, 0], [0, 0, 8.8]], speed: 1.5, wait: 1.6, mat: 'wood' });
  // lighthouse island
  B.island(0, 5, 92, 14, 12, { h: 2.4, depth: 10 });   // z 86..98
  B.checkpoint(0, 5, 88.5, 4, { w: 12, d: 5, flag: [5.6, 86.8], spark: [-4.6, 5.9, 88.4] });
  B.add(pedestal(B), -4.6, 5, 88.4); B.block(-4.6, 5.4, 88.4, 0.9, 0.8, 0.9, { mat: 'stoneplain' });
  lighthouseTower(B, 0, 5, 93);
  B.sign(5.2, 5, 88.8, PI - 0.4, 'sLight');
  B.scenery(0, 50, 70, 30, -2);
  B.decoIsland(-22, 3, 14, 9, 8); B.decoIsland(22, 6, 30, 9, 9); B.decoIsland(-24, 9, 66, 10, 8); B.decoIsland(22, -2, 82, 10, 10);
  landmark(B, 'storm', -24, -2, -150, 2); landmark(B, 'castle', 40, 4, -110, 1.6);
}
function pedestal(B) { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 28), B.M.get('glow')); ring.rotation.x = PI / 2; ring.position.y = 0.05; g.add(ring); return g; }
function barrelDrop(B, at, n, every) {
  const pool = []; for (let i = 0; i < n; i++) pool.push(B.barrel(at[0], at[1] + i * 1.2, at[2] + 30 + i * 3, { lying: true, density: 30 }));
  let t = 1.0, k = 0;
  const park = (o, i) => { for (const p of B.players) p.dropBody(o.body.handle); o.body.setTranslation({ x: 60 + i * 3, y: -80, z: 0 }, true); o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true); o.body.setGravityScale(0, true); o.parked = true; };
  B.devices.push({ kind: 'drop', step: (dt) => {
    t -= dt;
    if (t <= 0) { t = every; const o = pool[k++ % n]; for (const p of B.players) p.dropBody(o.body.handle); o.parked = false; o.body.setGravityScale(1, true); o.body.setTranslation({ x: at[0] + (Math.random() - 0.5) * 1.0, y: at[1] + 0.6, z: at[2] }, true); o.body.setRotation({ x: 0, y: 0, z: Math.sin(Math.PI / 4), w: Math.cos(Math.PI / 4) }, true); o.body.setLinvel({ x: 0, y: 0, z: -1.5 }, true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true); }
    pool.forEach((o, i) => { if (o.parked) return; const p = o.body.translation(); if (p.z < at[2] - 12.6 || p.y < at[1] - 4) { B.ev('poof', p); park(o, i); } });
  } });
  pool.forEach((o, i) => { o.respawn = false; park(o, i); });
}
export function lighthouseTower(B, x, y, z) {
  // tower body: alternating stripes
  const h = 12, r = 2.4, seg = 6;
  for (let i = 0; i < seg; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r - i * 0.06 - 0.06, r - i * 0.06, h / seg, 32), B.M.get(i % 2 ? 'red' : 'white')); m.position.set(x, y + h / seg * (i + 0.5), z); m.castShadow = true; m.receiveShadow = true; B.root.add(m); }
  B.staticCol(colCyl(B, h / 2, r), x, y + h / 2, z);
  // balcony
  B.cyl(x, y + h + 0.15, z, 3.2, 0.3, { mat: 'stoneplain', seg: 32 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), B.M.get('rubber')); p.position.set(x + Math.cos(a) * 3.05, y + h + 0.75, z + Math.sin(a) * 3.05); B.root.add(p); }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.05, 6, 48), B.M.get('rubber')); rail.rotation.x = PI / 2; rail.position.set(x, y + h + 1.2, z); B.root.add(rail);
  // lantern room
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.0, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: '#d9f1ff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.set(x, y + h + 1.3, z); B.root.add(glass);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.4, 24), B.M.get('red')); roof.position.set(x, y + h + 3.0, z); roof.castShadow = true; B.root.add(roof);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), B.M.get('rubber')); ball.position.set(x, y + h + 3.8, z); B.root.add(ball);
  // socket where the spark goes
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.6, 20), B.M.get('metal')); socket.position.set(x, y + h + 0.6, z); socket.castShadow = true; B.root.add(socket);
  B.staticCol(colCyl(B, 0.3, 0.6), x, y + h + 0.6, z);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshStandardMaterial({ color: '#fff4d0', emissive: '#ffcf66', emissiveIntensity: 0.1, roughness: 0.2 })); lamp.position.set(x, y + h + 1.45, z); lamp.userData.noBatch = true; B.root.add(lamp);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.2, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.geometry.translate(0, -20, 0); beam.rotation.z = PI / 2; const beamPiv = new THREE.Group(); beamPiv.userData.noBatch = true; beamPiv.position.set(x, y + h + 1.45, z); beamPiv.add(beam); B.root.add(beamPiv);
  const light = new THREE.PointLight('#ffcf66', 0, 30, 1.5); light.position.set(x, y + h + 1.45, z); B.root.add(light);
  B.lantern(x, y + h + 1.35, z);
  B.anim.push((t, dt) => { const lit = B.lampOn ?? (B.finished || !!(B.road && B.road.open)); lamp.material.emissiveIntensity += ((lit ? 5 : 0.15) - lamp.material.emissiveIntensity) * Math.min(1, dt * 2); beam.material.opacity += ((lit ? 0.22 : 0) - beam.material.opacity) * Math.min(1, dt * 2); light.intensity = lamp.material.emissiveIntensity * 6; beamPiv.rotation.y = t * 0.8; });
  // stepping stones spiralling around the tower (outside the balcony)
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = PI * 1.5 - i * 0.56, rr = 4.3, top = y + 0.85 + i * 0.86;
    const bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr;
    B.block(bx, top - 0.25, bz, 2.0, 0.5, 2.0, { mat: 'stoneplain', rot: -a });
    if (i % 3 === 1) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, top - y - 0.4, 6), B.M.get('rubber')); st.position.set(bx + Math.cos(a) * 0.7, (top - 0.4 + y) / 2, bz + Math.sin(a) * 0.7); B.root.add(st); }
  }
  // fireworks after lighting
  let fw = 0; B.anim.push((t, dt) => { if (!B.finished) return; fw -= dt; if (fw <= 0) { fw = 0.5 + Math.random() * 0.5; B.gfx.fx.confetti({ x: x + (Math.random() - 0.5) * 30, y: y + 18 + Math.random() * 10, z: z + (Math.random() - 0.5) * 30 }, 40); } });
}
function colCyl(B, hh, r) { return B.cylDesc(hh, r); }

/* ---------------- 4. Storm Pass: lightning, a crumbling bridge, a co-op lift, a zipline and a boulder chase ---------------- */
function storm(B) {
  B.killY = -25;
  // A: start
  B.island(0, 0, 0, 16, 14, { h: 2.2 });
  B.checkpoint(0, 0, -1, 0, { w: 12, d: 8, hidden: true });
  B.sign(-4.6, 0, 3.6, PI + 0.3, 'sStorm');
  B.tree(-6.2, 0, -4.6, 1.1, 'pine'); B.tree(6.0, 0, -5.2, 0.9, 'pine'); B.rock(5.8, 0, 3.8, 1.3); B.rock(-6.4, 0, 0.6, 0.9); B.lamp(-2.2, 0, 6); B.lamp(2.2, 0, 6);
  // B: lightning field (gap 7..9)
  B.island(0, 0, 25, 14, 32, { h: 2.0 });
  B.sign(4.2, 0, 11.2, PI - 0.3, 'sLightning');
  B.rock(-4.5, 0, 17, 1.4); B.rock(4.8, 0, 27, 1.1); B.rock(-3.2, 0, 34.5, 1.0); B.tree(5.6, 0, 20.5, 0.9, 'pine'); B.tree(-5.8, 0, 29, 1.0, 'pine');
  B.crate(2.2, 0, 15, 1); B.crate(-2.0, 0, 24, 1); B.crate(3.0, 0, 31.5, 0.8); B.barrel(-4.6, 0, 22);
  B.checkpoint(0, 0, 38, 1, { w: 12, d: 5, flag: [-5.6, 39.2] });
  // C: crumbling bridge
  B.sign(4.6, 0, 39.4, PI - 0.4, 'sCrumble');
  for (const [x, z, y] of [[0, 43.0, 0], [1.3, 45.6, 0], [-0.6, 48.2, 0], [0.9, 50.8, 0]]) B.crumble(x, y, z, 2.2, 2.2, { delay: 0.85 });
  B.block(0, -0.25, 53.9, 3, 0.5, 3, { mat: 'stone' });
  for (const [x, z, y] of [[-0.5, 56.8, 0.45], [0.4, 59.4, 0.9], [-0.3, 62.0, 1.35]]) B.crumble(x, y, z, 2.4, 2.4, { delay: 1.0 });
  // D: lift canyon (top 2) under a 7 m cliff
  B.island(0, 2, 70, 14, 12, { h: 4 });
  B.checkpoint(0, 2, 67, 2, { w: 12, d: 5, flag: [5.6, 64.8] });
  B.button(-3.2, 2, 71.2, 'plate', { r: 1.25, need: 95, color: '#ffb347' });
  B.crate(-5.2, 2, 66.6, 1, { density: 64 }); B.crate(-1.2, 2, 66.2, 1, { density: 64 });
  B.sign(-5.6, 2, 69.2, PI + 0.45, 'sLift');
  B.mover(4.4, 2, 74.55, 2.8, 0.3, 2.8, { path: [[0, 0, 0], [0, 7, 0]], speed: 1.5, wait: 1.4, sig: ['plate', 'liftUp'] });
  B.lamp(-6, 2, 74.5, 2.4); B.rock(6.2, 2, 66, 1);
  // E: cliff top with a sweeper, then the zipline
  B.island(0, 9, 84, 14, 16, { h: 11, depth: 12 });
  B.checkpoint(0, 9, 79, 3, { w: 12, d: 5, flag: [-5.6, 77] });
  B.lever(2.2, 9, 77.4, PI / 2, 'liftUp', { color: '#ffb347' });
  B.sign(-2.0, 9, 77.0, PI, 'sHelpUp');
  B.sweeper(0, 9, 86, 4.6, 1.2, { arms: 2, h: 0.5 });
  B.sign(4.4, 9, 90.6, PI - 0.5, 'sZip');
  B.zipline([0, 10.55, 91.0], [0, 8.3, 119.0], { baseA: 9, baseC: 5.5, speed: 7 });
  // F: landing + boulder chase down a long ramp
  B.island(0, 5.5, 124, 14, 14, { h: 3 });
  B.checkpoint(0, 5.5, 122, 4, { w: 12, d: 7, flag: [5.6, 118.6] });
  B.sign(-4.4, 5.5, 128.4, PI + 0.3, 'sRun');
  B.ramp(0, 0, 151, 5, 40, 5.5, PI, { mat: 'stone' });
  for (const s of [-1, 1]) B.ramp(s * 2.75, 0.9, 151, 0.5, 40, 5.5, PI, { mat: 'darkwood' });
  B.island(-7.5, 8.5, 133.5, 5, 5, { h: 2.4, flowers: 0 });
  B.ramp(-3.9, 5.05, 133.5, 3, 2.6, 3.4, -PI / 2, { mat: 'stone' });
  B.boulder(-7.6, 8.5, 133.5, { r: 1.5, trigger: [-3, 139, 3, 150, 1], push: [4.5, 0, 0.6], max: 5.6, density: 30 });
  // G: bottom island, step aside!
  B.island(0, 0, 179, 16, 16, { h: 2.4 });
  B.checkpoint(-4.5, 0, 176, 5, { w: 16, d: 8, flag: [-7.4, 172] });
  B.rock(-6, 0, 183, 1.2); B.tree(-6.4, 0, 177.5, 0.9, 'pine');
  // H: the wind cannon. Pull both levers to blow the storm cloud away
  B.island(17, 0, 179, 12, 16, { h: 2.4 });
  B.sign(11.8, 0, 173.2, -PI / 2 - 0.3, 'sLevers');
  B.lever(12.2, 0, 184.6, 0, 'L1', { color: '#6fd0ff' }); B.lever(21.8, 0, 173.6, 0, 'L2', { color: '#6fd0ff' });
  windCannon(B, 17, 0, 178);
  B.block(13.2, 1.6, 186.6, 0.6, 3.2, 3.6, { mat: 'stone' }); B.block(20.8, 1.6, 186.6, 0.6, 3.2, 3.6, { mat: 'stone' }); B.block(17, 1.6, 188.2, 8.2, 3.2, 0.6, { mat: 'stone' }); B.block(17, 3.35, 186.6, 8.2, 0.3, 3.8, { mat: 'stone' });
  B.gate(17, 0, 184.9, 7.0, 3.2, 0.3, { sig: ['L1', 'L2'], style: 'bars', move: [0, 3.3, 0], speed: 2.2, nograb: true });
  B.exit(17, 0, 186.6);
  B.storm({ zones: [[-7, 9, 7, 41], [-7, 81, 7, 88.5, 8, 14], [-8, 171, 23, 187, -1, 4]], off: 'blast', every: 2.0 });
  // the villain + scenery
  const cloud = stormCloudMesh(1.6); cloud.userData.noBatch = true; B.root.add(cloud); B.villain = cloud; cloud.position.set(0, 22, 40);
  let gone = 0;
  B.anim.push((t, dt) => {
    cloud.userData.tick(t);
    const blast = B.blasted || B.finished; let sz = 0, n = 0; for (const v of B.views.values()) { sz += v.root.position.z; n++; }
    if (!blast) { const want = Math.min(200, Math.max(30, (n ? sz / n : 18) + 22)); cloud.position.z += (want - cloud.position.z) * Math.min(1, dt * 0.35); cloud.position.x += ((want > 168 ? 17 : 0) - cloud.position.x) * Math.min(1, dt * 0.3); cloud.position.y = 20 + (want > 168 ? -2 : 0) + Math.sin(t * 0.5) * 0.8; cloud.rotation.y = Math.sin(t * 0.3) * 0.15 + Math.PI; }
    else { gone = Math.min(1, gone + dt * 0.25); cloud.position.y += dt * (4 + gone * 18); cloud.position.z += dt * 10; cloud.scale.setScalar(1.6 * (1 - gone * 0.85)); cloud.rotation.z += dt * 2 * gone; cloud.visible = gone < 1; }
  });
  B.decoIsland(-22, 2, 20, 9, 8); B.decoIsland(20, 6, 50, 10, 9); B.decoIsland(-24, 12, 92, 9, 8); B.decoIsland(24, 4, 130, 10, 10); B.decoIsland(-20, -4, 165, 9, 9);
  B.scenery(0, 90, 120, 34, -4);
  landmark(B, 'lighthouse', 40, 18, 340, 2); landmark(B, 'castle', -34, 10, -150, 1.8);
}
// the wind cannon: when both levers are pulled it charges and blasts the cloud away
function windCannon(B, x, y, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.3, 0.8, 24), B.M.get('stoneplain')); base.position.y = 0.4; g.add(base);
  const piv = new THREE.Group(); piv.position.y = 1.6; piv.rotation.x = -0.75; g.add(piv);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.55, 4.2, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#5a6b85', roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide })); barrel.position.y = 1.6; piv.add(barrel);
  for (const yy of [0.3, 1.6, 2.9]) { const band = new THREE.Mesh(new THREE.TorusGeometry(1.42 - yy * 0.05, 0.09, 8, 28), B.M.get('yellow')); band.rotation.x = Math.PI / 2; band.position.y = yy; piv.add(band); }
  const fan = new THREE.Group(); fan.position.y = 0.4; piv.add(fan);
  for (let i = 0; i < 6; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.35), B.M.get('fan')); bl.position.x = 0.55; bl.rotation.x = 0.5; const p = new THREE.Group(); p.rotation.y = i / 6 * Math.PI * 2; p.add(bl); fan.add(p); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.userData.noBatch = true; B.add(g, x, y, z);
  B.staticCol(B.cylDesc(0.4, 2.2), x, y + 0.4, z);
  B.block(x, y + 1.9, z + 0.4, 2.4, 2.2, 2.0, { mat: 'metal' });
  let st = 0, t0 = 0, spin = 0;
  B.devices.push({ kind: 'windcannon', step: (dt) => {
    const on = B.sig(['L1', 'L2']) >= 0.5;
    if (st === 0 && on) { st = 1; t0 = 0; B.charging = true; B.ev('charge', { x, y: y + 2, z }, -1); }
    if (st === 1) { t0 += dt; if (t0 > 1.6) { st = 2; B.blasted = true; B.ev('wind', { x, y: y + 4, z: z + 3 }, -1); B.ev('blast', { x, y: y + 4, z }, -1); } }
    if (st === 2) B.setSig('blast', 1);
  } });
  B.anim.push((t, dt) => { const on = B.charging || B.blasted; spin += dt * (on ? 30 : 1.5); fan.rotation.y = spin; if (on && Math.random() < 0.7) B.gfx.fx.emit({ p: new THREE.Vector3(x + (Math.random() - 0.5) * 2, y + 3.5, z + 1.5), v: new THREE.Vector3((Math.random() - 0.5) * 2, 14 + Math.random() * 6, 10 + Math.random() * 4), life: 1.2, size: 0.08, col: '#e8f4ff', drag: 0.3 }); });
}
// far-away silhouettes of the other islands, so the world feels connected
function landmark(B, kind, x, y, z, s = 1) {
  if (B.replica) return;
  B.decoIsland(x, y, z, 16 * s, 14 * s, { h: 2 * s });
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.userData.noBatch = true; B.root.add(g);
  const M = n => B.M.get(n);
  if (kind === 'windmill') {
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.9, 7, 14), M('stone')); tw.position.y = 3.5; g.add(tw);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.2, 14), M('roof')); roof.position.y = 8.1; g.add(roof);
    const sails = new THREE.Group(); sails.position.set(0, 7, 1.9); g.add(sails);
    for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.rotation.z = i * PI / 2; const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 0.12), M('white')); b.position.y = 2.8; p.add(b); sails.add(p); }
    B.anim.push(t => { sails.rotation.z = t * 0.5; });
  } else if (kind === 'castle') {
    for (const [tx, tz, th] of [[-3.5, 0, 7], [3.5, 0, 7], [0, -2.5, 10]]) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, th, 14), M('stone')); tw.position.set(tx, th / 2, tz); g.add(tw); const rf = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.2, 14), M('roof')); rf.position.set(tx, th + 1.1, tz); g.add(rf); }
    const wall = new THREE.Mesh(new THREE.BoxGeometry(7, 4, 1), M('stone')); wall.position.set(0, 2, 0.4); g.add(wall);
  } else if (kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5 - i * 0.08 - 0.08, 1.5 - i * 0.08, 2, 16), M(i % 2 ? 'red' : 'white')); m.position.y = 1 + i * 2; g.add(m); }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff4d0', emissive: '#ffcf66', emissiveIntensity: 0.15 })); lamp.position.y = 10.8; g.add(lamp); B.farLamp = lamp;
    const rf = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.2, 14), M('red')); rf.position.y = 12; g.add(rf);
  } else if (kind === 'storm') {
    for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.ConeGeometry(0.8 + i * 0.2, 4 + (i % 3) * 2, 5), M('rock')); r.position.set((i - 2) * 2.4, 2, (i % 2) * 2 - 1); g.add(r); }
    const c = stormCloudMesh(0.9); c.position.y = 12; g.add(c); B.anim.push(t => c.userData.tick(t));
  } else if (kind === 'meadow') {
    const h = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 2.6), M('white')); h.position.set(-2, 1.2, 0); g.add(h); const rf = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.6, 4), M('roof')); rf.position.set(-2, 3.2, 0); rf.rotation.y = PI / 4; g.add(rf);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
}

/* ---------------- 5. Bouncy Park (bonus playground) ---------------- */
function park(B) {
  B.killY = -25;
  // start island: free play
  B.island(0, 0, 0, 16, 14, { h: 1.6 });
  B.checkpoint(0, 0, -2, 0, { w: 12, d: 8, yaw: 0, hidden: true });
  B.sign(-6.4, 0, 1.4, PI / 2 + 0.6, 'sPark');
  B.trampoline(-4.6, 0, -2.6, 1.3, 13, 'pink');
  B.trampoline(5.0, 0, -3.4, 1.1, 12, 'green');
  B.carousel(3.8, 0, 2.2, 2.2, 0.75);
  B.ball(-1.5, 0, -5, 0.8, { color: '#ff6fae', stripe: true, bounce: 0.7, density: 6 });
  B.ball(1.6, 0, -5.4, 0.5, { color: '#4f9dff', stripe: true, bounce: 0.7, density: 8 });
  B.ball(-6.2, 0, 1.5, 0.4, { color: '#ffd04d', bounce: 0.8, density: 8 });
  B.balloon(-7, 0, -6, '#ff6b6b'); B.balloon(-6.4, 0, -6.5, '#ffd04d'); B.balloon(7, 0, 6, '#4f9dff'); B.balloon(6.3, 0, 6.4, '#3fcf86');
  B.tree(-6.6, 0, 5.6, 0.9); B.tree(6.8, 0, -6.2, 1.0, 'pine'); B.bush(-2.4, 0, -6.4, 0.9); B.lamp(-7.2, 0, -1.5);
  // the way on: a trampoline at the front edge launches you up to the fair island
  B.sign(-3.4, 0, 5.0, PI + 0.3, 'sBounce');
  B.trampoline(0, 0, 5.3, 1.3, 14.5, 'blue');
  // fair island (4 m up): bowling + cannon
  B.island(0, 4, 14, 12, 9, { h: 3 });
  B.checkpoint(0, 4, 13.4, 1, { w: 11, d: 7, flag: [5.2, 10.4] });
  B.ball(-3.6, 4, 10.6, 0.62, { color: '#2b3140', density: 30, bounce: 0.1 });
  B.pins(-3.6, 4, 14.6, 0);
  B.sign(5.0, 4, 13.2, -PI / 2, 'sCannon');
  B.cannon(2.4, 4, 15.4, [0, 9.8, 44], { time: 1.9 });
  B.balloon(-5.2, 4, 17.6, '#a67cff'); B.balloon(5.2, 4, 18, '#ff8ac2'); B.bush(-5.4, 4, 10.4, 0.8);
  // finale island: spinning ride + one last big bounce up to the exit
  B.island(0, 9, 44, 14, 12, { h: 3 });
  B.checkpoint(0, 9, 42.4, 2, { w: 12, d: 7, flag: [-6, 39.2] });
  B.carousel(-4.2, 9, 46, 2.0, -0.9);
  B.trampoline(2.6, 9, 47.6, 1.3, 14.5, 'orange');
  B.sign(5.6, 9, 45.4, -PI / 2 - 0.4, 'sBounce');
  B.island(2.6, 13.4, 54.6, 8, 6, { h: 2.2 });
  B.exit(2.6, 13.4, 55.4);
  B.ball(4.8, 9, 40.4, 0.45, { color: '#3fcf86', bounce: 0.8, density: 8 }); B.ball(-1.2, 9, 39.8, 0.55, { color: '#ff5f57', stripe: true, bounce: 0.7, density: 7 });
  B.tree(-6, 9, 49.5, 0.9, 'pine'); B.lamp(6.2, 9, 40);
  // scenery
  B.decoIsland(-24, 2, 10, 10, 9); B.decoIsland(26, 6, 30, 11, 10); B.decoIsland(-20, 12, 50, 9, 9); B.decoIsland(18, -6, -12, 10, 8);
  B.scenery(0, 25, 60, 22);
}

/* ---------------- 7. Monster Chase: wake the furry giant, then run for your life through the jungle ---------------- */
function chase(B) {
  B.killY = -25;
  // A: the den. The monster sleeps behind you; walking up to the gem wakes it
  B.island(0, 0, -6, 18, 30, { h: 2.6 });
  B.checkpoint(0, 0, 0, 0, { w: 12, d: 6, hidden: true });
  for (const [x, z, k] of [[-6.4, -17.5, 2.3], [6.2, -18, 2.5], [-7.6, -11.5, 1.8], [7.7, -12, 2.0], [0, -20.6, 2.6], [-3.6, -20.2, 2.1], [3.7, -20.3, 2.2], [-8, -5, 1.2], [8, -4, 1.1]]) B.rock(x, 0, z, k);
  B.sign(-4.8, 0, 3.4, PI + 0.3, 'sChase', { w: 3.2, h: 1.5 });
  B.cyl(0, 0.45, 7.2, 0.7, 0.9, { mat: 'stone' });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), B.M.get('glowblue')); gem.position.set(0, 1.5, 7.2); gem.userData.noBatch = true; B.root.add(gem);
  B.anim.push(t => { gem.rotation.y = t * 1.5; gem.position.y = 1.5 + Math.sin(t * 2) * 0.12; });
  B.tree(-7, 0, 4, 1.3); B.tree(7.2, 0, 2, 1.2); B.tree(-7.4, 0, -1, 1.1, 'pine'); B.bush(6.4, 0, 6.5, 1.2); B.bush(-6.2, 0, 7.6, 1);
  // B: a crumbling plank bridge
  B.sign(5.2, 0, 8.2, PI - 0.3, 'sRunM');
  for (const [x, z] of [[0, 11.4], [0.9, 13.8], [-0.5, 16.2], [0.6, 18.6], [0, 21.0]]) B.crumble(x, 0, z, 2.3, 2.3, { delay: 0.7 });
  // C: barricades and a swinging log
  B.island(0, 0, 32, 14, 18, { h: 2.6 });
  B.checkpoint(0, 0, 25.5, 1, { w: 12, d: 4, flag: [-5.6, 24] });
  B.block(-2.6, 0.35, 28.6, 5.6, 0.7, 0.6, { mat: 'darkwood' }); B.block(2.8, 0.35, 32.2, 5.2, 0.7, 0.6, { mat: 'darkwood' });
  for (const [x, z] of [[-5.2, 30.5], [-4.2, 30.6], [-4.7, 31.5]]) B.crate(x, 0, z, 0.9);
  B.sweeper(0, 0, 37, 5.4, 1.35, { arms: 2, h: 0.5 });
  B.tree(-6, 0, 39.5, 1.1); B.tree(6.2, 0, 26, 1.2, 'pine'); B.rock(6, 0, 39.8, 1.1);
  // D: platforms gliding over the chasm
  B.sign(-5.4, 0, 40.2, PI + 0.3, 'sJumpM');
  B.mover(0, 0, 44.6, 3, 0.5, 3, { path: [[-3.2, 0, 0], [3.2, 0, 0]], speed: 2.4, wait: 0.35, mat: 'wood' });
  B.mover(0, 0, 49.0, 3, 0.5, 3, { path: [[3.2, 0, 0], [-3.2, 0, 0]], speed: 2.4, wait: 0.35, mat: 'wood' });
  B.mover(0, 0, 53.4, 3, 0.5, 3, { path: [[-3.2, 0, 0], [3.2, 0, 0]], speed: 2.4, wait: 0.35, offset: 0.5, mat: 'wood' });
  // E: steps up the cliff
  B.island(0, 0, 66, 14, 18, { h: 2.6 });
  B.checkpoint(0, 0, 59.5, 2, { w: 12, d: 4, flag: [5.6, 58] });
  for (const [x, z, top] of [[-2.6, 63, 0.9], [-0.4, 65.2, 1.8], [1.9, 67.4, 2.7], [0.1, 69.6, 3.6], [-2.1, 71.8, 4.5]]) B.block(x, top / 2, z, 3, top, 2.4, { mat: 'stone' });
  B.block(0, 4.1, 77.5, 7, 0.8, 7.2, { mat: 'stone' });
  B.tree(5.8, 0, 63, 1.2); B.tree(-6, 0, 61, 1.1, 'pine'); B.bush(5.5, 0, 72, 1.2);
  // F: a narrow beam under a spinning paddle
  B.block(0, 4.1, 89, 2.4, 0.8, 16, { mat: 'wood' });
  B.spinner(0, 5.6, 89, { axis: [0, 0, 1], arms: 3, len: 2.7, w: 0.75, th: 0.35, speed: 0.55 });
  // G: zipline down to the temple island
  B.block(0, 4.1, 99.5, 6.5, 0.8, 5.5, { mat: 'stone' });
  B.checkpoint(0, 4.5, 99, 3, { w: 6, d: 4, flag: [-2.8, 97.4] });
  B.sign(2.4, 4.5, 97.6, PI - 0.4, 'sZip');
  B.zipline([0, 6.05, 101.6], [0, 2.8, 127.2], { baseA: 4.5, baseC: 0, speed: 7.5 });
  // H: the old temple: get inside and the monster is locked out
  B.island(0, 0, 139, 18, 24, { h: 2.6 });
  B.checkpoint(0, 0, 131, 4, { w: 14, d: 5, flag: [6.6, 129] });
  for (const s of [-1, 1]) { B.block(s * 3.2, 2.2, 146, 1.2, 4.4, 1.2, { mat: 'stone' }); B.block(s * 5.6, 1.6, 147, 1.2, 3.2, 3, { mat: 'stone' }); B.tree(s * 7, 0, 136, 1.3); }
  B.block(0, 4.75, 146, 8, 0.7, 1.6, { mat: 'stone' }); B.block(0, 2.6, 149.5, 12, 5.2, 0.8, { mat: 'stone' });
  B.exit(0, 0, 147.8);
  B.monster({ path: [[0, 0, -16], [0, 0, 10], [0, 0, 22], [0, 0, 41], [0, 0, 57], [0, 0, 61.5], [0, 4.5, 72.5], [0, 4.5, 101], [0, 0, 128], [0, 0, 150]], start: -15.5, wake: 5.6, end: 143, speed: 4.2, slow: 3.6 });
  // jungle all around
  B.decoIsland(-22, 3, 18, 10, 9); B.decoIsland(23, -2, 46, 11, 10); B.decoIsland(-24, 8, 84, 9, 9); B.decoIsland(22, 5, 112, 10, 9); B.decoIsland(-20, -3, 140, 10, 10);
  B.scenery(0, 70, 110, 30, -5);
  landmark(B, 'castle', -40, 8, -120, 1.6); landmark(B, 'lighthouse', 50, 14, 300, 1.8);
}

/* ---------------- 8. Magnet Workshop: red and blue magnet powers (It Takes Two style) ---------------- */
function magnet(B) {
  B.killY = -25;
  // A: tutorial island
  B.island(0, 0, 3, 16, 18, { h: 2.4 });
  B.checkpoint(0, 0, 0, 0, { w: 12, d: 6, hidden: true });
  B.sign(-4.4, 0, 4.6, PI + 0.3, 'sMag', { w: 3.4, h: 1.6 });
  B.magPad(-5.4, 0, 5.5, 1, { lift: 9, push: 3 }); B.magPad(5.4, 0, 5.5, -1, { lift: 9, push: 3 });
  B.lamp(-6.6, 0, -4); B.lamp(6.6, 0, -4); gear(B, 6.4, 0, 3, 1.4); gear(B, -6.6, 0, 1, 1.1);
  // B: fly across the gap to a pad of the other colour
  B.sign(4.4, 0, 10.6, PI - 0.3, 'sMagPull');
  B.island(0, 0, 29.5, 16, 16, { h: 2.6 });
  B.magPad(-3, 0, 24, -1, { range: 12.8 }); B.magPad(3, 0, 24, 1, { range: 12.8 });
  B.checkpoint(0, 0, 27, 1, { w: 12, d: 4, flag: [-6.2, 25.6] });
  // C: your own colour launches you up the cliff
  B.sign(-5.6, 0, 31.5, PI + 0.4, 'sMagJump');
  B.magPad(-3, 0, 35.2, 1, { n: [0, 1, 0.6], lift: 18, push: 4 }); B.magPad(3, 0, 35.2, -1, { n: [0, 1, 0.6], lift: 18, push: 4 });
  B.island(0, 6, 46, 16, 12, { h: 8.6, depth: 10 });
  B.checkpoint(0, 6, 42, 2, { w: 12, d: 3.5, flag: [6.4, 40.8] });
  // D: pull (or push) the magnet box onto the plate to open the gate
  B.sign(-5.8, 6, 43.6, PI / 2 + 0.3, 'sMagBox');
  B.island(-15, 6, 46, 5, 5, { h: 3, flowers: 0 });
  B.magCrate(-15, 6, 46, 1, { s: 1.1, density: 75 });
  B.button(3.5, 6, 46, 'mgPlate', { r: 1.1, need: 68, color: '#ff4a5a' });
  B.gate(0, 6, 51.6, 16, 3.4, 0.4, { sig: 'mgPlate', style: 'bars', move: [0, 3.5, 0], speed: 2.4, nograb: true });
  // E: a chain of ceiling pads over a long pit
  B.block(0, 5.6, 54.5, 8, 0.8, 5, { mat: 'metal' });
  B.checkpoint(0, 6, 54.2, 3, { w: 7, d: 4, flag: [3.6, 52.6] });
  B.sign(-3.2, 6, 56.6, PI + 0.2, 'sMagChain');
  for (const [z, k] of [[61, 0], [67.5, 1], [74, 2], [80.5, 3]]) {
    B.block(0, 10.6, z, 6.4, 0.6, 1.6, { mat: 'metal' });
    B.magPad(-1.6, 10.3, z, 1, { n: [0, -1, 0], range: 8.6, r: 0.75, push: 0.01 }); B.magPad(1.6, 10.3, z, -1, { n: [0, -1, 0], range: 8.6, r: 0.75, push: 0.01 });
    for (const s of [-1, 1]) B.cyl(s * 4.2, -2, z, 0.25, 25, { mat: 'metal' });
    B.block(0, 10.6, z, 8.6, 0.3, 0.3, { mat: 'metal' });
  }
  // F: both magnets switch the big door
  B.island(0, 6, 87, 16, 20, { h: 8.6, depth: 10 });
  B.checkpoint(0, 6, 81.5, 4, { w: 12, d: 3.5, flag: [-6.4, 80] });
  B.sign(5.8, 6, 83, PI - 0.4, 'sMagDoor');
  B.magHandle(-4.5, 6, 88, 0, 1, 'mgH1'); B.magHandle(4.5, 6, 88, 0, -1, 'mgH2');
  B.gate(0, 6, 92.5, 9, 3.6, 0.4, { sig: ['mgH1', 'mgH2'], style: 'bars', move: [0, 3.7, 0], speed: 2.2, nograb: true });
  for (const s of [-1, 1]) B.block(s * 6.2, 7.8, 92.5, 3.4, 3.6, 0.6, { mat: 'metal' });
  B.exit(0, 6, 95);
  gear(B, -7, 6, 95.5, 1.6); gear(B, 7.2, 6, 85, 1.2);
  B.decoIsland(-22, 2, 20, 9, 8); B.decoIsland(22, 8, 52, 10, 9); B.decoIsland(-23, 9, 80, 9, 8); B.decoIsland(21, 4, 100, 9, 9);
  B.scenery(0, 50, 100, 28, -5);
  landmark(B, 'windmill', -45, 6, -110, 1.6);
}
// a big decorative cog that slowly turns
function gear(B, x, y, z, r) {
  const g = new THREE.Group(), m = B.M.get('metal'), disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.35, 28), m); disc.rotation.x = PI / 2; g.add(disc);
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, t = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.35), m); t.position.set(Math.cos(a) * (r + 0.15), Math.sin(a) * (r + 0.15), 0); t.rotation.z = a; g.add(t); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.5, 16), B.M.get('red')); hub.rotation.x = PI / 2; g.add(hub);
  g.position.set(x, y + r + 0.4, z); g.rotation.y = x > 0 ? -0.6 : 0.6; B.shadow(g); g.userData.noBatch = true; B.root.add(g);
  B.cyl(x, y + (r + 0.4) / 2, z, 0.18, r + 0.4, { mat: 'rubber' });
  B.anim.push((t, dt) => { g.children.forEach(() => {}); g.rotateZ(dt * 0.4); });
}

/* ---------------- 9. Rope Canyon: swing from hooks, and with friends you are tied together in pairs ---------------- */
function ropes(B) {
  B.killY = -25; B.tetherLen = 3.8;
  // A: start + first little swing
  B.island(0, 0, 2, 16, 16, { h: 2.6 });
  B.checkpoint(0, 0, 0, 0, { w: 12, d: 6, hidden: true });
  B.sign(-4.6, 0, 4.4, PI + 0.3, 'sRope', { w: 3.4, h: 1.6 });
  B.hook(0, 4.9, 12.6);
  B.tree(-6.4, 0, -2, 1.1); B.tree(6.6, 0, 0, 1.2, 'pine'); B.rock(6, 0, 7, 1.1); B.lamp(-3, 0, -5); B.lamp(3, 0, -5);
  // B: two hooks over a wide gap
  B.island(0, 0, 24, 14, 18, { h: 2.6 });
  B.checkpoint(0, 0, 18, 1, { w: 12, d: 4, flag: [-5.6, 16.5] });
  B.sign(4.6, 0, 30.6, PI - 0.3, 'sRope2');
  B.hook(0, 5.3, 36.2); B.hook(0, 5.3, 40.8);
  B.tree(-5.8, 0, 26, 1.1); B.bush(5.6, 0, 22, 1.2);
  // C: swinging logs and a high wall: climb the crates, or boost your friend
  B.island(0, 0, 52, 14, 18, { h: 2.6 });
  B.checkpoint(0, 0, 44.7, 2, { w: 12, d: 4, flag: [5.6, 44.5] });
  B.sweeper(0, 0, 50.2, 4.2, 1.2, { arms: 2, h: 0.5 });
  B.block(0, 1.6, 56, 14, 3.2, 1, { mat: 'stone' });
  B.sign(-5.6, 0, 53.4, PI + 0.4, 'sWall');
  B.crate(-3.6, 0, 54.4, 1.2); B.crate(-5, 0, 54.6, 1.0); B.crate(3.8, 0, 53.8, 1.1);
  B.block(-4.6, 0.5, 55.0, 2.4, 1.0, 1.0, { mat: 'wood' });
  // D: a canyon crossed hook to hook
  B.sign(4.4, 0, 59.6, PI - 0.3, 'sRope3');
  for (const [z, x] of [[64.6, 0], [69.6, 1.2], [74.6, -1.2], [79.6, 0]]) B.hook(x, 5.6, z);
  B.island(0, 0, 93, 16, 16, { h: 2.6 });
  B.checkpoint(0, 0, 88, 3, { w: 14, d: 4, flag: [-6.4, 86.5] });
  // E: the finish arch
  for (const s of [-1, 1]) { B.block(s * 3, 2, 98, 1, 4, 1, { mat: 'stone' }); B.tree(s * 6.6, 0, 94, 1.2); }
  B.block(0, 4.3, 98, 7, 0.6, 1.2, { mat: 'stone' });
  B.exit(0, 0, 98.6);
  B.decoIsland(-22, 3, 20, 9, 8); B.decoIsland(23, -3, 48, 10, 9); B.decoIsland(-24, 6, 78, 9, 9); B.decoIsland(22, 4, 100, 9, 9);
  B.scenery(0, 50, 100, 28, -5);
  landmark(B, 'castle', -40, 8, -120, 1.6); landmark(B, 'lighthouse', 40, 14, 260, 1.8);
}

/* ---------------- 10. Wobble Run: a TV-show obstacle course — belts, swinging logs, gliding rafts, a giant sweeper ---------------- */
function gauntlet(B) {
  B.killY = -20;
  // start
  B.island(0, 0, 0, 14, 12, { h: 2 });                    // z -6..6
  B.checkpoint(0, 0, -1.5, 0, { w: 10, d: 6, hidden: true });
  B.balloon(-6, 0, -5, '#ff6b6b'); B.balloon(6, 0, -5, '#ffd04d'); B.balloon(-6.4, 0, 4.6, '#4f9dff'); B.balloon(6.3, 0, 4.4, '#3fcf86');
  B.lamp(-6.2, 0, 0); B.lamp(6.2, 0, 0); B.bush(-5, 0, -5.4, 0.9); B.bush(5.2, 0, -5.2, 0.8);
  for (const [x, z, c] of [[-2.2, -4.4, '#ff6fae'], [2.4, -4.6, '#4f9dff'], [0, -5.2, '#ffd04d']]) B.ball(x, 0, z, 0.45, { color: c, stripe: true, bounce: 0.75, density: 8 });
  // 1: the backwards belt, with a sweeper turning in the middle
  B.conveyor(0, 0, 13, 4, 14, PI, 2.1);                    // z 6..20, pushes you back
  B.sweeper(0, 0, 13, 2.2, 1.5, { arms: 2, h: 0.5 });
  // 2: logs swinging across a narrow plank
  B.island(0, 0, 26, 12, 12, { h: 2 });                    // z 20..32
  B.checkpoint(0, 0, 24, 1, { w: 10, d: 5, flag: [-4.8, 22] });
  B.block(0, -0.4, 40, 2.6, 0.8, 16, { mat: 'wood' });      // z 32..48
  for (const zz of [31.6, 48.4]) { for (const sx of [-1, 1]) B.block(sx * 2.0, 2.6, zz, 0.4, 6.0, 0.4, { mat: 'darkwood' }); B.block(0, 5.75, zz, 4.4, 0.4, 0.4, { mat: 'darkwood' }); }
  B.block(0, 5.75, 40, 0.45, 0.45, 16.8, { mat: 'darkwood' });
  [36, 40, 44].forEach((zz, i) => B.pendulum(0, 5.5, zz, { len: 4.6, amp: 0.85, period: 2.5, phase: i * 2.1, yaw: PI / 2, logLen: 2.4 }));
  // 3: rafts gliding over the gap
  B.island(0, 0, 54, 12, 12, { h: 2 });                    // z 48..60
  B.checkpoint(0, 0, 52.5, 2, { w: 10, d: 5, flag: [5, 50] });
  [62.6, 66.8, 71.0].forEach((zz, i) => B.mover(0, 0, zz, 3, 0.5, 3, { path: [[i % 2 ? 3.2 : -3.2, 0, 0], [i % 2 ? -3.2 : 3.2, 0, 0]], speed: 2.5, wait: 0.3, offset: i * 0.25, mat: 'wood' }));
  // 4: the big sweeper, then a trampoline up to the top deck
  B.island(0, 0, 84, 16, 20, { h: 2.4 });                  // z 74..94
  B.checkpoint(0, 0, 76.5, 3, { w: 12, d: 4, flag: [-6.6, 75] });
  B.sweeper(0, 0, 85, 5, 1.45, { arms: 3, h: 0.5 });
  for (const [x, z] of [[-6.6, 81], [6.6, 81], [-6.6, 89], [6.6, 89]]) B.crate(x, 0, z, 0.9);
  B.trampoline(0, 0, 92.2, 1.3, 14.5, 'orange');
  // 5: the top deck and a crumbling finish line
  B.island(0, 4.4, 100.4, 12, 8, { h: 3 });                // z 96.4..104.4
  B.checkpoint(0, 4.4, 99.4, 4, { w: 10, d: 4, flag: [5, 97.4] });
  [[0.8, 105.8], [-0.8, 108.5], [0.8, 111.2], [-0.8, 113.9], [0.6, 116.6]].forEach(([x, z]) => B.crumble(x, 4.4, z, 2.3, 2.3, { delay: 0.65 }));
  B.island(0, 4.4, 123, 14, 10, { h: 3 });                 // z 118..128
  B.pins(-3.8, 4.4, 124.6, 0); B.ball(-3.8, 4.4, 120.4, 0.6, { color: '#2b3140', density: 30, bounce: 0.1 });
  B.exit(2.4, 4.4, 125.4);
  B.balloon(6, 4.4, 119, '#ff8ac2'); B.balloon(-6, 4.4, 127, '#a67cff'); B.lamp(6.2, 4.4, 127);
  // a crowd of floating islands to look at
  B.decoIsland(-24, 3, 20, 10, 9); B.decoIsland(25, -2, 46, 11, 10); B.decoIsland(-22, 6, 84, 9, 9); B.decoIsland(22, 8, 112, 10, 9);
  B.scenery(0, 62, 90, 24);
}

/* ---------------- 11. Cloud Hop: cannons, cloud stairs, fans and a long zipline high above the sea ---------------- */
function sky(B) {
  B.killY = -22;
  const cloudStep = (x, top, z, s = 2.6) => B.block(x, top - 0.3, z, s, 0.6, s, { mat: 'cloud', r: 0.25 });
  B.island(0, 0, 0, 12, 12, { h: 2 });                     // z -6..6
  B.checkpoint(0, 0, -1.5, 0, { w: 9, d: 5, hidden: true });
  B.cannon(0, 0, 3.6, [0, 6.8, 26], { time: 1.8 });
  B.tree(-4.6, 0, -4, 1, 'pine'); B.tree(4.8, 0, -4.4, 1.1); B.balloon(-5.2, 0, 4.8, '#ff6b6b'); B.balloon(5.2, 0, 4.6, '#4f9dff');
  // cloud stairs up to a rising cloud lift
  B.island(0, 6, 26, 11, 10, { h: 2.5 });                  // z 21..31
  B.checkpoint(0, 6, 24.4, 1, { w: 9, d: 5, flag: [4.5, 22.2] });
  [[1.2, 6.0, 33.4], [-0.8, 6.6, 36.2], [1.0, 7.2, 39.0], [-0.6, 7.8, 41.8]].forEach(([x, top, z]) => cloudStep(x, top, z));
  B.mover(0, 7.8, 46, 3, 0.5, 3, { path: [[0, 0, 0], [0, 4.2, 0]], speed: 1.6, wait: 1.2, mat: 'white' });
  B.balloon(-3, 8, 44, '#ffd04d'); B.balloon(3, 9, 40, '#ff8ac2');
  // fan up the cliff
  B.island(0, 12, 54, 12, 10, { h: 3 });                   // z 49..59
  B.checkpoint(0, 12, 52.4, 2, { w: 10, d: 5, flag: [-5, 50] });
  B.fan(0, 12, 57.6, 1.4, 10, { power: 31 });
  B.lamp(-4.6, 12, 57.2); B.lamp(4.6, 12, 57.2);
  // falling stones over the void
  B.island(0, 17, 65, 12, 11, { h: 3, depth: 8 });         // z 59.5..70.5
  B.checkpoint(0, 17, 62.6, 3, { w: 10, d: 5, flag: [5, 60.6] });
  [[0.6, 72.0], [-0.7, 74.6], [0.7, 77.2], [-0.6, 79.8], [0.4, 82.4]].forEach(([x, z]) => B.crumble(x, 17, z, 2.3, 2.3, { delay: 0.7 }));
  // zipline down to the rainbow island
  B.island(0, 17, 89, 12, 10, { h: 3 });                   // z 84..94
  B.checkpoint(0, 17, 86.6, 4, { w: 10, d: 4, flag: [-5, 85] });
  B.zipline([0, 18.55, 92.4], [0, 12.3, 119], { baseA: 17, baseC: 9.5, speed: 7.5 });
  B.island(0, 9.5, 124, 14, 14, { h: 3 });                 // z 117..131
  B.trampoline(-4, 9.5, 124, 1.2, 13, 'pink'); B.trampoline(4, 9.5, 123, 1.2, 13, 'green');
  B.exit(0, 9.5, 128);
  B.balloon(-6, 9.5, 119, '#a67cff'); B.balloon(6, 9.5, 120, '#ffd04d'); B.balloon(-6.2, 9.5, 129.6, '#3fcf86'); B.balloon(6.2, 9.5, 129.2, '#ff6b6b');
  for (const [x, y, z, k] of [[-36, -3, 20, 4], [38, 1, 44, 5], [-40, 4, 70, 4.5], [36, 6, 96, 5], [-34, -2, 116, 4], [42, -6, 130, 5], [-46, -12, 50, 6], [48, -14, 84, 6]]) B.cloud(x, y, z, k);
  B.scenery(0, 64, 95, 18, -14);
}

/* ---------------- 12. Lava Rise: the floor is lava — and it is coming up. Climb! ---------------- */
function lava(B) {
  B.killY = -20;
  const rockMat = { topMat: 'stone', h: 3, deco: false };
  const pillar = (x, top, z, w = 2.6, d = 2.4) => B.block(x, (top - 9) / 2, z, w, top + 9, d, { mat: 'stone' });
  B.island(0, 0, 0, 14, 12, rockMat);                      // z -6..6
  B.checkpoint(0, 0, -1.5, 0, { w: 10, d: 6, hidden: true });
  for (const [x, z, k] of [[-5.6, -4.6, 1.6], [5.8, -4.2, 1.8], [-6, 3.6, 1.2], [6.2, 4, 1.3]]) B.rock(x, 0, z, k);
  B.lamp(-3.4, 0, 5.2); B.lamp(3.4, 0, 5.2);
  // A: stepping pillars
  [[-1.5, 8.0, 0.9], [1.0, 10.4, 1.8], [-0.5, 12.8, 2.7], [1.5, 15.2, 3.6], [0, 17.6, 4.5]].forEach(([x, z, top]) => pillar(x, top, z));
  // B: two lifts
  B.island(0, 4.5, 24, 12, 9, rockMat);                    // z 19.5..28.5
  B.checkpoint(0, 4.5, 22.6, 1, { w: 10, d: 4, flag: [5, 20.8] });
  B.mover(-2.2, 4.5, 31, 3, 0.5, 3, { path: [[0, 0, 0], [0, 4, 0]], speed: 1.5, wait: 0.9 });
  B.mover(1.6, 8.5, 34.8, 3, 0.5, 3, { path: [[0, 0, 0], [0, 4, 0]], speed: 1.5, wait: 0.9, offset: 0.5 });
  // C: crumbling stones going up
  B.island(0, 12.5, 42, 12, 9, rockMat);                   // z 37.5..46.5
  B.checkpoint(0, 12.5, 40.2, 2, { w: 10, d: 4, flag: [-5, 38.4] });
  [[0.6, 48.4, 12.5], [-0.5, 51.0, 12.95], [0.5, 53.6, 13.4], [-0.4, 56.2, 13.85], [0.3, 58.8, 14.3]].forEach(([x, z, y]) => B.crumble(x, y, z, 2.4, 2.4, { delay: 0.9 }));
  // D: a sweeper on the ledge, then the last pillars
  B.island(0, 14.3, 66, 12, 10, rockMat);                  // z 61..71
  B.checkpoint(0, 14.3, 62.6, 3, { w: 10, d: 4, flag: [5, 62] });
  B.sweeper(0, 14.3, 68.2, 4.0, 1.35, { arms: 2, h: 0.5 });
  [[-1.2, 72.6, 15.2], [1.0, 75.0, 16.1], [-0.6, 77.4, 17.0], [1.2, 79.8, 17.9], [0, 82.2, 18.8]].forEach(([x, z, top]) => pillar(x, top, z));
  // the summit
  B.island(0, 18.8, 90, 14, 12, rockMat);                  // z 84..96
  B.exit(0, 18.8, 92);
  for (const [x, z, k] of [[-5.6, 94.6, 1.5], [5.8, 94.2, 1.4], [-6, 86, 1.1]]) B.rock(x, 18.8, z, k);
  B.lava({ y: -3.5, z: 45, startZ: 6.5, wait: 3, rate: 0.34, gap: 0.8, top: 15 });
  // dark volcanic spires standing in the lava, smoking
  const spireM = new THREE.MeshStandardMaterial({ color: '#3d3538', roughness: 0.95, flatShading: true, emissive: '#5a1806', emissiveIntensity: 0.35 });
  if (!B.replica) for (const [x, z, h, r] of [[-19, 10, 22, 3.2], [20, 28, 26, 3.6], [-21, 52, 30, 3.4], [22, 74, 26, 3.0], [-19, 88, 34, 3.6], [17, 106, 24, 3.2], [-34, 40, 40, 5], [36, 92, 44, 5.5], [0, 122, 38, 6]]) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), spireM); m.position.set(x, h / 2 - 6, z); m.rotation.y = x * z; m.castShadow = false; m.userData.noBatch = true; B.root.add(m);
    B.anim.push((t, dt) => { if (dt && Math.random() < dt * 1.5) B.gfx.fx.emit({ p: new THREE.Vector3(x, h - 6.5, z), v: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.6 + Math.random(), (Math.random() - 0.5) * 0.6), life: 3, size: 0.6, col: '#5b5560', drag: 0.3, grow: 2.2 }); });
  }
  B.decoIsland(-26, 10, 20, 9, 8, { topMat: 'stone' }); B.decoIsland(27, 16, 58, 10, 9, { topMat: 'stone' }); B.decoIsland(-24, 22, 92, 9, 9, { topMat: 'stone' });
}

/* ---------------- 13. Moon Base: low gravity — giant floaty jumps between craters, drifting asteroids and a rocket home ---------------- */
function moon(B) {
  B.pw.gravity = { x: 0, y: -7, z: 0 }; B.killY = -10;
  const grey = { topMat: 'stoneplain', h: 2.5, deco: false };
  const crater = (x, top, z, r) => { B.cyl(x, top - 1.2, z, r, 2.4, { mat: 'stoneplain', taper: 1.25, seg: 18 }); const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.62, 0.12, 6, 24), B.M.get('rock')); rim.rotation.x = Math.PI / 2; rim.position.set(x, top + 0.02, z); rim.material = rimM; B.root.add(rim); };
  const rimM = new THREE.MeshStandardMaterial({ color: '#8d8b97', roughness: 0.95, flatShading: true });
  // the base
  B.island(0, 0, 0, 16, 14, grey);                          // z -7..7
  B.checkpoint(0, 0, -2, 0, { w: 10, d: 6, hidden: true });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#bfe3ff', roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass); dome.position.set(-4.6, 0, -3.2); B.root.add(dome);
  B.cyl(-4.6, 0.15, -3.2, 3.3, 0.3, { mat: 'metal', seg: 28 }); B.cyl(-4.6, 0.9, -3.2, 0.5, 1.5, { mat: 'white' });
  B.block(5.2, 2.2, -4.6, 0.18, 4.4, 0.18, { mat: 'metal' }); { const dish = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), B.M.get('white')); dish.material = new THREE.MeshStandardMaterial({ color: '#e8eaf0', side: THREE.DoubleSide, roughness: 0.4 }); dish.rotation.x = -2.2; dish.position.set(5.2, 4.4, -4.6); dish.userData.noBatch = true; B.root.add(dish); B.anim.push(t => { dish.rotation.z = Math.sin(t * 0.3) * 0.6; }); }
  for (const [x, z, c] of [[5.6, 4.6, '#ffd04d'], [-6, 5, '#4f9dff']]) B.ball(x, 0, z, 0.55, { color: c, stripe: true, bounce: 0.8, density: 5 });
  B.lamp(-6.6, 0, 4.4); B.lamp(6.6, 0, 0.4);
  // A: crater hops (a moon jump carries you a long way)
  [[-1.5, 13.5, 0.6, 2.3], [2.2, 22.5, 2.0, 2.2], [-2.0, 31.5, 3.4, 2.1], [1.6, 40.5, 4.8, 2.3]].forEach(([x, z, top, r]) => crater(x, top, z, r));
  // B: a trampoline that throws you up to the next ledge
  B.island(0, 5, 52, 12, 10, grey);                         // z 47..57
  B.checkpoint(0, 5, 49.6, 1, { w: 10, d: 4, flag: [5, 48] });
  B.trampoline(0, 5, 55, 1.3, 11, 'blue');
  B.island(0, 12, 67, 12, 10, grey);                        // z 62..72
  B.checkpoint(0, 12, 63.6, 2, { w: 10, d: 4, flag: [-5, 63] });
  B.sweeper(0, 12, 69.4, 4.2, 1.1, { arms: 2, h: 0.55 });
  // C: drifting asteroids
  B.mover(0, 12, 77, 3, 0.6, 3, { path: [[-4, 0, 0], [4, 0, 0]], speed: 2.2, wait: 0.4, mat: 'stoneplain' });
  B.mover(0, 13.2, 84.5, 3, 0.6, 3, { path: [[0, 0, 0], [0, 3, 0]], speed: 1.4, wait: 0.6, mat: 'stoneplain' });
  B.mover(0, 14.5, 92, 3, 0.6, 3, { path: [[4, 0, 0], [-4, 0, 0]], speed: 2.2, wait: 0.4, offset: 0.5, mat: 'stoneplain' });
  B.island(0, 15, 103, 12, 10, grey);                       // z 98..108
  B.checkpoint(0, 15, 100.6, 3, { w: 10, d: 4, flag: [5, 99] });
  // D: crumbling moon rock to the launch pad
  [[0.8, 111.5], [-0.8, 116], [0.8, 120.5]].forEach(([x, z]) => B.crumble(x, 15, z, 2.4, 2.4, { delay: 0.8 }));
  B.island(0, 15, 132, 14, 12, grey);                       // z 126..138
  B.exit(-2.6, 15, 134);
  // the rocket that takes you home
  { const g = new THREE.Group(), wh = new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.4 }), rd = new THREE.MeshStandardMaterial({ color: '#e0453a', roughness: 0.45 }), win = new THREE.MeshStandardMaterial({ color: '#7fd0ff', emissive: '#3aa0ff', emissiveIntensity: 0.6, roughness: 0.2 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.35, 7, 20), wh); body.position.y = 4.4; g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.6, 20), rd); nose.position.y = 9.2; g.add(nose);
    const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 16), win); w1.rotation.x = Math.PI / 2; w1.position.set(0, 6, 1.2); g.add(w1);
    for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.2, 1.6), rd); const a = k / 3 * Math.PI * 2; f.position.set(Math.sin(a) * 1.35, 1.6, Math.cos(a) * 1.35); f.rotation.y = a; g.add(f); }
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.0, 0.9, 16), B.M.get('metal')); noz.position.y = 0.45; g.add(noz);
    g.traverse(m => { if (m.isMesh) m.castShadow = true; }); g.position.set(3.2, 15, 134); g.userData.noBatch = true; B.root.add(g);
    B.staticCol(R.ColliderDesc.cylinder(4.5, 1.35), 3.2, 15 + 4.9, 134);
    B.anim.push((t, dt) => { if (dt && Math.random() < dt * 20) B.gfx.fx.emit({ p: new THREE.Vector3(3.2 + (Math.random() - 0.5) * 0.8, 15.1, 134 + (Math.random() - 0.5) * 0.8), v: new THREE.Vector3((Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2), life: 1.2, size: 0.3, col: Math.random() < 0.5 ? '#ffffff' : '#d8d8e8', drag: 0.8, grow: 1.6 }); }); }
  // space: the moon's surface far below, the Earth, a ringed planet and tumbling rocks
  if (!B.replica) {
    const ground = new THREE.Mesh(new THREE.CircleGeometry(420, 48), new THREE.MeshStandardMaterial({ color: '#7d7b86', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -16, 60); ground.receiveShadow = true; B.root.add(ground);
    const r = B.rng; for (let i = 0; i < 26; i++) { const cr = 4 + r() * 16, cx = (r() - 0.5) * 360, cz = 60 + (r() - 0.5) * 360; if (Math.abs(cx) < 18 && cz > -20 && cz < 150) continue; const ring = new THREE.Mesh(new THREE.TorusGeometry(cr, cr * 0.12, 6, 28), rimM); ring.rotation.x = Math.PI / 2; ring.scale.z = 0.4; ring.position.set(cx, -16, cz); B.root.add(ring); }
    const earth = new THREE.Mesh(new THREE.SphereGeometry(34, 40, 28), new THREE.MeshStandardMaterial({ color: '#2f78d8', emissive: '#10306a', emissiveIntensity: 0.6, roughness: 0.7 })); earth.position.set(-150, 70, 260); B.root.add(earth);
    for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(8 + r() * 9, 14, 10), new THREE.MeshStandardMaterial({ color: '#4caf50', emissive: '#1d4a1f', emissiveIntensity: 0.5, roughness: 0.9 })); const a = r() * 6.28, b2 = (r() - 0.5) * 2.2; c.position.set(Math.cos(a) * Math.cos(b2) * 32.5, Math.sin(b2) * 32.5, Math.sin(a) * Math.cos(b2) * 32.5); c.lookAt(0, 0, 0); c.scale.set(1, 1, 0.22); earth.add(c); }
    B.anim.push(t => { earth.rotation.y = t * 0.02; });
    const sat = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), new THREE.MeshStandardMaterial({ color: '#e0a060', roughness: 0.8 })); sat.position.set(190, 95, 150); B.root.add(sat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(26, 40, 64), new THREE.MeshStandardMaterial({ color: '#f0d8a8', roughness: 0.8, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })); ring.rotation.x = -1.2; ring.position.copy(sat.position); B.root.add(ring);
    const rocks = []; for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8 + r() * 2.2, 0), rimM); const a = r() * 6.28, d = 22 + r() * 30; m.position.set(Math.cos(a) * d, 4 + r() * 26, 60 + Math.sin(a) * d * 1.6); m.castShadow = true; B.root.add(m); rocks.push([m, r() * 0.6 + 0.1, r() * 6]); }
    B.anim.push(t => { for (const [m, s, o] of rocks) { m.rotation.set(t * s, t * s * 0.7 + o, 0); m.position.y += Math.sin(t * 0.5 + o) * 0.004; } });
  }
}

/* ---------------- 14. Pirate Cove: a rolling ship, a cannon shot, the kraken's arms and a rope swing to the treasure ---------------- */
function pirate(B) {
  B.killY = -2.6;
  const sand = { topMat: 'stoneplain', h: 3 };
  // the sea
  if (!B.replica) { const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 600, 1, 1), new THREE.MeshStandardMaterial({ color: '#2a86b8', roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.92 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -2.2, 60); B.root.add(sea); B.anim.push(t => { sea.position.y = -2.2 + Math.sin(t * 0.8) * 0.12; }); }
  // the dock
  B.island(0, 0, 0, 14, 12, { topMat: 'wood', h: 2.5, deco: false });   // z -6..6
  B.checkpoint(0, 0, -1.5, 0, { w: 10, d: 6, hidden: true });
  for (const [x, z, s] of [[-5.2, -4.4, 1], [-4.1, -4.6, 0.8], [-4.8, -3.4, 0.7], [5.1, -4.2, 0.9]]) B.crate(x, 0, z, s);
  B.barrel(5.4, 0, 3.6); B.barrel(-5.6, 0, 4.2); B.lamp(-6.2, 0, 0.5); B.lamp(6.2, 0, -1.2);
  B.block(0, -0.15, 8.2, 2.2, 0.3, 4.6, { mat: 'wood' });   // gangplank z 5.9..10.5
  // 1: a ship rolling on the waves
  B.rocker(0, 0.4, 19, 6.5, 17, { amp: 0.13, period: 3.6, mastZ: 1.5, depth: 2.6 });   // deck z 10.5..27.5
  B.island(0, 0.4, 33, 9, 8, { ...sand, deco: false });                   // a rocky islet z 29..37
  B.checkpoint(0, 0.4, 30.4, 1, { w: 8, d: 2.6, flag: [3.8, 29.6] });
  B.cannon(0, 0.4, 35.6, [0, 4.6, 44.4], { time: 1.5 });
  // 2: the big ship, with the kraken trying to sweep you overboard
  B.ship(0, 3.8, 52, 7.5, 19, { mastZ: -3.5, sail: '#e8d8b8', depth: 6.2 });         // deck z 42.5..61.5
  B.checkpoint(0, 3.8, 44.2, 2, { w: 7, d: 3.4, flag: [-3.2, 43.0] });
  B.tentacle(-6.5, 3.8, 52, { len: 10.5, amp: 0.75, period: 3.4, phase: 0 });
  B.tentacle(6.5, 3.8, 57.5, { len: 10.5, amp: 0.75, period: 3.0, phase: 1.7, yaw: Math.PI, color: '#7a3592' });
  // 3: swing on the ropes to the treasure island (or hop across the floating barrels)
  B.island(0, 3.8, 64.5, 5, 4, { topMat: 'wood', h: 6.2, deco: false });   // stern platform z 62.5..66.5
  for (const [z, x] of [[69.4, 0], [74.2, 0.8], [79, -0.6]]) B.hook(x, 9.2, z);
  [[2.6, 69.6, 2.4], [2.9, 73.6, 2.0], [2.5, 77.6, 1.6]].forEach(([x, z, y], i) => B.mover(x, y, z, 2, 0.6, 2, { path: [[0, 0, 0], [0, 0.7, 0]], speed: 0.8, wait: 0.2, offset: i * 0.33, mat: 'wood' }));
  B.island(0, 2.2, 90, 18, 16, { h: 4.6, flowers: 0.4 });                    // z 82..98
  B.checkpoint(0, 2.2, 85, 3, { w: 12, d: 4, flag: [6.5, 83.4] });
  for (const [x, z, s] of [[-6.5, 94, 1.3], [7, 95, 1.2], [-7.4, 86.5, 1.1], [7.2, 88, 1.0]]) B.tree(x, 2.2, z, s);
  // the treasure
  { const g = new THREE.Group(), wood = B.M.get('darkwood'), gold = new THREE.MeshStandardMaterial({ color: '#ffcf3a', metalness: 0.9, roughness: 0.25, emissive: '#a06800', emissiveIntensity: 0.5 });
    const box = new THREE.Mesh(rbox(1.6, 0.9, 1.0, 0.08), wood); box.position.y = 0.45; g.add(box);
    const lid = new THREE.Mesh(rbox(1.62, 0.25, 1.02, 0.08), wood); lid.position.set(0, 1.05, -0.45); lid.rotation.x = -1.1; g.add(lid);
    for (let i = 0; i < 14; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 12), gold); c.position.set((Math.random() - 0.5) * 1.3, 0.92 + Math.random() * 0.12, (Math.random() - 0.5) * 0.7); c.rotation.set(Math.random(), 0, Math.random()); g.add(c); }
    g.traverse(m => { if (m.isMesh) m.castShadow = true; }); g.position.set(-2.6, 2.2, 92); g.userData.noBatch = true; B.root.add(g); B.staticCol(R.ColliderDesc.cuboid(0.8, 0.5, 0.5), -2.6, 2.7, 92);
    B.anim.push((t, dt) => { if (dt && Math.random() < dt * 4) B.gfx.fx.emit({ p: new THREE.Vector3(-2.6 + (Math.random() - 0.5) * 1.2, 3.2, 92), v: new THREE.Vector3(0, 0.6, 0), life: 1, size: 0.07, col: '#fff2a8', drag: 0.5 }); }); }
  B.exit(2.6, 2.2, 93.5);
  // more ships far away and a skull rock
  if (!B.replica) { for (const [x, z, yaw] of [[-40, 30, 0.6], [46, 70, -0.8], [-30, 120, 2.2]]) { const g = shipMeshDeco(B, 6, 16); g.position.set(x, -1.5, z); g.rotation.y = yaw; B.root.add(g); B.anim.push(t => { g.rotation.z = Math.sin(t * 0.9 + x) * 0.05; }); } }
  B.decoIsland(-26, -1, 60, 12, 10); B.decoIsland(30, -1.2, 110, 10, 9);
}
function shipMeshDeco(B, w, len) { const g = new THREE.Group(), dark = B.M.get('darkwood'); const hull = new THREE.Mesh(rbox(w, 2, len, 0.3), dark); g.add(hull); const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 8, 8), dark); mast.position.y = 5; g.add(mast); const sail = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.85, 3.4), new THREE.MeshStandardMaterial({ color: '#1d1f26', side: THREE.DoubleSide })); sail.position.set(0, 5.5, 0.2); g.add(sail); g.userData.noBatch = true; return g; }

/* ---------------- 15. Snowy Peak: a frozen pond, slippery ice steps, a giant snowball and a sled run with a ski jump ---------------- */
// a wall that follows a slope: x, the height y0 and z0 where the slope starts, its length and rise, the wall's height
function slopeWall(B, x, y0, z0, len, rise, h, o = {}) {
  const ang = Math.atan2(rise, len), L = Math.hypot(len, rise);
  return B.block(x, y0 + rise / 2 + h / 2 - 0.2, z0 + len / 2, o.w || 0.5, h, L, Object.assign({ rot: { x: Math.sin(-ang / 2), y: 0, z: 0, w: Math.cos(-ang / 2) } }, o));
}
function snowman(B, x, y, z, s = 1, yaw = 0) {
  if (B.replica) return;
  const g = new THREE.Group(), sn = B.M.get('snow');
  [[0.62, 0.55], [0.46, 1.45], [0.34, 2.1]].forEach(([r, h]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), sn); b.position.y = h; g.add(b); });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.36, 10), B.M.get('orange')); nose.rotation.x = PI / 2; nose.position.set(0, 2.1, 0.45); g.add(nose);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), B.M.get('rubber')); e.position.set(sx * 0.12, 2.22, 0.29); g.add(e); const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.9, 6), B.M.get('darkwood')); arm.position.set(sx * 0.75, 1.55, 0); arm.rotation.z = sx * -1.0; g.add(arm); }
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.34, 16), B.M.get('rubber')); hat.position.y = 2.55; g.add(hat); const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 18), B.M.get('rubber')); brim.position.y = 2.39; g.add(brim);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 8, 20), B.M.get('red')); scarf.rotation.x = PI / 2; scarf.position.y = 1.82; g.add(scarf);
  g.scale.setScalar(s); g.rotation.y = yaw; g.position.set(x, y, z); B.shadow(g); g.userData.noBatch = true; B.root.add(g);
  B.staticCol(R.ColliderDesc.cylinder(0.9 * s, 0.5 * s), x, y + 0.9 * s, z);
}
function snowPeak(B, x, y, z, h, r) {
  const g = new THREE.Group(), rock = new THREE.MeshStandardMaterial({ color: '#7d8794', roughness: 0.95, flatShading: true });
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rock); m.position.y = h / 2; g.add(m);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.48, h * 0.48, 7), B.M.get('snow')); cap.position.y = h * 0.76 + 0.05; g.add(cap);
  g.position.set(x, y, z); g.rotation.y = x * 0.37 + z; g.userData.noBatch = true; B.root.add(g);
}
function snow(B) {
  B.killY = -25;
  const snowy = { h: 2.5, deco: false };
  // start: a snowy camp
  B.island(0, 0, 0, 16, 14, snowy);                         // z -7..7
  B.checkpoint(0, 0, -2, 0, { w: 12, d: 6, hidden: true });
  snowman(B, -5, 0, -3.6, 1, 0.5); snowman(B, 5.6, 0, 3.4, 0.8, -0.6);
  B.tree(-6.6, 0, -5.6, 1.2, 'pine'); B.tree(6.7, 0, -5, 1.1, 'pine'); B.tree(-6.8, 0, 4.6, 0.9, 'pine'); B.tree(6.9, 0, -1.4, 0.8, 'pine');
  B.lamp(-3.6, 0, 5.8); B.lamp(3.6, 0, 5.8); B.sign(3.4, 0, 5.2, PI - 0.3, 'sIce');
  B.crate(-2.6, 0, -4.8, 0.9); B.barrel(2.8, 0, -5);
  // A: the frozen pond. Slide a crate onto the button to keep the ice gate open (or a friend stands on it)
  B.block(0, -0.3, 21, 12, 0.6, 28, { ice: true });         // z 7..35, top y 0
  for (const sx of [-1, 1]) B.block(sx * 6.3, 0.3, 21, 0.6, 0.6, 28, { mat: 'snow' });
  B.crate(2.4, 0, 11.5, 1.1); B.crate(-2.8, 0, 13, 1);
  B.button(-3.4, 0, 30.6, 'pond');
  for (const sx of [-1, 1]) B.block(sx * 4.3, 1.9, 34.6, 4.6, 3.8, 0.8, { mat: 'ice' });
  B.block(0, 4.1, 34.6, 13.2, 0.6, 1.0, { mat: 'snow' });
  B.gate(0, 0, 34.6, 4, 3.8, 0.4, { sig: 'pond', style: 'bars', speed: 3 });
  B.island(0, 0, 41, 12, 12, snowy);                         // z 35..47
  B.checkpoint(0, 0, 38.5, 1, { w: 10, d: 5, flag: [5, 36.4] });
  B.tree(-5.4, 0, 44.6, 1, 'pine'); snowman(B, 5, 0, 44.2, 0.7, -0.4);
  // B: slippery ice steps and falling icicles, between two cliffs of rock
  [[-1.2, 50.0, 0.8], [1.0, 53.2, 1.6], [-0.8, 56.4, 2.4], [1.2, 59.6, 3.2]].forEach(([x, z, top]) => B.block(x, top - 0.3, z, 2.6, 0.6, 2.6, { ice: true }));
  [[0.6, 63.0], [-0.6, 65.8], [0.6, 68.6]].forEach(([x, z]) => B.crumble(x, 4, z, 2.2, 2.2, { delay: 0.75, mat: 'ice' }));
  if (!B.replica) {
    for (const sx of [-1, 1]) { B.block(sx * 6.2, 2, 59, 1.6, 14, 24, { mat: 'stone' });
      for (let i = 0; i < 9; i++) { const ic = new THREE.Mesh(new THREE.ConeGeometry(0.22 + (i % 3) * 0.08, 1.4 + (i % 4) * 0.5, 7), B.M.get('ice')); ic.rotation.x = PI; ic.position.set(sx * 5.3, 8.4 - (i % 4) * 0.2, 48.5 + i * 2.6); ic.userData.noBatch = true; B.root.add(ic); } }
  }
  // C: the long snowy slope. A giant snowball comes rolling down when you are halfway up: dodge to the side!
  B.island(0, 4, 77, 12, 10, snowy);                         // z 72..82
  B.checkpoint(0, 4, 74.5, 2, { w: 10, d: 4, flag: [-5, 73] });
  B.ramp(0, 4, 100.5, 9, 37, 7, 0, { mat: 'snow' });         // z 82..119, y 4..11
  for (const [x, z] of [[-6.4, 90], [6.4, 98], [-6.4, 106], [6.6, 112]]) B.tree(x, 4 + (z - 82) * 7 / 34 - 1.2, z, 1, 'pine');
  B.island(0, 11, 125, 14, 12, snowy);                       // z 119..131
  B.boulder(-1.4, 11, 121.5, { r: 1.9, trigger: [-5, 88, 5, 108, 4.5], push: [0.2, 0, -5], max: 8, snow: true, life: 24 });
  B.checkpoint(0, 11, 125, 3, { w: 10, d: 4, flag: [5.4, 123] });
  snowman(B, 5.4, 11, 128.6, 0.9, -2.6); B.lamp(-5.6, 11, 129.6); B.lamp(5.6, 11, 120.4);
  // D: the sled run: an icy chute down the mountain and a ski jump across the valley
  B.sign(-3, 11, 129.8, PI + 0.3, 'sSled');
  B.ramp(0, 11, 139, 4.6, 16, -4, 0, { ice: true });         // z 131..147, y 11..7
  B.ramp(0, 7, 154, 4.6, 14, -3, 0, { ice: true });          // z 147..161, y 7..4
  B.ramp(0, 4, 163, 4.6, 4, 1.1, 0, { ice: true });          // the kicker z 161..165, y 4..5.1
  for (const sx of [-1, 1]) { slopeWall(B, sx * 2.55, 11, 131, 16, -4, 1.2, { mat: 'ice' }); slopeWall(B, sx * 2.55, 7, 147, 14, -3, 1.2, { mat: 'ice' }); }
  for (const z of [134, 141, 148, 155]) for (const sx of [-1, 1]) B.block(sx * 2.55, (z < 147 ? 11 - (z - 131) * 0.25 : 7 - (z - 147) * 3 / 14) - 6, z, 0.5, 10, 0.5, { mat: 'darkwood' });
  B.island(0, 2.5, 180.5, 16, 21, snowy);                    // landing z 170..191
  B.checkpoint(0, 2.5, 184, 4, { w: 12, d: 6, flag: [-6.4, 176] });
  for (const [x, z, s] of [[-6.6, 188, 1.1], [6.8, 189.6, 1], [7, 177, 0.9]]) B.tree(x, 2.5, z, s, 'pine');
  // E: two lifts up to the mountain hut
  B.mover(0, 2.5, 193.4, 3, 0.5, 3, { path: [[0, 0, 0], [0, 4, 0]], speed: 1.5, wait: 1.1, mat: 'white' });
  B.mover(0, 6.5, 197.4, 3, 0.5, 3, { path: [[0, 0, 0], [0, 4, 0]], speed: 1.5, wait: 1.1, offset: 0.5, mat: 'white' });
  B.island(0, 10.5, 206, 14, 12, snowy);                     // z 200..212
  B.house(-3.8, 10.5, 208.4, 4.4, 3.6, 3, 0.15);
  if (!B.replica) B.anim.push((t, dt) => { if (dt && Math.random() < dt * 6) B.gfx.fx.emit({ p: new THREE.Vector3(-5.2, 15.4, 209.4), v: new THREE.Vector3(0.3, 1.4, 0), life: 2.6, size: 0.35, col: '#e8edf2', drag: 0.4, grow: 1.8 }); });
  snowman(B, 4.8, 10.5, 209.6, 1.1, -2.8); B.lamp(4.6, 10.5, 202); B.lamp(-6, 10.5, 202);
  B.exit(1.6, 10.5, 206.6);
  // the mountains all around
  // (nothing straight ahead of the hut: the sky road carries on from there)
  if (!B.replica) for (const [x, z, h, r] of [[-50, 40, 46, 20], [56, 70, 54, 22], [-62, 120, 60, 26], [62, 160, 48, 20], [-72, 205, 52, 22], [-60, -40, 60, 28], [70, -20, 50, 24], [0, -95, 80, 40]]) snowPeak(B, x, -30, z, h, r);
  B.decoIsland(-26, 2, 24, 10, 9); B.decoIsland(27, 5, 70, 11, 10); B.decoIsland(-25, 9, 140, 9, 9); B.decoIsland(26, 4, 186, 10, 9);
}

/* ---------------- 16. Clock Tower: ride turning gears, dodge brass pendulums, crank a bridge up, cross on the clock hands, mind the pistons ---------------- */
function clockFace(B, x, y, z, r) {
  if (B.replica) return;
  const g = new THREE.Group(); g.position.set(x, y, z); g.userData.noBatch = true; B.root.add(g);
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  c.fillStyle = '#f6efdc'; c.beginPath(); c.arc(256, 256, 250, 0, 6.29); c.fill(); c.strokeStyle = '#3b2c1a'; c.lineWidth = 14; c.stroke();
  c.fillStyle = '#3b2c1a'; c.font = 'bold 54px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = i / 12 * Math.PI * 2; c.fillText(n, 256 + Math.sin(a) * 190, 256 - Math.cos(a) * 190); });
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, l = i % 5 ? 10 : 22; c.lineWidth = i % 5 ? 3 : 6; c.beginPath(); c.moveTo(256 + Math.sin(a) * 236, 256 - Math.cos(a) * 236); c.lineTo(256 + Math.sin(a) * (236 - l), 256 - Math.cos(a) * (236 - l)); c.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.userData.perLevel = true;
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: '#ffe9b8', emissiveIntensity: 0.35, emissiveMap: tex })); face.rotation.y = Math.PI; g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.06, 12, 64), B.M.get('brass')); g.add(rim);
  const hand = (len, w, col) => { const p = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.12), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.6 })); m.position.y = len / 2 - r * 0.08; p.add(m); p.position.z = -0.12 - (w < r * 0.06 ? 0.1 : 0); g.add(p); return p; };
  const hh = hand(r * 0.55, r * 0.08, '#2a2016'), mh = hand(r * 0.82, r * 0.05, '#2a2016'), sh = hand(r * 0.86, r * 0.015, '#b3261e');
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.06, 12, 8), B.M.get('brass')); cap.position.z = -0.3; g.add(cap);
  // the hands show the real time
  B.anim.push(() => { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60; hh.rotation.z = h / 12 * Math.PI * 2; mh.rotation.z = m / 60 * Math.PI * 2; sh.rotation.z = Math.floor(s) / 60 * Math.PI * 2; });
}
function clock(B) {
  B.killY = -22;
  const stone = { topMat: 'stone', h: 2.5, deco: false };
  // the courtyard
  B.island(0, 0, 0, 16, 14, { h: 2.5 });                      // z -7..7
  B.checkpoint(0, 0, -2, 0, { w: 12, d: 6, hidden: true });
  B.lamp(-6.4, 0, 5.6); B.lamp(6.4, 0, 5.6); B.tree(-6.4, 0, -5.4, 1.1); B.tree(6.6, 0, -5.6, 0.9, 'pine'); B.bush(-6.6, 0, 1, 1); B.bush(6.6, 0, 0.6, 1.1);
  B.house(-4.6, 0, -3.4, 3.2, 2.8, 2.4, 0.2); B.crate(4.4, 0, -3.8, 1); B.crate(4.6, 1, -3.7, 0.7);
  // A: a staircase of turning gears (each turns the other way)
  [[-1.5, 0.8, 10.5, 0.7], [1.8, 1.8, 15.6, -0.75], [-1.6, 2.8, 20.8, 0.8], [1.4, 3.8, 26.0, -0.85]].forEach(([x, y, z, sp], i) => B.gearPlat(x, y, z, 2.4, sp, { phase: i }));
  B.island(0, 3.8, 35, 12, 10, stone);                          // z 30..40
  B.checkpoint(0, 3.8, 32.5, 1, { w: 10, d: 4, flag: [5, 31] });
  // B: the pendulum hall
  B.block(0, 3.4, 50, 3, 0.8, 20, { mat: 'wood' });               // z 40..60
  for (const zz of [40.6, 59.4]) { for (const sx of [-1, 1]) B.block(sx * 2.0, 6.6, zz, 0.4, 6.0, 0.4, { mat: 'darkwood' }); B.block(0, 9.75, zz, 4.4, 0.4, 0.4, { mat: 'darkwood' }); }
  B.block(0, 9.75, 50, 0.45, 0.45, 18.8, { mat: 'darkwood' });
  [44.5, 50, 55.5].forEach((zz, i) => B.pendulum(0, 9.5, zz, { len: 4.7, amp: 0.9, period: 2.3, phase: i * 2.2, yaw: PI / 2, logLen: 2.5, r: 0.6, mat: 'brass' }));
  B.island(0, 3.8, 65, 12, 10, stone);                          // z 60..70
  B.checkpoint(0, 3.8, 62.5, 2, { w: 10, d: 4, flag: [-5, 61] });
  // C: turn the crank and a bridge rises out of the clockwork below
  B.capstan(3.6, 3.8, 67, 'crank', { turns: 2.5 });
  B.sign(-3.6, 3.8, 67.6, PI + 0.3, 'sCrank');
  B.gate(0, 3.8 - 0.4 - 5.2, 75, 3, 0.4, 10, { sig: 'crank', value: true, move: [0, 5.2, 0], speed: 3, mat: 'wood' });
  for (const sx of [-1, 1]) B.block(sx * 1.9, -4.6, 75, 0.3, 9, 10, { mat: 'darkwood' });
  B.island(0, 3.8, 85, 12, 10, stone);                          // z 80..90
  B.checkpoint(0, 3.8, 82.5, 3, { w: 10, d: 4, flag: [5, 81] });
  // D: hop onto the clock hands when they point your way and ride them across
  B.spinner(0, 4.0, 98, { axis: [0, 1, 0], arms: 2, len: 6, w: 1.6, th: 0.3, speed: 0.42, sail: 'darkwood' });
  B.island(0, 3.8, 109, 8, 6, stone);                           // z 106..112
  B.spinner(0, 4.0, 120, { axis: [0, 1, 0], arms: 2, len: 6, w: 1.6, th: 0.3, speed: -0.5, phase: 1.2, sail: 'darkwood' });
  for (const z of [98, 120]) B.cyl(0, -6, z, 0.5, 19.6, { mat: 'metal' });
  B.island(0, 3.8, 133, 12, 10, stone);                         // z 128..138
  B.checkpoint(0, 3.8, 130.5, 4, { w: 10, d: 4, flag: [-5, 129] });
  // E: pistons punch across a narrow beam
  B.block(0, 3.4, 149, 2, 0.8, 22, { mat: 'metal' });             // z 138..160
  [[143, -1], [149, 1], [155, -1]].forEach(([z, sx], i) => {
    B.mover(sx * 3.3, 5.4, z, 1.4, 1.6, 2, { path: [[0, 0, 0], [-sx * 3, 0, 0]], speed: 6, wait: 1.4, offset: i * 0.33, mat: 'red' });
    B.block(sx * 4.9, 4.6, z, 1.8, 1.8, 2.4, { mat: 'metal' });
  });
  B.island(0, 3.8, 166, 12, 12, stone);                         // z 160..172
  B.checkpoint(0, 3.8, 163, 5, { w: 10, d: 4, flag: [5, 161.4] });
  // F: moving stairs that run the wrong way, up to the belfry
  [[4.7, 174], [5.6, 178], [6.5, 182]].forEach(([y, z]) => { B.conveyor(0, y, z, 3.2, 4, PI, 2.6); B.block(0, y - 4.2, z, 2.4, 8, 3, { mat: 'stone' }); });   // z 172..184
  B.island(0, 6.5, 190, 12, 12, stone);                         // z 184..196
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.block(sx * 4.6, 9.5, 190 + sz * 4.6, 0.8, 6, 0.8, { mat: 'stone' });
  B.block(0, 12.7, 190, 10.6, 0.5, 10.6, { mat: 'stone' });
  if (!B.replica) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.6, 4.6, 4), B.M.get('roof')); roof.rotation.y = PI / 4; roof.position.set(0, 15.25, 190); roof.castShadow = true; roof.userData.noBatch = true; B.root.add(roof);
    const bell = new THREE.Group(), br = B.M.get('brass'); bell.position.set(0, 12.4, 190); bell.userData.noBatch = true; B.root.add(bell);
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.35 + Math.pow(t, 2.2) * 1.15 + (t > 0.9 ? (t - 0.9) * 2 : 0), -t * 2.1)); }
    const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), new THREE.MeshStandardMaterial({ color: '#d6a243', roughness: 0.3, metalness: 0.8, side: THREE.DoubleSide })); bell.add(cup);
    const clap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), br); clap.position.y = -1.9; bell.add(clap);
    B.anim.push(t => { bell.rotation.x = Math.sin(t * 1.6) * 0.22; });
  }
  B.exit(0, 6.5, 192.6);
  // the great clock tower beside the way (nothing straight ahead: the sky road carries on from the belfry), and the town far below
  if (!B.replica) {
    B.block(-26, 4, 150, 14, 52, 12, { mat: 'stone' });
    clockFace(B, -26, 24, 143.8, 5.6);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(8.6, 12, 4), B.M.get('roof')); spire.rotation.y = PI / 4; spire.position.set(-26, 36, 150); spire.userData.noBatch = true; B.root.add(spire);
    B.block(26, -2, 96, 10, 40, 10, { mat: 'stone' }); clockFace(B, 26, 12, 90.8, 4);
    gear(B, -17, 8, 150, 3); gear(B, -35, 12, 150, 2.4);
    for (const [x, z, k] of [[-30, 40, 0], [32, 80, 1], [-34, 130, 2], [30, 170, 3]]) { B.decoIsland(x, -8, z, 16, 14); for (let i = 0; i < 3; i++) B.house(x - 4 + i * 4, -8, z + (i % 2) * 3 - 1, 3, 2.6, 2.4 + i * 0.4, k + i); }
  }
  B.scenery(0, 100, 110, 16, -14);
}
