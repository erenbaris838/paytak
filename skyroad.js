// Sky roads: every level keeps going past its old finish. A longer parkour of floating stones, moving
// platforms, crumbling tiles, rope bridges, trampolines and swinging logs leads to a gate, and walking
// through the gate takes you straight into the next level (no end screen, no cutscene).
// Built from a seed, so the host and every client build exactly the same road.
import R from './vendor/rapier.mjs';
import { THREE, mulberry, rbox } from './gfx.js';
const V3 = THREE.Vector3;
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const PORTAL_FS = 'uniform float t, on; varying vec2 vUv; void main(){ vec2 p=vUv-.5; float r=length(p)*2.; float a=atan(p.y,p.x); float s=sin(a*5.+t*3.-r*9.)*.5+.5; vec3 c=mix(vec3(1.,.82,.45),vec3(.55,.85,1.),s); c=mix(vec3(.45,.5,.6)*(.6+s*.4),c,on); float al=(1.-smoothstep(.7,1.,r))*(.35+.45*on)+(s*.2*on); gl_FragColor=vec4(c*(.7+on),al); }';

function portal(B, x, y, z, yaw, scale, getOn) {
  const g = new THREE.Group(), stone = B.M.get('stoneplain');
  const W = 3.2 * scale, H = 4.2 * scale;
  for (const s of [-1, 1]) { const p = new THREE.Mesh(rbox(0.7 * scale, H, 0.7 * scale, 0.08), stone); p.position.set(s * (W / 2 + 0.2), H / 2, 0); g.add(p); const cap = new THREE.Mesh(rbox(0.95 * scale, 0.35, 0.95 * scale, 0.06), stone); cap.position.set(s * (W / 2 + 0.2), H + 0.15, 0); g.add(cap); }
  const top = new THREE.Mesh(rbox(W + 1.6 * scale, 0.6 * scale, 0.8 * scale, 0.08), stone); top.position.y = H + 0.3; g.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(W * 0.48, 0.14 * scale, 12, 48), new THREE.MeshStandardMaterial({ color: '#fff6c8', emissive: '#ffcc55', emissiveIntensity: 1.8, roughness: 0.3 })); ring.position.y = H * 0.48; g.add(ring);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, on: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: PORTAL_FS });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(W * 0.46, 48), mat); disc.position.y = H * 0.48; g.add(disc);
  B.shadow(g); disc.castShadow = false; g.userData.noBatch = true; g.rotation.y = yaw; B.add(g, x, y, z);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (const s of [-1, 1]) B.staticCol(R.ColliderDesc.cuboid(0.35 * scale, H / 2, 0.35 * scale), x + cy * s * (W / 2 + 0.2), y + H / 2, z - sy * s * (W / 2 + 0.2));
  B.anim.push((t, dt) => { mat.uniforms.t.value = t; const want = getOn() ? 1 : 0; mat.uniforms.on.value += (want - mat.uniforms.on.value) * Math.min(1, (dt || 0.016) * 3); ring.material.emissiveIntensity = 0.4 + mat.uniforms.on.value * 1.8; ring.rotation.z = t * 0.25;
    if (want && Math.random() < 0.35) B.gfx.fx.emit({ p: new V3(x + (Math.random() - 0.5) * W * cy, y + Math.random() * H, z - (Math.random() - 0.5) * W * sy), v: new V3(0, 0.7, 0), life: 1.2, size: 0.05, col: '#fff2a8', drag: 0.5 }); });
  return g;
}

