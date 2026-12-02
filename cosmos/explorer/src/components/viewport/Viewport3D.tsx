import { Canvas } from '@react-three/fiber';
import { AdaptiveDpr, Html, Preload } from '@react-three/drei';
import { Suspense, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { useExplorer } from '@/state/explorer';
import { useAllObjects } from '@/data/queries';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { objectForFrame } from '@/lib/frameTransform';
import { comovingDistanceMpc, PARAM_SETS } from '@/lib/cosmology';
import { formatMpc } from '@/lib/format';
import { lodBudget, selectLOD } from '@/lib/lod';
import { EvidenceBadge } from '@/components/ui/Badge';
import { GalaxyLayer } from './layers/GalaxyLayer';
import { ClusterLayer } from './layers/ClusterLayer';
import { FilamentLayer } from './layers/FilamentLayer';
import { VoidLayer } from './layers/VoidLayer';
import { CMBSphere } from './layers/CMBSphere';
import { SceneSetup } from './SceneSetup';
import type { CosmicObject } from '@/types/cosmos';

export const OBSERVABLE_RADIUS_MPC = 14250; // ~46.5 Gly comoving radius (~93 Gly diameter)
export const CMB_RADIUS_MPC = 13880;        // z ≈ 1090 last-scattering surface

const EPOCH_RING_SPECS: Array<{
  z: number;
  label: string;
  angleDeg: number;
  color: string;
}> = [
  { z: 0.5, label: 'z=0.5', angleDeg: -105, color: '#38bdf8' },
  { z: 1.5, label: 'z=1.5', angleDeg: -45, color: '#818cf8' },
  { z: 3, label: 'z=3', angleDeg: -14, color: '#a78bfa' },
  { z: 6, label: 'z=6', angleDeg: 28, color: '#f59e0b' },
  { z: 10, label: 'z=10', angleDeg: -4, color: '#fb7185' },
];

const GLOBAL_PIN_IDS = [
  'hercules-crb-wall',
  'huge-lqg',
  'giant-arc',
  'boss-great-wall',
  'sloan-great-wall',
  'south-pole-wall',
  'gn-z11',
  'jades-gs-z14-0',
];

const MID_PIN_IDS = [
  'shapley',
  'saraswati-supercluster',
  'bullet-cluster',
  'el-gordo',
  'eridanus-supervoid',
  'kbc-void',
  'sloan-great-wall',
  'boss-great-wall',
];

const LOCAL_PIN_IDS = [
  'virgo',
  'laniakea',
  'ga',
  'perseus-pisces',
  'coma',
  'shapley',
  'm31',
  'centaurus-a',
  'local-void',
  'boötes-void',
];

export function Viewport3D() {
  const layers = useExplorer((s) => s.layers);
  const filters = useExplorer((s) => s.filters);
  const selectedId = useExplorer((s) => s.selectedId);
  const hoveredId = useExplorer((s) => s.hoveredId);
  const select = useExplorer((s) => s.select);
  const hover = useExplorer((s) => s.hover);
  const setCamera = useExplorer((s) => s.setCamera);
  const setScale = useExplorer((s) => s.setScale);
  const cameraDistance = useExplorer((s) => {
    const [x, y, z] = s.camera.position;
    const [tx, ty, tz] = s.camera.target;
    return Math.hypot(x - tx, y - ty, z - tz);
  });
  const { data, isPending } = useAllObjects();
  const tileObjects = useExplorer((s) => s.tileObjects);
  const reducedMotion = useReducedMotion();

  const frame = useExplorer((s) => s.frame);
  const mode = useExplorer((s) => s.mode);
  const epochZ = useExplorer((s) => s.epochZ);
  const cosmicWebOn = layers['cosmic-web'].visible;
  const filamentsOn = layers.filaments.visible;

  const epochShells = useMemo(() => {
    const p18 = PARAM_SETS.Planck18!;
    return [
      ...EPOCH_RING_SPECS.map((s) => ({
        ...s,
        r: comovingDistanceMpc(s.z, p18),
      })),
      { z: 1090, label: 'CMB z=1090', angleDeg: 40, color: '#fbbf24', r: CMB_RADIUS_MPC },
      { z: -1, label: 'দিগন্ত 14.25 Gpc', angleDeg: 8, color: '#38bdf8', r: OBSERVABLE_RADIUS_MPC },
    ];
  }, []);

  // Source positionMpc remains comoving. objectForFrame returns render-only
  // coordinates; the layers interpolate between them over ~900 ms.
  const objects = useMemo(() => {
    const all = [...(data ?? []), ...tileObjects];
    // epochZ=0 means "today" (full light-cone); otherwise z-cut (Time Lab).
    return all
      .filter((o) => epochZ === 0 || (o.redshift?.value ?? 0) <= epochZ)
      .map((o) => objectForFrame(o, frame));
  }, [data, tileObjects, frame, epochZ]);

  const visible = useMemo(() => {
    return objects.filter((o) => {
      if (!cosmicWebOn && (o.id.startsWith('sim-web-') || o.id.startsWith('sim-void-'))) {
        return false;
      }
      if (filters.survey && o.survey !== filters.survey) return false;
      if (filters.types.length && !filters.types.includes(o.type)) return false;
      if (filters.evidence.length && !filters.evidence.includes(o.evidence)) return false;
      if (filters.maxRedshift !== undefined) {
        const z = o.redshift?.value;
        // Unknown redshift cannot be proven inside the requested shell.
        if (z === undefined || z > filters.maxRedshift) return false;
      }
      return true;
    });
  }, [objects, filters, cosmicWebOn]);

  const hoveredObj = useMemo(
    () => (hoveredId ? objects.find((o) => o.id === hoveredId) ?? null : null),
    [objects, hoveredId],
  );
  const selectedObj = useMemo(
    () => (selectedId ? objects.find((o) => o.id === selectedId) ?? null : null),
    [objects, selectedId],
  );

  const galaxyCandidates = useMemo(
    () => visible.filter((o) => o.type === 'galaxy'), [visible]);
  const rankedGalaxies = useMemo(
    () => galaxyCandidates.length > 250_000
      ? selectLOD(galaxyCandidates, 250_000) : galaxyCandidates,
    [galaxyCandidates]);
  const pickable = useMemo(() => {
    const budget = lodBudget(galaxyCandidates.length, cameraDistance);
    return budget >= galaxyCandidates.length ? galaxyCandidates : rankedGalaxies.slice(0, budget);
  }, [galaxyCandidates, rankedGalaxies, cameraDistance]);

  const handlePick = useCallback(
    (obj: CosmicObject | null) => {
      select(obj?.id ?? null);
    },
    [select]
  );

  const handleHover = useCallback(
    (obj: CosmicObject | null) => hover(obj?.id ?? null),
    [hover]
  );

  const jumpScale = useCallback(
    (pos: [number, number, number], scaleMpc: number) => {
      setScale(scaleMpc);
      setCamera({ position: pos, target: [0, 0, 0] });
    },
    [setCamera, setScale]
  );

  return (
    <div className="absolute inset-0">
      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: [21000, 13000, 32500], fov: 45, near: 4, far: 180_000 }}
        onPointerMissed={() => handlePick(null)}
        onCreated={({ raycaster }) => {
          raycaster.params.Points.threshold = window.matchMedia('(pointer: coarse)').matches ? 8 : 4;
        }}
      >
        <color attach="background" args={['#05070D']} />
        <fog attach="fog" args={['#05070D', 65000, 145000]} />
        <SceneSetup
          onCameraChanged={(c) => setCamera(c)}
          onStartClock={() => {}}
          reducedMotion={reducedMotion}
        />
        <AdaptiveDpr pixelated />
        <Suspense fallback={null}>
          {layers['observable-boundary'].visible && (
            <group>
              <mesh>
                <sphereGeometry args={[OBSERVABLE_RADIUS_MPC, 36, 24]} />
                <meshBasicMaterial
                  color="#1E4B75"
                  wireframe
                  transparent
                  opacity={Math.max(0.13, layers['observable-boundary'].opacity)}
                  fog={false}
                />
              </mesh>
              {/* Subtle vertical meridian ring for clear 3D horizon volume */}
              <mesh rotation={[0, Math.PI / 4, 0]}>
                <ringGeometry args={[OBSERVABLE_RADIUS_MPC * 0.997, OBSERVABLE_RADIUS_MPC, 128]} />
                <meshBasicMaterial
                  color="#1E4B75"
                  transparent
                  opacity={0.22}
                  side={THREE.DoubleSide}
                  fog={false}
                />
              </mesh>

              {/* Redshift epoch shells: z=0.5, 1.5, 3, 6, 10, CMB z=1090, horizon */}
              {epochShells.map((shell) => {
                const isHorizon = shell.z < 0;
                const isCmb = shell.z === 1090;
                const rad = (shell.angleDeg * Math.PI) / 180;
                const showLabel =
                  (shell.z === 0.5 && cameraDistance > 900 && cameraDistance < 28000) ||
                  (shell.z >= 1.5 && cameraDistance > 4500) ||
                  ((isCmb || isHorizon) && cameraDistance > 9000);
                return (
                  <group key={shell.label}>
                    <mesh rotation={[Math.PI / 2, 0, 0]}>
                      <ringGeometry args={[shell.r * 0.9965, shell.r, 128]} />
                      <meshBasicMaterial
                        color={shell.color}
                        transparent
                        opacity={isHorizon ? 0.34 : isCmb ? 0.28 : 0.17}
                        side={THREE.DoubleSide}
                        fog={false}
                      />
                    </mesh>
                    {showLabel && (
                      <Html
                        position={[Math.cos(rad) * shell.r, 0, Math.sin(rad) * shell.r]}
                        center
                        className="pointer-events-none"
                      >
                        <span
                          className="rounded border border-border-subtle/80 bg-base/85 px-1.5 py-0.5 text-[9px] font-mono whitespace-nowrap"
                          style={{ color: shell.color }}
                        >
                          {shell.label}
                        </span>
                      </Html>
                    )}
                  </group>
                );
              })}
            </group>
          )}

          {/* Observer marker (Milky Way origin; extragalactic scope renders point only) */}
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[Math.max(6, Math.min(95, cameraDistance * 0.0045)), 16, 16]} />
            <meshBasicMaterial color="#fde047" fog={false} />
          </mesh>

          {filamentsOn && (
            <FilamentLayer
              objects={visible}
              opacity={Math.min(1, layers.filaments.opacity * (cosmicWebOn ? 0.72 + 0.52 * layers['cosmic-web'].opacity : 1.0))}
              transitionKey={frame}
              reducedMotion={reducedMotion}
              includeSimulated={cosmicWebOn}
            />
          )}

          {layers.superclusters.visible && (
            <>
              <ClusterLayer
                objects={visible}
                opacity={layers.superclusters.opacity}
                type="supercluster"
                transitionKey={frame}
                reducedMotion={reducedMotion}
              />
              <ClusterLayer
                objects={visible}
                opacity={layers.superclusters.opacity}
                type="great-wall"
                transitionKey={frame}
                reducedMotion={reducedMotion}
              />
            </>
          )}
          {layers['clusters-groups'].visible && (
            <>
              <ClusterLayer
                objects={visible}
                opacity={layers['clusters-groups'].opacity}
                type="cluster"
                transitionKey={frame}
                reducedMotion={reducedMotion}
              />
              <ClusterLayer
                objects={visible}
                opacity={layers['clusters-groups'].opacity}
                type="group"
                transitionKey={frame}
                reducedMotion={reducedMotion}
              />
            </>
          )}

          {layers.voids.visible && (
            <VoidLayer
              objects={visible}
              opacity={layers.voids.opacity}
              transitionKey={frame}
              reducedMotion={reducedMotion}
            />
          )}

          {layers.galaxies.visible && (
            <GalaxyLayer
              objects={pickable}
              opacity={layers.galaxies.opacity}
              onPick={handlePick}
              onHover={handleHover}
              transitionKey={frame}
              reducedMotion={reducedMotion}
            />
          )}

          {layers.cmb.visible && (
            <CMBSphere radius={CMB_RADIUS_MPC} opacity={layers.cmb.opacity} />
          )}

          {(layers['survey-footprint'].visible || !!filters.survey) && (
            <SurveyFootprint3D
              opacity={layers['survey-footprint'].opacity}
              activeSurvey={filters.survey ?? null}
            />
          )}

          <LandmarkPins
            objects={visible}
            cameraDistance={cameraDistance}
            selectedId={selectedId}
            hoveredId={hoveredId}
          />
          <Preload all />
        </Suspense>
      </Canvas>

      {isPending && (
        <div className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 rounded-md border border-border-subtle bg-elevated/70 px-3 py-1 text-xs text-ink-subtle animate-pulse">
          ডেটা লোড হচ্ছে…
        </div>
      )}

      <LegendOverlay cameraDistance={cameraDistance} />

      {(hoveredObj || selectedObj) && (
        <ViewportTelemetryBadge object={(hoveredObj ?? selectedObj)!} isHover={!!hoveredObj} />
      )}

      <div
        role="group"
        aria-label="স্কেল দ্রুত নির্বাচন"
        className={`absolute right-3 top-14 z-10 flex flex-col items-stretch gap-1 rounded-md border border-border-subtle bg-panel/85 p-1.5 text-[11px] backdrop-blur ${mode === 'comoving' ? 'md:top-10' : 'md:top-3'}`}
      >
        <button
          type="button"
          onClick={() => jumpScale([21000, 13000, 32500], OBSERVABLE_RADIUS_MPC)}
          className="rounded-sm border border-accent/40 bg-accent/15 px-2.5 py-1 text-left font-medium text-accent hover:bg-accent/25"
        >
          🌌 সম্পূর্ণ মহাবিশ্ব (১৪.২ Gpc)
        </button>
        <button
          type="button"
          onClick={() => jumpScale([3400, 2200, 4800], 4500)}
          className="rounded-sm border border-border-subtle bg-base/70 px-2.5 py-1 text-left text-ink-subtle hover:border-accent/40 hover:text-ink"
        >
          🧱 গ্রেট ওয়াল ও উচ্চ-z (৪.৫ Gpc)
        </button>
        <button
          type="button"
          onClick={() => jumpScale([240, 150, 360], 250)}
          className="rounded-sm border border-border-subtle bg-base/70 px-2.5 py-1 text-left text-ink-subtle hover:border-accent/40 hover:text-ink"
        >
          📍 স্থানীয় সুপারক্লাস্টার (২৫০ Mpc)
        </button>
      </div>
    </div>
  );
}

