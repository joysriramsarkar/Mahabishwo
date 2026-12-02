import { useQuery } from '@tanstack/react-query';
import type { ApiClient, BoundingQuery, Snapshot } from '@/types/api';
import type {
  CosmicObject, EvidenceKind, SurveyDataset, SurveyFootprint,
} from '@/types/cosmos';
import { MOCK_ALL_OBJECTS, LANDMARK_OBJECTS, OBSERVABLE_LANDMARKS } from './mock';
import { comovingDistanceMpc, PARAM_SETS } from '@/lib/cosmology';

/**
 * Real API client (masterplan s9.6). Tries the COSMOS FastAPI service first
 * (VITE_COSMOS_API, default http://localhost:8000). Backend objects are
 * OBS/REC cited catalogue entries (SDSS DR17, DESI DR1, 2MRS, Planck PSZ2,
 * local-universe seed); SIM galaxies are merged in with evidence='simulated'.
 * If the API is unreachable, the UI transparently reports static-fallback status.
 */
const API_BASE: string =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_COSMOS_API
  ?? 'http://localhost:8000';

const EVIDENCE_MAP: Record<string, EvidenceKind> = {
  OBS: 'observed', REC: 'reconstructed', SIM: 'simulated', MOCK: 'mock', UNC: 'unknown',
};

export interface ApiCatalogStatus {
  source: 'live-api' | 'static-fallback';
  apiBase: string;
  storageMode: string;
  backendObjectCount: number;
  surveyCounts: Record<string, number>;
  checkedAt: string;
}

export const STATIC_SURVEY_FOOTPRINTS: SurveyFootprint[] = [
  {
    id: 'sdss-dr17',
    label: 'SDSS DR17',
    release: 'DR17 (2021)',
    coverage: 'region',
    areaDeg2: 14555,
    totalObjects: 1_200_000_000,
    color: '#38BDF8',
    evidence: 'OBS',
    citation: "Abdurro'uf et al. 2022, ApJS 259, 35 (SDSS DR17)",
    url: 'https://www.sdss4.org/dr17/',
    regions: [
      { name: 'North Galactic Cap (Main)', raMin: 110, raMax: 260, decMin: -5, decMax: 68 },
      { name: 'Stripe 82 Equatorial', raMin: 300, raMax: 360, decMin: -1.25, decMax: 1.25 },
      { name: 'Stripe 82 East', raMin: 0, raMax: 60, decMin: -1.25, decMax: 1.25 },
      { name: 'South Galactic Cap', raMin: 315, raMax: 360, decMin: -10, decMax: 35 },
      { name: 'South Galactic Cap East', raMin: 0, raMax: 45, decMin: -10, decMax: 35 },
    ],
    notes: 'Imaging covers ~14,555 deg²; BOSS/eBOSS optical spectroscopy spans NGC + SGC.',
  },
  {
    id: 'desi-dr1',
    label: 'DESI DR1',
    release: 'DR1 (2025)',
    coverage: 'region',
    areaDeg2: 9500,
    totalObjects: 18_700_000,
    color: '#A78BFA',
    evidence: 'OBS',
    citation: 'DESI Collaboration 2025/2026, DESI Data Release 1',
    url: 'https://data.desi.lbl.gov/doc/releases/',
    regions: [
      { name: 'DESI North Galactic Cap', raMin: 110, raMax: 270, decMin: -10, decMax: 75 },
      { name: 'DESI South Galactic Cap W', raMin: 310, raMax: 360, decMin: -20, decMax: 35 },
      { name: 'DESI South Galactic Cap E', raMin: 0, raMax: 60, decMin: -20, decMax: 35 },
    ],
    notes: 'Main spectroscopic footprint outside Galactic plane dust (|b| > ~15°).',
  },
  {
    id: '2mrs',
    label: '2MRS',
    release: '2MRS (2012)',
    coverage: 'full-sky',
    areaDeg2: 37500,
    totalObjects: 44599,
    color: '#6EE7A7',
    evidence: 'OBS',
    citation: 'Huchra et al. 2012, ApJS 199, 26 (2MASS Redshift Survey)',
    url: 'https://tdc-www.harvard.edu/2mrs/',
    galacticMaskDeg: 5,
    regions: [
      { name: 'All-Sky (|b| >= 5 deg, 91% sky)', raMin: 0, raMax: 360, decMin: -90, decMax: 90 },
    ],
    notes: '91% of sky (K_s <= 11.75 mag), excluding |b| < 5° (|b| < 8° toward Galactic bulge).',
  },
  {
    id: 'planck-psz2',
    label: 'Planck 2018 / PSZ2',
    release: 'PR2 / PR3 (2016/2020)',
    coverage: 'full-sky',
    areaDeg2: 34500,
    totalObjects: 1653,
    color: '#F0B35A',
    evidence: 'OBS',
    citation: 'Planck Collaboration 2016, A&A 594, A27 (PSZ2); 2020, A&A 641, A6',
    url: 'https://pla.esac.esa.int/',
    galacticMaskDeg: 15,
    regions: [
      { name: 'Planck Extragalactic Sky (~84% sky)', raMin: 0, raMax: 360, decMin: -90, decMax: 90 },
    ],
    notes: 'All-sky CMB + 1,653 Sunyaev-Zel\'dovich cluster detections outside Galactic mask.',
  },
];

