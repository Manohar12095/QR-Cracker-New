/* Bulk QR: a CSV of values becomes a ZIP of styled QR images, with a report of what was skipped and why. */
import { buildPayload } from '../engines/payloads.js';
import { parseCsv, toRecords } from '../engines/csv.js';
import { renderQr, defaultStyle, PRESETS, applyPreset } from '../app/qr-render.js';
import { icon, esc, $, toast, download, canvasToBlob } from '../app/ui.js';
import { ensure } from '../app/loader.js';

const MAX_ROWS = 500;
const MAPS = { url: 'url', text: 'text', phone: 'phone', email: 'to' };

export default {
  title: 'Bulk QR',
  mount(el) {
    el.innerHTML = `
      <div class="module-head"><span class="icon-badge">${icon('layers')}</span><div><h1>Bulk QR</h1><p>From a CSV file to a ZIP of QR images, one per row, with a report.</p></div></div>
      <div class="tabs" role="tablist" aria-label="QR sections">
        <a class="tab" role="tab" href="#/qr">${icon('qr-code')}Create</a>
        <a class="tab" role="tab" href="#/qr/scan">${icon('scan')}Scan</a>
        <a class="tab" role="tab" aria-current="page" href="#/qr/bulk">${icon('layers')}Bulk</a>
      </div>
      <div class="stack">
        <section class="panel">
          <div class="panel-title"><h2>1 · Upload a CSV</h2>${icon('upload')}</div>
          <label class="dropzone" id="csv-drop" tabindex="0"><strong>Drop a .csv file here</strong><span class="muted">First row is the headings. Up to ${MAX_ROWS} rows.</span><input id="csv-file" type="file" accept=".csv,.txt,text/csv" hidden></label>
          <p class="small" style="margin-top:12px"><a href="assets/samples/qr.csv" download>Download a sample file</a></p>
          <p class="error-text" id="csv-error" role="alert"></p>
        </section>
        <section class="panel" id="map-panel" hidden>
          <div class="panel-title"><h2>2 · Map the columns</h2>${icon('list-tree')}</div>
          <div class="form-grid">
            <label class="field"><span>Content column</span><select class="select" id="map-content"></select></label>
            <label class="field"><span>Kind of content</span><select class="select" id="map-type"><option value="url">Web address</option><option value="text">Plain text</option><option value="phone">Phone number</option><option value="email">E-mail address</option></select></label>
            <label class="field"><span>File name column (optional)</span><select class="select" id="map-name"></select></label>
            <label class="field"><span>Style</span><select class="select" id="map-style">${PRESETS.map((p) => `<option value="${p.id}">${esc(p.label)}</option>`).join('')}</select></label>
          </div>
          <div class="table-wrap" tabindex="0" role="region" aria-label="CSV preview" style="margin-top:14px"><table class="table" id="preview-table"></table></div>
          <div class="row" style="margin-top:14px">
            <button class="btn primary" id="gen-zip" disabled>${icon('download')}Generate ZIP</button>
            <span class="small muted" id="gen-count"></span>
          </div>
          <div class="meter" style="margin-top:12px" id="gen-meter-wrap" hidden><span id="gen-meter"></span></div>
          <p class="small" id="gen-msg" role="status" aria-live="polite"></p>
        </section>
      </div>`;

    let table = null;
    let rows = [];
    const drop = $('#csv-drop', el);
    const file = $('#csv-file', el);

    const readFile = async (f) => {
      $('#csv-error', el).textContent = '';
      if (f.size > 2 * 1024 * 1024) return ($('#csv-error', el).textContent = 'That file is larger than 2 MB. Split it into smaller files.');
      const text = await f.text();
      const parsed = parseCsv(text);
      table = toRecords(parsed.rows);
      if (table.records.length === 0) return ($('#csv-error', el).textContent = 'No rows found after the heading row.');
      if (table.records.length > MAX_ROWS) toast(`Only the first ${MAX_ROWS} rows will be used.`, 'bad', 'info');
      rows = table.records.slice(0, MAX_ROWS);
      $('#map-panel', el).hidden = false;
      const opts = table.headers.map((h) => `<option>${esc(h)}</option>`).join('');
      $('#map-content', el).innerHTML = opts;
      $('#map-name', el).innerHTML = '<option value="">— none (numbered files) —</option>' + opts;
      const guess = table.headers.find((h) => /url|link|content|text|value|phone|email|web/i.test(h));
      if (guess) $('#map-content', el).value = guess;
      const nameGuess = table.headers.find((h) => /name|title|label|id/i.test(h));
      if (nameGuess) $('#map-name', el).value = nameGuess;
      preview();
      toast(`${rows.length} rows read`, 'ok', 'check');
    };

    const mapped = () => {
      const col = $('#map-content', el).value;
      const type = $('#map-type', el).value;
      return rows.map((r, i) => {
        const field = MAPS[type];
        const built = buildPayload(type, { [field]: r[col] });
        return { row: i + 2, name: $('#map-name', el).value ? r[$('#map-name', el).value] : '', input: r[col], ...built };
      });
    };

    const preview = () => {
      const m = mapped();
      const ok = m.filter((x) => x.ok).length;
      $('#gen-count', el).textContent = `${ok} of ${m.length} rows are valid`;
      $('#gen-zip', el).disabled = ok === 0;
      $('#preview-table', el).innerHTML = `<thead><tr><th>Row</th><th>Status</th><th>Name</th><th>Content</th></tr></thead><tbody>${m.slice(0, 40).map((x) => `<tr><td>${x.row}</td><td class="${x.ok ? 'ok' : 'bad'}">${x.ok ? 'Valid' : esc(x.error)}</td><td>${esc(x.name)}</td><td class="mono small">${esc(x.ok ? x.payload : x.input)}</td></tr>`).join('')}</tbody>`;
    };

    file.addEventListener('change', () => file.files[0] && readFile(file.files[0]));
    drop.addEventListener('click', (e) => { e.preventDefault(); file.click(); });
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => e.dataTransfer.files[0] && readFile(e.dataTransfer.files[0]));
    ['#map-content', '#map-type', '#map-name'].forEach((s) => $(s, el).addEventListener('change', preview));

    $('#gen-zip', el).addEventListener('click', async () => {
      const btn = $('#gen-zip', el);
      btn.disabled = true;
      const valid = mapped().filter((x) => x.ok);
      const meterWrap = $('#gen-meter-wrap', el);
      const meter = $('#gen-meter', el);
      meterWrap.hidden = false;
      const msg = $('#gen-msg', el);
      try {
        await ensure('vendor/jszip.min.js');
        const zip = new window.JSZip();
        const style = applyPreset(defaultStyle(), PRESETS.find((p) => p.id === $('#map-style', el).value));
        const report = ['row,name,content,status,note'];
        const seen = new Set();
        for (let i = 0; i < valid.length; i += 1) {
          const x = valid[i];
          const dupe = seen.has(x.payload);
          seen.add(x.payload);
          const base = (x.name ? String(x.name).replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 40) : 'qr') + '-' + String(i + 1).padStart(3, '0');
          if (dupe) {
            report.push(`${x.row},"${x.name}","${x.payload}",skipped,"Duplicate content"`);
            continue;
          }
          try {
            const canvas = await renderQr(x.payload, style, 512);
            const blob = await canvasToBlob(canvas, 'image/png');
            zip.file(`${base}.png`, blob);
            report.push(`${x.row},"${x.name}","${x.payload}",generated,""`);
          } catch (e) {
            report.push(`${x.row},"${x.name}","${x.payload}",skipped,"${String(e.message).replace(/"/g, "'")}"`);
          }
          if (meter.isConnected) meter.style.width = `${Math.round(((i + 1) / valid.length) * 100)}%`;
          msg.textContent = `Generating ${i + 1} of ${valid.length}…`;
          await new Promise((r) => setTimeout(r, 0));
        }
        for (const x of mapped().filter((m) => !m.ok)) report.push(`${x.row},"${x.name}","${String(x.input).replace(/"/g, '""')}",skipped,"${x.error.replace(/"/g, "'")}"`);
        zip.file('report.csv', report.join('\n') + '\n');
        const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
        download(`qr-codes-${new Date().toISOString().slice(0, 10)}.zip`, blob);
        msg.className = 'ok-text';
        msg.textContent = `Done: ${valid.length} images in the ZIP, with report.csv listing every row.`;
        toast('ZIP downloaded', 'ok', 'download');
      } catch (e) {
        msg.className = 'error-text';
        msg.textContent = e.message || 'Something went wrong while generating the codes.';
      } finally {
        btn.disabled = false;
        setTimeout(() => { if (meterWrap.isConnected) { meterWrap.hidden = true; meter.style.width = '0%'; } }, 1200);
      }
    });

    return () => { table = null; rows = []; };
  },
};
