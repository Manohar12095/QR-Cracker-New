/* Cipher Lab: encodings, classical ciphers (with a 3D rotor), modern cryptography, the pattern detector and the script matrix. */
import { ENCODINGS, runEncoding } from '../engines/encodings.js';
import { CLASSICAL, runCipher } from '../engines/classical.js';
import { analyze } from '../engines/analyzer.js';
import { compatibility, SAMPLES } from '../engines/languages.js';
import { randomInt, shuffle, escapeHtml } from '../engines/common.js';
import * as C from '../engines/crypto.js';
import { icon, esc, $, $$, toast, copyText, debounce, tilt, burst } from '../app/ui.js';
import { store } from '../app/store.js';
import { ensure } from '../app/loader.js';
import { mountRotor } from '../3d/rotor.js';

const TABS = [
  ['encode', 'Encodings', 'binary'],
  ['classical', 'Classical ciphers', 'shuffle'],
  ['modern', 'Modern cryptography', 'key-round'],
  ['detect', 'Pattern detector', 'search'],
  ['matrix', 'Script matrix', 'type'],
];
const TITLES = { encode: 'Encodings', classical: 'Classical ciphers', modern: 'Modern cryptography', detect: 'Pattern detector', matrix: 'Script compatibility' };
const LEADS = {
  encode: 'Reversible transformations. Anyone can decode them, so they hide nothing.',
  classical: 'The ciphers that came before computers. Each one shows its key rules and its weakness.',
  modern: 'Hashes, keys and encryption that run in your browser. Passwords and keys never leave this device.',
  detect: 'Paste text you do not understand. The detector ranks the likely encodings and ciphers.',
  matrix: 'Which methods survive each script. Computed live, never assumed.',
};
const SAMPLE = 'Meet me at the harbour at nine.';
let rotor = null;

function tabsHtml(active) {
  return `<div class="tabs" role="tablist" aria-label="Cipher Lab sections">${TABS.map(([id, label, ic]) => `<a class="tab" role="tab" href="#/cipher/${id}" ${id === active ? 'aria-current="page"' : ''}>${icon(ic)}${esc(label)}</a>`).join('')}</div>`;
}

