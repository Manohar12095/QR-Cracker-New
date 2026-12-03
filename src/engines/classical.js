/* Classical ciphers. Teaching implementations: each returns the output plus short step notes and warnings. */
import { EngineError, mod } from './common.js';

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function gcd(a, b) {
  return b === 0 ? Math.abs(a) : gcd(b, a % b);
}

/** Modular inverse of a mod m, or null when none exists. */
export function modInv(a, m) {
  let r0 = mod(a, m);
  let r1 = m;
  let s0 = 1;
  let s1 = 0;
  while (r1 !== 0) {
    const q = Math.floor(r0 / r1);
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  return r0 === 1 ? mod(s0, m) : null;
}

/** Apply fn(index) -> index to every A–Z / a–z letter, keeping case and everything else unchanged. */
function mapLetters(text, fn) {
  return Array.from(text, (ch) => {
    const up = ch.toUpperCase();
    const i = A.indexOf(up);
    if (i < 0 || !/[A-Za-z]/.test(ch)) return ch;
    const out = A[mod(fn(i), 26)];
    return ch === up ? out : out.toLowerCase();
  }).join('');
}

function letterSteps(input, output, note) {
  const pairs = [];
  for (let i = 0; i < input.length && pairs.length < 6; i += 1) {
    if (/[A-Za-z]/.test(input[i])) pairs.push(`${input[i]} → ${output[i]}  (${note})`);
  }
  return pairs;
}

function clean(text) {
  return text.toUpperCase().replace(/[^A-Z]/g, '');
}

function keyLetters(key, label) {
  const k = clean(key || '');
  if (!k) throw new EngineError(`${label} needs at least one letter.`);
  return k;
}

function vigenereLike(text, key, decrypt, beaufort) {
  const ks = keyLetters(key, 'The keyword');
  let j = 0;
  const output = Array.from(text, (ch) => {
    const up = ch.toUpperCase();
    const i = A.indexOf(up);
    if (i < 0 || !/[A-Za-z]/.test(ch)) return ch;
    const k = A.indexOf(ks[j % ks.length]);
    j += 1;
    let out;
    if (beaufort) out = mod(k - i, 26);
    else out = mod(decrypt ? i - k : i + k, 26);
    const letter = A[out];
    return ch === up ? letter : letter.toLowerCase();
  }).join('');
  const usage = `key ${ks[0]} for the first letter, repeating ${ks}`;
  return { output, steps: [usage], warnings: ks.length < 4 ? ['Short keywords are easy to find: the repeating pattern shows the key length.'] : [] };
}

function playfairTable(key) {
  const seen = new Set();
  const table = [];
  for (const ch of clean(key || '').replace(/J/g, 'I')) {
    if (!seen.has(ch)) {
      seen.add(ch);
      table.push(ch);
    }
  }
  for (const ch of 'ABCDEFGHIKLMNOPQRSTUVWXYZ') {
    if (!seen.has(ch)) {
      seen.add(ch);
      table.push(ch);
    }
  }
  return table;
}

function determinant(m) {
  const n = m.length;
  if (n === 1) return m[0][0];
  if (n === 2) return m[0][0] * m[1][1] - m[0][1] * m[1][0];
  let d = 0;
  for (let j = 0; j < n; j += 1) {
    const minor = m.slice(1).map((row) => row.filter((_, c) => c !== j));
    d += (j % 2 === 0 ? 1 : -1) * m[0][j] * determinant(minor);
  }
  return d;
}

function invertMod26(m) {
  const n = m.length;
  const detInv = modInv(determinant(m), 26);
  if (detInv === null) {
    throw new EngineError('This Hill key has no inverse modulo 26, so it cannot decrypt. Pick a key whose determinant shares no factor with 26.');
  }
  const adj = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_v, j) => {
    const minor = [];
    for (let r = 0; r < n; r += 1) {
      if (r === j) continue;
      minor.push(m[r].filter((_c, c) => c !== i));
    }
    return mod(((i + j) % 2 === 0 ? 1 : -1) * determinant(minor), 26);
  }));
  return adj.map((row) => row.map((v) => mod(v * detInv, 26)));
}

