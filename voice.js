// How the people of the game talk: recorded lines in English for everybody, and the text in the language of the player. All lines lie in one
// file (voice/en.pack): how long the table is (4 bytes), the table { key: [from, bytes, ms] }, and then the lines, each a little ogg of its own.
// `level` is how far the mouth of whoever is speaking stands open.
import { duck, voiceOut } from './audio.js';
let cur = null, seq = 0, PACK = null, wait = null;
const URL0 = 'voice/en.pack', DEC = new Map(), cjk = s => (s.match(/[\u3040-\u30ff\u4e00-\u9fff]/g) || []).length;
const load = () => wait || (wait = fetch(new URL(URL0, document.baseURI)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => { const n = new DataView(b).getUint32(0, true); return PACK = { b, at: 4 + n, k: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) }; }).catch(() => { setTimeout(() => { wait = null; }, 20000); return null; }));
const find = key => PACK && (PACK.k[key] || PACK.k['v_' + key]) || null;
// a line as sound, and how loud it is thirty times a second
async function line(key) {
  let h = DEC.get(key); if (h) return h; const P = await load(), q = find(key), o = voiceOut(); if (!P || !q || !o) return null; const b = await o.ctx.decodeAudioData(P.b.slice(P.at + q[0], P.at + q[0] + q[1])), x = b.getChannelData(0), n = Math.round(b.sampleRate / 30), e = new Float32Array(Math.ceil(x.length / n)); let m = 0.05; for (let i = 0; i < e.length; i++) { let s = 0; const z = Math.min(x.length, (i + 1) * n); for (let j = i * n; j < z; j++) s += x[j] * x[j]; e[i] = Math.sqrt(s / n); m = Math.max(m, e[i]); } for (let i = 0; i < e.length; i++) e[i] = Math.min(1, e[i] / m * 1.15);
  h = { b, e }; DEC.set(key, h); if (DEC.size > 12) DEC.delete(DEC.keys().next().value); return h;
}

export const voice = {
  // mode: 'real' or 'off'
  who: '', level: 0, vol: 1, loud: 1, mode: 'real', load,
  has(key) { return this.mode !== 'off' && !!find(key); },
  // long enough to read it without hurry, and to hear it (ms)
  time(key, text) { const s = String(text || ''), n = cjk(s), r = 900 + n * 150 + (s.length - n) * 50, q = this.has(key) && find(key); return q ? Math.max(r * 0.72, q[2] + 260) : r; },
  // returns { ms, done }: done turns true when there was time to read it, and when it has been said
  say(key, who, text) {
    this.stop(); const h = cur = { id: ++seq, who, key, t: 0, done: false, ms: this.time(key, text), on: null, src: null }; this.who = who; this.level = 0; if (this.mode === 'off') return h; duck(true);
    line(key).then(q => { if (cur !== h || !q) return; const o = voiceOut(); if (!o) return; const s = h.src = o.ctx.createBufferSource(), g = o.ctx.createGain(); s.buffer = q.b; g.gain.value = Math.max(0, Math.min(1.5, this.loud * 1.25)); s.connect(g); g.connect(o.bus); s.onended = () => { h.end = true; }; s.start(); h.on = h.t; h.e = q.e; h.ms = Math.max(h.ms, h.t * 1000 + q.b.duration * 1000 + 160); }).catch(() => {}); return h;
  },
  stop() { const h = cur; if (!h) return; cur = null; this.who = ''; this.level = 0; duck(false); if (h.src && !h.end) { try { h.src.stop(); } catch (e) { /* it has not begun */ } } h.done = true; },
  // once per frame
  update(dt) {
    const h = cur; if (!h) { this.level = 0; return; } h.t += dt; const o = h.on != null && !h.end && h.e ? h.e[Math.min(h.e.length - 1, Math.floor((h.t - h.on) * 30))] || 0 : 0; this.level += (o - this.level) * Math.min(1, dt * 26);
    if (h.t * 1000 >= h.ms) { h.done = true; cur = null; this.who = ''; this.level = 0; duck(false); }
  },
  get busy() { return !!cur; }, get key() { return cur ? cur.key : ''; }
};
