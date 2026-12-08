// Weather: clear, cloudy, rain, thunderstorms, snow and fog.
// The host picks the weather and sends it with the snapshot; every screen draws it locally.
// Rain and snow are GPU particles anchored in the world (they wrap around the camera, so moving fast never drags them along).
import { THREE, mulberry, boltMesh, WET, SNOWC } from './gfx.js';
const V3 = THREE.Vector3;
export const WX = ['clear', 'cloudy', 'rain', 'storm', 'snow', 'fog'];
export const WX_ICON = { clear: '☀️', cloudy: '⛅', rain: '🌧️', storm: '⛈️', snow: '❄️', fog: '🌫️' };
const P = {
  clear: { cloud: 0, cover: 0, dark: 0, desat: 0, sun: 1, hemi: 1, fog: 1, rain: 0, snow: 0, tint: 0, wind: 0.2 },
  cloudy: { cloud: 0.85, cover: 0.6, dark: 0.25, desat: 0.1, sun: 0.5, hemi: 1.02, fog: 0.8, rain: 0, snow: 0, tint: 0.3, wind: 0.45 },
  rain: { cloud: 1, cover: 1, dark: 0.58, desat: 0.25, sun: 0.22, hemi: 0.9, fog: 0.5, rain: 1, snow: 0, tint: 0.75, wind: 0.7 },
  storm: { cloud: 1, cover: 1, dark: 0.75, desat: 0.32, sun: 0.12, hemi: 0.78, fog: 0.4, rain: 1.6, snow: 0, tint: 1, wind: 1.1 },
  snow: { cloud: 1, cover: 0.85, dark: 0.28, desat: 0.18, sun: 0.4, hemi: 1.15, fog: 0.4, rain: 0, snow: 1, tint: 0.85, wind: 0.35 },
  fog: { cloud: 0.6, cover: 0.5, dark: 0.2, desat: 0.22, sun: 0.45, hemi: 1.0, fog: 0.15, rain: 0, snow: 0, tint: 0.9, wind: 0.1 }
};
const TINT = { cloudy: '#aab4c2', rain: '#7f8c9e', storm: '#566273', snow: '#e3ebf4', fog: '#cdd6de', clear: '#ffffff' };
const KEYS = ['cloud', 'cover', 'dark', 'desat', 'sun', 'hemi', 'fog', 'rain', 'snow', 'tint', 'wind'];

