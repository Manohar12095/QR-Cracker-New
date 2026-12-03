import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../../src/engines/analyzer.js';
import { inspect, inspectUrl, registrable } from '../../src/engines/inspector.js';
import { compatibility, SAMPLES } from '../../src/engines/languages.js';

test('Base64 is recognised and decoded', () => {
  const r = analyze('SGVsbG8sIFdvcmxkIQ==');
  assert.equal(r.detections[0].id, 'base64');
  assert.equal(r.detections[0].decoded, 'Hello, World!');
});

test('a shifted English sentence is recognised as a Caesar cipher with the right shift', () => {
  const r = analyze('WKH TXLFN EURZQ IRA MXPSV RYHU WKH ODCB GRJ');
  const caesar = r.detections.find((d) => d.id === 'caesar');
  assert.ok(caesar, 'caesar detected');
  assert.match(caesar.label, /shift 3/);
  assert.match(caesar.decoded, /THE QUICK/);
});

test('a SHA-1 hash is recognised by its length', () => {
  const r = analyze('a9993e364706816aba3e25717850c26c9cd0d89d');
  assert.equal(r.detections[0].id, 'hash');
  assert.match(r.detections[0].label, /SHA-1/);
});

test('plain English is recognised, and random text is not called English', () => {
  assert.ok(analyze('The quick brown fox jumps over the lazy dog and this is the end of it').detections.some((d) => d.id === 'plain'));
  assert.ok(!analyze('zq xv kj pw mf').detections.some((d) => d.id === 'plain'));
});

test('empty input is refused, unknown input gets a clear note', () => {
  assert.throws(() => analyze('   '), /Paste some text/);
  assert.ok(analyze('~~~^^^').notes.length > 0);
});

test('stats report length, entropy and letter frequencies', () => {
  const s = analyze('aaaa bbbb').stats;
  assert.equal(s.length, 9);
  assert.equal(s.letters, 8);
  assert.equal(s.topLetters[0][0], 'A');
});

test('inspector: ratings for typical links', () => {
  assert.equal(inspect('https://www.google.com/search?q=cats').risk, 'low');
  assert.equal(inspect('http://example.com/page').risk, 'caution');
  assert.equal(inspect('https://bit.ly/3abc').risk, 'caution');
  for (const bad of ['http://192.168.1.10/login', 'https://paypa1.com/signin', 'https://xn--pple-43d.com', 'https://login.microsoft.com.evil.example/x', 'https://micros0ft-support.top/verify', 'https://google.com@evil.example/', 'javascript:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=']) {
    assert.equal(inspect(bad).risk, 'high', bad);
  }
  assert.equal(inspect('hello world').risk, 'unknown');
  assert.equal(inspect('tel:+911234567890').risk, 'low');
  assert.equal(inspect('WIFI:T:WPA;S:x;P:y;;').risk, 'caution');
});

test('inspector never claims a link is safe and says nothing was opened', () => {
  const r = inspect('https://www.google.com');
  assert.ok(!/is safe/i.test(r.summary));
  assert.match(r.neverOpened, /Nothing was opened/);
  assert.equal(r.riskLabel, 'Low apparent risk');
});

test('inspector explains redirects, registrable domains and UPI payees', () => {
  assert.ok(inspectUrl('https://example.com/go?url=https://other.com').findings.some((f) => /another address/.test(f.text)));
  assert.equal(registrable('a.b.example.co.uk'), 'example.co.uk');
  const upi = inspect('upi://pay?pa=asha%40okbank&pn=Asha%20K&am=25');
  assert.equal(upi.kind, 'payment');
  assert.equal(upi.info.payeeId, 'asha@okbank');
  assert.equal(upi.info.payeeName, 'Asha K');
});

test('language matrix is computed for all samples, and emoji breaks ASCII only', () => {
  const rows = compatibility();
  assert.equal(rows.length, SAMPLES.length);
  const emoji = rows.find((r) => r.sample.id === 'emoji');
  assert.equal(emoji.encodings.ascii, 'fails');
  assert.equal(emoji.encodings.base64, 'works');
  const tamil = rows.find((r) => r.sample.id === 'ta');
  assert.equal(tamil.ciphers.caesar, 'unchanged');
});
