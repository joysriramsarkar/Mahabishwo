/**
 * Scale 2: Galaxy Cluster / Local Group & Nearby Galaxies (~10–60 Mly).
 * Renders ALL 19 catalog galaxies with bespoke 3D morphologies & pre-baked
 * DataTexture sprites/dust lanes (zero expensive GLSL noise loops):
 * - Grand & barred spirals with carved dark dust lanes (M31 concentric rings,
 *   M51 grand-design + NGC 5195 companion, M101 HII arms, M81, Milky Way, M33)
 * - Sombrero Galaxy (M104) glowing bulge + pre-baked dark equatorial dust ring
 * - Centaurus A warped dark dust belt + twin relativistic radio jets & lobes
 * - Messier 87 cD elliptical halo + tapered relativistic plasma jet DataTexture
 * - M82 starburst edge-on disk with bipolar crimson H-alpha superwind plumes
 * - Neighboring galaxy groups & flowing volumetric DataTexture IGM plasma streams
 */
import * as THREE from 'three';
import { AppState, GalaxyClusterData, GalaxyData, SceneLayer } from '../../core/types';
import { GALAXIES, GALAXY_CLUSTERS } from '../../data/cosmicData';
import { EXTRA_GALAXIES, EXTRA_GALAXY_CLUSTERS } from '../../data/cosmicWebCatalog';
import { buildStarData, createStarPoints, createGlowSprite } from '../helpers';
import { mulberry32, gaussianRandom, densityBrightness, densityPointScale } from '../../utils/math';
import { getBakedFilamentHaloTexture, mergeById } from './ObservableUniverseLayer';

const GALAXY_TILTS: Record<string, [number, number, number]> = {
  milkyway: [0.18, 0.0, -0.12],
  andromeda: [0.72, 0.45, -0.38],
  triangulum: [-0.42, 0.65, 0.28],
  lmc: [0.55, -0.35, 0.2],
  smc: [-0.35, 0.4, -0.45],
  m32: [0.24, 0.18, -0.1],
  m110: [-0.3, 0.25, 0.18],
  ngc_6822: [0.42, -0.22, 0.35],
  ic_10: [-0.28, 0.35, -0.22],
  sagittarius_dwarf: [0.48, 0.22, -0.35],
  fornax_dwarf: [-0.25, 0.4, 0.2],
  m81: [0.58, -0.32, 0.24],
  m82: [1.34, -0.35, 0.26],
  centaurus_a: [0.36, -0.48, 0.22],
  sombrero: [1.4, 0.15, -0.16],
  whirlpool: [0.22, 0.16, -0.14],
  pinwheel: [-0.18, 0.12, 0.16],
  m87: [0.24, 0.14, -0.12],
  sculptor_ngc253: [1.24, 0.4, -0.24],
};

const spiralDataTexCache = new Map<string, THREE.DataTexture>();
let cachedSombreroRingTex: THREE.DataTexture | null = null;
let cachedCenADustTex: THREE.DataTexture | null = null;
let cachedJetBeamTex: THREE.DataTexture | null = null;

