/**
 * Neural-gravity verification benchmarks (issue #10).
 *
 * The harness is predictor-agnostic: pass the analytical kernel and any
 * emulator (ONNX session, WASM fallback, or a test double) as synchronous
 * predictors with the analyticalGravity.ts calling convention. It measures
 * (1) acceleration agreement, (2) specific-energy and angular-momentum
 * conservation for a bound test orbit in the static core+halo potential, and
 * (3) odd-symmetry (Newton's third law) residuals. A report never relabels
 * the analytical fallback as ONNX: the backend string is carried through.
 */
export type GravityPredictor = (inputs: Float32Array, starCount: number, out: Float32Array) => void;

export interface AccelerationMetrics {
  particles: number;
  meanCosineSimilarity: number;
  relativeL2: number;
  rmse: number;
  maxAbsError: number;
}

export function accelerationMetrics(reference: Float32Array, candidate: Float32Array): AccelerationMetrics {
  const particles = Math.floor(Math.min(reference.length, candidate.length) / 3);
  if (particles <= 0) throw new Error('acceleration arrays must contain at least one particle');
  let dot = 0;
  let refNormSq = 0;
  let candNormSq = 0;
  let errSq = 0;
  let maxAbsError = 0;
  let cosineSum = 0;
  for (let i = 0; i < particles; i++) {
    const off = i * 3;
    let pDot = 0;
    let pRef = 0;
    let pCand = 0;
    for (let axis = 0; axis < 3; axis++) {
      const r = reference[off + axis]!;
      const c = candidate[off + axis]!;
      if (!Number.isFinite(r) || !Number.isFinite(c)) throw new Error('acceleration metrics require finite values');
      pDot += r * c;
      pRef += r * r;
      pCand += c * c;
      const err = c - r;
      errSq += err * err;
      maxAbsError = Math.max(maxAbsError, Math.abs(err));
    }
    dot += pDot;
    refNormSq += pRef;
    candNormSq += pCand;
    cosineSum += pRef > 0 && pCand > 0 ? pDot / Math.sqrt(pRef * pCand) : 0;
  }
  return {
    particles,
    meanCosineSimilarity: cosineSum / particles,
    relativeL2: refNormSq > 0 ? Math.sqrt(errSq / refNormSq) : 0,
    rmse: Math.sqrt(errSq / (particles * 3)),
    maxAbsError,
  };
}

/**
 * Specific potential energy for a test particle with both cores at the origin,
 * matching analyticalGravity.ts: softened Newton + logarithmic halo terms.
 */
export function specificPotential(x: number, y: number, z: number, m1 = 500, m2 = 0): number {
  const rSq = x * x + y * y + z * z;
  const softened = rSq + 4;
  return (
    -m1 / Math.sqrt(softened)
    + (14 * m1) / 1000 * Math.log(softened + 25)
    - m2 / Math.sqrt(softened)
    + (14 * m2) / 1000 * Math.log(softened + 25)
    + 0.175 * Math.log(rSq + 12)
  );
}

export interface OrbitBenchmark {
  steps: number;
  dt: number;
  maxRelativeEnergyDrift: number;
  maxRelativeAngularMomentumDrift: number;
  radiusMin: number;
  radiusMax: number;
  radiusSpreadFraction: number;
  finalRadius: number;
}

export function integrateOrbit(
  predict: GravityPredictor,
  { steps = 20000, dt = 0.01, radius = 15, m1 = 500 }: { steps?: number; dt?: number; radius?: number; m1?: number } = {},
): OrbitBenchmark {
  const inputs = new Float32Array([radius, 0, 0, 0, 0, 0, 0, 0, 0, m1, 0]);
  const accel = new Float32Array(3);
  predict(inputs, 1, accel);
  let px = radius;
  let py = 0;
  let pz = 0;
  let vx = 0;
  let vy = Math.sqrt(Math.abs(accel[0]) * radius);
  let vz = 0;
  const energyAt = (x: number, y: number, z: number, vxIn: number, vyIn: number, vzIn: number) =>
    0.5 * (vxIn * vxIn + vyIn * vyIn + vzIn * vzIn) + specificPotential(x, y, z, m1, 0);
  const angularAt = (x: number, y: number, vxIn: number, vyIn: number) => x * vyIn - y * vxIn;
  const e0 = energyAt(px, py, pz, vx, vy, vz);
  const l0 = angularAt(px, py, vx, vy);
  let maxEnergyDrift = 0;
  let maxAngularDrift = 0;
  let radiusMin = radius;
  let radiusMax = radius;

  for (let step = 0; step < steps; step++) {
    const ax0 = accel[0]!;
    const ay0 = accel[1]!;
    const az0 = accel[2]!;
    px += vx * dt + 0.5 * ax0 * dt * dt;
    py += vy * dt + 0.5 * ay0 * dt * dt;
    pz += vz * dt + 0.5 * az0 * dt * dt;
    inputs[0] = px;
    inputs[1] = py;
    inputs[2] = pz;
    predict(inputs, 1, accel);
    vx += 0.5 * (ax0 + accel[0]!) * dt;
    vy += 0.5 * (ay0 + accel[1]!) * dt;
    vz += 0.5 * (az0 + accel[2]!) * dt;

    const energyDrift = Math.abs(energyAt(px, py, pz, vx, vy, vz) - e0) / Math.max(Math.abs(e0), 1e-12);
    const angularDrift = Math.abs(angularAt(px, py, vx, vy) - l0) / Math.max(Math.abs(l0), 1e-12);
    maxEnergyDrift = Math.max(maxEnergyDrift, energyDrift);
    maxAngularDrift = Math.max(maxAngularDrift, angularDrift);
    const r = Math.hypot(px, py, pz);
    radiusMin = Math.min(radiusMin, r);
    radiusMax = Math.max(radiusMax, r);
  }
  return {
    steps,
    dt,
    maxRelativeEnergyDrift: maxEnergyDrift,
    maxRelativeAngularMomentumDrift: maxAngularDrift,
    radiusMin,
    radiusMax,
    radiusSpreadFraction: (radiusMax - radiusMin) / radius,
    finalRadius: Math.hypot(px, py, pz),
  };
}

