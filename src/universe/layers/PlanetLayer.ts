/**
 * Scale 5 & 6: Planet Close-Up & Surface Inspection Layer.
 * High-resolution procedural/NASA planetary spheres backed by pre-baked RGBA
 * DataTextures for fast, crisp surfaces, cloud layers, and ring gaps:
 * - Earth: polar aurora borealis/australis curtains, orbital ISS spacecraft in LEO,
 *   pre-baked trade-wind & cyclone cloud DataTexture, city lights, and Moon.
 * - Jupiter: 4 Galilean moons (Io sulfur volcanism + glowing lava hot spots,
 *   Europa fractured icy sheen + water plumes, Ganymede grooved terrain, Callisto craters).
 * - Saturn: pre-baked Cassini Division & Encke Gap ring DataTexture, Enceladus
 *   tiger-stripe icy sheen + south-polar plumes, Titan dense amber tholin haze,
 *   Rhea, and two-tone Iapetus.
 * - Uranus: 98° tilted ring system + Miranda, Titania, Oberon.
 * - Neptune: retrograde Triton with cantaloupe terrain & pink nitrogen polar frost.
 * - Pluto–Charon: mutual barycentric binary dance, Tombaugh Regio heart, thin blue haze.
 * - Exoplanets & Dwarfs: 55 Cancri e molten magma cracks & lava sea, Ceres Occator
 *   salt deposits, Haumea triaxial ellipsoid + ring, 51 Pegasi b hot-Jupiter glow.
 */
import * as THREE from 'three';
import { AppState, SceneLayer, PlanetData } from '../../core/types';
import { TextureFactory } from '../../render/TextureFactory';
import { RealTextures } from '../../render/RealTextures';
import {
  createAtmosphere,
  createRingMesh,
  createGlowSprite,
  disposeObject,
  enablePlanetSurfaceEffects,
  updatePlanetCloudShadowMap,
  enableCloudNightFade,
} from '../helpers';
import {
  ROTATION_PERIOD_DAYS,
  PLANET_MOONS,
  MoonData,
  SIM_DAYS_PER_SECOND,
} from '../../data/cosmicData';
import { EXTRA_PLANET_MOONS, EXTRA_ROTATION_PERIOD_DAYS } from '../../data/starSystemsCatalog';
import { createFbm2D, mulberry32, clamp, smoothstep } from '../../utils/math';

const TWO_PI = Math.PI * 2;

const AURORA_VERTEX = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const AURORA_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

