"""Issue #5: Laniakea is a flow-defined watershed, not a virialized object."""
import pytest

from cosmos_engine.laniakea_flow import (
    BASINS,
    FlowGalaxy,
    angularSeparationDeg,
    classify,
    load_seed_record,
    validate_catalogue,
    watershed,
)


def test_seed_catalogue_uses_flow_watershed_with_four_basins():
    assert validate_catalogue(load_seed_record()) == []


def test_galaxy_near_attractor_is_assigned_to_its_basin():
    attractor = BASINS[1]
    row = classify(FlowGalaxy("near-hydra", attractor.sglDeg + 3, attractor.sgbDeg + 2, 60, 300, 0))
    assert row["basin"] == attractor.id
    assert row["boundaryKind"] == "watershed"
    assert row["evidence"] == "REC"
    assert row["peculiarVelocityKms"] == 300


def test_boundary_margin_shrinks_between_basins():
    virgo, hydra = BASINS[0], BASINS[1]
    mid_sgl = (virgo.sglDeg + hydra.sglDeg) / 2
    near = classify(FlowGalaxy("near", virgo.sglDeg, virgo.sgbDeg, 50))
    edge = classify(FlowGalaxy("edge", mid_sgl, virgo.sgbDeg, 50))
    assert near["boundaryMargin"] > edge["boundaryMargin"]


def test_watershed_never_claims_virial_binding_or_constrained_realization():
    rows = [FlowGalaxy(f"g{i}", b.sglDeg, b.sgbDeg, 40 + i) for i, b in enumerate(BASINS)]
    result = watershed(rows)
    assert result["virialBound"] is False
    assert result["isProbabilityMap"] is True
    assert result["isConstrainedRealization"] is False
    assert result["subBasins"] == [b.id for b in BASINS]
    assert sum(result["counts"].values()) == len(rows)
    assert "Tully" in result["reference"]


def test_cmb_dipole_correction_is_recorded():
    g = FlowGalaxy("lg", 274, 29.5, 8, 620, 620)
    assert g.peculiarVelocityKms == pytest.approx(0)


@pytest.mark.parametrize("bad", [
    {"boundary_kind": "physical", "definition": "velocity watershed", "sub_basins": ["a", "b", "c", "d"], "measurements": []},
    {"boundary_kind": "flow-defined", "definition": "spherical overdensity", "sub_basins": ["a", "b", "c", "d"], "measurements": []},
])
def test_validator_rejects_non_flow_definitions(bad):
    assert validate_catalogue(bad)


def test_angular_separation_bounds():
    assert angularSeparationDeg(0, 0, 0, 0) == pytest.approx(0, abs=1e-9)
    assert angularSeparationDeg(0, 0, 180, 0) == pytest.approx(180, abs=1e-9)
