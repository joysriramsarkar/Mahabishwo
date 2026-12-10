import type { CosmicObject } from '@/types/cosmos';
import { comovingDistanceMpc, PARAM_SETS } from '@/lib/cosmology';
import { evalQuadraticBezier, filamentControlPoint } from '@/lib/filamentCurve';

const src = (dataset: string, release = 'published') => [{
  dataset, release, accessedAt: new Date().toISOString(),
}];

/** Simple deterministic RNG so dev data stays stable across reloads. */
function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42);
const P18 = PARAM_SETS.Planck18!;

/** Precomputed chi(z) table for O(log N) redshift lookup across thousands of SIM objects. */
const LUT_SIZE = 256;
const LUT_Z_MAX = 16;
const CHI_LUT: number[] = (() => {
  const arr: number[] = [];
  for (let i = 0; i <= LUT_SIZE; i++) {
    arr.push(comovingDistanceMpc((i / LUT_SIZE) * LUT_Z_MAX, P18));
  }
  return arr;
})();

function fastRedshiftAtChi(chiMpc: number): number {
  if (chiMpc <= 0) return 0;
  let lo = 0;
  let hi = LUT_SIZE;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (CHI_LUT[mid]! <= chiMpc) lo = mid;
    else hi = mid;
  }
  const c0 = CHI_LUT[lo]!;
  const c1 = CHI_LUT[hi]!;
  const frac = c1 > c0 ? (chiMpc - c0) / (c1 - c0) : 0;
  return ((lo + frac) / LUT_SIZE) * LUT_Z_MAX;
}

function gaussian(scale: number): number {
  return (rand() + rand() + rand() + rand() - 2) * scale;
}

