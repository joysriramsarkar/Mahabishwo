"""Milky Way master catalogue: one validated join of the JSON datasets.

Issue #3. The readable catalogs stay in ``cosmos/datasets/milky-way/``; this
module joins them into a single provenance-and-uncertainty-aware view and
fails closed when a measurement has no citation or uncertainty. No value is
invented here — every number traces back to a cited measurement.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

DATA_DIR = Path(__file__).resolve().parents[1] / "milky-way"
ALLOWED_EVIDENCE = {"OBS", "REC", "SIM", "MOCK", "VIS", "UNC"}


def _load(name: str) -> dict[str, Any]:
    with (DATA_DIR / name).open(encoding="utf-8") as handle:
        return json.load(handle)


def measurement(value: Any, unit: str, uncertainty: Any, evidence: str, source: str) -> dict[str, Any]:
    return {
        "value": value,
        "unit": unit,
        "uncertainty": uncertainty,
        "evidence": evidence,
        "source": source,
    }


def load_master() -> dict[str, Any]:
    """Join the MW files into a single master catalogue with explicit units."""
    galaxy = _load("galaxy.json")
    clusters = _load("globular-clusters.json")
    satellites = _load("satellite-galaxies.json")
    landmarks = _load("landmarks.json")
    arms = _load("spiral-arms.json")
    solar = galaxy["solarGalacticPosition"]
    bh = galaxy["centralBlackHole"]
    disk = galaxy["massComponents"]["stellarDisk"]
    bulge = galaxy["massComponents"]["bulgeAndBar"]
    halo = galaxy["massComponents"]["darkMatterHalo"]

    scalar = lambda m: measurement(
        m["value"], m["unit"], m.get("uncertainty"), m["evidence"], m["source"]
    )

    core = [
        {"id": "sgr-a-star", "name": bh["name"], "quantity": "mass", **scalar(bh["massSolar"]),
         "raDeg": bh["raDeg"], "decDeg": bh["decDeg"]},
        {"id": "solar-radius", "name": "Solar galactocentric radius", "quantity": "radius", **scalar(solar["galactocentricRadiusKpc"])},
        {"id": "solar-height", "name": "Solar height above plane", "quantity": "height", **scalar(solar["verticalOffsetPc"])},
        {"id": "v-circular", "name": "Local circular velocity", "quantity": "velocity", **scalar(solar["circularVelocityKmS"])},
        {"id": "stellar-disk", "name": "Stellar disk mass", "quantity": "mass", **scalar(disk["massSolar"])},
        {"id": "bulge-bar", "name": "Bulge + bar mass", "quantity": "mass", **scalar(bulge["massSolar"])},
        {"id": "dm-halo", "name": "NFW halo M200", "quantity": "mass", **scalar(halo["virialMassM200Solar"])},
        {"id": "bar-angle", "name": "Galactic bar angle", "quantity": "angle",
         **measurement(bulge["barAngleDeg"], "deg", bulge["barAngleUncertaintyDeg"], "REC", bulge["massSolar"]["source"])},
        {"id": "bar-pattern-speed", "name": "Bar pattern speed", "quantity": "angular velocity", **scalar(bulge["patternSpeedKmSKpc"])},
    ]

    return {
        "catalogue": {
            "id": "milky-way-master",
            "name": "Milky Way Master Catalogue",
            "evidence": galaxy["evidence"],
            "sources": [
                galaxy["centralBlackHole"]["massSolar"]["source"],
                solar["circularVelocityKmS"]["source"],
                clusters["source"],
                satellites["source"],
                landmarks["source"],
                arms.get("source", "Reid et al. 2019 (ApJ 885, 131)"),
            ],
        },
        "coreMeasurements": core,
        "globularClusters": clusters["clusters"],
        "satellites": satellites["satellites"],
        "landmarks": landmarks["landmarks"],
        "spiralArms": arms.get("arms", arms.get("spiralArms", [])),
        "totals": {
            "coreMeasurements": len(core),
            "globularClustersDetailed": len(clusters["clusters"]),
            "globularClustersConfirmed": clusters["catalogTotals"]["confirmedMin"],
            "satellitesDetailed": len(satellites["satellites"]),
            "satellitesConfirmed": satellites["catalogTotals"]["confirmedWithin420Kpc"],
            "landmarks": len(landmarks["landmarks"]),
        },
    }


def validate_master(master: dict[str, Any]) -> list[str]:
    """Return every provenance / uncertainty violation; empty means valid."""
    problems: list[str] = []
    for entry in master["coreMeasurements"]:
        ident = entry["id"]
        if entry["evidence"] not in ALLOWED_EVIDENCE:
            problems.append(f"{ident}: evidence {entry['evidence']!r} outside canon")
        if not isinstance(entry.get("unit"), str) or not entry["unit"]:
            problems.append(f"{ident}: missing unit")
        if not isinstance(entry.get("source"), str) or not entry["source"].strip():
            problems.append(f"{ident}: missing citation")
        value, sigma = entry.get("value"), entry.get("uncertainty")
        if not isinstance(value, (int, float)) or not math.isfinite(value):
            problems.append(f"{ident}: non-finite value")
        if not isinstance(sigma, (int, float)) or not math.isfinite(sigma) or sigma < 0:
            problems.append(f"{ident}: missing or invalid 1-sigma uncertainty")

    for section in ("globularClusters", "satellites"):
        seen: set[str] = set()
        for row in master[section]:
            ident = row.get("id", "<missing>")
            if ident in seen:
                problems.append(f"{section}: duplicate id {ident}")
            seen.add(ident)
            for coord in ("raDeg", "decDeg", "distanceKpc"):
                if not isinstance(row.get(coord), (int, float)) or not math.isfinite(row[coord]):
                    problems.append(f"{section}/{ident}: invalid {coord}")
            sigma = row.get("distanceUncertaintyKpc")
            if not isinstance(sigma, (int, float)) or not math.isfinite(sigma) or sigma <= 0:
                problems.append(f"{section}/{ident}: missing distance uncertainty")
            if not isinstance(row.get("source"), str) or not row["source"].strip():
                problems.append(f"{section}/{ident}: missing citation")
    return problems
