/**
 * Scale 4: Star Systems Layer (~100 AU).
 * Hosts Solar System (8 planets, 5 dwarf planets on inclined Keplerian orbits,
 * 8 deep-space probes, Asteroid Belt, Kuiper Belt, Oort Cloud, Halley comet),
 * plus Proxima Centauri, TRAPPIST-1, Kepler-186, Sirius A/B (binary + white dwarf),
 * Betelgeuse (red supergiant + mass-loss shell), Vega (oblate star + debris disk),
 * Crab Pulsar (lighthouse beams + synchrotron nebula), Cygnus X-1 (BH binary +
 * Roche-lobe accretion stream + jets), 51 Pegasi, and 55 Cancri.
 */
import * as THREE from 'three';
import { AppState, SceneLayer, PlanetData, ProbeData, StarSystemData } from '../../core/types';
import {
  STAR_SYSTEMS_CATALOG,
  ORBIT_PERIOD_DAYS,
  ORBIT_ECCENTRICITY,
  ROTATION_PERIOD_DAYS,
  SUN_ROTATION_DAYS,
  PLANET_MOONS,
  MoonData,
  SIM_DAYS_PER_SECOND,
} from '../../data/cosmicData';
import {
  EXTRA_STAR_SYSTEMS,
  SOLAR_DWARF_PLANETS,
  SOLAR_PROBES,
  EXTRA_PLANET_MOONS,
  EXTRA_ORBIT_PERIOD_DAYS,
  EXTRA_ORBIT_ECCENTRICITY,
  EXTRA_ROTATION_PERIOD_DAYS,
} from '../../data/starSystemsCatalog';
import {
  SUN_VERTEX,
  SUN_FRAGMENT,
  PROMINENCE_VERTEX,
  PROMINENCE_FRAGMENT,
  DISK_VERTEX,
  DISK_FRAGMENT,
  BH_LENS_VERTEX,
  BH_LENS_FRAGMENT,
} from '../../render/shaders';
import { TextureFactory } from '../../render/TextureFactory';
import { RealTextures } from '../../render/RealTextures';
import {
  solveEccentricAnomaly,
  keplerianOrbitPosition,
  TWO_PI,
} from '../../physics/orbitalMechanics';
import {
  buildStarData,
  createStarPoints,
  createShaderGlow,
  createOrbitLine,
  createRingMesh,
  createAtmosphere,
  createGlowSprite,
  disposeObject,
  enablePlanetSurfaceEffects,
  updatePlanetCloudShadowMap,
  enableCloudNightFade,
} from '../helpers';
import { mulberry32, gaussianRandom, createFbm2D, clamp, smoothstep } from '../../utils/math';

const starSysDataTexCache = new Map<string, THREE.DataTexture>();

/** Soft beam/jet/tail shader: fades smoothly to alpha=0 toward outer tip (no flat circular cap). */
const BEAM_FADE_VERTEX = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vViewNormal;
varying vec3 vViewDir;

