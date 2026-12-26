// Tied together (13.0): whoever goes through the giant house with friends hangs on one elastic rope with them. It holds somebody who falls, it
// drags along whoever sleeps, one can pull a friend up on it (or fling him past), and when it is stretched too far it snaps and both fly off.
// Side by side it ties itself again. Only the host works it out; everybody else is told which ropes there are.
import { THREE } from './gfx.js';
const V3 = THREE.Vector3, S = Math.sin, C = Math.cos, PI = Math.PI, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), r2 = x => Math.round(x * 100) / 100;
const LEN = 4.4, HARD = 9.6, FAR = 15, N = 20;   // how long it hangs loose; where it breaks; from where on it is simply too far
export const bondOK = def => !!(def.chain || def.story || def.puzzle) && !(def.party || def.world || def.survival || def.saga || def.run || def.photo);
const place = p => p.wallF ? 1 : p.tvF ? 2 : 0;   // in the room, in the wall, in the television

export class Bond {
  constructor(w, on) { this.w = w; this.on = on; this.L = []; this.key = ''; this.vis = new Map(); this.rings = new Map(); w.bond = this; w.devices.push({ kind: 'bond', step: dt => this.step(dt) }); w.anim.push((t, dt) => this.draw(t, dt || 0.016)); }
  crew() { return this.on() ? this.w.players.filter(p => !p.away && !p.bot && !p.idle && !p.foe && !p.dead).sort((a, b) => a.slot - b.slot) : []; }
  linked(id) { const L = this.w.client ? this.net || [] : this.L.map(k => [k.a.id, k.b.id, k.on ? 1 : 0]); return L.some(k => k[2] && (k[0] === id || k[1] === id)); }
  step(dt) {
    const w = this.w, P = this.crew(), key = P.map(p => p.id).join(); if (key !== this.key) { this.key = key; const o = this.L; this.L = []; for (let i = 0; i + 1 < P.length; i++) this.L.push(o.find(k => k.a === P[i] && k.b === P[i + 1]) || { a: P[i], b: P[i + 1], on: false, cd: 0.8, len: LEN, t: 0, soft: 0, cr: 0 }); }
    for (const p of P) { const pull = !!p.input.use && !p.seat && p.flop <= 0 && !(w.spots && w.nearSpot && w.nearSpot(p.cur.p)); if (pull && !p.bdPull && this.L.some(k => k.on && (k.a === p || k.b === p))) w.ev('byank', p.cur.p, p.slot); p.bdPull = pull; p.okG = p.ground && p.flop <= 0 ? (p.okG || 0) + dt : 0; }
    const T = w.tale; for (const k of this.L) {   // (on a cart or in the balloon of a chapter nobody pulls)
      const { a, b } = k, A = a.cur.p, B = b.cur.p, dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, d = Math.hypot(dx, dy, dz) || 1e-3, loose = place(a) !== place(b) || a.seat || b.seat || a.launched > 0 || b.launched > 0 || !!T && (T.riding || T.frozen || a.busy || b.busy); k.cd = Math.max(0, k.cd - dt);
      if (!k.on) { if (k.cd <= 0 && d < 2.4 && !loose) { k.on = true; k.len = LEN; k.t = k.soft = 0; w.ev('btie', { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 + 0.4, z: (A.z + B.z) / 2 }, a.slot, b.slot); } continue; }
      if (d > FAR) { k.on = false; k.cd = 0.5; continue; } if (loose) { k.t = 0; k.soft = 0.9; k.len = LEN; continue; }
      k.soft = Math.max(0, k.soft - dt); if (k.soft > 0 && d > 6.6) { k.on = false; k.cd = 0.5; continue; }   // something carried one of them off: no drama
      const pa = a.bdPull, pb = b.bdPull, any = pa || pb; if (pa && !pb && this.haul(a, b, d, dt) || pb && !pa && this.haul(b, a, d, dt)) { k.t = 0; k.len = Math.max(1.3, Math.min(LEN, d)); continue; } k.len += cl((any ? 1.3 : LEN) - k.len, -8 * dt, 4.5 * dt); const x = d - k.len, ux = dx / d, uy = dy / d, uz = dz / d, va = a.body.linvel(), vb = b.body.linvel();
      if (x > 0) {
        const rel = (vb.x - va.x) * ux + (vb.y - va.y) * uy + (vb.z - va.z) * uz, f = cl(x * (any ? 15 : 9.5) + rel * 2.6, 0, 62) * dt, sa = pa && !pb ? 0.30 : any ? 0.8 : 1, sb = pb && !pa ? 0.30 : any ? 0.8 : 1, up = any && x > 0.5 ? 9 * dt : 0;
        a.body.setLinvel({ x: va.x + ux * f * sa, y: va.y + uy * f * sa + (pb && !pa ? up : 0), z: va.z + uz * f * sa }, true); b.body.setLinvel({ x: vb.x - ux * f * sb, y: vb.y - uy * f * sb + (pa && !pb ? up : 0), z: vb.z - uz * f * sb }, true);
        // who hangs on it does not scream, and can still swing a leg over the edge
        if (dy > 1.2 && b.ground && !a.ground) { a.airT = Math.min(a.airT, 0.6); a.screamed = true; } if (dy < -1.2 && a.ground && !b.ground) { b.airT = Math.min(b.airT, 0.6); b.screamed = true; }
        if (x > 1.6) { k.cr -= dt; if (k.cr <= 0) { k.cr = 0.55; w.ev('creak', { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z: (A.z + B.z) / 2 }, -1, 0.5); } }
      }
      k.t = d > HARD ? k.t + dt : Math.max(0, k.t - dt * 2); if (k.t > 0.14) this.snap(k, ux, uz);
    }
  }
  // p stands and pulls, q hangs below: up along the wall, out from under whatever sticks out of it, over the edge and down beside the friend
  haul(p, q, d, dt) {
    const w = this.w, A = p.cur.p, B = q.cur.p, dy = A.y - B.y; if (!p.ground || p.flop > 0 || q.ground || q.seat || d > HARD - 0.4 || dy < -0.9 || !(q.hauled > w.time - 0.15) && dy < 0.7) return false; q.hauled = w.time; if (q.flop > 0) q.getUp(true);
    const x = B.x - A.x, z = B.z - A.z, l = Math.hypot(x, z) || 1, v = q.body.linvel(), F = w.QF.EXCLUDE_SENSORS | w.QF.EXCLUDE_DYNAMIC, top = dy > -0.12 && w.pw.castRay(new w.RAY(B, { x: 0, y: 1, z: 0 }), 1.5, true, F, undefined, undefined, undefined, q.filterOwn), side = top ? 2.6 : dy > -0.12 ? (dy > 0.5 ? 0.25 : 0) : -3.0, up = top ? 0.4 : dy > -0.12 ? 3.4 : 0.6, e = Math.min(1, dt * 9);
    q.body.setLinvel({ x: v.x + (x / l * side - v.x) * e, y: v.y + (up - v.y) * e, z: v.z + (z / l * side - v.z) * e }, true); q.airT = Math.min(q.airT, 0.5); q.screamed = true; return true;
  }
  // too far. Both fly the other way
  snap(k, ux, uz) { const w = this.w, { a, b } = k, A = a.cur.p, B = b.cur.p; k.on = false; k.cd = 2.6; k.t = 0; w.ev('bsnap', { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z: (A.z + B.z) / 2 }, a.slot, b.slot); for (const [p, s] of [[a, -1], [b, 1]]) { p.stats.snaps = (p.stats.snaps || 0) + 1; if (p.flop <= 0 && !p.seat) p.startFlop(1.3); const v = p.body.linvel(); p.body.setLinvel({ x: v.x * 0.3 + ux * s * 7.5, y: Math.max(v.y * 0.3, 0) + 5.5, z: v.z * 0.3 + uz * s * 7.5 }, true); } }
  // whoever falls comes back to a friend who still stands, not to the last flag
  spawn(p) {
    if (!this.on() || (p.bdBack || -9) > this.w.time - 0.6) return null; const L = this.crew().filter(q => q !== p && (q.okG || 0) > 0.35 && !q.seat && !place(q)); if (!L.length || !this.crew().includes(p)) return null; const own = this.L.filter(k => k.a === p || k.b === p).map(k => k.a === p ? k.b : k.a), q = L.find(o => own.includes(o)) || L[0], c = q.cur.p, w = this.w; p.bdBack = w.time;
    for (const r of [1.1, 0.7]) for (let i = 0; i < 8; i++) { const a = q.facing + PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 4, x = c.x + S(a) * r, z = c.z + C(a) * r, h = w.pw.castRay(new w.RAY({ x, y: c.y + 0.3, z }, { x: 0, y: -1, z: 0 }), 1.7, true, w.QF.EXCLUDE_SENSORS); if (h && !w.pw.castRay(new w.RAY(c, { x: S(a), y: 0, z: C(a) }), r + 0.4, true, w.QF.EXCLUDE_SENSORS | w.QF.EXCLUDE_DYNAMIC, undefined, undefined, undefined, q.filterOwn)) return { x, y: c.y + 0.3 - h.timeOfImpact, z, yaw: q.facing }; } return { x: c.x, y: c.y + 0.9, z: c.z, yaw: q.facing };
  }
  pack() { return this.L.map(k => [k.a.id, k.b.id, k.on ? 1 : 0, r2(k.len)]); }
  event(e, v3, fx, c) {
    if (e.type === 'btie') { fx.sparkle(v3, 16, '#ffd76a'); c.sfx('latch', v3, 0, 1); if (!this.told) { this.told = 1; c.toast('🪢 ' + c.t('bondOn', { k: { gp: 'Y', touch: '🪢' }[c.dev ? c.dev() : ''] || 'R' }), 6500); } return true; }
    if (e.type === 'byank') { c.sfx('yank', v3, 0, 1); return true; }
    if (e.type === 'bsnap') { fx.confetti(v3, 26); fx.stars(v3, 8); fx.puff(v3, 14, '#ffffff', 3, 0.2); c.sfx('snap', v3, 0, 1); c.sfx('boing', v3, 0, 1); c.sfx('whee', v3, 0, 1); for (const s of [e.s, e.k]) c.shake(s, 0.7); const n = this.w.time; if (!(this.sayT > n)) { this.sayT = n + 25; c.toast('💥 ' + c.t('bondSnap'), 3600); } return true; } return false;
  }

