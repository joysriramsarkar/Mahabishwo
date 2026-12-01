import * as THREE from 'three';
import { Html } from '@react-three/drei';
import type { CosmicObject } from '@/types/cosmos';
import { useExplorer } from '@/state/explorer';
import { EvidenceBadge } from '@/components/ui/Badge';
import { formatMpc } from '@/lib/format';
import { AnimatedGroup } from '../useAnimatedTransform';

const VOID_GEO = new THREE.SphereGeometry(1, 14, 12);

export function VoidLayer({
  objects,
  opacity,
  transitionKey = 'initial',
  reducedMotion = false,
}: {
  objects: CosmicObject[];
  opacity: number;
  transitionKey?: string;
  reducedMotion?: boolean;
}) {
  const select = useExplorer((s) => s.select);
  const hover = useExplorer((s) => s.hover);
  const setCamera = useExplorer((s) => s.setCamera);
  const selectedId = useExplorer((s) => s.selectedId);
  const hoveredId = useExplorer((s) => s.hoveredId);

  return (
    <group>
      {objects.filter((o) => o.type === 'void').map((o) => {
        const p = o.positionMpc;
        const r = Math.max(0.1, o.radiusMpc ?? 20);
        const isSim = o.evidence === 'simulated';
        const isActive = selectedId === o.id || hoveredId === o.id;
        const dist = o.distanceMpc?.value ?? Math.hypot(p.x, p.y, p.z);
        const focusOff = Math.max(60, r * 2.4);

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
                position: [p.x + focusOff, p.y + focusOff * 0.65, p.z + focusOff],
                target: [p.x, p.y, p.z],
              });
            }}
          >
            <mesh geometry={VOID_GEO}>
              <meshBasicMaterial
                color={isSim ? '#94A3B8' : '#F0B35A'}
                transparent
                opacity={(isActive ? 0.22 : isSim ? 0.055 : 0.13) * opacity}
                wireframe
                fog={false}
              />
            </mesh>
            {isActive && (
              <Html position={[0, 1.12, 0]} center className="pointer-events-none">
                <div className="rounded-md border border-[#F0B35A]/60 bg-panel/95 px-2.5 py-1.5 text-[10px] text-ink shadow-lg backdrop-blur whitespace-nowrap">
                  <div className="font-semibold text-ink">{o.name}</div>
                  <div className="mt-0.5 text-[9px] text-ink-subtle">
                    {formatMpc(dist)} · ব্যাসার্ধ {formatMpc(r)}
                  </div>
                  <div className="mt-1"><EvidenceBadge kind={o.evidence} /></div>
                </div>
              </Html>
            )}
          </AnimatedGroup>
        );
      })}
    </group>
  );
}
