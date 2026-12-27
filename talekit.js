// Small tools that every chapter needs (13.0): things the script carries about, somewhere to stand on water, a slide, a camera for a scene.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cam } from './sagakit.js';
export const V3 = THREE.Vector3, Q4 = THREE.Quaternion, E3 = THREE.Euler, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, D3 = R.ColliderDesc, GW = 0x0001ffff, DT = 1 / 60;
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ss = k => k * k * (3 - 2 * k), wrap = a => Math.atan2(S(a), C(a)), r2 = x => Math.round(x * 100) / 100;
export const mt = (c, r = 0.6, m = 0, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, o));
export const me = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; return q; };
export const lathe = (L, n = 32) => new THREE.LatheGeometry(L.map(p => new THREE.Vector2(...p)), n);
export const live = m => { m.userData.noBatch = true; return m; };
// everything directly under g that has the same material becomes one mesh
export function melt(g, ...keep) { const K = new Map(); for (const m of [...g.children]) { if (!m.isMesh || m.isInstancedMesh || keep.includes(m) || m.children.length || !m.visible) continue; const k = m.material.uuid + (m.castShadow ? 's' : ''); (K.get(k) || K.set(k, []).get(k)).push(m); } for (const L of K.values()) { if (L.length < 2) continue; const G = L.map(m => { m.updateMatrix(); return (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix); }), A = G.map(q => Object.keys(q.attributes)), common = A[0].filter(a => A.every(q => q.includes(a))); G.forEach(q => { for (const a of Object.keys(q.attributes)) if (!common.includes(a)) q.deleteAttribute(a); }); const o = new THREE.Mesh(mergeGeometries(G), L[0].material); o.castShadow = L[0].castShadow; o.receiveShadow = L[0].receiveShadow; for (const m of L) g.remove(m); g.add(o); } return g; }
// something the script carries about: everybody sees where it is
export const prop = (B, g, x = 0, y = -240, z = 0) => { const b = B.body(R.RigidBodyDesc.kinematicPositionBased(), x, y, z), q = B.track(b, g, { respawn: false }); q.b = b; q.g = g; B.meta.set(b.handle, Object.assign(B.meta.get(b.handle) || {}, { nograb: true })); return q; };
const _q = new Q4(), _e = new E3(0, 0, 0, 'YXZ');
export function put(q, x, y, z, rx = 0, ry = 0, rz = 0, jump = false) { const p = { x, y, z }; _q.setFromEuler(_e.set(rx, ry, rz)); if (jump) { q.b.setTranslation(p, true); q.b.setRotation(_q, true); for (const c of [q.prev, q.cur]) { c.p.set(x, y, z); c.q.copy(_q); } } else { q.b.setNextKinematicTranslation(p); q.b.setNextKinematicRotation(_q); } }
export const away = q => put(q, 0, -240, 0, 0, 0, 0, true);
export const curve = (L, t = 'centripetal') => new THREE.CatmullRomCurve3(L.map(p => new V3(...p)), false, t, 0.5);

/* ---------- who is where ---------- */
export const inBox = (x0, x1, y0, y1, z0, z1) => p => { const c = p.cur.p, y = c.y - 0.68; return c.x > x0 && c.x < x1 && y > y0 && y < y1 && c.z > z0 && c.z < z1; };
// everybody who is played by somebody passes the test; whoever only waits is brought along
export function* all(M, test, one) { yield* M.until(() => { const L = M.live.filter(p => !p.idle); return L.length > 0 && (one ? L.some(test) : L.every(test)); }); const L = M.live.filter(p => !p.idle)[0]; if (L) { yield* M.until(() => L.ground || L.dead, 2); const k = M.callOK, f = M.callIf; M.callOK = true; M.callIf = null; for (const q of M.crew) if (q.idle && !test(q)) { M.call(L.id); break; } M.callOK = k; M.callIf = f; } }
// somebody flies in an arc and lands at `to`, T seconds later
export function toss(w, p, to, T) { const c = p.cur.p; p.releaseAll(); if (p.flop > 0) p.getUp(true); const v = { x: (to[0] - c.x) / T, y: (to[1] + 0.8 - c.y) / T + 9 * T, z: (to[2] - c.z) / T }; p.body.setLinvel(v, true); p.hands.forEach(h => h.setLinvel(v, true)); p.vel.set(v.x, v.y, v.z); p.launched = T * 0.97; p.facing = Math.atan2(v.x, v.z); p.umb = 0; p.screamed = true; w.ev('whee', c, p.slot); }
// whoever gets lost comes back to where he stood last. out(p): is he lost? how: what one sees and hears of it
export const lost = (M, w, out, how = 'poof') => { M.out = M.wet ? p => M.wet(p) || out(p) : out; for (const p of M.crew) { if (p.dead || p.busy || !out(p) || w.tied(p)) continue; const c = p.cur.p; w.ev('tkl', { x: c.x, y: c.y, z: c.z }, p.slot, how); w.respawnPlayer(p); } };

