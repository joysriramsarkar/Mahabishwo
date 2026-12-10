/**
 * Right Info Panel — rich scientific telemetry, descriptions,
 * categorized exploration tabs, clickable child objects and NASA/ESA references.
 */
import {
  AppState,
  CollisionPreset,
  GalaxyData,
  GalaxyLandmark,
  ObservableStructureData,
  ProbeData,
  ScaleLevel,
  StarSystemData,
  StatItem,
  SuperclusterData,
} from '../core/types';
import { CameraController } from '../core/CameraController';
import { SceneManager } from '../core/SceneManager';
import {
  SUPERCLUSTERS,
  OBSERVABLE_STRUCTURES,
  GALAXY_CLUSTERS,
  GALAXIES,
  STAR_SYSTEMS_CATALOG,
  PLANET_MOONS,
  MoonData,
  SEMI_MAJOR_AU,
  STAR_MASS_SOLAR,
  AU_KM,
  SOLAR_COMETS,
  SOLAR_BELTS_CATALOG,
  getSystemBodies,
} from '../data/cosmicData';
import { toBn } from '../utils/math';
import { eventBus } from '../core/EventBus';
import { computeVisVivaSpeedKms } from '../physics/orbitalMechanics';
import { evaluateMilkyWayRotation, computeMilkyWayRotationCurve } from '../physics/galacticDynamics';
import { getDefaultMilkyWayFit } from '../physics/massModelFit';
import { GAIA_DR3_ROTATION_CURVE } from '../data/rotationCurveObservations';
import { transformEquatorialCoordinates } from '../physics/coordinates';
import {
  MILKY_WAY_NINE_LAYERS,
  MILKY_WAY_MEASUREMENT_COMPARISONS,
  MILKY_WAY_TAXONOMY_DISTINCTIONS,
  MILKY_WAY_BENGALI_STARS,
  MILKY_WAY_CONSTELLATIONS_SUMMARY,
  MILKY_WAY_INVENTORY_COUNTS,
  MILKY_WAY_NEARBY_20LY_CENSUS,
  MILKY_WAY_EXOPLANET_ARCHIVE,
  MILKY_WAY_OUTSIDE_OBJECTS,
  MILKY_WAY_UNCERTAINTIES_BN,
  type MilkyWayLayerId,
} from '../data/milkyWayCatalog';

type L0EvidenceKind = 'OBS' | 'REC' | 'SIM' | 'VIS' | 'MODEL';

interface ProvenanceSpec {
  evidence: L0EvidenceKind;
  evidenceLabel: string;
  uncertaintyNote: string;
  sourceName: string;
  sourceUrl: string;
}

function renderProvenanceFooter(spec: ProvenanceSpec): string {
  const badgeStyle =
    spec.evidence === 'OBS'
      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
      : spec.evidence === 'REC'
      ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40'
      : spec.evidence === 'SIM'
      ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
      : spec.evidence === 'VIS'
      ? 'bg-purple-500/20 text-purple-200 border-purple-400/40'
      : 'bg-amber-500/20 text-amber-200 border-amber-400/40';

  return `
    <div class="mt-4 pt-2.5 border-t border-white/10 space-y-1.5 text-[11px]">
      <div class="flex items-center justify-between gap-2">
        <span data-evidence="${spec.evidence}" class="px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold ${badgeStyle}">${spec.evidence} • ${spec.evidenceLabel}</span>
        <a href="${spec.sourceUrl}" target="_blank" rel="noopener noreferrer"
          class="text-sky-300 hover:text-sky-200 underline underline-offset-2 truncate max-w-[175px]">
          ${spec.sourceName} ↗
        </a>
      </div>
      <p class="text-[10px] text-slate-400 leading-snug">${spec.uncertaintyNote}</p>
    </div>
  `;
}

function formatBlackHoleMassBn(g: GalaxyData): string {
  if (!g.hasBlackHole) return 'নেই / অজানা';
  if (g.id === 'milkyway') return 'স্যাজিটেরিয়াস এ* (~৪১.৫ লক্ষ M☉)';
  if (g.id === 'andromeda') return 'M31-P3 (~১৪ কোটি M☉)';
  if (g.id === 'm87') return 'M87* (~৬৫০ কোটি M☉)';
  if (g.blackHoleMassSolar && g.blackHoleMassSolar >= 1e9) {
    return `~${toBn((g.blackHoleMassSolar / 1e9).toFixed(1))} বিলিয়ন M☉`;
  }
  if (g.blackHoleMassSolar && g.blackHoleMassSolar >= 1e6) {
    return `~${toBn((g.blackHoleMassSolar / 1e6).toFixed(1))} মিলিয়ন M☉`;
  }
  return 'উপস্থিত';
}

function galaxyTypeLabel(t: GalaxyData['type']): string {
  switch (t) {
    case 'barred-spiral':
      return 'Barred Spiral';
    case 'spiral':
      return 'Spiral Galaxy';
    case 'elliptical':
      return 'Giant Elliptical';
    case 'starburst':
      return 'Starburst Galaxy';
    case 'lenticular':
      return 'Lenticular Galaxy';
    case 'irregular':
      return 'Irregular Galaxy';
    default:
      return 'Dwarf Galaxy';
  }
}

export class InfoPanel {
  private container: HTMLElement;
  private state: AppState;
  private cameraCtrl: CameraController;
  private sceneManager: SceneManager;

  private obsTab: 'all' | 'walls' | 'complexes' | 'voids' = 'all';
  private clusterTab: 'all' | 'local' | 'nearby' | 'groups' = 'all';
  private galaxyTab: 'landmarks' | 'nebulae' | 'structure' | 'atlas' | 'galaxies' = 'landmarks';
  private mwAtlasView: 'layers' | 'measurements' | 'taxonomy' | 'census' = 'layers';
  private mwSelectedLayerId: MilkyWayLayerId = 'galaxy';
  private systemTab: 'planets' | 'dwarfs' | 'probes' | 'systems' = 'planets';

  constructor(state: AppState, cameraCtrl: CameraController, sceneManager: SceneManager) {
    this.container = document.getElementById('info-panel')!;
    this.state = state;
    this.cameraCtrl = cameraCtrl;
    this.sceneManager = sceneManager;
    this.update();
  }

  private closePanel(): void {
    this.state.showInfo = false;
    this.container.classList.add('hidden');
    document.body.classList.remove('info-open');
    document.getElementById('btn-toggle-info')?.setAttribute('aria-expanded', 'false');
  }

