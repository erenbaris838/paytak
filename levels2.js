// The puzzle levels (12.0). Each one is built around its own idea and its own shape, so none of them plays like another:
// a temple you explore in three directions, a tower where every jump swaps the colours, a laser lab, teleporter riddles
// and a run that only works on the beat.
import { LEVELS } from './levels.js';
import './puzzles.js';
const PI = Math.PI;

const base = { free: true, puzzle: true, noRoad: true, chain: true };
export const PUZZLE_LEVELS = [
  Object.assign({ id: 'temple', theme: 'jungle', music: 3, build: temple, wx: ['clear', 'clear', 'cloudy'] }, base),
  Object.assign({ id: 'chroma', theme: 'dusk', music: 5, build: chroma, wx: ['clear'] }, base),
  Object.assign({ id: 'laser', theme: 'noon', music: 2, build: laser, wx: ['clear', 'cloudy'] }, base),
  Object.assign({ id: 'portals', theme: 'space', music: 3, build: portals, wx: ['clear'] }, base),
  Object.assign({ id: 'rhythm', theme: 'sunset', music: 1, build: rhythm, wx: ['clear', 'cloudy'] }, base)
];
LEVELS.push(...PUZZLE_LEVELS);

const around = (B, list) => { for (const [x, y, z, w, d] of list) B.decoIsland(x, y, z, w, d); };

/* ---------------- Riddle Temple: three wings, three riddles, one door ---------------- */
function temple(B) {
  B.killY = -22;
  B.island(0, 0, 0, 14, 12, { h: 2 });                                   // z -6..6
  B.checkpoint(0, 0, -1.5, 0, { w: 10, d: 6, hidden: true });
  B.sign(-3.8, 0, 3.6, PI + 0.3, 'pzTemple', { w: 3.6, h: 2 });
  B.tree(-5.6, 0, -4, 1.2); B.tree(5.6, 0, -3.6, 1.1, 'pine'); B.bush(5.4, 0, 2.6, 1); B.lamp(-2, 0, 5.4); B.lamp(2, 0, 5.4);
  B.island(0, 0, 9, 3.4, 6, { h: 0.8, depth: 3, flowers: 0 });           // z 6..12
  // the plaza
  B.island(0, 0, 22, 20, 20, { h: 2.4, depth: 10, flowers: 0.25 });      // x -10..10, z 12..32
  B.checkpoint(0, 0, 15, 1, { w: 8, d: 4, flag: [-4.6, 13.6] });
  for (const x of [-9.2, 9.2]) for (const z of [12.8, 31.2]) { B.cyl(x, 2, z, 0.55, 4, { mat: 'stone' }); B.block(x, 4.25, z, 1.4, 0.5, 1.4, { mat: 'stone' }); }
  B.crystals(0, 0, 27, ['tW', 'tE', 'tN'], { gap: 1.9, colors: [3, 2, 1] });
  // west: over two blinking stones to the chamber of lights
  B.blink(-12.2, 0, 22, 2.2, 2.6, { period: 3.4, on: 0.64 });
  B.blink(-15.4, 0, 22, 2.2, 2.6, { period: 3.4, on: 0.64, phase: 0.5 });
  B.island(-23, 0, 22, 11, 13, { h: 2.4, depth: 8, flowers: 0 , topMat: 'stone' });   // x -28.5..-17.5
  B.lights({ x: -23.4, y: 0, z: 22 }, 3, 2.05, [[0, 0], [1, 2], [2, 1], [0, 2]], 'tW', { reset: [-4.9, 4.4] });
  B.sign(-19, 0, 27.4, PI, 'pzLights', { w: 3.4, h: 1.9 });
  B.tele(-27, 0, 27, [0, 0, 18], { color: '#ffd04d', yaw: 0 });
  // east: the floor that remembers
  B.memoryFloor({ x: 10.3, y: 0, z: 22, yaw: PI / 2 }, 4, 7, 1.7, [[0, 1], [1, 1], [1, 2], [2, 2], [3, 2], [3, 1], [3, 0], [4, 0], [5, 0], [5, 1], [6, 1]], { pad: -1.35 });
  B.sign(8, 0, 27.6, PI + 0.5, 'pzMemory', { w: 3.4, h: 1.9 });
  B.island(26.1, 0, 22, 7.8, 10, { h: 2.4, depth: 8, topMat: 'stone' });             // x 22.2..30
  B.latch(26, 0, 22, 'tE'); B.lamp(29, 0, 18); B.tree(28.4, 0, 25.6, 0.9, 'pine');
  B.tele(28.4, 0, 19.4, [0, 0, 18], { color: '#3fcf86', yaw: 0 });
  // north: the stairs up to the mirror terrace
  [[0.9, 33], [1.8, 34.9], [2.7, 36.8]].forEach(([top, z]) => B.block(0, top / 2, z, 4.2, top, 1.8, { mat: 'stone' }));
  B.island(0, 3, 44.5, 24, 13, { h: 3, depth: 9, topMat: 'stone' });                  // x -12..12, z 38..51
  B.checkpoint(0, 3, 39.6, 2, { w: 8, d: 3, flag: [3.6, 39] });
  B.mirrors({ x: 0, y: 3, z: 45 }, { emitter: [0, -9], dir: [0, 1], receiver: [1, 8], sig: 'tN',
    mirrors: [[0, -4, 1, -1.8, -4], [4, -4, 0, 4, -5.9], [4, 3, 3, 4, 4.9], [1, 3, 2, -0.8, 3]] });
  B.sign(-6.5, 3, 39.6, PI + 0.2, 'pzMirror', { w: 3.4, h: 1.9 });
  // the great door: all three crystals
  for (const s of [-1, 1]) B.block(s * 7.1, 5.5, 50.6, 9.8, 5, 0.8, { mat: 'stone' });
  B.block(0, 7.7, 50.6, 4.4, 0.6, 1, { mat: 'stone' });
  B.gate(0, 3, 50.6, 4.4, 4.4, 0.4, { sig: ['tW', 'tE', 'tN'], style: 'bars', move: [0, 4.5, 0], speed: 2, nograb: true });
  B.island(0, 3, 56, 10, 9.6, { h: 2.4, depth: 8 });
  B.exit(0, 3, 57.5);
  around(B, [[-44, 3, 10, 10, 9], [46, -3, 34, 11, 10], [-40, 8, 58, 9, 9], [34, 10, 66, 9, 8]]);
  B.scenery(0, 28, 70, 24, -5);
}

