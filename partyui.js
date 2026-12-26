// The party layer on the screen (13.0): what you carry, who did what to whom, the wheel with the dances, cream on the lens.
import { THREE } from './gfx.js';
import { ITEMS, EMOTES } from './party.js';
import { itemModel } from './partyview.js';
import { showTouch, touch } from './input.js';
const $ = s => document.querySelector(s), el = (id, html = '', cls = '') => { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; e.className = cls; e.innerHTML = html; e.hidden = true; document.body.appendChild(e); } return e; };
export const WHEEL = [2, 4, 7, 5, 6, 12, 8, 10, 9, 15, 14, 11, 13, 3, 1];
const KIND = { pist: 'pist', smg: 'smg', pump: 'pump', snipe: 'snipe', cork: 'cork', glove: 'glove', ice: 'ice', chick: 'chick', pie: 'pie', hook: 'hook', banana: 'banana', rocket: 'rocket', hurl: '', flat: 'cake' };

export class PartyUI {
  // c: { gfx, t, esc, dev(), nameOf(slot), colorOf(slot), isLocal(slot), sfx, shake(slot, k), say(view, text), toast, haptic }
  constructor(c) { this.c = c; this.ic = {}; this.it = -1; this.feedL = []; this.whl = new Map(); }

  /* ---------- small pictures of the things, taken once with the game's own lights ---------- */
  icon(k) {
    if (this.ic[k]) return this.ic[k]; const R = this.c.gfx.renderer, N = 160, S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 10), m = itemModel(k); if (!m) return ''; let url = '';
    try {
      m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; } }); const g = new THREE.Group(); g.add(m); m.rotation.set(0, 0, 0); g.rotation.set(0.42, -0.95, 0); S.add(g); S.add(new THREE.HemisphereLight('#ffffff', '#8d86b5', 2.2)); const d = new THREE.DirectionalLight('#fff2dc', 3.2); d.position.set(-2, 3, 4); S.add(d); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2; cam.position.set(c.x, c.y, c.z + r / Math.sin(14 * Math.PI / 180) * 0.92); cam.lookAt(c);
      const T = new THREE.WebGLRenderTarget(N, N, { samples: 4, colorSpace: THREE.SRGBColorSpace }), old = R.getRenderTarget(), ca = R.getClearAlpha(), cc = R.getClearColor(new THREE.Color()), sh = R.shadowMap.autoUpdate, tm = R.toneMapping; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.NoToneMapping; R.setClearColor(0, 0); R.setRenderTarget(T); R.clear(); R.render(S, cam); const px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(T, 0, 0, N, N, px); R.setRenderTarget(old); R.setClearColor(cc, ca); R.shadowMap.autoUpdate = sh; R.toneMapping = tm; T.dispose();
      const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), I = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = ((N - 1 - j) * N + i) * 4, o = (j * N + i) * 4, al = px[a + 3] / 255; for (let q = 0; q < 3; q++) { const v = al ? Math.min(1, px[a + q] / 255 / al) : 0; I.data[o + q] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); } I.data[o + 3] = px[a + 3]; } x.putImageData(I, 0, 0); url = cv.toDataURL();
    } catch (e) { url = ''; }
    return this.ic[k] = url || ' ';
  }
  pic(k) { const u = this.icon(k); return u.length > 1 ? `<img src="${u}" alt="">` : `<span>${ITEMS[k].icon}</span>`; }

  /* ---------- every frame ---------- */
  tick(dt, w, L, game) {
    const c = this.c, v = w && L ? w.views.get(L.id) : null, st = v && v.pfx ? v.pfx : null, it = game && st ? st.it | 0 : 0, box = el('itHud', '<div class="p"></div><i></i><em></em>');
    if (it !== this.it) { this.it = it; box.hidden = !it; if (it) { box.querySelector('.p').innerHTML = this.pic(it); box.querySelector('i').textContent = c.dev() === 'gp' ? 'Y' : c.dev() === 'touch' ? '👆' : 'R'; box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); } const tb = $('#tItem'); if (tb) { tb.hidden = !it; if (it) tb.innerHTML = this.pic(it); } }
    if (it) { const p = w.players.find(q => q.id === L.id), n = p ? p.itemN | 0 : 0, e = box.querySelector('em'), s = n > 1 ? '×' + n : ''; if (e.textContent !== s) e.textContent = s; }
    // stuck somewhere? how to get out
    const fz = game && v && v.lastFx & 1, hd = game && w && w.players.length ? !!(w.players.find(q => q.id === (L && L.id)) || {}).held : false, tip = fz ? 'ptMash' : hd ? 'ptFree' : '', te = el('ptip'); if (tip !== this.tip) { this.tip = tip; te.hidden = !tip; if (tip) te.innerHTML = `<kbd>${c.dev() === 'gp' ? 'A' : c.dev() === 'touch' ? '⤒' : '␣'}</kbd> ${c.esc(c.t(tip))}`; }
    // the wheel closes by itself when the game is left
    if (!game && this.whl.size) for (const id of [...this.whl.keys()]) this.close(id);
    for (let i = this.feedL.length - 1; i >= 0; i--) { const f = this.feedL[i]; f.t -= dt; if (f.t <= 0) { f.e.remove(); this.feedL.splice(i, 1); } else if (f.t < 0.4) f.e.style.opacity = f.t / 0.4; }
    if (this.cream > 0) { this.cream -= dt; if (this.cream <= 0) { const e = $('#cream'); if (e) e.hidden = true; } }
  }
  // someone did something to somebody
  feed(by, k, who) {
    const c = this.c, box = el('feed'); box.hidden = false; const n = s => `<b style="color:${c.colorOf(s)}">${c.esc(c.nameOf(s))}</b>`, id = KIND[k] || (ITEMS[k] && ITEMS[k].id), i = id ? ITEMS.findIndex(q => q && q.id === id) : 0, e = document.createElement('div'); e.innerHTML = `${n(by)}<u>${i > 0 ? this.pic(i) : '<span>💪</span>'}</u>${n(who)}`; box.appendChild(e); this.feedL.push({ e, t: 4.4 }); while (this.feedL.length > 4) this.feedL.shift().e.remove();
  }
  splat(c1 = '#fffaf0', c2 = '#e9dcc4', n = 9) {
    let e = $('#cream'); if (!e) { e = document.createElement('div'); e.id = 'cream'; document.body.appendChild(e); } let s = ''; const r = (a, b) => a + Math.random() * (b - a), blob = (x, y, R) => { const n = 11, P = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = R * r(0.72, 1.12); P.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } let d = ''; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; d += i ? `Q${p[0]} ${p[1]} ${m[0]} ${m[1]}` : `M${(P[n - 1][0] + p[0]) / 2} ${(P[n - 1][1] + p[1]) / 2}Q${p[0]} ${p[1]} ${m[0]} ${m[1]}`; } return d + 'Z'; };
    for (let i = 0; i < n; i++) { const x = i ? r(4, 96) : r(38, 62), y = i ? r(4, 86) : r(34, 52), R = i ? r(5, 13) : 21, b = blob(x, y, R); s += `<g style="animation-delay:${r(0, 0.5)}s"><path d="${b}" fill="${c2}" transform="translate(.5 1)"/><path d="${b}" fill="${c1}"/>${[0, 1].map(() => { const q = x + r(-R * 0.6, R * 0.6); return `<rect x="${q}" y="${y}" width="${r(1.4, 2.8)}" height="${r(R, R * 2.2)}" rx="1.4" fill="${c1}"/>`; }).join('')}<ellipse cx="${x - R * 0.3}" cy="${y - R * 0.35}" rx="${R * 0.26}" ry="${R * 0.16}" fill="#fff"/></g>`; }
    e.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${s}</svg>`; e.hidden = false; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; this.cream = 4.2;
  }

  /* ---------- the wheel: hold the key, point at a move, let go ---------- */
  wheel(L, on, dx, dy, dt) {
    let W = this.whl.get(L.id); if (on && !W) { W = { x: 0, y: 0, i: -1, e: document.createElement('div') }; W.e.className = 'whl'; const n = WHEEL.length; W.e.innerHTML = '<div class="c"></div>' + WHEEL.map((m, i) => { const a = i / n * Math.PI * 2; return `<button data-m="${m}" style="left:${50 + Math.sin(a) * 41}%;top:${50 - Math.cos(a) * 41}%">${EMOTES[m][1]}</button>`; }).join(''); document.body.appendChild(W.e); W.B = [...W.e.querySelectorAll('button')]; W.c = W.e.querySelector('.c'); W.c.textContent = this.c.t('emWheel'); this.whl.set(L.id, W); this.c.sfx('click', null); if (L.rect) { const [x, y, w, h] = L.rect; W.e.style.left = (x + w / 2) * 100 + '%'; W.e.style.top = (1 - y - h / 2) * 100 + '%'; } }
    if (!W) return 0; W.x += dx; W.y += dy; const l = Math.hypot(W.x, W.y); if (l > 1) { W.x /= l; W.y /= l; } const n = WHEEL.length, i = l > 0.32 ? Math.round(((Math.atan2(W.x, -W.y) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * n) % n : -1; if (i !== W.i) { W.i = i; W.B.forEach((b, j) => b.classList.toggle('on', j === i)); W.c.textContent = i < 0 ? this.c.t('emWheel') : this.c.t('em_' + EMOTES[WHEEL[i]][0]); if (i >= 0) this.c.sfx('tick', null, 0, 0); }
    if (on) return 0; this.close(L.id); return i >= 0 ? WHEEL[i] : 0;
  }
  close(id) { const W = this.whl.get(id); if (W) { W.e.remove(); this.whl.delete(id); } }
  // on a touch screen the wheel stays open and you tap one
  tapWheel(L, done) { if (this.whl.has(L.id)) { this.close(L.id); return; } this.wheel(L, true, 0, 0, 0); const W = this.whl.get(L.id); W.e.classList.add('tap'); W.B.forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); done(+b.dataset.m); this.close(L.id); })); W.e.addEventListener('pointerdown', e => e.stopPropagation()); }

  /* ---------- what an event looks like. true: it was one of ours ---------- */
  event(e, v3, view, fx, w) {
    { const A = w.arena || w.course; if (A && A.ev && A.ev(e, v3, fx, this.c)) return true; if (w.bond && w.bond.event(e, v3, fx, this.c)) return true; if (w.arenaEv && w.arenaEv(e, v3, fx, this.c)) return true; if (e.type === 'bigbtn') { const L = w.party && w.party.levers[e.k]; if (L && L.vis) L.vis.t = 0; this.c.sfx('press', v3, 0, 1); fx.sparkle(v3, 12, '#ff8a6a'); return true; } if (e.type === 'lkon' || e.type === 'lkoff') { this.c.sfx(e.type === 'lkon' ? 'hop' : 'whiff', v3, 0, 1); return true; } if (e.type === 'gzon' || e.type === 'gzoff') { this.c.sfx(e.type === 'gzon' ? 'thlift' : 'thput', v3, 0, 1); fx.sparkle(v3, 14, '#bfe8ff'); if (e.type === 'gzon' && view) this.c.say(view, this.c.pick('upTxt', 4)); return true; } }
    const c = this.c, up = (d = 0.4) => v3.clone().setY(e.y + d), me = c.isLocal(e.s), k = typeof e.k === 'number' ? e.k : 0;
    switch (e.type) {
      case 'smack': fx.stars(up(0.45), 3 + k * 3); fx.puff(v3, 6 + k * 5, '#ffffff', 1.6 + k * 0.7, 0.11 + k * 0.03); if (k > 1) fx.dust(up(-0.6), 10, '#d8cdbb', 2.4, 0.15); if (me) c.shake(e.s, 0.28 + k * 0.2); if (view && view.slap) view.slap(k); return true;
      case 'whiff': return true;
      case 'uplift': fx.puff(up(-0.7), 8, '#ffffff', 1.5, 0.12); if (view) c.say(view, c.pick('upTxt', 4)); return true;
      case 'hurl': fx.puff(v3, 8 + k * 5, '#ffffff', 2.2, 0.14); if (view && k > 1) c.say(view, 'AAAAA!', 1.2); return true;
      case 'wriggle': return true;
      case 'escape': fx.stars(up(0.3), 5); fx.puff(v3, 8, '#ffffff', 1.8, 0.12); return true;
      case 'freeze': fx.sparkle(v3, 26, '#c9f0ff'); fx.puff(v3, 14, '#dff6ff', 2.4, 0.16); if (me) c.shake(e.s, 0.4); return true;
      case 'crack': fx.bits(up(0.2), 5, ['#dff6ff', '#a8e4ff', '#ffffff']); return true;
      case 'thaw': fx.bits(up(0.1), 24, ['#dff6ff', '#a8e4ff', '#ffffff']); fx.puff(v3, 10, '#e8f8ff', 2, 0.14); return true;
      case 'chick': case 'unchick': fx.puff(v3, 22, e.type === 'chick' ? '#d9c2ff' : '#ffffff', 2.4, 0.2); fx.sparkle(v3, 14, '#c9a2ff'); for (let i = 0; i < 8; i++) fx.emit({ p: up(0.2), v: new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 3), life: 1.6, size: 0.1, col: '#fffdf7', drag: 2.2, grav: 1.6 }); return true;
      case 'cluck': if (view && Math.random() < 0.6) c.say(view, c.pick('cluckTxt', 3), 0.9); return true;
      case 'flat': fx.dust(up(-0.6), 16, '#d8cdbb', 2.8, 0.18); fx.stars(up(0.2), 6); if (me) c.shake(e.s, 0.7); return true;
      case 'unflat': fx.puff(v3, 8, '#ffffff', 1.8, 0.12); return true;
      case 'pop': fx.sparkle(v3, 22, '#9fe8ff'); fx.puff(v3, 12, '#d6f5ff', 2.8, 0.12); return true;
      case 'bubble': fx.sparkle(v3, 12, '#9fe8ff'); return true;
      case 'got': fx.sparkle(up(0.2), 16, '#ffd84d'); fx.confetti(up(0.4), 10); if (me) { this.it = -1; } return true;
      case 'shoot': if (k === 1) { fx.puff(v3, 18, '#efe6d6', 3.2, 0.2); fx.confetti(v3, 14); if (me) c.shake(e.s, 0.45); } else fx.puff(v3, 5, '#ffffff', 1.4, 0.1); return true;
      case 'fizz': if (k === 4) { fx.bits(v3, 14, ['#dff6ff', '#a8e4ff']); fx.puff(v3, 6, '#e8f8ff', 1.4, 0.1); } else if (k === 10) { fx.puff(v3, 16, '#fff9ee', 2, 0.16); fx.bits(v3, 10, ['#fff9ee', '#d79a50']); } else fx.puff(v3, 6, '#ffffff', 1.3, 0.1); return true;
      case 'pie': fx.puff(up(0.4), 18, '#fff9ee', 2.4, 0.17); fx.bits(up(0.4), 14, ['#fff9ee', '#ffe9c9', '#d79a50']); if (view && view.cream) view.cream(); if (me) { this.splat(); c.shake(e.s, 0.3); } return true;
      case 'tomato': fx.puff(up(0.4), 10, '#ff5a45', 1.8, 0.13); fx.bits(up(0.4), 12, ['#e2362a', '#ff7a5c', '#7dbb4a']); if (me) { this.splat('#e23a2c', '#a81f16', 5); c.shake(e.s, 0.2); } return true;
      case 'slip': fx.bits(up(-0.5), 6, ['#ffd83d', '#fff3b8']); if (view) c.say(view, c.pick('slipTxt', 3)); if (me) c.shake(e.s, 0.4); return true;
      case 'swap': { fx.sparkle(v3, 20, '#b98bff'); fx.puff(v3, 10, '#d9c2ff', 2.2, 0.15); const o = c.viewOf(k); if (o) { const p = o.root.position; fx.sparkle(p.clone(), 20, '#5fe0cf'); fx.puff(p.clone(), 10, '#c5fff4', 2.2, 0.15); } if (me || c.isLocal(k)) c.toast('🔀 ' + c.t('swTxt'), 1600); return true; }
      case 'rocket': fx.puff(v3, 16, '#ffd0a0', 3, 0.2); return true;
      case 'belly': fx.stars(v3, 5); fx.puff(v3, 8, '#ffffff', 2, 0.12); return true;
      case 'yank': fx.puff(v3, 8, '#ffffff', 2, 0.12); if (view) c.say(view, 'AAAA!', 0.9); return true;
      case 'feed': if (Array.isArray(e.k)) this.feed(e.k[0], e.k[1], e.s); return true;
      case 'waitall': if (Array.isArray(e.k)) c.toast('👥 ' + c.t('waitAll', { n: e.k[0], m: e.k[1] }), 1700); return true;
    }
    return false;
  }
}
