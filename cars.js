// Cars (13.0). A body is one smooth skin worked out from a few curves: how high, how wide and how round the car is at every place along its
// length. Seams, windows, lamps and grilles are cut into the skin by the shader, so they stay sharp from close up.
// All heights are measured from the road; z runs from the tail (-) to the nose (+).
import { THREE, rbox, meld } from './gfx.js';
import { mergedMat } from './shade.js';
const V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, S = Math.sin, C = Math.cos, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const ROAD = -0.72;   // where the road is under the middle of a body that stands on its wheels
// a smooth line through points [z, value] that never overshoots
function curve(P) {
  const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0])); m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])); m.push(d[n - 2]);
  return z => { if (z <= P[0][0]) return P[0][1]; if (z >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (z > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (z - P[i][0]) / h, a = t * t, b = a * t; return P[i][1] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + t) + P[i + 1][1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a); };
}

/* ---------------- the models ---------------- */
// L: tail, nose; ax: rear and front axle; tr: half the track; r, tw: wheel; low, bel, top, wid: sill, shoulder, middle of the bonnet and boot, half width
// cab: foot of the windscreen, its upper edge, end of the roof, foot of the back window; hi: roof; w0, w1: half width at the shoulder and at the roof; post: door posts
// win: which side windows there are; nb: how blunt nose and tail are; lamp, tail: [from the middle, height, half width, half height, slant, kind]
const BASE = { tw: 0.235, nb: [3.6, 3.4], cap: [0.42, 0.36], open: false, rim: 0, doors: 4, seats: [[0.39, -0.10], [-0.39, -0.10], [0.39, -0.98], [-0.39, -0.98]], hip: 0.40, eng: 1650, vmax: 27, grip: 1.9 };
export const CARS = {
  sedan: { L: [-2.22, 2.20], ax: [-1.30, 1.36], tr: 0.795, r: 0.335,
    low: [[-2.22, 0.27], [-1.7, 0.22], [1.6, 0.20], [2.2, 0.21]], bel: [[-2.22, 0.93], [-1.5, 0.95], [-0.2, 0.92], [0.9, 0.885], [1.6, 0.82], [2.2, 0.70]], top: [[-2.22, 1.00], [-1.5, 1.03], [0.0, 1.0], [0.95, 0.985], [1.6, 0.91], [2.2, 0.76]], wid: [[-2.22, 0.84], [-1.3, 0.905], [0, 0.90], [1.3, 0.905], [2.2, 0.85]],
    cab: [1.00, 0.16, -0.82, -1.66], hi: 1.455, w0: 0.80, w1: 0.60, post: [-0.36], lamp: [0.62, 0.675, 0.185, 0.062, 0.16, 0], tail: [0.60, 0.84, 0.20, 0.062, -0.05, 0], grill: [0.34, 0.60, 0.085, 0], intake: [0.52, 0.335, 0.075] },
  sport: { L: [-2.14, 2.24], ax: [-1.27, 1.36], tr: 0.83, r: 0.345, tw: 0.27, open: true, doors: 2, nb: [3.0, 3.0], cap: [0.62, 0.42], rim: 1, seats: [[0.38, -0.34], [-0.38, -0.34]], hip: 0.31, eng: 2500, vmax: 37, grip: 2.3,
    low: [[-2.14, 0.26], [-1.7, 0.18], [1.6, 0.145], [2.24, 0.15]], bel: [[-2.14, 0.87], [-1.3, 0.91], [-0.4, 0.82], [0.8, 0.79], [1.4, 0.79], [2.24, 0.52]], top: [[-2.14, 0.93], [-1.2, 0.97], [-0.4, 0.86], [0.8, 0.83], [1.4, 0.76], [2.24, 0.54]], wid: [[-2.14, 0.86], [-1.27, 0.955], [-0.2, 0.89], [1.3, 0.945], [2.24, 0.80]],
    cab: [0.72, 0.20, -0.72, -1.02], hi: 1.20, w0: 0.76, w1: 0.62, post: [], lamp: [0.66, 0.56, 0.17, 0.045, 0.34, 1], tail: [0.56, 0.78, 0.26, 0.032, 0, 1], grill: [0.0, 0, 0, 9], intake: [0.62, 0.27, 0.10] },
  suv: { L: [-2.20, 2.22], ax: [-1.32, 1.38], tr: 0.82, r: 0.40, tw: 0.26, nb: [4.2, 4.4], cap: [0.34, 0.26], rim: 2, hip: 0.60, clad: 0.40, eng: 1900, vmax: 26,
    low: [[-2.2, 0.38], [-1.7, 0.30], [1.7, 0.28], [2.22, 0.31]], bel: [[-2.2, 1.10], [-1.0, 1.10], [0.8, 1.07], [1.6, 1.03], [2.22, 0.93]], top: [[-2.2, 1.12], [-1.0, 1.14], [0.8, 1.15], [1.6, 1.11], [2.22, 1.0]], wid: [[-2.2, 0.87], [-1.3, 0.935], [0, 0.925], [1.3, 0.935], [2.22, 0.89]],
    cab: [0.98, 0.42, -1.72, -2.08], hi: 1.80, w0: 0.83, w1: 0.68, post: [-0.30, -1.22], lamp: [0.62, 0.87, 0.18, 0.075, 0.05, 2], tail: [0.76, 1.00, 0.09, 0.17, 0, 2], grill: [0.42, 0.80, 0.115, 1], intake: [0.5, 0.45, 0.07] },
  classic: { L: [-2.42, 2.32], ax: [-1.38, 1.42], tr: 0.80, r: 0.35, tw: 0.21, open: true, doors: 2, nb: [3.8, 4.4], cap: [0.40, 0.30], rim: 3, white: true, seats: [[0.39, -0.22], [-0.39, -0.22], [0.39, -1.0], [-0.39, -1.0]], hip: 0.40, eng: 1500, vmax: 25, fin: 1,
    low: [[-2.42, 0.30], [-1.7, 0.24], [1.7, 0.23], [2.32, 0.27]], bel: [[-2.42, 1.03], [-1.9, 1.02], [-1.0, 0.92], [0.4, 0.89], [1.5, 0.92], [2.32, 0.84]], top: [[-2.42, 0.96], [-1.5, 0.98], [-0.6, 0.95], [0.6, 0.97], [1.5, 0.99], [2.32, 0.88]], wid: [[-2.42, 0.86], [-1.4, 0.94], [0, 0.93], [1.4, 0.945], [2.32, 0.90]],
    cab: [0.80, 0.42, -1.05, -1.40], hi: 1.36, w0: 0.80, w1: 0.70, post: [], lamp: [0.66, 0.74, 0.13, 0.13, 0, 3], tail: [0.80, 0.90, 0.06, 0.12, 0, 3], grill: [0.60, 0.50, 0.12, 2], intake: [0, 0, 0] },
  pickup: { L: [-2.42, 2.24], ax: [-1.42, 1.38], tr: 0.83, r: 0.41, tw: 0.27, nb: [4.4, 4.4], cap: [0.32, 0.18], rim: 2, bed: [-2.28, -0.86], hip: 0.62, clad: 0.40, seats: [[0.42, -0.04], [-0.42, -0.04], [0.42, -1.55], [-0.42, -1.55]], eng: 2100, vmax: 25, doors: 2,
    low: [[-2.42, 0.42], [-1.7, 0.33], [1.7, 0.31], [2.24, 0.34]], bel: [[-2.42, 1.10], [-0.8, 1.10], [0.8, 1.08], [1.6, 1.05], [2.24, 0.98]], top: [[-2.42, 1.11], [-0.8, 1.12], [0.8, 1.16], [1.6, 1.13], [2.24, 1.04]], wid: [[-2.42, 0.90], [-1.4, 0.94], [0, 0.92], [1.38, 0.94], [2.24, 0.90]],
    cab: [1.00, 0.46, -0.52, -0.74], hi: 1.80, w0: 0.83, w1: 0.69, post: [], lamp: [0.65, 0.88, 0.15, 0.09, 0, 2], tail: [0.80, 0.90, 0.065, 0.15, 0, 2], grill: [0.46, 0.80, 0.14, 1], intake: [0.5, 0.45, 0.06] },
  van: { L: [-2.45, 2.12], ax: [-1.45, 1.42], tr: 0.80, r: 0.34, tw: 0.22, nb: [5.0, 4.4], cap: [0.24, 0.34], hip: 0.66, seats: [[0.42, 0.62], [-0.42, 0.62], [0.42, -0.42], [-0.42, -0.42], [0.42, -1.42], [-0.42, -1.42]], eng: 1700, vmax: 23,
    low: [[-2.45, 0.30], [-1.7, 0.25], [1.7, 0.24], [2.12, 0.27]], bel: [[-2.45, 1.10], [0.0, 1.10], [1.2, 1.07], [1.7, 1.00], [2.12, 0.84]], top: [[-2.45, 1.11], [0, 1.12], [1.2, 1.14], [1.7, 1.05], [2.12, 0.90]], wid: [[-2.45, 0.88], [-1.4, 0.92], [0, 0.92], [1.4, 0.91], [2.12, 0.85]],
    cab: [1.72, 0.98, -2.24, -2.38], hi: 2.02, w0: 0.85, w1: 0.76, post: [0.22, -0.78, -1.62], lamp: [0.63, 0.80, 0.14, 0.085, 0.1, 0], tail: [0.80, 1.00, 0.05, 0.19, 0, 2], grill: [0.32, 0.66, 0.05, 0], intake: [0.5, 0.40, 0.06] },
  boxy: { L: [-2.10, 2.02], ax: [-1.18, 1.26], tr: 0.74, r: 0.30, tw: 0.20, nb: [6.5, 6.5], cap: [0.16, 0.16], rim: 4, eng: 1500, vmax: 26, grip: 1.6,
    low: [[-2.1, 0.25], [-1.6, 0.19], [1.5, 0.18], [2.02, 0.20]], bel: [[-2.1, 0.90], [-1.2, 0.90], [0.7, 0.88], [1.4, 0.86], [2.02, 0.82]], top: [[-2.1, 0.94], [-1.2, 0.95], [0.7, 0.95], [1.4, 0.92], [2.02, 0.86]], wid: [[-2.1, 0.81], [-1.2, 0.845], [0, 0.85], [1.2, 0.845], [2.02, 0.82]],
    cab: [0.86, 0.36, -0.92, -1.36], hi: 1.47, w0: 0.76, w1: 0.62, post: [-0.30], lamp: [0.58, 0.66, 0.155, 0.085, 0, 4], tail: [0.58, 0.72, 0.17, 0.085, 0, 4], grill: [0.40, 0.66, 0.085, 3], intake: [0, 0, 0] }
};
for (const k in CARS) { const m = CARS[k] = Object.assign({ id: k }, BASE, CARS[k]); for (const c of ['low', 'bel', 'top', 'wid']) m[c + 'F'] = curve(m[c]); }
export const CARK = Object.keys(CARS);
export const PAINTS = ['#b3161f', '#1f4fa8', '#e9ecef', '#14171c', '#8d949c', '#e0a713', '#1d6f5a', '#5b2a86', '#d9632a', '#c9b48a', '#6fb7d6', '#e88aa6'];

