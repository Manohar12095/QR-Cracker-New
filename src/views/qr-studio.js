/* QR Studio: content, style, live preview with checks and a test scan, 3D view, and exports (PNG, JPG, SVG, PDF). */
import { QR_TYPES, buildPayload, typeById } from '../engines/payloads.js';
import { renderQr, renderQrSvg, readabilityChecks, decodeCheck, defaultStyle, applyPreset, PRESETS, DOT_TYPES, EYE_FRAMES, EYE_DOTS, FRAMES } from '../app/qr-render.js';
import { icon, esc, $, $$, toast, download, downloadText, copyText, fileToDataUrl, canvasToBlob, debounce, burst, tilt } from '../app/ui.js';
import { store } from '../app/store.js';
import { buildPdf } from '../engines/pdf.js';
import { ensure } from '../app/loader.js';
import { mountQrCard } from '../3d/qr3d.js';

const STATE = { type: 'url', fields: {}, style: defaultStyle(), canvas: null, payload: '', bytes: 0 };
let card3d = null;

function fieldHtml(f, value, wideField = false) {
  const id = `f-${f.name}`;
  const req = f.required ? ' required' : '';
  const v = value ?? '';
  if (f.kind === 'textarea') return `<label class="field wide"><span>${esc(f.label)}${f.required ? ' *' : ''}</span><textarea class="textarea" id="${id}" data-f="${f.name}" placeholder="${esc(f.placeholder || '')}"${req}>${esc(v)}</textarea></label>`;
  if (f.kind === 'select') return `<label class="field"><span>${esc(f.label)}</span><select class="select" id="${id}" data-f="${f.name}">${(f.options || []).map(([val, lab]) => `<option value="${esc(val)}"${String(v) === String(val) ? ' selected' : ''}>${esc(lab)}</option>`).join('')}</select></label>`;
  if (f.kind === 'checkbox') return `<label class="check wide"><input type="checkbox" id="${id}" data-f="${f.name}"${v ? ' checked' : ''}> ${esc(f.label)}</label>`;
  if (f.kind === 'datetime') return `<label class="field"><span>${esc(f.label)}${f.required ? ' *' : ''}</span><input class="input" type="datetime-local" id="${id}" data-f="${f.name}" value="${esc(v)}"></label>`;
  return `<label class="field${wideField || f.name.length > 14 ? ' wide' : ''}"><span>${esc(f.label)}${f.required ? ' *' : ''}</span><input class="input" id="${id}" data-f="${f.name}" placeholder="${esc(f.placeholder || '')}" value="${esc(v)}" autocomplete="off"${req}></label>`;
}