function parseHillKey(key) {
  const parts = String(key || '').trim().split(/[\s,]+/).filter(Boolean);
  let values;
  if (parts.length && parts.every((p) => /^-?\d+$/.test(p))) values = parts.map((p) => mod(Number(p), 26));
  else values = clean(key || '').split('').map((c) => A.indexOf(c));
  const n = Math.round(Math.sqrt(values.length));
  if (!((n === 2 || n === 3) && n * n === values.length)) {
    throw new EngineError('The Hill key must be 4 numbers (a 2×2 matrix) or 9 numbers (3×3), or the same number of letters.');
  }
  const m = [];
  for (let i = 0; i < n; i += 1) m.push(values.slice(i * n, i * n + n));
  return m;
}

function railIndex(n, rails) {
  const cycle = 2 * (rails - 1);
  return Array.from({ length: n }, (_, i) => Math.min(i % cycle, cycle - (i % cycle)));
}

function transpose(chars, k, order, decrypt) {
  const n = chars.length;
  if (!decrypt) {
    const cols = Array.from({ length: k }, (_, j) => chars.filter((_c, i) => i % k === j).join(''));
    return order.map((j) => cols[j]).join('');
  }
  const lengths = Array.from({ length: k }, (_, j) => Math.floor(n / k) + (j < n % k ? 1 : 0));
  const cols = new Array(k);
  let pos = 0;
  const text = chars.join('');
  for (const j of order) {
    cols[j] = Array.from(text.slice(pos, pos + lengths[j]));
    pos += lengths[j];
  }
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(cols[i % k][Math.floor(i / k)]);
  return out.join('');
}

function columnOrder(key) {
  const k = key.length;
  return Array.from({ length: k }, (_, i) => i).sort((a, b) => (key[a] < key[b] ? -1 : key[a] > key[b] ? 1 : a - b));
}

