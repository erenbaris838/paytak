// Input devices: keyboard+mouse ('km'), gamepads ('gp0'..'gp3'), touch ('touch').
const keys = new Set();
let mouse = { dx: 0, dy: 0, l: false, r: false, wheel: 0, x: null, y: null }, locked = false, lockLost = -1e9;
const edges = new Set();
export const touch = { on: false, mx: 0, my: 0, lookX: 0, lookY: 0, jump: false, gl: false, gr: false, flop: false, shout: false, use: false, build: false, stone: false, torch: false, power: false, spike: false, craft: false, fire: false };
let canvas = null, onPauseCb = null, lastDevice = 'km', devCb = null, survMode = false;
export function setSurvMode(on) { survMode = !!on; }
export function lastInputDevice() { return lastDevice; }
function setDev(d) { if (d !== lastDevice) { lastDevice = d; devCb && devCb(d); } }

export function initInput(cv, opts) {
  canvas = cv; onPauseCb = opts.onPause; devCb = opts.onDevice;
  addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (!e.repeat) edges.add(e.code);
    keys.add(e.code); setDev('km');
    // any key press counts as a user gesture: grab the mouse so looking around never shows the cursor
    if (e.code !== 'Escape' && !locked && opts.inGame() && opts.wantLock() && performance.now() - lockLost > 1300) requestLock();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && opts.inGame()) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); mouse.l = mouse.r = false; });
  cv.addEventListener('mousedown', e => {
    setDev('km');
    if (opts.inGame() && !locked && opts.wantLock()) { requestLock(); }
    if (e.button === 0) mouse.l = true; if (e.button === 2) mouse.r = true; edges.add('M' + e.button);
  });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
  addEventListener('mousemove', e => {
    mouse.x = e.clientX / innerWidth; mouse.y = e.clientY / innerHeight;
    if (locked) { mouse.dx += e.movementX; mouse.dy += e.movementY; }
    else if (opts.inGame() && e.target === cv && Math.abs(e.movementX) < 200) { const k = (e.buttons & 3) ? 1 : 0.55; mouse.dx += e.movementX * k; mouse.dy += e.movementY * k; }
  });
  // without pointer lock (e.g. the browser refused it) the hidden cursor can still turn the camera at the screen edges
  setInterval(() => { if (locked || !opts.inGame() || !opts.wantLock() || mouse.x == null) return; const ex = mouse.x < 0.04 ? -1 : mouse.x > 0.96 ? 1 : 0; if (ex) mouse.dx += ex * 9; }, 16);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { if (opts.inGame()) mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
  document.addEventListener('pointerlockchange', () => {
    const was = locked; locked = document.pointerLockElement === cv;
    if (was && !locked) lockLost = performance.now();
    document.body.classList.toggle('mlock', locked);
    if (was && !locked && opts.inGame()) onPauseCb && onPauseCb();
  });
  initTouch(opts);
}
export function requestLock() { const plain = () => { try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) {} }; try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotSupportedError') plain(); }); } catch (e) { plain(); } }
export function exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }
export function isLocked() { return locked; }
export function keyEdge(code) { return edges.has(code); }
export function keyDown(code) { return keys.has(code); }
export function endFrame() { edges.clear(); mouse.dx = mouse.dy = 0; mouse.wheel = 0; touch.lookX = touch.lookY = 0; }

const DZ = 0.18;
const dz = v => Math.abs(v) < DZ ? 0 : (v - Math.sign(v) * DZ) / (1 - DZ);
let padPrev = {};
export function pads() { const out = []; const gp = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of gp) if (p && p.connected) out.push(p); return out; }
function padByIndex(i) { const gp = navigator.getGamepads ? navigator.getGamepads() : []; return gp[i] && gp[i].connected ? gp[i] : null; }
export function padPressed(i, b) { const p = padByIndex(i); if (!p) return false; const now = !!(p.buttons[b] && p.buttons[b].pressed); const key = i + ':' + b; const was = padPrev[key]; padPrev[key] = now; return now && !was; }
export function padAnyEdge() {
  // returns list of [padIndex, button] newly pressed (for joining / menu nav)
  const out = []; for (const p of pads()) for (let b = 0; b < p.buttons.length; b++) { const now = p.buttons[b].pressed, key = p.index + ':' + b; if (now && !padPrev[key]) out.push([p.index, b]); padPrev[key] = now; }
  if (out.length) setDev('gp');
  return out;
}

