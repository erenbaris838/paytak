// The title screen: our name in big letters on the kitchen table of the giant house, friends on one rope all over it, the muffin balloon in
// the air, and a camera that glides to a new place for every page of the menu. The rest of the kitchen is a picture as far away as its walls.
import { THREE, CharacterView } from './gfx.js';
import { plainW } from './arenas.js';
import { Big } from './big.js';
import { Food } from './food.js';
import { table } from './bigkitchen.js';
import { canvasTex } from './kit.js';
import { Bond } from './bond.js';
const PI = Math.PI, V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

// letters as outlines: [outer, hole?], one unit wide or so, 1.2 high
const G = {
  P: [[[0, 0], [0, 1.2], [0.6, 1.2], [0.9, 0.98], [0.9, 0.58], [0.6, 0.36], [0.31, 0.36], [0.31, 0]], [[0.31, 0.62], [0.52, 0.62], [0.6, 0.7], [0.6, 0.86], [0.52, 0.94], [0.31, 0.94]]],
  A: [[[0, 0], [0.33, 1.2], [0.73, 1.2], [1.06, 0], [0.75, 0], [0.69, 0.23], [0.37, 0.23], [0.31, 0]], [[0.43, 0.47], [0.63, 0.47], [0.53, 0.85]]],
  Y: [[[0, 1.2], [0.34, 1.2], [0.5, 0.84], [0.66, 1.2], [1, 1.2], [0.655, 0.52], [0.655, 0], [0.345, 0], [0.345, 0.52]]],
  T: [[[0, 1.2], [0.96, 1.2], [0.96, 0.9], [0.635, 0.9], [0.635, 0], [0.325, 0], [0.325, 0.9], [0, 0.9]]],
  K: [[[0, 0], [0, 1.2], [0.31, 1.2], [0.31, 0.78], [0.62, 1.2], [0.98, 1.2], [0.57, 0.65], [1, 0], [0.64, 0], [0.38, 0.42], [0.31, 0.34], [0.31, 0]]]
};
const round = (P, r, S) => { const n = P.length, at = (a, b, d) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); d = Math.min(d, l * 0.46); return [a[0] + x / l * d, a[1] + y / l * d]; }; for (let i = 0; i < n; i++) { const c = P[i], a = at(c, P[(i + n - 1) % n], r), b = at(c, P[(i + 1) % n], r); i ? S.lineTo(...a) : S.moveTo(...a); S.quadraticCurveTo(c[0], c[1], b[0], b[1]); } S.closePath(); return S; };
export function letterGeo(ch, depth = 0.34) { const [o, h] = G[ch], S = round(o, 0.075, new THREE.Shape()); if (h) S.holes.push(round(h, 0.05, new THREE.Path())); const g = new THREE.ExtrudeGeometry(S, { depth, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.045, bevelOffset: -0.02, bevelSegments: 4, curveSegments: 6 }); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -depth / 2); g.userData.w = b.max.x - b.min.x; return g; }

