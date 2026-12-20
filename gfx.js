import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export { THREE };
const V3 = THREE.Vector3;
const noise = new SimplexNoise({ random: mulberry(7) });
// shared animated uniforms: wind time + up to 4 player positions (grass bends away from feet)
export const WIND = { value: 0 };
export const FEET = { value: [new THREE.Vector4(0, -999, 0, 0), new THREE.Vector4(0, -999, 0, 0), new THREE.Vector4(0, -999, 0, 0), new THREE.Vector4(0, -999, 0, 0)] };
// weather on surfaces: rain makes things darker and shinier, snow settles on everything that faces up
export const WET = { value: 0 }, SNOWC = { value: 0 };
export function weatherize(mat) {
  if (!mat || mat.transparent || mat.userData.wx) return mat;
  const prev = mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ? mat.onBeforeCompile : null, prevKey = mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
  mat.userData.wx = true;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uWet = WET; sh.uniforms.uSnowC = SNOWC;
    sh.fragmentShader = 'uniform float uWet, uSnowC;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float upv = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
        float wetK = uWet * smoothstep(-0.2, 0.6, upv);
        diffuseColor.rgb *= 1.0 - wetK * 0.25; roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.32, wetK);
        float sn = uSnowC * smoothstep(0.42, 0.82, upv);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0), sn); roughnessFactor = mix(roughnessFactor, 0.75, sn); }`);
  };
  mat.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|wx';
  return mat;
}
function windify(mat, amp = 0.05) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWind = WIND;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 wpw = modelMatrix * vec4(transformed, 1.0); float k = ${amp.toFixed(3)};
        transformed.x += (sin(uWind * 1.7 + wpw.x * 0.6 + wpw.z * 0.4) + 0.35 * sin(uWind * 5.3 + wpw.y * 3.1 + wpw.x)) * k;
        transformed.z += (cos(uWind * 1.3 + wpw.x * 0.5 - wpw.z * 0.2) + 0.35 * cos(uWind * 4.6 + wpw.y * 2.7 + wpw.z)) * k * 0.8; }`);
  };
  mat.customProgramCacheKey = () => 'wind' + amp;
  return mat;
}
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------------- themes ---------------- */
export const THEMES = {
  morning: { top: '#2f7fd8', horizon: '#b9ddf8', bottom: '#eef7ff', sun: '#fff1d0', sunDir: [0.45, 0.62, 0.42], sunInt: 2.7, hemiSky: '#d4ebff', hemiGround: '#a7c98a', hemiInt: 0.9, fog: '#c4e2f8', fogNear: 70, fogFar: 340, grass: '#79c45f', grass2: '#58a851', dirt: '#b98d62', rock: '#c3ad93', rock2: '#8f7a66', cloud: '#ffffff', cloudShade: '#dbe9f7', env: 0.45, exposure: 1.0, lamps: 0 },
  noon: { top: '#2b7ed6', horizon: '#c6e3f6', bottom: '#fff7e8', sun: '#fff4dc', sunDir: [-0.35, 0.8, 0.3], sunInt: 2.9, hemiSky: '#dcefff', hemiGround: '#c8b07a', hemiInt: 0.85, fog: '#cfe5f4', fogNear: 70, fogFar: 340, grass: '#91c957', grass2: '#73b04a', dirt: '#c49465', rock: '#d1b38c', rock2: '#9a7c5c', cloud: '#ffffff', cloudShade: '#e4ecf3', env: 0.45, exposure: 1.0, lamps: 0 },
  sunset: { top: '#4a5aa8', horizon: '#ffb07c', bottom: '#ffd7b0', sun: '#ffc48a', sunDir: [-0.62, 0.26, 0.6], sunInt: 2.6, hemiSky: '#ffd2b0', hemiGround: '#8a6a7a', hemiInt: 0.85, fog: '#f3c1a2', fogNear: 65, fogFar: 320, grass: '#86c262', grass2: '#6aa95a', dirt: '#b27f5f', rock: '#c49a8a', rock2: '#7e5f62', cloud: '#fff1e6', cloudShade: '#f0b8a6', env: 0.4, exposure: 1.0, lamps: 0.4 },
  storm: { top: '#2b3550', horizon: '#76839a', bottom: '#a3adbd', sun: '#d6deea', sunDir: [0.35, 0.72, 0.4], sunInt: 1.7, hemiSky: '#a9b7cc', hemiGround: '#4f5c50', hemiInt: 0.95, fog: '#7f8ca2', fogNear: 55, fogFar: 280, grass: '#6fa35a', grass2: '#57894d', dirt: '#7e6a58', rock: '#8f8c8a', rock2: '#5d5a5e', cloud: '#a3adbd', cloudShade: '#5c677c', env: 0.38, exposure: 1.06, lamps: 0.7 },
  wild: { top: '#3a74b4', horizon: '#bccfdc', bottom: '#d3dee6', sun: '#fff0d4', sunDir: [-0.45, 0.62, 0.4], sunInt: 3.1, hemiSky: '#cde0f2', hemiGround: '#7a7258', hemiInt: 1.0, fog: '#b9cad8', fogNear: 70, fogFar: 470, grass: '#5b7f34', grass2: '#486b2a', dirt: '#6e5a40', rock: '#8a8580', rock2: '#5d5a55', cloud: '#ffffff', cloudShade: '#d6dfe8', env: 0.5, exposure: 1.0, lamps: 0, sea: true },
  island: { top: '#1f7ad8', horizon: '#bfe2f6', bottom: '#d9eefa', sun: '#fff3d6', sunDir: [-0.42, 0.74, 0.36], sunInt: 2.9, hemiSky: '#d8eeff', hemiGround: '#b9b08a', hemiInt: 0.9, fog: '#c9e4f4', fogNear: 150, fogFar: 820, grass: '#7fc457', grass2: '#62ad4b', dirt: '#c49465', rock: '#c9b08e', rock2: '#93795f', cloud: '#ffffff', cloudShade: '#e2ecf4', env: 0.45, exposure: 1.0, lamps: 0, sea: true },
  jungle: { top: '#3d86cc', horizon: '#e6dcb0', bottom: '#f1ecd6', sun: '#ffe6b8', sunDir: [0.38, 0.6, -0.5], sunInt: 2.8, hemiSky: '#d2ead8', hemiGround: '#6f8a4a', hemiInt: 0.85, fog: '#d3e2c6', fogNear: 60, fogFar: 300, grass: '#5fae4a', grass2: '#3f8f3c', dirt: '#8a6440', rock: '#a29478', rock2: '#6d6252', cloud: '#ffffff', cloudShade: '#d8e6dc', env: 0.45, exposure: 1.0, lamps: 0.2 },
  space: { top: '#02030a', horizon: '#161a36', bottom: '#2a2650', sun: '#ffffff', sunDir: [0.42, 0.58, 0.48], sunInt: 2.7, hemiSky: '#9aa0d0', hemiGround: '#3a3a48', hemiInt: 0.75, fog: '#161a36', fogNear: 140, fogFar: 600, grass: '#a4a4b0', grass2: '#86868f', dirt: '#77757f', rock: '#b0aebb', rock2: '#64626e', cloud: '#c8c8e0', cloudShade: '#6a6a88', env: 0.3, exposure: 1.05, lamps: 1 },
  winter: { top: '#4a82c4', horizon: '#d4e4f2', bottom: '#f2f7fc', sun: '#fff4e6', sunDir: [0.42, 0.52, 0.46], sunInt: 2.5, hemiSky: '#e0eeff', hemiGround: '#c4d2e2', hemiInt: 1.0, fog: '#d8e6f2', fogNear: 60, fogFar: 300, grass: '#eef4fa', grass2: '#d2e0ec', dirt: '#9aa6b6', rock: '#b6c0cb', rock2: '#7b8693', cloud: '#ffffff', cloudShade: '#d2deec', env: 0.5, exposure: 0.92, lamps: 0.35 },
  dusk: { top: '#1c2458', horizon: '#8d78b8', bottom: '#e6b9cf', sun: '#ffd1b0', sunDir: [0.55, 0.2, -0.65], sunInt: 1.7, hemiSky: '#a8a6e0', hemiGround: '#5a4a6a', hemiInt: 0.8, fog: '#9a88bf', fogNear: 60, fogFar: 300, grass: '#68b273', grass2: '#4f9a6a', dirt: '#8a6a6a', rock: '#9c8aa6', rock2: '#5e5070', cloud: '#f4e6ff', cloudShade: '#a99ac8', env: 0.35, exposure: 1.08, lamps: 1 }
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
export function boxUV(w, h, d, s = 1) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); let su = d, sv = h; if (nx < 0.5 && ny < 0.5) { su = w; sv = h; } else if (ny > 0.5) { su = w; sv = d; } uv.setXY(i, uv.getX(i) * su / s, uv.getY(i) * sv / s); }
  return g;
}
export function rbox(w, h, d, r = 0.08, seg = 2) { return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)); }
function colorize(geo, fn) { const p = geo.attributes.position, c = new Float32Array(p.count * 3), tmp = new THREE.Color(); for (let i = 0; i < p.count; i++) { fn(tmp, p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; }

function worldUV(geo, k) { const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const ny = Math.abs(n.getY(i)); if (ny > 0.6) uv.setXY(i, p.getX(i) * k, p.getZ(i) * k); else { const ax = Math.abs(n.getX(i)) > Math.abs(n.getZ(i)); uv.setXY(i, (ax ? p.getZ(i) : p.getX(i)) * k, p.getY(i) * k * 2.5); } } uv.needsUpdate = true; return geo; }
function sideUV(geo, k) { const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)) > Math.abs(n.getZ(i)); uv.setXY(i, (ax ? p.getZ(i) : p.getX(i)) * k, p.getY(i) * k); } uv.needsUpdate = true; return geo; }
export function tuftGeo() {
  return shared('tuft', () => { const parts = []; for (let i = 0; i < 3; i++) { const g = new THREE.ConeGeometry(0.035, 0.32, 3, 1, true); g.translate(0, 0.16, 0); g.rotateZ((i - 1) * 0.35); g.rotateY(i * 2.1); g.translate((i - 1) * 0.04, 0, 0); parts.push(g); } return mergeGeometries(parts); });
}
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
  return g.toNonIndexed();
}

