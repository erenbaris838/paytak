// Procedural audio: sound effects + per-level music. No audio files needed.
const S2 = i => Math.sin(i * 2.4);
let ctx = null, master, sfxBus, musBus, duckBus, comp, noiseBuf, verb;
const S = { sfx: 0.8, music: 0.5 };
const L = { x: 0, y: 0, z: 0, yaw: 0 };
export function audioInit() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp);
  sfxBus = ctx.createGain(); sfxBus.connect(master); musBus = ctx.createGain(); duckBus = ctx.createGain(); musBus.connect(duckBus); duckBus.connect(master);
  // simple reverb
  verb = ctx.createConvolver(); const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.22; verb.connect(vg); vg.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  setVolumes(S.sfx, S.music);
}
export function setVolumes(s, m) { S.sfx = s; S.music = m; if (!ctx) return; sfxBus.gain.value = s; musBus.gain.value = m * 0.55; }
// for the spoken lines: their way out, and the music steps back while somebody is talking
export function voiceOut() { return ctx ? { ctx, bus: master } : null; }
export function audioOut() { return ctx && ctx.state === 'running' ? { ctx, bus: master } : null; }
export function duck(on) { if (!ctx) return; duckBus.gain.cancelScheduledValues(ctx.currentTime); duckBus.gain.setTargetAtTime(on ? 0.34 : 1, ctx.currentTime, on ? 0.09 : 0.45); }
export function setListener(p, yaw) { L.x = p.x; L.y = p.y; L.z = p.z; L.yaw = yaw; }
export function audioSuspend(on) { if (!ctx) return; if (on) ctx.suspend(); else ctx.resume(); }