function finalizeDataTexture(
  data: Uint8Array<ArrayBuffer>,
  w: number,
  h: number
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Pre-bake spiral galaxy disk DataTexture with realistic dark dust lanes. */
function getBakedSpiralDustTexture(
  colorHex: string,
  barred: boolean,
  arms: number,
  style: 'm31' | 'm51' | 'standard'
): THREE.DataTexture {
  const key = `${colorHex}_${barred ? 'B' : 'S'}_${arms}_${style}`;
  const cached = spiralDataTexCache.get(key);
  if (cached) return cached;

  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const col = new THREE.Color(colorHex);
  const rC = col.r * 255;
  const gC = col.g * 255;
  const bC = col.b * 255;
  const winding = style === 'm31' ? 5.6 : style === 'm51' ? 4.4 : 3.9;

  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const r = Math.hypot(nx, ny);
      const idx = (y * size + x) * 4;
      if (r >= 1.0) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        continue;
      }

      const ang = Math.atan2(ny, nx);
      const edgeFade = Math.pow(Math.max(0, 1 - r), 1.55);
      const bulge = Math.exp(-r * r * 28.0);

      // Bar contribution for barred spirals
      const barMask = barred
        ? Math.exp(-Math.pow(ny * 5.5, 2) - Math.pow(nx * 2.2, 2)) * 0.72
        : 0;

      // Spiral arms + inner trailing dark dust lane
      const phase = arms * (ang - winding * Math.pow(Math.max(0.02, r), 0.72));
      const armWave = 0.5 + 0.5 * Math.cos(phase);
      const armRidge = Math.pow(armWave, style === 'm51' ? 2.4 : 1.8);
      const dustWave = 0.5 + 0.5 * Math.cos(phase + 0.42);
      const dustLane =
        style === 'm31'
          ? Math.pow(0.5 + 0.5 * Math.sin(r * 34.0 + Math.cos(ang * 2) * 0.4), 3.0) *
            Math.max(0, 1 - Math.abs(r - 0.46) * 2.2)
          : Math.pow(dustWave, 3.2) * (r > 0.14 && r < 0.8 ? 1 : 0);

      const starLight = Math.min(
        1,
        bulge * 1.1 + barMask + armRidge * edgeFade * (0.58 + 0.42 * (1 - r))
      );
      const dustAtten = 1 - Math.min(0.68, dustLane * 0.65);

      const coreMix = Math.min(1, bulge * 1.15 + barMask * 0.8 + (1 - r) * 0.25);
      let rr = (255 * coreMix + rC * (1 - coreMix)) * starLight * dustAtten;
      let gg = (238 * coreMix + gC * (1 - coreMix)) * starLight * dustAtten;
      let bb = (205 * coreMix + bC * (1 - coreMix)) * starLight * dustAtten;

      if (style === 'm51' && armRidge > 0.68 && r > 0.24 && r < 0.78) {
        // H-alpha star-forming pink tint along grand spiral ridges
        rr = Math.min(255, rr + 52 * armRidge * edgeFade);
        bb = Math.min(255, bb + 26 * armRidge * edgeFade);
      }

      const alpha = Math.min(1, (bulge * 0.95 + barMask * 0.8 + (0.28 + 0.72 * armRidge) * edgeFade) * (0.45 + 0.55 * dustAtten));
      data[idx] = Math.min(255, Math.max(0, Math.round(rr)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round(gg)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round(bb)));
      data[idx + 3] = Math.min(255, Math.max(0, Math.round(alpha * 255)));
    }
  }

  const tex = finalizeDataTexture(data, size, size);
  spiralDataTexCache.set(key, tex);
  return tex;
}

/** Pre-bake Sombrero Galaxy (M104) dark equatorial dust lane + golden rim DataTexture. */
function getBakedSombreroRingTexture(): THREE.DataTexture {
  if (cachedSombreroRingTex) return cachedSombreroRingTex;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const r = Math.hypot(nx, ny);
      const idx = (y * size + x) * 4;
      if (r < 0.36 || r > 0.98) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        continue;
      }
      const rimGlow = Math.exp(-Math.pow((r - 0.56) / 0.16, 2));
      const darkBelt = Math.exp(-Math.pow((r - 0.72) / 0.065, 2));
      const outerRim = Math.exp(-Math.pow((r - 0.82) / 0.08, 2));
      const dustFactor = 1 - darkBelt * 0.88;
      const lum = Math.min(1, rimGlow * 0.82 + outerRim * 0.55) * dustFactor;
      const alpha = Math.min(1, rimGlow * 0.7 + darkBelt * 0.85 + outerRim * 0.45);
      data[idx] = Math.round(250 * lum + 24 * darkBelt);
      data[idx + 1] = Math.round(220 * lum + 16 * darkBelt);
      data[idx + 2] = Math.round(165 * lum + 12 * darkBelt);
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  cachedSombreroRingTex = finalizeDataTexture(data, size, size);
  return cachedSombreroRingTex;
}

/** Pre-bake Centaurus A warped dark equatorial dust belt DataTexture. */
function getBakedCenADustTexture(): THREE.DataTexture {
  if (cachedCenADustTex) return cachedCenADustTex;
  const w = 256;
  const h = 128;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const ny = (y / (h - 1)) * 2 - 1;
    for (let x = 0; x < w; x++) {
      const nx = (x / (w - 1)) * 2 - 1;
      const warp = Math.sin(nx * 2.6) * 0.24 + Math.cos(nx * 5.2) * 0.06;
      const dy = Math.abs(ny - warp);
      const band = Math.exp(-Math.pow(dy / 0.28, 2));
      const ends = Math.pow(Math.max(0, 1 - Math.abs(nx)), 0.7);
      const rift = 0.72 + 0.28 * Math.sin(nx * 14 + ny * 9);
      const alpha = Math.min(0.88, band * ends * rift);
      const idx = (y * w + x) * 4;
      data[idx] = 22;
      data[idx + 1] = 14;
      data[idx + 2] = 12;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  cachedCenADustTex = finalizeDataTexture(data, w, h);
  return cachedCenADustTex;
}

/** Pre-bake tapered relativistic plasma jet DataTexture (fades smoothly to 0 at tip). */
function getBakedJetBeamTexture(): THREE.DataTexture {
  if (cachedJetBeamTex) return cachedJetBeamTex;
  const w = 128;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const ny = (y / (h - 1)) * 2 - 1;
    for (let x = 0; x < w; x++) {
      const t = x / (w - 1); // 0 = base near BH, 1 = outer tip
      const halfWidth = 0.14 + t * 0.42;
      const radial = Math.exp(-Math.pow(ny / halfWidth, 2));
      const axial = Math.pow(Math.max(0, 1 - t), 1.35) * Math.min(1, t * 8 + 0.25);
      const knot = 0.78 + 0.22 * Math.sin(t * 22);
      const a = Math.min(1, radial * axial * knot);
      const idx = (y * w + x) * 4;
      data[idx] = Math.round(215 - t * 90);
      data[idx + 1] = Math.round(240 - t * 45);
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(a * 255);
    }
  }
  cachedJetBeamTex = finalizeDataTexture(data, w, h);
  return cachedJetBeamTex;
}

