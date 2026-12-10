// Creatures and hand-held props for survival, built for speed: every body part is one merged mesh with baked
// vertex colours and all creatures share a handful of materials, so a horde of zombies costs a few draw calls each.
// Also holds their animation (knees, elbows, lunges, hit flinches, falls, rising out of the ground).
import { THREE, mulberry } from './gfx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V3 = THREE.Vector3;
const hash3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };

/* ---------------- builder: merge primitives into one vertex-coloured geometry ---------------- */
class Bld {
  constructor() { this.g = []; }
  add(geo, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, noise = 0.2) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz)));
    const c = new THREE.Color(col), p = g.attributes.position, n = p.count, ca = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = 1 - noise / 2 + noise * hash3(p.getX(i) * 7, p.getY(i) * 7, p.getZ(i) * 7); ca[i * 3] = c.r * k; ca[i * 3 + 1] = c.g * k; ca[i * 3 + 2] = c.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); this.g.push(g); return this;
  }
  geo() { const m = mergeGeometries(this.g); for (const g of this.g) g.dispose(); this.g = []; m.computeBoundingSphere(); return m; }
}
const S = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
const C = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
const K = (r, l, s = 10) => new THREE.CapsuleGeometry(r, l, 4, s);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CO = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);

/* ---------------- shared materials ---------------- */
const MATS = {};
function grime() {
  if (MATS.grime) return MATS.grime;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = mulberry(9), im = g.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) { const v = 200 + r() * 55; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); g.globalAlpha = 0.18; for (let i = 0; i < 70; i++) { g.fillStyle = r() < 0.5 ? '#000' : '#fff'; g.beginPath(); g.arc(r() * 128, r() * 128, 2 + r() * 9, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return (MATS.grime = t);
}
export function vcMat(key, o = {}) { return MATS[key] || (MATS[key] = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.85, map: grime() }, o))); }
const zMat = () => vcMat('z');
const zBurn = () => vcMat('zb', { emissive: '#ff5a1f', emissiveIntensity: 0.75 });
const zHurt = () => vcMat('zh', { emissive: '#ff2a2a', emissiveIntensity: 0.55 });
const eyeMat = () => MATS.eye || (MATS.eye = new THREE.MeshBasicMaterial({ color: '#ff3b2f', toneMapped: false }));
const wolfEye = () => MATS.weye || (MATS.weye = new THREE.MeshBasicMaterial({ color: '#ffd76a', toneMapped: false }));
const furMat = () => vcMat('fur', { roughness: 0.95 });
const propMat = () => vcMat('prop', { roughness: 0.6, metalness: 0.15 });

