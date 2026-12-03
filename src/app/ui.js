/* DOM and interaction helpers shared by every view. */
import { ICONS } from './icons.js';
import { store } from './store.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function icon(name, cls = '') {
  let body = ICONS[name];
  if (!body) {
    (window.__missingIcons ||= new Set()).add(name);
    body = ICONS.circle;
  }
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function html(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}

export function reducedMotionQuery() {
  return window.matchMedia('(prefers-reduced-motion: reduce)');
}

/** Motion follows the setting: "auto" uses the device's reduced-motion preference. */
export function motionAllowed() {
  const m = store.get('settings.motion', 'auto');
  if (m === 'on') return true;
  if (m === 'off') return false;
  return !reducedMotionQuery().matches;
}

export function toast(message, kind = 'info', iconName = 'info') {
  const box = $('#toasts');
  if (!box) return;
  const el = html(`<div class="toast ${kind}" role="status">${icon(iconName)}<span>${esc(message)}</span></div>`);
  box.append(el);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => el.remove(), 3400);
}

export function download(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(filename, text, type = 'text/plain') {
  download(filename, new Blob([text], { type: `${type};charset=utf-8` }));
}

export async function copyText(text, label = 'Copied to the clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    toast(label, 'ok', 'copy');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    toast(ok ? label : 'Select the text and copy it manually', ok ? 'ok' : 'bad', 'copy');
  }
}

export function debounce(fn, ms = 180) {
  let t = 0;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function fmtDate(ts) {
  return new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** Pointer-driven 3D tilt with a spotlight. Disabled when motion is off. Returns a cleanup function. */
export function tilt(el, strength = 9) {
  if (!motionAllowed() || !el) return () => {};
  el.classList.add('tilt');
  const onMove = (e) => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * strength}deg) rotateY(${(x - 0.5) * strength}deg) translateZ(0)`;
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
    el.style.setProperty('--spot', '1');
  };
  const onLeave = () => {
    el.style.transform = '';
    el.style.setProperty('--spot', '0');
  };
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);
  return () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', onLeave);
  };
}

/** Buttons that lean towards the pointer a little. */
export function magnetic(el, strength = 0.22) {
  if (!motionAllowed() || !el) return () => {};
  const onMove = (e) => {
    const r = el.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
  };
  const onLeave = () => {
    el.style.transform = '';
  };
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);
  return () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', onLeave);
  };
}

/** Reveal elements with .reveal as they scroll into view. */
export function revealOnScroll(root) {
  const items = $$('.reveal', root);
  if (!items.length) return () => {};
  if (!motionAllowed() || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('in'));
    return () => {};
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  items.forEach((el, i) => {
    el.style.transitionDelay = `${Math.min(i * 60, 360)}ms`;
    io.observe(el);
  });
  return () => io.disconnect();
}

/** A short burst of coloured particles, used on success (never blocks anything). */
export function burst(x, y, count = 46) {
  if (!motionAllowed()) return;
  const layer = $('#fx-layer');
  if (!layer) return;
  const cvs = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cvs.width = window.innerWidth * dpr;
  cvs.height = window.innerHeight * dpr;
  cvs.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  layer.append(cvs);
  const ctx = cvs.getContext('2d');
  ctx.scale(dpr, dpr);
  const colors = ['#7cf6ff', '#b28bff', '#ff5fa2', '#ffd166', '#7dffb2'];
  const parts = Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2;
    const s = 3 + Math.random() * 7;
    return { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 3, life: 1, c: colors[(Math.random() * colors.length) | 0], r: 2 + Math.random() * 3 };
  });
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    let alive = 0;
    for (const p of parts) {
      p.vy += 14 * dt;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= dt * 1.1;
      if (p.life > 0) {
        alive += 1;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (alive) requestAnimationFrame(frame);
    else cvs.remove();
  };
  requestAnimationFrame(frame);
}

export function setBusy(button, busy, text) {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.dataset.label || button.innerHTML;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.innerHTML = `${icon('hourglass')}<span>${esc(text || 'Working…')}</span>`;
  } else {
    button.disabled = false;
    button.removeAttribute('aria-busy');
    if (button.dataset.label) button.innerHTML = button.dataset.label;
  }
}

export function fileToDataUrl(file, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Choose an image file (PNG, JPG, WebP, GIF or SVG).'));
    if (file.size > maxBytes) return reject(new Error('That image is larger than 2 MB. Choose a smaller one.'));
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('The image could not be read.'));
    r.readAsDataURL(file);
  });
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('That image could not be loaded.'));
    img.src = src;
  });
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The image could not be created.'))), type, quality));
}

export function bytesToKb(n) {
  return n < 1024 ? `${n} bytes` : `${(n / 1024).toFixed(1)} KB`;
}
