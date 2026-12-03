/* Learning Centre: 19 lessons with live demos, exercises, bookmarks and progress kept on this device. */
import { renderBody } from '../engines/lessons.js';
import { ENCODINGS, runEncoding } from '../engines/encodings.js';
import { runCipher, CLASSICAL } from '../engines/classical.js';
import { stats as textStats } from '../engines/analyzer.js';
import * as C from '../engines/crypto.js';
import { icon, esc, $, $$, toast, debounce, burst, tilt } from '../app/ui.js';
import { store } from '../app/store.js';

let lessonsCache = null;
async function lessons() {
  if (!lessonsCache) {
    const res = await fetch('src/data/lessons.json');
    lessonsCache = await res.json();
  }
  return lessonsCache;
}

const LEVELS = [['all', 'All'], ['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
const DEMO = {
  base64: { kind: 'encoding', id: 'base64', sample: 'Hello, World!' },
  'binary-and-ascii': { kind: 'encoding', id: 'binary', sample: 'Hi' },
  'encoding-vs-encryption': { kind: 'encoding', id: 'base64', sample: 'Anyone can read this' },
  'caesar-cipher': { kind: 'classical', id: 'caesar', sample: 'ATTACK AT DAWN' },
  rot13: { kind: 'classical', id: 'rot13', sample: 'Hello' },
  'vigenere-cipher': { kind: 'classical', id: 'vigenere', sample: 'ATTACKATDAWN' },
  'substitution-cipher': { kind: 'classical', id: 'substitution', sample: 'HELLO WORLD' },
  'transposition-ciphers': { kind: 'classical', id: 'railfence', sample: 'WEAREDISCOVERED' },
  'frequency-analysis': { kind: 'analyze', sample: 'The quick brown fox jumps over the lazy dog. The end.' },
  hashing: { kind: 'hash', sample: 'abc' },
};
const TRY = {
  aes: '/cipher/modern', rsa: '/cipher/modern', 'digital-signatures': '/cipher/modern', 'symmetric-vs-asymmetric': '/cipher/modern',
  'public-key-infrastructure': '/cipher/modern', 'key-exchange': '/cipher/modern', authentication: '/cipher/modern', 'modern-security': '/cipher/modern',
  'intro-to-cryptography': '/cipher/encode', 'encoding-vs-encryption': '/cipher/encode', 'binary-and-ascii': '/cipher/encode',
};

function progress(all) {
  const done = all.filter((l) => store.get(`progress.lessons.${l.slug}`, false)).length;
  return { done, total: all.length };
}

function card(l) {
  const done = store.get(`progress.lessons.${l.slug}`, false);
  const marked = store.get('progress.bookmarks', []).includes(l.slug);
  return `
    <a class="card-link reveal" href="#/learn/${l.slug}" data-slug="${l.slug}">
      <article class="panel lesson-card tilt">
        <div class="row" style="justify-content:space-between"><span class="chip">${esc(l.level)}</span><span class="small muted">${l.minutes} min</span></div>
        <h3 style="margin:6px 0 0">${esc(l.title)}</h3>
        <p>${esc(l.summary)}</p>
        <div class="row" style="justify-content:space-between">${done ? `<span class="chip ok">${icon('check')}Done</span>` : '<span class="small muted">Not started</span>'}${marked ? `<span class="chip">${icon('bookmark')}Saved</span>` : ''}</div>
      </article>
    </a>`;
}

function renderIndex(el, all, level, query, go) {
  const p = progress(all);
  const last = store.get('progress.lastLesson', null);
  el.innerHTML = `
    <div class="module-head"><span class="icon-badge">${icon('book-open')}</span><div><h1>Learning Centre</h1><p>${p.done} of ${p.total} lessons done. Each lesson has a live demo and exercises.</p></div></div>
    <div class="meter" style="margin-bottom:18px"><span style="width:${Math.round((p.done / p.total) * 100)}%"></span></div>
    <div class="row" style="justify-content:space-between;margin-bottom:18px">
      <div class="seg" role="group" aria-label="Level">${LEVELS.map(([v, l]) => `<button type="button" data-level="${v}" aria-pressed="${v === level}">${l}</button>`).join('')}</div>
      <div class="row">
        <label class="sr-only" for="lesson-q">Search lessons</label>
        <input class="input" id="lesson-q" type="search" placeholder="Search lessons" value="${esc(query)}" style="width:230px">
        ${last ? `<a class="btn small primary" href="#/learn/${last}">${icon('play')}Continue</a>` : ''}
      </div>
    </div>
    <div class="grid-3" id="lesson-grid"></div>`;
  const grid = $('#lesson-grid', el);
  const bindCards = () => {
    grid.querySelectorAll('.card-link').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(a.getAttribute('href').slice(1)); }));
    grid.querySelectorAll('.tilt').forEach((t) => tilt(t, 6));
    grid.querySelectorAll('.card-link').forEach((a) => a.classList.add('reveal', 'in'));
  };
  // Paint only the results grid, so the search box keeps its focus and caret.
  const paint = (needle) => {
    const filtered = all.filter((l) => (level === 'all' || l.level === level) && (!needle || (l.title + ' ' + l.summary).toLowerCase().includes(needle)));
    grid.innerHTML = filtered.map(card).join('') || '<p class="muted">No lesson matches. Try another search.</p>';
    bindCards();
  };
  paint(query);
  el.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => {
    const needle = ($('#lesson-q', el)?.value || '').trim().toLowerCase();
    renderIndex(el, all, b.dataset.level, needle, go);
  }));
  const q = $('#lesson-q', el);
  // `input` covers typing, paste and programmatic fills; no debounce so a fill filters immediately.
  q.addEventListener('input', () => paint(q.value.trim().toLowerCase()));
}

