/* Barcode formats: strict validation, check digits and the exact value handed to the renderer. */
import { EngineError } from './common.js';

export class FormatError extends EngineError {}

export function gs1Check(dataDigits) {
  let sum = 0;
  const n = dataDigits.length;
  for (let i = 0; i < n; i += 1) {
    const d = Number(dataDigits[n - 1 - i]);
    sum += i % 2 === 0 ? d * 3 : d;
  }
  return (10 - (sum % 10)) % 10;
}

export function gs1Valid(digits) {
  return gs1Check(digits.slice(0, -1)) === Number(digits.slice(-1));
}

export function isbn10Check(nine) {
  let s = 0;
  for (let i = 0; i < 9; i += 1) s += (10 - i) * Number(nine[i]);
  const r = (11 - (s % 11)) % 11;
  return r === 10 ? 'X' : String(r);
}

export function issnCheck(seven) {
  let s = 0;
  for (let i = 0; i < 7; i += 1) s += (8 - i) * Number(seven[i]);
  const r = (11 - (s % 11)) % 11;
  return r === 10 ? 'X' : String(r);
}

/** Expand a 6-digit UPC-E body into the 11 data digits of UPC-A (number system + manufacturer + item). */
export function upceToUpca(ns, six) {
  const [a, b, c, d, e, f] = six.split('');
  let mfr;
  let item;
  if ('012'.includes(f)) {
    mfr = a + b + f + '00';
    item = '00' + c + d + e;
  } else if (f === '3') {
    mfr = a + b + c + '00';
    item = '000' + d + e;
  } else if (f === '4') {
    mfr = a + b + c + d + '0';
    item = '0000' + e;
  } else {
    mfr = a + b + c + d + e;
    item = '0000' + f;
  }
  return ns + mfr + item;
}

function digitsOnly(value, label) {
  if (!/^\d+$/.test(value)) throw new FormatError(`${label} must contain digits only.`);
  return value;
}

function withCheck(value, lengths, label, note) {
  const digits = digitsOnly(value, label);
  if (!lengths.includes(digits.length)) {
    throw new FormatError(`${label} needs ${lengths.slice(0, -1).join(' or ')} digits${lengths.length > 1 ? ' (the last one is the check digit, which can be left out)' : ''}.`);
  }
  if (digits.length === lengths[lengths.length - 1]) {
    if (!gs1Valid(digits)) throw new FormatError(`${label} check digit is wrong. The correct last digit is ${gs1Check(digits.slice(0, -1))}.`);
    return { text: digits, notes: [] };
  }
  const check = gs1Check(digits);
  return { text: digits + check, notes: [`Check digit ${check} was added.`] };
}

const PRINTABLE = /^[\x20-\x7e]*$/;

