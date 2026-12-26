// Talking to each other while playing (13.0). Only in private rooms: every pair of friends gets its own direct
// sound line, and the host of the game only passes the greetings on. Nothing is recorded and nothing is stored.
import { ICE } from './net.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), now = () => performance.now() / 1000;
export const canVoice = () => typeof RTCPeerConnection !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext;
export class VoiceChat {
  // o: { me(), send(to, d), announce(on), set: settings, note(kind, id) }
  constructor(o) { this.o = o; this.on = false; this.busy = false; this.muted = false; this.held = false; this.peers = new Map(); this.ids = []; this.level = 0; this.open = 0; this.loudAt = -9; this.quiet = new Set(); this.fxKey = ''; this.vol = new Map(); this.floor = 0.01; }
  get live() { return this.on && !this.muted && (this.o.set.vcMode !== 'ptt' || this.held); }
  async start() {
    if (this.on || this.busy) return this.on; if (!canVoice()) { this.o.note('no'); return false; } this.busy = true; let mic = null; const S = this.o.set;
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: Object.assign({ echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, S.vcDev ? { deviceId: { ideal: S.vcDev } } : {}) }); } catch (e) { this.o.note(e && e.name === 'NotAllowedError' ? 'deny' : 'nomic'); }
    try {
      const A = window.AudioContext || window.webkitAudioContext, c = this.ctx = new A({ latencyHint: 'interactive' }); if (c.state !== 'running') c.resume().catch(() => {}); const dst = c.createMediaStreamDestination(); dst.channelCount = 1; this.gate = c.createGain(); this.gate.gain.value = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = c.sampleRate / 2.2; this.an = c.createAnalyser(); this.an.fftSize = 1024; this.buf = new Float32Array(1024);
      let fx = null; try { await c.audioWorklet.addModule('voicefx.worklet.js'); fx = new AudioWorkletNode(c, 'pkfx', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' }); this.fx = fx; } catch (e) { fx = c.createGain(); this.fx = null; }
      fx.connect(this.lp); this.lp.connect(this.gate); this.gate.connect(dst); this.into = fx; this.track = dst.stream.getAudioTracks()[0]; this.stream = dst.stream; if (mic) this.plug(mic);
    } catch (e) { this.busy = false; if (mic) for (const t of mic.getTracks()) t.stop(); this.o.note('no'); return false; }
    this.busy = false; this.on = true; this.muted = false; this.fxKey = ''; this.o.announce(true); this.setIds(this.ids); return true;
  }
  plug(mic) { if (this.src) try { this.src.disconnect(); } catch (e) {} if (this.mic) for (const t of this.mic.getTracks()) t.stop(); this.mic = mic; this.src = this.ctx.createMediaStreamSource(mic); this.src.connect(this.an); this.src.connect(this.into); const t = mic.getAudioTracks()[0]; if (t) t.onended = () => { if (this.mic === mic && this.on) { this.level = 0; this.o.note('nomic'); } }; }
  async device(id) { this.o.set.vcDev = id || ''; if (!this.on) return; try { this.plug(await navigator.mediaDevices.getUserMedia({ audio: Object.assign({ echoCancellation: true, noiseSuppression: true, autoGainControl: true }, id ? { deviceId: { exact: id } } : {}) })); } catch (e) { this.o.note('nomic'); } }
  async devices() { try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'communications'); } catch (e) { return []; } }
  stop(tell = true) { if (!this.on && !this.busy) return; this.on = false; for (const id of [...this.peers.keys()]) this.drop(id); if (this.mic) for (const t of this.mic.getTracks()) t.stop(); this.mic = this.src = null; try { this.ctx && this.ctx.close(); } catch (e) {} this.ctx = this.fx = this.track = null; this.level = this.open = 0; if (tell) this.o.announce(false); }
  // who has the microphone switched on; the one with the smaller number calls
  setIds(ids) { const me = this.o.me(), was = this.ids; this.ids = (ids || []).map(Number).filter(Number.isFinite); for (const id of [...this.peers.keys()]) if (!this.ids.includes(id)) this.drop(id); if (!this.on) { const nu = this.ids.find(i => i !== me && !was.includes(i)); if (nu !== undefined) this.o.note('invite', nu); return; } for (const id of this.ids) if (id !== me && !this.peers.has(id) && me < id) this.call(id); }
  line(id) {
    const pc = new RTCPeerConnection(ICE), au = new Audio(); au.autoplay = true; const p = { id, pc, au, level: 0, talk: 0, q: [], t0: now(), ok: false, tries: 0 };
    pc.onicecandidate = e => { if (e.candidate && this.peers.get(id) === p) this.o.send(id, { c: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); };
    pc.ontrack = e => { au.srcObject = new MediaStream([e.track]); const go = au.play(); if (go && go.catch) go.catch(() => { p.stuck = true; }); };
    pc.onconnectionstatechange = () => { const s = pc.connectionState; if (this.peers.get(id) !== p) return; if (s === 'connected') { p.ok = true; p.fails = 0; } else if (s === 'failed') this.redo(id); };
    const old = this.peers.get(id); if (old) p.fails = old.fails; this.drop(id); this.peers.set(id, p); return p;
  }
  async call(id) { if (!this.on) return; const p = this.line(id), pc = p.pc; try { pc.addTransceiver(this.track, { direction: 'sendrecv', streams: [this.stream] }); await pc.setLocalDescription(await pc.createOffer()); if (this.peers.get(id) === p) this.o.send(id, { s: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }); } catch (e) { this.redo(id); } }
  redo(id) { const p = this.peers.get(id); if (!p || !this.on) return; const n = (p.fails || 0) + 1; p.fails = n; p.t0 = now(); if (this.o.me() < id && n < 6) setTimeout(() => { if (this.on && this.peers.get(id) === p && this.ids.includes(id)) this.call(id); }, 700 * n); }
  async signal(id, d) {
    if (!this.on || !d || !this.ids.includes(id)) return;
    try {
      if (d.s && d.s.type === 'offer') { const p = this.line(id), pc = p.pc; await pc.setRemoteDescription(d.s); const tx = pc.getTransceivers()[0]; if (tx) { tx.direction = 'sendrecv'; await tx.sender.replaceTrack(this.track); } await pc.setLocalDescription(await pc.createAnswer()); if (this.peers.get(id) !== p) return; this.o.send(id, { s: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }); for (const c of p.q.splice(0)) await pc.addIceCandidate(c).catch(() => {}); }
      else if (d.s && d.s.type === 'answer') { const p = this.peers.get(id); if (!p || p.pc.signalingState !== 'have-local-offer') return; await p.pc.setRemoteDescription(d.s); for (const c of p.q.splice(0)) await p.pc.addIceCandidate(c).catch(() => {}); }
      else if (d.c) { const p = this.peers.get(id); if (!p) return; if (p.pc.remoteDescription) await p.pc.addIceCandidate(d.c).catch(() => {}); else if (p.q.length < 40) p.q.push(d.c); }
    } catch (e) { this.redo(id); }
  }
  drop(id) { const p = this.peers.get(id); if (!p) return; this.peers.delete(id); try { p.pc.onicecandidate = p.pc.ontrack = p.pc.onconnectionstatechange = null; p.pc.close(); } catch (e) {} try { p.au.pause(); p.au.srcObject = null; } catch (e) {} }
  // sounds unstuck after the first click (browsers want one)
  poke() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); for (const p of this.peers.values()) if (p.stuck && p.au.srcObject) { p.stuck = false; p.au.play().catch(() => { p.stuck = true; }); } }
  setFx(r, low, tr) { if (!this.on || this.o.set.vcFx === false) { r = 1; low = 0; tr = 0; } const k = r + '|' + low + '|' + tr; if (k === this.fxKey || !this.ctx) return; this.fxKey = k; if (this.fx) this.fx.port.postMessage({ r, tr }); this.lp.frequency.setTargetAtTime(low || this.ctx.sampleRate / 2.2, this.ctx.currentTime, 0.05); }
  // every frame; far(id) = how well somebody is heard from here (0..1)
  tick(dt, far) {
    if (!this.on) return; const t = now(); let rms = 0;
    if (this.src) { this.an.getFloatTimeDomainData(this.buf); let s = 0; for (let i = 0; i < 1024; i += 2) s += this.buf[i] * this.buf[i]; rms = Math.sqrt(s / 512); }
    this.level += (rms - this.level) * Math.min(1, dt * (rms > this.level ? 30 : 10)); this.floor += (Math.min(rms, 0.05) - this.floor) * Math.min(1, dt * (rms < this.floor ? 3 : 0.08)); const thr = Math.max(0.006, this.floor * 2.4), ptt = this.o.set.vcMode === 'ptt'; if (rms > thr) this.open = 0.45; else this.open -= dt; const go = this.live && (ptt || this.open > 0); if (go !== this.gone) { this.gone = go; this.gate.gain.setTargetAtTime(go ? 1 : 0, this.ctx.currentTime, go ? 0.008 : 0.06); }
    if (this.live && rms > 0.16) { if (!this.lt) this.lt = t; if (t - this.lt > 0.05) this.loudAt = t; } else this.lt = 0; this.talk = go && rms > thr ? 0.35 : Math.max(0, (this.talk || 0) - dt);
    const V = this.o.set.vcVol ?? 1; for (const p of this.peers.values()) {
      let l = 0; try { const r = p.pc.getReceivers()[0], q = r && r.getSynchronizationSources && r.getSynchronizationSources()[0]; l = q && q.audioLevel ? q.audioLevel : 0; } catch (e) {} if (this.quiet.has(p.id)) l = 0; p.level += (l - p.level) * Math.min(1, dt * (l > p.level ? 26 : 9)); p.talk = l > 0.012 ? 0.35 : Math.max(0, p.talk - dt); const v = cl((this.quiet.has(p.id) ? 0 : V) * (far ? far(p.id) : 1)); if (Math.abs((p.v ?? -1) - v) > 0.01) { p.v = v; p.au.volume = v; } if (!p.ok && t - p.t0 > 14) { p.t0 = t; this.redo(p.id); }
    }
  }
  loud() { return this.on && now() - this.loudAt < 0.12; }
  levelOf(id) { if (id === this.o.me()) return this.on && this.gone ? cl(this.level * 5) : 0; const p = this.peers.get(id); return p ? cl(p.level * 4) : 0; }
  talks(id) { if (id === this.o.me()) return this.on && this.talk > 0 && this.gone; const p = this.peers.get(id); return !!p && p.talk > 0; }
  hush(id) { if (this.quiet.has(id)) this.quiet.delete(id); else this.quiet.add(id); return this.quiet.has(id); }
}
