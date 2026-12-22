// Puzzle and challenge mechanics: colour-switching blocks, blinking platforms, lasers, colour-order, lights-out and
// mirror puzzles, memory floors, rolling drums, wind gusts, teleporters and a key with its lock.
// Each one either derives its look from the level time or keeps its state in a few numbers that the host puts in the
// snapshot (save/load), so friends playing online see exactly what the host sees.
import R from './vendor/rapier.mjs';
import { THREE, rbox } from './gfx.js';
import { World, DT } from './world.js';

const V3 = THREE.Vector3, W = World.prototype, PI = Math.PI;
const G_WORLD = 0x0001ffff;
const COL = ['#ff5f57', '#3d8bff', '#3fcf86', '#ffd04d', '#a67cff', '#ff8fc8'];
export const PCOL = COL;
const qY = a => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
const qMul = (a, b) => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z });
const glow = (color, k = 0.15, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, emissive: color, emissiveIntensity: k, roughness: 0.45 }, o));
const cycle = (t, T, ph) => (((t / T + ph) % 1) + 1) % 1;

// a frame turns "forward u, right v" into world x, z (and back), so every puzzle also works on a road that runs diagonally
export function frame(f) {
  const yaw = f.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw), x = f.x || 0, z = f.z || 0;
  return { x, y: f.y || 0, z, yaw, fx, fz,
    at: (u, v = 0) => [x + fx * u + fz * v, z + fz * u - fx * v],
    to: (px, pz) => { const dx = px - x, dz = pz - z; return [dx * fx + dz * fz, dx * fz - dz * fx]; } };
}

// a solid box with its own mesh (never merged into the scenery, so its look can change)
function sbox(w, x, y, z, sx, sy, sz, mat, yaw = 0, o = {}) {
  const col = w.staticCol(R.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setFriction(o.friction ?? 1), x, y, z, yaw ? qY(yaw) : null);
  const m = new THREE.Mesh(rbox(sx, sy, sz, Math.min(0.06, sy / 3)), mat);
  m.castShadow = o.cast !== false; m.receiveShadow = true; m.userData.noBatch = true; if (yaw) m.rotation.y = yaw; w.add(m, x, y, z);
  return { col, m };
}
function mesh(w, geo, mat, x, y, z, yaw = 0) { const m = new THREE.Mesh(geo, mat); m.userData.noBatch = true; m.castShadow = true; m.rotation.y = yaw; w.add(m, x, y, z); return m; }
// is any player's body inside this box? (a platform must not switch on inside somebody)
W.pzBlocked = function (x, z, top, h, sx, sz, yaw = 0) {
  const F = frame({ x, z, yaw });
  return this.players.some(p => { const q = p.cur.p, [u, v] = F.to(q.x, q.z); return Math.abs(u) < sz / 2 + 0.36 && Math.abs(v) < sx / 2 + 0.36 && q.y - 0.66 < top - 0.08 && q.y + 0.66 > top - h; });
};
W.pzAdd = function (d) { this.devices.push(d); if (d.save) (this.pzl || (this.pzl = [])).push(d); return d; };
// who has just stepped onto which pad: returns each new arrival once (leaving the ground and landing again counts again)
function arrivals(w, last, find, fn) {
  for (const p of w.players) {
    if (p.ground) { const i = find(p); if (i >= 0 && last.get(p.id) !== i) fn(p, i); last.set(p.id, i); }
    else if (p.airT > 0.18) last.set(p.id, -1);
  }
}

/* ---------------- colour blocks: every jump swaps which colour is solid (with friends: a beat swaps it) ---------------- */
W.chromaState = function () {
  if (this.chr) return this.chr;
  const st = this.chr = { phase: 0, blocks: [], t: 0, cp: 0, fell: false };
  this.pzAdd({ kind: 'chroma',
    step: (dt) => {
      // a new flag, or a fall back to one, always starts from the same colour, so every try begins alike
      const fell = this.players.length === 1 && this.players.some(p => p.dropIn);
      if (this.cp !== st.cp || (fell && !st.fell)) { st.cp = this.cp; st.phase = 0; }
      st.fell = fell;
      if (this.players.length > 1) { st.t += dt; if (st.t > 2.6) { st.t = 0; st.phase ^= 1; const k = st.blocks[0]; if (k) this.ev('flip', k, -1, st.phase); } }
      for (const k of st.blocks) {
        let want = k.c === st.phase; if (want && !k.on && this.pzBlocked(k.x, k.z, k.y, k.h, k.w, k.d, k.yaw)) want = false;
        if (want !== k.on) { k.on = want; k.col.setEnabled(want); }
      }
    },
    visual: () => { for (const k of st.blocks) { const m = k.c === st.phase ? k.solid : k.ghost; if (k.m.material !== m) k.m.material = m; } },
    save: () => st.phase, load: v => { st.phase = v; } });
  this.onJump = p => {
    if (this.players.length > 1) return; const q = p.cur.p;
    if (!st.blocks.some(k => Math.abs(k.x - q.x) < 9 && Math.abs(k.z - q.z) < 9 && Math.abs(k.y - q.y) < 7)) return;
    st.phase ^= 1; this.ev('flip', q, p.slot, st.phase);
  };
  return st;
};
W.chroma = function (x, y, z, w, d, c, o = {}) {
  const h = o.h || 0.5, yaw = o.yaw || 0, color = c ? '#3d8bff' : '#ff5f57', st = this.chromaState();
  const solid = glow(color, 0.22), ghost = glow(color, 0.6, { transparent: true, opacity: 0.13, depthWrite: false });
  const b = sbox(this, x, y - h / 2, z, w, h, d, solid, yaw);
  b.m.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color })));
  const k = { x, y, z, w, d, h, yaw, c: c ? 1 : 0, col: b.col, m: b.m, solid, ghost, on: true }; st.blocks.push(k);
  if (k.c !== st.phase) { k.on = false; k.col.setEnabled(false); b.m.material = ghost; }
  return k;
};

