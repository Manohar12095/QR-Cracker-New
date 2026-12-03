/* QR Scanner: camera or image, a security verdict for every link, and an on-device history. Nothing is opened automatically. */
import { inspect } from '../engines/inspector.js';
import { icon, esc, $, toast, copyText, downloadText, burst, debounce, loadImage } from '../app/ui.js';
import { store } from '../app/store.js';
import { ensure } from '../app/loader.js';
import { openCamera, describeCameraError } from '../app/camera.js';

const LEVEL = { high: 'bad', caution: 'warn', low: 'ok', unknown: '' };
const KIND = { url: 'Web link', script: 'Script or data (dangerous)', app: 'App install', payment: 'Payment request', contact: 'Contact action', wifi: 'Wi-Fi login', data: 'Contact or calendar data', text: 'Plain text', empty: 'Empty' };

function maskSecrets(text) {
  return text.replace(/(;P:)([^;]*)/, '$1••••••');
}

function verdictHtml(text) {
  const v = inspect(text);
  const cls = v.risk === 'high' ? 'high' : v.risk === 'caution' ? 'caution' : v.risk === 'low' ? 'low' : '';
  const info = v.info && v.info.host
    ? `<dl class="kv small"><dt>Domain</dt><dd><b>${esc(v.info.registrable)}</b></dd><dt>Scheme</dt><dd>${esc(v.info.scheme)}</dd></dl>`
    : v.info && v.info.payeeId ? `<dl class="kv small"><dt>Payee</dt><dd>${esc(v.info.payeeName)} (${esc(v.info.payeeId)})</dd><dt>Amount</dt><dd>${esc(v.info.amount || 'not set')}</dd></dl>` : '';
  return {
    kind: v,
    html: `
      <div class="verdict ${cls}">${icon(v.risk === 'high' ? 'x' : v.risk === 'caution' ? 'info' : 'shield-check')}<div><strong>${esc(v.riskLabel)}</strong><span class="small">${esc(v.summary)}</span></div></div>
      ${info}
      <div style="margin-top:10px">${v.findings.map((f) => `<div class="finding ${f.level}">${esc(f.text)}</div>`).join('')}</div>
      <p class="hint">${esc(v.neverOpened)} “Low apparent risk” is never a promise of safety.</p>`,
  };
}

