/* Shell: the floating dock, theme switcher, command palette and keyboard shortcuts. */
import { store } from './store.js';
import { icon, $, $$, esc, toast } from './ui.js';
import { go, routeTable } from './router.js';

export const NAV = [
  { id: 'home', label: 'Home', path: '/', icon: 'house', match: (p) => p === '/' },
  { id: 'qr', label: 'QR', path: '/qr', icon: 'qr-code', match: (p) => p.startsWith('/qr') },
  { id: 'barcode', label: 'Barcode', path: '/barcode', icon: 'barcode', match: (p) => p.startsWith('/barcode') },
  { id: 'cipher', label: 'Cipher', path: '/cipher/encode', icon: 'lock', match: (p) => p.startsWith('/cipher') },
  { id: 'learn', label: 'Learn', path: '/learn', icon: 'book-open', match: (p) => p.startsWith('/learn') },
  { id: 'quiz', label: 'Quiz', path: '/quiz', icon: 'gamepad-2', match: (p) => p.startsWith('/quiz') },
  { id: 'tools', label: 'Tools', path: '/tools', icon: 'sliders', match: (p) => p.startsWith('/tools') },
];

const THEMES = ['prism', 'aurora', 'paper'];
const THEME_ICON = { prism: 'sparkles', aurora: 'moon', paper: 'sun' };
const THEME_NAME = { prism: 'Prism', aurora: 'Aurora', paper: 'Paper' };

export function applyTheme(name) {
  const t = THEMES.includes(name) ? name : 'paper';
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]').setAttribute('content', t === 'paper' ? '#f6f3ea' : t === 'aurora' ? '#050a1c' : '#07060c');
  return t;
}

function renderNav() {
  const nav = $('#nav');
  nav.innerHTML = NAV.filter((n) => n.id !== 'home').map((n) =>
    `<a class="dock-link" href="#${n.path}" data-nav="${n.id}" aria-label="${esc(n.label)}">${icon(n.icon)}<span>${esc(n.label)}</span></a>`).join('');
  const home = document.querySelector('.brand');
  home.dataset.nav = 'home';
}

function markActive(path) {
  for (const n of NAV) {
    const el = document.querySelector(`[data-nav="${n.id}"]`);
    if (!el) continue;
    if (n.match(path)) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  }
}

function setupTheme() {
  const btn = $('#theme-btn');
  const paint = () => {
    const t = store.get('settings.theme', 'paper');
    btn.innerHTML = icon(THEME_ICON[t]);
    btn.title = `Theme: ${THEME_NAME[t]}. Click to change.`;
  };
  btn.addEventListener('click', () => {
    const current = store.get('settings.theme', 'paper');
    const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
    store.set('settings.theme', next);
    applyTheme(next);
    paint();
    toast(`Theme: ${THEME_NAME[next]}`, 'ok', THEME_ICON[next]);
  });
  paint();
}

let paletteItems = [];
let lessonsLoaded = false;
let selected = 0;

async function loadLessonsIndex() {
  if (lessonsLoaded) return;
  lessonsLoaded = true;
  try {
    const res = await fetch('src/data/lessons.json');
    const lessons = await res.json();
    for (const l of lessons) {
      paletteItems.push({ group: 'Lessons', label: l.title, sub: `${l.level} · ${l.minutes} min`, path: `/learn/${l.slug}`, icon: 'book-open' });
    }
  } catch (e) {
    /* lessons are optional in the palette */
  }
}

function baseItems() {
  const items = [
    { group: 'Go to', label: 'Home', sub: 'Overview and 3D tour', path: '/', icon: 'house' },
    { group: 'Go to', label: 'QR Studio', sub: 'Create styled QR codes', path: '/qr', icon: 'qr-code' },
    { group: 'Go to', label: 'QR Scanner', sub: 'Camera or image, with a security check', path: '/qr/scan', icon: 'scan' },
    { group: 'Go to', label: 'Bulk QR', sub: 'CSV to a ZIP of codes', path: '/qr/bulk', icon: 'layers' },
    { group: 'Go to', label: 'Barcode Studio', sub: '14 formats, labels and 3D bars', path: '/barcode', icon: 'barcode' },
    { group: 'Go to', label: 'Barcode Scanner', sub: 'Read 1D and 2D barcodes', path: '/barcode/scan', icon: 'scan-line' },
    { group: 'Go to', label: 'Bulk barcodes', sub: 'CSV to barcode images and labels', path: '/barcode/bulk', icon: 'layers' },
    { group: 'Go to', label: 'Encode and decode', sub: '13 encodings', path: '/cipher/encode', icon: 'binary' },
    { group: 'Go to', label: 'Classical ciphers', sub: 'Caesar to Scytale, with a 3D rotor', path: '/cipher/classical', icon: 'shuffle' },
    { group: 'Go to', label: 'Modern cryptography', sub: 'Hashes, AES, ChaCha, RSA, signatures', path: '/cipher/modern', icon: 'key-round' },
    { group: 'Go to', label: 'Pattern detector', sub: 'Work out what unknown text is', path: '/cipher/detect', icon: 'search' },
    { group: 'Go to', label: 'Script compatibility', sub: 'Which methods survive each language', path: '/cipher/matrix', icon: 'type' },
    { group: 'Go to', label: 'Learning centre', sub: '19 lessons with live demos', path: '/learn', icon: 'book-open' },
    { group: 'Go to', label: 'Quiz', sub: 'Daily challenge, timed mode and achievements', path: '/quiz', icon: 'gamepad-2' },
    { group: 'Go to', label: 'Tools', sub: 'Passwords, file hashes, base converter', path: '/tools', icon: 'sliders' },
    { group: 'Go to', label: 'Settings', sub: 'Theme, motion, your data', path: '/settings', icon: 'settings' },
    { group: 'Go to', label: 'About and privacy', sub: 'What is stored, and where', path: '/about', icon: 'shield' },
  ];
  return items;
}

