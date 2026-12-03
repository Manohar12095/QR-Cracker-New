/* Text encodings. They are reversible transformations, not encryption: anyone can decode them. */
import { EngineError, bytesOf, encodeStrict, textFromBytes } from './common.js';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
  N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...',
  ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', _: '..--.-', '"': '.-..-.', $: '...-..-', '@': '.--.-.',
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));

function b64enc(bytes) {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = bytes[i] << 16;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + '==';
  } else if (rest === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + '=';
  }
  return out;
}

function b64dec(text) {
  let s = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.replace(/=+$/, '').length % 4 === 1) {
    throw new EngineError('Not valid Base64: use A–Z, a–z, 0–9, + and / (with = padding only at the end).');
  }
  s = s.replace(/=+$/, '');
  const out = [];
  let buf = 0;
  let bits = 0;
  for (const ch of s) {
    buf = ((buf << 6) | B64.indexOf(ch)) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 255);
    }
  }
  return Uint8Array.from(out);
}

function b32enc(bytes) {
  let out = '';
  let buf = 0;
  let bits = 0;
  for (const b of bytes) {
    buf = ((buf << 8) | b) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += B32[(buf >> bits) & 31];
    }
  }
  if (bits > 0) out += B32[(buf << (5 - bits)) & 31];
  while (out.length % 8) out += '=';
  return out;
}

function b32dec(text) {
  const s = text.replace(/\s+/g, '').replace(/=+$/, '').toUpperCase();
  const out = [];
  let buf = 0;
  let bits = 0;
  for (const ch of s) {
    const v = B32.indexOf(ch);
    if (v < 0) throw new EngineError('Not valid Base32: use only A–Z and the digits 2–7.');
    buf = ((buf << 5) | v) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 255);
    }
  }
  return Uint8Array.from(out);
}

function hexEnc(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
}

function hexDec(text) {
  const s = text.replace(/0x|\\x/gi, '').replace(/[\s,:-]/g, '');
  if (!/^[0-9A-Fa-f]*$/.test(s)) throw new EngineError('Not valid hexadecimal: use the digits 0–9 and the letters A–F.');
  if (s.length % 2) throw new EngineError('Hexadecimal needs an even number of digits (two per byte).');
  return Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
}

function b58enc(bytes) {
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1;
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let out = '';
  while (n > 0n) {
    out = B58[Number(n % 58n)] + out;
    n /= 58n;
  }
  return '1'.repeat(zeros) + out;
}

function b58dec(text) {
  const s = text.trim();
  let zeros = 0;
  while (zeros < s.length && s[zeros] === '1') zeros += 1;
  let n = 0n;
  for (const ch of s) {
    const v = B58.indexOf(ch);
    if (v < 0) throw new EngineError(`“${ch}” is not a Base58 character (Base58 leaves out 0, O, I and l).`);
    n = n * 58n + BigInt(v);
  }
  const body = [];
  while (n > 0n) {
    body.unshift(Number(n & 255n));
    n >>= 8n;
  }
  return Uint8Array.from([...new Array(zeros).fill(0), ...body]);
}

function tokens(text) {
  return text.trim().split(/[\s,]+/).filter(Boolean);
}

function intTokens(text, max, base, label) {
  return tokens(text).map((t) => {
    const v = parseInt(t, base);
    const valid = base === 10 ? /^\d+$/.test(t) : base === 8 ? /^[0-7]+$/.test(t) : /^[01]+$/.test(t);
    if (!valid || Number.isNaN(v) || v > max) throw new EngineError(`“${t}” is not a valid ${label}.`);
    return v;
  });
}

const HTML_NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', '#39': "'" };

