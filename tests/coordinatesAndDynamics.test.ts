import { describe, it, expect } from 'vitest';
import {
  icrsToGalactic,
  galacticToIcrs,
  galacticToSupergalactic,
  supergalacticToGalactic,
  cartesianToSpherical,
  cartesianToIcrs,
  cartesianSupergalacticToIcrs,
  sphericalToCartesian,
  transformEquatorialCoordinates,
  COORDINATE_EPOCH,
} from '../src/physics/coordinates';
import {
  evaluateMilkyWayRotation,
  computeMilkyWayRotationCurve,
} from '../src/physics/galacticDynamics';

describe('Astronomical Coordinate Transformations', () => {
  it('maps Sagittarius A* close to the Galactic Center (l ~ 0 deg, b ~ 0 deg)', () => {
    const gal = icrsToGalactic(266.41683, -29.00781);
    const lDiff = Math.min(gal.lDeg, 360 - gal.lDeg);
    expect(lDiff).toBeLessThan(0.15);
    expect(Math.abs(gal.bDeg)).toBeLessThan(0.15);
  });

  it('maps the North Galactic Pole to b ~ +90 deg', () => {
    const gal = icrsToGalactic(192.85948, 27.12825);
    expect(gal.bDeg).toBeGreaterThan(89.9);
  });

  it('computes finite Galactic and Supergalactic bundles for Andromeda (M31)', () => {
    const bundle = transformEquatorialCoordinates({
      raDeg: 10.6847,
      decDeg: 41.2687,
      distanceMpc: 0.778,
    });
    const sg = galacticToSupergalactic(bundle.galactic.lDeg, bundle.galactic.bDeg);
    expect(bundle.galactic.lDeg).toBeCloseTo(121.17, 1);
    expect(bundle.galactic.bDeg).toBeCloseTo(-21.57, 1);
    expect(Number.isFinite(sg.sglDeg)).toBe(true);
    expect(Number.isFinite(sg.sgbDeg)).toBe(true);
  });
});

describe('Inverse coordinate frames and round trips', () => {
  const samples = [
    { ra: 10.6847, dec: 41.2687, d: 0.778 },   // M31
    { ra: 266.41683, dec: -29.00781, d: 0.0083 }, // Sgr A*
    { ra: 83.6331, dec: 22.0145, d: 2e-7 },     // Crab Nebula
    // The North Galactic Pole is excluded from RA round-trips: at b = +/-90
    // longitude is singular, so a 1e-10 matrix rounding moves RA by ~0.0001 deg.
  ];

  it('round-trips ICRS -> Galactic -> ICRS within numerical precision', () => {
    for (const s of samples) {
      const gal = icrsToGalactic(s.ra, s.dec);
      const back = galacticToIcrs(gal.lDeg, gal.bDeg);
      expect(back.raDeg).toBeCloseTo(s.ra, 6);
      expect(back.decDeg).toBeCloseTo(s.dec, 6);
    }
  });

  it('round-trips Galactic -> Supergalactic -> Galactic', () => {
    for (const s of samples) {
      const gal = icrsToGalactic(s.ra, s.dec);
      const sg = galacticToSupergalactic(gal.lDeg, gal.bDeg);
      const back = supergalacticToGalactic(sg.sglDeg, sg.sgbDeg);
      expect(back.lDeg).toBeCloseTo(gal.lDeg, 6);
      expect(back.bDeg).toBeCloseTo(gal.bDeg, 6);
    }
  });

  it('round-trips Cartesian <-> spherical in both frame bases', () => {
    const bundle = transformEquatorialCoordinates({ raDeg: 10.6847, decDeg: 41.2687, distanceMpc: 0.778 });
    const s = cartesianToSpherical(bundle.cartesianEquatorialMpc);
    expect(s.radius).toBeCloseTo(0.778, 9);
    const icrs = cartesianToIcrs(bundle.cartesianEquatorialMpc);
    expect(icrs.raDeg).toBeCloseTo(10.6847, 6);
    expect(icrs.decDeg).toBeCloseTo(41.2687, 6);
    const sgIcrs = cartesianSupergalacticToIcrs(bundle.cartesianSupergalacticMpc);
    expect(sgIcrs.raDeg).toBeCloseTo(10.6847, 4);
    expect(sgIcrs.decDeg).toBeCloseTo(41.2687, 4);
    const cart = sphericalToCartesian(120, -30, 4);
    const sph = cartesianToSpherical(cart);
    expect(sph.lonDeg).toBeCloseTo(120, 6);
    expect(sph.latDeg).toBeCloseTo(-30, 6);
  });

  it('publishes epoch and frame metadata for the spatial store', () => {
    const bundle = transformEquatorialCoordinates({ raDeg: 10, decDeg: 20 });
    expect(bundle.epoch).toBe(COORDINATE_EPOCH);
    expect(bundle.frames).toEqual(['ICRS', 'Galactic', 'Supergalactic']);
  });
});

describe('Milky Way Mass Model & Rotation Curve', () => {
  it('reproduces realistic circular velocity ~220-250 km/s at Solar radius (8.178 kpc)', () => {
    const rot = evaluateMilkyWayRotation(8.178);
    expect(rot.vTotalKmS).toBeGreaterThan(215);
    expect(rot.vTotalKmS).toBeLessThan(255);
    expect(rot.vDiskKmS).toBeGreaterThan(rot.vBulgeKmS);
  });

  it('shows dark matter halo dominance in outer galaxy (r >= 20 kpc)', () => {
    const curve = computeMilkyWayRotationCurve([2, 8.178, 25]);
    const inner = curve[0]!;
    const outer = curve[2]!;
    expect(inner.vBulgeKmS + inner.vDiskKmS).toBeGreaterThan(inner.vHaloKmS);
    expect(outer.vHaloKmS).toBeGreaterThan(outer.vDiskKmS);
  });
});
