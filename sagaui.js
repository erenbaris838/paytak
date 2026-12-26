// The story of the island (13.0), what one sees of it: the people, the mark and the way there, what to do, who is talking, titles, cut scenes.
// The same for whoever opened the room and for the friends: everything comes out of the state and the events of saga.js.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { Bean, INK, glowTex } from './cast.js';
import { voice } from './voice.js';
import { CAST, FOES, FOE0, roadNet } from './saga.js';
import { CUTS } from './sagaplot.js';
import { ROAD } from './cars.js';
const V3 = THREE.Vector3, PI = Math.PI, S = Math.sin, C = Math.cos, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(S(a), C(a)), _v = new V3(), _w = new V3(), XF = R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_KINEMATIC;
for (const k in CAST) INK[k] = CAST[k].ink;
const _c = new THREE.Color(), UP = new V3(0, 1, 0); let ASK = null, CONE = null, POOL = null;
const ask = () => { if (ASK) return ASK; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(12,16,28,.62)'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '900 96px Nunito,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 70); ASK = new THREE.CanvasTexture(c); ASK.colorSpace = THREE.SRGBColorSpace; return ASK; };
function lantern() {
  if (!CONE) { const c = document.createElement('canvas'); c.width = 4; c.height = 128; let g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.55, 'rgba(255,255,255,.12)'); l.addColorStop(1, 'rgba(255,255,255,.55)'); g.fillStyle = l; g.fillRect(0, 0, 4, 128); CONE = new THREE.CanvasTexture(c); const d = document.createElement('canvas'); d.width = d.height = 128; g = d.getContext('2d'); l = g.createRadialGradient(64, 64, 4, 64, 64, 62); l.addColorStop(0, 'rgba(255,255,255,.85)'); l.addColorStop(0.6, 'rgba(255,255,255,.35)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); POOL = new THREE.CanvasTexture(d); }
  const mt = (map, o) => new THREE.MeshBasicMaterial({ map, color: '#fff0c4', transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }), g = new THREE.Group(), cone = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 0.07, 9.5, 26, 1, true).translate(0, 4.75, 0).rotateX(PI / 2), mt(CONE, 0.42)), pool = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 9.4).rotateX(-PI / 2), mt(POOL, 0.5)), lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff6da', toneMapped: false })); pool.material.polygonOffset = true; pool.material.polygonOffsetFactor = -4; g.add(cone, lamp); for (const m of [cone, pool, lamp]) { m.userData.noBatch = true; m.castShadow = false; m.renderOrder = 4; } g.userData.cone = cone; g.userData.pool = pool; g.userData.noBatch = true; return g;
}
const ICON = { go: '📍', car: '🚗', foe: '🎯', all: '🎯', man: '💬', flag: '🏁', boat: '🚤', heli: '🚁', box: '📦', cake: '🎂', home: '🏠', ball: '🎈', cock: '🐓', dj: '🎧', slot: '🎰', bowl: '🎳', book: '📕', hand: '✋', gun: '🔫' };
const el = (id, html, cls = '') => { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; document.body.appendChild(e); } e.className = cls; e.innerHTML = html; e.hidden = true; return e; };

export class SagaUI {
  // c: { t, esc, sfx, music, cine, booth, fmt, dev(), client(), skipKey }
  constructor(c) {
    this.c = c; this.w = null; this.men = new Map(); this.T = { say: 0 }; this.o = el('sgo', '<b></b><span></span><i></i>'); this.b = el('sgb', '<b></b><i><u></u></i>'); this.k = el('sgt', ''); this.s = el('sgs', '<canvas width="108" height="108"></canvas><div><b></b><span></span></div>'); this.card = el('sgc', ''); this.pins = []; this.p1 = this.o.children; this.typ = null; this.way = []; this.wayT = 0; this.hpT = new Map(); this.tor = new Map(); this.sus = new Map();
  }
  attach(w) { document.body.classList.toggle('tale', !!w.tale); for (const m of this.men.values()) m.dispose(); this.men.clear(); if (this.beam) { this.beam.g.removeFromParent(); this.beam = null; } for (const L of [this.hpT, this.tor, this.sus]) { for (const m of L.values()) m.removeFromParent(); L.clear(); } if (this.line) { this.line.removeFromParent(); this.line = null; } for (const e of [this.o, this.b, this.k, this.s, this.card]) e.hidden = true; for (const p of this.pins) p.hidden = true; this.typ = null; this.cardT = 0; this.w = w && w.saga ? w : null; if (w && w.saga) w.sagaui = this; }
  state() { const G = this.w.saga; return this.c.client() ? G.net : G.pack(); }
  veh(i) { return this.w.vehicles[i]; }

