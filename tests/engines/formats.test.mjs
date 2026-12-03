import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMATS, validateBarcode, checkScanned, gs1Check, isbn10Check, upceToUpca } from '../../src/engines/formats.js';

test('there are 14 formats and every example validates', () => {
  assert.equal(FORMATS.length, 14);
  for (const f of FORMATS) {
    const r = validateBarcode(f.id, f.example);
    assert.equal(r.ok, true, `${f.id}: ${r.error}`);
  }
});

test('GS1 check digits (EAN, UPC, ITF-14)', () => {
  assert.equal(gs1Check('400638133393'), 1);
  assert.equal(gs1Check('03600029145'), 2);
  assert.equal(validateBarcode('ean13', '400638133393').text, '4006381333931');
  assert.deepEqual(validateBarcode('ean13', '4006381333930').ok, false);
  assert.match(validateBarcode('ean13', '4006381333930').error, /correct last digit is 1/);
  assert.equal(validateBarcode('upca', '03600029145').text, '036000291452');
  assert.equal(validateBarcode('ean8', '9638507').text, '96385074');
  assert.equal(validateBarcode('itf14', '1540014128876').text, '15400141288763');
});

test('UPC-E expansion and check digit', () => {
  assert.equal(upceToUpca('0', '425261'), '04210000526');
  assert.equal(validateBarcode('upce', '04252614').text, '04252614');
  assert.equal(validateBarcode('upce', '0425261').ok, false);
});

test('ISBN-10 converts to ISBN-13; ISBN-13 check is verified', () => {
  const r = validateBarcode('isbn', '0306406152');
  assert.equal(r.text, '9780306406157');
  assert.equal(isbn10Check('030640615'), '2');
  assert.equal(validateBarcode('isbn', '9780306406158').ok, false);
  assert.equal(validateBarcode('isbn', '978-0-306-40615-7').ok, true);
});

test('ISSN check digit and interleaved, codabar and 2D limits', () => {
  assert.equal(validateBarcode('issn', '03785955').ok, true);
  assert.equal(validateBarcode('issn', '03785956').ok, false);
  assert.equal(isbn10Check('0306406152'.slice(0, 9)), '2');
  assert.equal(validateBarcode('itf', '123').ok, false);
  assert.equal(validateBarcode('itf', '1234').ok, true);
  assert.equal(validateBarcode('codabar', 'a123a').text, 'A123A');
  assert.equal(validateBarcode('codabar', '123').ok, false);
  assert.equal(validateBarcode('code39', 'item').text, 'ITEM');
  assert.equal(validateBarcode('code128', 'x'.repeat(81)).ok, false);
  assert.equal(validateBarcode('datamatrix', '').ok, false);
});

test('scanned values: check digits reported honestly', () => {
  assert.equal(checkScanned('ean13', '4006381333931').valid, true);
  assert.equal(checkScanned('ean13', '4006381333930').valid, false);
  assert.equal(checkScanned('code128', 'ABC').checked, false);
  assert.equal(checkScanned('upce', '04252614').valid, true);
});
