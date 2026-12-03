/* Enigma-style rotors: an outer alphabet and an inner alphabet that turns by the cipher's shift. */
import { createStage } from './scene.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function letterTexture(THREE, ch, color) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 96, 96);
  ctx.font = '800 64px "Syne", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(ch, 48, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export async function mountRotor(container, { label = 'Shift' } = {}) {
  const cvs = document.createElement('canvas');
  cvs.className = 'rotor-canvas';
  cvs.setAttribute('role', 'img');
  cvs.setAttribute('aria-label', `Rotor diagram: the inner alphabet turns to show the ${label.toLowerCase()}.`);
  container.append(cvs);
  const stage = await createStage(cvs, { fov: 34, z: 9.5, alpha: true });
  const { THREE, scene } = stage;
  const outer = new THREE.Group();
  const inner = new THREE.Group();
  scene.add(outer, inner);
  const innerColor = '#7cf6ff';
  const outerColor = '#b9b4da';
  const sprites = [];
  LETTERS.split('').forEach((ch, i) => {
    const a = (i / 26) * Math.PI * 2;
    const oMat = new THREE.SpriteMaterial({ map: letterTexture(THREE, ch, outerColor), transparent: true });
    const o = new THREE.Sprite(oMat);
    o.scale.set(0.9, 0.9, 1);
    o.position.set(Math.sin(a) * 3.6, Math.cos(a) * 3.6, 0);
    outer.add(o);
    const iMat = new THREE.SpriteMaterial({ map: letterTexture(THREE, ch, innerColor), transparent: true });
    const s = new THREE.Sprite(iMat);
    s.scale.set(0.78, 0.78, 1);
    s.position.set(Math.sin(a) * 2.2, Math.cos(a) * 2.2, 0);
    inner.add(s);
    sprites.push(s, o);
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.9, 2.94, 96), new THREE.MeshBasicMaterial({ color: 0x7cf6ff, transparent: true, opacity: 0.35 }));
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.73, 96), new THREE.MeshBasicMaterial({ color: 0xb28bff, transparent: true, opacity: 0.35 }));
  scene.add(ring, ring2);
  const pointerMark = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 3), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  pointerMark.position.set(0, 4.25, 0);
  pointerMark.rotation.z = Math.PI;
  scene.add(pointerMark);
  let target = 0;
  let current = 0;
  stage.onTick((t) => {
    current += (target - current) * 0.12;
    inner.rotation.z = current;
    outer.rotation.z = Math.sin(t * 0.2) * 0.02;
  });
  return {
    setShift(n) {
      const shift = ((Number(n) % 26) + 26) % 26;
      target = -(shift / 26) * Math.PI * 2;
      stage.renderOnce();
    },
    dispose() {
      stage.dispose();
      sprites.forEach((s) => { s.material.map.dispose(); s.material.dispose(); });
      ring.geometry.dispose();
      ring2.geometry.dispose();
      cvs.remove();
    },
  };
}