const NAME = ['P', 'A', 'Y', 'T', 'A', 'K'], COLS = ['#ff6a4d', '#ffb02e', '#4fc46a', '#3f9dff', '#9b6bff', '#ff6fa5'], K = 2.35;
// the walls of the kitchen, seen from here (made in the game itself; how bright they are is worked out so that they look the same again)
const ROOM = {}; export function loadRoom() { const L = new THREE.TextureLoader(); return Promise.all(['f', 'l', 'r', 'b', 'd'].map(k => ROOM[k] || L.loadAsync(new URL('cards/room_' + k + '.webp', document.baseURI).href).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ROOM[k] = t; }))).catch(() => { /* then it is only dark behind the table */ }); }
function room(B) {
  const D = 50, c = [-2, 2.7, 12], wall = (m, x, y, z, rx, ry) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(D * 2, D * 2), m); q.position.set(c[0] + x * D, c[1] + y * D, c[2] + z * D); q.rotation.set(rx, ry, 0); q.userData.noBatch = true; B.root.add(q); }, pic = k => new THREE.MeshBasicMaterial({ map: ROOM[k] || null, color: ROOM[k] ? new THREE.Color(1.25, 1.25, 1.25) : new THREE.Color('#c79a62'), fog: false });
  wall(pic('f'), 0, 0, -1, 0, 0); wall(pic('l'), -1, 0, 0, 0, PI / 2); wall(pic('r'), 1, 0, 0, 0, -PI / 2); wall(pic('b'), 0, 0, 1, 0, PI); wall(new THREE.MeshBasicMaterial({ color: '#b98548', fog: false }), 0, 1, 0, PI / 2, 0); wall(pic('d'), 0, -1, 0, -PI / 2, 0);
}
// a muffin cup, a tea towel, and off it goes
function muffin(B) {
  const g = new THREE.Group(), S = Math.sin, C = Math.cos, mt = (c, r = 0.6, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o)), me = (q, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(q, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; k.userData.noBatch = true; return k; };
  const N = 96, A = [], I = []; for (let j = 0; j <= 3; j++) for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, h = j / 3, r = lerp(1.92, 2.62, h) * (i % 2 ? 1 : 0.955); A.push(S(a) * r, h * 1.55 + (j === 3 ? S(a * 12) * 0.05 : 0), C(a) * r); } for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const s = j * (N + 1) + i, t = s + N + 1; I.push(s, s + 1, t, s + 1, t + 1, t); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); cg.setIndex(I); cg.computeVertexNormals(); g.add(me(cg, mt('#f7a9b9', 0.85, { side: THREE.DoubleSide, flatShading: true, emissive: '#ff7f86', emissiveIntensity: 0.05 })), me(new THREE.CylinderGeometry(1.95, 1.90, 0.36, 40), mt('#c98a4e', 0.9), 0, 0.22, 0));
  const check = canvasTex(256, 256, (c, w) => { const n = 8, q = w / n; c.fillStyle = '#fbf4e6'; c.fillRect(0, 0, w, w); c.fillStyle = 'rgba(200,48,38,.62)'; for (let i = 0; i < n; i += 2) { c.fillRect(i * q, 0, q, w); c.fillRect(0, i * q, w, q); } }, [4, 2]), tw = mt('#ffffff', 0.95, { map: check, side: THREE.DoubleSide }), tg = new THREE.LatheGeometry(new THREE.SplineCurve([[1.05, 3.5], [1.35, 3.9], [2.35, 5.0], [3.0, 6.2], [3.15, 7.2], [2.85, 8.3], [2.05, 9.2], [1.0, 9.7], [0.02, 9.85]].map(p => new THREE.Vector2(...p))).getPoints(30), 48);
  { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), q = 1 + 0.045 * C(a * 8) * clamp((p.getY(i) - 3.4) / 2, 0, 1) - 0.02 * Math.abs(S(a * 4)); p.setX(i, x * q); p.setZ(i, z * q); } tg.computeVertexNormals(); } g.add(me(tg, tw));
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, k = me(new THREE.ConeGeometry(0.34, 1.3, 10), tw, S(a) * 1.35, 3.2, C(a) * 1.35); k.rotation.x = PI; g.add(k); const p = new V3(S(a) * 2.55, 1.5, C(a) * 2.55), q = new V3(S(a) * 1.2, 3.6, C(a) * 1.2), d = q.clone().sub(p), m = me(new THREE.CylinderGeometry(0.045, 0.045, d.length(), 6), mt('#e6d6ae', 0.9)); m.position.copy(p).add(q).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); g.add(m); }
  B.root.add(g); return g;
}
export function titleWorld(B) {
  B.killY = -60; const P = plainW(B, 0); P.grain = 6; const K1 = new Big(B, P, 23), F = new Food(K1); table(P, K1, F, { x: 0, y: 0, z: 0, r: 17, clear: true }); F.finish(); K1.finish(); room(B); B.checkpoint(0, 0, 0, 0, { w: 10, d: 8, hidden: true });
  // the letters
  const L = [], sp = 0.28; let x = 0; for (let i = 0; i < 6; i++) { const g = letterGeo(NAME[i]), w = g.userData.w * K; L.push({ g, x: x + w / 2, w }); x += w + sp; } const mid = (x - sp) / 2; const T = B.title = { letters: [], beans: [], t: 0, m: { x: 0, y: 0 } };
  L.forEach((q, i) => { const X = q.x - mid, c = new THREE.Color(COLS[i]), side = new THREE.MeshStandardMaterial({ color: c, roughness: 0.42 }), face = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.38 }), m = new THREE.Mesh(q.g, [face, side]); const bend = X / 7.5; m.scale.setScalar(K); m.position.set(X, [0.02, 0.06, 0, 0.04, 0.1, 0][i], -0.6 + bend * bend * 0.9); m.rotation.set(0, -bend * 0.16 + [0.05, -0.07, 0.04, -0.03, 0.08, -0.05][i], [0.035, -0.045, 0.03, -0.02, 0.05, -0.04][i]); m.castShadow = m.receiveShadow = true; m.userData.noBatch = true; B.root.add(m); T.letters.push({ m, w: q.w, x: X, k: 0, v: 0, rz: m.rotation.z }); });
  T.muffin = muffin(B); T.muffin.position.set(9.6, 6.2, -5.4);
}

