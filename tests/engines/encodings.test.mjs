import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENCODINGS, runEncoding } from '../../src/engines/encodings.js';

const KNOWN = {
  base64: ['Hello, World!', 'SGVsbG8sIFdvcmxkIQ=='],
  base32: ['foobar', 'MZXW6YTBOI======'],
  base16: ['Hi!', '486921'],
  base58: ['Hello World!', '2NEpo7TZRRrLZSi2U'],
  binary: ['Hi', '01001000 01101001'],
  decimal: ['Hi!', '72 105 33'],
  octal: ['Hi', '110 151'],
  ascii: ['Hi!', '72 105 33'],
  unicode: ['Aé😀', 'U+0041 U+00E9 U+1F600'],
  utf8: ['é', 'C3 A9'],
  url: ['a b & c/d', 'a%20b%20%26%20c%2Fd'],
  html: ['<a href="x">Tom & Jerry</a>', '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&lt;/a&gt;'],
  morse: ['SOS HELP', '... --- ... / .... . .-.. .--.'],
};

test('every encoding matches its known answer', () => {
  for (const [id, [plain, cipher]] of Object.entries(KNOWN)) {
    const e = runEncoding(id, plain, false);
    assert.equal(e.ok, true, `${id}: ${e.error}`);
    assert.equal(e.output, cipher, id);
  }
});

test('every encoding round-trips the same text (Latin, Tamil, emoji)', () => {
  for (const text of ['Hello, World!', 'தமிழ் 👋', 'Aé😀 test']) {
    for (const enc of ENCODINGS) {
      const e = runEncoding(enc.id, text, false);
      if (!e.ok) {
        assert.ok(enc.id === 'ascii' || enc.id === 'morse', `${enc.id} failed on ${text}: ${e.error}`);
        continue;
      }
      const back = runEncoding(enc.id, e.output, true);
      assert.equal(back.ok, true, `${enc.id}: ${back.error}`);
      assert.equal(back.output, enc.id === 'morse' ? text.toUpperCase() : text, enc.id);
    }
  }
});

test('invalid input gives friendly errors, never exceptions', () => {
  assert.equal(runEncoding('base64', '@@@', true).ok, false);
  assert.equal(runEncoding('base32', '1!', true).ok, false);
  assert.equal(runEncoding('binary', '0101', true).ok, false);
  assert.equal(runEncoding('url', '100%', true).ok, false);
  assert.equal(runEncoding('ascii', 'é', false).ok, false);
  assert.equal(runEncoding('morse', '#', false).ok, false);
  assert.equal(runEncoding('unicode', 'U+ZZ', true).ok, false);
  assert.equal(runEncoding('nope', 'x', false).ok, false);
});