function demoHtml(slug) {
  const d = DEMO[slug];
  if (!d) {
    const path = TRY[slug];
    return path ? `<a class="btn primary" href="#${path}">${icon('lock')}Try it in the Cipher Lab</a>` : '';
  }
  if (d.kind === 'encoding') {
    return `<div class="panel edge"><div class="panel-title"><h3>Live demo</h3>${icon('binary')}</div>
      <label class="field"><span>Text</span><input class="input" id="demo-in" value="${esc(d.sample)}"></label>
      <div class="output" id="demo-out" style="margin-top:10px"></div></div>`;
  }
  if (d.kind === 'classical') {
    const spec = CLASSICAL.find((c) => c.id === d.id);
    const ctl = d.id === 'caesar' ? `<label class="field"><span>Shift: <b id="demo-shift-out">3</b></span><input class="range" type="range" id="demo-shift" min="0" max="25" value="3"></label>`
      : d.id === 'vigenere' ? `<label class="field"><span>Keyword</span><input class="input" id="demo-key" value="LEMON"></label>`
      : d.id === 'railfence' ? `<label class="field"><span>Rails: <b id="demo-rails-out">3</b></span><input class="range" type="range" id="demo-rails" min="2" max="6" value="3"></label>`
      : d.id === 'substitution' ? `<label class="field"><span>Key (26 different letters)</span><input class="input" id="demo-key" value="QWERTYUIOPASDFGHJKLZXCVBNM"></label>` : '';
    return `<div class="panel edge"><div class="panel-title"><h3>Live demo: ${esc(spec.name)}</h3>${icon('shuffle')}</div>
      <label class="field"><span>Text</span><input class="input" id="demo-in" value="${esc(d.sample)}"></label>
      <div style="margin-top:10px">${ctl}</div>
      <div class="output" id="demo-out" style="margin-top:10px"></div></div>`;
  }
  if (d.kind === 'analyze') {
    return `<div class="panel edge"><div class="panel-title"><h3>Live demo: letter frequencies</h3>${icon('chart-column')}</div>
      <label class="field"><span>Text</span><textarea class="textarea" id="demo-in" rows="3">${esc(d.sample)}</textarea></label>
      <div id="demo-bars" style="display:grid;grid-template-columns:repeat(26,1fr);gap:4px;align-items:end;height:140px;margin-top:14px"></div>
      <p class="small muted" id="demo-ic" style="margin-top:8px"></p></div>`;
  }
  return `<div class="panel edge"><div class="panel-title"><h3>Live demo: SHA-256</h3>${icon('hash')}</div>
    <label class="field"><span>Text</span><input class="input" id="demo-in" value="${esc(d.sample)}"></label>
    <div class="output" id="demo-out" style="margin-top:10px"></div>
    <p class="hint">Change one character and watch the whole output change. That is the avalanche effect.</p></div>`;
}

function bindDemo(el, slug) {
  const d = DEMO[slug];
  if (!d) return;
  const input = $('#demo-in', el);
  const out = $('#demo-out', el);
  if (d.kind === 'encoding') {
    const run = () => {
      const r = runEncoding(d.id, input.value, false);
      out.textContent = r.ok ? r.output : r.error;
    };
    input.addEventListener('input', run);
    run();
  } else if (d.kind === 'classical') {
    const shift = $('#demo-shift', el);
    const rails = $('#demo-rails', el);
    const key = $('#demo-key', el);
    const run = () => {
      const params = {};
      if (shift) {
        params.shift = shift.value;
        $('#demo-shift-out', el).textContent = shift.value;
      }
      if (rails) {
        params.rails = rails.value;
        $('#demo-rails-out', el).textContent = rails.value;
      }
      if (key) params.key = key.value;
      const r = runCipher(d.id, input.value, params, false);
      out.textContent = r.ok ? r.output : r.error;
    };
    [input, shift, rails, key].filter(Boolean).forEach((c) => c.addEventListener('input', run));
    run();
  } else if (d.kind === 'analyze') {
    const bars = $('#demo-bars', el);
    const run = () => {
      const s = textStats(input.value);
      const letters = Array.from({ length: 26 }, (_, i) => {
        const hit = s.topLetters.find(([l]) => l === String.fromCharCode(65 + i));
        return hit ? hit[1] : 0;
      });
      const max = Math.max(1, ...letters);
      bars.innerHTML = letters.map((n, i) => `<div title="${String.fromCharCode(65 + i)}: ${n}" style="display:flex;flex-direction:column;align-items:center;gap:4px"><div style="width:100%;height:${Math.max(2, (n / max) * 120)}px;background:var(--grad);border-radius:6px 6px 2px 2px"></div><span class="small muted" style="font-size:.6rem">${String.fromCharCode(65 + i)}</span></div>`).join('');
      $('#demo-ic', el).textContent = `Index of coincidence: ${s.indexOfCoincidence} (English is about 0.066; random text is about 0.038).`;
    };
    input.addEventListener('input', run);
    run();
  } else if (d.kind === 'hash') {
    const run = async () => {
      if (!window.crypto || !window.crypto.subtle) {
        out.textContent = 'SHA-256 needs HTTPS or localhost in this browser.';
        return;
      }
      out.textContent = await C.digest('SHA-256', input.value);
    };
    input.addEventListener('input', debounce(run, 100));
    run();
  }
}

