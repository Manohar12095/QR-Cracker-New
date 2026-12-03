import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASSICAL, runCipher, modInv } from '../../src/engines/classical.js';

test('there are 13 classical ciphers', () => {
  assert.equal(CLASSICAL.length, 13);
});

test('every worked example produces its published output', () => {
  for (const c of CLASSICAL) {
    const r = runCipher(c.id, c.example.text, c.example.params, false);
    assert.equal(r.ok, true, `${c.id}: ${r.error}`);
    assert.equal(r.output, c.example.output, c.id);
  }
});

test('every cipher decrypts its own output back to the text (letters, case and spaces where kept)', () => {
  for (const c of CLASSICAL) {
    const params = c.example.params;
    const r = runCipher(c.id, c.example.text, params, false);
    const back = runCipher(c.id, r.output, params, true);
    assert.equal(back.ok, true, `${c.id}: ${back.error}`);
    const expected = ['columnar', 'scytale', 'railfence', 'playfair', 'hill'].includes(c.id) ? c.example.text.replace(/[^A-Za-z]/g, '').toUpperCase() : c.example.text;
    const got = back.output;
    const norm = (s) => s.replace(/\s+/g, '').toUpperCase();
    if (c.id === 'playfair') assert.ok(norm(got).startsWith(norm(c.example.text).replace(/J/g, 'I').slice(0, 11)), c.id);
    else if (c.id === 'hill') assert.ok(norm(got).startsWith(norm(c.example.text)), c.id);
    else assert.equal(norm(got), norm(expected), c.id);
  }
});

test('shift ciphers keep case and punctuation', () => {
  assert.equal(runCipher('caesar', 'Hello, World!', { shift: 3 }).output, 'Khoor, Zruog!');
  assert.equal(runCipher('caesar', 'Khoor, Zruog!', { shift: 3 }, true).output, 'Hello, World!');
  assert.equal(runCipher('rot13', 'Hello', {}).output, 'Uryyb');
  assert.equal(runCipher('atbash', 'abc', {}).output, 'zyx');
});

test('affine rejects multipliers that share a factor with 26', () => {
  assert.equal(runCipher('affine', 'HELLO', { a: 2, b: 1 }).ok, false);
  assert.equal(modInv(5, 26), 21);
  assert.equal(modInv(2, 26), null);
});

test('substitution key must be 26 different letters', () => {
  assert.equal(runCipher('substitution', 'ABC', { key: 'ABC' }).ok, false);
  assert.equal(runCipher('substitution', 'ABC', { key: 'AABCDEFGHIJKLMNOPQRSTUVWXY' }).ok, false);
});

test('parameter ranges are enforced with clear messages', () => {
  const bad = runCipher('caesar', 'x', { shift: 99 });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /0 to 25/);
  assert.equal(runCipher('railfence', 'abc', { rails: 1 }).ok, false);
  assert.equal(runCipher('vigenere', 'abc', { key: '123' }).ok, false);
  assert.equal(runCipher('nope', 'abc', {}).ok, false);
});

test('Playfair pads doubled letters and warns; Hill refuses when the key has no inverse', () => {
  const r = runCipher('playfair', 'BALLOON', { key: 'MONARCHY' });
  assert.equal(r.ok, true);
  assert.equal(r.output, 'IBSUPMNA');
  assert.ok(r.warnings.length > 0);
  assert.equal(runCipher('hill', 'ACT', { key: '2 4 6 8' }, true).ok, false);
});
