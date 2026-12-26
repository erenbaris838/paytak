// The town's walls and streets (13.0). A house is a plain box; its windows, the rooms behind them, the shops on the ground floor, dirt and
// joints are worked out by the shader - so a whole town is a handful of triangles and still has somebody's curtains behind every pane.
import { THREE } from './gfx.js';
import { WET, SNOWC, GLOSS, ATLAS } from './shade.js';
export const DAMP = { value: 0 };         // how damp the streets are at night (their own thing, not the weather)
export const NIGHT = { value: 0 };       // 0 day .. 1 night: lamps behind the windows, neon, street lights
export const STYLE = { deco: 0, flats: 1, brick: 2, glass: 3, office: 4, tower: 5, shed: 6, blank: 7, villa: 8 };
const V3 = THREE.Vector3;

/* ---------------- collecting walls ---------------- */
// one wall: from (x0, z0) to (x1, z1) as seen from outside left to right, y0 up to y1
export class Walls {
  constructor() { this.p = []; this.n = []; this.u = []; this.f = []; this.g = []; this.e = []; this.i = []; this.c = new THREE.Color(); }
  // o: { style, fh: floor height, mw: window module, col, seed, gf: height of the ground floor (0: none), shop: 0 none, 1 shop, 2 lobby, lit: share of lit windows, base: height the measuring starts at }
  wall(x0, z0, x1, z1, y0, y1, o) {
    const k = this.p.length / 3, L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L, b = o.base ?? y0, c = this.c.set(o.col || '#e8dcc8');
    for (const [x, z, y, u] of [[x0, z0, y0, 0], [x1, z1, y0, L], [x1, z1, y1, L], [x0, z0, y1, 0]]) { this.p.push(x, y, z); this.n.push(nx, 0, nz); this.u.push(u, y - b); this.f.push(o.style | 0, o.fh || 3.2, L / Math.max(1, Math.round(L / (o.mw || 3))), o.seed || 0); this.g.push(c.r, c.g, c.b, o.lit ?? 0.4); this.e.push(L, y1 - b, o.gf || 0, o.shop || 0); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // a box standing at (x, z), w along x, d along z. sides: which of its walls get windows (n, e, s, w); the others are blank
  box(x, z, w, d, y0, y1, o, sides = 'nesw') {
    const a = w / 2, b = d / 2, q = s => sides.includes(s) ? o : Object.assign({}, o, { style: STYLE.blank, shop: 0, gf: 0 });
    this.wall(x - a, z + b, x + a, z + b, y0, y1, q('s')); this.wall(x + a, z - b, x - a, z - b, y0, y1, q('n')); this.wall(x - a, z - b, x - a, z + b, y0, y1, q('w')); this.wall(x + a, z + b, x + a, z - b, y0, y1, q('e'));
  }
  mesh(env = 1) {
    const G = new THREE.BufferGeometry(), F = (n, a, k) => G.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.u, 2); F('aF', this.f, 4); F('aG', this.g, 4); F('aE', this.e, 4); G.setIndex(this.i); G.computeBoundingSphere();
    const m = new THREE.Mesh(G, facadeMat()); m.castShadow = m.receiveShadow = true; m.userData.noBatch = true; m.userData.noCull = true; return m;
  }
}

const NOISE = `
  float fH( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float fN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( fH( i ), fH( i + vec2( 1, 0 ) ), f.x ), mix( fH( i + vec2( 0, 1 ) ), fH( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  float fF( vec2 p ) { return fN( p ) * 0.55 + fN( p * 2.7 + 3.1 ) * 0.3 + fN( p * 7.3 + 9.7 ) * 0.15; }
  float fE( float d, float w ) { float a = fwidth( d ) * 0.75 + 0.0005; return smoothstep( - a, a, d - w ); }
  float fBox( vec2 p, vec2 b ) { vec2 q = abs( p ) - b; return max( q.x, q.y ); }
`, FACADE = `
  uniform mediump sampler2DArray uAtlas, uAtlasN; uniform float uNight; flat varying vec4 vF, vG, vE; varying vec3 vWp; flat varying vec3 vTn, vNw; varying vec2 vUw; ${NOISE}
  float fcGloss, fcGlass, fcMir; vec3 fcEm, fcNrm;
  // a room behind the pane: p in metres inside it, d the way we look (x along the wall, y up, z out of the wall), s its size
  vec3 room( vec2 p, vec3 d, vec3 s, vec2 id, float lit, out float glow ) {
    vec3 q = vec3( p, 0.0 ), t = vec3( d.x > 0.0 ? ( s.x - q.x ) / d.x : - q.x / min( d.x, - 1e-4 ), d.y > 0.0 ? ( s.y - q.y ) / d.y : - q.y / min( d.y, - 1e-4 ), s.z / max( 1e-4, - d.z ) ); float k = min( t.x, min( t.y, t.z ) ); vec3 h = q + d * k; float h1 = fH( id + 1.3 ), h2 = fH( id + 7.7 ), h3 = fH( id + 4.1 );
    vec3 wl = mix( mix( vec3( 0.62, 0.55, 0.45 ), vec3( 0.45, 0.56, 0.60 ), step( 0.5, h1 ) ), mix( vec3( 0.70, 0.66, 0.60 ), vec3( 0.58, 0.42, 0.36 ), h2 ), step( 0.6, h3 ) ), c; float z = - h.z / s.z;
    if ( k == t.y ) c = d.y > 0.0 ? vec3( 0.72 ) : mix( vec3( 0.34, 0.22, 0.13 ), vec3( 0.42, 0.40, 0.38 ), step( 0.5, h2 ) ) * ( 0.85 + 0.3 * step( 0.5, fract( h.x * 3.0 ) ) );
    else if ( k == t.x ) c = wl * 0.85;
    else { c = wl; vec2 b = vec2( h.x / s.x, h.y / s.y ); float pic = fBox( b - vec2( 0.3 + 0.4 * h1, 0.60 ), vec2( 0.09, 0.10 ) ); if ( h2 < 0.65 ) c = mix( mix( vec3( 0.75, 0.35, 0.20 ), vec3( 0.2, 0.4, 0.5 ), h3 ), c, step( 0.0, pic ) ); if ( h3 < 0.4 ) { float sh = fBox( b - vec2( 0.72, 0.36 ), vec2( 0.17, 0.36 ) ); if ( sh < 0.0 ) c = mix( vec3( 0.16, 0.10, 0.07 ), vec3( fH( floor( b * vec2( 30.0, 9.0 ) ) ), 0.3, 0.25 ), 0.6 ); } }
    // something to sit on in the middle of the room
    float tz = 0.55 * s.z / max( 1e-4, - d.z ); if ( tz < k ) { vec2 m = q.xy + d.xy * tz; float sofa = min( fBox( m - vec2( s.x * ( 0.3 + 0.4 * h1 ), 0.42 ), vec2( 0.75, 0.40 ) ), length( ( m - vec2( s.x * ( 0.75 - 0.5 * h1 ), 0.95 ) ) * vec2( 1.0, 0.8 ) ) - 0.33 ); if ( sofa < 0.0 ) { c = m.y > 0.86 ? vec3( 0.10, 0.22, 0.09 ) : mix( vec3( 0.32, 0.18, 0.16 ), vec3( 0.18, 0.24, 0.34 ), h2 ); z = 0.55; } }
    float on = step( h3 * 0.55 + h1 * 0.45, lit ) * uNight; glow = on * mix( 1.0, 0.45, z ) * ( 0.7 + 0.5 * h2 ); return c * mix( 0.62, 0.13, sqrt( z ) ) * ( 1.0 - 0.75 * uNight );
  }
  // goods on a shelf: p in metres along and up the wall
  vec3 goods( vec2 p, vec2 id, vec3 wl ) { float row = floor( p.y / 0.44 ), fy = p.y - row * 0.44; if ( p.y > 2.3 || p.y < 0.12 ) return wl; if ( fy < 0.035 ) return vec3( 0.30, 0.24, 0.18 ); float wd = mix( 0.09, 0.30, fH( vec2( row, id.x ) + 2.0 ) ), c = floor( p.x / wd ), fx = p.x - c * wd; vec2 q = vec2( c + row * 17.0, row + id.x * 3.0 ); float h = 0.16 + 0.22 * fH( q ), v = fH( q + 5.0 ); if ( fy - 0.035 > h || fx < 0.012 || v < 0.10 ) return wl * 0.42; vec3 k = 0.5 + 0.5 * cos( 6.2832 * ( fH( q + 1.0 ) + vec3( 0.0, 0.33, 0.67 ) ) ); k = mix( vec3( dot( k, vec3( 0.33 ) ) ), k, 0.46 ); k = mix( k, k * vec3( 1.10, 0.92, 0.74 ), 0.7 ) * ( 0.30 + 0.62 * v ); if ( fy > 0.09 && fy < 0.17 ) k = mix( k, vec3( 0.92 ), 0.6 * step( 0.4, fH( q + 9.0 ) ) ); return k; }
  vec3 shopRoom( vec2 p, vec3 d, vec3 s, vec2 id, out float glow ) {
    vec3 q = vec3( p, 0.0 ), t = vec3( d.x > 0.0 ? ( s.x - q.x ) / d.x : - q.x / min( d.x, - 1e-4 ), d.y > 0.0 ? ( s.y - q.y ) / d.y : - q.y / min( d.y, - 1e-4 ), s.z / max( 1e-4, - d.z ) ); float k = min( t.x, min( t.y, t.z ) ); vec3 h = q + d * k; float h1 = fH( id + 1.3 ), h2 = fH( id + 7.7 ), h3 = fH( id + 4.1 ), z = - h.z / s.z; vec3 wl = mix( vec3( 0.80, 0.77, 0.70 ), mix( vec3( 0.45, 0.60, 0.58 ), vec3( 0.66, 0.42, 0.34 ), h2 ), step( 0.45, h1 ) * 0.7 ), c; glow = 0.34 + 0.66 * uNight; float lamp = 0.0;
    if ( k == t.y ) { if ( d.y > 0.0 ) { c = vec3( 0.80 ); vec2 g = vec2( fract( h.x / 1.6 ) - 0.5, fract( h.z / 2.0 ) - 0.5 ); lamp = step( abs( g.x ), 0.30 ) * step( abs( g.y ), 0.09 ); } else { vec2 g = floor( vec2( h.x, h.z ) / 0.45 ); c = mix( vec3( 0.62, 0.58, 0.52 ), mix( vec3( 0.20, 0.20, 0.21 ), vec3( 0.46, 0.30, 0.18 ), step( 0.5, h2 ) ), h3 < 0.5 ? mod( g.x + g.y, 2.0 ) : 0.7 ); } }
    else if ( k == t.x ) c = goods( vec2( - h.z, h.y ), id + step( 0.0, d.x ), wl ); else { c = goods( vec2( h.x, h.y ), id + 3.0, wl ); if ( h.y > 2.45 ) c = mix( wl, vec3( h1, h2, h3 ) * 0.7, 0.7 ); }
    // a counter, a stand in the middle, somebody behind it
    float t1 = 0.30 * s.z / max( 1e-4, - d.z ), t2 = 0.66 * s.z / max( 1e-4, - d.z ); if ( t2 < k ) { vec2 m = q.xy + d.xy * t2; float cx = s.x * ( 0.32 + 0.36 * h1 ); if ( m.y < 1.02 && abs( m.x - cx ) < 0.95 ) { c = m.y > 0.97 ? vec3( 0.78, 0.76, 0.72 ) : mix( vec3( 0.34, 0.22, 0.14 ), vec3( 0.22, 0.30, 0.34 ), h3 ) * ( 0.85 + 0.3 * step( 0.5, fract( m.x * 3.0 ) ) ); z = 0.66; lamp = 0.0; } else { vec2 a = m - vec2( cx + 0.3, 1.0 ); if ( length( ( a - vec2( 0.0, 0.62 ) ) * vec2( 1.0, 0.82 ) ) < 0.105 ) { c = mix( vec3( 0.62, 0.42, 0.30 ), vec3( 0.80, 0.60, 0.46 ), h2 ); z = 0.7; lamp = 0.0; } else if ( abs( a.x ) < 0.21 - 0.05 * smoothstep( 0.3, 0.5, a.y ) && a.y > - 0.1 && a.y < 0.50 ) { c = vec3( h3, h1, h2 ) * 0.5 + 0.15; z = 0.7; lamp = 0.0; } } }
    if ( t1 < k ) { vec2 m = q.xy + d.xy * t1; float cx = s.x * ( 0.80 - 0.60 * h1 ); if ( m.y < 1.28 && abs( m.x - cx ) < 0.50 ) { c = goods( vec2( m.x - cx + 0.5, m.y * 1.02 ), id + 6.0, vec3( 0.5 ) ); z = 0.30; lamp = 0.0; } }
    if ( lamp > 0.5 ) { glow *= 2.6; return vec3( 0.30 ); } glow *= mix( 1.0, 0.72, z ); return c * mix( 0.30, 0.13, sqrt( z ) ); }
  // colour of the wall at this place. sets how smooth it is, how much is glass, what glows
  vec3 facade() {
    vec2 uv = vUw; int st = int( vF.x + 0.5 ); float fh = vF.y, mw = vF.z, sd = vF.w, gf = vE.z, W = vE.x, HT = vE.y; vec3 base = vG.rgb, col = base, V = normalize( cameraPosition - vWp ), d = vec3( - dot( V, vTn ), - V.y, - dot( V, vNw ) ); d = normalize( d + vec3( 0.0, 0.0, - 1e-3 ) ); fcGloss = 0.0; fcGlass = 0.0; fcMir = 0.10; fcEm = vec3( 0.0 ); fcNrm = vec3( 0.0 );
    float n1 = fF( uv * 0.35 + sd * 7.0 ), n2 = fN( vec2( uv.x * 2.6 + sd * 31.0, uv.y * 0.22 ) ), n3 = fN( uv * 9.0 ), px = fwidth( uv.x ) + fwidth( uv.y ), fine = 1.0 - smoothstep( 0.02, 0.12, px );
    float lay = st == 3 || st == 4 ? 19.0 : 18.0; vec3 tx = vec3( uv / ( lay > 18.5 ? 4.0 : 1.5 ), lay ); vec4 tn = texture( uAtlasN, tx ); if ( st != 2 && st != 6 ) { col *= texture( uAtlas, tx ).rgb * 1.10; fcNrm.xy += ( tn.xy * 2.0 - 1.0 ) * ( lay > 18.5 ? 0.5 : 0.30 ); } col *= 0.88 + 0.22 * n1;
    bool ground = gf > 0.01 && uv.y < gf; float y = ground ? uv.y : uv.y - gf, fl = floor( y / fh ), fy = y - fl * fh, cx = floor( uv.x / mw ), fx = uv.x - cx * mw; vec2 id = vec2( cx + sd * 13.0, fl + sd * 5.0 );
    if ( st == 2 ) { // bricks
      vec2 b = vec2( uv.x / 0.25, uv.y / 0.075 ); b.x += 0.5 * mod( floor( b.y ), 2.0 ); vec2 f = fract( b ); float j = min( min( f.x, 1.0 - f.x ) * 0.25, min( f.y, 1.0 - f.y ) * 0.075 ), e = smoothstep( 0.003, 0.008, j ); float v = fH( floor( b ) ); vec3 br = base * ( 0.72 + 0.5 * v ); col = mix( col, mix( vec3( 0.62, 0.58, 0.52 ) * 0.8, br, e ), fine ) ; }
    if ( st == 6 ) { float w = sin( uv.x * 24.0 ); col *= mix( 1.0, 0.86 + 0.16 * w, fine ); fcNrm.x += cos( uv.x * 24.0 ) * 0.35 * fine; float ru = smoothstep( 0.55, 0.85, fF( uv * vec2( 0.9, 0.3 ) + sd ) ); col = mix( col, vec3( 0.32, 0.17, 0.09 ), ru * 0.55 ); }
    if ( st == 7 ) { float ln = min( abs( fract( uv.y / 3.2 ) - 0.5 ), 0.5 ); col *= 1.0 - 0.18 * ( 1.0 - fE( 0.5 - ln, 0.006 ) ) * fine; }
    // rain has left its marks
    float drip = smoothstep( 0.55, 0.9, n2 ) * ( 0.35 + 0.65 * smoothstep( 0.0, HT, uv.y ) ); col *= 1.0 - 0.20 * drip; col *= mix( 0.72, 1.0, smoothstep( 0.0, 1.4, uv.y ) ) ; col *= 1.0 - 0.10 * smoothstep( HT - 1.6, HT, uv.y ) * n2;
    vec4 win = vec4( 0.0 ); /* middle, half size */ float fr = 0.055, dep = 0.16, trans = 0.0; vec3 frc = vec3( 0.82 ); float mull = 0.0, sill = 0.0, blind = 0.0, D = 4.2; bool has = uv.y < HT - 0.5 && uv.x > 0.02 && uv.x < W - 0.02; vec3 rs = vec3( mw, fh, D );
    if ( st == 0 ) { win = vec4( mw * 0.5, fh * 0.52, min( 0.92, mw * 0.36 ), 0.72 ); mull = 1.0; sill = 1.0; frc = vec3( 0.90 ); float s3 = abs( abs( fy - 0.28 ) - 0.0 ); float sp = step( fy, 0.42 ) * step( 0.10, fy ); float ln = abs( fract( ( fy - 0.10 ) / 0.107 ) - 0.5 ); col = mix( col, mix( vec3( 0.90, 0.88, 0.84 ), vec3( 0.75 ), 0.2 ), sp * ( 1.0 - fE( ln, 0.26 ) ) * 0.85 ); }
    else if ( st == 1 ) { bool door = fH( id + 2.0 ) < 0.0; win = vec4( mw * 0.5, fh * 0.50, min( 0.72, mw * 0.30 ), door ? 1.1 : 0.72 ); mull = 1.0; sill = 1.0; float sh = fBox( vec2( abs( fx - mw * 0.5 ) - win.z - 0.26, fy - win.y ), vec2( 0.21, win.w ) ); if ( mw > 2.5 && fract( sd * 7.31 ) < 0.45 && ! ground ) { float a = 1.0 - fE( sh, 0.0 ); vec3 sc = mix( vec3( 0.10, 0.26, 0.22 ), vec3( 0.16, 0.22, 0.34 ), step( 0.22, fract( sd * 7.31 ) ) ); col = mix( col, sc * ( 0.75 + 0.35 * step( 0.5, fract( fy * 14.0 ) ) ), a ); } col *= 1.0 - 0.22 * ( 1.0 - fE( abs( fy - 0.02 ), 0.02 ) ); }
    else if ( st == 2 ) { win = vec4( mw * 0.5, fh * 0.50, min( 0.58, mw * 0.26 ), 0.86 ); mull = 2.0; sill = 1.0; float li = fBox( vec2( fx, fy ) - vec2( mw * 0.5, win.y + win.w + 0.13 ), vec2( win.z + 0.14, 0.10 ) ); col = mix( vec3( 0.70, 0.66, 0.58 ) * ( 0.9 + 0.2 * n1 ), col, fE( li, 0.0 ) ); }
    else if ( st == 3 ) { win = vec4( mw * 0.5, fh * 0.56, mw * 0.5 - 0.03, fh * 0.42 ); fr = 0.035; frc = vec3( 0.16, 0.17, 0.19 ); dep = 0.03; col = mix( vec3( 0.09, 0.11, 0.13 ), base * 0.35, 0.35 ); fcGloss = 0.75; fcMir = 0.34; rs.x = mw * 2.0; D = 6.0; blind = 1.0; }
    else if ( st == 4 ) { win = vec4( mw * 0.5, fh * 0.55, mw * 0.5 - 0.02, fh * 0.27 ); fr = 0.04; frc = vec3( 0.25, 0.27, 0.30 ); dep = 0.14; fcMir = 0.24; rs.x = mw * 3.0; D = 6.0; blind = 1.0; col *= 1.0 - 0.16 * ( 1.0 - fE( abs( fy - 0.05 ), 0.015 ) ) * fine; }
    else if ( st == 5 ) { win = vec4( mw * 0.5, fh * 0.47, mw * 0.5 - 0.12, fh * 0.40 ); fr = 0.05; frc = vec3( 0.70 ); dep = 0.5; float rail = step( fy, 1.02 ) * step( 0.10, fy ); trans = rail; }
    else if ( st == 6 ) { win = vec4( mw * 0.5, fh * 0.70, mw * 0.34, 0.45 ); fr = 0.05; frc = vec3( 0.30, 0.32, 0.34 ); mull = 3.0; has = has && uv.y > 3.2; }
    else if ( st == 8 ) { win = vec4( mw * 0.5, fh * 0.52, mw * 0.36, fh * 0.38 ); fr = 0.05; frc = vec3( 0.10, 0.10, 0.11 ); D = 5.0; mull = 1.0; }
    else has = false;
    if ( ground ) { // the ground floor: shops with big panes, or a hotel's entrance
      float sw = max( 3.2, W / max( 1.0, floor( W / 4.6 ) ) ); cx = floor( uv.x / sw ); fx = uv.x - cx * sw; fy = uv.y; id = vec2( cx + sd * 17.0, 99.0 ); has = vE.w > 0.5 && st != 6; mull = 0.0; sill = 0.0; trans = 0.0; blind = 0.0;
      if ( vE.w < 1.5 ) { win = vec4( sw * 0.5, 0.42 + ( gf - 1.35 ) * 0.5, sw * 0.5 - 0.22, ( gf - 1.35 ) * 0.5 ); fr = 0.06; frc = fH( id ) < 0.5 ? vec3( 0.06 ) : vec3( 0.32, 0.20, 0.12 ); dep = 0.22; rs = vec3( sw, gf, 7.0 ); D = 7.0; if ( uv.y < 0.40 ) col = mix( vec3( 0.12, 0.12, 0.13 ), vec3( 0.30, 0.27, 0.24 ), step( 0.5, fH( id + 3.0 ) ) ) * ( 0.8 + 0.3 * n3 ); if ( uv.y > gf - 0.86 && uv.y < gf - 0.12 ) col = mix( vec3( fH( vec2( sd, 1.0 ) ), fH( vec2( sd, 2.0 ) ), fH( vec2( sd, 3.0 ) ) ) * 0.35 + 0.04, vec3( 0.05 ), 0.35 ); mull = 4.0; }
      else { win = vec4( sw * 0.5, gf * 0.45, sw * 0.5 - 0.5, gf * 0.45 - 0.05 ); fr = 0.07; frc = vec3( 0.55, 0.42, 0.20 ); dep = 0.5; rs = vec3( sw, gf, 8.0 ); D = 8.0; mull = 1.0; }
    }
    if ( has ) {
      vec2 p = vec2( fx, fy ) - win.xy; // looking into the hole in the wall: its left, right, upper and lower side first
      vec2 q = p + d.xy / max( 0.08, - d.z ) * dep; float out_ = fBox( p, win.zw ), in_ = fBox( q, win.zw );
      if ( sill > 0.5 ) { float s = fBox( p - vec2( 0.0, - win.w - 0.05 ), vec2( win.z + 0.10, 0.05 ) ); col = mix( vec3( 0.74, 0.72, 0.68 ), col, fE( s, 0.0 ) ); float ss = fBox( p - vec2( 0.0, - win.w - 0.42 ), vec2( win.z + 0.05, 0.32 ) ); col *= 1.0 - 0.16 * ( 1.0 - smoothstep( 0.0, 0.10, ss ) ) * n2; }
      float a = 1.0 - fE( out_, 0.0 ); if ( a > 0.0 ) {
        vec3 c; float gl = 0.0; if ( in_ > 0.0 && dep > 0.05 ) { c = col * ( q.y > win.w ? 0.34 : q.y < - win.w ? 0.80 : 0.52 ); }
        else {
          float f = fE( - in_, fr ); float mu = 0.0; if ( mull > 0.5 && mull < 1.5 ) mu = 1.0 - fE( abs( q.x ), fr * 0.4 ); else if ( mull < 2.5 && mull > 1.5 ) mu = 1.0 - fE( abs( q.y ), fr * 0.5 ); else if ( mull > 2.5 && mull < 3.5 ) mu = 1.0 - min( fE( abs( fract( q.x / 0.8 ) - 0.5 ) * 0.8, 0.02 ), fE( abs( q.y ), 0.02 ) ); else if ( mull > 3.5 ) mu = 1.0 - min( fE( abs( q.x ), 0.03 ), fE( abs( q.y - win.w * 0.62 ), 0.025 ) );
          gl = f * ( 1.0 - mu ); float glow; vec2 rp = vec2( mod( uv.x, rs.x ), ground ? fy : fy ); vec2 rid = vec2( floor( uv.x / rs.x ) + sd * 13.0, id.y ); rp += d.xy / max( 0.08, - d.z ) * dep; rp = clamp( rp, vec2( 0.02 ), rs.xy - 0.02 ); vec3 dd = d; bool shp = ground && vE.w < 1.5; c = shp ? shopRoom( rp, dd, vec3( rs.xy, D ), rid, glow ) : room( rp, dd, vec3( rs.xy, D ), rid, ground ? 0.92 : vG.a, glow ); vec3 lamp = mix( vec3( 1.0, 0.66, 0.34 ), vec3( 0.95, 0.90, 0.80 ), step( 0.62, fH( rid + 9.0 ) ) ); vec3 em = shp ? mix( vec3( 1.0, 0.90, 0.76 ), vec3( 0.92, 0.96, 1.0 ), step( 0.6, fH( rid + 9.0 ) ) ) * c * 3.4 * glow : lamp * ( c * 9.0 + 0.10 ) * glow;
          // curtains and blinds hang just behind the glass
          float cu = fH( id + 21.0 ); vec2 w0 = q / win.zw; float cov = 0.0; vec3 cc = mix( vec3( 0.78, 0.74, 0.66 ), vec3( fH( id + 1.0 ), fH( id + 2.0 ), fH( id + 3.0 ) ) * 0.5 + 0.25, step( 0.72, cu ) ); if ( ! ground ) { if ( blind > 0.5 ) { if ( cu < 0.45 ) { cov = step( 1.0 - cu * 3.4, w0.y ); cc = vec3( 0.66, 0.64, 0.60 ) * ( 0.75 + 0.3 * step( 0.5, fract( q.y * 16.0 ) ) * fine ); } } else if ( cu < 0.72 ) { cov = step( 1.0 - cu * 0.9, abs( w0.x ) ); cc *= 0.72 + 0.28 * sin( q.x * 46.0 ); } }
          c = mix( c, cc * 0.42 * ( 1.0 - 0.8 * uNight ), cov * 0.92 ); em = mix( em, em * 0.35 + lamp * cc * glow * 0.45, cov ); c = mix( frc * ( 0.55 + 0.3 * step( 0.0, q.y ) ), c, gl ); fcEm = em * gl * a * 1.6; if ( trans > 0.5 && ! ground ) { c = mix( c, vec3( 0.42, 0.50, 0.52 ), 0.45 ); }
        }
        col = mix( col, c, a ); fcGlass = gl * a; fcGloss = mix( fcGloss, gl, a ); vec2 tilt = vec2( fH( id + 31.0 ), fH( id + 57.0 ) ) - 0.5; fcNrm.xy = mix( fcNrm.xy, tilt * 0.035, a );
      }
      if ( st == 5 && ! ground ) { float r = abs( fy - 1.04 ); col = mix( vec3( 0.62 ), col, fE( r, 0.025 ) ); col *= 1.0 - 0.35 * step( fh - 0.35, fy ); }
    }
    return max( col, vec3( 0.0 ) );
  }
`;
let FM = null; export function facadeMat() {
  if (FM) return FM; const m = FM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uNight: NIGHT, uWet: WET, uSnowC: SNOWC }, ATLAS);
    sh.vertexShader = 'attribute vec4 aF, aG, aE; flat varying vec4 vF, vG, vE; varying vec3 vWp; flat varying vec3 vTn, vNw; varying vec2 vUw;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF = aF; vG = aG; vE = aE; vUw = uv; vWp = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vNw = normalize( mat3( modelMatrix ) * normal ); vTn = normalize( vec3( vNw.z, 0.0, - vNw.x ) );');
    sh.fragmentShader = 'uniform float uWet, uSnowC;\n' + FACADE + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = facade();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, 0.045, fcGloss );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize( normal + ( viewMatrix * vec4( vTn * fcNrm.x + vec3( 0.0, fcNrm.y, 0.0 ), 0.0 ) ).xyz );').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += fcEm;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = mix( material.specularColor, vec3( fcMir ), fcGlass ); material.specularF90 = 1.0;');
  };
  m.customProgramCacheKey = () => 'facade'; return m;
}

