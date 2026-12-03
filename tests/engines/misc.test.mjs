import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseCsv, toRecords, sniffDelimiter } from '../../src/engines/csv.js';
import { buildPdf } from '../../src/engines/pdf.js';
import { renderBody, routeFor } from '../../src/engines/lessons.js';

test('CSV: quotes, embedded commas, doubled quotes, BOM and delimiter detection', () => {
  const r = parseCsv('\uFEFFProduct;Price\n"Coffee, cold";₹120\n"Say ""hi""";₹40\n');
  assert.equal(r.delimiter, ';');
  const { headers, records } = toRecords(r.rows);
  assert.deepEqual(headers, ['Product', 'Price']);
  assert.equal(records[0].Product, 'Coffee, cold');
  assert.equal(records[1].Product, 'Say "hi"');
  assert.equal(sniffDelimiter('a\tb\tc'), '\t');
  assert.equal(toRecords(parseCsv('x,x,\n1,2,3\n').rows).headers.join('|'), 'x|x_2|Column 3');
});

test('PDF: valid structure, page count and cross-reference offsets point at real objects', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const pdf = buildPdf([{ widthMm: 50, heightMm: 30, x: 2, y: 2, w: 46, h: 26, imgW: 10, imgH: 10, jpeg }, { widthMm: 50, heightMm: 30, x: 2, y: 2, w: 46, h: 26, imgW: 10, imgH: 10, jpeg }]);
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.match(text, /\/Count 2/);
  assert.match(text, /\/DCTDecode/);
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  const startxref = Number(/startxref\n(\d+)\n%%EOF/.exec(text)[1]);
  assert.equal(text.slice(startxref, startxref + 4), 'xref');
  const obj = /(\d+) 0 obj/g;
  const offsets = [];
  let m;
  while ((m = obj.exec(text))) offsets.push(Number(m.index));
  const table = text.slice(startxref).split('\n').slice(3, 3 + offsets.length);
  table.forEach((line, i) => assert.equal(Number(line.slice(0, 10)), offsets[i], `object ${i + 1}`));
});

test('lessons: content is escaped, headings, lists, code, bold and tool links are rendered', () => {
  const html = renderBody('## Title\nA **bold** claim with `code` and [[try:/cipher/classical|Try it]].\n\n- one\n- <script>x</script>\n\n```\n<b>raw</b>\n```');
  assert.match(html, /<h2>Title<\/h2>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /href="#\/cipher\/classical"/);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('<pre><code>&lt;b&gt;raw&lt;/b&gt;</code></pre>'));
  assert.equal(routeFor('/does-not-exist'), '#/cipher');
});

test('lesson content from the export contains no raw HTML tags that would need trusting', () => {
  const lessons = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/data/lessons.json', import.meta.url)), 'utf8'));
  for (const l of lessons) {
    const html = renderBody(l.body);
    assert.ok(html.length > 100, l.slug);
    assert.ok(!/<script/i.test(html), l.slug);
  }
});