const RAIN_VS = `uniform float uTime, uAmt, uLen; uniform vec3 uCam, uWind; attribute vec4 aSeed; attribute vec2 aTip; varying float vA;
  void main(){
    float S = 46.0, H = 30.0;
    vec3 w; w.x = uCam.x + mod(aSeed.x - uCam.x + S * 0.5, S) - S * 0.5; w.z = uCam.z + mod(aSeed.y - uCam.z + S * 0.5, S) - S * 0.5;
    w.y = uCam.y + mod(aSeed.z - uTime * aSeed.w - uCam.y + H * 0.5, H) - H * 0.5;
    w.xz += uWind.xz * (w.y - uCam.y) * -0.04;
    vec3 d = normalize(vec3(uWind.x, -aSeed.w, uWind.z));
    w += d * uLen * (0.55 + aSeed.w * 0.025) * aTip.x;
    float dist = length(w.xz - uCam.xz);
    vA = (1.0 - smoothstep(13.0, 23.0, dist)) * smoothstep(0.6, 2.5, dist) * (aTip.x > 0.5 ? 0.25 : 1.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    if (aTip.y > uAmt) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const RAIN_FS = `uniform vec3 uCol; uniform float uOp; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA * uOp); }`;
const SNOW_VS = `uniform float uTime, uAmt, uPR; uniform vec3 uCam, uWind; attribute vec4 aSeed; attribute float aR; varying float vA;
  void main(){
    float S = 40.0, H = 26.0;
    vec3 p = vec3(aSeed.x + sin(uTime * 0.7 + aR * 40.0) * 0.7 + uTime * uWind.x * 0.6, aSeed.z - uTime * aSeed.w, aSeed.y + cos(uTime * 0.53 + aR * 31.0) * 0.7 + uTime * uWind.z * 0.6);
    vec3 w; w.x = uCam.x + mod(p.x - uCam.x + S * 0.5, S) - S * 0.5; w.z = uCam.z + mod(p.z - uCam.z + S * 0.5, S) - S * 0.5; w.y = uCam.y + mod(p.y - uCam.y + H * 0.5, H) - H * 0.5;
    vec4 mv = viewMatrix * vec4(w, 1.0);
    float dist = length(w - uCam);
    vA = (1.0 - smoothstep(12.0, 20.0, dist)) * smoothstep(0.4, 1.5, dist);
    gl_PointSize = clamp((0.05 + aR * 0.06) * 420.0 * uPR / max(0.5, -mv.z), 1.0, 14.0 * uPR);
    gl_Position = projectionMatrix * mv;
    if (aR > uAmt) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const SNOW_FS = `uniform float uOp; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.15, length(q)); gl_FragColor = vec4(vec3(1.0), a * vA * uOp); }`;

export class Weather {
  constructor(gfx) {
    this.g = gfx; this.type = 'clear'; this.cur = { ...P.clear }; this.tcol = new THREE.Color('#ffffff'); this.flash = 0; this.boltT = 0; this.strikeT = 6; this.t = 0;
    this.base = null; this.onThunder = null; this.windDir = new V3(1, 0, 0.4).normalize();
    const r = mulberry(77);
    // rain: thin streaks
    { const n = 9000, seed = new Float32Array(n * 8), tip = new Float32Array(n * 4), pos = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) { const x = r() * 46, z = r() * 46, y = r() * 30, sp = 15 + r() * 7, k = r();
        for (let v = 0; v < 2; v++) { seed.set([x, z, y, sp], i * 8 + v * 4); tip.set([v, k], i * 4 + v * 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); g.setAttribute('aTip', new THREE.BufferAttribute(tip, 2));
      this.rainMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uLen: { value: 0.75 }, uCam: { value: new V3() }, uWind: { value: new V3() }, uCol: { value: new THREE.Color('#c9d6e8') }, uOp: { value: 0.5 } }, vertexShader: RAIN_VS, fragmentShader: RAIN_FS, transparent: true, depthWrite: false, fog: false });
      this.rain = new THREE.LineSegments(g, this.rainMat); this.rain.frustumCulled = false; this.rain.visible = false; this.rain.renderOrder = 5; }
    // snow: soft flakes
    { const n = 6000, seed = new Float32Array(n * 4), ar = new Float32Array(n), pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { seed.set([r() * 40, r() * 40, r() * 26, 0.7 + r() * 1.1], i * 4); ar[i] = r(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); g.setAttribute('aR', new THREE.BufferAttribute(ar, 1));
      this.snowMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uPR: { value: 1 }, uCam: { value: new V3() }, uWind: { value: new V3() }, uOp: { value: 0.9 } }, vertexShader: SNOW_VS, fragmentShader: SNOW_FS, transparent: true, depthWrite: false, fog: false });
      this.snow = new THREE.Points(g, this.snowMat); this.snow.frustumCulled = false; this.snow.visible = false; this.snow.renderOrder = 5; }
    gfx.scene.add(this.rain); gfx.scene.add(this.snow);
  }
  set(type, instant) {
    if (!P[type]) type = 'clear';
    if (type === this.type && !instant) return;
    // a rainbow comes out when the rain stops
    this.rainbowT = !instant && (this.type === 'rain' || this.type === 'storm') && (type === 'clear' || type === 'cloudy') ? 75 : 0;
    this.type = type; this.tcol.set(TINT[type] || '#ffffff');
    if (instant) { Object.assign(this.cur, P[type]); WET.value = type === 'rain' || type === 'storm' ? 1 : 0; SNOWC.value = type === 'snow' ? 0.85 : 0; }
  }
  // the theme (or the survival day/night cycle) writes its own sky and light values; weather is layered on top of those
  capture() {
    const g = this.g, u = g.skyMat.uniforms, f = g.scene.fog;
    this.base = { top: u.top.value.clone(), horizon: u.horizon.value.clone(), bottom: u.bottom.value.clone(), sunCol: u.sunCol.value.clone(), clouds: u.clouds.value, sunInt: g.sun.intensity, hemiInt: g.hemi.intensity,
      hemiGround: g.hemi.groundColor.clone(), fogCol: f ? f.color.clone() : new THREE.Color(), fogNear: f ? f.near : 30, fogFar: f ? f.far : 300, exposure: g.renderer.toneMappingExposure, env: g.scene.environmentIntensity,
      floorCol: g.floorMat.uniforms.col.value.clone(), floorShade: g.floorMat.uniforms.shade.value.clone(), floorFog: g.floorMat.uniforms.fogCol.value.clone() };
  }
  update(dt, cam, time) {
    const T = P[this.type], c = this.cur, k = Math.min(1, dt * 0.25);
    for (const key of KEYS) c[key] += (T[key] - c[key]) * k;
    this.t += dt;
    // rain and snow
    const wind = c.wind * 3, wd = this.windDir;
    const ru = this.rainMat.uniforms; ru.uTime.value = time; ru.uAmt.value = Math.min(1, c.rain * 0.62); ru.uCam.value.copy(cam.position); ru.uWind.value.set(wd.x * wind, 0, wd.z * wind); ru.uLen.value = 0.6 + c.rain * 0.25;
    this.rain.visible = c.rain > 0.02;
    const su = this.snowMat.uniforms; su.uTime.value = time; su.uAmt.value = Math.min(1, c.snow); su.uCam.value.copy(cam.position); su.uWind.value.set(wd.x * wind * 0.4, 0, wd.z * wind * 0.4); su.uPR.value = this.g.pr || 1;
    this.snow.visible = c.snow > 0.02;
    // thunderstorms: flashes, a bolt in the distance, thunder a moment later
    this.flash = Math.max(0, this.flash - dt * 2.6);
    if (this.bolt) { this.boltT -= dt; if (this.boltT <= 0) { this.g.scene.remove(this.bolt); this.bolt.traverse(o => o.geometry && o.geometry.dispose()); this.bolt = null; } }
    if (this.type === 'storm' && c.rain > 1) {
      this.strikeT -= dt;
      if (this.strikeT <= 0) {
        this.strikeT = 4 + Math.random() * 10; this.flash = 0.7 + Math.random() * 0.5;
        const a = Math.random() * Math.PI * 2, d = 35 + Math.random() * 70, p = cam.position;
        const top = new V3(p.x + Math.cos(a) * d, p.y + 60, p.z + Math.sin(a) * d), bot = new V3(top.x + (Math.random() - 0.5) * 8, p.y - 8, top.z + (Math.random() - 0.5) * 8);
        if (!this.bolt) { this.bolt = boltMesh(top, bot); this.bolt.traverse(o => { if (o.material) o.material.fog = false; }); this.g.scene.add(this.bolt); this.boltT = 0.22; }
        if (this.onThunder) this.onThunder(300 + d * 9);
      }
    }
    this.g.lightning = Math.max(this.g.lightning || 0, this.flash * 0.6);
    // surfaces get wet over a few seconds and dry slowly; snow builds up gradually
    WET.value += ((this.type === 'rain' || this.type === 'storm' ? 1 : 0) - WET.value) * Math.min(1, dt * (WET.value < 0.5 ? 0.12 : 0.05));
    SNOWC.value += ((this.type === 'snow' ? 0.85 : 0) - SNOWC.value) * Math.min(1, dt * 0.05);
    this.rainbow(dt, cam);
    this.apply();
  }
  rainbow(dt, cam) {
    if (this.rainbowT > 0) this.rainbowT -= dt;
    const g = this.g, T = this.rainbowT || 0, on = T > 0 && g.theme && g.theme.sea && (g.nightK || 0) < 0.3 ? Math.max(0, Math.min(1, (75 - T) / 12, T / 15)) * (1 - this.cur.rain) : 0;
    if (on <= 0.002) { if (this.bow) this.bow.visible = false; return; }
    if (!this.bow) {
      const geo = new THREE.RingGeometry(92, 100, 96, 1, 0, Math.PI);
      const mat = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uA; varying vec2 vP;
          vec3 hue(float h){ return clamp(vec3(abs(h * 6.0 - 3.0) - 1.0, 2.0 - abs(h * 6.0 - 2.0), 2.0 - abs(h * 6.0 - 4.0)), 0.0, 1.0); }
          void main(){ float t = (length(vP) - 92.0) / 8.0, a = atan(vP.y, vP.x) / 3.14159265;
            float al = uA * smoothstep(0.0, 0.22, t) * smoothstep(1.0, 0.78, t) * smoothstep(0.0, 0.1, a) * smoothstep(1.0, 0.9, a);
            gl_FragColor = vec4(hue((1.0 - t) * 0.78), al); }` });
      this.bow = new THREE.Mesh(geo, mat); this.bow.frustumCulled = false; this.bow.renderOrder = 2; g.scene.add(this.bow);
    }
    // centred on the point opposite the sun (kept low enough that the bow always shows above the horizon)
    const s = g.sun, d = this._bd || (this._bd = new V3()); d.copy(s.position).sub(s.target.position).normalize();
    const hx = -d.x, hz = -d.z, hl = Math.hypot(hx, hz) || 1, el = Math.min(0.32, Math.asin(Math.max(0, Math.min(1, d.y)))), D = 330, c = cam.position;
    this.bow.position.set(c.x + hx / hl * D * Math.cos(el), c.y - D * Math.sin(el), c.z + hz / hl * D * Math.cos(el));
    this.bow.lookAt(c); this.bow.scale.setScalar(D * 0.9 / 100); this.bow.material.uniforms.uA.value = on * 0.42; this.bow.visible = true;
  }
  apply() {
    const B = this.base; if (!B) return;
    const g = this.g, c = this.cur, u = g.skyMat.uniforms, tc = this.tcol, fl = Math.max(this.flash, (g.lightning || 0) * 0.8);
    const dark = c.dark, tk = Math.min(1, c.tint);
    u.top.value.copy(B.top).lerp(tc.clone().multiplyScalar(0.8), Math.min(1, dark * 1.25 + c.snow * 0.3));
    u.horizon.value.copy(B.horizon).lerp(tc, Math.min(1, dark * 1.2 + c.snow * 0.45 + (1 - c.fog) * 0.3));
    u.bottom.value.copy(B.bottom).lerp(tc.clone().multiplyScalar(0.7), Math.min(1, dark));
    u.cover.value = c.cover;
    const fu = g.floorMat.uniforms, fk = Math.min(1, dark * 0.9 + c.snow * 0.2); fu.col.value.copy(B.floorCol).lerp(tc, fk); fu.shade.value.copy(B.floorShade).lerp(tc.clone().multiplyScalar(0.75), fk); fu.fogCol.value.copy(B.floorFog).lerp(tc, fk);
    if (g.grade) g.grade.uniforms.uDesat.value = c.desat;
    u.sunCol.value.copy(B.sunCol).multiplyScalar(0.25 + 0.75 * c.sun);
    u.clouds.value = Math.max(B.clouds, Math.min(1, c.cloud));
    g.sun.intensity = B.sunInt * c.sun + fl * 2.2;
    g.hemi.intensity = B.hemiInt * c.hemi * (1 + fl * 2.4);
    g.hemi.groundColor.copy(B.hemiGround).lerp(new THREE.Color('#f2f6fb'), c.snow * 0.55);
    const f = g.scene.fog;
    if (f) { f.color.copy(B.fogCol).lerp(tc, tk * (1 - c.fog) * 0.9 + c.snow * 0.25); if (fl > 0) f.color.lerp(new THREE.Color('#dfe9ff'), fl * 0.5);
      f.far = B.fogFar * c.fog; f.near = Math.min(B.fogNear, f.far * 0.25) * (0.3 + 0.7 * c.fog); }
    g.renderer.toneMappingExposure = B.exposure * (1 - dark * 0.18) * (1 + fl * 0.3);
    g.scene.environmentIntensity = B.env * (1 - dark * 0.45);
  }
}