/* ---------------- materials ---------------- */
export class Mats {
  constructor(theme) { this.t = theme; this.cache = {}; }
  get(name) {
    if (this.cache[name]) return this.cache[name];
    const t = this.t; let m;
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o));
    switch (name) {
      case 'grass': m = std({ color: '#ffffff', roughness: 0.92, vertexColors: true, map: tex('grass'), normalMap: texN('grass', 3), normalScale: new THREE.Vector2(0.55, 0.55) }); break;
      case 'dirt': m = std({ color: t.dirt, roughness: 0.95, map: tex('dirt'), normalMap: texN('dirt', 4), normalScale: new THREE.Vector2(0.9, 0.9) }); break;
      case 'tuft': m = std({ color: t.grass2, roughness: 0.9, side: THREE.DoubleSide }); break;
      case 'rock': m = std({ color: '#ffffff', roughness: 0.92, flatShading: true, vertexColors: true }); break;
      case 'stone': m = std({ map: tex('stone'), roughness: 0.88, normalMap: texN('stone', 6), normalScale: new THREE.Vector2(1, 1) }); break;
      case 'stoneplain': m = std({ color: '#cfc8bd', roughness: 0.9 }); break;
      case 'wood': m = std({ map: tex('wood'), roughness: 0.78, normalMap: texN('wood', 3), normalScale: new THREE.Vector2(0.6, 0.6) }); break;
      case 'darkwood': m = std({ color: '#7a5233', roughness: 0.85 }); break;
      case 'crate': m = std({ map: tex('crate'), roughness: 0.72, normalMap: texN('crate', 3), normalScale: new THREE.Vector2(0.7, 0.7) }); break;
      case 'metal': m = std({ map: tex('metal'), roughness: 0.42, metalness: 0.65, normalMap: texN('metal', 3), normalScale: new THREE.Vector2(0.5, 0.5) }); break;
      case 'roof': m = std({ map: tex('roof'), roughness: 0.75, normalMap: texN('roof', 4), normalScale: new THREE.Vector2(0.9, 0.9) }); break;
      case 'hay': m = std({ map: tex('hay'), roughness: 1 }); break;
      case 'white': m = std({ color: '#f4f1ea', roughness: 0.7 }); break;
      case 'leaf': m = windify(std({ color: t.grass2, roughness: 0.85, flatShading: true }), 0.06); break;
      case 'leaf2': m = windify(std({ color: new THREE.Color(t.grass).lerp(new THREE.Color('#ffe08a'), 0.25), roughness: 0.85, flatShading: true }), 0.06); break;
      case 'foliage': m = windify(std({ color: new THREE.Color(t.grass2).multiplyScalar(1.25), roughness: 0.82, vertexColors: true, map: tex('leaves'), normalMap: texN('leaves', 4), normalScale: new THREE.Vector2(1.1, 1.1) }), 0.05); break;
      case 'foliage2': m = windify(std({ color: new THREE.Color(t.grass).lerp(new THREE.Color('#ffe08a'), 0.18).multiplyScalar(1.2), roughness: 0.82, vertexColors: true, map: tex('leaves'), normalMap: texN('leaves', 4), normalScale: new THREE.Vector2(1.1, 1.1) }), 0.05); break;
      case 'needles': m = windify(std({ color: new THREE.Color(t.grass2).lerp(new THREE.Color('#1f5a3a'), 0.45).multiplyScalar(1.3), roughness: 0.85, vertexColors: true, map: tex('leaves'), normalMap: texN('leaves', 5), normalScale: new THREE.Vector2(1.2, 1.2) }), 0.03); break;
      case 'bark': m = std({ color: '#9a7458', roughness: 0.95, map: tex('wood'), normalMap: texN('wood', 6), normalScale: new THREE.Vector2(1.2, 1.2) }); break;
      case 'trunk': m = std({ color: '#8a5c3b', roughness: 0.9 }); break;
      case 'cloud': m = std({ color: t.cloud, roughness: 1, emissive: t.cloudShade, emissiveIntensity: 0.25 }); break;
      case 'red': m = std({ color: '#ff5f57', roughness: 0.5 }); break;
      case 'blue': m = std({ color: '#4f9dff', roughness: 0.5 }); break;
      case 'yellow': m = std({ color: '#ffd04d', roughness: 0.5 }); break;
      case 'green': m = std({ color: '#3fcf86', roughness: 0.5 }); break;
      case 'purple': m = std({ color: '#a67cff', roughness: 0.5 }); break;
      case 'orange': m = std({ color: '#ff9a3c', roughness: 0.5 }); break;
      case 'pink': m = std({ color: '#ff8ac2', roughness: 0.5 }); break;
      case 'glow': m = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd36b', emissiveIntensity: 2.2, roughness: 0.4 }); break;
      case 'glowblue': m = new THREE.MeshStandardMaterial({ color: '#d8f6ff', emissive: '#6fe3ff', emissiveIntensity: 2.4, roughness: 0.3 }); break;
      case 'glass': m = new THREE.MeshPhysicalMaterial({ color: '#e8f6ff', roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.5, thickness: 0.2 }); break;
      case 'rubber': m = std({ color: '#3a3f4a', roughness: 0.6 }); break;
      case 'rope': m = std({ color: '#c9a46a', roughness: 1 }); break;
      case 'belt': m = std({ color: '#454b57', roughness: 0.7 }); break;
      case 'fan': m = std({ color: '#c9d3df', roughness: 0.35, metalness: 0.5 }); break;
      case 'ice': m = new THREE.MeshPhysicalMaterial({ color: '#bfe6ff', roughness: 0.06, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#2a6a90', emissiveIntensity: 0.12 }); break;
      case 'snow': m = std({ color: '#f5f8fc', roughness: 0.96 }); break;
      case 'brass': m = std({ color: '#d6a243', roughness: 0.32, metalness: 0.78 }); break;
      default:
        if (name.startsWith('plaster')) m = std({ color: name.slice(7), map: tex('plaster'), roughness: 0.9, normalMap: texN('plaster', 3), normalScale: new THREE.Vector2(0.6, 0.6) });
        else if (name.startsWith('windowglass')) { const l = +name.slice(11) || 0; m = new THREE.MeshStandardMaterial({ color: '#7d9fb8', roughness: 0.06, metalness: 0.2, envMapIntensity: 2.2, emissive: '#ffd27a', emissiveIntensity: l * 1.4 }); }
        else m = std({ color: name });
    }
    if (!['glow', 'glowblue', 'glass', 'cloud', 'fan', 'ice'].includes(name) && !name.startsWith('windowglass')) weatherize(m);
    this.cache[name] = m; return m;
  }
}

