import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';

const CMB_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vViewNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const CMB_BACK_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewPos;
  void main() {
    vec3 tex = texture2D(uMap, vUv).rgb;
    float mu = clamp(abs(dot(normalize(vViewNormal), normalize(vViewPos))), 0.0, 1.0);
    vec3 col = tex * (0.62 + 0.52 * pow(mu, 0.5));
    gl_FragColor = vec4(col, uOpacity * 0.66);
  }
`;

const CMB_SHELL_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uRadius;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewPos;
  void main() {
    float camDist = length(cameraPosition);
    float outsideMask = smoothstep(uRadius * 0.94, uRadius * 1.28, camDist);
    if (outsideMask < 0.01) discard;

    vec3 tex = texture2D(uMap, vUv).rgb;
    float ndotv = clamp(abs(dot(normalize(vViewNormal), normalize(vViewPos))), 0.0, 1.0);
    float rim = pow(1.0 - ndotv, 2.2);
    vec3 col = mix(tex, vec3(0.35, 0.78, 1.0), rim * 0.58);
    float alpha = (0.14 + rim * 0.56) * outsideMask * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.74));
  }
`;

function hash3(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const c000 = hash3(ix, iy, iz), c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz), c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1), c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1), c111 = hash3(ix + 1, iy + 1, iz + 1);
  return lerp(
    lerp(lerp(c000, c100, ux), lerp(c010, c110, ux), uy),
    lerp(lerp(c001, c101, ux), lerp(c011, c111, ux), uy),
    uz
  );
}

function fbm3(x: number, y: number, z: number): number {
  let v = 0, a = 0.5, freq = 1;
  for (let i = 0; i < 4; i++) {
    v += a * noise3(x * freq + i * 5.7, y * freq - i * 3.1, z * freq + i * 7.3);
    freq *= 2.05;
    a *= 0.5;
  }
  return v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function createPlanckTexture(): THREE.DataTexture {
  const w = 256, h = 128;
  const data = new Uint8Array(w * h * 4);
  for (let py = 0; py < h; py++) {
    const v = py / (h - 1);
    const theta = (1 - v) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let px = 0; px < w; px++) {
      const phi = (px / w) * Math.PI * 2;
      const nx = sinT * Math.cos(phi);
      const ny = cosT;
      const nz = sinT * Math.sin(phi);

      const broad = fbm3(nx * 3.6, ny * 3.6, nz * 3.6);
      const acoustic = fbm3(nx * 9.8 + broad * 1.6, ny * 9.8 - broad * 1.1, nz * 9.8);
      const fine = fbm3(nx * 18.0 - broad, ny * 18.0, nz * 18.0 + acoustic);

      const m1 = smoothstep(0.24, 0.56, broad);
      const m2 = smoothstep(0.42, 0.72, acoustic) * 0.75;
      const m3 = smoothstep(0.56, 0.86, acoustic * 0.65 + fine * 0.35);
      const m4 = smoothstep(0.74, 0.96, acoustic * 0.7 + fine * 0.3) * 0.65;

      let r = 0.02 + (0.07 - 0.02) * m1;
      let g = 0.05 + (0.22 - 0.05) * m1;
      let b = 0.17 + (0.48 - 0.17) * m1;

      r = r + (0.16 - r) * m2;
      g = g + (0.36 - g) * m2;
      b = b + (0.52 - b) * m2;

      r = r + (0.76 - r) * m3;
      g = g + (0.32 - g) * m3;
      b = b + (0.10 - b) * m3;

      r = r + (0.96 - r) * m4;
      g = g + (0.65 - g) * m4;
      b = b + (0.24 - b) * m4;

      const idx = (py * w + px) * 4;
      data[idx] = Math.round(Math.min(1, r) * 255);
      data[idx + 1] = Math.round(Math.min(1, g) * 255);
      data[idx + 2] = Math.round(Math.min(1, b) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Planck-style multi-scale CMB anisotropy sphere (z ≈ 1090, ~13.88 Gpc comoving).
 * Pre-bakes the equirectangular acoustic texture once in JS so even CPU
 * software WebGL (SwiftShader/CI) renders at full speed without per-pixel fBm.
 */
export function CMBSphere({ radius, opacity = 0.9 }: { radius: number; opacity?: number }) {
  const texture = useMemo(() => createPlanckTexture(), []);
  const backUniforms = useMemo(() => ({ uMap: { value: texture }, uOpacity: { value: opacity } }), [texture]);
  const frontUniforms = useMemo(
    () => ({ uMap: { value: texture }, uOpacity: { value: opacity }, uRadius: { value: radius } }),
    [texture, radius]
  );
  const backMatRef = useRef<THREE.ShaderMaterial>(null);
  const frontMatRef = useRef<THREE.ShaderMaterial>(null);

  useEffect(() => {
    if (backMatRef.current) backMatRef.current.uniforms.uOpacity!.value = opacity;
    if (frontMatRef.current) {
      frontMatRef.current.uniforms.uOpacity!.value = opacity;
      frontMatRef.current.uniforms.uRadius!.value = radius;
    }
  }, [opacity, radius]);

  return (
    <group>
      <mesh renderOrder={-20}>
        <sphereGeometry args={[radius, 48, 48]} />
        <shaderMaterial
          ref={backMatRef}
          uniforms={backUniforms}
          vertexShader={CMB_VERT}
          fragmentShader={CMB_BACK_FRAG}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <mesh renderOrder={6}>
        <sphereGeometry args={[radius * 1.006, 48, 48]} />
        <shaderMaterial
          ref={frontMatRef}
          uniforms={frontUniforms}
          vertexShader={CMB_VERT}
          fragmentShader={CMB_SHELL_FRAG}
          side={THREE.FrontSide}
          transparent
          depthWrite={false}
          fog={false}
        />
      </mesh>
    </group>
  );
}