/* ---------------- Colour Tower: every jump swaps red and blue ---------------- */
function chroma(B) {
  B.killY = -22;
  B.island(0, 0, 0, 12, 12, { h: 2, topMat: 'stoneplain', deco: false });               // z -6..6
  B.checkpoint(0, 0, -1.5, 0, { w: 9, d: 6, hidden: true });
  B.sign(-3.4, 0, 3.6, PI + 0.3, 'pzChroma', { w: 3.6, h: 2 });
  B.lamp(-5, 0, 5); B.lamp(5, 0, 5);
  // A: a straight run to learn the rule
  [8.6, 11.8, 15, 18.2, 21.4].forEach((z, i) => B.chroma(0, 0, z, 2.3, 2.3, (i + 1) % 2));
  B.island(0, 0, 27, 8, 7, { h: 2, topMat: 'stoneplain', deco: false });                // z 23.5..30.5
  B.checkpoint(0, 0, 25.5, 1, { w: 7, d: 3, flag: [3.2, 24.4] });
  // B: one and a half turns up around the tower
  B.cyl(0, 5, 38, 2.8, 24, { mat: 'stoneplain', seg: 28 });
  B.cyl(0, 17.4, 38, 3.3, 0.8, { mat: 'metal', seg: 28 });
  for (let k = 0; k < 15; k++) { const a = -PI / 2 + k * PI / 5; B.chroma(Math.cos(a) * 5.6, 0.75 * (k + 1), 38 + Math.sin(a) * 5.6, 2.1, 2.1, (k + 1) % 2, { yaw: -a }); }
  B.island(6, 11.8, 48.5, 7, 7, { h: 2, depth: 7, topMat: 'stoneplain', deco: false }); // z 45..52
  B.checkpoint(6, 11.8, 48.6, 2, { w: 6, d: 5, flag: [8.6, 46.2] });
  // C: a zig-zag bridge of colours
  [54.2, 57.4, 60.6, 63.8, 67].forEach((z, i) => B.chroma(6 + (i % 2 ? 1.4 : -1.4), 11.8, z, 2, 2, (i + 1) % 2));
  B.island(6, 11.8, 73, 8, 8, { h: 2, depth: 7, topMat: 'stoneplain', deco: false });   // z 69..77
  B.checkpoint(6, 11.8, 71.4, 3, { w: 7, d: 4, flag: [9, 70] });
  // D: colours and the beat together
  B.blink(6, 12.6, 79.6, 2.2, 2.2, { period: 3, on: 0.66, color: '#a67cff' });
  B.chroma(6, 13.4, 83, 2.2, 2.2, 0);
  B.blink(6, 14.2, 86.4, 2.2, 2.2, { period: 3, on: 0.66, phase: 0.5, color: '#a67cff' });
  B.chroma(6, 15, 89.8, 2.2, 2.2, 0);
  B.island(6, 15.6, 96, 10, 9, { h: 2.4, depth: 9 });                                   // z 91.5..100.5
  B.exit(6, 15.6, 97.4);
  B.balloon(2, 15.6, 94, '#ff5f57'); B.balloon(10, 15.6, 94, '#3d8bff');
  around(B, [[-34, -3, 20, 10, 9], [36, 4, 30, 11, 10], [-32, 10, 70, 9, 9], [40, 14, 90, 9, 8]]);
  B.scenery(3, 45, 70, 22, -8);
}

