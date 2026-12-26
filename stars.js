// Golden stars hidden off the beaten track, and the three medals of a level: fast, without a fall, all stars.
import { hardPar } from './hard.js';
import { THREE, starMesh } from './gfx.js';
import { World } from './world.js';
const W = World.prototype;

// a star somewhere it takes a detour, a trick or a good jump to reach. Everybody in the game gets it.
W.goldStar = function (x, y, z, opt = {}) {
  const w = this, L = w.golds || (w.golds = []), o = { idx: L.length, x, y, z, got: false, had: false, k: 1, lock: !!opt.lock }, m = starMesh(); if (o.lock) { o.cage = cageMesh(w); o.cage.position.set(x, y, z); w.root.add(o.cage); } m.position.set(x, y, z); m.userData.noBatch = true; o.m = m; w.root.add(m); L.push(o);
  if (L.length === 1) {
    w.devices.push({ kind: 'golds', step: () => { for (const q of w.golds) { if (q.got || q.lock) continue; for (const p of w.players) { const c = p.cur.p; if (Math.abs(c.x - q.x) < 1.15 && Math.abs(c.z - q.z) < 1.15 && Math.abs(c.y - q.y) < 1.45) { w.gotGold(q.idx); w.ev('gold', q, p.slot, q.idx); break; } } } } });
    w.anim.push(t => { for (const q of w.golds) { q.k += ((q.got ? 0 : 1) - q.k) * 0.12; q.m.visible = q.k > 0.02; if (!q.m.visible) continue; q.m.position.y = q.y + Math.sin(t * 1.9 + q.idx) * 0.12 + (1 - q.k) * 1.4; q.m.userData.spin.rotation.y = t * 1.8 + q.idx + (1 - q.k) * 9; q.m.scale.setScalar(q.k * (q.had ? 0.62 : 1)); if (q.cage && q.cage.visible) { if (!q.lock) { q.ck = (q.ck || 0) + 0.03; q.cage.position.y += 0.05; q.cage.rotation.y += 0.12; q.cage.scale.setScalar(Math.max(0.01, 1 - q.ck)); if (q.ck >= 1) q.cage.visible = false; } } } });
  }
  return o;
};
// a star in a cage: something else has to be done first
W.freeStar = function (o) { if (!o || !o.lock) return; o.lock = false; this.ev('unlock', o, -1, o.idx); };
function cageMesh(w) { const g = new THREE.Group(), m = w.M.get('plain:#5d6a86:0.35'), r = 0.95; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 8), m); b.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.add(b); } for (const y of [-0.95, 0, 0.95]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.055, 8, 36), m); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); } const l = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.14), w.M.get('plain:#ffcf5a:0.3')); l.position.set(0, 0, r + 0.05); g.add(l); g.userData.noBatch = true; w.shadow(g); return g; }
W.gotGold = function (i) { const q = this.golds && this.golds.find(o => o.idx === i); if (q) q.got = true; };
W.setGolds = function (list) { for (const q of this.golds || []) if (list.includes(q.idx)) q.got = true; };
// stars you already own are small: they are still there, they just do not count twice
W.hadGolds = function (list) { for (const q of this.golds || []) q.had = list.includes(q.idx); };

/* ---------------- medals ---------------- */
// seconds for the first medal; levels without a number get one from the length of the way
const TARGET = { drop: 150, home: 330, toys: 210, train: 170, site: 220, frame: 300, sideways: 360, copies: 360, scissors: 420, nested: 420, selfie: 420, gallery: 600, temple: 360, chroma: 300, laser: 330, portals: 360, rhythm: 300 };
export function targetTime(id, w) { if (TARGET[id]) return TARGET[id] + hardPar(id); if (!w) return 0; const P = w.checkpoints.filter(Boolean).sort((a, b) => a.idx - b.idx), g = w.road && w.road.gate; let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y, P[i].z - P[i - 1].z); if (g && P.length) L += Math.hypot(g.x - P[P.length - 1].x, g.z - P[P.length - 1].z); return Math.max(60, Math.round((L / 2.5 + 20 + hardPar(id) / 2) / 10) * 10); }
// how many stars there are in a level
const GOLDS = { drop: 7, toys: 6, train: 6, home: 3 }; for (const id of 'meadow windmill castle storm lighthouse park chase magnet ropes gauntlet sky lava moon pirate snow clock'.split(' ')) GOLDS[id] = 2;   // one at the end of each side trip
export const goldCount = id => GOLDS[id] || 0;
export const bits = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);
// everything that counts towards new powers: stars found and medals won
export function starTotal(P) { let n = 0; for (const k in P.gold || {}) n += P.gold[k].length; for (const k in P.medals || {}) n += bits(P.medals[k]); return n; }
