// Chapter one, what happens in the attic: the things that move, the script, the scenes. The room itself is in tale1.js.
import R from './vendor/rapier.mjs';
import { THREE, rbox } from './gfx.js';
import { Tale, CHAPTERS, thud } from './tale.js';
import { BLOW, UMB } from './tools.js';
import { CAST } from './saga.js';
import { CUTS } from './sagaplot.js';
import { cam, eyes } from './sagakit.js';
import { bake } from './cast.js';
import { printGeo, printMat } from './prints.js';
import { G, BRASS, IRON, STEEL } from './big.js';
import { devices2, later } from './tale1b.js';
const V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, D3 = R.ColliderDesc, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ss = k => k * k * (3 - 2 * k), DT = 1 / 60;
const K0 = 21;   // how many times as large the big ones are
CAST.pas = { ink: '#ff9a7a', v: 'pas', look: CAST.dam.look, icon: '💂' }; CAST.zil = { ink: '#ffd35a', v: 'zil', look: CAST.dam.look, icon: '🐵' };
const mt = (c, r = 0.6, m = 0, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, o)), me = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; return q; }, lathe = (L, n = 32) => new THREE.LatheGeometry(L.map(p => new THREE.Vector2(...p)), n);
// somebody flies in an arc and lands at `to`, T seconds later
function toss(w, p, to, T) { const c = p.cur.p; p.releaseAll(); if (p.flop > 0) p.getUp(true); const v = { x: (to[0] - c.x) / T, y: (to[1] + 0.8 - c.y) / T + 9 * T, z: (to[2] - c.z) / T }; p.body.setLinvel(v, true); p.hands.forEach(h => h.setLinvel(v, true)); p.vel.set(v.x, v.y, v.z); p.launched = T * 0.97; p.facing = Math.atan2(v.x, v.z); p.umb = 0; w.ev('whee', c, p.slot); }

