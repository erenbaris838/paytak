// Games against each other (13.0). The host keeps the rules and the points; everybody else gets them with the snapshot and only draws.
// Arena: two against two, throw the others off. Race: four beans, one way through, and nobody plays fair.
import R from './vendor/rapier.mjs';
import { THREE } from './gfx.js';
import { ITEMS, itemNo } from './party.js';
const V3 = THREE.Vector3, S = Math.sin, C = Math.cos, cl = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), r1 = x => Math.round(x * 10) / 10;
export const TEAM = ['#ff5a4d', '#3f8cff'], PTS = [5, 3, 2, 1];
const clear = i => Object.assign(i, { mx: 0, mz: 0, jump: false, gl: false, gr: false, flop: false, emote: 0, use: false, bk: 0, dx: 0, dy: 0, shout: false });

// a bean that plays by itself keeps the jump key down long enough for a real jump
const hold = (p, inp, ai, dt) => { ai.jh = (ai.jh || 0) - dt; if (inp.jump && p.ground && ai.jh < -0.12) ai.jh = 0.42; inp.jump = ai.jh > 0; };

/* ---------------- what both have in common ---------------- */
class Mode {
  constructor(w, o) { this.w = w; this.o = o || {}; this.phase = 'intro'; this.t = 0; this.time = 0; this.client = !!w.client; }
  frozen() { return this.phase === 'intro' || this.phase === 'ready'; }
  to(ph, t) { this.phase = ph; this.t = t; }
  say(k, slot = -1, v = 0) { this.w.ev(k, this.w.arena || { x: 0, y: 0, z: 0 }, slot, v); }
  count(dt) { const a = Math.ceil(this.t); this.t -= dt; const b = Math.ceil(this.t); if (b !== a && b > 0 && b < 4) this.say('mcount', -1, b); return this.t <= 0; }
}