/* ---------------- blinking platforms: solid on the beat, they flash just before they vanish ---------------- */
W.blink = function (x, y, z, w, d, o = {}) {
  const h = 0.45, T = o.period || 3.2, on = o.on ?? 0.6, ph = o.phase || 0, yaw = o.yaw || 0, color = o.color || '#ffd04d';
  const mat = glow(color, 0.2), faint = glow(color, 0.5, { transparent: true, opacity: 0.11, depthWrite: false });
  const b = sbox(this, x, y - h / 2, z, w, h, d, mat, yaw);
  b.m.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color })));
  let live = true;
  this.devices.push({ kind: 'blink',
    step: () => { let want = cycle(this.time, T, ph) < on; if (want && !live && this.pzBlocked(x, z, y, h, w, d, yaw)) want = false; if (want !== live) { live = want; b.col.setEnabled(want); } },
    visual: () => { const f = cycle(this.rtime ?? this.time, T, ph), solid = f < on, left = (on - f) * T, warn = solid && left < 0.8; const m = solid && !(warn && Math.floor(left * 9) % 2 === 0) ? mat : faint; if (b.m.material !== m) b.m.material = m; mat.emissiveIntensity = warn ? 0.85 : 0.2; } });
};

/* ---------------- lasers: touch a beam and you are back at the checkpoint. Heavy things block them ---------------- */
const segDist = (A, dir, L, px, py, pz) => { const t = Math.max(0, Math.min(L, (px - A.x) * dir.x + (py - A.y) * dir.y + (pz - A.z) * dir.z)); return Math.hypot(px - A.x - dir.x * t, py - A.y - dir.y * t, pz - A.z - dir.z * t); };
function beamGeo(r) { const g = new THREE.CylinderGeometry(r, r, 1, 8, 1, true); g.translate(0, 0.5, 0); g.rotateX(PI / 2); return g; }
function beamMesh(w, color, r = 0.05) {
  const g = new THREE.Group(); g.userData.noBatch = true;
  g.add(new THREE.Mesh(beamGeo(r), new THREE.MeshBasicMaterial({ color: '#ffffff' })));
  g.add(new THREE.Mesh(beamGeo(r * 3), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));
  w.root.add(g); return g;
}
W.laser = function (a, b, o = {}) {
  const A0 = new V3(...a), B0 = new V3(...b), mv = o.move ? new V3(...o.move) : null, T = o.period || 3, ph = o.phase || 0, bl = o.blink;
  const beam = beamMesh(this, '#ff2a3c'), endM = this.M.get('rubber'), lampM = glow('#ff2a3c', 1.4);
  const ends = [A0, B0].map(P => { const g = new THREE.Group(); g.userData.noBatch = true; g.add(new THREE.Mesh(rbox(0.3, 0.3, 0.3, 0.05), endM)); const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lampM); l.position.y = 0.2; g.add(l); this.root.add(g); g.position.copy(P); return g; });
  const A = new V3(), B = new V3(), dir = new V3();
  const place = t => { const k = mv ? Math.sin(2 * PI * (t / T + ph)) : 0; A.copy(A0); B.copy(B0); if (mv) { A.addScaledVector(mv, k); B.addScaledVector(mv, k); } dir.copy(B).sub(A); const full = dir.length(); dir.divideScalar(full || 1); return full; };
  const timeOn = t => !bl || cycle(t, bl.period || 2.4, bl.phase || 0) < (bl.on ?? 0.5);
  let live = true, L = A0.distanceTo(B0);
  this.pzAdd({ kind: 'laser',
    step: () => {
      live = timeOn(this.time) && !(o.off && this.sig(o.off) >= 0.5);
      const full = place(this.time); L = full; if (!live) return;
      const hit = this.pw.castRay(new R.Ray(A, dir), full, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, c => { const bb = c.parent(); return !!bb && bb.isDynamic() && !this.isPlayerPart(bb); });
      if (hit) L = hit.timeOfImpact;
      for (const p of this.players) {
        if (p.seat || p.dropIn) continue; const q = p.cur.p;
        if (segDist(A, dir, L, q.x, q.y - 0.3, q.z) < 0.4 || segDist(A, dir, L, q.x, q.y, q.z) < 0.4 || segDist(A, dir, L, q.x, q.y + 0.3, q.z) < 0.4) { this.ev('laser', q, p.slot); this.respawnPlayer(p); }
      }
    },
    visual: () => {
      place(this.rtime ?? this.time); ends[0].position.copy(A); ends[1].position.copy(B);
      beam.visible = live; if (live) { beam.position.copy(A); beam.lookAt(B); beam.scale.set(1, 1, Math.max(0.01, L)); }
      // a blinking beam glows faintly just before it comes back
      lampM.emissiveIntensity = live ? 1.4 : bl && cycle(this.time, bl.period || 2.4, bl.phase || 0) > 0.82 ? 0.9 : 0.1;
    },
    save: () => [live ? 1 : 0, Math.round(L * 100) / 100], load: v => { live = !!v[0]; L = v[1]; } });
};
// a tall, heavy block: push it in front of an emitter and the beams behind it go dark
W.shieldBlock = function (x, y, z, o = {}) {
  const w = o.w || 0.9, h = o.h || 2.5, d = o.d || 0.9;
  const b = this.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.4).setAngularDamping(1).setCcdEnabled(true), x, y + h / 2 + 0.01, z);
  b.setEnabledRotations(false, true, false, true);
  this.pw.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setDensity(o.density || 14).setFriction(0.45).setCollisionGroups(G_WORLD), b);
  const g = new THREE.Group(), body = new THREE.Mesh(rbox(w, h, d, 0.08), this.M.get('metal')); g.add(body);
  for (const yy of [-h * 0.32, h * 0.32]) { const band = new THREE.Mesh(rbox(w * 1.03, 0.14, d * 1.03, 0.03), this.M.get('yellow')); band.position.y = yy; g.add(band); }
  this.shadow(g); return this.track(b, g);
};