/* ---------------- the skin ---------------- */
// one half ring of points at z: from the middle of the floor round the side to the middle of the top. k: how much the end is already closed
const RING = [4, 6, 13, 7, 10];
function section(m, z, kx, ky) {
  const W = m.widF(z), yb = m.lowF(z), ys = m.belF(z), yt = m.topF(z), yc = mix(yb, ys, 0.52), P = [], ws = W - (m.fin ? 0.02 : 0.045), ym = mix(yb, ys, 0.62), put = (x, y, t) => P.push([x * kx, yc + (y - yc) * ky, t]);
  for (let i = 0; i < RING[0]; i++) put((W - 0.16) * i / RING[0], yb, 0);
  for (let i = 0; i <= RING[1]; i++) { const a = i / RING[1] * H; put(W - 0.16 + S(a) * 0.13, yb + (1 - C(a)) * 0.13, 0.1); }
  // the side: a soft belly, a crease below the shoulder
  for (let i = 1; i <= RING[2]; i++) { const u = i / RING[2], y = mix(yb + 0.13, ys - 0.055, u), q = (y - ym) / (ys - ym), lo = (ym - y) / (ym - yb); const x = y > ym ? mix(W, ws, Math.pow(q, 1.7)) : W - 0.045 * lo * lo; const cr = Math.exp(-(((y - (ys - 0.15)) / 0.028) ** 2)) * 0.010, ho = m.flat ? 0 : 0.017 * Math.exp(-(((y - mix(yb, ys, 0.42)) / 0.11) ** 2)) * sm(m.ax[0] + 0.30, m.ax[0] + 0.75, z) * sm(m.ax[1] - 0.30, m.ax[1] - 0.75, z); put(x + cr - ho, y, 0.2 + 0.2 * u); }
  const R = 0.06, x0 = ws - 0.004, ca = Math.atan2(yt - ys, x0) * 0.9; for (let i = 1; i <= RING[3]; i++) { const a = i / RING[3] * (H - ca); put(x0 - R + C(a) * R, ys - 0.055 + S(a) * R, 0.45); }
  const L0 = P[P.length - 1], xe = L0[0] / kx, ye = yc + (P[P.length - 1][1] - yc) / ky; for (let i = 1; i <= RING[4]; i++) { const u = i / RING[4], x = xe * (1 - u); put(x, yt - (yt - ye) * Math.pow(1 - u, 2.2), 0.5 + 0.5 * u); }
  return P;
}
// wheel arches push the metal out a little
const flare = (m, x, y, z) => { if (x < 0.5) return x; for (const a of m.ax) { const d = Math.hypot(z - a, y - m.r), k = d - (m.r + 0.05); if (k > -0.09 && k < 0.24) x += 0.026 * Math.exp(-((Math.max(0, k) / 0.075) ** 2)); } return x; };
function stations(m, n = 62) {
  const [a, b] = m.L, [ca, cb] = m.cap, Z = [], q = 11; for (let i = 0; i <= q; i++) { const t = i / q * H, e = 2 / m.nb[1]; Z.push([a + ca - ca * Math.pow(C(t), e), Math.pow(S(t), e)]); }
  for (let i = 1; i < n; i++) Z.push([mix(a + ca, b - cb, i / n), 1]); for (let i = q; i >= 0; i--) { const t = i / q * H, e = 2 / m.nb[0]; Z.push([b - cb + cb * Math.pow(C(t), e), Math.pow(S(t), e)]); } return Z;
}
// a grid of points becomes a smooth surface: rows × cols, `wrap` false; the light normals come from the neighbours
function sheet(rows, extra) {
  const n = rows.length, k = rows[0].length, P = new Float32Array(n * k * 3), N = new Float32Array(n * k * 3), T = new Float32Array(n * k * 2), I = []; rows.forEach((r, i) => r.forEach((p, j) => { const o = i * k + j; P.set([p[0], p[1], p[2]], o * 3); T[o * 2] = p[3] || 0; T[o * 2 + 1] = p[4] || 0; }));
  const g = (i, j, o) => o.fromArray(P, (cl(i, 0, n - 1) * k + cl(j, 0, k - 1)) * 3), a = new V3(), b = new V3(), c = new V3(), d = new V3();
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { let s = 1; do { g(i - s, j, a); g(i + s, j, b); } while (a.distanceToSquared(b) < 1e-8 && ++s < 5); let q = 1; do { g(i, j - q, c); g(i, j + q, d); } while (c.distanceToSquared(d) < 1e-8 && ++q < 5); b.sub(a); d.sub(c); b.cross(d).normalize(); N.set([b.x, b.y, b.z], (i * k + j) * 3); }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < k - 1; j++) { const u = i * k + j; I.push(u, u + k, u + 1, u + 1, u + k, u + k + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('aT', new THREE.BufferAttribute(T, 2)); G.setIndex(I); return G;
}
function skin(m, far) {
  const Z = stations(m, far ? 18 : 62), rows = Z.map(([z, k]) => { const kx = Math.max(0.001, k), h = section(m, z, kx, Math.max(0.001, k)); let L = h.map(([x, y, t]) => [flare(m, x, y, z), y, z, t, 0]); if (far) L = L.filter((_, i) => i % 3 === 0 || i === h.length - 1); if (m.fin) for (const p of L) { const f = sm(-1.3, -2.3, z) * sm(0.55, 0.80, p[0]) * sm(0.8, 0.95, p[1]); p[1] += f * 0.13; } return [...L.slice(1).reverse().map(p => [-p[0], p[1], p[2], p[3], 0]), ...L].reverse(); });
  // from the right side over the top to the left one: the ring starts and ends below
  return sheet(rows.map(r => { const n = (r.length + 1) / 2, a = r.slice(0, n - 1), b = r.slice(n - 1); void a; void b; return r; }));
}
// the cabin: windows, posts and roof
function cabin(m, far) {
  const [z0, z1, z2, z3] = m.cab, rows = [], q = far ? 5 : 15, Z = []; for (let i = 0; i <= q; i++) Z.push(mix(z3, z2, i / q)); for (let i = 1; i < q; i++) Z.push(mix(z2, z1, i / q)); for (let i = 0; i <= q; i++) Z.push(mix(z1, z0, i / q));
  for (const z of Z) {
    const yt = m.topF(z), ys = m.belF(z) - 0.03, back = cl((z - z3) / (z2 - z3)), front = cl((z0 - z) / (z0 - z1)), rise = z < z2 ? S(back * H) ** 0.92 : z > z1 ? Math.pow(S(front * H), 0.86) : 1, mid = z >= z2 && z <= z1 ? 0.022 * S((z - z2) / (z1 - z2) * PI) : 0, foot = Math.max(ys + 0.012, yt - 0.02), hi = foot + (m.hi - foot) * rise + mid;
    const X = y => mix(m.w0, m.w1, cl((y - ys) / (m.hi - ys), 0, 1.1)) * mix(1, 0.94, sm(0.6, 0, z > z1 ? front : 1)) , R = Math.min(0.10, (hi - ys) * 0.5), ye = hi - R * 0.85, half = [], a = far ? 3 : 9, b = far ? 2 : 5, c = far ? 3 : 10; for (let i = 0; i <= a; i++) { const y = mix(ys, ye, i / a); half.push([X(y), y, z, i / a * 0.4, 1]); }
    const x0 = X(ye); for (let i = 1; i <= b; i++) { const t = i / b * H * 0.92; half.push([x0 - R + C(t) * R, ye + S(t) * R * 0.85, z, 0.4 + 0.15 * i / b, (x0 - R + C(t) * R) / x0]); } const e = half[half.length - 1]; for (let i = 1; i <= c; i++) { const u = i / c, x = e[0] * (1 - u); half.push([x, hi + 0.035 * rise - (hi + 0.035 * rise - e[1]) * Math.pow(1 - u, 2), z, 0.55 + 0.45 * u, x / x0]); }
    rows.push([...half.slice(0, -1).map(p => [-p[0], p[1], p[2], p[3], p[4]]), ...half.slice().reverse()]);
  } return sheet(rows);
}

/* ---------------- what the shader cuts into it ---------------- */
const V4 = (...a) => new THREE.Vector4(...a), LINE = `
  float cBox( vec2 p, vec2 b, float r ) { vec2 q = abs( p ) - b + r; return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r; }
  float cSeg( vec2 p, vec2 a, vec2 b ) { vec2 q = p - a, e = b - a; return length( q - e * clamp( dot( q, e ) / dot( e, e ), 0.0, 1.0 ) ); }
  float cH( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float cGap( float d, float w ) { float f = fwidth( d ) + 0.0004; return ( 1.0 - smoothstep( w - f, w + f, abs( d ) ) ) * clamp( w * 2.2 / f, 0.0, 1.0 ); }
  float cIn( float d ) { float f = fwidth( d ) + 0.0004; return 1.0 - smoothstep( - f, f, d ); }
`, BODY = `
  uniform vec4 uL, uA, uCab, uLp, uLp2, uTl, uTl2, uGr, uIn, uDr; uniform vec3 uDeco, uLit; uniform vec3 uC2; varying vec3 vO; varying vec2 vT; varying vec3 vRn;
  float cNight, cGloss; vec3 cEm;
  ${LINE}
  // colour, roughness and glow of the painted metal at this place
  void carBody( inout vec3 col, inout float ro, inout float me, inout float cc ) {
    float x = abs( vO.x ), y = vO.y, z = vO.z, top = smoothstep( 0.44, 0.5, vT.x ), side = 1.0 - top; vec3 dark = vec3( 0.012, 0.013, 0.016 ); cEm = vec3( 0.0 );
    vec2 wR = vec2( z - uA.x, y - uA.z ), wF = vec2( z - uA.y, y - uA.z ); float dw = min( length( wR ), length( wF ) ); if ( x > 0.45 && dw < uA.w ) discard;
    #ifdef CAR_OPEN
      if ( top > 0.5 && x < uDr.w && z < uCab.x - 0.06 && z > uCab.w + 0.02 ) discard;
    #else
      if ( top > 0.5 && x < uDr.w && z < uCab.x - 0.10 && z > uCab.w + 0.10 ) discard;
    #endif
    #ifdef CAR_BED
      if ( top > 0.5 && x < uDr.w - 0.03 && z > uBed.x && z < uBed.y ) discard;
    #endif
    // colours of taxis, police cars and two-tone classics
    if ( uDeco.x > 0.5 ) {
      if ( uDeco.x < 1.5 ) { float b = cBox( vec2( z, y - uDeco.y ), vec2( 1.35, 0.055 ), 0.0 ); vec2 q = floor( vec2( z, y - uDeco.y + 0.055 ) / 0.055 ); if ( b < 0.0 && side > 0.5 ) col = mod( q.x + q.y, 2.0 ) < 0.5 ? vec3( 0.02 ) : vec3( 0.85 ); }
      else if ( uDeco.x < 2.5 ) { float d = step( uDr.y - 0.72 * uDr.z, z ) * step( z, uDr.x ); if ( side > 0.5 && d > 0.5 ) col = vec3( 0.80 ); if ( side > 0.5 && abs( y - uDeco.y ) < 0.05 ) col = vec3( 0.015, 0.09, 0.42 ); if ( top > 0.5 && z > uCab.x - 0.1 ) col = vec3( 0.80 ); }
      else if ( uDeco.x < 3.5 ) { float s = abs( x - 0.17 ); if ( top > 0.5 && s < 0.10 ) col = mix( col, uC2, cIn( s - 0.095 ) ); }
      else { float d = y - ( uDeco.y + 0.05 * sin( z * 1.1 + 0.6 ) ); if ( side > 0.5 && d < 0.0 ) col = uC2; if ( side > 0.5 && abs( d ) < 0.014 ) { col = vec3( 0.75 ); me = 1.0; ro = 0.12; } }
    }
    float clad = uDeco.z; if ( clad > 0.01 && ( y < clad || ( x > 0.45 && dw < uA.w + 0.055 && y < clad + 0.62 ) ) ) { col = vec3( 0.022 ); ro = 0.72; cc = 0.0; me = 0.0; } else if ( y < uL.z + 0.055 ) { col = vec3( 0.018 ); ro = 0.6; cc = 0.0; me = 0.0; }
    // the nose: along the front and round the corner
    float q = x + max( 0.0, ( uL.y - 0.16 ) - z ) * 0.92, f = step( uL.y - 0.62, z );
    if ( f > 0.5 ) {
      float g = cBox( vec2( x, y - uGr.y ), vec2( uGr.x, uGr.z ), uGr.w > 1.5 && uGr.w < 2.5 ? uGr.z * 0.7 : 0.03 ); if ( uGr.x > 0.01 && vRn.z > 0.35 ) { float bar = uGr.w < 0.5 ? smoothstep( 0.35, 0.5, abs( fract( y * 42.0 ) - 0.5 ) * 2.0 ) : uGr.w < 1.5 ? smoothstep( 0.55, 0.7, abs( fract( x * 9.0 ) - 0.5 ) * 2.0 ) : uGr.w < 2.5 ? max( smoothstep( 0.6, 0.75, abs( fract( x * 16.0 ) - 0.5 ) * 2.0 ), smoothstep( 0.6, 0.75, abs( fract( y * 16.0 ) - 0.5 ) * 2.0 ) ) : smoothstep( 0.45, 0.6, abs( fract( y * 30.0 ) - 0.5 ) * 2.0 );
        float a = cIn( g ), rim = cIn( abs( g ) - 0.009 ) * step( uGr.w, 2.5 ); vec3 gc = mix( dark, uGr.w > 0.5 && uGr.w < 2.5 ? vec3( 0.55 ) : vec3( 0.035 ), bar ); col = mix( col, gc, a ); ro = mix( ro, 0.3, a ); me = mix( me, uGr.w > 0.5 && uGr.w < 2.5 ? 0.9 * bar : 0.0, a ); cc *= 1.0 - a; col = mix( col, vec3( 0.68 ), rim ); me = mix( me, 1.0, rim ); ro = mix( ro, 0.12, rim ); }
      float i = cBox( vec2( x, y - uIn.y ), vec2( uIn.x, uIn.z ), 0.035 ); if ( uIn.x > 0.01 && vRn.z > 0.25 ) { float a = cIn( i ); vec2 h = vec2( x * 34.0, y * 34.0 ); h.x += 0.5 * mod( floor( h.y ), 2.0 ); float hc = smoothstep( 0.28, 0.36, length( fract( h ) - 0.5 ) ); col = mix( col, mix( dark, vec3( 0.05 ), hc ), a ); ro = mix( ro, 0.55, a ); cc *= 1.0 - a; me *= 1.0 - a; }
      // the bonnet's edge
      if ( vRn.y > 0.5 && z < uL.y - 0.02 ) { float b = cBox( vec2( x, z - ( uCab.x + uL.y - 0.20 ) * 0.5 ), vec2( uDr.w - 0.015, ( uL.y - 0.20 - uCab.x ) * 0.5 ), 0.10 ); col *= 1.0 - 0.9 * cGap( b, 0.004 ); }
      vec2 p = vec2( q - uLp.x, y - uLp.y ); p.y -= p.x * uLp2.x; float round_ = step( 2.5, uLp2.y ) * step( uLp2.y, 3.5 ), l = round_ > 0.5 ? length( vec2( x - uLp.x, y - uLp.y ) ) - uLp.z : cBox( p, uLp.zw, min( uLp.w * 0.8, uLp2.y > 3.5 ? 0.012 : 0.05 ) ), a = cIn( l );
      if ( a > 0.0 && z > uL.y - 0.60 ) {
        vec3 lc = vec3( 0.045, 0.05, 0.056 ); float em = 0.0; if ( round_ > 0.5 ) { float r = length( vec2( x - uLp.x, y - uLp.y ) ) / uLp.z; vec2 v = vec2( x, y ) * 60.0; lc = mix( vec3( 0.50, 0.52, 0.54 ), vec3( 0.86, 0.88, 0.90 ), 0.5 + 0.5 * sin( v.x ) ) * ( 1.0 - 0.45 * r ); em = 1.0 - smoothstep( 0.2, 0.86, r ); if ( r > 0.84 ) { lc = vec3( 0.75 ); } }
        else if ( uLp2.y > 3.5 ) { float v = 0.5 + 0.5 * sin( x * 220.0 ); lc = mix( vec3( 0.50, 0.52, 0.54 ), vec3( 0.80, 0.82, 0.84 ), v ); em = 0.8; if ( p.x > uLp.z * 0.62 ) { lc = vec3( 0.75, 0.28, 0.03 ); em = 0.0; } }
        else { vec2 c1 = p - vec2( - uLp.z * 0.42, 0.0 ), c2 = p - vec2( uLp.z * 0.18, 0.0 ); float rr = min( uLp.w * 0.72, 0.05 ), k = min( length( c1 ), length( c2 ) ); lc = mix( lc, vec3( 0.62 ), cIn( abs( k - rr ) - 0.004 ) ); em = 1.0 - smoothstep( rr * 0.45, rr * 0.9, k ); float dr = uLp2.y > 1.5 ? abs( l + 0.014 ) - 0.006 : max( abs( l + 0.012 ) - 0.0055, p.y + uLp.w * 0.10 ); float D = cIn( dr ); cEm += vec3( 1.0, 0.98, 0.92 ) * D * a * 2.2; lc = mix( lc, vec3( 0.9 ), D ); }
        col = mix( col, lc, a ); ro = mix( ro, 0.12, a ); me = mix( me, 0.2, a ); cc = mix( cc, 1.0, a ); cEm += vec3( 1.0, 0.94, 0.80 ) * em * a * ( 0.25 + uLit.x * 5.0 ); col *= 1.0 - 0.8 * cGap( l, 0.004 );
      }
    }
    // the tail
    q = x + max( 0.0, z - ( uL.x + 0.16 ) ) * 0.92; if ( z < uL.x + 0.62 ) {
      vec2 p = vec2( q - uTl.x, y - uTl.y ); p.y -= p.x * uTl2.x; float l = cBox( p, uTl.zw, min( min( uTl.z, uTl.w ) * 0.8, uTl2.y > 3.5 ? 0.012 : 0.05 ) ), a = cIn( l ), tl = step( 0.75, vRn.y );
      if ( uTl2.y > 0.5 && uTl2.y < 1.5 ) { float bar = cBox( vec2( x, y - uTl.y ), vec2( uTl.x + uTl.z, 0.012 ), 0.01 ); a = max( a, cIn( bar ) * step( z, uL.x + 0.3 ) ); }
      if ( a > 0.0 && tl < 0.6 ) { vec3 rc = vec3( 0.30, 0.006, 0.008 ); float seg = 0.5 + 0.5 * sin( ( uTl2.y > 1.5 ? y : x ) * 160.0 ); rc *= 0.7 + 0.5 * seg; float sg = uTl2.y > 3.5 ? step( uTl.z * 0.35, p.x ) : step( uTl.w * 0.45, - p.y ) * step( 1.5, uTl2.y ); rc = mix( rc, vec3( 0.60, 0.20, 0.03 ), sg ); col = mix( col, rc, a ); ro = mix( ro, 0.14, a ); me *= 1.0 - a; cc = mix( cc, 1.0, a ); float g = uTl2.y < 1.5 ? cIn( abs( l + 0.02 ) - 0.009 ) : 0.8; cEm += vec3( 1.0, 0.03, 0.02 ) * a * ( 1.0 - sg ) * g * ( 0.25 + uLit.y * 2.6 ); col *= 1.0 - 0.8 * cGap( l, 0.004 ); }
      if ( vRn.y > 0.5 && z > uL.x + 0.05 ) { float b = cBox( vec2( x, z - ( uCab.w + uL.x + 0.10 ) * 0.5 ), vec2( uDr.w - 0.02, ( uCab.w - uL.x - 0.10 ) * 0.5 ), 0.08 ); if ( uCab.w - uL.x > 0.35 ) col *= 1.0 - 0.9 * cGap( b, 0.004 ); }
      float pl = cBox( vec2( x, y - uIn.w ), vec2( 0.30, 0.085 ), 0.02 ); if ( vRn.z < - 0.4 && uIn.w > 0.0 ) col *= mix( 1.0, 0.55, cIn( pl ) );
    }
    // doors, sills, bumpers and the little flap for the petrol
    if ( side > 0.5 ) {
      float yb = uL.z + 0.10, d = 1e3; float zF = uDr.x + ( y - 0.6 ) * 0.10, zB = uDr.y; d = min( d, cSeg( vec2( z, y ), vec2( uDr.x + ( yb - 0.6 ) * 0.10, yb ), vec2( uDr.x + 0.04, 1.3 ) ) ); d = min( d, cSeg( vec2( z, y ), vec2( zB, yb ), vec2( zB, 1.4 ) ) ); d = min( d, cSeg( vec2( z, y ), vec2( uDr.x - 0.05, yb ), vec2( uDr.z > 0.5 ? max( uDr.y - 0.62, uA.x + uA.w + 0.02 ) : zB, yb ) ) );
      if ( uDr.z > 0.5 ) { float e = length( wR ) - ( uA.w + 0.055 ); float rz = uDr.y - 0.86; d = min( d, y < uA.z + 0.30 ? ( z < uDr.y - 0.2 ? abs( e ) + step( y, yb ) : 1e3 ) : cSeg( vec2( z, y ), vec2( uA.x + sqrt( max( 0.0, ( uA.w + 0.055 ) * ( uA.w + 0.055 ) - 0.09 ) ), uA.z + 0.30 ), vec2( max( rz, uA.x + 0.12 ), 1.4 ) ) ); }
      col *= 1.0 - 0.92 * cGap( d, 0.0038 ); float b1 = z - ( uA.y + uA.w + 0.03 ), b2 = z - ( uA.x - uA.w - 0.03 ); if ( y < uL.w - 0.12 ) { col *= 1.0 - 0.85 * cGap( b1, 0.0034 ); col *= 1.0 - 0.85 * cGap( b2, 0.0034 ); }
      if ( vO.x < 0.0 ) col *= 1.0 - 0.8 * cGap( cBox( vec2( z - ( uA.x + 0.06 ), y - ( uL.w - 0.10 ) ), vec2( 0.075 ), 0.03 ), 0.003 );
    }
    // dust along the bottom, shade round the wheels
    float du = smoothstep( uL.z + 0.42, uL.z, y ) * ( 0.35 + 0.3 * cH( floor( vO.zy * 90.0 ) ) ) * side; col = mix( col, vec3( 0.16, 0.13, 0.10 ), du * 0.22 ); cc *= 1.0 - du * 0.5; if ( x > 0.45 ) col *= mix( 0.45, 1.0, smoothstep( uA.w, uA.w + 0.03, dw ) );
  }
`, CAB = `
  uniform vec4 uCab, uPst; uniform vec4 uWin; uniform vec3 uRoof; varying vec3 vO; varying vec2 vT; ${LINE}
  // > 0: glass. x: how far inside, y: 1 for the black edge
  vec2 carGlass() {
    float y = vO.y, z = vO.z, d = 1e3;
    if ( vT.x < 0.44 ) { // side windows: between the lines of the two slanting posts
      float yo = uWin.x + 0.035, y1 = uWin.y - 0.10, k = ( y - yo ) / ( y1 - yo ), za = mix( uCab.x - 0.20, uCab.y - 0.05, k ), zb = mix( uCab.w + uWin.w, uCab.z + 0.10, k ); d = max( max( z - za, zb - z ) * 0.92, max( yo - y, y - y1 ) ); d = d + 0.0; vec4 P = abs( vec4( z ) - uPst ); float p = min( min( P.x, P.y ), min( P.z, P.w ) ); d = max( d, 0.032 - p ); return vec2( - d, 1.0 ); }
    float w = vT.y; if ( z > uCab.y ) d = max( ( w - 0.925 ) * 0.8, max( uCab.y + 0.035 - z, z - uCab.x + 0.015 ) ); else if ( z < uCab.z && uWin.z > 0.5 ) d = max( ( w - 0.90 ) * 0.8, max( z - uCab.z + 0.03, uCab.w + 0.02 - z ) ); return vec2( - d, 0.0 );
  }
`;
const inject = (mat, key, vs, fs) => { mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, mat.userData.u); vs(sh); fs(sh); }; mat.customProgramCacheKey = () => key; return mat; };
const vsAll = sh => { sh.vertexShader = 'attribute vec2 aT; varying vec3 vO; varying vec2 vT; varying vec3 vRn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position; vT = aT; vRn = normal;'); };

