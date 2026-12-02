/**
 * Milky Way physical mass distribution & circular rotation curve model.
 * Combines:
 * 1. Exponential Stellar Disk (Bland-Hawthorn & Gerhard 2016)
 * 2. Hernquist Bulge + Bar approximation
 * 3. Navarro-Frenk-White (NFW) Dark Matter Halo
 */

const G_KPC_KMS2_PER_MSUN = 4.30091e-6; // (kpc * (km/s)^2) / M_sun

export interface MilkyWayModelParams {
  diskMassSolar: number;
  diskScaleLengthKpc: number;
  bulgeMassSolar: number;
  bulgeScaleRadiusKpc: number;
  haloVirialMassSolar: number;
  haloScaleRadiusKpc: number;
  haloConcentration: number;
}

export const MILKY_WAY_DEFAULT_PARAMS: MilkyWayModelParams = {
  diskMassSolar: 4.6e10,
  diskScaleLengthKpc: 2.6,
  bulgeMassSolar: 1.6e10,
  bulgeScaleRadiusKpc: 0.7,
  haloVirialMassSolar: 1.15e12,
  haloScaleRadiusKpc: 19.6,
  haloConcentration: 11.2,
};

/** Enclosed mass M(<r) for an exponential disk M_d [1 - (1 + r/R_d) exp(-r/R_d)]. */
export function exponentialDiskEnclosedMass(
  rKpc: number,
  diskMassSolar = MILKY_WAY_DEFAULT_PARAMS.diskMassSolar,
  scaleLengthKpc = MILKY_WAY_DEFAULT_PARAMS.diskScaleLengthKpc
): number {
  if (rKpc <= 0) return 0;
  const x = rKpc / scaleLengthKpc;
  return diskMassSolar * (1 - (1 + x) * Math.exp(-x));
}

/** Enclosed mass M(<r) for a Hernquist bulge M_b * (r / (r + a))^2. */
export function hernquistBulgeEnclosedMass(
  rKpc: number,
  bulgeMassSolar = MILKY_WAY_DEFAULT_PARAMS.bulgeMassSolar,
  scaleRadiusKpc = MILKY_WAY_DEFAULT_PARAMS.bulgeScaleRadiusKpc
): number {
  if (rKpc <= 0) return 0;
  const frac = rKpc / (rKpc + scaleRadiusKpc);
  return bulgeMassSolar * frac * frac;
}

/** Enclosed mass M(<r) for an NFW dark matter halo. */
export function nfwHaloEnclosedMass(
  rKpc: number,
  virialMassSolar = MILKY_WAY_DEFAULT_PARAMS.haloVirialMassSolar,
  scaleRadiusKpc = MILKY_WAY_DEFAULT_PARAMS.haloScaleRadiusKpc,
  concentration = MILKY_WAY_DEFAULT_PARAMS.haloConcentration
): number {
  if (rKpc <= 0) return 0;
  const fC = Math.log(1 + concentration) - concentration / (1 + concentration);
  const x = rKpc / scaleRadiusKpc;
  const fX = Math.log(1 + x) - x / (1 + x);
  return virialMassSolar * (fX / fC);
}

export interface RotationCurvePoint {
  radiusKpc: number;
  vTotalKmS: number;
  vDiskKmS: number;
  vBulgeKmS: number;
  vHaloKmS: number;
  enclosedMassSolar: number;
}

/** Evaluate decomposed rotation velocity v_c(r) in km/s at galactocentric radius rKpc. */
export function evaluateMilkyWayRotation(
  radiusKpc: number,
  params: MilkyWayModelParams = MILKY_WAY_DEFAULT_PARAMS
): RotationCurvePoint {
  const r = Math.max(radiusKpc, 0.05);
  const mDisk = exponentialDiskEnclosedMass(r, params.diskMassSolar, params.diskScaleLengthKpc);
  const mBulge = hernquistBulgeEnclosedMass(r, params.bulgeMassSolar, params.bulgeScaleRadiusKpc);
  const mHalo = nfwHaloEnclosedMass(
    r,
    params.haloVirialMassSolar,
    params.haloScaleRadiusKpc,
    params.haloConcentration
  );
  const mTotal = mDisk + mBulge + mHalo;

  const vDiskKmS = Math.sqrt((G_KPC_KMS2_PER_MSUN * mDisk) / r);
  const vBulgeKmS = Math.sqrt((G_KPC_KMS2_PER_MSUN * mBulge) / r);
  const vHaloKmS = Math.sqrt((G_KPC_KMS2_PER_MSUN * mHalo) / r);
  const vTotalKmS = Math.sqrt((G_KPC_KMS2_PER_MSUN * mTotal) / r);

  return {
    radiusKpc: r,
    vTotalKmS,
    vDiskKmS,
    vBulgeKmS,
    vHaloKmS,
    enclosedMassSolar: mTotal,
  };
}

/** Sample Milky Way rotation curve across 0.5..30 kpc. */
export function computeMilkyWayRotationCurve(
  radiiKpc: number[] = [0.5, 1, 2, 4, 6, 8.178, 12, 16, 20, 25, 30],
  params: MilkyWayModelParams = MILKY_WAY_DEFAULT_PARAMS
): RotationCurvePoint[] {
  return radiiKpc.map((r) => evaluateMilkyWayRotation(r, params));
}