function posFromRaDecDist(raDeg: number, decDeg: number, distMpc: number): {
  x: number; y: number; z: number;
} {
  const ra = (raDeg * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  return {
    x: distMpc * Math.cos(dec) * Math.cos(ra),
    y: distMpc * Math.cos(dec) * Math.sin(ra),
    z: distMpc * Math.sin(dec),
  };
}

function posFromRaDecZ(raDeg: number, decDeg: number, z: number): {
  positionMpc: { x: number; y: number; z: number };
  chiMpc: number;
} {
  const chiMpc = comovingDistanceMpc(z, P18);
  return {
    chiMpc,
    positionMpc: posFromRaDecDist(raDeg, decDeg, chiMpc),
  };
}

/**
 * Cited local & regional cosmic landmarks across L4–L10 (0.05 Mpc .. ~350 Mpc).
 * Uncertainties (low/high) are included only where explicitly stated in the cited source.
 */
export const LANDMARK_OBJECTS: CosmicObject[] = [
  {
    id: 'virgo', name: 'কন্যা গুচ্ছ (Virgo)', aliases: ['Virgo Cluster', 'M87 Group'],
    type: 'cluster', evidence: 'observed', boundaryKind: 'physical',
    positionMpc: posFromRaDecDist(187.70, 12.34, 16.5),
    ra: 187.70, dec: 12.34,
    redshift: { value: 0.0036, unit: 'z', method: 'Virgo mean recession' },
    distanceMpc: { value: 16.5, unit: 'Mpc', low: 16.4, high: 16.6, method: 'SBF (ACS Virgo Survey)' },
    radiusMpc: 2.2, massMsun: { value: 1.2e15, unit: 'Msun', low: 1.0e15, high: 1.5e15 },
    summary: 'নিকটতম বৃহৎ গ্যালাক্সি গুচ্ছ (~১,৬৫০ ছায়াপথ, ত্রিখণ্ডিত উপগোষ্ঠী ও কেন্দ্রে M87)।',
    observations: [{
      band: 'Optical (HST ACS)', survey: 'ACS Virgo Cluster Survey', quantity: 'distance',
      value: { value: 16.5, unit: 'Mpc', low: 16.4, high: 16.6, method: 'SBF (ACS Virgo Survey)' },
    }],
    sources: src('Mei et al. 2007 / ACS Virgo Cluster Survey', 'ApJ 655'),
  },
  {
    id: 'lmc', name: 'বৃহৎ ম্যাগেলানিক মেঘ (LMC)', aliases: ['Large Magellanic Cloud'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical',
    positionMpc: posFromRaDecDist(80.894, -69.756, 0.04959),
    ra: 80.894, dec: -69.756,
    distanceMpc: { value: 0.04959, unit: 'Mpc', low: 0.04905, high: 0.05013, method: 'Detached eclipsing binaries' },
    radiusMpc: 0.014,
    summary: 'আকাশগঙ্গার বৃহত্তম উপগ্রহ ছায়াপথ; ট্যারান্টুলা নীহারিকার আবাস।',
    observations: [{
      band: 'Optical (detached eclipsing binaries)', survey: 'Pietrzyński et al. 2019', quantity: 'distance',
      value: { value: 0.04959, unit: 'Mpc', low: 0.04905, high: 0.05013, method: 'Detached eclipsing binaries' },
    }],
    sources: src('Pietrzyński et al. 2019', 'Nature 567'),
  },
  {
    id: 'smc', name: 'ক্ষুদ্র ম্যাগেলানিক মেঘ (SMC)', aliases: ['Small Magellanic Cloud'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical',
    positionMpc: posFromRaDecDist(13.187, -72.829, 0.0624),
    ra: 13.187, dec: -72.829,
    distanceMpc: { value: 0.0624, unit: 'Mpc', low: 0.0614, high: 0.0634, method: 'Detached eclipsing binaries' },
    radiusMpc: 0.007,
    summary: 'আকাশগঙ্গার জোয়ার-প্রভাবিত বামন অনিয়মিত উপগ্রহ ছায়াপথ।',
    sources: src('Graczyk et al. 2020', 'ApJ 904'),
  },
  {
    id: 'm31', name: 'অ্যান্ড্রোমিডা ছায়াপথ (M31)', aliases: ['Andromeda Galaxy', 'M31', 'NGC 224'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical',
    positionMpc: posFromRaDecDist(10.6847, 41.2692, 0.752),
    ra: 10.6847, dec: 41.2692,
    distanceMpc: { value: 0.752, unit: 'Mpc', low: 0.725, high: 0.779, method: 'TRGB / Cepheid compilation' },
    radiusMpc: 0.047,
    summary: 'লোকাল গ্রুপের বৃহত্তম সর্পিল ছায়াপথ (~২.৫ মিলিয়ন আলোকবর্ষ দূরে)।',
    observations: [{
      band: 'Optical/NIR (TRGB/Cepheid)', survey: 'McConnachie 2012', quantity: 'distance',
      value: { value: 0.752, unit: 'Mpc', low: 0.725, high: 0.779, method: 'TRGB / Cepheid compilation' },
    }],
    sources: src('McConnachie 2012', 'AJ 144'),
  },
  {
    id: 'm33', name: 'ট্রায়াঙ্গুলাম ছায়াপথ (M33)', aliases: ['Triangulum Galaxy', 'M33', 'NGC 598'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical',
    positionMpc: posFromRaDecDist(23.462, 30.66, 0.84),
    ra: 23.462, dec: 30.66,
    distanceMpc: { value: 0.84, unit: 'Mpc', low: 0.80, high: 0.88, method: 'TRGB compilation' },
    radiusMpc: 0.018,
    summary: 'লোকাল গ্রুপের তৃতীয় বৃহত্তম সর্পিল ছায়াপথ, দ্রুত তারা-জন্ম অঞ্চল।',
    sources: src('McConnachie 2012', 'AJ 144'),
  },
  {
    id: 'local-group', name: 'লোকাল গ্রুপ (Local Group)', aliases: ['Local Group'],
    type: 'group', evidence: 'observed', boundaryKind: 'model-dependent',
    positionMpc: posFromRaDecDist(10.7, 41.3, 0.4),
    ra: 10.7, dec: 41.3,
    distanceMpc: { value: 0.4, unit: 'Mpc', method: 'Milky Way–M31 barycenter approximation' },
    radiusMpc: 1.5,
    summary: 'আকাশগঙ্গা, অ্যান্ড্রোমিডা ও M33-সহ ৮০+ ছায়াপথের মহাকর্ষীয় গোষ্ঠী; CMB-এর সাপেক্ষে ~৬২০ km/s বেগে ধাবমান।',
    sources: src('McConnachie 2012 / Planck Collaboration', 'AJ 144'),
  },
  {
    id: 'ngc-253', name: 'স্কাল্পটর ছায়াপথ (NGC 253)', aliases: ['Sculptor Galaxy', 'NGC 253'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical', survey: '2MRS',
    positionMpc: posFromRaDecDist(11.888, -25.288, 3.5),
    ra: 11.888, dec: -25.288,
    distanceMpc: { value: 3.5, unit: 'Mpc', method: 'TRGB' },
    radiusMpc: 0.03,
    summary: 'কাউন্সিল অব জায়ান্টস-এর অন্তর্ভুক্ত উজ্জ্বল স্টারবার্স্ট সর্পিল ছায়াপথ।',
    sources: src('Radburn-Smith et al. 2011 / GHOSTS', 'ApJS 195'),
  },
  {
    id: 'ic-342', name: 'IC 342 (গুপ্ত ছায়াপথ)', aliases: ['IC 342', 'Hidden Galaxy'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical',
    positionMpc: posFromRaDecDist(56.702, 68.096, 3.3),
    ra: 56.702, dec: 68.096,
    distanceMpc: { value: 3.3, unit: 'Mpc', method: 'Cepheid / TRGB' },
    radiusMpc: 0.03,
    summary: 'আকাশগঙ্গার ধূলি-পর্দার কাছাকাছি অবস্থিত কাউন্সিল অব জায়ান্টস-এর মুখোমুখি সর্পিল ছায়াপথ।',
    sources: src('Saha et al. 2002 / McCall 2014', 'AJ 124'),
  },
  {
    id: 'm82', name: 'সিগার ছায়াপথ (M82)', aliases: ['Cigar Galaxy', 'M82', 'NGC 3034'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical',
    positionMpc: posFromRaDecDist(148.968, 69.680, 3.6),
    ra: 148.968, dec: 69.680,
    distanceMpc: { value: 3.6, unit: 'Mpc', method: 'TRGB' },
    radiusMpc: 0.015,
    summary: 'M81-এর সাথে মহাকর্ষীয় মিথস্ক্রিয়ায় সৃষ্ট প্রবল স্টারবার্স্ট ছায়াপথ।',
    sources: src('Dalcanton et al. 2009 / ANGST', 'ApJS 183'),
  },
  {
    id: 'm81', name: 'বোডের ছায়াপথ (M81)', aliases: ['Bode\'s Galaxy', 'M81', 'NGC 3031'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical', survey: '2MRS',
    positionMpc: posFromRaDecDist(148.888, 69.065, 3.63),
    ra: 148.888, dec: 69.065,
    distanceMpc: { value: 3.63, unit: 'Mpc', method: 'Cepheid / TRGB' },
    radiusMpc: 0.03,
    summary: 'M81 গোষ্ঠী ও কাউন্সিল অব জায়ান্টস-এর প্রধান বিশাল সর্পিল ছায়াপথ।',
    sources: src('Gerke et al. 2011 / EDD', 'ApJ 743'),
  },
  {
    id: 'centaurus-a', name: 'সেন্টরাস এ (NGC 5128)', aliases: ['Centaurus A', 'NGC 5128'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical', survey: '2MRS',
    positionMpc: posFromRaDecDist(201.365, -43.019, 3.8),
    ra: 201.365, dec: -43.019,
    distanceMpc: { value: 3.8, unit: 'Mpc', method: 'TRGB / Mira / Cepheid consensus' },
    radiusMpc: 0.04,
    summary: 'নিকটতম সক্রিয় রেডিও ছায়াপথ ও আপেক্ষিক জেটযুক্ত অতিভারী কৃষ্ণগহ্বর কেন্দ্র।',
    sources: src('Harris et al. 2010', 'PASA 27'),
  },
  {
    id: 'm83', name: 'সাউদার্ন পিনহুইল (M83)', aliases: ['Southern Pinwheel', 'M83', 'NGC 5236'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical',
    positionMpc: posFromRaDecDist(204.254, -29.866, 4.66),
    ra: 204.254, dec: -29.866,
    distanceMpc: { value: 4.66, unit: 'Mpc', method: 'Cepheid / TRGB' },
    radiusMpc: 0.028,
    summary: 'কাউন্সিল অব জায়ান্টস-এর অংশ, সেন্টরাস এ গোষ্ঠীর উজ্জ্বল বার-স্পাইরাল ছায়াপথ।',
    sources: src('Saha et al. 2006 / McCall 2014', 'ApJS 165'),
  },
  {
    id: 'local-sheet', name: 'লোকাল শিট ও কাউন্সিল অব জায়ান্টস', aliases: ['Local Sheet', 'Council of Giants'],
    type: 'group', evidence: 'reconstructed', boundaryKind: 'model-dependent',
    positionMpc: posFromRaDecDist(175, 15, 3.5),
    ra: 175, dec: 15,
    distanceMpc: { value: 3.5, unit: 'Mpc', method: 'Local Volume planar distribution' },
    radiusMpc: 5.2,
    summary: 'প্রায় ৩৪ মিলিয়ন আলোকবর্ষ (~১০.৪ Mpc) চওড়া সমতল ছায়াপথ-স্তর; লোকাল ভয়েডের প্রান্তে গঠিত।',
    sources: src('McCall 2014 / Tully et al. 2008', 'MNRAS 440'),
  },
  {
    id: 'fornax-cluster', name: 'ফর্নাক্স গুচ্ছ (Fornax)', aliases: ['Fornax Cluster', 'Abell S0373'],
    type: 'cluster', evidence: 'observed', boundaryKind: 'model-dependent',
    positionMpc: posFromRaDecDist(54.62, -35.45, 20.0),
    ra: 54.62, dec: -35.45,
    redshift: { value: 0.0046, unit: 'z', method: 'Fornax Cluster mean redshift' },
    distanceMpc: { value: 20.0, unit: 'Mpc', method: 'SBF / Fornax ACS' },
    radiusMpc: 2.0,
    massMsun: { value: 7.0e13, unit: 'Msun', method: 'Order-of-magnitude cluster estimate' },
    summary: 'দক্ষিণ আকাশের নিকটতম অন্যতম সমৃদ্ধ ছায়াপথ গুচ্ছ; ভৌত ব্যাস ~২ Mpc।',
    sources: src('Jordán et al. 2007 / ACS Fornax Cluster Survey', 'ApJS 169'),
  },
  {
    id: 'local-void', name: 'লোকাল ভয়েড (Local Void)', aliases: ['Local Void'],
    type: 'void', evidence: 'reconstructed', boundaryKind: 'model-dependent',
    positionMpc: posFromRaDecDist(285, 18, 30),
    ra: 285, dec: 18,
    distanceMpc: { value: 30, unit: 'Mpc', method: 'Cosmicflows velocity-field void center' },
    radiusMpc: 25,
    summary: 'লোকাল শিটের পাশেই বিস্তৃত মহাশূন্যতা যা ~২৫৯–২৬০ km/s বেগে স্থানীয় প্রবাহকে ঠেলে দেয়।',
    sources: src('Tully et al. 2019 / Cosmicflows-4', 'ApJ 880'),
  },
  {
    id: 'hydra-centaurus', name: 'হাইড্রা–সেন্টরাস সুপারক্লাস্টার', aliases: ['Hydra-Centaurus Supercluster'],
    type: 'supercluster', evidence: 'observed', boundaryKind: 'model-dependent',
    positionMpc: posFromRaDecDist(165, -30, 48),
    ra: 165, dec: -30,
    redshift: { value: 0.011, unit: 'z', method: 'Hydra & Centaurus cluster redshifts' },
    distanceMpc: { value: 48, unit: 'Mpc', method: 'Cosmicflows-4' },
    radiusMpc: 22,
    summary: 'কন্যা সুপারক্লাস্টারের নিকটতম প্রতিবেশী, গ্রেট অ্যাট্র্যাক্টর প্রবাহ-অববাহিকার প্রধান অংশ।',
    sources: src('Tully et al. 2014 / Cosmicflows-4', 'Nature 513'),
  },
  {
    id: 'laniakea', name: 'লানিয়াকিয়া সুপারক্লাস্টার (Laniakea)', aliases: ['Laniakea', 'Local Supercluster Complex'],
    type: 'supercluster', evidence: 'reconstructed', boundaryKind: 'flow-defined',
    positionMpc: posFromRaDecDist(185, -32, 55),
    ra: 185, dec: -32,
    distanceMpc: { value: 55, unit: 'Mpc', method: 'Watershed basin centroid' },
    radiusMpc: 80,
    massMsun: { value: 1.0e17, unit: 'Msun', confidence: 0.4 },
    summary: 'বেগ-জলবিভাজিকা (velocity watershed) দ্বারা সংজ্ঞায়িত ~১৬০ Mpc বিস্তৃত অববাহিকা; ভৌত সীমানা নয়।',
    sources: src('Tully et al. 2014 / Cosmicflows-4', 'Nature 513'),
  },
  {
    id: 'ga', name: 'গ্রেট অ্যাট্র্যাক্টর / নর্মা (Abell 3627)', aliases: ['Great Attractor', 'Norma Cluster', 'Abell 3627'],
    type: 'supercluster', evidence: 'reconstructed', boundaryKind: 'flow-defined',
    positionMpc: posFromRaDecDist(243.8, -60.9, 65),
    ra: 243.8, dec: -60.9,
    redshift: { value: 0.016, unit: 'z', method: 'Norma Cluster Abell 3627' },
    distanceMpc: { value: 65, unit: 'Mpc', method: 'Flow-field inference (ZoA region)' },
    radiusMpc: 25,
    summary: 'Zone of Avoidance-এ আংশিক লুকানো (b ≈ -7°) প্রবাহ-আকর্ষণ কেন্দ্র ও নর্মা গুচ্ছ অঞ্চল।',
    sources: src('Woudt et al. 2008 / Cosmicflows-4', 'MNRAS 383'),
  },
  {
    id: 'perseus-pisces', name: 'পার্সিয়াস–পাইসিস সুপারক্লাস্টার', aliases: ['Perseus-Pisces Supercluster', 'Abell 426'],
    type: 'supercluster', evidence: 'observed', boundaryKind: 'model-dependent',
    positionMpc: posFromRaDecDist(49.9, 41.5, 70),
    ra: 49.9, dec: 41.5,
    redshift: { value: 0.018, unit: 'z', method: 'Perseus Cluster redshifts' },
    distanceMpc: { value: 70, unit: 'Mpc', method: 'Redshift / Tully-Fisher' },
    radiusMpc: 30,
    summary: 'উত্তর-দক্ষিণ আকাশ জুড়ে বিস্তৃত দীর্ঘ ফিলামেন্ট ও পার্সিয়াস গুচ্ছের আবাস।',
    sources: src('Haynes & Giovanelli 1986 / Cosmicflows-4', 'ApJ 306'),
  },
  {
    id: 'coma', name: 'কোমা গুচ্ছ (Coma / Abell 1656)', aliases: ['Coma Cluster', 'Abell 1656'],
    type: 'cluster', evidence: 'observed', boundaryKind: 'physical', survey: 'SDSS DR17',
    positionMpc: posFromRaDecDist(194.95, 27.98, 99),
    ra: 194.95, dec: 27.98,
    redshift: { value: 0.0231, unit: 'z', method: 'SDSS spectroscopic' },
    distanceMpc: { value: 99, unit: 'Mpc', method: 'Redshift / SBF' },
    radiusMpc: 2.5,
    summary: 'প্রাথমিক ডার্ক ম্যাটার প্রমাণের (Zwicky 1933) ঐতিহাসিক ~১,০০০+ ছায়াপথের গুচ্ছ।',
    sources: src('Colless & Dunn 1996 / SDSS', 'ApJ 458'),
  },
  {
    id: 'cfa2-great-wall', name: 'CfA2 গ্রেট ওয়াল (Coma Wall)', aliases: ['CfA2 Great Wall', 'Coma Great Wall'],
    type: 'great-wall', evidence: 'observed', boundaryKind: 'model-dependent',
    positionMpc: posFromRaDecZ(195, 28, 0.024).positionMpc,
    ra: 195, dec: 28,
    redshift: { value: 0.024, unit: 'z', method: 'CfA2 Redshift Survey' },
    distanceMpc: { value: posFromRaDecZ(195, 28, 0.024).chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
    radiusMpc: 110,
    summary: '১৯৮৯ সালে Geller ও Huchra কর্তৃক আবিষ্কৃত প্রথম বৃহৎ মহাজাগতিক প্রাচীর (~২২০ Mpc দীর্ঘ)।',
    sources: src('Geller & Huchra 1989', 'Science 246'),
  },
  {
    id: 'hercules-supercluster', name: 'হারকিউলিস সুপারক্লাস্টার (Abell 2151)', aliases: ['Hercules Supercluster', 'Abell 2151'],
    type: 'supercluster', evidence: 'observed', boundaryKind: 'model-dependent', survey: 'DESI DR1',
    positionMpc: posFromRaDecZ(241.3, 17.7, 0.037).positionMpc,
    ra: 241.3, dec: 17.7,
    redshift: { value: 0.037, unit: 'z', method: 'Abell 2151 spectroscopic' },
    distanceMpc: { value: posFromRaDecZ(241.3, 17.7, 0.037).chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
    radiusMpc: 30,
    massMsun: { value: 2.1e15, unit: 'Msun', low: 1.9e15, high: 2.3e15 },
    summary: 'সর্পিল-সমৃদ্ধ ছায়াপথ গুচ্ছ নিয়ে গঠিত ~১৬০ Mpc দূরত্বের সুপারক্লাস্টার।',
    sources: src('Barmby & Huchra 1998', 'AJ 115'),
  },
  {
    id: 'shapley', name: 'শ্যাপলি সুপারক্লাস্টার (Shapley)', aliases: ['Shapley Supercluster', 'Shapley Concentration'],
    type: 'supercluster', evidence: 'observed', boundaryKind: 'model-dependent',
    positionMpc: posFromRaDecZ(202.0, -31.5, 0.048).positionMpc,
    ra: 202.0, dec: -31.5,
    redshift: { value: 0.048, unit: 'z', method: 'Shapley Supercluster Survey' },
    distanceMpc: { value: posFromRaDecZ(202.0, -31.5, 0.048).chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
    radiusMpc: 40,
    massMsun: { value: 1.0e16, unit: 'Msun', low: 7e15, high: 1.3e16 },
    summary: 'স্থানীয় মহাবিশ্বের (z < 0.1) বৃহত্তম মহাকর্ষীয়ভাবে সমৃদ্ধ ভর-ঘনীভবন।',
    sources: src('Raychaudhury 1989 / Shapley Supercluster Survey', 'Nature 342'),
  },
  {
    id: 'boötes-void', name: 'বুটস ভয়েড (Boötes Void)', aliases: ['Boötes Void', 'Great Nothing'],
    type: 'void', evidence: 'observed', boundaryKind: 'physical',
    positionMpc: posFromRaDecDist(222.5, 46.0, 215),
    ra: 222.5, dec: 46.0,
    redshift: { value: 0.052, unit: 'z', method: 'Optical redshift survey' },
    distanceMpc: { value: 215, unit: 'Mpc', method: 'Redshift center' },
    radiusMpc: 50,
    summary: 'প্রায় ৩৩০ মিলিয়ন আলোকবর্ষ ব্যাসের বিখ্যাত বৃহৎ মহাশূন্যতা (অতি স্বল্প ছায়াপথ)।',
    sources: src('Kirshner et al. 1981 / SDSS', 'ApJ 248'),
  },
  {
    id: 'dipole-repeller', name: 'ডাইপোল রিপেলার (Dipole Repeller)', aliases: ['Dipole Repeller'],
    type: 'void', evidence: 'reconstructed', boundaryKind: 'flow-defined',
    positionMpc: posFromRaDecZ(158.0, -16.0, 0.053).positionMpc,
    ra: 158.0, dec: -16.0,
    redshift: { value: 0.053, unit: 'z', method: 'Cosmicflows velocity-field dipole' },
    distanceMpc: { value: posFromRaDecZ(158.0, -16.0, 0.053).chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
    radiusMpc: 95,
    summary: 'শ্যাপলি আকর্ষকের বিপরীত দিকে অবস্থিত প্রবাহ-সংজ্ঞায়িত নিম্ন-ঘনত্ব অঞ্চল যা স্থানীয় বেগে ঠেলা দেয়।',
    sources: src('Hoffman et al. 2017', 'Nature Astronomy 1'),
  },
  {
    id: 'vela-supercluster', name: 'ভেলা সুপারক্লাস্টার (Vela)', aliases: ['Vela Supercluster'],
    type: 'supercluster', evidence: 'observed', boundaryKind: 'model-dependent',
    positionMpc: posFromRaDecZ(158.0, -51.0, 0.062).positionMpc,
    ra: 158.0, dec: -51.0,
    redshift: { value: 0.062, unit: 'z', method: 'AAOmega spectroscopic ZoA survey' },
    distanceMpc: { value: posFromRaDecZ(158.0, -51.0, 0.062).chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
    radiusMpc: 55,
    summary: 'আকাশগঙ্গার ধূলি-পর্দার (Zone of Avoidance) পেছনে শনাক্ত বৃহৎ সুপারক্লাস্টার।',
    sources: src('Kraan-Korteweg et al. 2017', 'MNRAS 466'),
  },
  {
    id: 'horologium-reticulum', name: 'হোরোলজিয়াম–রেটিকুলাম সুপারক্লাস্টার', aliases: ['Horologium-Reticulum Supercluster', 'HRS'],
    type: 'supercluster', evidence: 'observed', boundaryKind: 'model-dependent',
    positionMpc: posFromRaDecZ(49.75, -50.03, 0.065).positionMpc,
    ra: 49.75, dec: -50.03,
    redshift: { value: 0.065, unit: 'z', method: '2dF / Abell cluster redshifts' },
    distanceMpc: { value: posFromRaDecZ(49.75, -50.03, 0.065).chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
    radiusMpc: 75,
    summary: '৩০+ ছায়াপথ গুচ্ছ নিয়ে গঠিত দক্ষিণ আকাশের অন্যতম বৃহৎ সুপারক্লাস্টার।',
    sources: src('Fleenor et al. 2005', 'AJ 130'),
  },
  {
    id: 'ngc-4258', name: 'NGC 4258 (M106 · মেগামেজার H₀)', aliases: ['M106', 'NGC 4258'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical', survey: '2MRS',
    positionMpc: posFromRaDecDist(184.740, 47.304, 7.576),
    ra: 184.740, dec: 47.304,
    redshift: { value: 0.001494, unit: 'z', method: '2MRS optical/HI' },
    distanceMpc: { value: 7.576, unit: 'Mpc', low: 7.464, high: 7.688, method: 'H2O megamaser geometry (Reid+2019)' },
    radiusMpc: 0.02,
    summary: 'জ্যামিতিক ওয়াটার-মেজার দূরত্ব-ভিত্তিক H₀ ক্যালিব্রেশন গ্যালাক্সি।',
    sources: src('Reid et al. 2019 / 2MRS', 'ApJ 886'),
  },
  {
    id: 'ngc-4993', name: 'NGC 4993 (GW170817 আতুরঘর)', aliases: ['NGC 4993', 'GW170817 Host'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical', survey: '2MRS',
    positionMpc: posFromRaDecZ(197.449, -23.384, 0.009727).positionMpc,
    ra: 197.449, dec: -23.384,
    redshift: { value: 0.009727, unit: 'z', method: '2MRS spectroscopic' },
    distanceMpc: { value: posFromRaDecZ(197.449, -23.384, 0.009727).chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
    radiusMpc: 0.02,
    summary: 'প্রথম বাইনারি নিউট্রন-তারা মহাকর্ষীয় তরঙ্গ ও কিলোনোভার (GW170817) আবাস গ্যালাক্সি।',
    sources: src('Huchra et al. 2012 (2MRS) / Abbott et al. 2017', 'Nature 551'),
  },
  {
    id: 'ngc-1275', name: 'NGC 1275 (Perseus A / Abell 426 BCG)', aliases: ['Perseus A', 'NGC 1275', '3C 84'],
    type: 'galaxy', evidence: 'observed', boundaryKind: 'physical', survey: '2MRS',
    positionMpc: posFromRaDecZ(49.951, 41.512, 0.01756).positionMpc,
    ra: 49.951, dec: 41.512,
    redshift: { value: 0.01756, unit: 'z', method: '2MRS spectroscopic' },
    distanceMpc: { value: posFromRaDecZ(49.951, 41.512, 0.01756).chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
    radiusMpc: 0.05,
    summary: 'পার্সিয়াস গুচ্ছের কেন্দ্রীয় দৈত্যাকার রেডিও ছায়াপথ।',
    sources: src('Huchra et al. 2012 (2MRS)', 'ApJS 199'),
  },
  {
    id: 'abell-2029', name: 'Abell 2029 (SDSS DR17 · BCG IC 1101)', aliases: ['Abell 2029', 'IC 1101'],
    type: 'cluster', evidence: 'observed', boundaryKind: 'physical', survey: 'SDSS DR17',
    positionMpc: posFromRaDecZ(227.734, 5.744, 0.0767).positionMpc,
    ra: 227.734, dec: 5.744,
    redshift: { value: 0.0767, unit: 'z', method: 'SDSS DR17 spectroscopic' },
    distanceMpc: { value: posFromRaDecZ(227.734, 5.744, 0.0767).chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
    radiusMpc: 3.0,
    summary: 'অতিকায় কেন্দ্রীয় উপবৃত্তাকার ছায়াপথ IC 1101-সমৃদ্ধ z ≈ 0.077 গুচ্ছ।',
    sources: src('Abdurro\'uf et al. 2022 / SDSS DR17', 'ApJS 259'),
  },
  {
    id: 'abell-2142', name: 'Abell 2142 (SDSS DR17)', aliases: ['Abell 2142'],
    type: 'cluster', evidence: 'observed', boundaryKind: 'physical', survey: 'SDSS DR17',
    positionMpc: posFromRaDecZ(239.583, 27.229, 0.0909).positionMpc,
    ra: 239.583, dec: 27.229,
    redshift: { value: 0.0909, unit: 'z', method: 'SDSS DR17 spectroscopic' },
    distanceMpc: { value: posFromRaDecZ(239.583, 27.229, 0.0909).chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
    radiusMpc: 3.0,
    summary: 'এক্স-রে কোল্ড-ফ্রন্ট শক-সমৃদ্ধ বৃহৎ সংঘর্ষ গুচ্ছ।',
    sources: src('Abdurro\'uf et al. 2022 / SDSS DR17', 'ApJS 259'),
  },
];

/**
 * Large-scale structures spanning the full Observable Universe (L11–L12, up to ~14.25 Gpc / 93 Gly).
 * Coordinates use Planck18 comoving distance chi(z) from published sky positions.
 */
export const OBSERVABLE_LANDMARKS: CosmicObject[] = (() => {
  const southPole = posFromRaDecZ(25, -80, 0.04);
  const piscesCetus = posFromRaDecZ(15, -18, 0.06);
  const sloan = posFromRaDecZ(180, 3, 0.073);
  const kbc = posFromRaDecZ(210, 28, 0.07);
  const eridanus = posFromRaDecZ(48.77, -19.58, 0.22);
  const saraswati = posFromRaDecZ(354.42, 0.27, 0.28);
  const bullet = posFromRaDecZ(104.66, -55.95, 0.296);
  const abell2744 = posFromRaDecZ(3.58, -30.39, 0.308);
  const boss = posFromRaDecZ(165, 45, 0.47);
  const giantArc = posFromRaDecZ(225, 14, 0.802);
  const bigRing = posFromRaDecZ(215, 30, 0.802);
  const elGordo = posFromRaDecZ(15.72, -49.26, 0.870);
  const hugeLqg = posFromRaDecZ(162, 14, 1.27);
  const herculesCrb = posFromRaDecZ(248, 36, 1.85);
  const cosmicDawn = posFromRaDecZ(150, 2.2, 6.3);
  const gnZ11 = posFromRaDecZ(189.106, 62.242, 10.603);
  const jadesZ14 = posFromRaDecZ(53.08294, -27.85563, 14.32);
  const c273 = posFromRaDecZ(187.278, 2.052, 0.1583);
  const abell2218 = posFromRaDecZ(248.966, 66.211, 0.171);
  const abell1689 = posFromRaDecZ(197.875, -1.342, 0.183);
  const abell2163 = posFromRaDecZ(243.892, -6.124, 0.203);
  const rxj1347 = posFromRaDecZ(206.878, -11.753, 0.451);
  const ton618 = posFromRaDecZ(187.104, 31.477, 2.219);
  const sdssJ0100 = posFromRaDecZ(15.054, 28.040, 6.30);
  const sdssJ1148 = posFromRaDecZ(177.069, 52.864, 6.419);
  const ulasJ1342 = posFromRaDecZ(205.534, 9.477, 7.5413);

  return [
    {
      id: 'south-pole-wall',
      name: 'South Pole Wall',
      aliases: ['সাউথ পোল ওয়াল'],
      type: 'great-wall',
      evidence: 'reconstructed',
      boundaryKind: 'flow-defined',
      positionMpc: southPole.positionMpc,
      ra: 25,
      dec: -80,
      redshift: { value: 0.04, unit: 'z', method: 'Cosmicflows-3 flow reconstruction' },
      distanceMpc: { value: southPole.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 210,
      summary: 'দক্ষিণ খ-মেরু ও Zone of Avoidance জুড়ে প্রসারিত ~৪২০ Mpc দীর্ঘ ছায়াপথ-প্রাচীর।',
      sources: src('Pomarède et al. 2020 (ApJ)', 'CF3'),
    },
    {
      id: 'pisces-cetus-complex',
      name: 'Pisces–Cetus Supercluster Complex',
      aliases: ['পাইসিস–সিটাস কমপ্লেক্স'],
      type: 'supercluster',
      evidence: 'observed',
      boundaryKind: 'model-dependent',
      positionMpc: piscesCetus.positionMpc,
      ra: 15,
      dec: -18,
      redshift: { value: 0.06, unit: 'z', method: 'Abell cluster redshifts' },
      distanceMpc: { value: piscesCetus.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 150,
      summary: 'প্রায় ১ বিলিয়ন আলোকবর্ষ দীর্ঘ সুপারক্লাস্টার শৃঙ্খল—আমাদের ল্যানিয়াকিয়ার পার্শ্ববর্তী বৃহৎ কাঠামো।',
      sources: src('Tully 1987 (ApJ)', 'Abell'),
    },
    {
      id: 'sloan-great-wall',
      name: 'Sloan Great Wall',
      aliases: ['স্লোয়ান গ্রেট ওয়াল', 'SGW'],
      type: 'great-wall',
      evidence: 'observed',
      boundaryKind: 'model-dependent',
      survey: 'SDSS DR17',
      positionMpc: sloan.positionMpc,
      ra: 180,
      dec: 3,
      redshift: { value: 0.073, unit: 'z', method: 'SDSS spectroscopic' },
      distanceMpc: { value: sloan.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 210,
      summary: 'SDSS জরিপে আবিষ্কৃত ~৪২০ Mpc (~১.৩৮ বিলিয়ন আলোকবর্ষ) দীর্ঘ মহাজাগতিক প্রাচীর।',
      sources: src('Gott et al. 2005 / SDSS', 'SDSS'),
    },
    {
      id: 'kbc-void',
      name: 'KBC Void (স্থানীয় মহাশূন্যতা)',
      aliases: ['Keenan-Barger-Cowie Void'],
      type: 'void',
      evidence: 'reconstructed',
      boundaryKind: 'model-dependent',
      positionMpc: kbc.positionMpc,
      ra: 210,
      dec: 28,
      redshift: { value: 0.07, unit: 'z', method: 'NIR luminosity density' },
      distanceMpc: { value: kbc.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 300,
      summary: 'স্থানীয় মহাবিশ্বকে বেষ্টনকারী ~৬০০ Mpc ব্যাসার্ধের সম্ভাব্য নিম্ন-ঘনত্ব অঞ্চল।',
      sources: src('Keenan, Barger & Cowie 2013', 'ApJ 775'),
    },
    {
      id: 'eridanus-supervoid',
      name: 'Eridanus Supervoid / CMB Cold Spot',
      aliases: ['ইরিডানাস সুপারভয়েড', 'CMB Cold Spot'],
      type: 'void',
      evidence: 'reconstructed',
      boundaryKind: 'model-dependent',
      positionMpc: eridanus.positionMpc,
      ra: 48.77,
      dec: -19.58,
      redshift: { value: 0.22, unit: 'z', method: 'WISE-2MASS-DES photo-z underdensity' },
      distanceMpc: { value: eridanus.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 260,
      summary: 'CMB-এর বিখ্যাত শীতল বিন্দুর (Cold Spot) দিকের বৃহৎ সুপারভয়েড কমপ্লেক্স।',
      sources: src('Szapudi et al. 2015 / Kovács et al. 2022', 'MNRAS 510'),
    },
    {
      id: 'saraswati-supercluster',
      name: 'Saraswati Supercluster',
      aliases: ['সরস্বতী সুপারক্লাস্টার'],
      type: 'supercluster',
      evidence: 'observed',
      boundaryKind: 'model-dependent',
      survey: 'SDSS DR17',
      positionMpc: saraswati.positionMpc,
      ra: 354.42,
      dec: 0.27,
      redshift: { value: 0.28, unit: 'z', method: 'SDSS Stripe 82 spectroscopic' },
      distanceMpc: { value: saraswati.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 100,
      summary: 'z ≈ 0.28-এ অবস্থিত ~২০০ Mpc বিস্তৃত বিশাল প্রাচীর-সদৃশ সুপারক্লাস্টার (~৪৩টি গুচ্ছ)।',
      sources: src('Bagchi et al. 2017', 'ApJ 844'),
    },
    {
      id: 'bullet-cluster',
      name: 'Bullet Cluster (1E 0657-56)',
      aliases: ['বুলেট ক্লাস্টার', '1E 0657-56'],
      type: 'cluster',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'Planck PSZ2',
      positionMpc: bullet.positionMpc,
      ra: 104.66,
      dec: -55.95,
      redshift: { value: 0.296, unit: 'z', method: 'Chandra / HST weak lensing' },
      distanceMpc: { value: bullet.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 3.0,
      summary: 'দুটি গুচ্ছের সংঘর্ষে গ্যাস ও ডার্ক ম্যাটার বিভাজনের প্রত্যক্ষ প্রমাণবাহী ক্লাস্টার।',
      sources: src('Clowe et al. 2006', 'ApJ 648'),
    },
    {
      id: 'abell-2744',
      name: 'Abell 2744 (প্যান্ডোরার গুচ্ছ)',
      aliases: ['Pandora\'s Cluster', 'Abell 2744'],
      type: 'cluster',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'Planck PSZ2',
      positionMpc: abell2744.positionMpc,
      ra: 3.58,
      dec: -30.39,
      redshift: { value: 0.308, unit: 'z', method: 'JWST UNCOVER / HST Frontier Fields' },
      distanceMpc: { value: abell2744.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 3.2,
      summary: 'চারটি গুচ্ছের মহা-সংঘর্ষ ও শক্তিশালী মহাকর্ষীয় লেন্সিং-সমৃদ্ধ প্যান্ডোরা ক্লাস্টার।',
      sources: src('Merten et al. 2011 / JWST UNCOVER', 'MNRAS 417'),
    },
    {
      id: 'boss-great-wall',
      name: 'BOSS Great Wall',
      aliases: ['বস গ্রেট ওয়াল'],
      type: 'great-wall',
      evidence: 'observed',
      boundaryKind: 'model-dependent',
      survey: 'SDSS DR17',
      positionMpc: boss.positionMpc,
      ra: 165,
      dec: 45,
      redshift: { value: 0.47, unit: 'z', method: 'SDSS-III BOSS' },
      distanceMpc: { value: boss.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 160,
      summary: 'z ≈ 0.47-এ চারটি সুপারক্লাস্টারের সংযুক্ত মহাজাগতিক প্রাচীর।',
      sources: src('Lietzen et al. 2016 (A&A)', 'BOSS'),
    },
    {
      id: 'giant-arc',
      name: 'The Giant Arc',
      aliases: ['জায়ান্ট আর্ক'],
      type: 'great-wall',
      evidence: 'observed',
      boundaryKind: 'model-dependent',
      survey: 'DESI DR1',
      positionMpc: giantArc.positionMpc,
      ra: 225,
      dec: 14,
      redshift: { value: 0.802, unit: 'z', method: 'Mg II quasar absorption' },
      distanceMpc: { value: giantArc.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 500,
      summary: 'SDSS কোয়াসার বর্ণালীতে শনাক্ত ~১ Gpc বিস্তৃত অর্ধচন্দ্রাকৃতি কাঠামো (পরিসংখ্যানগত তাৎপর্য নিয়ে গবেষণা চলমান)।',
      sources: src('Lopez et al. 2022 (MNRAS)', 'SDSS DR16'),
    },
    {
      id: 'big-ring',
      name: 'The Big Ring (বিগ রিং)',
      aliases: ['বিগ রিং', 'Big Ring'],
      type: 'great-wall',
      evidence: 'observed',
      boundaryKind: 'model-dependent',
      survey: 'DESI DR1',
      positionMpc: bigRing.positionMpc,
      ra: 215,
      dec: 30,
      redshift: { value: 0.802, unit: 'z', method: 'Mg II quasar absorption' },
      distanceMpc: { value: bigRing.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 200,
      summary: 'z ≈ 0.80-এ Giant Arc-এর নিকটবর্তী ~৪০০ Mpc ব্যাসের বলয়-সদৃশ কোয়াসার শোষণ কাঠামো।',
      sources: src('Lopez et al. 2024', 'JCAP 07'),
    },
    {
      id: 'el-gordo',
      name: 'El Gordo (ACT-CL J0102-4915)',
      aliases: ['এল গোর্দো', 'ACT-CL J0102-4915'],
      type: 'cluster',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'Planck PSZ2',
      positionMpc: elGordo.positionMpc,
      ra: 15.72,
      dec: -49.26,
      redshift: { value: 0.870, unit: 'z', method: 'SZ / JWST PEARLS / Chandra' },
      distanceMpc: { value: elGordo.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 3.5,
      summary: 'দূরবর্তী মহাবিশ্বের (z ≈ 0.87) অন্যতম ভরবহুল সংঘর্ষরত গ্যালাক্সি গুচ্ছ।',
      sources: src('Menanteau et al. 2012 / JWST PEARLS', 'ApJ 748'),
    },
    {
      id: 'huge-lqg',
      name: 'Huge-LQG (U1.27)',
      aliases: ['হিউজ এলকিউজি', 'U1.27'],
      type: 'great-wall',
      evidence: 'observed',
      boundaryKind: 'model-dependent',
      survey: 'DESI DR1',
      positionMpc: hugeLqg.positionMpc,
      ra: 162,
      dec: 14,
      redshift: { value: 1.27, unit: 'z', method: 'SDSS DR7QSO' },
      distanceMpc: { value: hugeLqg.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 620,
      summary: '৭৩টি কোয়াসারের ~১.২ Gpc বিস্তৃত গোষ্ঠী; বৃহৎ-স্কেল সমরূপতার সীমা পরীক্ষায় ব্যবহৃত।',
      sources: src('Clowes et al. 2013 (MNRAS)', 'SDSS DR7'),
    },
    {
      id: 'hercules-crb-wall',
      name: 'Hercules–Corona Borealis Great Wall',
      aliases: ['হারকিউলিস–করোনা বোরিয়ালিস ওয়াল'],
      type: 'great-wall',
      evidence: 'observed',
      boundaryKind: 'model-dependent',
      positionMpc: herculesCrb.positionMpc,
      ra: 248,
      dec: 36,
      redshift: { value: 1.85, unit: 'z', method: 'Gamma-ray burst clustering' },
      distanceMpc: { value: herculesCrb.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 1500,
      summary: 'হারকিউলিস, করোনা বোরিয়ালিস, বুটিস ও ড্রাকো জুড়ে ~১০ বিলিয়ন আলোকবর্ষ (~৩ Gpc) বিস্তৃত Swift BAT/Fermi GBM গামা-রে বার্স্ট ক্লাস্টারিং কাঠামো (সিলেকশন-বায়াস/p-value বিতর্কিত)।',
      sources: src('Horváth et al. 2014, 2020 (A&A / MNRAS)', 'Swift/Fermi'),
    },
    {
      id: 'cosmic-dawn-protocluster',
      name: 'Cosmic Dawn Protocluster (COSMOS z≈6.3)',
      aliases: ['কসমিক ডন প্রোটোক্লাস্টার'],
      type: 'cluster',
      evidence: 'observed',
      boundaryKind: 'physical',
      positionMpc: cosmicDawn.positionMpc,
      ra: 150,
      dec: 2.2,
      redshift: { value: 6.3, unit: 'z', method: 'Spectroscopic Lyman-alpha' },
      distanceMpc: { value: cosmicDawn.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 45,
      summary: 'বিগ ব্যাং-এর ~৯০০ মিলিয়ন বছর পরের আদি গ্যালাক্সি প্রোটোক্লাস্টার।',
      sources: src('COSMOS / JWST Survey', 'DR1'),
    },
    {
      id: 'gn-z11',
      name: 'GN-z11 (z=10.6 আদি গ্যালাক্সি)',
      aliases: ['GN-z11', 'GOODS-N z11'],
      type: 'galaxy',
      evidence: 'observed',
      boundaryKind: 'physical',
      positionMpc: gnZ11.positionMpc,
      ra: 189.106,
      dec: 62.242,
      redshift: { value: 10.603, unit: 'z', method: 'JWST NIRSpec spectroscopic' },
      distanceMpc: { value: gnZ11.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      summary: 'বিগ ব্যাং-এর ~৪৩০ মিলিয়ন বছর পরের অত্যন্ত উজ্জ্বল আদি ছায়াপথ।',
      sources: src('Bunker et al. 2023 / JWST JADES', 'A&A 677'),
    },
    {
      id: 'jades-gs-z14-0',
      name: 'JADES-GS-z14-0 (আদিতম গ্যালাক্সি)',
      aliases: ['JADES z14'],
      type: 'galaxy',
      evidence: 'observed',
      boundaryKind: 'physical',
      positionMpc: jadesZ14.positionMpc,
      ra: 53.08294,
      dec: -27.85563,
      redshift: { value: 14.32, unit: 'z', method: 'JWST NIRSpec spectroscopic break' },
      distanceMpc: { value: jadesZ14.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      summary: 'JWST দ্বারা বর্ণালীগতভাবে নিশ্চিত z ≈ 14.32-এর আদি গ্যালাক্সি (~২৯০ মিলিয়ন বছর পরের মহাবিশ্ব)।',
      sources: src('Carniani et al. 2024 / JWST JADES', 'Nature'),
    },
    {
      id: '3c-273',
      name: '3C 273 (প্রথম শনাক্ত কোয়াসার)',
      aliases: ['3C 273', 'PG 1226+023'],
      type: 'galaxy',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'SDSS DR17',
      positionMpc: c273.positionMpc,
      ra: 187.278,
      dec: 2.052,
      redshift: { value: 0.1583, unit: 'z', method: 'Optical / SDSS spectroscopic' },
      distanceMpc: { value: c273.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      summary: '১৯৬৩ সালে শনাক্ত ইতিহাসের প্রথম কোয়াসার (z ≈ 0.158)।',
      sources: src('Schmidt 1963 / SDSS DR17', 'Nature 197'),
    },
    {
      id: 'abell-2218',
      name: 'Abell 2218 (PSZ2 লেন্সিং গুচ্ছ)',
      aliases: ['Abell 2218', 'PSZ2 G097.72+38.12'],
      type: 'cluster',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'Planck PSZ2',
      positionMpc: abell2218.positionMpc,
      ra: 248.966,
      dec: 66.211,
      redshift: { value: 0.171, unit: 'z', method: 'Optical / SZ' },
      distanceMpc: { value: abell2218.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 2.4,
      summary: 'ড্রাকো নক্ষত্রমণ্ডলের বিখ্যাত মহাকর্ষীয় লেন্সিং গুচ্ছ।',
      sources: src('Planck Collaboration 2016 / PSZ2', 'A&A 594'),
    },
    {
      id: 'abell-1689',
      name: 'Abell 1689 (PSZ2 লেন্সিং গুচ্ছ)',
      aliases: ['Abell 1689', 'PSZ2 G313.33+61.13'],
      type: 'cluster',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'Planck PSZ2',
      positionMpc: abell1689.positionMpc,
      ra: 197.875,
      dec: -1.342,
      redshift: { value: 0.183, unit: 'z', method: 'HST / SZ' },
      distanceMpc: { value: abell1689.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 2.5,
      summary: 'শক্তিশালী মহাকর্ষীয় লেন্সিং-সমৃদ্ধ বৃহৎ গ্যালাক্সি গুচ্ছ।',
      sources: src('Planck Collaboration 2016 / PSZ2', 'A&A 594'),
    },
    {
      id: 'abell-2163',
      name: 'Abell 2163 (PSZ2 অতি-উত্তপ্ত গুচ্ছ)',
      aliases: ['Abell 2163', 'PSZ2 G006.76+30.45'],
      type: 'cluster',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'Planck PSZ2',
      positionMpc: abell2163.positionMpc,
      ra: 243.892,
      dec: -6.124,
      redshift: { value: 0.203, unit: 'z', method: 'SZ / X-ray' },
      distanceMpc: { value: abell2163.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 3.0,
      summary: 'অত্যন্ত উত্তপ্ত ও সংঘর্ষরত বৃহৎ প্ল্যাঙ্ক SZ গ্যালাক্সি গুচ্ছ।',
      sources: src('Planck Collaboration 2016 / PSZ2', 'A&A 594'),
    },
    {
      id: 'rx-j1347',
      name: 'RX J1347.5-1145 (PSZ2 উজ্জ্বল SZ গুচ্ছ)',
      aliases: ['RX J1347', 'PSZ2 G324.04+48.79'],
      type: 'cluster',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'Planck PSZ2',
      positionMpc: rxj1347.positionMpc,
      ra: 206.878,
      dec: -11.753,
      redshift: { value: 0.451, unit: 'z', method: 'X-ray / SZ' },
      distanceMpc: { value: rxj1347.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      radiusMpc: 2.8,
      summary: 'এক্স-রে ও Sunyaev-Zel\'dovich প্রভাবে অন্যতম উজ্জ্বল মধ্যবর্তী-z গুচ্ছ।',
      sources: src('Planck Collaboration 2016 / PSZ2', 'A&A 594'),
    },
    {
      id: 'ton-618',
      name: 'Ton 618 (অতিউজ্জ্বল কোয়াসার)',
      aliases: ['Ton 618', 'SDSS Ton 618'],
      type: 'galaxy',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'SDSS DR17',
      positionMpc: ton618.positionMpc,
      ra: 187.104,
      dec: 31.477,
      redshift: { value: 2.219, unit: 'z', method: 'SDSS DR17 spectroscopic' },
      distanceMpc: { value: ton618.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      summary: 'অতিভারী কৃষ্ণগহ্বর-সমৃদ্ধ z ≈ 2.22 কসমিক নুন যুগের অতিউজ্জ্বল কোয়াসার।',
      sources: src('Abdurro\'uf et al. 2022 / SDSS DR17', 'ApJS 259'),
    },
    {
      id: 'sdss-j0100',
      name: 'SDSS J0100+2802 (z=6.30 কোয়াসার)',
      aliases: ['SDSS J0100+2802'],
      type: 'galaxy',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'SDSS DR17',
      positionMpc: sdssJ0100.positionMpc,
      ra: 15.054,
      dec: 28.040,
      redshift: { value: 6.30, unit: 'z', method: 'SDSS spectroscopic' },
      distanceMpc: { value: sdssJ0100.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      summary: 'পুনরায়নীকরণ যুগের সর্বাধিক উজ্জ্বল কোয়াসারগুলোর একটি।',
      sources: src('Wu et al. 2015 / SDSS', 'Nature 518'),
    },
    {
      id: 'sdss-j1148',
      name: 'SDSS J1148+5251 (z=6.42 কোয়াসার)',
      aliases: ['SDSS J1148+5251'],
      type: 'galaxy',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'SDSS DR17',
      positionMpc: sdssJ1148.positionMpc,
      ra: 177.069,
      dec: 52.864,
      redshift: { value: 6.419, unit: 'z', method: 'SDSS DR17 spectroscopic' },
      distanceMpc: { value: sdssJ1148.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      summary: 'প্রাথমিক Reionization যুগে শনাক্ত মাইলফলক SDSS কোয়াসার।',
      sources: src('Fan et al. 2003 / SDSS DR17', 'AJ 125'),
    },
    {
      id: 'ulas-j1342',
      name: 'ULAS J1342+0928 (z=7.54 কোয়াসার)',
      aliases: ['ULAS J1342+0928'],
      type: 'galaxy',
      evidence: 'observed',
      boundaryKind: 'physical',
      survey: 'DESI DR1',
      positionMpc: ulasJ1342.positionMpc,
      ra: 205.534,
      dec: 9.477,
      redshift: { value: 7.5413, unit: 'z', method: 'DESI Legacy / GNIRS spectroscopic' },
      distanceMpc: { value: ulasJ1342.chiMpc, unit: 'Mpc', method: 'Planck18 χ(z)' },
      summary: 'বিগ ব্যাং-এর ~৬৯০ মিলিয়ন বছর পরের দূরবর্তী কোয়াসার (z = 7.54)।',
      sources: src('Bañados et al. 2018 / DESI Legacy', 'Nature 553'),
    },
  ];
})();

function generateGalaxies(count: number): CosmicObject[] {
  const out: CosmicObject[] = [];
  // A couple of coarse filaments.
  const filaments = [
    { from: [-150, -70, 90], to: [-20, 5, 0], n: 60 },
    { from: [-20, 5, 0], to: [80, -30, 60], n: 80 },
    { from: [-20, 5, 0], to: [10, 40, -60], n: 40 },
  ];

  for (let i = 0; i < count; i++) {
    const which = i % 3;
    const f = filaments[which]!;
    const t = rand();
    const base = [
      f.from[0]! + (f.to[0]! - f.from[0]!) * t,
      f.from[1]! + (f.to[1]! - f.from[1]!) * t,
      f.from[2]! + (f.to[2]! - f.from[2]!) * t,
    ];
    const pos = {
      x: base[0]! + gaussian(8),
      y: base[1]! + gaussian(8),
      z: base[2]! + gaussian(8),
    };
    const distMpc = Math.sqrt(pos.x ** 2 + pos.y ** 2 + pos.z ** 2);
    // SIM demo galaxies: never labelled observed (masterplan s15.1 rule 6/10).
    // RA/Dec/z derived from the simulated position so Sky/Wedge/Statistics work.
    out.push({
      id: `gal-${i}`,
      name: `DEMO গ্যালাক্সি ${i}`,
      aliases: [`SIM-${i}`],
      type: 'galaxy',
      evidence: 'simulated',
      boundaryKind: 'physical',
      positionMpc: pos,
      ra: ((Math.atan2(pos.y, pos.x) * 180) / Math.PI + 360) % 360,
      dec: (Math.asin(pos.z / Math.max(distMpc, 1e-9)) * 180) / Math.PI,
      redshift: { value: (distMpc * 67.66) / 299792.458, unit: 'z', method: 'simulated Hubble-law from demo position' },
      // Deterministic SIM peculiar velocity, solely to exercise the observed
      // light-cone RSD transform. It is not an observed measurement.
      vLosKms: 350 * Math.sin((i + 1) * 12.9898),
      distanceMpc: { value: distMpc, unit: 'Mpc', method: 'simulated position modulus' },
      massMsun: { value: 10 ** (9.5 + rand() * 2), unit: 'Msun', method: 'simulated' },
      sources: [{ dataset: 'COSMOS demo simulation', release: 'SIM seed 42', accessedAt: new Date().toISOString() }],
    });
  }
  return out;
}

/**
 * Full-volume simulated Cosmic Web spanning ~180 Mpc out to ~13,750 Mpc (~44.8 Gly)
 * so the 3D, Slice, Wedge, and Sky views visualize the entire 14.25 Gpc Observable Universe
 * isotropically with organic curved filaments. Every synthetic object is explicitly
 * tagged evidence='simulated' (SIM) and 'DEMO' per masterplan s15.1 rules 6/10.
 */
function generateObservableCosmicWeb(): CosmicObject[] {
  const simRand = mulberry32(13800);
  const g = (scale: number) => (simRand() + simRand() + simRand() + simRand() - 2) * scale;
  const out: CosmicObject[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const simSources = [{ dataset: 'COSMOS Full-Sky Demo Web', release: 'SIM seed 13800', accessedAt: new Date().toISOString() }];

  // 1. 220 simulated supercluster web hubs distributed isotropically across shells (180 .. 13,650 Mpc)
  const nodes: Array<{ x: number; y: number; z: number; chi: number }> = [];
  const nodeCount = 220;
  for (let i = 0; i < nodeCount; i++) {
    const shellU = ((i * 53) % nodeCount + 0.5) / nodeCount;
    const rawChi = 180 + Math.pow(shellU, 0.58) * 13450 + (simRand() - 0.5) * 420;
    const chi = Math.max(160, Math.min(13720, rawChi));
    const yUnit = Math.max(-0.985, Math.min(0.985, 1 - 2 * ((i + 0.5) / nodeCount) + (simRand() - 0.5) * 0.06));
    const rY = Math.sqrt(Math.max(0, 1 - yUnit * yUnit));
    const theta = i * goldenAngle + (simRand() - 0.5) * 0.35;
    const x = Math.cos(theta) * rY * chi;
    const y = yUnit * chi;
    const z = Math.sin(theta) * rY * chi;
    nodes.push({ x, y, z, chi });

    const dist = Math.hypot(x, y, z);
    const zVal = fastRedshiftAtChi(dist);
    const ra = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    const dec = (Math.asin(Math.max(-1, Math.min(1, z / Math.max(dist, 1e-6)))) * 180) / Math.PI;
    out.push({
      id: `sim-web-node-${i}`,
      name: `DEMO ওয়েব নোড ${i}`,
      aliases: [`SIM-WEB-${i}`],
      type: 'supercluster',
      evidence: 'simulated',
      boundaryKind: 'model-dependent',
      positionMpc: { x, y, z },
      ra,
      dec,
      redshift: { value: zVal, unit: 'z', method: 'simulated comoving Planck18' },
      distanceMpc: { value: dist, unit: 'Mpc', method: 'simulated comoving radius' },
      radiusMpc: 75 + simRand() * 95,
      massMsun: { value: 10 ** (15.4 + simRand() * 1.4), unit: 'Msun', method: 'simulated' },
      summary: 'সিমুলেটেড (SIM) কসমিক ওয়েব নোড — দৃশ্যমান মহাবিশ্বের ৩ডি জাল ও দূরত্ব-সজ্জার প্রদর্শনী।',
      sources: simSources,
    });
  }

  // 2. 40 simulated large cosmic voids distributed isotropically across the sphere
  for (let i = 0; i < 40; i++) {
    const chi = 420 + Math.pow((i + 0.5) / 40, 0.72) * 12100;
    const th = i * goldenAngle * 2.1 + simRand() * 0.6;
    const ph = Math.acos(Math.max(-0.98, Math.min(0.98, 1 - 2 * ((i + 0.5) / 40))));
    const x = chi * Math.sin(ph) * Math.cos(th);
    const y = chi * Math.cos(ph);
    const z = chi * Math.sin(ph) * Math.sin(th);
    const zVal = fastRedshiftAtChi(chi);
    out.push({
      id: `sim-void-${i}`,
      name: `DEMO মহাশূন্যতা ${i}`,
      aliases: [`SIM-VOID-${i}`],
      type: 'void',
      evidence: 'simulated',
      boundaryKind: 'model-dependent',
      positionMpc: { x, y, z },
      ra: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
      dec: (Math.asin(Math.max(-1, Math.min(1, z / chi))) * 180) / Math.PI,
      redshift: { value: zVal, unit: 'z', method: 'simulated' },
      distanceMpc: { value: chi, unit: 'Mpc', method: 'simulated' },
      radiusMpc: 190 + simRand() * 270,
      summary: 'সিমুলেটেড (SIM) মহাশূন্যতা বুদবুদ — কসমিক ওয়েবের নিম্ন-ঘনত্ব কোষ প্রদর্শনী।',
      sources: simSources,
    });
  }

  // 3. Connect nearby nodes into multi-scale curved filament chains & populate 12,000 SIM galaxies
  const edgePairs: Array<[number, number]> = [];
  const seen = new Set<string>();
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i]!;
    const maxEdge = a.chi < 1600 ? 1900 : a.chi < 6500 ? 3600 : 5200;
    const nearest = nodes
      .map((b, j) => ({ j, d: Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) }))
      .filter((e) => e.j !== i && e.d < maxEdge)
      .sort((p, q) => p.d - q.d)
      .slice(0, 4);
    for (const { j } of nearest) {
      const key = i < j ? `${i}:${j}` : `${j}:${i}`;
      if (!seen.has(key)) {
        seen.add(key);
        edgePairs.push([i, j]);
      }
    }
  }

  const totalWebGalaxies = 12000;
  for (let i = 0; i < totalWebGalaxies; i++) {
    let x = 0;
    let y = 0;
    let z = 0;
    if (i < totalWebGalaxies * 0.82 && edgePairs.length > 0) {
      const pair = edgePairs[i % edgePairs.length]!;
      const a = nodes[pair[0]]!;
      const b = nodes[pair[1]]!;
      const ctrl = filamentControlPoint(a.x, a.y, a.z, b.x, b.y, b.z);
      // Slight bias toward nodes (clump condensation) while populating curved filament bridges
      const u = simRand();
      const t = u < 0.14 ? u * 0.6 : u > 0.86 ? 1 - (1 - u) * 0.6 : u;
      const pt = evalQuadraticBezier(a.x, a.y, a.z, ctrl.x, ctrl.y, ctrl.z, b.x, b.y, b.z, t);
      const spread = 65 + 0.017 * ((a.chi + b.chi) * 0.5);
      x = pt.x + g(spread);
      y = pt.y + g(spread);
      z = pt.z + g(spread);
    } else {
      const chi = 240 + Math.pow(simRand(), 0.56) * 13450;
      const th = simRand() * Math.PI * 2;
      const ph = Math.acos(2 * simRand() - 1);
      x = chi * Math.sin(ph) * Math.cos(th);
      y = chi * Math.cos(ph);
      z = chi * Math.sin(ph) * Math.sin(th);
    }
    const dist = Math.hypot(x, y, z);
    const clampedDist = Math.min(13750, Math.max(15, dist));
    const scale = clampedDist / Math.max(dist, 1e-6);
    x *= scale;
    y *= scale;
    z *= scale;
    const zVal = fastRedshiftAtChi(clampedDist);

    out.push({
      id: `sim-web-gal-${i}`,
      name: `DEMO কসমিক-ওয়েব গ্যালাক্সি ${i}`,
      aliases: [`SIM-WEB-GAL-${i}`],
      type: 'galaxy',
      evidence: 'simulated',
      boundaryKind: 'physical',
      positionMpc: { x, y, z },
      ra: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
      dec: (Math.asin(Math.max(-1, Math.min(1, z / clampedDist))) * 180) / Math.PI,
      redshift: { value: zVal, unit: 'z', method: 'simulated Planck18 χ(z)' },
      vLosKms: 420 * Math.sin((i + 1) * 7.1313),
      distanceMpc: { value: clampedDist, unit: 'Mpc', method: 'simulated comoving distance' },
      massMsun: { value: 10 ** (9.8 + simRand() * 2.1), unit: 'Msun', method: 'simulated' },
      sources: simSources,
    });
  }

  return out;
}

export const MOCK_ALL_OBJECTS: CosmicObject[] = [
  ...LANDMARK_OBJECTS,
  ...OBSERVABLE_LANDMARKS,
  ...generateGalaxies(2400),
  ...generateObservableCosmicWeb(),
];
