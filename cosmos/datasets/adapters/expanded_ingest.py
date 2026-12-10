"""Build an expanded Local Universe catalogue from repository-local datasets.

Issue #7. This is an offline expansion path: it feeds the curated Local Group
catalogue (94 galaxies) through the existing bounded McConnachie normalizer,
joins the Milky Way master catalogue core measurements and globular clusters,
deduplicates satellites already present in the Local Group catalogue, and
emits the canonical ``catalogue`` + ``objects`` shape. It performs no network
download and does not overwrite the 27-object seed catalogue.
"""
from __future__ import annotations

import re
from typing import Any

from .catalog_tables import McConnachieAdapter
from .coordinate_frames import transform as transform_coordinates
from .local_group_catalogue import load as load_local_group
from .local_group_catalogue import validate as validate_local_group
from .milky_way_master import load_master, validate_master
from .sources import SOURCES

DATA_VERSION = "2026-12-10.1"
CATALOGUE_LICENSE = "CC-BY-4.0 (compilation); individual measurements retain cited source licences"

_MASS_DEFINITIONS = {
    "sgr-a-star": "stellar-orbit mass (GRAVITY/EHT literature)",
    "stellar-disk": "integrated exponential stellar-disk mass",
    "bulge-bar": "Hernquist bulge+bar model mass",
    "dm-halo": "M200 virial mass definition",
}


