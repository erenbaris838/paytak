// The day in the town (13.0): afternoon, a sunset over the sea, a night full of neon and lamps, and morning again. It runs by the clock of the
// world, so everybody in the room sees the same sky. The bed in the flat turns the clock on.
import { THREE } from './gfx.js';
import { NIGHT, DAMP } from './facade.js';
import { poolMap, poolOn } from './glow.js';
import { Y0, KERB, CMAP } from './cityplan.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); }, V3 = THREE.Vector3;
export const DAY_T = 1500, START = 0.385;
// 0 .. 0.55 day, .. 0.64 dusk, .. 0.93 night, .. 1 dawn. returns [how much night, where the sun stands]
export function dayAt(u) { u = ((u % 1) + 1) % 1; const k = u < 0.55 ? 0 : u < 0.64 ? ss(0.55, 0.64, u) : u < 0.93 ? 1 : 1 - ss(0.93, 1, u); return [k, u < 0.64 ? 0.10 + 0.86 * (u / 0.64) : u < 0.93 ? 0.30 + 0.40 * (u - 0.64) / 0.29 : 0.04 + 0.06 * (u - 0.93) / 0.07]; }
// o: where the map of lights lies { x0, z0, size, y } and, on hilly ground, at(x, z)
export function cityDay(B, pools, o = { x0: CMAP.x0, z0: CMAP.z0, size: CMAP.size, y: Y0 + KERB }) {
  const g = B.gfx, Q = new URLSearchParams(location.search), fix = Q.has('tod') ? +Q.get('tod') : null; poolMap(pools, o.x0, o.z0, o.size, g.quality === 'low' ? 512 : 1024, o.at); B.dayShift = 0; let last = -1;
  B.dayU = () => fix ?? (START + ((B.rtime ?? B.time) + B.dayShift) / DAY_T) % 1;
  // beams in front of the cars
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; { const x = c.getContext('2d'); for (const s of [22, 42]) { const q = x.createRadialGradient(s, 118, 2, s, 78, 62); q.addColorStop(0, 'rgba(255,240,205,.95)'); q.addColorStop(0.35, 'rgba(255,232,190,.40)'); q.addColorStop(1, 'rgba(255,225,170,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(s - 3, 126); x.lineTo(s - 22, 0); x.lineTo(s + 22, 0); x.lineTo(s + 3, 126); x.fill(); } } const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.userData.perLevel = true;
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(5.2, 11).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, 7.6), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 40); im.count = 0; im.frustumCulled = false; im.renderOrder = 1; im.userData.noBatch = true; B.root.add(im); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new V3(), one = new V3(1, 1, 1), f = new V3();
  B.anim.push(() => {
    const [k, arc] = dayAt(B.dayU()), n = ss(0.22, 0.62, k); if (Math.abs(k - last) > 0.0015 || k < 0.002 || k > 0.998) { g.setDayNight(k, arc, B.waterMesh); last = k; } NIGHT.value = n; DAMP.value = n * 0.85; g.night = n; poolOn(n * 3.4, o.y, o.at ? 4.5 : 6.5);
    let i = 0; im.visible = n > 0.03; if (im.visible) { im.material.opacity = n * 0.75; for (const v of B.vehicles) { if (v.kind !== 'car' || i >= 40 || !v.mesh || !(v.lamps || v.ai || v.manned || v.seats.some(Boolean))) continue; f.set(0, 0, 1).applyQuaternion(v.mesh.quaternion); p.copy(v.mesh.position); if (o.at) { p.y -= 0.62; q.copy(v.mesh.quaternion); } else { p.y = Math.max(p.y - 0.66, Y0 + 0.02); q.setFromAxisAngle(new V3(0, 1, 0), Math.atan2(f.x, f.z)); } im.setMatrixAt(i++, m.compose(p, q, one)); } im.count = i; im.instanceMatrix.needsUpdate = true; }
  });
}