  tick(dt, locals, game) {
    const w = this.w; if (!w) return; const G = w.saga, st = this.state(), c = this.c, cut = c.cine.active; document.body.classList.toggle('incut', cut && !!this.cutting); if (this.cutting && !c.client()) G.env.cut.i = c.cine.i; if (!st) return; this.st = st;
    // on the screen of a friend: who and what is there
    if (c.client()) { G.carL.forEach((v, i) => { v.mesh.visible = st.c[i] === '1'; v.parked = !v.mesh.visible; }); G.thingL.forEach((q, i) => { if (q.tr.mesh) q.tr.mesh.visible = st.p[i] === '1'; }); const ids = new Set(st.f.map(q => q[0])); for (const id of [...w.views.keys()]) if (id >= FOE0 && !ids.has(id)) w.removePlayer(id); }
    for (const [id, k] of st.f) if (!w.views.has(id)) { const K = FOES[k]; w.addView({ id, name: '', color: K.c, look: K.look, showName: false }); }
    if (w.tale && this.rideTick) this.rideTick(dt, locals); this.people(dt, st, locals); this.marks(dt, st, locals, game && !cut); this.wrecks(dt, st); this.lives(st); this.guards(dt, st); this.rope(st);
    // what to do
    const show = game && !cut && !!st.o; this.o.hidden = !show; if (show) { const [b, s, i] = this.p1, k = st.o.join('|') + st.m, d = this.dist != null && st.k ? Math.round(this.dist) : 0; if (this.ok !== k) { this.ok = k; b.textContent = c.t(w.tale ? 'tlc' + w.tale.ch.n : 'sgc' + (st.m + 1)); s.innerHTML = c.t(st.o[0], this.args(st.o.slice(1))); this.o.classList.remove('new'); void this.o.offsetWidth; this.o.classList.add('new'); c.sfx('press', null, 0, 1); } const ds = d > 12 ? d + ' m' : ''; if (i.textContent !== ds) i.textContent = ds; }
    this.b.hidden = !(game && !cut && st.b); if (st.b && !this.b.hidden) { const [b, i] = this.b.children; const n = c.t(st.b[0]); if (b.textContent !== n) b.textContent = n; i.firstChild.style.width = st.b[1] + '%'; this.b.classList.toggle('low', st.b[1] < 30); }
    this.k.hidden = !(game && !cut && st.t != null); if (st.t != null) { const s = Math.floor(st.t / 60) + ':' + String(st.t % 60).padStart(2, '0'); if (this.k.textContent !== s) { this.k.textContent = s; this.k.classList.toggle('low', st.t <= 10); if (st.t <= 10 && st.t > 0 && game) c.sfx('tick', null, 0, 0); } }
    // who is talking
    if (this.typ) { const T = this.typ; T.t += dt; const n = Math.min(T.s.length, Math.ceil(T.s.length * Math.min(1, (T.t * 1000 + 140) / Math.max(400, T.h.ms * 0.8)))); if (n !== T.n) { T.n = n; this.s.querySelector('span').textContent = T.s.slice(0, n); } if (T.t > T.len) { this.typ = null; this.s.classList.remove('on'); } } this.s.hidden = !game || cut || (!this.typ && !this.s.classList.contains('on'));
    if (this.cardT > 0) { this.cardT -= dt; if (this.cardT <= 0) this.card.hidden = true; else this.card.style.opacity = Math.min(1, this.cardT / 0.6); }
  }
  args(L) { const o = {}; o.k = { gp: '▼', touch: '💃' }[this.c.dev()] || 'B'; L.forEach((v, i) => { o['abcd'[i]] = typeof v === 'string' && v.startsWith('sg') ? this.c.t(v) : v; }); return o; }

