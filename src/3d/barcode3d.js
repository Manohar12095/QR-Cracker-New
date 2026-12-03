/* A barcode as extruded 3D bars. Bars come from the same SVG the scanner-ready image uses. */
import { createStage } from './scene.js';
import { barsFromSvg } from '../app/barcode-render.js';

export async function mountBars(container, svgText) {
  const cvs = document.createElement('canvas');
  cvs.className = 'bars3d-canvas';
  cvs.setAttribute('role', 'img');
  cvs.setAttribute('aria-label', 'A 3D view of the barcode bars. Move the pointer to turn them.');
  container.append(cvs);
  const stage = await createStage(cvs, { fov: 32, z: 9, alpha: true });
  const { THREE, scene } = stage;
  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(4, 6, 8);
  scene.add(key);
  const group = new THREE.Group();
  scene.add(group);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x7cf6ff, metalness: 0.4, roughness: 0.25, emissive: 0x18103a, emissiveIntensity: 0.4 });
  let mesh = null;
  const dummy = new THREE.Object3D();

  function build(svg) {
    if (mesh) {
      group.remove(mesh);
      mesh.dispose();
      mesh = null;
    }
    const { bars, viewBox } = barsFromSvg(svg);
    if (!bars.length) return;
    const [vx, vy, vw, vh] = viewBox;
    const scale = 6 / Math.max(vw, vh);
    mesh = new THREE.InstancedMesh(geo, mat, bars.length);
    bars.forEach((b, i) => {
      const w = Math.max(0.01, b.width * scale);
      const h = Math.max(0.05, b.height * scale);
      dummy.position.set((b.x - vx - vw / 2) * scale + w / 2, -((b.y - vy - vh / 2) * scale) - h / 2, 0);
      dummy.scale.set(w, h, 0.6);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }
  build(svgText);

  const pointer = { x: 0, y: 0 };
  const onMove = (e) => {
    const r = cvs.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  cvs.addEventListener('pointermove', onMove);
  cvs.addEventListener('pointerleave', () => { pointer.x = 0; pointer.y = 0; });
  stage.onTick((t) => {
    group.rotation.y += (pointer.x * 0.7 + Math.sin(t * 0.5) * 0.12 - group.rotation.y) * 0.08;
    group.rotation.x += (-pointer.y * 0.35 - group.rotation.x) * 0.08;
  });
  return {
    setSvg(svg) {
      build(svg);
      stage.renderOnce();
    },
    dispose() {
      cvs.removeEventListener('pointermove', onMove);
      stage.dispose();
      if (mesh) mesh.dispose();
      geo.dispose();
      mat.dispose();
      cvs.remove();
    },
  };
}
