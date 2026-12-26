// What you see of a game against each other (13.0): who leads, the countdown, points, winners.
import { TEAM } from './modes.js';
const $ = s => document.querySelector(s), mk = (id, html = '') => { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; e.innerHTML = html; e.hidden = true; document.body.appendChild(e); } return e; };
const set = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
export class ModeUI {
  // c: { t, esc, sfx, nameOf(id), colorOf(id), faceOf, isMe(id), big(text), fmt }
  constructor(c) { this.c = c; this.on = false; }
  hide() { for (const i of ['mTop', 'mSide', 'mRes']) { const e = document.getElementById(i); if (e) e.hidden = true; } this.on = false; this.res = ''; }
  tick(w, game) {
    const M = w && w.mode; if (!M || !game) { if (this.on) this.hide(); return; } this.on = true; const c = this.c, top = mk('mTop'), side = mk('mSide'), res = mk('mRes'), t = c.t;
    if (M.kind === 'arena') {
      side.hidden = true; top.hidden = M.phase === 'intro' && M.round === 0; const men = [0, 1].map(k => Object.keys(M.team).filter(i => M.team[i] === k).map(i => `<b class="${M.outs.has(+i) ? 'x' : ''}">${c.esc(c.nameOf(+i))}</b>`).join('')), dots = k => Array.from({ length: M.need }, (_, i) => `<i class="${i < M.score[k] ? 'on' : ''}"></i>`).join(''), tm = Math.floor(M.time || 0);
      set(top, `<div class="tm" style="--c:${TEAM[0]}"><span>${men[0]}</span><u>${dots(0)}</u></div><em>${M.phase === 'go' ? Math.floor(tm / 60) + ':' + String(tm % 60).padStart(2, '0') : M.round || 1 ? t('mRound', { n: Math.max(1, M.round) }) : ''}</em><div class="tm r" style="--c:${TEAM[1]}"><u>${dots(1)}</u><span>${men[1]}</span></div>`); top.className = 'ar';
      const ov = M.phase === 'over'; res.hidden = !ov; res.className = ''; if (ov) set(res, `<h2 style="color:${TEAM[M.winner]}">${c.esc(t(M.winner ? 'mBlue' : 'mRed'))}</h2><p>${c.esc(t('mTeamWon'))}</p><div class="rk">${Object.keys(M.team).filter(i => M.team[i] === M.winner).map(i => `<span><b style="background:${c.colorOf(+i)}"></b>${c.esc(c.nameOf(+i))}</span>`).join('')}</div><small>${c.esc(t('mNext', { n: Math.max(0, Math.ceil(M.t)) }))}</small>`);
      return;
    }
    // a race: heads on a line, the order on the side
    const L = Object.entries(M.st).map(([i, q]) => ({ ...q, i: +i })).filter(q => c.known(q.i)).sort((a, b) => a.place - b.place), len = M.T.len || 1, me = L.find(q => c.isMe(q.i)); top.hidden = !!M.T.podium; top.className = 'rc';
    if (!top.querySelector('.ln')) { top._h = null; top.innerHTML = '<div class="ln"></div>'; } const ln = top.querySelector('.ln'); for (const q of L) { let e = ln.querySelector(`[data-i="${q.i}"]`); if (!e) { e = document.createElement('s'); e.dataset.i = q.i; e.style.background = c.colorOf(q.i); if (c.isMe(q.i)) e.className = 'me'; ln.appendChild(e); } e.style.left = Math.min(100, Math.max(0, q.s / len * 100)) + '%'; } for (const e of [...ln.children]) if (!L.some(q => q.i === +e.dataset.i)) e.remove();
    side.hidden = M.phase === 'intro' || !!M.T.podium; set(side, `${me ? `<div class="pl1 p${me.place}">${me.place}<sup>${t('ord' + me.place)}</sup></div>` : ''}<ol>${L.map(q => `<li class="${c.isMe(q.i) ? 'me' : ''}"><b style="background:${c.colorOf(q.i)}"></b><span>${c.esc(c.nameOf(q.i))}</span><em>${q.done ? '🏁' : ''}${M.pts[q.i] | 0}</em></li>`).join('')}</ol>${M.late >= 0 && M.phase === 'go' && (!me || !me.done) ? `<div class="late">${c.esc(t('mHurry', { n: Math.ceil(M.late) }))}</div>` : ''}`);
    const ov = M.phase === 'over' || M.phase === 'podium'; res.hidden = !ov; res.className = M.phase === 'podium' ? 'pod' : ''; if (ov) { const P = L.slice().sort((a, b) => (M.pts[b.i] | 0) - (M.pts[a.i] | 0)), last = M.round >= M.rounds; set(res, `<h2>${c.esc(t(M.phase === 'podium' ? 'mCup' : 'mResult', { n: M.round, m: M.rounds }))}</h2><table>${P.map((q, k) => `<tr class="${c.isMe(q.i) ? 'me' : ''}"><td>${['🥇', '🥈', '🥉', '🍋'][k] || k + 1}</td><td><b style="background:${c.colorOf(q.i)}"></b>${c.esc(c.nameOf(q.i))}</td><td>${q.done ? c.fmt(q.done) : '–'}</td><td class="g">${(M.got[q.i] ?? -1) >= 0 ? '+' + M.got[q.i] : ''}</td><td class="s">${M.pts[q.i] | 0}</td></tr>`).join('')}</table><small>${c.esc(t(last && M.phase !== 'podium' ? 'mPodium' : 'mNext', { n: Math.max(0, Math.ceil(M.t)) }))}</small>`); }
  }
  event(e, w) {
    const c = this.c, t = c.t; switch (e.type) {
      case 'mcount': this.pop(e.k || '', 'n'); c.sfx('beep', null, 0, 0); return true;
      case 'mgo': this.pop(t('mGo'), 'go'); c.sfx('beep', null, 0, 1); if (w.arena && w.arena.crowd) w.arena.crowd.cheer(1); return true;
      case 'aout': { const A = w.arena; if (A && A.crowd) A.crowd.cheer(1.1); c.sfx('crowd', null, 0, 0.8); c.feed(e.k, e.s, c.isLocal(e.s)); return true; }
      case 'apoint': { const k = e.k | 0; if (k < 0) { this.pop(t('mDraw'), 'pt'); c.sfx('aww', null); return true; } this.pop(t(k ? 'mBlue' : 'mRed'), 'pt', TEAM[k]); c.sfx('tada', null); if (w.arena && w.arena.crowd) w.arena.crowd.cheer(1.4); return true; }
      case 'aover': c.sfx('crowd', null, 0, 1.4); c.sfx('tada', null); if (w.arena && w.arena.crowd) w.arena.crowd.want = 0.9; return true;
      case 'rdone': c.sfx(e.k === 1 ? 'tada' : 'whistle', null, 0, 1); if (c.isLocal(e.s)) this.pop(e.k + '. ', 'pt', ['#ffce5c', '#e4ebf5', '#e8a878', '#ffffff'][e.k - 1]); return true;
      case 'rover': c.sfx('crowd', null, 0, 1.2); return true;
    } return false;
  }
  pop(txt, cls, col) { const e = document.createElement('div'); e.className = 'mpop ' + cls; if (col) e.style.color = col; e.textContent = txt; document.body.appendChild(e); setTimeout(() => e.remove(), cls === 'pt' ? 2300 : 950); }
}
