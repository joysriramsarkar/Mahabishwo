/**
 * Instant search index across all scales: observable structures, superclusters,
 * clusters, galaxies, galactic landmarks/nebulae, star systems, companion stars,
 * planets, dwarf planets, major moons, and deep-space probes.
 */
import {
  SUPERCLUSTERS,
  OBSERVABLE_STRUCTURES,
  GALAXY_CLUSTERS,
  GALAXIES,
  STAR_SYSTEMS_CATALOG,
  PLANET_MOONS,
  SOLAR_COMETS,
  SOLAR_BELTS_CATALOG,
  getSystemBodies,
} from './cosmicData';
import { ScaleLevel } from '../core/types';

export interface SearchItem {
  id: string;
  name: string;
  nameBn: string;
  category: string;
  categoryBn: string;
  scaleLevel: ScaleLevel;
  color: string;
  systemId?: string;
  planetId?: string;
  galaxyId?: string;
  landmarkId?: string;
  probeId?: string;
  clusterId?: string;
  superclusterId?: string;
  memberId?: string;
  observableStructureId?: string;
}

export class SearchEngine {
  private static items: SearchItem[] = [];

  public static initialize(): void {
    this.items = [];
    const seen = new Set<string>();
    const pushItem = (item: SearchItem) => {
      const key = `${item.scaleLevel}:${item.id}:${item.galaxyId ?? ''}:${item.systemId ?? ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      this.items.push(item);
    };

    OBSERVABLE_STRUCTURES.forEach((obs) => {
      if (obs.id === 'local_complex') return;
      const catBn =
        obs.kind === 'great-wall'
          ? 'মহাপ্রাচীর (Great Wall)'
          : obs.kind === 'lqg'
          ? 'কোয়াসার গ্রুপ (LQG)'
          : obs.kind === 'void'
          ? 'মহাশূন্যতা (Void)'
          : obs.kind === 'horizon'
          ? 'দিগন্ত / আদি ছায়াপথ'
          : obs.kind === 'cluster'
          ? 'দূরবর্তী ক্লাস্টার'
          : 'দৃশ্যমান মহাবিশ্ব';
      pushItem({
        id: obs.id,
        name: obs.name,
        nameBn: obs.nameBn,
        category: 'Observable Universe',
        categoryBn: catBn,
        scaleLevel: ScaleLevel.OBSERVABLE_UNIVERSE,
        color: obs.color,
        observableStructureId: obs.id,
      });
    });

    SUPERCLUSTERS.forEach((sc) => {
      pushItem({
        id: sc.id,
        name: sc.name,
        nameBn: sc.nameBn,
        category: 'Supercluster',
        categoryBn: 'সুপারক্লাস্টার',
        scaleLevel: ScaleLevel.COSMIC_WEB,
        color: sc.color,
        superclusterId: sc.id,
      });

      sc.members.forEach((member) => {
        pushItem({
          id: member.id,
          name: member.name,
          nameBn: member.nameBn,
          category: 'Galaxy Cluster',
          categoryBn: 'সদস্য ক্লাস্টার',
          scaleLevel: ScaleLevel.COSMIC_WEB,
          color: sc.color,
          superclusterId: sc.id,
          memberId: member.id,
        });
      });
    });

    GALAXY_CLUSTERS.forEach((gc) => {
      pushItem({
        id: gc.id,
        name: gc.name,
        nameBn: gc.nameBn,
        category: 'Galaxy Cluster',
        categoryBn: 'ছায়াপথ গোষ্ঠী',
        scaleLevel: ScaleLevel.GALAXY_CLUSTER,
        color: gc.color,
        clusterId: gc.id,
      });
    });

    GALAXIES.forEach((g) => {
      pushItem({
        id: g.id,
        name: g.name,
        nameBn: g.nameBn,
        category: 'Galaxy',
        categoryBn: 'ছায়াপথ',
        scaleLevel: ScaleLevel.GALAXY,
        color: g.color,
        galaxyId: g.id,
      });

      (g.landmarks ?? []).forEach((lm) => {
        if (lm.id === 'solar_loc') return;
        const lmCatBn =
          lm.category === 'nebula'
            ? 'নীহারিকা'
            : lm.category === 'blackhole'
            ? 'ব্ল্যাক হোল'
            : lm.category === 'pulsar'
            ? 'পালসার / অবশেষ'
            : lm.category === 'cluster'
            ? 'তারাপুঞ্জ'
            : lm.category === 'bubble'
            ? 'বুদ্বুদ / জেট'
            : 'গ্যালাক্সি কাঠামো';
        pushItem({
          id: lm.id,
          name: `${lm.label} (${g.name})`,
          nameBn: lm.labelBn,
          category: `Galactic ${lm.category ?? 'Landmark'}`,
          categoryBn: `${lmCatBn} • ${g.nameBn.split(' ')[0]}`,
          scaleLevel: ScaleLevel.GALAXY,
          color: lm.color,
          galaxyId: g.id,
          landmarkId: lm.id,
        });
      });
    });

    pushItem({
      id: 'galaxy_collision',
      name: 'Milky Way & Andromeda Collision (ONNX WebGPU)',
      nameBn: 'আকাশগঙ্গা ও অ্যান্ড্রোমিডা সংঘর্ষ (AI ফিজিক্স)',
      category: 'N-Body Simulation',
      categoryBn: 'গ্যালাক্সি সংঘর্ষ',
      scaleLevel: ScaleLevel.GALAXY_CLUSTER,
      color: '#e879f9',
    });

    Object.values(STAR_SYSTEMS_CATALOG).forEach((sys) => {
      pushItem({
        id: sys.id,
        name: sys.name,
        nameBn: sys.nameBn,
        category: 'Star System',
        categoryBn:
          sys.systemKind === 'pulsar'
            ? 'পালসার মণ্ডল'
            : sys.systemKind === 'blackhole-binary'
            ? 'ব্ল্যাক হোল বাইনারি'
            : sys.systemKind === 'binary'
            ? 'বাইনারি নক্ষত্র'
            : sys.systemKind === 'supergiant'
            ? 'সুপারজায়ান্ট তারা'
            : 'নক্ষত্রমণ্ডল',
        scaleLevel: ScaleLevel.STAR_SYSTEM,
        color: sys.star.color,
        systemId: sys.id,
      });

      pushItem({
        id: `${sys.id}_star`,
        name: sys.star.name,
        nameBn: sys.star.nameBn,
        category: 'Star',
        categoryBn: 'নক্ষত্র',
        scaleLevel: ScaleLevel.STAR_SYSTEM,
        color: sys.star.color,
        systemId: sys.id,
      });

      if (sys.companionStar) {
        pushItem({
          id: `${sys.id}_companion`,
          name: sys.companionStar.name,
          nameBn: sys.companionStar.nameBn,
          category: 'Companion Star',
          categoryBn: 'সহচর নক্ষত্র',
          scaleLevel: ScaleLevel.STAR_SYSTEM,
          color: sys.companionStar.color,
          systemId: sys.id,
        });
      }

      getSystemBodies(sys).forEach((p) => {
        pushItem({
          id: p.id,
          name: p.name,
          nameBn: p.nameBn,
          category: p.isDwarf ? 'Dwarf Planet' : 'Planet',
          categoryBn: p.isDwarf ? 'বামন গ্রহ' : 'গ্রহ',
          scaleLevel: ScaleLevel.PLANET,
          color: p.color,
          systemId: sys.id,
          planetId: p.id,
        });

        (PLANET_MOONS[p.id] ?? []).forEach((m) => {
          pushItem({
            id: `moon_${m.id}`,
            name: `${m.name} (Moon of ${p.name})`,
            nameBn: `${m.nameBn} (${p.shortNameBn}-এর উপগ্রহ)`,
            category: 'Moon',
            categoryBn: 'উপগ্রহ',
            scaleLevel: ScaleLevel.PLANET,
            color: m.color || '#cbd5e1',
            systemId: sys.id,
            planetId: p.id,
          });
        });
      });

      (sys.probes ?? []).forEach((probe) => {
        pushItem({
          id: probe.id,
          name: probe.name,
          nameBn: probe.nameBn,
          category: 'Spacecraft Probe',
          categoryBn: 'মহাকাশযান / দূরবীন',
          scaleLevel: ScaleLevel.STAR_SYSTEM,
          color: probe.color,
          systemId: sys.id,
          probeId: probe.id,
        });
      });
    });

    SOLAR_COMETS.forEach((comet) => {
      pushItem({
        id: comet.id,
        name: comet.name,
        nameBn: comet.nameBn,
        category: 'Comet',
        categoryBn: 'ধূমকেতু',
        scaleLevel: ScaleLevel.STAR_SYSTEM,
        color: comet.color,
        systemId: 'solar',
        probeId: 'solar_comet',
      });
    });

    SOLAR_BELTS_CATALOG.forEach((belt) => {
      pushItem({
        id: belt.id,
        name: belt.name,
        nameBn: belt.nameBn,
        category: 'Cosmic Belt',
        categoryBn: 'কক্ষপথ বলয়',
        scaleLevel: ScaleLevel.STAR_SYSTEM,
        color: belt.color,
        systemId: 'solar',
        probeId: belt.id,
      });
    });
  }

  public static getAll(): SearchItem[] {
    return this.items;
  }

  public static search(query: string): SearchItem[] {
    const q = query.toLowerCase().trim();
    if (!q) {
      const showcaseIds = [
        'sloan_great_wall',
        'jades_gs_z14',
        'laniakea',
        'm87',
        'orion_nebula',
        'earth',
        'pluto',
        'voyager_1',
        'crab_pulsar',
        'cancri55_e',
      ];
      const featured = showcaseIds
        .map((id) => this.items.find((it) => it.id === id))
        .filter((it): it is SearchItem => Boolean(it));
      return featured.length > 0 ? featured : this.items.slice(0, 10);
    }
    return this.items
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.nameBn.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.categoryBn.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }
}
