// Woods (13.0): the trees close to you are real ones with every leaf; the ones behind them are photographs of the same trees, taken once when
// the world is built, that always turn towards you. So a whole island can be green and still run smoothly.
import R from './vendor/rapier.mjs';
import { THREE, mulberry } from './gfx.js';
import { realTree, realRock, realBush } from './nature.js';
const V3 = THREE.Vector3, D = R.ColliderDesc, S = Math.sin, C = Math.cos, UP = new V3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3(), _p = new V3();
const CELL = 4, KINDS = ['oak', 'birch', 'pine', 'bush'];   // the album has 4 x 4 pictures: a row for every kind
const partsOf = o => { const L = []; o.updateMatrixWorld(true); o.traverse(m => { if (m.isMesh) { const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); L.push([g, m.material]); } }); return L; };
const model = (kind, v) => kind === 'bush' ? realBush(v, 1) : realTree(v, 1, kind);
// the album: one picture for every kind and shape. dims[row * 4 + column] = [half width, height]
function album(gfx) {
  const rd = gfx.renderer, N = gfx.quality === 'low' ? 128 : 256, T = new THREE.WebGLRenderTarget(N * CELL, N * CELL, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), Sc = new THREE.Scene(), a = new THREE.AmbientLight('#ffffff', 2.4), l = new THREE.DirectionalLight('#fff4e0', 1.5); l.position.set(0.5, 1.2, 0.7); Sc.add(a, l); const dims = [];
  const old = rd.getRenderTarget(), ca = rd.getClearAlpha(), cc = rd.getClearColor(new THREE.Color()), sh = rd.shadowMap.autoUpdate, tm = rd.toneMapping, ac = rd.autoClear; rd.shadowMap.autoUpdate = false; rd.toneMapping = THREE.NoToneMapping; rd.autoClear = false; rd.setClearColor(0x3a4a22, 0); rd.setRenderTarget(T); rd.clear();
  KINDS.forEach((k, j) => { for (let v = 0; v < CELL; v++) { const o = model(k, v); o.rotation.y = 0; o.traverse(m => { m.castShadow = m.receiveShadow = false; }); const b = new THREE.Box3().setFromObject(o), h = b.max.y, w = Math.max(-b.min.x, b.max.x) * 1.02, cam = new THREE.OrthographicCamera(-w, w, h, 0, 0.1, 80); cam.position.set(0, 0, 40); cam.updateMatrixWorld(); dims.push([w, h]); Sc.add(o); T.viewport.set(v * N, j * N, N, N); T.scissor.set(v * N, j * N, N, N); T.scissorTest = true; rd.setRenderTarget(T); try { rd.render(Sc, cam); } catch (e) { /* no picture: the quad stays empty */ } Sc.remove(o); } });
  T.scissorTest = false; T.viewport.set(0, 0, N * CELL, N * CELL); rd.setRenderTarget(old); rd.setClearColor(cc, ca); rd.shadowMap.autoUpdate = sh; rd.toneMapping = tm; rd.autoClear = ac; T.texture.userData.perLevel = true; return { T, dims };
}
// quads that turn towards the camera
function cardMat(tex) {
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide }); m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec2 aCell;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv = ( aCell + uv ) / ${CELL}.0;`).replace('#include <beginnormal_vertex>', 'vec3 cO = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz; vec2 cD = normalize( cameraPosition.xz - cO.xz + vec2( 0.0001 ) ); vec3 objectNormal = normalize( vec3( cD.x * 0.55 + position.x * cD.y * 0.10, 0.75, cD.y * 0.55 - position.x * cD.x * 0.10 ) );').replace('#include <begin_vertex>', 'vec3 transformed = vec3( position.x * cD.y, position.y, - position.x * cD.x );');
  }; m.customProgramCacheKey = () => 'treecard'; return m;
}
const LOWP = { oak: () => new THREE.IcosahedronGeometry(1, 1).scale(2.9, 2.2, 2.9).translate(0, 4.9, 0), birch: () => new THREE.IcosahedronGeometry(1, 1).scale(1.8, 3.1, 1.8).translate(0, 6.8, 0), pine: () => new THREE.ConeGeometry(2.4, 10.2, 7).translate(0, 6.4, 0), bush: () => new THREE.IcosahedronGeometry(0.8, 1).scale(1.1, 0.7, 1.1).translate(0, 0.5, 0) };

// L: [[x, y, z, size, kind]]
export function woods(B, L, o = {}) {
  if (!L.length) return null; const q = B.gfx.quality, near = o.near || (q === 'high' ? 58 : q === 'medium' ? 40 : 24), end = o.end || 760, A = album(B.gfx), r = mulberry(L.length + 7), E = L.map(([x, y, z, s, k]) => { const v = Math.floor(r() * CELL), yaw = r() * 6.283, j = KINDS.indexOf(k); return { x, y, z, s, k, j, v, yaw, m: new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), new V3(s, s, s)) }; });
  // the real ones: one mesh for every part of every shape
  const sets = new Map(); for (const e of E) { const id = e.k + e.v; if (!sets.has(id)) sets.set(id, { n: 0, max: 0, parts: null, e }); sets.get(id).max++; } for (const [, g] of sets) { const cap = Math.min(g.max, 90); g.parts = partsOf(model(g.e.k, g.e.v)).map(([geo, mat]) => { const im = new THREE.InstancedMesh(geo, mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = q !== 'low'; im.userData.noBatch = im.userData.noCull = true; B.root.add(im); return im; }); g.cap = cap; }
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), ig = new THREE.InstancedBufferGeometry().copy(quad), cells = new Float32Array(E.length * 2), cards = new THREE.InstancedMesh(ig, cardMat(A.T.texture), E.length), ac = new THREE.InstancedBufferAttribute(cells, 2); ig.setAttribute('aCell', ac); cards.frustumCulled = false; cards.count = 0; cards.castShadow = false; cards.receiveShadow = false; cards.userData.noBatch = cards.userData.noCull = true; B.root.add(cards);
  E.forEach(e => { const [w, h] = A.dims[e.j * CELL + e.v]; e.c = new THREE.Matrix4().compose(new V3(e.x, e.y, e.z), new THREE.Quaternion(), new V3(1, 1, 1)); e.w = w * 2 * e.s; e.h = h * e.s; });
  // shadows are drawn once, from simple shapes
  for (const k of KINDS) { const l = E.filter(e => e.k === k); if (!l.length) continue; const im = new THREE.InstancedMesh(LOWP[k](), new THREE.MeshBasicMaterial(), l.length); l.forEach((e, i) => im.setMatrixAt(i, e.m)); im.castShadow = true; im.frustumCulled = false; im.userData.noBatch = im.userData.noCull = true; im.layers.set(9); B.root.add(im); B.gfx.still(im); }
  for (const e of E) if (e.k !== 'bush') B.staticCol(D.cylinder(1.5 * e.s, 0.27 * e.s), e.x, e.y + 1.5 * e.s, e.z);
  // the size of a card is written into its matrix, so the vertex shader only has to turn it
  for (const e of E) { const t = e.c.elements; t[0] = e.w; t[5] = e.h; t[10] = e.w; }
  const at = new V3(1e9, 0, 0), dir = new V3(), was = new V3(), f = new V3(); let split = 0; const fill = cams => {
    const c = cams[0]; c.getWorldDirection(dir); if (cams.length === split && at.distanceToSquared(c.position) < 2.2 && dir.dot(was) > 0.992) return; split = cams.length; at.copy(c.position); was.copy(dir); for (const g of sets.values()) g.n = 0; let n = 0; const V = cams.map(k => { k.getWorldDirection(f); const l = Math.hypot(f.x, f.z) || 1; return [k.position.x, k.position.z, f.x / l, f.z / l, Math.abs(f.y) > 0.6 ? -1 : Math.cos(Math.min(3.1, k.fov * Math.PI / 360 * Math.max(1, k.aspect) + 0.42))]; });
    for (const e of E) { let d = 1e9, see = false; for (const [x, z, fx, fz, cs] of V) { const dx = e.x - x, dz = e.z - z, l = Math.hypot(dx, dz); if (l < d) d = l; if (l < 9 || (dx * fx + dz * fz) / l > cs) see = true; } if (!see || d > end || (e.k === 'bush' && d > 150)) continue; const g = sets.get(e.k + e.v); if (d < near * (e.k === 'bush' ? 0.7 : 1) && g.n < g.cap) { for (const im of g.parts) im.setMatrixAt(g.n, e.m); g.n++; } else { cards.setMatrixAt(n, e.c); cells[n * 2] = e.v; cells[n * 2 + 1] = e.j; n++; } }
    for (const g of sets.values()) for (const im of g.parts) { im.count = g.n; im.instanceMatrix.needsUpdate = true; } cards.count = n; cards.instanceMatrix.needsUpdate = true; ac.needsUpdate = true; };
  B.anim.push(() => { const cams = B.gfx._cams; fill(cams && cams.length ? cams : [B.gfx.camera]); }); return E;
}
// boulders, one mesh for every shape. L: [[x, y, z, size, flat?]]
export function rocks(B, L) {
  const r = mulberry(91), G = new Map(); for (const [x, y, z, s, flat] of L) { const v = Math.floor(r() * 5), id = v + (flat ? 'f' : ''); if (!G.has(id)) G.set(id, { v, flat, l: [] }); G.get(id).l.push(_m.clone().compose(_p.set(x, y, z), _q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)), _s.set(s, s * (0.8 + r() * 0.4), s))); if (s > 0.5) B.staticCol(D.ball(s * 0.72), x, y + s * 0.05, z); } for (const g of G.values()) { const m = realRock(g.v, 1, g.flat), im = new THREE.InstancedMesh(m.geometry, m.material, g.l.length); g.l.forEach((t, i) => im.setMatrixAt(i, t)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.userData.noBatch = im.userData.noCull = true; B.root.add(im); B.gfx.still(im); } }
void S; void C;
