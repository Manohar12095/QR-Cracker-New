/* Minimal PDF writer: each page holds one JPEG image, placed at a position and size in millimetres. No dependencies. */
const MM = 72 / 25.4;
const enc = new TextEncoder();

function concat(chunks) {
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let p = 0;
  for (const c of chunks) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

/**
 * pages: [{ widthMm, heightMm, x, y, w, h (mm), imgW, imgH, jpeg: Uint8Array }]
 * Returns the PDF file as a Uint8Array.
 */
export function buildPdf(pages) {
  if (!pages.length) throw new Error('A PDF needs at least one page.');
  const objects = [null, null];
  for (const pg of pages) {
    const pageNum = objects.length + 1;
    const contentNum = pageNum + 1;
    const imgNum = pageNum + 2;
    const w = pg.widthMm * MM;
    const h = pg.heightMm * MM;
    const iw = pg.w * MM;
    const ih = pg.h * MM;
    const x = pg.x * MM;
    const y = h - (pg.y + pg.h) * MM;
    const content = `q ${iw.toFixed(2)} 0 0 ${ih.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im1 Do Q`;
    objects.push([`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w.toFixed(2)} ${h.toFixed(2)}] /Resources << /XObject << /Im1 ${imgNum} 0 R >> >> /Contents ${contentNum} 0 R >>`]);
    objects.push([`<< /Length ${content.length} >>\nstream\n${content}\nendstream`]);
    objects.push([`<< /Type /XObject /Subtype /Image /Width ${pg.imgW} /Height ${pg.imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpeg.length} >>\nstream\n`, pg.jpeg, '\nendstream']);
  }
  const pageNumbers = pages.map((_, i) => 3 + 3 * i);
  objects[0] = ['<< /Type /Catalog /Pages 2 0 R >>'];
  objects[1] = [`<< /Type /Pages /Kids [${pageNumbers.map((n) => n + ' 0 R').join(' ')}] /Count ${pages.length} >>`];

  const chunks = [enc.encode('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n')];
  let pos = chunks[0].length;
  const offsets = [];
  objects.forEach((parts, i) => {
    offsets.push(pos);
    const pieces = [enc.encode(`${i + 1} 0 obj\n`)];
    for (const p of parts) pieces.push(typeof p === 'string' ? enc.encode(p) : p);
    pieces.push(enc.encode('\nendobj\n'));
    for (const piece of pieces) {
      chunks.push(piece);
      pos += piece.length;
    }
  });
  const xrefAt = pos;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) xref += String(off).padStart(10, '0') + ' 00000 n \n';
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info << /Title (QR Cracker 4.0) >> >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  chunks.push(enc.encode(xref));
  return concat(chunks);
}

export function base64ToBytes(dataUrl) {
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
