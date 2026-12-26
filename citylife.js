// What happens in the town when somebody presses, pulls or sleeps (13.0): the effects of houses and halls, the clock that a bed turns on.
import { THREE } from './gfx.js';
import { DAY_T, START, dayAt } from './cityday.js';
import { salonEvent } from './salon.js';
const V3 = THREE.Vector3, PI = Math.PI, S = Math.sin, C = Math.cos;
export function cityLife(B) {
  // whoever goes to bed by day wakes up when the lamps are on, and the other way round
  B.sleep = p => { if (B.sleepT > B.time) return; B.sleepT = B.time + 6; const u = B.dayU(), [k] = dayAt(u), to = k > 0.5 ? 0.985 : 0.60; let d = to - u; while (d < 0.02) d += 1; B.dayShift += d * DAY_T; B.ev('sleep', p.cur.p, p.slot, k > 0.5 ? 0 : 1); };
  void START;
}
// three little pieces for the piano (Beethoven, a folk tune, Petzold): [key, seconds]
const TUNES = [[[8, .22], [7.5, .22], [8, .22], [7.5, .22], [8, .22], [5.5, .22], [7, .22], [6, .22], [5, .6], [1, .22], [3, .22], [5, .22], [6, .6], [3, .22], [5, .22], [6, .22], [7, .7]], [[7, .3], [7, .3], [8, .3], [9, .3], [9, .3], [8, .3], [7, .3], [6, .3], [5, .3], [5, .3], [6, .3], [7, .3], [7, .45], [6, .15], [6, .6]], [[8, .4], [4, .2], [5, .2], [6, .2], [7, .2], [8, .4], [4, .4], [4, .4], [9, .4], [7, .2], [8, .2], [9, .2], [10, .2], [11, .4], [4, .4], [4, .4]]];
// c: what the game can do (sounds, words on the screen). true: it was one of ours
export function cityEvent(B, e, v3, fx, c) {
  if (salonEvent(B, e, v3, fx, c)) return true; const me = c.isLocal(e.s); switch (e.type) {
    case 'spot': return true;
    case 'press': c.sfx('press', v3, 0, 1); return true;
    case 'target': c.sfx('ping', v3, 0, 1); fx.stars(v3, 3); fx.sparkle(v3, 10, '#ffd84d'); return true;
    case 'hair': { fx.puff(v3.clone().setY(v3.y + 0.6), 14, '#ffffff', 1.8, 0.16); c.sfx('scissor', v3, 0, 1); c.sfx('got', v3, 0, 1); if (me && c.hair) c.hair(); return true; }
    case 'tvclick': c.sfx('click', v3, 0, 1); return true;
    case 'sleep': c.sfx('gate', v3, 0, 0); if (c.night) c.night(); c.toast(e.k ? '🌙 ' + c.t('spNight') : '☀️ ' + c.t('spDay'), 2600); return true;
    case 'flush': { c.sfx('flush', v3, 0, 1); for (let i = 0; i < 26; i++) { const a = i * 0.7; fx.emit({ p: v3.clone().add(new V3(S(a) * 0.12, -0.2, C(a) * 0.12)), v: new V3(S(a + 1.5) * 1.3, 1.6 + Math.random() * 1.6, C(a + 1.5) * 1.3), life: 0.7, size: 0.045, col: i % 3 ? '#bfe6f2' : '#ffffff', g: 7, drag: 0.6 }); } return true; }
    case 'shower': { c.sfx('shower', v3, 0, 1); let t = 0; const p = v3.clone(); B.anim.push((_, dt) => { if (t > 5) return; t += dt; if (Math.random() < dt * 90) for (let i = 0; i < 3; i++) fx.emit({ p: p.clone().add(new V3((Math.random() - 0.5) * 0.5, 1.5, (Math.random() - 0.5) * 0.5)), v: new V3(0, -3 - Math.random() * 2, 0), life: 0.5, size: 0.022, col: '#cfeef8', g: 6, drag: 0.1 }); if (Math.random() < dt * 5) fx.puff(p.clone().setY(p.y + 0.6), 1, '#ffffff', 0.4, 0.2); }); return true; }
    case 'closet': { fx.puff(v3.clone(), 16, '#ffffff', 2.2, 0.2); fx.sparkle(v3, 18, '#ffd35a'); c.sfx('door', v3, 0, 1); if (me && c.closet) c.closet(); return true; }
    case 'dj': { c.sfx('press', v3, 0, 1); c.sfx('whee', v3, 0, 1); for (const s of [-1, 1]) fx.confetti(v3.clone().add(new V3(1, 0.4, s * 1.6)), 26); if (c.near(v3) < 24) c.big(['🎧', '🪩', '⚡'][e.k] || '🎧'); return true; }
    case 'book': c.sfx('click', v3, 0, 1); setTimeout(() => c.sfx('gate', v3, 0, 0), 220); return true;
    case 'tune': { const L = TUNES[e.k % TUNES.length]; let u = 0; for (const [n, d] of L) { setTimeout(() => c.sfx('key', v3, 0, n), u * 1000); u += d; } const n0 = L.length; let i = 0, t = 0; B.anim.push((_, dt) => { t += dt; while (i < n0 && t > i * 0.3) { i++; fx.emit({ p: v3.clone().add(new V3((Math.random() - 0.5) * 0.8, 0.5, (Math.random() - 0.5) * 0.8)), v: new V3((Math.random() - 0.5) * 0.6, 0.9, 0), life: 1.2, size: 0.08, col: ['#ffd35a', '#ff8fb1', '#8fd0ff'][i % 3], drag: 0.5 }); } }); return true; }
  } return false;
}
void PI;