function LandmarkPins({
  objects,
  cameraDistance,
  selectedId,
  hoveredId,
}: {
  objects: CosmicObject[];
  cameraDistance: number;
  selectedId: string | null;
  hoveredId: string | null;
}) {
  const pins = useMemo(() => {
    const tierIds = cameraDistance > 7500
      ? GLOBAL_PIN_IDS
      : cameraDistance > 1200
        ? MID_PIN_IDS
        : LOCAL_PIN_IDS;
    const minSep = Math.max(20, cameraDistance * 0.085);
    const chosen: CosmicObject[] = [];
    const byId = new Map(objects.map((o) => [o.id, o]));

    for (const id of tierIds) {
      if (id === selectedId || id === hoveredId) continue;
      const obj = byId.get(id);
      if (!obj) continue;
      const tooClose = chosen.some((c) => {
        const d = Math.hypot(
          c.positionMpc.x - obj.positionMpc.x,
          c.positionMpc.y - obj.positionMpc.y,
          c.positionMpc.z - obj.positionMpc.z,
        );
        return d < minSep;
      });
      if (tooClose) continue;
      chosen.push(obj);
      if (chosen.length >= 6) break;
    }
    return chosen;
  }, [objects, cameraDistance, selectedId, hoveredId]);

  return (
    <group>
      {pins.map((o) => {
        const dist = o.distanceMpc?.value
          ?? Math.hypot(o.positionMpc.x, o.positionMpc.y, o.positionMpc.z);
        return (
          <Html
            key={`pin-${o.id}`}
            position={[o.positionMpc.x, o.positionMpc.y + (o.radiusMpc ?? 15) * 0.4, o.positionMpc.z]}
            center
            className="pointer-events-none"
          >
            <div className="rounded border border-border-subtle/80 bg-panel/80 px-1.5 py-0.5 text-[9px] text-ink shadow backdrop-blur whitespace-nowrap">
              <span className="font-medium">{o.name.split(' (')[0]}</span>
              <span className="ml-1 text-ink-muted">
                {o.redshift && o.redshift.value >= 0.1
                  ? `z=${o.redshift.value.toFixed(1)}`
                  : formatMpc(dist)}
              </span>
            </div>
          </Html>
        );
      })}
    </group>
  );
}

