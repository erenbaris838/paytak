// Story mode: cutscenes (letterbox, subtitles, camera moves), balloon trips between islands, prologue, finale and credits.
import { THREE, CharacterView, balloonMesh, stormCloudMesh, boltMesh } from './gfx.js';
import { lighthouseTower } from './levels.js';

const V3 = THREE.Vector3, PI = Math.PI;
const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const clamp01 = k => Math.max(0, Math.min(1, k));

// narration per chapter (keys live in lang2.js). The order of levels is the story order.
export const STORY = {
  meadow: { intro: ['st_m1', 'st_m2'], outro: 'st_m3', wake: true },
  windmill: { intro: ['st_w1', 'st_w2'], outro: 'st_w3' },
  castle: { intro: ['st_c1', 'st_c2'], outro: 'st_c3' },
  storm: { intro: ['st_s0', 'st_s1', 'st_s2'], outro: 'st_s3', villain: 'st_s0' },
  lighthouse: { intro: ['st_l1', 'st_l2'] }
};

/* ---------------- prologue scene (built like a level) ---------------- */
export const PROLOGUE = { id: 'prologue', theme: 'dusk', music: 6, build: buildPrologue };
function buildPrologue(B) {
  B.killY = -60;
  B.island(0, 0, 0, 18, 16, { h: 2.4 }); lighthouseTower(B, 0, 0, 1.5);
  B.tree(-6, 0, -5, 1); B.tree(6.5, 0, -4.5, 0.9, 'pine'); B.lamp(-4, 0, 5); B.lamp(4, 0, 5);
  B.checkpoint(0, 0, 6, 0, { w: 6, d: 3, hidden: true });
  const ring = [[-26, 4, 18, 12, 10], [28, -2, 22, 13, 11], [10, 6, 44, 11, 9], [-16, -6, 40, 14, 11], [34, 8, -18, 10, 9], [-34, 2, -14, 12, 10], [0, -8, -36, 13, 11], [-8, 10, 62, 9, 8]];
  for (const r of ring) B.decoIsland(...r);
  for (const g of B.decos) g.userData.home = g.position.clone();
  const cloud = stormCloudMesh(1.8); cloud.position.set(-70, 34, 95); cloud.userData.noBatch = true; B.root.add(cloud); B.villain = cloud;
  B.anim.push(t => cloud.userData.tick(t));
  B.finished = true; // lamp starts lit
}

/* ---------------- puppets: cosmetic copies of the players (riding the balloon) ---------------- */
class Puppets {
  constructor(scene, roster, faces) {
    this.list = roster.slice(0, 4).map((r, i) => ({ v: new CharacterView(scene, Object.assign({}, r.look || {}, { c: r.color, hat: (r.look && r.look.hat) || r.hat, face: faces[r.id] || null }), null), i, ph: Math.random() * 6 }));
    this.t = 0;
  }
  // stand them in the basket of balloon group g
  update(g, dt, wave = true) {
    this.t += dt; const n = this.list.length, q = g.quaternion, base = g.position;
    for (const P of this.list) {
      const a = (P.i - (n - 1) / 2) * 0.5, off = new V3(Math.sin(a) * 0.45, 0.72, Math.cos(a) * 0.45 - 0.1).applyQuaternion(q);
      const pos = base.clone().add(off), yaw = Math.atan2(off.x, off.z) * 0.3 + g.rotation.y;
      const up = wave ? Math.sin(this.t * 9 + P.ph) * 0.15 : 0, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
      const hands = [-1, 1].map(s => new V3(pos.x + rx * s * 0.42 + fx * 0.15, pos.y + 0.75 + (s > 0 ? up : -up), pos.z + rz * s * 0.42 + fz * 0.15));
      P.v.update({ pos, yaw, vel: new V3(), gvel: new V3(), ground: true, hands, grab: [false, false], dizzy: false, cheer: wave, look: 0.2, lookYaw: yaw, flop: false, rot: null, emote: 0, launched: false }, dt);
    }
  }
  dispose() { for (const P of this.list) P.v.dispose(); this.list = []; }
}
function setViewsVisible(w, on) { if (!w) return; for (const v of w.views.values()) { v.root.visible = on; v.limbs.visible = on; } }

