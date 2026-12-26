// The photo page: choose a picture or take one, the game finds the face in it and makes a head of it. When there is no face to be found you can line it
// up by hand. The photo never leaves the device except to the players in your own online room.
import { findFace, headOfPoints, finder, rest } from './facefind.js';
import { TRI } from './facedata.js';
const S = 448, OUT = 128, EYE_V = 0.6, MOUTH_V = 0.3; // guide lines, measured from the bottom (match gfx.js photo mapping)
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// o: { t, ic, initial, onPreview(face, info), onSave(face, info), onClose(face) }
export function openFaceEditor(o) {
  const t = o.t, ic = o.ic || (() => ''), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const host = document.createElement('div'); host.id = 'faceEd';
  host.innerHTML = `<div class="panel"><h2>${esc(t('faceTitle'))}</h2>
    <div class="fstage"><canvas width="${S}" height="${S}" id="feC"></canvas><video id="feV" playsinline muted hidden></video><canvas width="${S}" height="${S}" id="feG"></canvas><div class="fwait" id="feWait" hidden><i></i><b></b></div></div>
    <div class="small" id="feMsg"></div>
    <div class="row"><button class="btn" id="fePick">${ic('picture')}${esc(t('facePick'))}</button><button class="btn" id="feCam">${ic('cam')}${esc(t('faceCam'))}</button></div>
    <button class="btn blue" id="feSnap" hidden>${esc(t('faceSnap'))}</button>
    <div class="field" id="feLightRow" hidden>${esc(t('faceLight'))}<input type="range" id="feLight" min="0.6" max="1.6" step="0.02" value="1"></div>
    <div class="field" id="feZoomRow" hidden>${esc(t('faceZoom'))}<input type="range" id="feZoom" min="0.5" max="3" step="0.01" value="1"></div>
    <button class="btn primary" id="feUse" disabled>${esc(t('faceUse'))}</button>
    <button class="btn" id="feHand" hidden>${esc(t('faceHand'))}</button>
    <div class="row">${o.initial ? `<button class="btn" id="feDel">${esc(t('faceRemove'))}</button>` : ''}<button class="btn" id="bBack">${esc(t('back'))}</button></div>
    <div class="small">${esc(t('facePrivacy'))}</div>
    <input type="file" id="feFile" accept="image/*" hidden></div>`;
  document.body.appendChild(host);
  const $ = s => host.querySelector(s), cv = $('#feC'), g = cv.getContext('2d'), gv = $('#feG'), gg = gv.getContext('2d'), video = $('#feV');
  let img = null, scale = 1, ox = 0, oy = 0, base = 1, stream = null, raf = 0, prevT = 0, closed = false, mode = 'start', cut = null, pts = null, res = null, anim = 0, turn = 0;
  const msg = (s, bad) => { const m = $('#feMsg'); m.textContent = s; m.classList.toggle('bad', !!bad); }, wait = s => { $('#feWait').hidden = !s; if (s) $('#feWait b').textContent = s; }, show = (id, on) => { $(id).hidden = !on; };
  function setMode(m) { mode = m; show('#feLightRow', m === 'found'); show('#feZoomRow', m === 'hand'); show('#feHand', m === 'none'); $('#feUse').disabled = !(m === 'found' || m === 'hand'); if (m !== 'found') { cancelAnimationFrame(anim); } if (m === 'start' || m === 'none') { gg.clearRect(0, 0, S, S); if (m === 'start') outline(); } if (m === 'hand') guides(); }
  // an empty page shows a face to aim for
  function outline() { g.fillStyle = '#141a30'; g.fillRect(0, 0, S, S); const x = S / 2, y = S * 0.48; g.strokeStyle = 'rgba(160,190,255,.55)'; g.lineWidth = 3; g.setLineDash([12, 9]); g.beginPath(); g.ellipse(x, y, S * 0.24, S * 0.32, 0, 0, 7); g.stroke(); g.setLineDash([]); g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * S * 0.095, y - S * 0.03, S * 0.036, S * 0.020, 0, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(x, y - S * 0.01); g.lineTo(x - S * 0.018, y + S * 0.075); g.lineTo(x + S * 0.016, y + S * 0.078); g.stroke(); g.beginPath(); g.ellipse(x, y + S * 0.145, S * 0.07, S * 0.022, 0, 0.1, Math.PI - 0.1); g.stroke(); }
  // lining up by hand: oval, eye line, mouth line
  function guides() {
    gg.clearRect(0, 0, S, S); gg.fillStyle = 'rgba(10,16,34,.55)'; gg.beginPath(); gg.rect(0, 0, S, S); gg.ellipse(S / 2, S / 2, S * 0.45, S * 0.5, 0, 0, Math.PI * 2, true); gg.fill('evenodd');
    gg.strokeStyle = 'rgba(255,255,255,.95)'; gg.lineWidth = 4; gg.setLineDash([16, 11]); gg.beginPath(); gg.ellipse(S / 2, S / 2, S * 0.45, S * 0.5 - 3, 0, 0, Math.PI * 2); gg.stroke(); gg.setLineDash([9, 9]); gg.lineWidth = 3; gg.strokeStyle = 'rgba(255,230,120,.95)'; const ey = S * (1 - EYE_V), my = S * (1 - MOUTH_V);
    gg.beginPath(); gg.moveTo(S * 0.18, ey); gg.lineTo(S * 0.82, ey); gg.stroke(); gg.beginPath(); gg.moveTo(S * 0.34, my); gg.lineTo(S * 0.66, my); gg.stroke(); gg.setLineDash([]);
  }
  function draw() { g.fillStyle = '#141a30'; g.fillRect(0, 0, S, S); if (img) { const w = img.width * base * scale, h = img.height * base * scale; g.drawImage(img, S / 2 - w / 2 + ox, S / 2 - h / 2 + oy, w, h); } }
  /* ---------- the game finds the face ---------- */
  // look at the whole picture first, then closer at parts of it: people in big photos can be small
  async function seek(im) {
    const W = im.width, H = im.height, views = [[0, 0, W, H], [W * 0.2, 0, W * 0.6, H * 0.6], [0, 0, W * 0.6, H * 0.6], [W * 0.4, 0, W * 0.6, H * 0.6], [W * 0.3, H * 0.05, W * 0.4, H * 0.4], [W * 0.15, H * 0.3, W * 0.7, H * 0.7]];
    for (const [x, y, w, h] of views) { const k = Math.min(1.6, 900 / Math.max(w, h)), c = canvasOf(w * k, h * k); c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, c.width, c.height); const L = await findFace(c); if (closed) return null; if (!L) continue; const P = new Float32Array(L.length); for (let i = 0; i < L.length; i += 3) { P[i] = x + L[i] / k; P[i + 1] = y + L[i + 1] / k; P[i + 2] = L[i + 2] / k; } return P; }
    return null;
  }
  async function auto(im) {
    img = im; const my = ++turn; scale = 1; ox = oy = 0; base = Math.min(S / im.width, S / im.height); draw(); setMode('seek'); msg(''); wait(t('faceSeek')); await new Promise(f => setTimeout(f, 40));
    let L = null, broke = false; try { L = await seek(im); } catch (e) { broke = true; } if (closed || my !== turn) return; wait(''); if (!L) { setMode('none'); msg(t('faceNone'), true); if (broke) byHand(); return; }
    // cut out the head, sharp enough
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < L.length; i += 3) { x0 = Math.min(x0, L[i]); x1 = Math.max(x1, L[i]); y0 = Math.min(y0, L[i + 1]); y1 = Math.max(y1, L[i + 1]); } const s = Math.max(x1 - x0, y1 - y0) * 1.95, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - (y1 - y0) * 0.10, k = Math.min(1100 / s, Math.max(1, 520 / s)); cut = canvasOf(s * k, s * k); const cg = cut.getContext('2d', { willReadFrequently: true }); cg.imageSmoothingQuality = 'high'; cg.drawImage(im, (s / 2 - cx) * k, (s / 2 - cy) * k, im.width * k, im.height * k);
    pts = new Float32Array(L.length); for (let i = 0; i < L.length; i += 3) { pts[i] = (L[i] - cx + s / 2) * k; pts[i + 1] = (L[i + 1] - cy + s / 2) * k; pts[i + 2] = L[i + 2] * k; } $('#feLight').value = 1; setMode('found'); g.fillStyle = '#141a30'; g.fillRect(0, 0, S, S); g.imageSmoothingQuality = 'high'; g.drawImage(cut, 0, 0, S, S); msg(t('faceOk')); make(); net();
  }
  function make() { res = headOfPoints(cut, pts, { light: +$('#feLight').value }); const info = { skin: res.skin, hair: res.hair, style: res.style }; if (o.onPreview) o.onPreview(res.pic + '#' + res.shape, info); }
  // a net runs over the face where the game measures it
  function net() { const q = S / cut.width, t0 = performance.now(), E = []; for (let i = 0; i < TRI.length; i += 3) { const a = TRI[i], b = TRI[i + 1], c = TRI[i + 2]; if (a < b) E.push(a, b); if (b < c) E.push(b, c); if (c < a) E.push(c, a); } let top = 1e9, bot = 0; for (let i = 1; i < pts.length; i += 3) { top = Math.min(top, pts[i] * q); bot = Math.max(bot, pts[i] * q); }
    const step = () => { if (closed || mode !== 'found') return; const s = (performance.now() - t0) / 1000, line = top + (bot - top) * Math.min(1, s / 0.9), fade = 1 - Math.min(1, Math.max(0, (s - 1.0) / 0.8)); gg.clearRect(0, 0, S, S); gg.lineWidth = 1; gg.strokeStyle = `rgba(120,230,255,${0.12 + 0.55 * fade})`; gg.beginPath(); for (let i = 0; i < E.length; i += 2) { const a = E[i] * 3, b = E[i + 1] * 3, ya = pts[a + 1] * q, yb = pts[b + 1] * q; if (ya > line || yb > line) continue; gg.moveTo(pts[a] * q, ya); gg.lineTo(pts[b] * q, yb); } gg.stroke(); if (s < 0.9) { const G = gg.createLinearGradient(0, line - 40, 0, line); G.addColorStop(0, 'rgba(120,230,255,0)'); G.addColorStop(1, 'rgba(160,240,255,.55)'); gg.fillStyle = G; gg.fillRect(0, line - 40, S, 40); } if (s < 1.9) anim = requestAnimationFrame(step); }; cancelAnimationFrame(anim); step(); }
  let lt = 0; $('#feLight').addEventListener('input', () => { if (mode !== 'found') return; clearTimeout(lt); lt = setTimeout(make, 90); });
  /* ---------- by hand ---------- */
  function byHand() { if (!img) return; base = Math.max(S / img.width, S / img.height); scale = 1; ox = oy = 0; $('#feZoom').value = 1; setMode('hand'); msg(t('faceHint')); draw(); preview(true); }
  $('#feHand').addEventListener('click', byHand);
  function out(size = OUT) { const c = canvasOf(size, size), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, S, S, 0, 0, size, size); return c.toDataURL('image/jpeg', 0.84); }
  function preview(now) { if (mode !== 'hand' || !img || !o.onPreview) return; const tm = performance.now(); if (!now && tm - prevT < 250) return; prevT = tm; o.onPreview(out(128)); }
  let drag = null;
  gv.addEventListener('pointerdown', e => { if (!img || mode !== 'hand') return; drag = { x: e.clientX, y: e.clientY, ox, oy }; gv.setPointerCapture(e.pointerId); });
  gv.addEventListener('pointermove', e => { if (!drag) return; const k = S / gv.getBoundingClientRect().width; ox = drag.ox + (e.clientX - drag.x) * k; oy = drag.oy + (e.clientY - drag.y) * k; draw(); preview(); });
  const up = () => { if (drag) { drag = null; preview(true); } }; gv.addEventListener('pointerup', up); gv.addEventListener('pointercancel', up);
  gv.addEventListener('wheel', e => { if (!img || mode !== 'hand') return; e.preventDefault(); scale = Math.max(0.5, Math.min(3, scale * (e.deltaY > 0 ? 0.94 : 1.06))); $('#feZoom').value = scale; draw(); preview(); }, { passive: false });
  $('#feZoom').addEventListener('input', e => { scale = +e.target.value; draw(); preview(); }); $('#feZoom').addEventListener('change', () => preview(true));
  /* ---------- where pictures come from ---------- */
  function load(blob) { const url = URL.createObjectURL(blob), im = new Image(); im.onload = () => { const k = Math.min(1, 2600 / Math.max(im.width, im.height)), c = canvasOf(im.width * k, im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); if (!closed) auto(c); }; im.onerror = () => { URL.revokeObjectURL(url); msg(t('faceBad'), true); }; im.src = url; }
  $('#fePick').addEventListener('click', () => { stopCam(); $('#feFile').click(); });
  $('#feFile').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) load(f); });
  const drop = e => { e.preventDefault(); const f = e.type === 'drop' && e.dataTransfer && [...e.dataTransfer.files].find(x => x.type.startsWith('image/')); if (f) { stopCam(); load(f); } }; host.addEventListener('dragover', drop); host.addEventListener('drop', drop);
  function stopCam() { if (stream) { stream.getTracks().forEach(tr => tr.stop()); stream = null; } cancelAnimationFrame(raf); video.hidden = true; show('#feSnap', false); show('#feCam', true); }
  $('#feCam').addEventListener('click', async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg(t('faceNoCam'), true); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }); if (closed) { stopCam(); return; }
      turn++; wait(''); video.srcObject = stream; await video.play(); setMode('cam'); gg.clearRect(0, 0, S, S); show('#feSnap', true); show('#feCam', false); msg(t('faceAuto'));
      const loop = () => { if (!stream) return; const vw = video.videoWidth, vh = video.videoHeight; if (vw) { const k = Math.max(S / vw, S / vh); g.save(); g.translate(S, 0); g.scale(-1, 1); g.drawImage(video, S / 2 - vw * k / 2, S / 2 - vh * k / 2, vw * k, vh * k); g.restore(); } raf = requestAnimationFrame(loop); }; loop();
    } catch (e) { stopCam(); setMode('start'); msg(t('faceNoCam'), true); }
  });
  $('#feSnap').addEventListener('click', () => { if (!stream || !video.videoWidth) return; const c = canvasOf(video.videoWidth, video.videoHeight), x = c.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(video, 0, 0); stopCam(); auto(c); });
  function close(result) { if (closed) return; closed = true; turn++; cancelAnimationFrame(anim); stopCam(); host.remove(); rest(); o.onClose && o.onClose(result); }
  $('#feUse').addEventListener('click', () => { if (mode === 'found' && res) { const f = res.pic + '#' + res.shape; o.onSave && o.onSave(f, { skin: res.skin, hair: res.hair, style: res.style }); close(f); } else if (mode === 'hand' && img) { const f = out(); o.onSave && o.onSave(f, null); close(f); } });
  const del = $('#feDel'); if (del) del.addEventListener('click', () => { o.onSave && o.onSave(null, null); close(null); });
  $('#bBack').addEventListener('click', () => close(undefined)); host.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(undefined); });
  if (window.pkPreview) $('#feCam').hidden = true; // (no camera on the page for trying things out)
  setMode('start'); msg(t('faceAuto')); finder().catch(() => {}); // get the finder ready while you choose
  return { close, load, auto };
}