  public update(): void {
    if (this.state.collisionMode) {
      this.renderCollisionDetail();
      return;
    }

    const activeSupercluster = this.state.activeSuperclusterId
      ? SUPERCLUSTERS.find((sc) => sc.id === this.state.activeSuperclusterId)
      : undefined;
    if (activeSupercluster && this.state.currentScale <= ScaleLevel.COSMIC_WEB) {
      this.renderSuperclusterDetail(activeSupercluster);
      return;
    }

    const activeObservable = this.state.activeObservableStructureId
      ? OBSERVABLE_STRUCTURES.find((obs) => obs.id === this.state.activeObservableStructureId)
      : undefined;
    if (activeObservable && this.state.currentScale === ScaleLevel.OBSERVABLE_UNIVERSE) {
      this.renderObservableStructureDetail(activeObservable);
      return;
    }

    const activeLocalGal = this.state.activeLocalGalaxyId
      ? GALAXIES.find((g) => g.id === this.state.activeLocalGalaxyId)
      : undefined;
    if (activeLocalGal && this.state.currentScale === ScaleLevel.GALAXY_CLUSTER) {
      this.renderLocalGalaxyDetail(activeLocalGal);
      return;
    }

    const activeGalForLm = GALAXIES.find((g) => g.id === (this.state.activeGalaxyId || 'milkyway'));
    const activeLandmark =
      this.state.activeGalaxyLandmarkId && activeGalForLm
        ? activeGalForLm.landmarks?.find((lm) => lm.id === this.state.activeGalaxyLandmarkId)
        : undefined;
    if (activeLandmark && activeGalForLm && this.state.currentScale === ScaleLevel.GALAXY) {
      this.renderGalaxyLandmarkDetail(activeGalForLm, activeLandmark);
      return;
    }

    const activeSys = STAR_SYSTEMS_CATALOG[this.state.activeSystemId || 'solar'] || STAR_SYSTEMS_CATALOG.solar;
    if (this.state.activeStarSystemFeatureId && this.state.currentScale === ScaleLevel.STAR_SYSTEM) {
      this.renderStarSystemFeatureDetail(activeSys, this.state.activeStarSystemFeatureId);
      return;
    }

    let title = '';
    let subtitle = '';
    let desc = '';
    let accent = '#38bdf8';
    let stats: StatItem[] = [];
    let listTitle = '';
    let listItems: Array<{ label: string; sub?: string; color: string; onClick: () => void }> = [];
    let filterTabs: Array<{ id: string; label: string; active: boolean; onSelect: () => void }> = [];
    let godsEye: { host: string; planetId: string; color: string } | null = null;
    let extraTopHtml = '';
    let extraBottomHtml = '';
    let badgePill = '';
    let moonList: MoonData[] = [];
    let telemetryPlanet: { systemId: string; planetId: string } | null = null;
    let sourceName = 'NASA Astrophysics';
    let sourceUrl = 'https://science.nasa.gov/universe/';
    let evidence: L0EvidenceKind = 'REC';
    let evidenceLabel = 'পুনর্গঠিত ক্যাটালগ';
    let uncertaintyNote = 'দৃশ্যমানতা ও একটানা জুমের জন্য লগারিদমিক স্কেল; প্রকৃত মান প্যানেল ও COSMOS ল্যাবে (±σ সহ) প্রদর্শিত।';

    switch (this.state.currentScale) {
      case ScaleLevel.OBSERVABLE_UNIVERSE: {
        title = 'সম্পূর্ণ পর্যবেক্ষণযোগ্য মহাবিশ্ব';
        subtitle = `Observable Universe • 93 Gly • ${OBSERVABLE_STRUCTURES.length} Landmarks`;
        desc =
          '৯৩ বিলিয়ন আলোকবর্ষ ব্যাসের পূর্ণ মহাজাগতিক গোলক: কেন্দ্রে আমাদের ক্ষুদ্র স্থানীয় সুপারক্লাস্টার (ল্যানিয়াকিয়া), চারপাশে CfA2/স্লোয়ান/বস/হারকিউলিস গ্রেট ওয়াল, কোয়াসার গ্রুপ, বুলেট ও এল গর্দো ক্লাস্টার, আদি JADES-GS-z14-0 ও ৪৬.৫ Gly দূরের প্ল্যাঙ্ক CMB দিগন্ত।';
        stats = [
          { label: 'পূর্ণ ব্যাস', value: '~৯৩ বিলিয়ন আলোকবর্ষ' },
          { label: 'কসমিক বয়স', value: '১৩.৮ বিলিয়ন বছর' },
          { label: 'বৃহৎ মহাকাঠামো', value: `${toBn(OBSERVABLE_STRUCTURES.length)}টি তালিকাভুক্ত` },
          { label: 'ডার্ক এনার্জি / ম্যাটার', value: '~৬৮.৫% / ~২৬.৫%' },
        ];
        extraTopHtml = `
          <div class="mt-3 rounded-xl border border-sky-400/25 bg-sky-500/10 p-2.5 space-y-2 text-[11px]">
            <div class="flex items-center justify-between text-[10px]">
              <span class="font-semibold text-sky-200">আকার তুলনা: স্থানীয় বনাম পূর্ণ মহাবিশ্ব</span>
              <span class="font-mono text-amber-200">০.৫৬% ব্যাস</span>
            </div>
            <div class="h-2 w-full rounded-full bg-slate-900/90 overflow-hidden border border-white/10">
              <div class="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300" style="width: 4%"></div>
            </div>
            <p class="text-[10px] text-slate-300 leading-snug">
              কেন্দ্রের নীল বিন্দুই ল্যানিয়াকিয়া ও শ্যাপলি সুপারক্লাস্টার (~০.৬৫ Gly)। বাকি ~৯৯% জুড়ে গ্রেট ওয়াল, কোয়াসার জোট, সুপারভয়েড ও কসমিক ডন।
            </p>
            <div class="grid grid-cols-1 gap-1.5 pt-1">
              <button type="button" id="btn-dive-local-web"
                class="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-sky-500/25 border border-sky-400/45 text-sky-50 hover:bg-sky-500/40 transition">
                🕸️ স্থানীয় সুপারক্লাস্টারসমূহে জুম করুন (১২ সুপারক্লাস্টার)
              </button>
              <a href="/cosmos/"
                class="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold text-center bg-emerald-500/20 border border-emerald-400/45 text-emerald-100 hover:bg-emerald-500/35 transition">
                🔬 COSMOS · দিগন্ত (১৪.২ Gpc বৈজ্ঞানিক ল্যাব) ↗
              </a>
            </div>
          </div>
        `;
        filterTabs = [
          {
            id: 'all',
            label: `সব (${toBn(OBSERVABLE_STRUCTURES.length)})`,
            active: this.obsTab === 'all',
            onSelect: () => {
              this.obsTab = 'all';
              this.update();
            },
          },
          {
            id: 'walls',
            label: 'প্রাচীর ও LQG',
            active: this.obsTab === 'walls',
            onSelect: () => {
              this.obsTab = 'walls';
              this.update();
            },
          },
          {
            id: 'complexes',
            label: 'সুপারক্লাস্টার',
            active: this.obsTab === 'complexes',
            onSelect: () => {
              this.obsTab = 'complexes';
              this.update();
            },
          },
          {
            id: 'voids',
            label: 'ভয়েড ও দিগন্ত',
            active: this.obsTab === 'voids',
            onSelect: () => {
              this.obsTab = 'voids';
              this.update();
            },
          },
        ];
        const filteredObs = OBSERVABLE_STRUCTURES.filter((obs) => {
          if (this.obsTab === 'walls') return obs.kind === 'great-wall' || obs.kind === 'lqg';
          if (this.obsTab === 'complexes') {
            return obs.kind === 'local-complex' || obs.kind === 'supercluster-complex' || obs.kind === 'cluster';
          }
          if (this.obsTab === 'voids') return obs.kind === 'void' || obs.kind === 'horizon';
          return true;
        });
        listTitle = 'দৃশ্যমান মহাবিশ্বের বৃহৎ কাঠামো ও দিগন্ত';
        listItems = filteredObs.map((obs) => ({
          label: obs.nameBn,
          sub: obs.redshiftLabel,
          color: obs.color,
          onClick: () => this.sceneManager.focusObservableStructure(obs.id),
        }));
        sourceName = 'ESA Planck PR4 / SDSS / JWST';
        sourceUrl = 'https://www.esa.int/Science_Exploration/Space_Science/Planck';
        evidence = 'OBS';
        evidenceLabel = 'Planck PR4 + জরিপ ক্যাটালগ';
        uncertaintyNote = 'ভলিউমের অভ্যন্তরীণ কসমিক ওয়েব লগারিদমিক দূরত্ব স্কেলে (১৪.২৫ Gpc দিগন্ত) প্রদর্শিত; H₀-নির্ভর দূরত্বে ±৭% টেনশন বিদ্যমান।';
        break;
      }

      case ScaleLevel.COSMIC_WEB:
        title = 'কসমিক ওয়েব ও সুপারক্লাস্টার';
        subtitle = `Large-Scale Structure • ${SUPERCLUSTERS.length} Superclusters & Voids`;
        desc =
          'মহাকর্ষীয় টানে লক্ষ লক্ষ ছায়াপথ মাকড়সার জালের মতো বিশাল ফিলামেন্টে সজ্জিত—কেন্দ্রে ল্যানিয়াকিয়া ও শ্যাপলি, এবং চারপাশে সরস্বতী, ভেলা, হারকিউলিস, স্কাল্পটর, পাইসিস-সিটাস ও বুটিস মহাশূন্যতা।';
        stats = [
          { label: 'ল্যানিয়াকিয়া ব্যাস', value: '~৫২ কোটি আলোকবর্ষ' },
          { label: 'সুপারক্লাস্টার', value: `${toBn(SUPERCLUSTERS.length)}টি (সদস্যসহ)` },
          { label: 'মহাশূন্যতা', value: 'বুটিস ও লোকাল ভয়েড' },
          { label: 'প্রবাহ কেন্দ্র', value: 'গ্রেট অ্যাট্রাক্টর → শ্যাপলি' },
        ];
        listTitle = 'সুপারক্লাস্টারে ফোকাস করুন';
        listItems = SUPERCLUSTERS.map((sc) => ({
          label: sc.nameBn,
          sub: sc.id.includes('void') ? 'মহাশূন্যতা' : `${toBn(sc.members.length)} ক্লাস্টার`,
          color: sc.color,
          onClick: () => this.sceneManager.focusSupercluster(sc.id),
        }));
        sourceName = 'Cosmicflows-4 / SDSS';
        sourceUrl = 'https://edd.ifa.hawaii.edu/';
        evidence = 'REC';
        evidenceLabel = 'পুনর্গঠিত বেগক্ষেত্র + VIS জ্যামিতি';
        uncertaintyNote = 'সুপারক্লাস্টারের সীমানা প্রবাহ-নির্ভর (watershed/density); কণা ও গ্লো VIS (দৃশ্যায়ন-মাত্র) ট্যাগযুক্ত। দূরত্ব অনিশ্চয়তা সাধারণত ±৮–১৫%।';
        break;

      case ScaleLevel.GALAXY_CLUSTER: {
        title = 'লোকাল গ্রুপ ও নিকটবর্তী ছায়াপথ';
        subtitle = `Local Group & Nearby Galaxies • ${GALAXIES.length} Galaxies`;
        desc =
          'আমাদের লোকাল গ্রুপ (৮০+ ছায়াপথ) এবং নিকটবর্তী M81/M82, সেন্টরাস এ, স্কাল্পটর, হোয়ার্লপুল (M51), পিনহুইল (M101), সমব্রেরো (M104) ও ভার্গো ক্লাস্টারের দৈত্যাকার M87 পর্যন্ত বিস্তৃত ছায়াপথ জগৎ।';
        stats = [
          { label: 'ছায়াপথ', value: `${toBn(GALAXIES.length)}টি বিশেষায়িত` },
          { label: 'ছায়াপথ গোষ্ঠী', value: `${toBn(GALAXY_CLUSTERS.length)}টি গোষ্ঠী` },
          { label: 'নিকটতম দৈত্য', value: 'অ্যান্ড্রোমিডা (M31)' },
          { label: 'ভার্গো কেন্দ্র', value: 'M87 (৬.৫B M☉ BH)' },
        ];
        sourceName = 'McConnachie / Gaia DR3 / NED';
        sourceUrl = 'https://www.cosmos.esa.int/web/gaia';
        evidence = 'OBS';
        evidenceLabel = 'অবজারভেশন ক্যাটালগ';
        uncertaintyNote = 'M31 দূরত্ব ২.৫৩৭ ± ০.০৮ Mly; বাইরের ছায়াপথগুলোর দূরত্ব দৃশ্যমানতার জন্য সংকুচিত স্কেলে স্থাপিত।';

        filterTabs = [
          {
            id: 'all',
            label: `সব (${toBn(GALAXIES.length)})`,
            active: this.clusterTab === 'all',
            onSelect: () => {
              this.clusterTab = 'all';
              this.update();
            },
          },
          {
            id: 'local',
            label: 'লোকাল গ্রুপ',
            active: this.clusterTab === 'local',
            onSelect: () => {
              this.clusterTab = 'local';
              this.update();
            },
          },
          {
            id: 'nearby',
            label: 'নিকটবর্তী (M87/M51)',
            active: this.clusterTab === 'nearby',
            onSelect: () => {
              this.clusterTab = 'nearby';
              this.update();
            },
          },
          {
            id: 'groups',
            label: `গোষ্ঠী (${toBn(GALAXY_CLUSTERS.length)})`,
            active: this.clusterTab === 'groups',
            onSelect: () => {
              this.clusterTab = 'groups';
              this.update();
            },
          },
        ];

        listTitle = this.clusterTab === 'groups' ? 'ছায়াপথ গোষ্ঠী ও ক্লাস্টার' : 'ছায়াপথে প্রবেশ ও সংঘর্ষ';
        if (this.clusterTab === 'groups') {
          listItems = GALAXY_CLUSTERS.map((gc) => ({
            label: gc.nameBn,
            sub: gc.distanceMly ? `${toBn(gc.distanceMly)} Mly` : 'লোকাল',
            color: gc.color,
            onClick: () => {
              this.sceneManager.transitionToScale(ScaleLevel.GALAXY_CLUSTER, { clusterId: gc.id });
              this.cameraCtrl.animateTo(0.55, 0.96, 155, gc.position);
            },
          }));
        } else {
          const filteredGals = GALAXIES.filter((g) => {
            if (this.clusterTab === 'local') return !g.groupId || g.groupId === 'local_group';
            if (this.clusterTab === 'nearby') return g.groupId && g.groupId !== 'local_group';
            return true;
          });
          listItems = [
            {
              label: '💥 আকাশগঙ্গা–অ্যান্ড্রোমিডা সংঘর্ষ (ONNX AI)',
              sub: 'সিমুলেশন',
              color: '#e879f9',
              onClick: () => this.sceneManager.enterCollisionMode(),
            },
            ...filteredGals.map((g) => ({
              label: g.nameBn,
              sub: g.distanceMly !== undefined ? (g.distanceMly === 0 ? 'নিজ ছায়াপথ' : `${toBn(g.distanceMly)} Mly`) : `${toBn(g.diameterKly)} kly`,
              color: g.color,
              onClick: () => {
                this.sceneManager.transitionToScale(ScaleLevel.GALAXY, { galaxyId: g.id });
                this.cameraCtrl.goToScale(ScaleLevel.GALAXY);
              },
            })),
          ];
        }
        break;
      }

      case ScaleLevel.GALAXY: {
        const mw = GALAXIES.find((g) => g.id === (this.state.activeGalaxyId || 'milkyway')) || GALAXIES[0];
        const landmarks = mw.landmarks ?? [];
        title = mw.nameBn;
        subtitle = `${mw.name} • ${galaxyTypeLabel(mw.type)}`;
        desc = `${mw.descriptionBn} সর্পিল বাহু ও ধূলিস্তরের পাশাপাশি এখানে রয়েছে জীবন্ত নীহারিকা, সুপারনোভা বিস্ফোরণ ও কেন্দ্রীয় কোর।`;
        accent = mw.color;
        sourceName = mw.sourceName || 'ESA Gaia DR3 / NASA';
        sourceUrl = mw.sourceUrl || 'https://www.cosmos.esa.int/web/gaia';
        evidence = 'OBS';
        evidenceLabel = 'গ্যালাক্সি ক্যাটালগ + VIS সর্পিল';
        uncertaintyNote = 'কেন্দ্রীয় ব্ল্যাক হোল ভর, ব্যাস ও রোটেশন মডেল ক্যাটালগ-ভিত্তিক (±১০–১৫%); সর্পিল কণা ও ভলিউমেট্রিক ডাস্ট VIS (দৃশ্যায়ন) স্তর।';
        const mwExtraStats: StatItem[] = [];
        if (mw.id === 'milkyway') {
          const rotSun = evaluateMilkyWayRotation(8.178);
          const sgrCoords = transformEquatorialCoordinates({
            raDeg: 266.41683,
            decDeg: -29.00781,
            distanceMpc: 0.008178,
          });
          mwExtraStats.push(
            {
              label: 'সৌর রোটেশন (R₀=৮.১৮ kpc)',
              value: `${toBn(rotSun.vTotalKmS.toFixed(1))} কিমি/সে (ডিস্ক ${toBn(rotSun.vDiskKmS.toFixed(0))} · হ্যালো ${toBn(rotSun.vHaloKmS.toFixed(0))})`,
            },
            {
              label: 'Sgr A* স্থানাঙ্ক (l, b)',
              value: `${toBn(sgrCoords.galactic.lDeg.toFixed(2))}°, ${toBn(sgrCoords.galactic.bDeg.toFixed(2))}°`,
            }
          );
        }
        stats = [
          { label: 'ব্যাস', value: `${toBn(mw.diameterKly)},০০০ আলোকবর্ষ` },
          { label: 'নক্ষত্র সংখ্যা', value: `${toBn(mw.starCountBillions)} বিলিয়ন+` },
          { label: 'কেন্দ্রীয় ব্ল্যাক হোল', value: formatBlackHoleMassBn(mw) },
          {
            label: mw.distanceMly ? 'পৃথিবী থেকে দূরত্ব' : 'বয়স',
            value: mw.distanceMly ? `${toBn(mw.distanceMly)} Mly` : `${toBn(mw.ageBillionYears)} বিলিয়ন বছর`,
          },
          ...mwExtraStats,
        ];

        if (landmarks.length === 0 && this.galaxyTab !== 'galaxies') {
          this.galaxyTab = 'galaxies';
        }

        const nebulaeLandmarks = landmarks.filter(
          (l) => l.category === 'nebula' || l.category === 'pulsar' || l.category === 'bubble'
        );
        const structureLandmarks = landmarks.filter(
          (l) => l.category === 'arm' || l.category === 'cluster' || l.category === 'blackhole'
        );

        if (mw.id === 'milkyway') {
          const curve = computeMilkyWayRotationCurve([0.5, 1, 2, 4, 6, 8.178, 12, 16, 20, 25, 30]);
          const mwFit = getDefaultMilkyWayFit();
          const w = 290;
          const h = 92;
          const padL = 26;
          const padR = 8;
          const padT = 8;
          const padB = 18;
          const plotW = w - padL - padR;
          const plotH = h - padT - padB;
          const xFor = (r: number) => padL + (r / 30) * plotW;
          const yFor = (v: number) => padT + plotH - Math.min(1, v / 260) * plotH;
          const poly = (vals: (p: (typeof curve)[number]) => number) =>
            curve.map((pt) => `${xFor(pt.radiusKpc).toFixed(1)},${yFor(vals(pt)).toFixed(1)}`).join(' ');
          const sunX = xFor(8.178).toFixed(1);
          const sunPt = curve.find((p) => Math.abs(p.radiusKpc - 8.178) < 0.05)!;
          const sunY = yFor(sunPt.vTotalKmS).toFixed(1);
          const obsCircles = GAIA_DR3_ROTATION_CURVE.map(
            (obs) => `<circle cx="${xFor(obs.radiusKpc).toFixed(1)}" cy="${yFor(obs.velocityKmS).toFixed(1)}" r="2.2" fill="#f8fafc" stroke="#0f172a" stroke-width="0.7"/>`,
          ).join('');
          extraTopHtml = `
            <div class="mt-3 p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
              <div class="flex items-center justify-between text-[10px] mb-1">
                <span class="font-semibold text-sky-200">আকাশগঙ্গা ভর-মডেল ও রোটেশন কার্ভ v<sub>c</sub>(r)</span>
                <span class="font-mono text-amber-300">R₀=৮.১৮ kpc · ${toBn(sunPt.vTotalKmS.toFixed(0))} km/s</span>
              </div>
              <svg viewBox="0 0 ${w} ${h}" class="w-full h-auto overflow-visible" aria-label="Milky Way Rotation Curve">
                <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="rgba(148,163,184,0.35)" stroke-width="1"/>
                <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="rgba(148,163,184,0.35)" stroke-width="1"/>
                <line x1="${sunX}" y1="${padT}" x2="${sunX}" y2="${padT + plotH}" stroke="rgba(253,224,71,0.4)" stroke-dasharray="2 2" stroke-width="1"/>
                <polyline fill="none" stroke="#c084fc" stroke-width="1.4" stroke-dasharray="3 2" points="${poly((p) => p.vHaloKmS)}"/>
                <polyline fill="none" stroke="#38bdf8" stroke-width="1.3" points="${poly((p) => p.vDiskKmS)}"/>
                <polyline fill="none" stroke="#fb923c" stroke-width="1.2" points="${poly((p) => p.vBulgeKmS)}"/>
                <polyline fill="none" stroke="#fde047" stroke-width="2" points="${poly((p) => p.vTotalKmS)}"/>
                ${obsCircles}
                <circle cx="${sunX}" cy="${sunY}" r="3" fill="#fde047"/>
                <text x="${padL}" y="${h - 4}" fill="#94a3b8" font-size="8">০ kpc</text>
                <text x="${sunX}" y="${h - 4}" fill="#fde047" font-size="8" text-anchor="middle">সূর্য</text>
                <text x="${w - padR}" y="${h - 4}" fill="#94a3b8" font-size="8" text-anchor="end">৩০ kpc</text>
              </svg>
              <div class="mt-1 flex flex-wrap gap-2.5 text-[9.5px] text-slate-300">
                <span><span class="inline-block w-2 h-0.5 bg-yellow-300 align-middle mr-1"></span>মোট</span>
                <span><span class="inline-block w-2 h-0.5 bg-purple-400 align-middle mr-1"></span>NFW হ্যালো</span>
                <span><span class="inline-block w-2 h-0.5 bg-sky-400 align-middle mr-1"></span>ডিস্ক</span>
                <span><span class="inline-block w-2 h-0.5 bg-orange-400 align-middle mr-1"></span>বাল্জ</span>
                <span><span class="inline-block w-2 h-2 rounded-full bg-slate-100 align-middle mr-1"></span>Gaia DR3 bin</span>
              </div>
              <div class="mt-1 text-[9.5px] text-slate-400">
                ফিট: χ² ${toBn(mwFit.defaultDataChi2.toFixed(1))} → ${toBn(mwFit.dataChi2.toFixed(1))} (dof ${toBn(String(mwFit.degreesOfFreedom))}) · হ্যালো ${(mwFit.params.haloVirialMassSolar / 1e12).toFixed(2)}×10¹² M☉
              </div>
            </div>
          `;
        }

        filterTabs = [
          ...(landmarks.length > 0
            ? [
                {
                  id: 'landmarks',
                  label: `সব (${toBn(landmarks.length)})`,
                  active: this.galaxyTab === 'landmarks',
                  onSelect: () => {
                    this.galaxyTab = 'landmarks';
                    this.update();
                  },
                },
              ]
            : []),
          ...(nebulaeLandmarks.length > 0
            ? [
                {
                  id: 'nebulae',
                  label: `নীহারিকা (${toBn(nebulaeLandmarks.length)})`,
                  active: this.galaxyTab === 'nebulae',
                  onSelect: () => {
                    this.galaxyTab = 'nebulae';
                    this.update();
                  },
                },
              ]
            : []),
          ...(structureLandmarks.length > 0
            ? [
                {
                  id: 'structure',
                  label: `বাহু ও হ্যালো (${toBn(structureLandmarks.length)})`,
                  active: this.galaxyTab === 'structure',
                  onSelect: () => {
                    this.galaxyTab = 'structure';
                    this.update();
                  },
                },
              ]
            : []),
          ...(mw.id === 'milkyway'
            ? [
                {
                  id: 'atlas',
                  label: '৯-স্তর ও তথ্যকোষ',
                  active: this.galaxyTab === 'atlas',
                  onSelect: () => {
                    this.galaxyTab = 'atlas';
                    this.update();
                  },
                },
              ]
            : []),
          {
            id: 'galaxies',
            label: 'অন্য ছায়াপথ ও মণ্ডল',
            active: this.galaxyTab === 'galaxies',
            onSelect: () => {
              this.galaxyTab = 'galaxies';
              this.update();
            },
          },
        ];

        if (this.galaxyTab === 'atlas' && mw.id === 'milkyway') {
          listTitle = 'আকাশগঙ্গা ৯-স্তর ডিজিটাল মডেল ও বিশ্বকোষ';
          listItems = [];
          extraBottomHtml = this.renderMilkyWayAtlasHtml();
        } else if (this.galaxyTab === 'galaxies') {
          listTitle = 'ছায়াপথ ও নক্ষত্রমণ্ডল নেভিগেশন';
          listItems = [
            {
              label: '☀️ আমাদের সৌরজগৎ (প্রবেশ করুন)',
              sub: 'সৌর মণ্ডল',
              color: '#fde047',
              onClick: () => {
                this.sceneManager.transitionToScale(ScaleLevel.STAR_SYSTEM, { systemId: 'solar' });
                this.cameraCtrl.animateTo(0.85, 1.02, 46, [0, 0, 0]);
              },
            },
            {
              label: '💫 ক্র্যাব পালসার মণ্ডল',
              sub: 'নিউট্রন তারা',
              color: '#38bdf8',
              onClick: () => {
                this.sceneManager.transitionToScale(ScaleLevel.STAR_SYSTEM, { systemId: 'crab_pulsar' });
                const sys = STAR_SYSTEMS_CATALOG.crab_pulsar;
                this.cameraCtrl.animateTo(sys.defaultCamera.theta, sys.defaultCamera.phi, sys.defaultCamera.radius, [0, 0, 0]);
              },
            },
            {
              label: '🕳️ সিগনাস X-1 ব্ল্যাক হোল বাইনারি',
              sub: 'X-ray বাইনারি',
              color: '#a855f7',
              onClick: () => {
                this.sceneManager.transitionToScale(ScaleLevel.STAR_SYSTEM, { systemId: 'cygnus_x1' });
                const sys = STAR_SYSTEMS_CATALOG.cygnus_x1;
                this.cameraCtrl.animateTo(sys.defaultCamera.theta, sys.defaultCamera.phi, sys.defaultCamera.radius, [0, 0, 0]);
              },
            },
            {
              label: '💥 আকাশগঙ্গা–অ্যান্ড্রোমিডা সংঘর্ষ (AI)',
              sub: 'ONNX ফিজিক্স',
              color: '#e879f9',
              onClick: () => this.sceneManager.enterCollisionMode(),
            },
            ...GALAXIES.filter((g) => g.id !== mw.id).map((g) => ({
              label: g.nameBn,
              sub: g.distanceMly ? `${toBn(g.distanceMly)} Mly` : `${toBn(g.diameterKly)} kly`,
              color: g.color,
              onClick: () => {
                this.sceneManager.transitionToScale(ScaleLevel.GALAXY, { galaxyId: g.id });
                this.cameraCtrl.goToScale(ScaleLevel.GALAXY);
              },
            })),
          ];
        } else {
          const shown =
            this.galaxyTab === 'nebulae'
              ? nebulaeLandmarks
              : this.galaxyTab === 'structure'
              ? structureLandmarks
              : landmarks;
          listTitle = `${mw.nameBn.split(' ')[0]}-এর গুরুত্বপূর্ণ অঞ্চল`;
          listItems = shown.map((lm) => ({
            label: lm.labelBn,
            sub: lm.distanceKly ? `${toBn(lm.distanceKly)} kly` : undefined,
            color: lm.color,
            onClick: () => {
              if (lm.id === 'solar_loc') {
                this.sceneManager.transitionToScale(ScaleLevel.STAR_SYSTEM, { systemId: 'solar' });
                this.cameraCtrl.animateTo(0.85, 1.02, 46, [0, 0, 0]);
              } else {
                this.sceneManager.focusGalaxyLandmark(mw.id, lm.id);
              }
            },
          }));
        }
        break;
      }

      case ScaleLevel.STAR_SYSTEM: {
        const sys = activeSys;
        const dwarfs = sys.dwarfPlanets ?? [];
        const probes = sys.probes ?? [];
        const allSystems = Object.values(STAR_SYSTEMS_CATALOG);
        title = sys.nameBn;
        subtitle = sys.subtitleBn;
        desc = sys.descriptionBn;
        accent = sys.star.color;
        stats = sys.stats;
        sourceName = sys.sourceName;
        sourceUrl = sys.sourceUrl;
        evidence = 'OBS';
        evidenceLabel = 'NASA/JPL & Exoplanet Archive';
        uncertaintyNote = 'ভিজ্যুয়াল কক্ষপথের ব্যাসার্ধ ও বস্তুর আকার দৃশ্যমানতার জন্য সংকুচিত; কক্ষীয় কাল ও Kepler উৎকেন্দ্রিকতা বাস্তব।';

        const featureBadges: string[] = [];
        if (sys.companionStar) featureBadges.push(`সহচর: ${sys.companionStar.nameBn}`);
        if (sys.debrisDisk) featureBadges.push(sys.debrisDisk.labelBn || 'ডেব্রিস ডিস্ক');
        if (sys.asteroidBelt) featureBadges.push(sys.asteroidBelt.labelBn || 'গ্রহাণু বলয়');
        if (sys.kuiperBelt) featureBadges.push(sys.kuiperBelt.labelBn || 'কুইপার বেল্ট');
        if (sys.oortCloud) featureBadges.push(sys.oortCloud.labelBn || 'ওর্ট ক্লাউড');
        if (featureBadges.length > 0) {
          extraTopHtml = `
            <div class="mt-2.5 flex flex-wrap gap-1">
              ${featureBadges
                .map(
                  (b) =>
                    `<span class="px-2 py-0.5 rounded-lg text-[10px] bg-white/5 border border-white/10 text-sky-200">${b}</span>`
                )
                .join('')}
            </div>
          `;
        }

        if (sys.planets.length === 0 && this.systemTab !== 'systems') {
          this.systemTab = 'systems';
        } else if (this.systemTab === 'dwarfs' && dwarfs.length === 0) {
          this.systemTab = sys.planets.length > 0 ? 'planets' : 'systems';
        } else if (this.systemTab === 'probes' && probes.length === 0) {
          this.systemTab = sys.planets.length > 0 ? 'planets' : 'systems';
        }

        filterTabs = [
          ...(sys.planets.length > 0
            ? [
                {
                  id: 'planets',
                  label: `গ্রহ (${toBn(sys.planets.length)})`,
                  active: this.systemTab === 'planets',
                  onSelect: () => {
                    this.systemTab = 'planets';
                    this.update();
                  },
                },
              ]
            : []),
          ...(dwarfs.length > 0
            ? [
                {
                  id: 'dwarfs',
                  label: `বামন (${toBn(dwarfs.length)})`,
                  active: this.systemTab === 'dwarfs',
                  onSelect: () => {
                    this.systemTab = 'dwarfs';
                    this.update();
                  },
                },
              ]
            : []),
          ...(probes.length > 0 || sys.id === 'solar'
            ? [
                {
                  id: 'probes',
                  label: `যান ও বলয় (${toBn(
                    probes.length + (sys.id === 'solar' ? SOLAR_COMETS.length + SOLAR_BELTS_CATALOG.length : 0)
                  )})`,
                  active: this.systemTab === 'probes',
                  onSelect: () => {
                    this.systemTab = 'probes';
                    this.update();
                  },
                },
              ]
            : []),
          {
            id: 'systems',
            label: `মণ্ডল (${toBn(allSystems.length)})`,
            active: this.systemTab === 'systems',
            onSelect: () => {
              this.systemTab = 'systems';
              this.update();
            },
          },
        ];

        if (this.systemTab === 'dwarfs') {
          listTitle = 'বামন গ্রহসমূহ (ক্লিক করে কাছে যান)';
          listItems = dwarfs.map((d) => ({
            label: d.nameBn,
            sub: d.semiMajorAU ? `${toBn(d.semiMajorAU)} AU` : undefined,
            color: d.color,
            onClick: () => this.sceneManager.flyToPlanet(sys.id, d.id),
          }));
        } else if (this.systemTab === 'probes') {
          listTitle = 'মহাকাশযান, ধূমকেতু ও বলয় (ক্লিক করে ফোকাস করুন)';
          listItems = [
            ...probes.map((pr) => ({
              label: pr.nameBn,
              sub: pr.distanceLabel.split(' ')[0],
              color: pr.color,
              onClick: () => this.sceneManager.focusStarSystemFeature(sys.id, pr.id),
            })),
            ...(sys.id === 'solar'
              ? [
                  ...SOLAR_COMETS.map((c) => ({
                    label: c.nameBn,
                    sub: `${toBn(c.orbitPeriodYears)} বছর`,
                    color: c.color,
                    onClick: () => this.sceneManager.focusStarSystemFeature(sys.id, 'solar_comet'),
                  })),
                  ...SOLAR_BELTS_CATALOG.map((b) => ({
                    label: b.nameBn,
                    sub: b.spanLabelBn.split(' ')[0],
                    color: b.color,
                    onClick: () => this.sceneManager.focusStarSystemFeature(sys.id, b.id),
                  })),
                ]
              : []),
          ];
        } else if (this.systemTab === 'systems') {
          listTitle = 'নক্ষত্র ও এক্সোটিক মণ্ডলসমূহ';
          listItems = allSystems.map((s) => ({
            label: s.nameBn,
            sub:
              s.id === sys.id
                ? 'বর্তমান'
                : s.distanceLy !== undefined
                ? s.distanceLy === 0
                  ? '০ ly'
                  : `${toBn(s.distanceLy)} ly`
                : undefined,
            color: s.star.color,
            onClick: () => {
              this.sceneManager.transitionToScale(ScaleLevel.STAR_SYSTEM, { systemId: s.id });
              this.cameraCtrl.animateTo(
                s.defaultCamera.theta,
                s.defaultCamera.phi,
                s.defaultCamera.radius,
                [0, 0, 0]
              );
            },
          }));
        } else {
          listTitle = 'গ্রহসমূহ (ক্লিক করে কাছে যান)';
          listItems = sys.planets.map((p) => ({
            label: p.nameBn,
            sub: SEMI_MAJOR_AU[p.id] ? `${toBn(SEMI_MAJOR_AU[p.id])} AU` : undefined,
            color: p.color,
            onClick: () => this.sceneManager.flyToPlanet(sys.id, p.id),
          }));
        }
        break;
      }

      case ScaleLevel.PLANET:
      case ScaleLevel.SURFACE: {
        const sys = activeSys;
        const bodies = getSystemBodies(sys);
        const p = bodies.find((pl) => pl.id === this.state.activePlanetId) || bodies[0];
        if (!p) {
          title = sys.nameBn;
          subtitle = sys.subtitleBn;
          desc = sys.descriptionBn;
          accent = sys.star.color;
          stats = sys.stats;
          sourceName = sys.sourceName;
          sourceUrl = sys.sourceUrl;
          break;
        }
        title = p.nameBn;
        subtitle = p.subtitleBn;
        desc = p.descriptionBn;
        accent = p.color;
        badgePill = p.isDwarf ? 'বামন গ্রহ • Dwarf Planet' : '';
        stats = p.stats;
        sourceName = p.sourceName;
        sourceUrl = p.sourceUrl;
        evidence = 'OBS';
        evidenceLabel = sys.id === 'solar' ? 'NASA JPL + USGS টেক্সচার' : 'NASA Exoplanet Archive';
        uncertaintyNote =
          sys.id === 'solar'
            ? 'আহ্নিক ঘূর্ণন, অক্ষ-কাত ও উপগ্রহ-পিরিয়ড বাস্তব; উপগ্রহ দূরত্ব গ্রহের পাশে দৃশ্যমান রাখার জন্য সংকুচিত।'
            : 'এক্সোপ্ল্যানেট পৃষ্ঠের টেক্সচার ও বায়ুমণ্ডল প্রসিডিউরাল মডেল; ভর/ব্যাসার্ধ পর্যবেক্ষিত ট্রানজিট ও RV অনিশ্চয়তাযুক্ত।';
        godsEye = { host: sys.id, planetId: p.id, color: p.color };
        moonList = PLANET_MOONS[p.id] ?? [];
        telemetryPlanet = { systemId: sys.id, planetId: p.id };
        listTitle = `${sys.nameBn}-এর অন্যান্য বস্তু (${toBn(bodies.length)})`;
        listItems = bodies.map((pl) => ({
          label: pl.nameBn,
          sub: pl.isDwarf ? 'বামন' : undefined,
          color: pl.color,
          onClick: () => this.sceneManager.flyToPlanet(sys.id, pl.id),
        }));
        break;
      }
    }

    const godsEyeHtml = godsEye
      ? `
        <button type="button" id="btn-gods-eye"
          class="mt-3 w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold
                 bg-gradient-to-r from-emerald-500/30 to-sky-500/30 border border-emerald-400/40 text-emerald-50
                 hover:from-emerald-500/45 hover:to-sky-500/45 transition">
          <span>👁</span><span>গড'স আই ভিউ — সম্পূর্ণ আলোকিত ${badgePill ? 'বামন গ্রহ' : 'গ্রহ'}</span>
        </button>`
      : '';

    const moonsHtml =
      moonList.length > 0
        ? `
        <div class="mt-3 pt-3 border-t border-white/10">
          <div class="text-[11px] font-semibold text-sky-300 mb-2">উপগ্রহসমূহ (${toBn(moonList.length)})</div>
          <div class="space-y-1">
            ${moonList
              .map(
                (m) => `
              <div class="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/5 text-xs text-slate-200">
                <span class="w-2 h-2 rounded-full shrink-0" style="background:${m.color || '#c8c4bc'}; box-shadow:0 0 6px ${m.color || '#c8c4bc'}"></span>
                <span class="truncate">${m.nameBn} <span class="text-slate-500">(${m.name})</span></span>
                <span class="ml-auto text-[10px] text-slate-400 shrink-0">${
                  m.retrograde ? 'পশ্চাৎগামী • ' : ''
                }${toBn(m.periodDays < 10 ? m.periodDays.toFixed(2) : m.periodDays.toFixed(1))} দিন</span>
              </div>`
              )
              .join('')}
          </div>
        </div>`
        : '';

    const statsHtml = stats
      .map(
        (s) => `
        <div class="bg-white/5 border border-white/10 rounded-xl px-2.5 py-2">
          <div class="text-[10px] text-slate-400">${s.label}</div>
          <div class="text-xs font-semibold text-white mt-0.5">${s.value}</div>
        </div>
      `
      )
      .join('');

    const tabsHtml =
      filterTabs.length > 0
        ? `
        <div class="flex flex-wrap gap-1 mb-2">
          ${filterTabs
            .map(
              (tab) => `
            <button type="button" data-tab-id="${tab.id}"
              class="info-tab-btn px-2 py-1 rounded-lg text-[10px] font-medium border transition ${
                tab.active
                  ? 'bg-sky-500/30 border-sky-400/60 text-white'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }">
              ${tab.label}
            </button>`
            )
            .join('')}
        </div>`
        : '';