// a bean that is not a player: it sits, waves, hangs about
class Extra {
  constructor(scene, look, o) { this.v = new CharacterView(scene, look, ''); Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0, pose: 'stand', sz: 1.28, t: Math.random() * 9 }, o); this.v.yaw = this.yaw; this.h = [new V3(), new V3()]; this.vel = new V3(); this.p = new V3(); this.turn = 0; this.spin = 0; this.act = 0; this.actT = 3 + Math.random() * 5; this.hop = 0; this.vy = 0; }
  // something new to wear: once round, with a little hop of joy
  twirl(k) { if (this.pose !== 'stand') return; this.spin = ['fit', 'hair', 'hat', 'again', 'build', 'stuff'].includes(k) ? 1 : this.spin; this.act = 0; this.actT = 3; if (k !== 'again' && this.hop <= 0 && Math.random() < 0.5) { this.vy = 3.6; this.hop = 0.01; } this.v.mood = 'happy'; this.glad = 2.2; }
  update(dt, T) {
    if (this.spin > 0) this.spin = Math.max(0, this.spin - dt * 0.95); if (this.glad > 0) { this.glad -= dt; if (this.glad <= 0) this.v.mood = ''; } this.ak = (this.ak || 0) + ((this.aim || 0) - (this.ak || 0)) * Math.min(1, dt * 4); this.swK = (this.swK || 0) + ((this.sway || 0) - (this.swK || 0)) * Math.min(1, dt * 2); const spn = 1 - this.spin, turned = this.yaw + this.ak + this.swK * Math.sin(this.t * 0.85) * 0.5 + this.turn + (this.spin > 0 ? (spn * spn * (3 - 2 * spn)) * PI * 2 : 0);
    this.t += dt; const t = this.t, p = this.p, c = Math.cos(turned), s = Math.sin(turned); let pose = this.pose, em = 0; this.actT -= dt; if (this.actT < 0) { if (this.act) { this.act = 0; this.actT = 4 + Math.random() * 7; } else { this.act = 1 + Math.floor(Math.random() * 3); this.actT = 1.6 + Math.random(); } }
    if (this.hop > 0 || this.vy) { this.vy -= 18 * dt; this.hop = Math.max(0, this.hop + this.vy * dt); if (this.hop <= 0) this.vy = 0; }
    const bob = pose === 'hang' ? Math.sin(t * 1.3) * 0.12 : 0; const Z = this.sz; p.set(this.x, this.y + 0.68 * (Z - 1) + this.hop, this.z); this.vel.set(0, this.vy, 0); if (this.march > 0) { this.march -= dt; const w = 2.2 * Math.min(1, this.march * 3); this.vel.x = s * w; this.vel.z = c * w; this.act = 0; }
    const put = (h, r, u, f) => h.set(p.x + (s * f - c * r) * Z, p.y + u * Z, p.z + (s * r + c * f) * Z); let L = [-0.42, -0.24, 0.12], R = [0.42, -0.24, 0.12];
    if (pose === 'sit') { L = [-0.46, -0.32, -0.04]; R = [0.46, -0.32, -0.04]; } if (pose === 'hang') { L = [-0.3, 0.92, 0.12]; R = [0.3, 0.92, 0.12]; } if (pose === 'lean') { L = [-0.34, 0.34, 0.62]; R = [0.34, 0.34, 0.62]; }
    if (this.act === 1 && pose !== 'hang' && pose !== 'lean' || this.wave > 0) R = [0.52 + Math.sin(t * 13) * 0.14, 0.86, 0.12]; else if (this.act === 2 && pose === 'stand') { em = 2; const q = t * 8.5; L = [-0.46, 0.12 + Math.sin(q) * 0.42, 0.22]; R = [0.46, 0.12 - Math.sin(q) * 0.42, 0.22]; } else if (this.act === 3 && pose === 'sit') { const q = Math.abs(Math.sin(t * 9)) * 0.16; L = [-0.06 - q, 0.2, 0.44]; R = [0.06 + q, 0.2, 0.44]; } this.wave = Math.max(0, (this.wave || 0) - dt); if (this.hop > 0) { L = [-0.5, 0.62, 0.1]; R = [0.5, 0.62, 0.1]; }
    if (pose === 'hang') { p.x += c * -bob * 0.4; p.z += s * bob * 0.4; } put(this.h[0], ...L); put(this.h[1], ...R); if (pose === 'hang') { this.h[0].x += c * bob * 0.4; this.h[1].x += c * bob * 0.4; }
    this.v.update({ pos: p, hands: this.h, yaw: turned, vel: this.vel, gvel: null, ground: pose !== 'hang' && this.hop <= 0, grab: [pose === 'hang' || pose === 'lean', pose === 'hang' || pose === 'lean'], dizzy: false, cheer: this.hop > 0, look: this.look ? T.m.y * -0.7 : 0, lookYaw: (this.aim ? turned - this.turn * 0.5 : this.yaw) + (this.look ? clamp((-T.m.x * 1.1 + (this.gaze || 0)) * (this.aim ? 0.25 : 1), -1.1, 1.1) : Math.sin(t * 0.5 + this.x) * 0.5), flop: false, rot: null, emote: em, launched: false, sit: pose === 'sit', swim: false, seat: null, mag: 0, hookAt: null, sz: Z }, dt);
  }
}
// everybody takes their place. `me` is the player's own look; its view is number 1, like in a level
export function titleStage(w, me, face) {
  const T = w.title, sc = w.root, L = T.letters, top = (i, dx = 0) => [L[i].m.position.x + dx, L[i].m.position.y + 1.2 * K + 0.68 - 0.02, L[i].m.position.z];
  const add = (look, o) => { const e = new Extra(w.gfx.scene, look, o); T.beans.push(e); w.views.set(900 + T.beans.length, e.v); return e; };
  const hero = add(Object.assign({}, me, { face }), { x: 3.1, y: 0.7, z: 3.2, yaw: 0.0, look: true }); T.hero = hero; hero.v.det = 1; if (hero.v.person) hero.v.person.set(hero.v.look); w.views.delete(901); w.views.set(1, hero.v);
  const who = o => Object.assign({ head: 'real', stuff: 'soft', k: 'human', gait: 'normal', hat: 'none', acc: 'none', eyes: 'round', shoek: 'sneaker', shoe: '#f1ece2', pants: 'jeans', pantc: '#3d5a8c', fs: 'oval', iris: '#5a3a22' }, o);
  { const q = L[0].m.position; add(who({ build: 'big', hair: 'curly', hairc: '#3a2418', acc: 'beard', fit: 'stripes', c: '#d8432f', pantc: '#2f4468', skin: '#e3a77c', shoek: 'boot', shoe: '#6b4226' }), { x: q.x - 1.92, y: 0.7, z: q.z + 0.02, yaw: PI / 2, pose: 'lean' }); }
  { const [x, y, z] = top(1); add(who({ eyes: 'lash', build: 'mid', hair: 'pony', hairc: '#b4532a', fit: 'overalls', c: '#f2a33a', skin: '#f0c3a2', iris: '#3f7f5f' }), { x, y: y - 0.12, z: z + 0.16, yaw: 0.1, pose: 'sit', look: true, gaze: 0.2 }); }
  { const [x, y, z] = top(3, 0.1); add(who({ build: 'tall', hair: 'afro', hairc: '#1d1a1c', acc: 'glasses', fit: 'hoodie', c: '#18a7a0', pants: 'jogger', pantc: '#3b3b46', skin: '#8a5433', iris: '#3a2418' }), { x, y, z, yaw: -0.12, pose: 'stand', look: true }); }
  { const q = L[5].m.position; add(who({ build: 'round', hair: 'short', hairc: '#a5a39e', acc: 'beard', fit: 'suit', c: '#2c3350', pantc: '#2c3350', skin: '#e6b088', shoek: 'boot', shoe: '#1d1a1c', iris: '#4a6b8a' }), { x: q.x + 1.75, y: 0.7, z: q.z + 1.3, yaw: -0.45, pose: 'stand' }); }
  // one of them flies: he holds on to the edge of the cup
  const M = T.muffin, fly = add(who({ eyes: 'lash', build: 'short', hair: 'braids', hairc: '#6b3a1c', fit: 'raincoat', c: '#ffd21f', pants: 'tights', pantc: '#2b2b33', skin: '#e6b088', shoek: 'boot', shoe: '#d8432f', iris: '#4a6b3a' }), { yaw: -0.25, pose: 'hang', sz: 1.2 }), m0 = M.position.clone(); fly.v.mood = 'joy';
  // and all of them hang on one rope
  const rope = new Bond(w, () => false), id = k => 900 + k; rope.step = () => {}; const all = [[id(2), id(3), 6.4], [id(3), id(4), 6.6], [id(4), 1, 6.6], [1, id(5), 7.6]].map(([a, b, len]) => ({ a: { id: a }, b: { id: b }, on: true, len }));
  w.anim.push(t => { rope.L = T.page === 'custom' || T.page === 'face' ? [] : all; M.position.set(m0.x + Math.sin(t * 0.31) * 0.7, m0.y + Math.sin(t * 0.63) * 0.35, m0.z + Math.cos(t * 0.27) * 0.5); M.rotation.set(Math.sin(t * 0.7) * 0.025, t * 0.05, Math.cos(t * 0.55) * 0.03); fly.x = M.position.x - 1.5; fly.y = M.position.y + 0.18; fly.z = M.position.z + 2.35; });
  w.anim.push(() => { const dt = Math.min(0.05, T.dt || 0.016); for (const b of T.beans) b.update(dt, T); for (const q of L) { q.v += (-q.k * 160 - q.v * 7) * dt; q.k += q.v * dt; q.m.rotation.z = q.rz + q.k; } });
}
// a click in the scene: the letters wobble, the beans jump
export function titlePoke(w, cam, nx, ny) { const T = w.title, r = new THREE.Raycaster(); if (!T) return null; r.setFromCamera(new THREE.Vector2(nx * 2 - 1, 1 - ny * 2), cam); let best = null, bd = 1e9; for (const b of T.beans) { const d = r.ray.distanceToPoint(b.p); if (d < 0.75 && b.p.distanceTo(cam.position) < bd) { best = b; bd = b.p.distanceTo(cam.position); } } if (best) { if (best.pose === 'stand' && best.hop <= 0) { best.vy = 5.4; best.hop = 0.01; } best.wave = 1.6; return 'bean'; } const h = r.intersectObjects(T.letters.map(q => q.m), false)[0]; if (h) { const q = T.letters.find(l => l.m === h.object); q.v += (h.point.x > q.x ? -1 : 1) * 1.5; return 'letter'; } return null; }