export const ENCODINGS = [
  {
    id: 'base64', label: 'Base64', group: 'Binary-to-text', example: 'Hello, World!',
    description: 'Turns bytes into 64 safe characters. Used in e-mail attachments, data URLs and tokens.',
    encode: (t) => b64enc(bytesOf(t)),
    decode: (t) => textFromBytes(b64dec(t), 'decoded data'),
  },
  {
    id: 'base32', label: 'Base32', group: 'Binary-to-text', example: 'foobar',
    description: 'Uppercase letters and 2–7. Easy to read aloud; used by TOTP authenticator secrets.',
    encode: (t) => b32enc(bytesOf(t)),
    decode: (t) => textFromBytes(b32dec(t), 'decoded data'),
  },
  {
    id: 'base16', label: 'Base16 (hex)', group: 'Binary-to-text', example: 'Hi!',
    description: 'Two hexadecimal digits per byte. Common in hashes, colours and memory dumps.',
    encode: (t) => hexEnc(bytesOf(t)),
    decode: (t) => textFromBytes(hexDec(t), 'decoded data'),
  },
  {
    id: 'base58', label: 'Base58', group: 'Binary-to-text', example: 'Hello World!',
    description: 'Like Base64 without look-alike characters (no 0, O, I or l). Used in Bitcoin addresses.',
    encode: (t) => b58enc(bytesOf(t)),
    decode: (t) => textFromBytes(b58dec(t), 'decoded data'),
  },
  {
    id: 'binary', label: 'Binary (8-bit)', group: 'Numbers', example: 'Hi',
    description: 'Each byte written as eight 0s and 1s.',
    encode: (t) => Array.from(bytesOf(t), (b) => b.toString(2).padStart(8, '0')).join(' '),
    decode(t) {
      const s = t.replace(/\s+/g, '');
      if (!/^[01]+$/.test(s) || s.length % 8) throw new EngineError('Binary needs only 0 and 1, in groups of eight bits.');
      const out = [];
      for (let i = 0; i < s.length; i += 8) out.push(parseInt(s.slice(i, i + 8), 2));
      return textFromBytes(Uint8Array.from(out), 'decoded data');
    },
  },
  {
    id: 'decimal', label: 'Decimal bytes', group: 'Numbers', example: 'Hi!',
    description: 'Each byte as a number from 0 to 255.',
    encode: (t) => Array.from(bytesOf(t)).join(' '),
    decode: (t) => textFromBytes(Uint8Array.from(intTokens(t, 255, 10, 'byte value (0–255)')), 'decoded data'),
  },
  {
    id: 'octal', label: 'Octal bytes', group: 'Numbers', example: 'Hi!',
    description: 'Each byte as three octal digits.',
    encode: (t) => Array.from(bytesOf(t), (b) => b.toString(8).padStart(3, '0')).join(' '),
    decode: (t) => textFromBytes(Uint8Array.from(intTokens(t, 255, 8, 'octal byte (000–377)')), 'decoded data'),
  },
  {
    id: 'ascii', label: 'ASCII codes', group: 'Text', example: 'Hi!',
    description: 'The code of each character, from 0 to 127. Only English letters, digits and symbols.',
    encode(t) {
      return Array.from(t, (ch) => {
        const cp = ch.codePointAt(0);
        if (cp > 127) throw new EngineError(`ASCII has no code for “${ch}”. Use UTF-8 hex or Unicode instead.`);
        return String(cp);
      }).join(' ');
    },
    decode: (t) => intTokens(t, 127, 10, 'ASCII code (0–127)').map((c) => String.fromCharCode(c)).join(''),
  },
  {
    id: 'unicode', label: 'Unicode code points', group: 'Text', example: 'Aé😀',
    description: 'Every character as its Unicode number (U+ and hexadecimal). Works for every script and emoji.',
    encode: (t) => Array.from(t, (ch) => 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' '),
    decode(t) {
      return tokens(t).map((tok) => {
        if (!/^U\+[0-9A-Fa-f]{1,6}$/i.test(tok)) throw new EngineError(`“${tok}” is not a Unicode code point such as U+0041.`);
        const cp = parseInt(tok.slice(2), 16);
        if (cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) throw new EngineError(`U+${tok.slice(2)} is not a valid character.`);
        return String.fromCodePoint(cp);
      }).join('');
    },
  },
  {
    id: 'utf8', label: 'UTF-8 bytes (hex)', group: 'Text', example: 'Tamil: தமிழ்',
    description: 'The exact bytes UTF-8 uses for each character, in hexadecimal.',
    encode: (t) => Array.from(bytesOf(t), (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' '),
    decode: (t) => textFromBytes(hexDec(t), 'decoded data'),
  },
  {
    id: 'url', label: 'URL encoding', group: 'Web', example: 'a b & c/d',
    description: 'Percent-encoding for web addresses: a space becomes %20.',
    encode: (t) => encodeStrict(t),
    decode(t) {
      if (/%(?![0-9A-Fa-f]{2})/.test(t)) throw new EngineError('A % sign must be followed by two hexadecimal digits, such as %20.');
      try {
        return decodeURIComponent(t);
      } catch (e) {
        throw new EngineError('These percent-escapes do not form valid UTF-8 text.');
      }
    },
  },
  {
    id: 'html', label: 'HTML entities', group: 'Web', example: '<a href="x">Tom & Jerry</a>',
    description: 'Characters written safely inside web pages: &lt; &amp; and &#x…; for everything outside ASCII.',
    encode(t) {
      const named = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
      return Array.from(t, (ch) => {
        if (named[ch]) return named[ch];
        const cp = ch.codePointAt(0);
        return cp > 127 ? `&#x${cp.toString(16).toUpperCase()};` : ch;
      }).join('');
    },
    decode(t) {
      return t.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (whole, name) => {
        if (name[0] === '#') {
          const cp = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
          if (cp > 0x10ffff) return whole;
          return String.fromCodePoint(cp);
        }
        return Object.prototype.hasOwnProperty.call(HTML_NAMED, name) ? HTML_NAMED[name] : whole;
      });
    },
  },
  {
    id: 'morse', label: 'Morse code', group: 'Signals', example: 'SOS HELP',
    description: 'Dots and dashes. Letters are separated by spaces and words by a slash.',
    encode(t) {
      return t.toUpperCase().split(/\s+/).filter(Boolean).map((word) => Array.from(word, (ch) => {
        if (!MORSE[ch]) throw new EngineError(`Morse code has no symbol for “${ch}”.`);
        return MORSE[ch];
      }).join(' ')).join(' / ');
    },
    decode(t) {
      return t.trim().split(/\s*\/\s*/).map((word) => word.split(/\s+/).filter(Boolean).map((code) => {
        if (!MORSE_REV[code]) throw new EngineError(`“${code}” is not a Morse letter, digit or symbol.`);
        return MORSE_REV[code];
      }).join('')).join(' ');
    },
  },
];

export function encodingById(id) {
  return ENCODINGS.find((e) => e.id === id) || null;
}

/** Run an encoding. Returns { ok, output } or { ok: false, error }. */
export function runEncoding(id, text, decode = false) {
  const enc = encodingById(id);
  if (!enc) return { ok: false, error: 'Choose an encoding.' };
  try {
    return { ok: true, output: decode ? enc.decode(text) : enc.encode(text) };
  } catch (e) {
    if (e instanceof EngineError) return { ok: false, error: e.message };
    throw e;
  }
}
