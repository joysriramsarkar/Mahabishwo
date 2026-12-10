"""ONNX neural-gravity verification against the analytical reference kernel.

Measures acceleration agreement (cosine similarity, relative L2, RMSE, R^2)
on a deterministic held-out sample drawn like the training distribution, plus
long-term Velocity-Verlet orbit conservation (specific energy, angular
momentum, radius spread) and odd-symmetry residuals for both the analytical
kernel (mirroring src/physics/analyticalGravity.ts) and the exported ONNX
emulator. Requires onnxruntime; exits 2 with a clear message if absent.
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import numpy as np

G_CONST = 1.0
SOFTENING_SQ = 4.0
DM_HALO_STRENGTH = 14.0
DM_CORE_RADIUS_SQ = 25.0
GLOBAL_HALO_STRENGTH = 0.35
GLOBAL_CORE_SQ = 12.0

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_MODEL = ROOT / "public" / "models" / "galaxy_gravity.onnx"


def analytical_batch(inputs: np.ndarray) -> np.ndarray:
    x = inputs[:, 0:3]
    r1 = inputs[:, 3:6] - x
    r2 = inputs[:, 6:9] - x
    m1 = inputs[:, 9:10]
    m2 = inputs[:, 10:11]
    d1_sq = np.sum(r1**2, axis=1, keepdims=True) + SOFTENING_SQ
    d2_sq = np.sum(r2**2, axis=1, keepdims=True) + SOFTENING_SQ
    f1 = G_CONST * m1 / (d1_sq * np.sqrt(d1_sq)) + DM_HALO_STRENGTH * (m1 / 500.0) / (d1_sq + DM_CORE_RADIUS_SQ)
    f2 = G_CONST * m2 / (d2_sq * np.sqrt(d2_sq)) + DM_HALO_STRENGTH * (m2 / 500.0) / (d2_sq + DM_CORE_RADIUS_SQ)
    fg = GLOBAL_HALO_STRENGTH / (np.sum(x**2, axis=1, keepdims=True) + GLOBAL_CORE_SQ)
    return (r1 * f1 + r2 * f2 - x * fg).astype(np.float32)


def specific_potential(pos: np.ndarray, m1: float = 500.0, m2: float = 0.0) -> float:
    r_sq = float(np.dot(pos, pos))
    softened = r_sq + SOFTENING_SQ
    return (
        -m1 / math.sqrt(softened)
        + (DM_HALO_STRENGTH * m1 / 1000.0) * math.log(softened + DM_CORE_RADIUS_SQ)
        - m2 / math.sqrt(softened)
        + (DM_HALO_STRENGTH * m2 / 1000.0) * math.log(softened + DM_CORE_RADIUS_SQ)
        + (GLOBAL_HALO_STRENGTH / 2.0) * math.log(r_sq + GLOBAL_CORE_SQ)
    )


def acceleration_metrics(reference: np.ndarray, candidate: np.ndarray) -> dict[str, float]:
    ref = reference.astype(np.float64)
    cand = candidate.astype(np.float64)
    dots = np.sum(ref * cand, axis=1)
    ref_norms = np.linalg.norm(ref, axis=1)
    cand_norms = np.linalg.norm(cand, axis=1)
    valid = (ref_norms > 0) & (cand_norms > 0)
    cosine = float(np.mean(dots[valid] / (ref_norms[valid] * cand_norms[valid])))
    ss_res = float(np.sum((ref - cand) ** 2))
    ss_tot = float(np.sum((ref - np.mean(ref, axis=0)) ** 2))
    return {
        "particles": int(ref.shape[0]),
        "mean_cosine_similarity": cosine,
        "relative_l2": float(math.sqrt(ss_res / float(np.sum(ref**2)))),
        "rmse": float(math.sqrt(ss_res / ref.size)),
        "max_abs_error": float(np.max(np.abs(ref - cand))),
        "r2": float(1.0 - ss_res / ss_tot) if ss_tot > 0 else 0.0,
    }


def integrate_orbit(predict, steps: int = 20000, dt: float = 0.01, radius: float = 15.0) -> dict[str, float]:
    def accel(pos: np.ndarray) -> np.ndarray:
        row = np.array([[pos[0], pos[1], pos[2], 0, 0, 0, 0, 0, 0, 500.0, 0.0]], dtype=np.float32)
        return np.asarray(predict(row), dtype=np.float64)[0]

    pos = np.array([radius, 0.0, 0.0])
    acc = accel(pos)
    vel = np.array([0.0, math.sqrt(abs(acc[0]) * radius), 0.0])

    def energy(p: np.ndarray, v: np.ndarray) -> float:
        return 0.5 * float(np.dot(v, v)) + specific_potential(p)

    def angular(p: np.ndarray, v: np.ndarray) -> float:
        return float(p[0] * v[1] - p[1] * v[0])

    e0 = energy(pos, vel)
    l0 = angular(pos, vel)
    max_e = 0.0
    max_l = 0.0
    r_min = radius
    r_max = radius
    completed = 0
    for _ in range(steps):
        acc0 = acc
        pos = pos + vel * dt + 0.5 * acc0 * dt * dt
        acc = accel(pos)
        vel = vel + 0.5 * (acc0 + acc) * dt
        completed += 1
        max_e = max(max_e, abs(energy(pos, vel) - e0) / max(abs(e0), 1e-12))
        max_l = max(max_l, abs(angular(pos, vel) - l0) / max(abs(l0), 1e-12))
        r = float(np.linalg.norm(pos))
        r_min = min(r_min, r)
        r_max = max(r_max, r)
        if not (math.isfinite(r) and np.all(np.isfinite(pos)) and np.all(np.isfinite(vel))):
            break
        if r > 1e7:  # diverged far outside the training distribution; stop before overflow
            break
    return {
        "steps": steps,
        "completed_steps": completed,
        "dt": dt,
        "max_relative_energy_drift": float(max_e),
        "max_relative_angular_momentum_drift": float(max_l),
        "radius_min": float(r_min),
        "radius_max": float(r_max),
        "radius_spread_fraction": float((r_max - r_min) / radius),
        "final_radius": float(np.linalg.norm(pos)),
    }


def antisymmetry_error(predict, samples=((12.0, -4.0, 3.0), (8.0, 6.0, -2.0), (20.0, 5.0, 7.0))) -> float:
    worst = 0.0
    for x, y, z in samples:
        rows = np.array([
            [x, y, z, 0, 0, 0, 0, 0, 0, 500.0, 0.0],
            [-x, -y, -z, 0, 0, 0, 0, 0, 0, 500.0, 0.0],
        ], dtype=np.float32)
        out = np.asarray(predict(rows), dtype=np.float64)
        scale = float(np.linalg.norm(out[0])) or 1.0
        worst = max(worst, float(np.linalg.norm(out[0] + out[1])) / scale)
    return float(worst)


def held_out_sample(n: int = 20000, seed: int = 123) -> np.ndarray:
    rng = np.random.default_rng(seed)
    core1 = rng.uniform(-32.0, 32.0, (n, 3)).astype(np.float32)
    core2 = rng.uniform(-32.0, 32.0, (n, 3)).astype(np.float32)
    core1[:, 1] *= 0.6
    core2[:, 1] *= 0.6
    masses = rng.uniform(150.0, 950.0, (n, 2)).astype(np.float32)
    stars = np.empty((n, 3), dtype=np.float32)
    n1 = n // 3
    n2 = n // 3
    for start, end, core in ((0, n1, core1), (n1, n1 + n2, core2)):
        dirs = rng.normal(size=(end - start, 3)).astype(np.float32)
        dirs /= np.linalg.norm(dirs, axis=1, keepdims=True) + 1e-6
        radii = np.exp(rng.uniform(np.log(0.6), np.log(36.0), size=(end - start, 1))).astype(np.float32)
        stars[start:end] = core[start:end] + dirs * radii
    stars[n1 + n2:] = rng.uniform(-65.0, 65.0, (n - n1 - n2, 3)).astype(np.float32)
    return np.hstack([stars, core1, core2, masses]).astype(np.float32)


def load_emulator(model_path: Path):
    import onnxruntime as ort

    session = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name

    def predict(rows: np.ndarray) -> np.ndarray:
        return np.asarray(session.run(None, {input_name: np.asarray(rows, dtype=np.float32)})[0], dtype=np.float32)

    return predict


def run_benchmark(model_path: Path = DEFAULT_MODEL, samples: int = 20000, orbit_steps: int = 20000) -> dict:
    predict = load_emulator(model_path)
    inputs = held_out_sample(samples)
    reference = analytical_batch(inputs)
    candidate = np.vstack([predict(inputs[i:i + 4096]) for i in range(0, len(inputs), 4096)])
    metrics = acceleration_metrics(reference, candidate)
    analytical_orbit = integrate_orbit(lambda rows: analytical_batch(np.asarray(rows, dtype=np.float32)), steps=orbit_steps)
    emulator_orbit = integrate_orbit(predict, steps=orbit_steps)
    antisym = {
        "analytical": antisymmetry_error(lambda rows: analytical_batch(np.asarray(rows, dtype=np.float32))),
        "emulator": antisymmetry_error(predict),
    }
    thresholds = {
        "min_mean_cosine": 0.98,
        "max_relative_l2": 0.15,
        "max_energy_drift": 0.02,
        "max_angular_drift": 0.01,
        "max_radius_spread": 0.1,
        "max_antisymmetry": 0.02,
    }
    failures = []
    if metrics["mean_cosine_similarity"] < thresholds["min_mean_cosine"]:
        failures.append(f"cosine {metrics['mean_cosine_similarity']:.4f} < {thresholds['min_mean_cosine']}")
    if metrics["relative_l2"] > thresholds["max_relative_l2"]:
        failures.append(f"relative_l2 {metrics['relative_l2']:.4f} > {thresholds['max_relative_l2']}")
    if emulator_orbit["max_relative_energy_drift"] > thresholds["max_energy_drift"]:
        failures.append(f"energy drift {emulator_orbit['max_relative_energy_drift']:.3e} > {thresholds['max_energy_drift']}")
    if emulator_orbit["max_relative_angular_momentum_drift"] > thresholds["max_angular_drift"]:
        failures.append(f"angular drift {emulator_orbit['max_relative_angular_momentum_drift']:.3e} > {thresholds['max_angular_drift']}")
    if emulator_orbit["radius_spread_fraction"] > thresholds["max_radius_spread"]:
        failures.append(f"radius spread {emulator_orbit['radius_spread_fraction']:.3f} > {thresholds['max_radius_spread']}")
    if antisym["emulator"] > thresholds["max_antisymmetry"]:
        failures.append(f"antisymmetry {antisym['emulator']:.3e} > {thresholds['max_antisymmetry']}")
    try:
        model_label = str(model_path.relative_to(ROOT))
    except ValueError:
        model_label = model_path.name
    return {
        "model": model_label,
        "backend": "onnx-cpu",
        "accelerations": metrics,
        "analytical_orbit": analytical_orbit,
        "emulator_orbit": emulator_orbit,
        "antisymmetry": antisym,
        "thresholds": thresholds,
        "passed": not failures,
        "failures": failures,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--samples", type=int, default=20000)
    parser.add_argument("--orbit-steps", type=int, default=20000)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    try:
        report = run_benchmark(args.model, args.samples, args.orbit_steps)
    except ImportError as exc:
        print(json.dumps({"error": f"onnxruntime unavailable: {exc}", "passed": False}))
        return 2
    text = json.dumps(report, indent=2)
    print(text)
    if args.output:
        args.output.write_text(text + "\n", encoding="utf-8")
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