/* ---------------- the cutscene player ---------------- */
export class Cine {
  constructor(env) {
    this.env = env; this.cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 900); this.active = false; this.shots = []; this.i = 0; this.t = 0;
    this.el = document.getElementById('cine'); this.sub = document.getElementById('sub'); this.fadeEl = document.getElementById('fade');
  }
  // shots: [{ dur, cam(k, t) -> { p, t, fov }, line, who, enter(), tick(k, dt), exit() }]
  play(shots, o = {}) {
    if (this.active) this.finish(true);
    this.shots = shots; this.o = o; this.i = -1; this.t = 0; this.active = true; this.lineAt = -1;
    this.el.hidden = false; requestAnimationFrame(() => this.el.classList.add('on')); const sk = this.el.querySelector('.skipc'); if (sk) sk.textContent = this.env.t('skip');
    this.next();
    return new Promise(res => { this.res = res; });
  }
  next() {
    const prev = this.shots[this.i]; if (prev && prev.exit) prev.exit();
    this.i++; this.t = 0;
    const s = this.shots[this.i]; if (!s) { this.finish(false); return; }
    if (s.enter) s.enter();
    if (s.line) this.say(s.line, s.who); else if (s.line === null) this.say(null);
  }
  say(key, who) {
    const e = this.env, sub = this.sub;
    if (!key) { sub.classList.remove('show'); return; }
    const txt = e.t(key), name = who === 'villain' ? e.t('st_cloud') : '';
    sub.innerHTML = `${name ? `<b>${name}</b>` : ''}<span></span>`; sub.classList.toggle('villain', who === 'villain'); sub.classList.add('show');
    this.typ = { el: sub.querySelector('span'), txt, n: 0 };
    e.sfx(who === 'villain' ? 'villain' : 'narr', null, 0, Math.ceil(txt.length / 9));
  }
  update(dt) {
    if (!this.active) return false;
    const s = this.shots[this.i]; if (!s) return false;
    this.t += dt; const k = clamp01(this.t / s.dur);
    if (this.typ && this.typ.n < this.typ.txt.length) { this.typ.n = Math.min(this.typ.txt.length, this.typ.n + dt * 42); this.typ.el.textContent = this.typ.txt.slice(0, Math.floor(this.typ.n)); }
    if (s.tick) s.tick(k, dt, this.t);
    if (s.cam) { const c = s.cam(k, this.t); this.cam.position.copy(c.p); this.cam.lookAt(c.t); this.cam.fov = c.fov || 55; this.cam.updateProjectionMatrix(); this.env.gfx.focusShadow(c.t, c.span || 30); }
    if (this.t >= s.dur) this.next();
    return this.active;
  }
  skip() { if (!this.active) return; this.finish(true); }
  finish(skipped) {
    if (!this.active) return;
    const cur = this.shots[this.i]; if (cur && cur.exit && skipped) cur.exit();
    if (skipped && this.o.onSkip) this.o.onSkip();
    this.active = false; this.typ = null; this.sub.classList.remove('show'); this.el.classList.remove('on'); setTimeout(() => { if (!this.active) this.el.hidden = true; }, 500);
    const r = this.res; this.res = null; if (this.o.onEnd) this.o.onEnd(skipped); if (r) r(skipped);
  }
  // full-screen fades (colour, target opacity, seconds)
  fade(color, to, secs) {
    const f = this.fadeEl; f.style.background = color; f.style.transition = `opacity ${secs}s ease`; f.hidden = false;
    requestAnimationFrame(() => { f.style.opacity = to; });
    return new Promise(r => setTimeout(() => { if (to === 0) f.hidden = true; r(); }, secs * 1000 + 30));
  }
}

/* ---------------- shot builders ---------------- */
const cpOf = (w, i = 0) => { const c = w.checkpoints[i] || w.checkpoints.find(Boolean); return new V3(c.x, c.y, c.z); };
const exitOf = w => { const z = w.zones.find(q => q.kind === 'exit' || q.kind === 'lantern'); return z ? new V3(z.x, z.y, z.z) : cpOf(w, w.checkpoints.length - 1); };
// camera flies over the whole level, from the goal back to the start
function flyover(w) {
  const pts = [exitOf(w), ...w.checkpoints.filter(Boolean).map(c => new V3(c.x, c.y, c.z)).reverse()];
  const cam = new THREE.CatmullRomCurve3(pts.map((p, i) => p.clone().add(new V3(9 - i * 0.6, 11 - i * 0.5, 9))), false, 'centripetal');
  const look = new THREE.CatmullRomCurve3(pts.map(p => p.clone().add(new V3(0, 1, 0))), false, 'centripetal');
  return k => { const e = ease(k); return { p: cam.getPoint(e), t: look.getPoint(Math.min(1, e + 0.06)), fov: 58, span: 40 }; };
}
function orbit(c, r, h, a0, a1) { return k => { const a = a0 + (a1 - a0) * ease(k); return { p: new V3(c.x + Math.sin(a) * r, c.y + h, c.z + Math.cos(a) * r), t: c.clone().add(new V3(0, 1.2, 0)), fov: 52 }; }; }

