/* Script compatibility: which encodings and ciphers survive each language's characters. Computed, never hard-coded. */
import { ENCODINGS, runEncoding } from './encodings.js';
import { CLASSICAL, runCipher } from './classical.js';

export const SAMPLES = [
  { id: 'en', label: 'English', text: 'The quick brown fox jumps over the lazy dog' },
  { id: 'ta', label: 'Tamil', text: 'தமிழ் மொழி மிகவும் பழமையானது' },
  { id: 'hi', label: 'Hindi', text: 'नमस्ते दुनिया' },
  { id: 'ar', label: 'Arabic', text: 'مرحبا بالعالم' },
  { id: 'ja', label: 'Japanese', text: 'こんにちは世界' },
  { id: 'zh', label: 'Chinese', text: '你好，世界' },
  { id: 'ko', label: 'Korean', text: '안녕하세요 세계' },
  { id: 'ru', label: 'Russian', text: 'Привет, мир' },
  { id: 'el', label: 'Greek', text: 'Γειά σου κόσμε' },
  { id: 'he', label: 'Hebrew', text: 'שלום עולם' },
  { id: 'th', label: 'Thai', text: 'สวัสดีชาวโลก' },
  { id: 'es', label: 'Spanish', text: '¡Hola, mundo! ñandú' },
  { id: 'de', label: 'German', text: 'Grüße aus Köln' },
  { id: 'emoji', label: 'Emoji', text: 'Hi 👋🌍 ✓' },
];

const hasLatin = (s) => /[A-Za-z]/.test(s);

/** Returns one row per sample, each with a status per encoding and per cipher: works, partial, unchanged or fails. */
export function compatibility() {
  return SAMPLES.map((sample) => {
    const encodings = {};
    for (const enc of ENCODINGS) {
      const e = runEncoding(enc.id, sample.text, false);
      if (!e.ok) {
        encodings[enc.id] = 'fails';
        continue;
      }
      const back = runEncoding(enc.id, e.output, true);
      encodings[enc.id] = back.ok && back.output === sample.text ? 'works' : 'fails';
    }
    const ciphers = {};
    for (const c of CLASSICAL) {
      const params = Object.fromEntries(c.params.map((p) => [p.id, p.def]));
      const r = runCipher(c.id, sample.text, params, false);
      if (!r.ok) {
        ciphers[c.id] = 'fails';
        continue;
      }
      if (!hasLatin(sample.text) && c.id !== 'railfence' && c.id !== 'columnar' && c.id !== 'scytale') {
        ciphers[c.id] = 'unchanged';
        continue;
      }
      const back = runCipher(c.id, r.output, params, true);
      const same = back.ok && back.output.toUpperCase() === sample.text.toUpperCase();
      ciphers[c.id] = same ? (r.output === sample.text ? 'unchanged' : 'works') : 'partial';
    }
    return { sample, encodings, ciphers };
  });
}
