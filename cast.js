// The cast (13.0): Klik the talking instant camera, Count Frame with his flying camera, the three friends and the photographs they are caught in.
import { THREE, CharacterView, rbox } from './gfx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V3 = THREE.Vector3, PI = Math.PI, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), Y = new V3(0, 1, 0);
const M = (c, r = 0.55, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o));
const mesh = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; return m; };
const turn = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); };

// everything directly under `g` that never moves by itself becomes one or two meshes (its colours go into the points)
export function bake(g, ...keep) {
  const K = new Map(), out = []; for (const m of [...g.children]) { if (!m.isMesh || keep.includes(m) || m.material.transparent || !m.material.isMeshStandardMaterial || m.material.emissiveIntensity > 1 || m.material.userData.live || m.children.length) continue; const q = m.material, k = (q.metalness > 0.4 ? 'm' : 'n') + (q.roughness < 0.3 ? 0 : q.roughness < 0.5 ? 1 : 2) + (q.side === THREE.DoubleSide ? 'd' : ''); (K.get(k) || K.set(k, []).get(k)).push(m); }
  for (const [k, L] of K) { const G = L.map(m => { m.updateMatrix(); const q = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix), n = q.attributes.position.count, c = new Float32Array(n * 3), C = m.material.color; for (let i = 0; i < n; i++) { c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; } for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal') q.deleteAttribute(a); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.remove(m); return q; }), q = L[0].material, m = new THREE.Mesh(mergeGeometries(G), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: L.reduce((a, b) => a + b.material.roughness, 0) / L.length, metalness: q.metalness, side: q.side })); m.castShadow = m.receiveShadow = true; g.add(m); out.push(m); }
  return out;
}

/* ---------------- who is who ---------------- */
export const LOOKS = {
  // the three friends of the story: a boy as round as a balloon, a girl as tall as a lamp post, and a frog who cooks
  blue: { c: '#4f9dff', k: 'human', head: 'real', fs: 'round', build: 'round', skin: '#eab58a', hair: 'curly', hairc: '#6b3f22', iris: '#5a3a22', hat: 'none', fit: 'scarf', eyes: 'round', pants: 'jeans', pantc: '#24314f', shoe: '#2d3445' },
  yellow: { c: '#ffd04d', k: 'human', head: 'real', fs: 'oval', build: 'tall', skin: '#c08050', hair: 'buns', hairc: '#1d1a1c', iris: '#5a3a22', hat: 'none', fit: 'stripes', eyes: 'lash', acc: 'glasses', pants: 'jeans', pantc: '#3d5a8c', shoe: '#8a4b2a' },
  green: { c: '#3fcf86', k: 'human', head: 'frog', build: 'short', skin: '#6fbf4a', iris: '#d8b02a', hat: 'chef', fit: 'backpack', eyes: 'round', pants: 'shorts', pantc: '#c8b28a', shoe: '#2d3445' }
};
export const INK = { hero: '#ff9a5c', klik: '#4fd8c8', count: '#e0697f', blue: '#6fb0ff', yellow: '#ffd35a', green: '#5fdc9a' };

/* ---------------- an arm in two pieces from shoulder to hand ---------------- */
class Arm {
  constructor(parent, up, low, r, mat, hand) { this.l1 = up; this.l2 = low; const g = new THREE.CylinderGeometry(r, r * 0.86, 1, 10).translate(0, 0.5, 0).rotateX(PI / 2); this.a = mesh(g, mat); this.b = mesh(g, mat); this.e = mesh(new THREE.SphereGeometry(r * 1.02, 10, 8), mat); this.h = hand; parent.add(this.a, this.b, this.e, hand); this.v = new V3(); this.m = new V3(); this.q = new V3(); }
  // everything in the parent's space; pole: which way the elbow points
  set(s, t, pole) {
    const d = this.v.copy(t).sub(s), L = this.l1 + this.l2, len = Math.min(d.length(), L * 0.995); d.normalize(); const x = (this.l1 * this.l1 - this.l2 * this.l2 + len * len) / (2 * len), y = Math.sqrt(Math.max(0, this.l1 * this.l1 - x * x));
    const p = this.q.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(), el = this.m.copy(s).addScaledVector(d, x).addScaledVector(p, y); this.a.position.copy(s); this.b.position.copy(el); this.e.position.copy(el); const end = this.h.position.copy(s).addScaledVector(d, len);
    this.a.scale.z = this.l1; this.b.scale.z = this.l2; this.a.up.copy(Y); this.b.up.copy(Y); look(this.a, el); look(this.b, end);
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
// turn an object (in its parent's space) so that +Z points at p
function look(o, p) { _m.lookAt(p, o.position, Math.abs(p.y - o.position.y) > 0.98 * p.distanceTo(o.position) ? new V3(0, 0, 1) : Y); o.quaternion.setFromRotationMatrix(_m); }

/* ---------------- Klik ---------------- */
export class Klik {
  constructor(scene, o = {}) {
    this.id = 'klik'; this.scene = scene; const g = this.g = new THREE.Group(), b = this.b = new THREE.Group(); g.add(b); this.k = o.scale || 1; g.scale.setScalar(this.k);
    const cream = M('#fff1d8', 0.42), teal = M('#1fae9f', 0.4), deep = M('#14776d', 0.5), dark = M('#262b37', 0.35), brass = M('#e8b04a', 0.3, { metalness: 0.75 }), coral = M('#ff7a4d', 0.4);
    b.add(mesh(rbox(0.66, 0.44, 0.34, 0.1, 3), cream, 0, 0.05, 0), mesh(rbox(0.7, 0.13, 0.42, 0.05, 2), teal, 0, -0.17, 0.02), mesh(rbox(0.3, 0.07, 0.2, 0.03), teal, -0.12, 0.29, 0), mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.05, 16), coral, 0.2, 0.29, 0.03));
    // the mouth is the slot the pictures come out of
    b.add(this.gum = mesh(rbox(0.56, 0.1, 0.34, 0.03), dark, 0, -0.235, 0.02)); this.jaw = new THREE.Group(); this.jaw.position.set(0, -0.23, -0.14); b.add(this.jaw); this.jaw.add(mesh(rbox(0.66, 0.085, 0.4, 0.04, 2), deep, 0, -0.04, 0.16)); this.print = mesh(rbox(0.4, 0.012, 0.34, 0.005), M('#ffffff', 0.7), 0, 0.014, 0.2); this.jaw.add(this.print);
    // one big eye
    const eye = this.eye = new THREE.Group(); eye.position.set(0, 0.06, 0.17); b.add(eye); eye.add(mesh(new THREE.CylinderGeometry(0.2, 0.215, 0.12, 32).rotateX(PI / 2), dark, 0, 0, 0.03), mesh(new THREE.TorusGeometry(0.2, 0.024, 12, 40), brass, 0, 0, 0.09));
    this.ball = mesh(new THREE.SphereGeometry(0.182, 28, 20), M('#ffffff', 0.18), 0, 0, 0.055); this.ball.scale.z = 0.62; eye.add(this.ball); this.iris = new THREE.Group(); eye.add(this.iris);
    const disc = (r, m, z) => { const q = mesh(new THREE.SphereGeometry(r, 22, 14), m, 0, 0, z); q.scale.z = 0.42; q.castShadow = false; return q; }; this.iris.add(disc(0.1, M('#2b8fd8', 0.25), 0), disc(0.06, M('#0b0e16', 0.1), 0.021)); const hl = mesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0.034, 0.038, 0.047); hl.castShadow = false; this.iris.add(hl);
    const lidG = new THREE.SphereGeometry(0.194, 26, 12, 0, PI * 2, 0, PI / 2), lid = s => { const p = new THREE.Group(); p.position.z = 0.05; const q = mesh(lidG, cream); q.scale.set(1, 1, 0.66); if (s < 0) q.rotation.x = PI; p.add(q); eye.add(p); return p; }; this.lidU = lid(1); this.lidD = lid(-1);
    this.brow = mesh(rbox(0.25, 0.045, 0.05, 0.02), dark, 0, 0.29, 0.2); b.add(this.brow);
    // flash and viewfinder
    this.lamp = M('#fff6da', 0.2, { emissive: '#ffe9a8', emissiveIntensity: 0.25 }); this.lamp.userData.live = 1; b.add(mesh(rbox(0.16, 0.1, 0.05, 0.025), this.lamp, 0.23, 0.17, 0.17), mesh(rbox(0.1, 0.08, 0.04, 0.02), M('#8fdcff', 0.12), -0.25, 0.17, 0.17));
    // the propeller
    const rot = this.rot = new THREE.Group(); rot.position.set(-0.12, 0.42, 0); b.add(mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.14, 8), brass, -0.12, 0.36, 0)); rot.add(mesh(new THREE.SphereGeometry(0.04, 12, 8), coral)); for (const s of [0, PI]) { const p = mesh(rbox(0.3, 0.014, 0.075, 0.006), coral, Math.cos(s) * 0.17, 0, 0); p.rotation.x = s ? -0.35 : 0.35; rot.add(p); } b.add(rot);
    const blur = mesh(new THREE.CircleGeometry(0.33, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb59a', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), -0.12, 0.425, 0); blur.castShadow = false; b.add(blur);
    const hand = () => mesh(new THREE.SphereGeometry(0.058, 14, 10), cream); bake(b, this.brow); bake(this.jaw, this.print); bake(eye, this.ball); bake(this.iris); bake(rot); this.arms = [-1, 1].map(s => new Arm(b, 0.17, 0.17, 0.026, dark, hand()));
    // a small shining star for a flash of light
    this.t = Math.random() * 9; this.blink = 0; this.bt = 2; this.talk = 0; this.op = 0; this.mood = ''; this.act = 'idle'; this.pos = new V3(); this.vel = new V3(); this.yaw = 0; this.pit = 0; this.at = null; this.fl = 0; this.lx = this.ly = 0; this.seen = 1; scene.add(g);
  }
  flash() { this.fl = 1; }
  // look: a point in the world, or nothing
  update(dt, look2 = this.at) {
    this.t += dt; const t = this.t, g = this.g, b = this.b, m = this.mood; g.position.copy(this.pos); g.position.y += Math.sin(t * 2.3) * 0.05 * this.k; const fast = Math.min(1, this.vel.length() / 9);
    if (look2) { const dx = look2.x - this.pos.x, dy = look2.y - this.pos.y, dz = look2.z - this.pos.z, w = Math.atan2(dx, dz), p = Math.atan2(dy, Math.hypot(dx, dz)); let d = w - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 5); this.pit += (cl(-p, -0.7, 0.7) - this.pit) * Math.min(1, dt * 5); this.lx += (cl(d * 0.9, -1, 1) - this.lx) * Math.min(1, dt * 12); this.ly += (cl(p * 0.8, -1, 1) - this.ly) * Math.min(1, dt * 12); }
    // leans into the flight, trembles when he is afraid, sinks a little when he is sad
    const fz = this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw), fx = this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw), sh = m === 'scared' ? Math.sin(t * 46) * 0.03 : 0;
    b.rotation.set(this.pit * 0.75 + cl(fz * 0.05, -0.5, 0.5) + (m === 'sad' ? 0.22 : 0) + this.op * -0.05, 0, cl(-fx * 0.05, -0.5, 0.5) + Math.sin(t * 1.7) * 0.05 + sh); b.position.set(sh * 0.6, m === 'sad' ? -0.05 : 0, 0); g.rotation.y = this.yaw; this.rot.rotation.y += dt * (26 + fast * 26);
    this.op += (cl(this.talk) - this.op) * Math.min(1, dt * 26); this.jaw.rotation.x = 0.04 + this.op * 0.42; this.jaw.position.y = -0.23 - this.op * 0.045; this.print.position.z = 0.2 + (this.show || 0) * 0.3;
    this.bt -= dt; if (this.bt < 0) { this.blink = 0.15; this.bt = 1.6 + Math.random() * 3.4; } if (this.blink > 0) this.blink -= dt; this.fl = Math.max(0, this.fl - dt * 3.2);
    const shut = this.blink > 0 || this.fl > 0.5 ? 1 : m === 'scared' ? -0.12 : m === 'happy' ? 0.3 : m === 'sad' ? 0.36 : m === 'angry' ? 0.3 : 0.1, a = PI / 2 * (1 - shut); this.uL = (this.uL ?? a) + (a - (this.uL ?? a)) * Math.min(1, dt * 24); this.lidU.rotation.x = -this.uL * 0.86 - 0.06; this.lidD.rotation.x = (m === 'happy' ? 0.72 : 1) * this.uL * 0.9 + 0.06;
    this.iris.position.set(this.lx * 0.055, this.ly * 0.05, 0.142 - (this.lx * this.lx + this.ly * this.ly) * 0.018); this.iris.scale.setScalar(m === 'scared' ? 0.78 : 1 + this.op * 0.04); this.brow.position.y = 0.285 + (m === 'scared' ? 0.05 : m === 'angry' ? -0.03 : 0) + this.op * 0.012; this.brow.rotation.z = m === 'sad' ? 0.3 : m === 'angry' ? -0.3 : Math.sin(t * 0.9) * 0.05;
    this.lamp.emissiveIntensity = 0.25 + this.fl * 14;
    // hands
    const A = this.act; this.arms.forEach((arm, i) => { const s = i ? 1 : -1, w = Math.sin(t * 9 + i) * 0.05, S = new V3(s * 0.33, -0.08, 0.02), H = new V3(s * 0.46, -0.32 + Math.sin(t * 2 + i) * 0.02, 0.1); if (A === 'wave' && i) H.set(0.56, 0.2 + w * 1.6, 0.1); else if (A === 'cheer') H.set(s * 0.52, 0.22 + w, 0.08); else if (A === 'point' && i) H.set(0.3, -0.02, 0.36); else if (A === 'hide') H.set(s * 0.1, 0.03, 0.34); else if (A === 'clap') H.set(s * (0.07 + Math.abs(Math.sin(t * 11)) * 0.12), -0.22, 0.33); else if (this.talk > 0) H.set(s * (0.44 + w * 0.5), -0.16 + Math.sin(t * 7 + i * 2) * 0.07, 0.22); arm.H = (arm.H || H.clone()).lerp(H, Math.min(1, dt * 12)); arm.set(S, arm.H, new V3(s, -0.6, -0.6)); });
  }
  set visible(on) { this.g.visible = on; } get visible() { return this.g.visible; }
  dispose() { this.scene.remove(this.g); }
}

