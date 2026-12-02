/**
 * Scale 0: Complete Observable Universe (~93 billion light-years diameter).
 *
 * Uses pre-baked DataTextures for the Planck CMB last-scattering sphere,
 * outer horizon veil, and volumetric cosmic-filament halos (zero expensive
 * per-pixel fbm3 loops in GLSL) so even CPU/SwiftShader WebGL stays smooth at
 * 60 FPS while rendering curved cubic-spline filaments, Great Wall / LQG
 * ribbons, void cavities (KBC, Eridanus Supervoid, Dipole Repeller), BAO /
 * redshift epoch shells, CMB dipole axis markers, and deep-field beacons.
 */
import * as THREE from 'three';
import { AppState, ObservableStructureData, SceneLayer, SuperclusterData } from '../../core/types';
import { SUPERCLUSTERS, OBSERVABLE_STRUCTURES } from '../../data/cosmicData';
import { EXTRA_OBSERVABLE_STRUCTURES } from '../../data/observableCatalog';
import { EXTRA_SUPERCLUSTERS } from '../../data/cosmicWebCatalog';
import { buildStarData, createStarPoints, createAtmosphere, createGlowSprite } from '../helpers';
import { mulberry32, gaussianRandom, densityBrightness, densityPointScale } from '../../utils/math';
import { buildSuperclusterClouds, type SuperclusterGlow } from '../superclusters';

const SPHERE_RADIUS = 400;
const LOCAL_HUB_SCALE = 0.165;

const FAST_CMB_VERTEX = /* glsl */ `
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

const FAST_CMB_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform float uTime;
uniform float uBrightness;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vViewNormal;
varying vec3 vViewPos;

void main() {
  vec2 uv = vec2(fract(vUv.x + uTime * 0.0012), vUv.y);
  vec3 col = texture2D(uMap, uv).rgb;
  float mu = clamp(dot(normalize(vViewNormal), normalize(vViewPos)), 0.0, 1.0);
  col *= (0.62 + 0.60 * pow(mu, 0.48)) * uBrightness;
  gl_FragColor = vec4(col, uOpacity);
}
`;

const FAST_HORIZON_SHELL_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform float uTime;
uniform float uOpacity;
uniform float uShellFade;
varying vec2 vUv;
varying vec3 vViewNormal;
varying vec3 vViewPos;

