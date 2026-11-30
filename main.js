import { THREE, Gfx, HATS, FEET } from './gfx.js';
import { World, initPhysics, DT } from './world.js';
import { LEVELS, MENU_LEVEL } from './levels.js';
import { initInput, readDevice, endFrame, requestLock, exitLock, isLocked, padAnyEdge, pads, showTouch, touch, lastInputDevice, keyEdge } from './input.js';
import { audioInit, sfx, setVolumes, setListener, musicPlay, musicStop } from './audio.js';
import { NET, genCode } from './net.js';

const $ = s => document.querySelector(s);
const LANGS = window.PAYTAK_LANGS;
const QS = new URLSearchParams(location.search);
const VERSION = '1.1.0';
const store = {
  get(k, d) { try { const v = localStorage.getItem('paytak:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('paytak:' + k, JSON.stringify(v)); } catch (e) {} }
};
const settings = Object.assign({ quality: 'auto', autoQ: 'high', sens: 1, invertY: false, fov: 72, sfx: 0.8, music: 0.5, fps: false }, store.get('settings', {}));
const profile = Object.assign({ name: '', color: '#ff8a5b', hat: 'none' }, store.get('profile', {}));
const progress = Object.assign({ unlocked: 1, best: {}, last: 0 }, store.get('progress', {}));
if (QS.get('quality')) settings.quality = QS.get('quality');
const saveSettings = () => store.set('settings', settings), saveProfile = () => store.set('profile', profile), saveProgress = () => store.set('progress', progress);
const COLORS = ['#ff8a5b', '#4f9dff', '#ffd04d', '#3fcf86', '#b57bff', '#ff6fae', '#2fd6d0', '#f45b69', '#8bd450', '#f4f1ea'];
const HAT_ICON = { none: '🙂', beanie: '🧶', cap: '🧢', party: '🎉', crown: '👑', flower: '🌼', bow: '🎀' };
const LV_COLORS = ['linear-gradient(135deg,#7fd36b,#3fb6e8)', 'linear-gradient(135deg,#ffc35a,#ff8a4c)', 'linear-gradient(135deg,#ff8f6b,#8a5ad8)', 'linear-gradient(135deg,#5d6fd8,#2a2f6b)', 'linear-gradient(135deg,#ff6fae,#ffc93c)'];
const AW_ICON = { falls: '🤕', flops: '🥴', air: '🦅', hugs: '🤗', dance: '💃', shouts: '📣', jumps: '🦘', dist: '🏃' };
const MAXP = 4;

/* ---------------- i18n ---------------- */
let lang = (() => {
  const q = QS.get('lang'); if (q && LANGS[q]) return q;
  const s = store.get('lang'); if (s && LANGS[s]) return s;
  for (const l of (navigator.languages || [navigator.language || 'en'])) { const b = String(l).toLowerCase().split('-')[0]; if (LANGS[b]) return b; }
  return 'en';
})();
function t(k, p) { let s = (LANGS[lang] && LANGS[lang][k]) ?? LANGS.en[k] ?? k; if (p) s = s.replace(/\{(\w+)\}/g, (m, x) => (p[x] == null ? m : p[x])); return s; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function devKind() { const d = lastInputDevice(); return d === 'gp' ? 'gp' : d === 'touch' ? 'touch' : 'km'; }
function signText(k) { const dk = devKind(); const L = LANGS[lang] || LANGS.en; return L[k + '_' + dk] ?? LANGS.en[k + '_' + dk] ?? L[k] ?? LANGS.en[k] ?? k; }
const myName = () => (profile.name || '').trim().slice(0, 14) || t('player', { n: 1 });
const netName = () => (profile.name || '').trim().slice(0, 14);
const fmtTime = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + String(r).padStart(2, '0'); };

/* ---------------- state ---------------- */
const App = { screen: 'loading', mode: 'menu', world: null, level: -1, locals: [], roster: [], net: null, conns: new Map(), hostConn: null, code: '', myId: null, remoteIn: {}, levelTime: 0, done: false, doneT: 0, nextId: 1, acc: 0, netEv: [], stepN: 0, forceFull: false, paused: false, sendT: 0, lastSent: '' };
let gfx, canvas, last = performance.now(), lastRaf = 0, fpsAcc = 0, fpsN = 0, fpsShow = 0, qT = 0, qSamples = [];
const ui = $('#ui');

/* ---------------- boot ---------------- */
async function boot() {
  canvas = $('#view');
  $('#loadTxt').textContent = t('loading');
  try { gfx = new Gfx(canvas); } catch (e) { $('#loadTxt').textContent = 'WebGL is not available on this device.'; return; }
  resize(); addEventListener('resize', resize);
  applyQuality();
  await initPhysics();
  initInput(canvas, {
    onPause: () => { if (App.screen === 'game') openPause(); },
    onDevice: () => { if (App.world) App.world.refreshSigns(); },
    inGame: () => App.screen === 'game',
    wantLock: () => App.locals.some(l => l.dev === 'km' || l.dev === 'any') && !touch.on
  });
  setVolumes(settings.sfx, settings.music);
  addEventListener('pointerdown', () => audioInit(), { capture: true });
  addEventListener('keydown', e => { audioInit(); onKey(e); }, { capture: true });
  $('#bPause').addEventListener('click', () => { audioInit(); sfx('click'); if (App.screen === 'game') openPause(); else if (App.screen === 'pause') resume(); });
  $('#bCode').addEventListener('click', () => copyInvite());
  goMenu();
  $('#loading').style.opacity = 0; setTimeout(() => $('#loading').remove(), 450);
  requestAnimationFrame(frame);
  if (QS.get('join')) joinRoom(QS.get('join'));
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
function resize() { gfx.resize(innerWidth, innerHeight); }
function applyQuality() { const q = settings.quality === 'auto' ? settings.autoQ : settings.quality; if (gfx.quality !== q || !gfx.pr) gfx.setQuality(q); }

/* ---------------- worlds ---------------- */
function makeWorld(def, client) {
  if (App.world) App.world.destroy();
  gfx.clearLevel(); gfx.setTheme(def.theme);
  const w = new World(gfx, { client, text: signText, onEvent: e => onWorldEvent(e) });
  def.build(w);
  w.grass(QS.has('nograss') ? 0 : { high: 30, medium: 14, low: 0 }[gfx.quality] ?? 14);
  if (!QS.has('nobatch')) w.batchStatic();
  App.world = w; App.acc = 0; App.netEv = []; App.stepN = 0;
  return w;
}
function goMenu() {
  leaveNet(); App.mode = 'menu'; App.level = -1; App.done = false; App.paused = false; $('#done').hidden = true;
  App.roster = []; App.locals = []; showTouch(false); $('#chip').hidden = true; exitLock();
  const w = makeWorld(MENU_LEVEL, false);
  const bots = [{ id: 1, color: profile.color, hat: profile.hat }, { id: 2, color: '#4f9dff', hat: 'cap' }, { id: 3, color: '#ffd04d', hat: 'party' }, { id: 4, color: '#3fcf86', hat: 'flower' }];
  bots.forEach((b, i) => { const p = w.addPlayer(i, { id: b.id, name: '', color: b.color, hat: b.hat }); p.bot = true; p.teleport(-2 + i * 1.4, 1.2, -0.5 + (i % 2)); });
  App.menuCam = { a: 0.6 };
  musicPlay(4);
  menuScreen();
}

/* ---------------- level flow ---------------- */
function rosterPublic() { return App.roster.map(r => ({ id: r.id, name: r.name, color: r.color, hat: r.hat, slot: r.slot })); }
function startLevel(n) {
  n = Math.max(0, Math.min(LEVELS.length - 1, n));
  App.level = n; App.done = false; App.paused = false; $('#done').hidden = true;
  const def = LEVELS[n], w = makeWorld(def, false);
  const many = App.roster.length > 1;
  for (const r of App.roster) w.addPlayer(r.slot, { id: r.id, name: r.name, color: r.color, hat: r.hat, showName: many });
  setupLocals();
  App.levelTime = 0; App.screen = 'game'; hideUI(); showTitle(n); musicPlay(def.music); qT = 0; qSamples = []; App.guide = { cp: 0, t: 0, on: false }; $('#awards').hidden = true;
  if (App.mode === 'host') { broadcast({ t: 'lv', n, roster: rosterPublic() }); App.forceFull = true; }
  progress.last = n; saveProgress();
  if (App.locals.some(l => l.dev === 'km' || l.dev === 'any') && !touch.on) requestLock();
}
function clientStartLevel(n, roster) {
  App.level = n; App.done = false; $('#done').hidden = true; $('#awards').hidden = true; App.guide = { cp: 0, t: 0, on: false };
  App.roster = roster.map(r => ({ ...r, kind: r.id === App.myId ? 'local' : 'remote' }));
  const def = LEVELS[n], w = makeWorld(def, true);
  for (const r of App.roster) w.addView({ id: r.id, name: r.name, color: r.color, hat: r.hat, showName: true });
  setupLocals();
  App.levelTime = 0; App.screen = 'game'; hideUI(); showTitle(n); musicPlay(def.music);
  if (!touch.on) requestLock();
}
function setupLocals() {
  const w = App.world, locals = App.roster.filter(r => r.kind === 'local');
  App.locals = locals.map((r, i) => {
    const sp = w.spawnPoint(w.cp, r.slot);
    return { id: r.id, dev: r.dev || 'any', yaw: sp.yaw, pitch: -0.22, dist: 5.6, cd: 5.6, cam: new THREE.PerspectiveCamera(settings.fov, 1, 0.1, 900), pos: new THREE.Vector3(sp.x, sp.y + 4, sp.z - 6), idx: i };
  });
  showTouch(App.locals.length === 1 && touch.available);
  $('#chip').hidden = false; $('#bCode').hidden = App.mode !== 'host'; $('#bCode').textContent = t('invite', { code: App.code });
}
function showTitle(n) {
  const el = $('#title'); el.innerHTML = `<small>${esc(LEVELS[n].free ? t('bonus') : t('level', { n: n + 1 }))}</small>${esc(t('lv_' + LEVELS[n].id))}`; el.classList.add('show');
  clearTimeout(showTitle.t); showTitle.t = setTimeout(() => el.classList.remove('show'), 3200);
}
function levelDone(awards) {
  if (App.done || App.shot) return; App.done = true; App.doneT = awards && awards.length ? 9 : 6;
  const w = App.world; sfx('finish');
  for (const v of w.views.values()) gfx.fx.confetti(v.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 50);
  const tm = App.levelTime;
  if (App.mode !== 'client') {
    progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, App.level + 2));
    const id = LEVELS[App.level].id; if (!progress.best[id] || tm < progress.best[id]) progress.best[id] = Math.round(tm);
    saveProgress();
  }
  const el = $('#done'); el.innerHTML = `${esc(App.level === LEVELS.length - 1 ? t('finale') : t('done'))}<small>${esc(t('time', { t: fmtTime(tm) }))}</small>`; el.hidden = false;
  el.style.top = awards && awards.length ? '32%' : ''; showAwards(awards);
}
function showAwards(list) {
  const box = $('#awards'); if (!list || !list.length) { box.hidden = true; return; }
  const who = slot => App.roster.find(r => r.slot === slot) || null;
  box.innerHTML = list.slice(0, 3).map(([slot, id, v], i) => { const r = who(slot); const name = r ? r.name : t('player', { n: slot + 1 });
    return `<div class="aw" style="animation-delay:${0.5 + i * 0.35}s"><span class="ic">${AW_ICON[id] || '🏅'}</span><span class="dot" style="background:${r ? r.color : '#ccc'}"></span><div>${esc(t('aw_' + id))}<small>${esc(name)} · ${esc(t('awv_' + id, { n: v }))}</small></div></div>`; }).join('');
  box.hidden = false;
}
function afterDone() {
  $('#done').hidden = true; $('#awards').hidden = true; $('#done').style.top = '';
  if (App.level >= LEVELS.length - 1) { finaleScreen(); return; }
  if (App.mode === 'client') return;
  startLevel(App.level + 1);
}

/* ---------------- events ---------------- */
function onWorldEvent(e) {
  if (window.__pk) { window.__pk.events.push(e); if (window.__pk.events.length > 400) window.__pk.events.shift(); }
  if (App.mode === 'host') App.netEv.push(e);
  playEvent(e);
}
function playEvent(e) {
  const w = App.world; if (!w) return;
  const p = { x: e.x, y: e.y, z: e.z };
  const quiet = App.mode === 'menu';
  if (!quiet || ['jump', 'land', 'grab', 'bonk', 'getup', 'boing'].includes(e.type)) sfx(e.type, p, e.s || 0, typeof e.k === 'number' ? e.k : 1);
  const fx = gfx.fx, v3 = new THREE.Vector3(e.x, e.y, e.z), view = viewOfSlot(e.s);
  switch (e.type) {
    case 'jump': fx.puff(v3.clone().setY(e.y - 0.65), 4, '#ffffff', 1.0, 0.09); fx.dust(v3.clone().setY(e.y - 0.66), 3, dustCol(), 0.8, 0.09); break;
    case 'land': fx.puff(v3.clone().setY(e.y - 0.65), 6, '#ffffff', 1.8, 0.12); fx.dust(v3.clone().setY(e.y - 0.66), 6, dustCol(), 1.6, 0.13); if ((e.k ?? 0) > 0.6) fx.bits(v3.clone().setY(e.y - 0.66), 8, grassCols()); break;
    case 'bonk': fx.puff(v3.clone().setY(e.y - 0.65), 12, '#ffffff', 2.6, 0.16); fx.dust(v3.clone().setY(e.y - 0.66), 10, dustCol(), 2.4, 0.16); fx.bits(v3.clone().setY(e.y - 0.66), 14, grassCols()); fx.stars(v3.clone().setY(e.y + 0.9), 6); shake(e.s, 0.5); break;
    case 'flop': fx.dust(v3.clone().setY(e.y - 0.5), 6, dustCol(), 1.4, 0.12); if (e.k) say(view, pick('flopTxt', 4)); shake(e.s, 0.18); break;
    case 'getup': fx.puff(v3.clone().setY(e.y - 0.6), 4, '#ffffff', 1, 0.1); break;
    case 'shout': say(view, t('shout' + ((e.k | 0) % 8))); break;
    case 'emote': say(view, ['', '👋', '🎶', '😂'][e.k | 0] || '', 1.2); if (e.k === 2) fx.sparkle(v3, 10, '#ffd6f0'); break;
    case 'scream': say(view, 'AAAAA!', 1.3); break;
    case 'whee': say(view, pick('wheeTxt', 3), 1.4); break;
    case 'hug': if (!quiet) say(view, pick('hugTxt', 3), 1.2); fx.sparkle(v3, 6, '#ffb3d1'); break;
    case 'boing': fx.dust(v3.clone().setY(e.y - 0.6), 4, '#ffffff', 1.2, 0.1); break;
    case 'cannon': fx.puff(v3, 26, '#d8d2c8', 4, 0.3); fx.confetti(v3, 25); shakeAll(0.35); break;
    case 'poof': fx.puff(v3, 12, '#ffffff', 2, 0.2); break;
    case 'checkpoint': fx.sparkle(v3, 24, '#fff2a8'); if (!quiet && !App.shot) toast(t('checkpoint'), 1600); break;
    case 'press': fx.sparkle(v3, 8, '#9cffc8'); break;
    case 'launch': fx.puff(v3, 16, '#e8d9b0', 3, 0.2); break;
    case 'lit': fx.confetti(v3, 120); break;
    case 'finish': if (!quiet) levelDone(Array.isArray(e.k) ? e.k : null); break;
  }
}
function viewOfSlot(slot) { const w = App.world; if (!w || slot == null) return null; const r = App.roster.find(x => x.slot === slot); if (r) return w.views.get(r.id) || null; const p = w.players.find(q => q.slot === slot); return p ? w.views.get(p.id) : null; }
function say(view, text, dur) { if (view && text && !App.shot) view.say(text, dur); }
function pick(key, n) { return t(key + Math.floor(Math.random() * n)); }
function dustCol() { const th = gfx.themeName; return th === 'dusk' ? '#b7a9c9' : th === 'sunset' ? '#e2b99a' : '#d9c8a8'; }
function grassCols() { const T = gfx.theme; return [T.grass, T.grass2, '#9bd46e']; }
function shake(slot, k) { const r = App.roster.find(x => x.slot === slot); const L = r && App.locals.find(l => l.id === r.id); if (L) L.shake = Math.max(L.shake || 0, k); }
function shakeAll(k) { for (const L of App.locals) L.shake = Math.max(L.shake || 0, k); }

/* ---------------- main loop ---------------- */
function frame(now) {
  requestAnimationFrame(frame); lastRaf = now;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  tick(now, dt, true);
}
// ticker keeps a hosted game running when the tab is hidden
let ticker = null;
function ensureTicker() {
  const need = App.mode === 'host';
  if (need && !ticker) { ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},33)'], { type: 'text/javascript' }))); ticker.onmessage = () => { const n = performance.now(); if (n - lastRaf > 150) { const dt = Math.min(0.1, (n - last) / 1000); last = n; tick(n, dt, false); } }; }
  else if (!need && ticker) { ticker.terminate(); ticker = null; }
}
function tick(now, dt, render) {
  if (App.freeze) { endFrame(); return; }
  ensureTicker();
  menuNav(dt);
  const w = App.world;
  if (w) {
    const simulate = App.mode !== 'client' && !(App.paused && App.screen === 'pause');
    gatherInput(dt);
    if (simulate) {
      App.acc += dt; let n = 0;
      while (App.acc >= DT && n < 6) {
        applyInputs();
        w.step(); App.stepN++; n++; App.acc -= DT;
        if (App.mode === 'host' && App.stepN % 2 === 0) sendSnapshot();
      }
      if (n >= 6) App.acc = 0;
      if (App.screen === 'game' || App.screen === 'pause') if (!App.done && !w.finished) App.levelTime += dt;
      if (render) w.render(App.acc / DT, dt);
    } else if (App.mode === 'client') {
      if (render) w.renderClient(now / 1000, dt);
      if (!App.done && !w.finished) App.levelTime += dt;
      clientSendInput(dt);
    } else if (render) w.render(1, dt);
    if (App.done) { App.doneT -= dt; if (App.doneT <= 0) { App.done = false; afterDone(); } }
    if (render) { updateFeet(w); updateCameras(dt); gfx.fx.update(dt); gfx.render(views(), now / 1000); }
  }
  endFrame();
  if (render) fpsTick(dt);
}
function fpsTick(dt) {
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 0.5) { fpsShow = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; const el = $('#fps'); el.style.display = settings.fps ? 'block' : 'none'; if (settings.fps) el.textContent = fpsShow + ' FPS · ' + gfx.quality; if (App.screen === 'game') autoQuality(fpsShow); }
}
function autoQuality(fps) {
  if (settings.quality !== 'auto') return;
  qT++; if (qT < 4) return; qSamples.push(fps); if (qSamples.length < 6) return;
  const avg = qSamples.reduce((a, b) => a + b, 0) / qSamples.length; qSamples = [];
  const cur = settings.autoQ;
  if (avg < 38 && cur !== 'low') { settings.autoQ = cur === 'high' ? 'medium' : 'low'; saveSettings(); applyQuality(); }
}

