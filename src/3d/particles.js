/* Starfield with a small custom shader: soft additive points that drift and react to the pointer. */
export function makeStarfield(THREE, { count = 1400, radius = 16, colorA = 0x7cf6ff, colorB = 0xff5fa2 } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const r = radius * Math.cbrt(Math.random());
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    pos[i * 3 + 2] = r * Math.cos(ph);
    seed[i] = Math.random();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uA: { value: new THREE.Color(colorA) },
      uB: { value: new THREE.Color(colorB) },
      uPx: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
    },
    vertexShader: `
      attribute float seed;
      uniform float uTime;
      uniform vec2 uPointer;
      uniform float uPx;
      varying float vS;
      void main() {
        vec3 p = position;
        float a = uTime * 0.04 + seed * 6.2831;
        p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
        p.y += sin(uTime * 0.35 + seed * 10.0) * 0.18;
        p.xy += uPointer * 0.6 * (0.3 + seed);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + seed * 3.0) * uPx * (10.0 / max(0.1, -mv.z));
        vS = seed;
      }`,
    fragmentShader: `
      uniform vec3 uA;
      uniform vec3 uB;
      varying float vS;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(mix(uA, uB, vS), a * 0.85);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  return {
    points,
    update(t, pointer) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uPointer.value.set(pointer.x, pointer.y);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
