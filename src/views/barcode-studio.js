/* Barcode Studio: 14 formats with validation, a live preview, 3D bars, labels and exports, and saved products. */
import { FORMATS, validateBarcode, formatById } from '../engines/formats.js';
import { renderBarcodeCanvas, renderBarcodeSvg, labelCanvas, ensureBwip } from '../app/barcode-render.js';
import { icon, esc, $, $$, toast, download, downloadText, canvasToBlob, debounce, burst, copyText } from '../app/ui.js';
import { store } from '../app/store.js';
import { buildPdf } from '../engines/pdf.js';
import { mountBars } from '../3d/barcode3d.js';

const STATE = { format: 'ean13', value: '400638133393', bar: 12, scale: 3, showText: true, barColor: '#000000', bg: '#ffffff', name: '', price: '', serial: '', label: '50x30' };
const LABELS = { '40x25': [40, 25], '50x30': [50, 30], '60x40': [60, 40], '100x50': [100, 50], '100x150': [100, 150] };
let bars3d = null;

export default {
  title: 'Barcode Studio',
  mount(el) {
    const groups = [...new Set(FORMATS.map((f) => f.group))];
    el.innerHTML = `
      <div class="module-head"><span class="icon-badge">${icon('barcode')}</span><div><h1>Barcode Studio</h1><p>Make barcodes that check themselves, print labels, and save products.</p></div></div>
      <div class="tabs" role="tablist" aria-label="Barcode sections">
        <a class="tab" role="tab" aria-current="page" href="#/barcode">${icon('barcode')}Create</a>
        <a class="tab" role="tab" href="#/barcode/scan">${icon('scan-line')}Scan</a>
        <a class="tab" role="tab" href="#/barcode/bulk">${icon('layers')}Bulk</a>
      </div>
      <div class="qr-layout">
        <div class="stack">
          <section class="panel">
            <div class="panel-title"><h2>1 · Value</h2>${icon('type')}</div>
            <div class="form-grid">
              <label class="field"><span>Format</span><select class="select" id="bc-format">${groups.map((g) => `<optgroup label="${esc(g)}">${FORMATS.filter((f) => f.group === g).map((f) => `<option value="${f.id}"${f.id === STATE.format ? ' selected' : ''}>${esc(f.label)}</option>`).join('')}</optgroup>`).join('')}</select></label>
              <label class="field"><span>Value</span><input class="input mono" id="bc-value" value="${esc(STATE.value)}" autocomplete="off"></label>
            </div>
            <p id="bc-msg" class="small" role="status" aria-live="polite" style="margin-top:10px"></p>
            <p class="hint" id="bc-hint"></p>
            <div class="quick-chips" style="margin-top:10px"><button type="button" id="bc-example">${icon('wand')}Use an example</button></div>
          </section>
          <section class="panel">
            <div class="panel-title"><h2>2 · Look</h2>${icon('palette')}</div>
            <div class="form-grid">
              <label class="field"><span>Bar height: <b id="bc-bar-out">${STATE.bar}</b> mm</span><input class="range" type="range" id="bc-bar" min="4" max="30" value="${STATE.bar}"></label>
              <label class="field"><span>Module width: <b id="bc-scale-out">${STATE.scale}</b></span><input class="range" type="range" id="bc-scale" min="1" max="6" value="${STATE.scale}"></label>
              <label class="check"><input type="checkbox" id="bc-text"${STATE.showText ? ' checked' : ''}> Print the number under the bars</label>
              <label class="field"><span>Bar colour</span><input type="color" id="bc-barcolor" value="${STATE.barColor}"></label>
              <label class="field"><span>Background</span><input type="color" id="bc-bg" value="${STATE.bg}"></label>
            </div>
          </section>
          <section class="panel">
            <div class="panel-title"><h2>3 · Label</h2>${icon('tag')}</div>
            <div class="form-grid">
              <label class="field"><span>Product name</span><input class="input" id="bc-name" maxlength="60" value="${esc(STATE.name)}" placeholder="Cold Coffee 250 ml"></label>
              <label class="field"><span>Price</span><input class="input" id="bc-price" maxlength="20" value="${esc(STATE.price)}" placeholder="₹120"></label>
              <label class="field"><span>Serial or batch</span><input class="input" id="bc-serial" maxlength="30" value="${esc(STATE.serial)}" placeholder="SN-0001"></label>
              <label class="field"><span>Label size</span><select class="select" id="bc-label">${Object.keys(LABELS).map((k) => `<option value="${k}"${k === STATE.label ? ' selected' : ''}>${k.replace('x', ' × ')} mm</option>`).join('')}</select></label>
            </div>
          </section>
        </div>

        <aside class="stack">
          <section class="panel edge">
            <div class="panel-title"><h2>Preview</h2><div class="seg" role="group" aria-label="Preview mode"><button type="button" id="bc-2d" aria-pressed="true">Image</button><button type="button" id="bc-3d" aria-pressed="false">3D bars</button></div></div>
            <div class="qr-preview" id="bc-preview" style="min-height:220px"><p class="muted">Enter a valid value to see the barcode.</p></div>
            <div id="bc-3d-holder" class="stage-3d" hidden></div>
            <h3 style="margin-top:14px">Label</h3>
            <div class="qr-preview" id="bc-label-preview" style="min-height:160px"><p class="muted small">The label appears here once the barcode is valid.</p></div>
          </section>
          <section class="panel">
            <div class="panel-title"><h2>Export</h2>${icon('download')}</div>
            <div class="row">
              <button class="btn primary" id="bc-png" disabled>${icon('download')}PNG</button>
              <button class="btn" id="bc-svg" disabled>SVG</button>
              <button class="btn" id="bc-pdf" disabled>PDF</button>
              <button class="btn" id="bc-label-png" disabled>Label PNG (300 dpi)</button>
              <button class="btn" id="bc-label-pdf" disabled>Label PDF</button>
            </div>
            <div class="row" style="margin-top:12px">
              <button class="btn" id="bc-save" disabled>${icon('bookmark')}Save as product</button>
              <button class="btn ghost" id="bc-copy" disabled>${icon('copy')}Copy value</button>
            </div>
            <p class="hint" style="margin-top:10px">Check digits are added automatically when they are missing. Test-scan a printed barcode before you rely on it.</p>
          </section>
        </aside>
      </div>
      <section class="panel" style="margin-top:20px">
        <div class="panel-title"><h2>Saved products</h2>${icon('list-tree')}</div>
        <div id="products"></div>
      </section>`;

    let current = null;
    let runId = 0;
    const readOptions = () => {
      STATE.bar = Number($('#bc-bar', el).value);
      STATE.scale = Number($('#bc-scale', el).value);
      STATE.showText = $('#bc-text', el).checked;
      STATE.barColor = $('#bc-barcolor', el).value;
      STATE.bg = $('#bc-bg', el).value;
      STATE.name = $('#bc-name', el).value;
      STATE.price = $('#bc-price', el).value;
      STATE.serial = $('#bc-serial', el).value;
      STATE.label = $('#bc-label', el).value;
      $('#bc-bar-out', el).textContent = STATE.bar;
      $('#bc-scale-out', el).textContent = STATE.scale;
    };

    const refresh = debounce(async () => {
      if (!el.isConnected) return;
      const id = ++runId;
      readOptions();
      const f = formatById(STATE.format);
      $('#bc-hint', el).textContent = f ? f.hint : '';
      const v = validateBarcode(STATE.format, STATE.value);
      const ids = ['#bc-png', '#bc-svg', '#bc-pdf', '#bc-label-png', '#bc-label-pdf', '#bc-save', '#bc-copy'];
      if (!v.ok) {
        $('#bc-msg', el).className = 'error-text';
        $('#bc-msg', el).textContent = v.error;
        ids.forEach((s) => ($(s, el).disabled = true));
        $('#bc-preview', el).innerHTML = '<p class="muted">Enter a valid value to see the barcode.</p>';
        current = null;
        return;
      }
      $('#bc-msg', el).className = 'ok-text';
      $('#bc-msg', el).textContent = `Valid ${v.label}: encoded as ${v.text}. ${v.notes.join(' ')}`.trim();
      try {
        await ensureBwip();
        const canvas = await renderBarcodeCanvas(v, { scale: STATE.scale, height: STATE.bar, showText: STATE.showText, barColor: STATE.barColor, background: STATE.bg });
        if (id !== runId || !el.isConnected) return;
        const svg = await renderBarcodeSvg(v, { scale: STATE.scale, height: STATE.bar, showText: STATE.showText, barColor: STATE.barColor, background: STATE.bg });
        if (id !== runId || !el.isConnected) return;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `${v.label} barcode for ${v.display}`);
        canvas.style.maxWidth = '100%';
        canvas.style.height = 'auto';
        $('#bc-preview', el).innerHTML = '';
        $('#bc-preview', el).append(canvas);
        const [lw, lh] = LABELS[STATE.label];
        const label = labelCanvas(canvas, { widthMm: lw, heightMm: lh, product: STATE.name, price: STATE.price, serial: STATE.serial });
        label.style.maxWidth = '100%';
        label.style.height = 'auto';
        $('#bc-label-preview', el).innerHTML = '';
        $('#bc-label-preview', el).append(label);
        current = { v, canvas, svg, label };
        ids.forEach((s) => ($(s, el).disabled = false));
        if (bars3d) bars3d.setSvg(svg);
      } catch (e) {
        if (el.isConnected) $('#bc-preview', el).innerHTML = `<p class="error-text">${esc(e.message)}</p>`;
      }
    }, 140);

    const update = (ev) => {
      if (ev && ev.target && ev.target.id === 'bc-format') {
        STATE.format = ev.target.value;
        const f = formatById(STATE.format);
        STATE.value = f.example;
        $('#bc-value', el).value = f.example;
      }
      STATE.value = $('#bc-value', el).value;
      refresh();
    };
    $('#bc-format', el).addEventListener('change', update);
    $('#bc-value', el).addEventListener('input', update);
    $('#bc-example', el).addEventListener('click', () => {
      const f = formatById(STATE.format);
      $('#bc-value', el).value = f.example;
      update();
    });
    el.querySelectorAll('.panel input, .panel select').forEach((c) => {
      if (['bc-format', 'bc-value'].includes(c.id)) return;
      c.addEventListener('input', refresh);
      c.addEventListener('change', refresh);
    });

    const two = $('#bc-2d', el);
    const three = $('#bc-3d', el);
    three.addEventListener('click', async () => {
      two.setAttribute('aria-pressed', 'false');
      three.setAttribute('aria-pressed', 'true');
      $('#bc-preview', el).hidden = true;
      $('#bc-3d-holder', el).hidden = false;
      if (!bars3d && current) {
        try {
          bars3d = await mountBars($('#bc-3d-holder', el), current.svg);
        } catch (e) {
          $('#bc-3d-holder', el).innerHTML = '<div class="empty-state"><p>The 3D view needs WebGL. The image view works everywhere.</p></div>';
        }
      }
    });
    two.addEventListener('click', () => {
      three.setAttribute('aria-pressed', 'false');
      two.setAttribute('aria-pressed', 'true');
      $('#bc-3d-holder', el).hidden = true;
      $('#bc-preview', el).hidden = false;
    });

    const base = () => `barcode-${current.v.bcid}-${current.v.text}`;
    const hist = (kind) => store.addHistory({ type: 'barcode-gen', label: `${current.v.label} (${kind})`, preview: current.v.display });
    $('#bc-png', el).addEventListener('click', async () => {
      const big = await renderBarcodeCanvas(current.v, { scale: STATE.scale * 2, height: STATE.bar * 2, showText: STATE.showText, barColor: STATE.barColor, background: STATE.bg });
      download(`${base()}.png`, await canvasToBlob(big, 'image/png'));
      hist('PNG');
      toast('PNG downloaded', 'ok', 'download');
    });
    $('#bc-svg', el).addEventListener('click', () => {
      downloadText(`${base()}.svg`, current.svg, 'image/svg+xml');
      hist('SVG');
      toast('SVG downloaded', 'ok', 'download');
    });
    $('#bc-pdf', el).addEventListener('click', async () => {
      const big = await renderBarcodeCanvas(current.v, { scale: 6, height: STATE.bar * 2, showText: STATE.showText, barColor: STATE.barColor, background: STATE.bg });
      const flat = document.createElement('canvas');
      flat.width = big.width;
      flat.height = big.height;
      const ctx = flat.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, flat.width, flat.height);
      ctx.drawImage(big, 0, 0);
      const jpeg = new Uint8Array(await (await canvasToBlob(flat, 'image/jpeg', 0.95)).arrayBuffer());
      const wmm = 90;
      const hmm = (flat.height / flat.width) * wmm;
      download(`${base()}.pdf`, new Blob([buildPdf([{ widthMm: wmm + 10, heightMm: hmm + 10, x: 5, y: 5, w: wmm, h: hmm, imgW: flat.width, imgH: flat.height, jpeg }])], { type: 'application/pdf' }));
      hist('PDF');
      toast('PDF downloaded', 'ok', 'download');
    });
    const labelFull = () => {
      const [lw, lh] = LABELS[STATE.label];
      return labelCanvas(current.canvas, { widthMm: lw, heightMm: lh, product: STATE.name, price: STATE.price, serial: STATE.serial });
    };
    $('#bc-label-png', el).addEventListener('click', async () => {
      download(`label-${current.v.text}.png`, await canvasToBlob(labelFull(), 'image/png'));
      hist('label PNG');
      toast('Label PNG downloaded (300 dpi)', 'ok', 'download');
    });
    $('#bc-label-pdf', el).addEventListener('click', async () => {
      const [lw, lh] = LABELS[STATE.label];
      const lc = labelFull();
      const jpeg = new Uint8Array(await (await canvasToBlob(lc, 'image/jpeg', 0.95)).arrayBuffer());
      download(`label-${current.v.text}-${STATE.label}.pdf`, new Blob([buildPdf([{ widthMm: lw, heightMm: lh, x: 0, y: 0, w: lw, h: lh, imgW: lc.width, imgH: lc.height, jpeg }])], { type: 'application/pdf' }));
      hist('label PDF');
      toast('Label PDF downloaded', 'ok', 'download');
    });
    $('#bc-save', el).addEventListener('click', () => {
      const name = STATE.name || current.v.label + ' ' + current.v.display;
      const list = store.get('products', []);
      if (list.some((p) => p.value === current.v.text && p.format === STATE.format)) {
        toast('That value is already saved as a product', 'bad', 'info');
        return;
      }
      store.set('products', [...list, { id: Date.now(), name, value: current.v.text, format: STATE.format, price: STATE.price, serial: STATE.serial, stock: 0, status: 'active', createdAt: Date.now() }]);
      hist('saved');
      toast('Saved as a product', 'ok', 'bookmark');
      renderProducts();
    });
    $('#bc-copy', el).addEventListener('click', () => copyText(current.v.text, 'Value copied'));

    function renderProducts() {
      const list = store.get('products', []);
      const box = $('#products', el);
      if (!list.length) {
        box.innerHTML = '<p class="muted small">No products yet. Use “Save as product” above. Products are kept only on this device.</p>';
        return;
      }
      box.innerHTML = `<div class="table-wrap" tabindex="0" role="region" aria-label="Saved products"><table class="table"><thead><tr><th>Name</th><th>Format</th><th>Value</th><th>Price</th><th>Stock</th><th></th></tr></thead><tbody>${list.map((p) => `
        <tr data-id="${p.id}"><td>${esc(p.name)}</td><td>${esc(formatById(p.format)?.label || p.format)}</td><td class="mono small">${esc(p.value)}</td><td>${esc(p.price || '—')}</td>
        <td><input class="input" type="number" min="0" value="${p.stock}" data-stock style="width:90px" aria-label="Stock for ${esc(p.name)}"></td>
        <td><button class="btn small danger" data-del>${icon('trash-2')}Delete</button></td></tr>`).join('')}</tbody></table></div>`;
      box.querySelectorAll('[data-stock]').forEach((i) => i.addEventListener('change', () => {
        const id = Number(i.closest('tr').dataset.id);
        store.set('products', store.get('products', []).map((p) => (p.id === id ? { ...p, stock: Math.max(0, Number(i.value) || 0) } : p)));
        toast('Stock updated', 'ok', 'check');
      }));
      box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
        const id = Number(b.closest('tr').dataset.id);
        if (!confirm('Delete this saved product?')) return;
        store.set('products', store.get('products', []).filter((p) => p.id !== id));
        renderProducts();
      }));
    }

    renderProducts();
    refresh();
    return () => {
      bars3d?.dispose();
      bars3d = null;
      runId++;
    };
  },
};
