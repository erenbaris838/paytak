// Realistic nature: layered terrain material (grass, forest floor, rock, sand, snow with height blending),
// grass that grows everywhere around the camera, and trees, pines, bushes and rocks made of alpha-cut leaf cards.
import { THREE, WIND, weatherize, mulberry } from './gfx.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const V3 = THREE.Vector3;
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------------- tileable procedural noise for textures ---------------- */
function h2(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function pn(x, y, P, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), m = k => ((k % P) + P) % P; const a = h2(m(xi), m(yi), s), b = h2(m(xi + 1), m(yi), s), c = h2(m(xi), m(yi + 1), s), d = h2(m(xi + 1), m(yi + 1), s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
// u, v in [0, 1): base period P cells, o octaves
function pf(u, v, P, o, s = 1) { let t = 0, a = 0.5, n = 0, p = P; for (let i = 0; i < o; i++) { t += a * pn(u * p, v * p, p, s + i * 13); n += a; a *= 0.5; p *= 2; } return t / n; }
function cell(u, v, P, s) { // distance to the nearest random point (worley), tileable
  const x = u * P, y = v * P, xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = xi + i, cy = yi + j, mx = ((cx % P) + P) % P, my = ((cy % P) + P) % P; const px = cx + h2(mx, my, s), py = cy + h2(mx, my, s + 7); const d = Math.hypot(px - x, py - y); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return [d1, d2];
}
const mix = (a, b, t) => a + (b - a) * t;
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// each layer returns [r, g, b, height] for (u, v)
const LAYERS = [
  // 0 grass: dense meadow seen from above, darker clumps and a few dry blades
  (u, v) => { const big = pf(u, v, 4, 4, 1), mid = pf(u, v, 24, 3, 2), fine = pn(u * 256, v * 256, 256, 3), str = pn(u * 96, v * 340, 96, 4); const k = fine * 0.45 + str * 0.25 + mid * 0.3;
    let c = lerp3(hex('#2c4318'), hex('#6c8a36'), k); c = lerp3(c, hex('#8f8a4a'), sst(0.58, 0.85, big) * 0.6 * (0.5 + fine * 0.5)); c = lerp3(c, hex('#24381a'), sst(0.42, 0.2, big) * 0.35); if (str > 0.78) c = lerp3(c, hex('#a7b15e'), (str - 0.78) * 2.2); return [...c, k * 0.8 + big * 0.2]; },
  // 1 forest floor / dirt: brown soil, leaf litter, small stones
  (u, v) => { const big = pf(u, v, 6, 4, 11), fine = pn(u * 200, v * 200, 200, 12), [d1] = cell(u, v, 70, 13), leaf = 1 - sst(0.0, 0.4, d1), lc = h2(Math.floor(u * 70), Math.floor(v * 70), 14); const st = 1 - sst(0.06, 0.1, cell(u, v, 26, 15)[0]); const tw = sst(0.93, 0.97, pn(u * 30, v * 120, 30, 16));
    let c = lerp3(hex('#33251a'), hex('#5e4834'), big * 0.6 + fine * 0.4); c = lerp3(c, lc > 0.66 ? hex('#8a5a2a') : lc > 0.33 ? hex('#6a5a2a') : hex('#4a3a22'), leaf * 0.7); c = lerp3(c, hex('#7d776c'), st * 0.6); c = lerp3(c, hex('#5a4630'), tw * 0.7); return [...c, big * 0.35 + leaf * 0.35 + st * 0.3 + fine * 0.15]; },
  // 2 rock: grey layered stone with cracks and lichen
  (u, v) => { const n = pf(u, v, 5, 5, 21), w = pf(u, v, 3, 3, 22), strata = Math.sin((v * 9 + w * 2.2) * Math.PI * 2) * 0.5 + 0.5, [d1, d2] = cell(u, v, 9, 23), crack = 1 - sst(0.0, 0.05, d2 - d1), lich = sst(0.66, 0.8, pf(u, v, 12, 3, 24));
    let c = lerp3(hex('#4f4c47'), hex('#a09a90'), n * 0.65 + strata * 0.35); c = lerp3(c, hex('#2c2a27'), crack * 0.75); c = lerp3(c, hex('#8c8f5c'), lich * 0.5); return [...c, n * 0.6 + strata * 0.25 - crack * 0.4 + 0.15]; },
  // 3 sand: fine grain with wind ripples
  (u, v) => { const n = pf(u, v, 6, 4, 31), m = sst(0.45, 0.75, pf(u, v, 3, 2, 34)), rip = (Math.sin((u * 18 + v * 7 + pf(u, v, 4, 3, 32) * 4) * Math.PI * 2) * 0.5 + 0.5) * m, gr = pn(u * 384, v * 384, 384, 33), gr2 = pn(u * 160, v * 160, 160, 35);
    let c = lerp3(hex('#bba580'), hex('#d9c8a2'), n * 0.55 + gr * 0.25 + gr2 * 0.2 - rip * 0.06); if (gr > 0.94) c = lerp3(c, hex('#6f6457'), 0.45); if (gr2 > 0.92) c = lerp3(c, hex('#efe6d0'), 0.4); return [...c, n * 0.45 + rip * 0.2 + gr * 0.35]; },
  // 4 snow: soft white with blue shading and sparkles
  (u, v) => { const n = pf(u, v, 5, 5, 41), sp = pn(u * 320, v * 320, 320, 42); let c = lerp3(hex('#c9d3e0'), hex('#f6f9fc'), n); if (sp > 0.96) c = [255, 255, 255]; return [...c, n]; }
];
const NSTR = [2.2, 3.2, 5.0, 1.8, 1.4];
let LAYER_TEX = null;
export function terrainLayers(size = 512) {
  if (LAYER_TEX) return LAYER_TEX;
  const S = size, L = LAYERS.length, alb = new Uint8Array(S * S * 4 * L), nrm = new Uint8Array(S * S * 4 * L), hgt = new Float32Array(S * S);
  for (let l = 0; l < L; l++) {
    const f = LAYERS[l], off = l * S * S * 4;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = f(x / S, y / S), k = off + (y * S + x) * 4; alb[k] = Math.max(0, Math.min(255, r[0])); alb[k + 1] = Math.max(0, Math.min(255, r[1])); alb[k + 2] = Math.max(0, Math.min(255, r[2])); alb[k + 3] = Math.max(0, Math.min(255, r[3] * 255)); hgt[y * S + x] = r[3]; }
    const st = NSTR[l] * S / 256;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const hl = hgt[y * S + (x + S - 1) % S], hr = hgt[y * S + (x + 1) % S], hu = hgt[((y + S - 1) % S) * S + x], hd = hgt[((y + 1) % S) * S + x];
      let nx = (hl - hr) * st, ny = (hu - hd) * st, nz = 1; const il = 1 / Math.hypot(nx, ny, nz); const k = off + (y * S + x) * 4;
      nrm[k] = (nx * il * 0.5 + 0.5) * 255; nrm[k + 1] = (ny * il * 0.5 + 0.5) * 255; nrm[k + 2] = (nz * il * 0.5 + 0.5) * 255; nrm[k + 3] = 255;
    }
  }
  const mk = (d, srgb) => { const t = new THREE.DataArrayTexture(d, S, S, L); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
  LAYER_TEX = { alb: mk(alb, true), nrm: mk(nrm, false), size: S, raw: alb };
  return LAYER_TEX;
}
// a plain 2D texture cut out of one terrain layer (for rocks and cliffs)
const LAYER2D = {};
export function layerTex(l, normal) {
  const key = l + (normal ? 'n' : ''); if (LAYER2D[key]) return LAYER2D[key];
  const T = terrainLayers(), S = T.size, src = normal ? T.nrm.image.data : T.raw, d = new Uint8Array(S * S * 4); d.set(src.subarray(l * S * S * 4, (l + 1) * S * S * 4)); if (!normal) for (let i = 3; i < d.length; i += 4) d[i] = 255;
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = normal ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.needsUpdate = true;
  return (LAYER2D[key] = t);
}

/* ---------------- terrain ---------------- */
const TERRAIN_FS_HEAD = `uniform sampler2DArray tAlb, tNrm; uniform float uDetail; varying vec4 vSplat; varying vec3 vWP; varying vec3 vWN;
  vec4 tA(vec2 uv, float l){ return texture(tAlb, vec3(uv, l)); }
  vec3 tN(vec2 uv, float l){ return texture(tNrm, vec3(uv, l)).xyz * 2.0 - 1.0; }
  float th(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float tvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(th(i), th(i + vec2(1, 0)), f.x), mix(th(i + vec2(0, 1)), th(i + vec2(1, 1)), f.x), f.y); }
`;
const TERRAIN_MAP = `
  vec3 twn = normalize(vWN); vec2 tp = vWP.xz; float tdist = length(vWP - cameraPosition);
  float tfar = smoothstep(14.0, 80.0, tdist) * uDetail + (1.0 - uDetail);
  vec2 uvA = tp * 0.21, uvB = tp * 0.037 + vec2(0.31, 0.17);
  float macro = tvn(tp * 0.013) * 0.6 + tvn(tp * 0.051) * 0.4;
  float wD = vSplat.x, wR = vSplat.y, wS = vSplat.z, wW = vSplat.w, wG = max(0.0, 1.0 - wD - wR - wS - wW);
  vec4 aG = mix(tA(uvA, 0.) * 0.6 + tA(uvB, 0.) * 0.4, tA(uvB, 0.), tfar);
  vec4 aD = wD > 0.002 ? mix(tA(uvA, 1.) * 0.6 + tA(uvB, 1.) * 0.4, tA(uvB, 1.), tfar) : vec4(0.5);
  vec4 aS = wS > 0.002 ? mix(tA(uvA * 0.9, 3.) * 0.6 + tA(uvB, 3.) * 0.4, tA(uvB, 3.), tfar) : vec4(0.5);
  vec4 aW = wW > 0.002 ? tA(uvA * 0.6, 4.) * 0.5 + tA(uvB, 4.) * 0.5 : vec4(0.5);
  vec3 tb = pow(abs(twn), vec3(4.0)); tb /= (tb.x + tb.y + tb.z);
  vec4 aR = vec4(0.5);
  if (wR > 0.002) { float rs = 0.11; aR = tA(vWP.zy * rs, 2.) * tb.x + tA(vWP.xz * rs, 2.) * tb.y + tA(vWP.xy * rs, 2.) * tb.z; aR = mix(aR, aR * (0.75 + 0.5 * tA(vWP.xz * 0.02 + vWP.y * 0.01, 2.).r), 0.5); }
  // height blending: the taller texture wins at the borders (stones poke out of the grass, grass grows in rock cracks)
  float hG = aG.a + wG, hD = aD.a + wD, hR = aR.a + wR, hS = aS.a + wS, hW = aW.a + wW;
  float hm = max(max(max(hG, hD), max(hR, hS)), hW) - 0.28;
  float fG = max(hG - hm, 0.) * step(0.001, wG), fD = max(hD - hm, 0.) * step(0.001, wD), fR = max(hR - hm, 0.) * step(0.001, wR), fS = max(hS - hm, 0.) * step(0.001, wS), fW = max(hW - hm, 0.) * step(0.001, wW);
  float fs = fG + fD + fR + fS + fW + 1e-5; fG /= fs; fD /= fs; fR /= fs; fS /= fs; fW /= fs;
  vec3 tcol = aG.rgb * fG + aD.rgb * fD + aR.rgb * fR + aS.rgb * fS + aW.rgb * fW;
  tcol *= 0.8 + macro * 0.4;
  diffuseColor.rgb *= tcol;
`;
const TERRAIN_NRM = `
  { vec3 nG = tN(uvA, 0.) * (1. - tfar) + tN(uvB, 0.) * 0.5, nD = tN(uvA, 1.) * (1. - tfar * 0.7), nS = tN(uvA * 0.9, 3.) * (1. - tfar * 0.6);
    vec3 nP = nG * fG + nD * fD + nS * fS + tN(uvA * 0.6, 4.) * fW * 0.6;
    vec3 nw = twn + vec3(nP.x, 0.0, nP.y) * 0.9;
    if (fR > 0.01) { float rs = 0.11; vec3 nx = tN(vWP.zy * rs, 2.), ny = tN(vWP.xz * rs, 2.), nz = tN(vWP.xy * rs, 2.);
      vec3 rn = vec3(0.0, nx.y, nx.x) * tb.x + vec3(ny.x, 0.0, ny.y) * tb.y + vec3(nz.x, nz.y, 0.0) * tb.z; nw += rn * fR * 1.3; }
    normal = normalize((viewMatrix * vec4(normalize(nw), 0.0)).xyz); }
`;
export function terrainMaterial(opts = {}) {
  const L = terrainLayers(), detail = opts.detail ?? 1;
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 1, metalness: 0 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.tAlb = { value: L.alb }; sh.uniforms.tNrm = { value: L.nrm }; sh.uniforms.uDetail = { value: detail };
    sh.vertexShader = 'attribute vec4 splat; varying vec4 vSplat; varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vSplat = splat; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = TERRAIN_FS_HEAD + sh.fragmentShader
      .replace('#include <map_fragment>', TERRAIN_MAP)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * (fG * 0.96 + fD * 0.98 + fR * 0.86 + fS * 0.93 + fW * 0.6);')
      .replace('#include <normal_fragment_maps>', TERRAIN_NRM + '\n#include <normal_fragment_maps>');
  };
  mat.customProgramCacheKey = () => 'realTerrain' + detail;
  return weatherize(mat);
}
// terrain mesh with splat weights: x = forest floor, y = rock, z = sand, w = snow (grass is what is left)
export function realTerrain(T, theme, o = {}) {
  const n = T.n, N = n + 1, cell = T.size / n, pos = new Float32Array(N * N * 3), idx = new Uint32Array(n * n * 6);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = i * N + j; pos[k * 3] = T.x0 + i * cell; pos[k * 3 + 1] = T.H[k]; pos[k * 3 + 2] = T.z0 + j * cell; }
  let q = 0; const cut = T.deep ?? -8.6; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * N + j, b = a + N, c = a + 1, d = b + 1; if (T.H[a] < cut && T.H[b] < cut && T.H[c] < cut && T.H[d] < cut) continue; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx.subarray(0, q), 1)); g.computeVertexNormals();
  const nrm = g.attributes.normal, col = new Float32Array(N * N * 3), sp = new Float32Array(N * N * 4), c = new THREE.Color(), tint = new THREE.Color();
  const dry = new THREE.Color('#e3cf86'), lush = new THREE.Color('#a9d68a');
  const snowLine = o.snowLine ?? 58, forest = T.forest || (() => 0);
  for (let k = 0; k < N * N; k++) {
    const x = pos[k * 3], h = pos[k * 3 + 1], z = pos[k * 3 + 2], ny = nrm.getY(k);
    const n1 = h2f(x * 0.021, z * 0.021), n2 = h2f(x * 0.11 + 7, z * 0.11 - 3);
    let rock = Math.max(sst(0.84, 0.66, ny), sst(snowLine - 18, snowLine + 6, h) * 0.55 * sst(0.95, 0.75, ny));
    let sand = h < 2.4 ? sst(2.4, 1.0, h + (n2 - 0.5) * 0.8) : 0; if (h < -0.2) sand = 1; if (T.sand) sand = Math.max(sand, T.sand(x, z, h, n2));
    let snow = sst(snowLine - 4, snowLine + 8, h + (n1 - 0.5) * 8) * sst(0.62, 0.8, ny);
    let dirt = Math.min(1, forest(x, z) * 0.85 + sst(0.68, 0.86, n2) * 0.5) * (1 - sand);
    if (T.paint2) { const p = T.paint2(x, z, h); if (p) { dirt = Math.max(dirt, p[0] || 0); rock = Math.max(rock, p[1] || 0); sand = Math.max(sand, p[2] || 0); } }
    rock = Math.min(rock, 1); snow = Math.min(snow, 1 - rock * 0.3); const tot = dirt + rock + sand + snow; if (tot > 1) { dirt /= tot; rock /= tot; sand /= tot; snow /= tot; }
    sp[k * 4] = dirt; sp[k * 4 + 1] = rock; sp[k * 4 + 2] = sand; sp[k * 4 + 3] = snow;
    // tint: lusher in the valleys, drier on the sunny tops, wet dark sand by the water
    c.setRGB(1, 1, 1); c.lerp(lush, sst(0.35, 0.75, n1) * 0.45 * (1 - sand)); c.lerp(dry, sst(0.5, 0.9, h2f(x * 0.008 + 3, z * 0.008)) * 0.6 * (1 - sand) * (1 - snow));
    if (h < 0.6) c.multiplyScalar(0.72 + Math.max(0, h) * 0.4);
    if (T.paint) { tint.setRGB(1, 1, 1); T.paint(tint, x, z, h); c.multiply(tint); }
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('splat', new THREE.BufferAttribute(sp, 4));
  const m = new THREE.Mesh(g, terrainMaterial({ detail: o.detail ?? 1 })); m.receiveShadow = true; m.castShadow = false; m.userData.noBatch = true;
  return m;
}
function h2f(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); const a = h2(xi, zi, 5), b = h2(xi + 1, zi, 5), c = h2(xi, zi + 1, 5), d = h2(xi + 1, zi + 1, 5); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }

