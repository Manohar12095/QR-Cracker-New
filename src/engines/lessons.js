/* Lesson renderer: a small, escaped mini-markup (headings, bullets, code, bold, tool links). Nothing from the content is trusted as HTML. */
import { escapeHtml } from './common.js';

const ROUTES = {
  '/cipher/encoding': '#/cipher/encode',
  '/cipher/encodings': '#/cipher/encode',
  '/cipher/classical': '#/cipher/classical',
  '/cipher/encryption': '#/cipher/modern',
  '/cipher/modern': '#/cipher/modern',
  '/cipher/detector': '#/cipher/detect',
  '/learn': '#/learn',
  '/quiz': '#/quiz',
};

export function routeFor(path) {
  return ROUTES[path] || '#/cipher';
}

function inline(escaped) {
  return escaped
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[\[try:([^|\]]+)\|([^\]]+)\]\]/g, (m, path, label) => `<a class="lesson-try" href="${routeFor(path.trim())}">${label}</a>`);
}

export function renderBody(body) {
  const lines = String(body == null ? '' : body).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let para = [];
  let list = [];
  let code = null;
  const flushParagraph = () => {
    if (para.length) {
      out.push(`<p>${inline(escapeHtml(para.join(' ')))}</p>`);
      para = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      out.push(`<ul>${list.map((li) => `<li>${inline(escapeHtml(li))}</li>`).join('')}</ul>`);
      list = [];
    }
  };
  for (const raw of lines) {
    if (code !== null) {
      if (raw.trim() === '```') {
        out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
        code = null;
      } else {
        code.push(raw);
      }
      continue;
    }
    if (raw.trim() === '```') {
      flushParagraph();
      flushList();
      code = [];
    } else if (/^##\s+/.test(raw)) {
      flushParagraph();
      flushList();
      out.push(`<h2>${inline(escapeHtml(raw.replace(/^##\s+/, '')))}</h2>`);
    } else if (/^\s*-\s+/.test(raw)) {
      flushParagraph();
      list.push(raw.replace(/^\s*-\s+/, ''));
    } else if (!raw.trim()) {
      flushParagraph();
      flushList();
    } else {
      flushList();
      para.push(raw.trim());
    }
  }
  if (code !== null) out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
  flushParagraph();
  flushList();
  return out.join('\n');
}