function renderLesson(el, all, slug, go) {
  const idx = all.findIndex((l) => l.slug === slug);
  const l = all[idx];
  if (!l) {
    el.innerHTML = `<div class="panel"><h2>Lesson not found</h2><p class="muted">Choose one from the list.</p><a class="btn" href="#/learn">Back to lessons</a></div>`;
    return;
  }
  store.set('progress.lastLesson', slug);
  const done = store.get(`progress.lessons.${slug}`, false);
  const marked = store.get('progress.bookmarks', []).includes(slug);
  const grouped = ['beginner', 'intermediate', 'advanced'].map((lv) => `<h4>${lv}</h4>${all.filter((x) => x.level === lv).map((x) => `<a href="#/learn/${x.slug}" ${x.slug === slug ? 'aria-current="page"' : ''}>${esc(x.title)}</a>`).join('')}`).join('');
  el.innerHTML = `
    <div class="lesson-layout">
      <nav class="lesson-nav panel tight" aria-label="All lessons">${grouped}</nav>
      <article class="stack">
        <a class="small" href="#/learn">← All lessons</a>
        <header><span class="eyebrow">${esc(l.level)} · ${l.minutes} minutes</span><h1>${esc(l.title)}</h1><p class="lead">${esc(l.summary)}</p></header>
        <div class="lesson-body">${renderBody(l.body)}</div>
        ${demoHtml(slug)}
        ${l.exercises && l.exercises.length ? `<section><h2>Exercises</h2>${l.exercises.map((x, i) => `<details class="exercise"><summary>${i + 1}. ${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join('')}</section>` : ''}
        <div class="row" style="justify-content:space-between;margin-top:8px">
          <div class="row">
            ${idx > 0 ? `<a class="btn small" href="#/learn/${all[idx - 1].slug}">${icon('chevron-left')}Previous</a>` : ''}
            ${idx < all.length - 1 ? `<a class="btn small" href="#/learn/${all[idx + 1].slug}">Next${icon('chevron-right')}</a>` : ''}
          </div>
          <div class="row">
            <button class="btn small ${marked ? 'primary' : ''}" id="lesson-bm" aria-pressed="${marked}">${icon('bookmark')}${marked ? 'Saved' : 'Save for later'}</button>
            <button class="btn ${done ? '' : 'primary'}" id="lesson-done" aria-pressed="${done}">${icon('check')}${done ? 'Completed (undo)' : 'Mark complete (+20 XP)'}</button>
          </div>
        </div>
      </article>
    </div>`;
  el.querySelectorAll('.lesson-body a.lesson-try, .lesson-nav a, a[href^="#/"]').forEach((a) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    go(a.getAttribute('href').slice(1));
  }));
  $('#lesson-bm', el).addEventListener('click', () => {
    const list = store.get('progress.bookmarks', []);
    store.set('progress.bookmarks', list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug]);
    renderLesson(el, all, slug, go);
  });
  $('#lesson-done', el).addEventListener('click', () => {
    const was = store.get(`progress.lessons.${slug}`, false);
    store.set(`progress.lessons.${slug}`, !was);
    if (!was) {
      store.set('quiz.xp', store.get('quiz.xp', 0) + 20);
      burst(window.innerWidth / 2, window.innerHeight / 3, 40);
      toast('Lesson complete. +20 XP', 'ok', 'trophy');
    }
    renderLesson(el, all, slug, go);
  });
  bindDemo(el, slug);
}

export default {
  title: 'Learning Centre',
  async mount(el, { params, go }) {
    el.innerHTML = '<p class="muted" style="padding:40px 0;text-align:center">Loading lessons…</p>';
    const all = await lessons();
    if (params.slug) {
      renderLesson(el, all, params.slug, go);
      return () => {};
    }
    renderIndex(el, all, 'all', '', go);
    return () => {};
  },
};
