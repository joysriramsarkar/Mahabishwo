"""Issue #3: the Milky Way master catalogue must be cited and uncertain."""
import pytest

from datasets.adapters.milky_way_master import load_master, validate_master


def test_master_loads_and_validates():
    master = load_master()
    assert validate_master(master) == []


def test_master_counts_are_expanded():
    totals = load_master()["totals"]
    assert totals["coreMeasurements"] >= 9
    assert totals["globularClustersDetailed"] >= 25
    assert totals["satellitesDetailed"] >= 30
    assert totals["landmarks"] >= 23


def test_sgr_a_star_and_bar_have_uncertainties_and_citations():
    core = {row["id"]: row for row in load_master()["coreMeasurements"]}
    assert core["sgr-a-star"]["source"]
    assert 0 < core["sgr-a-star"]["uncertainty"] < core["sgr-a-star"]["value"]
    assert core["bar-angle"]["uncertainty"] == 3.0
    assert "Bovy" in core["bar-pattern-speed"]["source"]


@pytest.mark.parametrize("section", ["globularClusters", "satellites"])
def test_every_catalog_row_carries_uncertainty_and_source(section):
    for row in load_master()[section]:
        assert row["distanceUncertaintyKpc"] > 0
        assert row["source"].strip()


def test_validator_rejects_uncited_measurement():
    master = load_master()
    master["coreMeasurements"][0]["source"] = ""
    assert any("missing citation" in p for p in validate_master(master))
