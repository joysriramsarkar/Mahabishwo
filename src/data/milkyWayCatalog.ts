/**
 * Comprehensive 9-Layer Scientific Atlas & Encyclopedia Catalog for the Milky Way Galaxy.
 * Implements the full merged Milky Way specification with strict provenance tags
 * (`OBS` / `REC` / `SIM` / `VIS`), alternative measurement comparisons, and clear separation
 * between gravitationally bound Star Systems, Star Clusters, and sky-projected Constellations.
 */
import type { EvidenceLevel } from '../core/types';

export type MilkyWayLayerId =
  | 'galaxy'
  | 'region'
  | 'cluster'
  | 'star-system'
  | 'planetary'
  | 'nebula'
  | 'compact'
  | 'satellite-stream'
  | 'environment';

export interface MilkyWayLayerObject {
  id: string;
  name: string;
  nameBn: string;
  sublabelBn: string;
  detailBn: string;
  evidence: EvidenceLevel;
  color: string;
  /** Optional interactive 3D jump target inside Galaxy view (`landmark`) or Star System view (`system`). */
  jumpKind?: 'landmark' | 'system' | 'local-galaxy';
  jumpTarget?: string;
}

export interface MilkyWayLayerSpec {
  id: MilkyWayLayerId;
  order: number;
  titleBn: string;
  titleEn: string;
  badgeBn: string;
  summaryBn: string;
  statsBn: Array<{ label: string; value: string }>;
  evidence: EvidenceLevel;
  provenanceNoteBn: string;
  objects: MilkyWayLayerObject[];
}

export interface MilkyWayMeasurementRow {
  categoryBn: string;
  sourceBn: string;
  valueBn: string;
  noteBn: string;
  evidence: EvidenceLevel;
}

export interface MilkyWayTaxonomyDistinction {
  id: 'star-system' | 'star-cluster' | 'constellation';
  titleBn: string;
  titleEn: string;
  gravityBound: boolean;
  countBn: string;
  summaryBn: string;
  examplesBn: string;
  color: string;
}

export interface MilkyWayBengaliStarName {
  en: string;
  bn: string;
  distanceBn: string;
  noteBn: string;
  systemId?: string;
}

export interface MilkyWayConstellationRow {
  en: string;
  bn: string;
  hemisphereBn: 'উত্তর' | 'দক্ষিণ' | 'বিষুবীয় / উভয়';
  highlightsBn: string;
}

export interface MilkyWayInventoryCount {
  labelBn: string;
  estimateBn: string;
  confirmedBn: string;
  evidence: EvidenceLevel;
}

export interface MilkyWayNearbyCensusRow {
  typeBn: string;
  count: number;
  noteBn: string;
}

export interface MilkyWayOutsideObjectRow {
  nameBn: string;
  locationBn: string;
  whyImportantBn: string;
  galaxyId?: string;
}

/**
 * Varying Milky Way global parameter estimates (Gaia, DESI, Chandra 2026, NASA)
 * shown side-by-side rather than picking a single flattened number.
 */
export const MILKY_WAY_MEASUREMENT_COMPARISONS: MilkyWayMeasurementRow[] = [
  {
    categoryBn: 'মোট ভর',
    sourceBn: '২০১৯ ভাইরিয়াল ভর অনুমান',
    valueBn: '১.৫৪ × ১০¹² M☉ (১.৫৪ ট্রিলিয়ন)',
    noteBn: 'বৃহৎ কাটঅফ ব্যাসার্ধ ও ডার্ক ম্যাটার হ্যালো অন্তর্ভুক্ত',
    evidence: 'REC',
  },
  {
    categoryBn: 'মোট ভর',
    sourceBn: '২০২৩ Gaia DR3 রোটেশন কার্ভ',
    valueBn: '২.০৬ × ১০¹¹ M☉ (~০.২ ট্রিলিয়ন)',
    noteBn: 'আপেক্ষিকভাবে নিকটবর্তী ব্যাসার্ধে নক্ষত্র-বেগের নিম্নমুখী ঢাল থেকে প্রাপ্ত',
    evidence: 'REC',
  },
  {
    categoryBn: 'মোট ভর',
    sourceBn: '২০২৬ DESI জরিপ (৮০ kpc / মোট)',
    valueBn: '~৬৪০ বিলিয়ন M☉ (৮০ kpc) · ~১.২ ট্রিলিয়ন M☉ (মোট)',
    noteBn: 'সর্বশেষ গতিবিদ্যা ও দূরবর্তী ট্রেসারসহ ডার্ক ম্যাটার হ্যালো হিসাব',
    evidence: 'REC',
  },
  {
    categoryBn: 'মোট ভর',
    sourceBn: 'NASA প্রচলিত অনুমান',
    valueBn: '~১.০–১.৫ ট্রিলিয়ন M☉ (বিতর্ক ০.৫–২T)',
    noteBn: 'নাক্ষত্রিক ভর ~৪.৬ × ১০¹⁰ M☉; মোট ভরের ৮৫–৯০%+ অদৃশ্য ডার্ক ম্যাটার',
    evidence: 'REC',
  },
  {
    categoryBn: 'ডিস্কের ব্যাস',
    sourceBn: 'দৃশ্যমান ডিস্ক vs বহিঃস্থ নক্ষত্র-চাকতি',
    valueBn: '~১,০০,০০০ আ.ব. (১.০–১.৮ লক্ষ; বিস্তৃত নক্ষত্র-চাকতি ২ লক্ষ আ.ব.)',
    noteBn: 'পাতলা ডিস্ক ~৭০০ আ.ব. ও পুরু ডিস্ক ~৩,০০০ আ.ব. পুরু; ডিস্ক বাঁকানো (warp wobble ~৬০০–৭০০ Myr)',
    evidence: 'OBS',
  },
  {
    categoryBn: 'সর্পিল বাহু (২০২৬)',
    sourceBn: 'Chandra + XMM-Newton (জুলাই ২০২৬)',
    valueBn: 'Perseus ও Outer বাহু পূর্বের ধারণার চেয়ে ~১০% বেশি দূরে',
    noteBn: 'গামা-রে বার্স্ট আলোর প্রতিধ্বনি ও NASA/JPL-এ সর্পিল বাহুতে "ব্রেক" (break) শনাক্ত',
    evidence: 'OBS',
  },
  {
    categoryBn: 'ডার্ক ম্যাটার হ্যালো',
    sourceBn: '২০২০ হ্যালো-সীমা গবেষণা',
    valueBn: '~৯,৫২,০০০ – ১০,০০,০০০ আলোকবর্ষ',
    noteBn: 'দৃশ্যমান ডিস্কের প্রস্থের প্রায় ১০ গুণ বিস্তৃত',
    evidence: 'REC',
  },
  {
    categoryBn: 'কেন্দ্রীয় ব্ল্যাক হোল Sgr A*',
    sourceBn: 'EHT (১২ মে ২০২২) ও GRAVITY ২০২৩',
    valueBn: '৪.২৯৭ ± ০.০১২ মিলিয়ন M☉ · Spin ০.৯০ ± ০.০৬',
    noteBn: 'ব্যাস ~৬৪.১ মিলিয়ন কিমি (~৪৬ সূর্যব্যাস); দূরত্ব ~২৬,৬০০–২৭,০০০ আ.ব.',
    evidence: 'OBS',
  },
];

/**
 * Critical conceptual rule from Section 8 & 26 of the plan:
 * Star Systems, Star Clusters, and Constellations must never be conflated.
 */