/* ---------------- grass everywhere near the camera ---------------- */
// One instanced patch of grass clumps around the camera. Each clump keeps its place in the world and wraps
// to the far side when the camera moves away; height and density come from small textures of the terrain.
export function grassCarpet(T, densFn, opts = {}) {
  const R = opts.radius || 30, count = opts.count || 40000, S = 512;
  const hd = new Float32Array(S * S), dd = new Uint8Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = T.x0 + (i + 0.5) / S * T.size, z = T.z0 + (j + 0.5) / S * T.size; hd[j * S + i] = T.at(x, z); dd[j * S + i] = Math.round(Math.max(0, Math.min(1, densFn(x, z))) * 255); }
  const hTex = new THREE.DataTexture(hd, S, S, THREE.RedFormat, THREE.FloatType); hTex.needsUpdate = true; hTex.userData.perLevel = true;
  const dTex = new THREE.DataTexture(dd, S, S, THREE.RedFormat, THREE.UnsignedByteType); dTex.magFilter = THREE.LinearFilter; dTex.minFilter = THREE.LinearFilter; dTex.needsUpdate = true; dTex.userData.perLevel = true;
  // clump of 3 bent blades
  const pos = [], uv = [], idx = [], rr = mulberry(77);
  for (let b = 0; b < 3; b++) { const a = b / 3 * Math.PI + rr() * 0.6, ox = (rr() - 0.5) * 0.12, oz = (rr() - 0.5) * 0.12, ca = Math.cos(a), sa = Math.sin(a), lean = 0.12 + rr() * 0.22, base = pos.length / 3;
    const lv = [[0, 0.05], [0.4, 0.04], [0.75, 0.022]];
    for (const [hh, w] of lv) { const bz = hh * hh * lean; pos.push(ox - ca * w / 2 + sa * bz, hh, oz + sa * w / 2 + ca * bz, ox + ca * w / 2 + sa * bz, hh, oz - sa * w / 2 + ca * bz); uv.push(0, hh, 1, hh); }
    pos.push(ox + sa * lean * 1.1, 1, oz + ca * lean * 1.1); uv.push(0.5, 1);
    for (let i = 0; i < 2; i++) { const q = base + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } idx.push(base + 4, base + 5, base + 6); }
  // the carpet lies in 6 x 6 squares: only those in front of the camera are drawn, and the farther ones with fewer blades
  const K = 6, sq = R * 2 / K, per = Math.round(count / (K * K)), r = mulberry(91), base = { position: new THREE.Float32BufferAttribute(pos, 3), uv: new THREE.Float32BufferAttribute(uv, 2), normal: new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3) }, index = new THREE.Uint16BufferAttribute(idx, 1), squares = [];
  for (let c = 0; c < K * K; c++) { const x0 = -R + (c % K) * sq, z0 = -R + Math.floor(c / K) * sq, off = new Float32Array(per * 4); for (let i = 0; i < per; i++) { off[i * 4] = x0 + r() * sq; off[i * 4 + 1] = z0 + r() * sq; off[i * 4 + 2] = r(); off[i * 4 + 3] = r(); } const g = new THREE.InstancedBufferGeometry(); for (const k in base) g.setAttribute(k, base[k]); g.setIndex(index); g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = per; squares.push({ g, x: x0 + sq / 2, z: z0 + sq / 2 }); }
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide });
  const U = { uCam: { value: new THREE.Vector3() }, uH: { value: hTex }, uD: { value: dTex }, uB: { value: new THREE.Vector4(T.x0, T.z0, T.size, S) }, uR: { value: R }, uC1: { value: new THREE.Color(opts.c1 || '#3f5d22') }, uC2: { value: new THREE.Color(opts.c2 || '#8aa04a') }, uDry: { value: new THREE.Color('#b5a866') } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); sh.uniforms.uWind = WIND;
    sh.vertexShader = `attribute vec4 aOff; uniform vec3 uCam; uniform sampler2D uH, uD; uniform vec4 uB; uniform float uR, uWind; uniform vec3 uC1, uC2, uDry; varying float vGH; varying vec3 vGC;
      float gH(vec2 p){ vec2 t = (p - uB.xy) / uB.z * uB.w - 0.5; ivec2 i = ivec2(floor(t)); vec2 f = fract(t); int m = int(uB.w) - 1;
        float a = texelFetch(uH, clamp(i, ivec2(0), ivec2(m)), 0).r, b = texelFetch(uH, clamp(i + ivec2(1, 0), ivec2(0), ivec2(m)), 0).r, c = texelFetch(uH, clamp(i + ivec2(0, 1), ivec2(0), ivec2(m)), 0).r, d = texelFetch(uH, clamp(i + ivec2(1, 1), ivec2(0), ivec2(m)), 0).r;
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
      ` + sh.vertexShader.replace('#include <begin_vertex>', `
      float span = uR * 2.0; vec2 wp = aOff.xy + floor((uCam.xz - aOff.xy) / span + 0.5) * span;
      vec2 dUV = (wp - uB.xy) / uB.z; float dens = texture2D(uD, dUV).r; float dist = length(wp - uCam.xz);
      float keep = step(aOff.z, dens) * smoothstep(uR, uR * 0.72, dist);
      float hgt = (0.2 + aOff.w * 0.3) * keep * (0.55 + dens * 0.5);
      float ang = aOff.w * 6.2831; float cs = cos(ang), sn = sin(ang);
      vec3 transformed = vec3(position.x * cs - position.z * sn, position.y, position.x * sn + position.z * cs) * vec3(1.0, hgt, 1.0);
      float bend = uv.y * uv.y; vec2 wv = vec2(sin(uWind * 1.9 + wp.x * 0.55 + wp.y * 0.35) * 0.8 + sin(uWind * 4.7 + wp.x * 2.3 + wp.y) * 0.25, cos(uWind * 1.4 + wp.y * 0.5) * 0.45);
      transformed.xz += wv * bend * 0.07 * keep;
      transformed += vec3(wp.x, gH(wp) - 0.02, wp.y);
      vGH = uv.y; float tn = fract(sin(dot(floor(wp * 0.35), vec2(12.9898, 78.233))) * 43758.5453);
      vGC = mix(uC1, uC2, 0.35 + aOff.w * 0.45 + tn * 0.2); vGC = mix(vGC, uDry, step(0.93, aOff.z * 0.5 + tn * 0.5) * 0.6);
      `).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.0);');
    sh.fragmentShader = 'varying float vGH; varying vec3 vGC;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vGC * mix(0.5, 1.1, vGH);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
  };
  mat.customProgramCacheKey = () => 'grassCarpet';
  weatherize(mat);
  const G = new THREE.Group(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere(new THREE.Vector3(), Math.hypot(sq * 0.71, 3) + 2.4), span = R * 2; G.userData.noBatch = G.userData.noCull = true;
  for (const q of squares) { const m = q.m = new THREE.Mesh(q.g, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.userData.noBatch = true; m.renderOrder = 1; G.add(m); }
  G.userData.follow = (cam, all) => { const c = cam.position; U.uCam.value.copy(c); if (cam.projectionMatrix) fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()));
    // (a square on the seam, where the carpet wraps round the camera, lies partly on the one side and partly on the other)
    for (const q of squares) { const wx = q.x + Math.floor((c.x - q.x) / span + 0.5) * span, wz = q.z + Math.floor((c.z - q.z) / span + 0.5) * span, ex = Math.abs(c.x - wx) > R - sq / 2, ez = Math.abs(c.z - wz) > R - sq / 2, sx = wx + Math.sign(c.x - wx) * span, sz = wz + Math.sign(c.z - wz) * span; let see = false, d = 1e9;
      for (const [x, z] of ex && ez ? [[wx, wz], [sx, wz], [wx, sz], [sx, sz]] : ex ? [[wx, wz], [sx, wz]] : ez ? [[wx, wz], [wx, sz]] : [[wx, wz]]) { const l = Math.hypot(Math.max(0, Math.abs(c.x - x) - sq / 2), Math.max(0, Math.abs(c.z - z) - sq / 2)); if (l > R) continue; sp.center.set(x, T.at(x, z), z); if (all || !cam.projectionMatrix || fr.intersectsSphere(sp)) { see = true; d = Math.min(d, l); } }
      q.m.visible = see; if (see) q.g.instanceCount = Math.round(per * Math.max(0.42, Math.min(1, 1.1 - d / R * 0.85))); } };
  return G;
}

