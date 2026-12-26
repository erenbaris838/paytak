// Small helpers of the story (13.0): things and how they are carried and thrown, somebody in a car who hunts, ways along the roads.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Pilot } from './saga.js';
const V3 = THREE.Vector3, PI = Math.PI, S = Math.sin, C = Math.cos;
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ss = k => k * k * (3 - 2 * k), G = (s, o) => Object.assign({ tag: 'ghost', s }, o), HID = { tag: 'hidden', flags: { ghost: 1 } }, VIO = '#5b2a86';
export const std = (c, r = 0.6, m = 0, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, o)), me = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; return q; };
// a camera for one moment of a cut scene
export const cam = (p, t, fov = 45, span = 40) => ({ p, t, fov, span });

/* ---------------- things ---------------- */
export const still = (M, name, g) => { const b = M.w.body(R.RigidBodyDesc.kinematicPositionBased(), 0, -240, 0); g.userData.noBatch = true; return M.thing(name, M.w.track(b, g, { respawn: false })); };
export const loose = (M, name, fn, dens) => { const q = M.w.solid(0, -200, 0, fn, { dyn: true, dens }); return M.thing(name, q); };
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _p = new V3();
// a thing that is fixed to a car: { v, p: [x, y, z], q }
export function glue(q) { const s = q.stick, t = s.v.body.translation(), r = s.v.body.rotation(); _q.set(r.x, r.y, r.z, r.w); _p.set(...s.p).applyQuaternion(_q); q.b.setTranslation({ x: t.x + _p.x, y: t.y + _p.y, z: t.z + _p.z }, false); if (s.q) _q.multiply(s.q); q.b.setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }, false); }
export const stick = (M, name, v, p, q) => { const t = M.things[name]; t.at = null; if (!t.on) M.lay(t, 0, 0, 0); t.stick = { v, p, q }; glue(t); return t; };
// flies in an arc from where it is to a place that may move
export const toss = (M, name, to, T, h, then) => { const q = M.things[name], c = q.b.translation(), a = new V3(c.x, c.y, c.z); q.stick = null; let t = 0; q.at = (k, dt) => { t += dt; const u = cl(t / T), e = to(), x = mix(a.x, e.x, u), y = mix(a.y, e.y, u) + S(u * PI) * h, z = mix(a.z, e.z, u); q.b.setTranslation({ x, y, z }, false); _q.setFromAxisAngle(_p.set(0.3, 1, 0.2).normalize(), t * 7); q.b.setRotation(_q, false); if (u >= 1) { q.at = null; if (then) then(q); } }; };
export const world = (v, x, y, z) => { const t = v.body.translation(), r = v.body.rotation(); return new V3(x, y, z).applyQuaternion(new THREE.Quaternion(r.x, r.y, r.z, r.w)).add(t); };

// the parts of a group, one geometry for each material
export function split(g) { g.updateMatrixWorld(true); const M = new Map(); g.traverse(o => { if (!o.isMesh) return; const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(o.matrixWorld); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); (M.get(o.material) || M.set(o.material, []).get(o.material)).push(q); }); return [...M].map(([m, L]) => [mergeGeometries(L, false), m]); }

