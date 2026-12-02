import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { CosmicObject } from '@/types/cosmos';
import { useExplorer } from '@/state/explorer';
import { EvidenceBadge } from '@/components/ui/Badge';
import { formatMpc } from '@/lib/format';
import { easeInOutCubic, FRAME_TRANSITION_MS, transitionProgress } from '@/lib/frameAnimation';
import { AnimatedGroup } from '../useAnimatedTransform';

const WIRE_SPHERE_GEO = new THREE.SphereGeometry(1, 14, 12);
const CORE_SPHERE_GEO = new THREE.SphereGeometry(0.35, 10, 10);
const SIM_NODE_GEO = new THREE.IcosahedronGeometry(0.32, 1);
const ACTIVE_RING_GEO = new THREE.RingGeometry(1.015, 1.045, 48);
const GREAT_WALL_SPINE_GEO = new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.92, -0.24, -0.35),
    new THREE.Vector3(-0.46, 0.14, 0.28),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.48, -0.18, -0.22),
    new THREE.Vector3(0.92, 0.26, 0.34),
  ]),
  28,
  0.055,
  8,
  false,
);
const GREAT_WALL_BRANCH_GEO = new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 0.36, 0.24),
    new THREE.Vector3(-0.18, -0.1, -0.18),
    new THREE.Vector3(0.24, 0.18, 0.22),
    new THREE.Vector3(0.68, -0.34, -0.28),
  ]),
  20,
  0.036,
  6,
  false,
);
const WALL_BEACON_POSITIONS: [number, number, number][] = [
  [-0.92, -0.24, -0.35],
  [-0.46, 0.14, 0.28],
  [0.48, -0.18, -0.22],
  [0.92, 0.26, 0.34],
  [-0.62, 0.36, 0.24],
  [0.68, -0.34, -0.28],
];

interface Props {
  objects: CosmicObject[];
  opacity: number;
  type: 'cluster' | 'group' | 'supercluster' | 'great-wall';
  transitionKey?: string;
  reducedMotion?: boolean;
}