/* ================================================= the things that move ================================================= */
export function devices(B) {
  const w = B, T = new Tale(B, CH1), M = {}; B.t1 = M;
  // tiles in a bow, and a ruler at the end of them
  const L = [], N = 13; for (let i = 0, x = -11.2, z = -33.6; i < N; i++) { const a = -0.85 * S(PI * (i + 0.5) / N); L.push([x, 0.02, z, H - a]); x += C(a) * 1.3; z += S(a) * 1.3; } M.dom = L; B.dominoes(L, { help: true, last: 0.965, on: () => { M.fell = true; } });
  const zR = L[L.length - 1][2]; M.zR = zR; M.rule = T.piece(b => b.box(0, 7.6, 0, 0.3, 15.2, 2.5, 'veneer:#e2b869:0.45', { s: 4 }), k => ({ p: [3.0, 0.05, zR], rz: mix(0.075, -0.968, k) })); { const g = printGeo('ruler', 15.2, 1.22), m = me(g, printMat(), -0.156, 7.6, 0.5, 0, -H, H); m.rotation.set(0, -H, H, 'YXZ'); m.castShadow = false; M.rule.q.g.add(m); } T.softs.add(-1);
  seesaw(B, T, M); marshal(B, T, M); hatch(B, T, M); bridges(B, T, M); lens(B, T, M); devices2(B, T, M); return T;
}
/* ---------- the seesaw on the suitcase: whoever stands on the low end flies as soon as something heavy lands on the other ---------- */
const SW = { x: 23.6, y: 9.25, z: -43.8, yaw: 1.95, L: 6.4, to: [7.4, 15, -31.6] };
function seesaw(B, T, M) {
  const s = M.saw = T.piece(b => { b.box(0, 0, 0, 2.7, 0.3, SW.L * 2, 'veneer:#d9a860:0.5', { s: 3.4 }); b.box(0, 0.16, -SW.L + 1.6, 2.2, 0.06, 2.6, 'plain:#d9583f:0.8', G(1)); b.box(0, 0.16, SW.L - 1.6, 2.2, 0.06, 2.6, 'plain:#3f7ab8:0.8', G(1)); }, k => ({ p: [SW.x, SW.y, SW.z], ry: SW.yaw, rx: mix(-0.175, 0.175, k) })); B.solidRest = null;
  const loc = c => { const x = c.x - SW.x, z = c.z - SW.z, a = SW.yaw; return [x * C(a) - z * S(a), c.y - SW.y, x * S(a) + z * C(a)]; }; let busy = 0;
  // what makes it go down on the far side: [who did it]
  const slam = () => { if (busy > T.t) return; busy = T.t + 1.9; s.to(1, 0.09, u => u, () => { B.ev('tlb', { x: SW.x, y: SW.y, z: SW.z }, -1, 1); }); const on = T.crew.filter(p => { const [x, y, z] = loc(p.cur.p); return z < -SW.L + 4.4 && z > -SW.L - 1 && Math.abs(x) < 1.9 && y > -1.6 && y < 2.4; }), go = () => on.forEach((p, i) => { if (!p.dead && !p.busy) toss(B, p, [SW.to[0] - i * 0.9, SW.to[1], SW.to[2] + i * 0.5], 1.30); }); go(); T.after(0.1, go); /* (the plank itself pushes too: what counts is how they leave it) */ T.after(1.1, () => s.to(0, 0.8)); }; M.slam = slam;
  B.devices.push({ kind: 'saw', step: () => { for (const p of T.crew) { const v = p.body.linvel(), [x, y, z] = loc(p.cur.p); if (z > SW.L - 4.6 && z < SW.L + 0.8 && Math.abs(x) < 1.9 && y > 0.6 && y < 2.9 && v.y < -5.6) slam(); } } });
  // the flat iron over the other end; the cord for it hangs over the books
  const ex = SW.x + S(SW.yaw) * (SW.L - 1.5), ez = SW.z + C(SW.yaw) * (SW.L - 1.5); M.iron = T.piece(b => { const p = [[-1.5, 0, -1.9], [1.5, 0, -1.9], [1.5, 0, 0.6], [0, 0, 3.1], [-1.5, 0, 0.6], [-1.2, 1.5, -1.6], [1.2, 1.5, -1.6], [1.2, 1.5, 0.4], [0, 1.4, 2.4], [-1.2, 1.5, 0.4]]; b.hull(p, [[4, 3, 2, 1, 0], [5, 6, 7, 8, 9], [0, 1, 6, 5], [1, 2, 7, 6], [2, 3, 8, 7], [3, 4, 9, 8], [4, 0, 5, 9]], 'plain:#4a4a50:0.4:0.75', {}); for (const z of [-1.1, 1.0]) b.box(0, 2.1, z, 0.36, 1.3, 0.36, STEEL, G(1)); b.box(0, 2.85, -0.05, 0.85, 0.62, 3.0, 'veneer:#6b2f22:0.4', G(2)); b.box(0, 22, -0.05, 0.12, 38, 0.12, 'canvas:#cbbd9a:0.9', G(1)); }, k => ({ p: [ex, mix(31, 9.9, k), ez], ry: SW.yaw + 0.3 }));
  M.cord = T.pull(8.6, 19.1, -30.4, { len: 24, c: '#3f7ab8', drop: 1.4, on: () => { M.iron.to(1, 0.62, u => u * u, () => { slam(); T.after(1.6, () => M.iron.to(0, 2.2)); }); }, back: 5.2 });
}

