"""Celestial coordinate-frame transforms for the COSMOS spatial store.

Owner of the canonical conversion rules shared with ``src/physics/coordinates.ts``:

    ICRS (RA, Dec, distance) <-> Galactic (l, b) <-> Supergalactic (SGL, SGB)
                              <-> Cartesian (Mpc)

All angles are degrees; distances are Mpc. The equatorial reference is J2000.0.
The conversions are pure math and fail closed on non-finite input so an ingest
cannot publish NaN coordinates into ``object_positions``.
"""
from __future__ import annotations

import math
from typing import Any

EPOCH = "J2000.0"
FRAMES = ("ICRS", "FK5", "Galactic", "Supergalactic")

DEG = math.pi / 180.0
RAD = 180.0 / math.pi

# J2000.0 ICRS -> Galactic (Hipparcos / ESA 1997); rows are Galactic axes.
_ICRS_TO_GAL = (
    (-0.0548755604, -0.8734370902, -0.4838350155),
    (0.4941094279, -0.4448296300, 0.7469822445),
    (-0.8676661490, -0.1980763734, 0.4559837762),
)

# de Vaucouleurs et al. 1991 supergalactic pole in Galactic coordinates.
_SGP_L = 47.37 * DEG
_SGP_B = 6.32 * DEG


def _norm(deg: float) -> float:
    return deg % 360.0


def _check(value: Any, name: str, low: float, high: float) -> float:
    try:
        result = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{name}: not a number: {value!r}") from exc
    if not math.isfinite(result) or not low <= result <= high:
        raise ValueError(f"{name}: out of range [{low}, {high}]: {result}")
    return result


def spherical_to_cartesian(lon_deg: float, lat_deg: float, radius: float = 1.0) -> dict[str, float]:
    lon, lat = lon_deg * DEG, lat_deg * DEG
    cos_lat = math.cos(lat)
    return {
        "x": radius * cos_lat * math.cos(lon),
        "y": radius * cos_lat * math.sin(lon),
        "z": radius * math.sin(lat),
    }


def cartesian_to_spherical(x: float, y: float, z: float) -> dict[str, float]:
    radius = math.hypot(x, y, z)
    if radius == 0:
        return {"lonDeg": 0.0, "latDeg": 0.0, "radius": 0.0}
    return {
        "lonDeg": _norm(math.atan2(y, x) * RAD),
        "latDeg": math.asin(max(-1.0, min(1.0, z / radius))) * RAD,
        "radius": radius,
    }


def icrs_to_galactic(ra_deg: float, dec_deg: float) -> dict[str, float]:
    ra = _check(ra_deg, "ra_deg", 0, 360)
    dec = _check(dec_deg, "dec_deg", -90, 90)
    u = spherical_to_cartesian(ra, dec)
    g = [sum(row[i] * u[axis] for i, axis in enumerate(("x", "y", "z"))) for row in _ICRS_TO_GAL]
    return {
        "lDeg": _norm(math.atan2(g[1], g[0]) * RAD),
        "bDeg": math.asin(max(-1.0, min(1.0, g[2]))) * RAD,
    }


def galactic_to_icrs(l_deg: float, b_deg: float) -> dict[str, float]:
    l = _check(l_deg, "l_deg", 0, 360) * DEG
    b = _check(b_deg, "b_deg", -90, 90) * DEG
    g = (math.cos(b) * math.cos(l), math.cos(b) * math.sin(l), math.sin(b))
    # Transpose of the orthogonal ICRS -> Galactic matrix.
    xyz = [sum(_ICRS_TO_GAL[j][i] * g[j] for j in range(3)) for i in range(3)]
    return {
        "raDeg": _norm(math.atan2(xyz[1], xyz[0]) * RAD),
        "decDeg": math.asin(max(-1.0, min(1.0, xyz[2]))) * RAD,
    }


def galactic_to_supergalactic(l_deg: float, b_deg: float) -> dict[str, float]:
    l = _check(l_deg, "l_deg", 0, 360) * DEG
    b = _check(b_deg, "b_deg", -90, 90) * DEG
    sin_b, cos_b = math.sin(b), math.cos(b)
    dl = l - _SGP_L
    sin_sgb = sin_b * math.sin(_SGP_B) + cos_b * math.cos(_SGP_B) * math.cos(dl)
    sgb = math.asin(max(-1.0, min(1.0, sin_sgb)))
    y = cos_b * math.sin(dl)
    x = sin_b * math.cos(_SGP_B) - cos_b * math.sin(_SGP_B) * math.cos(dl)
    return {"sglDeg": _norm(math.atan2(y, x) * RAD + 90.0), "sgbDeg": sgb * RAD}


def supergalactic_to_galactic(sgl_deg: float, sgb_deg: float) -> dict[str, float]:
    sgl = _check(sgl_deg, "sgl_deg", 0, 360) * DEG
    sgb = _check(sgb_deg, "sgb_deg", -90, 90) * DEG
    alpha = sgl - 90.0 * DEG  # atan2(y, x) of the forward transform, in radians
    p = (math.cos(_SGP_B) * math.cos(_SGP_L), math.cos(_SGP_B) * math.sin(_SGP_L), math.sin(_SGP_B))
    q = (-math.sin(_SGP_L), math.cos(_SGP_L), 0.0)
    r = (-p[2] * q[1], p[2] * q[0], p[0] * q[1] - p[1] * q[0])  # p x q
    g = [
        math.sin(sgb) * p[i] + math.cos(sgb) * (math.cos(alpha) * r[i] + math.sin(alpha) * q[i])
        for i in range(3)
    ]
    return {
        "lDeg": _norm(math.atan2(g[1], g[0]) * RAD),
        "bDeg": math.asin(max(-1.0, min(1.0, g[2]))) * RAD,
    }


def transform(ra_deg: float, dec_deg: float, distance_mpc: float | None = None) -> dict[str, Any]:
    """Full provenance-tagged frame bundle for one sky position."""
    ra = _check(ra_deg, "ra_deg", 0, 360)
    dec = _check(dec_deg, "dec_deg", -90, 90)
    gal = icrs_to_galactic(ra, dec)
    sg = galactic_to_supergalactic(gal["lDeg"], gal["bDeg"])
    radius = 1.0 if distance_mpc is None else _check(distance_mpc, "distance_mpc", 0, 1e12)
    return {
        "epoch": EPOCH,
        "frames": list(FRAMES),
        "icrs": {"raDeg": ra, "decDeg": dec, "distanceMpc": distance_mpc},
        "galactic": gal,
        "supergalactic": sg,
        "cartesianIcrsMpc": spherical_to_cartesian(ra, dec, radius),
        "cartesianSupergalacticMpc": spherical_to_cartesian(sg["sglDeg"], sg["sgbDeg"], radius),
    }