/* ---------------- input & cameras ---------------- */
function readMerged(dev, dt) {
  if (dev !== 'any') return readDevice(dev, dt, settings);
  const a = readDevice('km', dt, settings);
  for (const p of pads()) { const b = readDevice('gp' + p.index, dt, settings); a.mx += b.mx; a.my += b.my; a.lookX += b.lookX; a.lookY += b.lookY; a.jump = a.jump || b.jump; a.gl = a.gl || b.gl; a.gr = a.gr || b.gr; a.zoom += b.zoom; a.flop = a.flop || b.flop; a.shout = a.shout || b.shout; a.emote = a.emote || b.emote; break; }
  return a;
}
function gatherInput(dt) {
  const w = App.world; if (!w) return;
  const active = App.screen === 'game';
  for (const L of App.locals) {
    const o = active ? readMerged(L.dev, dt) : { mx: 0, my: 0, lookX: 0, lookY: 0, jump: false, gl: false, gr: false, zoom: 0, flop: false, shout: false, emote: 0 };
    L.yaw -= o.lookX; L.pitch = Math.max(-1.2, Math.min(1.1, L.pitch - o.lookY)); L.dist = Math.max(2.6, Math.min(9, L.dist + o.zoom * 0.5));
    const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), rx = -Math.cos(L.yaw), rz = Math.sin(L.yaw);
    let mx = fx * o.my + rx * o.mx, mz = fz * o.my + rz * o.mx; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    L.input = { mx, mz, yaw: L.yaw, pitch: L.pitch, jump: o.jump, gl: o.gl, gr: o.gr, flop: !!o.flop, shout: !!o.shout, emote: o.emote | 0 };
  }
}
function applyInputs() {
  const w = App.world;
  for (const p of w.players) {
    if (p.bot) { botThink(p, DT); continue; }
    const L = App.locals.find(l => l.id === p.id);
    if (L && L.input) Object.assign(p.input, L.input);
    else if (App.remoteIn[p.id]) Object.assign(p.input, App.remoteIn[p.id]);
    if (p.respawnYaw != null && L) { L.yaw = p.respawnYaw; p.respawnYaw = null; }
  }
}
const _t = new THREE.Vector3(), _d = new THREE.Vector3();
function updateCameras(dt) {
  const w = App.world;
  if (App.camOverride) { const o = App.camOverride, cam = App.locals[0] ? App.locals[0].cam : gfx.camera; cam.fov = o.fov || 55; cam.position.set(...o.p); cam.lookAt(...o.t); gfx.focusShadow(new THREE.Vector3(...o.t), o.span || 28); return; }
  if (App.mode === 'menu' || !App.locals.length) {
    const mc = App.menuCam || (App.menuCam = { a: 0 }); mc.a += dt * 0.05;
    const focusMe = App.screen === 'custom';
    const me = w.views.get(1);
    const cam = gfx.camera; cam.fov = 50;
    if (focusMe && me) { const p = me.root.position; _t.set(p.x, p.y + 0.4, p.z); const a = mc.a * 3; cam.position.lerp(new THREE.Vector3(p.x + Math.sin(a) * 1.0 + 1.6, p.y + 1.3, p.z + 4.2), Math.min(1, dt * 3)); cam.lookAt(_t.x - 0.9, _t.y, _t.z); }
    else { const r = 13.5; cam.position.lerp(new THREE.Vector3(Math.sin(mc.a) * r, 6.2 + Math.sin(mc.a * 0.7), Math.cos(mc.a) * r), Math.min(1, dt * 2)); cam.lookAt(-2.0 * Math.cos(mc.a), 1.2, 2.0 * Math.sin(mc.a)); }
    gfx.focusShadow(new THREE.Vector3(0, 0, 0), 16);
    setListener(cam.position, mc.a);
    return;
  }
  const many = App.locals.length > 1;
  let fsum = new THREE.Vector3(), fcount = 0;
  for (const L of App.locals) {
    const v = w.views.get(L.id); if (!v) continue;
    const p = v.root.position; fsum.add(p); fcount++;
    // smoothed follow target: soaks up the wobble, flop tumbling and landing bumps
    if (!L.tgt) L.tgt = p.clone(); const fl = v.flopBlend > 0;
    const kx = Math.min(1, dt * (fl ? 7 : 16)), ky = Math.min(1, dt * (fl ? 4 : 9));
    L.tgt.x += (p.x - L.tgt.x) * kx; L.tgt.z += (p.z - L.tgt.z) * kx; L.tgt.y += (p.y - L.tgt.y) * ky;
    if (L.tgt.distanceToSquared(p) > 36) L.tgt.copy(p);
    _t.set(L.tgt.x, L.tgt.y + 0.85, L.tgt.z);
    _d.set(Math.sin(L.yaw) * Math.cos(L.pitch), Math.sin(L.pitch), Math.cos(L.yaw) * Math.cos(L.pitch));
    // camera collision with static world
    let dist = L.dist;
    const ray = new w.RAY({ x: _t.x, y: _t.y, z: _t.z }, { x: -_d.x, y: -_d.y, z: -_d.z });
    const hit = w.pw.castRay(ray, dist + 0.3, true, w.QF.EXCLUDE_SENSORS, undefined, undefined, undefined, c => { const b = c.parent(); return b && b.isFixed(); });
    if (hit) dist = Math.max(0.6, Math.min(dist, (hit.timeOfImpact ?? hit.toi) - 0.3));
    L.cd += (dist - L.cd) * Math.min(1, dt * (dist < L.cd ? 18 : 3));
    L.cam.position.set(_t.x - _d.x * L.cd, _t.y - _d.y * L.cd, _t.z - _d.z * L.cd);
    L.cam.lookAt(_t);
    // speed kick + shake
    const pl = w.players.find(q => q.id === L.id), sp = pl ? pl.vel.length() : (w.ghosts.get(L.id)?.state?.vel?.length() || 0);
    L.fovK = (L.fovK || 0) + (Math.min(14, Math.max(0, sp - 8) * 1.4) - (L.fovK || 0)) * Math.min(1, dt * 3);
    L.cam.fov = settings.fov + L.fovK;
    if (L.shake > 0) { const k = L.shake * L.shake * 0.35, tt = performance.now() / 1000; L.cam.rotateX(Math.sin(tt * 61) * k * 0.08); L.cam.rotateY(Math.cos(tt * 53) * k * 0.08); L.cam.position.y += Math.sin(tt * 71) * k * 0.15; L.shake = Math.max(0, L.shake - dt * 1.6); }
  }
  gfx.flash = 0;
  if (fcount) { fsum.divideScalar(fcount); gfx.focusShadow(fsum, many ? 34 : 24); }
  updateGuide(dt);
  const L0 = App.locals[0]; setListener(L0.cam.position, L0.yaw);
}
function updateFeet(w) {
  let i = 0;
  for (const v of w.views.values()) { if (i >= 4) break; const p = v.root.position; FEET.value[i].set(p.x, p.y - 0.62, p.z, v.root.visible === false ? 0 : 1); i++; }
  for (; i < 4; i++) FEET.value[i].set(0, -999, 0, 0);
}
// "lost?" helper: after a while without reaching a new checkpoint, show the way to the next goal
const _g = new THREE.Vector3();
function keyEdgeH() { const k = keyEdge('KeyH') || App.guideToggle; App.guideToggle = false; return k; }
function updateGuide(dt) {
  const w = App.world, G = App.guide, el = $('#guide');
  if (!w || !G || App.mode === 'menu' || App.screen !== 'game' || App.done || w.finished) { if (el) el.hidden = true; if (App.arrow) App.arrow.visible = false; return; }
  if (w.cp !== G.cp) { G.cp = w.cp; G.t = 0; G.on = false; }
  G.t += dt; if (G.t > 75 && !G.on) { G.on = true; toast(t('lost'), 3200); }
  if (keyEdgeH()) G.on = !G.on;
  const goal = w.nextGoal(); const L = App.locals[0]; const v = L && w.views.get(L.id);
  if (!G.on || !goal || !v) { el.hidden = true; if (App.arrow) App.arrow.visible = false; return; }
  if (!App.arrow) { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: '#ffd04d', emissive: '#ff9f1a', emissiveIntensity: 0.8, roughness: 0.4 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 10), m); shaft.rotation.x = Math.PI / 2; shaft.position.z = -0.1; g.add(shaft);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 14), m); head.rotation.x = Math.PI / 2; head.position.z = 0.35; g.add(head); App.arrow = g; }
  if (App.arrow.parent !== gfx.scene) gfx.scene.add(App.arrow);
  const p = v.root.position; App.arrow.visible = true; App.arrow.position.set(p.x, p.y + 1.25 + Math.sin(performance.now() / 300) * 0.06, p.z);
  _g.set(goal.x, goal.y + 1, goal.z); App.arrow.lookAt(_g);
  const d = Math.round(Math.hypot(goal.x - p.x, goal.z - p.z)); el.textContent = '➜ ' + t('guide', { m: d }); el.hidden = false;
}
function views() {
  if (App.mode === 'menu' || !App.locals.length) return [{ camera: gfx.camera, x: 0, y: 0, w: 1, h: 1 }];
  const n = App.locals.length, wide = innerWidth / innerHeight > 1.15;
  if (n === 1) return [{ camera: App.locals[0].cam, x: 0, y: 0, w: 1, h: 1 }];
  if (n === 2) return wide ? [{ camera: App.locals[0].cam, x: 0, y: 0, w: 0.5, h: 1 }, { camera: App.locals[1].cam, x: 0.5, y: 0, w: 0.5, h: 1 }] : [{ camera: App.locals[0].cam, x: 0, y: 0.5, w: 1, h: 0.5 }, { camera: App.locals[1].cam, x: 0, y: 0, w: 1, h: 0.5 }];
  const q = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]];
  return App.locals.map((L, i) => ({ camera: L.cam, x: q[i][0], y: q[i][1], w: 0.5, h: 0.5 }));
}