function ViewportTelemetryBadge({ object, isHover }: { object: CosmicObject; isHover: boolean }) {
  const dist = object.distanceMpc?.value
    ?? Math.hypot(object.positionMpc.x, object.positionMpc.y, object.positionMpc.z);
  return (
    <div className="pointer-events-none absolute bottom-28 left-3 z-10 hidden max-w-xs rounded-md border border-border-strong bg-panel/90 px-3 py-2 text-[11px] shadow-lg backdrop-blur md:block">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wider text-ink-muted">
          {isHover ? 'হোভারকৃত বস্তু' : 'নির্বাচিত বস্তু'} · {object.type}
        </span>
        <EvidenceBadge kind={object.evidence} />
      </div>
      <div className="mt-1 font-semibold text-ink">{object.name}</div>
      <div className="mt-0.5 text-ink-subtle">
        দূরত্ব: {formatMpc(dist)}
        {object.redshift ? ` · z = ${object.redshift.value.toFixed(3)}` : ''}
      </div>
    </div>
  );
}

function LegendOverlay({ cameraDistance }: { cameraDistance: number }) {
  const mode = useExplorer((s) => s.mode);
  const frame = useExplorer((s) => s.frame);
  return (
    <div className={`pointer-events-none absolute left-3 top-14 hidden max-w-sm rounded-md border border-border-subtle bg-panel/75 px-3 py-2 text-[11px] text-ink-subtle backdrop-blur md:block ${mode === 'comoving' ? 'md:top-10' : 'md:top-3'}`}>
      <div className="mb-1 font-medium text-ink">
        দৃশ্যমান মহাবিশ্ব (ব্যাসার্ধ ১৪.২৫ Gpc ≈ ৪৬.৫ Gly)
      </div>
      <div>{frame === 'lightcone'
        ? 'Observed (light-cone): known vₗₒₛ-এ RSD; velocity নেই — অজানা, তাই অবস্থান অপরিবর্তিত'
        : 'Comoving-now পুনর্গঠন — টেলিস্কোপের প্রত্যক্ষ দৃশ্য নয়'}</div>
      <div className="mt-1 text-ink-muted">
        মোড: {mode === '3d' ? '3D' : mode} · ফ্রেম: {frame} · ক্যামেরা: {Math.round(cameraDistance).toLocaleString('en-US')} Mpc
      </div>
    </div>
  );
}