/* ---------- the lens of the machine, and what comes out of it ---------- */
function lens(B, T, M) {
  // 0: dark, 1: at work, 2: somebody has taken it
  const v = M.lens = T.val(0), m = B.taleLens, glass = new THREE.Mesh(new THREE.SphereGeometry(4.7, 40, 16).scale(1, 1, 0.16), new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.38, roughness: 0.03, metalness: 0.2, envMapIntensity: 3, emissive: '#a06bff', emissiveIntensity: 0, depthWrite: false })); m.decompose(glass.position, glass.quaternion, glass.scale); glass.userData.noBatch = true; glass.renderOrder = 5; B.root.add(glass);
  const top = glass.position.clone(), end = new V3(-7, 0, -44), d = end.clone().sub(top), ray = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 13, d.length(), 40, 1, true).translate(0, -d.length() / 2, 0), new THREE.MeshBasicMaterial({ color: '#b48cff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); ray.position.copy(top); ray.quaternion.setFromUnitVectors(new V3(0, -1, 0), d.normalize()); ray.userData.noBatch = true; ray.renderOrder = 6; ray.visible = false; B.root.add(ray); let k = 0;
  B.anim.push((t, dt) => { const on = Math.round(v.v) === 1 ? 1 : 0; k += (on - k) * Math.min(1, dt * (on ? 9 : 3)); glass.visible = v.v < 1.5; glass.material.emissiveIntensity = k * (3 + S(t * 40)); ray.visible = k > 0.02; ray.material.opacity = k * (0.15 + S(t * 47) * 0.04); if (k > 0.3) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = 3 + Math.random() * 9; B.gfx.fx.emit({ p: new V3(end.x + C(a) * r, Math.random() * 26, end.z + S(a) * r), v: new V3(0, -14, 0), life: 0.6, size: 0.4 * k, col: Math.random() < 0.5 ? '#d9b8ff' : '#ffffff', k: 1, al: 0.9, drag: 0.5 }); } });
}
/* ---------- a soldier of tin in the trunk ---------- */
const PA = { x: 18.6, z: -29.4, yaw: 1.05 };
function soldier() {
  const g = new THREE.Group(), red = mt('#b8261c', 0.32, 0.25), blue = mt('#24406e', 0.34, 0.25), gold = mt('#d6a843', 0.28, 0.7), skin = mt('#eab694', 0.38, 0.12), blk = mt('#1b1a1e', 0.5, 0.1), wh = mt('#f3ede0', 0.35, 0.15), body = new THREE.Group(), head = new THREE.Group(), arms = [new THREE.Group(), new THREE.Group()], key = new THREE.Group();
  for (const s of [-1, 1]) { body.add(me(new THREE.CylinderGeometry(0.30, 0.27, 1.5, 20), blue, s * 0.34, 0.95, 0), me(new THREE.BoxGeometry(0.06, 1.4, 0.12), gold, s * 0.63, 0.95, 0), me(rbox(0.56, 0.32, 0.95, 0.12), blk, s * 0.34, 0.16, 0.12)); }
  body.add(me(lathe([[0.001, 0], [0.70, 0.02], [0.74, 0.2], [0.68, 0.9], [0.80, 1.55], [0.62, 1.85], [0.24, 1.95], [0.001, 1.95]]), red, 0, 1.62, 0), me(new THREE.TorusGeometry(0.72, 0.075, 8, 36), wh, 0, 1.92, 0, H)); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) body.add(me(new THREE.SphereGeometry(0.065, 12, 8), gold, s * 0.19, 2.12 + i * 0.32, 0.71 + i * 0.022)); body.add(me(rbox(0.13, 2.2, 0.03, 0.01), wh, 0, 2.6, 0.70, -0.06, 0, 0.62));
  for (const s of [-1, 1]) body.add(me(new THREE.CylinderGeometry(0.30, 0.34, 0.12, 18), gold, s * 0.84, 3.38, 0, 0, 0, s * -0.3));
  // the head: a moustache as wide as his shoulders, and the tall hat
  head.position.y = 3.62; head.add(me(lathe([[0.001, 0], [0.30, 0.02], [0.44, 0.2], [0.46, 0.5], [0.40, 0.78], [0.001, 0.84]]), skin), me(lathe([[0.48, 0], [0.55, 0.1], [0.57, 0.6], [0.50, 1.15], [0.30, 1.35], [0.001, 1.40]]), blk, 0, 0.62, 0), me(new THREE.TorusGeometry(0.47, 0.03, 6, 30, PI), gold, 0, 0.62, 0.02, 0.35), me(new THREE.SphereGeometry(0.1, 14, 10), skin, 0, 0.40, 0.46)); for (const s of [-1, 1]) { head.add(me(new THREE.SphereGeometry(0.075, 14, 10), wh, s * 0.17, 0.52, 0.41), me(new THREE.SphereGeometry(0.042, 10, 8), blk, s * 0.17, 0.52, 0.478), me(new THREE.ConeGeometry(0.105, 0.62, 12).rotateZ(s * -1.75), blk, s * 0.27, 0.275, 0.45, 0, s * 0.25, 0), me(new THREE.CircleGeometry(0.08, 18), mt('#e2705f', 0.6), s * 0.31, 0.36, 0.36, 0, s * 0.75, 0)); } const jaw = me(rbox(0.22, 0.13, 0.1, 0.03), skin, 0, 0.14, 0.40); head.add(jaw);
  arms.forEach((a, i) => { const s = i ? 1 : -1; a.position.set(s * 0.92, 3.22, 0); a.add(me(new THREE.CylinderGeometry(0.19, 0.16, 1.25, 16), red, 0, -0.6, 0), me(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 16), gold, 0, -1.16, 0), me(new THREE.SphereGeometry(0.19, 16, 12), wh, 0, -1.36, 0)); });
  key.position.set(0, 2.55, -0.74); key.add(me(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 12), gold, 0, 0, -0.28, H), ...[-1, 1].map(s => me(new THREE.TorusGeometry(0.36, 0.10, 10, 26), gold, s * 0.40, 0, -0.62)));
  g.add(body, head, ...arms, key); g.userData.noBatch = true; bake(body); return { g, head, arms, key, jaw };
}
function marshal(B, T, M) {
  const y = 5.1, q = soldier(), wind = T.val(0), awake = T.val(0); q.g.position.set(PA.x, y, PA.z); q.g.rotation.y = PA.yaw; q.g.scale.setScalar(1.06); B.root.add(q.g); B.staticCol(D3.cylinder(2.3, 0.85), PA.x, y + 2.3, PA.z); B.spots = B.spots || []; M.spot = { i: B.spots.length, x: PA.x, y: y + 0.9, z: PA.z, r: 4.4, t: 'tlWind', on: () => {}, off: () => M.pas.awake.v > 0.5 || M.pas.sleep }; B.spots.push(M.spot); M.pas = { ...q, wind, awake, y };
  B.anim.push((t, dt) => { wind.s += (wind.v - wind.s) * Math.min(1, dt * 8); awake.s += (awake.v - awake.s) * Math.min(1, dt * 4); const a = awake.s, tk = B.sagaui && B.sagaui.c && B.sagaui.talks ? B.sagaui.talks('pas') : 0; q.key.rotation.z = -wind.s * 13 + (a > 0.5 ? Math.floor(t * 5) * 0.12 : 0); q.head.rotation.set((1 - a) * 0.42, a * S(t * 0.9) * 0.22, 0); q.head.position.y = 3.62 + a * Math.abs(S(t * 6)) * 0.02; q.arms[0].rotation.set(-0.05 - a * (tk > 0 ? 0.5 + S(t * 7) * 0.4 : 0.05), 0, -0.10); q.arms[1].rotation.set(0, 0, 0.10 + a * 2.35 * (M.salute || 0)); q.arms[1].rotation.x = -a * (M.salute || 0) * 0.5; q.jaw.position.y = 0.14 - tk * 0.08; q.g.position.y = y + a * Math.abs(S(t * 5)) * 0.03; });
}
/* ---------- the way out of the trunk ---------- */
const TX = 27;
function hatch(B, T, M) {
  M.latch = T.pull(TX, 15.4, -22.4, { len: 30, c: '#e0483a', drop: 1.5, on: () => { M.out = true; M.flap.to(1, 0.9, thud, () => B.ev('tlb', { x: TX, y: 0.4, z: -14 }, -1, 2)); } });
  M.flap = T.piece(b => { b.box(0, 3.9, 0, 8.8, 7.7, 0.7, 'veneer:#7a4f30:0.5', { s: 5 }); for (const y of [1.3, 6.5]) b.box(0, y, 0.38, 8.8, 0.8, 0.12, IRON, G(2)); b.cyl(0, 3.9, 0.45, 1.0, 0.2, BRASS, G(1, { seg: 24 })); b.box(0, 3.4, 0.5, 0.36, 1.3, 0.2, 'plain:#1a1412:1', G(1)); b.cyl(0, 4.2, 0.5, 0.3, 0.2, 'plain:#1a1412:1', G(1, { seg: 16 })); }, k => ({ p: [TX, 4.25, -19.9], rx: mix(0, 2.17, k) }));
}
/* ---------- over the wool: two things long enough to walk on ---------- */
function bridges(B, T, M) {
  M.stick = T.piece(b => { b.box(0, 0, 9.6, 4.2, 0.34, 16.2, 'veneer:#e8cfa0:0.65', { s: 4, along: true }); for (const z of [1.5, 17.7]) b.cyl(0, 0, z, 2.1, 0.34, 'veneer:#e8cfa0:0.65', { seg: 26, s: 4 }); b.box(0, 0.18, 9.6, 2.6, 0.02, 7, 'plain:#c98a5a:0.9', G(1)); }, k => ({ p: [TX, 5.35, 12.9], ry: PI, rx: mix(-1.66, 0.272, k) }));
  M.comb = T.piece(b => { b.box(1.5, 0, 9.7, 1.9, 0.42, 19.4, 'plain:#a8552a:0.22:0.05', { s: 3 }); for (let i = 0; i < 22; i++) b.box(-0.95, 0, 0.75 + i * 0.86, 3.2, 0.30, i % 21 ? 0.52 : 1.0, 'plain:#a8552a:0.22:0.05', { s: 3 }); }, k => ({ p: [TX, 0.25, 41.7], ry: PI, rx: mix(-1.66, 0.262, k) }));
  M.c1 = T.pull(TX, 10.8, -9, { len: 38, c: '#e0483a', on: () => { M.stick.to(1, 1.1, thud, () => B.ev('tlb', { x: TX, y: 0.4, z: -6 }, -1, 1)); T.after(0.4, () => B.ev('tlb', { x: TX, y: 1, z: -5 }, -1, 2)); } });
  M.c2 = T.pull(TX, 14.6, 30, { len: 34, c: '#e0483a', on: () => { M.comb.to(1, 1.1, thud); T.after(0.4, () => B.ev('tlb', { x: TX, y: 5, z: 23 }, -1, 2)); } });
}

