import { describe, expect, it } from 'vitest';
import { SUPERCLUSTERS } from '../src/data/cosmicData';
import type { SuperclusterData } from '../src/core/types';
import {
  cloudInCellDensity,
  densityContrast,
  reconstructedPosition,
  reconstructSuperclusters,
  redshiftToDistanceMpc,
} from '../src/data/superclusterReconstruction';
import { getSuperclusterMemberNodes } from '../src/universe/superclusters';

function fixture(overrides: Partial<SuperclusterData> = {}): SuperclusterData {
  return {
    id: 'fixture',
    name: 'Fixture',
    nameBn: 'ফিক্সচার',
    description: 'fixture',
    descriptionBn: 'ফিক্সচার',
    color: '#ffffff',
    position: [1, 2, 3],
    radiusMly: 100,
    galaxyCount: 1,
    massSOL: '1',
    members: [],
    sourceUrl: 'https://example.invalid/fixture',
    sourceName: 'Fixture source',
    ...overrides,
  };
}

describe('supercluster reconstruction pipeline', () => {
  it('converts redshift to a Hubble distance and rejects invalid redshifts', () => {
    expect(redshiftToDistanceMpc(0.06)).toBeCloseTo(257, 0);
    expect(redshiftToDistanceMpc(-0.1)).toBeNull();
    expect(redshiftToDistanceMpc(Number.NaN)).toBeNull();
  });

  it('derives a REC Cartesian position from RA/Dec/distance, never OBS', () => {
    const position = reconstructedPosition(fixture({
      mass: { value: 1e17, unit: 'solar_mass', uncertainty: null, evidence: 'REC', source: 'fixture' },
      boundary: {
        kind: 'density_isosurface',
        definition: 'fixture overdensity',
        referenceModel: 'fixture',
        sourceUrl: 'https://example.invalid/fixture',
        confidence: 'medium',
      },
      realCoordinates: { raDeg: 0, decDeg: 0, distanceMpc: 100 },
    }));
    expect(position?.evidence).toBe('REC');
    expect(position?.x).toBeCloseTo(75, 6);
    expect(position?.y).toBe(0);
    expect(position?.z).toBe(0);
  });

  it('reconstructs the catalogued nearby superclusters and explicitly falls back to VIS', () => {
    const results = reconstructSuperclusters(SUPERCLUSTERS);
    const reconstructed = results.filter((result) => result.center !== null);
    expect(reconstructed.length).toBeGreaterThanOrEqual(10);
    expect(reconstructed.every((result) => result.evidence === 'REC')).toBe(true);
    expect(results.find((result) => result.id === 'saraswati')).toMatchObject({
      center: null,
      evidence: 'VIS',
      boundaryKind: 'approximate_visual',
    });
  });

  it('puts the first member node on the reconstructed centre', () => {
    const vela = SUPERCLUSTERS.find((sc) => sc.id === 'vela_supercluster')!;
    const position = reconstructedPosition(vela)!;
    const nodes = getSuperclusterMemberNodes(vela);
    expect(nodes[0]!.world.x).toBeCloseTo(position.x, 6);
    expect(nodes[0]!.world.y).toBeCloseTo(position.y, 6);
    expect(nodes[0]!.world.z).toBeCloseTo(position.z, 6);
  });

  it('deposits cloud-in-cell weights and computes positive density contrast', () => {
    const field = cloudInCellDensity([
      { x: 0, y: 0, z: 0, weight: 2 },
      { x: 0.1, y: 0.1, z: 0.1, weight: 3 },
      { x: 10, y: 10, z: 10, weight: 5 },
    ], 8);
    const total = field.grid.reduce((sum, value) => sum + value, 0);
    expect(total).toBeCloseTo(10, 6);
    expect(field.max).toBeGreaterThan(field.mean);
    const contrast = densityContrast(field);
    expect(contrast.length).toBe(field.grid.length);
    expect(Math.max(...contrast)).toBeGreaterThan(0);
  });
});
