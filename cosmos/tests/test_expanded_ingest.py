"""Issue #7: offline expansion beyond the 27-object seed catalogue."""
from __future__ import annotations

import importlib.util
import json
from pathlib import Path

from datasets.adapters.expanded_ingest import build_expanded_catalogue, summarize

COSMOS = Path(__file__).resolve().parents[1]
VALIDATOR_PATH = COSMOS / "scientific-knowledge" / "ingest" / "validate_catalog.py"
_spec = importlib.util.spec_from_file_location("expanded_ingest_validator", VALIDATOR_PATH)
validator = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(validator)


def _gate(catalogue: dict, tmp_path: Path) -> tuple[list[str], list[str]]:
    path = tmp_path / "expanded.json"
    path.write_text(json.dumps(catalogue, ensure_ascii=False, allow_nan=False), encoding="utf-8")
    return validator.validate(path)


def test_expanded_catalogue_exceeds_seed_and_passes_gate(tmp_path):
    catalogue = build_expanded_catalogue()
    summary = summarize(catalogue)
    assert summary["exceeds_seed"] is True
    assert summary["objects"] > 120
    assert summary["counts"]["local_group"] == 94
    assert summary["counts"]["globular_clusters"] == 25
    errors, _warnings = _gate(catalogue, tmp_path)
    assert errors == []


def test_every_measurement_has_provenance_license_and_uncertainty_handling():
    catalogue = build_expanded_catalogue()
    assert catalogue["catalogue"]["license"]
    for obj in catalogue["objects"]:
        assert obj["id"] and obj["name"] and obj["type"]
        assert obj["evidence"] in {"OBS", "REC", "SIM", "MOCK", "UNC"}
        assert obj.get("confidence") in {"A", "B", "C", "D", "E"}
        for measurement in obj["measurements"]:
            assert measurement["source"].strip()
            assert measurement["license"].strip()
            assert measurement["unit"].strip()
            assert measurement["method"].strip()
            assert measurement["sigma"] is None or measurement["sigma"] >= 0
            if measurement["sigma"] is None:
                assert measurement.get("uncertainty_note", "").strip()
            if measurement["quantity"] == "mass":
                assert measurement["mass_definition"]


def test_ids_are_unique_and_landmarks_present():
    catalogue = build_expanded_catalogue()
    ids = [obj["id"] for obj in catalogue["objects"]]
    assert len(ids) == len(set(ids))
    canonical = {obj.get("canonical_id") for obj in catalogue["objects"]}
    assert {"m31", "m33", "ngc-6822"} <= canonical
    assert any(obj["id"] == "sgr-a-star" for obj in catalogue["objects"])
    assert any(obj["id"] == "ngc-5139" for obj in catalogue["objects"])


def test_committed_expanded_catalogue_matches_builder():
    committed = json.loads((COSMOS / "datasets" / "local-universe-expanded.json").read_text(encoding="utf-8"))
    assert committed == build_expanded_catalogue()


def test_sgr_a_star_mass_definition_and_frame_metadata():
    catalogue = build_expanded_catalogue()
    sgr = next(obj for obj in catalogue["objects"] if obj["id"] == "sgr-a-star")
    mass = next(m for m in sgr["measurements"] if m["quantity"] == "mass")
    assert "stellar-orbit" in mass["mass_definition"]
    assert sgr["world_coordinates"]["epoch"] == "J2000.0"
    assert sgr["world_coordinates"]["icrs"]["distanceMpc"] == 0.008178