export const MILKY_WAY_TAXONOMY_DISTINCTIONS: MilkyWayTaxonomyDistinction[] = [
  {
    id: 'star-system',
    titleBn: 'নক্ষত্রব্যবস্থা (Star System)',
    titleEn: 'Gravitationally Bound Stellar Family',
    gravityBound: true,
    countBn: 'শত শত বিলিয়ন তন্ত্র (৫০%+ দ্বৈত/বহু-নক্ষত্র)',
    summaryBn: 'মহাকর্ষে আবদ্ধ একক, দ্বৈত, ত্রৈত বা বহু-নক্ষত্র এবং তাদের গ্রহ, বামন গ্রহ, ধূমকেতু ও উপগ্রহের বাস্তব ভৌত পরিবার।',
    examplesBn: 'সৌরজগৎ (একক), Alpha Centauri A/B + Proxima (ত্রৈত), Sirius A/B, Kepler-16, TRAPPIST-1',
    color: '#fde047',
  },
  {
    id: 'star-cluster',
    titleBn: 'নক্ষত্রগুচ্ছ ও সমিতি (Star Cluster / Association)',
    titleEn: 'Physical Cluster in Disk or Halo',
    gravityBound: true,
    countBn: '১৫০–২০১ গ্লোবুলার · ১,০০০+ ওপেন ক্লাস্টার',
    summaryBn: 'একই উৎস-মেঘ বা প্রাচীন গোলাকার হ্যালো থেকে তৈরি শত থেকে কোটি নক্ষত্রের বাস্তব ত্রিমাত্রিক দল (মুক্ত গুচ্ছ ও হ্যালোর গোলাকার গুচ্ছ)।',
    examplesBn: 'ওমেগা সেন্টরি (~১ কোটি তারা), ৪৭ টুকানি, M13, M4, কৃত্তিকা (Pleiades M45), Hyades, Orion OB',
    color: '#93c5fd',
  },
  {
    id: 'constellation',
    titleBn: 'নক্ষত্রমণ্ডল (Constellation)',
    titleEn: 'IAU 88 Sky Projection Regions (Not Physical!)',
    gravityBound: false,
    countBn: '৮৮টি আনুষ্ঠানিক মণ্ডল (~৩০টি আকাশগঙ্গা ব্যান্ডে)',
    summaryBn: 'পৃথিবী থেকে আকাশে দেখা নক্ষত্রের কৌণিক মানচিত্র/নকশা মাত্র (Delporte ১৯২৮/৩০)। একই মণ্ডলের তারারা আসলে পরস্পর থেকে শত-হাজার আলোকবর্ষ দূরে!',
    examplesBn: 'কালপুরুষ (Orion), সপ্তর্ষিমণ্ডল (Ursa Major), মহিষাসুরমর্দিনী (Cassiopeia), ধনু (Sagittarius), বৃশ্চিক',
    color: '#c084fc',
  },
];

export const MILKY_WAY_BENGALI_STARS: MilkyWayBengaliStarName[] = [
  { en: 'Sirius', bn: 'লুব্ধক', distanceBn: '৮.৬ আ.ব.', noteBn: 'রাতের আকাশের উজ্জ্বলতম তারা + শ্বেত বামন Sirius B', systemId: 'sirius' },
  { en: 'Vega', bn: 'অভিজিৎ', distanceBn: '২৫.০ আ.ব.', noteBn: 'বীণা মণ্ডল; দ্রুত ঘূর্ণনশীল (১২.৫ ঘ.) + ডেব্রিস ডিস্ক', systemId: 'vega' },
  { en: 'Canopus', bn: 'অগস্ত্য', distanceBn: '~৩১০ আ.ব.', noteBn: 'ক্যারিনা মণ্ডলের দ্বিতীয় উজ্জ্বলতম তারা' },
  { en: 'Polaris', bn: 'ধ্রুবতারা', distanceBn: '~৪৩০–৪৩৩ আ.ব.', noteBn: 'উত্তর দিকনির্দেশক সেফেইড স্পন্দনশীল ত্রি-নক্ষত্র' },
  { en: 'Arcturus', bn: 'স্বাতী', distanceBn: '৩৭ আ.ব.', noteBn: 'নিকটতম উজ্জ্বল কমলা-লাল দানব' },
  { en: 'Antares', bn: 'জ্যেষ্ঠা', distanceBn: '~৫৫০ আ.ব.', noteBn: 'বৃশ্চিক মণ্ডলের লাল অতিদানব' },
  { en: 'Aldebaran', bn: 'রোহিণী', distanceBn: '৬৫ আ.ব.', noteBn: 'বৃষ রাশির উজ্জ্বল কমলা দানব' },
  { en: 'Betelgeuse', bn: 'আর্দ্রা', distanceBn: '~৫৪৮ আ.ব.', noteBn: 'লাল সুপারজায়ান্ট (~৭৬০ R☉); সুপারনোভা প্রার্থী', systemId: 'betelgeuse' },
  { en: 'Rigel', bn: 'রিগেল (কালপুরুষের পা)', distanceBn: '~৮৬০ আ.ব.', noteBn: 'নীল অতিদানব, সূর্যের ~১ লক্ষ গুণ উজ্জ্বল' },
  { en: 'Proxima Centauri', bn: 'প্রক্সিমা সেন্টাউরি', distanceBn: '৪.২৪৬৫ আ.ব.', noteBn: 'নিকটতম লাল বামন ও বাসযোগ্য গ্রহ Proxima b', systemId: 'proxima' },
];

export const MILKY_WAY_CONSTELLATIONS_SUMMARY = {
  totalIau: 88,
  adoptedYear: 1928,
  publishedYear: 1930,
  boundariesAuthor: 'Eugène Joseph Delporte',
  breakdownBn: '৪২টি প্রাণী · ২৮টি নির্জীব বস্তু · ১৬টি মানুষ/পৌরাণিক চরিত্র · ২টি প্রাকৃতিক বৈশিষ্ট্য (নদী ও টেবিল মাউন্টেন)',
  nakedEyeCatalogBn: 'Yale Bright Star Catalogue-এ খালি চোখে দৃশ্যমান ৯,০৯৬টি তারা (একসঙ্গে সর্বোচ্চ ~৪,৫৪৮টি); ব্যান্ড বরাবর ~৩০টি মণ্ডল',
  sampleConstellations: [
    { en: 'Orion', bn: 'কালপুরুষ', hemisphereBn: 'বিষুবীয় / উভয়', highlightsBn: 'Betelgeuse (আর্দ্রা), Rigel, Orion নীহারিকা (M42)' },
    { en: 'Sagittarius', bn: 'ধনু', hemisphereBn: 'দক্ষিণ', highlightsBn: 'গ্যালাকটিক কেন্দ্র (Sgr A*), লেগুন (M8), ট্রিফিড (M20)' },
    { en: 'Scorpius', bn: 'বৃশ্চিক', hemisphereBn: 'দক্ষিণ', highlightsBn: 'Antares (জ্যেষ্ঠা), বিপুল গ্লোবুলার ক্লাস্টার অঞ্চল' },
    { en: 'Cygnus', bn: 'রাজহংস / হংস', hemisphereBn: 'উত্তর', highlightsBn: 'Deneb, Cygnus X-1 ব্ল্যাক হোল, Veil নীহারিকা' },
    { en: 'Cassiopeia', bn: 'মহিষাসুরমর্দিনী', hemisphereBn: 'উত্তর', highlightsBn: 'W-আকৃতি, Cassiopeia A সুপারনোভা অবশেষ' },
    { en: 'Ursa Major', bn: 'সপ্তর্ষিমণ্ডল / বৃহৎ ভালুক', hemisphereBn: 'উত্তর', highlightsBn: 'Dubhe, Merak; M81/M82 দিক (গ্যালাক্সির বাইরে)' },
    { en: 'Crux', bn: 'দক্ষিণ ক্রুশ', hemisphereBn: 'দক্ষিণ', highlightsBn: 'কোলস্যাক অন্ধকার নীহারিকা (৬১৬ আ.ব.)' },
    { en: 'Carina', bn: 'জাহাজের তল (Carina)', hemisphereBn: 'দক্ষিণ', highlightsBn: 'Canopus (অগস্ত্য), Carina নীহারিকা, ইটা ক্যারিনি' },
    { en: 'Taurus', bn: 'বৃষ', hemisphereBn: 'উত্তর', highlightsBn: 'Aldebaran (রোহিণী), Pleiades (M45), Hyades, Crab (M1)' },
    { en: 'Lyra', bn: 'বীণা', hemisphereBn: 'উত্তর', highlightsBn: 'Vega (অভিজিৎ), Ring Nebula (M57)' },
  ] as MilkyWayConstellationRow[],
};