    const listHtml = listItems
      .map(
        (item, idx) => `
        <button type="button" data-idx="${idx}"
          class="info-list-btn w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/5 text-left text-xs text-slate-200 hover:text-white transition">
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${item.color}; box-shadow:0 0 8px ${item.color}"></span>
          <span class="min-w-0 flex-1 truncate">${item.label}</span>
          ${item.sub ? `<span class="text-[10px] text-slate-400 shrink-0">${item.sub}</span>` : ''}
          <span class="text-slate-500 text-[10px]">›</span>
        </button>
      `
      )
      .join('');

    this.container.innerHTML = `
      <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${accent}; box-shadow:0 0 10px ${accent}"></span>
            <h2 class="text-sm font-bold text-white truncate">${title}</h2>
          </div>
          <p class="text-[11px] text-sky-300/90 mt-0.5 truncate">${subtitle}</p>
          ${badgePill ? `<span class="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] bg-amber-500/20 border border-amber-400/40 text-amber-200">${badgePill}</span>` : ''}
        </div>
        <button id="btn-close-info" type="button" aria-label="তথ্য প্যানেল বন্ধ করুন" class="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded-lg hover:bg-white/10">✕</button>
      </div>

      <p class="mt-3 text-xs text-slate-300 leading-relaxed">${desc}</p>

      ${godsEyeHtml}

      ${extraTopHtml}

      <div class="mt-3 grid grid-cols-2 gap-1.5">${statsHtml}</div>

      ${
        telemetryPlanet
          ? `<div id="live-telemetry"
              class="mt-3 rounded-xl border border-sky-400/25 bg-sky-500/10 px-2.5 py-2 space-y-1 text-[11px] text-slate-200">
              <div class="text-[10px] font-semibold uppercase tracking-wider text-sky-300 mb-0.5">📡 সরাসরি ভৌত টেলিমেট্রি</div>
              <div id="tele-distance" class="flex justify-between"><span class="text-slate-400">নক্ষত্র থেকে দূরত্ব</span><span class="font-semibold text-white">—</span></div>
              <div id="tele-speed" class="flex justify-between"><span class="text-slate-400">কক্ষীয় গতি (vis-viva)</span><span class="font-semibold text-white">—</span></div>
              <div id="tele-clock" class="flex justify-between"><span class="text-slate-400">সিমুলেশন ঘড়ি</span><span class="font-semibold text-white">—</span></div>
            </div>`
          : ''
      }

      ${moonsHtml}

      ${
        listItems.length > 0 || filterTabs.length > 0 || extraBottomHtml
          ? `
        <div class="mt-4 pt-3 border-t border-white/10">
          <div class="text-[11px] font-semibold text-sky-300 mb-2">${listTitle}</div>
          ${tabsHtml}
          ${
            extraBottomHtml
              ? `<div class="space-y-2.5 max-h-72 overflow-y-auto custom-scroll pr-0.5">${extraBottomHtml}</div>`
              : `<div class="space-y-1.5 max-h-52 overflow-y-auto custom-scroll pr-0.5">${listHtml}</div>`
          }
        </div>
      `
          : ''
      }

      ${renderProvenanceFooter({
        evidence,
        evidenceLabel,
        uncertaintyNote,
        sourceName,
        sourceUrl,
      })}
    `;

