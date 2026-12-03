/* Tools: password generator, file hashes, base converter and text statistics. All on this device. */
import { icon, esc, copyText, toast, $, debounce } from '../app/ui.js';
import { digest, sha3Hex } from '../engines/crypto.js';
import { ensure } from '../app/loader.js';

const SETS = {
  lower: 'abcdefghijkmnopqrstuvwxyz',
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  digits: '23456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?',
};
const AMBIGUOUS = /[0OoIl1|]/g;

function passwordFrom(length, classes, avoid) {
  let pool = '';
  for (const k of Object.keys(SETS)) if (classes[k]) pool += avoid ? SETS[k].replace(AMBIGUOUS, '') : SETS[k];
  if (!pool) throw new Error('Choose at least one kind of character.');
  const out = [];
  const random = new Uint32Array(length);
  crypto.getRandomValues(random);
  for (let i = 0; i < length; i += 1) out.push(pool[random[i] % pool.length]);
  return { password: out.join(''), pool: pool.length };
}

function strengthLabel(bits) {
  if (bits < 40) return ['Weak', 'bad'];
  if (bits < 64) return ['Fair', 'warn'];
  if (bits < 90) return ['Strong', 'ok'];
  return ['Very strong', 'ok'];
}

function toBigIntBase(text, base) {
  const digits = '0123456789abcdefghijklmnopqrstuvwxyz'.slice(0, base);
  let n = 0n;
  const b = BigInt(base);
  for (const ch of text.toLowerCase().replace(/[\s_]/g, '')) {
    const v = digits.indexOf(ch);
    if (v < 0) throw new Error(`“${ch}” is not a digit in base ${base}.`);
    n = n * b + BigInt(v);
  }
  return n;
}