/* ---------------- menu bots ---------------- */
function botThink(p, dt) {
  const ai = p.ai || (p.ai = { t: 0, tx: 0, tz: 0, grab: 0, idle: false });
  ai.t -= dt; ai.grab -= dt;
  if (ai.t <= 0) { ai.t = 1.5 + Math.random() * 3; const a = Math.random() * 6.28, r = Math.random() * 4.2; ai.tx = Math.cos(a) * r; ai.tz = Math.sin(a) * r * 0.8; ai.idle = Math.random() < 0.35; if (Math.random() < 0.25) ai.grab = 0.8 + Math.random() * 1.5; }
  const pp = p.cur.p, dx = ai.tx - pp.x, dz = ai.tz - pp.z, d = Math.hypot(dx, dz);
  const go = !ai.idle && d > 0.6;
  p.input.mx = go ? dx / d * 0.6 : 0; p.input.mz = go ? dz / d * 0.6 : 0;
  p.input.jump = Math.random() < dt * 0.35; p.input.gl = p.input.gr = ai.grab > 0; p.input.pitch = ai.grab > 0 ? 0.6 : -0.3;
  p.input.emote = ai.idle && Math.random() < dt * 0.25 ? 1 + Math.floor(Math.random() * 3) : (p.emote ? p.input.emote : 0); p.input.flop = Math.random() < dt * 0.04;
  if (go) p.input.yaw = Math.atan2(dx, dz);
  if (Math.hypot(pp.x, pp.z) > 6.2) { p.input.mx = -pp.x / 6; p.input.mz = -pp.z / 6; }
}