function out(pos, vol = 1) {
  const g = ctx.createGain(); let v = vol;
  if (pos && ctx.createStereoPanner) {
    const dx = pos.x - L.x, dy = pos.y - L.y, dz = pos.z - L.z, d = Math.hypot(dx, dy, dz);
    v *= 1 / (1 + Math.max(0, d - 2) / 7);
    const p = ctx.createStereoPanner(); const rx = -Math.cos(L.yaw), rz = Math.sin(L.yaw); p.pan.value = Math.max(-0.8, Math.min(0.8, (dx * rx + dz * rz) / Math.max(3, d)));
    g.connect(p); p.connect(sfxBus);
  } else g.connect(sfxBus);
  g.gain.value = v; return g;
}
function osc(type, f0, f1, t0, dur, vol, dest, curve = 'exp') {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0);
  if (f1 && f1 !== f0) { if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur); else o.frequency.linearRampToValueAtTime(f1, t0 + dur); }
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.01, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.02); return o;
}
function noise(t0, dur, vol, dest, type = 'lowpass', f0 = 800, f1, q = 1, at = 0.01) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 1;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t0); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur); f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + at); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05);
}
function voice(t, pitch, dest, vowel = 0) {
  // tiny formant "hup"
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(pitch * 1.35, t + 0.09);
  const fs = vowel ? [[500, 8], [1500, 10]] : [[700, 8], [1200, 10]], g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
  for (const [f, q] of fs) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; o.connect(bp); bp.connect(g); }
  g.connect(dest); o.start(t); o.stop(t + 0.16);
}
const VOICE = [300, 380, 250, 440], VB = [300, 380, 250, 440];
// everybody sounds the way they look: the voice of a slot, and of the hero of the story
export function setVoice(slot, hz) { VOICE[slot % 4] = hz || VB[slot % 4]; }
export function heroVoice(hz) { WHO.hero[0] = hz || 305; }
// gibberish voice: formant-filtered syllables (a, e, i, o, u, ae, aw)
const VOW = [[730, 1090], [530, 1840], [290, 2250], [570, 840], [320, 880], [660, 1720], [450, 1030]];
function syl(t, f0, f1, dur, vowel, dest, vol = 0.5, cons = true, vib = 0.025) {
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(60, f1), t + dur);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.5 + Math.random() * 2.5; lg.gain.value = f0 * vib; lfo.connect(lg); lg.connect(o.frequency);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.025, dur * 0.25)); g.gain.setValueAtTime(vol, t + dur * 0.72); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const [F1, F2] = VOW[vowel % VOW.length];
  for (const [f, q, gn] of [[F1, 5, 1.4], [F2, 8, 0.9], [2700, 9, 0.3]]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const gg = ctx.createGain(); gg.gain.value = gn; o.connect(bp); bp.connect(gg); gg.connect(g); }
  g.connect(dest); o.start(t); o.stop(t + dur + 0.03); lfo.start(t); lfo.stop(t + dur + 0.03);
  if (cons) noise(Math.max(ctx.currentTime, t - 0.004), 0.03, vol * 0.5, dest, 'bandpass', 2200 + Math.random() * 3000, 0, 2);
}
function babble(t, pitch, n, dest, o = {}) {
  let tt = t;
  for (let i = 0; i < n; i++) {
    const d = (o.dur || 0.11) * (0.75 + Math.random() * 0.5), p = pitch * (o.rise ? 1 + i * 0.09 : o.fall ? 1 - i * 0.06 : 0.9 + Math.random() * 0.28);
    syl(tt, p, p * (o.end && i === n - 1 ? o.end : 0.92 + Math.random() * 0.2), d, o.vowel ?? Math.floor(Math.random() * 7), dest, o.vol || 0.5, o.cons ?? Math.random() < 0.75);
    tt += d + (o.gap ?? 0.025);
  }
  return tt;
}
// a line of a scene in the language of beans: one syllable for every vowel, with the melody of the sentence. Returns how long it takes and how far the mouth is open
const WHO = { klik: [470, 0.082, 0.05], hero: [305, 0.098, 0.03], blue: [250, 0.104, 0.03], yellow: [430, 0.088, 0.035], green: [165, 0.115, 0.025], count: [108, 0.13, 0.03], zey: [410, 0.076, 0.04], hala: [330, 0.09, 0.055], cev: [128, 0.12, 0.03], dede: [148, 0.128, 0.05], bar: [112, 0.125, 0.045], fot: [98, 0.118, 0.025], kra: [225, 0.09, 0.04], mem: [205, 0.105, 0.03], gel: [440, 0.085, 0.045], dam: [160, 0.10, 0.03], cem: [520, 0.07, 0.07], rad: [260, 0.08, 0.05] };
const VOWEL = { a: 0, e: 1, i: 2, 'ı': 2, y: 2, o: 3, u: 4, 'а': 0, 'е': 1, 'и': 2, 'о': 3, 'у': 4, 'ы': 2, 'э': 1, 'ю': 4, 'я': 0 };
export function mumble(text, who, vol = 0.8) {
  const [f, d0, vib] = WHO[who] || WHO.hero, L = [], s = String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); let gap = 0, last = false, start = true;
  for (const c of s) { let v = VOWEL[c]; if (v === undefined && /[\u3040-\u30ff\u4e00-\u9fff]/.test(c)) { v = c.charCodeAt(0) % 5; last = false; } if (v !== undefined) { if (!last) { L.push({ v, gap, start }); gap = 0; start = false; } last = true; } else { last = false; if (/\s/.test(c)) { gap = Math.max(gap, 0.035); start = true; } else if (/[.!?…;:。！？]/.test(c)) { gap = 0.2; start = true; } else if (/[,–—、，]/.test(c)) { gap = 0.13; start = true; } } }
  const every = L.length > 26 ? L.length / 26 : 1, Q = L.filter((x, i) => Math.floor(i / every) !== Math.floor((i - 1) / every)), n = Q.length, end = s.trim().slice(-1), up = end === '?' || end === '？', hot = end === '!' || end === '！'; if (!n) return { ms: 0, level: () => 0, stop() {} };
  const on = ctx && ctx.state === 'running' && vol > 0, t0 = on ? ctx.currentTime + 0.03 : 0, d = on ? out(null, vol * (who === 'count' ? 0.55 : 0.42)) : null; let t = 0; const E = [];
  Q.forEach((x, i) => { t += x.gap; const k = i / Math.max(1, n - 1), len = d0 * (0.85 + Math.random() * 0.4) * (i === n - 1 ? 1.7 : x.start ? 1.12 : 1), p = f * (1.08 - k * 0.16 + (x.start ? 0.09 : 0) + (hot ? 0.1 : 0) + (Math.random() - 0.5) * 0.12) * (i === n - 1 ? (up ? 1.18 : 0.94) : 1); if (on) syl(t0 + t, p, p * (i === n - 1 ? (up ? 1.42 : hot ? 0.7 : 0.76) : 0.95 + Math.random() * 0.12), len, x.v + (Math.random() < 0.2 ? 1 : 0), d, 0.5, Math.random() < 0.7, vib); E.push([t, len]); t += len + 0.012; });
  if (on && who === 'count') noise(t0, t, 0.05, d, 'lowpass', 380, 160);
  return { ms: t * 1000, level: q => { for (const [a, l] of E) if (q >= a && q < a + l) return Math.sin(Math.PI * Math.min(1, (q - a) / l * 1.15)) ** 0.6 || 0; return 0; }, stop() { if (d && d.gain) try { d.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03); } catch { /* gone */ } } };
}
export function sfx(type, pos, slot = 0, k = 1) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  switch (type) {
    case 'jump': { const d = out(pos, 0.55); osc('sine', 260, 560, t, 0.14, 0.35, d); voice(t, VOICE[slot % 4] * (0.95 + Math.random() * 0.1), d, Math.random() > 0.5 ? 1 : 0); break; }
    case 'land': { const d = out(pos, 0.5 * k + 0.2); noise(t, 0.12, 0.5, d, 'lowpass', 500, 120); osc('sine', 120, 55, t, 0.16, 0.5, d); break; }
    case 'bonk': { const d = out(pos, 0.9); osc('triangle', 700, 180, t, 0.25, 0.4, d); noise(t, 0.15, 0.5, d, 'lowpass', 900, 150); for (let i = 0; i < 3; i++) osc('sine', 2200 + i * 300, 2600 + i * 300, t + 0.25 + i * 0.12, 0.08, 0.08, d); break; }
    case 'grab': { const d = out(pos, 0.45); osc('sine', 820, 460, t, 0.06, 0.3, d); noise(t, 0.03, 0.2, d, 'highpass', 2000); break; }
    case 'press': { const d = out(pos, 0.8); noise(t, 0.04, 0.4, d, 'bandpass', 1800); osc('sine', 660, 0, t + 0.02, 0.18, 0.2, d); osc('sine', 990, 0, t + 0.1, 0.25, 0.2, d); break; }
    case 'unpress': { const d = out(pos, 0.6); noise(t, 0.04, 0.3, d, 'bandpass', 1400); osc('sine', 660, 0, t + 0.02, 0.15, 0.15, d); osc('sine', 440, 0, t + 0.09, 0.2, 0.15, d); break; }
    case 'gate': { const d = out(pos, 0.9); noise(t, 1.0, 0.35, d, 'lowpass', 260, 120, 2); osc('sawtooth', 70, 55, t, 0.9, 0.06, d); break; }
    case 'lever': { const d = out(pos, 0.8); noise(t, 0.08, 0.5, d, 'bandpass', 900, 400, 3); osc('square', 180, 90, t, 0.08, 0.12, d); break; }
    case 'tick': { const d = out(pos, 0.7); osc('sine', 1300, 900, t, 0.05, 0.25, d); break; }
    case 'arm': { const d = out(pos, 0.8); for (let i = 0; i < 6; i++) noise(t + i * 0.06, 0.03, 0.35, d, 'bandpass', 2400, 0, 4); break; }
    case 'launch': { const d = out(pos, 1); noise(t, 0.6, 0.6, d, 'bandpass', 300, 2400, 1.5); osc('sine', 90, 40, t, 0.3, 0.6, d); break; }
    case 'checkpoint': { const d = out(null, 0.7); [523, 659, 784, 1047].forEach((f, i) => marimba(t + i * 0.08, f, 0.25, d)); break; }
    case 'respawn': { const d = out(pos, 0.6); noise(t, 0.7, 0.3, d, 'bandpass', 2400, 300, 2); break; }
    case 'poof': { const d = out(pos, 0.5); noise(t, 0.25, 0.4, d, 'lowpass', 1600, 300); break; }
    case 'finish': { const d = out(null, 0.9); [523, 659, 784, 1047, 1319].forEach((f, i) => marimba(t + i * 0.09, f, 0.3, d)); [523, 659, 784].forEach(f => osc('triangle', f, 0, t + 0.5, 1.4, 0.07, d)); noise(t + 0.45, 0.4, 0.3, d, 'highpass', 3000); break; }
    case 'lit': { const d = out(null, 1); [220, 277, 330, 440, 554].forEach((f, i) => { osc('sawtooth', f, 0, t + i * 0.05, 3.2, 0.03, d); osc('sine', f * 2, 0, t + i * 0.05, 3.2, 0.05, d); }); break; }
    case 'shutter': { const d = out(null, 0.75); noise(t, 0.035, 0.7, d, 'highpass', 2600); noise(t + 0.07, 0.05, 0.55, d, 'bandpass', 1500, 700, 1.4); osc('square', 1500, 900, t, 0.02, 0.1, d); noise(t + 0.18, 0.55, 0.14, d, 'bandpass', 900, 1500, 5); break; }
    // taking a thing out of the picture and putting it back: a rising and a falling glass tone, deeper the bigger it is
    case 'thlift': { const d = out(pos, 0.7); osc('sine', 330, 990, t, 0.22, 0.2, d); osc('triangle', 660, 1320, t + 0.05, 0.18, 0.08, d); break; }
    case 'thput': { const d = out(pos, 0.9), f = Math.max(52, 420 / Math.max(0.4, k)); osc('sine', f * 2, f, t, 0.3, 0.32, d); noise(t, 0.18, 0.35, d, 'lowpass', Math.max(180, 1600 / Math.max(0.5, k)), 120); break; }
    case 'photo': { const d = out(pos, 0.7); noise(t, 0.05, 0.5, d, 'highpass', 2400); [659, 988, 1319].forEach((f, i) => osc('sine', f, f, t + 0.04 + i * 0.05, 0.3, 0.09, d)); break; }
    case 'place': { const d = out(null, 0.85); noise(t, 0.12, 0.3, d, 'highpass', 3000, 1200); osc('sine', 180, 60, t + 0.04, 0.35, 0.5, d); [392, 523, 659, 784].forEach((f, i) => marimba(t + 0.05 + i * 0.045, f, 0.16, d)); noise(t + 0.06, 0.7, 0.16, d, 'bandpass', 500, 2600, 1.2); break; }
    case 'rewind': { const d = out(null, 0.7); for (let i = 0; i < 7; i++) osc('triangle', 900 - i * 85, 700 - i * 80, t + i * 0.045, 0.06, 0.13, d); noise(t, 0.4, 0.18, d, 'bandpass', 2600, 500, 2); break; }
    case 'crash': { const d = out(pos, Math.min(1, 0.45 + k * 0.07)); noise(t, 0.16, 0.8, d, 'highpass', 1400); noise(t, 0.55, 0.9, d, 'lowpass', 1500, 180); osc('sine', 130, 38, t, 0.4, 0.7, d); for (let i = 0; i < 4 + k; i++) { const q = t + 0.02 + Math.random() * 0.45; noise(q, 0.035, 0.45, d, 'bandpass', 700 + Math.random() * 2200, 0, 4); osc('triangle', 240 + Math.random() * 260, 120, q, 0.05, 0.16, d); } break; }
    case 'uncouple': { const d = out(pos, 1); noise(t, 0.09, 0.8, d, 'highpass', 1800); osc('square', 320, 90, t, 0.16, 0.2, d); osc('sine', 90, 34, t + 0.05, 0.6, 0.7, d); noise(t + 0.1, 0.9, 0.35, d, 'lowpass', 700, 90); break; }
    case 'clang': { const d = out(pos, 0.9); for (const f of [523, 1187, 1913]) osc('sine', f, f * 0.98, t, 0.5, 0.12, d); noise(t, 0.04, 0.6, d, 'highpass', 2400); break; }
    case 'brake': { const d = out(null, 0.7); noise(t, 3.2, 0.34, d, 'bandpass', 3800, 1900, 7); osc('sawtooth', 2300, 1500, t, 2.8, 0.035, d); noise(t, 3, 0.4, d, 'lowpass', 300, 90); break; }
    case 'trainjump': { const d = out(null, 0.9); for (const f of [466, 554, 698]) { osc('sawtooth', f, f * 1.02, t, 1.5, 0.06, d); osc('square', f, f * 1.02, t, 1.5, 0.03, d); } noise(t, 1.4, 0.2, d, 'bandpass', 1600, 0, 2); break; }
    // somebody very big has something in the nose
    case 'sniff': { const d = out(pos, 0.9); for (let i = 0; i < 3; i++) noise(t + i * 0.34, 0.26, 0.34 + i * 0.12, d, 'bandpass', 500 + i * 160, 1500 + i * 300, 1.6); osc('sine', 150, 260, t + 0.7, 0.55, 0.22, d); break; }
    case 'achoo': { const d = out(pos, 1); noise(t, 0.1, 0.9, d, 'bandpass', 2400, 1500, 0.8); noise(t + 0.05, 0.75, 1.0, d, 'lowpass', 3400, 260); osc('sawtooth', 420, 70, t, 0.4, 0.4, d); osc('sine', 110, 38, t + 0.04, 0.6, 0.6, d); break; }
    case 'hiss': { const d = out(pos, 0.5); noise(t, 0.9, 0.5, d, 'highpass', 2600, 1400); break; }
    // a string that is struck: k counts the white keys from C, a half is the black one after it
    case 'key': { const d = out(pos, 1), n = Math.floor(k), f = 261.63 * Math.pow(2, (Math.floor(n / 7) * 12 + [0, 2, 4, 5, 7, 9, 11][n % 7] + (k > n ? 1 : 0)) / 12); [[1, 0.34, 1.5], [2, 0.15, 1.0], [3, 0.08, 0.7], [4.01, 0.045, 0.45], [5.03, 0.025, 0.3], [6.05, 0.015, 0.2]].forEach(([m, v, l]) => osc('sine', f * m, 0, t, l, v, d)); osc('triangle', f * 1.0015, 0, t, 1.1, 0.10, d); noise(t, 0.018, 0.22, d, 'bandpass', 2600, 0, 1.2); break; }
    case 'note': { const d = out(pos, 0.9), f = 523.25 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12][k % 8] / 12); marimba(t, f, 0.55, d); osc('sine', f * 3, f * 3, t, 0.25, 0.06, d); break; }
    case 'clack': { const d = out(pos, 0.7); noise(t, 0.05, 0.6, d, 'bandpass', 1500 + (k % 5) * 160, 700, 3); osc('sine', 420 + (k % 6) * 40, 260, t, 0.07, 0.3, d); break; }
    case 'toot': { const d = out(pos, 0.7); for (const q of [0, 0.34]) { osc('square', 622, 616, t + q, q ? 0.5 : 0.2, 0.05, d); osc('square', 784, 778, t + q, q ? 0.5 : 0.2, 0.05, d); osc('sine', 622, 616, t + q, q ? 0.5 : 0.2, 0.2, d); } break; }
    case 'boost': { const d = out(pos, 0.8); osc('sawtooth', 180, 760, t, 0.42, 0.13, d); osc('sine', 360, 1500, t, 0.4, 0.16, d); noise(t, 0.5, 0.4, d, 'bandpass', 500, 2600, 1.2); break; }
    case 'baa': { const d = out(pos, 0.7), p = 330 + Math.random() * 130, n = 7 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { osc('sawtooth', p * (1 + (i % 2) * 0.05) * (1 - i * 0.012), p * 0.97, t + i * 0.052, 0.05, 0.13, d); osc('triangle', p * 2.1, p * 2, t + i * 0.052, 0.05, 0.07, d); } break; }
    case 'unlock': { const d = out(null, 0.8); noise(t, 0.05, 0.5, d, 'highpass', 2500); [523, 784, 1047, 1319].forEach((f, i) => marimba(t + 0.05 + i * 0.07, f, 0.24, d)); break; }
    case 'pen': { const d = out(pos, 0.7); marimba(t, 660, 0.25, d); marimba(t + 0.08, 880, 0.2, d); break; }
    case 'hop': { const d = out(pos, 0.6); noise(t, 0.16, 0.35, d, 'bandpass', 900, 2600, 1.2); osc('sine', 420, 980, t, 0.15, 0.3, d); osc('triangle', 840, 1500, t + 0.03, 0.1, 0.1, d); break; }
    case 'dash': { const d = out(pos, 0.8); noise(t, 0.34, 0.8, d, 'bandpass', 2600, 420, 1.1); osc('sawtooth', 300, 90, t, 0.2, 0.08, d); break; }
    case 'cloud': { const d = out(pos, 0.7); noise(t, 0.3, 0.3, d, 'lowpass', 1500, 400); osc('sine', 330, 660, t, 0.22, 0.22, d); osc('sine', 494, 988, t + 0.06, 0.2, 0.12, d); break; }
    case 'titan': { const d = out(pos, 1); osc('sawtooth', 70, 150, t, 0.6, 0.2, d); osc('sine', 60, 110, t, 0.7, 0.6, d); noise(t, 0.5, 0.35, d, 'lowpass', 300, 900); break; }
    case 'grow': { const d = out(pos, 0.7); osc('sine', 240, 900, t, 0.35, 0.3, d); osc('triangle', 360, 1300, t + 0.05, 0.3, 0.1, d); break; }
    case 'shrink': { const d = out(pos, 0.7); osc('sine', 1100, 320, t, 0.35, 0.28, d); osc('triangle', 1600, 480, t + 0.03, 0.3, 0.09, d); break; }
    case 'quake': { const d = out(pos, Math.min(1, 0.5 + k * 0.6)); osc('sine', 90, 30, t, 0.45, 1, d); noise(t, 0.4, 0.8, d, 'lowpass', 420, 70); break; }
    case 'grip': { const d = out(pos, 0.9); osc('sine', 620, 160, t, 0.09, 0.5, d); noise(t, 0.05, 0.5, d, 'lowpass', 1400, 300); osc('sine', 180, 520, t + 0.08, 0.12, 0.25, d); break; }
    case 'twin': { const d = out(pos, 0.9); noise(t, 0.24, 0.8, d, 'lowpass', 900, 160); osc('square', 210, 80, t, 0.12, 0.16, d); osc('sine', 110, 50, t, 0.3, 0.6, d); break; }
    case 'nopw': { const d = out(null, 0.35); osc('square', 190, 150, t, 0.09, 0.14, d); break; }
    case 'gold': { const d = out(null, 0.95); [659, 784, 988, 1319, 1568].forEach((f, i) => { marimba(t + i * 0.07, f, 0.28, d); osc('sine', f * 2, f * 2, t + i * 0.07, 0.35, 0.04, d); }); break; }
    case 'ring': { const d = out(null, 0.8), b = 523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][k % 8] / 12); marimba(t, b, 0.3, d); marimba(t + 0.07, b * 1.5, 0.22, d); osc('sine', b * 2, b * 2, t + 0.05, 0.5, 0.08, d); break; }
    // messing about with friends
    case 'smack': { const d = out(pos, 0.75 + Math.min(3, k) * 0.12), n = Math.min(3, k | 0); noise(t, 0.045, 1.0, d, 'highpass', 1500 - n * 250); noise(t, 0.1, 0.6, d, 'bandpass', 1900 - n * 350, 700, 1.4); osc('sine', 260 - n * 40, 70, t, 0.12 + n * 0.05, 0.4 + n * 0.12, d); if (n > 1) { osc('triangle', 180, 620, t + 0.05, 0.22, 0.25, d); const p = VOICE[slot % 4]; syl(t + 0.06, p * 1.5, p * 2.1, 0.2, 1, d, 0.35, false); } break; }
    case 'scissor': { const d = out(pos, 0.8); for (let i = 0; i < 5; i++) { noise(t + i * 0.13, 0.05, 0.5, d, 'highpass', 4200 + i * 300); osc('square', 2600 + (i % 2) * 500, 1900, t + i * 0.13, 0.03, 0.04, d); } break; }
    case 'whiff': { const d = out(pos, 0.32); noise(t, 0.16, 0.4, d, 'bandpass', 700, 2400, 1.6); break; }
    case 'uplift': { const d = out(pos, 0.8), p = VOICE[slot % 4]; osc('sine', 180, 520, t, 0.24, 0.3, d); syl(t + 0.05, p * 1.1, p * 1.8, 0.26, 3, d, 0.45, false, 0.05); break; }
    case 'hurl': { const d = out(pos, 0.95), p = VOICE[slot % 4]; noise(t, 0.32, 0.6, d, 'bandpass', 500, 2600, 1.2); syl(t + 0.03, p * 1.5, p * (k > 1 ? 2.5 : 1.8), k > 1 ? 0.8 : 0.35, 0, d, 0.5, false, 0.05); break; }
    case 'wriggle': { const d = out(pos, 0.45), p = VOICE[slot % 4]; syl(t, p * 1.4, p * 1.7, 0.08, 5, d, 0.4); break; }
    case 'escape': { const d = out(pos, 0.8); osc('triangle', 220, 880, t, 0.18, 0.3, d); osc('sine', 660, 990, t + 0.1, 0.16, 0.16, d); break; }
    case 'freeze': { const d = out(pos, 0.9); noise(t, 0.5, 0.35, d, 'highpass', 5200, 2600, 0.8); [1568, 2093, 2637, 3136].forEach((f, i) => osc('sine', f, f * 0.99, t + i * 0.035, 0.5, 0.09, d)); osc('sine', 300, 120, t, 0.2, 0.3, d); break; }
    case 'crack': { const d = out(pos, 0.6); noise(t, 0.05, 0.8, d, 'highpass', 3200); noise(t + 0.03, 0.08, 0.4, d, 'bandpass', 2600, 1200, 2); break; }
    case 'thaw': { const d = out(pos, 0.85); noise(t, 0.25, 0.8, d, 'highpass', 2600); for (let i = 0; i < 6; i++) osc('sine', 1800 + Math.random() * 1600, 1500, t + 0.02 + i * 0.03, 0.12, 0.08, d); break; }
    case 'cluck': { const d = out(pos, 0.6), n = Math.random() < 0.25 ? 4 : 1 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) { const l = n === 4 && i === 3, q = t + i * 0.13; osc('sawtooth', l ? 520 : 610 + Math.random() * 60, l ? 1050 : 430, q, l ? 0.28 : 0.07, 0.14, d); osc('square', l ? 540 : 640, l ? 1080 : 450, q, l ? 0.26 : 0.06, 0.05, d); } break; }
    case 'chick': case 'unchick': { const d = out(pos, 0.9); noise(t, 0.3, 0.5, d, 'lowpass', 2600, 500); [880, 1175, 1568].forEach((f, i) => osc('triangle', type === 'chick' ? f : f * 0.8, type === 'chick' ? f * 0.6 : f * 1.3, t + i * 0.04, 0.22, 0.12, d)); break; }
    case 'flat': { const d = out(pos, 0.95); osc('sine', 420, 60, t, 0.28, 0.5, d); noise(t, 0.12, 0.7, d, 'lowpass', 1200, 200); break; }
    case 'unflat': { const d = out(pos, 0.8); osc('triangle', 130, 640, t, 0.34, 0.4, d); osc('sine', 260, 1280, t + 0.03, 0.26, 0.14, d); break; }
    case 'pop': { const d = out(pos, 0.9); noise(t, 0.04, 1.0, d, 'highpass', 1200); osc('sine', 900, 260, t, 0.09, 0.5, d); osc('sine', 1400, 2300, t + 0.05, 0.12, 0.12, d); break; }
    case 'bubble': { const d = out(pos, 0.7); osc('sine', 320, 1100, t, 0.35, 0.22, d); osc('sine', 480, 1600, t + 0.08, 0.3, 0.12, d); break; }
    // guns: a crack, a thump, the street answering. k: which one
    case 'bang': { if (k < 13) break; const d = out(pos, 1.7), clk = (q, v = 0.5) => { noise(t + q, 0.028, v, d, 'bandpass', 2600, 1500, 2.4); osc('square', 430, 260, t + q, 0.022, 0.10 * v, d); };
      if (k === 13) { noise(t, 0.018, 1.1, d, 'highpass', 1900, 0, 1, 0.001); noise(t, 0.15, 0.95, d, 'lowpass', 2800, 320, 1, 0.002); osc('sine', 200, 50, t, 0.11, 0.95, d); noise(t + 0.03, 0.55, 0.10, verb, 'bandpass', 950, 300, 0.7); }
      else if (k === 14) { const f = 1 + (Math.random() - 0.5) * 0.12; noise(t, 0.013, 0.8, d, 'highpass', 2300 * f, 0, 1, 0.001); noise(t, 0.085, 0.75, d, 'lowpass', 2300 * f, 420, 1, 0.002); osc('sine', 175 * f, 62, t, 0.07, 0.65, d); noise(t + 0.03, 0.3, 0.045, verb, 'bandpass', 900, 350, 0.7); }
      else if (k === 15) { noise(t, 0.028, 1.35, d, 'highpass', 900, 0, 1, 0.001); noise(t, 0.42, 1.25, d, 'lowpass', 1600, 90, 1, 0.002); osc('sine', 112, 31, t, 0.34, 1.2, d); noise(t + 0.04, 1.1, 0.17, verb, 'bandpass', 520, 160, 0.6); clk(0.27, 0.55); clk(0.47, 0.75); }
      else { noise(t, 0.02, 1.5, d, 'highpass', 2700, 0, 1, 0.001); noise(t, 0.30, 1.2, d, 'lowpass', 3300, 140, 1, 0.002); osc('sine', 150, 29, t, 0.38, 1.15, d); noise(t + 0.05, 2.1, 0.24, verb, 'bandpass', 700, 170, 0.6); clk(0.40, 0.4); clk(0.55, 0.45); clk(0.80, 0.45); clk(0.93, 0.6); } break; }
    case 'flush': { const d = out(pos, 0.8); noise(t, 2.2, 0.55, d, 'bandpass', 900, 260, 0.8); noise(t + 0.15, 1.6, 0.5, d, 'lowpass', 1500, 180); for (let i = 0; i < 7; i++) osc('sine', 260 - i * 18, 130, t + 1.5 + i * 0.12, 0.09, 0.14, d); break; }
    case 'shower': { const d = out(pos, 0.6); noise(t, 5, 0.42, d, 'highpass', 2600, 2200, 0.6, 0.3); noise(t, 5, 0.25, d, 'bandpass', 900, 800, 0.7, 0.3); break; }
    case 'dry': { const d = out(pos, 0.6); noise(t, 0.02, 0.5, d, 'bandpass', 3200, 2200, 3); osc('square', 620, 500, t, 0.018, 0.10, d); break; }
    case 'gunup': { const d = out(pos, 0.75); noise(t, 0.03, 0.6, d, 'bandpass', 2300, 1500, 2.4); osc('square', 380, 240, t, 0.025, 0.09, d); noise(t + 0.13, 0.035, 0.85, d, 'bandpass', 2900, 1700, 2.4); osc('square', 520, 300, t + 0.13, 0.025, 0.12, d); marimba(t + 0.2, 880, 0.12, d); break; }
    case 'gundown': { const d = out(pos, 0.5); noise(t + 0.25, 0.09, 0.6, d, 'lowpass', 900, 220); noise(t + 0.27, 0.03, 0.4, d, 'bandpass', 2600, 1400, 3); break; }
    case 'tossgun': { const d = out(pos, 0.6); noise(t, 0.2, 0.35, d, 'bandpass', 800, 2400, 1.6); break; }
    case 'scope': { const d = out(null, 0.5); noise(t, 0.05, 0.25, d, 'bandpass', 1800, 3600, 1.5); osc('sine', 1400, 1900, t, 0.04, 0.08, d); break; }
    case 'hitm': { const d = out(null, 0.8); noise(t, 0.022, 0.5, d, 'bandpass', 3400, 2200, 2.2); osc('triangle', 1250, 760, t, 0.05, 0.28, d); if (k) { osc('sine', 1568, 1568, t + 0.05, 0.24, 0.16, d); osc('sine', 2349, 2349, t + 0.09, 0.3, 0.12, d); } break; }
    case 'hithead': { const d = out(null, 0.9); [1, 2.76, 5.4].forEach((m, i) => osc('sine', 1180 * m, 1180 * m, t, 0.5 - i * 0.14, 0.26 / (i + 1), d)); noise(t, 0.02, 0.5, d, 'highpass', 3200); if (k) osc('sine', 1770, 1770, t + 0.09, 0.4, 0.16, d); break; }
    case 'thud': { const d = out(pos, 0.9); noise(t, 0.06, 0.6, d, 'lowpass', 900, 200); osc('sine', 210, 80, t, 0.09, 0.5, d); break; }
    case 'alarm1': { const d = out(pos, 0.9); osc('square', 740, 740, t, 0.09, 0.22, d); osc('square', 1108, 1108, t + 0.1, 0.22, 0.24, d); break; }
    case 'sgwin': { const d = out(null, 0.8); [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { marimba(t + i * 0.11, f, 0.3, d); osc('triangle', f / 2, f / 2, t + i * 0.11, 0.3, 0.16, d); }); break; }
    // the story in chapters: breath, paper, wood, brass
    case 'puf': { const d = out(pos, 0.62), f = 0.92 + Math.random() * 0.16; noise(t, 0.17, 0.75, d, 'bandpass', 700 * f, 1900 * f, 0.9, 0.012); noise(t, 0.09, 0.35, d, 'lowpass', 420, 160, 0.8); osc('sine', 190 * f, 92, t, 0.09, 0.22, d); osc('triangle', 620 * f, 880 * f, t + 0.10, 0.07, 0.05, d); break; }
    case 'umbo': { const d = out(pos, 0.55); noise(t, 0.12, 0.5, d, 'bandpass', 900, 2600, 1.1); osc('triangle', 240, 620, t, 0.10, 0.20, d); noise(t + 0.08, 0.05, 0.5, d, 'highpass', 2600); break; }
    case 'umbc': { const d = out(pos, 0.4); noise(t, 0.10, 0.4, d, 'bandpass', 2200, 700, 1.1); osc('triangle', 520, 210, t, 0.09, 0.14, d); break; }
    case 'thump': { const d = out(pos, 0.7 + 0.25 * k); noise(t, 0.22, 0.9, d, 'lowpass', 520, 90, 0.8); osc('sine', 120, 42, t, 0.30, 0.7, d); osc('triangle', 260, 120, t, 0.09, 0.3, d); for (let i = 1; i < 3; i++) { osc('sine', 105, 48, t + 0.17 * i, 0.12, 0.28 / i, d); noise(t + 0.17 * i, 0.07, 0.3 / i, d, 'lowpass', 600); } break; }
    case 'latch': { const d = out(pos, 0.8); noise(t, 0.03, 0.8, d, 'highpass', 2200); osc('triangle', 1250, 700, t, 0.05, 0.3, d); osc('triangle', 760, 420, t + 0.07, 0.07, 0.35, d); for (const [f, q] of [[1568, 0.10], [2093, 0.18], [2637, 0.26]]) osc('sine', f, f, t + q, 0.5, 0.10, d); break; }
    case 'creak': { const d = out(pos, 0.4); for (let i = 0; i < 7; i++) osc('sawtooth', 260 + i * 22 + Math.random() * 30, 240, t + i * 0.035, 0.03, 0.07, d); noise(t, 0.05, 0.3, d, 'bandpass', 1400, 0, 2); break; }
    case 'ratchet': { const d = out(pos, 0.6); for (let i = 0; i < 3; i++) { noise(t + i * 0.055, 0.02, 0.6, d, 'bandpass', 2600, 0, 3); osc('triangle', 900 + i * 60, 500, t + i * 0.055, 0.03, 0.22, d); } break; }
    case 'frost': { const d = out(pos, 0.42), f = 0.9 + Math.random() * 0.2; noise(t, 0.24, 0.5, d, 'highpass', 4200 * f, 6200 * f, 0.8, 0.02); noise(t, 0.2, 0.22, d, 'bandpass', 1800 * f, 2600 * f, 2.2, 0.03); if (Math.random() < 0.5) osc('sine', 2900 * f, 3900 * f, t + 0.05, 0.09, 0.035, d); break; }
    case 'squirt': { const d = out(pos, 0.5), f = 0.9 + Math.random() * 0.2; noise(t, 0.16, 0.5, d, 'bandpass', 900 * f, 2100 * f, 2.6, 0.012); osc('sine', 420 * f, 210 * f, t, 0.10, 0.16, d); noise(t + 0.08, 0.09, 0.3, d, 'lowpass', 1500, 500, 1); break; }
    // water that freezes in a moment, something thick that runs, a knuckle on glass
    case 'ice': { const d = out(pos, 0.45), f = 0.9 + Math.random() * 0.25; for (let i = 0; i < 4; i++) osc('sine', (2300 + i * 740) * f, (2500 + i * 760) * f, t + i * 0.022, 0.10, 0.13, d); noise(t, 0.12, 0.4, d, 'highpass', 5200, 7000, 1, 0.004); noise(t + 0.03, 0.05, 0.4, d, 'bandpass', 1400 * f, 900 * f, 3, 0.002); break; }
    case 'slurp': { const d = out(pos, 0.6), l = k ? 0.7 : 0.28; noise(t, l, 0.5, d, 'lowpass', 900, 260, 3, 0.03); osc('sine', 190, 80, t, l * 0.8, 0.35, d); osc('sine', 320, 120, t + 0.06, l * 0.6, 0.18, d); break; }
    case 'tock': { const d = out(pos, 0.8); for (const [f, v, l] of [[610, 0.45, 0.16], [1480, 0.25, 0.12], [2650, 0.14, 0.2]]) osc('sine', f, f * 0.97, t, l, v, d); noise(t, 0.02, 0.6, d, 'bandpass', 1800, 1200, 1, 0.001); break; }
    // a bell in a hen, bread that is done
    case 'ding': { const d = out(pos, 0.7); for (const [f, v, l] of [[2093, 0.30, 1.1], [4186, 0.12, 0.6], [5587, 0.07, 0.35], [2110, 0.12, 0.9]]) osc('sine', f, f, t, l, v, d); noise(t, 0.012, 0.4, d, 'highpass', 5000, 5000, 1, 0.001); if (k) for (let i = 1; i < 9; i++) osc('sine', 2093, 2093, t + i * 0.055, 0.12, 0.16, d); break; }
    case 'sizz': { const d = out(pos, 0.5); noise(t, k ? 1.3 : 0.45, 0.5, d, 'highpass', 3200, 5200, 0.8, 0.02); noise(t, k ? 1.0 : 0.3, 0.25, d, 'bandpass', 1800, 2600, 1.4, 0.02); for (let i = 0; i < (k ? 9 : 3); i++) noise(t + Math.random() * (k ? 1 : 0.3), 0.012, 0.5, d, 'highpass', 4000, 3000, 1, 0.002); break; }
    // steam through a small hole: k 0 a toot, 1 a hiss, 2 the whole whistle
    case 'kettle': { const d = out(pos, 0.55), l = [0.5, 0.75, 4.2][k | 0] || 0.5; noise(t, l, 0.30, d, 'highpass', 3000, 5200, 0.8, 0.06); if (k !== 1) { const g = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + (k ? 0.5 : 0.08)); g.gain.setValueAtTime(0.16, t + l - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + l); g.connect(d); v.frequency.value = 11; vg.gain.value = 26; v.connect(vg); for (const [f, q] of [[1480, 1], [2217, 0.5]]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.72, t); o.frequency.exponentialRampToValueAtTime(f, t + (k ? 0.6 : 0.1)); vg.connect(o.frequency); const h = ctx.createGain(); h.gain.value = q; o.connect(h).connect(g); o.start(t); o.stop(t + l); } v.start(t); v.stop(t + l); } break; }
    case 'glug': { const d = out(pos, 0.7); for (let i = 0; i < 13; i++) { const s = t + i * 0.24 + Math.random() * 0.06, f = 150 + i * 14 + Math.random() * 40; osc('sine', f, f * 1.9, s, 0.13, 0.32, d); } noise(t, 3.2, 0.3, d, 'lowpass', 900, 400, 1, 0.3); break; }
    // a cat. k: 0 a question, 1 not amused
    case 'meow': { const d = out(pos, 0.8), l = k ? 0.9 : 0.75, g = ctx.createGain(), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.Q.value = 4; f2.Q.value = 6; f1.frequency.setValueAtTime(700, t); f1.frequency.linearRampToValueAtTime(1500, t + l * 0.4); f1.frequency.linearRampToValueAtTime(600, t + l); f2.frequency.setValueAtTime(1900, t); f2.frequency.linearRampToValueAtTime(2700, t + l * 0.4); f2.frequency.linearRampToValueAtTime(1200, t + l); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9, t + 0.09); g.gain.linearRampToValueAtTime(0.7, t + l * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + l); const o = ctx.createOscillator(), o2 = ctx.createOscillator(); o.type = 'sawtooth'; o2.type = 'square'; const p = k ? [310, 250, 190] : [380, 560, 340]; for (const [x, m] of [[o, 1], [o2, 1.004]]) { x.frequency.setValueAtTime(p[0] * m, t); x.frequency.linearRampToValueAtTime(p[1] * m, t + l * 0.35); x.frequency.linearRampToValueAtTime(p[2] * m, t + l); x.connect(f1); x.connect(f2); x.start(t); x.stop(t + l); } f1.connect(g); f2.connect(g); g.connect(d); if (k) noise(t, 0.8, 0.5, d, 'highpass', 2600, 3600, 0.7, 0.08); break; }
    case 'cork': { const d = out(pos, 0.8); osc('sine', 300, 1150, t, 0.05, 0.6, d); noise(t, 0.05, 0.6, d, 'bandpass', 1500, 500, 1.2); osc('triangle', 180, 90, t + 0.04, 0.09, 0.3, d); break; }
    case 'pok': { const d = out(pos, 0.9); osc('triangle', 520, 210, t, 0.09, 0.6, d); noise(t, 0.05, 0.7, d, 'bandpass', 1900, 700, 1.4); osc('sine', 980, 1480, t + 0.05, 0.10, 0.22, d); break; }
    case 'snap': { const d = out(pos, 1); noise(t, 0.05, 1, d, 'highpass', 1800); osc('square', 1500, 90, t, 0.08, 0.35, d); for (let i = 0; i < 9; i++) osc('triangle', 520 + (i % 2) * 140, 480, t + 0.05 + i * 0.05, 0.05, 0.4 * Math.pow(0.8, i), d); noise(t + 0.02, 0.35, 0.8, d, 'lowpass', 900, 100, 0.8); break; }
    case 'marbles': { const d = out(pos, 0.9); noise(t, 0.25, 0.5, d, 'highpass', 2600); for (let i = 0; i < 34; i++) { const q = t + 0.03 + Math.pow(i / 34, 1.4) * 1.9, f = 1700 + Math.random() * 2600; osc('sine', f, f * 0.97, q, 0.05, 0.20 * (1 - i / 44), d); } noise(t + 0.4, 1.9, 0.5, d, 'lowpass', 240, 160, 0.7); break; }
    case 'cymbal': { const d = out(pos, k ? 1 : 0.6), T = k ? 1.5 : 0.7; noise(t, T, k ? 0.55 : 0.35, d, 'highpass', 3600, 5200, 0.7); noise(t, 0.05, 0.8, d, 'bandpass', 2400, 0, 0.8); for (const f of [1247, 1873, 2411, 3307, 4129, 5297]) osc('square', f, f * 0.995, t, T * (0.5 + Math.random() * 0.5), 0.022, d); break; }
    case 'dizzy': { const d = out(pos, 0.7); for (let i = 0; i < 10; i++) { const f = 1500 + S2(i) * 500; osc('sine', f, f * 1.25, t + i * 0.13, 0.07, 0.22, d); osc('sine', f * 1.25, f, t + i * 0.13 + 0.06, 0.05, 0.16, d); } break; }
    case 'bonk2': { const d = out(pos, 0.95); osc('sine', 210, 95, t, 0.24, 0.8, d); noise(t, 0.05, 0.6, d, 'lowpass', 1400); osc('triangle', 330, 660, t + 0.12, 0.10, 0.35, d); osc('triangle', 660, 330, t + 0.22, 0.12, 0.30, d); for (let i = 0; i < 4; i++) osc('triangle', [784, 988, 1175, 1568][i], 0, t + 0.36 + i * 0.075, 0.14, 0.22, d); break; }
    case 'zap2': { const d = out(pos, 0.9); if (k) { noise(t, 0.7, 0.9, d, 'lowpass', 5200, 160, 0.6); osc('sine', 1900, 70, t, 0.9, 0.55, d); osc('sawtooth', 900, 60, t, 0.5, 0.14, d); for (let i = 0; i < 9; i++) osc('sine', 2600 * Math.pow(0.86, i), 1200 * Math.pow(0.86, i), t + 0.25 + i * 0.13, 0.13, 0.13, d); } else { osc('sawtooth', 60, 340, t, 1.0, 0.16, d, 'lin'); osc('sine', 200, 1500, t, 1.0, 0.22, d); for (let i = 0; i < 12; i++) noise(t + i * 0.08, 0.03, 0.35, d, 'highpass', 3000); } break; }
    case 'sgpop': { const d = out(pos, 1); noise(t, 0.5, 0.8, d, 'lowpass', 900, 90, 0.7); osc('sine', 130, 45, t, 0.35, 0.4, d); for (let i = 0; i < 12; i++) noise(t + 0.35 + Math.random() * 0.9, 0.03, 0.22, d, 'highpass', 3000 + Math.random() * 3000); break; }
    case 'sgboom': { const d = out(pos, 1.5); osc('sine', 110, 28, t, 0.9, 1.3, d); noise(t, 0.10, 1.2, d, 'highpass', 900); noise(t, 1.5, 1.2, d, 'lowpass', 900, 70); noise(t + 0.12, 2.2, 0.4, d, 'lowpass', 380, 60); break; }
    case 'dead': { const d = out(null, 0.9); [220, 196, 164.8, 130.8].forEach((f, i) => { osc('triangle', f, f * 0.98, t + i * 0.24, 0.6, 0.35, d); osc('sine', f / 2, f / 2, t + i * 0.24, 0.8, 0.4, d); }); noise(t, 0.6, 0.5, d, 'lowpass', 420, 90); for (const q of [1.25, 1.55, 2.4, 2.7]) osc('sine', 70, 42, t + q, 0.16, 0.8, d); break; }
    case 'heal': { const d = out(pos, 0.7); [523, 659, 784, 1047, 1319].forEach((f, i) => osc('sine', f, f, t + i * 0.07, 0.4, 0.28, d)); break; }
    case 'gko': { const d = out(pos, 1.1), p = VOICE[slot % 4]; osc('sine', 260, 55, t, 0.2, 0.9, d); noise(t, 0.12, 0.8, d, 'lowpass', 1200, 160); for (const q of [0.08, 0.3]) [1, 1.52, 2.41, 3.3].forEach((m, i) => osc('sine', 860 * m, 860 * m, t + q, 0.75 - i * 0.12, 0.18 / (i + 1), d)); syl(t + 0.06, p * 1.7, p * 0.7, 0.5, 3, d, 0.5, false, 0.07); for (let i = 0; i < 6; i++) osc('sine', 2300 + (i % 2) * 500, 2900 + (i % 2) * 300, t + 0.9 + i * 0.16, 0.07, 0.07, d, 'lin'); break; }
    case 'ric': { const d = out(pos, 0.8); noise(t, 0.05, 0.6, d, 'bandpass', 2100, 700, 1.4); if (Math.random() < (k > 14 ? 0.2 : 0.34)) osc('sine', 2500 + Math.random() * 900, 900, t + 0.01, 0.28, 0.09, d); break; }
    case 'ping': { const d = out(pos, 0.9), f = 620 + Math.random() * 260; [1, 2.32, 4.1].forEach((m, i) => osc('triangle', f * m, f * m * 0.985, t, 0.22 - i * 0.05, 0.16 / (i + 1), d)); noise(t, 0.03, 0.7, d, 'highpass', 2600); break; }
    case 'shell': { const d = out(pos, 0.35), f = k ? 1300 : 4200 + Math.random() * 900; for (let i = 0; i < 3; i++) osc('sine', f * (1 + i * 0.05), f, t + i * 0.07, 0.06, 0.14 / (i + 1), d); break; }
    case 'alarm': { const d = out(pos, 0.95); for (let i = 0; i < 12; i++) { osc('sawtooth', i % 2 ? 415 : 523, i % 2 ? 415 : 523, t + i * 0.52, 0.26, 0.11, d); osc('square', i % 2 ? 330 : 415, i % 2 ? 330 : 415, t + i * 0.52, 0.26, 0.05, d); } break; }
    case 'wake': { const d = out(pos, 0.7), p = VOICE[slot % 4]; syl(t, p * 0.8, p * 1.3, 0.35, 0, d, 0.45, false, 0.05); break; }
    case 'got': { const d = out(pos, 0.7); [659, 880, 1319].forEach((f, i) => marimba(t + i * 0.055, f, 0.24, d)); break; }
    case 'shoot': { if (k === 1) { const d = out(pos, 1); noise(t, 0.05, 1.0, d, 'highpass', 700); osc('sine', 520, 90, t, 0.13, 0.9, d); noise(t + 0.02, 0.3, 0.4, d, 'lowpass', 900, 150); } else if (k === 2) { const d = out(pos, 0.9); osc('triangle', 130, 620, t, 0.24, 0.5, d); for (let i = 0; i < 5; i++) osc('sine', 700 + i * 130, 900 + i * 130, t + i * 0.02, 0.06, 0.08, d); } else if (k === 5) { const d = out(pos, 0.8); osc('sine', 620, 160, t, 0.09, 0.5, d); noise(t, 0.2, 0.4, d, 'bandpass', 900, 3000, 1.6); } else if (k === 7) { const d = out(pos, 0.8); osc('sine', 700, 1900, t, 0.4, 0.14, d); osc('triangle', 940, 2500, t + 0.05, 0.4, 0.08, d); } else { const d = out(pos, 0.6); noise(t, 0.24, 0.45, d, 'bandpass', 700, 2300, 1.4); } break; }
    case 'fizz': { const d = out(pos, 0.6); if (k === 4) noise(t, 0.2, 0.7, d, 'highpass', 2600); else if (k === 10) noise(t, 0.25, 0.7, d, 'lowpass', 1200, 200); else { noise(t, 0.07, 0.6, d, 'bandpass', 1300, 500, 1.5); osc('sine', 300, 140, t, 0.08, 0.3, d); } break; }
    case 'pie': { const d = out(pos, 0.95), p = VOICE[slot % 4]; noise(t, 0.3, 0.9, d, 'lowpass', 1700, 200, 0.8); osc('sine', 240, 70, t, 0.16, 0.5, d); for (let i = 0; i < 4; i++) osc('sine', 400 + Math.random() * 400, 180, t + 0.05 + i * 0.05, 0.08, 0.14, d); syl(t + 0.12, p * 0.9, p * 0.7, 0.3, 3, d, 0.35, false); break; }
    case 'slip': { const d = out(pos, 0.95), p = VOICE[slot % 4]; osc('sine', 420, 1500, t, 0.22, 0.3, d, 'lin'); syl(t + 0.08, p * 1.9, p * 1.1, 0.4, 0, d, 0.45, false, 0.06); break; }
    case 'swap': { const d = out(null, 0.6); for (let i = 0; i < 6; i++) osc('triangle', i % 2 ? 1320 : 660, i % 2 ? 660 : 1320, t + i * 0.05, 0.09, 0.13, d); noise(t, 0.4, 0.2, d, 'bandpass', 600, 3200, 2); break; }
    case 'rocket': { const d = out(pos, 1); noise(t, 2.0, 0.8, d, 'bandpass', 420, 900, 0.7); noise(t, 0.15, 0.8, d, 'highpass', 1200); osc('sawtooth', 90, 180, t, 1.9, 0.12, d); break; }
    case 'belly': { const d = out(pos, 0.8); osc('triangle', 170, 420, t, 0.2, 0.5, d); noise(t, 0.06, 0.4, d, 'lowpass', 900, 200); break; }
    case 'yank': { const d = out(pos, 0.8); osc('sine', 900, 260, t, 0.2, 0.3, d); noise(t, 0.2, 0.4, d, 'bandpass', 2600, 700, 1.6); break; }
    // games against each other
    case 'beep': { const d = out(null, 0.75), f = k ? 1047 : 523; osc('square', f, f, t, k ? 0.6 : 0.16, 0.12, d); osc('sine', f, f, t, k ? 0.7 : 0.2, 0.3, d); break; }
    case 'whistle': { const d = out(null, 0.55); for (const q of [0, k ? 0.22 : 0]) { for (let i = 0; i < 8; i++) osc('sine', 2350 + (i % 2) * 130, 2350 + (i % 2) * 130, t + q + i * 0.025, 0.03, 0.22, d); if (!k) break; } break; }
    case 'crowd': { const d = out(null, 0.5 * Math.min(1.5, k || 1)); noise(t, 1.6, 0.5, d, 'bandpass', 900, 1500, 0.6); noise(t + 0.05, 1.3, 0.35, d, 'bandpass', 2200, 1400, 0.8); for (let i = 0; i < 9; i++) { const p = 240 + Math.random() * 330; syl(t + Math.random() * 0.4, p, p * 1.35, 0.5 + Math.random() * 0.4, i % 6, d, 0.1, false, 0.04); } break; }
    case 'aww': { const d = out(null, 0.55); for (let i = 0; i < 7; i++) { const p = 230 + Math.random() * 260; syl(t + Math.random() * 0.15, p * 1.2, p * 0.72, 0.9, 3, d, 0.12, false, 0.03); } break; }
    case 'drumroll': { const d = out(null, 0.6); for (let i = 0; i < 34; i++) noise(t + i * 0.045, 0.04, 0.16 + i * 0.012, d, 'bandpass', 900 + (i % 2) * 240, 500, 1.2); break; }
    case 'tada': { const d = out(null, 0.95); [523, 659, 784, 1047].forEach(f => { osc('sawtooth', f, f, t, 0.14, 0.05, d); osc('sawtooth', f * 1.0, f * 1.005, t + 0.17, 0.9, 0.06, d); osc('triangle', f * 2, f * 2, t + 0.17, 0.8, 0.06, d); }); noise(t + 0.17, 0.9, 0.25, d, 'highpass', 5200, 3000); break; }
    case 'click': { const d = out(null, 0.5); osc('sine', 900, 700, t, 0.04, 0.2, d); break; }
    case 'join': { const d = out(null, 0.6); marimba(t, 784, 0.25, d); marimba(t + 0.09, 1175, 0.25, d); break; }
    case 'step': { const d = out(pos, 0.12); noise(t, 0.05, 0.3, d, 'lowpass', 700, 200); break; }
    case 'flop': { const d = out(pos, 0.9), p = VOICE[slot % 4]; noise(t, 0.22, 0.6, d, 'lowpass', 700, 140); osc('sine', 170, 55, t, 0.22, 0.5, d); syl(t + 0.03, p * 0.85, p * 0.55, 0.24, 3, d, 0.55, false); break; }
    case 'scream': { const d = out(pos, 1), p = VOICE[slot % 4]; syl(t, p * 1.7, p * 0.95, 1.25, 0, d, 0.5, false, 0.045); syl(t + 0.02, p * 1.72 * 1.5, p * 1.4, 1.1, 0, d, 0.12, false, 0.05); break; }
    case 'whee': { const d = out(pos, 1), p = VOICE[slot % 4]; syl(t, p * 1.05, p * 2.2, 0.7, 2, d, 0.5, true, 0.03); break; }
    case 'shout': { const d = out(pos, 1), p = VOICE[slot % 4]; babble(t, p * 1.18, 2 + (k % 3), d, { vol: 0.6, dur: 0.13, end: 1.25 }); break; }
    case 'hug': { const d = out(pos, 0.8), p = VOICE[slot % 4]; syl(t, p * 1.35, p * 1.95, 0.2, 4, d, 0.5, false); break; }
    case 'getup': { const d = out(pos, 0.5), p = VOICE[slot % 4]; syl(t, p, p * 1.25, 0.11, 5, d, 0.4); break; }
    case 'emote': { const d = out(pos, 0.9), p = VOICE[slot % 4];
      if (k === 1) babble(t, p * 1.1, 2, d, { rise: true, vol: 0.5, dur: 0.15, vowel: 1 });
      else if (k === 2) { [0, 4, 7, 12, 7, 4].forEach((n, i) => { marimba(t + i * 0.12, 523 * Math.pow(2, n / 12), 0.16, d); }); babble(t + 0.05, p * 1.2, 3, d, { vol: 0.35, dur: 0.12, gap: 0.12, vowel: 0 }); }
      else babble(t, p * 1.3, 5, d, { fall: true, vol: 0.5, dur: 0.085, gap: 0.045, vowel: 0 });
      break; }
    case 'boing': { const d = out(pos, 0.5 + 0.4 * Math.min(1, k)); osc('triangle', 140, 520, t, 0.28, 0.45, d); osc('sine', 290, 1100, t + 0.02, 0.22, 0.18, d, 'lin'); noise(t, 0.05, 0.25, d, 'bandpass', 900, 0, 3); break; }
    case 'cannon': { const d = out(pos, 1); noise(t, 0.9, 0.9, d, 'lowpass', 500, 60); osc('sine', 80, 28, t, 0.6, 0.9, d); noise(t, 0.12, 0.5, d, 'highpass', 2500); break; }
    case 'splash': { const d = out(pos, 0.5); noise(t, 0.3, 0.4, d, 'bandpass', 1400, 400, 1.5); break; }
    case 'narr': { const d = out(null, 0.8); babble(t, 175, Math.max(2, Math.min(9, k | 0)), d, { vol: 0.32, dur: 0.1, gap: 0.035 }); break; }
    case 'villain': { const d = out(null, 0.9); babble(t, 92, Math.max(3, Math.min(9, k | 0)), d, { vol: 0.5, dur: 0.14, gap: 0.03, fall: true }); noise(t, 0.6, 0.2, d, 'lowpass', 300, 80); break; }
    case 'warn': { const d = out(pos, 0.7); osc('sine', 600, 1400, t, 0.9, 0.12, d); osc('triangle', 900, 2100, t + 0.45, 0.5, 0.06, d); break; }
    case 'zap': { const d = out(pos, 1); noise(t, 0.18, 1.0, d, 'highpass', 1500); noise(t + 0.02, 1.6, 0.8, d, 'lowpass', 900, 60); osc('sawtooth', 70, 30, t, 1.0, 0.25, d); break; }
    case 'thunder': { const d = out(null, 0.7); noise(t, 2.4, 0.5, d, 'lowpass', 260, 50, 0.7); break; }
    case 'crumble': { const d = out(pos, 0.8); noise(t, 0.5, 0.6, d, 'lowpass', 1200, 200); for (let i = 0; i < 4; i++) noise(t + 0.05 + i * 0.07, 0.05, 0.3, d, 'bandpass', 1800 + Math.random() * 900, 0, 3); break; }
    case 'chop': { const d = out(pos, 0.6); osc('triangle', 220, 140, t, 0.09, 0.35, d); noise(t, 0.08, 0.5, d, 'bandpass', 900, 1600); break; }
    case 'mine': { const d = out(pos, 0.6); osc('square', 900, 700, t, 0.05, 0.12, d); noise(t, 0.1, 0.5, d, 'highpass', 2500); break; }
    case 'blk': { const d = out(pos, 0.5); osc('triangle', 180, 120, t, 0.12, 0.3, d); noise(t, 0.06, 0.3, d, 'lowpass', 700, 300); break; }
    case 'blkx': { const d = out(pos, 0.8); noise(t, 0.4, 0.8, d, 'lowpass', 1200, 200); osc('sawtooth', 120, 50, t, 0.3, 0.2, d); break; }
    case 'zspawn': { const d = out(pos, 0.5); osc('sawtooth', 110 + Math.random() * 30, 70, t, 0.9, 0.12, d); noise(t, 0.8, 0.12, d, 'lowpass', 400, 150); break; }
    case 'zhit': { const d = out(pos, 0.9); osc('square', 160, 60, t, 0.2, 0.3, d); noise(t, 0.15, 0.6, d, 'lowpass', 900, 200); break; }
    case 'zpunch': { const d = out(pos, 0.7); noise(t, 0.08, 0.8, d, 'lowpass', 1500, 400); osc('sine', 150, 80, t, 0.12, 0.3, d); break; }
    case 'zdie': case 'zsplat': case 'zburn': { const d = out(pos, 0.7); osc('sawtooth', 140, 45, t, 0.7, 0.18, d); noise(t, 0.5, 0.4, d, 'lowpass', 600, 100); break; }
    case 'night': { const d = out(null, 0.9); osc('sine', 82, 78, t, 3.0, 0.25, d); osc('sine', 123, 116, t + 0.4, 2.6, 0.12, d); noise(t, 2.5, 0.15, d, 'lowpass', 300, 120, 1.2); break; }
    case 'dawn': { const d = out(null, 0.7); [523, 659, 784, 1046].forEach((f, i) => osc('sine', f, f, t + i * 0.14, 0.6, 0.12, d)); break; }
    case 'svwin': { const d = out(null, 0.9); [523, 659, 784, 1046, 1318].forEach((f, i) => osc('triangle', f, f, t + i * 0.12, 0.8, 0.14, d)); break; }
    case 'svover': { const d = out(null, 0.9); [392, 330, 262, 196].forEach((f, i) => osc('triangle', f, f * 0.98, t + i * 0.25, 0.7, 0.14, d)); break; }
    case 'zgroan': { const d = out(pos, k === 2 ? 0.55 : 0.38), f = (k === 2 ? 70 : 95) + Math.random() * 40; osc('sawtooth', f, f * 0.7, t, 0.9 + Math.random() * 0.5, 0.12, d); osc('square', f * 1.5, f, t + 0.05, 0.7, 0.04, d); noise(t, 0.8, 0.1, d, 'bandpass', 500, 300, 2); break; }
    case 'zroar': case 'boss': { const d = out(pos, 0.95); osc('sawtooth', 62, 38, t, 1.8, 0.3, d); osc('square', 93, 55, t, 1.6, 0.12, d); noise(t, 1.6, 0.45, d, 'lowpass', 600, 120, 1.5); break; }
    case 'swing': { if ((k & 3) === 2) { const d = out(pos, 0.7); osc('triangle', 180, 120, t, 0.18, 0.35, d); noise(t, 0.12, 0.35, d, 'bandpass', 900, 300, 3); noise(t + 0.02, 0.25, 0.25, d, 'highpass', 2500, 5000, 0.7); } else { const d = out(pos, 0.4); noise(t, 0.14, 0.4, d, 'bandpass', 1800, 700, 1.4); } break; }
    case 'foot': { const d = out(pos, k === 2 ? 0.16 : 0.12); if (k === 1) noise(t, 0.09, 0.35, d, 'bandpass', 1400, 600, 0.8); else if (k === 2) { noise(t, 0.04, 0.4, d, 'bandpass', 2200, 900, 2); osc('sine', 180, 90, t, 0.04, 0.12, d); } else if (k === 3) { noise(t, 0.12, 0.35, d, 'highpass', 1800, 3500, 0.8); noise(t, 0.08, 0.2, d, 'lowpass', 400); } else if (k === 4) { noise(t, 0.15, 0.4, d, 'bandpass', 900, 300, 1.5); } else { noise(t, 0.07, 0.3, d, 'lowpass', 900, 260); noise(t + 0.01, 0.05, 0.12, d, 'highpass', 3200); } break; }
    case 'cook': { const d = out(pos, 0.6); for (let i = 0; i < 10; i++) noise(t + i * 0.07, 0.06, 0.18 + Math.random() * 0.1, d, 'highpass', 3000 + Math.random() * 3000, 0, 1.2); osc('sine', 660, 990, t + 0.7, 0.12, 0.15, d); break; }
    case 'drink': { const d = out(pos, 0.5); const n = k === 9 ? 4 : 2; for (let i = 0; i < n; i++) { osc('sine', 300 + i * 20, 160, t + i * 0.24, 0.12, 0.3, d); noise(t + i * 0.24, 0.08, 0.15, d, 'lowpass', 600); } break; }
    case 'fish': { const d = out(pos, 0.8); noise(t, 0.35, 0.5, d, 'bandpass', 1500, 400, 1.2); [784, 988, 1319].forEach((f, i) => osc('sine', f, f, t + 0.25 + i * 0.08, 0.14, 0.18, d)); break; }
    case 'arrow': { const d = out(pos, 0.6); if (k === 1) { osc('square', 220, 90, t, 0.08, 0.25, d); noise(t, 0.08, 0.5, d, 'lowpass', 1400, 300); } else { noise(t, 0.05, 0.4, d, 'bandpass', 1200, 500, 2); osc('triangle', 330, 200, t, 0.06, 0.15, d); } break; }
    case 'wolf': { const d = out(pos, 0.55), f = 380 + Math.random() * 80; const o = osc('sawtooth', f * 0.8, f, t, 0.5, 0.12, d, 'lin'); const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = 'sine'; o2.frequency.setValueAtTime(f * 0.8, t); o2.frequency.linearRampToValueAtTime(f * 1.15, t + 0.6); o2.frequency.linearRampToValueAtTime(f * 1.1, t + 1.8); o2.frequency.linearRampToValueAtTime(f * 0.7, t + 2.6); g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.32, t + 0.4); g2.gain.setValueAtTime(0.3, t + 1.9); g2.gain.exponentialRampToValueAtTime(0.0001, t + 2.7); const lf = ctx.createBiquadFilter(); lf.type = 'lowpass'; lf.frequency.value = 1400; o2.connect(lf); lf.connect(g2); g2.connect(d); g2.connect(verb); o2.start(t); o2.stop(t + 2.8); break; }
    case 'wbite': { const d = out(pos, 0.8); noise(t, 0.18, 0.6, d, 'bandpass', 700, 300, 2); osc('sawtooth', 160, 90, t, 0.2, 0.2, d); noise(t + 0.12, 0.05, 0.5, d, 'highpass', 2000); break; }
    case 'toss': { const d = out(pos, 0.45); noise(t, 0.25, 0.35, d, 'bandpass', 700, 2200, 1.5); break; }
    case 'splat': { const d = out(pos, 0.7); noise(t, 0.35, 0.6, d, 'lowpass', 2400, 300, 0.7); for (let i = 0; i < 5; i++) osc('sine', 500 + Math.random() * 700, 250, t + 0.02 + i * 0.04, 0.09, 0.09, d); break; }
    case 'runover': { const d = out(pos, 0.9); osc('square', 220, 80, t, 0.18, 0.25, d); osc('sine', 330, 990, t + 0.12, 0.35, 0.22, d); noise(t, 0.15, 0.5, d, 'lowpass', 900); break; }
    case 'rifle': { const d = out(pos, 1.0); noise(t, 0.06, 1.0, d, 'highpass', 900); noise(t, 0.5, 0.75, d, 'lowpass', 1800, 120, 0.7); osc('sine', 120, 40, t, 0.35, 0.7, d); noise(t + 0.08, 1.4, 0.18, verb, 'bandpass', 600, 200, 0.6); break; }
    case 'spit': { const d = out(pos, 0.55); noise(t, 0.25, 0.5, d, 'bandpass', 1200, 400, 3); osc('sine', 300, 120, t, 0.2, 0.2, d); break; }
    case 'acid': { const d = out(pos, 0.6); noise(t, 0.5, 0.45, d, 'highpass', 3000, 1500, 0.8); for (let i = 0; i < 4; i++) osc('sine', 600 + Math.random() * 500, 300, t + i * 0.06, 0.08, 0.08, d); break; }
    case 'leap': { const d = out(pos, 0.6); osc('sawtooth', 260, 520, t, 0.25, 0.18, d, 'lin'); noise(t, 0.2, 0.3, d, 'bandpass', 900, 1600, 2); break; }
    case 'stomp': { const d = out(pos, 1.0); osc('sine', 70, 30, t, 0.6, 0.9, d); noise(t, 0.5, 0.7, d, 'lowpass', 400, 60, 0.8); break; }
    case 'door': { const d = out(pos, 0.45); const op = k & 1; osc('sawtooth', op ? 180 : 260, op ? 260 : 150, t, 0.35, 0.06, d, 'lin'); noise(t + 0.3, 0.08, 0.3, d, 'lowpass', 600); break; }
    case 'bark': { const yip = k === 2, n = k === 1 ? 2 : 1, d = out(pos, yip ? 0.35 : 0.75), f0 = yip ? 980 : 540 + Math.random() * 60; for (let i = 0; i < n; i++) { const t0 = t + i * 0.19; osc('sawtooth', f0, f0 * 0.62, t0, yip ? 0.08 : 0.12, 0.3, d); osc('square', f0 * 0.5, f0 * 0.34, t0, 0.1, 0.14, d); noise(t0, 0.09, 0.32, d, 'bandpass', 1500, 800, 2); } break; }
    case 'whine': { const d = out(pos, 0.4); osc('sine', 880, 1320, t, 0.45, 0.13, d, 'lin'); osc('sine', 1300, 760, t + 0.42, 0.5, 0.1, d, 'lin'); osc('triangle', 1760, 2400, t, 0.4, 0.03, d, 'lin'); break; }
    case 'boar': { const d = out(pos, k ? 0.9 : 0.6); if (k) { noise(t, 0.2, 0.8, d, 'lowpass', 900, 200); osc('sine', 120, 60, t, 0.2, 0.4, d); } for (let i = 0; i < 3; i++) { osc('sawtooth', 110 + Math.random() * 30, 80, t + i * 0.14, 0.12, 0.22, d); noise(t + i * 0.14, 0.1, 0.3, d, 'bandpass', 500, 300, 3); } break; }
    case 'block': { const d = out(pos, 0.7); osc('square', 520, 380, t, 0.08, 0.2, d); osc('triangle', 1040, 900, t, 0.12, 0.15, d); noise(t, 0.06, 0.3, d, 'highpass', 2500); break; }
    case 'sick': { const d = out(pos, 0.6), p = VOICE[slot % 4]; syl(t, p * 0.9, p * 0.6, 0.45, 3, d, 0.45, false); break; }
    case 'fell': { const d = out(pos, 0.9); if ((k >> 4) > 4000) { noise(t, 0.7, 0.7, d, 'lowpass', 1400, 200); for (let i = 0; i < 5; i++) osc('square', 300 + Math.random() * 400, 120, t + i * 0.07, 0.06, 0.12, d); } else { for (let i = 0; i < 6; i++) osc('sawtooth', 90 + i * 12, 70, t + i * 0.12, 0.14, 0.05, d); noise(t + 0.2, 0.8, 0.25, d, 'bandpass', 900, 300, 2); noise(t + 1.15, 0.9, 0.9, d, 'lowpass', 500, 60, 0.8); osc('sine', 70, 35, t + 1.15, 0.7, 0.6, d); noise(t + 1.2, 1.0, 0.35, d, 'highpass', 2500, 5000, 0.6); } break; }
    case 'edge': { const d = out(null, 0.6); noise(t, 2.2, 0.45, d, 'bandpass', 400, 1200, 0.8); osc('sine', 600, 1100, t, 0.6, 0.06, d); break; }
    case 'eat': { const d = out(pos, 0.5); for (let i = 0; i < 3; i++) noise(t + i * 0.13, 0.07, 0.4, d, 'bandpass', 1200 + i * 200, 900, 3); break; }
    case 'fruit': { const d = out(pos, 0.4); osc('sine', 660, 990, t, 0.12, 0.2, d); break; }
    case 'craft': { const d = out(pos, 0.7); [0, 0.16, 0.32].forEach((o, i) => { osc('square', 1400 - i * 120, 900, t + o, 0.08, 0.1, d); noise(t + o, 0.05, 0.3, d, 'highpass', 3000); }); osc('triangle', 784, 784, t + 0.5, 0.4, 0.14, d); break; }
    case 'downed': { const d = out(null, 0.7); [392, 349, 294].forEach((f, i) => osc('triangle', f, f * 0.97, t + i * 0.22, 0.5, 0.13, d)); break; }
    case 'revive': { const d = out(null, 0.7); [523, 659, 784, 1046].forEach((f, i) => osc('sine', f, f, t + i * 0.09, 0.4, 0.13, d)); break; }
    case 'radio': { const d = out(null, 0.9); for (let i = 0; i < 6; i++) osc('square', 1200 + (i % 2) * 400, 1200 + (i % 2) * 400, t + i * 0.11, 0.07, 0.07, d); [523, 659, 784, 1046].forEach((f, i) => osc('triangle', f, f, t + 0.8 + i * 0.12, 0.9, 0.12, d)); break; }
    case 'crates': { const d = out(null, 0.5); osc('sawtooth', 95, 105, t, 2.4, 0.05, d); noise(t, 2.4, 0.08, d, 'lowpass', 300, 400); break; }
    case 'crate': { const d = out(pos, 0.7); noise(t, 0.25, 0.5, d, 'lowpass', 900, 300); [784, 988, 1175].forEach((f, i) => osc('sine', f, f, t + 0.2 + i * 0.08, 0.3, 0.12, d)); break; }
    case 'bossdie': { const d = out(pos, 0.95); osc('sawtooth', 90, 30, t, 2.2, 0.25, d); noise(t, 1.8, 0.5, d, 'lowpass', 500, 60); [523, 659, 784, 1046, 1318].forEach((f, i) => osc('triangle', f, f, t + 1.2 + i * 0.12, 0.8, 0.12, d)); break; }
    case 'spike': { const d = out(pos, 0.5); noise(t, 0.08, 0.5, d, 'highpass', 2200); osc('sawtooth', 160, 70, t, 0.15, 0.1, d); break; }
    case 'nobuild': { const d = out(null, 0.4); osc('square', 180, 160, t, 0.12, 0.08, d); break; }
    case 'hook': { const d = out(pos, 0.6); osc('triangle', 900, 1400, t, 0.06, 0.2, d); noise(t, 0.25, 0.3, d, 'bandpass', 1200, 3000); break; }
    case 'unhook': { const d = out(pos, 0.5); noise(t, 0.3, 0.35, d, 'bandpass', 2400, 700); break; }
    case 'tether': { const d = out(pos, 0.5); osc('sawtooth', 140, 110, t, 0.35, 0.08, d); noise(t, 0.3, 0.2, d, 'lowpass', 600, 200); break; }
    case 'highfive': { const d = out(pos, 0.9); noise(t, 0.08, 1.0, d, 'highpass', 1800); osc('sine', 880, 880, t + 0.05, 0.15, 0.2, d); osc('sine', 1320, 1320, t + 0.12, 0.25, 0.18, d); break; }
    case 'coin': { const d = out(pos, 0.45); const f = 1320 * (1 + ((k | 0) % 5) * 0.06); osc('sine', f, f, t, 0.08, 0.22, d); osc('sine', f * 1.5, f * 1.5, t + 0.07, 0.22, 0.2, d); break; }
    case 'roar': { const d = out(pos, 1); noise(t, 1.6, 0.9, d, 'lowpass', 420, 90, 0.6); osc('sawtooth', 110, 52, t, 1.5, 0.32, d); osc('sawtooth', 83, 40, t + 0.05, 1.5, 0.22, d); osc('square', 55, 34, t, 1.6, 0.12, d); break; }
    case 'caught': { const d = out(pos, 1); osc('square', 240, 70, t, 0.18, 0.3, d); noise(t, 0.2, 0.7, d, 'lowpass', 1200, 200); osc('sawtooth', 95, 50, t + 0.12, 0.6, 0.25, d); break; }
    case 'dig': { const d = out(pos, 0.8); noise(t, 0.9, 0.6, d, 'lowpass', 260, 80, 0.7); osc('sine', 60, 40, t, 0.8, 0.3, d); break; }
    case 'magon': { const d = out(pos, 0.5); osc('sine', k > 0 ? 330 : 247, k > 0 ? 660 : 494, t, 0.25, 0.18, d); osc('triangle', k > 0 ? 990 : 740, k > 0 ? 1320 : 990, t + 0.05, 0.2, 0.06, d); break; }
    case 'magpull': { const d = out(pos, 0.6); noise(t, 0.45, 0.35, d, 'bandpass', 900, 2400); osc('sine', 220, 880, t, 0.4, 0.12, d); break; }
    case 'magpush': { const d = out(pos, 0.7); noise(t, 0.35, 0.45, d, 'bandpass', 2200, 600); osc('sine', 700, 180, t, 0.35, 0.16, d); break; }
    case 'magpol': { const d = out(pos, 0.5); osc('triangle', k > 0 ? 520 : 390, k > 0 ? 780 : 260, t, 0.16, 0.18, d); break; }
    case 'handle': { const d = out(pos, 0.8); osc('square', 180, 90, t, 0.12, 0.25, d); osc('sine', 660, 990, t + 0.1, 0.3, 0.15, d); osc('sine', 990, 1320, t + 0.25, 0.3, 0.12, d); break; }
    case 'rumble': { const d = out(pos, 1); noise(t, 2.2, 0.8, d, 'lowpass', 180, 90, 0.8); osc('sine', 48, 38, t, 2.0, 0.35, d); break; }
    case 'zip': { const d = out(pos, 0.7); noise(t, 1.4, 0.35, d, 'bandpass', 900, 2600, 6); osc('sawtooth', 220, 440, t, 1.4, 0.03, d); break; }
    case 'wind': { const d = out(pos, 1); noise(t, 2.6, 0.7, d, 'bandpass', 300, 1400, 0.8); noise(t + 0.2, 2.2, 0.4, d, 'highpass', 2000); break; }
    case 'chat': { const d = out(null, 0.5); osc('sine', 880, 1320, t, 0.08, 0.2, d); break; }
    case 'horn': { const d = out(pos, 1); if (k === 2) { osc('sawtooth', 98, 96, t, 1.6, 0.09, d); osc('sawtooth', 147, 145, t, 1.6, 0.06, d); } else if (k === 1) { osc('square', 330, 320, t, 0.45, 0.05, d); osc('square', 415, 405, t, 0.45, 0.04, d); } else { osc('square', 440, 430, t, 0.32, 0.05, d); osc('square', 554, 545, t, 0.32, 0.04, d); } break; }
    case 'enter': { const d = out(pos, 0.7); noise(t, 0.08, 0.4, d, 'bandpass', 700, 300, 2); osc('sine', 180, 90, t + 0.05, 0.12, 0.25, d); break; }
    case 'exit': { const d = out(pos, 0.6); noise(t, 0.06, 0.35, d, 'bandpass', 900, 400, 2); break; }
    case 'star': { const d = out(null, 0.8); [784, 988, 1175, 1568].forEach((f, i) => marimba(t + i * 0.06, f, 0.22, d)); osc('sine', 2093, 0, t + 0.26, 0.6, 0.06, d); break; }
    case 'race': { const d = out(null, 0.8); [0, 0.5, 1].forEach(o => osc('square', 660, 0, t + o, 0.12, 0.06, d)); osc('square', 990, 0, t + 1.5, 0.35, 0.07, d); break; }
    case 'racegate': { const d = out(null, 0.6); marimba(t, 1047, 0.18, d); marimba(t + 0.05, 1319, 0.14, d); break; }
    case 'raceEnd': { const d = out(null, 0.9); [523, 659, 784, 1047, 1319].forEach((f, i) => marimba(t + i * 0.08, f, 0.26, d)); break; }
    case 'goal': { const d = out(pos, 1); noise(t, 1.6, 0.45, d, 'bandpass', 900, 1600, 0.6); [523, 659, 784].forEach((f, i) => marimba(t + i * 0.1, f, 0.25, d)); break; }
    case 'ptick': { const d = out(pos, 0.7); osc('sine', 880 + k * 300, 0, t, 0.09, 0.18, d); break; }
    case 'portal': { const d = out(null, 0.9); noise(t, 1.0, 0.5, d, 'bandpass', 400, 3000, 1.5); [523, 784, 1047].forEach((f, i) => marimba(t + i * 0.09, f, 0.2, d)); break; }
    // into a picture: a rush of air and a run of bells upwards; out of it: a cork, and down again
    case 'intoPic': { const d = out(null, 0.9); noise(t, 1.5, 0.5, d, 'bandpass', 260, 3600, 0.9); osc('sine', 130, 520, t, 1.3, 0.12, d); [523, 659, 784, 988, 1175, 1568].forEach((f, i) => marimba(t + 0.15 + i * 0.13, f, 0.12 + i * 0.015, d)); break; }
    case 'outPic': { const d = out(null, 0.9); osc('sine', 190, 720, t, 0.09, 0.4, d); noise(t, 0.3, 0.35, d, 'bandpass', 1800, 700, 1.2); [1568, 1175, 988, 784].forEach((f, i) => marimba(t + 0.06 + i * 0.07, f, 0.13, d)); break; }
    case 'save': { const d = out(null, 0.5); marimba(t, 1047, 0.18, d); marimba(t + 0.07, 1568, 0.16, d); break; }
  }
}
function marimba(t, f, vol, dest) { osc('sine', f, 0, t, 0.5, vol, dest); osc('sine', f * 3.98, 0, t, 0.08, vol * 0.25, dest); if (verb) { const g = ctx.createGain(); g.gain.value = 0.4; dest.connect && 0; osc('sine', f, 0, t, 0.5, vol * 0.4, verb); } }

