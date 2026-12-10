/**
 * Binned Gaia DR3-era Milky Way circular-velocity observations.
 * Mirror of cosmos/datasets/milky-way/rotation-curve-gaia-dr3.json; a parity
 * test keeps the two in sync. Values are approximate bin centres for model
 * comparison, not a star-by-star catalogue.
 */
export interface RotationObservation {
  radiusKpc: number;
  velocityKmS: number;
  uncertaintyKmS: number;
}

export const GAIA_DR3_ROTATION_CURVE: RotationObservation[] = [
  { radiusKpc: 4.0, velocityKmS: 232.0, uncertaintyKmS: 10.0 },
  { radiusKpc: 5.0, velocityKmS: 235.0, uncertaintyKmS: 8.0 },
  { radiusKpc: 6.0, velocityKmS: 232.0, uncertaintyKmS: 7.0 },
  { radiusKpc: 7.0, velocityKmS: 233.0, uncertaintyKmS: 6.0 },
  { radiusKpc: 8.178, velocityKmS: 232.8, uncertaintyKmS: 8.0 },
  { radiusKpc: 10.0, velocityKmS: 228.0, uncertaintyKmS: 7.0 },
  { radiusKpc: 12.0, velocityKmS: 218.0, uncertaintyKmS: 8.0 },
  { radiusKpc: 15.0, velocityKmS: 205.0, uncertaintyKmS: 10.0 },
  { radiusKpc: 20.0, velocityKmS: 190.0, uncertaintyKmS: 12.0 },
  { radiusKpc: 25.0, velocityKmS: 178.0, uncertaintyKmS: 15.0 },
  { radiusKpc: 30.0, velocityKmS: 170.0, uncertaintyKmS: 18.0 },
];

export const GAIA_DR3_ROTATION_SOURCE =
  'Gaia DR3 astrometry/spectroscopy (Gaia Collaboration 2023, A&A 674, A1); binned circular velocities for model comparison';
