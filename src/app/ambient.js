/* Ambient particles behind every page: a light 2D canvas, sized by the particles setting and paused when hidden. */
import { store } from './store.js';
import { motionAllowed } from './ui.js';

const COUNTS = { off: 0, low: 36, medium: 84, high: 150 };

export function initAmbient() {
  const canvas = document.getElementById('ambient');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let raf = 0;
  let pointer = { x: -999, y: -999 };
  let w = 0;
  let h = 0;

  const colour = () => getComputedStyle(document.documentElement).getPropertyValue('--ambient-rgb').trim() || '124, 246, 255';

  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seed() {
    const n = COUNTS[store.get('settings.particles', 'medium')] ?? COUNTS.medium;
    particles = Array.from({ length: n }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25 - 0.05,
      r: 0.6 + Math.random() * 1.6,
      t: Math.random() * Math.PI * 2,
    }));
  }

  function draw(step = true) {
    ctx.clearRect(0, 0, w, h);
    if (!particles.length) return;
    const rgb = colour();
    for (const p of particles) {
      if (step) {
        p.x += p.vx;
        p.y += p.vy;
        p.t += 0.02;
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 14400) {
          const f = (1 - d2 / 14400) * 0.9;
          p.x += dx * f * 0.04;
          p.y += dy * f * 0.04;
        }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;
      }
      const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(p.t));
      ctx.fillStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop() {
    draw(true);
    raf = requestAnimationFrame(loop);
  }

  function start() {
    cancelAnimationFrame(raf);
    if (!particles.length || !motionAllowed()) {
      draw(false);
      return;
    }
    loop();
  }

  size();
  seed();
  start();
  window.addEventListener('resize', () => { size(); seed(); start(); });
  window.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else start();
  });
  window.addEventListener('qrlab:settings', () => { seed(); start(); });
  return { reseed: () => { seed(); start(); } };
}
