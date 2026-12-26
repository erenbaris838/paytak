// The stages of the story (13.0) and what happens on them. The islands are being caught in photographs by a man nobody ever took a picture of.
//   dusk   the lighthouse island at sunset: how it began, and how it ends      night  the same island when its light comes back
//   album  the open album itself: this is where the friends are freed           hall   the Count's gallery
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { lighthouseTower } from './levels.js';
import { fuse } from './gadgets.js';
import { buildFill } from './fill.js';
import { hangPicture } from './picgate.js';
import { Klik, Count, Obscura, Bean, Print, LOOKS } from './cast.js';
import { voice } from './voice.js';
import { whoSays } from './talk.js';
const V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, v = (x, y, z) => new V3(x, y, z), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ez = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, mix = (a, b, k) => a + (b - a) * k, rnd = a => (Math.random() - 0.5) * a;

/* ---------------- the stages ---------------- */
function lawn(B, night) {
  B.killY = -80; B.liveDecos = true; B.lampOn = night ? false : true; B.island(0, 0, 0, 26, 21, { h: 2.6 }); lighthouseTower(B, 0, 0, -5.6); B.checkpoint(0, 0, 4, 0, { w: 6, d: 3, hidden: true });
  B.lamp(-4.6, 0, -2.4); B.lamp(4.6, 0, -2.4); B.tree(-10, 0, -6.5, 1.1); B.tree(9.6, 0, -7.4, 1, 'pine'); B.tree(11, 0, -4.2, 0.8, 'pine'); B.bush(-7.6, 0, -7.4, 1); B.bush(6.6, 0, -7.8, 0.9);
  buildFill(B, 'prologue');
  for (const r of [[-34, 3, 6, 12, 10], [36, -3, 14, 13, 11], [22, 7, 46, 11, 9], [-27, -5, 40, 14, 11], [38, 8, -22, 10, 9], [-40, 2, -20, 12, 10], [-8, 10, 66, 9, 8]]) B.decoIsland(...r); for (const g of B.decos) { g.userData.home = g.position.clone(); g.userData.noBatch = true; }
  B.finished = false;
}
function album(B) {
  B.killY = -80; B.checkpoint(0, 0, 4, 0, { w: 6, d: 3, hidden: true }); const lea = 'plain:#7a2347:0.55', gold = 'plain:#e3a93f:0.3:0.7', card = 'paper:#fbf4e4:0.95';
  const F = fuse(P => {
    P.box(0, -1.25, 0, 40, 0.5, 27, lea); for (const s of [-1, 1]) { for (const q of [-1, 1]) P.box(s * 18.6, -1.2, q * 12.1, 3, 0.62, 3, gold); P.box(s * 9.6, -0.62, 0, 18.4, 0.84, 24.4, 'paper:#e9dcc0:0.95'); P.box(s * 9.45, -0.12, 0, 18.1, 0.24, 24, card); for (let i = 0; i < 3; i++) P.box(s * (18.5 + i * 0.1), -0.3 - i * 0.22, 0.2, 0.2, 0.05, 24.2, 'paper:#fffaf0:0.95'); }
    P.box(0, -0.75, 0, 0.7, 1.1, 24.6, lea); P.box(1.7, 0.02, 9.5, 0.7, 0.03, 9, 'plain:#d8443a:0.7'); P.box(1.7, -0.6, 14.1, 0.7, 1.2, 0.05, 'plain:#d8443a:0.7');
    // a pencil as long as a tree trunk, a paper clip, a few loose photo corners
    P.tilt(12.6, 0.5, 8.2, 0, 0.5, 0, () => { P.tilt(0, 0, 0, 0, 0, H, () => { P.cyl(0, 0, 0, 0.46, 8, 'plain:#ffc53a:0.5', { seg: 6 }); P.cyl(0, 4.3, 0, 0.48, 0.7, 'plain:#c9d2de:0.3:0.7', { seg: 12 }); P.cyl(0, 5, 0, 0.44, 0.8, 'plain:#ff8a9a:0.7', { seg: 12 }); P.cyl(0, -4.6, 0, 0.06, 1.3, 'wood:#f0cf9e', { r2: 0.44, seg: 6 }); P.cyl(0, -5.1, 0, 0.02, 0.4, 'plain:#2a2f3a', { r2: 0.14, seg: 6 }); }); });
    for (const [x, z, a] of [[-13, 9, 0.2], [-16, -9.4, 1.3], [7.4, 9.8, 2.2]]) P.at(x, 0, z, a, () => P.hull([[-0.7, 0.02, 0.7], [0.7, 0.02, 0.7], [-0.7, 0.02, -0.7], [-0.7, 0.07, 0.7], [0.7, 0.07, 0.7], [-0.7, 0.07, -0.7]], [[0, 1, 2], [3, 5, 4], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]], 'plain:#2c2546:0.6'));
  }), m = new THREE.Mesh(F.geo, F.mesh().material); m.castShadow = m.receiveShadow = true; B.root.add(m); B.staticCol(R.ColliderDesc.cuboid(19, 0.5, 13), 0, -0.5, 0);
  for (const [id, x, z, w, a] of [['meadow', -12.4, -7.2, 7.4, 0.08], ['train', -14, 3.4, 6, -0.1], ['toys', 13.4, -6.8, 7, -0.07], ['windmill', 6.6, -9.4, 5, 0.1], ['castle', -4.8, -9, 5.2, -0.05], ['drop', 14.6, 2.4, 5, 0.12]]) { const p = hangPicture(B, id, x, 0.14, z, a, w, { pitch: 1, still: true, solid: false }); p.g.children[0].scale.set(1, 1, 0.4); }
  for (let i = 0; i < 9; i++) B.cloud(Math.sin(i * 2.4) * 46, -16 - (i % 3) * 5, Math.cos(i * 2.4) * 40, 7 + (i % 4) * 2);
}
function hall(B) {
  B.killY = -80; B.checkpoint(0, 0, 4, 0, { w: 6, d: 3, hidden: true }); const wall = 'plain:#8f4a68:0.8', wood = 'wood:#7a4a2c', gold = 'plain:#e3a93f:0.3:0.7', W = 15, L = 25;
  const F = fuse(P => {
    for (let i = -7; i < 8; i++) for (let j = -12; j < 13; j++) P.box(i * 2.1, -0.1, j * 2.1, 2.1, 0.2, 2.1, (i + j) % 2 ? 'marble:#f1e9da:0.3' : 'marble:#5a4a63:0.3', { along: false }); P.box(0, 0.02, 2, 4.4, 0.05, 44, 'plain:#a8263f:0.9'); for (const s of [-1, 1]) P.box(s * 2.1, 0.03, 2, 0.16, 0.06, 44, gold);
    for (const s of [-1, 1]) { P.box(s * W, 6, 0, 0.8, 12, L * 2, wall); P.box(s * (W - 0.45), 1.1, 0, 0.24, 2.2, L * 2, wood); P.box(s * (W - 0.6), 2.3, 0, 0.2, 0.2, L * 2, gold); P.box(s * (W - 0.6), 11.7, 0, 0.7, 0.7, L * 2, gold); for (let i = -2; i < 3; i++) { P.cyl(s * (W - 1), 6, i * 10, 0.62, 11.4, 'marble:#efe6d6:0.35', { seg: 18 }); P.cyl(s * (W - 1), 0.35, i * 10, 0.95, 0.7, 'marble:#cbb9a4:0.4', { seg: 18 }); P.cyl(s * (W - 1), 11.4, i * 10, 0.6, 0.6, gold, { r2: 0.95, seg: 18 }); } }
    for (const s of [-1, 1]) P.box(0, 6, s * L, W * 2, 12, 0.8, wall); P.box(0, 1.1, -L + 0.45, W * 2, 2.2, 0.24, wood);
    // glass roof: only the ribs, so the evening sun draws its pattern on the floor
    for (let i = -5; i < 6; i++) P.box(0, 12.6, i * 4.8, W * 2, 0.34, 0.3, 'plain:#3a3048:0.5'); for (let i = -3; i < 4; i++) P.box(i * 4.8, 12.6, 0, 0.3, 0.34, L * 2, 'plain:#3a3048:0.5');
    P.box(0, 0.2, -18.6, 9, 0.4, 7, 'marble:#efe6d6:0.35'); P.box(0, 0.5, -19.2, 7, 0.4, 5.4, 'marble:#efe6d6:0.35'); for (const s of [-1, 1]) { P.cyl(s * 5.6, 1.5, -17.6, 0.07, 3, gold, { seg: 10 }); P.cyl(s * 5.6, 0.1, -17.6, 0.4, 0.2, gold, { seg: 18 }); P.cyl(s * 5.6, 3.2, -17.6, 0.3, 0.5, 'plain:#fff0c4:0.4:0:2.2', { r2: 0.18, seg: 14 }); P.box(s * 6.4, 0.45, 6, 1.1, 0.16, 3, 'plain:#a8263f:0.9'); P.box(s * 6.4, 0.2, 6, 0.8, 0.4, 2.6, wood); }
  }), m = new THREE.Mesh(F.geo, F.mesh().material); m.castShadow = m.receiveShadow = true; B.root.add(m);
  const ids = ['meadow', 'windmill', 'castle', 'storm', 'lighthouse', 'park', 'moon', 'pirate', 'snow', 'lava', 'ropes', 'chase', 'sky', 'clock', 'train', 'toys']; B.shows = []; for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, z = 17.4 - (i >> 1) * 5; B.shows.push(hangPicture(B, ids[i], s * (W - 0.9), 6.6 + (i % 3) * 0.5, z, -s * H, 4.1 + (i % 4) * 0.35, { float: true, still: true, solid: false })); }
  // the empty frame at the far end
  const E = B.empty = hangPicture(B, 'gallery', 0, 5.6, -L + 1, 0, 8.4, { float: true, still: true, solid: false }); E.pic.visible = false; E.g.children[2].visible = false; const dark = new THREE.Mesh(new THREE.PlaneGeometry(E.w, E.h), new THREE.MeshStandardMaterial({ color: '#2a2233', roughness: 0.95 })); dark.position.z = 0.02; dark.receiveShadow = true; E.g.add(dark); B.dark = dark;
}
export const STAGES = {
  dusk: { id: 'prologue', wind: false, theme: 'sunset', music: 6, build: B => lawn(B, false) }, night: { id: 'prologue', wind: false, theme: 'dusk', music: 3, build: B => lawn(B, true) }, album: { id: 'prologue', wind: false, theme: 'title', music: 6, build: album }, hall: { id: 'prologue', wind: false, theme: 'title', music: 3, build: hall }
};

