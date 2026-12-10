"""Issue #4: 80+ Local Group galaxies with sky positions and uncertainties."""
import math

import pytest

from datasets.adapters import local_group_catalogue as lg


def test_catalogue_has_over_80_valid_entries():
    assert validate_all() == []


def validate_all():
    return lg.validate()


def test_summary_counts_and_citations():
    s = lg.summary()
    assert s["count"] >= 80
    assert s["withRadialVelocity"] >= 60
    assert s["within1Mpc"] >= 60
    assert "M31 group" in s["bySubgroup"]
    assert s["bySubgroup"]["M31 group"] >= 30


@pytest.mark.parametrize("ident", ["m31", "m33", "lmc", "ngc-6822"])
def test_landmark_rows_have_full_provenance(ident):
    row = next(r for r in lg.galaxies() if r["id"] == ident)
    assert row["source"].strip()
    assert row["distanceUncertaintyKpc"] > 0
    assert row["radialVelocityUncertaintyKmS"] > 0
    assert row["subgroup"]


def test_angular_separation_is_sane():
    assert lg.angularSeparationDeg(10.6847, 41.269, 10.6847, 41.269) == pytest.approx(0.0, abs=1e-9)
    assert lg.angularSeparationDeg(0, 0, 180, 0) == pytest.approx(180.0, abs=1e-9)
    assert math.isfinite(lg.angularSeparationDeg(10.6847, 41.269, 23.462, 30.66))


def test_validator_rejects_missing_uncertainty():
    data = lg.load()
    data["galaxies"][0].pop("distanceUncertaintyKpc")
    assert any("missing distanceUncertaintyKpc" in p for p in lg.validate(data))
