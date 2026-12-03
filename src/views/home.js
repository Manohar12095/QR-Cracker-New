/* Home: the 3D hero, module cards, the feature ticker and what this device has done. */
import { icon, esc, tilt, revealOnScroll } from '../app/ui.js';
import { store } from '../app/store.js';
import { mountHero } from '../3d/hero.js';

const MODULES = [
  { path: '/qr', title: 'QR Studio', icon: 'qr-code', text: 'Style, frame and test QR codes for 21 kinds of content. Export PNG, SVG or print-ready PDF.' },
  { path: '/qr/scan', title: 'QR Scanner', icon: 'scan', text: 'Read codes with the camera or an image, and check every link for warning signs before you open it.' },
  { path: '/barcode', title: 'Barcode Studio', icon: 'barcode', text: 'Fourteen formats with check digits, labels, and bars you can turn in 3D.' },
  { path: '/cipher/encode', title: 'Cipher Lab', icon: 'lock', text: 'Encodings, classical ciphers with a rotor, modern cryptography, and a detector for unknown text.' },
  { path: '/learn', title: 'Learning Centre', icon: 'book-open', text: 'Nineteen lessons from Caesar to RSA, each with a live demo and exercises.' },
  { path: '/quiz', title: 'Quiz', icon: 'gamepad-2', text: 'Practice, timed rounds, a daily challenge, streaks and achievements. Everything stays on your device.' },
];

const HERO_CHIPS = [
  ['qr-code', '21 QR content types'],
  ['barcode', '14 barcode formats'],
  ['lock', '13 encodings · 13 ciphers'],
];

const FEATURES = ['21 QR content types', '14 barcode formats', '13 encodings and 13 classical ciphers', 'Modern cryptography in your browser', 'Live 3D QR, barcode and rotor views', 'Works offline after the first visit', 'No accounts. No database. No tracking.'];

function deviceStats() {
  const h = store.get('history', []);
  const count = (t) => h.filter((x) => x.type === t).length;
  return [
    { label: 'Codes made', value: count('qr-gen') + count('barcode-gen') },
    { label: 'Codes read', value: count('qr-scan') + count('barcode-scan') },
    { label: 'Lessons done', value: Object.values(store.get('progress.lessons', {})).filter(Boolean).length },
    { label: 'Quiz XP', value: store.get('quiz.xp', 0) },
  ];
}

export default {
  title: 'Home',
  async mount(el, { go }) {
    el.innerHTML = `
      <section class="hero landing-hero">
        <div class="hero-copy reveal in">
          <span class="hero-kicker"><span class="hero-kicker-dot" aria-hidden="true"></span>Public lab · v4.0 · no sign-in</span>
          <span class="eyebrow">Explore · Encode · Decode · Learn</span>
          <h1 class="hero-title">Crack the code.<br><span class="grad">Keep your privacy.</span></h1>
          <p class="lead">A public lab for QR codes, barcodes, ciphers and cryptography. It runs on your device: no sign-in, no database, and no tracking.</p>
          <div class="hero-actions">
            <a class="btn primary hero-cta" href="#/qr">${icon('qr-code')}Create a QR code</a>
            <a class="btn" href="#/qr/scan">${icon('scan')}Scan something</a>
            <a class="btn ghost" href="#/learn">${icon('book-open')}Start learning</a>
          </div>
          <div class="hero-chips">${HERO_CHIPS.map(([ic, text]) => `<span class="chip">${icon(ic)}${esc(text)}</span>`).join('')}</div>
          <p class="hero-note">${icon('shield-check')}Modern cryptography in your browser. Nothing leaves this device.</p>
        </div>
        <div class="hero-frame reveal" id="hero-stage">
          <div class="hero-frame-top">
            <span class="stage-status"><span class="stage-pulse" aria-hidden="true"></span>Live 3D field</span>
            <span class="stage-meta">37 × 37 cubes</span>
          </div>
          <div class="hero-canvas-wrap">
            <canvas id="hero-canvas" role="img" aria-label="A 3D field of cubes that forms real QR codes. Click it to morph to the next code."></canvas>
          </div>
          <div class="hero-frame-bottom">
            <span class="stage-note">${icon('sparkles')}Click the field to morph</span>
            <span class="stage-meta">Drag to turn</span>
          </div>
        </div>
      </section>

      <div class="ticker" aria-hidden="true"><div class="ticker-track">
        ${[...FEATURES, ...FEATURES].map((f) => `<span>${esc(f)}</span>`).join('')}
      </div></div>

      <section class="section-head reveal"><div><span class="eyebrow">Modules</span><h2>Six rooms in one lab</h2></div><p>Each room works on its own. Open a room, or use Ctrl+K to jump anywhere.</p></section>
      <section class="module-grid">
        ${MODULES.map((m) => `
          <a class="card-link reveal" href="#${m.path}">
            <article class="panel edge module-card">
              <span class="icon-badge">${icon(m.icon)}</span>
              <h3>${esc(m.title)}</h3>
              <p>${esc(m.text)}</p>
              <span class="arrow">Open ${icon('arrow-right')}</span>
            </article>
          </a>`).join('')}
      </section>

      <section class="section-head reveal"><div><span class="eyebrow">On this device</span><h2>What you have done here</h2></div><p>These numbers live only in this browser. Clear them any time in Settings.</p></section>
      <section class="stat-grid reveal">
        ${deviceStats().map((s) => `<div class="stat"><b>${s.value}</b><span>${esc(s.label)}</span></div>`).join('')}
      </section>

      <section class="section-head reveal"><div><span class="eyebrow">Why it is different</span><h2>Built to be used, not watched</h2></div></section>
      <section class="grid-3">
        <div class="panel reveal"><h3>Private by design</h3><p class="muted">Nothing you type or scan leaves the device, except the page itself and the libraries it loads.</p></div>
        <div class="panel reveal"><h3>Honest results</h3><p class="muted">Every check says what it is: a test scan, a heuristic, or a guess. Nothing is labelled “safe” when it only looks fine.</p></div>
        <div class="panel reveal"><h3>Works without a network</h3><p class="muted">Install the app and the lab keeps working offline. Only the pages you have opened are kept, and only tool pages, never your data.</p></div>
      </section>`;

    let hero = null;
    const canvas = el.querySelector('#hero-canvas');
    try {
      hero = await mountHero(canvas, ['https://qr-cracker.vercel.app', 'EXPLORE · ENCODE · DECODE · LEARN', 'IN NET · QR CRACKER LAB 4.0']);
    } catch (e) {
      const stage = el.querySelector('.hero-canvas-wrap');
      if (stage) stage.innerHTML = '<div class="empty-state"><p>The 3D view needs WebGL, which this browser does not offer. Everything else still works.</p></div>';
    }
    el.querySelectorAll('.module-card').forEach((c) => tilt(c, 7));
    const stopReveal = revealOnScroll(el);
    el.querySelectorAll('[href^="#/"]').forEach((a) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      go(a.getAttribute('href').slice(1));
    }));
    return () => {
      hero?.dispose();
      stopReveal();
    };
  },
};
