/* Shared 3D stage: one WebGL renderer per canvas, paused when off-screen or hidden, one frame when motion is reduced. */
import { loadThree } from '../app/loader.js';
import { motionAllowed } from '../app/ui.js';

export async function createStage(canvas, { fov = 40, z = 6, alpha = true, maxRatio = 1.75 } = {}) {
  const THREE = await loadThree();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
  camera.position.set(0, 0, z);
  const ticks = [];
  const t0 = performance.now();
  let raf = 0;
  let running = false;
  let visible = true;
  let disposed = false;

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const renderOnce = () => {
    for (const fn of ticks) fn(0, THREE);
    renderer.render(scene, camera);
  };

  const frame = (now) => {
    if (disposed) return;
    const t = (now - t0) / 1000;
    for (const fn of ticks) fn(t, THREE);
    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  };

  const sync = () => {
    if (disposed) return;
    const want = visible && !document.hidden && motionAllowed();
    if (want && !running) {
      running = true;
      raf = requestAnimationFrame(frame);
    } else if (!want && running) {
      running = false;
      cancelAnimationFrame(raf);
      renderOnce();
    }
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  io.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  requestAnimationFrame(() => {
    if (!disposed) renderOnce();
    sync();
  });

  return {
    THREE,
    scene,
    camera,
    renderer,
    onTick(fn) {
      ticks.push(fn);
    },
    renderOnce,
    dispose() {
      disposed = true;
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      renderer.dispose();
      renderer.forceContextLoss && renderer.forceContextLoss();
    },
  };
}
