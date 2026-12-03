/* Pattern detector: ranks the encodings and ciphers that unknown text most resembles. These are hints, not proof. */
import { EngineError, mod } from './common.js';
import { runEncoding } from './encodings.js';

const COMMON = ['THE', 'AND', 'ION', 'THAT', 'ING', 'ENT', 'TION', 'HER', 'FOR', 'ARE', 'WITH', 'THIS', 'HAVE', 'FROM', 'YOU', 'NOT'];
const WORDS = new Set(['THE', 'AND', 'OF', 'TO', 'IS', 'IN', 'IT', 'THAT', 'FOR', 'ARE', 'WITH', 'THIS', 'WAS', 'ON', 'AS', 'BE', 'AT', 'BY', 'WE', 'OR', 'HAVE', 'YOU', 'FROM', 'NOT']);
const EN_FREQ = [8.2, 1.5, 2.8, 4.3, 12.7, 2.2, 2.0, 6.1, 7.0, 0.15, 0.77, 4.0, 2.4, 6.7, 7.5, 1.9, 0.095, 6.0, 6.3, 9.1, 2.8, 0.98, 2.4, 0.15, 2.0, 0.074];
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;

export function stats(text) {
  const letters = text.toUpperCase().replace(/[^A-Z]/g, '');
  const counts = new Array(26).fill(0);
  for (const c of letters) counts[c.charCodeAt(0) - 65] += 1;
  const freq = new Map();
  for (const ch of text) freq.set(ch, (freq.get(ch) || 0) + 1);
  let entropy = 0;
  for (const c of freq.values()) {
    const p = c / text.length;
    entropy -= p * Math.log2(p);
  }
  const L = letters.length;
  const ic = L > 1 ? counts.reduce((s, c) => s + c * (c - 1), 0) / (L * (L - 1)) : 0;
  const top = counts.map((c, i) => [String.fromCharCode(65 + i), c]).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return { length: text.length, uniqueChars: freq.size, entropy: round(entropy, 2), letters: L, indexOfCoincidence: round(ic, 4), topLetters: top };
}

function readable(s) {
  if (!s) return false;
  const printable = [...s].filter((c) => /[\x20-\x7e\u00a0-\uffff\s]/.test(c)).length / [...s].length;
  return printable >= 0.9 && /[A-Za-z\u0900-\u0dff\u0b80-\u0bff\u0600-\u06ff\u3040-\u30ff\u4e00-\u9fff]/.test(s);
}

function isEnglish(text) {
  const tokens = text.toUpperCase().split(/[^A-Z]+/).filter(Boolean);
  if (tokens.length < 4) return false;
  return tokens.filter((t) => WORDS.has(t)).length / tokens.length >= 0.25;
}

function tryEncoding(id, text) {
  const r = runEncoding(id, text, true);
  return r.ok ? r.output : null;
}

function shiftText(text, back) {
  return Array.from(text, (ch) => {
    const up = ch.toUpperCase();
    if (!/[A-Z]/.test(up)) return ch;
    const out = String.fromCharCode(65 + mod(up.charCodeAt(0) - 65 - back, 26));
    return ch === up ? out : out.toLowerCase();
  }).join('');
}

function bestCaesar(letters) {
  let best = null;
  for (let s = 0; s < 26; s += 1) {
    const out = Array.from(letters, (c) => String.fromCharCode(65 + mod(c.charCodeAt(0) - 65 - s, 26))).join('');
    let chi = 0;
    const counts = new Array(26).fill(0);
    for (const c of out) counts[c.charCodeAt(0) - 65] += 1;
    for (let i = 0; i < 26; i += 1) {
      const expected = (EN_FREQ[i] / 100) * out.length;
      chi += ((counts[i] - expected) ** 2) / (expected || 1);
    }
    if (!best || chi < best.chi) best = { shift: s, chi, text: out };
  }
  const score = (t) => COMMON.reduce((n, w) => n + t.split(w).length - 1, 0);
  return { ...best, common: score(best.text), originalCommon: score(letters) };
}