export const FORMATS = [
  {
    id: 'code128', label: 'Code 128', group: '1D', bcid: 'code128', example: 'Hello-123',
    hint: 'Any printable ASCII. The most flexible 1D format, for labels, shipping and inventory.',
    validate(v) {
      if (!v || v.length > 80 || !PRINTABLE.test(v)) throw new FormatError('Code 128 takes 1–80 printable ASCII characters.');
      return { text: v, display: v, notes: [] };
    },
  },
  {
    id: 'code39', label: 'Code 39', group: '1D', bcid: 'code39', example: 'ITEM-1',
    hint: 'Capital letters, digits, space and - . $ / + %. Common in industry and logistics.',
    validate(v0) {
      const v = v0.toUpperCase();
      if (!/^[0-9A-Z \-.$/+%]{1,43}$/.test(v)) throw new FormatError('Code 39 takes capital letters, digits and - . $ / + % space (up to 43).');
      return { text: v, display: v, notes: v !== v0 ? ['Converted to capitals, as Code 39 requires.'] : [] };
    },
  },
  {
    id: 'ean13', label: 'EAN-13', group: 'Retail', bcid: 'ean13', example: '400638133393',
    hint: 'The retail barcode on most packaged goods. 12 digits plus a check digit (added if missing).',
    validate(v) {
      const r = withCheck(v, [12, 13], 'EAN-13', '');
      return { text: r.text, display: r.text, notes: r.notes };
    },
  },
  {
    id: 'ean8', label: 'EAN-8', group: 'Retail', bcid: 'ean8', example: '9638507',
    hint: 'A short retail code for small packages. 7 digits plus a check digit.',
    validate(v) {
      const r = withCheck(v, [7, 8], 'EAN-8', '');
      return { text: r.text, display: r.text, notes: r.notes };
    },
  },
  {
    id: 'upca', label: 'UPC-A', group: 'Retail', bcid: 'upca', example: '03600029145',
    hint: 'The North American retail code. 11 digits plus a check digit.',
    validate(v) {
      const r = withCheck(v, [11, 12], 'UPC-A', '');
      return { text: r.text, display: r.text, notes: r.notes };
    },
  },
  {
    id: 'upce', label: 'UPC-E', group: 'Retail', bcid: 'upce', example: '04252614',
    hint: 'A compressed UPC for small items. 6 digits, or 8 with number system and check digit.',
    validate(v) {
      const digits = digitsOnly(v, 'UPC-E');
      let ns = '0';
      let six;
      if (digits.length === 6) {
        six = digits;
      } else if (digits.length === 8) {
        ns = digits[0];
        if (ns !== '0' && ns !== '1') throw new FormatError('UPC-E number system must be 0 or 1.');
        six = digits.slice(1, 7);
        const expected = gs1Check(upceToUpca(ns, six));
        if (Number(digits[7]) !== expected) throw new FormatError(`UPC-E check digit is wrong. The correct last digit is ${expected}.`);
      } else {
        throw new FormatError('UPC-E needs 6 digits, or 8 digits with the number system and check digit.');
      }
      const check = gs1Check(upceToUpca(ns, six));
      const text = ns + six + check;
      return { text, display: text, notes: digits.length === 6 ? [`Expanded to ${text} with check digit ${check}.`] : [] };
    },
  },
  {
    id: 'itf14', label: 'ITF-14', group: 'Logistics', bcid: 'itf14', example: '15400141288763',
    hint: 'Shipping-carton code. 13 digits plus a check digit.',
    validate(v) {
      const r = withCheck(v, [13, 14], 'ITF-14', '');
      return { text: r.text, display: r.text, notes: r.notes };
    },
  },
  {
    id: 'itf', label: 'ITF (Interleaved 2 of 5)', group: 'Logistics', bcid: 'interleaved2of5', example: '1234567890',
    hint: 'Digits only, in pairs, so the number of digits must be even.',
    validate(v) {
      digitsOnly(v, 'Interleaved 2 of 5');
      if (v.length < 2 || v.length % 2) throw new FormatError('Interleaved 2 of 5 needs an even number of digits (at least 2).');
      return { text: v, display: v, notes: [] };
    },
  },
  {
    id: 'codabar', label: 'Codabar', group: 'Logistics', bcid: 'rationalizedcodabar', example: 'A123456A',
    hint: 'Digits and - $ : / . + with start and stop letters A, B, C or D (for example A123A).',
    validate(v0) {
      const v = v0.toUpperCase();
      if (!/^[A-D][0-9\-$:/.+]*[A-D]$/.test(v)) throw new FormatError('Codabar starts and ends with A, B, C or D, with digits and - $ : / . + in between.');
      return { text: v, display: v, notes: v !== v0 ? ['Converted to capitals.'] : [] };
    },
  },
  {
    id: 'isbn', label: 'ISBN (books)', group: 'Publishing', bcid: 'isbn', example: '0306406152',
    hint: 'ISBN-10 or ISBN-13. ISBN-10 is converted to ISBN-13, which is what shops scan.',
    validate(v) {
      const s = v.replace(/[\s-]/g, '').toUpperCase();
      let thirteen;
      const notes = [];
      if (/^\d{9}[\dX]$/.test(s)) {
        const expected = isbn10Check(s.slice(0, 9));
        if (s[9] !== expected) throw new FormatError(`ISBN-10 check digit is wrong. The correct last character is ${expected}.`);
        const body = '978' + s.slice(0, 9);
        thirteen = body + gs1Check(body);
        notes.push('Converted from ISBN-10 to ISBN-13, the form shops scan.');
      } else if (/^\d{13}$/.test(s)) {
        if (!/^97[89]/.test(s)) throw new FormatError('An ISBN-13 starts with 978 or 979.');
        if (!gs1Valid(s)) throw new FormatError(`ISBN-13 check digit is wrong. The correct last digit is ${gs1Check(s.slice(0, 12))}.`);
        thirteen = s;
      } else {
        throw new FormatError('An ISBN has 10 characters (the last can be X) or 13 digits.');
      }
      return { text: thirteen, display: thirteen, alttext: 'ISBN ' + thirteen.replace(/^(\d{3})(\d)(\d{5})(\d{3})(\d)$/, '$1-$2-$3-$4-$5'), notes };
    },
  },
  {
    id: 'issn', label: 'ISSN (periodicals)', group: 'Publishing', bcid: 'issn', example: '03785955',
    hint: 'Journals and magazines. Seven digits plus a check digit (which can be X).',
    validate(v) {
      const s = v.replace(/[\s-]/g, '').toUpperCase();
      let eight;
      const notes = [];
      if (/^\d{7}$/.test(s)) {
        eight = s + issnCheck(s);
        notes.push(`Check digit ${eight.slice(-1)} was added.`);
      } else if (/^\d{7}[\dX]$/.test(s)) {
        const expected = issnCheck(s.slice(0, 7));
        if (s[7] !== expected) throw new FormatError(`ISSN check digit is wrong. The correct last character is ${expected}.`);
        eight = s;
      } else {
        throw new FormatError('An ISSN has 7 digits, or 8 characters (the last can be X).');
      }
      return { text: eight, display: eight, alttext: 'ISSN ' + eight.slice(0, 4) + '-' + eight.slice(4), notes };
    },
  },
  {
    id: 'datamatrix', label: 'Data Matrix', group: '2D', bcid: 'datamatrix', example: 'PART:A-1042',
    hint: 'Small square 2D code for parts and electronics. Holds about 500 characters.',
    validate(v) {
      if (!v || v.length > 500 || [...v].some((c) => c.codePointAt(0) > 0xff)) throw new FormatError('Data Matrix takes up to 500 characters from the Latin-1 set.');
      return { text: v, display: v, notes: [] };
    },
  },
  {
    id: 'pdf417', label: 'PDF417', group: '2D', bcid: 'pdf417', example: 'HELLO PDF417',
    hint: 'Stacked 2D code used on boarding passes and ID cards. Holds up to 500 characters.',
    validate(v) {
      if (!v || v.length > 500 || !PRINTABLE.test(v)) throw new FormatError('PDF417 takes up to 500 printable ASCII characters.');
      return { text: v, display: v, notes: [] };
    },
  },
  {
    id: 'aztec', label: 'Aztec', group: '2D', bcid: 'azteccode', example: 'TICKET-7',
    hint: 'Square 2D code without a quiet-zone border, used on tickets and transport passes.',
    validate(v) {
      if (!v || v.length > 1000 || !PRINTABLE.test(v)) throw new FormatError('Aztec takes up to 1000 printable ASCII characters.');
      return { text: v, display: v, notes: [] };
    },
  },
];