function SurveyFootprint3D({ opacity, activeSurvey }: { opacity: number; activeSurvey: string | null }) {
  const { positions, colors } = useMemo(() => {
    const r = 9500;
    const boxes: Array<{ id: string; raMin: number; raMax: number; decMin: number; decMax: number; hex: string }> = [
      { id: 'SDSS DR17', raMin: 110, raMax: 260, decMin: -5, decMax: 68, hex: '#38BDF8' },
      { id: 'DESI DR1', raMin: 110, raMax: 270, decMin: -10, decMax: 75, hex: '#A78BFA' },
    ];
    const pts: number[] = [];
    const cols: number[] = [];
    const sph = (raDeg: number, decDeg: number, dist: number): [number, number, number] => {
      const ra = (raDeg * Math.PI) / 180;
      const dec = (decDeg * Math.PI) / 180;
      return [
        dist * Math.cos(dec) * Math.cos(ra),
        dist * Math.cos(dec) * Math.sin(ra),
        dist * Math.sin(dec),
      ];
    };
    const pushSeg = (a: [number, number, number], b: [number, number, number], c: THREE.Color) => {
      pts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      cols.push(c.r, c.g, c.b, c.r, c.g, c.b);
    };

    for (const box of boxes) {
      if (activeSurvey && box.id !== activeSurvey) continue;
      const col = new THREE.Color(box.hex);
      const corners: [number, number][] = [
        [box.raMin, box.decMin],
        [box.raMax, box.decMin],
        [box.raMax, box.decMax],
        [box.raMin, box.decMax],
      ];
      for (const [ra, dec] of corners) {
        pushSeg([0, 0, 0], sph(ra, dec, r), col);
      }
      const steps = 10;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        const ra0 = box.raMin + (box.raMax - box.raMin) * t0;
        const ra1 = box.raMin + (box.raMax - box.raMin) * t1;
        pushSeg(sph(ra0, box.decMin, r), sph(ra1, box.decMin, r), col);
        pushSeg(sph(ra0, box.decMax, r), sph(ra1, box.decMax, r), col);
        const dec0 = box.decMin + (box.decMax - box.decMin) * t0;
        const dec1 = box.decMin + (box.decMax - box.decMin) * t1;
        pushSeg(sph(box.raMin, dec0, r), sph(box.raMin, dec1, r), col);
        pushSeg(sph(box.raMax, dec0, r), sph(box.raMax, dec1, r), col);
      }
    }
    return { positions: new Float32Array(pts), colors: new Float32Array(cols) };
  }, [activeSurvey]);

  if (positions.length === 0) return null;
  return (
    <lineSegments key={positions.length} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <lineBasicMaterial
        vertexColors
        transparent
        opacity={Math.min(0.85, Math.max(0.28, opacity * 1.8))}
        fog={false}
      />
    </lineSegments>
  );
}
