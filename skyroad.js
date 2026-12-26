// Sky roads: every level goes on past its old finish into a long climb through a little world of its own —
// round towers with loose steps winding up them, cliffs climbed ledge by ledge, lifts, wind shafts, castle yards
// with a crate-and-button gate, carousels, conveyor stairs, hook swings, crumbling tiles and swinging logs.
// Three stretches, each harder than the last, checkpoint islands between them, and at the summit a gate that
// takes you straight into the next level (no end screen, no cutscene).
// Built from a seed, so the host and every client build exactly the same road.
import R from './vendor/rapier.mjs';
import { THREE, mulberry, rbox, rockGeo } from './gfx.js';
import './puzzles.js';
import { bent } from './bend.js';
const V3 = THREE.Vector3;
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const PORTAL_FS = 'uniform float t, on; varying vec2 vUv; void main(){ vec2 p=vUv-.5; float r=length(p)*2.; float a=atan(p.y,p.x); float s=sin(a*5.+t*3.-r*9.)*.5+.5; vec3 c=mix(vec3(1.,.82,.45),vec3(.55,.85,1.),s); c=mix(vec3(.45,.5,.6)*(.6+s*.4),c,on); float al=(1.-smoothstep(.7,1.,r))*(.35+.45*on)+(s*.2*on); gl_FragColor=vec4(c*(.7+on),al); }';

function portal(B, x, y, z, yaw, scale, getOn) {
  const g = new THREE.Group(), stone = B.M.get('stoneplain');
  const W = 3.2 * scale, H = 4.2 * scale;
  for (const s of [-1, 1]) { const p = new THREE.Mesh(rbox(0.7 * scale, H, 0.7 * scale, 0.08), stone); p.position.set(s * (W / 2 + 0.2), H / 2, 0); g.add(p); const cap = new THREE.Mesh(rbox(0.95 * scale, 0.35, 0.95 * scale, 0.06), stone); cap.position.set(s * (W / 2 + 0.2), H + 0.15, 0); g.add(cap); }
  const top = new THREE.Mesh(rbox(W + 1.6 * scale, 0.6 * scale, 0.8 * scale, 0.08), stone); top.position.y = H + 0.3; g.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(W * 0.48, 0.14 * scale, 12, 48), new THREE.MeshStandardMaterial({ color: '#fff6c8', emissive: '#ffcc55', emissiveIntensity: 1.8, roughness: 0.3 })); ring.position.y = H * 0.48; g.add(ring);
  const mat = bent(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, on: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: PORTAL_FS }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(W * 0.46, 48), mat); disc.position.y = H * 0.48; g.add(disc);
  B.shadow(g); disc.castShadow = false; g.userData.noBatch = true; g.rotation.y = yaw; B.add(g, x, y, z); (B.gateVis || (B.gateVis = [])).push(g);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (const s of [-1, 1]) B.staticCol(R.ColliderDesc.cuboid(0.35 * scale, H / 2, 0.35 * scale), x + cy * s * (W / 2 + 0.2), y + H / 2, z - sy * s * (W / 2 + 0.2));
  B.anim.push((t, dt) => { mat.uniforms.t.value = t; const want = getOn() ? 1 : 0; mat.uniforms.on.value += (want - mat.uniforms.on.value) * Math.min(1, (dt || 0.016) * 3); ring.material.emissiveIntensity = 0.4 + mat.uniforms.on.value * 1.8; ring.rotation.z = t * 0.25;
    if (want && Math.random() < 0.35) B.gfx.fx.emit({ p: new V3(x + (Math.random() - 0.5) * W * cy, y + Math.random() * H, z - (Math.random() - 0.5) * W * sy), v: new V3(0, 0.7, 0), life: 1.2, size: 0.05, col: '#fff2a8', drag: 0.5 }); });
  return g;
}


// themes: what the road is built from in each level, so it feels like part of that place
const THEMES = {
  garden: { pad: 'stone', stone: 'stone', wall: 'stone', cliff: 'stone', pillar: 'stone', tower: 'stone', lift: 'wood', post: 'darkwood', roof: 'roof', sail: 'orange', push: 'orange', top: 'grass' },
  timber: { pad: 'wood', stone: 'stone', wall: 'darkwood', cliff: 'stone', pillar: 'darkwood', tower: 'stone', lift: 'wood', post: 'darkwood', roof: 'roof', sail: 'yellow', push: 'red', top: 'grass' },
  ruins: { pad: 'stoneplain', stone: 'stone', wall: 'stone', cliff: 'stone', pillar: 'stoneplain', tower: 'stone', lift: 'wood', post: 'darkwood', roof: 'roof', sail: 'red', push: 'red', top: 'grass' },
  factory: { pad: 'metal', stone: 'stoneplain', wall: 'metal', cliff: 'stoneplain', pillar: 'metal', tower: 'stoneplain', lift: 'yellow', post: 'metal', roof: 'metal', sail: 'yellow', push: 'orange', top: 'stoneplain' },
  crystal: { pad: 'stoneplain', stone: 'stoneplain', wall: 'stoneplain', cliff: 'stoneplain', pillar: 'white', tower: 'stoneplain', lift: 'white', post: 'metal', roof: 'glowblue', sail: 'glowblue', push: 'purple', top: 'stoneplain' }
};
const THEME_OF = { meadow: 'garden', park: 'garden', chase: 'garden', windmill: 'timber', ropes: 'timber', pirate: 'timber', castle: 'ruins', storm: 'ruins', lighthouse: 'ruins', magnet: 'factory', gauntlet: 'factory', lava: 'factory', sky: 'crystal', moon: 'crystal', snow: 'crystal', clock: 'factory' };