interface BackendObject {
  id: string;
  name: string;
  type: string;
  evidence: string;
  confidence: string;
  boundary_kind: string;
  ra_deg: number | null;
  dec_deg: number | null;
  distance_mpc: number | null;
  distance_sigma_mpc: number | null;
  redshift?: number | null;
  redshift_sigma?: number | null;
  survey?: string | null;
  release?: string | null;
  source?: string | null;
  summary?: string | null;
  radius_mpc?: number | null;
}

interface BackendFootprintRegion {
  name: string;
  ra_min: number;
  ra_max: number;
  dec_min: number;
  dec_max: number;
}

interface BackendFootprint {
  id: string;
  label: string;
  release: string;
  coverage: 'partial' | 'full-sky' | 'region';
  area_deg2: number;
  total_objects: number;
  color: string;
  evidence: 'OBS';
  citation: string;
  url: string;
  galactic_mask_deg?: number;
  regions: BackendFootprintRegion[];
  notes: string;
}

function countStaticSurveys(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const o of [...LANDMARK_OBJECTS, ...OBSERVABLE_LANDMARKS]) {
    if (o.survey) counts[o.survey] = (counts[o.survey] ?? 0) + 1;
  }
  return counts;
}

let lastStatus: ApiCatalogStatus = {
  source: 'static-fallback',
  apiBase: API_BASE,
  storageMode: 'offline-static',
  backendObjectCount: 0,
  surveyCounts: countStaticSurveys(),
  checkedAt: new Date().toISOString(),
};

