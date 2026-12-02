import { useMemo, useState } from 'react';
import { useExplorer } from '@/state/explorer';
import { useAllObjects } from '@/data/queries';
import { EvidenceBadge } from '@/components/ui/Badge';
import { formatMpc } from '@/lib/format';

export function ViewportSlice() {
  const { data } = useAllObjects();
  const filters = useExplorer((s) => s.filters);
  const cosmicWebOn = useExplorer((s) => s.layers['cosmic-web'].visible);
  const voidsOn = useExplorer((s) => s.layers.voids.visible);
  const select = useExplorer((s) => s.select);
  const hover = useExplorer((s) => s.hover);
  const selectedId = useExplorer((s) => s.selectedId);
  const hoveredId = useExplorer((s) => s.hoveredId);
  const [fullUniverse, setFullUniverse] = useState(true);

  const objects = data ?? [];
  const size = 900;
  const range = fullUniverse ? 14500 : 500;
  const zThickness = fullUniverse ? 1600 : 35;
  const scale = size / (2 * range);
  const rings = fullUniverse ? [3000, 7000, 11000, 14250] : [147.09, 300, 450];

  const slabObjects = useMemo(() => {
    const inSlab = objects.filter((o) => {
      if (!cosmicWebOn && (o.id.startsWith('sim-web-') || o.id.startsWith('sim-void-'))) {
        return false;
      }
      if (filters.survey && o.survey !== filters.survey) return false;
      if (filters.types.length && !filters.types.includes(o.type)) return false;
      if (filters.evidence.length && !filters.evidence.includes(o.evidence)) return false;
      if (filters.maxRedshift !== undefined) {
        const z = o.redshift?.value;
        if (z === undefined || z > filters.maxRedshift) return false;
      }
      return Math.abs(o.positionMpc.z) < zThickness;
    });
    const landmarks = inSlab.filter((o) => o.type !== 'galaxy' || o.evidence !== 'simulated');
    const simGals = inSlab.filter((o) => o.type === 'galaxy' && o.evidence === 'simulated');
    // Keep SVG snappy under rapid tab switching while keeping full spatial coverage
    const step = simGals.length > 3200 ? Math.ceil(simGals.length / 3200) : 1;
    const sampledGals = step === 1 ? simGals : simGals.filter((_, idx) => idx % step === 0);
    return [...sampledGals, ...landmarks];
  }, [objects, filters, cosmicWebOn, zThickness]);

  const activeObj = useMemo(
    () => objects.find((o) => o.id === (hoveredId ?? selectedId)) ?? null,
    [objects, hoveredId, selectedId],
  );

  return (
    <div className="relative flex h-full w-full flex-col bg-[#020409] p-3 pt-14 md:pt-3">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-subtle">
        <span className="font-medium text-ink">
          সমতল স্লাইস (Z-স্ল্যাব ±{zThickness} Mpc)
        </span>
        <button
          type="button"
          onClick={() => setFullUniverse(true)}
          className={`rounded-sm border px-2 py-0.5 ${fullUniverse ? 'border-accent/50 bg-accent/15 text-accent' : 'border-border-subtle text-ink-subtle'}`}
        >
          পূর্ণ মহাবিশ্ব (±১৪.৫ Gpc)
        </button>
        <button
          type="button"
          onClick={() => setFullUniverse(false)}
          className={`rounded-sm border px-2 py-0.5 ${!fullUniverse ? 'border-accent/50 bg-accent/15 text-accent' : 'border-border-subtle text-ink-subtle'}`}
        >
          স্থানীয় অঞ্চল (±৫০০ Mpc)
        </button>
        <span className="ml-auto text-[10px] text-ink-muted">
          স্ল্যাবে প্রদর্শিত: {slabObjects.length.toLocaleString('en-US')}
        </span>
      </div>

      <div className="relative grid flex-1 place-items-center overflow-hidden">
        <svg viewBox={`0 0 ${size} ${size}`} className="h-full max-h-full w-full max-w-full">
          <rect width={size} height={size} fill="#020409" />
          {rings.map((r) => (
            <g key={r}>
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r * scale}
                fill="none"
                stroke={r === 14250 ? '#38bdf8' : r === 147.09 ? '#F0B35A' : '#1E2942'}
                strokeDasharray={r === 14250 || r === 147.09 ? '6 4' : undefined}
              />
              <text x={size / 2 + 4} y={size / 2 - r * scale - 4} fill="#8290AA" fontSize="10">
                {r >= 1000 ? `${(r / 1000).toFixed(1)} Gpc` : `${r} Mpc`}
              </text>
            </g>
          ))}
          <circle cx={size / 2} cy={size / 2} r={3.2} fill="#fde047" />
          {slabObjects.map((o) => {
            const x = size / 2 + o.positionMpc.x * scale;
            const y = size / 2 - o.positionMpc.y * scale;
            if (x < 0 || x > size || y < 0 || y > size) return null;
            const isActive = selectedId === o.id || hoveredId === o.id;
            const isVoid = o.type === 'void';
            if (isVoid && !voidsOn && o.evidence === 'simulated') return null;

            const isLandmark = o.type !== 'galaxy' || o.evidence !== 'simulated';
            const fill =
              o.type === 'great-wall'
                ? '#F472B6'
                : o.type === 'supercluster'
                  ? o.evidence === 'simulated' ? '#818CF8' : '#A78BFA'
                  : o.evidence === 'observed'
                    ? '#56D4E8'
                    : '#7DD3FC';

            return (
              <g key={o.id}>
                {isVoid ? (
                  <circle
                    cx={x}
                    cy={y}
                    r={Math.max(4, (o.radiusMpc ?? 30) * scale)}
                    fill="none"
                    stroke="#F0B35A"
                    strokeWidth={o.evidence === 'simulated' ? 0.7 : 1.2}
                    strokeDasharray="3 3"
                    opacity={o.evidence === 'simulated' ? 0.35 : 0.75}
                    onClick={() => select(o.id)}
                    onMouseEnter={() => hover(o.id)}
                    onMouseLeave={() => hover(null)}
                    className="cursor-pointer"
                  >
                    <title>{o.name}</title>
                  </circle>
                ) : (
                  <circle
                    cx={x}
                    cy={y}
                    r={isLandmark ? (o.type === 'great-wall' ? 4.4 : 3.4) : 1.5}
                    fill={fill}
                    opacity={isLandmark ? 0.95 : 0.68}
                    onClick={() => select(o.id)}
                    onMouseEnter={() => hover(o.id)}
                    onMouseLeave={() => hover(null)}
                    className="cursor-pointer"
                  >
                    <title>{o.name}</title>
                  </circle>
                )}
                {isActive && (
                  <circle cx={x} cy={y} r={8} fill="none" stroke="#FDE047" strokeWidth={1.6} />
                )}
              </g>
            );
          })}
        </svg>

        {activeObj && (
          <div className="pointer-events-none absolute bottom-2 left-2 rounded-md border border-border-strong bg-panel/95 px-2.5 py-1.5 text-[11px] shadow-lg backdrop-blur">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-ink">{activeObj.name}</span>
              <EvidenceBadge kind={activeObj.evidence} />
            </div>
            <div className="mt-0.5 text-[10px] text-ink-subtle">
              {activeObj.distanceMpc ? formatMpc(activeObj.distanceMpc.value) : ''}
              {activeObj.redshift ? ` · z = ${activeObj.redshift.value.toFixed(3)}` : ''}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
