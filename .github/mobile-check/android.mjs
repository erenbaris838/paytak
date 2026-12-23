// Temporary check: drives the installed test app on a virtual Android phone through its debug port.
import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const ADB = process.env.ANDROID_HOME + '/platform-tools/adb', PKG = 'com.miava.paytak.test', ACT = PKG + '/com.miava.paytak.MainActivity';
const adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8', maxBuffer: 64e6 }).trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = true; const check = (n, good, info = '') => { if (!good) ok = false; console.log((good ? 'PASS ' : 'FAIL ') + n + ' ' + (typeof info === 'string' ? info : JSON.stringify(info))); };
const say = (...a) => console.log('  ', ...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)));
function attach(url) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url), open = new Map(); let id = 0;
    ws.onopen = () => res({ close: () => ws.close(), eval: (expression, ms = 150000) => new Promise((ok, no) => { const n = ++id; const t = setTimeout(() => { open.delete(n); no(new Error('no answer: ' + expression.slice(0, 80))); }, ms); open.set(n, m => { clearTimeout(t); m.result && m.result.exceptionDetails ? no(new Error(JSON.stringify(m.result.exceptionDetails.exception?.description || m.result.exceptionDetails).slice(0, 300))) : ok(m.result && m.result.result && m.result.result.value); }); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } })); }) });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (open.has(m.id)) { open.get(m.id)(m); open.delete(m.id); } };
    ws.onerror = e => rej(new Error('socket ' + (e.message || '')));
  });
}
async function page(port, find) { for (let i = 0; i < 60; i++) { try { find && find(); const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = l.find(x => x.type === 'page' && x.webSocketDebuggerUrl); if (p) return await attach(p.webSocketDebuggerUrl); } catch (e) {} await sleep(2000); } throw new Error('no page on ' + port); }
const app = () => page(9222, () => adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + adb('shell', 'pidof', PKG)));
const until = async (p, js, ms = 120000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await p.eval(js)) return Math.round((Date.now() - t) / 100) / 10; } catch (e) {} await sleep(700); } return null; };
const shot = n => writeFileSync(n + '.png', execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));
const top = () => (adb('shell', 'dumpsys activity activities').match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*/) || [''])[0];
const step = async (n, f) => { try { await f(); } catch (e) { check(n, false, String(e.message || e).slice(0, 300)); } };

