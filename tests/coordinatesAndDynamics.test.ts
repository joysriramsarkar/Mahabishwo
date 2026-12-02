import { describe, it, expect } from 'vitest';
import {
  icrsToGalactic,
  galacticToSupergalactic,
  transformEquatorialCoordinates,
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
