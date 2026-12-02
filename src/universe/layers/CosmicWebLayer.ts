/**
 * Scale 1: Cosmic Web — ALL superclusters (Laniakea, Shapley, Perseus-Pisces,
 * Coma, Vela, Horologium-Reticulum, Saraswati, Sculptor, Hercules, Leo,
 * Pisces-Cetus), dense curved multi-strand galaxy filaments, Great Attractor +
 * Shapley gravitational flow streams, and sculpted void cavities (Boötes Void,
 * Local Void, Sculptor Void).
 */
import * as THREE from 'three';
import { AppState, SceneLayer, SuperclusterData } from '../../core/types';
import { SUPERCLUSTERS } from '../../data/cosmicData';
import { EXTRA_SUPERCLUSTERS } from '../../data/cosmicWebCatalog';
import { buildStarData, createStarPoints, createGlowSprite } from '../helpers';
import { mulberry32, gaussianRandom, densityBrightness, densityPointScale } from '../../utils/math';
import { getSuperclusterMemberNodes } from '../superclusters';
import {
  getBakedFilamentHaloTexture,
  mergeById,
  orthogonalBasis,
} from './ObservableUniverseLayer';

export class CosmicWebLayer implements SceneLayer {
  public group: THREE.Group = new THREE.Group();
  public visible = false;
  public pickTargets: THREE.Object3D[] = [];

  private glows: THREE.Sprite[] = [];
  private glowBaseSizes: number[] = [];
  private filamentGroup = new THREE.Group();
  private flowGroup = new THREE.Group();
  private darkMatterGroup = new THREE.Group();
  private flowCurves: THREE.CubicBezierCurve3[] = [];
  private flowTracerPoints: THREE.Points | null = null;
  private flowTracerPhases: Float32Array = new Float32Array(0);
  private flowTracerCurves: Uint16Array = new Uint16Array(0);
  private flowTracerMaterial: THREE.ShaderMaterial | null = null;
  private particleMaterial: THREE.ShaderMaterial | null = null;