// level intro: the heroes arrive by balloon (or wake up in the meadow), then the camera shows the way
export function introShots(env, w, id) {
  const st = STORY[id]; if (!st) return [];
  const sp = cpOf(w, 0), L = sp.clone().add(new V3(0, 0, -2.9)), lines = st.intro;
  const fly = flyover(w), shots = [];
  if (st.wake) {
    const ps = () => w.players;
    shots.push({ dur: 4.6, line: lines[0], enter: () => { for (const p of ps()) { p.startFlop(30); p.flopT = 2; } setTimeout(() => { for (const v of w.views.values()) v.say('Zzz…', 3); }, 400); },
      cam: k => ({ p: sp.clone().add(new V3(3.4 - k * 0.8, 1.3 + k * 0.3, 3.6)), t: sp.clone().add(new V3(0, 0.2, 0)), fov: 46, span: 16 }) });
    shots.push({ dur: 5.4, line: lines[1], cam: fly });
    shots.push({ dur: 2.4, line: null, enter: () => { for (const p of ps()) p.getUp(); setTimeout(() => { for (const v of w.views.values()) v.say('!', 1.2); }, 150); },
      cam: k => ({ p: sp.clone().add(new V3(4.5, 2.4, 6.5)), t: sp.clone().add(new V3(0, 0.9, 0)), fov: 50, span: 18 }) });
    return shots;
  }
  // balloon arrival from the previous island
  const b = balloonMesh(...BALLOON_COL[id] || []); b.visible = false; env.gfx.scene.add(b);
  const S = L.clone().add(new V3(-22, 24, -46)), M = L.clone().add(new V3(-7, 9, -15));
  const path = new THREE.CatmullRomCurve3([S, M, L.clone().add(new V3(0, 2.2, 0)), L.clone()], false, 'centripetal');
  const pup = new Puppets(env.gfx.scene, env.roster(), env.faces());
  const pos = k => path.getPoint(Math.min(1, k)); let bk = 0;
  const place = (k, dt) => { bk = k; const p = pos(k), q = pos(Math.min(1, k + 0.02)); b.position.copy(p); b.rotation.y = Math.atan2(q.x - p.x, q.z - p.z) * 0.3 + Math.sin(performance.now() / 900) * 0.05; b.userData.flame.scale.setScalar(0.8 + Math.random() * 0.4); pup.update(b, dt); };
  const cleanup = () => { pup.dispose(); setViewsVisible(w, true); env.gfx.scene.remove(b); };
  let li = 0;
  // the villain gets the first word, face to face
  if (st.villain && lines[0] === st.villain && w.villain) {
    shots.push({ dur: 4.6, line: lines[0], who: 'villain', enter: () => { setViewsVisible(w, false); env.sfx('thunder'); env.gfx.lightning = 0.6; },
      cam: k => { const c = w.villain.position; return { p: c.clone().add(new V3(4 - k * 3, -4.5, -19 + k * 4)), t: c.clone().add(new V3(0, 0.4, 0)), fov: 48, span: 40 }; } });
    li = 1;
  }
  shots.push({ dur: 4.6, line: lines[li], who: 'narr', enter: () => { b.visible = true; setViewsVisible(w, false); }, tick: (k, dt) => place(k * 0.55, dt),
    cam: () => ({ p: b.position.clone().add(new V3(7.5, 1.6, 7)), t: b.position.clone().add(new V3(0, 2.6, 0)), fov: 50, span: 30 }) });
  const m = lines.length - 1 - li;
  for (let i = 1; i <= m; i++) shots.push({ dur: i === m ? 5.2 : 4.2, line: lines[li + i], who: 'narr', tick: (k, dt) => place(0.55 + ((i - 1 + k) / m) * 0.38, dt), cam: k => fly(Math.min(1, (i - 1 + k) / m)) });
  shots.push({ dur: 2.6, line: null, tick: (k, dt) => { place(Math.max(bk, 0.93 + k * 0.07), dt); if (k >= 1 && pup.list.length) { for (const P of pup.list) env.gfx.fx.puff(P.v.root.position, 6, '#ffffff', 1.4, 0.14); pup.dispose(); setViewsVisible(w, true); } },
    cam: k => ({ p: L.clone().add(new V3(5.5 - k, 3.2, 9)), t: L.clone().add(new V3(0, 1.6, 0)), fov: 52, span: 20 }), exit: () => { pup.dispose(); setViewsVisible(w, true); } });
  shots.cleanup = cleanup; shots.balloon = b;
  return shots;
}
const BALLOON_COL = { windmill: ['#4f9dff', '#ffffff'], castle: ['#ff6b57', '#ffd04d'], storm: ['#a67cff', '#ffd04d'], lighthouse: ['#3fcf86', '#ffffff'] };

