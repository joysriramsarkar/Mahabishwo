import { useEffect, useMemo, useRef } from 'react';
import { useExplorer } from '@/state/explorer';
import { useAllObjects } from '@/data/queries';
import { EvidenceBadge } from '@/components/ui/Badge';
import { formatMpc } from '@/lib/format';
import type { CosmicObject } from '@/types/cosmos';

const W = 1080;
const H = 540;

/** Convert Galactic (l, b) degrees (J2000) to Equatorial (ra, dec) degrees. */
function galacticToEquatorial(lDeg: number, bDeg: number): { ra: number; dec: number } {
  const deg = Math.PI / 180;
  const raNGP = 192.85948 * deg;
  const decNGP = 27.12825 * deg;
  const lNCP = 122.93192 * deg;
  const l = lDeg * deg;
  const b = bDeg * deg;

  const sinDec =
    Math.sin(b) * Math.sin(decNGP) +
    Math.cos(b) * Math.cos(decNGP) * Math.cos(lNCP - l);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec)));

  const y = Math.cos(b) * Math.sin(lNCP - l);
  const x =
    Math.sin(b) * Math.cos(decNGP) -
    Math.cos(b) * Math.sin(decNGP) * Math.cos(lNCP - l);
  const ra = ((raNGP + Math.atan2(y, x)) / deg + 360) % 360;
  return { ra, dec: dec / deg };
}