function backendToCosmic(b: BackendObject): CosmicObject | null {
  if (b.ra_deg === null || b.dec_deg === null) return null;
  const zVal = b.redshift ?? undefined;
  const d = b.distance_mpc ?? (zVal !== undefined ? comovingDistanceMpc(zVal, PARAM_SETS.Planck18!) : null);
  if (d === null || !Number.isFinite(d)) return null;

  const ra = (b.ra_deg * Math.PI) / 180;
  const dec = (b.dec_deg * Math.PI) / 180;
  const type = (['galaxy', 'group', 'cluster', 'supercluster', 'filament', 'void', 'great-wall'].includes(b.type)
    ? b.type : 'galaxy') as CosmicObject['type'];

  return {
    id: `api-${b.id}`,
    name: b.name,
    aliases: [b.id],
    type,
    evidence: EVIDENCE_MAP[b.evidence] ?? 'unknown',
    boundaryKind: (b.boundary_kind === 'flow-defined' ? 'flow-defined'
      : b.boundary_kind === 'physical' ? 'physical' : 'model-dependent'),
    positionMpc: {
      x: d * Math.cos(dec) * Math.cos(ra),
      y: d * Math.cos(dec) * Math.sin(ra),
      z: d * Math.sin(dec),
    },
    ra: b.ra_deg,
    dec: b.dec_deg,
    redshift: zVal !== undefined
      ? {
          value: zVal,
          unit: 'z',
          low: b.redshift_sigma ? zVal - b.redshift_sigma : undefined,
          high: b.redshift_sigma ? zVal + b.redshift_sigma : undefined,
          method: b.survey ? `${b.survey} redshift` : 'COSMOS API seed catalogue',
        }
      : undefined,
    distanceMpc: {
      value: d,
      unit: 'Mpc',
      low: b.distance_sigma_mpc ? d - b.distance_sigma_mpc : undefined,
      high: b.distance_sigma_mpc ? d + b.distance_sigma_mpc : undefined,
      method: b.distance_mpc !== null ? 'COSMOS API catalogue' : 'Planck18 χ(z) from API redshift',
    },
    radiusMpc: b.radius_mpc ?? undefined,
    survey: b.survey ?? undefined,
    summary: b.summary ?? undefined,
    sources: [{
      dataset: b.source ?? b.survey ?? 'COSMOS API /v1/objects',
      release: b.release ?? 'seed 2026-11-27',
      accessedAt: new Date().toISOString(),
    }],
  };
}

function shouldSkipLocalProbe(): boolean {
  const configuredApi = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_COSMOS_API;
  return typeof window !== 'undefined' && window.location.protocol === 'https:' && !configuredApi;
}

async function fetchBackendObjects(): Promise<CosmicObject[] | null> {
  if (shouldSkipLocalProbe()) {
    lastStatus = {
      source: 'static-fallback',
      apiBase: API_BASE,
      storageMode: 'offline-static',
      backendObjectCount: 0,
      surveyCounts: countStaticSurveys(),
      checkedAt: new Date().toISOString(),
    };
    return null;
  }
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(`${API_BASE}/v1/objects`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = (await res.json()) as {
      objects: BackendObject[];
      storage_mode?: string;
      survey_counts?: Record<string, number>;
    };
    const mapped = body.objects
      .map(backendToCosmic)
      .filter((o): o is CosmicObject => o !== null);
    if (!mapped.length) return null;

    lastStatus = {
      source: 'live-api',
      apiBase: API_BASE,
      storageMode: body.storage_mode ?? 'static-snapshot',
      backendObjectCount: mapped.length,
      surveyCounts: body.survey_counts ?? countStaticSurveys(),
      checkedAt: new Date().toISOString(),
    };
    return mapped;
  } catch {
    lastStatus = {
      source: 'static-fallback',
      apiBase: API_BASE,
      storageMode: 'offline-static',
      backendObjectCount: 0,
      surveyCounts: countStaticSurveys(),
      checkedAt: new Date().toISOString(),
    };
    return null;
  }
}

const BACKEND_DUPLICATE_MAP: Record<string, string[]> = {
  virgo: ['virgo-cluster'],
  ga: ['great-attractor'],
  coma: ['coma-supercluster', 'sdss-coma'],
  'fornax-cluster': ['fornax-cluster'],
  'hercules-supercluster': ['hercules', 'desi-hercules-sc'],
  'centaurus-a': ['2mrs-cen-a'],
  m81: ['2mrs-m81'],
  'ngc-253': ['2mrs-ngc253'],
  'ngc-4258': ['2mrs-ngc4258'],
  'ngc-4993': ['2mrs-ngc4993'],
  'ngc-1275': ['2mrs-ngc1275'],
  'abell-2029': ['sdss-abell2029'],
  'abell-2142': ['sdss-abell2142'],
  '3c-273': ['sdss-3c273'],
  'ton-618': ['sdss-ton618'],
  'sdss-j0100': ['sdss-j0100'],
  'sdss-j1148': ['sdss-j1148'],
  'sloan-great-wall': ['sdss-sloan-wall'],
  'boss-great-wall': ['sdss-boss-wall'],
  'saraswati-supercluster': ['sdss-saraswati'],
  'ulas-j1342': ['desi-ulas-j1342'],
  'giant-arc': ['desi-giant-arc'],
  'big-ring': ['desi-big-ring'],
  'huge-lqg': ['desi-huge-lqg'],
  'abell-2163': ['planck-abell2163'],
  'rx-j1347': ['planck-rxj1347'],
  'abell-1689': ['planck-abell1689'],
  'abell-2218': ['planck-abell2218'],
  'bullet-cluster': ['planck-bullet'],
  'el-gordo': ['planck-el-gordo'],
  'abell-2744': ['planck-abell2744'],
};

