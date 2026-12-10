"""Issue #10: gravity benchmark core + optional ONNX accuracy check."""
from __future__ import annotations

import importlib.util
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("benchmark_gravity", ROOT / "scripts" / "benchmark_gravity.py")
bench = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bench)


def test_analytical_metrics_are_perfect_against_itself():
    inputs = bench.held_out_sample(256, seed=7)
    reference = bench.analytical_batch(inputs)
    metrics = bench.acceleration_metrics(reference, reference.copy())
    assert metrics["mean_cosine_similarity"] == pytest.approx(1.0)
    assert metrics["relative_l2"] == pytest.approx(0.0)
    assert metrics["r2"] == pytest.approx(1.0)


def test_analytical_orbit_conserves_energy_and_angular_momentum():
    orbit = bench.integrate_orbit(lambda rows: bench.analytical_batch(np.asarray(rows, dtype=np.float32)), steps=2000)
    assert orbit["completed_steps"] == 2000
    assert orbit["max_relative_energy_drift"] < 1e-6
    assert orbit["max_relative_angular_momentum_drift"] < 1e-6
    assert orbit["radius_spread_fraction"] < 0.01
    assert bench.antisymmetry_error(lambda rows: bench.analytical_batch(np.asarray(rows, dtype=np.float32))) < 1e-12


def test_onnx_acceleration_agreement_when_runtime_available():
    pytest.importorskip("onnxruntime")
    report = bench.run_benchmark(samples=3000, orbit_steps=500)
    # Acceleration agreement is strong; long-term conservation is NOT asserted
    # green — cosmos/validation/gravity-benchmark.json records the known
    # emulator failure there (energy/angular drift over many orbits).
    assert report["accelerations"]["mean_cosine_similarity"] > 0.97
    assert report["accelerations"]["relative_l2"] < 0.08
    assert report["accelerations"]["r2"] > 0.99