/* ---------------- the Count ---------------- */
export class Count {
  constructor(scene) {
    this.id = 'count'; this.scene = scene; const g = this.g = new THREE.Group(), coat = M('#2c2546', 0.62), plum = M('#7a2347', 0.6, { side: THREE.DoubleSide }), skin = M('#f1dcc6', 0.55), black = M('#1b1828', 0.42), brass = M('#e3a93f', 0.28, { metalness: 0.8 }), white = M('#fbf7ee', 0.6);
    const lathe = (P, m, a = 0, n = PI * 2) => { const q = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(P.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(36), 44, a, n), m); return q; };
    const B = this.body = new THREE.Group(); g.add(B); B.add(lathe([[0.6, 0], [0.54, 0.22], [0.43, 0.6], [0.33, 1.02], [0.33, 1.3], [0.37, 1.52], [0.33, 1.68], [0.16, 1.79], [0.09, 1.84]], coat), mesh(new THREE.TorusGeometry(0.6, 0.03, 8, 44).rotateX(PI / 2), brass, 0, 0.03, 0));
    this.cape = lathe([[0.86, 0.12], [0.72, 0.6], [0.5, 1.2], [0.43, 1.55], [0.34, 1.72], [0.2, 1.82]], plum, PI * 0.62, PI * 0.76); B.add(this.cape); for (let i = 0; i < 4; i++) B.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), brass, 0, 0.86 + i * 0.19, 0.345 + (i > 2 ? 0.03 : i * 0.005)));
    const ruff = mesh(new THREE.TorusGeometry(0.15, 0.06, 10, 28).rotateX(PI / 2), white, 0, 1.83, 0); B.add(ruff); for (const s of [-1, 1]) B.add(mesh(new THREE.ConeGeometry(0.07, 0.15, 10), plum, s * 0.08, 1.77, 0.23, 0, 0, s * PI / 2)); B.add(mesh(new THREE.SphereGeometry(0.036, 10, 8), brass, 0, 1.77, 0.25));
    const H = this.head = new THREE.Group(); H.position.set(0, 1.9, 0); B.add(H); const sk = mesh(new THREE.SphereGeometry(0.29, 34, 26), skin, 0, 0.24, 0); sk.scale.set(0.86, 1.14, 0.9); H.add(sk, mesh(new THREE.CapsuleGeometry(0.036, 0.12, 6, 14), skin, 0, 0.2, 0.29, 0.5));
    for (const s of [-1, 1]) H.add(mesh(new THREE.SphereGeometry(0.055, 12, 10), skin, s * 0.25, 0.23, 0));
    this.pup = []; this.lid = []; this.br = []; const eb = M('#17131f', 0.2); for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.066, 18, 14), M('#ffffff', 0.2), s * 0.1, 0.3, 0.215); e.scale.set(1, 1.12, 0.6); H.add(e); const p = mesh(new THREE.SphereGeometry(0.03, 12, 10), eb, s * 0.1, 0.3, 0.25); p.scale.z = 0.5; H.add(p); this.pup.push(p); const l = new THREE.Group(); l.position.set(s * 0.1, 0.3, 0.213); const q = mesh(new THREE.SphereGeometry(0.072, 18, 8, 0, PI * 2, 0, PI / 2), M('#dcc0a8', 0.6)); q.scale.set(1.02, 1.14, 0.66); l.add(q); H.add(l); this.lid.push(l); const b = mesh(rbox(0.13, 0.026, 0.03, 0.012), black, s * 0.105, 0.405, 0.24); H.add(b); this.br.push(b); }
    // the monocle is a lens
    H.add(mesh(new THREE.TorusGeometry(0.086, 0.014, 10, 32), brass, 0.1, 0.3, 0.262)); const gl = mesh(new THREE.CircleGeometry(0.082, 28), new THREE.MeshStandardMaterial({ color: '#cfeaff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22 }), 0.1, 0.3, 0.27); gl.castShadow = false; H.add(gl);
    // moustache and mouth
    for (const s of [-1, 1]) { const t = mesh(new THREE.TorusGeometry(0.075, 0.021, 8, 18, PI * 0.95), black, s * 0.078, 0.115, 0.255); t.rotation.set(0, s * 0.35, s > 0 ? PI * 1.02 : PI * 1.02 - 0.08); H.add(t); } this.mouth = mesh(new THREE.SphereGeometry(0.05, 16, 12), M('#54182a', 0.5), 0, 0.045, 0.232); this.mouth.scale.set(1.1, 0.12, 0.45); H.add(this.mouth); H.add(mesh(new THREE.ConeGeometry(0.03, 0.11, 10), black, 0, -0.045, 0.235, PI + 0.25));
    const hat = this.hat = new THREE.Group(); hat.position.set(0, 0.485, -0.01); H.add(hat); hat.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.028, 40), black), mesh(new THREE.CylinderGeometry(0.29, 0.255, 0.56, 36), black, 0, 0.29, 0), mesh(new THREE.CylinderGeometry(0.262, 0.259, 0.09, 36), plum, 0, 0.065, 0), mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 20).rotateX(PI / 2), brass, 0.12, 0.1, 0.24, 0, 0.45)); hat.rotation.z = -0.08;
    bake(B, this.cape); bake(H, ...this.pup, ...this.br, this.mouth); bake(hat);
    const glove = () => { const q = new THREE.Group(); q.add(mesh(new THREE.SphereGeometry(0.085, 16, 12), white)); for (let i = 0; i < 3; i++) q.add(mesh(new THREE.CapsuleGeometry(0.022, 0.07, 4, 8), white, (i - 1) * 0.045, -0.01, 0.1, PI / 2)); q.add(mesh(new THREE.CapsuleGeometry(0.022, 0.05, 4, 8), white, 0.08, 0.03, 0.04, PI / 2, 0, -0.7)); return q; };
    this.arms = [-1, 1].map(s => new Arm(B, 0.44, 0.46, 0.072, coat, glove()));
    // the rubber bulb that sets the big flash off
    this.bulb = new THREE.Group(); this.bulb.add(mesh(new THREE.SphereGeometry(0.075, 14, 12), M('#b3324c', 0.45)), mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), brass, 0, 0.1, 0)); this.bulb.position.set(0, 0.08, 0.05); this.arms[1].h.add(this.bulb); this.bulb.visible = false;
    this.t = 0; this.talk = 0; this.op = 0; this.mood = ''; this.act = 'idle'; this.pos = new V3(); this.yaw = 0; this.hy = 0; this.hp = 0; this.at = null; this.blink = 0; this.bt = 2; scene.add(g);
  }
  update(dt) {
    this.t += dt; const t = this.t, g = this.g, m = this.mood; g.position.copy(this.pos); g.rotation.y = this.yaw; this.body.scale.y = 1 + Math.sin(t * 1.6) * 0.006; this.body.rotation.x = m === 'sad' ? 0.1 : m === 'proud' ? -0.05 : 0; this.cape.rotation.x = Math.sin(t * 1.3) * 0.02;
    let hy = 0, hp = m === 'sad' ? 0.36 : 0; if (this.at) { const dx = this.at.x - this.pos.x, dz = this.at.z - this.pos.z, dy = this.at.y - this.pos.y - 2.15; let d = Math.atan2(dx, dz) - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); hy = cl(d, -1.1, 1.1); hp = cl(-Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.7); } this.hy += (hy - this.hy) * Math.min(1, dt * 4); this.hp += (hp - this.hp) * Math.min(1, dt * 4); this.head.rotation.set(this.hp * 0.8 - this.op * 0.06, this.hy * 0.8, Math.sin(t * 0.8) * 0.02);
    this.op += (cl(this.talk) - this.op) * Math.min(1, dt * 24); this.mouth.scale.set(1.1 - this.op * 0.25, 0.12 + this.op * 1.0, 0.45); this.mouth.position.y = 0.045 - this.op * 0.022; this.hat.position.y = 0.485 + this.op * 0.008;
    this.bt -= dt; if (this.bt < 0) { this.blink = 0.16; this.bt = 2 + Math.random() * 3.5; } if (this.blink > 0) this.blink -= dt; const sh = this.blink > 0 ? 1 : m === 'wide' ? 0 : m === 'sad' ? 0.5 : m === 'angry' ? 0.34 : 0.4; this.lid.forEach(l => { const a = -(1 - sh) * 1.45; l.rotation.x += (a - l.rotation.x) * Math.min(1, dt * 22); });
    this.br.forEach((b, i) => { const s = i ? 1 : -1, r = m === 'angry' ? -0.42 : m === 'sad' ? 0.45 : m === 'wide' ? 0.16 : -0.12; b.rotation.z += (-s * r - b.rotation.z) * Math.min(1, dt * 8); b.position.y += ((m === 'wide' ? 0.45 : m === 'angry' ? 0.385 : 0.405) - b.position.y) * Math.min(1, dt * 8); }); this.pup.forEach((p, i) => { p.position.x = (i ? 0.1 : -0.1) + this.hy * 0.018; p.position.y = 0.3 - this.hp * 0.03; });
    const A = this.act; this.bulb.visible = A === 'squeeze' || this.bulbOn; this.arms.forEach((arm, i) => { const s = i ? 1 : -1, S = new V3(s * 0.33, 1.6, 0), H = new V3(s * 0.4, 0.92 + Math.sin(t * 1.6 + i) * 0.01, 0.16), P = new V3(s * 0.8, -0.2, -0.7); if (A === 'spread') H.set(s * 0.92, 1.5 + Math.sin(t * 2) * 0.03, 0.3); else if (A === 'point' && i) H.set(0.42, 1.66, 0.84); else if (A === 'heart') { if (i) H.set(0.02, 1.42, 0.42); } else if ((A === 'squeeze' || this.bulbOn) && i) { H.set(0.46, 1.62, 0.52); P.set(1, -0.6, 0); } else if (A === 'chin' && i) { H.set(0.09, 1.82, 0.34); P.set(0.7, -1, 0); } else if (A === 'open') H.set(s * 0.5, 1.24, 0.6); else if (A === 'behind') { H.set(s * 0.12, 1.0, -0.42); P.set(s, 0, -0.2); } else if (this.talk > 0 && !i === !(Math.floor(t * 0.4) % 2)) H.set(s * 0.48, 1.42 + Math.sin(t * 5) * 0.07, 0.52); arm.H = (arm.H || H.clone()).lerp(H, Math.min(1, dt * 6)); arm.set(S, arm.H, P); arm.h.rotation.set(-0.5, 0, 0); });
    if (this.bulb.visible) this.bulb.scale.setScalar(1 - (this.press || 0) * 0.3);
  }
  set visible(on) { this.g.visible = on; } get visible() { return this.g.visible; }
  dispose() { this.scene.remove(this.g); }
}

