import { describe, expect, it } from 'vitest';
import type { CosmicObject } from '@/types/cosmos';
import { meanDensity, uncertaintyRows, wavelengthRows } from '@/lib/scientificInspector';

const base: CosmicObject = {
  id: 'fixture',
  name: 'Fixture',
  aliases: [],
  type: 'cluster',
  evidence: 'observed',
  boundaryKind: 'physical',
  positionMpc: { x: 1, y: 2, z: 3 },
  sources: [{ dataset: 'Fixture Survey', release: 'DR1', accessedAt: '2026-12-10' }],
};

describe('scientific inspector facts', () => {
  it('derives uniform-sphere density only from mass and radius', () => {
    const density = meanDensity({ ...base, massMsun: { value: 1.2e15, unit: 'Msun' }, radiusMpc: 2.2 });
    expect(density?.derived).toBe(true);
    expect(density?.value.value).toBeCloseTo((3 * 1.2e15) / (4 * Math.PI * 2.2 ** 3), 3);
    expect(meanDensity(base)).toBeNull();
  });

  it('prefers an explicitly catalogued density over a derived one', () => {
    const density = meanDensity({
      ...base,
      density: { value: 42, unit: 'Msun/Mpc^3' },
      massMsun: { value: 1e15, unit: 'Msun' },
      radiusMpc: 1,
    });
    expect(density).toMatchObject({ derived: false, value: { value: 42 } });
  });

  it('keeps missing uncertainties unknown instead of inventing ranges', () => {
    const rows = uncertaintyRows(base);
    expect(rows.every((row) => !row.known)).toBe(true);
    const withDistance = uncertaintyRows({ ...base, distanceMpc: { value: 10, unit: 'Mpc' } });
    expect(withDistance[0]?.known).toBe(true);
  });

  it('labels un-ingested wavelength rows explicitly', () => {
    const fallback = wavelengthRows(base);
    expect(fallback[0]?.explicit).toBe(false);
    expect(fallback[0]?.note).toContain('ইনজেস্ট করা হয়নি');

    const explicit = wavelengthRows({
      ...base,
      observations: [{ band: 'Optical', survey: 'Fixture', quantity: 'distance', value: { value: 10, unit: 'Mpc' } }],
    });
    expect(explicit[0]?.explicit).toBe(true);
    expect(explicit[0]?.band).toBe('Optical');
  });
});
