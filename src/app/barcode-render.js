/* Barcode rendering (bwip-js), label layout and 3D geometry input. */
import { ensure } from './loader.js';

export async function ensureBwip() {
  await ensure('vendor/bwip-js.min.js');
}

export function barcodeOptions(v, o = {}) {
  const opts = {
    bcid: v.bcid,
    text: v.text,
    scale: o.scale || 3,
    height: o.height || 12,
    includetext: o.showText !== false,
    textxalign: 'center',
    textsize: o.textSize || 10,
    barcolor: (o.barColor || '000000').replace('#', ''),
    backgroundcolor: (o.background || 'ffffff').replace('#', ''),
    paddingwidth: 10,
    paddingheight: 6,
  };
  if (v.alttext && v.alttext !== v.display) opts.alttext = v.alttext;
  return opts;
}

export async function renderBarcodeCanvas(v, o = {}) {
  await ensureBwip();
  const canvas = document.createElement('canvas');
  window.bwipjs.toCanvas(canvas, barcodeOptions(v, o));
  return canvas;
}

export async function renderBarcodeSvg(v, o = {}) {
  await ensureBwip();
  return window.bwipjs.toSVG(barcodeOptions(v, o));
}

/** Print-ready label, 300 dpi. Size in millimetres. */
export function labelCanvas(barcode, { widthMm, heightMm, product = '', price = '', serial = '' }) {
  const dpi = 300;
  const px = (mm) => Math.round((mm / 25.4) * dpi);
  const W = px(widthMm);
  const H = px(heightMm);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d6d3e0';
  ctx.lineWidth = Math.max(1, Math.round(W / 300));
  ctx.strokeRect(1, 1, W - 2, H - 2);
  const pad = Math.round(W * 0.05);
  let y = pad;
  ctx.fillStyle = '#111111';
  ctx.textBaseline = 'top';
  if (product) {
    const fs = Math.round(H * 0.11);
    ctx.font = `700 ${fs}px "Space Grotesk", system-ui, sans-serif`;
    ctx.fillText(truncate(ctx, product, W - pad * 2), pad, y);
    y += fs * 1.35;
  }
  const footerH = price || serial ? Math.round(H * 0.13) : 0;
  const availH = H - y - pad - footerH;
  const scale = Math.min((W - pad * 2) / barcode.width, availH / barcode.height);
  const bw = barcode.width * scale;
  const bh = barcode.height * scale;
  ctx.drawImage(barcode, (W - bw) / 2, y + (availH - bh) / 2, bw, bh);
  if (price || serial) {
    const fs = Math.round(H * 0.1);
    ctx.font = `600 ${fs}px "JetBrains Mono", monospace`;
    if (price) ctx.fillText(price, pad, H - pad - fs);
    if (serial) {
      ctx.textAlign = 'right';
      ctx.fillText(serial, W - pad, H - pad - fs);
      ctx.textAlign = 'left';
    }
  }
  return c;
}

function truncate(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}

/** Turn the bars of a bwip-js SVG into rectangles for the 3D view: [{x, width, height}] in module units. */
export function barsFromSvg(svgText) {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const rects = [...doc.querySelectorAll('rect')].filter((r) => {
    const fill = (r.getAttribute('fill') || '#000').toLowerCase();
    return fill !== '#fff' && fill !== '#ffffff' && fill !== 'white';
  });
  const vb = (doc.documentElement.getAttribute('viewBox') || '0 0 100 100').split(/\s+/).map(Number);
  const bars = rects.map((r) => ({
    x: Number(r.getAttribute('x')) || 0,
    y: Number(r.getAttribute('y')) || 0,
    width: Number(r.getAttribute('width')) || 0,
    height: Number(r.getAttribute('height')) || 0,
  })).filter((b) => b.width > 0 && b.height > 0);
  return { bars, viewBox: vb };
}
