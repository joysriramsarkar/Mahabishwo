import type { Vec3 } from '@/types/cosmos';

function comparePts(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
): boolean {
  if (ax !== bx) return ax < bx;
  if (ay !== by) return ay < by;
  return az <= bz;
}

/**
 * Deterministic quadratic Bezier control point for an organic curved cosmic filament.
 * Symmetric in (A, B) so FilamentLayer and SIM galaxy generation follow the exact same arc.
 */
export function filamentControlPoint(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
): Vec3 {
  const forward = comparePts(ax, ay, az, bx, by, bz);
  const p1x = forward ? ax : bx;
  const p1y = forward ? ay : by;
  const p1z = forward ? az : bz;
  const p2x = forward ? bx : ax;
  const p2y = forward ? by : ay;
  const p2z = forward ? bz : az;

  const dx = p2x - p1x;
  const dy = p2y - p1y;
  const dz = p2z - p1z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) {
    return { x: (ax + bx) * 0.5, y: (ay + by) * 0.5, z: (az + bz) * 0.5 };
  }

  // Build an orthonormal frame perpendicular to edge (p2 - p1)
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;
  const rx = Math.abs(uy) < 0.88 ? 0 : 1;
  const ry = Math.abs(uy) < 0.88 ? 1 : 0;
  const rz = 0;

  let v1x = uy * rz - uz * ry;
  let v1y = uz * rx - ux * rz;
  let v1z = ux * ry - uy * rx;
  const v1Len = Math.hypot(v1x, v1y, v1z) || 1;
  v1x /= v1Len;
  v1y /= v1Len;
  v1z /= v1Len;

  const v2x = uy * v1z - uz * v1y;
  const v2y = uz * v1x - ux * v1z;
  const v2z = ux * v1y - uy * v1x;

  const seed = Math.sin(
    p1x * 0.0173 + p1y * 0.0317 + p1z * 0.0521 +
    p2x * 0.0293 + p2y * 0.0419 + p2z * 0.0113,
  ) * 43758.5453;
  const frac1 = seed - Math.floor(seed);
  const seed2 = Math.sin(seed * 1.6180339 + 0.713) * 19283.41;
  const frac2 = seed2 - Math.floor(seed2);

  const angle = frac1 * Math.PI * 2;
  const bend = len * (0.11 + frac2 * 0.14);
  const off1 = Math.cos(angle) * bend;
  const off2 = Math.sin(angle) * bend;

  return {
    x: (ax + bx) * 0.5 + v1x * off1 + v2x * off2,
    y: (ay + by) * 0.5 + v1y * off1 + v2y * off2,
    z: (az + bz) * 0.5 + v1z * off1 + v2z * off2,
  };
}

export function evalQuadraticBezier(
  ax: number, ay: number, az: number,
  cx: number, cy: number, cz: number,
  bx: number, by: number, bz: number,
  t: number,
): Vec3 {
  const u = 1 - t;
  const w0 = u * u;
  const w1 = 2 * u * t;
  const w2 = t * t;
  return {
    x: w0 * ax + w1 * cx + w2 * bx,
    y: w0 * ay + w1 * cy + w2 * by,
    z: w0 * az + w1 * cz + w2 * bz,
  };
}
