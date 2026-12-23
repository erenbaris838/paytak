// Temporary check: runs inside the simulator build only and reports through the console.
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms)), say = (k, v) => console.log('PKCHECK ' + k + ' ' + JSON.stringify(v ?? null));
  const until = async (f, ms) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (f()) return true; } catch (e) {} await sleep(300); } return false; };
  window.addEventListener('error', e => say('error', e.message + ' ' + e.filename + ':' + e.lineno)); window.addEventListener('unhandledrejection', e => say('rejection', String(e.reason && e.reason.message || e.reason)));
  try {
    say('started', await until(() => window.__pk && __pk.world(), 180000)); await sleep(6000);
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:env(safe-area-inset-left);right:env(safe-area-inset-right);top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom)'; document.body.append(d); const r = d.getBoundingClientRect(); d.remove();
    say('state', { url: location.href, screen: __pk.App.screen, quality: __pk.gfx().quality, pr: __pk.gfx().pr, dpr: devicePixelRatio, inner: [innerWidth, innerHeight], insets: [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom], plugins: Object.keys(Capacitor.Plugins), platform: Capacitor.getPlatform && Capacitor.getPlatform(), secure: isSecureContext, vibrate: typeof navigator.vibrate, share: typeof navigator.share, media: !!navigator.mediaDevices, ua: navigator.userAgent.slice(0, 120) });
    say('PICTURE menu'); await sleep(9000);
    document.querySelector('#bWorld').click(); say('game', await until(() => __pk.App.screen === 'game', 60000)); await sleep(20000);
    say('hud', { touchon: document.body.classList.contains('touchon'), fps: await new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 4000) requestAnimationFrame(f); else r(Math.round(n / 4)); }; requestAnimationFrame(f); }) });
    say('PICTURE world'); await sleep(9000);
    __pk.openPause(); await sleep(1200); say('PICTURE pause'); await sleep(8000);
    say('vibrate', navigator.vibrate(60)); say('clipboard', await navigator.clipboard.writeText(location.origin + location.pathname + '?join=ABCDE').then(() => 'ok', e => String(e && e.message || e)));
    __pk.goMenu(); await sleep(2500); __pk.onlineScreen(); __pk.hostRoom({ pub: false }); say('room', { ok: await until(() => __pk.App.screen === 'lobby' && __pk.App.code, 45000), screen: __pk.App.screen }); await sleep(1500); say('PICTURE room'); await sleep(8000); __pk.goMenu(); await sleep(1500);
    navigator.share({ title: 'Paytak', text: 'Test ' + location.origin + location.pathname }).then(() => say('share', 'shared'), e => say('share', 'closed ' + (e && e.message))); await sleep(4000); say('PICTURE share'); await sleep(8000);
  } catch (e) { say('error', String(e && e.stack || e)); }
  say('END');
})();
