/* Settings: theme, motion, particles, on-device history, and your data (download or erase). */
import { store } from '../app/store.js';
import { icon, esc, toast, downloadText, reducedMotionQuery } from '../app/ui.js';
import { applyTheme } from '../app/shell.js';

function seg(name, value, options) {
  return `<div class="seg" role="group" aria-label="${esc(name)}">${options.map(([v, label]) => `<button type="button" data-set="${name}" data-value="${v}" aria-pressed="${value === v}">${esc(label)}</button>`).join('')}</div>`;
}

function bytes(text) {
  return new Blob([text]).size;
}

export default {
  title: 'Settings',
  mount(el) {
    const draw = () => {
      const s = store.get('settings', {});
      const sizeKb = (bytes(store.exportAll()) / 1024).toFixed(1);
      el.innerHTML = `
        <div class="module-head"><span class="icon-badge">${icon('settings')}</span><div><h1>Settings</h1><p>Choose how the lab looks and feels, and what it remembers.</p></div></div>
        <div class="settings-grid">
          <section class="panel">
            <h2>Appearance</h2>
            <div class="setting-row"><div><strong>Theme</strong><p>Paper is the default and suits daylight and printing. Prism is the darkest; Aurora is cooler.</p></div>${seg('theme', s.theme, [['prism', 'Prism'], ['aurora', 'Aurora'], ['paper', 'Paper']])}</div>
            <div class="setting-row"><div><strong>Motion</strong><p>Auto follows your system's reduce-motion setting. Off stops 3D and animation.</p></div>${seg('motion', s.motion, [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']])}</div>
            <div class="setting-row"><div><strong>Background particles</strong><p>Fewer particles use less battery on phones.</p></div>${seg('particles', s.particles, [['off', 'Off'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}</div>
            <p class="hint">Reduce-motion detected on this device: <strong>${reducedMotionQuery().matches ? 'yes' : 'no'}</strong>.</p>
          </section>
          <section class="panel">
            <h2>History on this device</h2>
            <div class="setting-row"><div><strong>Remember codes I make and read</strong><p>Kept only in this browser. Turn off to stop recording new entries.</p></div>
              <label class="switch"><input type="checkbox" id="hist-toggle" ${s.history ? 'checked' : ''} aria-label="Remember codes on this device"><span></span></label></div>
            <div class="setting-row"><div><strong>Clear history</strong><p>${store.get('history', []).length} entries are stored now.</p></div>
              <button class="btn small danger" type="button" id="clear-history">${icon('trash-2')}Clear history</button></div>
          </section>
          <section class="panel">
            <h2>Your data</h2>
            <p class="muted">Everything the lab remembers is in this browser. It is ${sizeKb} KB right now.</p>
            <div class="row">
              <button class="btn primary" type="button" id="export-data">${icon('download')}Download my data (JSON)</button>
              <button class="btn danger" type="button" id="erase-all">${icon('trash-2')}Erase everything</button>
            </div>
            <p class="hint" style="margin-top:12px">Erasing removes history, lesson progress, quiz results and saved products. Built-in lessons and questions are part of the app and stay.</p>
          </section>
          <section class="panel">
            <h2>About this version</h2>
            <p class="muted">IN NET QR Cracker Lab 4.0. Static files only: no server, no sign-in, no database, no tracking. The app runs offline once loaded.</p>
            <div class="row"><a class="btn small" href="#/about">${icon('shield')}About and privacy</a><a class="btn small" href="#/tools">${icon('sliders')}Tools</a></div>
          </section>
        </div>`;
      bind();
    };

    const bind = () => {
      el.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => {
        const key = b.dataset.set;
        const value = b.dataset.value;
        store.set(`settings.${key}`, value);
        if (key === 'theme') applyTheme(value);
        window.dispatchEvent(new CustomEvent('qrlab:settings'));
        draw();
        toast('Saved', 'ok', 'check');
      }));
      el.querySelector('#hist-toggle').addEventListener('change', (e) => {
        store.set('settings.history', e.target.checked);
        toast(e.target.checked ? 'History is on' : 'History is off', 'ok', 'check');
      });
      el.querySelector('#clear-history').addEventListener('click', () => {
        if (!confirm('Clear the history on this device?')) return;
        store.clearHistory();
        toast('History cleared', 'ok', 'trash-2');
        draw();
      });
      el.querySelector('#export-data').addEventListener('click', () => {
        downloadText(`qr-cracker-data-${new Date().toISOString().slice(0, 10)}.json`, store.exportAll(), 'application/json');
        toast('Your data was downloaded', 'ok', 'download');
      });
      el.querySelector('#erase-all').addEventListener('click', () => {
        if (!confirm('Erase all data on this device? This cannot be undone.')) return;
        store.clearAll();
        applyTheme('paper');
        window.dispatchEvent(new CustomEvent('qrlab:settings'));
        toast('Everything was erased', 'ok', 'trash-2');
        draw();
      });
    };

    draw();
  },
};
