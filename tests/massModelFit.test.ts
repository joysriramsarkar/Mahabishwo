import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GAIA_DR3_ROTATION_CURVE } from '../src/data/rotationCurveObservations';
import {
  MILKY_WAY_FIT_BOUNDS,
  dataChiSquare,
  fitMilkyWayMassModel,
} from '../src/physics/massModelFit';
import { MILKY_WAY_DEFAULT_PARAMS } from '../src/physics/galacticDynamics';

const dataset = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../cosmos/datasets/milky-way/rotation-curve-gaia-dr3.json', import.meta.url)),
    'utf8',
  ),
) as { points: Array<{ radiusKpc: number; velocityKmS: number; uncertaintyKmS: number }> };

describe('Milky Way mass-model fit to Gaia DR3 rotation bins', () => {
  it('keeps the TS observations in parity with the JSON dataset', () => {
    expect(GAIA_DR3_ROTATION_CURVE).toEqual(dataset.points);
  });

  it('improves the data chi-square while staying inside prior bounds', () => {
    const fit = fitMilkyWayMassModel(GAIA_DR3_ROTATION_CURVE);
    expect(fit.defaultDataChi2).toBeGreaterThan(20);
    expect(fit.dataChi2).toBeLessThan(fit.defaultDataChi2);
    expect(fit.dataChi2).toBeLessThan(15);
    for (const [key, bounds] of Object.entries(MILKY_WAY_FIT_BOUNDS)) {
      const value = fit.params[key as keyof typeof fit.params];
      expect(value).toBeGreaterThanOrEqual(bounds.lo);
      expect(value).toBeLessThanOrEqual(bounds.hi);
    }
    const chiFromResiduals = fit.residuals.reduce((sum, row) => sum + row.pull ** 2, 0);
    expect(chiFromResiduals).toBeCloseTo(fit.dataChi2, 6);
    expect(dataChiSquare(GAIA_DR3_ROTATION_CURVE, fit.params)).toBeCloseTo(fit.dataChi2, 6);
    expect(dataChiSquare(GAIA_DR3_ROTATION_CURVE, MILKY_WAY_DEFAULT_PARAMS)).toBeCloseTo(fit.defaultDataChi2, 6);
  });

  it('returns an uncertainty band enclosing the fitted curve', () => {
    const fit = fitMilkyWayMassModel(GAIA_DR3_ROTATION_CURVE);
    expect(fit.uncertaintyBand).toHaveLength(GAIA_DR3_ROTATION_CURVE.length);
    for (const band of fit.uncertaintyBand) {
      expect(Number.isFinite(band.lowerKmS)).toBe(true);
      expect(band.lowerKmS).toBeLessThanOrEqual(band.modelKmS);
      expect(band.modelKmS).toBeLessThanOrEqual(band.upperKmS);
    }
    expect(fit.bandMethod).toContain('not a posterior');
  });

  it('rejects non-positive uncertainties instead of fitting them', () => {
    expect(() => fitMilkyWayMassModel([{ radiusKpc: 8, velocityKmS: 220, uncertaintyKmS: 0 }])).toThrow();
  });
});