/* ---------------- parts that all cars share ---------------- */
const CACHE = new Map(), once = (k, f) => { let v = CACHE.get(k); if (!v) CACHE.set(k, v = f()); return v; };
const std = (c, r, me = 0, o = {}) => once('m' + c + r + me + JSON.stringify(o), () => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: me }, o)));
const DARK = () => std('#15171b', 0.7), TRIM = () => std('#1b1d22', 0.35), CHROME = () => std('#d6dade', 0.12, 1), FABRIC = c => std(c, 0.85);
const lathe = (P, n) => new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), n);
// tyre and rim, seen from outside along +x
function wheelGeo(m) {
  return once('w' + m.r + m.tw + m.rim + !!m.white, () => {
    const r = m.r, w = m.tw / 2, ri = r * (m.rim === 4 ? 0.60 : 0.70), k = [], g = []; for (const [x, y] of [[-0.75, 0.70], [-0.96, 0.76], [-1, 0.86], [-0.93, 0.95], [-0.78, 0.99], [-0.4, 1], [0, 1.002], [0.4, 1], [0.78, 0.99], [0.93, 0.95], [1, 0.86], [0.96, 0.76], [0.75, 0.70]]) k.push([y < 0.72 ? ri : r * y, x * w]);
    const ty = lathe(k, 40).rotateZ(-H); g.push([ty, 0]); if (m.white) g.push([new THREE.RingGeometry(r * 0.77, r * 0.87, 40).rotateY(H).translate(w * 0.985, 0, 0), 4]);
    g.push([lathe([[ri * 0.985, -w * 0.7], [ri * 0.94, -w * 0.5], [ri * 0.92, w * 0.35], [ri * 1.0, w * 0.76], [ri * 1.03, w * 0.80], [ri * 1.02, w * 0.70]], 40).rotateZ(-H), 1]);
    g.push([new THREE.CylinderGeometry(ri * 0.72, ri * 0.72, 0.02, 32).rotateZ(H).translate(-w * 0.1, 0, 0), 2]); g.push([new THREE.BoxGeometry(0.05, ri * 0.55, ri * 0.30).translate(-w * 0.1, ri * 0.45, -ri * 0.42).rotateX(0.2), 3]);
    // spokes: [how many, width at the hub, width outside, depth of the dish]
    const sp = [[5, 0.17, 0.11, 0.20], [10, 0.085, 0.045, 0.10], [6, 0.20, 0.16, 0.05], [0, 0, 0, 0], [8, 0.13, 0.05, 0.0]][m.rim], hub = w * 0.62; if (m.rim === 3) { g.push([lathe([[ri * 0.97, w * 0.72], [ri * 0.80, w * 0.66], [ri * 0.70, w * 0.70], [ri * 0.42, w * 0.80], [ri * 0.34, w * 0.92], [ri * 0.16, w * 1.0], [0.001, w * 1.02]], 40).rotateZ(-H), 1]); }
    for (let i = 0; i < sp[0]; i++) { const L = ri * 0.99, s = new THREE.Shape(), a = sp[1] * ri, b = sp[2] * ri; s.moveTo(-a, ri * 0.10); s.lineTo(a, ri * 0.10); s.quadraticCurveTo(b * 1.05, L * 0.55, b, L); s.lineTo(-b, L); s.quadraticCurveTo(-b * 1.05, L * 0.55, -a, ri * 0.10); const e = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 2, curveSegments: 6 }), P = e.attributes.position; for (let v = 0; v < P.count; v++) { const q = P.getY(v) / L; P.setZ(v, P.getZ(v) + sp[3] * ri * (q * q - 1) * -0.55 - 0.02); } e.rotateY(H).rotateX(i / sp[0] * PI * 2).translate(hub * 0.72, 0, 0); e.computeVertexNormals(); g.push([e, 1]); }
    if (m.rim !== 3) { g.push([new THREE.CylinderGeometry(ri * 0.20, ri * 0.24, 0.05, 20).rotateZ(-H).translate(hub * 0.72, 0, 0), 1]); g.push([new THREE.CylinderGeometry(ri * 0.13, ri * 0.13, 0.06, 18).rotateZ(-H).translate(hub * 0.72 + 0.008, 0, 0), 5]); }
    return g;
  });
}
const RIMC = ['#c9ced4', '#2a2d33', '#aab0b7', '#dfe3e7', '#d5d9dd'];
function wheel(m, side) {
  const g = new THREE.Group(), M = [std('#16171a', 0.88), std(RIMC[m.rim], m.rim === 1 ? 0.35 : 0.22, 0.95), std('#5d6167', 0.45, 0.9), std(m.rim === 1 ? '#c9141c' : '#3a3d42', 0.4, 0.2), std('#e9e6dc', 0.7), std('#17191d', 0.25, 0.3)]; for (const [q, k] of wheelGeo(m)) { const e = new THREE.Mesh(q, M[k]); e.castShadow = k === 0; e.receiveShadow = true; g.add(e); } if (side < 0) g.rotation.y = PI; return g;
}
let PLATE = 0; const plateTex = () => { const c = document.createElement('canvas'), n = PLATE++; c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1b4db3'; g.fillRect(0, 0, 26, 64); g.strokeStyle = '#1a1a1a'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 60); g.fillStyle = '#16171a'; g.font = '700 38px "DIN Condensed","Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(['34', '06', '35', '07', '61', '48'][n * 7 % 6] + ' PYT ' + (100 + n * 137 % 899), 140, 35); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

let DIAL = null; const dials = () => { if (DIAL) return DIAL; const c = document.createElement('canvas'); c.width = 512; c.height = 168; const g = c.getContext('2d'); g.fillStyle = '#07090d'; g.fillRect(0, 0, 512, 168); for (const [x, r, n, red] of [[120, 72, 8, 6.4], [392, 72, 10, 99]]) { g.lineWidth = 3; g.strokeStyle = '#3c4654'; g.beginPath(); g.arc(x, 84, r + 5, 0, 7); g.stroke(); for (let i = 0; i <= n; i++) { const a = Math.PI * (0.78 + 1.44 * i / n); g.strokeStyle = i >= red ? '#ff4a3a' : '#e8edf4'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + Math.cos(a) * (r - 14), 84 + Math.sin(a) * (r - 14)); g.lineTo(x + Math.cos(a) * r, 84 + Math.sin(a) * r); g.stroke(); } g.fillStyle = '#c9d2dd'; g.beginPath(); g.arc(x, 84, 7, 0, 7); g.fill(); } g.fillStyle = '#7fd0ff'; g.font = '700 30px Arial'; g.textAlign = 'center'; g.fillText('P  13°', 256, 78); g.fillStyle = '#7be08a'; g.fillRect(214, 104, 60, 8); g.fillStyle = '#2c3440'; g.fillRect(274, 104, 24, 8); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (DIAL = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.7, roughness: 0.3 })); };
// everything that is neither paint nor glass: seats, dashboard, arches, mirrors, handles, bumpers, the bed. Melted into three meshes and kept
// for the next car that looks the same
const MELT = new Map();
function bits(kind, m, o, color) {
  const leather = o.seat || (m.fin ? '#e9e0cf' : kind === 'sport' ? '#8c2b22' : '#2b2d33'), key = kind + leather + color; let K = MELT.get(key); if (K) return K;
  const B = new THREE.Group(), fine = new THREE.Group(), [z0, z1, z2, z3] = m.cab, zb = m.post[0] ?? (m.doors > 2 ? -0.3 : z2 + (m.open ? 0.12 : 0.02)), wIn = m.w0 - 0.015;
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, to = B) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); to.add(q); return q; };
  /* inside */
  const SE = FABRIC(leather), FL = 0.24 + (m.clad ? 0.12 : 0) + (kind === 'van' ? 0.12 : 0), zE = m.bed ? m.cab[3] + 0.06 : z3 - 0.02, belt = m.belF(0);
  add(new THREE.BoxGeometry(wIn * 2, 0.04, z0 - zE + 0.35), std('#17181b', 0.95), 0, FL, (z0 + zE) / 2 + 0.15); for (const s of [-1, 1]) { { const ze = Math.max(zE, m.ax[0] + m.r + 0.08), yq = m.r * 2 + 0.10, pm = FABRIC(m.fin ? leather : '#24262b'); add(new THREE.BoxGeometry(0.05, belt - FL - 0.06, z0 - ze - 0.02), pm, s * (wIn + 0.005), (belt + FL) / 2 + 0.01, (z0 + ze) / 2); if (ze > zE + 0.05 && yq < belt - 0.04) add(new THREE.BoxGeometry(0.05, belt - yq, ze - zE), pm, s * (wIn + 0.005), (belt + yq) / 2 - 0.02, (ze + zE) / 2); } if (m.open) add(rbox(0.09, 0.035, z0 - zE - 0.05, 0.015), m.fin ? SE : TRIM(), s * (wIn - 0.01), belt + 0.015, (z0 + zE) / 2, 0, 0, 0, fine); } add(new THREE.BoxGeometry(wIn * 2, belt - FL, 0.05), FABRIC('#24262b'), 0, (belt + FL) / 2 - 0.03, zE + 0.02);
  const dz = z0 - 0.30, dy = belt - 0.10; add(rbox(wIn * 2 - 0.02, 0.20, 0.42, 0.07), std('#1a1b1f', 0.75), 0, dy, dz, 0.12); add(rbox(wIn * 2 - 0.06, 0.05, 0.05, 0.02), std(m.fin ? '#d6dade' : '#3a3d44', 0.3, 0.6), 0, dy - 0.01, dz - 0.215, 0, 0, 0, fine); add(rbox(0.36, 0.13, 0.12, 0.03), std('#0c0d10', 0.4), m.seats[0][0], dy + 0.12, dz - 0.09, -0.2, 0, 0, fine);
  { // nothing to see between the dashboard and the windscreen, and no engine room either
    const t0 = m.topF(z0 - 0.04) - (m.open ? 0.007 : 0.026), w = m.w0 - 0.045, n = 12, a = [], uv = [], ix = []; for (let j = 0; j <= n; j++) { const v = j / n * 2 - 1, x = v * w, z = z0 - 0.035 - v * v * 0.16, ty = t0 - 0.032 * v * v * v * v; a.push(x, dy + 0.07, Math.min(dz + 0.03, z - 0.02), x, ty, z, x, FL, z); uv.push(j / n, 0, j / n, 1, j / n, 0); if (j) { const q = j * 3, p = q - 3; for (const k of [0, 1]) ix.push(p + k, p + k + 1, q + k, q + k, p + k + 1, q + k + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); add(g, std('#1a1b1f', 0.85, 0, { side: THREE.DoubleSide })); } if (!m.fin) { const scr = add(rbox(0.26, 0.15, 0.02, 0.01), std('#0a1420', 0.1, 0, { emissive: '#2a6fb0', emissiveIntensity: 0.5 }), 0.02, dy + 0.09, dz - 0.17, -0.15, 0, 0, fine); void scr; add(rbox(0.20, 0.14, 0.9, 0.05), std('#1d1f24', 0.7), 0, FL + 0.14, dz - 0.6, 0, 0, 0, fine); add(new THREE.CylinderGeometry(0.012, 0.012, 0.10, 8), CHROME(), 0, FL + 0.25, dz - 0.55, 0.2, 0, 0, fine); add(new THREE.SphereGeometry(0.026, 12, 8), std('#17181b', 0.4), 0, FL + 0.30, dz - 0.54, 0, 0, 0, fine); }
  const sg = once('s' + m.fin, () => ({ c: rbox(0.50, 0.15, 0.50, 0.06), b: rbox(0.48, 0.52, 0.13, 0.06), h: rbox(0.24, 0.13, 0.08, 0.035), w: rbox(0.09, 0.40, 0.16, 0.04) })); for (const [x, z] of m.seats) { if (m.bed && z < zE) continue; const y = m.hip - 0.14, h = new THREE.Group(); h.position.set(x, y, z); fine.add(h); add(sg.c, SE, 0, 0, 0.02, -0.06, 0, 0, h); add(sg.b, SE, 0, 0.30, -0.26, -0.20, 0, 0, h); if (!m.fin) { add(sg.h, SE, 0, 0.625, -0.335, -0.14, 0, 0, h); for (const s of [-1, 1]) add(sg.w, SE, s * 0.23, 0.28, -0.20, -0.2, 0, 0, h); } }
  const sw = new THREE.Group(); { const [sx, sz] = m.seats[0]; sw.position.set(sx, Math.max(belt - 0.055, m.hip + 0.475), Math.min(dz - 0.27, sz + 0.47)); sw.rotation.x = -0.42; const R = 0.172; add(new THREE.TorusGeometry(R, 0.017, 10, 30), std(m.fin ? '#f0e8d6' : '#141518', 0.5), 0, 0, 0, 0, 0, 0, sw); add(new THREE.CylinderGeometry(0.052, 0.06, 0.035, 18), std('#1c1e23', 0.5), 0, 0, 0, H, 0, 0, sw); for (const a of [0, PI, -H]) add(rbox(R, 0.026, 0.012, 0.005), std(m.fin ? '#d6dade' : '#2a2d33', 0.4, 0.4), C(a) * R * 0.5, S(a) * R * 0.5, 0, 0, 0, a, sw); add(new THREE.CylinderGeometry(0.03, 0.035, 0.34, 10), DARK(), sx, sw.position.y - 0.07, sw.position.z + 0.15, H - 0.42, 0, 0, fine); }
  /* outside: arches, plates, handles, mirrors, exhaust */
  for (const a of m.ax) for (const s of [-1, 1]) { const w = add(new THREE.CylinderGeometry(m.r + 0.052, m.r + 0.052, 0.46, 26, 1, true, -H - 0.10, PI + 0.20), std('#0a0b0d', 0.95, 0, { side: THREE.DoubleSide }), s * (m.widF(a) - 0.255), m.r, a, 0, 0, H); w.castShadow = false; add(new THREE.CircleGeometry(m.r + 0.052, 26, 0, PI), std('#0a0b0d', 0.95, 0, { side: THREE.DoubleSide }), s * (m.widF(a) - 0.48), m.r - 0.06, a, 0, H).castShadow = false; }
  add(new THREE.BoxGeometry(1.2, 0.06, m.L[1] - m.L[0] - 0.7), DARK(), 0, m.lowF(0) + 0.02, 0);
  for (const s of [-1, 1]) { const hs = m.doors > 2 ? [zb + 0.16, zb - 0.70] : [zb + 0.16]; for (const z of hs) add(rbox(0.022, 0.026, 0.17, 0.01), kind === 'classic' || kind === 'boxy' ? CHROME() : paintLike(color), s * (m.widF(z) - 0.012), belt - 0.125, z, 0, 0, 0, fine); const mz = z0 - 0.34, mx = s * (m.w0 + 0.10), my = belt + 0.10, mg = new THREE.Group(); mg.position.set(mx, my, mz); fine.add(mg); add(new THREE.SphereGeometry(0.1, 16, 12).scale(0.9, 0.62, 0.55), m.fin ? CHROME() : paintLike(color), 0, 0, 0, 0, 0, 0, mg); add(new THREE.CircleGeometry(0.075, 18).scale(1, 0.62, 1), std('#9fb4c4', 0.03, 1), 0, 0, -0.045, 0, PI, 0, mg); add(new THREE.CylinderGeometry(0.014, 0.02, 0.14, 8), TRIM(), -s * 0.08, -0.05, 0.02, 0, 0, s * 1.0, mg); }
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 14, 1, true), std('#8a9097', 0.25, 1, { side: THREE.DoubleSide }), -0.45, m.lowF(m.L[0]) + 0.0, m.L[0] + 0.05, H, 0, 0, fine); if (kind === 'sport') add(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 14, 1, true), std('#8a9097', 0.25, 1, { side: THREE.DoubleSide }), 0.45, m.lowF(m.L[0]) + 0.0, m.L[0] + 0.05, H, 0, 0, fine);
  if (!m.open) for (const s of [-1, 0.15]) add(rbox(0.56, 0.012, 0.016, 0.005), DARK(), s * 0.30 + 0.05, m.topF(z0) + 0.012, z0 - 0.03, 0.5, 0.05, 0, fine);
  if (kind === 'classic' || kind === 'boxy') for (const [z, e] of [[m.L[1] - 0.02, 1], [m.L[0] + 0.02, -1]]) { const y = kind === 'boxy' ? 0.42 : 0.40, q = new THREE.CatmullRomCurve3([[-0.90, y, z - e * 0.42], [-0.86, y, z - e * 0.06], [-0.5, y, z + e * 0.05], [0, y, z + e * 0.075], [0.5, y, z + e * 0.05], [0.86, y, z - e * 0.06], [0.90, y, z - e * 0.42]].map(p => new V3(p[0] * m.widF(z) / 0.90, p[1], p[2]))); const t = add(new THREE.TubeGeometry(q, 40, 0.06, 10), kind === 'boxy' ? std('#1d1f24', 0.5) : CHROME()); t.scale.y = 1; }
  if (kind === 'sport') { add(rbox(1.36, 0.025, 0.24, 0.012), TRIM(), 0, m.topF(-1.95) + 0.13, -1.98, -0.10, 0, 0, fine); for (const s of [-0.5, 0.5]) add(rbox(0.02, 0.14, 0.14, 0.008), TRIM(), s, m.topF(-1.95) + 0.05, -1.95, 0, 0, 0, fine); for (const [x] of m.seats) { add(new THREE.TorusGeometry(0.17, 0.021, 10, 26, PI), TRIM(), x, belt + 0.02, z2 - 0.10, -0.12, 0, 0); } }
  if (m.bed) { const [a, b] = m.bed, y = m.lowF(0) + 0.36, W = wIn - 0.06, LB = std('#1b1d21', 0.85); add(new THREE.BoxGeometry(W * 2, 0.05, b - a), LB, 0, y, (a + b) / 2); for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.04, m.belF(-1.5) - y + 0.03, b - a), LB, s * W, (m.belF(-1.5) + y) / 2, (a + b) / 2); for (const z of [a, b]) add(new THREE.BoxGeometry(W * 2, m.belF(-1.5) - y + 0.03, 0.04), LB, 0, (m.belF(-1.5) + y) / 2, z); for (let i = 0; i < 7; i++) add(new THREE.BoxGeometry(0.05, 0.02, b - a - 0.05), LB, -W + 0.2 + i * (W * 2 - 0.4) / 6, y + 0.03, (a + b) / 2, 0, 0, 0, fine); }
  if (kind === 'suv') for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.018, 0.018, 1.7, 8), std('#b9bec5', 0.3, 0.9), s * (m.w1 - 0.02), m.hi + 0.055, (z1 + z2) / 2, H, 0, 0, fine); }
  const at = sw.position.clone(), ax = sw.rotation.x; sw.position.set(0, 0, 0); sw.rotation.set(0, 0, 0); const one = g => (meld(g)[0] || {}).geometry || null, wh = {}; for (const e of [1, -1]) { const g = new THREE.Group(); g.add(wheel(m, e)); wh[e] = one(g); }
  K = { std: one(B), fine: one(fine), sw: one(sw), at, ax, wh }; MELT.set(key, K); return K;
}