function filterItems(q) {
  const all = [...baseItems(), ...paletteItems];
  if (!q) return all.slice(0, 14);
  const needle = q.toLowerCase();
  return all.filter((i) => (i.label + ' ' + i.sub + ' ' + i.group).toLowerCase().includes(needle)).slice(0, 30);
}

function renderPalette(q) {
  const list = $('#palette-list');
  const items = filterItems(q);
  selected = Math.min(selected, Math.max(0, items.length - 1));
  let group = '';
  list.innerHTML = items.map((it, i) => {
    const head = it.group !== group ? (group = it.group, `<li class="palette-group" role="presentation">${esc(it.group)}</li>`) : '';
    return `${head}<li class="palette-item" role="option" id="pal-${i}" aria-selected="${i === selected}" data-i="${i}">${icon(it.icon)}<span>${esc(it.label)}<small>${esc(it.sub)}</small></span></li>`;
  }).join('') || '<li class="palette-group">Nothing matches. Try “QR”, “cipher” or “quiz”.</li>';
  list.dataset.items = JSON.stringify(items.map((i) => i.path));
  return items;
}

function openPalette() {
  const pal = $('#palette');
  pal.hidden = false;
  const input = $('#palette-input');
  input.value = '';
  selected = 0;
  renderPalette('');
  loadLessonsIndex().then(() => renderPalette(input.value));
  setTimeout(() => input.focus(), 0);
  document.body.style.overflow = 'hidden';
}

function closePalette() {
  const pal = $('#palette');
  if (pal.hidden) return;
  pal.hidden = true;
  document.body.style.overflow = '';
  $('#palette-btn').focus({ preventScroll: true });
}

function setupPalette() {
  const pal = $('#palette');
  const input = $('#palette-input');
  $('#palette-btn').addEventListener('click', openPalette);
  input.addEventListener('input', () => {
    selected = 0;
    renderPalette(input.value.trim());
  });
  input.addEventListener('keydown', (e) => {
    const items = $$('.palette-item');
    if (e.key === 'ArrowDown') { selected = Math.min(items.length - 1, selected + 1); e.preventDefault(); }
    if (e.key === 'ArrowUp') { selected = Math.max(0, selected - 1); e.preventDefault(); }
    if (e.key === 'Enter') {
      const paths = JSON.parse($('#palette-list').dataset.items || '[]');
      const path = paths[selected];
      closePalette();
      if (path) go(path);
      e.preventDefault();
    }
    if (e.key === 'Escape') closePalette();
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      $$('.palette-item').forEach((el, i) => el.setAttribute('aria-selected', String(i === selected)));
      $$('.palette-item')[selected]?.scrollIntoView({ block: 'nearest' });
    }
  });
  $('#palette-list').addEventListener('click', (e) => {
    const li = e.target.closest('.palette-item');
    if (!li) return;
    const paths = JSON.parse($('#palette-list').dataset.items || '[]');
    closePalette();
    go(paths[Number(li.dataset.i)]);
  });
  pal.addEventListener('click', (e) => { if (e.target === pal) closePalette(); });
  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      pal.hidden ? openPalette() : closePalette();
    } else if (e.key === '/' && pal.hidden && !/input|textarea|select/i.test(document.activeElement?.tagName || '')) {
      e.preventDefault();
      openPalette();
    }
  });
}

function setupSkipLink() {
  const skip = document.querySelector('[data-skip]');
  if (!skip) return;
  skip.addEventListener('click', (e) => {
    e.preventDefault();
    const view = document.getElementById('view');
    if (!view) return;
    view.focus({ preventScroll: false });
    view.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
}

export function initShell() {
  applyTheme(store.get('settings.theme', 'paper'));
  renderNav();
  setupSkipLink();
  $('#palette-btn').innerHTML = icon('search');
  const settingsLink = document.querySelector('.dock-tools a[href="#/settings"]');
  if (settingsLink) settingsLink.innerHTML = icon('settings');
  setupTheme();
  setupPalette();
  window.addEventListener('hashchange', () => {
    const path = (location.hash || '#/').slice(1).split('?')[0] || '/';
    markActive(path);
    const pal = $('#palette');
    if (!pal.hidden) closePalette();
  });
  markActive((location.hash || '#/').slice(1).split('?')[0] || '/');
  window.routeTable = routeTable;
}
