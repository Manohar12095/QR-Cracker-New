/* Hero: a field of glass cubes that forms real QR codes and morphs between them on click. Tokens orbit it. */
import { createStage } from './scene.js';
import { makeStarfield } from './particles.js';
import { ensure } from '../app/loader.js';
import { motionAllowed } from '../app/ui.js';

const MAX = 37;

function matrixFor(text) {
  // qrcode-generator (UMD) exposes a global `qrcode`.
  const qr = window.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const cells = new Uint8Array(MAX * MAX);
  const off = Math.floor((MAX - n) / 2);
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (qr.isDark(r, c)) cells[(r + off) * MAX + (c + off)] = 1;
    }
  }
  return { cells, inside: (r, c) => r >= off && c >= off && r < off + n && c < off + n };
}

export async function mountHero(canvas, texts) {
  await ensure('vendor/qrcode-generator.js');
  const stage = await createStage(canvas, { fov: 40, z: 30, alpha: true });
  const { THREE, scene, camera } = stage;
  camera.position.set(0, 50, 20);
  camera.lookAt(0, 0, 0);
  const mats = texts.map(matrixFor);

  const geo = new THREE.BoxGeometry(0.86, 1, 0.86);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.25, roughness: 0.3, emissive: 0x0d0b24, emissiveIntensity: 0.6 });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX * MAX);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const group = new THREE.Group();
  group.add(mesh);
  scene.add(group);

  const palette = [new THREE.Color(0x7cf6ff), new THREE.Color(0xb28bff), new THREE.Color(0xff5fa2), new THREE.Color(0xffd166)];
  const tmp = new THREE.Color();
  for (let r = 0; r < MAX; r += 1) {
    for (let c = 0; c < MAX; c += 1) {
      tmp.copy(palette[0]).lerp(palette[1], r / MAX).lerp(palette[2], c / MAX);
      mesh.setColorAt(r * MAX + c, tmp);
    }
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const heights = new Float32Array(MAX * MAX).fill(0.05);
  const targets = new Float32Array(MAX * MAX);
  let idx = 0;
  const setTargets = (m) => {
    for (let r = 0; r < MAX; r += 1) {
      for (let c = 0; c < MAX; c += 1) {
        const k = r * MAX + c;
        targets[k] = m.cells[k] ? 1.9 : m.inside(r, c) ? 0.05 : 0.0;
      }
    }
  };
  setTargets(mats[0]);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.25);
  key.position.set(6, 12, 9);
  scene.add(key);
  const rim = new THREE.PointLight(0xff5fa2, 1.6, 80);
  rim.position.set(-9, 5, -6);
  scene.add(rim);
  const rim2 = new THREE.PointLight(0x7cf6ff, 1.4, 80);
  rim2.position.set(9, -4, 6);
  scene.add(rim2);

  const stars = makeStarfield(THREE, { count: 1100, radius: 26 });
  scene.add(stars.points);

  const grid = new THREE.GridHelper(60, 60, 0x7cf6ff, 0x2b2550);
  grid.position.y = -MAX * 0.5 - 1.5;
  grid.material.transparent = true;
  grid.material.opacity = 0.22;
  scene.add(grid);

  const tokens = [0xffd166, 0x7cf6ff, 0xff5fa2].map((col, i) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), new THREE.MeshStandardMaterial({ color: col, roughness: 0.15, metalness: 0.7, transparent: true, opacity: 0.92 }));
    m.userData.phase = (i / 3) * Math.PI * 2;
    scene.add(m);
    return m;
  });

  const dummy = new THREE.Object3D();
  const pointer = { x: 0, y: 0 };
  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const onLeave = () => {
    pointer.x = 0;
    pointer.y = 0;
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  const onClick = () => {
    idx = (idx + 1) % mats.length;
    setTargets(mats[idx]);
  };
  canvas.addEventListener('click', onClick);

  const offset = (MAX - 1) / 2;
  stage.onTick((t) => {
    const ease = motionAllowed() ? 0.08 : 1;
    for (let r = 0; r < MAX; r += 1) {
      for (let c = 0; c < MAX; c += 1) {
        const k = r * MAX + c;
        heights[k] += (targets[k] - heights[k]) * ease;
        const h = Math.max(0.02, heights[k]) + (motionAllowed() ? Math.sin(t * 1.3 + (r + c) * 0.25) * 0.02 : 0);
        dummy.position.set(c - offset, h / 2 - 0.2, r - offset);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(k, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.rotation.y += ((pointer.x * 0.35 + Math.sin(t * 0.2) * 0.12) - group.rotation.y) * 0.05;
    group.rotation.x += ((-pointer.y * 0.08 - 0.2) - group.rotation.x) * 0.05;
    stars.update(t, pointer);
    tokens.forEach((m, i) => {
      const a = t * 0.35 + m.userData.phase;
      m.position.set(Math.cos(a) * 15, Math.sin(a * 1.3) * 3.2 + 2, Math.sin(a) * 9);
      m.rotation.x = t * 0.6 + i;
      m.rotation.y = t * 0.45;
    });
  });

  return {
    stage,
    next() {
      onClick();
    },
    dispose() {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
      stage.dispose();
      geo.dispose();
      mat.dispose();
      stars.dispose();
      grid.geometry.dispose();
      tokens.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
    },
  };
}
