// The rooms of the giant house open into one another (13.1): a little round-topped door in the wall, just big enough for you, and through it you look
// into the next room. It is no flat picture: a small room stands behind the hole, and the view moves as you walk past.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { canvasTex } from './kit.js';
import { fuse } from './gadgets.js';
import { HOUSE } from './housemap.js';
import { cardImage } from './picgate.js';
const PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, V3 = THREE.Vector3, XS = R.QueryFilterFlags.EXCLUDE_SENSORS;
let blank = null;

// what is behind the hole: a box as wide as a (to both sides), from lo to hi, d deep; the picture of the next room is its back wall
function behind(geo, id, a, lo, hi, d, E) {
  if (!blank) { blank = new THREE.DataTexture(new Uint8Array([96, 74, 58, 255]), 1, 1); blank.needsUpdate = true; blank.colorSpace = THREE.SRGBColorSpace; }
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(E, E, E), map: blank, fog: false, toneMapped: false });
  m.onBeforeCompile = s => {
    s.uniforms.uBox = { value: new THREE.Vector4(a, lo, hi, d) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying vec3 vLc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position; vLc = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying vec3 vLc; uniform vec4 uBox;').replace('#include <map_fragment>', `{
      vec3 dr = normalize(vLp - vLc); if (abs(dr.x) < 1e-4) dr.x = 1e-4; if (abs(dr.y) < 1e-4) dr.y = 1e-4; dr.z = min(dr.z, -1e-3);
      float tz = (-uBox.w - vLp.z) / dr.z, tx = ((dr.x > 0.0 ? uBox.x : -uBox.x) - vLp.x) / dr.x, ty = ((dr.y > 0.0 ? uBox.z : uBox.y) - vLp.y) / dr.y, t = min(tz, min(tx, ty));
      vec3 q = vLp + dr * t; vec2 uv = clamp(vec2(q.x / (2.0 * uBox.x) + 0.5, (q.y - uBox.y) / (uBox.z - uBox.y)), 0.004, 0.996); float k = clamp(-q.z / uBox.w, 0.0, 1.0);
      vec3 c = tz <= t + 1e-4 ? texture2D(map, uv).rgb : textureLod(map, uv, 5.0).rgb * mix(0.22, 0.92, k * k);
      vec2 e = vec2(uBox.x - abs(q.x), min(q.y - uBox.y, uBox.z - q.y)); if (tz <= t + 1e-4) c *= mix(0.72, 1.0, smoothstep(0.0, uBox.x * 0.22, min(e.x, e.y)));
      diffuseColor.rgb *= c;
    }`);
  };
  m.customProgramCacheKey = () => 'lookin'; const mesh = new THREE.Mesh(geo, m); mesh.userData.noBatch = true;
  const show = e => { if (e.tex) m.map = e.tex; }, big = cardImage(id, true), small = cardImage(id); for (const e of [small, big]) if (e.done) show(e); else e.wait.push(q => { if (q === big || m.map === blank) show(q); });
  return mesh;
}
// the outline of the hole: straight up to hs, then round
function hole(a, hs, n = 28) { const s = new THREE.Shape(); s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(a, hs); for (let i = 1; i <= n; i++) { const q = i / n * PI; s.lineTo(C(q) * a, hs + S(q) * a); } s.closePath(); return new THREE.ShapeGeometry(s, 4); }
const plate = n => canvasTex(128, 128, (g, w) => { const k = g.createRadialGradient(50, 44, 6, 64, 64, 66); k.addColorStop(0, '#ffeeb8'); k.addColorStop(0.55, '#e3b04c'); k.addColorStop(1, '#a8752a'); g.fillStyle = k; g.fillRect(0, 0, w, w); g.strokeStyle = '#7a5218'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke(); g.fillStyle = '#4a2c0c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${n > 9 ? 62 : 78}px "Nunito",ui-rounded,"Segoe UI",system-ui,sans-serif`; g.fillText(n, 64, 69); });