/* ---------------- zombies ---------------- */
const SKIN = ['#8fa37a', '#a1a786', '#7d9270', '#93a08a'], CLOTH = ['#6a4b3a', '#4f5d6e', '#7a3f3a', '#5c6448', '#6e6a5e', '#3f4c5a'], PANTS = ['#4a5262', '#5a4c3e', '#3f4a3c', '#3c3a44'];
const ZGEO = {};
function zombieGeo(kind, v) {
  const key = kind + ':' + v; if (ZGEO[key]) return ZGEO[key];
  const r = mulberry(kind * 97 + v * 13 + 5), pick = a => a[Math.floor(r() * a.length)];
  const skin = kind === 6 ? '#8b8680' : kind === 5 ? '#b7bca4' : kind === 4 ? '#88b04f' : kind === 3 ? '#6f8a5c' : kind === 1 ? '#a4ad94' : pick(SKIN);
  const cloth = kind === 6 ? '#77726c' : kind === 5 ? '#8f9480' : kind === 4 ? '#3f5230' : kind === 2 ? '#5a4632' : kind === 3 ? '#5b1f2a' : kind === 1 ? pick(['#3a3f4a', '#4a3a3a', '#2f3b33']) : pick(CLOTH);
  const pants = kind === 6 ? '#625e59' : kind === 5 ? '#5b5f4e' : kind === 4 ? '#3a4430' : kind === 2 ? '#4a3f38' : pick(PANTS), blood = kind === 4 ? '#8ad13a' : kind === 6 ? '#ff8a2a' : '#4a1414', shoe = kind === 6 ? '#55514c' : '#2b2622';
  const W = kind === 6 ? 0.98 : kind === 4 ? 0.78 : kind === 2 ? 0.82 : kind === 1 || kind === 5 ? 0.52 : 0.62, D = kind === 6 ? 0.6 : kind === 4 ? 0.56 : kind === 2 ? 0.46 : 0.34, ARM = kind === 6 ? 0.15 : kind === 2 ? 0.12 : kind === 5 ? 0.065 : kind === 1 ? 0.075 : 0.085, SH = kind === 6 ? 0.58 : kind === 2 ? 0.5 : 0.38;
  // torso (spine pivot at the waist, y = 0)
  const t = new Bld();
  t.add(new THREE.CapsuleGeometry(0.5, 0.5, 6, 14), cloth, 0, 0.36, 0, 0, 0, 0, W, 0.62, D * 1.45);
  t.add(B(W * 0.92, 0.22, D * 0.95), pants, 0, -0.04, 0); // belt line / hips
  if (kind === 2) { t.add(S(0.34), cloth, 0, 0.2, 0.12, 0, 0, 0, 1.15, 0.9, 0.85); t.add(B(0.1, 0.5, 0.04), '#3a2d22', -0.2, 0.42, D / 2 + 0.06); t.add(B(0.1, 0.5, 0.04), '#3a2d22', 0.2, 0.42, D / 2 + 0.06); }
  if (kind === 1) t.add(S(0.22, 14, 8), cloth, 0, 0.82, -0.14, 0, 0, 0, 1.1, 0.9, 0.8); // hood down the back
  if (kind === 4) { t.add(S(0.34, 14, 10), skin, 0, 0.3, 0.16, 0, 0, 0, 1.1, 1, 0.9); for (let i = 0; i < 5; i++) t.add(S(0.07 + r() * 0.05, 8, 6), '#b6e05a', (r() - 0.5) * 0.6, 0.15 + r() * 0.5, 0.3 + r() * 0.1, 0, 0, 0, 1, 1, 0.7, 0.3); } // bloated, glowing boils
  if (kind === 6) { for (let i = 0; i < 9; i++) t.add(new THREE.DodecahedronGeometry(0.16 + r() * 0.1, 0), r() < 0.5 ? '#6e6a65' : '#9a958e', (r() - 0.5) * W, 0.1 + r() * 0.7, (r() < 0.5 ? -1 : 1) * D * 0.55, r() * 3, r() * 3, 0, 1, 1, 1, 0.3); t.add(S(0.08, 8, 6), '#ff8a2a', 0, 0.42, D * 0.62, 0, 0, 0, 1.4, 1, 0.4, 0); } // a stone body with a glowing core
  if (kind === 3) { t.add(new THREE.CylinderGeometry(0.34, 0.5, 0.95, 12, 1, true), cloth, 0, 0.32, -0.02); t.add(new THREE.TorusGeometry(0.26, 0.05, 6, 16), '#c9a227', 0, 0.74, 0, Math.PI / 2, 0, 0); }
  for (let i = 0; i < 6; i++) t.add(B(0.09 + r() * 0.06, 0.12 + r() * 0.16, 0.03), cloth, -W / 2 + 0.06 + i * (W - 0.12) / 5, 0.03 - r() * 0.05, (i % 2 ? 1 : -1) * (D / 2 + 0.01), 0, 0, (r() - 0.5) * 0.5, 1, 1, 1, 0.3);
  for (let i = 0; i < 3; i++) t.add(S(0.06 + r() * 0.06, 8, 6), blood, (r() - 0.5) * W * 0.7, 0.2 + r() * 0.4, D / 2 + 0.005, 0, 0, 0, 1, 1, 0.15, 0.4);
  t.add(C(0.1, 0.12, 0.18), skin, 0, 0.74, 0); // neck
  t.add(S(0.11, 10, 8), skin, 0, 0.66, D / 2 - 0.02, 0, 0, 0, 1.4, 0.6, 0.4); // collar skin
  // head (pivot at the neck top)
  const h = new Bld();
  if (kind === 6) h.add(new THREE.DodecahedronGeometry(0.27, 0), skin, 0, 0.17, 0, 0.3, 0.6, 0, 1.1, 0.9, 1); else
  h.add(S(0.24, 20, 16), skin, 0, 0.18, 0, 0, 0, 0, 1, 1.12, 1);
  if (kind === 4) h.add(S(0.1, 10, 8), '#9be04a', 0, 0.0, 0.2, 0, 0, 0, 1.3, 0.8, 0.5, 0.1); // a swollen, dripping mouth
  h.add(B(0.28, 0.11, 0.23), skin, 0, -0.02, 0.05, 0.12, 0, 0); // jaw
  h.add(B(0.14, 0.03, 0.03), '#2a0f0f', 0, 0.06, 0.225); // mouth
  for (let i = 0; i < 4; i++) h.add(B(0.022, 0.03, 0.02), '#d8cfb0', -0.045 + i * 0.03, 0.075, 0.232, 0, 0, (r() - 0.5) * 0.4); // teeth
  h.add(CO(0.035, 0.08, 6), skin, 0, 0.15, 0.25, Math.PI / 2, 0, 0); // nose
  for (const s of [-1, 1]) { h.add(S(0.06, 10, 8), '#1a1410', s * 0.09, 0.2, 0.19, 0, 0, 0, 1, 0.8, 0.5, 0.1); h.add(S(0.055, 8, 6), skin, s * 0.235, 0.17, 0, 0, 0, 0, 0.45, 1, 0.7); }
  if (kind === 0 || kind === 3) for (let i = 0; i < 7; i++) { const a = r() * Math.PI * 2, b = 0.2 + r() * 0.9; h.add(S(0.07 + r() * 0.05, 8, 6), pick(['#2a221c', '#3a2e24', '#4a3b2b']), Math.cos(a) * Math.sin(b) * 0.22, 0.18 + Math.cos(b) * 0.25, Math.sin(a) * Math.sin(b) * 0.22 - 0.03, 0, 0, 0, 1, 0.55, 1, 0.3); }
  if (kind === 2) for (let i = 0; i < 5; i++) h.add(B(0.012, 0.012, 0.07), '#2a1a14', -0.06 + i * 0.03, 0.4, 0.05, 0, 0.3, 0); // stitches on the bald head
  if (kind === 3) { h.add(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 10, 1, true), '#ffcf4d', 0, 0.48, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; h.add(CO(0.04, 0.12, 5), '#ffcf4d', Math.cos(a) * 0.21, 0.6, Math.sin(a) * 0.21); } h.add(S(0.11, 10, 8), '#5a5148', 0, -0.06, 0.12, 0, 0, 0, 1.3, 1.6, 0.6, 0.3); }
  const e = new Bld(); for (const s of [-1, 1]) e.add(S(0.034, 8, 6), '#ffffff', s * 0.09, 0.2, 0.225, 0, 0, 0, 1, 1, 1, 0);
  // arms: upper arm hangs from the shoulder, forearm + hand from the elbow
  const ua = new Bld().add(K(ARM, 0.3), cloth, 0, -0.2, 0).add(S(ARM * 1.25, 10, 8), cloth, 0, -0.02, 0).geo();
  const fa = new Bld().add(K(ARM * 0.88, kind === 5 ? 0.46 : 0.3), skin, 0, kind === 5 ? -0.28 : -0.2, 0).add(S(ARM * 1.05, 10, 8), skin, 0, kind === 5 ? -0.58 : -0.42, 0.01, 0, 0, 0, 1, 1.2, 0.8);
  for (let i = 0; i < 3; i++) fa.add(K(0.018, 0.07, 5), skin, -0.03 + i * 0.03, -0.5, 0.03, 0.3, 0, 0);
  // legs: thigh from the hip, shin + foot from the knee
  const th = new Bld().add(K(kind === 2 || kind === 6 ? 0.14 : kind === 5 ? 0.08 : 0.1, 0.3), pants, 0, -0.2, 0).geo();
  const sn = new Bld().add(K(kind === 2 || kind === 6 ? 0.12 : kind === 5 ? 0.07 : 0.088, 0.28), pants, 0, -0.19, 0).add(B(0.16, 0.1, 0.28), shoe, 0, -0.4, 0.05, 0, 0, 0, kind === 2 || kind === 6 ? 1.25 : 1, 1, 1, 0.1);
  return (ZGEO[key] = { torso: t.geo(), head: h.geo(), eyes: e.geo(), ua, fa: fa.geo(), th, sn: sn.geo(), W, D, SH });
}
const EYE = { 4: '#a6ff3a', 6: '#ff9a2a' };
export function zombieRig(kind = 0, seed = 0) {
  const G = zombieGeo(kind, Math.abs(seed) % 4), mat = zMat(), g = new THREE.Group(), root = new THREE.Group(); g.add(root);
  const em = EYE[kind] ? (MATS['eye' + kind] || (MATS['eye' + kind] = new THREE.MeshBasicMaterial({ color: EYE[kind], toneMapped: false }))) : eyeMat();
  const M = (geo, parent, x = 0, y = 0, z = 0, m = mat) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = m === mat; o.receiveShadow = false; parent.add(o); return o; };
  const spine = new THREE.Group(); spine.position.y = 0.9; root.add(spine); const torso = M(G.torso, spine);
  const head = new THREE.Group(); head.position.y = 0.83; spine.add(head); const skull = M(G.head, head); M(G.eyes, head, 0, 0, 0, em);
  const arms = [], legs = [], parts = [torso, skull];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * G.SH, 0.6, 0); spine.add(sh); parts.push(M(G.ua, sh));
    const el = new THREE.Group(); el.position.y = -0.4; sh.add(el); parts.push(M(G.fa, el)); arms.push({ sh, el, s });
    const hip = new THREE.Group(); hip.position.set(s * 0.15, 0.84, 0); root.add(hip); parts.push(M(G.th, hip));
    const kn = new THREE.Group(); kn.position.y = -0.41; hip.add(kn); parts.push(M(G.sn, kn)); legs.push({ hip, kn, s });
  }
  g.userData = { root, spine, head, arms, legs, parts, kind, style: kind === 4 ? 0 : kind === 5 ? 1 : kind === 6 ? 2 : kind, phase: Math.random() * 6, lean: 0, look: 0, matK: 0, noBatch: true };
  return g;
}
// material state: 0 normal, 1 burning, 2 hit flash
export function zombieMatState(m, k) { const u = m.userData; if (u.matK === k) return; u.matK = k; const mm = k === 1 ? zBurn() : k === 2 ? zHurt() : zMat(); for (const p of u.parts) p.material = mm; }
export function zombieShadows(m, on) { const u = m.userData; if (u.shadow === on) return; u.shadow = on; for (const p of u.parts) p.castShadow = on; }
const lerp = (a, b, k) => a + (b - a) * k;
// o: { sp: ground speed / scale, run, atk (0..1, 1 = swing start), hurt (0..1), dead (seconds, -1 alive), rise (0 = in the ground .. 1 = up), t, dt }
export function animZombie(m, o) {
  const u = m.userData, k = u.style ?? u.kind, dt = o.dt, walk = Math.min(1, o.sp / (k === 1 ? 3 : 1.8));
  u.phase += dt * (k === 2 ? 1.2 : 1.6 + o.sp * (k === 1 ? 2.6 : 2.4)) * (o.rise < 1 ? 0.3 : 1);
  const ph = u.phase, s1 = Math.sin(ph), c1 = Math.cos(ph);
  // legs: thighs swing, knees fold on the back swing; runners lift their knees, brutes stomp
  const amp = k === 1 ? 0.85 : k === 2 ? 0.45 : 0.55;
  u.legs.forEach((L, i) => { const p = i ? Math.PI : 0, s = Math.sin(ph + p), c = Math.cos(ph + p); L.hip.rotation.x = -s * amp * walk + (k === 1 ? -0.25 : 0) * walk; L.kn.rotation.x = Math.max(0, -c) * (k === 1 ? 1.5 : 0.95) * walk + 0.08; L.hip.rotation.z = L.s * (k === 2 ? 0.08 : 0.03); });
  // body lean: runners hunch forward, attacks lunge, hits throw the torso back
  const atk = o.atk > 0 ? Math.sin(Math.min(1, o.atk) * Math.PI) : 0;
  const wantLean = (k === 1 ? 0.38 * walk + 0.12 : k === 2 ? 0.18 : 0.12) + atk * 0.45 - o.hurt * 0.55;
  u.lean = lerp(u.lean, wantLean, Math.min(1, dt * 10)); u.spine.rotation.x = u.lean;
  u.spine.rotation.z = Math.sin(ph * 0.5) * (k === 2 ? 0.12 : 0.07) * (0.4 + walk); u.spine.rotation.y = Math.sin(ph) * 0.12 * walk;
  u.root.position.y = Math.abs(c1) * (k === 1 ? 0.07 : 0.035) * walk - (k === 2 ? 0.02 : 0);
  u.root.rotation.z = Math.sin(ph * 0.5) * 0.06 * (k === 1 ? 0.3 : 1);
  // arms: reach for you, swipe on attack, pump when running, claw up while rising out of the ground
  u.arms.forEach((A, i) => {
    let x = -1.3 + Math.sin(ph + i * 1.7) * 0.12, e = -0.25 - Math.sin(ph * 0.7 + i) * 0.1, z = A.s * 0.1;
    if (k === 1) { x = -0.95 + Math.sin(ph + (i ? 0 : Math.PI)) * 0.75 * walk; e = -0.9; }
    if (k === 2) { x = -0.55 + Math.sin(ph + (i ? 0 : Math.PI)) * 0.3; e = -0.35; z = A.s * 0.28; }
    if (o.sp < 0.2 && k !== 2) { x = -0.9 + Math.sin(o.t * 1.3 + i) * 0.08; e = -0.4; }
    if (atk > 0) { x = -1.9 - atk * 0.6 + (i ? 0.3 : 0); e = -0.2 - atk * 0.3; z = A.s * (0.35 - atk * 0.5); }
    if (o.rise < 1) { x = -2.7 + Math.sin(o.t * 9 + i * 2) * 0.35; e = -0.5; z = A.s * 0.3; }
    A.sh.rotation.x = lerp(A.sh.rotation.x, x, Math.min(1, dt * 14)); A.el.rotation.x = lerp(A.el.rotation.x, e, Math.min(1, dt * 14)); A.sh.rotation.z = lerp(A.sh.rotation.z, z, Math.min(1, dt * 10));
  });
  u.head.rotation.z = Math.sin(ph * 0.5 + 1) * 0.22; u.head.rotation.x = -0.15 + Math.sin(o.t * 2.3 + ph) * 0.06 - o.hurt * 0.4; u.head.rotation.y = Math.sin(o.t * 0.9 + ph * 0.3) * 0.25;
  // rising out of the ground / falling over
  if (o.rise < 1) { const e2 = 1 - Math.pow(1 - o.rise, 2); m.position.y -= (1 - e2) * 1.95; m.rotation.x = (1 - e2) * 0.5; }
  else if (o.dead >= 0) { const f = Math.min(1, o.dead * 2.6), ff = f * f; m.rotation.x = -ff * 1.45; u.spine.rotation.x = -0.2 * ff; u.arms.forEach(A => { A.sh.rotation.x = lerp(-1.3, -2.9, ff); A.el.rotation.x = -0.1; }); u.legs.forEach((L, i) => { L.hip.rotation.x = -0.3 * ff * (i ? 1 : 0.5); L.kn.rotation.x = 0.2; }); if (o.dead > 0.9) m.position.y -= (o.dead - 0.9) * 0.9; }
  else m.rotation.x = 0;
}