/* ---------------- Laser Lab: jump them, time them, block them ---------------- */
function laser(B) {
  B.killY = -20;
  const lab = { h: 1.6, depth: 5, topMat: 'stoneplain', deco: false };
  const walls = (z0, z1, hw) => { for (const s of [-1, 1]) { B.block(s * (hw + 0.2), 0.6, (z0 + z1) / 2, 0.4, 1.2, z1 - z0, { mat: 'metal' }); B.glass(s * (hw + 0.2), 1.2, (z0 + z1) / 2, 0.4, 2.6, z1 - z0); } };
  const pair = (z, hw, o) => { B.laser([-hw, 0.6, z], [hw, 0.6, z], o); B.laser([-hw, 1.6, z], [hw, 1.6, z], o); };
  B.island(0, 0, 0, 10, 10, lab);                                          // z -5..5
  B.checkpoint(0, 0, -1, 0, { w: 8, d: 6, hidden: true });
  B.sign(-3, 0, 2.8, PI + 0.35, 'pzLaser', { w: 3.4, h: 1.9 });
  // 1: low beams sweeping up and down the corridor
  B.island(0, 0, 17, 6.4, 24, lab); walls(6, 29, 3.2);                     // z 5..29
  [10.5, 17, 23.5].forEach((z, i) => B.laser([-3, 0.35, z], [3, 0.35, z], { move: [0, 0, 2.3], period: 3.4 - i * 0.3, phase: i * 0.31 }));
  // 2: a wall of light: push the tall block into it and walk through its shadow
  B.island(0, 0, 37, 8.6, 16, lab); walls(29, 45, 4.3);                    // z 29..45
  B.checkpoint(0, 0, 31, 1, { w: 8, d: 3, flag: [3.6, 30.2] });
  pair(39, 3.9); B.shieldBlock(2.2, 0, 34, { d: 1.8, density: 8 });
  B.block(2.2, 0.14, 40.75, 1.3, 0.28, 0.4, { mat: 'metal' });             // a kerb that stops the block inside the beams
  B.sign(-3, 0, 32.4, PI + 0.3, 'pzShield', { w: 3, h: 1.6 });
  // 3: the button opens the gate and puts out its guard beams, but someone or something has to stay on it
  B.island(0, 0, 54, 8.6, 18, lab); walls(45, 63, 4.3);                    // z 45..63
  B.checkpoint(0, 0, 46.6, 2, { w: 8, d: 3, flag: [-3.6, 45.8] });
  B.button(2.9, 0, 48.6, 'lzb', { color: '#ffb347' });
  B.crate(-3, 0, 58, 1);
  B.laser([0, 0.35, 50.5], [0, 0.35, 56.5], { move: [3.2, 0, 0], period: 3.6 });
  pair(60.4, 3.9, { off: 'lzb' });
  for (const s of [-1, 1]) B.block(s * 3.3, 2.2, 62.4, 2.4, 4.4, 0.6, { mat: 'metal' });
  B.block(0, 4.65, 62.4, 4.4, 0.5, 0.8, { mat: 'metal' });
  B.gate(0, 0, 62.4, 4.2, 4.4, 0.3, { sig: 'lzb', style: 'bars', move: [0, 4.5, 0], speed: 2.6, nograb: true });
  // 4: blinking walls
  B.island(0, 0, 76, 6.4, 26, lab); walls(63, 89, 3.2);                    // z 63..89
  B.checkpoint(0, 0, 65, 3, { w: 6, d: 2.6, flag: [-2.8, 64] });
  [69.5, 74.5, 79.5, 84.5].forEach((z, i) => pair(z, 3, { blink: { period: 2.8 - (i % 2) * 0.3, on: 0.56, phase: i * 0.27 } }));
  B.checkpoint(0, 0, 87.6, 4, { w: 6, d: 2.4, flag: [2.8, 87] });
  // 5: the belt that runs the wrong way, with beams to hop over
  B.conveyor(0, 0, 97, 4, 16, PI, 1.7); walls(89, 105, 2.1);               // z 89..105
  [94, 101].forEach((z, i) => B.laser([-2, 0.35, z], [2, 0.35, z], { move: [0, 0, 1.8], period: 2.8, phase: i * 0.5 }));
  B.island(0, 0, 111, 10, 10, { h: 2.4, depth: 8 });                       // z 106..116
  B.exit(0, 0, 112.5); B.balloon(-3.6, 0, 108, '#3fcf86'); B.balloon(3.6, 0, 108, '#ffd04d');
  around(B, [[-30, -2, 18, 10, 9], [30, 3, 46, 11, 10], [-28, 5, 80, 9, 9], [28, -3, 104, 9, 8]]);
  B.scenery(0, 55, 80, 22, -6);
}

