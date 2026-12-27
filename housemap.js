// The giant house is one long way (13.1): nine rooms, each leads into the next. Here is the house cut open, as one sees it in the menu, and what one
// sees between two rooms: the picture draws back until the whole house is there, the friends run through the pipe, the door or up the stairs, and in one goes again.
// Everything that moves is animated by the browser itself (transform and opacity), so it stays smooth while the next room is being built.
export const HOUSE = ['t1', 't2', 'cook', 'tube', 'home', 'house', 'shade', 'toys', 'attic'];
const X0 = -11.75, X1 = 11.75, YT = 15.15, YB = -1.05, AR = (YT - YB) / (X1 - X0), RW = 4, RH = 2.5, px = x => (x - X0) / (X1 - X0), py = y => (YT - y) / (YT - YB);   // the same measures the picture was made with
const AT = { t2: [-6.18, 0], cook: [-2, 0], old: [2.18, 0], house: [-6.18, 2.74], home: [-2, 2.74], tube: [2.18, 2.74], shade: [-6.18, 5.48], soon: [-2, 5.48], toys: [2.18, 5.48], t1: [-4.09, 8.22], attic: [0.09, 8.22] };
const mid = id => [AT[id][0] + RW / 2, AT[id][1] + 0.05], css = id => { const [x, y] = AT[id]; return `left:${(px(x) * 100).toFixed(2)}%;top:${(py(y + RH) * 100).toFixed(2)}%;width:${(RW / (X1 - X0) * 100).toFixed(2)}%;height:${(RH / (YT - YB) * 100).toFixed(2)}%;`; };
// the ways: down the pipe, through the holes in the walls, up the stairs and the ladders
const WAY = {
  't1>t2': [[-4.4, 8.75], [-5.2, 8.78], [-6.9, 8.4], [-7.19, 7.6], [-7.19, 3.0], [-7.19, 0.6], [-6.95, 0.1], [-6.2, 0.05]], 't2>cook': [[-2.1, 0.05]], 'cook>tube': [[2.1, 0.05], [6.2, 0.05], [6.98, 0.2], [6.98, 2.75], [6.2, 2.79]], 'tube>home': [[2.1, 2.79]], 'home>house': [[-2.1, 2.79]],
  'house>shade': [[-6.2, 2.79], [-6.71, 2.95], [-6.71, 5.45], [-6.2, 5.53]], 'shade>toys': [[-2.1, 5.53], [2.1, 5.53]], 'toys>attic': [[6.3, 5.53], [7.11, 5.7], [7.11, 8.2], [5.4, 8.27], [4.2, 8.27]]
};
const lineOf = (a, b) => [mid(a), ...(WAY[a + '>' + b] || []), mid(b)];
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- in the menu ---------- */
// rooms: [{ id, i: which level, k: number, name, here, done, md: medals }]; o: { soon, old }
export function mapHTML(rooms, o) {
  const p = L => L.map(([x, y], i) => (i ? 'L' : 'M') + (px(x) * 1000).toFixed(1) + ' ' + (py(y + 0.16) * 1000 * AR).toFixed(1)).join(''), done = id => rooms.find(r => r.id === id)?.done;
  return `<div class="hhouse"><div class="hhin"><img src="cards/dollhouse.webp" alt="" draggable="false"><svg viewBox="0 0 1000 ${(1000 * AR).toFixed(1)}" aria-hidden="true">${HOUSE.slice(1).map((id, i) => `<path class="${done(HOUSE[i]) ? 'on' : ''}" d="${p(lineOf(HOUSE[i], id))}"/>`).join('')}</svg>${rooms.map(r => `<button class="hroom${r.here ? ' here' : ''}${r.done ? ' done' : ''}" data-i="${r.i}" style="${css(r.id)}"${r.here ? ' data-focus' : ''}><span class="md">${r.md}</span><b><i>${r.k}</i><u>${esc(r.name)}</u></b></button>`).join('')}<span class="hroom shut" style="${css('soon')}"><b><u>🛠️ ${esc(o.soon)}</u></b></span><button class="hroom old" data-f="old" style="${css('old')}"><b><u>${esc(o.old)}</u></b></button></div></div>`;
}