/* ---------------- animals ---------------- */
// legs: [{ piv, lo }] (lo may be an empty group), neck pivot, tail pivot
function quad(body, legs, neck, tail, extra) {
  const g = new THREE.Group(), mat = furMat(), M = (geo, p, x, y, z, m = mat) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = m === mat; p.add(o); return o; };
  M(body.geo, g, 0, 0, 0);
  const L = legs.list.map(([x, y, z]) => { const piv = new THREE.Group(); piv.position.set(x, y, z); g.add(piv); M(legs.up, piv, 0, 0, 0); const lo = new THREE.Group(); lo.position.y = -legs.knee; piv.add(lo); if (legs.lo) M(legs.lo, lo, 0, 0, 0); return { piv, lo }; });
  const nk = new THREE.Group(); nk.position.set(...neck.at); g.add(nk); const head = M(neck.geo, nk, 0, 0, 0); if (neck.eyes) M(neck.eyes, nk, 0, 0, 0, neck.eyeM);
  let tl = null; if (tail) { tl = new THREE.Group(); tl.position.set(...tail.at); g.add(tl); M(tail.geo, tl, 0, 0, 0); }
  g.userData = Object.assign({ legs: L, neck: nk, head, tail: tl, noBatch: true, ph: Math.random() * 6 }, extra);
  return g;
}
const QGEO = {};
export function deerRig(buck) {
  const key = 'deer' + (buck ? 'b' : ''), G = QGEO[key] || (QGEO[key] = (() => {
    const fur = '#8b5e3a', belly = '#d8c3a5', dark = '#2b211b', horn = '#cbb592';
    const b = new Bld().add(S(0.5, 16, 12), fur, 0, 1.0, 0, 0, 0, 0, 0.62, 0.66, 1.45).add(S(0.42, 12, 8), belly, 0, 0.9, 0, 0, 0, 0, 0.6, 0.5, 1.3).add(S(0.1, 8, 6), belly, 0, 1.12, -0.72).add(S(0.07, 8, 6), '#3b2a1e', 0, 1.16, -0.75, 0, 0, 0, 1, 1.3, 0.8);
    for (let i = 0; i < 6; i++) b.add(S(0.035, 6, 4), '#e8d9c0', (i % 2 ? 0.2 : -0.2) * (0.9 + (i % 3) * 0.1), 1.12 + (i % 3) * 0.06, -0.3 + i * 0.12, 0, 0, 0, 1, 1, 1, 0.1);
    const up = new Bld().add(C(0.065, 0.045, 0.62, 7), fur, 0, -0.3, 0).geo(), lo = new Bld().add(C(0.04, 0.035, 0.36, 6), fur, 0, -0.17, 0).add(C(0.045, 0.05, 0.07, 6), dark, 0, -0.35, 0).geo();
    const n = new Bld().add(C(0.11, 0.16, 0.6, 9), fur, 0, 0.22, 0.08, 0.55, 0, 0).add(S(0.13, 12, 10), fur, 0, 0.5, 0.22, 0, 0, 0, 0.9, 0.95, 1.5).add(S(0.06, 8, 6), dark, 0, 0.47, 0.42).add(S(0.1, 8, 6), belly, 0, 0.42, 0.28, 0, 0, 0, 0.8, 0.5, 1.1);
    for (const s of [-1, 1]) { n.add(CO(0.05, 0.18, 6), fur, s * 0.1, 0.62, 0.16, 0, 0, -s * 0.9, 1, 1, 0.4); n.add(S(0.022, 6, 4), dark, s * 0.075, 0.54, 0.32, 0, 0, 0, 1, 1, 1, 0); }
    if (buck) for (const s of [-1, 1]) { n.add(C(0.015, 0.025, 0.42, 5), horn, s * 0.07, 0.8, 0.18, -0.35, 0, -s * 0.45); for (let k = 0; k < 3; k++) n.add(C(0.01, 0.015, 0.18, 4), horn, s * (0.13 + k * 0.04), 0.86 + k * 0.08, 0.24 - k * 0.03, 0.5, 0, -s * 0.2); }
    return { b: b.geo(), up, lo, n: n.geo() };
  })());
  return quad({ geo: G.b }, { list: [[-0.17, 0.92, 0.48], [0.17, 0.92, 0.48], [-0.17, 0.92, -0.5], [0.17, 0.92, -0.5]], up: G.up, lo: G.lo, knee: 0.58 }, { at: [0, 1.18, 0.55], geo: G.n }, null, { type: 0 });
}
export function wolfRig() {
  const G = QGEO.wolf || (QGEO.wolf = (() => {
    const grey = '#6d6862', light = '#b9b2a6', dark = '#2f2c29';
    const b = new Bld().add(S(0.42, 16, 12), grey, 0, 0.72, 0, 0, 0, 0, 0.62, 0.62, 1.45).add(S(0.36, 12, 10), light, 0, 0.62, 0.05, 0, 0, 0, 0.55, 0.45, 1.2).add(S(0.34, 12, 10), grey, 0, 0.8, 0.38, 0, 0, 0, 0.75, 0.85, 0.75, 0.3);
    for (let i = 0; i < 8; i++) b.add(CO(0.06, 0.16, 5), i % 2 ? grey : dark, (i % 2 ? 0.08 : -0.08), 0.98 - i * 0.012, 0.3 - i * 0.09, -0.6, 0, 0, 1, 1, 1, 0.3);
    const up = new Bld().add(C(0.07, 0.05, 0.42, 7), grey, 0, -0.2, 0).geo(), lo = new Bld().add(C(0.045, 0.04, 0.26, 6), grey, 0, -0.12, 0).add(S(0.055, 8, 6), dark, 0, -0.26, 0.03, 0, 0, 0, 1, 0.6, 1.4).geo();
    const n = new Bld().add(C(0.12, 0.16, 0.34, 9), grey, 0, 0.1, 0.06, 0.9, 0, 0).add(S(0.16, 12, 10), grey, 0, 0.2, 0.22, 0, 0, 0, 0.95, 0.85, 1.1).add(CO(0.085, 0.26, 8), light, 0, 0.16, 0.42, Math.PI / 2, 0, 0).add(S(0.035, 8, 6), '#141210', 0, 0.17, 0.55);
    n.add(B(0.1, 0.02, 0.14), '#3a1a1a', 0, 0.1, 0.42); for (const s of [-1, 1]) n.add(CO(0.055, 0.15, 4), dark, s * 0.09, 0.36, 0.17, -0.2, 0, -s * 0.25);
    const e = new Bld(); for (const s of [-1, 1]) e.add(S(0.022, 6, 4), '#ffffff', s * 0.075, 0.25, 0.34, 0, 0, 0, 1, 1, 1, 0);
    const tl = new Bld().add(K(0.07, 0.42, 7), grey, 0, -0.22, 0).add(S(0.06, 8, 6), light, 0, -0.48, 0).geo();
    return { b: b.geo(), up, lo, n: n.geo(), e: e.geo(), tl };
  })());
  return quad({ geo: G.b }, { list: [[-0.14, 0.66, 0.4], [0.14, 0.66, 0.4], [-0.14, 0.66, -0.42], [0.14, 0.66, -0.42]], up: G.up, lo: G.lo, knee: 0.4 }, { at: [0, 0.86, 0.5], geo: G.n, eyes: G.e, eyeM: wolfEye() }, { at: [0, 0.82, -0.6], geo: G.tl }, { type: 1 });
}
// the lost dog of the island: three coats, floppy ears, a red collar with a golden tag, friendly eyes
export function dogRig(v = 0) {
  const key = 'dog' + (v % 3), G = QGEO[key] || (QGEO[key] = (() => {
    const [fur, light, dark] = [['#c98a3e', '#f3dcae', '#7a4a24'], ['#3b3330', '#ece4d8', '#1f1b19'], ['#ece6dc', '#ffffff', '#9a8466']][v % 3], collar = '#d8432f';
    const b = new Bld().add(S(0.38, 16, 12), fur, 0, 0.62, 0, 0, 0, 0, 0.6, 0.58, 1.3).add(S(0.32, 12, 10), light, 0, 0.55, 0.1, 0, 0, 0, 0.5, 0.42, 1.0).add(S(0.3, 12, 10), fur, 0, 0.7, 0.28, 0, 0, 0, 0.72, 0.8, 0.72, 0.25);
    if (v % 3 === 2) for (let i = 0; i < 4; i++) b.add(S(0.12, 10, 8), dark, (i % 2 ? 0.12 : -0.14), 0.74 - (i > 1 ? 0.06 : 0), 0.18 - i * 0.16, 0, 0, 0, 0.9, 0.5, 1.1, 0.1);
    const up = new Bld().add(C(0.065, 0.05, 0.36, 7), fur, 0, -0.17, 0).geo(), lo = new Bld().add(C(0.045, 0.04, 0.22, 6), fur, 0, -0.1, 0).add(S(0.056, 8, 6), light, 0, -0.22, 0.03, 0, 0, 0, 1, 0.6, 1.3).geo();
    const n = new Bld().add(C(0.1, 0.13, 0.26, 9), fur, 0, 0.06, 0.04, 0.7, 0, 0).add(new THREE.TorusGeometry(0.115, 0.028, 6, 16), collar, 0, 0.0, 0.0, Math.PI / 2 + 0.7, 0, 0, 1, 1, 1, 0.05).add(S(0.035, 8, 6), '#ffd35a', 0, -0.07, 0.1, 0, 0, 0, 1, 1, 0.5, 0.05)
      .add(S(0.16, 12, 10), fur, 0, 0.18, 0.17, 0, 0, 0, 1, 0.92, 1.05).add(S(0.09, 10, 8), light, 0, 0.12, 0.32, 0, 0, 0, 1, 0.8, 1.25).add(S(0.036, 8, 6), '#141210', 0, 0.155, 0.43, 0, 0, 0, 1.2, 0.9, 1, 0).add(B(0.06, 0.012, 0.07), '#e07282', 0, 0.065, 0.37, 0.35, 0, 0, 1, 1, 1, 0.05);
    for (const s of [-1, 1]) { n.add(S(0.075, 8, 6), dark, s * 0.15, 0.15, 0.13, 0, 0, s * 0.3, 0.42, 1.35, 0.85); n.add(S(0.027, 8, 6), '#141210', s * 0.068, 0.225, 0.305, 0, 0, 0, 1, 1, 1, 0); n.add(S(0.009, 5, 4), '#ffffff', s * 0.062, 0.235, 0.33, 0, 0, 0, 1, 1, 1, 0); }
    const tl = new Bld().add(K(0.05, 0.3, 7), fur, 0, -0.17, 0).add(S(0.05, 8, 6), light, 0, -0.34, 0).geo();
    return { b: b.geo(), up, lo, n: n.geo(), tl };
  })());
  const g = quad({ geo: G.b }, { list: [[-0.13, 0.58, 0.32], [0.13, 0.58, 0.32], [-0.13, 0.58, -0.34], [0.13, 0.58, -0.34]], up: G.up, lo: G.lo, knee: 0.34 }, { at: [0, 0.76, 0.42], geo: G.n }, { at: [0, 0.74, -0.5], geo: G.tl }, { type: 3 });
  g.rotation.order = 'YXZ'; return g; // sitting tilts about its own side axis, whichever way it faces
}
export function boarRig() {
  const G = QGEO.boar || (QGEO.boar = (() => {
    const brown = '#4a3426', dark = '#2a1d15', snout = '#b07a6a';
    const b = new Bld().add(S(0.45, 16, 12), brown, 0, 0.6, 0, 0, 0, 0, 0.7, 0.72, 1.3).add(S(0.36, 12, 10), dark, 0, 0.72, 0.28, 0, 0, 0, 0.75, 0.82, 0.8, 0.3);
    for (let i = 0; i < 9; i++) b.add(CO(0.05, 0.15, 4), dark, 0, 0.98 - Math.abs(i - 3) * 0.02, 0.4 - i * 0.1, -0.4, 0, 0, 1, 1, 1, 0.3);
    const up = new Bld().add(C(0.075, 0.06, 0.34, 7), brown, 0, -0.16, 0).add(C(0.06, 0.07, 0.08, 6), '#1a120d', 0, -0.34, 0).geo();
    const n = new Bld().add(S(0.24, 12, 10), brown, 0, 0, 0.12, 0, 0, 0, 0.9, 0.9, 1.15).add(C(0.1, 0.13, 0.26, 10), brown, 0, -0.04, 0.36, Math.PI / 2, 0, 0).add(C(0.105, 0.105, 0.03, 12), snout, 0, -0.04, 0.5, Math.PI / 2, 0, 0);
    for (const s of [-1, 1]) { n.add(CO(0.025, 0.14, 5), '#f2ead8', s * 0.09, -0.02, 0.42, -0.6, 0, -s * 0.5, 1, 1, 1, 0.05); n.add(CO(0.07, 0.14, 4), dark, s * 0.13, 0.2, 0.06, -0.3, 0, -s * 0.4); n.add(S(0.022, 6, 4), '#0d0a08', s * 0.11, 0.08, 0.3, 0, 0, 0, 1, 1, 1, 0); }
    const tl = new Bld().add(K(0.025, 0.14, 5), dark, 0, -0.08, 0).geo();
    return { b: b.geo(), up, n: n.geo(), tl };
  })());
  return quad({ geo: G.b }, { list: [[-0.16, 0.42, 0.34], [0.16, 0.42, 0.34], [-0.16, 0.42, -0.36], [0.16, 0.42, -0.36]], up: G.up, lo: null, knee: 0.34 }, { at: [0, 0.68, 0.52], geo: G.n }, { at: [0, 0.7, -0.58], geo: G.tl }, { type: 2 });
}
// o: { sp, st (0 graze, 1 walk, 2 run, 4 attack/charge), dead, deadT, t, dt }
export function animQuad(m, o) {
  const u = m.userData, dog = u.type === 3, run = o.sp > (u.type === 2 ? 3.5 : 4), k2 = Math.min(1, o.sp / 1.5), dt = o.dt;
  if (o.dead) { m.rotation.x = 0; m.rotation.z = Math.min(1.45, m.rotation.z + dt * 5); u.legs.forEach((L, i) => { L.piv.rotation.x = lerp(L.piv.rotation.x, i < 2 ? -0.5 : 0.5, dt * 6); L.lo.rotation.x = lerp(L.lo.rotation.x, 0, dt * 6); }); m.position.y -= Math.max(0, o.deadT - 3.5) * 0.4; return; }
  m.rotation.z = 0;
  u.ph += dt * (run ? (u.type === 0 ? 11 : u.type === 2 ? 15 : 13) : 2.2 + o.sp * (u.type === 2 ? 4.5 : 3));
  // a dog sits down when it stops next to you (hind legs folded, front legs straight, nose up)
  const sit = dog ? (u.sit = lerp(u.sit || 0, o.st === 0 && o.sp < 0.6 ? 1 : 0, dt * 6)) : 0;
  u.legs.forEach((L, i) => { const ph = u.ph + (run ? (i < 2 ? 0 : Math.PI * 0.85) + (i % 2) * 0.35 : (i === 0 || i === 3 ? 0 : Math.PI)); const gx = Math.sin(ph) * (run ? 0.8 : 0.42) * k2, gl = Math.max(0, -Math.cos(ph)) * (run ? 0.9 : 0.5) * k2; L.piv.rotation.x = sit ? lerp(gx, i < 2 ? 0.42 : -0.75, sit) : gx; L.lo.rotation.x = sit ? lerp(gl, i < 2 ? 0 : 1.9, sit) : gl; });
  if (dog) { m.rotation.x = -0.42 * sit; m.position.y -= 0.1 * sit; }
  const graze = o.st === 0 && u.type !== 1 && !dog, atk = o.st === 4;
  const want = dog ? (atk ? 0.5 : run ? 0.12 : sit ? -0.3 + Math.sin(o.t * 0.9) * 0.08 : 0.05) : u.type === 1 ? (atk ? 0.45 : run ? 0.15 : graze ? 0.6 : 0.05) : u.type === 2 ? (graze ? 0.55 : atk ? 0.3 : 0) : (graze ? 1.05 + Math.sin(o.t * 0.7) * 0.08 : run ? 0.25 : -0.1);
  u.neck.rotation.x += (want - u.neck.rotation.x) * Math.min(1, dt * (atk ? 9 : 3));
  if (u.tail) { if (dog) { u.tail.rotation.x = run ? -1.2 : -0.85 + sit * 0.5; u.tail.rotation.z = Math.sin(o.t * (atk ? 8 : 15)) * (sit ? 0.7 : 0.45); } else { u.tail.rotation.x = u.type === 1 ? (atk || run ? -1.0 : 0.25) + Math.sin(o.t * 6) * 0.08 : 0.3; u.tail.rotation.z = Math.sin(o.t * (u.type === 2 ? 14 : 4)) * (u.type === 2 ? 0.5 : 0.2); } }
  m.position.y += run ? Math.abs(Math.sin(u.ph)) * (u.type === 2 ? 0.12 : 0.1) : 0;
}