void main() {
  float ang = vUv.x * 6.2831853;
  float h = vUv.y;
  float vertFade = sin(h * 3.14159265);
  float curtain1 = 0.5 + 0.5 * sin(ang * 7.0 + uTime * 1.15 + sin(ang * 3.0 - uTime * 0.6) * 1.4);
  float curtain2 = 0.5 + 0.5 * sin(ang * 13.0 - uTime * 1.65);
  float rays = pow(curtain1 * 0.65 + curtain2 * 0.35, 2.2);

  vec3 emerald = vec3(0.18, 0.95, 0.62);
  vec3 cyan = vec3(0.22, 0.82, 0.98);
  vec3 violet = vec3(0.72, 0.36, 0.96);
  vec3 col = mix(emerald, cyan, smoothstep(0.2, 0.65, h));
  col = mix(col, violet, smoothstep(0.62, 0.98, h));

  float alpha = vertFade * rays * 0.68 * uOpacity;
  gl_FragColor = vec4(col * 1.35, alpha);
}
`;

interface ActiveMoon {
  pivot: THREE.Group;
  data: MoonData;
}

interface CustomTextureSet {
  map: THREE.DataTexture;
  bumpMap?: THREE.DataTexture;
  emissiveMap?: THREE.DataTexture;
}

const customTextureCache = new Map<string, CustomTextureSet>();
const cloudDataTexCache = new Map<string, THREE.DataTexture>();
const ringDataTexCache = new Map<string, THREE.DataTexture>();

function makeDataTex(buf: Uint8Array<ArrayBuffer>, w: number, h: number, srgb: boolean): THREE.DataTexture {
  const tex = new THREE.DataTexture(buf, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Pre-baked 1024x16 RGBA8 DataTexture for Saturn's Cassini Division + Encke Gap or Uranus rings. */
function getPrebakedPlanetRingDataTexture(kind: 'saturn' | 'uranus' | 'haumea'): THREE.DataTexture {
  const cached = ringDataTexCache.get(kind);
  if (cached) return cached;

  const w = 1024;
  const h = 16;
  const buf = new Uint8Array(w * h * 4);
  const fbm = createFbm2D(kind === 'saturn' ? 707 : kind === 'uranus' ? 1307 : 1907, 4, 2.0, 0.5);

  for (let x = 0; x < w; x++) {
    const t = x / w;
    let alpha = 0;
    let cr = 220;
    let cg = 205;
    let cb = 175;

    if (kind === 'saturn') {
      const cRing = smoothstep(0.03, 0.08, t) * smoothstep(0.26, 0.22, t) * 0.36;
      const bRing = smoothstep(0.22, 0.27, t) * smoothstep(0.59, 0.55, t) * 0.94;
      const aRing = smoothstep(0.635, 0.665, t) * smoothstep(0.93, 0.89, t) * 0.74;
      const fRing = Math.exp(-Math.pow((t - 0.955) / 0.011, 2)) * 0.45;
      const cassiniGap = 1.0 - smoothstep(0.575, 0.59, t) * smoothstep(0.652, 0.638, t) * 0.97;
      const enckeGap = 1.0 - smoothstep(0.825, 0.832, t) * smoothstep(0.85, 0.843, t) * 0.88;
      const ripple = 0.78 + 0.22 * Math.sin(t * 145 + fbm(t * 34, 0.5) * 6.0);
      alpha = clamp((cRing + bRing + aRing + fRing) * cassiniGap * enckeGap * ripple, 0, 1);
      const warm = 0.76 + 0.24 * fbm(t * 24, 1.2);
      cr = Math.round(clamp(238 * warm, 0, 255));
      cg = Math.round(clamp(216 * warm, 0, 255));
      cb = Math.round(clamp(174 * warm, 0, 255));
    } else if (kind === 'uranus') {
      // Narrow discrete icy ringlets (6,5,4, alpha, beta, eta, gamma, delta, epsilon)
      const ringlets =
        Math.exp(-Math.pow((t - 0.18) / 0.018, 2)) * 0.45 +
        Math.exp(-Math.pow((t - 0.36) / 0.022, 2)) * 0.52 +
        Math.exp(-Math.pow((t - 0.54) / 0.02, 2)) * 0.58 +
        Math.exp(-Math.pow((t - 0.78) / 0.032, 2)) * 0.88;
      alpha = clamp(ringlets * (0.7 + 0.3 * fbm(t * 20, 0.5)), 0, 1);
      cr = 155;
      cg = 212;
      cb = 246;
    } else {
      // Haumea crisp narrow icy ring
      alpha = clamp(Math.exp(-Math.pow((t - 0.5) / 0.14, 2)) * 0.72, 0, 1);
      cr = 224;
      cg = 242;
      cb = 254;
    }

    const ca = Math.round(alpha * 255);
    for (let y = 0; y < h; y++) {
      const idx = (y * w + x) * 4;
      buf[idx] = cr;
      buf[idx + 1] = cg;
      buf[idx + 2] = cb;
      buf[idx + 3] = ca;
    }
  }

  const tex = new THREE.DataTexture(buf, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  ringDataTexCache.set(kind, tex);
  return tex;
}

/** Pre-baked 512x256 RGBA8 DataTexture cloud deck with trade-wind cyclones & wisps. */
function getPrebakedCloudDataTexture(id: string, coverage = 0.82): THREE.DataTexture {
  const key = `clouds_${id}`;
  const hit = cloudDataTexCache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 256;
  const buf = new Uint8Array(w * h * 4);
  const seed = id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 53);
  const fbmA = createFbm2D(seed + 555, 5, 2.08, 0.52);
  const fbmB = createFbm2D(seed + 777, 4, 2.15, 0.5);
  const isWarm = id === 'proxima_b';

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = (0.5 - v) * 2;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;
      const swirl = fbmB(u * 4.5, v * 2.6);
      const zonal = Math.sin(lat * 6.0 + swirl * 2.5) * 0.14;
      const n = fbmA(u * 6.0 + swirl * 1.4, v * 3.2 + zonal);
      const nFine = fbmB(u * 13.0, v * 7.5);
      const a = clamp(smoothstep(0.47, 0.78, n * 0.76 + nFine * 0.24) * coverage, 0, 1);

      buf[idx] = isWarm ? 255 : 248;
      buf[idx + 1] = isWarm ? 236 : 252;
      buf[idx + 2] = isWarm ? 232 : 255;
      buf[idx + 3] = Math.round(a * 255);
    }
  }
  const tex = makeDataTex(buf, w, h, true);
  cloudDataTexCache.set(key, tex);
  return tex;
}

/** Pre-baked 512x256 RGBA8 DataTexture surface/emissive maps for moons, dwarfs & lava worlds. */
function getCustomSurfaceTextures(id: string): CustomTextureSet | null {
  const cached = customTextureCache.get(id);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const colorBuf = new Uint8Array(w * h * 4);

  if (id === 'io') {
    const fbm = createFbm2D(9101, 5, 2.1, 0.52);
    const rand = mulberry32(9102);
    const emBuf = new Uint8Array(w * h * 4);
    const calderas = Array.from({ length: 18 }, () => ({
      u: rand(),
      v: 0.18 + rand() * 0.64,
      r: 0.014 + rand() * 0.032,
    }));

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = (y * w + x) * 4;
        const n = fbm(u * 6, v * 3);
        const sulfur = smoothstep(0.25, 0.8, n);
        let r = 180 + sulfur * 70;
        let g = 110 + sulfur * 115;
        let b = 28 + smoothstep(0.65, 0.95, n) * 55;
        let er = 0;
        let eg = 0;
        let eb = 0;

        for (const c of calderas) {
          let du = Math.abs(u - c.u);
          if (du > 0.5) du = 1 - du;
          const dv = (v - c.v) * 0.55;
          const d = Math.hypot(du, dv);
          if (d < c.r * 2.1) {
            if (d < c.r * 0.58) {
              const hot = 1 - d / (c.r * 0.58);
              r = 45 + hot * 210;
              g = 28 + hot * 135;
              b = 20 + hot * 35;
              er = 255 * Math.pow(hot, 0.7);
              eg = 140 * Math.pow(hot, 1.2);
              eb = 40 * Math.pow(hot, 2.0);
            } else {
              const ringT = Math.exp(-Math.pow((d - c.r * 1.45) / (c.r * 0.4), 2));
              r = r * (1 - ringT * 0.4) + 185 * ringT * 0.4;
              g = g * (1 - ringT * 0.55) + 52 * ringT * 0.55;
              b = b * (1 - ringT * 0.55) + 18 * ringT * 0.55;
            }
          }
        }
        colorBuf[idx] = Math.round(clamp(r, 0, 255));
        colorBuf[idx + 1] = Math.round(clamp(g, 0, 255));
        colorBuf[idx + 2] = Math.round(clamp(b, 0, 255));
        colorBuf[idx + 3] = 255;

        emBuf[idx] = Math.round(clamp(er, 0, 255));
        emBuf[idx + 1] = Math.round(clamp(eg, 0, 255));
        emBuf[idx + 2] = Math.round(clamp(eb, 0, 255));
        emBuf[idx + 3] = 255;
      }
    }
    const set: CustomTextureSet = {
      map: makeDataTex(colorBuf, w, h, true),
      emissiveMap: makeDataTex(emBuf, w, h, true),
    };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'europa' || id === 'enceladus') {
    const isEnceladus = id === 'enceladus';
    const fbm = createFbm2D(isEnceladus ? 9201 : 9211, 5, 2.0, 0.5);
    const crackFbm = createFbm2D(isEnceladus ? 9208 : 9218, 4, 2.25, 0.52);

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = (y * w + x) * 4;
        const n = fbm(u * 5, v * 3);
        const ridge1 = crackFbm(u * 11, v * 5.5);
        const ridge2 = crackFbm(u * 8 + 14.3, v * 4 + 7.1);
        const lineae = Math.max(
          Math.pow(Math.max(0, 1 - Math.abs(ridge1 - 0.5) * 16), 2),
          Math.pow(Math.max(0, 1 - Math.abs(ridge2 - 0.5) * 14), 2)
        );
        const southStripe = isEnceladus ? smoothstep(0.66, 0.88, v) * lineae : lineae;
        const shade = isEnceladus ? 230 + n * 24 : 205 + n * 42;
        const r = isEnceladus ? shade - southStripe * 145 : shade - southStripe * 58;
        const g = isEnceladus ? shade - southStripe * 36 : shade - southStripe * 124;
        const b = isEnceladus ? shade + southStripe * 22 : shade - southStripe * 145;

        colorBuf[idx] = Math.round(clamp(r, 0, 255));
        colorBuf[idx + 1] = Math.round(clamp(g, 0, 255));
        colorBuf[idx + 2] = Math.round(clamp(b, 0, 255));
        colorBuf[idx + 3] = 255;
      }
    }
    const set: CustomTextureSet = { map: makeDataTex(colorBuf, w, h, true) };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'ganymede' || id === 'callisto' || id === 'rhea' || id === 'iapetus' || id === 'triton' || id === 'titania') {
    const seed = id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 17);
    const fbm = createFbm2D(seed, 5, 2.1, 0.52);
    const fbm2 = createFbm2D(seed + 131, 4, 2.2, 0.5);
    for (let y = 0; y < h; y++) {
      const v = y / h;
      const lat = Math.abs(0.5 - v) * 2;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = (y * w + x) * 4;
        const n = fbm(u * 5.5, v * 3.0);
        const groove = fbm2(u * 14, v * 7);
        let r = 150;
        let g = 144;
        let b = 136;

        if (id === 'ganymede') {
          const light = smoothstep(0.42, 0.65, n);
          const v0 = 96 + light * 92 + (groove - 0.5) * 28;
          r = v0 * 0.98;
          g = v0 * 0.95;
          b = v0 * 0.9;
        } else if (id === 'callisto') {
          const speck = smoothstep(0.76, 0.92, groove) * 90;
          const v0 = 66 + n * 58 + speck;
          r = v0 * 0.96;
          g = v0 * 0.9;
          b = v0 * 0.82;
        } else if (id === 'iapetus') {
          // Famous Yin-Yang dark Cassini Regio leading hemisphere vs bright icy trailing hemisphere
          const darkSide = smoothstep(0.28, 0.55, Math.sin(u * TWO_PI)) * smoothstep(0.85, 0.25, lat);
          const v0 = (195 - darkSide * 142) + (n - 0.5) * 35;
          r = v0 * (darkSide > 0.4 ? 1.05 : 1.0);
          g = v0 * 0.95;
          b = v0 * (darkSide > 0.4 ? 0.85 : 0.98);
        } else if (id === 'triton') {
          // Cantaloupe terrain + pinkish nitrogen frost south polar cap
          const southCap = smoothstep(0.54, 0.84, v);
          const cantaloupe = 128 + n * 58 + Math.sin(groove * 18) * 14;
          r = cantaloupe * (1 - southCap) + 225 * southCap;
          g = cantaloupe * 0.95 * (1 - southCap) + 196 * southCap;
          b = cantaloupe * 0.96 * (1 - southCap) + 202 * southCap;
        } else {
          const v0 = 142 + n * 64 + (groove - 0.5) * 22;
          r = v0;
          g = v0 * 0.97;
          b = v0 * 0.95;
        }

        colorBuf[idx] = Math.round(clamp(r, 0, 255));
        colorBuf[idx + 1] = Math.round(clamp(g, 0, 255));
        colorBuf[idx + 2] = Math.round(clamp(b, 0, 255));
        colorBuf[idx + 3] = 255;
      }
    }
    const set: CustomTextureSet = { map: makeDataTex(colorBuf, w, h, true) };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'titan') {
    const fbm = createFbm2D(9301, 5, 2.1, 0.5);
    for (let y = 0; y < h; y++) {
      const lat = Math.abs(0.5 - y / h) * 2;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const n = fbm((x / w) * 4.5, (y / h) * 2.5);
        const isSea = lat > 0.62 && n < 0.44;
        colorBuf[idx] = Math.round(isSea ? 64 : 185 + n * 48);
        colorBuf[idx + 1] = Math.round(isSea ? 44 : 122 + n * 42);
        colorBuf[idx + 2] = Math.round(isSea ? 26 : 44 + n * 24);
        colorBuf[idx + 3] = 255;
      }
    }
    const set: CustomTextureSet = { map: makeDataTex(colorBuf, w, h, true) };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'cancri55_e') {
    const fbm = createFbm2D(9401, 6, 2.2, 0.52);
    const fbmCracks = createFbm2D(9409, 5, 2.3, 0.54);
    const emBuf = new Uint8Array(w * h * 4);

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = (y * w + x) * 4;
        const rock = fbm(u * 6, v * 3);
        const ridgeRaw = fbmCracks(u * 10 + rock * 1.4, v * 5 + rock * 1.2);
        const fissure = Math.pow(Math.max(0, 1 - Math.abs(ridgeRaw - 0.5) * 10.5), 2.2);
        const distSea = Math.hypot((u - 0.5) * 2.2, (v - 0.5) * 1.8);
        const magmaSea = smoothstep(0.72, 0.18, distSea) * (0.55 + 0.45 * rock);
        const glow = clamp(Math.max(fissure, magmaSea), 0, 1);

        const base = 24 + rock * 36;
        colorBuf[idx] = Math.round(clamp(base + glow * 225, 0, 255));
        colorBuf[idx + 1] = Math.round(clamp(base * 0.85 + glow * 135, 0, 255));
        colorBuf[idx + 2] = Math.round(clamp(base * 0.8 + glow * 32, 0, 255));
        colorBuf[idx + 3] = 255;

        emBuf[idx] = Math.round(glow * 255);
        emBuf[idx + 1] = Math.round(Math.pow(glow, 1.4) * 175);
        emBuf[idx + 2] = Math.round(Math.pow(glow, 2.4) * 75);
        emBuf[idx + 3] = 255;
      }
    }
    const set: CustomTextureSet = {
      map: makeDataTex(colorBuf, w, h, true),
      emissiveMap: makeDataTex(emBuf, w, h, true),
    };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'pluto') {
    const fbm = createFbm2D(9501, 5, 2.1, 0.5);
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = (y * w + x) * 4;
        const n = fbm(u * 5, v * 3);
        const macula = smoothstep(0.28, 0.04, Math.abs(v - 0.56)) * smoothstep(0.35, 0.72, n);
        const hx = (u - 0.52) * 5.4;
        const hy = (0.48 - v) * 4.2;
        const heart = Math.pow(hx * hx + hy * hy - 0.38, 3) - hx * hx * hy * hy * hy;
        if (heart < 0) {
          colorBuf[idx] = 236;
          colorBuf[idx + 1] = 226;
          colorBuf[idx + 2] = 212;
        } else {
          colorBuf[idx] = Math.round(clamp(192 - macula * 96 + (n - 0.5) * 45, 45, 240));
          colorBuf[idx + 1] = Math.round(clamp(162 - macula * 92 + (n - 0.5) * 40, 32, 225));
          colorBuf[idx + 2] = Math.round(clamp(138 - macula * 84 + (n - 0.5) * 35, 28, 205));
        }
        colorBuf[idx + 3] = 255;
      }
    }
    const set: CustomTextureSet = { map: makeDataTex(colorBuf, w, h, true) };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'ceres') {
    const fbm = createFbm2D(9601, 5, 2.2, 0.52);
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = (y * w + x) * 4;
        const n = fbm(u * 6, v * 3);
        const dOcc = Math.hypot((u - 0.42) * 2.0, (v - 0.44));
        const salt = smoothstep(0.045, 0.008, dOcc);
        const base = 88 + n * 58;
        colorBuf[idx] = Math.round(clamp(base + salt * 160, 0, 255));
        colorBuf[idx + 1] = Math.round(clamp(base - 2 + salt * 160, 0, 255));
        colorBuf[idx + 2] = Math.round(clamp(base - 4 + salt * 162, 0, 255));
        colorBuf[idx + 3] = 255;
      }
    }
    const set: CustomTextureSet = { map: makeDataTex(colorBuf, w, h, true) };
    customTextureCache.set(id, set);
    return set;
  }

  return null;
}

/**
 * Satellite system at close-up with rich moon-specific astrophysics and orbit rings.
 */
function buildMoonSystem(
  R: number,
  tiltGroup: THREE.Group,
  hostGroup: THREE.Group,
  moons: MoonData[],
  isPlutoBinary = false
): ActiveMoon[] {
  const active: ActiveMoon[] = [];
  moons.forEach((m) => {
    const orbitParent = m.equatorial ? tiltGroup : hostGroup;
    const pivot = new THREE.Group();
    orbitParent.add(pivot);
    pivot.rotation.z = m.inclination ?? 0;

    const orbitDist = isPlutoBinary && m.id === 'charon' ? R * 2.52 : R * m.distanceVR;
    // Subtle moon orbital path ring
    const track = new THREE.Mesh(
      new THREE.RingGeometry(orbitDist - 0.025, orbitDist + 0.025, 96),
      new THREE.MeshBasicMaterial({
        color: m.color ?? '#94a3b8',
        transparent: true,
        opacity: isPlutoBinary ? 0.34 : 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    track.rotation.x = Math.PI / 2;
    track.rotation.z = m.inclination ?? 0;
    orbitParent.add(track);

    const custom = getCustomSurfaceTextures(m.id);
    const moonTex = TextureFactory.getPlanetTextures('moon', 512, 256);
    const isIcy = m.id === 'europa' || m.id === 'enceladus';
    const isIo = m.id === 'io';
    const isTitan = m.id === 'titan';

    const moonMat = new THREE.MeshStandardMaterial({
      map: custom?.map ?? moonTex.map,
      bumpMap: custom ? null : (moonTex.bumpMap ?? null),
      bumpScale: isIcy ? 0.015 : 0.06,
      roughness: isIcy ? 0.16 : isTitan ? 0.85 : 0.92,
      metalness: isIcy ? 0.08 : 0.02,
      color: custom ? '#ffffff' : (m.color ?? '#c8c4bc'),
      emissive: isIo ? new THREE.Color('#ff5500') : new THREE.Color('#000000'),
      emissiveMap: custom?.emissiveMap ?? null,
      emissiveIntensity: isIo ? 1.55 : 0,
    });
    const moonR = R * m.radiusRatio;
    const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(moonR, 48, 48), moonMat);
    if (m.id === 'phobos' || m.id === 'deimos') {
      moonMesh.scale.set(1.24, 0.94, 0.84);
    }
    moonMesh.position.set(orbitDist, 0, 0);
    pivot.add(moonMesh);

    if (isIo) {
      const plume1 = createGlowSprite('#fb923c', moonR * 1.45, 0.45, '#fef08a');
      plume1.position.set(moonMesh.position.x, moonR * 0.95, 0);
      pivot.add(plume1);
      const plume2 = createGlowSprite('#f97316', moonR * 1.15, 0.38, '#fff7ed');
      plume2.position.set(moonMesh.position.x + moonR * 0.72, -moonR * 0.45, moonR * 0.55);
      pivot.add(plume2);
    }

    if (m.id === 'europa') {
      const iceRim = createAtmosphere(moonR * 1.06, '#e0f2fe', 0.48, 3.8);
      iceRim.mesh.position.copy(moonMesh.position);
      pivot.add(iceRim.mesh);

      const plume = createGlowSprite('#bae6fd', moonR * 1.55, 0.36, '#ffffff');
      plume.position.set(moonMesh.position.x, -moonR * 1.05, 0);
      pivot.add(plume);
    }

    if (m.id === 'enceladus') {
      const iceRim = createAtmosphere(moonR * 1.06, '#bae6fd', 0.55, 3.6);
      iceRim.mesh.position.copy(moonMesh.position);
      pivot.add(iceRim.mesh);

      const plumeCone = new THREE.Mesh(
        new THREE.ConeGeometry(moonR * 0.85, moonR * 2.1, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#e0f2fe',
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      plumeCone.position.set(moonMesh.position.x, -moonR * 1.75, 0);
      pivot.add(plumeCone);

      const plumeMist = createGlowSprite('#e0f2fe', moonR * 2.4, 0.46, '#ffffff');
      plumeMist.position.set(moonMesh.position.x, -moonR * 1.25, 0);
      pivot.add(plumeMist);
    }

    if (isTitan) {
      const hazeVeil = new THREE.Mesh(
        new THREE.SphereGeometry(moonR * 1.06, 40, 40),
        new THREE.MeshStandardMaterial({
          color: '#d97706',
          transparent: true,
          opacity: 0.58,
          roughness: 0.82,
          depthWrite: false,
        })
      );
      hazeVeil.position.copy(moonMesh.position);
      pivot.add(hazeVeil);

      const innerAmber = createAtmosphere(moonR * 1.14, '#f59e0b', 1.15, 2.2);
      innerAmber.mesh.position.copy(moonMesh.position);
      pivot.add(innerAmber.mesh);

      const outerAmber = createAtmosphere(moonR * 1.26, '#d97706', 0.65, 3.6);
      outerAmber.mesh.position.copy(moonMesh.position);
      pivot.add(outerAmber.mesh);
    }

    active.push({ pivot, data: m });
  });
  return active;
}

export class PlanetLayer implements SceneLayer {
  public group: THREE.Group = new THREE.Group();
  public visible = false;

  public activePlanet: PlanetData | null = null;
  private planetMesh: THREE.Mesh | null = null;
  private cloudsMesh: THREE.Mesh | null = null;
  private moons: ActiveMoon[] = [];
  private auroraMaterials: THREE.ShaderMaterial[] = [];
  private issPivot: THREE.Group | null = null;
  private baryPivot: THREE.Group | null = null;
  private magmaGlowSprite: THREE.Sprite | null = null;

  constructor() {}

  public setPlanet(planet: PlanetData): void {
    this.activePlanet = planet;
    this.build();
  }

  public build(): void {
    disposeObject(this.group);
    this.group.clear();
    this.planetMesh = null;
    this.cloudsMesh = null;
    this.moons = [];
    this.auroraMaterials = [];
    this.issPivot = null;
    this.baryPivot = null;
    this.magmaGlowSprite = null;

    if (!this.activePlanet) return;
    const p = this.activePlanet;
    const R = 3.2;
    const isPlutoBinary = p.id === 'pluto';

    // Shared barycenter frame for Pluto–Charon binary dance
    const worldRoot = new THREE.Group();
    this.group.add(worldRoot);
    if (isPlutoBinary) {
      this.baryPivot = new THREE.Group();
      worldRoot.add(this.baryPivot);

      // Pluto barycentric wobble ring & barycenter marker at origin
      const baryTrack = new THREE.Mesh(
        new THREE.RingGeometry(R * 0.27, R * 0.30, 64),
        new THREE.MeshBasicMaterial({
          color: '#93c5fd',
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      baryTrack.rotation.x = Math.PI / 2;
      worldRoot.add(baryTrack);

      const baryCross = createGlowSprite('#fde047', 0.55, 0.65, '#ffffff');
      worldRoot.add(baryCross);
    }

    const planetAnchor = new THREE.Group();
    if (isPlutoBinary && this.baryPivot) {
      planetAnchor.position.set(-R * 0.285, 0, 0);
      this.baryPivot.add(planetAnchor);
    } else {
      worldRoot.add(planetAnchor);
    }

    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = p.tilt || 0;
    planetAnchor.add(tiltGroup);

    // 1. Planet sphere (pre-baked DataTextures for dwarfs/55 Cnc e, procedural/NASA for major planets)
    const custom = getCustomSurfaceTextures(p.id);
    const tex = TextureFactory.getPlanetTextures(p.textureType, 1536, 768);
    const isGasOrIce =
      p.textureType === 'jupiter' ||
      p.textureType === 'saturn' ||
      p.textureType === 'uranus' ||
      p.textureType === 'neptune' ||
      p.textureType === 'venus';
    const isLava = p.visualStyle === 'lava' || p.id === 'cancri55_e';
    const isHotJupiter = p.id === 'pegasi51_b';
    const isIcyDwarf = p.visualStyle === 'dwarf-icy';

    const mat = new THREE.MeshStandardMaterial({
      map: custom?.map ?? tex.map,
      bumpMap: isGasOrIce || custom ? null : (tex.bumpMap ?? null),
      bumpScale: isGasOrIce || custom ? 0 : 0.015,
      roughnessMap: custom ? null : (tex.roughnessMap ?? null),
      roughness: isIcyDwarf ? 0.36 : isGasOrIce ? 0.72 : 0.86,
      metalness: isIcyDwarf ? 0.06 : 0.02,
      emissive: isLava
        ? new THREE.Color('#ff6b1a')
        : isHotJupiter
        ? new THREE.Color('#9a3412')
        : tex.nightMap
        ? new THREE.Color('#ffd97d')
        : new THREE.Color('#000000'),
      emissiveMap: custom?.emissiveMap ?? tex.nightMap ?? null,
      emissiveIntensity: isLava ? 1.75 : isHotJupiter ? 0.38 : tex.nightMap ? 0.75 : 0,
    });
    this.planetMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 128), mat);
    if (p.id === 'haumea') {
      this.planetMesh.scale.set(1.38, 0.84, 1.05);
    }
    tiltGroup.add(this.planetMesh);

    if (!p.isDwarf && p.id === p.textureType) {
      RealTextures.applyToMaterial(p.textureType, mat);
    }

    // 2. Clouds layer — backed by pre-baked RGBA8 DataTexture (+ real Earth cloud upgrade)
    let cloudMapForShadow: THREE.Texture | null = null;
    if (p.hasClouds) {
      const cloudTex = getPrebakedCloudDataTexture(p.id, p.id === 'earth' ? 0.84 : 0.72);
      cloudMapForShadow = cloudTex;
      const cMat = new THREE.MeshStandardMaterial({
        map: cloudTex,
        transparent: true,
        opacity: p.id === 'earth' ? 0.88 : 0.64,
        roughness: 0.92,
        depthWrite: false,
      });
      this.cloudsMesh = new THREE.Mesh(new THREE.SphereGeometry(R * 1.018, 128, 128), cMat);
      tiltGroup.add(this.cloudsMesh);
      enableCloudNightFade(cMat, this.cloudsMesh);
      if (p.textureType === 'earth') {
        RealTextures.applyClouds('earth', cMat, (realCloudTex) => {
          updatePlanetCloudShadowMap(mat, realCloudTex);
        });
      }
    }

    enablePlanetSurfaceEffects(mat, this.planetMesh, {
      nightLights: !isLava && !!tex.nightMap,
      cloudMap: cloudMapForShadow,
      cloudMesh: this.cloudsMesh,
      cloudRadiusRatio: 1.018,
      microDetail: !isGasOrIce && !isLava,
    });

    if (isLava) {
      this.magmaGlowSprite = createGlowSprite('#f97316', R * 2.55, 0.32, '#fef08a');
      planetAnchor.add(this.magmaGlowSprite);
    }

    // 3. Atmosphere Fresnel rim (dual-shell, attached to planetAnchor so it tracks Pluto wobble too)
    if (p.atmosphereColor) {
      const innerAtmo = createAtmosphere(
        R * 1.05,
        p.atmosphereColor,
        p.id === 'earth' ? 0.95 : isLava ? 0.9 : 0.65,
        3.2
      );
      planetAnchor.add(innerAtmo.mesh);

      const outerAtmo = createAtmosphere(
        R * 1.12,
        p.atmosphereColor,
        p.id === 'earth' ? 0.45 : isLava ? 0.45 : 0.25,
        5.0
      );
      planetAnchor.add(outerAtmo.mesh);
    }

    // 3b. Earth: Polar Auroral Ovals (Aurora Borealis & Australis) + Orbital ISS in LEO
    if (p.id === 'earth') {
      [1, -1].forEach((poleSign, idx) => {
        const auroraGeo = new THREE.CylinderGeometry(R * 0.35, R * 0.4, R * 0.13, 64, 1, true);
        const auroraMat = new THREE.ShaderMaterial({
          vertexShader: AURORA_VERTEX,
          fragmentShader: AURORA_FRAGMENT,
          uniforms: {
            uTime: { value: idx * 3.1 },
            uOpacity: { value: 1.0 },
          },
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
        auroraMesh.position.y = poleSign * R * 1.015;
        if (poleSign < 0) auroraMesh.rotation.x = Math.PI;
        this.auroraMaterials.push(auroraMat);
        tiltGroup.add(auroraMesh);
      });

      const issOrbitGroup = new THREE.Group();
      issOrbitGroup.rotation.set(0.9, 0.4, 0.2);
      planetAnchor.add(issOrbitGroup);

      const issTrack = new THREE.Mesh(
        new THREE.RingGeometry(R * 1.245, R * 1.255, 96),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      issTrack.rotation.x = Math.PI / 2;
      issOrbitGroup.add(issTrack);

      this.issPivot = new THREE.Group();
      issOrbitGroup.add(this.issPivot);

      const issStation = new THREE.Group();
      issStation.position.set(R * 1.25, 0, 0);
      this.issPivot.add(issStation);

      const truss = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.7, roughness: 0.3 })
      );
      truss.rotation.z = Math.PI / 2;
      issStation.add(truss);

      const solarArrays = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.01, 0.42),
        new THREE.MeshStandardMaterial({
          color: '#f59e0b',
          metalness: 0.6,
          roughness: 0.25,
          emissive: '#92400e',
          emissiveIntensity: 0.25,
        })
      );
      issStation.add(solarArrays);

      const issBeacon = createGlowSprite('#38bdf8', 0.45, 0.85, '#ffffff');
      issStation.add(issBeacon);
    }

    // 4. Satellite system (with pre-baked moon DataTextures, orbit tracks, and Pluto-Charon barycenter)
    const moons = PLANET_MOONS[p.id] ?? EXTRA_PLANET_MOONS[p.id] ?? [];
    if (isPlutoBinary && this.baryPivot) {
      // Charon orbits opposite Pluto around the shared barycenter
      this.moons = buildMoonSystem(R, this.baryPivot, worldRoot, moons, true);
    } else {
      this.moons = buildMoonSystem(R, tiltGroup, planetAnchor, moons, false);
    }
    if (p.id === 'earth' && this.moons.length > 0) {
      const moonMesh = this.moons[0].pivot.children[0] as THREE.Mesh;
      RealTextures.applyToMaterial('moon', moonMesh.material as THREE.MeshStandardMaterial);
    }

    // 5. Rings (HD) — pre-baked Cassini Division / Uranus / Haumea DataTexture
    if (p.hasRings || p.hasThinRing) {
      const kind = p.hasRings ? 'saturn' : p.id === 'haumea' ? 'haumea' : 'uranus';
      const inner = p.hasRings ? R * 1.35 : p.id === 'haumea' ? R * 1.65 : R * 1.45;
      const outer = p.hasRings ? R * 2.55 : p.id === 'haumea' ? R * 1.88 : R * 1.85;
      const ring = createRingMesh(
        inner,
        outer,
        p.hasRings ? '#f5e6c4' : p.id === 'haumea' ? '#e0f2fe' : '#93c5fd',
        R,
        getPrebakedPlanetRingDataTexture(kind)
      );
      ring.mesh.rotation.x = Math.PI / 2;
      tiltGroup.add(ring.mesh);
      if (kind !== 'haumea') {
        RealTextures.applyToRingMaterial(kind, ring.material);
      }
    }
  }

  public update(dt: number, state: AppState): void {
    if (!this.visible || !this.activePlanet) return;

    this.auroraMaterials.forEach((mat) => {
      mat.uniforms.uTime.value = state.elapsedTime;
    });
    if (this.magmaGlowSprite) {
      const s = 3.2 * (2.45 + Math.sin(state.elapsedTime * 2.4) * 0.12);
      this.magmaGlowSprite.scale.set(s, s, 1);
    }

    if (state.isPlaying && state.rotationSpeed > 0) {
      const dtDays = dt * state.rotationSpeed * SIM_DAYS_PER_SECOND;
      const rotDays =
        this.activePlanet.rotationPeriodDays ??
        ROTATION_PERIOD_DAYS[this.activePlanet.id] ??
        EXTRA_ROTATION_PERIOD_DAYS[this.activePlanet.id] ??
        1;
      const spinRate = TWO_PI / rotDays;
      if (this.planetMesh) {
        this.planetMesh.rotation.y += dtDays * spinRate;
      }
      if (this.cloudsMesh) {
        this.cloudsMesh.rotation.y += dtDays * spinRate * 1.12;
      }
      if (this.issPivot) {
        this.issPivot.rotation.y += dt * 0.85 * Math.min(state.rotationSpeed, 5);
      }
      if (this.baryPivot) {
        // Mutual Pluto–Charon dance around barycenter every 6.387 days (Charon keeps static phase inside baryPivot)
        this.baryPivot.rotation.y += dtDays * (TWO_PI / 6.38723);
      } else {
        this.moons.forEach((m) => {
          const rate = TWO_PI / m.data.periodDays;
          m.pivot.rotation.y += dtDays * (m.data.retrograde ? -rate : rate);
        });
      }
    }
  }

  public dispose(): void {
    disposeObject(this.group);
    this.group.clear();
  }
}
