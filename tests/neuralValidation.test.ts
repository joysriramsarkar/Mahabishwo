import { describe, it, expect } from 'vitest';
import { computeAnalyticalAcceleration } from '../src/physics/analyticalGravity';

describe('Gravity Reference Solver — Conservation & Stability Validation', () => {
  it('conserves angular momentum and maintains bounded orbit under Velocity-Verlet integration', () => {
    const m1 = 500;
    const r0 = 15.0;
    const inputs = new Float32Array([r0, 0, 0, 0, 0, 0, 0, 0, 0, m1, 0]);
    const accel = new Float32Array(3);
    computeAnalyticalAcceleration(inputs, 1, accel, false);

    // Circular velocity estimate from inward radial acceleration |a_r| * r
    const aRadial = Math.abs(accel[0]);
    let vx = 0;
    let vy = Math.sqrt(aRadial * r0);
    let vz = 0;
    let x = r0;
    let y = 0;
    let z = 0;

    const l0 = x * vy - y * vx;
    const dt = 0.01;
    let minR = r0;
    let maxR = r0;

    for (let step = 0; step < 2000; step++) {
      const ax0 = accel[0];
      const ay0 = accel[1];
      const az0 = accel[2];

      x += vx * dt + 0.5 * ax0 * dt * dt;
      y += vy * dt + 0.5 * ay0 * dt * dt;
      z += vz * dt + 0.5 * az0 * dt * dt;

      inputs[0] = x;
      inputs[1] = y;
      inputs[2] = z;
      computeAnalyticalAcceleration(inputs, 1, accel, false);

      vx += 0.5 * (ax0 + accel[0]) * dt;
      vy += 0.5 * (ay0 + accel[1]) * dt;
      vz += 0.5 * (az0 + accel[2]) * dt;

      const r = Math.hypot(x, y, z);
      minR = Math.min(minR, r);
      maxR = Math.max(maxR, r);
    }

    const lFinal = x * vy - y * vx;
    const relAngularMomentumDrift = Math.abs(lFinal - l0) / Math.abs(l0);

    expect(relAngularMomentumDrift).toBeLessThan(1e-4);
    expect(minR).toBeGreaterThan(r0 * 0.95);
    expect(maxR).toBeLessThan(r0 * 1.05);
  });

  it('preserves Newton third-law symmetry for opposing star positions around equal masses', () => {
    const outPos = new Float32Array(3);
    const outNeg = new Float32Array(3);
    computeAnalyticalAcceleration(
      new Float32Array([12, -4, 3, 0, 0, 0, 0, 0, 0, 400, 400]),
      1,
      outPos,
      false
    );
    computeAnalyticalAcceleration(
      new Float32Array([-12, 4, -3, 0, 0, 0, 0, 0, 0, 400, 400]),
      1,
      outNeg,
      false
    );

    expect(outPos[0] + outNeg[0]).toBeCloseTo(0, 5);
    expect(outPos[1] + outNeg[1]).toBeCloseTo(0, 5);
    expect(outPos[2] + outNeg[2]).toBeCloseTo(0, 5);
  });
});
