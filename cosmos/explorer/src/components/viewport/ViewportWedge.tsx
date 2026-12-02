import { useMemo, useState } from 'react';
import { useAllObjects } from '@/data/queries';
import { useExplorer } from '@/state/explorer';
import { EvidenceBadge } from '@/components/ui/Badge';
import { formatMpc } from '@/lib/format';

/** Mode 3 - Light-cone Wedge (Pie): thin RA slice, distance vs angle, full 14 Gpc or local BAO. */
export function ViewportWedge() {
  const { data } = useAllObjects();
  const filters = useExplorer((s) => s.filters);
  const cosmicWebOn = useExplorer((s) => s.layers['cosmic-web'].visible);
  const select = useExplorer((s) => s.select);
  const hover = useExplorer((s) => s.hover);
  const selectedId = useExplorer((s) => s.selectedId);
  const hoveredId = useExplorer((s) => s.hoveredId);
  const [rsd, setRsd] = useState(true);
  const [fullCone, setFullCone] = useState(true);
  const maxDist = fullCone ? 14000 : 600;

  const objects = useMemo(() => {
    const filtered = (data ?? []).filter((o) => {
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
      const d = o.distanceMpc?.value
        ?? Math.hypot(o.positionMpc.x, o.positionMpc.y, o.positionMpc.z);
      return d <= maxDist && (o.ra === undefined || (o.ra >= 135 && o.ra <= 225));
    });
    const landmarks = filtered.filter((o) => o.type !== 'galaxy' || o.evidence !== 'simulated');
    const simGals = filtered.filter((o) => o.type === 'galaxy' && o.evidence === 'simulated');
    const step = simGals.length > 3000 ? Math.ceil(simGals.length / 3000) : 1;
    const sampledGals = step === 1 ? simGals : simGals.filter((_, idx) => idx % step === 0);
    return [...sampledGals, ...landmarks];
  }, [data, maxDist, filters, cosmicWebOn]);

  const activeObj = useMemo(
    () => (data ?? []).find((o) => o.id === (hoveredId ?? selectedId)) ?? null,
    [data, hoveredId, selectedId],
  );

  const W = 900;
  const H = 520;
  const cx = 90;
  const cy = H - 60;
  const scale = (W - 160) / maxDist;
  const xy = (o: (typeof objects)[number]) => {
    const d = o.distanceMpc?.value
      ?? Math.hypot(o.positionMpc.x, o.positionMpc.y, o.positionMpc.z);
    const ra = o.ra ?? 180;
    const ang = ((ra - 180) * Math.PI) / 180;
    const dd = rsd && o.redshift ? d * (1 + 0.02 * Math.sin(ra)) : d;
    return {
      x: cx + Math.sin(ang) * dd * scale + dd * scale * 0.9,
      y: cy - Math.cos(ang) * dd * scale * 0.55,
      d,
    };
  };
  const rings = fullCone ? [1500, 4500, 8500, 12000, 14000] : [50, 147.09, 300, 450, 600];

  return (
    <div
      className="absolute inset-0 overflow-auto bg-[#05070D] p-4 pt-14 md:pt-4"
      role="img"
      aria-label="Light-cone wedge plot"
    >
      <div className="mb-2 flex flex-wrap items-center gap-3 text-[12px] text-ink-subtle">
        <span className="font-medium text-ink">Light-cone Wedge — RA 135°–225° স্লাইস</span>
        <button
          type="button"
          onClick={() => setFullCone(true)}
          className={`rounded-sm border px-2 py-0.5 text-[11px] ${fullCone ? 'border-accent/50 bg-accent/15 text-accent' : 'border-border-subtle text-ink-subtle'}`}
        >
          পূর্ণ আলোক-শঙ্কু (১৪ Gpc)
        </button>
        <button
          type="button"
          onClick={() => setFullCone(false)}
          className={`rounded-sm border px-2 py-0.5 text-[11px] ${!fullCone ? 'border-accent/50 bg-accent/15 text-accent' : 'border-border-subtle text-ink-subtle'}`}
        >
          স্থানীয় BAO (৬০০ Mpc)
        </button>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={rsd} onChange={(e) => setRsd(e.target.checked)} />
          RSD টয়-অফসেট
        </label>
        <span>BAO রিং: r_d ≈ 147.09 Mpc (স্থানীয় স্কেল)</span>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[1100px]">
          {rings.map((r) => (
            <g key={r}>
              <circle
                cx={cx + r * scale * 0.9}
                cy={cy}
                r={r * scale * 0.7}
                fill="none"
                stroke={r === 147.09 || r === 14000 ? '#F0B35A' : '#1E2942'}
                strokeDasharray={r === 147.09 || r === 14000 ? '6 4' : undefined}
              />
              <text
                x={cx + r * scale * 0.9}
                y={cy - r * scale * 0.7 - 4}
                fill="#8290AA"
                fontSize="10"
              >
                {r >= 1000 ? `${(r / 1000).toFixed(1)} Gpc` : `${r} Mpc`}
              </text>
            </g>
          ))}
          <text x={cx} y={cy + 18} fill="#A2AEC0" fontSize="11">
            পর্যবেক্ষক (আকাশগঙ্গা)
          </text>
          {objects.map((o) => {
            const p = xy(o);
            const isActive = selectedId === o.id || hoveredId === o.id;
            const isLandmark = o.type !== 'galaxy' || o.evidence !== 'simulated';
            const fill =
              o.type === 'great-wall'
                ? '#F472B6'
                : o.type === 'void'
                  ? '#F0B35A'
                  : o.evidence === 'simulated'
                    ? (o.redshift?.value ?? 0) > 2 ? '#F0B35A' : '#7DD3FC'
                    : o.evidence === 'reconstructed'
                      ? '#A78BFA'
                      : '#56D4E8';
            return (
              <g key={o.id}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isLandmark ? 4 : 1.5}
                  fill={fill}
                  opacity={isLandmark ? 0.95 : 0.72}
                  onClick={() => select(o.id)}
                  onMouseEnter={() => hover(o.id)}
                  onMouseLeave={() => hover(null)}
                  className="cursor-pointer"
                >
                  <title>{o.name} — {p.d.toFixed(1)} Mpc [{o.evidence}]</title>
                </circle>
                {isActive && (
                  <circle cx={p.x} cy={p.y} r={8} fill="none" stroke="#FDE047" strokeWidth={1.6} />
                )}
              </g>
            );
          })}
        </svg>

        {activeObj && (
          <div className="pointer-events-none mt-2 inline-flex flex-wrap items-center gap-2 rounded-md border border-border-strong bg-panel/95 px-2.5 py-1.5 text-[11px] shadow">
            <span className="font-semibold text-ink">{activeObj.name}</span>
            <EvidenceBadge kind={activeObj.evidence} />
            {activeObj.distanceMpc && (
              <span className="text-ink-subtle">{formatMpc(activeObj.distanceMpc.value)}</span>
            )}
            {activeObj.redshift && (
              <span className="text-ink-subtle">z = {activeObj.redshift.value.toFixed(3)}</span>
            )}
          </div>
        )}
      </div>

      <p className="mt-2 text-[11px] text-ink-muted">
        নীল/বেগুনি/গোলাপি বিন্দু = পর্যবেক্ষিত/পুনর্গঠিত ল্যান্ডমার্ক ও গ্রেট ওয়াল; হালকা নীল/হলুদ = SIM ডেমো গ্যালাক্সি। বাস্তব জরিপে এই প্লটেই Finger-of-God ও BAO (১৪৭.০৯ Mpc) মাপা হয়।
      </p>
    </div>
  );
}
