import { useMemo } from 'react';
import * as THREE from 'three';
import type { CosmicObject } from '@/types/cosmos';
import { evalQuadraticBezier, filamentControlPoint } from '@/lib/filamentCurve';
import { useAnimatedPositions } from '../useAnimatedPositions';

const SUBDIVISIONS = 3;

/**
 * 3D Cosmic Web curved spline filament network connecting supercluster and
 * great-wall nodes across the local universe (<260 Mpc) and the full
 * observable sphere (~14,000 Mpc). Uses subdivided quadratic Bezier curves
 * in a single LineSegments draw call with radial redshift color gradient.
 */
export function FilamentLayer({
  objects,
  opacity = 0.6,
  transitionKey = 'initial',
  reducedMotion = false,
  includeSimulated = true,
}: {
  objects: CosmicObject[];
  opacity?: number;
  transitionKey?: string;
  reducedMotion?: boolean;
  includeSimulated?: boolean;
}) {
  const { positions, colors, signature } = useMemo(() => {
    const nodes = objects.filter(
      (o) =>
        (o.type === 'supercluster' || o.type === 'great-wall') &&
        (includeSimulated || o.evidence !== 'simulated'),
    );
    const pts: number[] = [];
    const cols: number[] = [];
    const ids: string[] = [];
    const seen = new Set<string>();

    const cLocal = new THREE.Color('#38bdf8');
    const cMid = new THREE.Color('#a78bfa');
    const cHigh = new THREE.Color('#f59e0b');
    const cDawn = new THREE.Color('#fb7185');
    const tmpA = new THREE.Color();
    const tmpB = new THREE.Color();

    const colorForDist = (dMpc: number, out: THREE.Color) => {
      const t = Math.min(1, dMpc / 13500);
      if (t < 0.25) out.copy(cLocal).lerp(cMid, t / 0.25);
      else if (t < 0.65) out.copy(cMid).lerp(cHigh, (t - 0.25) / 0.4);
      else out.copy(cHigh).lerp(cDawn, (t - 0.65) / 0.35);
      return out;
    };

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]!;
      const ra = Math.hypot(a.positionMpc.x, a.positionMpc.y, a.positionMpc.z);
      const maxEdge = ra < 260 ? 280 : ra < 3500 ? 3500 : 5400;
      const kNearest = ra < 260 ? 3 : 4;

      const nearest = nodes
        .map((b, j) => ({
          j,
          d: Math.hypot(
            a.positionMpc.x - b.positionMpc.x,
            a.positionMpc.y - b.positionMpc.y,
            a.positionMpc.z - b.positionMpc.z,
          ),
        }))
        .filter((e) => e.j !== i && e.d > 1e-3 && e.d < maxEdge)
        .sort((p, q) => p.d - q.d)
        .slice(0, kNearest);

      for (const { j } of nearest) {
        const key = i < j ? `${i}:${j}` : `${j}:${i}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const b = nodes[j]!;
        const ax = a.positionMpc.x;
        const ay = a.positionMpc.y;
        const az = a.positionMpc.z;
        const bx = b.positionMpc.x;
        const by = b.positionMpc.y;
        const bz = b.positionMpc.z;
        const ctrl = filamentControlPoint(ax, ay, az, bx, by, bz);

        let prev = { x: ax, y: ay, z: az };
        for (let s = 1; s <= SUBDIVISIONS; s++) {
          const t = s / SUBDIVISIONS;
          const next = s === SUBDIVISIONS
            ? { x: bx, y: by, z: bz }
            : evalQuadraticBezier(ax, ay, az, ctrl.x, ctrl.y, ctrl.z, bx, by, bz, t);

          const dPrev = Math.hypot(prev.x, prev.y, prev.z);
          const dNext = Math.hypot(next.x, next.y, next.z);
          colorForDist(dPrev, tmpA);
          colorForDist(dNext, tmpB);

          pts.push(prev.x, prev.y, prev.z, next.x, next.y, next.z);
          cols.push(tmpA.r, tmpA.g, tmpA.b, tmpB.r, tmpB.g, tmpB.b);
          prev = next;
        }
        ids.push(`${a.id}:${b.id}`);
      }
    }
    return {
      positions: new Float32Array(pts),
      colors: new Float32Array(cols),
      signature: ids.join('|'),
    };
  }, [objects, includeSimulated]);

  const geoRef = useAnimatedPositions(positions, signature, transitionKey, reducedMotion);

  if (positions.length === 0) return null;
  return (
    <lineSegments key={positions.length} frustumCulled={false}>
      <bufferGeometry ref={geoRef}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <lineBasicMaterial
        vertexColors
        transparent
        opacity={Math.min(1, opacity * 0.88)}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        fog={false}
      />
    </lineSegments>
  );
}