/* ---------------- music ---------------- */
const SONGS = [
  { bpm: 100, root: 60, prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], scale: [0, 2, 4, 7, 9], lead: 'marimba', bass: 1 },
  { bpm: 112, root: 55, prog: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], scale: [0, 2, 4, 5, 7, 9], lead: 'pluck', bass: 1 },
  { bpm: 96, root: 62, prog: [[0, 3, 7], [5, 9, 12], [3, 7, 10], [5, 9, 12]], scale: [0, 2, 3, 5, 7, 9, 10], lead: 'marimba', bass: 1 },
  { bpm: 84, root: 57, prog: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 11, 14]], scale: [0, 2, 3, 7, 8], lead: 'bell', bass: 0.7 },
  { bpm: 92, root: 65, prog: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], scale: [0, 2, 4, 7, 9], lead: 'marimba', bass: 0.8 },
  { bpm: 132, root: 50, prog: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], scale: [0, 2, 3, 5, 7, 8, 10], lead: 'pluck', bass: 1.3 },
  { bpm: 70, root: 60, prog: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], scale: [0, 2, 4, 7, 9], lead: 'bell', bass: 0.5 },
  { bpm: 108, root: 62, prog: [[0, 4, 7], [5, 9, 12], [9, 12, 16], [7, 11, 14]], scale: [0, 2, 4, 7, 9], lead: 'steel', bass: 1.1 },
  { bpm: 88, root: 52, prog: [[0, 3, 7], [0, 3, 6], [5, 8, 12], [7, 11, 14]], scale: [0, 2, 3, 6, 7, 11], lead: 'pluck', bass: 1.2 },
  { bpm: 126, root: 57, prog: [[0, 4, 7], [1, 5, 8], [0, 4, 7], [10, 13, 17]], scale: [0, 1, 4, 5, 7, 8, 10], lead: 'pluck', bass: 1.3 }
];
let mus = null;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
// music written for the story (music/compose.py): real instruments, one file for each piece, round and round without a seam. [length, lead-in, round, what plays instead]
const FILES = { attic: [87.42856, 0.5, 1, 1], march: [66.2069, 0.5, 1, 3], ride: [65.45454, 0.5, 1, 4], boss: [77.14285, 0.5, 1, 9], kitchen: [80.0, 0.5, 1, 0], soup: [40.9756, 0.5, 1, 4], fly: [72.80898, 0.5, 1, 3], boss2: [66.83544, 0.5, 1, 9] }, RAW = new Map(), DEC = [];
const raw = k => { let p = RAW.get(k); if (!p) RAW.set(k, p = fetch(new URL('voice/music/' + k + '.ogg', document.baseURI)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(() => { RAW.delete(k); return null; })); return p; };
// fetched one after the other while something else goes on, so that nobody waits for a tune
export async function musicLoad(L) { for (const k of L) if (FILES[k]) await raw(k); }
async function tune(k) { const h = DEC.find(d => d.k === k); if (h) return h.b; const a = await raw(k); if (!a || !ctx) return null; try { const b = await ctx.decodeAudioData(a.slice(0)); DEC.push({ k, b }); while (DEC.length > 2) DEC.shift(); return b; } catch (e) { return null; } }
function fileStart(n, rate = 1) {
  const [len, pad, round, inst] = FILES[n], bus = ctx.createGain(), m = mus = { n, bus, timer: 0, rate }; bus.gain.value = 0.0001; bus.connect(musBus);
  tune(n).then(b => { if (mus !== m) return; if (!b) { mus = null; musicPlay(inst); if (mus) mus.n = n; return; } const s = m.src = ctx.createBufferSource(), t = ctx.currentTime; s.buffer = b; s.playbackRate.value = m.rate; if (round) { s.loop = true; s.loopStart = pad; s.loopEnd = pad + len; } s.connect(bus); bus.gain.setValueAtTime(0.0001, t); bus.gain.exponentialRampToValueAtTime(1.15, t + (round ? 0.9 : 0.03)); s.start(t, pad); });
}
// like a record that somebody turns faster, or holds with a finger
export function musicRate(r, sec = 1.1) { if (!mus || !FILES[mus.n]) return; mus.rate = r; if (mus.src) { const p = mus.src.playbackRate, t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(r, t + sec); } }
export function musicPlay(n) {
  if (!ctx) return; if (mus && mus.n === n) return; musicStop(); if (n == null) return; if (FILES[n]) { fileStart(n); return; } if (typeof n === 'string') n = 0;
  const song = SONGS[n % SONGS.length], beat = 60 / song.bpm, rnd = mulb(n * 31 + 7);
  const bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(musBus); bus.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2);
  // melody pattern per section (deterministic per song)
  const mel = []; for (let s = 0; s < 4; s++) { const bar = []; for (let i = 0; i < 8; i++) bar.push(rnd() < 0.62 ? Math.floor(rnd() * song.scale.length) + (rnd() < 0.3 ? song.scale.length : 0) : -1); mel.push(bar); }
  mus = { n, song, beat, bus, next: ctx.currentTime + 0.1, step: 0, mel };
  mus.timer = setInterval(sched, 30);
}
export function musicStop() { if (!mus) return; clearInterval(mus.timer); const b = mus.bus; try { b.gain.cancelScheduledValues(ctx.currentTime); b.gain.setValueAtTime(b.gain.value, ctx.currentTime); b.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8); const s = mus.src; if (s) s.stop(ctx.currentTime + 0.9); setTimeout(() => b.disconnect(), 1000); } catch (e) {} mus = null; }
function sched() {
  if (!mus || !ctx) return;
  while (mus.next < ctx.currentTime + 0.25) { playStep(mus.next, mus.step); mus.next += mus.beat / 2; mus.step++; }
}
function playStep(t, step) {
  const s = mus.song, bar = Math.floor(step / 8) % 4, i = step % 8, sect = Math.floor(step / 32) % 4, ch = s.prog[bar], d = mus.bus;
  // pad on bar start
  if (i === 0) for (const n of ch) pad(t, mtof(s.root + n - 12), mus.beat * 4, d);
  // bass
  if (i === 0 || i === 4 || (i === 6 && sect % 2)) osc('triangle', mtof(s.root + ch[0] - 24), 0, t, mus.beat * 0.9, 0.22 * s.bass, d);
  // percussion
  if (i % 2 === 0) noise(t, 0.04, i % 4 === 0 ? 0.05 : 0.03, d, 'highpass', 7000);
  if (i === 0 || i === 4) osc('sine', 110, 45, t, 0.18, 0.18, d);
  if (i === 4 && sect > 0) noise(t, 0.09, 0.06, d, 'bandpass', 1800, 900, 1.2);
  // melody
  const m = mus.mel[(bar + sect) % 4][i];
  if (m >= 0 && sect !== 3) { const deg = m % s.scale.length, oct = Math.floor(m / s.scale.length); const f = mtof(s.root + s.scale[deg] + 12 * oct); lead(s.lead, t, f, d); }
  if (sect === 3 && (i === 0 || i === 3 || i === 6)) lead(s.lead, t, mtof(s.root + ch[(i / 3) | 0] + 12), d);
}
function lead(kind, t, f, d) {
  if (kind === 'marimba') { osc('sine', f, 0, t, 0.45, 0.13, d); osc('sine', f * 3.98, 0, t, 0.06, 0.04, d); }
  else if (kind === 'steel') { osc('sine', f, 0, t, 0.5, 0.11, d); osc('sine', f * 2.01, 0, t, 0.25, 0.05, d); osc('triangle', f * 3.02, 0, t, 0.08, 0.025, d); }
  else if (kind === 'pluck') { osc('triangle', f, 0, t, 0.3, 0.12, d); osc('square', f * 2, 0, t, 0.05, 0.02, d); }
  else { osc('sine', f, 0, t, 1.2, 0.09, d); osc('sine', f * 2.76, 0, t, 0.5, 0.03, d); osc('sine', f * 5.4, 0, t, 0.2, 0.012, d); }
  if (verb) osc('sine', f, 0, t, 0.6, 0.04, verb);
}
function pad(t, f, dur, d) {
  const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.028, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  for (const det of [-6, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); }
  lp.connect(g); g.connect(d);
}
function mulb(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------------- engine: one continuous voice for the vehicle you drive ---------------- */
// weather ambience: rain hiss and wind, looping filtered noise
let amb = null;
export function ambientSet(rain, wind) {
  if (!ctx || !noiseBuf) return;
  if (!amb) {
    const mk = (type, f, q) => { const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = 0.7 + Math.random() * 0.3; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(sfxBus); src.start(); return { src, fl, g }; };
    amb = { hiss: mk('bandpass', 2800, 0.5), drum: mk('lowpass', 700, 0.4), wind: mk('lowpass', 380, 1.4) };
  }
  const n = ctx.currentTime, r = Math.min(1.7, Math.max(0, rain)), wd = Math.min(1.6, Math.max(0, wind));
  amb.hiss.g.gain.setTargetAtTime(r * 0.09, n, 0.6); amb.drum.g.gain.setTargetAtTime(r * 0.07, n, 0.6);
  amb.wind.g.gain.setTargetAtTime(Math.max(0, wd - 0.15) * 0.07, n, 0.9); amb.wind.fl.frequency.setTargetAtTime(260 + Math.sin(n * 0.37) * 110 + wd * 180, n, 1.2);
}
let eng = null;
// Engine sound: a small simulation of rpm and a 5-speed gearbox (cars) or an outboard motor (boats).
// Layers: a harmonic engine tone at the firing frequency, a rough sub-rumble, intake/exhaust noise pulsing with
// the cylinders, a load-dependent low-pass and soft saturation. Shifting cuts the throttle, drops the revs and clicks.
const GEARS = [0, 7, 12.5, 18, 23.5, 29.5]; // speed (m/s) at the redline in each gear
const IDLE = 850, RED = 6900;
function shaper(k) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } return c; }
function shiftClick(dest, hard) {
  const t = ctx.currentTime;
  noise(t, 0.05, 0.35, dest, 'bandpass', 2400, 900, 4); osc('square', 120, 60, t, 0.05, 0.08, dest);
  if (hard) noise(t + 0.02, 0.32, 0.12, dest, 'highpass', 3200, 6000, 0.7); // turbo blow-off "pssh"
}
function pop(dest) { const t = ctx.currentTime; noise(t, 0.06, 0.55, dest, 'lowpass', 700, 200, 1.2); osc('sine', 90, 40, t, 0.08, 0.25, dest); }
export function engineSet(st) {
  if (!ctx) return null;
  if (!st) { if (eng) { const e = eng; eng = null; const n = ctx.currentTime; e.g.gain.cancelScheduledValues(n); e.g.gain.setValueAtTime(e.g.gain.value, n); e.g.gain.linearRampToValueAtTime(0, n + 0.3); setTimeout(() => { for (const s of e.srcs) try { s.stop(); } catch (x) {} }, 450); } return null; }
  if (st.kind === 'heli') return heliSound(st);
  const boat = st.kind === 'boat';
  if (!eng || eng.kind !== st.kind) {
    engineSet(null);
    const g = ctx.createGain(); g.gain.value = 0; g.connect(sfxBus);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.9; lp.frequency.value = 600;
    const ws = ctx.createWaveShaper(); ws.curve = shaper(boat ? 2.2 : 1.6); ws.oversample = '2x';
    const pre = ctx.createGain(); pre.gain.value = 0.7; pre.connect(ws); ws.connect(lp); lp.connect(g);
    // harmonic engine tone
    const H = boat ? [0, 1, 0.9, 0.55, 0.62, 0.35, 0.4, 0.2, 0.25, 0.12, 0.14, 0.08, 0.09] : [0, 1, 0.55, 0.18, 0.42, 0.12, 0.26, 0.07, 0.16, 0.05, 0.08, 0.03, 0.05];
    const wave = ctx.createPeriodicWave(new Float32Array(H.length), new Float32Array(H));
    const o1 = ctx.createOscillator(); o1.setPeriodicWave(wave); const g1 = ctx.createGain(); g1.gain.value = 0.55; o1.connect(g1); g1.connect(pre);
    // uneven firing: half-order rumble with a slow random wobble
    const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; const g2 = ctx.createGain(); g2.gain.value = boat ? 0.12 : 0.32; const l2 = ctx.createBiquadFilter(); l2.type = 'lowpass'; l2.frequency.value = 220; o2.connect(l2); l2.connect(g2); g2.connect(pre);
    const wob = ctx.createOscillator(); wob.frequency.value = 3.1; const wg = ctx.createGain(); wg.gain.value = 1.5; wob.connect(wg); wg.connect(o2.frequency);
    // intake / exhaust noise, pulsed by the cylinders
    const ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true; const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 0.9; nf.frequency.value = 900;
    const am = ctx.createGain(); am.gain.value = 0; const amo = ctx.createOscillator(); amo.type = 'sine'; const amg = ctx.createGain(); amg.gain.value = 0.5; amo.connect(amg); amg.connect(am.gain);
    const ng = ctx.createGain(); ng.gain.value = 0; ns.connect(nf); nf.connect(am); am.connect(ng); ng.connect(pre);
    // boats: water rushing past the hull
    let wn = null, wf = null; if (boat) { const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true; s2.playbackRate.value = 0.6; wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 500; wn = ctx.createGain(); wn.gain.value = 0; s2.connect(wf); wf.connect(wn); wn.connect(g); s2.start(); eng = { s2 }; }
    const srcs = [o1, o2, wob, ns, amo]; if (eng && eng.s2) srcs.push(eng.s2);
    for (const o of [o1, o2, wob, amo]) o.start(); ns.start(Math.random());
    eng = { kind: st.kind, g, lp, o1, o2, nf, am, amo, ng, wn, wf, srcs, rpm: IDLE, gear: 1, shiftT: 0, t: ctx.currentTime, load: 0, popT: 0, hiLoad: 0, limT: 0 };
  }
  const n = ctx.currentTime, dt = Math.min(0.1, Math.max(0.001, n - eng.t)); eng.t = n;
  const v = Math.abs(st.speed || 0), thr = st.thr || 0, gas = Math.max(0, boat ? Math.abs(thr) : (st.speed < -0.5 ? -thr : thr));
  let target, load = gas;
  if (boat) { target = IDLE + 300 + gas * 5200 * (0.55 + 0.45 * Math.min(1, v / 14)); eng.gear = 0; }
  else {
    const reverse = st.speed < -0.5 || (v < 0.6 && thr < -0.05);
    if (reverse) eng.gear = -1; else if (eng.gear < 1) eng.gear = 1;
    if (eng.shiftT > 0) eng.shiftT -= dt;
    const g = Math.max(1, eng.gear), rpmAt = gg => IDLE + v / GEARS[gg] * (RED - IDLE);
    if (eng.gear > 0 && eng.shiftT <= 0) {
      const braking = thr < -0.05 && st.speed > 0.5, up = gas > 0.6 ? 6200 : gas > 0.15 ? 3900 : 2700, down = gas > 0.6 ? 2900 : braking ? 2400 : 1500;
      if (rpmAt(g) > up && g < 5) { eng.gear++; eng.shiftT = gas > 0.6 ? 0.2 : 0.3; shiftClick(eng.g, gas > 0.7 && eng.rpm > 5600); }
      else if (rpmAt(g) < down && g > 1) { eng.gear--; eng.shiftT = 0.14; shiftClick(eng.g, false); eng.rpm += 600; }
    }
    const gr = eng.gear < 0 ? 1.4 : Math.max(1, eng.gear);
    target = eng.gear < 0 ? IDLE + v / 7 * 3500 : rpmAt(gr);
    if (eng.gear === 1 && v < 5) target = Math.max(target, IDLE + gas * 2600 * (1 - v / 6)); // clutch slip on take-off
    if (v < 0.5 && gas > 0.05) target = IDLE + gas * 4200; // revving in place
    if (eng.shiftT > 0) load *= 0.12;
  }
  if (target > RED) { target = RED; eng.limT += dt; if (eng.limT % 0.11 < 0.05) { load *= 0.1; target = RED - 500; } } else eng.limT = 0;
  eng.rpm += (Math.max(IDLE * 0.95, target) - eng.rpm) * Math.min(1, dt * (eng.shiftT > 0 ? 16 : boat ? 4 : 9));
  eng.load += (load - eng.load) * Math.min(1, dt * 10);
  // crackle when lifting off at high revs
  if (!boat) { if (load > 0.6) eng.hiLoad = 0.8; eng.hiLoad = Math.max(0, eng.hiLoad - dt); eng.popT -= dt; if (load < 0.1 && eng.hiLoad > 0 && eng.rpm > 3800 && eng.popT <= 0) { eng.popT = 0.07 + Math.random() * 0.12; if (Math.random() < 0.45) pop(eng.g); } }
  const rpm = eng.rpm, f = rpm / 60 * (boat ? 1 : 2), L = eng.load, r = rpm / RED, vol = st.vol ?? 1;
  eng.o1.frequency.setTargetAtTime(f, n, 0.03); eng.o2.frequency.setTargetAtTime(f * 0.5, n, 0.03); eng.amo.frequency.setTargetAtTime(f, n, 0.03);
  eng.nf.frequency.setTargetAtTime(Math.min(6000, f * (boat ? 6 : 5) + 300), n, 0.05);
  eng.lp.frequency.setTargetAtTime(260 + r * 1500 + L * 2600, n, 0.05);
  eng.ng.gain.setTargetAtTime((0.12 + L * 0.55) * (boat ? 1.2 : 1), n, 0.05); eng.am.gain.setTargetAtTime(0.5, n, 0.1);
  eng.g.gain.setTargetAtTime((0.05 + L * 0.07 + r * 0.06) * vol, n, 0.06);
  if (eng.wn) { eng.wn.gain.setTargetAtTime(Math.min(0.12, v * 0.008) * vol, n, 0.2); eng.wf.frequency.setTargetAtTime(300 + v * 60, n, 0.2); }
  return { rpm, gear: eng.gear, red: RED };
}

