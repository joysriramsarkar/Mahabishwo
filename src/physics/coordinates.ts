/**
 * Astronomical coordinate reference transformations:
 * ICRS (RA, Dec, Distance) <-> Galactic (l, b) <-> Supergalactic (SGL, SGB) <-> Cartesian Mpc.
 */

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Standard J2000 ICRS -> Galactic rotation matrix (Hipparcos / ESA 1997).
 */
const ICRS_TO_GAL = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.4448296300, 0.7469822445],
  [-0.8676661490, -0.1980763734, 0.4559837762],
] as const;

/**
 * Galactic North Supergalactic Pole (de Vaucouleurs et al. 1991):
 * l_0 = 47.37 deg, b_0 = +6.32 deg; SGL = 0 at l = 137.37 deg, b = 0.
 */
const SGP_L_RAD = 47.37 * DEG_TO_RAD;
const SGP_B_RAD = 6.32 * DEG_TO_RAD;

export interface EquatorialCoord {
  raDeg: number;
  decDeg: number;
  distanceMpc?: number;
}

export interface GalacticCoord {
  lDeg: number;
  bDeg: number;
}

export interface SupergalacticCoord {
  sglDeg: number;
  sgbDeg: number;
}

export interface Cartesian3 {
  x: number;
  y: number;
  z: number;
}

/** Celestial reference frames understood by the spatial store and inspectors. */
export type CoordinateFrame = 'ICRS' | 'FK5' | 'Galactic' | 'Supergalactic';

/** All transforms use the J2000.0 equatorial reference frame. */
export const COORDINATE_EPOCH = 'J2000.0' as const;

function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/** Convert spherical (lonDeg, latDeg, radius) to Cartesian right-handed coordinates. */
export function sphericalToCartesian(lonDeg: number, latDeg: number, radius = 1): Cartesian3 {
  const lon = lonDeg * DEG_TO_RAD;
  const lat = latDeg * DEG_TO_RAD;
  const cosLat = Math.cos(lat);
  return {
    x: radius * cosLat * Math.cos(lon),
    y: radius * cosLat * Math.sin(lon),
    z: radius * Math.sin(lat),
  };
}

/** Convert ICRS (RA, Dec) in degrees to Galactic (l, b) in degrees. */
export function icrsToGalactic(raDeg: number, decDeg: number): GalacticCoord {
  const u = sphericalToCartesian(raDeg, decDeg, 1);
  const gx = ICRS_TO_GAL[0][0] * u.x + ICRS_TO_GAL[0][1] * u.y + ICRS_TO_GAL[0][2] * u.z;
  const gy = ICRS_TO_GAL[1][0] * u.x + ICRS_TO_GAL[1][1] * u.y + ICRS_TO_GAL[1][2] * u.z;
  const gz = ICRS_TO_GAL[2][0] * u.x + ICRS_TO_GAL[2][1] * u.y + ICRS_TO_GAL[2][2] * u.z;
  const bRad = Math.asin(Math.max(-1, Math.min(1, gz)));
  const lRad = Math.atan2(gy, gx);
  return {
    lDeg: normalizeDeg(lRad * RAD_TO_DEG),
    bDeg: bRad * RAD_TO_DEG,
  };
}

/** Convert Galactic (l, b) in degrees to Supergalactic (SGL, SGB) in degrees. */
export function galacticToSupergalactic(lDeg: number, bDeg: number): SupergalacticCoord {
  const l = lDeg * DEG_TO_RAD;
  const b = bDeg * DEG_TO_RAD;
  const sinB = Math.sin(b);
  const cosB = Math.cos(b);
  const dl = l - SGP_L_RAD;

  const sinSgb = sinB * Math.sin(SGP_B_RAD) + cosB * Math.cos(SGP_B_RAD) * Math.cos(dl);
  const sgbRad = Math.asin(Math.max(-1, Math.min(1, sinSgb)));
  const y = cosB * Math.sin(dl);
  const x = sinB * Math.cos(SGP_B_RAD) - cosB * Math.sin(SGP_B_RAD) * Math.cos(dl);
  // SGL = 0 lies at l = 137.37, b = 0 -> shift atan2 by +90 deg
  const sglDeg = normalizeDeg(Math.atan2(y, x) * RAD_TO_DEG + 90);
  return {
    sglDeg,
    sgbDeg: sgbRad * RAD_TO_DEG,
  };
}

/** Convert Cartesian back to spherical (longitude, latitude, radius). */
export function cartesianToSpherical(v: Cartesian3): { lonDeg: number; latDeg: number; radius: number } {
  const radius = Math.hypot(v.x, v.y, v.z);
  if (radius === 0) return { lonDeg: 0, latDeg: 0, radius: 0 };
  return {
    lonDeg: normalizeDeg(Math.atan2(v.y, v.x) * RAD_TO_DEG),
    latDeg: Math.asin(Math.max(-1, Math.min(1, v.z / radius))) * RAD_TO_DEG,
    radius,
  };
}