/* ---------- a slide: whoever gets on goes all the way ---------- */
// pts: the way; o: { r: how near one has to come, v0, k: how much the slope pulls, end: what happens at the bottom }
export function slide(B, T, pts, o = {}) {
  const c = curve(pts), n = 300, P = c.getSpacedPoints(n), L = c.getLength(), ds = L / n, on = new Map(), Z = { c, L, on: false, riders: on, at: s => { const k = cl(s / ds, 0, n - 0.001), i = Math.floor(k); return P[i].clone().lerp(P[i + 1], k - i); } };
  B.devices.push({ kind: 'slide', step: dt => {
    if (Z.on) for (const p of T.crew) { if (on.has(p) || p.dead || p.busy || (p.slT || 0) > T.t) continue; const q = p.cur.p, a = P[0]; if (Math.hypot(q.x - a.x, q.z - a.z) < (o.r || 1.5) && Math.abs(q.y - a.y) < 2.2) { if (p.flop > 0) p.getUp(true); p.busy = true; p.umb = 0; on.set(p, { s: on.size ? -on.size * 0.2 : 0, v: o.v0 || 4 }); B.ev('whee', q, p.slot); } }
    for (const [p, k] of on) { const a = Z.at(Math.max(0, k.s)), b = Z.at(Math.max(0, k.s) + 0.5), dy = (a.y - b.y) / 0.5; k.v += (dy * (o.k || 15) - k.v * 0.28) * dt; k.v = Math.max(3.4, k.v); k.s += k.v * dt; const e = k.s >= L - 0.3, q = Z.at(Math.max(0, Math.min(L, k.s))), t = p.body.translation(), Y = q.y + 0.86, d = b.clone().sub(a), l = d.length() || 1; p.body.setLinvel({ x: (q.x - t.x) / DT * 0.6, y: (Y - t.y) / DT * 0.6, z: (q.z - t.z) / DT * 0.6 }, true); p.vel.set(d.x / l * k.v, d.y / l * k.v, d.z / l * k.v); p.facing = Math.atan2(d.x, d.z); if (p.idle) p.input.yaw = p.facing; p.airT = 0.2; p.launched = 0.1; p.lastVy = 0; p.screamed = true; p.gliding = false;
      if (e || p.dead) { on.delete(p); p.busy = false; p.slid = T.t; p.slT = T.t + 1.5; p.body.setLinvel({ x: d.x / l * 5, y: 2.2, z: d.z / l * 5 }, true); } }
  } }); Z.clear = () => { for (const [p] of on) p.busy = false; on.clear(); }; return Z;
}
// a channel along a curve: half a pipe, w wide
export function channel(c, w, n = 90, deep0 = 0.55) { let deep = deep0; const flat = i => { deep = deep0 * (1 - ss(cl((i / n - 0.86) / 0.13))) + 0.02; }; const A = [], I = [], U = [], m = 12, F = [], up = new V3(0, 1, 0); for (let i = 0; i <= n; i++) { const t = c.getTangentAt(i / n), p = c.getPointAt(i / n), r = new V3().crossVectors(up, t).normalize(), v = new V3().crossVectors(t, r).normalize(); F.push([p, r, v]); } for (const [i, [p, r, v]] of F.entries()) for (let j = 0; j <= m; j++) { flat(i); const a = (j / m - 0.5) * PI * 1.06, x = S(a) * w / 2, y = (1 - C(a)) * deep * w * 0.5, q = p.clone().addScaledVector(r, x).addScaledVector(v, y); A.push(q.x, q.y, q.z); U.push(j / m, i / n); } const k = m + 1, o = (n + 1) * k; for (const [i, [p, r, v]] of F.entries()) for (let j = 0; j <= m; j++) { flat(i); const a = (j / m - 0.5) * PI * 1.06, x = S(a) * w * 0.44, y = (1 - C(a)) * deep * w * 0.40 - 0.42 * C(a * 0.9), q = p.clone().addScaledVector(r, x).addScaledVector(v, y); A.push(q.x, q.y, q.z); U.push(j / m, 0); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const s = i * k + j, t = s + k; I.push(s, s + 1, t, s + 1, t + 1, t, o + s, o + t, o + s + 1, o + s + 1, o + t, o + t + 1); if (j === 0) I.push(s, t, o + s, t, o + t, o + s); if (j === m - 1) I.push(s + 1, o + s + 1, t + 1, t + 1, o + s + 1, o + t + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.userData.per = I.length / n; return g; }

/* ---------- ice that swims for a while ---------- */
// zones: { y(): how high the water is, life, in(x, z, m), hot: [{ x, z, r, on() }] }
export function floes(B, T, N = 14, r = 1.45) {
  const g0 = new THREE.CylinderGeometry(r, r * 0.88, 0.42, 11, 1), p = g0.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), l = Math.hypot(x, z); if (l > 0.1) { const k = 1 + 0.10 * S(a * 3 + 1) + 0.06 * S(a * 5); p.setX(i, x * k); p.setZ(i, z * k); } } g0.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: '#9fdcf6', roughness: 0.10, metalness: 0.05, transparent: true, opacity: 0.92, emissive: '#4aa8dc', emissiveIntensity: 0.16, flatShading: true, envMapIntensity: 1.4 }), snow = mt('#dff3fb', 0.85), L = Array.from({ length: N }, (_, i) => { const g = new THREE.Group(); g.add(me(g0, mat)); const c = me(new THREE.CylinderGeometry(r * 0.80, r * 0.92, 0.09, 11), snow, 0, 0.215, 0); g.add(c); g.rotation.y = i; const q = prop(B, g); B.pw.createCollider(D3.cylinder(0.24, r * 0.96).setFriction(0.8).setCollisionGroups(GW), q.b); return { q, on: false, i }; });
  const Z = { L, r, n: 0, hit(zone, x, z) { let b = null, bd = 1e9; for (const f of L) if (f.on && f.zone === zone) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; b = f; } } if (b && bd < r * 1.22) { if (b.t < b.T - 0.35) b.t = Math.min(b.t, 0.3); return; } for (const h of zone.hot || []) if ((!h.on || h.on()) && Math.hypot(h.x - x, h.z - z) < h.r) return; const f = L.find(q => !q.on) || L.reduce((a, q) => q.t / q.T > a.t / a.T ? q : a); Object.assign(f, { on: true, zone, x, z, t: 0, T: zone.life, dip: 0, a: Z.n++ * 1.7 }); put(f.q, x, zone.y() - 1, z, 0, f.a, 0, true); B.ev('tki', { x, y: zone.y(), z }, -1); },
    clear() { for (const f of L) { f.on = false; away(f.q); } } };
  B.devices.push({ kind: 'floes', step: dt => { for (const f of L) { if (!f.on) continue; const y = f.zone.y(); f.t += dt; for (const h of f.zone.hot || []) if ((!h.on || h.on()) && Math.hypot(h.x - f.x, h.z - f.z) < h.r + 0.4) f.t = Math.max(f.t, f.T - 0.7); if (f.t >= f.T) { f.on = false; away(f.q); continue; } let w = 0; for (const p of T.crew) { const c = p.cur.p; if (Math.hypot(c.x - f.x, c.z - f.z) < r + 0.1 && Math.abs(c.y - 0.68 - y) < 0.7) w++; } f.dip += (Math.min(2, w) * 0.07 - f.dip) * Math.min(1, dt * 6); const up = cl(f.t / 0.2), left = f.T - f.t, dn = cl(1 - left / 0.75), sh = cl(1 - left / 1.8) * 0.06; put(f.q, f.x, y + 0.02 - (1 - up) * 0.9 - f.dip - dn * dn * 1.3 + S(B.time * 1.8 + f.i) * 0.025, f.z, S(B.time * 31 + f.i) * sh, f.a, C(B.time * 27) * sh); } } });
  return Z;
}

/* ---------- pictures of a scene ---------- */
const lerp3 = (a, b, k) => new V3(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k));
export const shot = (line, who, a, b, t, u, fov, dur = 2.2, span = 40) => ({ dur, line, who, cam: k => { const e = ss(k), c = cam(lerp3(a, b, e), lerp3(t, u, e), fov, span); c.free = true; return c; } });
export const shotF = (line, who, f, dur = 2, span = 30) => ({ dur, line, who, cam: (k, t) => { const [a, b, fov] = f(k, t), c = cam(a, b, fov || 46, span); c.free = true; return c; } });
export const heroes = (V, n = 2) => { const L = [...V.w.views.values()].slice(0, n), q = new V3(); L.forEach(v => q.add(v.root.position)); return q.divideScalar(L.length || 1); };
