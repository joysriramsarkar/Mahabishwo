/**
 * Scale 0: Complete Observable Universe (~93 billion light-years diameter).
 *
 * Renders the full spherical cosmological volume out to the Planck CMB / particle
 * horizon (~46.5 Gly radius), with our local supercluster complex glowing in the
 * core, surrounded by organic curved multi-segment cubic-spline cosmic filaments,
 * braided secondary strands, Great Wall / LQG elongated ribbons, sculpted void
 * cavities (KBC, Eridanus Supervoid / Cold Spot, Dipole Repeller), BAO / redshift
 * epoch shells, CMB dipole axis markers, and deep-field quasar beacons.
 */
import * as THREE from 'three';
import { AppState, ObservableStructureData, SceneLayer, SuperclusterData } from '../../core/types';
import { SUPERCLUSTERS, OBSERVABLE_STRUCTURES } from '../../data/cosmicData';
import { EXTRA_OBSERVABLE_STRUCTURES } from '../../data/observableCatalog';
import { EXTRA_SUPERCLUSTERS } from '../../data/cosmicWebCatalog';
import {
  CMB_VERTEX,
  CMB_FRAGMENT,
  HORIZON_SHELL_VERTEX,
  HORIZON_SHELL_FRAGMENT,
} from '../../render/shaders';
import { buildStarData, createStarPoints, createAtmosphere, createGlowSprite } from '../helpers';
import { mulberry32, gaussianRandom, densityBrightness, densityPointScale } from '../../utils/math';
import { buildSuperclusterClouds, type SuperclusterGlow } from '../superclusters';

const SPHERE_RADIUS = 400;
const LOCAL_HUB_SCALE = 0.165;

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

/** Build an orthonormal pair (u, v) perpendicular to segment dir. */
function orthogonalBasis(dir: THREE.Vector3): { u: THREE.Vector3; v: THREE.Vector3 } {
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

    // --- 1. Inner CMB last-scattering backdrop sphere (z ≈ 1090) ---
    const cmbGeo = new THREE.SphereGeometry(SPHERE_RADIUS - 2, 96, 96);
    this.cmbMaterial = new THREE.ShaderMaterial({
      vertexShader: CMB_VERTEX,
      fragmentShader: CMB_FRAGMENT,
      uniforms: {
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
    const shellGeo = new THREE.SphereGeometry(SPHERE_RADIUS + 2, 72, 72);
    this.horizonShellMaterial = new THREE.ShaderMaterial({
      vertexShader: HORIZON_SHELL_VERTEX,
      fragmentShader: HORIZON_SHELL_FRAGMENT,
      uniforms: {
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

    // Subtle CMB Kinematic Dipole Axis passing through the cosmos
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

    // --- 5. Full-Volume Organic 3D Cosmic Web (46.5 Gly radius / 93 Gly diameter) ---
    const rand = mulberry32(90210);

    // Named + procedural void cavities so filaments wrap naturally around cosmic bubbles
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
    // 7 deep-volume procedural void bubbles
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

    // Shared invisible material for structure click spheres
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

        // Brighter near cluster ends, softer wispy saddle in the middle
        const k0 = (0.58 + 0.42 * Math.cos(u0 * Math.PI * 2) * 0.5 + 0.21) * brightScale;
        const k1 = (0.58 + 0.42 * Math.cos(u1 * Math.PI * 2) * 0.5 + 0.21) * brightScale;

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

    // Process all clickable Observable Structures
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

      // Elongated curved ribbons for Great Walls & Large Quasar Groups
      if (isWallOrLqg && pos.lengthSq() > 4) {
        const obsCol = new THREE.Color(obs.color);
        const { u, v } = orthogonalBasis(pos.clone().normalize());
        const tangent = u.clone().addScaledVector(v, (rand() - 0.5) * 0.8).normalize();
        const normal = v.clone().normalize();
        const ribbonHalfLen = Math.min(54, 18 + obs.spanGly * 5.2);
        const knotCount = obs.kind === 'lqg' ? 8 : 7;
        const ribbonPts: THREE.Vector3[] = [];
        for (let k = 0; k < knotCount; k++) {
          const s = (k / (knotCount - 1)) * 2 - 1; // -1..1
          const knot = pos
            .clone()
            .addScaledVector(tangent, s * ribbonHalfLen)
            .addScaledVector(normal, Math.sin(s * Math.PI * 0.85) * ribbonHalfLen * 0.24);
          if (knot.length() > SPHERE_RADIUS - 10) {
            knot.normalize().multiplyScalar(SPHERE_RADIUS - 10);
          }
          ribbonPts.push(knot);

          // Scatter glowing galaxies / quasars around each wall knot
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
            1.15
          );
        }
      }

      // Crisp cross-flare quasar / deep-field beacons for LQGs & Cosmic Dawn / High-z epochs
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

    // Subtle geodesic wireframes + cold mist inside named cosmic void cavities
    voids.forEach((vd) => {
      if (!vd.named) return;
      const cage = new THREE.Mesh(
        new THREE.IcosahedronGeometry(vd.radius, 2),
        new THREE.MeshBasicMaterial({
          color: vd.color,
          wireframe: true,
          transparent: true,
          opacity: 0.065,
          depthWrite: false,
        })
      );
      cage.position.copy(vd.center);
      this.webGroup.add(cage);
    });

    // Generate 245 isotropic 3D cosmic web nodes filling the 93 Gly sphere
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

    // Connect nearest neighbors with smooth 14-segment cubic curves + braided wisps
    const edgeSet = new Set<string>();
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
        const curve = addCurvedStrand(
          nodeA.pos,
          nodeB.pos,
          nodeA.color,
          nodeB.color,
          14,
          0.18,
          primaryLinePositions,
          primaryLineColors,
          nodeA.major || nodeB.major ? 1.05 : 0.85
        );

        // Secondary braided wispy strands so filaments look organic rather than geometric
        const strandLoops = nodeA.major || nodeB.major ? 2 : 1;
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
            0.58
          );
        }

        // Galaxies strung smoothly along the curved filament spine
        const pCount = nodeA.major || nodeB.major ? 32 : 18;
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

      // Cluster knots around each web intersection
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

    // Outer High-z Reionization / Deep Field galaxies up to the sphere rim (respecting voids)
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
        opacity: 0.32,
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
        opacity: 0.16,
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