/* ---------------- putting people on them ---------------- */
class Stage {
  constructor(env, w) { this.env = env; this.w = w; this.G = env.gfx; this.sc = env.gfx.scene; this.L = []; this.tex = []; this.fl = 0; this.t = 0; this.shk = 0; this.each = []; this.dim = null; }
  add(a) { this.L.push(a); return a; }
  bean(id, x, z, yaw = 0, y = 0) { const b = this.add(new Bean(this.sc, LOOKS[id], { id })); b.put(x, y, z, yaw); return b; }
  heroes(x, z, yaw = 0, y = 0) { const f = this.env.faces(), all = this.env.roster().slice(0, 4), L = (all.length ? all : [{ color: '#ff8a5b' }]).map((r, i) => { const b = this.add(new Bean(this.sc, Object.assign({}, r.look || {}, { c: r.color, hat: (r.look && r.look.hat) || r.hat, face: f[r.id] || null }), { id: i ? 'extra' + i : 'hero' })); b.put(x - i * 0.95, y, z - (i ? 0.5 : 0), yaw); return b; }); return L; }
  flash(k = 1) { this.fl = Math.max(this.fl, k); }
  shake(k) { this.shk = Math.max(this.shk, k); }
  // a real photograph, taken here and now
  snap(p, at, fov = 34) { const t = this.G.photoTex(); this.tex.push(t); const m = new THREE.Matrix4().lookAt(p, at, v(0, 1, 0)); m.setPosition(p); this.G.lensShot(t, m, fov, [], 400); return t.texture; }
  update(dt) { this.t += dt; for (const a of this.L) { if ('talk' in a) a.talk = voice.who && voice.who === a.id ? voice.level : 0; a.update(dt); } for (const f of this.each) f(dt, this.t); this.fl = Math.max(0, this.fl - dt * 1.5); this.shk = Math.max(0, this.shk - dt * 1.3); }
  drop(a) { const i = this.L.indexOf(a); if (i >= 0) { this.L.splice(i, 1); a.dispose(); } }
  clear() { for (const a of this.L) a.dispose(); this.L = []; this.tex.forEach(t => t.dispose()); this.tex = []; }
}
const head = a => a instanceof Count ? v(a.pos.x, a.pos.y + 2.12, a.pos.z) : a instanceof Klik ? a.pos.clone() : v(a.pos.x, a.pos.y + (a.headY || 0.4), a.pos.z);
// camera: from one view to another
const move = (p0, t0, f0, p1 = p0, t1 = t0, f1 = f0, span = 24) => k => { const e = ez(k); return { p: v(mix(p0[0], p1[0], e), mix(p0[1], p1[1], e), mix(p0[2], p1[2], e)), t: v(mix(t0[0], t1[0], e), mix(t0[1], t1[1], e), mix(t0[2], t1[2], e)), fov: mix(f0, f1, e), span }; };
// a face close up: side = degrees round to the left of where he looks
const face = (a, side, d, up, f, push = 0.12, span = 16) => k => { const h = head(a), w = a.yaw + side * PI / 180, r = d * (a.headY ? 0.80 : 1) * (1 - push * k); if (a.headY) h.y -= 0.09; // (people have smaller heads than the bean: a little closer, with their shoulders
  return { p: v(h.x + Math.sin(w) * r, h.y + up, h.z + Math.cos(w) * r), t: h.add(v(0, 0.02, 0)), fov: f, span }; };