/* ---------------- streets ---------------- */
// one flat sheet for all streets of a grid: ax = [x, half width, lanes a side, median half width] for the avenues, sz the same for the streets
export function streetMesh(x0, x1, z0, z1, y, ax, sz) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.93, metalness: 0 }), V = (L, n) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(L[i] || [1e5, 1, 1, 0]))), NA = ax.length, NS = sz.length;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uAx: { value: V(ax, NA) }, uSz: { value: V(sz, NS) }, uWet: WET, uSnowC: SNOWC, uGloss: GLOSS, uDamp: DAMP }, ATLAS); sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    sh.fragmentShader = `varying vec3 vWp; uniform vec4 uAx[${NA}], uSz[${NS}]; uniform float uWet, uSnowC; ${NOISE}
      uniform mediump sampler2DArray uAtlas, uAtlasN; uniform float uGloss, uDamp; vec2 stN; float stWet; float stRough; float ln( float d, float w ) { float a = fwidth( d ) * 0.8 + 0.001; return 1.0 - smoothstep( w - a, w + a, abs( d ) ); }
      // paint along one street: c = distance from its middle, s = way along it, hw = half width, n = lanes a side, md = half of the green strip, e = distance to the next crossing's edge
      float paint( float c, float s, float hw, float n, float md, float e, out float yel ) {
        yel = 0.0; float a = abs( c ), P = 0.0, lane = ( hw - 0.35 - md ) / n; if ( e < 0.0 ) return 0.0; float dash = step( 0.45, fract( s / 6.0 ) );
        if ( e > 4.6 ) { if ( md < 0.05 ) { float y = max( ln( a - 0.14, 0.055 ), 0.0 ); yel = y; P = y; } else { yel = ln( a - md - 0.22, 0.06 ); P = yel; } for ( float i = 1.0; i < n; i += 1.0 ) P = max( P, ln( a - md - lane * i, 0.06 ) * dash ); P = max( P, ln( a - hw + 0.38, 0.05 ) * 0.8 ); }
        // stop line and zebra
        if ( e > 4.1 && e < 4.55 && c * sign( e ) > - 1e3 ) P = max( P, step( md + 0.1, a ) * step( a, hw - 0.5 ) ); if ( e > 0.9 && e < 3.6 && a < hw - 0.25 ) P = max( P, step( 0.5, fract( c / 1.1 ) ) ); return P; }
      vec3 street() {
        vec2 p = vWp.xz; float da = 1e4, ds = 1e4; vec4 A = uAx[0], Z = uSz[0]; for ( int i = 0; i < ${NA}; i ++ ) { float d = abs( p.x - uAx[i].x ) - uAx[i].y; if ( d < da ) { da = d; A = uAx[i]; } } for ( int i = 0; i < ${NS}; i ++ ) { float d = abs( p.y - uSz[i].x ) - uSz[i].y; if ( d < ds ) { ds = d; Z = uSz[i]; } }
        float px = fwidth( p.x ) + fwidth( p.y ), fine = 1.0 - smoothstep( 0.02, 0.10, px ), n = fF( p * 0.16 ), g2 = fN( p * 28.0 ), n2 = fF( p * 0.045 + 11.0 ); vec2 a1 = p / 2.6, a2 = mat2( 0.8, 0.6, -0.6, 0.8 ) * p / 3.7 + 0.37; vec4 h1 = texture( uAtlasN, vec3( a1, 17.0 ) ), h2 = texture( uAtlasN, vec3( a2, 17.0 ) ); float mx = smoothstep( 0.35, 0.65, fN( p * 0.21 + 3.0 ) ); stN = mix( h1.xy, h2.xy, mx ) * 2.0 - 1.0; float hgt = mix( h1.b, h2.b, mx ); vec3 c = mix( texture( uAtlas, vec3( a1, 17.0 ) ).rgb, texture( uAtlas, vec3( a2, 17.0 ) ).rgb, mx ) * mix( vec3( 0.34, 0.345, 0.36 ), vec3( 0.52, 0.51, 0.49 ), n2 ) * ( 0.80 + 0.34 * n ); stRough = 0.94 - 0.10 * n;
        // worn by wheels, patched, cracked
        float inA = step( da, 0.0 ), inS = step( ds, 0.0 ), cc = da < ds ? p.x - A.x : p.y - Z.x; float lane = 3.2, tr = abs( fract( ( abs( cc ) - 0.2 ) / lane ) - 0.5 ) * lane; { float ruts = 1.0 - smoothstep( 0.05, 0.42, abs( tr - 0.78 ) ), oil = 1.0 - smoothstep( 0.0, 0.55, abs( tr - 0.02 ) ); c *= 1.0 - 0.17 * ruts * ( 0.5 + n ); stRough -= 0.10 * ruts; c *= 1.0 - 0.30 * oil * smoothstep( 0.42, 0.75, fN( vec2( cc, da < ds ? p.y : p.x ) * vec2( 1.3, 0.35 ) + 5.0 ) ); float sp = fN( p * 1.9 + 7.0 ); c *= 1.0 - 0.30 * smoothstep( 0.86, 0.93, sp ); } vec2 pc = floor( p / vec2( 7.0, 11.0 ) ); vec2 pf = fract( p / vec2( 7.0, 11.0 ) ) - vec2( 0.3 + 0.4 * fH( pc ), 0.3 + 0.4 * fH( pc + 3.0 ) ); float pt = fBox( pf, vec2( 0.10 + 0.14 * fH( pc + 5.0 ), 0.05 + 0.09 * fH( pc + 8.0 ) ) ); if ( fH( pc + 11.0 ) < 0.32 ) { c *= mix( 0.74, 1.0, smoothstep( - 0.002, 0.002, pt ) ); c *= 1.0 - 0.35 * ln( pt, 0.002 ); }
        float ck = abs( fF( p * 0.55 + 4.0 ) - 0.5 ); c *= 1.0 - 0.5 * ( 1.0 - smoothstep( 0.0, 0.010 + px * 0.05, ck ) ) * step( 0.52, fN( p * 0.09 + 2.0 ) ) * fine;
        // manholes
        vec2 mc = floor( p / 23.0 ), mf = ( fract( p / 23.0 ) - 0.5 ) * 23.0 - ( vec2( fH( mc + 1.0 ), fH( mc + 2.0 ) ) - 0.5 ) * 12.0; float mr = length( mf ); if ( mr < 0.36 ) { float rg = step( 0.5, fract( atan( mf.y, mf.x ) * 5.0 ) ) * step( 0.08, mr ) * step( mr, 0.28 ); c = vec3( 0.12, 0.112, 0.105 ) * ( 0.8 + 0.5 * rg ); stRough = 0.50; stN *= 0.2; } else if ( mr < 0.42 ) c *= 0.6;
        float y1 = 0.0, y2 = 0.0, P1 = inA > 0.5 ? paint( p.x - A.x, p.y, A.y, A.z, A.w, ds, y1 ) : 0.0, P2 = inS > 0.5 ? paint( p.y - Z.x, p.x, Z.y, Z.z, Z.w, da, y2 ) : 0.0, P = max( P1, P2 ), yl = max( y1, y2 ); float wear = smoothstep( 0.25, 0.60, fF( p * 1.7 ) + 0.10 + hgt * 0.35 ) * ( 0.80 + 0.20 * g2 ); vec3 pc3 = mix( vec3( 0.66, 0.66, 0.64 ), vec3( 0.72, 0.46, 0.06 ), step( 0.5, yl ) ); c = mix( c, pc3 * ( 0.82 + 0.30 * hgt ), P * wear * 0.88 ); stRough = mix( stRough, 0.62, P * wear );
        // the gutter
        float ed = min( abs( da ), abs( ds ) ), gut = ( inA > 0.5 && inS > 0.5 ) ? 1.0 : smoothstep( 0.0, 0.5, max( - da * inA, - ds * inS ) ); c *= mix( 0.62, 1.0, gut ); stWet = clamp( uDamp * ( 0.30 + 0.70 * smoothstep( 0.45, 0.66, fF( p * 0.21 + 7.0 ) + 0.10 * ( 1.0 - gut ) - 0.05 * hgt ) ), 0.0, 1.0 ); return c; }
      ` + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = street();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = stRough;').replace('#include <normal_fragment_maps>', '{ float w = max( uWet * ( 0.55 + 0.45 * smoothstep( 0.4, 0.7, fF( vWp.xz * 0.22 + 7.0 ) ) ), stWet ), pud = w * smoothstep( 0.50, 0.66, fF( vWp.xz * 0.21 + 7.0 ) ); normal = normalize( normal + ( viewMatrix * vec4( stN.x, 0.0, - stN.y, 0.0 ) ).xyz * ( 1.0 - 0.94 * pud ) * 0.85 ); diffuseColor.rgb *= 1.0 - 0.45 * w; roughnessFactor = mix( roughnessFactor, 0.32, w * 0.75 ); roughnessFactor = mix( roughnessFactor, 0.06, pud ); stRough = roughnessFactor; float sn = uSnowC * smoothstep( 0.35, 0.6, fF( vWp.xz * 0.3 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.90, 0.96 ), sn ); }')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if ( uGloss > 0.5 ) { float gs = smoothstep( 0.66, 0.16, stRough ); gl_FragColor.a = gs > 0.02 ? - gs : 1.0; }');
  };
  m.customProgramCacheKey = () => 'street' + NA + '_' + NS; const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.userData.noBatch = true; q.userData.noCull = true; return q;
}