const LOOK = { cook: ['#a86a3a', '#e8c48f', '#c23b3b', 1.35], tube: ['#7a3f22', '#e2a65c', '#2f7a72'], house: ['#efe6d2', '#c9a45c', '#a8323a'], shade: ['#8b5a34', '#e0b070', '#3f5fa8'] };
// the door as a model: a = half its width, hs = up to where the arch begins. leaf: how far it stands open (0: there is none)
function doorway(a, hs, [wood, edge, mat], o = {}) {
  const t = a * 0.2, D = 0.34, W = 'veneer:' + wood + ':0.6', E = 'plain:' + edge + ':0.45', BR = 'plain:#d9a441:0.3:0.75', n = 13;
  return fuse(P => {
    for (const q of [-1, 1]) { P.box(q * (a + t / 2), hs / 2, D / 2 - 0.06, t, hs, D, W); P.box(q * (a + t / 2), 0.2, D / 2, t * 1.4, 0.4, D * 1.35, W); P.box(q * (a + t / 2), hs, D / 2, t * 1.3, 0.13, D * 1.3, E); P.box(q * (a + 0.03), hs / 2, D * 0.86, 0.09, hs, 0.1, E); }
    for (let i = 0; i < n; i++) { const g = (i + 0.5) / n * PI, r = a + t / 2; P.tilt(C(g) * r, hs + S(g) * r, D / 2 - 0.06, 0, 0, g - H, () => P.box(0, 0, 0, (a + t) * PI / n * 1.03, t * (i === (n - 1) / 2 ? 1.5 : 1), D * (i === (n - 1) / 2 ? 1.3 : 1), W)); P.tilt(C(g) * (a + 0.03), hs + S(g) * (a + 0.03), D * 0.86, 0, 0, g - H, () => P.box(0, 0, 0, (a + 0.07) * PI / n * 1.03, 0.09, 0.1, E)); }
    P.box(0, 0.06, D * 0.55, 2 * a + 2 * t, 0.12, D * 1.5, W);
    if (o.leaf) P.at(-a - t * 0.2, 0.08, D * 0.9, -o.leaf, () => { const m = 7, w = 2 * a / m, top = x => hs + Math.sqrt(Math.max(0, a * a - (x - a) * (x - a))); for (let i = 0; i < m; i++) { const x0 = i * w + 0.015, x1 = (i + 1) * w - 0.015, y0 = top(x0) - 0.05, y1 = top(x1) - 0.05, z0 = 0, z1 = 0.17; P.hull([[x0, 0, z0], [x1, 0, z0], [x1, y1, z0], [x0, y0, z0], [x0, 0, z1], [x1, 0, z1], [x1, y1, z1], [x0, y0, z1]], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [7, 6, 2, 3], [4, 7, 3, 0], [1, 2, 6, 5]], W, { s: 1.4 }); } for (const y of [hs * 0.26, hs * 0.86]) { P.box(a * 0.8, y, 0.085, a * 1.6, 0.15, 0.24, 'plain:#3d3a40:0.45:0.6'); for (const x of [0.25, 0.8, 1.35]) P.tilt(a * x, y, 0.2, H, 0, 0, () => P.cyl(0, 0, 0, 0.05, 0.06, BR, { seg: 8 })); } for (const s of [-0.06, 0.23]) P.tilt(2 * a - 0.32, hs * 0.55, s, H, 0, 0, () => P.cyl(0, 0, 0, 0.13, 0.1, BR, { seg: 14 })); });
    // a lamp beside it
    const lx = a + t + 0.34, ly = hs * 0.92; P.box(a + t + 0.12, ly + 0.34, D * 0.5, 0.36, 0.07, 0.07, 'plain:#3d3a40:0.45:0.6'); P.box(lx, ly + 0.27, D * 0.5, 0.05, 0.16, 0.05, 'plain:#3d3a40:0.45:0.6'); P.cone(lx, ly + 0.2, D * 0.5, 0.2, 0.18, 'plain:#3d3a40:0.45:0.6', { seg: 8 }); P.cyl(lx, ly, D * 0.5, 0.12, 0.26, 'plain:#ffe9a8:0.4:0:2.4', { seg: 10 }); P.cyl(lx, ly - 0.16, D * 0.5, 0.15, 0.06, 'plain:#3d3a40:0.45:0.6', { seg: 8 });
    if (o.mat) { P.box(0, 0.035, 1.35, a * 1.7, 0.07, 1.3, 'canvas:' + mat + ':0.95'); for (const q of [-1, 1]) { P.box(0, 0.042, 1.35 + q * 0.5, a * 1.7, 0.07, 0.09, 'canvas:' + edge + ':0.95'); P.box(q * (a * 0.85 + 0.05), 0.03, 1.35, 0.1, 0.05, 1.26, 'canvas:' + edge + ':0.95'); } }
  });
}
// where can it go? Straight on, or in the wall to the left or right. The floor has to lead there
function wallFor(B, x, y, z, yaw, a, top, reach) {
  const F = (px, py, pz) => { const h = B.pw.castRay(new R.Ray({ x: px, y: py, z: pz }, { x: 0, y: -1, z: 0 }), 3.4, true, XS); return h ? py - h.timeOfImpact : null; };
  for (const da of [PI, -H, H]) {
    const q = yaw + da, dx = S(q), dz = C(q), rx = C(q), rz = -S(q), see = (u, v) => { const h = B.pw.castRay(new R.Ray({ x: x + rx * u, y: y + v, z: z + rz * u }, { x: dx, y: 0, z: dz }), reach + 1, true, XS); return h ? h.timeOfImpact : null; }, d = see(0, 1.2); if (d == null || d > reach || d < 1) continue;
    if ([[-a * 1.25, 0.5], [a * 1.25, 0.5], [-a * 1.25, top * 0.8], [a * 1.25, top * 0.8], [0, top * 0.97]].some(([u, v]) => { const e = see(u, v); return e == null || Math.abs(e - d) > 0.12; })) continue;
    let ok = true, end = d; for (let s = 1.6; s < d - 0.2; s += 0.4) { const f = F(x + dx * s, y + 1.4, z + dz * s); if (f == null || Math.abs(f - y) > 0.35) { end = s - 0.4; ok = d - s < 2.6; break; } } if (!ok) continue;
    return { x: x + dx * d, z: z + dz * d, dx, dz, yaw: q + PI, d, end };
  }
  return null;
}
export function roomDoor(B, id, next, Z, yaw) {
  const K = LOOK[id]; if (!K) return null; B.pw.step(); B.qpReady = true; const a = 1.55, hs = 2.15, top = hs + a, f = B.pw.castRay(new R.Ray({ x: Z.x - S(yaw) * 2.2, y: Z.y + 1.6, z: Z.z - C(yaw) * 2.2 }, { x: 0, y: -1, z: 0 }), 3, true, XS), y0 = f ? Z.y + 1.6 - f.timeOfImpact : Z.y;
  const W = wallFor(B, Z.x, y0, Z.z, yaw, a, top + 1.5, 15); if (!W) return null; const near = v => Math.hypot(v.position.x - Z.x, v.position.z - Z.z) < 3, vis = (B.gateVis || []).filter(near); let y = y0;
  const E = 1 / Math.max(0.4, (B.gfx.renderer.toneMappingExposure || 1) * 1.12), nx = -W.dx, nz = -W.dz, g = new THREE.Group(), gap = W.d - W.end > 0.7;
  if (gap) { // no floor up to the wall: a wafer leads up to the door
    const rise = K[3] || 0.1, L = W.d - W.end + 1.7, back = W.d - L / 2 + 0.1, an = Math.asin(Math.min(0.5, rise / L)), cx = Z.x + W.dx * back, cz = Z.z + W.dz * back; y = y0 + rise; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(an, W.yaw, 0, 'YXZ')), m = fuse(P => { if (!K[3]) { P.box(0, 0, 0, 2.5, 0.26, L, 'veneer:#efc86a:0.5', { s: 3 }); for (let i = 1; i < L / 0.2; i++) { const w = i % 5 ? 0.3 : 0.62; P.box(1.25 - w / 2, 0.135, -L / 2 + i * 0.2, w, 0.02, 0.035, 'plain:#4a2c0c:0.7'); } P.box(-1.0, 0.135, 0, 0.05, 0.02, L - 0.2, 'plain:#a8452e:0.7'); return; } P.box(0, 0, 0, 2.5, 0.26, L, 'stucco:#d9a05a:0.85', { s: 2 }); P.box(0, 0, 0, 2.62, 0.1, L + 0.1, 'stucco:#a96a35:0.8'); for (let i = 0; i < 6; i++) P.box(-1.05 + i * 0.42, 0.14, 0, 0.05, 0.03, L - 0.1, 'stucco:#b87c3e:0.9'); for (let i = 0; i < Math.round(L / 0.42); i++) P.box(0, 0.14, -L / 2 + 0.2 + i * 0.42, 2.4, 0.03, 0.05, 'stucco:#b87c3e:0.9'); }).mesh(); m.position.set(cx, y0 + rise / 2 - 0.1, cz); m.quaternion.copy(q); B.root.add(m); B.staticCol(R.ColliderDesc.cuboid(1.25, 0.13, L / 2), cx, y0 + rise / 2 - 0.1, cz, q);
  }
  const free = B.pw.intersectionWithShape({ x: W.x + nx * 1.9 - C(W.yaw) * (a + 0.9), y: y + 1.7, z: W.z + nz * 1.9 + S(W.yaw) * (a + 0.9) }, { x: 0, y: S(W.yaw / 2), z: 0, w: C(W.yaw / 2) }, new R.Cuboid(0.9, 1.4, 1.5), XS) == null;
  g.add(doorway(a, hs, K, { leaf: free ? 1.95 : 0, mat: !gap }).mesh()); const pic = behind(hole(a, hs), next, a * 1.12, -0.02, a * 2.24 / 1.6, a * 1.7, E); pic.position.z = 0.05; g.add(pic);
  { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 32).rotateX(H), B.M.get('brass')), k = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), new THREE.MeshStandardMaterial({ map: plate(HOUSE.indexOf(next) + 1 || 1), roughness: 0.4, metalness: 0.25 })); t.position.set(0, top + 0.17, 0.44); k.position.set(0, top + 0.17, 0.5); t.castShadow = true; g.add(t, k); }
  g.position.set(W.x + nx * 0.02, y, W.z + nz * 0.02); g.rotation.y = W.yaw; g.userData.noBatch = true; B.root.add(g);
  // the spot that takes you on is now at the door
  const zx = W.x + nx * 0.9, zz = W.z + nz * 0.9; for (const v of vis) { v.visible = false; v.position.set(zx, y, zz); } if (Z.col) Z.col.setTranslationWrtParent({ x: zx, y: y - 400, z: zz }); Object.assign(Z, { x: zx, y, z: zz, r: 1.35, near: 4.2 }); B.pw.step(); B.qpReady = true;
  const w = a * 2, h = top; return { g, pic, id: next, w: w * 1.7, h: h * 1.1, c: new V3(W.x, y + h / 2, W.z), n: new V3(nx, 0, nz), up: new V3(0, 1, 0), yaw: W.yaw, pitch: 0, door: true };
}
// out of the giant's window and in again under the roof: the gable of the house, with its big round window wide open
export function gable(B, next, x, y, z, yaw) {
  const E = 1 / Math.max(0.4, (B.gfx.renderer.toneMappingExposure || 1) * 1.12), g = new THREE.Group(), r = 8.6, wd = ['wood:#e6b842', 'wood:#dcae3a'], cream = 'plain:#f4ead2:0.7', red = ['plain:#c2482f:0.7', 'plain:#b03f29:0.7', 'plain:#cc5437:0.7'], hw = v => v < 3 ? 20 : 20 - (v - 3) * 1.12, bh = 1.25;
  const m = fuse(P => {
    let i = 0; for (let v = -30; v < 20; v += bh, i++) { const c = v + bh / 2, w = Math.max(0.3, Math.min(hw(v), hw(v + bh)) + 0.2), q = Math.min(Math.abs(v), Math.abs(v + bh)), ch = v < 0 && v + bh > 0 ? r + 0.4 : q < r ? Math.sqrt(r * r - q * q) + 0.3 : 0; if (c > 0 && w < 0.8) continue; for (const s of ch ? [-1, 1] : [0]) { const x0 = ch, x1 = w; if (s) P.tilt(s * (x0 + x1) / 2, c, 0, -0.045, 0, 0, () => P.box(0, 0, 0, x1 - x0, bh + 0.08, 0.5, wd[i % 2], { s: 5 })); else P.tilt(0, c, 0, -0.045, 0, 0, () => P.box(0, 0, 0, w * 2, bh + 0.08, 0.5, wd[i % 2], { s: 5 })); } }
    const n = 30; for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * PI * 2; P.tilt(C(a) * (r + 0.55), S(a) * (r + 0.55), 0.35, 0, 0, a - H, () => { P.box(0, 0, 0, (r + 1.2) * 2 * PI / n * 1.02, 1.35, 1.3, cream, { s: 4 }); P.box(0, -0.6, 0.5, (r + 0.4) * 2 * PI / n * 1.02, 0.24, 0.6, 'plain:#d9a441:0.35:0.6'); }); }
    // both slopes of the roof, tile by tile, and the white boards under them
    for (const s of [-1, 1]) { const x0 = s * 22.6, y0 = 0.8, x1 = 0, y1 = 21.2, L = Math.hypot(x1 - x0, y1 - y0), an = Math.atan2(y1 - y0, x1 - x0); P.tilt((x0 + x1) / 2, (y0 + y1) / 2 - 0.9, 1.1, 0, 0, an, () => { P.box(0, 0, 0, L, 1.3, 0.7, cream, { s: 4 }); P.box(0, s < 0 ? 0.85 : -0.85, -1.2, L + 0.4, 0.5, 4.4, red[1]); }); const N = 19; for (let k = 0; k < N; k++) { const f = (k + 0.5) / N; P.tilt(x0 + (x1 - x0) * f - s * 0.1, y0 + (y1 - y0) * f + 0.35, 0.4, 0, 0, an + (s < 0 ? -0.1 : 0.1), () => { for (const [dz, q] of [[1.35, 0], [-0.1, 1], [-1.5, 2]]) P.box(0, 0, dz, L / N * 1.22, 0.46, 1.36, red[(k + q) % 3]); }); } }
    P.box(0, 21.5, 0.2, 1.6, 0.9, 4.6, red[0]); P.cyl(0, 23.4, 0.4, 0.14, 3.4, 'plain:#d9a441:0.3:0.7', { seg: 8 }); P.cyl(0, 22.6, 0.4, 0.42, 0.5, 'plain:#d9a441:0.3:0.7', { seg: 12 });
    P.box(12.6, 15.5, -3.2, 4.2, 11, 4.2, 'brick'); P.box(12.6, 21.2, -3.2, 5, 0.8, 5, cream); for (const s of [-1, 1]) P.cyl(12.6 + s, 22.2, -3.2, 0.62, 1.5, 'plain:#c2482f:0.7', { seg: 14 });
    P.box(0, -12.6, 0.6, 42.4, 1.5, 1.6, cream, { s: 5 }); for (const s of [-1, 1]) { P.box(s * 20.4, -14, 0.3, 1.5, 32, 1.2, cream, { s: 5 }); const X = s * 9.4, Y = -21; P.box(X, Y, 0.3, 8.4, 11.4, 0.8, cream, { s: 4 }); P.box(X, Y, 0.62, 7, 10, 0.4, 'plain:#6fa6cf:0.12:0.3'); P.box(X, Y, 0.86, 0.4, 10, 0.3, cream); P.box(X, Y + 1, 0.86, 7, 0.4, 0.3, cream); P.box(X, Y - 6.2, 1.3, 9.4, 0.7, 2, cream); for (const q of [-1, 1]) P.box(X + q * 6.1, Y, 0.55, 3.1, 11, 0.4, 'wood:#3f7f78', { s: 3 }); P.box(X, Y - 5.3, 1.9, 7.6, 1.3, 1.2, 'wood:#a8643a'); for (let k = 0; k < 9; k++) P.cyl(X - 3.2 + k * 0.8, Y - 4.3 + (k % 3) * 0.16, 1.9, 0.46, 0.7, 'plain:' + ['#e8536a', '#ffd04a', '#5fae4a', '#f7f0df'][(k * 5) % 4] + ':0.9', { seg: 8, r2: 0.3 }); }
  }).mesh(); g.add(m);
  const pic = behind(new THREE.CircleGeometry(r + 0.1, 48), next, r * 1.25, -r * 0.83, r * 0.73, r * 1.3, E); pic.position.z = 0.1; g.add(pic);
  g.position.set(x, y, z); g.rotation.y = yaw; g.userData.noBatch = true; B.root.add(g); const n = new V3(S(yaw), 0, C(yaw));
  return { g, pic, id: next, w: r * 1.9, h: r * 1.2, c: new V3(x, y, z), n, up: new V3(0, 1, 0), yaw, pitch: 0, door: true };
}