/* ================================================= the script ================================================= */
// everybody who is played by somebody passes the test; whoever only waits is brought along
function* all(M, test, one) { yield* M.until(() => { const L = M.live.filter(p => !p.idle); return L.length > 0 && (one ? L.some(test) : L.every(test)); }); const L = M.live.filter(p => !p.idle)[0]; if (L) { yield* M.until(() => L.ground || L.dead, 2); const k = M.callOK; M.callOK = true; for (const q of M.crew) if (q.idle && !test(q)) { M.call(L.id); break; } M.callOK = k; } }
const inBox = (x0, x1, y0, y1, z0, z1) => p => { const c = p.cur.p, y = c.y - 0.68; return c.x > x0 && c.x < x1 && y > y0 && y < y1 && c.z > z0 && c.z < z1; };
export const CH1 = {
  n: 1, id: 't1', phases: [
    // it begins, and it goes wrong
    function* (M, w) {
      const D = w.t1; M.give(null); M.callOK = true; D.pas.awake.v = 0; M.hang2(D.cord); const ask = M.retry;
      if (!ask) { yield* prologue(M, w, D); } M.place(-6, -46, 0, { y: 0.02 }); M.look(0); if (!ask) { M.title(); } M.music('attic'); M.obj('t1o1');
      yield* M.until(() => D.fell || M.live.some(p => p.cur.p.y > 8)); if (D.fell) { D.rule.to(1, 0.85, thud); M.after(0.32, () => w.ev('tlb', { x: 14.5, y: 8, z: D.zR }, -1, 1)); } if (!ask) M.line('p1', 't1h1');
      yield* all(M, inBox(13, 41, 3.6, 13, -35, -19.6));
    },
    // the trunk
    function* (M, w) {
      const D = w.t1, y = 5.4; D.rule.set(1); M.hang2(D.cord); M.give(null); if (M.retry) M.place(TX, -28, 0.2, { y }); D.flap.set(0); D.out = false; M.obj('t1o2'); M.music('attic'); D.pas.awake.v = 0; let k = 0, said = 0;
      yield* M.until(() => { const L = M.live.filter(p => !p.idle), n = L.filter(p => p.input.use && Math.hypot(p.cur.p.x - PA.x, p.cur.p.z - PA.z) < 4.6).length; if (n) { const o = Math.floor(k * 9); k += DT * 0.42 * n / Math.max(1, L.length); if (Math.floor(k * 9) !== o) w.ev('tlw', { x: PA.x, y: y + 2.6, z: PA.z }, -1, 0); if (!said && n < L.length && k > 0.1) { said = 1; } } else k = Math.max(0, k - DT * 0.10); D.pas.wind.v = Math.round(k * 200) / 200; return k >= 1; }); D.pas.awake.v = 1; w.ev('tlk', { x: PA.x, y: y + 2.4, z: PA.z }, -1);
      M.music('march'); M.place(23.4, -26.6, -2.2, { y }); yield* M.cut('t1b'); yield* M.shot(5); M.give(BLOW, UMB); w.ev('tlg', { x: 22.6, y: y + 1, z: -27.4 }, -1, 0); D.salute = 1; yield* M.cutEnd(); D.salute = 0; M.look(0.35); M.ev('tlh1', null, 0); M.hang2(D.latch); M.obj('t1o3');
      M.callIf = null; yield* M.until(() => D.out); M.obj('t1o4'); yield* all(M, p => p.cur.p.z > -14.4 && p.cur.p.y > -1);
    },
    // over the wool
    function* (M, w) {
      const D = w.t1; M.give(BLOW, UMB); D.rule.set(1); D.pas.awake.v = 1; D.flap.set(1); D.stick.set(0); D.comb.set(0); if (M.retry) M.place(TX, -11.8, 0, { y: 0.1 }); M.music('march'); M.obj('t1o4'); M.hang2(D.c1); M.hang2(D.c2); if (!M.retry) M.line('p0', 't1h2');
      // nobody is called over a gap that is still open
      const sec = p => { const z = p.cur.p.z; return z < 11 ? 0 : z < 36 ? 1 : 2; }; M.callIf = (a, b) => { const [i, j] = [sec(a), sec(b)].sort(); return i === j || (i > 0 || D.stick.k > 0.95) && (j < 2 || D.comb.k > 0.95); };
      yield* M.until(() => D.stick.k > 0.95); M.line('p1', 't1h3'); yield* M.until(() => D.comb.k > 0.95); yield* all(M, p => p.cur.p.z > 43); M.callIf = null;
    },
    ...later({ all, inBox })
  ]
};
CHAPTERS[0] = CH1;