/* ---------------- colour order: watch the orb, then step on the coloured pads in the same order ---------------- */
W.sequence = function (f, pads, order, sig, o = {}) {
  const F = frame(f), y = F.y, len = order.length, last = new Map();
  let prog = 0, solved = false, flash = -1, flashT = 0;
  const list = pads.map(([u, v, c]) => { const [x, z] = F.at(u, v), mat = glow(COL[c], 0.15); sbox(this, x, y + 0.06, z, 1.3, 0.12, 1.3, mat, F.yaw); return { u, v, c, mat }; });
  const [ox, oz] = F.at(...(o.show || [pads[0][0] + 2.2, 0]));
  mesh(this, new THREE.CylinderGeometry(0.12, 0.2, 2.6, 10), this.M.get('rubber'), ox, y + 1.3, oz);
  this.staticCol(R.ColliderDesc.cylinder(1.3, 0.18), ox, y + 1.3, oz);
  const orbM = glow('#8b929e', 0.1), orb = mesh(this, new THREE.SphereGeometry(0.55, 24, 16), orbM, ox, y + 3.1, oz);
  const dots = order.map((_, i) => { const m = glow('#3a4050', 0.1), s = mesh(this, new THREE.SphereGeometry(0.13, 12, 8), m, ox + F.fz * (i - (len - 1) / 2) * 0.36, y + 2.15, oz - F.fx * (i - (len - 1) / 2) * 0.36); s.castShadow = false; return m; });
  this.pzAdd({ kind: 'sequence',
    step: (dt) => {
      flashT -= dt;
      arrivals(this, last, p => { const q = p.cur.p; if (Math.abs(q.y - y - 0.8) > 0.45) return -1; const [u, v] = F.to(q.x, q.z); return list.findIndex(k => Math.abs(u - k.u) < 0.72 && Math.abs(v - k.v) < 0.72); }, (p, i) => {
        if (solved) return; flash = i; flashT = 0.6;
        if (list[i].c === order[prog]) { prog++; this.ev('tick', p.cur.p, p.slot); if (prog >= len) { solved = true; this.ev('solved', p.cur.p, p.slot); } }
        else if (prog > 0 || list[i].c !== order[0]) { prog = 0; this.ev('wrong', p.cur.p, p.slot); }
      });
      this.setSig(sig, solved ? 1 : 0);
    },
    visual: () => {
      const t = this.time % (len * 0.85 + 1.8), k = Math.floor(t / 0.85), lit = !solved && k < len && t - k * 0.85 < 0.6;
      const c = solved ? '#48e08f' : lit ? COL[order[k]] : '#8b929e'; orbM.color.set(c); orbM.emissive.set(c); orbM.emissiveIntensity = lit || solved ? 1.1 : 0.08; orb.scale.setScalar(lit ? 1.12 : 1);
      dots.forEach((m, i) => { const on = solved || i < prog; m.color.set(on ? '#48e08f' : '#3a4050'); m.emissive.set(on ? '#48e08f' : '#3a4050'); m.emissiveIntensity = on ? 1 : 0.1; });
      list.forEach((k2, i) => { k2.mat.emissiveIntensity = solved ? 0.5 : i === flash && flashT > 0 ? 1.2 : 0.15; });
    },
    save: () => [prog, solved ? 1 : 0, flashT > 0 ? flash : -1], load: v => { prog = v[0]; solved = !!v[1]; flash = v[2]; flashT = v[2] >= 0 ? 0.6 : 0; } });
};

