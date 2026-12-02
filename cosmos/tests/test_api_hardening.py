from fastapi.testclient import TestClient
import pytest

from cosmos.services.api import main as api_main


def test_prereg_secret_forbids_default_in_production():
    with pytest.raises(RuntimeError):
        api_main._load_prereg_secret("production", None)
    with pytest.raises(RuntimeError):
        api_main._load_prereg_secret("production", api_main._DEV_PREREG_SECRET)
    assert api_main._load_prereg_secret("production", "prod-strong-secret") == b"prod-strong-secret"


def test_single_seed_run_registered():
    assert len(api_main.RUNS) == 1
    assert "lcdm-ensemble-0042" in api_main.RUNS


def test_region_milky_way_and_local_group_endpoints():
    client = TestClient(api_main.app)
    mw = client.get("/v1/regions/milky-way")
    assert mw.status_code == 200
    mw_data = mw.json()
    assert mw_data["region"] == "milky-way"
    assert mw_data["galaxy"]["id"] == "milky-way"
    assert len(mw_data["spiral_arms"]["arms"]) >= 6
    assert len(mw_data["layers_and_census"]["nineLayers"]) == 9
    assert mw_data["layers_and_census"]["exoplanetArchive"]["confirmedPlanets"] == 6473

    lg = client.get("/v1/regions/local-group")
    assert lg.status_code == 200
    lg_data = lg.json()
    assert lg_data["region"] == "local-group"
    assert len(lg_data["galaxies"]["galaxies"]) >= 5