/* ================================================= how it begins ================================================= */
// all of them as tall as people are; then two of them no longer
function* prologue(M, w, D) {
  const big = (id, x, z, yaw, o = {}) => M.man(id, x, z, yaw, Object.assign({ y: 0, k: K0 }, o)), me = id => M.men.get(id), n = Math.min(4, Math.max(1, M.crew.length)), P = [[-12, -41, 2.4], [-0.5, -41, 2.75], [-21, -38, 2.2], [8, -45, 2.9]]; M.hide = 1; M.music('cozy'); D.lens.v = 0;
  big('dede', 6, -60, -0.58, { act: '' }); for (let i = 0; i < n; i++) big('p' + i, P[i][0], P[i][1], P[i][2]);
  yield* M.cut('t1a'); yield* M.shot(1); me('dede').act = 'cheer'; yield* M.shot(2); me('dede').act = ''; yield* M.shot(3); me('dede').act = 'point'; yield* M.shot(4);
  M.music('baron'); big('bar', -13, 22, PI); big('fot', -27, 34, PI); big('kra', 0, 36, PI); M.walk('bar', -13, -17, 21); yield* M.wait(0.7); M.walk('fot', -27, -7, 24); M.walk('kra', -1, -9, 26); yield* M.shot(5); me('dede').act = 'hips'; for (let i = 0; i < n; i++) me('p' + i).yaw = i ? 0.35 : -0.05; yield* M.shot(6); me('bar').act = 'point'; yield* M.shot(9); Object.assign(me('kra'), { x: -3.6, z: -57.2, yaw: 0.5, act: 'hips', to: null, sp: 0 }); for (let i = 0; i < n; i++) me('p' + i).yaw = P[i][2] + (i ? 0.5 : 0.35); yield* M.wait(1.1);
  // the lever
  M.ev('tlz', { x: -4, y: 26, z: -46 }, 0); D.lens.v = 1; yield* M.shot(10); M.ev('tlz', { x: -6, y: 12, z: -42 }, 1); let u = 0; const Q = [[-6.6, -46], [-5.0, -46.4], [-8.0, -47], [-3.6, -47]]; for (let i = 0; i < n; i++) me('p' + i).act = 'face'; while (u < 1) { u = Math.min(1, u + DT / 2.0); const e = ss(u); for (let i = 0; i < n; i++) { const m = me('p' + i); m.k = Math.exp(mix(Math.log(K0), 0, e)); m.x = mix(P[i][0], Q[i][0], e); m.z = mix(P[i][1], Q[i][1], e); m.yaw = mix(P[i][2], PI * 4 + (i ? -0.7 : 0.7), e); m.snap = 1; } yield; } for (let i = 0; i < n; i++) { const m = me('p' + i); m.k = 1; m.act = ''; m.snap = 0; } D.lens.v = 0;
  yield* M.shot(11); me('bar').act = 'hips'; M.walk('bar', -14, -29, 20); yield* M.shot(13); D.lens.v = 2; M.gone('dede', 'kra'); yield* M.shot(14); M.walk('bar', -13, 40, 24); M.walk('fot', -24, 44, 24); for (let i = 0; i < n; i++) me('p' + i).yaw = i % 2 ? -1.2 : 1.2; yield* M.shot(15); me('p0').act = 'up'; yield* M.cutEnd(); M.men.clear(); M.hide = 0; M.ev('sgb', null, 0);
}
const at = (V, id) => { const m = V.man(id), f = () => new V3(S(m.yaw), 0, C(m.yaw)); return (a, y, b) => { const q = f(); return m.pos.clone().add(new V3(-q.z * a + q.x * b, y, q.x * a + q.z * b)); }; };
// somebody big from close by: a and b in his own size
const near = (V, id, line, a, b, o = {}) => ({ dur: 1.8, line, who: o.who || id, cam: k => { const m = V.man(id), z = m.sz, y = eyes(m), p = at(V, id), c = cam(p((a + (o.da ?? 0.08) * k) * z, y + (0.02 + (o.up || 0)) * z, b * z), p((o.sx || 0) * z, y - 0.07 * z, 0), o.fov || 40, 14 + 46 * Math.min(1, z / 20)); c.free = z > 3; return c; } });
const wide = (line, who, a, b, t, u, fov, dur = 2.4, span = 90) => ({ dur, line, who, cam: k => { const e = ss(k), c = cam(new V3(mix(a[0], b[0], e), mix(a[1], b[1], e), mix(a[2], b[2], e)), new V3(mix(t[0], u[0], e), mix(t[1], u[1], e), mix(t[2], u[2], e)), fov, span); c.free = true; return c; } });
Object.assign(CUTS, {
  t1a: V => [
    wide('t1d1', 'dede', [-6, 18, 22], [-5, 27, -13], [-6, 18, -58], [-5, 20, -58], 50, 5.4), near(V, 'dede', 't1d2', -0.56, 0.80, { da: 0.06 }), wide('t1p1', 'p1', [4, 28, -58], [1, 28, -58], [-6, 26.6, -41], [-6, 26.6, -41], 46), near(V, 'dede', 't1d3', -0.46, 0.86),
    // a boot comes in
    wide('t1b1', 'bar', [-6.5, 1.1, -30], [-5.5, 1.6, -31], [-13, 3, -14], [-13, 25, -17], 62, 4.0), near(V, 'bar', 't1b2', 0.30, 0.95, { up: -0.10 }), near(V, 'dede', 't1d4', -0.50, 0.80, { fov: 36 }), near(V, 'fot', 't1f1', 0.42, 1.0), near(V, 'kra', 't1k1', -0.42, 1.0),
    wide('t1k2', 'kra', [-6.5, 27, -20], [-6, 25, -25], [-4.6, 19, -58], [-5.4, 17, -58], 40, 2.6),
    // they stay as large as they were - it is the room that grows
    { dur: 3.6, line: null, cam: (k, t) => { const e = ss(cl(t / 2.0)), z = Math.exp(mix(Math.log(K0), 0, e)), h = new V3(mix(-6, -5.8, e), z * 0.98, mix(-41, -46.2, e)), c = cam(h.clone().add(new V3(z * mix(0.55, 0.42, e), z * mix(0.22, 0.30, e), z * mix(2.3, 2.9, e))), h, mix(44, 40, e), Math.max(14, z * 4.4)); c.free = true; return c; } },
    wide('t1b3', 'bar', [-4.6, 0.7, -52], [-5.0, 0.8, -52.4], [-12, 23, -27], [-12, 25, -29], 58, 2.8), near(V, 'fot', 't1f2', -0.42, 1.0), near(V, 'bar', 't1b4', 0.36, 0.95),
    wide('t1p2', 'p1', [-6.4, 1.35, -42.8], [-6.0, 1.3, -43.0], [-5.8, 1.0, -46.2], [-5.8, 1.0, -46.2], 40, 2.2, 16), wide('t1p3', 'p0', [-5.0, 0.9, -42.6], [-4.0, 0.7, -38.4], [-5.9, 1.0, -46.2], [-6.6, 6.4, -56], 54, 3.2, 30)
  ],
  t1b: V => { const p = V.w.t1.pas, X = PA.x, Y = p.y + 4.2, Z = PA.z, f = [S(PA.yaw), C(PA.yaw)], r = [-C(PA.yaw), S(PA.yaw)], P = (a, y, b) => new V3(X + r[0] * a + f[0] * b, Y + y, Z + r[1] * a + f[1] * b), sh = (line, who, a, y, b, ty = 0, fov = 34, a1 = a) => ({ dur: 1.9, line, who, cam: k => { const c = cam(P(mix(a, a1, ss(k)), y, b), P(0, ty, 0), fov, 18); c.free = true; return c; } }); const Hc = () => { const L = [...V.w.views.values()].slice(0, 2), q = new V3(); L.forEach(v => q.add(v.root.position)); return q.divideScalar(L.length || 1); };
    const two = (line, who, a, b) => ({ dur: 1.9, line, who, cam: k => { const h = Hc(), c = cam(new V3(h.x - 2.6 + a * 0.3 * k, h.y + 1.2, h.z - 1.9 + b), h.clone().add(new V3(0, 0.35, 0)), 38, 14); c.free = true; return c; } });
    return [sh('t1s1', 'pas', 1.8, 0.3, 5.4, -0.6, 40, 1.0), sh('t1s2', 'pas', -0.8, 0.25, 3.4), two('t1p4', 'p0', 1, 0), sh('t1s3', 'pas', 0.7, 0.2, 2.9, 0, 32), two('t1p5', 'p1', -1, 0.4), sh('t1s4', 'pas', -1.6, 0.4, 4.6, -0.3, 40, -0.9)]; }
});
void cl; void IRON;