export function buildSkyRoad(B, o = {}) {
  const ex = B.zones.find(z => z.kind === 'exit'), lan = B.zones.find(z => z.kind === 'lantern');
  const cps = B.checkpoints.filter(Boolean).sort((a, b) => a.idx - b.idx), last = cps[cps.length - 1], first = cps[0];
  const end = ex || lan; if (!end || !last) return null;
  let fx = end.x - last.x, fz = end.z - last.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
  const rx = fz, rz = -fx, yaw = Math.atan2(fx, fz);
  const r = mulberry(hash(o.id || 'road'));
  const O = ex ? { x: ex.x, y: ex.y, z: ex.z } : { x: lan.x, y: last.y, z: lan.z };
  const X = (u, v = 0) => O.x + fx * u + rx * v, Z = (u, v = 0) => O.z + fz * u + rz * v;
  const road = { open: false, cpStart: B.checkpoints.length, next: o.next || '', gate: null };
  B.road = road;
  let cpN = road.cpStart;
  const stoneMat = ['stone', 'stoneplain', 'wood'][Math.floor(r() * 3)];
  // a landing pad: grassy island for rests, stone slab otherwise; returns the far edge
  const pad = (uc, y, size, opt = {}) => {
    if (opt.island) B.island(X(uc), y, Z(uc), size, size, { h: 1.4, flowers: 0.5 });
    else B.block(X(uc, opt.v || 0), y - 0.4, Z(uc, opt.v || 0), size, 0.8, size, { mat: opt.mat || stoneMat, rot: yaw });
    if (opt.cp) { B.checkpoint(X(uc), y, Z(uc), cpN++, { w: size, d: size, yaw }); }
    return uc + size / 2;
  };
  // segments (each starts at the edge u of the previous pad at height y, and ends on a new pad)
  const SEG = {
    stones(u, y) { const n = 4, up = r() < 0.65 ? 0.45 : -0.3, side = r() < 0.5 ? 1 : -1; let c = u; for (let i = 0; i < n; i++) { c = u + 2.3 + i * 3.4; y += up; pad(c, y, 2.2, { v: (i % 2 ? 1 : -1) * side * 1.1 }); } c += 1.1 + 1.3 + 1.75; return { u: pad(c, y, 3.5), y }; },
    mover(u, y) { const c0 = u + 1.8, len = 5.6; const m = B.mover(X(c0), y, Z(c0), 3, 0.5, 3, { path: [[0, 0, 0], [fx * len, 0, fz * len]], speed: 2.1, wait: 0.9, mat: 'wood' }); const c = c0 + len + 1.5 + 0.2 + 1.75; return { u: pad(c, y, 3.5), y }; },
    crumble(u, y) { let c = u; for (let i = 0; i < 4; i++) { c = u + 1.4 + i * 2.75; B.crumble(X(c, (i % 2 ? 0.7 : -0.7)), y, Z(c, (i % 2 ? 0.7 : -0.7)), 2.2, 2.2, { delay: 0.75 }); } c += 1.1 + 1.2 + 1.75; return { u: pad(c, y, 3.5), y }; },
    sweeper(u, y) { const c = u + 4.4; B.island(X(c), y, Z(c), 8, 8, { h: 1.6, flowers: 0.3 }); B.sweeper(X(c), y, Z(c), 3.3, 1.15 + r() * 0.3); return { u: c + 4, y }; },
    bridge(u, y) { const L = 8.5 + r() * 2; B.ropeBridge([X(u - 0.3), y - 0.05, Z(u - 0.3)], [X(u + L + 0.3), y - 0.05, Z(u + L + 0.3)], 1.7, 11); return { u: pad(u + L + 2.5, y, 5, { island: true }), y }; },
    tramp(u, y) { const c0 = u + 1.9; pad(c0, y, 3.6); B.trampoline(X(c0), y, Z(c0), 1.15, 14); const c1 = c0 + 6.4, y1 = y + 3.5; return { u: pad(c1, y1, 4), y: y1 }; },
    beam(u, y) { const L = 9; B.block(X(u + L / 2), y - 0.3, Z(u + L / 2), 1.3, 0.6, L, { mat: 'wood', rot: yaw });
      for (const k of [0.33, 0.7]) B.pendulum(X(u + L * k), y + 4.4, Z(u + L * k), { len: 3.6, amp: 1.05, period: 2.7 + r() * 0.5, phase: k * 3, yaw: yaw + Math.PI / 2 });
      return { u: pad(u + L + 1.75, y, 3.5), y }; },
    stairs(u, y) { let c = u; for (let i = 0; i < 5; i++) { c = u + 1.3 + i * 2.5; y += 0.75; pad(c, y, 2.1); } return { u: pad(c + 1.05 + 1.2 + 1.75, y, 3.5), y }; }
  };
  const names = Object.keys(SEG);
  // order: shuffle, keep a fair mix
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const plan = names.slice(0, 7);
  // start pad (with a checkpoint) right after the old finish
  let u = ex ? 4.2 : 7.5, y = O.y;
  // a wooden walkway from the old finish onto the road, so there is never a gap to the first island
  { const u0 = ex ? 1.6 : 2.5, u1 = u + 0.8, L = u1 - u0; B.block(X(u0 + L / 2), y - 0.1, Z(u0 + L / 2), 2.4, 0.3, L, { mat: 'wood', rot: yaw }); }
  u = pad(u + 3.5, y, 7, { island: true, cp: true });
  plan.forEach((name, i) => {
    const res = SEG[name](u, y); u = res.u; y = res.y;
    if (i === 2 || i === 4) { u = pad(u + 1.8 + 3.5, y, 7, { island: true, cp: true }); }
    // little clouds under the road
    if (r() < 0.8) B.cloud(X(u - 4, (r() - 0.5) * 14), y - 6 - r() * 6, Z(u - 4, (r() - 0.5) * 14), 2 + r() * 2);
  });
  // final island with the gate to the next level
  const fc = u + 1.8 + 6;
  B.island(X(fc), y, Z(fc), 12, 12, { h: 1.8, flowers: 1 });
  B.checkpoint(X(fc), y, Z(fc), cpN++, { w: 12, d: 12, yaw });
  const gx = X(fc + 3), gz = Z(fc + 3);
  portal(B, gx, y, gz, yaw, 1, () => road.open);
  road.gate = { x: gx, y, z: gz };
  B.zones.push({ kind: 'gate', x: gx, y, z: gz, r: 1.7 });
  if (road.next) B.sign(X(fc + 3, 3.4), y, Z(fc + 3, 3.4), yaw + Math.PI, road.next, { w: 2.8, h: 1.1 });
  for (const s of [-1, 1]) { B.lamp(X(fc - 2, s * 4.5), y, Z(fc - 2, s * 4.5), 2.8); B.tree(X(fc - 4.5, s * 4.6), y, Z(fc - 4.5, s * 4.6), 0.8 + r() * 0.3); }
  B.balloon(X(fc + 1, -5), y + 6, Z(fc + 1, -5), '#ff6b8b'); B.balloon(X(fc + 1, 5), y + 7, Z(fc + 1, 5), '#4f9dff');
  return road;
}