const line = (k, o) => Object.assign({ line: 'v_' + k, key: k, who: whoSays(k) }, o);

/* ---------------- how it began ---------------- */
export function prologue(env, w) {
  const S = new Stage(env, w), G = env.gfx, fx = G.fx, hs = S.heroes(-9.4, -2.4, 0.7), hero = hs[0], blue = S.bean('blue', -0.62, 0.5), yellow = S.bean('yellow', 0.58, 0.25), green = S.bean('green', 1.75, 0.55), klik = S.add(new Klik(S.sc)), ship = S.add(new Obscura(S.sc)), count = S.add(new Count(S.sc)); klik.pos.set(0, 1.35, 5); klik.yaw = PI; ship.pos.set(0, -40, 26); ship.yaw = PI; ship.g.visible = false; count.visible = false; klik.at = head(blue); count.yaw = PI;
  const cake = v(4.7, 1.2, -0.2), look = (p, ...L) => { for (const a of L) a.at = p; }, decos = (w.decos || []).slice(0, 5), ids = ['meadow', 'windmill', 'castle', 'park', 'pirate'], pics = decos.map((g, i) => { const h = g.userData.home || g.position; const q = hangPicture(w, ids[i], h.x, h.y + 3, h.z, Math.atan2(-h.x, 26 - h.z), 11, { float: true, still: true, solid: false }); q.g.visible = false; q.h0 = q.g.position.clone(); q.r0 = q.g.rotation.y; return q; }); let shot = null, P1 = null, P2 = null, P3 = null;
  const onShip = () => { count.pos.copy(ship.place()); count.yaw = ship.yaw; }, all = [blue, yellow, green, ...hs]; let sucking = 0; S.each.push(dt => { if (ship.g.visible) onShip(); if (sucking) { const e = ship.eye(); for (const p of S.L) if (p instanceof Print && p.go) { const d = e.clone().sub(p.pos), l = d.length(); if (l < 3) { p.visible = false; p.go = 0; } else { p.go = Math.min(26, p.go + dt * 9); p.vel.copy(d.multiplyScalar(p.go / l)); } } } });
  const toPrint = (a, dx) => { const h = head(a), t = S.snap(v(h.x + 0.35, h.y + 0.1, h.z + 1.9), h, 44); const p = S.add(new Print(S.sc, t, { w: 0.86 })); p.pos.set(h.x, h.y - 0.1, h.z); p.vel.set(dx, 1.3, 0.8); a.visible = false; fx.puff(h, 14, '#ffffff', 2.2, 0.16); fx.sparkle(h, 16, '#fff2a8'); return p; };
  look(klik.pos, blue, yellow); green.at = cake; yellow.mood = 'happy';
  const R1 = [
    line('p1', { cam: move([44, 21, 46], [0, 5, -3], 44, [19, 8, 25], [0, 4.6, -3], 44, 60), enter: () => { env.sfx('gull'); } }),
    line('p2', { enter: () => { blue.act = 'cheer'; }, tick: k => { if (k > 0.45) blue.act = 'point'; }, cam: move([2.3, 1.75, 7.2], [0, 0.95, 0], 40, [1.7, 1.6, 6.1], [0, 0.98, 0], 40), exit: () => { blue.act = 'hips'; } }),
    line('p3', { enter: () => { yellow.act = 'up'; yellow.mood = 'scared'; }, cam: face(yellow, -14, 2.1, 0.12, 36), exit: () => { yellow.act = 'idle'; yellow.mood = 'happy'; } }),
    line('p4', { enter: () => { green.act = 'belly'; green.mood = 'sad'; }, cam: k => { const h = head(green); return { p: v(h.x - 1.3 + k * 0.2, h.y + 0.25, h.z + 2.1), t: v(h.x + 0.55, h.y - 0.12, h.z - 0.2), fov: 42, span: 16 }; }, exit: () => { green.act = 'idle'; green.mood = ''; look(klik.pos, green); } }),
    line('p5', { enter: () => { blue.at = v(-9, 1, -3); blue.act = 'hips'; blue.mood = 'angry'; }, cam: face(blue, 34, 2.4, 0.1, 40), exit: () => { blue.mood = ''; blue.act = 'idle'; blue.at = klik.pos; } }),
    line('p6', { dur: 3.1, enter: () => { hs.forEach((h, i) => { h.act = 'cheer'; h.at = klik.pos; h.walk(-1.75 - i * 0.95, 0.62 - (i ? 0.45 : 0), 4.4, () => { h.act = 'idle'; h.hop(3.4); env.sfx('jump', h.pos, 0); }); }); }, cam: k => { const h = hero.pos; return { p: v(h.x + 1.9 + k * 0.4, 0.95 + k * 0.4, h.z + 3.7), t: v(h.x + 0.3, 0.9, h.z), fov: 46, span: 18 }; }, exit: () => { hs.forEach((h, i) => { h.put(-1.75 - i * 0.95, 0, 0.62 - (i ? 0.45 : 0), 0); h.act = 'idle'; h.at = klik.pos; h.air = false; }); } }),
    line('p7', { enter: () => { klik.act = 'cheer'; klik.mood = 'happy'; }, tick: k => { if (k > 0.55 && !shot) { for (const a of all) { a.mood = 'happy'; a.act = a === green ? 'wave' : a === yellow ? 'up' : 'idle'; } } klik.visible = k < 0.55; }, cam: k => k < 0.55 ? face(klik, -20, 2.0, 0.1, 40)(k / 0.55) : move([0, 1.35, 4.8], [-0.1, 0.92, 0], 40)(0), exit: () => { klik.visible = true; klik.flash(); S.flash(1.5); env.sfx('shutter'); shot = S.snap(v(-0.1, 1.35, 4.9), v(-0.1, 0.95, 0), 40); } }),
    { dur: 3.1, line: null, enter: () => { ship.g.visible = count.visible = true; ship.pos.set(0, -13, 25); env.sfx('rumble'); env.music(5); S.shake(0.5); }, tick: k => { ship.pos.y = mix(-13, 8.5, ez(k)); if (k > 0.3) for (const a of all) { a.at = v(0, ship.pos.y + 2, 24); a.mood = 'scared'; a.act = 'idle'; } if (k > 0.36) { klik.at = v(0, ship.pos.y, 24); klik.mood = 'scared'; klik.act = 'hide'; } }, cam: k => k < 0.42 ? move([0.9, 1.3, 4.6], [-0.4, 0.95, 0.2], 44, [0.7, 1.15, 4.2], [-0.4, 1.05, 0.2], 44)(k / 0.42) : move([-2.1, 1.0, -2.9], [0.2, 3, 16], 62, [-2.1, 1.0, -3.1], [0.1, 6.4, 18], 62, 40)((k - 0.42) / 0.58) },
    line('p8', { enter: () => { count.mood = 'proud'; count.act = 'open'; count.at = v(0, 0, 0); }, cam: k => { const h = head(count); return { p: v(h.x + 1.5 - k * 0.5, h.y - 0.45, h.z - 3.5 + k * 0.3), t: v(h.x, h.y - 0.22, h.z), fov: 38, span: 24 }; } }),
    line('p9', { enter: () => { count.act = 'squeeze'; count.mood = 'angry'; ship.iris = 0; }, tick: k => { count.press = k > 0.86 ? 1 : 0; ship.iris = cl((k - 0.4) * 2); ship.charge = cl((k - 0.55) * 1.6) * 0.5; }, cam: k => { const h = head(count); return { p: v(h.x - 0.75, h.y - 0.05, h.z - 2.2 + k * 0.35), t: v(h.x + 0.08, h.y - 0.1, h.z), fov: 36, span: 24 }; }, exit: () => { count.press = 0; count.bulbOn = true; count.act = 'spread'; count.mood = 'proud'; } }),
    // the islands go first
    { dur: 4.3, line: null, enter: () => { ship.charge = 1; S.flash(1.4); env.sfx('bigflash'); S.shake(0.8); decos.forEach((g, i) => { g.visible = false; pics[i].g.visible = true; fx.puff(pics[i].h0, 16, '#ffffff', 6, 0.9); }); sucking = 1; }, tick: (k, dt, t) => { ship.charge = Math.max(0.1, 1 - t * 0.9); const e = ship.eye(); pics.forEach((q, i) => { const a = cl((t - 0.7 - i * 0.28) / 1.9), b = a * a; q.g.position.lerpVectors(q.h0, e, b); q.g.position.y += Math.sin(a * PI) * 5; q.g.rotation.y = q.r0 + b * 5; q.g.scale.setScalar(Math.max(0.02, 1 - b * 0.97)); if (a >= 1) q.g.visible = false; }); }, cam: move([-26, 12, -17], [8, 6, 22], 60, [-23, 14, -15], [2, 8, 22], 56, 60) },
    { dur: 2.6, line: null, enter: () => { yellow.at = head(green); green.at = v(0, 9, 24); yellow.act = green.act = 'hug'; yellow.put(0.95, 0, 0.35, 0.6); green.put(1.65, 0, 0.42, -0.5); ship.charge = 0.4; }, tick: (k, dt, t) => { ship.charge = t < 0.85 ? 0.4 + t * 0.7 : Math.max(0.1, 1.6 - t); if (t > 0.85 && !P1) { S.flash(1.2); env.sfx('bigflash'); P1 = toPrint(yellow, -0.5); P2 = toPrint(green, 0.6); } if (t > 1.5 && P1 && !P1.go) P1.go = P2.go = 1; }, cam: move([1.2, 1.35, 3.7], [1.3, 0.95, 0.3], 42, [1.2, 1.25, 4.1], [1.3, 1.5, 0.4], 46) },
    line('p10', { enter: () => { blue.air = true; blue.fall = true; blue.vy = 0; blue.mood = 'scared'; hero.mood = 'scared'; hero.put(-1.75, 0, 0.62, 0.1); hero.act = 'reach'; blue.act = 'reach'; const mid = () => v(hero.pos.x + 0.25, hero.pos.y + 0.98, hero.pos.z + 0.75); hero.partner = { i: 1, p: mid }; blue.partner = { i: 0, p: mid }; env.sfx('wind'); S.each.push(f => { if (!blue.partner) return; const t = S.t; blue.vy = 0; blue.pos.set(-1.25 + Math.sin(t * 3) * 0.12, 2.35 + Math.sin(t * 4.1) * 0.12, 2.3 + Math.sin(t * 2.3) * 0.1); blue.at = head(hero); hero.at = head(blue); }); }, cam: move([-4.9, 1.7, 3.6], [-1.5, 1.6, 1.4], 42, [-4.4, 1.5, 3.3], [-1.5, 1.65, 1.5], 40) }),
    line('p11', { dur: 1.3, cam: () => { const h = head(hero); return { p: v(h.x - 1.5, h.y + 0.1, h.z + 1.5), t: v(h.x + 0.1, h.y + 0.08, h.z), fov: 40, span: 16 }; }, enter: () => { S.shake(0.35); } }),
    { dur: 1.5, line: null, enter: () => { ship.charge = 1; S.flash(1.5); env.sfx('bigflash'); blue.partner = hero.partner = null; P3 = toPrint(blue, 0.4); P3.vel.set(0.9, 0.5, 0.3); hero.act = 'up'; hero.mood = 'cry'; }, tick: () => { hero.at = P3.pos; ship.charge *= 0.94; }, cam: k => ({ p: v(-3.9 + k * 0.3, 1.7, 5.4), t: v(-1.2 + k * 0.6, 1.75 + k * 0.35, 1.6), fov: 48, span: 18 }) },
    line('p12', { dur: 2.2, enter: () => { P3.pos.set(2.2, 2.0, 2.2); P3.vel.set(4.3, 0.32, 0.9); hs.forEach((h, i) => { h.put(-1.2 - i, 0, 1.2 - i * 0.4, 1.4); h.act = 'reach'; h.walk(12.6, 3.6 - i * 0.5, 5.4); h.at = P3.pos; }); }, cam: k => { const h = hero.pos; return { p: v(h.x + 3.6, 1.5, h.z + 3.4), t: v(h.x + 0.4, 1.25, h.z), fov: 50, span: 20 }; } }),
    line('p13', { dur: 2.5, enter: () => { klik.act = 'reach'; klik.pos.set(6, 2.3, 4.2); hs.forEach(h => { h.to = null; h.put(11.4, 0, 3.2, 1.4); h.walk(13.4, 3.6, 5.6); h.act = 'reach'; }); }, tick: (k, dt, t) => { klik.vel.set(4, 0, 0); klik.pos.x = Math.min(12.2, klik.pos.x + dt * 5); klik.at = head(hero); for (const h of hs) { if (h.pos.x > 12.7 && !h.air) { h.to = null; h.air = h.fall = true; h.vy = 3.4; h.act = 'up'; h.mood = 'scared'; env.sfx('scream', h.pos, 0); } if (h.air) { h.pos.x += dt * 2.6; h.t += dt * 3; } } P3.vel.set(1.6, 0.9, 0.4); }, cam: move([17.6, 1.1, 7.8], [12.6, 1.5, 3.4], 52, [17.9, 1.6, 7.4], [13.4, 0.2, 3.5], 54) }),
    { dur: 2.7, line: null, enter: () => { hs.forEach((h, i) => { h.pos.set(16 + i, -6, 4 + i); h.air = h.fall = true; h.vy = -3; h.act = 'up'; h.flopQ = [0, 0, 0, 1]; }); klik.pos.set(15, 0, 4); klik.mood = 'scared'; klik.act = 'cheer'; env.sfx('wind'); }, tick: (k, dt, t) => { hs.forEach((h, i) => { h.vy = -9; const a = t * 2.4 + i, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(a, a * 0.7, 0.4)); h.flopQ = [q.x, q.y, q.z, q.w]; }); klik.pos.set(hero.pos.x - 1.6, hero.pos.y + 3.4 - k * 1.4, hero.pos.z + 0.8); klik.at = head(hero); if (k > 0.42 && !S.white) { S.white = true; env.cine.fade('#ffffff', 1, 1.3); } }, cam: k => { const h = hero.pos; return { p: v(h.x - 2.4, h.y + 8.5 - k, h.z + 3), t: h.clone(), fov: 56, span: 30 }; } }
  ];
  const cleanup = () => { S.clear(); pics.forEach(q => w.root.remove(q.g)); }; return { shots: R1, S, cleanup, end: () => env.cine.fade('#ffffff', 1, 0.2) };
}

