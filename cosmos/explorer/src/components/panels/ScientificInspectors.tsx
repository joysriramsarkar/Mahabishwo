import { useEffect, useState, type ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { EvidenceBadge } from '@/components/ui/Badge';
import { CoordinateFrameInspector } from '@/components/panels/CoordinateFrameInspector';
import { formatMassMsun, formatMpc } from '@/lib/format';
import { distanceRangeForH0 } from '@/lib/cosmology';
import { positionForFrame } from '@/lib/frameTransform';
import {
  isNonObservedEvidence,
  meanDensity,
  uncertaintyRows,
  wavelengthRows,
} from '@/lib/scientificInspector';
import type { CoordinateFrame as RenderFrame, CosmicObject, UncertainValue } from '@/types/cosmos';

type InspectorTab = 'object' | 'coordinate' | 'density' | 'uncertainty' | 'wavelength';

const TABS: Array<{ id: InspectorTab; label: string }> = [
  { id: 'object', label: 'বস্তু' },
  { id: 'coordinate', label: 'স্থানাঙ্ক' },
  { id: 'density', label: 'ঘনত্ব' },
  { id: 'uncertainty', label: 'অনিশ্চয়তা' },
  { id: 'wavelength', label: 'তরঙ্গদৈর্ঘ্য' },
];

function formatUncertain(value: UncertainValue): string {
  const range = value.low !== undefined && value.high !== undefined
    ? ` (${value.low.toPrecision(4)}–${value.high.toPrecision(4)})`
    : '';
  return `${value.value.toPrecision(6)} ${value.unit}${range}`;
}

function boundaryLabel(obj: CosmicObject): string {
  return obj.boundaryKind === 'physical'
    ? 'শারীরিক সীমানা'
    : obj.boundaryKind === 'flow-defined'
      ? 'প্রবাহ-সংজ্ঞায়িত'
      : 'মডেল-নির্ভর';
}

/**
 * Issue #9: separate Object / Coordinate / Density / Uncertainty / Wavelength
 * inspectors. Simulated or mock geometry keeps its evidence tag in every tab
 * and is never presented as an observation.
 */
export function ScientificInspectors({ obj, frame }: { obj: CosmicObject; frame: RenderFrame }) {
  const [tab, setTab] = useState<InspectorTab>('object');

  useEffect(() => {
    setTab('object');
  }, [obj.id]);

  const density = meanDensity(obj);
  const nonObserved = isNonObservedEvidence(obj);
  const renderPosition = positionForFrame(obj, frame);

  return (
    <section aria-label="বৈজ্ঞানিক ইন্সপেক্টর" className="space-y-2">
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="বৈজ্ঞানিক ইন্সপেক্টর ট্যাব">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            data-inspector-tab={entry.id}
            onClick={() => setTab(entry.id)}
            className={`rounded-sm border px-2 py-1 text-[11px] ${
              tab === entry.id
                ? 'border-accent/50 bg-accent/15 text-accent'
                : 'border-border-subtle bg-base/50 text-ink-subtle hover:text-ink'
            }`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === 'object' && (
        <div data-inspector-panel="object" className="space-y-2 text-[12px]">
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
            <Field label="ধরন">{obj.type}</Field>
            <Field label="সীমানা">{boundaryLabel(obj)}</Field>
            <Field label="প্রমাণ">{<EvidenceBadge kind={obj.evidence} />}</Field>
            <Field label="জরিপ">{obj.survey ?? 'নথিভুক্ত নয়'}</Field>
            {obj.parentId && <Field label="প্যারেন্ট">{obj.parentId}</Field>}
            {obj.childIds && <Field label="সন্তান বস্তু">{obj.childIds.length}টি</Field>}
            {obj.massMsun && <Field label="ভর">{formatMassMsun(obj.massMsun.value)}</Field>}
            {obj.radiusMpc && <Field label="ব্যাসার্ধ">{formatMpc(obj.radiusMpc)}</Field>}
          </dl>
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">সূত্র</h4>
            <ul className="mt-1 space-y-1 text-[11px] text-ink-muted">
              {obj.sources.map((source, index) => (
                <li key={index} className="flex items-center gap-1">
                  <ExternalLink size={10} />
                  {source.dataset} · {source.release}
                  {source.citation ? ` · ${source.citation}` : ''}
                </li>
              ))}
            </ul>
          </div>
          {nonObserved && (
            <p className="rounded-sm border border-[#F0B35A]/40 bg-[#F0B35A]/10 px-2 py-1.5 text-[11px] text-ink">
              SIM/MOCK বস্তু: এই ইন্সপেক্টরের মান পর্যবেক্ষণ নয়; VIS/SIM জ্যামিতি আলাদা রাখা হয়েছে।
            </p>
          )}
        </div>
      )}

      {tab === 'coordinate' && (
        <div data-inspector-panel="coordinate" className="space-y-2 text-[12px]">
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
            <Field label={`Render অবস্থান (${frame})`}>
              ({renderPosition.x.toFixed(1)}, {renderPosition.y.toFixed(1)}, {renderPosition.z.toFixed(1)})
            </Field>
            <Field label="Source comoving (Mpc)">
              ({obj.positionMpc.x.toFixed(1)}, {obj.positionMpc.y.toFixed(1)}, {obj.positionMpc.z.toFixed(1)})
            </Field>
            {obj.redshift && <Field label="redshift">z = {obj.redshift.value.toFixed(3)}</Field>}
            {obj.distanceMpc && <Field label="দূরত্ব">{formatMpc(obj.distanceMpc.value)}</Field>}
            {obj.vLosKms !== undefined && <Field label="vlos">{obj.vLosKms.toFixed(1)} km/s</Field>}
          </dl>
          {obj.ra !== undefined && obj.dec !== undefined ? (
            <CoordinateFrameInspector raDeg={obj.ra} decDeg={obj.dec} distanceMpc={obj.distanceMpc?.value} />
          ) : (
            <p className="text-[11px] text-ink-muted">আকাশীয় স্থানাঙ্ক নেই — RA/Dec বানানো হয়নি; শুধু comoving অবস্থান দেখানো হয়েছে।</p>
          )}
        </div>
      )}

      {tab === 'density' && (
        <div data-inspector-panel="density" className="space-y-2 text-[12px]">
          {density ? (
            <>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                <Field label={density.derived ? 'গড় ঘনত্ব (derived)' : 'ঘনত্ব (catalogued)'}>
                  {density.value.value.toExponential(3)} {density.value.unit}
                </Field>
                <Field label="পদ্ধতি">{density.value.method ?? 'ক্যাটালগ মান'}</Field>
              </dl>
              {density.derived && (
                <p className="text-[11px] text-ink-muted">
                  ভর ও ব্যাসার্ধ থেকে সুষম-গোলক অনুমানে derived; এটি পরিমাপিত ঘনত্ব প্রোফাইল নয়।
                </p>
              )}
            </>
          ) : (
            <p className="text-[11px] text-ink-muted">ঘনত্ব অজানা — ভর ও ব্যাসার্ধ দুটোই দরকার; অনুপস্থিত মান বানানো হয়নি।</p>
          )}
          {nonObserved && (
            <p className="rounded-sm border border-[#F0B35A]/40 bg-[#F0B35A]/10 px-2 py-1.5 text-[11px] text-ink">
              SIM/MOCK ঘনত্ব পর্যবেক্ষণ নয়; VIS/SIM জ্যামিতি OBS/REC ডেটা থেকে আলাদা।
            </p>
          )}
        </div>
      )}

      {tab === 'uncertainty' && (
        <div data-inspector-panel="uncertainty" className="space-y-2 text-[12px]">
          <ul className="space-y-1.5">
            {uncertaintyRows(obj).map((row) => (
              <li key={row.label} className="flex items-start justify-between gap-2">
                <span className="text-ink-subtle">{row.label}</span>
                <span className="font-mono text-right text-ink">
                  {row.known && row.value ? formatUncertain(row.value) : 'অজানা / পরিমাপ নেই'}
                </span>
              </li>
            ))}
          </ul>
          {obj.distanceMpc && (
            <p className="text-[11px] text-ink-muted">
              H₀-রেঞ্জ: {distanceRangeForH0(obj.distanceMpc.value).low.toFixed(1)}–{distanceRangeForH0(obj.distanceMpc.value).high.toFixed(1)} Mpc (SH0ES–Planck18, ±৭%)
            </p>
          )}
          <p className="text-[11px] text-ink-muted">low/high শুধু সেখানে দেখানো হয়েছে যেখানে সূত্রে উদ্ধৃত ছিল।</p>
        </div>
      )}

      {tab === 'wavelength' && (
        <div data-inspector-panel="wavelength" className="space-y-2 text-[12px]">
          {wavelengthRows(obj).length === 0 ? (
            <p className="text-[11px] text-ink-muted">কোনো তরঙ্গদৈর্ঘ্য পর্যবেক্ষণ নথিভুক্ত নেই।</p>
          ) : (
            <ul className="space-y-1.5">
              {wavelengthRows(obj).map((row, index) => (
                <li key={index} className="rounded-sm border border-border-subtle bg-base/50 px-2 py-1.5">
                  <div className="font-medium text-ink">{row.band}</div>
                  <div className="text-[11px] text-ink-muted">
                    {[row.survey, row.quantity].filter(Boolean).join(' · ')}
                  </div>
                  {row.value && <div className="font-mono text-[11px] text-ink">{formatUncertain(row.value)}</div>}
                  {row.note && <div className="text-[11px] text-ink-muted">{row.note}</div>}
                </li>
              ))}
            </ul>
          )}
          {nonObserved && (
            <p className="rounded-sm border border-[#F0B35A]/40 bg-[#F0B35A]/10 px-2 py-1.5 text-[11px] text-ink">
              SIM/MOCK বস্তুর ব্যান্ড সারি পর্যবেক্ষণ নয়; forward-model/MOCK হিসেবে আলাদা রাখা হয়েছে।
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-[10px] uppercase tracking-wider text-ink-muted">{label}</dt>
      <dd className="font-mono tabular-nums text-ink">{children}</dd>
    </>
  );
}
