/**
 * Scale 3: Individual Galaxies (~14,000–152,000+ light-years).
 * Supports Milky Way (barred spiral + Sgr A* + Fermi Bubbles + 3D Nebulae +
 * Solar System), Andromeda M31 (twin nucleus + dust ring + Mayall II + M32/M110),
 * Triangulum M33 (NGC 604 starburst), Magellanic Clouds (Tarantula + SN 1987A),
 * M87 (giant elliptical + 6.5B M☉ M87* + 5,000-ly relativistic jet),
 * Centaurus A (warped dust lane + bipolar jets), Whirlpool M51 (+ NGC 5195),
 * Sombrero M104, and M82 starburst superwinds.
 */
import * as THREE from 'three';
import { AppState, GalaxyLandmark, SceneLayer } from '../../core/types';
import { GALAXY_LANDMARKS_BY_ID } from '../../data/galaxyDetailsCatalog';
import { DISK_VERTEX, DISK_FRAGMENT, BH_LENS_VERTEX, BH_LENS_FRAGMENT } from '../../render/shaders';
import { TextureFactory } from '../../render/TextureFactory';
import {
  buildStarData,
  createStarPoints,
  createGlowSprite,
  createOrbitLine,
  disposeObject,
} from '../helpers';
import {
  mulberry32,
  gaussianRandom,
  densityBrightness,
  densityPointScale,
  createFbm2D,
  clamp,
  smoothstep,
} from '../../utils/math';

export const SOLAR_GALACTIC_POS = new THREE.Vector3(15.5, 0.25, 20.8);
export const M32_REL_POS = new THREE.Vector3(22, 8.5, -16);
export const M110_REL_POS = new THREE.Vector3(-28, -11, 19);

const dataTexCache = new Map<string, THREE.DataTexture>();