/* ---------------- lights out: jump onto a tile and it and its neighbours switch over. Light all of them ---------------- */
W.lights = function (f, n, size, presses, sig, o = {}) {
  const F = frame(f), y = F.y, full = (1 << (n * n)) - 1, was = new Map(), last = new Map();
  const flip = (m, i, j) => { for (const [a, b] of [[i, j], [i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (a >= 0 && b >= 0 && a < n && b < n) m ^= 1 << (a * n + b); return m; };
  const start = presses.reduce((m, [i, j]) => flip(m, i, j), full);
  let mask = start, solved = false;
  const mats = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const [x, z] = F.at((i - (n - 1) / 2) * size, (j - (n - 1) / 2) * size), mat = glow('#ffd04d', 0.6); sbox(this, x, y + 0.08, z, size - 0.14, 0.16, size - 0.14, mat, F.yaw); mats.push(mat); }
  let reset = null;
  if (o.reset) { const [x, z] = F.at(...o.reset); const mat = glow('#ff5f57', 0.3); sbox(this, x, y + 0.07, z, 1.3, 0.14, 1.3, mat, F.yaw); reset = { x, z }; }
  this.pzAdd({ kind: 'lights',
    step: () => {
      for (const p of this.players) {
        const landed = p.ground && !was.get(p.id) && this.time - (p.jumpAt ?? -9) < 1.7; was.set(p.id, p.ground);
        if (!landed || solved) continue; const q = p.cur.p; if (Math.abs(q.y - y - 0.84) > 0.5) continue;
        const [u, v] = F.to(q.x, q.z), i = Math.round(u / size + (n - 1) / 2), j = Math.round(v / size + (n - 1) / 2);
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        mask = flip(mask, i, j); this.ev('tick', q, p.slot);
        if (mask === full) { solved = true; this.ev('solved', q, p.slot); }
      }
      if (reset) arrivals(this, last, p => Math.hypot(p.cur.p.x - reset.x, p.cur.p.z - reset.z) < 0.8 && Math.abs(p.cur.p.y - y - 0.82) < 0.45 ? 0 : -1, p => { if (!solved) { mask = start; this.ev('lever', p.cur.p, p.slot); } });
      this.setSig(sig, solved ? 1 : 0);
    },
    visual: () => mats.forEach((m, k) => { const on = (mask >> k) & 1; const c = solved ? '#48e08f' : on ? '#ffd04d' : '#39415a'; m.color.set(c); m.emissive.set(c); m.emissiveIntensity = on ? 0.75 : 0.08; }),
    save: () => [mask, solved ? 1 : 0], load: v => { mask = v[0]; solved = !!v[1]; } });
};

/* ---------------- mirrors: step on a pad to turn its mirror; lead the beam of light to the crystal ---------------- */
W.mirrors = function (f, o) {
  const F = frame(f), y = F.y, last = new Map(), H = 1.25;
  const M = o.mirrors.map(([u, v, s, pu, pv]) => ({ u, v, s, pu, pv }));
  let solved = false;
  const nWorld = s => { const a = s * PI / 4, nu = Math.cos(a), nv = Math.sin(a); return [nu * F.fx + nv * F.fz, nu * F.fz - nv * F.fx]; };
  // follow the light in the puzzle's own u, v plane
  const trace = () => {
    let ou = o.emitter[0], ov = o.emitter[1], du = o.dir[0], dv = o.dir[1], used = -1, hit = false; const segs = [];
    const near = (pu, pv, r) => { const t = (pu - ou) * du + (pv - ov) * dv; return t > 0.3 && Math.hypot(pu - ou - du * t, pv - ov - dv * t) < r ? t : Infinity; };
    for (let k = 0; k < 10; k++) {
      let best = Infinity, bi = -1;
      M.forEach((m, i) => { if (i === used) return; const t = near(m.u, m.v, 0.45); if (t < best) { best = t; bi = i; } });
      const tr = near(o.receiver[0], o.receiver[1], 0.6);
      if (tr < best) { segs.push([ou, ov, o.receiver[0], o.receiver[1]]); hit = true; break; }
      if (bi < 0) { segs.push([ou, ov, ou + du * 14, ov + dv * 14]); break; }
      const m = M[bi]; segs.push([ou, ov, m.u, m.v]); ou = m.u; ov = m.v; used = bi;
      const a = m.s * PI / 4, nu = Math.cos(a), nv = Math.sin(a), dot = du * nu + dv * nv;
      if (Math.abs(dot) > 0.1) { du = Math.round((du - 2 * dot * nu) * 1000) / 1000; dv = Math.round((dv - 2 * dot * nv) * 1000) / 1000; }
    }
    return { segs, hit };
  };
  const post = (u, v, h, r) => { const [x, z] = F.at(u, v); mesh(this, new THREE.CylinderGeometry(r, r * 1.3, h, 12), this.M.get('rubber'), x, y + h / 2, z); this.staticCol(R.ColliderDesc.cylinder(h / 2, r), x, y + h / 2, z); return [x, z]; };
  const glass = new THREE.MeshStandardMaterial({ color: '#dff3ff', roughness: 0.06, metalness: 0.95, emissive: '#6fb8e8', emissiveIntensity: 0.25 });
  const views = M.map((m, i) => {
    const [x, z] = post(m.u, m.v, 0.55, 0.12);
    const g = new THREE.Group(); g.userData.noBatch = true; g.position.set(x, y + H, z); this.root.add(g);
    g.add(new THREE.Mesh(rbox(0.08, 1.35, 1.15, 0.02), glass)); const rim = new THREE.Mesh(rbox(0.06, 1.5, 1.3, 0.02), this.M.get('darkwood')); rim.position.x = -0.07; g.add(rim);
    const [px, pz] = F.at(m.pu, m.pv), pmat = glow(COL[(i + 1) % COL.length], 0.25); sbox(this, px, y + 0.07, pz, 1.2, 0.14, 1.2, pmat, F.yaw);
    return { g, px, pz, pmat, a: null };
  });
  { const [x, z] = post(...o.emitter, 1.0, 0.25); mesh(this, new THREE.SphereGeometry(0.3, 16, 12), glow('#8fe3ff', 1.6), x, y + H, z); }
  const [rx, rz] = post(...o.receiver, 0.8, 0.22), crystalM = glow('#6b7488', 0.2), crystal = mesh(this, new THREE.OctahedronGeometry(0.45, 0), crystalM, rx, y + H, rz);
  const beams = Array.from({ length: 10 }, () => beamMesh(this, '#4fd0ff', 0.04));
  const A = new V3(), B = new V3();
  this.pzAdd({ kind: 'mirrors',
    step: () => {
      arrivals(this, last, p => Math.abs(p.cur.p.y - y - 0.82) > 0.45 ? -1 : views.findIndex(v => Math.hypot(p.cur.p.x - v.px, p.cur.p.z - v.pz) < 0.7), (p, i) => {
        if (solved) return; M[i].s = (M[i].s + 1) % 4; this.ev('lever', p.cur.p, p.slot);
        if (trace().hit) { solved = true; this.ev('solved', p.cur.p, p.slot); }
      });
      this.setSig(o.sig, solved ? 1 : 0);
    },
    visual: () => {
      views.forEach((v, i) => { const [nx, nz] = nWorld(M[i].s), want = Math.atan2(-nz, nx); if (v.a === null) v.a = want; let d = want - v.a; d = Math.atan2(Math.sin(d), Math.cos(d)); v.a += d * 0.25; v.g.rotation.y = v.a; v.pmat.emissiveIntensity = solved ? 0.6 : 0.25; });
      const { segs } = trace();
      beams.forEach((bm, i) => { const s = segs[i]; bm.visible = !!s; if (!s) return; const [ax, az] = F.at(s[0], s[1]), [bx, bz] = F.at(s[2], s[3]); A.set(ax, y + H, az); B.set(bx, y + H, bz); bm.position.copy(A); bm.lookAt(B); bm.scale.set(1, 1, A.distanceTo(B)); });
      const c = solved ? '#48e08f' : '#6b7488'; crystalM.color.set(c); crystalM.emissive.set(c); crystalM.emissiveIntensity = solved ? 1.3 : 0.2; crystal.rotation.y = this.time * (solved ? 2.5 : 0.6);
    },
    save: () => [...M.map(m => m.s), solved ? 1 : 0], load: v => { M.forEach((m, i) => { m.s = v[i]; }); solved = !!v[M.length]; } });
};

/* ---------------- memory floor: the purple pad shows the safe tiles for a moment; all the others give way ---------------- */
W.memoryFloor = function (f, cols, rows, size, safe, o = {}) {
  const F = frame(f), y = F.y, last = new Map(), tiles = [], isSafe = new Set(safe.map(([r, c]) => r * cols + c));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [x, z] = F.at(r * size + size / 2, (c - (cols - 1) / 2) * size), mat = glow('#8f95a6', 0.06), b = sbox(this, x, y - 0.18, z, size - 0.12, 0.36, size - 0.12, mat, F.yaw);
    tiles.push({ x, z, col: b.col, m: b.m, mat, safe: isSafe.has(r * cols + c), gone: 0 });
  }
  const [px, pz] = F.at(o.pad ?? -1.3, o.padV || 0), pmat = glow('#a67cff', 0.5); sbox(this, px, y + 0.07, pz, 1.3, 0.14, 1.3, pmat, F.yaw);
  let show = 0, fallen = 0;
  this.pzAdd({ kind: 'memory',
    step: (dt) => {
      show = Math.max(-1.5, show - dt);
      arrivals(this, last, p => Math.hypot(p.cur.p.x - px, p.cur.p.z - pz) < 0.8 && Math.abs(p.cur.p.y - y - 0.82) < 0.45 ? 0 : -1, p => { if (show <= -1.5 + 1e-6) { show = o.time || 3; this.ev('solved', p.cur.p, p.slot, 1); } });
      tiles.forEach((t, k) => {
        if (!t.safe && !t.gone && this.players.some(p => p.ground && p.groundCol === t.col.handle)) { t.gone = 4; t.col.setEnabled(false); fallen |= 1 << k; this.ev('crumble', { x: t.x, y, z: t.z }, -1, 1); }
        else if (t.gone > 0) { t.gone -= dt; if (t.gone <= 0 && !this.pzBlocked(t.x, t.z, y, 0.36, size, size, F.yaw)) { t.gone = 0; t.col.setEnabled(true); fallen &= ~(1 << k); } else if (t.gone <= 0) t.gone = 0.1; }
      });
    },
    visual: () => {
      tiles.forEach((t, k) => { const gone = (fallen >> k) & 1; t.m.visible = !gone; const lit = show > 0 && t.safe; t.mat.color.set(lit ? '#48e08f' : '#8f95a6'); t.mat.emissive.set(lit ? '#48e08f' : '#8f95a6'); t.mat.emissiveIntensity = lit ? 0.9 : 0.06; });
      pmat.emissiveIntensity = show > 0 ? 1.2 : show <= -1.5 + 1e-6 ? 0.5 + Math.sin(this.time * 4) * 0.25 : 0.08;
    },
    save: () => [fallen, Math.round(show * 10) / 10], load: v => { fallen = v[0]; show = v[1]; } });
};

/* ---------------- rolling drum: a log that turns under your feet ---------------- */
W.drum = function (x, y, z, r, len, speed, yaw = 0) {
  const base = qMul(qY(yaw), { x: Math.sin(PI / 4), y: 0, z: 0, w: Math.cos(PI / 4) });
  const b = this.body(R.RigidBodyDesc.kinematicPositionBased(), x, y - r, z, base);
  this.pw.createCollider(R.ColliderDesc.cylinder(len / 2, r).setFriction(1).setCollisionGroups(G_WORLD), b);
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 24), this.M.get('wood')));
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, s = new THREE.Mesh(rbox(0.12, len * 0.98, 0.07, 0.02), this.M.get(i % 2 ? 'darkwood' : 'orange')); s.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); s.rotation.y = a; g.add(s); }
  for (const s of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 8, 28), this.M.get('metal')); ring.rotation.x = PI / 2; ring.position.y = s * len / 2; g.add(ring); }
  this.shadow(g); const tr = this.track(b, g, { meta: { nograb: true } });
  let a = 0;
  this.devices.push({ kind: 'drum', tr, step: (dt) => { a += speed * dt; b.setNextKinematicRotation(qMul(base, qY(a))); } });
};

