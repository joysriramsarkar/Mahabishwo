import { useEffect, useMemo, useState } from 'react';
import { useExplorer } from '@/state/explorer';
import { useObjectDetail, useAllObjects, useApiStatus } from '@/data/queries';
import { EvidenceBadge } from '@/components/ui/Badge';
import { formatMpc, formatMassMsun } from '@/lib/format';
import { Pin, Focus, GitCompare, ExternalLink, HelpCircle, ArrowLeft, Compass } from 'lucide-react';
import { computeCaveats, whyIsThisHere } from '@/lib/caveats';
import { distanceRangeForH0 } from '@/lib/cosmology';
import { positionForFrame } from '@/lib/frameTransform';
import { CoordinateFrameInspector } from '@/components/panels/CoordinateFrameInspector';
import type { CosmicObject } from '@/types/cosmos';

type DirectoryFilter = 'all' | 'great-wall' | 'supercluster' | 'cluster' | 'void' | 'galaxy';

const DIRECTORY_TABS: Array<{ id: DirectoryFilter; label: string }> = [
  { id: 'all', label: 'সব' },
  { id: 'great-wall', label: 'গ্রেট ওয়াল' },
  { id: 'supercluster', label: 'সুপারক্লাস্টার' },
  { id: 'cluster', label: 'গুচ্ছ' },
  { id: 'void', label: 'ভয়েড' },
  { id: 'galaxy', label: 'ছায়াপথ' },
];