export function ClusterLayer({
  objects,
  opacity,
  type,
  transitionKey = 'initial',
  reducedMotion = false,
}: Props) {
  const setCamera = useExplorer((s) => s.setCamera);
  const select = useExplorer((s) => s.select);
  const hover = useExplorer((s) => s.hover);
  const selectedId = useExplorer((s) => s.selectedId);
  const hoveredId = useExplorer((s) => s.hoveredId);

  const { realNodes, simNodes } = useMemo(() => {
    const filtered = objects.filter((o) => o.type === type);
    const real: CosmicObject[] = [];
    const sim: CosmicObject[] = [];
    for (const o of filtered) {
      if (o.evidence === 'simulated') sim.push(o);
      else real.push(o);
    }
    return { realNodes: real, simNodes: sim };
  }, [objects, type]);

  const activeSim = useMemo(
    () => simNodes.find((o) => o.id === selectedId || o.id === hoveredId) ?? null,
    [simNodes, selectedId, hoveredId],
  );

  return (
    <group>
      {realNodes.map((o) => {
        const r = Math.max(4, o.radiusMpc ?? 25);
        const color =
          type === 'great-wall'
            ? '#F472B6'
            : type === 'supercluster'
              ? '#A78BFA'
              : type === 'group'
                ? '#6EE7A7'
                : '#56D4E8';
        const p = o.positionMpc;
        const focusOffset = Math.max(45, r * 2.4);
        const isActive = selectedId === o.id || hoveredId === o.id;
        const isWall = type === 'great-wall';
        const wireOpacity = (isWall ? 0.10 : 0.17) * opacity;
        const coreOpacity = (isActive ? 0.95 : 0.74) * opacity;

        return (
          <AnimatedGroup
            key={o.id}
            position={[p.x, p.y, p.z]}
            scale={r}
            transitionKey={transitionKey}
            reducedMotion={reducedMotion}
            onClick={(e) => { e.stopPropagation(); select(o.id); }}
            onPointerOver={(e) => { e.stopPropagation(); hover(o.id); }}
            onPointerOut={() => hover(null)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              setCamera({
                position: [p.x + focusOffset, p.y + focusOffset * 0.65, p.z + focusOffset],
                target: [p.x, p.y, p.z],
              });
            }}
          >
            <mesh geometry={WIRE_SPHERE_GEO}>
              <meshBasicMaterial color={color} transparent opacity={wireOpacity} wireframe fog={false} />
            </mesh>
            <mesh geometry={CORE_SPHERE_GEO}>
              <meshBasicMaterial color={color} transparent opacity={coreOpacity} fog={false} />
            </mesh>
            {isWall && (
              <>
                <mesh geometry={GREAT_WALL_SPINE_GEO}>
                  <meshBasicMaterial color={color} transparent opacity={(isActive ? 0.92 : 0.62) * opacity} fog={false} />
                </mesh>
                <mesh geometry={GREAT_WALL_BRANCH_GEO}>
                  <meshBasicMaterial color="#FDE047" transparent opacity={(isActive ? 0.75 : 0.42) * opacity} fog={false} />
                </mesh>
                {WALL_BEACON_POSITIONS.map((bp, bIdx) => (
                  <mesh key={bIdx} geometry={CORE_SPHERE_GEO} position={bp} scale={0.22}>
                    <meshBasicMaterial color="#FDE047" transparent opacity={(isActive ? 0.95 : 0.75) * opacity} fog={false} />
                  </mesh>
                ))}
              </>
            )}
            {isActive && (
              <mesh geometry={ACTIVE_RING_GEO} rotation={[Math.PI / 2, 0, 0]}>
                <meshBasicMaterial color="#FDE047" side={THREE.DoubleSide} transparent opacity={0.6} fog={false} />
              </mesh>
            )}
            {isActive && (
              <Html position={[0, 1.12, 0]} center className="pointer-events-none">
                <LandmarkCallout object={o} />
              </Html>
            )}
          </AnimatedGroup>
        );
      })}

      {simNodes.length > 0 && (
        <SimNodesInstanced
          nodes={simNodes}
          opacity={opacity}
          transitionKey={transitionKey}
          reducedMotion={reducedMotion}
          onPick={(o) => select(o.id)}
          onHover={(o) => hover(o?.id ?? null)}
          onDoubleClick={(o) => {
            const r = Math.max(20, o.radiusMpc ?? 60);
            const off = r * 2.4;
            setCamera({
              position: [o.positionMpc.x + off, o.positionMpc.y + off * 0.65, o.positionMpc.z + off],
              target: [o.positionMpc.x, o.positionMpc.y, o.positionMpc.z],
            });
          }}
        />
      )}

      {activeSim && (
        <group position={[activeSim.positionMpc.x, activeSim.positionMpc.y, activeSim.positionMpc.z]}>
          <Html
            position={[0, Math.max(25, activeSim.radiusMpc ?? 60) * 1.12, 0]}
            center
            className="pointer-events-none"
          >
            <LandmarkCallout object={activeSim} />
          </Html>
        </group>
      )}
    </group>
  );
}

function LandmarkCallout({ object }: { object: CosmicObject }) {
  const dist = object.distanceMpc?.value
    ?? Math.hypot(object.positionMpc.x, object.positionMpc.y, object.positionMpc.z);
  return (
    <div className="rounded-md border border-border-strong bg-panel/95 px-2.5 py-1.5 text-[10px] text-ink shadow-lg backdrop-blur whitespace-nowrap">
      <div className="font-semibold text-ink">{object.name}</div>
      <div className="mt-0.5 flex items-center gap-1.5 text-[9px] text-ink-subtle">
        <span>{formatMpc(dist)}</span>
        {object.redshift && <span>· z = {object.redshift.value.toFixed(2)}</span>}
      </div>
      <div className="mt-1">
        <EvidenceBadge kind={object.evidence} />
      </div>
    </div>
  );
}

