/**
 * Scale 5 & 6: Planet Close-Up & Surface Inspection Layer.
 * High-resolution procedural/NASA planetary spheres with custom astrophysics
 * enhancements:
 * - Earth: polar aurora borealis/australis curtains, orbital ISS spacecraft in LEO,
 *   city lights, cloud shadows, and tidally-locked Moon.
 * - Jupiter moons: Io sulfur volcanism + glowing lava hot spots; Europa fractured
 *   icy sheen + water-vapor plumes.
 * - Saturn moons: Enceladus tiger-stripe icy sheen + south-polar cryovolcanic plumes;
 *   Titan dense multi-shell golden-amber tholin haze.
 * - Exoplanets & Dwarfs: 55 Cancri e glowing molten magma cracks & lava ocean,
 *   Pluto Tombaugh Regio heart + haze, Ceres Occator salt spots, Haumea triaxial
 *   ellipsoid + ring, 51 Pegasi b hot-Jupiter thermal glow.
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
  map: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

const customTextureCache = new Map<string, CustomTextureSet>();

function getCustomSurfaceTextures(id: string): CustomTextureSet | null {
  const cached = customTextureCache.get(id);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cctx = colorCanvas.getContext('2d')!;

  const makeTex = (canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };

  if (id === 'io') {
    const fbm = createFbm2D(9101, 5, 2.1, 0.52);
    const rand = mulberry32(9102);
    const img = cctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const n = fbm((x / w) * 6, (y / h) * 3);
        const sulfur = smoothstep(0.25, 0.8, n);
        d[idx] = Math.round(180 + sulfur * 70);
        d[idx + 1] = Math.round(110 + sulfur * 115);
        d[idx + 2] = Math.round(28 + smoothstep(0.65, 0.95, n) * 55);
        d[idx + 3] = 255;
      }
    }
    cctx.putImageData(img, 0, 0);

    const emCanvas = document.createElement('canvas');
    emCanvas.width = w;
    emCanvas.height = h;
    const ectx = emCanvas.getContext('2d')!;
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    // Volcanic calderas (Pele-style red sulfur rings + glowing molten vents)
    for (let i = 0; i < 18; i++) {
      const cx = rand() * w;
      const cy = h * (0.2 + rand() * 0.6);
      const r = 4 + rand() * 14;
      cctx.strokeStyle = 'rgba(180, 52, 18, 0.55)';
      cctx.lineWidth = 3;
      cctx.beginPath();
      cctx.arc(cx, cy, r * 1.9, 0, TWO_PI);
      cctx.stroke();

      cctx.fillStyle = '#1f1612';
      cctx.beginPath();
      cctx.arc(cx, cy, r * 0.55, 0, TWO_PI);
      cctx.fill();

      const g = ectx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.85);
      g.addColorStop(0, '#fff7cc');
      g.addColorStop(0.35, '#ff6b1a');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ectx.fillStyle = g;
      ectx.beginPath();
      ectx.arc(cx, cy, r * 0.85, 0, TWO_PI);
      ectx.fill();
    }

    const set: CustomTextureSet = {
      map: makeTex(colorCanvas, true),
      emissiveMap: makeTex(emCanvas, true),
    };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'europa' || id === 'enceladus') {
    const isEnceladus = id === 'enceladus';
    const fbm = createFbm2D(isEnceladus ? 9201 : 9211, 5, 2.0, 0.5);
    const rand = mulberry32(isEnceladus ? 9202 : 9212);
    const img = cctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const n = fbm((x / w) * 5, (y / h) * 3);
        const shade = isEnceladus ? 228 + n * 26 : 202 + n * 44;
        d[idx] = Math.round(clamp(shade - (isEnceladus ? 4 : 0), 0, 255));
        d[idx + 1] = Math.round(clamp(shade, 0, 255));
        d[idx + 2] = Math.round(clamp(shade + (isEnceladus ? 12 : -4), 0, 255));
        d[idx + 3] = 255;
      }
    }
    cctx.putImageData(img, 0, 0);

    // Reddish-brown tectonic lineae on Europa, blue-cyan tiger stripes on Enceladus
    const lineCount = isEnceladus ? 18 : 34;
    for (let i = 0; i < lineCount; i++) {
      const y0 = isEnceladus ? h * (0.68 + rand() * 0.28) : rand() * h;
      const x0 = rand() * w;
      const x1 = x0 + (rand() - 0.5) * w * 0.65;
      const y1 = y0 + (rand() - 0.5) * h * (isEnceladus ? 0.16 : 0.45);
      cctx.strokeStyle = isEnceladus
        ? `rgba(56, 189, 248, ${0.42 + rand() * 0.35})`
        : `rgba(154, 78, 42, ${0.32 + rand() * 0.32})`;
      cctx.lineWidth = isEnceladus ? 1.6 : 1.1;
      cctx.beginPath();
      cctx.moveTo(x0, y0);
      cctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 + (rand() - 0.5) * 28, x1, y1);
      cctx.stroke();
    }

    const set: CustomTextureSet = { map: makeTex(colorCanvas, true) };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'titan') {
    const fbm = createFbm2D(9301, 5, 2.1, 0.5);
    const img = cctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const lat = Math.abs(0.5 - y / h) * 2;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const n = fbm((x / w) * 4.5, (y / h) * 2.5);
        // Dark polar hydrocarbon lakes (Kraken Mare) + golden-brown equatorial dunes
        const isSea = lat > 0.62 && n < 0.44;
        d[idx] = Math.round(isSea ? 64 : 185 + n * 48);
        d[idx + 1] = Math.round(isSea ? 44 : 122 + n * 42);
        d[idx + 2] = Math.round(isSea ? 26 : 44 + n * 24);
        d[idx + 3] = 255;
      }
    }
    cctx.putImageData(img, 0, 0);
    const set: CustomTextureSet = { map: makeTex(colorCanvas, true) };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'cancri55_e') {
    const fbm = createFbm2D(9401, 6, 2.2, 0.52);
    const fbmCracks = createFbm2D(9409, 5, 2.3, 0.54);
    const img = cctx.createImageData(w, h);
    const d = img.data;

    const emCanvas = document.createElement('canvas');
    emCanvas.width = w;
    emCanvas.height = h;
    const ectx = emCanvas.getContext('2d')!;
    const eimg = ectx.createImageData(w, h);
    const ed = eimg.data;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const v = y / h;
        const idx = (y * w + x) * 4;
        const rock = fbm(u * 6, v * 3);
        const ridgeRaw = fbmCracks(u * 10 + rock * 1.4, v * 5 + rock * 1.2);
        // Sharp glowing magma fissures where ridgeRaw crosses 0.5
        const fissure = Math.pow(Math.max(0, 1 - Math.abs(ridgeRaw - 0.5) * 10.5), 2.2);
        // Substellar magma sea region centered around u ~ 0.5, v ~ 0.5
        const distSea = Math.hypot((u - 0.5) * 2.2, (v - 0.5) * 1.8);
        const magmaSea = smoothstep(0.72, 0.18, distSea) * (0.55 + 0.45 * rock);
        const glow = clamp(Math.max(fissure, magmaSea), 0, 1);

        // Basaltic crust
        const base = 24 + rock * 36;
        d[idx] = Math.round(clamp(base + glow * 225, 0, 255));
        d[idx + 1] = Math.round(clamp(base * 0.85 + glow * 135, 0, 255));
        d[idx + 2] = Math.round(clamp(base * 0.8 + glow * 32, 0, 255));
        d[idx + 3] = 255;

        // Emissive magma map
        ed[idx] = Math.round(glow * 255);
        ed[idx + 1] = Math.round(Math.pow(glow, 1.4) * 175);
        ed[idx + 2] = Math.round(Math.pow(glow, 2.4) * 75);
        ed[idx + 3] = 255;
      }
    }
    cctx.putImageData(img, 0, 0);
    ectx.putImageData(eimg, 0, 0);
    const set: CustomTextureSet = {
      map: makeTex(colorCanvas, true),
      emissiveMap: makeTex(emCanvas, true),
    };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'pluto') {
    const fbm = createFbm2D(9501, 5, 2.1, 0.5);
    const img = cctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const v = y / h;
        const idx = (y * w + x) * 4;
        const n = fbm(u * 5, v * 3);
        // Dark equatorial tholin band (Cthulhu Macula)
        const macula = smoothstep(0.28, 0.04, Math.abs(v - 0.56)) * smoothstep(0.35, 0.72, n);
        // Bright heart-shaped Tombaugh Regio
        const hx = (u - 0.52) * 5.4;
        const hy = (0.48 - v) * 4.2;
        const heart = Math.pow(hx * hx + hy * hy - 0.38, 3) - hx * hx * hy * hy * hy;
        const isHeart = heart < 0 ? 1 : 0;

        if (isHeart) {
          d[idx] = 236;
          d[idx + 1] = 226;
          d[idx + 2] = 212;
        } else {
          d[idx] = Math.round(clamp(192 - macula * 96 + (n - 0.5) * 45, 45, 240));
          d[idx + 1] = Math.round(clamp(162 - macula * 92 + (n - 0.5) * 40, 32, 225));
          d[idx + 2] = Math.round(clamp(138 - macula * 84 + (n - 0.5) * 35, 28, 205));
        }
        d[idx + 3] = 255;
      }
    }
    cctx.putImageData(img, 0, 0);
    const set: CustomTextureSet = { map: makeTex(colorCanvas, true) };
    customTextureCache.set(id, set);
    return set;
  }

  if (id === 'ceres') {
    const fbm = createFbm2D(9601, 5, 2.2, 0.52);
    const img = cctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const n = fbm((x / w) * 6, (y / h) * 3);
        const v = Math.round(88 + n * 58);
        d[idx] = v;
        d[idx + 1] = v - 2;
        d[idx + 2] = v - 4;
        d[idx + 3] = 255;
      }
    }
    cctx.putImageData(img, 0, 0);
    // Occator Crater bright sodium carbonate salt deposits
    const saltG = cctx.createRadialGradient(w * 0.42, h * 0.44, 0, w * 0.42, h * 0.44, 11);
    saltG.addColorStop(0, '#ffffff');
    saltG.addColorStop(0.5, '#e2e8f0');
    saltG.addColorStop(1, 'rgba(226,232,240,0)');
    cctx.fillStyle = saltG;
    cctx.beginPath();
    cctx.arc(w * 0.42, h * 0.44, 11, 0, TWO_PI);
    cctx.fill();

    const set: CustomTextureSet = { map: makeTex(colorCanvas, true) };
    customTextureCache.set(id, set);
    return set;
  }

  return null;
}

/**
 * Satellite system at close-up with rich moon-specific astrophysics:
 * Io volcanic hot spots, Europa icy sheen & plume, Enceladus tiger-stripe plume,
 * Titan dense orange-amber tholin haze, and Pluto's binary partner Charon.
 */
