import { useMemo, useState } from 'react';
import {
  COORDINATE_EPOCH,
  sphericalToCartesian,
  transformEquatorialCoordinates,
  type CoordinateFrame,
} from '@/lib/celestialFrames';

const FRAME_TABS: Array<{ id: CoordinateFrame; label: string }> = [
  { id: 'ICRS', label: 'ICRS (RA/Dec)' },
  { id: 'Galactic', label: 'Galactic (l, b)' },
  { id: 'Supergalactic', label: 'Supergalactic (SGL, SGB)' },
];

interface Props {
  raDeg: number;
  decDeg: number;
  distanceMpc?: number;
}

/**
 * Issue #2: lets a user inspect the same sky position in all canonical
 * reference frames. Values come from the single transform owner in
 * src/physics/coordinates.ts — this component never reimplements the math.
 */
export function CoordinateFrameInspector({ raDeg, decDeg, distanceMpc }: Props) {
  const [frame, setFrame] = useState<CoordinateFrame>('ICRS');
  const bundle = useMemo(
    () => transformEquatorialCoordinates({ raDeg, decDeg, distanceMpc }),
    [raDeg, decDeg, distanceMpc],
  );

  const pair = frame === 'ICRS'
    ? `${bundle.icrs.raDeg.toFixed(4)}°, ${bundle.icrs.decDeg >= 0 ? '+' : ''}${bundle.icrs.decDeg.toFixed(4)}°`
    : frame === 'Galactic'
      ? `${bundle.galactic.lDeg.toFixed(4)}°, ${bundle.galactic.bDeg >= 0 ? '+' : ''}${bundle.galactic.bDeg.toFixed(4)}°`
      : `${bundle.supergalactic.sglDeg.toFixed(4)}°, ${bundle.supergalactic.sgbDeg >= 0 ? '+' : ''}${bundle.supergalactic.sgbDeg.toFixed(4)}°`;

  const dist = distanceMpc ?? 1;
  const cart = frame === 'Supergalactic'
    ? bundle.cartesianSupergalacticMpc
    : frame === 'Galactic'
      ? sphericalToCartesian(bundle.galactic.lDeg, bundle.galactic.bDeg, dist)
      : bundle.cartesianEquatorialMpc;

  return (
    <section data-frame={frame} aria-label="খ-গোলকের কো-অর্ডিনেট ফ্রেম" className="space-y-1.5 border-t border-border-subtle pt-2">
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="কো-অর্ডিনেট ফ্রেম">
        {FRAME_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={frame === tab.id}
            onClick={() => setFrame(tab.id)}
            className={`rounded-sm border px-1.5 py-0.5 text-[10px] ${
              frame === tab.id
                ? 'border-accent/50 bg-accent/10 text-accent'
                : 'border-border-subtle text-ink-subtle hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
        <span className="text-ink-subtle">ফ্রেম</span>
        <span className="font-mono">{frame} · {COORDINATE_EPOCH}</span>
        <span className="text-ink-subtle">কোণ</span>
        <span className="font-mono">{pair}</span>
        <span className="text-ink-subtle">Cartesian (Mpc)</span>
        <span className="font-mono">
          ({cart.x.toFixed(3)}, {cart.y.toFixed(3)}, {cart.z.toFixed(3)})
        </span>
      </div>
    </section>
  );
}
