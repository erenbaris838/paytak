// Phone layer for Paytak: build-web.mjs adds it to the game, only inside the Android and iPhone apps.
// It reaches the game through its page (ids, the Escape key) and the window.__pk hooks, and checks that each one is there
// before using it, so the game can move on without this file having to follow.
(() => {
  'use strict';
  const SITE = 'https://erenbaris838.github.io/paytak/';
  const plug = (window.Capacitor && window.Capacitor.Plugins) || {};
  const $ = s => document.querySelector(s);
  const pk = () => window.__pk || {}, app = () => pk().App || null;
  const define = (name, value) => { try { Object.defineProperty(navigator, name, { value, configurable: true }); } catch (e) {} };
  const quiet = p => { if (p && p.catch) p.catch(() => {}); };
  window.pkMobile = true;
  document.documentElement.classList.add('pk-mobile');

  /* ---------------- links, sharing, vibration ---------------- */
  // Inside the app the page lives at https://localhost (capacitor://localhost on an iPhone, with or without a slash at the
  // end). A link sent to a friend has to open the public game instead.
  const publish = s => String(s == null ? '' : s)
    .split(location.origin + '/').join(SITE).split(location.origin).join(SITE)
    .replace(/https:\/\/apps\.microsoft\.com\/detail\/\w+/g, SITE);
  if (plug.Share) define('share', (d = {}) => {
    const text = publish(d.text), url = publish(d.url);
    return plug.Share.share({ title: d.title || 'Paytak', text: !url || text.includes(url) ? text : (text + ' ' + url).trim() });
  });
  if (plug.Clipboard) define('clipboard', { writeText: s => plug.Clipboard.write({ string: publish(s) }) });
  // iPhones have no navigator.vibrate
  if (!navigator.vibrate && plug.Haptics) define('vibrate', ms => { quiet(plug.Haptics.impact({ style: ms > 70 ? 'HEAVY' : ms > 40 ? 'MEDIUM' : 'LIGHT' })); return true; });
  // the privacy page and other links open in the phone's browser, never on top of the game
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.getAttribute('href').startsWith('#')) return;
    e.preventDefault(); e.stopPropagation(); window.open(publish(a.href), '_blank');
  }, true);

  /* ---------------- back button, going to the background ---------------- */
  // The game's own Escape key already knows the way back from everywhere. The event stops at the document, after the
  // game's shortcut handler has seen it, so the game does not think that a keyboard is being used.
  function escapeKey() {
    const halt = e => e.stopPropagation();
    document.addEventListener('keydown', halt);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    document.removeEventListener('keydown', halt);
  }
  function back() {
    const ui = $('#ui'), btn = $('#faceEd #bBack') || (ui && !ui.hidden && ui.querySelector('#bBack'));
    if (btn) { btn.click(); return; }
    const scr = app() && app().screen;
    if (!scr || scr === 'menu' || scr === 'title' || scr === 'loading') { quiet(plug.App.minimizeApp()); return; }
    escapeKey();
    // the cards at the end of a level have no way back: leave through their menu button
    if (app().screen === scr) { const m = ui && ui.querySelector('#bMenu,#bMenuR'); if (m) m.click(); }
  }
  if (plug.App) plug.App.addListener('backButton', back);
  // a call or another app: come back to the pause menu, not into the middle of a jump (online games go on)
  const away = () => {
    const a = app();
    if (a && a.screen === 'game' && (a.mode === 'solo' || a.mode === 'local') && pk().openPause) pk().openPause();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  // Android reports this at once; the page only hears about it when it is fully covered, which a quick switch never does
  if (plug.App) plug.App.addListener('pause', away);

  /* ---------------- touch ---------------- */
  const touch = $('#touch'), stick = $('#stick');
  // The game explains keyboard keys until a finger touches the stick. In the app it should talk about the buttons on the
  // screen from the start, so the first level opens with a push on the stick far too small to move anyone.
  function fingerFirst() {
    const r = stick.getBoundingClientRect();
    const at = { clientX: r.left + r.width / 2 + 0.01, clientY: r.top + r.height / 2, pointerId: 2147480000, pointerType: 'touch', bubbles: true, cancelable: true };
    const send = type => touch.dispatchEvent(new PointerEvent(type, at));
    const stop = e => {
      if (e && !e.isTrusted) return;
      clearTimeout(timer); removeEventListener('pointerdown', stop, true);
      send('pointerup'); delete touch.setPointerCapture;
    };
    touch.setPointerCapture = () => {};   // no real finger to capture
    send('pointerdown');
    addEventListener('pointerdown', stop, true);   // a real finger takes over at once
    const timer = setTimeout(stop, 4000);
  }
  if (touch && stick) {
    let first = true;
    const sync = () => {
      const on = touch.classList.contains('on');
      document.body.classList.toggle('touchon', on);   // the game's phone layout, in every level
      if (on && first) { first = false; fingerFirst(); }
    };
    new MutationObserver(sync).observe(touch, { attributes: true, attributeFilter: ['class'] });
    sync();
  }

  // chat opens with the Enter key, which a phone does not have: a button for online games
  const chip = $('#chip');
  if (chip) {
    const b = document.createElement('button');
    b.id = 'mChat'; b.className = 'chipb'; b.textContent = '💬'; b.hidden = true; b.setAttribute('aria-label', 'Chat');
    b.addEventListener('click', () => pk().openChat && pk().openChat());
    chip.prepend(b);
    setInterval(() => { const a = app(); b.hidden = !(a && pk().openChat && (a.mode === 'host' || a.mode === 'client')); }, 400);
  }
  // and the room screen need not mention the Enter key
  const ui = $('#ui');
  if (ui) new MutationObserver(() => {
    for (const e of ui.querySelectorAll('.panel > .small')) if (e.textContent.startsWith('💬')) e.hidden = true;
  }).observe(ui, { childList: true });

  /* ---------------- sharper picture ---------------- */
  // A phone packs two or three screen pixels into every page pixel. The game's low setting draws only one of them, which
  // looks blurry held in the hand. Draw more, up to 1.5 million in all; the game still lowers this when a phone struggles.
  const wait = setInterval(() => {
    const g = pk().gfx && pk().gfx();
    if (!g || !g.pr) return;
    clearInterval(wait);
    if (typeof g.wantPR !== 'function' || typeof g.updatePR !== 'function') return;
    const own = g.wantPR;
    g.wantPR = function () {
      const pr = own.call(this), more = { low: 1.6, medium: 1.28 }[this.quality] || 1;
      return Math.max(pr, Math.min(pr * more, window.devicePixelRatio || 1, Math.sqrt(1.5e6 / Math.max(1, innerWidth * innerHeight))));
    };
    g.updatePR();
  }, 100);
})();