// level outro: celebrate at the goal, then float off toward the next island
export function outroShots(env, w, id) {
  const st = STORY[id]; if (!st || !st.outro) return [];
  const E = exitOf(w), b = balloonMesh('#ff8a5b', '#ffffff'); b.visible = false; env.gfx.scene.add(b);
  const pup = new Puppets(env.gfx.scene, env.roster(), env.faces()), start = E.clone().add(new V3(0, 0, 2.6));
  let fadeStarted = false;
  const shots = [
    { dur: 3.6, line: st.outro, cam: orbit(E, 7, 3.2, -0.6, 0.6) },
    { dur: 5, line: null, enter: () => { b.visible = true; setViewsVisible(w, false); for (const v of w.views.values()) env.gfx.fx.puff(v.root.position, 8, '#ffffff', 1.4, 0.14); },
      tick: (k, dt) => { const e = k * k; b.position.copy(start).add(new V3(e * 6, e * 26, e * 40)); b.rotation.y = 0.2; b.userData.flame.scale.setScalar(1 + Math.random() * 0.5); pup.update(b, dt); if (k > 0.72 && !fadeStarted) { fadeStarted = true; env.cine.fade('#ffffff', 1, 1.2); } },
      cam: k => ({ p: E.clone().add(new V3(-6, 2 + k * 6, -9 + k * 4)), t: b.position.clone().add(new V3(0, 2.5, 0)), fov: 55, span: 30 }) }
  ];
  shots.cleanup = () => { pup.dispose(); env.gfx.scene.remove(b); setViewsVisible(w, true); };
  return shots;
}

// prologue: the lighthouse, the thief, the islands drifting apart
export function prologueShots(env, w) {
  const L = new V3(0, 14, 1.5), cloud = w.villain;
  let bolt = null, spark = null, sparkT = 0;
  const drift = k => { for (const g of w.decos || []) { const h = g.userData.home; if (!h) continue; const d = new V3(h.x, 0, h.z).normalize(); g.position.set(h.x + d.x * k * 26, h.y - k * 8 + Math.sin(k * 3 + h.x) * 2, h.z + d.z * k * 26); } };
  return [
    { dur: 5.2, line: 'st_p1', cam: k => { const a = 0.4 + k * 0.5; return { p: new V3(Math.sin(a) * 58, 26 - k * 4, Math.cos(a) * 58), t: new V3(0, 6, 4), fov: 50, span: 60 }; } },
    { dur: 4.8, line: 'st_p2', cam: k => ({ p: new V3(9 - k * 3, 13 + k * 2, 14), t: L, fov: 48, span: 30 }) },
    { dur: 4.6, line: 'st_p3', enter: () => { env.sfx('thunder'); env.gfx.lightning = 0.5; }, tick: k => { cloud.position.lerpVectors(new V3(-70, 34, 95), new V3(-9, 25, 12), ease(k)); cloud.lookAt(L.x, cloud.position.y, L.z); }, cam: k => ({ p: new V3(10, 11, -20), t: cloud.position.clone().lerp(L, 0.45), fov: 58, span: 40 }) },
    { dur: 3.8, line: 'st_pv', who: 'villain', enter: () => {
        bolt = boltMesh(cloud.position.clone().add(new V3(2, -2, 0)), L.clone()); env.gfx.scene.add(bolt); env.gfx.lightning = 1; env.sfx('zap', L); w.finished = false;
        spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 2), new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#ffc94a', emissiveIntensity: 4 })); spark.position.copy(L); env.gfx.scene.add(spark); sparkT = 0;
      },
      tick: (k, dt) => { if (bolt && k > 0.2) { env.gfx.scene.remove(bolt); bolt = null; } if (k < 0.2) env.gfx.lightning = 1; sparkT += dt; if (spark) { spark.position.lerpVectors(L, cloud.position, ease(clamp01(sparkT / 1.6))); if (sparkT > 1.6) { env.gfx.scene.remove(spark); spark = null; } } },
      cam: k => ({ p: new V3(26 + k * 3, 19, 22), t: L.clone().lerp(cloud.position, 0.45 + k * 0.2), fov: 54, span: 40 }), exit: () => { if (bolt) env.gfx.scene.remove(bolt); if (spark) env.gfx.scene.remove(spark); bolt = spark = null; } },
    { dur: 5.2, line: 'st_p4', tick: k => { drift(ease(k)); cloud.position.lerpVectors(new V3(-8, 26, 10), new V3(60, 50, 180), ease(k)); }, cam: k => ({ p: new V3(Math.sin(1.2 + k * 0.3) * (60 + k * 25), 34 + k * 10, Math.cos(1.2 + k * 0.3) * (60 + k * 25)), t: new V3(0, 4, 0), fov: 50, span: 70 }) },
    { dur: 3.8, line: 'st_p5', enter: () => env.cine.fade('#0b1020', 1, 3.2), cam: k => ({ p: new V3(0, 40 + k * 6, 70), t: new V3(0, 0, 0), fov: 50, span: 70 }) }
  ];
}