export class LocalGroupLayer implements SceneLayer {
  public group: THREE.Group = new THREE.Group();
  public visible = false;
  public pickTargets: THREE.Object3D[] = [];

  private haloGroup = new THREE.Group();
  private igmGroup = new THREE.Group();
  private starMaterials: THREE.ShaderMaterial[] = [];
  private glows: THREE.Sprite[] = [];
  private glowBaseSizes: number[] = [];
  private igmCurves: THREE.QuadraticBezierCurve3[] = [];
  private igmFlowPoints: THREE.Points | null = null;
  private igmFlowPhases: Float32Array = new Float32Array(0);
  private igmFlowCurves: Uint16Array = new Uint16Array(0);
  private igmFlowMat: THREE.ShaderMaterial | null = null;

  constructor() {
    const rand = mulberry32(31337);
    const allGalaxies: GalaxyData[] = mergeById(GALAXIES, EXTRA_GALAXIES);
    const allClusters: GalaxyClusterData[] = mergeById(GALAXY_CLUSTERS, EXTRA_GALAXY_CLUSTERS);
    const igmHaloTex = getBakedFilamentHaloTexture();

    const pickMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });

    // --- 1. Render ALL 19 Galaxies with Bespoke 3D Morphologies & DataTexture Dust Lanes ---
    allGalaxies.forEach((g) => {
      const pos = new THREE.Vector3(...g.position);
      const rawSize = 3.2 + Math.pow(Math.max(4, g.diameterKly), 0.65) * 0.48;
      const isCompactSat = g.id === 'm32' || g.id === 'sagittarius_dwarf' || g.id === 'fornax_dwarf';
      const size = isCompactSat ? Math.min(4.1, rawSize) : rawSize;

      const isSpiral = g.type === 'spiral' || g.type === 'barred-spiral';
      const isStarburst = g.type === 'starburst';
      const isElliptical = g.type === 'elliptical';
      const isLenticular = g.type === 'lenticular';
      const tilt = GALAXY_TILTS[g.id] || [0.3, 0.2, 0];

      const gGroup = new THREE.Group();
      gGroup.position.copy(pos);
      gGroup.rotation.set(tilt[0], tilt[1], tilt[2]);
      this.haloGroup.add(gGroup);

      const haloSize = size * (isSpiral || isLenticular ? 0.95 : isElliptical ? 1.15 : 0.78);
      const halo = createGlowSprite(g.color, haloSize, isElliptical ? 0.28 : 0.22);
      gGroup.add(halo);
      this.glows.push(halo);
      this.glowBaseSizes.push(haloSize);

      const coreSize = size * (isElliptical ? 0.42 : isSpiral || isLenticular ? 0.34 : 0.26);
      const core = createGlowSprite('#fff4e0', coreSize, isElliptical ? 0.76 : 0.65, g.color);
      gGroup.add(core);
      this.glows.push(core);
      this.glowBaseSizes.push(coreSize);

      // Pre-baked DataTexture spiral disk with carved dark dust lanes
      if (isSpiral || (isStarburst && g.id !== 'ic_10')) {
        const armCount = g.type === 'barred-spiral' || g.id === 'whirlpool' ? 2 : 3;
        const style: 'm31' | 'm51' | 'standard' =
          g.id === 'andromeda' ? 'm31' : g.id === 'whirlpool' ? 'm51' : 'standard';
        const diskTex = getBakedSpiralDustTexture(
          g.color,
          g.type === 'barred-spiral',
          armCount,
          style
        );
        const disk = new THREE.Mesh(
          new THREE.PlaneGeometry(size * 1.4, size * 1.4),
          new THREE.MeshBasicMaterial({
            map: diskTex,
            transparent: true,
            opacity: isStarburst ? 0.56 : 0.68,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        disk.rotation.x = -Math.PI / 2;
        gGroup.add(disk);
      }

      const pick = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(4.6, size * 0.62), 12, 12),
        pickMat
      );
      pick.userData = { pickType: 'galaxy', galaxyId: g.id };
      gGroup.add(pick);
      this.pickTargets.push(pick);

      const particleItems: Array<{ pos: [number, number, number]; color: THREE.Color; size: number }> = [];
      const baseColor = new THREE.Color(g.color);
      const warmCore = new THREE.Color('#fde6c4');
      const white = new THREE.Color('#ffffff');
      const hAlphaPink = new THREE.Color('#fb7185');
      const jetBlue = new THREE.Color('#38bdf8');

      if (isSpiral) {
        const count = g.diameterKly > 90 ? 1350 : 950;
        const armCount = g.type === 'barred-spiral' || g.id === 'whirlpool' ? 2 : 3;
        for (let i = 0; i < count; i++) {
          const p = rand();
          const c = new THREE.Color();
          let sx = 0, sy = 0, sz = 0;
          if (p < 0.22) {
            const r = Math.abs(gaussianRandom(rand)) * size * 0.14;
            const th = rand() * Math.PI * 2;
            const ph = Math.acos(2 * rand() - 1);
            sx = r * Math.sin(ph) * Math.cos(th);
            sy = r * Math.cos(ph) * 0.45;
            sz = r * Math.sin(ph) * Math.sin(th);
            c.copy(warmCore).lerp(white, rand() * 0.35);
          } else {
            const arm = Math.floor(rand() * armCount);
            const t = Math.pow(rand(), 0.78);
            const r = (0.08 + t * 0.62) * size;
            const winding = g.id === 'pinwheel' ? 3.2 : 3.9;
            const ang = (arm / armCount) * Math.PI * 2 + t * winding + gaussianRandom(rand) * 0.3;
            sx = Math.cos(ang) * r;
            sz = Math.sin(ang) * r;
            sy = gaussianRandom(rand) * size * 0.032;
            c.copy(warmCore).lerp(baseColor, Math.min(1, t * 1.4));
            if (g.id === 'pinwheel' && rand() < 0.18) c.lerp(hAlphaPink, 0.75);
            else if (rand() < 0.22) c.lerp(white, 0.6);
          }
          particleItems.push({ pos: [sx, sy, sz], color: c, size: 0.28 + rand() * 0.48 });
        }

        if (g.id === 'whirlpool') {
          const compPos = new THREE.Vector3(size * 0.76, size * 0.06, size * 0.18);
          const compGlow = createGlowSprite('#fde68a', size * 0.44, 0.74, '#ffffff');
          compGlow.position.copy(compPos);
          gGroup.add(compGlow);
          this.glows.push(compGlow);
          this.glowBaseSizes.push(size * 0.44);

          for (let k = 0; k < 220; k++) {
            const r = Math.abs(gaussianRandom(rand)) * size * 0.12;
            const th = rand() * Math.PI * 2;
            const ph = Math.acos(2 * rand() - 1);
            particleItems.push({
              pos: [
                compPos.x + r * Math.sin(ph) * Math.cos(th),
                compPos.y + r * Math.cos(ph) * 0.6,
                compPos.z + r * Math.sin(ph) * Math.sin(th),
              ],
              color: warmCore.clone().lerp(white, rand() * 0.4),
              size: 0.28 + rand() * 0.42,
            });
          }
          for (let k = 0; k < 85; k++) {
            const t = rand();
            const bx = size * (0.45 + t * 0.31) + gaussianRandom(rand) * size * 0.04;
            const bz = size * (0.04 + t * 0.14) + gaussianRandom(rand) * size * 0.04;
            particleItems.push({
              pos: [bx, gaussianRandom(rand) * 0.25, bz],
              color: baseColor.clone().lerp(warmCore, t),
              size: 0.26 + rand() * 0.36,
            });
          }
        }
      } else if (isLenticular) {
        // Sombrero Galaxy (M104): golden spheroidal halo + pre-baked dark dust lane DataTexture ring
        for (let i = 0; i < 650; i++) {
          const r = Math.abs(gaussianRandom(rand)) * size * 0.26;
          const th = rand() * Math.PI * 2;
          const ph = Math.acos(2 * rand() - 1);
          particleItems.push({
            pos: [
              r * Math.sin(ph) * Math.cos(th),
              r * Math.cos(ph) * 0.56,
              r * Math.sin(ph) * Math.sin(th),
            ],
            color: warmCore.clone().lerp(baseColor, Math.min(1, r / (size * 0.45))),
            size: 0.3 + rand() * 0.46,
          });
        }
        for (let i = 0; i < 550; i++) {
          const ang = rand() * Math.PI * 2;
          const r = size * (0.42 + rand() * 0.32);
          particleItems.push({
            pos: [Math.cos(ang) * r, gaussianRandom(rand) * size * 0.018, Math.sin(ang) * r],
            color: baseColor.clone().lerp(white, 0.35),
            size: 0.26 + rand() * 0.42,
          });
        }

        const sombDisk = new THREE.Mesh(
          new THREE.PlaneGeometry(size * 1.65, size * 1.65),
          new THREE.MeshBasicMaterial({
            map: getBakedSombreroRingTexture(),
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        sombDisk.rotation.x = -Math.PI / 2;
        sombDisk.renderOrder = 2;
        gGroup.add(sombDisk);
      } else if (isStarburst) {
        const count = g.id === 'ic_10' ? 520 : 920;
        for (let i = 0; i < count; i++) {
          const isDisk = g.id !== 'ic_10';
          const sx = isDisk ? (rand() - 0.5) * size * 1.15 : gaussianRandom(rand) * size * 0.28;
          const sz = isDisk ? gaussianRandom(rand) * size * 0.14 : gaussianRandom(rand) * size * 0.26;
          const sy = gaussianRandom(rand) * size * (isDisk ? 0.055 : 0.16);
          const c = baseColor.clone().lerp(rand() < 0.35 ? hAlphaPink : warmCore, rand() * 0.65);
          particleItems.push({ pos: [sx, sy, sz], color: c, size: 0.28 + rand() * 0.48 });
        }

        if (g.id === 'm82') {
          for (const dir of [-1, 1]) {
            const plumeMat = new THREE.SpriteMaterial({
              map: igmHaloTex,
              color: new THREE.Color('#fb7185'),
              transparent: true,
              opacity: 0.44,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            });
            const plumeSprite = new THREE.Sprite(plumeMat);
            plumeSprite.position.set(0, dir * size * 0.42, 0);
            plumeSprite.scale.set(size * 0.48, size * 0.92, 1);
            gGroup.add(plumeSprite);
            this.glows.push(plumeSprite);
            this.glowBaseSizes.push(size * 0.62);

            for (let k = 0; k < 180; k++) {
              const h = Math.pow(rand(), 0.72) * size * 0.88;
              const coneSpread = (0.06 + (h / size) * 0.32) * size;
              const ang = rand() * Math.PI * 2;
              const rad = rand() * coneSpread;
              particleItems.push({
                pos: [Math.cos(ang) * rad, dir * h, Math.sin(ang) * rad],
                color: hAlphaPink.clone().lerp(new THREE.Color('#ef4444'), rand() * 0.6),
                size: 0.34 + rand() * 0.56,
              });
            }
          }
        }
      } else if (isElliptical) {
        const count = g.id === 'm32' ? 420 : 1050;
        for (let i = 0; i < count; i++) {
          const r = Math.abs(gaussianRandom(rand)) * size * 0.28;
          const th = rand() * Math.PI * 2;
          const ph = Math.acos(2 * rand() - 1);
          const sx = r * Math.sin(ph) * Math.cos(th) * 1.15;
          const sy = r * Math.cos(ph) * 0.78;
          const sz = r * Math.sin(ph) * Math.sin(th) * 0.95;
          const c = warmCore.clone().lerp(baseColor, Math.min(1, r / (size * 0.42)));
          if (rand() < 0.16) c.lerp(white, 0.5);
          particleItems.push({ pos: [sx, sy, sz], color: c, size: 0.3 + rand() * 0.48 });
        }

        if (g.id === 'centaurus_a') {
          // Pre-baked warped dark dust lane DataTexture slicing across Cen A's elliptical bulge
          const dustPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(size * 1.15, size * 0.36),
            new THREE.MeshBasicMaterial({
              map: getBakedCenADustTexture(),
              transparent: true,
              opacity: 0.88,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          dustPlane.rotation.z = 0.08;
          dustPlane.renderOrder = 2;
          gGroup.add(dustPlane);

          const jetTex = getBakedJetBeamTexture();
          for (const dir of [-1, 1]) {
            const lobe = createGlowSprite('#a78bfa', size * 0.62, 0.34, '#38bdf8');
            lobe.position.set(0, dir * size * 0.92, 0);
            gGroup.add(lobe);
            this.glows.push(lobe);
            this.glowBaseSizes.push(size * 0.62);

            const jetMesh = new THREE.Mesh(
              new THREE.PlaneGeometry(size * 1.2, size * 0.22),
              new THREE.MeshBasicMaterial({
                map: jetTex,
                transparent: true,
                opacity: 0.72,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide,
              })
            );
            jetMesh.position.set(0, dir * size * 0.6, 0);
            jetMesh.rotation.z = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
            gGroup.add(jetMesh);

            for (let k = 0; k < 65; k++) {
              const t = rand();
              const h = t * size * 1.2;
              const spread = 0.03 * size * (1 + t * 2.4);
              particleItems.push({
                pos: [gaussianRandom(rand) * spread, dir * h, gaussianRandom(rand) * spread],
                color: jetBlue.clone().lerp(new THREE.Color('#c084fc'), t),
                size: 0.32 + rand() * 0.45,
              });
            }
          }
        }

        if (g.id === 'm87') {
          // Pre-baked tapered relativistic plasma jet DataTexture + soft golden cD envelope
          const jetDir = new THREE.Vector3(0.85, 0.46, 0.25).normalize();
          const jetTex = getBakedJetBeamTexture();
          const jetPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(size * 1.5, size * 0.26),
            new THREE.MeshBasicMaterial({
              map: jetTex,
              transparent: true,
              opacity: 0.85,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              side: THREE.DoubleSide,
            })
          );
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), jetDir);
          jetPlane.quaternion.copy(q);
          jetPlane.position.copy(jetDir.clone().multiplyScalar(size * 0.75));
          gGroup.add(jetPlane);

          const jetTipGlow = createGlowSprite('#38bdf8', size * 0.32, 0.6, '#ffffff');
          jetTipGlow.position.copy(jetDir.clone().multiplyScalar(size * 0.72));
          gGroup.add(jetTipGlow);
          this.glows.push(jetTipGlow);
          this.glowBaseSizes.push(size * 0.32);

          for (let k = 0; k < 95; k++) {
            const t = rand();
            const pt = jetDir.clone().multiplyScalar(t * size * 1.45);
            const spread = 0.02 * size * (0.6 + t * 1.5);
            particleItems.push({
              pos: [
                pt.x + gaussianRandom(rand) * spread,
                pt.y + gaussianRandom(rand) * spread,
                pt.z + gaussianRandom(rand) * spread,
              ],
              color: white.clone().lerp(jetBlue, 0.25 + t * 0.75),
              size: 0.35 + (1 - t * 0.4) * 0.55,
            });
          }
        }
      } else {
        const count = g.type === 'irregular' ? 620 : 420;
        for (let i = 0; i < count; i++) {
          const knot = g.type === 'irregular' && rand() < 0.38;
          const kx = knot ? size * 0.18 : 0;
          const kz = knot ? -size * 0.1 : 0;
          const sx = kx + gaussianRandom(rand) * size * 0.26;
          const sy = gaussianRandom(rand) * size * 0.16;
          const sz = kz + gaussianRandom(rand) * size * 0.24;
          const c = baseColor.clone().lerp(knot ? hAlphaPink : white, rand() * 0.48);
          particleItems.push({ pos: [sx, sy, sz], color: c, size: 0.26 + rand() * 0.44 });
        }
      }

      if (particleItems.length > 0) {
        const data = buildStarData(particleItems.length, (i) => ({
          pos: particleItems[i].pos,
          color: particleItems[i].color,
          size: particleItems[i].size,
          seed: rand(),
        }));
        const { points, material } = createStarPoints(data, 0.8);
        this.starMaterials.push(material);
        gGroup.add(points);
      }
    });

    // --- 2. Neighboring Galaxy Groups & Clusters ---
    allClusters
      .filter((c) => c.id !== 'local_group')
      .forEach((cl) => {
        const cPos = new THREE.Vector3(...cl.position);
        const isMajorCluster = cl.id === 'virgo_cluster' || cl.id === 'fornax_cluster' || cl.id === 'leo_i_group';
        const clSize = cl.id === 'virgo_cluster' ? 24 : cl.id === 'fornax_cluster' ? 18 : 13;

        const halo = createGlowSprite(cl.color, clSize, isMajorCluster ? 0.15 : 0.1);
        halo.position.copy(cPos);
        this.haloGroup.add(halo);
        this.glows.push(halo);
        this.glowBaseSizes.push(clSize);

        const swarmCount = cl.id === 'virgo_cluster' ? 850 : cl.id === 'fornax_cluster' ? 480 : 180;
        const clCol = new THREE.Color(cl.color);
        const white = new THREE.Color('#fff5e6');
        const data = buildStarData(swarmCount, () => {
          const r = Math.abs(gaussianRandom(rand)) * (clSize * 0.42);
          const th = rand() * Math.PI * 2;
          const ph = Math.acos(2 * rand() - 1);
          return {
            pos: [
              cPos.x + r * Math.sin(ph) * Math.cos(th),
              cPos.y + r * Math.cos(ph) * 0.7,
              cPos.z + r * Math.sin(ph) * Math.sin(th),
            ],
            color: clCol.clone().lerp(white, rand() * 0.55),
            size: 0.34 + rand() * 0.62,
            seed: rand(),
          };
        });
        const { points, material } = createStarPoints(data, 0.72);
        this.starMaterials.push(material);
        this.haloGroup.add(points);
      });

    const lgPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      lgPts.push(new THREE.Vector3(Math.cos(a) * 38, 0, Math.sin(a) * 38));
    }
    const lgRing = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(lgPts),
      new THREE.LineBasicMaterial({
        color: '#60a5fa',
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    lgRing.frustumCulled = false;
    this.haloGroup.add(lgRing);

    this.group.add(this.haloGroup);

    // --- 3. Flowing Volumetric DataTexture Inter-Galactic Medium (IGM) Plasma Bridges ---
    const byId = new Map(allGalaxies.map((g) => [g.id, new THREE.Vector3(...g.position)]));
    const bridges: Array<[string, string, string, number]> = [
      ['milkyway', 'andromeda', '#818cf8', 0.24],
      ['andromeda', 'triangulum', '#a78bfa', 0.18],
      ['andromeda', 'm32', '#fde68a', 0.2],
      ['andromeda', 'm110', '#e2e8f0', 0.18],
      ['andromeda', 'ic_10', '#f472b6', 0.15],
      ['milkyway', 'lmc', '#f472b6', 0.2],
      ['lmc', 'smc', '#fb7185', 0.22],
      ['milkyway', 'sagittarius_dwarf', '#fdba74', 0.24],
      ['milkyway', 'fornax_dwarf', '#94a3b8', 0.14],
      ['milkyway', 'ngc_6822', '#38bdf8', 0.14],
      ['m81', 'm82', '#fb7185', 0.28],
      ['m81', 'whirlpool', '#60a5fa', 0.13],
      ['whirlpool', 'pinwheel', '#a78bfa', 0.13],
      ['milkyway', 'centaurus_a', '#fb923c', 0.12],
      ['milkyway', 'sculptor_ngc253', '#f472b6', 0.12],
      ['whirlpool', 'm87', '#fbbf24', 0.12],
      ['sombrero', 'm87', '#fde047', 0.12],
    ];

    const bridgePos: number[] = [];
    const bridgeCols: number[] = [];
    const igmParticles: Array<{ pos: THREE.Vector3; col: THREE.Color; size: number }> = [];

    bridges.forEach(([idA, idB, hex, opacity]) => {
      const a = byId.get(idA);
      const b = byId.get(idB);
      if (!a || !b) return;
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const dist = a.distanceTo(b);
      mid.x += (rand() - 0.5) * Math.max(4, dist * 0.16);
      mid.y += (rand() - 0.5) * Math.max(4, dist * 0.16);
      mid.z += (rand() - 0.5) * Math.max(4, dist * 0.16);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      this.igmCurves.push(curve);

      const pts = curve.getPoints(28);
      const col = new THREE.Color(hex).multiplyScalar(opacity / 0.26);

      for (let k = 1; k < pts.length; k++) {
        bridgePos.push(pts[k - 1].x, pts[k - 1].y, pts[k - 1].z, pts[k].x, pts[k].y, pts[k].z);
        bridgeCols.push(col.r, col.g, col.b, col.r, col.g, col.b);
      }

      // Volumetric pre-baked DataTexture IGM plasma wisps along the curved bridge
      const wispCount = dist > 25 ? 4 : 2;
      for (let w = 0; w < wispCount; w++) {
        const t = (w + 0.5) / wispCount;
        const wp = curve.getPoint(t);
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: igmHaloTex,
            color: new THREE.Color(hex),
            transparent: true,
            opacity: opacity * 0.65,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            rotation: rand() * Math.PI,
          })
        );
        sp.position.copy(wp);
        const wSize = Math.min(18, Math.max(7, dist * 0.28));
        sp.scale.set(wSize * 1.35, wSize * 0.85, 1);
        this.igmGroup.add(sp);
      }

      const bridgeColor = new THREE.Color(hex);
      const count =
        (idA === 'milkyway' && idB === 'andromeda') || (idA === 'm81' && idB === 'm82')
          ? 145
          : 55;
      for (let k = 0; k < count; k++) {
        const t = rand();
        const pt = curve.getPoint(t);
        const spread = 1.2 + Math.sin(t * Math.PI) * 2.5;
        pt.x += gaussianRandom(rand) * spread;
        pt.y += gaussianRandom(rand) * spread * 0.7;
        pt.z += gaussianRandom(rand) * spread;
        igmParticles.push({
          pos: pt,
          col: bridgeColor.clone().multiplyScalar(0.45 + rand() * 0.45),
          size: 0.36 + rand() * 0.62,
        });
      }
    });

    if (bridgePos.length > 0) {
      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bridgePos, 3));
      bGeo.setAttribute('color', new THREE.Float32BufferAttribute(bridgeCols, 3));
      const bLines = new THREE.LineSegments(
        bGeo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.13,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      bLines.frustumCulled = false;
      this.igmGroup.add(bLines);
    }

    if (igmParticles.length > 0) {
      const igmData = buildStarData(igmParticles.length, (i) => ({
        pos: [igmParticles[i].pos.x, igmParticles[i].pos.y, igmParticles[i].pos.z],
        color: igmParticles[i].col,
        size: igmParticles[i].size,
        seed: rand(),
      }));
      const { points, material } = createStarPoints(igmData, 0.58);
      this.starMaterials.push(material);
      this.igmGroup.add(points);
    }

    // Animated IGM plasma stream tracers moving along the intergalactic bridges
    if (this.igmCurves.length > 0) {
      const flowCount = this.igmCurves.length * 6;
      this.igmFlowPhases = new Float32Array(flowCount);
      this.igmFlowCurves = new Uint16Array(flowCount);
      const flowData = buildStarData(flowCount, (idx) => {
        const cIdx = idx % this.igmCurves.length;
        const phase = rand();
        this.igmFlowCurves[idx] = cIdx;
        this.igmFlowPhases[idx] = phase;
        const p = this.igmCurves[cIdx].getPoint(phase);
        return {
          pos: [p.x, p.y, p.z],
          color: new THREE.Color('#a5f3fc'),
          size: 0.72 + rand() * 0.42,
          seed: rand(),
        };
      });
      const flowPts = createStarPoints(flowData, 1.05);
      this.igmFlowPoints = flowPts.points;
      this.igmFlowMat = flowPts.material;
      this.igmGroup.add(flowPts.points);
    }

    this.group.add(this.igmGroup);
  }

  public build(): void {
    // Static layer.
  }

  public update(dt: number, state: AppState): void {
    if (!this.visible) return;
    this.group.rotation.y += dt * 0.01 * Math.min(state.rotationSpeed, 6);
    this.igmGroup.visible = state.layers.nebulae || state.layers.cosmicWeb;
    const scale =
      0.16 * window.innerHeight * Math.min(window.devicePixelRatio || 1, 2) * densityPointScale(state.density);
    const brightness = densityBrightness(state.density);
    for (const mat of this.starMaterials) {
      mat.uniforms.uTime.value = state.elapsedTime;
      mat.uniforms.uScale.value = scale;
      mat.uniforms.uBrightness.value = brightness;
    }
    if (this.igmFlowPoints && this.igmFlowMat && this.igmGroup.visible) {
      const posAttr = this.igmFlowPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const tmpPt = new THREE.Vector3();
      const advance = state.isPlaying ? dt * 0.09 * Math.min(state.rotationSpeed, 4) : 0;
      for (let i = 0; i < this.igmFlowPhases.length; i++) {
        let p = this.igmFlowPhases[i] + advance;
        if (p > 1) p -= 1;
        this.igmFlowPhases[i] = p;
        this.igmCurves[this.igmFlowCurves[i]].getPoint(p, tmpPt);
        const off = i * 3;
        arr[off] = tmpPt.x;
        arr[off + 1] = tmpPt.y;
        arr[off + 2] = tmpPt.z;
      }
      posAttr.needsUpdate = true;
      this.igmFlowMat.uniforms.uTime.value = state.elapsedTime;
      this.igmFlowMat.uniforms.uScale.value = scale;
      this.igmFlowMat.uniforms.uBrightness.value = brightness;
    }
    const pulse = 1 + Math.sin(state.elapsedTime * 0.7) * 0.05;
    this.glows.forEach((g, i) => {
      const base = this.glowBaseSizes[i] || 1;
      g.scale.set(base * pulse, base * pulse, 1);
    });
  }

  public dispose(): void {
    this.group.clear();
    this.glows = [];
    this.glowBaseSizes = [];
    this.starMaterials = [];
    this.igmFlowPoints = null;
    this.igmFlowMat = null;
  }
}