export const MILKY_WAY_INVENTORY_COUNTS: MilkyWayInventoryCount[] = [
  { labelBn: 'নক্ষত্র (মোট)', estimateBn: '১০০–৪০০ বিলিয়ন (১০–৪০ হাজার কোটি)', confirmedBn: 'Gaia ~১.৮–২ বিলিয়ন (<১% মাপা)', evidence: 'REC' },
  { labelBn: 'বহির্গ্রহ (Exoplanets)', estimateBn: '≥ ১০০ বিলিয়ন – ১ ট্রিলিয়ন', confirmedBn: '৬,৪৭৩ (NASA Archive, ১৯ নভে ২০২৬)', evidence: 'OBS' },
  { labelBn: 'বাদামি বামন', estimateBn: 'কোটি কোটি', confirmedBn: '২০+ (২০ আ.ব.-এ; নিকটতম Luhman 16)', evidence: 'OBS' },
  { labelBn: 'সাদা বামন', estimateBn: '~১০ বিলিয়ন (১,০০০ কোটি)', confirmedBn: '৬টি (২০ আ.ব.-এ; যেমন Sirius B)', evidence: 'REC' },
  { labelBn: 'নিউট্রন তারা / পালসার', estimateBn: '~১০০ মিলিয়ন – ১ বিলিয়ন', confirmedBn: '৩,০০০+ পালসার (যেমন Crab, Vela)', evidence: 'OBS' },
  { labelBn: 'ম্যাগনেটার', estimateBn: 'হাজারের কোঠায় স্বল্পায়ু রূপ', confirmedBn: '~৩০টি নিশ্চিত (যেমন SGR 1806−20)', evidence: 'OBS' },
  { labelBn: 'নাক্ষত্রিক ব্ল্যাক হোল', estimateBn: '~১০ কোটি (১০০ মিলিয়ন)', confirmedBn: '~৫০টি নিশ্চিত/প্রার্থী (Cygnus X-1, Gaia BH1/BH3)', evidence: 'OBS' },
  { labelBn: 'গ্লোবুলার ক্লাস্টার', estimateBn: '~১৫০–২০১+', confirmedBn: '১৫০+ নিশ্চিত (২০১ তালিকাভুক্ত)', evidence: 'OBS' },
  { labelBn: 'উপগ্রহ ছায়াপথ', estimateBn: '১০০+ (Rubin জরিপে বাড়বে)', confirmedBn: '৬১–৬৮ (৪৮টি অতি-ক্ষীণ বামন)', evidence: 'OBS' },
];

export const MILKY_WAY_NEARBY_20LY_CENSUS: MilkyWayNearbyCensusRow[] = [
  { typeBn: 'লাল বামন (M-শ্রেণি)', count: 78, noteBn: 'Proxima Centauri (৪.২৪৬৫ আ.ব.), Barnard (~৫.৯৬ আ.ব.)' },
  { typeBn: 'সাধারণ মূল ক্রম (G/K/A/F)', count: 25, noteBn: 'সূর্য, Alpha Centauri A/B (৪.৩৭), Sirius A (৮.৬), Altair (১৬.৭)' },
  { typeBn: 'বাদামী বামন', count: 20, noteBn: 'Luhman 16 (৬.৫ আ.ব. নিকটতম জোড়া)' },
  { typeBn: 'সাদা বামন', count: 6, noteBn: 'Sirius B (৮.৬ আ.ব.), Procyon B (১১.৫ আ.ব.)' },
  { typeBn: 'উপ-বাদামী বামন / ভ্রাম্যমাণ গ্রহ', count: 4, noteBn: 'কোনো নক্ষত্রকে প্রদক্ষিণ না করা শীতল বস্তু' },
];

export const MILKY_WAY_EXOPLANET_ARCHIVE = {
  snapshotDateBn: '১৯ নভেম্বর ২০২৬ (NASA Exoplanet Archive)',
  confirmedTotal: 6473,
  keplerCount: 2787,
  tessCount: 1027,
  tessCandidates: 8175,
  exomoonConfirmedCount: 0,
  exomoonNoteBn:
    'সৌরজগতের বাইরে এখনও কোনো এক্সোমুন নিশ্চিতভাবে প্রমাণিত হয়নি; Kepler-1625b-i (~৮,০০০ আ.ব.) ও Kepler-1708b-i (~৫,৫০০ আ.ব.) নিয়ে বৈজ্ঞানিক বিতর্ক চলছে এবং WASP-49b-এ পরোক্ষ ইঙ্গিত মিলেছে।',
  categoriesBn: [
    'Terrestrial (পাথুরে)',
    'Super-Earth',
    'Sub-Earth',
    'Sub-Neptune / Mini-Neptune (গ্যালাক্সিতে সর্বাধিক, সৌরজগতে নেই)',
    'Gas Giant & Ice Giant',
    'Hot Jupiter (51 Pegasi b)',
    'Lava & Water/Hycean Worlds (55 Cancri e, K2-18b)',
    'Rogue Planets & JuMBO জোড়া (ওরিয়ন নীহারিকায় JWST)',
  ],
};

export const MILKY_WAY_OUTSIDE_OBJECTS: MilkyWayOutsideObjectRow[] = [
  {
    nameBn: 'অ্যান্ড্রোমিডা ছায়াপথ (M31)',
    locationBn: '~২.৫ মিলিয়ন আলোকবর্ষ (লোকাল গ্রুপ)',
    whyImportantBn: '"অ্যান্ড্রোমিডা নক্ষত্রমণ্ডল"-এর সাথে গুলিয়ে ফেলা যাবে না; ৪–৫ বিলিয়ন বছরে আকাশগঙ্গার সাথে মিলে "মিল্কোমিডা" গঠন করবে।',
    galaxyId: 'andromeda',
  },
  {
    nameBn: 'টারান্টুলা নীহারিকা ও R136a1',
    locationBn: 'বৃহৎ ম্যাগেলানিক মেঘ (LMC, ~১.৬৩ লক্ষ আ.ব.)',
    whyImportantBn: 'সবচেয়ে ভারী তারা R136a1 ও অতিকায় টারান্টুলা নীহারিকা উপগ্রহ ছায়াপথ LMC-তে, আকাশগঙ্গার ডিস্কের ভেতরে নয়।',
    galaxyId: 'lmc',
  },
  {
    nameBn: 'ট্রাইঅ্যাঙ্গুলাম ছায়াপথ (M33)',
    locationBn: '~২.৭৩ মিলিয়ন আলোকবর্ষ (লোকাল গ্রুপ)',
    whyImportantBn: 'লোকাল গ্রুপের তৃতীয় বৃহত্তম সর্পিল ছায়াপথ ও NGC 604-এর আবাস।',
    galaxyId: 'triangulum',
  },
  {
    nameBn: 'ভার্গো ক্লাস্টার ও ল্যানিয়াকিয়া',
    locationBn: '~৫৪ Mly (ভার্গো) · ~৫২০ Mly ব্যাস (ল্যানিয়াকিয়া)',
    whyImportantBn: 'স্থানীয় গোষ্ঠীর বাইরে আকাশগঙ্গার বৃহত্তর মহাজাগতিক ঠিকানা (গ্রেট অ্যাট্রাক্টরের দিকে প্রবাহিত)।',
  },
];

export const MILKY_WAY_UNCERTAINTIES_BN: string[] = [
  'আলো ও ধূলিকণার পর্দা: গ্যালাকটিক কেন্দ্র ও দূর দিকের বাহু দৃশ্যমান আলোয় ঢাকা (Zone of Avoidance)।',
  'অসম্পূর্ণ আদমশুমারি: Gaia ~১.৮–২ বিলিয়ন তারা মাপলেও তা মোট ১০০–৪০০ বিলিয়ন তারার <১%।',
  'মোট ভর ও সর্পিল বাহুর সংখ্যা বিতর্ক: ০.২–২ ট্রিলিয়ন M☉ পরিসর; ৪টি প্রধান vs ২ প্রধান + ২ গৌণ বাহু (Chandra ২০২৬-এ ~১০% প্রসারণ)।',
  'এক্সোমুন ও ডার্ক ম্যাটার কণা: কোনো এক্সোমুন নিশ্চিত হয়নি; ডার্ক ম্যাটারের মৌলিক কণা এখনো অজানা।',
  'গ্লোবুলার ক্লাস্টারে মধ্যম-ভরের ব্ল্যাক হোল (Omega Centauri, M4, M15) ও M31 সংঘর্ষের নিখুঁত সময় এখনো গবেষণাধীন।',
];

