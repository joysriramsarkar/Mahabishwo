/**
 * Bounded Milky Way mass-model fit against binned rotation-curve observations.
 *
 * The optimizer is a deterministic Nelder-Mead search in a logit parameter
 * space, so every trial stays inside the prior bounds derived from the
 * galaxy.json measurement uncertainties. The reported data chi-square is kept
 * separate from the Gaussian prior penalties on the three component masses.
 * Uncertainty bands come from deterministic prior-width parameter sampling;
 * they are not a posterior and must not be presented as one.
 */
import { GAIA_DR3_ROTATION_CURVE, type RotationObservation } from '../data/rotationCurveObservations';
import { mulberry32 } from '../utils/math';
import {
  MILKY_WAY_DEFAULT_PARAMS,
  evaluateMilkyWayRotation,
  type MilkyWayModelParams,
} from './galacticDynamics';

export type { RotationObservation };

export interface ParameterBounds {
  lo: number;
  hi: number;
}

export const MILKY_WAY_FIT_BOUNDS: Record<keyof MilkyWayModelParams, ParameterBounds> = {
  diskMassSolar: { lo: 3.4e10, hi: 5.8e10 },
  diskScaleLengthKpc: { lo: 2.2, hi: 3.0 },
  bulgeMassSolar: { lo: 1.0e10, hi: 2.2e10 },
  bulgeScaleRadiusKpc: { lo: 0.5, hi: 0.9 },
  haloVirialMassSolar: { lo: 6.5e11, hi: 1.65e12 },
  haloScaleRadiusKpc: { lo: 15.0, hi: 25.0 },
  haloConcentration: { lo: 9.0, hi: 14.0 },
};

/** Gaussian prior widths for component masses, from galaxy.json uncertainties. */
const MASS_PRIORS: Array<{ key: 'diskMassSolar' | 'bulgeMassSolar' | 'haloVirialMassSolar'; sigma: number }> = [
  { key: 'diskMassSolar', sigma: 0.6e10 },
  { key: 'bulgeMassSolar', sigma: 0.3e10 },
  { key: 'haloVirialMassSolar', sigma: 0.25e12 },
];

const PARAM_KEYS = Object.keys(MILKY_WAY_FIT_BOUNDS) as Array<keyof MilkyWayModelParams>;

export interface RotationResidual {
  radiusKpc: number;
  observedKmS: number;
  uncertaintyKmS: number;
  modelKmS: number;
  residualKmS: number;
  pull: number;
}

export interface MilkyWayFitResult {
  params: MilkyWayModelParams;
  defaultParams: MilkyWayModelParams;
  dataChi2: number;
  defaultDataChi2: number;
  priorChi2: number;
  degreesOfFreedom: number;
  reducedChi2: number;
  residuals: RotationResidual[];
  uncertaintyBand: Array<{ radiusKpc: number; lowerKmS: number; modelKmS: number; upperKmS: number }>;
  bandMethod: string;
  observations: number;
}

function assertObservations(observations: RotationObservation[]): void {
  if (!Array.isArray(observations) || observations.length < PARAM_KEYS.length + 1) {
    throw new Error(`rotation-curve fit needs at least ${PARAM_KEYS.length + 1} observations`);
  }
  for (const obs of observations) {
    if (!Number.isFinite(obs.radiusKpc) || obs.radiusKpc <= 0) throw new Error('observation radius must be positive');
    if (!Number.isFinite(obs.velocityKmS) || obs.velocityKmS < 0) throw new Error('observation velocity must be non-negative');
    if (!Number.isFinite(obs.uncertaintyKmS) || obs.uncertaintyKmS <= 0) throw new Error('observation uncertainty must be positive');
  }
}

export function dataChiSquare(observations: RotationObservation[], params: MilkyWayModelParams): number {
  assertObservations(observations);
  let total = 0;
  for (const obs of observations) {
    const model = evaluateMilkyWayRotation(obs.radiusKpc, params).vTotalKmS;
    total += ((model - obs.velocityKmS) / obs.uncertaintyKmS) ** 2;
  }
  return total;
}

function priorChiSquare(params: MilkyWayModelParams): number {
  let total = 0;
  for (const prior of MASS_PRIORS) {
    total += ((params[prior.key] - MILKY_WAY_DEFAULT_PARAMS[prior.key]) / prior.sigma) ** 2;
  }
  return total;
}

function toLogit(value: number, bounds: ParameterBounds): number {
  const frac = Math.min(0.999999, Math.max(0.000001, (value - bounds.lo) / (bounds.hi - bounds.lo)));
  return Math.log(frac / (1 - frac));
}

function fromLogit(u: number, bounds: ParameterBounds): number {
  const frac = 1 / (1 + Math.exp(-u));
  return bounds.lo + frac * (bounds.hi - bounds.lo);
}

function paramsFromVector(vector: number[]): MilkyWayModelParams {
  const params = { ...MILKY_WAY_DEFAULT_PARAMS };
  PARAM_KEYS.forEach((key, index) => {
    params[key] = fromLogit(vector[index]!, MILKY_WAY_FIT_BOUNDS[key]);
  });
  return params;
}