// The road is three stretches, each harder than the last. Every stretch has one big climb (a tower, a cliff, lifts,
// a wind shaft, trampolines) among smaller pieces; a checkpoint island (where the road may bend) follows every two pieces.
const CLIMB = [['lifts', 'tower', 'tramps'], ['cliff', 'shaft', 'tower', 'lifts'], ['cliff', 'tower', 'shaft', 'lifts']];
const FILL = [['stones', 'stairs', 'pillars', 'bridge', 'mover', 'sweeper', 'blinkRun', 'drums'], ['carousel', 'gatePuzzle', 'belts', 'ledge', 'beam', 'blinkRun', 'windBeam', 'crumbles', 'seqGate', 'chromaStairs', 'drums'], ['chromaStairs', 'laserHall', 'hooks', 'pushers', 'memoryBridge', 'mirrorGate', 'windBeam', 'lightsGate', 'blinkRun', 'drums']];
// every level's road is built around its own ideas, so no two of them play alike
const PLAN = {
  meadow: [['stones', 'blinkRun', 'stairs', 'drums'], ['bridge', 'seqGate', 'lifts', 'mover'], ['beam', 'pillars', 'tower', 'windBeam']],
  windmill: [['windBeam', 'carousel', 'stairs', 'sweeper'], ['lightsGate', 'tramps', 'beam', 'windBeam'], ['carousel', 'lifts', 'mirrorGate', 'cliff']],
  castle: [['stairs', 'seqGate', 'pillars', 'pushers'], ['memoryBridge', 'ledge', 'tower', 'belts'], ['gatePuzzle', 'drums', 'shaft', 'laserHall']],
  storm: [['laserHall', 'stones', 'crumbles', 'tower'], ['windBeam', 'hooks', 'laserHall', 'lifts'], ['beam', 'windBeam', 'crumbles', 'cliff']],
  lighthouse: [['mirrorGate', 'stairs', 'blinkRun', 'tower'], ['pushers', 'memoryBridge', 'hooks', 'shaft'], ['blinkRun', 'lightsGate', 'windBeam', 'cliff']],
  park: [['drums', 'tramps', 'mover', 'blinkRun'], ['chromaStairs', 'carousel', 'tramps', 'drums'], ['seqGate', 'sweeper', 'chromaStairs', 'lifts']],
  chase: [['crumbles', 'blinkRun', 'pillars', 'tramps'], ['drums', 'belts', 'laserHall', 'cliff'], ['crumbles', 'chromaStairs', 'windBeam', 'shaft']],
  magnet: [['lightsGate', 'belts', 'stones', 'lifts'], ['laserHall', 'chromaStairs', 'pushers', 'tower'], ['mirrorGate', 'gatePuzzle', 'beam', 'shaft']],
  ropes: [['hooks', 'windBeam', 'bridge', 'tramps'], ['blinkRun', 'hooks', 'ledge', 'cliff'], ['drums', 'hooks', 'windBeam', 'tower']],
  gauntlet: [['drums', 'pushers', 'sweeper', 'lifts'], ['laserHall', 'memoryBridge', 'belts', 'cliff'], ['carousel', 'crumbles', 'chromaStairs', 'shaft']],
  sky: [['blinkRun', 'stairs', 'mover', 'shaft'], ['windBeam', 'chromaStairs', 'hooks', 'tramps'], ['crumbles', 'blinkRun', 'seqGate', 'tower']],
  lava: [['chromaStairs', 'stones', 'lifts', 'crumbles'], ['drums', 'blinkRun', 'pushers', 'cliff'], ['memoryBridge', 'windBeam', 'laserHall', 'shaft']],
  moon: [['memoryBridge', 'blinkRun', 'pillars', 'tramps'], ['laserHall', 'mover', 'tower', 'lightsGate'], ['chromaStairs', 'hooks', 'mirrorGate', 'shaft']],
  pirate: [['windBeam', 'drums', 'bridge', 'lifts'], ['hooks', 'seqGate', 'sweeper', 'cliff'], ['drums', 'gatePuzzle', 'windBeam', 'tower']],
  snow: [['seqGate', 'beam', 'stones', 'tramps'], ['windBeam', 'lightsGate', 'ledge', 'tower'], ['belts', 'memoryBridge', 'drums', 'cliff']],
  clock: [['mirrorGate', 'carousel', 'pushers', 'lifts'], ['chromaStairs', 'sweeper', 'belts', 'shaft'], ['blinkRun', 'lightsGate', 'chromaStairs', 'cliff']]
};

