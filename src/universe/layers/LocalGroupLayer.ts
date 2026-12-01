/**
 * Scale 2: Galaxy Cluster / Local Group & Nearby Galaxies (~10–60 Mly).
 * Renders ALL 19 catalog galaxies with distinct 3D morphologies:
 * - Grand & barred spirals (Milky Way, Andromeda, Triangulum, M81, Whirlpool M51 + companion, Pinwheel M101)
 * - Starburst edge-on disks (M82 with bipolar crimson H-alpha superwind plumes, Sculptor NGC 253, IC 10)
 * - Dust-laned active radio galaxy (Centaurus A with warped dust lane & twin relativistic jets)
 * - Supergiant elliptical with 5,000-ly relativistic plasma jet (Messier 87 in Virgo Cluster)
 * - Edge-on lenticular halo + dust ring (Sombrero Galaxy M104)
 * - Irregular & dwarf satellites (LMC, SMC, M32, M110, NGC 6822, Sagittarius & Fornax Dwarfs + tidal streams)
 * Plus neighboring galaxy groups (Virgo, Fornax, M81, Cen A, Sculptor, Leo I, M101, Canes Venatici)
 * and Inter-Galactic Medium (IGM) warm plasma bridges.
 */
import * as THREE from 'three';
import { AppState, GalaxyClusterData, GalaxyData, SceneLayer } from '../../core/types';
import { GALAXIES, GALAXY_CLUSTERS } from '../../data/cosmicData';
import { EXTRA_GALAXIES, EXTRA_GALAXY_CLUSTERS } from '../../data/cosmicWebCatalog';
import { buildStarData, createStarPoints, createGlowSprite } from '../helpers';
import { mulberry32, gaussianRandom, densityBrightness, densityPointScale } from '../../utils/math';

