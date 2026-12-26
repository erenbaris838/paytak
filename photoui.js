// Holding a photo up to the world: the view slides forward to the player's eyes, the picture hangs in front of them at exactly
// the size it was taken at, and one click later it is no longer a picture. Works for every player on this screen.
import { THREE } from './gfx.js';
import { EYE, poseMatrix, photoGroup } from './photo.js';
import { keyEdge, pads } from './input.js';
import { GRIP } from './persp.js';

const V3 = THREE.Vector3, FOV = 64, D = 0.34, smooth = k => k * k * (3 - 2 * k);
export class PhotoUI {
  // env: { gfx, t, sfx, dev(), ask(id, op), locals() }
  constructor(env) { this.env = env; this.w = null; this.tap = {}; this.prev = {}; this.el = document.getElementById('photo'); this.html = '';
    this.el.addEventListener('pointerdown', e => { const b = e.target.closest('[data-a]'); if (!b) return; e.preventDefault(); e.stopPropagation(); this.tap[b.dataset.a] = b.dataset.i || true; }); }
  get P() { return this.w && this.w.photo && !this.w.photo.plain ? this.w.photo : null; }
  attach(w) { this.w = w; for (const c of this.cards || []) this.env.gfx.scene.remove(c.g); this.cards = []; this.html = ''; this.el.hidden = true; if (this.P) this.develop(); }
  // every picture gets its print: a live shot when it was just taken here, otherwise its scene set up in the studio
  develop(live) { const P = this.P, G = this.env.gfx; if (!P) return; if (this.skyFor !== this.w) { this.skyFor = this.w; G.skyTick(0); }
    // pictures that are used up keep their print for a while (you may rewind), then let go of it
    this.texs = (this.texs || []).filter(t => t.w === this.w || (t.tex.dispose(), false)); const old = this.texs.filter(t => t.it.used); while (this.texs.length > 14 && old.length) { const t = old.shift(); if (P.items.some(i => !i.used && i.tex === t.tex)) continue; this.texs.splice(this.texs.indexOf(t), 1); t.tex.dispose(); if (t.it.tex === t.tex) t.it.tex = null; }
    for (const it of P.items) if (it.kind === 'pic' && !it.tex && !it.used) { it.tex = G.photoTex(); this.texs.push({ w: this.w, it, tex: it.tex }); if (live === it && it.shot) { const keep = new Set([...[...P.cells.values()].map(c => c.mesh).filter(m => !m.userData.nocap), P.leafMesh, P.core, P.green, ...P.ents.map(e => e.tr.mesh), ...P.items.map(i => i.view)]); const people = new Set(); if (!it.given || it.only) for (const v of this.w.views.values()) { people.add(v.root); if (v.limbs) people.add(v.limbs); } const hide = G.scene.children.filter(o => o !== G.level && o !== G.sky && !o.isLight && o.type !== 'Object3D' && !people.has(o)); let extra = null; if (it.only) { hide.push(...this.w.root.children); extra = photoGroup(it.c, this.w.M, G); extra.applyMatrix4(poseMatrix(it.shot)); G.scene.add(extra); } else hide.push(...this.w.root.children.filter(o => !keep.has(o))); G.lensShot(it.tex, poseMatrix(it.shot), it.fov, hide, it.far + 0.5); if (extra) G.scene.remove(extra); } else { const g = photoGroup(it.c, this.w.M, G); for (const p of it.c.pics) { if (!p.from.tex) { p.from.tex = G.photoTex(); this.texs.push({ w: this.w, it: p.from, tex: p.from.tex }); G.studio(p.from.tex, photoGroup(p.from.c, this.w.M, G), p.from.fov, p.from.style); } const b = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.24), new THREE.MeshBasicMaterial({ color: '#e9e5da' })), q = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), new THREE.MeshBasicMaterial({ map: p.from.tex.texture })); b.position.y = 1.05; q.position.set(0, 1.12, 0.02); const h = new THREE.Group(); h.add(b, q); h.applyMatrix4(p.m); g.add(h); } for (let k = it.c.pics.some(p => p.from === it) ? 4 : 1; k > 0; k--) G.studio(it.tex, g, it.fov, it.style); } it.thumb = null; P.show(it); }
    // a picture from the friend: it lies on top
    if (live && live.given) for (const L of this.env.locals()) if (L.id === live.own) { const n = this.inv(L.id).indexOf(live); if (n >= 0) { const S = L.ph || (L.ph = { on: false, k: 0, sel: 0, rot: 0, ra: 0, fade: null }); if (!S.on) S.sel = n; } this.env.got && this.env.got(); } }
  inv(id) { if (!this.P) return []; const v = this.w.views && this.w.views.get(id), me = v && { cur: { p: v.root.position } }, L = this.P.items.filter(i => i.own === id && !i.used && this.P.here(i, me)); return this.w.persp ? [GRIP, ...L] : L; }
  // everything on its way to the host
  px(id) { return op => this.env.askPx(id, op); }
  pad(L, b) { const ps = pads().filter(p => L.dev === 'any' || 'gp' + p.index === L.dev), p = ps[0], now = !!(p && p.buttons[b] && (p.buttons[b].pressed || p.buttons[b].value > 0.4)), k = L.id + ':' + b, was = this.prev[k]; this.prev[k] = now; return now && !was; }
  // called with this frame's input before it moves the player; takes over the hands while a photo is up
  input(L, o, dt) {
    const P = this.P; if (!P || !P.ready) { L.ph = null; return; } const S = L.ph || (L.ph = { on: false, k: 0, sel: 0, rot: 0, ra: 0, fade: null }), km = L.dev === 'km' || L.dev === 'any', T = this.tap, first = L.idx === 0, inv = this.inv(L.id), E = this.env;
    const use = !!o.use && !S.useWas; S.useWas = !!o.use; o.use = false; const rt = this.pad(L, 7), lb = this.pad(L, 4), rb = this.pad(L, 5), b = this.pad(L, 1), dl = this.pad(L, 14), dr = this.pad(L, 15), dd = this.pad(L, 13);
    if ((km && (keyEdge('KeyX') || keyEdge('Backspace'))) || dd || (first && T.undo)) { if (P.hist.length) { E.ask(L.id, { k: 'undo' }); E.sfx('rewind'); S.on = false; S.fade = null; } else E.sfx('unpress'); }
    if (S.fade) { o.mx = o.my = o.lookX = o.lookY = 0; o.gl = o.gr = o.jump = false; return; }
    if (first && T.pick != null) { const i = +T.pick; if (S.on && S.sel === i) S.on = false; else { S.sel = i; S.on = true; S.level = true; } }
    if (use || (first && T.raise)) { if (!inv.length) { if (use) E.sfx('unpress'); } else { S.on = !S.on; S.level = S.on; S.rot = 0; S.ra = 0; E.sfx(S.on ? 'click' : 'unpress'); } }
    if (S.on && ((km && keyEdge('M2')) || b)) S.on = false; if (S.on && !inv.length) S.on = false; if (!S.on || (inv[S.sel % inv.length] || {}).kind !== 'grip') { if (this.w.persp && this.w.persp.hold.has(L.id)) this.w.persp.letGo(L.id, this.px(L.id)); } if (!S.on) return;
    let d = 0; if (o.zoom) d = Math.sign(o.zoom); if (dl) d = -1; if (dr) d = 1; if (d) { S.sel += d; S.rot = 0; S.ra = 0; E.sfx('tick'); } o.zoom = 0; if (km) for (let i = 1; i < 10; i++) if (keyEdge('Digit' + i) && inv[i - 1]) { S.sel = i - 1; S.rot = S.ra = 0; } S.sel = (S.sel % inv.length + inv.length) % inv.length; const it = inv[S.sel];
    const q = (km && keyEdge('KeyQ')) || lb ? 1 : (km && keyEdge('KeyE')) || rb || (first && T.turn) ? -1 : 0; if (q && it.kind === 'grip') { this.w.persp.turn(L.id, q); E.sfx('tick'); } if (q && it.kind === 'pic') { S.rot = (S.rot + q + 4) % 4; S.ra += q * Math.PI / 2; E.sfx('tick'); }
    o.gl = o.gr = o.flop = false; o.emote = 0; if (S.level) { L.pitch += -L.pitch * Math.min(1, dt * 14); if (Math.abs(L.pitch) < 0.004 || Math.abs(o.lookY) > 0.01) { if (Math.abs(L.pitch) < 0.03) L.pitch = 0; S.level = false; } }
    if ((km && keyEdge('M0')) || rt || (first && T.shoot)) { if (S.k < 0.97) return; const pose = this.pose(L), r = P.aligned(pose); if (it.kind === 'grip' && (r < 0 || this.w.persp.hold.has(L.id) || this.w.persp.target(pose))) { const a = this.w.persp.click(L.id, pose, this.px(L.id)); if (!a) E.sfx('unpress'); return; }
      if (r >= 0) { E.ask(L.id, { k: 'riddle', i: r }); S.on = false; E.sfx('checkpoint'); return; }
      if (it.kind === 'eye') { E.sfx('unpress'); return; }
      if (it.kind === 'cam') { if (it.film < 1 || this.w.rtime - (S.shotAt ?? -9) < 0.5) { E.sfx('unpress'); return; } S.shotAt = this.w.rtime ?? 0; E.ask(L.id, { k: 'shoot', it: it.id, pose }); S.flash = 1; E.sfx('shutter'); return; }
      S.fade = { t: 0, it, pose: pose.slice(), sent: false }; E.sfx('place'); }
  }
  pose(L) { const c = L.cam.position, r = x => Math.round(x * 1e4) / 1e4, it = this.inv(L.id)[L.ph.sel]; return [r(c.x), r(c.y), r(c.z), r(L.yaw), r(Math.abs(L.pitch) < 0.045 ? 0 : L.pitch), it && it.kind === 'pic' ? L.ph.rot : 0]; }
  card(L) { let c = (this.cards || (this.cards = []))[L.idx]; if (c) return c; const lay = 12 + L.idx, m = o => Object.assign(new THREE.MeshBasicMaterial(Object.assign({ transparent: true, fog: false, toneMapped: false, depthFunc: THREE.AlwaysDepth }, o)), {}), g = new THREE.Group(), fr = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m({ color: '#efeadf' })), pic = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m({})), edge = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, depthFunc: THREE.AlwaysDepth, fog: false, toneMapped: false }));
    const line = new THREE.LineLoop(edge.geometry, edge.material); fr.renderOrder = 1000; pic.renderOrder = 1001; line.renderOrder = 1002; g.add(fr, pic, line); g.traverse(o => { o.layers.set(lay); o.frustumCulled = false; }); this.env.gfx.scene.add(g); return this.cards[L.idx] = { g, fr, pic, line, lay }; }
  // after the usual camera has been placed: slide it to the eyes and hang the picture up
  camera(L, v, dt) {
    const S = L.ph, P = this.P; if (!P || !S) return; const c = this.card(L), cam = L.cam, F = S.fade; S.k = Math.max(0, Math.min(1, S.k + ((S.on || F) ? dt * 4.6 : -dt * 2.6))); const k = smooth(S.k), eye = this._e || (this._e = new V3()); eye.copy(v.root.position); eye.y += EYE;
    cam.layers.enable(c.lay); this.body(v, k > 0.72, L);
    if (F) { F.t += dt; const [x, y, z, a, b] = F.pose; cam.position.set(x, y, z); cam.rotation.set(0, 0, 0); cam.lookAt(x + Math.sin(a) * Math.cos(b), y + Math.sin(b), z + Math.cos(a) * Math.cos(b)); if (!F.sent) { F.sent = true; this.env.ask(L.id, { k: 'place', it: F.it.id, pose: F.pose }); } if (F.t > 0.62) { S.fade = null; S.on = false; S.rot = S.ra = 0; } }
    else if (k > 0) { cam.position.lerp(eye, k); if (S.on && Math.abs(L.pitch) < 0.045) { cam.lookAt(cam.position.x + Math.sin(L.yaw), cam.position.y + (1 - k) * Math.sin(L.pitch), cam.position.z + Math.cos(L.yaw)); } }
    if (k > 0) cam.fov += (FOV - cam.fov) * k;
    const inv = this.inv(L.id), it = F ? F.it : inv[S.sel], show = k > 0.02 && it; c.g.visible = !!show; if (!show) { S.flash = 0; return; }
    if (it.kind === 'grip' && S.k > 0.6) { const X = this.w.persp, H = X.aim(L.id, this.pose(L), dt); S.seen = H ? 2 : X.target(this.pose(L)) ? 1 : 0; } else S.seen = 0;
    const h = 2 * D * Math.tan(it.fov * Math.PI / 360) * (it.kind === 'grip' ? (S.seen === 2 ? 0.0001 : S.seen ? 0.05 : 0.022) : 1), isPic = it.kind === 'pic'; S.sa = (S.sa ?? 0) + ((S.ra || 0) - (S.sa ?? 0)) * Math.min(1, dt * 14); if (F) S.sa = S.ra;
    cam.updateMatrixWorld(); c.g.position.copy(cam.position); c.g.quaternion.copy(cam.quaternion); c.g.translateZ(-D); c.g.translateY(-(1 - k) * 0.5); c.g.rotateZ(S.sa);
    c.pic.visible = c.fr.visible = isPic; c.pic.scale.set(h, h, 1); c.fr.scale.set(h * 1.09, h * 1.2, 1); c.fr.position.y = -h * 0.045; c.line.visible = !isPic; c.line.scale.set(h, h, 1); if (isPic && it.tex && c.pic.material.map !== it.tex.texture) { c.pic.material.map = it.tex.texture; c.pic.material.needsUpdate = true; }
    const out = F ? Math.max(0, 1 - Math.max(0, F.t - 0.10) / 0.42) : 1; c.pic.material.opacity = out; c.fr.material.opacity = F ? Math.max(0, 1 - F.t / 0.16) : k; const r = S.on && S.k > 0.97 ? P.aligned(this.pose(L)) : -1; S.lined = r >= 0; c.line.material.color.set(S.lined || S.seen === 1 ? '#ffd23f' : '#ffffff'); if (S.lined) c.line.visible = true;
    S.flash = Math.max(0, (S.flash || 0) - dt * 3.5); if (S.flash > 0) this.env.gfx.flash = Math.max(this.env.gfx.flash || 0, S.flash * 1.6);
  }
  body(v, off, L) { if (v._hid === off) return; v._hid = off; const lay = 20 + (L.idx | 0); v.root.traverse(o => { if (off) o.layers.set(lay); else o.layers.set(0); }); if (v.limbs) v.limbs.traverse(o => { if (off) o.layers.set(lay); else o.layers.set(0); }); for (const K of this.env.locals()) if (K !== L) K.cam.layers.enable(lay); }
  // the little prints at the bottom of the screen and what the buttons do
  hud(on) {
    const P = this.P, L = this.env.locals()[0], t = this.env.t; this.tap = {}; if (!P || !on || !L || !L.ph) { if (!this.el.hidden) { this.el.hidden = true; this.html = ''; } return; }
    const inv = this.inv(L.id), S = L.ph, d = this.env.dev(), it = inv[S.sel % Math.max(1, inv.length)]; for (const i of inv) if (i.kind === 'pic' && i.tex && !i.thumb) i.thumb = this.env.gfx.thumb(i.tex);
    const keys = { km: ['R', t('phL'), 'Q/E', t('phRc'), 'X'], gp: ['Y', 'RT', 'LB/RB', 'B', '⬇'], touch: ['🖼️', '✔️', '🔄', '✖️', '↩️'] }[d], key = (a, b) => `<span><kbd>${a}</kbd>${b}</span>`; let h = '';
    if (inv.length) h += `<div class="prints">${inv.map((i, n) => `<button data-a="pick" data-i="${n}" class="${n === S.sel && S.on ? 'on' : ''}">${i.kind === 'cam' ? `<b>📷</b><i>${i.give ? '∞' : i.film}</i>` : i.kind === 'eye' ? '<b>🖼️</b>' : i.kind === 'grip' ? '<b>👁️</b>' : `<img src="${i.thumb || ''}" alt="">`}</button>`).join('')}</div>`;
    const tips = []; if (S.on && it) { if (S.lined) tips.push(key(keys[1], t('phLine'))); else if (it.kind === 'grip') { if (S.seen) tips.push(key(keys[1], t(S.seen === 2 ? 'pxPut' : 'pxTake'))); if (S.seen === 2) tips.push(key(keys[2], t('phTurn'))); } else if (it.kind === 'eye') { /* what it is for, everybody finds out alone */ } else if (it.kind === 'cam') tips.push(key(keys[1], t('phShoot') + (it.give ? '' : ' (' + it.film + ')'))); else { tips.push(key(keys[1], t('phPlace'))); tips.push(key(keys[2], t('phTurn'))); } if (inv.length > 1) tips.push(key(d === 'gp' ? '⬅➡' : d === 'touch' ? '🖼️' : t('phWheel'), t('phNext'))); tips.push(key(keys[3], t('phDown'))); } else if (inv.length) tips.push(key(keys[0], t(it && it.kind === 'grip' ? 'pxEye' : 'phUp'))); if (P.hist.length) tips.push(key(keys[4], t('phUndo')));
    h += `<div class="tips">${tips.join('')}</div>`; if (d === 'touch') h += `<div class="taps">${inv.length ? `<button data-a="raise">🖼️</button>` : ''}${S.on ? `<button data-a="shoot" class="big">${it && it.kind === 'cam' ? '📸' : '✔️'}</button><button data-a="turn">🔄</button>` : ''}${P.hist.length ? '<button data-a="undo">↩️</button>' : ''}</div>`;
    if (h !== this.html) { this.html = h; this.el.innerHTML = h; } this.el.hidden = false; this.el.classList.toggle('up', !!S.on);
  }
}