adb('shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed');
adb('logcat', '-c'); say(adb('shell', 'am', 'start', '-W', '-n', ACT).replace(/\s+/g, ' '));
let p = await app();
check('the game starts', await until(p, '!!(window.__pk && __pk.world())', 240000) != null);
await sleep(6000); shot('a0-first');
for (let i = 0; i < 4; i++) { const t = Date.now(); await p.eval('1'); say('page answers in ms', Date.now() - t); await sleep(1500); }
say('frames in 5 s', await p.eval(`new Promise(r=>{let n=0;const t=performance.now();const f=()=>{n++;performance.now()-t<5000?requestAnimationFrame(f):r(n)};requestAnimationFrame(f)})`));
say(await p.eval(`(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;left:env(safe-area-inset-left);right:env(safe-area-inset-right);top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom)';document.body.append(d);const r=d.getBoundingClientRect(),i=[r.left,r.top,innerWidth-r.right,innerHeight-r.bottom];d.remove();return {url:location.href,screen:__pk.App.screen,quality:__pk.gfx().quality,pr:__pk.gfx().pr,dpr:devicePixelRatio,inner:[innerWidth,innerHeight],display:[screen.width,screen.height],insets:i,plugins:Object.keys(Capacitor.Plugins),version:(document.querySelector('#ui')||{}).textContent?.match(/v\\d+\\.\\d+\\.\\d+/)?.[0],ua:navigator.userAgent.match(/Chrome\\/[\\d.]+/)[0],gpu:(()=>{const g=__pk.gfx().renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()}})()`));
shot('a1-menu');
await p.eval(`(()=>{const g=__pk.gfx();g.wantPR=()=>0.3;g.updatePR();return 1})()`); await sleep(4000); say('frames in 5 s, drawn small', await p.eval(`new Promise(r=>{let n=0;const t=performance.now();const f=()=>{n++;performance.now()-t<5000?requestAnimationFrame(f):r(n)};requestAnimationFrame(f)})`));
const tap = async (sel, done) => { let at; for (let i = 0; i < 4; i++) { at = await p.eval(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [(r.left+r.width/2+(screen.width-innerWidth))*devicePixelRatio,(r.top+r.height/2)*devicePixelRatio].map(Math.round)})()`).catch(() => at); adb('shell', 'input', 'tap', String(at[0]), String(at[1])); for (let k = 0; k < 14; k++) { await sleep(1000); if (await done()) { say('tap', i + 1, at); return true; } } } return false; };
await step('status bar hidden', async () => { const w = adb('shell', 'dumpsys window displays'); say('bars', (w.match(/InsetsSource[^\n]*(?:statusBars|navigationBars)[^\n]*/g) || []).slice(0, 4)); });
await step('a finger on the menu', async () => {
  check('a finger on "Open World" starts it', await tap('#bWorld', async () => (await p.eval(`__pk.App.screen`)) === 'game')); await sleep(12000); shot('a2-world');
});
await step('walking', async () => {
  const s = await p.eval(`(()=>{const r=document.querySelector('#stick').getBoundingClientRect(),o=screen.width-innerWidth,d=devicePixelRatio;return [(r.left+r.width/2+o)*d,(r.top+r.height/2)*d,50*d].map(Math.round)})()`);
  const pos = `(()=>{const q=__pk.App.world.players[0].cur.p;return [q.x,q.z]})()`, a = await p.eval(pos);
  adb('shell', 'input', 'swipe', s[0], s[1], s[0], s[1] - s[2], '6000'); const b = await p.eval(pos);
  check('a finger on the stick walks', Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.8, [Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(2)]);
});
await step('back', async () => {
  adb('shell', 'input', 'keyevent', 'BACK'); check('back button opens the pause menu', await until(p, `__pk.App.screen==='pause'`, 15000) != null); await sleep(1500); shot('a3-pause');
  adb('shell', 'input', 'keyevent', 'BACK'); check('back button closes it', await until(p, `__pk.App.screen==='game'`, 15000) != null);
});
await step('home', async () => {
  adb('shell', 'input', 'keyevent', 'HOME'); await sleep(2500); adb('shell', 'am', 'start', '-n', ACT); await until(p, `__pk.App.screen==='pause'`, 20000);
  check('coming back from the home screen finds the game paused', await p.eval(`__pk.App.screen`) === 'pause', await p.eval(`__pk.App.screen`));
});
await step('share', async () => {
  await p.eval(`(()=>{window.__s=navigator.share({title:'Paytak',text:'Test '+location.origin+location.pathname}).then(()=>'shared',e=>'closed: '+(e&&e.message));return 1})()`); await sleep(5000);
  const t = top(); check('sharing opens the phone\'s share sheet', /chooser|resolver|sharesheet|intentresolver/i.test(t), t); shot('a4-share'); adb('shell', 'input', 'keyevent', 'BACK'); await sleep(2500); const u = top(); check('back closes the share sheet and returns to the game', u.includes('com.miava.paytak'), u);
});
await step('clipboard', async () => check('copying a link works', await p.eval(`navigator.clipboard.writeText(location.origin+location.pathname+'?join=ABCDE').then(()=>'ok',e=>String(e&&e.message||e))`) === 'ok'));
await step('camera', async () => { adb('shell', 'pm', 'grant', PKG, 'android.permission.CAMERA'); say('camera for the photo face:', await p.eval(`navigator.mediaDevices.getUserMedia({video:{facingMode:'user'}}).then(s=>{const t=s.getVideoTracks()[0].label;s.getTracks().forEach(x=>x.stop());return 'ok '+t},e=>e.name+' '+e.message)`)); });
await step('outside link', async () => {
  await p.eval(`__pk.goMenu()`); await sleep(2000); await p.eval(`document.querySelector('#bAbout').click()`); await sleep(3500); shot('a7-about');
  const out = await tap('a[href="privacy.html"]', async () => !top().includes('com.miava.paytak')); check('the privacy page opens in the browser, not over the game', out, top());
  adb('shell', 'am', 'start', '-n', ACT); await sleep(3000); check('and the game is still there', await p.eval(`__pk.App.screen`) === 'about', await p.eval(`__pk.App.screen`));
  adb('shell', 'input', 'keyevent', 'BACK'); check('back leaves the about page', await until(p, `__pk.App.screen==='menu'`, 10000) != null);
});
await step('online', async () => {
  await p.eval(`__pk.goMenu()`); await sleep(2500);
  // the virtual phone draws two pictures a second: draw far fewer pixels, so that it has time to answer a friend
  say('page answers in ms', await (async () => { const t = Date.now(); await p.eval('1'); return Date.now() - t; })());
  await p.eval(`(__pk.onlineScreen(),__pk.hostRoom({pub:false}),1)`);
  const t = await until(p, `__pk.App.screen==='lobby' && !!__pk.App.code`, 45000), code = t == null ? '' : await p.eval(`__pk.App.code`);
  check('the app opens an online room', !!code, await p.eval(`__pk.App.screen`)); await sleep(1500); shot('a5-room');
  if (!code) return;
  const c = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--remote-debugging-port=9333', '--user-data-dir=/tmp/guest', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=900,500', `https://erenbaris838.github.io/paytak/?join=${code}`], { stdio: 'ignore' });
  try {
    const g = await page(9333); const j = await until(g, `window.__pk && __pk.App.screen==='lobby' && __pk.App.roster.length>1`, 90000);
    check('a friend in a web browser joins the app\'s room by its link', j != null, { guest: await g.eval(`({screen:__pk.App.screen,players:__pk.App.roster.length})`), app: await p.eval(`__pk.App.roster.length`) }); shot('a6-joined'); g.close();
  } finally { c.kill('SIGKILL'); }
  await p.eval(`__pk.goMenu()`); await sleep(2500);
});
await step('leaving', async () => { adb('shell', 'input', 'keyevent', 'BACK'); await sleep(2500); const t = top(); check('back in the main menu leaves the app', !t.includes('com.miava.paytak'), t); });
const log = adb('logcat', '-d').split('\n'); const bad = log.filter(l => /FATAL EXCEPTION|AndroidRuntime.*(Error|Exception)|Capacitor\/Console.*(Uncaught|TypeError|ReferenceError)|ANR in com\.miava/.test(l));
check('no crashes or script errors', !bad.length, bad.slice(0, 6)); say('capacitor log', log.filter(l => /Capacitor/.test(l)).slice(0, 14));
console.log('RESULT android ' + (ok ? 'OK' : 'PROBLEMS')); process.exit(0);