/* ---------------- a whole car ---------------- */
// o: { color, two: second colour, deco: '' | taxi | police | stripes | two, seat }
export function buildCar(kind, o = {}) {
  const m = CARS[kind] || CARS.sedan, G = new THREE.Group(), B = new THREE.Group(), color = o.color || '#b3161f'; B.position.y = ROAD; G.add(B);
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, to = B) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; to.add(q); return q; }, fine = new THREE.Group(); B.add(fine);
  const [z0, z1, z2, z3] = m.cab, zb = m.post[0] ?? (m.doors > 2 ? -0.3 : z2 + (m.open ? 0.12 : 0.02)), wIn = m.w0 - 0.015, dk = { taxi: 1, police: 2, stripes: 3, two: 4 }[o.deco] || 0, lit = new V3();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 0.28, clearcoat: 1, clearcoatRoughness: 0.035, side: THREE.DoubleSide, envMapIntensity: 1.15 }); if (/^#(e|f)/i.test(color)) paint.metalness = 0.05;
  paint.defines = Object.assign(paint.defines || {}, m.open ? { CAR_OPEN: '' } : {}, m.bed ? { CAR_BED: '' } : {});
  paint.userData.u = { uL: { value: V4(m.L[0], m.L[1], m.lowF(0), m.belF(0)) }, uA: { value: V4(m.ax[0], m.ax[1], m.r, m.r + 0.05) }, uCab: { value: V4(z0, z1, z2, z3) }, uLp: { value: V4(...m.lamp.slice(0, 4)) }, uLp2: { value: V4(m.lamp[4], m.lamp[5], 0, 0) }, uTl: { value: V4(...m.tail.slice(0, 4)) }, uTl2: { value: V4(m.tail[4], m.tail[5], 0, 0) }, uGr: { value: V4(...m.grill) }, uIn: { value: V4(...m.intake, m.tail[1] - 0.14) }, uDr: { value: V4(z0 - 0.16, zb, m.doors > 2 ? 1 : 0, wIn) }, uDeco: { value: new V3(dk, m.belF(0) - (dk === 4 ? 0.24 : 0.20), m.clad || 0) }, uC2: { value: new THREE.Color(o.two || '#f3efe4') }, uLit: { value: lit }, uBed: { value: new THREE.Vector2(...(m.bed || [0, 0])) } };
  inject(paint, 'car' + (m.open ? 'o' : '') + (m.bed ? 'b' : ''), vsAll, sh => { sh.fragmentShader = (m.bed ? 'uniform vec2 uBed;\n' : '') + BODY + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float cRo = 1.0, cMe = 1.0, cCc = 1.0; { float ro = 0.34, me = metalness, cc = 1.0; carBody( diffuseColor.rgb, ro, me, cc ); cRo = ro / 0.34; cMe = me; cCc = cc; }').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * cRo;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cMe;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += cEm;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= cCc;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if ( ! gl_FrontFacing ) { diffuseColor.rgb = vec3( 0.012 ); cCc = 0.0; cEm = vec3( 0.0 ); }'); });
  const body = add(once('b' + kind, () => skin(m)), paint); body.name = 'body';
  // the cabin
  const cabU = { uCab: { value: V4(z0, z1, z2, z3) }, uPst: { value: V4(...[0, 1, 2, 3].map(i => m.post[i] ?? 99)) }, uWin: { value: V4(m.belF((z0 + z3) / 2), m.hi, 1, kind === 'van' ? 0.16 : kind === 'suv' ? 0.18 : kind === 'pickup' ? 0.12 : 0.36) }, uRoof: { value: new V3() } };
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0d1418', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.30, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide, specularIntensity: 1 }); glass.userData.u = cabU; inject(glass, 'carglass', vsAll, sh => { sh.fragmentShader = CAB + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n vec2 cg = carGlass(); if ( cg.x < 0.0 ) discard; float cb = 1.0 - smoothstep( 0.016, 0.024, cg.x ); diffuseColor = mix( diffuseColor, vec4( vec3( 0.004 ), 1.0 ), cb );'); });
  if (m.open) { // a screen in a frame, and the edge of the opening
    const rows = [], w = m.w0 - 0.05, w2 = m.w1 + 0.02, h0 = m.topF(z0 - 0.04) - 0.015, h1 = m.hi, n = 16; for (let i = 0; i <= 8; i++) { const u = i / 8, y = mix(h0, h1, Math.pow(u, 0.92)), z = mix(z0 - 0.02, z1, u), ww = mix(w, w2, u); rows.push(Array.from({ length: n + 1 }, (_, j) => { const v = j / n * 2 - 1; return [v * ww, y - v * v * 0.02 * u, z - v * v * mix(0.16, 0.10, u), 0, 0]; })); }
    const gm = new THREE.MeshPhysicalMaterial({ color: '#0e1518', roughness: 0.03, transparent: true, opacity: 0.30, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }); const s = add(sheet(rows), gm); s.castShadow = false; s.renderOrder = 2; const rod = (P, r, mt) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => new V3(...p))), 20, r, 8), mt), fm = m.fin ? CHROME() : TRIM(); rod(rows[8].filter((_, i) => i % 2 === 0), 0.017, fm); for (const s of [0, n]) rod(rows.map(r => r[s]).filter((_, i) => i % 2 === 0), 0.018, fm);
  } else {
    const roof = new THREE.MeshPhysicalMaterial({ color: o.deco === 'police' ? '#e9ecef' : o.roof || color, roughness: 0.34, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.15, side: THREE.DoubleSide }); roof.userData.u = cabU; inject(roof, 'carroof', vsAll, sh => { sh.fragmentShader = CAB + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n vec2 cg = carGlass(); if ( cg.x > 0.004 ) discard; float cb = smoothstep( - 0.022, - 0.016, cg.x ) * ( cg.y > 0.5 ? 1.0 : 0.6 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.006 ), cb ); if ( ! gl_FrontFacing ) diffuseColor.rgb = vec3( 0.10, 0.095, 0.09 );'); });
    const cg = once('c' + kind, () => cabin(m)); add(cg, roof).name = 'roof'; const q = add(cg, glass); q.castShadow = false; q.renderOrder = 2; q.name = 'glass';
  }
  /* the rest */
  const K = bits(kind, m, o, color), piece = (geo, to, cast) => { if (!geo) return null; const q = new THREE.Mesh(geo, mergedMat()); q.castShadow = !!cast; q.receiveShadow = true; to.add(q); return q; }; piece(K.std, B); piece(K.fine, fine); const sw = new THREE.Group(); sw.position.copy(K.at); sw.rotation.x = K.ax; B.add(sw); piece(K.sw, sw);
  // the instruments: revs on the left, speed on the right
  const dg = new THREE.Group(), ndl = []; dg.position.set(m.seats[0][0], m.belF(0) + 0.028, m.cab[0] - 0.30 - 0.163); dg.rotation.set(-0.2, PI, 0, 'YXZ'); { const q = new THREE.Mesh(once('dialg', () => new THREE.PlaneGeometry(0.33, 0.108)), dials()); dg.add(q); for (const x of [-0.088, 0.088]) { const e = new THREE.Mesh(once('ndl', () => new THREE.PlaneGeometry(0.0045, 0.042).translate(0, 0.021, 0.002)), once('ndlm', () => new THREE.MeshBasicMaterial({ color: '#ff7a2a' }))); e.position.x = x; e.rotation.z = 2.45; dg.add(e); ndl.push(e); } } fine.add(dg);
  const pt = new THREE.MeshStandardMaterial({ map: plateTex(), roughness: 0.45 }), py = m.tail[1] - 0.14 > 0.4 ? m.tail[1] - 0.17 : 0.5; for (const [z, y, a] of [[m.L[0] - 0.006, py, PI], [m.L[1] + 0.006, m.intake[0] > 0 ? m.intake[1] + 0.02 : m.grill[1] - 0.17, 0]]) { const q = add(new THREE.PlaneGeometry(0.46, 0.115), pt, 0, y, z, 0, a, 0, fine); q.castShadow = false; }
  if (o.deco === 'taxi' && !m.open) { const T = once('taxi', () => { const c = document.createElement('canvas'); c.width = 128; c.height = 48; const g = c.getContext('2d'); g.fillStyle = '#fff3c4'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#16171a'; g.font = '900 34px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI', 64, 26); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.7, roughness: 0.4 }); }); add(rbox(0.46, 0.05, 0.18, 0.02), DARK(), 0, m.hi + 0.055, -0.1); add(new THREE.BoxGeometry(0.42, 0.15, 0.13), [DARK(), DARK(), DARK(), DARK(), T, T], 0, m.hi + 0.14, -0.1); }
  const blink = []; if (o.deco === 'police') { add(rbox(1.0, 0.045, 0.26, 0.02), DARK(), 0, m.hi + 0.055, -0.15); for (const s of [-1, 1]) { const q = add(rbox(0.42, 0.10, 0.22, 0.04), new THREE.MeshStandardMaterial({ color: s < 0 ? '#c01622' : '#1546d6', roughness: 0.15, transparent: true, opacity: 0.92, emissive: s < 0 ? '#ff1522' : '#1f5bff', emissiveIntensity: 0.2 }), s * 0.26, m.hi + 0.125, -0.15); q.castShadow = false; blink.push(q.material); } }
  /* wheels */
  const wheels = []; for (const [k, a] of [[1, 1], [1, -1], [0, 1], [0, -1]]) { const x = -a * m.tr, piv = new THREE.Group(), spin = new THREE.Group(); piv.position.set(x, m.r + ROAD, m.ax[k]); piece(K.wh[x > 0 ? 1 : -1], spin, true); piv.add(spin); G.add(piv); wheels.push({ piv, spin, r: m.r }); }
  G.userData = { wheels, sw, spec: m, kind, body: B, fine, lit, blink, paint, ndl }; return G;
}
const paintLike = c => std(c, 0.28, 0.25), paint2 = c => once('p2' + c, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.34, metalness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.15 }));