export default {
  title: 'QR Scanner',
  mount(el) {
    el.innerHTML = `
      <div class="module-head"><span class="icon-badge">${icon('scan')}</span><div><h1>QR Scanner</h1><p>Read a code with the camera or an image. Every link gets a security check before you open it.</p></div></div>
      <div class="tabs" role="tablist" aria-label="QR sections">
        <a class="tab" role="tab" href="#/qr">${icon('qr-code')}Create</a>
        <a class="tab" role="tab" aria-current="page" href="#/qr/scan">${icon('scan')}Scan</a>
        <a class="tab" role="tab" href="#/qr/bulk">${icon('layers')}Bulk</a>
      </div>
      <div class="split">
        <div class="stack">
          <section class="panel edge">
            <div class="panel-title"><h2>Camera</h2>${icon('camera')}</div>
            <div class="row" style="margin-bottom:12px">
              <button class="btn primary" id="cam-start">${icon('camera')}Start camera</button>
              <button class="btn" id="cam-stop" disabled>${icon('pause')}Stop</button>
              <button class="btn" id="cam-fallback" type="button" hidden>${icon('image')}Use an image</button>
              <label class="field" style="min-width:170px"><span>Camera</span><select class="select" id="cam-facing"><option value="environment">Back camera</option><option value="user">Front camera</option></select></label>
            </div>
            <div class="stage-3d" style="height:auto;aspect-ratio:4/3;min-height:220px">
              <video id="cam-video" playsinline muted style="width:100%;height:100%;object-fit:cover;display:block" aria-label="Camera preview"></video>
              <div class="stage-note" id="cam-state">The camera is off. It starts only when you press Start.</div>
            </div>
            <p class="hint">The camera is used only while this page is open. Frames are read on this device and never saved.</p>
          </section>
          <section class="panel">
            <div class="panel-title"><h2>Image</h2>${icon('image')}</div>
            <label class="dropzone" id="img-drop" tabindex="0"><strong>Drop a photo or screenshot here</strong><span class="muted">Or choose one. You can also paste an image with Ctrl+V.</span><input id="img-file" type="file" accept="image/*" hidden></label>
            <p class="hint">One code per image. For several codes at once, scan them one by one with the camera.</p>
          </section>
        </div>
        <div class="stack">
          <section class="panel" id="result" aria-live="polite">
            <div class="panel-title"><h2>Result</h2>${icon('shield')}</div>
            <div id="result-body"><div class="empty-state"><p>Scan a code to see what it says and how safe it looks.</p></div></div>
          </section>
          <section class="panel">
            <div class="panel-title"><h2>Recent scans on this device</h2>${icon('history')}</div>
            <div id="history"></div>
          </section>
        </div>
      </div>`;

    const video = $('#cam-video', el);
    const state = $('#cam-state', el);
    let stream = null;
    let raf = 0;
    let lastValue = '';
    let lastAt = 0;
    let lastTick = 0;
    const work = document.createElement('canvas');
    const wctx = work.getContext('2d', { willReadFrequently: true });

    const showResult = (text, source) => {
      const { html } = verdictHtml(text);
      const v = inspect(text);
      $('#result-body', el).innerHTML = `
        <p class="small muted">${esc(KIND[v.kind] || v.kind)} · ${esc(source)}</p>
        <div class="output" style="margin-bottom:12px">${esc(maskSecrets(text))}</div>
        ${html}
        <div class="row" style="margin-top:12px">
          <button class="btn small" id="r-copy">${icon('copy')}Copy</button>
          <button class="btn small" id="r-save">${icon('download')}Save report</button>
          ${v.kind === 'url' ? `<button class="btn small ${v.risk === 'high' ? 'danger' : 'primary'}" id="r-open">${icon('link')}${v.risk === 'high' ? 'Open anyway…' : 'Open link…'}</button>` : ''}
        </div>`;
      $('#r-copy', el).addEventListener('click', () => copyText(text, 'Copied'));
      $('#r-save', el).addEventListener('click', () => {
        const report = `QR scan report\nContent: ${text}\nType: ${v.kind}\nAssessment: ${v.riskLabel}\n${v.summary}\n\nFindings:\n${v.findings.map((f) => `- ${f.text}`).join('\n')}\n\n${v.neverOpened}\n`;
        downloadText(`qr-scan-${Date.now()}.txt`, report, 'text/plain');
      });
      const open = $('#r-open', el);
      if (open) {
        open.addEventListener('click', () => {
          const warn = v.risk === 'high' ? 'WARNING: this link shows strong signs of being unsafe.\n\n' : v.risk === 'caution' ? 'Caution: this link has warning signs.\n\n' : '';
          const url = /^https?:\/\//i.test(text) ? text : `https://${text}`;
          if (confirm(`${warn}Open this address in a new tab?\n\n${url}`)) window.open(url, '_blank', 'noopener,noreferrer');
        });
      }
      renderHistory();
    };

    const handle = (text, source) => {
      const now = Date.now();
      if (text === lastValue && now - lastAt < 3500) return;
      lastValue = text;
      lastAt = now;
      store.addHistory({ type: 'qr-scan', label: 'QR scanned', preview: maskSecrets(text).slice(0, 60) });
      showResult(text, source);
      burst(window.innerWidth / 2, window.innerHeight / 2, 34);
      toast('Code read. Check the verdict before you open anything.', 'ok', 'scan');
    };

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (now - lastTick < 110 || video.readyState < 2 || !window.jsQR) return;
      lastTick = now;
      const scale = Math.min(1, 640 / video.videoWidth);
      work.width = Math.max(1, Math.round(video.videoWidth * scale));
      work.height = Math.max(1, Math.round(video.videoHeight * scale));
      wctx.drawImage(video, 0, 0, work.width, work.height);
      const data = wctx.getImageData(0, 0, work.width, work.height);
      const hit = window.jsQR(data.data, data.width, data.height, { inversionAttempts: 'dontInvert' });
      if (hit && hit.data) handle(hit.data, 'camera');
    };

    const stopCamera = () => {
      cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
      video.srcObject = null;
      $('#cam-start', el).disabled = false;
      $('#cam-stop', el).disabled = true;
      $('#cam-fallback', el).hidden = true;
      state.textContent = 'The camera is off. It starts only when you press Start.';
    };

    const startCamera = async () => {
      try {
        await ensure('vendor/jsqr.js');
        state.textContent = 'Asking for camera permission…';
        stream = await openCamera($('#cam-facing', el).value);
        video.srcObject = stream;
        await video.play();
        $('#cam-start', el).disabled = true;
        $('#cam-stop', el).disabled = false;
        $('#cam-fallback', el).hidden = true;
        state.textContent = 'Point the camera at a code. Keep it steady and well lit.';
        lastTick = 0;
        raf = requestAnimationFrame(loop);
      } catch (e) {
        stopCamera();
        const msg = describeCameraError(e);
        state.textContent = msg;
        $('#cam-fallback', el).hidden = false;
        toast(msg, 'bad', 'camera');
      }
    };

    const decodeImage = async (file) => {
      try {
        await ensure('vendor/jsqr.js');
        const img = await loadImage(URL.createObjectURL(file));
        const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * scale));
        c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const hit = window.jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
        if (hit && hit.data) handle(hit.data, `image: ${file.name || 'pasted'}`);
        else toast('No QR code found. Try a sharper image with the whole code visible.', 'bad', 'x');
      } catch (e) {
        toast(e.message || 'That image could not be read.', 'bad', 'x');
      }
    };

    function renderHistory() {
      const items = store.get('history', []).filter((h) => h.type === 'qr-scan').slice(0, 8);
      $('#history', el).innerHTML = items.length
        ? `<ul class="check-list">${items.map((h) => `<li><span class="small muted">${new Date(h.at).toLocaleString()}</span><br><span class="mono">${esc(h.preview)}</span></li>`).join('')}</ul>`
        : '<p class="muted small">Nothing yet. Scans are recorded here only if History is on in Settings.</p>';
    }

    $('#cam-start', el).addEventListener('click', startCamera);
    $('#cam-stop', el).addEventListener('click', stopCamera);
    $('#cam-facing', el).addEventListener('change', () => { if (stream) { stopCamera(); startCamera(); } });
    const fileInput = $('#img-file', el);
    const drop = $('#img-drop', el);
    $('#cam-fallback', el).addEventListener('click', () => {
      drop.scrollIntoView({ behavior: 'smooth', block: 'center' });
      drop.focus({ preventScroll: true });
    });
    drop.addEventListener('click', (e) => { e.preventDefault(); fileInput.click(); });
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    fileInput.addEventListener('change', () => fileInput.files[0] && decodeImage(fileInput.files[0]));
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => e.dataTransfer.files[0] && decodeImage(e.dataTransfer.files[0]));
    const onPaste = (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
      if (item) decodeImage(item.getAsFile());
    };
    document.addEventListener('paste', onPaste);

    renderHistory();
    const onHide = () => { if (document.hidden) stopCamera(); };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      stopCamera();
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('visibilitychange', onHide);
    };
  },
};