/* ---------------- the camera: one place per page ---------------- */
const CAM = {
  title: { p: [0, 2.7, 15.4], t: [0, 2.1, 0], f: 46 }, menu: { p: [-7.4, 2.5, 13.2], t: [-3.7, 2.35, 0], f: 48 }, levels: { p: [-1, 7.4, 13], t: [2, 7.6, -16], f: 50 }, play: { p: [-3.2, 1.7, 10.6], t: [-1.0, 1.75, 2], f: 46 }, world: { p: [-9, 5.2, 9], t: [9, 4.4, -24], f: 50 }, surv: { p: [-12, 1.2, 8.4], t: [2, 3.4, -4], f: 46 },
  custom: { p: [1.7, 1.25, 6.7], t: [1.98, 0.86, 3.2], f: 38 }, face: { p: [2.05, 1.3, 5.5], t: [2.42, 1.06, 3.2], f: 34 }, settings: { p: [-6.4, 3.2, 11.6], t: [-7, 2.6, -4], f: 48 }
};
const cl01 = x => Math.max(0.9, Math.min(1.25, x));
export function titleCam(w, dt, cam, page, aspect, st) {
  const T = w.title; T.dt = dt; T.t += dt; T.page = page; const C = CAM[page] || CAM.menu, narrow = clamp((1.45 - aspect) / 0.9, 0, 1); if (!st.p) { st.p = new V3(...(st.from ? CAM[st.from].p : C.p)); st.t = new V3(...(st.from ? CAM[st.from].t : C.t)); st.f = C.f; st.vp = new V3(); st.vt = new V3(); }
  const wantP = new V3(...C.p), wantT = new V3(...C.t); let f = C.f;
  if ((page === 'custom' || page === 'face') && T.hero) { // people come in all sizes: the camera looks where their head is, or at all of them
    const h = T.hero, q = h.v.person, top = q ? q.top : 0.92, all = (0.68 + top) * h.sz; if (page === 'face') { const hd = 0.02 + (0.68 + (q ? q.D.hy + 0.40 * q.D.hs : 0.42)) * h.sz, k = q ? cl01(0.62 + q.D.hs * 0.9) : 1.05; wantT.y = hd - 0.10; wantP.y = hd + 0.10; wantP.z = 3.2 + 2.3 * k; } else { const k = Math.max(0.86, all / 1.75); wantT.y = 0.02 + all * 0.50; wantP.y = 0.02 + all * 0.66; wantP.z = 3.2 + 3.5 * k; wantT.x = 1.98 - 0.35 * (k - 1); wantP.x = 1.7 - 0.35 * (k - 1); } } if (narrow > 0) { if (page === 'custom' || page === 'face') { wantT.x = lerp(wantT.x, 3.1, narrow); wantT.y -= 0.42 * narrow; wantP.x = lerp(wantP.x, 3.1, narrow); wantP.z += 1.2 * narrow; } else { wantT.x *= 1 - narrow; wantP.x *= 1 - narrow; f += narrow * 10; wantP.z = Math.max(wantP.z + narrow * 3, 18.4 / (2 * Math.tan(f * PI / 360) * aspect)); wantT.y -= narrow * wantP.z * 0.17; /* the whole name fits on a phone held upright */ } }
  wantP.x += T.m.x * 0.5 + Math.sin(T.t * 0.21) * 0.35; wantP.y += -T.m.y * 0.25 + Math.sin(T.t * 0.17 + 1) * 0.14; wantT.x += T.m.x * 0.12;
  const sp = (a, v, b, k) => { const w0 = k, h = dt; for (const q of ['x', 'y', 'z']) { const e = a[q] - b[q], n = v[q] + w0 * e, x = Math.exp(-w0 * h); v[q] = (v[q] - w0 * n * h) * x; a[q] = b[q] + (e + n * h) * x; } };
  sp(st.p, st.vp, wantP, page === 'title' ? 1.6 : 3.1); sp(st.t, st.vt, wantT, page === 'title' ? 1.6 : 3.4); st.f += (f - st.f) * Math.min(1, dt * 3); cam.fov = st.f; cam.position.copy(st.p); cam.lookAt(st.t);
}