  /* ---------- the people ---------- */
  people(dt, st, locals) { const w0 = this.w;
    // names: not in a scene, and nobody needs to read his own
    if (w0.tale) for (const r of this.c.roster()) { const v = w0.views.get(r.id); if (v && v.label && !v.label.userData.sm) { v.label.userData.sm = 1; v.label.scale.multiplyScalar(0.52); } if (v && v.label) v.label.visible = !st.hd && !this.cutting && !r.mate && !(locals.length === 1 && (locals[0].id === r.id || this.c.solo && this.c.solo())); }
    if (st.hd || this.hid) { const on = !st.hd; this.hid = !on; for (const r of this.c.roster()) { const v = w0.views.get(r.id); if (v) { v.root.visible = v.limbs.visible = on; if (v.label) v.label.visible = on; } } }
    const w = this.w, seen = new Set(), cam = (w.gfx._cams && w.gfx._cams[0] || locals[0] && locals[0].cam).position; let near = null, nd = 9; for (const L of locals) { const v = w.views.get(L.id); if (v) { near = v.root.position; break; } }
    for (const [id, x, y, z, yaw, sp, act, em, mood, vi, si, k = 1, snap] of st.a) {
      seen.add(id); let m = this.men.get(id); if (!m) { m = new Bean(w.gfx.scene, this.lookOf(id), { id, sz: k }); m.put(x, y, z, yaw); m.v.ks = k; m.v.root.scale.setScalar(k); m.v.root.traverse(o => { o.userData.story = 1; }); this.men.set(id, m); } const v = vi >= 0 ? this.veh(vi) : null; m.emote = em; m.act = act || 'idle'; m.mood = mood; m.talk = voice.who === id ? voice.level : 0;
      if (v) { const s = v.S[si], q = v.mesh; q.updateMatrixWorld(); _v.set(s[0], s[1], s[2]).applyMatrix4(q.matrixWorld); m.pos.copy(_v); m.y0 = _v.y; m.to = null; m.sit = true; m.room = v.room; m.yaw = Math.atan2(_w.set(0, 0, 1).applyQuaternion(q.quaternion).x, _w.z); m.v.yaw = m.yaw; m.at = null; }
      else { m.sit = false; if (m.sz !== k) { m.sz = k; if (snap) { m.v.ks = k; m.v.root.scale.setScalar(k); m.put(x, y, z, yaw); m.yaw = m.v.yaw = yaw; } } const dx = x - m.pos.x, dz = z - m.pos.z, d = Math.hypot(dx, dz), Y = y + 0.68 * m.sz; if (d > 3.5 * k) m.put(x, y, z, yaw); else if (sp > 0.05 || d > 0.12) m.to = { x, z, sp: Math.max(0.5 * k, sp * 1.05 + d * 1.6) }; else { m.to = null; m.yaw += wrap(yaw - m.yaw) * Math.min(1, dt * 7); } m.y0 = Y; if (!m.air) m.pos.y += (Y - m.pos.y) * Math.min(1, dt * 14); if (near && !em && !sp) { const e = Math.hypot(near.x - m.pos.x, near.z - m.pos.z); m.at = e < nd ? { x: near.x, y: near.y + 0.5, z: near.z } : null; } else m.at = null; }
      const far = m.pos.distanceTo(cam) > 130 * k; m.visible = !far; if (!far) m.update(dt);
    }
    for (const [id, m] of this.men) if (!seen.has(id)) { m.dispose(); this.men.delete(id); }
  }
  bean(id) { return this.men.get(id) || null; }
  // one of the players in a scene looks like himself
  lookOf(id) { const q = /^p(\d)$/.exec(id); if (!q) return CAST[id].look; const r = this.c.roster()[+q[1]] || this.c.roster()[0]; return Object.assign({}, r.look || {}, { c: r.color, hat: (r.look && r.look.hat) || r.hat, face: this.c.face(r.id) || null }); }
  nameOf(who) { const q = /^p(\d)$/.exec(who); if (!q) return this.c.t('sgn_' + who); const r = this.c.roster()[+q[1]] || this.c.roster()[0]; return r.name || this.c.t('player', { n: +q[1] + 1 }); }
  talks(who) { return voice.who === who ? voice.level : 0; }