function SimNodesInstanced({
  nodes,
  opacity,
  transitionKey,
  reducedMotion,
  onPick,
  onHover,
  onDoubleClick,
}: {
  nodes: CosmicObject[];
  opacity: number;
  transitionKey: string;
  reducedMotion: boolean;
  onPick: (o: CosmicObject) => void;
  onHover: (o: CosmicObject | null) => void;
  onDoubleClick: (o: CosmicObject) => void;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = nodes.length;

  const { targetPositions, scales, colors, signature } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const sc = new Float32Array(count);
    const col = new Float32Array(count * 3);
    const cNear = new THREE.Color('#6366f1');
    const cMid = new THREE.Color('#8b5cf6');
    const cFar = new THREE.Color('#f59e0b');
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const o = nodes[i]!;
      pos[i * 3 + 0] = o.positionMpc.x;
      pos[i * 3 + 1] = o.positionMpc.y;
      pos[i * 3 + 2] = o.positionMpc.z;
      sc[i] = Math.max(18, o.radiusMpc ?? 65);
      const d = Math.hypot(o.positionMpc.x, o.positionMpc.y, o.positionMpc.z);
      const t = Math.min(1, d / 13500);
      if (t < 0.45) tmp.copy(cNear).lerp(cMid, t / 0.45);
      else tmp.copy(cMid).lerp(cFar, (t - 0.45) / 0.55);
      col[i * 3 + 0] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
    }
    return {
      targetPositions: pos,
      scales: sc,
      colors: col,
      signature: nodes.map((n) => n.id).join(','),
    };
  }, [nodes, count]);

  const currentPositions = useRef(new Float32Array(targetPositions.length));
  const fromPositions = useRef(new Float32Array(targetPositions.length));
  const startedAt = useRef(0);
  const animating = useRef(false);
  const lastSignature = useRef('');
  const lastTransitionKey = useRef(transitionKey);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      c.setRGB(colors[i * 3]!, colors[i * 3 + 1]!, colors[i * 3 + 2]!);
      mesh.setColorAt(i, c);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [colors, count]);

  const applyMatrices = (posArr: Float32Array) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set(posArr[i * 3]!, posArr[i * 3 + 1]!, posArr[i * 3 + 2]!);
      dummy.scale.setScalar(scales[i]!);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };

  useLayoutEffect(() => {
    if (currentPositions.current.length !== targetPositions.length) {
      currentPositions.current = new Float32Array(targetPositions.length);
      fromPositions.current = new Float32Array(targetPositions.length);
    }
    const structureChanged = lastSignature.current !== signature;
    const frameChanged = lastTransitionKey.current !== transitionKey;
    lastSignature.current = signature;
    lastTransitionKey.current = transitionKey;

    if (structureChanged || reducedMotion || !frameChanged) {
      currentPositions.current.set(targetPositions);
      applyMatrices(currentPositions.current);
      animating.current = false;
      return;
    }
    fromPositions.current.set(currentPositions.current);
    startedAt.current = performance.now();
    animating.current = true;
  }, [targetPositions, scales, signature, transitionKey, reducedMotion]);

  useFrame(() => {
    if (!animating.current) return;
    const raw = transitionProgress(performance.now() - startedAt.current, FRAME_TRANSITION_MS);
    const t = easeInOutCubic(raw);
    for (let i = 0; i < targetPositions.length; i++) {
      currentPositions.current[i] =
        fromPositions.current[i]! + (targetPositions[i]! - fromPositions.current[i]!) * t;
    }
    applyMatrices(currentPositions.current);
    if (raw >= 1) animating.current = false;
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const idx = e.instanceId;
    if (idx !== undefined && nodes[idx]) onPick(nodes[idx]!);
  };
  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const idx = e.instanceId;
    onHover(idx !== undefined ? nodes[idx] ?? null : null);
  };
  const handleDouble = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const idx = e.instanceId;
    if (idx !== undefined && nodes[idx]) onDoubleClick(nodes[idx]!);
  };

  return (
    <instancedMesh
      key={count}
      ref={meshRef}
      args={[SIM_NODE_GEO, undefined, count]}
      frustumCulled={false}
      onClick={handleClick}
      onPointerMove={handleMove}
      onPointerOut={() => onHover(null)}
      onDoubleClick={handleDouble}
    >
      <meshBasicMaterial
        transparent
        opacity={Math.min(0.65, opacity * 0.52)}
        fog={false}
      />
    </instancedMesh>
  );
}