export function analyze(input) {
  const text = String(input == null ? '' : input).trim();
  if (!text) throw new EngineError('Paste some text to analyse.');
  const detections = [];
  const add = (id, label, confidence, reason, decoded) => detections.push({ id, label, confidence, reason, decoded: decoded || null });

  if (/^[0-9a-f]+$/i.test(text)) {
    const names = { 32: 'MD5 (or MD4)', 40: 'SHA-1', 56: 'SHA-224', 64: 'SHA-256', 96: 'SHA-384', 128: 'SHA-512' };
    if (names[text.length]) add('hash', names[text.length] + ' hash', 0.7, `${text.length} hexadecimal characters: the length matches ${names[text.length]}.`);
  }
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(text) && text.length >= 8 && text.length % 4 === 0) {
    const out = tryEncoding('base64', text);
    add('base64', 'Base64', out && readable(out) ? 0.95 : 0.45, out ? 'Valid Base64 length and alphabet.' : 'Base64 alphabet, but it does not decode cleanly.', out);
  }
  if (/^[A-Z2-7]+=*$/.test(text) && text.length >= 8 && text.length % 8 === 0) {
    const out = tryEncoding('base32', text);
    add('base32', 'Base32', out && readable(out) ? 0.85 : 0.4, 'Uppercase letters and 2–7 in blocks of eight.', out);
  }
  if (/^(0x)?([0-9A-Fa-f]{2}[\s:-]?)+$/.test(text) && text.replace(/[\s:-]/g, '').length % 2 === 0 && text.length >= 4) {
    const out = tryEncoding('base16', text);
    add('base16', 'Hexadecimal (Base16)', out && readable(out) ? 0.8 : 0.5, 'Pairs of hexadecimal digits.', out);
  }
  if (/^[01\s]+$/.test(text) && text.replace(/\s/g, '').length >= 8) {
    const out = tryEncoding('binary', text);
    add('binary', 'Binary (8-bit)', out ? 0.9 : 0.4, 'Only 0s and 1s, in groups of eight.', out);
  }
  if (/^\d{1,3}(\s+\d{1,3})+$/.test(text) && text.split(/\s+/).every((x) => Number(x) <= 255)) {
    const out = tryEncoding('decimal', text);
    add('decimal', 'Decimal bytes', out && readable(out) ? 0.7 : 0.45, 'Numbers from 0 to 255, separated by spaces.', out);
  }
  if (/^[0-7]{3}(\s+[0-7]{3})+$/.test(text)) {
    const out = tryEncoding('octal', text);
    add('octal', 'Octal bytes', out && readable(out) ? 0.65 : 0.4, 'Groups of three octal digits.', out);
  }
  if (/^[.\-\s/]+$/.test(text) && /[.-]/.test(text)) {
    const out = tryEncoding('morse', text);
    add('morse', 'Morse code', out ? 0.9 : 0.5, 'Only dots, dashes and spaces.', out);
  }
  if (/%[0-9A-Fa-f]{2}/.test(text)) {
    const out = tryEncoding('url', text);
    add('url', 'URL encoding', out ? 0.85 : 0.5, 'Percent-escapes such as %20.', out);
  }
  if (/&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(text)) {
    const out = tryEncoding('html', text);
    add('html', 'HTML entities', 0.85, 'Named or numeric entities such as &amp; or &#x41;.', out);
  }
  if (/U\+[0-9A-Fa-f]{4,6}/.test(text)) {
    const out = tryEncoding('unicode', text);
    add('unicode', 'Unicode code points', out ? 0.85 : 0.5, 'U+ followed by hexadecimal digits.', out);
  }
  if (/^\d{2,3}(\s+\d{2,3})+$/.test(text) && text.split(/\s+/).every((x) => Number(x) <= 127)) {
    const out = tryEncoding('ascii', text);
    add('ascii', 'ASCII codes', out && readable(out) ? 0.6 : 0.4, 'Numbers from 0 to 127, separated by spaces.', out);
  }

  const letters = text.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 12) {
    const c = bestCaesar(letters.toUpperCase());
    if (c.common >= 2 && c.common > c.originalCommon) {
      const decoded = shiftText(text, c.shift).slice(0, 160);
      add(c.shift === 13 ? 'rot13' : 'caesar', c.shift === 13 ? 'ROT13' : `Caesar (shift ${c.shift})`, 0.8, 'Shifting the letters back gives common English words.', decoded);
    }
    const mirror = Array.from(letters.toUpperCase(), (ch) => String.fromCharCode(90 - (ch.charCodeAt(0) - 65))).join('');
    const mirrorScore = ['THE', 'AND', 'ION', 'THAT'].reduce((n, w) => n + mirror.split(w).length - 1, 0);
    if (mirrorScore >= 3 && mirrorScore > c.originalCommon) add('atbash', 'Atbash', 0.6, 'Mirroring the alphabet gives common English words.', mirror.slice(0, 120));
    const ic = stats(text).indexOfCoincidence;
    if (ic > 0 && ic < 0.05) add('polyalphabetic', 'Polyalphabetic cipher (Vigenère-like)', 0.5, `Index of coincidence ${round(ic, 3)} is close to random, which suggests several alphabets were mixed.`);
    else if (ic >= 0.06 && ic <= 0.075 && c.common < 3) add('monoalphabetic', 'Monoalphabetic substitution or transposition', 0.4, `Index of coincidence ${round(ic, 3)} looks like natural language, but the shifts do not reveal it.`);
  }
  if (isEnglish(text)) add('plain', 'Plain English', 0.9, 'Common English words appear.');
  detections.sort((a, b) => b.confidence - a.confidence);

  const repeats = new Map();
  const squashed = letters.toUpperCase();
  for (let i = 0; i + 3 <= squashed.length; i += 1) {
    const g = squashed.slice(i, i + 3);
    repeats.set(g, (repeats.get(g) || 0) + 1);
  }
  const repeated = [...repeats.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return { stats: stats(text), detections, repeated, notes: detections.length ? [] : ['No known pattern found. The text may be encrypted, random, or in an encoding this tool does not know.'] };
}
