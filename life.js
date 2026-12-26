// Health and the end of it (13.0): whoever has none left lies there. A friend can bring him back in time, otherwise he comes back at the next
// safe place. No blood, nothing to look at but somebody lying down. Only where a world says so (w.mortal): the levels know nothing of it.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { Player, World } from './world.js';
import { GUN } from './guns.js';
const P = Player.prototype, W = World.prototype, V3 = THREE.Vector3, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), S = Math.sin, C = Math.cos;
export const HELP_T = 1.7, WAIT = 14, ALONE = 3.6;   // how long bringing somebody back takes, how long he waits for a friend, and without one

P.die = function (dx, dz, by, k, head, far) {
  const w = this.w, g = GUN[k] || { ko: 7, id: 'x' }, c = this.cur.p; if (this.dead) return 0; if (this.seat) w.leaveSeat(this); this.hp = 0; this.safe = 0; this.shield = 0; if (this.itemN > 0 && GUN[this.item]) this.dropGun(2);
  this.dead = { t: 0, help: 0, who: -1, left: 9, j: true }; const f = Math.min(9, g.ko); if (this.flop > 0) this.getUp(true); this.startFlop(99); const b = this.body, v = b.linvel(); b.setLinvel({ x: v.x * 0.5 + dx * f, y: 2.2 + f * 0.25, z: v.z * 0.5 + dz * f }, true); { const q = head ? 11 : 7; b.setAngvel({ x: dz * q, y: (w.rng() - 0.5) * 6, z: -dx * q }, true); }
  this.stats.died = (this.stats.died || 0) + 1; if (by && by !== this) by.stats.kos = (by.stats.kos || 0) + 1; w.ev('die', { x: c.x, y: c.y, z: c.z }, this.slot, [by ? by.slot : -1, k | 0, head ? 1 : 0, Math.round(far || 0)]); if (w.onDie) w.onDie(this, by, k); return 2;
};
const up = P.getUp; P.getUp = function (force) { if (this.dead && !force) { this.flop = 5; return; } return up.call(this); };
P.revive = function (hp, by) { if (!this.dead) return; this.dead = null; this.kod = 0; this.hp = hp; this.hpT = 2.5; this.safe = 2.2; up.call(this); this.w.ev('revive', this.cur.p, this.slot, by ? by.slot : -1); };
P.reborn = function () { const w = this.w, sp = w.safePlace(this); this.dead = null; if (this.flop > 0) up.call(this); if (this.clearFx) this.clearFx(); this.hp = 100; this.teleport(sp.x + (w.rng() - 0.5) * 0.8, sp.y + 0.75, sp.z + (w.rng() - 0.5) * 0.8); this.input.yaw = this.facing = this.respawnYaw = sp.yaw || 0; this.safe = 3; w.ev('reborn', { x: sp.x, y: sp.y + 0.7, z: sp.z }, this.slot); };
P.deadStep = function (dt) {
  const D = this.dead, w = this.w, i = this.input, c = this.cur.p; this.flop = 5; this.flopT = Math.min(this.flopT, 1); this.emote = 0; D.t += dt; const jump = !!i.jump, edge = jump && !D.j; D.j = jump; i.mx = i.mz = 0; i.jump = i.flop = i.gl = i.gr = i.shout = false;
  if (this.foe) { if (D.t > (w.foeGoes || 7) && w.foeGone) w.foeGone(this); return; }
  const mates = w.players.filter(p => p !== this && !p.dead && !p.foe && !p.away && !(p.bot && !p.mateBot)); let h = null; for (const m of mates) if (m.input.use && !m.seat && m.flop <= 0 && Math.hypot(m.cur.p.x - c.x, m.cur.p.z - c.z) < 1.9 && Math.abs(m.cur.p.y - c.y) < 1.5) { h = m; break; }
  D.help = cl(D.help + (h ? dt / HELP_T : -dt * 0.5)); D.who = h ? h.slot : -1; if (h) { h.useHeld = true; h.facing = Math.atan2(c.x - h.cur.p.x, c.z - h.cur.p.z); } if (D.help >= 1) { this.revive(50, h); return; }
  D.left = (mates.length ? WAIT : ALONE) - D.t; if (D.left <= 0 && !h || edge && D.t > 1.4) this.reborn();
};
const pre = P.partyPre; P.partyPre = function (dt) { if (this.dead) this.deadStep(dt); return pre.call(this, dt); };
const hurt = P.hurt; P.hurt = function (dmg, by, ...a) { if (this.dead) return 0; const w = this.w; if (w.saga && by && by.foe && !this.foe) dmg *= w.saga.H; if (w.mortal && by && by !== this && (by.foe ? this.foe : !this.foe && w.peace)) return 0; return hurt.call(this, dmg, by, ...a); };   // in the story friends cannot hurt each other
const clear = P.clearFx; P.clearFx = function () { this.dead = null; return clear.call(this); };
const resp = W.respawnPlayer; W.respawnPlayer = function (p) { if (p.dead) { p.dead = null; if (p.flop > 0) up.call(p); } if (this.mortal && this.safePlace && !p.foe) { if (p.seat) this.leaveSeat(p); p.reborn(); return; } return resp.call(this, p); };
// where somebody comes back: near, but not right where it happened
W.safePlace = function (p) {
  if (this.saga && this.saga.spawn) { const s = this.saga.spawn(p); if (s) return s; } const L = this.safeAt || [], c = p.cur.p; let b = null, bd = 1e9; for (const s of L) { const d = Math.hypot(s.x - c.x, s.z - c.z), q = d < 14 ? 60 - d : d; if (q < bd) { bd = q; b = s; } } if (b) return b; const s = this.spawnPoint(this.cp, p.slot); return { x: s.x, y: s.y - 0.4, z: s.z, yaw: s.yaw };
};
// what else hurts: cars, a fall from far up, something that blows up
const land = P.landed; if (land) P.landed = function (vy, ...a) { const r = land.call(this, vy, ...a); if (this.w.mortal && !this.dead && vy < -17.5 && !this.seat && !this.swim && !this.gliding && !this.w.tale) { this.hp = (this.hp ?? 100) - (-vy - 15.5) * 9; this.hpT = 3.5; if (this.hp <= 0) this.die(0, 0, null, 0, 0, 0); } return r; };
W.blast = function (x, y, z, rad, dmg, by) { for (const p of this.players) { if (p.dead || p.safe > 0) continue; const c = p.cur.p, dx = c.x - x, dy = c.y - y, dz = c.z - z, d = Math.hypot(dx, dy, dz); if (d > rad || by && by !== p && !by.foe === !p.foe && this.peace) continue; const k = 1 - d / rad, l = Math.hypot(dx, dz) || 1; p.hp = (p.hp ?? 100) - dmg * k; p.hpT = 3.5; if (p.hp <= 0 && this.mortal) p.die(dx / l, dz / l, by, 0, 0, d); else if (p.shove) p.shove(dx / l, dz / l, 5 + 9 * k, 4 + 4 * k, k > 0.5 ? 1.2 : 0, by, 'blast'); } };