  /* ---------- what it looks like: a striped cord from belt to belt ---------- */
  rope(id) {
    let q = this.vis.get(id); if (q) return q; const g = new THREE.CylinderGeometry(0.062, 0.062, 1, 7).translate(0, 0.5, 0).rotateX(PI / 2), m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.65, emissiveIntensity: 0.5 }), N), c = new THREE.Color(); for (let i = 0; i < N; i++) m.setColorAt(i, c.set(i % 2 ? '#e6dabf' : '#e2702c')); m.castShadow = true; m.frustumCulled = false; m.userData.noBatch = true; this.w.root.add(m); this.vis.set(id, q = { m, k: 0, w: 0, sag: 0 }); return q;
  }
  ring(id, v) {
    const m = beltOf(v), key = m ? m.id : 'old'; let r = this.rings.get(id); if (r && r.userData.key !== key) { this.w.root.remove(r); r.geometry.dispose(); r = null; }
    if (!r) { const g = m ? new THREE.TorusGeometry(1, 0.10, 8, 30).rotateX(PI / 2).scale(m.rx, 0.24, m.rz) : new THREE.TorusGeometry(0.30, 0.052, 8, 26).rotateX(PI / 2); r = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: m ? '#d9642a' : '#ff8a3a', roughness: 0.7 })); r.castShadow = true; r.userData.noBatch = true; r.userData.key = key; this.w.root.add(r); this.rings.set(id, r); }
    const p = v.root.position; r.quaternion.copy(v.inner ? v.inner.getWorldQuaternion(_q) : _q.identity()); r.position.copy(p); if (m) v.inner.localToWorld(r.position.set(0, m.y, m.z)); else r.position.y -= 0.02; r.scale.setScalar(v.root.scale.x || 1); r.visible = v.root.visible; return r;
  }
  draw(t, dt) {
    const L = this.w.client ? this.net || [] : this.L.map(k => [k.a.id, k.b.id, k.on ? 1 : 0, k.len]), V = this.w.views, seen = new Set(), who = new Set(); for (const [ia, ib, on, len] of L) {
      const va = V.get(ia), vb = V.get(ib), q = this.rope(ia + '-' + ib); seen.add(ia + '-' + ib); if (!va || !vb) { q.m.visible = false; continue; } who.add(ia); who.add(ib); this.ring(ia, va); this.ring(ib, vb); A.copy(this.rings.get(ia).position); B.copy(this.rings.get(ib).position); const d = A.distanceTo(B); q.k += ((on ? 1 : 0) - q.k) * Math.min(1, dt * (on ? 9 : 22)); q.m.visible = (on && d < FAR + 3); if (!q.m.visible) continue;
      const x = cl((d - len) / (HARD - LEN)), sag = Math.max(0.02, Math.min(1.5, (len - d) * 0.42)); q.sag += (sag - q.sag) * Math.min(1, dt * 9); q.w += dt * (6 + x * 60); const j = x * 0.10; q.m.material.color.setRGB(1, 1 - x * 0.55, 1 - x * 0.75); q.m.material.emissive.setRGB(x * 0.8, 0, 0); q.m.material.emissiveIntensity = x;
      const lie = va.wasGround && vb.wasGround, fa = va.root.position.y - 0.68, fb = vb.root.position.y - 0.68;   // what hangs too low lies on the floor
      for (let i = 0; i <= N; i++) { const u = i / N, s = 4 * u * (1 - u), p = P[i]; p.lerpVectors(A, B, u); p.y -= q.sag * s * q.k; p.y += S(u * 9 + q.w) * j * s; p.x += C(u * 7 - q.w * 0.8) * j * s; if (lie) p.y = Math.max(p.y, fa + (fb - fa) * u + 0.045); } const th = (1.15 - x * 0.45) * (beltOf(va) && beltOf(vb) ? 0.56 : 1); for (let i = 0; i < N; i++) { O.position.copy(P[i]); O.lookAt(P[i + 1]); O.scale.set(th, th, Math.max(1e-3, P[i].distanceTo(P[i + 1]) * 1.03)); O.updateMatrix(); q.m.setMatrixAt(i, O.matrix); } q.m.instanceMatrix.needsUpdate = true;
    }
    for (const [id, q] of this.vis) if (!seen.has(id)) q.m.visible = false; for (const [id, r] of this.rings) if (!who.has(id)) r.visible = false;
  }
}
// how wide somebody is where the belt sits (real people only; everybody else wears the big ring)
const BELT = new WeakMap(); function beltOf(v) {
  const P = v && v.person; if (!P || !P.H || !P.H.human || !P.mesh) return null; const g = P.mesh.geometry; let b = BELT.get(g); if (b) return b; const p = g.attributes.position, bi = g.attributes.skinIndex, y0 = (P.D.hip_ || 0.2) + 0.10; let rx = 0, z0 = 9, z1 = -9; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (Math.abs(y - y0) > 0.03) continue; const x = Math.abs(p.getX(i)); if (x > 0.40 || bi && bi.getX(i) > 2) continue; const z = p.getZ(i); rx = Math.max(rx, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  b = rx > 0.05 && z1 > z0 ? { id: g.uuid, y: y0, rx: rx + 0.012, rz: (z1 - z0) / 2 + 0.014, z: (z0 + z1) / 2 } : null; if (b) BELT.set(g, b); return b;
}
const A = new V3(), B = new V3(), _v = new V3(), O = new THREE.Object3D(), _q = new THREE.Quaternion(), P = Array.from({ length: N + 1 }, () => new V3());
