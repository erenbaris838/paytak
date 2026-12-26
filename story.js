// The story player (13.0): letterbox, close-ups, spoken lines with subtitles, fades, and the credits. What happens on the stages is in scenes.js.
import { THREE } from './gfx.js';
import { path } from './bend.js';
import { voice } from './voice.js';
import { INK } from './cast.js';
import { STAGES } from './scenes.js';
const clamp01 = k => Math.max(0, Math.min(1, k));
export const PROLOGUE = STAGES.dusk;

/* ---------------- the player ---------------- */
export class Cine {
  constructor(env) {
    this.env = env; this.cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 900); this.active = false; this.shots = []; this.i = 0; this.t = 0;
    this.el = document.getElementById('cine'); this.sub = document.getElementById('sub'); this.fadeEl = document.getElementById('fade');
  }
  // shots: [{ dur, line (key of a text), who, key (name of its sound), cam(k, t) -> { p, t, fov, span }, enter(), tick(k, dt, t), exit() }]; o.S: the people on the stage
  play(shots, o = {}) {
    if (this.active) this.finish(true);
    this.shots = shots; this.o = o; this.S = o.S || null; this.i = -1; this.t = 0; this.active = true; this.said = null; this.typ = null;
    this.el.hidden = false; requestAnimationFrame(() => this.el.classList.add('on')); const sk = this.el.querySelector('.skipc'); if (sk) sk.textContent = this.env.t('skip');
    this.next();
    return new Promise(res => { this.res = res; });
  }
  next() {
    const prev = this.shots[this.i]; if (prev && prev.exit) prev.exit();
    this.i++; this.t = 0; const s = this.shots[this.i]; if (!s) { this.finish(false); return; }
    this.len = s.dur || 2; this.said = null; if (s.line) { this.said = this.say(s.line, s.who, s.key); this.len = Math.max(s.dur || 0, this.said.ms / 1000 + 0.42); } else if (s.line === null) this.say(null);
    if (s.enter) s.enter();
  }
  say(key, who, snd) {
    const e = this.env, sub = this.sub; if (!key) { sub.classList.remove('show'); this.typ = null; return null; } const txt = e.t(key), h = voice.say(snd || key, who, txt);
    sub.innerHTML = '<b></b><span></span>'; const b = sub.firstChild; b.textContent = e.name(who); b.style.color = INK[who] || '#ffd23a'; sub.classList.toggle('villain', who === 'count'); sub.classList.add('show'); this.typ = { el: sub.lastChild, txt, h }; return h;
  }
  update(dt) {
    if (!this.active) return false; let s = this.shots[this.i]; if (!s) return false; this.t += dt; const h = this.said; if (h) this.len = Math.max(this.len, h.ms / 1000 + 0.42); if (this.t >= this.len && (!h || h.done || this.t > this.len + 3)) { this.next(); if (!this.active) return false; s = this.shots[this.i]; }
    const k = clamp01(this.t / this.len); if (this.typ) { const T = this.typ, n = Math.min(T.txt.length, Math.ceil(T.txt.length * Math.min(1, (this.t * 1000 + 160) / Math.max(400, T.h.ms * 0.86)))); if (n !== T.n) { T.n = n; T.el.textContent = T.txt.slice(0, n); } }
    if (s.tick) s.tick(k, dt, this.t); const S = this.S, G = this.env.gfx; if (S) { S.update(dt); G.flash = S.fl; }
    if (s.cam) { const c = s.cam(k, this.t), q = this.cam, a = innerWidth / Math.max(1, innerHeight), w = performance.now() / 1000, z = S ? S.shk : 0; q.position.copy(c.p); q.position.x += Math.sin(w * 1.1) * 0.012 + Math.sin(w * 47) * z * 0.09; q.position.y += Math.sin(w * 1.7) * 0.01 + Math.sin(w * 53) * z * 0.09; q.lookAt(c.t); path.cam(q, c.t); const f = c.fov || 55; q.fov = a < 1.5 ? 2 * Math.atan(Math.tan(f * Math.PI / 360) * Math.min(1.7, 1.5 / a)) * 180 / Math.PI : f; q.updateProjectionMatrix(); G.focusShadow(c.t, c.span || 30); }
    return this.active;
  }
  skip() { if (!this.active) return; this.finish(true); }
  finish(skipped) {
    if (!this.active) return; const cur = this.shots[this.i]; this.active = false; if (cur && cur.exit && skipped) try { cur.exit(); } catch { /* half a scene */ }
    voice.stop(); this.env.gfx.flash = 0; this.typ = null; this.sub.classList.remove('show'); this.el.classList.remove('on'); setTimeout(() => { if (!this.active) this.el.hidden = true; }, 500);
    const r = this.res; this.res = null; if (this.o.onEnd) this.o.onEnd(skipped); if (r) r(skipped);
  }
  // full-screen fades (colour, target opacity, seconds)
  fade(color, to, secs) {
    const f = this.fadeEl; f.style.background = color; f.style.transition = `opacity ${secs}s ease`; f.hidden = false; const id = this.fid = (this.fid || 0) + 1;
    requestAnimationFrame(() => { f.style.opacity = to; });
    return new Promise(r => setTimeout(() => { if (to === 0 && id === this.fid) f.hidden = true; r(); }, secs * 1000 + 30));
  }
}

/* ---------------- credits ---------------- */
export function rollCredits(env, names) {
  const el = document.getElementById('credits'), t = env.t, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  el.innerHTML = `<div class="roll"><h1>Paytak</h1><p>${esc(t('cr_game'))}</p><h3>${esc(t('cr_heroes'))}</h3>${names.map(n => `<p>${esc(n)}</p>`).join('')}<h3>${esc(t('cr_made'))}</h3><p>Miava</p><h3>${esc(t('cr_tech'))}</h3><p>three.js · Rapier · PeerJS · MakeHuman (CC0)</p><h2>${esc(t('cr_end'))}</h2><p>${esc(t('thanks'))}</p></div><div class="skipc">${esc(t('skip'))}</div>`;
  el.hidden = false;
  return new Promise(res => {
    let done = false; const end = () => { if (done) return; done = true; el.hidden = true; el.innerHTML = ''; removeEventListener('keydown', key, true); el.removeEventListener('pointerdown', end); res(); };
    const key = e => { if (['Escape', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); end(); } };
    addEventListener('keydown', key, true); el.addEventListener('pointerdown', end);
    el.querySelector('.roll').addEventListener('animationend', end);
    env.skipCredits = end;
  });
}
