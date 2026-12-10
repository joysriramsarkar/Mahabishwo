import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const catalogue = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../cosmos/datasets/local-group/galaxies.json', import.meta.url)),
    'utf8',
  ),
) as { galaxies: Array<Record<string, unknown>> };

describe('Local Group catalogue (JS parity)', () => {
  it('ships 80+ unique, fully located galaxies', () => {
    const rows = catalogue.galaxies;
    expect(rows.length).toBeGreaterThanOrEqual(80);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    for (const row of rows) {
      expect(row.raDeg).toBeGreaterThanOrEqual(0);
      expect(row.raDeg as number).toBeLessThanOrEqual(360);
      expect(Math.abs(row.decDeg as number)).toBeLessThanOrEqual(90);
      expect(row.distanceKpc as number).toBeGreaterThan(0);
      expect(row.distanceUncertaintyKpc as number).toBeGreaterThan(0);
      expect(typeof row.subgroup).toBe('string');
      expect(typeof row.source).toBe('string');
    }
  });

  it('includes both dominant spirals and their satellites', () => {
    const ids = new Set(catalogue.galaxies.map((r) => r.id));
    for (const id of ['milky-way', 'm31', 'm33', 'lmc', 'smc', 'm32', 'ngc-205', 'and-xxxi']) {
      expect(ids.has(id)).toBe(true);
    }
  });
});