/* ---------------- two against two ---------------- */
export class Arena extends Mode {
  // o: { teams: {id: 0|1}, need }. w.arena: { x, y, z, r, out, spawns: [[..],[..]], seats }
  constructor(w, o) { super(w, o); this.kind = 'arena'; this.A = w.arena; this.team = {}; this.score = [0, 0]; this.need = this.o.need || 3; this.round = 0; this.outs = new Set(); this.no = ['swap', 'rocket']; this.winner = -1; this.t = 3.4; }
  begin() {
    const ps = this.w.players, T = this.o.teams || {}; ps.forEach((p, i) => { this.team[p.id] = T[p.id] ?? i % 2; }); this.w.party.boxes.forEach(b => { b.auto = false; }); this.to('intro', 3.2); this.place();
  }
  friends(a, b) { return this.team[a.id] === this.team[b.id]; }
  // everybody back on the drum, red on one side, blue on the other
  place() {
    const w = this.w, n = [0, 0], A = this.A; this.outs = new Set(); for (const p of w.players) { const t = this.team[p.id] | 0, k = n[t]++, s = A.spawns[t][k % A.spawns[t].length]; if (p.clearFx) p.clearFx(); if (p.flop > 0) p.getUp(); p.item = 0; p.out = false; p.emote = 0; p.cheer = 0; p.teleport(s[0], s[1] + 0.75, s[2]); p.stand = [s[0], s[2]]; p.facing = p.input.yaw = s[3]; p.respawnYaw = s[3]; }
    w.party.shots.length = 0; w.party.traps.length = 0; for (const b of w.party.boxes) { b.on = false; b.t = 0; } this.boxT = 3.5; this.time = 0; if (A.reset) A.reset();
  }
  spawn(p) { const s = this.seat(p); return { x: s[0], y: s[1] + 0.6, z: s[2], yaw: s[3] }; }
  seat(p) { return this.A.seats[p.slot % this.A.seats.length]; }
  alive(t) { return this.w.players.filter(p => (this.team[p.id] | 0) === t && !p.out && !p.away); }
  goOut(p) {
    const w = this.w, s = this.seat(p); p.out = true; this.outs.add(p.id); if (p.clearFx) p.clearFx(); if (p.flop > 0) p.getUp(); const by = p.hitBy && w.time - (p.hitT || -99) < 5 ? w.players.find(q => q.id === p.hitBy) : null; w.ev('aout', p.cur.p, p.slot, by && by !== p ? by.slot : -1); if (by && by !== p && !this.friends(by, p)) by.stats.kos = (by.stats.kos || 0) + 1;
    p.teleport(s[0], s[1] + 0.8, s[2]); p.facing = p.input.yaw = s[3]; p.respawnYaw = s[3]; p.item = itemNo('tomato'); p.itemN = 99;
  }
  step(dt) {
    const w = this.w, A = this.A;
    // nobody slides away before it starts
    if (this.frozen()) for (const p of w.players) if (!p.out && p.stand) { const t = p.body.translation(), v = p.body.linvel(); p.body.setTranslation({ x: p.stand[0], y: t.y, z: p.stand[1] }, true); p.body.setLinvel({ x: 0, y: Math.min(0, v.y), z: 0 }, true); }
    if (this.phase === 'intro') { this.t -= dt; if (this.t <= 0) { this.round++; this.to('ready', 3); this.say('mcount', -1, 3); } return; }
    if (this.phase === 'ready') { if (this.count(dt)) { this.to('go', 0); this.say('mgo'); } return; }
    if (this.phase === 'go' || this.phase === 'point') {
      this.time += dt; if (A.step) A.step(dt, this);
      for (const p of w.players) { const c = p.cur.p; if (!p.out) { if (c.y - 0.68 * p.sz < A.out && !p.held) this.goOut(p); } else { const s = this.seat(p); if (c.y < s[1] - 0.6 || Math.hypot(c.x - s[0], c.z - s[2]) > 3.4) { p.teleport(s[0], s[1] + 0.8, s[2]); p.item = itemNo('tomato'); } } }
      if (this.phase === 'go') {
        // presents fall from the sky; the longer it takes, the more
        this.boxT -= dt; if (this.boxT <= 0) { this.boxT = Math.max(2.6, 6.5 - this.time * 0.06); const L = w.party.boxes.filter(b => !b.on && Math.hypot(b.x - A.x, b.z - A.z) < (A.rNow || A.r) - 1); if (L.length && w.party.boxes.filter(b => b.on).length < 3) L[Math.floor(w.rng() * L.length)].on = true; }
        const a = this.alive(0).length, b = this.alive(1).length; if (!a || !b) { const win = a ? 0 : b ? 1 : -1; if (win >= 0) { this.score[win]++; for (const p of w.players) if ((this.team[p.id] | 0) === win) p.cheer = 3; } this.last = win; this.to('point', 4); this.say('apoint', -1, win); }
      } else { this.t -= dt; if (this.t <= 0) { const k = this.score.findIndex(s => s >= this.need); if (k >= 0) { this.winner = k; this.to('over', 12); this.place(); for (const p of w.players) { if (this.team[p.id] === k) { p.cheer = 999; p.emote = 2; p.emoteT = 1e9; } } this.say('aover', -1, k); } else { this.place(); this.to('intro', 0.6); } } }
      return;
    }
    if (this.phase === 'over') { this.t -= dt; if (this.t <= 0 && !this.told) { this.told = true; if (this.onOver) this.onOver(); } }
  }
  /* ---------- beans that play by themselves ---------- */
  bot(p, dt) {
    const w = this.w, A = this.A, inp = p.input, c = p.cur.p, ai = p.mai || (p.mai = { t: 0, tap: 0, side: Math.random() < 0.5 ? -1 : 1, hold: 0, use: 1, skill: 0.55 + Math.random() * 0.35 }); clear(inp); if (this.frozen()) return; if (this.phase === 'over' || this.phase === 'point') { if (p.cheer > 0 && Math.random() < dt) inp.jump = true; return; }
    const foes = w.players.filter(q => (this.team[q.id] | 0) !== (this.team[p.id] | 0) && !q.out && !q.held); let best = null, bd = 1e9; for (const q of foes) { const d = Math.hypot(q.cur.p.x - c.x, q.cur.p.z - c.z); if (d < bd) { bd = d; best = q; } } ai.use -= dt; ai.t -= dt;
    if (p.out) { if (best) { inp.yaw = Math.atan2(best.cur.p.x - c.x, best.cur.p.z - c.z); inp.pitch = 0.2; if (ai.use < 0) { inp.use = true; ai.use = 1.6 + Math.random() * 2; } } return; }
    if (p.frozen > 0 || p.held) { inp.jump = Math.random() < dt * 5; return; } if (ai.t < 0) { ai.t = 0.8 + Math.random() * 1.6; ai.side = Math.random() < 0.5 ? -1 : 1; }
    const rx = c.x - A.x, rz = c.z - A.z, rr = Math.hypot(rx, rz) || 1, lim = (A.rNow || A.r) - 1.5; let gx = 0, gz = 0;
    if (p.carry) { const k = 1 / rr; gx = rr < 0.4 ? S(p.facing) : rx * k; gz = rr < 0.4 ? C(p.facing) : rz * k; inp.gl = inp.gr = rr < lim + 0.1; inp.yaw = Math.atan2(gx, gz); inp.mx = gx; inp.mz = gz; if (rr > lim - 0.4) { inp.use = true; } return; }
    const box = !p.item && w.party.boxes.filter(b => b.on).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; const toBox = box && Math.hypot(box.x - c.x, box.z - c.z) < Math.max(3, bd * 1.1);
    if (toBox) { gx = box.x - c.x; gz = box.z - c.z; } else if (best) {
      // get between the middle and the other one, then push outwards
      const q = best.cur.p, ix = A.x - q.x, iz = A.z - q.z, l = Math.hypot(ix, iz) || 1, X = q.x + ix / l * 1.05 + iz / l * ai.side * 0.5, Z = q.z + iz / l * 1.05 - ix / l * ai.side * 0.5; gx = X - c.x; gz = Z - c.z; inp.yaw = Math.atan2(q.x - c.x, q.z - c.z);
      if (bd < 1.65 && ai.tap <= 0 && Math.random() < 0.9) { const down = best.flop > 0 || best.frozen > 0 || best.dizzy > 0; if (down && bd < 1.15 && Math.random() < 0.4) ai.hold = 0.9; else { ai.tap = 0.1; ai.both = Math.random() < 0.3 * ai.skill; ai.wait = 0.5 + Math.random() * (1.3 - ai.skill); } }
    }
    if (p.item && best && ai.use < 0 && bd < 13 && (bd > 1.6 || p.item === itemNo('cake'))) { inp.yaw = Math.atan2(best.cur.p.x - c.x, best.cur.p.z - c.z); const id = ITEMS[p.item].id; if (Math.abs(wrap(inp.yaw - p.facing)) < 0.5 || id === 'bubble' || id === 'cake') { inp.use = true; ai.use = 0.8 + Math.random() * 2; } }
    if (ai.hold > 0) { ai.hold -= dt; inp.gl = inp.gr = true; } else if (ai.tap > 0) { ai.tap -= dt; inp.gr = true; if (ai.both) inp.gl = true; if (ai.tap <= 0) ai.tap = -ai.wait; } else if (ai.tap < 0) ai.tap = Math.min(0, ai.tap + dt);
    const aw = A.away && A.away(p); if (aw) { const u = Math.atan2(c.x, c.z), s = Math.sign(wrap(u - aw.a)) || 1; gx = C(u) * s * 3 - S(u) * 0.6; gz = -S(u) * s * 3 - C(u) * 0.6; }
    const l = Math.hypot(gx, gz); let mx = l > 0.15 ? gx / l : 0, mz = l > 0.15 ? gz / l : 0; if (rr > lim) { const k = cl((rr - lim) * 1.4, 0, 1); mx = mx * (1 - k) - rx / rr * k * 1.3; mz = mz * (1 - k) - rz / rr * k * 1.3; } const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; } inp.mx = mx * (0.75 + ai.skill * 0.25); inp.mz = mz * (0.75 + ai.skill * 0.25); if (!inp.yaw && m > 0.1) inp.yaw = Math.atan2(mx, mz); inp.bk = bd > 5 ? 8 : 0;
    inp.jump = A.jumpNow && A.jumpNow(p) ? true : Math.random() < dt * 0.35; if (p.shield > 0 && Math.random() < dt) ai.side = -ai.side; hold(p, inp, ai, dt);
  }
  snap() { return ['a', this.phase, r1(this.t), this.score, this.round, Object.entries(this.team).flat().map(Number), [...this.outs], this.last ?? -1, this.winner, r1(this.time), this.need]; }
  apply(a) { if (!a) return; [, this.phase, this.t, this.score, this.round] = a; this.team = {}; for (let i = 0; i < a[5].length; i += 2) this.team[a[5][i]] = a[5][i + 1]; this.outs = new Set(a[6]); this.last = a[7]; this.winner = a[8]; this.time = a[9]; this.need = a[10]; }
  visual(dt) { if (this.A.visual) this.A.visual(dt, this); }
}