/* ---------------- colour grading: saturation, warm highlights, cool shadows, vignette, fine grain ---------------- */
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uShake: { value: 0 }, uDesat: { value: 0 }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uSunAmt: { value: 0 }, uSunCol: { value: new THREE.Color(1, 0.86, 0.62) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uShake,uSunAmt,uDesat; uniform vec2 uSun; uniform vec3 uSunCol; varying vec2 vUv;
    float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec4 c=texture2D(tDiffuse,vUv); vec3 col=c.rgb;
      if(uSunAmt>0.01){ vec2 dl=(uSun-vUv)/30.; vec2 tc=vUv; float il=1., acc=0.; for(int i=0;i<30;i++){ tc+=dl; vec3 sm=texture2D(tDiffuse,clamp(tc,0.,1.)).rgb; acc+=max(0.,dot(sm,vec3(.3,.59,.11))-.8)*il; il*=.955; } col+=uSunCol*acc*.11*uSunAmt; }
      float l=dot(col,vec3(.2126,.7152,.0722));
      col=mix(vec3(l),col,1.08-uDesat); col=mix(col,col*col*(3.-2.*col),0.18);
      col+=vec3(0.035,0.016,-0.02)*smoothstep(0.45,1.,l)+vec3(-0.012,0.0,0.022)*(1.-smoothstep(0.0,0.35,l));
      vec2 q=vUv-.5; col*=clamp(1.-dot(q,q)*0.62,0.,1.);
      col=mix(col,vec3(1.),uShake*0.35);
      col+=(hs(vUv*vec2(1733.,977.)+fract(uTime*7.13))-.5)*0.014;
      gl_FragColor=vec4(col,c.a); }`
};

/* ---------------- renderer ---------------- */
export class Gfx {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 700);
    const pm = new THREE.PMREMGenerator(r); this.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.scene.environment = this.envTex;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fff', 2.5); sun.castShadow = true;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 160; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
    this.scene.add(sun); this.scene.add(sun.target);
    // sky dome
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunDir: { value: new V3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, stars: { value: 0 }, time: { value: 0 }, clouds: { value: 0.8 }, cover: { value: 0 }, envMode: { value: 0 }, envGround: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w*0.99999; }',
      fragmentShader: `uniform vec3 top,horizon,bottom,sunDir,sunCol,envGround; uniform float stars,time,clouds,cover,envMode; varying vec3 vD;
        float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<6;i++){ v+=a*vn(p); p=p*2.07+vec2(1.7,9.2); a*=.5; } return v; }
        void main(){ vec3 d=normalize(vD); float h=d.y; vec3 c = h>0. ? mix(horizon, top, pow(clamp(h,0.,1.),0.55)) : mix(horizon, bottom, pow(clamp(-h,0.,1.),0.45));
          vec3 sd=normalize(sunDir); float s=max(dot(d,sd),0.); c += sunCol*(pow(s,900.)*6.0 + pow(s,40.)*0.35 + pow(s,6.)*0.12)*(envMode>0.5?0.3:1.0);
          if(envMode>0.5 && h<0.) c=mix(horizon*0.8,envGround,smoothstep(0.,0.25,-h));
          if(h>0.0 && clouds>0.0 && envMode<0.5){
            vec2 cp=d.xz/(h+0.09)*0.55+vec2(time*0.0045,time*0.0018);
            float f=fbm(cp*1.6); float cov=smoothstep(0.5-cover*0.42,0.8-cover*0.32,f)*smoothstep(0.0,0.16-cover*0.1,h);
            float shade=fbm(cp*1.6+sd.xz*0.08);
            vec3 lit=mix(horizon*0.9+vec3(0.1), vec3(1.0)*0.95+sunCol*0.12, clamp(0.35+(f-shade)*3.2,0.,1.));
            lit += sunCol*pow(s,5.)*0.55*(1.-cov*0.5);
            c=mix(c, lit, cov*clouds);
          }
          if(stars>0. && envMode<0.5){ vec3 g=d*190.; vec3 id=floor(g); float r=fract(sin(dot(id,vec3(127.1,311.7,74.7)))*43758.5453); vec3 f=fract(g)-.5; float st=step(0.994,r)*smoothstep(0.22,0.0,length(f))*smoothstep(0.04,0.35,h); c += vec3(st*stars*1.6*(0.65+0.35*sin(time*2.+r*60.))); }
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), this.skyMat); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    // image-based lighting from the same sky (blue from above, warm horizon, ground bounce below)
    this.pmrem = new THREE.PMREMGenerator(r); this.envScene = new THREE.Scene();
    this.envSkyMat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, this.skyMat.uniforms, { envMode: { value: 1 }, envGround: { value: new THREE.Color() } }), vertexShader: this.skyMat.vertexShader, fragmentShader: this.skyMat.fragmentShader, side: THREE.BackSide, depthWrite: false });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), this.envSkyMat));
    // cloud floor
    this.floorMat = new THREE.ShaderMaterial({
      uniforms: { col: { value: new THREE.Color() }, shade: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() }, time: { value: 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform vec3 col,shade,fogCol; uniform float time; varying vec3 vW;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
        void main(){ vec2 p=vW.xz*0.018+vec2(time*0.004,time*0.002); float f=fbm(p)*0.75+fbm(p*3.1)*0.25; vec3 c=mix(shade,col,smoothstep(0.25,0.75,f));
          float d=length(vW.xz-cameraPosition.xz); c=mix(c,fogCol,smoothstep(80.,520.,d)); gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`, fog: false
    });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), this.floorMat); this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -70; this.scene.add(this.floor);
    this.level = new THREE.Group(); this.scene.add(this.level);
    this.fx = new Particles(this.scene);
    this.quality = 'high'; this.views = 1; this.w = 1; this.h = 1;
    this.setTheme('morning');
  }
  setTheme(name) {
    this._dayBase = null; this._envK = null; const t = THEMES[name] || THEMES.morning; this.theme = t; this.themeName = name;
    this.mats = new Mats(t);
    const u = this.skyMat.uniforms; u.top.value.set(t.top); u.horizon.value.set(t.horizon); u.bottom.value.set(t.bottom); u.sunCol.value.set(t.sun); u.sunDir.value.set(...t.sunDir).normalize(); u.stars.value = name === 'dusk' ? 1 : name === 'space' ? 1.8 : 0; u.clouds.value = name === 'space' ? 0 : name === 'dusk' ? 0.45 : name === 'sunset' ? 0.7 : name === 'storm' ? 1.0 : 0.85;
    this.lightning = 0;
    this.sunDir = new V3(...t.sunDir).normalize();
    this.sun.color.set(t.sun); this.sun.intensity = t.sunInt;
    this.hemi.color.set(t.hemiSky); this.hemi.groundColor.set(t.hemiGround); this.hemi.intensity = t.hemiInt;
    this.scene.fog = new THREE.Fog(t.fog, t.fogNear, t.fogFar);
    this.envSkyMat.uniforms.envGround.value.set(t.hemiGround).multiplyScalar(0.5); this.updateEnv();
    this.scene.environmentIntensity = t.env * 1.5;
    this.renderer.toneMappingExposure = t.exposure;
    const f = this.floorMat.uniforms; f.col.value.set(t.cloud); f.shade.value.set(t.cloudShade); f.fogCol.value.set(t.fog);
    this.floor.visible = !t.sea; this.sun.shadow.camera.far = t.sea ? 220 : 160; this.sun.shadow.camera.updateProjectionMatrix();
    if (this.weather) this.weather.capture();
  }
  // survival: blend from the current day theme (k = 0) to moonlit night (k = 1); sun moves across the sky
  setDayNight(k, arc = 0.5, water = null) {
    this.nightK = k;
    if (!this._dayBase) { const t = this.theme; this._dayBase = { top: new THREE.Color(t.top), horizon: new THREE.Color(t.horizon), bottom: new THREE.Color(t.bottom), sun: new THREE.Color(t.sun), fog: new THREE.Color(t.fog), hemiSky: new THREE.Color(t.hemiSky), hemiGround: new THREE.Color(t.hemiGround), sunInt: t.sunInt, hemiInt: t.hemiInt, exposure: t.exposure, env: t.env, fogNear: t.fogNear, fogFar: t.fogFar }; this._night = { top: new THREE.Color('#050a1f'), horizon: new THREE.Color('#1c2b4d'), bottom: new THREE.Color('#0b1222'), sun: new THREE.Color('#9fb7ff'), fog: new THREE.Color('#18233d'), hemiSky: new THREE.Color('#5a6fa8'), hemiGround: new THREE.Color('#1a2030') }; }
    const D = this._dayBase, N = this._night, u = this.skyMat.uniforms, L = (a, b) => a.clone().lerp(b, k);
    const dusk = Math.max(0, 1 - Math.abs(k - 0.5) * 2.4);
    u.top.value.copy(L(D.top, N.top)); u.horizon.value.copy(L(D.horizon, N.horizon)).lerp(new THREE.Color('#ff9a62'), dusk * 0.55); u.bottom.value.copy(L(D.bottom, N.bottom));
    u.sunCol.value.copy(L(D.sun, N.sun)).lerp(new THREE.Color('#ffb070'), dusk * 0.6); u.stars.value = Math.max(0, k * 1.3 - 0.3); u.clouds.value = 0.85 - k * 0.45;
    const el = 0.15 + Math.sin(arc * Math.PI) * 0.75; this.sunDir.set(Math.cos(arc * Math.PI) * 0.8, el, 0.45).normalize(); u.sunDir.value.copy(this.sunDir);
    this.sun.color.copy(u.sunCol.value); this.sun.intensity = D.sunInt * (1 - k) + 0.55 * k;
    this.hemi.color.copy(L(D.hemiSky, N.hemiSky)); this.hemi.groundColor.copy(L(D.hemiGround, N.hemiGround)); this.hemi.intensity = D.hemiInt * (1 - k) + 0.45 * k;
    this.scene.fog.color.copy(L(D.fog, N.fog)).lerp(new THREE.Color('#f0a07a'), dusk * 0.3); this.scene.fog.near = D.fogNear * (1 - k * 0.6); this.scene.fog.far = D.fogFar * (1 - k * 0.55);
    this.renderer.toneMappingExposure = D.exposure * (1 - k) + 1.15 * k; this.scene.environmentIntensity = D.env * 1.5 * (1 - k * 0.75);
    if (water) { const wu = water.material.uniforms; wu.uSky.value.copy(u.horizon.value); wu.uTop.value.copy(u.top.value); wu.uSun.value.copy(u.sunCol.value).multiplyScalar(1 - k * 0.6); wu.uSunDir.value.copy(this.sunDir); wu.uDeep.value.set('#0d5a93').lerp(new THREE.Color('#04182e'), k); wu.uShallow.value.set('#37cdc4').lerp(new THREE.Color('#0f3b4a'), k); }
    if (Math.abs(k - (this._envK ?? -1)) > 0.07) { this._envK = k; this.updateEnv(); }
    if (this.weather) this.weather.capture();
  }
  updateEnv() {
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 100); this.scene.environment = rt.texture;
    if (this.envRT) this.envRT.dispose(); this.envRT = rt;
  }
  clearLevel() {
    this.scene.remove(this.level);
    // free GPU memory owned by this level: unshared geometry, and textures made just for it (height maps, signs, labels)
    const tx = new Set(), grab = m => { if (!m) return; for (const k in m) { const v = m[k]; if (v && v.isTexture && v.userData.perLevel) tx.add(v); } if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture && v.userData.perLevel) tx.add(v); } };
    this.level.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(grab); });
    for (const t of tx) t.dispose();
    this.level = new THREE.Group(); this.scene.add(this.level);
    this.fx.clear();
  }
  setQuality(q) {
    this.quality = q;
    const r = this.renderer;
    this.pr = this.wantPR(); r.setPixelRatio(this.pr);
    r.shadowMap.enabled = true; this.sun.castShadow = true;
    const ms = q === 'high' ? 4096 : q === 'medium' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== ms) { this.sun.shadow.mapSize.set(ms, ms); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    r.shadowMap.type = q === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.buildComposer();
    this.scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.needsUpdate = true); } });
  }
  // render resolution: each quality level has a pixel budget (a 1440p screen on "low" draws about a 1080p-sized image and upscales),
  // and `dyn` (0.55..1) shrinks it further while the frame rate is struggling - much smoother than switching quality levels
  wantPR() {
    const q = this.quality, dpr = window.devicePixelRatio || 1, px = Math.max(1, this.w * this.h);
    const cap = q === 'high' ? 1.75 : q === 'medium' ? 1.25 : 1, budget = q === 'high' ? 3.7e6 : q === 'medium' ? 2.1e6 : 1.25e6;
    return Math.max(0.45, Math.min(dpr, cap, Math.sqrt(budget / px)) * (this.dyn || 1));
  }
  updatePR() {
    const pr = Math.round(this.wantPR() * 40) / 40; if (Math.abs(pr - (this.pr || 0)) < 0.02) return false;
    this.pr = pr; this.renderer.setPixelRatio(pr); this.renderer.setSize(this.w, this.h, false);
    if (this.composer) { this.composer.setPixelRatio(pr); this.composer.setSize(this.w, this.h); }
    return true;
  }
  buildComposer() {
    if (this.composer) { this.composer.dispose && this.composer.dispose(); this.composer = null; }
    if (this.quality === 'low') return;
    const w = this.w, h = this.h;
    const rt = new THREE.WebGLRenderTarget(w * this.pr, h * this.pr, { type: THREE.HalfFloatType, samples: 4 });
    const c = this.composer = new EffectComposer(this.renderer, rt);
    c.setPixelRatio(this.pr); c.setSize(w, h);
    c.addPass(new RenderPass(this.scene, this.camera));
    if (this.quality === 'high' || this.quality === 'medium') {
      const hi = this.quality === 'high', ao = this.ao = new GTAOPass(this.scene, this.camera, w, h);
      ao.output = GTAOPass.OUTPUT.Default; ao.blendIntensity = 0.85;
      // sprites (speech bubbles, labels) and see-through effects must not cast ambient occlusion
      ao.overrideVisibility = function () { const cache = this._visibilityCache; this.scene.traverse(o => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || (o.material && ((o.material.transparent && o.material.depthWrite === false) || o.material.alphaTest > 0)) || (o.geometry && o.geometry.attributes && o.geometry.attributes.tid)) o.visible = false; }); };
      ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.5, scale: 1.2, samples: hi ? 12 : 6, distanceFallOff: 1, screenSpaceRadius: false });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: hi ? 6 : 4, rings: 2, samples: hi ? 12 : 6 });
      c.addPass(ao);
    } else this.ao = null;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.6, 0.9); c.addPass(this.bloom);
    c.addPass(new OutputPass());
    this.grade = new ShaderPass(GRADE); c.addPass(this.grade);
  }
  resize(w, h) {
    this.w = w; this.h = h; this.renderer.setSize(w, h, false);
    if (this.composer) this.composer.setSize(w, h);
    if (this.quality) this.updatePR();
  }
  focusShadow(p, span = 26) {
    const s = this.sun, c = s.shadow.camera;
    if (c.right !== span) { c.left = -span; c.right = span; c.top = span; c.bottom = -span; c.updateProjectionMatrix(); }
    // move the shadow area in whole shadow-map texels as seen from the sun, so shadow edges stay put while you walk
    // (snapping along the world axes left them crawling and flickering)
    const L = this.sunDir, tx = span * 2 / s.shadow.mapSize.x;
    let rx = L.z, rz = -L.x; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;            // right = up × L
    const ux = L.y * rz, uy = L.z * rx - L.x * rz, uz = -L.y * rx;                              // up = L × right
    const a = Math.round((p.x * rx + p.z * rz) / tx) * tx, b = Math.round((p.x * ux + p.y * uy + p.z * uz) / tx) * tx, d = p.x * L.x + p.y * L.y + p.z * L.z;
    const fx = rx * a + ux * b + L.x * d, fy = uy * b + L.y * d, fz = rz * a + uz * b + L.z * d;
    s.target.position.set(fx, fy, fz); s.position.set(fx + L.x * 70, fy + L.y * 70, fz + L.z * 70);
  }
  render(views, time) {
    this._cams = views.map(v => v.camera);
    this.skyMat.uniforms.time.value = time; this.floorMat.uniforms.time.value = time; WIND.value = time;
    if (this.grade) { const gu = this.grade.uniforms; gu.uTime.value = time; gu.uShake.value = Math.max(this.flash || 0, (this.lightning || 0) * 0.8);
      const cam = views[0].camera, sp = this._sp || (this._sp = new V3()); sp.copy(cam.position).addScaledVector(this.sunDir, 400).project(cam); const vis = sp.z < 1 ? Math.max(0, 1 - Math.max(Math.abs(sp.x), Math.abs(sp.y)) * 0.55) : 0; gu.uSun.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5); gu.uSunAmt.value = vis * (this.themeName === 'storm' ? 0.2 : this.themeName === 'dusk' ? 0.6 : 1); gu.uSunCol.value.copy(this.sun.color); }
    const wdt = Math.min(0.1, Math.max(0, time - (this._lt ?? time))); this._lt = time;
    if (this.weather) this.weather.update(wdt, views[0].camera, time);
    this.lightning = Math.max(0, (this.lightning || 0) - wdt * 3);
    const r = this.renderer;
    if (views.length === 1 && this.composer) {
      const cam = views[0].camera; cam.aspect = this.w / this.h; cam.updateProjectionMatrix();
      this.sky.position.copy(cam.position);
      this.composer.passes.forEach(p => { if (p.camera !== undefined) p.camera = cam; });
      if (this.ao) this.ao.camera = cam;
      this.composer.render();
      return;
    }
    r.setScissorTest(views.length > 1);
    for (const v of views) {
      const x = v.x * this.w, y = v.y * this.h, w = v.w * this.w, h = v.h * this.h;
      r.setViewport(x, y, w, h); r.setScissor(x, y, w, h);
      v.camera.aspect = w / h; v.camera.updateProjectionMatrix();
      this.sky.position.copy(v.camera.position);
      r.render(this.scene, v.camera);
    }
    r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h);
  }
}

/* ---------------- particles ---------------- */
class Particles {
  constructor(scene) {
    this.max = 600; this.list = [];
    const g = new THREE.IcosahedronGeometry(1, 0);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff' }), this.max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3);
    scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.s = new V3(); this.c = new THREE.Color();
  }
  clear() { this.list.length = 0; this.mesh.count = 0; }
  emit(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push(Object.assign({ t: 0, life: 1, size: 0.1, g: 0, drag: 1, spin: 0, rx: Math.random() * 6, ry: Math.random() * 6, grow: 0 }, o)); }
  puff(p, n = 8, col = '#ffffff', spd = 1.6, size = 0.16) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.emit({ p: new V3(p.x, p.y, p.z), v: new V3(Math.cos(a) * spd * (0.5 + Math.random()), 0.6 + Math.random() * 0.8, Math.sin(a) * spd * (0.5 + Math.random())), life: 0.5 + Math.random() * 0.4, size: size * (0.7 + Math.random() * 0.6), col, drag: 3, grow: 0.8 }); } }
  confetti(p, n = 60) { const cols = ['#ff5f57', '#ffd04d', '#3fcf86', '#4f9dff', '#ff8ac2', '#a67cff']; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 3 + Math.random() * 5; this.emit({ p: new V3(p.x, p.y, p.z), v: new V3(Math.cos(a) * s * 0.6, 6 + Math.random() * 7, Math.sin(a) * s * 0.6), life: 2.2 + Math.random(), size: 0.09, col: cols[i % cols.length], g: -9, drag: 0.6, spin: 8, flat: true }); } }
  dust(p, n = 8, col = '#d9c7a6', spd = 1.4, size = 0.14) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.emit({ p: new V3(p.x + Math.cos(a) * 0.2, p.y, p.z + Math.sin(a) * 0.2), v: new V3(Math.cos(a) * spd * (0.4 + Math.random()), 0.3 + Math.random() * 0.6, Math.sin(a) * spd * (0.4 + Math.random())), life: 0.6 + Math.random() * 0.6, size: size * (0.6 + Math.random() * 0.7), col, drag: 3.5, grow: 1.4 }); } }
  bits(p, n = 10, cols = ['#6dbb55', '#8fd06a', '#4f9a45']) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 1 + Math.random() * 2.5; this.emit({ p: new V3(p.x, p.y + 0.05, p.z), v: new V3(Math.cos(a) * s, 2.5 + Math.random() * 3, Math.sin(a) * s), life: 0.7 + Math.random() * 0.5, size: 0.05, col: cols[i % cols.length], g: -12, drag: 0.8, spin: 10, flat: true }); } }
  stars(p, n = 6) { for (let i = 0; i < n; i++) { const a = i / n * 6.28; this.emit({ p: new V3(p.x + Math.cos(a) * 0.45, p.y, p.z + Math.sin(a) * 0.45), v: new V3(-Math.sin(a) * 1.6, 0.2, Math.cos(a) * 1.6), life: 0.9, size: 0.07, col: '#ffe066', drag: 0.4, spin: 9 }); } }
  sparkle(p, n = 14, col = '#fff2a8') { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 0.3 + Math.random() * 0.6; this.emit({ p: new V3(p.x + Math.cos(a) * r, p.y + Math.random() * 1.2, p.z + Math.sin(a) * r), v: new V3(Math.cos(a) * 0.6, 1.2 + Math.random() * 1.5, Math.sin(a) * 0.6), life: 0.7 + Math.random() * 0.5, size: 0.045, col, drag: 1.5, spin: 6 }); } }
  update(dt) {
    let n = 0; const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const o = L[i]; o.t += dt; if (o.t >= o.life) { L.splice(i, 1); continue; }
      o.v.y += o.g * dt; o.v.multiplyScalar(Math.max(0, 1 - o.drag * dt)); o.p.addScaledVector(o.v, dt); o.rx += o.spin * dt; o.ry += o.spin * 0.7 * dt;
    }
    for (const o of L) {
      if (n >= this.max) break;
      const k = o.t / o.life, sz = o.size * (1 + o.grow * k) * (k > 0.7 ? (1 - k) / 0.3 : 1) * (o.blink ? Math.max(0, Math.sin(o.t * o.blink + o.rx)) : 1);
      this.e.set(o.rx, o.ry, 0); this.q.setFromEuler(this.e); this.s.set(sz, o.flat ? sz * 0.25 : sz, sz);
      this.m.compose(o.p, this.q, this.s); this.mesh.setMatrixAt(n, this.m); this.c.set(o.col); this.mesh.setColorAt(n, this.c); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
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
  const top = rbox(w, Math.min(0.55, h), d, 0.24, 3);
  const g1 = new THREE.Color(t.grass), g2 = new THREE.Color(t.grass2), seed = (w * 13 + d * 7) % 10;
  colorize(top, (c, x, y, z) => { const n = noise.noise(x * 0.25 + seed, z * 0.25) * 0.5 + 0.5; c.copy(g1).lerp(g2, n * 0.7); if (y < 0.05) c.lerp(new THREE.Color(t.dirt), 0.55); });
  worldUV(top, 0.22, 0, 0);
  const topM = new THREE.Mesh(top, opts.topMat ? mats.get(opts.topMat) : mats.get('grass')); topM.position.y = -Math.min(0.55, h) / 2; topM.receiveShadow = true; topM.castShadow = true; g.add(topM);
  if (h > 0.55) { const bg = rbox(w * 0.97, h - 0.45, d * 0.97, 0.2, 2); sideUV(bg, 0.35); const body = new THREE.Mesh(bg, mats.get('dirt')); body.position.y = -0.45 - (h - 0.45) / 2 + 0.05; body.receiveShadow = true; body.castShadow = true; g.add(body); }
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
// a lumpy leaf cluster: noise-displaced sphere, smooth normals, darker underneath (fake ambient occlusion)
function leafBlobGeo(v) {
  return shared('leafBlob' + v, () => {
    let g = new THREE.IcosahedronGeometry(1, 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
    const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const d = 1 + noise.noise3d(x * 1.5 + v * 7.3, y * 1.5, z * 1.5) * 0.17 + noise.noise3d(x * 3.6 + v, y * 3.6, z * 3.6) * 0.07;
      x *= d; y *= d * 0.86; z *= d; p.setXYZ(i, x, y, z);
      uv[i * 2] = (x + z * 0.6) * 1.3; uv[i * 2 + 1] = (y + x * 0.3) * 1.3;
      const ao = 0.42 + 0.58 * THREE.MathUtils.smoothstep(y, -0.8, 0.7); col[i * 3] = ao; col[i * 3 + 1] = ao; col[i * 3 + 2] = ao * 0.96;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  });
}
function trunkGeo() {
  return shared('trunk2', () => { const g = new THREE.CylinderGeometry(0.13, 0.26, 2.2, 10, 4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = (y + 1.1) / 2.2; p.setX(i, p.getX(i) + Math.sin(k * 3) * 0.06); p.setZ(i, p.getZ(i) + Math.cos(k * 2.3) * 0.04); } g.translate(0, 1.1, 0); g.computeVertexNormals(); return g; });
}
export function treeMesh(mats, s = 1, seed = 1) {
  const r = mulberry(seed * 977 + 13), g = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo(), mats.get('bark')); trunk.castShadow = true; trunk.receiveShadow = true; g.add(trunk);
  const n = 4 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(leafBlobGeo(i % 3), mats.get(r() > 0.5 ? 'foliage' : 'foliage2'));
    const a = r() * 6.28, rr = i === 0 ? 0 : 0.5 + r() * 0.35, sz = (i === 0 ? 1.1 : 0.62 + r() * 0.32);
    m.position.set(Math.cos(a) * rr, 2.15 + r() * 0.7 + (i === 0 ? 0.3 : 0) - (i > 3 ? 0.4 : 0), Math.sin(a) * rr); m.scale.set(sz, sz * (0.9 + r() * 0.2), sz); m.rotation.y = r() * 6.28;
    m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  g.scale.setScalar(s); return g;
}
// a fir: stacked jagged skirts of needles, darker towards the trunk
function skirtGeo(i) {
  return shared('skirt' + i, () => {
    const R = 1.25 - i * 0.3, H = 1.5 - i * 0.12, seg = 18, g = new THREE.ConeGeometry(R, H, seg, 3, true); const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), t = (H / 2 - y) / H, jag = 1 + (Math.sin(a * 9 + i * 2) * 0.09 + noise.noise3d(x * 2 + i, y * 2, z * 2) * 0.1) * t; p.setXYZ(k, x * jag, y - (t > 0.95 ? Math.abs(Math.sin(a * 9)) * 0.12 : 0), z * jag); const ao = 0.45 + 0.55 * (1 - t * 0.6); col[k * 3] = ao; col[k * 3 + 1] = ao; col[k * 3 + 2] = ao; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  });
}
export function pineMesh(mats, s = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo(), mats.get('bark')); trunk.scale.set(0.9, 0.85, 0.9); trunk.castShadow = true; g.add(trunk);
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(skirtGeo(i), mats.get('needles')); c.position.y = 1.35 + i * 0.68; c.castShadow = true; c.receiveShadow = true; g.add(c); }
  g.scale.setScalar(s); return g;
}
export function bushMesh(mats, s = 1, seed = 2) {
  const r = mulberry(seed * 31), g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(leafBlobGeo((i + seed) % 3), mats.get(i % 2 ? 'foliage' : 'foliage2')); m.position.set((r() - 0.5) * 0.8, 0.32 + r() * 0.15, (r() - 0.5) * 0.8); m.scale.setScalar(0.38 + r() * 0.2); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  g.scale.setScalar(s); return g;
}
export function rockMesh(mats, s = 1) {
  const m = new THREE.Mesh(shared('rockd', () => { const g = new THREE.DodecahedronGeometry(0.5, 0); return g; }), mats.get('stoneplain'));
  m.material = mats.get('stoneplain'); m.scale.set(s, s * 0.7, s * 0.9); m.rotation.y = s * 7; m.castShadow = true; m.receiveShadow = true; return m;
}
function bladeGeo() {
  return shared('blade', () => {
    const lv = [[0, 0.058], [0.38, 0.046], [0.72, 0.028]], pos = [], uv = [], idx = [];
    for (const [h, w] of lv) { const bz = h * h * 0.18; pos.push(-w / 2, h, bz, w / 2, h, bz); uv.push(0, h, 1, h); }
    pos.push(0, 1, 0.2); uv.push(0.5, 1);
    for (let i = 0; i < 2; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } idx.push(4, 5, 6);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(7).fill([0, 1, 0]).flat(), 3)); g.setIndex(idx); return g;
  });
}
export function grassField(mats, pts, theme) {
  const n = pts.length, mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWind = WIND; sh.uniforms.uFeet = FEET;
    sh.vertexShader = 'uniform float uWind; uniform vec4 uFeet[4]; varying float vGH;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vGH = uv.y;
      vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
      vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float bend = uv.y * uv.y;
      vec2 wv = vec2(sin(uWind * 1.9 + root.x * 0.55 + root.z * 0.35) * 0.8 + sin(uWind * 4.7 + root.x * 2.3 + root.z) * 0.25, cos(uWind * 1.4 + root.z * 0.5) * 0.45 + sin(uWind * 5.1 + root.z * 1.9) * 0.2);
      wp.xz += wv * bend * 0.09;
      for (int i = 0; i < 4; i++) { vec4 P = uFeet[i]; vec2 dd = root.xz - P.xz; float dl = length(dd); float near = step(abs(root.y - P.y), 1.2) * (1.0 - smoothstep(0.25, 0.95, dl)) * P.w;
        wp.xz += dd / max(dl, 0.05) * near * 0.4 * bend; wp.y -= near * 0.55 * bend * 0.35; }
      vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'varying float vGH;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.5, 1.12, vGH);');
  };
  mat.customProgramCacheKey = () => 'grassBlades'; weatherize(mat);
  const m = new THREE.InstancedMesh(bladeGeo(), mat, n), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3(), c = new THREE.Color(), up = new V3(0, 1, 0);
  const g1 = new THREE.Color(theme.grass), g2 = new THREE.Color(theme.grass2), dry = new THREE.Color('#d8c77a');
  for (let i = 0; i < n; i++) {
    const [x, y, z, r] = pts[i]; const nz = noise.noise(x * 0.18, z * 0.18) * 0.5 + 0.5;
    q.setFromAxisAngle(up, r * 6.283); const hgt = 0.17 + nz * 0.16 + ((r * 7.3) % 1) * 0.12, wd = 0.8 + ((r * 13.1) % 1) * 0.7; sc.set(wd, hgt, wd);
    mx.compose(new V3(x, y - 0.01, z), q, sc); m.setMatrixAt(i, mx);
    c.copy(g1).lerp(g2, nz * 0.8).lerp(dry, ((r * 31.7) % 1) < 0.08 ? 0.35 : 0).multiplyScalar(0.92 + ((r * 3.7) % 1) * 0.18); m.setColorAt(i, c);
  }
  m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.computeBoundingSphere();
  return m;
}
export function flowerField(mats, list) {
  const stemG = shared('stem', () => new THREE.CylinderGeometry(0.015, 0.015, 0.3, 4).translate(0, 0.15, 0));
  const headG = shared('fhead', () => new THREE.IcosahedronGeometry(0.07, 0).translate(0, 0.31, 0));
  const stems = new THREE.InstancedMesh(stemG, mats.get('leaf'), list.length), heads = new THREE.InstancedMesh(headG, new THREE.MeshStandardMaterial({ roughness: 0.6 }), list.length);
  const m = new THREE.Matrix4(), c = new THREE.Color(), cols = ['#ffffff', '#ffd94d', '#ff8ac2', '#ff6b6b', '#a67cff', '#7fc8ff'];
  list.forEach((p, i) => { m.makeTranslation(p[0], p[1], p[2]); stems.setMatrixAt(i, m); heads.setMatrixAt(i, m); heads.setColorAt(i, c.set(cols[p[3] % cols.length])); });
  const g = new THREE.Group(); g.add(stems, heads); return g;
}
export function cloudMesh(mats, s = 1, seed = 1) {
  const r = mulberry(seed * 71 + 3), parts = [];
  const n = 5 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) { const g = new THREE.IcosahedronGeometry(1, 2); const sc = 0.8 + r() * 0.9; g.scale(sc * 1.2, sc * 0.8, sc); g.translate((i - n / 2) * 0.9 + (r() - 0.5) * 0.5, r() * 0.4 + (i % 2) * 0.3, (r() - 0.5) * 1.4); parts.push(g); }
  const geo = mergeGeometries(parts); const m = new THREE.Mesh(geo, mats.get('cloud')); m.scale.setScalar(s); return m;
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
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.font = '800 34px ui-rounded,"Nunito","Segoe UI",system-ui,sans-serif'; const tw = Math.min(240, g.measureText(text).width + 30);
  g.fillStyle = 'rgba(20,35,60,.6)'; const x = 128 - tw / 2; g.beginPath(); g.roundRect(x, 8, tw, 48, 24); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(x + 20, 32, 8, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128 + 8, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.perLevel = true;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); s.scale.set(1.6, 0.4, 1); s.renderOrder = 5; return s;
}

/* ---------------- character ---------------- */
export const HATS = ['none', 'beanie', 'cap', 'party', 'crown', 'flower', 'bow', 'viking', 'cowboy', 'tophat', 'chef', 'headphones', 'bunny', 'cat', 'pirate', 'halo', 'santa', 'wizard', 'helmet', 'antlers', 'mushroom'];
export const EYES = ['round', 'big', 'sleepy', 'angry', 'happy'];
export const ACCS = ['none', 'glasses', 'shades', 'mustache', 'beard', 'bandaid'];
export const FITS = ['none', 'overalls', 'suit', 'cape', 'scarf', 'backpack', 'stripes', 'jacket', 'knight', 'lifevest'];
const HEX = /^#[0-9a-f]{6}$/i;
export const FACE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
// a character's look: body colour, hat, eyes, face accessory, outfit, shoes and an optional photo face
export function normLook(l) {
  if (!l || typeof l === 'string') l = { c: l || '#ff8a5b' };
  return { c: HEX.test(l.c || '') ? l.c : '#ff8a5b', hat: HATS.includes(l.hat) ? l.hat : 'none', eyes: EYES.includes(l.eyes) ? l.eyes : 'round', acc: ACCS.includes(l.acc) ? l.acc : 'none', fit: FITS.includes(l.fit) ? l.fit : 'none', shoe: HEX.test(l.shoe || '') ? l.shoe : '#2d3445', face: typeof l.face === 'string' && l.face.length < 60000 && FACE_RE.test(l.face) ? l.face : null };
}
// soft "gummy" look: a warm fresnel rim on top of the physical material
function gummy(mat, k = 0.42) {
  mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { float rimv = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6); totalEmissiveRadiance += diffuseColor.rgb * rimv * ${k.toFixed(2)} + vec3(1.0, 0.92, 0.85) * rimv * 0.06; }`); };
  mat.customProgramCacheKey = () => 'gummy' + k; return mat;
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
    g.drawImage(img, 0, 0, S, S);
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
    const light = this.color.clone().lerp(new THREE.Color('#ffffff'), 0.5);
    this.mat = gummy(new THREE.MeshPhysicalMaterial({ color: this.color, roughness: 0.42, sheen: 0.8, sheenRoughness: 0.45, sheenColor: light, clearcoat: 0.35, clearcoatRoughness: 0.35 }));
    this.matDark = gummy(new THREE.MeshPhysicalMaterial({ color: this.color.clone().multiplyScalar(0.8), roughness: 0.55, sheen: 0.6, sheenColor: light }), 0.3);
    this.shoeMat = MAT(L.shoe, 0.6);
    this.root = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.inner);
    const body = new THREE.Mesh(bodyGeo(), this.mat); body.castShadow = true; body.receiveShadow = true; this.inner.add(body); this.body = body;
    this.matBelly = gummy(new THREE.MeshPhysicalMaterial({ color: light, roughness: 0.5, sheen: 0.6, sheenColor: '#ffffff' }), 0.3);
    this.belly = new THREE.Mesh(shared('belly', () => { const g = new THREE.SphereGeometry(0.3, 24, 16); g.scale(1, 1.2, 0.5); return g; }), this.matBelly); this.belly.position.set(0, -0.2, 0.235); this.inner.add(this.belly);
    // head: everything on it turns together when the player looks around
    this.head = new THREE.Group(); this.inner.add(this.head); this.headYaw = 0; this.headPitch = 0;
    const skull = this.skull = new THREE.Mesh(headGeo(), this.mat); skull.castShadow = true; skull.receiveShadow = true; this.head.add(skull);
    const neck = this.neck = new THREE.Mesh(shared('neck', () => new THREE.CylinderGeometry(0.115, 0.13, 0.22, 20).translate(0, 0.1, 0)), this.matDark); neck.castShadow = true; this.inner.add(neck);
    const face = this.face = new THREE.Group(); face.position.set(0, FACE_Y, 0); this.head.add(face);
    const eyeW = MAT('#ffffff', 0.25), eyeB = this.eyeB = MAT('#1b1f2a', 0.2);
    this.eyes = []; this.pupils = []; this.lids = []; this.brows = []; this.arcs = []; this.xEyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(shared('eye', () => new THREE.SphereGeometry(0.085, 16, 12)), eyeW); e.position.set(s * 0.13, 0.02, 0.34); e.scale.set(1, 1.15, 0.6); face.add(e); this.eyes.push(e);
      const p = new THREE.Mesh(shared('pupil', () => new THREE.SphereGeometry(0.048, 12, 10)), eyeB); p.position.set(s * 0.13, 0.015, 0.385); p.scale.set(1, 1.15, 0.5); face.add(p); this.pupils.push(p);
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
    this.mouthO = new THREE.Mesh(shared('mouthO', () => new THREE.SphereGeometry(0.04, 12, 8)), eyeB); this.mouthO.position.set(0, -0.11, 0.37); this.mouthO.scale.set(1, 1.2, 0.4); this.mouthO.visible = false; face.add(this.mouthO);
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
    this.limbs = new THREE.Group(); scene.add(this.limbs);
    this.arms = []; this.hands = [];
    const armG = shared('arm', () => new THREE.CylinderGeometry(0.068, 0.078, 1, 8).translate(0, 0.5, 0).rotateX(Math.PI / 2));
    const handG = shared('hand', () => new THREE.SphereGeometry(0.13, 16, 12));
    for (let i = 0; i < 2; i++) {
      const a = new THREE.Mesh(armG, this.mat); a.castShadow = true; this.limbs.add(a); this.arms.push(a);
      const h = new THREE.Mesh(handG, this.mat); h.castShadow = true; this.limbs.add(h); this.hands.push(h);
    }
    this.auraMat = new THREE.MeshBasicMaterial({ color: '#ff4a5a', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); this.auras = [];
    for (let i = 0; i < 2; i++) { const a = new THREE.Mesh(shared('aura', () => new THREE.SphereGeometry(0.24, 14, 10)), this.auraMat); a.visible = false; a.renderOrder = 3; this.limbs.add(a); this.auras.push(a); }
    scene.add(this.root);
    if (name) { this.label = labelSprite(name, '#' + this.color.getHexString()); this.label.position.y = 1.35; this.root.add(this.label); }
    // anim state
    this.tilt = new V3(); this.tiltV = new V3(); this.squash = 0; this.squashV = 0; this.prevVel = new V3(); this.walk = 0; this.blinkT = 2 + Math.random() * 3; this.blink = 0; this.idleT = 0; this.idleAct = 0; this.idleA = 0;
    this.flopQ = new THREE.Quaternion(); this.flopBlend = 0; this.flopT = 0; this.bubble = null; this.up = new V3(0, 1, 0); this._yq = new THREE.Quaternion(); this._fq = new THREE.Quaternion();
    this.yaw = 0; this.wasGround = true; this.footPos = [new V3(), new V3()]; this.time = Math.random() * 10;
    this._v = new V3(); this._q = new THREE.Quaternion(); this._m = new THREE.Matrix4();
    this.setHat(L.hat); this.setAcc(L.acc); this.setFit(L.fit); this.setFace(L.face);
  }
  setLook(look) {
    const L = normLook(look), o = this.look; this.look = L;
    if (L.c !== o.c) this.setColor(L.c);
    if (L.hat !== o.hat) this.setHat(L.hat);
    if (L.acc !== o.acc) this.setAcc(L.acc);
    if (L.fit !== o.fit) this.setFit(L.fit);
    if (L.shoe !== o.shoe) this.shoeMat.color.set(L.shoe);
    if (L.face !== o.face) this.setFace(L.face);
  }
  setHat(name) {
    const h = this.hat; while (h.children.length) h.remove(h.children[0]);
    this.look.hat = name; this.halo = null;
    const m = (c, r = 0.6) => MAT(c, r);
    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; h.add(o); return o; };
    const gold = MAT('#ffcc33', 0.25, { metalness: 0.8 });
    if (name === 'beanie') { add(new THREE.SphereGeometry(0.3, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), m('#ff5f57'), 0, -0.12, 0, 1.05, 0.9, 1.05); add(new THREE.TorusGeometry(0.29, 0.05, 8, 24), m('#f4f1ea'), 0, -0.1, 0).rotation.x = Math.PI / 2; add(new THREE.SphereGeometry(0.08, 10, 8), m('#f4f1ea'), 0, 0.17, 0); }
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
    this.belly.visible = !['overalls', 'suit', 'jacket', 'knight', 'lifevest'].includes(name);
    this.body.material = this.mat;
    if (name === 'overalls') {
      const denim = MAT('#3f6fb5', 0.75), btn = MAT('#ffd04d', 0.3, { metalness: 0.4 });
      add(shellGeo('shellLow', 0.55), denim, 0, 0, 0); add(rbox(0.32, 0.26, 0.06, 0.03), denim, 0, -0.16, 0.39).rotation.x = -0.1;
      for (const s of [-1, 1]) { const st = add(new THREE.TorusGeometry(0.36, 0.028, 6, 24, Math.PI * 0.62), denim, s * 0.12, -0.12, 0); st.rotation.set(0, Math.PI / 2, Math.PI * 0.28); add(new THREE.SphereGeometry(0.028, 10, 8), btn, s * 0.12, -0.05, 0.405); }
    } else if (name === 'suit') {
      const navy = MAT('#283247', 0.55);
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
      const wool = MAT('#ff6b57', 0.9); add(new THREE.TorusGeometry(0.2, 0.075, 10, 32), wool, 0, 0.06, 0).rotation.x = Math.PI / 2 + 0.06;
      const tail = add(rbox(0.12, 0.34, 0.05, 0.02), wool, 0.14, -0.12, 0.36); tail.rotation.set(-0.25, 0.4, 0.15); this.scarfTail = tail;
    } else if (name === 'backpack') {
      const bag = MAT('#3fae6e', 0.7);
      add(rbox(0.44, 0.46, 0.24, 0.08), bag, 0, -0.16, -0.43); add(rbox(0.36, 0.14, 0.08, 0.04), bag, 0, -0.28, -0.57);
      for (const s of [-1, 1]) { const st = add(new THREE.TorusGeometry(0.38, 0.025, 6, 24, Math.PI * 0.7), MAT('#2b6e48', 0.7), s * 0.17, -0.14, 0); st.rotation.set(0, Math.PI / 2, -Math.PI * 0.35); }
    } else if (name === 'jacket') {
      const olive = MAT('#5c6b3a', 0.85); add(shellGeo('shellMid', 0.72), olive, 0, 0, 0);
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
      if (!this.matStripes) this.matStripes = gummy(new THREE.MeshPhysicalMaterial({ color: this.color, map: t, roughness: 0.45, sheen: 0.7, sheenColor: '#ffffff', clearcoat: 0.3 }));
      this.matStripes.color.copy(this.color); this.body.material = this.matStripes;
    }
  }
  setFace(url) {
    this.look.face = url || null; const tok = (this.faceTok = (this.faceTok || 0) + 1);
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
      const m = new THREE.Mesh(faceGeo(), mat); m.renderOrder = 1; this.photo = m; this.head.add(m);
    });
  }
  setColor(color) {
    this.color.set(color); this.look.c = '#' + this.color.getHexString(); this.mat.color.set(color); this.matDark.color.copy(this.color).multiplyScalar(0.8); this.matBelly.color.copy(this.color).lerp(new THREE.Color('#ffffff'), 0.5); this.mat.sheenColor.copy(this.matBelly.color);
    if (this.matStripes) this.matStripes.color.copy(this.color);
  }
  dispose() { this.scene.remove(this.root); this.scene.remove(this.limbs); if (this.label) { this.label.material.map.dispose(); this.label.material.dispose(); } if (this.bubble) { this.bubble.material.map.dispose(); this.bubble = null; } if (this.photo) { this.photo.material.map && this.photo.material.map.dispose(); this.photo.material.dispose(); } }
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
    r.position.copy(s.pos);
    let dy = s.yaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 14);
    const yq = this._yq.setFromAxisAngle(this.up, this.yaw);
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
    if (this.idleAct === 3) { this.inner.scale.y += idk * 0.09; this.inner.scale.x -= idk * 0.03; this.inner.scale.z -= idk * 0.03; this.inner.rotation.x -= idk * 0.12; }
    this.inner.position.y = -sq * 0.3 + bob * 0.09;
    // head look: the face slides around the bean toward where the player is looking
    let hy = 0;
    if (s.lookYaw != null && !s.flop && !em) { let a = s.lookYaw - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); hy = THREE.MathUtils.clamp(a, -1.25, 1.25); }
    if (s.dizzy) hy = Math.sin(this.time * 7) * 0.6;
    if (this.idleAct === 1) hy = Math.sin(this.idleA / 2.6 * Math.PI * 2) * 1.0;
    this.headYaw += (hy - this.headYaw) * Math.min(1, dt * 7); this.head.rotation.y = this.headYaw;
    this.face.rotation.x = THREE.MathUtils.clamp(-(s.look || 0) * 0.25, -0.25, 0.2);
    // walk cycle
    const hs = Math.hypot(s.vel.x - (s.gvel ? s.gvel.x : 0), s.vel.z - (s.gvel ? s.gvel.z : 0));
    if (s.ground) this.walk += hs * dt * 3.1; else this.walk += dt * 4;
    const stride = Math.min(1, hs / 4.5);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, ph = this.walk + (i ? Math.PI : 0);
      let fz = 0.04, fy = -0.6, fx = side * 0.17;
      if (s.ground) { fz += Math.sin(ph) * 0.28 * stride; fy += Math.max(0, Math.cos(ph)) * 0.16 * stride; }
      else { fz += Math.sin(ph * 0.6) * 0.12 + 0.08; fy -= 0.04; }
      if (s.cheer) { fy += Math.max(0, Math.sin(this.time * 10 + i * 3)) * 0.05; }
      if (this.idleAct === 2 && i === 1) { fy += Math.max(0, Math.sin(this.idleA * 15)) * 0.07 * idk; fz += 0.06 * idk; }
      if (em === 2 && s.ground) { fy += Math.max(0, Math.sin(this.time * 8.5 + i * Math.PI)) * 0.12; fx += side * 0.04; }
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
    const happy = s.cheer || em === 3 || em === 2;
    const st = this.look.eyes, photo = !!this.photo, arcs = st === 'happy' && !surprised;
    const big = st === 'big' ? 1.3 : 1, half = st === 'sleepy' && !surprised;
    const ey = this.blink > 0 ? 0.12 : (happy ? 0.35 : surprised ? 1.35 : 1.15);
    this.eyes.forEach(e => { e.scale.set(big, ey * big, 0.6 * big); e.visible = !ko && !photo && !arcs; });
    this.lids.forEach(l => { l.visible = half && !ko && !photo && this.blink <= 0 && !happy; l.scale.set(1.05 * big, 1.2 * big, 0.7 * big); });
    this.brows.forEach((b, i) => { b.visible = st === 'angry' && !ko && !photo; b.position.y = 0.135 + (surprised ? 0.05 : 0) + (big - 1) * 0.08; });
    this.arcs.forEach(a => { a.visible = arcs && !ko && !photo; a.scale.setScalar(this.blink > 0 ? 0.8 : 1); });
    this.xEyes.forEach((x, i) => { x.visible = ko; x.rotation.z = Math.sin(this.time * 3 + i) * 0.15; });
    this.pupils.forEach((p, i) => {
      p.visible = !ko && !photo && !arcs; p.scale.set((surprised ? 0.7 : 1) * big, (this.blink > 0 ? 0.1 : (happy ? 0.3 : half ? 0.8 : 1.15)) * big, 0.5); p.userData.hl.visible = this.blink <= 0 && !ko && !photo && !arcs;
      const a = this.time * (s.flop ? 14 : 7) * (i ? 1 : -1), rr = spinEyes ? 0.028 : 0; p.position.set(p.userData.home.x + Math.cos(a) * rr, p.userData.home.y + Math.sin(a) * rr - (half ? 0.02 : 0), p.userData.home.z);
    });
    this.mouth.visible = !surprised && !ko && !photo; this.mouthO.visible = (surprised || ko) && !photo;
    this.cheeks.forEach(c => { c.visible = !photo; });
    const ms = em === 3 ? 1.7 + Math.abs(Math.sin(this.time * 30)) * 0.25 : happy ? 1.4 : 1;
    this.mouth.scale.set(ms, ms, 1); this.mouthO.scale.set(ko ? 0.7 : 1 + Math.sin(this.time * 20) * (s.flop ? 0.15 : 0), ko ? 0.6 : 1.2 + (surprised ? 0.3 : 0), 0.4);
    // photo face: the jaw flaps while talking, drops when screaming or laughing
    this.talkT = Math.max(0, this.talkT - dt);
    const tk = surprised ? 0.85 + Math.sin(this.time * 30) * 0.15 : ko ? 0.45 : em === 3 ? 0.5 + Math.abs(Math.sin(this.time * 22)) * 0.5 : this.talkT > 0 ? Math.abs(Math.sin(this.time * 15)) : happy ? 0.25 : 0;
    this.talkU.value += (tk - this.talkU.value) * Math.min(1, dt * 20);
    if (this.halo) { this.halo.position.y = 0.22 + Math.sin(this.time * 2.5) * 0.03; this.halo.rotation.z = this.time; }
    if (this.cape) { const want = 0.15 + Math.min(1.25, Math.max(0, fwdV) * 0.2) + (s.ground ? 0 : 0.35) + Math.sin(this.time * 9) * 0.04 * (0.4 + stride); this.capeV += ((want - this.capeA) * 60 - this.capeV * 7) * dt; this.capeA += this.capeV * dt; this.cape.rotation.x = this.capeA; }
    if (this.scarfTail) this.scarfTail.rotation.x = -0.25 - Math.min(0.9, Math.max(0, fwdV) * 0.15) + Math.sin(this.time * 8) * 0.05;
    // speech bubble follows the head (stays upright even while flopping)
    if (this.bubble) { const b = this.bubble, u = b.userData; u.t += dt; const pop = Math.min(1, u.t / 0.12), fade = u.t > u.dur - 0.3 ? Math.max(0, (u.dur - u.t) / 0.3) : 1;
      b.position.set(r.position.x, r.position.y + 1.6 + Math.sin(u.t * 6) * 0.03, r.position.z); const hh = 0.62 * pop; b.scale.set(hh * (b.material.map.userData.aspect || 3), hh, 1); b.material.opacity = fade;
      if (u.t >= u.dur) { this.limbs.remove(b); b.material.map.dispose(); this.bubble = null; } }
    // arms
    r.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const sh = this._v.set(side * 0.31, -0.04, 0.02); this.inner.localToWorld(sh);
      const hand = s.hands[i]; const h = this.hands[i]; h.position.copy(hand);
      const hs2 = s.grab && s.grab[i] ? 1.12 : 1; h.scale.setScalar(hs2);
      const a = this.arms[i]; const dir = hand.clone().sub(sh); const len = Math.max(0.05, dir.length() - 0.05);
      a.position.copy(sh); a.scale.set(1, 1, len); a.lookAt(hand);
      const au = this.auras[i]; au.visible = !!s.mag; if (s.mag) { au.position.copy(hand); au.scale.setScalar(1 + Math.sin(this.time * 18 + i * 2) * 0.18); }
    }
    if (s.mag) this.auraMat.color.set(s.mag > 0 ? '#ff4a5a' : '#3f8cff');
    this.hookAt = s.hookAt || null;
  }
}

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
