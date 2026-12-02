import { describe, it, expect } from 'vitest';
import {
  SUPERCLUSTERS,
  OBSERVABLE_STRUCTURES,
  GALAXIES,
  STAR_SYSTEMS_CATALOG,
  SOLAR_DWARF_PLANETS,
  SOLAR_PROBES,
  SOLAR_COMETS,
  SOLAR_BELTS_CATALOG,
  COSMIC_ERAS,
  SEMI_MAJOR_AU,
  getSystemBodies,
} from '../src/data/cosmicData';
import { SearchEngine } from '../src/data/searchIndex';
import { applyStoredPreferences } from '../src/core/preferences';
import { AppState, ScaleLevel } from '../src/core/types';

function makeMinimalState(): AppState {
  return {
    currentScale: ScaleLevel.OBSERVABLE_UNIVERSE,
    zoomLevel: 0,
    cameraMinRadius: 2,
    activeObjectId: null,
    activeSystemId: 'solar',
    activePlanetId: 'earth',
    activeGalaxyId: 'milkyway',
    activeClusterId: 'local_group',
    activePreset: 'god-eye',
    collisionMode: false,
    collisionPreset: 'prograde',
    collisionPhysicsMode: 'neural',
    collisionMassRatio: 1.38,
    activeSuperclusterId: null,
    activeMemberClusterId: null,
    activeObservableStructureId: null,
    godsEye: false,
    isPlaying: true,
    rotationSpeed: 1,
    elapsedTime: 0,
    elapsedSimDays: 0,
    cosmicAge: 13.8,
    density: 'medium',
    layers: {
      stars: true,
      nebulae: true,
      orbits: true,
      labels: true,
      halo: true,
      cosmicWeb: true,
      cmb: true,
      darkMatter: false,
      habitableZones: true,
      flowLines: true,
      dustLanes: true,
    },
    soundEnabled: false,
    showMinimap: false,
    showTimeline: false,
    showControls: false,
    showInfo: true,
    photoMode: false,
    searchOpen: false,
    helpOpen: false,
    compareOpen: false,
    scaleVizOpen: false,
    bloom: 0.65,
    quality: 'high',
    autoRotate: false,
    fps: 60,
  };
}