/* ---------------- small helpers of the missions ---------------- */
export const road = (M, ...L) => M.route(...L).map(p => ({ x: p.x, y: p.y, z: p.z }));
export const head = L => Math.atan2(L[Math.min(3, L.length - 1)].x - L[0].x, L[Math.min(3, L.length - 1)].z - L[0].z);
export const crewIn = (M, v) => M.crew.forEach((p, i) => { if (i < v.seats.length) M.sit(p, v, i); });
// points close to each other between a few far apart; is anybody of the crew still near a place
export const dense = (L, st = 4) => { const O = []; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / st)); for (let k = 0; k < n; k++) O.push({ x: a.x + (b.x - a.x) * k / n, y: 0, z: a.z + (b.z - a.z) * k / n }); } O.push(L[L.length - 1]); return O; };
export const here = (M, x, z, r = 60) => M.crew.some(p => Math.hypot(p.cur.p.x - x, p.cur.p.z - z) < r);
// somebody hunts in a car: who sits in it (kinds of foes), where it starts
export const hunter = (M, name, kinds, x, z, yaw, o = {}) => { const v = M.put(M.cars[name], x, z, yaw, { hp: o.hp || 320, v: o.v || 10 }); kinds.forEach((k, i) => { const p = M.foe(k, x, z, yaw, { alert: true, gun: i ? o.gun ?? 13 : 0, mode: 'fight', range: 45, B: { gunner: i > 0, rest: 1.3, aim: 0.05 } }); M.sit(p, v, i); if (!i) p.B.pilot = new Pilot(M, v, { hunt: () => { const q = M.lead; if (!q) return null; const c = q.cur.p, l = q.seat ? q.seat.v.body.linvel() : q.vel; return { x: c.x, z: c.z, vx: l.x, vz: l.z }; }, max: o.max || 24 }); }); return v; };
// whoever hunts gets out when his car has had enough
export const bail = M => { for (const p of M.foes) if (p.seat && !p.dead) { const v = p.seat.v; if (v.wreck > 1.2 || p.seat.i > 0 && !v.seats[0] && Math.abs(v.speed()) < 4) { M.w.leaveSeat(p); p.item = p.item || 13; p.itemN = 999; p.B.gunner = false; p.B.pilot = null; p.B.alert = true; } } };
export const ram = (M, v, k, dt) => { v.ramT = (v.ramT || 0) - dt; if (v.ramT > 0 || v.wreck) return; const a = v.body.translation(), la = v.body.linvel(); for (const p of M.live) { if (!p.seat || p.seat.i) continue; const o = p.seat.v; if (o === v) continue; const b = o.body.translation(), lb = o.body.linvel(), d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 4.9 || Math.abs(a.y - b.y) > 2) continue; const dx = (a.x - b.x) / d, dz = (a.z - b.z) / d, cv = (lb.x - la.x) * dx + (lb.z - la.z) * dz; if (cv < 1.6) continue; v.ramT = 0.7; M.hitCar(v, cv * k, p); M.w.ev('crash', { x: (a.x + b.x) / 2, y: a.y, z: (a.z + b.z) / 2 }, p.slot, Math.min(8, cv)); v.body.applyImpulse({ x: dx * v.body.mass() * 2, y: 0, z: dz * v.body.mass() * 2 }, true); return; } };

// somebody of the story throws a cake at somebody
export const lob = (M, m, q) => { const G0 = M.w.party, c = q.cur.p, x = c.x - m.x, z = c.z - m.z, d = Math.hypot(x, z) || 1, T = Math.max(0.3, d / 15), y = m.y + 1.15; m.yaw = Math.atan2(x, z); G0.shots.push({ id: G0.id++, k: 10, x: m.x + x / d * 0.6, y, z: m.z + z / d * 0.6, vx: x / T + (M.w.rng() - 0.5) * 1.4, vy: (c.y + 0.2 - y) / T + 11 * T / 2, vz: z / T + (M.w.rng() - 0.5) * 1.4, t: 0, by: M.lead, r: 0.45, g: 11, life: 3 }); M.ev('shoot', { x: m.x, y, z: m.z }, 10); };
const _e = new V3();
// how high somebody's eyes are above their middle: pictures of faces are aimed there, whoever it is
export const eyes = m => { const v = m && m.v; const z = m && m.sz || 1; if (!v || !v.eyeAt) return 0.5 * z; v.eyeAt(_e); const y = _e.y - m.pos.y; if (!(y > 0.2 * z && y < 1.5 * z)) return m.eyK ?? 0.5 * z; if (m.eyZ !== z) { m.eyZ = z; m.eyK = null; } return m.eyK = m.eyK == null ? y : m.eyK + (y - m.eyK) * 0.08; };
void S; void C;