/* ---------------- the Obscura: a bellows camera as big as a house, held up by four propellers ---------------- */
export class Obscura {
  constructor(scene) {
    this.scene = scene; const g = this.g = new THREE.Group(), wood = M('#8a5230', 0.5), dark = M('#5c3420', 0.6), brass = M('#e3a93f', 0.3, { metalness: 0.8 }), black = M('#1e1b2b', 0.5), fold = M('#7a2347', 0.75), fold2 = M('#571a34', 0.8);
    g.add(mesh(rbox(9.4, 7.6, 2.8, 0.3, 2), wood, 0, 0, -4.4), mesh(rbox(9.8, 0.5, 3.1, 0.12), brass, 0, 3.7, -4.4), mesh(rbox(9.8, 0.5, 3.1, 0.12), brass, 0, -3.7, -4.4)); for (const s of [-1, 1]) g.add(mesh(rbox(0.5, 7.4, 3.1, 0.12), brass, s * 4.7, 0, -4.4));
    for (let i = 0; i < 11; i++) { const k = i / 10, w = 8.6 - k * 3.4 + (i % 2 ? 0.55 : 0), h = 6.9 - k * 2.4 + (i % 2 ? 0.55 : 0); g.add(mesh(rbox(w, h, 0.62, 0.06), i % 2 ? fold : fold2, 0, 0, -2.75 + i * 0.6)); }
    g.add(mesh(rbox(6.2, 5.4, 0.8, 0.2, 2), wood, 0, 0, 4), mesh(rbox(6.5, 0.36, 1, 0.1), brass, 0, 2.6, 4), mesh(rbox(6.5, 0.36, 1, 0.1), brass, 0, -2.6, 4), mesh(rbox(3, 0.6, 10.6, 0.15), dark, 0, -3.7, 0.3)); for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 7.6, 12).rotateX(PI / 2), brass, s * 1.9, -3.2, 0.5));
    // the lens
    const L = this.lens = new THREE.Group(); L.position.set(0, 0, 4.4); g.add(L); const tube = (r0, r1, d, m, z) => mesh(new THREE.CylinderGeometry(r1, r0, d, 48).rotateX(PI / 2), m, 0, 0, z); L.add(tube(2.2, 2.2, 0.7, brass, 0.2), tube(1.95, 1.9, 1.3, black, 1.1), tube(2.12, 2.12, 0.34, brass, 1.85));
    this.glass = M('#101a3a', 0.06, { emissive: '#ffe9b0', emissiveIntensity: 0, metalness: 0.2 }); const gl = mesh(new THREE.SphereGeometry(1.86, 40, 24, 0, PI * 2, 0, PI / 2).rotateX(PI / 2), this.glass, 0, 0, 1.35); gl.scale.z = 0.36; L.add(gl); this.blades = []; const bs = new THREE.Shape(); bs.moveTo(0, 0); bs.lineTo(2.0, -0.5); bs.absarc(0, 0, 2.0, -0.25, 0.85, false); bs.lineTo(0, 0); const bg = new THREE.ShapeGeometry(bs, 10); for (let i = 0; i < 8; i++) { const p = new THREE.Group(); p.rotation.z = i / 8 * PI * 2; const q = mesh(bg, M(i % 2 ? '#2a2740' : '#353150', 0.4, { side: THREE.DoubleSide }), 0, 0, 2.03 + i * 0.004); q.castShadow = false; p.add(q); L.add(p); this.blades.push(q); }
    this.star = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#fff3cf', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.star.position.set(0, 0, 3.4); this.star.scale.setScalar(26); L.add(this.star);
    // propellers
    this.props = []; for (const x of [-1, 1]) for (const z of [-5.6, 3.4]) { const p = new THREE.Group(); p.position.set(x * 6.6, 3.2, z); g.add(p, mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.4, 10), dark, x * 6.6, 2.1, z), mesh(rbox(3.4, 0.4, 0.5, 0.1), dark, x * 5.2, 1.2, z)); p.add(mesh(new THREE.SphereGeometry(0.36, 16, 12), brass)); for (let i = 0; i < 3; i++) { const q = new THREE.Group(); q.rotation.y = i / 3 * PI * 2; q.add(mesh(rbox(2.3, 0.07, 0.5, 0.03), brass, 1.3, 0, 0, 0.3)); p.add(q); } const bl = mesh(new THREE.CircleGeometry(2.5, 36).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false }), 0, 0.02, 0); bl.castShadow = false; p.add(bl); this.props.push(p); }
    // where he stands
    g.add(mesh(rbox(4.6, 0.3, 3.4, 0.1), dark, 0, 4.1, -3.6)); const rail = (x, z, w, d) => g.add(mesh(rbox(w, 0.12, d, 0.04), brass, x, 5.1, z)); rail(0, -2, 4.6, 0.12); rail(-2.25, -3.6, 0.12, 3.3); rail(2.25, -3.6, 0.12, 3.3); for (const x of [-2.25, -0.8, 0.8, 2.25]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), brass, x, 4.6, -2));
    for (const s of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.42, 18, 14), M('#fff0c4', 0.3, { emissive: '#ffcf6a', emissiveIntensity: 2.2 }), s * 3.6, 4.5, -3.1); l.castShadow = false; g.add(l, mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.34, 14), brass, s * 3.6, 4.08, -3.1)); }
    bake(g); this.props.forEach(p => bake(p)); bake(L, gl);
    this.t = 0; this.iris = 0; this.charge = 0; this.pos = new V3(); this.yaw = 0; this.pit = 0; this.stand = new V3(0, 4.25, -3.1); scene.add(g);
  }
  update(dt) { this.t += dt; const t = this.t; this.g.position.copy(this.pos); this.g.position.y += Math.sin(t * 0.7) * 0.35; this.g.rotation.set(this.pit, this.yaw, Math.sin(t * 0.5) * 0.02, 'YXZ'); for (const [i, p] of this.props.entries()) p.rotation.y += dt * (i % 2 ? -17 : 17); this.blades.forEach(b => { b.position.x = this.iris * 1.9; b.rotation.z = this.iris * 0.6; }); this.glass.emissiveIntensity = this.charge * 5; this.star.material.opacity = cl(this.charge * 1.1); this.star.scale.setScalar(10 + this.charge * 34); }
  // the place on the balcony, in the world
  place(out = new V3()) { this.g.updateMatrixWorld(true); return out.copy(this.stand).applyMatrix4(this.g.matrixWorld); }
  eye(out = new V3()) { this.g.updateMatrixWorld(true); return out.set(0, 0, 7).applyMatrix4(this.g.matrixWorld); }
  dispose() { this.scene.remove(this.g); }
}
let GLOW = null;
export function glowTex() { if (GLOW) return GLOW; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.16, 'rgba(255,246,214,.85)'); r.addColorStop(0.45, 'rgba(255,220,150,.22)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return GLOW = new THREE.CanvasTexture(c); }

/* ---------------- a friend (or you) on the stage ---------------- */
const _r = new V3(), _f = new V3();
export class Bean {
  constructor(scene, look, o = {}) { this.id = o.id || 'hero'; this.v = new CharacterView(scene, look, null); this.pos = new V3(); this.vel = new V3(); this.yaw = 0; this.at = null; this.act = 'idle'; this.mood = ''; this.talk = 0; this.t = Math.random() * 7; this.to = null; this.y0 = 0; this.vy = 0; this.air = false; this.fall = false; this.H = [null, null]; this.sz = o.sz || 1; this.partner = null; this.flopQ = null; }
  // how high above the middle of the body the face is
  get headY() { const p = this.v.person; return p ? (p.D.hy + 0.42 * p.D.hs) * this.sz : 0; }
  put(x, y, z, yaw = 0) { this.pos.set(x, y + 0.68 * this.sz, z); this.y0 = this.pos.y; this.yaw = yaw; this.v.yaw = yaw; this.H = [null, null]; this.to = null; this.vel.set(0, 0, 0); this.air = false; return this; }
  walk(x, z, sp = 2.4, then) { this.to = { x, z, sp, then }; return this; }
  hop(v = 4.2) { this.vy = v; this.air = true; return this; }
  face(p) { this.yaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); return this; }
  update(dt) {
    this.t += dt; const t = this.t; if (this.to) { const dx = this.to.x - this.pos.x, dz = this.to.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.08) { const f = this.to.then; this.to = null; this.vel.x = this.vel.z = 0; if (f) f(); } else { const s = Math.min(this.to.sp, d * 6 + 0.4); this.vel.x = dx / d * s; this.vel.z = dz / d * s; this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 9); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; } } else { this.vel.x = this.vel.z = 0; }
    if (this.air) { this.vy -= 18 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.y0 && this.vy < 0 && !this.fall) { this.pos.y = this.y0; this.air = false; this.vy = 0; } } this.vel.y = this.vy;
    const z = this.sz, r = _r.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw)), f = _f.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), A = this.act, wk = Math.hypot(this.vel.x, this.vel.z), hands = [-1, 1].map((s, i) => {
      const w = Math.sin(t * 10 + i) * 0.07; let a = s * 0.47, u = -0.2 + Math.sin(t * 2.2 + i) * 0.012, q = 0.1 + (wk > 0.3 ? Math.sin(t * 9 + i * PI) * 0.16 : 0);
      if (A === 'wave' && i) { a = 0.52 + w; u = 0.68; q = 0.1; } else if (A === 'cheer') { a = s * 0.44; u = 0.74 + w; q = 0.1; } else if (A === 'hips') { a = s * 0.46; u = -0.16; q = 0.06; } else if (A === 'reach') { a = s * 0.24; u = 0.2 + w * 0.3; q = 0.62; } else if (A === 'up') { a = s * 0.3; u = 0.86; q = 0.18; } else if (A === 'point' && i) { a = 0.2; u = 0.16; q = 0.66; } else if (A === 'face') { a = s * 0.17; u = 0.3; q = 0.44; } else if (A === 'belly') { a = s * 0.16; u = -0.2; q = 0.47; } else if (A === 'hug') { a = s * 0.2; u = 0.02; q = 0.6; } else if (A === 'cloth') { a = s * 0.42; u = -0.3 + w * 0.4; q = 0.2; } else if (A === 'lantern' && i) { a = 0.4; u = 0.16 + w * 0.2; q = 0.42; } else if (this.talk > 0 && A === 'idle' && i === Math.floor(t * 0.7) % 2) { u = 0.1 + Math.sin(t * 6) * 0.1; q = 0.34; a = s * 0.42; }
      const h = new V3(this.pos.x + (r.x * a + f.x * q) * z, this.pos.y + u * z, this.pos.z + (r.z * a + f.z * q) * z); if (this.partner && this.partner.i === i) h.copy(this.partner.p()); const o = this.H[i]; if (!o) this.H[i] = h.clone(); else o.lerp(h, Math.min(1, dt * (wk > 0.3 || this.air ? 26 : 13))); return this.H[i];
    });
    let ly = this.yaw, lp = 0; if (this.at) { const dx = this.at.x - this.pos.x, dz = this.at.z - this.pos.z; ly = Math.atan2(dx, dz); lp = cl(Math.atan2(this.at.y - this.pos.y - (this.headY || 0.4), Math.hypot(dx, dz)), -0.9, 0.9); let d = ly - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (!this.to && Math.abs(d) > 0.9) this.yaw = turn(this.yaw, ly, dt * 5); }
    this.v.mood = this.mood; this.v.voice = this.talk; this.v.update({ pos: this.pos, yaw: this.yaw, vel: this.vel, gvel: new V3(), ground: !this.air, hands, grab: [false, false], dizzy: this.dizzy, cheer: A === 'cheer' && this.mood !== 'sad', sit: !!this.sit, room: this.room || 0, look: lp * 1.4, lookYaw: ly, flop: !!this.flopQ, rot: this.flopQ, emote: this.emote || 0, launched: false, sz: this.sz }, dt);
  }
  set visible(on) { this.v.root.visible = this.v.limbs.visible = on; } get visible() { return this.v.root.visible; }
  dispose() { this.v.dispose(); }
}