export default {
  title: 'Tools',
  mount(el) {
    el.innerHTML = `
      <div class="module-head"><span class="icon-badge">${icon('sliders')}</span><div><h1>Tools</h1><p>Small, useful tools that never leave your device.</p></div></div>
      <div class="tool-grid">
        <section class="panel" id="password">
          <div class="panel-title"><h2>Password generator</h2>${icon('key-round')}</div>
          <label class="field"><span>Length: <b id="pw-len-out">20</b></span><input class="range" id="pw-len" type="range" min="8" max="64" value="20"></label>
          <div class="row" style="margin:12px 0">
            <label class="check"><input type="checkbox" id="pw-lower" checked> Lower case</label>
            <label class="check"><input type="checkbox" id="pw-upper" checked> Upper case</label>
            <label class="check"><input type="checkbox" id="pw-digits" checked> Digits</label>
            <label class="check"><input type="checkbox" id="pw-symbols" checked> Symbols</label>
            <label class="check"><input type="checkbox" id="pw-avoid" checked> Avoid look-alikes (0 O 1 l I)</label>
          </div>
          <div class="output" id="pw-out" aria-live="polite"></div>
          <div class="meter" style="margin:12px 0"><span id="pw-meter"></span></div>
          <p class="small muted" id="pw-info"></p>
          <div class="row"><button class="btn primary" id="pw-gen">${icon('refresh')}Generate</button><button class="btn" id="pw-copy">${icon('copy')}Copy</button></div>
          <p class="hint">Random characters come from the browser's cryptographic generator. The password is never stored or sent anywhere.</p>
        </section>

        <section class="panel" id="hash">
          <div class="panel-title"><h2>File hashes</h2>${icon('hash')}</div>
          <label class="dropzone" id="hash-drop" tabindex="0"><strong>Drop a file here</strong><span class="muted">or choose one. The file is read on this device, up to 300 MB.</span><input id="hash-file" type="file" hidden></label>
          <div id="hash-out" class="stack" style="margin-top:14px"></div>
          <label class="field" style="margin-top:12px"><span>Expected hash (optional)</span><input class="input" id="hash-expect" placeholder="Paste a hash to compare"></label>
          <p class="hint" id="hash-verdict"></p>
        </section>

        <section class="panel" id="base">
          <div class="panel-title"><h2>Base converter</h2>${icon('binary')}</div>
          <div class="form-grid">
            <label class="field"><span>Number</span><input class="input mono" id="base-in" value="255" autocomplete="off"></label>
            <label class="field"><span>Its base (2–36)</span><input class="input" id="base-from" type="number" min="2" max="36" value="10"></label>
          </div>
          <div id="base-out" class="stack" style="margin-top:14px"></div>
        </section>

        <section class="panel" id="text">
          <div class="panel-title"><h2>Text statistics</h2>${icon('type')}</div>
          <textarea class="textarea" id="text-in" placeholder="Paste or type text…" rows="6"></textarea>
          <div id="text-out" class="stat-grid" style="margin-top:14px"></div>
          <p class="hint">Reading time assumes 200 words a minute. UTF-8 bytes show how big the text is as a file.</p>
        </section>
      </div>`;

    // Password
    const len = $('#pw-len', el);
    const out = $('#pw-out', el);
    const generate = () => {
      const n = Number(len.value);
      $('#pw-len-out', el).textContent = n;
      try {
        const classes = { lower: $('#pw-lower', el).checked, upper: $('#pw-upper', el).checked, digits: $('#pw-digits', el).checked, symbols: $('#pw-symbols', el).checked };
        const { password, pool } = passwordFrom(n, classes, $('#pw-avoid', el).checked);
        const bits = Math.round(n * Math.log2(pool));
        const [label, kind] = strengthLabel(bits);
        out.textContent = password;
        out.classList.remove('empty');
        $('#pw-meter', el).style.width = `${Math.min(100, (bits / 128) * 100)}%`;
        $('#pw-info', el).innerHTML = `Entropy about <b>${bits} bits</b> · <span class="chip ${kind}">${label}</span>`;
      } catch (e) {
        out.textContent = e.message;
        out.classList.add('empty');
      }
    };
    len.addEventListener('input', generate);
    el.querySelectorAll('#pw-lower, #pw-upper, #pw-digits, #pw-symbols, #pw-avoid').forEach((c) => c.addEventListener('change', generate));
    $('#pw-gen', el).addEventListener('click', generate);
    $('#pw-copy', el).addEventListener('click', () => {
      const t = out.textContent;
      if (t) copyText(t, 'Password copied. Clear your clipboard when you are done.');
    });
    generate();

    // File hashes
    const drop = $('#hash-drop', el);
    const fileInput = $('#hash-file', el);
    const show = async (file) => {
      if (!window.crypto || !window.crypto.subtle) return toast('File hashing needs HTTPS or localhost in this browser.', 'bad', 'x');
      if (file.size > 300 * 1024 * 1024) return toast('That file is larger than 300 MB.', 'bad', 'x');
      const box = $('#hash-out', el);
      box.innerHTML = `<p class="muted">Reading ${esc(file.name)}…</p>`;
      const buf = await file.arrayBuffer();
      await ensure('vendor/noble-crypto.js').catch(() => {});
      const rows = [
        ['SHA-256', await digest('SHA-256', buf)],
        ['SHA-512', await digest('SHA-512', buf)],
      ];
      try {
        rows.push(['SHA3-256', sha3Hex(256, new Uint8Array(buf))]);
      } catch (e) {
        /* the noble library loads with the cryptography pages; SHA-3 is skipped here if unavailable */
      }
      box.innerHTML = `<p><strong>${esc(file.name)}</strong> · ${(file.size / 1024).toFixed(1)} KB</p>` + rows.map(([name, hex]) => `
        <div class="output" style="font-size:.82rem"><b>${name}</b>\n${hex}</div>`).join('');
      updateVerdict(rows);
      box.querySelectorAll('.output').forEach((o) => o.addEventListener('click', () => copyText(o.textContent.split('\n')[1])));
    };
    let lastRows = [];
    const updateVerdict = (rows) => {
      lastRows = rows;
      const expect = $('#hash-expect', el).value.trim().toLowerCase();
      if (!expect) return ($('#hash-verdict', el).textContent = '');
      const hit = rows.find(([, hex]) => hex === expect);
      $('#hash-verdict', el).textContent = hit ? `Match: the file’s ${hit[0]} hash equals the expected value.` : 'No match: the file differs from the expected hash.';
      $('#hash-verdict', el).className = hit ? 'ok-text' : 'error-text';
    };
    fileInput.addEventListener('change', () => fileInput.files[0] && show(fileInput.files[0]));
    drop.addEventListener('click', (e) => { e.preventDefault(); fileInput.click(); });
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => e.dataTransfer.files[0] && show(e.dataTransfer.files[0]));
    $('#hash-expect', el).addEventListener('input', () => updateVerdict(lastRows));

    // Base converter
    const baseOut = () => {
      const from = Number($('#base-from', el).value);
      const text = $('#base-in', el).value;
      const box = $('#base-out', el);
      if (!Number.isInteger(from) || from < 2 || from > 36) return (box.innerHTML = '<p class="error-text">The base must be a whole number from 2 to 36.</p>');
      try {
        const n = toBigIntBase(text, from);
        const rows = [2, 8, 10, 16].map((b) => [b, n.toString(b)]);
        box.innerHTML = rows.map(([b, s]) => `<div class="output" style="font-size:.9rem"><b>Base ${b}</b>  ${esc(s.toUpperCase())}</div>`).join('');
        box.querySelectorAll('.output').forEach((o) => o.addEventListener('click', () => copyText(o.textContent.split(/\s+/).pop())));
      } catch (e) {
        box.innerHTML = `<p class="error-text">${esc(e.message)}</p>`;
      }
    };
    $('#base-in', el).addEventListener('input', debounce(baseOut, 120));
    $('#base-from', el).addEventListener('input', baseOut);
    baseOut();

    // Text statistics
    const textOut = () => {
      const t = $('#text-in', el).value;
      const words = t.trim() ? t.trim().split(/\s+/).length : 0;
      const bytes = new TextEncoder().encode(t).length;
      const lines = t ? t.split(/\n/).length : 0;
      const minutes = Math.max(0, words / 200);
      $('#text-out', el).innerHTML = [
        ['Characters', [...t].length], ['Words', words], ['Lines', lines], ['UTF-8 bytes', bytes],
      ].map(([l, v]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('') +
        `<div class="stat"><b>${minutes < 1 ? '< 1' : Math.round(minutes)}</b><span>Minutes to read</span></div>`;
    };
    $('#text-in', el).addEventListener('input', debounce(textOut, 120));
    textOut();
  },
};