/* ---------------- over the wire ---------------- */
const snap = W.partySnap; W.partySnap = function (s, full) { snap.call(this, s, full); let d = null; for (const p of this.players) if (p.dead) (d || (d = {}))[p.id] = [Math.round(Math.max(0, p.dead.left) * 10) / 10, Math.round(p.dead.help * 100) / 100, p.dead.who]; if (d) s.dd = d; };
const apply = W.partyApply; W.partyApply = function (s) { apply.call(this, s); this.ddv = s.dd || null; };
W.deadOf = function (id) { const p = this.players.find(q => q.id === id); if (p) return p.dead ? [p.dead.left, p.dead.help, p.dead.who] : null; return this.ddv && this.ddv[id] || null; };
// a friend who lies close to somebody
W.lyingNear = function (id, c) { for (const [q, v] of this.views) { if (q === id) continue; const o = this.players.find(p => p.id === q); if (o ? !o.dead || o.foe : !(this.ddv && this.ddv[q])) continue; const p = v.root.position; if (Math.hypot(p.x - c.x, p.z - c.z) < 2.0 && Math.abs(p.y - c.y) < 1.6) return q; } return null; };

/* ---------------- what one sees ---------------- */
export class LifeUI {
  // c: { t, esc, sfx, toast, big, shake, nameOf(slot), idOf(slot), slotOf(id), dev(), haptic }
  constructor(c) { this.c = c; this.U = new Map(); this.T = new Map(); }
  tick(dt, w, locals, game) {
    const live = new Set(), t = this.c.t; if (w && w.deadOf) for (const L of locals) {
      const d = w.deadOf(L.id); let u = this.U.get(L.id); L.deadK = cl((L.deadK || 0) + (d ? dt * 1.8 : -dt * 3)); if (!d && !u) continue; live.add(L.id); if (!u) { const e = document.createElement('div'); e.className = 'dedo'; e.innerHTML = '<div><b></b><span></span><i><u></u></i></div>'; document.body.appendChild(e); u = { e, b: e.querySelector('b'), s: e.querySelector('span'), u: e.querySelector('u'), i: e.querySelector('i'), n: '' }; this.U.set(L.id, u); }
      const q = L.rect || [0, 0, 1, 1]; Object.assign(u.e.style, { left: q[0] * 100 + '%', top: (1 - q[1] - q[3]) * 100 + '%', width: q[2] * 100 + '%', height: q[3] * 100 + '%' }); u.e.style.setProperty('--k', L.deadK.toFixed(2)); u.e.hidden = L.deadK < 0.02 || !game; if (!d) { if (L.deadK <= 0) { u.e.remove(); this.U.delete(L.id); } continue; }
      const friends = d[0] > ALONE + 0.05 || d[1] > 0, dv = this.c.dev(), k = dv === 'gp' ? 'A' : dv === 'touch' ? '⤒' : 'Space', s = d[2] >= 0 ? t('lfComes', { n: this.c.nameOf(d[2]) }) : friends ? t('lfWait', { s: Math.ceil(d[0]) }) + ' · ' + t('lfSkip', { k }) : t('lfBack', { s: Math.ceil(d[0]) }); if (u.n !== s) { u.n = s; u.b.textContent = t('lfDead'); u.s.textContent = s; } u.i.style.opacity = d[1] > 0.01 ? 1 : 0; u.u.style.width = Math.round(d[1] * 100) + '%';
    }
    for (const [id, u] of this.U) if (!live.has(id)) { u.e.remove(); this.U.delete(id); }
    // a sign over whoever waits for help
    const seen = new Set(); if (w && game) for (const [id, v] of w.views) { const o = w.players.find(p => p.id === id), d = o ? (o.dead && !o.foe ? [o.dead.left, o.dead.help] : null) : w.ddv && w.ddv[id]; if (!d || d[0] <= 0) continue; seen.add(id); let m = this.T.get(id); if (!m) { m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cross(), depthTest: false, transparent: true, toneMapped: false })); m.renderOrder = 9; m.userData.noBatch = true; w.gfx.scene.add(m); this.T.set(id, m); } const p = v.root.position; m.position.set(p.x, p.y + 1.15 + S(performance.now() / 260) * 0.05, p.z); const c = w.gfx._cams && w.gfx._cams[0], z = c ? Math.max(0.42, c.position.distanceTo(m.position) * 0.045) : 0.5; m.scale.setScalar(z * (d[1] > 0 ? 1.15 : 1)); }
    for (const [id, m] of this.T) if (!seen.has(id)) { m.removeFromParent(); m.material.dispose(); this.T.delete(id); }
  }
  event(e, v3, view, fx, w, locals) {
    const c = this.c, me = locals.find(l => c.slotOf(l.id) === e.s), t = c.t;
    switch (e.type) {
      case 'die': { const [by, k, head, far] = e.k; fx.puff(v3, 12, '#ffffff', 2.2, 0.14); fx.dust(v3.clone().setY(e.y - 0.6), 14, '#d8cdbb', 2.4, 0.15); c.sfx('gko', v3, e.s, head); if (me) { c.shake(e.s, 1); c.sfx('dead', null); } const L = locals.find(l => c.slotOf(l.id) === by); if (L && by !== e.s) { c.big((head ? '🎯 ' + t('gnHead') : '💥 ' + t('lfDown')) + (far > 35 ? ' · ' + far + ' m' : '')); } if (c.feed && !w.saga) c.feed(by, e.s, k, head); return true; }
      case 'revive': fx.sparkle(v3, 26, '#7dffb0'); c.sfx('heal', v3, e.s); if (me) c.toast('💚 ' + t('lfThanks', { n: c.nameOf(e.k) }), 2600); return true;
      case 'reborn': fx.sparkle(v3, 18, '#bfe6ff'); if (me) c.sfx('respawn', null); return true;
    } return false;
  }
}
let CROSS = null; const cross = () => { if (CROSS) return CROSS; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(16,22,36,.55)'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#ff4a56'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(54, 30, 20, 68); g.fillRect(30, 54, 68, 20); CROSS = new THREE.CanvasTexture(c); CROSS.colorSpace = THREE.SRGBColorSpace; return CROSS; };
void R; void V3; void C;