/** Convert Galactic (l, b) back to ICRS (RA, Dec). Exact inverse of icrsToGalactic. */
export function galacticToIcrs(lDeg: number, bDeg: number): { raDeg: number; decDeg: number } {
  const l = lDeg * DEG_TO_RAD;
  const b = bDeg * DEG_TO_RAD;
  const gx = Math.cos(b) * Math.cos(l);
  const gy = Math.cos(b) * Math.sin(l);
  const gz = Math.sin(b);
  // Transpose of the orthogonal J2000 ICRS -> Galactic matrix.
  const x = ICRS_TO_GAL[0][0] * gx + ICRS_TO_GAL[1][0] * gy + ICRS_TO_GAL[2][0] * gz;
  const y = ICRS_TO_GAL[0][1] * gx + ICRS_TO_GAL[1][1] * gy + ICRS_TO_GAL[2][1] * gz;
  const z = ICRS_TO_GAL[0][2] * gx + ICRS_TO_GAL[1][2] * gy + ICRS_TO_GAL[2][2] * gz;
  return {
    raDeg: normalizeDeg(Math.atan2(y, x) * RAD_TO_DEG),
    decDeg: Math.asin(Math.max(-1, Math.min(1, z))) * RAD_TO_DEG,
  };
}

/** Convert Supergalactic (SGL, SGB) back to Galactic (l, b). */
export function supergalacticToGalactic(sglDeg: number, sgbDeg: number): GalacticCoord {
  const alpha = (sglDeg - 90) * DEG_TO_RAD;
  const sgb = sgbDeg * DEG_TO_RAD;
  const sinSgb = Math.sin(sgb);
  const cosSgb = Math.cos(sgb);

  // Galactic-frame pole and zero-longitude basis of the supergalactic system.
  const px = Math.cos(SGP_B_RAD) * Math.cos(SGP_L_RAD);
  const py = Math.cos(SGP_B_RAD) * Math.sin(SGP_L_RAD);
  const pz = Math.sin(SGP_B_RAD);
  const qx = -Math.sin(SGP_L_RAD);
  const qy = Math.cos(SGP_L_RAD);
  // r = p x q
  const rx = -pz * qy;
  const ry = pz * qx;
  const rz = px * qy - py * qx;

  const gx = sinSgb * px + cosSgb * (Math.cos(alpha) * rx + Math.sin(alpha) * qx);
  const gy = sinSgb * py + cosSgb * (Math.cos(alpha) * ry + Math.sin(alpha) * qy);
  const gz = sinSgb * pz + cosSgb * (Math.cos(alpha) * rz);
  return {
    lDeg: normalizeDeg(Math.atan2(gy, gx) * RAD_TO_DEG),
    bDeg: Math.asin(Math.max(-1, Math.min(1, gz))) * RAD_TO_DEG,
  };
}

/** Cartesian Mpc in the ICRS basis -> RA/Dec + radial distance. */
export function cartesianToIcrs(v: Cartesian3): EquatorialCoord {
  const s = cartesianToSpherical(v);
  return { raDeg: s.lonDeg, decDeg: s.latDeg, distanceMpc: s.radius };
}

/** Cartesian Mpc in the supergalactic basis -> RA/Dec + radial distance. */
export function cartesianSupergalacticToIcrs(v: Cartesian3): EquatorialCoord {
  const s = cartesianToSpherical(v);
  const gal = supergalacticToGalactic(s.lonDeg, s.latDeg);
  const icrs = galacticToIcrs(gal.lDeg, gal.bDeg);
  return { ...icrs, distanceMpc: s.radius };
}

/** Full transform bundle for inspector & spatial catalog registration. */
export function transformEquatorialCoordinates(coord: EquatorialCoord) {
  const galactic = icrsToGalactic(coord.raDeg, coord.decDeg);
  const supergalactic = galacticToSupergalactic(galactic.lDeg, galactic.bDeg);
  const dist = coord.distanceMpc ?? 1;
  return {
    epoch: COORDINATE_EPOCH,
    frames: ['ICRS', 'Galactic', 'Supergalactic'] as CoordinateFrame[],
    icrs: { raDeg: coord.raDeg, decDeg: coord.decDeg, distanceMpc: coord.distanceMpc ?? null },
    galactic,
    supergalactic,
    cartesianEquatorialMpc: sphericalToCartesian(coord.raDeg, coord.decDeg, dist),
    cartesianSupergalacticMpc: sphericalToCartesian(supergalactic.sglDeg, supergalactic.sgbDeg, dist),
  };
}