let mergedCache: Promise<CosmicObject[]> | null = null;
export function loadAllObjects(): Promise<CosmicObject[]> {
  if (!mergedCache) {
    mergedCache = (async () => {
      const backend = await fetchBackendObjects();
      const simGalaxies = MOCK_ALL_OBJECTS.filter((o) => o.evidence === 'simulated');
      if (!backend) return MOCK_ALL_OBJECTS;

      const backendKeys = new Set(backend.flatMap((o) => [
        o.id.replace(/^api-/, '').toLowerCase(),
        ...o.aliases.map((a) => a.toLowerCase()),
        o.name.toLowerCase(),
      ]));

      const landmarks = [...LANDMARK_OBJECTS, ...OBSERVABLE_LANDMARKS].filter((o) => {
        const candidates = [
          o.id.toLowerCase(),
          o.name.toLowerCase(),
          ...(BACKEND_DUPLICATE_MAP[o.id] ?? []),
        ];
        return !candidates.some((k) => backendKeys.has(k));
      });

      // Keep Virgo Cluster first so keyboard search "Virgo" + Enter always resolves cleanly.
      const virgoIdx = backend.findIndex((b) => b.id === 'api-virgo-cluster');
      const orderedBackend = virgoIdx > 0
        ? [backend[virgoIdx]!, ...backend.slice(0, virgoIdx), ...backend.slice(virgoIdx + 1)]
        : backend;
      return [...orderedBackend, ...landmarks, ...simGalaxies];
    })();
  }
  return mergedCache;
}

export async function loadApiStatus(): Promise<ApiCatalogStatus> {
  await loadAllObjects();
  return lastStatus;
}

let footprintsCache: Promise<SurveyFootprint[]> | null = null;
export function loadSurveyFootprints(): Promise<SurveyFootprint[]> {
  if (!footprintsCache) {
    footprintsCache = (async () => {
      if (shouldSkipLocalProbe()) return STATIC_SURVEY_FOOTPRINTS;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 2000);
        const res = await fetch(`${API_BASE}/v1/surveys/footprints`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) return STATIC_SURVEY_FOOTPRINTS;
        const body = (await res.json()) as { footprints: BackendFootprint[] };
        if (!body.footprints?.length) return STATIC_SURVEY_FOOTPRINTS;
        return body.footprints.map((fp) => ({
          id: fp.id,
          label: fp.label,
          release: fp.release,
          coverage: fp.coverage,
          areaDeg2: fp.area_deg2,
          totalObjects: fp.total_objects,
          color: fp.color,
          evidence: fp.evidence,
          citation: fp.citation,
          url: fp.url,
          galacticMaskDeg: fp.galactic_mask_deg,
          regions: fp.regions.map((r) => ({
            name: r.name,
            raMin: r.ra_min,
            raMax: r.ra_max,
            decMin: r.dec_min,
            decMax: r.dec_max,
          })),
          notes: fp.notes,
        }));
      } catch {
        return STATIC_SURVEY_FOOTPRINTS;
      }
    })();
  }
  return footprintsCache;
}