/* ---------------- tools, weapons and camp props ---------------- */
// every tool is built with the grip at the origin and the shaft along +y
const TGEO = {};
export function toolGeo(name) {
  if (TGEO[name]) return TGEO[name];
  const wood = '#7a5230', dark = '#3b2a1e', steel = '#b9c0c7', b = new Bld();
  if (name === 'axe') { b.add(C(0.025, 0.03, 0.75, 7), wood, 0, 0.3, 0).add(B(0.04, 0.16, 0.2), steel, 0, 0.6, 0.09, 0, 0, 0, 1, 1, 1, 0.1).add(CO(0.09, 0.05, 4), steel, 0, 0.6, 0.21, Math.PI / 2, 0, 0, 1, 1, 0.3); }
  else if (name === 'pick') { b.add(C(0.025, 0.03, 0.75, 7), wood, 0, 0.3, 0).add(new THREE.TorusGeometry(0.24, 0.025, 5, 12, Math.PI * 0.8), '#8d969f', 0, 0.45, 0, 0, Math.PI / 2, Math.PI * 0.1, 1, 1, 1, 0.1); }
  else if (name === 'sword') { b.add(C(0.025, 0.025, 0.16, 7), dark, 0, 0, 0).add(B(0.2, 0.035, 0.05), '#c9a227', 0, 0.09, 0).add(B(0.06, 0.62, 0.015), steel, 0, 0.42, 0, 0, 0, 0, 1, 1, 1, 0.05).add(CO(0.03, 0.08, 4), steel, 0, 0.77, 0, 0, Math.PI / 4, 0, 1, 1, 0.25); }
  else if (name === 'rod') { b.add(C(0.012, 0.025, 1.5, 6), wood, 0, 0.65, 0).add(new THREE.TorusGeometry(0.04, 0.012, 5, 10), '#555', 0.035, 0.12, 0, 0, Math.PI / 2, 0); }
  else if (name === 'bow') { b.add(new THREE.TorusGeometry(0.5, 0.022, 5, 18, Math.PI * 0.75), wood, -0.32, 0, 0, 0, 0, -Math.PI * 0.375).add(C(0.004, 0.004, 0.92, 3), '#e8e2d0', 0.04, 0, 0).add(C(0.028, 0.028, 0.14, 7), dark, 0.18, 0, 0); }
  else if (name === 'arrow') { b.add(C(0.01, 0.01, 0.7, 5), '#a07a4a', 0, 0.35, 0).add(CO(0.022, 0.07, 4), steel, 0, 0.73, 0).add(B(0.004, 0.09, 0.05), '#d8432f', 0, 0.04, 0.02).add(B(0.004, 0.09, 0.05), '#f2ead8', 0, 0.04, -0.02); }
  else if (name === 'battleaxe') { b.add(C(0.03, 0.035, 1.05, 7), wood, 0, 0.42, 0); for (const sd of [-1, 1]) b.add(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 14, 1, false, 0, Math.PI), steel, 0, 0.86, sd * 0.06, 0, sd > 0 ? 0 : Math.PI, Math.PI / 2, 1, 1, 1, 0.08); b.add(C(0.05, 0.05, 0.16, 8), dark, 0, 0.86, 0).add(CO(0.035, 0.12, 6), steel, 0, 1.0, 0); }
  else if (name === 'rifle') { b.add(B(0.07, 0.32, 0.13), wood, 0, -0.12, -0.02, 0.18, 0, 0).add(B(0.065, 0.42, 0.09), '#3a3f46', 0, 0.2, 0).add(C(0.017, 0.02, 0.72, 8), '#2c3036', 0, 0.76, 0.012).add(C(0.03, 0.03, 0.06, 8), '#2c3036', 0, 1.13, 0.012)
      .add(C(0.032, 0.032, 0.3, 10), '#1f2328', 0, 0.3, 0.085).add(C(0.04, 0.032, 0.05, 10), '#1f2328', 0, 0.47, 0.085).add(B(0.02, 0.05, 0.05), '#1f2328', 0, 0.3, 0.05).add(B(0.03, 0.1, 0.03), '#2c3036', 0, 0.05, -0.07, 0.3, 0, 0); }
  else if (name === 'flashlight') { b.add(C(0.036, 0.036, 0.26, 10), '#2f3a4a', 0, 0.06, 0).add(C(0.058, 0.04, 0.09, 12), '#2f3a4a', 0, 0.24, 0).add(C(0.05, 0.05, 0.012, 12), '#fff7cf', 0, 0.29, 0, 0, 0, 0, 1, 1, 1, 0).add(B(0.025, 0.05, 0.012), '#d8432f', 0, 0.1, 0.036); }
  else if (name === 'meat') { b.add(C(0.012, 0.012, 0.9, 5), wood, 0, 0.3, 0).add(S(0.1, 10, 8), '#9a3a2a', 0, 0.62, 0, 0, 0, 0, 1, 1.3, 0.9).add(S(0.05, 8, 6), '#e8d8c0', 0, 0.76, 0); }
  return (TGEO[name] = b.geo());
}
export function toolMesh(name, s = 1) { const m = new THREE.Mesh(toolGeo(name), propMat()); m.castShadow = true; m.scale.setScalar(s); if (name === 'flashlight') { const lens = new THREE.Mesh(new THREE.CircleGeometry(0.048, 12), MATS.lens || (MATS.lens = new THREE.MeshBasicMaterial({ color: '#fffbe0', toneMapped: false }))); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.297; m.add(lens); } return m; }
export function wellMesh() {
  const G = TGEO.well || (TGEO.well = (() => {
    const b = new Bld(), r = mulberry(31);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; b.add(B(0.38, 0.32, 0.22), '#8d8a82', Math.cos(a) * 0.72, 0.16, Math.sin(a) * 0.72, 0, -a, 0, 1, 1, 1, 0.3); b.add(B(0.36, 0.3, 0.22), '#9a968c', Math.cos(a + 0.22) * 0.72, 0.46, Math.sin(a + 0.22) * 0.72, 0, -a - 0.22, (r() - 0.5) * 0.06, 1, 1, 1, 0.3); }
    b.add(C(0.62, 0.62, 0.04, 20), '#1b3348', 0, 0.42, 0, 0, 0, 0, 1, 1, 1, 0.05);
    for (const s of [-1, 1]) b.add(B(0.1, 1.5, 0.1), '#6a4a30', s * 0.72, 1.05, 0);
    b.add(C(0.05, 0.05, 1.6, 8), '#5a3d26', 0, 1.62, 0, 0, 0, Math.PI / 2).add(C(0.004, 0.004, 0.9, 3), '#cdbb95', 0.1, 1.15, 0);
    b.add(C(0.13, 0.1, 0.18, 10), '#6a4a30', 0.1, 0.72, 0).add(new THREE.TorusGeometry(0.12, 0.012, 4, 12), '#555', 0.1, 0.81, 0, Math.PI / 2, 0, 0);
    for (const s of [-1, 1]) b.add(B(1.9, 0.05, 0.8), '#4a3324', 0, 2.0, s * 0.32, s * 0.55, 0, 0);
    return b.geo();
  })());
  const m = new THREE.Mesh(G, vcMat('well', { roughness: 0.9 })); m.castShadow = true; m.receiveShadow = true; m.userData.noBatch = true; return m;
}
// a leather vest worn over the bean body when you craft armour
export function armorMesh() {
  const G = TGEO.armor || (TGEO.armor = (() => {
    const b = new Bld();
    // an open leather vest: covers the back and sides, open over the belly, with a collar and buckles
    b.add(new THREE.SphereGeometry(0.455, 26, 12, Math.PI / 2 + 0.55, Math.PI * 2 - 1.1, Math.PI * 0.2, Math.PI * 0.5), '#7a5233', 0, -0.1, 0, 0, 0, 0, 1, 1.12, 0.97, 0.3);
    b.add(new THREE.TorusGeometry(0.25, 0.045, 6, 20, Math.PI * 1.4), '#5a3a22', 0, 0.3, -0.02, Math.PI / 2, 0, Math.PI * 0.8);
    for (const s of [-1, 1]) { b.add(B(0.03, 0.5, 0.03), '#4a3020', s * 0.22, -0.08, 0.38, -0.2, 0, s * 0.12); for (let i = 0; i < 3; i++) b.add(B(0.05, 0.03, 0.02), '#c9a227', s * 0.21, 0.08 - i * 0.14, 0.415 - i * 0.012, -0.2, 0, 0); }
    return b.geo();
  })());
  const m = new THREE.Mesh(G, propMat()); m.castShadow = true; return m;
}
// a small oil lantern carried in the left hand at night
export function lanternMesh() {
  const G = TGEO.lantern || (TGEO.lantern = (() => {
    const b = new Bld(), m = '#3a3632';
    b.add(C(0.09, 0.11, 0.035, 8), m, 0, 0, 0).add(C(0.06, 0.1, 0.06, 8), m, 0, 0.24, 0).add(new THREE.TorusGeometry(0.05, 0.01, 4, 10), m, 0, 0.31, 0);
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.78; b.add(C(0.008, 0.008, 0.2, 4), m, Math.cos(a) * 0.085, 0.11, Math.sin(a) * 0.085); }
    return b.geo();
  })());
  const g = new THREE.Group(), frame = new THREE.Mesh(G, propMat()); frame.castShadow = true; g.add(frame);
  const glass = new THREE.Mesh(TGEO.lanternGlass || (TGEO.lanternGlass = new THREE.CylinderGeometry(0.075, 0.075, 0.19, 10)), MATS.lgl || (MATS.lgl = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false })));
  glass.position.y = 0.11; g.add(glass);
  const flame = new THREE.Mesh(TGEO.lanternFlame || (TGEO.lanternFlame = new THREE.SphereGeometry(0.035, 8, 6)), MATS.lfl || (MATS.lfl = new THREE.MeshBasicMaterial({ color: '#fff0b0', toneMapped: false })));
  flame.position.y = 0.1; flame.scale.y = 1.6; g.add(flame);
  g.userData.noBatch = true; return g;
}