/* ---------------- networking ---------------- */
function broadcast(m) { for (const c of App.conns.values()) c.send(m); }
function sendSnapshot() {
  if (!App.conns.size || !App.world) { App.netEv = []; return; }
  const full = App.forceFull || App.stepN % 90 === 0; App.forceFull = false;
  const s = App.world.snapshot(full); s.ev = App.netEv; s.lt = Math.round(App.levelTime * 10) / 10; App.netEv = [];
  broadcast(s);
}
function freeSlot() { for (let s = 0; s < MAXP; s++) if (!App.roster.some(r => r.slot === s)) return s; return -1; }
function freeColor(c) { if (c && !App.roster.some(r => r.color === c)) return c; return COLORS.find(x => !App.roster.some(r => r.color === x)) || c; }
async function hostRoom(retry) {
  leaveNet();
  App.mode = 'host'; App.code = genCode(); App.conns = new Map(); App.nextId = 2; App.remoteIn = {};
  App.roster = [{ id: 1, name: myName(), color: profile.color, hat: profile.hat, slot: 0, kind: 'local', dev: 'any' }];
  App.screen = 'connecting'; connectingScreen();
  try {
    App.net = await NET.host(App.code, {
      ready: () => { App.screen = 'lobby'; lobbyScreen(); },
      error: type => { if (type === 'unavailable-id' && !retry) hostRoom(true); else if (App.mode === 'host' && App.screen === 'connecting') { leaveNet(); onlineScreen(t('netErr')); } },
      conn: conn => {
        conn.onmsg = m => hostMsg(conn, m);
        conn.onclose = () => {
          App.conns.delete(conn.id);
          const r = App.roster.find(x => x.conn === conn);
          if (r) { App.roster = App.roster.filter(x => x !== r); if (App.world && App.level >= 0) App.world.removePlayer(r.id); delete App.remoteIn[r.id]; toast(t('left', { name: r.name }), 2500); syncLobby(); broadcast({ t: 'ro', roster: rosterPublic() }); }
        };
      }
    });
  } catch (e) { leaveNet(); onlineScreen(t('netErr')); }
}
function hostMsg(conn, m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'hello') {
    if (App.roster.length >= MAXP) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); return; }
    const id = App.nextId++, slot = freeSlot();
    const name = String(m.name || '').trim().slice(0, 14) || t('player', { n: slot + 1 });
    const hat = HATS.includes(m.hat) ? m.hat : 'none';
    const color = freeColor(/^#[0-9a-f]{6}$/i.test(m.color || '') ? m.color : null);
    const r = { id, name, color, hat, slot, kind: 'remote', conn }; App.roster.push(r); App.conns.set(conn.id, conn);
    conn.send({ t: 'welcome', id, code: App.code });
    toast(t('joined', { name }), 2500); sfx('join');
    syncLobby();
    if (App.world && App.level >= 0) {
      App.world.addPlayer(slot, { id, name, color, hat, showName: true });
      for (const v of App.world.views.values()) if (!v.label) { /* labels appear once there are multiple players */ }
      conn.send({ t: 'lv', n: App.level, roster: rosterPublic() }); broadcast({ t: 'ro', roster: rosterPublic() }); App.forceFull = true;
    }
  } else if (m.t === 'in') {
    const r = App.roster.find(x => x.conn === conn); if (!r) return;
    const f = v => (typeof v === 'number' && isFinite(v) ? v : 0);
    let mx = f(m.mx), mz = f(m.mz); const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    App.remoteIn[r.id] = { mx, mz, yaw: f(m.yaw), pitch: Math.max(-1.3, Math.min(1.35, f(m.pitch))), jump: !!m.j, gl: !!m.gl, gr: !!m.gr, flop: !!m.fl, shout: !!m.sh, emote: Math.max(0, Math.min(3, f(m.em) | 0)) };
  } else if (m.t === 'resp') {
    const r = App.roster.find(x => x.conn === conn); const p = r && App.world && App.world.players.find(q => q.id === r.id); if (p) App.world.respawnPlayer(p);
  }
}
function syncLobby() { broadcast({ t: 'lobby', roster: rosterPublic(), level: App.lobbyLevel || 0 }); if (App.screen === 'lobby') lobbyScreen(); }
async function joinRoom(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (code.length !== 5) { onlineScreen(t('notFound')); return; }
  leaveNet();
  App.mode = 'client'; App.code = code; App.roster = []; App.myId = null;
  App.screen = 'connecting'; connectingScreen();
  try {
    App.net = await NET.join(code, {
      open: conn => {
        App.hostConn = conn;
        conn.onmsg = m => clientMsg(m);
        conn.onclose = () => { if (App.mode === 'client') { toast(t('hostLeft'), 3000); goMenu(); } };
        conn.send({ t: 'hello', name: netName(), color: profile.color, hat: profile.hat });
      },
      error: type => { if (App.mode !== 'client') return; leaveNet(); App.mode = 'menu'; onlineScreen(type === 'peer-unavailable' ? t('notFound') : t('netErr')); }
    });
  } catch (e) { leaveNet(); onlineScreen(t('netErr')); }
}
function clientMsg(m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'welcome') App.myId = m.id;
  else if (m.t === 'lobby') { App.roster = m.roster.map(r => ({ ...r, kind: r.id === App.myId ? 'local' : 'remote', dev: 'any' })); App.lobbyLevel = m.level; if (App.screen === 'connecting' || App.screen === 'lobby') { App.screen = 'lobby'; lobbyScreen(); } }
  else if (m.t === 'lv') clientStartLevel(m.n, m.roster.map(r => ({ ...r, dev: 'any' })));
  else if (m.t === 'ro' && App.world && App.level >= 0) { App.roster = m.roster.map(r => ({ ...r, kind: r.id === App.myId ? 'local' : 'remote', dev: 'any' })); const ids = new Set(m.roster.map(r => r.id)); for (const id of [...App.world.views.keys()]) if (!ids.has(id)) App.world.removePlayer(id); for (const r of m.roster) App.world.addView({ ...r, showName: true }); }
  else if (m.t === 's' && App.world && App.level >= 0) { App.world.applySnapshot(m, performance.now() / 1000); if (m.ev) for (const e of m.ev) playEvent(e); if (typeof m.lt === 'number' && Math.abs(m.lt - App.levelTime) > 1) App.levelTime = m.lt; }
  else if (m.t === 'menu') { App.level = -1; App.locals = []; makeWorld(MENU_LEVEL, true); App.screen = 'lobby'; showTouch(false); $('#chip').hidden = true; exitLock(); lobbyScreen(); }
  else if (m.t === 'full') { leaveNet(); App.mode = 'menu'; onlineScreen(t('full')); }
}
function clientSendInput(dt) {
  const L = App.locals[0]; if (!L || !L.input || !App.hostConn) return;
  App.sendT -= dt; const i = L.input;
  const msg = { t: 'in', mx: Math.round(i.mx * 100) / 100, mz: Math.round(i.mz * 100) / 100, yaw: Math.round(i.yaw * 1000) / 1000, pitch: Math.round(i.pitch * 1000) / 1000, j: i.jump ? 1 : 0, gl: i.gl ? 1 : 0, gr: i.gr ? 1 : 0, fl: i.flop ? 1 : 0, sh: i.shout ? 1 : 0, em: i.emote | 0 };
  const key = msg.mx + ',' + msg.mz + ',' + msg.j + msg.gl + msg.gr + msg.fl + msg.sh + msg.em + ',' + Math.round(i.yaw * 50) + ',' + Math.round(i.pitch * 50);
  if (App.sendT <= 0 || key !== App.lastSent) { App.hostConn.send(msg); App.lastSent = key; App.sendT = 0.1; }
}
function leaveNet() {
  if (App.net) { try { App.net.close(); } catch (e) {} }
  App.net = null; App.conns = new Map(); App.hostConn = null; App.remoteIn = {};
}
function copyInvite() {
  const url = location.origin + location.pathname + '?join=' + App.code;
  const done = () => toast(t('copied'), 1400);
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => toast(url, 4000)); else toast(url, 4000);
}

