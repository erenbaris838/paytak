// Hide and seek in the open world: one player counts with their eyes shut on the town plaza while everyone else hides,
// then goes looking. Whoever is found joins the seekers. The seekers win when nobody is left hiding; the hiders win
// if anyone is still hidden when the time runs out. Then a new round starts with the first one who was found.
// Host-authoritative: the host runs the rounds, clients get the phase, the timer and who is seeking in the snapshot.
export const HS = { HIDE: 30, SEEK: 150, END: 9, ZONE: 210 };
const PHASES = ['hide', 'seek', 'end'];

export class HideSeek {
  constructor(w, home, seekerId) {
    this.w = w; this.home = home; this.round = 0; this.seekers = new Set(); this.found = []; this.phase = 'hide'; this.t = HS.HIDE; this.pingT = 30;
    this.spots = this.makeSpots(); this.start(seekerId);
  }
  // hiding places for the bots: behind trees and houses, away from the plaza
  makeSpots() {
    const w = this.w, T = w.T, H = this.home, out = [];
    for (const t of w.trees || []) { const d = Math.hypot(t.x - H.x, t.z - H.z); if (d < 25 || d > HS.ZONE - 20) continue; const a = Math.atan2(t.z - H.z, t.x - H.x), x = t.x + Math.cos(a) * 1.3, z = t.z + Math.sin(a) * 1.3, y = T.at(x, z); if (y > 1.2) out.push({ x, y, z }); }
    for (let k = 0; out.length < 40 && k < 400; k++) { const a = Math.random() * 6.28, r = 30 + Math.random() * 140, x = H.x + Math.cos(a) * r, z = H.z + Math.sin(a) * r, y = T.at(x, z); if (y > 1.5 && y < 20) out.push({ x, y, z }); }
    return out;
  }
  start(seekerId) {
    const w = this.w, ps = w.players; if (ps.length < 2) return;
    const s = ps.find(p => p.id === seekerId) || ps[Math.floor(Math.random() * ps.length)];
    this.round++; this.seekers = new Set([s.id]); this.found = []; this.phase = 'hide'; this.t = HS.HIDE; this.pingT = 30;
    if (s.seat) w.leaveSeat(s);
    s.teleport(this.home.x, this.home.y + 1.4, this.home.z);
    // bots dash off to a hiding place while the seeker can't look
    const used = new Set();
    for (const p of ps) { if (!p.bot || p === s) continue; let k = 0, sp; do { sp = this.spots[Math.floor(Math.random() * this.spots.length)]; k++; } while (sp && used.has(sp) && k < 20); if (!sp) continue; used.add(sp); p.teleport(sp.x, sp.y + 1.3, sp.z); p.hsSpot = sp; }
    w.ev('hsstart', this.home, s.slot, this.round);
  }
  isSeeker(id) { return this.seekers.has(id); }
  frozen(id) { return this.phase === 'hide' && this.seekers.has(id); }
  hiders() { return this.w.players.filter(p => !this.seekers.has(p.id)); }
  step(dt) {
    const w = this.w; this.t -= dt;
    if (this.phase === 'hide') { if (this.t <= 0) { this.phase = 'seek'; this.t = HS.SEEK; this.pingT = 30; w.ev('hsgo', this.home, -1, this.round); } return; }
    if (this.phase === 'end') { if (this.t <= 0) this.start(this.found[0]); return; }
    // tagging: a seeker who reaches a hider finds them (a car doesn't save you either)
    const seek = w.players.filter(p => this.seekers.has(p.id));
    for (const s of seek) for (const h of this.hiders()) {
      const a = s.cur.p, b = h.cur.p; if (Math.abs(a.y - b.y) > 2.2 || Math.hypot(a.x - b.x, a.z - b.z) > (h.seat || s.seat ? 2.9 : 1.75)) continue;
      this.seekers.add(h.id); this.found.push(h.id); w.ev('hsfound', b, h.slot, s.slot);
    }
    this.pingT -= dt; if (this.pingT <= 0) { this.pingT = 30; w.ev('hsping', this.home, -1, 0); }
    if (!this.hiders().length) this.end(1); else if (this.t <= 0) this.end(0);
  }
  end(seekersWon) { this.phase = 'end'; this.t = HS.END; this.won = seekersWon; this.w.ev('hsend', this.home, -1, seekersWon); }
  snap() { return [PHASES.indexOf(this.phase), Math.round(this.t * 10) / 10, [...this.seekers], this.found.slice(), this.round, this.won | 0]; }
}

