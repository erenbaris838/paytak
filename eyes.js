// Through the player's own eyes (13.0). The body stays where it is and everybody else sees all of it: only the head is left out of the
// picture that is taken out of it. Works for each player on a shared screen, on foot, with a gun and in a vehicle.
import { THREE, CharacterView } from './gfx.js';
import { Person, B } from './people.js';
import { Player, World } from './world.js';
const V3 = THREE.Vector3, C2 = CharacterView.prototype, S = Math.sin, C = Math.cos, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(S(a), C(a)), ss = k => k * k * (3 - 2 * k);
const _m = new THREE.Matrix4(), _p = new V3(), _u = new V3(), _f = new V3(), _q = new THREE.Quaternion(), _c = new THREE.Quaternion(), _i = new THREE.Matrix4(), UP = new V3(0, 1, 0), ONE = new V3(1, 1, 1);
export const AHEAD = 0.10;   // the eyes sit a little in front of the neck

/* ---------------- a body without a head ---------------- */
const HB = [B.head, B.neck, B.lid, B.lid + 1, B.low, B.low + 1, B.brow, B.brow + 1, B.eye, B.jaw, B.corner, B.corner + 1];
const fin = Person.prototype.finish; Person.prototype.finish = function (dt) { this.hl = false; return fin.call(this, dt); };
Person.prototype.headless = function (on) {
  if (!this.mesh || !this.Mi || on === !!this.hl) return; this.hl = on; const e = this.rig.boneMatrices, L = this.H.beast ? HB : [...HB, B.sway, B.sway + 1], K = this.hlK || (this.hlK = new Float32Array(16 * 14));
  if (on) { _p.set(0, this.D.nb - 0.015, -0.01).applyMatrix4(this.Mi[0]); L.forEach((b, i) => { const o = b * 16; K.set(e.subarray(o, o + 16), i * 16); e.fill(0, o, o + 16); e[o + 12] = _p.x; e[o + 13] = _p.y; e[o + 14] = _p.z; e[o + 15] = 1; }); } else L.forEach((b, i) => e.set(K.subarray(i * 16, i * 16 + 16), b * 16));
  if (this.rig.boneTexture) this.rig.boneTexture.needsUpdate = true;
};
C2.mask = function (on) { if (on === !!this.masked) return; this.masked = on; this.head.visible = !on; if (this.skull) this.neck.visible = !on; if (this.label) { if (on) { this.lbV = this.label.visible; this.label.visible = false; } else this.label.visible = this.lbV; } if (this.person) this.person.headless(on); };
// where the eyes are, in the world
C2.eyeAt = function (o) {
  const r = this.root, P = this.person; _m.compose(r.position, r.quaternion, r.scale);
  if (P && P.Mi && P.mesh) { const E = P.H.eye; return o.set(0, E.y, 0).applyMatrix4(P.Mi[1]).applyMatrix4(_m); }
  this.head.updateMatrix(); this.inner.updateMatrix(); return o.set(0, 0.42, 0).applyMatrix4(this.head.matrix).applyMatrix4(this.inner.matrix).applyMatrix4(_m);
};
const upd = C2.update; C2.update = function (s, dt, cam) {
  const E = this.fp; if (E && E.k > 0.02 && !s.flop) { E.at.set(s.pos.x + S(E.yaw) * AHEAD, s.pos.y + E.up, s.pos.z + C(E.yaw) * AHEAD); if (!s.sit) { s.yaw = s.lookYaw = E.yaw; s.look = E.pitch; this.yaw += wrap(E.yaw - this.yaw) * Math.min(1, dt * 40); } }
  if (this.masked) this.mask(false); return upd.call(this, s, dt, cam);
};

/* ---------------- the camera ---------------- */
// L: somebody at this computer, v: the body, vm: the mesh of the vehicle or null. free: nothing else wants the camera. returns how much of the picture comes out of the eyes
const LIFT = { boat: 0.34, heli: 0.10, car: 0.07 };
export function eyeStep(L, v, vm, dt, free, kind) {
  const want = L.fp && free && !(v.flopBlend > 0.15); L.fpk = cl((L.fpk || 0) + (want ? 1 : -1) * Math.max(0, dt) * 4.5); const E = v.fp || (v.fp = { k: 0, up: 0.6, yaw: 0, pitch: 0, at: new V3() }); E.yaw = L.yaw; E.pitch = L.pitch; if (L.fpk <= 0) { E.k = 0; L.fpC = null; return 0; }
  const k = E.k = ss(L.fpk), cam = L.cam; v.eyeAt(_p); const up = _p.y - v.root.position.y; if (vm) { // the head is fixed to the car, the look too
    vm.updateMatrixWorld(); _i.copy(vm.matrixWorld).invert(); _u.copy(_p).applyMatrix4(_i); if (!L.fpC) L.fpC = _u.clone(); L.fpC.lerp(_u, Math.min(1, dt * 7)); _p.copy(L.fpC); _p.y += LIFT[kind] || 0.05; _p.z += 0.07; _p.applyMatrix4(vm.matrixWorld);
    vm.getWorldQuaternion(_q); const cy = Math.atan2(_f.set(0, 0, 1).applyQuaternion(_q).x, _f.z); _c.setFromAxisAngle(UP, cy); _q.slerp(_c, 0.3); const a = wrap(L.yaw - cy), pt = L.pitch; _f.set(S(a) * C(pt), S(pt), C(a) * C(pt)).applyQuaternion(_q); _u.copy(UP).applyQuaternion(_q);
  } else { L.fpC = null; L.fpU = L.fpk < 0.3 && k < 0.3 ? up : (L.fpU ?? up) + (up - (L.fpU ?? up)) * Math.min(1, dt * 7); E.up = L.fpU; if (L.fpY == null || Math.abs(L.fpY - v.root.position.y) > 0.8) L.fpY = v.root.position.y; L.fpY += (v.root.position.y - L.fpY) * Math.min(1, dt * (v.wasGround ? 16 : 40)); _p.set(v.root.position.x + S(L.yaw) * AHEAD, L.fpY + L.fpU, v.root.position.z + C(L.yaw) * AHEAD); _f.set(S(L.yaw) * C(L.pitch), S(L.pitch), C(L.yaw) * C(L.pitch)); _u.copy(UP); }
  _f.add(_p); _m.lookAt(_p, _f, _u); _q.setFromRotationMatrix(_m); cam.position.lerp(_p, k); cam.quaternion.slerp(_q, k); return k;
}
// the vehicle turns and the look turns with it
export function eyeTurn(L, vm) { if (!vm || !(L.fpk > 0)) { L.fpV = null; return; } const y = Math.atan2(_f.set(0, 0, 1).applyQuaternion(vm.quaternion).x, _f.z); if (L.fpV != null) L.yaw += wrap(y - L.fpV); L.fpV = y; }
void Player; void World; void ONE;