function mergeById<T extends { id: string }>(base: T[], extra: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of [...base, ...extra]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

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

const spiralTexCache = new Map<string, THREE.CanvasTexture>();

function makeMiniSpiralTexture(colorHex: string, barred: boolean, arms = 3): THREE.CanvasTexture {
  const key = `${colorHex}_${barred ? 'B' : 'S'}_${arms}`;
  const cached = spiralTexCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32((barred ? 901 : 902) + arms * 37);
  const cx = size / 2;
  const cy = size / 2;
  const col = new THREE.Color(colorHex);
  const rC = Math.round(col.r * 255);
  const gC = Math.round(col.g * 255);
  const bC = Math.round(col.b * 255);

  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.24);
  core.addColorStop(0, 'rgba(255,246,230,0.92)');
  core.addColorStop(0.45, `rgba(${rC},${gC},${bC},0.42)`);
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  const armCount = barred ? 2 : arms;
  for (let i = 0; i < 2200; i++) {
    const arm = i % armCount;
    const t = Math.pow(rand(), 0.72);
    const r = (0.06 + t * 0.42) * size;
    const ang = (arm / armCount) * Math.PI * 2 + t * 3.8 + gaussianRandom(rand) * 0.24;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    const alpha = (1 - t * 0.65) * (0.04 + rand() * 0.06);
    ctx.fillStyle = t < 0.25 ? `rgba(255,235,205,${alpha})` : `rgba(${rC},${gC},${bC},${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + rand() * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spiralTexCache.set(key, tex);
  return tex;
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

  constructor() {
    const rand = mulberry32(31337);
    const allGalaxies: GalaxyData[] = mergeById(GALAXIES, EXTRA_GALAXIES);
    const allClusters: GalaxyClusterData[] = mergeById(GALAXY_CLUSTERS, EXTRA_GALAXY_CLUSTERS);

    const pickMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });

    // --- 1. Render ALL 19 Galaxies with Bespoke 3D Morphologies ---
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

      // Soft outer halo & bright nucleus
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

      // Tilted 3D disk plane for spirals & edge-on starburst disks
      if (isSpiral || (isStarburst && g.id !== 'ic_10')) {
        const armCount = g.type === 'barred-spiral' || g.id === 'whirlpool' ? 2 : 3;
        const diskTex = makeMiniSpiralTexture(g.color, g.type === 'barred-spiral', armCount);
        const disk = new THREE.Mesh(
          new THREE.PlaneGeometry(size * 1.35, size * 1.35),
          new THREE.MeshBasicMaterial({
            map: diskTex,
            transparent: true,
            opacity: isStarburst ? 0.5 : 0.58,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        disk.rotation.x = -Math.PI / 2;
        gGroup.add(disk);
      }

      // Click/tap pick sphere
      const pick = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(4.6, size * 0.62), 12, 12),
        pickMat
      );
      pick.userData = { pickType: 'galaxy', galaxyId: g.id };
      gGroup.add(pick);
      this.pickTargets.push(pick);

      // Build morphological particle distribution + special jets/plumes/dust/companions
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

        // Whirlpool M51 companion galaxy NGC 5195 + tidal bridge
        if (g.id === 'whirlpool') {
          const compPos = new THREE.Vector3(size * 0.76, size * 0.06, size * 0.18);
          const compGlow = createGlowSprite('#fde68a', size * 0.42, 0.72, '#ffffff');
          compGlow.position.copy(compPos);
          gGroup.add(compGlow);
          this.glows.push(compGlow);
          this.glowBaseSizes.push(size * 0.42);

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
        // Sombrero Galaxy (M104): huge golden spheroidal halo + sharp outer stellar & dust ring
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

        // Translucent dark dust lane ring around Sombrero's equator
        const dustRing = new THREE.Mesh(
          new THREE.RingGeometry(size * 0.52, size * 0.74, 64),
          new THREE.MeshBasicMaterial({
            color: '#17120e',
            transparent: true,
            opacity: 0.62,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        dustRing.rotation.x = -Math.PI / 2;
        gGroup.add(dustRing);
      } else if (isStarburst) {
        // Edge-on dusty starburst bar/disk (M82, NGC 253) or clumpy IC 10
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
          // Iconic bipolar crimson H-alpha superwind plumes shooting along +Y and -Y!
          for (const dir of [-1, 1]) {
            const plumeSprite = createGlowSprite('#fb7185', size * 0.62, 0.46, '#fecdd3');
            plumeSprite.position.set(0, dir * size * 0.38, 0);
            plumeSprite.scale.set(size * 0.45, size * 0.85, 1);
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
        // Giant ellipticals (M87, Centaurus A, compact M32)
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
          // Warped dark equatorial dust lane across Cen A
          const dustPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(size * 1.05, size * 0.2),
            new THREE.MeshBasicMaterial({
              color: '#18110e',
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          dustPlane.rotation.z = 0.08;
          gGroup.add(dustPlane);

          // Twin relativistic radio/X-ray jets + radio lobes
          for (const dir of [-1, 1]) {
            const lobe = createGlowSprite('#a78bfa', size * 0.58, 0.32, '#38bdf8');
            lobe.position.set(0, dir * size * 0.92, 0);
            gGroup.add(lobe);
            this.glows.push(lobe);
            this.glowBaseSizes.push(size * 0.58);

            const jetPts = [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, dir * size * 1.15, 0),
            ];
            const jetLine = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(jetPts),
              new THREE.LineBasicMaterial({
                color: '#7dd3fc',
                transparent: true,
                opacity: 0.72,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
              })
            );
            gGroup.add(jetLine);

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
          // Iconic 5,000-ly one-sided relativistic plasma jet blasting from M87*
          const jetDir = new THREE.Vector3(0.85, 0.46, 0.25).normalize();
          const jetEnd = jetDir.clone().multiplyScalar(size * 1.48);
          const jetLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), jetEnd]),
            new THREE.LineBasicMaterial({
              color: '#bae6fd',
              transparent: true,
              opacity: 0.85,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          gGroup.add(jetLine);

          const jetTipGlow = createGlowSprite('#38bdf8', size * 0.32, 0.65, '#ffffff');
          jetTipGlow.position.copy(jetDir.clone().multiplyScalar(size * 0.85));
          gGroup.add(jetTipGlow);
          this.glows.push(jetTipGlow);
          this.glowBaseSizes.push(size * 0.32);

          for (let k = 0; k < 95; k++) {
            const t = rand();
            const pt = jetDir.clone().multiplyScalar(t * size * 1.48);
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
        // Irregular & dwarf spheroidal galaxies (LMC, SMC, M110, NGC 6822, Sagittarius & Fornax Dwarfs)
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

    // --- 2. Neighboring Galaxy Groups & Clusters (Virgo, Fornax, Leo I, M81, Cen A, Sculptor, etc.) ---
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

    // Subtle Local Group boundary ring (r = 38) for spatial reference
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
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    lgRing.frustumCulled = false;
    this.haloGroup.add(lgRing);

    this.group.add(this.haloGroup);

    // --- 3. Inter-Galactic Medium (IGM) Plasma Bridges & Tidal Streams ---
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
      mid.x += (rand() - 0.5) * 4.5;
      mid.y += (rand() - 0.5) * 4.5;
      mid.z += (rand() - 0.5) * 4.5;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const pts = curve.getPoints(28);
      const col = new THREE.Color(hex).multiplyScalar(opacity / 0.25);

      for (let k = 1; k < pts.length; k++) {
        bridgePos.push(pts[k - 1].x, pts[k - 1].y, pts[k - 1].z, pts[k].x, pts[k].y, pts[k].z);
        bridgeCols.push(col.r, col.g, col.b, col.r, col.g, col.b);
      }

      const bridgeColor = new THREE.Color(hex);
      const count =
        (idA === 'milkyway' && idB === 'andromeda') || (idA === 'm81' && idB === 'm82')
          ? 135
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
          opacity: 0.24,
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
  }
}