/* ---------- between two rooms ---------- */
const man = c => `<svg viewBox="0 0 20 32"><path d="M6 31 L8 20 L12 20 L14 31" fill="none" stroke="#2f3a5c" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.2 12.4 C5.2 9.6 14.8 9.6 14.8 12.4 L14 21.5 L6 21.5 Z" fill="${c}"/><path d="M5.6 12.6 L2.6 19 M14.4 12.6 L17.4 19" stroke="${c}" stroke-width="3" stroke-linecap="round"/><circle cx="10" cy="5.4" r="4.4" fill="#f0c3a0"/><path d="M5.5 5 C5 -.6 15 -.6 14.5 5 C12 3 8 3 5.5 5 Z" fill="#4a2c1c"/></svg>`;
export const pass = {
  on: false, el: null,
  // o: { from, to: rooms (or null: outside), room: 'Room 3 of 9', name, chips: [[html, text, gold]], aw: html, colors, end: { t, s, go } }
  go(o, then) {
    this.end(); this.on = true; this.o = o; this.t0 = performance.now(); this.rv = false; const tok = this.tok = (this.tok || 0) + 1, W = innerWidth, H = innerHeight, w = Math.min(W * 0.97, H * (o.end ? 0.71 : 0.80) / AR), h = w * AR, x0 = (W - w) / 2, y0 = Math.max(H * 0.015, (H * (o.end ? 0.75 : 0.83) - h) / 2), el = this.el = document.createElement('div'); el.id = 'pass';
    const T = this.T = { W, H, w, h, x0, y0 }, zoom = this.zoom = id => { const rw = RW / (X1 - X0) * w, rh = RH / (YT - YB) * h, rx = px(AT[id][0]) * w, ry = py(AT[id][1] + RH) * h, s = Math.max(W / rw, H / rh) * 1.01; return { s, x: W / 2 - (rx + rw / 2) * s, y: H / 2 - (ry + rh / 2) * s, rx, ry, rw, rh }; }, out = this.out = { s: 1, x: x0, y: y0 };
    const card = id => id ? `<img class="pcard" data-r="${id}" src="cards/${id}.big.webp" alt="">` : '';
    el.innerHTML = `<div class="ph" style="width:${w}px;height:${h}px"><img src="cards/dollhouse.webp" alt="">${o.to ? `<span class="rmh" style="${css(o.to)}"></span>` : ''}${(o.colors || ['#ff8a5b']).slice(0, 4).map(c => `<div class="phr"><i>${man(c)}</i></div>`).join('')}</div>${card(o.from)}${card(o.to)}<div class="pcap${o.end ? ' fin' : ''}">${o.end ? `<b>${esc(o.end.t)}</b><small>${esc(o.end.s)}</small>` : `<small>${esc(o.room || '')}</small><b>${esc(o.name || '')}</b>`}<div class="pch">${(o.chips || []).map(([i, s, g]) => `<span class="${g ? 'g' : ''}">${i}${esc(s)}</span>`).join('')}</div>${o.end && o.end.go ? `<button class="btn primary" id="pGo">${esc(o.end.go)}</button>` : ''}</div>${o.aw ? `<div class="paw">${o.aw}</div>` : ''}`;
    document.body.appendChild(el); const ph = this.ph = el.querySelector('.ph'), tr = q => `translate(${q.x}px,${q.y}px) scale(${q.s})`, E = 'cubic-bezier(.45,.05,.25,1)', A = (e, k, q) => e.animate(k, Object.assign({ fill: 'both', easing: E }, q)); this.A = A; this.tr = tr;
    A(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' }); const a = o.from ? zoom(o.from) : null; if (a) { A(ph, [{ transform: tr(a) }, { transform: tr(out) }], { duration: 1150, delay: 330 }); this.cards(o.from, a, out, { duration: 1150, delay: 330 }, [1, 1, 0, 0], [0, 0.25, 0.62, 1]); } else ph.style.transform = tr(out); if (o.to) el.querySelector(`.pcard[data-r="${o.to}"]:last-of-type`).style.opacity = 0;
    A(el.querySelector('.pcap'), [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: a ? 900 : 200 }); if (o.aw) A(el.querySelector('.paw'), [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 1300 });
    // the friends run along the way, one behind the other
    let arrive = 1500; const Hs = [...el.querySelectorAll('.phr')], hh = h * 0.062, at = ([x, y]) => [px(x) * w - hh * 0.32, py(y) * h - hh]; Hs.forEach(q => { q.style.height = hh + 'px'; q.style.width = hh * 0.64 + 'px'; });
    if (o.from && o.to) { const P = lineOf(o.from, o.to).map(at), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = S[S.length - 1] || 1, dur = Math.max(1300, Math.min(2600, L / h * 3000)); Hs.forEach((q, i) => { const off = (i - (Hs.length - 1) / 2) * hh * 0.55, K = P.map(([x, y], j) => ({ transform: `translate(${x + (j === P.length - 1 || !j ? off : 0)}px,${y}px)`, offset: S[j] / L })); A(q, K, { duration: dur, delay: 1150 + i * 130, easing: 'linear' }); A(q, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: 1000 + i * 90 }); }); arrive = 1150 + dur + Hs.length * 130; }
    else { const id = o.to || o.from; Hs.forEach((q, i) => { const [x, y] = at(mid(id)); q.style.transform = `translate(${x + (i - (Hs.length - 1) / 2) * hh * 0.6}px,${y}px)`; A(q, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: a ? 1200 : 250 }); }); arrive = a ? 2000 : 1100; }
    this.min = arrive + 120; let done = false; const next = () => { if (done || this.tok !== tok) return; done = true; try { then && then(); } catch (e) { this.end(); throw e; } };
    if (o.end) { el.style.pointerEvents = 'auto'; const b = $('#pGo'); if (b) b.addEventListener('click', next); this.last = setTimeout(next, 14000); } else setTimeout(() => requestAnimationFrame(() => setTimeout(next, 20)), a ? 420 : 380);
  },
  // the pictures for the next passage, fetched and unpacked long before anybody gets there
  warm(ids) { const K = this.kept || (this.kept = new Map()), want = ['dollhouse', ...ids.filter(Boolean).map(i => i + '.big')]; for (const u of want) if (!K.has(u)) { const i = new Image(); i.src = 'cards/' + u + '.webp'; i.decode().catch(() => { K.delete(u); }); K.set(u, i); } for (const u of [...K.keys()]) if (!want.includes(u)) K.delete(u); },
  // the card of a room lies over it and is as sharp as the screen when it fills it
  cards(id, a, b, q, op, of) { const c = [...this.el.querySelectorAll('.pcard')].filter(e => e.dataset.r === id), e = q.last ? c[c.length - 1] : c[0], z = this.zoom(id), S = z.s; if (!e) return; e.style.width = z.rw * S + 'px'; e.style.height = z.rh * S + 'px'; const f = k => `translate(${k.x + z.rx * k.s}px,${k.y + z.ry * k.s}px) scale(${k.s / S})`; this.A(e, [{ transform: f(a) }, { transform: f(b) }], { duration: q.duration, delay: q.delay }); this.A(e, op.map((o, i) => ({ opacity: o, offset: of[i] })), { duration: q.duration, delay: q.delay, easing: 'linear' }); },
  // the next room is ready: in through the wall
  reveal() {
    if (!this.on || this.rv) return; const tok = this.tok, left = this.min - (performance.now() - this.t0); if (left > 0) { setTimeout(() => { if (this.tok === tok) this.reveal(); }, left); return; } this.rv = true; const id = this.o.to, el = this.el; if (!id || !el) { this.fade(tok, 0); return; }
    const z = this.zoom(id); this.A(this.ph, [{ transform: this.tr(this.out) }, { transform: this.tr(z) }], { duration: 950 }); this.cards(id, this.out, z, { duration: 950, delay: 0, last: true }, [0, 0, 1, 1], [0, 0.42, 0.8, 1]); this.A(el.querySelector('.pcap'), [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 380 }); this.fade(tok, 900);
  },
  fade(tok, wait) { this.A(this.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: wait, easing: 'ease-in' }); setTimeout(() => { if (this.tok === tok) this.end(); }, wait + 440); },
  end() { this.on = false; clearTimeout(this.last); this.tok = (this.tok || 0) + 1; if (this.el) { this.el.remove(); this.el = null; } }
};