function hexRgbTuple(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

/** Pre-baked 128x128 RGBA8 noise DataTexture for wispy Fermi Bubbles (avoids per-pixel fbm3). */
function getFermiNoiseDataTexture(): THREE.DataTexture {
  const key = 'fermi_noise_128';
  const hit = dataTexCache.get(key);
  if (hit) return hit;

  const size = 128;
  const buf = new Uint8Array(size * size * 4);
  const fbm = createFbm2D(4411, 4, 2.05, 0.52);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = fbm((x / size) * 4.5, (y / size) * 4.5);
      const val = Math.round(clamp(n, 0, 1) * 255);
      buf[idx] = val;
      buf[idx + 1] = val;
      buf[idx + 2] = val;
      buf[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  dataTexCache.set(key, tex);
  return tex;
}

/** Pre-baked 256x256 RGBA8 DataTexture for volumetric H-II / supernova nebulae. */
function getPrebakedNebulaDataTexture(
  key: string,
  colorA: string,
  colorB: string,
  colorC: string,
  seed: number
): THREE.DataTexture {
  const cacheKey = `neb_${key}_${seed.toFixed(1)}`;
  const hit = dataTexCache.get(cacheKey);
  if (hit) return hit;

  const size = 256;
  const buf = new Uint8Array(size * size * 4);
  const fbmA = createFbm2D(Math.round(seed * 97 + 31), 5, 2.1, 0.52);
  const fbmB = createFbm2D(Math.round(seed * 173 + 89), 4, 2.2, 0.5);
  const cA = hexRgbTuple(colorA);
  const cB = hexRgbTuple(colorB);
  const cC = hexRgbTuple(colorC);

  for (let y = 0; y < size; y++) {
    const py = (y / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const px = (x / size) * 2 - 1;
      const r = Math.hypot(px, py);
      const idx = (y * size + x) * 4;
      if (r >= 1.0) {
        buf[idx] = buf[idx + 1] = buf[idx + 2] = buf[idx + 3] = 0;
        continue;
      }
      const u = x / size;
      const v = y / size;
      const warp = fbmB(u * 3.4, v * 3.4);
      const n = fbmA(u * 4.4 + warp * 1.15, v * 4.4 + warp * 0.95);
      const radial = smoothstep(1.0, 0.16, r);
      const density = smoothstep(0.3, 0.86, n) * radial;
      const t1 = smoothstep(0.28, 0.72, n);
      const t2 = smoothstep(0.62, 0.95, n);
      const cr = (cA[0] * (1 - t1) + cB[0] * t1) * (1 - t2) + cC[0] * t2;
      const cg = (cA[1] * (1 - t1) + cB[1] * t1) * (1 - t2) + cC[1] * t2;
      const cb = (cA[2] * (1 - t1) + cB[2] * t1) * (1 - t2) + cC[2] * t2;

      buf[idx] = Math.round(clamp(cr, 0, 255));
      buf[idx + 1] = Math.round(clamp(cg, 0, 255));
      buf[idx + 2] = Math.round(clamp(cb, 0, 255));
      buf[idx + 3] = Math.round(clamp(density, 0, 1) * 255);
    }
  }
  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  dataTexCache.set(cacheKey, tex);
  return tex;
}

/** Pre-baked 512x512 RGBA8 DataTexture for volumetric spiral dust lanes & H-II glow. */
function getPrebakedVolumetricDustAndH2Texture(
  galaxyId: string,
  arms: Array<{ offset: number; major: boolean }>,
  barAngle: number,
  armRgb: [number, number, number]
): THREE.DataTexture {
  const key = `gal_dust_h2_${galaxyId}`;
  const hit = dataTexCache.get(key);
  if (hit) return hit;

  const size = 512;
  const buf = new Uint8Array(size * size * 4);
  const fbm = createFbm2D(7123 + galaxyId.length * 41, 4, 2.05, 0.5);
  const isM31 = galaxyId === 'andromeda';
  const windingRate = isM31 ? 0.32 : galaxyId === 'whirlpool' ? 0.28 : 0.24;

  for (let y = 0; y < size; y++) {
    const dy = (y / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const dx = (x / size) * 2 - 1;
      const rNorm = Math.hypot(dx, dy);
      const idx = (y * size + x) * 4;
      if (rNorm >= 0.98) {
        buf[idx] = buf[idx + 1] = buf[idx + 2] = buf[idx + 3] = 0;
        continue;
      }

      const rScene = rNorm * 54;
      const theta = Math.atan2(dy, dx);
      const noise = fbm((x / size) * 7.5, (y / size) * 7.5);

      // Compute proximity to nearest logarithmic spiral arm
      let bestArm = 0;
      let dustCarve = 0;
      for (let aIdx = 0; aIdx < arms.length; aIdx++) {
        const armAng = arms[aIdx].offset + windingRate * Math.pow(Math.max(4, rScene), 0.76);
        let diff = ((theta - armAng) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
        const width = arms[aIdx].major ? 0.36 : 0.45;
        const glow = Math.exp(-(diff * diff) / (width * width)) * (arms[aIdx].major ? 1.0 : 0.62);
        bestArm = Math.max(bestArm, glow);

        // Trailing inner-arm dust lane offset
        const dustDiff = diff + 0.14;
        dustCarve = Math.max(dustCarve, Math.exp(-(dustDiff * dustDiff) / 0.018));
      }

      const bulge = Math.exp(-(rNorm * rNorm) / 0.032);
      const barDist = Math.abs(dx * Math.sin(barAngle) - dy * Math.cos(barAngle));
      const barAlong = Math.abs(dx * Math.cos(barAngle) + dy * Math.sin(barAngle));
      const bar =
        galaxyId === 'milkyway'
          ? Math.exp(-(barDist * barDist) / 0.004) * smoothstep(0.28, 0.05, barAlong) * 0.45
          : 0;

      const h2Knot = smoothstep(0.62, 0.88, noise) * bestArm * smoothstep(0.14, 0.4, rNorm);
      const radFade = smoothstep(0.98, 0.55, rNorm);
      const armLight = (bestArm * (0.45 + 0.65 * noise) * (1 - dustCarve * 0.65) + bulge * 0.8 + bar) * radFade;

      const cr = 254 * (bulge + bar * 0.8) + armRgb[0] * bestArm * 0.75 + 244 * h2Knot * 0.85;
      const cg = 220 * (bulge + bar * 0.7) + armRgb[1] * bestArm * 0.75 + 114 * h2Knot * 0.6;
      const cb = 175 * (bulge + bar * 0.5) + armRgb[2] * bestArm * 0.85 + 182 * h2Knot * 0.85;
      const alpha = clamp(armLight * 0.46 + h2Knot * 0.35, 0, 0.75);

      buf[idx] = Math.round(clamp(cr, 0, 255));
      buf[idx + 1] = Math.round(clamp(cg, 0, 255));
      buf[idx + 2] = Math.round(clamp(cb, 0, 255));
      buf[idx + 3] = Math.round(alpha * 255);
    }
  }

  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  dataTexCache.set(key, tex);
  return tex;
}

const FERMI_BUBBLE_VERTEX = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;
varying vec2 vUv;

void main() {
  vLocalPos = position;
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const FERMI_BUBBLE_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uOpacity;
uniform float uIntensity;
uniform vec3 uColorInner;
uniform vec3 uColorRim;
uniform sampler2D uNoiseMap;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  float ndv = abs(dot(N, V));
  float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.1);

  float n1 = texture2D(uNoiseMap, vUv * vec2(2.2, 1.6) + vec2(0.0, uTime * 0.008)).r;
  float n2 = texture2D(uNoiseMap, vUv * vec2(4.0, 3.0) - vec2(uTime * 0.005, 0.0)).r;
  float wisp = smoothstep(0.28, 0.85, n1 * 0.65 + n2 * 0.35);

  // Softly fade both near the galactic equator (Sgr A* / Bar) and outer polar cap
  float baseFade = smoothstep(-0.90, -0.05, vLocalPos.y);
  float topFade = smoothstep(0.98, 0.35, vLocalPos.y);
  vec3 col = mix(uColorInner, uColorRim, rim * 0.72 + wisp * 0.28);
  float alpha = (0.012 + rim * 0.088) * (0.55 + 0.55 * wisp) * baseFade * topFade * uOpacity * uIntensity;
  gl_FragColor = vec4(col * (0.65 + rim * 0.55), clamp(alpha, 0.0, 0.16));
}
`;

const JET_BEAM_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const JET_BEAM_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uColor;
uniform float uBaseOpacity;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vViewNormal;
varying vec3 vViewDir;

void main() {
  // Smooth taper to 0 at the outer jet tip (vUv.y = 1.0) so no flat disc cap ever shows
  float baseIn = smoothstep(0.0, 0.07, vUv.y);
  float tipFade = pow(smoothstep(1.0, 0.08, vUv.y), 1.65);
  float edgeFade = pow(clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0), 1.35);
  float alpha = baseIn * tipFade * edgeFade * uBaseOpacity * uOpacity;
  gl_FragColor = vec4(uColor * (0.9 + 0.6 * (1.0 - vUv.y)), alpha);
}
`;

interface SupernovaKnot {
  pos: THREE.Vector3;
}

export class GalaxyLayer implements SceneLayer {
  public group: THREE.Group = new THREE.Group();
  public visible = false;
  public activeGalaxyId = 'milkyway';
  public pickTargets: THREE.Object3D[] = [];

  private camera: THREE.Camera;
  private starPoints: THREE.Points | null = null;
  private starMaterial: THREE.ShaderMaterial | null = null;
  private diskMesh: THREE.Mesh | null = null;
  private nebulaGroup = new THREE.Group();
  private fermiGroup = new THREE.Group();
  private jetGroup = new THREE.Group();
  private dustGroup = new THREE.Group();
  private haloGroup = new THREE.Group();
  private darkMatterGroup = new THREE.Group();
  private lifecycleGroup = new THREE.Group();
  private lifecycleMat: THREE.ShaderMaterial | null = null;
  private blackHoleGroup = new THREE.Group();
  private diskMaterial: THREE.ShaderMaterial | null = null;
  private bhLensMesh: THREE.Mesh | null = null;
  private bhLensMaterial: THREE.ShaderMaterial | null = null;
  private orbitRing: THREE.LineLoop | null = null;
  private solarBeacon: THREE.Mesh | null = null;
  private animatedMaterials: THREE.ShaderMaterial[] = [];

  // Live Supernova burst state
  private snGroup = new THREE.Group();
  private snFlash: THREE.Sprite | null = null;
  private snRing: THREE.Mesh | null = null;
  private snRingMat: THREE.MeshBasicMaterial | null = null;
  private snKnots: SupernovaKnot[] = [];
  private snTimer = 0;
  private snCycleSeconds = 7.5;
  private snActiveIdx = 0;

  constructor(camera: THREE.Camera) {
    this.camera = camera;
    this.build({ galaxyId: 'milkyway' });
  }

  public build(options?: { galaxyId?: string } | Record<string, unknown>): void {
    const galaxyId =
      options && 'galaxyId' in options && typeof options.galaxyId === 'string'
        ? options.galaxyId
        : 'milkyway';

    disposeObject(this.group);
    this.group.clear();
    this.nebulaGroup = new THREE.Group();
    this.fermiGroup = new THREE.Group();
    this.jetGroup = new THREE.Group();
    this.dustGroup = new THREE.Group();
    this.haloGroup = new THREE.Group();
    this.darkMatterGroup = new THREE.Group();
    this.lifecycleGroup = new THREE.Group();
    this.blackHoleGroup = new THREE.Group();
    this.snGroup = new THREE.Group();
    this.pickTargets = [];
    this.snKnots = [];
    this.animatedMaterials = [];
    this.starPoints = null;
    this.starMaterial = null;
    this.diskMesh = null;
    this.diskMaterial = null;
    this.bhLensMesh = null;
    this.bhLensMaterial = null;
    this.orbitRing = null;
    this.solarBeacon = null;
    this.lifecycleMat = null;
    this.snFlash = null;
    this.snRing = null;
    this.snRingMat = null;

    this.activeGalaxyId = galaxyId;
    const rand = mulberry32(42108 + galaxyId.length * 137 + galaxyId.charCodeAt(0) * 19);

    const isMW = galaxyId === 'milkyway';
    const isM31 = galaxyId === 'andromeda';
    const isM33 = galaxyId === 'triangulum';
    const isM87 = galaxyId === 'm87';
    const isCenA = galaxyId === 'centaurus_a';
    const isWhirlpool = galaxyId === 'whirlpool';
    const isSombrero = galaxyId === 'sombrero';
    const isStarburst = galaxyId === 'm82' || galaxyId === 'sculptor_ngc253';
    const isElliptical = isM87 || galaxyId === 'm32' || galaxyId === 'm110';
    const isIrregular =
      galaxyId === 'lmc' ||
      galaxyId === 'smc' ||
      galaxyId === 'ngc_6822' ||
      galaxyId === 'ic_10' ||
      galaxyId === 'sagittarius_dwarf' ||
      galaxyId === 'fornax_dwarf';

    const diskExtent = isM31
      ? 64
      : isM87
      ? 58
      : isWhirlpool || isSombrero
      ? 48
      : isM33
      ? 42
      : isIrregular
      ? 28
      : 54;
    const totalStars = isIrregular ? 15000 : isM31 ? 28000 : isM87 ? 24000 : 26000;

    const cCore = new THREE.Color(isM87 || isCenA ? '#fde68a' : isM31 ? '#fef0d5' : '#fff5e6');
    const cBar = new THREE.Color(isM87 || isSombrero ? '#fdba74' : isM31 ? '#f5d0fe' : '#fed7aa');
    const cArmPrimary = new THREE.Color(
      isM31
        ? '#c084fc'
        : isM33
        ? '#38bdf8'
        : isWhirlpool
        ? '#60a5fa'
        : isStarburst
        ? '#fb7185'
        : isIrregular
        ? '#f472b6'
        : '#93c5fd'
    );
    const cHotWhite = new THREE.Color('#f8fafc');
    const cMinorPink = new THREE.Color(isM31 ? '#93c5fd' : '#f472b6');
    const tmp = new THREE.Color();

    const barAngle = isMW ? 0.45 : isM31 ? 0.15 : 0.3;
    const arms = isWhirlpool
      ? [
          { offset: 0.25, major: true },
          { offset: 0.25 + Math.PI, major: true },
        ]
      : isM31
      ? [
          { offset: 0.2, major: true },
          { offset: 0.2 + Math.PI, major: true },
          { offset: 0.2 + Math.PI * 0.48, major: false },
          { offset: 0.2 + Math.PI * 1.48, major: false },
        ]
      : [
          { offset: barAngle, major: true },
          { offset: barAngle + Math.PI, major: true },
          { offset: barAngle + Math.PI * 0.52, major: false },
          { offset: barAngle + Math.PI * 1.52, major: false },
        ];

    const data = buildStarData(totalStars, () => {
      const p = rand();
      let x = 0;
      let y = 0;
      let z = 0;
      let size = 0.32 + rand() * 0.38;

      if (isElliptical || isCenA) {
        // Giant Elliptical / Centaurus A triaxial stellar spheroid
        const r = Math.pow(Math.abs(gaussianRandom(rand)), 1.08) * diskExtent * 0.42;
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        x = r * Math.sin(phi) * Math.cos(theta) * 1.24;
        y = r * Math.cos(phi) * (isCenA ? 0.88 : 0.92);
        z = r * Math.sin(phi) * Math.sin(theta) * 1.05;
        if (isCenA && p < 0.26) {
          // Young blue stars embedded in Cen A's warped dust disk
          const dr = 8 + rand() * 28;
          const da = rand() * Math.PI * 2;
          x = Math.cos(da) * dr;
          z = Math.sin(da) * dr;
          y = Math.sin(da * 2) * 1.1 + gaussianRandom(rand) * 0.6;
          tmp.copy(cArmPrimary).lerp(cMinorPink, rand() * 0.5);
        } else {
          tmp.copy(cCore).lerp(cBar, Math.min(1, r / (diskExtent * 0.65)));
          size = 0.34 + rand() * 0.46;
        }
      } else if (isSombrero) {
        if (p < 0.58) {
          // Huge luminous central bulge
          const r = Math.abs(gaussianRandom(rand)) * 13.5;
          const theta = rand() * Math.PI * 2;
          const phi = Math.acos(2 * rand() - 1);
          x = r * Math.sin(phi) * Math.cos(theta) * 1.28;
          y = r * Math.cos(phi) * 0.66;
          z = r * Math.sin(phi) * Math.sin(theta) * 1.18;
          tmp.copy(cCore).lerp(cBar, Math.min(1, r / 18));
          size = 0.38 + rand() * 0.48;
        } else {
          // Symmetrical outer dust & stellar ring
          const r = 24 + gaussianRandom(rand) * 5.8;
          const ang = rand() * Math.PI * 2;
          x = Math.cos(ang) * r;
          z = Math.sin(ang) * r;
          y = gaussianRandom(rand) * 0.45;
          tmp.copy(cBar).lerp(cArmPrimary, rand() * 0.5);
        }
      } else if (isIrregular) {
        const knot = rand() < 0.38;
        const kx = knot ? (galaxyId === 'lmc' ? 4.5 : -3.2) : 0;
        const kz = knot ? (galaxyId === 'lmc' ? -3.0 : 2.5) : 0;
        x = kx + gaussianRandom(rand) * diskExtent * 0.34;
        y = gaussianRandom(rand) * diskExtent * 0.16;
        z = kz + gaussianRandom(rand) * diskExtent * 0.3;
        tmp.copy(knot ? cHotWhite : cArmPrimary).lerp(cBar, rand() * 0.45);
        size = 0.34 + rand() * 0.52;
      } else if (p < (isM31 ? 0.22 : 0.16)) {
        const bulgeScale = isM31 ? 6.4 : isM33 ? 3.2 : 4.8;
        const r = Math.abs(gaussianRandom(rand)) * bulgeScale;
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        x = r * Math.sin(phi) * Math.cos(theta) * (isMW ? 1.35 : 1.15);
        y = r * Math.cos(phi) * 0.58;
        z = r * Math.sin(phi) * Math.sin(theta) * 1.08;
        tmp.copy(cCore).lerp(cBar, Math.min(1, r / 8));
        size = 0.42 + rand() * 0.52;
      } else if (isMW && p < 0.28) {
        const along = (rand() - 0.5) * 20;
        const across = gaussianRandom(rand) * 1.95;
        const cosB = Math.cos(barAngle);
        const sinB = Math.sin(barAngle);
        x = along * cosB - across * sinB;
        z = along * sinB + across * cosB;
        y = gaussianRandom(rand) * (1.4 * Math.exp(-Math.abs(along) / 14) + 0.4);
        tmp.copy(cBar).lerp(cCore, Math.max(0, 1 - Math.abs(along) / 11));
        size = 0.36 + rand() * 0.42;
      } else if (isMW && p < 0.33) {
        const t = rand();
        const r = 21 + t * 11;
        const ang = 0.65 + t * 0.58;
        x = Math.cos(ang) * r + gaussianRandom(rand) * 1.3;
        z = Math.sin(ang) * r + gaussianRandom(rand) * 1.3;
        y = gaussianRandom(rand) * 0.48;
        tmp.copy(cHotWhite).lerp(cArmPrimary, rand() * 0.6);
      } else {
        const pick = rand();
        const arm =
          arms.length === 2
            ? pick < 0.5
              ? arms[0]
              : arms[1]
            : pick < 0.33
            ? arms[0]
            : pick < 0.66
            ? arms[1]
            : pick < 0.83
            ? arms[2]
            : arms[3];
        const r = (isM31 ? 8.5 : 6.5) + Math.pow(rand(), 0.78) * (diskExtent - 7);
        const windingRate = isM31 ? 0.32 : isWhirlpool ? 0.28 : isM33 ? 0.2 : 0.24;
        const winding = windingRate * Math.pow(r, 0.76);
        const scatter = (arm.major ? 2.1 : 3.1) * (0.45 + r / diskExtent);
        const angle = arm.offset + winding + (gaussianRandom(rand) * scatter) / Math.max(8, r);
        x = Math.cos(angle) * r + gaussianRandom(rand) * 1.0;
        z = Math.sin(angle) * r + gaussianRandom(rand) * 1.0;
        // Milky Way Thin (~700 ly) + Thick (~3,000 ly) disk plus outer Galactic Warp
        const isThick = isMW && rand() < 0.14;
        const baseY = gaussianRandom(rand) * (isThick ? 1.55 : 0.46 + 1.45 * Math.exp(-r / 14));
        const warpY =
          isMW && r > 32
            ? Math.sin(angle - 0.8) * ((r - 32) / Math.max(1, diskExtent - 32)) * 2.5
            : 0;
        y = baseY + warpY;

        const tRad = Math.min(1, r / diskExtent);
        if (arm.major) {
          tmp.copy(cBar).lerp(cArmPrimary, Math.min(1, tRad * 1.25));
          if (rand() < 0.28) tmp.lerp(cHotWhite, 0.72);
        } else {
          tmp.copy(cBar).lerp(cMinorPink, tRad * 0.68);
          if (rand() < 0.35) tmp.lerp(cArmPrimary, 0.55);
        }
      }

      const bright = 0.65 + rand() * 0.55;
      return {
        pos: [x, y, z],
        color: tmp.clone().multiplyScalar(bright),
        size,
        seed: rand(),
      };
    });

    const { points, material } = createStarPoints(data, 0.8);
    points.userData.evidence = 'VIS';
    points.userData.evidenceLabel = 'VIS · প্রসিডিউরাল নক্ষত্রবণ্টন';
    this.starPoints = points;
    this.starMaterial = material;
    this.group.add(points);

    if (!isIrregular && !isElliptical && !isCenA && !isSombrero) {
      // 1b. Pre-baked high-res DataTexture volumetric dust lane & H-II spiral glow
      const armRgb: [number, number, number] = isM31
        ? [192, 132, 252]
        : isM33
        ? [56, 189, 248]
        : [147, 197, 253];
      const prebakedDiskTex = getPrebakedVolumetricDustAndH2Texture(galaxyId, arms, barAngle, armRgb);
      const diskSpan = diskExtent * 2.18;
      const diskMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(diskSpan, diskSpan),
        new THREE.MeshBasicMaterial({
          map: prebakedDiskTex,
          transparent: true,
          opacity: isM31 ? 0.72 : 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      diskMesh.rotation.x = -Math.PI / 2;
      diskMesh.position.y = -0.25;
      diskMesh.renderOrder = -1;
      this.diskMesh = diskMesh;
      this.group.add(diskMesh);
    }

    // 2. 3D Oblate Galactic Bulge (plus Andromeda twin nucleus asymmetry)
    const bulgeSize = isM87 ? 11.5 : isSombrero ? 10.2 : isM31 ? 6.6 : isIrregular ? 3.2 : 5.2;
    const bulgeInner = new THREE.Mesh(
      new THREE.SphereGeometry(bulgeSize, 32, 24),
      new THREE.MeshBasicMaterial({
        color: isM87 ? '#fde68a' : isM31 ? '#fde68a' : '#fff3db',
        transparent: true,
        opacity: isIrregular ? 0.14 : isM87 ? 0.26 : 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    bulgeInner.scale.set(isMW ? 1.38 : 1.18, isM87 ? 0.88 : 0.58, 1.05);
    bulgeInner.rotation.y = -barAngle;
    this.group.add(bulgeInner);

    if (isM31) {
      // Andromeda's iconic twin nuclear disk (P1/P2 eccentric stellar disk)
      const p1Glow = createGlowSprite('#fef08a', 4.6, 0.55, '#ffffff');
      p1Glow.position.set(1.6, 0.1, 0.8);
      this.group.add(p1Glow);
    }

    const bulgeOuter = new THREE.Mesh(
      new THREE.SphereGeometry(bulgeSize * 1.85, 32, 24),
      new THREE.MeshBasicMaterial({
        color: isM31 ? '#d8b4fe' : '#fdba74',
        transparent: true,
        opacity: isIrregular ? 0.06 : 0.09,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    bulgeOuter.scale.set(1.42, isM87 ? 0.82 : 0.48, 1.02);
    bulgeOuter.rotation.y = -barAngle;
    this.group.add(bulgeOuter);

    const bulgeGlow = createGlowSprite(isM31 ? '#e9d5ff' : '#fed7aa', bulgeSize * 2.8, 0.26, '#fff7ed');
    this.group.add(bulgeGlow);

    // 2a. Whirlpool (M51) interacting companion galaxy NGC 5195 + tidal bridge
    if (isWhirlpool) {
      const compPos = new THREE.Vector3(32.0, 3.5, -18.0);
      const compCore = createGlowSprite('#fed7aa', 13.0, 0.68, '#ffffff');
      compCore.position.copy(compPos);
      this.haloGroup.add(compCore);

      const compData = buildStarData(1800, () => {
        const r = Math.abs(gaussianRandom(rand)) * 5.2;
        const th = rand() * Math.PI * 2;
        const ph = Math.acos(2 * rand() - 1);
        return {
          pos: [
            compPos.x + r * Math.sin(ph) * Math.cos(th) * 1.2,
            compPos.y + r * Math.cos(ph) * 0.72,
            compPos.z + r * Math.sin(ph) * Math.sin(th),
          ],
          color: new THREE.Color('#fde68a').lerp(new THREE.Color('#fdba74'), rand() * 0.6),
          size: 0.35 + rand() * 0.48,
          seed: rand(),
        };
      });
      const compPts = createStarPoints(compData, 0.85);
      this.animatedMaterials.push(compPts.material);
      this.haloGroup.add(compPts.points);
    }

    // 2b. Glowing H-II star-forming nebulae lying IN the galactic disk plane
    if (!isElliptical) {
      const nebPinkTex = TextureFactory.getGlowTexture('rgba(253,213,234,0.9)', '#ec4899', 'rgba(0,0,0,0)');
      const nebBlueTex = TextureFactory.getGlowTexture('rgba(207,242,254,0.9)', '#38bdf8', 'rgba(0,0,0,0)');
      for (let i = 0; i < (isIrregular ? 18 : 32); i++) {
        let nx = 0;
        let ny = 0;
        let nz = 0;
        if (isIrregular) {
          nx = (rand() - 0.5) * diskExtent * 0.7;
          nz = (rand() - 0.5) * diskExtent * 0.7;
          ny = (rand() - 0.5) * 1.4;
        } else {
          const r = 10 + rand() * (diskExtent - 14);
          const arm = arms[i % arms.length];
          const ang = arm.offset + (isM31 ? 0.32 : 0.24) * Math.pow(r, 0.76) + (rand() - 0.5) * 0.14;
          nx = Math.cos(ang) * r;
          nz = Math.sin(ang) * r;
          ny = (rand() - 0.5) * 0.55;
        }
        this.snKnots.push({ pos: new THREE.Vector3(nx, ny, nz) });

        const isPink = rand() < 0.65;
        const mat = new THREE.MeshBasicMaterial({
          map: isPink ? nebPinkTex : nebBlueTex,
          transparent: true,
          opacity: 0.24 + rand() * 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const s = 2.6 + rand() * 3.4;
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.68), mat);
        plane.position.set(nx, ny, nz);
        plane.rotation.x = -Math.PI / 2 + (rand() - 0.5) * 0.16;
        plane.rotation.z = rand() * Math.PI;
        this.nebulaGroup.add(plane);
      }
    }

    // 2b-bis. Volumetric 3D Nebulae & Landmark Structures from GALAXY_LANDMARKS_BY_ID
    const landmarks = GALAXY_LANDMARKS_BY_ID[galaxyId] ?? [];
    this.buildLandmarkVolumetrics(galaxyId, landmarks, rand);

    // 2b-ter. Milky Way Fermi Gamma-ray Bubbles (north & south bipolar lobes above/below Sgr A*)
    if (isMW) {
      this.buildFermiBubbles();
    }
    this.group.add(this.nebulaGroup);
    this.group.add(this.fermiGroup);

    // 2b-quat. M87 / Centaurus A / M82 Relativistic Jets & Superwinds
    if (isM87) {
      this.buildRelativisticJet(new THREE.Vector3(22.0, 14.0, 10.0), 34, '#38bdf8', '#e0f2fe', false);
    } else if (isCenA) {
      this.buildRelativisticJet(new THREE.Vector3(10.0, 26.0, -8.0), 32, '#38bdf8', '#c084fc', true);
    } else if (isStarburst) {
      this.buildRelativisticJet(new THREE.Vector3(0, 14.0, 0), 20, '#fb7185', '#f472b6', true);
    }
    this.group.add(this.jetGroup);

    // 2c. Stellar Lifecycle Highlights (O/B Supergiants, Red Giants, White Dwarfs / Neutron Stars)
    if (this.snKnots.length === 0) {
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const rad = 10 + (i % 3) * 8;
        this.snKnots.push({ pos: new THREE.Vector3(Math.cos(ang) * rad, (rand() - 0.5) * 4, Math.sin(ang) * rad) });
      }
    }
    const lifecycleData = buildStarData(160, (idx) => {
      const knot = this.snKnots[idx % this.snKnots.length]?.pos ?? new THREE.Vector3(12, 0, 12);
      const px = knot.x + gaussianRandom(rand) * 3.8;
      const py = knot.y + gaussianRandom(rand) * 0.6;
      const pz = knot.z + gaussianRandom(rand) * 3.8;
      const kind = idx % 3;
      const col = new THREE.Color(kind === 0 ? '#fb7185' : kind === 1 ? '#60a5fa' : '#e0f2fe');
      return {
        pos: [px, py, pz],
        color: col,
        size: kind === 2 ? 0.95 : 1.35 + rand() * 0.55,
        seed: rand(),
      };
    });
    const lc = createStarPoints(lifecycleData, 1.35);
    this.lifecycleMat = lc.material;
    this.lifecycleGroup.add(lc.points);
    this.group.add(this.lifecycleGroup);

    // 2d. Periodic Live Supernova Flash + Expanding Ionized Shockwave Ring
    this.snFlash = createGlowSprite('#bae6fd', 4.5, 0.0, '#ffffff');
    this.snGroup.add(this.snFlash);
    this.snRingMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.snRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 48), this.snRingMat);
    this.snRing.rotation.x = -Math.PI / 2;
    this.snGroup.add(this.snRing);
    if (this.snKnots.length > 0) {
      this.snGroup.position.copy(this.snKnots[0].pos);
    }
    this.group.add(this.snGroup);

    // 3. Dark dust lanes lying IN the galactic plane
    if (!isIrregular && !isM87) {
      const dustTex = TextureFactory.getDustTexture(19);
      const laneCount = isCenA ? 24 : 36;
      for (let i = 0; i < laneCount; i++) {
        const r = isCenA ? 8 + rand() * 24 : 7.5 + rand() * (diskExtent - 14);
        const arm = arms[i % arms.length];
        const ang = isCenA
          ? (i / laneCount) * Math.PI * 2
          : arm.offset + (isM31 ? 0.32 : 0.24) * Math.pow(r, 0.76) - 0.12;
        const mat = new THREE.MeshBasicMaterial({
          map: dustTex,
          transparent: true,
          opacity: isCenA ? 0.56 : 0.34,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const s = 5.5 + rand() * 7.5;
        const lane = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.42), mat);
        lane.position.set(
          Math.cos(ang) * r,
          isCenA ? Math.sin(ang * 2) * 0.9 : (rand() - 0.5) * 0.45,
          Math.sin(ang) * r
        );
        lane.rotation.x = -Math.PI / 2 + (rand() - 0.5) * 0.1;
        lane.rotation.z = -ang + 0.28;
        this.dustGroup.add(lane);
      }
      this.group.add(this.dustGroup);
    }

    // 4. Globular clusters in halo + Andromeda's M32 & M110 + Omega Centauri / Mayall II / M87 swarm
    const haloCount = isM87 ? 56 : isM31 ? 28 : 20;
    for (let i = 0; i < haloCount; i++) {
      const r = 18 + rand() * (diskExtent * 0.72);
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const sp = createGlowSprite('#fef3c7', (isM87 ? 1.5 : 1.2) + rand() * 1.3, isM87 ? 0.45 : 0.35);
      sp.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) * (isM87 ? 0.92 : 0.85),
        r * Math.sin(phi) * Math.sin(theta)
      );
      this.haloGroup.add(sp);
    }
    if (isM31) {
      const m32Glow = createGlowSprite('#fde68a', 6.5, 0.55, '#ffffff');
      m32Glow.position.copy(M32_REL_POS);
      this.haloGroup.add(m32Glow);
      const m110Glow = createGlowSprite('#e2e8f0', 8.2, 0.42, '#f8fafc');
      m110Glow.position.copy(M110_REL_POS);
      this.haloGroup.add(m110Glow);
    }

    if (isMW) {
      // 5-kpc Molecular Gas Ring surrounding the Galactic Bar ends
      const molRing = createOrbitLine(15.6, '#fb923c', 0.24, 180, 0);
      molRing.position.y = 0.08;
      this.haloGroup.add(molRing);

      // Solar Galactocentric baseline vector (Sgr A* -> Sun at 8.178 kpc / 26.67 kly)
      const sunLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.15, 0),
        SOLAR_GALACTIC_POS.clone(),
      ]);
      const sunLine = new THREE.Line(
        sunLineGeo,
        new THREE.LineBasicMaterial({
          color: '#fde047',
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        })
      );
      this.haloGroup.add(sunLine);

      // Polar Sagittarius Dwarf Tidal Stream ribbon arching across Milky Way halo
      const streamPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 48; i++) {
        const ang = (i / 48) * Math.PI * 2;
        const r = 34 + Math.sin(ang * 2) * 4.5;
        streamPts.push(new THREE.Vector3(Math.cos(ang) * r * 0.86, Math.sin(ang) * r * 0.72, Math.sin(ang + 0.5) * r * 0.52));
      }
      const streamCurve = new THREE.CatmullRomCurve3(streamPts, true);
      const streamGeo = new THREE.BufferGeometry().setFromPoints(streamCurve.getPoints(120));
      const streamLine = new THREE.Line(
        streamGeo,
        new THREE.LineBasicMaterial({
          color: '#c084fc',
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.haloGroup.add(streamLine);

      // Gaia-Enceladus retrograde merger stream & GD-1 thin halo stream
      const gePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 32; i++) {
        const ang = -0.35 + (i / 32) * Math.PI * 1.35;
        const r = 24 + Math.cos(ang * 2) * 3.0;
        gePts.push(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang * 1.2) * 13.5, Math.sin(ang) * r * 0.85));
      }
      const geCurve = new THREE.CatmullRomCurve3(gePts, false);
      const geLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(geCurve.getPoints(90)),
        new THREE.LineBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.haloGroup.add(geLine);

      // Central Molecular Zone (CMZ) inner gas ring + Near/Far 3-kpc expanding inner arm arcs
      const cmzRing = createOrbitLine(2.6, '#fb923c', 0.34, 96, 0);
      cmzRing.position.y = 0.06;
      this.nebulaGroup.add(cmzRing);

      [-1, 1].forEach((side) => {
        const arcPts: THREE.Vector3[] = [];
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          const baseA = side > 0 ? barAngle - 0.1 : barAngle + Math.PI - 0.1;
          const a = baseA + t * 1.45;
          const rr = 9.5 + t * 4.0;
          arcPts.push(new THREE.Vector3(Math.cos(a) * rr, 0.08, Math.sin(a) * rr));
        }
        const armLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(arcPts),
          new THREE.LineBasicMaterial({
            color: '#f59e0b',
            transparent: true,
            opacity: 0.3,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        this.haloGroup.add(armLine);
      });

      // Radcliffe Wave (~9,000 ly sinusoidal gas filament) & Local Bubble ring around Solar System
      const radPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 28; i++) {
        const t = (i / 28) * 2 - 1;
        radPts.push(
          new THREE.Vector3(
            18.8 + t * 4.5,
            0.35 + Math.sin(t * Math.PI * 1.5) * 0.65,
            21.6 + t * 2.2
          )
        );
      }
      const radCurve = new THREE.CatmullRomCurve3(radPts, false);
      const radLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(radCurve.getPoints(72)),
        new THREE.LineBasicMaterial({
          color: '#22d3ee',
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.nebulaGroup.add(radLine);

      const localBubble = createOrbitLine(2.1, '#22d3ee', 0.28, 64, 0);
      localBubble.position.copy(SOLAR_GALACTIC_POS);
      this.haloGroup.add(localBubble);

      // Distant Magellanic Cloud & Dwarf Satellite halo wisps (LMC, SMC, Sagittarius dSph, Fornax, Sculptor)
      const lmcWisp = createGlowSprite('#f472b6', 9.2, 0.28, '#e0f2fe');
      lmcWisp.position.set(22, -32, 34);
      this.haloGroup.add(lmcWisp);
      const smcWisp = createGlowSprite('#38bdf8', 5.8, 0.24, '#e0f2fe');
      smcWisp.position.set(14, -36, 42);
      this.haloGroup.add(smcWisp);
      const sgrCore = createGlowSprite('#c084fc', 4.6, 0.34, '#fde68a');
      sgrCore.position.set(-26.5, 17.5, -13.5);
      this.haloGroup.add(sgrCore);
      const fornaxWisp = createGlowSprite('#cbd5e1', 4.2, 0.2, '#f8fafc');
      fornaxWisp.position.set(-34, -26, 28);
      this.haloGroup.add(fornaxWisp);
    }

    // 4b. Toggleable NFW Dark Matter Halo (~952 kly - 1 Mly envelope, ~85-90%+ mass)
    this.buildDarkMatterHalo(diskExtent, rand);

    this.haloGroup.userData.evidence = 'VIS';
    this.dustGroup.userData.evidence = 'VIS';
    this.darkMatterGroup.userData.evidence = 'REC';
    this.darkMatterGroup.userData.evidenceLabel = 'REC · NFW ডার্ক ম্যাটার হ্যালো';
    this.group.add(this.haloGroup);
    this.group.add(this.darkMatterGroup);

    // 5. Central Supermassive Black Hole (Sgr A*, M31-P3, M87* 6.5B M☉, Cen A*, M51, M104)
    const hasFeaturedBH = !isIrregular && !isM33 && !isStarburst;
    if (hasFeaturedBH) {
      const bhScale = isM87 ? 1.75 : isM31 ? 1.35 : 1.0;
      const horizon = new THREE.Mesh(
        new THREE.SphereGeometry(1.15 * bhScale, 48, 48),
        new THREE.MeshBasicMaterial({ color: 0x000000 })
      );
      this.blackHoleGroup.add(horizon);

      const diskGeo = new THREE.RingGeometry(1.3 * bhScale, 3.6 * bhScale, 128, 1);
      const posAttr = diskGeo.attributes.position;
      const uvAttr = diskGeo.attributes.uv;
      const v = new THREE.Vector3();
      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i);
        uvAttr.setXY(i, (v.length() - 1.3 * bhScale) / (2.3 * bhScale), 0.5);
      }
      this.diskMaterial = new THREE.ShaderMaterial({
        vertexShader: DISK_VERTEX,
        fragmentShader: DISK_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uColorHot: { value: new THREE.Color('#fff4cc') },
          uColorCool: { value: new THREE.Color(isM31 ? '#9333ea' : isM87 ? '#f97316' : '#ea580c') },
        },
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const disk = new THREE.Mesh(diskGeo, this.diskMaterial);
      disk.rotation.x = Math.PI / 2 - 0.18;
      this.blackHoleGroup.add(disk);

      this.bhLensMaterial = new THREE.ShaderMaterial({
        vertexShader: BH_LENS_VERTEX,
        fragmentShader: BH_LENS_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uColorHot: { value: new THREE.Color('#fff4cc') },
          uColorCool: { value: new THREE.Color(isM31 ? '#a855f7' : '#f97316') },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.bhLensMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.8 * bhScale, 7.8 * bhScale), this.bhLensMaterial);
      this.bhLensMesh.frustumCulled = false;
      this.blackHoleGroup.add(this.bhLensMesh);

      const photonGlow = createGlowSprite(isM31 ? '#c084fc' : '#fbbf24', 3.4 * bhScale, 0.38, '#fef08a');
      this.blackHoleGroup.add(photonGlow);
      this.group.add(this.blackHoleGroup);
    }

    // 6. Milky Way Solar System orbit & pulsing marker + tap pickTargets for all landmarks
    const pickMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });

    if (isMW) {
      const solarRadius = Math.hypot(SOLAR_GALACTIC_POS.x, SOLAR_GALACTIC_POS.z);
      const solarAngle = Math.atan2(SOLAR_GALACTIC_POS.z, SOLAR_GALACTIC_POS.x);
      this.orbitRing = createOrbitLine(solarRadius, '#fef08a', 0.42, 220, solarAngle);
      this.orbitRing.position.y = 0.2;
      this.group.add(this.orbitRing);

      this.solarBeacon = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.35, 36),
        new THREE.MeshBasicMaterial({
          color: 0xfde047,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.solarBeacon.position.copy(SOLAR_GALACTIC_POS);
      this.solarBeacon.rotation.x = Math.PI / 2;
      this.group.add(this.solarBeacon);

      const solarPick = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 12), pickMat);
      solarPick.position.copy(SOLAR_GALACTIC_POS);
      solarPick.userData = { pickType: 'solar', id: 'solar' };
      this.group.add(solarPick);
      this.pickTargets.push(solarPick);
    }

    if (hasFeaturedBH) {
      const bhId =
        isM31
          ? 'm31_bh'
          : isM87
          ? 'm87_star_bh'
          : isCenA
          ? 'cen_a_bh'
          : isWhirlpool
          ? 'm51_core'
          : isSombrero
          ? 'm104_bh'
          : 'sgr_a';
      const bhPick = new THREE.Mesh(new THREE.SphereGeometry(3.8, 12, 12), pickMat);
      bhPick.position.set(0, 0, 0);
      bhPick.userData = { pickType: 'blackhole', id: bhId, galaxyId };
      this.group.add(bhPick);
      this.pickTargets.push(bhPick);
    }

    // Add pick targets for every cataloged landmark in this galaxy
    landmarks.forEach((lm) => {
      if (lm.id === 'solar_loc' || lm.id === 'sgr_a' || lm.id === 'm87_star_bh' || lm.id === 'cen_a_bh' || lm.id === 'm51_core' || lm.id === 'm104_bh') {
        return;
      }
      const r = lm.category === 'bubble' ? 5.2 : lm.category === 'arm' ? 4.6 : 3.2;
      const pick = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), pickMat);
      pick.position.set(...lm.position);
      pick.userData = { pickType: 'galaxyLandmark', id: lm.id, galaxyId };
      this.group.add(pick);
      this.pickTargets.push(pick);
    });
  }

  /**
   * Build volumetric 3D nebulae, pulsar remnants, and star clusters at cataloged landmark coordinates.
   */
  private buildLandmarkVolumetrics(
    galaxyId: string,
    landmarks: GalaxyLandmark[],
    rand: () => number
  ): void {
    landmarks.forEach((lm, idx) => {
      if (lm.id === 'solar_loc' || lm.id === 'sgr_a' || lm.id === 'fermi_bubbles') return;
      const pos = new THREE.Vector3(...lm.position);

      if (lm.category === 'nebula') {
        // Choose authentic astrophysical color palettes per nebula
        let colA = '#ec4899';
        let colB = '#a855f7';
        let colC = '#fde68a';
        let size = 6.2;

        if (lm.id === 'orion_nebula') {
          colA = '#f472b6';
          colB = '#a855f7';
          colC = '#fbcfe8';
          size = 5.4;
        } else if (lm.id === 'carina_nebula') {
          colA = '#fb923c';
          colB = '#22d3ee';
          colC = '#fef08a';
          size = 7.4;
        } else if (lm.id === 'eagle_nebula') {
          colA = '#f59e0b';
          colB = '#10b981';
          colC = '#fef3c7';
          size = 5.2;
        } else if (lm.id === 'veil_nebula') {
          colA = '#22d3ee';
          colB = '#f43f5e';
          colC = '#bae6fd';
          size = 5.8;
        } else if (lm.id === 'lagoon_nebula') {
          colA = '#fb7185';
          colB = '#f472b6';
          colC = '#fde68a';
          size = 5.4;
        } else if (lm.id === 'trifid_nebula') {
          colA = '#f472b6';
          colB = '#38bdf8';
          colC = '#fde047';
          size = 4.6;
        } else if (lm.id === 'rosette_nebula') {
          colA = '#fb7185';
          colB = '#ec4899';
          colC = '#fef08a';
          size = 5.2;
        } else if (lm.id === 'cmz_sgr_b2') {
          colA = '#f59e0b';
          colB = '#fb923c';
          colC = '#fef08a';
          size = 4.8;
        } else if (lm.id === 'radcliffe_wave') {
          colA = '#22d3ee';
          colB = '#38bdf8';
          colC = '#e0f2fe';
          size = 4.6;
        } else if (lm.id === 'cassiopeia_a') {
          colA = '#fb7185';
          colB = '#22d3ee';
          colC = '#fde68a';
          size = 4.8;
        } else if (lm.id === 'boomerang_nebula') {
          colA = '#06b6d4';
          colB = '#67e8f9';
          colC = '#f0f9ff';
          size = 3.6;
        } else if (lm.id === 'ring_nebula_m57') {
          colA = '#22d3ee';
          colB = '#f59e0b';
          colC = '#f8fafc';
          size = 3.4;
        } else if (lm.id === 'lmc_tarantula' || lm.id === 'm33_ngc604') {
          colA = '#f472b6';
          colB = '#38bdf8';
          colC = '#fffbeb';
          size = 8.4;
        }

        // Special dark dust patch for Coalsack Dark Nebula
        if (lm.id === 'coalsack_nebula') {
          const dustMat = new THREE.MeshBasicMaterial({
            map: TextureFactory.getDustTexture(31),
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const patch = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.4), dustMat);
          patch.position.copy(pos);
          patch.rotation.x = -Math.PI / 2 + 0.14;
          patch.rotation.z = 0.6;
          this.dustGroup.add(patch);
          return;
        }

        // Crossed 3D volumetric planes backed by pre-baked RGBA DataTextures (zero per-pixel fbm3 overhead)
        const nebTex = getPrebakedNebulaDataTexture(lm.id, colA, colB, colC, idx * 3.1 + rand() * 0.2);
        const angles: Array<[number, number, number]> = [
          [-Math.PI / 2, 0, idx * 0.7],
          [-Math.PI / 2 + 0.55, 0.4, idx * 1.1],
          [0.35, idx * 0.9, 0.25],
        ];
        angles.forEach(([rx, ry, rz], layerIdx) => {
          const s = size * (1 - layerIdx * 0.14);
          const nebMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(s, s),
            new THREE.MeshBasicMaterial({
              map: nebTex,
              transparent: true,
              opacity: 0.65 - layerIdx * 0.1,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              side: THREE.DoubleSide,
            })
          );
          nebMesh.position.copy(pos);
          nebMesh.rotation.set(rx, ry, rz);
          this.nebulaGroup.add(nebMesh);
        });

        const coreGlow = createGlowSprite(colC, size * 0.75, 0.58, '#ffffff');
        coreGlow.position.copy(pos);
        this.nebulaGroup.add(coreGlow);

        // Veil Nebula or Cassiopeia A / Ring Nebula M57 ionized filamentary shock ring
        if (lm.id === 'veil_nebula' || lm.id === 'cassiopeia_a' || lm.id === 'ring_nebula_m57') {
          const innerR = lm.id === 'ring_nebula_m57' ? 0.95 : 1.7;
          const outerR = lm.id === 'ring_nebula_m57' ? 1.45 : 2.25;
          const arc = new THREE.Mesh(
            new THREE.RingGeometry(innerR, outerR, 48),
            new THREE.MeshBasicMaterial({
              color: lm.id === 'cassiopeia_a' ? '#fb7185' : '#38bdf8',
              transparent: true,
              opacity: 0.48,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          arc.position.copy(pos);
          arc.rotation.x = -Math.PI / 2 + 0.28;
          this.nebulaGroup.add(arc);
        }
      } else if (lm.category === 'pulsar') {
        // Crab Nebula / Vela Pulsar / SN 1987A filamentary synchrotron shell + pulsar beacon
        const pulsarNebTex = getPrebakedNebulaDataTexture(
          lm.id,
          '#38bdf8',
          '#fb923c',
          '#e0f2fe',
          idx * 4.2 + 1.3
        );
        const nebSize = lm.id === 'lmc_sn1987a' ? 4.8 : 5.6;
        const nebMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(nebSize, nebSize),
          new THREE.MeshBasicMaterial({
            map: pulsarNebTex,
            transparent: true,
            opacity: 0.68,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        nebMesh.position.copy(pos);
        nebMesh.rotation.x = -Math.PI / 2 + 0.3;
        this.nebulaGroup.add(nebMesh);

        const beacon = createGlowSprite('#e0f2fe', 3.4, 0.75, '#ffffff');
        beacon.position.copy(pos);
        this.nebulaGroup.add(beacon);

        // SN 1987A iconic pearl ring or pulsar wind torus
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.2, 1.55, 40),
          new THREE.MeshBasicMaterial({
            color: lm.color,
            transparent: true,
            opacity: 0.48,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        ring.position.copy(pos);
        ring.rotation.x = -Math.PI / 2 + 0.42;
        this.nebulaGroup.add(ring);
      } else if (lm.category === 'cluster') {
        // Dense star cluster burst (Omega Centauri, Pleiades, Mayall II, M87 Globular Halo)
        const isOpen = lm.id === 'pleiades';
        const clusterCol = new THREE.Color(isOpen ? '#93c5fd' : '#fef08a');
        const cData = buildStarData(isOpen ? 48 : 90, () => {
          const r = Math.abs(gaussianRandom(rand)) * (isOpen ? 1.1 : 1.5);
          const th = rand() * Math.PI * 2;
          const ph = Math.acos(2 * rand() - 1);
          return {
            pos: [
              pos.x + r * Math.sin(ph) * Math.cos(th),
              pos.y + r * Math.cos(ph),
              pos.z + r * Math.sin(ph) * Math.sin(th),
            ],
            color: clusterCol.clone().lerp(new THREE.Color('#ffffff'), rand() * 0.5),
            size: isOpen ? 0.65 + rand() * 0.85 : 0.45 + rand() * 0.65,
            seed: rand(),
          };
        });
        const pts = createStarPoints(cData, 1.15);
        this.animatedMaterials.push(pts.material);
        this.haloGroup.add(pts.points);

        const glow = createGlowSprite(lm.color, isOpen ? 4.4 : 3.8, isOpen ? 0.42 : 0.58, '#ffffff');
        glow.position.copy(pos);
        this.haloGroup.add(glow);
      } else if (lm.category === 'blackhole' && galaxyId === 'milkyway') {
        if (lm.id === 'cygnus_x1_mw' || lm.id === 'gaia_bh3') {
          const cygGlow = createGlowSprite(lm.color, lm.id === 'gaia_bh3' ? 3.2 : 3.4, 0.72, '#e0f2fe');
          cygGlow.position.copy(pos);
          this.nebulaGroup.add(cygGlow);
        } else if (lm.id === 's2_star') {
          const s2Glow = createGlowSprite('#fde047', 2.4, 0.75, '#ffffff');
          s2Glow.position.copy(pos);
          this.haloGroup.add(s2Glow);
        }
      } else if (lm.id === 'lmc_n44') {
        const n44Tex = getPrebakedNebulaDataTexture('lmc_n44', '#22d3ee', '#f472b6', '#e0f2fe', 9.7);
        const n44 = new THREE.Mesh(
          new THREE.PlaneGeometry(5.2, 5.2),
          new THREE.MeshBasicMaterial({
            map: n44Tex,
            transparent: true,
            opacity: 0.58,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        n44.position.copy(pos);
        n44.rotation.x = -Math.PI / 2;
        this.nebulaGroup.add(n44);
      }
    });
  }

  /** Toggleable NFW Dark Matter Halo (~952 kly - 1 Mly envelope surrounding the disk). */
  private buildDarkMatterHalo(diskExtent: number, rand: () => number): void {
    const outerR = diskExtent * 1.52;
    const dmData = buildStarData(650, () => {
      // Pseudo-NFW radial density profile concentrated inward yet enveloping outer disk
      const r = outerR * (0.28 + 0.72 * Math.pow(rand(), 1.35));
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      return {
        pos: [
          r * Math.sin(ph) * Math.cos(th),
          r * Math.cos(ph) * 0.92,
          r * Math.sin(ph) * Math.sin(th),
        ],
        color: new THREE.Color('#818cf8').lerp(new THREE.Color('#6366f1'), rand() * 0.7),
        size: 0.55 + rand() * 0.65,
        seed: rand(),
      };
    });
    const dmPts = createStarPoints(dmData, 0.55);
    this.animatedMaterials.push(dmPts.material);
    this.darkMatterGroup.add(dmPts.points);

    const dmShell = new THREE.Mesh(
      new THREE.SphereGeometry(outerR, 32, 24),
      new THREE.MeshBasicMaterial({
        color: '#6366f1',
        transparent: true,
        opacity: 0.038,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        wireframe: true,
      })
    );
    dmShell.scale.set(1.0, 0.92, 1.0);
    this.darkMatterGroup.add(dmShell);
  }

  /** Milky Way Fermi Gamma-ray Bubbles: ultra-soft translucent lobes above & below Sgr A*. */
  private buildFermiBubbles(): void {
    const noiseTex = getFermiNoiseDataTexture();
    const createLobe = (sign: 1 | -1) => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: FERMI_BUBBLE_VERTEX,
        fragmentShader: FERMI_BUBBLE_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uIntensity: { value: 1 },
          uColorInner: { value: new THREE.Color('#c026d3') },
          uColorRim: { value: new THREE.Color('#38bdf8') },
          uNoiseMap: { value: noiseTex },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.FrontSide,
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28), mat);
      mesh.scale.set(7.6, 11.4, 7.6);
      mesh.position.set(0, sign * 12.6, 0);
      if (sign < 0) mesh.rotation.x = Math.PI;
      mesh.frustumCulled = false;
      this.animatedMaterials.push(mat);
      this.fermiGroup.add(mesh);

      // Outer eROSITA X-ray plasma envelope around the Fermi Gamma-Ray Bubbles
      const xMat = new THREE.ShaderMaterial({
        vertexShader: FERMI_BUBBLE_VERTEX,
        fragmentShader: FERMI_BUBBLE_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uIntensity: { value: 0.45 },
          uColorInner: { value: new THREE.Color('#0284c7') },
          uColorRim: { value: new THREE.Color('#67e8f9') },
          uNoiseMap: { value: noiseTex },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.FrontSide,
      });
      const xShell = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), xMat);
      xShell.scale.set(11.6, 16.8, 11.6);
      xShell.position.set(0, sign * 16.5, 0);
      if (sign < 0) xShell.rotation.x = Math.PI;
      xShell.frustumCulled = false;
      this.animatedMaterials.push(xMat);
      this.fermiGroup.add(xShell);
    };
    createLobe(1);
    createLobe(-1);
  }

  /** Relativistic jet beam + synchrotron knots (M87, Centaurus A, M82) with soft outer tip fade. */
  private buildRelativisticJet(
    targetVec: THREE.Vector3,
    length: number,
    colorA: string,
    colorB: string,
    bipolar: boolean
  ): void {
    const dir = targetVec.clone().normalize();
    const dirs = bipolar ? [dir, dir.clone().negate()] : [dir];

    dirs.forEach((d) => {
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      const beamGeo = new THREE.CylinderGeometry(2.2, 0.35, length, 24, 1, true);
      beamGeo.translate(0, length / 2, 0);

      const beamMat = new THREE.ShaderMaterial({
        vertexShader: JET_BEAM_VERTEX,
        fragmentShader: JET_BEAM_FRAGMENT,
        uniforms: {
          uColor: { value: new THREE.Color(colorA) },
          uBaseOpacity: { value: 0.32 },
          uOpacity: { value: 1 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.quaternion.copy(quat);
      this.jetGroup.add(beam);

      const coreGeo = new THREE.CylinderGeometry(0.65, 0.14, length * 0.92, 16, 1, true);
      coreGeo.translate(0, length * 0.46, 0);
      const coreBeam = new THREE.Mesh(
        coreGeo,
        new THREE.ShaderMaterial({
          vertexShader: JET_BEAM_VERTEX,
          fragmentShader: JET_BEAM_FRAGMENT,
          uniforms: {
            uColor: { value: new THREE.Color(colorB) },
            uBaseOpacity: { value: 0.55 },
            uOpacity: { value: 1 },
          },
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      coreBeam.quaternion.copy(quat);
      this.jetGroup.add(coreBeam);

      // Bright synchrotron knots along the jet (e.g. HST-1)
      [0.24, 0.48, 0.72].forEach((t, k) => {
        const knot = createGlowSprite(k % 2 === 0 ? colorB : colorA, 4.0 - k * 0.6, 0.5, '#ffffff');
        knot.position.copy(d).multiplyScalar(length * t);
        this.jetGroup.add(knot);
      });
    });
  }

  public getSupernovaWorldPosition(): THREE.Vector3 {
    return this.snGroup.position.clone();
  }

  public update(dt: number, state: AppState): void {
    if (!this.visible) return;
    if (state.isPlaying) {
      this.group.rotation.y -= dt * 0.06 * Math.min(state.rotationSpeed, 6);
      if (this.solarBeacon) {
        const pulse = 1 + Math.sin(state.elapsedTime * 3.0) * 0.16;
        this.solarBeacon.scale.set(pulse, pulse, 1);
      }

      // Live expanding Supernova burst cycle
      this.snTimer += dt;
      if (this.snTimer >= this.snCycleSeconds && this.snKnots.length > 0) {
        this.snTimer = 0;
        this.snActiveIdx = (this.snActiveIdx + 5) % this.snKnots.length;
        this.snGroup.position.copy(this.snKnots[this.snActiveIdx].pos);
      }
      const phase = this.snTimer / this.snCycleSeconds;
      if (this.snFlash && this.snRing && this.snRingMat) {
        const flashIntensity = phase < 0.18 ? phase / 0.18 : Math.max(0, 1 - (phase - 0.18) / 0.55);
        const s = 1.6 + flashIntensity * 4.8;
        this.snFlash.scale.set(s, s, 1);
        (this.snFlash.material as THREE.SpriteMaterial).opacity = flashIntensity * 0.95;

        const ringR = 0.6 + phase * 5.2;
        this.snRing.scale.setScalar(ringR);
        this.snRingMat.opacity = Math.max(0, (1 - phase) * 0.72);
      }
    }

    const ptScale =
      0.16 * window.innerHeight * Math.min(window.devicePixelRatio || 1, 2) * densityPointScale(state.density);
    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = state.elapsedTime;
      this.starMaterial.uniforms.uScale.value = ptScale;
      this.starMaterial.uniforms.uBrightness.value = densityBrightness(state.density);
    }
    if (this.lifecycleMat) {
      this.lifecycleMat.uniforms.uTime.value = state.elapsedTime;
      this.lifecycleMat.uniforms.uScale.value = ptScale;
      this.lifecycleMat.uniforms.uBrightness.value = densityBrightness(state.density) * 1.45;
    }

    for (const mat of this.animatedMaterials) {
      if (mat.uniforms.uTime) mat.uniforms.uTime.value = state.elapsedTime;
      if (mat.uniforms.uScale) mat.uniforms.uScale.value = ptScale;
      if (mat.uniforms.uBrightness) mat.uniforms.uBrightness.value = densityBrightness(state.density);
    }

    if (this.diskMaterial) {
      this.diskMaterial.uniforms.uTime.value = state.elapsedTime;
    }
    if (this.bhLensMesh && this.bhLensMaterial) {
      this.bhLensMaterial.uniforms.uTime.value = state.elapsedTime;
      this.bhLensMesh.quaternion
        .copy(this.group.quaternion)
        .invert()
        .multiply(this.camera.quaternion);
    }

    if (this.starPoints) this.starPoints.visible = state.layers.stars;
    if (this.diskMesh) this.diskMesh.visible = state.layers.stars;
    this.lifecycleGroup.visible = state.layers.stars;
    this.snGroup.visible = state.layers.nebulae;
    this.nebulaGroup.visible = state.layers.nebulae;
    this.fermiGroup.visible = state.layers.nebulae || state.layers.halo;
    this.jetGroup.visible = state.layers.nebulae || state.layers.halo;
    this.dustGroup.visible = state.layers.dustLanes;
    this.haloGroup.visible = state.layers.halo;
    this.darkMatterGroup.visible = state.layers.darkMatter;
    if (this.orbitRing) this.orbitRing.visible = state.layers.orbits;
  }

  public dispose(): void {
    disposeObject(this.group);
    this.group.clear();
  }
}