// helicopter: rotor thumps (low noise chopped at the blade rate) and a turbine whine, both rising as the rotor spins up
function heliSound(st) {
  if (!eng || eng.kind !== 'heli') {
    engineSet(null);
    const g = ctx.createGain(); g.gain.value = 0; g.connect(sfxBus);
    const ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = 1.4;
    const am = ctx.createGain(); am.gain.value = 0.5; const amo = ctx.createOscillator(); amo.type = 'sawtooth'; amo.frequency.value = 2; const amg = ctx.createGain(); amg.gain.value = 0.5; amo.connect(amg); amg.connect(am.gain);
    ns.connect(lp); lp.connect(am); am.connect(g);
    const th = ctx.createOscillator(); th.type = 'sine'; th.frequency.value = 48; const thg = ctx.createGain(); thg.gain.value = 0; th.connect(thg); thg.connect(am);
    const wh = ctx.createOscillator(); wh.type = 'triangle'; wh.frequency.value = 400; const whg = ctx.createGain(); whg.gain.value = 0; wh.connect(whg); whg.connect(g);
    for (const o of [amo, th, wh]) o.start(); ns.start(Math.random());
    eng = { kind: 'heli', g, lp, amo, thg, wh, whg, srcs: [ns, amo, th, wh], t: ctx.currentTime };
  }
  const n = ctx.currentTime, R0 = Math.max(0, Math.min(1, st.rotor || 0)), vol = st.vol ?? 1, v = Math.abs(st.speed || 0);
  eng.amo.frequency.setTargetAtTime(0.8 + R0 * 13.5, n, 0.15);
  eng.lp.frequency.setTargetAtTime(180 + R0 * 420 + v * 8, n, 0.15);
  eng.thg.gain.setTargetAtTime(R0 * 0.5, n, 0.15);
  eng.wh.frequency.setTargetAtTime(260 + R0 * 1250, n, 0.2); eng.whg.gain.setTargetAtTime(R0 * 0.022 * vol, n, 0.15);
  eng.g.gain.setTargetAtTime(R0 * 0.6 * vol, n, 0.15);
  return { rpm: R0 * 100, gear: 0, red: 100 };
}