  constructor() {
    const rand = mulberry32(60606);
    const allSuperclusters: SuperclusterData[] = mergeById(SUPERCLUSTERS, EXTRA_SUPERCLUSTERS);
    const filamentHaloTex = getBakedFilamentHaloTexture();

    const addVolumetricHalo = (
      targetGroup: THREE.Group,
      pos: THREE.Vector3,
      color: THREE.Color,
      size: number,
      opacity: number
    ) => {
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
      sp.scale.set(size * 1.4, size * 0.9, 1);
      targetGroup.add(sp);
    };

    const bootesSc = allSuperclusters.find((s) => s.id === 'bootes_void');
    const bootesCenter = bootesSc
      ? new THREE.Vector3(...bootesSc.position)
      : new THREE.Vector3(60, 120, -180);

    // Three major cosmic voids carved cleanly out of the filamentary web
    const voids = [
      { id: 'bootes_void', center: bootesCenter, radius: 80, color: '#64748b' },
      { id: 'local_void', center: new THREE.Vector3(42, 38, -58), radius: 40, color: '#475569' },
      { id: 'sculptor_void', center: new THREE.Vector3(35, -95, 115), radius: 52, color: '#475569' },
    ];

    const pushOutOfVoids = (pt: THREE.Vector3, margin = 6) => {
      for (const vd of voids) {
        const d = pt.distanceTo(vd.center);
        const minD = vd.radius + margin;
        if (d < minD) {
          const dir = pt.clone().sub(vd.center);
          if (dir.lengthSq() < 1e-4) dir.set(rand() - 0.5, rand() - 0.5, rand() - 0.5);
          pt.copy(vd.center).add(dir.normalize().multiplyScalar(minD));
        }
      }
    };

    const isInsideAnyVoid = (pt: THREE.Vector3, scale = 0.9): boolean => {
      for (const vd of voids) {
        if (pt.distanceTo(vd.center) < vd.radius * scale) return true;
      }
      return false;
    };

    const pickMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });

    // --- 1. All Named Supercluster & Member Cluster Nodes ---
    interface WebNode {
      id?: string;
      pos: THREE.Vector3;
      color: THREE.Color;
      major: boolean;
      radiusMly?: number;
    }
    const webNodes: WebNode[] = [];
    const nodeIndexById = new Map<string, number>();

    const primaryLinePositions: number[] = [];
    const primaryLineColors: number[] = [];
    const wispyLinePositions: number[] = [];
    const wispyLineColors: number[] = [];
    const filamentParticles: Array<{ pos: THREE.Vector3; color: THREE.Color; size: number }> = [];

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

      const cp1 = a
        .clone()
        .lerp(b, 0.33)
        .addScaledVector(u, (rand() - 0.5) * 2 * bendAmp * len)
        .addScaledVector(v, (rand() - 0.5) * 2 * bendAmp * len);
      const cp2 = a
        .clone()
        .lerp(b, 0.67)
        .addScaledVector(u, (rand() - 0.5) * 2 * bendAmp * len)
        .addScaledVector(v, (rand() - 0.5) * 2 * bendAmp * len);
      pushOutOfVoids(cp1, 8);
      pushOutOfVoids(cp2, 8);

      const curve = new THREE.CubicBezierCurve3(a, cp1, cp2, b);
      let prev = curve.getPoint(0);
      const tmpC = new THREE.Color();
      for (let s = 1; s <= segs; s++) {
        const u0 = (s - 1) / segs;
        const u1 = s / segs;
        const curr = curve.getPoint(u1);
        const k0 = (0.62 + 0.38 * (Math.cos(u0 * Math.PI * 2) * 0.5 + 0.5)) * brightScale;
        const k1 = (0.62 + 0.38 * (Math.cos(u1 * Math.PI * 2) * 0.5 + 0.5)) * brightScale;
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

    allSuperclusters.forEach((sc) => {
      const pos = new THREE.Vector3(...sc.position);
      const isVoid = sc.id.includes('void');
      const size = isVoid ? 12 : 14 + sc.radiusMly * 0.042;

      const halo = createGlowSprite(sc.color, size, isVoid ? 0.14 : 0.34);
      halo.position.copy(pos);
      this.group.add(halo);
      this.glows.push(halo);
      this.glowBaseSizes.push(size);

      if (!isVoid) {
        const coreSize = size * 0.28;
        const core = createGlowSprite('#ffffff', coreSize, 0.68, sc.color);
        core.position.copy(pos);
        this.group.add(core);
        this.glows.push(core);
        this.glowBaseSizes.push(coreSize);

        addVolumetricHalo(this.filamentGroup, pos, new THREE.Color(sc.color), size * 1.45, 0.2);

        const idx = webNodes.length;
        nodeIndexById.set(sc.id, idx);
        webNodes.push({
          id: sc.id,
          pos,
          color: new THREE.Color(sc.color),
          major: true,
          radiusMly: sc.radiusMly,
        });
      }

      const pick = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(11, size * 0.52), 12, 12),
        pickMat
      );
      pick.position.copy(pos);
      pick.userData = { pickType: 'supercluster', nodeId: sc.id };
      this.group.add(pick);
      this.pickTargets.push(pick);

      // Member clusters: glowing cores + intra-supercluster filaments + pick targets
      if (!isVoid) {
        const scColor = new THREE.Color(sc.color);
        const memberNodes = getSuperclusterMemberNodes(sc);
        memberNodes.forEach((node, index) => {
          if (index > 0) {
            const memberGlow = createGlowSprite(
              sc.color,
              Math.max(4.2, size * (0.15 + (index % 3) * 0.025)),
              0.42,
              '#ffffff'
            );
            memberGlow.position.copy(node.world);
            this.filamentGroup.add(memberGlow);
            this.glows.push(memberGlow);
            this.glowBaseSizes.push(memberGlow.scale.x);

            // Curved bridge from supercluster core to member cluster
            const curve = addCurvedStrand(
              pos,
              node.world,
              scColor.clone().lerp(new THREE.Color('#ffffff'), 0.35),
              scColor,
              10,
              0.16,
              primaryLinePositions,
              primaryLineColors,
              1.1
            );
            for (let k = 0; k < 28; k++) {
              const t = rand();
              const pt = curve.getPoint(t);
              pt.x += gaussianRandom(rand) * 2.2;
              pt.y += gaussianRandom(rand) * 1.8;
              pt.z += gaussianRandom(rand) * 2.2;
              filamentParticles.push({
                pos: pt,
                color: scColor.clone().lerp(new THREE.Color('#fff5e6'), rand() * 0.55),
                size: 0.35 + rand() * 0.65,
              });
            }
          }

          // Dense galaxy cluster core around each member
          for (let k = 0; k < 55; k++) {
            const pt = new THREE.Vector3(
              node.world.x + gaussianRandom(rand) * 4.5,
              node.world.y + gaussianRandom(rand) * 3.4,
              node.world.z + gaussianRandom(rand) * 4.5
            );
            filamentParticles.push({
              pos: pt,
              color: scColor.clone().lerp(new THREE.Color('#fff5e6'), rand() * 0.65),
              size: 0.4 + rand() * 0.72,
            });
          }

          const memberPick = new THREE.Mesh(
            new THREE.SphereGeometry(Math.max(6, size * 0.18), 10, 10),
            pickMat
          );
          memberPick.position.copy(node.world);
          memberPick.userData = {
            pickType: 'member',
            nodeId: node.member.id,
            superclusterId: sc.id,
          };
          this.group.add(memberPick);
          this.pickTargets.push(memberPick);
        });
      }
    });

    // --- 2. Secondary Web Cluster Nodes Sculpted Around All 3 Void Cavities ---
    const clusterPalette = ['#60a5fa', '#a78bfa', '#f472b6', '#fbbf24', '#38bdf8', '#2dd4bf'];
    for (let i = 0; i < 58; i++) {
      const candidate = new THREE.Vector3();
      for (let attempt = 0; attempt < 16; attempt++) {
        const r = 52 + rand() * 265;
        const th = rand() * Math.PI * 2;
        const ph = Math.acos(2 * rand() - 1);
        candidate.set(
          r * Math.sin(ph) * Math.cos(th),
          r * Math.cos(ph) * 0.76,
          r * Math.sin(ph) * Math.sin(th)
        );
        if (!isInsideAnyVoid(candidate, 1.05)) break;
      }
      pushOutOfVoids(candidate, 8);

      const hex = clusterPalette[i % clusterPalette.length];
      const col = new THREE.Color(hex);
      webNodes.push({ pos: candidate, color: col, major: false });

      const subGlow = createGlowSprite(hex, 5.5 + rand() * 5.5, 0.22);
      subGlow.position.copy(candidate);
      this.filamentGroup.add(subGlow);
      this.glows.push(subGlow);
      this.glowBaseSizes.push(subGlow.scale.x);
    }

    // --- 3. Explicit Supercluster Highway Bridges + k-NN Cosmic Web Filaments ---
    const connected = new Set<string>();
    const connectPair = (i: number, j: number, isHighway = false) => {
      if (i === j || i < 0 || j < 0) return;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (connected.has(key)) return;
      connected.add(key);

      const nodeA = webNodes[i];
      const nodeB = webNodes[j];
      const isMajorLink = isHighway || nodeA.major || nodeB.major;

      const curve = addCurvedStrand(
        nodeA.pos,
        nodeB.pos,
        nodeA.color,
        nodeB.color,
        isMajorLink ? 24 : 16,
        isMajorLink ? 0.16 : 0.19,
        primaryLinePositions,
        primaryLineColors,
        isMajorLink ? 1.15 : 0.85
      );

      // Braided secondary wispy strands + volumetric DataTexture filament halos
      const strandCount = isHighway ? 3 : isMajorLink ? 2 : 1;
      if (isHighway) {
        for (const t of [0.25, 0.5, 0.75]) {
          addVolumetricHalo(
            this.filamentGroup,
            curve.getPoint(t),
            nodeA.color.clone().lerp(nodeB.color, t),
            34,
            0.16
          );
        }
      } else if (isMajorLink) {
        addVolumetricHalo(
          this.filamentGroup,
          curve.getPoint(0.5),
          nodeA.color.clone().lerp(nodeB.color, 0.5),
          24,
          0.12
        );
      }
      for (let b = 0; b < strandCount; b++) {
        const wCurve = addCurvedStrand(
          nodeA.pos,
          nodeB.pos,
          nodeA.color,
          nodeB.color,
          14,
          0.26,
          wispyLinePositions,
          wispyLineColors,
          0.62
        );
        const wParticleCount = isMajorLink ? 28 : 14;
        for (let k = 0; k < wParticleCount; k++) {
          const t = rand();
          const p = wCurve.getPoint(t);
          p.x += gaussianRandom(rand) * 2.5;
          p.y += gaussianRandom(rand) * 2.0;
          p.z += gaussianRandom(rand) * 2.5;
          if (isInsideAnyVoid(p, 0.92)) continue;
          filamentParticles.push({
            pos: p,
            color: nodeA.color.clone().lerp(nodeB.color, t),
            size: 0.3 + rand() * 0.55,
          });
        }
      }

      const pCount = isHighway ? 115 : isMajorLink ? 78 : 42;
      for (let k = 0; k < pCount; k++) {
        const t = rand();
        const p = curve.getPoint(t);
        const spread = 2.2 + Math.sin(t * Math.PI) * 4.2;
        p.x += gaussianRandom(rand) * spread;
        p.y += gaussianRandom(rand) * spread * 0.85;
        p.z += gaussianRandom(rand) * spread;
        if (isInsideAnyVoid(p, 0.9)) continue;
        const col = nodeA.color.clone().lerp(nodeB.color, t);
        if (rand() < 0.25) col.lerp(new THREE.Color('#ffffff'), 0.5);
        filamentParticles.push({
          pos: p,
          color: col,
          size: 0.35 + rand() * 0.75,
        });
      }
    };

    const highways: Array<[string, string]> = [
      ['laniakea', 'shapley'],
      ['laniakea', 'perseus_pisces'],
      ['laniakea', 'coma'],
      ['laniakea', 'vela_supercluster'],
      ['laniakea', 'sculptor_supercluster'],
      ['coma', 'hercules_supercluster'],
      ['coma', 'leo_supercluster'],
      ['perseus_pisces', 'pisces_cetus'],
      ['sculptor_supercluster', 'horologium_reticulum'],
      ['shapley', 'saraswati'],
      ['vela_supercluster', 'horologium_reticulum'],
    ];
    highways.forEach(([aId, bId]) => {
      const ia = nodeIndexById.get(aId);
      const ib = nodeIndexById.get(bId);
      if (ia !== undefined && ib !== undefined) {
        connectPair(ia, ib, true);
      }
    });

    webNodes.forEach((nodeA, i) => {
      const kNearest = nodeA.major ? 5 : 3;
      const dists = webNodes
        .map((n, j) => ({ j, d: nodeA.pos.distanceTo(n.pos) }))
        .filter((e) => e.j !== i && e.d < 235)
        .sort((a, b) => a.d - b.d)
        .slice(0, kNearest);
      dists.forEach(({ j }) => connectPair(i, j, false));

      // Dense galaxy swarms inside each supercluster / web node
      const nodeCount = nodeA.major ? 220 : 45;
      const spread = nodeA.major ? 13 : 5.8;
      for (let k = 0; k < nodeCount; k++) {
        const p = new THREE.Vector3(
          nodeA.pos.x + gaussianRandom(rand) * spread,
          nodeA.pos.y + gaussianRandom(rand) * spread * 0.75,
          nodeA.pos.z + gaussianRandom(rand) * spread
        );
        if (isInsideAnyVoid(p, 0.9)) continue;
        const col = nodeA.color.clone().lerp(new THREE.Color('#fff5e6'), rand() * 0.55);
        filamentParticles.push({ pos: p, color: col, size: 0.4 + rand() * 0.82 });
      }
    });

    if (primaryLinePositions.length > 0) {
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.Float32BufferAttribute(primaryLinePositions, 3));
      pGeo.setAttribute('color', new THREE.Float32BufferAttribute(primaryLineColors, 3));
      const pLines = new THREE.LineSegments(
        pGeo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.25,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      pLines.frustumCulled = false;
      this.filamentGroup.add(pLines);
    }

    if (wispyLinePositions.length > 0) {
      const wGeo = new THREE.BufferGeometry();
      wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wispyLinePositions, 3));
      wGeo.setAttribute('color', new THREE.Float32BufferAttribute(wispyLineColors, 3));
      const wLines = new THREE.LineSegments(
        wGeo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.11,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      wLines.frustumCulled = false;
      this.filamentGroup.add(wLines);
    }

    if (filamentParticles.length > 0) {
      const data = buildStarData(filamentParticles.length, (i) => ({
        pos: [filamentParticles[i].pos.x, filamentParticles[i].pos.y, filamentParticles[i].pos.z],
        color: filamentParticles[i].color,
        size: filamentParticles[i].size,
        seed: rand(),
      }));
      const { points, material } = createStarPoints(data, 0.85);
      this.particleMaterial = material;
      this.filamentGroup.add(points);
    }

    // --- 4. Void Cavities (Boötes Void, Local Void, Sculptor Void) ---
    voids.forEach((vd) => {
      const voidShell = new THREE.Mesh(
        new THREE.IcosahedronGeometry(vd.radius, 2),
        new THREE.MeshBasicMaterial({
          color: vd.color,
          wireframe: true,
          transparent: true,
          opacity: vd.id === 'bootes_void' ? 0.075 : 0.06,
          depthWrite: false,
        })
      );
      voidShell.position.copy(vd.center);
      this.filamentGroup.add(voidShell);

      if (vd.id !== 'bootes_void') {
        const voidMist = createGlowSprite('#475569', vd.radius * 0.65, 0.1);
        voidMist.position.copy(vd.center);
        this.filamentGroup.add(voidMist);
        this.glows.push(voidMist);
        this.glowBaseSizes.push(vd.radius * 0.65);
      }
    });

    this.group.add(this.filamentGroup);

    // --- 5. Great Attractor + Shapley Gravitational Flow Streams ---
    const laniakea = allSuperclusters.find((s) => s.id === 'laniakea');
    const shapley = allSuperclusters.find((s) => s.id === 'shapley');
    const attractorTarget = laniakea
      ? new THREE.Vector3(...laniakea.position).add(new THREE.Vector3(18, -8, 12))
      : new THREE.Vector3(18, -8, 12);
    const shapleyTarget = shapley
      ? new THREE.Vector3(...shapley.position)
      : new THREE.Vector3(180, 45, -90);
    const localVoidCenter = voids[1].center;

    const flowLinePos: number[] = [];
    const flowLineCol: number[] = [];
    const addFlowStream = (
      start: THREE.Vector3,
      end: THREE.Vector3,
      cStartHex: string,
      cEndHex: string
    ) => {
      const delta = end.clone().sub(start);
      const len = delta.length();
      const { u, v } = orthogonalBasis(len > 1e-4 ? delta.clone().divideScalar(len) : new THREE.Vector3(1, 0, 0));
      const cp1 = start
        .clone()
        .lerp(end, 0.34)
        .addScaledVector(u, gaussianRandom(rand) * len * 0.1)
        .addScaledVector(v, gaussianRandom(rand) * len * 0.08);
      const cp2 = start
        .clone()
        .lerp(end, 0.68)
        .addScaledVector(u, gaussianRandom(rand) * len * 0.08)
        .addScaledVector(v, gaussianRandom(rand) * len * 0.06);
      const curve = new THREE.CubicBezierCurve3(start, cp1, cp2, end);
      this.flowCurves.push(curve);
      addVolumetricHalo(
        this.flowGroup,
        curve.getPoint(0.55),
        new THREE.Color(cStartHex).lerp(new THREE.Color(cEndHex), 0.55),
        18,
        0.09
      );

      const linePts = curve.getPoints(32);
      const cStart = new THREE.Color(cStartHex);
      const cEnd = new THREE.Color(cEndHex);
      const cTmp = new THREE.Color();
      for (let k = 1; k < linePts.length; k++) {
        const p0 = linePts[k - 1];
        const p1 = linePts[k];
        cTmp.copy(cStart).lerp(cEnd, (k - 1) / (linePts.length - 1));
        const r0 = cTmp.r, g0 = cTmp.g, b0 = cTmp.b;
        cTmp.copy(cStart).lerp(cEnd, k / (linePts.length - 1));
        flowLinePos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
        flowLineCol.push(r0, g0, b0, cTmp.r, cTmp.g, cTmp.b);
      }
    };

    // Basin A: Laniakea -> Great Attractor streamlines
    for (let i = 0; i < 20; i++) {
      const th = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const ph = Math.acos(2 * rand() - 1);
      const r = 65 + rand() * 82;
      const start = new THREE.Vector3(
        attractorTarget.x + r * Math.sin(ph) * Math.cos(th),
        attractorTarget.y + r * Math.cos(ph) * 0.65,
        attractorTarget.z + r * Math.sin(ph) * Math.sin(th)
      );
      addFlowStream(start, attractorTarget, '#38bdf8', '#fbbf24');
    }

    // Basin B: Great Attractor / Local Supercluster -> Shapley Concentration bulk flow
    for (let i = 0; i < 14; i++) {
      const offset = new THREE.Vector3(
        gaussianRandom(rand) * 42,
        gaussianRandom(rand) * 28,
        gaussianRandom(rand) * 42
      );
      const start = attractorTarget.clone().add(offset);
      addFlowStream(start, shapleyTarget, '#fbbf24', '#fb7185');
    }

    // Basin C: Local Void outward repulsion arcs
    for (let i = 0; i < 8; i++) {
      const th = (i / 8) * Math.PI * 2;
      const dir = new THREE.Vector3(Math.cos(th), (rand() - 0.5) * 0.6, Math.sin(th)).normalize();
      const start = localVoidCenter.clone().addScaledVector(dir, 14);
      const end = localVoidCenter.clone().addScaledVector(dir, 66);
      addFlowStream(start, end, '#64748b', '#38bdf8');
    }

    if (flowLinePos.length > 0) {
      const fGeo = new THREE.BufferGeometry();
      fGeo.setAttribute('position', new THREE.Float32BufferAttribute(flowLinePos, 3));
      fGeo.setAttribute('color', new THREE.Float32BufferAttribute(flowLineCol, 3));
      const flowLines = new THREE.LineSegments(
        fGeo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flowLines.frustumCulled = false;
      this.flowGroup.add(flowLines);
    }

    const tracerTotal = this.flowCurves.length * 9;
    this.flowTracerPhases = new Float32Array(tracerTotal);
    this.flowTracerCurves = new Uint16Array(tracerTotal);
    const tracerData = buildStarData(tracerTotal, (idx) => {
      const cIdx = idx % this.flowCurves.length;
      const phase = rand();
      this.flowTracerCurves[idx] = cIdx;
      this.flowTracerPhases[idx] = phase;
      const p = this.flowCurves[cIdx].getPoint(phase);
      const isShapleyStream = cIdx >= 20 && cIdx < 34;
      return {
        pos: [p.x, p.y, p.z],
        color: new THREE.Color(isShapleyStream ? '#fda4af' : phase > 0.6 ? '#fde68a' : '#7dd3fc'),
        size: 0.9 + rand() * 0.5,
        seed: rand(),
      };
    });
    const tracers = createStarPoints(tracerData, 1.35);
    this.flowTracerPoints = tracers.points;
    this.flowTracerMaterial = tracers.material;
    this.flowGroup.add(tracers.points);
    this.group.add(this.flowGroup);

    // --- 6. Dark Matter Halos enveloping ALL non-void superclusters & major web nodes ---
    allSuperclusters
      .filter((s) => !s.id.includes('void'))
      .forEach((sc) => {
        const dmHalo = createGlowSprite('#7c3aed', 32 + sc.radiusMly * 0.16, 0.28, '#a855f7');
        dmHalo.position.set(...sc.position);
        this.darkMatterGroup.add(dmHalo);
      });
    webNodes
      .filter((wn) => !wn.major)
      .slice(0, 24)
      .forEach((wn) => {
        const subDm = createGlowSprite('#6366f1', 18, 0.22, '#818cf8');
        subDm.position.copy(wn.pos);
        this.darkMatterGroup.add(subDm);
      });
    this.darkMatterGroup.visible = false;
    this.group.add(this.darkMatterGroup);
  }

  public build(): void {
    // Static layer.
  }

  public update(dt: number, state: AppState): void {
    if (!this.visible) return;
    const ageNorm = THREE.MathUtils.clamp(state.cosmicAge / 13.8, 0, 1);
    const expansionScale = 0.65 + 0.35 * Math.pow(Math.max(0.05, ageNorm), 0.6);
    const maturity = THREE.MathUtils.smoothstep(state.cosmicAge, 0.15, 2.5);

    this.group.scale.setScalar(expansionScale);
    this.group.rotation.y += dt * 0.008 * Math.min(state.rotationSpeed, 6);
    this.filamentGroup.visible = state.layers.cosmicWeb && maturity > 0.02;
    this.flowGroup.visible = state.layers.flowLines && maturity > 0.08;
    this.darkMatterGroup.visible = state.layers.darkMatter && maturity > 0.05;

    const pointScale =
      0.16 * window.innerHeight * Math.min(window.devicePixelRatio || 1, 2) * densityPointScale(state.density);

    if (this.particleMaterial) {
      this.particleMaterial.uniforms.uTime.value = state.elapsedTime;
      this.particleMaterial.uniforms.uScale.value = pointScale;
      this.particleMaterial.uniforms.uBrightness.value =
        densityBrightness(state.density) * (0.2 + 0.8 * maturity);
    }

    if (this.flowTracerPoints && this.flowTracerMaterial && this.flowGroup.visible) {
      const posAttr = this.flowTracerPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const tmpPt = new THREE.Vector3();
      const flowAdvance = state.isPlaying ? dt * 0.14 * Math.min(state.rotationSpeed, 4) : 0;
      for (let i = 0; i < this.flowTracerPhases.length; i++) {
        let p = this.flowTracerPhases[i] + flowAdvance;
        if (p > 1) p -= 1;
        this.flowTracerPhases[i] = p;
        this.flowCurves[this.flowTracerCurves[i]].getPoint(p, tmpPt);
        const off = i * 3;
        arr[off] = tmpPt.x;
        arr[off + 1] = tmpPt.y;
        arr[off + 2] = tmpPt.z;
      }
      posAttr.needsUpdate = true;
      this.flowTracerMaterial.uniforms.uTime.value = state.elapsedTime;
      this.flowTracerMaterial.uniforms.uScale.value = pointScale;
    }

    const pulse = 1 + Math.sin(state.elapsedTime * 0.8) * 0.06;
    this.glows.forEach((g, i) => {
      const base = this.glowBaseSizes[i] || 1;
      g.scale.set(
        base * pulse * Math.max(0.25, maturity),
        base * pulse * Math.max(0.25, maturity),
        1
      );
    });
  }

  public dispose(): void {
    this.group.clear();
    this.glows = [];
    this.glowBaseSizes = [];
  }
}