export function InfoPanel({ embedded = false }: { embedded?: boolean }) {
  const selectedId = useExplorer((s) => s.selectedId);
  const select = useExplorer((s) => s.select);
  const setCamera = useExplorer((s) => s.setCamera);
  const setScale = useExplorer((s) => s.setScale);
  const pin = useExplorer((s) => s.pin);
  const setMode = useExplorer((s) => s.setMode);
  const pinnedIds = useExplorer((s) => s.pinnedIds);
  const setCaveatCount = useExplorer((s) => s.setCaveatCount);
  const { data: obj, isPending } = useObjectDetail(selectedId);
  const { data: all } = useAllObjects();
  const [showWhy, setShowWhy] = useState(false);
  const frame = useExplorer((s) => s.frame);

  const pinned = (all ?? []).filter((o) => pinnedIds.includes(o.id));
  const caveats = computeCaveats({ selected: obj ?? null, pinned, compared: pinned });

  useEffect(() => { setCaveatCount(caveats.length); }, [caveats.length, setCaveatCount]);

  const flyToObject = (targetObj: CosmicObject) => {
    select(targetObj.id);
    const p = positionForFrame(targetObj, frame);
    const off = Math.max(40, (targetObj.radiusMpc ?? 12) * 2.3);
    setCamera({
      position: [p.x + off, p.y + off * 0.7, p.z + off],
      target: [p.x, p.y, p.z],
    });
    const dist = targetObj.distanceMpc?.value ?? Math.hypot(p.x, p.y, p.z);
    if (Number.isFinite(dist) && dist > 0) {
      setScale(Math.max(10, Math.round(dist)));
    }
  };

  return (
    <aside
      aria-label="নির্বাচিত বস্তুর তথ্য"
      className={embedded ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-panel' : 'flex flex-col overflow-hidden border-l border-border-subtle bg-panel'}
    >
      <header className="flex items-center justify-between border-b border-border-subtle px-4 py-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">তথ্য</h2>
        {selectedId && (
          <button
            type="button"
            onClick={() => select(null)}
            className="inline-flex items-center gap-1 rounded-sm border border-border-subtle px-2 py-0.5 text-[11px] text-ink-subtle hover:border-accent/50 hover:text-accent"
          >
            <ArrowLeft size={12} /> ডিরেক্টরি
          </button>
        )}
      </header>
      <div className="flex-1 overflow-y-auto px-4 py-3 text-sm">
        {!selectedId && <StructureDirectory objects={all ?? []} onSelect={flyToObject} />}
        {selectedId && isPending && <div className="text-ink-muted">লোড হচ্ছে…</div>}
        {obj && (
          <article className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold leading-tight">{obj.name}</h3>
              {obj.aliases.length > 0 && (
                <div className="text-[11px] text-ink-muted">{obj.aliases.join(' · ')}</div>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded-sm border border-border-subtle bg-base/50 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-ink-subtle">
                  {obj.type}
                </span>
                <EvidenceBadge kind={obj.evidence} />
                {obj.survey && (
                  <span className="rounded-sm border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                    {obj.survey}
                  </span>
                )}
                <span className="rounded-sm border border-border-subtle bg-base/50 px-1.5 py-0.5 text-[10px] text-ink-subtle">
                  {obj.boundaryKind === 'physical' ? 'শারীরিক সীমানা' : obj.boundaryKind === 'flow-defined' ? 'প্রবাহ-সংজ্ঞায়িত' : 'মডেল-নির্ভর'}
                </span>
              </div>
            </div>

            {obj.summary && <p className="text-[12px] text-ink-subtle">{obj.summary}</p>}

            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
              <Field label={`Render অবস্থান (${frame})`}>
                {(() => { const p = positionForFrame(obj, frame); return `(${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`; })()}
              </Field>
              <Field label="Source comoving (Mpc)">
                ({obj.positionMpc.x.toFixed(1)}, {obj.positionMpc.y.toFixed(1)}, {obj.positionMpc.z.toFixed(1)})
              </Field>
              {obj.ra !== undefined && obj.dec !== undefined && (
                <Field label="RA / Dec">
                  {obj.ra.toFixed(2)}°, {obj.dec >= 0 ? '+' : ''}{obj.dec.toFixed(2)}°
                </Field>
              )}
              {obj.ra !== undefined && obj.dec !== undefined && (
                <div className="col-span-2">
                  <CoordinateFrameInspector
                    raDeg={obj.ra}
                    decDeg={obj.dec}
                    distanceMpc={obj.distanceMpc?.value}
                  />
                </div>
              )}
              {obj.redshift && <Field label="redshift">z = {obj.redshift.value.toFixed(3)}</Field>}
              {obj.distanceMpc && <Field label="দূরত্ব">{formatMpc(obj.distanceMpc.value)}</Field>}
              {obj.radiusMpc && <Field label="ব্যাসার্ধ">{formatMpc(obj.radiusMpc)}</Field>}
              {obj.massMsun && <Field label="ভর">{formatMassMsun(obj.massMsun.value)}</Field>}
              {obj.survey && <Field label="জরিপ">{obj.survey}</Field>}
            </dl>

            <div className="flex flex-wrap gap-1.5">
              <ActionButton onClick={() => flyToObject(obj)}>
                <Focus size={14} /> ফোকাস
              </ActionButton>
              <ActionButton onClick={() => pin(obj.id)}>
                <Pin size={14} /> পিন
              </ActionButton>
              <ActionButton onClick={() => setMode('compare')}>
                <GitCompare size={14} /> তুলনা
              </ActionButton>
              <ActionButton onClick={() => setShowWhy((v) => !v)}>
                <HelpCircle size={14} /> Why is this here?
              </ActionButton>
            </div>

            {showWhy && (
              <section aria-label="Why is this here ব্যাখ্যা" className="rounded-md border border-border-subtle bg-base/50 p-3 text-[12px] text-ink-subtle">
                <h4 className="mb-1 font-semibold text-ink">Why is this here?</h4>
                <ul className="list-disc space-y-1 pl-4">
                  {whyIsThisHere(obj).map((line, i) => <li key={i}>{line}</li>)}
                </ul>
              </section>
            )}

            {caveats.length > 0 && (
              <section aria-label="সতর্কতা" className="space-y-1.5">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">⚠ সতর্কতা ({caveats.length})</h4>
                {caveats.map((c) => (
                  <p key={c.id} className="rounded-sm border border-[#F0B35A]/40 bg-[#F0B35A]/10 px-2 py-1.5 text-[11px] text-ink">
                    <span aria-hidden>{c.icon}</span> {c.text}
                  </p>
                ))}
              </section>
            )}

            {frame === 'lightcone' && obj.vLosKms === undefined && (
              <p className="text-[11px] text-ink-muted">এই বস্তুর line-of-sight velocity অনুপস্থিত — Observed/Comoving টগলে এর অবস্থান বদলাবে না; velocity বানানো হয়নি।</p>
            )}

            {obj.distanceMpc && (
              <p className="text-[11px] text-ink-muted">
                H₀-রেঞ্জ: {distanceRangeForH0(obj.distanceMpc.value).low.toFixed(1)}–{distanceRangeForH0(obj.distanceMpc.value).high.toFixed(1)} Mpc (SH0ES–Planck18, ±৭%)
                {obj.distanceMpc.low !== undefined && obj.distanceMpc.high !== undefined
                  ? ` · উদ্ধৃত অনিশ্চয়তা: ${formatMpc(obj.distanceMpc.low)}–${formatMpc(obj.distanceMpc.high)}`
                  : ' · উদ্ধৃত অনিশ্চয়তা: অজানা / পরিমাপ নেই'}
              </p>
            )}

            <section>
              <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">সূত্র</h4>
              <ul className="space-y-1 text-[11px] text-ink-muted">
                {obj.sources.map((s, i) => (
                  <li key={i} className="flex items-center gap-1">
                    <ExternalLink size={10} />
                    {s.dataset} · {s.release}
                  </li>
                ))}
              </ul>
            </section>
          </article>
        )}
      </div>
    </aside>
  );
}

function StructureDirectory({
  objects,
  onSelect,
}: {
  objects: CosmicObject[];
  onSelect: (o: CosmicObject) => void;
}) {
  const [filter, setFilter] = useState<DirectoryFilter>('all');
  const surveyFilter = useExplorer((s) => s.filters.survey);
  const setSurveyFilter = useExplorer((s) => s.setSurveyFilter);
  const { data: apiStatus } = useApiStatus();

  const landmarks = useMemo(() => {
    const real = objects.filter((o) => {
      if (o.evidence === 'simulated') return false;
      if (surveyFilter && o.survey !== surveyFilter) return false;
      return true;
    });
    const distOf = (o: CosmicObject) =>
      o.distanceMpc?.value ?? Math.hypot(o.positionMpc.x, o.positionMpc.y, o.positionMpc.z);
    return [...real].sort((a, b) => distOf(a) - distOf(b));
  }, [objects, surveyFilter]);

  const filtered = useMemo(
    () => (filter === 'all' ? landmarks : landmarks.filter((o) => o.type === filter)),
    [landmarks, filter],
  );

  const groups = useMemo(() => {
    const distOf = (o: CosmicObject) =>
      o.distanceMpc?.value ?? Math.hypot(o.positionMpc.x, o.positionMpc.y, o.positionMpc.z);
    const localGroup = filtered.filter((o) => distOf(o) < 12);
    const nearbySuper = filtered.filter((o) => distOf(o) >= 12 && distOf(o) < 400 && o.type !== 'great-wall' && o.type !== 'void');
    const walls = filtered.filter((o) => o.type === 'great-wall');
    const voids = filtered.filter((o) => o.type === 'void');
    const deepFrontier = filtered.filter((o) => distOf(o) >= 400 && o.type !== 'great-wall' && o.type !== 'void');
    return [
      { title: 'লোকাল গ্রুপ ও শিট (L4–L6)', items: localGroup },
      { title: 'গুচ্ছ ও সুপারক্লাস্টার (L7–L10)', items: nearbySuper },
      { title: 'গ্রেট ওয়াল ও LQG (L10–L12)', items: walls },
      { title: 'মহাশূন্যতা (Cosmic Voids)', items: voids },
      { title: 'গভীর গুচ্ছ ও উচ্চ-z সীমানা (High-z)', items: deepFrontier },
    ].filter((g) => g.items.length > 0);
  }, [filtered]);

  return (
    <div className="space-y-3">
      <div className="space-y-1 text-[12px] text-ink-muted">
        <p className="flex items-center gap-1.5 font-medium text-ink">
          <Compass size={14} className="text-accent" />
          মহাজাগতিক কাঠামো ডিরেক্টরি ({landmarks.length})
        </p>
        <p>দৃশ্যে যেকোনো বিন্দুতে ক্লিক করুন অথবা নিচের তালিকা থেকে কাঠামো বেছে সরাসরি উড়ে যান।</p>
        <p className="text-[11px] text-ink-subtle">
          উৎস: {apiStatus?.source === 'live-api'
            ? `লাইভ FastAPI (${apiStatus.storageMode})`
            : 'অফলাইন স্ট্যাটিক ক্যাটালগ (SDSS/DESI/2MRS/Planck স্ন্যাপশট)'}
        </p>
        {surveyFilter && (
          <div className="flex items-center gap-2 pt-1">
            <span className="rounded-sm border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[10px] text-accent">
              জরিপ: {surveyFilter}
            </span>
            <button
              type="button"
              onClick={() => setSurveyFilter(null)}
              className="text-[10px] text-ink-subtle underline hover:text-ink"
            >
              ফিল্টার সরান
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1" role="group" aria-label="কাঠামোর ধরন ফিল্টার">
        {DIRECTORY_TABS.map((t) => {
          const active = filter === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(t.id)}
              className={
                'rounded-sm border px-2 py-1 text-[11px] transition-colors ' +
                (active
                  ? 'border-accent/50 bg-accent/15 text-accent'
                  : 'border-border-subtle bg-base/50 text-ink-subtle hover:text-ink')
              }
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-4">
        {groups.map((grp) => (
          <section key={grp.title}>
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              {grp.title} ({grp.items.length})
            </h3>
            <ul className="space-y-1.5">
              {grp.items.map((o) => {
                const dist = o.distanceMpc?.value
                  ?? Math.hypot(o.positionMpc.x, o.positionMpc.y, o.positionMpc.z);
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(o)}
                      className="w-full rounded-md border border-border-subtle bg-base/60 px-2.5 py-2 text-left transition-colors hover:border-accent/50 hover:bg-elevated/60"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[12px] font-medium leading-snug text-ink">
                          {o.name}
                        </span>
                        <EvidenceBadge kind={o.evidence} className="shrink-0" />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-ink-muted">
                        <span>{formatMpc(dist)}</span>
                        {o.redshift && <span>· z = {o.redshift.value.toFixed(o.redshift.value >= 1 ? 2 : 3)}</span>}
                        <span>· {o.type}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-[10px] uppercase tracking-wider text-ink-muted">{label}</dt>
      <dd className="font-mono tabular-nums text-ink">{children}</dd>
    </>
  );
}

function ActionButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-sm border border-border-subtle bg-base/60 px-2 py-1 text-[11px] text-ink-subtle hover:border-accent/50 hover:text-accent"
    >
      {children}
    </button>
  );
}
