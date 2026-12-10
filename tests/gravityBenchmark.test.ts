import { describe, expect, it } from 'vitest';
import { computeAnalyticalAcceleration } from '../src/physics/analyticalGravity';
import {
  accelerationMetrics,
  antisymmetryError,
  integrateOrbit,
  runGravityBenchmark,
  type GravityPredictor,
} from '../src/physics/gravityBenchmark';

const analytical: GravityPredictor = (inputs, count, out) => {
  computeAnalyticalAcceleration(inputs, count, out, false);
};

// Deterministic, deliberately non-conservative emulator double: adds a
// tangential curl field (-y, x, 0) * eps plus a constant bias. The harness
// must detect it; this double is never presented as the ONNX model.
const curlEmulator: GravityPredictor = (inputs, count, out) => {
  analytical(inputs, count, out);
  for (let i = 0; i < count; i++) {
    const off = i * 11;
    const x = inputs[off]!;
    const y = inputs[off + 1]!;
    out[i * 3] = out[i * 3]! - y * 0.01 + 0.01;
    out[i * 3 + 1] = out[i * 3 + 1]! + x * 0.01;
  }
};

function sampleInputs(): { inputs: Float32Array; count: number } {
  const count = 64;
  const inputs = new Float32Array(count * 11);
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const off = i * 11;
    inputs[off] = (rand() - 0.5) * 80;
    inputs[off + 1] = (rand() - 0.5) * 50;
    inputs[off + 2] = (rand() - 0.5) * 80;
    inputs[off + 3] = (rand() - 0.5) * 40;
    inputs[off + 4] = (rand() - 0.5) * 25;
    inputs[off + 5] = (rand() - 0.5) * 40;
    inputs[off + 6] = (rand() - 0.5) * 40;
    inputs[off + 7] = (rand() - 0.5) * 25;
    inputs[off + 8] = (rand() - 0.5) * 40;
    inputs[off + 9] = 300 + rand() * 500;
    inputs[off + 10] = 300 + rand() * 500;
  }
  return { inputs, count };
}

describe('gravity benchmark harness', () => {
  it('scores identical accelerations as perfect', () => {
    const { inputs, count } = sampleInputs();
    const reference = new Float32Array(count * 3);
    const candidate = new Float32Array(count * 3);
    analytical(inputs, count, reference);
    analytical(inputs, count, candidate);
    const metrics = accelerationMetrics(reference, candidate);
    expect(metrics.meanCosineSimilarity).toBeCloseTo(1, 9);
    expect(metrics.relativeL2).toBeCloseTo(0, 9);
    expect(metrics.maxAbsError).toBe(0);
  });

  it('detects scaled and rotated acceleration errors', () => {
    const reference = new Float32Array([1, 0, 0, 0, 2, 0]);
    const scaled = new Float32Array([1.1, 0, 0, 0, 2.2, 0]);
    expect(accelerationMetrics(reference, scaled).relativeL2).toBeCloseTo(0.1, 6);
    const rotated = new Float32Array([0, 1, 0, -2, 0, 0]);
    expect(accelerationMetrics(reference, rotated).meanCosineSimilarity).toBeCloseTo(0, 9);
  });

  it('conserves energy and angular momentum for the analytical orbit', () => {
    const orbit = integrateOrbit(analytical, { steps: 5000 });
    expect(orbit.maxRelativeEnergyDrift).toBeLessThan(0.01);
    expect(orbit.maxRelativeAngularMomentumDrift).toBeLessThan(0.001);
    expect(orbit.radiusSpreadFraction).toBeLessThan(0.08);
  });

  it('is odd-symmetric for the analytical field but not for a biased double', () => {
    expect(antisymmetryError(analytical)).toBeLessThan(1e-9);
    expect(antisymmetryError(curlEmulator)).toBeGreaterThan(0.01);
  });

  it('passes identical predictors and fails the curl double without relabelling it ONNX', () => {
    const { inputs, count } = sampleInputs();
    const good = runGravityBenchmark({ analytical, emulator: analytical, backend: 'analytical', sampleInputs: inputs, starCount: count, orbitSteps: 3000 });
    expect(good.passed).toBe(true);
    expect(good.emulatorIsOnnx).toBe(false);

    const bad = runGravityBenchmark({ analytical, emulator: curlEmulator, backend: 'analytical', sampleInputs: inputs, starCount: count, orbitSteps: 3000 });
    expect(bad.passed).toBe(false);
    expect(bad.failures.length).toBeGreaterThan(0);
    expect(bad.emulatorIsOnnx).toBe(false);
  });
});