/* ---------------- UI helpers ---------------- */
function panel(html, o = {}) { ui.className = o.left ? 'left' : ''; if (o.dim !== false) ui.classList.add('dim'); ui.innerHTML = `<div class="panel${o.wide ? ' wide' : ''}">${html}</div>`; ui.hidden = false; const f = ui.querySelector('[data-focus]') || ui.querySelector('.btn'); if (f && !matchMedia('(pointer:coarse)').matches) f.focus({ preventScroll: true }); }
function hideUI() { ui.innerHTML = ''; ui.className = ''; }
function on(sel, fn) { ui.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => { audioInit(); sfx('click'); fn(e, el); })); }
let toastT = 0;
function toast(msg, ms) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, ms || 2000); }
const btn = (id, label, cls = '', attr = '') => `<button class="btn ${cls}" id="${id}" ${attr}>${label}</button>`;

/* ---------------- screens ---------------- */
function menuScreen() {
  App.screen = 'menu'; App.mode = 'menu';
  const canCont = progress.last > 0 || progress.unlocked > 1;
  panel(`<h1 class="logo">${'Paytak'.split('').map(c => `<span>${c}</span>`).join('')}</h1><div class="tag">${esc(t('tag'))}</div>
    ${canCont ? btn('bCont', '▶ ' + esc(t('cont')) + ' · ' + esc(t('lv_' + LEVELS[Math.min(progress.last, LEVELS.length - 1)].id)), 'primary', 'data-focus') : btn('bPlay', '▶ ' + esc(t('play')), 'primary', 'data-focus')}
    ${canCont ? btn('bPlay', esc(t('levels'))) : ''}
    <div class="row">${btn('bOnline', '🌐 ' + esc(t('online')), 'blue')}${btn('bLocal', '🎮 ' + esc(t('local')), 'green')}</div>
    <div class="row">${btn('bCustom', '🎨 ' + esc(t('customize')))}${btn('bSet', '⚙️ ' + esc(t('settings')))}</div>
    <div class="row">${btn('bHow', '❔ ' + esc(t('how')))}${btn('bAbout', 'ℹ️ ' + esc(t('about')))}</div>
    ${window.pkDesktop ? btn('bQuit', esc(t('quit'))) : ''}
    <div class="small">${esc(t('free'))} · © 2026 Miava</div>`, { left: true, dim: false });
  on('#bCont', () => { App.mode = 'solo'; App.roster = [{ id: 1, name: myName(), color: profile.color, hat: profile.hat, slot: 0, kind: 'local', dev: 'any' }]; startLevel(Math.min(progress.last, progress.unlocked - 1)); });
  on('#bPlay', () => levelsScreen('solo'));
  on('#bOnline', () => onlineScreen());
  on('#bLocal', () => localLobby());
  on('#bCustom', () => customScreen());
  on('#bSet', () => settingsScreen(menuScreen));
  on('#bHow', () => howScreen(menuScreen));
  on('#bAbout', () => aboutScreen());
  on('#bQuit', () => window.pkDesktop && window.pkDesktop.quit());
}
function levelsScreen(mode) {
  App.screen = 'levels';
  const unlocked = mode === 'solo' ? progress.unlocked : Math.max(progress.unlocked, 1);
  panel(`<h2>${esc(t('levels'))}</h2><div class="levels">${LEVELS.map((L, i) => {
    const best = progress.best[L.id]; const lock = i >= unlocked && !L.free;
    return `<button class="lv${lock ? ' locked' : ''}" data-i="${i}" style="background:${LV_COLORS[i % LV_COLORS.length]}">${L.free ? `<span class="new">${esc(t('newTag'))}</span>` : ''}<b>${L.free ? '★' : i + 1}</b>${esc(t('lv_' + L.id))}<small>${best ? esc(t('best', { t: fmtTime(best) })) : '&nbsp;'}</small></button>`;
  }).join('')}</div>${btn('bBack', esc(t('back')))}`, { wide: true });
  on('.lv', (e, el) => {
    const n = +el.dataset.i;
    if (mode === 'solo') { App.mode = 'solo'; App.roster = [{ id: 1, name: myName(), color: profile.color, hat: profile.hat, slot: 0, kind: 'local', dev: 'any' }]; startLevel(n); }
    else if (mode === 'local') { startLevel(n); }
    else if (mode === 'host') { App.lobbyLevel = n; startLevel(n); }
  });
  on('#bBack', () => { if (mode === 'local') localLobby(true); else if (mode === 'host') { if (App.level >= 0) openPause(); else lobbyScreen(); } else menuScreen(); });
}
function onlineScreen(err) {
  App.screen = 'online'; if (App.mode !== 'menu') { leaveNet(); App.mode = 'menu'; }
  panel(`<h2>🌐 ${esc(t('online'))}</h2>${err ? `<div class="small" style="color:#d9443a;font-weight:800;margin:0 0 8px">${esc(err)}</div>` : ''}
    ${btn('bHost', '✨ ' + esc(t('host')), 'primary', 'data-focus')}
    <h3>${esc(t('join'))}</h3><input class="codein" id="code" maxlength="5" placeholder="${esc(t('code'))}" autocomplete="off" spellcheck="false">
    ${btn('bJoin', esc(t('join')), 'blue')}${btn('bBack', esc(t('back')))}`);
  const inp = $('#code'); inp.addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(inp.value); e.stopPropagation(); });
  on('#bHost', () => hostRoom()); on('#bJoin', () => joinRoom(inp.value)); on('#bBack', () => goMenu());
}
function connectingScreen() { panel(`<h2>${esc(t('connecting'))}</h2><div class="code">${esc(App.code)}</div>${btn('bBack', esc(t('back')))}`); on('#bBack', () => goMenu()); }
function plist() {
  return `<div class="plist">${App.roster.map(r => `<div class="pl"><span class="dot" style="background:${r.color}"></span>${HAT_ICON[r.hat] || ''} ${esc(r.name)}${(r.id === App.myId || (App.mode !== 'client' && r.kind === 'local')) ? ` <span class="dev">(${esc(t('you'))})</span>` : ''}${App.mode === 'local' ? `<span class="dev">${esc(r.dev === 'km' ? t('kbm') : t('gamepad', { n: (+String(r.dev).slice(2)) + 1 }))}</span>` : ''}</div>`).join('')}</div>`;
}
function lobbyScreen() {
  App.screen = 'lobby';
  const host = App.mode === 'host';
  panel(`<h2>${esc(t('room'))}</h2><div class="small" style="margin:0">${esc(t('shareCode'))}</div><div class="code">${esc(App.code)}</div>
    ${btn('bCopy', '🔗 ' + esc(t('copyLink')))}
    <h3>${esc(t('players'))} · ${App.roster.length}/${MAXP}</h3>${plist()}
    ${host ? btn('bStart', '▶ ' + esc(t('chooseLevel')), 'primary', 'data-focus') : `<div class="small">${esc(t('waitHost'))}</div>`}
    ${btn('bBack', esc(t('back')))}`);
  on('#bCopy', () => copyInvite()); on('#bStart', () => levelsScreen('host')); on('#bBack', () => goMenu());
}
function localLobby(keep) {
  App.screen = 'llobby'; App.mode = 'local';
  if (!keep || !App.roster.length) App.roster = [{ id: 1, name: myName(), color: profile.color, hat: profile.hat, slot: 0, kind: 'local', dev: 'km' }];
  panel(`<h2>🎮 ${esc(t('local'))}</h2><div class="small" style="margin:0 0 6px">${esc(t('localJoin'))}</div>
    <h3>${esc(t('players'))} · ${App.roster.length}/${MAXP}</h3>${plist()}
    ${btn('bStart', '▶ ' + esc(t('chooseLevel')), 'primary', 'data-focus')}${btn('bBack', esc(t('back')))}`);
  on('#bStart', () => levelsScreen('local')); on('#bBack', () => goMenu());
}
function localJoinPad(i) {
  const dev = 'gp' + i; if (App.roster.some(r => r.dev === dev)) return;
  if (App.roster.length >= MAXP) return;
  const slot = freeSlot(), n = App.roster.length + 1;
  App.roster.push({ id: 10 + i, name: t('player', { n }), color: COLORS[(COLORS.indexOf(profile.color) + n * 3) % COLORS.length] === profile.color ? COLORS[n] : COLORS[(COLORS.indexOf(profile.color) + n * 3) % COLORS.length], hat: HATS[(n * 2) % HATS.length], slot, kind: 'local', dev });
  sfx('join'); localLobby(true);
}
function customScreen() {
  App.screen = 'custom';
  panel(`<h2>🎨 ${esc(t('customize'))}</h2>
    <div class="field">${esc(t('name'))}<input type="text" id="pname" maxlength="14" value="${esc(profile.name)}" placeholder="${esc(t('player', { n: 1 }))}"></div>
    <div class="field">${esc(t('color'))}<div class="swatches">${COLORS.map(c => `<button class="sw${c === profile.color ? ' sel' : ''}" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div></div>
    <div class="field">${esc(t('hat'))}<div class="hats">${HATS.map(h => `<button class="hat${h === profile.hat ? ' sel' : ''}" data-h="${h}">${HAT_ICON[h]}</button>`).join('')}</div></div>
    ${btn('bBack', esc(t('back')), 'primary')}`, { left: true, dim: false });
  const inp = $('#pname'); inp.addEventListener('input', () => { profile.name = inp.value.slice(0, 14); saveProfile(); }); inp.addEventListener('keydown', e => e.stopPropagation());
  const me = App.world && App.world.views.get(1);
  on('.sw', (e, el) => { profile.color = el.dataset.c; saveProfile(); if (me) me.setColor(profile.color); ui.querySelectorAll('.sw').forEach(s => s.classList.toggle('sel', s === el)); });
  on('.hat', (e, el) => { profile.hat = el.dataset.h; saveProfile(); if (me) me.setHat(profile.hat); ui.querySelectorAll('.hat').forEach(s => s.classList.toggle('sel', s === el)); });
  on('#bBack', () => menuScreen());
}
function settingsScreen(back) {
  App.screen = App.screen === 'pause' ? 'pause' : 'settings';
  const tg = (id, on) => `<button class="toggle${on ? ' on' : ''}" id="${id}" aria-pressed="${on}"></button>`;
  panel(`<h2>⚙️ ${esc(t('settings'))}</h2>
    <div class="field">${esc(t('language'))}<select id="sLang">${Object.keys(LANGS).map(k => `<option value="${k}"${k === lang ? ' selected' : ''}>${LANGS[k]._name}</option>`).join('')}</select></div>
    <div class="field">${esc(t('quality'))}<select id="sQ">${['auto', 'low', 'medium', 'high'].map(q => `<option value="${q}"${q === settings.quality ? ' selected' : ''}>${esc(t({ auto: 'qAuto', low: 'qLow', medium: 'qMed', high: 'qHigh' }[q]))}</option>`).join('')}</select></div>
    <div class="field">${esc(t('sens'))}<input type="range" id="sSens" min="0.3" max="2.5" step="0.05" value="${settings.sens}"></div>
    <div class="field">${esc(t('fov'))}<input type="range" id="sFov" min="55" max="95" step="1" value="${settings.fov}"></div>
    <div class="field">${esc(t('invert'))}${tg('sInv', settings.invertY)}</div>
    <div class="field">${esc(t('sound'))}<input type="range" id="sSfx" min="0" max="1" step="0.05" value="${settings.sfx}"></div>
    <div class="field">${esc(t('music'))}<input type="range" id="sMus" min="0" max="1" step="0.05" value="${settings.music}"></div>
    <div class="field">${esc(t('fps'))}${tg('sFps', settings.fps)}</div>
    <div class="field">${esc(t('fullscreen'))}${tg('sFull', !!document.fullscreenElement)}</div>
    ${btn('bBack', esc(t('back')), 'primary')}`);
  $('#sLang').addEventListener('change', e => { lang = e.target.value; store.set('lang', lang); document.documentElement.lang = lang; if (App.world) App.world.refreshSigns(); settingsScreen(back); });
  $('#sQ').addEventListener('change', e => { settings.quality = e.target.value; if (settings.quality === 'auto') settings.autoQ = 'high'; saveSettings(); applyQuality(); });
  $('#sSens').addEventListener('input', e => { settings.sens = +e.target.value; saveSettings(); });
  $('#sFov').addEventListener('input', e => { settings.fov = +e.target.value; saveSettings(); });
  $('#sSfx').addEventListener('input', e => { settings.sfx = +e.target.value; saveSettings(); setVolumes(settings.sfx, settings.music); });
  $('#sSfx').addEventListener('change', () => sfx('jump', null));
  $('#sMus').addEventListener('input', e => { settings.music = +e.target.value; saveSettings(); setVolumes(settings.sfx, settings.music); });
  on('#sInv', (e, el) => { settings.invertY = !settings.invertY; saveSettings(); el.classList.toggle('on', settings.invertY); });
  on('#sFps', (e, el) => { settings.fps = !settings.fps; saveSettings(); el.classList.toggle('on', settings.fps); });
  on('#sFull', (e, el) => { if (window.pkDesktop) { window.pkDesktop.toggleFullscreen(); el.classList.toggle('on'); return; } if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); setTimeout(() => el.classList.toggle('on', !!document.fullscreenElement), 300); });
  on('#bBack', () => back());
}
function howScreen(back) {
  App.screen = App.screen === 'pause' ? 'pause' : 'how';
  panel(`<h2>❔ ${esc(t('how'))}</h2><div class="keys">
    <kbd>W A S D</kbd><span>${esc(t('h_move'))}</span><kbd>🖱️</kbd><span>${esc(t('h_look'))}</span><kbd>Space</kbd><span>${esc(t('h_jump'))}</span>
    <kbd>🖱️ L · Q</kbd><span>${esc(t('h_grabL'))}</span><kbd>🖱️ R · E</kbd><span>${esc(t('h_grabR'))}</span><kbd>🖱️ ⇕</kbd><span>${esc(t('h_zoom'))}</span><kbd>Esc</kbd><span>${esc(t('h_pause'))}</span>
    <kbd>F</kbd><span>${esc(t('h_flop'))}</span><kbd>T</kbd><span>${esc(t('h_shout'))}</span><kbd>1 · 2 · 3</kbd><span>${esc(t('h_emote'))}</span><kbd>H</kbd><span>${esc(t('h_guide'))}</span>
    <kbd>🎮 L · R</kbd><span>${esc(t('h_move'))} · ${esc(t('h_look'))}</span><kbd>🎮 A</kbd><span>${esc(t('h_jump'))}</span><kbd>🎮 LT · RT</kbd><span>${esc(t('h_grabL'))} · ${esc(t('h_grabR'))}</span>
    <kbd>🎮 B · X</kbd><span>${esc(t('h_flop'))} · ${esc(t('h_shout'))}</span><kbd>🎮 ◀ Y ▶</kbd><span>${esc(t('h_emote'))}</span>
  </div><p class="small" style="text-align:left">🧗 ${esc(t('h_climb'))}<br>💡 ${esc(t('h_tip'))}</p>${btn('bBack', esc(t('back')), 'primary')}`);
  on('#bBack', () => back());
}
function aboutScreen() {
  App.screen = 'about';
  panel(`<h1 class="logo" style="font-size:64px">Paytak</h1><p style="line-height:1.55;font-weight:600">${esc(t('aboutText'))}</p>
    <div class="small">v${VERSION} · ${esc(t('free'))}<br>© 2026 Miava · <a href="privacy.html" target="_blank" rel="noopener">${esc(t('privacy'))}</a></div>${btn('bBack', esc(t('back')), 'primary')}`);
  on('#bBack', () => menuScreen());
}
function openPause() {
  if (App.screen !== 'game') return;
  App.screen = 'pause'; App.paused = App.mode === 'solo' || App.mode === 'local'; exitLock();
  const host = App.mode === 'host', canLevel = App.mode !== 'client';
  panel(`<h2>⏸ ${esc(t('paused'))}</h2>${host ? `<div class="code" style="font-size:30px">${esc(App.code)}</div>${btn('bCopy', '🔗 ' + esc(t('copyLink')))}` : ''}
    ${btn('bRes', '▶ ' + esc(t('resume')), 'primary', 'data-focus')}${btn('bResp', '🚩 ' + esc(t('respawn')))}
    ${canLevel ? btn('bRestart', '↻ ' + esc(t('restart'))) + btn('bLevels', esc(t('levels'))) : ''}
    <div class="row">${btn('bSet', '⚙️ ' + esc(t('settings')))}${btn('bHow', '❔ ' + esc(t('how')))}</div>${btn('bLeave', esc(t('leave')))}`);
  on('#bRes', () => resume());
  on('#bResp', () => { if (App.mode === 'client') App.hostConn && App.hostConn.send({ t: 'resp' }); else for (const L of App.locals) { const p = App.world.players.find(q => q.id === L.id); if (p) App.world.respawnPlayer(p); } resume(); });
  on('#bRestart', () => startLevel(App.level));
  on('#bLevels', () => levelsScreen(App.mode === 'host' ? 'host' : App.mode === 'local' ? 'local' : 'solo'));
  on('#bSet', () => settingsScreen(() => { App.screen = 'game'; openPause(); }));
  on('#bHow', () => howScreen(() => { App.screen = 'game'; openPause(); }));
  on('#bCopy', () => copyInvite());
  on('#bLeave', () => { if (App.mode === 'host') { broadcast({ t: 'menu' }); } goMenu(); });
}
function resume() { App.screen = 'game'; App.paused = false; hideUI(); if (App.locals.some(l => l.dev === 'km' || l.dev === 'any') && !touch.on) requestLock(); }
function finaleScreen() {
  App.screen = 'finale'; exitLock();
  panel(`<h1 class="logo" style="font-size:56px">🎉</h1><h2 style="text-align:center">${esc(t('finale'))}</h2><p class="tag">${esc(t('thanks'))} — ${esc(t('credits'))}</p>
    ${App.mode !== 'client' ? btn('bLevels', esc(t('levels')), 'primary', 'data-focus') : ''}${btn('bMenu', esc(t('menu')))}`);
  on('#bLevels', () => levelsScreen(App.mode === 'host' ? 'host' : App.mode === 'local' ? 'local' : 'solo'));
  on('#bMenu', () => { if (App.mode === 'host') broadcast({ t: 'menu' }); goMenu(); });
}

/* ---------------- keyboard + gamepad menu navigation ---------------- */
function onKey(e) {
  if (e.code === 'Escape') {
    if (App.screen === 'game') { openPause(); e.preventDefault(); }
    else if (App.screen === 'pause') { resume(); e.preventDefault(); }
    else { const b = ui.querySelector('#bBack'); if (b && e.target.tagName !== 'INPUT') b.click(); }
  }
  if (e.code === 'F11' && window.pkDesktop) { e.preventDefault(); window.pkDesktop.toggleFullscreen(); }
}
let navRep = 0;
function focusables() { return [...ui.querySelectorAll('button:not([disabled]), select, input, .lv:not(.locked)')].filter(el => el.offsetParent !== null); }
function moveFocus(d) { const f = focusables(); if (!f.length) return; let i = f.indexOf(document.activeElement); i = i < 0 ? 0 : (i + d + f.length) % f.length; f[i].focus(); }
function menuNav(dt) {
  const edges = padAnyEdge();
  for (const [pi, b] of edges) {
    audioInit();
    if (App.screen === 'game') { if (b === 9) openPause(); if (b === 8) App.guideToggle = true; continue; }
    if (App.screen === 'llobby') {
      if (b === 0 && !App.roster.some(r => r.dev === 'gp' + pi)) { localJoinPad(pi); continue; }
      if (b === 1 && App.roster.some(r => r.dev === 'gp' + pi)) { App.roster = App.roster.filter(r => r.dev !== 'gp' + pi); localLobby(true); continue; }
      if (b === 9) { levelsScreen('local'); continue; }
    }
    if (App.screen === 'pause' && b === 9) { resume(); continue; }
    if (b === 12 || b === 14) moveFocus(-1); else if (b === 13 || b === 15) moveFocus(1);
    else if (b === 0) { const a = document.activeElement; if (a && ui.contains(a)) a.click(); else moveFocus(0); }
    else if (b === 1) { const bk = ui.querySelector('#bBack') || (App.screen === 'pause' ? ui.querySelector('#bRes') : null); if (bk) bk.click(); }
  }
  // left stick navigation with repeat
  navRep -= dt;
  if (App.screen !== 'game' && navRep <= 0) for (const p of pads()) { const y = p.axes[1] || 0, x = p.axes[0] || 0; if (Math.abs(y) > 0.6 || Math.abs(x) > 0.6) { moveFocus((Math.abs(y) > Math.abs(x) ? y : x) > 0 ? 1 : -1); navRep = 0.22; break; } }
}

/* ---------------- store screenshots ---------------- */
function shotSetup(lv, bots) {
  App.shot = true; App.freeze = true; App.mode = 'solo';
  App.roster = [{ id: 1, name: myName(), color: '#ff8a5b', hat: 'crown', slot: 0, kind: 'local', dev: 'any' }];
  startLevel(lv); exitLock();
  const w = App.world; const ps = [w.players[0]];
  bots.forEach((b, i) => { const id = 2 + i; App.roster.push({ id, name: '', color: b[0], hat: b[1], slot: i + 1, kind: 'bot' }); const p = w.addPlayer(i + 1, { id, name: '', color: b[0], hat: b[1] }); ps.push(p); });
  $('#title').classList.remove('show'); $('#chip').hidden = true; showTouch(false); $('#toast').hidden = true; hideUI();
  return { w, ps };
}
const BOTS = [['#4f9dff', 'cap'], ['#ffd04d', 'party'], ['#3fcf86', 'flower']];
function face(p, x, z) { const a = Math.atan2(x - p.cur.p.x, z - p.cur.p.z); p.facing = a; p.input.yaw = a; }
function hold(ps, n, w) { for (let i = 0; i < n; i++) w.step(); }
function shot(name) {
  try {
    if (name === 'menu') { App.shot = false; App.freeze = false; goMenu(); return true; }
    if (name === 'meadow') {
      const { w, ps } = shotSetup(0, BOTS); const cam = [5.2, 2.2, 1.6];
      const spots = [[0.5, 3.6], [1.5, 5.2], [-0.8, 4.6], [2.6, 6.2]];
      ps.forEach((p, i) => { p.teleport(spots[i][0], 1.0, spots[i][1]); });
      hold(ps, 40, w); ps.forEach(p => face(p, cam[0], cam[2])); ps[3].cheer = 5;
      hold(ps, 20, w); ps[1].body.setLinvel({ x: 0, y: 6.5, z: 0 }, true); hold(ps, 9, w);
      App.camOverride = { p: cam, t: [-0.6, 1.5, 9.5], fov: 55 };
    } else if (name === 'windmill') {
      const { w, ps } = shotSetup(1, BOTS);
      const p = ps[0]; p.teleport(2.0, 0.9, 24.25);
      ps[1].teleport(-3, 0.9, 19); ps[2].teleport(3.5, 0.9, 18.4); ps[3].teleport(-1.2, 0.9, 17.2);
      let k = 0; while (k++ < 1200) { p.input.pitch = 1.3; p.input.gl = p.input.gr = true; w.step(); if (p.grab.some(g => g) && p.cur.p.y > 9.5 && p.cur.p.x > 0) break; }
      [1, 2, 3].forEach(i => { face(ps[i], 0, 24); ps[i].cheer = 5; });
      hold(ps, 4, w);
      App.camOverride = { p: [7.2, 4.6, 14.2], t: [0.6, 6.6, 23.5], fov: 55, span: 30 };
    } else if (name === 'castle') {
      const { w, ps } = shotSetup(2, BOTS);
      const p = ps[0]; p.teleport(0, 1.1, 39.0); ps[1].teleport(3.4, 0.9, 37.6); ps[2].teleport(-3, 0.9, 36.5); ps[3].teleport(-1.5, 0.9, 35.2);
      hold(ps, 30, w); [1, 2, 3].forEach(i => face(ps[i], 0, 50));
      const cat = w.devices.find(d => d.kind === 'catapult'); let k = 0; while (cat.st !== 'fire' && k++ < 400) w.step();
      hold(ps, 26, w); ps[2].cheer = 5; ps[3].cheer = 5;
      App.camOverride = { p: [9.5, 4.2, 43.5], t: [0, 5.6, 50.5], fov: 58, span: 34 };
    } else if (name === 'lighthouse') {
      const { w, ps } = shotSetup(3, BOTS);
      const pts = [[1.2, 18.4, 90.6], [-1.4, 18.4, 90.8], [2.6, 18.4, 92.4], [-2.6, 18.4, 92.0]];
      ps.forEach((p, i) => p.teleport(...pts[i])); hold(ps, 30, w);
      w.sparkObj.body.setTranslation({ x: 0, y: 19.0, z: 93 }, true); w.sparkObj.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      hold(ps, 90, w); ps.forEach(p => { face(p, 6, 80); p.cheer = 9; });
      hold(ps, 20, w);
      for (let i = 0; i < 6; i++) gfx.fx.confetti({ x: (Math.random() - 0.5) * 24, y: 22 + Math.random() * 6, z: 93 + (Math.random() - 0.5) * 20 }, 50);
      for (let i = 0; i < 30; i++) gfx.fx.update(1 / 60);
      for (let i = 0; i < 4; i++) w.visuals(1);
      App.camOverride = { p: [8.5, 19.6, 81.5], t: [0, 18.6, 92.5], fov: 55, span: 22 };
    } else if (name === 'coop') {
      const { w, ps } = shotSetup(2, BOTS);
      ps[0].teleport(-7.5, 1.0, 22); ps[1].teleport(7.5, 1.0, 22); ps[2].teleport(-1.3, 1.0, 26.8); ps[3].teleport(1.4, 1.0, 27.4);
      const bar = w.sync.filter(o => o.body.isDynamic() && o.body.mass() > 15 && o.body.mass() < 30); bar[0].body.setTranslation({ x: -3.6, y: 1.0, z: 24.6 }, true);
      hold(ps, 200, w); ps[0].input.yaw = ps[0].facing = 0.6; ps[1].input.yaw = ps[1].facing = -0.6; face(ps[2], 0, 33); face(ps[3], 0, 33); ps[0].cheer = 5; ps[1].cheer = 5; hold(ps, 15, w);
      App.camOverride = { p: [0.5, 4.8, 13.2], t: [0, 2.0, 29], fov: 58, span: 26 };
    } else if (name === 'park') {
      const { w, ps } = shotSetup(4, BOTS);
      ps[0].teleport(-4.6, 1.6, -2.6); ps[1].teleport(-1.6, 0.9, -0.2); ps[2].teleport(1.2, 0.9, -1.0); ps[3].teleport(0.0, 0.9, 1.4);
      hold(ps, 30, w); [1, 2, 3].forEach(i => face(ps[i], 1.5, -9));
      ps[1].input.emote = 2; ps[2].input.emote = 3; hold(ps, 3, w); ps[1].input.emote = 0; ps[2].input.emote = 0;
      let k = 0; while (k++ < 240) { w.step(); const v = ps[0].vel.y; if (ps[0].cur.p.y > 3.2 && v < 1 && v > -1.5) break; }
      ps[3].startFlop(3); hold(ps, 24, w);
      const v0 = w.views.get(ps[0].id); if (v0) v0.say(t('wheeTxt0'), 5); const v2 = w.views.get(ps[2].id); if (v2) v2.say('😂', 5);
      App.camOverride = { p: [2.6, 3.0, -9.8], t: [-1.2, 1.9, 0.2], fov: 56, span: 22 };
    } else return false;
    $('#toast').hidden = true; $('#done').hidden = true;
    for (const p of App.world.players) { const v = App.world.views.get(p.id); if (v) v.yaw = p.flop > 0 ? p.flopYaw : p.facing; }
    for (let i = 0; i < 3; i++) window.__pk.renderNow(1 / 60);
    return true;
  } catch (e) { console.error('shot failed', name, e); return false; }
}

/* ---------------- test & screenshot hooks ---------------- */
window.__pk = {
  App, gfx: () => gfx, world: () => App.world, startLevel: (n, mode = 'solo') => { App.mode = mode; if (!App.roster.length || mode === 'solo') App.roster = [{ id: 1, name: myName(), color: profile.color, hat: profile.hat, slot: 0, kind: 'local', dev: 'any' }]; startLevel(n); },
  addBot: (color, hat) => { const w = App.world, id = 50 + w.players.length, slot = w.players.length; App.roster.push({ id, name: 'Bot', color, hat, slot, kind: 'bot' }); const p = w.addPlayer(slot, { id, name: 'Bot', color, hat }); return p; },
  input: (id, inp) => { const p = App.world.players.find(q => q.id === id); Object.assign(p.input, inp); const L = App.locals.find(l => l.id === id); if (L) { L.input = Object.assign({}, p.input); if (inp.yaw != null) L.yaw = inp.yaw; if (inp.pitch != null) L.pitch = inp.pitch; } },
  step: (n = 1) => { for (let i = 0; i < n; i++) { applyInputs(); App.world.step(); } },
  player: (id = 1) => App.world.players.find(q => q.id === id),
  cam: (yaw, pitch, dist) => { const L = App.locals[0]; if (L) { if (yaw != null) L.yaw = yaw; if (pitch != null) L.pitch = pitch; if (dist != null) { L.dist = dist; L.cd = dist; } } },
  setQuality: q => { settings.quality = q; applyQuality(); },
  freeze: on => { App.freeze = on; },
  renderNow: (dt = 1 / 60) => { const w = App.world; if (App.mode === 'client') w.renderClient(performance.now() / 1000, dt); else w.render(1, dt); updateCameras(dt); gfx.fx.update(dt); gfx.render(views(), performance.now() / 1000); },
  events: [],
  hostRoom, joinRoom, goMenu, openPause, levelDone, LEVELS, t, shot
};

boot();