/* ---------------- Teleporter Riddles: read the clue, pick the door ---------------- */
function portals(B) {
  B.killY = -18;
  const hub = (x, z, s = 18) => B.island(x, 0, z, s, s, { h: 2.4, depth: 9, flowers: 0.3 });
  const door = (x, z, to, color) => B.tele(x, 0, z, to, { color, yaw: 0 });
  // where wrong doors lead: a small run back over falling stones to a door that returns you
  const penalty = (x, z, home) => {
    B.island(x, 0, z - 8, 7, 6, { h: 1.6, topMat: 'stoneplain', deco: false });
    [[0.8, -2.8], [-0.8, 0.2], [0.8, 3.2], [-0.6, 6.2]].forEach(([dx, dz]) => B.crumble(x + dx, 0, z + dz, 2.1, 2.1, { delay: 0.6 }));
    B.island(x, 0, z + 11, 7, 6, { h: 1.6, topMat: 'stoneplain', deco: false });
    door(x, z + 12, home, '#f4f1ea');
  };
  const RED = '#ff5f57', BLUE = '#3d8bff', GREEN = '#3fcf86', YEL = '#ffd04d';
  // 1: which colour appears only once?
  hub(0, 0); B.checkpoint(0, 0, -3, 0, { w: 14, d: 8, hidden: true });
  B.sign(-4.6, 0, -2, PI + 0.35, 'pzPortal1', { w: 3.6, h: 2 });
  B.orbs([[-8, 4.5, -7, 0], [8, 3.6, -6, 2], [-3.5, 6, 9.5, 1], [7, 5, 8, 0], [-8.5, 3.2, 3, 2]]);
  door(-5.6, 6, [-34, 0, -8], RED); door(0, 7, [0, 0, 36], BLUE); door(5.6, 6, [-34, 0, -8], GREEN);
  penalty(-34, 0, [0, 0, -3]);
  // 2: which colour is there most of?
  hub(0, 40); B.checkpoint(0, 0, 36, 1, { w: 16, d: 9, flag: [-7.6, 33] });
  B.sign(-4.6, 0, 37, PI + 0.35, 'pzPortal2', { w: 3.6, h: 2 });
  B.orbs([[-8, 4, 32, 3], [8, 5.2, 33, 0], [-9, 6, 44, 1], [9, 3.4, 45, 3], [-4, 7, 50, 0], [3, 4.2, 50.5, 3], [7, 6.4, 40, 1], [-7.5, 3, 38, 3], [0, 8, 30, 0], [4.5, 7.2, 46, 1]]);
  door(-5.6, 46, [-34, 0, 32], RED); door(0, 47, [-34, 0, 32], BLUE); door(5.6, 46, [36, 0, 36], YEL);
  penalty(-34, 40, [0, 0, 36]);
  // 3: the key on the far ledge opens the door's cage
  hub(40, 40); B.checkpoint(40, 0, 36, 2, { w: 12, d: 9, flag: [32.6, 33] });
  B.sign(35.4, 0, 37, PI + 0.35, 'pzKey', { w: 3.6, h: 2 });
  B.drum(52.6, 0, 40, 0.9, 6, 1.5, PI / 2);                                // x 49.6..55.6
  B.blink(57.4, 0.8, 40, 2.2, 2.2, { period: 3.2, on: 0.65 });
  B.blink(60.6, 1.6, 40, 2.2, 2.2, { period: 3.2, on: 0.65, phase: 0.5 });
  B.island(65, 2.4, 40, 5.4, 6, { h: 1.6, depth: 5, topMat: 'stoneplain', deco: false });   // x 62.3..67.7
  B.block(65.6, 2.7, 40.6, 0.7, 0.6, 1.1, { mat: 'stone' });               // the key waits on a plinth, at hand height
  const key = B.keyItem(65.6, 3.0, 40.6);
  B.tele(64.6, 2.4, 38, [40, 0, 37], { color: '#f4f1ea', yaw: 0 });
  B.keyLock(40, 0, 43.4, key, 'pk');
  for (const s of [-1, 1]) B.block(40 + s * 2.4, 1.8, 47, 1.2, 3.6, 3.4, { mat: 'stone' });
  B.block(40, 1.8, 48.9, 6, 3.6, 0.5, { mat: 'stone' }); B.block(40, 3.85, 47, 6, 0.5, 4.3, { mat: 'stone' });
  B.gate(40, 0, 45.5, 3.6, 3.6, 0.3, { sig: 'pk', style: 'bars', move: [0, 3.65, 0], speed: 2, nograb: true });
  door(40, 47.4, [0, 0, 80], '#a67cff');
  // 4: count the pine trees on this island
  hub(0, 84, 20); B.checkpoint(0, 0, 78, 3, { w: 16, d: 8, flag: [-8.6, 76] });
  B.sign(-4.6, 0, 79, PI + 0.35, 'pzPortal3', { w: 3.6, h: 2 });
  for (const [x, z, s] of [[-8, 82, 1.2], [8.4, 79, 1], [6.5, 93, 0.9], [-2.6, 92.8, 0.8]]) B.tree(x, 0, z, s, 'pine');
  for (const [x, z, s] of [[8.6, 88, 1], [-8.4, 90, 0.9], [3, 93.2, 0.7]]) B.tree(x, 0, z, s);
  B.bush(-6, 0, 86, 1.1); B.bush(5, 0, 76.6, 0.9);
  [[-6, '3'], [-2, '4'], [2, '5'], [6, '7']].forEach(([x, n]) => {
    door(x, 88.4, n === '4' ? [0, 0, 112] : [-34, 0, 76], '#a67cff');
    B.sign(x, 0, 90.2, PI, n, { w: 1.1, h: 0.9 });
  });
  penalty(-34, 84, [0, 0, 80]);
  B.island(0, 0, 114, 11, 11, { h: 2.4, depth: 8 }); B.exit(0, 0, 116);
  around(B, [[-60, 2, 20, 10, 9], [78, -3, 14, 11, 10], [30, 6, 110, 9, 9], [-58, 8, 100, 9, 8]]);
  B.scenery(5, 55, 95, 20, -10);
}