/* ---------------- wind gusts: they push you sideways; stand behind something to shelter ---------------- */
W.wind = function (f, box, side, o = {}) {
  const F = frame(f), T = o.period || 4, on = o.on ?? 0.45, ph = o.phase || 0, speed = o.speed || 4.2;
  const [u0, u1, v0, v1] = box, wx = F.fz * side, wz = -F.fx * side, y = F.y;
  const blowing = t => cycle(t, T, ph) < on;
  this.devices.push({ kind: 'gust',
    step: (dt) => {
      if (!blowing(this.time)) return;
      for (const p of this.players) {
        const q = p.cur.p; if (p.seat || q.y < y - 1 || q.y > y + 4.5) continue; const [u, v] = F.to(q.x, q.z); if (u < u0 || u > u1 || v < v0 || v > v1) continue;
        const hit = this.pw.castRay(new R.Ray({ x: q.x, y: q.y - 0.2, z: q.z }, { x: -wx, y: 0, z: -wz }), 1.5, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, c => { const bb = c.parent(); return !bb || bb.isFixed() || bb.isKinematic(); });
        if (hit) continue;
        p.windX = (p.windX || 0) + wx * speed; p.windZ = (p.windZ || 0) + wz * speed;
      }
    },
    visual: () => {
      const f2 = cycle(this.time, T, ph), live = f2 < on, soon = f2 > 1 - 0.7 / T;
      if (!live && !soon) return;
      for (let i = live ? 4 : 1; i > 0; i--) {
        if (Math.random() > (live ? 0.9 : 0.4)) continue;
        const u = u0 + Math.random() * (u1 - u0), v = side > 0 ? v0 : v1, [x, z] = F.at(u, v);
        this.gfx.fx.emit({ p: new V3(x, y + 0.3 + Math.random() * 2.2, z), v: new V3(wx * (live ? 11 : 4), 0, wz * (live ? 11 : 4)), life: (v1 - v0) / (live ? 11 : 5), size: live ? 0.075 : 0.05, col: '#eef7ff', drag: 0 });
      }
    } });
};

