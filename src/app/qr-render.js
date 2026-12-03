/* Styled QR rendering (qr-code-styling), frames, logos, readability checks and a real decode test (jsQR). */
import { ensure } from './loader.js';
import { loadImage } from './ui.js';

export const DOT_TYPES = [['square', 'Square'], ['dots', 'Dots'], ['rounded', 'Rounded'], ['extra-rounded', 'Extra rounded'], ['classy', 'Classy'], ['classy-rounded', 'Classy rounded']];
export const EYE_FRAMES = [['square', 'Square'], ['extra-rounded', 'Rounded'], ['dot', 'Circle']];
export const EYE_DOTS = [['square', 'Square'], ['dot', 'Dot']];
export const FRAMES = [['none', 'No frame'], ['border', 'Simple border'], ['rounded', 'Rounded border'], ['banner-bottom', 'Label below'], ['banner-top', 'Label above']];

export const PRESETS = [
  { id: 'prism', label: 'Prism', fg: '#101024', bg: '#ffffff', dots: 'rounded', eyeFrame: 'extra-rounded', eyeDot: 'dot', gradient: { on: true, type: 'linear', c1: '#2bb8d6', c2: '#8a5cf6', rotation: 45 } },
  { id: 'classic', label: 'Classic', fg: '#000000', bg: '#ffffff', dots: 'square', eyeFrame: 'square', eyeDot: 'square', gradient: { on: false } },
  { id: 'navy', label: 'Navy', fg: '#0b2a5b', bg: '#ffffff', dots: 'rounded', eyeFrame: 'extra-rounded', eyeDot: 'dot', gradient: { on: false } },
  { id: 'sunset', label: 'Sunset', fg: '#9a3412', bg: '#fff7ed', dots: 'dots', eyeFrame: 'extra-rounded', eyeDot: 'dot', gradient: { on: true, type: 'linear', c1: '#ea580c', c2: '#be123c', rotation: 45 } },
  { id: 'forest', label: 'Forest', fg: '#14532d', bg: '#f0fdf4', dots: 'classy-rounded', eyeFrame: 'rounded', eyeDot: 'dot', gradient: { on: false } },
  { id: 'mono', label: 'Mono dots', fg: '#111827', bg: '#ffffff', dots: 'classy', eyeFrame: 'square', eyeDot: 'square', gradient: { on: false } },
];

export function defaultStyle() {
  return {
    fg: '#101024', bg: '#ffffff', transparent: false, margin: 4, size: 1024, ecl: 'M',
    dots: 'rounded', eyeFrame: 'extra-rounded', eyeDot: 'dot', eyeFrameColor: '#101024', eyeDotColor: '#101024',
    gradient: { on: false, type: 'linear', c1: '#2bb8d6', c2: '#8a5cf6', rotation: 45 },
    logo: '', logoSize: 22, logoMargin: 4, hideDots: true,
    frame: 'none', frameLabel: 'SCAN ME', frameColor: '#101024', frameLabelColor: '#ffffff', frameTextSize: 34,
  };
}

export function applyPreset(style, preset) {
  return {
    ...style,
    fg: preset.fg, bg: preset.bg, dots: preset.dots, eyeFrame: preset.eyeFrame, eyeDot: preset.eyeDot,
    eyeFrameColor: preset.gradient.on ? preset.gradient.c1 : preset.fg,
    eyeDotColor: preset.gradient.on ? preset.gradient.c2 : preset.fg,
    gradient: { ...style.gradient, ...preset.gradient }, transparent: false,
  };
}