const impl = {
  caesar(text, p, decrypt) {
    const k = decrypt ? -p.shift : p.shift;
    const output = mapLetters(text, (i) => i + k);
    return { output, steps: letterSteps(text, output, `shift ${mod(k, 26)}`) };
  },
  rot13(text) {
    const output = mapLetters(text, (i) => i + 13);
    return { output, steps: letterSteps(text, output, 'shift 13') };
  },
  rot47(text) {
    const output = Array.from(text, (ch) => {
      const c = ch.codePointAt(0);
      return c >= 33 && c <= 126 ? String.fromCharCode(33 + mod(c - 33 + 47, 94)) : ch;
    }).join('');
    return { output, steps: ['Each printable character moves 47 places along the ASCII table 33–126.'] };
  },
  atbash(text) {
    const output = mapLetters(text, (i) => 25 - i);
    return { output, steps: letterSteps(text, output, 'mirror') };
  },
  affine(text, p, decrypt) {
    if (gcd(p.a, 26) !== 1) throw new EngineError('The multiplier a must share no factor with 26. Use 1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23 or 25.');
    const inv = modInv(p.a, 26);
    const output = mapLetters(text, (i) => (decrypt ? inv * (i - p.b) : p.a * i + p.b));
    return { output, steps: [decrypt ? `x = ${inv}·(y − ${p.b}) mod 26` : `y = (${p.a}·x + ${p.b}) mod 26`] };
  },
  substitution(text, p, decrypt) {
    const k = clean(p.key);
    if (k.length !== 26 || new Set(k).size !== 26) throw new EngineError('The substitution key must contain all 26 letters exactly once.');
    const inv = new Array(26);
    for (let i = 0; i < 26; i += 1) inv[A.indexOf(k[i])] = i;
    const output = mapLetters(text, (i) => (decrypt ? inv[i] : A.indexOf(k[i])));
    return { output, steps: letterSteps(text, output, 'key lookup'), warnings: [] };
  },
  vigenere(text, p, decrypt) {
    return vigenereLike(text, p.key, decrypt, false);
  },
  beaufort(text, p) {
    return vigenereLike(text, p.key, false, true);
  },
  playfair(text, p, decrypt) {
    const table = playfairTable(p.key);
    const pos = {};
    table.forEach((ch, i) => { pos[ch] = i; });
    const letters = clean(text).replace(/J/g, 'I');
    if (!letters) throw new EngineError('Playfair needs letters to work on.');
    const pairs = [];
    const warnings = [];
    if (!decrypt) {
      let i = 0;
      while (i < letters.length) {
        const a = letters[i];
        if (i + 1 >= letters.length) {
          pairs.push([a, 'X']);
          warnings.push('A pad letter X was added to finish the last pair.');
          i += 1;
        } else if (letters[i + 1] === a) {
          pairs.push([a, 'X']);
          warnings.push('A pad letter X separates two equal letters.');
          i += 1;
        } else {
          pairs.push([a, letters[i + 1]]);
          i += 2;
        }
      }
    } else {
      if (letters.length % 2) throw new EngineError('Playfair decryption needs an even number of letters.');
      for (let i = 0; i < letters.length; i += 2) pairs.push([letters[i], letters[i + 1]]);
      warnings.push('Decryption cannot restore the pad letters X that encryption added.');
    }
    const d = decrypt ? -1 : 1;
    let output = '';
    for (const [a, b] of pairs) {
      const pa = pos[a];
      const pb = pos[b];
      const ra = Math.floor(pa / 5);
      const ca = pa % 5;
      const rb = Math.floor(pb / 5);
      const cb = pb % 5;
      if (ra === rb) {
        output += table[ra * 5 + mod(ca + d, 5)] + table[rb * 5 + mod(cb + d, 5)];
      } else if (ca === cb) {
        output += table[mod(ra + d, 5) * 5 + ca] + table[mod(rb + d, 5) * 5 + cb];
      } else {
        output += table[ra * 5 + cb] + table[rb * 5 + ca];
      }
    }
    const square = [0, 1, 2, 3, 4].map((r) => table.slice(r * 5, r * 5 + 5).join(' ')).join(' / ');
    return { output, steps: [`square: ${square}`, `${pairs.length} letter pairs`], warnings: [...new Set(warnings)] };
  },
  hill(text, p, decrypt) {
    const m = parseHillKey(p.key);
    const n = m.length;
    const letters = clean(text);
    if (!letters) throw new EngineError('Hill needs letters to work on.');
    const warnings = [];
    let work = letters;
    if (!decrypt) {
      while (work.length % n) {
        work += 'X';
        if (!warnings.length) warnings.push('Pad letters X were added so the text fills whole blocks.');
      }
    } else if (work.length % n) {
      throw new EngineError(`Hill decryption needs the number of letters to be a multiple of ${n}.`);
    }
    const matrix = decrypt ? invertMod26(m) : m;
    let output = '';
    for (let b = 0; b < work.length; b += n) {
      const v = Array.from(work.slice(b, b + n), (c) => A.indexOf(c));
      for (let r = 0; r < n; r += 1) {
        let s = 0;
        for (let c = 0; c < n; c += 1) s += matrix[r][c] * v[c];
        output += A[mod(s, 26)];
      }
    }
    if (letters.length !== text.replace(/[^A-Za-z]/g, '').length) warnings.push('Only letters are encrypted; other characters were dropped.');
    return { output, steps: [`${n}×${n} matrix, ${work.length / n} blocks`], warnings };
  },
  railfence(text, p, decrypt) {
    const chars = Array.from(text);
    const n = chars.length;
    if (!n) throw new EngineError('Rail fence needs text to work on.');
    const rail = railIndex(n, p.rails);
    if (!decrypt) {
      const rows = Array.from({ length: p.rails }, () => []);
      chars.forEach((ch, i) => rows[rail[i]].push(ch));
      const output = rows.map((r) => r.join('')).join('');
      return { output, steps: [`${p.rails} rails, read row by row`] };
    }
    const counts = Array.from({ length: p.rails }, (_, r) => rail.filter((x) => x === r).length);
    const rows = [];
    let pos = 0;
    for (let r = 0; r < p.rails; r += 1) {
      rows.push(chars.slice(pos, pos + counts[r]));
      pos += counts[r];
    }
    const cursor = new Array(p.rails).fill(0);
    const output = rail.map((r) => rows[r][cursor[r]++]).join('');
    return { output, steps: [`${p.rails} rails, zig-zag reading`] };
  },
  columnar(text, p, decrypt) {
    const key = clean(p.key);
    if (!key) throw new EngineError('The transposition keyword needs at least one letter.');
    const chars = Array.from(text.replace(/\s+/g, ''));
    const output = transpose(chars, key.length, columnOrder(key), decrypt);
    return { output, steps: [`column order: ${columnOrder(key).map((j) => key[j]).join(' ')}`], warnings: ['Spaces are removed before transposition.'] };
  },
  scytale(text, p, decrypt) {
    const chars = Array.from(text.replace(/\s+/g, ''));
    const order = Array.from({ length: p.diameter }, (_, i) => i);
    const output = transpose(chars, p.diameter, order, decrypt);
    return { output, steps: [`rod diameter ${p.diameter}`], warnings: ['Spaces are removed before transposition.'] };
  },
};