/* ---------------- Rhythm Abyss: beat, gusts and rolling logs ---------------- */
function rhythm(B) {
  B.killY = -20;
  B.island(0, 0, 0, 12, 12, { h: 2 });                                     // z -6..6
  B.checkpoint(0, 0, -1.5, 0, { w: 9, d: 6, hidden: true });
  B.sign(-3.4, 0, 3.6, PI + 0.3, 'pzRhythm', { w: 3.6, h: 2 });
  B.tree(-4.6, 0, -4, 1, 'pine'); B.tree(4.8, 0, -4.4, 1.1); B.lamp(-4, 0, 5); B.lamp(4, 0, 5);
  // A: stepping on the beat
  [0, 1.5, 0, -1.5, 0, 1.5].forEach((x, i) => B.blink(x, 0.4 * (i + 1), 8.8 + i * 3.4, 2.2, 2.2, { period: 3, on: 0.62, phase: (i % 2) * 0.5, color: i % 2 ? '#3d8bff' : '#ffd04d' }));
  B.island(0, 2.8, 33.5, 9, 8, { h: 2, depth: 7 });                        // z 29.5..37.5
  B.checkpoint(0, 2.8, 31.8, 1, { w: 7, d: 3.4, flag: [3.6, 30.6] });
  // B: a narrow beam in a gusting wind, with walls to hide behind
  B.block(0, 2.4, 49.5, 1.5, 0.8, 24, { mat: 'wood' });                    // z 37.5..61.5
  B.wind({ x: 0, y: 2.8, z: 49.5 }, [-12.5, 12.5, -5, 5], 1, { period: 3.6, on: 0.45 });
  for (const z of [41.5, 46.5, 51.5, 56.5]) { B.block(-1.25, 3.8, z, 0.4, 2, 1.8, { mat: 'stone' }); B.block(-1.25, -1.2, z, 0.3, 8, 0.3, { mat: 'darkwood' }); B.block(-0.95, 2.5, z, 0.5, 0.3, 0.4, { mat: 'darkwood' }); }
  B.island(0, 2.8, 66, 9, 9, { h: 2, depth: 7 });                          // z 61.5..70.5
  B.checkpoint(0, 2.8, 64, 2, { w: 7, d: 3.6, flag: [-3.6, 62.6] });
  // C: three rolling logs, each turning the other way
  B.drum(0, 2.8, 74.2, 0.95, 6, 1.5); B.drum(0, 2.8, 81.5, 0.95, 6, -1.9); B.drum(0, 2.8, 88.8, 0.95, 6, 2.2);   // z 71.2..91.8
  B.island(0, 2.8, 97, 9, 9, { h: 2, depth: 7 });                          // z 92.5..101.5
  B.checkpoint(0, 2.8, 95, 3, { w: 7, d: 3.6, flag: [3.6, 93.6] });
  // D: up on the beat while the wind tries to take you
  [3.6, 4.4, 5.2, 6].forEach((top, i) => B.blink(i % 2 ? -0.8 : 0.8, top, 103.6 + i * 3.4, 2.4, 2.4, { period: 3.4, on: 0.7, phase: (4 - i) % 4 * 0.25, color: '#ff8fc8' }));   // a wave: follow it
  B.wind({ x: 0, y: 3, z: 108.7 }, [-7, 7, -5, 5], -1, { period: 4.2, on: 0.32, speed: 3.6 });
  B.island(0, 6.6, 121, 10, 10, { h: 2.4, depth: 9 });                     // z 116..126
  B.exit(0, 6.6, 122.5); B.balloon(-3.6, 6.6, 118, '#ff8fc8'); B.balloon(3.6, 6.6, 118, '#ffd04d');
  around(B, [[-30, -2, 22, 10, 9], [30, 5, 48, 11, 10], [-28, 8, 86, 9, 9], [28, 0, 112, 9, 8]]);
  B.scenery(0, 62, 82, 22, -8);
}