  /* ---------- where to go: a light, a pin on the edge of the picture, the way on the map ---------- */
  target(st) {
    const w = this.w, k = st.k; if (!k) return null; const [x, y, z, r, t, i] = k; if (t === 'car') { const v = this.veh(i); if (!v) return null; const p = v.mesh.position; return { x: p.x, y: p.y + (v.kind === 'heli' ? 2.2 : 1.6), z: p.z, r: 0, t: v.kind === 'boat' ? 'boat' : v.kind === 'heli' ? 'heli' : 'car' }; }
    if (t === 'foe' || t === 'all') { const L = st.f.filter(f => f[2] > 0 && (t === 'all' || f[0] === i)); let b = null, bd = 1e9; const me = this.me; for (const f of L) { const v = w.views.get(f[0]); if (!v) continue; const p = v.root.position, d = me ? p.distanceTo(me) : 0; if (d < bd) { bd = d; b = p; } } return b ? { x: b.x, y: b.y + 1.15, z: b.z, r: 0, t: 'foe' } : null; }
    if (t === 'thing') { const q = w.saga.thingL[i]; if (!q || !q.tr.mesh) return null; const p = q.tr.mesh.position; return { x: p.x, y: p.y + 0.9, z: p.z, r: 0, t: 'box' }; }
    return { x, y, z, r, t };
  }
  marks(dt, st, locals, on) {
    const w = this.w, tm = performance.now() / 1000; const v0 = locals[0] && w.views.get(locals[0].id); this.me = v0 ? v0.root.position : null; const T = this.target(st); this.tg = T; this.dist = T && this.me ? Math.hypot(T.x - this.me.x, T.z - this.me.z) : null;
    if (!this.beam) { const g = new THREE.Group(), col = '#ffd23a', gr = document.createElement('canvas'); gr.width = 4; gr.height = 128; const x = gr.getContext('2d'), l = x.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.55, 'rgba(255,255,255,.28)'); l.addColorStop(1, 'rgba(255,255,255,.85)'); x.fillStyle = l; x.fillRect(0, 0, 4, 128); const tx = new THREE.CanvasTexture(gr), mt = new THREE.MeshBasicMaterial({ map: tx, color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }), wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0), mt), ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })), far = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 90, 12, 1, true).translate(0, 45, 0), mt.clone()); far.material.opacity = 0.3; const arrow = new THREE.Mesh(new THREE.OctahedronGeometry(0.26).scale(0.8, 1.25, 0.8), new THREE.MeshStandardMaterial({ color: col, emissive: '#ff9f1a', emissiveIntensity: 0.9, roughness: 0.3 })); for (const m of [wall, ring, far, arrow]) { m.userData.noBatch = true; m.renderOrder = 4; m.castShadow = false; g.add(m); } w.gfx.scene.add(g); this.beam = { g, wall, ring, far, arrow }; }
    const B = this.beam; B.g.visible = !!T && on; if (T) { B.g.position.set(T.x, T.y, T.z); const big = T.r > 0; B.wall.visible = B.ring.visible = big; B.far.visible = big; B.arrow.visible = !big; if (big) { const h = 1.5 + S(tm * 2.4) * 0.12; B.wall.scale.set(T.r, h, T.r); B.ring.scale.setScalar(T.r * (0.97 + S(tm * 3) * 0.02)); B.ring.position.y = 0.05; const k = cl((this.dist - 25) / 50); B.far.material.opacity = 0.32 * k; B.far.visible = k > 0.02; B.wall.material.opacity = 0.55 * cl((this.dist ?? 9) / (T.r + 2), 0.25, 1); } else { B.arrow.position.y = 0.25 + S(tm * 3.4) * 0.14; B.arrow.rotation.y = tm * 1.8; const z = this.dist ? Math.max(1, this.dist * 0.035) : 1; B.arrow.scale.setScalar(z); } }
    // a pin for each picture
    locals.forEach((L, i) => { let p = this.pins[i]; if (!p) { p = document.createElement('div'); p.className = 'sgi'; p.innerHTML = '<i>➤</i><b></b><span></span>'; document.body.appendChild(p); this.pins[i] = p; } const v = w.views.get(L.id); if (!T || !on || !v) { p.hidden = true; return; } const d = Math.hypot(T.x - v.root.position.x, T.z - v.root.position.z), R = L.rect || [0, 0, 1, 1]; if (d < Math.max(5, T.r + 1)) { p.hidden = true; return; } const W = innerWidth * R[2], H = innerHeight * R[3], x0 = innerWidth * R[0], y0 = innerHeight * (1 - R[1] - R[3]); _v.set(T.x, T.y + (T.r ? 2.3 : 1.0), T.z).applyMatrix4(L.cam.matrixWorldInverse); const back = _v.z > -0.1; _v.applyMatrix4(L.cam.projectionMatrix); let X = _v.x, Y = _v.y; if (back) { X = -X; Y = -Y; const l = Math.max(Math.abs(X), Math.abs(Y), 0.001); X = X / l * 1.2; Y = -Math.abs(Y / l) * 1.2; } const mx = 1 - 74 / W, my = 1 - 96 / H, off = back || Math.abs(X) > mx || Math.abs(Y) > my, k = off ? Math.min(mx / Math.max(0.001, Math.abs(X)), my / Math.max(0.001, Math.abs(Y))) : 1; const px = x0 + (cl(X * k, -mx, mx) + 1) / 2 * W, py = y0 + (1 - cl(Y * k, -my, my)) / 2 * H; p.hidden = false; p.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-50%)`; p.classList.toggle('off', off); p.children[0].style.transform = `rotate(${Math.atan2(-Y, X).toFixed(3)}rad) translateX(34px)`; const ic = ICON[T.t] || '📍', ds = d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'; if (p.children[1].textContent !== ic) p.children[1].textContent = ic; if (p.children[2].textContent !== ds) p.children[2].textContent = ds; }); for (let i = locals.length; i < this.pins.length; i++) this.pins[i].hidden = true;
    // the way on the roads
    if ((this.wayT -= dt) <= 0) { this.wayT = 0.7; this.way = []; if (T && this.me && this.dist > 40 && w.T && w.T.roads) { const N = roadNet(w.T), L = N.route(this.me.x, this.me.z, T.x, T.z); let i = 0, b = 0, bd = 1e9; for (; i < Math.min(12, L.length); i++) { const d = Math.hypot(L[i].x - this.me.x, L[i].z - this.me.z); if (d < bd) { bd = d; b = i; } } this.way = [...L.slice(b).map(p => [p.x, p.z]), [T.x, T.z]]; } }
  }
  map(g, tp, big) {
    const st = this.st; if (!st) return; if (this.way.length > 1 && this.me) { g.beginPath(); const [a, b] = tp(this.me.x, this.me.z); g.moveTo(a, b); for (const [x, z] of this.way) { const [X, Y] = tp(x, z); g.lineTo(X, Y); } g.lineJoin = g.lineCap = 'round'; g.lineWidth = big ? 9 : 8; g.strokeStyle = 'rgba(40,20,0,.55)'; g.stroke(); g.lineWidth = big ? 5.5 : 5; g.strokeStyle = '#ffc93a'; g.stroke(); }
    for (const [id, , hp, al, tor] of st.f) { if (!hp || al < 1 && !tor && !big) continue; const v = this.w.views.get(id); if (!v) continue; const [X, Y] = tp(v.root.position.x, v.root.position.z); g.beginPath(); g.arc(X, Y, big ? 6 : 5, 0, 6.29); g.fillStyle = '#ff3d4a'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#fff'; g.stroke(); }
    const T = this.tg; if (T) { let [X, Y] = tp(T.x, T.z); if (!big) { const S0 = g.canvas.width, r = S0 / 2 - 13, dx = X - S0 / 2, dy = Y - S0 / 2, l = Math.hypot(dx, dy); if (l > r) { X = S0 / 2 + dx / l * r; Y = S0 / 2 + dy / l * r; } } g.beginPath(); g.arc(X, Y, big ? 15 : 13, 0, 6.29); g.fillStyle = '#ffd23a'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#1b1404'; g.fillText(ICON[T.t] || '📍', X, Y + 1); }
  }

  /* ---------- smoke out of what has been hit, how much somebody can still take ---------- */
  wrecks(dt, st) {
    const w = this.w, fx = w.gfx.fx; for (const [i, hp] of st.h) { const v = this.veh(i); if (!v || hp > 55) continue; v._sm = (v._sm || 0) + dt * (hp <= 0 ? 26 : 14 - hp * 0.16); if (v._sm < 1) continue; v._sm = 0; v.mesh.updateMatrixWorld(); const m = v.spec, p = _v.set((Math.random() - 0.5) * 0.7, ROAD + (m ? m.topF(m.L[1] - 0.8) : 1.2), m ? m.L[1] - 0.7 : 0).applyMatrix4(v.mesh.matrixWorld), dark = hp < 25; fx.emit({ p: p.clone(), v: new V3((Math.random() - 0.5) * 0.7, 1.6 + Math.random(), (Math.random() - 0.5) * 0.7), life: 1.5, size: 0.28, grow: 1.6, col: dark ? '#3a3a3e' : '#c9cbd0', k: 1, al: dark ? 0.62 : 0.4, drag: 0.7 }); if (hp <= 0) fx.flame(p, 1, 0.42, 0.22); }
  }
  lives(st) {
    const w = this.w, seen = new Set(); for (const [id, , hp, al] of st.f) { if (hp <= 0 || hp >= 100) continue; const v = w.views.get(id); if (!v || v.root.visible === false) continue; seen.add(id); let m = this.hpT.get(id); if (!m) { const c = document.createElement('canvas'); c.width = 96; c.height = 14; const t = new THREE.CanvasTexture(c); m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.scale.set(0.78, 0.115, 1); m.userData.noBatch = true; m.renderOrder = 6; w.gfx.scene.add(m); this.hpT.set(id, m); m.hp = -1; } if (m.hp !== hp) { m.hp = hp; const c = m.material.map.image, g = c.getContext('2d'); g.clearRect(0, 0, 96, 14); g.fillStyle = 'rgba(10,12,20,.75)'; g.beginPath(); g.roundRect(0, 0, 96, 14, 7); g.fill(); g.fillStyle = hp > 50 ? '#ff5a62' : '#ff9a3a'; g.beginPath(); g.roundRect(2, 2, Math.max(8, 92 * hp / 100), 10, 5); g.fill(); m.material.map.needsUpdate = true; } const p = v.root.position; m.position.set(p.x, p.y + 1.12, p.z); m.visible = hp < 100; }
    for (const [id, m] of this.hpT) if (!seen.has(id)) { m.removeFromParent(); m.material.map.dispose(); m.material.dispose(); this.hpT.delete(id); }
  }

  /* ---------- those on guard: the light of their lantern shows how far they see; the sign over them, how much they suspect ---------- */
  guards(dt, st) {
    const w = this.w, a = new Set(), b = new Set(); for (const [id, , hp, al, tor] of st.f) {
      if (hp <= 0) continue; const v = w.views.get(id); if (!v || v.root.visible === false) continue; const p = v.root.position, yaw = v.yaw ?? 0;
      if (tor) { a.add(id); let m = this.tor.get(id); if (!m) { m = lantern(); w.gfx.scene.add(m); this.tor.set(id, m); } m.position.set(p.x + S(yaw) * 0.42 - C(yaw) * 0.22, p.y + 0.12, p.z + C(yaw) * 0.42 + S(yaw) * 0.22); m.rotation.set(0.115, yaw, 0, 'YXZ'); const g = m.userData; g.c = g.c || new THREE.Color('#fff0c4'); g.c.lerp(_c.set(al >= 1 ? '#ff5a4a' : al > 0.05 ? '#ffb04a' : '#fff0c4'), Math.min(1, dt * 8)); g.cone.material.color.copy(g.c); g.pool.material.color.copy(g.c); const X = p.x + S(yaw) * 6.2, Z = p.z + C(yaw) * 6.2; g.pool.position.set(0, 0, 0); g.pool.parent === m && m.remove(g.pool); if (!g.pool.parent) w.gfx.scene.add(g.pool); g.pool.position.set(X, w.saga.floor(X, Z) + 0.05, Z); g.pool.rotation.y = yaw; }
      if (al > 0.05 && al < 1) { b.add(id); let m = this.sus.get(id); if (!m) { m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ask(), transparent: true, depthTest: false, toneMapped: false })); m.renderOrder = 9; m.userData.noBatch = true; w.gfx.scene.add(m); this.sus.set(id, m); this.c.sfx('sniff', p, 0, 0); } m.position.set(p.x, p.y + 1.35, p.z); const c = w.gfx._cams && w.gfx._cams[0], z = c ? Math.max(0.34, c.position.distanceTo(m.position) * 0.034) : 0.4; m.scale.setScalar(z * (0.8 + al * 0.5)); m.material.color.set(al > 0.6 ? '#ff8a3a' : al > 0.3 ? '#ffd23a' : '#ffffff'); }
    }
    for (const [id, m] of this.tor) if (!a.has(id)) { m.removeFromParent(); m.userData.pool.removeFromParent(); this.tor.delete(id); } for (const [id, m] of this.sus) if (!b.has(id)) { m.removeFromParent(); m.material.dispose(); this.sus.delete(id); }
  }
  rope(st) {
    const w = this.w, r = st.r; if (!r) { if (this.line) this.line.visible = false; return; } if (!this.line) { this.line = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 7).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#3a3f46', roughness: 0.6, metalness: 0.4 })); this.line.userData.noBatch = true; this.line.frustumCulled = false; this.line.castShadow = true; w.gfx.scene.add(this.line); }
    const v = this.veh(r[0]), q = w.saga.thingL[r[1]]; if (!v || !q || !q.tr.mesh) return; v.mesh.updateMatrixWorld(); q.tr.mesh.updateMatrixWorld(); const a = _v.set(0, -0.9, 0).applyMatrix4(v.mesh.matrixWorld), b = _w.set(0, q.hook || 0.5, 0).applyMatrix4(q.tr.mesh.matrixWorld), l = a.distanceTo(b); this.line.visible = true; this.line.position.copy(b); this.line.quaternion.setFromUnitVectors(UP, a.sub(b).divideScalar(l || 1)); this.line.scale.set(1, l, 1);
  }

  // somebody who is not a person: a picture instead of a face
  icon(cv, s) { const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H); const q = g.createRadialGradient(W / 2, H * 0.4, 4, W / 2, H / 2, W * 0.7); q.addColorStop(0, '#7f9ac8'); q.addColorStop(1, '#33425f'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.font = Math.round(H * 0.68) + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, W / 2, H * 0.55); }

  /* ---------- a line, a title, a cut scene ---------- */
  say(who, key, a) {
    const c = this.c, s = c.t(key, this.args(a || [])), h = voice.say(key, who, s), e = this.s; e.hidden = false; const b = e.querySelector('b'); b.textContent = this.nameOf(who); b.style.color = CAST[who] ? CAST[who].ink : '#ffe9a8'; e.querySelector('span').textContent = ''; if (this.pic !== who) { this.pic = who; const cv = e.querySelector('canvas'); if (CAST[who] && CAST[who].icon) this.icon(cv, CAST[who].icon); else if (CAST[who] || /^p\d$/.test(who)) c.booth.want(cv, this.lookOf(who), 'head'); } e.classList.add('on'); this.typ = { s, h, t: 0, n: -1, len: h.ms / 1000 + 0.3 };
  }
  show(html, cls, t) { const e = this.card; e.className = cls; e.innerHTML = html; e.hidden = false; e.style.opacity = 1; this.cardT = t; }
  play(id, a) {
    const w = this.w, cine = this.c.cine, mk = CUTS[id]; if (!mk) { w.saga.env.cut.on = false; return; } { const st = this.state(); if (st) this.people(0, st, []); } this.typ = null; this.s.classList.remove('on'); voice.stop(); this.cutting = id; const V = { w, ui: this, man: k => this.bean(k), car: n => { const v = w.saga.cars[n]; return v ? v.mesh : null; }, at: (m, x, y, z) => { m.updateMatrixWorld(); return new V3(x, y, z).applyMatrix4(m.matrixWorld); }, me: () => this.me || new V3(), f: (x, z) => w.saga.floor(x, z), thing: n => { const q = w.saga.things[n]; return q && q.tr.mesh; } };
    this.card.hidden = true; this.cardT = 0; cine.play(mk(V, ...a).map(s => s.cam ? { ...s, cam: this.clear(s.cam) } : s), { onEnd: () => { if (this.cutting === id) { this.cutting = null; if (!this.c.client() && w.saga) w.saga.env.cut.on = false; } } });
  }
  // a picture is never taken from inside a house: if something stands in between, the camera goes round until it sees its subject
  clear(f) {
    let a = null, k1 = 1, far = false; const w = this.w, q = {}, see = (c, t, p) => { const x = p.x - t.x, y = p.y - t.y, z = p.z - t.z, l = Math.hypot(x, y, z); if (l < 0.7) return 1; const o = Math.min(0.45, l * 0.3), h = w.pw.castRay(new R.Ray({ x: t.x + x / l * o, y: t.y + y / l * o, z: t.z + z / l * o }, { x: x / l, y: y / l, z: z / l }), l - o + 0.35, true, XF); return h ? Math.max(0.05, (h.timeOfImpact + o - 0.35) / l) : 1; }, turn = (c, b) => { if (b) { const x = c.p.x - c.t.x, z = c.p.z - c.t.z; c.p.x = c.t.x + x * C(b) + z * S(b); c.p.z = c.t.z - x * S(b) + z * C(b); } const g = this.w.saga.floor(c.p.x, c.p.z) + 0.25; if (c.p.y < g && g - c.p.y < 2.5) c.p.y = g; return c; }; void q;
    return (k, t) => { const c = f(k, t); if (far || c.free) return c; if (a == null && c.p.distanceTo(c.t) > 48) { far = true; return c; } if (a == null) { let best = -1; for (const b of [0, 0.35, -0.35, 0.75, -0.75, 1.25, -1.25, 1.9, -1.9, 2.6, -2.6]) { const u = turn(f(0.02, 0), b), v = turn(f(0.98, 9), b), s = Math.min(see(u, u.t, u.p), see(v, v.t, v.p)); if (s > best + 0.02) { best = s; a = b; } if (s >= 1) break; } k1 = best; } turn(c, a); if (k1 < 1) { const s = see(c, c.t, c.p); if (s < 1) c.p.lerpVectors(c.t, c.p, s); } return c; };
  }
  event(e, v3, view, fx, locals) {
    const w = this.w, c = this.c, k = e.k; if (!w) return false; if (w.tale && this.taleEvent(e, v3, view, fx, locals)) return true; switch (e.type) {
      case 'sgl': if (k) this.say(...k); else { this.typ = null; this.s.classList.remove('on'); voice.stop(); } return true;
      case 'sgt': this.show(`<small>${c.esc(c.t('sgCh', { n: k + 1 }))}</small><b>${c.esc(c.t('sgc' + (k + 1)))}</b>`, 'title', 5.2); c.sfx('checkpoint', null, 0, 2); return true;
      case 'sgd': { const [m, t, falls, kills] = k, s = Math.max(1, 3 - Math.min(2, falls)); this.show(`<small>${c.esc(c.t('sgDone'))}</small><b>${c.esc(c.t('sgc' + (m + 1)))}</b><p>${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></p><span>⏱ ${c.fmt(t)}${kills ? ' &nbsp; 🎯 ' + kills : ''}${falls ? ' &nbsp; 💀 ' + falls : ''}</span>`, 'done', 5.6); c.sfx('sgwin', null); return true; }
      case 'sgf': if (k !== 'sgDead') this.show(`<small>${c.esc(c.t('sgFail'))}</small><b>${c.esc(c.t(k))}</b>`, 'fail', 3.6); c.sfx('dead', null); return true;
      case 'sgr': c.sfx('respawn', null); return true;
      case 'sgc': this.play(k[0], k.slice(1)); return true;
      case 'sge': this.card.hidden = true; this.cardT = 0; if (this.cutting) { this.cutting = null; if (c.cine.active) c.cine.finish(true); } return true;
      case 'sgm': c.music(k); return true;
      case 'sgp': fx.puff(v3, 14, '#efe6ff', 2.2, 0.16); return true;
      case 'sga': fx.puff(v3.clone().setY(e.y + 0.9), 3, '#ff5a62', 0.8, 0.08); c.sfx('alarm1', v3, 0, 0); if (view) c.say(view, '!', 1.1); return true;
      case 'sgy': for (const L of locals) { L.yaw = +k || 0; L.pitch = 0; } return true;
      case 'sgend': if (c.credits) c.credits(); return true;
      case 'sgb': c.cine.fade('#05070d', k ? 1 : 0, k ? 0.32 : 0.55); return true;
      case 'sgw': c.sfx('crash', v3, 0, 1); fx.puff(v3, 14, '#55565c', 2.6, 0.24); return true;
      case 'sgx': { const r = k; c.sfx('sgboom', v3, 0, 1); fx.boom(v3, r); for (const L of locals) { const q = w.views.get(L.id); if (q) c.shake(L.id, cl(1.2 - q.root.position.distanceTo(v3) / 26, 0, 1)); } return true; }
      case 'sgfx': if (CUTS._fx && CUTS._fx[k[0]]) CUTS._fx[k[0]](this, v3 && v3.clone ? v3.clone() : null, fx, ...k.slice(1)); return true;
    } return false;
  }
}
void mix; void glowTex;