/* ---------------- textures for trees ---------------- */
function bleed(c) { // canvas -> DataTexture with colour spread into transparent pixels (no dark edges)
  const w = c.width, h = c.height, im = c.getContext('2d').getImageData(0, 0, w, h), d = im.data, out = new Uint8Array(d.length);
  let sr = 0, sg = 0, sb = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; n++; } const avg = n ? [sr / n, sg / n, sb / n] : [80, 110, 50];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = ((h - 1 - y) * w + x) * 4; if (d[i + 3] > 8) { out[j] = d[i]; out[j + 1] = d[i + 1]; out[j + 2] = d[i + 2]; } else { out[j] = avg[0]; out[j + 1] = avg[1]; out[j + 2] = avg[2]; } out[j + 3] = d[i + 3]; }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
function ctex(w, h, draw, opts = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: !!opts.alpha }); draw(g, w, h); if (opts.alpha) return bleed(c); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const TT = {};
function leafCardTex(kind) {
  const key = 'leaf' + kind; if (TT[key]) return TT[key];
  const birch = kind === 1;
  return (TT[key] = ctex(256, 256, (g, w, h) => {
    const r = mulberry(kind * 31 + 5); g.clearRect(0, 0, w, h);
    // twigs
    g.strokeStyle = '#4a3a28'; g.lineCap = 'round';
    for (let i = 0; i < 5; i++) { g.lineWidth = 2.2 - i * 0.3; g.beginPath(); const sx = w / 2 + (r() - 0.5) * 40, sy = h - 4; g.moveTo(sx, sy); g.quadraticCurveTo(sx + (r() - 0.5) * 120, h * 0.5, w * (0.2 + r() * 0.6), h * (0.08 + r() * 0.3)); g.stroke(); }
    // leaves in a rough ball
    const N = birch ? 700 : 620;
    for (let i = 0; i < N; i++) {
      const a = r() * 6.283, d = Math.pow(r(), 0.4) * 0.47, x = w / 2 + Math.cos(a) * d * w, y = h * 0.48 + Math.sin(a) * d * h * 0.92;
      const s = (birch ? 7 : 10) + r() * 7, rot = r() * 6.283, lit = 0.55 + r() * 0.45 + (0.5 - y / h) * 0.3;
      const base = birch ? [118, 158, 52] : [74, 112, 40]; const col = base.map((v, k) => Math.min(255, Math.round(v * lit + (k === 0 ? r() * 18 : 0))));
      g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.62, -s * 0.2, 0, s); g.quadraticCurveTo(-s * 0.62, -s * 0.2, 0, -s); g.fill();
      g.strokeStyle = 'rgba(30,45,20,.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -s * 0.9); g.lineTo(0, s * 0.9); g.stroke(); g.restore();
    }
  }, { alpha: true }));
}
function needleTex() {
  if (TT.needle) return TT.needle;
  return (TT.needle = ctex(256, 128, (g, w, h) => {
    const r = mulberry(17); g.clearRect(0, 0, w, h); g.lineCap = 'round';
    // main twig along x, side twigs, needles everywhere
    const twig = (x0, y0, x1, y1, n, len) => { g.strokeStyle = '#4b3a26'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); for (let i = 0; i < n; i++) { const t = r(), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; for (const s of [-1, 1]) { const a = Math.atan2(y1 - y0, x1 - x0) + s * (0.9 + r() * 0.5), l = len * (0.6 + r() * 0.5) * (1 - t * 0.4); const v = 0.6 + r() * 0.4; g.strokeStyle = `rgb(${Math.round(38 * v + 10)},${Math.round(78 * v + 12)},${Math.round(44 * v + 8)})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } } };
    twig(4, h / 2, w - 6, h / 2, 260, 26);
    for (let i = 0; i < 7; i++) { const x = 30 + i * 30 + r() * 10, s = i % 2 ? 1 : -1; twig(x, h / 2, x + 30 + r() * 20, h / 2 + s * (28 + r() * 16), 70, 15); }
  }, { alpha: true }));
}
function barkTex(kind) {
  const key = 'bark' + kind; if (TT[key]) return TT[key];
  return (TT[key] = ctex(128, 256, (g, w, h) => {
    const r = mulberry(kind * 13 + 3), birch = kind === 1;
    g.fillStyle = birch ? '#d9d6cc' : kind === 2 ? '#6b4a33' : '#5a4636'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < (birch ? 60 : 140); i++) { const x = r() * w, y = r() * h, l = birch ? 3 + r() * 6 : 20 + r() * 60, v = birch ? 30 + r() * 40 : 30 + r() * 60; g.fillStyle = birch ? `rgba(${v},${v},${v},.85)` : `rgba(${v},${v * 0.8},${v * 0.6},.45)`; if (birch) g.fillRect(x, y, 6 + r() * 14, l * 0.4); else g.fillRect(x, y, 2 + r() * 4, l); }
    const im = g.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0);
  }, { repeat: true }));
}

/* ---------------- felled trees and mined-out rocks ----------------
   Trees and rocks are merged into big static meshes, so they can't be removed one by one. Instead every vertex
   carries its tree's id and base point, and a small float texture holds each tree's state: when it was felled
   (it tips over, sinks and vanishes), when it started to regrow (it grows back), and a hit time (it shakes). */
const FW = 128, FH = 64;
export const FELL = { tex: new THREE.DataTexture(new Float32Array(FW * FH * 4), FW, FH, THREE.RGBAFormat, THREE.FloatType), t: { value: 0 }, hit: { value: new THREE.Vector4(0, 0, -99, 0) } };
FELL.tex.magFilter = FELL.tex.minFilter = THREE.NearestFilter; FELL.tex.needsUpdate = true; FELL.u = { value: FELL.tex };
const fd = FELL.tex.image.data;
export function fellReset() { fd.fill(0); FELL.tex.needsUpdate = true; FELL.hit.value.set(0, 0, -99, 0); }
// id: 1-based tree/rock id; angle: fall direction; rock: crumble instead of tipping over
export function fellSet(id, now, angle, rock, instant) { const k = (id - 1) * 4; fd[k] = instant ? now - 60 : now; fd[k + 1] = angle; fd[k + 2] = 0; fd[k + 3] = rock ? 1 : 0; FELL.tex.needsUpdate = true; }
export function fellGrow(id, now) { const k = (id - 1) * 4; fd[k] = 0; fd[k + 2] = now; FELL.tex.needsUpdate = true; }
export function fellHit(id, now) { FELL.hit.value.set(0, 0, now, id); }
const FELL_DECL = 'uniform sampler2D uFellTex; uniform float uFT; uniform vec4 uHit; attribute float tid; attribute vec3 tbase;\n';
const FELL_CODE = `
  if (tid > 0.5) {
    int fid = int(tid + 0.5) - 1; vec4 f = texelFetch(uFellTex, ivec2(fid % ${FW}, fid / ${FW}), 0); vec3 fp = transformed - tbase;
    if (abs(uHit.w - tid) < 0.5) { float ht = uFT - uHit.z; if (ht < 0.9) { float hk = sin(ht * 36.0) * exp(-ht * 5.0) * 0.045 * max(0.0, fp.y); fp.x += hk * cos(tid * 1.7); fp.z += hk * sin(tid * 1.7); } }
    if (f.r > 0.0) {
      float ft = uFT - f.r;
      if (f.a > 0.5) { float fs = clamp(1.0 - ft * 1.3, 0.0, 1.0); fp *= fs; fp.y -= (1.0 - fs) * 0.4; }
      else {
        float fa = clamp(ft * ft * 1.15, 0.0, 1.5); vec2 fdir = vec2(cos(f.g), sin(f.g));
        float fv = dot(fp.xz, fdir), fu = fp.y; vec2 fw = fp.xz - fdir * fv; float ca = cos(fa), sa = sin(fa);
        float fv2 = fv * ca + fu * sa, fu2 = fu * ca - fv * sa; fp = vec3(fw.x + fdir.x * fv2, fu2, fw.y + fdir.y * fv2);
        float sk = clamp((ft - 2.4) * 0.7, 0.0, 1.0); fp.y -= sk * 1.4; fp *= 1.0 - sk;
      }
    }
    if (f.b > 0.0) { float fg = clamp((uFT - f.b) / 2.5, 0.0, 1.0); fp *= fg * fg * (3.0 - 2.0 * fg); }
    transformed = tbase + fp;
  }`;
function fellShader(sh) { sh.uniforms.uFellTex = FELL.u; sh.uniforms.uFT = FELL.t; sh.uniforms.uHit = FELL.hit; sh.vertexShader = FELL_DECL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + FELL_CODE); }
// shadows have to fall with the trees too
function fellDepth(mat) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.alphaTest ? mat.map : null, alphaTest: mat.alphaTest, side: mat.side });
  d.onBeforeCompile = fellShader; d.customProgramCacheKey = () => 'fellDepth' + (mat.alphaTest ? 'a' : ''); mat.userData.fellDepth = d; return mat;
}
// give one placed tree/rock its id and base point (called before the static batching merges it)
export function tagFell(obj, id, x, y, z) {
  obj.traverse(o => { if (!o.isMesh || o.userData.noBatch) return; const g = o.geometry.clone(), n = g.attributes.position.count, t = new Float32Array(n).fill(id), b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { b[i * 3] = x; b[i * 3 + 1] = y; b[i * 3 + 2] = z; } g.setAttribute('tid', new THREE.BufferAttribute(t, 1)); g.setAttribute('tbase', new THREE.BufferAttribute(b, 3)); o.geometry = g; if (o.material.userData.fellDepth) o.customDepthMaterial = o.material.userData.fellDepth; });
}

/* ---------------- materials (shared) ---------------- */
const MAT = {};
function foliageMat(kind) {
  const key = 'fol' + kind; if (MAT[key]) return MAT[key];
  const m = new THREE.MeshStandardMaterial({ map: kind === 'pine' ? needleTex() : leafCardTex(kind === 'birch' ? 1 : 0), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.82, metalness: 0, vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uWind = WIND;
    sh.vertexShader = 'uniform float uWind; attribute float sway;\n' + FELL_DECL + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 wq = modelMatrix * vec4(transformed, 1.0); float k = sway;
        transformed.x += (sin(uWind * 1.3 + wq.x * 0.3 + wq.z * 0.2) * 0.7 + sin(uWind * 4.1 + wq.y * 1.7 + wq.x) * 0.3) * 0.09 * k;
        transformed.z += (cos(uWind * 1.1 + wq.x * 0.2 - wq.z * 0.3) * 0.7 + cos(uWind * 3.7 + wq.y * 1.3 + wq.z) * 0.3) * 0.07 * k; }` + FELL_CODE);
    sh.uniforms.uFellTex = FELL.u; sh.uniforms.uFT = FELL.t; sh.uniforms.uHit = FELL.hit;
    // light that passes through leaves: back-lit cards glow a little
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * 0.05;\n { vec3 am = ambientLightColor;\n #if NUM_HEMI_LIGHTS > 0\n am += mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, .8);\n #endif\n reflectedLight.indirectDiffuse += diffuseColor.rgb * am * RECIPROCAL_PI * .95;\n #if NUM_DIR_LIGHTS > 0\n float thr = pow(saturate(dot(-geometryViewDir, directionalLights[0].direction)), 2.); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.2, 1.25, .5) * directionalLights[0].color * RECIPROCAL_PI * (.16 + .42 * thr);\n #endif\n }');
  };
  m.customProgramCacheKey = () => 'foliage' + kind;
  m.shadowSide = THREE.DoubleSide;
  return (MAT[key] = fellDepth(weatherize(m)));
}
function barkMat(kind) { const key = 'barkm' + kind; if (MAT[key]) return MAT[key]; const m = new THREE.MeshStandardMaterial({ map: barkTex(kind), roughness: 0.95, metalness: 0 }); m.onBeforeCompile = fellShader; m.customProgramCacheKey = () => 'barkFell'; return (MAT[key] = fellDepth(weatherize(m))); }
export function rockMat() { if (MAT.rock) return MAT.rock; const m = new THREE.MeshStandardMaterial({ map: layerTex(2), normalMap: layerTex(2, true), normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.88, metalness: 0, vertexColors: true }); m.onBeforeCompile = fellShader; m.customProgramCacheKey = () => 'rockFell'; return (MAT.rock = fellDepth(weatherize(m))); }

/* ---------------- geometry builders ---------------- */
// tapered, slightly bent tube from a to b
function limb(a, b, r0, r1, seg, out, bendSeed = 0) {
  const dir = new V3().subVectors(b, a), L = dir.length(); dir.normalize();
  const up = Math.abs(dir.y) > 0.9 ? new V3(1, 0, 0) : new V3(0, 1, 0), X = new V3().crossVectors(up, dir).normalize(), Y = new V3().crossVectors(dir, X);
  const rings = Math.max(2, Math.ceil(L / 0.9)), base = out.pos.length / 3;
  for (let i = 0; i <= rings; i++) { const t = i / rings, rr = r0 + (r1 - r0) * t, c = new V3().copy(a).addScaledVector(dir, L * t), wob = Math.sin(t * 3 + bendSeed) * 0.05 * L * t;
    c.addScaledVector(X, wob);
    for (let s = 0; s <= seg; s++) { const ang = s / seg * Math.PI * 2, nx = Math.cos(ang), ny = Math.sin(ang); const n = new V3().addScaledVector(X, nx).addScaledVector(Y, ny); const p = c.clone().addScaledVector(n, rr); out.pos.push(p.x, p.y, p.z); out.nrm.push(n.x, n.y, n.z); out.uv.push(s / seg * Math.max(1, Math.round(rr * 12)), t * L * 0.6); } }
  for (let i = 0; i < rings; i++) for (let s = 0; s < seg; s++) { const q = base + i * (seg + 1) + s, w = seg + 1; out.idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
}
function geoFrom(o, extra) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); if (o.col && o.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3)); if (o.sway && o.sway.length) g.setAttribute('sway', new THREE.Float32BufferAttribute(o.sway, 1)); g.setIndex(o.idx); return g; }
// one leaf card: a quad facing a random direction, normals bent outwards from the crown centre for soft volume shading
function card(out, c, size, crown, r, opts = {}) {
  const yaw = r() * 6.283, pitch = (r() - 0.5) * 1.2, roll = r() * 6.283, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll)), hs = size / 2, base = out.pos.length / 3;
  const corners = [[-hs, -hs, 0, 0], [hs, -hs, 1, 0], [hs, hs, 1, 1], [-hs, hs, 0, 1]];
  for (const [x, y, u, v] of corners) {
    const p = new V3(x, y, 0).applyQuaternion(q).add(c); out.pos.push(p.x, p.y, p.z);
    const n = new V3().subVectors(p, crown).multiply(new V3(1, 0.8, 1)).normalize().lerp(new V3(0, 1, 0), 0.25).normalize(); out.nrm.push(n.x, n.y, n.z); out.uv.push(u, v);
    const ao = opts.ao ? opts.ao(p) : 1; out.col.push(ao, ao, ao); out.sway.push(opts.sway ? opts.sway(p) : 1);
  }
  out.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
const newBuf = () => ({ pos: [], nrm: [], uv: [], idx: [], col: [], sway: [] });
// broadleaf tree (oak/beech feel), height ~8-11 m at scale 1
function broadleafGeo(seed, birch) {
  const r = mulberry(seed * 977 + 13), bark = newBuf(), leaf = newBuf();
  const H = birch ? 9 + r() * 2 : 6.5 + r() * 2, lean = new V3((r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6);
  const top = new V3(lean.x, H * 0.62, lean.z), trunkR = birch ? 0.17 : 0.3;
  limb(new V3(0, -0.3, 0), top, trunkR * 1.25, trunkR * 0.55, 8, bark, seed);
  const crownC = new V3(lean.x, H * (birch ? 0.7 : 0.68), lean.z), CR = birch ? 2.1 : 3.1, CH = birch ? 3.4 : 2.6;
  const ends = [];
  const nb = birch ? 5 : 6 + Math.floor(r() * 3);
  for (let i = 0; i < nb; i++) {
    const a = i / nb * 6.283 + r() * 0.6, h0 = H * (0.38 + r() * 0.26), from = new V3(lean.x * h0 / top.y, h0, lean.z * h0 / top.y);
    const len = CR * (0.75 + r() * 0.45), to = new V3(from.x + Math.cos(a) * len, from.y + len * (birch ? 0.9 : 0.55) + r() * 0.8, from.z + Math.sin(a) * len);
    limb(from, to, trunkR * 0.42, trunkR * 0.12, 5, bark, seed + i); ends.push(to);
    const mid = from.clone().lerp(to, 0.55); ends.push(new V3(mid.x + (r() - 0.5) * 1.2, mid.y + 0.6 + r() * 0.6, mid.z + (r() - 0.5) * 1.2));
  }
  ends.push(new V3(top.x, H * 0.9, top.z));
  const aoF = p => 0.38 + 0.62 * sst(crownC.y - CH * 0.9, crownC.y + CH * 0.8, p.y) * (0.75 + 0.25 * Math.min(1, p.distanceTo(crownC) / CR));
  const swayF = p => 0.35 + Math.min(1, p.distanceTo(crownC) / CR) * 0.9;
  const nCards = birch ? 46 : 64;
  for (let i = 0; i < nCards; i++) {
    let c; if (i < ends.length * 3) { const e = ends[i % ends.length]; c = new V3(e.x + (r() - 0.5) * 1.6, e.y + (r() - 0.5) * 1.2, e.z + (r() - 0.5) * 1.6); }
    else { const a = r() * 6.283, d = Math.sqrt(r()), y = (r() - 0.35) * CH; c = new V3(crownC.x + Math.cos(a) * d * CR, crownC.y + y, crownC.z + Math.sin(a) * d * CR); }
    card(leaf, c, (birch ? 1.5 : 2.1) + r() * 0.8, crownC, r, { ao: aoF, sway: swayF });
  }
  return { bark: geoFrom(bark), leaf: geoFrom(leaf), h: H };
}
// conifer: tall trunk, drooping branch cards in whorls
function pineGeo(seed) {
  const r = mulberry(seed * 541 + 7), bark = newBuf(), leaf = newBuf();
  const H = 10 + r() * 4, R0 = 2.6 + r() * 0.6;
  limb(new V3(0, -0.3, 0), new V3(0, H, 0), 0.32, 0.05, 7, bark, seed);
  const crownC = new V3(0, H * 0.45, 0);
  for (let y = 1.6 + r() * 0.4; y < H - 0.3; y += 0.5 + r() * 0.15) {
    const t = (y - 1.4) / (H - 1.4), len = R0 * (1 - t) * 0.92 + 0.35, nw = 5 + Math.floor((1 - t) * 3), a0 = r() * 6.283;
    for (let k = 0; k < nw; k++) {
      const a = a0 + k / nw * 6.283 + (r() - 0.5) * 0.4, ca = Math.cos(a), sa = Math.sin(a), droop = 0.35 + (1 - t) * 0.35, w = 0.55 + len * 0.28;
      // quad from the trunk outwards, drooping at the tip; a second quad crossed for volume
      for (const tilt of [0, 1.35]) {
        const base = leaf.pos.length / 3, px = -sa * Math.cos(tilt), py = Math.sin(tilt), pz = ca * Math.cos(tilt);
        const P0 = new V3(0, y + 0.05, 0), P1 = new V3(ca * len, y - droop * len * 0.55, sa * len);
        const pts = [[P0, -1, 0], [P0, 1, 1], [P1, 1, 1], [P1, -1, 0]];
        const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
        pts.forEach(([P, s], i) => { const p = new V3(P.x + px * w * 0.5 * s, P.y + py * w * 0.5 * s * 0.6, P.z + pz * w * 0.5 * s); leaf.pos.push(p.x, p.y, p.z); const n = new V3(ca, 0.9, sa).normalize(); leaf.nrm.push(n.x, n.y, n.z); leaf.uv.push(uvs[i][0], uvs[i][1]); const ao = 0.4 + 0.6 * (i >= 2 ? 1 : 0.55) * (0.7 + t * 0.3); leaf.col.push(ao, ao, ao); leaf.sway.push(i >= 2 ? 0.4 + (1 - t) * 0.3 + t : 0.05); });
        leaf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  }
  // the tip
  for (let i = 0; i < 3; i++) card(leaf, new V3(0, H - 0.4 + i * 0.25, 0), 0.9, crownC, r, { sway: () => 1 });
  return { bark: geoFrom(bark), leaf: geoFrom(leaf), h: H };
}
function deadTreeGeo(seed) {
  const r = mulberry(seed * 313 + 1), bark = newBuf(), H = 5 + r() * 3;
  limb(new V3(0, -0.3, 0), new V3((r() - 0.5) * 0.8, H, (r() - 0.5) * 0.8), 0.28, 0.06, 7, bark, seed);
  for (let i = 0; i < 5; i++) { const a = r() * 6.283, h0 = H * (0.35 + r() * 0.5), L = 1.2 + r() * 1.8; limb(new V3(0, h0, 0), new V3(Math.cos(a) * L, h0 + L * 0.6, Math.sin(a) * L), 0.1, 0.02, 5, bark, seed + i); }
  return { bark: geoFrom(bark), leaf: null, h: H };
}
function bushGeo(seed, berries) {
  const r = mulberry(seed * 71 + 9), leaf = newBuf(), c = new V3(0, 0.55, 0);
  for (let i = 0; i < 16; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.8; card(leaf, new V3(Math.cos(a) * d, 0.35 + r() * 0.6, Math.sin(a) * d), 0.9 + r() * 0.5, c, r, { ao: p => 0.45 + 0.55 * sst(0, 1.2, p.y), sway: p => p.y * 0.6 }); }
  const out = { leaf: geoFrom(leaf) };
  if (berries) { const bs = []; for (let i = 0; i < 18; i++) { const a = r() * 6.283, d = 0.35 + r() * 0.45, y = 0.35 + r() * 0.6, s = new THREE.SphereGeometry(0.055, 6, 4); s.translate(Math.cos(a) * d, y, Math.sin(a) * d); bs.push(s); } out.berry = mergeGeo(bs); }
  return out;
}
function mergeGeo(list) { // tiny merge for same-attribute geometries (non-indexed safe)
  let n = 0, ni = 0; for (const g of list) { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = []; let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nrm.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); if (g.index) for (const i of g.index.array) idx.push(i + o); else for (let i = 0; i < g.attributes.position.count; i++) idx.push(i + o); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setIndex(idx); return m;
}
// realistic boulder: a noisy squashed sphere with world-ish uvs and dark crevices
export function boulderGeo(seed, w = 1, h = 0.7, d = 0.9) {
  const r = mulberry(seed * 59 + 3); let g = new THREE.IcosahedronGeometry(1, 3); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position, col = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2);
  const o1 = r() * 50, o2 = r() * 50;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = h2f(x * 1.6 + o1, z * 1.6 + y * 1.3 + o2) * 0.55 + h2f(x * 4.1 + o2, y * 4.1 + z * 2 + o1) * 0.2; const k = 0.78 + n * 0.5; x *= k * w; y = y * k * h; z *= k * d; if (y < -0.25 * h) y = -0.25 * h + (y + 0.25 * h) * 0.25; p.setXYZ(i, x, y, z); const ao = 0.55 + n * 0.6; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = Math.min(1, ao); uv[i * 2] = x * 0.6 + z * 0.4; uv[i * 2 + 1] = y * 0.7 + (x - z) * 0.2; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

/* ---------------- shared variants + mesh factories ---------------- */
const KIT = {};
function kit(key, make) { return KIT[key] || (KIT[key] = make()); }
function treeParts(geo, barkKind, folKind, s, yaw) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(geo.bark, barkMat(barkKind)); b.castShadow = true; b.receiveShadow = true; g.add(b);
  if (geo.leaf) { const l = new THREE.Mesh(geo.leaf, foliageMat(folKind)); l.castShadow = true; l.receiveShadow = true; g.add(l); }
  if (geo.berry) { const m = new THREE.Mesh(geo.berry, kit('berryMat', () => new THREE.MeshStandardMaterial({ color: '#8e1530', roughness: 0.35, emissive: '#2a0008' }))); m.castShadow = false; g.add(m); g.userData.berries = m; }
  g.scale.setScalar(s); g.rotation.y = yaw; return g;
}
export function realTree(seed, s = 1, kind = 'oak') {
  const v = Math.abs(seed) % 4;
  if (kind === 'pine') return treeParts(kit('pine' + v, () => pineGeo(v + 1)), 2, 'pine', s, seed * 1.7);
  if (kind === 'birch') return treeParts(kit('birch' + v, () => broadleafGeo(v + 11, true)), 1, 'birch', s, seed * 1.3);
  if (kind === 'dead') return treeParts(kit('dead' + (v % 2), () => deadTreeGeo(v + 3)), 2, null, s, seed * 2.1);
  return treeParts(kit('oak' + v, () => broadleafGeo(v + 1, false)), 0, 'oak', s, seed * 0.9);
}
export function realBush(seed, s = 1, berries = false) {
  const v = Math.abs(seed) % 3;
  const geo = kit('bush' + v + (berries ? 'b' : ''), () => bushGeo(v + 1, berries));
  const g = new THREE.Group(); const l = new THREE.Mesh(geo.leaf, foliageMat('oak')); l.castShadow = true; l.receiveShadow = true; g.add(l);
  if (geo.berry) { const m = new THREE.Mesh(geo.berry, kit('berryMat', () => new THREE.MeshStandardMaterial({ color: '#8e1530', roughness: 0.35, emissive: '#2a0008' }))); m.userData.noBatch = true; g.add(m); g.userData.berries = m; }
  g.scale.setScalar(s); g.rotation.y = seed * 2.3; return g;
}
export function realRock(seed, s = 1, flat = false) {
  const v = Math.abs(seed) % 5, geo = kit('rock' + v + (flat ? 'f' : ''), () => boulderGeo(v + 1, 1, flat ? 0.45 : 0.75, 0.9));
  const m = new THREE.Mesh(geo, rockMat()); m.scale.setScalar(s); m.rotation.y = seed * 1.9; m.castShadow = true; m.receiveShadow = true; return m;
}

/* ---------------- survival props: berries, campfire, deer ---------------- */
export function berryGeo() { return kit('berryGeo', () => { const r = mulberry(4), bs = []; for (let i = 0; i < 16; i++) { const a = r() * 6.283, d = 0.32 + r() * 0.42, y = 0.32 + r() * 0.62, s = new THREE.SphereGeometry(0.06, 6, 4); s.translate(Math.cos(a) * d, y, Math.sin(a) * d); bs.push(s); } return mergeGeo(bs); }); }
export function berryMat() { return kit('berryMat2', () => new THREE.MeshStandardMaterial({ color: '#9a1736', roughness: 0.3, emissive: '#2a0008' })); }
export function campfireMesh() {
  const g = new THREE.Group();
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, m = realRock(k + 3, 0.34, true); m.position.set(Math.cos(a) * 0.62, 0.04, Math.sin(a) * 0.62); g.add(m); }
  const wood = barkMat(0);
  for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.3, l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.95, 7), wood); l.position.set(Math.cos(a) * 0.2, 0.28, Math.sin(a) * 0.2); l.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); l.castShadow = true; g.add(l); }
  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: '#ff6a1a', toneMapped: false })); ember.rotation.x = -Math.PI / 2; ember.position.y = 0.06; g.add(ember);
  const fm = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const flame = new THREE.Group(); flame.position.y = 0.15; g.add(flame);
  for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.16 + k * 0.03, 0.75 - k * 0.1, 8, 1, true), fm); f.position.set((k % 2 ? 0.08 : -0.06), 0.36, (k > 1 ? 0.07 : -0.05)); flame.add(f); }
  g.userData = { flame, noBatch: true }; return g;
}
export function deerMesh(buck) {
  const g = new THREE.Group(), fur = kit('deerFur', () => new THREE.MeshStandardMaterial({ color: '#8b5e3a', roughness: 0.95 })), belly = kit('deerBelly', () => new THREE.MeshStandardMaterial({ color: '#d8c3a5', roughness: 0.95 })), dark = kit('deerDark', () => new THREE.MeshStandardMaterial({ color: '#2b211b', roughness: 0.7 })), horn = kit('deerHorn', () => new THREE.MeshStandardMaterial({ color: '#cbb592', roughness: 0.6 }));
  const M = (geo, mat, x, y, z, p = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
  const body = M(new THREE.SphereGeometry(0.5, 14, 10), fur, 0, 1.0, 0); body.scale.set(0.62, 0.66, 1.45);
  M(new THREE.SphereGeometry(0.42, 10, 8), belly, 0, 0.9, 0).scale.set(0.6, 0.5, 1.3);
  M(new THREE.SphereGeometry(0.1, 8, 6), belly, 0, 1.12, -0.7);
  const legs = [];
  for (const [x, z] of [[-0.17, 0.48], [0.17, 0.48], [-0.17, -0.5], [0.17, -0.5]]) { const piv = new THREE.Group(); piv.position.set(x, 0.92, z); g.add(piv); M(new THREE.CylinderGeometry(0.065, 0.045, 0.62, 7), fur, 0, -0.3, 0, piv); const lo = new THREE.Group(); lo.position.y = -0.58; piv.add(lo); M(new THREE.CylinderGeometry(0.04, 0.035, 0.36, 6), fur, 0, -0.17, 0, lo); M(new THREE.CylinderGeometry(0.045, 0.05, 0.07, 6), dark, 0, -0.35, 0, lo); legs.push({ piv, lo }); }
  const neck = new THREE.Group(); neck.position.set(0, 1.18, 0.55); g.add(neck);
  const nk = M(new THREE.CylinderGeometry(0.11, 0.16, 0.6, 9), fur, 0, 0.22, 0.08, neck); nk.rotation.x = 0.55;
  const head = new THREE.Group(); head.position.set(0, 0.5, 0.22); neck.add(head);
  M(new THREE.SphereGeometry(0.13, 10, 8), fur, 0, 0, 0, head).scale.set(0.9, 0.95, 1.5); M(new THREE.SphereGeometry(0.06, 8, 6), dark, 0, -0.03, 0.2, head);
  for (const s of [-1, 1]) { const e = M(new THREE.ConeGeometry(0.05, 0.18, 6), fur, s * 0.1, 0.12, -0.06, head); e.rotation.z = -s * 0.9; e.scale.z = 0.4; M(new THREE.SphereGeometry(0.022, 6, 4), dark, s * 0.075, 0.04, 0.1, head); }
  if (buck) for (const s of [-1, 1]) { const a = M(new THREE.CylinderGeometry(0.015, 0.025, 0.42, 5), horn, s * 0.07, 0.3, -0.04, head); a.rotation.set(-0.35, 0, -s * 0.45); for (let k = 0; k < 2; k++) { const t = M(new THREE.CylinderGeometry(0.01, 0.015, 0.18, 4), horn, s * (0.13 + k * 0.05), 0.36 + k * 0.1, 0.02, head); t.rotation.set(0.5, 0, -s * 0.2); } }
  g.userData = { legs, neck, head, noBatch: true }; return g;
}

/* ---------------- far forest ----------------
   Real trees are only drawn within a few hundred metres. Beyond that, one instanced low-poly stand-in per tree keeps
   the hills wooded; they fade in exactly where the real ones stop and hide felled trees too. */
export function farForest(trees, near = 300) {
  const g = new THREE.Group(), U = { uNear: { value: near } };
  const kinds = { oak: [], birch: [], pine: [] }; trees.forEach((t, i) => { if (kinds[t.kind]) kinds[t.kind].push([t, i + 1]); });
  const geos = {
    oak: (() => { const c = new THREE.IcosahedronGeometry(1, 1); c.scale(3.0, 2.3, 3.0); c.translate(0, 5.0, 0); const t = new THREE.CylinderGeometry(0.22, 0.32, 4.6, 5); t.translate(0, 2.3, 0); return [c, t]; })(),
    birch: (() => { const c = new THREE.IcosahedronGeometry(1, 1); c.scale(2.0, 3.3, 2.0); c.translate(0, 7.0, 0); const t = new THREE.CylinderGeometry(0.14, 0.2, 7, 5); t.translate(0, 3.5, 0); return [c, t]; })(),
    pine: (() => { const c = new THREE.ConeGeometry(2.7, 10.5, 7); c.translate(0, 6.6, 0); const t = new THREE.CylinderGeometry(0.2, 0.3, 2.2, 5); t.translate(0, 1.1, 0); return [c, t]; })()
  };
  const col = { oak: ['#3f5a24', '#4e6a2c', '#5a7232'], birch: ['#6f8a38', '#7f9a44', '#5f7a30'], pine: ['#2c4524', '#34502a', '#28401f'] }, trunk = { oak: '#4a3826', birch: '#cfc8b8', pine: '#4a3826' };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: false });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); sh.uniforms.uFellTex = FELL.u; sh.uniforms.uFT = FELL.t;
    sh.vertexShader = 'uniform sampler2D uFellTex; uniform float uFT; attribute float itid; varying float vFar;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { int fid = int(itid + 0.5) - 1; vec4 f = texelFetch(uFellTex, ivec2(fid % ${FW}, fid / ${FW}), 0); if (f.r > 0.0) transformed *= 0.0; }`).replace('#include <project_vertex>', '#include <project_vertex>\n vec4 fwp = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vFar = distance(fwp.xz, cameraPosition.xz);');
    sh.fragmentShader = 'uniform float uNear; varying float vFar;\n' + sh.fragmentShader.replace('void main() {', `void main() {
      float fk = smoothstep(uNear - 25.0, uNear + 15.0, vFar); if (fk < fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453)) discard;`);
  };
  mat.customProgramCacheKey = () => 'farForest';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3(), pos = new V3(), up = new V3(0, 1, 0), c = new THREE.Color(), r = mulberry(5);
  for (const k in kinds) {
    const list = kinds[k]; if (!list.length) continue;
    geos[k].forEach((geo, part) => {
      const ig = new THREE.InstancedBufferGeometry().copy(geo); const ids = new Float32Array(list.length);
      const im = new THREE.InstancedMesh(ig, mat, list.length);
      list.forEach(([t, id], i) => { pos.set(t.x, t.y - 0.15, t.z); q.setFromAxisAngle(up, r() * 6.28); sc.setScalar(t.s || 1); m4.compose(pos, q, sc); im.setMatrixAt(i, m4); ids[i] = id; c.set(part ? trunk[k] : col[k][Math.floor(r() * 3)]); im.setColorAt(i, c); });
      ig.setAttribute('itid', new THREE.InstancedBufferAttribute(ids, 1));
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false; im.userData.noBatch = true; g.add(im);
    });
  }
  g.userData.noBatch = true; g.userData.near = U.uNear; return g;
}
