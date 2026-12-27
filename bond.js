// Tied together (13.0): whoever goes through the giant house with friends hangs on one rope with them. It never stands in the way: it pays
// out by itself when somebody climbs, flies or works at the other end of the room, and it never breaks. What it does: it holds whoever falls
// where a fall would be the end, it drags along whoever sleeps, and a friend can be pulled up on it (or flung past). Only the host works it
// out; everybody else is told which ropes there are.
import { THREE } from './gfx.js';
const V3 = THREE.Vector3, S = Math.sin, C = Math.cos, PI = Math.PI, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), r2 = x => Math.round(x * 100) / 100;
const LEN = 4.4, TUG = 7.0, OPEN = 11.5, SHOW = 13.5, HANG = 2.6, REACH = 9.5, WAIT = 2.4, N = 40, M = 8;   // how much of it is out side by side; from where on it tugs; from where on it runs out freely; how far one sees it; how deep under the edge somebody hangs; from how far away one can still be held; after how long he comes up by himself
export const bondOK = def => !!(def.chain || def.story || def.puzzle) && !(def.party || def.world || def.survival || def.saga || def.run || def.photo);
const place = p => p.wallF ? 1 : p.tvF ? 2 : 0;   // in the room, in the wall, in the television

export class Bond {
  constructor(w, on) { this.w = w; this.on = on; this.L = []; this.key = ''; this.vis = new Map(); this.rings = new Map(); w.bond = this; w.devices.push({ kind: 'bond', step: dt => this.step(dt) }); w.anim.push((t, dt) => this.draw(t, dt || 0.016)); }
  crew() { return this.on() ? this.w.players.filter(p => !p.away && !p.bot && !p.idle && !p.foe && !p.dead).sort((a, b) => a.slot - b.slot) : []; }
  linked(id) { const L = this.w.client ? this.net || [] : this.L.map(k => [k.a.id, k.b.id, k.on ? 1 : 0]); return L.some(k => k[2] && (k[0] === id || k[1] === id)); }
  // would a fall from here be the end? follows the way he flies: a floor on it (that is no end itself), or the way out of the level, and he needs nobody
  deadly(q) {
    const w = this.w, c = q.cur.p, v = q.body.linvel(), F = w.QF.EXCLUDE_SENSORS, end = Math.max(w.killFor(), w.lavaObj ? w.lavaObj.y + 0.2 : -1e9), g = w.pw.gravity.y; if (c.y < end + 0.5) return true; const at = (x, y, z) => { _g.p.set(x, y + 0.68, z); const o = Object.create(q); o.cur = _g; return y < end + 0.25 || !!(w.ends && w.ends.some(f => f(o))) || !!(w.tale && w.tale.out && w.tale.out(o)); };
    let x = c.x, y = c.y - 0.6, z = c.z, vx = v.x, vy = v.y, vz = v.z; for (let i = 0; i < 40; i++) {
      const t = i < 14 ? 0.09 : 0.16, sx = vx * t, sy = vy * t + 0.5 * g * t * t, sz = vz * t, l = Math.hypot(sx, sy, sz) || 1e-3, h = w.pw.castRayAndGetNormal(new w.RAY({ x, y, z }, { x: sx / l, y: sy / l, z: sz / l }), l, true, F, undefined, undefined, undefined, k => { const b = k.parent(); return q.filterOwn(k) && !(b && b.isDynamic() && (b.linvel().y < -3 || this.w.players.some(o => o.parts.has(b.handle)))); });
      for (const o of w.zones) if ((o.kind === 'exit' || o.kind === 'gate') && Math.hypot(x - o.x, z - o.z) < o.r + 0.5 && y > o.y - 1.5 && y < o.y + (o.h || 4) + 0.5) return false;
      if (h) { const k = h.timeOfImpact, X = x + sx / l * k, Y = y + sy / l * k, Z = z + sz / l * k; if (h.normal.y > 0.35) return at(X, Y, Z); x = X + h.normal.x * 0.1; z = Z + h.normal.z * 0.1; y = Y - 0.02; vx = vz = 0; vy = Math.min(vy, -1); continue; }
      x += sx; y += sy; z += sz; vy += g * t; if (y < end + 0.25) return true; }
    return true;
  }
  // held, or falling so shortly that a friend above may still hold him
  saves(q) {
    if (q.hung) return true; if (q.ground || (q.airB || 0) > 1.3 || q.gndY - q.cur.p.y > 5 || this.w.client) return false; for (const k of this.L) if (k.on && (k.a === q || k.b === q)) { const p = k.a === q ? k.b : k.a; if (p.ground && !p.seat && !p.busy && !p.dead && p.cur.p.y > q.cur.p.y + 0.3 && p.cur.p.distanceTo(q.cur.p) < REACH) return true; } return false;
  }
  // where the rope bends: at the edge of what the upper one stands on, seen from the lower one
  bend(k, p, q, near = 1) {
    const w = this.w, A = p.cur.p, B = q.cur.p, dx = A.x - B.x, dz = A.z - B.z, l = Math.hypot(dx, dz), F = w.QF.EXCLUDE_SENSORS; let E = null; if (p.hung) E = { x: A.x, y: A.y - 0.25, z: A.z }; else if (!p.ground) return k.e; else if (l > 0.12) {
      for (const h of [0.14, 0.04]) { const y = A.y - 0.68 - h, r = w.pw.castRayAndGetNormal(new w.RAY({ x: B.x, y, z: B.z }, { x: dx / l, y: 0, z: dz / l }), l, true, F, undefined, undefined, undefined, c => { const b = c.parent(); return p.filterOwn(c) && q.filterOwn(c) && !(b && b.isDynamic()); }); if (r && r.timeOfImpact < 0.03) { E = k.e; if (E) return E; break; } if (r) { const t = Math.max(0, r.timeOfImpact - 0.07) / l; E = { x: B.x + dx * t, y: A.y - 0.64, z: B.z + dz * t }; const m = Math.hypot(r.normal.x, r.normal.z); if (m > 0.5) { E.nx = r.normal.x / m; E.nz = r.normal.z / m; } break; } }
      if (!E) { const t = Math.min(0.6, l) / l; E = { x: A.x - dx * t, y: A.y - 0.64, z: A.z - dz * t }; } } else return k.e || { x: A.x, y: A.y - 0.64, z: A.z };
    if (E.nx == null && k.e && k.e.nx != null) { E.nx = k.e.nx; E.nz = k.e.nz; } if (E.nx == null && l > 0.3) { E.nx = -dx / l; E.nz = -dz / l; }
    if (!k.e || near >= 1) k.e = E; else { k.e.nx = E.nx; k.e.nz = E.nz; k.e.x += (E.x - k.e.x) * near; k.e.y += (E.y - k.e.y) * near; k.e.z += (E.z - k.e.z) * near; } return k.e;
  }
  step(dt) {
    const w = this.w, P = this.crew(), key = P.map(p => p.id).join(); if (key !== this.key) { this.key = key; const o = this.L; this.L = []; for (let i = 0; i + 1 < P.length; i++) this.L.push(o.find(k => k.a === P[i] && k.b === P[i + 1]) || { a: P[i], b: P[i + 1], on: false, len: LEN, cr: 0, hold: null, ht: 0, told: 0, e: null }); }
    const T = w.tale, tl = !!T && (T.riding || T.frozen), up = p => p.umb === 1 && !p.ground || (p.waft || 0) > 0 || p.gliding, off = p => !!(p.seat || p.launched > 0 || p.busy || p.held || p.swim || up(p)); this.n = (this.n || 0) + 1;
    for (const p of P) { const pull = !!p.input.use && !p.seat && p.flop <= 0 && !(w.spots && w.nearSpot && w.nearSpot(p.cur.p)); if (pull && !p.bdPull && this.L.some(k => k.on && (k.a === p || k.b === p))) w.ev('byank', p.cur.p, p.slot); p.bdPull = pull; if (pull && Math.hypot(p.input.mx, p.input.mz) < 0.2) { const k = this.L.find(k => k.hold && (k.a === p || k.b === p) && k.hold !== p) || this.L.find(k => k.on && (k.a === p || k.b === p)); if (k) { const q = k.a === p ? k.b : k.a, a = Math.atan2(q.cur.p.x - p.cur.p.x, q.cur.p.z - p.cur.p.z) - p.facing; p.facing += Math.atan2(S(a), C(a)) * Math.min(1, dt * 8); } } p.okG = p.ground && p.flop <= 0 ? (p.okG || 0) + dt : 0; p.airB = p.ground ? 0 : (p.airB || 0) + dt; if (p.ground || p.gndY == null) p.gndY = p.cur.p.y; }
    for (const k of this.L) {
      const { a, b } = k, A = a.cur.p, B = b.cur.p, dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, d = Math.hypot(dx, dy, dz) || 1e-3, apart = tl || place(a) !== place(b);
      if (k.on ? d > SHOW || apart : d > 8 || apart) { if (k.on && k.hold) this.let(k); k.on = false; k.len = LEN; k.e = null; continue; } if (!k.on) { k.on = true; if (!k.told || w.time - k.told > 40) w.ev('btie', { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 + 0.4, z: (A.z + B.z) / 2 }, a.slot, b.slot); k.told = w.time; }
      // somebody falls where nothing holds him but this
      if (!k.hold) for (const [p, q] of [[a, b], [b, a]]) { if (q.ground || off(q) || q.airB < 0.22 || q.body.linvel().y > -3.6 || !(p.ground || p.hung) || off(p) || d > REACH || p.cur.p.y - q.cur.p.y < 0.5 || q.gndY - q.cur.p.y < 0.9 || q.grab.some(Boolean) || !this.deadly(q)) continue; k.e = null; const E = this.bend(k, p, q); k.hold = q; k.ht = k.gr = k.cl = k.ov = 0; k.hot = false; k.len = cl(Math.hypot(E.x - q.cur.p.x, E.y - q.cur.p.y, E.z - q.cur.p.z), 1.2, HANG + 1); q.hung = k; w.ev('bhang', { x: E.x, y: E.y, z: E.z }, p.slot, q.slot); if (p.ground && p.flop <= 0) { const v = p.body.linvel(), l = Math.hypot(dx, dz) || 1, n = p === a ? 1 : -1, near = Math.hypot(E.x - p.cur.p.x, E.z - p.cur.p.z) < 1; if (!near) p.body.setLinvel({ x: v.x + dx / l * n * 2.2, y: v.y + 1.2, z: v.z + dz / l * n * 2.2 }, true); } break; }
      if (k.hold) { this.hang(k, dt); continue; }
      const hi = Math.abs(dy) > 1.1; if (!hi) k.e = null; else if (!k.e || (this.n + a.slot) % 5 === 0) this.bend(k, dy < 0 ? a : b, dy < 0 ? b : a, k.e ? 0.5 : 1);
      const pa = a.bdPull && !off(b), pb = b.bdPull && !off(a), va = a.body.linvel(), vb = b.body.linvel(), ux = dx / d, uy = dy / d, uz = dz / d, rel = (vb.x - va.x) * ux + (vb.y - va.y) * uy + (vb.z - va.z) * uz, push = (p, v, x, y, z) => p.body.setLinvel({ x: v.x + x, y: v.y + y, z: v.z + z }, true);
      if (pa !== pb) { // one pulls: the other comes, whether he wants to or not
        const [p, q, n] = pa ? [a, b, -1] : [b, a, 1]; if (this.haul(k, p, q, d)) { k.len = Math.max(1.3, Math.min(LEN, d)); continue; } k.len += cl(1.3 - k.len, -8 * dt, 4.5 * dt); const x = d - k.len; if (x > 0) { const f = cl(x * 15 + rel * 2.6, 0, 62) * dt, v = pa ? vb : va; push(q, v, ux * f * n * 0.8, uy * f * n * 0.8 + (x > 0.5 ? 9 * dt : 0), uz * f * n * 0.8); push(p, pa ? va : vb, -ux * f * n * 0.24, 0, -uz * f * n * 0.24); if (!q.ground) { q.airT = Math.min(q.airT, 0.6); q.screamed = true; } } continue;
      }
      if (pa && pb) { k.len += cl(1.3 - k.len, -8 * dt, 4.5 * dt); const x = d - k.len; if (x > 0) { const f = cl(x * 11 + rel * 2.6, 0, 46) * dt; push(a, va, ux * f * 0.8, 0, uz * f * 0.8); push(b, vb, -ux * f * 0.8, 0, -uz * f * 0.8); } continue; }
      k.len += cl(LEN - k.len, -8 * dt, 4.5 * dt); if (off(a) || off(b)) continue;
      // whoever sleeps is dragged along; whoever runs away from the other feels it, up to where the rope runs out by itself
      const l = Math.hypot(dx, dz) || 1, hx = dx / l, hz = dz / l, fa = a.flop > 0, fb = b.flop > 0; if (fa !== fb && l > LEN && l < OPEN) { const f = cl((l - LEN) * 14, 0, 40) * dt; if (fb && a.ground) { push(b, vb, -hx * f, l > LEN + 1 ? 3 * dt : 0, -hz * f); push(a, va, hx * f * 0.14, 0, hz * f * 0.14); } else if (fa && b.ground) { push(a, va, hx * f, l > LEN + 1 ? 3 * dt : 0, hz * f); push(b, vb, -hx * f * 0.14, 0, -hz * f * 0.14); } }
      else if (a.ground && b.ground && !fa && !fb && l > TUG && l < OPEN && Math.abs(dy) < 2.2) { const f = cl((l - TUG) * 2.6, 0, 7.5) * cl((OPEN - l) * 1.6) * dt; push(a, va, hx * f, 0, hz * f); push(b, vb, -hx * f, 0, -hz * f); }
    }
    for (const p of P) if (p.hung && !this.L.includes(p.hung)) p.hung = null;
  }
  let(k) { if (k.hold) { k.hold.hung = null; k.hold = null; } }
  // he hangs over the edge like on a spring, and he can swing. Up he comes when the friend pulls (or simply walks away from the edge), when he climbs himself (jump), or after a moment anyway
  hang(k, dt) {
    const w = this.w, q = k.hold, p = k.a === q ? k.b : k.a, A = p.cur.p, B = q.cur.p, E = this.bend(k, p, q, p.hung ? 1 : Math.min(1, dt * 9)), dx = E.x - B.x, dy = E.y - B.y, dz = E.z - B.z, d = Math.hypot(dx, dy, dz) || 1e-3; k.ht += dt; k.gr = q.ground ? (k.gr || 0) + dt : 0;
    if (q.dead || p.dead || q.seat || p.seat || q.busy || q.launched > 0 || q.umb === 1 || (q.waft || 0) > 0 || q.gliding || k.gr > 0.12 && !this.lost(q) || !p.ground && !p.hung && p.airB > 0.7 || w.tale && (w.tale.riding || w.tale.frozen)) { this.let(k); k.len = LEN; return; }
    if (k.ht > 9) { this.let(k); w.respawnPlayer(q); return; }   // (stuck under something: he comes back beside the friend)
    if (q.flop > 0 && k.ht > 0.8) q.getUp(true); q.airT = Math.min(q.airT, 0.6); q.screamed = true; const v = q.body.linvel(), mv = q.input;
    if (w.lavaObj && B.y < w.lavaObj.y + 0.5) { if (!k.hot) { k.hot = true; w.ev('lava', { x: B.x, y: w.lavaObj.y, z: B.z }, q.slot); } k.ht = Math.max(k.ht, WAIT); }
    const ox = A.x - E.x, oz = A.z - E.z, out = Math.hypot(ox, oz), walks = out > 0.3 && (p.input.mx * ox + p.input.mz * oz) / out > 0.5; k.cl = k.ht > 0.45 && q.input.jump ? 0.6 : Math.max(0, (k.cl || 0) - dt); if (p.ground && (p.bdPull || walks || k.cl > 0 || k.ov > 0 || k.ht > WAIT || q.ground) && this.haul(k, p, q)) { k.len = Math.max(0.6, d); return; }
    k.len += cl(HANG - k.len, -3.2 * dt, 2.4 * dt); const ux = dx / d, uy = dy / d, uz = dz / d, x = d - k.len, rel = -(v.x * ux + v.y * uy + v.z * uz), f = x > 0 ? cl(x * 85 + rel * 11, 0, 150) * dt : 0, dp = 1 - Math.min(0.9, 1.1 * dt);
    q.body.setLinvel({ x: (v.x + ux * f + mv.mx * 5 * dt) * dp, y: v.y + uy * f, z: (v.z + uz * f + mv.mz * 5 * dt) * dp }, true); if (x > 0.3) { k.cr -= dt; if (k.cr <= 0) { k.cr = 0.9; w.ev('creak', { x: B.x, y: B.y + 1, z: B.z }, -1, 0.4); } }
  }
  // is that a place from which he would be put back? (standing on something down there)
  lost(q) { const w = this.w; return !!(w.ends && w.ends.some(f => f(q))) || !!(w.tale && w.tale.out && w.tale.out(q)); }
  // p stands and pulls, q hangs below or stands further down: up along the edge, out from under whatever sticks out of it, over it and in
  haul(k, p, q, d) {
    const w = this.w, A = p.cur.p, B = q.cur.p, dy = A.y - B.y, on = q.hauled > w.time - 0.15; if (!p.ground || p.flop > 0 || q.ground && !q.hung || q.seat || q.umb === 1 || d > OPEN || dy < -0.9 || !on && !q.hung && dy < 0.7) return false; q.hauled = w.time; if (q.flop > 0) q.getUp(true); const E = q.hung ? k.e : this.bend(k, p, q, k.e ? 0.2 : 1) || A;
    let ox = E.nx, oz = E.nz; const near = Math.hypot(E.x - A.x, E.z - A.z) < 1.15; if (ox == null) { ox = B.x - A.x; oz = B.z - A.z; const l = Math.hypot(ox, oz) || 1; ox /= l; oz /= l; } const s = (B.x - E.x) * ox + (B.z - E.z) * oz, u = (B.x - E.x) * oz - (B.z - E.z) * ox, v = q.body.linvel(), F = w.QF.EXCLUDE_SENSORS | w.QF.EXCLUDE_DYNAMIC, feet = B.y - 0.68 - E.y;
    const over = feet > 0.06, top = !over && w.pw.castRay(new w.RAY(B, { x: 0, y: 1, z: 0 }), Math.min(1.5, 0.62 + Math.max(0.1, -feet)), true, F, undefined, undefined, undefined, q.filterOwn); k.ov = over ? (on ? k.ov || 0 : 0) + 1 / 60 : 0; if (over && (s < -0.42 || k.ov > 1)) { q.hauled = 0; k.ov = 0; if (q.hung) this.let(k); return true; }
    // (whoever stands right at the edge is in the way: past him, then)
    const side = over ? -3.4 : top ? 2.8 : cl((0.46 - s) * 7, -3.2, 3.2), up = over ? (feet > 0.45 ? 0 : 2.4) : top ? 2.0 : 5.0, e = 0.16, across = cl(((near ? (u < 0 ? -0.85 : 0.85) : 0) - u) * (near ? 5 : 1.5), -2.6, 2.6);   // (gravity takes 1.9 of the way up)
    q.body.setLinvel({ x: v.x + (ox * side + oz * across - v.x) * e, y: v.y + (up - v.y) * e, z: v.z + (oz * side - ox * across - v.z) * e }, true); q.airT = Math.min(q.airT, 0.5); q.screamed = true; return true;
  }
  // whoever falls comes back to a friend who still stands, not to the last flag
  spawn(p) {
    if (!this.on() || (p.bdBack || -9) > this.w.time - 0.6) return null; const L = this.crew().filter(q => q !== p && (q.okG || 0) > 0.35 && !q.seat && !place(q)); if (!L.length || !this.crew().includes(p)) return null; const own = this.L.filter(k => k.a === p || k.b === p).map(k => k.a === p ? k.b : k.a), q = L.find(o => own.includes(o)) || L[0], c = q.cur.p, w = this.w; p.bdBack = w.time;
    for (const r of [1.1, 0.7]) for (let i = 0; i < 8; i++) { const a = q.facing + PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 4, x = c.x + S(a) * r, z = c.z + C(a) * r, h = w.pw.castRay(new w.RAY({ x, y: c.y + 0.3, z }, { x: 0, y: -1, z: 0 }), 1.7, true, w.QF.EXCLUDE_SENSORS), hb = h && h.collider.parent(); if (h && !(hb && !hb.isFixed()) && !w.pw.castRay(new w.RAY(c, { x: S(a), y: 0, z: C(a) }), r + 0.4, true, w.QF.EXCLUDE_SENSORS | w.QF.EXCLUDE_DYNAMIC, undefined, undefined, undefined, q.filterOwn)) return { x, y: c.y + 0.3 - h.timeOfImpact, z, yaw: q.facing }; } return { x: c.x, y: c.y + 0.9, z: c.z, yaw: q.facing };
  }
  // [a, b, on, length, 1: a hangs | 2: b hangs | 4: a pulls | 8: b pulls, where it bends]
  pack() { return this.L.map(k => { const f = (k.hold === k.a ? 1 : k.hold === k.b ? 2 : 0) | (k.on && k.a.bdPull ? 4 : 0) | (k.on && k.b.bdPull ? 8 : 0), o = [k.a.id, k.b.id, k.on ? 1 : 0, r2(k.len), f]; if (k.e && k.on) o.push(r2(k.e.x), r2(k.e.y), r2(k.e.z)); return o; }); }
  event(e, v3, fx, c) {
    if (e.type === 'btie') { fx.sparkle(v3, 16, '#ffd76a'); c.sfx('latch', v3, 0, 1); if (!this.told) { this.told = 1; c.toast('🪢 ' + c.t('bondOn', { k: { gp: 'Y', touch: '🪢' }[c.dev ? c.dev() : ''] || 'R' }), 6500); } return true; }
    if (e.type === 'bhang') { c.sfx('creak', v3, 0, 1); if (c.isLocal(e.s)) c.toast('🪢 ' + c.t('bondHang', { k: { gp: 'Y', touch: '🪢' }[c.dev()] || 'R' }), 2600); return true; }
    if (e.type === 'byank') { c.sfx('yank', v3, 0, 1); return true; }
    return false;
  }

