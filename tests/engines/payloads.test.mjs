import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPayload, QR_TYPES, BUILDERS, cleanUrl, PayloadError } from '../../src/engines/payloads.js';

test('there are 21 content types and every one has a builder and at least one field', () => {
  assert.equal(QR_TYPES.length, 21);
  for (const t of QR_TYPES) {
    assert.ok(BUILDERS[t.id], t.id);
    assert.ok(t.fields.length > 0, t.id);
  }
});

test('web addresses: http and https allowed, bare domains get https, other schemes refused', () => {
  assert.equal(cleanUrl('example.com'), 'https://example.com');
  assert.equal(cleanUrl('http://example.com/a'), 'http://example.com/a');
  assert.throws(() => cleanUrl('javascript:alert(1)'), PayloadError);
  assert.throws(() => cleanUrl('data:text/html,x'), PayloadError);
  assert.throws(() => cleanUrl('ftp://x.com'), PayloadError);
  assert.throws(() => cleanUrl('https://user:pw@x.com'), PayloadError);
  assert.throws(() => cleanUrl('https://nodot'), PayloadError);
  assert.throws(() => cleanUrl('https://exa mple.com'), PayloadError);
  assert.equal(cleanUrl('localhost:5000'), 'https://localhost:5000');
});

test('Wi-Fi payload escapes special characters and checks WPA length', () => {
  const r = buildPayload('wifi', { ssid: 'Home;Net', password: 'p:ss,word1', security: 'WPA' });
  assert.equal(r.ok, true);
  assert.equal(r.payload, 'WIFI:T:WPA;S:Home\\;Net;P:p\\:ss\\,word1;;');
  assert.equal(buildPayload('wifi', { ssid: 'x', password: 'short', security: 'WPA' }).ok, false);
  assert.equal(buildPayload('wifi', { ssid: 'Open', security: 'nopass' }).payload, 'WIFI:T:nopass;S:Open;;');
  assert.match(buildPayload('wifi', { ssid: 'x', password: 'password1', hidden: true }).payload, /H:true;/);
});

test('contact card, e-mail, phone and SMS', () => {
  const v = buildPayload('vcard', { first_name: 'Asha', last_name: 'K, M', email: 'a@b.co', website: 'example.com' }).payload;
  assert.ok(v.startsWith('BEGIN:VCARD') && v.endsWith('END:VCARD'));
  assert.ok(v.includes('N:K\\, M;Asha;;;'));
  assert.ok(v.includes('URL:https://example.com'));
  assert.equal(buildPayload('vcard', {}).ok, false);
  assert.equal(buildPayload('email', { to: 'a@b.co', subject: 'Hi there', body: 'A&B' }).payload, 'mailto:a@b.co?subject=Hi%20there&body=A%26B');
  assert.equal(buildPayload('email', { to: 'nope' }).ok, false);
  assert.equal(buildPayload('phone', { phone: '+91 (98765) 43210' }).payload, 'tel:+919876543210');
  assert.equal(buildPayload('phone', { phone: 'abc' }).ok, false);
  assert.equal(buildPayload('sms', { phone: '+919876543210', message: 'hello' }).payload, 'SMSTO:+919876543210:hello');
});

test('WhatsApp, social handles and YouTube', () => {
  assert.equal(buildPayload('whatsapp', { phone: '+91 98765-43210', message: 'hi there' }).payload, 'https://wa.me/919876543210?text=hi%20there');
  assert.equal(buildPayload('whatsapp', { phone: '123' }).ok, false);
  assert.equal(buildPayload('instagram', { username: '@asha.k' }).payload, 'https://instagram.com/asha.k');
  assert.equal(buildPayload('instagram', { username: 'bad name!' }).ok, false);
  assert.equal(buildPayload('linkedin', { kind: 'company', handle: 'acme' }).payload, 'https://linkedin.com/company/acme');
  assert.equal(buildPayload('social', { network: 'telegram', handle: 'asha_k1' }).payload, 'https://t.me/asha_k1');
  assert.equal(buildPayload('youtube', { link: '@my.channel' }).payload, 'https://youtube.com/@my.channel');
  assert.equal(buildPayload('youtube', { link: 'https://evil.com/watch' }).ok, false);
});

test('UPI, maps, calendar event', () => {
  const upi = buildPayload('upi', { vpa: 'asha@okbank', name: 'Asha K', amount: '10.5', note: 'tea' });
  assert.equal(upi.payload, 'upi://pay?pa=asha@okbank&pn=Asha%20K&am=10.5&cu=INR&tn=tea');
  assert.equal(buildPayload('upi', { vpa: 'nobank', name: 'A' }).ok, false);
  assert.equal(buildPayload('upi', { vpa: 'asha@okbank', name: 'A', amount: '0' }).ok, false);
  assert.equal(buildPayload('maps', { query: '9.9252, 78.1198' }).payload, 'https://www.google.com/maps/search/?api=1&query=9.9252,78.1198');
  assert.equal(buildPayload('maps', { query: '91.5, 10' }).ok, false);
  const ev = buildPayload('event', { title: 'Fest, 2026', start: '2026-12-01T10:00', end: '2026-12-01T12:30' }).payload;
  assert.ok(ev.includes('DTSTART:20261201T100000') && ev.includes('SUMMARY:Fest\\, 2026'));
  assert.match(buildPayload('event', { title: 'x', start: '2026-12-02T10:00', end: '2026-12-01T10:00' }).error, /cannot end before/);
  assert.match(buildPayload('event', { title: 'x', start: '2026-02-30T10:00', end: '2026-03-01T10:00' }).error, /not a real date/);
});

test('apps, multi-link pages, size limits', () => {
  assert.equal(buildPayload('app', {}).ok, false);
  assert.equal(buildPayload('app', { ios: 'https://evil.com/x' }).ok, false);
  assert.equal(buildPayload('app', { ios: 'https://apps.apple.com/app/id1' }).payload, 'https://apps.apple.com/app/id1');
  const m = JSON.parse(buildPayload('multilink', { title: 'Links', links: 'Site | https://a.com\nMenu | b.com/menu' }).payload);
  assert.deepEqual(m.links.map((l) => l.url), ['https://a.com', 'https://b.com/menu']);
  assert.equal(buildPayload('multilink', { links: 'no separator' }).ok, false);
  assert.equal(buildPayload('multilink', { links: 'x | javascript:alert(1)' }).ok, false);
  assert.equal(buildPayload('text', { text: 'x'.repeat(2100) }).ok, false);
  assert.equal(buildPayload('nope', {}).ok, false);
});