// o.start {x, y, z, yaw} builds a road on its own (the daily parkour, the endless climb) instead of after a level's finish;
// o.theme picks the look, o.stretches how many stretches (beyond three they all stay at the hardest level)
export function buildSkyRoad(B, o = {}) {
  const st = o.start;
  const ex = st ? { x: st.x, y: st.y, z: st.z } : B.zones.find(z => z.kind === 'exit'), lan = st ? null : B.zones.find(z => z.kind === 'lantern');
  const cps = B.checkpoints.filter(Boolean).sort((a, b) => a.idx - b.idx), last = cps[cps.length - 1];
  const end = ex || lan; if (!end || !last) return null;
  let fx = st ? Math.sin(st.yaw || 0) : end.x - last.x, fz = st ? Math.cos(st.yaw || 0) : end.z - last.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
  const r = mulberry(hash(o.id || 'road')), rv = mulberry(hash(o.id || 'road') ^ 0x5bd1e995), PI = Math.PI;   // r lays out the road, rv only dresses it
  const TH = THEMES[o.theme || THEME_OF[o.id] || 'garden'];
  const G = -(B.pw.gravity.y) || 18;
  const O = ex ? { x: ex.x, y: ex.y, z: ex.z } : { x: lan.x, y: last.y, z: lan.z };
  // the road's local frame: u runs along the road, v to its right; it turns at checkpoint islands
  const F = { x: O.x, z: O.z, yaw: Math.atan2(fx, fz), fx, fz };
  const X = (u, v = 0) => F.x + F.fx * u + F.fz * v, Z = (u, v = 0) => F.z + F.fz * u - F.fx * v;
  const road = { open: false, cpStart: B.checkpoints.length, next: o.next || '', gate: null, floor: {} };
  B.road = road;
  let cpN = road.cpStart, secMin = O.y, sigN = 0;
  const seen = y => { if (y < secMin) secMin = y; };
  // the line through each piece (surface centres in order), kept for the hint arrow and the tests
  let TR = null; const mark = (u, v, y) => { if (TR) TR.push([+X(u, v).toFixed(2), +y.toFixed(2), +Z(u, v).toFixed(2)]); };
  road.pieces = [];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- building blocks in road space ---------- */
  const slab = (u, v, y, w, d, op = {}) => { seen(y); const h = op.h || 0.8; return B.block(X(u, v), y - h / 2, Z(u, v), w, h, d, { mat: op.mat || TH.pad, rot: F.yaw + (op.a || 0) }); };
  const deco = (geo, mat, u, v, y, a = 0) => { const m = new THREE.Mesh(geo, B.M.get(mat)); B.shadow(m); m.rotation.y = F.yaw + a; return B.add(m, X(u, v), y, Z(u, v)); };
  const pad = (uc, y, size, op = {}) => { slab(uc, op.v || 0, y, size, op.d || size, op); return uc + (op.d || size) / 2; };
  // squares that can't turn (islands, crumbling tiles, lifts) reach further along the road when it runs diagonally
  const ext = s => s / 2 * (Math.abs(F.fx) + Math.abs(F.fz));
  const rayd = s => s / 2 / Math.max(Math.abs(F.fx), Math.abs(F.fz));
  const island = (u, v, y, s, op = {}) => { seen(y); B.island(X(u, v), y, Z(u, v), s, s, Object.assign({ h: 1.6, flowers: 0.5 }, op)); };
  const jetty = (u0, u1, y) => { if (u1 - u0 > 0.05) slab((u0 + u1) / 2, 0, y + 0.04, 2.6, u1 - u0, { mat: 'wood', h: 0.3 }); };
  // an island whose edge on the road's centre line is at uNear; returns its centre
  const bigIsland = (uNear, y, s, op) => { const c = uNear + rayd(s); island(c, 0, y, s, op); return c; };
  // walk off an island along the road: a little jetty out to where the island's corners end
  const leave = (c, s, y) => { const ro = rayd(s), eo = ext(s) + 0.5; jetty(c + ro - 0.4, c + eo, y); return c + eo; };
  const checkpoint = (u, y, s) => { const idx = cpN++; if (idx > road.cpStart) road.floor[idx - 1] = secMin - 9; secMin = y; B.checkpoint(X(u), y, Z(u), idx, { w: s, d: s, yaw: F.yaw }); };
  const turn = (u, a) => { F.x = X(u); F.z = Z(u); F.yaw += a; F.fx = Math.sin(F.yaw); F.fz = Math.cos(F.yaw); };
  // rough rock in the level's own rock colours (the same look as the undersides of the islands)
  const TC = B.M.t || {}, rk1 = new THREE.Color(TC.rock || '#c3ad93'), rk2 = new THREE.Color(TC.rock2 || '#8f7a66');
  const rock = (w, d, depth, up) => { const g = rockGeo(w, d, depth, 1 + Math.floor(rv() * 50)), p = g.attributes.position, c = new Float32Array(p.count * 3), t = new THREE.Color(); for (let i = 0; i < p.count; i++) { const k = Math.min(1, -p.getY(i) / depth * 1.2); t.copy(rk1).lerp(rk2, up ? 1 - k : k); c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; };
  const post = (u, v, y0, y1, mat = TH.post, t = 0.2) => deco(rbox(t, y1 - y0, t, 0.04), mat, u, v, (y0 + y1) / 2);
  // far-off rock spires and floating islands so the road runs through a place, not an empty sky
  const scenery = (u, y) => {
    const sd = rv() < 0.5 ? 1 : -1, v = sd * (13 + rv() * 10), h = 30 + rv() * 22, w = 4 + rv() * 5;
    const sp = deco(rock(w, w * (0.7 + rv() * 0.5), h, true), 'rock', u, v, y - h + 2 + rv() * 5); sp.rotation.x = PI; sp.rotation.y += rv() * 3;
    const iv = -sd * (20 + rv() * 12), iy = y - 4 + rv() * 10, iw = 6 + rv() * 6, idd = 6 + rv() * 6;
    if (rv() < 0.55 && !B.replica) B.decoIsland(X(u + 6, iv), iy, Z(u + 6, iv), iw, idd);
    if (rv() < 0.7) B.cloud(X(u, (rv() - 0.5) * 18), y - 7 - rv() * 7, Z(u, (rv() - 0.5) * 18), 2 + rv() * 2.5);
  };

  /* ---------- the pieces: each starts at the far edge u of the last surface (height y) and returns where it ends ---------- */
  const P = {
    // floating stepping stones
    stones(u, y, d) {
      const n = 4 + d, s = [2.3, 2.0, 1.7][d], g = [1.1, 1.5, 1.85][d], lat = [0.8, 1.1, 1.3][d], side = r() < 0.5 ? 1 : -1;
      let e = u;
      for (let i = 0; i < n; i++) { const c = e + g + s / 2; y += r() < 0.65 ? [0.4, 0.6, 0.75][d] : -0.3; slab(c, (i % 2 ? 1 : -1) * side * lat, y, s, s, { mat: TH.stone }); mark(c, (i % 2 ? 1 : -1) * side * lat, y); deco(rock(s * 0.92, s * 0.92, 1.6 + s * 0.5), 'rock', c, (i % 2 ? 1 : -1) * side * lat, y - 0.78); e = c + s / 2; }
      return { u: pad(e + g + 1.75, y, 3.5), y };
    },
    // steps climbing into the sky
    stairs(u, y, d) {
      const n = 5 + d, s = [2.1, 1.8, 1.5][d], g = [1.0, 1.25, 1.5][d], rise = [0.75, 0.95, 1.1][d];
      let e = u;
      for (let i = 0; i < n; i++) { const c = e + g + s / 2; y += rise; slab(c, d ? (i % 2 ? 0.6 : -0.6) : 0, y, s, s, { mat: TH.stone }); mark(c, d ? (i % 2 ? 0.6 : -0.6) : 0, y); e = c + s / 2; }
      return { u: pad(e + g + 1.75, y + 0.3, 3.5), y: y + 0.3 };
    },
    // old pillars of different heights standing up out of the depths
    pillars(u, y, d) {
      const n = 6, rad = [0.95, 0.8, 0.66][d], g = [1.1, 1.45, 1.75][d], k = [1, 1.2, 1.4][d], dy = [0.6, -0.4, 0.9, 0.3, -0.5, 1.0];
      let e = u;
      for (let i = 0; i < n; i++) { const c = e + g + rad, v = Math.sin(i * 1.7 + d) * [0.4, 0.8, 1.1][d]; y += dy[i] * k; seen(y); B.cyl(X(c, v), y - 9, Z(c, v), rad, 18, { mat: TH.pillar, taper: 1.3, seg: 14 }); mark(c, v, y); e = c + rad; }
      return { u: pad(e + g + 1.75, y, 3.5), y };
    },
    // a wobbly rope bridge
    bridge(u, y, d) {
      const L = [9, 11, 13][d], w = [1.8, 1.4, 1.1][d];
      for (const sd of [-1, 1]) { post(u - 0.4, sd * (w / 2 + 0.3), y - 0.2, y + 1.3); post(u + L + 0.4, sd * (w / 2 + 0.3), y - 0.2, y + 1.3); }
      B.ropeBridge([X(u - 0.3), y - 0.05, Z(u - 0.3)], [X(u + L + 0.3), y - 0.05, Z(u + L + 0.3)], w, Math.round(L * 1.25)); seen(y);
      return { u: pad(u + L + 2.5, y, 5), y };
    },
    // trampolines up to higher and higher ledges
    tramps(u, y, d) {
      const n = d ? 2 : 1, pw = 14 * Math.sqrt(G / 18);
      let c = u + 1.9; slab(c + 0.8, 0, y, 3.6, 5.2); B.trampoline(X(c), y, Z(c), 1.15, pw); seen(y);
      for (let i = 0; i < n - 1; i++) { y += 3.5; slab(c + 7.65, 0, y, 4, 6.5); c += 9.6; B.trampoline(X(c), y, Z(c), 1.15, pw); }
      y += 3.5; return { u: pad(c + 6.4, y, 4), y };
    },
    // lifts that go up and down out of step with each other: ride one up, hop over to the next
    lifts(u, y, d) {
      const n = 3, s = [3, 2.6, 2.3][d], T = [3, 3.4, 3.6][d], g = [1.0, 1.3, 1.5][d], wait = [1.4, 1.0, 0.65][d], sp = [1.5, 1.8, 2.1][d];
      let e = u; seen(y);
      for (let k = 0; k < n; k++) {
        const c = e + g + ext(s), y0 = y + k * T;
        const m = B.mover(X(c), y0, Z(c), s, 0.5, s, { path: [[0, 0, 0], [0, T, 0]], speed: sp, wait, offset: k % 2, mat: TH.lift });
        if (k % 2 === 0) m.pause = wait;   // the others start by waiting at the top, so this keeps every pair in step
        for (const sd of [-1, 1]) post(c, sd * (s / 2 + 0.45), y0 - 1.4, y0 + T + 1.8);
        deco(rbox(s + 1.1, 0.2, 0.2, 0.04), TH.post, c, 0, y0 + T + 1.8);
        e = c + ext(s);
      }
      const yt = y + n * T; return { u: pad(e + g + 1.75, yt, 3.5), y: yt };
    },
    // a round tower with a staircase of loose steps winding one and a half times around it
    tower(u, y, d) {
      const n = 13, dth = 3 * PI / (n - 1), L = [2.1, 1.85, 1.6][d], g = [0.9, 1.25, 1.55][d], rise = [0.75, 0.88, 1.0][d];
      const Rs = (L + g) / dth, Rt = Rs - 0.95, uc = u + 1.0 + 0.75 + Rs, top = y + 0.5 + (n - 1) * rise, H = top - y + 7;
      seen(y);
      B.cyl(X(uc), y - 3 + H / 2, Z(uc), Rt, H, { mat: TH.tower, seg: 28 });
      deco(new THREE.ConeGeometry(Rt + 0.9, 3.4, 28), TH.roof, uc, 0, y - 3 + H + 1.7);
      deco(new THREE.CylinderGeometry(Rt + 0.35, Rt + 0.35, 0.5, 28), TH.tower, uc, 0, y - 3 + H - 0.1);
      for (let i = 0; i < 7; i++) { const a = i * 2.3 + 0.6, hy = y + 1.4 + i * (top - y) / 7; deco(rbox(0.16, 1.1, 0.7, 0.05), 'rubber', uc - (Rt + 0.02) * Math.cos(a), (Rt + 0.02) * Math.sin(a), hy, Math.atan2(Math.cos(a), Math.sin(a))); }
      for (let k = 0; k < n; k++) {
        const th = k * dth, pu = uc - Rs * Math.cos(th), pv = Rs * Math.sin(th), py = y + 0.5 + k * rise;
        mark(pu, pv, py);
        if ((d === 2 && k % 4 === 2) || (d === 1 && k % 6 === 4)) { seen(py); B.crumble(X(pu, pv), py, Z(pu, pv), 1.7, 1.7, { delay: 0.7 }); }
        else slab(pu, pv, py, 1.5, L, { a: Math.atan2(Math.cos(th), Math.sin(th)), mat: TH.stone, h: 0.5 });
      }
      return { u: pad(uc + Rs + 0.75 + g + 1.75, top, 3.5), y: top };
    },
    // a cliff climbed ledge by ledge, zig-zagging up its face
    cliff(u, y, d) {
      const s = [1.45, 1.7, 1.95][d], n = 4, side = r() < 0.5 ? 1 : -1, uw = u + 6, top = y + (n + 1) * s, W = 11, Hc = top - y + 8;
      slab(u + 3.5, 0, y, 8, 5);
      B.block(X(uw + 2), top - Hc / 2, Z(uw + 2), W, Hc, 4, { mat: TH.cliff, rot: F.yaw });
      deco(rock(W * 0.95, 3.8, 7), 'rock', uw + 2, 0, top - Hc + 0.05);
      if (TH.top === 'grass') { const gt = rbox(W, 0.1, 4, 0.03), gp = gt.attributes.position, gc = new Float32Array(gp.count * 3), g1 = new THREE.Color(TC.grass || '#79c45f'), g2 = new THREE.Color(TC.grass2 || '#58a851'), t = new THREE.Color(); for (let i = 0; i < gp.count; i++) { t.copy(g1).lerp(g2, 0.5 + 0.5 * Math.sin(gp.getX(i) * 0.9 + gp.getZ(i) * 1.3)); gc[i * 3] = t.r; gc[i * 3 + 1] = t.g; gc[i * 3 + 2] = t.b; } gt.setAttribute('color', new THREE.BufferAttribute(gc, 3)); deco(gt, 'grass', uw + 2, 0, top + 0.01); }
      else deco(rbox(W, 0.1, 4, 0.03), TH.top, uw + 2, 0, top + 0.01);
      mark(u + 4.5, -side * 2.6, y);
      // the ledges climb diagonally across the face, so none hangs over another (no bumping your head)
      for (let k = 1; k <= n; k++) { const v = side * (-3.3 + (k - 1) * 2.2); slab(uw - 0.65, v, y + k * s, 1.95, 1.3, { mat: TH.stone, h: 0.45 }); mark(uw - 0.65, v, y + k * s); }
      mark(uw + 1.2, 0, top);
      B.sign(X(u + 2.5, side * 3), y, Z(u + 2.5, side * 3), F.yaw + PI, 'sClimb');
      for (const sd of [-1, 1]) B.lamp(X(uw + 3.2, sd * (W / 2 - 0.6)), top, Z(uw + 3.2, sd * (W / 2 - 0.6)), 2.4);
      return { u: uw + 4, y: top };
    },
    // narrow ledges along a sheer wall
    ledge(u, y, d) {
      const n = 5 + d, lw = [1.1, 0.85, 0.65][d], Ls = [2.6, 2.2, 1.8][d], g = [0.9, 1.2, 1.45][d], side = r() < 0.5 ? 1 : -1, wv = side * (lw / 2 + 0.05);
      let e = u, ys = y;
      for (let i = 0; i < n; i++) { const c = e + g + Ls / 2; if (i % 2 && d) ys += 0.5; slab(c, 0, ys, lw, Ls, { mat: TH.stone, h: 0.5 }); mark(c, 0, ys); e = c + Ls / 2; }
      const L = e - u, Hw = ys - y + 9;
      B.block(X(u + L / 2, wv + side), y - 3 + Hw / 2, Z(u + L / 2, wv + side), 2, Hw, L, { mat: TH.wall, rot: F.yaw });
      for (let i = 0; i < 3; i++) deco(rbox(0.12, 1.2, 0.8, 0.05), 'rubber', u + L * (i + 0.5) / 3, wv - side * 0.02, ys + 2.6);
      return { u: pad(e + g + 1.75, ys, 3.5), y: ys };
    },
    // a shaft of fans: ride the wind up, drift onto the next floor
    shaft(u, y, d) {
      const n = d ? 3 : 2, hop = 5;
      let c = u + 1.0 + 3.25; seen(y);
      for (let k = 0; k < n; k++) {
        const yk = y + k * hop;
        slab(c, 0, yk, d === 2 && k ? 4.2 : 6, 6.5); mark(c - 1.2, 0, yk);
        B.fan(X(c + 1.6), yk, Z(c + 1.6), 1.4, 10, { power: 31 });
        for (const sd of [-1, 1]) B.block(X(c + 1.6, sd * 2.6), yk + 3.5, Z(c + 1.6, sd * 2.6), 0.6, 7, 3.2, { mat: TH.wall, rot: F.yaw });
        if (k === 0) B.sign(X(c - 1.5, 2.4), yk, Z(c - 1.5, 2.4), F.yaw + PI, 'sFan');
        c += 6.65;
      }
      const yt = y + n * hop, es = d === 2 ? 3.2 : 4; return { u: pad(c - 6.65 + 3.4 + es / 2, yt, es), y: yt };
    },
    // a turning carousel of planks: jump on, ride round, jump off
    carousel(u, y, d) {
      const arms = [4, 3, 3][d], L = [4.2, 4.6, 5.0][d], w = [1.6, 1.4, 1.15][d], sp = [0.45, 0.55, 0.65][d], th = 0.35, uc = u + 0.8 + L + 0.4, top = y - 0.15;
      B.spinner(X(uc), top + 0.35 - th / 2, Z(uc), { axis: [0, 1, 0], arms, len: L, w, th, speed: sp * (r() < 0.5 ? 1 : -1), sail: TH.sail });
      B.cyl(X(uc), top - 0.45 - 7, Z(uc), 0.5, 14, { mat: TH.pillar, seg: 14 }); seen(top);
      const yt = y + [0, 0.4, 0.8][d];
      return { u: pad(uc + L + 0.4 + 0.8 + 1.75, yt, 5, { d: 3.5 }), y: yt };
    },
    // a castle yard: the portcullis only opens while something heavy sits on the button
    gatePuzzle(u, y, d) {
      const id = 'road' + (sigN++), side = r() < 0.5 ? 1 : -1, uc = u + 1.0 + 4, uw = uc + 4, need = d === 2 ? 20 : 10, br = d === 2 ? 1.35 : 0.95;
      slab(uc, 0, y, 9, 8);
      B.button(X(uc + 1.2, -side * 2.6), y, Z(uc + 1.2, -side * 2.6), id, { r: br, need });
      for (let i = 0; i < (d === 2 ? 2 : 1); i++) B.crate(X(uc - 2.2 + i * 1.6, side * 2.8), y, Z(uc - 2.2 + i * 1.6, side * 2.8), 1.0, { rot: F.yaw });
      const W = 12, op = 2.6, wh = 6.4, ww = (W - op) / 2, uwc = uw + 0.4;
      for (const sd of [-1, 1]) B.block(X(uwc, sd * (op / 2 + ww / 2)), y + wh / 2, Z(uwc, sd * (op / 2 + ww / 2)), ww, wh, 0.8, { mat: TH.wall, rot: F.yaw });
      B.block(X(uwc), y + 3.0 + (wh - 3.0) / 2, Z(uwc), op + 0.1, wh - 3.0, 0.8, { mat: TH.wall, rot: F.yaw });
      slab(uwc, 0, y, op, 0.8, { h: 0.4 });
      B.gate(X(uwc), y + 0.02, Z(uwc), op - 0.1, 2.98, 0.3, { sig: id, yaw: F.yaw, style: 'bars', move: [0, 3.0, 0] });
      for (let i = -5; i <= 5; i++) deco(rbox(0.6, 0.55, 0.85, 0.05), TH.wall, uwc, i * 1.1, y + wh + 0.27);
      B.sign(X(uc - 2.5, -side * 3), y, Z(uc - 2.5, -side * 3), F.yaw + PI, 'sButton');
      return { u: pad(uw + 0.8 + 2.0, y, 4), y };
    },
    // conveyor belts running the wrong way, stepping upwards
    belts(u, y, d) {
      const n = d ? 4 : 3, Lb = 5, w = [2.4, 2.1, 1.8][d], sp = [1.8, 2.4, 2.9][d], rise = 0.7, g = 0.9;
      let e = u;
      for (let k = 0; k < n; k++) { const c = e + g + Lb / 2; y += rise; seen(y); B.conveyor(X(c), y, Z(c), w, Lb, F.yaw + PI, sp); mark(c, 0, y); if (k === 1 && d) B.barrel(X(c + 1.4), y, Z(c + 1.4), { lying: true }); e = c + Lb / 2; }
      return { u: pad(e + g + 1.75, y + 0.3, 3.5), y: y + 0.3 };
    },
    // a narrow walkway with blocks shoving across it
    pushers(u, y, d) {
      const pw = [1.8, 1.5, 1.25][d], L = 14, n = d === 2 ? 4 : 3, sp = [2.2, 2.8, 3.3][d], wait = [1.2, 0.8, 0.5][d], cs = 1.5;
      slab(u + 1 + L / 2, 0, y, pw, L, { h: 0.6 });
      for (let k = 0; k < n; k++) {
        const c = u + 1 + (k + 0.5) * L / n, sd = k % 2 ? 1 : -1, v0 = sd * (pw / 2 + 0.35 + cs / 2), D = pw + 0.7 + cs;
        B.mover(X(c, v0), y + cs, Z(c, v0), cs, cs, cs, { path: [[0, 0, 0], [F.fz * -sd * D, 0, -F.fx * -sd * D]], speed: sp, wait, offset: (k * 0.37) % 1, mat: TH.push });
        deco(rbox(1.0, cs + 0.5, cs + 0.5, 0.06), TH.post, c, sd * (pw / 2 + 0.35 + cs + 0.55), y + cs / 2);
        post(c, sd * (pw / 2 + 0.35 + cs + 0.55), y - 6, y, TH.post, 0.5);
      }
      return { u: pad(u + 1 + L + 1.0 + 1.75, y, 3.5), y };
    },
    // tiles that crack and fall a moment after you step on them
    crumbles(u, y, d) {
      const n = 5 + d, s = [2.2, 2.0, 1.8][d], g = [1.0, 1.2, 1.4][d], rise = [0.35, 0.5, 0.6][d], dl = [0.8, 0.65, 0.5][d];
      let e = u;
      for (let i = 0; i < n; i++) { const c = e + g + ext(s), v = (i % 2 ? 0.8 : -0.8) * (d ? 1 : 0.5); y += rise; seen(y); B.crumble(X(c, v), y, Z(c, v), s, s, { delay: dl }); mark(c, v, y); e = c + ext(s); }
      return { u: pad(e + g + 1.75, y, 3.5), y };
    },
    // a beam with logs swinging across it
    beam(u, y, d) {
      const L = [9, 11, 13][d], w = [1.3, 1.0, 0.8][d], n = 2 + d;
      slab(u + L / 2, 0, y, w, L, { mat: 'wood', h: 0.6 });
      for (let i = 0; i < n; i++) {
        const k = (i + 0.6) / (n + 0.2), c = u + L * k;
        B.pendulum(X(c), y + 4.4, Z(c), { len: 3.6, amp: 1.05, period: 2.5 + r() * 0.6, phase: i * 2.1 + r(), yaw: F.yaw + PI / 2 });
        for (const sd of [-1, 1]) post(c, sd * 2.6, y - 1, y + 4.7);
        deco(rbox(5.6, 0.25, 0.25, 0.05), TH.post, c, 0, y + 4.6);
      }
      return { u: pad(u + L + 1.75, y, 3.5), y };
    },
    // a canyon crossed by swinging from hook to hook
    hooks(u, y, d) {
      const n = 3 + (d > 1 ? 1 : 0), pat = [0, 1.2, -1.2, 0.6];
      for (let i = 0; i < n; i++) B.hook(X(u + 4.2 + i * 5, pat[i]), y + 5.6, Z(u + 4.2 + i * 5, pat[i]));
      B.sign(X(u - 1.5, 2.2), y, Z(u - 1.5, 2.2), F.yaw + PI, 'sGrab');
      const s = 8, c = bigIsland(u + 4.2 + (n - 1) * 5 + 5.2, y, s, { h: 1.6, depth: 6 });
      return { u: leave(c, s, y), y };
    },
    // a platform that carries you across (and, further on, up)
    mover(u, y, d) {
      const s = [3, 2.6, 2.2][d], len = [5.6, 7, 8.4][d], up = d ? 1.5 : 0, c0 = u + 0.3 + ext(s);
      B.mover(X(c0), y, Z(c0), s, 0.5, s, { path: [[0, 0, 0], [F.fx * len, up, F.fz * len]], speed: [2.1, 2.6, 3.0][d], wait: [1.0, 0.9, 0.8][d], mat: TH.lift }); seen(y);
      return { u: pad(c0 + len + ext(s) + 0.3 + 1.75, y + up, 3.5), y: y + up };
    },
    // an island with a spinning sweeper arm
    sweeper(u, y, d) {
      const s = 8; jetty(u - 0.2, u + 1.4, y);
      const c = bigIsland(u + 1.0, y, s, { h: 1.6, flowers: 0.3 }); B.sweeper(X(c), y, Z(c), 3.3, [1.15, 1.45, 1.75][d], { arms: d === 2 ? 3 : 2 });
      return { u: leave(c, s, y), y };
    },
    // platforms that appear and vanish on a beat
    blinkRun(u, y, d) {
      const n = 4 + d, s = [2.4, 2.2, 2.05][d], g = [1.0, 1.1, 1.2][d], per = [3.4, 3.0, 2.7][d], rise = [0.3, 0.45, 0.55][d];
      let e = u;
      for (let i = 0; i < n; i++) { const c = e + g + ext(s), v = (i % 2 ? 1 : -1) * [0.4, 0.7, 0.85][d]; y += rise; seen(y); B.blink(X(c, v), y, Z(c, v), s, s, { period: per, on: [0.7, 0.64, 0.6][d], phase: (i % 2) * 0.5, color: i % 2 ? '#3d8bff' : '#ffd04d' }); mark(c, v, y); e = c + ext(s); }
      return { u: pad(e + g + 1.75, y, 3.5), y };
    },
    // red and blue steps: every jump swaps which of them is there
    chromaStairs(u, y, d) {
      const n = 5 + d, s = 2.05, g = [0.9, 1.1, 1.3][d], rise = [0.45, 0.6, 0.75][d];
      let e = u;
      for (let i = 0; i < n; i++) { const c = e + g + ext(s), v = d ? (i % 2 ? 0.8 : -0.8) : 0; y += rise; seen(y); B.chroma(X(c, v), y, Z(c, v), s, s, (i + 1) % 2, { yaw: F.yaw }); mark(c, v, y); e = c + ext(s); }
      B.sign(X(u - 1.6, 2.4), y - n * rise, Z(u - 1.6, 2.4), F.yaw + PI, 'pzChromaShort', { w: 2.6, h: 1.5 });
      return { u: pad(e + g + 1.75, y, 3.5), y };
    },
    // a corridor of laser beams to hop over and wait out
    laserHall(u, y, d) {
      const L = [12, 15, 19][d], hw = 2.4, c = u + L / 2;
      slab(c, 0, y, hw * 2 + 0.4, L, { h: 0.7 });
      for (const sd of [-1, 1]) { const wx = X(c, sd * (hw + 0.4)), wz = Z(c, sd * (hw + 0.4)); B.block(wx, y + 0.45, wz, 0.4, 0.9, L, { mat: 'metal', rot: F.yaw }); B.glass(wx, y + 0.9, wz, 0.4, 2.7, L, F.yaw); }
      const n = 2 + (d > 1 ? 1 : 0), amp = [1.4, 1.7, 2.0][d];
      for (let i = 0; i < n; i++) { const k = u + L * (i + 0.7) / (n + 0.4); B.laser([X(k, -hw), y + 0.35, Z(k, -hw)], [X(k, hw), y + 0.35, Z(k, hw)], { move: [F.fx * amp, 0, F.fz * amp], period: [3.6, 3.1, 2.7][d], phase: i * 0.37 }); }
      if (d) { const k = u + L - 1.1; for (const h of [0.6, 1.6]) B.laser([X(k, -hw), y + h, Z(k, -hw)], [X(k, hw), y + h, Z(k, hw)], { blink: { period: 2.8, on: 0.55 } }); }
      mark(c, 0, y);
      return { u: pad(u + L + 2, y, 4), y };
    },
    // the safe tiles light up once; remember them
    memoryBridge(u, y, d) {
      const cols = d ? 4 : 3, rows = 4 + d, ts = 1.7, safe = [];
      let col = Math.floor(r() * cols);
      for (let i = 0; i < rows; i++) { safe.push([i, col]); if (i < rows - 1 && r() < [0.4, 0.6, 0.75][d]) { const nc = col === 0 ? 1 : col === cols - 1 ? cols - 2 : col + (r() < 0.5 ? -1 : 1); col = nc; safe.push([i, col]); } }
      seen(y); B.memoryFloor({ x: X(u + 0.35), y, z: Z(u + 0.35), yaw: F.yaw }, cols, rows, ts, safe, { pad: -1.5 });
      B.sign(X(u - 1.8, 2.3), y, Z(u - 1.8, 2.3), F.yaw + PI, 'pzMemoryShort', { w: 2.6, h: 1.5 });
      return { u: pad(u + 0.35 + rows * ts + 0.4 + 1.75, y, 3.5), y };
    },
    // a yard whose gate opens when the colours are stepped in the order the orb shows
    seqGate(u, y, d) {
      const id = 'road' + (sigN++), uc = u + 1.0 + 5, order = [];
      for (let i = 0; i < 3 + d; i++) { let c; do c = Math.floor(r() * 4); while (i && c === order[i - 1]); order.push(c); }
      slab(uc, 0, y, 10, 10);
      B.sequence({ x: X(uc), y, z: Z(uc), yaw: F.yaw }, [[-2, -3.4, 0], [-2, 3.4, 1], [1.8, -3.4, 2], [1.8, 3.4, 3]], order, id, { show: [3.4, 2.2] });
      B.sign(X(uc - 3.8, 2), y, Z(uc - 3.8, 2), F.yaw + PI, 'pzOrder', { w: 2.8, h: 1.6 });
      return gateWall(uc + 5, y, id);
    },
    // jump on the tiles until all of them are lit
    lightsGate(u, y, d) {
      const id = 'road' + (sigN++), uc = u + 1.0 + 5, cells = [];
      while (cells.length < 2 + d) { const c = [Math.floor(r() * 3), Math.floor(r() * 3)]; if (!cells.some(k => k[0] === c[0] && k[1] === c[1])) cells.push(c); }
      slab(uc, 0, y, 10, 10);
      B.lights({ x: X(uc), y, z: Z(uc), yaw: F.yaw }, 3, 2.0, cells, id, { reset: [-3.6, 3.8] });
      B.sign(X(uc - 3.6, -3.6), y, Z(uc - 3.6, -3.6), F.yaw + PI - 0.3, 'pzLights', { w: 2.8, h: 1.6 });
      return gateWall(uc + 5, y, id);
    },
    // turn the mirrors until the light finds the crystal
    mirrorGate(u, y, d) {
      const id = 'road' + (sigN++), uc = u + 1.0 + 5.5, st = () => Math.floor(r() * 3);
      slab(uc, 0, y, 12, 11);
      const M = d > 1 ? [[-3, -1.6, st(), -4.4, -1.6], [1.6, -1.6, st(), 3, -1.6], [1.6, 2.8, 2, 3, 2.8]] : [[-3, -1.6, st(), -4.4, -1.6], [1.6, -1.6, 0, 3, -1.6]];
      B.mirrors({ x: X(uc), y, z: Z(uc), yaw: F.yaw }, { emitter: [-3, -5], dir: [0, 1], receiver: d > 1 ? [-1.6, 2.8] : [1.6, 4.4], mirrors: M, sig: id });
      B.sign(X(uc - 4, 2.6), y, Z(uc - 4, 2.6), F.yaw + PI, 'pzMirror', { w: 2.8, h: 1.6 });
      return gateWall(uc + 5.5, y, id);
    },
    // logs that roll under your feet
    drums(u, y, d) {
      const n = 2 + (d ? 1 : 0), len = 5, sp = [1.3, 1.75, 2.15][d], side = r() < 0.5 ? 1 : -1;
      let e = u; seen(y);
      for (let k = 0; k < n; k++) { const c = e + 1.0 + len / 2; B.drum(X(c), y, Z(c), 0.95, len, sp * side * (k % 2 ? -1 : 1), F.yaw); mark(c, 0, y); e = c + len / 2; }
      return { u: pad(e + 1.0 + 1.75, y, 3.5), y };
    },
    // a narrow beam in a gusting wind, with walls to shelter behind
    windBeam(u, y, d) {
      const L = [10, 13, 17][d], w = [1.7, 1.45, 1.2][d], c = u + L / 2, side = r() < 0.5 ? 1 : -1;
      slab(c, 0, y, w, L, { mat: 'wood', h: 0.6 });
      B.wind({ x: X(c), y, z: Z(c), yaw: F.yaw }, [-L / 2, L / 2, -5, 5], side, { period: [4.2, 3.8, 3.4][d], on: [0.38, 0.45, 0.5][d] });
      const gap = [3.6, 4.6, 5.4][d];
      for (let k = u + 3; k < u + L - 1; k += gap) { B.block(X(k, -side * (w / 2 + 0.55)), y + 1.0, Z(k, -side * (w / 2 + 0.55)), 0.4, 2.0, 1.6, { mat: TH.wall, rot: F.yaw }); post(k, -side * (w / 2 + 0.55), y - 6, y, TH.post, 0.3); }
      mark(c, 0, y);
      return { u: pad(u + L + 1.75, y, 3.5), y };
    },
    // a zipline down to the next stretch (from the island the road is standing on)
    zip(u, y) {
      const c = u + 27, yl = y - 3.5;
      B.zipline([X(u - 1.2), y + 1.55, Z(u - 1.2)], [X(c), yl + 2.8, Z(c)], { baseA: y, baseC: yl, speed: 7 });
      B.sign(X(u - 3, 2.2), y, Z(u - 3, 2.2), F.yaw + PI, 'sGrab');
      const s = 10, ic = bigIsland(c - 2, yl, s, { h: 1.8, depth: 8, flowers: 0.7 });
      return { u: leave(ic, s, yl), y: yl };
    }
  };

  // a wall across the road with a gate that opens for signal id; returns where the road goes on
  function gateWall(uw, y, id) {
    const W = 12, op = 2.8, wh = 7, ww = (W - op) / 2, uwc = uw + 0.4;
    for (const sd of [-1, 1]) B.block(X(uwc, sd * (op / 2 + ww / 2)), y + wh / 2, Z(uwc, sd * (op / 2 + ww / 2)), ww, wh, 0.8, { mat: TH.wall, rot: F.yaw });
    B.block(X(uwc), y + 3.2 + (wh - 3.2) / 2, Z(uwc), op + 0.1, wh - 3.2, 0.8, { mat: TH.wall, rot: F.yaw });
    slab(uwc, 0, y, op, 0.8, { h: 0.4 });
    B.gate(X(uwc), y + 0.02, Z(uwc), op - 0.1, 3.18, 0.3, { sig: id, yaw: F.yaw, style: 'bars', move: [0, 3.2, 0] });
    for (let i = -5; i <= 5; i++) deco(rbox(0.6, 0.55, 0.85, 0.05), TH.wall, uwc, i * 1.1, y + wh + 0.27);
    return { u: pad(uw + 0.8 + 2.0, y, 4), y };
  }

  // a checkpoint island resting on a tall rock; the road may bend here
  const rest = (u, y, s, ang) => {
    jetty(u - 0.2, u + 1.6, y);
    const c = bigIsland(u + 1.2, y, s, { h: 1.8, depth: 6 + rv() * 4, flowers: 0.8 });
    const sd = r() < 0.5 ? 1 : -1;
    B.lamp(X(c - s * 0.3, sd * s * 0.36), y, Z(c - s * 0.3, sd * s * 0.36), 2.6);
    B.tree(X(c - s * 0.32, -sd * s * 0.34), y, Z(c - s * 0.32, -sd * s * 0.34), 0.7 + r() * 0.3, r() < 0.4 ? 'pine' : undefined);
    turn(c, ang); checkpoint(0, y, s);   // after the bend, so you respawn facing the way on
    return leave(0, s, y);
  };

  // pick the pieces: one big climb per stretch, the rest from that stretch's pool, nothing twice
  const used = new Set(), plan = !st && PLAN[o.id], stretches = plan ? plan.map(l => l.slice()) : [], NS = plan ? plan.length : o.stretches || 3;
  const easy = o.id === 'meadow' || o.id === 'windmill', level = t => plan ? Math.min(2, easy ? t : t + 1) : Math.min(t, 2);
  for (let t = 0; t < (plan ? 0 : NS); t++) {
    // nothing from the last two stretches comes back, so a long climb never feels like a loop
    const tr = Math.min(t, 2), recent = new Set(stretches.slice(-2).flat()); if (t >= 3) used.clear();
    const fresh = list => { const f = list.filter(n => !used.has(n) && !recent.has(n)); return shuffle(f.length ? f : list.filter(n => !(stretches[t - 1] || []).includes(n))); };
    const nf = t ? 4 : 3, cl = fresh(CLIMB[tr])[0] || CLIMB[tr][0]; used.add(cl);
    let fill = fresh(FILL[tr]).slice(0, nf); if (fill.length < nf) fill = fill.concat(shuffle(FILL[tr].filter(n => !fill.includes(n) && !(stretches[t - 1] || []).includes(n))).slice(0, nf - fill.length)); fill.forEach(n => used.add(n));
    fill.splice(1 + Math.floor(r() * nf), 0, cl); stretches.push(fill);
  }
  const canZip = o.id !== 'lava' && !o.noZip;

  // a wooden walkway from the old finish onto the road, so there is never a gap to the first island
  let u = ex ? 4.2 : 7.5, y = O.y;
  { const u0 = ex ? 1.6 : 2.5, u1 = u + 1.2, L = u1 - u0; B.block(X(u0 + L / 2), y - 0.1, Z(u0 + L / 2), 2.4, 0.3, L, { mat: 'wood', rot: F.yaw }); }
  { const s = 7, c = bigIsland(u + 0.8, y, s, { h: 1.4, flowers: 0.5 }); checkpoint(c, y, s); u = leave(c, s, y); }
  let bend = r() < 0.5 ? 1 : -1;
  stretches.forEach((list, t) => {
    list.forEach((name, i) => {
      TR = []; mark(u - 1, 0, y); const d0 = B.devices.length, s0 = B.sync.length; const res = P[name](u, y, level(t)); u = res.u; y = res.y; mark(u - 1.5, 0, y); road.pieces.push({ name, d: level(t), pts: TR, devs: B.devices.slice(d0), objs: B.sync.slice(s0) }); TR = null;
      scenery(u - 6, y);
      const lastOne = i === list.length - 1;
      if (((plan || i % 2 === 1) && !lastOne) || (lastOne && t < NS - 1)) { bend = -bend; u = rest(u, y, lastOne ? 10 : 8, bend * (0.3 + r() * 0.35)); }
    });
    if (t === 1 && canZip) { const res = P.zip(u, y); u = res.u; y = res.y; }
  });

  // the summit: a big island with the gate into the next level
  const fs = 12; jetty(u - 0.2, u + 2.2, y);
  const fc = bigIsland(u + 1.8, y, fs, { h: 2.2, depth: 11, flowers: 1 });
  checkpoint(fc, y, fs); road.floor[cpN - 1] = secMin - 9;
  const gx = X(fc + 3), gz = Z(fc + 3);
  portal(B, gx, y, gz, F.yaw, 1, () => road.open);
  road.gate = { x: gx, y, z: gz };
  B.zones.push({ kind: 'gate', x: gx, y, z: gz, r: 1.7 });
  if (road.next) B.sign(X(fc + 3, 3.4), y, Z(fc + 3, 3.4), F.yaw + PI, road.next, { w: 2.8, h: 1.1 });
  for (const s of [-1, 1]) { B.lamp(X(fc - 2, s * 4.5), y, Z(fc - 2, s * 4.5), 2.8); B.tree(X(fc - 4.5, s * 4.6), y, Z(fc - 4.5, s * 4.6), 0.8 + r() * 0.3); }
  B.balloon(X(fc + 1, -5), y + 6, Z(fc + 1, -5), '#ff6b8b'); B.balloon(X(fc + 1, 5), y + 7, Z(fc + 1, 5), '#4f9dff');
  road.plan = stretches; road.top = y;
  return road;
}