/** Build SVG path data for a constant galactic-latitude curve, splitting on RA wrap. */
function buildGalacticCurvePath(bDeg: number): string {
  const segments: string[] = [];
  let prevRa: number | null = null;
  let current: string[] = [];

  for (let l = 0; l <= 360; l += 3) {
    const { ra, dec } = galacticToEquatorial(l, bDeg);
    const x = (ra / 360) * W;
    const y = H / 2 - (dec / 90) * (H / 2);
    if (prevRa !== null && Math.abs(ra - prevRa) > 180) {
      if (current.length > 1) segments.push(current.join(' '));
      current = [`M ${x.toFixed(1)} ${y.toFixed(1)}`];
    } else {
      current.push(`${current.length === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    prevRa = ra;
  }
  if (current.length > 1) segments.push(current.join(' '));
  return segments.join(' ');
}

function getRaDec(o: CosmicObject): { ra: number; dec: number } | null {
  if (o.ra !== undefined && o.dec !== undefined) return { ra: o.ra, dec: o.dec };
  const r = Math.hypot(o.positionMpc.x, o.positionMpc.y, o.positionMpc.z);
  if (r === 0) return null;
  const ra = ((Math.atan2(o.positionMpc.y, o.positionMpc.x) * 180) / Math.PI + 360) % 360;
  const dec = (Math.asin(Math.max(-1, Math.min(1, o.positionMpc.z / r))) * 180) / Math.PI;
  return { ra, dec };
}

const SKY_LABEL_IDS = new Set([
  'virgo',
  'shapley',
  'sloan-great-wall',
  'boss-great-wall',
  'giant-arc',
  'hercules-crb-wall',
  'jades-gs-z14-0',
  'gn-z11',
  'saraswati-supercluster',
]);

export function ViewportSky() {
  const { data } = useAllObjects();
  const filters = useExplorer((s) => s.filters);
  const cosmicWebOn = useExplorer((s) => s.layers['cosmic-web'].visible);
  const selectedId = useExplorer((s) => s.selectedId);
  const hoveredId = useExplorer((s) => s.hoveredId);
  const select = useExplorer((s) => s.select);
  const hover = useExplorer((s) => s.hover);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const visibleObjects = useMemo(() => {
    return (data ?? []).filter((o) => {
      if (!cosmicWebOn && (o.id.startsWith('sim-web-') || o.id.startsWith('sim-void-'))) {
        return false;
      }
      if (filters.types.length && !filters.types.includes(o.type)) return false;
      if (filters.evidence.length && !filters.evidence.includes(o.evidence)) return false;
      if (filters.maxRedshift !== undefined) {
        const z = o.redshift?.value;
        if (z === undefined || z > filters.maxRedshift) return false;
      }
      return true;
    });
  }, [data, filters, cosmicWebOn]);

  const { simGalaxies, overlayMarkers } = useMemo(() => {
    const sim: Array<{ x: number; y: number; color: string; obj: CosmicObject }> = [];
    const markers: Array<{ x: number; y: number; ra: number; dec: number; obj: CosmicObject }> = [];

    for (const o of visibleObjects) {
      const coords = getRaDec(o);
      if (!coords) continue;
      const x = (coords.ra / 360) * W;
      const y = H / 2 - (coords.dec / 90) * (H / 2);

      if (o.type === 'galaxy' && o.evidence === 'simulated') {
        const z = o.redshift?.value ?? 0;
        const color =
          z >= 4 ? '#F0B35A' : z >= 1.5 ? '#A78BFA' : z >= 0.35 ? '#818CF8' : '#7DD3FC';
        sim.push({ x, y, color, obj: o });
      } else {
        markers.push({ x, y, ra: coords.ra, dec: coords.dec, obj: o });
      }
    }
    return { simGalaxies: sim, overlayMarkers: markers };
  }, [visibleObjects]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 0.65;
    for (const pt of simGalaxies) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 0.8, pt.y - 0.8, 1.8, 1.8);
    }
  }, [simGalaxies]);

  const galacticCurves = useMemo(() => ({
    center: buildGalacticCurvePath(0),
    north: buildGalacticCurvePath(10),
    south: buildGalacticCurvePath(-10),
    sgrA: galacticToEquatorial(0, 0),
  }), []);

  const activeObj = useMemo(
    () => visibleObjects.find((o) => o.id === (hoveredId ?? selectedId)) ?? null,
    [visibleObjects, hoveredId, selectedId],
  );

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const sx = ((e.clientX - rect.left) / rect.width) * W;
    const sy = ((e.clientY - rect.top) / rect.height) * H;
    let best: CosmicObject | null = null;
    let bestDist = 144; // 12 px radius squared in 1080x540 space
    for (const pt of simGalaxies) {
      const dx = pt.x - sx;
      const dy = pt.y - sy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist) {
        bestDist = d2;
        best = pt.obj;
      }
    }
    select(best?.id ?? null);
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-[#020409] p-3 pt-14 md:pt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink">
            সর্ব-আকাশ মানচিত্র (Equirectangular Sky Atlas · RA / Dec)
          </span>
          <span className="text-ink-muted">
            দৃশ্যমান: {visibleObjects.length.toLocaleString('en-US')} বস্তু
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-ink-subtle">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#F472B6]" /> গ্রেট ওয়াল
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#56D4E8]" /> OBS
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#A78BFA]" /> REC
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#F0B35A]" /> উচ্চ-z (z ≥ 4) / ভয়েড
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#7DD3FC]" /> SIM গ্যালাক্সি
          </span>
          <span className="inline-flex items-center gap-1 text-[#FBBF24]">
            <span className="inline-block h-2 w-3 rounded-sm bg-[#D97706]/40 border border-[#F59E0B]/60" /> Zone of Avoidance |b|&lt;10°
          </span>
        </div>
      </div>

      <div className="relative grid flex-1 place-items-center overflow-hidden">
        <div className="relative aspect-[2/1] max-h-full w-full max-w-[1160px] rounded border border-border-subtle bg-[#03060E]">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="relative h-full w-full"
            onClick={handleSvgClick}
            role="img"
            aria-label="Equirectangular sky atlas showing galaxies, superclusters, great walls, and the Milky Way Zone of Avoidance"
          >
            {/* Coordinate Grid: RA every 30°, Dec every 30° */}
            {Array.from({ length: 13 }).map((_, i) => {
              const ra = i * 30;
              const x = (ra / 360) * W;
              return (
                <g key={`ra-${ra}`}>
                  <line x1={x} x2={x} y1={0} y2={H} stroke="#1E2942" strokeWidth={0.9} />
                  {i < 12 && (
                    <text x={x + 4} y={13} fill="#8290AA" fontSize="10">
                      {ra}°
                    </text>
                  )}
                </g>
              );
            })}
            {Array.from({ length: 7 }).map((_, i) => {
              const dec = -90 + i * 30;
              const y = H / 2 - (dec / 90) * (H / 2);
              return (
                <g key={`dec-${dec}`}>
                  <line
                    x1={0}
                    x2={W}
                    y1={y}
                    y2={y}
                    stroke={dec === 0 ? '#2B3A5C' : '#1E2942'}
                    strokeWidth={dec === 0 ? 1.2 : 0.9}
                  />
                  {dec !== 90 && dec !== -90 && (
                    <text x={4} y={y - 4} fill="#8290AA" fontSize="10">
                      {dec > 0 ? `+${dec}°` : `${dec}°`}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Milky Way Galactic Plane & Zone of Avoidance (|b| < 10°) */}
            <path
              d={galacticCurves.center}
              fill="none"
              stroke="#D97706"
              strokeWidth={46}
              strokeOpacity={0.13}
              strokeLinecap="round"
            />
            <path
              d={galacticCurves.center}
              fill="none"
              stroke="#FBBF24"
              strokeWidth={1.3}
              strokeOpacity={0.55}
            />
            <path
              d={galacticCurves.north}
              fill="none"
              stroke="#F59E0B"
              strokeWidth={0.9}
              strokeDasharray="4 4"
              strokeOpacity={0.45}
            />
            <path
              d={galacticCurves.south}
              fill="none"
              stroke="#F59E0B"
              strokeWidth={0.9}
              strokeDasharray="4 4"
              strokeOpacity={0.45}
            />
            <g
              transform={`translate(${(galacticCurves.sgrA.ra / 360) * W}, ${H / 2 - (galacticCurves.sgrA.dec / 90) * (H / 2)})`}
            >
              <circle r={4.5} fill="#FBBF24" opacity={0.85} />
              <text x={7} y={3} fill="#FBBF24" fontSize="9.5" opacity={0.9}>
                Galactic Center (ZoA)
              </text>
            </g>

            {/* Landmarks, Great Walls, Clusters, Superclusters, Voids, Observed Galaxies */}
            {overlayMarkers.map(({ x, y, obj }) => {
              const isSim = obj.evidence === 'simulated';
              const isSelected = selectedId === obj.id;
              const isHovered = hoveredId === obj.id;
              const isVoid = obj.type === 'void';
              const isWall = obj.type === 'great-wall';
              const color = isWall
                ? '#F472B6'
                : isVoid
                  ? '#F0B35A'
                  : obj.evidence === 'observed'
                    ? (obj.redshift?.value ?? 0) >= 6 ? '#FB7185' : '#56D4E8'
                    : obj.evidence === 'reconstructed'
                      ? '#A78BFA'
                      : '#818CF8';
              const r = isSim ? 2.2 : isWall ? 5.2 : obj.type === 'supercluster' ? 4.4 : 3.6;

              return (
                <g
                  key={obj.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    select(obj.id);
                  }}
                  onMouseEnter={() => hover(obj.id)}
                  onMouseLeave={() => hover(null)}
                >
                  {(isSelected || isHovered) && (
                    <circle
                      cx={x}
                      cy={y}
                      r={r + 5}
                      fill="none"
                      stroke="#FDE047"
                      strokeWidth={1.6}
                    />
                  )}
                  {isVoid ? (
                    <circle
                      cx={x}
                      cy={y}
                      r={isSim ? 3.5 : 6.5}
                      fill="none"
                      stroke={color}
                      strokeWidth={isSim ? 0.9 : 1.5}
                      strokeDasharray="2 2"
                      opacity={isSim ? 0.45 : 0.85}
                    />
                  ) : (
                    <circle
                      cx={x}
                      cy={y}
                      r={r}
                      fill={color}
                      opacity={isSim ? 0.55 : 0.95}
                      stroke={!isSim ? '#05070D' : undefined}
                      strokeWidth={!isSim ? 0.7 : undefined}
                    />
                  )}
                  {SKY_LABEL_IDS.has(obj.id) && (
                    <text
                      x={x + 6}
                      y={y + 3}
                      fill="#F2F5FA"
                      fontSize="9.5"
                      className="pointer-events-none"
                    >
                      {obj.name.split(' (')[0]}
                    </text>
                  )}
                  <title>
                    {obj.name} ({obj.type} · {obj.evidence})
                  </title>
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
                {activeObj.ra !== undefined && activeObj.dec !== undefined
                  ? `RA ${activeObj.ra.toFixed(1)}° · Dec ${activeObj.dec.toFixed(1)}° · `
                  : ''}
                {activeObj.distanceMpc ? formatMpc(activeObj.distanceMpc.value) : ''}
                {activeObj.redshift ? ` · z = ${activeObj.redshift.value.toFixed(3)}` : ''}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
