// The story in chapters (13.0), what one sees and hears of it beyond what sagaui.js shows already: breath in the air, big letters, the
// other hero on the edge of the picture, what the tools are for.
import { THREE } from './gfx.js';
import { SagaUI } from './sagaui.js';
const V3 = THREE.Vector3, S = Math.sin, C = Math.cos, P = SagaUI.prototype, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), R = Math.random;

// Tab: you are the other one. held down: he comes over to you
let tH = 0, tD = false; export function callTick(App, L, w, dt, edge, down, swap) {
  const req = App.swapReq, hold = !!App.swapHold; App.swapReq = false; const on = down || hold; if ((edge || hold) && !tD) { tD = true; tH = 0; } if (req) { tD = false; return swap(); } if (!tD) return false;
  tH += dt; if (tH > 0.36 && tH < 90) { tH = 99; const m = App.roster.some(r => r.mate); if (m && w.tale && App.mode !== 'client') w.tale.call(L.id); } if (!on) { tD = false; if (tH < 90) return swap(); } return false;
}

P.taleEvent = function (e, v3, view, fx, locals) {
  const w = this.w, c = this.c, k = e.k, sfx = (a, p, kk = 0) => c.sfx(a, p, 0, kk), mine = locals.find(l => c.slotOf(l.id) === e.s);
  switch (e.type) {
    case 'puf': { const d = new V3(...k); for (let i = 0; i < 9; i++) { const s = 7 + R() * 9; fx.emit({ p: v3.clone().addScaledVector(d, 0.3 + R() * 0.4), v: new V3(d.x * s + (R() - 0.5) * 1.7, d.y * s + (R() - 0.5) * 1.7, d.z * s + (R() - 0.5) * 1.7), life: 0.42 + R() * 0.22, size: 0.07 + R() * 0.05, grow: 2.6, col: '#ffffff', k: 1, al: 0.42, drag: 1.5 }); } if (view && view.gun) view.gun.t = 0; sfx('puf', v3, 0); return true; }
    // cold mist, or drops of something very hot
    case 'spr': { const [q, x, y, z, L] = k, d = new V3(x, y, z); for (let i = 0; i < (q ? 8 : 6); i++) { const s = q ? 15 + R() * 6 : 11 + R() * 7, j = q ? 1.1 : 2.0; fx.emit({ p: v3.clone().addScaledVector(d, 0.25 + R() * 0.5), v: new V3(d.x * s + (R() - 0.5) * j, d.y * s + (R() - 0.5) * j, d.z * s + (R() - 0.5) * j), life: Math.min(0.75, L / s + 0.06), size: q ? 0.030 + R() * 0.035 : 0.07 + R() * 0.05, grow: q ? 0.3 : 2.4, col: q ? (R() < 0.7 ? '#e0301e' : '#ff8a2a') : (R() < 0.6 ? '#e6fbff' : '#9fe6f2'), k: q ? 0 : 1, al: q ? 1 : 0.5, drag: q ? 0.2 : 1.2, g: q ? 5 : 0 }); } if (view && view.gun) view.gun.t = 0; if (this.spT && this.spT[e.s] > w.time) return true; (this.spT || (this.spT = {}))[e.s] = w.time + 0.20; sfx(q ? 'squirt' : 'frost', v3, 0); return true; }
    case 'ouchh': fx.sparkle(v3, 12, '#ff8a2a'); sfx('scream', v3); return true;
    case 'umbo': sfx(k ? 'umbo' : 'umbc', v3); return true;
    case 'tlb': fx.dust(v3, 10 + k * 7, '#d9c3a0', 2 + k, 0.16 + k * 0.05); for (const L of locals) { const q = w.views.get(L.id); if (q) c.shake(L.id, cl(0.75 * k - q.root.position.distanceTo(v3) / 34, 0, 0.8)); } sfx('thump', v3, k); return true;
    case 'tlk': fx.sparkle(v3, 14, '#ffe08a'); sfx('latch', v3); return true;
    case 'tlh': sfx('creak', v3); return true;
    case 'tlw': sfx('ratchet', v3, k); return true;
    // on the skate
    case 'tcr': { fx.dust(v3, 16, '#d9c3a0', 3.4, 0.2); if (k === 1) for (let i = 0; i < 14; i++) fx.emit({ p: v3.clone(), v: new V3((R() - 0.5) * 9, R() * 7, (R() - 0.5) * 9), life: 1.2, size: 0.16, col: '#ece5d3', k: 0, al: 1, drag: 0.8, g: 6 }); else fx.bits(v3, 14, ['#e3c591', '#c2352b', '#3f8fd0']); for (const L of locals) { const q = w.views.get(L.id); if (q) c.shake(L.id, cl(1.1 - q.root.position.distanceTo(v3) / 20, 0, 0.9)); } sfx('thump', v3, k === 2 ? 2 : 1); sfx('sgboom', v3, 0); return true; }
    case 'tcf': if (k) { fx.dust(v3, 8, '#ffffff', 2.4, 0.16); sfx('cork', v3); } else sfx('ratchet', v3, 0); return true;
    case 'tck': fx.sparkle(v3, 14, '#ffe08a'); sfx(k ? 'cymbal' : 'pok', v3, 0); if (mine) c.shake(mine.id, 0.25); return true;
    case 'tcm': sfx('marbles', v3); return true;
    case 'tcv': c.rate(k[0], k[1]); return true;
    case 'tcs': fx.dust(v3, 26, '#d9c3a0', 5, 0.24); sfx('snap', v3); for (const L of locals) c.shake(L.id, 1); return true;
    // the monkey
    case 'tcl': sfx('cymbal', v3, k); fx.sparkle(v3, 18, '#ffe08a'); for (const L of locals) { const q = w.views.get(L.id); if (q) c.shake(L.id, (k ? 0.45 : 0.2) * cl(1.4 - q.root.position.distanceTo(v3) / 30, 0, 1)); } return true;
    case 'tct': sfx('umbo', v3); return true;
    case 'tcd': fx.sparkle(v3, 34, '#ffe08a'); sfx('dizzy', v3); return true;
    case 'tcp': fx.sparkle(v3, 50, '#ffe08a'); fx.confetti(v3, 34); sfx('bonk2', v3); return true;
    case 'tlg': fx.sparkle(v3, 40, '#ffe08a'); fx.confetti(v3, 26); sfx('coin', v3, 3); return true;
    case 'tlz': if (k) { c.flash(1); fx.boom && fx.sparkle(v3, 60, '#c9a2ff'); sfx('zap2', null, 1); for (const L of locals) c.shake(L.id, 1); } else sfx('zap2', null, 0); return true;
    case 'tlc': { const a = new V3(...k); a.y += 0.2; fx.puff(a, 12, '#ffffff', 2, 0.14); fx.puff(v3.clone().setY(e.y + 0.4), 12, '#ffffff', 2, 0.14); sfx('swap', v3); return true; }
    case 'tlno': if (mine) { c.toast('⇄ ' + c.t('tlNoCall'), 1500); sfx('nopw', null); } return true;
    case 'tlt': this.show(`<small>${c.esc(c.t('tlCh', { n: k }))}</small><b>${c.esc(c.t('tlc' + k))}</b>`, 'title', 5.4); sfx('checkpoint', null, 2); if (c.solo() && !c.shot()) setTimeout(() => { if (this.w === w) c.toast('⇄ ' + c.t({ gp: 'tlSwapP', touch: 'tlSwapT' }[c.dev()] || 'tlSwap'), 7000); }, 5600); return true;
    case 'tlh1': this.howTo(locals, [['🌬️', 'tlHowA'], ['⛱️', 'tlHowB']]); return true;
    // in the kitchen: ice, chocolate, honey, a cat at the window
    case 'tki': fx.sparkle(v3, 5, '#d6f4ff'); if (!(this.icT > w.time)) { this.icT = w.time + 0.12; sfx('ice', v3); } return true;
    case 'tki2': fx.sparkle(v3, 26, '#d6f4ff'); fx.bits(v3, 16, ['#d6f4ff', '#ffffff', '#9fdcf6']); sfx('crack', v3, 1); return true;
    case 'tkl': fx.puff(v3, 12, '#ffffff', 2, 0.16); sfx('swap', v3); return true;
    case 'tkc': fx.bits(v3, k ? 26 : 12, ['#5f2c17', '#4a2415', '#7a3d20']); sfx('slurp', v3, k ? 1 : 0); return true;
    case 'tkz': if (k) { fx.puff(v3, 14, k === 2 ? '#fff0c0' : '#e8f8ff', 2.2, 0.2); sfx(k === 2 ? 'sizz' : 'thaw', v3, 0); } else { fx.sparkle(v3, 30, '#d6f4ff'); sfx('freeze', v3, 1); } return true;
    case 'tkh': fx.sparkle(v3, 40, k ? '#fff0c8' : '#ffd23f'); if (k) sfx('freeze', v3, 1); else { fx.puff(v3, 16, '#fff6e0', 3, 0.24); sfx('cork', v3); sfx('sgboom', v3, 0); this.quake(locals, v3, 0.6, 30); } return true;
    case 'tkq': if (!k) { sfx('thump', v3, 1); sfx('tock', v3, 1); this.quake(locals, v3, 0.8, 40); } else if (k === 3) { sfx('whiff', v3, 1); sfx('meow', v3, 1); } else sfx('meow', v3, k - 1); return true;
    case 'tks': for (let i = 0; i < 26; i++) fx.emit({ p: v3.clone(), v: new V3((R() - 0.5) * 6, 3 + R() * 5, (R() - 0.5) * 6), life: 0.8, size: 0.09 + R() * 0.09, col: k ? (i % 2 ? '#e8892a' : '#c4600f') : '#eefaff', k: k ? 0 : 1, al: 0.9, drag: 0.3, g: 13 }); sfx('splash', v3, 0.7); if (k) sfx('sizz', v3, 0); return true;
    case 'tkw': sfx('glug', v3); return true;
    case 'tkd': fx.puff(v3, 14, '#fff0dc', 2.6, 0.22); fx.bits(v3, 14, ['#a96a35', '#e2b77c', '#7a4520']); sfx('ding', v3, 0); sfx('boing', v3, 1); return true;
    case 'tkb': fx.bits(v3, 16, ['#e8892a', '#d9861f', '#ffb45a']); sfx('bubble', v3, 1); return true;
    case 'tkr': sfx('sizz', v3, 1); return true;
    case 'tkp': fx.bits(v3, 22, ['#fffaf0', '#f6e6c0', '#f0c24a']); fx.puff(v3, 16, '#ffffff', 3.4, 0.24); sfx('cork', v3); sfx('sgboom', v3, 0); this.quake(locals, v3, 0.7, 26); return true;
    case 'tko': fx.puff(v3.clone().setY(e.y - 0.6), 5, '#ffffff', 1.2, 0.12); sfx('sizz', v3, 0); return true;
    case 'tkg': fx.puff(v3, 26, '#ffffff', 3, 0.4); sfx('kettle', v3, 1); sfx('snap', v3); return true;
    case 'tkf': for (let i = 0; i < 46; i++) fx.emit({ p: v3.clone().add(new V3((R() - 0.5) * 3, R() * 0.6, (R() - 0.5) * 3)), v: new V3((R() - 0.5) * 7, 1 + R() * 4.5, (R() - 0.5) * 7), life: 1.6 + R() * 1.4, size: 0.34 + R() * 0.4, grow: 2.4, col: '#fffaf0', k: 1, al: 0.42, drag: 2.2 }); sfx('thump', v3, 1); sfx('puf', v3); this.quake(locals, v3, 0.5, 30); return true;
    case 'tkn': sfx('door', v3, 1); sfx('thump', v3, 2); return true;
    // in the air
    case 'tkm': fx.puff(v3, 8, '#e8d8b8', 1.8, 0.16); sfx('pok', v3, 0); return true;
    case 'tkx': fx.bits(v3, 18, ['#fbf4e6', '#d2342a', '#f3a7b6']); sfx(k ? 'smack' : 'bonk2', v3, 1); for (const L of locals) c.shake(L.id, 0.9); return true;
    case 'tkf2': fx.sparkle(v3, 26, '#ffb45a'); sfx('fizz', v3, 1); sfx('wind', v3, 1); return true;
    case 'tkz2': fx.sparkle(v3, 40, '#c9a2ff'); sfx('zip', v3, 1); sfx('zap2', v3, 0); return true;
    // a cook under pressure
    case 'tkw2': sfx('kettle', v3, k | 0); if (k === 1) fx.puff(v3, 12, '#ffffff', 3, 0.3); return true;
    case 'tkj': fx.dust(v3, 10, '#ffffff', 2, 0.16); sfx('boing', v3, 1); return true;
    case 'tkn2': fx.bits(v3, 10, ['#e2b060', '#ffcf8a']); fx.dust(v3, 8, '#fff0dc', 2, 0.14); sfx('thump', v3, 0); return true;
    case 'tkc2': fx.sparkle(v3, 50, '#ffe08a'); fx.puff(v3, 30, '#ffffff', 5, 0.5); fx.confetti(v3, k === 4 ? 60 : 30); sfx('cork', v3); sfx('sgboom', v3, 1); if (k === 4) sfx('kettle', v3, 2); this.quake(locals, v3, 1, 50); return true;
    case 'tlh2': this.howTo(locals, [['❄️', 'tlHowC'], ['🌶️', 'tlHowD']]); return true;
    case 'tld': { const [n, t, falls] = k; this.show(`<small>${c.esc(c.t('tlDone'))}</small><b>${c.esc(c.t('tlc' + n))}</b><span>⏱ ${c.fmt(t)}${falls ? ' &nbsp; 💫 ' + falls : ''}</span>`, 'done', 5.4); return true; }
    case 'tln': c.next(k); return true;
  } return false;
};
// which button does what: each hears of his own tool first; whoever plays alone hears of the other one a little later
P.howTo = function (locals, H) { const c = this.c, w = this.w, d = { gp: 'p', touch: 't' }[c.dev()] || '', say = (s, ms) => setTimeout(() => { if (this.w === w) c.toast(H[s][0] + ' ' + c.t(H[s][1] + d), 6500); }, ms); for (const L of locals) say(c.slotOf(L.id) & 1, 400); if (c.solo()) say(c.slotOf(locals[0].id) & 1 ? 0 : 1, 7600); };
P.quake = function (locals, v3, k, r) { for (const L of locals) { const q = this.w.views.get(L.id); if (q) this.c.shake(L.id, cl(k * 1.3 - q.root.position.distanceTo(v3) / r, 0, 1)); } };
// on something that drives: the picture turns with it, and stands a little further back
P.rideTick = function (dt, locals) {
  const w = this.w, T = w && w.tale, D = T && (T.w.t1 || T.w.t2); if (!D || !D.rk) return; const on = D.rk.v === 1, V = D.cam || { ride: 8.2, ph: 5, boss: 6.6 }; if (!w.farCam) w.farCam = () => D.rk.v === 1 ? V.ride : T.ph === V.ph || T.net && T.net.ph === V.ph ? V.boss : 0; if (!on) { this.ry = null; return; }
  const q = D.skate.g.quaternion, y = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)); if (this.ry != null) { const d = Math.atan2(S(y - this.ry), C(y - this.ry)); if (Math.abs(d) < 0.6) for (const L of locals) { const v = w.views.get(L.id); if (v && v.root.position.distanceTo(D.skate.g.position) < 6) { L.yaw += d; if (L.lookT == null || L.lookT > 1.2) { let e = y - L.yaw; e = Math.atan2(S(e), C(e)); L.yaw += e * Math.min(1, dt * 0.8); L.pitch += (-0.24 - L.pitch) * Math.min(1, dt * 0.8); } } } } this.ry = y;
  // wind
  if (R() < dt * 30) { const p = D.skate.g.position, a = R() * 6.28, r = 3 + R() * 5; w.gfx.fx.emit({ p: new V3(p.x + S(y) * 9 + C(a) * r, p.y + 1 + R() * 5, p.z + C(y) * 9 + S(a) * r), v: new V3(-S(y) * 9, 0, -C(y) * 9), life: 0.5, size: 0.05, col: '#fff2d8', k: 1, al: 0.5, drag: 0 }); }
};