/* ---------------- on the open album: a friend comes out of the picture ---------------- */
function freed(env, w, id) {
  const S = new Stage(env, w), G = env.gfx, fx = G.fx, hs = S.heroes(-1.9, 2.1, PI - 0.5), hero = hs[0], fr = S.bean(id, 0.55, -1.4, 0.2), klik = S.add(new Klik(S.sc)); klik.pos.set(1.9, 1.5, 2.3); klik.yaw = PI; const mood = { blue: 'scared', yellow: 'scared', green: 'sad' }[id]; let pr = null, out = false; fr.mood = mood; fr.act = { blue: 'reach', yellow: 'up', green: 'belly' }[id];
  // the photo of the friend stands on the page, held by its corners
  S.each.push(() => { if (!pr) { S.update2 = 1; const h = head(fr), t = S.snap(v(h.x + 0.2, h.y - 0.05, h.z + 2.1), v(h.x, h.y - 0.18, h.z), 44); pr = S.add(new Print(S.sc, t, { w: 2.1 })); pr.flut = 0; pr.rot = new THREE.Euler(-0.1, 0.16, 0.05); pr.pos.set(0.55, 1.3, -1.5); fr.visible = false; } }); klik.at = v(0.55, 1.3, -1.5); hs.forEach(h => { h.at = v(0.55, 1.3, -1.5); });
  const back = () => { out = true; klik.flash(); S.flash(1.5); env.sfx('bigflash'); const p = pr.pos.clone(); fr.put(0.55, 0, -1.2, 0.3); fr.visible = true; fr.hop(5.4); fr.mood = 'happy'; fr.act = 'up'; fr.at = head(hero); pr.vel.set(0, 2, -3); pr.flut = 1; pr.rot = null; fx.confetti(p, 60); fx.sparkle(p, 40, '#fff2a8'); for (let i = 0; i < 3; i++) fx.puff(p, 10, '#ffffff', 3, 0.24); env.sfx('finish'); };
  return { S, G, fx, hs, hero, fr, klik, back, get pr() { return pr; } };
}
const cleanupOf = S => () => S.clear();
export function freeBlue(env, w) {
  const F = freed(env, w, 'blue'), { S, hs, hero, fr, klik } = F, shots = [
    { dur: 2.6, line: null, cam: move([15, 13, 21], [0, 0.4, -1], 44, [8, 6.4, 13], [0, 0.6, -1], 44, 50) },
    line('b1', { enter: () => { klik.act = 'point'; klik.mood = 'happy'; }, tick: k => { if (k > 0.5) klik.act = 'cheer'; }, cam: k => k < 0.62 ? face(klik, 200, 2.2, 0.15, 42)(0) && move([0.9, 1.7, 0.2], [1.9, 1.48, 2.3], 42, [1.05, 1.65, 0.5], [1.9, 1.48, 2.3], 42)(k / 0.62) : move([-1.1, 1.8, 4.9], [0.5, 1.2, -1.2], 44)(0), exit: F.back }),
    { dur: 1.5, line: null, cam: move([-1.1, 1.8, 4.9], [0.5, 1.2, -1.2], 44, [-1.3, 1.7, 4.4], [0.4, 1.0, -0.8], 44) },
    line('b2', { enter: () => { fr.act = 'reach'; fr.walk(-1.15, 1.25, 3.4, () => { fr.act = 'hug'; }); fr.mood = 'cry'; hero.act = 'hug'; hero.mood = 'happy'; hero.at = head(fr); hero.yaw = Math.atan2(0.75, -0.85); }, tick: () => { hero.at = head(fr); fr.at = head(hero); }, cam: move([-4.6, 1.45, -0.7], [-1.3, 1.0, 1.4], 40, [-4.1, 1.35, -0.4], [-1.45, 1.0, 1.6], 38) }),
    line('b3', { dur: 1.9, enter: () => { fr.mood = 'happy'; klik.mood = 'sad'; klik.act = 'clap'; klik.at = head(hero); }, cam: k => { const h = head(hero); return { p: v(h.x - 0.35, h.y + 0.12, h.z - 2.05), t: v(h.x + 0.06, h.y - 0.02, h.z), fov: 37 - k * 2, span: 14 }; } }),
    line('b4', { enter: () => { fr.act = 'hips'; fr.put(-0.75, 0, 0.9, 0.9); hero.act = 'idle'; fr.at = head(klik); hero.at = head(fr); klik.mood = ''; klik.act = 'idle'; klik.at = head(fr); }, tick: k => { if (k > 0.3) { fr.act = 'point'; fr.at = v(9, 3, -6); } if (k > 0.72) { fr.act = 'wave'; fr.at = head(hero); } }, cam: move([1.1, 1.5, 4.7], [-0.9, 0.95, 1.1], 42, [0.9, 1.4, 4.2], [-0.9, 0.95, 1.1], 42) }),
    { dur: 2.4, line: null, enter: () => { fr.act = 'cheer'; fr.air = fr.fall = true; fr.vy = 0; S.each.push(dt => { fr.vy = 0; fr.pos.y += dt * (1.6 + S.up); fr.pos.x += dt * S.up * 1.3; fr.pos.z -= dt * S.up; S.up += dt * 4; }); S.up = 0.4; hero.act = 'wave'; klik.act = 'wave'; env.sfx('whee', fr.pos, 0); F.fx.sparkle(fr.pos, 24, '#bfe0ff'); }, tick: () => { hero.at = fr.pos; klik.at = fr.pos; }, cam: k => ({ p: v(-3.4, 1.0, 5.4), t: v(mix(-0.8, 1.6, ez(k)), mix(1.2, 4.6, ez(k)), 0), fov: 52, span: 22 }) }
  ]; return { shots, S, cleanup: cleanupOf(S) };
}
export function freeYellow(env, w) {
  const F = freed(env, w, 'yellow'), { S, hero, fr, klik } = F, shots = [
    { dur: 1.8, line: null, enter: () => { klik.act = 'cheer'; }, cam: move([-6, 5.2, 10], [0.2, 0.8, -1], 44, [-2.2, 2.2, 5.6], [0.4, 1.1, -1.2], 44, 40), exit: F.back },
    line('y1', { enter: () => { fr.mood = 'scared'; fr.act = 'up'; }, tick: k => { fr.at = head(k > 0.5 ? klik : hero); if (k > 0.5) fr.act = 'face'; }, cam: k => face(fr, -18, 2.4, 0.1, 42)(k) }),
    line('y2', { dur: 1.9, enter: () => { klik.at = head(fr); klik.act = 'idle'; }, cam: k => { const h = klik.pos; return { p: v(h.x - 0.75, h.y + 0.02, h.z - 1.75), t: h.clone(), fov: 40, span: 14 }; } }),
    { dur: 1.3, line: null, enter: () => { fr.mood = 'sad'; fr.act = 'cloth'; fr.at = null; }, cam: k => face(fr, 8, 2.1, 0.05, 40)(k) },
    line('y3', { enter: () => { fr.mood = ''; fr.act = 'idle'; fr.at = head(hero); fr.walk(-0.5, 0.6, 2.2); hero.at = head(fr); }, tick: k => { if (k > 0.35) fr.act = 'point'; if (k > 0.62) { fr.mood = 'sad'; fr.act = 'idle'; klik.mood = 'sad'; klik.act = 'hide'; } }, cam: move([1.9, 1.5, 4.8], [-0.7, 0.98, 0.7], 42, [1.3, 1.35, 4.0], [-0.65, 1.0, 0.8], 40) })
  ]; return { shots, S, cleanup: cleanupOf(S) };
}
export function freeGreen(env, w) {
  const F = freed(env, w, 'green'), { S, hero, fr, klik } = F, shots = [
    { dur: 1.8, line: null, enter: () => { klik.act = 'cheer'; }, cam: move([6.5, 5.4, 10], [0.4, 0.8, -1], 44, [2.8, 2.2, 5.6], [0.4, 1.1, -1.2], 44, 40), exit: F.back },
    line('g1', { enter: () => { fr.act = 'belly'; fr.mood = 'happy'; fr.at = head(hero); }, cam: k => face(fr, 20, 2.3, 0.1, 42)(k) }),
    line('g2', { dur: 1.9, enter: () => { hero.mood = 'happy'; hero.at = head(fr); fr.mood = 'cry'; }, cam: k => { const h = head(hero); return { p: v(h.x + 1.5, h.y + 0.1, h.z - 1.5), t: h, fov: 38 - k * 2, span: 14 }; } }),
    line('g3', { enter: () => { fr.mood = 'scared'; fr.act = 'idle'; fr.walk(-0.6, 0.7, 2.6); klik.mood = 'scared'; }, tick: k => { fr.at = head(hero); klik.at = head(fr); if (k > 0.7) fr.act = 'point'; }, cam: move([1.7, 1.5, 4.9], [-0.7, 1.0, 0.8], 42, [1.1, 1.35, 4.1], [-0.65, 1.0, 0.9], 40) })
  ]; return { shots, S, cleanup: cleanupOf(S) };
}