/* ---------------- a photograph drifting through the air: the picture on it was really taken ---------------- */
export class Print {
  constructor(scene, tex, o = {}) { this.scene = scene; const g = this.g = new THREE.Group(), k = o.w || 0.8, white = M('#fffdf6', 0.75); g.add(mesh(rbox(k, k * 1.2, 0.018, 0.01), white)); this.pic = mesh(new THREE.PlaneGeometry(k * 0.86, k * 0.86), new THREE.MeshBasicMaterial({ map: tex || null, color: tex ? '#ffffff' : (o.c || '#88a') }), 0, k * 0.09, 0.012); this.pic.castShadow = false; g.add(this.pic); this.back = mesh(new THREE.PlaneGeometry(k * 0.86, k * 0.86), M('#efe6d4', 0.8), 0, k * 0.09, -0.012, 0, PI); g.add(this.back); this.pos = new V3(); this.vel = new V3(); this.t = Math.random() * 6; this.flut = 1; this.rot = null; this.dev = 1; scene.add(g); }
  update(dt) { this.t += dt; const t = this.t; this.pos.addScaledVector(this.vel, dt); this.g.position.copy(this.pos); if (this.flut) { this.g.position.x += Math.sin(t * 2.1) * 0.12 * this.flut; this.g.position.y += Math.sin(t * 3.3) * 0.08 * this.flut; } if (this.rot) this.g.rotation.copy(this.rot); else this.g.rotation.set(Math.sin(t * 2.3) * 0.5 * this.flut, (this.yaw || 0) + Math.sin(t * 1.7) * 0.7 * this.flut, Math.sin(t * 2.9) * 0.3 * this.flut); this.pic.material.color.setScalar(Math.max(0, this.dev)); }
  set visible(on) { this.g.visible = on; } get visible() { return this.g.visible; }
  dispose() { this.scene.remove(this.g); }
}