// air rushing past your ears when you go fast
let air = null;
export function airSet(v) {
  if (!ctx || !noiseBuf || ctx.state !== 'running') return; const k = Math.max(0, Math.min(1, (v - 8.5) / 14)); if (!air) { if (k <= 0) return; const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.6; f.frequency.value = 500; const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(sfxBus); src.start(); air = { g, f }; }
  const n = ctx.currentTime; air.g.gain.setTargetAtTime(k * k * 0.42, n, 0.12); air.f.frequency.setTargetAtTime(380 + k * 1100 + Math.sin(n * 7) * 90 * k, n, 0.1);
}

/* ---------------- nature: waves on the shore, birds by day, crickets and owls at night ---------------- */
let nat = null;
function panOut(vol, pan) { const g = ctx.createGain(); g.gain.value = vol; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(sfxBus); } else g.connect(sfxBus); return g; }
export function natureSet(st) {
  if (!ctx || !noiseBuf || ctx.state !== 'running') return;
  if (!nat) { const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = 0.5; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(sfxBus); src.start(); nat = { g, f, bird: 0, cr: 0, owl: ctx.currentTime + 12 }; }
  const n = ctx.currentTime, on = st && st.on, night = on ? st.night : 0, day = on ? (1 - night) * (1 - Math.min(1, st.rain || 0)) : 0;
  // surf: slow swells while you're near the sea
  const sw = 0.55 + 0.45 * Math.sin(n * 0.5) * Math.sin(n * 0.23 + 1);
  nat.g.gain.setTargetAtTime(on ? (st.sea || 0) * 0.16 * sw : 0, n, 0.4); nat.f.frequency.setTargetAtTime(380 + sw * 420, n, 0.4);
  if (!on) return;
  // birds: short chirpy phrases from random directions
  if (day > 0.2 && n > nat.bird) { nat.bird = n + 1.5 + Math.random() * 4.5; const d = panOut(0.05 * day * (st.forest ?? 1), (Math.random() - 0.5) * 1.6), f = 2200 + Math.random() * 2600, c = 2 + Math.floor(Math.random() * 5), kind = Math.random();
    for (let i = 0; i < c; i++) { const tt = n + i * (kind < 0.5 ? 0.09 : 0.16); osc('sine', f * (kind < 0.5 ? 1 + (i % 2) * 0.25 : 1.3 - i * 0.06), f * (kind < 0.5 ? 0.8 : 1.1), tt, kind < 0.5 ? 0.06 : 0.12, 0.6, d); } }
  // crickets: fast pulsed chirps, two voices
  if (night > 0.3 && n > nat.cr) { nat.cr = n + 0.28 + Math.random() * 0.45; const d = panOut(0.022 * night, (Math.random() - 0.5) * 1.4), f = Math.random() < 0.5 ? 4300 : 4900; for (let i = 0; i < 3; i++) osc('sine', f, f, n + i * 0.045, 0.03, 0.7, d); }
  // an owl now and then
  if (night > 0.6 && n > nat.owl) { nat.owl = n + 14 + Math.random() * 20; const d = panOut(0.09 * night, (Math.random() - 0.5) * 1.6); const hoo = (tt, f, du) => { const o = osc('sine', f, f * 0.94, tt, du, 0.7, d); }; hoo(n, 390, 0.28); hoo(n + 0.42, 360, 0.22); hoo(n + 0.75, 370, 0.5); }
}