function nelderMead(objective: (vector: number[]) => number, start: number[], step = 0.35, maxIterations = 1600) {
  const n = start.length;
  const simplex: number[][] = [start.slice()];
  for (let i = 0; i < n; i++) {
    const point = start.slice();
    point[i] = point[i]! + step;
    simplex.push(point);
  }
  const values = simplex.map(objective);

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    const paired = simplex
      .map((point, index) => ({ point, value: values[index]! }))
      .sort((a, b) => a.value - b.value);
    paired.forEach((entry, index) => {
      simplex[index] = entry.point;
      values[index] = entry.value;
    });

    const spread = Math.max(...values.map((value) => Math.abs(value - values[0]!)));
    if (spread < 1e-10) break;

    const centroid = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) centroid[j] += simplex[i]![j]! / n;
    }
    const worst = simplex[n]!;
    const reflected = centroid.map((value, j) => value + (value - worst[j]!));
    const reflectedValue = objective(reflected);

    if (reflectedValue < values[0]!) {
      const expanded = centroid.map((value, j) => 2 * value - worst[j]!);
      const expandedValue = objective(expanded);
      if (expandedValue < reflectedValue) {
        simplex[n] = expanded;
        values[n] = expandedValue;
      } else {
        simplex[n] = reflected;
        values[n] = reflectedValue;
      }
      continue;
    }
    if (reflectedValue < values[n - 1]!) {
      simplex[n] = reflected;
      values[n] = reflectedValue;
      continue;
    }

    const contracted = centroid.map((value, j) => value + 0.5 * (worst[j]! - value));
    const contractedValue = objective(contracted);
    if (contractedValue < values[n]!) {
      simplex[n] = contracted;
      values[n] = contractedValue;
      continue;
    }
    for (let i = 1; i <= n; i++) {
      simplex[i] = simplex[i]!.map((value, j) => simplex[0]![j]! + 0.5 * (value - simplex[0]![j]!));
      values[i] = objective(simplex[i]!);
    }
  }
  const bestIndex = values.indexOf(Math.min(...values));
  return simplex[bestIndex]!;
}

function gaussian(random: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = random();
  v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function uncertaintyBand(observations: RotationObservation[], fit: MilkyWayModelParams) {
  const fractions: Record<keyof MilkyWayModelParams, number> = {
    diskMassSolar: 0.13,
    diskScaleLengthKpc: 0.1,
    bulgeMassSolar: 0.19,
    bulgeScaleRadiusKpc: 0.15,
    haloVirialMassSolar: 0.22,
    haloScaleRadiusKpc: 0.15,
    haloConcentration: 0.1,
  };
  const random = mulberry32(20261210);
  const samples: MilkyWayModelParams[] = [];
  for (let i = 0; i < 160; i++) {
    const params = { ...fit };
    for (const key of PARAM_KEYS) {
      const bounds = MILKY_WAY_FIT_BOUNDS[key];
      const perturbed = fit[key] * (1 + gaussian(random) * fractions[key]);
      params[key] = Math.min(bounds.hi, Math.max(bounds.lo, perturbed));
    }
    samples.push(params);
  }
  return observations.map((obs) => {
    const velocities = samples.map((params) => evaluateMilkyWayRotation(obs.radiusKpc, params).vTotalKmS);
    velocities.sort((a, b) => a - b);
    const modelKmS = evaluateMilkyWayRotation(obs.radiusKpc, fit).vTotalKmS;
    const lowerKmS = Math.min(velocities[Math.floor(velocities.length * 0.16)]!, modelKmS);
    const upperKmS = Math.max(velocities[Math.floor(velocities.length * 0.84)]!, modelKmS);
    return { radiusKpc: obs.radiusKpc, lowerKmS, modelKmS, upperKmS };
  });
}

/** Fit the bounded mass model to rotation-curve observations. */
export function fitMilkyWayMassModel(observations: RotationObservation[] = GAIA_DR3_ROTATION_CURVE): MilkyWayFitResult {
  assertObservations(observations);
  const start = PARAM_KEYS.map((key) => toLogit(MILKY_WAY_DEFAULT_PARAMS[key], MILKY_WAY_FIT_BOUNDS[key]));
  const objective = (vector: number[]) => {
    const params = paramsFromVector(vector);
    return dataChiSquare(observations, params) + priorChiSquare(params);
  };
  let best = nelderMead(objective, start, 0.5);
  best = nelderMead(objective, best, 0.22);
  best = nelderMead(objective, best, 0.1);
  const params = paramsFromVector(best);
  const defaultDataChi2 = dataChiSquare(observations, MILKY_WAY_DEFAULT_PARAMS);
  const dataChi2 = dataChiSquare(observations, params);
  const degreesOfFreedom = Math.max(1, observations.length - PARAM_KEYS.length);
  const residuals = observations.map((obs) => {
    const modelKmS = evaluateMilkyWayRotation(obs.radiusKpc, params).vTotalKmS;
    const residualKmS = modelKmS - obs.velocityKmS;
    return {
      radiusKpc: obs.radiusKpc,
      observedKmS: obs.velocityKmS,
      uncertaintyKmS: obs.uncertaintyKmS,
      modelKmS,
      residualKmS,
      pull: residualKmS / obs.uncertaintyKmS,
    };
  });
  return {
    params,
    defaultParams: MILKY_WAY_DEFAULT_PARAMS,
    dataChi2,
    defaultDataChi2,
    priorChi2: priorChiSquare(params),
    degreesOfFreedom,
    reducedChi2: dataChi2 / degreesOfFreedom,
    residuals,
    uncertaintyBand: uncertaintyBand(observations, params),
    bandMethod: 'deterministic prior-width parameter sampling (not a posterior)',
    observations: observations.length,
  };
}

let cachedDefaultFit: MilkyWayFitResult | null = null;

/** Cached fit to the bundled Gaia DR3 bins, for inspector rendering. */
export function getDefaultMilkyWayFit(): MilkyWayFitResult {
  cachedDefaultFit ??= fitMilkyWayMassModel(GAIA_DR3_ROTATION_CURVE);
  return cachedDefaultFit;
}