function encodeTab(el) {
  let id = 'base64';
  let dir = 'encode';
  el.innerHTML = `
    <div class="qr-layout">
      <div class="stack">
        <section class="panel">
          <div class="panel-title"><h2>Pick an encoding</h2>${icon('binary')}</div>
          <div class="cipher-grid" id="enc-grid" role="group" aria-label="Encodings">${ENCODINGS.map((e) => `<button class="cipher-tile" type="button" data-id="${e.id}" aria-pressed="${e.id === id}"><strong>${esc(e.label)}</strong><small>${esc(e.group)}</small></button>`).join('')}</div>
          <p class="muted small" id="enc-desc" style="margin-top:12px"></p>
        </section>
        <section class="panel">
          <div class="row" style="justify-content:space-between"><div class="seg" role="group" aria-label="Direction"><button type="button" data-dir="encode" aria-pressed="true">Encode</button><button type="button" data-dir="decode" aria-pressed="false">Decode</button></div>
            <div class="row"><button class="btn small" id="enc-example">${icon('wand')}Example</button><button class="btn small" id="enc-swap">${icon('shuffle')}Swap</button></div></div>
          <label class="field" style="margin-top:12px"><span>Input</span><textarea class="textarea" id="enc-in" rows="5" placeholder="Type or paste…">${esc(SAMPLE)}</textarea></label>
          <p class="error-text" id="enc-err" role="alert"></p>
          <div class="output" id="enc-out" style="margin-top:12px" aria-live="polite"></div>
          <div class="row" style="margin-top:12px"><button class="btn primary" id="enc-copy">${icon('copy')}Copy output</button></div>
        </section>
      </div>
      <aside class="panel">
        <div class="panel-title"><h2>Every encoding at once</h2>${icon('layers')}</div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="All encodings table"><table class="table" id="enc-all"></table></div>
      </aside>
    </div>`;
  const run = () => {
    const text = $('#enc-in', el).value;
    const e = ENCODINGS.find((x) => x.id === id);
    $('#enc-desc', el).textContent = `${e.label}: ${e.description}`;
    const r = runEncoding(id, text, dir === 'decode');
    $('#enc-err', el).textContent = r.ok ? '' : r.error;
    $('#enc-out', el).textContent = r.ok ? (r.output === '' ? '(empty)' : r.output) : '';
    $('#enc-out', el).classList.toggle('empty', !r.ok);
    $('#enc-all', el).innerHTML = `<thead><tr><th>Method</th><th>Result</th></tr></thead><tbody>${ENCODINGS.map((x) => {
      const rr = runEncoding(x.id, text, dir === 'decode');
      return `<tr><td>${esc(x.label)}</td><td class="mono small ${rr.ok ? '' : 'bad'}" style="word-break:break-all">${esc(rr.ok ? rr.output.slice(0, 160) : rr.error.slice(0, 80))}</td></tr>`;
    }).join('')}</tbody>`;
  };
  const debounced = debounce(run, 90);
  el.querySelectorAll('#enc-grid .cipher-tile').forEach((b) => b.addEventListener('click', () => {
    id = b.dataset.id;
    el.querySelectorAll('#enc-grid .cipher-tile').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    run();
  }));
  el.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => {
    dir = b.dataset.dir;
    el.querySelectorAll('[data-dir]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    run();
  }));
  $('#enc-in', el).addEventListener('input', debounced);
  $('#enc-example', el).addEventListener('click', () => {
    const e = ENCODINGS.find((x) => x.id === id);
    $('#enc-in', el).value = e.example;
    dir = 'encode';
    el.querySelectorAll('[data-dir]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.dir === 'encode')));
    run();
  });
  $('#enc-swap', el).addEventListener('click', () => {
    const out = $('#enc-out', el).textContent;
    if (!out || out === '(empty)') return;
    $('#enc-in', el).value = out;
    dir = dir === 'encode' ? 'decode' : 'encode';
    el.querySelectorAll('[data-dir]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.dir === dir)));
    run();
  });
  $('#enc-copy', el).addEventListener('click', () => copyText($('#enc-out', el).textContent));
  run();
}

function classicalTab(el) {
  let id = 'caesar';
  let decrypt = false;
  const paramsOf = (spec) => Object.fromEntries(spec.params.map((p) => [p.id, p.def]));
  let params = paramsOf(CLASSICAL[0]);
  el.innerHTML = `
    <div class="stack">
      <section class="panel">
        <div class="panel-title"><h2>Choose a cipher</h2>${icon('shuffle')}</div>
        <div class="cipher-grid" id="cl-grid" role="group" aria-label="Classical ciphers">${CLASSICAL.map((c) => `<button class="cipher-tile" type="button" data-id="${c.id}" aria-pressed="${c.id === id}"><strong>${esc(c.name)}</strong><small>${esc(c.family)}</small></button>`).join('')}</div>
      </section>
      <div class="split">
        <section class="panel" id="cl-main">
          <div id="cl-info"></div>
          <div class="form-grid" id="cl-params" style="margin-top:12px"></div>
          <div class="row" style="margin-top:12px;justify-content:space-between"><div class="seg" role="group" aria-label="Direction"><button type="button" data-dir="enc" aria-pressed="true">Encrypt</button><button type="button" data-dir="dec" aria-pressed="false">Decrypt</button></div>
            <button class="btn small" id="cl-random">${icon('dice')}Random key</button></div>
          <label class="field" style="margin-top:12px"><span>Input</span><textarea class="textarea" id="cl-in" rows="4">${esc(SAMPLE)}</textarea></label>
          <div class="output" id="cl-out" style="margin-top:12px" aria-live="polite"></div>
          <div class="row" style="margin-top:10px"><button class="btn primary" id="cl-copy">${icon('copy')}Copy output</button><button class="btn" id="cl-swap">${icon('shuffle')}Use output as input</button></div>
          <div id="cl-meta"></div>
        </section>
        <aside class="stack">
          <section class="panel edge" id="rotor-panel" hidden>
            <div class="panel-title"><h2>Rotor</h2>${icon('refresh')}</div>
            <div class="stage-3d rotor-stage" id="rotor-holder"></div>
            <p class="hint">The inner alphabet turns by the shift. Rotor machines did exactly this, with electrical contacts.</p>
          </section>
          <section class="panel">
            <div class="panel-title"><h2>Why it is weak</h2>${icon('shield')}</div>
            <p id="cl-weak" class="muted"></p>
          </section>
        </aside>
      </div>
    </div>`;

  const spec = () => CLASSICAL.find((c) => c.id === id);
  const drawParams = () => {
    const s = spec();
    $('#cl-info', el).innerHTML = `<h3>${esc(s.name)}</h3><p>${esc(s.explain)}</p><p class="small muted"><b>Worked example:</b> ${esc(s.example.text)} → ${esc(s.example.output || '…')} ${s.example.params && Object.keys(s.example.params).length ? '(' + esc(Object.entries(s.example.params).map(([k, v]) => `${k}=${v}`).join(', ')) + ')' : ''}</p>`;
    $('#cl-weak', el).textContent = s.weakness;
    $('#cl-params', el).innerHTML = s.params.length ? s.params.map((p) => `<label class="field"><span>${esc(p.label)}</span><input class="input" id="cp-${p.id}" value="${esc(params[p.id])}" ${p.type === 'int' ? `type="number" min="${p.min}" max="${p.max}"` : ''} autocomplete="off"></label>`).join('') : '<p class="muted small">No key needed for this cipher.</p>';
    el.querySelectorAll('#cl-params input').forEach((i) => i.addEventListener('input', run));
    const shiftLike = ['caesar', 'rot13'].includes(id);
    $('#rotor-panel', el).hidden = !shiftLike;
    if (shiftLike) {
      if (!rotor) mountRotor($('#rotor-holder', el), { label: 'Shift' }).then((r) => { rotor = r; rotor.setShift(id === 'rot13' ? 13 : params.shift ?? 3); }).catch(() => { $('#rotor-panel', el).hidden = true; });
      else rotor.setShift(id === 'rot13' ? 13 : params.shift ?? 3);
    }
  };
  const read = () => {
    const s = spec();
    const out = {};
    for (const p of s.params) {
      const node = $(`#cp-${p.id}`, el);
      out[p.id] = node ? node.value : params[p.id];
    }
    params = out;
    return out;
  };
  const run = () => {
    const s = spec();
    const p = read();
    const r = runCipher(id, $('#cl-in', el).value, p, decrypt);
    if (!r.ok) {
      $('#cl-out', el).textContent = r.error;
      $('#cl-out', el).classList.add('empty');
      $('#cl-meta', el).innerHTML = '';
      return;
    }
    $('#cl-out', el).textContent = r.output || '(empty)';
    $('#cl-out', el).classList.remove('empty');
    $('#cl-meta', el).innerHTML = `${r.steps.length ? `<ol class="steps">${r.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}${r.warnings.map((w) => `<p class="hint">${esc(w)}</p>`).join('')}`;
    if (['caesar', 'rot13'].includes(id) && rotor) rotor.setShift(id === 'rot13' ? 13 : Number(p.shift));
    void s;
  };
  el.querySelectorAll('#cl-grid .cipher-tile').forEach((b) => b.addEventListener('click', () => {
    id = b.dataset.id;
    params = paramsOf(spec());
    el.querySelectorAll('#cl-grid .cipher-tile').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    drawParams();
    run();
  }));
  el.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => {
    decrypt = b.dataset.dir === 'dec';
    el.querySelectorAll('[data-dir]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    run();
  }));
  $('#cl-in', el).addEventListener('input', debounce(run, 80));
  $('#cl-random', el).addEventListener('click', () => {
    const s = spec();
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (id === 'substitution') params.key = shuffle(letters.split('')).join('');
    else if (id === 'caesar') params.shift = randomInt(25) + 1;
    else if (id === 'affine') { params.a = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25][randomInt(12)]; params.b = randomInt(26); }
    else if (id === 'railfence') params.rails = 2 + randomInt(6);
    else if (id === 'scytale') params.diameter = 2 + randomInt(7);
    else if (s.params.some((p) => p.id === 'key')) params.key = Array.from({ length: 5 + randomInt(4) }, () => letters[randomInt(26)]).join('');
    drawParams();
    run();
    toast('A random key was set', 'ok', 'dice');
  });
  $('#cl-copy', el).addEventListener('click', () => copyText($('#cl-out', el).textContent));
  $('#cl-swap', el).addEventListener('click', () => {
    $('#cl-in', el).value = $('#cl-out', el).textContent;
    decrypt = !decrypt;
    el.querySelectorAll('[data-dir]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.dir === (decrypt ? 'dec' : 'enc'))));
    run();
  });
  drawParams();
  run();
  return () => {
    rotor?.dispose();
    rotor = null;
  };
}

async function modernTab(el) {
  if (!window.crypto || !window.crypto.subtle) {
    el.innerHTML = `<section class="panel"><h2>Needs a secure connection</h2><p class="muted">Browser cryptography (hashes, keys, encryption and signatures) is only available over HTTPS or on localhost. Open the lab over HTTPS to use these tools. The encodings and classical ciphers work everywhere.</p></section>`;
    return;
  }
  el.innerHTML = `
    <div class="stack">
      <div class="grid-2">
        <section class="panel" id="m-hash">
          <div class="panel-title"><h2>Hash</h2>${icon('hash')}</div>
          <p class="hint">A fingerprint: the same input always gives the same output, and nothing reverses it.</p>
          <label class="field"><span>Text</span><input class="input" id="h-in" value="abc"></label>
          <div id="h-out" class="stack" style="margin-top:12px"></div>
        </section>
        <section class="panel" id="m-hmac">
          <div class="panel-title"><h2>HMAC</h2>${icon('shield-check')}</div>
          <p class="hint">A hash that also needs a secret key. It proves a message came from someone who knows the key.</p>
          <div class="form-grid">
            <label class="field"><span>Hash</span><select class="select" id="hm-alg"><option>SHA-256</option><option>SHA-384</option><option>SHA-512</option></select></label>
            <label class="field"><span>Secret key</span><input class="input" id="hm-key" value="key"></label>
            <label class="field wide"><span>Message</span><input class="input" id="hm-msg" value="The quick brown fox jumps over the lazy dog"></label>
          </div>
          <div class="output" id="hm-out" style="margin-top:12px"></div>
        </section>
        <section class="panel" id="m-kdf">
          <div class="panel-title"><h2>Key derivation</h2>${icon('key-round')}</div>
          <p class="hint">Turns a password into a key slowly, so guessing is expensive.</p>
          <div class="form-grid">
            <label class="field"><span>Password</span><input class="input" id="kd-pw" value="correct horse battery staple"></label>
            <label class="field"><span>Salt</span><input class="input" id="kd-salt" value="0123456789abcdef"></label>
            <label class="field"><span>PBKDF2 iterations</span><input class="input" id="kd-it" type="number" min="1000" max="600000" value="100000"></label>
            <label class="field"><span>Argon2id memory (KiB)</span><input class="input" id="kd-m" type="number" min="8" max="65536" value="8192"></label>
          </div>
          <div class="row" style="margin-top:12px"><button class="btn" id="kd-run">${icon('play')}Derive both</button></div>
          <div class="output" id="kd-out" style="margin-top:12px"></div>
        </section>
        <section class="panel" id="m-enc">
          <div class="panel-title"><h2>Encrypt with a password</h2>${icon('lock')}</div>
          <p class="hint">AES-256-GCM or ChaCha20-Poly1305, keyed from your password with 600,000 PBKDF2 rounds. Any change to the output is detected.</p>
          <div class="form-grid">
            <label class="field"><span>Method</span><select class="select" id="en-alg"><option value="aes">AES-256-GCM</option><option value="chacha">ChaCha20-Poly1305</option></select></label>
            <label class="field"><span>Password</span><input class="input" id="en-pw" type="password" autocomplete="new-password" value="correct horse"></label>
            <label class="field wide"><span>Text to encrypt</span><textarea class="textarea" id="en-pt" rows="3">Secret message: தமிழ் ✓</textarea></label>
          </div>
          <div class="row" style="margin-top:12px"><button class="btn primary" id="en-go">${icon('lock')}Encrypt</button></div>
          <label class="field" style="margin-top:12px"><span>Encrypted text (paste here to decrypt)</span><textarea class="textarea" id="en-ct" rows="3"></textarea></label>
          <div class="row" style="margin-top:10px"><button class="btn" id="de-go">${icon('eye')}Decrypt with the password above</button></div>
          <div class="output" id="en-out" style="margin-top:12px"></div>
        </section>
        <section class="panel" id="m-rsa">
          <div class="panel-title"><h2>Public-key keys (RSA)</h2>${icon('fingerprint')}</div>
          <p class="hint">Keys are made here and kept only in memory for this page. Share the public key; never share the private one.</p>
          <div class="row"><button class="btn" id="rsa-make">${icon('refresh')}Make a 2048-bit key pair</button></div>
          <label class="field" style="margin-top:12px"><span>Public key (share this)</span><textarea class="textarea" id="rsa-pub" rows="4" readonly></textarea></label>
          <div class="form-grid" style="margin-top:12px">
            <label class="field wide"><span>Message to encrypt (short)</span><input class="input" id="rsa-msg" value="Meet at noon"></label>
          </div>
          <div class="row" style="margin-top:10px"><button class="btn" id="rsa-enc" disabled>${icon('lock')}Encrypt with the public key</button><button class="btn" id="rsa-dec" disabled>${icon('eye')}Decrypt with the private key</button></div>
          <div class="output" id="rsa-out" style="margin-top:12px"></div>
        </section>
        <section class="panel" id="m-sig">
          <div class="panel-title"><h2>Digital signature</h2>${icon('shield-check')}</div>
          <p class="hint">Signing proves who wrote a message and that it was not changed afterwards.</p>
          <div class="row"><button class="btn" id="sig-make">${icon('refresh')}Make a signing key pair</button></div>
          <label class="field" style="margin-top:12px"><span>Message</span><input class="input" id="sig-msg" value="Pay Asha 500 rupees"></label>
          <div class="row" style="margin-top:10px"><button class="btn" id="sig-sign" disabled>${icon('key-round')}Sign</button><button class="btn" id="sig-check" disabled>${icon('check')}Verify</button><button class="btn" id="sig-tamper" disabled>${icon('pen')}Change the message</button></div>
          <div class="output" id="sig-out" style="margin-top:12px"></div>
        </section>
      </div>
    </div>`;

  const hashRow = (name, hex) => `<div class="output" style="font-size:.8rem"><b>${name}</b>\n${hex}</div>`;
  const hashes = async () => {
    await ensure('vendor/noble-crypto.js').catch(() => {});
    const t = $('#h-in', el).value;
    const rows = [['SHA-256', await C.digest('SHA-256', t)], ['SHA-384', await C.digest('SHA-384', t)], ['SHA-512', await C.digest('SHA-512', t)]];
    try {
      rows.push(['SHA3-256', C.sha3Hex(256, t)], ['SHA3-512', C.sha3Hex(512, t)]);
    } catch (e) {
      rows.push(['SHA3', 'unavailable: the cryptography library did not load']);
    }
    $('#h-out', el).innerHTML = rows.map(([n, h]) => hashRow(n, h)).join('');
    el.querySelectorAll('#h-out .output').forEach((o) => o.addEventListener('click', () => copyText(o.textContent.split('\n')[1])));
  };
  $('#h-in', el).addEventListener('input', debounce(hashes, 120));
  await hashes();

  const hmac = async () => {
    try {
      $('#hm-out', el).textContent = await C.hmacHex($('#hm-alg', el).value, $('#hm-key', el).value, $('#hm-msg', el).value);
    } catch (e) {
      $('#hm-out', el).textContent = e.message;
    }
  };
  ['#hm-alg', '#hm-key', '#hm-msg'].forEach((s) => $(s, el).addEventListener('input', debounce(hmac, 120)));
  await hmac();

  $('#kd-run', el).addEventListener('click', async () => {
    const out = $('#kd-out', el);
    out.textContent = 'Working…';
    const pw = $('#kd-pw', el).value;
    const salt = $('#kd-salt', el).value;
    const iterations = Math.min(600000, Math.max(1000, Number($('#kd-it', el).value) || 100000));
    const m = Math.min(65536, Math.max(8, Number($('#kd-m', el).value) || 8192));
    const t0 = performance.now();
    const p = await C.pbkdf2(pw, salt, iterations, 'SHA-256', 32);
    const t1 = performance.now();
    await ensure('vendor/noble-crypto.js').catch(() => {});
    try {
      const a = await C.argon2id(pw, salt, { t: 2, m, p: 1, dkLen: 32 });
      const t2 = performance.now();
      out.innerHTML = `<b>PBKDF2-SHA-256</b> (${iterations.toLocaleString()} rounds, ${Math.round(t1 - t0)} ms)\n${C.toHex(p)}\n\n<b>Argon2id</b> (t=2, ${m} KiB, ${Math.round(t2 - t1)} ms)\n${C.toHex(a)}`;
    } catch (e) {
      out.textContent = `PBKDF2-SHA-256 (${Math.round(t1 - t0)} ms)\n${C.toHex(p)}\n\nArgon2id: ${e.message}`;
    }
  });

  $('#en-go', el).addEventListener('click', async () => {
    try {
      const sealed = await C.encryptText($('#en-pw', el).value, $('#en-pt', el).value, $('#en-alg', el).value);
      $('#en-ct', el).value = sealed;
      $('#en-out', el).textContent = 'Encrypted. The Base64 text above contains the salt, nonce and authentication tag.';
      burst(window.innerWidth / 2, window.innerHeight / 2, 24);
    } catch (e) {
      $('#en-out', el).textContent = e.message;
    }
  });
  $('#de-go', el).addEventListener('click', async () => {
    try {
      $('#en-out', el).textContent = 'Decrypted: ' + (await C.decryptText($('#en-pw', el).value, $('#en-ct', el).value));
    } catch (e) {
      $('#en-out', el).textContent = e.message;
    }
  });

  let pair = null;
  $('#rsa-make', el).addEventListener('click', async () => {
    $('#rsa-out', el).textContent = 'Making keys (a few seconds)…';
    try {
      pair = await C.rsaKeyPair('encrypt', 2048);
      $('#rsa-pub', el).value = await C.pem(pair.publicKey, 'spki');
      $('#rsa-enc', el).disabled = false;
      $('#rsa-dec', el).disabled = false;
      $('#rsa-out', el).textContent = 'Keys ready. Encrypt with the public key, then decrypt with the private key.';
    } catch (e) {
      $('#rsa-out', el).textContent = e.message;
    }
  });
  let cipherText = '';
  $('#rsa-enc', el).addEventListener('click', async () => {
    try {
      cipherText = await C.rsaEncrypt(pair.publicKey, $('#rsa-msg', el).value);
      $('#rsa-out', el).textContent = 'Encrypted (Base64): ' + cipherText;
    } catch (e) {
      $('#rsa-out', el).textContent = e.message;
    }
  });
  $('#rsa-dec', el).addEventListener('click', async () => {
    try {
      $('#rsa-out', el).textContent = 'Decrypted: ' + (await C.rsaDecrypt(pair.privateKey, cipherText));
    } catch (e) {
      $('#rsa-out', el).textContent = e.message;
    }
  });

  let sig = null;
  let signature = '';
  $('#sig-make', el).addEventListener('click', async () => {
    $('#sig-out', el).textContent = 'Making keys…';
    try {
      sig = await C.rsaKeyPair('sign', 2048);
      ['#sig-sign', '#sig-check', '#sig-tamper'].forEach((s) => ($(s, el).disabled = false));
      $('#sig-out', el).textContent = 'Signing keys ready.';
    } catch (e) {
      $('#sig-out', el).textContent = e.message;
    }
  });
  $('#sig-sign', el).addEventListener('click', async () => {
    signature = await C.rsaSign(sig.privateKey, $('#sig-msg', el).value);
    $('#sig-out', el).textContent = 'Signature (Base64): ' + signature;
  });
  $('#sig-check', el).addEventListener('click', async () => {
    const ok = await C.rsaVerify(sig.publicKey, $('#sig-msg', el).value, signature);
    $('#sig-out', el).innerHTML = ok ? '<span class="ok-text">Valid: the message is exactly what was signed.</span>' : '<span class="error-text">Invalid: the message or signature changed.</span>';
  });
  $('#sig-tamper', el).addEventListener('click', () => {
    const input = $('#sig-msg', el);
    input.value = input.value.endsWith('.') ? input.value.slice(0, -1) : input.value + '.';
    $('#sig-out', el).textContent = 'Message changed. Now verify it: the check will fail.';
  });
}

function detectTab(el) {
  el.innerHTML = `
    <div class="split">
      <section class="panel">
        <div class="panel-title"><h2>Unknown text</h2>${icon('search')}</div>
        <label class="field"><span>Paste the text</span><textarea class="textarea" id="det-in" rows="10" placeholder="Paste something you do not understand…"></textarea></label>
        <div class="quick-chips" style="margin-top:12px">
          <button type="button" data-sample="SGVsbG8sIFdvcmxkIQ==">Base64</button>
          <button type="button" data-sample="WKH TXLFN EURZQ IRA MXPSV RYHU WKH ODCB GRJ">Shifted English</button>
          <button type="button" data-sample="a9993e364706816aba3e25717850c26c9cd0d89d">Hash</button>
          <button type="button" data-sample=".... . .-.. .-.. --- / .-- --- .-. .-.. -..">Morse</button>
          <button type="button" data-sample="48 65 6C 6C 6F">Hex bytes</button>
        </div>
        <p class="hint">Results are hints, not proof. A short or random text can look like anything.</p>
      </section>
      <div class="stack">
        <section class="panel"><div class="panel-title"><h2>Statistics</h2>${icon('chart-column')}</div><div id="det-stats" class="stat-grid"></div></section>
        <section class="panel"><div class="panel-title"><h2>Likely matches</h2>${icon('search')}</div><div id="det-out"><p class="muted">Paste text to see the matches.</p></div></section>
        <section class="panel" id="det-rep" hidden><div class="panel-title"><h2>Repeated groups</h2>${icon('history')}</div><div id="det-repeats" class="row"></div></section>
      </div>
    </div>`;
  const run = () => {
    const text = $('#det-in', el).value;
    if (!text.trim()) {
      $('#det-out', el).innerHTML = '<p class="muted">Paste text to see the matches.</p>';
      $('#det-stats', el).innerHTML = '';
      $('#det-rep', el).hidden = true;
      return;
    }
    let r;
    try {
      r = analyze(text);
    } catch (e) {
      $('#det-out', el).innerHTML = `<p class="error-text">${esc(e.message)}</p>`;
      return;
    }
    const s = r.stats;
    $('#det-stats', el).innerHTML = [['Length', s.length], ['Unique', s.uniqueChars], ['Entropy (bits)', s.entropy], ['Letters', s.letters], ['Index of coincidence', s.indexOfCoincidence]]
      .map(([l, v]) => `<div class="stat"><b>${v}</b><span>${esc(l)}</span></div>`).join('');
    $('#det-out', el).innerHTML = r.detections.length
      ? r.detections.map((d) => `
        <div class="finding ${d.confidence >= 0.8 ? 'low' : d.confidence >= 0.5 ? 'caution' : 'info'}" style="margin-bottom:10px">
          <div class="row" style="justify-content:space-between"><strong>${esc(d.label)}</strong><span class="chip">${Math.round(d.confidence * 100)}%</span></div>
          <div class="meter" style="margin:8px 0"><span style="width:${Math.round(d.confidence * 100)}%"></span></div>
          <div class="small muted">${esc(d.reason)}</div>
          ${d.decoded ? `<div class="output" style="margin-top:8px;font-size:.85rem">${esc(d.decoded)}</div><button class="btn small" style="margin-top:8px" data-copy="${escapeHtml(d.decoded)}">${icon('copy')}Copy</button>` : ''}
        </div>`).join('')
      : `<p class="muted">${esc(r.notes[0] || 'No pattern found.')}</p>`;
    el.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copy)));
    $('#det-rep', el).hidden = !r.repeated.length;
    $('#det-repeats', el).innerHTML = r.repeated.map(([g, n]) => `<span class="chip">${esc(g)} × ${n}</span>`).join('');
  };
  $('#det-in', el).addEventListener('input', debounce(run, 180));
  el.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener('click', () => {
    $('#det-in', el).value = b.dataset.sample;
    run();
  }));
  return () => {};
}

function matrixTab(el) {
  let mode = 'encodings';
  const rows = compatibility();
  const draw = () => {
    const cols = mode === 'encodings' ? ENCODINGS.map((e) => [e.id, e.label]) : CLASSICAL.map((c) => [c.id, c.name]);
    const key = mode === 'encodings' ? 'encodings' : 'ciphers';
    el.innerHTML = `
      <section class="panel">
        <div class="panel-title"><h2>${mode === 'encodings' ? 'Encodings' : 'Classical ciphers'} by script</h2><div class="seg" role="group" aria-label="Show"><button type="button" data-m="encodings" aria-pressed="${mode === 'encodings'}">Encodings</button><button type="button" data-m="ciphers" aria-pressed="${mode === 'ciphers'}">Ciphers</button></div></div>
        <p class="hint">Green works, amber partly works, grey leaves the text unchanged, red fails. Computed by round-tripping each sample.</p>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Script compatibility table" style="margin-top:12px"><table class="table compat-table"><thead><tr><th>Script</th>${cols.map(([, l]) => `<th>${esc(l)}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((r) => `<tr><td>${esc(r.sample.label)} <span class="mono small muted">${esc(r.sample.text.slice(0, 16))}</span></td>${cols.map(([id]) => {
          const st = r[key][id];
          const sym = { works: '✓', partial: '~', unchanged: '–', fails: '✗' }[st] || '?';
          return `<td class="${st}" title="${st}">${sym}</td>`;
        }).join('')}</tr>`).join('')}</tbody></table></div>
      </section>`;
    el.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
      mode = b.dataset.m;
      draw();
    }));
  };
  draw();
  return () => {};
}

export default {
  title: 'Cipher Lab',
  async mount(el, { params, go }) {
    const tab = TABS.some(([id]) => id === params.tab) ? params.tab : 'encode';
    el.innerHTML = `
      <div class="module-head"><span class="icon-badge">${icon('lock')}</span><div><h1>Cipher Lab</h1><p>${esc(LEADS[tab])}</p></div></div>
      ${tabsHtml(tab)}
      <div id="cipher-body"></div>`;
    const body = $('#cipher-body', el);
    el.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      go(t.getAttribute('href').slice(1));
    }));
    let cleanup = () => {};
    if (tab === 'encode') encodeTab(body);
    if (tab === 'classical') cleanup = classicalTab(body) || (() => {});
    if (tab === 'modern') await modernTab(body);
    if (tab === 'detect') detectTab(body);
    if (tab === 'matrix') matrixTab(body);
    return () => {
      cleanup();
    };
  },
};
