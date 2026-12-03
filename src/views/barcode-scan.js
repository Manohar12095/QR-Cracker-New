/* Barcode Scanner: 1D and 2D barcodes with ZXing, check-digit verification, and matches against saved products. */
import { checkScanned, formatById } from '../engines/formats.js';
import { icon, esc, $, toast, copyText, burst, loadImage } from '../app/ui.js';
import { store } from '../app/store.js';
import { ensure } from '../app/loader.js';
import { openCamera, describeCameraError } from '../app/camera.js';

const MAP = { EAN_13: 'ean13', EAN_8: 'ean8', UPC_A: 'upca', UPC_E: 'upce', CODE_128: 'code128', CODE_39: 'code39', ITF: 'itf', CODABAR: 'codabar', DATA_MATRIX: 'datamatrix', PDF_417: 'pdf417', AZTEC: 'aztec' };

function setupReader() {
  const ZX = window.ZXing;
  const formats = Object.keys(MAP).map((k) => ZX.BarcodeFormat[k]).filter((f) => f !== undefined);
  const hints = new Map();
  hints.set(ZX.DecodeHintType.POSSIBLE_FORMATS, formats);
  hints.set(ZX.DecodeHintType.TRY_HARDER, true);
  const reader = new ZX.MultiFormatReader();
  reader.setHints(hints);
  return reader;
}

function formatName(ZX, f) {
  const key = Object.keys(ZX.BarcodeFormat).find((k) => ZX.BarcodeFormat[k] === f);
  return key || 'BARCODE';
}

function decodePixels(ZX, reader, data, w, h) {
  const lum = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 1) {
    lum[j] = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) | 0;
  }
  const source = new ZX.RGBLuminanceSource(lum, w, h);
  const bitmap = new ZX.BinaryBitmap(new ZX.HybridBinarizer(source));
  try {
    return reader.decode(bitmap);
  } catch (e) {
    return null;
  }
}