/* ---------------- the light comes back, and with it an old story ---------------- */
export function lightAgain(env, w) {
  const S = new Stage(env, w), G = env.gfx, hs = S.heroes(-1.5, 1.4, 0.4), hero = hs[0], blue = S.bean('blue', 0.4, 0.9, -0.3), klik = S.add(new Klik(S.sc)), ship = S.add(new Obscura(S.sc)), count = S.add(new Count(S.sc)); klik.pos.set(-0.4, 1.8, 2.8); ship.pos.set(3, 30, 34); ship.yaw = PI; ship.g.visible = count.visible = false; count.yaw = PI; const lamp = v(0, 13, -5.6), O = () => { count.pos.copy(ship.place()); count.yaw = ship.yaw; }; S.each.push(() => { if (ship.g.visible) O(); }); for (const a of [blue, ...hs]) a.at = lamp; klik.at = lamp;
  const shots = [
    { dur: 2.4, line: null, enter: () => { env.sfx('zap', lamp); setTimeout(() => { w.lampOn = true; env.sfx('finish'); S.flash(0.6); G.fx.sparkle(lamp, 50, '#ffe9a8'); }, 900); }, cam: move([7, 3, 11], [0, 12, -5.6], 50, [6.4, 4, 12.6], [0, 12.4, -5.6], 50, 40) },
    line('l1', { enter: () => { blue.act = 'cheer'; blue.mood = 'joy'; hero.act = 'cheer'; hero.mood = 'happy'; klik.act = 'cheer'; klik.mood = 'happy'; }, tick: k => { if (k > 0.35) { blue.act = 'point'; blue.at = v(-20, 6, 30); hero.at = v(-20, 6, 30); hero.act = 'idle'; } }, cam: move([2.4, 1.3, 5.6], [-0.4, 1.25, 1], 44, [2.0, 1.25, 5.1], [-0.4, 1.3, 1], 44) }),
    { dur: 2.7, line: null, enter: () => { ship.g.visible = count.visible = true; env.sfx('rumble'); env.music(5); S.shake(0.4); count.mood = 'wide'; count.act = 'behind'; }, tick: k => { ship.pos.set(mix(16, 2, ez(k)), mix(24, 8.6, ez(k)), mix(48, 25, ez(k))); for (const a of [blue, ...hs, klik]) { a.at = v(ship.pos.x, ship.pos.y + 3, ship.pos.z); a.mood = 'scared'; a.act = 'idle'; } }, cam: move([-2.0, 1.0, -2.6], [6, 8, 20], 60, [-1.9, 1.0, -2.8], [1, 6.4, 18], 60, 40) },
    line('l2', { enter: () => { count.mood = 'wide'; count.act = 'heart'; count.at = klik.pos; }, cam: k => { const h = head(count); return { p: v(h.x + 0.9, h.y + 0.0, h.z - 2.7 + k * 0.45), t: v(h.x, h.y - 0.06, h.z), fov: 36, span: 24 }; } }),
    line('l3', { enter: () => { klik.at = head(count); klik.mood = 'sad'; klik.act = 'idle'; klik.pos.set(-0.2, 1.7, 3.3); }, cam: k => { const h = klik.pos; return { p: v(h.x + 0.55, h.y - 0.1, h.z + 1.85 - k * 0.2), t: h.clone(), fov: 40, span: 16 }; } }),
    line('l4', { dur: 2.1, enter: () => { hero.at = klik.pos; hero.mood = 'scared'; }, cam: k => { const h = head(hero); return { p: v(h.x + 1.1, h.y + 0.1, h.z + 1.9), t: h, fov: 38, span: 14 }; } }),
    line('l5', { enter: () => { klik.at = head(hero); hero.mood = 'sad'; blue.mood = 'sad'; blue.at = klik.pos; }, tick: k => { if (k > 0.55) klik.at = head(count); if (k > 0.5) count.mood = 'sad'; }, cam: k => k < 0.52 ? move([-2.7, 1.5, 5.7], [-0.5, 1.45, 2.6], 40, [-2.4, 1.5, 5.3], [-0.5, 1.45, 2.6], 40)(k / 0.52) : (() => { const h = head(count), q = (k - 0.52) / 0.48; return { p: v(h.x - 0.6, h.y + 0.05, h.z - 2.0 + q * 0.3), t: v(h.x, h.y - 0.03, h.z), fov: 34, span: 24 }; })() }),
    line('l6', { enter: () => { count.mood = 'angry'; count.act = 'point'; count.at = head(hero); S.shake(0.5); env.sfx('thunder'); G.lightning = 0.7; }, cam: k => { const h = head(count); return { p: v(h.x + 1.4, h.y - 0.7, h.z - 3.6), t: v(h.x, h.y - 0.25, h.z), fov: 42, span: 24 }; } }),
    { dur: 2.4, line: null, enter: () => { env.sfx('wind'); }, tick: k => { ship.pos.set(2 - k * 6, 8.6 + ez(k) * 30, 25 + ez(k) * 26); ship.pit = -0.12 * k; for (const a of [blue, ...hs, klik]) { a.at = ship.pos; a.mood = k > 0.5 ? 'angry' : 'scared'; } }, cam: move([-1.9, 1.0, -2.8], [1, 6.4, 18], 60, [-1.9, 1.0, -2.8], [-2, 17, 24], 60, 40) }
  ]; return { shots, S, cleanup: cleanupOf(S) };
}