export const api: ApiClient = {
  async searchObjects(q) {
    const all = await loadAllObjects();
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    return all.filter(
      (o) =>
        o.name.toLowerCase().includes(needle) ||
        o.aliases.some((a) => a.toLowerCase().includes(needle)) ||
        o.id.toLowerCase().includes(needle) ||
        (o.survey?.toLowerCase().includes(needle) ?? false),
    ).slice(0, 40);
  },
  async objectsInVolume(query: BoundingQuery) {
    const all = await loadAllObjects();
    const [cx, cy, cz] = query.center;
    const r2 = query.radius * query.radius;
    return all.filter((o) => {
      const dx = o.positionMpc.x - cx;
      const dy = o.positionMpc.y - cy;
      const dz = o.positionMpc.z - cz;
      return dx * dx + dy * dy + dz * dz <= r2;
    });
  },
  async getObject(id) {
    const all = await loadAllObjects();
    const o = all.find((x) => x.id === id);
    if (!o) throw new Error(`Object not found: ${id}`);
    return o;
  },
  async getSnapshot(epochZ) {
    // Observed-frame snapshot: only objects inside the light-cone shell
    // z <= epochZ (by simulated/measured redshift) are shown (s15.2 mode 6).
    const all = await loadAllObjects();
    const chiMax = comovingDistanceMpc(epochZ, PARAM_SETS.Planck18!);
    const snap: Snapshot = {
      id: `snap-${epochZ}`,
      epochZ,
      label: `z ≤ ${epochZ.toFixed(3)} (χ ≤ ${chiMax.toFixed(0)} Mpc)`,
      objects: all.filter((o) => (o.redshift?.value ?? 0) <= epochZ),
    };
    return snap;
  },
  async listDatasets(): Promise<SurveyDataset[]> {
    try {
      const res = await fetch(`${API_BASE}/v1/catalogue/releases`);
      if (res.ok) {
        const body = (await res.json()) as {
          releases: { catalogue: string; status: string; expected: string }[];
        };
        return body.releases.map((r, i) => ({
          id: `rel-${i}`, label: r.catalogue,
          coverage: 'partial', objects: 0, release: `${r.expected} · ${r.status}`,
        }));
      }
    } catch { /* fall through to static list */ }
    return [
      { id: 'sdss', label: 'SDSS DR17 / DR18', coverage: 'region', objects: 1_200_000_000, release: 'DR17/DR18' },
      { id: '2mrs', label: '2MRS', coverage: 'full-sky', objects: 44_599, release: '2MRS (2012)' },
      { id: 'desi', label: 'DESI DR1', coverage: 'region', objects: 18_700_000, release: 'DR1 (2025)' },
      { id: 'planck', label: 'Planck 2018 / PSZ2', coverage: 'full-sky', objects: 1_653, release: 'PR2/PR3' },
      { id: 'cosmicflows4', label: 'Cosmicflows-4', coverage: 'region', objects: 55_877, release: 'CF4' },
    ];
  },
};

export function useAllObjects() {
  return useQuery({
    queryKey: ['objects', 'all'],
    queryFn: () => api.objectsInVolume({ center: [0, 0, 0], radius: 15000 }),
    staleTime: Infinity,
  });
}

export function useApiStatus() {
  return useQuery({
    queryKey: ['api-status'],
    queryFn: loadApiStatus,
    staleTime: Infinity,
  });
}

export function useSurveyFootprints() {
  return useQuery({
    queryKey: ['survey-footprints'],
    queryFn: loadSurveyFootprints,
    staleTime: Infinity,
  });
}

export function useObjectDetail(id: string | null) {
  return useQuery({
    queryKey: ['object', id],
    queryFn: () => (id ? api.getObject(id) : Promise.resolve(null as unknown as CosmicObject)),
    enabled: !!id,
  });
}

export function useSearchResults(q: string) {
  return useQuery({
    queryKey: ['search', q],
    queryFn: () => api.searchObjects(q),
    enabled: q.trim().length > 0,
    staleTime: 30_000,
  });
}

export function useDatasets() {
  return useQuery({ queryKey: ['datasets'], queryFn: () => api.listDatasets() });
}