  /* ---------- what it looks like: a twisted rope from belt to belt ---------- */
  rope(id) {
    let q = this.vis.get(id); if (q) return q; const n = N + 1, m = M + 1, g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * m + j, b = a + m; I.push(a, b, a + 1, b, b + 1, a + 1); } for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const A = new THREE.BufferAttribute(new Float32Array(n * m * s), s); A.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A); } g.setIndex(I);
    const o = new THREE.Mesh(g, twist()); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.userData.noBatch = true; this.w.root.add(o); this.vis.set(id, q = { m: o, k: 0, w: 0, sag: 0 }); return q;
  }
  // a tube along the points P, r thick
  tube(q, r) {
    const g = q.m.geometry, A = g.attributes.position, B = g.attributes.normal, U = g.attributes.uv; let l = 0; for (let i = 0; i <= N; i++) {
      _t.subVectors(P[Math.min(N, i + 1)], P[Math.max(0, i - 1)]); if (_t.lengthSq() < 1e-10) _t.set(0, 0, 1); _t.normalize(); if (!i) _n.set(0, 1, 0).addScaledVector(_t, -_t.y); else _n.addScaledVector(_t, -_n.dot(_t)); if (_n.lengthSq() < 1e-6) _n.set(1, 0, 0).addScaledVector(_t, -_t.x); _n.normalize(); _b.crossVectors(_t, _n); if (i) l += P[i].distanceTo(P[i - 1]);
      for (let j = 0; j <= M; j++) { const a = j / M * PI * 2, c = C(a), s = S(a), k = i * (M + 1) + j, x = _n.x * c + _b.x * s, y = _n.y * c + _b.y * s, z = _n.z * c + _b.z * s; A.setXYZ(k, P[i].x + x * r, P[i].y + y * r, P[i].z + z * r); B.setXYZ(k, x, y, z); U.setXY(k, j / M, l / (r * 7)); } }
    A.needsUpdate = B.needsUpdate = U.needsUpdate = true;
  }
  ring(id, v) {
    const m = beltOf(v), key = m ? m.id : 'old'; let r = this.rings.get(id); if (r && r.userData.key !== key) { this.w.root.remove(r); r.geometry.dispose(); r = null; }
    if (!r) { const g = m ? new THREE.TorusGeometry(1, 0.10, 8, 30).rotateX(PI / 2).scale(m.rx, 0.24, m.rz) : new THREE.TorusGeometry(0.30, 0.052, 8, 26).rotateX(PI / 2); r = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: m ? '#d9642a' : '#ff8a3a', roughness: 0.7 })); r.castShadow = true; r.userData.noBatch = true; r.userData.key = key; this.w.root.add(r); this.rings.set(id, r); }
    const p = v.root.position; r.quaternion.copy(v.inner ? v.inner.getWorldQuaternion(_q) : _q.identity()); r.position.copy(p); if (m) v.inner.localToWorld(r.position.set(0, m.y, m.z)); else r.position.y -= 0.02; r.scale.setScalar(v.root.scale.x || 1); r.visible = v.root.visible; return r;
  }
  draw(t, dt) {
    const L = this.w.client ? this.net || [] : this.pack(), V = this.w.views, seen = new Set(), who = new Set(), e = k => Math.min(1, dt * k); for (const v of V.values()) if (v.rp) v.rp.h1 = v.rp.p1 = 0;
    for (const [ia, ib, on, len, fl, ex, ey, ez] of L) {
      const va = V.get(ia), vb = V.get(ib), id = ia + '-' + ib, q = this.rope(id); seen.add(id); if (!va || !vb || va.root.visible === false || vb.root.visible === false) { q.m.visible = false; continue; } who.add(ia); who.add(ib); this.ring(ia, va); this.ring(ib, vb); A.copy(this.rings.get(ia).position); B.copy(this.rings.get(ib).position); const d = A.distanceTo(B), hang = fl & 3; q.k += ((on ? 1 : 0) - q.k) * e(on ? 9 : 22); q.m.visible = q.k > 0.03 && d < SHOW + 4; if (!q.m.visible) { q.b = null; continue; }
      const x = hang ? 0.5 : cl((d - TUG) / (OPEN - TUG)) * 0.45, sag = hang ? 0.02 : Math.max(0.05, Math.min(1.5, (Math.max(len, LEN) + 1.2 - d) * 0.36)); q.sag += (sag - q.sag) * e(9); q.w += dt * (6 + x * 60); const j = x * 0.045; q.m.material.color.setRGB(1, 1 - x * 0.22, 1 - x * 0.30);
      const lie = va.wasGround && vb.wasGround, fa = va.root.position.y - 0.68, fb = vb.root.position.y - 0.68;   // what hangs too low lies on the floor
      // over an edge it bends (eased, so that it slides along the edge and does not jump); whoever pulls has it in his hands
      if (ex == null) q.b = null; else if (!q.b) q.b = new V3(ex, ey, ez); else q.b.lerp(_v.set(ex, ey, ez), e(14)); const K = [A]; let n = 0; for (const [v, on2, h1, from, to] of [[va, fl & 4, hang === 1, A, q.b || B], [vb, fl & 8, hang === 2, B, q.b || A]]) { const r = v.rp || (v.rp = { hang: 0, pull: 0, h1: 0, p1: 0, h: [new V3(), new V3()] }); if (h1) r.h1 = 1; if (on2 && !hang || on2 && !h1) { r.p1 = 1; _d.subVectors(to, from); _d.y *= 0.3; if (_d.lengthSq() < 0.01) _d.set(S(v.yaw), 0, C(v.yaw)); _d.normalize(); const g = HB[n++]; g[0].copy(from).addScaledVector(_d, 0.34); g[0].y += 0.20; g[1].copy(from).addScaledVector(_d, 0.64); g[1].y += 0.13; for (let i = 0; i < 2; i++) { const u = (t * 1.5 + i * 0.5) % 1, f = u < 0.72 ? u / 0.72 : 1 - (u - 0.72) / 0.28; r.h[i].lerpVectors(g[1], g[0], f); if (u > 0.72) r.h[i].y += S((u - 0.72) / 0.28 * PI) * 0.09; } if (from === A) K.push(g[0], g[1]); else K.end = [g[1], g[0]]; } }
      if (q.b) K.push(q.b); if (K.end) K.push(...K.end); K.push(B); let T = 0; const D = []; for (let i = 1; i < K.length; i++) { D.push(K[i].distanceTo(K[i - 1])); T += D[i - 1]; } T = T || 1; const one = K.length === 2;
      for (let i = 0; i <= N; i++) { const u = i / N, p = P[i]; let s = u * T, h = 0; while (h < D.length - 1 && s > D[h]) s -= D[h++]; const f = D[h] > 1e-4 ? cl(s / D[h]) : 0, bow = 4 * f * (1 - f), z = 4 * u * (1 - u); p.lerpVectors(K[h], K[h + 1], f); p.y -= (one ? q.sag * q.k : D[h] > 0.8 ? (hang ? 0.03 : Math.min(0.3, q.sag * 0.5)) : 0) * bow; p.y += S(u * 9 + q.w) * j * z; p.x += C(u * 7 - q.w * 0.8) * j * z; if (one && lie) p.y = Math.max(p.y, fa + (fb - fa) * u + 0.045); }
      if (!one) for (let k = 0; k < 2; k++) { _v.copy(P[0]); for (let i = 1; i < N; i++) { _d.copy(P[i]); P[i].multiplyScalar(0.5).addScaledVector(_v, 0.25).addScaledVector(P[i + 1], 0.25); _v.copy(_d); } }
      this.tube(q, (beltOf(va) && beltOf(vb) ? 0.031 : 0.05) * (0.3 + 0.7 * q.k) * (1 - x * 0.18));
    }
    for (const v of V.values()) if (v.rp) { const r = v.rp; r.hang += (r.h1 - r.hang) * e(7); r.pull += (r.p1 - r.pull) * e(10); if (r.hang < 0.004) r.hang = 0; if (r.pull < 0.004) r.pull = 0; }
    for (const [id, q] of this.vis) if (!seen.has(id)) q.m.visible = false; for (const [id, r] of this.rings) if (!who.has(id)) r.visible = false;
  }
}
// three strands, two pale and one orange
let TW = null; function twist() {
  if (!TW) { const c = document.createElement('canvas'), b = document.createElement('canvas'), W = 48; c.width = c.height = b.width = b.height = W; const g = c.getContext('2d'), h = b.getContext('2d'), I = g.createImageData(W, W), J = h.createImageData(W, W), K = [[232, 220, 190], [224, 108, 40], [240, 230, 204]]; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const u = (x / W + y / W) * 3 % 3, i = Math.floor(u), f = u - i, s = S(f * PI), l = 0.52 + 0.48 * Math.pow(s, 0.55) + ((x * 7 + y * 13) % 5 - 2) * 0.012, o = (y * W + x) * 4; for (let k = 0; k < 3; k++) { I.data[o + k] = K[i][k] * l; J.data[o + k] = 255 * Math.pow(s, 0.6); } I.data[o + 3] = J.data[o + 3] = 255; } g.putImageData(I, 0, 0); h.putImageData(J, 0, 0); const T = q => { const t = new THREE.CanvasTexture(q); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }; TW = [T(c), T(b)]; TW[0].colorSpace = THREE.SRGBColorSpace; }
  return new THREE.MeshStandardMaterial({ map: TW[0], bumpMap: TW[1], bumpScale: 1.2, roughness: 0.85 });
}
// how wide somebody is where the belt sits (real people only; everybody else wears the big ring)
const BELT = new WeakMap(); function beltOf(v) {
  const P = v && v.person; if (!P || !P.H || !P.H.human || !P.mesh) return null; const g = P.mesh.geometry; let b = BELT.get(g); if (b) return b; const p = g.attributes.position, bi = g.attributes.skinIndex, y0 = (P.D.hip_ || 0.2) + 0.10; let rx = 0, z0 = 9, z1 = -9; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (Math.abs(y - y0) > 0.03) continue; const x = Math.abs(p.getX(i)); if (x > 0.40 || bi && bi.getX(i) > 2) continue; const z = p.getZ(i); rx = Math.max(rx, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  b = rx > 0.05 && z1 > z0 ? { id: g.uuid, y: y0, rx: rx + 0.012, rz: (z1 - z0) / 2 + 0.014, z: (z0 + z1) / 2 } : null; if (b) BELT.set(g, b); return b;
}
const A = new V3(), B = new V3(), _v = new V3(), _d = new V3(), _t = new V3(), _n = new V3(), _b = new V3(), _g = { p: new V3() }, _q = new THREE.Quaternion(), P = Array.from({ length: N + 1 }, () => new V3()), HB = [[new V3(), new V3()], [new V3(), new V3()]];
