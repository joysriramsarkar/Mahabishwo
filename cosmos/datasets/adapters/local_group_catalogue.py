"""Local Group catalogue access and validation (issue #4).

The catalogue lives at ``cosmos/datasets/local-group/galaxies.json``. Every row
must carry sky coordinates, a heliocentric distance with 1-sigma uncertainty,
a heliocentric radial velocity (or an explicit null pair), a subgroup label
and a citation. ``subgroup`` is a membership label, never a virial-bound claim.
"""
from __future__ import annotations

import json
import math
from collections import Counter
from pathlib import Path
from typing import Any

DATA = Path(__file__).resolve().parents[1] / "local-group" / "galaxies.json"


def load() -> dict[str, Any]:
    with DATA.open(encoding="utf-8") as handle:
        return json.load(handle)


def galaxies() -> list[dict[str, Any]]:
    return load()["galaxies"]


def validate(data: dict[str, Any] | None = None) -> list[str]:
    data = data if data is not None else load()
    rows = data.get("galaxies", [])
    problems: list[str] = []
    if len(rows) < 80:
        problems.append(f"catalogue has {len(rows)} rows, expected >= 80")
    ids = [row.get("id") for row in rows]
    if len(ids) != len(set(ids)):
        problems.append("duplicate galaxy ids")

    required = (
        "raDeg", "decDeg", "distanceKpc", "distanceUncertaintyKpc",
        "radialVelocityKmS", "radialVelocityUncertaintyKmS", "subgroup", "source",
    )
    for row in rows:
        ident = row.get("id", "<missing>")
        for key in required:
            if key not in row:
                problems.append(f"{ident}: missing {key}")
        ra, dec = row.get("raDeg"), row.get("decDeg")
        if not isinstance(ra, (int, float)) or not 0 <= ra <= 360:
            problems.append(f"{ident}: raDeg out of range")
        if not isinstance(dec, (int, float)) or not -90 <= dec <= 90:
            problems.append(f"{ident}: decDeg out of range")
        dist, sigma = row.get("distanceKpc"), row.get("distanceUncertaintyKpc")
        if not isinstance(dist, (int, float)) or not math.isfinite(dist) or dist <= 0:
            problems.append(f"{ident}: invalid distance")
        if not isinstance(sigma, (int, float)) or not math.isfinite(sigma) or sigma <= 0:
            problems.append(f"{ident}: invalid distance uncertainty")
        v, v_sigma = row.get("radialVelocityKmS"), row.get("radialVelocityUncertaintyKmS")
        if v is None or v_sigma is None:
            if v is not None or v_sigma is not None:
                problems.append(f"{ident}: radial velocity uncertainty must be a null pair")
        elif not math.isfinite(v) or not math.isfinite(v_sigma) or v_sigma <= 0:
            problems.append(f"{ident}: invalid radial velocity uncertainty")
        if not str(row.get("subgroup", "")).strip():
            problems.append(f"{ident}: missing subgroup")
        if not str(row.get("source", "")).strip():
            problems.append(f"{ident}: missing citation")
    return problems


def summary() -> dict[str, Any]:
    rows = galaxies()
    return {
        "count": len(rows),
        "bySubgroup": dict(sorted(Counter(r["subgroup"] for r in rows).items())),
        "within1Mpc": sum(1 for r in rows if r["distanceKpc"] <= 1000),
        "withRadialVelocity": sum(1 for r in rows if r["radialVelocityKmS"] is not None),
        "catalogTotals": load()["catalogTotals"],
    }


def angularSeparationDeg(ra1: float, dec1: float, ra2: float, dec2: float) -> float:
    """Great-circle separation using the spherical law of cosines."""
    d1, d2 = math.radians(dec1), math.radians(dec2)
    dra = math.radians(ra1 - ra2)
    cos_sep = math.sin(d1) * math.sin(d2) + math.cos(d1) * math.cos(d2) * math.cos(dra)
    return math.degrees(math.acos(max(-1.0, min(1.0, cos_sep))))