describe('Catalog Provenance & State Preferences Integrity', () => {
  it('ensures every supercluster has valid NASA/ESA source metadata and member clusters', () => {
    expect(SUPERCLUSTERS.length).toBeGreaterThanOrEqual(12);
    for (const sc of SUPERCLUSTERS) {
      expect(sc.nameBn.trim().length).toBeGreaterThan(0);
      expect(sc.sourceName.trim().length).toBeGreaterThan(0);
      expect(sc.sourceUrl).toMatch(/^https:\/\//);
      if (!sc.id.includes('void')) {
        expect(sc.members.length).toBeGreaterThan(0);
      }
      for (const m of sc.members) {
        expect(m.distanceMly).toBeGreaterThan(0);
        expect(m.galaxyCount).toBeGreaterThan(0);
      }
    }
  });

  it('ensures observable universe catalog spans from local complex to 45+ Gly CMB horizon', () => {
    expect(OBSERVABLE_STRUCTURES.length).toBeGreaterThanOrEqual(25);
    const maxDist = Math.max(...OBSERVABLE_STRUCTURES.map((o) => o.distanceGly));
    expect(maxDist).toBeGreaterThanOrEqual(45);
    for (const obs of OBSERVABLE_STRUCTURES) {
      expect(obs.nameBn.trim().length).toBeGreaterThan(0);
      expect(obs.sourceUrl).toMatch(/^https:\/\//);
      expect(['OBS', 'REC']).toContain(obs.evidence);
      const r = Math.hypot(obs.position[0], obs.position[1], obs.position[2]);
      expect(r).toBeLessThanOrEqual(400);
    }
  });

  it('ensures every star system, planet, dwarf planet and probe has bilingual data, sources, and semi-major AU', () => {
    const systems = Object.values(STAR_SYSTEMS_CATALOG);
    expect(systems.length).toBeGreaterThanOrEqual(11);
    expect(SOLAR_DWARF_PLANETS.length).toBeGreaterThanOrEqual(5);
    expect(SOLAR_PROBES.length).toBeGreaterThanOrEqual(7);

    for (const sys of systems) {
      expect(sys.sourceName.trim().length).toBeGreaterThan(0);
      expect(sys.sourceUrl).toMatch(/^https:\/\//);
      const bodies = getSystemBodies(sys);
      const isExotic =
        sys.systemKind === 'binary' ||
        sys.systemKind === 'pulsar' ||
        sys.systemKind === 'blackhole-binary' ||
        sys.systemKind === 'supergiant' ||
        Boolean(sys.debrisDisk);
      if (!isExotic) {
        expect(sys.planets.length).toBeGreaterThan(0);
      }
      for (const p of bodies) {
        expect(p.nameBn.trim().length).toBeGreaterThan(0);
        expect(p.sourceUrl).toMatch(/^https:\/\//);
        expect(SEMI_MAJOR_AU[p.id]).toBeGreaterThan(0);
      }
      for (const probe of sys.probes ?? []) {
        expect(probe.nameBn.trim().length).toBeGreaterThan(0);
        expect(probe.sourceUrl).toMatch(/^https:\/\//);
      }
    }
  });

  it('ensures galaxies, galactic landmarks, search index, and cosmic timeline eras are complete', () => {
    expect(GALAXIES.length).toBeGreaterThanOrEqual(15);
    const mw = GALAXIES.find((g) => g.id === 'milkyway');
    const m31 = GALAXIES.find((g) => g.id === 'andromeda');
    const m87 = GALAXIES.find((g) => g.id === 'm87');
    expect(mw?.landmarks?.length ?? 0).toBeGreaterThanOrEqual(10);
    expect(m31?.landmarks?.length ?? 0).toBeGreaterThanOrEqual(4);
    expect(m87?.landmarks?.length ?? 0).toBeGreaterThanOrEqual(2);
    for (const g of GALAXIES) {
      for (const lm of g.landmarks ?? []) {
        expect(lm.labelBn.trim().length).toBeGreaterThan(0);
        expect(lm.sourceUrl).toMatch(/^https:\/\//);
      }
    }
    for (let i = 1; i < COSMIC_ERAS.length; i++) {
      expect(COSMIC_ERAS[i].startBya).toBeGreaterThanOrEqual(COSMIC_ERAS[i - 1].startBya);
    }

    SearchEngine.initialize();
    expect(SearchEngine.getAll().length).toBeGreaterThanOrEqual(80);
    expect(SearchEngine.search('Voyager').some((i) => i.id === 'voyager_1')).toBe(true);
    expect(SearchEngine.search('Orion').some((i) => i.id === 'orion_nebula')).toBe(true);
    expect(SearchEngine.search('Halley').some((i) => i.id === 'halley_comet')).toBe(true);
    expect(SearchEngine.search('Kuiper').some((i) => i.id === 'kuiper_belt')).toBe(true);
    expect(SOLAR_COMETS.length).toBeGreaterThanOrEqual(1);
    expect(SOLAR_BELTS_CATALOG.length).toBeGreaterThanOrEqual(3);
  });

  it('clamps and sanitises untrusted stored preferences cleanly', () => {
    const s = makeMinimalState();
    applyStoredPreferences(s, {
      rotationSpeed: 9999999,
      bloom: -10,
      quality: 'invalid' as never,
      cosmicAge: 500,
      layers: { stars: false, flowLines: 'yes' as never } as never,
    });

    expect(s.rotationSpeed).toBe(10000);
    expect(s.bloom).toBe(0);
    expect(s.quality).toBe('high'); // invalid ignored
    expect(s.cosmicAge).toBe(13.8);
    expect(s.layers.stars).toBe(false);
    expect(s.layers.flowLines).toBe(true); // non-boolean ignored
  });
});
