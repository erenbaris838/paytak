// Molten rock: dark plates that drift on something very hot. Drawn from the place in the world alone, so it never repeats and needs no picture.
import { THREE } from './gfx.js';
const T = { value: 0 };
const GLSL = `
varying vec3 vMg; uniform float uMg;
float mh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 mh2(vec2 p) { float n = mh(p); return vec2(n, mh(p + n * 17.3)); }
float mn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mh(i), mh(i + vec2(1., 0.)), f.x), mix(mh(i + vec2(0., 1.)), mh(i + vec2(1., 1.)), f.x), f.y); }
float mf(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < MGO; i++) { s += a * mn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
// distance to the nearest gap between two plates, and which plate it is
vec3 mv(vec2 x) { vec2 n = floor(x), f = fract(x), mg = vec2(0.), mr = vec2(0.); float md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), o = mh2(n + g); o = .5 + .42 * sin(uMg * .22 + 6.2831 * o); vec2 r = g + o - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } } md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = mg + vec2(float(i), float(j)), o = mh2(n + g); o = .5 + .42 * sin(uMg * .22 + 6.2831 * o); vec2 r = g + o - f, d = r - mr; if (dot(d, d) > 1e-4) md = min(md, dot(.5 * (mr + r), normalize(d))); } return vec3(md, mh(n + mg), 0.); }
vec3 magma(vec3 w) {
  vec2 p = w.xz * MGS, q = vec2(mf(p * .5 + vec2(uMg * .021, 3.1)), mf(p * .5 + vec2(7.7, -uMg * .017))), r = p + 1.5 * q + vec2(uMg * .03, uMg * .018);
  vec3 v = mv(r); float lake = smoothstep(.52, .74, mf(p * .33 - uMg * .008 + 11.)), gap = v.x - .035 * q.y - .30 * lake;
  float fine = mf(w.xz * 1.9 + q * 2.), rough = mf(w.xz * .75 + 9.), crack = 1. - smoothstep(.0, .055 + .05 * rough, gap), warm = exp(-max(gap, 0.) * 13.);
  float vein = smoothstep(.030, .0, abs(mf(r * 2.6 + 4.) - .47)) * smoothstep(.30, .02, gap);
  vec3 crust = mix(vec3(.012, .008, .009), vec3(.075, .048, .042), fine * rough * 2.) * (.55 + .8 * v.y);
  float heat = clamp(crack + vein * .45, 0., 1.), pulse = .88 + .12 * sin(uMg * 1.3 + q.x * 9.);
  vec3 hot = mix(vec3(.75, .045, .004), vec3(1.75, .34, .022), smoothstep(.2, .9, heat)); hot = mix(hot, vec3(2.5, 1.05, .16), smoothstep(.7, 1., heat) * smoothstep(.38, .75, mf(r * 3.1 - uMg * .12)));
  return (mix(crust, hot * pulse, heat) + vec3(.62, .05, .006) * warm * .5 * (1. - heat)) * MGK;
}
`;
export function magma(low, o = {}) {
  const m = new THREE.MeshBasicMaterial({ color: '#ffffff' }), key = 'magma' + (low ? 2 : 4) + (o.scale || 0.2) + (o.k || 1);
  m.onBeforeCompile = sh => { sh.uniforms.uMg = T; sh.vertexShader = 'varying vec3 vMg;\n' + sh.vertexShader.replace('#include <project_vertex>', 'vMg = (modelMatrix * vec4(transformed, 1.)).xyz;\n#include <project_vertex>'); sh.fragmentShader = `#define MGO ${low ? 2 : 4}\n#define MGS ${(o.scale || 0.2).toFixed(3)}\n#define MGK ${(o.k || 1).toFixed(2)}\n` + GLSL + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = magma(vMg);'); };
  m.customProgramCacheKey = () => key; return m;
}
export const magmaTime = t => { T.value = t; };
// the light it throws on a wall: a strip that fades out upwards
export function glowWall(root, x0, z0, x1, z1, y, h, k = 0.5) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z1, x1, y + h, z1, x0, y + h, z0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setAttribute('color', new THREE.Float32BufferAttribute([1, 0.34, 0.07, 1, 0.34, 0.07, 0, 0, 0, 0, 0, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.userData.noBatch = true; root.add(m); return m;
}