def _slug_name(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def _measurement(
    *,
    quantity: str,
    value: Any,
    sigma: Any,
    unit: str,
    method: str,
    source: str,
    license_: str = "See cited source; compilation CC-BY-4.0",
    mass_definition: str | None = None,
    uncertainty_note: str | None = None,
) -> dict[str, Any]:
    result: dict[str, Any] = {
        "quantity": quantity,
        "value": value,
        "sigma": sigma,
        "unit": unit,
        "method": method,
        "source": source,
        "license": license_,
        "mass_definition": mass_definition,
    }
    if sigma is None:
        result["uncertainty_note"] = uncertainty_note or "uncertainty not quoted in cited source; sigma left null"
    return result


def _object(
    *,
    ident: str,
    name: str,
    object_type: str,
    evidence: str,
    confidence: str,
    boundary_kind: str = "physical",
    parent: str | None = None,
    ra_deg: float | None = None,
    dec_deg: float | None = None,
    distance_mpc: float | None = None,
    measurements: list[dict[str, Any]] | None = None,
    **extra: Any,
) -> dict[str, Any]:
    obj: dict[str, Any] = {
        "id": ident,
        "name": name,
        "type": object_type,
        "evidence": evidence,
        "confidence": confidence,
        "boundary_kind": boundary_kind,
        "ra_deg": ra_deg,
        "dec_deg": dec_deg,
        "measurements": measurements or [],
    }
    if parent:
        obj["parent"] = parent
    if ra_deg is not None and dec_deg is not None:
        obj["world_coordinates"] = transform_coordinates(ra_deg, dec_deg, distance_mpc)
    obj.update(extra)
    return obj


def _local_group_objects() -> tuple[list[dict[str, Any]], dict[str, Any]]:
    catalogue = load_local_group()
    problems = validate_local_group(catalogue)
    if problems:
        raise ValueError("Local Group catalogue failed validation: " + "; ".join(problems[:5]))

    rows = catalogue["galaxies"]
    adapter_rows = []
    for row in rows:
        adapter_row: dict[str, Any] = {
            "Name": row["name"],
            "RA": row["raDeg"],
            "DEC": row["decDeg"],
            "distance": row["distanceKpc"] / 1000.0,
            "distance_sigma": row["distanceUncertaintyKpc"] / 1000.0,
            "Ref": row["source"],
        }
        if row["radialVelocityKmS"] is not None:
            adapter_row["Vhel"] = row["radialVelocityKmS"]
            adapter_row["eVhel"] = row["radialVelocityUncertaintyKmS"]
        adapter_rows.append(adapter_row)

    adapter = McConnachieAdapter(SOURCES["mcconnachie"])
    normalized = adapter.normalize(adapter_rows, retrieved_at="2026-12-10T00:00:00Z")
    objects: list[dict[str, Any]] = []
    for row, obj in zip(rows, normalized["objects"], strict=True):
        obj["canonical_id"] = row["id"]
        obj["subgroup"] = row["subgroup"]
        if obj.get("ra_deg") is not None and obj.get("dec_deg") is not None:
            obj["world_coordinates"] = transform_coordinates(
                obj["ra_deg"], obj["dec_deg"], row["distanceKpc"] / 1000.0
            )
        objects.append(obj)
    return objects, normalized["catalogue"]


def _core_objects(master: dict[str, Any]) -> list[dict[str, Any]]:
    type_by_id = {
        "sgr-a-star": "supermassive-black-hole",
        "solar-radius": "observer-location",
        "solar-height": "observer-location",
        "v-circular": "galaxy-component",
        "stellar-disk": "galaxy-component",
        "bulge-bar": "galaxy-component",
        "dm-halo": "dark-matter-halo",
        "bar-angle": "galaxy-component",
        "bar-pattern-speed": "galaxy-component",
    }
    objects = []
    for entry in master["coreMeasurements"]:
        quantity = entry["quantity"]
        measurement = _measurement(
            quantity=quantity,
            value=entry["value"],
            sigma=entry["uncertainty"],
            unit=entry["unit"],
            method=f"Milky Way master catalogue measurement ({entry['id']})",
            source=entry["source"],
            mass_definition=_MASS_DEFINITIONS.get(entry["id"]) if quantity == "mass" else None,
        )
        objects.append(_object(
            ident=entry["id"],
            name=entry["name"],
            object_type=type_by_id.get(entry["id"], "galaxy-component"),
            evidence=entry["evidence"],
            confidence="A" if entry["id"] == "sgr-a-star" else "B",
            boundary_kind="model-dependent" if quantity == "mass" else "physical",
            parent=None if entry["id"] in {"solar-radius", "solar-height", "v-circular"} else "milky-way",
            ra_deg=entry.get("raDeg"),
            dec_deg=entry.get("decDeg"),
            distance_mpc=0.008178 if entry["id"] == "sgr-a-star" else None,
            measurements=[measurement],
        ))
    return objects


def _cluster_objects(master: dict[str, Any]) -> list[dict[str, Any]]:
    objects = []
    for row in master["globularClusters"]:
        objects.append(_object(
            ident=row["id"],
            name=row["name"],
            object_type="globular-cluster",
            evidence="OBS",
            confidence="B",
            parent="milky-way",
            ra_deg=row["raDeg"],
            dec_deg=row["decDeg"],
            distance_mpc=row["distanceKpc"] / 1000.0,
            measurements=[
                _measurement(
                    quantity="distance",
                    value=row["distanceKpc"],
                    sigma=row["distanceUncertaintyKpc"],
                    unit="kpc",
                    method="Gaia EDR3 globular-cluster distance (Baumgardt & Vasiliev 2021)",
                    source=row["source"],
                ),
                _measurement(
                    quantity="mass",
                    value=row["massSolar"],
                    sigma=row["massUncertaintySolar"],
                    unit="Msun",
                    method="dynamical globular-cluster mass estimate",
                    source=row["source"],
                    mass_definition="dynamical mass estimate (model-dependent systematics retained)",
                ),
            ],
            subgroup="Milky Way globular clusters",
        ))
    return objects


def _satellite_objects(master: dict[str, Any], existing_names: set[str]) -> tuple[list[dict[str, Any]], int]:
    objects: list[dict[str, Any]] = []
    skipped = 0
    for row in master["satellites"]:
        if _slug_name(row["name"]) in existing_names or row["id"] in existing_names:
            skipped += 1
            continue
        measurements = [_measurement(
            quantity="distance",
            value=row["distanceKpc"],
            sigma=row["distanceUncertaintyKpc"],
            unit="kpc",
            method="Milky Way satellite compilation distance",
            source=row["source"],
        )]
        if row.get("radialVelocityKmS") is not None:
            measurements.append(_measurement(
                quantity="heliocentric_velocity",
                value=row["radialVelocityKmS"],
                sigma=row["radialVelocityUncertaintyKmS"],
                unit="km/s",
                method="Milky Way satellite compilation radial velocity",
                source=row["source"],
            ))
        objects.append(_object(
            ident=row["id"],
            name=row["name"],
            object_type="galaxy",
            evidence="OBS",
            confidence="B",
            parent="milky-way",
            ra_deg=row["raDeg"],
            dec_deg=row["decDeg"],
            distance_mpc=row["distanceKpc"] / 1000.0,
            measurements=measurements,
            subgroup=row.get("subgroup"),
        ))
    return objects, skipped


def build_expanded_catalogue() -> dict[str, Any]:
    master = load_master()
    problems = validate_master(master)
    if problems:
        raise ValueError("Milky Way master catalogue failed validation: " + "; ".join(problems[:5]))

    lg_objects, lg_catalogue = _local_group_objects()
    core_objects = _core_objects(master)
    cluster_objects = _cluster_objects(master)
    existing_names = {
        _slug_name(str(obj.get("canonical_id", ""))) for obj in lg_objects
    } | {_slug_name(str(obj["name"])) for obj in lg_objects}
    satellite_objects, satellites_skipped = _satellite_objects(master, existing_names)

    objects = lg_objects + core_objects + cluster_objects + satellite_objects
    identifiers = [obj["id"] for obj in objects]
    if len(identifiers) != len(set(identifiers)):
        raise ValueError("expanded catalogue contains duplicate object identifiers")

    mcconnachie = SOURCES["mcconnachie"]
    return {
        "catalogue": {
            "id": "cosmos-local-universe-expanded",
            "name": "COSMOS Local Universe expanded catalogue",
            "data_version": DATA_VERSION,
            "license": CATALOGUE_LICENSE,
            "note": (
                "Generated offline from repository-local curated datasets: the 94-galaxy "
                "Local Group catalogue through the McConnachie bounded normalizer plus the "
                "Milky Way master catalogue. No survey download is claimed and the "
                "27-object seed catalogue (local-universe.json) is not overwritten."
            ),
            "sources": [
                {
                    "key": "mcconnachie",
                    "citation": mcconnachie.citation,
                    "license": mcconnachie.license_id,
                    "license_url": mcconnachie.license_url,
                    "release": mcconnachie.release,
                },
                *[
                    {"key": f"milky-way-{index}", "citation": source, "license": "See cited source"}
                    for index, source in enumerate(master["catalogue"]["sources"], 1)
                ],
            ],
            "ingest": {
                "mode": "offline-expanded-local",
                "adapter": "mcconnachie + milky-way-master",
                "source_catalogue_id": lg_catalogue["id"],
                "counts": {
                    "local_group": len(lg_objects),
                    "milky_way_core": len(core_objects),
                    "globular_clusters": len(cluster_objects),
                    "satellites_added": len(satellite_objects),
                    "satellites_deduplicated": satellites_skipped,
                    "total_objects": len(objects),
                },
            },
        },
        "objects": objects,
    }


def summarize(catalogue: dict[str, Any]) -> dict[str, Any]:
    counts = catalogue["catalogue"]["ingest"]["counts"]
    return {
        "catalogue_id": catalogue["catalogue"]["id"],
        "data_version": catalogue["catalogue"]["data_version"],
        "objects": len(catalogue["objects"]),
        "measurements": sum(len(obj["measurements"]) for obj in catalogue["objects"]),
        "counts": counts,
        "seed_objects": 27,
        "exceeds_seed": len(catalogue["objects"]) > 27,
    }