// a pane of glass above a low wall: you can see through it, but not climb onto the wall and stroll past the puzzle
W.glass = function (x, y, z, w, h, d, yaw = 0) {
  this.staticCol(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0), x, y + h / 2, z, yaw ? qY(yaw) : null);
  const m = new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.11, depthWrite: false });
  const g = mesh(this, new THREE.BoxGeometry(Math.min(w, 0.08) || w, h, d), m, x, y + h / 2, z); g.rotation.y = yaw; g.castShadow = false;
};

/* ---------------- teleporters: step in, come out somewhere else (whatever you carry comes too) ---------------- */
W.tele = function (x, y, z, to, o = {}) {
  const color = o.color || '#a67cff', r = o.r || 0.75;
  const ringM = glow(color, 1.2), ring = mesh(this, new THREE.TorusGeometry(r, 0.1, 10, 40), ringM, x, y + 0.12, z); ring.rotation.x = PI / 2;
  const colM = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const column = mesh(this, new THREE.CylinderGeometry(r * 0.85, r * 0.95, 2.2, 28, 1, true), colM, x, y + 1.15, z); column.castShadow = false;
  this.devices.push({ kind: 'tele',
    step: () => {
      for (const b of this.bodiesIn(x, y + 0.6, z, r * 0.6, 0.55, r * 0.6)) { if (this.isPlayerPart(b)) continue; b.setTranslation({ x: to[0], y: to[1] + 1.4, z: to[2] }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); this.ev('tele', { x: to[0], y: to[1], z: to[2] }, -1); }
      for (const p of this.players) {
        const q = p.cur.p; if (p.seat || (p.teleT || 0) > this.time || Math.hypot(q.x - x, q.z - z) > r * 0.8 || q.y - y < 0.2 || q.y - y > 1.6) continue;
        // whatever you are holding comes with you, still in your hands: everything moves by the same offset
        for (let i = 0; i < 2; i++) { const g = p.grab[i]; if (g && (g.fixed || this.isPlayerPart(g.body))) p.release(i); }
        const from = p.body.translation(), dx = to[0] - from.x, dy = to[1] + 1.0 - from.y, dz = to[2] - from.z;
        const move = b => { const t = b.translation(); b.setTranslation({ x: t.x + dx, y: t.y + dy, z: t.z + dz }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); };
        [p.body, ...p.hands, ...new Set(p.grab.filter(Boolean).map(g => g.body))].forEach(move);
        p.vel.set(0, 0, 0); p.lastVy = 0; p.readCur(); p.savePrev();
        p.teleT = this.time + 1; const yaw = o.yaw ?? p.facing; p.facing = yaw; p.input.yaw = yaw; p.respawnYaw = yaw;
        this.ev('tele', { x: to[0], y: to[1] + 1, z: to[2] }, p.slot);
      }
    },
    visual: () => { ring.rotation.z = this.time * 2; colM.opacity = 0.18 + Math.sin(this.time * 3 + x) * 0.07; } });
};

