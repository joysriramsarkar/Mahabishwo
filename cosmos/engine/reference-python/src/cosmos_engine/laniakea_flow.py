"""Laniakea velocity-watershed model (educational reference, issue #5).

Laniakea is defined by where galaxies *flow*, not by a virialized mass or a
hard spatial surface (Tully et al. 2014, Nature 513, 71). This module maps
radial velocities (optionally corrected for the Local Group -> CMB dipole)
onto four attractor basins and returns a probabilistic boundary. It is a
reference implementation: real Cosmicflows-4 distances feed it as rows, but
the influence kernel here is not a Wiener/BORG constrained realization and
must never be presented as one.
"""
from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

REFERENCE = "Tully et al. 2014 (Nature 513, 71); Cosmicflows-4 (Tully et al. 2023)"
DEFINITION = (
    "velocity watershed (Tully et al. 2014): basin membership follows the "
    "peculiar-velocity flow field; the boundary is a probability map, not a "
    "spatial surface and not a virialized mass boundary"
)
LG_CMB_KMS = (620.0, 15.0)  # l=274 deg, b=+29.5 deg
INFLUENCE_SCALE_DEG = 20.0


@dataclass(frozen=True)
class Attractor:
    id: str
    sglDeg: float
    sgbDeg: float
    weight: float


@dataclass(frozen=True)
class FlowGalaxy:
    id: str
    sglDeg: float
    sgbDeg: float
    distanceMpc: float
    rvKms: float | None = None
    vcmbProjectionKms: float = 0.0

    @property
    def peculiarVelocityKms(self) -> float | None:
        if self.rvKms is None:
            return None
        return self.rvKms - self.vcmbProjectionKms


BASINS: tuple[Attractor, ...] = (
    Attractor("Virgo", 103.0, -2.0, 1.0),
    Attractor("Hydra-Centaurus", 165.0, 10.0, 1.35),
    Attractor("Pavo-Indus", 235.0, -10.0, 0.85),
    Attractor("Southern Supercluster", 300.0, -5.0, 0.75),
)


def angularSeparationDeg(sgl1: float, sgb1: float, sgl2: float, sgb2: float) -> float:
    a1, a2 = math.radians(sgl1), math.radians(sgl2)
    d1, d2 = math.radians(sgb1), math.radians(sgb2)
    cos_sep = math.sin(d1) * math.sin(d2) + math.cos(d1) * math.cos(d2) * math.cos(a1 - a2)
    return math.degrees(math.acos(max(-1.0, min(1.0, cos_sep))))


def influence(galaxy: FlowGalaxy, attractor: Attractor) -> float:
    """Dimensionless flow attraction; falls off with angular separation."""
    sep = angularSeparationDeg(galaxy.sglDeg, galaxy.sgbDeg, attractor.sglDeg, attractor.sgbDeg)
    return attractor.weight / (1.0 + sep / INFLUENCE_SCALE_DEG) ** 2


def classify(galaxy: FlowGalaxy) -> dict[str, Any]:
    scores = {b.id: influence(galaxy, b) for b in BASINS}
    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    total = sum(scores.values())
    top, second = ranked[0][1], ranked[1][1]
    return {
        "id": galaxy.id,
        "basin": ranked[0][0],
        "probabilities": {name: score / total for name, score in scores.items()},
        "boundaryMargin": (top - second) / top if top > 0 else 0.0,
        "peculiarVelocityKms": galaxy.peculiarVelocityKms,
        "evidence": "REC",
        "boundaryKind": "watershed",
    }


def watershed(galaxies: list[FlowGalaxy]) -> dict[str, Any]:
    assignments = [classify(g) for g in galaxies]
    counts: dict[str, int] = {b.id: 0 for b in BASINS}
    for row in assignments:
        counts[row["basin"]] += 1
    return {
        "definition": DEFINITION,
        "reference": REFERENCE,
        "evidence": "REC",
        "boundaryKind": "watershed",
        "subBasins": [b.id for b in BASINS],
        "virialBound": False,
        "isProbabilityMap": True,
        "isConstrainedRealization": False,
        "lgCmbVelocityKms": {"value": LG_CMB_KMS[0], "sigma": LG_CMB_KMS[1]},
        "assignments": assignments,
        "counts": counts,
    }


def validate_catalogue(record: dict[str, Any]) -> list[str]:
    """Check the canonical Laniakea seed is flow-defined, not mass-bound."""
    problems: list[str] = []
    if record.get("boundary_kind") != "flow-defined":
        problems.append("laniakea.boundary_kind must be flow-defined")
    if "watershed" not in str(record.get("definition", "")).lower():
        problems.append("laniakea.definition must state a velocity watershed")
    basins = record.get("sub_basins", [])
    if len(basins) != len(BASINS):
        problems.append(f"laniakea needs {len(BASINS)} sub-basins, got {len(basins)}")
    for measurement in record.get("measurements", []):
        if measurement.get("quantity") == "mass" and measurement.get("mass_definition") == "physical":
            problems.append("laniakea mass must not claim a virialized definition")
    return problems


def load_seed_record() -> dict[str, Any]:
    path = Path(__file__).resolve().parents[4] / "datasets" / "local-universe.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    return next(obj for obj in data["objects"] if obj["id"] == "laniakea")
