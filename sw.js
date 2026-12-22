// Network-first service worker: always fresh when online, still playable offline.
// Several apps share this origin, so only Paytak's own caches are ever touched.
const CACHE = 'paytak-12.0.0';
const CORE = ['./', 'index.html', 'lang.js', 'lang2.js', 'lang3.js', 'lang4.js', 'lang5.js', 'lang6.js', 'lang7.js', 'lang8.js', 'lang9.js', 'lang10.js', 'lang11.js', 'lang12.js', 'lang13.js', 'lang14.js', 'main.js', 'story.js', 'custom.js', 'openworld.js', 'survival.js', 'weather.js', 'skyroad.js', 'wildmap.js', 'wilds.js', 'nature.js', 'fauna.js', 'islandmap.js', 'vehicle.js', 'gfx.js', 'world.js', 'levels.js', 'levels2.js', 'puzzles.js', 'input.js', 'audio.js', 'net.js', 'hideseek.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
  'vendor/three.module.min.js', 'vendor/rapier.mjs', 'vendor/addons/geometries/RoundedBoxGeometry.js', 'vendor/addons/postprocessing/EffectComposer.js', 'vendor/addons/postprocessing/RenderPass.js', 'vendor/addons/postprocessing/UnrealBloomPass.js', 'vendor/addons/postprocessing/OutputPass.js', 'vendor/addons/postprocessing/GTAOPass.js', 'vendor/addons/postprocessing/Pass.js', 'vendor/addons/postprocessing/MaskPass.js', 'vendor/addons/postprocessing/ShaderPass.js', 'vendor/addons/shaders/CopyShader.js', 'vendor/addons/shaders/LuminosityHighPassShader.js', 'vendor/addons/shaders/OutputShader.js', 'vendor/addons/shaders/GTAOShader.js', 'vendor/addons/shaders/PoissonDenoiseShader.js', 'vendor/addons/environments/RoomEnvironment.js', 'vendor/addons/math/SimplexNoise.js', 'vendor/addons/utils/BufferGeometryUtils.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('paytak-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin || u.pathname.includes('/store/')) return;
  // always ask the server first (a cheap revalidation), so a new version never mixes with stale modules from the browser cache
  e.respondWith(fetch(r.mode === 'navigate' ? r : new Request(r, { cache: 'no-cache' })).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
});