/** Max |a(x) + a(-x)| relative to |a(x)| for cores at the origin. */
export function antisymmetryError(predict: GravityPredictor, samples: Array<[number, number, number]> = [[12, -4, 3], [8, 6, -2], [20, 5, 7]]): number {
  const outPos = new Float32Array(3);
  const outNeg = new Float32Array(3);
  let worst = 0;
  for (const [x, y, z] of samples) {
    predict(new Float32Array([x, y, z, 0, 0, 0, 0, 0, 0, 500, 0]), 1, outPos);
    predict(new Float32Array([-x, -y, -z, 0, 0, 0, 0, 0, 0, 500, 0]), 1, outNeg);
    const scale = Math.hypot(outPos[0]!, outPos[1]!, outPos[2]!) || 1;
    const residual = Math.hypot(outPos[0]! + outNeg[0]!, outPos[1]! + outNeg[1]!, outPos[2]! + outNeg[2]!);
    worst = Math.max(worst, residual / scale);
  }
  return worst;
}

export const DEFAULT_BENCHMARK_THRESHOLDS = {
  minMeanCosine: 0.98,
  maxRelativeL2: 0.15,
  maxEnergyDrift: 0.02,
  maxAngularMomentumDrift: 0.01,
  maxRadiusSpreadFraction: 0.1,
  maxAntisymmetryError: 0.02,
} as const;

export interface GravityBenchmarkReport {
  backend: string;
  emulatorIsOnnx: boolean;
  accelerations: AccelerationMetrics;
  analyticalOrbit: OrbitBenchmark;
  emulatorOrbit: OrbitBenchmark;
  antisymmetry: { analytical: number; emulator: number };
  passed: boolean;
  failures: string[];
}

export function runGravityBenchmark(args: {
  analytical: GravityPredictor;
  emulator: GravityPredictor;
  backend?: string;
  sampleInputs: Float32Array;
  starCount: number;
  orbitSteps?: number;
}): GravityBenchmarkReport {
  const reference = new Float32Array(args.starCount * 3);
  const candidate = new Float32Array(args.starCount * 3);
  args.analytical(args.sampleInputs, args.starCount, reference);
  args.emulator(args.sampleInputs, args.starCount, candidate);
  const accelerations = accelerationMetrics(reference, candidate);
  const analyticalOrbit = integrateOrbit(args.analytical, { steps: args.orbitSteps });
  const emulatorOrbit = integrateOrbit(args.emulator, { steps: args.orbitSteps });
  const antisymmetry = {
    analytical: antisymmetryError(args.analytical),
    emulator: antisymmetryError(args.emulator),
  };
  const t = DEFAULT_BENCHMARK_THRESHOLDS;
  const failures: string[] = [];
  if (accelerations.meanCosineSimilarity < t.minMeanCosine) failures.push(`cosine ${accelerations.meanCosineSimilarity.toFixed(4)} < ${t.minMeanCosine}`);
  if (accelerations.relativeL2 > t.maxRelativeL2) failures.push(`relative L2 ${accelerations.relativeL2.toFixed(4)} > ${t.maxRelativeL2}`);
  if (emulatorOrbit.maxRelativeEnergyDrift > t.maxEnergyDrift) failures.push(`energy drift ${emulatorOrbit.maxRelativeEnergyDrift.toExponential(2)} > ${t.maxEnergyDrift}`);
  if (emulatorOrbit.maxRelativeAngularMomentumDrift > t.maxAngularMomentumDrift) failures.push(`angular drift ${emulatorOrbit.maxRelativeAngularMomentumDrift.toExponential(2)} > ${t.maxAngularMomentumDrift}`);
  if (emulatorOrbit.radiusSpreadFraction > t.maxRadiusSpreadFraction) failures.push(`radius spread ${emulatorOrbit.radiusSpreadFraction.toFixed(3)} > ${t.maxRadiusSpreadFraction}`);
  if (antisymmetry.emulator > t.maxAntisymmetryError) failures.push(`antisymmetry ${antisymmetry.emulator.toExponential(2)} > ${t.maxAntisymmetryError}`);
  const backend = args.backend ?? 'analytical';
  return {
    backend,
    emulatorIsOnnx: backend === 'onnx' || backend === 'webgpu' || backend === 'wasm',
    accelerations,
    analyticalOrbit,
    emulatorOrbit,
    antisymmetry,
    passed: failures.length === 0,
    failures,
  };
}
