/* Shared helpers for the engines. Nothing here touches the DOM, so every engine also runs in Node tests. */

export class EngineError extends Error {
  constructor(message) {
    super(message);
    this.name = 'EngineError';
  }
}

const encoder = new TextEncoder();

export function bytesOf(text) {
  return encoder.encode(String(text));
}

export function textFromBytes(bytes, label = 'data') {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (e) {
    throw new EngineError(`The ${label} is not valid UTF-8 text, so it cannot be shown as text.`);
  }
}

/** Uniform random integer in [0, n) from the browser's cryptographic generator (never Math.random). */
export function randomInt(n) {
  if (!(n > 0)) throw new EngineError('randomInt needs a positive bound.');
  const limit = 0x100000000 - (0x100000000 % n);
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % n;
  }
}

export function shuffle(items) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function mod(n, m) {
  return ((n % m) + m) % m;
}

export function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Percent-encoding that matches Python's quote(text, safe=''): encodes everything except A-Z a-z 0-9 - _ . ~ */
export function encodeStrict(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}