/**
 * Full 9-Layer Milky Way Digital Twin Model (Section 26 of the plan).
 */
export const MILKY_WAY_NINE_LAYERS: MilkyWayLayerSpec[] = [
  {
    id: 'galaxy',
    order: 1,
    titleBn: 'স্তর ১: গ্যালাক্সি কাঠামো (Galaxy Layer)',
    titleEn: 'SBbc Barred Spiral Architecture',
    badgeBn: 'কেন্দ্র · বার · ডিস্ক · হ্যালো',
    summaryBn:
      'দণ্ডাকার সর্পিল ছায়াপথ (SBbc): ~২৭,০০০ আ.ব. কেন্দ্রীয় বার (~২৭° কোণ), চিনাবাদাম-আকৃতির বালজ (~১০ বিলিয়ন তারা), পাতলা (~৭০০ আ.ব.) ও পুরু (~৩,০০০ আ.ব.) বাঁকানো ডিস্ক (৬০০–৭০০ Myr দোলন) এবং ~৩ লক্ষ আ.ব. স্টেলার হ্যালো।',
    statsBn: [
      { label: 'ব্যাস (দৃশ্যমান / বিস্তৃত)', value: '~১ লক্ষ – ২ লক্ষ আ.ব.' },
      { label: 'সৌর ঠিকানা (R₀)', value: '~২৬–২৭ হাজার আ.ব. (ওরিয়ন)' },
      { label: 'কসমিক ইয়ার / বেগ', value: '২২.৫–২৫ কোটি বছর (~২২০–২৩০ km/s)' },
    ],
    evidence: 'REC',
    provenanceNoteBn: 'অবস্থান ও ভর-প্রোফাইল Bland-Hawthorn & Gerhard (2016) / Gaia DR3 পুনর্গঠিত; ৩ডি কণা দৃশ্যায়ন VIS।',
    objects: [
      {
        id: 'galactic_bar',
        name: 'Galactic Bar & Boxy/Peanut Bulge',
        nameBn: 'গ্যালাকটিক বার ও বালজ (~২৭,০০০ আ.ব.)',
        sublabelBn: '~১০ বিলিয়ন প্রাচীন লাল/কমলা তারা · ২৭° কোণ',
        detailBn: 'বার গ্যাস ও ধূলিকে কেন্দ্রের দিকে টেনে এনে নক্ষত্র-জন্মে সহায়তা করে।',
        evidence: 'REC',
        color: '#fdba74',
        jumpKind: 'landmark',
        jumpTarget: 'galactic_bar',
      },
      {
        id: 'perseus_arm',
        name: 'Perseus Major Spiral Arm',
        nameBn: 'পার্সিয়াস প্রধান সর্পিল বাহু',
        sublabelBn: '২০২৬ Chandra গবেষণায় ~১০% বেশি দূরবর্তী',
        detailBn: 'নবীন নীল নক্ষত্র, আণবিক মেঘ, ক্র্যাব নীহারিকা ও W3/W4/W5 অঞ্চলের আবাস।',
        evidence: 'OBS',
        color: '#60a5fa',
        jumpKind: 'landmark',
        jumpTarget: 'perseus_arm',
      },
      {
        id: 'scutum_centaurus_arm',
        name: 'Scutum–Centaurus Major Spiral Arm',
        nameBn: 'স্কুটাম–সেন্টরাস প্রধান সর্পিল বাহু',
        sublabelBn: 'লাল সুপারজায়ান্ট ক্লাস্টারসমৃদ্ধ প্রধান বাহু',
        detailBn: 'গ্যালাকটিক বারের নিকটপ্রান্ত থেকে উদগত; RSGC1–3 ক্লাস্টার ধারণ করে।',
        evidence: 'OBS',
        color: '#818cf8',
        jumpKind: 'landmark',
        jumpTarget: 'scutum_centaurus_arm',
      },
      {
        id: 'solar_loc',
        name: 'Orion–Cygnus Spur & Solar Orbit',
        nameBn: 'কালপুরুষ শাখা (ওরিয়ন স্পার) ও সৌর কক্ষপথ',
        sublabelBn: '~২৬,৬৭০ আ.ব. · জন্মের পর ~২০ পাক সম্পূর্ণ',
        detailBn: 'Sagittarius ও Perseus বাহুর মধ্যবর্তী শাখায় আমাদের সৌরজগতের অবস্থান।',
        evidence: 'OBS',
        color: '#fde047',
        jumpKind: 'system',
        jumpTarget: 'solar',
      },
    ],
  },
  {
    id: 'region',
    order: 2,
    titleBn: 'স্তর ২: অঞ্চল ও উপ-কাঠামো (Region Layer)',
    titleEn: 'Arms, Rings, CMZ & Local ISM Structures',
    badgeBn: 'CMZ · 3-kpc · র‍্যাডক্লিফ ওয়েভ',
    summaryBn:
      'প্রতিটি সর্পিল বাহু, কেন্দ্রের ৫-কিলোপারসেক আণবিক বলয়, Near/Far 3-kpc অভ্যন্তরীণ বাহু, Central Molecular Zone (Sgr B2 জৈব অণু), এবং সূর্যের আশপাশের Local Bubble ও ৯,০০০ আ.ব. Radcliffe Wave।',
    statsBn: [
      { label: 'CMZ ও ৫-kpc বলয়', value: 'গ্যালাক্সির সর্বাধিক তারা-জন্ম' },
      { label: 'Radcliffe Wave', value: '~৯,০০০ আ.ব. ঢেউখেলানো গ্যাস' },
      { label: 'Local Bubble / Cloud', value: '~৩০০–১,০০০ আ.ব. / ~৩০ আ.ব.' },
    ],
    evidence: 'OBS',
    provenanceNoteBn: 'BeSSeL VLBI মেজার সার্ভে, Herschel/Spitzer ও Gaia 3D ধূলি মানচিত্র (Alves et al. 2020)।',
    objects: [
      {
        id: 'cmz_sgr_b2',
        name: 'Central Molecular Zone (CMZ) & Sagittarius B2',
        nameBn: 'সেন্ট্রাল মলিকিউলার জোন ও Sgr B2 মেঘ',
        sublabelBn: 'জটিল জৈব অণু (অ্যালকোহল/চিনি-পূর্বসূরি) ও Arches/Quintuplet',
        detailBn: 'Sgr A*-এর চারপাশের অতিঘন আণবিক অঞ্চল এবং ৫–৩০ আ.ব.-এর ১ কোটি °C এক্স-রে গ্যাস চাকতি।',
        evidence: 'OBS',
        color: '#fb923c',
        jumpKind: 'landmark',
        jumpTarget: 'cmz_sgr_b2',
      },
      {
        id: 'near_far_3kpc_arms',
        name: 'Near & Far 3-kpc Arms',
        nameBn: 'Near ও Far 3-kpc প্রসারমান গ্যাসীয় বাহু',
        sublabelBn: 'গ্যালাকটিক বারের দুই পাশে ~১০,০০০ আ.ব. অভ্যন্তরীণ বাহু',
        detailBn: 'কেন্দ্র থেকে প্রবাহিত গ্যাসীয় বাহু; দূরবর্তী প্রান্ত রেডিও/ইনফ্রারেডে শনাক্ত।',
        evidence: 'OBS',
        color: '#f59e0b',
        jumpKind: 'landmark',
        jumpTarget: 'near_far_3kpc_arms',
      },
      {
        id: 'molecular_ring_5kpc',
        name: '5-kpc Molecular Gas Ring',
        nameBn: '৫-কিলোপারসেক আণবিক গ্যাস বলয়',
        sublabelBn: '~১৬,০০০ আ.ব. ব্যাসার্ধে শীতল H₂ মেঘের বলয়',
        detailBn: 'আকাশগঙ্গার মোট আণবিক গ্যাস ও নবজাত তারার বড় অংশ এখানে ঘনীভূত।',
        evidence: 'OBS',
        color: '#fb923c',
        jumpKind: 'landmark',
        jumpTarget: 'molecular_ring_5kpc',
      },
      {
        id: 'radcliffe_wave',
        name: 'Radcliffe Wave & Local Bubble',
        nameBn: 'র‍্যাডক্লিফ ওয়েভ ও স্থানীয় বুদ্বুদ',
        sublabelBn: '~৯,০০০ আ.ব. তরঙ্গ + সূর্য-বেষ্টিত ৩০ আ.ব. গ্যাস মেঘ',
        detailBn: 'প্রাচীন সুপারনোভায় সৃষ্ট ফাঁপা Local Bubble এবং নিকটবর্তী তারকা-নার্সারি যুক্ত গ্যাস-তরঙ্গ।',
        evidence: 'OBS',
        color: '#22d3ee',
        jumpKind: 'landmark',
        jumpTarget: 'radcliffe_wave',
      },
    ],
  },
  {
    id: 'cluster',
    order: 3,
    titleBn: 'স্তর ৩: নক্ষত্রগুচ্ছ ও সমিতি (Cluster Layer)',
    titleEn: 'Globular Clusters, Open Clusters & OB Associations',
    badgeBn: '২০১ গ্লোবুলার · ১,০০০+ মুক্ত গুচ্ছ',
    summaryBn:
      'আকাশগঙ্গার হ্যালোতে ১০–১৩ বিলিয়ন বছর বয়সী ১৫০–২০১টি গ্লোবুলার ক্লাস্টার (৮০%+ ধনু-বৃশ্চিক-সর্পধারী অঞ্চলে; ৪৬টিতে পালসার) এবং ডিস্কে ১,০০০+ তরুণ মুক্ত গুচ্ছ ও OB সমিতি।',
    statsBn: [
      { label: 'গ্লোবুলার ক্লাস্টার', value: '১৫০+ নিশ্চিত · ২০১ তালিকাভুক্ত' },
      { label: 'দূরত্ব পরিসর', value: '৬,০৩০ – ৪,৮০,০০০ আ.ব.' },
      { label: 'মুক্ত গুচ্ছ (ডিস্ক)', value: '১,০০০+ (<৫০ কোটি বছর)' },
    ],
    evidence: 'OBS',
    provenanceNoteBn: 'Harlow Shapley (১৯১৮) এই গুচ্ছগুলোর বণ্টন থেকেই সূর্যের প্রান্তীয় অবস্থান প্রমাণ করেন।',
    objects: [
      {
        id: 'omega_centauri',
        name: 'Omega Centauri (NGC 5139)',
        nameBn: 'ওমেগা সেন্টরি (~১ কোটি নক্ষত্র)',
        sublabelBn: 'বৃহত্তম গ্লোবুলার · ১৫,৮০০–১৭,৭০০ আ.ব.',
        detailBn: 'সম্ভবত এক বিলুপ্ত বামন ছায়াপথের অবশিষ্ট কেন্দ্র।',
        evidence: 'OBS',
        color: '#fef08a',
        jumpKind: 'landmark',
        jumpTarget: 'omega_centauri',
      },
      {
        id: 'ngc_104_47tuc',
        name: '47 Tucanae (NGC 104)',
        nameBn: '৪৭ টুকানি (দ্বিতীয় উজ্জ্বলতম)',
        sublabelBn: 'ম্যাগনিটিউড ৪.০৯ · ~১৪,৫০০–১৪,৭০০ আ.ব.',
        detailBn: 'অসংখ্য মিলিসেকেন্ড পালসার ও এক্স-রে বাইনারিসমৃদ্ধ প্রাচীন গুচ্ছ।',
        evidence: 'OBS',
        color: '#fef08a',
        jumpKind: 'landmark',
        jumpTarget: 'ngc_104_47tuc',
      },
      {
        id: 'm4_globular',
        name: 'M4 Spider Globular Cluster',
        nameBn: 'M4 নিকটতম গ্লোবুলার ক্লাস্টার',
        sublabelBn: '~৬,০৩৩ আ.ব. · ২০২৩ গবেষণায় কেন্দ্রে ~৮০০ M☉ ভর',
        detailBn: 'পালসার-সাদা বামন জোড়ার চারপাশে কক্ষপথে গ্রহ (PSR B1620-26 b) থাকার রিপোর্ট রয়েছে।',
        evidence: 'OBS',
        color: '#fde68a',
        jumpKind: 'landmark',
        jumpTarget: 'm4_globular',
      },
      {
        id: 'pleiades',
        name: 'Pleiades (M45) & Hyades Open Clusters',
        nameBn: 'কৃত্তিকা (M45 · ৪৪৪ আ.ব.) ও হায়াডিস (১৫৩ আ.ব.)',
        sublabelBn: 'সাত বোন · নিকটতম মুক্ত তারাপুঞ্জসমূহ',
        detailBn: 'তরুণ নীল B-তারার Pleiades ও নিকটতম Hyades; আরও রয়েছে Double Cluster, M11, Westerlund 1, Orion OB।',
        evidence: 'OBS',
        color: '#93c5fd',
        jumpKind: 'landmark',
        jumpTarget: 'pleiades',
      },
    ],
  },
  {
    id: 'star-system',
    order: 4,
    titleBn: 'স্তর ৪: নক্ষত্র ও নক্ষত্রব্যবস্থা (Star System Layer)',
    titleEn: 'Single, Binary & Multiple Star Systems (O–M Classes)',
    badgeBn: '১০০–৪০০B তারা · <১% মাপা',
    summaryBn:
      'O-B-A-F-G-K-M শ্রেণির নক্ষত্র (~৭০–৭৫% লাল বামন); অর্ধেকের বেশি একা নয় (দ্বৈত/বহু-নক্ষত্র)। প্রাচীনতম পরিচিত নক্ষত্র HE 1523-0901 (~১৩.২ বিলিয়ন বছর)। আকাশের নক্ষত্রমণ্ডল (৮৮টি) এগুলোর থেকে আলাদা!',
    statsBn: [
      { label: 'মোট / Gaia-মাপা', value: '১০০–৪০০ বিলিয়ন / ~১.৮–২ বিলিয়ন' },
      { label: '২০ আ.ব.-এ শুমারি', value: '৯৫ তন্ত্রে ১৩৩ বস্তু (৭৮ লাল বামন)' },
      { label: 'ভবিষ্যৎ সাক্ষাৎ', value: 'Gliese 710 (~১.২৯ Myr-এ ০.১৭ আ.ব.)' },
    ],
    evidence: 'OBS',
    provenanceNoteBn: 'আকাশের IAU ৮৮ নক্ষত্রমণ্ডল দৃষ্টিগোচর মানচিত্র—বাস্তব মহাকর্ষীয় নক্ষত্রব্যবস্থা নয়।',
    objects: [
      {
        id: 'proxima',
        name: 'Alpha Centauri A/B & Proxima Centauri',
        nameBn: 'আলফা ও প্রক্সিমা সেন্টাউরি (ত্রৈত ব্যবস্থা)',
        sublabelBn: '৪.২৪৬৫ – ৪.৩৭ আ.ব. · নিকটতম নক্ষত্র-জগৎ',
        detailBn: 'লাল বামন প্রক্সিমা + সূর্য-সদৃশ জোড়া Alpha Centauri A ও B।',
        evidence: 'OBS',
        color: '#ef4444',
        jumpKind: 'system',
        jumpTarget: 'proxima',
      },
      {
        id: 'sirius',
        name: 'Sirius A & B (লুব্ধক)',
        nameBn: 'লুব্ধক A ও শ্বেত বামন B (৮.৬ আ.ব.)',
        sublabelBn: 'রাতের আকাশের উজ্জ্বলতম তারা · ৫০.১ বছর দ্বৈত কক্ষপথ',
        detailBn: '২০ আলোকবর্ষের মধ্যে সবচেয়ে ভারী ও দীপ্তিমান বস্তু; সঙ্গী Sirius B পৃথিবী-আকারের।',
        evidence: 'OBS',
        color: '#e0f2fe',
        jumpKind: 'system',
        jumpTarget: 'sirius',
      },
      {
        id: 'betelgeuse',
        name: 'Betelgeuse (আর্দ্রা) & Rigel',
        nameBn: 'আর্দ্রা / বিটেলজুস (লাল সুপারজায়ান্ট)',
        sublabelBn: '~৫৪৮ আ.ব. · ~৭৬০ সূর্যব্যাসার্ধ (সুপারনোভা প্রার্থী)',
        detailBn: 'কালপুরুষ মণ্ডলের দিগ্দিশারী অতিকায় তারা; আগামী ~১ লক্ষ বছরে সুপারনোভা হতে পারে।',
        evidence: 'OBS',
        color: '#f97316',
        jumpKind: 'system',
        jumpTarget: 'betelgeuse',
      },
      {
        id: 's2_star',
        name: 'S2 / S4714 Relativistic Center Stars',
        nameBn: 'S2 (১৬ বছর কক্ষপথ) ও S4714 (আলোর ~৮% বেগ)',
        sublabelBn: 'Sgr A*-এর আপেক্ষিকতা পরীক্ষাগার (Nobel ২০২০)',
        detailBn: 'Genzel ও Ghez-এর এই কক্ষপথ পর্যবেক্ষণ থেকেই Sgr A*-এর ভর নিশ্চিত হয়।',
        evidence: 'OBS',
        color: '#fef08a',
        jumpKind: 'landmark',
        jumpTarget: 's2_star',
      },
    ],
  },
  {
    id: 'planetary',
    order: 5,
    titleBn: 'স্তর ৫: বহির্গ্রহ, চাঁদ ও যাযাবর (Planetary Layer)',
    titleEn: 'Exoplanets, Exomoons, Belts & Rogue Worlds',
    badgeBn: '৬,৪৭৩ নিশ্চিত · ৬ জৈব/জল জগৎ',
    summaryBn:
      '১৯ নভেম্বর ২০২৬ পর্যন্ত NASA Exoplanet Archive-এ ৬,৪৭৩টি নিশ্চিত বহির্গ্রহ (Kepler ২,৭৮৭ · TESS ১,০২৭ · প্রার্থী ৮,১৭৫)। গ্যালাক্সিতে প্রকৃত সংখ্যা ≥১০০ বিলিয়ন থেকে ১ ট্রিলিয়ন। এখনও কোনো এক্সোমুন নিশ্চিত হয়নি।',
    statsBn: [
      { label: 'সবচেয়ে সাধারণ শ্রেণি', value: 'Sub-Neptune (সৌরজগতে নেই)' },
      { label: 'এক্সোমুন অবস্থা', value: '০ নিশ্চিত (Kepler-1625b-i/1708b-i প্রার্থী)' },
      { label: 'আন্তঃনাক্ষত্রিক অতিথি', value: 'ʻOumuamua, Borisov, 3I/ATLAS' },
    ],
    evidence: 'OBS',
    provenanceNoteBn: 'তথ্য NASA Exoplanet Archive (১৯ নভে ২০২৬); বাসযোগ্য অঞ্চল মানেই প্রাণ থাকা নয়।',
    objects: [
      {
        id: 'trappist',
        name: 'TRAPPIST-1 (7 Earth-sized Planets)',
        nameBn: 'TRAPPIST-1 (৭ পাথুরে গ্রহ · ৪০.৭ আ.ব.)',
        sublabelBn: 'd, e, f, g বাসযোগ্য অঞ্চলে · JWST-এ ভেতরের ২টিতে বায়ু নেই',
        detailBn: 'বয়স ৭.৬±২.২ বিলিয়ন বছর; সব গ্রহ সম্ভবত জোয়ার-লকড (tidally locked)।',
        evidence: 'OBS',
        color: '#a855f7',
        jumpKind: 'system',
        jumpTarget: 'trappist',
      },
      {
        id: 'kepler16',
        name: 'Kepler-16b (Circumbinary Tatooine)',
        nameBn: 'Kepler-16b (দুই সূর্যের গ্রহ · ২৪৫ আ.ব.)',
        sublabelBn: 'বাইনারি তারাকে কেন্দ্র করে প্রদক্ষিণকারী বাস্তব "ট্যাটুইন"',
        detailBn: 'দুটি নক্ষত্রের চারপাশে আবর্তিত শনি-ভরের বহির্গ্রহ।',
        evidence: 'OBS',
        color: '#f59e0b',
        jumpKind: 'system',
        jumpTarget: 'kepler16',
      },
      {
        id: 'k2_18',
        name: 'K2-18b (Hycean / Water World Candidate)',
        nameBn: 'K2-18b (সম্ভাব্য জলজগৎ · ১২৪ আ.ব.)',
        sublabelBn: 'JWST বর্ণালীতে CH₄/CO₂ · DMS সংকেত নিয়ে বৈজ্ঞানিক বিতর্ক',
        detailBn: 'Sub-Neptune শ্রেণির গ্রহ—গভীর মহাসাগর ও হাইড্রোজেন বায়ুমণ্ডলের সম্ভাব্য জগৎ।',
        evidence: 'OBS',
        color: '#38bdf8',
        jumpKind: 'system',
        jumpTarget: 'k2_18',
      },
      {
        id: 'cancri55',
        name: '55 Cancri e & 51 Pegasi b',
        nameBn: '৫৫ ক্যানক্রি e (১৮ ঘ. বছর) ও ৫১ পেগাসি b',
        sublabelBn: 'লাভা সুপার-আর্থ ও ১৯৯৫-এর প্রথম সূর্যসদৃশ বহির্গ্রহ',
        detailBn: 'আরও উজ্জ্বল উদাহরণ: Barnard b–e (২০২৪–২৫), Kepler-90 (৮ গ্রহ), KELT-9b (৪,৩০০°C), HD 189733 b (কাচের বৃষ্টি)।',
        evidence: 'OBS',
        color: '#ef4444',
        jumpKind: 'system',
        jumpTarget: 'cancri55',
      },
    ],
  },
  {
    id: 'nebula',
    order: 6,
    titleBn: 'স্তর ৬: নীহারিকা — জন্মস্থান ও সমাধি (Nebula Layer)',
    titleEn: 'Emission, Reflection, Dark, Planetary, Protoplanetary & SNR',
    badgeBn: '৪৮ নিঃসরণ · ৬১ গ্রহীয় · ২৪ অন্ধকার',
    summaryBn:
      'উজ্জ্বল তালিকা অনুযায়ী ৪৮ নিঃসরণ, ১৫ প্রতিফলন, ২৪ অন্ধকার, ৬১ প্ল্যানেটারি ও ১৮ সুপারনোভা অবশেষ নীহারিকা—নক্ষত্র গঠনের ৬ ধাপ থেকে নক্ষত্রের সমাধিক্ষেত্র পর্যন্ত।',
    statsBn: [
      { label: 'শীতলতম পরিচিত স্থান', value: 'বুমেরাং নীহারিকা (১ K / −২৭২ °C)' },
      { label: 'নিকটতম ডার্ক মেঘ', value: 'কোলস্যাক (৬১৬ আ.ব.) ও Great Rift' },
      { label: 'নিকটতম জন্মক্ষেত্র', value: 'ওরিয়ন M42 (~১,৩৪৪ আ.ব.)' },
    ],
    evidence: 'OBS',
    provenanceNoteBn: 'হাবল, চন্দ্রা, JWST ও Go Astronomy উজ্জ্বল নীহারিকা শ্রেণিবিন্যাস (১ K প্রোটোপ্ল্যানেটারি বুমেরাংসহ)।',
    objects: [
      {
        id: 'orion_nebula',
        name: 'Orion (M42), Eagle (M16) & Carina Nebulae',
        nameBn: 'ওরিয়ন (M42), ঈগল (M16 সৃষ্টির স্তম্ভ) ও ক্যারিনা',
        sublabelBn: 'সর্পিল বাহুর প্রধান নিঃসরণ (H II) তারা-জন্মক্ষেত্র',
        detailBn: 'সাথে রয়েছে Lagoon (M8), Trifid (M20) ও Rosette নীহারিকা।',
        evidence: 'OBS',
        color: '#f472b6',
        jumpKind: 'landmark',
        jumpTarget: 'orion_nebula',
      },
      {
        id: 'coalsack_nebula',
        name: 'Coalsack Nebula & Great Rift',
        nameBn: 'কোলস্যাক অন্ধকার নীহারিকা (৬১৬ আ.ব.) ও গ্রেট রিফট',
        sublabelBn: 'শীতল ধূলির পর্দা—পেছনের তারা ঢেকে দেয়',
        detailBn: 'আদিবাসী জ্যোতির্বিজ্ঞানে "আকাশের ইমুর মাথা"; Horsehead-ও (Barnard 33) এর অন্তর্ভুক্ত।',
        evidence: 'OBS',
        color: '#64748b',
        jumpKind: 'landmark',
        jumpTarget: 'coalsack_nebula',
      },
      {
        id: 'ring_nebula_m57',
        name: 'Ring Nebula (M57) & Boomerang Nebula',
        nameBn: 'রিং গ্রহীয় (M57) ও বুমেরাং নীহারিকা (১ K)',
        sublabelBn: 'মৃত সূর্যসদৃশ তারার গ্যাস খোল ও মহাবিশ্বের শীতলতম স্থান',
        detailBn: 'এছাড়াও Dumbbell (M27), Helix ("Eye of God") ও Cat\'s Eye (NGC 6543) প্ল্যানেটারি নীহারিকা।',
        evidence: 'OBS',
        color: '#22d3ee',
        jumpKind: 'landmark',
        jumpTarget: 'ring_nebula_m57',
      },
      {
        id: 'cassiopeia_a',
        name: 'Cassiopeia A, Crab (M1) & Veil SNR',
        nameBn: 'ক্যাসিওপিয়া A (~১০,৮০০ আ.ব.), ক্র্যাব ও ভেইল অবশেষ',
        sublabelBn: 'সুপারনোভা বিস্ফোরণের প্রসারমান ধ্বংসাবশেষ',
        detailBn: 'আকাশগঙ্গায় প্রতি শতাব্দীতে ১–৩টি সুপারনোভা ঘটে; খালি চোখে শেষ দেখা ১৬০৪-এ (কেপলার SNR)।',
        evidence: 'OBS',
        color: '#fb7185',
        jumpKind: 'landmark',
        jumpTarget: 'cassiopeia_a',
      },
    ],
  },
  {
    id: 'compact',
    order: 7,
    titleBn: 'স্তর ৭: মৃত নক্ষত্র ও চরম বস্তু (Compact Objects)',
    titleEn: 'White Dwarfs, Pulsars, Magnetars & Black Holes',
    badgeBn: 'Sgr A* · ~১০B WD · ~১০ কোটি BH',
    summaryBn:
      'গ্যালাক্সিতে অনুমিত ~১,০০০ কোটি সাদা বামন (চা-চামচে ৫+ টন), ~১০০ কোটি নিউট্রন তারা/পালসার (৩,০০০+ চেনা), ~৩০ ম্যাগনেটার ও ~১০ কোটি নাক্ষত্রিক ব্ল্যাক হোল + কেন্দ্রে ১টি অতিভারী Sgr A*।',
    statsBn: [
      { label: 'নিকটতম ব্ল্যাক হোল', value: 'Gaia BH1 (~১,৫৬০ আ.ব.) · BH3 (৩৩ M☉)' },
      { label: 'দ্রুততম পালসার পিন', value: 'ক্র্যাব ৩০.২ Hz · ভেলা ১১.২ Hz' },
      { label: 'ম্যাগনেটার ক্ষেত্র', value: 'পৃথিবীর ~১০০ কোটি গুণ (SGR 1806−20)' },
    ],
    evidence: 'OBS',
    provenanceNoteBn: 'EHT (২০২২), Gaia DR3 astrometry (BH1/BH3 ২০২৪), Chandra X-ray ও Fermi/Swift পর্যবেক্ষণ।',
    objects: [
      {
        id: 'sgr_a',
        name: 'Sagittarius A* (SMBH)',
        nameBn: 'স্যাজিটেরিয়াস A* (~৪২.৯৭ লক্ষ M☉)',
        sublabelBn: 'প্রথম ছবি ১২ মে ২০২২ · EHT & GRAVITY (২০২০ নোবেল)',
        detailBn: 'ব্যাস ~৬৪.১ মিলিয়ন কিমি; স্পিন ০.৯০ ± ০.০৬; ধনু-বৃশ্চিক সীমানার দিকে।',
        evidence: 'OBS',
        color: '#fbbf24',
        jumpKind: 'landmark',
        jumpTarget: 'sgr_a',
      },
      {
        id: 'cygnus_x1_mw',
        name: 'Cygnus X-1 & Gaia BH3 (33 M☉)',
        nameBn: 'সিগনাস X-1 (২১.২ M☉) ও ভারী Gaia BH3 (৩৩ M☉)',
        sublabelBn: 'এক্স-রে বাইনারি অ্যাক্রিশন ও ২০২৪-এ শনাক্ত বৃহত্তম নাক্ষত্রিক BH',
        detailBn: 'V404 Cygni, GRS 1915+105 ও নিকটতম Gaia BH1 (~১,৫৬০ আ.ব.) এর অন্তর্ভুক্ত।',
        evidence: 'OBS',
        color: '#a855f7',
        jumpKind: 'landmark',
        jumpTarget: 'gaia_bh3',
      },
      {
        id: 'sgr_1806_20_magnetar',
        name: 'Magnetar SGR 1806−20',
        nameBn: 'ম্যাগনেটার SGR 1806−20 (~৫০,০০০ আ.ব.)',
        sublabelBn: '২০০৪-এর মহা-ঝলক পৃথিবীর বায়ুমণ্ডল পর্যন্ত কাঁপিয়ে দিয়েছিল',
        detailBn: 'অতি-চুম্বকীয় নিউট্রন তারা—গ্যালাক্সিতে ~৩০টির মতো পরিচিত।',
        evidence: 'OBS',
        color: '#ec4899',
        jumpKind: 'landmark',
        jumpTarget: 'sgr_1806_20_magnetar',
      },
      {
        id: 'crab_nebula',
        name: 'Crab Pulsar & Vela Pulsar',
        nameBn: 'ক্র্যাব (৩০.২ বার/সে) ও ভেলা পালসার',
        sublabelBn: 'শহরের আকারে ~১০০ মিলিয়ন টন/ঘন-সেমি ঘনত্বের নিউট্রন তারা',
        detailBn: 'সুপারনোভায় সৃষ্ট দ্রুত ঘূর্ণায়মান রেডিও/এক্স-রে আলোকস্তম্ভ।',
        evidence: 'OBS',
        color: '#38bdf8',
        jumpKind: 'system',
        jumpTarget: 'crab_pulsar',
      },
    ],
  },
  {
    id: 'satellite-stream',
    order: 8,
    titleBn: 'স্তর ৮: উপগ্রহ ছায়াপথ ও নক্ষত্রপ্রবাহ (Satellites & Streams)',
    titleEn: '61–68 Satellite Dwarfs & Galactic Merger Fossils',
    badgeBn: 'LMC · SMC · Gaia-Enceladus · শক্তির/শিব',
    summaryBn:
      '৪২০ kpc (~১.৪ Mly)-এর মধ্যে ৬১–৬৮টি উপগ্রহ ছায়াপথ (৪৮টি অতি-ক্ষীণ ডার্ক-ম্যাটার ডমিন্যান্ট বামন) ও অতীতের "গ্যালাক্টিক নরখাদক" ইতিহাসের সাক্ষী নক্ষত্রপ্রবাহ।',
    statsBn: [
      { label: 'নিকটতম স্যাটেলাইট', value: 'Canis Major (~২৫k) · Draco II (~৭০.৪k)' },
      { label: 'LMC / SMC দূরত্ব', value: '~১.৬–২.০ লক্ষ আ.ব. (সম্ভবত ১ম পাশ)' },
      { label: 'বৃহত্তম একীভবন', value: 'Gaia-Enceladus (~৮–১০ Gyr আগে)' },
    ],
    evidence: 'OBS',
    provenanceNoteBn: 'Gaia DR3, SDSS, DES, Pan-STARRS, HSC ও DELVE; ভবিষ্যৎ Vera Rubin জরিপে উপগ্রহ সংখ্যা প্রায় দ্বিগুণ হবে।',
    objects: [
      {
        id: 'sagittarius_stream',
        name: 'Sagittarius Dwarf & Polar Tidal Stream',
        nameBn: 'স্যাজিটেরিয়াস বামন (~৮১–৮৫k আ.ব.) ও টাইডাল স্ট্রিম',
        sublabelBn: '৭ বিলিয়ন বছরে বারবার ডিস্ক ভেদ · আগামী ১০ কোটি বছরে আবার',
        detailBn: 'এর কেন্দ্রে রয়েছে M54 গ্লোবুলার ক্লাস্টার; হ্যালোজুড়ে মেরু-প্রদক্ষিণকারী নক্ষত্র-ফিতা।',
        evidence: 'OBS',
        color: '#c084fc',
        jumpKind: 'landmark',
        jumpTarget: 'sagittarius_stream',
      },
      {
        id: 'gaia_enceladus_stream',
        name: 'Gaia-Enceladus & Helmi / GD-1 / Orphan Streams',
        nameBn: 'গাইয়া-এনসেলাডাস (৮–১০ Gyr), GD-1, Helmi ও Virgo প্রবাহ',
        sublabelBn: 'হ্যালোতে আজও উল্টো দিকে ঘোরা গ্রাস-করা ছায়াপথের তারা',
        detailBn: 'আকাশগঙ্গা অতীতের ছোট প্রতিবেশীদের খেয়ে বড় হয়েছে তার সরাসরি Gaia প্রমাণ।',
        evidence: 'REC',
        color: '#38bdf8',
        jumpKind: 'landmark',
        jumpTarget: 'gaia_enceladus_stream',
      },
      {
        id: 'shakti_shiva_core',
        name: 'Shakti & Shiva Ancient Galactic Structures',
        nameBn: 'শক্তি (Shakti) ও শিব (Shiva) আদি কাঠামো (~১২–১৩ Gyr)',
        sublabelBn: 'আকাশগঙ্গার একেবারে প্রাথমিক গঠনের প্রাচীন নক্ষত্রপ্রবাহ (Gaia)',
        detailBn: 'প্রাচীনতম নক্ষত্র HE 1523-0901 (~১৩.২ Gyr)-এর সমসাময়িক আদি মিলন-সূত্র।',
        evidence: 'OBS',
        color: '#fbbf24',
        jumpKind: 'landmark',
        jumpTarget: 'shakti_shiva_core',
      },
      {
        id: 'lmc',
        name: 'LMC, SMC, Fornax, Sculptor & Leo T',
        nameBn: 'বৃহৎ ও ক্ষুদ্র ম্যাগেলানিক মেঘ + বামন উপগ্রহসমূহ',
        sublabelBn: 'LMC (~৩০B তারা, ১০% MW ভর), Draco, Carina, UMi, Leo T (১.৪ Mly)',
        detailBn: 'হাবল বেগ-পরিমাপ ইঙ্গিত করে LMC/SMC হয়তো প্রথমবারের মতো আকাশগঙ্গার পাশ দিয়ে যাচ্ছে।',
        evidence: 'OBS',
        color: '#f472b6',
        jumpKind: 'local-galaxy',
        jumpTarget: 'lmc',
      },
    ],
  },
  {
    id: 'environment',
    order: 9,
    titleBn: 'স্তর ৯: মহাজাগতিক পরিবেশ ও ভবিষ্যৎ (Environment)',
    titleEn: 'ISM, Dark Matter Halo, Fermi/eROSITA & Milkomeda',
    badgeBn: '৯০% ডার্ক ম্যাটার · ফার্মি/ইরোসিটা · মিল্কোমিডা',
    summaryBn:
      'আন্তঃনাক্ষত্রিক মাধ্যম (৯০% H, ১০% He, ~১% ধূলি, জৈব অণু, চৌম্বকক্ষেত্র ও কসমিক রে), ~১০ লক্ষ আ.ব. ডার্ক ম্যাটার হ্যালো, ফার্মি-ইরোসিটা বুদ্বুদ এবং ৪–৫ বিলিয়ন বছরে অ্যান্ড্রোমিডার সাথে মিল্কোমিডা মিলন।',
    statsBn: [
      { label: 'তারা-জন্ম হার (বর্তমান)', value: 'বছরে গড়ে ~১–২ সৌরভর' },
      { label: 'পলাতক তারা (S5-HVS1)', value: '~১,৭০০ কিমি/সেকেন্ড (Sgr A* ছোঁড়া)' },
      { label: 'অ্যান্ড্রোমিডা মিলন গতি', value: '~১১০ কিমি/সেকেন্ড (~৪–৫ Gyr)' },
    ],
    evidence: 'REC',
    provenanceNoteBn: 'কন্ট্রোল প্যানেল থেকে "ডার্ক ম্যাটার হ্যালো" স্তরটি ৩ডি-তে চালু/বন্ধ করে হ্যালো ও ডিস্কের অনুপাত দেখুন।',
    objects: [
      {
        id: 'erosita_bubbles',
        name: 'Fermi Gamma & eROSITA X-ray Bubbles',
        nameBn: 'ফার্মি (২৫k আ.ব.) ও ইরোসিটা X-ray বাবল (৪৫k+ আ.ব.)',
        sublabelBn: 'Sgr A*-এর প্রাচীন বিস্ফোরণের ৫০,০০০+ আ.ব. মেরু-বুদ্বুদ',
        detailBn: '৩০ লক্ষ K উত্তপ্ত প্লাজমা খোলস ও গামা-রশ্মির দ্বৈত লোব।',
        evidence: 'OBS',
        color: '#e879f9',
        jumpKind: 'landmark',
        jumpTarget: 'fermi_bubbles',
      },
      {
        id: 's5_hvs1',
        name: 'Hypervelocity Star S5-HVS1 & ʻOumuamua Visitors',
        nameBn: 'পলাতক তারা S5-HVS1 (~১,৭০০ km/s) ও আন্তঃনাক্ষত্রিক অতিথি',
        sublabelBn: 'Sgr A* কর্তৃক নিক্ষিপ্ত তারা + ʻOumuamua (২০১৭), Borisov (১৯), 3I/ATLAS (২৫)',
        detailBn: 'S5-HVS1 একসময় ছায়াপথের মহাকর্ষ কাটিয়ে বাইরে বেরিয়ে যাবে।',
        evidence: 'OBS',
        color: '#22d3ee',
        jumpKind: 'landmark',
        jumpTarget: 's5_hvs1',
      },
      {
        id: 'dm_halo_env',
        name: 'Dark Matter Halo (~1 Mly / 952 kly)',
        nameBn: 'ডার্ক ম্যাটার হ্যালো (মোট ভরের ~৮৫–৯০%+)',
        sublabelBn: 'বাইরের তারা ও গ্যাসের সমতল রোটেশন কার্ভের মূল কারণ',
        detailBn: 'ভিজ্যুয়াল কন্ট্রোল প্যানেলে "ডার্ক ম্যাটার" সুইচ দিয়ে ৩ডি-তে হ্যালোটি দৃশ্যমান করুন।',
        evidence: 'REC',
        color: '#818cf8',
        jumpKind: 'landmark',
        jumpTarget: 'm13_hercules',
      },
      {
        id: 'cosmic_address_env',
        name: 'Local Group -> Virgo -> Laniakea -> Great Attractor',
        nameBn: 'মিল্কোমিডা ভবিষ্যৎ ও মহাজাগতিক ঠিকানা',
        sublabelBn: 'পৃথিবী → সৌরজগৎ → ওরিয়ন → আকাশগঙ্গা → লোকাল গ্রুপ → ল্যানিয়াকিয়া',
        detailBn: 'প্রত্যক্ষ নক্ষত্র-সংঘর্ষ প্রায় না হয়েই আকাশগঙ্গা + অ্যান্ড্রোমিডা মিলিত হয়ে উপবৃত্তাকার মিল্কোমিডা তৈরি করবে।',
        evidence: 'SIM',
        color: '#a855f7',
        jumpKind: 'local-galaxy',
        jumpTarget: 'andromeda',
      },
    ],
  },
];
