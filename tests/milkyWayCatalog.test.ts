import { describe, it, expect } from 'vitest';
import {
  MILKY_WAY_NINE_LAYERS,
  MILKY_WAY_TAXONOMY_DISTINCTIONS,
  MILKY_WAY_NEARBY_20LY_CENSUS,
  MILKY_WAY_EXOPLANET_ARCHIVE,
  MILKY_WAY_BENGALI_STARS,
} from '../src/data/milkyWayCatalog';
import { GALAXY_LANDMARKS_BY_ID } from '../src/data/galaxyDetailsCatalog';
import { GALAXIES, STAR_SYSTEMS_CATALOG } from '../src/data/cosmicData';

describe('Milky Way 9-Layer Catalog Integrity', () => {
  it('defines all 9 ordered layers with valid deep-link jump targets', () => {
    expect(MILKY_WAY_NINE_LAYERS).toHaveLength(9);
    const orders = MILKY_WAY_NINE_LAYERS.map((l) => l.order);
    expect(orders).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);

    const landmarkIds = new Set((GALAXY_LANDMARKS_BY_ID.milkyway ?? []).map((lm) => lm.id));
    const galaxyIds = new Set(GALAXIES.map((g) => g.id));

    for (const layer of MILKY_WAY_NINE_LAYERS) {
      expect(layer.objects.length).toBeGreaterThan(0);
      for (const obj of layer.objects) {
        if (obj.jumpKind === 'landmark') {
          expect(landmarkIds.has(obj.jumpTarget!), `Missing landmark target: ${obj.jumpTarget}`).toBe(true);
        } else if (obj.jumpKind === 'system') {
          expect(STAR_SYSTEMS_CATALOG[obj.jumpTarget!], `Missing system target: ${obj.jumpTarget}`).toBeDefined();
        } else if (obj.jumpKind === 'local-galaxy') {
          expect(galaxyIds.has(obj.jumpTarget!), `Missing galaxy target: ${obj.jumpTarget}`).toBe(true);
        }
      }
    }
  });

  it('strictly distinguishes constellations from gravitationally bound star systems and clusters', () => {
    const byId = Object.fromEntries(MILKY_WAY_TAXONOMY_DISTINCTIONS.map((d) => [d.id, d]));
    expect(byId['star-system'].gravityBound).toBe(true);
    expect(byId['star-cluster'].gravityBound).toBe(true);
    expect(byId['constellation'].gravityBound).toBe(false);
  });

  it('preserves exact Milky Way 20-ly census and exoplanet snapshot counts', () => {
    const censusTotal = MILKY_WAY_NEARBY_20LY_CENSUS.reduce((acc, row) => acc + row.count, 0);
    expect(censusTotal).toBe(133);
    expect(MILKY_WAY_EXOPLANET_ARCHIVE.confirmedTotal).toBe(6473);
    expect(MILKY_WAY_EXOPLANET_ARCHIVE.exomoonConfirmedCount).toBe(0);
    for (const st of MILKY_WAY_BENGALI_STARS) {
      if (st.systemId) {
        expect(STAR_SYSTEMS_CATALOG[st.systemId]).toBeDefined();
      }
    }
  });

  it('includes expanded Milky Way landmarks and Kepler-16 / K2-18 systems', () => {
    const mwLandmarks = GALAXY_LANDMARKS_BY_ID.milkyway ?? [];
    expect(mwLandmarks.length).toBeGreaterThanOrEqual(35);
    expect(STAR_SYSTEMS_CATALOG.kepler16.planets).toHaveLength(1);
    expect(STAR_SYSTEMS_CATALOG.kepler16.companionStar).toBeDefined();
    expect(STAR_SYSTEMS_CATALOG.k2_18.planets).toHaveLength(2);
  });
});
