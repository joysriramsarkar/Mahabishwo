"""Frame-transform checks for the COSMOS spatial store (issue #2)."""
import math

import pytest

from datasets.adapters.coordinate_frames import (
    EPOCH,
    FRAMES,
    cartesian_to_spherical,
    galactic_to_icrs,
    galactic_to_supergalactic,
    icrs_to_galactic,
    spherical_to_cartesian,
    supergalactic_to_galactic,
    transform,
)


SAMPLES = [
    (10.6847, 41.2687),    # M31
    (266.41683, -29.00781),  # Sgr A*
    (83.6331, 22.0145),    # Crab Nebula
    (189.862, 14.574),     # Virgo A / M87
]


@pytest.mark.parametrize("ra,dec", SAMPLES)
def test_icrs_galactic_round_trip(ra, dec):
    gal = icrs_to_galactic(ra, dec)
    back = galactic_to_icrs(gal["lDeg"], gal["bDeg"])
    assert back["raDeg"] == pytest.approx(ra, abs=1e-6)
    assert back["decDeg"] == pytest.approx(dec, abs=1e-6)


@pytest.mark.parametrize("ra,dec", SAMPLES)
def test_galactic_supergalactic_round_trip(ra, dec):
    gal = icrs_to_galactic(ra, dec)
    sg = galactic_to_supergalactic(gal["lDeg"], gal["bDeg"])
    back = supergalactic_to_galactic(sg["sglDeg"], sg["sgbDeg"])
    assert back["lDeg"] == pytest.approx(gal["lDeg"], abs=1e-6)
    assert back["bDeg"] == pytest.approx(gal["bDeg"], abs=1e-6)


def test_cartesian_round_trip_and_distance():
    cart = spherical_to_cartesian(121.17, -21.57, 0.778)
    sph = cartesian_to_spherical(cart["x"], cart["y"], cart["z"])
    assert sph["lonDeg"] == pytest.approx(121.17, abs=1e-9)
    assert sph["latDeg"] == pytest.approx(-21.57, abs=1e-9)
    assert sph["radius"] == pytest.approx(0.778, abs=1e-12)


def test_transform_bundle_is_provenance_tagged():
    bundle = transform(10.6847, 41.2687, 0.778)
    assert bundle["epoch"] == EPOCH == "J2000.0"
    assert bundle["frames"] == list(FRAMES)
    assert bundle["icrs"]["distanceMpc"] == 0.778
    assert math.isfinite(bundle["supergalactic"]["sglDeg"])
    assert math.isfinite(bundle["cartesianIcrsMpc"]["x"])


@pytest.mark.parametrize("bad", [float("nan"), float("inf"), 361, -91])
def test_non_finite_or_out_of_range_coordinates_fail_closed(bad):
    with pytest.raises(ValueError):
        icrs_to_galactic(bad, 0)