    this.container.querySelector('#btn-close-info')?.addEventListener('click', () => this.closePanel());

    this.container.querySelector('#btn-gods-eye')?.addEventListener('click', () => {
      if (godsEye) {
        this.sceneManager.flyToGodsEye(godsEye.host, godsEye.planetId);
      }
    });

    this.container.querySelector('#btn-dive-local-web')?.addEventListener('click', () => {
      this.sceneManager.transitionToScale(ScaleLevel.COSMIC_WEB);
      this.cameraCtrl.goToScale(ScaleLevel.COSMIC_WEB);
    });

    this.container.querySelectorAll<HTMLElement>('.info-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.tabId;
        filterTabs.find((t) => t.id === id)?.onSelect();
      });
    });

    this.container.querySelectorAll('.info-list-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const idx = Number((e.currentTarget as HTMLElement).dataset.idx);
        listItems[idx]?.onClick();
      });
    });

    this.bindMilkyWayAtlasEvents();
  }

  // ------------------------------------------------------------------
  // Observable Universe Great Wall / Horizon deep dive
  // ------------------------------------------------------------------
  private renderObservableStructureDetail(obs: ObservableStructureData): void {
    const kindBn =
      obs.kind === 'horizon'
        ? 'মহাজাগতিক দিগন্ত'
        : obs.kind === 'void'
        ? 'বৃহৎ মহাশূন্যতা'
        : obs.kind === 'supercluster-complex'
        ? 'সুপারক্লাস্টার জোট'
        : obs.kind === 'cluster'
        ? 'দূরবর্তী ক্লাস্টার'
        : obs.kind === 'lqg'
        ? 'বৃহৎ কোয়াসার গ্রুপ'
        : 'গ্রেট ওয়াল / প্রাচীর';

    const stats: StatItem[] = [
      { label: 'দূরত্ব (কমোভিং)', value: `~${toBn(obs.distanceGly)} বিলিয়ন আলোকবর্ষ` },
      {
        label: obs.diameterMly ? 'বিস্তৃতি (Mly)' : 'বিস্তৃতি (Gly)',
        value: obs.diameterMly
          ? `~${toBn(obs.diameterMly.toLocaleString('en-IN'))} Mly`
          : `~${toBn(obs.spanGly)} বিলিয়ন আলোকবর্ষ`,
      },
      { label: 'Redshift', value: obs.redshiftLabel },
      { label: 'ধরন', value: kindBn },
    ];
    if (obs.constellationBn) {
      stats.push({ label: 'তারামণ্ডল', value: obs.constellationBn });
    }

    const statsHtml = stats
      .map(
        (s) => `
        <div class="bg-white/5 border border-white/10 rounded-xl px-2.5 py-2">
          <div class="text-[10px] text-slate-400">${s.label}</div>
          <div class="text-xs font-semibold text-white mt-0.5">${s.value}</div>
        </div>`
      )
      .join('');

    const universePct = Math.min(100, (obs.spanGly / 93) * 100);
    const scaleCompareHtml =
      obs.spanGly >= 0.5 && obs.kind !== 'horizon'
        ? `
      <div class="mt-3 p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
        <div class="flex items-center justify-between text-[10px] text-slate-300 mb-1">
          <span>দৃশ্যমান মহাবিশ্ব (৯৩ Gly)-এর তুলনায় বিস্তার</span>
          <span class="font-mono font-semibold text-rose-300">~${toBn(universePct.toFixed(1))}%</span>
        </div>
        <div class="h-1.5 rounded-full bg-slate-800 overflow-hidden">
          <div class="h-full rounded-full" style="width:${Math.max(4, universePct).toFixed(1)}%; background:${obs.color}"></div>
        </div>
        ${obs.coordsNoteBn ? `<div class="text-[10px] text-slate-400 mt-1.5">${obs.coordsNoteBn}</div>` : ''}
      </div>`
        : '';

    const discoveryHtml = obs.discoveryMethodBn
      ? `
      <div class="mt-2.5 p-2.5 rounded-xl bg-sky-500/10 border border-sky-400/20 text-[11px] text-slate-200 leading-snug">
        <span class="font-semibold text-sky-300">আবিষ্কার ও শনাক্তকরণ পদ্ধতি:</span> ${obs.discoveryMethodBn}
      </div>`
      : '';

    const subRegionsHtml =
      obs.subRegions && obs.subRegions.length > 0
        ? `
      <div class="mt-3">
        <div class="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5">প্রধান উপ-অঞ্চল ও ক্লাস্টার শাখা (${toBn(obs.subRegions.length)})</div>
        <div class="space-y-1.5">
          ${obs.subRegions
            .map(
              (sr) => `
            <div class="bg-white/5 border border-white/10 rounded-xl px-2.5 py-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-semibold text-white">${sr.nameBn}</span>
                <span class="text-[10px] font-mono text-amber-300 shrink-0">${sr.redshift}</span>
              </div>
              <p class="text-[10px] text-slate-300 mt-0.5 leading-snug">${sr.detailBn}</p>
            </div>`
            )
            .join('')}
        </div>
      </div>`
        : '';

    const debateHtml = obs.scientificDebateBn
      ? `
      <div class="mt-2.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-[10.5px] text-amber-100/90 leading-snug">
        <span class="font-semibold text-amber-300">বৈজ্ঞানিক বিতর্ক ও সীমা:</span> ${obs.scientificDebateBn}
      </div>`
      : '';

    this.container.innerHTML = `
      <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${obs.color}; box-shadow:0 0 10px ${obs.color}"></span>
            <h2 class="text-sm font-bold text-white truncate">${obs.nameBn}</h2>
          </div>
          <p class="text-[11px] text-sky-300/90 mt-0.5 truncate">${obs.name} • ${obs.redshiftLabel}</p>
        </div>
        <button id="btn-close-info" type="button" aria-label="তথ্য প্যানেল বন্ধ করুন" class="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded-lg hover:bg-white/10">✕</button>
      </div>

      <button id="btn-obs-back" type="button"
        class="mt-2.5 w-full py-1.5 rounded-xl text-[11px] font-medium bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15 hover:text-white transition">
        ← সম্পূর্ণ দৃশ্যমান মহাবিশ্বে ফিরুন
      </button>

      <p class="mt-3 text-xs text-slate-300 leading-relaxed">${obs.descriptionBn}</p>

      ${scaleCompareHtml}

      <div class="mt-3 grid grid-cols-2 gap-1.5">${statsHtml}</div>

      ${discoveryHtml}
      ${subRegionsHtml}
      ${debateHtml}

      <button id="btn-obs-local" type="button"
        class="mt-3 w-full py-1.5 px-2.5 rounded-xl text-[11px] font-semibold bg-sky-500/20 border border-sky-400/40 text-sky-100 hover:bg-sky-500/35 transition">
        🕸️ আমাদের স্থানীয় সুপারক্লাস্টার (ল্যানিয়াকিয়া) দেখুন
      </button>

      ${renderProvenanceFooter({
        evidence: obs.evidence,
        evidenceLabel: obs.evidence === 'OBS' ? 'জরিপ পর্যবেক্ষণ + VIS প্রাচীর' : 'পুনর্গঠিত প্রবাহ-মানচিত্র',
        uncertaintyNote:
          obs.kind === 'great-wall' || obs.kind === 'lqg'
            ? 'Gpc-স্কেল কাঠামোতে pattern-finding bias সম্ভব; দূরত্ব ও বিস্তৃতি Planck18 কসমোলজিতে আনুমানিক এবং ফিলামেন্টগুলো VIS (দৃশ্যায়ন) স্তর।'
            : 'দূরত্ব ও রেডশিফট Planck18 (H₀=67.66) অনুসারে; কসমোলজিক্যাল মডেলে ±৭% রেঞ্জ প্রযোজ্য।',
        sourceName: obs.sourceName,
        sourceUrl: obs.sourceUrl,
      })}
    `;

    this.container.querySelector('#btn-close-info')?.addEventListener('click', () => this.closePanel());

    this.container.querySelector('#btn-obs-back')?.addEventListener('click', () => {
      this.state.activeObservableStructureId = null;
      this.cameraCtrl.goToScale(ScaleLevel.OBSERVABLE_UNIVERSE);
      eventBus.emit({
        type: 'OBJECT_SELECT',
        objectId: '',
        scale: ScaleLevel.OBSERVABLE_UNIVERSE,
      });
    });

    this.container.querySelector('#btn-obs-local')?.addEventListener('click', () => {
      this.state.activeObservableStructureId = null;
      this.sceneManager.transitionToScale(ScaleLevel.COSMIC_WEB);
      this.cameraCtrl.goToScale(ScaleLevel.COSMIC_WEB);
    });
  }

  // ------------------------------------------------------------------
  // Scale 2 Galaxy Preview
  // ------------------------------------------------------------------
  private renderLocalGalaxyDetail(g: GalaxyData): void {
    const stats: StatItem[] = [
      { label: 'ধরন', value: galaxyTypeLabel(g.type) },
      { label: 'ব্যাস', value: `${toBn(g.diameterKly)},০০০ আলোকবর্ষ` },
      { label: 'নক্ষত্র', value: `${toBn(g.starCountBillions)} বিলিয়ন+` },
      {
        label: g.distanceMly !== undefined ? 'দূরত্ব' : 'বয়স',
        value: g.distanceMly !== undefined ? `${toBn(g.distanceMly)} Mly` : `${toBn(g.ageBillionYears)} বিলিয়ন বছর`,
      },
    ];
    const statsHtml = stats
      .map(
        (s) => `
        <div class="bg-white/5 border border-white/10 rounded-xl px-2.5 py-2">
          <div class="text-[10px] text-slate-400">${s.label}</div>
          <div class="text-xs font-semibold text-white mt-0.5">${s.value}</div>
        </div>`
      )
      .join('');

    this.container.innerHTML = `
      <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${g.color}; box-shadow:0 0 10px ${g.color}"></span>
            <h2 class="text-sm font-bold text-white truncate">${g.nameBn}</h2>
          </div>
          <p class="text-[11px] text-sky-300/90 mt-0.5 truncate">${g.name}</p>
        </div>
        <button id="btn-close-info" type="button" aria-label="তথ্য প্যানেল বন্ধ করুন" class="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded-lg hover:bg-white/10">✕</button>
      </div>

      <button id="btn-lg-back" type="button"
        class="mt-2.5 w-full py-1.5 rounded-xl text-[11px] font-medium bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15 hover:text-white transition">
        ← লোকাল গ্রুপ ও নিকটবর্তী ছায়াপথে ফিরুন
      </button>

      <p class="mt-3 text-xs text-slate-300 leading-relaxed">${g.descriptionBn}</p>

      <div class="mt-3 grid grid-cols-2 gap-1.5">${statsHtml}</div>

      <button id="btn-lg-enter" type="button"
        class="mt-3 w-full py-2 px-3 rounded-xl text-xs font-semibold bg-gradient-to-r from-sky-500/30 to-indigo-500/30 border border-sky-400/50 text-white hover:from-sky-500/45 hover:to-indigo-500/45 transition">
        🌌 ${g.nameBn}-এর ভেতরে প্রবেশ করুন
      </button>

      ${renderProvenanceFooter({
        evidence: 'OBS',
        evidenceLabel: 'গ্যালাক্সি ক্যাটালগ',
        uncertaintyNote: 'দূরত্ব ও ভর পর্যবেক্ষণমূলক ক্যাটালগভিত্তিক (±১০%); ৩ডি অবস্থান দৃশ্যমানতার জন্য স্কেলকৃত।',
        sourceName: g.sourceName || 'NASA/IPAC NED',
        sourceUrl: g.sourceUrl || 'https://ned.ipac.caltech.edu/',
      })}
    `;

    this.container.querySelector('#btn-close-info')?.addEventListener('click', () => this.closePanel());
    this.container.querySelector('#btn-lg-back')?.addEventListener('click', () => {
      this.state.activeLocalGalaxyId = null;
      this.cameraCtrl.goToScale(ScaleLevel.GALAXY_CLUSTER);
      eventBus.emit({ type: 'OBJECT_SELECT', objectId: '', scale: ScaleLevel.GALAXY_CLUSTER });
    });
    this.container.querySelector('#btn-lg-enter')?.addEventListener('click', () => {
      this.state.activeLocalGalaxyId = null;
      this.sceneManager.transitionToScale(ScaleLevel.GALAXY, { galaxyId: g.id });
      this.cameraCtrl.goToScale(ScaleLevel.GALAXY);
    });
  }

  // ------------------------------------------------------------------
  // Scale 3 Galactic Landmark deep dive (Nebulae, Black Holes, Pulsars, Bubbles)
  // ------------------------------------------------------------------
  private renderGalaxyLandmarkDetail(gal: GalaxyData, lm: GalaxyLandmark): void {
    const catBn =
      lm.category === 'blackhole'
        ? 'সুপারম্যাসিভ / নাক্ষত্রিক ব্ল্যাক হোল'
        : lm.category === 'nebula'
        ? 'নক্ষত্র-সৃষ্টিকারী নীহারিকা'
        : lm.category === 'pulsar'
        ? 'পালসার ও সুপারনোভা অবশেষ'
        : lm.category === 'cluster'
        ? 'তারাপুঞ্জ / গ্লোবুলার ক্লাস্টার'
        : lm.category === 'bubble'
        ? 'গামা-রে বুদ্বুদ / আপেক্ষিক জেট'
        : lm.category === 'arm'
        ? 'গ্যালাক্টিক বাহু / বলয়'
        : 'নক্ষত্রমণ্ডল';

    const statsHtml = lm.stats
      .map(
        (s) => `
        <div class="bg-white/5 border border-white/10 rounded-xl px-2.5 py-2">
          <div class="text-[10px] text-slate-400">${s.label}</div>
          <div class="text-xs font-semibold text-white mt-0.5">${s.value}</div>
        </div>`
      )
      .join('');

    const canEnterSystem = lm.actionType === 'enterSystem' && lm.actionTarget && STAR_SYSTEMS_CATALOG[lm.actionTarget];

    this.container.innerHTML = `
      <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${lm.color}; box-shadow:0 0 10px ${lm.color}"></span>
            <h2 class="text-sm font-bold text-white truncate">${lm.labelBn}</h2>
          </div>
          <p class="text-[11px] text-sky-300/90 mt-0.5 truncate">${lm.label} • ${catBn}</p>
        </div>
        <button id="btn-close-info" type="button" aria-label="তথ্য প্যানেল বন্ধ করুন" class="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded-lg hover:bg-white/10">✕</button>
      </div>

      <button id="btn-lm-back" type="button"
        class="mt-2.5 w-full py-1.5 rounded-xl text-[11px] font-medium bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15 hover:text-white transition">
        ← ${gal.nameBn}-এ ফিরুন
      </button>

      <p class="mt-3 text-xs text-slate-300 leading-relaxed">${lm.descriptionBn}</p>

      ${
        canEnterSystem
          ? `<button id="btn-lm-enter-sys" type="button"
              class="mt-3 w-full py-2 px-3 rounded-xl text-xs font-semibold bg-gradient-to-r from-amber-500/30 to-sky-500/30 border border-amber-400/50 text-white hover:from-amber-500/45 hover:to-sky-500/45 transition">
              🚀 ${lm.actionLabelBn || lm.actionLabel || 'মণ্ডলে প্রবেশ করুন'}
            </button>`
          : ''
      }

      <div class="mt-3 grid grid-cols-2 gap-1.5">${statsHtml}</div>

      ${renderProvenanceFooter({
        evidence: 'OBS',
        evidenceLabel: 'NASA/ESA পর্যবেক্ষণ',
        uncertaintyNote: 'গ্যালাক্সির মধ্যে অবস্থান জ্যোতির্বৈজ্ঞানিক দূরত্ব-কৌণিক মানচিত্রের প্রতীকী উপস্থাপনা।',
        sourceName: lm.sourceName,
        sourceUrl: lm.sourceUrl,
      })}
    `;

    this.container.querySelector('#btn-close-info')?.addEventListener('click', () => this.closePanel());
    this.container.querySelector('#btn-lm-back')?.addEventListener('click', () => {
      this.state.activeGalaxyLandmarkId = null;
      this.cameraCtrl.goToScale(ScaleLevel.GALAXY);
      eventBus.emit({ type: 'OBJECT_SELECT', objectId: '', scale: ScaleLevel.GALAXY });
    });
    this.container.querySelector('#btn-lm-enter-sys')?.addEventListener('click', () => {
      if (!lm.actionTarget) return;
      const sys = STAR_SYSTEMS_CATALOG[lm.actionTarget];
      if (!sys) return;
      this.state.activeGalaxyLandmarkId = null;
      this.sceneManager.transitionToScale(ScaleLevel.STAR_SYSTEM, { systemId: sys.id });
      this.cameraCtrl.animateTo(sys.defaultCamera.theta, sys.defaultCamera.phi, sys.defaultCamera.radius, [0, 0, 0]);
    });
  }

  // ------------------------------------------------------------------
  // Scale 4 Probe / Comet / Exotic Feature deep dive
  // ------------------------------------------------------------------
  private renderStarSystemFeatureDetail(sys: StarSystemData, featureId: string): void {
    const probe: ProbeData | undefined = sys.probes?.find((p) => p.id === featureId);
    const comet =
      featureId === 'solar_comet' || featureId === 'halley_comet' ? SOLAR_COMETS[0] : undefined;
    const beltIdMap: Record<string, string> = {
      kuiperBelt: 'kuiper_belt',
      oortCloud: 'oort_cloud',
    };
    const belt = SOLAR_BELTS_CATALOG.find((b) => b.id === (beltIdMap[featureId] ?? featureId));

    const title = probe
      ? probe.nameBn
      : comet
      ? comet.nameBn
      : belt
      ? belt.nameBn
      : sys.star.nameBn;
    const subtitle = probe
      ? `${probe.name} • ${probe.distanceLabel}`
      : comet
      ? comet.subtitleBn
      : belt
      ? `${belt.name} • ${belt.spanLabelBn}`
      : `${sys.star.name} • ${sys.star.spectralClass || ''}`;
    const accent = probe ? probe.color : comet ? comet.color : belt ? belt.color : sys.star.color;
    const desc = probe
      ? probe.descriptionBn
      : comet
      ? comet.descriptionBn
      : belt
      ? belt.descriptionBn
      : sys.descriptionBn;
    const sourceName = probe
      ? probe.sourceName
      : comet
      ? comet.sourceName
      : belt
      ? belt.sourceName
      : sys.sourceName;
    const sourceUrl = probe
      ? probe.sourceUrl
      : comet
      ? comet.sourceUrl
      : belt
      ? belt.sourceUrl
      : sys.sourceUrl;

    const stats: StatItem[] = probe
      ? [
          { label: 'বর্তমান দূরত্ব', value: probe.distanceLabel },
          ...(probe.agency ? [{ label: 'সংস্থা', value: probe.agency }] : []),
          ...(probe.launchedYear ? [{ label: 'উৎক্ষেপণ', value: `${toBn(probe.launchedYear)} খ্রিস্টাব্দ` }] : []),
          { label: 'অবস্থান মণ্ডল', value: sys.nameBn },
        ]
      : comet
      ? [
          { label: 'অর্ধ-প্রধান অক্ষ', value: `${toBn(comet.semiMajorAU)} AU` },
          { label: 'উৎকেন্দ্রিকতা (e)', value: toBn(comet.eccentricity) },
          { label: 'কক্ষপথ কাল', value: `${toBn(comet.orbitPeriodYears)} বছর` },
          { label: 'কক্ষপথ আনতি', value: `${toBn(comet.inclinationDeg)}°` },
        ]
      : belt
      ? [
          { label: 'বিস্তৃতি অঞ্চল', value: belt.spanLabelBn },
          { label: 'অবস্থান মণ্ডল', value: sys.nameBn },
        ]
      : sys.stats;

    const statsHtml = stats
      .map(
        (s) => `
        <div class="bg-white/5 border border-white/10 rounded-xl px-2.5 py-2">
          <div class="text-[10px] text-slate-400">${s.label}</div>
          <div class="text-xs font-semibold text-white mt-0.5">${s.value}</div>
        </div>`
      )
      .join('');

    this.container.innerHTML = `
      <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${accent}; box-shadow:0 0 10px ${accent}"></span>
            <h2 class="text-sm font-bold text-white truncate">${title}</h2>
          </div>
          <p class="text-[11px] text-sky-300/90 mt-0.5 truncate">${subtitle}</p>
        </div>
        <button id="btn-close-info" type="button" aria-label="তথ্য প্যানেল বন্ধ করুন" class="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded-lg hover:bg-white/10">✕</button>
      </div>

      <button id="btn-feat-back" type="button"
        class="mt-2.5 w-full py-1.5 rounded-xl text-[11px] font-medium bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15 hover:text-white transition">
        ← ${sys.nameBn}-এ ফিরুন
      </button>

      <p class="mt-3 text-xs text-slate-300 leading-relaxed">${desc}</p>

      <div class="mt-3 grid grid-cols-2 gap-1.5">${statsHtml}</div>

      ${renderProvenanceFooter({
        evidence: 'OBS',
        evidenceLabel: probe ? 'মিশন টেলিমেট্রি' : 'NASA JPL',
        uncertaintyNote: 'দৃশ্যমানতার জন্য মহাকাশযান বিকন বর্ধিত আকারে দেখানো হয়েছে; প্রকৃত দূরত্ব AU-তে উল্লিখিত।',
        sourceName,
        sourceUrl,
      })}
    `;

    this.container.querySelector('#btn-close-info')?.addEventListener('click', () => this.closePanel());
    this.container.querySelector('#btn-feat-back')?.addEventListener('click', () => {
      this.state.activeStarSystemFeatureId = null;
      this.cameraCtrl.releaseTracking();
      this.cameraCtrl.animateTo(sys.defaultCamera.theta, sys.defaultCamera.phi, sys.defaultCamera.radius, [0, 0, 0]);
      eventBus.emit({ type: 'OBJECT_SELECT', objectId: '', scale: ScaleLevel.STAR_SYSTEM });
    });
  }

  // ------------------------------------------------------------------
  // Supercluster / member-cluster deep dive
  // ------------------------------------------------------------------
  private renderSuperclusterDetail(sc: SuperclusterData): void {
    const member = this.state.activeMemberClusterId
      ? sc.members.find((m) => m.id === this.state.activeMemberClusterId)
      : undefined;

    const accent = sc.color;
    const title = member ? member.nameBn : sc.nameBn;
    const subtitle = member
      ? `${member.name} • ${toBn(member.distanceMly)} Mly`
      : `${sc.name} • ~${toBn(sc.radiusMly)} Mly`;
    const desc = member ? member.descriptionBn : sc.descriptionBn;

    const stats: StatItem[] = member
      ? [
          { label: 'দূরত্ব', value: `~${toBn(member.distanceMly)} মিলিয়ন আলোকবর্ষ` },
          { label: 'ছায়াপথ', value: `~${toBn(member.galaxyCount.toLocaleString('en-IN'))}` },
          { label: 'ভর', value: `${member.massSOL} সৌরভর` },
          { label: 'সুপারক্লাস্টার', value: sc.nameBn },
        ]
      : [
          { label: 'ব্যাসার্ধ', value: `~${toBn(sc.radiusMly)} মিলিয়ন আলোকবর্ষ` },
          { label: 'ছায়াপথ', value: `~${toBn(sc.galaxyCount.toLocaleString('en-IN'))}` },
          { label: 'ভর', value: `${sc.massSOL} সৌরভর` },
          { label: 'সদস্য ক্লাস্টার', value: toBn(sc.members.length) },
        ];

    const members = member
      ? sc.members.filter((m) => m.id !== member.id)
      : sc.members;
    const listTitle = member
      ? `${sc.nameBn}-এর অন্য সদস্য ক্লাস্টার`
      : 'সদস্য ক্লাস্টার (ক্লিক করে কাছে যান)';
    const backLabel = member ? `← ${sc.nameBn}` : '← পুরো মহাবিশ্বে ফিরুন';

    const statsHtml = stats
      .map(
        (s) => `
        <div class="bg-white/5 border border-white/10 rounded-xl px-2.5 py-2">
          <div class="text-[10px] text-slate-400">${s.label}</div>
          <div class="text-xs font-semibold text-white mt-0.5">${s.value}</div>
        </div>`
      )
      .join('');

    const membersHtml = members
      .map(
        (m, idx) => `
        <button type="button" data-idx="${idx}"
          class="sc-member-btn w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/5 text-left text-xs text-slate-200 hover:text-white transition">
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${accent}; box-shadow:0 0 8px ${accent}"></span>
          <span class="min-w-0 flex-1 truncate">${m.nameBn}</span>
          <span class="text-[10px] text-slate-400 shrink-0">${toBn(m.distanceMly)} Mly</span>
          <span class="text-slate-500 text-[10px]">›</span>
        </button>`
      )
      .join('');

    this.container.innerHTML = `
      <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${accent}; box-shadow:0 0 10px ${accent}"></span>
            <h2 class="text-sm font-bold text-white truncate">${title}</h2>
          </div>
          <p class="text-[11px] text-sky-300/90 mt-0.5 truncate">${subtitle}</p>
        </div>
        <button id="btn-close-info" type="button" aria-label="তথ্য প্যানেল বন্ধ করুন" class="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded-lg hover:bg-white/10">✕</button>
      </div>

      <button id="btn-sc-back" type="button"
        class="mt-2.5 w-full py-1.5 rounded-xl text-[11px] font-medium bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15 hover:text-white transition">
        ${backLabel}
      </button>

      <p class="mt-3 text-xs text-slate-300 leading-relaxed">${desc}</p>

      <div class="mt-3 grid grid-cols-2 gap-1.5">${statsHtml}</div>

      ${
        members.length > 0
          ? `<div class="mt-4 pt-3 border-t border-white/10">
              <div class="text-[11px] font-semibold text-sky-300 mb-2">${listTitle}</div>
              <div class="space-y-1.5 max-h-48 overflow-y-auto custom-scroll pr-0.5">${membersHtml}</div>
            </div>`
          : ''
      }

      ${renderProvenanceFooter({
        evidence: 'REC',
        evidenceLabel: 'সুপারক্লাস্টার পুনর্গঠন',
        uncertaintyNote: 'প্রবাহ-নির্ভর (flow-defined) সীমানা; দূরত্ব ±১০–১৫% ও মোট ভরে ডার্ক ম্যাটার অনুমান অন্তর্ভুক্ত।',
        sourceName: sc.sourceName,
        sourceUrl: sc.sourceUrl,
      })}
    `;

    this.container.querySelector('#btn-close-info')?.addEventListener('click', () => this.closePanel());

    this.container.querySelector('#btn-sc-back')?.addEventListener('click', () => {
      if (member) {
        this.state.activeMemberClusterId = null;
        eventBus.emit({
          type: 'OBJECT_SELECT',
          objectId: sc.id,
          scale: this.state.currentScale,
        });
      } else {
        this.state.activeSuperclusterId = null;
        this.state.activeMemberClusterId = null;
        eventBus.emit({
          type: 'OBJECT_SELECT',
          objectId: '',
          scale: this.state.currentScale,
        });
      }
    });

    this.container.querySelectorAll('.sc-member-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const idx = Number((e.currentTarget as HTMLElement).dataset.idx);
        const target = members[idx];
        if (target) this.sceneManager.focusSuperclusterMember(sc.id, target.id);
      });
    });
  }

  // ------------------------------------------------------------------
  // Milky Way + Andromeda ONNX Neural Gravity Collision Observatory
  // ------------------------------------------------------------------
  private renderCollisionDetail(): void {
    const tel = this.sceneManager.galaxyCollision.getTelemetry();
    const backendLabel =
      tel.backend === 'webgpu'
        ? 'ONNX WebGPU'
        : tel.backend === 'wasm'
        ? 'ONNX WASM SIMD'
        : tel.backend === 'analytical'
        ? 'Analytical Fallback'
        : 'Loading ONNX...';

    const presets: Array<{ id: CollisionPreset; label: string }> = [
      { id: 'prograde', label: '🌀 মিল্কোমিডা' },
      { id: 'headon', label: '💥 মুখোমুখি' },
      { id: 'bridge', label: '🌉 টাইডাল ব্রিজ' },
    ];

    this.container.innerHTML = `
      <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:#e879f9; box-shadow:0 0 10px #e879f9"></span>
            <h2 class="text-sm font-bold text-white truncate">আকাশগঙ্গা–অ্যান্ড্রোমিডা সংঘর্ষ</h2>
          </div>
          <p class="text-[11px] text-fuchsia-300/90 mt-0.5 truncate">Milkomeda • Physics-Informed MLP (ONNX)</p>
        </div>
        <button id="btn-close-info" type="button" aria-label="তথ্য প্যানেল বন্ধ করুন" class="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded-lg hover:bg-white/10">✕</button>
      </div>

      <button id="btn-col-exit" type="button"
        class="mt-2.5 w-full py-1.5 rounded-xl text-[11px] font-medium bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15 hover:text-white transition">
        ← লোকাল গ্রুপে ফিরে যান
      </button>

      <p class="mt-2.5 text-xs text-slate-300 leading-relaxed">
        PyTorch-এ ট্রেন করা Physics-Informed MLP মডেল এবং Symplectic Leapfrog ইন্টিগ্রেশন দিয়ে
        ${toBn(tel.starCount.toLocaleString('en-IN'))}টি তারার পারস্পরিক মহাকর্ষ ও টাইডাল টেইল রিয়েল-টাইমে হিসাব হচ্ছে।
      </p>

      <div id="collision-telemetry"
        class="mt-3 rounded-xl border border-fuchsia-400/25 bg-fuchsia-500/10 px-2.5 py-2 space-y-1 text-[11px] text-slate-200">
        <div class="flex items-center justify-between mb-0.5">
          <span class="text-[10px] font-semibold uppercase tracking-wider text-fuchsia-300">🧠 নিউরাল ইঞ্জিন টেলিমেট্রি</span>
          <span id="col-backend" class="px-1.5 py-0.5 rounded bg-fuchsia-500/25 text-fuchsia-100 font-mono text-[10px]">${backendLabel}</span>
        </div>
        <div id="col-latency" class="flex justify-between"><span class="text-slate-400">ব্যাচ ইনফারেন্স সময়</span><span class="font-semibold text-white">${toBn(tel.inferenceMs.toFixed(2))} ms</span></div>
        <div id="col-fidelity" class="flex justify-between"><span class="text-slate-400">নিউরাল ফিজিক্স নিখুঁততা</span><span class="font-semibold text-emerald-300">${toBn((tel.neuralCosineSim * 100).toFixed(2))}%</span></div>
        <div id="col-time" class="flex justify-between"><span class="text-slate-400">অতিবাহিত সময়</span><span class="font-semibold text-white">${toBn(tel.elapsedGyr.toFixed(2))} বিলিয়ন বছর</span></div>
        <div id="col-sep" class="flex justify-between"><span class="text-slate-400">দুই কোরের দূরত্ব</span><span class="font-semibold text-white">${toBn(Math.round(tel.coreSeparationKly))} হাজার আলোকবর্ষ</span></div>
        <div id="col-speed" class="flex justify-between"><span class="text-slate-400">আপেক্ষিক গতি</span><span class="font-semibold text-white">${toBn(Math.round(tel.relativeSpeedKms))} কিমি/সে</span></div>
      </div>

      <div class="mt-3 space-y-2.5 pt-2.5 border-t border-white/10">
        <div>
          <div class="text-[11px] font-semibold text-sky-300 mb-1.5">সংঘর্ষের ধরন (Scenario)</div>
          <div class="grid grid-cols-3 gap-1">
            ${presets
              .map(
                (p) => `
              <button type="button" data-col-preset="${p.id}"
                class="col-preset-btn py-1.5 px-1 rounded-lg text-[10px] border transition ${
                  this.state.collisionPreset === p.id
                    ? 'bg-fuchsia-500/30 border-fuchsia-400/60 text-white font-semibold'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }">
                ${p.label}
              </button>`
              )
              .join('')}
          </div>
        </div>

        <div>
          <div class="text-[11px] font-semibold text-sky-300 mb-1.5">ফিজিক্স সলভার</div>
          <div class="grid grid-cols-2 gap-1.5">
            <button type="button" data-solver="neural"
              class="col-solver-btn py-1.5 rounded-lg text-[11px] border transition ${
                this.state.collisionPhysicsMode === 'neural'
                  ? 'bg-sky-500/30 border-sky-400/60 text-white font-semibold'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }">
              🧠 ONNX Neural MLP
            </button>
            <button type="button" data-solver="analytical"
              class="col-solver-btn py-1.5 rounded-lg text-[11px] border transition ${
                this.state.collisionPhysicsMode === 'analytical'
                  ? 'bg-amber-500/30 border-amber-400/60 text-white font-semibold'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }">
              📐 Exact Newton
            </button>
          </div>
        </div>

        <div>
          <div class="flex justify-between text-[11px] text-slate-300 mb-1">
            <span>অ্যান্ড্রোমিডা / আকাশগঙ্গা ভর অনুপাত</span>
            <span id="col-mass-val" class="font-semibold text-fuchsia-200">${toBn(this.state.collisionMassRatio.toFixed(2))}×</span>
          </div>
          <input id="col-mass-slider" type="range" min="0.6" max="2.0" step="0.05"
            value="${this.state.collisionMassRatio}" class="w-full h-1.5" />
        </div>

        <button id="btn-col-restart" type="button"
          class="w-full py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-fuchsia-500/30 to-sky-500/30 border border-fuchsia-400/45 text-white hover:from-fuchsia-500/45 hover:to-sky-500/45 transition">
          ↻ সংঘর্ষ পুনরায় শুরু করুন
        </button>
      </div>

      ${renderProvenanceFooter({
        evidence: 'SIM',
        evidenceLabel: 'Physics-Informed MLP সারোগেট',
        uncertaintyNote: 'Newton+NFW হ্যালো সমীকরণে ট্রেন করা ONNX মডেল: held-out acceleration cosine ≈০.৯৮৩, relative L2 ≈০.০৩৬; তবে long-term orbit conservation benchmark-এ energy drift ব্যর্থ — conservation-সংবেদনশীল কাজে Exact Newton মোড ব্যবহার করুন।',
        sourceName: 'NASA M31 Merger Study',
        sourceUrl: 'https://science.nasa.gov/mission/hubble/',
      })}
    `;

    this.container.querySelector('#btn-close-info')?.addEventListener('click', () => this.closePanel());

    this.container.querySelector('#btn-col-exit')?.addEventListener('click', () => {
      this.sceneManager.exitCollisionMode();
    });

    this.container.querySelectorAll<HTMLElement>('.col-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.colPreset as CollisionPreset;
        if (!preset) return;
        this.state.collisionPreset = preset;
        this.sceneManager.galaxyCollision.resetSimulation(
          preset,
          this.state.density,
          this.state.collisionMassRatio
        );
        this.renderCollisionDetail();
      });
    });

    this.container.querySelectorAll<HTMLElement>('.col-solver-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const solver = btn.dataset.solver as 'neural' | 'analytical';
        if (!solver) return;
        this.state.collisionPhysicsMode = solver;
        this.renderCollisionDetail();
      });
    });

    const massSlider = this.container.querySelector('#col-mass-slider') as HTMLInputElement | null;
    const massVal = this.container.querySelector('#col-mass-val');
    massSlider?.addEventListener('input', () => {
      const val = parseFloat(massSlider.value);
      this.state.collisionMassRatio = val;
      this.sceneManager.galaxyCollision.setMassRatio(val);
      if (massVal) massVal.textContent = `${toBn(val.toFixed(2))}×`;
    });

    this.container.querySelector('#btn-col-restart')?.addEventListener('click', () => {
      this.sceneManager.galaxyCollision.resetSimulation(
        this.state.collisionPreset,
        this.state.density,
        this.state.collisionMassRatio
      );
      this.renderCollisionDetail();
    });
  }

  // ------------------------------------------------------------------
  // Live orbital telemetry (vis-viva), refreshed ~6x per second.
  // ------------------------------------------------------------------
  private lastTelemetryAt = 0;

  public updateTelemetry(): void {
    const now = performance.now();
    if (now - this.lastTelemetryAt < 160) return;

    if (this.state.collisionMode) {
      const colBox = this.container.querySelector('#collision-telemetry');
      if (!colBox) return;
      this.lastTelemetryAt = now;
      const tel = this.sceneManager.galaxyCollision.getTelemetry();
      const backendEl = colBox.querySelector('#col-backend');
      if (backendEl) {
        backendEl.textContent =
          tel.physicsMode === 'analytical'
            ? 'Analytical Newton'
            : tel.backend === 'webgpu'
            ? 'ONNX WebGPU'
            : tel.backend === 'wasm'
            ? 'ONNX WASM SIMD'
            : tel.backend === 'analytical'
            ? 'Analytical Fallback'
            : 'Loading ONNX...';
      }
      const setVal = (sel: string, txt: string) => {
        const row = colBox.querySelector(sel);
        const span = row?.querySelector('span:last-child');
        if (span) span.textContent = txt;
      };
      setVal('#col-latency', `${toBn(tel.inferenceMs.toFixed(2))} ms`);
      setVal('#col-fidelity', `${toBn((tel.neuralCosineSim * 100).toFixed(2))}%`);
      setVal('#col-time', `${toBn(tel.elapsedGyr.toFixed(2))} বিলিয়ন বছর`);
      setVal('#col-sep', `${toBn(Math.round(tel.coreSeparationKly))} হাজার আলোকবর্ষ`);
      setVal('#col-speed', `${toBn(Math.round(tel.relativeSpeedKms))} কিমি/সে`);
      return;
    }

    const box = this.container.querySelector('#live-telemetry');
    if (!box) return;
    this.lastTelemetryAt = now;

    const sysId = this.state.activeSystemId || 'solar';
    const planetId = this.state.activePlanetId;
    const item = this.sceneManager.starSystem.planets.find(
      (p) => p.data.id === planetId
    );
    const aAU = SEMI_MAJOR_AU[planetId];
    if (!item || !aAU) return;

    // Scene distance from the host star → AU via the planet's drawn orbit.
    const rScene = item.group.position.length();
    const rAU = (rScene / item.data.orbitRadius) * aAU;
    // vis-viva: v = v⊕ · √(M★ · (2/r − 1/a)) — speeds up at perihelion.
    const mStar = STAR_MASS_SOLAR[sysId] ?? 1;
    const speed = computeVisVivaSpeedKms(rAU, aAU, mStar);

    const croreKm = (rAU * AU_KM) / 1e7;
    const distText =
      croreKm >= 1
        ? `${toBn(croreKm < 100 ? croreKm.toFixed(2) : Math.round(croreKm).toLocaleString('en-IN'))} কোটি কিমি (${toBn(rAU.toFixed(rAU < 1 ? 3 : 2))} AU)`
        : `${toBn(((rAU * AU_KM) / 1e5).toFixed(1))} লক্ষ কিমি (${toBn(rAU.toFixed(3))} AU)`;

    const days = this.state.elapsedSimDays;
    const clockText =
      days < 365.25
        ? `${toBn(Math.round(days))} দিন`
        : `${toBn((days / 365.25).toFixed(1))} বছর`;

    const setRow = (id: string, value: string) => {
      const row = box.querySelector(id) as HTMLElement | null;
      if (row) {
        const span = row.querySelector('span:last-child');
        if (span) span.textContent = value;
      }
    };
    setRow('#tele-distance', distText);
    setRow('#tele-speed', `${toBn(speed.toFixed(2))} কিমি/সে`);
    setRow('#tele-clock', clockText);
  }

  private renderMilkyWayAtlasHtml(): string {
    const viewButtons: Array<{ id: InfoPanel['mwAtlasView']; label: string }> = [
      { id: 'layers', label: '৯-স্তর (১–৯)' },
      { id: 'measurements', label: 'মাপ ও বিতর্ক' },
      { id: 'taxonomy', label: 'মণ্ডল vs ব্যবস্থা' },
      { id: 'census', label: 'শুমারি ও বাইরে' },
    ];

    const subNavHtml = `
      <div class="flex flex-wrap gap-1">
        ${viewButtons
          .map(
            (v) => `
          <button type="button" data-atlas-view="${v.id}"
            class="mw-atlas-view-btn px-2 py-0.5 rounded-lg text-[10px] font-medium border transition ${
              this.mwAtlasView === v.id
                ? 'bg-indigo-500/35 border-indigo-400/60 text-white'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }">
            ${v.label}
          </button>`
          )
          .join('')}
      </div>
    `;

    let bodyHtml = '';

    if (this.mwAtlasView === 'layers') {
      const layer =
        MILKY_WAY_NINE_LAYERS.find((l) => l.id === this.mwSelectedLayerId) || MILKY_WAY_NINE_LAYERS[0];
      const layerSelector = `
        <div class="grid grid-cols-3 gap-1">
          ${MILKY_WAY_NINE_LAYERS.map(
            (l) => `
            <button type="button" data-layer-id="${l.id}"
              class="mw-layer-chip px-1.5 py-1 rounded-lg text-[10px] text-left border truncate transition ${
                l.id === layer.id
                  ? 'bg-sky-500/30 border-sky-400/60 text-white font-semibold'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }">
              ${toBn(l.order)}. ${l.titleBn.replace(/^স্তর\s*[০-৯]+:\s*/, '').split('(')[0].trim()}
            </button>`
          ).join('')}
        </div>
      `;

      const layerStats = layer.statsBn
        .map(
          (s) => `
          <div class="bg-white/[0.04] border border-white/10 rounded-lg px-2 py-1">
            <div class="text-[9.5px] text-slate-400">${s.label}</div>
            <div class="text-[10.5px] font-semibold text-white">${s.value}</div>
          </div>`
        )
        .join('');

      const objCards = layer.objects
        .map(
          (obj) => `
          <div class="bg-white/5 border border-white/10 rounded-xl p-2 space-y-1">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full shrink-0" style="background:${obj.color}; box-shadow:0 0 8px ${obj.color}"></span>
                  <span class="text-[11px] font-semibold text-white leading-snug">${obj.nameBn}</span>
                </div>
                <div class="text-[10px] text-sky-300/90 mt-0.5">${obj.sublabelBn}</div>
              </div>
              <span class="px-1 py-0.5 rounded text-[9px] font-mono border border-white/15 bg-white/5 text-slate-200 shrink-0">${obj.evidence}</span>
            </div>
            <p class="text-[10px] text-slate-300 leading-snug">${obj.detailBn}</p>
            ${
              obj.jumpKind && obj.jumpTarget
                ? `<button type="button" data-jump-kind="${obj.jumpKind}" data-jump-target="${obj.jumpTarget}"
                    class="mw-atlas-jump w-full py-1 rounded-lg text-[10px] font-semibold bg-sky-500/20 border border-sky-400/40 text-sky-100 hover:bg-sky-500/35 transition">
                    3D দৃশ্যে দেখুন ↗
                  </button>`
                : ''
            }
          </div>`
        )
        .join('');

      bodyHtml = `
        ${layerSelector}
        <div class="rounded-xl border border-sky-400/25 bg-sky-500/10 p-2.5 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="text-[11px] font-bold text-white">${layer.titleBn}</div>
              <div class="text-[9.5px] text-sky-300">${layer.titleEn} · ${layer.badgeBn}</div>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[9px] font-mono border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 shrink-0">${layer.evidence}</span>
          </div>
          <p class="text-[10.5px] text-slate-200 leading-snug">${layer.summaryBn}</p>
          <div class="grid grid-cols-1 gap-1">${layerStats}</div>
          <p class="text-[9.5px] text-slate-400 leading-snug">${layer.provenanceNoteBn}</p>
        </div>
        <div class="space-y-1.5">${objCards}</div>
      `;
    } else if (this.mwAtlasView === 'measurements') {
      bodyHtml = `
        <div class="space-y-1.5">
          <div class="text-[10px] font-semibold text-amber-200">ভিন্ন পদ্ধতিতে আকাশগঙ্গার পরিমাপ ও সাম্প্রতিক আবিষ্কার</div>
          ${MILKY_WAY_MEASUREMENT_COMPARISONS.map(
            (m) => `
            <div class="bg-white/5 border border-white/10 rounded-xl p-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10.5px] font-semibold text-white">${m.categoryBn} · ${m.sourceBn}</span>
                <span class="text-[9px] font-mono px-1 rounded bg-white/10 text-sky-200 shrink-0">${m.evidence}</span>
              </div>
              <div class="text-[11px] font-semibold text-amber-200 mt-0.5">${m.valueBn}</div>
              <div class="text-[10px] text-slate-300 mt-0.5 leading-snug">${m.noteBn}</div>
            </div>`
          ).join('')}
        </div>
        <div class="space-y-1 pt-1">
          <div class="text-[10px] font-semibold text-sky-200">সংখ্যায় সম্পূর্ণ ইনভেন্টরি</div>
          ${MILKY_WAY_INVENTORY_COUNTS.map(
            (inv) => `
            <div class="bg-white/[0.04] border border-white/10 rounded-lg px-2 py-1.5 text-[10px]">
              <div class="flex justify-between gap-2">
                <span class="font-semibold text-white">${inv.labelBn}</span>
                <span class="text-sky-300 font-mono">${inv.estimateBn}</span>
              </div>
              <div class="text-slate-400 mt-0.5">নিশ্চিত / মাপা: ${inv.confirmedBn}</div>
            </div>`
          ).join('')}
        </div>
      `;
    } else if (this.mwAtlasView === 'taxonomy') {
      bodyHtml = `
        <div class="space-y-1.5">
          <div class="text-[10px] font-semibold text-rose-200">গুরুত্বপূর্ণ নিয়ম: নক্ষত্রব্যবস্থা, নক্ষত্রগুচ্ছ ও নক্ষত্রমণ্ডল এক নয়</div>
          ${MILKY_WAY_TAXONOMY_DISTINCTIONS.map(
            (t) => `
            <div class="bg-white/5 border border-white/10 rounded-xl p-2 space-y-0.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-bold text-white">${t.titleBn}</span>
                <span class="px-1.5 py-0.5 rounded text-[9px] ${
                  t.gravityBound ? 'bg-emerald-500/20 text-emerald-200' : 'bg-amber-500/20 text-amber-200'
                }">${t.gravityBound ? 'মহাকর্ষীয়' : 'আকাশ-নকশা'}</span>
              </div>
              <div class="text-[10px] text-sky-300">${t.countBn}</div>
              <p class="text-[10px] text-slate-300 leading-snug">${t.summaryBn}</p>
              <div class="text-[9.5px] text-slate-400">উদাহরণ: ${t.examplesBn}</div>
            </div>`
          ).join('')}
        </div>
        <div class="rounded-xl bg-white/[0.04] border border-white/10 p-2 space-y-1">
          <div class="text-[10.5px] font-semibold text-purple-200">IAU-র ${toBn(MILKY_WAY_CONSTELLATIONS_SUMMARY.totalIau)}টি নক্ষত্রমণ্ডল (Delporte ${toBn(MILKY_WAY_CONSTELLATIONS_SUMMARY.adoptedYear)}/${toBn(MILKY_WAY_CONSTELLATIONS_SUMMARY.publishedYear)})</div>
          <p class="text-[10px] text-slate-300">${MILKY_WAY_CONSTELLATIONS_SUMMARY.breakdownBn}</p>
          <p class="text-[9.5px] text-slate-400">${MILKY_WAY_CONSTELLATIONS_SUMMARY.nakedEyeCatalogBn}</p>
          <div class="space-y-1 pt-1">
            ${MILKY_WAY_CONSTELLATIONS_SUMMARY.sampleConstellations.map(
              (c) => `
              <div class="text-[10px] flex justify-between gap-2 border-b border-white/5 pb-0.5 last:border-b-0">
                <span class="font-semibold text-white shrink-0">${c.bn} (${c.en})</span>
                <span class="text-slate-300 text-right truncate">${c.highlightsBn}</span>
              </div>`
            ).join('')}
          </div>
        </div>
        <div class="rounded-xl bg-white/[0.04] border border-white/10 p-2 space-y-1">
          <div class="text-[10.5px] font-semibold text-amber-200">উজ্জ্বল তারার প্রচলিত বাংলা নাম</div>
          ${MILKY_WAY_BENGALI_STARS.map(
            (st) => `
            <div class="flex items-center justify-between gap-2 text-[10px] border-b border-white/5 pb-1 last:border-b-0">
              <div class="min-w-0">
                <span class="font-semibold text-white">${st.bn}</span>
                <span class="text-slate-400"> (${st.en} · ${st.distanceBn})</span>
                <div class="text-[9.5px] text-slate-400 truncate">${st.noteBn}</div>
              </div>
              ${
                st.systemId
                  ? `<button type="button" data-jump-kind="system" data-jump-target="${st.systemId}"
                      class="mw-atlas-jump px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-100 text-[9.5px] shrink-0">
                      মণ্ডল ↗
                    </button>`
                  : ''
              }
            </div>`
          ).join('')}
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="rounded-xl bg-white/5 border border-white/10 p-2 space-y-1">
          <div class="text-[10.5px] font-semibold text-sky-200">২০ আলোকবর্ষের মধ্যে নক্ষত্র শুমারি (৯৫ তন্ত্রে ১৩৩ বস্তু)</div>
          ${MILKY_WAY_NEARBY_20LY_CENSUS.map(
            (row) => `
            <div class="flex justify-between gap-2 text-[10px] border-b border-white/5 pb-1 last:border-b-0">
              <div>
                <div class="font-semibold text-white">${row.typeBn}</div>
                <div class="text-[9.5px] text-slate-400">${row.noteBn}</div>
              </div>
              <span class="font-mono font-bold text-amber-200 shrink-0">${toBn(row.count)}টি</span>
            </div>`
          ).join('')}
        </div>
        <div class="rounded-xl bg-sky-500/10 border border-sky-400/25 p-2 space-y-1">
          <div class="text-[10.5px] font-semibold text-sky-200">বহির্গ্রহ ও এক্সোমুন (${MILKY_WAY_EXOPLANET_ARCHIVE.snapshotDateBn})</div>
          <div class="text-[10px] text-white">নিশ্চিত: ${toBn(MILKY_WAY_EXOPLANET_ARCHIVE.confirmedTotal.toLocaleString('en-IN'))}টি · Kepler ${toBn(MILKY_WAY_EXOPLANET_ARCHIVE.keplerCount.toLocaleString('en-IN'))} · TESS ${toBn(MILKY_WAY_EXOPLANET_ARCHIVE.tessCount.toLocaleString('en-IN'))} (প্রার্থী ${toBn(MILKY_WAY_EXOPLANET_ARCHIVE.tessCandidates.toLocaleString('en-IN'))})</div>
          <p class="text-[10px] text-slate-300 leading-snug">${MILKY_WAY_EXOPLANET_ARCHIVE.exomoonNoteBn}</p>
        </div>
        <div class="rounded-xl bg-white/5 border border-white/10 p-2 space-y-1">
          <div class="text-[10.5px] font-semibold text-purple-200">আকাশগঙ্গার বাইরে যেসব বস্তু (গুলিয়ে ফেলবেন না)</div>
          ${MILKY_WAY_OUTSIDE_OBJECTS.map(
            (o) => `
            <div class="text-[10px] border-b border-white/5 pb-1 last:border-b-0">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-white">${o.nameBn}</span>
                ${
                  o.galaxyId
                    ? `<button type="button" data-jump-kind="local-galaxy" data-jump-target="${o.galaxyId}"
                        class="mw-atlas-jump px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-purple-100 text-[9.5px] shrink-0">
                        দেখুন ↗
                      </button>`
                    : ''
                }
              </div>
              <div class="text-[9.5px] text-sky-300">${o.locationBn}</div>
              <p class="text-[9.5px] text-slate-300 leading-snug">${o.whyImportantBn}</p>
            </div>`
          ).join('')}
        </div>
        <div class="rounded-xl bg-amber-500/10 border border-amber-400/25 p-2 space-y-1">
          <div class="text-[10.5px] font-semibold text-amber-200">সীমাবদ্ধতা ও বৈজ্ঞানিক অনিশ্চয়তা</div>
          <ul class="space-y-1 text-[10px] text-slate-200 list-disc pl-3.5">
            ${MILKY_WAY_UNCERTAINTIES_BN.map((u) => `<li>${u}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    return `${subNavHtml}${bodyHtml}`;
  }

  private bindMilkyWayAtlasEvents(): void {
    this.container.querySelectorAll<HTMLElement>('.mw-atlas-view-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const view = btn.dataset.atlasView as InfoPanel['mwAtlasView'] | undefined;
        if (!view || view === this.mwAtlasView) return;
        this.mwAtlasView = view;
        this.update();
      });
    });

    this.container.querySelectorAll<HTMLElement>('.mw-layer-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const layerId = btn.dataset.layerId as MilkyWayLayerId | undefined;
        if (!layerId || layerId === this.mwSelectedLayerId) return;
        this.mwSelectedLayerId = layerId;
        this.update();
      });
    });

    this.container.querySelectorAll<HTMLElement>('.mw-atlas-jump').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.jumpKind;
        const target = btn.dataset.jumpTarget;
        if (!kind || !target) return;

        if (kind === 'landmark') {
          this.sceneManager.focusGalaxyLandmark('milkyway', target);
        } else if (kind === 'system') {
          const sys = STAR_SYSTEMS_CATALOG[target];
          if (!sys) return;
          this.sceneManager.transitionToScale(ScaleLevel.STAR_SYSTEM, { systemId: sys.id });
          this.cameraCtrl.animateTo(sys.defaultCamera.theta, sys.defaultCamera.phi, sys.defaultCamera.radius, [0, 0, 0]);
        } else if (kind === 'local-galaxy') {
          this.sceneManager.transitionToScale(ScaleLevel.GALAXY, { galaxyId: target });
          this.cameraCtrl.goToScale(ScaleLevel.GALAXY);
        }
      });
    });
  }
}
