/* A QR code as a glass card in 3D. It follows the pointer and can take a new canvas at any time. */
import { createStage } from './scene.js';

export async function mountQrCard(container, canvas0) {
  const cvs = document.createElement('canvas');
  cvs.className = 'qr3d-canvas';
  cvs.setAttribute('role', 'img');
  cvs.setAttribute('aria-label', 'A 3D view of the QR code. Move the pointer to tilt it.');
  container.append(cvs);
  const stage = await createStage(cvs, { fov: 30, z: 5.2, alpha: true });
  const { THREE, scene } = stage;
  const texture = new THREE.CanvasTexture(canvas0);
  texture.colorSpace = THREE.SRGBColorSpace;
  const aspect = canvas0.width / canvas0.height;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(2.6 * aspect, 2.6), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.35, metalness: 0.05 }));
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(2.72 * aspect, 2.72), new THREE.MeshBasicMaterial({ color: 0x7cf6ff, transparent: true, opacity: 0.18 }));
  edge.position.z = -0.02;
  const group = new THREE.Group();
  group.add(card, edge);
  scene.add(group);
  scene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const light = new THREE.DirectionalLight(0xffffff, 1.1);
  light.position.set(3, 4, 6);
  scene.add(light);
  const pointer = { x: 0, y: 0 };
  const onMove = (e) => {
    const r = cvs.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  cvs.addEventListener('pointermove', onMove);
  cvs.addEventListener('pointerleave', () => { pointer.x = 0; pointer.y = 0; });
  stage.onTick((t) => {
    group.rotation.y += (pointer.x * 0.55 + Math.sin(t * 0.6) * 0.08 - group.rotation.y) * 0.08;
    group.rotation.x += (-pointer.y * 0.4 - group.rotation.x) * 0.08;
    group.position.y = Math.sin(t * 1.1) * 0.04;
  });
  return {
    setCanvas(next) {
      texture.image = next;
      texture.needsUpdate = true;
    },
    dispose() {
      cvs.removeEventListener('pointermove', onMove);
      stage.dispose();
      texture.dispose();
      card.geometry.dispose();
      card.material.dispose();
      edge.geometry.dispose();
      edge.material.dispose();
      cvs.remove();
    },
  };
}
