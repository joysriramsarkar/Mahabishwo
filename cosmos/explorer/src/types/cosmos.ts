export type ObjectType =
  | 'galaxy'
  | 'group'
  | 'cluster'
  | 'supercluster'
  | 'filament'
  | 'void'
  | 'great-wall'
  | 'cmb';

export type EvidenceKind = 'observed' | 'reconstructed' | 'simulated' | 'mock' | 'unknown';

/** Masterplan s9.4 UI provenance tags: OBS / REC / SIM / MOCK / UNC */
export const EVIDENCE_TAG: Record<EvidenceKind, string> = {
  observed: 'OBS',
  reconstructed: 'REC',
  simulated: 'SIM',
  mock: 'MOCK',
  unknown: 'UNC',
};

export type ScopeKind = 'extragalactic' | 'local';

export type BoundaryKind = 'physical' | 'model-dependent' | 'flow-defined';

export type CoordinateFrame = 'comoving' | 'proper' | 'lightcone';

export type DistanceKind = 'comoving' | 'luminosity' | 'light-travel' | 'proper';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface UncertainValue {
  value: number;
  unit: string;
  low?: number;
  high?: number;
  confidence?: number;
  method?: string;
}

export interface SourceRef {
  dataset: string;
  release: string;
  citation?: string;
  doi?: string;
  url?: string;
  accessedAt: string;
}

export interface WavelengthObservation {
  /** Observatory band or wavelength regime, e.g. "Optical (HST ACS)". */
  band: string;
  survey?: string;
  quantity?: string;
  value?: UncertainValue;
  note?: string;
}

export interface CosmicObject {
  id: string;
  name: string;
  aliases: string[];
  type: ObjectType;
  evidence: EvidenceKind;
  boundaryKind: BoundaryKind;
  /** Comoving heliocentric coordinates in Mpc. Not Solar-System-relative display frame. */
  positionMpc: Vec3;
  ra?: number;
  dec?: number;
  redshift?: UncertainValue;
  /** Line-of-sight peculiar velocity [km/s]. Absent = not measured/simulated. */
  vLosKms?: number;
  distanceMpc?: UncertainValue;
  distanceKind?: DistanceKind;
  massMsun?: UncertainValue;
  /** Mean density when explicitly catalogued; otherwise the inspector derives it from mass+radius and says so. */
  density?: UncertainValue;
  /** Multi-wavelength observations actually ingested for this object. Absent = no band value ingested. */
  observations?: WavelengthObservation[];
  radiusMpc?: number;
  parentId?: string;
  childIds?: string[];
  survey?: string;
  summary?: string;
  sources: SourceRef[];
}

export interface SurveyFootprintRegion {
  name: string;
  raMin: number;
  raMax: number;
  decMin: number;
  decMax: number;
}

export interface SurveyFootprint {
  id: string;
  label: string;
  release: string;
  coverage: 'partial' | 'full-sky' | 'region';
  areaDeg2: number;
  totalObjects: number;
  color: string;
  evidence: 'OBS';
  citation: string;
  url: string;
  galacticMaskDeg?: number;
  regions: SurveyFootprintRegion[];
  notes: string;
}

export type LayerId =
  | 'observable-boundary'
  | 'cmb'
  | 'cosmic-web'
  | 'superclusters'
  | 'clusters-groups'
  | 'galaxies'
  | 'filaments'
  | 'voids'
  | 'velocity-field'
  | 'survey-footprint'
  | 'uncertainty';

export interface LayerDef {
  id: LayerId;
  label: string;
  description: string;
  evidence: EvidenceKind[];
  defaultVisible: boolean;
  defaultOpacity: number;
}

export interface SurveyDataset {
  id: string;
  label: string;
  coverage: 'partial' | 'full-sky' | 'region';
  footprint?: { raMin: number; raMax: number; decMin: number; decMax: number };
  objects: number;
  release: string;
}