/* ---------------- the key and its lock, a pad that stays pressed, and the crystals that show what is solved ---------------- */
W.keyItem = function (x, y, z) {
  const b = this.body(R.RigidBodyDesc.dynamic().setLinearDamping(0.3).setAngularDamping(1).setCcdEnabled(true), x, y + 0.3, z);
  this.pw.createCollider(R.ColliderDesc.cuboid(0.18, 0.18, 0.45).setDensity(9).setFriction(0.9).setCollisionGroups(G_WORLD), b);
  const gold = new THREE.MeshStandardMaterial({ color: '#ffcf3a', metalness: 0.85, roughness: 0.25, emissive: '#a06800', emissiveIntensity: 0.7 });
  const g = new THREE.Group(), ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.06, 10, 24), gold); ring.rotation.y = PI / 2; ring.position.z = -0.28; g.add(ring);
  const bar = new THREE.Mesh(rbox(0.1, 0.1, 0.6, 0.03), gold); bar.position.z = 0.15; g.add(bar);
  for (const zz of [0.3, 0.43]) { const tooth = new THREE.Mesh(rbox(0.08, 0.17, 0.07, 0.02), gold); tooth.position.set(0, -0.12, zz); g.add(tooth); }
  this.shadow(g); return this.track(b, g);
};
W.keyLock = function (x, y, z, key, sig) {
  this.cyl(x, y + 0.4, z, 0.55, 0.8, { mat: 'stoneplain' });
  const m = glow('#ffcf3a', 0.2), ring = mesh(this, new THREE.TorusGeometry(0.7, 0.07, 8, 32), m, x, y + 0.85, z); ring.rotation.x = PI / 2;
  let done = false;
  this.pzAdd({ kind: 'lock',
    step: () => {
      if (!done && Math.hypot(key.cur.p.x - x, key.cur.p.z - z) < 1.15 && Math.abs(key.cur.p.y - y - 1) < 1.2) { done = true; for (const p of this.players) p.dropBody(key.body.handle); key.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true); key.respawn = false; this.meta.set(key.body.handle, { nograb: true }); this.ev('solved', { x, y: y + 1, z }, -1); }
      if (done) key.body.setNextKinematicTranslation({ x, y: y + 1.15, z });
      this.setSig(sig, done ? 1 : 0);
    },
    visual: () => { m.color.set(done ? '#48e08f' : '#ffcf3a'); m.emissive.set(done ? '#48e08f' : '#ffcf3a'); m.emissiveIntensity = done ? 1.2 : 0.3 + Math.sin(this.time * 3) * 0.2; },
    save: () => done ? 1 : 0, load: v => { done = !!v; } });
};
W.latch = function (x, y, z, sig, o = {}) {
  const color = o.color || '#ffb347', m = glow(color, 0.3); sbox(this, x, y + 0.07, z, 1.4, 0.14, 1.4, m);
  let on = false;
  this.pzAdd({ kind: 'latch',
    step: () => { if (!on) for (const p of this.players) if (p.ground && Math.hypot(p.cur.p.x - x, p.cur.p.z - z) < 0.9 && Math.abs(p.cur.p.y - y - 0.82) < 0.45) { on = true; this.ev('solved', p.cur.p, p.slot); break; } this.setSig(sig, on ? 1 : 0); },
    visual: () => { const c = on ? '#48e08f' : color; m.color.set(c); m.emissive.set(c); m.emissiveIntensity = on ? 0.9 : 0.3; },
    save: () => on ? 1 : 0, load: v => { on = !!v; } });
};
W.crystals = function (x, y, z, sigs, o = {}) {
  const list = sigs.map((s, i) => {
    const dx = (i - (sigs.length - 1) / 2) * (o.gap || 1.6), m = glow('#5b6478', 0.1);
    this.cyl(x + dx, y + 0.45, z, 0.28, 0.9, { mat: 'stoneplain' });
    return { s, m, c: mesh(this, new THREE.OctahedronGeometry(0.36, 0), m, x + dx, y + 1.45, z), col: COL[o.colors ? o.colors[i] : i + 1] };
  });
  let mask = 0;
  this.pzAdd({ kind: 'crystals',
    step: () => { mask = list.reduce((a, k, i) => a | (this.sig(k.s) >= 0.5 ? 1 << i : 0), 0); },
    visual: () => list.forEach((k, i) => { const on = (mask >> i) & 1; k.m.color.set(on ? k.col : '#5b6478'); k.m.emissive.set(on ? k.col : '#5b6478'); k.m.emissiveIntensity = on ? 1.4 : 0.08; k.c.rotation.y = this.time * (on ? 2 : 0.4); }),
    save: () => mask, load: v => { mask = v; } });
};
// floating coloured orbs: clues for the teleporter riddles
W.orbs = function (list) {
  for (const [x, y, z, c] of list) { const o = mesh(this, new THREE.SphereGeometry(0.42, 20, 14), glow(COL[c], 0.9), x, y, z); o.castShadow = false; this.anim.push(t => { o.position.y = y + Math.sin(t * 1.4 + x + z) * 0.14; }); }
};
export { DT };
