/* Bulk barcodes: a CSV becomes barcode images in a ZIP, plus an optional label sheet PDF and a report. */
import { FORMATS, validateBarcode, formatById } from '../engines/formats.js';
import { parseCsv, toRecords } from '../engines/csv.js';
import { renderBarcodeCanvas, labelCanvas, ensureBwip } from '../app/barcode-render.js';
import { icon, esc, $, toast, download, canvasToBlob } from '../app/ui.js';
import { ensure } from '../app/loader.js';
import { buildPdf } from '../engines/pdf.js';

const MAX_ROWS = 500;

export default {
  title: 'Bulk barcodes',
  mount(el) {
    el.innerHTML = `
      <div class="module-head"><span class="icon-badge">${icon('layers')}</span><div><h1>Bulk barcodes</h1><p>From a CSV file to barcode images, label pages and a report.</p></div></div>
      <div class="tabs" role="tablist" aria-label="Barcode sections">
        <a class="tab" role="tab" href="#/barcode">${icon('barcode')}Create</a>
        <a class="tab" role="tab" href="#/barcode/scan">${icon('scan-line')}Scan</a>
        <a class="tab" role="tab" aria-current="page" href="#/barcode/bulk">${icon('layers')}Bulk</a>
      </div>
      <div class="stack">
        <section class="panel">
          <div class="panel-title"><h2>1 · Upload a CSV</h2>${icon('upload')}</div>
          <label class="dropzone" id="bb-drop" tabindex="0"><strong>Drop a .csv file here</strong><span class="muted">First row is the headings. Up to ${MAX_ROWS} rows.</span><input id="bb-file" type="file" accept=".csv,.txt,text/csv" hidden></label>
          <p class="small" style="margin-top:12px"><a href="assets/samples/barcodes.csv" download>Download a sample file</a></p>
          <p class="error-text" id="bb-error" role="alert"></p>
        </section>
        <section class="panel" id="bb-map" hidden>
          <div class="panel-title"><h2>2 · Map the columns</h2>${icon('list-tree')}</div>
          <div class="form-grid">
            <label class="field"><span>Barcode value column</span><select class="select" id="bb-value"></select></label>
            <label class="field"><span>Format column (optional)</span><select class="select" id="bb-format-col"></select></label>
            <label class="field"><span>Default format</span><select class="select" id="bb-default">${FORMATS.map((f) => `<option value="${f.id}"${f.id === 'code128' ? ' selected' : ''}>${esc(f.label)}</option>`).join('')}</select></label>
            <label class="field"><span>Product name column (optional)</span><select class="select" id="bb-name"></select></label>
            <label class="field"><span>Price column (optional)</span><select class="select" id="bb-price"></select></label>
            <label class="check wide"><input type="checkbox" id="bb-labels" checked> Also make a label sheet PDF, one label per page (50 × 30 mm)</label>
          </div>
          <div class="table-wrap" tabindex="0" role="region" aria-label="CSV preview" style="margin-top:14px"><table class="table" id="bb-table"></table></div>
          <div class="row" style="margin-top:14px"><button class="btn primary" id="bb-go" disabled>${icon('download')}Generate ZIP</button><span class="small muted" id="bb-count"></span></div>
          <div class="meter" style="margin-top:12px" id="bb-meter-wrap" hidden><span id="bb-meter"></span></div>
          <p class="small" id="bb-msg" role="status" aria-live="polite"></p>
        </section>
      </div>`;

    let records = [];
    const readFile = async (f) => {
      $('#bb-error', el).textContent = '';
      if (f.size > 2 * 1024 * 1024) return ($('#bb-error', el).textContent = 'That file is larger than 2 MB. Split it into smaller files.');
      const table = toRecords(parseCsv(await f.text()).rows);
      if (!table.records.length) return ($('#bb-error', el).textContent = 'No rows found after the heading row.');
      records = table.records.slice(0, MAX_ROWS);
      const opts = table.headers.map((h) => `<option>${esc(h)}</option>`).join('');
      $('#bb-value', el).innerHTML = opts;
      $('#bb-format-col', el).innerHTML = '<option value="">— none —</option>' + opts;
      $('#bb-name', el).innerHTML = '<option value="">— none —</option>' + opts;
      $('#bb-price', el).innerHTML = '<option value="">— none —</option>' + opts;
      const g = (re) => table.headers.find((h) => re.test(h));
      $('#bb-value', el).value = g(/barcode|value|code|sku|ean|upc|isbn|number/i) || table.headers[0];
      if (g(/format|type/i)) $('#bb-format-col', el).value = g(/format|type/i);
      if (g(/name|product|title/i)) $('#bb-name', el).value = g(/name|product|title/i);
      if (g(/price/i)) $('#bb-price', el).value = g(/price/i);
      $('#bb-map', el).hidden = false;
      preview();
    };

    const validRows = () => records.map((r, i) => {
      const fmt = $('#bb-format-col', el).value ? (r[$('#bb-format-col', el).value] || '').trim().toLowerCase().replace(/[\s_-]/g, '') : '';
      const named = fmt ? FORMATS.find((f) => f.id === fmt || f.label.toLowerCase().replace(/[\s()-]/g, '').startsWith(fmt)) : null;
      const id = named ? named.id : $('#bb-default', el).value;
      const v = validateBarcode(id, r[$('#bb-value', el).value]);
      return { row: i + 2, name: $('#bb-name', el).value ? r[$('#bb-name', el).value] : '', price: $('#bb-price', el).value ? r[$('#bb-price', el).value] : '', raw: r[$('#bb-value', el).value], v, format: id };
    });

    const preview = () => {
      const rows = validRows();
      const ok = rows.filter((x) => x.v.ok).length;
      $('#bb-count', el).textContent = `${ok} of ${rows.length} rows are valid`;
      $('#bb-go', el).disabled = ok === 0;
      $('#bb-table', el).innerHTML = `<thead><tr><th>Row</th><th>Format</th><th>Value</th><th>Status</th></tr></thead><tbody>${rows.slice(0, 40).map((x) => `<tr><td>${x.row}</td><td>${esc(formatById(x.format).label)}</td><td class="mono small">${esc(x.v.ok ? x.v.text : x.raw)}</td><td class="${x.v.ok ? 'ok' : 'bad'}">${x.v.ok ? 'Valid' + (x.v.notes.length ? ' · check digit added' : '') : esc(x.v.error)}</td></tr>`).join('')}</tbody>`;
    };

    const file = $('#bb-file', el);
    const drop = $('#bb-drop', el);
    file.addEventListener('change', () => file.files[0] && readFile(file.files[0]));
    drop.addEventListener('click', (e) => { e.preventDefault(); file.click(); });
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => e.dataTransfer.files[0] && readFile(e.dataTransfer.files[0]));
    ['#bb-value', '#bb-format-col', '#bb-default', '#bb-name', '#bb-price'].forEach((s) => $(s, el).addEventListener('change', preview));

    $('#bb-go', el).addEventListener('click', async () => {
      const btn = $('#bb-go', el);
      btn.disabled = true;
      const msg = $('#bb-msg', el);
      const meterWrap = $('#bb-meter-wrap', el);
      const meter = $('#bb-meter', el);
      meterWrap.hidden = false;
      try {
        await Promise.all([ensure('vendor/jszip.min.js'), ensureBwip()]);
        const rows = validRows();
        const valid = rows.filter((x) => x.v.ok);
        const zip = new window.JSZip();
        const report = ['row,name,value,format,status,note'];
        const labelsOn = $('#bb-labels', el).checked;
        const pages = [];
        for (let i = 0; i < valid.length; i += 1) {
          const x = valid[i];
          const canvas = await renderBarcodeCanvas(x.v, { scale: 3, height: 12 });
          const name = `${String(i + 1).padStart(3, '0')}-${x.v.bcid}-${x.v.text}`.replace(/[^A-Za-z0-9._-]+/g, '_');
          zip.file(`${name}.png`, await canvasToBlob(canvas, 'image/png'));
          report.push(`${x.row},"${x.name}",${x.v.text},${x.format},generated,${x.v.notes.join(' ').replace(/,/g, ';')}`);
          if (labelsOn) {
            const lc = labelCanvas(canvas, { widthMm: 50, heightMm: 30, product: x.name, price: x.price });
            pages.push({ widthMm: 50, heightMm: 30, x: 0, y: 0, w: 50, h: 30, imgW: lc.width, imgH: lc.height, jpeg: new Uint8Array(await (await canvasToBlob(lc, 'image/jpeg', 0.95)).arrayBuffer()) });
          }
          if (meter.isConnected) meter.style.width = `${Math.round(((i + 1) / valid.length) * 100)}%`;
          msg.textContent = `Rendering ${i + 1} of ${valid.length}…`;
          await new Promise((r) => setTimeout(r, 0));
        }
        for (const x of rows.filter((r) => !r.v.ok)) report.push(`${x.row},"${x.name}","${String(x.raw).replace(/"/g, "'")}",${x.format},skipped,"${x.v.error.replace(/"/g, "'")}"`);
        zip.file('report.csv', report.join('\n') + '\n');
        if (labelsOn && pages.length) zip.file('labels-50x30mm.pdf', buildPdf(pages));
        download(`barcodes-${new Date().toISOString().slice(0, 10)}.zip`, await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }));
        msg.className = 'ok-text';
        msg.textContent = `Done: ${valid.length} barcode images${labelsOn ? ' and a label PDF' : ''}, with report.csv.`;
        toast('ZIP downloaded', 'ok', 'download');
      } catch (e) {
        msg.className = 'error-text';
        msg.textContent = e.message || 'Something went wrong while generating the barcodes.';
      } finally {
        btn.disabled = false;
        setTimeout(() => { if (meterWrap.isConnected) { meterWrap.hidden = true; meter.style.width = '0%'; } }, 1200);
      }
    });
    return () => { records = []; };
  },
};
