// Photo face editor: pick a picture or take a selfie, line the face up with the guides, and it becomes the character's face.
// The photo never leaves the device except to the players in your own online room.
const S = 256, OUT = 128, EYE_V = 0.6, MOUTH_V = 0.3; // guide lines, measured from the bottom (match gfx.js photo mapping)

export function openFaceEditor(o) {
  const t = o.t, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const host = document.createElement('div'); host.id = 'faceEd';
  host.innerHTML = `<div class="panel"><h2>📸 ${esc(t('faceTitle'))}</h2>
    <div class="fstage"><canvas width="${S}" height="${S}" id="feC"></canvas><video id="feV" playsinline muted hidden></video><canvas width="${S}" height="${S}" id="feG"></canvas></div>
    <div class="small" id="feMsg" style="margin:6px 0 4px">${esc(t('faceHint'))}</div>
    <div class="row"><button class="btn" id="fePick">🖼️ ${esc(t('facePick'))}</button><button class="btn" id="feCam">📷 ${esc(t('faceCam'))}</button></div>
    <button class="btn blue" id="feSnap" hidden>⭕ ${esc(t('faceSnap'))}</button>
    <div class="field" id="feZoomRow">${esc(t('faceZoom'))}<input type="range" id="feZoom" min="0.5" max="3" step="0.01" value="1"></div>
    <button class="btn primary" id="feUse" disabled>✓ ${esc(t('faceUse'))}</button>
    <div class="row">${o.initial ? `<button class="btn" id="feDel">🗑️ ${esc(t('faceRemove'))}</button>` : ''}<button class="btn" id="bBack">${esc(t('back'))}</button></div>
    <div class="small">🔒 ${esc(t('facePrivacy'))}</div>
    <input type="file" id="feFile" accept="image/*" hidden></div>`;
  document.body.appendChild(host);
  const $ = s => host.querySelector(s);
  const cv = $('#feC'), g = cv.getContext('2d'), gv = $('#feG'), gg = gv.getContext('2d'), video = $('#feV');
  let img = null, scale = 1, ox = 0, oy = 0, base = 1, stream = null, raf = 0, prevT = 0, closed = false;
  // guides: oval, eye line, mouth line
  (function guides() {
    gg.clearRect(0, 0, S, S); gg.fillStyle = 'rgba(20,35,60,.45)'; gg.beginPath(); gg.rect(0, 0, S, S); gg.ellipse(S / 2, S / 2, S * 0.45, S * 0.5, 0, 0, Math.PI * 2, true); gg.fill('evenodd');
    gg.strokeStyle = 'rgba(255,255,255,.95)'; gg.lineWidth = 3; gg.setLineDash([10, 7]); gg.beginPath(); gg.ellipse(S / 2, S / 2, S * 0.45, S * 0.5 - 2, 0, 0, Math.PI * 2); gg.stroke();
    gg.setLineDash([5, 6]); gg.lineWidth = 2; gg.strokeStyle = 'rgba(255,230,120,.9)';
    const ey = S * (1 - EYE_V), my = S * (1 - MOUTH_V);
    gg.beginPath(); gg.moveTo(S * 0.18, ey); gg.lineTo(S * 0.82, ey); gg.stroke(); gg.beginPath(); gg.moveTo(S * 0.34, my); gg.lineTo(S * 0.66, my); gg.stroke();
    gg.setLineDash([]); gg.font = '800 13px system-ui,sans-serif'; gg.fillStyle = 'rgba(255,230,120,.95)'; gg.fillText('👁 👁', S * 0.83, ey + 5); gg.fillText('👄', S * 0.67, my + 5);
  })();
  function draw() {
    g.fillStyle = '#dfe7f1'; g.fillRect(0, 0, S, S);
    if (img) { const w = img.width * base * scale, h = img.height * base * scale; g.drawImage(img, S / 2 - w / 2 + ox, S / 2 - h / 2 + oy, w, h); }
  }
  function setImage(src) {
    img = src; base = Math.max(S / img.width, S / img.height); scale = 1; ox = oy = 0; $('#feZoom').value = 1; $('#feUse').disabled = false; draw(); preview(true);
  }
  function out(size = OUT) {
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.drawImage(cv, 0, 0, S, S, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.82);
  }
  function preview(now) { if (!img || !o.onPreview) return; const tm = performance.now(); if (!now && tm - prevT < 250) return; prevT = tm; o.onPreview(out(96)); }
  // load from an existing face so it can be nudged again
  if (o.initial) { const im = new Image(); im.onload = () => { setImage(im); }; im.src = o.initial; }
  else draw();
  // pan + zoom
  let drag = null;
  gv.addEventListener('pointerdown', e => { if (!img) return; drag = { x: e.clientX, y: e.clientY, ox, oy }; gv.setPointerCapture(e.pointerId); });
  gv.addEventListener('pointermove', e => { if (!drag) return; const k = S / gv.getBoundingClientRect().width; ox = drag.ox + (e.clientX - drag.x) * k; oy = drag.oy + (e.clientY - drag.y) * k; draw(); preview(); });
  const up = () => { if (drag) { drag = null; preview(true); } }; gv.addEventListener('pointerup', up); gv.addEventListener('pointercancel', up);
  gv.addEventListener('wheel', e => { if (!img) return; e.preventDefault(); scale = Math.max(0.5, Math.min(3, scale * (e.deltaY > 0 ? 0.94 : 1.06))); $('#feZoom').value = scale; draw(); preview(); }, { passive: false });
  $('#feZoom').addEventListener('input', e => { scale = +e.target.value; draw(); preview(); });
  $('#feZoom').addEventListener('change', () => preview(true));
  // file
  $('#fePick').addEventListener('click', () => { stopCam(); $('#feFile').click(); });
  $('#feFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const url = URL.createObjectURL(f), im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); setImage(im); }; im.onerror = () => { URL.revokeObjectURL(url); msg(t('faceBad')); }; im.src = url;
  });
  // camera
  function msg(s) { $('#feMsg').textContent = s; }
  function stopCam() { if (stream) { stream.getTracks().forEach(tr => tr.stop()); stream = null; } cancelAnimationFrame(raf); video.hidden = true; $('#feSnap').hidden = true; $('#feCam').hidden = false; }
  $('#feCam').addEventListener('click', async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg(t('faceNoCam')); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } }, audio: false });
      if (closed) { stopCam(); return; }
      video.srcObject = stream; await video.play();
      $('#feSnap').hidden = false; $('#feCam').hidden = true; msg(t('faceHint'));
      const loop = () => { if (!stream) return; const vw = video.videoWidth, vh = video.videoHeight; if (vw) { const k = Math.max(S / vw, S / vh); g.save(); g.translate(S, 0); g.scale(-1, 1); g.drawImage(video, S / 2 - vw * k / 2, S / 2 - vh * k / 2, vw * k, vh * k); g.restore(); } raf = requestAnimationFrame(loop); };
      loop();
    } catch (e) { stopCam(); msg(t('faceNoCam')); }
  });
  $('#feSnap').addEventListener('click', () => {
    if (!stream) return; const c = document.createElement('canvas'); c.width = c.height = S; c.getContext('2d').drawImage(cv, 0, 0);
    stopCam(); const im = new Image(); im.onload = () => setImage(im); im.src = c.toDataURL('image/png');
  });
  function close(result) { if (closed) return; closed = true; stopCam(); host.remove(); o.onClose && o.onClose(result); }
  $('#feUse').addEventListener('click', () => { if (!img) return; const url = out(); o.onSave && o.onSave(url); close(url); });
  const del = $('#feDel'); if (del) del.addEventListener('click', () => { o.onSave && o.onSave(null); close(null); });
  $('#bBack').addEventListener('click', () => close(undefined));
  host.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(undefined); });
  return { close };
}
