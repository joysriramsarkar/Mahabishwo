/**
 * Pure facts behind the Scientific Inspectors (issue #9).
 * Nothing here invents a measurement: derived density is labelled derived,
 * missing uncertainties stay unknown, and wavelength rows without an ingested
 * band value say so explicitly.
 */
import type { CosmicObject, UncertainValue } from '@/types/cosmos';

export interface DensityFact {
  value: UncertainValue;
  derived: boolean;
}

export function meanDensity(obj: CosmicObject): DensityFact | null {
  if (obj.density && Number.isFinite(obj.density.value)) {
    return { value: obj.density, derived: false };
  }
  const mass = obj.massMsun?.value;
  const radius = obj.radiusMpc;
  if (typeof mass !== 'number' || typeof radius !== 'number') return null;
  if (!Number.isFinite(mass) || !Number.isFinite(radius) || mass <= 0 || radius <= 0) return null;
  const value = (3 * mass) / (4 * Math.PI * radius ** 3);
  return {
    value: {
      value,
      unit: 'Msun/Mpc^3',
      method: 'Derived uniform-sphere mean density: 3M/(4πR³); not a measured density profile',
    },
    derived: true,
  };
}

export interface UncertaintyRow {
  label: string;
  known: boolean;
  value?: UncertainValue;
  method?: string;
}

function row(label: string, value?: UncertainValue): UncertaintyRow {
  return value
    ? { label, known: true, value, method: value.method }
    : { label, known: false };
}

export function uncertaintyRows(obj: CosmicObject): UncertaintyRow[] {
  return [
    row('দূরত্ব', obj.distanceMpc),
    row('Redshift', obj.redshift),
    row('ভর', obj.massMsun),
    row('ঘনত্ব', obj.density),
  ];
}

export interface WavelengthRow {
  band: string;
  survey?: string;
  quantity?: string;
  value?: UncertainValue;
  note?: string;
  explicit: boolean;
}

export function wavelengthRows(obj: CosmicObject): WavelengthRow[] {
  if (obj.observations?.length) {
    return obj.observations.map((obs) => ({ ...obs, explicit: true }));
  }
  const rows: WavelengthRow[] = [];
  if (obj.survey) {
    rows.push({
      band: 'সংখ্যাগত ব্যান্ড মান ইনজেস্ট করা হয়নি',
      survey: obj.survey,
      note: 'শুধু জরিপের নাম নথিভুক্ত আছে; কোনো তরঙ্গদৈর্ঘ্য-ভিত্তিক মান বানানো হয়নি।',
      explicit: false,
    });
  }
  for (const source of obj.sources) {
    rows.push({
      band: 'সংখ্যাগত ব্যান্ড মান ইনজেস্ট করা হয়নি',
      survey: source.dataset,
      quantity: source.release,
      note: 'সূত্র নথিভুক্ত আছে; ব্যান্ড-নির্দিষ্ট সংখ্যাগত পর্যবেক্ষণ এই বস্তুর জন্য ইনজেস্ট করা হয়নি।',
      explicit: false,
    });
  }
  return rows;
}

export function isNonObservedEvidence(obj: CosmicObject): boolean {
  return obj.evidence === 'simulated' || obj.evidence === 'mock';
}