void main() {
  vLocalPos = position;
  vViewNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const BEAM_FADE_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uColor;
uniform float uBaseOpacity;
uniform float uOpacity;
uniform float uLength;
varying vec3 vLocalPos;
varying vec3 vViewNormal;
varying vec3 vViewDir;

void main() {
  float t = clamp(length(vLocalPos) / max(0.001, uLength), 0.0, 1.0);
  float baseIn = smoothstep(0.0, 0.08, t);
  float tipFade = pow(smoothstep(1.0, 0.08, t), 1.65);
  float edgeFade = pow(clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0), 1.35);
  float alpha = baseIn * tipFade * edgeFade * uBaseOpacity * uOpacity;
  gl_FragColor = vec4(uColor * (0.95 + 0.65 * (1.0 - t)), alpha);
}
`;

/** Pre-baked 256x256 RGBA8 DataTexture for Crab Pulsar Wind Nebula synchrotron filaments. */
function getPrebakedSynchrotronNebulaDataTexture(): THREE.DataTexture {
  const key = 'crab_synchrotron_256';
  const hit = starSysDataTexCache.get(key);
  if (hit) return hit;

  const size = 256;
  const buf = new Uint8Array(size * size * 4);
  const fbmA = createFbm2D(5105, 5, 2.1, 0.52);
  const fbmB = createFbm2D(5177, 4, 2.2, 0.5);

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
      const warp = fbmB(u * 3.8, v * 3.8);
      const n = fbmA(u * 4.8 + warp * 1.1, v * 4.8 + warp * 0.9);
      const fil = Math.pow(1 - Math.abs(n * 2 - 1), 2.4);
      const radial = smoothstep(1.0, 0.14, r);
      const density = (0.28 * n + 0.72 * fil) * radial;

      // Synchrotron blue-cyan interior + orange-rose outer supernova filaments
      const outerT = smoothstep(0.32, 0.88, r);
      const cr = 56 * (1 - outerT) + 251 * outerT;
      const cg = 189 * (1 - outerT) + 146 * outerT;
      const cb = 248 * (1 - outerT) + 92 * outerT;

      buf[idx] = Math.round(clamp(cr, 0, 255));
      buf[idx + 1] = Math.round(clamp(cg, 0, 255));
      buf[idx + 2] = Math.round(clamp(cb, 0, 255));
      buf[idx + 3] = Math.round(clamp(density * 0.55, 0, 1) * 255);
    }
  }
  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  starSysDataTexCache.set(key, tex);
  return tex;
}

/** Pre-baked 512x512 RGBA8 DataTexture for the Kuiper Belt icy dust torus beyond Neptune. */
function getPrebakedKuiperCloudDataTexture(): THREE.DataTexture {
  const key = 'kuiper_cloud_512';
  const hit = starSysDataTexCache.get(key);
  if (hit) return hit;

  const size = 512;
  const buf = new Uint8Array(size * size * 4);
  const fbm = createFbm2D(8201, 4, 2.05, 0.5);
  for (let y = 0; y < size; y++) {
    const dy = (y / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const dx = (x / size) * 2 - 1;
      const r = Math.hypot(dx, dy);
      const idx = (y * size + x) * 4;
      // Normalized annulus matching 64..86 inside outer radius 88
      const band = smoothstep(0.68, 0.78, r) * smoothstep(0.99, 0.85, r);
      if (band <= 0.001) {
        buf[idx] = buf[idx + 1] = buf[idx + 2] = buf[idx + 3] = 0;
        continue;
      }
      const n = fbm((x / size) * 9, (y / size) * 9);
      const a = band * (0.45 + 0.55 * n) * 0.34;
      buf[idx] = 125;
      buf[idx + 1] = 211;
      buf[idx + 2] = 252;
      buf[idx + 3] = Math.round(clamp(a, 0, 1) * 255);
    }
  }
  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  starSysDataTexCache.set(key, tex);
  return tex;
}

/** Pre-baked 1024x16 RGBA8 DataTexture for Saturn's Cassini Division & Encke Gap rings. */
function getSaturnCassiniRingDataTexture(): THREE.DataTexture {
  const key = 'saturn_cassini_1024';
  const hit = starSysDataTexCache.get(key);
  if (hit) return hit;

  const w = 1024;
  const h = 16;
  const buf = new Uint8Array(w * h * 4);
  const fbm = createFbm2D(707, 4, 2.0, 0.5);

  for (let x = 0; x < w; x++) {
    const t = x / w;
    // C ring (0.04..0.24), B ring (0.24..0.58), Cassini Division (0.58..0.65), A ring (0.65..0.92), Encke Gap (0.83..0.845), F ring (0.95)
    const cRing = smoothstep(0.03, 0.08, t) * smoothstep(0.26, 0.22, t) * 0.38;
    const bRing = smoothstep(0.22, 0.27, t) * smoothstep(0.6, 0.56, t) * 0.92;
    const aRing = smoothstep(0.63, 0.66, t) * smoothstep(0.93, 0.89, t) * 0.72;
    const fRing = Math.exp(-Math.pow((t - 0.955) / 0.012, 2)) * 0.45;
    const cassiniGap = 1.0 - smoothstep(0.575, 0.59, t) * smoothstep(0.655, 0.64, t) * 0.96;
    const enckeGap = 1.0 - smoothstep(0.825, 0.832, t) * smoothstep(0.85, 0.843, t) * 0.85;
    const ripple = 0.78 + 0.22 * Math.sin(t * 140 + fbm(t * 32, 0.5) * 6.0);
    const alpha = clamp((cRing + bRing + aRing + fRing) * cassiniGap * enckeGap * ripple, 0, 1);

    const warmth = 0.75 + 0.25 * fbm(t * 24, 1.2);
    const cr = Math.round(clamp(236 * warmth, 0, 255));
    const cg = Math.round(clamp(216 * warmth, 0, 255));
    const cb = Math.round(clamp(174 * warmth, 0, 255));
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
  starSysDataTexCache.set(key, tex);
  return tex;
}

/** One live satellite: rides its pivot, tidally locked, at its real rate. */
export interface ActiveMoon {
  pivot: THREE.Group;
  data: MoonData;
}

export interface ActivePlanetItem {
  data: PlanetData;
  group: THREE.Group;
  /** Carries the axial tilt so the spin axis stays fixed in inertial space (seasons). */
  tiltGroup: THREE.Group;
  mesh: THREE.Mesh;
  cloudsMesh: THREE.Mesh | null;
  moons: ActiveMoon[];
  orbitMaterial: THREE.ShaderMaterial;
  /** Mean anomaly (advances uniformly — Kepler's second law gives variable orbital speed). */
  angle: number;
  /** Mean motion in rad per simulated day: 2π / real orbital period. */
  angularSpeed: number;
  /** Spin rate in rad per simulated day: 2π / real rotation period (sign: retrograde). */
  spinSpeed: number;
  eccentricity: number;
  /** Quaternion orienting the orbital plane in 3D (for inclined dwarf planets). */
  orbitQuat: THREE.Quaternion;
}

export interface ActiveProbeItem {
  data: ProbeData;
  group: THREE.Group;
  pickMesh: THREE.Mesh;
  beaconSprite: THREE.Sprite;
}

/** One Keplerian asteroid/Kuiper-belt band: drawn as points, rotating at its own real rate. */
interface BeltBand {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  /** Angular velocity in rad per simulated day from Kepler's third law. */
  rate: number;
}

interface ActiveComet {
  planeGroup: THREE.Group;
  bodyGroup: THREE.Group;
  comaGlow: THREE.Sprite;
  ionTail: THREE.Mesh;
  dustTail: THREE.Mesh;
  orbitMaterial: THREE.ShaderMaterial;
  semiMajor: number;
  eccentricity: number;
  meanAnomaly: number;
  angularSpeed: number;
}

interface ActiveCompanion {
  group: THREE.Group;
  mesh: THREE.Mesh;
  coronaMesh: THREE.Mesh | null;
  orbitMaterial: THREE.ShaderMaterial;
  orbitRadius: number;
  eccentricity: number;
  angle: number;
  angularSpeed: number;
}

/** Sun's spin rate: rad per simulated day. */
const SUN_SPIN_RATE = TWO_PI / SUN_ROTATION_DAYS;

function resolveSystem(systemId: string): StarSystemData {
  return STAR_SYSTEMS_CATALOG[systemId] || EXTRA_STAR_SYSTEMS[systemId] || STAR_SYSTEMS_CATALOG.solar;
}

function getAllBodiesForSystem(sys: StarSystemData): PlanetData[] {
  const seen = new Set<string>();
  const combined: PlanetData[] = [];
  const pushUnique = (list?: PlanetData[]) => {
    if (!list) return;
    for (const p of list) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      combined.push(p);
    }
  };
  pushUnique(sys.planets);
  pushUnique(sys.dwarfPlanets ?? (sys.id === 'solar' ? SOLAR_DWARF_PLANETS : undefined));
  return combined;
}

function getAllProbesForSystem(sys: StarSystemData): ProbeData[] {
  return sys.probes ?? (sys.id === 'solar' ? SOLAR_PROBES : []);
}

/**
 * Build one satellite system: each moon rides a pivot so it is tidally
 * locked (same hemisphere planetward), orbits prograde at its real period
 * (retrograde when the catalog says so), and sits in the correct plane.
 */
function buildMoonSystem(
  planetId: string,
  systemId: string,
  planetRadius: number,
  tiltGroup: THREE.Group,
  planetGroup: THREE.Group,
  moons: MoonData[]
): ActiveMoon[] {
  const active: ActiveMoon[] = [];
  moons.forEach((m) => {
    const pivot = new THREE.Group();
    (m.equatorial ? tiltGroup : planetGroup).add(pivot);
    pivot.rotation.z = m.inclination ?? 0;

    const tex = TextureFactory.getPlanetTextures('moon', 256, 128);
    const isIcyMoon = m.id === 'europa' || m.id === 'enceladus';
    const isIo = m.id === 'io';
    const mat = new THREE.MeshStandardMaterial({
      map: tex.map,
      bumpMap: tex.bumpMap ?? null,
      bumpScale: isIcyMoon ? 0.012 : 0.03,
      roughness: isIcyMoon ? 0.25 : 0.92,
      color: m.color ?? '#c8c4bc',
      emissive: isIo ? new THREE.Color('#ea580c') : new THREE.Color('#000000'),
      emissiveIntensity: isIo ? 0.35 : 0,
    });
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(planetRadius * m.radiusRatio, 32, 32),
      mat
    );
    mesh.position.set(planetRadius * m.distanceVR, 0, 0);
    mesh.userData = { pickType: 'planet', planetId, systemId };
    pivot.add(mesh);

    if (m.id === 'titan') {
      const haze = createGlowSprite('#f59e0b', planetRadius * m.radiusRatio * 3.1, 0.45, '#fde68a');
      haze.position.copy(mesh.position);
      pivot.add(haze);
    }

    active.push({ pivot, data: m });
  });
  return active;
}

export class StarSystemLayer implements SceneLayer {
  public group: THREE.Group = new THREE.Group();
  public visible = false;

  public activeSystemId = 'solar';
  public planets: ActivePlanetItem[] = [];
  public probes: ActiveProbeItem[] = [];
  public comets: ActiveComet[] = [];

  private camera: THREE.Camera;
  private starMesh: THREE.Mesh | null = null;
  private starMaterial: THREE.ShaderMaterial | null = null;
  private chromoMesh: THREE.Mesh | null = null;
  private coronaMesh: THREE.Mesh | null = null;
  private coronaMaterial: THREE.ShaderMaterial | null = null;
  private prominenceMesh: THREE.LineSegments | null = null;
  private prominenceMaterial: THREE.ShaderMaterial | null = null;
  private pulsarRotorGroup: THREE.Group | null = null;
  private bhDiskMaterial: THREE.ShaderMaterial | null = null;
  private bhLensMesh: THREE.Mesh | null = null;
  private bhLensMaterial: THREE.ShaderMaterial | null = null;
  private companion: ActiveCompanion | null = null;
  private accretionStreamGroup: THREE.Group | null = null;
  private exoticGroup = new THREE.Group();
  private probesGroup = new THREE.Group();
  private orbitLinesGroup = new THREE.Group();
  private hzMesh: THREE.Mesh | null = null;
  private beltBands: BeltBand[] = [];
  private oortPoints: THREE.Points | null = null;
  private oortMaterial: THREE.ShaderMaterial | null = null;
  private animatedMaterials: THREE.ShaderMaterial[] = [];

  constructor(camera: THREE.Camera) {
    this.camera = camera;
    this.group.add(this.orbitLinesGroup);
    this.build({ systemId: 'solar' });
  }

  public build(options?: { systemId?: string } | Record<string, unknown>): void {
    const systemId =
      options && 'systemId' in options && typeof options.systemId === 'string'
        ? options.systemId
        : 'solar';

    disposeObject(this.group);
    this.group.clear();
    this.orbitLinesGroup.clear();
    this.exoticGroup = new THREE.Group();
    this.probesGroup = new THREE.Group();
    this.planets = [];
    this.probes = [];
    this.hzMesh = null;
    this.beltBands = [];
    this.oortPoints = null;
    this.oortMaterial = null;
    this.comets = [];
    this.companion = null;
    this.pulsarRotorGroup = null;
    this.bhDiskMaterial = null;
    this.bhLensMesh = null;
    this.bhLensMaterial = null;
    this.accretionStreamGroup = null;
    this.animatedMaterials = [];
    this.starMesh = null;
    this.starMaterial = null;
    this.chromoMesh = null;
    this.coronaMesh = null;
    this.coronaMaterial = null;
    this.prominenceMesh = null;
    this.prominenceMaterial = null;
    this.group.add(this.orbitLinesGroup);
    this.group.add(this.exoticGroup);
    this.group.add(this.probesGroup);

    this.activeSystemId = systemId;
    const sys = resolveSystem(systemId);
    const rand = mulberry32(8822 + systemId.length * 91 + systemId.charCodeAt(0) * 17);

    // 1. Primary Host Object (Star / Red Supergiant / Pulsar / Stellar Black Hole)
    const starKind = sys.star.kind ?? 'main-sequence';
    const isBlackHole = starKind === 'black-hole';
    const isPulsar = starKind === 'pulsar';
    const isRedSupergiant = starKind === 'red-supergiant';
    const isBlue =
      sys.star.textureType === 'sun_blue' || starKind === 'blue-supergiant' || starKind === 'white-dwarf';
    const isRed = sys.star.textureType === 'sun_red' || isRedSupergiant || starKind === 'red-dwarf';

    if (isBlackHole) {
      // Stellar-mass black hole (e.g. Cygnus X-1)
      const bhR = sys.star.radius;
      const horizon = new THREE.Mesh(
        new THREE.SphereGeometry(bhR, 48, 48),
        new THREE.MeshBasicMaterial({ color: 0x000000 })
      );
      horizon.userData = { pickType: 'star', systemId, id: `${systemId}_star` };
      this.starMesh = horizon;
      this.group.add(horizon);

      // Accretion disk
      const diskGeo = new THREE.RingGeometry(bhR * 1.25, bhR * 4.4, 128, 1);
      const posAttr = diskGeo.attributes.position;
      const uvAttr = diskGeo.attributes.uv;
      const v = new THREE.Vector3();
      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i);
        uvAttr.setXY(i, (v.length() - bhR * 1.25) / (bhR * 3.15), 0.5);
      }
      this.bhDiskMaterial = new THREE.ShaderMaterial({
        vertexShader: DISK_VERTEX,
        fragmentShader: DISK_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uColorHot: { value: new THREE.Color('#e0f2fe') },
          uColorCool: { value: new THREE.Color('#7c3aed') },
        },
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const disk = new THREE.Mesh(diskGeo, this.bhDiskMaterial);
      disk.rotation.x = Math.PI / 2 - 0.14;
      this.exoticGroup.add(disk);

      // Lensing photon ring
      this.bhLensMaterial = new THREE.ShaderMaterial({
        vertexShader: BH_LENS_VERTEX,
        fragmentShader: BH_LENS_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uColorHot: { value: new THREE.Color('#e0f2fe') },
          uColorCool: { value: new THREE.Color('#a855f7') },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.bhLensMesh = new THREE.Mesh(new THREE.PlaneGeometry(bhR * 7.6, bhR * 7.6), this.bhLensMaterial);
      this.bhLensMesh.frustumCulled = false;
      this.exoticGroup.add(this.bhLensMesh);

      // Relativistic X-ray jets along ±Y with smooth alpha taper at outer tips
      [1, -1].forEach((dir) => {
        const jetLen = 22;
        const jetGeo = new THREE.CylinderGeometry(1.45, 0.16, jetLen, 24, 1, true);
        jetGeo.translate(0, jetLen / 2, 0);
        const jetMat = new THREE.ShaderMaterial({
          vertexShader: BEAM_FADE_VERTEX,
          fragmentShader: BEAM_FADE_FRAGMENT,
          uniforms: {
            uColor: { value: new THREE.Color('#38bdf8') },
            uBaseOpacity: { value: 0.46 },
            uOpacity: { value: 1 },
            uLength: { value: jetLen },
          },
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const jet = new THREE.Mesh(jetGeo, jetMat);
        if (dir < 0) jet.rotation.x = Math.PI;
        this.exoticGroup.add(jet);
      });
    } else {
      const hot = isPulsar ? '#ffffff' : isBlue ? '#f0f9ff' : isRed ? '#fecdd3' : '#fffbeb';
      const mid = isPulsar ? '#38bdf8' : isBlue ? '#38bdf8' : isRed ? '#ef4444' : '#fbbf24';
      const cool = isPulsar ? '#0284c7' : isBlue ? '#1d4ed8' : isRed ? '#7f1d1d' : '#b45309';

      const starGeo = new THREE.SphereGeometry(sys.star.radius, 64, 64);
      this.starMaterial = new THREE.ShaderMaterial({
        vertexShader: SUN_VERTEX,
        fragmentShader: SUN_FRAGMENT,
        transparent: true,
        uniforms: {
          uTime: { value: 0 },
          uHot: { value: new THREE.Color(hot) },
          uMid: { value: new THREE.Color(mid) },
          uCool: { value: new THREE.Color(cool) },
          uScale: { value: isRedSupergiant ? 2.1 : 4.5 },
          uHDR: { value: isPulsar ? 1.55 : 1.2 },
          uOpacity: { value: 1 },
        },
      });
      this.starMesh = new THREE.Mesh(starGeo, this.starMaterial);
      if (systemId === 'vega') {
        // Vega spins rapidly (~12.5h), noticeably oblate at the poles
        this.starMesh.scale.set(1.07, 0.86, 1.07);
      }
      this.starMesh.userData = { pickType: 'star', systemId, id: `${systemId}_star` };
      this.group.add(this.starMesh);

      const chromo = createShaderGlow(mid, sys.star.radius * (isPulsar ? 3.8 : 2.75), 0.78, false, 1.4);
      this.chromoMesh = chromo.mesh;
      this.group.add(this.chromoMesh);

      const corona = createShaderGlow(
        sys.star.glowColor,
        sys.star.radius * (isPulsar ? 6.2 : 4.6),
        isPulsar ? 0.68 : 0.52,
        true,
        3.1
      );
      this.coronaMesh = corona.mesh;
      this.coronaMaterial = corona.material;
      this.group.add(this.coronaMesh);

      // Solar prominences — arching plasma loops above the photosphere
      if (!isPulsar) {
        const prominenceCount = isRedSupergiant ? 30 : 24;
        const segmentsPerArch = 16;
        const promPositions: number[] = [];
        for (let a = 0; a < prominenceCount; a++) {
          const angle = (a / prominenceCount) * Math.PI * 2;
          for (let s = 0; s < segmentsPerArch - 1; s++) {
            const t1 = s / (segmentsPerArch - 1);
            const t2 = (s + 1) / (segmentsPerArch - 1);
            const p1 = t1 <= 0.5 ? t1 * 2 : (1 - t1) * 2;
            const p2 = t2 <= 0.5 ? t2 * 2 : (1 - t2) * 2;
            promPositions.push(angle / (Math.PI * 2), p1, a / prominenceCount);
            promPositions.push(angle / (Math.PI * 2), p2, a / prominenceCount);
          }
        }
        const promGeo = new THREE.BufferGeometry();
        promGeo.setAttribute('position', new THREE.Float32BufferAttribute(promPositions, 3));
        this.prominenceMaterial = new THREE.ShaderMaterial({
          vertexShader: PROMINENCE_VERTEX,
          fragmentShader: PROMINENCE_FRAGMENT,
          uniforms: {
            uTime: { value: 0 },
            uRadius: { value: sys.star.radius },
            uColor: { value: new THREE.Color(isBlue ? '#60a5fa' : '#ff6b35') },
            uOpacity: { value: 1 },
          },
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        this.prominenceMesh = new THREE.LineSegments(promGeo, this.prominenceMaterial);
        this.prominenceMesh.frustumCulled = false;
        this.group.add(this.prominenceMesh);
      }
    }

    // 1b. Pulsar lighthouse beams + synchrotron wind nebula (Crab Pulsar)
    if (isPulsar) {
      this.pulsarRotorGroup = new THREE.Group();
      const beamTilt = new THREE.Group();
      beamTilt.rotation.z = 0.62; // ~35 deg magnetic axis obliquity
      this.pulsarRotorGroup.add(beamTilt);

      [1, -1].forEach((dir) => {
        const beamLen = 38;
        const coneGeo = new THREE.CylinderGeometry(4.6, 0.24, beamLen, 32, 1, true);
        coneGeo.translate(0, beamLen / 2, 0);
        const outerCone = new THREE.Mesh(
          coneGeo,
          new THREE.ShaderMaterial({
            vertexShader: BEAM_FADE_VERTEX,
            fragmentShader: BEAM_FADE_FRAGMENT,
            uniforms: {
              uColor: { value: new THREE.Color('#38bdf8') },
              uBaseOpacity: { value: 0.28 },
              uOpacity: { value: 1 },
              uLength: { value: beamLen },
            },
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        const coreLen = 34;
        const coreGeo = new THREE.CylinderGeometry(1.05, 0.14, coreLen, 20, 1, true);
        coreGeo.translate(0, coreLen / 2, 0);
        const innerBeam = new THREE.Mesh(
          coreGeo,
          new THREE.ShaderMaterial({
            vertexShader: BEAM_FADE_VERTEX,
            fragmentShader: BEAM_FADE_FRAGMENT,
            uniforms: {
              uColor: { value: new THREE.Color('#e0f2fe') },
              uBaseOpacity: { value: 0.62 },
              uOpacity: { value: 1 },
              uLength: { value: coreLen },
            },
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        const holder = new THREE.Group();
        holder.add(outerCone);
        holder.add(innerBeam);
        if (dir < 0) holder.rotation.x = Math.PI;
        beamTilt.add(holder);
      });
      this.exoticGroup.add(this.pulsarRotorGroup);

      // Equatorial synchrotron torus + pre-baked DataTexture Crab Pulsar Wind Nebula
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(9.5, 1.15, 16, 72),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      torus.rotation.x = Math.PI / 2 + 0.16;
      this.exoticGroup.add(torus);

      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(4.8, 7.6, 64),
        new THREE.MeshBasicMaterial({
          color: '#bae6fd',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      innerRing.rotation.x = Math.PI / 2 + 0.16;
      this.exoticGroup.add(innerRing);

      // Smooth pre-baked DataTexture synchrotron nebula planes (no harsh pixel noise)
      const synchTex = getPrebakedSynchrotronNebulaDataTexture();
      [0, 1].forEach((idx) => {
        const nebMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(46, 46),
          new THREE.MeshBasicMaterial({
            map: synchTex,
            transparent: true,
            opacity: idx === 0 ? 0.68 : 0.42,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        nebMesh.rotation.set(-Math.PI / 2 + idx * 0.48, idx * 0.85, 0);
        this.exoticGroup.add(nebMesh);
      });
    }

    // 1c. Companion Star (Sirius B white dwarf / Cygnus X-1 HDE 226868 blue supergiant)
    if (sys.companionStar) {
      const cs = sys.companionStar;
      const orbitR = cs.orbitRadius ?? 22.0;
      const ecc = systemId === 'sirius' ? 0.59 : 0.04;
      const compOrbit = createOrbitLine(orbitR, cs.glowColor, 0.42, 220, 0.7, ecc);
      this.orbitLinesGroup.add(compOrbit);

      const startE = solveEccentricAnomaly(0.7, ecc);
      const startPos = keplerianOrbitPosition(orbitR, ecc, startE);
      const compGroup = new THREE.Group();
      compGroup.position.set(startPos.x, 0, startPos.z);
      this.exoticGroup.add(compGroup);

      const compIsRed = cs.kind === 'red-dwarf' || cs.kind === 'red-supergiant';
      const compHot = cs.kind === 'white-dwarf' ? '#ffffff' : compIsRed ? '#fecdd3' : '#f0f9ff';
      const compMid = cs.kind === 'white-dwarf' ? '#bae6fd' : compIsRed ? '#ef4444' : '#60a5fa';
      const compCool = cs.kind === 'white-dwarf' ? '#38bdf8' : compIsRed ? '#7f1d1d' : '#1d4ed8';
      const compMat = new THREE.ShaderMaterial({
        vertexShader: SUN_VERTEX,
        fragmentShader: SUN_FRAGMENT,
        transparent: true,
        uniforms: {
          uTime: { value: 0 },
          uHot: { value: new THREE.Color(compHot) },
          uMid: { value: new THREE.Color(compMid) },
          uCool: { value: new THREE.Color(compCool) },
          uScale: { value: 4.5 },
          uHDR: { value: cs.kind === 'white-dwarf' ? 1.65 : 1.25 },
          uOpacity: { value: 1 },
        },
      });
      this.animatedMaterials.push(compMat);

      const compMesh = new THREE.Mesh(new THREE.SphereGeometry(cs.radius, 48, 48), compMat);
      if (isBlackHole) {
        // Tidally elongated Roche-lobe supergiant facing the black hole
        compMesh.scale.set(1.18, 0.96, 0.96);
      }
      compMesh.userData = { pickType: 'star', systemId, id: `${systemId}_companion` };
      compGroup.add(compMesh);

      const compCorona = createShaderGlow(cs.glowColor, cs.radius * 4.2, 0.65, true, 5.2);
      this.animatedMaterials.push(compCorona.material);
      compGroup.add(compCorona.mesh);

      this.companion = {
        group: compGroup,
        mesh: compMesh,
        coronaMesh: compCorona.mesh,
        orbitMaterial: compOrbit.material as THREE.ShaderMaterial,
        orbitRadius: orbitR,
        eccentricity: ecc,
        angle: 0.7,
        angularSpeed: TWO_PI / (cs.orbitPeriodDays ?? 100),
      };

      // Roche-lobe mass-transfer plasma stream from blue supergiant into Cygnus X-1 accretion disk
      if (isBlackHole) {
        this.accretionStreamGroup = new THREE.Group();
        const streamPts: Array<{ pos: THREE.Vector3; col: THREE.Color; size: number }> = [];
        const cHot = new THREE.Color('#e0f2fe');
        const cBlue = new THREE.Color('#60a5fa');
        const cViolet = new THREE.Color('#c084fc');
        for (let i = 0; i < 420; i++) {
          const t = i / 420;
          // Arcing from companion (+orbitR, 0, 0) curving into black hole disk (0, 0, 0)
          const r = THREE.MathUtils.lerp(orbitR - cs.radius * 0.7, 3.2, t);
          const curveAng = t * 1.45;
          const spread = (1 - t * 0.5) * 0.85;
          const x = Math.cos(curveAng) * r + gaussianRandom(rand) * spread;
          const z = Math.sin(curveAng) * r + gaussianRandom(rand) * spread;
          const y = gaussianRandom(rand) * spread * 0.45;
          const col = cBlue.clone().lerp(t > 0.5 ? cViolet : cHot, t);
          streamPts.push({ pos: new THREE.Vector3(x, y, z), col, size: 0.35 + rand() * 0.5 });
        }
        const streamData = buildStarData(streamPts.length, (idx) => ({
          pos: [streamPts[idx].pos.x, streamPts[idx].pos.y, streamPts[idx].pos.z],
          color: streamPts[idx].col,
          size: streamPts[idx].size,
          seed: rand(),
        }));
        const sp = createStarPoints(streamData, 1.1);
        this.animatedMaterials.push(sp.material);
        this.accretionStreamGroup.add(sp.points);
        this.exoticGroup.add(this.accretionStreamGroup);
      }
    }

    // 1d. Debris Disk / Betelgeuse Asymmetric Mass-Loss Envelope
    if (sys.debrisDisk) {
      const dd = sys.debrisDisk;
      const isEnvelope = isRedSupergiant;
      const diskCol = new THREE.Color(dd.color);
      const count = isEnvelope ? 1800 : 2400;
      const ddData = buildStarData(count, () => {
        const r = dd.inner + rand() * (dd.outer - dd.inner);
        const a = rand() * Math.PI * 2;
        if (isEnvelope) {
          // Asymmetric clumpy mass-loss arcs around Betelgeuse
          const phi = Math.acos(2 * rand() - 1);
          const asym = 1 + 0.32 * Math.sin(a * 1.5);
          return {
            pos: [
              r * asym * Math.sin(phi) * Math.cos(a),
              r * Math.cos(phi) * 0.85,
              r * asym * Math.sin(phi) * Math.sin(a),
            ],
            color: diskCol.clone().multiplyScalar(0.35 + rand() * 0.45),
            size: 0.42 + rand() * 0.65,
            seed: rand(),
          };
        }
        return {
          pos: [
            Math.cos(a) * r + gaussianRandom(rand) * 0.9,
            gaussianRandom(rand) * 0.8,
            Math.sin(a) * r + gaussianRandom(rand) * 0.9,
          ],
          color: diskCol.clone().multiplyScalar(0.45 + rand() * 0.4),
          size: 0.28 + rand() * 0.45,
          seed: rand(),
        };
      });
      const ddPts = createStarPoints(ddData, 0.72);
      this.group.add(ddPts.points);
      this.beltBands.push({
        points: ddPts.points,
        material: ddPts.material,
        rate: TWO_PI / 18000,
      });

      if (!isEnvelope && !isPulsar) {
        const dustRing = new THREE.Mesh(
          new THREE.RingGeometry(dd.inner, dd.outer, 128),
          new THREE.MeshBasicMaterial({
            color: dd.color,
            transparent: true,
            opacity: 0.14,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        dustRing.rotation.x = Math.PI / 2;
        this.exoticGroup.add(dustRing);
      }
    }

    // 2. Habitable Zone ring
    if (sys.habitableZone) {
      const hzGeo = new THREE.RingGeometry(sys.habitableZone.inner, sys.habitableZone.outer, 128);
      const hzMat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      });
      this.hzMesh = new THREE.Mesh(hzGeo, hzMat);
      this.hzMesh.rotation.x = Math.PI / 2;
      this.orbitLinesGroup.add(this.hzMesh);
    }

    // 3. Asteroid belt, Kuiper belt, Oort Cloud, Halley Comet (Solar System)
    if (systemId === 'solar') {
      const bands = [
        { from: 30.2, to: 31.9, count: 1100, periodDays: 1257 },
        { from: 31.9, to: 33.6, count: 1100, periodDays: 1622 },
        { from: 33.6, to: 35.0, count: 1000, periodDays: 1994 },
      ];
      bands.forEach((band) => {
        const data = buildStarData(band.count, () => {
          const r = band.from + rand() * (band.to - band.from);
          const a = rand() * Math.PI * 2;
          const shade = 0.35 + rand() * 0.3;
          return {
            pos: [
              Math.cos(a) * r + gaussianRandom(rand) * 0.45,
              gaussianRandom(rand) * 0.35,
              Math.sin(a) * r + gaussianRandom(rand) * 0.45,
            ],
            color: new THREE.Color(shade * 0.85, shade * 0.82, shade * 0.78),
            size: 0.22 + rand() * 0.35,
            seed: rand(),
          };
        });
        const { points, material } = createStarPoints(data, 0.6);
        this.group.add(points);
        this.beltBands.push({ points, material, rate: TWO_PI / band.periodDays });
      });

      const kuiperBands = [
        { from: 66.0, to: 74.0, count: 1100, periodDays: 88000 },
        { from: 74.0, to: 82.0, count: 1000, periodDays: 118000 },
      ];
      kuiperBands.forEach((band) => {
        const data = buildStarData(band.count, () => {
          const r = band.from + rand() * (band.to - band.from);
          const a = rand() * Math.PI * 2;
          const shade = 0.45 + rand() * 0.35;
          return {
            pos: [
              Math.cos(a) * r + gaussianRandom(rand) * 0.9,
              gaussianRandom(rand) * 1.1,
              Math.sin(a) * r + gaussianRandom(rand) * 0.9,
            ],
            color: new THREE.Color(shade * 0.68, shade * 0.88, shade),
            size: 0.28 + rand() * 0.44,
            seed: rand(),
          };
        });
        const { points, material } = createStarPoints(data, 0.7);
        this.group.add(points);
        this.beltBands.push({ points, material, rate: TWO_PI / band.periodDays });
      });

      // Pre-baked DataTexture Kuiper Belt icy dust cloud annulus beyond Neptune
      const kuiperCloudMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(176, 176),
        new THREE.MeshBasicMaterial({
          map: getPrebakedKuiperCloudDataTexture(),
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      kuiperCloudMesh.rotation.x = -Math.PI / 2;
      this.exoticGroup.add(kuiperCloudMesh);

      const oortData = buildStarData(1300, () => {
        const r = 104 + rand() * 34;
        const th = rand() * Math.PI * 2;
        const ph = Math.acos(2 * rand() - 1);
        return {
          pos: [
            r * Math.sin(ph) * Math.cos(th),
            r * Math.cos(ph),
            r * Math.sin(ph) * Math.sin(th),
          ],
          color: new THREE.Color('#93c5fd').multiplyScalar(0.35 + rand() * 0.3),
          size: 0.28 + rand() * 0.36,
          seed: rand(),
        };
      });
      const oort = createStarPoints(oortData, 0.55);
      this.oortPoints = oort.points;
      this.oortMaterial = oort.material;
      this.group.add(oort.points);

      // Eccentric Comet (1P/Halley analog)
      const cometSemiMajor = 38.0;
      const cometEcc = 0.78;
      const cometPlane = new THREE.Group();
      cometPlane.rotation.set(0.28, 0.42, -0.18);
      this.group.add(cometPlane);

      const cometOrbitPlane = new THREE.Group();
      cometOrbitPlane.rotation.copy(cometPlane.rotation);
      const cometOrbitLine = createOrbitLine(cometSemiMajor, '#38bdf8', 0.44, 220, 0.5, cometEcc);
      cometOrbitPlane.add(cometOrbitLine);
      this.orbitLinesGroup.add(cometOrbitPlane);

      const cometBody = new THREE.Group();
      cometPlane.add(cometBody);

      const nucleus = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 16, 16),
        new THREE.MeshBasicMaterial({ color: '#f8fafc' })
      );
      cometBody.add(nucleus);

      const cometPick = new THREE.Mesh(
        new THREE.SphereGeometry(1.5, 10, 10),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
      );
      cometPick.userData = { pickType: 'comet', id: 'halley_comet', systemId };
      cometBody.add(cometPick);

      const comaGlow = createGlowSprite('#7dd3fc', 2.6, 0.9, '#ffffff');
      cometBody.add(comaGlow);

      const ionLen = 8.6;
      const ionGeo = new THREE.CylinderGeometry(0.52, 0.08, ionLen, 16, 1, true);
      ionGeo.translate(0, ionLen / 2, 0);
      ionGeo.rotateX(Math.PI / 2);
      const ionTail = new THREE.Mesh(
        ionGeo,
        new THREE.ShaderMaterial({
          vertexShader: BEAM_FADE_VERTEX,
          fragmentShader: BEAM_FADE_FRAGMENT,
          uniforms: {
            uColor: { value: new THREE.Color('#38bdf8') },
            uBaseOpacity: { value: 0.52 },
            uOpacity: { value: 1 },
            uLength: { value: ionLen },
          },
          transparent: true,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      cometBody.add(ionTail);

      const dustLen = 6.2;
      const dustGeo = new THREE.CylinderGeometry(0.86, 0.12, dustLen, 16, 1, true);
      dustGeo.translate(0, dustLen / 2, 0);
      dustGeo.rotateX(Math.PI / 2);
      const dustTail = new THREE.Mesh(
        dustGeo,
        new THREE.ShaderMaterial({
          vertexShader: BEAM_FADE_VERTEX,
          fragmentShader: BEAM_FADE_FRAGMENT,
          uniforms: {
            uColor: { value: new THREE.Color('#fde68a') },
            uBaseOpacity: { value: 0.34 },
            uOpacity: { value: 1 },
            uLength: { value: dustLen },
          },
          transparent: true,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      cometBody.add(dustTail);

      this.comets.push({
        planeGroup: cometPlane,
        bodyGroup: cometBody,
        comaGlow,
        ionTail,
        dustTail,
        orbitMaterial: cometOrbitLine.material as THREE.ShaderMaterial,
        semiMajor: cometSemiMajor,
        eccentricity: cometEcc,
        meanAnomaly: 0.45,
        angularSpeed: TWO_PI / 2800,
      });
    }

    // 4. Planets + Dwarf Planets on true 3D inclined Keplerian orbits
    const allBodies = getAllBodiesForSystem(sys);
    const periods = allBodies.map(
      (p) =>
        p.orbitPeriodDays ??
        ORBIT_PERIOD_DAYS[p.id] ??
        EXTRA_ORBIT_PERIOD_DAYS[p.id] ??
        365.25 * Math.pow(p.orbitRadius / 19.8, 1.5)
    );

    allBodies.forEach((pData, idx) => {
      const isHabitable =
        pData.id === 'earth' ||
        pData.id === 'proxima_b' ||
        pData.id === 't1_e' ||
        pData.id === 'k_f' ||
        pData.id === 'cancri55_f';
      const isDwarf = !!pData.isDwarf;

      const startM = idx * 1.15 + 0.6;
      const ecc =
        pData.eccentricity ??
        ORBIT_ECCENTRICITY[pData.id] ??
        EXTRA_ORBIT_ECCENTRICITY[pData.id] ??
        0;
      const inc = pData.inclination ?? 0;
      const nodeAngle = idx * 1.37;
      const orbitQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(inc, nodeAngle, 0, 'YXZ'));

      const orbitLine = createOrbitLine(
        pData.orbitRadius,
        isHabitable ? '#38bdf8' : isDwarf ? '#c084fc' : '#64748b',
        isHabitable ? 0.55 : isDwarf ? 0.34 : 0.25,
        192,
        startM,
        ecc
      );
      orbitLine.quaternion.copy(orbitQuat);
      this.orbitLinesGroup.add(orbitLine);

      const startE = solveEccentricAnomaly(startM, ecc);
      const start2D = keplerianOrbitPosition(pData.orbitRadius, ecc, startE);
      const startPos = new THREE.Vector3(start2D.x, 0, start2D.z).applyQuaternion(orbitQuat);

      const planetGroup = new THREE.Group();
      planetGroup.position.copy(startPos);
      this.group.add(planetGroup);

      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = pData.tilt || 0;
      planetGroup.add(tiltGroup);

      const tex = TextureFactory.getPlanetTextures(pData.textureType, 1024, 512);
      const isGasOrIce =
        pData.textureType === 'jupiter' ||
        pData.textureType === 'saturn' ||
        pData.textureType === 'uranus' ||
        pData.textureType === 'neptune' ||
        pData.textureType === 'venus';
      const isLava = pData.visualStyle === 'lava' || pData.id === 'cancri55_e';

      const pMat = new THREE.MeshStandardMaterial({
        map: tex.map,
        bumpMap: isGasOrIce ? null : (tex.bumpMap ?? null),
        bumpScale: isGasOrIce ? 0 : 0.008,
        roughnessMap: tex.roughnessMap ?? null,
        roughness: isGasOrIce ? 0.72 : pData.visualStyle === 'dwarf-icy' ? 0.45 : 0.86,
        metalness: 0.02,
        emissive: isLava
          ? new THREE.Color('#ff5500')
          : tex.nightMap
          ? new THREE.Color('#ffe08a')
          : new THREE.Color('#000000'),
        emissiveMap: tex.nightMap ?? null,
        emissiveIntensity: isLava ? 0.85 : tex.nightMap ? 0.65 : 0,
      });

      const pMesh = new THREE.Mesh(new THREE.SphereGeometry(pData.radius, 96, 96), pMat);
      if (pData.id === 'haumea') {
        // Haumea is a rapidly spinning triaxial ellipsoid!
        pMesh.scale.set(1.38, 0.84, 1.05);
      }
      pMesh.userData = { pickType: 'planet', planetId: pData.id, systemId };
      tiltGroup.add(pMesh);
      if (!pData.isDwarf && pData.id === pData.textureType) {
        RealTextures.applyToMaterial(pData.textureType, pMat);
      }

      // Generous invisible tap target for tiny dwarf planets so picking in 3D is effortless
      if (isDwarf) {
        const pickOrb = new THREE.Mesh(
          new THREE.SphereGeometry(Math.max(1.35, pData.radius * 2.4), 12, 12),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
        );
        pickOrb.userData = { pickType: 'planet', planetId: pData.id, systemId };
        tiltGroup.add(pickOrb);
      }

      let cloudsMesh: THREE.Mesh | null = null;
      if (pData.hasClouds && tex.cloudMap) {
        const cMat = new THREE.MeshStandardMaterial({
          map: tex.cloudMap,
          transparent: true,
          opacity: pData.id === 'earth' ? 0.86 : 0.6,
          roughness: 0.9,
          depthWrite: false,
        });
        cloudsMesh = new THREE.Mesh(new THREE.SphereGeometry(pData.radius * 1.022, 96, 96), cMat);
        tiltGroup.add(cloudsMesh);
        enableCloudNightFade(cMat, cloudsMesh);
        if (pData.textureType === 'earth') {
          RealTextures.applyClouds('earth', cMat, (cloudTex) => {
            updatePlanetCloudShadowMap(pMat, cloudTex);
          });
        }
      }

      enablePlanetSurfaceEffects(pMat, pMesh, {
        nightLights: !!tex.nightMap,
        cloudMap: pData.hasClouds ? tex.cloudMap ?? null : null,
        cloudMesh: cloudsMesh,
        cloudRadiusRatio: 1.022,
        microDetail: !isGasOrIce,
      });

      if (pData.atmosphereColor) {
        const atmo = createAtmosphere(
          pData.radius * 1.08,
          pData.atmosphereColor,
          pData.id === 'earth' ? 0.85 : 0.55,
          3.4
        );
        planetGroup.add(atmo.mesh);
      }

      const moonCatalog = PLANET_MOONS[pData.id] ?? EXTRA_PLANET_MOONS[pData.id] ?? [];
      const moons = buildMoonSystem(
        pData.id,
        systemId,
        pData.radius,
        tiltGroup,
        planetGroup,
        moonCatalog
      );
      if (pData.id === 'earth' && moons.length > 0) {
        const moonMesh = moons[0].pivot.children[0] as THREE.Mesh;
        RealTextures.applyToMaterial('moon', moonMesh.material as THREE.MeshStandardMaterial);
      }

      if (pData.hasRings || pData.hasThinRing) {
        const inner = pData.hasRings ? pData.radius * 1.35 : pData.radius * 1.45;
        const outer = pData.hasRings ? pData.radius * 2.55 : pData.radius * 1.85;
        const ring = createRingMesh(
          inner,
          outer,
          pData.hasRings ? '#f5e6c4' : '#93c5fd',
          pData.radius,
          pData.hasRings ? getSaturnCassiniRingDataTexture() : TextureFactory.getRingTexture(13)
        );
        ring.mesh.rotation.x = Math.PI / 2;
        tiltGroup.add(ring.mesh);
        RealTextures.applyToRingMaterial(pData.hasRings ? 'saturn' : 'uranus', ring.material);
      }

      const rotDays =
        pData.rotationPeriodDays ??
        ROTATION_PERIOD_DAYS[pData.id] ??
        EXTRA_ROTATION_PERIOD_DAYS[pData.id] ??
        1;

      this.planets.push({
        data: pData,
        group: planetGroup,
        tiltGroup,
        mesh: pMesh,
        cloudsMesh,
        moons,
        orbitMaterial: orbitLine.material as THREE.ShaderMaterial,
        angle: startM,
        angularSpeed: TWO_PI / periods[idx],
        spinSpeed: TWO_PI / rotDays,
        eccentricity: ecc,
        orbitQuat,
      });
    });

    // 5. Deep-Space Probes & Observatories (Parker, ISS, JWST, Juno, Cassini, New Horizons, Voyager 1/2)
    const probes = getAllProbesForSystem(sys);
    probes.forEach((probe) => {
      const inc = probe.inclination ?? 0;
      const px = Math.cos(probe.angle) * probe.orbitRadius;
      const pz = Math.sin(probe.angle) * probe.orbitRadius;
      const py = Math.sin(inc) * probe.orbitRadius * 0.45;

      const pGroup = new THREE.Group();
      pGroup.position.set(px, py, pz);
      this.probesGroup.add(pGroup);

      // Spacecraft bus + solar wings / dish silhouette
      const bus = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: '#f8fafc' })
      );
      pGroup.add(bus);

      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.04, 0.22),
        new THREE.MeshBasicMaterial({ color: probe.color })
      );
      pGroup.add(wing);

      const beaconSprite = createGlowSprite(probe.color, 2.2, 0.72, '#ffffff');
      pGroup.add(beaconSprite);

      // Subtle trajectory ring
      const trajRing = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.72, 24),
        new THREE.MeshBasicMaterial({
          color: probe.color,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      trajRing.rotation.x = Math.PI / 2;
      pGroup.add(trajRing);

      const pickMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.5, 10, 10),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
      );
      pickMesh.userData = { pickType: 'probe', id: probe.id, systemId };
      pGroup.add(pickMesh);

      this.probes.push({
        data: probe,
        group: pGroup,
        pickMesh,
        beaconSprite,
      });
    });
  }

  public getPickTargets(): THREE.Object3D[] {
    const targets: THREE.Object3D[] = [];
    this.planets.forEach((p) => {
      targets.push(p.mesh);
      // Include dwarf pick spheres if present
      p.tiltGroup.children.forEach((ch) => {
        if (ch !== p.mesh && ch.userData?.pickType === 'planet') {
          targets.push(ch);
        }
      });
      p.moons.forEach((m) => {
        const mesh = m.pivot.children[0];
        if (mesh) targets.push(mesh);
      });
    });
    this.probes.forEach((pr) => targets.push(pr.pickMesh));
    this.comets.forEach((c) => {
      c.bodyGroup.children.forEach((ch) => {
        if (ch.userData?.pickType === 'comet') targets.push(ch);
      });
    });
    if (this.starMesh) targets.push(this.starMesh);
    if (this.companion) targets.push(this.companion.mesh);
    return targets;
  }

  /** Get a planet's current world position (for fly-to anywhere). */
  public getPlanetWorldPosition(planetId: string): THREE.Vector3 | null {
    const item = this.planets.find((p) => p.data.id === planetId);
    if (!item) return null;
    const worldPos = new THREE.Vector3();
    item.group.getWorldPosition(worldPos);
    return worldPos;
  }

  /**
   * Orbital/rotational integration — MUST run every frame, even when the
   * layer is invisible (e.g. while at planet close-up), so the planet you
   * are watching keeps orbiting its star and the tracking camera follows.
   */
  public integrateMotion(dt: number, state: AppState): void {
    if (!state.isPlaying || state.rotationSpeed <= 0) return;
    const dtDays = dt * state.rotationSpeed * SIM_DAYS_PER_SECOND;

    if (this.starMesh) {
      const starSpin = this.activeSystemId === 'vega' ? TWO_PI / 0.52 : SUN_SPIN_RATE;
      this.starMesh.rotation.y += dtDays * starSpin;
    }

    if (this.pulsarRotorGroup) {
      // Visual lighthouse spin (smooth perceptible sweep without strobe aliasing)
      this.pulsarRotorGroup.rotation.y += dt * 4.2 * Math.min(state.rotationSpeed, 5);
    }

    if (this.companion) {
      this.companion.angle += dtDays * this.companion.angularSpeed;
      const E = solveEccentricAnomaly(this.companion.angle, this.companion.eccentricity);
      const pos = keplerianOrbitPosition(this.companion.orbitRadius, this.companion.eccentricity, E);
      this.companion.group.position.set(pos.x, 0, pos.z);
      this.companion.orbitMaterial.uniforms.uHeadAngle.value = E;
      if (this.accretionStreamGroup) {
        this.accretionStreamGroup.rotation.y = Math.atan2(-pos.z, pos.x);
      }
    }

    this.beltBands.forEach((band) => {
      band.points.rotation.y += dtDays * band.rate;
    });

    const tmpPos = new THREE.Vector3();
    this.planets.forEach((p) => {
      p.angle += dtDays * p.angularSpeed;
      const E = solveEccentricAnomaly(p.angle, p.eccentricity);
      const pos2D = keplerianOrbitPosition(p.data.orbitRadius, p.eccentricity, E);
      tmpPos.set(pos2D.x, 0, pos2D.z).applyQuaternion(p.orbitQuat);
      p.group.position.copy(tmpPos);
      p.mesh.rotation.y += dtDays * p.spinSpeed;
      if (p.cloudsMesh) {
        p.cloudsMesh.rotation.y += dtDays * p.spinSpeed * 1.12;
      }
      p.moons.forEach((m) => {
        const rate = TWO_PI / m.data.periodDays;
        m.pivot.rotation.y += dtDays * (m.data.retrograde ? -rate : rate);
      });
      p.orbitMaterial.uniforms.uHeadAngle.value = E;
    });

    this.comets.forEach((c) => {
      c.meanAnomaly += dtDays * c.angularSpeed;
      const E = solveEccentricAnomaly(c.meanAnomaly, c.eccentricity);
      const a = c.semiMajor;
      const b = a * Math.sqrt(1 - c.eccentricity * c.eccentricity);
      const x = Math.cos(E) * a - a * c.eccentricity;
      const z = -Math.sin(E) * b;
      c.bodyGroup.position.set(x, 0, z);
      c.orbitMaterial.uniforms.uHeadAngle.value = E;

      const rDist = Math.max(4, Math.hypot(x, z));
      const solarFactor = THREE.MathUtils.clamp(28 / rDist, 0.35, 1.9);
      const antiSunYaw = Math.atan2(x, z);
      c.ionTail.rotation.y = antiSunYaw;
      c.dustTail.rotation.y = antiSunYaw + 0.14;
      c.ionTail.scale.set(1, 1, solarFactor);
      c.dustTail.scale.set(1, 1, solarFactor * 0.85);
      const comaScale = 1.6 + solarFactor * 1.1;
      c.comaGlow.scale.set(comaScale, comaScale, 1);
    });
  }

  /** Visual/cosmetic updates only — cheap, gated on layer visibility. */
  public update(dt: number, state: AppState): void {
    if (!this.visible) return;

    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = state.elapsedTime;
    }
    if (this.chromoMesh) {
      this.chromoMesh.quaternion.copy(this.camera.quaternion);
    }
    if (this.coronaMesh && this.coronaMaterial) {
      this.coronaMesh.quaternion.copy(this.camera.quaternion);
      this.coronaMaterial.uniforms.uTime.value = state.elapsedTime;
    }
    if (this.companion?.coronaMesh) {
      this.companion.coronaMesh.quaternion.copy(this.camera.quaternion);
    }
    if (this.prominenceMesh && this.prominenceMaterial) {
      this.prominenceMaterial.uniforms.uTime.value = state.elapsedTime;
    }
    if (this.bhDiskMaterial) {
      this.bhDiskMaterial.uniforms.uTime.value = state.elapsedTime;
    }
    if (this.bhLensMesh && this.bhLensMaterial) {
      this.bhLensMaterial.uniforms.uTime.value = state.elapsedTime;
      this.bhLensMesh.quaternion.copy(this.camera.quaternion);
    }

    const ptScale = 0.16 * window.innerHeight * Math.min(window.devicePixelRatio || 1, 2);
    for (const mat of this.animatedMaterials) {
      if (mat.uniforms.uTime) mat.uniforms.uTime.value = state.elapsedTime;
      if (mat.uniforms.uScale) mat.uniforms.uScale.value = ptScale;
    }
    this.beltBands.forEach((band) => {
      band.material.uniforms.uTime.value = state.elapsedTime;
      band.material.uniforms.uScale.value = ptScale;
    });
    if (this.oortPoints && this.oortMaterial) {
      this.oortPoints.visible = state.layers.stars;
      this.oortMaterial.uniforms.uTime.value = state.elapsedTime;
      this.oortMaterial.uniforms.uScale.value = ptScale;
    }

    // Subtle beacon pulse on probes
    this.probes.forEach((pr, idx) => {
      const s = 2.0 + Math.sin(state.elapsedTime * 3.0 + idx) * 0.35;
      pr.beaconSprite.scale.set(s, s, 1);
    });

    this.orbitLinesGroup.visible = state.layers.orbits;
    this.comets.forEach((c) => {
      c.orbitMaterial.uniforms.uOpacity.value = state.layers.orbits ? 0.44 : 0.0;
    });
    if (this.hzMesh) {
      this.hzMesh.visible = state.layers.orbits && state.layers.habitableZones;
    }
  }

  public dispose(): void {
    disposeObject(this.group);
    this.group.clear();
  }
}