export const CLASSICAL = [
  { id: 'caesar', name: 'Caesar', family: 'Monoalphabetic', params: [{ id: 'shift', label: 'Shift (0–25)', type: 'int', min: 0, max: 25, def: 3 }],
    explain: 'Every letter moves forward by the same number of places. The key is a single number.', example: { text: 'ATTACK AT DAWN', params: { shift: 3 }, output: 'DWWDFN DW GDZQ' },
    weakness: 'Only 25 keys, so every one can be tried in seconds.' },
  { id: 'rot13', name: 'ROT13', family: 'Monoalphabetic', params: [], explain: 'Caesar with shift 13. Applying it twice returns the original text.',
    example: { text: 'HELLO', params: {}, output: 'URYYB' }, weakness: 'Not secret. It only hides text from a quick glance.' },
  { id: 'rot47', name: 'ROT47', family: 'Monoalphabetic', params: [], explain: 'Rotates every printable ASCII character (33–126) by 47 places. Self-inverse.',
    example: { text: 'Hello', params: {}, output: 'w6==@' }, weakness: 'Obfuscation only. Anyone can reverse it with the same tool.' },
  { id: 'atbash', name: 'Atbash', family: 'Monoalphabetic', params: [], explain: 'A becomes Z, B becomes Y, and so on. Self-inverse.',
    example: { text: 'HELLO', params: {}, output: 'SVOOL' }, weakness: 'The mapping never changes, so it is trivially broken.' },
  { id: 'affine', name: 'Affine', family: 'Monoalphabetic',
    params: [{ id: 'a', label: 'a (coprime with 26)', type: 'int', min: 1, max: 25, def: 5 }, { id: 'b', label: 'b (0–25)', type: 'int', min: 0, max: 25, def: 8 }],
    explain: 'Each letter x becomes (a·x + b) mod 26. The multiplier a must share no factor with 26.',
    example: { text: 'AFFINECIPHER', params: { a: 5, b: 8 }, output: 'IHHWVCSWFRCP' }, weakness: 'Two letter frequencies are enough to recover a and b.' },
  { id: 'substitution', name: 'Substitution', family: 'Monoalphabetic', params: [{ id: 'key', label: 'Key: 26 different letters', type: 'text', def: 'QWERTYUIOPASDFGHJKLZXCVBNM' }],
    explain: 'Each letter is replaced by the letter at the same position in a shuffled alphabet.', example: { text: 'HELLO', params: { key: 'QWERTYUIOPASDFGHJKLZXCVBNM' }, output: 'ITSSG' },
    weakness: 'Letter frequencies and common words break it quickly.' },
  { id: 'vigenere', name: 'Vigenère', family: 'Polyalphabetic', params: [{ id: 'key', label: 'Keyword', type: 'text', def: 'LEMON' }],
    explain: 'Each letter is shifted by the matching letter of a repeating keyword.', example: { text: 'ATTACKATDAWN', params: { key: 'LEMON' }, output: 'LXFOPVEFRNHR' },
    weakness: 'Repeated patterns reveal the key length. Each part is then a Caesar cipher.' },
  { id: 'beaufort', name: 'Beaufort', family: 'Polyalphabetic', params: [{ id: 'key', label: 'Keyword', type: 'text', def: 'FORTIFICATION' }],
    explain: 'Like Vigenère, but the key is subtracted. Encrypting and decrypting are the same operation.', example: { text: 'WEAREDISCOVERED', params: { key: 'FORTIFICATION' }, output: 'JKRCECAKYFNKWBL' },
    weakness: 'The same weakness as Vigenère: short repeating keys are easy to find.' },
  { id: 'playfair', name: 'Playfair', family: 'Digraph', params: [{ id: 'key', label: 'Keyword', type: 'text', def: 'MONARCHY' }],
    explain: 'Letters are encrypted in pairs with a 5×5 square built from the keyword. J is merged into I.',
    example: { text: 'INSTRUMENTS', params: { key: 'MONARCHY' }, output: 'GATLMZCLRQXA' }, weakness: 'Pairs keep some frequency information, so it is weak against modern analysis.' },
  { id: 'hill', name: 'Hill', family: 'Polygraphic', params: [{ id: 'key', label: 'Matrix (4 or 9 numbers, or letters)', type: 'text', def: '3 3 2 5' }],
    explain: 'Groups of letters are multiplied by a key matrix modulo 26. The matrix must be invertible mod 26 to decrypt.',
    example: { text: 'ACT', params: { key: 'GYBNQKURP' }, output: 'POH' }, weakness: 'A few known plaintext letters let an attacker solve for the matrix.' },
  { id: 'railfence', name: 'Rail fence', family: 'Transposition', params: [{ id: 'rails', label: 'Rails (2–50)', type: 'int', min: 2, max: 50, def: 3 }],
    explain: 'Letters are written in a zig-zag across the rails, then read row by row.', example: { text: 'WEAREDISCOVERED', params: { rails: 3 }, output: 'WECRERDSOEEAIVD' },
    weakness: 'The letters are unchanged, only their order. Short texts are easy to rearrange.' },
  { id: 'columnar', name: 'Columnar transposition', family: 'Transposition', params: [{ id: 'key', label: 'Keyword', type: 'text', def: 'ZEBRAS' }],
    explain: 'The text is written in rows under the keyword and read column by column, in alphabetical order of the key letters.',
    example: { text: 'WEAREDISCOVERED', params: { key: 'ZEBRAS' }, output: 'EVACDESERODEWIR' }, weakness: 'Rearranging the columns can recover it on longer texts.' },
  { id: 'scytale', name: 'Scytale', family: 'Transposition', params: [{ id: 'diameter', label: 'Rod diameter (2–20)', type: 'int', min: 2, max: 20, def: 4 }],
    explain: 'A strip of leather wrapped around a rod. Letters are read in columns as wide as the rod.', example: { text: 'WEAREDISCOVERED', params: { diameter: 4 }, output: 'WECREDOEAIVDRSE' },
    weakness: 'Only as many keys as the message length allows. Trivially brute-forced.' },
];

export function classicalById(id) {
  return CLASSICAL.find((c) => c.id === id) || null;
}

function readParams(spec, raw) {
  const out = {};
  for (const p of spec.params) {
    const value = raw && raw[p.id] !== undefined && raw[p.id] !== '' ? raw[p.id] : p.def;
    if (p.type === 'int') {
      const n = Number(value);
      if (!Number.isInteger(n) || n < p.min || n > p.max) throw new EngineError(`${p.label.replace(/\s*\(.*\)$/, '')} must be a whole number from ${p.min} to ${p.max}.`);
      out[p.id] = n;
    } else {
      out[p.id] = String(value);
    }
  }
  return out;
}

/** Run a classical cipher. Returns { ok, output, steps, warnings } or { ok: false, error }. */
export function runCipher(id, text, params = {}, decrypt = false) {
  const spec = classicalById(id);
  if (!spec) return { ok: false, error: 'Choose a cipher.' };
  try {
    const p = readParams(spec, params);
    const r = impl[id](String(text == null ? '' : text), p, decrypt);
    return { ok: true, output: r.output, steps: r.steps || [], warnings: r.warnings || [] };
  } catch (e) {
    if (e instanceof EngineError) return { ok: false, error: e.message };
    throw e;
  }
}
