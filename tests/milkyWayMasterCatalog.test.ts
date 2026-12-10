import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { MILKY_WAY_NINE_LAYERS } from '../src/data/milkyWayCatalog';

const dataset = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../cosmos/datasets/milky-way/${name}`, import.meta.url)), 'utf8')) as Record<string, unknown>;

describe('Milky Way master catalogue parity (JS side)', () => {
  it('keeps the JSON measurement uncertainties finite and cited', () => {
    const galaxy = dataset('galaxy.json') as any;
    const measurements = [
      galaxy.solarGalacticPosition.galactocentricRadiusKpc,
      galaxy.solarGalacticPosition.circularVelocityKmS,
      galaxy.centralBlackHole.massSolar,
      galaxy.massComponents.stellarDisk.massSolar,
      galaxy.massComponents.bulgeAndBar.massSolar,
      galaxy.massComponents.darkMatterHalo.virialMassM200Solar,
    ];
    for (const m of measurements) {
      expect(m.source).toBeTruthy();
      expect(Number.isFinite(m.value)).toBe(true);
      expect(Number.isFinite(m.uncertainty)).toBe(true);
      expect(m.uncertainty).toBeGreaterThanOrEqual(0);
    }
  });

  it('exposes an expanded, uncertain cluster and satellite catalogue', () => {
    const clusters = dataset('globular-clusters.json') as any;
    const satellites = dataset('satellite-galaxies.json') as any;
    expect(clusters.clusters.length).toBeGreaterThanOrEqual(25);
    expect(satellites.satellites.length).toBeGreaterThanOrEqual(30);
    for (const row of [...clusters.clusters, ...satellites.satellites]) {
      expect(row.source).toBeTruthy();
      expect(row.distanceUncertaintyKpc).toBeGreaterThan(0);
    }
  });

  it('still agrees with the nine-layer TypeScript catalogue scaffold', () => {
    expect(MILKY_WAY_NINE_LAYERS.length).toBe(9);
  });
});