export default {
  title: 'Barcode Scanner',
  mount(el) {
    el.innerHTML = `
      <div class="module-head"><span class="icon-badge">${icon('scan-line')}</span><div><h1>Barcode Scanner</h1><p>Read a barcode with the camera or an image. Check digits are verified for you.</p></div></div>
      <div class="tabs" role="tablist" aria-label="Barcode sections">
        <a class="tab" role="tab" href="#/barcode">${icon('barcode')}Create</a>
        <a class="tab" role="tab" aria-current="page" href="#/barcode/scan">${icon('scan-line')}Scan</a>
        <a class="tab" role="tab" href="#/barcode/bulk">${icon('layers')}Bulk</a>
      </div>
      <div class="split">
        <div class="stack">
          <section class="panel edge">
            <div class="panel-title"><h2>Camera</h2>${icon('camera')}</div>
            <div class="row" style="margin-bottom:12px">
              <button class="btn primary" id="bs-start">${icon('camera')}Start camera</button>
              <button class="btn" id="bs-stop" disabled>${icon('pause')}Stop</button>
              <button class="btn" id="bs-fallback" type="button" hidden>${icon('image')}Use an image</button>
            </div>
            <div class="stage-3d" style="height:auto;aspect-ratio:4/3;min-height:220px">
              <video id="bs-video" playsinline muted style="width:100%;height:100%;object-fit:cover;display:block" aria-label="Camera preview"></video>
              <div class="stage-note" id="bs-state">The camera is off. It starts only when you press Start.</div>
            </div>
            <p class="hint">Hold the barcode flat, fill most of the frame, and keep it sharp. Good light helps a lot.</p>
          </section>
          <section class="panel">
            <div class="panel-title"><h2>Image</h2>${icon('image')}</div>
            <label class="dropzone" id="bs-drop" tabindex="0"><strong>Drop a photo of a barcode here</strong><span class="muted">Or choose one, or paste with Ctrl+V.</span><input id="bs-file" type="file" accept="image/*" hidden></label>
          </section>
        </div>
        <div class="stack">
          <section class="panel" aria-live="polite">
            <div class="panel-title"><h2>Result</h2>${icon('check')}</div>
            <div id="bs-result"><div class="empty-state"><p>Scan a barcode to see its format, value and check digit.</p></div></div>
          </section>
          <section class="panel">
            <div class="panel-title"><h2>Recent scans on this device</h2>${icon('history')}</div>
            <div id="bs-history"></div>
          </section>
        </div>
      </div>`;

    let reader = null;
    let stream = null;
    let raf = 0;
    let lastTick = 0;
    let lastValue = '';
    let lastAt = 0;
    const video = $('#bs-video', el);
    const state = $('#bs-state', el);
    const work = document.createElement('canvas');
    const wctx = work.getContext('2d', { willReadFrequently: true });

    const ensureZx = async () => {
      if (!window.ZXing) {
        state.textContent = 'Loading the barcode reader…';
        await ensure('vendor/zxing.min.js');
      }
      if (!reader) reader = setupReader();
    };

    const showResult = (text, name, source) => {
      const fid = MAP[name] || null;
      const check = fid ? checkScanned(fid, text) : { checked: false, valid: null, note: 'Format not recognised for a check digit.' };
      const product = store.get('products', []).find((p) => p.value === text);
      const label = fid ? formatById(fid).label : name.replace(/_/g, '-');
      const cls = check.checked ? (check.valid ? 'low' : 'high') : '';
      $('#bs-result', el).innerHTML = `
        <p class="small muted">${esc(label)} · ${esc(source)}</p>
        <div class="output" style="margin-bottom:12px">${esc(text)}</div>
        <div class="verdict ${cls}">${icon(check.checked && !check.valid ? 'x' : 'check')}<div><strong>${check.checked ? (check.valid ? 'Check digit is valid' : 'Check digit does not match') : 'Read successfully'}</strong><span class="small">${esc(check.note)}</span></div></div>
        ${product ? `<div class="verdict low">${icon('bookmark')}<div><strong>${esc(product.name)}</strong><span class="small">Saved product · stock ${product.stock}${product.price ? ' · ' + esc(product.price) : ''}</span></div></div>` : '<p class="small muted">Not one of your saved products.</p>'}
        <div class="row"><button class="btn small" id="bs-copy">${icon('copy')}Copy value</button></div>`;
      $('#bs-copy', el).addEventListener('click', () => copyText(text, 'Value copied'));
      renderHistory();
    };

    const handle = (text, name, source) => {
      const now = Date.now();
      if (text === lastValue && now - lastAt < 3500) return;
      lastValue = text;
      lastAt = now;
      store.addHistory({ type: 'barcode-scan', label: `${name} scanned`, preview: text.slice(0, 60) });
      showResult(text, name, source);
      burst(window.innerWidth / 2, window.innerHeight / 2, 30);
      toast('Barcode read', 'ok', 'scan');
    };

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (now - lastTick < 150 || video.readyState < 2 || !reader) return;
      lastTick = now;
      const scale = Math.min(1, 720 / video.videoWidth);
      work.width = Math.max(1, Math.round(video.videoWidth * scale));
      work.height = Math.max(1, Math.round(video.videoHeight * scale));
      wctx.drawImage(video, 0, 0, work.width, work.height);
      const img = wctx.getImageData(0, 0, work.width, work.height);
      const hit = decodePixels(window.ZXing, reader, img.data, img.width, img.height);
      if (hit) handle(hit.getText(), formatName(window.ZXing, hit.getBarcodeFormat()), 'camera');
    };

    const stopCamera = () => {
      cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
      video.srcObject = null;
      $('#bs-start', el).disabled = false;
      $('#bs-stop', el).disabled = true;
      $('#bs-fallback', el).hidden = true;
      state.textContent = 'The camera is off. It starts only when you press Start.';
    };

    const startCamera = async () => {
      try {
        await ensureZx();
        state.textContent = 'Asking for camera permission…';
        stream = await openCamera('environment');
        video.srcObject = stream;
        await video.play();
        $('#bs-start', el).disabled = true;
        $('#bs-stop', el).disabled = false;
        $('#bs-fallback', el).hidden = true;
        state.textContent = 'Hold the barcode steady in the frame.';
        lastTick = 0;
        raf = requestAnimationFrame(loop);
      } catch (e) {
        stopCamera();
        const msg = describeCameraError(e);
        state.textContent = msg;
        $('#bs-fallback', el).hidden = false;
        toast(msg, 'bad', 'camera');
      }
    };

    const decodeImage = async (file) => {
      try {
        await ensureZx();
        const img = await loadImage(URL.createObjectURL(file));
        const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * scale));
        c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const hit = decodePixels(window.ZXing, reader, data.data, data.width, data.height);
        if (hit) handle(hit.getText(), formatName(window.ZXing, hit.getBarcodeFormat()), `image: ${file.name || 'pasted'}`);
        else toast('No barcode found. Try a sharper photo with the whole code visible.', 'bad', 'x');
      } catch (e) {
        toast(e.message || 'That image could not be read.', 'bad', 'x');
      }
    };

    function renderHistory() {
      const items = store.get('history', []).filter((h) => h.type === 'barcode-scan').slice(0, 8);
      $('#bs-history', el).innerHTML = items.length
        ? `<ul class="check-list">${items.map((h) => `<li><span class="small muted">${new Date(h.at).toLocaleString()}</span><br><span class="mono">${esc(h.preview)}</span></li>`).join('')}</ul>`
        : '<p class="muted small">Nothing yet. Scans are recorded here only if History is on in Settings.</p>';
    }

    $('#bs-start', el).addEventListener('click', startCamera);
    $('#bs-stop', el).addEventListener('click', stopCamera);
    const file = $('#bs-file', el);
    const drop = $('#bs-drop', el);
    $('#bs-fallback', el).addEventListener('click', () => {
      drop.scrollIntoView({ behavior: 'smooth', block: 'center' });
      drop.focus({ preventScroll: true });
    });
    drop.addEventListener('click', (e) => { e.preventDefault(); file.click(); });
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
    file.addEventListener('change', () => file.files[0] && decodeImage(file.files[0]));
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => e.dataTransfer.files[0] && decodeImage(e.dataTransfer.files[0]));
    const onPaste = (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
      if (item) decodeImage(item.getAsFile());
    };
    document.addEventListener('paste', onPaste);
    const onHide = () => { if (document.hidden) stopCamera(); };
    document.addEventListener('visibilitychange', onHide);
    renderHistory();
    return () => {
      stopCamera();
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('visibilitychange', onHide);
    };
  },
};