/* ---------------- four beans, one way through ---------------- */
export class Race extends Mode {
  // w.course: { line: [[x, y, z]..], gates: [{ s, w }..], start: [[x, y, z, yaw]..], bot(p, inp, st, dt, m), step(dt, m), visual, name }
  constructor(w, o) {
    super(w, o); this.kind = 'race'; const T = this.T = w.course; this.st = {}; this.pts = Object.assign({}, this.o.pts); this.got = {}; this.order = []; this.round = this.o.round || 1; this.rounds = this.o.rounds || 3; this.first = 0;
    T.cum = [0]; for (let i = 1; i < T.line.length; i++) T.cum.push(T.cum[i - 1] + Math.hypot(T.line[i][0] - T.line[i - 1][0], T.line[i][1] - T.line[i - 1][1], T.line[i][2] - T.line[i - 1][2])); T.len = T.cum[T.cum.length - 1]; T.gates = (T.gates || []).map(g => typeof g === 'number' ? { s: g } : g).sort((a, b) => a.s - b.s);
  }
  at(s, o = new V3()) { const T = this.T; s = cl(s, 0, T.len); let i = 1; while (i < T.cum.length - 1 && T.cum[i] < s) i++; const k = (s - T.cum[i - 1]) / Math.max(1e-6, T.cum[i] - T.cum[i - 1]), a = T.line[i - 1], b = T.line[i]; o.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); this.dir = Math.atan2(b[0] - a[0], b[2] - a[2]); return o; }
  // how far along the way a point is, looking near where it was last
  along(c, i0) { const T = this.T; let bs = 0, bd = 1e9, bi = 0; for (let i = Math.max(1, i0 - 2); i < Math.min(T.line.length, i0 + 5); i++) { const a = T.line[i - 1], b = T.line[i], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], L = x * x + y * y + z * z || 1, k = cl(((c.x - a[0]) * x + (c.y - a[1]) * y + (c.z - a[2]) * z) / L, 0, 1), d = Math.hypot(a[0] + x * k - c.x, (a[1] + y * k - c.y) * 1.5, a[2] + z * k - c.z); if (d < bd - 0.01) { bd = d; bs = T.cum[i - 1] + k * Math.sqrt(L); bi = i; } } return [bs, bi, bd]; }
  begin() {
    // the podium: whoever has the most points stands on top
    if (this.T.podium) { const w = this.w, L = w.players.slice().sort((a, b) => (this.pts[b.id] | 0) - (this.pts[a.id] | 0)); L.forEach((p, i) => { this.st[p.id] = { s: 0, i: 1, g: -1, done: 0, place: i + 1, best: 0 }; const q = this.T.spots[Math.min(i, 3)]; p.teleport(q[0], q[1] + 0.75, q[2]); p.facing = Math.PI; p.input.yaw = Math.PI; p.respawnYaw = 0; p.item = 0; p.cheer = i ? 4 : 999; if (p.bot || !i) { p.emote = i === 3 ? 9 : [2, 7, 13][i]; p.emoteT = 1e9; } }); this.to('podium', 15); this.say('aover', -1, 0); return; }
    const w = this.w, n = w.players.length; w.players.forEach((p, i) => { this.st[p.id] = { s: 0, i: 1, g: -1, done: 0, place: i + 1, best: 0 }; if (this.pts[p.id] == null) this.pts[p.id] = 0; const q = this.T.start[(i + (this.round - 1)) % this.T.start.length]; p.teleport(q[0], q[1] + 0.75, q[2]); p.facing = p.input.yaw = q[3]; p.respawnYaw = q[3]; p.item = 0; }); this.to('intro', this.o.quick ? 0.4 : this.T.intro ?? 5.2); this.no = this.T.no || []; if (this.T.begin) this.T.begin(this); }
  join(p) { if (!this.st[p.id]) { this.st[p.id] = { s: 0, i: 1, g: -1, done: 0, place: 4, best: 0 }; this.pts[p.id] = this.pts[p.id] || 0; } }
  spawn(p) { const s = this.st[p.id], g = s && s.g >= 0 ? this.T.gates[s.g] : null; if (!g) { const q = this.T.start[p.slot % this.T.start.length]; return { x: q[0], y: q[1] + 0.6, z: q[2], yaw: q[3] }; } if (g.at) return { x: g.at[0] + (p.slot - 1.5) * 0.9, y: g.at[1] + 0.8, z: g.at[2], yaw: g.at[3] || 0 }; const c = this.at(g.s), d = this.dir, k = ((p.slot % 4) - 1.5) * 1.05; return { x: c.x - C(d) * k, y: c.y + 0.8, z: c.z + S(d) * k, yaw: d }; }
  rank(p) { const L = this.w.players.length; return L < 2 ? 0.5 : ((this.st[p.id] || {}).place - 1) / (L - 1); }
  // who is behind finds better things
  pick(p) { const k = this.rank(p), L = ITEMS.map((q, i) => q && q.w && !this.no.includes(q.id) ? [i, q.w[0] + (q.w[1] - q.w[0]) * k] : null).filter(q => q && q[1] > 0.05); let s = L.reduce((a, q) => a + q[1], 0) * this.w.rng(); for (const [i, q] of L) { s -= q; if (s <= 0) return i; } return 1; }
  swapWith(p) { const me = this.st[p.id], L = this.w.players.filter(q => q !== p && !this.st[q.id].done && !q.seat).sort((a, b) => this.st[a.id].place - this.st[b.id].place); return L.filter(q => this.st[q.id].place < me.place).pop() || L[0] || null; }
  swapped(a, b) { const A = this.st[a.id], B = this.st[b.id]; [A.s, B.s, A.i, B.i, A.g, B.g] = [B.s, A.s, B.i, A.i, B.g, A.g]; }
  step(dt) {
    const w = this.w, T = this.T; if (T.step) T.step(dt, this);
    if (this.phase === 'intro') { this.t -= dt; if (this.t <= 0) { this.to('ready', 3); this.say('mcount', -1, 3); } return; }
    if (this.phase === 'ready') { if (this.count(dt)) { this.to('go', 0); this.say('mgo'); } return; }
    if (this.phase === 'over' || this.phase === 'podium') { this.t -= dt; if (this.t <= 0 && !this.told) { this.told = true; if (this.onOver) this.onOver(); } return; }
    this.time += dt; const ps = w.players;
    for (const p of ps) {
      this.join(p); const q = this.st[p.id]; if (q.done) continue; const c = p.cur.p, [s, i, d] = this.along(c, q.i); if (d < 26) { q.s = s; q.i = i; } q.best = Math.max(q.best, q.s);
      for (let g = q.g + 1; g < T.gates.length; g++) if (q.s >= T.gates[g].s - 0.4 && p.ground) q.g = g;
      const F = T.finish; if (F ? Math.abs(c.x - F[0]) < F[3] / 2 && Math.abs(c.z - F[2]) < F[4] / 2 && Math.abs(c.y - F[1]) < 4 : q.s >= T.len - 1) { q.done = this.time; this.order.push(p.id); const n = this.order.length; this.got[p.id] = PTS[n - 1] || 0; this.pts[p.id] = (this.pts[p.id] || 0) + this.got[p.id]; if (n === 1) this.first = this.time; p.cheer = 999; if (p.clearFx) p.clearFx(); p.item = 0; w.ev('rdone', c, p.slot, n); }
    }
    const L = ps.slice().sort((a, b) => { const A = this.st[a.id], B = this.st[b.id]; return A.done && B.done ? A.done - B.done : A.done ? -1 : B.done ? 1 : B.s - A.s; }); L.forEach((p, i) => { this.st[p.id].place = i + 1; });
    // the last ones get half a minute after the first
    const left = ps.filter(p => !this.st[p.id].done && !p.away), men = left.filter(p => !p.bot); this.late = this.first ? Math.max(0, 30 - (this.time - this.first)) : -1; if (!left.length || (this.first && (this.late <= 0 || (!men.length && !this.o.all && this.time - this.first > 2.5))) || this.time > 300) this.finish(L);
  }
  finish(L) { L.forEach((p, i) => { if (!this.st[p.id].done) { this.order.push(p.id); this.got[p.id] = Math.max(0, (PTS[i] || 0) - 1); this.pts[p.id] = (this.pts[p.id] || 0) + this.got[p.id]; } }); this.to('over', 8.5); this.say('rover', -1, this.round); }
  bot(p, dt) {
    const inp = p.input, q = this.st[p.id], w = this.w, c = p.cur.p, ai = p.mai || (p.mai = { k: 0.74 + Math.random() * 0.26, off: (Math.random() - 0.5) * 2.4, t: 0, use: 3, stuck: 0, s: 0, tap: 0 }); clear(inp); if (!q || this.phase !== 'go') return; if (q.done) { p.input.emote = Math.random() < dt * 0.4 ? 2 : 0; return; }
    if (p.frozen > 0 || p.held) { inp.jump = Math.random() < dt * 5; return; } ai.t -= dt; ai.use -= dt; if (ai.t < 0) { ai.t = 1.5 + Math.random() * 2.5; ai.off = (Math.random() - 0.5) * (this.T.wide || 2.6); }
    const L = this.T.look || 3.2, a = this.at(q.s + L), d = this.dir, X = a.x - C(d) * ai.off, Z = a.z + S(d) * ai.off, dx = X - c.x, dz = Z - c.z, l = Math.hypot(dx, dz) || 1; inp.mx = dx / l * ai.k; inp.mz = dz / l * ai.k; inp.yaw = Math.atan2(dx, dz); inp.bk = ai.k > 0.85 ? 8 : 0;
    ai.stuck = q.s < ai.s + 0.02 ? ai.stuck + dt : 0; ai.s = Math.max(q.s, ai.s - dt * 2); if (ai.stuck > 0.7) { inp.jump = Math.random() < dt * 9; if (ai.stuck > 2) { ai.off = (Math.random() - 0.5) * 3.4; ai.stuck = 0.5; } }
    if (p.item && ai.use < 0) { const id = ITEMS[p.item].id, o = p.aimAt && p.aimAt(12, 0.5); if (o || ['bubble', 'banana', 'rocket', 'swap', 'cake'].includes(id)) { inp.use = true; ai.use = 1.5 + Math.random() * 3; } }
    ai.tap -= dt; if (ai.tap < -0.7) for (const o of w.players) if (o !== p && !(this.st[o.id] || {}).done) { const e = o.cur.p, k = Math.hypot(e.x - c.x, e.z - c.z); if (k < 1.4 && Math.random() < dt * 2.2) { inp.yaw = Math.atan2(e.x - c.x, e.z - c.z); ai.tap = 0.09; break; } } if (ai.tap > 0) inp.gr = true;
    if (this.T.bot) this.T.bot(p, inp, q, dt, this, ai); hold(p, inp, ai, dt);
  }
  snap() { const L = []; for (const p of this.w.players) { const q = this.st[p.id]; if (q) L.push(p.id, Math.round(q.s * 10) / 10, q.place, r1(q.done), this.pts[p.id] | 0, this.got[p.id] ?? -1); } return ['r', this.phase, r1(this.t), this.round, this.rounds, r1(this.time), r1(this.late ?? -1), L]; }
  apply(a) { if (!a) return; [, this.phase, this.t, this.round, this.rounds, this.time, this.late] = a; const L = a[7]; for (let i = 0; i < L.length; i += 6) { const q = this.st[L[i]] || (this.st[L[i]] = {}); q.s = L[i + 1]; q.place = L[i + 2]; q.done = L[i + 3]; this.pts[L[i]] = L[i + 4]; this.got[L[i]] = L[i + 5]; } }
  visual(dt) {
    if (this.T.visual) this.T.visual(dt, this); const w = this.w;
    if (this.T.podium) { const E = w.eye || (w.eye = { k: 1, p: new V3(0, 3.6, -12.5), t: new V3(0, 2.7, 0) }), k = this.vt = (this.vt || 0) + dt; E.k = 1; E.p.set(S(k * 0.16) * 3.2, 3.4 + S(k * 0.21) * 0.5, -11.6 + Math.min(1.5, k * 0.12)); E.t.set(1.9, 2.4, 0); return; }
    // before it starts the camera flies along the way, from the finish to the start
    if (this.phase === 'intro' && (this.T.intro ?? 5.2) > 1 && !this.o.quick) { const T = this.T, D = T.intro ?? 5.2, k = cl(1 - (this.client ? (this.it = (this.it ?? this.t) - dt) : this.t) / D, 0, 1), e = k * k * (3 - 2 * k), s = T.len * (1 - e), p = this.at(s + 9, new V3()), q = this.at(Math.max(0, s - 7), new V3()); p.y += (T.fly || 7) * (1 - k * 0.3); const E = w.eye || (w.eye = { k: 0, p: new V3(), t: new V3() }); const K = Math.min(1, dt * 5); if (E.k === 0) { E.p.copy(p); E.t.copy(q); } E.p.lerp(p, K); E.t.lerp(q, K); E.k = k < 0.9 ? 1 : cl((1 - k) / 0.1, 0, 1); this.fly = true; } else if (this.fly) { this.fly = false; w.eye.k = 0; }
  }
}
export const makeMode = (w, def, o) => { const M = def.party === 'arena' ? new Arena(w, o) : def.party === 'race' ? new Race(w, o) : null; w.mode = M; return M; };