function selectHtml(id, options, value) {
  return `<select class="select" id="${id}">${options.map(([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
}

export default {
  title: 'QR Studio',
  mount(el, { go }) {
    STATE.fields = STATE.fields && Object.keys(STATE.fields).length ? STATE.fields : { url: 'https://example.com/menu' };
    const groups = [...new Set(QR_TYPES.map((t) => t.group))];
    el.innerHTML = `
      <div class="module-head"><span class="icon-badge">${icon('qr-code')}</span><div><h1>QR Studio</h1><p>Choose what the code says, style it, test it, then export it.</p></div></div>
      <div class="tabs" role="tablist" aria-label="QR sections">
        <a class="tab" role="tab" aria-current="page" href="#/qr">${icon('qr-code')}Create</a>
        <a class="tab" role="tab" href="#/qr/scan">${icon('scan')}Scan</a>
        <a class="tab" role="tab" href="#/qr/bulk">${icon('layers')}Bulk</a>
      </div>
      <div class="qr-layout">
        <div class="stack">
          <section class="panel">
            <div class="panel-title"><h2>1 · Content</h2>${icon('pen')}</div>
            <div class="form-grid">
              <label class="field wide"><span>Type of content</span>
                <select class="select" id="qr-type">${groups.map((g) => `<optgroup label="${esc(g)}">${QR_TYPES.filter((t) => t.group === g).map((t) => `<option value="${t.id}"${t.id === STATE.type ? ' selected' : ''}>${esc(t.label)}</option>`).join('')}</optgroup>`).join('')}</select>
              </label>
              <div class="wide form-grid" id="qr-fields"></div>
            </div>
            <p class="error-text" id="qr-error" role="alert"></p>
            <p class="hint" id="qr-notes"></p>
          </section>

          <section class="panel">
            <div class="panel-title"><h2>2 · Style</h2>${icon('palette')}</div>
            <div class="quick-chips" id="presets">${PRESETS.map((p) => `<button type="button" data-preset="${p.id}">${esc(p.label)}</button>`).join('')}</div>
            <details class="acc-block" open><summary>Colours</summary>
              <div class="form-grid" style="margin-top:12px">
                <label class="field"><span>Dots</span><input type="color" id="st-fg" value="${STATE.style.fg}"></label>
                <label class="field"><span>Background</span><input type="color" id="st-bg" value="${STATE.style.bg}"></label>
                <label class="check wide"><input type="checkbox" id="st-transparent"${STATE.style.transparent ? ' checked' : ''}> Transparent background (PNG and SVG)</label>
                <label class="check"><input type="checkbox" id="st-grad"${STATE.style.gradient.on ? ' checked' : ''}> Gradient dots</label>
                <label class="field"><span>Gradient type</span>${selectHtml('st-gtype', [['linear', 'Linear'], ['radial', 'Radial']], STATE.style.gradient.type)}</label>
                <label class="field"><span>Colour 1</span><input type="color" id="st-g1" value="${STATE.style.gradient.c1}"></label>
                <label class="field"><span>Colour 2</span><input type="color" id="st-g2" value="${STATE.style.gradient.c2}"></label>
              </div>
            </details>
            <details class="acc-block"><summary>Shapes and corners</summary>
              <div class="form-grid" style="margin-top:12px">
                <label class="field"><span>Dot shape</span>${selectHtml('st-dots', DOT_TYPES, STATE.style.dots)}</label>
                <label class="field"><span>Corner frame</span>${selectHtml('st-eyeframe', EYE_FRAMES, STATE.style.eyeFrame)}</label>
                <label class="field"><span>Corner centre</span>${selectHtml('st-eyedot', EYE_DOTS, STATE.style.eyeDot)}</label>
                <label class="field"><span>Corner colour</span><input type="color" id="st-eyec" value="${STATE.style.eyeFrameColor}"></label>
                <label class="field wide"><span>Quiet zone (margin): <b id="st-margin-out">${STATE.style.margin}</b> modules</span><input class="range" type="range" id="st-margin" min="0" max="10" value="${STATE.style.margin}"></label>
              </div>
            </details>
            <details class="acc-block"><summary>Logo and frame</summary>
              <div class="form-grid" style="margin-top:12px">
                <label class="field wide"><span>Logo in the centre (PNG, JPG, WebP, GIF or SVG, up to 2 MB)</span><input class="input" type="file" id="st-logo" accept="image/*"></label>
                <label class="field"><span>Logo size: <b id="st-logo-out">${STATE.style.logoSize}</b>%</span><input class="range" type="range" id="st-logosize" min="10" max="30" value="${STATE.style.logoSize}"></label>
                <label class="field"><span>Error correction</span>${selectHtml('st-ecl', [['L', 'L (7%)'], ['M', 'M (15%)'], ['Q', 'Q (25%)'], ['H', 'H (30%, best with a logo)']], STATE.style.ecl)}</label>
                <label class="field"><span>Frame</span>${selectHtml('st-frame', FRAMES, STATE.style.frame)}</label>
                <label class="field"><span>Label text (any language)</span><input class="input" id="st-flabel" maxlength="40" value="${esc(STATE.style.frameLabel)}"></label>
                <label class="field"><span>Frame colour</span><input type="color" id="st-fcolor" value="${STATE.style.frameColor}"></label>
                <label class="field"><span>Label colour</span><input type="color" id="st-flcolor" value="${STATE.style.frameLabelColor}"></label>
              </div>
              <p class="hint">Frames and labels appear on PNG, JPG and PDF exports. SVG exports the code itself.</p>
            </details>
            <div class="row" style="margin-top:12px"><button class="btn small" id="st-reset">${icon('refresh')}Reset style</button></div>
          </section>
        </div>

        <aside class="stack">
          <section class="panel edge">
            <div class="panel-title"><h2>3 · Preview</h2><div class="seg" role="group" aria-label="Preview mode"><button type="button" id="view-2d" aria-pressed="true">2D</button><button type="button" id="view-3d" aria-pressed="false">3D</button></div></div>
            <div class="qr-preview" id="qr-preview"><p class="muted">Loading the code…</p></div>
            <div id="qr-3d-holder" class="stage-3d" hidden></div>
            <p class="small" id="qr-bytes" style="margin-top:10px"></p>
            <div class="verdict-box" id="qr-test" aria-live="polite"></div>
            <h3 style="margin-top:12px">Readability</h3>
            <ul class="check-list" id="qr-checks"></ul>
          </section>
          <section class="panel">
            <div class="panel-title"><h2>4 · Export</h2>${icon('download')}</div>
            <div class="form-grid">
              <label class="field"><span>Image size</span>${selectHtml('ex-size', [['512', '512 px'], ['1024', '1024 px'], ['2048', '2048 px (high resolution)']], String(STATE.style.size))}</label>
              <label class="field"><span>Print width for PDF</span>${selectHtml('ex-mm', [['25', '25 mm'], ['40', '40 mm'], ['50', '50 mm'], ['75', '75 mm'], ['100', '100 mm']], '50')}</label>
            </div>
            <div class="row" style="margin-top:14px">
              <button class="btn primary" id="ex-png" disabled>${icon('download')}PNG</button>
              <button class="btn" id="ex-jpg" disabled>JPG</button>
              <button class="btn" id="ex-svg" disabled>SVG</button>
              <button class="btn" id="ex-pdf" disabled>PDF</button>
              <button class="btn ghost" id="ex-copy" disabled>${icon('copy')}Copy content</button>
            </div>
            <p class="hint" style="margin-top:10px">Exports are made on this device. A test scan with your phone is still the final check before printing.</p>
          </section>
        </aside>
      </div>`;

    const fieldsEl = $('#qr-fields', el);
    const drawFields = () => {
      const t = typeById(STATE.type);
      const single = t.fields.length === 1;
      fieldsEl.innerHTML = t.fields.map((f) => fieldHtml(f, STATE.fields[f.name] ?? (f.name === 'security' ? 'WPA' : f.name === 'kind' ? 'in' : f.name === 'network' ? 'x' : ''), single)).join('');
      fieldsEl.className = 'form-grid';
      fieldsEl.querySelectorAll('[data-f]').forEach((i) => {
        const handler = () => {
          STATE.fields[i.dataset.f] = i.type === 'checkbox' ? i.checked : i.value;
          refresh();
        };
        i.addEventListener('input', handler);
        i.addEventListener('change', handler);
      });
    };

    const readStyle = () => {
      const s = STATE.style;
      s.fg = $('#st-fg', el).value;
      s.bg = $('#st-bg', el).value;
      s.transparent = $('#st-transparent', el).checked;
      s.gradient = { on: $('#st-grad', el).checked, type: $('#st-gtype', el).value, c1: $('#st-g1', el).value, c2: $('#st-g2', el).value, rotation: 45 };
      s.dots = $('#st-dots', el).value;
      s.eyeFrame = $('#st-eyeframe', el).value;
      s.eyeDot = $('#st-eyedot', el).value;
      s.eyeFrameColor = $('#st-eyec', el).value;
      s.eyeDotColor = s.eyeFrameColor;
      s.margin = Number($('#st-margin', el).value);
      s.logoSize = Number($('#st-logosize', el).value);
      s.ecl = $('#st-ecl', el).value;
      s.frame = $('#st-frame', el).value;
      s.frameLabel = $('#st-flabel', el).value;
      s.frameColor = $('#st-fcolor', el).value;
      s.frameLabelColor = $('#st-flcolor', el).value;
      s.size = Number($('#ex-size', el).value);
      $('#st-margin-out', el).textContent = s.margin;
      $('#st-logo-out', el).textContent = s.logoSize;
    };

    let runId = 0;
    const alive = () => el.isConnected;
    const refresh = debounce(async () => {
      if (!alive()) return;
      const id = ++runId;
      readStyle();
      const built = buildPayload(STATE.type, STATE.fields);
      $('#qr-error', el).textContent = built.ok ? '' : built.error;
      $('#qr-notes', el).innerHTML = built.ok ? built.notes.map((n) => esc(n)).join('<br>') : '';
      const exports = ['#ex-png', '#ex-jpg', '#ex-svg', '#ex-pdf', '#ex-copy'];
      if (!built.ok) {
        exports.forEach((s) => ($(s, el).disabled = true));
        $('#qr-preview', el).innerHTML = '<p class="muted">Fill in the fields to see the code.</p>';
        $('#qr-checks', el).innerHTML = '';
        $('#qr-test', el).innerHTML = '';
        // Do not keep the previous payload's numbers beside an empty form.
        $('#qr-bytes', el).textContent = '';
        STATE.canvas = null;
        STATE.payload = '';
        STATE.bytes = 0;
        return;
      }
      STATE.payload = built.payload;
      STATE.bytes = built.bytes;
      $('#qr-bytes', el).textContent = `${built.bytes} bytes encoded`;
      try {
        const canvas = await renderQr(built.payload, { ...STATE.style }, 512);
        if (id !== runId || !alive()) return;
        STATE.canvas = canvas;
        const img = canvas;
        img.setAttribute('role', 'img');
        img.setAttribute('aria-label', `QR code for ${typeById(STATE.type).label}`);
        $('#qr-preview', el).innerHTML = '';
        $('#qr-preview', el).append(img);
        exports.forEach((s) => ($(s, el).disabled = false));
        $('#qr-checks', el).innerHTML = readabilityChecks(STATE.style, built.payload, built.bytes).map((c) => `<li class="${c.level === 'ok' ? 'ok' : c.level === 'bad' ? 'bad' : c.level === 'warn' ? 'warn' : ''}">${esc(c.text)}</li>`).join('');
        $('#qr-test', el).innerHTML = '<span class="muted">Running a test scan…</span>';
        const test = await decodeCheck(canvas, built.payload);
        if (id !== runId || !alive()) return;
        $('#qr-test', el).innerHTML = `<div class="verdict ${test.state === 'pass' ? 'low' : test.state === 'fail' ? 'high' : ''}">${icon(test.state === 'pass' ? 'check' : 'info')}<div><strong>${test.state === 'pass' ? 'Test scan passed' : test.state === 'fail' ? 'Test scan failed' : 'Test scan'}</strong><span class="small">${esc(test.text)}</span></div></div>`;
        if (card3d) card3d.setCanvas(canvas);
      } catch (e) {
        if (alive()) $('#qr-preview', el).innerHTML = `<p class="error-text">${esc(e.message)}</p>`;
      }
    }, 150);

    const setType = (t) => {
      STATE.type = t;
      STATE.fields = {};
      drawFields();
      refresh();
    };
    $('#qr-type', el).addEventListener('change', (e) => setType(e.target.value));
    el.querySelectorAll('#presets [data-preset]').forEach((b) => b.addEventListener('click', () => {
      const p = PRESETS.find((x) => x.id === b.dataset.preset);
      STATE.style = applyPreset(STATE.style, p);
      el.querySelector('#st-fg').value = STATE.style.fg;
      el.querySelector('#st-bg').value = STATE.style.bg;
      el.querySelector('#st-grad').checked = STATE.style.gradient.on;
      el.querySelector('#st-g1').value = STATE.style.gradient.c1;
      el.querySelector('#st-g2').value = STATE.style.gradient.c2;
      el.querySelector('#st-dots').value = STATE.style.dots;
      el.querySelector('#st-eyeframe').value = STATE.style.eyeFrame;
      el.querySelector('#st-eyedot').value = STATE.style.eyeDot;
      el.querySelector('#st-eyec').value = STATE.style.eyeFrameColor;
      refresh();
    }));
    el.querySelectorAll('.panel input, .panel select').forEach((c) => {
      if (c.closest('#qr-fields')) return;
      c.addEventListener('input', refresh);
      c.addEventListener('change', refresh);
    });
    $('#st-logo', el).addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        STATE.style.logo = await fileToDataUrl(f);
        if (STATE.style.ecl === 'L' || STATE.style.ecl === 'M') {
          STATE.style.ecl = 'H';
          $('#st-ecl', el).value = 'H';
        }
        toast('Logo added. Error correction set to H so the code still reads.', 'ok', 'image');
        refresh();
      } catch (err) {
        toast(err.message, 'bad', 'x');
      }
    });
    $('#st-reset', el).addEventListener('click', () => {
      STATE.style = defaultStyle();
      drawFields();
      const t = el.querySelector('#qr-type');
      t.dispatchEvent(new Event('change'));
    });

    // 2D / 3D
    const v2 = $('#view-2d', el);
    const v3 = $('#view-3d', el);
    const holder = $('#qr-3d-holder', el);
    const show3d = async () => {
      v2.setAttribute('aria-pressed', 'false');
      v3.setAttribute('aria-pressed', 'true');
      $('#qr-preview', el).hidden = true;
      holder.hidden = false;
      if (!card3d && STATE.canvas) {
        holder.innerHTML = '<p class="muted" style="padding:20px">Starting the 3D view…</p>';
        try {
          holder.innerHTML = '';
          card3d = await mountQrCard(holder, STATE.canvas);
        } catch (e) {
          holder.innerHTML = '<div class="empty-state"><p>The 3D view needs WebGL. The 2D preview works everywhere.</p></div>';
        }
      }
    };
    v2.addEventListener('click', () => {
      v3.setAttribute('aria-pressed', 'false');
      v2.setAttribute('aria-pressed', 'true');
      holder.hidden = true;
      $('#qr-preview', el).hidden = false;
    });
    v3.addEventListener('click', show3d);

    // Export
    const baseName = () => `qr-${STATE.type}-${new Date().toISOString().slice(0, 10)}`;
    const record = (kind) => store.addHistory({ type: 'qr-gen', label: `${typeById(STATE.type).label} (${kind})`, preview: STATE.type === 'wifi' ? 'Wi-Fi network' : STATE.type === 'upi' ? 'UPI payment' : STATE.type === 'url' ? (() => { try { return new URL(STATE.payload).hostname; } catch (e) { return 'web address'; } })() : typeById(STATE.type).label });
    const exportSized = async () => {
      const size = Number($('#ex-size', el).value);
      return renderQr(STATE.payload, { ...STATE.style, size }, size);
    };
    $('#ex-png', el).addEventListener('click', async () => {
      const c = await exportSized();
      const blob = await canvasToBlob(c, 'image/png');
      download(`${baseName()}.png`, blob);
      record('PNG');
      toast('PNG downloaded', 'ok', 'download');
      burst(window.innerWidth / 2, window.innerHeight / 3);
    });
    $('#ex-jpg', el).addEventListener('click', async () => {
      const c = await exportSized();
      const flat = document.createElement('canvas');
      flat.width = c.width;
      flat.height = c.height;
      const ctx = flat.getContext('2d');
      ctx.fillStyle = STATE.style.transparent ? '#ffffff' : STATE.style.bg;
      ctx.fillRect(0, 0, flat.width, flat.height);
      ctx.drawImage(c, 0, 0);
      download(`${baseName()}.jpg`, await canvasToBlob(flat, 'image/jpeg', 0.95));
      record('JPG');
      toast('JPG downloaded', 'ok', 'download');
    });
    $('#ex-svg', el).addEventListener('click', async () => {
      await ensure('vendor/qr-code-styling.js');
      const svg = await renderQrSvg(STATE.payload, { ...STATE.style }, 1024);
      downloadText(`${baseName()}.svg`, svg, 'image/svg+xml');
      record('SVG');
      toast('SVG downloaded (a vector: it prints sharp at any size)', 'ok', 'download');
    });
    $('#ex-pdf', el).addEventListener('click', async () => {
      const mm = Number($('#ex-mm', el).value);
      const c = await renderQr(STATE.payload, { ...STATE.style }, 1200);
      const flat = document.createElement('canvas');
      flat.width = c.width;
      flat.height = c.height;
      const ctx = flat.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, flat.width, flat.height);
      ctx.drawImage(c, 0, 0);
      const jpeg = new Uint8Array(await (await canvasToBlob(flat, 'image/jpeg', 0.95)).arrayBuffer());
      const pdf = buildPdf([{ widthMm: mm + 10, heightMm: mm + 10, x: 5, y: 5, w: mm, h: mm, imgW: flat.width, imgH: flat.height, jpeg }]);
      download(`${baseName()}-${mm}mm.pdf`, new Blob([pdf], { type: 'application/pdf' }));
      record('PDF');
      toast(`Print-ready PDF (${mm} mm) downloaded`, 'ok', 'download');
    });
    $('#ex-copy', el).addEventListener('click', () => copyText(STATE.payload, 'Content copied'));

    drawFields();
    refresh();
    const cleanupTilt = [];
    el.querySelectorAll('.panel.edge').forEach((p) => cleanupTilt.push(tilt(p, 2)));
    return () => {
      card3d?.dispose();
      card3d = null;
      cleanupTilt.forEach((f) => f());
      runId++;
    };
  },
};