// finale: the light returns and the islands come home
export function finaleShots(env, w) {
  const top = (() => { const z = w.zones.find(q => q.kind === 'lantern'); return z ? new V3(z.x, z.y, z.z) : exitOf(w); })();
  const decos = (w.decos || []).map(g => ({ g, h: g.position.clone() }));
  const pull = k => { for (const d of decos) { const to = new V3(top.x + (d.h.x - top.x) * 0.55, top.y - 10 + (d.h.y - top.y + 10) * 0.4, top.z + (d.h.z - top.z) * 0.55); d.g.position.lerpVectors(d.h, to, ease(k)); } };
  if (w.farLamp) w.farLamp.material.emissiveIntensity = 4;
  return [
    { dur: 4.6, line: 'st_f1', cam: k => ({ p: top.clone().add(new V3(Math.sin(k * 1.2) * (8 + k * 12), 2 + k * 6, Math.cos(k * 1.2) * (8 + k * 12))), t: top.clone(), fov: 55, span: 40 }) },
    { dur: 5.6, line: 'st_f2', tick: k => pull(k), cam: k => ({ p: top.clone().add(new V3(-40 + k * 10, 16 + k * 4, -30)), t: top.clone().add(new V3(0, -6, 8)), fov: 55, span: 70 }) },
    { dur: 4.6, line: 'st_f3', enter: () => { for (let i = 0; i < 5; i++) env.gfx.fx.confetti(top.clone().add(new V3((Math.random() - 0.5) * 10, 6, (Math.random() - 0.5) * 10)), 50); }, cam: k => ({ p: top.clone().add(new V3(4.5, 1.2 + k * 0.6, 5.5)), t: top.clone().add(new V3(0, 0.6, 0)), fov: 50, span: 20 }), exit: () => pull(1) }
  ];
}

/* ---------------- credits ---------------- */
export function rollCredits(env, names) {
  const el = document.getElementById('credits'), t = env.t, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  el.innerHTML = `<div class="roll"><h1>Paytak</h1><p>${esc(t('cr_game'))}</p><h3>${esc(t('cr_heroes'))}</h3>${names.map(n => `<p>${esc(n)}</p>`).join('')}<h3>${esc(t('cr_made'))}</h3><p>Miava</p><h3>${esc(t('cr_tech'))}</h3><p>three.js · Rapier · PeerJS</p><h2>${esc(t('cr_end'))}</h2><p>${esc(t('thanks'))}</p></div><div class="skipc">${esc(t('skip'))}</div>`;
  el.hidden = false;
  return new Promise(res => {
    let done = false; const end = () => { if (done) return; done = true; el.hidden = true; el.innerHTML = ''; removeEventListener('keydown', key, true); el.removeEventListener('pointerdown', end); res(); };
    const key = e => { if (['Escape', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); end(); } };
    addEventListener('keydown', key, true); el.addEventListener('pointerdown', end);
    el.querySelector('.roll').addEventListener('animationend', end);
    env.skipCredits = end;
  });
}
