import { loadHumans, voiceOf, isBeast, furOf, irisOf, THREE, Gfx, HATS, EYES, ACCS, FITS, FEET, normLook, FACE_RE, boltMesh } from './gfx.js';
import { World, initPhysics, DT } from './world.js';
import { LEVELS, MENU_LEVEL } from './levels.js';
import { PUZZLE_LEVELS } from './levels2.js';
import { PHOTO_LEVELS } from './levels3.js';
import { ADVENTURE_LEVELS } from './levels4.js';
import { INDOOR } from './levels5.js';
import { ARENAS } from './arenas.js';
import { TRACKS } from './tracks.js';
import { DUOS } from './levels6.js';
import './taxi.js';
import './levels7.js';
import './levels8.js';
import './levels9.js';
import './levels10.js'; import './tale1.js'; import './tale2.js'; import { callTick } from './taleui.js'; import { Bond, bondOK } from './bond.js';
import './levels11.js'; import './levels12.js'; import './levels13.js';
import { VoiceChat, canVoice } from './voicechat.js';
import { makeMode, TEAM } from './modes.js';
import { ModeUI } from './modesui.js';
import { SCOPE, EYE } from './gaze.js';
import { eyeStep, eyeTurn } from './eyes.js';
import { LifeUI } from './life.js';
import { SagaUI } from './sagaui.js';
import { MISSIONS } from './sagaplot.js';
import { targetTime, starTotal, bits, goldCount } from './stars.js';
import { harden } from './hard.js';
import { POWERS, POWER_IDS, powerOf } from './powers.js';
import { titleWorld, titleStage, titleCam, titlePoke, loadRoom } from './title.js';
import { Booth, TABS, closetBody, closetFill, randomPerson } from './closet.js';
import { ic, mi, medals, spatial } from './menu.js';
import { buildSides } from './sides.js';
import { buildFill } from './fill.js';
import { pictureOf, pictureBack, cardImage, tidyPictures } from './picgate.js';
MENU_LEVEL.build = titleWorld; MENU_LEVEL.theme = 'kitchen'; MENU_LEVEL.wind = false; MENU_LEVEL.wx = ['clear'];
import { PhotoUI } from './photoui.js';
import { initInput, readDevice, endFrame, requestLock, exitLock, isLocked, padAnyEdge, pads, showTouch, touch, lastInputDevice, keyEdge, keyDown, setSurvMode } from './input.js';
import { setVoice, heroVoice, airSet, audioInit, sfx, setVolumes, setListener, musicPlay, musicStop, musicRate, musicLoad, engineSet, ambientSet, natureSet, audioSuspend } from './audio.js';
import { RECIPES, HELD, owns } from './survival.js';
import { HideSeek, Tag, Splash, hsBot, HS } from './hideseek.js';
import { fellHit } from './nature.js';
import { Weather, WX, WX_ICON } from './weather.js';
import { buildSkyRoad } from './skyroad.js';
import { buildJourney } from './journey.js';
import { wipe } from './wipe.js';
import { HOUSE, mapHTML, pass } from './housemap.js';
import { path } from './bend.js';
import { CITY_WORLD } from './city.js';
import { ISLE_WORLD, SAGA_WORLD } from './isle.js';
import { OPEN_WORLD, STATIONS, STARS, RACES, MAP, terrain, updateNpcs, festive, festSeason, GIFTS } from './openworld.js';
import { WILD_WORLD } from './wilds.js';
import { NET, genCode, PROTO } from './net.js';
import { openFaceEditor } from './custom.js';
import { Cine, PROLOGUE, rollCredits } from './story.js';
import { STAGES, SCENES, prologue } from './scenes.js';
import { voice } from './voice.js';
import './party.js';
import './partyview.js';
import { PartyUI } from './partyui.js';
import { GunUI, gunName, eyeDots } from './gunview.js';
import RAPIER from './vendor/rapier.mjs';

LEVELS.push(OPEN_WORLD);
LEVELS.push(CITY_WORLD); LEVELS.push(SAGA_WORLD); const SAGA_N = LEVELS.length - 1; LEVELS.push(ISLE_WORLD);
const WORLD_N = LEVELS.length - 1;
LEVELS.push(WILD_WORLD);
const SURV_N = LEVELS.length - 1;
// the daily parkour (one new sky road a day, the same for everyone) and the endless climb (a new tower of road every run)
const RUN_THEMES = [['morning', 'garden'], ['noon', 'timber'], ['sunset', 'ruins'], ['dusk', 'factory'], ['morning', 'crystal'], ['noon', 'garden'], ['sunset', 'timber']];
const runTheme = seed => RUN_THEMES[Math.abs(seed | 0) % RUN_THEMES.length];
function runStart(B, opt) {
  B.island(0, 0, 0, 12, 12, { h: 2, depth: 9, flowers: 1 });
  B.checkpoint(0, 0, -2, 0, { w: 10, d: 6, hidden: true });
  for (const s of [-1, 1]) { B.lamp(s * 4.6, 0, -4.4, 2.6); B.tree(s * 4.4, 0, -1.4, 0.9); }
  B.balloon(-3.4, 2, 3.6, '#ffd04d'); B.balloon(3.4, 2.5, 3.6, '#4f9dff');
  buildSkyRoad(B, Object.assign({ start: { x: 0, y: 0, z: 4.3, yaw: 0 }, theme: runTheme(App.runSeed)[1] }, opt));
  if (B.road) B.road.open = true;
}
const DAILY = { id: 'daily', theme: 'morning', music: 1, run: 'daily', wx: ['clear', 'clear', 'cloudy'], build: B => runStart(B, { id: 'daily-' + App.runSeed }) };
const ENDLESS = { id: 'endless', theme: 'noon', music: 5, run: 'endless', wx: ['clear', 'clear', 'cloudy'], build: B => runStart(B, { id: 'endless-' + App.runSeed, stretches: 12, noZip: true }) };
LEVELS.push(DAILY); const DAILY_N = LEVELS.length - 1;
LEVELS.push(ENDLESS); const ENDLESS_N = LEVELS.length - 1;
const $ = s => document.querySelector(s);
const LANGS = window.PAYTAK_LANGS;
const QS = new URLSearchParams(location.search);
const VERSION = '13.1.0';
// Paytak is free everywhere; shared results point to its (free) Microsoft Store page
const STORE_URL = 'https://apps.microsoft.com/detail/9P7QDRHNJV98';
const store = {
  get(k, d) { try { const v = localStorage.getItem('paytak:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('paytak:' + k, JSON.stringify(v)); } catch (e) {} }
};
const settings = Object.assign({ quality: 'auto', autoQ: 'high', sens: 1, invertY: false, fov: 72, sfx: 0.8, music: 0.5, fps: false }, store.get('settings', {}));
const profile = Object.assign({ name: '', color: '#ff7f50', hat: 'none', eyes: 'round', acc: 'none', fit: 'overalls', shoe: '#2d3445', power: 'hop', kind: 'human', stuff: 'soft', head: 'real', fs: 'oval', gait: 'normal', build: 'mid', skin: '#eab58a', hair: 'short', hairc: '#6b3f22', iris: '#5a3a22', pants: 'jeans', pantc: '#3d5a8c', shoek: 'sneaker' }, store.get('profile', null) || Object.assign(randomPerson('human', 0), { hat: 'none', acc: 'none', build: 'mid', gait: 'normal' }));
const progress = Object.assign({ unlocked: 1, best: {}, last: 0, cp: null, seen: false, done: false, ver: 1, stars: [], races: {}, wpos: null }, store.get('progress', {}));
let myFace = store.get('face', null); if (myFace && !FACE_RE.test(myFace)) myFace = null;
if (QS.get('quality')) settings.quality = QS.get('quality');
const saveSettings = () => store.set('settings', settings), saveProfile = () => store.set('profile', profile), saveProgress = () => store.set('progress', progress);
// 2.0 inserted Storm Pass before the lighthouse: shift saved progress past it
if (progress.ver !== 2) { if (progress.unlocked >= 4) progress.unlocked++; if (progress.last >= 3) progress.last++; progress.ver = 2; saveProgress(); }
const PERSON = ['stuff', 'head', 'fs', 'gait', 'build', 'skin', 'hair', 'hairc', 'iris', 'pants', 'pantc', 'shoek'];
const myLook = (P = profile) => normLook({ c: P.color, hat: P.hat, eyes: P.eyes, acc: P.acc, fit: P.fit, shoe: P.shoe, k: P.kind, ...Object.fromEntries(PERSON.map(q => [q, P[q]])), p: ownsPower(profile.power) ? profile.power : 'hop' });
const ownsPower = id => POWER_IDS.includes(id) && (powerOf(id).need <= starTotal(progress) || QS.has('allpowers'));
// everybody sounds the way they look
const voices = () => { for (const r of App.roster) setVoice(r.slot | 0, voiceOf(r.look || { c: r.color, hat: r.hat })); heroVoice(voiceOf(myLook())); };
const lookPublic = l => { const n = normLook(l); delete n.face; return n; };
const COLORS = ['#ff8a5b', '#4f9dff', '#ffd04d', '#3fcf86', '#b57bff', '#ff6fae', '#2fd6d0', '#f45b69', '#8bd450', '#f4f1ea'];
const HAT_ICON = { none: '🙂', beanie: '🧶', cap: '🧢', party: '🎉', crown: '👑', flower: '🌼', bow: '🎀', viking: '⚔️', cowboy: '🤠', tophat: '🎩', chef: '🧑‍🍳', headphones: '🎧', bunny: '🐰', cat: '🐱', pirate: '🏴‍☠️', halo: '😇', santa: '🎅', wizard: '🧙', helmet: '⛑️', antlers: '🦌', mushroom: '🍄' };
const EYE_ICON = { round: '👀', big: '😳', sleepy: '😪', angry: '😠', happy: '😊' };
const ACC_ICON = { none: '🚫', glasses: '👓', shades: '🕶️', mustache: '🥸', beard: '🧔', bandaid: '🩹' };
const FIT_ICON = { none: '🫘', overalls: '👖', suit: '🤵', cape: '🦸', scarf: '🧣', backpack: '🎒', stripes: '🦓', jacket: '🧥', knight: '🛡️', lifevest: '🦺' };
const SHOES = ['#2d3445', '#ff5f57', '#4f9dff', '#ffd04d', '#3fcf86', '#f4f1ea', '#a67cff', '#8a5c3b'];
const LV_COLORS = ['#4fb4dd', '#ff9a52', '#9a63d8', '#46526e', '#4a57b8', '#ff7fae'];
const LV_ICON = { t1: '🛼', t2: '🧊', cook: '🍪', attic: '🎩', shade: '🔦', tube: '📺', home: '🔥', house: '👁️', meadow: '🌼', windmill: '🌬️', castle: '🏰', storm: '⛈️', lighthouse: '🗼', temple: '🛕', chroma: '🎨', laser: '🔦', portals: '🌀', rhythm: '🥁', park: '🎈', chase: '👹', magnet: '🧲', ropes: '🪢', gauntlet: '🤸', sky: '☁️', lava: '🌋', moon: '🚀', pirate: '🏴‍☠️', snow: '❄️', clock: '🕰️', world: '🌍', drop: '🪂', toys: '🧸', train: '🚂', frame: '🖼️', sideways: '🙃', copies: '💡', scissors: '✂️', nested: '🪆', selfie: '🤳', gallery: '🏛️' };
const AW_ICON = { falls: '🤕', flops: '🥴', air: '🦅', hugs: '🤗', dance: '💃', shouts: '📣', jumps: '🦘', dist: '🏃', zaps: '⚡' };
const MAXP = 4;

/* ---------------- i18n ---------------- */
let lang = (() => {
  const q = QS.get('lang'); if (q && LANGS[q]) return q;
  const s = store.get('lang'); if (s && LANGS[s]) return s;
  for (const l of (navigator.languages || [navigator.language || 'en'])) { const b = String(l).toLowerCase().split('-')[0]; if (LANGS[b]) return b; }
  return 'en';
})(); document.documentElement.lang = lang;
function t(k, p) { let s = (LANGS[lang] && LANGS[lang][k]) ?? LANGS.en[k] ?? k; if (p) s = s.replace(/\{(\w+)\}/g, (m, x) => (p[x] == null ? m : p[x])); return s; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function devKind() { const d = lastInputDevice(); return d === 'gp' ? 'gp' : d === 'touch' ? 'touch' : 'km'; }
function signText(k) { const dk = devKind(); const L = LANGS[lang] || LANGS.en; return L[k + '_' + dk] ?? LANGS.en[k + '_' + dk] ?? L[k] ?? LANGS.en[k] ?? k; }
const myName = () => (profile.name || '').trim().slice(0, 14) || t('player', { n: 1 });
const netName = () => (profile.name || '').trim().slice(0, 14);
const fmtTime = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + String(r).padStart(2, '0'); };

/* ---------------- state ---------------- */
const App = { screen: 'loading', mode: 'menu', world: null, level: -1, locals: [], roster: [], net: null, conns: new Map(), hostConn: null, code: '', myId: null, remoteIn: {}, levelTime: 0, done: false, doneT: 0, nextId: 1, acc: 0, netEv: [], stepN: 0, forceFull: false, paused: false, sendT: 0, lastSent: '', faces: {}, tfx: [], pub: false, rtt: 0 };
const me = (dev = 'any') => ({ id: 1, name: myName(), color: profile.color, hat: profile.hat, look: myLook(), slot: 0, kind: 'local', dev });
const infoOf = (r, many) => ({ id: r.id, name: r.name, color: r.color, hat: r.hat, look: r.look, face: App.faces[r.id] || null, showName: many });
let cine = null; const env = { gfx: null, t: (k, p) => t(k, p), sfx: (a, b, c, d) => sfx(a, b, c, d), roster: () => App.roster.filter(r => !r.away), faces: () => App.faces, name: w => { if (/^p\d$/.test(w) && sagaUI) return sagaUI.nameOf(w); const s = t('sgn_' + w); return s === 'sgn_' + w ? t('nm_' + w) : s; }, color: () => { const r = App.roster.find(q => q.kind === 'local') || App.roster[0]; return (r && r.color) || '#ff8a5b'; }, music: n => musicPlay(n), rate: (r, s) => musicRate(r, s), get cine() { return cine; } };
let partyUI = null, modeUI = null, gunUI = null, lifeUI = null, sagaUI = null;
if (!sessionStorage.getItem('pk-tok')) sessionStorage.setItem('pk-tok', Math.random().toString(36).slice(2, 12));
const myTok = sessionStorage.getItem('pk-tok');
let gfx, canvas, last = performance.now(), lastRaf = 0, fpsAcc = 0, fpsN = 0, fpsShow = 0, qT = 0, qSamples = [];
const ui = $('#ui');

/* ---------------- boot ---------------- */
loadHumans();
async function boot() {
  canvas = $('#view');
  $('#loadTxt').textContent = t('loading');
  try { gfx = new Gfx(canvas); gfx.heads = cam => { const w = App.world; if (w) for (const L of App.locals) { const v = w.views.get(L.id); if (!v) continue; const own = !!cam && cam === L.cam; if (v.mask) v.mask(own && (L.fpk || 0) > 0.5); if (v.label) v.label.material.visible = !own; if (App.locals.length > 1) { const h = own && !!L.near; if (h || v.nh) { v.inner.visible = !h; v.nh = h; } } } }; /* (nobody needs his own name above his head, or his own back in the camera) */ } catch (e) { $('#loadTxt').textContent = 'WebGL is not available on this device.'; return; }
  gfx.weather = new Weather(gfx); gfx.weather.capture(); gfx.weather.onThunder = d => setTimeout(() => { if ((settings.wxVol ?? 1) > 0.05) sfx('thunder'); }, d);
  env.gfx = gfx; cine = new Cine(env);
  partyUI = new PartyUI({ gfx, t, esc, dev: devKind, pick, say, shake, shakeAll, toast, viewOf: viewOfSlot, isLocal: isLocalSlot, sfx: (a, p, s, k) => sfx(a, p, s, k), nameOf: slotName, colorOf: s => { const r = App.roster.find(q => q.slot === s); return r ? r.color : '#ffffff'; }, big: s => bigText(s), near: v => Math.min(...App.locals.map(L => { const q = App.world && App.world.views.get(L.id); return q ? q.root.position.distanceTo(v) : 1e9; })), closet: () => newClothes(), hair: () => newClothes(1), night: () => { if (cine && !cine.active) cine.fade('#05060c', 1, 0.35).then(() => cine.fade('#05060c', 0, 0.9)); } });
  sagaUI = new SagaUI({ t, esc, sfx: (a, p, s, k) => sfx(a, p, s, k), music: n => musicPlay(n), rate: (r, s) => musicRate(r, s), get cine() { return cine; }, get booth() { return sagaBooth(); }, fmt: fmtTime, dev: devKind, client: () => App.mode === 'client', shake: (id, k) => { const r = App.roster.find(q => q.id === id); if (r) shake(r.slot, k); }, say, roster: () => App.roster.slice().sort((a, b) => a.slot - b.slot), face: id => App.faces[id] || null, toast, slotOf: id => (App.roster.find(q => q.id === id) || {}).slot, shot: () => !!App.shot, solo: () => App.roster.some(r => r.mate), flash: k => { App.flashK = Math.max(App.flashK || 0, k); } });
  lifeUI = new LifeUI({ t, esc, sfx: (a, p, s, k) => sfx(a, p, s, k), toast, big: bigText, shake, dev: devKind, nameOf: slotName, slotOf: i => { const r = App.roster.find(q => q.id === i); return r ? r.slot : -1; }, feed: (by, who, k) => { if (by >= 0 && partyUI) partyUI.feed(by, k, who); } });
  gunUI = new GunUI({ sfx: (a, p, s, k) => sfx(a, p, s, k), shake, t, pick, say, toast, big: bigText, dev: devKind, client: () => App.mode === 'client', fov: () => (App.locals[0] ? App.locals[0].cam.fov : settings.fov), slot: i => { const r = App.roster.find(q => q.id === i); return r ? r.slot : -1; } });
  modeUI = new ModeUI({ t, esc, fmt: fmtTime, sfx: (a, p, s, k) => sfx(a, p, s, k), known: i => App.roster.some(r => r.id === i), nameOf: i => { const r = App.roster.find(q => q.id === i); return r ? r.name || t('player', { n: r.slot + 1 }) : '?'; }, colorOf: i => { const r = App.roster.find(q => q.id === i); return r ? r.color : '#fff'; }, isMe: i => App.locals.some(l => l.id === i), isLocal: isLocalSlot, feed: (by, who, me) => { if (by >= 0) partyUI.feed(by, 'hurl', who); else toast((me ? '😵 ' + t('mOutMe') : '👋 ' + t('mOut', { name: slotName(who) })), 1500); if (by >= 0 && me) toast('🍅 ' + t('mTomato'), 3200); } });
  $('#tEmo').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const L = App.locals[0]; if (L && App.screen === 'game') partyUI.tapWheel(L, m => { L.emQ = { m, t: 0.25 }; }); });
  $('#cine').addEventListener('pointerdown', () => skipCine());
  initChat();
  resize(); addEventListener('resize', resize);
  // the starting quality comes from the graphics chip (a laptop's built-in graphics starts lower than a gaming card);
  // 11.1 also frees players whose old auto settings had slid all the way down to "low" after a few hitches
  if ((settings.qv || 0) < 2) { settings.autoQ = gpuClass(); settings.qv = 2; saveSettings(); }
  applyQuality();
  await Promise.all([initPhysics(), loadHumans(), loadRoom()]);
  initInput(canvas, {
    onPause: () => { if (App.screen === 'game' && !App.chatting) openPause(); },
    onDevice: () => { if (App.world) App.world.refreshSigns(); },
    inGame: () => App.screen === 'game',
    wantLock: () => App.locals.some(l => l.dev === 'km' || l.dev === 'any') && !touch.on
  });
  setVolumes(settings.sfx, settings.music); voice.loud = settings.sfx; voice.mode = settings.talk === 'off' ? 'off' : 'real';
  addEventListener('pointerdown', () => audioInit(), { capture: true });
  addEventListener('keydown', e => { audioInit(); onKey(e); }, { capture: true });
  { const el = $('#bVc'); el.addEventListener('pointerdown', e => { e.preventDefault(); if (vc.on && settings.vcMode === 'ptt') vc.touch = true; vcPress(true); }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(k, () => { if (vc.touch) { vc.touch = false; vcPress(false); } }); addEventListener('pointerdown', () => vc.poke()); addEventListener('keydown', () => vc.poke()); }
  $('#bPause').addEventListener('click', () => { audioInit(); sfx('click'); if (App.screen === 'game') openPause(); else if (App.screen === 'pause') resume(); });
  $('#bCode').addEventListener('click', () => copyInvite());
  $('#tView').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); App.viewToggle = true; });
  $('#tSelfie').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); App.selfieToggle = true; });
  $('#mini').addEventListener('pointerdown', e => { e.preventDefault(); App.mapToggle = true; });
  // the title scene looks where your mouse is, and answers when you poke it
  addEventListener('pointermove', e => { const T = App.world && App.world.title; if (T && e.pointerType !== 'touch') { T.m.x = e.clientX / innerWidth * 2 - 1; T.m.y = e.clientY / innerHeight * 2 - 1; } });
  // in the dressing room a drag turns your friend round
  { let d = null; canvas.addEventListener('pointerdown', e => { const h = App.screen === 'custom' && App.world && App.world.title && App.world.title.hero; if (h) d = { h, x: e.clientX, k: h.turn, id: e.pointerId, far: 0 }; }); addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; const q = e.clientX - d.x; d.far = Math.max(d.far, Math.abs(q)); if (d.far > 6) { d.h.turn = d.k + q * 0.0115; App.turned = performance.now(); } }); const up = () => { d = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up); }
  canvas.addEventListener('pointerdown', e => { if (App.mode !== 'menu' || !App.world || !App.world.title || App.screen === 'title') return; const k = titlePoke(App.world, gfx.camera, e.clientX / innerWidth, e.clientY / innerHeight); if (k) { audioInit(); sfx(k === 'bean' ? 'whee' : 'boing', null, Math.floor(Math.random() * 4), 0.6); } });
  goMenu();
  $('#loading').style.opacity = 0; setTimeout(() => $('#loading').remove(), 450);
  requestAnimationFrame(frame);
  if (QS.get('join')) joinRoom(QS.get('join'));
  else { const go = QS.get('go'); if (go === 'daily') { App.mode = 'solo'; App.roster = [me()]; startLevel(DAILY_N); } else if (go === 'world' && !SOON) { App.mode = 'solo'; App.roster = [me()]; startWorld(); } else if (go === 'online') onlineScreen(); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
function resize() { gfx.resize(innerWidth, innerHeight); }
function applyQuality() { const q = settings.quality === 'auto' ? settings.autoQ : settings.quality; qPending = null; if (gfx.quality !== q || !gfx.pr) gfx.setQuality(q); }
// what the graphics chip can manage, from its name: software rendering, built-in laptop graphics, or a real graphics card
function gpuClass() {
  let s = '';
  try { const gl = gfx.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); s = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch (e) {}
  if (/swiftshader|llvmpipe|software|basic render/i.test(s)) return 'low';
  if (/nvidia|geforce|rtx|gtx|quadro|radeon rx|radeon pro|rx ?\d{3,4}|arc\(tm\) a|arc a\d|apple m\d (pro|max|ultra)/i.test(s)) return 'high';
  if (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 800) return 'low';
  return 'medium';
}
// quality changes rebuild every shader (a freeze of up to a few seconds), so the automatic ones wait for the next level to load
let qPending = null;
function setAutoQ(q) { settings.autoQ = q; saveSettings(); if (gfx.quality !== q) qPending = q; }
function applyPendingQuality() { if (qPending && settings.quality === 'auto') applyQuality(); }


/* ---------------- worlds ---------------- */
// where powers would spoil the game: riddles, photographs, survival, the daily run (everybody must have the same chances)
const canPower = def => !(def.puzzle || def.photo || def.survival || def.run || def.party || def === MENU_LEVEL || def === PROLOGUE);
function makeWorld(def, client) {
  if (App.world) App.world.destroy();
  clearTfx(); $('#big').hidden = true;
  gfx.clearLevel(); applyPendingQuality(); gfx.setTheme(def.theme);
  const w = new World(gfx, { client, hints: !!settings.hints, text: signText, onEvent: e => onWorldEvent(e) });
  w.sfxLocal = (type, pos, k) => sfx(type, pos, -1, k);
  const cl = chainOf(def.id), ck = def.run || App.fromWorld != null ? -1 : cl.indexOf(def.id); w.nextId = ck >= 0 ? cl[ck + 1] || null : null; w.prevId = ck > 0 && !def.tale ? cl[ck - 1] : null;
  if (def.party === 'duo') w.seed = (App.runSeed | 0) || 7; def.build(w); if (w.photo) w.photo.start(); w.initPowers(canPower(def));
  if (!QS.has('nohard')) harden(w, def.id);
  if ((def.story || def.free) && !def.world && !def.noRoad) { const o = { id: def.id, next: roadNextKey(def) }; if (!buildJourney(w, o)) buildSkyRoad(w, o); if (!def.puzzle) { buildSides(w, def.id); if (!QS.has('nofill')) buildFill(w, def.id); } }
  if (!QS.has('nohard')) harden(w, def.id);   // (where the last step came with the road)
  if (w.nextId) pictureOf(w, def.id, w.nextId); if (w.prevId && def.begin !== 'fall' && !HOUSE.includes(def.id)) pictureBack(w, w.prevId); tidyPictures([w.nextId + '.big', w.prevId]); if (HOUSE.includes(def.id)) setTimeout(() => { if (App.world === w) pass.warm([def.id, w.nextId]); }, 4000);
  if (def.wind !== false && !def.world && !def.photo && !QS.has('straight') && def !== MENU_LEVEL && def !== PROLOGUE) w.windUp(def.id, def.wind);
  w.grass(QS.has('nograss') ? 0 : { high: 13, medium: 8, low: 3 }[gfx.quality] ?? 8);
  if (!QS.has('nobatch')) w.batchStatic();
  App.world = w; if (sagaUI) sagaUI.attach(w); if (w.saga && !w.tale) voice.load(); if (w.saga) Object.assign(w.saga.env, { time: (k, a, who) => voice.time(k, t(k, sagaUI.args(a || [])), who) / 1000, save: (m, p) => { if (App.mode === 'client') return; if (w.tale) { progress.cp = { lv: App.level, cp: p }; saveProgress(); return; } progress.saga = { m, p, top: Math.max(m, (progress.saga || {}).top | 0) }; saveProgress(); } }); App.acc = 0; App.netEv = []; App.stepN = 0; photoAttach(w); App.trip = App.trip && App.trip.st === 'in' ? { st: 'out', t: 0, id: def.id } : null;
  // build every shader the level needs now, not the first time something comes into view (that was a hitch while turning around).
  // Until they are ready nothing is drawn (the screen is still faded out), then two frames upload the meshes before it fades in.
  warmUp();
  return w;
}
const warm = { until: 0, frames: 0, then: [], extra: [] };
function warmUp() {
  warm.until = 0; warm.frames = 0;
  if (App.shot || App.freeze) { const fs = warm.then; warm.then = []; fs.forEach(f => f()); return; }   // store screenshots and tests draw by themselves
  warm.until = performance.now() + 2500;
  // things that only appear later (survival's night zombies, animals, built walls...) join the warm-up for a moment
  const w = App.world; warm.extra = []; try { if (w && w.surv && w.surv.warmSet) warm.extra = w.surv.warmSet(); } catch (e) { warm.extra = []; }
  for (const o of warm.extra) { o.position.set(0, -500, 0); gfx.scene.add(o); }
  const tok = warm.tok = (warm.tok || 0) + 1;   // a slow compile from the previous level must not end this level's warm-up
  const done = () => { if (warm.until && warm.tok === tok) { warmAll(); warm.until = 0; warm.frames = 2; } };
  try { gfx.compile().then(done, done); } catch (e) { done(); }
}
// draw the whole level once, all of it at the same time, while the screen is still faded out: every model and texture is
// uploaded and every shadow shader built now, instead of the first time each thing comes into view (a small hitch each time)
function warmAll() {
  const sc = gfx.scene, cam = gfx.camera, off = [];
  try {
    sc.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.frustumCulled) { o.frustumCulled = false; off.push(o); } });
    const mask = cam.layers.mask; cam.layers.enableAll(); gfx.drawAll(); cam.layers.mask = mask;
  } catch (e) {}
  for (const o of off) o.frustumCulled = true;
  for (const o of warm.extra || []) sc.remove(o);
  warm.extra = [];
}
function whenWarm(fn) { if (!warm.until && !warm.frames) fn(); else warm.then.push(fn); }
function warmTick(rendered) {
  if (warm.until && performance.now() > warm.until) { warmAll(); warm.until = 0; warm.frames = 2; }
  if (!warm.until && warm.frames && rendered && --warm.frames === 0) { const fs = warm.then; warm.then = []; fs.forEach(f => { try { f(); } catch (e) {} }); }
}
function goMenu() {
  svSave(); wipe.end(); pass.end();
  if (cine && cine.active) cine.finish(true);
  const f = $('#fade'); f.style.transition = 'none'; f.style.opacity = 0; f.hidden = true; $('#credits').hidden = true; if (App.chatting) closeChat();
  leaveNet(); App.mode = 'menu'; App.level = -1; App.done = false; App.paused = false; $('#done').hidden = true;
  App.roster = []; App.locals = []; showTouch(false); $('#chip').hidden = true; exitLock();
  const w = makeWorld(MENU_LEVEL, false);
  App.faces = { 1: myFace };
  titleStage(w, myLook(), myFace); App.menuCam = { from: App.started ? 'title' : null };
  musicPlay(4);
  if (App.started || App.shot || QS.get('join') || QS.get('go')) menuScreen(); else titleScreen();
}

/* ---------------- level flow ---------------- */
function rosterPublic() { return App.roster.map(r => ({ id: r.id, name: r.name, color: r.color, hat: r.hat, look: r.look, slot: r.slot, ping: r.ping | 0, away: !!r.away })); }
function startLevel(n, o = {}) {
  n = Math.max(0, Math.min(LEVELS.length - 1, n));
  if (LEVELS[n].run) { App.runSeed = o.seed != null ? o.seed : LEVELS[n].run === 'daily' ? dayNum() : 1 + Math.floor(Math.random() * 999999); LEVELS[n].theme = runTheme(App.runSeed)[0]; App.runBest = 0; App.runSaveT = 0; }
  if (LEVELS[n].party === 'duo') App.runSeed = 1 + Math.floor(Math.random() * 99999);
  if (cine && cine.active) cine.finish(true);
  App.fromWorld = o.fromWorld ?? null; App.race = null; engineSet(null);
  App.level = n; App.done = false; App.paused = false; $('#done').hidden = true; if (LEVELS[n].id === HOUSE[0] && !o.cp && !o.seamless) progress.hrun = null;
  if (App.mode !== 'client') App.faces[1] = App.roster.some(r => r.id === 1 && r.kind === 'local') ? myFace : App.faces[1];
  const def = LEVELS[n], w = makeWorld(def, false); if (!def.survival) w.initParty();
  w.wx = o.wx || chooseWeather(def); if (App.trip && !def.world && w.wx !== 'storm') { w.wxLater = w.wx; w.wx = 'clear'; } else if (def.wxThen && w.wx === 'rain') [w.wxLater, w.wxAt] = def.wxThen; w.wxAuto = !!def.world && !App.shot; if (def.world) w.wxPool = w.festive ? ['snow', 'snow', 'snow', 'cloudy', 'clear', 'snow', 'cloudy'] : null; gfx.weather.set(w.wx, true);
  const cp = Math.max(0, o.cp | 0); w.startCp = cp; if (cp && w.checkpoints[cp]) { w.cp = cp; if (w.sparkObj) w.resetObj(w.sparkObj); if (w.road && cp >= w.road.cpStart) w.road.open = true; }
  partyRoster(def); voices(); const many = App.roster.length > 1; tieUp(w, def);
  for (const r of App.roster) { const p = w.addPlayer(r.slot, infoOf(r, many)); if (r.pbot && !r.mate) p.bot = true; p.mate = !!r.mate; if (r.away) { p.away = true; p.input.mx = p.input.mz = 0; } }
  if (def.world) { w.setStars(progress.stars || []); if (w.gifts) { w.setGifts(giftList()); if (!App.festTold && !App.shot) { App.festTold = 1; setTimeout(() => { if (App.world === w) toast('🎄 ' + t('festIntro', { n: GIFTS }), 6500); }, 2600); } } if (def.saga) App.worldYaw = null; else if (!def.survival) placeInWorld(w, o.at); else { if (w.surv) { w.surv.diff = o.svDiff ?? settings.svDiff ?? 1; w.surv.endless = !!o.svEndless; if (o.sv && w.surv.restore(o.sv)) setTimeout(() => { if (App.world === w) toast('💾 ' + t('svLoaded', { n: w.surv.night + (w.surv.isNight ? 0 : 1) }), 3000); }, 900); else setTimeout(() => { if (App.world === w && !App.shot) toast(t(w.wild ? 'svIntro6' : 'svIntro'), 9000); }, 1200); } App.svSaveT = 30; } }
  else { w.guide = !!settings.hints && !App.shot; if (!def.photo && !def.adventure && !def.party) w.placeCoins(); if (w.hadGolds) w.hadGolds((progress.gold || {})[def.id] || []); }
  setupLocals(); if (def.begin === 'fall' && !cp) beginFall(); partyBegin(w, def);
  if (def.world && App.worldYaw != null) for (const L of App.locals) L.yaw = App.worldYaw;
  App.levelTime = 0; App.screen = 'game'; hideUI(); musicPlay(def.music); qT = 0; qSamples = []; App.guide = { cp: 0, t: 0, on: false }; $('#awards').hidden = true;
  if (App.mode === 'host') { broadcast({ t: 'lv', n, cp, roster: rosterPublic(), rs: App.runSeed }); App.forceFull = true; }
  if (!def.world && !def.run && !def.party) progress.last = n; if ((def.story || def.puzzle) && App.mode !== 'client') progress.cp = { lv: n, cp }; saveProgress();
  if (def.tale) { const pw = def.pow || 'hop'; w.powersFix = pw; for (const p of w.players) p.pwid = pw; for (const L of App.locals) L.selfie = false; w.saga.start(0, (o.ph ?? o.cp) | 0); }
  if (def.saga) { const q = o.saga || progress.saga || { m: 0, p: 0 }; for (const L of App.locals) L.selfie = false; w.saga.start(Math.min(q.m | 0, MISSIONS.length - 1), q.m < MISSIONS.length ? q.p | 0 : 0); }
  { if (App.trip) App.trip.title = n; else if (!def.saga && !pass.on) showTitle(n); unfade(); grabMouse(); }
}
// friends in the giant house hang on one rope
function tieUp(w, def) { if (bondOK(def) && !w.tetherLen) new Bond(w, () => settings.bond !== false); }
// random weather for a level: storms where the story says so, otherwise mostly fair with a chance of rain, snow or fog
function chooseWeather(def) {
  const q = QS.get('wx'); if (q && WX.includes(q)) return q;
  if (App.shot) return 'clear';
  if (def.theme === 'storm') return 'storm';
  if (def.wx) return def.wx[Math.floor(Math.random() * def.wx.length)];
  if (def.world) return def.id === 'world' && festive() ? 'snow' : 'clear';
  const r = Math.random(), jungle = def.theme === 'jungle';
  return r < 0.4 ? 'clear' : r < 0.58 ? 'cloudy' : r < 0.72 ? 'rain' : r < 0.78 ? 'storm' : r < 0.88 ? (jungle ? 'rain' : 'snow') : 'fog';
}
function clientStartLevel(n, roster, cp = 0) {
  if (cine && cine.active) cine.finish(true);
  App.level = n; App.done = false; $('#done').hidden = true; $('#awards').hidden = true; App.guide = { cp: 0, t: 0, on: false };
  App.roster = roster.map(r => ({ ...r, kind: r.id === App.myId ? 'local' : 'remote' }));
  const def = LEVELS[n]; if (def.run) { def.theme = runTheme(App.runSeed)[0]; App.runBest = 0; }
  const w = makeWorld(def, true); voices(); tieUp(w, def); if (!def.survival) w.initParty(); if (cp) w.cp = cp;
  for (const r of App.roster) w.addView(infoOf(r, true));
  if (def.party && def.party !== 'duo') makeMode(w, def, {}); else if (def.party) duoHello(w); if (!def.world) { w.guide = !!settings.hints; if (!def.photo && !def.adventure && !def.party) w.placeCoins(); if (w.hadGolds) w.hadGolds((progress.gold || {})[def.id] || []); }
  setupLocals(); if (def.begin === 'fall' && !cp) beginFall();
  App.levelTime = 0; App.screen = 'game'; hideUI(); if (App.trip) App.trip.title = n; else if (!def.saga && !pass.on) showTitle(n); musicPlay(def.music); if (def.tunes) musicLoad(def.tunes); unfade();
  if (!touch.on) requestLock();
}
/* ---------------- once per frame: whoever is talking, and weather that comes later ---------------- */
function sceneTick(dt) { voice.update(App.paused && App.screen === 'pause' ? 0 : dt); const w = App.world; if (w && w.wxLater && App.levelTime > (w.wxAt || 26)) { w.wx = w.wxLater; w.wxLater = null; w.ev('wx', null, -1, WX.indexOf(w.wx)); } }
const grabMouse = () => { if (App.locals.some(l => l.dev === 'km' || l.dev === 'any') && !touch.on) requestLock(); };
function unfade() { whenWarm(() => { if (pass.on) { const f = $('#fade'); f.style.transition = 'none'; f.style.opacity = 0; f.hidden = true; wipe.end(); pass.reveal(); return; } if (wipe.busy) { const f = $('#fade'); f.style.transition = 'none'; f.style.opacity = 0; f.hidden = true; wipe.reveal(); return; } const f = $('#fade'); if (!f.hidden && +getComputedStyle(f).opacity > 0) cine.fade(f.style.background || '#fff', 0, 0.7); }); }
/* ---------------- story flow: intros, outros, prologue, finale ---------------- */
function cineStart(k) { App.screen = 'cine'; voice.load(); exitLock(); showTouch(false); $('#guide').hidden = true; if (App.mode === 'host') broadcast({ t: 'cine', k, n: App.level }); }
function cineEnd() { if (App.mode === 'host') broadcast({ t: 'cineEnd' }); }
// the scenes: the stage is built behind a white (or already covered) screen, then everybody walks on
function playScene(list, k, then) {
  const [stage, make] = list[0], w = (() => { App.level = -2; App.locals = []; App.done = false; hideUI(); $('#chip').hidden = true; voices(); return makeWorld(STAGES[stage], App.mode === 'client'); })();
  cineStart(k); musicPlay(STAGES[stage].music); const go = () => { if (App.world !== w) return; const P = make(env, w), rest = list.slice(1); unfade(); const fin = () => { P.cleanup(); if (App.world !== w) return; if (P.end) P.end(); if (rest.length) { playScene(rest, k, then); return; } cineEnd(); if (then) then(); }; cine.play(P.shots, { S: P.S, onEnd: sk => { if (sk && !rest.length) cine.fade('#ffffff', 1, 0.2); fin(); } }); };
  whenWarm(go);
}
// Paytak is a game about climbing: nothing is told between the levels (the scenes can still be seen with ?story=1)
const STORY = QS.has('story');
function playPrologue(then) {
  if (cine.active) cine.finish(true); if (App.mode !== 'client') { progress.seen = true; saveProgress(); } if (!STORY || QS.has('nocine')) { if (then) then(); return; }
  playScene([['dusk', prologue]], 'prologue', then);
}
// what happens between a level and the next one (only the first time, unless the story is started again)
const sceneAfter = id => { const S = SCENES[id]; if (!S || !STORY || QS.has('nocine') || App.fromWorld != null) return null; return (progress.sc || {})[id] ? null : S; };
function playAfter(id, then) { const S = SCENES[id]; if (App.mode !== 'client') { (progress.sc || (progress.sc = {}))[id] = 1; if (id === 'gallery') { progress.done = true; progress.cp = null; } saveProgress(); } playScene(S, 'after:' + id, then); }
async function credits() {
  App.screen = 'credits';
  await rollCredits(env, App.roster.filter(r => !r.away).map(r => r.name || t('player', { n: r.slot + 1 })));
  finaleScreen();
}
function skipCine() {
  if (App.screen === 'credits' && env.skipCredits) { env.skipCredits(); return; }
  if (!cine || !cine.active) return;
  cine.skip();
}
function nextStory(i) { for (let k = i + 1; k < LEVELS.length; k++) if (LEVELS[k].story) return k; return -1; }
function setupLocals() {
  const w = App.world, locals = App.roster.filter(r => r.kind === 'local');
  App.locals = locals.map((r, i) => {
    const sp = w.spawnPoint(w.cp, r.slot);
    return { id: r.id, dev: r.dev || 'any', yaw: sp.yaw, pitch: -0.22, dist: 5.6, cd: 5.6, cam: new THREE.PerspectiveCamera(settings.fov, 1, 0.1, 900), pos: new THREE.Vector3(sp.x, sp.y + 4, sp.z - 6), idx: i };
  });
  showTouch(App.locals.length === 1 && touch.available);
  $('#chip').hidden = false; $('#bCode').hidden = App.mode !== 'host'; $('#bCode').textContent = t('invite', { code: App.code });
}
// a level that starts in the sky: the camera looks down until you have landed
function beginFall() { for (const L of App.locals) { L.dive = 1; L.pitch = -0.86; L.dist = L.cd = 7.4; } }
function showTitle(n) {
  const L = LEVELS[n], el = $('#title'); el.innerHTML = L.run ? `<small>${esc(L.run === 'daily' ? '#' + dailyNo(App.runSeed) + ' · ' + t('dailySub') : t('endlessSub'))}</small>${esc(t('lv_' + L.id))}` : `<small>${esc([CHAIN.includes(L.id) ? HOUSE.includes(L.id) ? t('roomNo', { n: HOUSE.indexOf(L.id) + 1, m: HOUSE.length }) : t('level', { n: CHAIN.indexOf(L.id) + 1 }) : '', L.party ? t('partyTag') : L.world ? t('worldTag') : L.photo ? '📸 ' + t('photoTag') : L.puzzle ? '🧩 ' + t('puzzleTag') : ''].filter(Boolean).join(' · ') || t('bonus'))}</small>${esc(t('lv_' + L.id))}`; el.classList.add('show');
  clearTimeout(showTitle.t); showTitle.t = setTimeout(() => el.classList.remove('show'), 3200);
  if (LEVELS[n].id === 'magnet') setTimeout(() => { if (App.world && App.world.magnetic && !App.shot) toast(t('h_mag', { k: devKind() === 'gp' ? 'Y' : devKind() === 'touch' ? '🧲' : 'R' }), 6000); }, 3400);
}
// the levels form one long journey: each level's sky road ends at a gate into the next one
// the way through the game: first the giant house, then the pictures one walks into. The islands of the older versions are still there, on a page of their own
const PICS = ['frame', 'sideways', 'copies', 'scissors', 'portals', 'nested', 'selfie', 'gallery'], CHAIN = [...HOUSE, ...PICS], OLD = ['drop', 'meadow', 'windmill', 'train', 'temple', 'castle', 'chroma', 'storm', 'laser', 'lighthouse', 'park', 'chase', 'rhythm', 'magnet', 'ropes', 'gauntlet', 'sky', 'lava', 'moon', 'pirate', 'snow', 'clock'];
const chainOf = id => OLD.includes(id) ? OLD : CHAIN;
function chainNext(i) { const id = LEVELS[i] && LEVELS[i].id, c = chainOf(id), k = c.indexOf(id); if (k < 0) return -1; const to = k + 1 < c.length ? c[k + 1] : c === OLD ? CHAIN[0] : null; return to ? LEVELS.findIndex(L => L.id === to) : -1; }
function stationOf(id) { return STATIONS.findIndex(s => s.lv === id); }
function roadNextKey(def) { if (App.fromWorld != null) return 'lv_world'; const i = LEVELS.indexOf(def), nx = chainNext(i); return nx < 0 ? 'lv_end' : 'lv_' + LEVELS[nx].id; }
// what you won in the level you have just finished. Every player counts for themselves, only the stars are shared
function award() {
  const def = LEVELS[App.level], w = App.world; if (!def || def.world || def.run) return null; const id = def.id, tm = App.levelTime, tt = targetTime(id, w), fell = myFalls2(), n = w.golds ? w.golds.length : 0, G = (progress.gold || {})[id] || [], P = progress.medals || (progress.medals = {}), was = P[id] | 0; let m = 0;
  if (!w.startCp && tm <= tt) m |= 1; if (!w.startCp && fell === 0) m |= 2; if (n && G.length >= n) m |= 4; P[id] = was | m; const fresh = P[id] & ~was; if (P[id] !== was) { saveProgress(); powerNews(); }
  return [['clock', !!(P[id] & 1), fmtTime(tm), !!(fresh & 1)], ['feather', !!(P[id] & 2), t('fallsNow', { n: fell }), !!(fresh & 2)]].concat(n ? [['star', !!(P[id] & 4), Math.min(n, G.length) + ' / ' + n, !!(fresh & 4)]] : []);
}
const myFalls2 = () => { const w = App.world, L = App.locals[0]; if (!w || !L) return 0; return App.mode === 'client' ? w.myFalls | 0 : myFalls(); };
function seamlessNext() {
  if (App.done || App.shot) return; App.done = true; App.doneT = 99; sfx('portal'); App.res = award();
  if (App.mode === 'client') { coverFor(App.fromWorld != null ? -1 : chainNext(App.level), () => {}); return; }
  const def = LEVELS[App.level], tm = App.levelTime, from = App.fromWorld;
  if (def.story) progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, App.level + 2));
  if (!progress.best[def.id] || tm < progress.best[def.id]) progress.best[def.id] = Math.round(tm);
  if (def.id === 'lighthouse') progress.done = true;
  const nx = from != null ? -1 : chainNext(App.level);
  if (nx >= 0) { progress.cp = { lv: nx, cp: 0 }; } else if (def.id === 'gallery') { progress.done = true; progress.cp = null; } saveProgress();
  const on = () => { if (App.world === null || App.screen === 'menu') { wipe.end(); return; } if (nx >= 0) startLevel(nx, { intro: false, seamless: true }); else if (def.id === 'gallery') { wipe.end(); credits(); } else startWorld({ station: from != null ? from : stationOf(def.id) }); App.passTime = tm; };
  if (sceneAfter(def.id)) { App.res = null; toScene(def.id, () => coverNext(def, nx, on)); return; } coverFor(nx, on);
}
// a scene comes first: white, the scene, and then the picture of the next level opens by itself
function toScene(id, then) { cine.fade('#ffffff', 1, 0.7).then(() => { if (App.screen === 'menu') return; playAfter(id, then); }); }
function coverNext(def, nx, on) { const to = nx >= 0 ? LEVELS[nx].id : '', e = to && cardImage(to, true); if (!e || !e.img) { on(); return; } App.trip = { st: 'in', k: 0 }; wipe.cover(WIPE_OF[def.id] || (LEVEL_WIPE[def.id]) || 'fade', { name: t('lv_' + to), icon: '', img: e.img, dur: 0.6 }, on); }
const LEVEL_WIPE = { castle: 'launch', lighthouse: 'rays', pirate: 'bubbles' };
// every level leaves the screen in a way of its own (the roads bring theirs along, the puzzle and photo levels have these)
const WIPE_OF = { house: 'flip', temple: 'doors', chroma: 'drip', laser: 'scan', portals: 'swirl', rhythm: 'bars', frame: 'sketch', sideways: 'flip', copies: 'flash', scissors: 'cut', nested: 'frames', selfie: 'shutter', gallery: 'confetti' };
function coverFor(nx, then) { const def = LEVELS[App.level], w = App.world, to = nx >= 0 ? LEVELS[nx].id : App.fromWorld != null ? 'world' : 'end'; const res = App.res || award(); App.res = null; const kind = (w && w.road && w.road.wipe) || WIPE_OF[def.id] || 'fade', G = w && w.picGate, e = G && G.id === to && App.locals.length === 1 ? cardImage(to, true) : null;
  App.trip = null; if (!e || !e.img) { wipe.cover(kind, { name: t('lv_' + to), icon: LV_ICON[to] || '', res }, then); return; }
  const far = G.g.position.distanceTo(App.locals[0].tgt || G.g.position); App.trip = { st: 'in', G, k: 0 }; sfx('intoPic');
  wipe.cover(kind, { name: t('lv_' + to), icon: '', res, img: e.img, dur: Math.min(1.5, 0.8 + far * 0.014), step: k => { if (App.trip) App.trip.k = k; } }, then); }
// the view on a level's picture: the same place the picture was taken from (see card())
function cardCam(id, w) { const C = CARD[id]; if (C) return { p: C[0], t: C[1], fov: C[2] }; const c = w.checkpoints[0], s = Math.sin(c.yaw || 0), k = Math.cos(c.yaw || 0), at = (r, u, f) => [c.x + r * k + f * s, c.y + u, c.z - r * s + f * k]; return { p: at(8.5, 7.6, -9.5), t: at(-1.5, 1.4, 13), fov: 58 }; }
// the camera on its way into a picture, and out of it again on the other side
const _q0 = new THREE.Quaternion(), _m0 = new THREE.Matrix4(), _p1 = new THREE.Vector3(), _t1 = new THREE.Vector3();
function tripCam(dt) {
  const T = App.trip, w = App.world, L = App.locals[0]; if (!T || !L || !L.tgt) return; const cam = L.cam, ez = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, show = on => { for (const v of w.views.values()) { v.root.visible = on; v.limbs.visible = on; } };
  if (T.st === 'in') {
    if (!T.G) return; const G = T.G, g = G.g, e = ez(T.k); if (G.sweep) G.sweep(e); const f = Math.tan(cam.fov * Math.PI / 360), D = Math.min(G.h / 2 / f, G.w / 2 / (f * cam.aspect)) * 0.985; if (!T.p) { T.p = cam.position.clone(); T.q = cam.quaternion.clone(); }
    _p1.copy(G.n).multiplyScalar(D + 0.05).add(g.position); cam.position.lerpVectors(T.p, _p1, e); cam.quaternion.slerpQuaternions(T.q, g.quaternion, Math.min(1, e * 1.15)); L.tripT = (L.tripT || new THREE.Vector3()).lerpVectors(w.eye && w.eye.k > 0 ? L.eyeT : L.tgt, g.position, e);
    if (T.k > 0.3 && !T.gone) { T.gone = true; show(false); gfx.fx.sparkle(L.tgt.clone(), 30, '#fff2a8'); }
    return;
  }
  // the other side: first exactly the picture, then the camera goes to its place behind the hero, who jumps out of the frame
  if (!(wipe.busy && wipe.st !== 'out')) T.t += dt; const C = cardCam(T.id, w), a = innerWidth / Math.max(1, innerHeight), f0 = Math.tan(C.fov * Math.PI / 360), fov = 2 * Math.atan(a > 1.6 ? f0 * 1.6 / a : f0) * 180 / Math.PI, k = ez(Math.max(0, Math.min(1, (T.t - 0.35) / 1.55))), fall = LEVELS[App.level] && LEVELS[App.level].begin === 'fall', B = w.picBack;
  _p1.set(...C.p); _t1.set(...C.t); _m0.lookAt(_p1, _t1, _up.set(0, 1, 0)); _q0.setFromRotationMatrix(_m0); const cf = cam.fov; cam.position.lerpVectors(_p1, cam.position, k); _vp.copy(cam.position); cam.quaternion.slerpQuaternions(_q0, cam.quaternion, k); cam.fov = fov + (cf - fov) * k; L.tripT = (L.tripT || new THREE.Vector3()).lerpVectors(_t1, L.tgt, k);
  // everybody waits inside until the picture has come to life
  const go = fall ? 1.15 : 0.5; if (T.t < go) { if (!T.hid) { T.hid = true; show(false); } if (App.mode !== 'client') w.players.forEach((p, i) => { const s = w.spawnPoint(w.cp, p.slot), q = B && !fall ? { x: B.c.x + B.n.x * 0.6 + (i % 2 ? 0.5 : -0.5) * (i ? 1 : 0), y: B.c.y - 0.2, z: B.c.z + B.n.z * 0.6 } : s; p.body.setTranslation({ x: q.x, y: q.y + (B && !fall ? 0 : 0), z: q.z }, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); p.hands.forEach((h, j) => { h.setTranslation({ x: q.x + (j ? 0.4 : -0.4), y: q.y, z: q.z }, true); h.setLinvel({ x: 0, y: 0, z: 0 }, true); }); p.readCur(); p.savePrev(); }); }
  else if (T.hid) { T.hid = false; show(true); if (B && !fall) { sfx('outPic', B.c); gfx.fx.sparkle(B.c.clone().addScaledVector(B.n, 0.5), 26, '#fff2a8'); if (App.mode !== 'client') for (const p of w.players) { const s = w.spawnPoint(w.cp, p.slot), c = p.body.translation(), T1 = B.high ? 0.78 : 0.58, v = { x: (s.x - c.x) / T1, y: (s.y - 0.5 - c.y) / T1 + 9 * T1, z: (s.z - c.z) / T1 }; p.body.setLinvel(v, true); p.hands.forEach(h => h.setLinvel(v, true)); p.vel.set(v.x, v.y, v.z); p.launched = 0.5; p.facing = Math.atan2(v.x, v.z); } } }
  if (T.title != null && T.t > 0.55) { showTitle(T.title); T.title = null; } if (T.t > 1.95) { App.trip = null; L.tripT = null; }
}
// the rooms of the house hang together: no result page and no menu in between. How it went is told on the way into the next room
function houseNext(awards) {
  if (App.done || App.shot) return; App.done = true; App.doneT = 99; const def = LEVELS[App.level], id = def.id, w = App.world, tm = App.levelTime, nx = chainNext(App.level), to = nx >= 0 ? LEVELS[nx].id : null, inside = HOUSE.includes(to), res = award() || [], run = progress.hrun || (progress.hrun = { t: {}, f: 0 });
  sfx('finish'); for (const v of w.views.values()) gfx.fx.confetti(v.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 50); run.t[id] = Math.round(tm); run.f += myFalls2();
  if (App.mode !== 'client') { if (!progress.best[id] || tm < progress.best[id]) progress.best[id] = Math.round(tm); if (nx >= 0) progress.cp = { lv: nx, cp: 0 }; } saveProgress();
  const all = HOUSE.every(q => run.t[q] != null), sum = HOUSE.reduce((n, q) => n + (run.t[q] || 0), 0), who = App.roster.filter(r => !r.away && !r.mate), end = inside ? null : { t: t('houseDone'), s: all ? t('houseSum', { t: fmtTime(sum), n: run.f }) : '', go: App.mode === 'client' ? '' : t('cont') };
  setTimeout(() => { if (App.world !== w || App.screen === 'menu') return; $('#awards').hidden = true; passTo(id, inside ? to : null, { end, chips: res.map(([k, on, s]) => [ic(k), s, on]), aw: who.length > 1 ? awardHTML(awards) : '' }, () => { if (App.mode === 'client' || App.world !== w || nx < 0) return; startLevel(nx, { intro: false, seamless: true }); }); }, 900);
}
function passTo(from, to, o, then) { const k = HOUSE.indexOf(to); wipe.end(); sfx('whee'); pass.go(Object.assign({ from, to, room: to ? t('roomNo', { n: k + 1, m: HOUSE.length }) : '', name: to ? t('lv_' + to) : '', colors: App.roster.filter(r => !r.away && !r.mate).map(r => r.color) }, o), then); }
function levelDone(awards) {
  if (LEVELS[App.level] && HOUSE.includes(LEVELS[App.level].id) && App.fromWorld == null) { houseNext(awards); return; }
  if (LEVELS[App.level] && LEVELS[App.level].run) { runDone(); return; }
  if (App.world && (App.world.road || App.world.picGate)) { seamlessNext(); return; }
  if (App.done || App.shot) return; App.done = true; App.doneT = awards && awards.length ? 9 : 6;
  const w = App.world; sfx('finish');
  for (const v of w.views.values()) gfx.fx.confetti(v.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 50);
  const tm = App.levelTime;
  if (App.mode !== 'client') {
    if (LEVELS[App.level].story) progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, App.level + 2));
    const id = LEVELS[App.level].id; if (!progress.best[id] || tm < progress.best[id]) progress.best[id] = Math.round(tm);
    saveProgress();
  }
  const el = $('#done'); el.innerHTML = `${esc(LEVELS[App.level].id === 'lighthouse' ? t('finale') : t('done'))}<small>${esc(t('time', { t: fmtTime(tm) }))}</small>`; el.hidden = false;
  el.style.top = awards && awards.length ? '32%' : ''; showAwards(awards);
}
function showAwards(list) {
  const box = $('#awards'); if (!list || !list.length) { box.hidden = true; return; }
  const who = slot => App.roster.find(r => r.slot === slot) || null;
  box.innerHTML = awardHTML(list);
  box.hidden = false;
}
function awardHTML(list) {
  const who = slot => App.roster.find(r => r.slot === slot) || null;
  return (list || []).slice(0, 3).map(([slot, id, v], i) => { const r = who(slot); const name = r ? r.name : t('player', { n: slot + 1 });
    return `<div class="aw" style="animation-delay:${0.5 + i * 0.35}s"><span class="ic">${AW_ICON[id] || '🏅'}</span><span class="dot" style="background:${r ? r.color : '#ccc'}"></span><div>${esc(t('aw_' + id))}<small>${esc(name)} · ${esc(t('awv_' + id, { n: v }))}</small></div></div>`; }).join('');
}
function afterDone() {
  $('#done').hidden = true; $('#awards').hidden = true; $('#done').style.top = '';
  if (App.mode === 'client') return;
  const def = LEVELS[App.level];
  if (App.fromWorld != null && !def.world) { const st = App.fromWorld; cine.fade('#ffffff', 1, 0.5).then(() => startWorld({ station: st })); return; }
  if (def.chain) { const nx = chainNext(App.level), id = def.id; if (id === 'gallery') { progress.done = true; progress.cp = null; saveProgress(); if (sceneAfter(id)) toScene(id, credits); else credits(); return; } coverFor(nx, () => { if (App.world === null || App.screen === 'menu') { wipe.end(); return; } if (nx >= 0) startLevel(nx, { intro: false }); else startWorld({ station: stationOf(id) }); }); return; }
  if (def.party === 'duo') { const i = DUOS.findIndex(q => q.id === def.id), nx = DUOS[i + 1]; if (nx) startLevel(LEVELS.findIndex(q => q.id === nx.id)); else { exitLock(); duoScreen(App.mode === 'host' ? lobbyScreen : App.mode === 'local' ? () => localLobby(true) : goMenu); } return; }
  if (def.free) { levelsScreen(App.mode === 'host' ? 'host' : App.mode === 'local' ? 'local' : 'solo'); return; }
  const nx = nextStory(App.level);
  if (nx < 0) { finaleScreen(); return; }
  progress.cp = { lv: nx, cp: 0 }; saveProgress();
  startLevel(nx);
}

/* ---------------- daily parkour, endless climb, full version ---------------- */
function dayNum(d = new Date()) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
function dayUTC(n) { return Date.UTC(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100); }
function dailyNo(n) { return Math.max(1, Math.round((dayUTC(n) - Date.UTC(2026, 11, 15)) / 864e5) + 1); }
function shareText(text) {
  const done = () => toast('📋 ' + t('copied'), 1600);
  if (navigator.share && touch.on) navigator.share({ text }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => toast(text, 6000)); else toast(text, 6000);
}
function runDone() {
  if (App.done) return; App.done = true; App.doneT = 99; sfx('finish');
  const def = LEVELS[App.level], w = App.world, tm = App.levelTime;
  for (const v of w.views.values()) gfx.fx.confetti(v.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 60);
  const me = App.locals[0] && w.players.find(p => p.id === App.locals[0].id), falls = me ? me.stats.falls | 0 : null;
  let head, big, sub = '', share;
  if (def.run === 'daily') {
    const day = App.runSeed, D = progress.daily || (progress.daily = {}), no = dailyNo(day);
    if (D.last !== day) { D.streak = D.last && dailyNo(D.last) === no - 1 ? (D.streak | 0) + 1 : 1; D.last = day; }
    if (D.day !== day) { D.day = day; D.best = tm; } else if (!(D.best <= tm)) D.best = tm;
    saveProgress();
    head = '🏁 ' + t('lv_daily') + ' #' + no; big = '⏱ ' + fmtRace(tm);
    sub = [falls != null ? '💥 ' + t('falls', { n: falls }) : '', '🏆 ' + t('runBest') + ': ' + fmtRace(D.best), '🔥 ' + t('streak', { n: D.streak })].filter(Boolean).join(' · ');
    share = `Paytak 🧗 ${t('lv_daily')} #${no}\n⏱ ${fmtRace(tm)}${falls != null ? ' · 💥 ' + falls : ''} · 🔥 ${D.streak}\n${t('shareTry')} ${STORE_URL}`;
  } else {
    const h = Math.floor(App.runBest || 0); progress.endless = Math.max(progress.endless | 0, h); saveProgress();
    head = '🏔️ ' + t('summit'); big = h + ' m'; sub = '⏱ ' + fmtRace(tm) + (falls != null ? ' · 💥 ' + t('falls', { n: falls }) : '');
    share = `Paytak 🏔️ ${t('lv_endless')}: ${h} m ⏱ ${fmtRace(tm)}\n${t('shareTry')} ${STORE_URL}`;
  }
  setTimeout(() => {
    if (App.world !== w) return;
    App.screen = 'rundone'; exitLock();
    const ctrl = App.mode !== 'client';
    panel(`<h2>${esc(head)}</h2><div class="code" style="font-size:44px">${esc(big)}</div><div class="small" style="font-size:14px;margin:4px 0 10px">${esc(sub)}</div>
      ${btn('bShare', '📤 ' + esc(t('share')), 'primary', 'data-focus')}${ctrl ? btn('bAgain', '🔁 ' + esc(t(def.run === 'daily' ? 'again' : 'newTower'))) : ''}${btn('bMenuR', esc(t('menu')))}`);
    on('#bShare', () => shareText(share));
    on('#bAgain', () => startLevel(App.level));
    on('#bMenuR', () => { if (App.mode === 'host') broadcast({ t: 'menu' }); goMenu(); });
  }, 1600);
}
let runHudT = 0;
function runHud(dt) {
  const el = $('#runbox'), w = App.world, def = LEVELS[App.level], on = !!(w && def && def.run && (App.screen === 'game' || App.screen === 'pause') && !App.shot);
  if (el.hidden !== !on) el.hidden = !on; if (!on) return;
  if (def.run === 'endless') {
    const L = App.locals[0], v = L && w.views.get(L.id), h = v ? Math.max(0, v.root.position.y) : 0;
    if (h > (App.runBest || 0)) App.runBest = h;
    if (App.runBest > (progress.endless | 0) + 1 && (App.runSaveT = (App.runSaveT || 0) - dt) <= 0) { progress.endless = Math.floor(App.runBest); saveProgress(); App.runSaveT = 3; }
  }
  if ((runHudT -= dt) > 0) return; runHudT = 0.1;
  if (def.run === 'daily') { const D = progress.daily || {}, best = D.day === App.runSeed ? D.best : 0; el.innerHTML = `⏱ ${fmtRace(App.levelTime)}<small>📅 #${dailyNo(App.runSeed)}${best ? ' · 🏆 ' + fmtRace(best) : ''}</small>`; }
  else { const L = App.locals[0], v = L && w.views.get(L.id), h = v ? Math.max(0, v.root.position.y) : 0; el.innerHTML = `🏔️ ${Math.floor(h)} m<small>🏆 ${t('runBest')}: ${Math.max(progress.endless | 0, Math.floor(App.runBest || 0))} m</small>`; }
}

/* ---------------- open world ---------------- */
// the island and survival are being rebuilt: their doors stay shut until they are as good as the rest
const SOON = !QS.get('all'); const soonSay = () => { sfx('click'); toast('🔧 ' + t('soon') + ': ' + t('soonTxt')); };
function startWorld(o = {}) { if (SOON && !App.shot) { goMenu(); soonSay(); return; } startLevel(WORLD_N, { at: o.station }); }
function placeInWorld(w, at) {
  let base = null; App.worldYaw = null;
  const st = at != null ? w.stations[at] : null;
  if (st) { const x = st.x - Math.sin(st.yaw) * 7.5, z = st.z - Math.cos(st.yaw) * 7.5; base = { x, y: terrain().at(x, z) + 1.3, z }; App.worldYaw = st.yaw; }
  else if (w.city) { const q = progress.ipos; if (Array.isArray(q) && App.mode !== 'client' && q.every(isFinite) && Math.abs(q[0]) < 380 && Math.abs(q[2]) < 380) { base = { x: q[0], y: Math.max(q[1], w.T.at(q[0], q[2]) + 0.7), z: q[2] }; App.worldYaw = typeof progress.iyaw === 'number' ? progress.iyaw : null; } }
  else if (Array.isArray(progress.wpos) && App.mode !== 'client') { const [x, y, z] = progress.wpos; if (isFinite(x) && isFinite(y) && isFinite(z) && Math.abs(x) < 600 && Math.abs(z) < 600) { base = { x, y: Math.max(y, terrain().at(x, z), 0) + 1.2, z }; App.worldYaw = typeof progress.wyaw === 'number' ? progress.wyaw : null; } }
  if (!base) return;
  w.players.forEach((p, i) => p.teleport(base.x + (i % 2) * 1.5 - 0.75, base.y + 0.3, base.z + Math.floor(i / 2) * 1.5));
}
function enterStation(si) {
  const w = App.world, st = w && w.stations[si]; if (!st || App.screen !== 'game' || App.entering) return;
  saveWorldPos(); App.entering = true; engineSet(null); App.engOn = false;
  cine.fade('#ffffff', 1, 0.55).then(() => { App.entering = false; if (App.world === w) startLevel(st.lv, { fromWorld: si }); });
}
function worldGoal(w) {
  if (w.city) return null;
  if (w.surv) { const S = w.surv; if (S.radioFixed) return null; if (S.parts >= 3) return S.radio; const L = App.locals[0], v = L && w.views.get(L.id); if (!v) return null; const p = v.root.position; let best = null, bd = 1e9; for (const c of S.crates) if (c.kind === 1 && !c.open && c.h <= 0) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } } return best; }
  const want = Math.max(0, Math.min(progress.unlocked - 1, WORLD_N - 1)); const st = w.stations.find(s => s.lv === want) || w.stations[0]; return st ? { x: st.x, y: st.y, z: st.z } : null; }
function saveWorldPos() { if (App.world && App.world.saga) return;
  const w = App.world; if (!w || !w.open || w.surv || App.mode === 'client' || App.shot) return;
  const L = App.locals[0], p = L && w.players.find(q => q.id === L.id); if (!p) return;
  const at = [p.cur.p.x, p.cur.p.y, p.cur.p.z].map(q => Math.round(q * 10) / 10); if (w.city) { if (w.safeSpot && !w.safeSpot(p.cur.p)) return; progress.ipos = at; progress.iyaw = Math.round(L.yaw * 100) / 100; saveProgress(); return; }
  progress.wpos = [Math.round(p.cur.p.x * 10) / 10, Math.round(p.cur.p.y * 10) / 10, Math.round(p.cur.p.z * 10) / 10]; progress.wyaw = Math.round(L.yaw * 100) / 100; saveProgress();
}
function nearVehicleAt(w, p) { for (const v of w.vehicles) { const c = v.tr.cur.p; if (Math.hypot(c.x - p.x, c.z - p.z) < (v.kind === 'boat' ? 3.7 : v.kind === 'heli' ? 3.6 : 3.3) && Math.abs(c.y - p.y) < 2.6 && v.seats.some(q => !q)) return v; } return null; }
function vehSpeed(v, dt) { if (App.mode !== 'client') return v.speed(); const m = v.mesh; if (!v._lp) v._lp = m.position.clone(); const d = m.position.distanceTo(v._lp) / Math.max(dt, 1e-3); v._lp.copy(m.position); v._sp = (v._sp || 0) + (d - (v._sp || 0)) * 0.15; return v._sp; }
let hudT = 0, wposT = 0, miniBase = null;
function survHud(w, dt = 0.016) {
  let el = $('#svHud'); if (!el) { el = document.createElement('div'); el.id = 'svHud'; document.body.appendChild(el); }
  let bar = $('#svBar'); if (!bar) { bar = document.createElement('div'); bar.id = 'svBar'; bar.innerHTML = '<div class="slots"></div><div class="res"></div>'; document.body.appendChild(bar); bar.addEventListener('pointerdown', e => { const sl = e.target.closest('.slot'); if (sl) { App.selReq = +sl.dataset.i; e.preventDefault(); e.stopPropagation(); } }); }
  let kh = $('#svKeys'); if (!kh) { kh = document.createElement('div'); kh.id = 'svKeys'; document.body.appendChild(kh); }
  let sc = $('#scope'); if (!sc) { sc = document.createElement('div'); sc.id = 'scope'; sc.hidden = true; document.body.appendChild(sc); }
  let bb = $('#svBoss'); if (!bb) { bb = document.createElement('div'); bb.id = 'svBoss'; bb.style.cssText = 'position:fixed;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);z-index:6;width:min(420px,60vw);pointer-events:none;font:900 14px system-ui,sans-serif;color:#fff;text-align:center;text-shadow:0 2px 6px #000'; document.body.appendChild(bb); }
  let ub = $('#svUse'); if (!ub) { ub = document.createElement('div'); ub.id = 'svUse'; ub.style.cssText = 'position:fixed;left:50%;top:58%;transform:translateX(-50%);z-index:6;width:120px;height:10px;border-radius:6px;background:rgba(0,0,0,.45);overflow:hidden;pointer-events:none;box-shadow:0 0 0 2px rgba(255,255,255,.7)'; ub.innerHTML = '<div style="height:100%;width:0;background:linear-gradient(90deg,#ffd35a,#7dff9a)"></div>'; document.body.appendChild(ub); }
  const S = w && w.surv, on = !!(S && (App.screen === 'game' || App.screen === 'pause') && !App.shot);
  if (el.hidden !== !on) el.hidden = !on; bar.hidden = !on; if (document.body.classList.contains('svon') !== on) document.body.classList.toggle('svon', on); survHudExtra(S, on && App.locals.length > 1);
  if (!on) { bb.hidden = true; ub.hidden = true; kh.hidden = true; sc.hidden = true; return; }
  const L = App.locals[0], id = L ? L.id : 1, d = S.info(id), day = !S.isNight;
  const left = day ? Math.max(0, Math.ceil(150 - S.clock)) : Math.max(0, Math.ceil(260 - S.clock));
  const goal = S.endless ? (S.parts >= 3 && !S.radioFixed ? t('svGoalRepair') : t('svGoalEndless', { n: progress.svBest | 0 }) + (S.radioFixed ? '' : ' · 📻 ' + S.parts + '/3')) : S.radioFixed ? (S.night >= 5 ? t('svGoalShip') : t('svGoalHold', { n: 5 })) : S.parts >= 3 ? t('svGoalRepair') : t('svGoalParts', { n: S.parts, m: 3 });
  const W = gfx.weather ? (WX_ICON[gfx.weather.type] || '') : '';
  let mates = ''; for (const r of App.roster) { if (r.id === id || r.away) continue; const m = S.info(r.id); mates += `<div class="svmate"><span style="color:${r.color}">●</span> ${esc(r.name || t('player', { n: r.slot + 1 }))} ${m.down > 0 ? '💀 ' + m.down + 's' : '❤️'.repeat(Math.max(0, m.hp)) || '🖤'}</div>`; }
  if (d.kills > (App.svKills | 0)) { if (App.svKillsW === w) achStat('kills', d.kills - (App.svKills | 0), 50, 'kills'); App.svKills = d.kills; App.svKillsW = w; } else if (App.svKillsW !== w) { App.svKills = d.kills; App.svKillsW = w; }
  if ((d.tools & 127) === 127) achGrant('master');
  const tut = survTutorial(S, d), dg = S.dogOf ? S.dogOf(id) : null;
  const sbar = (cls, ic, v, max) => `<div class="svbar ${cls}${v <= max * 0.3 ? ' low' : ''}"><i>${ic}</i><s><b style="width:${Math.max(0, Math.min(100, v / max * 100)).toFixed(0)}%"></b></s><u>${Math.ceil(v)}</u></div>`;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const html = sbar('hp', '❤️', d.hp, 6) + sbar('hu', '🍗', d.hunger, 6) + sbar('wa', '💧', d.water ?? 6, 6) +
    `<div class="svline"><span class="${day ? 'day' : 'night'}">${day ? '☀️ ' + esc(t('svDay', { n: S.night + 1 })) : '🌙 ' + esc(S.endless ? t('svNightE', { n: S.night }) : t('svNightN', { n: S.night, m: 5 }))} · ${clock}</span><span>${W}</span><span>💖 ${S.lives}</span>${dg ? `<span>🐕 ${'🧡'.repeat(Math.max(0, Math.ceil((dg.hp | 0) / 2)))}${dg.ko > 0 ? '💤' : ''}</span>` : ''}<span style="opacity:.7">${['🌱', '⚔️', '💀'][S.diff] || ''}</span></div>` +
    `<div class="svgoal">${S.endless && (S.radioFixed || S.parts < 3) ? '♾️' : S.radioFixed ? '🚢' : '📻'} ${esc(goal)}</div>${tut ? `<div class="svtut">🎯 ${esc(tut)}</div>` : ''}${mates}${d.down > 0 ? `<div style="color:#ff8a8a;margin-top:4px">💀 ${esc(t('svDowned', { n: d.down }))}</div>` : ''}`;
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
  // the hotbar: what you can hold, the one in your hands lit up; your stock underneath
  const inv = d.inv || [], sel = (L && L.sel) | 0;
  const slots = HELD.map((h, i) => owns(d, i) ? `<div class="slot${sel === i ? ' on' : ''}" data-i="${i}" title="${esc(t(h.key))}"><small>${i + 1}</small>${h.icon}${i === 3 ? `<em>${inv[6] | 0}</em>` : i === 4 ? `<em>${inv[8] | 0}</em>` : ''}</div>` : '').join('');
  const RES = [['🪵', 0], ['🪨', 1], ['🫐', 2], ['🥩', 3], ['🍖', 4], ['🧴', 5], ['🟫', 7]];
  const res = RES.filter(([, i]) => (inv[i] | 0) > 0 || i < 2).map(([ic, i]) => `<span>${ic} ${inv[i] | 0}</span>`).join('') + (d.tools & 32 ? '<span>🦺</span>' : '') + (d.tools & 64 ? '<span>🏮</span>' : '') + `<span style="opacity:.75">${['🪓', '⛏️', '🎣'].filter((x, k) => d.tools & [1, 2, 8][k]).join('')}</span>`;
  const bh2 = slots + '|' + res; if (bar._h !== bh2) { bar._h = bh2; bar.firstChild.innerHTML = slots; bar.lastChild.innerHTML = res; }
  // key hints for the first minute (and whenever H is pressed)
  if (keyEdge('KeyH')) App.svKeysT = 12; if (App.svKeysT == null) App.svKeysT = settings.hints ? 60 : 0; App.svKeysT -= dt;
  const kt = devKind() === 'km' && !touch.on ? t('svKeys8') : devKind() === 'gp' ? t('svPad8') : '';
  kh.hidden = !kt || App.svKeysT <= 0; if (!kh.hidden && kh._h !== kt) { kh._h = kt; kh.textContent = kt; }
  // the rifle's scope
  sc.hidden = !(sel === 4 && owns(d, 4) && !mySeat(L));
  const stc = $('#starc'); if (stc) stc.style.visibility = 'hidden';
  const bh = S.boss ? [Math.max(0, S.boss.hp), S.boss.maxHp] : S.bossHp; bb.hidden = !bh;
  if (bh) { const hb = `👑 ${esc(t('svBoss'))}<div style="margin-top:4px;height:12px;border-radius:7px;background:rgba(0,0,0,.5);overflow:hidden;box-shadow:0 0 0 2px rgba(255,255,255,.6)"><div style="height:100%;width:${Math.round(bh[0] / bh[1] * 100)}%;background:linear-gradient(90deg,#ff4d4d,#ffb347)"></div></div>`; if (bb._h !== hb) { bb._h = hb; bb.innerHTML = hb; } }
  ub.hidden = !(d.useK > 0.02 && d.useK < 1); if (!ub.hidden) ub.firstChild.style.width = Math.round(d.useK * 100) + '%';
}
const SV_TOOLS = ['🪓', '⛏️', '🗡️', '🎣', '🏹', '🦺', '🏮'], SV_BITS = [1, 2, 4, 8, 16, 32, 64];
/* ---------------- achievements (saved with your progress) ---------------- */
const ACH = [['night1', '🌙'], ['hard', '💀'], ['win', '🚢'], ['radio', '📻'], ['king', '👑'], ['kills', '🧟'], ['wolf', '🐺'], ['fish', '🐟'], ['cook', '🍖'], ['trees', '🪓'], ['build', '🧱'], ['master', '🎒'], ['dog', '🐕'], ['endless', '♾️'], ['gifts', '🎁']];
const giftList = () => progress.giftSeason === festSeason() ? (progress.gifts || []) : [];
function achGrant(id) { if (App.shot) return; const A = progress.ach || (progress.ach = {}); if (A[id]) return; A[id] = Date.now(); saveProgress(); setTimeout(() => sfx('finish'), 200); const a = ACH.find(x => x[0] === id); toast((a ? a[1] + ' ' : '🏆 ') + t('achGot', { a: t('ach_' + id) }), 3800); }
function achStat(k, n, goal, id) { if (App.shot) return; const S = progress.ast || (progress.ast = {}); S[k] = (S[k] | 0) + n; saveProgress(); if (S[k] >= goal) achGrant(id); }
function achScreen(back) {
  const A = progress.ach || {}, st = progress.ast || {}, prog = { kills: [st.kills, 50], cook: [st.cook, 10], trees: [st.trees, 25], build: [st.built, 50] };
  panel(`<h2>🏆 ${esc(t('achT'))} <small>${Object.keys(A).length}/${ACH.length}</small></h2><div class="achs">${ACH.map(([id, ic]) => { const got = !!A[id], pr = prog[id]; return `<div class="ach${got ? ' got' : ''}"><span class="ai">${got ? ic : '🔒'}</span><span class="an"><b>${esc(t('ach_' + id))}</b><small>${esc(t('achd_' + id))}${!got && pr ? ` · ${Math.min(pr[0] | 0, pr[1])}/${pr[1]}` : ''}</small></span></div>`; }).join('')}</div>${btn('bBack', esc(t('back')), '', 'data-focus')}`, { wide: true });
  on('#bBack', () => back());
}
function svStats(S, d, small, id) {
  const n = (ic, v, show = true) => show ? `${ic} ${v} &nbsp; ` : '', inv = d.inv || [], dg = id != null && S.dogOf ? S.dogOf(id) : null;
  const dogH = dg ? ` &nbsp;🐕<span style="letter-spacing:-2px">${'🧡'.repeat(Math.max(0, Math.ceil((dg.hp | 0) / 2)))}</span>${dg.ko > 0 ? '💤' : ''}` : '';
  const tools = SV_TOOLS.map((ic, i) => (d.tools & SV_BITS[i]) ? `<span>${ic}</span>` : (i < 3 ? `<span style="opacity:.25">${ic}</span>` : '')).join('');
  return `<div${small ? ' style="font-size:12px"' : ''}>${'❤️'.repeat(Math.max(0, d.hp))}${'🖤'.repeat(Math.max(0, 6 - d.hp))} <span style="letter-spacing:-2px">${'🍗'.repeat(Math.max(0, Math.ceil(d.hunger)))}</span> <span style="letter-spacing:-2px">${'💧'.repeat(Math.max(0, Math.ceil(d.water ?? 6)))}</span>${dogH}</div><div${small ? ' style="font-size:12px"' : ''}>${n('🪵', inv[0])}${n('🪨', inv[1])}${n('🫐', inv[2])}${n('🥩', inv[3], inv[3] > 0)}${n('🍖', inv[4], inv[4] > 0)}${n('🧴', inv[5])}${n('➶', inv[6], inv[6] > 0 || (d.tools & 16))}${n('🟫', inv[7], inv[7] > 0)}${tools}${small ? '' : ' &nbsp; 💖 ' + S.lives}</div>`;
}
// same-screen co-op: every extra player gets a small status box in the corner of their own view
function survHudExtra(S, on) {
  const vs = views(); App.svHuds = App.svHuds || [];
  for (let i = 1; i < 4; i++) {
    let el = App.svHuds[i]; const L = App.locals[i], show = on && L && vs[i];
    if (!el) { if (!show) continue; el = App.svHuds[i] = document.createElement('div'); el.style.cssText = 'position:fixed;z-index:6;background:rgba(14,18,30,.62);border-radius:12px;padding:5px 9px;font:800 13px system-ui,sans-serif;color:#fff;line-height:1.45;pointer-events:none'; document.body.appendChild(el); }
    el.hidden = !show; if (!show) continue;
    const r = vs[i]; el.style.left = (r.x * innerWidth + 10) + 'px'; el.style.top = ((1 - r.y - r.h) * innerHeight + 10) + 'px';
    const d = S.info(L.id), html = `<span style="color:${(App.roster.find(q => q.id === L.id) || {}).color || '#fff'}">●</span> ${svStats(S, d, true, L.id)}${d.down > 0 ? '💀 ' + d.down + 's' : ''}`; if (el._h !== html) { el._h = html; el.innerHTML = html; }
  }
}
// first games: a few small goals that teach the basics
const SV_TUT = [d => d.inv[0] >= 5, d => d.inv[1] >= 3, d => d.tools & 1, (d, S) => [...S.blocks.values()].some(b => b.t === 5), (d, S) => S.stats.crates >= 1, () => App.svDrank, (d, S) => S.night >= 1 && !S.isNight];
function survTutorial(S, d) {
  const i = progress.svTut | 0; if (!settings.hints || i >= SV_TUT.length || App.mode === 'client' && !d) return '';
  if (SV_TUT[i](d, S)) { progress.svTut = i + 1; saveProgress(); sfx('coin', null, 0, 3); if (progress.svTut >= SV_TUT.length) toast('🎓 ' + t('svTDone'), 3500); return ''; }
  return t('svT' + i, { n: Math.min(d.inv[0], 5), m: Math.min(d.inv[1], 3), k: devKind() === 'touch' ? '🔨' : devKind() === 'gp' ? '◀' : 'Tab' });
}
/* ---------------- survival: difficulty, saved games, crafting ---------------- */
const svLoad = () => { const o = store.get('sv7', null); return o && o.v === 7 ? o : null; };
function svSave() { const w = App.world, S = w && w.surv; if (!S || App.mode === 'client' || App.shot || S.over || !S.livesSet) return; store.set('sv7', S.serialize()); }
function svClear() { try { localStorage.removeItem('paytak:sv7'); } catch (e) {} }
function survScreen(mode, back) {
  const sv = svLoad(), dn = ['svEasy', 'svNormal', 'svHard'], rec = progress.svBest | 0;
  panel(`<h2>🧟 ${esc(t('survival'))}</h2>
    ${sv ? btn('bSvCont', '▶ ' + esc(t('svContinue', { n: sv.night + (sv.isNight ? 0 : 1) })) + ' <small>' + esc(sv.endless ? '♾️ ' + t('svEndless') : t(dn[sv.diff] || dn[1])) + '</small>', 'primary', 'data-focus') : ''}
    <div class="small" style="margin:8px 0 4px">${esc(t(sv ? 'svNewGame' : 'svChooseDiff'))}</div>
    <div class="row">${btn('bSvE', '🌱 ' + esc(t('svEasy')), 'green')}${btn('bSvN', '⚔️ ' + esc(t('svNormal')), sv ? 'blue' : 'primary', sv ? '' : 'data-focus')}${btn('bSvH', '💀 ' + esc(t('svHard')))}</div>
    <div class="small">${esc(t('svDiffTip'))}</div>${btn('bSvX', '♾️ ' + esc(t('svEndless')) + (rec ? ' <small>' + esc(t('svRecordN', { n: rec })) + '</small>' : ''), 'blue')}<div class="small">${esc(t('svEndlessTip'))}</div>${btn('bAch', '🏆 ' + esc(t('achT')) + ' · ' + Object.keys(progress.ach || {}).length + '/' + ACH.length)}${btn('bBack', esc(t('back')))}`);
  on('#bAch', () => achScreen(() => survScreen(mode, back)));
  const go = (diff, load, endless) => { if (mode === 'solo') { App.mode = 'solo'; App.roster = [me()]; } settings.svDiff = diff; saveSettings(); if (!load) svClear(); startLevel(SURV_N, { svDiff: diff, svEndless: !!endless, sv: load ? sv : null }); };
  on('#bSvCont', () => go(sv.diff, true)); on('#bSvE', () => go(0)); on('#bSvN', () => go(1)); on('#bSvH', () => go(2)); on('#bSvX', () => go(1, false, true)); on('#bBack', () => back());
}
function myPlayerSurv() { const w = App.world, L = App.locals[0]; return w && L ? w.players.find(q => q.id === L.id) : null; }
function doCraft(L, i) {
  const w = App.world, S = w && w.surv; if (!S || !L) return;
  if (App.mode === 'client') { L.cqSeq = ((L.cqSeq | 0) + 1) & 1023; L.cq = (L.cqSeq << 5) | i; return; }
  const p = w.players.find(q => q.id === L.id); if (p) S.craft(p, i);
}
function craftScreen() {
  const w = App.world; if (!w || !w.surv || App.screen !== 'game') return;
  App.screen = 'craft'; App.paused = App.mode === 'solo' || App.mode === 'local'; exitLock(); renderCraft();
}
function renderCraft() {
  const S = App.world && App.world.surv; if (!S || App.screen !== 'craft') return;
  const L = App.locals[0], d = S.info(L ? L.id : 1), inv = d.inv || [];
  const items = [['🪵', 'svWood', 0], ['🪨', 'svStone', 1], ['🫐', 'svBerries', 2], ['🥩', 'svRaw', 3], ['🍖', 'svCooked', 4], ['🧴', 'svBottles', 5], ['➶', 'svArrowsN', 6], ['🟫', 'svHides', 7], ['🔸', 'svAmmo', 8]];
  const cost = c => [c[0] ? c[0] + '🪵' : '', c[1] ? c[1] + '🪨' : '', c[2] ? c[2] + '🟫' : ''].filter(Boolean).join(' ');
  const rows = RECIPES.map((r, i) => { const own = r.bit && (d.tools & r.bit), can = inv[0] >= r.cost[0] && inv[1] >= r.cost[1] && inv[7] >= r.cost[2]; return `<div class="crow${own ? ' own' : ''}"><span class="ci">${r.icon}</span><span class="cn"><b>${esc(t(r.key))}</b><small>${esc(t(r.key + 'D'))}</small></span>${own ? '<span class="cok">✓</span>' : btn('bCr' + i, cost(r.cost), can ? 'primary' : '', can ? '' : 'disabled')}</div>`; }).join('');
  panel(`<div class="chead"><h2>🎒 ${esc(t('svBag'))}</h2>${btn('bBack', '✕', '', 'data-focus aria-label="close"')}</div><div class="cinv">${items.map(([ic, k, i]) => `<div><span>${ic}</span><b>${inv[i] | 0}</b><small>${esc(t(k))}</small></div>`).join('')}</div>
    <h3 style="margin:10px 0 4px">✋ ${esc(t('svHoldT'))}</h3><div class="row" style="flex-wrap:wrap;gap:6px">${HELD.map((h, i) => owns(d, i) ? btn('bHd' + i, h.icon + ' ' + esc(t(h.key)), (L && (L.sel | 0) === i) ? 'primary' : '') : '').join('')}</div>
    <h3 style="margin:10px 0 4px">🏠 ${esc(t('svBuildT'))}</h3><div class="row" style="flex-wrap:wrap;gap:6px">${btn('bBd6', '🚪 ' + esc(t('svDoor')) + ' <small>2🪵</small>', inv[0] >= 2 ? 'blue' : '')}${btn('bBd7', '🟫 ' + esc(t('svRoof')) + ' <small>1🪵</small>', inv[0] >= 1 ? 'blue' : '')}</div><div class="small">${esc(t('svBuildTip'))}</div>
    <h3 style="margin:10px 0 4px">🔨 ${esc(t('svCraftT'))}</h3><div class="crafts">${rows}</div><div class="small" style="margin-top:6px">${esc(t('svCraftTip'))}</div>`, { wide: true });
  RECIPES.forEach((r, i) => on('#bCr' + i, () => { doCraft(L, i); setTimeout(renderCraft, App.mode === 'client' ? 250 : 30); }));
  HELD.forEach((h, i) => on('#bHd' + i, () => { if (L) L.sel = i; resume(); }));
  for (const ty of [6, 7]) on('#bBd' + ty, () => { if (L) L.arm = ty; toast((ty === 6 ? '🚪 ' : '🟫 ') + t('svArmed', { k: devKind() === 'gp' ? 'L3' : devKind() === 'touch' ? '🪵' : 'B' }), 2600); resume(); });
  on('#bBack', () => resume());
}
// show where the next block goes while a build key is held
function survPrompt(w, me, myId, k) {
  const S = w.surv;
  for (const [id, vv] of w.views) if (id !== myId && S.info(id).down > 0 && vv.root.position.distanceTo(me) < 2.3) return t('svRevive', { k });
  if (S.nearRadio(me)) return S.radioFixed ? t('svRadioOn') : S.parts >= 3 ? t('svRadio', { k }) : t('svNeedParts', { n: S.parts, m: 3 });
  if (S.crates.some(c => !c.open && c.h <= 0 && Math.hypot(c.x - me.x, c.z - me.z) < 2.2)) return t('svOpen', { k });
  const d = S.info(myId), P = { cur: { p: me }, input: { yaw: (App.locals[0] || {}).yaw }, facing: 0 };
  const dg = S.animals ? S.animals.find(a => a.type === 3 && !a.dead && Math.hypot(a.x - me.x, a.z - me.z) < 2.4) : null;
  if (dg && dg.pet == null) return S.dogOf(myId) ? t('svTameHave') : d.inv && (d.inv[3] > 0 || d.inv[4] > 0) ? t('svTame', { k }) : t('svTameNeed');
  if (d.inv && d.inv[3] > 0 && S.nearFire(me, 2.8)) return t('svCook', { k });
  if (S.nearFresh(me)) return (d.water ?? 6) < 5.8 || (d.inv && d.inv[5] < 3) ? t('svDrink', { k }) : t('svFull');
  if (S.bushes && S.bushes.length && S.nearBush(me)) return t('svBerry', { k });
  if (S.nearRes({ cur: { p: me } })) return t('svGather', { k });
  if (S.facingWater(P) && (d.tools & 8)) return t('svFish', { k });
  if (dg && dg.pet === myId) return t('svPet', { k });
  if (S.facingWater(P)) return me.y < 3.2 && (d.water ?? 6) < 4 ? t('svSalty') : '';
  return '';
}
function survPreview(w) {
  const S = w && w.surv; if (!S) return;
  const L = App.locals[0], v = L && w.views.get(L.id), bk = L && L.input ? L.input.bk | 0 : 0;
  const type = App.screen !== 'game' ? 0 : bk & 1 ? 1 : bk & 2 ? 2 : bk & 4 ? 3 : bk & 16 ? 4 : bk & 512 ? 5 : 0;
  S.setPreview(v ? v.root.position : null, L ? L.yaw : 0, v ? type : 0);
}
function survEnd(win, n) {
  if (App.screen !== 'game' && App.screen !== 'pause') return; App.screen = 'done';
  const S = App.world && App.world.surv, st = S ? S.stats : { kills: 0, built: 0, crates: 0 };
  let best = null; if (S) for (const r of App.roster) { const k = S.info(r.id).kills; if (!best || k > best.k) best = { k, r }; }
  let rec = ''; if (S && S.endless && !App.shot) { if (n > (progress.svBest | 0)) { progress.svBest = n; saveProgress(); rec = '<p>🏅 ' + esc(t('svRecord', { n })) + '</p>'; } else rec = '<p class="small">♾️ ' + esc(t('svRecordN', { n: progress.svBest | 0 })) + '</p>'; }
  exitLock(); if (App.mode !== 'client') svClear(); panel(`<h2>${win ? '🏆 ' + esc(t('svWin')) : '💀 ' + esc(t('svOver'))}</h2><p>${esc(t('svNights', { n }))}</p>${rec}<p class="small">🧟 ${esc(t('svKills', { n: st.kills }))} · 🧱 ${esc(t('svBuilt', { n: st.built }))} · 📦 ${esc(t('svCrates', { n: st.crates }))}${best && App.roster.length > 1 && best.k > 0 ? '<br>🏅 ' + esc(t('svBest', { name: best.r.name || t('player', { n: best.r.slot + 1 }), n: best.k })) : ''}</p>${App.mode !== 'client' ? btn('bAgain', '🔁 ' + esc(t('svAgain')), 'primary', 'data-focus') : ''}${btn('bMenu', esc(t('menu')))}`);
  on('#bAgain', () => startLevel(SURV_N, { svDiff: S ? S.diff : 1, svEndless: !!(S && S.endless) })); on('#bMenu', () => goMenu());
}
function coinHud(w) {
  let el = $('#coinHud'); if (!el) { el = document.createElement('div'); el.id = 'coinHud'; el.style.cssText = 'position:fixed;left:max(14px,env(safe-area-inset-left));top:max(12px,env(safe-area-inset-top));z-index:6;background:rgba(255,255,255,.9);border-radius:14px;padding:6px 12px;font:900 16px system-ui,sans-serif;color:#26324a;box-shadow:0 4px 14px rgba(0,0,0,.15);pointer-events:none'; document.body.appendChild(el); }
  const nc = w && w.coins ? w.coins.length : 0, ng = w && w.golds ? w.golds.length : 0, on = !!((nc || ng) && !w.open && App.screen === 'game' && !App.shot); if (el.hidden !== !on) el.hidden = !on;
  if (on) { const txt = (ng ? '⭐ ' + w.golds.filter(q => q.got || q.had).length + ' / ' + ng : '') + (nc && ng ? '   ' : '') + (nc ? '🪙 ' + w.coinGot + ' / ' + nc : ''); if (el.textContent !== txt) el.textContent = txt; }
}
function updateWorldHud(dt) {
  runHud(dt); powerHud(App.world); coinHud(App.world); survHud(App.world, dt); survPreview(App.world); hsHud(App.world);
  const w = App.world, el = $('#ow'), on = !!(w && w.open && App.locals.length && (App.screen === 'game' || App.screen === 'pause') && !App.shot);
  if (el.hidden !== !on) el.hidden = !on;
  const svT = !!(w && w.surv && App.screen === 'game' && touch.on && !App.shot); for (const id of ['#tWood', '#tStone', '#tTorch', '#tSpike', '#tCraft', '#tFire']) { const b = $(id); if (b && b.hidden === svT) b.hidden = !svT; }
  if (!on) {
    $('#bigmap').hidden = true; const game = App.screen === 'game' && !App.shot, L = App.locals[0], v = w && L && w.views.get(L.id), seat = game && v && w.vehicles.length && !w.open ? mySeat(L) : null, nv = game && v && !seat && w.vehicles.length && !w.open && App.locals.length === 1 ? nearVehicleAt(w, v.root.position) : null;
    if (seat && seat.i === 0) { engineSet({ kind: seat.v.kind, speed: vehSpeed(seat.v, dt), thr: L.input ? L.input.dy : 0, rotor: seat.v.steer }); App.engOn = true; } else if (App.engOn) { engineSet(null); App.engOn = false; }
    const tsp = game && v && w.tale && w.spots && !w.saga.frozen ? w.nearSpot(v.root.position) : null, bd = !!(w && w.bond && game && App.locals[0] && w.bond.linked(App.locals[0].id)), mg = !!(w && (w.magnetic || w.hooks || tsp || bd) && game && touch.on), car = !!(touch.on && (seat || nv)), tu = $('#tUse'), show = mg || car, ic = mg ? (tsp ? '✋' : bd ? '🪢' : w.hooks ? '🪝' : '🧲') : '🚗'; if (tu.hidden === show) tu.hidden = !show; if (show && tu.textContent !== ic) tu.textContent = ic; $('#touch').classList.toggle('drive', !!seat);
    const k = devKind() === 'gp' ? 'Y' : devKind() === 'touch' ? '🚗' : 'R', pr = seat ? t(seat.i === 0 ? 'exitDrive' : 'exitRide', { k }) : nv ? t('enterCar', { k }) : tsp ? (k === '🚗' ? '✋' : k) + ' · ' + t(tsp.t) : ''; let pe = $('#lvPrompt'); if (!pe && pr) { pe = document.createElement('div'); pe.id = 'lvPrompt'; document.body.appendChild(pe); } if (pe) { if (pr && pe.textContent !== pr) pe.textContent = pr; if (pe.hidden === !!pr) pe.hidden = !pr; } return; }
  { const pe = $('#lvPrompt'); if (pe && !pe.hidden) pe.hidden = true; }
  const L = App.locals[0], v = w.views.get(L.id); if (!v) return;
  const me = v.root.position, seat = mySeat(L);
  if (w.npcs) updateNpcs(w, dt, me, view => say(view, pick('npc', 6), 2.4)); if (w.folkView) w.folkView.update(dt, App.locals.map(q => q.cam), (view, s) => say(view, s, 2));
  hudT -= dt; if (hudT <= 0) { hudT = 0.25; $('#starc').hidden = !w.stars.length; if (w.stars.length) $('#starc').textContent = (w.starIcon || '⭐') + ' ' + w.stars.filter(q => q.got).length + ' / ' + w.stars.length + (w.gifts ? '  🎁 ' + w.gifts.filter(q => q.got).length + ' / ' + w.gifts.length : ''); }
  const k = devKind() === 'gp' ? 'Y' : devKind() === 'touch' ? '🚗' : 'R';
  let pr = '';
  if (seat) pr = t(seat.i === 0 ? 'exitDrive' : 'exitRide', { k });
  else if (w.surv && (pr = survPrompt(w, me, L.id, k === '🚗' ? '🪓' : k))) { /* survival hint */ }
  else { const ly = w.lyingNear && L && !(w.deadOf(L.id)) ? w.lyingNear(L.id, me) : null, nv = nearVehicleAt(w, me), sp = w.spots && w.nearSpot(me), gn = w.gunNear && L.gk && w.gunNear(me, L.gk); if (ly != null) { const r = App.roster.find(q => q.id === ly); pr = t('lfHelp', { k, n: r ? r.name : '' }); } else if (gn) pr = t('gnSwap', { k, n: t('gn_' + gunName(gn.k)) }); else if (sp) pr = k + ' · ' + (sp.say ? sp.say(t) : t(sp.t)); else if (nv) pr = t(nv.kind === 'boat' ? 'enterBoat' : nv.kind === 'heli' ? 'enterHeli' : 'enterCar', { k }); else { const st = w.stations.find(q => !q.small && Math.hypot(q.x - me.x, q.z - me.z) < 7.5); if (st) pr = t('portalHint', { lv: t('lv_' + LEVELS[st.lv].id) }); } }
  const pe = $('#prompt'); if (pe.textContent !== pr) pe.textContent = pr; pe.hidden = !pr || App.screen !== 'game';
  const sd = $('#speedo');
  if (seat && seat.i === 0 && App.screen === 'game') { const sp = vehSpeed(seat.v, dt), kmh = Math.round(Math.abs(sp) * 3.6); sd.hidden = false; const en = engineSet({ kind: seat.v.kind, speed: sp, thr: L.input ? L.input.dy : 0, rotor: seat.v.steer }); App.engOn = true;
    const gear = en ? (en.gear < 0 ? 'R' : en.gear === 0 ? '' : String(en.gear)) : '', rp = en ? Math.round(en.rpm / en.red * 20) : 0, key = kmh + '|' + gear + '|' + rp;
    if (seat.v.kind === 'heli') { const m = seat.v.mesh.position, alt = App.mode === 'client' ? Math.max(0, Math.round(m.y - 1.05 - Math.max(w.water ?? -99, w.T ? w.T.at(m.x, m.z) : 0))) : Math.round(seat.v.alt), dk = devKind(), hk = '⤒ ' + (dk === 'gp' ? 'A' : dk === 'touch' ? '⤒' : 'Space') + ' · ⤓ ' + (dk === 'gp' ? 'B' : dk === 'touch' ? '😵' : 'F'), hkey = 'h' + kmh + '|' + alt + '|' + hk; if (sd._k !== hkey) { sd._k = hkey; sd.innerHTML = kmh + '<small>km/h</small><small style="display:block;font-size:13px;margin-top:2px">⬆ ' + alt + ' m</small><small style="display:block;opacity:.7">' + hk + '</small>'; } }
    else if (sd._k !== key) { sd._k = key; sd.innerHTML = kmh + '<small>km/h</small>' + (gear ? `<b class="gear">${gear}</b>` : '') + (en ? `<i class="rpm"><i style="width:${rp * 5}%;background:${rp > 17 ? '#ff5a4a' : rp > 13 ? '#ffc04a' : '#7dff9a'}"></i></i>` : ''); } }
  else { sd.hidden = true; if (App.engOn) { engineSet(null); App.engOn = false; } }
  const tu = $('#tUse'), svU = !!(w.surv && !seat), showU = touch.on && (!!seat || svU || !!nearVehicleAt(w, me)); if (tu.hidden === showU) tu.hidden = !showU; const tIco = svU && !nearVehicleAt(w, me) ? '🪓' : '🚗'; if (tu.textContent !== tIco) tu.textContent = tIco; $('#touch').classList.toggle('drive', !!seat); document.body.classList.toggle('touchon', touch.on);
  const rb = $('#racebox');
  if (App.race) { const R = RACES[App.race.r], tt = (performance.now() - App.race.t0) / 1000; rb.hidden = false; rb.innerHTML = `${fmtRace(tt)}<small>${esc(t(R.id))} · ${Math.min(App.race.next, App.race.n)}/${App.race.n}</small>`; if (tt > 400 || !seat) App.race = null; } else rb.hidden = true;
  const tm = performance.now() / 1000;
  for (const rc of w.races) rc.gates.forEach((g, i) => { const mine = App.race && App.race.r === rc.idx, nx = mine && (App.race.next % rc.gates.length) === i; g.m.material.opacity = mine ? (nx ? 1 : 0.15) : (i === 0 ? 0.9 : 0.3); g.m.material.emissiveIntensity = nx ? 2.6 + Math.sin(tm * 8) : 1.4; g.m.scale.setScalar(nx ? 1 + Math.sin(tm * 6) * 0.05 : 1); });
  if (keyEdge('KeyM') || App.mapToggle) { App.bigMap = !App.bigMap; App.mapToggle = false; }
  if ((App.miniN = (App.miniN || 0) + 1) % 2 === 0) drawMini(w, me, L, v); // 30 updates a second are plenty for the minimap
  const bm = $('#bigmap'); bm.hidden = !App.bigMap || App.screen !== 'game'; if (!bm.hidden) drawBig(w, me, v);
  wposT -= dt; if (wposT <= 0) { wposT = 5; saveWorldPos(); }
}
const mapT = () => (App.world && App.world.T) || terrain();
function miniBaseImg() {
  const T = mapT(); if (miniBase && miniBase.T === T) return miniBase;
  if (T.mapPaint) { const c = document.createElement('canvas'); c.width = c.height = 1024; T.mapPaint(c.getContext('2d'), 1024); c.T = T; return (miniBase = c); }
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) { const h = T.at(T.x0 + (px + 0.5) / S * T.size, T.z0 + (py + 0.5) / S * T.size); let r, gg, b; if (h < 0) { const q = Math.min(1, -h / 9); r = 72 - 42 * q; gg = 205 - 98 * q; b = 214 - 46 * q; } else if (h < 1.3) { r = 238; gg = 218; b = 166; } else if (h < 16) { r = 118 + h * 2; gg = 188 - h * 2.5; b = 90; } else if (T.wild && h > 58) { r = 236; gg = 240; b = 246; } else if (T.wild && h < 34) { r = 104 + h; gg = 150 - h; b = 84; } else { r = 172; gg = 158; b = 138; } if (T.forest && h > 1.3) { const f = T.forest(T.x0 + (px + 0.5) / S * T.size, T.z0 + (py + 0.5) / S * T.size); r *= 1 - f * 0.42; gg *= 1 - f * 0.25; b *= 1 - f * 0.45; } const i = (py * S + px) * 4; im.data[i] = r; im.data[i + 1] = gg; im.data[i + 2] = b; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#5b5f66';
  for (const R of T.roads) { g.lineWidth = Math.max(2, R.w / T.size * S); g.beginPath(); R.pts.forEach((p, i) => { const X = (p.x - T.x0) / T.size * S, Y = (p.z - T.z0) / T.size * S; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); if (R.closed) g.closePath(); g.stroke(); }
  c.T = T; return (miniBase = c);
}
function mapMarks(w, g, tp, me, sc, big) {
  const dot = (x, z, r, col, line) => { const [X, Y] = tp(x, z); g.beginPath(); g.arc(X, Y, r, 0, 6.29); g.fillStyle = col; g.fill(); if (line) { g.lineWidth = line; g.strokeStyle = '#fff'; g.stroke(); } return [X, Y]; };
  for (const o of w.stars) if (!o.got) dot(o.x, o.z, big ? 4.5 : 3.5, '#ffd84a', 1.2);
  if (w.gifts) for (const o of w.gifts) if (!o.got) dot(o.x, o.z, big ? 5 : 3.6, '#ff5a4d', 1.4);
  if (w.hide) { const H = w.hide, my = App.locals[0] ? App.locals[0].id : 1, seek = H.isSeeker(my), ping = performance.now() < (App.hsPingT || 0); for (const [id, v] of w.views) { if (id === my) continue; const P = v.root.position, out = Math.hypot(P.x + 15, P.z - 18) > HS.ZONE; if (H.kind === 'tag' || H.kind === 'splash' || (H.isSeeker(id) ? !seek : seek && (ping || out))) dot(P.x, P.z, big ? 6 : 4.5, H.isSeeker(id) ? '#ff9f43' : '#ff4d6d', 1.6); } }
  if (w.ferryObj) { const p = w.ferryObj.tr.cur.p; dot(p.x, p.z, big ? 6 : 5, '#ffffff', 0); }
  for (const v of w.vehicles) { if (v.parked) continue; const p = v.tr.cur.p; dot(p.x, p.z, big ? (v.kind === 'heli' ? 4.5 : 3.5) : 3, v.kind === 'boat' ? '#e8f6ff' : v.kind === 'heli' ? '#ffb347' : '#3a3f4a', 0); }
  g.font = `${big ? 22 : 18}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (w.T && w.T.poi) { const P = w.T.poi; for (const W of P.wrecks) { const [X, Y] = tp(W.x, W.z); g.fillText('⚓', X, Y + 1); } if (big) for (const R0 of P.ruins) { const [X, Y] = tp(R0.x, R0.z); g.fillText('🏛️', X, Y + 1); } }
  if (w.surv) { const S = w.surv; for (const wl of S.wells) { const [X, Y] = tp(wl.x, wl.z); if (big) g.fillText('💧', X, Y + 1); else { g.beginPath(); g.arc(X, Y, 3.4, 0, 6.29); g.fillStyle = '#4fb3ff'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#fff'; g.stroke(); } }
    for (const a of S.animals) if (a.type === 3 && !a.dead) { if (big && a.pet == null) { const [X, Y] = tp(a.x, a.z); g.fillText('🐕', X, Y + 1); } else dot(a.x, a.z, big ? 4.5 : 3.4, a.pet == null ? '#b9773a' : '#ff9f43', 1.2); }
    for (const c of S.crates) if (!c.open && c.kind === 3) { const [X, Y] = tp(c.x, c.z); if (big) { g.fillText('🧰', X, Y + 1); } else { g.beginPath(); g.arc(X, Y, 3.2, 0, 6.29); g.fillStyle = '#c9a26a'; g.fill(); } }
    for (const c of S.crates) if (!c.open && c.kind !== 3) { const [X, Y] = dot(c.x, c.z, big ? 11 : 9, c.kind === 1 ? 'rgba(255,211,90,.95)' : c.kind === 2 ? 'rgba(198,155,255,.95)' : 'rgba(255,255,255,.85)', 0); g.fillText(c.kind === 1 ? '📻' : '📦', X, Y + 1); } const [RX, RY] = dot(S.radio.x, S.radio.z, big ? 13 : 11, S.radioFixed ? 'rgba(125,255,154,.95)' : 'rgba(255,120,100,.9)', 0); g.fillText('📡', RX, RY + 1); }
  if (w.city && w.T.spots) for (const [x, z, i] of w.T.spots) { const [X, Y] = dot(x, z, big ? 13 : 11, 'rgba(255,255,255,.9)', 0); g.fillText(i, X, Y + 1); }
  for (const st of w.stations) { if (st.small) continue; const [X, Y] = dot(st.x, st.z, big ? 13 : 11, 'rgba(255,255,255,.85)', 0); g.fillText(LV_ICON[LEVELS[st.lv].id] || '🎈', X, Y + 1); if (big) { g.font = '800 15px system-ui,sans-serif'; g.fillStyle = '#16243a'; g.fillText(t('lv_' + LEVELS[st.lv].id), X, Y + 24); g.font = '22px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; } }
  if (w.sagaui) w.sagaui.map(g, tp, big);
  for (const [id, vv] of w.views) { if (id >= 200 || vv === w.views.get(App.locals[0].id)) continue; const r = App.roster.find(q => q.id === id); dot(vv.root.position.x, vv.root.position.z, big ? 6 : 5, r ? r.color : '#ff8a5b', 2); }
}
function drawMini(w, me, L, v) {
  const c = $('#mini'), g = c.getContext('2d'), S = c.width, T = mapT(), R = w.city ? 105 : 190, sc = S / 2 / R, th = L.yaw + Math.PI, cs = Math.cos(th), sn = Math.sin(th);
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 6.29); g.clip(); g.fillStyle = '#1e649c'; g.fillRect(0, 0, S, S);
  g.setTransform(sc * cs, sc * sn, -sc * sn, sc * cs, S / 2 - (me.x * cs - me.z * sn) * sc, S / 2 - (me.x * sn + me.z * cs) * sc); g.drawImage(miniBaseImg(), T.x0, T.z0, T.size, T.size);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const tp = (x, z) => { const dx = (x - me.x) * sc, dz = (z - me.z) * sc; return [S / 2 + dx * cs - dz * sn, S / 2 + dx * sn + dz * cs]; };
  mapMarks(w, g, tp, me, sc, false);
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw); g.translate(S / 2, S / 2); g.rotate(Math.atan2(cs * fx - sn * fz, -(sn * fx + cs * fz))); g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#ff5f57'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
  g.setTransform(1, 0, 0, 1, 0, 0); const [nx, ny] = [S / 2 + (0 * cs - (-1) * sn) * (S / 2 - 18), S / 2 + (0 * sn + (-1) * cs) * (S / 2 - 18)];
  g.font = '900 22px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 4; g.strokeText('N', nx, ny); g.fillText('N', nx, ny);
  g.restore();
}
function drawBig(w, me, v) {
  const c = $('#bigmap'), g = c.getContext('2d'), S = c.width, T = mapT(), sc = S / T.size;
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(miniBaseImg(), 0, 0, S, S);
  const tp = (x, z) => [(x - T.x0) * sc, (z - T.z0) * sc];
  mapMarks(w, g, tp, me, sc, true);
  const [X, Y] = tp(me.x, me.z); g.translate(X, Y); g.rotate(-v.yaw + Math.PI); g.beginPath(); g.moveTo(0, -16); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.fillStyle = '#ff5f57'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
  g.setTransform(1, 0, 0, 1, 0, 0); g.font = '900 28px system-ui,sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(w.surv ? '🧟 ' + t('survival') : w.city ? '🌴 ' + t('lv_' + LEVELS[App.level].id) : '🌍 ' + t('lv_world'), 22, 42);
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
  const snd = { charge: 'arm', blast: 'cannon', berry: 'fruit', meat: 'eat', deerhit: 'zpunch', dogbite: 'wbite', tame: 'bark', dogup: 'bark', pet: 'bark', dogko: 'whine', dognear: 'whine', gift: 'star', lifeup: 'checkpoint', noammo: 'click', hsstart: 'whee', hsgo: 'finish', hsfound: 'boing', hsend: 'finish', hsping: 'tick', tgstart: 'whee', tggo: 'finish', tgtag: 'boing', tgend: 'finish', spstart: 'whee', spgo: 'finish', sphit: 'coin', spend: 'finish', lava: 'zburn', lavaGo: 'rumble', flip: 'tick', laser: 'zburn', solved: 'checkpoint', spout: 'splash', wrong: 'unpress', tele: 'portal' }[e.type] || e.type;
  if (e.type === 'photo') { if (e.k === 'pick' || e.k === 'timer' || !isLocalSlot(e.s)) sfx({ pick: 'photo', shoot: 'shutter', timer: 'shutter', place: 'place', undo: 'rewind', riddle: 'checkpoint' }[e.k], p); }
  else if (!quiet || ['jump', 'land', 'grab', 'bonk', 'getup', 'boing'].includes(e.type)) sfx(snd, p, Math.max(0, e.s || 0), e.type === 'tame' ? 1 : e.type === 'pet' ? 2 : typeof e.k === 'number' ? e.k : 1);
  const fx = gfx.fx, v3 = new THREE.Vector3(e.x, e.y, e.z), view = viewOfSlot(e.s);
  switch (e.type) {
    case 'jump': if (!inRoom()) fx.puff(v3.clone().setY(e.y - 0.65), 4, '#ffffff', 1.0, 0.09, true); fx.dust(v3.clone().setY(e.y - 0.66), 3, dustCol(), 0.8, 0.09); break;
    case 'land': fx.puff(v3.clone().setY(e.y - 0.65), inRoom() ? 2 : 6, '#ffffff', 1.8, 0.12, true); fx.dust(v3.clone().setY(e.y - 0.66), inRoom() ? 4 : 6, dustCol(), 1.6, 0.13); if ((e.k ?? 0) > 0.6 && !inRoom()) fx.bits(v3.clone().setY(e.y - 0.66), 8, grassCols()); break;
    case 'bonk': fx.puff(v3.clone().setY(e.y - 0.65), 12, '#ffffff', 2.6, 0.16, true); fx.dust(v3.clone().setY(e.y - 0.66), 10, dustCol(), 2.4, 0.16); if (!inRoom()) fx.bits(v3.clone().setY(e.y - 0.66), 14, grassCols()); fx.stars(v3.clone().setY(e.y + 0.9), 6); shake(e.s, 0.5); break;
    case 'flop': fx.dust(v3.clone().setY(e.y - 0.5), 6, dustCol(), 1.4, 0.12); if (e.k) say(view, pick('flopTxt', 4)); shake(e.s, 0.18); break;
    case 'getup': fx.puff(v3.clone().setY(e.y - 0.6), 4, '#ffffff', 1, 0.1, true); break;
    case 'shout': say(view, t('shout' + ((e.k | 0) % 8))); break;
    case 'emote': say(view, ['', '👋', '🎶', '😂'][e.k | 0] || '', 1.2); if (e.k === 2) fx.sparkle(v3, 10, '#ffd6f0'); break;
    case 'scream': say(view, 'AAAAA!', 1.3); break;
    case 'whee': say(view, pick('wheeTxt', 3), 1.4); break;
    case 'hug': if (!quiet && !(App.world && App.world.mode)) say(view, pick('hugTxt', 3), 1.2); fx.sparkle(v3, 6, '#ffb3d1'); break;
    case 'boing': fx.dust(v3.clone().setY(e.y - 0.6), 4, '#ffffff', 1.2, 0.1); break;
    case 'cannon': fx.puff(v3, 26, '#d8d2c8', 4, 0.3); fx.confetti(v3, 25); shakeAll(0.35); break;
    case 'poof': fx.puff(v3, 12, '#ffffff', 2, 0.2); break;
    case 'checkpoint': fx.sparkle(v3, 24, '#fff2a8'); if (!quiet && !App.shot) { const sv = App.mode !== 'client' && LEVELS[App.level] && (LEVELS[App.level].story || LEVELS[App.level].puzzle); if (sv) { progress.cp = { lv: App.level, cp: e.k | 0 }; saveProgress(); setTimeout(() => sfx('save'), 350); } toast(t('checkpoint') + (sv ? ' · 💾 ' + t('saved') : ''), 1800); } break;
    case 'warn': ringWarn(v3, typeof e.k === 'number' ? e.k : 1.1); break;
    case 'zap': strikeFx(v3); shakeAll(0.35); break;
    case 'flip': fx.sparkle(v3.clone().setY(e.y + 0.3), 8, e.k ? '#3d8bff' : '#ff5f57'); break;
    case 'laser': fx.sparkle(v3, 26, '#ff5f57'); fx.puff(v3, 10, '#ffd0cc', 2.2, 0.14); if (isLocalSlot(e.s)) { shake(e.s, 0.8); toast('🔴 ' + t('laserHit'), 1400); } if (view) say(view, 'AAAAA!', 1.1); break;
    case 'solved': fx.sparkle(v3, 24, '#fff2a8'); if (e.k === 1) { toast('👀 ' + t('memorize'), 2200); break; } fx.confetti(v3.clone().setY(e.y + 1.5), 45); if (!quiet) bigText('✨ ' + t('solved')); break;
    case 'wrong': if (isLocalSlot(e.s)) { toast('❌ ' + t('wrongOrder'), 1400); shake(e.s, 0.3); } fx.puff(v3, 8, '#ff9d97', 1.4, 0.1); break;
    case 'tele': fx.sparkle(v3, 26, '#c7a8ff'); fx.puff(v3, 12, '#e9dcff', 2.2, 0.16); break;
    case 'crumble': fx.dust(v3.clone().setY(e.y - 0.3), e.k ? 16 : 5, '#9a8f86', e.k ? 2.4 : 0.9, 0.18); if (e.k) fx.bits(v3.clone().setY(e.y - 0.3), 12, ['#8f8c8a', '#6d6a6c', '#b4aca4']); break;
    case 'rumble': shakeAll(0.7); break;
    case 'roadopen': if (!quiet) { const nk = App.world && App.world.road ? App.world.road.next : ''; bigText('🌈 ' + t('roadOpen')); toast('➡️ ' + t('roadNext', { lv: nk ? t(nk) : '' }), 4200); } fx.confetti(v3.clone().setY(e.y + 2), 50); break;
    case 'wx': if (App.screen === 'game' && WX[e.k]) toast(WX_ICON[WX[e.k]] + ' ' + t('wx_' + WX[e.k]), 2600); break;
    case 'night': bigText('🌙 ' + (w.surv && w.surv.endless ? t('svNightE', { n: e.k }) : t('svNightN', { n: e.k, m: 5 }))); if (settings.hints) toast(t('svNightTip'), 3500); break;
    case 'dawn': bigText('☀️ ' + t('svDawn')); if (App.mode !== 'client') setTimeout(svSave, 300); if (w.surv && (e.k | 0) >= 1) { achGrant('night1'); if (w.surv.diff === 2) achGrant('hard'); if (w.surv.endless && (e.k | 0) >= 10) achGrant('endless'); } break;
    case 'chop': fx.bits(v3, 8, ['#a9773f', '#7a5230', '#c99a5e']); if (w.surv && e.k > 0) fellHit(e.k, performance.now() / 1000); if (w.surv && Math.random() < 0.6) fx.puff(v3.clone().setY(e.y + 2.6), 5, '#6f8f3a', 1.6, 0.12); break;
    case 'mine': fx.bits(v3, 8, ['#9a958c', '#cfc8bd', '#6e6a64']); if (w.surv && e.k > 0) fellHit(e.k, performance.now() / 1000); break;
    case 'fell': if (w.surv) { w.surv.fellFx(e.k); const rock = (e.k >> 4) > 4000; if (rock) { fx.dust(v3, 26, '#9a958c', 2.4, 0.22); fx.bits(v3, 16, ['#9a958c', '#cfc8bd', '#6e6a64']); } else { setTimeout(() => { if (App.world === w) { const a = (e.k & 15) * Math.PI / 8, p2 = v3.clone().add(new THREE.Vector3(Math.cos(a) * 5, -0.6, Math.sin(a) * 5)); fx.dust(p2, 30, dustCol(), 3.2, 0.3); fx.puff(p2.clone().setY(p2.y + 1), 14, '#6f8f3a', 2.6, 0.18); shakeAll(0.18); } }, 1150); if (isLocalSlot(e.s)) achStat('trees', 1, 25, 'trees'); } } break;
    case 'regrow': if (w.surv) w.surv.regrowFx(e.k); break;
    case 'kill': if (isLocalSlot(e.s) && e.k === 1) achGrant('wolf'); break;
    case 'rifle': { const k = Array.isArray(e.k) ? e.k : [e.x, e.y, e.z, 0], a = new THREE.Vector3(k[0], k[1], k[2]), L = a.distanceTo(v3), n = Math.min(40, Math.ceil(L / 1.2)); for (let i = 1; i <= n; i++) fx.emit({ p: a.clone().lerp(v3, i / n), v: new THREE.Vector3(0, 0.2, 0), life: 0.25 + i / n * 0.15, size: 0.05, col: '#fff1b0', drag: 1 }); fx.puff(a, 5, '#fff6d0', 1.6, 0.1); if (k[3]) fx.puff(v3, 10, k[3] === 1 ? '#7d8a6a' : '#a04040', 1.8, 0.14); else fx.dust(v3, 6, dustCol(), 1.2, 0.1); if (isLocalSlot(e.s)) shake(e.s, 0.35); break; }
    case 'splat': fx.puff(v3, 16, '#bfe6ff', 2.4, 0.16); for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 3; fx.emit({ p: v3.clone(), v: new THREE.Vector3(Math.cos(a) * sp, 2 + Math.random() * 3, Math.sin(a) * sp), life: 0.6, size: 0.06, col: '#9fd8ff', g: -9, drag: 0.2 }); } if (isLocalSlot(e.s) && e.k === 1) shake(e.s, 0.3); break;
    case 'toss': break;
    case 'runover': fx.stars(v3.clone().setY(e.y + 0.9), 7); fx.dust(v3.clone().setY(e.y - 0.6), 12, dustCol(), 2.4, 0.16); if (isLocalSlot(e.s)) { shake(e.s, 0.9); const r = App.roster.find(q => q.slot === e.k); toast('🚗💫 ' + (r && e.k !== e.s ? t('runBy', { name: r.name || t('player', { n: r.slot + 1 }) }) : t('runOver')), 2200); } break;
    case 'hsstart': { const r = App.roster.find(q => q.slot === e.s); bigText(isLocalSlot(e.s) ? '🙈 ' + t('hsYouSeek') : '🏃 ' + t('hsRun', { name: r ? r.name || t('player', { n: r.slot + 1 }) : '?' })); break; }
    case 'hsgo': bigText('👀 ' + t('hsGo')); break;
    case 'tgstart': { const r = App.roster.find(q => q.slot === e.s); bigText(isLocalSlot(e.s) ? '😈 ' + t('tgYouIt') : '🏃 ' + t('tgRun', { name: r ? r.name || t('player', { n: r.slot + 1 }) : '?' })); break; }
    case 'tggo': bigText('🏃 ' + t('tgGo')); break;
    case 'spstart': bigText('💦 ' + t('spReady')); break;
    case 'spgo': bigText('💦 ' + t('spGo', { k: devKind() === 'gp' ? 'RT' : devKind() === 'touch' ? '✋' : '🖱️' })); break;
    case 'sphit': if (isLocalSlot(e.s)) toast('💦 ' + t('spHit'), 900); break;
    case 'spend': { const r = App.roster.find(q => q.slot === e.s); bigText('🏆 ' + t('spWin', { name: r ? r.name || t('player', { n: r.slot + 1 }) : '?', n: e.k | 0 })); fx.confetti(v3.clone().setY(e.y + 3), 70); break; }
    case 'tgtag': { fx.stars(v3.clone().setY(e.y + 0.9), 8); fx.puff(v3, 14, '#ff9f43', 2.2, 0.18); const nm = s => { const r = App.roster.find(q => q.slot === s); return r ? r.name || t('player', { n: r.slot + 1 }) : '?'; }; if (isLocalSlot(e.s)) { shake(e.s, 0.7); toast('😈 ' + t('tgGotYou'), 2200); } else if (isLocalSlot(e.k)) toast('✋ ' + t('tgTagged', { name: nm(e.s) }), 2000); else toast('😈 ' + t('tgNewIt', { name: nm(e.s) }), 1800); if (view) say(view, '😵', 1.2); break; }
    case 'tgend': { const r = App.roster.find(q => q.slot === e.s); bigText('🏆 ' + t('tgWin', { name: r ? r.name || t('player', { n: r.slot + 1 }) : '?' })); fx.confetti(v3.clone().setY(e.y + 3), 70); break; }
    case 'hsfound': { fx.confetti(v3, 30); fx.stars(v3.clone().setY(e.y + 0.9), 6); const r = App.roster.find(q => q.slot === e.s); toast(isLocalSlot(e.s) ? '😱 ' + t('hsFoundMe') : '🔎 ' + t('hsFound', { name: r ? r.name || t('player', { n: r.slot + 1 }) : '?' }), 2600); break; }
    case 'hsend': bigText(e.k ? '👀 ' + t('hsSeekWin') : '🏆 ' + t('hsHideWin')); fx.confetti(v3.clone().setY(e.y + 3), 70); break;
    case 'hsping': App.hsPingT = performance.now() + 3500; { const H = w.hide, my = App.locals[0] ? App.locals[0].id : 1; if (H) toast(H.isSeeker(my) ? '📡 ' + t('hsPingSeek') : '📡 ' + t('hsPingHide'), 2400); } break;
    case 'noammo': if (isLocalSlot(e.s)) toast(e.k ? '➶ ' + t('svNoArrows') : '🔸 ' + t('svNoAmmo'), 1400); break;
    case 'spit': fx.puff(v3, 6, '#9bff3a', 1.2, 0.1); break;
    case 'acid': fx.puff(v3, 12, '#8be03a', 1.8, 0.14); if (isLocalSlot(e.s) && e.k) { shake(e.s, 0.4); gfx.flash = 0.35; } break;
    case 'leap': fx.dust(v3.clone().setY(e.y - 0.9), 8, dustCol(), 1.6, 0.12); break;
    case 'stomp': fx.dust(v3, 26, dustCol(), 3.6, 0.3); shakeAll(0.25); break;
    case 'door': if (App.mode === 'client' && w.surv) w.surv.setDoor(e.k >> 1, e.k & 1); break;
    case 'lifeup': toast('💖 ' + t('svLifeUp'), 3600); break;
    case 'dognear': if (isLocalSlot(e.s)) toast('🐕 ' + t('svDogNear'), 4600); break;
    case 'tame': fx.sparkle(v3, 26, '#ff8fb1'); fx.confetti(v3.clone().setY(e.y + 0.6), 24); if (isLocalSlot(e.s)) { bigText('🐕 ' + t('svTamedBig')); toast(t('svTamed'), 5200); achGrant('dog'); } break;
    case 'pet': fx.sparkle(v3, 10, '#ff8fb1'); if (isLocalSlot(e.s) && !(App.petT > performance.now())) { App.petT = performance.now() + 4000; toast('💕 ' + t('svPetted'), 1400); } break;
    case 'dogbite': fx.puff(v3, 6, '#7d8a6a', 1.1, 0.1); break;
    case 'dogko': fx.stars(v3, 4); if (isLocalSlot(e.s)) toast('🐕 ' + t('svDogKO', { k: devKind() === 'gp' ? 'Y' : devKind() === 'touch' ? '🪓' : 'R' }), 3400); break;
    case 'dogup': fx.sparkle(v3, 12, '#ffd35a'); if (isLocalSlot(e.s)) toast('🐕 ' + t('svDogUp'), 2000); break;
    case 'blk': if (App.mode === 'client' && w.surv) w.surv.addBlock(e.k[0], e.k[1], e.x, e.y, e.z, e.k[2], e.k[3], e.k[4], e.k[5] || 0); if (w.surv && isLocalSlot(e.s)) achStat('built', 1, 50, 'build'); fx.dust(v3.clone().setY(e.y - 0.5), 8, dustCol(), 1.4, 0.12); break;
    case 'blkx': if (App.mode === 'client' && w.surv) w.surv.removeBlock(e.k); fx.bits(v3, 18, ['#a9773f', '#7a5230', '#9a958c']); fx.dust(v3, 14, dustCol(), 2.2, 0.2); break;
    case 'blkhit': fx.bits(v3, 4, ['#a9773f', '#9a958c']); break;
    case 'zhit': if (isLocalSlot(e.s)) { shake(e.s, 0.8); gfx.flash = 0.5; } fx.puff(v3, 8, '#ff6b6b', 1.4, 0.12); break;
    case 'zpunch': fx.puff(v3, 6, '#ffffff', 1.2, 0.1); fx.stars(v3, 3); break;
    case 'zdie': case 'zsplat': fx.puff(v3, 22, '#7d8a6a', 2.6, 0.25); fx.bits(v3, 12, ['#6e7a5a', '#4d5a3f']); break;
    case 'zburn': fx.puff(v3, 26, '#3a3a3a', 2.8, 0.3); fx.sparkle(v3, 10, '#ff9a3c'); break;
    case 'down': if (isLocalSlot(e.s)) toast(t('svDown', { n: e.k }), 3000); break;
    case 'nores': if (isLocalSlot(e.s)) { const R0 = RECIPES[e.k - 10]; toast(R0 ? t('svNoTool', { c: [R0.cost[0] ? R0.cost[0] + '🪵' : '', R0.cost[1] ? R0.cost[1] + '🪨' : '', R0.cost[2] ? R0.cost[2] + '🟫' : ''].filter(Boolean).join(' ') }) : t('svNoRes'), 1800); renderCraft(); } break;
    case 'nobuild': if (isLocalSlot(e.s)) toast(t('svNoBuild'), 1200); break;
    case 'eat': if (isLocalSlot(e.s)) toast('🍎 ' + t('svEat'), 1400); break;
    case 'fruit': fx.sparkle(v3, 6, '#ff6b5a'); break;
    case 'berry': fx.sparkle(v3, 8, '#c2184b'); if (isLocalSlot(e.s)) toast('🫐 ' + t('svBerryGot'), 1400); break;
    case 'meat': fx.puff(v3, 10, '#8a2a2a', 1.2, 0.12); if (isLocalSlot(e.s)) toast('🥩 ' + t('svMeat7'), 2600); break;
    case 'deerhit': fx.puff(v3, 6, '#a04040', 1.1, 0.1); break;
    case 'craft': fx.sparkle(v3.clone().setY(e.y + 1), 16, '#ffd35a'); if (isLocalSlot(e.s) && RECIPES[e.k]) { toast(RECIPES[e.k].icon + ' ' + t(RECIPES[e.k].key) + ' · ' + t(RECIPES[e.k].key + 'D'), 2600); renderCraft(); } break;
    case 'cook': fx.puff(v3, 8, '#cfc8bd', 1.4, 0.14); if (isLocalSlot(e.s)) { toast('🍖 ' + t('svCooked1'), 1400); achStat('cook', 1, 10, 'cook'); } break;
    case 'drink': if (isLocalSlot(e.s)) { if (e.k === 9) { App.svDrank = true; toast('💧 ' + t('svDrank'), 1600); } else toast('🧴 ' + t('svSip'), 1200); } break;
    case 'fish': fx.puff(v3, 14, '#bfe6ff', 2, 0.14); if (isLocalSlot(e.s)) { toast('🐟 ' + t('svFishGot'), 2000); achGrant('fish'); } break;
    case 'arrow': if (e.k) fx.puff(v3, 6, '#a04040', 1.1, 0.1); else fx.dust(v3, 5, dustCol(), 0.8, 0.08); break;
    case 'swing': if (w.surv && view) w.surv.swingView(view, e.k & 3); break;
    case 'wbite': if (isLocalSlot(e.s)) { shake(e.s, 0.6); gfx.flash = 0.4; } fx.puff(v3, 8, '#ff6b6b', 1.3, 0.12); break;
    case 'boar': if (e.k && isLocalSlot(e.s)) { shake(e.s, 0.9); toast('🐗 ' + t('svBoarHit'), 1600); } break;
    case 'block': fx.sparkle(v3.clone().setY(e.y + 0.3), 8, '#ffe7a3'); if (isLocalSlot(e.s)) toast('🦺 ' + t('svBlocked'), 1000); break;
    case 'sick': if (isLocalSlot(e.s)) toast('🤢 ' + t('svSick'), 2200); break;
    case 'edge': if (isLocalSlot(e.s)) toast('🌊 ' + t('svEdge'), 2600); break;
    case 'zspawn': if (w.surv && !App.shot) fx.dust(v3.clone().setY(e.y - 0.25), 6, '#5a4632', 1.2, 0.09); break;
    case 'downed': { const r = App.roster.find(q => q.slot === e.s); toast('💀 ' + (isLocalSlot(e.s) ? t('svDownedMe') : t('svDownedFriend', { name: r ? r.name : t('player', { n: e.s + 1 }) })), 3600); break; }
    case 'revive': fx.sparkle(v3.clone().setY(e.y + 1), 22, '#7dff9a'); toast('💚 ' + t('svRevived'), 2200); break;
    case 'radio': fx.confetti(v3, 60); bigText('📻 ' + t('svRadioOk')); if (w.surv) achGrant('radio'); break;
    case 'crates': if (App.screen === 'game') toast('🪂 ' + t('svCratesDrop'), 3400); break;
    case 'crate': fx.sparkle(v3, 24, e.k >= 10 ? '#ffd35a' : e.k === 2 ? '#c69bff' : '#bfe6ff'); if (isLocalSlot(e.s)) toast(e.k === 20 ? '🎯 ' + t('svRifleGot') : e.k === 21 ? '🔦 ' + t('svTorchLGot') : e.k >= 10 ? '📻 ' + t('svPart', { n: e.k - 10, m: 3 }) : '📦 ' + t('svLoot'), e.k >= 20 ? 4200 : 2600); else if (e.k >= 10 && e.k < 20) toast('📻 ' + t('svPart', { n: e.k - 10, m: 3 }), 2600); break;
    case 'boss': bigText('👑 ' + t('svBoss')); shakeAll(0.5); break;
    case 'bossdie': fx.confetti(v3, 80); toast('👑 ' + t('svBossDown'), 3200); achGrant('king'); break;
    case 'spike': fx.puff(v3, 4, '#9a2a2a', 0.8, 0.08); break;
    case 'svwin': achGrant('win'); survEnd(true, e.k); fx.confetti(v3.clone().setY(e.y + 3), 120); break;
    case 'svover': survEnd(false, Math.max(0, (e.k | 0) - 1)); break;
    case 'hook': fx.sparkle(v3, 12, '#ffe27a'); if (isLocalSlot(e.s) && !App.hookTip) { App.hookTip = 1; } break;
    case 'unhook': fx.puff(v3, 6, '#ffffff', 1.2, 0.1); break;
    case 'tether': if (App.mode !== 'menu') toast(t('tetherOn'), 2600); break;
    case 'highfive': fx.sparkle(v3, 26, '#fff2a8'); fx.stars(v3, 6); fx.confetti(v3.clone().setY(e.y + 0.4), 18); if (isLocalSlot(e.s) || isLocalSlot(e.k)) bigText('🙌 ' + t('highFive')); break;
    case 'coin': { w.gotCoin(e.k); fx.sparkle(v3, 14, '#ffd84d'); const el = $('#coinHud'); if (el) { el.style.transform = 'scale(1.18)'; setTimeout(() => { el.style.transform = ''; }, 140); } if (w.coins && w.coinGot === w.coins.length && isLocalSlot(e.s)) { bigText('🪙 ' + t('allCoins')); fx.confetti(v3.clone().setY(e.y + 1.5), 60); } break; }
    case 'roar': shakeAll(1.0); if (w.monsterObj) w.monsterObj.roarVis = 1.8; bigText(t('roarTxt')); fx.puff(v3.clone().setY(e.y + 1), 20, '#ffffff', 3, 0.3); break;
    case 'dig': fx.dust(v3, 30, dustCol(), 4, 0.3); fx.puff(v3, 16, '#d8c9a8', 3, 0.3); if (w.monsterObj) w.monsterObj.roarVis = 1.2; break;
    case 'lava': fx.puff(v3.clone().setY(e.y + 0.3), 22, '#ff8a2a', 3, 0.26); fx.dust(v3.clone().setY(e.y + 0.1), 14, '#ffcf4d', 2.6, 0.2); if (isLocalSlot(e.s)) { shake(e.s, 0.8); toast('🔥 ' + t('lavaHot'), 1600); } if (view) say(view, t('lavaHot'), 1.4); break;
    case 'lavaGo': bigText('🌋 ' + t('lavaGo')); break;
    case 'caught': fx.puff(v3, 26, '#b38cff', 3.2, 0.25); fx.stars(v3.clone().setY(e.y + 1), 8); if (isLocalSlot(e.s)) { shake(e.s, 1); toast(t('caughtTxt'), 1800); } if (w.monsterObj) w.monsterObj.roarVis = 0.9; break;
    case 'magpol': if (isLocalSlot(e.s)) toast(t(e.k > 0 ? 'magRed' : 'magBlue'), 1100); fx.sparkle(v3, 14, e.k > 0 ? '#ff6b78' : '#6fb0ff'); break;
    case 'magpull': case 'magpush': { const c = e.k > 0 ? '#ff6b78' : '#6fb0ff'; fx.sparkle(v3, 12, c); break; }
    case 'handle': fx.sparkle(v3, 30, e.k > 0 ? '#ff6b78' : '#6fb0ff'); fx.confetti(v3.clone().setY(e.y + 1), 24); break;
    case 'run': if (!quiet) bigText(t('runTxt')); break;
    case 'charge': w.charging = true; fx.sparkle(v3, 20, '#bfe8ff'); break;
    case 'blast': w.blasted = true; gfx.lightning = 0.8; shakeAll(0.9); fx.confetti(v3.clone().setY(e.y + 4), 40); break;
    case 'wind': fx.puff(v3, 40, '#e8f4ff', 7, 0.4); break;
    case 'splash': { const k = typeof e.k === 'number' ? e.k : 0.4; fx.puff(v3, 8 + k * 16, '#ffffff', 1.6 + k * 2.5, 0.15); for (let i = 0; i < 10 + k * 20; i++) { const a = Math.random() * 6.28, sp = 1 + Math.random() * 3 * (0.4 + k); fx.emit({ p: v3.clone(), v: new THREE.Vector3(Math.cos(a) * sp, 3 + Math.random() * 4 * (0.4 + k), Math.sin(a) * sp), life: 0.9, size: 0.07, col: '#d8f4ff', g: -14, drag: 0.4 }); } break; }
    case 'enter': if (view && Math.random() < 0.6) say(view, pick('vroom', 4), 1.6); if (settings.hints && isLocalSlot(e.s) && !App.carTip) { App.carTip = 1; setTimeout(() => toast('🎈 ' + t('carTip', { k: devKind() === 'gp' ? 'RT' : devKind() === 'touch' ? '✋' : '🖱️' }), 4200), 900); } break;
    case 'spout': for (let i = 0; i < 34; i++) fx.emit({ p: v3.clone(), v: new THREE.Vector3((Math.random() - 0.5) * 3, 7 + Math.random() * 6, (Math.random() - 0.5) * 3), life: 1.2, size: 0.14 + Math.random() * 0.12, col: Math.random() < 0.5 ? '#ffffff' : '#bfe8ff', g: 12, drag: 0.2 }); break;
    default: if (sagaUI && sagaUI.event(e, v3, view, fx, App.locals)) break; if (lifeUI && lifeUI.event(e, v3, view, fx, w, App.locals)) break; if (gunUI && gunUI.event(e, v3, view, fx, w, App.locals)) break; if (modeUI && modeUI.event(e, w)) break; if (partyUI && partyUI.event(e, v3, view, fx, w)) break; break;
    case 'thlift': fx.sparkle(v3, 12, '#bfe8ff'); break; case 'thput': fx.puff(v3, 8, '#ffffff', 1.6, 0.1 + Math.min(0.5, (e.k || 1) * 0.12)); break;
    case 'indoor': if (isLocalSlot(e.s)) for (const L of App.locals) { const r = App.roster.find(q => q.id === L.id); if (r && r.slot === e.s) L.yaw = e.k; } break;
    case 'photo': if (e.k === 'pick') fx.sparkle(v3, 22, '#fff2a8'); else if (e.k === 'riddle') { fx.confetti(v3.clone().setY(e.y + 1.5), 40); if (!quiet) bigText('✨ ' + t('solved')); } else if (e.k === 'timer') { const k = w.photo && w.photo.tripods[0]; if (k) fx.sparkle(new THREE.Vector3(...k.pose.slice(0, 3)), 12, '#ffffff'); } break;
    case 'selfie': if (w.photo && w.photo.tripods[e.k]) w.photo.tripods[e.k].t = 3.2; fx.sparkle(v3, 10, '#ff8a7a'); break;
    case 'gift': { const o = w.gifts && w.gifts.find(q => q.idx === e.k); if (o) { o.got = true; o.m.visible = false; } fx.sparkle(v3, 30, '#ff8a7a'); fx.confetti(v3, 26);
      if (progress.giftSeason !== festSeason()) { progress.giftSeason = festSeason(); progress.gifts = []; } if (!progress.gifts.includes(e.k)) { progress.gifts.push(e.k); saveProgress(); }
      const n = w.gifts ? w.gifts.filter(q => q.got).length : 0; if (n >= GIFTS) { bigText('🎄 ' + t('giftAll')); fx.confetti(v3.clone().setY(e.y + 2), 90); achGrant('gifts'); } else toast('🎁 ' + t('giftGot', { n, m: GIFTS }), 2400); if (isLocalSlot(e.s)) say(view, '🎁', 1.2); break; }
    case 'star': { const o = w.stars && w.stars.find(q => q.idx === e.k); if (o) { o.got = true; o.m.visible = false; } fx.sparkle(v3, 34, '#ffe066'); fx.stars(v3, 8); if (!progress.stars.includes(e.k)) { progress.stars.push(e.k); saveProgress(); } const n = w.stars ? w.stars.filter(q => q.got).length : 0; toast(t('starGot', { n, m: STARS.length }), 2200); if (isLocalSlot(e.s)) say(view, '⭐', 1.2); break; }
    case 'race': if (isLocalSlot(e.s)) { App.race = { r: e.k.r, next: 1, t0: performance.now(), n: e.k.n }; bigText(t('raceGo')); } break;
    case 'racegate': if (isLocalSlot(e.s) && App.race) App.race.next = e.k.i + 1; break;
    case 'raceEnd': if (isLocalSlot(e.s)) { const R = RACES[e.k.r], best = progress.races[R.id]; const nb = !best || e.k.t < best; if (nb) { progress.races[R.id] = e.k.t; saveProgress(); } bigText(t('raceTime', { t: fmtRace(e.k.t) })); toast(nb ? t('raceBest') : t('raceRec', { t: fmtRace(best) }), 3000); fx.confetti(v3.clone().setY(e.y + 2), 70); App.race = null; } break;
    case 'goal': fx.confetti(v3.clone().setY(e.y + 2), 80); bigText(t('goalTxt')); shakeAll(0.2); break;
    case 'ptick': if (isLocalSlot(e.s)) toast(t('portalGo'), 900); fx.sparkle(v3.clone().setY(e.y + 0.5), 10, '#fff2a8'); break;
    case 'portal': if (App.mode !== 'client' && LEVELS[App.level] && LEVELS[App.level].world) enterStation(e.k); break;
    case 'press': fx.sparkle(v3, 8, '#9cffc8'); break;
    case 'launch': fx.puff(v3, 16, '#e8d9b0', 3, 0.2); break;
    case 'lit': fx.confetti(v3, 120); break;
    case 'crash': { const k = e.k || 3; fx.dust(v3, 8 + k * 3, '#cbb392', 2 + k * 0.3, 0.22); fx.bits(v3, 8 + k * 3, ['#c98a55', '#e0b080', '#9a6238']); for (const L of App.locals) { const v = w.views.get(L.id), d = v ? v.root.position.distanceTo(v3) : 99; if (d < 26) L.shake = Math.max(L.shake || 0, (0.25 + k * 0.08) * (1 - d / 28)); } break; }
    case 'unlock': { const o = w.golds && w.golds.find(q => q.idx === e.k); if (o) o.lock = false; fx.confetti(v3, 40); fx.sparkle(v3, 30, '#ffe066'); toast('🔓 ⭐ ' + t('starFree'), 3200); break; }
    case 'note': if (w.noteBars && w.noteBars[e.k]) w.noteBars[e.k].k = 1; fx.sparkle(v3.clone().setY(e.y - 0.4), 7, ['#ff5a4d', '#ff9a3c', '#ffd23d', '#7dd34f', '#38c8b0', '#3f9dff', '#8a6bff', '#ff6fc0'][e.k & 7]); break;
    case 'clack': fx.dust(v3, 3, '#ffffff', 0.9, 0.1); break;
    case 'uncouple': fx.sparkle(v3, 20, '#ffb347'); fx.puff(v3, 10, '#ffffff', 2, 0.2); shakeAll(0.22); break;
    case 'clang': shake(e.s, 0.5); break;
    case 'brake': bigText('🛑'); shakeAll(0.9); for (let i = 0; i < 8; i++) setTimeout(() => { if (App.world === w) for (const q of [-1.6, 1.6]) for (let k = 0; k < 6; k++) fx.emit({ p: new THREE.Vector3(q, 0.1, e.z - 20 + Math.random() * 18), v: new THREE.Vector3(q * (1 + Math.random() * 2), 1 + Math.random() * 3, -8 - Math.random() * 8), life: 0.5, size: 0.14, col: '#ffcf5a', g: -9, k: 2, al: 1 }); }, i * 330); break;
    case 'trainjump': bigText('😱'); shakeAll(1.1); break;
    case 'boost': fx.sparkle(v3, 18, '#7fe9ff'); shakeAll(0.18); break;
    case 'baa': if (e.k) fx.bits(v3, 5, ['#ffffff', '#f4eee2']); break;
    case 'pen': if (Array.isArray(e.k)) { fx.sparkle(v3, 14, '#bfffc8'); toast('🐑 ' + e.k[0] + ' / ' + e.k[1], 1600); } break;
    case 'respawn': if (isLocalSlot(e.s)) w.myFalls = (w.myFalls | 0) + 1; break;
    case 'hop': fx.puff(v3.clone().setY(e.y - 0.6), 12, '#ffffff', 2.4, 0.13); fx.sparkle(v3.clone().setY(e.y - 0.5), 8, '#ffe9a8'); break;
    case 'dash': { const a = +e.k || 0; for (let i = 0; i < 16; i++) fx.emit({ p: v3.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.7)), v: new THREE.Vector3(-Math.sin(a) * (2 + Math.random() * 5), Math.random() * 0.8, -Math.cos(a) * (2 + Math.random() * 5)), life: 0.35 + Math.random() * 0.3, size: 0.2 + Math.random() * 0.2, col: i % 3 ? '#ffffff' : '#bfe4ff', drag: 1.5, k: 1, al: 0.6 }); shake(e.s, 0.16); break; }
    case 'cloud': cloudFx(v3, +e.k || 4.4); fx.puff(v3, 10, '#ffffff', 1.8, 0.2); break;
    case 'titan': fx.dust(v3.clone().setY(e.y - 0.6), 22, dustCol(), 3.2, 0.24); fx.stars(v3.clone().setY(e.y + 1), 8); shake(e.s, 0.6); break;
    case 'grow': case 'shrink': fx.sparkle(v3, 20, '#d9c2ff'); fx.puff(v3, 10, '#efe6ff', 1.8, 0.14); break;
    case 'quake': { const k = +e.k || 0.5; fx.dust(v3, 20 + k * 16, dustCol(), 3.4 + k * 2, 0.28); fx.bits(v3.clone().setY(e.y + 0.1), 12, grassCols()); for (const L of App.locals) { const v = w.views.get(L.id), d = v ? v.root.position.distanceTo(v3) : 99; if (d < 18) L.shake = Math.max(L.shake || 0, (0.35 + k * 0.5) * (1 - d / 20)); } break; }
    case 'grip': fx.puff(v3, 8, '#ffffff', 1.4, 0.1); fx.stars(v3, 3); break;
    case 'twin': fx.dust(v3.clone().setY(e.y - 0.6), 16, '#b9b2a6', 2.2, 0.2); fx.bits(v3, 8, ['#b9b2a6', '#d6d0c4']); break;
    case 'nopw': if (isLocalSlot(e.s)) { const q = $('#pwHud'); if (q) { q.classList.remove('no'); void q.offsetWidth; q.classList.add('no'); } } break;
    case 'gold': { w.gotGold(e.k); fx.sparkle(v3, 44, '#ffe066'); fx.stars(v3, 12); fx.confetti(v3.clone().setY(e.y + 0.6), 24); const id = LEVELS[App.level] && LEVELS[App.level].id, G = progress.gold || (progress.gold = {}), had = G[id] || (G[id] = []), nw = !had.includes(e.k); if (nw) { had.push(e.k); saveProgress(); powerNews(); } const n = w.golds.filter(q => q.got || q.had).length; bigText('⭐ ' + n + ' / ' + w.golds.length); if (n === w.golds.length && nw) setTimeout(() => { if (App.world === w) { sfx('finish'); toast('🌟 ' + t('goldAll'), 3200); } }, 700); break; }
    case 'ring': { fx.sparkle(v3, 30, '#ffe27a'); fx.confetti(v3, 16); const R = w.ringSet, n = R ? R.filter((q, i) => { if (i === e.k) q.got = 1; return q.got; }).length : 0; if (R && App.screen === 'game') toast('⭕ ' + n + ' / ' + R.length, 1200); break; }
    case 'finish': if (!quiet) levelDone(Array.isArray(e.k) ? e.k : null); break;
  }
}
// the cloud power: a soft puff you can stand on for a few seconds
function cloudFx(p, life) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.94, emissive: '#dfe9ff', emissiveIntensity: 0.25 }), r = [[0, 0, 0, 0.62], [0.55, -0.02, 0.1, 0.46], [-0.56, -0.02, -0.06, 0.48], [0.1, -0.02, 0.56, 0.44], [-0.08, -0.02, -0.58, 0.45], [0.42, -0.05, -0.42, 0.36], [-0.42, -0.05, 0.42, 0.37]];
  for (const [x, y, z, s] of r) { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), m); q.scale.set(s, s * 0.42, s); q.position.set(x, y - 0.03, z); q.castShadow = true; q.receiveShadow = true; g.add(q); }
  g.position.copy(p); addTfx(g, life, k => { const a = Math.min(1, k * 14), z = k > 0.8 ? (1 - k) / 0.2 : 1, w = k > 0.72 ? 1 + Math.sin(k * 90) * 0.05 : 1; g.scale.setScalar(Math.max(0.01, a * (0.35 + 0.65 * z)) * w); m.opacity = 0.94 * Math.min(1, z * 1.6); });
}
// a small round badge with your power: greyed out while it recharges
function powerHud(w) {
  let el = $('#pwHud'); if (!el) { el = document.createElement('div'); el.id = 'pwHud'; el.innerHTML = '<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19.5"/><circle class="r" cx="22" cy="22" r="19.5"/></svg><b></b><i></i>'; document.body.appendChild(el); }
  const L = App.locals[0], id = L && w && w.powers ? w.powersFix || powerId(L.id) : 'none', on = !!(w && w.powers && id !== 'none' && App.screen === 'game' && !App.shot && App.locals.length === 1 && !mySeat(L)); if (el.hidden !== !on) el.hidden = !on; const tb = $('#tPower'); if (tb) { const show = on && touch.on && !powerOf(id).auto; if (tb.hidden === show) tb.hidden = !show; if (show && tb.textContent !== powerOf(id).icon) tb.textContent = powerOf(id).icon; }
  if (!on) return; const q = powerOf(id), p = w.players.find(o => o.id === L.id); if (p) el._cd = p.titanT > 0 ? [p.titanT / 9, 1] : [q.cd ? 1 - Math.min(1, p.pcd / q.cd) : 1, 0]; const [k, act] = el._cd || [1, 0], kk = Math.round(k * 50) / 50, dk = devKind(), key = q.auto ? (dk === 'gp' ? 'A' : dk === 'touch' ? '⤒' : 'Space') + (id === 'hop' ? ' ×2' : '') : dk === 'gp' ? 'RB' : dk === 'touch' ? '' : 'G', sg = id + kk + act + key;
  if (el._s === sg) return; el._s = sg; el.children[1].textContent = q.icon; el.children[2].textContent = key; el.children[2].hidden = !key; el.querySelector('.r').style.strokeDashoffset = String(122.5 * (1 - kk)); el.classList.toggle('wait', kk < 1 && !act); el.classList.toggle('act', !!act);
}
const powerId = pid => { const r = App.roster.find(q => q.id === pid); return (r && r.look && r.look.p) || 'hop'; };
// change your power at any time; a friend's computer tells the host
function setPower(id) {
  if (!ownsPower(id)) return false; profile.power = id; saveProfile(); const my = App.locals[0] ? App.locals[0].id : 1, r = App.roster.find(q => q.id === my); if (r) r.look = Object.assign({}, r.look, { p: id });
  if (App.mode === 'client') { if (App.hostConn) App.hostConn.send({ t: 'pw', p: id }); } else if (App.world) { const p = App.world.players.find(q => q.id === my); if (p) { p.resetPower(); p.pwid = id; p.pcd = 0; } } return true;
}
// a new power is ready: say so once
function powerNews() { const n = starTotal(progress), was = progress.pwSeen | 0; const fresh = POWERS.filter(p => p.need > was && p.need <= n); if (n > was) { progress.pwSeen = n; saveProgress(); } if (fresh.length) setTimeout(() => { sfx('checkpoint'); bigText(fresh[0].icon + ' ' + t('pwNew', { n: t('pw_' + fresh[0].id) })); toast('⚡ ' + t('pwPick'), 5200); }, 1500); }
// temporary effects (warning rings, lightning bolts) that live for a moment
function addTfx(obj, life, upd) { gfx.scene.add(obj); App.tfx.push({ obj, t: 0, life, upd }); }
function updateTfx(dt) { for (let i = App.tfx.length - 1; i >= 0; i--) { const f = App.tfx[i]; f.t += dt; if (f.upd) f.upd(f.t / f.life, f.obj); if (f.t >= f.life) { gfx.scene.remove(f.obj); f.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); App.tfx.splice(i, 1); } } }
function clearTfx() { for (const f of App.tfx) gfx.scene.remove(f.obj); App.tfx = []; }
function ringWarn(p, life) {
  const g = new THREE.Group(); g.position.set(p.x, p.y + 0.06, p.z);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.7, 40), new THREE.MeshBasicMaterial({ color: '#ff4d3d', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; g.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40), new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.18, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.01; g.add(disc);
  addTfx(g, life, (k) => { const s = 1 + Math.sin(k * 30) * 0.06; ring.scale.setScalar(s); disc.scale.setScalar(Math.max(0.05, k)); ring.material.opacity = 0.5 + 0.45 * Math.abs(Math.sin(k * 18)); });
}
function strikeFx(p) {
  const b = boltMesh(new THREE.Vector3(p.x + (Math.random() - 0.5) * 6, p.y + 24, p.z + (Math.random() - 0.5) * 6), new THREE.Vector3(p.x, p.y, p.z));
  addTfx(b, 0.22); gfx.lightning = 1;
  const v = new THREE.Vector3(p.x, p.y + 0.2, p.z); gfx.fx.puff(v, 18, '#e8f4ff', 3.5, 0.2); gfx.fx.sparkle(v, 24, '#9fd4ff'); gfx.fx.dust(v, 12, '#5d5a5e', 2.6, 0.2);
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), new THREE.MeshBasicMaterial({ color: '#1d1f26', transparent: true, opacity: 0.55, depthWrite: false })); scorch.rotation.x = -Math.PI / 2; scorch.position.set(p.x, p.y + 0.03, p.z);
  addTfx(scorch, 5, k => { scorch.material.opacity = 0.55 * (1 - k); });
}
let bigT = 0;
function bigText(s) { const el = $('#big'); el.textContent = s; el.hidden = false; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); clearTimeout(bigT); bigT = setTimeout(() => { el.hidden = true; }, 2200); }
function isLocalSlot(slot) { const r = App.roster.find(x => x.slot === slot); return !!(r && App.locals.some(L => L.id === r.id)); }
const fmtRace = s => { const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + r.toFixed(1).padStart(4, '0'); };
function viewOfSlot(slot) { const w = App.world; if (!w || slot == null) return null; const r = App.roster.find(x => x.slot === slot); if (r) return w.views.get(r.id) || null; if (slot >= 20) return w.views.get(180 + slot) || null; const p = w.players.find(q => q.slot === slot); return p ? w.views.get(p.id) : null; }
function slotName(s) { const r = App.roster.find(q => q.slot === s); return r ? r.name || t('player', { n: r.slot + 1 }) : '?'; }
function say(view, text, dur) { if (view && text && !App.shot) view.say(text, dur); }
function pick(key, n) { return t(key + Math.floor(Math.random() * n)); }
const inRoom = () => ['attic', 'kitchen', 'parlor', 'nursery', 'hearth', 'room'].includes(gfx.themeName);   // no grass on these floors, and less dust
function dustCol() { const th = gfx.themeName; return th === 'dusk' ? '#b7a9c9' : th === 'sunset' ? '#e2b99a' : '#d9c8a8'; }
function grassCols() { const T = gfx.theme; return [T.grass, T.grass2, '#9bd46e']; }
function shake(slot, k) { const r = App.roster.find(x => x.slot === slot); const L = r && App.locals.find(l => l.id === r.id); if (L) { L.shake = Math.max(L.shake || 0, k); haptic(L, k); } }
function shakeAll(k) { for (const L of App.locals) { L.shake = Math.max(L.shake || 0, k); haptic(L, k * 0.8); } }
// hits and crashes rumble the controller of the player they happen to (or buzz the phone)
function haptic(L, k) {
  if (settings.rumble === false || App.shot || !(k > 0.15)) return; const now = performance.now(); if (now - (L.hapT || 0) < 140) return; L.hapT = now;
  const ps = L.dev === 'km' ? [] : L.dev === 'any' ? (lastInputDevice() === 'gp' ? pads() : []) : pads().filter(p => 'gp' + p.index === L.dev);
  for (const p of ps) { const a = p.vibrationActuator; if (a && a.playEffect) try { const q = a.playEffect('dual-rumble', { duration: Math.round(70 + k * 200), strongMagnitude: Math.min(1, k * 0.75), weakMagnitude: Math.min(1, 0.25 + k * 0.6) }); if (q && q.catch) q.catch(() => {}); } catch (e) {} }
  if (touch.on && L.idx === 0 && lastInputDevice() === 'touch' && navigator.vibrate) try { navigator.vibrate(Math.round(25 + k * 70)); } catch (e) {}
}

/* ---------------- main loop ---------------- */
function frame(now) {
  requestAnimationFrame(frame); lastRaf = now;
  if (!paceFrame(now)) return;
  const dt = Math.max(0.001, Math.min(0.1, (now - last) / 1000)); last = Math.max(last, now);   // a host's second clock may be a little ahead of the screen's: time never runs backwards
  tick(now, dt, true);
}
// Frame pacing. On a fast screen (120–240 Hz) that the game can't fill every refresh, frames come out unevenly: some stay
// on screen for one refresh, some for two, and that reads as stutter even at 90 fps. Then the game draws on every second
// (or third) refresh instead, so each frame is shown equally long (72 even frames on a 144 Hz screen look smoother than
// 100 uneven ones). It never goes below 50 frames a second, so a 60 Hz screen is never halved, and it keeps checking
// whether the faster rate would hold again.
const pace = { raw: [], hz: 0, R: 0, div: 1, k: 0, prev: 0, rend: 0, miss: 0, good: 0, rate: 0, probe: 0, holdT: 0, fails: 0, off: QS.get('pace') === '0' };
function paceFrame(now) {
  const P = pace, d = P.prev ? now - P.prev : 0; P.prev = now;
  if (d > 0 && d < 100) { P.raw.push(d); if (P.raw.length > 180) P.raw.shift(); }
  if (P.raw.length >= 60 && (++P.k % 60 === 0 || !P.R)) { const s = P.raw.slice().sort((a, b) => a - b); P.R = s[Math.floor(s.length * 0.2)]; P.hz = 1000 / P.R; }
  if (P.off || !P.R || document.hidden) { P.div = 1; P.rend = now; return true; }
  // skip refreshes that fall inside the current frame's slot (a little slack: refresh times jitter by a fraction of a millisecond)
  if (P.div > 1 && P.rend && now - P.rend < (P.div - 0.5) * P.R) return false;
  if (P.rend) { const gap = now - P.rend; if (gap < 250) { if (gap > (P.div + 0.5) * P.R) P.miss++; else P.good++; } }
  P.rend = now;
  if (P.miss + P.good >= Math.max(30, P.hz / P.div)) {   // about one second of frames
    const rate = P.rate = P.miss / (P.miss + P.good); P.miss = 0; P.good = 0;
    if (App.screen !== 'game' || App.levelTime < 3 || warm.until) return true;   // loading hitches say nothing about the steady frame rate
    if (rate > 0.12 && P.hz / (P.div + 1) >= 50) { P.div++; P.probe = 0; P.holdT = now + 8000; }
    else if (P.probe && rate > 0.12) { P.div++; P.probe = 0; P.fails++; P.holdT = now + Math.min(300000, 20000 * 2 ** P.fails); }   // the faster rate didn't hold: wait longer before trying again
    else if (P.probe) P.probe = 0;
    else if (P.div > 1 && rate < 0.02 && now > P.holdT) { P.div--; P.probe = 1; }
  }
  return true;
}
// ticker keeps a hosted game running when the tab is hidden
let ticker = null;
function ensureTicker() {
  const need = App.mode === 'host';
  if (need && !ticker) { ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},33)'], { type: 'text/javascript' }))); ticker.onmessage = () => { const n = performance.now(); if (n - lastRaf > 150) { const dt = Math.max(0.001, Math.min(0.1, (n - last) / 1000)); last = Math.max(last, n); tick(n, dt, false); } }; }
  else if (!need && ticker) { ticker.terminate(); ticker = null; }
}
function tick(now, dt, render) {
  if (App.freeze) { endFrame(); return; }
  ensureTicker();
  { const ig = App.screen === 'game' && !touch.on; if (document.body.classList.contains('ingame') !== ig) document.body.classList.toggle('ingame', ig); }
  menuNav(dt);
  const w = App.world; setSurvMode(!!(w && w.surv));
  App.tabEat = false; if (App.screen === 'craft' && (keyEdge('Tab') || keyEdge('Escape'))) { resume(); App.tabEat = true; }
  if (w && warm.until) { warmTick(false); App.acc = 0; netTick(dt); endFrame(); return; }
  if (w) {
    const simulate = App.mode !== 'client' && !(App.paused && (App.screen === 'pause' || App.screen === 'craft'));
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
    if (render) {
      sceneTick(dt); if (cine.active) cine.update(dt);
      updateTfx(dt);
      { const W = gfx.weather; W.set(App.mode === 'menu' ? 'clear' : (w.wx || 'clear')); const on = App.screen === 'game' || App.screen === 'pause'; { const wv = settings.wxVol ?? 1; ambientSet(on ? W.cur.rain * wv : 0, on ? (W.cur.wind + W.cur.snow * 0.4) * wv : 0); } natureTick(w, on, W, dt); }
      updateFeet(w); footsteps(w); updateCameras(dt); if (booth && App.screen === 'custom') booth.tick(); vcFrame(w, dt); { const R = views(); App.locals.forEach((L, i) => { const q = R[i]; L.rect = q && q.camera === L.cam ? [q.x, q.y, q.w, q.h] : [0, 0, 1, 1]; }); eyeDots(App.locals, App.screen === 'game' && !App.shot && !App.done); } if (gunUI) gunUI.tick(dt, w, App.locals, App.screen === 'game'); if (lifeUI) lifeUI.tick(dt, w, App.locals, App.screen === 'game' && !App.shot); if (sagaUI && w.saga) { sagaUI.tick(dt, App.locals, App.screen === 'game' && !App.shot); if (booth) booth.tick(4); } if (partyUI) partyUI.tick(dt, w, App.locals[0], App.screen === 'game' && !App.shot); if (modeUI) { modeUI.tick(w, (App.screen === 'game' || App.screen === 'pause') && !App.shot); teamLook(w); } if (photoUI) photoUI.hud(App.screen === 'game' && !App.shot); updateWorldHud(dt); gfx.fx.update(dt); gfx.render(views(), now / 1000);
      warmTick(true);
    }
  }
  netTick(dt);
  endFrame();
  if (render) fpsTick(dt);
}
let fpsMax = 0; const fpsDts = [];
function fpsTick(dt) {
  fpsAcc += dt; fpsN++; fpsMax = Math.max(fpsMax, dt); fpsDts.push(dt);
  if (fpsAcc >= 0.5) {
    fpsShow = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; const el = $('#fps'); el.style.display = settings.fps ? 'block' : 'none'; if (settings.fps) el.textContent = fpsShow + ' FPS · ' + gfx.quality + ' · ' + Math.round(gfx.pr * 100) + '%' + (pace.hz ? ' · ' + Math.round(pace.hz) + ' Hz' + (pace.div > 1 ? ' ÷' + pace.div : '') : '');
    // the typical frame of this half second (a single hitch, like a new sound or a shader, says nothing about the graphics card)
    fpsDts.sort((a, b) => a - b); const med = fpsDts[fpsDts.length >> 1] || 1 / 60, typical = 1 / Math.max(med, 1e-3); fpsDts.length = 0;
    // a window behind other windows gets only a frame or two a second from the browser: that says nothing about the
    // graphics card, so it must not drag the resolution and quality down (and keep them down once you come back)
    const stalled = fpsMax > 0.5 || fpsShow < 5 || document.hidden || App.levelTime < 3; fpsMax = 0;
    if (App.screen === 'game' && !stalled) { dynRes(typical); autoQuality(typical); }
  }
}
// dynamic resolution: a slow stretch lowers the render scale a step at a time, a long smooth one raises it again.
// Each change reallocates the render targets (a short hitch), so it reacts only to slowness that lasts, then waits.
let dynLow = 0, dynHigh = 0, dynCD = 0;
function dynRes(fps) {
  dynCD--;
  // frames that keep missing the refresh even at the slowest even pace count as slow too
  const late = pace.div > 1 && !pace.probe && pace.rate > 0.2;
  if (fps < 48 || late) { dynLow++; dynHigh = 0; } else if (fps > 57 && pace.rate < 0.05) { dynHigh++; dynLow = 0; } else { dynLow = 0; dynHigh = 0; }
  if (dynCD > 0) return;
  if (dynLow >= 3 && (gfx.dyn || 1) > 0.56) { gfx.dyn = Math.max(0.55, (gfx.dyn || 1) * 0.85); gfx.updatePR(); dynLow = 0; dynCD = 10; }
  else if (dynHigh >= 20 && (gfx.dyn || 1) < 1) { gfx.dyn = Math.min(1, (gfx.dyn || 1) * 1.1); gfx.updatePR(); dynHigh = 0; dynCD = 12; }
}
// the resolution adapts first; the quality level (a shader rebuild) only changes when that isn't enough, and only takes
// effect when the next level loads (never in the middle of a jump); it never climbs back to a level it had to leave
let qNoUp = null;
function autoQuality(fps) {
  if (settings.quality !== 'auto') return;
  const dyn = gfx.dyn || 1, full = dyn >= 0.99;
  if (!full && dyn > 0.6) { qSamples = []; return; }
  qT++; if (qT < 4) return; qSamples.push(fps); if (qSamples.length < (full ? 24 : 10)) return;
  const avg = qSamples.reduce((a, b) => a + b, 0) / qSamples.length; qSamples = [];
  const cur = settings.autoQ, LV = ['low', 'medium', 'high'], up = LV[LV.indexOf(cur) + 1];
  if (!full && avg < 38 && cur !== 'low') { qNoUp = cur; setAutoQ(cur === 'high' ? 'medium' : 'low'); }
  else if (full && avg >= 57 && up && up !== qNoUp && !(qNoUp === 'medium' && up === 'high')) setAutoQ(up);
}

/* ---------------- input & cameras ---------------- */
function readMerged(dev, dt) {
  if (dev !== 'any') return readDevice(dev, dt, settings);
  const a = readDevice('km', dt, settings);
  for (const p of pads()) { const b = readDevice('gp' + p.index, dt, settings); a.selCycle = a.selCycle || b.selCycle; a.item = a.item || b.item; a.mx += b.mx; a.my += b.my; a.lookX += b.lookX; a.lookY += b.lookY; a.jump = a.jump || b.jump; a.gl = a.gl || b.gl; a.gr = a.gr || b.gr; a.zoom += b.zoom; a.flop = a.flop || b.flop; a.shout = a.shout || b.shout; a.emote = a.emote || b.emote; a.use = a.use || b.use; a.bk |= b.bk; a.wheel = a.wheel || b.wheel; a.dcyc = a.dcyc || b.dcyc; if (b.stick && Math.hypot(...b.stick) > 0.4) a.stick = b.stick; break; }
  return a;
}
/* ---------------- photographs you can walk into ---------------- */
let photoUI = null;
function photoAttach(w) {
  if (!photoUI) photoUI = new PhotoUI({ gfx, t, sfx: (a, k) => sfx(a, null, 0, k), dev: devKind, got: () => { sfx('pick', null); toast('📸 ' + t('phGot'), 2200); }, locals: () => App.locals, ask: (id, op) => { const P = App.world && App.world.photo; if (!P) return; if (App.mode === 'client') { if (App.hostConn) App.hostConn.send({ t: 'ph', op }); } else P.act(id, op); }, askPx: (id, op) => { const X = App.world && App.world.persp; if (!X) return; if (App.mode === 'client') { if (App.hostConn) App.hostConn.send({ t: 'px', op }); } else X.act(id, op); } });
  if (w.photo && !w.photo.plain) w.photo.tell = op => { if (App.mode === 'host') broadcast({ t: 'pho', op }); photoUI.develop(w.photo.fresh); w.photo.fresh = null; };
  if (w.persp) { w.persp.tell = op => { if (App.mode === 'host') broadcast({ t: 'pxo', op }); }; w.mine = id => App.locals.some(l => l.id === id); w.slotOf = id => { const r = App.roster.find(q => q.id === id); return r ? r.slot : -1; }; }
  photoUI.attach(w);
}
const photoLog = () => { const P = App.world && App.world.photo; return P && P.log.length ? P.joinInfo() : null; };
function gatherInput(dt) {
  const w = App.world; if (!w) return;
  const active = App.screen === 'game';
  for (const L of App.locals) {
    const o = active ? readMerged(L.dev, dt) : { mx: 0, my: 0, lookX: 0, lookY: 0, jump: false, gl: false, gr: false, zoom: 0, flop: false, shout: false, emote: 0, use: false };
    if (active && w.photo && !w.photo.plain) photoUI.input(L, o, dt);
    // the wheel with the dances: while it is open the mouse (or the stick) points at one of them instead of turning the camera
    if (active && !w.surv && partyUI && (o.wheel || partyUI.whl.has(L.id) && !partyUI.whl.get(L.id).e.classList.contains('tap'))) { const st = o.stick, inv = settings.invertY ? -1 : 1, W = partyUI.whl.get(L.id); if (st && W && Math.hypot(...st) > 0.4) { W.x = st[0]; W.y = st[1]; } const m = partyUI.wheel(L, !!o.wheel, st ? 0 : o.lookX * 5, st ? 0 : o.lookY * inv * 5, dt); if (m) L.emQ = { m, t: 0.2 }; o.lookX = o.lookY = 0; o.zoom = 0; }
    if (active && L.idx === 0 && w.tale) { if (callTick(App, L, w, dt, keyEdge('Tab'), keyDown('Tab'), () => swapMate(L))) continue; } else if (active && L.idx === 0 && (keyEdge('Tab') || App.swapReq)) { App.swapReq = false; if (swapMate(L)) continue; }
    let gb = 0; if (active && gunUI && !w.surv) gb = gunUI.buttons(w, L, o, dt); else { L.gk = 0; L.aim = false; }
    if (L.emQ) { o.emote = L.emQ.m; if ((L.emQ.t -= dt) <= 0) L.emQ = null; }
    if (o.dcyc && !L.dcyc) { if (L.fp) { eyesOn(L, false); L.dist = 3.4; } else if (L.dist >= 6.6) eyesOn(L, true); else L.dist = L.dist < 4.4 ? 5.6 : 8; } L.dcyc = !!o.dcyc;
    L.yaw -= o.lookX; L.pitch = Math.max(-1.2, Math.min(1.1, L.pitch - o.lookY)); L.lookT = Math.abs(o.lookX) + Math.abs(o.lookY) > 0.002 ? 0 : (L.lookT || 0) + dt; if (L.fp == null) L.fp = L.idx === 0 && !!settings.eyes; if (o.zoom < 0 && L.dist <= 2.6 && !L.fp) { if ((L.zmQ = (L.zmQ || 0) + 1) > 1) eyesOn(L, true); } else if (o.zoom > 0 && L.fp) { eyesOn(L, false); L.dist = 2.6; } else if (o.zoom) L.zmQ = 0; if (!L.fp) L.dist = Math.max(2.6, Math.min(9, L.dist + o.zoom * 0.5));
    const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), rx = -Math.cos(L.yaw), rz = Math.sin(L.yaw);
    let mx = fx * o.my + rx * o.mx, mz = fz * o.my + rz * o.mx; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    if (active && ((L.dev === 'km' || L.dev === 'any') && keyEdge('KeyV') || (L.idx === 0 && App.viewToggle))) { App.viewToggle = false; L.selfie = false; eyesOn(L, !L.fp); }
    if (active && ((L.dev === 'km' || L.dev === 'any') && keyEdge('KeyP') || (L.dev !== 'km' && !w.surv && padSelfie(L)) || (L.idx === 0 && App.selfieToggle))) { L.selfie = !L.selfie; if (L.idx === 0) App.selfieToggle = false; }
    if (!active) L.selfie = false;
    const v = L.selfie && w.views.get(L.id);
    let bk = o.bk | gb;
    if (w.surv && active) { const cb = bk & 32; if (cb && !L.craftHeld && L.idx === 0) craftScreen(); L.craftHeld = !!cb; bk &= ~32; if (L.dev === 'km' || L.dev === 'any') { [['Digit7', 3], ['Digit8', 4], ['Digit9', 5], ['Digit0', 6]].forEach(([c, i]) => { if (keyEdge(c)) doCraft(L, i); }); if (keyEdge('Tab') && !App.tabEat && L.idx === 0) craftScreen(); } }
    // survival hotbar: number keys, the d-pad (cycles through what you own), a tap on the slot, or a new weapon just crafted
    if (w.surv) { const d = w.surv.info(L.id), own = i => owns(d, i); if (active && o.sel) L.sel = o.sel - 1; if (o.selCycle && !L.selHeld) { let k = (L.sel | 0); for (let n = 0; n < HELD.length; n++) { k = (k + 1) % HELD.length; if (own(k)) break; } L.sel = k; } L.selHeld = !!o.selCycle;
      if (L.idx === 0 && App.selReq != null) { L.sel = App.selReq; App.selReq = null; } if ((d.selHint | 0) !== (L.selHint | 0)) { if (L.selHint != null) { const nw = HELD.map((h, i) => i).filter(i => i > 0 && own(i) && !(L.owned || []).includes(i)); if (nw.length) L.sel = nw[nw.length - 1]; } L.selHint = d.selHint | 0; } L.owned = HELD.map((h, i) => i).filter(own); if (!own(L.sel | 0)) L.sel = 0;
      if (L.arm && (bk & 1)) { bk = (bk & ~1) | (L.arm === 6 ? 1024 : 2048); L.armHeld = true; } else if (L.armHeld && !(bk & 1)) { L.arm = 0; L.armHeld = false; } }
    L.input = { mx, mz, yaw: v ? v.yaw : L.yaw, pitch: L.selfie ? 0 : L.pitch, jump: o.jump, gl: o.gl, gr: o.gr, flop: !!o.flop, shout: !!o.shout || !!(w.micShout && L.idx === 0 && vc.loud()), emote: w.surv ? 0 : o.emote | 0, dx: Math.max(-1, Math.min(1, o.mx)), dy: Math.max(-1, Math.min(1, o.my)), use: !!o.use, bk, cq: L.cq | 0, sel: L.sel | 0, ey: L.fpk > 0.6 && !L.selfie && L.fpU > 0 && !L.scopedOut ? Math.round(L.fpU * 100) / 100 : 0 };
  }
  App.selfieToggle = App.viewToggle = false;
}
// out of the player's own eyes, or from behind
function eyesOn(L, on) { if (!!L.fp === !!on) return; L.fp = on; L.zmQ = 0; if (L.idx === 0) { settings.eyes = on; saveSettings(); } sfx('swap', null); if (!App.shot) toast((on ? '👁️ ' : '🎥 ') + t(on ? 'vwEyes' : 'vwBack') + (devKind() === 'km' ? ' · V' : ''), 1600); }
// alone in a place for two: you are one of them, then the other. The one you leave stays as he is and keeps looking where he looked
function swapMate(L) { const w = App.world, m = App.roster.find(r => r.mate); if (!m || !w || !w.players.length) return false; const me = App.roster.find(r => r.kind === 'local'), to = L.id === m.id ? me.id : m.id, p = w.players.find(q => q.id === L.id), q = w.players.find(k => k.id === to); if (!p || !q) return false; if (w.tale) p.kept = (p.input.bk & 4096) ? [p.input.yaw, p.input.pitch] : null; Object.assign(p.input, { mx: 0, mz: 0, jump: false, use: false, emote: 0, flop: false, shout: false, bk: 0, dx: 0, dy: 0 }); L.id = to; L.yaw = q.input.yaw ?? q.facing; L.pitch = q.input.pitch || -0.12; L.tgt = null; L.input = null; if (L.ph && photoUI) { L.ph.on = false; L.ph.k = 0; L.ph.fade = null; const v = w.views.get(p.id); if (v) photoUI.body(v, false, L); } sfx('swap', null); if (!App.swapTold) { App.swapTold = 1; toast('⇄ ' + t('tabSwap'), 2600); } return true; }
function padSelfie(L) { const ps = L.dev === 'any' ? pads() : pads().filter(p => 'gp' + p.index === L.dev); for (const p of ps) { const now = !!(p.buttons[11] && p.buttons[11].pressed), k = 'sf' + p.index; const was = App[k]; App[k] = now; if (now && !was) return true; } return false; }
function applyInputs() {
  const w = App.world;
  for (const p of w.players) {
    if (p.foe && w.saga) { w.saga.brain(p, DT); continue; }
    if (p.bot) { if (w.mode && w.mode.bot) w.mode.bot(p, DT); else if (w.hide) hsBot(p, w, DT); else botThink(p, DT); continue; }
    const L = App.locals.find(l => l.id === p.id); if (w.tale) p.idle = !L && !App.remoteIn[p.id];
    if (L && L.input) Object.assign(p.input, L.input);
    else if (App.remoteIn[p.id]) Object.assign(p.input, App.remoteIn[p.id]);
    if (w.hide && w.hide.frozen(p.id)) Object.assign(p.input, { mx: 0, mz: 0, dx: 0, dy: 0, jump: false, gl: false, gr: false, use: false, bk: 0 }); // the seeker counts with eyes shut
    if (w.mode && w.mode.frozen(p.id)) Object.assign(p.input, { mx: 0, mz: 0, dx: 0, dy: 0, jump: false, gl: false, gr: false, use: false, bk: 0, flop: false });
    if (p.respawnYaw != null && L) { L.yaw = p.respawnYaw; p.respawnYaw = null; }
  }
}
const holdsByEye = (w, id) => { const p = w.players.find(q => q.id === id); if (p) return !!p.gz; if (w.gzv) for (const k in w.gzv) if (w.gzv[k][0] === id) return true; return false; };
const _t = new THREE.Vector3(), _d = new THREE.Vector3(), _vp = new THREE.Vector3(), _up = new THREE.Vector3(), _fw = new THREE.Vector3();
function mySeat(L) { const w = App.world; if (!w || !w.vehicles.length) return null; const p = w.players.find(q => q.id === L.id); if (p) return p.seat ? { v: p.seat.v, i: p.seat.i } : null; const g = w.ghosts.get(L.id), s = g && g.state && g.state.seat; return s && w.vehicles[s[0]] ? { v: w.vehicles[s[0]], i: s[1] } : null; }
// what the camera does not go through: whatever stands still, and the large things that move now and then
let CCW = null, CCF = null; function camCol(w) { if (CCW !== w) { CCW = w; CCF = c => { const b = c.parent(); return !!b && (b.isFixed() || !!w.camSolid && w.camSolid.has(b.handle)); }; } return CCF; }
function updateCameras(dt) {
  const w = App.world;
  if (App.camOverride) { const o = App.camOverride, cam = App.locals[0] ? App.locals[0].cam : gfx.camera; cam.fov = o.fov || 55; cam.position.set(...o.p); cam.lookAt(...o.t); if (!o.raw) path.cam(cam, new THREE.Vector3(...o.t)); gfx.focusShadow(new THREE.Vector3(...o.t), o.span || 28); return; }
  if (cine && cine.active) { setListener(cine.cam.position, 0); return; }
  if (App.mode === 'menu' || !App.locals.length) {
    if (!w.title) return; const page = App.screen === 'custom' ? (App.camFace ? 'face' : 'custom') : App.menuPage || (App.started ? 'menu' : 'title');
    titleCam(w, dt, gfx.camera, page, innerWidth / innerHeight, App.menuCam || (App.menuCam = {})); gfx.focusShadow(new THREE.Vector3(1, 1, 0), 17); setListener(gfx.camera.position, 0);
    return;
  }
  const many = App.locals.length > 1;
  let fsum = new THREE.Vector3(), fcount = 0;
  for (const L of App.locals) {
    const v = w.views.get(L.id); if (!v) continue;
    const seat = mySeat(L), vm = seat && seat.v ? seat.v.mesh : null;
    const p = vm ? _vp.copy(vm.position).add(_up.set(0, 0.6, 0)) : v.root.position; fsum.add(p); fcount++;
    if (vm) { const vy = Math.atan2(_fw.set(0, 0, 1).applyQuaternion(vm.quaternion).x, _fw.z); if (L.lookT > 1.0) { let d = vy - L.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); L.yaw += d * Math.min(1, dt * 2.2); L.pitch += ((L.fp ? -0.15 : -0.2) - L.pitch) * Math.min(1, dt * 1.5); } } eyeTurn(L, vm);
    // smoothed follow target: soaks up the wobble, flop tumbling and landing bumps
    if (!L.tgt) L.tgt = p.clone(); const fl = v.flopBlend > 0;
    const kx = Math.min(1, dt * (fl ? 7 : 16)), ky = Math.min(1, dt * (fl ? 4 : 9));
    L.tgt.x += (p.x - L.tgt.x) * kx; L.tgt.z += (p.z - L.tgt.z) * kx; L.tgt.y += (p.y - L.tgt.y) * ky;
    if (L.tgt.distanceToSquared(p) > 36) L.tgt.copy(p);
    const ks = v.ks || 1; _t.set(L.tgt.x, L.tgt.y + 0.85 * ks, L.tgt.z); if (w.tale && !vm) _t.y += Math.max(0, L.pitch) * 0.9 * ks;   // looking up at a friend: from a little higher
    // selfie: swing round to look at your own face
    L.sb = Math.max(0, Math.min(1, (L.sb || 0) + (L.selfie ? dt : -dt) * 2.5)); const sb = L.sb * L.sb * (3 - 2 * L.sb);
    let cyaw = L.yaw, cpitch = L.pitch, cdist = vm ? Math.max(L.dist, seat.v.kind === 'boat' ? 8.5 : seat.v.kind === 'heli' ? 11 : 7.2) : L.dist * (0.45 + 0.55 * ks);
    if (w.farCam) { const f = w.farCam(p.x, p.y, p.z); L.fc = (L.fc || 0) + ((f || 0) - (L.fc || 0)) * Math.min(1, dt * 2.5); if (L.fc > 0.05) cdist = Math.max(cdist, L.fc); }
    const gzH = !!(w.gaze && holdsByEye(w, L.id)); if (gzH !== !!L.gzH) { L.gzH = gzH; v.root.visible = v.limbs.visible = !gzH; } if (gzH) { cdist = 0.02; _t.set(p.x, p.y + 0.6 * ks, p.z); } if (w.scopes) L.cam.layers[w.atScope(L.id) ? 'enable' : 'disable'](SCOPE);
    if (sb > 0) { let fy = v.yaw + Math.PI - L.yaw; fy = Math.atan2(Math.sin(fy), Math.cos(fy)); cyaw = L.yaw + fy * sb; cpitch = L.pitch + (-0.12 - L.pitch) * sb; cdist = L.dist + (2.3 - L.dist) * sb; _t.y -= 0.25 * sb; }
    const gc = gunUI && !vm && sb === 0 ? gunUI.camera(w, L, v, dt) : null;
    if (gc) { if (gc.eye) { cdist = 0.02; _t.set(p.x, p.y + gc.eyeY * ks, p.z); } else { cdist *= gc.dist * (1 - 0.18 * (L.gunK || 0)); const sx = -Math.cos(cyaw), sz = Math.sin(cyaw), sh = w.pw.castRay(new w.RAY({ x: _t.x, y: _t.y, z: _t.z }, { x: sx, y: 0, z: sz }), gc.side + 0.25, true, w.QF.EXCLUDE_SENSORS, undefined, undefined, undefined, camCol(w)), k = sh ? Math.max(0, Math.min(gc.side, sh.timeOfImpact - 0.25)) : gc.side; _t.x += sx * k; _t.z += sz * k; } }
    // in the story one often looks up at the other: the camera stays behind you then instead of diving to the floor
    const lift = w.tale && !vm && !(gc && gc.eye) && cpitch > 0.40 ? cpitch : 0; if (lift) cpitch = 0.40 + 0.34 * (1 - Math.exp(-(cpitch - 0.40) / 0.34));
    _d.set(Math.sin(cyaw) * Math.cos(cpitch), Math.sin(cpitch), Math.cos(cyaw) * Math.cos(cpitch));
    // camera collision with static world
    let dist = cdist;
    const ray = new w.RAY({ x: _t.x, y: _t.y, z: _t.z }, { x: -_d.x, y: -_d.y, z: -_d.z });
    const hit = w.pw.castRay(ray, dist + 0.3, true, w.QF.EXCLUDE_SENSORS, undefined, undefined, undefined, camCol(w));
    const inEye = gzH || (gc && gc.eye); if (hit && !inEye) dist = Math.max(0.6, Math.min(dist, (hit.timeOfImpact ?? hit.toi) - 0.3));
    // the ray above starts over your head: also make sure that you are not completely hidden behind a low wall
    if (!vm && dist > 1.6 && !inEye) {
      const ox = L.tgt.x, oy = L.tgt.y + 0.26 * ks, oz = L.tgt.z, ex = _t.x - _d.x * dist - ox, ey = _t.y - _d.y * dist - oy, ez = _t.z - _d.z * dist - oz, len = Math.hypot(ex, ey, ez) || 1;
      const h2 = w.pw.castRay(new w.RAY({ x: ox, y: oy, z: oz }, { x: ex / len, y: ey / len, z: ez / len }), len, true, w.QF.EXCLUDE_SENSORS, undefined, undefined, undefined, camCol(w));
      L.hid = h2 ? Math.min(0.3, (L.hid || 0) + dt) : 0; if (h2 && L.hid > 0.14) dist = Math.max(0.9, Math.min(dist, (h2.timeOfImpact ?? h2.toi) - 0.3));
    }
    L.cd += (dist - L.cd) * Math.min(1, dt * (inEye || dist < L.cd ? 18 : gc ? 9 : 3)); if (gc && gc.eye) L.cd = 0.02;
    L.cam.position.set(_t.x - _d.x * L.cd, _t.y - _d.y * L.cd, _t.z - _d.z * L.cd);
    { const wy = w.waterAt(L.cam.position); if (wy != null && L.cam.position.y < wy + 0.4) L.cam.position.y = wy + 0.4; }
    if (lift) L.cam.lookAt(L.cam.position.x + Math.sin(cyaw) * Math.cos(lift), L.cam.position.y + Math.sin(lift), L.cam.position.z + Math.cos(cyaw) * Math.cos(lift)); else L.cam.lookAt(_t); const eyeK = eyeStep(L, v, vm, dt, sb === 0 && !gzH && !App.trip && !w.finished && !(L.ph && L.ph.k > 0.02), vm && seat.v.kind);
    // squeezed against a wall the camera would sit inside your own back: then you are not drawn
    { const c = L.cam.position, near = !vm && !inEye && !(eyeK > 0.02) && Math.hypot(c.x - p.x, c.z - p.z) < (L.near ? 0.92 : 0.80) * ks && c.y > p.y - 0.9 * ks && c.y < p.y + 1.45 * ks; if (near !== !!L.near) { L.near = near; if (App.locals.length === 1) v.inner.visible = !near; } }
    // speed kick + shake
    const pl = w.players.find(q => q.id === L.id), sp = pl ? pl.vel.length() : (w.ghosts.get(L.id)?.state?.vel?.length() || 0);
    if (L.dive > 0) { const vy = pl ? pl.vel.y : w.ghosts.get(L.id)?.state?.vel?.y || 0; if (p.y < 13 || w.cp > 0) { L.dive -= dt * 0.7; const k = Math.min(1, dt * 2.6); L.pitch += (-0.24 - L.pitch) * k; L.dist += (5.6 - L.dist) * k; } if (vy < -9 && App.screen === 'game') { L.wsp = (L.wsp || 0) + dt * 46; while (L.wsp > 1) { L.wsp--; const a = Math.random() * 6.28, r = 1.6 + Math.random() * 5.5; gfx.fx.emit({ p: new THREE.Vector3(p.x + Math.cos(a) * r, p.y - 4 - Math.random() * 9, p.z + Math.sin(a) * r), v: new THREE.Vector3(0, -3, 0), life: 0.55, size: 0.05 + Math.random() * 0.06, col: '#ffffff', drag: 0, k: 1, al: 0.75 }); } } }
    if (L.idx === 0) airSet(App.screen === 'game' ? sp : 0);
    L.fovK = (L.fovK || 0) + (Math.min(14, Math.max(0, sp - 8) * 1.4) - (L.fovK || 0)) * Math.min(1, dt * 3);
    { const scoped = w.surv && (L.sel | 0) === 4 && owns(w.surv.info(L.id), 4) && !mySeat(L); L.zoomK = (L.zoomK || 0) + ((scoped ? 1 : 0) - (L.zoomK || 0)) * Math.min(1, dt * 8); }
    L.cam.fov = (settings.fov + L.fovK) * (1 - (L.zoomK || 0) * 0.5); if (gc && gc.zoom > 1.001) L.cam.fov = 2 * Math.atan(Math.tan(L.cam.fov * Math.PI / 360) / gc.zoom) * 180 / Math.PI;
    if (L.shake > 0) { const k = L.shake * L.shake * 0.35, tt = performance.now() / 1000; L.cam.rotateX(Math.sin(tt * 61) * k * 0.08); L.cam.rotateY(Math.cos(tt * 53) * k * 0.08); L.cam.position.y += Math.sin(tt * 71) * k * 0.15; L.shake = Math.max(0, L.shake - dt * 1.6); }
    if (w.camHook) w.camHook(L, v, dt);
  }
  // a level may take the camera in hand for a moment (the train driving into its picture)
  const eye = App.world && App.world.eye, eyed = eye && eye.k > 0; if (eyed) for (const L of App.locals) if (L.tgt) { _m0.lookAt(eye.p, eye.t, _up.set(0, 1, 0)); _q0.setFromRotationMatrix(_m0); L.cam.position.lerp(eye.p, eye.k); L.cam.quaternion.slerp(_q0, eye.k); L.eyeT = (L.eyeT || new THREE.Vector3()).lerpVectors(L.tgt, eye.t, eye.k); }
  if (App.trip) tripCam(dt); const ear = App.locals[0].cam.position.clone(); if (path.on) for (const L of App.locals) if (L.tgt) path.cam(L.cam, App.trip && L.tripT ? L.tripT : eyed ? L.eyeT : L.tgt);
  gfx.flash = App.flashK || 0; if (App.flashK) App.flashK = Math.max(0, App.flashK - dt * 1.1); if (w.photo && !w.photo.plain) for (const L of App.locals) { const v = w.views.get(L.id); if (v) photoUI.camera(L, v, dt); }
  if (fcount) { fsum.divideScalar(fcount); gfx.focusShadow(fsum, many ? 34 : 24); }
  updateGuide(dt);
  const L0 = App.locals[0]; setListener(ear, L0.yaw);
}
// footsteps for the players on this screen: sand, grass, rock, snow, wood or splashing water
function footsteps(w) {
  if (!w || App.mode === 'menu' || App.screen !== 'game') return;
  for (const L of App.locals) { const v = w.views.get(L.id); if (!v || !v.wasGround || v.root.visible === false) continue; const st = Math.floor((v.walk || 0) / Math.PI); if (st === v._stp) continue; v._stp = st;
    const p = v.root.position, sp = v.prevVel ? Math.hypot(v.prevVel.x, v.prevVel.z) : 0; if (sp < 1.2) continue; let k = 0;
    if (w.water != null && p.y < w.water + 0.5) k = 4; else if (w.T && w.wild) { const g = w.T.at(p.x, p.z); k = p.y - 0.62 > g + 0.35 ? 2 : g < 2.4 ? 1 : g > 62 ? 3 : Math.abs(w.T.at(p.x + 2, p.z) - w.T.at(p.x - 2, p.z)) + Math.abs(w.T.at(p.x, p.z + 2) - w.T.at(p.x, p.z - 2)) > 2.6 ? 2 : 0; } else k = w.open ? 0 : 2;
    if (w.wx === 'snow' && k === 0) k = 3; sfx('foot', p, 0, k); }
}
// birds, crickets, owls and surf around the local player
function natureTick(w, on, W, dt) {
  App.natT = (App.natT || 0) - dt; const L = App.locals[0], v = L && w.views.get(L.id);
  if (App.natT <= 0 && v) { App.natT = 0.5; let sea = 0; const T = w.T, p = v.root.position; if (T && w.open) { for (let a = 0; a < 8; a++) { const x = p.x + Math.cos(a * 0.785) * 30, z = p.z + Math.sin(a * 0.785) * 30; if (T.at(x, z) < -1.5) sea += 0.125; } if (w.wild && w.surv && w.surv.lakes.some(Lk => Math.hypot(Lk.x - p.x, Lk.z - p.z) < Lk.r * 1.5)) sea *= 0.3; }
    App.natSt = { sea, forest: w.wild && T.forest ? 0.6 + T.forest(p.x, p.z) * 0.8 : 0.7 }; }
  const S = w.surv, night = S ? S.dayK() : (gfx.night || 0);
  natureSet(on && w.open && App.mode !== 'menu' ? { on: true, night, sea: (App.natSt || {}).sea || 0, rain: W.cur.rain, forest: (App.natSt || {}).forest } : { on: false });
  // autosave survival every 45 s
  if (S && on && App.mode !== 'client') { App.svSaveT = (App.svSaveT ?? 45) - dt; if (App.svSaveT <= 0) { App.svSaveT = 45; svSave(); } }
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
  G.t += dt; if (settings.hints && G.t > 75 && !G.on && !w.open) { G.on = true; toast(t('lost'), 3200); }
  if (keyEdgeH()) G.on = !G.on;
  if (settings.hints && w.surv && w.surv.parts >= 3 && !w.surv.radioFixed && !G.svAuto) { G.svAuto = true; G.on = true; }
  const goal = w.open ? worldGoal(w) : w.nextGoal(); const L = App.locals[0]; const v = L && w.views.get(L.id);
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
  if (cine && cine.active) return [{ camera: cine.cam, x: 0, y: 0, w: 1, h: 1 }];
  if (App.mode === 'menu' || !App.locals.length) return [{ camera: gfx.camera, x: 0, y: 0, w: 1, h: 1 }];
  const n = App.locals.length, wide = innerWidth / innerHeight > 1.15;
  if (n === 1) return [{ camera: App.locals[0].cam, x: 0, y: 0, w: 1, h: 1 }];
  if (n === 2) return wide ? [{ camera: App.locals[0].cam, x: 0, y: 0, w: 0.5, h: 1 }, { camera: App.locals[1].cam, x: 0.5, y: 0, w: 0.5, h: 1 }] : [{ camera: App.locals[0].cam, x: 0, y: 0.5, w: 1, h: 0.5 }, { camera: App.locals[1].cam, x: 0, y: 0, w: 1, h: 0.5 }];
  const q = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]];
  return App.locals.map((L, i) => ({ camera: L.cam, x: q[i][0], y: q[i][1], w: 0.5, h: 0.5 }));
}

/* ---------------- menu bots ---------------- */
function botThink(p, dt) {
  if (p.id === 1 && App.screen === 'custom') { const c = gfx.camera.position, a = Math.atan2(c.x - p.cur.p.x, c.z - p.cur.p.z); Object.assign(p.input, { mx: 0, mz: 0, jump: false, gl: false, gr: false, flop: false, emote: 0, yaw: a, pitch: 0 }); p.facing += Math.atan2(Math.sin(a - p.facing), Math.cos(a - p.facing)) * Math.min(1, dt * 4); const pp = p.cur.p; if (Math.hypot(pp.x + 1, pp.z) > 1.2) { p.input.mx = (-1 - pp.x) * 0.4; p.input.mz = -pp.z * 0.4; } return; }
  const ai = p.ai || (p.ai = { t: 0, tx: 0, tz: 0, grab: 0, idle: false });
  if (App.screen === 'custom' && ai.tx < 1.8) { ai.tx = 2.2 + Math.random() * 3; ai.tz = -3 + Math.random() * 2; ai.idle = false; ai.t = 3; }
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
async function hostRoom(o = {}) {
  leaveNet();
  App.mode = 'host'; App.code = genCode(); App.conns = new Map(); App.nextId = 2; App.remoteIn = {}; App.pub = o.pub !== false; App.slot = 0;
  App.roster = [me()]; App.faces = { 1: myFace };
  App.screen = 'connecting'; connectingScreen();
  try {
    App.net = await NET.host(App.code, {
      ready: slot => { App.slot = slot || 0; if (App.pub && !slot) toast(t('pubFull'), 2600); if (App.screen === 'connecting') { App.screen = 'lobby'; lobbyScreen(); } if (o.then) o.then(); },
      error: type => { if (type === 'unavailable-id' && !o.retry) hostRoom(Object.assign({}, o, { retry: true })); else if (App.mode === 'host' && App.screen === 'connecting') { leaveNet(); onlineScreen(t('netErr')); } },
      conn: conn => {
        conn.onmsg = m => hostMsg(conn, m);
        conn.onclose = () => {
          App.conns.delete(conn.id);
          const r = App.roster.find(x => x.conn === conn);
          if (r && !r.away) { r.away = true; r.conn = null; r.awayAt = performance.now(); if (vcOn.delete(r.id)) vcShare(); delete App.remoteIn[r.id]; const pl = App.world && App.world.players.find(q => q.id === r.id); if (pl) Object.assign(pl.input, { mx: 0, mz: 0, jump: false, gl: false, gr: false, flop: false, shout: false, emote: 0, use: false }); if (pl) pl.away = true; toast(t('lost2', { name: r.name }), 2500); syncLobby(); broadcast({ t: 'ro', roster: rosterPublic() }); }
        };
      }
    }, { pub: App.pub });
  } catch (e) { leaveNet(); onlineScreen(t('netErr')); }
}
function dropAway(r) { App.roster = App.roster.filter(x => x !== r); if (vcOn.delete(r.id)) vcShare(); if (App.world && App.level >= 0) App.world.removePlayer(r.id); delete App.remoteIn[r.id]; delete App.faces[r.id]; toast(t('left', { name: r.name }), 2500); syncLobby(); broadcast({ t: 'ro', roster: rosterPublic() }); }
function hostMsg(conn, m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'info?') { conn.send({ t: 'info', n: App.roster.filter(r => !r.away).length, max: MAXP, lv: App.level, name: myName(), v: PROTO, open: App.pub }); setTimeout(() => conn.close(), 1500); return; }
  if (m.t === 'hello') {
    if (m.v !== PROTO) { conn.send({ t: 'ver' }); setTimeout(() => conn.close(), 300); return; }
    const face = typeof m.face === 'string' && m.face.length < 90000 && FACE_RE.test(m.face) ? m.face : null;
    const tok = typeof m.tok === 'string' ? m.tok.slice(0, 16) : '';
    // a player coming back after a dropped connection keeps their slot
    const back = tok && App.roster.find(r => r.away && r.tok === tok);
    if (back) {
      back.away = false; { const p = App.world && App.world.players.find(q => q.id === back.id); if (p) p.away = false; } back.conn = conn; App.conns.set(conn.id, conn); if (face) App.faces[back.id] = face;
      conn.send({ t: 'welcome', id: back.id, code: App.code }); conn.send({ t: 'faces', f: App.faces });
      toast(t('back2', { name: back.name }), 2200); syncLobby();
      if (App.world && App.level >= 0) { conn.send({ t: 'lv', n: App.level, cp: App.world.cp, roster: rosterPublic(), rs: App.runSeed }); { const l = photoLog(); if (l) conn.send(l); const x = App.world.persp && App.world.persp.joinInfo(); if (x) conn.send(x); } broadcast({ t: 'ro', roster: rosterPublic() }); App.forceFull = true; const p = App.world.players.find(q => q.id === back.id); if (p) App.world.respawnPlayer(p); }
      return;
    }
    if (App.roster.length >= MAXP) { const b = App.roster.find(r => r.pbot); if (b) dropBot(b); }
    if (App.roster.length >= MAXP) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); return; }
    const id = App.nextId++, slot = freeSlot();
    const name = String(m.name || '').trim().slice(0, 14) || t('player', { n: slot + 1 });
    const look = lookPublic(m.look || { hat: m.hat });
    const color = freeColor(/^#[0-9a-f]{6}$/i.test(m.color || '') ? m.color : null); look.c = color;
    const r = { id, name, color, hat: look.hat, look, slot, kind: 'remote', conn, tok }; App.roster.push(r); App.conns.set(conn.id, conn);
    if (face) App.faces[id] = face;
    conn.send({ t: 'welcome', id, code: App.code }); conn.send({ t: 'faces', f: App.faces }); if (vcOn.size) conn.send({ t: 'vcs', ids: [...vcOn] });
    if (face) for (const c of App.conns.values()) if (c !== conn) c.send({ t: 'face', id, f: face });
    toast(t('joined', { name }), 2500); sfx('join');
    syncLobby();
    if (App.world && App.level >= 0) {
      App.world.addPlayer(slot, infoOf(r, true));
      conn.send({ t: 'lv', n: App.level, cp: App.world.cp, roster: rosterPublic(), rs: App.runSeed }); { const l = photoLog(); if (l) conn.send(l); const x = App.world.persp && App.world.persp.joinInfo(); if (x) conn.send(x); } broadcast({ t: 'ro', roster: rosterPublic() }); App.forceFull = true;
    }
  } else if (m.t === 'lk') { const r = App.roster.find(x => x.conn === conn), n = performance.now(); if (!r || !m.look || typeof m.look !== 'object' || n - (r.lkT || 0) < 700) return; r.lkT = n; wear1(r.id, Object.assign({}, m.look, { c: r.color })); broadcast({ t: 'lk', id: r.id, look: r.look });
  } else if (m.t === 'in') {
    const r = App.roster.find(x => x.conn === conn); if (!r) return;
    const f = v => (typeof v === 'number' && isFinite(v) ? v : 0);
    let mx = f(m.mx), mz = f(m.mz); const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    App.remoteIn[r.id] = { mx, mz, yaw: f(m.yaw), pitch: Math.max(-1.3, Math.min(1.35, f(m.pitch))), jump: !!m.j, gl: !!m.gl, gr: !!m.gr, flop: !!m.fl, shout: !!m.sh, emote: Math.max(0, Math.min(15, f(m.em) | 0)), dx: Math.max(-1, Math.min(1, f(m.dx))), dy: Math.max(-1, Math.min(1, f(m.dy))), use: !!m.u, bk: (f(m.bk) | 0) & 32767, ey: Math.max(0, Math.min(1.8, f(m.ey))), cq: f(m.cq) | 0, sel: Math.max(0, Math.min(9, f(m.se) | 0)) };
  } else if (m.t === 'vc') { const r = App.roster.find(x => x.conn === conn); if (r && !App.pub) { if (m.on) vcOn.add(r.id); else vcOn.delete(r.id); vcShare(); }
  } else if (m.t === 'rt') { const r = App.roster.find(x => x.conn === conn), q = App.roster.find(x => x.id === m.to); if (r && q && !App.pub && vcOn.has(r.id) && JSON.stringify(m.d || '').length < 24000) { if (q.conn) q.conn.send({ t: 'rt', from: r.id, d: m.d }); else vc.signal(r.id, m.d); }
  } else if (m.t === 'px') {
    const r = App.roster.find(x => x.conn === conn), X = App.world && App.world.persp; if (r && X && m.op && typeof m.op === 'object') X.act(r.id, m.op);
  } else if (m.t === 'ph') {
    const r = App.roster.find(x => x.conn === conn), P = App.world && App.world.photo, p = r && App.world && App.world.players.find(q => q.id === r.id), op = P && p && P.clean(m.op, p); if (op) P.act(r.id, op);
  } else if (m.t === 'pw') {
    const r = App.roster.find(x => x.conn === conn); if (!r || !POWER_IDS.includes(m.p)) return; r.look = Object.assign({}, r.look, { p: m.p }); const p = App.world && App.world.players.find(q => q.id === r.id); if (p && App.world.powers) { p.resetPower(); p.pwid = m.p; p.pcd = 0; }
  } else if (m.t === 'resp' && App.world && App.world.mode && App.world.mode.kind === 'arena') {
    return;
  } else if (m.t === 'resp') {
    const r = App.roster.find(x => x.conn === conn); const p = r && App.world && App.world.players.find(q => q.id === r.id); if (p) App.world.respawnPlayer(p);
  } else if (m.t === 'ping') {
    const r = App.roster.find(x => x.conn === conn); if (r) { const was = r.ping; r.ping = Math.max(0, Math.min(9999, m.rtt | 0)); if (App.screen === 'lobby' && Math.abs((was | 0) - r.ping) > 15) lobbyScreen(); }
    conn.send({ t: 'pong', c: m.c });
  } else if (m.t === 'chat') {
    const r = App.roster.find(x => x.conn === conn); if (!r) return;
    if (m.q != null) { const i = m.q | 0; if (qSay(i)) { broadcast({ t: 'chat', id: r.id, q: i }); showChat(r.id, qSay(i)); } return; } if (App.pub) return;
    const txt = String(m.s || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80); if (!txt) return;
    broadcast({ t: 'chat', id: r.id, s: txt }); showChat(r.id, txt);
  }
}
function syncLobby() { if (App.pub && (vcOn.size || vc.on)) { vcOn.clear(); vc.stop(false); vcShare(); } broadcast({ t: 'lobby', roster: rosterPublic(), level: App.lobbyLevel || 0, pub: App.pub, slot: App.slot }); if (App.screen === 'lobby') lobbyScreen(); }
async function joinRoom(code, o = {}) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9#]/g, '').slice(0, 5);
  if (!/^#\d$/.test(code) && code.length !== 5) { onlineScreen(t('notFound')); return; }
  if (!o.re) { leaveNet(); App.mode = 'client'; App.code = code; App.roster = []; App.myId = null; App.faces = {}; App.screen = 'connecting'; connectingScreen(); }
  else { if (App.net) { try { App.net.close(); } catch (e) {} } App.net = null; App.hostConn = null; }
  App.bye = false;
  try {
    App.net = await NET.join(code, {
      open: conn => {
        App.hostConn = conn; App.reTries = 0;
        conn.onmsg = m => clientMsg(m);
        conn.onclose = () => { if (App.mode !== 'client' || App.hostConn !== conn) return; App.hostConn = null; if (App.bye) { toast(t('hostLeft'), 3000); goMenu(); } else reconnect(); };
        conn.send({ t: 'hello', v: PROTO, tok: myTok, name: netName(), color: profile.color, hat: profile.hat, look: lookPublic(myLook()), face: myFace || null });
        if (o.re) toast(t('reconnOk'), 1800);
      },
      error: type => { if (App.mode !== 'client') return; if (o.re) { reconnect(); return; } leaveNet(); App.mode = 'menu'; if (o.qm) { quickMatch(true); return; } onlineScreen(type === 'peer-unavailable' ? t('notFound') : t('netErr')); }
    });
  } catch (e) { if (o.re) reconnect(); else { leaveNet(); onlineScreen(t('netErr')); } }
}
// the connection to the host dropped without a goodbye: try to get back in
function reconnect() {
  if (App.mode !== 'client') return;
  App.reTries = (App.reTries || 0) + 1;
  if (App.reTries > 6) { toast(t('hostLeft'), 3000); goMenu(); return; }
  toast(t('reconn'), 2600);
  clearTimeout(App.reT); App.reT = setTimeout(() => { if (App.mode === 'client' && !App.hostConn) joinRoom(App.code, { re: true }); }, 1500 + App.reTries * 800);
}
function clientMsg(m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'welcome') { App.myId = m.id; if (vc.on) { vc.setIds([]); App.hostConn.send({ t: 'vc', on: 1 }); } if (/^#\d$/.test(App.code) && m.code) App.code = m.code; App.faces[m.id] = myFace; }
  else if (m.t === 'lobby') { if (m.pub && vc.on) vc.stop(false); App.roster = m.roster.map(r => ({ ...r, kind: r.id === App.myId ? 'local' : 'remote', dev: 'any' })); App.lobbyLevel = m.level; App.pub = !!m.pub; if (App.screen === 'connecting' || App.screen === 'lobby') { App.screen = 'lobby'; lobbyScreen(); } }
  else if (m.t === 'lv') { if (m.rs != null) App.runSeed = m.rs; clientStartLevel(m.n, m.roster.map(r => ({ ...r, dev: 'any' })), m.cp | 0); }
  else if (m.t === 'ro' && App.world && App.level >= 0) { App.roster = m.roster.map(r => ({ ...r, kind: r.id === App.myId ? 'local' : 'remote', dev: 'any' })); const ids = new Set(m.roster.filter(r => !r.away).map(r => r.id)); for (const id of [...App.world.views.keys()]) if (!ids.has(id) && id < 200) App.world.removePlayer(id); for (const r of m.roster) if (!r.away) App.world.addView(infoOf(r, true)); }
  else if (m.t === 's' && App.world && App.level >= 0) { App.world.applySnapshot(m, performance.now() / 1000); if (m.ev) for (const e of m.ev) playEvent(e); if (typeof m.lt === 'number' && Math.abs(m.lt - App.levelTime) > 1) App.levelTime = m.lt; }
  else if (m.t === 'pho' && App.world && App.world.photo) { const P = App.world.photo; P.do(m.op); photoUI.develop(P.fresh); P.fresh = null; }
  else if (m.t === 'pxo' && App.world && App.world.persp) App.world.persp.do(m.op); else if (m.t === 'pxl' && App.world && App.world.persp) App.world.persp.join(m);
  else if (m.t === 'phl' && App.world && App.world.photo) { App.world.photo.join(m); photoUI.develop(); }
  else if (m.t === 'menu') { App.level = -1; App.locals = []; if (cine.active) cine.finish(true); makeWorld(MENU_LEVEL, true); App.screen = 'lobby'; showTouch(false); $('#chip').hidden = true; exitLock(); lobbyScreen(); }
  else if (m.t === 'full') { leaveNet(); App.mode = 'menu'; onlineScreen(t('full')); }
  else if (m.t === 'ver') { leaveNet(); App.mode = 'menu'; onlineScreen(t('verErr')); }
  else if (m.t === 'bye') { App.bye = true; }
  else if (m.t === 'vcs') { vc.setIds(Array.isArray(m.ids) ? m.ids.slice(0, 8) : []); vcUi(); } else if (m.t === 'rt') vc.signal(m.from | 0, m.d);
  else if (m.t === 'faces' && m.f && typeof m.f === 'object') { for (const k in m.f) setFace(+k, m.f[k]); }
  else if (m.t === 'face') setFace(m.id, m.f); else if (m.t === 'lk' && m.look && typeof m.look === 'object') wear1(m.id | 0, m.look);
  else if (m.t === 'pong') { App.rtt = Math.round(performance.now() - m.c); showNet(); }
  else if (m.t === 'chat') { if (m.q != null) showChat(m.id, qSay(m.q | 0)); else if (!App.pub) showChat(m.id, String(m.s || '').slice(0, 80)); }
  else if (m.t === 'cine') {
    if (!STORY) { if (cine.active) skipCine(); } else if (m.k === 'prologue') playPrologue(null); else if (String(m.k).startsWith('after:') && SCENES[m.k.slice(6)]) { const S = SCENES[m.k.slice(6)]; if (!cine.active) cine.fade('#ffffff', 1, 0.3).then(() => playScene(S, m.k, null)); }
  }
  else if (m.t === 'cineEnd') { if (cine.active) cine.finish(false); }
}
// something else out of the wardrobe: everybody sees it at once
function newClothes(hair) { const P = randomPerson(profile.kind, 0), own = myLook(); for (const k of hair ? ['hair', 'hairc'] : ['color', 'hat', 'fit', 'shoe', 'pants', 'pantc', 'shoek']) if (P[k] != null) profile[k] = P[k]; saveProfile(); const look = lookPublic(myLook()), id = App.mode === 'client' ? App.myId : (App.locals[0] || { id: 1 }).id; void own; wear1(id, look); if (App.mode === 'client') { if (App.hostConn) App.hostConn.send({ t: 'lk', look }); } else broadcast({ t: 'lk', id, look }); }
function wear1(id, look) { const l = lookPublic(look), r = App.roster.find(q => q.id === id), v = App.world && App.world.views.get(id); if (r) { r.look = l; r.hat = l.hat; } if (v) v.setLook(Object.assign({}, l, { face: App.faces[id] || (id === 1 && App.mode !== 'client' ? myFace : null) })); }
function setFace(id, f) { if (f !== null && !(typeof f === 'string' && f.length < 90000 && FACE_RE.test(f))) return; App.faces[id] = f; const v = App.world && App.world.views.get(id); if (v) v.setFace(f); }
function clientSendInput(dt) {
  const L = App.locals[0]; if (!L || !L.input || !App.hostConn) return;
  App.sendT -= dt; const i = L.input;
  const msg = { t: 'in', mx: Math.round(i.mx * 100) / 100, mz: Math.round(i.mz * 100) / 100, yaw: Math.round(i.yaw * 1000) / 1000, pitch: Math.round(i.pitch * 1000) / 1000, j: i.jump ? 1 : 0, gl: i.gl ? 1 : 0, gr: i.gr ? 1 : 0, fl: i.flop ? 1 : 0, sh: i.shout ? 1 : 0, em: i.emote | 0, dx: Math.round((i.dx || 0) * 100) / 100, dy: Math.round((i.dy || 0) * 100) / 100, u: i.use ? 1 : 0, bk: i.bk | 0, cq: i.cq | 0, se: i.sel | 0 }; if (i.ey) msg.ey = i.ey;
  const key = msg.mx + ',' + msg.mz + ',' + msg.j + msg.gl + msg.gr + msg.fl + msg.sh + msg.em + msg.u + msg.bk + ',' + msg.cq + ',' + msg.se + ',' + msg.dx + ',' + msg.dy + ',' + Math.round(i.yaw * 50) + ',' + Math.round(i.pitch * 50);
  if (App.sendT <= 0 || key !== App.lastSent) { App.hostConn.send(msg); App.lastSent = key; App.sendT = 0.1; }
}
// ping the host every 2 s; drop players who stay disconnected for 30 s
let pingT = 0;
function netTick(dt) {
  pingT -= dt;
  if (pingT > 0) return; pingT = 2;
  if (App.mode === 'client' && App.hostConn) App.hostConn.send({ t: 'ping', c: performance.now(), rtt: App.rtt | 0 });
  if (App.mode === 'host') { const now = performance.now(); for (const r of App.roster.filter(x => x.away && now - x.awayAt > 30000)) dropAway(r); showNet(); }
}
function showNet() { vcUi();
  const el = $('#bNet'); if (!el) return;
  const on = App.mode === 'client' || (App.mode === 'host' && App.roster.length > 1);
  el.hidden = !on || App.screen === 'menu'; if (!on) return;
  if (App.mode === 'client') { const r = App.rtt; el.textContent = (r < 90 ? '🟢' : r < 200 ? '🟡' : '🔴') + ' ' + r + ' ms'; }
  else { const ps = App.roster.filter(x => x.kind === 'remote' && !x.away).map(x => x.ping | 0); el.textContent = '👥 ' + App.roster.filter(x => !x.away).length + (ps.length ? ' · ' + Math.max(...ps) + ' ms' : ''); }
}
function leaveNet() {
  if (App.mode === 'host') broadcast({ t: 'bye' });
  clearTimeout(App.reT);
  const n = App.net; App.net = null;
  if (n) setTimeout(() => { try { n.close(); } catch (e) {} }, App.mode === 'host' ? 150 : 0);
  App.conns = new Map(); App.hostConn = null; App.remoteIn = {}; App.slot = 0; vc.stop(false); vc.setIds([]); vcOn.clear(); vcUi();
  const el = $('#bNet'); if (el) el.hidden = true;
}
/* ---------------- quick match + open rooms ---------------- */
async function quickMatch(again) {
  App.screen = 'qm'; panel(`<h2>⚡ ${esc(t('quick'))}</h2><div class="small">${esc(t('searching'))}</div><div class="spinner"></div>${btn('bBack', esc(t('back')))}`); on('#bBack', () => { App.screen = 'online'; onlineScreen(); });
  let rooms = [];
  try { rooms = await NET.scan(); } catch (e) {}
  if (App.screen !== 'qm') return;
  const ok = rooms.filter(r => r.v === PROTO && r.open && r.n < r.max).sort((a, b) => b.n - a.n);
  if (ok.length && !again) { joinRoom('#' + ok[0].slot, { qm: true }); return; }
  hostRoom({ pub: true, then: () => toast(t('qmHost'), 3500) });
}
async function roomsScreen() {
  App.screen = 'rooms'; panel(`<h2>📋 ${esc(t('rooms'))}</h2><div class="small">${esc(t('searching'))}</div><div class="spinner"></div>${btn('bBack', esc(t('back')))}`); on('#bBack', () => onlineScreen());
  let rooms = []; try { rooms = await NET.scan(); } catch (e) {}
  if (App.screen !== 'rooms') return;
  rooms = rooms.filter(r => r.v === PROTO && r.open).sort((a, b) => a.slot - b.slot);
  const lvName = n => n >= 0 && LEVELS[n] ? t('lv_' + LEVELS[n].id) : t('inLobby');
  panel(`<h2>📋 ${esc(t('rooms'))}</h2>${rooms.length ? `<div class="plist">${rooms.map(r => `<div class="pl room">🏠 <span><b>${esc(String(r.name || '?').slice(0, 14))}</b><small>${esc(lvName(r.lv))} · ${r.n}/${r.max}</small></span>${r.n < r.max ? `<button class="btn blue sm" data-s="${r.slot}">${esc(t('join'))}</button>` : `<span class="dev">${esc(t('fullShort'))}</span>`}</div>`).join('')}</div>` : `<div class="small">${esc(t('noRooms'))}</div>`}
    ${btn('bRef', '🔄 ' + esc(t('refresh')))}${btn('bHostPub', '✨ ' + esc(t('hostPub')), 'primary')}${btn('bBack', esc(t('back')))}`);
  on('[data-s]', (e, el) => joinRoom('#' + el.dataset.s)); on('#bRef', () => roomsScreen()); on('#bHostPub', () => hostRoom({ pub: true })); on('#bBack', () => onlineScreen());
}
/* ---------------- chat ---------------- */
function initChat() {
  const inp = $('#chatin');
  inp.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { const s = inp.value.trim().slice(0, 80); inp.value = ''; closeChat(); if (s) sendChat(s); e.preventDefault(); }
    else if (e.key === 'Escape') { inp.value = ''; closeChat(); e.preventDefault(); }
  });
  inp.addEventListener('blur', () => { if (App.chatting) closeChat(); });
}
// with strangers there is nothing to type: eight things to say, and everybody reads them in their own language
const qSay = i => (t('qsay').split('|')[i] || ''), qOnly = () => App.pub && (App.mode === 'host' || App.mode === 'client');
function sendQuick(i) { if (App.mode === 'client') { if (App.hostConn) App.hostConn.send({ t: 'chat', q: i }); return; } const id = App.locals[0] ? App.locals[0].id : 1; if (App.mode === 'host') broadcast({ t: 'chat', id, q: i }); showChat(id, qSay(i)); }
function openChat() { App.chatting = true; const box = $('#chat'); box.classList.add('open'); if (qOnly()) { const q = $('#chatq'); q.innerHTML = t('qsay').split('|').map((x, i) => `<button data-q="${i}"><b>${i + 1}</b> ${esc(x)}</button>`).join(''); q.hidden = false; exitLock(); q.onclick = e => { const b = e.target.closest('[data-q]'); if (b) { closeChat(); sendQuick(+b.dataset.q); } }; return; } const inp = $('#chatin'); inp.hidden = false; exitLock(); setTimeout(() => inp.focus(), 0); }
function closeChat() { const inp = $('#chatin'); inp.hidden = true; $('#chatq').hidden = true; $('#chat').classList.remove('open'); setTimeout(() => { App.chatting = false; }, 50); if (App.screen === 'game') grabMouse(); }
function sendChat(s) {
  if (App.mode === 'client') { if (App.hostConn) App.hostConn.send({ t: 'chat', s }); return; }
  const id = App.locals[0] ? App.locals[0].id : 1;
  if (App.mode === 'host') broadcast({ t: 'chat', id, s });
  showChat(id, s);
}
function showChat(id, s) {
  const r = App.roster.find(x => x.id === id); const name = r ? r.name : '?';
  const log = $('#chatlog'), line = document.createElement('div'); line.className = 'cl';
  const b = document.createElement('b'); b.textContent = name + ': '; b.style.color = r ? r.color : '#fff'; line.appendChild(b); line.appendChild(document.createTextNode(s));
  log.appendChild(line); while (log.children.length > 6) log.firstChild.remove();
  setTimeout(() => { line.classList.add('old'); setTimeout(() => line.remove(), 900); }, 9000);
  const v = App.world && App.world.views.get(id); if (v) v.say(s, Math.min(6, 2 + s.length * 0.06));
  sfx('chat');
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
// the very first picture: our name in big letters, and nothing to do but press something
function titleScreen() {
  App.screen = 'title'; App.mode = 'menu'; App.menuPage = null; ui.className = ''; ui.innerHTML = `<div class="mt" role="button" tabindex="0" data-focus><b>${esc(t(matchMedia('(pointer:coarse)').matches ? 'tapStart' : 'pressAny'))}</b><i>© 2026 Miava</i></div>`; ui.hidden = false;
  ui.firstChild.addEventListener('click', () => leaveTitle());
}
function leaveTitle() { if (App.screen !== 'title') return; App.started = true; audioInit(); sfx('checkpoint'); const w = App.world; if (w && w.title) for (const [i, q] of w.title.letters.entries()) setTimeout(() => { q.v += i % 2 ? 1.3 : -1.3; }, i * 45); menuScreen(); }
const startSolo = fn => { App.mode = 'solo'; App.roster = [me()]; fn(); };
const nextAdventure = () => { const cp = progress.cp && LEVELS[progress.cp.lv] ? progress.cp : null; startLevel(cp ? cp.lv : LEVELS.findIndex(L => L.id === CHAIN[0]), cp ? { cp: cp.cp } : {}); };
// a list of big words on the left; the camera takes you to what they are about
function listPage(html, o = {}) {
  ui.className = ''; ui.innerHTML = `<div class="mm">${o.top || ''}<nav aria-label="menu">${html}</nav><div class="mm-b"><p id="mmD"></p><span>${o.foot || ''}</span></div>${o.extra || ''}</div>`; ui.hidden = false; App.menuPage = o.cam || 'menu'; clearTimeout(listPage.t);
  const D = $('#mmD'), sel = el => { if (D.textContent !== el.dataset.d) D.textContent = el.dataset.d || ''; clearTimeout(listPage.t); listPage.t = setTimeout(() => { if (ui.contains(el)) App.menuPage = el.dataset.cam || o.cam || 'menu'; }, 260); };
  ui.querySelectorAll('.mi').forEach(el => { el.addEventListener('mouseenter', () => { sel(el); if (el !== document.activeElement) { el.focus({ preventScroll: true }); sfx('tick'); } }); el.addEventListener('focus', () => sel(el)); });
  const f = ui.querySelector('[data-focus]') || ui.querySelector('.mi'); if (f && !matchMedia('(pointer:coarse)').matches) f.focus({ preventScroll: true }); else if (f) D.textContent = f.dataset.d || '';
}
function menuScreen() {
  App.screen = 'menu'; App.mode = 'menu'; App.camFace = false; const cp = progress.cp && LEVELS[progress.cp.lv] ? progress.cp : null;
  // the Store app asks once for a rating, after a few levels (never in the middle of playing)
  const askRate = !!window.pkDesktop && (progress.unlocked || 0) >= 4 && !progress.rateAsked && !App.shot, st = starTotal(progress), all = [...CHAIN].length, won = CHAIN.filter(id => progress.best[id]).length;
  const rows = [['bPark', 'play', esc(t('sgPark')), { focus: 1, cam: 'levels', d: esc(t('dPark')), tag: won + ' / ' + all }], ['bTogether', 'friends', esc(t('together')), { cam: 'menu', d: esc(t('dTogether')) }], ['bParty', 'bolt', esc(t('party')), { cam: 'menu', d: esc(t('dParty')), tag: esc(t('newTag')) }], ['bCustom', 'shirt', esc(t('character')), { cam: 'play', d: esc(t('dChar')) }], ['bChal', 'trophy', esc(t('challenges')), { cam: 'levels', d: esc(t('dChal')), tag: progress.daily && progress.daily.day === dayNum() ? '' : esc(t('newTag')) }], ['bWorld', 'globe', esc(t('openWorld')), { cam: 'world', d: esc(t(SOON ? 'soonTxt' : 'dWorld')), tag: SOON ? esc(t('soon')) : festive() ? '🎄' : '', lock: SOON }], ['bSurv', 'skull', esc(t('survival')), { cam: 'surv', d: esc(t(SOON ? 'soonTxt' : 'dSurv')), tag: SOON ? esc(t('soon')) : '', lock: SOON }], ['bSet', 'gear', esc(t('settings')), { cam: 'settings', d: '' }]]; if (window.pkDesktop) rows.push(['bQuit', 'off', esc(t('quit')), { d: '' }]);
  listPage(rows.map((r, i) => mi(r[0], r[1], r[2], Object.assign({ i }, r[3]))).join(''), { foot: `© 2026 Miava · v${VERSION}`, top: `<div class="mm-t"><span class="chip2" title="${esc(t('starsHave'))}">${ic('star', 'f')} ${st}</span><button class="rb" id="bInvite" title="${esc(t('invite'))}" aria-label="${esc(t('invite'))}">${ic('mail')}</button><button class="rb" id="bHow" title="${esc(t('how'))}" aria-label="${esc(t('how'))}">${ic('help')}</button><button class="rb" id="bAbout" title="${esc(t('about'))}" aria-label="${esc(t('about'))}">${ic('info')}</button></div>`,
    extra: askRate ? `<div class="rate"><div class="small">⭐ ${esc(t('rateQ'))}</div><div class="rate-b"><button id="bRate" class="btn primary">${esc(t('rateBtn'))}</button><button id="bRateLater" class="btn">${esc(t('rateLater'))}</button></div></div>` : '' });
  on('#bPark', () => { lbFilter = 'house'; levelsScreen('solo'); }); on('#bTogether', () => togetherScreen()); on('#bParty', () => partyScreen(menuScreen)); on('#bWorld', () => SOON ? soonSay() : worldScreen()); on('#bSurv', () => SOON ? soonSay() : survScreen('solo', menuScreen)); on('#bChal', () => challengeScreen()); on('#bCustom', () => customScreen()); on('#bSet', () => settingsScreen(menuScreen));
  on('#bHow', () => howScreen(menuScreen)); on('#bAbout', () => aboutScreen()); on('#bQuit', () => window.pkDesktop && window.pkDesktop.quit()); on('#bInvite', () => inviteFriends());
  on('#bRate', () => { progress.rateAsked = 1; saveProgress(); window.open('ms-windows-store://review/?ProductId=' + STORE_ID); menuScreen(); });
  on('#bRateLater', () => { progress.rateAsked = 1; saveProgress(); menuScreen(); });
}
// the missions on the island: go on, start again, or one of those that have been reached
function sagaScreen(back, go) {
  App.screen = App.screen === 'lobby' || App.screen === 'llobby' ? App.screen : 'saga'; const q = progress.saga || { m: 0, p: 0, top: 0 }, N = MISSIONS.length, rows = []; if (q.m < N) rows.push(['bGo', 'play', esc(t('sgGo')), { focus: 1, cam: 'play', sub: esc(t('sgCh', { n: q.m + 1 }) + ' · ' + t('sgc' + (q.m + 1))) }]); for (let i = 0; i <= Math.min(q.top | 0, N - 1); i++) rows.push(['bM' + i, i < (q.top | 0) ? 'check' : 'flag', esc(t('sgc' + (i + 1))), { cam: 'play', sub: esc(t('sgCh', { n: i + 1 })), focus: !rows.length }]);
  rows.push(['bBack', 'back', esc(t('back')), {}]); listPage(`<h2>${esc(t('sgIsle'))}</h2>` + rows.map((r, i) => mi(r[0], r[1], r[2], Object.assign({ i }, r[3]))).join('')); on('#bGo', () => go({ m: q.m, p: q.p | 0 })); for (let i = 0; i < N; i++) on('#bM' + i, () => go({ m: i, p: 0 })); on('#bBack', () => back());
}
// the island: do as you like, or work for the people there
function worldScreen() {
  App.screen = 'wpick'; const sg = progress.saga; listPage(`<h2>${esc(t('openWorld'))}</h2>` + mi('bFree', 'globe', esc(t('sgFree')), { i: 0, focus: 1, cam: 'world', d: esc(t('dWorld')), tag: festive() ? '🎄' : '' }) + mi('bMis', 'flag', esc(t('sgIsle')), { i: 1, cam: 'world', d: esc(t('dIsle')), sub: sg && sg.m < MISSIONS.length ? esc(t('sgCh', { n: sg.m + 1 }) + ' · ' + t('sgc' + (sg.m + 1))) : '' }) + mi('bBack', 'back', esc(t('back')), { i: 2 }));
  on('#bFree', () => startSolo(() => startWorld())); on('#bMis', () => sg && (sg.top | 0) + (sg.p | 0) > 0 ? sagaScreen(worldScreen, o => startSolo(() => startLevel(SAGA_N, { saga: o }))) : startSolo(() => startLevel(SAGA_N, { saga: { m: 0, p: 0 } }))); on('#bBack', () => menuScreen());
}
function parkScreen() {
  App.screen = 'park'; const cp = progress.cp && LEVELS[progress.cp.lv] ? progress.cp : null; listPage(`<h2>${esc(t('sgPark'))}</h2>` + mi('bAdv', 'play', esc(t(cp ? 'cont' : 'sgAdv')), { i: 0, focus: 1, cam: 'levels', d: esc(t('dStory')), sub: cp ? esc(t('lv_' + LEVELS[cp.lv].id)) + (cp.cp ? ' · ' + ic('flag') + ' ' + cp.cp : '') : '' }) + mi('bAll', 'map', esc(t('sgLvl')), { i: 1, cam: 'levels', d: esc(t('dLevels')) }) + mi('bBack', 'back', esc(t('back')), { i: 2 }));
  on('#bAdv', () => startSolo(nextAdventure)); on('#bAll', () => levelsScreen('solo')); on('#bBack', () => menuScreen());
}
let sgBooth = null; const sagaBooth = () => sgBooth || (sgBooth = { want: (el, look, part) => { if (!booth) booth = new Booth(gfx); booth.want(el, look, part); } });
function togetherScreen() {
  App.screen = 'together'; listPage(`<h2>${esc(t('together'))}</h2>` + mi('bOnline', 'globe', esc(t('online')), { i: 0, focus: 1, d: esc(t('dOnline')), cam: 'world' }) + mi('bLocal', 'pad', esc(t('local')), { i: 1, d: esc(t('dLocal')), cam: 'play' }) + mi('bInvite', 'mail', esc(t('invite')), { i: 2, d: '' }) + mi('bBack', 'back', esc(t('back')), { i: 3 }));
  on('#bOnline', () => onlineScreen()); on('#bLocal', () => localLobby()); on('#bInvite', () => inviteFriends()); on('#bBack', () => menuScreen());
}
/* ---------------- party games: races, the arena, pair levels ---------------- */
const BOTN = ['Lokum', 'Simit', 'Turşu', 'Köfte', 'Fındık', 'Pırpır'], party = Object.assign({ rounds: 3, mix: true, bots: true }, store.get('party', {}));
const shuffled = a => { const L = a.slice(); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
const MATE = { c: '#e8763a', k: 'human', head: 'real', fs: 'round', stuff: 'soft', skin: '#f3c8a6', hair: 'pony', hairc: '#8a3f1f', eyes: 'lash', iris: '#4a7a4a', acc: 'freckles', hat: 'none', fit: 'overalls', pants: 'jeans', pantc: '#3d5a8c', shoe: '#f0eee8', shoek: 'sneaker', build: 'mid', gait: 'normal' };
function dropBot(b) { App.roster = App.roster.filter(r => r !== b); if (App.world && App.level >= 0) App.world.removePlayer(b.id); }
// empty places are taken by beans that play by themselves
function partyRoster(def) {
  App.roster = App.roster.filter(r => !r.pbot);
  // alone in a place for two: you play both of them
  if ((def.party === 'duo' || def.tale) && App.roster.filter(r => !r.away).length < 2) { const slot = freeSlot(), tl = !!def.tale; App.roster.push({ id: 90, name: t(tl ? 'tlMate' : 'mateName'), color: tl ? '#e8763a' : '#ffd04d', hat: tl ? 'none' : 'party', look: normLook(tl ? MATE : { c: '#ffd04d', hat: 'party', fit: 'stripes', eyes: 'big' }), slot, kind: 'mate', pbot: true, mate: true }); return; }
  if (!(def.party === 'arena' || def.party === 'race') || !App.pt || App.shot && !App.pt.force) return; if (!party.bots && App.roster.length > 1) return;
  // the same beans play the whole tournament
  for (const b of App.pt.bots || []) if (App.roster.length < MAXP && !App.roster.some(r => r.slot === b.slot || r.color === b.color)) App.roster.push(b);
  const names = shuffled(BOTN.filter(n => !App.roster.some(r => r.name === n))), hats = shuffled(['cap', 'party', 'crown', 'viking', 'chef', 'bunny', 'cowboy', 'mushroom']); let i = 0;
  while (App.roster.length < MAXP) { const slot = freeSlot(), color = freeColor(shuffled(COLORS)[0]); App.roster.push({ id: 70 + slot, name: names[i], color, hat: hats[i], look: myLook(Object.assign(randomPerson('human', 0), { color, hat: i % 3 ? 'none' : hats[i], power: 'hop' })), slot, kind: 'bot', pbot: true }); i++; }
  App.pt.bots = App.roster.filter(r => r.pbot);
}
function startParty(kind, o = {}) {
  const L = kind === 'arena' ? ARENAS : kind === 'race' ? TRACKS : DUOS; if (App.mode === 'menu') { App.mode = 'solo'; App.roster = [me()]; }
  App.pt = { kind, list: o.id ? [o.id] : kind === 'duo' ? L.map(q => q.id) : shuffled(L.map(q => q.id)), i: 0, round: 1, rounds: Math.min(party.rounds, L.length), pts: {}, teams: {} }; partyGo();
}
function partyGo() { const G = App.pt, id = G.list[G.i % G.list.length]; startLevel(LEVELS.findIndex(q => q.id === id)); }
function partyBegin(w, def) {
  if (def.party === 'duo') { duoHello(w); return; } if (!def.party) return; const G = App.pt || (App.pt = { kind: def.party, list: [def.id], i: 0, round: 1, rounds: 1, pts: {}, teams: {} }), men = App.roster.filter(r => !r.pbot), T = {};
  // two and two: friends on different sides, or together against the bots
  if (def.party === 'arena') { const n = [0, 0], put = (r, t) => { if (n[t] >= 2) t = 1 - t; T[r.id] = t; n[t]++; }; men.forEach((r, i) => put(r, party.mix || men.length > 2 ? (i + G.i) % 2 : 0)); App.roster.filter(r => r.pbot).forEach(r => put(r, n[0] <= n[1] ? 0 : 1)); }
  const M = makeMode(w, def, { teams: T, pts: G.pts, round: G.round, rounds: G.rounds }); M.onOver = () => setTimeout(() => partyNext(w), 0); M.begin();
}
// who are you in this place
function duoHello(w) { if (App.shot) return; setTimeout(() => { if (App.world !== w || !w.looks) return; const L = App.locals[0], r = L && App.roster.find(q => q.id === L.id); if (r) toast('👁️ ' + t(r.slot & 1 ? 'eyeBlue' : 'eyeRed'), 4200); if (App.roster.some(q => q.mate)) setTimeout(() => { if (App.world === w) toast('⇄ ' + (devKind() === 'gp' ? 'Select' : 'Tab') + ': ' + t('tabSwap'), 5000); }, 4600); }, 3000); }
function partyNext(w) {
  if (App.world !== w || App.mode === 'client' || App.mode === 'menu') return; const G = App.pt; if (!G) return; G.i++;
  if (G.kind === 'race') { if (LEVELS[App.level].id === 'podium') { G.round = 1; G.pts = {}; G.bots = null; G.list = shuffled(TRACKS.map(q => q.id)); G.i = 0; } else { G.pts = Object.assign({}, w.mode.pts); G.last = w.mode.order.slice(); G.round++; if (G.round > G.rounds) { startLevel(LEVELS.findIndex(q => q.id === 'podium')); return; } } }
  partyGo();
}
// the colours of the teams on everybody
function teamLook(w) { const M = w && w.mode, on = !!(M && (M.kind === 'arena')); if (document.body.classList.contains('pmode') !== !!M) document.body.classList.toggle('pmode', !!M); if (!on) { if (w && w.looks) for (const [id, v] of w.views) { const r = App.roster.find(q => q.id === id); if (r && v.setTeam) v.setTeam(EYE[r.slot & 1]); } return; } for (const [id, v] of w.views) { const k = M.team[id]; if (v.setTeam) v.setTeam(k == null ? null : TEAM[k]); } }
function partyScreen(back) {
  App.screen = 'party'; const K = [['race', '🏁', TRACKS, 'dRace'], ['arena', '🥊', ARENAS, 'dArena'], ['duo', '🤝', DUOS, 'dDuo']], tg = (id, on) => `<button class="toggle${on ? ' on' : ''}" id="${id}" aria-pressed="${on}"></button>`;
  ui.className = ''; ui.innerHTML = `<div class="pm"><header><button class="rb" id="bBack" aria-label="${esc(t('back'))}">${ic('back')}</button><h2>${esc(t('party'))}</h2></header><div class="pg">${K.map(([k, i, L, d], n) => `<button class="pc" data-k="${k}"${n ? '' : ' data-focus'}><span class="im">${L.slice(0, 3).map((q, j) => `<img src="cards/${q.id}.webp" alt="" style="--j:${j}" onerror="this.remove()">`).join('')}<i>${i}</i></span><b>${esc(t('pg_' + k))}</b><small>${esc(t(d))}</small></button>`).join('')}</div><div class="po"><div class="field">${esc(t('pBots'))}${tg('tBots', party.bots)}</div><div class="field">${esc(t('pMix'))}${tg('tMix', party.mix)}</div><div class="field">${esc(t('pRounds'))}<select id="sRnd">${[1, 3, 5].map(n => `<option${n === party.rounds ? ' selected' : ''}>${n}</option>`).join('')}</select></div></div></div>`; ui.hidden = false;
  const save = () => store.set('party', party); on('.pc', (e, el) => { audioInit(); if (el.dataset.k === 'duo') duoScreen(back); else startParty(el.dataset.k); }); on('#tBots', (e, el) => { party.bots = !party.bots; el.classList.toggle('on', party.bots); save(); }); on('#tMix', (e, el) => { party.mix = !party.mix; el.classList.toggle('on', party.mix); save(); }); $('#sRnd').addEventListener('change', e => { party.rounds = +e.target.value; save(); }); on('#bBack', () => back()); const f = ui.querySelector('[data-focus]'); if (f && !matchMedia('(pointer:coarse)').matches) f.focus({ preventScroll: true });
}
function duoScreen(back) {
  App.screen = 'duo'; ui.className = ''; ui.innerHTML = `<div class="pm"><header><button class="rb" id="bBack" aria-label="${esc(t('back'))}">${ic('back')}</button><h2>${esc(t('pg_duo'))}</h2></header><div class="pg q4">${DUOS.map((q, n) => `<button class="pc" data-i="${q.id}"${n ? '' : ' data-focus'}><span class="im"><img src="cards/${q.id}.webp" alt="" style="--j:0" onerror="this.remove()">${progress.best[q.id] ? '<i>✅</i>' : ''}</span><b>${esc(t('lv_' + q.id))}</b><small>${esc(t('d_' + q.id))}</small></button>`).join('')}</div><div class="po"><small>${esc(t('duoSolo'))}</small></div></div>`; ui.hidden = false;
  on('.pc', (e, el) => { audioInit(); if (App.mode === 'menu') { App.mode = 'solo'; App.roster = [me()]; } startLevel(LEVELS.findIndex(q => q.id === el.dataset.i)); }); on('#bBack', () => partyScreen(back)); const f = ui.querySelector('[data-focus]'); if (f && !matchMedia('(pointer:coarse)').matches) f.focus({ preventScroll: true });
}
function challengeScreen() {
  App.screen = 'chal'; const done = progress.daily && progress.daily.day === dayNum(), pz = L => L.filter(q => progress.best[q.id]).length + ' / ' + L.length, nx = L => LEVELS.indexOf(L.find(q => !progress.best[q.id]) || L[0]);
  listPage(`<h2>${esc(t('challenges'))}</h2>` + mi('bDaily', 'cal', esc(t('lv_daily')), { i: 0, focus: 1, d: esc(t('dDaily')), cam: 'levels', tag: '#' + dailyNo(dayNum()) + (done ? ' ✓' : '') }) + mi('bEndless', 'peak', esc(t('lv_endless')), { i: 1, d: esc(t('dEndless')), cam: 'levels', tag: progress.endless ? (progress.endless | 0) + ' m' : '' }) + mi('bPhoto', 'cam', esc(t('photoMenu')), { i: 2, d: esc(t('dPhoto')), cam: 'world', tag: pz(PHOTO_LEVELS) }) + mi('bPuzzle', 'puzzle', esc(t('puzzleMenu')), { i: 3, d: esc(t('dPuzzle')), cam: 'play', tag: pz(PUZZLE_LEVELS) }) + mi('bBack', 'back', esc(t('back')), { i: 4 }));
  on('#bDaily', () => startSolo(() => startLevel(DAILY_N))); on('#bEndless', () => startSolo(() => startLevel(ENDLESS_N))); on('#bPhoto', () => startSolo(() => startLevel(nx(PHOTO_LEVELS)))); on('#bPuzzle', () => startSolo(() => startLevel(nx(PUZZLE_LEVELS)))); on('#bBack', () => menuScreen());
}
// invite friends: the Microsoft Store page from the Windows app, the page you are playing on from a browser
const STORE_ID = '9P7QDRHNJV98';
function inviteFriends() {
  const url = window.pkDesktop ? 'https://apps.microsoft.com/detail/' + STORE_ID : location.origin + location.pathname;
  const text = t('inviteMsg', { url });
  if (navigator.share && (touch.on || !window.pkDesktop)) navigator.share({ title: 'Paytak', text, url }).catch(() => {}); else shareText(text);
}
// every level of the journey as a picture: what it is, how you did, what is left to win
// open: new levels always, old ones once you have reached them or finished the one before
const levelOpen = (L, i, k, n) => !!(L.free || OLD.includes(L.id) || i < n || k <= 0 || progress.best[L.id] || progress.best[CHAIN[k - 1]] || (progress.cp && progress.cp.lv === i));
const kindOf = L => OLD.includes(L.id) ? 'old' : HOUSE.includes(L.id) ? 'house' : 'photo', KINDS = [['house', 'fHouse'], ['photo', 'photoTag'], ['old', 'fOld']];
let lbFilter = 'house';
function goalList(L, w) { const id = L.id, M = (progress.medals || {})[id] | 0, G = (progress.gold || {})[id] || [], n = w && w.golds ? w.golds.length : goldCount(id), tt = targetTime(id, w), best = progress.best[id]; return `<ul class="gl"><li class="${M & 1 ? 'g' : ''}"><span>${ic('clock')}</span><b>${esc(tt ? t('goalTime', { t: fmtTime(tt) }) : t('goalFast'))}</b><em>${best ? fmtTime(best) : ''}</em></li><li class="${M & 2 ? 'g' : ''}"><span>${ic('feather')}</span><b>${esc(t('goalSafe'))}</b></li>${n ? `<li class="${M & 4 ? 'g' : ''}"><span>${ic('star')}</span><b>${esc(t('goalStars'))}</b><em>${Math.min(n, G.length)} / ${n}</em></li>` : ''}</ul>`; }
function levelsScreen(mode) {
  App.screen = 'levels'; App.menuPage = 'levels'; const unlocked = mode === 'solo' ? progress.unlocked : Math.max(progress.unlocked, 1), list = [...CHAIN, ...OLD].map(id => ({ L: LEVELS.find(q => q.id === id), i: LEVELS.findIndex(q => q.id === id), k: chainOf(id).indexOf(id) + 1 })).filter(q => q.L), F = KINDS; { const c = progress.cp && LEVELS[progress.cp.lv], h = c && list.find(q => q.L === c); if (App.lbSeen !== (c && c.id) && h && kindOf(c) !== 'old') lbFilter = kindOf(c); App.lbSeen = c && c.id; }
  const card = q => { const id = q.L.id, lock = !levelOpen(q.L, q.i, q.k - 1, unlocked), here = progress.cp && progress.cp.lv === q.i, M = (progress.medals || {})[id] | 0; return `<button class="lc${lock ? ' lock' : ''}" data-i="${q.i}" style="--c:${LV_COLORS[q.k % LV_COLORS.length]}"${here ? ' data-focus' : ''}><span class="e">${LV_ICON[id] || '🏝️'}</span><img src="cards/${id}.webp" alt="" loading="lazy" onerror="this.remove()">${here ? `<span class="pin">${esc(t('youHere'))}</span>` : ''}<span class="md">${medals(M)}</span>${lock ? `<span class="lk">${ic('lock')}</span>` : ''}<b><i>${q.k}</i>${esc(t('lv_' + id))}</b></button>`; };
  const house = lbFilter === 'house', shown = list.filter(q => kindOf(q.L) === lbFilter), total = list.length * 3, have = list.map(q => q.L.id).reduce((n, id) => n + bits((progress.medals || {})[id] | 0), 0);
  ui.className = ''; ui.innerHTML = `<div class="lb"><header><button class="rb" id="bBack" aria-label="${esc(t('back'))}">${ic('back')}</button><h2>${esc(t('levels'))}</h2><div class="fl">${F.map(([k, n]) => `<button data-f="${k}" class="${k === lbFilter ? 'sel' : ''}">${esc(t(n))}</button>`).join('')}</div><span class="sp"></span>${STORY && mode !== 'local' ? `<button class="rb" id="bPro" title="${esc(t('prologue'))}" aria-label="${esc(t('prologue'))}">${ic('film')}</button>` : ''}<span class="chip2">${ic('trophy')} ${have} / ${total}</span><span class="chip2">${ic('star', 'f')} ${starTotal(progress)}</span></header><div class="lg${house ? ' hous' : ''}">${house ? mapHTML(shown.map(q => ({ id: q.L.id, i: q.i, k: q.k, name: t('lv_' + q.L.id), here: !!(progress.cp && progress.cp.lv === q.i), done: !!progress.best[q.L.id], md: medals((progress.medals || {})[q.L.id] | 0) })), { soon: t('soon'), old: t('fOld') }) : shown.map(card).join('')}</div><aside class="ld" id="ld" hidden></aside></div>`; ui.hidden = false;
  const ld = $('#ld'); let cur = -1; const here = i => { const c = progress.cp; return !!(c && c.lv === i && c.cp > 0); }, go = (n, fresh) => { const o = !fresh && here(n) ? { cp: progress.cp.cp } : {}, id = LEVELS[n].id, run = () => { if (HOUSE.includes(id) && !pass.on) passTo(null, id, {}, () => startLevel(n, o)); else startLevel(n, o); }; if (mode === 'solo') startSolo(run); else { if (mode === 'host') App.lobbyLevel = n; run(); } };
  const pick = el => { const i = +el.dataset.i; if (i === cur) return; cur = i; const L = LEVELS[i], lock = el.classList.contains('lock'); ui.querySelectorAll('.lc.on,.hroom.on').forEach(x => x.classList.remove('on')); el.classList.add('on'); ld.style.setProperty('--c', el.style.getPropertyValue('--c') || '#8a5a34'); ld.hidden = false; ld.innerHTML = `<div class="pic"><span>${LV_ICON[L.id] || '🏝️'}</span><img src="cards/${L.id}.webp" alt="" onerror="this.remove()"></div><div class="in"><small class="tg">${esc(t(KINDS.find(q => q[0] === kindOf(L))[1]))}</small><h3>${esc(t('lv_' + L.id))}</h3>${house ? `<p class="hh">${esc(t('houseHint'))}</p>` : ''}${goalList(L)}${lock ? `<div class="small" style="text-align:left">${ic('lock')} ${esc(t('lvLocked'))}</div>` : here(i) ? btn('bGo', ic('play') + esc(t('cont')), 'primary') + btn('bNew', esc(t('restart'))) : btn('bGo', ic('play') + esc(t('playIt')), 'primary')}</div>`; on('#bGo', () => go(i)); on('#bNew', () => go(i, true)); };
  let tap = false; const LC = '.lc,.hroom[data-i]'; ui.querySelectorAll(LC).forEach(el => { el.addEventListener('pointerdown', e => { tap = e.pointerType === 'touch'; }); el.addEventListener('mouseenter', () => { if (!tap) pick(el); }); el.addEventListener('focus', () => { if (!tap) pick(el); }); });
  on(LC, (e, el) => { const same = +el.dataset.i === cur; pick(el); if (el.classList.contains('lock')) { sfx('nopw'); return; } if (!tap || same) go(+el.dataset.i); });
  on('.fl button,.hroom.old', (e, el) => { lbFilter = el.dataset.f; levelsScreen(mode); }); on('#bPro', () => { if (mode === 'solo') { App.mode = 'solo'; App.roster = [me()]; } playPrologue(() => startLevel(LEVELS.findIndex(L => L.id === CHAIN[0]))); });
  on('#bBack', () => { if (mode === 'local') localLobby(true); else if (mode === 'host') { if (App.level >= 0) { App.screen = 'game'; openPause(); } else lobbyScreen(); } else menuScreen(); });
  const f = ui.querySelector('.lc[data-focus],.hroom[data-focus]') || ui.querySelector('.lc') || ui.querySelector(`.hroom[data-i="${LEVELS.findIndex(L => L.id === HOUSE[0])}"]`); if (f) { pick(f); if (!matchMedia('(pointer:coarse)').matches) f.focus({ preventScroll: true }); if (house) f.scrollIntoView({ block: 'center', inline: 'center' }); else { const g = f.parentElement; g.scrollTop = f.offsetTop - g.offsetTop - g.clientHeight / 2 + f.offsetHeight / 2; } }
}
function onlineScreen(err) {
  App.screen = 'online'; if (App.mode !== 'menu') { leaveNet(); App.mode = 'menu'; }
  const pub = store.get('pubRoom', true);
  panel(`<h2>🌐 ${esc(t('online'))}</h2>${err ? `<div class="small" style="color:#d9443a;font-weight:800;margin:0 0 8px">${esc(err)}</div>` : ''}
    ${btn('bQuick', '⚡ ' + esc(t('quick')), 'primary', 'data-focus')}
    <div class="row">${btn('bRooms', '📋 ' + esc(t('rooms')))}${btn('bHost', '✨ ' + esc(t('host')), 'blue')}</div>
    <div class="field">${esc(t('pubRoom'))}<button class="toggle${pub ? ' on' : ''}" id="tPub" aria-pressed="${pub}"></button></div>
    <h3>${esc(t('join'))}</h3><input class="codein" id="code" maxlength="5" placeholder="${esc(t('code'))}" autocomplete="off" spellcheck="false">
    ${btn('bJoin', esc(t('join')), 'green')}${btn('bBack', esc(t('back')))}
    <div class="small">${esc(t('netTip'))}</div>`);
  const inp = $('#code'); inp.addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(inp.value); e.stopPropagation(); });
  on('#bQuick', () => quickMatch()); on('#bRooms', () => roomsScreen());
  on('#tPub', (e, el) => { const v = !store.get('pubRoom', true); store.set('pubRoom', v); el.classList.toggle('on', v); });
  on('#bHost', () => hostRoom({ pub: store.get('pubRoom', true) })); on('#bJoin', () => joinRoom(inp.value)); on('#bBack', () => goMenu());
}
function connectingScreen() { panel(`<h2>${esc(t('connecting'))}</h2><div class="code">${esc(App.code)}</div><div class="spinner"></div>${btn('bBack', esc(t('back')))}`); on('#bBack', () => goMenu()); }
function plist() {
  return `<div class="plist">${App.roster.map(r => `<div class="pl${r.away ? ' away' : ''}"><span class="dot" style="background:${r.color}"></span>${HAT_ICON[(r.look && r.look.hat) || r.hat] || ''} ${esc(r.name)}${(r.id === App.myId || (App.mode !== 'client' && r.kind === 'local')) ? ` <span class="dev">(${esc(t('you'))})</span>` : ''}${App.mode === 'local' ? `<span class="dev">${esc(r.dev === 'km' ? t('kbm') : t('gamepad', { n: (+String(r.dev).slice(2)) + 1 }))}</span>` : ''}${r.away ? `<span class="dev">⏳ ${esc(t('away'))}</span>` : (App.mode === 'host' || App.mode === 'client') && r.ping ? `<span class="dev">${r.ping} ms</span>` : ''}</div>`).join('')}</div>`;
}
const soonRow = () => `<div class="soon"><span>🌍 ${esc(t('openWorld'))}</span><span>🧟 ${esc(t('survival'))}</span><b>${esc(t('soon'))}</b></div>`;
function lobbyScreen() {
  App.screen = 'lobby'; 
  const host = App.mode === 'host';
  panel(`<h2>${esc(t('room'))}</h2><div class="small" style="margin:0">${esc(t('shareCode'))}</div><div class="code">${esc(App.code)}</div>
    <div class="small" style="margin:0 0 4px">${App.pub ? '🌍 ' + esc(t('pubOn')) : '🔒 ' + esc(t('pubOff'))}</div>
    ${btn('bCopy', '🔗 ' + esc(t('copyLink')))}
    ${App.pub ? '' : `<div class="field vcf">🎙️ ${esc(t('vcTitle'))}<span class="vcg"><button class="rb" id="bVcSet" aria-label="${esc(t('settings'))}">${ic('gear')}</button><button class="toggle${vc.on ? ' on' : ''}" id="bVcOn" aria-pressed="${vc.on}"></button></span></div>`}
    <h3>${esc(t('players'))} · ${App.roster.filter(r => !r.away).length}/${MAXP}</h3>${plist()}
    ${host ? btn('bStart', '🏠 ' + esc(t('sgPark')), 'primary', 'data-focus') + btn('bPartyOn', '🎉 ' + esc(t('party')), 'blue') + `<div class="row">${btn('bDailyOn', '📅 ' + esc(t('lv_daily')), 'green')}${btn('bEndlessOn', '🏔️ ' + esc(t('lv_endless')))}</div>` + (SOON ? soonRow() : btn('bSagaOn', '🏝️ ' + esc(t('sgIsle')), 'blue') + btn('bWorldOn', '🌍 ' + esc(t('openWorld')), 'blue') + btn('bSurvOn', '🧟 ' + esc(t('survival')), 'blue')) : `<div class="small">${esc(t('waitHost'))}</div>`}
    ${btn('bBack', esc(t('back')))}<div class="small">💬 ${esc(t('chatTip'))}</div>`);
  on('#bVcOn', () => vcToggle()); on('#bVcSet', () => voiceScreen(lobbyScreen)); on('#bCopy', () => copyInvite()); on('#bStart', () => { lbFilter = 'house'; levelsScreen('host'); }); on('#bBack', () => goMenu()); on('#bWorldOn', () => startWorld()); on('#bSurvOn', () => survScreen('host', lobbyScreen));
  on('#bSagaOn', () => sagaScreen(lobbyScreen, o => startLevel(SAGA_N, { saga: o }))); on('#bPartyOn', () => partyScreen(lobbyScreen)); on('#bDailyOn', () => startLevel(DAILY_N)); on('#bEndlessOn', () => startLevel(ENDLESS_N));
  on('#bStoryOn', () => { const cp = progress.cp; if (cp && LEVELS[cp.lv]) startLevel(cp.lv, { cp: cp.cp }); else playPrologue(() => startLevel(0)); });
}
function localLobby(keep) {
  App.screen = 'llobby'; App.mode = 'local';
  if (!keep || !App.roster.length) App.roster = [me('km')];
  panel(`<h2>🎮 ${esc(t('local'))}</h2><div class="small" style="margin:0 0 6px">${esc(t('localJoin'))}</div>
    <h3>${esc(t('players'))} · ${App.roster.length}/${MAXP}</h3>${plist()}
    ${btn('bStart', '🏠 ' + esc(t('sgPark')), 'primary', 'data-focus')}${btn('bPartyL', '🎉 ' + esc(t('party')), 'blue')}<div class="row">${btn('bDailyL', '📅 ' + esc(t('lv_daily')), 'green')}${btn('bEndlessL', '🏔️ ' + esc(t('lv_endless')))}</div>${SOON ? soonRow() : btn('bSagaL', '🏝️ ' + esc(t('sgIsle')), 'blue') + btn('bWorldL', '🌍 ' + esc(t('openWorld')), 'blue') + btn('bSurvL', '🧟 ' + esc(t('survival')), 'blue')}${btn('bBack', esc(t('back')))}`);
  on('#bStart', () => { lbFilter = 'house'; levelsScreen('local'); }); on('#bBack', () => goMenu()); on('#bWorldL', () => startWorld()); on('#bSurvL', () => survScreen('local', () => localLobby(true)));
  on('#bSagaL', () => sagaScreen(() => localLobby(true), o => startLevel(SAGA_N, { saga: o }))); on('#bPartyL', () => partyScreen(() => localLobby(true))); on('#bDailyL', () => startLevel(DAILY_N)); on('#bEndlessL', () => startLevel(ENDLESS_N));
}
function localJoinPad(i) {
  const dev = 'gp' + i; if (App.roster.some(r => r.dev === dev)) return;
  if (App.roster.length >= MAXP) return;
  const slot = freeSlot(), n = App.roster.length + 1;
  const color = COLORS[(COLORS.indexOf(profile.color) + n * 3) % COLORS.length] === profile.color ? COLORS[n] : COLORS[(COLORS.indexOf(profile.color) + n * 3) % COLORS.length], hat = HATS[(n * 2) % HATS.length];
  App.roster.push({ id: 10 + i, name: t('player', { n }), color, hat, look: normLook({ c: color, hat, eyes: EYES[n % EYES.length], fit: FITS[(n * 3) % FITS.length] }), slot, kind: 'local', dev });
  sfx('join'); localLobby(true);
}
// character creator: colour, hat, face, outfit and a photo face
// the list of powers: what you have, what it does, how many stars the others need
function powerPicks() { const n = starTotal(progress), cur = ownsPower(profile.power) ? profile.power : 'hop'; return `<div class="pws">${POWERS.map(p => { const lock = !ownsPower(p.id); return `<button class="pw${p.id === cur ? ' sel' : ''}${lock ? ' lock' : ''}" data-p="${p.id}"><b>${p.icon}</b><div>${esc(t('pw_' + p.id))}<small>${esc(t('pwd_' + p.id))}</small></div>${lock ? `<em>⭐ ${n} / ${p.need}</em>` : p.id === 'none' ? '' : `<em>${p.auto ? 'Space' : 'G'}</em>`}</button>`; }).join('')}</div>`; }
function powerClicks(then) { on('.pw', (e, el) => { if (!setPower(el.dataset.p)) { sfx('nopw'); return; } ui.querySelectorAll('.pw').forEach(x => x.classList.toggle('sel', x === el)); if (then) then(); }); }
let booth = null;
function customScreen(tab = 'body') {
  const T = TABS(profile.kind, myFace ? 'real' : profile.head); if (!T.some(q => q[0] === tab)) tab = 'body'; App.screen = 'custom'; App.camFace = ['photo', 'face', 'hair', 'hat'].includes(tab); booth = booth || new Booth(gfx); { const h = App.world && App.world.title && App.world.title.hero; if (h) { h.aim = App.camFace ? -0.42 : -0.20; h.sway = tab === 'photo' && myFace ? 1 : 0; } }
  const meView = () => App.world && App.world.views.get(1), hero = () => App.world && App.world.title && App.world.title.hero;
  const apply = k => { saveProfile(); const v = meView(), h = hero(); if (v) v.setLook(Object.assign(myLook(), { face: myFace })); if (h && k) h.twirl(k); };
  const body = tab === 'power' ? `<h3>${esc(t('pwTitle'))}</h3>${powerPicks()}<div class="small" style="text-align:left">${esc(t('pwWhere'))}</div>` : tab === 'photo' ? `<div class="photo">${myFace && !myFace.includes('#') ? `<img src="${myFace}" alt="">` : `<div class="ph">${ic(myFace ? 'check' : 'cam')}</div>`}<div class="small" style="text-align:left;margin:0">${esc(t('photoTip'))}</div></div>
      ${btn('bPhoto', esc(myFace ? t('photoChange') : t('photoAdd')), 'blue')}${myFace ? btn('bPhotoDel', esc(t('faceRemove'))) : ''}` : closetBody(tab, { t, esc, profile, photo: !!myFace });
  panel(`<h2>${esc(t('character'))}</h2>
    <div class="field">${esc(t('name'))}<input type="text" id="pname" maxlength="14" value="${esc(profile.name)}" placeholder="${esc(t('player', { n: 1 }))}"></div>
    <div class="tabs">${T.map(([k, i, n]) => `<button class="tab${k === tab ? ' sel' : ''}" data-t="${k}" title="${esc(t(n))}" aria-label="${esc(t(n))}">${ic(i)}</button>`).join('')}</div>
    <div class="tabbody">${body}</div>
    <div class="row">${btn('bRand', esc(t('random')))}${btn('bBack', esc(t('back')), 'primary')}</div>`, { left: true, dim: false }); ui.querySelector('.panel').classList.add('closet');
  const fill = () => closetFill(ui, booth, myLook(), { human: profile.human }); booth.q = []; fill();
  const inp = $('#pname'); inp.addEventListener('input', () => { profile.name = inp.value.slice(0, 14); saveProfile(); }); inp.addEventListener('keydown', e => e.stopPropagation());
  on('.tab', (e, el) => customScreen(el.dataset.t)); powerClicks(() => { const v = meView(); if (v) v.look.p = profile.power; });
  const mark = (sel, el) => ui.querySelectorAll(sel).forEach(x => x.classList.toggle('sel', x === el));
  on('.th', (e, el) => { const k = el.dataset.k; if (profile[k] === el.dataset.v) { const h = hero(); if (h) { if (k === 'gait') h.march = 3.2; else h.twirl('again'); } return; } profile[k] = el.dataset.v; if (k === 'stuff' && el.dataset.v !== 'soft') profile.head = 'toy'; if (k === 'stuff' && el.dataset.v === 'soft') profile.head = 'real'; if (k === 'head') { const v = el.dataset.v, was = profile.lastHead || 'real'; if (v === 'real') profile.stuff = 'soft'; if (isBeast(v)) { if (!isBeast(was)) profile.human = { skin: profile.skin, iris: profile.iris, hair: profile.hair }; profile.skin = furOf(v); profile.iris = irisOf(v); profile.stuff = 'soft'; } else if (isBeast(was)) Object.assign(profile, profile.human || { skin: '#eab58a', iris: '#5a3a22' }); profile.lastHead = v; } if (k === 'kind' || k === 'head' || k === 'stuff') { apply('fit'); const y = ui.querySelector('.tabbody').scrollTop; customScreen('body'); ui.querySelector('.tabbody').scrollTop = y; return; } apply(k === 'gait' ? null : k); if (k === 'gait') { const h = hero(); if (h) h.march = 3.2; } mark(`.th[data-k="${k}"]`, el); if (k !== 'gait') fill(); });
  on('.sw[data-c]', (e, el) => { const k = el.dataset.k; profile[k] = el.dataset.c; apply(); mark(`.sw[data-k="${k}"],.cpick:has([data-k="${k}"])`, el); fill(); });
  ui.querySelectorAll('.cpick input').forEach(el => { el.addEventListener('input', () => { profile[el.dataset.k] = el.value; apply(); mark(`.sw[data-k="${el.dataset.k}"],.cpick:has([data-k="${el.dataset.k}"])`, el.parentNode); }); el.addEventListener('change', fill); });
  on('#bRand', () => { const own = myFace ? { skin: profile.skin, hairc: profile.hairc } : {}; { Object.assign(profile, randomPerson(profile.kind, 0), own); if (!isBeast(profile.head)) profile.human = null; profile.lastHead = profile.head; } apply('fit'); customScreen(tab); });
  on('#bPhoto', () => {
    hideUI(); App.camFace = true; { const h = hero(); if (h) { h.turn = 0; h.sway = 1; } } const LONG = ['long', 'wavy', 'bob', 'pony', 'buns', 'braids', 'topknot'];
    // what the photo says about you besides your face: skin, colour of the hair, roughly how long it is
    const wear = (P, q) => { if (!q) return P; P.kind = 'human'; P.head = 'real'; P.stuff = 'soft'; P.skin = q.skin; if (q.hair) P.hairc = q.hair; if (q.style === 'none') P.hair = 'none'; else if (q.style === 'long' && !LONG.includes(P.hair)) P.hair = 'long'; else if (q.style === 'short' && (LONG.includes(P.hair) || P.hair === 'none')) P.hair = 'short'; return P; };
    openFaceEditor({ t, ic, initial: myFace,
      onPreview: (url, q) => { const v = meView(); if (v) v.setLook(Object.assign(myLook(wear(Object.assign({}, profile), q)), { face: url, hat: 'none' })); },
      onSave: (url, q) => { myFace = url; wear(profile, q); saveProfile(); if (url) store.set('face', url); else { try { localStorage.removeItem('paytak:face'); } catch (e) {} } App.faces[1] = url; },
      onClose: () => { const v = meView(), h = hero(); if (v) v.setLook(Object.assign(myLook(), { face: myFace })); customScreen('photo'); if (h && myFace) h.twirl('face'); } });
  });
  on('#bPhotoDel', () => { myFace = null; try { localStorage.removeItem('paytak:face'); } catch (e) {} App.faces[1] = null; const v = meView(); if (v) v.setFace(null); customScreen('photo'); });
  on('#bBack', () => { booth.close(); const h = hero(); if (h) h.turn = h.aim = h.sway = 0; menuScreen(); });
}
/* ---------- talking to each other: private rooms only ---------- */
const vcOn = new Set(), vcMe = () => App.mode === 'client' ? App.myId : (App.roster.find(r => r.kind === 'local' && !r.mate) || { id: 1 }).id;
const vc = new VoiceChat({ me: vcMe, set: settings, send: (to, d) => { if (App.mode === 'client') { if (App.hostConn) App.hostConn.send({ t: 'rt', to, d }); } else { const r = App.roster.find(x => x.id === to); if (r && r.conn) r.conn.send({ t: 'rt', from: vcMe(), d }); } }, announce: on => { if (App.mode === 'client') { if (App.hostConn) App.hostConn.send({ t: 'vc', on: on ? 1 : 0 }); } else if (App.mode === 'host') { if (on) vcOn.add(vcMe()); else vcOn.delete(vcMe()); vcShare(); } vcUi(); },
  note: (k, id) => { if (k === 'invite') { const r = App.roster.find(x => x.id === id); if (r && !App.pub) toast('🎙️ ' + t('vcInvite', { name: r.name, k: t('vcKey') }), 5200); } else toast('🎙️ ' + t(k === 'deny' ? 'vcDeny' : k === 'nomic' ? 'vcNoMic' : 'vcNo'), 5200); } });
function vcShare() { for (const id of [...vcOn]) if (!App.roster.some(r => r.id === id)) vcOn.delete(id); const ids = [...vcOn]; broadcast({ t: 'vcs', ids }); vc.setIds(ids); vcUi(); }
const vcCan = () => (App.mode === 'host' || App.mode === 'client') && !App.pub;
async function vcToggle() { if (!vcCan()) { if (App.pub) toast('🔒 ' + t('vcPub'), 4200); return; } audioInit(); if (vc.on) vc.stop(); else await vc.start(); vcUi(); }
// the button in the corner: switch on, then mute and unmute (or hold to talk)
function vcPress(down) { if (!vcCan()) return; if (!vc.on) { if (down) vcToggle(); return; } if (settings.vcMode === 'ptt') vc.held = down; else if (down) { vc.muted = !vc.muted; sfx(vc.muted ? 'unpress' : 'press', null); } vcUi(); }
function vcUi() { const el = $('#bVc'); if (!el) return; el.hidden = !vcCan(); const s = !vc.on ? 'off' : vc.muted ? 'mute' : 'on'; if (el.dataset.s !== s) { el.dataset.s = s; el.innerHTML = ic(s === 'on' ? 'mic' : 'micoff'); el.setAttribute('aria-label', t('vcTitle')); } const b = ui.querySelector('#bVcOn'); if (b) b.classList.toggle('on', vc.on); }
let vcRow = '';
function vcFrame(w, dt) {
  if (keyEdge('Backquote')) vcPress(true); if (settings.vcMode === 'ptt' && vc.on && !vc.touch) vc.held = keyDown('Backquote'); vc.tick(dt, w && (w.open || w.surv) ? id => { const a = w.views.get(vcMe()), b = w.views.get(id); if (!a || !b) return 1; return Math.max(0.1, Math.min(1, 1.2 - a.root.position.distanceTo(b.root.position) / 60)); } : null);
  const el = $('#bVc'); if (el && !el.hidden) el.classList.toggle('talk', vc.on && vc.talks(vcMe())); if (w) for (const [id, v] of w.views) if (vc.on || v.vcT) { v.voice = vc.on && vc.talks(id) ? 0.25 + vc.levelOf(id) * 0.75 : 0; v.vcT = vc.on; }
  if (vc.on && w) { const v = w.views.get(vcMe()), f = v ? v.fxb | 0 : 0, k = v ? v.ks || 1 : 1; vc.setFx(f & 2 ? 1.7 : k < 0.75 ? 1.42 : k > 1.3 ? 0.66 : f & 4 ? 1.2 : 1, f & 1 ? 1100 : v && v.under ? 700 : 0, f & 1 ? 0.75 : 0); }
  let h = ''; if (vc.on && !App.shot) for (const r of App.roster) if (vc.talks(r.id)) h += `<div class="vcw"><i style="background:${r.color}"></i>${esc(r.name)}</div>`; if (h !== vcRow) { vcRow = h; $('#vcl').innerHTML = h; }
}
let vcTimer = 0;
async function voiceScreen(back) {
  App.screen = App.screen === 'pause' ? 'pause' : 'voice'; const S = settings, tg = (id, on) => `<button class="toggle${on ? ' on' : ''}" id="${id}" aria-pressed="${on}"></button>`, L = await vc.devices(), others = App.roster.filter(r => r.id !== vcMe() && !r.away && !r.mate && !r.pbot);
  panel(`<h2>🎙️ ${esc(t('vcTitle'))}</h2><div class="field">${esc(t('vcOnOff'))}${tg('vOn', vc.on)}</div>
    <div class="field">${esc(t('vcMode'))}<select id="vMode"><option value="open"${S.vcMode !== 'ptt' ? ' selected' : ''}>${esc(t('vcOpen'))}</option><option value="ptt"${S.vcMode === 'ptt' ? ' selected' : ''}>${esc(t('vcPtt'))}</option></select></div>
    ${L.length ? `<div class="field">${esc(t('vcMic'))}<select id="vDev"><option value="">${esc(t('qAuto'))}</option>${L.map((d, i) => `<option value="${esc(d.deviceId)}"${d.deviceId === S.vcDev ? ' selected' : ''}>${esc((d.label || t('vcMic') + ' ' + (i + 1)).slice(0, 34))}</option>`).join('')}</select></div>` : ''}
    <div class="field">${esc(t('vcTest'))}<span class="vcm"><i id="vLev"></i></span></div>
    <div class="field">${esc(t('vcVol'))}<input type="range" id="vVol" min="0" max="1" step="0.05" value="${S.vcVol ?? 1}"></div>
    <div class="field">${esc(t('vcFx'))}${tg('vFx', S.vcFx !== false)}</div>
    ${others.map(r => `<div class="field"><span><span class="dot" style="background:${esc(r.color)}"></span> ${esc(r.name)}${vc.ids.includes(r.id) ? '' : ' <span class="dev">' + esc(t('vcAbsent')) + '</span>'}</span>${vc.ids.includes(r.id) ? `<button class="chipb vq" data-id="${r.id}">${ic(vc.quiet.has(r.id) ? 'micoff' : 'mic')}</button>` : ''}</div>`).join('')}
    <div class="small">${esc(t('vcNote', { k: t('vcKey') }))}</div>${btn('bBack', esc(t('back')), 'primary')}`);
  on('#vOn', async (e, el) => { await vcToggle(); el.classList.toggle('on', vc.on); if (vc.on && ui.contains(el)) voiceScreen(back); }); $('#vMode').addEventListener('change', e => { S.vcMode = e.target.value; vc.held = false; saveSettings(); }); const dv = $('#vDev'); if (dv) dv.addEventListener('change', async e => { await vc.device(e.target.value); saveSettings(); });
  $('#vVol').addEventListener('input', e => { S.vcVol = +e.target.value; saveSettings(); }); on('#vFx', (e, el) => { S.vcFx = S.vcFx === false; saveSettings(); el.classList.toggle('on', S.vcFx); }); on('.vq', (e, el) => { const q = vc.hush(+el.dataset.id); el.innerHTML = ic(q ? 'micoff' : 'mic'); }); on('#bBack', () => { clearInterval(vcTimer); back(); });
  clearInterval(vcTimer); vcTimer = setInterval(() => { const el = $('#vLev'); if (!el) { clearInterval(vcTimer); return; } el.style.width = Math.round(Math.min(1, (vc.on ? vc.level : 0) * 5) * 100) + '%'; }, 60);
}
function settingsScreen(back) {
  App.screen = App.screen === 'pause' ? 'pause' : 'settings';
  const tg = (id, on) => `<button class="toggle${on ? ' on' : ''}" id="${id}" aria-pressed="${on}"></button>`;
  panel(`<h2>⚙️ ${esc(t('settings'))}</h2>
    <div class="field">${esc(t('language'))}<select id="sLang">${Object.keys(LANGS).map(k => `<option value="${k}"${k === lang ? ' selected' : ''}>${LANGS[k]._name}</option>`).join('')}</select></div>
    <div class="field">${esc(t('quality'))}<select id="sQ">${['auto', 'low', 'medium', 'high'].map(q => `<option value="${q}"${q === settings.quality ? ' selected' : ''}>${esc(t({ auto: 'qAuto', low: 'qLow', medium: 'qMed', high: 'qHigh' }[q]))}</option>`).join('')}</select></div>
    <div class="field">${esc(t('sens'))}<input type="range" id="sSens" min="0.3" max="2.5" step="0.05" value="${settings.sens}"></div>
    <div class="field">${esc(t('fov'))}<input type="range" id="sFov" min="55" max="95" step="1" value="${settings.fov}"></div>
    <div class="field">${esc(t('vwEyes'))}${tg('sEyes', !!settings.eyes)}</div>
    <div class="field">${esc(t('invert'))}${tg('sInv', settings.invertY)}</div>
    <div class="field">${esc(t('sound'))}<input type="range" id="sSfx" min="0" max="1" step="0.05" value="${settings.sfx}"></div>
    <div class="field">${esc(t('music'))}<input type="range" id="sMus" min="0" max="1" step="0.05" value="${settings.music}"></div>
    <div class="field">${esc(t('wxSound'))}<input type="range" id="sWx" min="0" max="1" step="0.05" value="${settings.wxVol ?? 1}"></div>
    <div class="field">${esc(t('talkReal'))}${tg('sTalk', settings.talk !== 'off')}</div>
    <div class="field">${esc(t('hints'))}${tg('sHints', !!settings.hints)}</div>
    <div class="field">🪢 ${esc(t('bondSet'))}${tg('sBond', settings.bond !== false)}</div>
    <div class="field">${esc(t('fps'))}${tg('sFps', settings.fps)}</div>
    <div class="field">${esc(t('rumble'))}${tg('sRum', settings.rumble !== false)}</div>
    <div class="field">${esc(t('fullscreen'))}${tg('sFull', window.pkDesktop ? innerWidth >= screen.width - 1 && innerHeight >= screen.height - 1 : !!document.fullscreenElement)}</div>
    <h3 style="margin:14px 0 6px">🎮 ${esc(t('controls'))}</h3>${controlsHtml()}
    ${btn('bBack', esc(t('back')), 'primary')}`);
  $('#sLang').addEventListener('change', e => { lang = e.target.value; store.set('lang', lang); voice.stop(); document.documentElement.lang = lang; if (App.world) App.world.refreshSigns(); settingsScreen(back); });
  $('#sQ').addEventListener('change', e => { settings.quality = e.target.value; if (settings.quality === 'auto') settings.autoQ = gpuClass(); saveSettings(); applyQuality(); });
  $('#sSens').addEventListener('input', e => { settings.sens = +e.target.value; saveSettings(); });
  $('#sFov').addEventListener('input', e => { settings.fov = +e.target.value; saveSettings(); });
  $('#sSfx').addEventListener('input', e => { settings.sfx = +e.target.value; saveSettings(); setVolumes(settings.sfx, settings.music); voice.loud = settings.sfx; });
  $('#sSfx').addEventListener('change', () => sfx('jump', null)); on('#sTalk', (e, el) => { settings.talk = settings.talk === 'off' ? 'real' : 'off'; voice.mode = settings.talk; el.classList.toggle('on', settings.talk !== 'off'); saveSettings(); if (settings.talk !== 'off') voice.say('v_p7', 'klik', ''); });
  $('#sWx').addEventListener('input', e => { settings.wxVol = +e.target.value; saveSettings(); });
  $('#sMus').addEventListener('input', e => { settings.music = +e.target.value; saveSettings(); setVolumes(settings.sfx, settings.music); });
  on('#sEyes', (e, el) => { settings.eyes = !settings.eyes; saveSettings(); for (const L of App.locals) L.fp = settings.eyes; el.classList.toggle('on', settings.eyes); });
  on('#sInv', (e, el) => { settings.invertY = !settings.invertY; saveSettings(); el.classList.toggle('on', settings.invertY); });
  on('#sBond', (e, el) => { settings.bond = settings.bond === false; saveSettings(); el.classList.toggle('on', settings.bond); });
  on('#sHints', (e, el) => { settings.hints = !settings.hints; saveSettings(); el.classList.toggle('on', settings.hints); if (App.world && !App.world.open) App.world.guide = settings.hints && !App.shot; });
  on('#sFps', (e, el) => { settings.fps = !settings.fps; saveSettings(); el.classList.toggle('on', settings.fps); });
  on('#sRum', (e, el) => { settings.rumble = settings.rumble === false; saveSettings(); el.classList.toggle('on', settings.rumble); if (settings.rumble) for (const L of App.locals) haptic(L, 0.6); });
  on('#sFull', (e, el) => { if (window.pkDesktop) { window.pkDesktop.toggleFullscreen(); el.classList.toggle('on'); return; } if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); setTimeout(() => el.classList.toggle('on', !!document.fullscreenElement), 300); });
  on('#bBack', () => back());
}
function controlsHtml() {
  return `<div class="keys">
    <kbd>W A S D</kbd><span>${esc(t('h_move'))}</span><kbd>🖱️</kbd><span>${esc(t('h_look'))}</span><kbd>Space</kbd><span>${esc(t('h_jump'))}</span>
    <kbd>🖱️ L · Q</kbd><span>${esc(t('h_grabL'))}</span><kbd>🖱️ R · E</kbd><span>${esc(t('h_grabR'))}</span><kbd>🖱️ ⇕</kbd><span>${esc(t('h_zoom'))}</span><kbd>Esc</kbd><span>${esc(t('h_pause'))}</span>
    <kbd>F</kbd><span>${esc(t('h_flop'))}</span><kbd>T</kbd><span>${esc(t('h_shout'))}</span><kbd>1 · 2 · 3</kbd><span>${esc(t('h_emote'))}</span><kbd>H</kbd><span>${esc(t('h_guide'))}</span>
    <kbd>R</kbd><span>${esc(t('h_use'))}</span><kbd>M</kbd><span>${esc(t('h_map'))}</span>${SOON ? '' : `<kbd>🚁 Space · F</kbd><span>${esc(t('h_heli'))}</span>`}
    <kbd>👋 L / R</kbd><span>${esc(t('h_slap'))}</span><kbd>🤲 L + R</kbd><span>${esc(t('h_lift'))}</span><kbd>🎁 R</kbd><span>${esc(t('h_item'))}</span><kbd>B · 4–9</kbd><span>${esc(t('h_wheel'))}</span><kbd>🎙️ ${esc(t('vcKey'))}</kbd><span>${esc(t('vcTitle'))}</span><kbd>Tab</kbd><span>${esc(t('h_swap'))}</span>
    <kbd>V</kbd><span>${esc(t('h_view'))}</span><kbd>P</kbd><span>${esc(t('h_selfie'))}</span><kbd>Enter</kbd><span>${esc(t('h_chat'))}</span><kbd>🖱️ ↔</kbd><span>${esc(t('h_head'))}</span>
    <kbd>🎮 L · R</kbd><span>${esc(t('h_move'))} · ${esc(t('h_look'))}</span><kbd>🎮 A</kbd><span>${esc(t('h_jump'))}</span><kbd>🎮 LT · RT</kbd><span>${esc(t('h_grabL'))} · ${esc(t('h_grabR'))}</span>
    <kbd>🎮 B · X</kbd><span>${esc(t('h_flop'))} · ${esc(t('h_shout'))}</span><kbd>🎮 ◀ Y ▶</kbd><span>${esc(t('h_emote'))}</span><kbd>🎮 ▲</kbd><span>${esc(t('h_view'))}</span><kbd>🎮 R3</kbd><span>${esc(t('h_selfie'))}</span><kbd>🎮 Y</kbd><span>${esc(t('h_use'))}</span><kbd>W · S · A · D</kbd><span>${esc(t('h_drive'))}</span>
    <kbd>Shift · 🎮 LB</kbd><span>${esc(t('h_sprint'))}</span><kbd>Z · C · J · L</kbd><span>${esc(t('h_turn'))}</span>${SOON ? '' : `<kbd>B · X · G · N · O</kbd><span>${esc(t('h_build'))}</span><kbd>4 · 5 · 6</kbd><span>${esc(t('h_craft'))}</span><kbd>🎮 L3 · Select · ▲ · ▼ · R3</kbd><span>${esc(t('h_build'))}</span><kbd>🎮 ◀</kbd><span>${esc(t('h_craft'))}</span>`}
  </div>`;
}
function howScreen(back) {
  App.screen = App.screen === 'pause' ? 'pause' : 'how';
  panel(`<h2>❔ ${esc(t('how'))}</h2>${controlsHtml()}<p class="small" style="text-align:left">🧗 ${esc(t('h_climb'))}<br>💡 ${esc(t('h_tip'))}</p>${btn('bBack', esc(t('back')), 'primary')}`);
  on('#bBack', () => back());
}
function aboutScreen() {
  App.screen = 'about';
  panel(`<h1 class="logo" style="font-size:64px">Paytak</h1><p style="line-height:1.55;font-weight:600">${esc(t('aboutText'))}</p>
    <div class="small">v${VERSION} · ${esc(t('free'))}<br>three.js · Rapier · PeerJS · MakeHuman (CC0)<br>© 2026 Miava · <a href="privacy.html" target="_blank" rel="noopener">${esc(t('privacy'))}</a></div>${btn('bBack', esc(t('back')), 'primary')}`);
  on('#bBack', () => menuScreen());
}
const myFalls = () => { const L = App.locals[0], w = App.world, p = L && w && w.players.find(q => q.id === L.id); return p ? p.stats.falls | 0 : 0; };
function openPause() {
  if (App.screen !== 'game') return;
  App.screen = 'pause'; App.paused = App.mode === 'solo' || App.mode === 'local'; exitLock();
  const host = App.mode === 'host', canLevel = App.mode !== 'client', L = LEVELS[App.level], inWorld = L && L.world, w = App.world, rows = [['bRes', 'play', esc(t('resume')), { focus: 1 }]]; if (!(w && w.mode && w.mode.kind === 'arena')) rows.push(['bResp', 'flag', esc(t('respawn'))]); if (canLevel && L && L.party) rows.push(['bPartyP', 'bolt', esc(t('partyOther'))]);
  if (canLevel && inWorld && !L.survival) { if (w && w.hide) rows.push(['bHS', 'close', esc(t(w.hide.kind === 'tag' ? 'tgStop' : w.hide.kind === 'splash' ? 'spStop' : 'hsStop'))]); else rows.push(['bHS', 'eye', esc(t('hsStart'))], ['bTag', 'bolt', esc(t('tgStart'))], ['bSplash', 'drop', esc(t('spStart'))]); }
  if (canLevel && !inWorld) rows.push(['bRestart', 'redo', esc(t('restart'))]); if (canLevel && w && w.saga) rows.push(['bSgR', 'redo', esc(t('sgBack'))]); if (w && w.powers) rows.push(['bPower', 'bolt', esc(t('pwTitle')), { tag: powerOf(powerId(App.locals[0] ? App.locals[0].id : 1)).icon }]); if (canLevel) rows.push(['bLevels', 'map', esc(t('levels'))]); if (canLevel && !inWorld && App.fromWorld != null) rows.push(['bWorldP', 'globe', esc(t('backWorld'))]); if (host) rows.push(['bCopy', 'link', esc(t('copyLink')), { tag: esc(App.code) }]); if ((host || App.mode === 'client') && !App.pub) rows.push(['bVcP', 'mic', esc(t('vcTitle')), { tag: vc.on ? '🎙️' : '–' }]); rows.push(['bSet', 'gear', esc(t('settings'))], ['bHow', 'help', esc(t('how'))], ['bLeave', 'home', esc(t('leave'))]);
  const goals = L && !L.world && !L.run ? `<div class="ps-r"><div class="ld"><div class="in"><small class="tg">${esc(t('goalsNow'))}</small><h3>${esc(t('lv_' + L.id))}</h3>${goalList(L, w)}<div class="small" style="text-align:left">${ic('clock')} ${fmtTime(App.levelTime)} &nbsp; ${ic('drop')} ${esc(t('fallsNow', { n: myFalls() }))}</div></div></div></div>` : '';
  listPage(`<h2>${esc(t('paused'))}</h2>` + rows.map((r, i) => mi(r[0], r[1], r[2], Object.assign({ i }, r[3]))).join(''), { extra: goals }); ui.firstChild.classList.add('ps');
  on('#bPower', () => { panel(`<h2>${esc(t('pwTitle'))}</h2>${powerPicks()}${btn('bBack', esc(t('back')), 'primary')}`, { left: true }); powerClicks(); on('#bBack', () => { App.screen = 'game'; openPause(); }); });
  on('#bRes', () => resume()); on('#bPartyP', () => partyScreen(() => { App.screen = 'game'; openPause(); }));
  on('#bResp', () => { if (App.mode === 'client') App.hostConn && App.hostConn.send({ t: 'resp' }); else for (const L of App.locals) { const p = App.world.players.find(q => q.id === L.id); if (p) App.world.respawnPlayer(p); } resume(); });
  on('#bHS', () => { if (App.world.hide) hsStop(); else hsStart(); resume(); });
  on('#bTag', () => { if (!App.world.hide) hsStart('tag'); resume(); });
  on('#bSplash', () => { if (!App.world.hide) hsStart('splash'); resume(); });
  on('#bRestart', () => startLevel(App.level, { fromWorld: App.fromWorld }));
  on('#bSgR', () => { resume(); App.world.saga.again(); });
  on('#bWorldP', () => startWorld({ station: App.fromWorld }));
  on('#bLevels', () => levelsScreen(App.mode === 'host' ? 'host' : App.mode === 'local' ? 'local' : 'solo'));
  on('#bSet', () => settingsScreen(() => { App.screen = 'game'; openPause(); }));
  on('#bHow', () => howScreen(() => { App.screen = 'game'; openPause(); }));
  on('#bCopy', () => copyInvite()); on('#bVcP', () => voiceScreen(() => { App.screen = 'game'; openPause(); }));
  on('#bLeave', () => { if (App.mode === 'host') { broadcast({ t: 'menu' }); } goMenu(); });
}
/* ---------------- hide and seek (open world) ---------------- */
function hsStart(kind) {
  const w = App.world; if (!w || !w.open || w.surv) return;
  // playing alone (or one on one locally): three bots hide too
  if (App.mode === 'solo' || w.players.length < 2) { const cols = ['#4f9dff', '#ffd04d', '#3fcf86', '#ff8ac2']; for (let i = 0; i < 3; i++) { const id = 60 + i, slot = w.players.length; App.roster.push({ id, name: t('hsBot', { n: i + 1 }), color: cols[i], hat: ['cap', 'party', 'crown'][i] || 'none', slot, kind: 'bot' }); const p = w.addPlayer(slot, { id, name: t('hsBot', { n: i + 1 }), color: cols[i], hat: ['cap', 'party', 'crown'][i] || 'none', showName: true }); p.bot = true; p.hsBotP = true; } }
  const T = w.T, home = { x: -15, y: T ? T.at(-15, 18) + 0.3 : 3.5, z: 18 };
  const me = App.locals[0] ? App.locals[0].id : w.players[0].id, humans = w.players.filter(p => !p.bot);
  // tag alone: a bot is it first, so you start by running
  w.hide = kind === 'splash' ? new Splash(w, home) : kind === 'tag' ? new Tag(w, home, humans.length > 1 ? null : (w.players.find(p => p.hsBotP) || {}).id) : new HideSeek(w, home, humans.length > 1 ? null : me);
}
function hsStop() {
  const w = App.world; if (!w) return; const kind = w.hide && w.hide.kind, tag = kind === 'tag'; w.hide = null;
  for (const p of [...w.players]) if (p.hsBotP) { w.removePlayer(p.id); App.roster = App.roster.filter(r => r.id !== p.id); }
  toast(kind === 'splash' ? '💦 ' + t('spOver') : tag ? '😈 ' + t('tgOver') : '🙈 ' + t('hsOver'), 2200);
}
function hsHud(w) {
  let el = $('#hsBar'); if (!el) { el = document.createElement('div'); el.id = 'hsBar'; el.style.cssText = 'position:fixed;left:50%;top:calc(max(12px,env(safe-area-inset-top)) + 58px);transform:translateX(-50%);z-index:7;pointer-events:none;background:rgba(18,24,38,.7);backdrop-filter:blur(6px);border-radius:16px;padding:7px 16px;color:#fff;font:900 15px system-ui;text-align:center;box-shadow:0 6px 18px rgba(0,0,0,.25)'; document.body.appendChild(el); }
  let bl = $('#hsBlind'); if (!bl) { bl = document.createElement('div'); bl.id = 'hsBlind'; bl.style.cssText = 'position:fixed;inset:0;z-index:5;pointer-events:none;background:radial-gradient(circle,rgba(10,12,22,.9),rgba(10,12,22,.98));display:flex;align-items:center;justify-content:center;flex-direction:column;color:#fff;font:900 22px system-ui;text-align:center;gap:10px'; document.body.appendChild(bl); }
  const H = w && w.hide, on = !!(H && (App.screen === 'game' || App.screen === 'pause') && !App.shot); el.hidden = !on;
  const L = App.locals[0], me = L ? L.id : 1, seek = on && H.isSeeker(me);
  const tag = on && H.kind === 'tag', spl = on && H.kind === 'splash';
  bl.hidden = !(on && seek && H.phase === 'hide' && !tag && !spl);
  if (!on) return;
  const tm = Math.max(0, Math.ceil(H.t)), clock = Math.floor(tm / 60) + ':' + String(tm % 60).padStart(2, '0'), left = w.players.filter(p => !H.isSeeker(p.id)).length;
  const nm = id => { const r = App.roster.find(q => q.id === id); return r ? r.name || t('player', { n: r.slot + 1 }) : '?'; }, itId = [...H.seekers][0];
  const sc = H.score || {}, lead = Object.entries(sc).sort((a, b) => b[1] - a[1])[0];
  const txt = spl ? (H.phase === 'hide' ? '💦 ' + t('spReady') + ' · ' + tm : H.phase === 'seek' ? '💦 ' + t('spScore', { n: sc[me] | 0 }) + (lead && lead[1] > 0 ? ' · 🏆 ' + nm(+lead[0]) + ' ' + lead[1] : '') + ' · ' + clock : '🏆 ' + t('spWin', { name: nm(H.winner), n: sc[H.winner] | 0 })) : tag ? (H.phase === 'hide' ? (seek ? '😈 ' + t('tgReady') : '🏃 ' + t('tgRunAway')) + ' · ' + tm : H.phase === 'seek' ? (seek ? (H.back > 0 ? '💫 ' : '😈 ') + t('tgYouIt') : '🏃 ' + t('tgIs', { name: nm(itId) })) + ' · ' + clock : '🏆 ' + t('tgWin', { name: nm(H.winner) })) : H.phase === 'hide' ? (seek ? '🙈 ' + t('hsCount') : '🏃 ' + t('hsHide')) + ' · ' + clock : H.phase === 'seek' ? (seek ? '👀 ' + t('hsSeek', { n: left }) : '🤫 ' + t('hsStay', { n: left })) + ' · ' + clock : (H.won ? '👀 ' + t('hsSeekWin') : '🏆 ' + t('hsHideWin'));
  if (el._h !== txt) { el._h = txt; el.textContent = txt; }
  if (!bl.hidden) { const bt = `<div style="font-size:64px">🙈</div><div>${esc(t('hsBlind'))}</div><div style="font-size:52px">${tm}</div>`; if (bl._h !== bt) { bl._h = bt; bl.innerHTML = bt; } }
  // a seeker can't read the hiders' names through walls
  for (const p of w.players) { const v = w.views.get(p.id); if (v && v.label) v.label.visible = (tag || spl || !(seek && !H.isSeeker(p.id))) && v.showName !== false; }
}
function resume() { App.screen = 'game'; App.paused = false; hideUI(); if (App.locals.some(l => l.dev === 'km' || l.dev === 'any') && !touch.on) requestLock(); }
function finaleScreen() {
  App.screen = 'finale'; exitLock();
  panel(`<h1 class="logo" style="font-size:56px">🎉</h1><h2 style="text-align:center">${esc(t('finale'))}</h2><p class="tag">${esc(t('thanks'))} — ${esc(t('credits'))}</p>
    ${App.mode !== 'client' ? (SOON ? '' : btn('bWorldF', '🌍 ' + esc(t('openWorld')), 'primary', 'data-focus')) + btn('bLevels', '🗺️ ' + esc(t('chooseLevel')), SOON ? 'primary' : '', SOON ? 'data-focus' : '') : ''}${btn('bMenu', esc(t('menu')))}`);
  on('#bWorldF', () => startWorld({ station: App.fromWorld }));
  on('#bLevels', () => levelsScreen(App.mode === 'host' ? 'host' : App.mode === 'local' ? 'local' : 'solo'));
  on('#bMenu', () => { if (App.mode === 'host') broadcast({ t: 'menu' }); goMenu(); });
}

/* ---------------- keyboard + gamepad menu navigation ---------------- */
function onKey(e) {
  if ((cine && cine.active) || App.screen === 'credits') { if (['Escape', 'Enter', 'Space', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); skipCine(); if (App.screen === 'game') grabMouse(); } return; }
  if (App.chatting && !$('#chatq').hidden) { const d = /^(?:Digit|Numpad)([1-8])$/.exec(e.code); if (d) { e.preventDefault(); closeChat(); sendQuick(d[1] - 1); } else if (['Escape', 'Enter', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); closeChat(); } return; }
  if (App.chatting) return;
  if (App.screen === 'title') { if (!e.repeat && !['F5', 'F11', 'F12', 'Tab', 'AltLeft', 'AltRight', 'ControlLeft', 'ControlRight', 'MetaLeft'].includes(e.code)) { e.preventDefault(); leaveTitle(); return; } }
  else if (App.screen !== 'game' && !ui.hidden && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS'].includes(e.code) && !['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) { e.preventDefault(); moveFocus(e.code === 'ArrowUp' || e.code === 'KeyW' ? [0, -1] : e.code === 'ArrowDown' || e.code === 'KeyS' ? [0, 1] : e.code === 'ArrowLeft' ? [-1, 0] : [1, 0]); return; }
  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && App.screen === 'game' && App.locals.length === 1) { e.preventDefault(); openChat(); return; }
  if (e.code === 'Escape') {
    if (App.screen === 'game') { openPause(); e.preventDefault(); }
    else if (App.screen === 'pause') { resume(); e.preventDefault(); }
    else { const b = ui.querySelector('#bBack'); if (b && e.target.tagName !== 'INPUT') b.click(); }
  }
  if (e.code === 'F11' && window.pkDesktop) { e.preventDefault(); window.pkDesktop.toggleFullscreen(); }
}
let navRep = 0;
function focusables() { return [...ui.querySelectorAll('button:not([disabled]), select, input, .lv:not(.locked)')].filter(el => el.offsetParent !== null); }
function moveFocus(d) { const f = focusables(); if (!f.length) return; const a = document.activeElement; if (a && a.type === 'range' && d[0]) { a.value = +a.value + d[0] * (+a.step || 1) * 2; a.dispatchEvent(new Event('input')); a.dispatchEvent(new Event('change')); return; } let n = spatial(f, a, d[0], d[1]); if (!n && d[1]) { const i = f.indexOf(a); n = f[(i + d[1] + f.length) % f.length]; } if (n) { n.focus(); n.scrollIntoView({ block: 'nearest' }); } }
function menuNav(dt) {
  const edges = padAnyEdge();
  for (const [pi, b] of edges) {
    audioInit();
    if ((cine && cine.active) || App.screen === 'credits') { if (b === 0 || b === 1 || b === 9) skipCine(); continue; }
    if (App.screen === 'game') { if (b === 9) openPause(); if (b === 8) { if (App.roster.some(r => r.mate)) App.swapReq = true; else App.guideToggle = true; } continue; }
    if (App.screen === 'llobby') {
      if (b === 0 && !App.roster.some(r => r.dev === 'gp' + pi)) { localJoinPad(pi); continue; }
      if (b === 1 && App.roster.some(r => r.dev === 'gp' + pi)) { App.roster = App.roster.filter(r => r.dev !== 'gp' + pi); localLobby(true); continue; }
      if (b === 9) { const g = ui.querySelector('#bGoT'); if (g) g.click(); else levelsScreen('local'); continue; }
    }
    if (App.screen === 'pause' && b === 9) { resume(); continue; }
    if (App.screen === 'title') { leaveTitle(); continue; }
    if (b === 12) moveFocus([0, -1]); else if (b === 13) moveFocus([0, 1]); else if (b === 14) moveFocus([-1, 0]); else if (b === 15) moveFocus([1, 0]);
    else if (b === 0) { const a = document.activeElement; if (a && ui.contains(a)) a.click(); else moveFocus([0, 1]); }
    else if (b === 1) { const bk = ui.querySelector('#bBack') || (App.screen === 'pause' ? ui.querySelector('#bRes') : null); if (bk) bk.click(); }
  }
  // left stick navigation with repeat
  navRep -= dt;
  if (App.screen !== 'game' && navRep <= 0) for (const p of pads()) { const y = p.axes[1] || 0, x = p.axes[0] || 0; if (Math.abs(y) > 0.6 || Math.abs(x) > 0.6) { moveFocus(Math.abs(y) > Math.abs(x) ? [0, Math.sign(y)] : [Math.sign(x), 0]); navRep = 0.22; break; } }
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
// the picture on a level's card in the menu (made once by .github/store/cards.py): [camera, looking at, field of view, where the hero stands]
const CARD = { home: [[-20.4, 18.2, -6.2], [2, 8.2, 25], 66, [-12.6, 10, -1.4]], house: [[6.6, 6.4, 0.9], [-2.6, 1.7, 13], 68, [0, 0.1, 3.4]], drop: [[-44, 24, 56], [0, 2, 17], 56, [-10, 0.1, 21]], toys: [[6, 31, -36], [-1, 6, 6], 54, [-2, 0.1, -2]], train: [[15, 13, 24], [-1, 1, 62], 60, [0, 5.6, 37]] };
const CARDLOOK = [{ c: '#f2a33a', eyes: 'lash', build: 'mid', skin: '#f0c3a2', hair: 'pony', hairc: '#b4532a', fit: 'overalls', pantc: '#3d5a8c' }, { c: '#18a7a0', build: 'tall', skin: '#8a5433', hair: 'afro', hairc: '#1d1a1c', acc: 'glasses', fit: 'hoodie', pants: 'jogger', pantc: '#3b3b46' }, { c: '#d8432f', build: 'big', skin: '#e3a77c', hair: 'curly', hairc: '#3a2418', acc: 'beard', fit: 'stripes', pantc: '#2f4468' }, { c: '#ffd21f', eyes: 'lash', build: 'short', skin: '#e6b088', hair: 'braids', hairc: '#6b3a1c', fit: 'raincoat', pants: 'tights', pantc: '#2b2b33', shoe: '#d8432f' }, { c: '#4f7fe0', build: 'mid', skin: '#eab58a', hair: 'messy', hairc: '#6b3f22', fit: 'none', pants: 'shorts', pantc: '#c98a4e' }, { c: '#e85a8a', eyes: 'lash', build: 'slim', skin: '#c08050', hair: 'long', hairc: '#1d1a1c', fit: 'jacket', pantc: '#24314f' }, { c: '#3f9f5f', build: 'round', skin: '#e6b088', hair: 'short', hairc: '#a5a39e', acc: 'beard', fit: 'sweater', pantc: '#3d5a8c' }, { c: '#8a5fd0', eyes: 'lash', build: 'tall', skin: '#8a5433', hair: 'bob', hairc: '#1d1a1c', fit: 'sport', pants: 'jogger', pantc: '#2b2b33' }, { c: '#e8742c', build: 'strong', skin: '#d99c6c', hair: 'buzz', hairc: '#1d1a1c', fit: 'backpack', pantc: '#5d6b45' }].map(q => Object.assign({ k: 'human', head: 'real', stuff: 'soft', gait: 'normal', fs: 'oval', hat: 'none', eyes: 'round', acc: 'none', pants: 'jeans', shoek: 'sneaker', shoe: '#f1ece2', iris: '#5a3a22' }, q));
function card(id) {
  const n = LEVELS.findIndex(L => L.id === id); if (n < 0) return false; App.shot = true; App.freeze = true; App.mode = 'solo'; App.roster = [Object.assign(me(), { look: normLook(CARDLOOK[n % CARDLOOK.length]) })]; App.faces = {}; startLevel(n, { intro: false }); exitLock();
  const w = App.world, p = w.players[0], c = w.checkpoints[0], C = CARD[id]; if (w.trainState) { w.trainState.s = 432; w.trainState.v = 21; } if (C) p.teleport(C[3][0], C[3][1] + 0.7, C[3][2]); $('#title').classList.remove('show'); $('#chip').hidden = true; showTouch(false); $('#toast').hidden = true; hideUI(); for (let i = 0; i < 70; i++) w.step();
  App.camOverride = Object.assign(cardCam(id, w), { span: C ? 60 : 46 });
  for (let i = 0; i < 3; i++) window.__pk.renderNow(1 / 60); return true;
}
// the same place without the hero, for the big picture at the end of the level before (he is about to jump into it himself)
function cardBare() { for (const v of App.world.views.values()) v.root.visible = v.limbs.visible = false; for (let i = 0; i < 3; i++) window.__pk.renderNow(1 / 60); return true; }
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
      const { w, ps } = shotSetup(4, BOTS);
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
      const { w, ps } = shotSetup(5, BOTS);
      ps[0].teleport(-4.6, 1.6, -2.6); ps[1].teleport(-1.6, 0.9, -0.2); ps[2].teleport(1.2, 0.9, -1.0); ps[3].teleport(0.0, 0.9, 1.4);
      hold(ps, 30, w); [1, 2, 3].forEach(i => face(ps[i], 1.5, -9));
      ps[1].input.emote = 2; ps[2].input.emote = 3; hold(ps, 3, w); ps[1].input.emote = 0; ps[2].input.emote = 0;
      let k = 0; while (k++ < 240) { w.step(); const v = ps[0].vel.y; if (ps[0].cur.p.y > 3.2 && v < 1 && v > -1.5) break; }
      ps[3].startFlop(3); hold(ps, 24, w);
      const v0 = w.views.get(ps[0].id); if (v0) v0.say(t('wheeTxt0'), 5); const v2 = w.views.get(ps[2].id); if (v2) v2.say('😂', 5);
      App.camOverride = { p: [2.6, 3.0, -9.8], t: [-1.2, 1.9, 0.2], fov: 56, span: 22 };
    } else if (name === 'storm') {
      const { w, ps } = shotSetup(3, BOTS);
      ps[0].teleport(0.4, 0.9, 24); ps[1].teleport(-2.2, 0.9, 21.5); ps[2].teleport(2.6, 0.9, 20.6); ps[3].teleport(-0.8, 0.9, 18.4);
      hold(ps, 40, w); ps.forEach((p, i) => face(p, 2 + i, 6)); ps[0].startFlop(3);
      w.villain.position.set(-2, 15, 33); hold(ps, 20, w);
      strikeFx({ x: 0.6, y: 0, z: 25 }); ringWarn({ x: -3.6, y: 0, z: 17.6 }, 3); gfx.lightning = 0.7;
      w.views.get(ps[1].id).say('AAAAA!', 5); w.views.get(ps[2].id).say(t('shout4'), 5);
      App.camOverride = { p: [4.8, 2.4, 14.6], t: [-0.6, 2.4, 23], fov: 58, span: 26 };
    } else if (name === 'chase') {
      const { w, ps } = shotSetup(LEVELS.findIndex(L => L.id === 'chase'), BOTS);
      ps[0].teleport(0.4, 0.9, 31); ps[1].teleport(-2.4, 0.9, 29.4); ps[2].teleport(2.5, 0.9, 28.6); ps[3].teleport(-0.6, 0.9, 27.2);
      const M = w.monsterObj; M.awake = true; M.s = 19.5; M.wait = 999; hold(ps, 40, w); ps.forEach((p, i) => face(p, (i - 1.5) * 2, 60)); ps[2].startFlop(3); hold(ps, 6, w); M.roarVis = 999; M.moved = true;
      w.views.get(ps[0].id).say('AAAAA!', 5); w.views.get(ps[1].id).say(t('roarTxt'), 5);
      App.camOverride = { p: [4.6, 3.4, 41], t: [-0.4, 2.0, 24.5], fov: 55, span: 26 };
    } else if (name === 'magnet') {
      const { w, ps } = shotSetup(LEVELS.findIndex(L => L.id === 'magnet'), BOTS);
      ps[1].teleport(-1.6, 8.6, 60.5); ps[0].teleport(1.6, 8.6, 67); ps[2].teleport(-1.2, 6.8, 55.2); ps[3].teleport(2.2, 6.8, 54.4);
      ps[0].input.use = true; ps[1].input.use = true; ps[2].input.use = true; hold(ps, 90, w); face(ps[3], 0, 70); ps[3].cheer = 5;
      w.views.get(ps[3].id).say('🧲!', 5);
      App.camOverride = { p: [-2.6, 9.9, 53.2], t: [0.6, 8.5, 66], fov: 58, span: 26 };
    } else if (name === 'ropes') {
      const { w, ps } = shotSetup(LEVELS.findIndex(L => L.id === 'ropes'), BOTS);
      ps[0].teleport(-0.4, 3.6, 36.4); ps[1].teleport(0.6, 1.0, 31.4); ps[2].teleport(-2.2, 0.9, 29.8); ps[3].teleport(2.4, 0.9, 28.6);
      ps[0].input.use = true; hold(ps, 3, w); ps[0].input.mz = 1; hold(ps, 24, w); ps[0].input.mz = 0; face(ps[2], 0, 40); face(ps[3], 0, 40); ps[2].cheer = 4; hold(ps, 4, w);
      w.views.get(ps[0].id).say('Wiii!', 5); w.views.get(ps[3].id).say('🪢', 5);
      App.camOverride = { p: [6.5, 4.2, 26], t: [-0.5, 3.4, 37], fov: 56, span: 26 };
    } else if (name === 'snow') {
      const { w, ps } = shotSetup(0, BOTS); w.wx = 'snow'; gfx.weather.set('snow', true);
      ps.forEach((p, i) => p.teleport(-2.6 + i * 1.7, 1.0, 6 + (i % 2) * 0.9)); hold(ps, 40, w); ps.forEach(p => face(p, 0.3, -4)); ps[1].cheer = 5; ps[3].input.emote = 2; hold(ps, 2, w); ps[3].input.emote = 0; hold(ps, 12, w);
      w.views.get(ps[0].id).say('❄️⛄', 5);
      App.camOverride = { p: [1.2, 2.4, -2.8], t: [-0.2, 1.1, 6.2], fov: 55, span: 24 };
    } else if (name === 'peak') {
      // Snowy Peak: one friend flies off the ski jump, the others cheer on the landing island
      const { w, ps } = shotSetup(LEVELS.findIndex(L => L.id === 'snow'), BOTS); const p = ps[0];
      [[-2.4, 177.5], [2.2, 178.0], [0.0, 180.5]].forEach(([x, z], i) => ps[i + 1].teleport(x, 3.4, z));
      p.teleport(0, 11.9, 131.6); hold(ps, 6, w); p.input.mz = 1;
      let k = 0; while (k++ < 900) { w.step(); if (p.cur.p.z > 166.6) break; }
      p.input.mz = 0; [1, 2, 3].forEach(i => { face(ps[i], 0, 160); ps[i].cheer = 5; }); hold(ps, 2, w);
      App.camOverride = { p: [3.2, 9.0, 153.5], t: [0, 4.0, 176], fov: 55, span: 34 };
    } else if (name === 'clocktower') {
      // Clock Tower: friends ride the turning brass gears up to the pendulum hall
      const { w, ps } = shotSetup(LEVELS.findIndex(L => L.id === 'clock'), BOTS);
      [[1.8, 2.7, 15.6], [-1.6, 3.7, 20.8], [1.4, 4.7, 26.0], [-1.0, 4.7, 32.0]].forEach((q, i) => ps[i].teleport(...q));
      hold(ps, 50, w); ps.forEach(p => face(p, 0, 40)); ps[3].cheer = 5; ps[0].input.jump = true; hold(ps, 6, w); ps[0].input.jump = false; hold(ps, 3, w);
      App.camOverride = { p: [9.5, 7.2, 3.5], t: [-0.5, 3.2, 24], fov: 58, span: 34 };
    } else if (name === 'skyroad') {
      const { w, ps } = shotSetup(0, BOTS); const RD = w.road; RD.open = true;
      const cps = w.checkpoints.filter(c => c && c.idx >= RD.cpStart).sort((a, b) => a.idx - b.idx), c0 = cps[0], G = RD.gate;
      let fx = G.x - c0.x, fz = G.z - c0.z; const fl = Math.hypot(fx, fz); fx /= fl; fz /= fl;
      ps.forEach((p, i) => p.teleport(c0.x + fx * (1.5 - i * 0.8) + fz * (i % 2 ? 1.2 : -1.2), c0.y + 1, c0.z + fz * (1.5 - i * 0.8) - fx * (i % 2 ? 1.2 : -1.2)));
      hold(ps, 40, w); ps.forEach(p => face(p, G.x, G.z)); ps[0].input.jump = true; hold(ps, 8, w); ps[0].input.jump = false; ps[2].cheer = 4; hold(ps, 4, w);
      w.views.get(ps[1].id).say(t('roadOpen'), 5);
      App.camOverride = { p: [c0.x - fx * 9 + fz * 6, c0.y + 7, c0.z - fz * 9 - fx * 6], t: [c0.x + fx * 26, c0.y + 1, c0.z + fz * 26], fov: 58, span: 40 };
    } else if (name === 'wild') {
      const { w, ps } = shotSetup(SURV_N, BOTS); $('#ow').hidden = true;
      const S = w.surv, T = w.T, sp0 = T.poi.spawn; S.instant = true; S.clock = 55;
      let best = null, bs = -1e9;
      for (let d = 60; d < 260; d += 10) for (let a = -1.2; a <= 1.2; a += 0.15) { const x = sp0.x + Math.sin(sp0.yaw + a) * d, z = sp0.z + Math.cos(sp0.yaw + a) * d, h = T.at(x, z); if (h < 4 || h > 22 || T.forest(x, z) > 0.05) continue; const sl = Math.abs(T.at(x + 3, z) - T.at(x - 3, z)) + Math.abs(T.at(x, z + 3) - T.at(x, z - 3)); let fr = 0; for (let k = 0; k < 8; k++) fr += T.forest(x + Math.cos(k) * 30, z + Math.sin(k) * 30); const sc = fr - sl * 2; if (sc > bs) { bs = sc; best = [x, z]; } }
      const [cx, cz] = best || [sp0.x, sp0.z]; let dir = Math.atan2(-cx, -cz);
      for (let k = 0; k < 12; k++) { const px = cx - Math.sin(dir) * 7, pz = cz - Math.cos(dir) * 7; if (!S.trees.some(t2 => Math.hypot(t2.x - px, t2.z - pz) < 10 || Math.hypot(t2.x - cx, t2.z - cz) < 7)) break; dir += 0.4; }
      const fx = Math.sin(dir), fz = Math.cos(dir), rx = fz, rz = -fx;
      const put = (p, f, r) => { const x = cx + fx * f + rx * r, z = cz + fz * f + rz * r; p.teleport(x, T.at(x, z) + 1.0, z); };
      put(ps[0], 2, -1.2); put(ps[1], 1, 0.8); put(ps[2], 3.5, 1.8); put(ps[3], 0, -2.6);
      for (let k = 0; k < 3; k++) { const x = cx + fx * (16 + k * 2.5) + rx * (6 - k * 3), z = cz + fz * (16 + k * 2.5) + rz * (6 - k * 3); S.animals.push({ id: S.aid++, type: 0, x, y: T.at(x, z), z, yaw: dir + 1.2 + k, dir: dir + 1.2, st: k === 1 ? 1 : 0, t: 99, hp: 2, fear: 0, buck: k === 0, dead: 0, deadT: 0 }); }
      hold(ps, 30, w); ps.forEach(p => face(p, cx + fx * 20, cz + fz * 20)); ps[1].cheer = 3; ps[3].input.gl = true; hold(ps, 12, w);
      const cpx = cx - fx * 7 + rx * 3, cpz = cz - fz * 7 + rz * 3;
      App.camOverride = { p: [cpx, T.at(cpx, cpz) + 2.4, cpz], t: [cx + fx * 30, T.at(cx, cz) + 4, cz + fz * 30], fov: 58, span: 32 };
    } else if (name === 'survival') {
      const { w, ps } = shotSetup(SURV_N, BOTS); $('#ow').hidden = true;
      const S = w.surv, T = w.T, sp0 = T.poi ? T.poi.spawn : { x: -96, z: -18, yaw: 0 }, G = 1.25, cx = sp0.x + Math.sin(sp0.yaw) * 16, cz = sp0.z + Math.cos(sp0.yaw) * 16, ix0 = Math.round(cx / G), iz0 = Math.round(cz / G); S.instant = true; S.clock = 146; S.night = 1;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        if (Math.abs(a) < 2 && Math.abs(b) < 2) continue; if (b === 2 && a === 1) continue;
        const x = (ix0 + a) * G, z = (iz0 + b) * G, base = S.groundAt(x, z, T.at(x, z) + 2) - 0.12, hgt = Math.abs(a) === 2 && Math.abs(b) === 2 ? 2 : 1;
        for (let k = 0; k < hgt; k++) S.addBlock(S.bid, (Math.abs(a) === 2 && Math.abs(b) === 2) || k === 1 ? 2 : 1, x, base + k * G + G / 2, z, ix0 + a, iz0 + b, base);
      }
      for (const [dx, dz] of [[-1.3, -1.2], [1.4, 1.3], [-3.6, 3.4]]) { const x = ix0 * G + dx, z = iz0 * G + dz; S.addBlock(S.bid, 3, x, S.groundAt(x, z, T.at(x, z) + 6), z); }
      { const x = ix0 * G - 0.4, z = iz0 * G - 0.2; S.addBlock(S.bid, 5, x, S.groundAt(x, z, T.at(x, z) + 6), z); }
      const C = [ix0 * G, iz0 * G], put = (p, dx, dz) => p.teleport(C[0] + dx, T.at(C[0] + dx, C[1] + dz) + 1.0, C[1] + dz);
      put(ps[0], 0.6, 1.0); put(ps[1], -0.9, 0.3); put(ps[2], 0.9, -0.5); put(ps[3], -0.3, -1.1);
      const zp = [[-2.6, 4.6, 0], [1.3, 3.4, 0], [3.8, 6.8, 1], [-5.8, 2.6, 0], [6.0, 1.4, 0], [0.2, 9.0, 0], [-3.4, 8.6, 1], [-5.2, -4.8, 0], [5.4, -5.6, 0]];
      for (const [dx, dz, run] of zp) { const x = C[0] + dx, z = C[1] + dz; S.addZombie(x, T.at(x, z) + 0.12, z, Math.atan2(-dx, -dz), !!run); }
      hold(ps, 30, w); ps.forEach(p => face(p, C[0] + 0.5, C[1] + 6)); ps[0].input.gl = true; ps[0].input.gr = true; ps[2].cheer = 3; hold(ps, 12, w);
      w.views.get(ps[0].id).say('🔥🧟', 5); w.views.get(ps[3].id).say(t('svNightTip').split('!')[0] + '!', 5);
      App.camOverride = { p: [C[0] + 4.8, T.at(C[0], C[1]) + 5.4, C[1] - 10.5], t: [C[0] - 0.4, T.at(C[0], C[1]) + 1.1, C[1] + 2.2], fov: 54, span: 26 };
    } else if (name === 'world' || name === 'drive') {
      const { w, ps } = shotSetup(WORLD_N, BOTS); $('#ow').hidden = true;
      if (name === 'world') {
        ps.forEach((p, i) => p.teleport(-15 + i * 1.6, 4.4, 34 + (i % 2)));
        hold(ps, 40, w); ps.forEach(p => face(p, -60, 120)); ps[1].cheer = 5;
        App.camOverride = { p: [70, 46, 235], t: [-20, 6, 10], fov: 56, span: 60 };
      } else {
        const car = w.vehicles[0], car2 = w.vehicles[5], boat = w.vehicles.find(v => v.kind === 'boat');
        const put = (v, x, z, yaw) => { const y = terrain().at(x, z) + 1.0; v.body.setTranslation({ x, y, z }, true); v.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true); v.body.setLinvel({ x: 0, y: 0, z: 0 }, true); };
        put(car, 96, 27.2, Math.PI / 2 - 0.12); put(car2, 82, 25.3, Math.PI / 2 - 0.1);
        w.enterSeat(ps[0], car); w.enterSeat(ps[1], car); w.enterSeat(ps[2], car2);
        ps[3].teleport(108, terrain().at(108, 34) + 1, 34); hold(ps, 30, w);
        ps[0].input.dy = 1; ps[2].input.dy = 1; hold(ps, 50, w); ps[0].input.dy = 0; ps[2].input.dy = 0;
        face(ps[3], 96, 27); ps[3].input.emote = 1; hold(ps, 3, w); ps[3].input.emote = 0; hold(ps, 8, w);
        const v1 = w.views.get(ps[1].id); if (v1) v1.say(t('vroom1'), 5);
        const c = car.body.translation(); App.camOverride = { p: [c.x + 9, c.y + 2.6, c.z + 7.5], t: [c.x - 1, c.y + 0.6, c.z - 0.5], fov: 55, span: 26 };
      }
    } else if (name === 'style' || name === 'poster' || name === 'box') {
      // style: the dressed-up heroes in a row; poster (9:16) and box (1:1): the Store's logo art, the heroes bunched up
      // low in the frame with one jumping for joy, and open sky above for the title
      App.shot = true; App.freeze = true; App.mode = 'menu'; hideUI();
      const w = App.world, ps = w.players, looks = [{ c: '#ff8a5b', hat: 'crown', eyes: 'happy', fit: 'cape' }, { c: '#4f9dff', hat: 'headphones', eyes: 'big', acc: 'shades', fit: 'suit' }, { c: '#ffd04d', hat: 'viking', eyes: 'angry', acc: 'beard', fit: 'overalls' }, { c: '#b57bff', hat: 'bunny', eyes: 'round', acc: 'glasses', fit: 'scarf', shoe: '#ff5f57' }];
      const spots = name === 'poster' ? [[-1.15, 1.7], [1.15, 1.6], [0.0, 2.0], [0.05, 0.2]] : name === 'box' ? [[-1.7, 1.3], [-0.55, 1.8], [0.65, 1.5], [1.75, 1.1]] : [0, 1, 2, 3].map(i => [-2.7 + i * 1.8, 1.0 + (i % 2) * 0.6]);
      const away = name === 'style' ? 6 : 12;
      for (const o of w.sync) if (o.body.isDynamic() && o.body.mass() < 30) o.body.setTranslation({ x: o.cur.p.x + away, y: o.cur.p.y, z: o.cur.p.z - away }, true);
      ps.forEach((p, i) => { if (p.flop > 0) p.getUp(); const vv = w.views.get(p.id); if (vv && vv.bubble) vv.bubble.userData.t = 99; Object.assign(p.input, { mx: 0, mz: 0, jump: false, gl: false, gr: false, flop: false, shout: false, emote: 0, pitch: 0 }); p.teleport(spots[i][0], 1.0, spots[i][1]); const v = w.views.get(p.id); v.setLook(looks[i]); });
      if (name === 'style') {
        hold(ps, 40, w); ps.forEach(p => face(p, 0.2, 9)); ps[0].cheer = 5; ps[2].input.emote = 2; hold(ps, 2, w); ps[2].input.emote = 0; hold(ps, 20, w);
        ps.forEach(p => { p.input.yaw = p.facing; }); App.locals = []; App.camOverride = { p: [0.3, 1.8, 7.6], t: [0, 1.25, 1.3], fov: 48, span: 12 };
      } else {
        const jumper = name === 'poster' ? 3 : 1;
        hold(ps, 40, w); ps.forEach(p => face(p, 0.2, 9)); ps.forEach((p, i) => { if (i !== jumper) p.cheer = 5; });
        hold(ps, 16, w); ps[jumper].body.setLinvel({ x: 0, y: name === 'poster' ? 7.5 : 6.5, z: 0 }, true); ps[jumper].cheer = 5; hold(ps, name === 'poster' ? 17 : 10, w);
        ps.forEach(p => { p.input.yaw = p.facing; }); App.locals = [];
        App.camOverride = name === 'poster' ? { p: [0.1, 1.2, 9.4], t: [0.05, 2.65, 1.2], fov: 50, span: 12 } : { p: [0.2, 1.1, 7.4], t: [0.05, 2.3, 1.3], fov: 50, span: 12 };
      }
    } else return false;
    $('#toast').hidden = true; $('#done').hidden = true;
    for (const p of App.world.players) { const v = App.world.views.get(p.id); if (v) v.yaw = p.flop > 0 ? p.flopYaw : p.facing; }
    for (let i = 0; i < 3; i++) window.__pk.renderNow(1 / 60);
    return true;
  } catch (e) { console.error('shot failed', name, e); return false; }
}

/* ---------------- test & screenshot hooks ---------------- */
window.__pk = { swap: () => swapMate(App.locals[0]),
  App, gfx: () => gfx, world: () => App.world, cine: () => cine, startLevel: (n, mode = 'solo', o = {}) => { App.mode = mode; if (!App.roster.length || mode === 'solo') App.roster = [me()]; startLevel(n, Object.assign({ intro: false }, o)); },
  photoUI: () => photoUI, wipe, path, playPrologue, playAfter, skipCine, voice, customScreen, custom: t => customScreen(t), levelsScreen, onlineScreen, quickMatch, roomsScreen, sendChat, openChat, profile, setFace,
  hsStart: k => hsStart(k), hsStop: () => hsStop(),
  vc, voiceScreen, set: settings, startParty, partyGo, get pt() { return App.pt; }, set pt(v) { App.pt = v; }, ui: () => [partyUI, modeUI], partyScreen: () => partyScreen(menuScreen),
  addBot: (color, hat) => { const w = App.world, id = 50 + w.players.length, slot = w.players.length; App.roster.push({ id, name: 'Bot', color, hat, slot, kind: 'bot' }); const p = w.addPlayer(slot, { id, name: 'Bot', color, hat }); return p; },
  input: (id, inp) => { const p = App.world.players.find(q => q.id === id); Object.assign(p.input, inp); const L = App.locals.find(l => l.id === id); if (L) { L.input = Object.assign({}, p.input); if (inp.yaw != null) L.yaw = inp.yaw; if (inp.pitch != null) L.pitch = inp.pitch; } },
  step: (n = 1) => { for (let i = 0; i < n; i++) { applyInputs(); App.world.step(); } },
  // everything of a frame but the drawing (every so many frames)
  live: (n = 1, every = 1) => { const dt = 1 / 60; for (let i = 0; i < n; i++) { const w = App.world; applyInputs(); w.step(); App.levelTime += dt; if (i % every) continue; const d = dt * every; w.render(1, d); sceneTick(d); if (cine.active) cine.update(d); updateCameras(d); { const R = views(); App.locals.forEach((L, k) => { const q = R[k]; L.rect = q && q.camera === L.cam ? [q.x, q.y, q.w, q.h] : [0, 0, 1, 1]; }); } if (gunUI) gunUI.tick(d, w, App.locals, true); if (lifeUI) lifeUI.tick(d, w, App.locals, true); if (sagaUI && w.saga) { sagaUI.tick(d, App.locals, App.screen === 'game'); if (booth) booth.tick(4); } if (partyUI) partyUI.tick(d, w, App.locals[0], App.screen === 'game'); updateWorldHud(d); endFrame(); } }, ui: () => ({ sagaUI, gunUI, lifeUI, partyUI, cine, booth }),
  netStep: (n = 1) => { for (let i = 0; i < n; i++) { applyInputs(); App.world.step(); App.stepN++; if (App.stepN % 2 === 0) sendSnapshot(); } },
  player: (id = 1) => App.world.players.find(q => q.id === id),
  card, cardBare, cam: (yaw, pitch, dist) => { const L = App.locals[0]; if (L) { if (yaw != null) L.yaw = yaw; if (pitch != null) L.pitch = pitch; if (dist != null) { L.dist = dist; L.cd = dist; } } },
  setQuality: q => { settings.quality = q; applyQuality(); }, autoQ: q => setAutoQ(q), warm: () => ({ until: warm.until, frames: warm.frames, waiting: warm.then.length }),
  freeze: on => { App.freeze = on; },
  tick: (dt = 1 / 60) => { const f = App.freeze; App.freeze = false; tick(performance.now(), dt, true); App.freeze = f; }, pace: () => ({ hz: pace.hz, div: pace.div, R: pace.R }),
  renderNow: (dt = 1 / 60) => { const w = App.world; if (App.mode === 'client') w.renderClient(performance.now() / 1000, dt); else w.render(1, dt); updateCameras(dt); if (booth && App.screen === 'custom') booth.tick(); gfx.fx.update(dt); gfx.render(views(), performance.now() / 1000); },
  events: [],
  hostRoom, joinRoom, goMenu, openPause, levelDone, LEVELS, t, shot, startWorld, enterStation, mySeat, WORLD_N, progress, saveWorldPos, terrain, DAILY_N, ENDLESS_N, dayNum, dailyNo, menuScreen
};

document.addEventListener('visibilitychange', () => { if (document.hidden) { svSave(); audioSuspend(true); } else audioSuspend(false); });
boot();