export function formatById(id) {
  return FORMATS.find((f) => f.id === id) || null;
}

/** Validate a value for a format. Never throws: returns { ok, ... } or { ok: false, error }. */
export function validateBarcode(id, value) {
  const fmt = formatById(id);
  if (!fmt) return { ok: false, error: 'Choose a barcode format.' };
  const raw = String(value == null ? '' : value).trim();
  if (!raw) return { ok: false, error: 'Enter the value to encode.' };
  try {
    const r = fmt.validate(raw);
    return { ok: true, id, label: fmt.label, bcid: fmt.bcid, text: r.text, display: r.display, alttext: r.alttext || r.display, notes: r.notes || [] };
  } catch (e) {
    if (e instanceof FormatError) return { ok: false, id, error: e.message };
    throw e;
  }
}

/** Check digits of a value read by a scanner, where one applies. */
export function checkScanned(formatId, value) {
  const v = String(value || '');
  const gs1 = ['ean13', 'ean8', 'upca', 'itf14'];
  if (gs1.includes(formatId) && /^\d+$/.test(v)) {
    const ok = gs1Valid(v);
    return { checked: true, valid: ok, note: ok ? 'Check digit is valid.' : 'Check digit does not match: the code may be damaged or misread.' };
  }
  if (formatId === 'upce' && /^\d{8}$/.test(v)) {
    const ok = gs1Check(upceToUpca(v[0], v.slice(1, 7))) === Number(v[7]);
    return { checked: true, valid: ok, note: ok ? 'Check digit is valid.' : 'Check digit does not match.' };
  }
  return { checked: false, valid: null, note: 'This format has no check digit to verify.' };
}

/** Known-good sample values for every format, used by the tests and the "try an example" buttons. */
export function examples() {
  return FORMATS.map((f) => ({ id: f.id, value: f.example }));
}