// Read a device into a normalized frame input.
// returns { mx, my (forward), lookX, lookY (radians this frame), jump, gl, gr, zoom, flop, shout, emote }
export function readDevice(dev, dt, settings) {
  const sens = settings.sens || 1, inv = settings.invertY ? -1 : 1;
  const o = { mx: 0, my: 0, lookX: 0, lookY: 0, jump: false, gl: false, gr: false, zoom: 0, flop: false, shout: false, emote: 0, use: false, bk: 0 };
  if (dev === 'km') {
    o.mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    o.my = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    o.lookX = mouse.dx * 0.0024 * sens; o.lookY = mouse.dy * 0.0024 * sens * inv;
    o.jump = keys.has('Space'); o.gl = mouse.l || keys.has('KeyQ'); o.gr = mouse.r || keys.has('KeyE');
    o.zoom = mouse.wheel;
    o.flop = keys.has('KeyF'); o.shout = keys.has('KeyT'); o.use = keys.has('KeyR');
    // survival build keys, sprint and tool crafting packed as bits (see survival.js BK)
    o.bk = (keys.has('KeyB') ? 1 : 0) | (keys.has('KeyX') ? 2 : 0) | (keys.has('KeyG') ? 4 : 0) | (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 8 : 0) | (keys.has('KeyN') ? 16 : 0) | (keys.has('KeyO') ? 512 : 0) | (keys.has('KeyY') ? 1024 : 0) | (keys.has('KeyU') ? 2048 : 0);
    // survival: 1-6 pick what you hold; elsewhere 1-3 are emotes
    if (survMode) { for (let i = 1; i <= 6; i++) if (keys.has('Digit' + i)) o.sel = i; } else { for (let i = 1; i <= 9; i++) if (keys.has('Digit' + i)) o.emote = i; o.wheel = keys.has('KeyB'); }
    // keyboard-only look fallback (J/L/I/K)
    o.lookX += ((keys.has('KeyL') || keys.has('KeyC') ? 1 : 0) - (keys.has('KeyJ') || keys.has('KeyZ') ? 1 : 0)) * 2.4 * dt * sens;
    o.lookY += ((keys.has('KeyK') ? 1 : 0) - (keys.has('KeyI') ? 1 : 0)) * 1.8 * dt * sens * inv;
    if (touch.on) { o.mx += touch.mx; o.my += touch.my; o.lookX += touch.lookX * 0.006 * sens; o.lookY += touch.lookY * 0.006 * sens * inv; o.jump = o.jump || touch.jump; o.gl = o.gl || touch.gl; o.gr = o.gr || touch.gr; o.flop = o.flop || touch.flop; o.shout = o.shout || touch.shout; o.use = o.use || touch.use || touch.item; o.item = !!touch.item; { const n = performance.now(), on = k => touch[k] || n < (touch[k + 'U'] || 0); o.bk |= (on('build') ? 1 : 0) | (on('stone') ? 2 : 0) | (on('torch') || on('power') ? 4 : 0) | (Math.hypot(touch.mx, touch.my) > 0.97 ? 8 : 0) | (on('spike') ? 16 : 0) | (on('craft') ? 32 : 0) | (on('fire') ? 512 : 0); } if (touch.mx || touch.my || touch.jump || touch.gl || touch.gr || touch.flop || touch.shout) setDev('touch'); }
  } else if (dev.startsWith('gp')) {
    const p = padByIndex(+dev.slice(2)); if (!p) return o;
    const ax = p.axes;
    o.mx = dz(ax[0] || 0); o.my = -dz(ax[1] || 0);
    const rx = dz(ax[2] || 0), ry = dz(ax[3] || 0);
    o.lookX = rx * Math.abs(rx) * 2.8 * dt * sens; o.lookY = ry * Math.abs(ry) * 2.2 * dt * sens * inv;
    const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.35));
    o.jump = b(0); o.gl = b(6); o.gr = b(7) || (survMode && b(5));
    // survival uses the d-pad and stick clicks for building; elsewhere they zoom and emote
    if (survMode) { o.bk = (b(10) ? 1 : 0) | (b(8) ? 2 : 0) | (b(12) ? 4 : 0) | (b(4) ? 8 : 0) | (b(13) ? 16 : 0) | (b(14) ? 32 : 0) | (b(11) ? 512 : 0); o.selCycle = b(15); }
    else { o.dcyc = b(12); o.wheel = b(13); o.stick = [rx, ry]; o.emote = b(14) ? 1 : b(10) ? 2 : b(15) ? 3 : 0; o.bk = (b(4) ? 8 : 0) | (b(5) ? 4 : 0); }
    o.flop = b(1); o.shout = b(2); o.use = b(3);
    if (o.mx || o.my || rx || ry || o.jump || o.gl || o.gr || o.flop || o.shout || o.emote) setDev('gp');
  }
  return o;
}

/* ---------------- touch ---------------- */
function initTouch(opts) {
  const root = document.getElementById('touch'), stick = document.getElementById('stick'), knob = document.getElementById('knob');
  const coarse = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  touch.available = coarse;
  let stickId = null, lookId = null, lx = 0, ly = 0, cx = 0, cy = 0;
  const btn = (id, key) => { const el = document.getElementById(id); el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); touch[key] = true; touch[key + 'U'] = performance.now() + 160; el.classList.add('on'); el.setPointerCapture(e.pointerId); }); const up = () => { touch[key] = false; el.classList.remove('on'); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); };
  btn('tJump', 'jump'); btn('tGL', 'gl'); btn('tGR', 'gr'); btn('tFlop', 'flop'); btn('tShout', 'shout'); btn('tUse', 'use'); btn('tItem', 'item'); btn('tPower', 'power'); btn('tWood', 'build'); btn('tStone', 'stone'); btn('tTorch', 'torch'); btn('tSpike', 'spike'); btn('tCraft', 'craft'); btn('tFire', 'fire');
  document.getElementById('tPause').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); onPauseCb && onPauseCb(); });
  root.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    const r = stick.getBoundingClientRect();
    if (stickId === null && e.clientX < innerWidth * 0.45) { stickId = e.pointerId; cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e); }
    else if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; }
    root.setPointerCapture(e.pointerId);
  });
  const move = e => { const dx = e.clientX - cx, dy = e.clientY - cy, l = Math.hypot(dx, dy), m = 55, k = l > m ? m / l : 1; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; touch.mx = dx * k / m; touch.my = -dy * k / m; };
  root.addEventListener('pointermove', e => { if (e.pointerId === stickId) move(e); else if (e.pointerId === lookId) { touch.lookX += e.clientX - lx; touch.lookY += e.clientY - ly; lx = e.clientX; ly = e.clientY; } });
  const end = e => { if (e.pointerId === stickId) { stickId = null; touch.mx = touch.my = 0; knob.style.transform = ''; } if (e.pointerId === lookId) lookId = null; };
  root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
}
export function showTouch(on) { touch.on = on && touch.available; document.getElementById('touch').classList.toggle('on', touch.on); }
