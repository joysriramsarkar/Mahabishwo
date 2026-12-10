/**
 * Centralized scientific evidence classification for Mahabishwo / COSMOS.
 *
 * The masterplan canon is OBS / REC / SIM / MOCK / UNC. The L0 Three.js
 * studio additionally needs VIS for purely decorative or procedural geometry.
 * This module is the single owner of the mapping so a renderer can never
 * silently present visualization-only geometry as measured data.
 *
 * OBS  - directly observed / catalogued measurement
 * REC  - reconstruction from observations (flow-defined, density field, ...)
 * SIM  - numerical simulation output
 * MOCK - synthetic test or placeholder data
 * VIS  - visualization-only procedural geometry, never scientific evidence
 * UNC  - unknown or unclassified
 */

export type EvidenceClass = 'OBS' | 'REC' | 'SIM' | 'MOCK' | 'VIS' | 'UNC';

export type BoundaryKindInput =
  | 'density_isosurface'
  | 'watershed'
  | 'catalogue_membership'
  | 'approximate_visual'
  | 'physical'
  | 'model-dependent'
  | 'flow-defined'
  | string;

export interface EvidenceSource {
  /** Explicit evidence tag from a catalog, renderer or measurement. */
  evidence?: string | null;
  /** Procedural geometry flag (seeded swarms, decorative shaders, ...). */
  procedural?: boolean;
  /** Scientific boundary definition attached to the object, if any. */
  boundaryKind?: BoundaryKindInput | null;
  /** True when the object carries real RA/Dec/distance/redshift coordinates. */
  hasRealCoordinates?: boolean;
  /** True when at least one cited measurement is attached. */
  hasMeasurement?: boolean;
  /** True for velocity-field / watershed reconstructions. */
  flowDefined?: boolean;
}

const EVIDENCE_ALIASES: Record<string, EvidenceClass> = {
  obs: 'OBS',
  observed: 'OBS',
  measurement: 'OBS',
  rec: 'REC',
  reconstructed: 'REC',
  inference: 'REC',
  sim: 'SIM',
  simulated: 'SIM',
  mock: 'MOCK',
  synthetic: 'MOCK',
  vis: 'VIS',
  visual: 'VIS',
  decorative: 'VIS',
  geometry: 'VIS',
  unk: 'UNC',
  unknown: 'UNC',
  unc: 'UNC',
};

/** Normalize a free-form evidence string from catalogs or renderer userData. */
export function normalizeEvidence(value?: string | null): EvidenceClass {
  if (!value) return 'UNC';
  const key = value.trim().toLowerCase();
  if (EVIDENCE_ALIASES[key]) return EVIDENCE_ALIASES[key];
  const upper = value.trim().toUpperCase() as EvidenceClass;
  return upper in { OBS: 1, REC: 1, SIM: 1, MOCK: 1, VIS: 1, UNC: 1 } ? upper : 'UNC';
}

/**
 * Classify a catalog entry or renderable geometry. Explicit tags win; otherwise
 * structural facts decide. Anything unidentifiable fails closed to UNC.
 */
export function classifyEvidence(source: EvidenceSource): EvidenceClass {
  const explicit = normalizeEvidence(source.evidence);
  if (explicit !== 'UNC') return explicit;

  if (source.procedural) return 'VIS';
  if (source.boundaryKind === 'approximate_visual') return 'VIS';
  if (source.flowDefined || source.boundaryKind === 'watershed') return 'REC';
  if (source.boundaryKind === 'density_isosurface' && source.hasMeasurement) return 'REC';
  if (source.hasRealCoordinates && source.hasMeasurement) return 'OBS';
  if (source.boundaryKind === 'catalogue_membership') return 'OBS';
  return 'UNC';
}

export const EVIDENCE_LABELS_BN: Record<EvidenceClass, string> = {
  OBS: 'পর্যবেক্ষণ',
  REC: 'পুনর্গঠন',
  SIM: 'সিমুলেশন',
  MOCK: 'কৃত্রিম ডেটা',
  VIS: 'দৃশ্যায়ন জ্যামিতি',
  UNC: 'অশ্রেণীকৃত',
};

/** HTML attributes for DOM nodes that display a value of this class. */
export function evidenceDomAttributes(level: EvidenceClass): Record<string, string> {
  return {
    'data-evidence': level,
    'data-evidence-label': EVIDENCE_LABELS_BN[level],
  };
}

/** Minimal structural type so this works with Three.js objects and plain nodes. */
export interface EvidenceTaggable {
  userData: Record<string, unknown>;
}

/**
 * Tag a renderable object (and everything below it) with its evidence class.
 * VIS geometry is always labeled, so it cannot be mistaken for observed data.
 */
export function tagEvidence<T extends EvidenceTaggable>(object: T, level: EvidenceClass): T {
  object.userData.evidence = level;
  object.userData.evidenceLabel = `${level} · ${EVIDENCE_LABELS_BN[level]}`;
  return object;
}

export interface EvidenceAudit {
  total: number;
  byClass: Record<EvidenceClass, number>;
  /** VIS nodes incorrectly presented as measured data. */
  mislabeled: string[];
}

/** Audit a set of tagged nodes. VIS must never be presented as OBS/REC/SIM. */
export function auditEvidence(nodes: Array<{ name?: string; userData?: Record<string, unknown> }>): EvidenceAudit {
  const byClass: Record<EvidenceClass, number> = {
    OBS: 0,
    REC: 0,
    SIM: 0,
    MOCK: 0,
    VIS: 0,
    UNC: 0,
  };
  const mislabeled: string[] = [];

  nodes.forEach((node, index) => {
    const level = normalizeEvidence(node.userData?.evidence as string | undefined);
    byClass[level] += 1;
    const claim = node.userData?.scientificClaim as string | undefined;
    if (level === 'VIS' && claim && claim !== 'VIS') {
      mislabeled.push(node.name ?? `node-${index}`);
    }
  });

  return { total: nodes.length, byClass, mislabeled };
}