/* ---------------- the Count's gallery ---------------- */
export function theHall(env, w) {
  const S = new Stage(env, w), G = env.gfx, hs = S.heroes(-0.6, -9.6, PI), hero = hs[0], klik = S.add(new Klik(S.sc)), count = S.add(new Count(S.sc)); klik.pos.set(0.9, 1.7, -9.4); count.pos.set(0, 0.7, -19.4); count.yaw = PI; const E = v(0, 5.6, -24); count.at = E; count.mood = 'sad'; count.act = 'behind'; hs.forEach(h => { h.at = head(count); }); klik.at = head(count);
  const shots = [
    { dur: 3.4, line: null, enter: () => { hs.forEach((h, i) => { h.put(-0.6 - i, 0, -2 + i * 0.5, PI); h.walk(-0.6 - i, -13.6 + i * 0.5, 3.2); }); }, tick: (k, dt) => { klik.pos.set(0.9, 1.7, hero.pos.z + 0.3); klik.vel.set(0, 0, -3); }, cam: move([5.2, 2.6, 10], [0, 4.4, -22], 54, [2.6, 2.2, -2], [0, 3.6, -22], 54, 40) },
    line('e1', { enter: () => { hs.forEach((h, i) => { h.to = null; h.put(-0.7 - i, 0, -14.2 + i * 0.4, PI); }); klik.pos.set(1.1, 1.7, -13.8); klik.vel.set(0, 0, 0); }, cam: move([3.2, 2.3, -15.2], [0, 2.4, -19.6], 44, [2.8, 2.3, -15.6], [0, 2.5, -19.6], 42) }),
    line('e2', { enter: () => { hero.mood = 'sad'; hero.at = v(8, 5, -14); }, tick: k => { if (k > 0.55) hero.at = head(count); }, cam: k => { const h = head(hero); return { p: v(h.x + 0.9, h.y + 0.05, h.z - 2.1), t: h, fov: 40 - k * 2, span: 14 }; } }),
    line('e3', { enter: () => { count.at = v(0, 1.2, -14); count.yaw = PI; setTimeout(() => {}, 0); }, tick: (k, dt) => { count.yaw += (0.12 - count.yaw) * Math.min(1, dt * 2.6); if (k > 0.3) { count.act = 'heart'; count.at = v(0.3, 0.7, -16); } }, cam: k => { const h = head(count); return { p: v(h.x + 0.55, h.y - 0.08, h.z + 2.5 - k * 0.5), t: v(h.x, h.y - 0.03, h.z), fov: 36, span: 20 }; } }),
    { dur: 2.2, line: null, cam: move([-6, 3.2, -9.5], [0, 2.6, -19.5], 46, [-7, 3.6, -7.5], [0, 3, -20], 48, 40) },
    line('e4', { enter: () => { klik.mood = 'happy'; klik.act = 'wave'; klik.pos.set(0.7, 2.6, -16.6); klik.at = head(count); count.at = klik.pos; }, tick: k => { count.mood = 'wide'; if (k > 0.45) klik.act = 'cheer'; }, cam: k => k < 0.6 ? move([-0.7, 2.7, -19.0], [0.7, 2.55, -16.6], 44, [-0.5, 2.7, -18.8], [0.7, 2.55, -16.6], 42)(k / 0.6) : (() => { const h = head(count); return { p: v(h.x + 0.7, h.y, h.z + 2.0), t: h, fov: 36, span: 20 }; })() }),
    { dur: 1.9, line: null, enter: () => { klik.act = 'idle'; count.act = 'open'; count.mood = 'wide'; hero.act = 'reach'; hs.forEach((h, i) => { h.put(-0.75 - i * 0.9, 0.7, -17.6 + i * 0.3, PI); }); hero.at = head(count); hero.mood = 'happy'; count.at = head(hero); env.sfx('intoPic'); }, tick: k => { if (k > 0.45 && !S.white) { S.white = 1; env.cine.fade('#ffffff', 1, 0.9); } }, cam: move([2.9, 2.2, -15.7], [-0.3, 1.9, -18.6], 44, [2.4, 2.1, -16.2], [-0.3, 1.9, -18.6], 42) }
  ]; return { shots, S, cleanup: cleanupOf(S) };
}
/* ---------------- one more picture, with everybody in it ---------------- */
export function lastPicture(env, w) {
  const S = new Stage(env, w), G = env.gfx, fx = G.fx, hs = S.heroes(-1.75, 0.62, 0), hero = hs[0], blue = S.bean('blue', -0.62, 0.5), yellow = S.bean('yellow', 0.95, 0.85), green = S.bean('green', 2.0, 0.55), klik = S.add(new Klik(S.sc)), count = S.add(new Count(S.sc)); klik.pos.set(0, 1.35, 5.4); klik.yaw = PI; count.pos.set(6.4, 0, 2.6); count.yaw = -H; count.act = 'behind'; count.mood = 'wide'; const all = [blue, yellow, green, ...hs]; for (const a of all) a.at = klik.pos; klik.at = head(blue); let pic = null, P = null, wink = null; const smile = () => { for (const a of all) { a.mood = 'happy'; a.act = 'idle'; } };
  const shots = [
    line('e5', { enter: () => { blue.act = 'cheer'; blue.mood = 'happy'; env.music(6); }, cam: move([26, 12, 32], [0, 4.4, -2], 44, [9, 4.2, 14], [0, 1.6, -0.6], 44, 50) }),
    line('e6', { enter: () => { yellow.act = 'up'; yellow.mood = 'scared'; }, cam: k => face(yellow, -12, 2.2, 0.1, 38)(k) }),
    line('e7', { dur: 1.8, enter: () => { green.act = 'belly'; green.mood = 'happy'; green.at = v(4.7, 1.2, -0.2); }, cam: k => face(green, 14, 2.2, 0.1, 38)(k) }),
    { dur: 2.2, line: null, enter: () => { count.at = v(0, 1, 0.6); yellow.act = green.act = 'idle'; green.at = head(count); yellow.at = head(count); blue.at = head(count); hero.at = head(count); }, tick: (k, dt) => { if (count.pos.x > 0.25) { count.pos.x -= dt * 3.1; count.pos.z += (-0.75 - count.pos.z) * dt * 1.6; count.body.rotation.z = Math.sin(S.t * 9) * 0.02; } else { count.pos.x = 0.25; count.yaw += (0 - count.yaw) * Math.min(1, dt * 5); } }, cam: move([4.6, 1.8, 6.6], [2, 1.3, 0.8], 46, [3.2, 1.7, 6.2], [0.8, 1.3, 0.2], 46), exit: () => { count.pos.set(0.25, 0, -0.75); count.yaw = 0; } },
    line('e8', { dur: 2.4, enter: () => { count.act = 'heart'; count.mood = 'sad'; count.at = v(3, 1.4, 6); }, tick: k => { if (k > 0.4) count.at = v(-3, 1.4, 6); if (k > 0.75) count.at = head(hero); }, cam: k => { const h = head(count); return { p: v(h.x + 0.4, h.y - 0.1, h.z + 2.7 - k * 0.3), t: v(h.x, h.y - 0.05, h.z), fov: 38, span: 18 }; } }),
    line('e9', { dur: 1.7, enter: () => { hero.mood = 'happy'; hero.at = head(count); }, cam: k => { const h = head(hero); return { p: v(h.x + 1.3, h.y + 0.26, h.z - 1.55), t: v(h.x, h.y + 0.02, h.z), fov: 40 - k * 3, span: 14 }; } }),
    line('p7', { enter: () => { klik.act = 'cheer'; klik.mood = 'happy'; smile(); count.mood = 'happy'; count.act = 'idle'; count.at = klik.pos; for (const a of all) a.at = klik.pos; }, tick: k => { if (k > 0.94) { yellow.v.blink = 0.4; } if (k > 0.6) { blue.act = 'wave'; green.act = 'cheer'; hero.act = 'cheer'; } klik.visible = k < 0.45; }, cam: k => k < 0.45 ? face(klik, 18, 2.0, 0.1, 40)(k / 0.45) : move([0.1, 1.55, 5.4], [0.1, 1.2, 0], 44)(0), exit: () => { klik.visible = true; yellow.v.blink = 0.5; yellow.v.update({ pos: yellow.pos, yaw: yellow.yaw, vel: v(0, 0, 0), ground: true, hands: yellow.H, grab: [false, false], look: 0.1, lookYaw: 0, sz: 1, flop: false, dizzy: false, cheer: false, emote: 0, launched: false }, 0.001); pic = S.snap(v(0.1, 1.55, 5.3), v(0.1, 1.22, 0), 42); klik.flash(); S.flash(1.6); env.sfx('shutter'); } }),
    // the islands come home
    { dur: 4.4, line: null, enter: () => { smile(); for (const a of [...all]) { a.act = 'cheer'; a.at = v(0, 9, 30); } count.act = 'spread'; count.at = v(0, 9, 30); (w.decos || []).forEach(g => { g.scale.setScalar(0.01); }); env.sfx('bigflash'); }, tick: (k, dt, t) => { (w.decos || []).forEach((g, i) => { const h = g.userData.home || g.position, a = cl((t - 0.3 - i * 0.24) / 1.5), b = 1 - Math.pow(1 - a, 3); g.scale.setScalar(Math.max(0.01, b)); g.position.set(h.x * (1.5 - b * 0.72), h.y + (1 - b) * 26, h.z * (1.5 - b * 0.72)); if (a > 0 && !g.userData.pop) { g.userData.pop = 1; env.sfx('poof', g.position); fx.confetti(v(h.x * 0.8, h.y + 6, h.z * 0.8), 30); } }); }, cam: move([-1.6, 1.3, -2.6], [2, 3.4, 20], 62, [-1.9, 2.4, -3.4], [1, 4.6, 24], 62, 60) },
    line('e10', { dur: 5, enter: () => { P = S.add(new Print(S.sc, pic, { w: 1.9 })); P.flut = 0; P.rot = new THREE.Euler(-0.06, 0.1, 0.03); P.dev = 0.05; P.pos.set(0.2, 1.75, 6.6); klik.pos.set(-1.5, 1.95, 6.5); klik.at = P.pos; klik.act = 'point'; klik.mood = 'happy'; for (let i = 0; i < 4; i++) fx.confetti(v(rnd(8), 6, rnd(4)), 50); }, tick: (k, dt, t) => { P.dev = cl(0.05 + t * 0.5); if (k > 0.5) klik.act = 'clap'; if (k > 0.74 && !S.white) { S.white = 1; env.cine.fade('#ffffff', 1, 1.2); } }, cam: move([-0.5, 1.95, 10.6], [-0.35, 1.7, 6.6], 42, [-0.1, 1.85, 9.6], [0.02, 1.72, 6.6], 36) })
  ]; return { shots, S, cleanup: cleanupOf(S) };
}

/* ---------------- which scene comes after which level ---------------- */
export const SCENES = { castle: [['album', freeBlue]], lighthouse: [['night', lightAgain]], selfie: [['album', freeYellow]], pirate: [['album', freeGreen]], gallery: [['hall', theHall], ['dusk', lastPicture]] };