void main() {
  vec2 uv = vec2(fract(vUv.x + uTime * 0.001), vUv.y);
  vec3 cmbCol = texture2D(uMap, uv).rgb;
  float ndotv = clamp(abs(dot(normalize(vViewNormal), normalize(vViewPos))), 0.0, 1.0);
  float rim = pow(1.0 - ndotv, 2.2);
  float lum = dot(cmbCol, vec3(0.299, 0.587, 0.114));
  float centerVeil = 0.08 + 0.14 * smoothstep(0.22, 0.72, lum);
  float alpha = clamp((centerVeil + rim * 0.60) * uShellFade * uOpacity, 0.0, 0.76);
  vec3 finalCol = mix(cmbCol * 1.15, vec3(0.35, 0.74, 1.0), rim * 0.55) * (0.78 + rim * 0.82);
  gl_FragColor = vec4(finalCol, alpha);
}
`;

let cachedCmbTex: THREE.DataTexture | null = null;
let cachedFilamentHaloTex: THREE.DataTexture | null = null;

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function getBakedCmbDataTexture(coldSpotDir?: THREE.Vector3): THREE.DataTexture {
  if (cachedCmbTex) return cachedCmbTex;

  const w = 512;
  const h = 256;
  const gridN = 32;
  const mask = gridN - 1;
  const rand = mulberry32(202004);
  const lattice = new Float32Array(gridN * gridN * gridN);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();

  const at = (ix: number, iy: number, iz: number) =>
    lattice[(((iz & mask) * gridN + (iy & mask)) * gridN) + (ix & mask)];

  const noise3 = (x: number, y: number, z: number): number => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fy = y - iy;
    const fz = z - iz;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const sz = fz * fz * (3 - 2 * fz);
    const c000 = at(ix, iy, iz);
    const c100 = at(ix + 1, iy, iz);
    const c010 = at(ix, iy + 1, iz);
    const c110 = at(ix + 1, iy + 1, iz);
    const c001 = at(ix, iy, iz + 1);
    const c101 = at(ix + 1, iy, iz + 1);
    const c011 = at(ix, iy + 1, iz + 1);
    const c111 = at(ix + 1, iy + 1, iz + 1);
    const x00 = c000 + (c100 - c000) * sx;
    const x10 = c010 + (c110 - c010) * sx;
    const x01 = c001 + (c101 - c001) * sx;
    const x11 = c011 + (c111 - c011) * sx;
    const y0 = x00 + (x10 - x00) * sy;
    const y1 = x01 + (x11 - x01) * sy;
    return y0 + (y1 - y0) * sz;
  };

  const fbm3Fast = (x: number, y: number, z: number, octaves: number): number => {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let o = 0; o < octaves; o++) {
      val += amp * noise3(x * freq, y * freq, z * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.04;
    }
    return val / norm;
  };

  const data = new Uint8Array(w * h * 4);
  const cColdDeep = [3, 9, 34];
  const cCool = [11, 36, 92];
  const cNeutral = [29, 64, 102];
  const cWarm = [176, 62, 16];
  const cHot = [245, 148, 48];
  const mix = (a: number[], b: number[], t: number, out: number[]) => {
    out[0] = a[0] + (b[0] - a[0]) * t;
    out[1] = a[1] + (b[1] - a[1]) * t;
    out[2] = a[2] + (b[2] - a[2]) * t;
  };
  const col = [0, 0, 0];

  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    const phi = v * Math.PI;
    const sinP = Math.sin(phi);
    const ny = Math.cos(phi);

    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const theta = u * Math.PI * 2;
      const nx = sinP * Math.cos(theta);
      const nz = sinP * Math.sin(theta);

      const broad = fbm3Fast(nx * 2.4 + 3.1, ny * 2.4 + 1.7, nz * 2.4 + 5.2, 4);
      const acoustic = fbm3Fast(
        nx * 6.2 + broad * 1.4,
        ny * 6.2 - broad * 1.1,
        nz * 6.2 + 2.3,
        4
      );
      const filRaw = fbm3Fast(nx * 11.5 + acoustic * 1.6, ny * 11.5, nz * 11.5 - acoustic, 3);
      const filament = Math.pow(1 - Math.abs(filRaw * 2 - 1), 3);
      const fine = noise3(nx * 20, ny * 20, nz * 20);

      let tempBias = 0;
      if (coldSpotDir) {
        const dotCold = nx * coldSpotDir.x + ny * coldSpotDir.y + nz * coldSpotDir.z;
        if (dotCold > 0.78) {
          tempBias = -0.34 * smoothstepJS(0.78, 0.98, dotCold);
        }
      }

      const bMod = Math.max(0, Math.min(1, broad + tempBias));
      const aMod = Math.max(0, Math.min(1, acoustic + tempBias * 0.8));

      mix(cColdDeep, cCool, smoothstepJS(0.24, 0.56, bMod), col);
      const nt = smoothstepJS(0.45, 0.72, aMod) * 0.7;
      mix(col, cNeutral, nt, col);
      const wt = smoothstepJS(0.56, 0.86, aMod * 0.65 + filRaw * 0.35);
      mix(col, cWarm, wt, col);

      const hotGain = filament * (0.26 + 0.34 * smoothstepJS(0.45, 0.85, bMod));
      const fineGain = 0.8 + 0.34 * fine;

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, Math.round((col[0] + cHot[0] * hotGain) * fineGain)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round((col[1] + cHot[1] * hotGain) * fineGain)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round((col[2] + cHot[2] * hotGain) * fineGain)));
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedCmbTex = tex;
  return tex;
}

export function getBakedFilamentHaloTexture(): THREE.DataTexture {
  if (cachedFilamentHaloTex) return cachedFilamentHaloTex;

  const size = 128;
  const grid = 16;
  const mask = grid - 1;
  const rand = mulberry32(918273);
  const lat = new Float32Array(grid * grid);
  for (let i = 0; i < lat.length; i++) lat[i] = rand();
  const at = (x: number, y: number) => lat[(y & mask) * grid + (x & mask)];
  const n2 = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(ix, iy);
    const b = at(ix + 1, iy);
    const c = at(ix, iy + 1);
    const d = at(ix + 1, iy + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };

  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const r = Math.hypot(nx * 0.92, ny * 1.12);
      const radial = Math.pow(Math.max(0, 1 - r), 2.15);
      const wispy =
        0.55 * n2(x * 0.08 + 2.1, y * 0.08 + 4.3) +
        0.3 * n2(x * 0.18 + 7.2, y * 0.18) +
        0.15 * n2(x * 0.36, y * 0.36 + 1.5);
      const core = Math.pow(Math.max(0, 1 - r * 1.65), 3.0);
      const a = Math.min(1, radial * (0.48 + 0.65 * wispy) + core * 0.45);
      const idx = (y * size + x) * 4;
      const lum = Math.round(255 * Math.min(1, 0.72 + core * 0.28));
      data[idx] = lum;
      data[idx + 1] = lum;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(a * 255);
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedFilamentHaloTex = tex;
  return tex;
}

export function mergeById<T extends { id: string }>(base: T[], extra: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of [...base, ...extra]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

function createCircleRing(radius: number, color: string, opacity: number, segments = 144): THREE.LineLoop {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const loop = new THREE.LineLoop(geo, mat);
  loop.frustumCulled = false;
  return loop;
}

export function orthogonalBasis(dir: THREE.Vector3): { u: THREE.Vector3; v: THREE.Vector3 } {
  const ref = Math.abs(dir.y) < 0.85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(dir, ref).normalize();
  const v = new THREE.Vector3().crossVectors(dir, u).normalize();
  return { u, v };
}

export class ObservableUniverseLayer implements SceneLayer {
  public group: THREE.Group = new THREE.Group();
  public visible = false;
  public pickTargets: THREE.Object3D[] = [];

  private camera: THREE.Camera | null;
  private cmbMaterial: THREE.ShaderMaterial;
  private cmbMesh: THREE.Mesh;
  private horizonShellMaterial: THREE.ShaderMaterial;
  private horizonShellMesh: THREE.Mesh;
  private starMaterial: THREE.ShaderMaterial;
  private galaxyPoints: THREE.Points;
  private webGroup = new THREE.Group();
  private horizonRingsGroup = new THREE.Group();
  private localComplexGroup = new THREE.Group();
  private superclusterMaterial: THREE.ShaderMaterial | null = null;
  private superclusterGlows: SuperclusterGlow[] = [];
  private structureGlows: Array<{ sprite: THREE.Sprite; baseSize: number }> = [];
  private darkMatterGroup = new THREE.Group();
  private camDistTmp = new THREE.Vector3();

  constructor(camera?: THREE.Camera) {
    this.camera = camera ?? null;

    const allStructures: ObservableStructureData[] = mergeById(
      OBSERVABLE_STRUCTURES,
      EXTRA_OBSERVABLE_STRUCTURES
    );
    const allSuperclusters: SuperclusterData[] = mergeById(
      SUPERCLUSTERS,
      EXTRA_SUPERCLUSTERS
    );

    const coldSpotStruct = allStructures.find((s) => s.id === 'cold_spot_supervoid');
    const coldSpotDir = coldSpotStruct
      ? new THREE.Vector3(...coldSpotStruct.position).normalize()
      : undefined;
    const cmbMap = getBakedCmbDataTexture(coldSpotDir);
    const filamentHaloTex = getBakedFilamentHaloTexture();

    // --- 1. Inner CMB last-scattering backdrop sphere (pre-baked DataTexture, zero GLSL noise loops) ---
    const cmbGeo = new THREE.SphereGeometry(SPHERE_RADIUS - 2, 72, 56);
    this.cmbMaterial = new THREE.ShaderMaterial({
      vertexShader: FAST_CMB_VERTEX,
      fragmentShader: FAST_CMB_FRAGMENT,
      uniforms: {
        uMap: { value: cmbMap },
        uTime: { value: 0 },
        uBrightness: { value: 0.62 },
        uOpacity: { value: 1 },
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    this.cmbMesh = new THREE.Mesh(cmbGeo, this.cmbMaterial);
    this.cmbMesh.frustumCulled = false;
    this.cmbMesh.renderOrder = -20;
    this.group.add(this.cmbMesh);

    // --- 2. Outer translucent spherical CMB/horizon envelope ---
    const shellGeo = new THREE.SphereGeometry(SPHERE_RADIUS + 2, 64, 48);
    this.horizonShellMaterial = new THREE.ShaderMaterial({
      vertexShader: FAST_CMB_VERTEX,
      fragmentShader: FAST_HORIZON_SHELL_FRAGMENT,
      uniforms: {
        uMap: { value: cmbMap },
        uTime: { value: 0 },
        uOpacity: { value: 1 },
        uShellFade: { value: 1 },
      },
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.horizonShellMesh = new THREE.Mesh(shellGeo, this.horizonShellMaterial);
    this.horizonShellMesh.frustumCulled = false;
    this.horizonShellMesh.renderOrder = 8;
    this.group.add(this.horizonShellMesh);

    const horizonGlow = createAtmosphere(SPHERE_RADIUS * 1.035, '#38bdf8', 0.36, 3.8);
    this.group.add(horizonGlow.mesh);

    // --- 3. Cosmological BAO & Redshift Epoch Horizon Shells ---
    const eqOuter = createCircleRing(SPHERE_RADIUS, '#38bdf8', 0.22, 180);
    const merOuterA = createCircleRing(SPHERE_RADIUS, '#6366f1', 0.13, 160);
    merOuterA.rotation.x = Math.PI / 2;
    const merOuterB = createCircleRing(SPHERE_RADIUS, '#6366f1', 0.11, 160);
    merOuterB.rotation.z = Math.PI / 2;

    const localRing = createCircleRing(44, '#38bdf8', 0.32, 96);
    const baoZ05Eq = createCircleRing(148, '#60a5fa', 0.11, 144);
    const baoZ05Tilt = createCircleRing(148, '#60a5fa', 0.07, 128);
    baoZ05Tilt.rotation.set(Math.PI / 3, 0.4, 0);

    const shellZ15 = createCircleRing(228, '#818cf8', 0.1, 144);
    const shellZ3 = createCircleRing(296, '#c084fc', 0.095, 160);
    const shellZ3Tilt = createCircleRing(296, '#c084fc', 0.055, 144);
    shellZ3Tilt.rotation.set(Math.PI / 2.2, 0.65, 0.2);

    const shellZ6 = createCircleRing(352, '#34d399', 0.09, 160);
    this.horizonRingsGroup.add(
      eqOuter,
      merOuterA,
      merOuterB,
      localRing,
      baoZ05Eq,
      baoZ05Tilt,
      shellZ15,
      shellZ3,
      shellZ3Tilt,
      shellZ6
    );

    const dipoleStruct = allStructures.find((s) => s.id === 'cmb_dipole_axis');
    if (dipoleStruct) {
      const warmPole = new THREE.Vector3(...dipoleStruct.position);
      const coolPole = warmPole.clone().negate();
      const axisPts = [coolPole, warmPole];
      const axisCols = new Float32Array([
        0.22, 0.52, 0.96,
        0.98, 0.56, 0.22,
      ]);
      const axisGeo = new THREE.BufferGeometry().setFromPoints(axisPts);
      axisGeo.setAttribute('color', new THREE.BufferAttribute(axisCols, 3));
      const axisLine = new THREE.Line(
        axisGeo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.2,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      axisLine.frustumCulled = false;
      this.horizonRingsGroup.add(axisLine);

      const coolMarker = createGlowSprite('#38bdf8', 22, 0.34, '#e0f2fe');
      coolMarker.position.copy(coolPole);
      this.horizonRingsGroup.add(coolMarker);
      this.structureGlows.push({ sprite: coolMarker, baseSize: 22 });
    }

    this.group.add(this.horizonRingsGroup);

    // --- 4. Local Supercluster Complex at miniature cosmological scale in the center ---
    const localClusters = buildSuperclusterClouds(allSuperclusters, {
      scale: 1,
      seed: 7301,
      galaxyDensity: 0.55,
    });
    this.localComplexGroup.add(localClusters.group);
    this.localComplexGroup.scale.setScalar(LOCAL_HUB_SCALE);
    this.superclusterMaterial = localClusters.material;
    this.superclusterGlows = localClusters.glows;
    this.group.add(this.localComplexGroup);

    // --- 5. Full-Volume Organic 3D Cosmic Web with Volumetric DataTexture Filament Halos ---
    const rand = mulberry32(90210);

    interface VoidCavity {
      center: THREE.Vector3;
      radius: number;
      named: boolean;
      color: string;
    }
    const voids: VoidCavity[] = [];
    const kbcVoid = allStructures.find((s) => s.id === 'kbc_void');
    const dipoleVoid = allStructures.find((s) => s.id === 'dipole_repeller');
    const coldSpotVoid = allStructures.find((s) => s.id === 'cold_spot_supervoid');

    if (kbcVoid) {
      voids.push({ center: new THREE.Vector3(...kbcVoid.position), radius: 42, named: true, color: '#64748b' });
    }
    if (dipoleVoid) {
      voids.push({ center: new THREE.Vector3(...dipoleVoid.position), radius: 38, named: true, color: '#64748b' });
    }
    if (coldSpotVoid) {
      voids.push({ center: new THREE.Vector3(...coldSpotVoid.position), radius: 46, named: true, color: '#60a5fa' });
    }
    for (let v = 0; v < 7; v++) {
      const r = 135 + ((v + 0.5) / 7) * 195;
      const th = v * 2.39996 + 0.8;
      const yU = 1 - 2 * ((v + 0.5) / 7);
      const rY = Math.sqrt(Math.max(0, 1 - yU * yU));
      voids.push({
        center: new THREE.Vector3(Math.cos(th) * rY * r, yU * r, Math.sin(th) * rY * r),
        radius: 32 + (v % 3) * 6,
        named: false,
        color: '#475569',
      });
    }

    const pushOutOfVoids = (pt: THREE.Vector3, margin = 4) => {
      for (const vd of voids) {
        const d = pt.distanceTo(vd.center);
        const minD = vd.radius + margin;
        if (d < minD) {
          const dir = pt.clone().sub(vd.center);
          if (dir.lengthSq() < 1e-4) dir.set(rand() - 0.5, rand() - 0.5, rand() - 0.5);
          pt.copy(vd.center).add(dir.normalize().multiplyScalar(minD));
        }
      }
      if (pt.length() > SPHERE_RADIUS - 8) {
        pt.normalize().multiplyScalar(SPHERE_RADIUS - 8);
      }
    };

    interface WebNode {
      pos: THREE.Vector3;
      color: THREE.Color;
      major: boolean;
    }
    const webNodes: WebNode[] = [];
    const galaxyParticles: Array<{ pos: THREE.Vector3; color: THREE.Color; size: number }> = [];

    const addVolumetricHalo = (pos: THREE.Vector3, color: THREE.Color, size: number, opacity: number) => {
      const mat = new THREE.SpriteMaterial({
        map: filamentHaloTex,
        color: color.clone(),
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        rotation: rand() * Math.PI,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(pos);
      sp.scale.set(size * 1.35, size * 0.88, 1);
      this.webGroup.add(sp);
    };

    const pickMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });

    const primaryLinePositions: number[] = [];
    const primaryLineColors: number[] = [];
    const wispyLinePositions: number[] = [];
    const wispyLineColors: number[] = [];

    const addCurvedStrand = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      cA: THREE.Color,
      cB: THREE.Color,
      segs: number,
      bendAmp: number,
      targetPos: number[],
      targetCols: number[],
      brightScale = 1
    ): THREE.CubicBezierCurve3 => {
      const delta = b.clone().sub(a);
      const len = delta.length();
      const dir = len > 1e-4 ? delta.clone().divideScalar(len) : new THREE.Vector3(1, 0, 0);
      const { u, v } = orthogonalBasis(dir);

      const s1 = (rand() - 0.5) * 2 * bendAmp * len;
      const t1 = (rand() - 0.5) * 2 * bendAmp * len;
      const s2 = (rand() - 0.5) * 2 * bendAmp * len;
      const t2 = (rand() - 0.5) * 2 * bendAmp * len;

      const cp1 = a.clone().lerp(b, 0.33).addScaledVector(u, s1).addScaledVector(v, t1);
      const cp2 = a.clone().lerp(b, 0.67).addScaledVector(u, s2).addScaledVector(v, t2);
      pushOutOfVoids(cp1, 6);
      pushOutOfVoids(cp2, 6);

      const curve = new THREE.CubicBezierCurve3(a, cp1, cp2, b);
      let prev = curve.getPoint(0);
      const tmpC = new THREE.Color();
      for (let s = 1; s <= segs; s++) {
        const u0 = (s - 1) / segs;
        const u1 = s / segs;
        const curr = curve.getPoint(u1);

        const k0 = (0.58 + 0.42 * (Math.cos(u0 * Math.PI * 2) * 0.5 + 0.5)) * brightScale;
        const k1 = (0.58 + 0.42 * (Math.cos(u1 * Math.PI * 2) * 0.5 + 0.5)) * brightScale;

        tmpC.copy(cA).lerp(cB, u0).multiplyScalar(k0);
        const r0 = tmpC.r, g0 = tmpC.g, b0 = tmpC.b;
        tmpC.copy(cA).lerp(cB, u1).multiplyScalar(k1);
        const r1 = tmpC.r, g1 = tmpC.g, b1 = tmpC.b;

        targetPos.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
        targetCols.push(r0, g0, b0, r1, g1, b1);
        prev = curr;
      }
      return curve;
    };

    allStructures.forEach((obs) => {
      const pos = new THREE.Vector3(...obs.position);
      const isHorizon = obs.kind === 'horizon';
      const isVoid = obs.kind === 'void';
      const isLocal = obs.kind === 'local-complex';
      const isWallOrLqg = obs.kind === 'great-wall' || obs.kind === 'lqg';

      const pickRadius = isLocal ? 26 : isHorizon ? 24 : isWallOrLqg ? 22 : 19;
      const pick = new THREE.Mesh(new THREE.SphereGeometry(pickRadius, 10, 10), pickMat);
      pick.position.copy(pos);
      pick.userData = { pickType: 'observableStructure', nodeId: obs.id };
      this.group.add(pick);
      this.pickTargets.push(pick);

      if (!isVoid && !isHorizon) {
        webNodes.push({ pos, color: new THREE.Color(obs.color), major: true });
      }

      if (!isLocal) {
        const glowSize = isVoid
          ? 24
          : isHorizon
            ? 24
            : isWallOrLqg
              ? 26 + Math.min(obs.spanGly, 6) * 2.4
              : 22;
        const sprite = createGlowSprite(
          obs.color,
          glowSize,
          isVoid ? 0.16 : isHorizon ? 0.56 : 0.46,
          isVoid ? '#475569' : '#ffffff'
        );
        sprite.position.copy(pos);
        this.webGroup.add(sprite);
        this.structureGlows.push({ sprite, baseSize: glowSize });
      }

      if (obs.id === 'hercules_crb_wall' && pos.lengthSq() > 4) {
        // Dedicated multi-branch ~10 Gly Hercules–Corona Borealis Great Wall complex:
        // 3 braided filament sheets arching across Cosmic Noon + 15 Fermi/Swift GRB beacons
        const wallCol = new THREE.Color(obs.color);
        const grbCol = new THREE.Color('#fde047');
        const arcAccent = new THREE.Color('#38bdf8');
        const { u, v } = orthogonalBasis(pos.clone().normalize());
        const branches = [
          {
            tDir: u.clone().addScaledVector(v, 0.32).normalize(),
            nDir: v.clone().normalize(),
            halfLen: 84,
            waveAmp: 0.28,
            knots: 11,
            spread: 6.2,
            perKnot: 48,
            col: wallCol,
          },
          {
            tDir: u.clone().addScaledVector(v, -0.45).normalize(),
            nDir: v.clone().addScaledVector(u, 0.25).normalize(),
            halfLen: 68,
            waveAmp: -0.22,
            knots: 9,
            spread: 5.0,
            perKnot: 32,
            col: wallCol.clone().lerp(new THREE.Color('#f472b6'), 0.5),
          },
          {
            tDir: v.clone().addScaledVector(u, 0.55).normalize(),
            nDir: pos.clone().normalize(),
            halfLen: 52,
            waveAmp: 0.18,
            knots: 7,
            spread: 4.5,
            perKnot: 24,
            col: wallCol.clone().lerp(arcAccent, 0.35),
          },
        ];

        const grbCrossPts: THREE.Vector3[] = [];
        branches.forEach((br, bIdx) => {
          const pts: THREE.Vector3[] = [];
          for (let k = 0; k < br.knots; k++) {
            const s = (k / (br.knots - 1)) * 2 - 1;
            const knot = pos
              .clone()
              .addScaledVector(br.tDir, s * br.halfLen)
              .addScaledVector(br.nDir, Math.sin(s * Math.PI * 0.9) * br.halfLen * br.waveAmp);
            if (knot.length() > SPHERE_RADIUS - 12) {
              knot.normalize().multiplyScalar(SPHERE_RADIUS - 12);
            }
            pts.push(knot);
            addVolumetricHalo(knot, br.col, bIdx === 0 ? 28 : 20, bIdx === 0 ? 0.22 : 0.15);

            // Anchor outer wings to global web network so surrounding filaments converge cleanly
            if (bIdx === 0 && (k === 1 || k === br.knots - 2)) {
              webNodes.push({ pos: knot.clone(), color: wallCol, major: true });
            }

            // Fermi/Swift Gamma-Ray Burst (GRB) cluster beacons along the wall
            if ((bIdx === 0 && k % 2 === 0) || (bIdx > 0 && k % 3 === 1)) {
              const beacon = createGlowSprite('#fef08a', bIdx === 0 ? 11.5 : 8.5, 0.72, '#fb7185');
              beacon.position.copy(knot);
              beacon.userData.evidence = 'OBS';
              this.webGroup.add(beacon);

              const rCross = bIdx === 0 ? 4.8 : 3.4;
              grbCrossPts.push(
                knot.clone().add(new THREE.Vector3(-rCross, 0, 0)),
                knot.clone().add(new THREE.Vector3(rCross, 0, 0)),
                knot.clone().add(new THREE.Vector3(0, -rCross, 0)),
                knot.clone().add(new THREE.Vector3(0, rCross, 0))
              );
            }

            for (let g = 0; g < br.perKnot; g++) {
              const p = new THREE.Vector3(
                knot.x + gaussianRandom(rand) * br.spread,
                knot.y + gaussianRandom(rand) * br.spread,
                knot.z + gaussianRandom(rand) * br.spread
              );
              if (p.length() > SPHERE_RADIUS - 6) continue;
              const col = br.col
                .clone()
                .lerp(g % 7 === 0 ? grbCol : new THREE.Color('#ffffff'), rand() * 0.58);
              galaxyParticles.push({
                pos: p,
                color: col,
                size: g % 9 === 0 ? 0.95 + rand() * 0.9 : 0.5 + rand() * 0.85,
              });
            }
          }

          for (let k = 1; k < pts.length; k++) {
            addCurvedStrand(
              pts[k - 1],
              pts[k],
              br.col,
              br.col.clone().lerp(new THREE.Color('#fde047'), 0.25),
              10,
              0.14,
              primaryLinePositions,
              primaryLineColors,
              bIdx === 0 ? 1.25 : 0.92
            );
          }
        });

        if (grbCrossPts.length > 0) {
          const grbGeo = new THREE.BufferGeometry().setFromPoints(grbCrossPts);
          const grbMat = new THREE.LineBasicMaterial({
            color: '#fde047',
            transparent: true,
            opacity: 0.68,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const grbLines = new THREE.LineSegments(grbGeo, grbMat);
          grbLines.frustumCulled = false;
          grbLines.userData.evidence = 'OBS';
          this.webGroup.add(grbLines);
        }
      } else if (isWallOrLqg && pos.lengthSq() > 4) {
        const obsCol = new THREE.Color(obs.color);
        const { u, v } = orthogonalBasis(pos.clone().normalize());
        const tangent = u.clone().addScaledVector(v, (rand() - 0.5) * 0.8).normalize();
        const normal = v.clone().normalize();
        const ribbonHalfLen = Math.min(54, 18 + obs.spanGly * 5.2);
        const knotCount = obs.kind === 'lqg' ? 8 : 7;
        const ribbonPts: THREE.Vector3[] = [];
        for (let k = 0; k < knotCount; k++) {
          const s = (k / (knotCount - 1)) * 2 - 1;
          const knot = pos
            .clone()
            .addScaledVector(tangent, s * ribbonHalfLen)
            .addScaledVector(normal, Math.sin(s * Math.PI * 0.85) * ribbonHalfLen * 0.24);
          if (knot.length() > SPHERE_RADIUS - 10) {
            knot.normalize().multiplyScalar(SPHERE_RADIUS - 10);
          }
          ribbonPts.push(knot);
          addVolumetricHalo(knot, obsCol, 22, 0.16);

          const perKnot = obs.kind === 'lqg' ? 28 : 42;
          for (let g = 0; g < perKnot; g++) {
            const p = new THREE.Vector3(
              knot.x + gaussianRandom(rand) * 4.5,
              knot.y + gaussianRandom(rand) * 4.5,
              knot.z + gaussianRandom(rand) * 4.5
            );
            if (p.length() > SPHERE_RADIUS - 6) continue;
            const col = obsCol.clone().lerp(new THREE.Color('#ffffff'), rand() * 0.55);
            galaxyParticles.push({
              pos: p,
              color: col,
              size: obs.kind === 'lqg' ? 0.65 + rand() * 0.95 : 0.45 + rand() * 0.78,
            });
          }
        }
        for (let k = 1; k < ribbonPts.length; k++) {
          addCurvedStrand(
            ribbonPts[k - 1],
            ribbonPts[k],
            obsCol,
            obsCol.clone().lerp(new THREE.Color('#ffffff'), 0.2),
            8,
            0.12,
            primaryLinePositions,
            primaryLineColors,
            1.1
          );
        }
      }

      if ((obs.kind === 'lqg' || (isHorizon && obs.id !== 'cmb_horizon' && obs.id !== 'cmb_dipole_axis')) && pos.lengthSq() > 4) {
        const flareRadius = obs.kind === 'horizon' ? 14 : 11;
        const flareColor = new THREE.Color(obs.color).lerp(new THREE.Color('#ffffff'), 0.45);
        const fPts = [
          pos.clone().add(new THREE.Vector3(-flareRadius, 0, 0)),
          pos.clone().add(new THREE.Vector3(flareRadius, 0, 0)),
          pos.clone().add(new THREE.Vector3(0, -flareRadius, 0)),
          pos.clone().add(new THREE.Vector3(0, flareRadius, 0)),
          pos.clone().add(new THREE.Vector3(0, 0, -flareRadius * 0.85)),
          pos.clone().add(new THREE.Vector3(0, 0, flareRadius * 0.85)),
        ];
        const fGeo = new THREE.BufferGeometry().setFromPoints(fPts);
        const fMat = new THREE.LineBasicMaterial({
          color: flareColor,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const flare = new THREE.LineSegments(fGeo, fMat);
        flare.frustumCulled = false;
        this.webGroup.add(flare);
      }
    });

    voids.forEach((vd) => {
      if (!vd.named) return;
      const cage = new THREE.Mesh(
        new THREE.IcosahedronGeometry(vd.radius, 2),
        new THREE.MeshBasicMaterial({
          color: vd.color,
          wireframe: true,
          transparent: true,
          opacity: 0.06,
          depthWrite: false,
        })
      );
      cage.position.copy(vd.center);
      this.webGroup.add(cage);
    });

    const totalWebNodes = 245;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < totalWebNodes; i++) {
      const shellU = ((i * 43) % totalWebNodes + 0.5) / totalWebNodes;
      const r = 46 + Math.pow(shellU, 0.56) * 332 + (rand() - 0.5) * 18;
      const yUnit = 1 - 2 * ((i + 0.5) / totalWebNodes) + (rand() - 0.5) * 0.07;
      const yClamped = THREE.MathUtils.clamp(yUnit, -0.98, 0.98);
      const radiusAtY = Math.sqrt(Math.max(0, 1 - yClamped * yClamped));
      const theta = i * goldenAngle + (rand() - 0.5) * 0.38;

      const pos = new THREE.Vector3(
        Math.cos(theta) * radiusAtY * r,
        yClamped * r,
        Math.sin(theta) * radiusAtY * r
      );
      pushOutOfVoids(pos, 5);

      const rNorm = THREE.MathUtils.clamp(pos.length() / SPHERE_RADIUS, 0, 1);
      const col = new THREE.Color();
      if (rNorm < 0.35) {
        col.set('#38bdf8').lerp(new THREE.Color('#818cf8'), rNorm / 0.35);
      } else if (rNorm < 0.72) {
        col.set('#818cf8').lerp(new THREE.Color('#e879f9'), (rNorm - 0.35) / 0.37);
      } else {
        col.set('#e879f9').lerp(new THREE.Color('#f59e0b'), (rNorm - 0.72) / 0.28);
      }

      webNodes.push({ pos, color: col, major: false });
    }

    const edgeSet = new Set<string>();
    let haloCounter = 0;
    webNodes.forEach((nodeA, i) => {
      const kNearest = nodeA.major ? 5 : 4;
      const maxEdgeDist = nodeA.pos.length() > 260 ? 142 : 112;
      const neighbors = webNodes
        .map((n, j) => ({ j, d: nodeA.pos.distanceTo(n.pos) }))
        .filter((e) => e.j !== i && e.d < maxEdgeDist)
        .sort((a, b) => a.d - b.d)
        .slice(0, kNearest);

      neighbors.forEach(({ j }) => {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (edgeSet.has(key)) return;
        edgeSet.add(key);

        const nodeB = webNodes[j];
        const isMajor = nodeA.major || nodeB.major;
        const curve = addCurvedStrand(
          nodeA.pos,
          nodeB.pos,
          nodeA.color,
          nodeB.color,
          14,
          0.18,
          primaryLinePositions,
          primaryLineColors,
          isMajor ? 1.0 : 0.8
        );

        // Volumetric DataTexture filament halo puffs along curved filaments (softens thin line edges)
        if (isMajor || haloCounter % 3 === 0) {
          const midPt = curve.getPoint(0.5);
          const midCol = nodeA.color.clone().lerp(nodeB.color, 0.5);
          addVolumetricHalo(midPt, midCol, isMajor ? 28 : 20, isMajor ? 0.16 : 0.11);
        }
        haloCounter++;

        const strandLoops = isMajor ? 2 : 1;
        for (let b = 0; b < strandLoops; b++) {
          addCurvedStrand(
            nodeA.pos,
            nodeB.pos,
            nodeA.color,
            nodeB.color,
            10,
            0.27,
            wispyLinePositions,
            wispyLineColors,
            0.54
          );
        }

        const pCount = isMajor ? 34 : 18;
        for (let k = 0; k < pCount; k++) {
          const t = rand();
          const p = curve.getPoint(t);
          const spread = 1.9 + Math.sin(t * Math.PI) * 3.1;
          p.x += gaussianRandom(rand) * spread;
          p.y += gaussianRandom(rand) * spread;
          p.z += gaussianRandom(rand) * spread;
          if (p.length() > SPHERE_RADIUS - 6) continue;
          const c = nodeA.color.clone().lerp(nodeB.color, t);
          if (rand() < 0.25) c.lerp(new THREE.Color('#ffffff'), 0.45);
          galaxyParticles.push({ pos: p, color: c, size: 0.38 + rand() * 0.72 });
        }
      });

      if (nodeA.major || i % 2 === 0) {
        addVolumetricHalo(nodeA.pos, nodeA.color, nodeA.major ? 30 : 18, nodeA.major ? 0.18 : 0.11);
      }

      const nodeGalCount = nodeA.major ? 120 : 28;
      const spread = nodeA.major ? 9.5 : 4.8;
      for (let k = 0; k < nodeGalCount; k++) {
        const p = new THREE.Vector3(
          nodeA.pos.x + gaussianRandom(rand) * spread,
          nodeA.pos.y + gaussianRandom(rand) * spread,
          nodeA.pos.z + gaussianRandom(rand) * spread
        );
        if (p.length() > SPHERE_RADIUS - 5) continue;
        const c = nodeA.color.clone().lerp(new THREE.Color('#fff5e6'), rand() * 0.5);
        galaxyParticles.push({ pos: p, color: c, size: 0.42 + rand() * 0.82 });
      }
    });

    for (let i = 0; i < 4800; i++) {
      const dir = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0);
      dir.normalize();
      const r = 90 + Math.pow(rand(), 0.54) * 298;
      const pos = dir.multiplyScalar(r);
      let insideVoid = false;
      for (const vd of voids) {
        if (pos.distanceTo(vd.center) < vd.radius * 0.88) {
          insideVoid = true;
          break;
        }
      }
      if (insideVoid) continue;

      const c = new THREE.Color().setHSL(0.55 + rand() * 0.22, 0.42 + rand() * 0.35, 0.48 + rand() * 0.28);
      if (r > 320 && rand() < 0.45) c.setHSL(0.08 + rand() * 0.05, 0.68, 0.54);
      galaxyParticles.push({
        pos,
        color: c,
        size: 0.32 + rand() * 0.66,
      });
    }

    if (primaryLinePositions.length > 0) {
      const webGeo = new THREE.BufferGeometry();
      webGeo.setAttribute('position', new THREE.Float32BufferAttribute(primaryLinePositions, 3));
      webGeo.setAttribute('color', new THREE.Float32BufferAttribute(primaryLineColors, 3));
      const webMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.21,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const webSegments = new THREE.LineSegments(webGeo, webMat);
      webSegments.frustumCulled = false;
      this.webGroup.add(webSegments);
    }

    if (wispyLinePositions.length > 0) {
      const wispGeo = new THREE.BufferGeometry();
      wispGeo.setAttribute('position', new THREE.Float32BufferAttribute(wispyLinePositions, 3));
      wispGeo.setAttribute('color', new THREE.Float32BufferAttribute(wispyLineColors, 3));
      const wispMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.11,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const wispSegments = new THREE.LineSegments(wispGeo, wispMat);
      wispSegments.frustumCulled = false;
      this.webGroup.add(wispSegments);
    }

    const starData = buildStarData(galaxyParticles.length, (i) => ({
      pos: [galaxyParticles[i].pos.x, galaxyParticles[i].pos.y, galaxyParticles[i].pos.z],
      color: galaxyParticles[i].color,
      size: galaxyParticles[i].size,
      seed: rand(),
    }));
    const { points, material } = createStarPoints(starData, 0.85);
    this.starMaterial = material;
    this.galaxyPoints = points;
    this.group.add(points);
    this.group.add(this.webGroup);

    // --- 6. Dark Matter halos & Dark Energy boundary shell ---
    webNodes
      .filter((_, idx) => idx % 3 === 0 || webNodes[idx].major)
      .forEach((wn) => {
        const dmSprite = createGlowSprite('#818cf8', wn.major ? 36 : 22, 0.24, '#a855f7');
        dmSprite.position.copy(wn.pos);
        this.darkMatterGroup.add(dmSprite);
      });
    const deShell = new THREE.Mesh(
      new THREE.SphereGeometry(SPHERE_RADIUS * 0.985, 36, 24),
      new THREE.MeshBasicMaterial({
        color: '#6366f1',
        wireframe: true,
        transparent: true,
        opacity: 0.07,
        depthWrite: false,
      })
    );
    this.darkMatterGroup.add(deShell);
    this.darkMatterGroup.visible = false;
    this.group.add(this.darkMatterGroup);
  }

  public build(): void {
    // Static layer — everything is built in the constructor.
  }

  public update(dt: number, state: AppState): void {
    if (!this.visible) return;

    const ageNorm = THREE.MathUtils.clamp(state.cosmicAge / 13.8, 0, 1);
    const scaleFactor = 0.42 + 0.58 * Math.pow(Math.max(0.02, ageNorm), 0.62);
    const structureMaturity = THREE.MathUtils.smoothstep(state.cosmicAge, 0.12, 2.4);
    const cmbEpochBoost =
      state.cosmicAge < 0.05
        ? 1.85
        : state.cosmicAge < 0.6
          ? 1.35
          : 0.62 + (1 - ageNorm) * 0.42;

    this.cmbMaterial.uniforms.uTime.value += dt;
    this.cmbMaterial.uniforms.uBrightness.value = 0.72 * cmbEpochBoost;
    this.cmbMesh.visible = state.layers.cmb;

    let shellFade = 1.0;
    if (this.camera) {
      this.camDistTmp.copy(this.camera.position);
      const dist = this.camDistTmp.length();
      shellFade = THREE.MathUtils.smoothstep(dist, 405, 620);
    }
    if (state.cosmicAge < 0.35) {
      shellFade = Math.max(shellFade, 0.85);
    }
    this.horizonShellMaterial.uniforms.uTime.value += dt;
    this.horizonShellMaterial.uniforms.uShellFade.value = shellFade;
    this.horizonShellMesh.visible = state.layers.cmb && shellFade > 0.02;

    this.localComplexGroup.visible = state.layers.cosmicWeb && structureMaturity > 0.02;
    this.localComplexGroup.scale.setScalar(LOCAL_HUB_SCALE * scaleFactor);
    this.webGroup.visible = state.layers.cosmicWeb && structureMaturity > 0.02;
    this.webGroup.scale.setScalar(scaleFactor);
    this.horizonRingsGroup.scale.setScalar(scaleFactor);
    this.horizonRingsGroup.visible = state.layers.cosmicWeb || state.layers.cmb;
    this.galaxyPoints.scale.setScalar(scaleFactor);
    this.galaxyPoints.visible = state.layers.stars && structureMaturity > 0.02;
    this.darkMatterGroup.visible = state.layers.darkMatter && structureMaturity > 0.05;
    this.darkMatterGroup.scale.setScalar(scaleFactor);

    const pointScale =
      0.16 * window.innerHeight * Math.min(window.devicePixelRatio || 1, 2) * densityPointScale(state.density);
    this.starMaterial.uniforms.uTime.value = state.elapsedTime;
    this.starMaterial.uniforms.uScale.value = pointScale * 1.15;
    this.starMaterial.uniforms.uBrightness.value =
      densityBrightness(state.density) * (0.18 + 0.82 * structureMaturity);

    if (this.superclusterMaterial) {
      this.superclusterMaterial.uniforms.uTime.value = state.elapsedTime;
      this.superclusterMaterial.uniforms.uScale.value = pointScale;
      this.superclusterMaterial.uniforms.uBrightness.value =
        densityBrightness(state.density) * 1.35 * structureMaturity;
    }

    const pulse = 1 + Math.sin(state.elapsedTime * 0.85) * 0.05;
    this.superclusterGlows.forEach((entry) => {
      entry.sprite.scale.set(
        entry.baseSize * pulse * Math.max(0.2, structureMaturity),
        entry.baseSize * pulse * Math.max(0.2, structureMaturity),
        1
      );
    });
    this.structureGlows.forEach((entry) => {
      entry.sprite.scale.set(
        entry.baseSize * pulse * Math.max(0.25, structureMaturity),
        entry.baseSize * pulse * Math.max(0.25, structureMaturity),
        1
      );
    });

    this.group.rotation.y += dt * 0.0035 * Math.min(state.rotationSpeed, 6);
  }

  public dispose(): void {
    this.group.clear();
  }
}