function buildMoonSystem(
  R: number,
  tiltGroup: THREE.Group,
  hostGroup: THREE.Group,
  moons: MoonData[]
): ActiveMoon[] {
  const active: ActiveMoon[] = [];
  moons.forEach((m) => {
    const pivot = new THREE.Group();
    (m.equatorial ? tiltGroup : hostGroup).add(pivot);
    pivot.rotation.z = m.inclination ?? 0;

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
    moonMesh.position.set(R * m.distanceVR, 0, 0);
    pivot.add(moonMesh);

    if (isIo) {
      // Glowing volcanic plume hotspots along Io's limb
      const plume1 = createGlowSprite('#fb923c', moonR * 1.45, 0.45, '#fef08a');
      plume1.position.set(moonMesh.position.x, moonR * 0.95, 0);
      pivot.add(plume1);
      const plume2 = createGlowSprite('#f97316', moonR * 1.15, 0.38, '#fff7ed');
      plume2.position.set(moonMesh.position.x + moonR * 0.72, -moonR * 0.45, moonR * 0.55);
      pivot.add(plume2);
    }

    if (m.id === 'europa') {
      // Europa icy Fresnel sheen + subtle water-vapor plume glow
      const iceRim = createAtmosphere(moonR * 1.06, '#e0f2fe', 0.48, 3.8);
      iceRim.mesh.position.copy(moonMesh.position);
      pivot.add(iceRim.mesh);

      const plume = createGlowSprite('#bae6fd', moonR * 1.55, 0.36, '#ffffff');
      plume.position.set(moonMesh.position.x, -moonR * 1.05, 0);
      pivot.add(plume);
    }

    if (m.id === 'enceladus') {
      // Enceladus bright icy sheen + south-polar cryovolcanic ice-plume jets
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
      // Titan's thick multi-layer golden-amber nitrogen-methane haze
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
    this.magmaGlowSprite = null;

    if (!this.activePlanet) return;
    const p = this.activePlanet;
    const R = 3.2;

    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = p.tilt || 0;
    this.group.add(tiltGroup);

    // 1. Planet sphere (custom maps for special worlds like 55 Cancri e, Pluto, Ceres)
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
      // Haumea rapid rotation triaxial ellipsoid
      this.planetMesh.scale.set(1.38, 0.84, 1.05);
    }
    tiltGroup.add(this.planetMesh);

    if (!p.isDwarf && p.id === p.textureType) {
      RealTextures.applyToMaterial(p.textureType, mat);
    }

    // 2. Clouds layer
    if (p.hasClouds && tex.cloudMap) {
      const cMat = new THREE.MeshStandardMaterial({
        map: tex.cloudMap,
        transparent: true,
        opacity: p.id === 'earth' ? 0.88 : 0.62,
        roughness: 0.92,
        depthWrite: false,
      });
      this.cloudsMesh = new THREE.Mesh(new THREE.SphereGeometry(R * 1.018, 128, 128), cMat);
      tiltGroup.add(this.cloudsMesh);
      enableCloudNightFade(cMat, this.cloudsMesh);
      if (p.textureType === 'earth') {
        RealTextures.applyClouds('earth', cMat, (cloudTex) => {
          updatePlanetCloudShadowMap(mat, cloudTex);
        });
      }
    }

    // Unified surface effects (keep nightLights disabled for lava worlds so magma glows day & night!)
    enablePlanetSurfaceEffects(mat, this.planetMesh, {
      nightLights: !isLava && !!tex.nightMap,
      cloudMap: p.hasClouds ? tex.cloudMap ?? null : null,
      cloudMesh: this.cloudsMesh,
      cloudRadiusRatio: 1.018,
      microDetail: !isGasOrIce && !isLava,
    });

    // 2b. 55 Cancri e superheated silicate vapor glow & magma corona
    if (isLava) {
      this.magmaGlowSprite = createGlowSprite('#f97316', R * 2.55, 0.32, '#fef08a');
      this.group.add(this.magmaGlowSprite);
    }

    // 3. Atmosphere Fresnel rim (dual-shell)
    if (p.atmosphereColor) {
      const innerAtmo = createAtmosphere(
        R * 1.05,
        p.atmosphereColor,
        p.id === 'earth' ? 0.95 : isLava ? 0.9 : 0.65,
        3.2
      );
      this.group.add(innerAtmo.mesh);

      const outerAtmo = createAtmosphere(
        R * 1.12,
        p.atmosphereColor,
        p.id === 'earth' ? 0.45 : isLava ? 0.45 : 0.25,
        5.0
      );
      this.group.add(outerAtmo.mesh);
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

      // International Space Station (ISS) on 51.6° inclined LEO orbit
      const issOrbitGroup = new THREE.Group();
      issOrbitGroup.rotation.set(0.9, 0.4, 0.2); // 51.6° inclination
      this.group.add(issOrbitGroup);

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
        new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.6, roughness: 0.25, emissive: '#92400e', emissiveIntensity: 0.25 })
      );
      issStation.add(solarArrays);

      const issBeacon = createGlowSprite('#38bdf8', 0.45, 0.85, '#ffffff');
      issStation.add(issBeacon);
    }

    // 4. Satellite system
    const moons = PLANET_MOONS[p.id] ?? EXTRA_PLANET_MOONS[p.id] ?? [];
    this.moons = buildMoonSystem(R, tiltGroup, this.group, moons);
    if (p.id === 'earth' && this.moons.length > 0) {
      const moonMesh = this.moons[0].pivot.children[0] as THREE.Mesh;
      RealTextures.applyToMaterial('moon', moonMesh.material as THREE.MeshStandardMaterial);
    }

    // 5. Rings (HD) — in the planet's true equatorial plane (tilted frame)
    if (p.hasRings || p.hasThinRing) {
      const inner = p.hasRings ? R * 1.35 : p.id === 'haumea' ? R * 1.65 : R * 1.45;
      const outer = p.hasRings ? R * 2.55 : p.id === 'haumea' ? R * 1.88 : R * 1.85;
      const ring = createRingMesh(
        inner,
        outer,
        p.hasRings ? '#f5e6c4' : p.id === 'haumea' ? '#e0f2fe' : '#93c5fd',
        R,
        TextureFactory.getRingTexture(p.hasRings ? 7 : 13, 1024, 16)
      );
      ring.mesh.rotation.x = Math.PI / 2;
      tiltGroup.add(ring.mesh);
      RealTextures.applyToRingMaterial(p.hasRings ? 'saturn' : 'uranus', ring.material);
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
        // Visually smooth LEO orbit (~16 orbits per day in reality; bounded for smooth viewing)
        this.issPivot.rotation.y += dt * 0.85 * Math.min(state.rotationSpeed, 5);
      }
      this.moons.forEach((m) => {
        const rate = TWO_PI / m.data.periodDays;
        m.pivot.rotation.y += dtDays * (m.data.retrograde ? -rate : rate);
      });
    }
  }

  public dispose(): void {
    disposeObject(this.group);
    this.group.clear();
  }
}