// Tag (ebelemece): one player is "it" and chases the rest; touch someone and they are it (they stand dizzy for a moment,
// and can't tag you straight back). When the two minutes are up, whoever spent the least time being it wins.
export const TG = { READY: 5, PLAY: 120, END: 9, BACK: 3, DIZZY: 1.5 };
export class Tag {
  constructor(w, home, itId) { this.kind = 'tag'; this.w = w; this.home = home; this.round = 0; this.start(itId); }
  start(itId) {
    const w = this.w, ps = w.players; if (ps.length < 2) return;
    const s = ps.find(p => p.id === itId) || ps[Math.floor(Math.random() * ps.length)];
    this.round++; this.seekers = new Set([s.id]); this.found = []; this.phase = 'hide'; this.t = TG.READY; this.itT = {}; this.back = 0; this.prev = -1; this.won = 0; this.winner = -1;
    // everyone gathers on the plaza in a ring, the one who is it in the middle
    ps.forEach((p, i) => { this.itT[p.id] = 0; if (p.seat) w.leaveSeat(p); const a = i / ps.length * 6.283, r = p === s ? 0 : 7; p.teleport(this.home.x + Math.cos(a) * r, this.home.y + 1.4, this.home.z + Math.sin(a) * r); });
    w.ev('tgstart', this.home, s.slot, this.round);
  }
  isSeeker(id) { return this.seekers.has(id); }
  frozen(id) { return this.seekers.has(id) && (this.phase === 'hide' || this.phase === 'seek' && this.back > 0); }
  hiders() { return this.w.players.filter(p => !this.seekers.has(p.id)); }
  it() { const id = [...this.seekers][0]; return this.w.players.find(p => p.id === id); }
  step(dt) {
    const w = this.w; this.t -= dt;
    if (this.phase === 'hide') { if (this.t <= 0) { this.phase = 'seek'; this.t = TG.PLAY; w.ev('tggo', this.home, -1, this.round); } return; }
    if (this.phase === 'end') { if (this.t <= 0) this.start(this.last); return; }
    const it = this.it(); if (!it) { this.start(); return; }
    this.itT[it.id] = (this.itT[it.id] || 0) + dt; this.back -= dt;
    if (this.back <= 0) for (const h of w.players) {
      if (h === it || h.id === this.prev && this.back > -TG.BACK) continue;
      const a = it.cur.p, b = h.cur.p; if (Math.abs(a.y - b.y) > 2.2 || Math.hypot(a.x - b.x, a.z - b.z) > (h.seat || it.seat ? 2.9 : 1.75)) continue;
      this.prev = it.id; this.seekers = new Set([h.id]); this.back = TG.DIZZY; w.ev('tgtag', b, h.slot, it.slot); break;
    }
    if (this.t <= 0) this.end();
  }
  end() {
    let best = null; for (const p of this.w.players) if (!best || (this.itT[p.id] || 0) < (this.itT[best.id] || 0)) best = p;
    this.phase = 'end'; this.t = TG.END; this.winner = best ? best.id : -1; this.last = [...this.seekers][0];
    this.w.ev('tgend', this.home, best ? best.slot : -1, 0);
  }
  snap() { return [PHASES.indexOf(this.phase), Math.round(this.t * 10) / 10, [...this.seekers], [], this.round, 0, 1, Math.round(Math.max(0, this.back) * 10) / 10, this.winner]; }
}

// what a client knows about the game in progress (filled from the host's snapshot)
export class HideSeekView {
  constructor() { this.phase = 'hide'; this.t = 0; this.seekers = new Set(); this.found = []; this.round = 0; this.won = 0; }
  apply(a) { this.phase = PHASES[a[0]] || 'hide'; this.t = a[1]; this.seekers = new Set(a[2] || []); this.found = a[3] || []; this.round = a[4] | 0; this.won = a[5] | 0; this.kind = a[6] ? 'tag' : 'hs'; this.back = a[7] || 0; this.winner = a[8] ?? -1; }
  isSeeker(id) { return this.seekers.has(id); }
  frozen(id) { return this.seekers.has(id) && (this.phase === 'hide' || this.kind === 'tag' && this.phase === 'seek' && this.back > 0); }
  hiders() { return []; }
}

// bots: during the seek they hold still in their spot until a seeker comes close, then run for it;
// once found they seek too and chase the nearest hider
export function hsBot(p, w, dt) {
  const H = w.hide, inp = p.input, P = p.cur.p;
  Object.assign(inp, { mx: 0, mz: 0, jump: false, gl: false, gr: false, flop: false, emote: 0, use: false, bk: 0, dx: 0, dy: 0 });
  if (!H || H.phase === 'end') return;
  if (H.isSeeker(p.id)) {
    if (H.phase !== 'seek') return;
    let best = null, bd = 1e9; for (const q of w.players) { if (H.isSeeker(q.id) || H.kind === 'tag' && q.id === H.prev && H.back > -TG.BACK) continue; const d = Math.hypot(q.cur.p.x - P.x, q.cur.p.z - P.z); if (d < bd) { bd = d; best = q; } }
    if (!best) return; const dx = best.cur.p.x - P.x, dz = best.cur.p.z - P.z, d = Math.hypot(dx, dz) || 1;
    // bots search: they wander toward the nearest hider but only "see" them from up close
    const ai = p.hsAi || (p.hsAi = { t: 0, tx: P.x, tz: P.z });
    if (d < 16 || H.kind === 'tag') { ai.tx = best.cur.p.x; ai.tz = best.cur.p.z; } else { ai.t -= dt; if (ai.t <= 0) { ai.t = 3 + Math.random() * 3; ai.tx = best.cur.p.x + (Math.random() - 0.5) * 40; ai.tz = best.cur.p.z + (Math.random() - 0.5) * 40; } }
    const ex = ai.tx - P.x, ez = ai.tz - P.z, el = Math.hypot(ex, ez) || 1; inp.mx = ex / el * 0.85; inp.mz = ez / el * 0.85; inp.yaw = Math.atan2(ex, ez); inp.jump = Math.random() < dt * 0.4; inp.bk = d < 16 ? 8 : 0;
    return;
  }
  if (H.phase !== 'seek' && H.kind !== 'tag') return;
  let near = null, nd = 1e9; for (const q of w.players) { if (!H.isSeeker(q.id)) continue; const d = Math.hypot(q.cur.p.x - P.x, q.cur.p.z - P.z); if (d < nd) { nd = d; near = q; } }
  if (near && nd < (H.kind === 'tag' ? 15 : 11)) { const dx = P.x - near.cur.p.x, dz = P.z - near.cur.p.z, d = Math.hypot(dx, dz) || 1, k = H.kind === 'tag' ? 0.9 : 1; inp.mx = dx / d * k; inp.mz = dz / d * k; inp.yaw = Math.atan2(dx, dz); inp.bk = 8; inp.jump = Math.random() < dt * 1.2; }
}
