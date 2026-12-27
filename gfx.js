import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SH, SHADOW_TEX, WIND, WET, SNOWC, weatherize, uberize, paintAtlas, refine, FINE, mergeUber, mergedMat } from './shade.js';
import { path, bent } from './bend.js';
import { Post } from './post.js';
import { glowOff } from './glow.js';
import { Sky, DOME_FS } from './sky.js';
import { isBeast, furOf, irisOf, FURC } from './beasts.js';
import { FITTED, fitted } from './hats.js';
import { loadHumans, humanRenderer, HUM } from './human.js';
import { Person, GAITK, KINDS, STUFFS, HEADK, FACEK, LONGHAIR, BUILDS, PANTS, SHOEK, HAIR, SKINS, HAIRC, IRIS, PANTC, CLOTHES, detail, warpY, dimOf } from './people.js';

export { loadHumans, HUM, THREE, WIND, WET, SNOWC, weatherize, GAITK, isBeast, furOf, irisOf, FURC, detail, dimOf, FACEK, LONGHAIR, KINDS, STUFFS, HEADK, BUILDS, PANTS, SHOEK, HAIR, SKINS, HAIRC, IRIS, PANTC, CLOTHES };
const V3 = THREE.Vector3;
const noise = new SimplexNoise({ random: mulberry(7) });
// up to 4 player positions (grass bends away from feet)
export const FEET = { value: [new THREE.Vector4(0, -999, 0, 0), new THREE.Vector4(0, -999, 0, 0), new THREE.Vector4(0, -999, 0, 0), new THREE.Vector4(0, -999, 0, 0)] };
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------------- themes ---------------- */
const DUST_LIT = { attic: 0.60, kitchen: 0.62, parlor: 0.5, nursery: 0.36, hearth: 0.8, room: 0.86, museum: 0.5, space: 0.62, storm: 0.7, dusk: 0.85 };
export const THEMES = {
  morning: { top: '#3f8fe0', horizon: '#cfe6f5', bottom: '#eaf4fb', sun: '#ffe9c4', sunDir: [0.5, 0.55, 0.42], sunInt: 3.5, hemiSky: '#cfe4ff', hemiGround: '#b7c99a', hemiInt: 1.15, fog: '#cfe3f2', fogNear: 60, fogFar: 420, grass: '#a5cf62', grass2: '#7fb653', dirt: '#c99f74', rock: '#d6c3a8', rock2: '#a48d76', cloud: '#fffaf2', cloudShade: '#a9c0dc', env: 0.5, exposure: 1.0, lamps: 0, grade: { sat: 0.99, con: 0.18 } },
  noon: { top: '#2f86dd', horizon: '#d2e8f4', bottom: '#f3efe2', sun: '#fff0d2', sunDir: [-0.38, 0.74, 0.34], sunInt: 3.7, hemiSky: '#d2e8ff', hemiGround: '#d0b987', hemiInt: 1.1, fog: '#d3e6f1', fogNear: 60, fogFar: 420, grass: '#b9d062', grass2: '#93b84f', dirt: '#d3a878', rock: '#e0c6a0', rock2: '#b0916d', cloud: '#fffdf8', cloudShade: '#b3c6dc', env: 0.5, exposure: 1.0, lamps: 0, grade: { sat: 0.99, con: 0.20 } },
  title: { top: '#3f7fe0', horizon: '#ffdcb8', bottom: '#ffe6cc', sun: '#ffd8a4', sunDir: [-0.7, 0.42, 0.58], sunInt: 3.5, hemiSky: '#c4d8ff', hemiGround: '#b09a80', hemiInt: 1.15, fog: '#f3dcc8', fogNear: 55, fogFar: 420, grass: '#8cc44e', grass2: '#6dae46', dirt: '#c08d5d', rock: '#cbb09a', rock2: '#93827a', cloud: '#fff2e2', cloudShade: '#a9b0dc', env: 0.5, exposure: 1.02, lamps: 0.2, shafts: 0.6, grade: { sat: 1.03, con: 0.16, hi: [0.022, 0.006, -0.014], lo: [0.0, 0.0, 0.016] } },
  // a room with something very hot on its floor
  hearth: { top: '#4f8fe6', horizon: '#dff0ff', bottom: '#f3efe6', sun: '#fff0cf', sunDir: [0.42, 0.74, -0.52], sunInt: 3.6, hemiSky: '#e6e4ee', hemiGround: '#e8a47c', hemiInt: 1.25, fog: '#f3dccb', fogNear: 90, fogFar: 520, grass: '#8cc44e', grass2: '#6dae46', dirt: '#c08d5d', rock: '#cbb09a', rock2: '#93827a', cloud: '#ffffff', cloudShade: '#a9c1e6', env: 0.5, exposure: 1.0, lamps: 0.3, shafts: 0.5, grade: { sat: 1.06, con: 0.18, hi: [0.014, 0.004, -0.012], lo: [0.012, 0.0, -0.004] } },
  // under the roof, late in the afternoon: one round window, a few in the roof, and dust in every ray of light
  attic: { top: '#4f7fc4', horizon: '#ffd7a0', bottom: '#f6dcb4', sun: '#ffd29a', sunDir: [0.22, 0.46, 0.86], sunInt: 10, hemiSky: '#a9bfe6', hemiGround: '#8b7468', hemiInt: 0.80, fog: '#6f6560', fogNear: 70, fogFar: 460, grass: '#8cc44e', grass2: '#6dae46', dirt: '#c08d5d', rock: '#cbb09a', rock2: '#93827a', cloud: '#fff1dc', cloudShade: '#d9a98a', env: 0.30, exposure: 1.12, lamps: 1, shafts: 0.62, grade: { sat: 1.02, con: 0.20, hi: [0.014, 0.005, -0.012], lo: [-0.006, 0.000, 0.016] } },
  // a kitchen in the evening: blue behind the window, and a warm lamp that hangs from the ceiling (its light is the sun of this place)
  kitchen: { top: '#0f1a4a', horizon: '#5b74b8', bottom: '#33406e', sun: '#ffe6c4', sunDir: [0.24, 0.80, 0.56], sunInt: 3.3, hemiSky: '#f6e6d8', hemiGround: '#a07a62', hemiInt: 0.80, fog: '#4a3f48', fogNear: 80, fogFar: 520, grass: '#5f8a5a', grass2: '#4a7050', dirt: '#8a6a50', rock: '#a08a80', rock2: '#7a6a6a', cloud: '#7f8cc0', cloudShade: '#3a4478', stars: 0.8, refl: ['#d9b98c', '#e8d2ae', '#7a4430', '#ffe2b0', '#6f8ce0'], env: 0.30, exposure: 1.06, lamps: 1, shafts: 0, grade: { sat: 1.05, con: 0.18, hi: [0.016, 0.005, -0.014], lo: [-0.004, 0.000, 0.014] } },
  // a sitting room in the evening: lamps, and the last light in the window
  parlor: { top: '#2a3a78', horizon: '#ff9a62', bottom: '#8a5a58', sun: '#ffb27a', sunDir: [0.30, 0.36, 0.88], sunInt: 3.4, hemiSky: '#c9b4c8', hemiGround: '#8a6450', hemiInt: 0.72, fog: '#4a3438', fogNear: 110, fogFar: 640, grass: '#5f8a5a', grass2: '#4a7050', dirt: '#8a6a50', rock: '#a08a80', rock2: '#7a6a6a', cloud: '#ffc6a0', cloudShade: '#8a5a80', stars: 0.3, refl: ['#b89468', '#d8c4a4', '#6a4430', '#ffd9a0', '#ff9a62'], env: 0.26, exposure: 1.06, lamps: 1, shafts: 0, grade: { sat: 1.06, con: 0.18, hi: [0.018, 0.006, -0.016], lo: [-0.004, 0.0, 0.014] } },
  // a room at night: the moon in the window, everything else comes from lamps
  nursery: { top: '#0a1338', horizon: '#46589c', bottom: '#232c5c', sun: '#b9ccff', sunDir: [0.20, 0.62, 0.76], sunInt: 2.6, hemiSky: '#8fa2dc', hemiGround: '#6a5866', hemiInt: 0.62, fog: '#262b50', fogNear: 90, fogFar: 620, grass: '#3f5f4a', grass2: '#345040', dirt: '#6a5648', rock: '#7a7484', rock2: '#5a5468', cloud: '#6f7cb4', cloudShade: '#2c3566', stars: 1, refl: ['#8a93b8', '#9aa3c8', '#5a4438', '#ffd9a0', '#7f9cf0'], env: 0.20, exposure: 1.08, lamps: 1, shafts: 0, grade: { sat: 1.06, con: 0.18, hi: [0.016, 0.006, -0.012], lo: [-0.004, 0.0, 0.018] } },
  room: { top: '#4f8fe6', horizon: '#dff0ff', bottom: '#f3efe6', sun: '#fff0cf', sunDir: [0.42, 0.74, -0.52], sunInt: 3.5, hemiSky: '#dbe8ff', hemiGround: '#c9b196', hemiInt: 1.3, fog: '#e6f0fb', fogNear: 70, fogFar: 460, grass: '#8cc44e', grass2: '#6dae46', dirt: '#c08d5d', rock: '#cbb09a', rock2: '#93827a', cloud: '#ffffff', cloudShade: '#a9c1e6', env: 0.55, exposure: 1.0, lamps: 0.3, shafts: 0.35, grade: { sat: 1.05, con: 0.16, hi: [0.012, 0.004, -0.01], lo: [0.0, 0.0, 0.01] } },
  // late afternoon by the sea: long shadows, warm walls, a deep sky
  bay: { top: '#1f6fd0', horizon: '#cfe4f2', bottom: '#e9e6da', sun: '#ffe2b4', sunDir: [-0.62, 0.52, 0.42], sunInt: 5.6, hemiSky: '#d3dce6', hemiGround: '#b8a78f', hemiInt: 0.80, envGrey: 0.55, fog: '#d4dee6', fogNear: 120, fogFar: 1100, grass: '#66803f', grass2: '#4f6a33', dirt: '#b08a62', rock: '#c6ab92', rock2: '#8d776a', cloud: '#fff2e0', cloudShade: '#a9b0d4', env: 0.46, exposure: 1.0, lamps: 0.2, shafts: 0.35, sea: true, night: { col: { top: '#060b1e', horizon: '#2a2a4a', bottom: '#141428', sun: '#a4b8f0', fog: '#1f2138', hemiSky: '#7480ac', hemiGround: '#4a4046' }, int: [0.80, 0.70, 1.42, 0.55], fog: [0.3, 0.25] }, grade: { film: 1, filmP: [1.45, 1.36, 1.5], sat: 1.0, con: 0.10, hi: [0.014, 0.004, -0.008], lo: [0.0, 0.001, 0.004], bloom: 0.38 } },
  sunset: { top: '#5a6fc0', horizon: '#ffc79a', bottom: '#ffd9ba', sun: '#ffbd80', sunDir: [-0.62, 0.3, 0.6], sunInt: 3.6, hemiSky: '#e8c4d8', hemiGround: '#a07f86', hemiInt: 1.15, fog: '#f3c8ab', fogNear: 50, fogFar: 380, grass: '#b7c25f', grass2: '#8fae5b', dirt: '#c08d6d', rock: '#d3a996', rock2: '#93727a', cloud: '#ffe3c6', cloudShade: '#b18fb0', env: 0.48, exposure: 1.02, lamps: 0.4, shafts: 0.8, grade: { sat: 1.01, con: 0.18, hi: [0.03, 0.008, -0.02], lo: [0.008, -0.002, 0.018] } },
  storm: { top: '#33415f', horizon: '#8a97ab', bottom: '#9da9b8', sun: '#dfe6f0', sunDir: [0.35, 0.72, 0.4], sunInt: 1.9, hemiSky: '#b4c2d8', hemiGround: '#6d7a6c', hemiInt: 1.25, fog: '#8794a8', fogNear: 45, fogFar: 300, grass: '#8bb069', grass2: '#6d9658', dirt: '#8f7966', rock: '#a29e9b', rock2: '#6f6b70', cloud: '#c3ccd9', cloudShade: '#5d6980', env: 0.45, exposure: 1.08, lamps: 0.7, shafts: 0.15 },
  wild: { top: '#3a7fc6', horizon: '#c8dbe6', bottom: '#d3dee6', sun: '#ffefd0', sunDir: [-0.45, 0.62, 0.4], sunInt: 3.4, hemiSky: '#cfe2f4', hemiGround: '#8a8064', hemiInt: 1.1, fog: '#c0d1dd', fogNear: 70, fogFar: 520, grass: '#6f9440', grass2: '#567a33', dirt: '#7e6a4e', rock: '#98938d', rock2: '#6b6862', cloud: '#fffdf8', cloudShade: '#aebfd4', env: 0.5, exposure: 1.0, lamps: 0, sea: true },
  island: { top: '#2a83dd', horizon: '#c9e6f5', bottom: '#d9eefa', sun: '#fff0d0', sunDir: [-0.42, 0.7, 0.36], sunInt: 3.6, hemiSky: '#d2e9ff', hemiGround: '#c6bb92', hemiInt: 1.1, fog: '#cde5f3', fogNear: 150, fogFar: 860, grass: '#a0cb60', grass2: '#7fb450', dirt: '#d3a878', rock: '#d6c0a0', rock2: '#a58d72', cloud: '#fffdf8', cloudShade: '#b3c6dc', env: 0.5, exposure: 1.0, lamps: 0, sea: true },
  jungle: { top: '#4a96cf', horizon: '#ece4bd', bottom: '#e6e6c8', sun: '#ffe3ae', sunDir: [0.42, 0.56, -0.5], sunInt: 3.5, hemiSky: '#cfe8d8', hemiGround: '#8aa35e', hemiInt: 1.15, fog: '#d8e4c4', fogNear: 45, fogFar: 340, grass: '#83bb55', grass2: '#5f9c47', dirt: '#9c7650', rock: '#b3a689', rock2: '#7f7560', cloud: '#fffaf0', cloudShade: '#a8c4b8', env: 0.5, exposure: 1.0, lamps: 0.2, shafts: 0.9 },
  // a museum after closing time: moonlight through high windows, warm little lamps
  museum: { top: '#0b1236', horizon: '#3a4486', bottom: '#2a2f62', sun: '#c9d8ff', sunDir: [0.62, 0.5, -0.28], sunInt: 3.4, hemiSky: '#a9b6f4', hemiGround: '#7d6f8c', hemiInt: 1.75, fog: '#39407a', fogNear: 60, fogFar: 420, grass: '#6f9a86', grass2: '#547a78', dirt: '#85838d', rock: '#a5a6c4', rock2: '#6a6b8c', cloud: '#8f96cc', cloudShade: '#4a4f88', env: 0.5, exposure: 1.18, lamps: 1, stars: 1.6, clouds: 0.5, shafts: 0.4, grade: { sat: 1.04, con: 0.12, hi: [0.02, 0.008, -0.006], lo: [0.0, 0.002, 0.03] } },
  space: { top: '#03040d', horizon: '#1b2044', bottom: '#2a2650', sun: '#ffffff', sunDir: [0.42, 0.58, 0.48], sunInt: 3.2, hemiSky: '#9aa0d0', hemiGround: '#44444f', hemiInt: 0.85, fog: '#1b2044', fogNear: 140, fogFar: 640, grass: '#b4b4c0', grass2: '#94949f', dirt: '#85838d', rock: '#bebcc9', rock2: '#72707c', cloud: '#8f8fc0', cloudShade: '#3c3c68', env: 0.35, exposure: 1.08, lamps: 1, stars: 1.8, clouds: 0, shafts: 0.1 },
  winter: { top: '#4f8fd2', horizon: '#dcebf6', bottom: '#eef5fb', sun: '#fff0dc', sunDir: [0.48, 0.44, 0.46], sunInt: 3.0, hemiSky: '#d6e8ff', hemiGround: '#cfdcec', hemiInt: 1.15, fog: '#dbe9f4', fogNear: 45, fogFar: 340, grass: '#f1f6fb', grass2: '#dbe7f2', dirt: '#a9b5c4', rock: '#c3ccd6', rock2: '#8c98a6', cloud: '#ffffff', cloudShade: '#b4c8e0', env: 0.55, exposure: 0.9, lamps: 0.35, grade: { sat: 0.95, con: 0.18, lo: [-0.008, 0, 0.022] } },
  dusk: { top: '#26337a', horizon: '#b795cf', bottom: '#e6b9cf', sun: '#ffc9a0', sunDir: [0.55, 0.26, -0.65], sunInt: 2.5, hemiSky: '#a9aeea', hemiGround: '#7a6488', hemiInt: 1.15, fog: '#a894c8', fogNear: 45, fogFar: 360, grass: '#84bd7c', grass2: '#64a273', dirt: '#9c7a78', rock: '#b09db8', rock2: '#716185', cloud: '#ffd9e0', cloudShade: '#7f74b4', env: 0.45, exposure: 1.12, lamps: 1, stars: 1, clouds: 0.75, shafts: 0.7, grade: { sat: 1.01, con: 0.16, hi: [0.022, 0.002, 0.004], lo: [0.004, -0.004, 0.028] } }
};

/* ---------------- procedural textures ---------------- */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function grain(g, w, h, a, seed) { const r = mulberry(seed || 3); const im = g.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * a; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0); }
const TEX = {};
export function tex(name) {
  if (TEX[name]) return TEX[name];
  let t;
  if (name === 'fur') t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); const r = mulberry(23); g.lineCap = 'round'; for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, a = 1.2 + (r() - 0.5) * 0.9, l = 6 + r() * 12, v = 120 + Math.floor(r() * 135); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1.2 + r() * 1.6; for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } } }, 1);
  if (name === 'plaster') t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h); const r = mulberry(17); for (let i = 0; i < 1400; i++) { const v = 205 + Math.floor(r() * 50); g.fillStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.3})`; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 5, 0, 6.28); g.fill(); } grain(g, w, h, 18, 5); }, 1);
  if (name === 'leaves') t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#5d6b55'; g.fillRect(0, 0, w, h); const r = mulberry(41);
    for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, l = 7 + r() * 9, v = 150 + Math.floor(r() * 105);
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.fillStyle = `rgb(${v - 18},${v},${v - 30})`; g.beginPath(); g.ellipse(0, 0, l, l * 0.42, 0, 0, 6.28); g.fill(); g.strokeStyle = 'rgba(40,50,30,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); } }
  }, 1);
  if (name === 'crate') t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c98f55'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#c48a50' : '#cf965c'; g.fillRect(0, i * 64, w, 64); g.fillStyle = 'rgba(80,45,20,.35)'; g.fillRect(0, i * 64, w, 3); }
    const r = mulberry(11); g.strokeStyle = 'rgba(110,65,30,.25)'; g.lineWidth = 1.5; for (let i = 0; i < 40; i++) { const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 8, w * 0.7, y + (r() - 0.5) * 8, w, y); g.stroke(); }
    g.fillStyle = '#9a6234'; g.fillRect(0, 0, w, 26); g.fillRect(0, h - 26, w, 26); g.fillRect(0, 0, 26, h); g.fillRect(w - 26, 0, 26, h);
    g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); g.fillRect(-w * 0.7, -12, w * 1.4, 24); g.restore();
    g.fillStyle = '#6d4322'; for (const [x, y] of [[13, 13], [w - 13, 13], [13, h - 13], [w - 13, h - 13]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    grain(g, w, h, 18, 5);
  });
  else if (name === 'wood') t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b98252'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { g.fillStyle = ['#b98252', '#c08a58', '#b27b4c', '#bd8554'][i % 4]; g.fillRect(0, i * 32, w, 32); g.fillStyle = 'rgba(70,40,20,.4)'; g.fillRect(0, i * 32, w, 2); }
    const r = mulberry(21); g.strokeStyle = 'rgba(100,60,30,.22)'; for (let i = 0; i < 60; i++) { const y = r() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (r() - 0.5) * 6); g.stroke(); }
    grain(g, w, h, 14, 9);
  }, true);
  else if (name === 'stone') t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b8b3ac'; g.fillRect(0, 0, w, h); const r = mulberry(31);
    for (let row = 0; row < 8; row++) { const off = row % 2 ? 32 : 0; for (let c = -1; c < 5; c++) { const x = c * 64 + off, y = row * 32; const v = 165 + r() * 35 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(x + 2, y + 2, 60, 28); } }
    grain(g, w, h, 16, 13);
  }, true);
  else if (name === 'roof') t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#c4553f'; g.fillRect(0, 0, w, h);
    for (let row = 0; row < 8; row++) for (let c = 0; c < 8; c++) { g.fillStyle = (row + c) % 2 ? '#b84c37' : '#cd5f47'; g.beginPath(); g.arc(c * 16 + (row % 2 ? 8 : 0), row * 16 + 16, 9, Math.PI, 0); g.fill(); }
    grain(g, w, h, 12, 17);
  }, true);
  else if (name === 'metal') t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#8d97a3'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(40,50,60,.35)'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#5e6873'; for (const [x, y] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    grain(g, w, h, 10, 19);
  }, true);
  else if (name === 'grass') t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#e9f5df'; g.fillRect(0, 0, w, h); const r = mulberry(51);
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, rr = 20 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); const v = r() > 0.5 ? 'rgba(255,255,235,0.35)' : 'rgba(150,185,140,0.32)'; gr.addColorStop(0, v); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.save(); g.translate(ox, oy); g.fillRect(x - rr, y - rr, rr * 2, rr * 2); g.restore(); } }
    g.lineCap = 'round';
    for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, l = 4 + r() * 7, a = -Math.PI / 2 + (r() - 0.5) * 0.9; g.strokeStyle = r() > 0.5 ? 'rgba(255,255,240,0.28)' : 'rgba(90,130,80,0.22)'; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    grain(g, w, h, 10, 23);
  }, true);
  else if (name === 'dirt') t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d8c3a8'; g.fillRect(0, 0, w, h); const r = mulberry(61);
    for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,240,220,0.25)' : 'rgba(110,80,50,0.18)'; g.fillRect(0, r() * h, w, 3 + r() * 10); }
    for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(90,70,50,0.25)'; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 5, 1.5 + r() * 3, 0, 0, 7); g.fill(); }
    grain(g, w, h, 16, 29);
  }, true);
  else if (name === 'hay') t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#e4c35e'; g.fillRect(0, 0, w, h); const r = mulberry(41); g.lineWidth = 1.2;
    for (let i = 0; i < 260; i++) { g.strokeStyle = r() > 0.5 ? 'rgba(180,140,40,.6)' : 'rgba(255,235,150,.6)'; const x = r() * w, y = r() * h, a = (r() - 0.5) * 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.stroke(); }
  }, true);
  TEX[name] = t; return t;
}
// tangent-space normal map from the luminance of a procedural texture
const TEXN = {};
export function texN(name, strength = 2) {
  const key = name + strength; if (TEXN[key]) return TEXN[key];
  const src = tex(name).image, w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), o = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = L[y * w + (x + w - 1) % w], r = L[y * w + (x + 1) % w], u = L[((y + h - 1) % h) * w + x], dn = L[((y + 1) % h) * w + x];
    let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1; const il = 1 / Math.hypot(nx, ny, nz); nx *= il; ny *= il; nz *= il;
    const i = (y * w + x) * 4; o[i] = (nx * 0.5 + 0.5) * 255; o[i + 1] = (ny * 0.5 + 0.5) * 255; o[i + 2] = (nz * 0.5 + 0.5) * 255; o[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  TEXN[key] = t; return t;
}

/* ---------------- geometry helpers ---------------- */
export const boxUV = (w, h, d, s = 1) => patBox(w, h, d, s);
// one whole picture on every side (crates)
export const faceBox = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, r);
export function rbox(w, h, d, r = 0.08, seg = 2) { if (Math.min(w, h, d) < 0.6) seg = 1; const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)); return planarUV(g, 2); }
// pattern coordinates by the way a face looks: one repeat every s metres, planks and rows lying level
export function planarUV(g, s = 2) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay > ax && ay > az) { uv[i * 2] = p.getX(i) / s; uv[i * 2 + 1] = p.getZ(i) / s; } else { uv[i * 2] = (ax > az ? p.getZ(i) : p.getX(i)) / s; uv[i * 2 + 1] = p.getY(i) / s; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
// a box for a patterned surface: slightly rounded edges that catch the light; `along` lets long planks run the long way
export function patBox(w, h, d, s = 2, r = 0.05) {
  const g = rbox(w, h, d, Math.min(r, Math.min(w, h, d) * 0.25), 1); if (s !== 2) planarUV(g, s);
  if (d > w * 1.01) { const n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) if (Math.abs(n.getY(i)) > 0.6) { const u = uv.getX(i); uv.setXY(i, uv.getY(i), u); } }
  return g;
}
function colorize(geo, fn) { const p = geo.attributes.position, c = new Float32Array(p.count * 3), tmp = new THREE.Color(); for (let i = 0; i < p.count; i++) { fn(tmp, p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; }

function worldUV(geo, k) { const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const ny = Math.abs(n.getY(i)); if (ny > 0.6) uv.setXY(i, p.getX(i) * k, p.getZ(i) * k); else { const ax = Math.abs(n.getX(i)) > Math.abs(n.getZ(i)); uv.setXY(i, (ax ? p.getZ(i) : p.getX(i)) * k, p.getY(i) * k * 2.5); } } uv.needsUpdate = true; return geo; }
function sideUV(geo, k) { const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)) > Math.abs(n.getZ(i)); uv.setXY(i, (ax ? p.getZ(i) : p.getX(i)) * k, p.getY(i) * k); } uv.needsUpdate = true; return geo; }
/* rocky underside of a floating island */
export function rockGeo(w, d, depth, seed = 1) {
  const K = 7, N = 28, pos = [], idx = [];
  const ring = (t) => {
    const s = Math.max(0.02, Math.pow(1 - t, 1.25)), out = [];
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
      const k = Math.max(Math.abs(cx) / (w / 2), Math.abs(cz) / (d / 2)) || 1; // rounded rect
      const rr = 1 / k, sq = 0.55; let x = cx * rr, z = cz * rr; const ex = cx * w / 2, ez = cz * d / 2; x = x * sq + ex * (1 - sq); z = z * sq + ez * (1 - sq);
      const nn = 1 + (t > 0 ? noise.noise3d(cx * 1.3 + seed, t * 2.5, cz * 1.3) * 0.22 : 0);
      out.push([x * s * nn, -t * depth + (t > 0 ? noise.noise3d(cx * 2 + seed * 3, t * 4, cz * 2) * 0.35 * (1 - t) : 0), z * s * nn]);
    }
    return out;
  };
  for (let k = 0; k <= K; k++) for (const p of ring(k / K)) pos.push(...p);
  pos.push(0, -depth * 1.04, 0); const tip = (K + 1) * N;
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + (i + 1) % N, c = (k + 1) * N + i, e = (k + 1) * N + (i + 1) % N; idx.push(a, c, b, b, c, e); }
  for (let i = 0; i < N; i++) idx.push(K * N + i, tip, K * N + (i + 1) % N);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const f = g.toNonIndexed(); f.computeVertexNormals(); return planarUV(f, 5);
}

/* ---------------- materials ---------------- */
// plain colours and patterns all share one shader (shade.js), so any of them can be merged with any other
export const surf = (layer, o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o)); m.userData.layer = layer; return uberize(m); };
const mixC = (a, b, k, g = 1) => new THREE.Color(a).lerp(new THREE.Color(b), k).multiplyScalar(g);
export class Mats {
  constructor(theme) { this.t = theme; this.cache = {}; }
  get(name) {
    if (this.cache[name]) return this.cache[name];
    const t = this.t; let m;
    switch (name) {
      case 'grass': m = surf('grass', { roughness: 0.95, vertexColors: true }); break;
      case 'dirt': m = surf('dirt', { color: t.dirt, roughness: 0.95 }); break;
      case 'tuft': m = surf('plain', { color: t.grass2, roughness: 0.9 }); break;
      case 'rock': m = surf('plaster', { roughness: 0.95, flatShading: true, vertexColors: true }); break;
      case 'stone': m = surf('stone', { roughness: 0.92 }); break;
      case 'stoneplain': m = surf('plaster', { color: '#d9d2c6', roughness: 0.92 }); break;
      case 'wood': m = surf('wood', { roughness: 0.8 }); break;
      case 'darkwood': m = surf('wood', { color: '#a87f68', roughness: 0.85 }); break;
      case 'crate': m = surf('crate', { roughness: 0.78 }); break;
      case 'metal': m = surf('metal', { roughness: 0.5, metalness: 0.6 }); break;
      case 'roof': m = surf('roof', { roughness: 0.8 }); break;
      case 'hay': m = surf('hay', { roughness: 1 }); break;
      case 'tiles': m = surf('tiles', { roughness: 0.5 }); break;
      case 'brick': m = surf('brick', { roughness: 0.9 }); break;
      case 'marble': m = surf('marble', { roughness: 0.4 }); break;
      case 'paper': m = surf('paper', { roughness: 0.95 }); break;
      case 'white': m = surf('plain', { color: '#f6f2ea', roughness: 0.7 }); break;
      case 'leaf': case 'leaf2': m = surf('plain', { color: name === 'leaf' ? t.grass2 : mixC(t.grass, '#ffe08a', 0.25), roughness: 0.85 }); break;
      case 'hedge': m = surf('leaves', { color: mixC(t.grass2, '#ffffff', 0.1, 1.15), roughness: 0.9, vertexColors: true }); break;
      case 'foliage': m = leafMat('leaves', mixC(t.grass2, t.grass, 0.45, 1.12)); break;
      case 'foliage2': m = leafMat('leaves', mixC(t.grass, '#ffd98a', 0.22, 1.08)); break;
      case 'needles': m = leafMat('needles', mixC(t.grass2, '#2f7a56', 0.5, 1.12)); break;
      case 'hedgeplain': m = surf('plain', { roughness: 1, vertexColors: true }); break;
      case 'leafall': m = leafMat('leaves', new THREE.Color(1, 1, 1)); break;
      case 'bark': case 'trunk': m = surf('bark', { color: '#e2cdbd', roughness: 0.95 }); break;
      case 'cloud': m = new THREE.MeshStandardMaterial({ color: t.cloud, roughness: 1, emissive: t.cloudShade, emissiveIntensity: 0.25 }); break;
      case 'red': m = surf('plain', { color: '#f2594f', roughness: 0.5 }); break;
      case 'blue': m = surf('plain', { color: '#4a94f5', roughness: 0.5 }); break;
      case 'yellow': m = surf('plain', { color: '#ffc93f', roughness: 0.5 }); break;
      case 'green': m = surf('plain', { color: '#3fc481', roughness: 0.5 }); break;
      case 'purple': m = surf('plain', { color: '#9d78f2', roughness: 0.5 }); break;
      case 'orange': m = surf('plain', { color: '#ff9440', roughness: 0.5 }); break;
      case 'pink': m = surf('plain', { color: '#ff87bb', roughness: 0.5 }); break;
      case 'glow': m = surf('plain', { color: '#fff3c4', emissive: '#ffd36b', emissiveIntensity: 2.2, roughness: 0.4 }); break;
      case 'glowblue': m = surf('plain', { color: '#d8f6ff', emissive: '#6fe3ff', emissiveIntensity: 2.4, roughness: 0.3 }); break;
      case 'glass': m = new THREE.MeshStandardMaterial({ color: '#e8f6ff', roughness: 0.05, transparent: true, opacity: 0.32, envMapIntensity: 2 }); break;
      case 'rubber': m = surf('plain', { color: '#434956', roughness: 0.6 }); break;
      case 'rope': m = surf('plain', { color: '#d0ab72', roughness: 1 }); break;
      case 'belt': m = surf('plain', { color: '#4d5462', roughness: 0.7 }); break;
      case 'fan': m = surf('plain', { color: '#c9d3df', roughness: 0.35, metalness: 0.5 }); break;
      case 'ice': m = new THREE.MeshPhysicalMaterial({ color: '#bfe6ff', roughness: 0.06, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#2a6a90', emissiveIntensity: 0.12 }); break;
      case 'snow': m = surf('plaster', { color: '#f5f8fc', roughness: 0.96 }); break;
      case 'brass': m = surf('plain', { color: '#dda94a', roughness: 0.3, metalness: 0.75 }); break;
      default:
        if (name.startsWith('plaster')) m = surf('plaster', { color: name.slice(7), roughness: 0.92 });
        else if (name.startsWith('windowglass')) { const l = +name.slice(11) || 0; m = new THREE.MeshStandardMaterial({ color: '#7d9fb8', roughness: 0.06, metalness: 0.2, envMapIntensity: 2.2, emissive: '#ffd27a', emissiveIntensity: l * 1.4 }); }
        else if (name.includes(':')) { const [l, c, r, mt] = name.split(':'); m = surf(l, { color: c || '#ffffff', roughness: r ? +r : l === 'tiles' ? 0.5 : l === 'marble' ? 0.35 : 0.85, metalness: mt ? +mt : 0 }); }   // 'stone:#ffccaa:0.6'
        else m = surf('plain', { color: name });
    }
    this.cache[name] = m; m.userData.cached = true; return m;
  }
}
// leaves: cards cut out by their picture, lit by the shape of the whole crown rather than by each little card, glowing against the sun
let LEAF_TEX = null;
function leafTex() {
  if (LEAF_TEX) return LEAF_TEX;
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = mulberry(5);
  const leaf = (x, y, a, l, w, v) => { g.save(); g.translate(x, y); g.rotate(a); const gr = g.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, `rgb(${v + 22},${v + 26},${v})`); gr.addColorStop(1, `rgb(${v - 34},${v - 26},${v - 44})`); g.fillStyle = gr; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.1, -w * 1.5, l, 0); g.quadraticCurveTo(-l * 0.1, w * 1.5, -l, 0); g.fill(); g.strokeStyle = `rgba(${v + 40},${v + 44},${v + 10},.5)`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-l * 0.9, 0); g.lineTo(l * 0.8, 0); g.stroke(); g.restore(); };
  for (let q = 0; q < 2; q++) { const cx = 256 + q * 512, cy = 256; for (let i = 0; i < 150; i++) { const k = i / 150, a = r() * 6.283, d = Math.sqrt(r()) * (1 - k * 0.25) * 205; leaf(cx + Math.cos(a) * d, cy + Math.sin(a) * d, a + (r() - 0.5) * 1.5, 26 + r() * 14, 10 + r() * 5, 130 + k * 85 + r() * 20); } }
  for (let q = 0; q < 2; q++) { const cx = q * 512, y0 = 768; g.strokeStyle = '#7a5a40'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx + 18, y0); g.lineTo(cx + 440, y0); g.stroke();   // a fir branch pointing right
    for (let i = 0; i < 330; i++) { const k = r(), x = cx + 24 + k * 440, L = (1 - k * 0.72) * 175 * (0.75 + r() * 0.35), s = r() < 0.5 ? -1 : 1, a = s * (0.95 - k * 0.45 + (r() - 0.5) * 0.3), v = 120 + r() * 95; g.strokeStyle = `rgb(${v - 14},${v + 14},${v - 22})`; g.lineWidth = 7 + r() * 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + Math.cos(a) * L * 0.8, y0 + Math.sin(a) * L); g.stroke(); } }
  // spread the colour under the transparent parts, so the small mip levels don't get dark edges
  const im = g.getImageData(0, 0, S, S), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 200) { const k = d[i + 3] / 200; d[i] = d[i] * k + 150 * (1 - k); d[i + 1] = d[i + 1] * k + 160 * (1 - k); d[i + 2] = d[i + 2] * k + 120 * (1 - k); }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S, S); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.flipY = false; t.needsUpdate = true;
  return LEAF_TEX = t;
}
export const LEAF_NORMAL = 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;';
function leafMat(kind, color) {
  const m = new THREE.MeshStandardMaterial({ color, map: leafTex(), alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.78, vertexColors: true }), amp = kind === 'needles' ? 0.035 : 0.06;
  m.defines = { STANDARD: '', PK_LEAF: '' };
  m.onBeforeCompile = sh => { sh.uniforms.uWind = WIND; sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', LEAF_NORMAL);
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 w = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; float k = ${amp.toFixed(3)}, f = uv.x * 6.0 + uv.y * 4.0; transformed.x += ( sin( uWind * 1.6 + w.x * 0.5 + w.z * 0.4 ) + 0.45 * sin( uWind * 4.7 + w.y * 2.3 + f ) ) * k; transformed.z += ( cos( uWind * 1.25 + w.x * 0.4 - w.z * 0.3 ) + 0.45 * cos( uWind * 4.1 + w.x * 2.1 + f ) ) * k * 0.8; }`); };
  m.customProgramCacheKey = () => 'leaf' + amp; return weatherize(m);
}

