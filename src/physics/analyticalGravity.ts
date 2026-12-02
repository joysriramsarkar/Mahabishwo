/**
 * Analytical Newtonian + NFW Dark Matter Halo gravity kernel matching the
 * ground-truth equations in `scripts/train_gravity.py`.
 *
 * Kept separate from `neuralGravity.ts` so initial page boot stays lightweight
 * and never pulls ONNX Runtime / WASM bundles until Collision Mode starts.
 */

const G_CONST = 1.0;
const SOFTENING_SQ = 2.0 * 2.0;
const DM_HALO_STRENGTH = 14.0;
const DM_CORE_RADIUS_SQ = 25.0;
const GLOBAL_HALO_STRENGTH = 0.35;
const GLOBAL_CORE_SQ = 12.0;

let lastAnalyticalMs = 0;

export function getLastAnalyticalMs(): number {
  return lastAnalyticalMs;
}

export function computeAnalyticalAcceleration(
  inputArray: Float32Array,
  starCount: number,
  outArray: Float32Array,
  recordTiming = true
): Float32Array {
  const t0 = recordTiming ? performance.now() : 0;
  for (let i = 0; i < starCount; i++) {
    const off = i * 11;
    const x = inputArray[off];
    const y = inputArray[off + 1];
    const z = inputArray[off + 2];

    const x1 = inputArray[off + 3];
    const y1 = inputArray[off + 4];
    const z1 = inputArray[off + 5];

    const x2 = inputArray[off + 6];
    const y2 = inputArray[off + 7];
    const z2 = inputArray[off + 8];

    const m1 = inputArray[off + 9];
    const m2 = inputArray[off + 10];

    const r1x = x1 - x;
    const r1y = y1 - y;
    const r1z = z1 - z;
    const d1Sq = r1x * r1x + r1y * r1y + r1z * r1z + SOFTENING_SQ;
    const d1 = Math.sqrt(d1Sq);
    const f1 = (G_CONST * m1) / (d1Sq * d1) + (DM_HALO_STRENGTH * (m1 / 500.0)) / (d1Sq + DM_CORE_RADIUS_SQ);

    const r2x = x2 - x;
    const r2y = y2 - y;
    const r2z = z2 - z;
    const d2Sq = r2x * r2x + r2y * r2y + r2z * r2z + SOFTENING_SQ;
    const d2 = Math.sqrt(d2Sq);
    const f2 = (G_CONST * m2) / (d2Sq * d2) + (DM_HALO_STRENGTH * (m2 / 500.0)) / (d2Sq + DM_CORE_RADIUS_SQ);

    const dcSq = x * x + y * y + z * z + GLOBAL_CORE_SQ;
    const fg = GLOBAL_HALO_STRENGTH / dcSq;

    const outOff = i * 3;
    outArray[outOff] = r1x * f1 + r2x * f2 - x * fg;
    outArray[outOff + 1] = r1y * f1 + r2y * f2 - y * fg;
    outArray[outOff + 2] = r1z * f1 + r2z * f2 - z * fg;
  }
  if (recordTiming) {
    lastAnalyticalMs = performance.now() - t0;
  }
  return outArray;
}