export function luminance(hex) {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function contrastRatio(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function options(style, data, size) {
  const o = {
    width: size, height: size, type: 'canvas', data,
    margin: Math.round((style.margin * size) / 40),
    qrOptions: { errorCorrectionLevel: style.logo && style.ecl === 'L' ? 'M' : style.ecl },
    dotsOptions: { type: style.dots, color: style.fg },
    backgroundOptions: { color: style.transparent ? 'rgba(0,0,0,0)' : style.bg },
    cornersSquareOptions: { type: style.eyeFrame, color: style.eyeFrameColor || style.fg },
    cornersDotOptions: { type: style.eyeDot, color: style.eyeDotColor || style.fg },
  };
  if (style.gradient.on) {
    o.dotsOptions.gradient = { type: style.gradient.type, rotation: (style.gradient.rotation * Math.PI) / 180, colorStops: [{ offset: 0, color: style.gradient.c1 }, { offset: 1, color: style.gradient.c2 }] };
  }
  if (style.logo) {
    o.image = style.logo;
    o.imageOptions = { hideBackgroundDots: style.hideDots, imageSize: style.logoSize / 100, margin: style.logoMargin, crossOrigin: 'anonymous' };
  }
  return o;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws a frame and an optional label around the QR canvas. Returns a new canvas. */
function compose(style, qrCanvas) {
  if (style.frame === 'none') return qrCanvas;
  const size = qrCanvas.width;
  const pad = Math.round(size * 0.07);
  const bar = Math.round(size * 0.17);
  const hasLabel = Boolean((style.frameLabel || '').trim());
  const top = style.frame === 'banner-top' && hasLabel ? bar : 0;
  const bottom = style.frame === 'banner-bottom' && hasLabel ? bar : 0;
  const W = size + 2 * pad;
  const H = size + 2 * pad + top + bottom;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const radius = style.frame === 'rounded' ? Math.round(size * 0.09) : style.frame === 'border' ? Math.round(size * 0.02) : Math.round(size * 0.04);
  const bw = Math.max(3, Math.round(size * 0.012));
  if (!style.transparent) {
    ctx.fillStyle = style.bg;
    roundRect(ctx, 0, 0, W, H, radius);
    ctx.fill();
  }
  ctx.strokeStyle = style.frameColor;
  ctx.fillStyle = style.frameColor;
  ctx.lineWidth = bw;
  if (style.frame === 'border' || style.frame === 'rounded' || hasLabel) {
    roundRect(ctx, bw / 2, bw / 2, W - bw, H - bw, radius);
    ctx.stroke();
  }
  if (hasLabel && (style.frame === 'banner-top' || style.frame === 'banner-bottom')) {
    ctx.save();
    roundRect(ctx, 0, 0, W, H, radius);
    ctx.clip();
    const bannerH = bar + pad / 2 - bw;
    const y0 = style.frame === 'banner-top' ? 0 : H - bannerH - 1;
    ctx.fillRect(0, y0, W, bannerH + 1);
    ctx.restore();
    let pt = (style.frameTextSize * size) / 512;
    const label = style.frameLabel.trim();
    do {
      ctx.font = `700 ${Math.round(pt)}px "Syne", "Space Grotesk", system-ui, sans-serif`;
      pt -= 1;
    } while (ctx.measureText(label).width > W * 0.86 && pt > 8);
    ctx.fillStyle = style.frameLabelColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, W / 2, y0 + (bannerH + 1) / 2);
  }
  ctx.drawImage(qrCanvas, pad, pad + top);
  return c;
}

/** Render the styled code to a canvas. Frames and labels are drawn on top. */
export async function renderQr(text, style, size = 512) {
  await ensure('vendor/qr-code-styling.js');
  const qr = new window.QRCodeStyling(options(style, text, size));
  const blob = await qr.getRawData('png');
  const img = await loadImage(URL.createObjectURL(blob));
  const base = document.createElement('canvas');
  base.width = img.naturalWidth;
  base.height = img.naturalHeight;
  base.getContext('2d').drawImage(img, 0, 0);
  URL.revokeObjectURL(img.src);
  return compose(style, base);
}

/** Vector export (SVG) of the code itself. Frames are PNG and PDF only. */
export async function renderQrSvg(text, style, size = 1024) {
  await ensure('vendor/qr-code-styling.js');
  const qr = new window.QRCodeStyling({ ...options(style, text, size), type: 'svg' });
  const blob = await qr.getRawData('svg');
  return blob.text();
}

/** Readability advice based on the design. Warnings are advice, not guarantees. */
export function readabilityChecks(style, text, bytes) {
  const out = [];
  const bgc = style.transparent ? '#ffffff' : style.bg;
  const colours = [style.fg, style.eyeFrameColor || style.fg, style.eyeDotColor || style.fg];
  if (style.gradient.on) colours.push(style.gradient.c1, style.gradient.c2);
  const worst = Math.min(...colours.map((c) => contrastRatio(c, bgc)));
  if (luminance(style.fg) > luminance(bgc)) out.push({ level: 'bad', text: 'Light code on a dark background is often unreadable. Use a dark code on a light background.' });
  if (worst < 3) out.push({ level: 'bad', text: `Contrast is too low (${worst.toFixed(1)}:1). Aim for 7:1 or more.` });
  else if (worst < 4.5) out.push({ level: 'warn', text: `Contrast is modest (${worst.toFixed(1)}:1). Darker dots or a lighter background scan faster in poor light.` });
  if (style.transparent) out.push({ level: 'warn', text: 'The background is transparent, so scanning depends on the surface behind the code. Print on plain, light paper.' });
  if (style.logo) {
    if (style.logoSize > 30) out.push({ level: 'bad', text: `The logo covers about ${Math.round(style.logoSize * style.logoSize / 100)}% of the code. Keep it at 25% or less.` });
    if (style.ecl === 'L' || style.ecl === 'M') out.push({ level: 'warn', text: 'With a logo, choose error correction Q or H so the hidden modules can be recovered.' });
  }
  if (style.margin < 4) out.push({ level: 'warn', text: 'The quiet zone (margin) is below 4 modules. Scanners need an empty border.' });
  if (bytes > 900) out.push({ level: 'warn', text: `Dense content (${bytes} bytes). Print it larger, or shorten the link.` });
  if (style.dots === 'dots' || style.dots === 'classy') out.push({ level: 'info', text: 'Decorative dots are a little harder for older scanners. Print at least 2.5 cm wide.' });
  if (!out.length) out.push({ level: 'ok', text: 'No design problems detected. Still test with your own phone before printing.' });
  return out;
}

/** Decode the rendered image with jsQR and compare with what was encoded. */
export async function decodeCheck(canvas, expected) {
  await ensure('vendor/jsqr.js');
  const s = Math.min(1, 900 / canvas.width);
  const work = document.createElement('canvas');
  work.width = Math.round(canvas.width * s);
  work.height = Math.round(canvas.height * s);
  const ctx = work.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, work.width, work.height);
  ctx.drawImage(canvas, 0, 0, work.width, work.height);
  const data = ctx.getImageData(0, 0, work.width, work.height);
  const hit = window.jsQR(data.data, data.width, data.height, { inversionAttempts: 'dontInvert' });
  if (!hit) return { state: 'fail', text: 'The test scanner could not read this design. Raise the contrast, use error correction Q or H, or simplify the dots.' };
  if (hit.data === expected) return { state: 'pass', text: 'Test scan passed: the finished image decodes back to exactly what you entered.' };
  return { state: 'fail', text: 'The image decodes, but to different content. Something in the design corrupts the code.' };
}