/* ---------------- renderer ---------------- */
export class Gfx {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.toneMappingExposure = 1;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 700);
    paintAtlas(r, this.atlas = 512); this.post = new Post(r); this.dyn = 1;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); this.scene.add(this.hemi);
    // the sun, and a black twin that only carries the second shadow map
    const sun = this.sun = new THREE.DirectionalLight('#fff', 2.5), twin = this.sun2 = new THREE.DirectionalLight('#000', 0);
    [sun, twin].forEach((L, i) => { const n = i ? 512 : 1024, S = L.shadow; L.castShadow = true; S.camera.near = 1; S.camera.far = i ? 140 : 320; S.normalBias = i ? 0.03 : 0.045; S.autoUpdate = false; S.mapSize.set(n, n); S.map = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: SHADOW_TEX[i] }); this.scene.add(L); this.scene.add(L.target); });
    this.statics = []; this.shDirty = true; this.shAt = new V3(1e9, 0, 0); this.shR = 60; this._shN = -1; this.frameN = 0;
    { const sm = r.shadowMap, draw = sm.render, box = { visible: true, layers: { test: () => false }, children: [] };
      sm.render = (lights, scene, cam) => {
        if (scene !== this.scene || !lights.length || this._shN === this.frameN) return; this._shN = this.frameN; if (this.heads) this.heads(null); // a shadow always has a head
        if (this.shDirty) { this.shDirty = false; const S = this.statics; for (const m of S) m.castShadow = true; box.children = S; sun.shadow.needsUpdate = true; sm.needsUpdate = true; const lay = cam.layers.mask; cam.layers.enable(9); draw.call(sm, [sun], box, cam); cam.layers.mask = lay; for (const m of S) m.castShadow = false; }
        twin.shadow.needsUpdate = true; sm.needsUpdate = true; draw.call(sm, [twin], scene, cam); if (this.heads) this.heads(cam);
      }; }
    this.scene.onBeforeRender = (r0, s0, cam) => { if (this.heads) this.heads(cam); };
    // sky dome
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunDir: { value: new V3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, stars: { value: 0 }, time: { value: 0 }, clouds: { value: 0.8 }, cover: { value: 0 }, envMode: { value: 0 }, envGround: { value: new THREE.Color() }, envGrey: { value: 0 }, cA: { value: null }, cB: { value: null }, mixK: { value: 0 }, cTint: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position.z = gl_Position.w * 0.99999; }', fragmentShader: DOME_FS, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), this.skyMat); this.sky.frustumCulled = false; this.sky.renderOrder = 900; this.scene.add(this.sky);   // last of the opaque things: only the pixels nothing else covers
    this.clouds = new Sky(r, this.skyMat.uniforms); this.clouds.size(1024);
    // image-based lighting from the same sky (blue from above, warm horizon, ground bounce below)
    this.pmrem = new THREE.PMREMGenerator(r); this.envScene = new THREE.Scene();
    this.envSkyMat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, this.skyMat.uniforms, { envMode: { value: 1 }, envGround: { value: new THREE.Color() } }), vertexShader: this.skyMat.vertexShader, fragmentShader: this.skyMat.fragmentShader, side: THREE.BackSide, depthWrite: false, toneMapped: false });
    this.envSky = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), this.envSkyMat); this.envScene.add(this.envSky);
    // inside a house copper and glass mirror a room: walls, a lamp, a window. (refl: [wall, ceiling, floor, lamp, window])
    this.envRoom = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, l: { value: new THREE.Color() }, w: { value: new THREE.Color() } }, vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 v; uniform vec3 a, b, c, l, w; void main() { vec3 d = normalize(v); float h = d.y; vec3 q = mix(a, b, smoothstep(0.30, 0.62, h)); float t = atan(d.x, d.z); q *= mix(1.0, mix(0.22, 1.25, smoothstep(-0.2, 0.2, sin(t * 3.0 + 0.6) + 0.55 * sin(t * 7.0 + 2.0))), 1.0 - smoothstep(0.30, 0.55, h)); q = mix(q, c * 0.35, smoothstep(0.02, -0.06, h)); q = mix(q, c, smoothstep(-0.30, -0.45, h)); float k = dot(d, normalize(vec3(0.35, 0.62, 0.66))); q += l * (7.0 * smoothstep(0.945, 0.975, k) + 0.55 * pow(max(k, 0.0), 10.0)); if (d.z < 0.0) { vec2 u = d.xy / -d.z - vec2(-0.25, 0.42); vec2 e = smoothstep(vec2(0.42, 0.40), vec2(0.38, 0.36), abs(u)); q = mix(q, w * 2.2, e.x * e.y * smoothstep(0.015, 0.035, abs(u.x))); } gl_FragColor = vec4(q, 1.0); }' })); this.envRoom.visible = false; this.envScene.add(this.envRoom);
    this.floorMat = { uniforms: { col: { value: new THREE.Color() }, shade: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() } } };   // cloud colours (weather darkens them)
    this.level = new THREE.Group(); this.scene.add(this.level);
    this.fx = new Particles(this.scene);
    this.quality = 'high'; humanRenderer(this.renderer, 'high'); this.views = 1; this.w = 1; this.h = 1; this.levelN = 0;
    this.setTheme('morning');
  }
  setTheme(name) {
    this._dayBase = null; this._envK = null; this.nightK = 0; const t = THEMES[name] || THEMES.morning; this.theme = t; this.themeName = name; if (this.fx) this.fx.lit = DUST_LIT[name] ?? 1;
    this.mats = new Mats(t);
    const u = this.skyMat.uniforms; u.top.value.set(t.top); u.horizon.value.set(t.horizon); u.bottom.value.set(t.bottom); u.sunCol.value.set(t.sun); u.sunDir.value.set(...t.sunDir).normalize(); u.stars.value = t.stars || 0; u.clouds.value = t.clouds ?? 0.9; u.cTint.value.setRGB(1, 1, 1);
    this.lightning = 0;
    this.sunDir = new V3(...t.sunDir).normalize();
    this.sun.color.set(t.sun); this.sun.intensity = t.sunInt;
    this.hemi.color.set(t.hemiSky); this.hemi.groundColor.set(t.hemiGround); this.hemi.intensity = t.hemiInt;
    this.scene.fog = new THREE.Fog(t.fog, t.fogNear, t.fogFar);
    this.envSkyMat.uniforms.envGround.value.set(t.hemiGround).multiplyScalar(0.5); u.envGrey.value = t.envGrey || 0;
    this.scene.environmentIntensity = t.env * 1.5; { const q = t.refl, r = this.envRoom; r.visible = !!q; this.envSky.visible = !q; if (q) 'abclw'.split('').forEach((k, i) => r.material.uniforms[k].value.set(q[i])); }
    this.renderer.toneMappingExposure = t.exposure;
    const f = this.floorMat.uniforms; f.col.value.set(t.cloud); f.shade.value.set(t.cloudShade); f.fogCol.value.set(t.fog);
    this.levelN++; this._cloudNow = true; this._env = false; this.shDirty = true;
    if (this.weather) this.weather.capture();
  }
  // survival: blend from the current day theme (k = 0) to moonlit night (k = 1); sun moves across the sky
  setDayNight(k, arc = 0.5, water = null) {
    this.nightK = k;
    if (!this._dayBase) { const t = this.theme; this._dayBase = { top: new THREE.Color(t.top), horizon: new THREE.Color(t.horizon), bottom: new THREE.Color(t.bottom), sun: new THREE.Color(t.sun), fog: new THREE.Color(t.fog), hemiSky: new THREE.Color(t.hemiSky), hemiGround: new THREE.Color(t.hemiGround), sunInt: t.sunInt, hemiInt: t.hemiInt, exposure: t.exposure, env: t.env, fogNear: t.fogNear, fogFar: t.fogFar }; this._night = { top: new THREE.Color('#050a1f'), horizon: new THREE.Color('#1c2b4d'), bottom: new THREE.Color('#0b1222'), sun: new THREE.Color('#9fb7ff'), fog: new THREE.Color('#18233d'), hemiSky: new THREE.Color('#5a6fa8'), hemiGround: new THREE.Color('#1a2030') }; const o = t.night; if (o) for (const q in o.col) this._night[q].set(o.col[q]); this._nightI = o && o.int || [0.55, 0.45, 1.15, 0.75]; this._nightF = o && o.fog || [0.6, 0.55]; }
    const D = this._dayBase, N = this._night, u = this.skyMat.uniforms, L = (a, b) => a.clone().lerp(b, k);
    const dusk = Math.max(0, 1 - Math.abs(k - 0.5) * 2.4);
    u.top.value.copy(L(D.top, N.top)); u.horizon.value.copy(L(D.horizon, N.horizon)).lerp(new THREE.Color('#ff9a62'), dusk * 0.55); u.bottom.value.copy(L(D.bottom, N.bottom));
    u.sunCol.value.copy(L(D.sun, N.sun)).lerp(new THREE.Color('#ffb070'), dusk * 0.6); u.stars.value = Math.max(0, k * 1.3 - 0.3); u.clouds.value = 0.9 - k * 0.3; u.cTint.value.setRGB(1, 1, 1).lerp(new THREE.Color('#ffb48a'), dusk * 0.7).lerp(new THREE.Color(0.10, 0.13, 0.22), k);
    const el = 0.15 + Math.sin(arc * Math.PI) * 0.75; this.sunDir.set(Math.cos(arc * Math.PI) * 0.8, el, 0.45).normalize(); { const lim = this.theme.night ? 0.010 : 0.004; if (this.sunDir.distanceTo(this._shSun || (this._shSun = new V3())) > lim) { this._shSun.copy(this.sunDir); this.shDirty = true; } else if (this.theme.night) this.sunDir.copy(this._shSun); } u.sunDir.value.copy(this.sunDir);
    this.sun.color.copy(u.sunCol.value); const I = this._nightI; this.sun.intensity = D.sunInt * (1 - k) + I[0] * k;
    this.hemi.color.copy(L(D.hemiSky, N.hemiSky)); this.hemi.groundColor.copy(L(D.hemiGround, N.hemiGround)); this.hemi.intensity = D.hemiInt * (1 - k) + I[1] * k;
    this.scene.fog.color.copy(L(D.fog, N.fog)).lerp(new THREE.Color('#f0a07a'), dusk * 0.3); this.scene.fog.near = D.fogNear * (1 - k * this._nightF[0]); this.scene.fog.far = D.fogFar * (1 - k * this._nightF[1]);
    this.renderer.toneMappingExposure = D.exposure * (1 - k) + I[2] * k; this.scene.environmentIntensity = D.env * 1.5 * (1 - k * I[3]);
    if (water) { const wu = water.material.uniforms; wu.uSky.value.copy(u.horizon.value); wu.uTop.value.copy(u.top.value); wu.uSun.value.copy(u.sunCol.value).multiplyScalar(1 - k * 0.6); wu.uSunDir.value.copy(this.sunDir); wu.uDeep.value.set('#0d5a93').lerp(new THREE.Color('#04182e'), k); wu.uShallow.value.set('#37cdc4').lerp(new THREE.Color('#0f3b4a'), k); }
    if (Math.abs(k - (this._envK ?? -1)) > 0.07) { this._envK = k; this._env = false; }
    if (this.weather) this.weather.capture();
  }
  updateEnv() {
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 100); this.scene.environment = rt.texture;
    if (this.envRT) this.envRT.dispose(); this.envRT = rt; this._env = true;
  }
  // things that never move: they get the big shadow map, which is only redrawn when you have walked a while
  still(m) { if (m.castShadow) { m.castShadow = false; this.statics.push(m); this.shDirty = true; } return m; }
  unstill(m) { const i = this.statics.indexOf(m); if (i >= 0) this.statics.splice(i, 1); this.shDirty = true; }
  clearLevel() {
    path.off(); glowOff(); this.night = 0;
    this.scene.remove(this.level); this.statics = []; this.shDirty = true;
    // free GPU memory owned by this level: unshared geometry, and textures made just for it (height maps, signs, labels)
    const tx = new Set(), grab = m => { if (!m) return; for (const k in m) { const v = m[k]; if (v && v.isTexture && v.userData.perLevel) tx.add(v); } if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture && v.userData.perLevel) tx.add(v); } };
    this.level.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(grab); });
    for (const t of tx) t.dispose();
    this.level = new THREE.Group(); this.scene.add(this.level);
    this.fx.clear();
  }
  setQuality(q) {
    this.quality = q; humanRenderer(this.renderer, q); detail(q === 'high' ? 0.8 : q === 'medium' ? 0.62 : 0.45); LOOK.fabric = q !== 'low'; FINE.value = q === 'low' ? 0 : 1; { const n = q === 'high' ? 768 : 512; if (this.atlas !== n) paintAtlas(this.renderer, this.atlas = n); }
    const hi = q === 'high', md = q === 'medium', ns = hi ? 4096 : md ? 2048 : 1024, nd = hi ? 1024 : md ? 1024 : 512; this.shR = hi ? 72 : md ? 52 : 36;
    [[this.sun, ns], [this.sun2, nd]].forEach(([L, n]) => { if (L.shadow.mapSize.x !== n) { L.shadow.mapSize.set(n, n); L.shadow.map.setSize(n, n); } });
    SH.uShP.value.set(1 / ns, hi ? 0.00016 : md ? 0.00024 : 0.0004, 1 / nd, 0.0005); this.shDirty = true; this.shAt.set(1e9, 0, 0);
    this.clouds.size(+new URLSearchParams(location.search).get('sky') || (hi ? 4096 : md ? 2048 : 1024)); this._cloudNow = true;
    this.pr = 0; this.updatePR();
  }
  // render resolution: each quality level has a pixel budget (a 1440p screen on "low" draws about a 1080p-sized image and upscales),
  // and `dyn` (0.5..1) shrinks it further while the frame rate is struggling - much smoother than switching quality levels
  wantPR() {
    const q = this.quality, dpr = window.devicePixelRatio || 1, px = Math.max(1, this.w * this.h);
    const cap = q === 'high' ? 1.75 : q === 'medium' ? 1.25 : 1, budget = q === 'high' ? 3.8e6 : q === 'medium' ? 2.2e6 : 1.25e6;
    return Math.max(0.4, Math.min(dpr, cap, Math.sqrt(budget / px)));
  }
  updatePR() {
    this.post.k = Math.max(0.5, Math.min(1, this.dyn || 1));                        // shrinking for a slow stretch costs nothing: no buffer is made anew
    const pr = Math.round(this.wantPR() * 40) / 40, out = Math.min(window.devicePixelRatio || 1, Math.sqrt(4.4e6 / Math.max(1, this.w * this.h)));
    if (Math.abs(pr - (this.pr || 0)) < 0.02 && this._pw === this.w && this._ph === this.h && this.post.q === this.quality) return false;
    this.pr = pr; this._pw = this.w; this._ph = this.h; this.renderer.setPixelRatio(out); this.renderer.setSize(this.w, this.h, false); this.post.outW = this.w * out;
    this.post.setup(this.w * pr, this.h * pr, this.quality);
    return true;
  }
  resize(w, h) { this.w = w; this.h = h; if (this.quality) this.updatePR(); }
  focusShadow(p, span = 26) {
    if (path.on) p = path.put(this._fs = (this._fs || new V3()).copy(p));
    const L = this.sunDir, aim = (l, c, R, far) => {
      const s = l.shadow.camera; if (s.right !== R) { s.left = -R; s.right = R; s.top = R; s.bottom = -R; s.updateProjectionMatrix(); }
      // move the shadow area in whole shadow-map texels as seen from the sun, so shadow edges stay put while you walk
      const tx = R * 2 / l.shadow.mapSize.x; let rx = L.z, rz = -L.x; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;            // right = up x L
      const ux = L.y * rz, uy = L.z * rx - L.x * rz, uz = -L.y * rx;                                                                    // up = L x right
      const a = Math.round((c.x * rx + c.z * rz) / tx) * tx, b = Math.round((c.x * ux + c.y * uy + c.z * uz) / tx) * tx, d = c.x * L.x + c.y * L.y + c.z * L.z;
      const fx = rx * a + ux * b + L.x * d, fy = uy * b + L.y * d, fz = rz * a + uz * b + L.z * d;
      l.target.position.set(fx, fy, fz); l.position.set(fx + L.x * far, fy + L.y * far, fz + L.z * far); };
    if (this.shDirty || this.shAt.distanceToSquared(p) > (this.shR * 0.2) ** 2) { this.shAt.copy(p); this.shDirty = true; aim(this.sun, p, this.shR, 160); }
    aim(this.sun2, p, Math.min(34, span * 0.8), 70);
  }
  // the clouds, and the light that comes from the sky as a whole
  skyTick(dt) {
    const u = this.skyMat.uniforms, f = this.floorMat.uniforms, day = 1 - (this.nightK || 0);
    if (day > 0.6 || this._cloudNow) this.clouds.want({ lit: '#' + f.col.value.getHexString(), shade: '#' + f.shade.value.getHexString(), cover: u.cover.value, amt: Math.max(0.2, u.clouds.value), seed: this.theme.sea ? 3 : this.levelN, sea: !!this.theme.sea }, this._cloudNow);
    if (this._cloudNow) { this._cloudNow = false; this._env = false; } else this.clouds.update(dt);
    if (!this._env) this.updateEnv();
    const H = u.top.value, S = u.sunCol.value, w = this.sun.intensity / 3;
    SH.uFogA.value.set(this.sunDir.x, this.sunDir.y, this.sunDir.z, 0.55 * w); SH.uFogB.value.set(S.r, S.g, S.b, 0.75); SH.uFogC.value.set(H.r, H.g, H.b, 0);
  }
  // compile and upload everything while the screen is still covered, with the very target the game draws into (other targets need other shaders)
  compile() { const r = this.renderer, p = r.getRenderTarget(); r.setRenderTarget(this.post.rt); const q = r.compileAsync ? r.compileAsync(this.scene, this.camera) : (r.compile(this.scene, this.camera), Promise.resolve()); r.setRenderTarget(p); return q; }
  drawAll() { const r = this.renderer, p = r.getRenderTarget(); this.frameN++; this.shDirty = true; r.setRenderTarget(this.post.rt); r.render(this.scene, this.camera); r.setRenderTarget(p); }
  /* ---------- photographs ---------- */
  photoTex() { const n = { high: 1024, medium: 768, low: 512 }[this.quality] || 768; return new THREE.WebGLRenderTarget(n, n, { format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F', type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }); }
  lensShot(rt, matrix, fov, hide, far) {
    let S = this._shot; if (!S || S.width !== rt.width) { if (S) S.dispose(); S = this._shot = new THREE.WebGLRenderTarget(rt.width, rt.height, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
    const off = (hide || []).filter(o => o.visible); for (const o of off) o.visible = false; this._draw(S, matrix, fov, far); for (const o of off) o.visible = true;
    const P = this.post, C = this._copy || (this._copy = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=vec4(max(texture2D(t,vUv).rgb,0.),1.); }', depthTest: false, depthWrite: false, toneMapped: false })), k = P.K.clone(), p = this.renderer.getRenderTarget(); P.K.set(1, 1); C.uniforms.t.value = S.texture; P.pass(C, rt); P.K.copy(k); this.renderer.setRenderTarget(p);
  }
  _draw(rt, matrix, fov, far) { const r = this.renderer, c = this._lens || (this._lens = new THREE.PerspectiveCamera(50, 1, 0.3, 500)), p = r.getRenderTarget(), ac = r.autoClear; c.fov = fov; c.far = far || 500; c.updateProjectionMatrix(); c.matrixAutoUpdate = false; c.matrix.copy(matrix); c.matrixWorld.copy(matrix); c.matrixWorldInverse.copy(matrix).invert(); c.matrixWorldAutoUpdate = false; this.frameN++; r.autoClear = true; r.setRenderTarget(rt); r.render(this.scene, c); r.setRenderTarget(p); r.autoClear = ac; }
  // a scene that exists only in a photo: everything else steps aside for a moment (group: in lens space)
  studio(rt, group, fov, style) {
    const L = this.sunDir, a = Math.atan2(L.x, L.z) + Math.PI - 0.75, m = new THREE.Matrix4().makeRotationY(a + Math.PI), hide = this.scene.children.filter(c => c.visible && !c.isLight && c !== this.sky && !(c.parent === this.scene && c.type === 'Object3D')), S = this.statics; hide.forEach(c => { c.visible = false; }); this.statics = [];
    const bg = this.scene.background, paper = [null, '#efe9dc', '#123a8c', '#ffd98a', '#8fd0ff'][style || 0]; if (paper) { this.sky.visible = false; this.scene.background = new THREE.Color(paper); }
    group.position.set(0, 0, 0); group.quaternion.identity(); group.scale.set(1, 1, 1); group.applyMatrix4(m); this.scene.add(group); const f = new V3(0, 0, -11).applyMatrix4(m), keep = this.shAt.clone(); this.shDirty = true; this.focusShadow(f, 26); this.lensShot(rt, m, fov);
    this.sky.visible = true; this.scene.background = bg; this.scene.remove(group); hide.forEach(c => { c.visible = true; }); this.statics = S; this.shDirty = true; this.shAt.copy(keep);
  }
  thumb(rt, n = 112) { const r = this.renderer, t = this._th || (this._th = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false })), P = this.post, F = P.m.fin, u = F.uniforms, k = P.K.clone(), px = new Uint8Array(n * n * 4), p = r.getRenderTarget(); P.K.set(1, 1); u.tC.value = rt.texture; u.uAo.value = 0; u.uShaft.value = 0; u.uSharp.value = 0; u.uBloom.value = 0; u.uVig.value = 0; u.uFlash.value = 0; u.uExp.value = this.renderer.toneMappingExposure * 1.12; P.pass(F, t); P.K.copy(k); r.readRenderTargetPixels(t, 0, 0, n, n, px); r.setRenderTarget(p);
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n); for (let y = 0; y < n; y++) im.data.set(px.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); g.putImageData(im, 0, 0); return c.toDataURL('image/jpeg', 0.85); }
  render(views, time) {
    this._cams = views.map(v => v.camera); this.frameN++;
    this.skyMat.uniforms.time.value = time; WIND.value = time;
    const wdt = Math.min(0.1, Math.max(0, time - (this._lt ?? time))); this._lt = time;
    if (this.weather) this.weather.update(wdt, views[0].camera, time);
    this.lightning = Math.max(0, (this.lightning || 0) - wdt * 3); this.skyTick(wdt);
    for (const v of views) { v.camera.aspect = v.w * this.w / (v.h * this.h); v.camera.updateProjectionMatrix(); }
    const cam = views[0].camera, sp = this._sp || (this._sp = new V3()); cam.updateMatrixWorld(); sp.copy(cam.position).addScaledVector(this.sunDir, 400).project(cam);
    const vis = sp.z < 1 ? Math.max(0, 1 - Math.max(Math.abs(sp.x), Math.abs(sp.y)) * 0.6) : 0, t = this.theme;
    this.post.render(this.scene, views, { sun: { x: sp.x * 0.5 + 0.5, y: sp.y * 0.5 + 0.5 }, sunAmt: vis * (t.shafts ?? 0.5) * Math.min(1, this.sun.intensity / 2.5), sunCol: this.sun.color, exposure: this.renderer.toneMappingExposure * 1.12, desat: this.weather ? this.weather.cur.desat : 0, flash: Math.max(this.flash || 0, (this.lightning || 0) * 0.8) * 0.35, time, grade: t.grade });
  }
}

/* ---------------- particles ---------------- */
class Particles {
  constructor(scene) {
    this.max = 900; this.list = []; this.soft = []; this.lit = 1;   // lit: how bright dust is in this place
    const g = new THREE.IcosahedronGeometry(1, 0);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff' }), this.max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3);
    scene.add(this.mesh);
    // smoke, dust and glints: soft discs that always face the camera
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
    this.sP = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.sK = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.sC = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3); for (const [k, v] of [['aP', this.sP], ['aK', this.sK], ['aT', this.sC]]) { v.setUsage(THREE.DynamicDrawUsage); q.setAttribute(k, v); } q.instanceCount = 0;
    const m = bent(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: {},
      vertexShader: 'attribute vec4 aP,aK; attribute vec3 aT; varying vec2 vU; varying vec4 vK; varying vec3 vC; varying float vF; void main(){ vU=position.xy; vK=aK; vC=aT; vec4 c=viewMatrix*vec4(pkBend(aP.xyz),1.); float s=sin(aK.x),o=cos(aK.x); vec2 p=aK.z>1.5?vec2(position.x,position.y*1.45+1.):aK.z>.5?position.xy:mat2(o,s,-s,o)*position.xy; vF=aK.z<0.?(-aK.z-.001+p.y*aP.w*viewMatrix[1][1]+.4*aP.w*viewMatrix[1][2])/(aP.w*.75+.02):1.; c.xy+=p*aP.w; c.z+=aP.w*.4; gl_Position=projectionMatrix*c; }',
      fragmentShader: `varying vec2 vU; varying vec4 vK; varying vec3 vC; varying float vF;
        float h(vec2 p){ return fract(sin(dot(p,vec2(41.7,289.3)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ vec3 c; float a;
          if(vK.z>1.5){ float y=vU.y*.5+.5, k=n(vec2(vU.x*2.1+vK.x*3.,vU.y*1.7-vK.w))*.62+n(vec2(vU.x*4.6-vK.x*2.,vU.y*3.4-vK.w*1.7))*.38, w=mix(.78,.10,smoothstep(.1,1.,y)), b=smoothstep(1.,.1,abs(vU.x+(k-.5)*.7*y)/w)*smoothstep(0.,.2,y)*smoothstep(1.,.45,y+(k-.5)*1.1); a=b*vK.y; float q=clamp(b*1.45-.3*y,0.,1.); c=mix(mix(vec3(.62,.05,.01),vec3(1.,.30,.03),smoothstep(.1,.5,q)),vec3(1.,.80,.34),smoothstep(.55,1.,q)); gl_FragColor=vec4(c*vC*a*2.3,a*.3); }
          else if(vK.z>.5){ vec2 u=abs(vU); float d=length(vU), s=max(0.,1.-u.x*7.)*max(0.,1.-u.y)+max(0.,1.-u.y*7.)*max(0.,1.-u.x); a=(s*s*1.6+exp(-d*d*9.)*.8)*max(0.,1.-d)*vK.y; gl_FragColor=vec4(vC*a*1.7,a*.15); }
          else { float r=length(vU), k=n(vU*2.1+vK.w)*.6+n(vU*4.6-vK.w)*.4; a=smoothstep(1.,.25,r+(k-.5)*.75)*vK.y*smoothstep(0.,1.,vF); float sh=.80+.2*smoothstep(-.7,.8,vU.y+(k-.5)*1.1); gl_FragColor=vec4(vC*sh*a,a); }
          if(gl_FragColor.a<.004&&vK.z<.5) discard;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }));
    this.softMesh = new THREE.Mesh(q, m); this.softMesh.frustumCulled = false; this.softMesh.renderOrder = 5; scene.add(this.softMesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.s = new V3(); this.c = new THREE.Color(); this.c2 = new THREE.Color();
  }
  clear() { this.list.length = 0; this.mesh.count = 0; this.softMesh.geometry.instanceCount = 0; }
  emit(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push(Object.assign({ t: 0, life: 1, size: 0.1, g: 0, drag: 1, spin: 0, rx: Math.random() * 6, ry: Math.random() * 6, grow: 0 }, o)); }
  puff(p, n = 8, col = '#ffffff', spd = 1.6, size = 0.16, low) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.emit({ p: new V3(p.x, p.y, p.z), v: new V3(Math.cos(a) * spd * (0.5 + Math.random()), 0.6 + Math.random() * 0.8, Math.sin(a) * spd * (0.5 + Math.random())), life: 0.55 + Math.random() * 0.5, size: size * (1.5 + Math.random() * 1.1), col, drag: 3, grow: 1.1, k: 1, al: 0.62, spin: Math.random() - 0.5, fl: low ? p.y - 0.03 : null }); } }
  confetti(p, n = 60) { const cols = ['#ff5f57', '#ffd04d', '#3fcf86', '#4f9dff', '#ff8ac2', '#a67cff']; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 3 + Math.random() * 5; this.emit({ p: new V3(p.x, p.y, p.z), v: new V3(Math.cos(a) * s * 0.6, 6 + Math.random() * 7, Math.sin(a) * s * 0.6), life: 2.2 + Math.random(), size: 0.09, col: cols[i % cols.length], g: -9, drag: 0.6, spin: 8, flat: true }); } }
  dust(p, n = 8, col = '#d9c7a6', spd = 1.4, size = 0.14) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.emit({ p: new V3(p.x + Math.cos(a) * 0.2, p.y, p.z + Math.sin(a) * 0.2), v: new V3(Math.cos(a) * spd * (0.4 + Math.random()), 0.3 + Math.random() * 0.7, Math.sin(a) * spd * (0.4 + Math.random())), life: 0.7 + Math.random() * 0.8, size: size * (1.6 + Math.random() * 1.4), col, drag: 3.2, grow: 1.7, k: 1, al: 0.5, spin: Math.random() - 0.5, fl: p.y - 0.03 }); } }
  bits(p, n = 10, cols = ['#6dbb55', '#8fd06a', '#4f9a45']) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 1 + Math.random() * 2.5; this.emit({ p: new V3(p.x, p.y + 0.05, p.z), v: new V3(Math.cos(a) * s, 2.5 + Math.random() * 3, Math.sin(a) * s), life: 0.7 + Math.random() * 0.5, size: 0.05, col: cols[i % cols.length], g: -12, drag: 0.8, spin: 10, flat: true }); } }
  stars(p, n = 6) { for (let i = 0; i < n; i++) { const a = i / n * 6.28; this.emit({ p: new V3(p.x + Math.cos(a) * 0.45, p.y, p.z + Math.sin(a) * 0.45), v: new V3(-Math.sin(a) * 1.6, 0.2, Math.cos(a) * 1.6), life: 0.9, size: 0.24, col: '#ffd84a', drag: 0.4, k: 2, al: 1 }); } }
  sparkle(p, n = 14, col = '#fff2a8') { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 0.3 + Math.random() * 0.6; this.emit({ p: new V3(p.x + Math.cos(a) * r, p.y + Math.random() * 1.2, p.z + Math.sin(a) * r), v: new V3(Math.cos(a) * 0.6, 1.2 + Math.random() * 1.5, Math.sin(a) * 0.6), life: 0.7 + Math.random() * 0.5, size: 0.11 + Math.random() * 0.11, col, drag: 1.5, k: 2, al: 0.9, blink: i % 3 ? 0 : 16 }); } }
  // tongues of fire around a place; wide: how far apart
  flame(p, n = 2, size = 0.4, wide = 0.35) { for (let i = 0; i < n; i++) this.emit({ p: new V3(p.x + (Math.random() - 0.5) * wide * 2, p.y - 0.05, p.z + (Math.random() - 0.5) * wide * 2), v: new V3((Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 0.9, (Math.random() - 0.5) * 0.3), life: 0.45 + Math.random() * 0.45, size: size * (0.7 + Math.random() * 0.7), grow: 0.3, k: 3, al: 0.95, col: '#ffffff', spin: 0.55 + Math.random() * 0.4, drag: 0.6 }); }
  // something blows up: a flash, a ball of fire that turns into smoke, sparks, pieces, dust along the ground. r: how far it reaches
  boom(p, r = 5) {
    const R = Math.random, dir = (s, up) => { const a = R() * 6.283, h = R() * (1 - up) + up, q = Math.sqrt(Math.max(0, 1 - h * h)); return new V3(Math.cos(a) * q * s, h * s, Math.sin(a) * q * s); }, at = d => new V3(p.x + (R() - 0.5) * d, p.y + R() * d * 0.5, p.z + (R() - 0.5) * d), k = r / 5;
    this.emit({ p: at(0), v: new V3(), life: 0.16, size: 3.4 * k, col: '#fff0c0', k: 2, al: 1, drag: 0 });
    for (let i = 0; i < 26; i++) this.emit({ p: at(0.7 * k), v: dir((3 + R() * 7.5) * k, -0.1), life: 0.55 + R() * 0.6, size: (0.45 + R() * 0.4) * k, grow: 1.7, col: i % 3 ? '#ff9a2e' : '#ffe08a', to: i % 2 ? '#5a2c18' : '#2e2a2a', fast: 1.5, k: 1, al: 1.6, drag: 3.6, spin: R() - 0.5 });
    for (let i = 0; i < 12; i++) this.emit({ p: at(1.6 * k), v: dir((1 + R() * 2.4) * k, 0.4), life: 0.5 + R() * 0.6, size: (0.6 + R() * 0.7) * k, grow: 0.5, col: '#ffffff', k: 3, al: 1, spin: 0.7, drag: 2 });
    for (let i = 0; i < 18; i++) this.emit({ t: -0.08 - R() * 0.5, p: at(1.5 * k), v: new V3((R() - 0.5) * 1.6, 1.4 + R() * 2.6, (R() - 0.5) * 1.6), life: 1.9 + R() * 1.6, size: (0.75 + R() * 0.5) * k, grow: 1.8, col: i % 2 ? '#3d3a3a' : '#5a5552', to: '#8d8a88', k: 1, al: 0.75, drag: 0.8, spin: (R() - 0.5) * 0.8 });
    for (let i = 0; i < 26; i++) this.emit({ p: at(0.3), v: dir((7 + R() * 9) * k, 0.1), life: 0.5 + R() * 0.7, size: 0.035 + R() * 0.03, col: '#ffd27a', to: '#ff6a1f', g: -13, drag: 0.6, spin: 9 });
    for (let i = 0; i < 12; i++) this.emit({ p: at(0.4), v: dir((5 + R() * 6) * k, 0.35), life: 1.1 + R() * 0.7, size: 0.06 + R() * 0.07, col: i % 2 ? '#2c2a2b' : '#6a4a32', g: -14, drag: 0.4, spin: 12, flat: true });
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + R() * 0.3; this.emit({ p: new V3(p.x, p.y - 0.2, p.z), v: new V3(Math.cos(a) * 10 * k, 0.5, Math.sin(a) * 10 * k), life: 0.7 + R() * 0.4, size: 0.5 * k, grow: 1.6, col: '#cbb999', k: 1, al: 0.42, drag: 3 }); }
  }
  // a rocket bursts: rays of light that sink and glimmer
  firework(p, col = '#ffd84a', r = 7) { const R = Math.random, two = R() < 0.5 ? '#ffffff' : col; this.emit({ p: new V3(p.x, p.y, p.z), v: new V3(), life: 0.18, size: 3.2, col: '#fff8e0', k: 2, al: 1, drag: 0 }); for (let i = 0; i < 74; i++) { const h = 1 - 2 * (i + 0.5) / 74, a = i * 2.39996, q = Math.sqrt(1 - h * h), s = r * (1.35 + R() * 0.25); this.emit({ p: new V3(p.x, p.y, p.z), v: new V3(Math.cos(a) * q * s, h * s + 1.2, Math.sin(a) * q * s), life: 1.5 + R() * 0.9, size: 0.20 + R() * 0.14, col: i % 4 ? col : two, to: col, k: 2, al: 1, drag: 1.5, g: -1.9, blink: i % 3 ? 0 : 15 }); } }
  update(dt) {
    let n = 0, s = 0; const L = this.list, P = this.sP.array, K = this.sK.array, C = this.sC.array;
    for (let i = L.length - 1; i >= 0; i--) {
      const o = L[i]; o.t += dt; if (o.t >= o.life) { L.splice(i, 1); continue; } if (o.t < 0) continue;
      o.v.y += o.g * dt; o.v.multiplyScalar(Math.max(0, 1 - o.drag * dt)); o.p.addScaledVector(o.v, dt); o.rx += o.spin * dt; o.ry += o.spin * 0.7 * dt;
    }
    for (const o of L) {
      if (o.t < 0) continue; const k = o.t / o.life, bl = o.blink ? Math.max(0, Math.sin(o.t * o.blink + o.rx)) : 1; this.c.set(o.col); if (o.to) this.c.lerp(this.c2.set(o.to), Math.min(1, k * (o.fast || 1)));
      if (o.k === 3) { if (s >= this.max) continue; const i = s++, a = i * 4; P[a] = o.p.x; P[a + 1] = o.p.y; P[a + 2] = o.p.z; P[a + 3] = o.size * (1 + o.grow * Math.sqrt(k)) * (k > 0.5 ? 1 - (k - 0.5) * 1.3 : 1); K[a] = o.rx; K[a + 1] = o.al * Math.min(1, k * 7) * (k > 0.55 ? (1 - k) / 0.45 : 1); K[a + 2] = 2; K[a + 3] = o.ry * 7; C[i * 3] = this.c.r; C[i * 3 + 1] = this.c.g; C[i * 3 + 2] = this.c.b; continue; }
      if (o.k) { if (s >= this.max) continue; const i = s++, a = i * 4; P[a] = o.p.x; P[a + 1] = o.p.y; P[a + 2] = o.p.z; P[a + 3] = o.size * (1 + o.grow * Math.sqrt(k)) * (o.k === 2 ? (k > 0.6 ? (1 - k) / 0.4 : 1) * bl : 1); K[a] = o.rx; K[a + 1] = o.al * (o.k === 2 ? 1 : Math.min(1, k * 12) * (1 - k) * (1 - k * 0.3)); K[a + 2] = o.k === 2 ? 1 : o.fl != null ? -Math.max(0, o.p.y - o.fl) - 0.001 : 0; K[a + 3] = o.ry * 7; if (o.k === 1 && !o.to && this.lit !== 1) this.c.multiplyScalar(this.lit); C[i * 3] = this.c.r; C[i * 3 + 1] = this.c.g; C[i * 3 + 2] = this.c.b; continue; }
      if (n >= this.max) continue;
      const sz = o.size * (1 + o.grow * k) * (k > 0.7 ? (1 - k) / 0.3 : 1) * bl;
      this.e.set(o.rx, o.ry, 0); this.q.setFromEuler(this.e); this.s.set(sz, o.flat ? sz * 0.25 : sz, sz);
      this.m.compose(o.p, this.q, this.s); this.mesh.setMatrixAt(n, this.m); this.mesh.setColorAt(n, this.c); n++;
    }
    if (n || this.mesh.count) { this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
    if (s || this.softMesh.geometry.instanceCount) { this.softMesh.geometry.instanceCount = s; for (const b of [this.sP, this.sK, this.sC]) b.needsUpdate = true; } this.softMesh.visible = s > 0;
  }
}

/* ---------------- story props ---------------- */
// the villain: a grumpy thunder cloud with glowing eyes
export function stormCloudMesh(s = 1) {
  const g = new THREE.Group(), r = mulberry(17);
  const mat = new THREE.MeshStandardMaterial({ color: '#434a5e', roughness: 1, emissive: '#151a26', emissiveIntensity: 0.6, flatShading: true });
  const puffs = [];
  for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = r() * 4.2, ps = 1.6 + r() * 1.8; const m = new THREE.Mesh(new THREE.IcosahedronGeometry(ps, 1), mat); m.position.set(Math.cos(a) * d * 1.4, (r() - 0.4) * 1.6, Math.sin(a) * d * 0.6); g.add(m); puffs.push({ m, b: m.position.clone(), ph: r() * 6 }); }
  const eyeM = new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffd23a', emissiveIntensity: 3 });
  const face = new THREE.Group(); face.position.set(0, 0.4, 2.9); g.add(face);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), eyeM); e.scale.set(1.2, 0.7, 0.4); e.position.set(sx * 1.25, 0.3, 0); face.add(e); const br = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 0.4), new THREE.MeshStandardMaterial({ color: '#1d2230' })); br.position.set(sx * 1.25, 0.95, 0.15); br.rotation.z = sx * 0.42; face.add(br); }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.16, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: '#141824' })); mouth.position.set(0, -0.9, 0.1); face.add(mouth);
  g.scale.setScalar(s); g.userData = { puffs, face, eyeM, mouth };
  g.userData.tick = (t) => { for (const p of puffs) { const k = 1 + Math.sin(t * 1.3 + p.ph) * 0.06; p.m.scale.setScalar(k); p.m.position.y = p.b.y + Math.sin(t * 0.9 + p.ph) * 0.15; } face.position.y = 0.4 + Math.sin(t * 1.1) * 0.12; eyeM.emissiveIntensity = 2.6 + Math.sin(t * 6) * 0.6; };
  return g;
}
// hot-air balloon that carries the heroes from island to island (basket floor at y = 0)
export function balloonMesh(c1 = '#ff6b57', c2 = '#ffd04d') {
  const g = new THREE.Group();
  const prof = []; for (let i = 0; i <= 24; i++) { const a = i / 24; const y = a * 4.8; const rr = a < 0.12 ? 0.55 + a * 3.2 : 2.3 * Math.sin(Math.min(Math.PI, (a - 0.05) / 0.95 * Math.PI * 0.92 + 0.25)) * (1 - Math.pow(Math.max(0, a - 0.75) / 0.25, 2) * 0.55); prof.push(new THREE.Vector2(Math.max(0.01, rr), y)); }
  prof.push(new THREE.Vector2(0.001, 4.85));
  const env = new THREE.LatheGeometry(prof, 32); const col = new Float32Array(env.attributes.position.count * 3), A = new THREE.Color(c1), B = new THREE.Color(c2), tmp = new THREE.Color();
  for (let i = 0; i < env.attributes.position.count; i++) { const x = env.attributes.position.getX(i), z = env.attributes.position.getZ(i); const seg = Math.floor(((Math.atan2(z, x) / (Math.PI * 2)) + 1) * 12) % 2; tmp.copy(seg ? A : B); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b; }
  env.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const em = new THREE.Mesh(env, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })); em.position.y = 2.2; em.castShadow = true; g.add(em);
  const wood = new THREE.MeshStandardMaterial({ map: tex('wood'), roughness: 0.8 });
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.9, 0.9, 20, 1, true), new THREE.MeshStandardMaterial({ map: tex('wood'), roughness: 0.8, side: THREE.DoubleSide })); basket.position.y = 0.45; basket.castShadow = true; g.add(basket);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 20), wood); floor.position.y = 0.04; g.add(floor);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.07, 8, 24), new THREE.MeshStandardMaterial({ color: '#7a5233', roughness: 0.8 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.9; g.add(rim);
  const ropeM = new THREE.MeshStandardMaterial({ color: '#c9a46a', roughness: 1 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, x0 = Math.cos(a) * 1.0, z0 = Math.sin(a) * 1.0, x1 = Math.cos(a) * 0.55, z1 = Math.sin(a) * 0.55; const p0 = new V3(x0, 0.9, z0), p1 = new V3(x1, 2.25, z1); const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, p0.distanceTo(p1), 5), ropeM); rp.position.copy(p0).add(p1).multiplyScalar(0.5); rp.lookAt(p1); rp.rotateX(Math.PI / 2); g.add(rp); }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 12), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9 })); flame.position.y = 2.5; g.add(flame);
  g.userData.flame = flame; g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}
// jagged lightning bolt between two points
export function boltMesh(a, b) {
  const pts = [], n = 9, r = mulberry(Math.floor(Math.random() * 1e6));
  for (let i = 0; i <= n; i++) { const k = i / n, p = new V3().lerpVectors(a, b, k); if (i && i < n) p.add(new V3((r() - 0.5) * 2.2, (r() - 0.5) * 0.8, (r() - 0.5) * 2.2)); pts.push(p); }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 40, 0.09, 5, false), new THREE.MeshBasicMaterial({ color: '#f4fbff' })));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 40, 0.32, 6, false), new THREE.MeshBasicMaterial({ color: '#8fc3ff', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })));
  return g;
}

/* ---------------- decorative meshes ---------------- */
const SHARED = {};
function shared(key, make) { if (!SHARED[key]) { SHARED[key] = make(); SHARED[key].userData.shared = true; } return SHARED[key]; }

export function islandMesh(mats, w, d, h, opts = {}) {
  const g = new THREE.Group(); const t = mats.t;
  const top = refine(rbox(w, Math.min(0.55, h), d, 0.24, 3), 1.6);
  const g1 = new THREE.Color(t.grass), g2 = new THREE.Color(t.grass2), seed = (w * 13 + d * 7) % 10;
  { const ox = opts.at ? opts.at[0] : 0, oz = opts.at ? opts.at[1] : 0, dirt = new THREE.Color(t.dirt); colorize(top, (c, x, y, z) => { c.copy(g1).lerp(g2, lawn(x + ox, z + oz) * 0.75); if (y < 0.05) c.lerp(dirt, 0.4); }); }
  worldUV(top, 0.3);
  const topM = new THREE.Mesh(top, opts.topMat ? mats.get(opts.topMat) : mats.get('grass')); topM.position.y = -Math.min(0.55, h) / 2; topM.receiveShadow = true; topM.castShadow = true; g.add(topM);
  if (h > 0.55) { const bg = rbox(w * 0.97, h - 0.45, d * 0.97, 0.2, 2); sideUV(bg, 0.5); const body = new THREE.Mesh(bg, mats.get('dirt')); body.position.y = -0.45 - (h - 0.45) / 2 + 0.05; body.receiveShadow = true; body.castShadow = true; g.add(body); }
  if (opts.under !== false) {
    const depth = opts.depth || Math.min(14, Math.max(2.5, (w + d) * 0.35));
    const rg = rockGeo(w * 0.94, d * 0.94, depth, seed + w);
    const r1 = new THREE.Color(t.rock), r2 = new THREE.Color(t.rock2);
    colorize(rg, (c, x, y) => { c.copy(r1).lerp(r2, Math.min(1, -y / depth * 1.2)); });
    rg.computeVertexNormals();
    const rm = new THREE.Mesh(rg, mats.get('rock')); rm.position.y = -h + 0.02; rm.castShadow = true; rm.receiveShadow = true; g.add(rm);
  }
  return g;
}
// a crown is a shell of leaf cards around a few round lumps with something dark inside; a fir is tiers of drooping branches.
// The light sees the round shape (every card borrows the direction of its lump), the outline is made by the leaves.
function cardGeo(list) {   // { p, n, f, s, w, roll, q, c } : centre, light normal, facing, half size, half width, turn, picture, brightness
  const N = list.length, pos = new Float32Array(N * 12), nor = new Float32Array(N * 12), uv = new Float32Array(N * 8), col = new Float32Array(N * 12), idx = [], X = new V3(), Y = new V3(), A = new V3();
  list.forEach((e, i) => {
    X.set(-e.f.z, 0, e.f.x); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); Y.crossVectors(e.f, X).normalize(); if (e.x) { X.copy(e.x).normalize(); Y.crossVectors(e.f, X).normalize(); }
    const c = Math.cos(e.roll || 0), s2 = Math.sin(e.roll || 0), u0 = (e.q % 2) * 0.5, v0 = e.q > 1 ? 0.5 : 0;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => { const xx = (x * c - y * s2) * e.s, yy = (x * s2 + y * c) * (e.w || e.s); A.copy(e.p).addScaledVector(X, xx).addScaledVector(Y, yy); const j = (i * 4 + k) * 3; pos[j] = A.x; pos[j + 1] = A.y; pos[j + 2] = A.z; nor[j] = e.n.x; nor[j + 1] = e.n.y; nor[j + 2] = e.n.z; uv[(i * 4 + k) * 2] = u0 + (x * 0.5 + 0.5) * 0.5; uv[(i * 4 + k) * 2 + 1] = v0 + (y * 0.5 + 0.5) * 0.5; const q = e.c; col[j] = q[0]; col[j + 1] = q[1]; col[j + 2] = q[2]; });
    const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
function lumpCards(r, lumps, per, size, cy, y0, y1) {
  const out = [], mid = new V3(0, cy, 0);
  for (const [cx, cY, cz, rad] of lumps) for (let i = 0, n = Math.round(per * rad * rad); i < n; i++) {
    const v = 1 - (i + 0.5) / n * 1.72, a = i * 2.39996 + r() * 0.7, h = Math.sqrt(Math.max(0, 1 - v * v)), d = new V3(Math.cos(a) * h, v, Math.sin(a) * h), p = d.clone().multiplyScalar(rad * (0.82 + r() * 0.16)).add(new V3(cx, cY, cz));
    let deep = false; for (const L of lumps) if (L[3] !== rad || L[0] !== cx) { if (Math.hypot(p.x - L[0], p.y - L[1], p.z - L[2]) < L[3] * 0.62) { deep = true; break; } } if (deep) continue;
    const nr = d.clone().multiplyScalar(0.8).addScaledVector(p.clone().sub(mid).normalize(), 0.55).add(new V3(0, 0.3, 0)).normalize(), f = d.clone().add(new V3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.9)).normalize();
    const k = (0.56 + 0.5 * THREE.MathUtils.smoothstep(p.y, y0, y1)) * (0.86 + r() * 0.24), w = r() * 0.16; out.push({ p, n: nr, f, s: size * (0.8 + r() * 0.45), roll: r() * 6.28, q: r() < 0.5 ? 0 : 1, c: [k * (1 + w), k * (1 + w * 0.4), k * (1 - w)] });
  }
  return out;
}
function coreGeo(lumps, k) { const g = mergeGeometries(lumps.map(([x, y, z, q]) => new THREE.IcosahedronGeometry(q * k, 1).translate(x, y, z))); colorize(g, (c, x, y) => c.setScalar(0.34)); return planarUV(g, 2); }
function trunkGeo() {
  return shared('trunk3', () => {
    const limb = (p0, p1, r0, r1, bend, seg = 5) => { const c = new THREE.QuadraticBezierCurve3(new V3(...p0), new V3((p0[0] + p1[0]) / 2 + bend, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2 - bend * 0.6), new V3(...p1)), g = new THREE.TubeGeometry(c, seg, 1, 9, false), P = g.attributes.position, uv = g.attributes.uv, q = new V3();
      for (let i = 0; i < P.count; i++) { const t = Math.floor(i / 10) / seg; c.getPointAt(Math.min(1, t), q); const k = r0 + (r1 - r0) * Math.pow(t, 0.7) + (t === 0 && p0[1] < 0.1 ? 0.1 : 0); P.setXYZ(i, q.x + (P.getX(i) - q.x) * k, q.y + (P.getY(i) - q.y) * k, q.z + (P.getZ(i) - q.z) * k); uv.setXY(i, uv.getY(i) * 0.8, t * 1.1); } g.computeVertexNormals(); return g; };
    return mergeGeometries([limb([0, -0.05, 0], [0.05, 2.3, 0.02], 0.2, 0.11, 0.09), limb([0.03, 1.25, 0], [0.62, 2.15, 0.2], 0.09, 0.05, 0.05, 3), limb([0.02, 1.5, 0], [-0.5, 2.3, -0.32], 0.08, 0.045, -0.05, 3)]); });
}
const mk = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; };
export function treeMesh(mats, s = 1, seed = 1) {
  const v = Math.abs(Math.floor(seed)) % 6, g = new THREE.Group(), L = shared.lumps || (shared.lumps = []);
  if (!L[v]) { const r = mulberry(v * 977 + 13); L[v] = [[0, 2.62, 0, 0.98]]; const n = 4 + v % 3; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r() * 0.8, d = 0.62 + r() * 0.28; L[v].push([Math.cos(a) * d, 2.05 + r() * 0.75, Math.sin(a) * d, 0.52 + r() * 0.22]); } }
  g.add(mk(trunkGeo(), mats.get('bark')), mk(shared('core' + v, () => coreGeo(L[v], 0.74)), mats.get('hedge'), false), mk(shared('crown' + v, () => cardGeo(lumpCards(mulberry(v * 31 + 5), L[v], 78, 0.34, 2.3, 1.5, 3.3))), mats.get(v % 2 ? 'foliage' : 'foliage2')));
  g.scale.setScalar(s); return g;
}
export function pineMesh(mats, s = 1) {
  const g = new THREE.Group(), trunk = mk(trunkGeo(), mats.get('bark')); trunk.scale.set(0.8, 0.8, 0.8); g.add(trunk);
  g.add(mk(shared('fircore', () => { const c = mergeGeometries([0, 1, 2].map(i => new THREE.ConeGeometry(0.5 - i * 0.13, 1.5, 9, 1, true).translate(0, 1.5 + i * 0.85, 0))); colorize(c, k => k.setRGB(0.10, 0.17, 0.10)); return planarUV(c, 2); }), mats.get('hedgeplain'), false));
  g.add(mk(shared('fir', () => {
    const r = mulberry(19), out = [], T = 11;
    for (let t = 0; t < T; t++) { const k = t / (T - 1), y = 0.95 + k * 2.75, R = 1.22 * (1 - k * 0.8), n = Math.round(15 - k * 8);
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 + t * 0.7 + r() * 0.3, dr = 0.55 - k * 0.2 + (r() - 0.5) * 0.18, o = new V3(Math.cos(a) * Math.cos(dr), -Math.sin(dr), Math.sin(a) * Math.cos(dr)), up = new V3(Math.cos(a) * Math.sin(dr), Math.cos(dr), Math.sin(a) * Math.sin(dr)), side = new V3().crossVectors(up, o), f = up.clone().applyAxisAngle(o, (r() - 0.5) * 1.1), q = (0.62 + 0.5 * k) * (0.86 + r() * 0.24), len = R * (0.92 + r() * 0.16);
        out.push({ p: new V3(0, y, 0).addScaledVector(o, len * 0.5), n: new V3(Math.cos(a) * 0.62, 0.72, Math.sin(a) * 0.62).normalize(), f, x: o, s: len * 0.54, w: len * 0.5, q: 2 + (i & 1), c: [q, q, q] }); } }
    return cardGeo(out); }), mats.get('needles')));
  g.scale.setScalar(s); return g;
}
export function bushMesh(mats, s = 1, seed = 2) {
  const v = Math.abs(Math.floor(seed)) % 3, g = new THREE.Group(), L = [[0, 0.34, 0, 0.42], [0.36, 0.26, 0.14, 0.32], [-0.32, 0.25, 0.2, 0.3], [0.05, 0.24, -0.34, 0.31]].map(q => [q[0] * (1 + v * 0.12), q[1], q[2], q[3]]);
  g.add(mk(shared('bcore' + v, () => coreGeo(L, 0.78)), mats.get('hedge'), false), mk(shared('bush' + v, () => cardGeo(lumpCards(mulberry(v * 17 + 3), L, 150, 0.19, 0.1, 0, 0.6))), mats.get(v % 2 ? 'foliage' : 'foliage2')));
  g.scale.setScalar(s); return g;
}
export function rockMesh(mats, s = 1) {
  const m = new THREE.Mesh(shared('rockd', () => { const g = new THREE.DodecahedronGeometry(0.5, 0); return g; }), mats.get('stoneplain'));
  m.material = mats.get('stoneplain'); m.scale.set(s, s * 0.7, s * 0.9); m.rotation.y = s * 7; m.castShadow = true; m.receiveShadow = true; return m;
}
function bladeGeo() {   // three blades from one root
  return shared('blade3', () => {
    const pos = [], uv = [], nor = [], idx = [];
    [[0, 0.02, 1], [2.2, 0.05, 0.8], [4.3, 0.045, 0.66]].forEach(([a, off, k], b) => { const c = Math.cos(a), s = Math.sin(a), o = pos.length / 3; for (const [h, w] of [[0, 0.03], [0.5, 0.024], [1, 0]]) for (const e of h === 1 ? [0] : [-1, 1]) { const x = e * w, z = off + h * h * 0.3; pos.push(x * c + z * s, h * k, z * c - x * s); uv.push(b / 3, h); const n = new V3(s * 0.32, 1, c * 0.32).normalize(); nor.push(n.x, n.y, n.z); } idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  });
}
// a lawn that keeps the colour of the ground under it and only gets lighter towards the tips; patches of 18 m, so what is behind you isn't drawn
export function grassField(mats, pts, theme) {
  const old = mats._blade, mat = old || (mats._blade = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide })), grp = new THREE.Group(), cells = new Map(); if (!old) mat.defines = { STANDARD: '', PK_LEAF: '' };
  if (!old) mat.onBeforeCompile = sh => {
    sh.uniforms.uWind = WIND; sh.uniforms.uFeet = FEET;
    sh.vertexShader = 'uniform float uWind; uniform vec4 uFeet[4]; varying float vGH;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vGH = uv.y; vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float gd = 1.0 - smoothstep(34.0, 52.0, distance(pkBend(root.xyz), cameraPosition));
      vec4 wp = modelMatrix * instanceMatrix * vec4(transformed * gd, 1.0); float bend = uv.y * uv.y;
      float gust = sin(uWind * 1.1 + root.x * 0.16 + root.z * 0.11) * 0.5 + 0.5;
      vec2 wv = vec2(sin(uWind * 1.9 + root.x * 0.55 + root.z * 0.35) * 0.6 + sin(uWind * 5.3 + root.x * 2.3 + root.z) * 0.22, cos(uWind * 1.4 + root.z * 0.5) * 0.4) * (0.45 + gust * 0.9);
      wp.xz += wv * bend * 0.07;
      for (int i = 0; i < 4; i++) { vec4 P = uFeet[i]; vec2 dd = root.xz - P.xz; float dl = length(dd); float near = step(abs(root.y - P.y), 1.2) * (1.0 - smoothstep(0.2, 0.85, dl)) * P.w;
        wp.xz += dd / max(dl, 0.05) * near * 0.3 * bend; wp.y -= near * bend * 0.17; }
      wp.xyz = pkBend(wp.xyz); vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'varying float vGH;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', LEAF_NORMAL).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(0.66, 0.70, 0.62), vec3(1.20, 1.14, 0.96), vGH);');
  };
  if (!old) { mat.customProgramCacheKey = () => 'grassBlades'; weatherize(mat); }
  for (const p of pts) { const k = Math.floor(p[0] / 18) + ',' + Math.floor(p[1] / 18) + ',' + Math.floor(p[2] / 18); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(p); }
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), qn = new THREE.Quaternion(), sc = new V3(), at = new V3(), c = new THREE.Color(), up = new V3(0, 1, 0), g1 = new THREE.Color(theme.grass), g2 = new THREE.Color(theme.grass2), dry = new THREE.Color('#e6d58c');
  for (const L of cells.values()) {
    const m = new THREE.InstancedMesh(bladeGeo(), mat, L.length); let i = 0;
    for (const [x, y, z, r, N, h2] of L) { const nz = h2 ?? lawn(x, z), tall = noise.noise(x * 0.9 + 9, z * 0.9) * 0.5 + 0.5; q.setFromAxisAngle(up, r * 6.283); if (N) q.premultiply(qn.setFromUnitVectors(up, at.set(N[0], N[1], N[2]))); const h = (0.1 + tall * tall * 0.13 + ((r * 7.3) % 1) * 0.06) * (((r * 57.1) % 1) < 0.03 ? 1.7 : 1), w = 0.8 + ((r * 13.1) % 1) * 0.6; sc.set(w, h, w); mx.compose(at.set(x, y - 0.01, z), q, sc); m.setMatrixAt(i, mx);
      c.copy(g1).lerp(g2, nz * 0.75).lerp(dry, ((r * 31.7) % 1) < 0.1 ? 0.3 : 0).multiplyScalar(0.93 + ((r * 3.7) % 1) * 0.14); m.setColorAt(i++, c); }
    m.castShadow = false; m.receiveShadow = true; m.computeBoundingSphere(); m.boundingSphere.radius += 0.6; grp.add(m);
  }
  return grp;
}
const lawn = (x, z) => noise.noise(x * 0.16, z * 0.16) * 0.5 + 0.5;   // light and dark patches, the same for the ground and the blades
// little meadow flowers: five petals round a yellow heart; one mesh for a whole level (list: [x, y, z, kind])
export function flowerField(mats, list) {
  const geo = shared('flower', () => {
    const parts = [], col = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
    parts.push(col(new THREE.CylinderGeometry(0.008, 0.012, 0.2, 4, 1, true).translate(0, 0.1, 0), [0.2, 0.42, 0.12]));
    for (let i = 0; i < 5; i++) { const p = new THREE.CircleGeometry(0.036, 6); p.scale(0.8, 1.25, 1); p.translate(0, 0.045, 0); p.rotateX(-1.25); p.rotateY(i * 1.2566); p.translate(0, 0.2, 0); parts.push(col(p, [2, 2, 2])); }
    parts.push(col(new THREE.SphereGeometry(0.02, 6, 4).translate(0, 0.208, 0), [1, 0.6, 0.08])); return mergeGeometries(parts); });
  const mat = mats._petal || (mats._petal = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide, vertexColors: true }));   // petals are marked by a colour above 1: only they take the flower's own colour
  mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', 'vColor = color.r > 1.5 ? instanceColor.xyz : color.xyz;'); };
  mat.customProgramCacheKey = () => 'flower';
  const M = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), cols = ['#ffffff', '#ffe27a', '#ff9fcb', '#ff8d7a', '#b79aff', '#8fd0ff'];
  const up = new V3(0, 1, 0), qn = new THREE.Quaternion();
  list.forEach((p, i) => { const r = p[5] ?? Math.abs(Math.sin(p[0] * 91.7 + p[2] * 47.3)); e.set((r - 0.5) * 0.5, r * 40, 0); const k = 0.95 + r * 0.6; q.setFromEuler(e); if (p[4]) q.premultiply(qn.setFromUnitVectors(up, new V3(...p[4]))); m.compose(new V3(p[0], p[1], p[2]), q, new V3(k, k, k)); M.setMatrixAt(i, m); M.setColorAt(i, c.set(cols[p[3] % cols.length])); });
  M.receiveShadow = true; M.computeBoundingSphere(); return M;
}

/* in-world sign with canvas text */
export function signTexture(lines, opts = {}) {
  const w = 1024, h = opts.h || 512, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = opts.bg || '#f6ead2'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(120,80,40,.35)'; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18);
  g.fillStyle = opts.fg || '#3a2a1c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const font = 'ui-rounded,"SF Pro Rounded","Nunito","Segoe UI",system-ui,sans-serif';
  const ls = Array.isArray(lines) ? lines : String(lines).split('\n');
  let size = opts.size || 72; g.font = `800 ${size}px ${font}`;
  const maxW = w - 110; const wrap = []; for (const L of ls) { const words = L.split(' '); let cur = ''; for (const wd of words) { const tst = cur ? cur + ' ' + wd : wd; if (g.measureText(tst).width > maxW && cur) { wrap.push(cur); cur = wd; } else cur = tst; } wrap.push(cur); }
  while (wrap.length * size * 1.25 > h - 80 && size > 30) { size -= 4; g.font = `800 ${size}px ${font}`; }
  const lh = size * 1.25, y0 = h / 2 - (wrap.length - 1) * lh / 2;
  wrap.forEach((L, i) => g.fillText(L, w / 2, y0 + i * lh));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.perLevel = true; return t;
}

/* name label sprite */
export function labelSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.scale(2, 2);
  g.font = '800 33px ui-rounded,"Nunito","Segoe UI",system-ui,sans-serif'; const nw = Math.min(196, g.measureText(text).width), tw = nw + 54, x = 128 - tw / 2;
  g.fillStyle = 'rgba(20,35,60,.6)'; g.beginPath(); g.roundRect(x, 8, tw, 48, 24); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(x + 22, 32, 8.5, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, x + 36, 33.5, nw);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.perLevel = true;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); s.scale.set(1.6, 0.4, 1); s.renderOrder = 5; return s;
}

/* ---------------- character ---------------- */
export const HATS = ['none', 'beanie', 'cap', 'party', 'crown', 'flower', 'bow', 'viking', 'cowboy', 'tophat', 'chef', 'headphones', 'bunny', 'cat', 'pirate', 'halo', 'santa', 'wizard', 'helmet', 'antlers', 'mushroom'];
export const EYES = ['round', 'big', 'sleepy', 'angry', 'happy'], EYES2 = ['round', 'lash', 'big', 'sleepy', 'angry', 'happy', 'button'];
export const ACCS = ['none', 'glasses', 'shades', 'mustache', 'beard', 'bandaid'], ACCS2 = ['none', 'glasses', 'shades', 'mustache', 'beard', 'freckles', 'bandaid'];
export const FITS = ['none', 'overalls', 'suit', 'cape', 'scarf', 'backpack', 'stripes', 'jacket', 'knight', 'lifevest'];
const HEX = /^#[0-9a-f]{6}$/i;
export const FACE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+(#[A-Za-z0-9+/=]+)?$/;
// a character's look: body colour, hat, eyes, face accessory, outfit, shoes and an optional photo face
// people have a few more things to choose. What somebody did not choose is made up from the rest, always the same way
const COVERS = ['beanie', 'cap', 'viking', 'cowboy', 'tophat', 'chef', 'pirate', 'santa', 'wizard', 'helmet', 'mushroom'];
// people nobody made: every third one is an animal or a robot, and they come in all sizes
const CROWD = ['real'], CROWDB = ['mid', 'round', 'tall', 'mid', 'slim', 'big', 'short', 'mid', 'strong', 'tall', 'round'];
// how high somebody's voice is, in hertz: big people speak low, small ones high, and a frog is a frog
const VOX = { mid: 290, slim: 340, tall: 255, big: 205, round: 180, short: 400, strong: 160 }, VOXB = { cat: 520, dog: 270, bear: 130, panda: 175, fox: 380, rabbit: 560, monkey: 470, pig: 225, frog: 140, alien: 610, robot: 112 };
export function voiceOf(l) { const o = normLook(l); if (o.k !== 'human') return 0; return Math.round((VOXB[o.shape3 ? '' : o.head] || VOX[o.build] || 290) * (o.eyes === 'lash' ? 1.32 : 1) * (VOXB[o.head] && !o.shape3 ? { round: 0.86, big: 0.9, short: 1.12, slim: 1.06 }[o.build] || 1 : 1)); }
export function normLook(l) {
  if (!l || typeof l === 'string') l = { c: l || '#ff8a5b' }; const hex = (x, d) => HEX.test(x || '') ? x : d, one = (x, L, d) => L.includes(x) ? x : d;
  const o = { c: hex(l.c, '#ff8a5b'), hat: one(l.hat, HATS, 'none'), eyes: one(l.eyes, EYES2, 'round'), acc: one(l.acc, ACCS2, 'none'), fit: FITS.includes(l.fit) || CLOTHES.includes(l.fit) ? l.fit : 'none', shoe: hex(l.shoe, '#2d3445'), p: typeof l.p === 'string' && /^[a-z]{2,8}$/.test(l.p) ? l.p : 'hop', face: typeof l.face === 'string' && l.face.length < 90000 && FACE_RE.test(l.face) ? l.face : null, k: one(l.k, KINDS, 'human') };
  let h = 7; if (o.k === 'human' && !(l.hair && l.skin)) for (const q of [o.c, o.hat, o.eyes, o.fit, o.acc]) for (let i = 0; i < q.length; i++) h = Math.imul(h ^ q.charCodeAt(i), 16777619) >>> 0; const d = (L, n) => L[(h >>> n) % L.length];
  const own = !!(l.hair || l.skin || l.build || l.stuff); o.stuff = one(l.stuff, STUFFS, 'soft'); o.head = one(l.head, HEADK, o.stuff !== 'soft' ? 'toy' : own ? 'real' : d(CROWD, 9)); o.fs = one(l.fs, FACEK, d(FACEK, 5)); o.gait = one(l.gait, GAITK, own ? 'normal' : d(GAITK, 24)); o.build = one(l.build, BUILDS, own ? 'mid' : d(CROWDB, 13)); o.skin = hex(l.skin, d(SKINS.slice(0, 8), 3)); o.hair = one(l.hair, HAIR, d(HAIR.slice(0, 15), 7)); o.hairc = hex(l.hairc, d(HAIRC.slice(0, 8), 11)); if (o.k === 'human' && !l.hair && o.eyes === 'round' && LONGHAIR.includes(o.hair)) o.eyes = 'lash'; o.iris = hex(l.iris, d(IRIS, 15)); o.pants = one(l.pants, PANTS, d(PANTS.slice(0, 3), 18)); o.pantc = hex(l.pantc, d(PANTC, 21)); o.shoek = one(l.shoek, SHOEK, 'sneaker'); for (const k of ['ca', 'cb', 'ct']) if (HEX.test(l[k] || '')) o[k] = l[k]; // own colours for jacket, tie and shirt
  o.shape3 = o.face ? o.face.split('#')[1] || 'flat' : ''; if (isBeast(o.head) && !o.shape3) { o.hair = 'none'; o.stuff = 'soft'; if (o.acc !== 'glasses' && o.acc !== 'shades') o.acc = 'none'; if (!l.skin) o.skin = furOf(o.head); if (!l.iris) o.iris = irisOf(o.head); } o.capped = COVERS.includes(o.hat); o.beard = o.acc === 'beard' || o.acc === 'mustache' ? o.acc : ''; return o;
}
// soft "gummy" look: a warm fresnel rim on top of the physical material
// soft dough: light wraps round it and shines through a little, with a bright edge
// What the friends and their clothes are made of: 1 felt, 2 denim, 3 knitted wool, 4 woven cloth. The threads are worked out in the
// shader from the place on the body, so they need no pictures; far away they fade out before they can flicker.
const FAB_FS = `varying vec3 vPkO; varying vec2 vPkU;
  float pkh( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
  float pkn( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( pkh( i ), pkh( i + vec3( 1, 0, 0 ) ), f.x ), mix( pkh( i + vec3( 0, 1, 0 ) ), pkh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( pkh( i + vec3( 0, 0, 1 ) ), pkh( i + vec3( 1, 0, 1 ) ), f.x ), mix( pkh( i + vec3( 0, 1, 1 ) ), pkh( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
  vec2 pkFab( vec3 p, vec3 q ) { // height and how dark the valleys are
    #if PK_FAB == 1
      vec3 w = q + ( vec3( pkn( q * 41.0 ), pkn( q * 41.0 + 7.0 ), pkn( q * 41.0 + 13.0 ) ) - 0.5 ) * 0.030; return vec2( pkn( w * vec3( 210.0, 90.0, 210.0 ) ) * 0.55 + pkn( w.zxy * vec3( 230.0, 95.0, 230.0 ) ) * 0.45, 0.15 );
    #else
      #if PK_FMAP == 0
        vec2 u = vec2( atan( q.x, q.z + 1e-4 ) * 0.36, q.y );
      #elif PK_FMAP == 1
        vec2 u = vPkU;
      #else
        vec2 u = q.xy;
      #endif
      #if PK_FAB == 2
        float t = sin( ( u.x + u.y ) * 330.0 ) * 0.5 + 0.5; return vec2( t * ( 0.75 + 0.5 * pkn( vec3( u * vec2( 70.0, 260.0 ), 1.0 ) ) ), 0.26 );
      #elif PK_FAB == 3
        vec2 w = vec2( u.x * 26.0, u.y * 30.0 ); float c = abs( fract( w.x ) - 0.5 ) * 2.0; float r = fract( w.y + c * 0.55 ); return vec2( ( 1.0 - pow( abs( r - 0.5 ) * 2.0, 2.0 ) ) * ( 0.45 + 0.55 * sin( c * 3.1416 ) ) * 1.9 + pkn( q * 120.0 ) * 0.3, 0.34 );
      #else
        vec2 w = u * 300.0; return vec2( ( sin( w.x ) * sin( w.y ) * 0.5 + 0.5 ) * 0.8 + pkn( q * 60.0 ) * 0.4, 0.16 );
      #endif
    #endif
  }\n`;
const FAB_AMP = [0, 0.0010, 0.0017, 0.0080, 0.0014];
// map: 0 wraps round the body, [a, b] = the lengths of a ring (a torus), 'flat' = straight on
export const LOOK = { fabric: true };
function fabric(sh, n, map) {
  if (!LOOK.fabric) { sh.fragmentShader = 'const vec2 pkF = vec2( 0.5, 0.0 );\n' + sh.fragmentShader; return; }
  const uv = Array.isArray(map) ? `uv * vec2( ${map[0].toFixed(3)}, ${map[1].toFixed(3)} )` : 'uv'; sh.vertexShader = 'varying vec3 vPkO; varying vec2 vPkU;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPkO = position; vPkU = ' + uv + ';'); sh.fragmentShader = '#define PK_FAB ' + n + '\n#define PK_FMAP ' + (Array.isArray(map) ? 1 : map ? 2 : 0) + '\n' + FAB_FS + sh.fragmentShader
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    float pkFade = 1.0 - smoothstep( ${n === 3 ? '0.012, 0.030' : n === 1 ? '0.0035, 0.0105' : '0.0028, 0.0085'}, length( fwidth( vPkO ) ) ); vec2 pkF = vec2( 0.5, 0.0 );
    if ( pkFade > 0.01 ) { pkF = pkFab( vPkO, vPkO ); float hx = dFdx( pkF.x ), hy = dFdy( pkF.x ); vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dt = dot( sx, r1 ); vec3 g = sign( dt ) * ( hx * r1 + hy * r2 ); normal = normalize( abs( dt ) * normal - ${FAB_AMP[n]} * pkFade * g ); diffuseColor.rgb *= mix( 1.0, 1.0 - pkF.y + pkF.y * 1.5 * pkF.x, pkFade ); }`);
}
// clothes: a standard material with threads
// a lens of sunglasses: round, a little flat on top, narrower towards the nose at the bottom
function lensGeo(w, h, d, side) { const P = [], n = 40; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), y = Math.sign(s) * Math.pow(Math.abs(s), s > 0 ? 0.62 : 0.86); let x = Math.sign(c) * Math.pow(Math.abs(c), 0.74); if (y < 0 && x * side < 0) x *= 1 + y * 0.22; P.push(new THREE.Vector2(x * w / 2, y * h / 2)); } return new THREE.ExtrudeGeometry(new THREE.Shape(P), { depth: d, bevelEnabled: true, bevelThickness: d * 0.4, bevelSize: d * 0.35, bevelSegments: 2, curveSegments: 1 }); }
const CLOTH = (c, r, n, map, o = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o)); m.onBeforeCompile = sh => { fabric(sh, n, map); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { float rv = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 3.0 ); totalEmissiveRadiance += diffuseColor.rgb * rv * 0.22; }`); }; m.customProgramCacheKey = () => 'cloth' + n + '|' + (map || '') + LOOK.fabric; return m; };
function gummy(mat, k = 0.42) {
  mat.defines = Object.assign(mat.defines || { STANDARD: '' }, { PK_DOUGH: '' });
  mat.onBeforeCompile = sh => { fabric(sh, 1); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), 0.045); float rimv = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.8) * ( 0.8 + 0.4 * pkF.x ); totalEmissiveRadiance += diffuseColor.rgb * (0.045 + rimv * ${(k * 0.5).toFixed(2)}) + vec3(1.0, 0.92, 0.85) * rimv * 0.035; }`); };
  mat.customProgramCacheKey = () => 'gummyF' + k + LOOK.fabric; return mat;
}
const BFONT = '900 54px ui-rounded,"Nunito","Segoe UI","Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",system-ui,sans-serif';
function bubbleTex(text) {
  const m = document.createElement('canvas').getContext('2d'); m.font = BFONT; const tw = Math.max(98, Math.min(560, m.measureText(text).width + 56));
  const c = document.createElement('canvas'); c.width = Math.ceil(tw + 12); c.height = 160; const g = c.getContext('2d'), x = 4, cx = c.width / 2;
  g.font = BFONT; g.fillStyle = 'rgba(30,40,60,.25)'; g.beginPath(); g.roundRect(x + 4, 18, tw, 98, 44); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(x, 12, tw, 98, 44); g.fill(); g.beginPath(); g.moveTo(cx - 20, 104); g.lineTo(cx, 150); g.lineTo(cx + 24, 104); g.fill();
  g.fillStyle = '#26324a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + tw / 2, 63, tw - 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.aspect = c.width / c.height; return t;
}
const BODY_PROFILE = [[0, 0], [0.24, 0.015], [0.35, 0.08], [0.405, 0.21], [0.42, 0.37], [0.41, 0.5], [0.385, 0.59], [0.345, 0.65], [0.27, 0.69], [0.16, 0.712], [0.001, 0.72]];
// the old one-piece bean: kept to re-seat face parts that were placed on it
const BEAN_PROFILE = [[0.42, 0.42], [0.41, 0.68], [0.385, 0.92], [0.335, 1.1], [0.25, 1.24], [0.13, 1.33], [0.001, 1.36]];
const HEAD_R = 0.32, HEAD_Y = 0.44, HEAD_SY = 0.97, HEAD_SZ = 0.95, FACE_Y = 0.39;
function beanR(y) { const py = y + 0.68, P = BEAN_PROFILE; if (py <= P[0][1]) return P[0][0]; for (let i = 1; i < P.length; i++) if (py <= P[i][1]) { const a = P[i - 1], b = P[i], t = (py - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * t; } return 0; }
function headZ(x, y) { const dy = (y - HEAD_Y) / HEAD_SY; return HEAD_SZ * Math.sqrt(Math.max(0, HEAD_R * HEAD_R - x * x - dy * dy)); }
// move a face part (face-group space) from the old bean surface onto the round head, keeping its depth
function seat(o) { const x = o.position.x, yo = o.position.y + 0.36, bz = Math.sqrt(Math.max(0, beanR(yo) ** 2 - x * x)); o.position.z += headZ(x, o.position.y + FACE_Y) - bz; }
function headGeo() { return shared('headSphere', () => { const g = new THREE.SphereGeometry(HEAD_R, 40, 28); g.scale(1, HEAD_SY, HEAD_SZ); g.translate(0, HEAD_Y, 0); return g; }); }
function bodyGeo() {
  return shared('bodyLathe', () => {
    const curve = new THREE.SplineCurve(BODY_PROFILE.map(p => new THREE.Vector2(p[0], p[1])));
    const g = new THREE.LatheGeometry(curve.getPoints(40), 48); g.translate(0, -0.68, 0); return g;
  });
}
// a shell that hugs the lower part of the body (outfits)
function shellGeo(key, top, grow = 1.035) {
  return shared(key, () => {
    const pts = new THREE.SplineCurve(BODY_PROFILE.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(40).filter(p => p.y <= top).map(p => new THREE.Vector2(p.x * grow, p.y));
    const g = new THREE.LatheGeometry(pts, 40); g.translate(0, -0.68, 0); return g;
  });
}
// photo face: the front of the head, planar-projected so a square photo wraps onto the bean like a sticker
const FW = 0.62, FY0 = 0.12, FH = 0.62, MOUTH_V = 0.27;
function faceGeo2(H) { return shared('faceDecal' + H.key, () => { const headP = H.P; const nu = 48, nv = 48, W = H.real ? 0.470 : 0.57, Y0 = 0.075, FH2 = 0.60, pos = [], uv = [], X = [], p = [0, 0, 0]; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const az = (i / nu - 0.5) * 2.5, el = -1.25 + j / nv * 2.25; headP(az, el, p); const x = p[0], y = p[1] - 0.44, z = p[2], l = Math.hypot(x, y, z); pos.push(x * (1 + 0.004 / l), 0.44 + y * (1 + 0.004 / l), z * (1 + 0.004 / l)); uv.push(0.5 + x / W, (p[1] - Y0) / FH2); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if ([a, b, c, d].every(q => uv[q * 2] > -0.03 && uv[q * 2] < 1.03 && uv[q * 2 + 1] > -0.03 && uv[q * 2 + 1] < 1.03)) X.push(a, b, d, a, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(X); g.computeVertexNormals(); return g; }); }
function faceGeo() {
  return shared('faceDecal', () => {
    const src = headGeo(), P = src.attributes.position, N = src.attributes.normal, idx = src.index;
    const pos = [], nrm = [], uv = [], out = [], map = new Map();
    const use = i => { if (map.has(i)) return map.get(i); const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = pos.length / 3; pos.push(x * 1.014, HEAD_Y + (y - HEAD_Y) * 1.014, z * 1.014); nrm.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(0.5 + x / FW, (y - FY0) / FH); map.set(i, k); return k; };
    for (let t = 0; t < idx.count; t += 3) {
      const tri = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
      if (tri.every(i => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), u = 0.5 + x / FW, v = (y - FY0) / FH; return z > 0.04 && u > -0.03 && u < 1.03 && v > -0.03 && v < 1.03; })) out.push(...tri.map(use));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(out); return g;
  });
}
// decode a stored face photo into an oval-masked texture
export function faceTexture(url, cb) {
  const img = new Image();
  img.onload = () => {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    if (url.includes('#')) { const q = document.createElement('canvas'); q.width = q.height = 1; q.getContext('2d').drawImage(img, img.width * 0.30, img.height * 0.50, 4, 4, 0, 0, 1, 1); g.imageSmoothingEnabled = true; g.drawImage(q, 0, 0, 1, 1, 0, 0, S, S); g.drawImage(img, S * 0.110, S * 0.080, S * 0.780, S * 0.910); } else g.drawImage(img, 0, 0, S, S); // (the picture of a head is laid out in another way)
    const m = document.createElement('canvas'); m.width = m.height = S; const mg = m.getContext('2d');
    mg.translate(S / 2, S / 2); mg.scale(0.9, 1); const gr = mg.createRadialGradient(0, 0, S * 0.4, 0, 0, S * 0.5); gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)'); mg.fillStyle = gr; mg.fillRect(-S, -S, S * 2, S * 2);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; cb(t);
  };
  img.onerror = () => cb(null);
  img.src = url;
}
const MAT = (c, r = 0.6, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o));
export class CharacterView {
  constructor(scene, look, name) {
    this.scene = scene; const L = this.look = normLook(look); this.color = new THREE.Color(L.c);
    this.mat = gummy(new THREE.MeshStandardMaterial({ color: this.color, roughness: 0.44 }));
    this.matDark = gummy(new THREE.MeshStandardMaterial({ color: this.color.clone().multiplyScalar(0.86), roughness: 0.55 }), 0.3);
    this.shoeMat = MAT(L.shoe, 0.6); this.matBelly = gummy(new THREE.MeshStandardMaterial({ color: this.color.clone().lerp(new THREE.Color('#ffffff'), 0.5), roughness: 0.5 }), 0.3);
    this.root = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.inner);
    this.chest = new THREE.Group(); this.inner.add(this.chest); this.kind = L.k; this.fabric = LOOK.fabric; if (L.k === 'human') this.human(L); else this.bean(L);
    this.auraMat = new THREE.MeshBasicMaterial({ color: '#ff4a5a', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); this.auras = [];
    for (let i = 0; i < 2; i++) { const a = new THREE.Mesh(shared('aura', () => new THREE.SphereGeometry(0.24, 14, 10)), this.auraMat); a.visible = false; a.renderOrder = 3; this.limbs.add(a); this.auras.push(a); }
    scene.add(this.root);
    if (name) { this.label = labelSprite(name, '#' + this.color.getHexString()); this.label.position.y = this.labelY(); this.root.add(this.label); }
    // anim state
    this.tilt = new V3(); this.tiltV = new V3(); this.squash = 0; this.squashV = 0; this.prevVel = new V3(); this.walk = 0; this.blinkT = 2 + Math.random() * 3; this.blink = 0; this.idleT = 0; this.idleAct = 0; this.idleA = 0;
    this.flopQ = new THREE.Quaternion(); this.flopBlend = 0; this.flopT = 0; this.bubble = null; this.up = new V3(0, 1, 0); this._yq = new THREE.Quaternion(); this._fq = new THREE.Quaternion();
    this.yaw = 0; this.wasGround = true; this.footPos = [new V3(), new V3()]; this.time = Math.random() * 10;
    this._v = new V3(); this._q = new THREE.Quaternion(); this._m = new THREE.Matrix4();
    this.setHat(L.hat); this.setAcc(L.acc); this.setFit(L.fit); this.setFace(L.face);
  }
  // somebody with arms and legs: one skin (people.js) and the places where hats, glasses and capes go
  human(L) {
    this.head = new THREE.Group(); this.chest.add(this.head); this.headYaw = 0; this.headPitch = 0; this.face = new THREE.Group(); this.face.position.y = FACE_Y; this.head.add(this.face); this.eyes = []; this.pupils = []; this.lids = []; this.brows = []; this.arcs = []; this.xEyes = []; this.cheeks = [];
    this.mood = ''; this.voice = 0; this.vk = 0; this.acc = new THREE.Group(); this.head.add(this.acc); this.fit = new THREE.Group(); this.chest.add(this.fit); this.talkU = { value: 0 }; this.talkT = 0; this.photo = null; this.hat = new THREE.Group(); this.hat.position.y = 0.69; this.hat.scale.setScalar(1.09); this.head.add(this.hat);
    this.legs = [new THREE.Group(), new THREE.Group()]; this.feet = [new THREE.Group(), new THREE.Group()]; this.limbs = this.limbs || new THREE.Group(); if (!this.limbs.parent) this.scene.add(this.limbs); this.arms = [new THREE.Group(), new THREE.Group()]; this.hands = [new THREE.Group(), new THREE.Group()]; this.belly = { visible: false }; this.body = {}; this.mouth = new THREE.Object3D(); this.mouthO = new THREE.Object3D(); this.person = new Person(this, L);
  }
  bean(L) {
    this.person = null; const body = new THREE.Mesh(bodyGeo(), this.mat); body.castShadow = true; body.receiveShadow = true; this.inner.add(body); this.body = body;
    this.belly = new THREE.Mesh(shared('belly', () => { const g = new THREE.SphereGeometry(0.3, 48, 32); g.scale(1, 1.2, 0.5); return g; }), this.matBelly); this.belly.position.set(0, -0.2, 0.235); this.inner.add(this.belly);
    // head: everything on it turns together when the player looks around
    this.head = new THREE.Group(); this.inner.add(this.head); this.headYaw = 0; this.headPitch = 0;
    const skull = this.skull = new THREE.Mesh(headGeo(), this.mat); skull.castShadow = true; skull.receiveShadow = true; this.head.add(skull);
    const neck = this.neck = new THREE.Mesh(shared('neck', () => new THREE.CylinderGeometry(0.115, 0.13, 0.22, 20).translate(0, 0.1, 0)), this.matDark); neck.castShadow = true; this.inner.add(neck);
    const face = this.face = new THREE.Group(); face.position.set(0, FACE_Y, 0); this.head.add(face);
    const eyeW = MAT('#ffffff', 0.1), eyeB = this.eyeB = MAT('#12151f', 0.06);
    this.eyes = []; this.pupils = []; this.lids = []; this.brows = []; this.arcs = []; this.xEyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(shared('eye', () => new THREE.SphereGeometry(0.085, 28, 20)), eyeW); e.position.set(s * 0.13, 0.02, 0.34); e.scale.set(1, 1.15, 0.6); face.add(e); this.eyes.push(e);
      const p = new THREE.Mesh(shared('pupil', () => new THREE.SphereGeometry(0.048, 24, 18)), eyeB); p.position.set(s * 0.13, 0.015, 0.385); p.scale.set(1, 1.15, 0.5); face.add(p); this.pupils.push(p);
      const hl = new THREE.Mesh(shared('hl', () => new THREE.SphereGeometry(0.016, 8, 6)), eyeW); hl.position.set(s * 0.13 + 0.018, 0.045, 0.405); face.add(hl); p.userData.hl = hl;
      p.userData.home = p.position.clone();
      // knocked-out "X" eyes
      const x = new THREE.Group(); x.position.set(s * 0.13, 0.02, 0.39); x.visible = false; face.add(x); this.xEyes.push(x);
      for (const a of [0.785, -0.785]) { const bar = new THREE.Mesh(shared('xbar', () => new THREE.BoxGeometry(0.15, 0.032, 0.02)), eyeB); bar.rotation.z = a; x.add(bar); }
      // eye styles: sleepy lids, angry brows, happy arcs
      const lid = new THREE.Mesh(shared('lid', () => new THREE.SphereGeometry(0.092, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), this.mat); lid.position.set(s * 0.13, 0.02, 0.338); lid.scale.set(1.05, 1.2, 0.7); lid.rotation.x = 0.55; lid.visible = false; face.add(lid); this.lids.push(lid);
      const br = new THREE.Mesh(shared('brow', () => new THREE.BoxGeometry(0.15, 0.034, 0.03)), eyeB); br.position.set(s * 0.13, 0.135, 0.36); br.rotation.z = s * 0.38; br.visible = false; face.add(br); this.brows.push(br);
      const arc = new THREE.Mesh(shared('arc', () => new THREE.TorusGeometry(0.055, 0.017, 6, 16, Math.PI)), eyeB); arc.position.set(s * 0.13, 0.0, 0.375); arc.visible = false; face.add(arc); this.arcs.push(arc);
    }
    this.cheekM = new THREE.MeshBasicMaterial({ color: '#ff7f8f', transparent: true, opacity: 0.35, depthWrite: false }); this.cheeks = [];
    for (const s of [-1, 1]) { const ch = new THREE.Mesh(shared('cheek', () => new THREE.CircleGeometry(0.05, 16)), this.cheekM); ch.position.set(s * 0.25, -0.09, 0.335); ch.rotation.y = s * 0.55; face.add(ch); this.cheeks.push(ch); }
    this.mouth = new THREE.Mesh(shared('mouth', () => new THREE.TorusGeometry(0.055, 0.014, 6, 16, Math.PI)), eyeB); this.mouth.position.set(0, -0.1, 0.375); this.mouth.rotation.z = Math.PI; face.add(this.mouth);
    this.mouthO = new THREE.Mesh(shared('mouthO', () => new THREE.SphereGeometry(0.04, 12, 8)), eyeB); this.mouthO.position.set(0, -0.11, 0.37); this.mouthO.scale.set(1, 1.2, 0.4); this.mouthO.visible = false; face.add(this.mouthO); { const tg = new THREE.Mesh(shared('tongue', () => new THREE.SphereGeometry(0.026, 12, 8)), MAT('#e8607a', 0.5)); tg.position.set(0, -0.02, 0.022); tg.scale.set(1, 0.6, 0.8); this.mouthO.add(tg); }
    this.mood = ''; this.voice = 0; this.vk = 0;
    for (const o of face.children) seat(o);
    for (const p of this.pupils) p.userData.home = p.position.clone();
    for (const c of this.cheeks) { c.position.x *= 0.88; c.position.z = headZ(c.position.x, c.position.y + FACE_Y) - 0.004; c.rotation.y *= 1.5; }
    this.acc = new THREE.Group(); face.add(this.acc);
    this.fit = new THREE.Group(); this.inner.add(this.fit);
    this.talkU = { value: 0 }; this.talkT = 0; this.photo = null;
    // hat
    this.hat = new THREE.Group(); this.hat.position.y = 0.69; this.hat.scale.setScalar(1.06); this.head.add(this.hat);
    // legs & feet (root space)
    this.legs = []; this.feet = [];
    const legG = shared('leg', () => new THREE.CylinderGeometry(0.075, 0.07, 1, 8).translate(0, -0.5, 0));
    const footG = shared('foot', () => { const g = new THREE.SphereGeometry(0.12, 14, 10); g.scale(1, 0.62, 1.35); return g; });
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(legG, this.matDark); l.castShadow = true; this.root.add(l); this.legs.push(l);
      const f = new THREE.Mesh(footG, this.shoeMat); f.castShadow = true; this.root.add(f); this.feet.push(f);
    }
    // arms & hands (world space)
    this.limbs = this.limbs || new THREE.Group(); if (!this.limbs.parent) this.scene.add(this.limbs);
    this.arms = []; this.hands = [];
    const armG = shared('arm', () => new THREE.CylinderGeometry(0.07, 0.074, 1, 14).translate(0, 0.5, 0).rotateX(Math.PI / 2));
    const handG = shared('hand', () => new THREE.SphereGeometry(0.13, 24, 18));
    for (let i = 0; i < 2; i++) {
      const a = new THREE.Mesh(armG, this.mat); a.castShadow = true; this.limbs.add(a); this.arms.push(a);
      const h = new THREE.Mesh(handG, this.mat); h.castShadow = true; this.limbs.add(h); this.hands.push(h);
    }
  }
  // a bean becomes a person, or the other way round
  remake(L) { for (const o of [this.chest, this.body, this.belly, this.neck, this.head, this.fit, ...this.legs, ...this.feet, ...this.arms, ...this.hands]) if (o && o.isObject3D) o.removeFromParent(); if (this.person) this.person.dispose(); if (this.photo) { this.photo.material.map && this.photo.material.map.dispose(); this.photo.material.dispose(); this.photo = null; } this.tb = this.tr = null; this.team = null; this.tears = null; this.cape = this.scarfTail = this.halo = null; this.body = this.belly = null; this.chest = new THREE.Group(); this.inner.add(this.chest); this.kind = L.k; if (L.k === 'human') this.human(L); else this.bean(L); this.setHat(L.hat); this.setAcc(L.acc); this.setFit(L.fit); this.setFace(L.face); }
  setLook(look) {
    const L = normLook(look), o = Object.assign({}, this.look); this.look = L; if (L.k !== this.kind) { this.setColor(L.c); this.shoeMat.color.set(L.shoe); this.remake(L); return; } if (this.person) this.person.set(L);
    if (L.c !== o.c) this.setColor(L.c);
    if (L.hat !== o.hat || (this.person && L.hat !== 'none' && (L.head !== o.head || L.hair !== o.hair || L.shape3 !== o.shape3))) this.setHat(L.hat);
    if (L.acc !== o.acc) this.setAcc(L.acc);
    if (L.fit !== o.fit) this.setFit(L.fit);
    if (L.shoe !== o.shoe) this.shoeMat.color.set(L.shoe);
    if (L.face !== o.face) this.setFace(L.face); if (this.label) this.label.position.y = this.labelY();
  }
  labelY() { return this.person ? Math.max(0.95, this.person.top + 0.32) : 1.35; }
  setHat(name) {
    let h = this.hat; while (h.children.length) h.remove(h.children[0]);
    this.look.hat = name; this.halo = null;
    if (this.person && ['flower', 'bow', 'cat'].includes(name)) { const q = new THREE.Group(), hr = this.look.hair, up = ['none', 'buzz'].includes(hr) ? 0 : hr === 'afro' ? 0.13 : 0.035; if (name === 'cat') { q.scale.set(1.2, 1.35, 1.2); q.position.y = up * 0.9 + 0.01; } else { q.position.set((name === 'flower' ? 0.215 : 0.20) + up * 0.7, -0.050 + up * 0.5, 0.105 + up * 0.4); q.rotation.set(0.25, 0.75, -0.95); q.scale.setScalar(name === 'flower' ? 1.15 : 1.35); if (name === 'flower') { const g = new THREE.Group(); q.add(g); g.position.set(-0.16, 0.03, -0.10); this.hat.add(q); h = g; } } if (h === this.hat) { this.hat.add(q); h = q; } }
    if (this.person && FITTED.includes(name)) { // these fit every head: made in its measures, so what the group of the hat does is taken back
      const hr = this.look.hair, up = ['none', 'buzz'].includes(hr) || this.look.capped ? 0 : hr === 'afro' ? 0.135 : hr === 'curly' ? 0.075 : hr === 'spiky' ? 0.05 : 0.032, g = fitted(name, this.person.H, up, MAT, c => CLOTH(c, 0.92, 1)), s = h.scale; g.scale.set(1 / s.x, 1 / s.y, 1 / s.z); g.position.y = -h.position.y / s.y; h.add(g); this.halo = g.userData.halo || null; return; }
    const m = (c, r = 0.6) => MAT(c, r);
    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; h.add(o); return o; };
    const gold = MAT('#ffcc33', 0.25, { metalness: 0.8 });
    if (name === 'beanie') { add(new THREE.SphereGeometry(0.3, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2), CLOTH('#ff5f57', 0.95, 3), 0, -0.12, 0, 1.05, 0.9, 1.05); add(new THREE.TorusGeometry(0.29, 0.05, 14, 48), CLOTH('#f4f1ea', 0.95, 3, [1.82, 0.31]), 0, -0.1, 0).rotation.x = Math.PI / 2; add(new THREE.SphereGeometry(0.08, 10, 8), CLOTH('#f4f1ea', 0.95, 3), 0, 0.17, 0); }
    else if (name === 'cap') { add(new THREE.SphereGeometry(0.29, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), m('#4f9dff'), 0, -0.1, 0, 1.03, 0.75, 1.03); const b = add(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 20, 1, false, -Math.PI / 2, Math.PI), m('#3a7bd9'), 0, -0.1, 0.12, 1, 1, 1.3); b.rotation.x = 0.1; }
    else if (name === 'party') { add(new THREE.ConeGeometry(0.17, 0.42, 20), m('#ffd04d'), 0, 0.08, 0); add(new THREE.SphereGeometry(0.06, 10, 8), m('#ff8ac2'), 0, 0.31, 0); add(new THREE.TorusGeometry(0.14, 0.025, 6, 20), m('#a67cff'), 0, -0.05, 0).rotation.x = Math.PI / 2; }
    else if (name === 'crown') { const g = new THREE.CylinderGeometry(0.2, 0.18, 0.16, 10, 1, true); add(g, MAT('#ffcc33', 0.25, { metalness: 0.8, side: THREE.DoubleSide }), 0, -0.02, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; add(new THREE.ConeGeometry(0.045, 0.12, 6), gold, Math.cos(a) * 0.19, 0.12, Math.sin(a) * 0.19); } add(new THREE.SphereGeometry(0.035, 8, 6), m('#ff3b6b', 0.2), 0, 0.0, 0.2); }
    else if (name === 'flower') { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; add(new THREE.SphereGeometry(0.06, 10, 8), m('#ffffff'), 0.16 + Math.cos(a) * 0.07, -0.02, 0.1 + Math.sin(a) * 0.07, 1, 0.5, 1); } add(new THREE.SphereGeometry(0.045, 10, 8), m('#ffd04d'), 0.16, 0.0, 0.1); }
    else if (name === 'bow') { add(new THREE.ConeGeometry(0.08, 0.16, 12), m('#ff5fa2'), -0.09, -0.02, 0.05).rotation.z = -Math.PI / 2; add(new THREE.ConeGeometry(0.08, 0.16, 12), m('#ff5fa2'), 0.09, -0.02, 0.05).rotation.z = Math.PI / 2; add(new THREE.SphereGeometry(0.045, 10, 8), m('#e0408a'), 0, -0.02, 0.05); }
    else if (name === 'viking') { add(new THREE.SphereGeometry(0.3, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT('#9aa3ad', 0.35, { metalness: 0.7 }), 0, -0.13, 0, 1.06, 0.9, 1.06); add(new THREE.TorusGeometry(0.31, 0.035, 8, 28), MAT('#b07a3a', 0.5), 0, -0.12, 0).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const hn = add(new THREE.ConeGeometry(0.055, 0.32, 12), m('#f3ead6', 0.5), s * 0.3, 0.04, 0); hn.rotation.z = -s * 1.0; } }
    else if (name === 'cowboy') { add(new THREE.CylinderGeometry(0.44, 0.44, 0.03, 28), m('#9a6234', 0.7), 0, -0.1, 0).rotation.x = 0.08; add(new THREE.CylinderGeometry(0.18, 0.21, 0.24, 20), m('#9a6234', 0.7), 0, 0.03, 0); add(new THREE.TorusGeometry(0.205, 0.022, 6, 24), m('#3b2a1e'), 0, -0.05, 0).rotation.x = Math.PI / 2; }
    else if (name === 'tophat') { add(new THREE.CylinderGeometry(0.31, 0.31, 0.03, 28), m('#22252e', 0.4), 0, -0.08, 0); add(new THREE.CylinderGeometry(0.19, 0.19, 0.42, 24), m('#22252e', 0.4), 0, 0.14, 0); add(new THREE.CylinderGeometry(0.193, 0.193, 0.07, 24), m('#d93b4a'), 0, -0.02, 0); }
    else if (name === 'chef') { add(new THREE.CylinderGeometry(0.2, 0.22, 0.2, 20), m('#ffffff', 0.8), 0, -0.02, 0); for (const [x, z] of [[0, 0], [0.1, 0.06], [-0.1, 0.05], [0.04, -0.1], [-0.07, -0.08]]) add(new THREE.SphereGeometry(0.15, 14, 10), m('#ffffff', 0.8), x, 0.16, z); }
    else if (name === 'headphones') { const band = add(new THREE.TorusGeometry(0.37, 0.03, 8, 28, Math.PI), m('#2b2f3a', 0.4), 0, -0.3, 0); band.rotation.y = 0; for (const s of [-1, 1]) { const cup = add(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 18), m('#ff5f57', 0.4), s * 0.37, -0.32, 0); cup.rotation.z = Math.PI / 2; add(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 16), m('#2b2f3a'), s * 0.38, -0.32, 0).rotation.z = Math.PI / 2; } }
    else if (name === 'bunny') { for (const s of [-1, 1]) { const e = add(new THREE.SphereGeometry(0.07, 12, 10), this.mat, s * 0.12, 0.16, -0.02, 1, 3.1, 0.7); e.rotation.z = -s * 0.18; const inn = add(new THREE.SphereGeometry(0.045, 10, 8), m('#ff9fc0'), s * 0.12, 0.16, 0.025, 1, 3.4, 0.4); inn.rotation.z = -s * 0.18; } }
    else if (name === 'cat') { for (const s of [-1, 1]) { const e = add(new THREE.ConeGeometry(0.1, 0.2, 4), this.mat, s * 0.17, -0.0, 0); e.rotation.z = -s * 0.35; const inn = add(new THREE.ConeGeometry(0.055, 0.12, 4), m('#ff9fc0'), s * 0.17, -0.02, 0.04); inn.rotation.z = -s * 0.35; } }
    else if (name === 'pirate') { add(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 3), m('#262833', 0.6), 0, -0.07, 0).rotation.y = Math.PI / 6 + Math.PI; add(new THREE.SphereGeometry(0.25, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m('#262833', 0.6), 0, -0.07, 0, 1, 0.8, 1); add(new THREE.SphereGeometry(0.05, 10, 8), m('#f4f1ea'), 0, 0.06, 0.24); }
    else if (name === 'santa') { const c = add(new THREE.ConeGeometry(0.27, 0.5, 20), m('#d92b2b', 0.8), 0.03, 0.1, -0.02); c.rotation.z = -0.35; add(new THREE.TorusGeometry(0.28, 0.065, 10, 28), m('#f6f3ee', 0.95), 0, -0.1, 0).rotation.x = Math.PI / 2; add(new THREE.SphereGeometry(0.075, 12, 10), m('#f6f3ee', 0.95), 0.2, 0.3, -0.02); }
    else if (name === 'wizard') { add(new THREE.CylinderGeometry(0.46, 0.46, 0.03, 30), m('#2c3a8a', 0.6), 0, -0.1, 0); const c = add(new THREE.ConeGeometry(0.25, 0.66, 22), m('#2c3a8a', 0.6), 0, 0.22, 0); c.rotation.z = 0.15; for (let i = 0; i < 5; i++) add(new THREE.OctahedronGeometry(0.035), MAT('#ffd34d', 0.3, { emissive: '#7a5a00', emissiveIntensity: 0.5 }), Math.cos(i * 1.3) * 0.2, -0.02 + i * 0.09, Math.sin(i * 1.3) * 0.2); }
    else if (name === 'helmet') { add(new THREE.SphereGeometry(0.31, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), m('#f2c230', 0.45), 0, -0.13, 0, 1.06, 0.88, 1.06); add(new THREE.CylinderGeometry(0.36, 0.36, 0.025, 28), m('#e0b020', 0.5), 0, -0.13, 0.02); const lamp = add(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 14), m('#3a3a3a', 0.4), 0, 0.0, 0.3); lamp.rotation.x = Math.PI / 2; add(new THREE.CircleGeometry(0.05, 14), MAT('#fff6c8', 0.2, { emissive: '#fff0a0', emissiveIntensity: 2 }), 0, 0.0, 0.338); }
    else if (name === 'antlers') { const br = m('#8a5a32', 0.8); for (const sd of [-1, 1]) { const a = add(new THREE.CylinderGeometry(0.022, 0.032, 0.36, 6), br, sd * 0.16, 0.06, -0.02); a.rotation.z = -sd * 0.45; for (let k = 0; k < 2; k++) { const t = add(new THREE.CylinderGeometry(0.014, 0.02, 0.17, 5), br, sd * (0.22 + k * 0.05), 0.12 + k * 0.08, 0.03 - k * 0.03); t.rotation.set(0.5, 0, -sd * 0.1); } } }
    else if (name === 'mushroom') { add(new THREE.SphereGeometry(0.42, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), m('#d8322f', 0.6), 0, -0.08, 0, 1, 0.55, 1); for (let i = 0; i < 9; i++) { const a = i * 2.4, rr = i % 3 === 0 ? 0.08 : 0.27; add(new THREE.SphereGeometry(0.045, 10, 8), m('#fbf7ee', 0.8), Math.cos(a) * rr, -0.08 + Math.sqrt(Math.max(0, 0.42 * 0.42 - rr * rr)) * 0.55, Math.sin(a) * rr, 1, 0.45, 1); } }
    else if (name === 'halo') { const ring = add(new THREE.TorusGeometry(0.2, 0.03, 10, 32), MAT('#fff1b8', 0.3, { emissive: '#ffd36b', emissiveIntensity: 1.6 }), 0, 0.22, 0); ring.rotation.x = Math.PI / 2; ring.castShadow = false; this.halo = ring; }
  }
  setAcc(name) {
    const g = this.acc; while (g.children.length) g.remove(g.children[0]); this.look.acc = name;
    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o; };
    const dark = MAT('#2b2f3a', 0.35);
    if (this.person) { // on ears and a nose
      const HD = this.person.H, faceZ = HD.z, re = HD.real, bs = HD.beast, X = bs ? Math.max(0.092, HD.eye.x) : re ? 0.099 : 0.118, Y = bs ? HD.eye.y - 0.004 : re ? 0.428 : 0.424, Z = bs ? Math.max(HD.z(HD.eye.x, HD.eye.y) + 0.012, HD.eye.z + HD.eye.r) + 0.012 : re ? 0.292 : 0.322, gk = bs ? 0.90 : re ? 0.68 : 1; if (name === 'glasses' || name === 'shades') { const sh = name === 'shades', fr = sh ? MAT('#14161d', 0.25, { metalness: 0.4 }) : dark; for (const q of [-1, 1]) { if (sh) { if (re) { const a = add(lensGeo(0.206 * gk, 0.152 * gk, 0.010 * gk, q), fr, q * X, Y - 0.010, Z + 0.001), b = add(lensGeo(0.186 * gk, 0.132 * gk, 0.012 * gk, q), MAT('#1a1512', 0.05, { metalness: 0.55, envMapIntensity: 1.6 }), q * X, Y - 0.010, Z + 0.004); a.rotation.y = b.rotation.y = q * 0.20; } else { const l = add(rbox(0.192 * gk * 1.05, 0.128 * gk * 1.02, 0.022 * gk, 0.05 * gk), MAT('#0d0f16', 0.06, { metalness: 0.7 }), q * X, Y - 0.006, Z + 0.006); l.rotation.y = q * 0.20; } } else { const t = add(new THREE.TorusGeometry(0.094 * gk, 0.0085 * (re ? 0.52 : 1), 10, 32), fr, q * X, Y, Z); t.rotation.y = q * 0.16; } const A = new V3(q * (X + (sh ? 0.092 : 0.090) * gk), Y + 0.024 * gk, Z - 0.012), E = new V3(q * (HD.RX + 0.008), Y + 0.018, re ? -0.015 : 0.0), m = add(new THREE.CylinderGeometry(0.0064 * (re ? 0.6 : 1), 0.0058 * (re ? 0.6 : 1), A.distanceTo(E), 6), fr, 0, 0, 0); m.position.copy(A).add(E).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), E.sub(A).normalize()); } const b = add(new THREE.TorusGeometry(re ? 0.036 : 0.026, 0.0072 * (re ? 0.6 : 1), 8, 14, Math.PI), fr, 0, Y + 0.012, Z + 0.010); b.scale.set(1, re ? 0.45 : 0.7, 1); }
      else if (name === 'bandaid') { const b = add(rbox(0.128, 0.046, 0.014, 0.018), MAT('#f0c49a', 0.75), re ? 0.140 : 0.196, 0.312, faceZ(re ? 0.140 : 0.196, 0.312) + 0.004); b.rotation.set(0.12, 0.72, 0.42); const c = add(rbox(0.040, 0.044, 0.016, 0.006), MAT('#e2ad7e', 0.8), re ? 0.140 : 0.196, 0.312, faceZ(re ? 0.140 : 0.196, 0.312) + 0.006); c.rotation.copy(b.rotation); }
      return;
    }
    if (name === 'glasses') { for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.088, 0.013, 8, 24), dark, s * 0.13, 0.02, 0.395); add(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 6), dark, 0, 0.035, 0.405).rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const a = add(new THREE.BoxGeometry(0.015, 0.015, 0.2), dark, s * 0.22, 0.03, 0.3); a.rotation.y = s * 0.5; } }
    else if (name === 'shades') { const lens = MAT('#11131a', 0.08, { metalness: 0.6 }); for (const s of [-1, 1]) add(rbox(0.17, 0.11, 0.03, 0.03), lens, s * 0.125, 0.03, 0.4).rotation.y = s * 0.18; add(new THREE.BoxGeometry(0.08, 0.02, 0.02), lens, 0, 0.06, 0.41); }
    else if (name === 'mustache') { const hair = MAT('#4a3020', 0.8); for (const s of [-1, 1]) { const m = add(new THREE.CapsuleGeometry(0.03, 0.08, 4, 10), hair, s * 0.055, -0.052, 0.39); m.rotation.z = s * 1.2; } }
    else if (name === 'beard') { const hair = MAT('#5a3a24', 0.9); add(new THREE.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), hair, 0, -0.02, 0.2, 1.25, 1.05, 0.95).rotation.x = 0.25; add(new THREE.CapsuleGeometry(0.028, 0.1, 4, 10), hair, 0, -0.045, 0.39).rotation.z = Math.PI / 2; }
    else if (name === 'bandaid') { const b = add(rbox(0.16, 0.055, 0.02, 0.02), MAT('#f2c9a0', 0.7), 0.22, 0.1, 0.33); b.rotation.set(0, 0.55, 0.5); }
    for (const o of g.children) seat(o);
  }
  setFit(name) {
    const g = this.fit; while (g.children.length) g.remove(g.children[0]); this.look.fit = name; this.cape = null; this.scarfTail = null;
    const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    if (this.person) { // what hangs on a person: the clothes themselves are part of the skin
      const D = this.person.D, wide = 1 + ((D.ds + D.dw) / 2 - 1) * 0.9, wy = y => warpY(D, y), big = D.real ? 1.14 : 1; g.position.set(0, 0, 0);
      if (name === 'cape') { const piv = new THREE.Group(); piv.position.set(0, wy(0.226), -0.112 * wide); piv.scale.set(D.ws, (wy(0.22) + 0.24) / 0.46, 1); g.add(piv); const geo = shared('cape2', () => { const p = new THREE.PlaneGeometry(1, 0.70, 18, 16), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), t = 0.5 - a.getY(i) / 0.70, w = 0.115 + 0.155 * Math.sin(Math.min(1, t * 1.3) * Math.PI / 2), an = x * 2 * (1.25 - 0.65 * t), f = 0.013 * t * Math.cos(x * 2 * Math.PI * 4); a.setXYZ(i, Math.sin(an) * w * 1.02, -t * 0.70 + 0.014 * (1 - Math.cos(an)) * (1 - t), 0.105 - Math.cos(an) * (0.105 + 0.030 * t) + f); } p.computeVertexNormals(); return p; }); const c = new THREE.Mesh(geo, MAT('#d6334a', 0.72, { side: THREE.DoubleSide })); c.castShadow = true; c.receiveShadow = true; c.scale.x = wide; piv.add(c); const ch = add(new THREE.TorusGeometry(0.080, 0.013, 8, 26, Math.PI * 1.25), MAT('#c22b42', 0.7), 0, wy(0.236), -0.004); ch.rotation.set(Math.PI / 2 + 0.10, 0, -Math.PI * 0.125 + Math.PI / 2 - Math.PI / 2); add(new THREE.SphereGeometry(0.016, 12, 8), MAT('#ffd04d', 0.3, { metalness: 0.7 }), 0, wy(0.222), 0.080); this.cape = piv; this.capeA = 0.10; this.capeV = 0; }
      else if (name === 'scarf') { const W = (m, u) => CLOTH('#ff6b57', 0.95, 3, m), t1 = add(new THREE.TorusGeometry(0.083, 0.037, 16, 40), W([0.52, 0.23]), 0, wy(0.246) + 0.006, 0.000); t1.rotation.x = Math.PI / 2 + 0.16; t1.scale.set(1.04, 1.0, 0.95); const t2 = add(new THREE.TorusGeometry(0.090, 0.029, 14, 40), W([0.56, 0.18]), 0.002, wy(0.246) - 0.024, 0.006); t2.rotation.x = Math.PI / 2 + 0.24; const piv = new THREE.Group(); piv.position.set(0.045, wy(0.246) - 0.021, 0.092 * wide); piv.scale.setScalar(big); g.add(piv); const q = new THREE.Mesh(rbox(0.074, 0.235, 0.024, 0.011), W('flat')); q.position.set(0.008, -0.115, 0.006); q.castShadow = true; piv.add(q); const wh = CLOTH('#fff3e6', 0.95, 3, 'flat'); for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(rbox(0.076, 0.022, 0.026, 0.008), wh); b.position.set(0.008, -0.165 - i * 0.034, 0.006); piv.add(b); } for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(shared('fringe', () => new THREE.CylinderGeometry(0.0052, 0.0040, 0.032, 5)), wh); f.position.set(-0.022 + i * 0.015, -0.246, 0.006); piv.add(f); } this.scarfTail = piv; }
      else if (name === 'backpack') { g.position.set(0, wy(0.07) - 0.07 * big, 0); g.scale.set(big, big, 1); const bag = CLOTH('#3fae6e', 0.85, 4), dk = MAT('#2b6e48', 0.7), z = -0.192 * wide, b = add(rbox(0.262, 0.300, 0.140, 0.055), bag, 0, 0.070, z); add(rbox(0.205, 0.115, 0.052, 0.024), bag, 0, 0.000, z - 0.080); const f = add(rbox(0.272, 0.120, 0.156, 0.050), dk, 0, 0.170, z - 0.004); f.rotation.x = 0.06; add(rbox(0.018, 0.075, 0.012, 0.004), MAT('#f0c04a', 0.35, { metalness: 0.7 }), 0, 0.098, z - 0.080); for (const q of [-1, 1]) add(rbox(0.050, 0.135, 0.090, 0.022), dk, q * 0.142, 0.020, z); const r = add(new THREE.CylinderGeometry(0.047, 0.047, 0.255, 18), CLOTH('#b98d48', 0.9, 4), 0, 0.262, z); r.rotation.z = Math.PI / 2; for (const q of [-1, 1]) { const c = add(new THREE.TorusGeometry(0.0485, 0.0065, 6, 18), dk, q * 0.070, 0.262, z); c.rotation.y = Math.PI / 2; } }
      return;
    }
    this.belly.visible = !['overalls', 'suit', 'jacket', 'knight', 'lifevest'].includes(name);
    this.body.material = this.mat;
    if (name === 'overalls') {
      const denim = CLOTH('#3f6fb5', 0.82, 2), bib = CLOTH('#3f6fb5', 0.82, 2, 'flat'), strap = CLOTH('#3f6fb5', 0.82, 2, [0.7, 0.18]), btn = MAT('#ffd04d', 0.3, { metalness: 0.4 });
      add(shellGeo('shellLow', 0.55), denim, 0, 0, 0); add(rbox(0.32, 0.26, 0.06, 0.03), bib, 0, -0.16, 0.39).rotation.x = -0.1;
      for (const s of [-1, 1]) { const st = add(new THREE.TorusGeometry(0.36, 0.028, 10, 32, Math.PI * 0.62), strap, s * 0.12, -0.12, 0); st.rotation.set(0, Math.PI / 2, Math.PI * 0.28); add(new THREE.SphereGeometry(0.028, 10, 8), btn, s * 0.12, -0.05, 0.405); }
    } else if (name === 'suit') {
      const navy = CLOTH('#2d3850', 0.8, 4);
      add(shellGeo('shellMid', 0.72), navy, 0, 0, 0);
      add(rbox(0.16, 0.26, 0.03, 0.02), MAT('#f6f3ea', 0.6), 0, -0.1, 0.4).rotation.x = -0.3;
      const tie = MAT('#d93b4a', 0.45); add(new THREE.ConeGeometry(0.045, 0.06, 4), tie, 0, 0.0, 0.39).rotation.x = Math.PI; add(new THREE.ConeGeometry(0.05, 0.2, 4), tie, 0, -0.14, 0.42);
    } else if (name === 'cape') {
      const piv = new THREE.Group(); piv.position.set(0, 0.02, -0.3); g.add(piv);
      const geo = shared('cape', () => { const p = new THREE.PlaneGeometry(0.66, 0.95, 6, 8); const a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i); a.setZ(i, -0.12 * Math.cos(x / 0.33 * Math.PI / 2)); } p.translate(0, -0.475, 0); p.computeVertexNormals(); return p; });
      const c = new THREE.Mesh(geo, MAT('#d6334a', 0.7, { side: THREE.DoubleSide })); c.castShadow = true; piv.add(c);
      add(new THREE.TorusGeometry(0.22, 0.04, 8, 24, Math.PI), MAT('#ffd04d', 0.4), 0, 0.04, -0.04).rotation.set(Math.PI / 2, 0, Math.PI);
      this.cape = piv; this.capeA = 0.15; this.capeV = 0;
    } else if (name === 'scarf') {
      const wool = CLOTH('#ff6b57', 0.95, 3, 'flat'); add(new THREE.TorusGeometry(0.2, 0.075, 16, 48), CLOTH('#ff6b57', 0.95, 3, [1.26, 0.47]), 0, 0.06, 0).rotation.x = Math.PI / 2 + 0.06;
      const tail = add(rbox(0.12, 0.34, 0.05, 0.02), wool, 0.14, -0.12, 0.36); tail.rotation.set(-0.25, 0.4, 0.15); this.scarfTail = tail;
    } else if (name === 'backpack') {
      const bag = CLOTH('#3fae6e', 0.85, 4);
      add(rbox(0.44, 0.46, 0.24, 0.08), bag, 0, -0.16, -0.43); add(rbox(0.36, 0.14, 0.08, 0.04), bag, 0, -0.28, -0.57);
      for (const s of [-1, 1]) { const st = add(new THREE.TorusGeometry(0.38, 0.025, 6, 24, Math.PI * 0.7), MAT('#2b6e48', 0.7), s * 0.17, -0.14, 0); st.rotation.set(0, Math.PI / 2, -Math.PI * 0.35); }
    } else if (name === 'jacket') {
      const olive = CLOTH('#5c6b3a', 0.88, 4); add(shellGeo('shellMid', 0.72), olive, 0, 0, 0);
      add(new THREE.TorusGeometry(0.2, 0.05, 8, 24, Math.PI * 1.3), MAT('#4a5630', 0.85), 0, 0.03, 0.02).rotation.set(Math.PI / 2, 0, Math.PI * 0.85);
      add(rbox(0.012, 0.42, 0.02, 0.005), MAT('#c9c2b0', 0.4, { metalness: 0.5 }), 0, -0.15, 0.405).rotation.x = -0.12;
      for (const sx of [-1, 1]) add(rbox(0.13, 0.1, 0.03, 0.02), MAT('#4a5630', 0.85), sx * 0.15, -0.3, 0.38).rotation.set(-0.25, sx * 0.3, 0);
    } else if (name === 'knight') {
      const steel = MAT('#b9c0c7', 0.3, { metalness: 0.85 }); add(shellGeo('shellKnight', 0.74, 1.06), steel, 0, 0, 0);
      add(new THREE.TorusGeometry(0.21, 0.04, 8, 24), steel, 0, 0.05, 0).rotation.x = Math.PI / 2;
      add(new THREE.CircleGeometry(0.08, 6), MAT('#ffcc33', 0.25, { metalness: 0.8 }), 0, -0.12, 0.43).rotation.x = -0.15;
    } else if (name === 'lifevest') {
      const orange = MAT('#ff7a1a', 0.6); add(shellGeo('shellVest', 0.62, 1.07), orange, 0, 0, 0);
      for (const y of [-0.1, -0.3]) add(new THREE.TorusGeometry(0.41 + (y < -0.2 ? 0.02 : 0), 0.025, 6, 32), MAT('#e8eef3', 0.3, { metalness: 0.4 }), 0, y, 0).rotation.x = Math.PI / 2;
      add(new THREE.TorusGeometry(0.2, 0.06, 8, 24), orange, 0, 0.04, 0).rotation.x = Math.PI / 2;
    } else if (name === 'stripes') {
      const t = shared('stripesTex', () => { const c = document.createElement('canvas'); c.width = 8; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 8, 64); x.fillStyle = '#b8b8c8'; x.fillRect(0, 0, 8, 26); const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1, 7); tx.colorSpace = THREE.SRGBColorSpace; return tx; });
      if (!this.matStripes) this.matStripes = gummy(new THREE.MeshStandardMaterial({ color: this.color, map: t, roughness: 0.45 }));
      this.matStripes.color.copy(this.color); this.body.material = this.matStripes;
    }
  }
  setFace(url) {
    this.look.face = url || null; const tok = (this.faceTok = (this.faceTok || 0) + 1);
    if (this.person) { // a photo becomes the head itself: its shape first, then the picture on it
      const [pic, shape] = url ? url.split('#') : [null, '']; this.look.shape3 = url ? shape || 'flat' : ''; if (url && this.look.head !== 'real') this.look.head = 'real'; this.person.set(this.look); if (!url) { this.person.picture(null, 0); return; } const im = new Image(); im.onload = () => { if (tok !== this.faceTok || !this.person || !this.person.mesh) return; const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; this.person.picture(t, shape ? 1 : 2); }; im.src = pic; return;
    }
    if (this.photo) { this.head.remove(this.photo); this.photo.material.map && this.photo.material.map.dispose(); this.photo.material.dispose(); this.photo = null; }
    if (!url) return;
    faceTexture(url, tex => {
      if (!tex || tok !== this.faceTok) return;
      const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      const talk = this.talkU;
      mat.onBeforeCompile = sh => { sh.uniforms.uTalk = talk; sh.fragmentShader = 'uniform float uTalk;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        vec2 fu = vMapUv; float jaw = uTalk * 0.075, ml = ${MOUTH_V.toFixed(3)};
        vec4 tc = texture2D(map, fu);
        if (abs(fu.x - 0.5) < 0.17 && fu.y < ml) { if (fu.y > ml - jaw) tc = vec4(0.2, 0.04, 0.06, texture2D(map, vec2(fu.x, ml)).a); else tc = texture2D(map, vec2(fu.x, fu.y + jaw)); }
        diffuseColor *= tc;`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.2;'); };
      mat.customProgramCacheKey = () => 'photoFace';
      const m = new THREE.Mesh(this.person ? faceGeo2(this.person.H) : faceGeo(), mat); m.renderOrder = 1; this.photo = m; this.head.add(m);
    });
  }
  setColor(color) {
    this.color.set(color); this.look.c = '#' + this.color.getHexString(); this.mat.color.set(color); this.matDark.color.copy(this.color).multiplyScalar(0.8); this.matBelly.color.copy(this.color).lerp(new THREE.Color('#ffffff'), 0.5); if (this.mat.sheenColor) this.mat.sheenColor.copy(this.matBelly.color);
    if (this.matStripes) this.matStripes.color.copy(this.color);
  }
  dispose() { if (this.person) this.person.dispose(); this.scene.remove(this.root); this.scene.remove(this.limbs); if (this.label) { this.label.material.map.dispose(); this.label.material.dispose(); } if (this.bubble) { this.bubble.material.map.dispose(); this.bubble = null; } if (this.photo) { this.photo.material.map && this.photo.material.map.dispose(); this.photo.material.dispose(); } }
  say(text, dur = 2.2) {
    if (this.bubble) { this.limbs.remove(this.bubble); this.bubble.material.map.dispose(); }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex(text), depthWrite: false, depthTest: false, transparent: true })); sp.renderOrder = 8;
    sp.userData = { t: 0, dur }; this.limbs.add(sp); this.bubble = sp; this.talkT = Math.min(2.4, 0.35 + String(text).length * 0.07);
  }
  // s: { pos, yaw, vel, ground, hands:[V3,V3], grab:[b,b], dizzy, cheer, look(pitch), lookYaw }
  update(s, dt, cam) {
    this.time += dt;
    const r = this.root;
    // left standing still for a while, a bean fidgets: looks around, taps a foot or has a big stretch
    { const hv = Math.hypot(s.vel.x - (s.gvel ? s.gvel.x : 0), s.vel.z - (s.gvel ? s.gvel.z : 0)), busy = !s.ground || s.flop || s.emote || s.sit || s.swim || s.dizzy || s.cheer || (s.grab && (s.grab[0] || s.grab[1]));
      if (busy || hv > 0.3) { this.idleT = 0; this.idleAct = 0; } else this.idleT += dt;
      if (this.idleT > 7 && !this.idleAct) { this.idleAct = 1 + Math.floor(Math.random() * 3); this.idleA = 0; }
      if (this.idleAct) { this.idleA += dt; if (this.idleA > 2.6) { this.idleAct = 0; this.idleT = 3 - Math.random() * 4; } } }
    const idk = this.idleAct ? Math.sin(Math.PI * Math.min(1, this.idleA / 2.6)) : 0;
    r.position.copy(s.pos); if (s.room && this.person && this.person.top > s.room) r.position.y -= this.person.top - s.room; { const z = s.sz2 || s.sz || 1, o = this.ks || 1; this.ks = o + (z - o) * Math.min(1, dt * 11); if (Math.abs(this.ks - z) < 0.004) this.ks = z; if (this.ks !== 1 || o !== 1) r.scale.setScalar(this.ks); }
    let dy = s.yaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 14);
    const yq = this._yq.setFromAxisAngle(this.up, this.yaw);
    if (this.person) { let q = 0; if (s.flop && s.rot && s.ground) { const x = s.rot[0], z = s.rot[2], up = Math.abs(1 - 2 * (x * x + z * z)); q = 1 - Math.min(1, up * 1.6); } this.lieK = (this.lieK || 0) + (q - (this.lieK || 0)) * Math.min(1, dt * 9); if (this.lieK > 0.002) r.position.y -= this.lieK * 0.21 * (this.ks || 1); }
    if (s.flop && s.rot) { this._fq.set(s.rot[0], s.rot[1], s.rot[2], s.rot[3]).multiply(yq); this.flopQ.copy(this._fq); r.quaternion.copy(this._fq); this.flopBlend = 1; this.flopT += dt; }
    else { this.flopT = 0; if (this.flopBlend > 0) { this.flopBlend = Math.max(0, this.flopBlend - dt / 0.28); const k = this.flopBlend * this.flopBlend * (3 - 2 * this.flopBlend); r.quaternion.slerpQuaternions(yq, this.flopQ, k); } else r.quaternion.copy(yq); }
    const em = s.emote || 0;
    // acceleration-driven tilt (wobble)
    const acc = this._v.copy(s.vel).sub(this.prevVel).divideScalar(Math.max(dt, 1e-3)); this.prevVel.copy(s.vel);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const fwdA = acc.x * sy + acc.z * cy, sideA = acc.x * cy - acc.z * sy;
    const fwdV = s.vel.x * sy + s.vel.z * cy;
    const tx = THREE.MathUtils.clamp(fwdA * 0.012 + (s.ground ? fwdV * 0.035 : 0), -0.4, 0.4), tz = THREE.MathUtils.clamp(-sideA * 0.012, -0.35, 0.35);
    const k = 120, d = 9;
    this.tiltV.x += ((tx - this.tilt.x) * k - this.tiltV.x * d) * dt; this.tiltV.z += ((tz - this.tilt.z) * k - this.tiltV.z * d) * dt;
    this.tilt.x += this.tiltV.x * dt; this.tilt.z += this.tiltV.z * dt;
    // squash on landing / stretch in air
    if (s.ground && !this.wasGround) this.squashV -= Math.min(6, Math.abs(this.prevVY || 0) * 0.35);
    this.wasGround = s.ground; this.prevVY = s.vel.y;
    const target = s.ground ? 0 : THREE.MathUtils.clamp(-s.vel.y * 0.01, -0.06, 0.08);
    this.squashV += ((target - this.squash) * 260 - this.squashV * 14) * dt; this.squash += this.squashV * dt;
    const sq = THREE.MathUtils.clamp(this.squash, -0.35, 0.25);
    const breathe = Math.sin(this.time * 2.2) * 0.012;
    const bob = em === 2 ? Math.abs(Math.sin(this.time * 8.5)) : 0, jig = em === 3 ? Math.sin(this.time * 30) * 0.05 : 0;
    this.inner.scale.set(1 - sq * 0.5 - breathe * 0.5 + bob * 0.05, 1 + sq + breathe - bob * 0.07 + jig * 0.4, 1 - sq * 0.5 - breathe * 0.5 + bob * 0.05);
    if (s.flop) this.inner.rotation.set(Math.sin(this.time * 7) * 0.06, 0, Math.cos(this.time * 6) * 0.06);
    else this.inner.rotation.set(this.tilt.x + (s.dizzy ? Math.sin(this.time * 9) * 0.15 : 0) + (em === 3 ? -0.18 + jig : 0), em === 2 ? Math.sin(this.time * 4.25) * 0.45 : 0, this.tilt.z + (s.dizzy ? Math.cos(this.time * 9) * 0.15 : 0) + (em === 2 ? Math.sin(this.time * 8.5) * 0.12 : 0));
    if (s.swim) this.inner.rotation.set(0.95 + Math.sin(this.time * 5) * 0.06, 0, Math.sin(this.time * 2.5) * 0.1);
    else if (s.sit) { this.inner.rotation.x *= 0.6; this.inner.rotation.z *= 0.6; }
    if (em !== this.emo) { this.emo = em; this.emoT = 0; } this.emoT += dt; if (em > 3 && !s.flop && this.emoBody) this.emoBody(em, s);
    if (this.idleAct === 3) { this.inner.scale.y += idk * 0.09; this.inner.scale.x -= idk * 0.03; this.inner.scale.z -= idk * 0.03; this.inner.rotation.x -= idk * 0.12; }
    this.inner.position.y = -sq * 0.3 + bob * 0.09 + (em > 3 && !s.flop ? this.emoY || 0 : 0);
    // head look: the face slides around the bean toward where the player is looking
    let hy = 0;
    if (s.lookYaw != null && !s.flop && !em) { let a = s.lookYaw - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); hy = THREE.MathUtils.clamp(a, -1.25, 1.25); } const hy0 = hy; if (this.person) hy *= 0.8;
    if (s.dizzy) hy = Math.sin(this.time * 7) * 0.6;
    if (this.idleAct === 1) hy = Math.sin(this.idleA / 2.6 * Math.PI * 2) * 1.0;
    if (em === 15) hy = Math.sin(this.time * 11) * 0.7; else if (em === 5) hy = [0.7, 0, -0.7, 0][Math.floor(this.time * 1.6) % 4];
    this.headYaw += (hy - this.headYaw) * Math.min(1, dt * (em === 15 ? 22 : 7)); this.head.rotation.y = this.headYaw;
    if (this.person) { const h = this.head.rotation, I = this.inner.rotation, w = s.flop ? 0 : THREE.MathUtils.clamp(-(s.look || 0) * 0.42, -0.45, 0.42) - (s.swim ? 0.75 : THREE.MathUtils.clamp(I.x + this.chest.rotation.x, -0.5, 0.7) * 0.62) + (this.idleAct === 3 ? -0.30 * idk : 0) + (em === 9 ? 0.25 : 0); h.order = 'YXZ'; this.headPitch += (w - this.headPitch) * Math.min(1, dt * 9); h.x = this.headPitch; h.z = THREE.MathUtils.clamp(-this.tilt.z * 0.5, -0.2, 0.2) + (s.flop ? Math.sin(this.time * 8) * 0.12 : 0) + (this.mood === 'happy' || this.mood === 'sad' ? Math.sin(this.time * 0.7) * 0.05 : 0); } else this.face.rotation.x = THREE.MathUtils.clamp(-(s.look || 0) * 0.25, -0.25, 0.2);
    // walk cycle
    const hs = Math.hypot(s.vel.x - (s.gvel ? s.gvel.x : 0), s.vel.z - (s.gvel ? s.gvel.z : 0));
    if (s.ground) this.walk += hs * dt * (this.person ? 6.2832 / this.person.stride(hs) : 3.1) * (fwdV < -0.6 ? -1 : 1); else this.walk += dt * 4; this.swimming = !!s.swim; const PP = this.person; if (PP) PP.body(s, dt, { sq, hs, em, idk });
    const stride = Math.min(1, hs / 4.5);
    for (let i = 0; i < 2 && !PP; i++) {
      const side = i ? 1 : -1, ph = this.walk + (i ? Math.PI : 0);
      let fz = 0.04, fy = -0.6, fx = side * 0.17;
      if (s.ground) { fz += Math.sin(ph) * 0.28 * stride; fy += Math.max(0, Math.cos(ph)) * 0.16 * stride; }
      else { fz += Math.sin(ph * 0.6) * 0.12 + 0.08; fy -= 0.04; }
      if (s.cheer) { fy += Math.max(0, Math.sin(this.time * 10 + i * 3)) * 0.05; }
      if (this.idleAct === 2 && i === 1) { fy += Math.max(0, Math.sin(this.idleA * 15)) * 0.07 * idk; fz += 0.06 * idk; }
      if (em === 2 && s.ground) { fy += Math.max(0, Math.sin(this.time * 8.5 + i * Math.PI)) * 0.12; fx += side * 0.04; }
      if (em > 3 && !s.flop && this.emoFoot) { const o = this.emoFoot(em, i); fx += side * o[0]; fy += o[1]; fz += o[2]; }
      if (s.flop) { fx = side * 0.22 + Math.sin(this.time * 9 + i * 2) * 0.06; fy = -0.58 + Math.sin(this.time * 15 + i * 2.4) * 0.1; fz = Math.sin(this.time * 12 + i * 3.1) * 0.26; }
      if (s.sit) { fx = side * 0.19; fy = -0.47 + (s.cheer ? Math.max(0, Math.sin(this.time * 10 + i * 3)) * 0.05 : 0); fz = 0.44; }
      if (s.swim) { fx = side * 0.15; fy = -0.62; fz = Math.sin(this.time * 9 + i * Math.PI) * 0.16 - 0.04; }
      const foot = this.feet[i]; foot.position.set(fx, fy - 0.03 - sq * 0.25, fz); foot.rotation.x = s.flop ? Math.sin(this.time * 12 + i) * 0.6 : s.sit ? -0.2 : s.swim ? 1.5 : s.ground ? -Math.cos(ph) * 0.3 * stride : 0.3;
      const leg = this.legs[i]; const hip = this._hip || (this._hip = new V3()); hip.set(side * 0.16, -0.38 - sq * 0.2, 0);
      if (s.swim) { const iq = this.inner.quaternion; foot.position.applyQuaternion(iq); hip.applyQuaternion(iq); fx = foot.position.x; fy = foot.position.y + 0.03 + sq * 0.25; fz = foot.position.z; }
      const dir = this._v.set(fx - hip.x, fy - hip.y, fz - hip.z); const len = dir.length();
      leg.position.copy(hip); leg.scale.set(1, len, 1); leg.quaternion.setFromUnitVectors(new V3(0, -1, 0), dir.normalize());
    }
    // blink & expressions
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = 0.14; this.blinkT = 2 + Math.random() * 4; }
    if (this.blink > 0) this.blink -= dt;
    if (this.idleAct === 3 && idk > 0.5) this.blink = Math.max(this.blink, 0.02);
    const ko = s.flop && s.ground && this.flopT > 0.25, spinEyes = (s.flop && !ko) || s.dizzy;
    const surprised = (!s.ground && s.vel.y < -9) || (s.flop && !ko) || s.launched;
    const mood = em === 9 ? 'cry' : em === 15 ? 'angry' : this.mood, happy = s.cheer || (em > 1 && em < 8) || em === 12 || em === 13 || mood === 'joy'; this.vk += ((this.voice || 0) - this.vk) * Math.min(1, dt * 28); const vo = this.vk;
    if (PP) PP.look(s, dt, { mood, blink: this.blink > 0, surprised, ko, happy, spin: spinEyes, open: vo, em, photo: !!this.photo, idk, want: hy0 });
    const st = this.look.eyes, photo = !!this.photo, arcs = st === 'happy' && !surprised;
    const big = st === 'big' ? 1.3 : 1, half = st === 'sleepy' && !surprised;
    const ey = this.blink > 0 ? 0.12 : (happy ? 0.35 : surprised || mood === 'scared' ? 1.35 : mood === 'sad' || mood === 'cry' ? 0.92 : mood === 'happy' ? 0.95 : 1.15);
    this.eyes.forEach(e => { e.scale.set(big, ey * big, 0.6 * big); e.visible = !ko && !photo && !arcs; });
    this.lids.forEach(l => { l.visible = half && !ko && !photo && this.blink <= 0 && !happy; l.scale.set(1.05 * big, 1.2 * big, 0.7 * big); });
    const ang = mood === 'angry' || (st === 'angry' && !mood), sadB = mood === 'sad' || mood === 'cry' || mood === 'scared'; this.brows.forEach((b, i) => { const sd = i ? 1 : -1; b.visible = (ang || sadB) && !ko && !photo; b.position.y = 0.135 + (surprised || mood === 'scared' ? 0.05 : 0) + (big - 1) * 0.08; b.rotation.z = sd * (sadB ? -0.36 : 0.38); });
    this.arcs.forEach(a => { a.visible = arcs && !ko && !photo; a.scale.setScalar(this.blink > 0 ? 0.8 : 1); });
    this.xEyes.forEach((x, i) => { x.visible = ko; x.rotation.z = Math.sin(this.time * 3 + i) * 0.15; });
    this.pupils.forEach((p, i) => {
      p.visible = !ko && !photo && !arcs; p.scale.set((surprised || mood === 'scared' ? 0.74 : 1) * big, (this.blink > 0 ? 0.1 : (happy ? 0.3 : half ? 0.8 : 1.15)) * big, 0.5); p.userData.hl.visible = this.blink <= 0 && !ko && !photo && !arcs;
      const a = this.time * (s.flop ? 14 : 7) * (i ? 1 : -1), rr = spinEyes ? 0.028 : 0; p.position.set(p.userData.home.x + Math.cos(a) * rr, p.userData.home.y + Math.sin(a) * rr - (half ? 0.02 : 0), p.userData.home.z);
    });
    const open = vo > 0.05; this.mouth.visible = !surprised && !ko && !photo && !open; this.mouthO.visible = (surprised || ko || open) && !photo; { const dn = sadB && !happy; this.mouth.rotation.z = dn ? 0 : Math.PI; this.mouth.position.y = dn ? -0.135 : -0.1; }
    this.cheeks.forEach(c => { c.visible = !photo; });
    const ms = em === 3 ? 1.7 + Math.abs(Math.sin(this.time * 30)) * 0.25 : happy || mood === 'happy' ? 1.4 : sadB ? 0.8 : 1;
    this.mouth.scale.set(ms, ms, 1); this.mouthO.scale.set(ko ? 0.7 : 1 + Math.sin(this.time * 20) * (s.flop ? 0.15 : 0), ko ? 0.6 : 1.2 + (surprised ? 0.3 : 0), 0.4); if (open && !ko) this.mouthO.scale.set(1.25 + vo * 0.35, 0.45 + vo * 1.55, 0.4);
    if (mood === 'cry' || this.tears) { const T = this.tears || (this.tears = [-1, 1].map(sd => { const m = new THREE.Mesh(shared('tear', () => new THREE.SphereGeometry(0.022, 10, 8)), MAT('#8fd6ff', 0.05, { emissive: '#2f7fd0', emissiveIntensity: 0.35 })); m.userData.s = sd; this.face.add(m); return m; })); T.forEach((m, i) => { const k = (this.time * 0.7 + i * 0.45) % 1, x = m.userData.s * ((this.person ? this.person.H.eye.x : 0.13) + k * 0.03), y = -0.03 - k * 0.19; m.visible = mood === 'cry'; m.position.set(x, y, (this.person ? this.person.H.z(x, y + FACE_Y) : headZ(x, y + FACE_Y)) + 0.008); m.scale.set(1, 1.3, 0.7).multiplyScalar(Math.min(1, k * 6) * (k > 0.85 ? (1 - k) / 0.15 : 1)); }); }
    // photo face: the jaw flaps while talking, drops when screaming or laughing
    this.talkT = Math.max(0, this.talkT - dt);
    const tk = surprised ? 0.85 + Math.sin(this.time * 30) * 0.15 : ko ? 0.45 : em === 3 ? 0.5 + Math.abs(Math.sin(this.time * 22)) * 0.5 : open ? vo : this.talkT > 0 ? Math.abs(Math.sin(this.time * 15)) : happy ? 0.25 : 0;
    this.talkU.value += (tk - this.talkU.value) * Math.min(1, dt * 20);
    if (this.halo) { this.halo.position.y = (this.halo.userData.y ?? 0.22) + Math.sin(this.time * 2.5) * 0.03; this.halo.rotation.z = this.time; }
    if (this.cape) { const want = 0.15 + Math.min(1.25, Math.max(0, fwdV) * 0.2) + (s.ground ? 0 : 0.35) + Math.sin(this.time * 9) * 0.04 * (0.4 + stride); this.capeV += ((want - this.capeA) * 60 - this.capeV * 7) * dt; this.capeA += this.capeV * dt; this.cape.rotation.x = this.capeA; }
    if (this.scarfTail) this.scarfTail.rotation.x = -0.25 - Math.min(0.9, Math.max(0, fwdV) * 0.15) + Math.sin(this.time * 8) * 0.05;
    // speech bubble follows the head (stays upright even while flopping)
    if (this.bubble) { const b = this.bubble, u = b.userData; u.t += dt; const pop = Math.min(1, u.t / 0.12), fade = u.t > u.dur - 0.3 ? Math.max(0, (u.dur - u.t) / 0.3) : 1;
      b.position.set(r.position.x, r.position.y + (this.person ? this.labelY() + 0.22 : 1.6) + Math.sin(u.t * 6) * 0.03, r.position.z); const hh = 0.62 * pop; b.scale.set(hh * (b.material.map.userData.aspect || 3), hh, 1); b.material.opacity = fade;
      if (u.t >= u.dur) { this.limbs.remove(b); b.material.map.dispose(); this.bubble = null; } }
    // arms
    r.updateMatrixWorld(true); if (PP) PP.arms(s, dt, { em, sq, idk });
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1, hand = s.hands[i], h = this.hands[i];
      if (!PP) { const sh = this._v.set(side * 0.235, -0.085, 0.02); this.inner.localToWorld(sh); h.position.copy(hand);
        const ks = this.ks || 1, hs2 = (s.grab && s.grab[i] ? 1.12 : 1) * ks; h.scale.setScalar(hs2);
        const a = this.arms[i]; const dir = hand.clone().sub(sh); const len = Math.max(0.05, dir.length() - 0.05);
        a.position.copy(sh); a.scale.set(ks, ks, len); a.lookAt(hand); }
      const au = this.auras[i]; au.visible = !!s.mag; if (s.mag) { au.position.copy(h.position); au.scale.setScalar(1 + Math.sin(this.time * 18 + i * 2) * 0.18); }
    }
    if (s.mag) this.auraMat.color.set(s.mag > 0 ? '#ff4a5a' : '#3f8cff');
    this.hookAt = s.hookAt || null; this.towAt = s.towAt || null;
    // powers: an umbrella to float with, a sucker on a rope
    this.gk = (this.gk || 0) + ((s.glide && (((s.fx | 0) >> 5) & 31) !== 18 ? 1 : 0) - (this.gk || 0)) * Math.min(1, dt * 14);
    if (this.gk > 0.02 || this.brolly) { const b = this.brolly || (this.brolly = brollyMesh(this.color)); if (!b.parent) this.limbs.add(b); b.visible = this.gk > 0.02; if (b.visible) { const A = this.hands[0].position, B = this.hands[1].position, ks = this.ks || 1; b.position.set((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); b.quaternion.copy(r.quaternion); b.rotateX(this.tilt.x * 0.6); b.rotateZ(this.tilt.z * 0.6 + Math.sin(this.time * 3) * 0.05); b.userData.top.scale.set(this.gk, 0.35 + this.gk * 0.65, this.gk); b.scale.setScalar(ks); } }
    if (this.towAt || this.sucker) { const q = this.sucker || (this.sucker = suckerMesh()); if (!q.parent) this.limbs.add(q); q.visible = !!this.towAt; if (this.towAt) { q.position.set(...this.towAt); q.lookAt(this.hands[1].position); } }
    if (this.partyFx) this.partyFx(s, dt);
    if (PP) PP.finish(dt);
  }
}

function brollyMesh(col) {
  const g = new THREE.Group(), top = new THREE.Group(), st = MAT('#7a5230', 0.5); const stick = new THREE.Mesh(shared('brStick', () => new THREE.CylinderGeometry(0.026, 0.026, 1.05, 8).translate(0, 0.42, 0)), st); g.add(stick);
  const hook = new THREE.Mesh(shared('brHook', () => new THREE.TorusGeometry(0.075, 0.026, 6, 14, Math.PI)), st); hook.position.set(0.075, -0.1, 0); hook.rotation.z = Math.PI; g.add(hook); top.position.y = 0.86; g.add(top);
  const geo = shared('brTop', () => { const s = new THREE.SphereGeometry(0.98, 32, 10, 0, Math.PI * 2, 0, Math.PI * 0.4).toNonIndexed(), p = s.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const a = Math.atan2(p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2), p.getX(i) + p.getX(i + 1) + p.getX(i + 2)), k = Math.floor((a / Math.PI + 1) * 4) % 2 ? 1 : 0; for (let j = 0; j < 3; j++) c.fill(k, (i + j) * 3, (i + j) * 3 + 3); } s.setAttribute('aStripe', new THREE.BufferAttribute(c, 3)); for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), rr = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) - 0.62 - Math.abs(Math.sin(a * 4)) * 0.05 * rr); } s.computeVertexNormals(); return s; });
  const col2 = '#fff6ea', m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, side: THREE.DoubleSide, vertexColors: true }), G = geo.clone(), a = G.attributes.aStripe.array, A = new THREE.Color(col).multiplyScalar(0.95), B = new THREE.Color(col2), cc = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) (a[i] ? A : B).toArray(cc, i); G.setAttribute('color', new THREE.BufferAttribute(cc, 3)); const t = new THREE.Mesh(G, m); t.castShadow = true; top.add(t); g.userData.top = top; return g;
}
function suckerMesh() { const g = new THREE.Group(), a = new THREE.Mesh(shared('skCup', () => new THREE.CylinderGeometry(0.09, 0.24, 0.2, 18).rotateX(Math.PI / 2).translate(0, 0, 0.1)), MAT('#d8493c', 0.5)), b = new THREE.Mesh(shared('skStick', () => new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8).rotateX(Math.PI / 2).translate(0, 0, 0.42)), MAT('#d9a86a', 0.6)); a.castShadow = b.castShadow = true; g.add(a, b); return g; }
/* ---------------- open world: sea, terrain, roads, vehicles, ship, palms, collectibles ---------------- */
export const waveAt = (x, z, t) => Math.sin(x * 0.21 + t * 1.1) * 0.07 + Math.sin(z * 0.17 - t * 0.9) * 0.05 + Math.sin((x + z) * 0.43 + t * 1.9) * 0.025;
// animated sea: swell + ripple normals, turquoise shallows and foam from a terrain height texture, sun glints, see-through near the beach
export function waterMesh(hm, theme) {
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uDeep: { value: new THREE.Color('#0d5a93') }, uShallow: { value: new THREE.Color('#37cdc4') }, uSky: { value: new THREE.Color(theme.horizon) }, uTop: { value: new THREE.Color(theme.top) }, uSun: { value: new THREE.Color(theme.sun) }, uSunDir: { value: new V3(...theme.sunDir) }, uHB: { value: new THREE.Vector4(hm.x0, hm.z0, hm.size, 0) }, uHR: { value: new THREE.Vector2(hm.hmin, hm.hmax) } }]),
    vertexShader: 'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `uniform float uTime; uniform vec3 uDeep,uShallow,uSky,uTop,uSun,uSunDir; uniform sampler2D uHeight; uniform vec4 uHB; uniform vec2 uHR; varying vec3 vW;
      #include <fog_pars_fragment>
      float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p=vW.xz; float t=uTime;
        float dx=cos(p.x*0.21+t*1.1)*0.0147+cos((p.x+p.y)*0.43+t*1.9)*0.0107, dz=cos(p.y*0.17-t*0.9)*0.0085+cos((p.x+p.y)*0.43+t*1.9)*0.0107;
        vec2 q1=p*0.55+vec2(t*0.35,t*0.21), q2=p*1.3+vec2(-t*0.5,t*0.42); float e=0.1, r1=vn(q1), r2=vn(q2);
        dx+=(vn(q1+vec2(e,0.))-r1)/e*0.02+(vn(q2+vec2(e,0.))-r2)/e*0.026; dz+=(vn(q1+vec2(0.,e))-r1)/e*0.02+(vn(q2+vec2(0.,e))-r2)/e*0.026;
        vec3 n=normalize(vec3(-dx*2.2,1.,-dz*2.2)); vec3 V=normalize(cameraPosition-vW); float dist=length(cameraPosition-vW);
        n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(40.,520.,dist)*0.75));
        vec2 uv=(p-uHB.xy)/uHB.z; float inside=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        float h=mix(-25.,mix(uHR.x,uHR.y,texture2D(uHeight,clamp(uv,0.,1.)).r),inside); float depth=max(0.,-h);
        vec3 wc=mix(uShallow,uDeep,smoothstep(0.4,11.,depth));
        float fr=0.02+0.98*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); vec3 skyR=mix(uSky,uTop*0.9,pow(clamp(R.y,0.,1.),0.55));
        wc*=0.85+0.3*clamp(dot(n,normalize(uSunDir)),0.,1.); vec3 col=mix(wc,skyR,clamp(fr,0.,0.85));
        vec3 H=normalize(normalize(uSunDir)+V); col+=uSun*(pow(max(dot(n,H),0.),300.)*3.0+pow(max(dot(R,normalize(uSunDir)),0.),1400.)*14.0*vn(p*3.+t));
        float band=1.-smoothstep(0.,1.2,depth); float fo=band*(0.5+0.5*sin(depth*8.-t*2.3+vn(p*0.35)*6.));
        col=mix(col,vec3(0.97,0.99,1.),clamp(fo,0.,1.)*0.7+band*0.12);
        gl_FragColor=vec4(col,mix(0.55,0.97,smoothstep(0.,2.6,depth)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`, transparent: true, fog: true
  });
  mat.uniforms.uHeight = { value: hm.tex };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600), mat); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.receiveShadow = false; m.userData.noBatch = true; m.frustumCulled = false;
  m.userData.tick = t => { mat.uniforms.uTime.value = t; };
  return m;
}
// terrain mesh for a height grid: sand at the shore, grass inland, rock on steep slopes
export function terrainMesh(T, theme) {
  const n = T.n, N = n + 1, cell = T.size / n, pos = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2), idx = new Uint32Array(n * n * 6);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = i * N + j, x = T.x0 + i * cell, z = T.z0 + j * cell; pos[k * 3] = x; pos[k * 3 + 1] = T.H[k]; pos[k * 3 + 2] = z; uv[k * 2] = x * 0.085; uv[k * 2 + 1] = z * 0.085; }
  let q = 0; const cut = T.deep ?? -8.6; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * N + j, b = a + N, c = a + 1, d = b + 1; if (T.H[a] < cut && T.H[b] < cut && T.H[c] < cut && T.H[d] < cut) continue; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx.subarray(0, q), 1)); g.computeVertexNormals();
  const nrm = g.attributes.normal, col = new Float32Array(N * N * 3), c = new THREE.Color();
  const sand = new THREE.Color('#e7d4a2'), wet = new THREE.Color('#c9b386'), deep = new THREE.Color('#8f8a70'), g1 = new THREE.Color(theme.grass), g2 = new THREE.Color(theme.grass2), rock = new THREE.Color('#a39581'), dirt = new THREE.Color(theme.dirt);
  for (let k = 0; k < N * N; k++) {
    const x = pos[k * 3], h = pos[k * 3 + 1], z = pos[k * 3 + 2], ny = nrm.getY(k), nz = noise.noise(x * 0.04, z * 0.04) * 0.5 + 0.5, fine = noise.noise(x * 0.3, z * 0.3) * 0.5 + 0.5;
    if (h < -0.1) c.copy(wet).lerp(deep, Math.min(1, (-0.1 - h) / 6));
    else if (h < 1.25) c.copy(sand).lerp(wet, h < 0.35 ? (0.35 - h) * 1.6 : 0);
    else { c.copy(g1).lerp(g2, nz * 0.8); if (fine > 0.78) c.lerp(dirt, (fine - 0.78) * 1.6); if (h < 1.9) c.lerp(sand, (1.9 - h) / 0.65); }
    const rk = Math.max(THREE.MathUtils.smoothstep(0.86, 0.66, ny), THREE.MathUtils.smoothstep(16, 24, h) * 0.85);
    if (rk > 0) c.lerp(rock, rk);
    if (T.paint) T.paint(c, x, z, h);
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, weatherize(new THREE.MeshStandardMaterial({ vertexColors: true, map: tex('grass'), normalMap: texN('grass', 3), normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.95 })));
  m.receiveShadow = true; m.castShadow = false; m.userData.noBatch = true; return m;
}
let ROADT = null;
function roadTex() {
  if (ROADT) return ROADT;
  ROADT = canvasTex(128, 512, (g, w, h) => { g.fillStyle = '#50555e'; g.fillRect(0, 0, w, h); const r = mulberry(77); for (let i = 0; i < 1600; i++) { const v = 60 + r() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v + 6},.5)`; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
    g.fillStyle = '#eef0f2'; g.fillRect(5, 0, 4, h); g.fillRect(w - 9, 0, 4, h); g.fillStyle = '#ffd04d'; for (let y = 0; y < h; y += 128) g.fillRect(w / 2 - 3, y + 20, 6, 70); grain(g, w, h, 10, 7); }, true);
  return ROADT;
}
// ribbon along a path [{x,y,z}]
export function roadMesh(pts, width, closed) {
  const P = closed ? pts.concat([pts[0]]) : pts, n = P.length, pos = [], uv = [], idx = []; let dist = 0;
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    if (closed && (i === 0 || i === n - 1)) { const a2 = P[n - 2], b2 = P[1]; tx = b2.x - a2.x; tz = b2.z - a2.z; const l2 = Math.hypot(tx, tz) || 1; tx /= l2; tz /= l2; }
    if (i) dist += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z);
    const px = -tz * width / 2, pz = tx * width / 2;
    pos.push(P[i].x + px, P[i].y, P[i].z + pz, P[i].x - px, P[i].y, P[i].z - pz); uv.push(0, dist / 8, 1, dist / 8);
    if (i < n - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: roadTex(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.receiveShadow = true; m.userData.noBatch = true; return m;
}
function hullGeo(shape, depth, top, cols) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 10 });
  g.rotateX(Math.PI / 2); g.translate(0, top, 0);
  colorize(g, (c, x, y) => { c.set(y < cols[0] ? cols[1] : y > cols[2] ? cols[3] : cols[4]); }); g.computeVertexNormals(); return g;
}
// open-top buggy: origin = chassis centre, wheels on pivots that the physics moves
export function carMesh(color) {
  const g = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.15, metalness: 0.15 }), dark = MAT('#2b2f38', 0.6), chrome = MAT('#d9dee6', 0.2, { metalness: 0.9 }), seat = MAT('#8a3b2e', 0.7);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  add(rbox(1.9, 0.46, 4.1, 0.2), paint, 0, -0.05, 0); add(rbox(1.72, 0.26, 1.3, 0.13), paint, 0, 0.28, 1.36); add(rbox(1.72, 0.24, 0.72, 0.12), paint, 0, 0.27, -1.72);
  add(rbox(0.12, 0.2, 2.1, 0.05), paint, -0.9, 0.24, -0.38); add(rbox(0.12, 0.2, 2.1, 0.05), paint, 0.9, 0.24, -0.38);
  add(new THREE.BoxGeometry(1.62, 0.06, 2.2), dark, 0, 0.16, -0.4);
  for (const s of [-1, 1]) { add(rbox(0.56, 0.18, 0.52, 0.06), seat, s * 0.42, 0.24, -0.05); const bk = add(rbox(0.56, 0.58, 0.14, 0.06), seat, s * 0.42, 0.5, -0.36); bk.rotation.x = -0.15; }
  add(rbox(1.46, 0.18, 0.52, 0.06), seat, 0, 0.26, -1.15); const rb = add(rbox(1.46, 0.5, 0.14, 0.06), seat, 0, 0.52, -1.44); rb.rotation.x = -0.12;
  const bar = add(new THREE.TorusGeometry(0.78, 0.045, 8, 20, Math.PI), chrome, 0, 0.3, -1.6); bar.rotation.y = 0;
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8), chrome, s * 0.8, 0.62, 0.74).rotation.x = -0.35;
  add(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), chrome, 0, 0.92, 0.63).rotation.z = Math.PI / 2;
  const glass = add(new THREE.PlaneGeometry(1.56, 0.56), new THREE.MeshPhysicalMaterial({ color: '#cfeaff', roughness: 0.05, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }), 0, 0.64, 0.73); glass.rotation.x = 0.35; glass.castShadow = false;
  const sw = new THREE.Group(); sw.position.set(-0.42, 0.66, 0.42); sw.rotation.x = -0.9; g.add(sw);
  const swm = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 22), dark); sw.add(swm); const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.03), dark); sw.add(spoke);
  const col = add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), dark, -0.42, 0.5, 0.6); col.rotation.x = 0.68;
  const head = MAT('#fff8dc', 0.2, { emissive: '#ffe7a3', emissiveIntensity: 1.2 }), tail = MAT('#ff4a3d', 0.3, { emissive: '#ff2a1d', emissiveIntensity: 0.8 });
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.13, 14, 10), head, s * 0.6, 0.18, 2.05).scale.set(1, 1, 0.5); add(rbox(0.26, 0.12, 0.05, 0.02), tail, s * 0.6, 0.18, -2.06); }
  add(rbox(1.84, 0.16, 0.18, 0.06), chrome, 0, -0.2, 2.1); add(rbox(1.84, 0.16, 0.18, 0.06), dark, 0, -0.2, -2.1);
  add(new THREE.BoxGeometry(0.5, 0.1, 0.02), MAT('#ffffff', 0.5), 0, -0.02, 2.06);
  const wheels = [], tireG = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 24), hubG = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 12), rubber = MAT('#22252c', 0.85);
  for (const [x, z] of [[-0.92, 1.35], [0.92, 1.35], [-0.92, -1.35], [0.92, -1.35]]) {
    const piv = new THREE.Group(); piv.position.set(x, -0.45, z); g.add(piv); const spin = new THREE.Group(); piv.add(spin);
    const t = new THREE.Mesh(tireG, rubber); t.rotation.z = Math.PI / 2; t.castShadow = true; spin.add(t); const h = new THREE.Mesh(hubG, chrome); h.rotation.z = Math.PI / 2; spin.add(h);
    for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.05, 0.36), chrome); sp.rotation.x = k * Math.PI / 3; spin.add(sp); }
    const fender = add(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 16, 1, true, -Math.PI / 2 - 0.2, Math.PI + 0.4), paint, x * 1.02, -0.3, z); fender.rotation.z = Math.PI / 2; fender.material = paint; fender.scale.set(1, 1, 1);
    wheels.push({ piv, spin });
  }
  g.userData = { wheels, sw };
  return g;
}
// speedboat: origin = hull centre, bow towards +z
export function boatMesh(color) {
  const g = new THREE.Group(), white = MAT('#f6f4ee', 0.45), wood = new THREE.MeshStandardMaterial({ map: tex('wood'), roughness: 0.75 }), dark = MAT('#2b2f38', 0.55), cush = MAT('#e9e1cf', 0.75), chrome = MAT('#d9dee6', 0.2, { metalness: 0.9 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const sh = new THREE.Shape(); sh.moveTo(-1.0, -2.6); sh.lineTo(1.0, -2.6); sh.lineTo(1.05, 0.9); sh.quadraticCurveTo(0.95, 2.3, 0, 2.95); sh.quadraticCurveTo(-0.95, 2.3, -1.05, 0.9); sh.closePath();
  add(hullGeo(sh, 0.82, 0.42, [-0.12, '#b8342c', 0.28, color, '#f6f4ee']), MAT('#ffffff', 0.4, { vertexColors: true }), 0, 0, 0);
  const ins = new THREE.Shape(); ins.moveTo(-0.85, -2.45); ins.lineTo(0.85, -2.45); ins.lineTo(0.9, 0.8); ins.quadraticCurveTo(0.8, 2.0, 0, 2.5); ins.quadraticCurveTo(-0.8, 2.0, -0.9, 0.8); ins.closePath();
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(ins), wood); deck.rotation.x = Math.PI / 2; deck.position.y = 0.47; deck.scale.set(1, 1, 1); deck.receiveShadow = true; g.add(deck); deck.rotation.x = -Math.PI / 2; deck.scale.y = -1;
  add(rbox(0.9, 0.62, 0.5, 0.1), white, 0, 0.78, 0.05); const ws = add(new THREE.PlaneGeometry(0.95, 0.42), new THREE.MeshPhysicalMaterial({ color: '#cfeaff', roughness: 0.05, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }), 0, 1.25, 0.25); ws.rotation.x = 0.45; ws.castShadow = false;
  const sw = new THREE.Group(); sw.position.set(0, 1.08, -0.22); sw.rotation.x = -0.7; g.add(sw); sw.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 20), dark)); sw.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.03), dark));
  add(rbox(0.55, 0.2, 0.5, 0.06), cush, 0, 0.6, -0.65); add(rbox(0.55, 0.45, 0.12, 0.05), cush, 0, 0.8, -0.92);
  add(rbox(1.5, 0.2, 0.55, 0.06), cush, 0, 0.6, -1.75); add(rbox(1.5, 0.42, 0.12, 0.05), cush, 0, 0.8, -2.05);
  add(rbox(1.1, 0.16, 0.7, 0.06), cush, 0, 0.58, 1.25);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.025, 0.025, 2.0, 6), chrome, s * 0.86, 0.75, 1.3).rotation.x = Math.PI / 2 - 0.08;
  add(rbox(0.42, 0.75, 0.45, 0.1), dark, 0, 0.62, -2.78); add(rbox(0.36, 0.2, 0.4, 0.06), MAT(color, 0.4), 0, 1.02, -2.78);
  const prop = new THREE.Group(); prop.position.set(0, -0.15, -2.95); g.add(prop); for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.03), chrome); b.rotation.z = k * 2.094; b.position.set(Math.sin(k * 2.094) * 0.1, Math.cos(k * 2.094) * 0.1, 0); prop.add(b); }
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), dark, 0, 0.12, -2.92);
  g.userData = { prop, sw };
  return g;
}
// materials that look the same share a key, so meshes built with separate-but-identical materials can still be merged
// (anything with custom shader code keeps its own key)
const _obc = THREE.Material.prototype.onBeforeCompile;
export function matKey(m) {
  if (m.isShaderMaterial || (m.onBeforeCompile && m.onBeforeCompile !== _obc) || m.userData.unique || m.userData.fellDepth) return m.uuid;
  const id = t => t ? t.uuid : '', c = x => x ? x.getHexString() : '';
  return [m.type, c(m.color), c(m.emissive), m.emissiveIntensity, id(m.map), id(m.normalMap), id(m.roughnessMap), id(m.emissiveMap), id(m.alphaMap), m.normalScale ? m.normalScale.x : '', m.roughness, m.metalness, m.transparent, m.opacity, m.side, m.vertexColors, m.flatShading, m.depthWrite, m.depthTest, m.alphaTest, m.toneMapped, m.fog, m.polygonOffset, m.polygonOffsetFactor, m.blending, m.envMapIntensity, m.transmission, m.clearcoat, m.ior, m.wireframe].join('|');
}
// merge every mesh under `root` that doesn't move relative to it (not under one of the `keep` objects) into one mesh per material:
// a buggy goes from ~50 draw calls to ~10
export function mergeStatic(root, keep = []) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), ks = new Set(keep.filter(Boolean)), groups = new Map(), victims = [];
  const visit = o => { if (ks.has(o)) return; if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.geometry && o.geometry.index !== undefined) { const g = o.geometry, key = matKey(o.material) + '|' + Object.keys(g.attributes).sort().join(','); let e = groups.get(key); if (!e) groups.set(key, e = { mat: o.material, list: [], cast: false, recv: false }); e.list.push(o); e.cast = e.cast || o.castShadow; e.recv = e.recv || o.receiveShadow; } for (const c of o.children) visit(c); };
  for (const c of root.children) visit(c);
  for (const e of groups.values()) {
    if (e.list.length < 2) continue;
    const mixed = new Set(e.list.map(m => !!m.geometry.index)).size > 1;
    const geos = e.list.map(m => { let g = m.geometry.clone(); if (mixed && g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; } g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); return g; });
    let geo = null; try { geo = mergeGeometries(geos, false); } catch (err) { geo = null; } geos.forEach(g => g.dispose()); if (!geo) continue;
    const m = new THREE.Mesh(geo, e.mat); m.castShadow = e.cast; m.receiveShadow = e.recv; root.add(m); e.list.forEach(x => victims.push(x));
  }
  for (const v of victims) if (v.parent) v.parent.remove(v);
  const prune = o => { for (const c of [...o.children]) { if (ks.has(c)) continue; prune(c); if (!c.isMesh && !c.isLight && c.children.length === 0 && c.type === 'Group') o.remove(c); } }; prune(root);
  return root;
}
// everything solid under `root`, as it stands now, in one single mesh (for things far away, and for scenery that never moves).
// o.min: leave out parts smaller than this; o.skip(mesh)
export function meld(root, o = {}) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), L = [], leaf = [], W = { wood: 'wood', stone: 'stone', grass: 'grass' };
  const visit = m => {
    if (m.visible === false || (o.skip && o.skip(m))) return;
    if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && !Array.isArray(m.material) && m.material.isMeshStandardMaterial && !m.material.transparent && m.geometry.attributes.position && m.geometry.attributes.normal) {
      const M = m.material, g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const mat = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
      if (!(g.boundingSphere.radius * mat.getMaxScaleOnAxis() < (o.min || 0))) {
        if (M.defines && M.defines.PK_LEAF !== undefined) leaf.push([m, mat]); else {
          let s = M; if (M.map || !M.userData.uber) { let l = M.userData.layer || 'plain'; if (M.map) for (const k in W) if (TEX[k] === M.map) l = W[k]; s = { color: M.color, roughness: M.roughness, metalness: M.metalness, emissive: M.emissive, emissiveIntensity: M.emissiveMap ? 0 : M.emissiveIntensity, vertexColors: M.vertexColors, flatShading: M.flatShading, userData: { layer: l } }; }
          L.push({ geo: g, mat: s, m: mat }); if (M.side === THREE.DoubleSide && g.index) { const f = new THREE.BufferGeometry(), N = g.attributes.normal.array.slice(), I = g.index.array.slice(); for (const k in g.attributes) f.setAttribute(k, g.attributes[k]); for (let i = 0; i < N.length; i++) N[i] = -N[i]; f.setAttribute('normal', new THREE.BufferAttribute(N, g.attributes.normal.itemSize, g.attributes.normal.normalized)); for (let i = 0; i < I.length; i += 3) { const q = I[i]; I[i] = I[i + 2]; I[i + 2] = q; } f.setIndex(new THREE.BufferAttribute(I, 1)); L.push({ geo: f, mat: s, m: mat }); }
        }
      }
    }
    for (const c of m.children) visit(c);
  };
  for (const c of root.children) visit(c);
  const out = []; if (L.length) { const m = new THREE.Mesh(mergeUber(L), mergedMat()); m.receiveShadow = true; out.push(m); }
  if (leaf.length) { const gs = leaf.map(([m, mat]) => { const g = m.geometry.clone(), c = m.material.color, K = g.attributes.color && g.attributes.color.array; if (K) for (let i = 0; i < K.length; i += 3) { K[i] *= c.r; K[i + 1] *= c.g; K[i + 2] *= c.b; } g.applyMatrix4(mat); return g; }); let geo = null; try { geo = mergeGeometries(gs, false); } catch (e) { geo = null; } if (geo && o.leafMat) { const m = new THREE.Mesh(geo, o.leafMat); m.receiveShadow = true; out.push(m); } gs.forEach(g => g.dispose()); }
  for (const m of out) { m.userData.noBatch = true; m.geometry.computeBoundingSphere(); } return out;
}
// helicopter: an open-sided bubble cabin, a tail boom with a little rotor, skids, and a two-blade main rotor.
// The outer group follows the physics body (yaw only); everything visible sits in `tilt`, which leans into the flight.
export function heliMesh(color) {
  const g = new THREE.Group(), tilt = new THREE.Group(); g.add(tilt);
  const paint = MAT(color, 0.35, { metalness: 0.15 }), white = MAT('#f4f2ec', 0.45), dark = MAT('#2b2f38', 0.55), metal = MAT('#c9ced6', 0.3, { metalness: 0.8 }), seat = MAT('#e9e1cf', 0.75);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfeaff', roughness: 0.05, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  const add = (geo, mat, x, y, z, par = tilt) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = mat !== glass; m.receiveShadow = true; par.add(m); return m; };
  add(rbox(1.7, 0.14, 2.6, 0.06), dark, 0, -0.45, 0);                       // floor
  add(rbox(1.78, 0.5, 2.7, 0.2), paint, 0, -0.62, 0);                        // belly
  add(rbox(1.7, 1.2, 0.18, 0.08), paint, 0, 0.18, -1.32);                    // back wall
  add(rbox(1.75, 0.16, 2.2, 0.08), paint, 0, 0.86, -0.2);                    // roof
  for (const s of [-1, 1]) { add(rbox(0.1, 1.3, 0.1, 0.04), paint, s * 0.82, 0.2, 0.75); add(rbox(0.1, 1.3, 0.1, 0.04), paint, s * 0.82, 0.2, -1.2); }
  const bub = add(new THREE.SphereGeometry(1.0, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, -0.35, 0.95); bub.rotation.x = Math.PI / 2; bub.scale.set(0.86, 0.9, 0.95);
  add(rbox(0.9, 0.35, 0.5, 0.1), dark, 0, -0.15, 1.15);                       // dashboard
  for (const z of [0.55, -0.55]) { add(rbox(1.5, 0.16, 0.5, 0.05), seat, 0, -0.3, z - 0.05); add(rbox(1.5, 0.5, 0.1, 0.04), seat, 0, -0.05, z - 0.33); }
  const stick = add(new THREE.CylinderGeometry(0.025, 0.03, 0.42, 6), dark, -0.38, -0.2, 0.95); stick.rotation.x = 0.4;
  // tail
  const boom = add(new THREE.CylinderGeometry(0.12, 0.26, 2.9, 12), paint, 0, 0.35, -2.7); boom.rotation.x = Math.PI / 2;
  add(rbox(0.08, 0.9, 0.6, 0.03), white, 0, 0.75, -4.0); add(rbox(0.9, 0.06, 0.4, 0.02), white, 0, 0.4, -3.9);
  const tail = new THREE.Group(); tail.position.set(0.12, 0.75, -4.05); tilt.add(tail);
  for (let k = 0; k < 2; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.09), dark); bl.rotation.x = k * Math.PI / 2; tail.add(bl); }
  // skids
  for (const s of [-1, 1]) { const sk = add(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), metal, s * 0.85, -1.0, 0.05); sk.rotation.x = Math.PI / 2;
    for (const z of [0.7, -0.6]) { const st = add(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6), metal, s * 0.82, -0.78, z); st.rotation.z = s * 0.25; } }
  // main rotor
  add(new THREE.CylinderGeometry(0.09, 0.12, 0.4, 10), metal, 0, 1.12, -0.2);
  const rotor = new THREE.Group(); rotor.position.set(0, 1.34, -0.2); tilt.add(rotor);
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12), dark, 0, 0, 0, rotor);
  for (let k = 0; k < 2; k++) { const bl = new THREE.Mesh(rbox(5.2, 0.05, 0.28, 0.02), dark); bl.rotation.y = k * Math.PI / 2 + 0.02; bl.castShadow = true; rotor.add(bl); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), new THREE.MeshBasicMaterial({ color: '#d8dde6', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.x = -Math.PI / 2; disc.position.y = 1.34; disc.position.z = -0.2; tilt.add(disc);
  g.userData = { tilt, rotor, tail, disc };
  return g;
}
function textTex(txt, col = '#1b3d6e', bg = null) { return canvasTex(512, 128, (g, w, h) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.font = '900 84px ui-rounded,"Nunito","Segoe UI",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(txt, w / 2, h / 2 + 4); }); }
// passenger ferry: deck at y = 1.6 (relative to the hull origin at the waterline)
export function ferryMesh() {
  const g = new THREE.Group(), white = MAT('#f7f5ef', 0.45), red = MAT('#d9433a', 0.5), blue = MAT('#2d6fb6', 0.5), wood = new THREE.MeshStandardMaterial({ map: tex('wood'), roughness: 0.75 }), glass = MAT('#3b4f66', 0.15, { metalness: 0.4, emissive: '#7fb7e8', emissiveIntensity: 0.25 }), metal = MAT('#c9d0d8', 0.3, { metalness: 0.7 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const sh = new THREE.Shape(); sh.moveTo(-3.6, -12); sh.lineTo(3.6, -12); sh.lineTo(3.7, 5); sh.quadraticCurveTo(3.4, 10, 0, 12.6); sh.quadraticCurveTo(-3.4, 10, -3.7, 5); sh.closePath();
  add(hullGeo(sh, 3.5, 1.5, [-0.1, '#a8312b', 0.95, '#2d6fb6', '#f7f5ef']), MAT('#ffffff', 0.45, { vertexColors: true }), 0, 0, 0);
  const dk = new THREE.Shape(); dk.moveTo(-3.45, -11.8); dk.lineTo(3.45, -11.8); dk.lineTo(3.55, 5); dk.quadraticCurveTo(3.25, 9.8, 0, 12.3); dk.quadraticCurveTo(-3.25, 9.8, -3.55, 5); dk.closePath();
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(dk), wood); deck.rotation.x = -Math.PI / 2; deck.scale.y = -1; deck.position.y = 1.62; deck.receiveShadow = true; g.add(deck);
  add(rbox(5.4, 2.5, 7.2, 0.15), white, 0, 2.85, -4.6); add(rbox(5.5, 0.9, 7.3, 0.1), glass, 0, 3.35, -4.6);
  add(rbox(3.6, 1.6, 3.2, 0.12), white, 0, 4.9, -3.4); add(rbox(3.7, 0.7, 3.3, 0.08), glass, 0, 5.1, -3.4); add(rbox(4.0, 0.15, 3.6, 0.05), blue, 0, 5.78, -3.4);
  const fn = add(new THREE.CylinderGeometry(0.75, 0.85, 2.6, 18), red, 0, 5.4, -7.2); add(new THREE.CylinderGeometry(0.77, 0.77, 0.35, 18), MAT('#22252c', 0.6), 0, 6.55, -7.2); add(new THREE.CylinderGeometry(0.87, 0.87, 0.25, 18), white, 0, 5.2, -7.2);
  const buoyM = MAT('#ff7a2e', 0.5); for (const s of [-1, 1]) for (const z of [-6.5, -2.7]) { const b = add(new THREE.TorusGeometry(0.35, 0.1, 8, 20), buoyM, s * 2.74, 2.6, z); b.rotation.y = Math.PI / 2; }
  // railings with gangway gaps (z 1.6..5) on both sides
  const rail = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 1.2)); for (let i = 0; i <= n; i++) add(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), metal, x1 + (x2 - x1) * i / n, 2.12, z1 + (z2 - z1) * i / n); const r = add(new THREE.CylinderGeometry(0.045, 0.045, L, 6), metal, (x1 + x2) / 2, 2.6, (z1 + z2) / 2); r.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(x2 - x1, 0, z2 - z1).normalize()); };
  for (const s of [-1, 1]) { rail(s * 3.4, -11.6, s * 3.4, 1.6); rail(s * 3.45, 5, s * 2.2, 10.2); }
  rail(-3.4, -11.6, 3.4, -11.6); rail(-2.2, 10.2, 0, 12.0); rail(2.2, 10.2, 0, 12.0);
  for (const s of [-1, 1]) { const nm = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: textTex('PAYTAK', '#ffffff'), transparent: true, depthWrite: false })); nm.position.set(s * 3.76, 1.05, 7.5); nm.rotation.y = s * Math.PI / 2 + (s > 0 ? 0.13 : -0.13); g.add(nm); }
  const flag = add(new THREE.PlaneGeometry(0.9, 0.55), MAT('#ff5f57', 0.6, { side: THREE.DoubleSide }), 0.45, 7.6, -3.4); add(new THREE.CylinderGeometry(0.03, 0.03, 2, 6), metal, 0, 6.8, -3.4);
  g.userData = { flag };
  return g;
}
// curved palm tree
export function palmMesh(mats, s = 1, seed = 1) {
  const r = mulberry(seed * 131 + 7), g = new THREE.Group(), lean = (r() - 0.5) * 0.5, bend = 0.8 + r() * 0.8, H = 5.2 * s;
  const trunk = MAT('#9a7650', 0.9), pts = []; for (let i = 0; i <= 7; i++) { const k = i / 7; pts.push(new V3(Math.sin(lean) * bend * k * k * s, k * H, Math.cos(lean) * bend * k * k * s)); }
  for (let i = 0; i < 7; i++) { const a = pts[i], b = pts[i + 1], m = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * s * (1 - i * 0.07), 0.2 * s * (1 - i * 0.07), a.distanceTo(b) * 1.04, 9), trunk); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; g.add(m); }
  const top = pts[7], leaf = mats.get('leaf');
  const lg = shared('palmLeaf', () => { const p = new THREE.PlaneGeometry(0.75, 3.0, 2, 8); const a = p.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i) + 1.5, x = a.getX(i); a.setXYZ(i, x * (1 - y / 3.4), y, -y * y * 0.13 - Math.abs(x) * 0.25); } p.computeVertexNormals(); return p; });
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(lg, leaf); m.position.copy(top); m.rotation.set(-1.2 + r() * 0.3, i / 8 * Math.PI * 2 + r() * 0.3, 0, 'YXZ'); m.scale.setScalar(s * (0.9 + r() * 0.3)); m.castShadow = true; g.add(m); }
  const nut = MAT('#6b4a2b', 0.8); for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.13 * s, 10, 8), nut); c.position.set(top.x + Math.cos(i * 2.1) * 0.2 * s, top.y - 0.25 * s, top.z + Math.sin(i * 2.1) * 0.2 * s); g.add(c); }
  return g;
}
// collectible star
// the big furry chase monster: lumpy fur ball, googly angry eyes, toothy jaw, horns, long arms
export function monsterMesh(color = '#6e46b6') {
  const g = new THREE.Group(), root = new THREE.Group(); g.add(root);
  const lite = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.45);
  const fur = new THREE.MeshPhysicalMaterial({ color, roughness: 0.9, sheen: 1, sheenRoughness: 0.45, sheenColor: lite, map: tex('fur'), normalMap: texN('fur', 5), normalScale: new THREE.Vector2(0.9, 0.9) });
  const body = new THREE.Mesh(shared('monsterBody', () => {
    let gg = new THREE.IcosahedronGeometry(2.2, 5); gg.deleteAttribute('uv'); gg.deleteAttribute('normal'); gg = mergeVertices(gg);
    const p = gg.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const d = 1 + noise.noise3d(x * 0.9, y * 0.9, z * 0.9) * 0.07 + noise.noise3d(x * 4.5, y * 4.5, z * 4.5) * 0.035; x *= d * 1.06; y *= d; z *= d * 0.95; p.setXYZ(i, x, y, z); uv[i * 2] = (x + z * 0.7) * 1.9; uv[i * 2 + 1] = (y + x * 0.2) * 1.9; }
    gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); gg.computeVertexNormals(); return gg;
  }), fur); body.castShadow = true; body.receiveShadow = true; root.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1.2, 28, 20), new THREE.MeshPhysicalMaterial({ color: lite.clone().multiplyScalar(1.5), roughness: 0.9, sheen: 1, sheenColor: '#ffffff', map: tex('fur'), normalMap: texN('fur', 5) })); belly.scale.set(1.0, 0.62, 0.45); belly.position.set(0, -1.45, 1.42); root.add(belly);
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 }), black = new THREE.MeshStandardMaterial({ color: '#15121c', roughness: 0.2 }), horn = new THREE.MeshStandardMaterial({ color: '#f1e3c2', roughness: 0.5 });
  const eyes = [], pupils = [], lids = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 18), white); e.position.set(s * 0.72, 0.85, 1.72); e.scale.set(1, 1.1, 0.75); root.add(e); eyes.push(e);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), black); pu.position.set(s * 0.72, 0.82, 2.12); pu.scale.set(1, 1.15, 0.5); root.add(pu); pupils.push(pu); pu.userData.home = pu.position.clone();
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), white); hl.position.set(0.08, 0.1, 0.2); pu.add(hl);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), fur); lid.position.copy(e.position); lid.scale.set(1.02, 1.12, 0.8); lid.rotation.x = 0.2; root.add(lid); lids.push(lid);
    const br = new THREE.Mesh(rbox(0.9, 0.2, 0.3, 0.08), black); br.position.set(s * 0.68, 1.55, 1.78); br.rotation.set(0.2, 0, s * -0.42); root.add(br);
    const hn = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.3, 14), horn); hn.position.set(s * 1.05, 2.05, 0.25); hn.rotation.set(-0.25, 0, -s * 0.55); hn.castShadow = true; root.add(hn);
  }
  // mouth: dark inside, upper teeth fixed, lower jaw swings open
  const inside = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.MeshStandardMaterial({ color: '#4a0f1e', roughness: 0.6 })); inside.scale.set(1.15, 0.58, 0.5); inside.position.set(0, -0.3, 1.78); root.add(inside);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10), new THREE.MeshStandardMaterial({ color: '#e0566d', roughness: 0.5 })); tongue.scale.set(1.1, 0.35, 0.8); tongue.position.set(0, -0.6, 2.0); root.add(tongue);
  const tooth = new THREE.ConeGeometry(0.11, 0.32, 8);
  for (let i = 0; i < 7; i++) { const x = -0.78 + i * 0.26, t = new THREE.Mesh(tooth, white); t.position.set(x * 1.05, -0.02 - Math.abs(x) * 0.14, 2.22 - Math.abs(x) * 0.3); t.rotation.x = Math.PI; root.add(t); }
  const jaw = new THREE.Group(); jaw.position.set(0, -0.3, 1.2); root.add(jaw);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.2, 10, 26, Math.PI), fur); lip.rotation.set(Math.PI / 2, 0, Math.PI); lip.scale.set(1, 0.75, 1); lip.position.set(0, -0.32, 0.55); jaw.add(lip);
  for (let i = 0; i < 6; i++) { const x = -0.65 + i * 0.26, t = new THREE.Mesh(tooth, white); t.position.set(x, -0.18, 0.95 - Math.abs(x) * 0.3); t.scale.setScalar(0.85); jaw.add(t); }
  // arms with claws, stubby legs
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 2.05, 0.35, 0.2); root.add(piv);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.7, 6, 14), fur); arm.position.y = -1.05; arm.castShadow = true; piv.add(arm);
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.38, 8), horn); c.position.set((k - 1) * 0.2, -2.15, 0.22); c.rotation.x = 2.6; piv.add(c); }
    piv.rotation.z = s * 0.22; arms.push(piv);
    const lg = new THREE.Group(); lg.position.set(s * 0.95, -1.7, 0); root.add(lg);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.5, 6, 12), fur); leg.position.y = -0.45; leg.castShadow = true; lg.add(leg);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 10), fur); foot.scale.set(1, 0.5, 1.4); foot.position.set(0, -0.95, 0.25); foot.castShadow = true; lg.add(foot); legs.push(lg);
  }
  g.userData = { root, jaw, eyes, pupils, lids, arms, legs, body };
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}
// a hanging rope drawn as a chain of short cylinders along a sagging curve
export class RopeVis {
  constructor(parent, color = '#e2b878', r = 0.06, n = 14) {
    this.n = n; const g = new THREE.CylinderGeometry(r, r, 1, 6); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2);
    this.m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.9 }), n); this.m.castShadow = true; this.m.frustumCulled = false; this.m.visible = false; this.m.userData.noBatch = true; parent.add(this.m);
    this._a = new V3(); this._b = new V3(); this._p = new V3(); this._q = new V3(); this._o = new THREE.Object3D();
  }
  set(a, b, sag) {
    const m = this.m, n = this.n, o = this._o; m.visible = true;
    const pt = (t, out) => out.lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t));
    for (let i = 0; i < n; i++) { pt(i / n, this._p); pt((i + 1) / n, this._q); o.position.copy(this._p); o.lookAt(this._q); o.scale.set(1, 1, Math.max(0.001, this._p.distanceTo(this._q))); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.instanceMatrix.needsUpdate = true;
  }
  hide() { this.m.visible = false; }
  dispose() { this.m.parent && this.m.parent.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); }
}
// a shambling zombie: grey-green skin, sunken glowing eyes, torn clothes, arms reaching forward
const ZCLOTH = ['#7d8f62', '#8a6f52', '#5f7795', '#93504a', '#6f6585', '#a08a4f'];
let _zGlow = null;
function zGlowTex() { if (_zGlow) return _zGlow; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,90,60,1)'); gr.addColorStop(0.35, 'rgba(255,40,20,.45)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _zGlow = new THREE.CanvasTexture(c); _zGlow.colorSpace = THREE.SRGBColorSpace; return _zGlow; }
export function zombieMesh(seed = 0) {
  const r = mulberry(seed * 131 + 7), g = new THREE.Group(), root = new THREE.Group(); g.add(root);
  const skin = new THREE.MeshStandardMaterial({ color: new THREE.Color('#a3bb8a').offsetHSL((r() - 0.5) * 0.06, -0.05, (r() - 0.5) * 0.08), roughness: 0.8, map: tex('stone'), normalMap: texN('stone', 3), normalScale: new THREE.Vector2(0.5, 0.5), emissive: '#3b5226', emissiveIntensity: 0.32 });
  const cloth = new THREE.MeshStandardMaterial({ color: ZCLOTH[Math.floor(r() * ZCLOTH.length)], roughness: 0.95, map: tex('fur'), normalMap: texN('fur', 3) });
  const pants = new THREE.MeshStandardMaterial({ color: ['#4a5262', '#5a4c3e', '#3f4a3c'][Math.floor(r() * 3)], roughness: 0.95, map: tex('fur'), emissive: '#151a22', emissiveIntensity: 0.3 }), eyeM = new THREE.MeshBasicMaterial({ color: '#ff3b2f', toneMapped: false });
  const torso = new THREE.Mesh(rbox(0.62, 0.78, 0.36, 0.12), cloth); torso.position.y = 1.18; root.add(torso);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.18, 10), skin); neck.position.y = 1.62; root.add(neck);
  const head = new THREE.Group(); head.position.y = 1.86; root.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), skin); skull.scale.set(1, 1.12, 1); head.add(skull);
  const jaw = new THREE.Mesh(rbox(0.3, 0.12, 0.24, 0.05), skin); jaw.position.set(0, -0.2, 0.04); head.add(jaw);
  for (const sx of [-1, 1]) { const sock = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: '#1a1410', roughness: 1 })); sock.position.set(sx * 0.09, 0.03, 0.2); sock.scale.set(1, 0.8, 0.5); head.add(sock); const e = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), eyeM); e.position.set(sx * 0.09, 0.03, 0.225); head.add(e);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: zGlowTex(), depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false })); gl.scale.setScalar(0.2); gl.position.set(sx * 0.09, 0.03, 0.26); head.add(gl); }
  // torn shirt: ragged strips hanging from the hem
  for (let i = 0; i < 5; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.1 + r() * 0.06, 0.12 + r() * 0.14, 0.02), cloth); st.position.set(-0.24 + i * 0.12, 0.74, 0.17 * (i % 2 ? 1 : -1)); st.rotation.z = (r() - 0.5) * 0.4; root.add(st); }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.02), new THREE.MeshStandardMaterial({ color: '#2a0f0f' })); mouth.position.set(0, -0.12, 0.22); head.add(mouth);
  const arms = [], legs = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.4, 1.5, 0); root.add(sh);
    const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 4, 10), cloth); up.position.y = -0.26; sh.add(up);
    const lo = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.4, 4, 10), skin); lo.position.y = -0.66; sh.add(lo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skin); hand.position.y = -0.92; hand.scale.set(1, 1.2, 0.8); sh.add(hand);
    sh.rotation.x = -1.35 + r() * 0.2; arms.push(sh);
    const hip = new THREE.Group(); hip.position.set(sx * 0.16, 0.8, 0); root.add(hip);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.55, 4, 10), pants); leg.position.y = -0.38; hip.add(leg);
    const foot = new THREE.Mesh(rbox(0.16, 0.1, 0.28, 0.04), new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.9 })); foot.position.set(0, -0.78, 0.06); hip.add(foot); legs.push(hip);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  g.userData = { root, head, arms, legs, skin, cloth, phase: r() * 6 };
  return g;
}
export function torchMesh() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.3, 8), new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.9 })); pole.position.y = 0.65; g.add(pole);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.14, 10), new THREE.MeshStandardMaterial({ color: '#3a3f48', roughness: 0.5, metalness: 0.6 })); cup.position.y = 1.33; g.add(cup);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 10), new THREE.MeshBasicMaterial({ color: '#ffb347', toneMapped: false, transparent: true, opacity: 0.95 })); flame.position.y = 1.55; g.add(flame);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff2b0', toneMapped: false })); core.position.y = 1.47; g.add(core);
  g.traverse(o => { if (o.isMesh) o.castShadow = o !== flame && o !== core; });
  g.userData = { flame };
  return g;
}
export function starMesh() {
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? 0.24 : 0.55; if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } sh.closePath();
  const geo = shared('starGeo', () => { const g = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 }); g.translate(0, 0, -0.07); return g; });
  const g = new THREE.Group(); const m = new THREE.Mesh(geo, shared('starMat', () => new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffb21a', emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.5 }))); m.castShadow = true; g.add(m);
  const halo = new THREE.Mesh(shared('starHalo', () => new THREE.SphereGeometry(0.8, 16, 12)), shared('starHaloM', () => new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.16, depthWrite: false }))); g.add(halo);
  g.userData.spin = m; return g;
}
export function buoyMesh(col = '#ff5f57') {
  const g = new THREE.Group(), a = MAT(col, 0.5), w = MAT('#f6f4ee', 0.5);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 1.0, 16), a); b.position.y = 0.2; g.add(b); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.25, 16), w); s.position.y = 0.45; g.add(s);
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 12), a); c.position.y = 1.1; g.add(c); const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), MAT('#fff2a8', 0.3, { emissive: '#ffd35a', emissiveIntensity: 2 })); l.position.y = 1.55; g.add(l);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
export function ringMesh(r = 4) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 10, 48), new THREE.MeshStandardMaterial({ color: '#fff6c8', emissive: '#ffb02e', emissiveIntensity: 1.6, roughness: 0.4, transparent: true, opacity: 0.9 }));
  return m;
}
export function dolphinMesh() {
  const g = new THREE.Group(), m = MAT('#6f8ea8', 0.4), belly = MAT('#dfe8ee', 0.5);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), m); b.scale.set(0.8, 0.75, 2.6); g.add(b);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), belly); bl.scale.set(0.7, 0.5, 2.2); bl.position.y = -0.12; g.add(bl);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 10), m); snout.rotation.x = Math.PI / 2; snout.position.z = 1.55; g.add(snout);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 4), m); fin.position.set(0, 0.5, -0.1); fin.rotation.x = -0.4; fin.scale.z = 0.3; g.add(fin);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.35), m); tail.position.z = -1.35; g.add(tail);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), MAT('#1b1f2a', 0.2)); e.position.set(s * 0.3, 0.12, 0.95); g.add(e); }
  return g;
}
export function gullMesh() {
  const g = new THREE.Group(), w = MAT('#f6f6f6', 0.6), wings = [];
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), w); b.scale.set(0.8, 0.8, 2); g.add(b);
  for (const s of [-1, 1]) { const piv = new THREE.Group(); g.add(piv); const wg = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.26), w); wg.position.x = s * 0.4; piv.add(wg); const tip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.031, 0.2), MAT('#3a3f4a', 0.6)); tip.position.x = s * 0.72; piv.add(tip); wings.push(piv); }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), MAT('#ffb020', 0.5)); beak.rotation.x = Math.PI / 2; beak.position.z = 0.36; g.add(beak);
  g.userData.wings = wings; return g;
}
