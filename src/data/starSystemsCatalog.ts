/**
 * Extended Star Systems, Solar System Dwarf Planets, Deep-Space Probes &
 * Exoplanet / Exotic Remnant Systems Catalog (Scale 4 & 5).
 *
 * Sourced from NASA JPL Horizons, Minor Planet Center, NASA Exoplanet Archive,
 * Chandra X-ray Observatory, and ESA Gaia DR3.
 */
import { PlanetData, ProbeData, StarSystemData } from '../core/types';

export interface ExtraMoonData {
  id: string;
  name: string;
  nameBn: string;
  radiusRatio: number;
  distanceVR: number;
  periodDays: number;
  retrograde?: boolean;
  equatorial?: boolean;
  inclination?: number;
  color?: string;
}

export const SOLAR_DWARF_PLANETS: PlanetData[] = [
  {
    id: 'ceres',
    name: '1 Ceres',
    nameBn: 'সেরেস (বামন গ্রহ)',
    shortName: 'Ceres',
    shortNameBn: 'সেরেস',
    orbitRadius: 32.5,
    radius: 0.42,
    speed: 0.28,
    tilt: 0.07,
    rotSpeed: 0.9,
    textureType: 'mercury',
    color: '#9ca3af',
    subtitle: 'Largest body in the Main Asteroid Belt',
    subtitleBn: 'প্রধান গ্রহাণু বলয়ের বৃহত্তম ও একমাত্র বামন গ্রহ',
    description:
      'Rocky-icy dwarf planet orbiting inside the Asteroid Belt between Mars and Jupiter, famous for bright sodium-carbonate salt deposits inside Occator Crater.',
    descriptionBn:
      'মঙ্গল ও বৃহস্পতির মধ্যবর্তী গ্রহাণু বলয়ে অবস্থিত একমাত্র বামন গ্রহ; ওকেটর ক্রেটারে উজ্জ্বল লবণ-জমাট ও ভূগর্ভস্থ লবণাক্ত জলের প্রমাণ মিলেছে।',
    isDwarf: true,
    inclination: 0.1848, // 10.59 deg
    eccentricity: 0.0758,
    orbitPeriodDays: 1681.63,
    rotationPeriodDays: 0.3781,
    semiMajorAU: 2.769,
    diameterKm: 939,
    visualStyle: 'dwarf-rocky',
    stats: [
      { label: 'ব্যাস', value: '৯৩৯ কিমি' },
      { label: 'দূরত্ব (a)', value: '২.৭৭ AU (গ্রহাণু বলয়)' },
      { label: 'কক্ষপথ কাল', value: '৪.৬ বছর' },
      { label: 'নতি', value: '১০.৫৯°' },
    ],
    sourceName: 'NASA Dawn / Ceres',
    sourceUrl: 'https://science.nasa.gov/dwarf-planets/ceres/',
  },
  {
    id: 'pluto',
    name: '134340 Pluto',
    nameBn: 'প্লুটো (বামন গ্রহ)',
    shortName: 'Pluto',
    shortNameBn: 'প্লুটো',
    orbitRadius: 68.5,
    radius: 0.56,
    speed: 0.06,
    tilt: 2.14, // 122.5 deg obliquity
    rotSpeed: -0.15,
    textureType: 'moon',
    color: '#e2c9ad',
    atmosphereColor: '#93c5fd',
    hasMoon: true,
    subtitle: 'King of the Kuiper Belt • Tombaugh Regio',
    subtitleBn: 'কুইপার বেল্টের প্রসিদ্ধ বামন গ্রহ ও হৃৎপিণ্ডাকার নাইট্রোজেন সমভূমি',
    description:
      'Complex icy world with nitrogen glaciers in the heart-shaped Tombaugh Regio, water-ice mountains, thin blue methane haze, and binary partner Charon.',
    descriptionBn:
      'নাইট্রোজেন বরফের হৃৎপিণ্ডাকার টমবো রেজিও, বরফের পাহাড়, পাতলা নীলাভ বায়ুমণ্ডল এবং যুগ্ম সহচর উপগ্রহ শ্যারন সমৃদ্ধ কুইপার বেল্টের জগৎ।',
    isDwarf: true,
    inclination: 0.2995, // 17.16 deg
    eccentricity: 0.2488,
    orbitPeriodDays: 90560,
    rotationPeriodDays: 6.3872,
    semiMajorAU: 39.482,
    diameterKm: 2377,
    visualStyle: 'dwarf-icy',
    stats: [
      { label: 'ব্যাস', value: '২,৩৭৭ কিমি' },
      { label: 'দূরত্ব (a)', value: '৩৯.৪৮ AU (কুইপার বেল্ট)' },
      { label: 'কক্ষপথ কাল', value: '২৪৭.৯ বছর' },
      { label: 'বৃহত্তম উপগ্রহ', value: 'শ্যারন (৫টি মোট)' },
    ],
    sourceName: 'NASA New Horizons / Pluto',
    sourceUrl: 'https://science.nasa.gov/dwarf-planets/pluto/',
  },
  {
    id: 'haumea',
    name: '136108 Haumea',
    nameBn: 'হাউমিয়া (বামন গ্রহ)',
    shortName: 'Haumea',
    shortNameBn: 'হাউমিয়া',
    orbitRadius: 73.5,
    radius: 0.46,
    speed: 0.052,
    tilt: 0.49,
    rotSpeed: 1.8,
    textureType: 't1_f',
    color: '#e0f2fe',
    hasThinRing: true,
    subtitle: 'Fast-spinning triaxial ellipsoid with a ring',
    subtitleBn: 'দ্রুত ঘূর্ণায়মান ডিম্বাকৃতি ও বলয়যুক্ত বামন গ্রহ',
    description:
      'One of the fastest-rotating large bodies in the Solar System (~3.9 hours per day), stretched into an egg shape with crystalline water ice and a narrow ring.',
    descriptionBn:
      'মাত্র ৩.৯ ঘণ্টায় নিজ অক্ষে একবার ঘুরে যাওয়া দ্রুততম ঘূর্ণায়মান বামন গ্রহ; এর গতির কারণে আকার ডিম্বাকৃতি এবং চারপাশে একটি সরু বলয় আছে।',
    isDwarf: true,
    inclination: 0.4924, // 28.21 deg
    eccentricity: 0.1964,
    orbitPeriodDays: 103410,
    rotationPeriodDays: 0.1631,
    semiMajorAU: 43.116,
    diameterKm: 1560,
    visualStyle: 'dwarf-icy',
    stats: [
      { label: 'আহ্নিক দিন', value: '৩.৯ ঘণ্টা (অতি দ্রুত)' },
      { label: 'দূরত্ব (a)', value: '৪৩.১২ AU' },
      { label: 'কক্ষপথ কাল', value: '২৮৩.৩ বছর' },
      { label: 'বৈশিষ্ট্য', value: 'উপবৃত্তাকার বলয় ও ২ চাঁদ' },
    ],
    sourceName: 'NASA Solar System / Haumea',
    sourceUrl: 'https://science.nasa.gov/dwarf-planets/haumea/',
  },
  {
    id: 'makemake',
    name: '136472 Makemake',
    nameBn: 'মাকেমাকে (বামন গ্রহ)',
    shortName: 'Makemake',
    shortNameBn: 'মাকেমাকে',
    orbitRadius: 77.5,
    radius: 0.44,
    speed: 0.048,
    tilt: 0.4,
    rotSpeed: 0.45,
    textureType: 'mars',
    color: '#d97757',
    subtitle: 'Reddish tholin-coated Kuiper Belt world',
    subtitleBn: 'লালচে থোলিন-আচ্ছাদিত উজ্জ্বল কুইপার বামন গ্রহ',
    description:
      'Second-brightest Kuiper Belt object after Pluto, coated in reddish-brown organic tholins and frozen methane/ethane.',
    descriptionBn:
      'প্লুটোর পর কুইপার বেল্টের দ্বিতীয় উজ্জ্বলতম বামন গ্রহ; এর পৃষ্ঠে লালচে-বাদামি থোলিন ও জমাটবদ্ধ মিথেন বরফ রয়েছে।',
    isDwarf: true,
    inclination: 0.5058, // 28.98 deg
    eccentricity: 0.1613,
    orbitPeriodDays: 111845,
    rotationPeriodDays: 0.9511,
    semiMajorAU: 45.43,
    diameterKm: 1430,
    visualStyle: 'dwarf-icy',
    stats: [
      { label: 'ব্যাস', value: '~১,৪৩০ কিমি' },
      { label: 'দূরত্ব (a)', value: '৪৫.৪৩ AU' },
      { label: 'কক্ষপথ কাল', value: '৩০৬.২ বছর' },
      { label: 'উপগ্রহ', value: '১টি (MK 2)' },
    ],
    sourceName: 'NASA Solar System / Makemake',
    sourceUrl: 'https://science.nasa.gov/dwarf-planets/makemake/',
  },
  {
    id: 'eris',
    name: '136199 Eris',
    nameBn: 'এরিস (দূরতম বামন গ্রহ)',
    shortName: 'Eris',
    shortNameBn: 'এরিস',
    orbitRadius: 85.5,
    radius: 0.54,
    speed: 0.036,
    tilt: 0.75,
    rotSpeed: 0.4,
    textureType: 't1_f',
    color: '#f1f5f9',
    subtitle: 'Most massive known dwarf planet in Scattered Disc',
    subtitleBn: 'স্ক্যাটার্ড ডিস্কের সর্বাধিক ভরের বামন গ্রহ (~৬৮ AU)',
    description:
      'Highly inclined (44°), eccentric scattered-disc world coated in ultra-reflective frozen nitrogen frost; its 2005 discovery redefined the term "planet".',
    descriptionBn:
      '৪৪° কাত কক্ষপথের অত্যন্ত প্রতিফলনশীল বরফাচ্ছন্ন বামন গ্রহ; প্লুটোর চেয়েও বেশি ভরবিশিষ্ট এরিসের আবিষ্কারেই "বামন গ্রহ" শ্রেণির জন্ম হয়।',
    isDwarf: true,
    inclination: 0.7686, // 44.04 deg
    eccentricity: 0.4361,
    orbitPeriodDays: 204199,
    rotationPeriodDays: 1.079,
    semiMajorAU: 67.864,
    diameterKm: 2326,
    visualStyle: 'dwarf-icy',
    stats: [
      { label: 'ব্যাস', value: '২,৩২৬ কিমি' },
      { label: 'দূরত্ব (a)', value: '৬৭.৮৬ AU (৯৭ AU পর্যন্ত)' },
      { label: 'কক্ষপথ কাল', value: '৫৫৯ বছর' },
      { label: 'উপগ্রহ', value: 'ডিসনোমিয়া (Dysnomia)' },
    ],
    sourceName: 'NASA Solar System / Eris',
    sourceUrl: 'https://science.nasa.gov/dwarf-planets/eris/',
  },
];

export const SOLAR_PROBES: ProbeData[] = [
  {
    id: 'parker_solar',
    name: 'Parker Solar Probe',
    nameBn: '🛰️ পার্কার সোলার প্রোব',
    distanceLabel: '~০.০৪৬ AU (সূর্যের করোনা)',
    color: '#fb923c',
    orbitRadius: 6.6,
    angle: 0.8,
    inclination: 0.06,
    description:
      'Fastest human-made spacecraft ever built (~692,000 km/h), diving directly through the Sun’s upper corona.',
    descriptionBn:
      'মানব ইতিহাসের দ্রুততম মহাকাশযান (~৬,৯২,০০০ কিমি/ঘণ্টা), যা সরাসরি সূর্যের উত্তপ্ত করোনায় প্রবেশ করে তথ্য সংগ্রহ করছে।',
    agency: 'NASA',
    launchedYear: 2018,
    sourceName: 'NASA Parker Solar Probe',
    sourceUrl: 'https://science.nasa.gov/mission/parker-solar-probe/',
  },
  {
    id: 'iss',
    name: 'International Space Station (ISS)',
    nameBn: '🛰️ আন্তর্জাতিক মহাকাশ স্টেশন (ISS)',
    distanceLabel: '১.০০ AU (পৃথিবী LEO · ৪০০ কিমি)',
    color: '#38bdf8',
    orbitRadius: 18.7,
    angle: 2.35,
    inclination: 0.02,
    description:
      'Crewed orbital laboratory circling Earth 16 times a day at ~408 km altitude.',
    descriptionBn:
      'পৃথিবী থেকে ~৪০৮ কিমি উচ্চতায় দিনে ১৬ বার পৃথিবী প্রদক্ষিণকারী আন্তর্জাতিক মহাকাশ গবেষণাগার।',
    agency: 'NASA / ESA / JAXA / CSA / Roscosmos',
    launchedYear: 1998,
    sourceName: 'NASA International Space Station',
    sourceUrl: 'https://www.nasa.gov/international-space-station/',
  },
  {
    id: 'jwst',
    name: 'James Webb Space Telescope (JWST)',
    nameBn: '🔭 জেমস ওয়েব স্পেস টেলিস্কোপ (JWST · L2)',
    distanceLabel: '১.০১ AU (Sun–Earth L2 · ১৫ লক্ষ কিমি)',
    color: '#facc15',
    orbitRadius: 21.6,
    angle: 0.92,
    inclination: 0.01,
    description:
      '6.5-meter gold-coated infrared observatory orbiting the Sun–Earth L2 Lagrange point 1.5 million km beyond Earth.',
    descriptionBn:
      'পৃথিবী থেকে ১৫ লক্ষ কিমি দূরে Sun–Earth L2 বিন্দুতে অবস্থানরত ৬.৫ মিটার সোনালি দর্পণের ইনফ্রারেড দূরবীন।',
    agency: 'NASA / ESA / CSA',
    launchedYear: 2021,
    sourceName: 'NASA Webb Space Telescope',
    sourceUrl: 'https://science.nasa.gov/mission/webb/',
  },
  {
    id: 'juno',
    name: 'Juno Jupiter Orbiter',
    nameBn: '🛰️ জুনো (বৃহস্পতি প্রোব)',
    distanceLabel: '~৫.২০ AU (বৃহস্পতি মেরু-কক্ষপথ)',
    color: '#fbbf24',
    orbitRadius: 37.2,
    angle: 4.15,
    inclination: 0.04,
    description:
      'Solar-powered polar orbiter probing Jupiter’s deep interior, magnetic field, auroras, and Galilean moons.',
    descriptionBn:
      'বৃহস্পতির অভ্যন্তরীণ গঠন, মেরুজ্যোতি ও গ্যালিলিয়ান উপগ্রহসমূহ পর্যবেক্ষণকারী নাসার সৌরচালিত মহাকাশযান।',
    agency: 'NASA JPL',
    launchedYear: 2011,
    sourceName: 'NASA Juno Mission',
    sourceUrl: 'https://science.nasa.gov/mission/juno/',
  },
  {
    id: 'cassini',
    name: 'Cassini–Huygens (Saturn Legacy)',
    nameBn: '🛰️ ক্যাসিনি–হাইগেনস (শনি)',
    distanceLabel: '~৯.৫৪ AU (শনি সিস্টেম)',
    color: '#fde047',
    orbitRadius: 46.8,
    angle: 5.2,
    inclination: 0.05,
    description:
      'Historic 13-year Saturn orbiter that discovered Enceladus’s water plumes and landed Huygens on Titan.',
    descriptionBn:
      '১৩ বছর শনিকে প্রদক্ষিণ করে এনসেলাডাসের জলীয় বাষ্পের ফোয়ারা ও টাইটানে হাইগেনস ল্যান্ডার নামানো ঐতিহাসিক অভিযান।',
    agency: 'NASA / ESA / ASI',
    launchedYear: 1997,
    sourceName: 'NASA Cassini Mission',
    sourceUrl: 'https://science.nasa.gov/mission/cassini/',
  },
  {
    id: 'new_horizons',
    name: 'New Horizons',
    nameBn: '🛰️ নিউ হরাইজনস (কুইপার বেল্ট)',
    distanceLabel: '~৬০ AU (কুইপার বেল্ট)',
    color: '#c084fc',
    orbitRadius: 76.0,
    angle: 1.48,
    inclination: 0.04,
    description:
      'First spacecraft to explore Pluto (2015) and Kuiper Belt object Arrokoth (2019), now cruising outward across the Kuiper Belt.',
    descriptionBn:
      '২০১৫ সালে প্লুটো এবং ২০১৯ সালে আরোকথের প্রথম ক্লোজ-আপ ছবি তোলা কুইপার বেল্ট অভিযাত্রী যান।',
    agency: 'NASA / JHUAPL',
    launchedYear: 2006,
    sourceName: 'NASA New Horizons',
    sourceUrl: 'https://science.nasa.gov/mission/new-horizons/',
  },
  {
    id: 'voyager_2',
    name: 'Voyager 2',
    nameBn: '🛰️ ভয়েজার ২ (~১৩৮ AU · আন্তঃনাক্ষত্রিক)',
    distanceLabel: '~১৩৮ AU (আন্তঃনাক্ষত্রিক মহাশূন্য)',
    color: '#34d399',
    orbitRadius: 92.0,
    angle: 3.72,
    inclination: -0.58,
    description:
      'Only spacecraft ever to visit all four giant planets (Jupiter, Saturn, Uranus, Neptune), now measuring interstellar plasma beyond the heliopause.',
    descriptionBn:
      'বৃহস্পতি, শনি, ইউরেনাস ও নেপচুন—চারটি দানব গ্রহই ভ্রমণ করা একমাত্র মহাকাশযান; বর্তমানে হেলিওপজের বাইরে অবস্থান করছে।',
    agency: 'NASA JPL',
    launchedYear: 1977,
    sourceName: 'NASA Voyager Interstellar Mission',
    sourceUrl: 'https://science.nasa.gov/mission/voyager/',
  },
  {
    id: 'voyager_1',
    name: 'Voyager 1 (Farthest Spacecraft)',
    nameBn: '🚀 ভয়েজার ১ (~১৬৬ AU · দূরতম মানবসৃষ্ট যান)',
    distanceLabel: '~১৬৬+ AU (আন্তঃনাক্ষত্রিক মহাশূন্য)',
    color: '#22d3ee',
    orbitRadius: 98.5,
    angle: 0.42,
    inclination: 0.61,
    description:
      'Farthest human-made object from Earth (~166+ AU / >24.8 billion km), carrying the Golden Record into interstellar space.',
    descriptionBn:
      'পৃথিবী থেকে ~১৬৬ AU (~২,৪৮০ কোটি কিমি) দূরে আন্তঃনাক্ষত্রিক মহাশূন্যে যাত্রারত মানবসৃষ্ট দূরতম মহাকাশযান (গোল্ডেন রেকর্ডবাহী)।',
    agency: 'NASA JPL',
    launchedYear: 1977,
    sourceName: 'NASA Voyager 1 Status',
    sourceUrl: 'https://science.nasa.gov/mission/voyager/',
  },
];

export const EXTRA_PLANET_MOONS: Record<string, ExtraMoonData[]> = {
  pluto: [
    {
      id: 'charon',
      name: 'Charon',
      nameBn: 'শ্যারন (যুগ্ম বামন সহচর)',
      radiusRatio: 0.51,
      distanceVR: 3.1,
      periodDays: 6.38723,
      equatorial: true,
      color: '#9ca3af',
    },
  ],
  haumea: [
    {
      id: 'hiiaka',
      name: "Hi'iaka",
      nameBn: 'হিইয়াকা',
      radiusRatio: 0.2,
      distanceVR: 3.4,
      periodDays: 49.12,
      equatorial: true,
      color: '#e2e8f0',
    },
  ],
  eris: [
    {
      id: 'dysnomia',
      name: 'Dysnomia',
      nameBn: 'ডিসনোমিয়া',
      radiusRatio: 0.26,
      distanceVR: 3.6,
      periodDays: 15.774,
      equatorial: true,
      color: '#cbd5e1',
    },
  ],
};

export const EXTRA_STAR_SYSTEMS: Record<string, StarSystemData> = {
  sirius: {
    id: 'sirius',
    name: 'Sirius A & Sirius B (Binary)',
    nameBn: 'লুব্ধক A ও শ্বেত বামন লুব্ধক B (বাইনারি)',
    subtitle: '8.6 Light-years • Brightest Star in Night Sky + White Dwarf',
    subtitleBn: '৮.৬ আলোকবর্ষ দূরে • রাতের আকাশের উজ্জ্বলতম নক্ষত্র ও শ্বেত বামন',
    description:
      'A luminous A1V main-sequence star (25.4 solar luminosities) locked in a 50.1-year eccentric binary orbit with Sirius B, an Earth-sized carbon-oxygen white dwarf packing 1.02 solar masses.',
    descriptionBn:
      'সূর্যের চেয়ে ২৫.৪ গুণ উজ্জ্বল নীল-সাদা নক্ষত্র লুব্ধক A এবং পৃথিবীর আকারের অথচ সূর্যের সমান ভরের অতিঘন শ্বেত বামন লুব্ধক B—প্রতি ৫০.১ বছরে পরস্পরকে প্রদক্ষিণ করে।',
    systemKind: 'binary',
    distanceLy: 8.6,
    star: {
      name: 'Sirius A',
      nameBn: 'লুব্ধক A (A1V প্রধান ধারার তারা)',
      radius: 4.9,
      color: '#e0f2fe',
      glowColor: '#60a5fa',
      textureType: 'sun_blue',
      temperature: 9940,
      spectralClass: 'A1V',
      luminosity: 25.4,
      massSolar: 2.063,
      kind: 'main-sequence',
    },
    companionStar: {
      name: 'Sirius B (White Dwarf)',
      nameBn: 'লুব্ধক B (DA2 শ্বেত বামন)',
      radius: 1.05,
      color: '#f8fafc',
      glowColor: '#bae6fd',
      textureType: 'sun_blue',
      temperature: 25200,
      spectralClass: 'DA2',
      luminosity: 0.056,
      massSolar: 1.018,
      kind: 'white-dwarf',
      orbitRadius: 24.0,
      orbitPeriodDays: 18312,
    },
    defaultCamera: { theta: 0.72, phi: 1.04, radius: 46 },
    planets: [],
    stats: [
      { label: 'দূরত্ব', value: '৮.৬ আলোকবর্ষ' },
      { label: 'লুব্ধক A / B ভর', value: '২.০৬ M☉ + ১.০২ M☉' },
      { label: 'কক্ষপথ কাল', value: '৫০.১৩ বছর (e = ০.৫৯)' },
      { label: 'লুব্ধক B তাপমাত্রা', value: '২৫,২০০ K (পৃথিবীর ব্যাস)' },
    ],
    sourceName: 'NASA Hubble & Chandra Sirius A/B',
    sourceUrl: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/',
  },

  betelgeuse: {
    id: 'betelgeuse',
    name: 'Betelgeuse (Alpha Orionis)',
    nameBn: 'আর্দ্রা / বেটেলগিউস (লাল সুপারজায়ান্ট)',
    subtitle: '548 Light-years • Colossal Pulsating Red Supergiant',
    subtitleBn: '৫৪৮ আলোকবর্ষ দূরে • অতিকায় স্পন্দনশীল লাল সুপারজায়ান্ট',
    description:
      'An evolved red supergiant ~760 times the radius of the Sun (wider than Mars’s and nearly reaching Jupiter’s orbit!), surrounded by asymmetric dust shells from its Great Dimming mass ejections.',
    descriptionBn:
      'সূর্যের ব্যাসার্ধের প্রায় ৭৬০ গুণ বড় বিশালাকার লাল সুপারজায়ান্ট নক্ষত্র; এটি সৌরজগতের কেন্দ্রে থাকলে বৃহস্পতির কক্ষপথের কাছাকাছি পর্যন্ত বিস্তৃত হতো।',
    systemKind: 'supergiant',
    distanceLy: 548,
    star: {
      name: 'Betelgeuse (α Orionis)',
      nameBn: 'বেটেলগিউস (M1–M2 লাল সুপারজায়ান্ট)',
      radius: 10.6,
      color: '#f97316',
      glowColor: '#dc2626',
      textureType: 'sun_red',
      temperature: 3600,
      spectralClass: 'M1–M2 Ia-ab',
      luminosity: 126000,
      massSolar: 16.5,
      kind: 'red-supergiant',
    },
    debrisDisk: {
      inner: 16.5,
      outer: 36.0,
      color: '#fb7185',
      labelBn: 'অপ্রতিসম ভর-ক্ষয় ধূলিখোলস (Circumstellar Dust Envelope)',
    },
    defaultCamera: { theta: 0.78, phi: 1.05, radius: 52 },
    planets: [],
    stats: [
      { label: 'দূরত্ব', value: '~৫৪৮ আলোকবর্ষ' },
      { label: 'ব্যাসার্ধ', value: '~৭৬০ সূর্যব্যাসার্ধ (~৩.৫ AU)' },
      { label: 'দীপ্তি', value: '~১,২৬,০০০ সূর্যদীপ্তি' },
      { label: 'ভবিষ্যৎ', value: 'সুপারনোভা বিস্ফোরণ প্রার্থী' },
    ],
    sourceName: 'NASA Hubble & ESO Betelgeuse',
    sourceUrl: 'https://science.nasa.gov/universe/stars/',
  },

  vega: {
    id: 'vega',
    name: 'Vega (Alpha Lyrae)',
    nameBn: 'অভিজিৎ / ভেগা (দ্রুত ঘূর্ণনশীল তারা ও ডেব্রিস ডিস্ক)',
    subtitle: '25.0 Light-years • Oblate A0V Star & Kuiper-Analog Debris Disk',
    subtitleBn: '২৫ আলোকবর্ষ দূরে • দ্রুত ঘূর্ণায়মান নীল-সাদা তারা ও ধূলিচক্র',
    description:
      'Rapidly spinning A0V star completing a rotation every ~12.5 hours—flattening its poles and heating them relative to its equator—surrounded by a vast cold dusty debris disk imaged by Spitzer & JWST.',
    descriptionBn:
      'মাত্র ১২.৫ ঘণ্টায় একবার ঘূর্ণনশীল চ্যাপ্টা মেরুবিশিষ্ট উজ্জ্বল তারা অভিজিৎ; এর চারপাশে প্রায় ১০০+ AU বিস্তৃত সুগঠিত ধূলিকণার ডেব্রিস ডিস্ক রয়েছে।',
    systemKind: 'planetary',
    distanceLy: 25.04,
    star: {
      name: 'Vega (α Lyrae)',
      nameBn: 'ভেগা / অভিজিৎ (A0Va)',
      radius: 4.8,
      color: '#bae6fd',
      glowColor: '#38bdf8',
      textureType: 'sun_blue',
      temperature: 9602,
      spectralClass: 'A0Va',
      luminosity: 40.12,
      massSolar: 2.135,
      kind: 'main-sequence',
    },
    debrisDisk: {
      inner: 15.0,
      outer: 46.0,
      color: '#93c5fd',
      labelBn: 'ভেগা ধূলি ও বরফ-কণার ডেব্রিস ডিস্ক (~৮৫–১৪০ AU)',
    },
    defaultCamera: { theta: 0.7, phi: 0.94, radius: 52 },
    planets: [],
    stats: [
      { label: 'দূরত্ব', value: '২৫.০৪ আলোকবর্ষ' },
      { label: 'ঘূর্ণন কাল', value: '~১২.৫ ঘণ্টা (চ্যাপ্টা গোলক)' },
      { label: 'ডেব্রিস ডিস্ক', value: '~৮৫–১৪০ AU (JWST)' },
      { label: 'দীপ্তি', value: '~৪০.১ সূর্যদীপ্তি' },
    ],
    sourceName: 'NASA JWST & Spitzer Vega',
    sourceUrl: 'https://science.nasa.gov/mission/webb/',
  },

  crab_pulsar: {
    id: 'crab_pulsar',
    name: 'Crab Pulsar (PSR B0531+21)',
    nameBn: 'ক্র্যাব পালসার ও সিনক্রোট্রন নীহারিকা (M1)',
    subtitle: '6,500 Light-years • 30.2 Hz Magnetized Neutron Star & Relativistic Jets',
    subtitleBn: '৬,৫০০ আলোকবর্ষ দূরে • সেকেন্ডে ৩০.২ বার ঘূর্ণনশীল নিউট্রন তারা',
    description:
      'A ~20-km-wide ultra-dense neutron star formed in the 1054 AD supernova, sweeping twin relativistic lighthouse radiation beams and energizing the surrounding Crab Pulsar Wind Nebula.',
    descriptionBn:
      '১০৫৪ খ্রিস্টাব্দের সুপারনোভায় সৃষ্ট মাত্র ~২০ কিমি ব্যাসের নিউট্রন তারা; এর চৌম্বক অক্ষ থেকে দুই দিকে আলোকস্তম্ভের মতো আপেক্ষিক রশ্মি ও চারপাশে সিনক্রোট্রন নীহারিকা বিস্তৃত।',
    systemKind: 'pulsar',
    distanceLy: 6500,
    star: {
      name: 'Crab Pulsar (PSR B0531+21)',
      nameBn: 'ক্র্যাব পালসার (নিউট্রন তারা)',
      radius: 1.5,
      color: '#f0f9ff',
      glowColor: '#38bdf8',
      textureType: 'sun_blue',
      temperature: 1600000,
      spectralClass: 'Neutron Star (30.2 Hz)',
      luminosity: 75000,
      massSolar: 1.4,
      kind: 'pulsar',
    },
    debrisDisk: {
      inner: 10.0,
      outer: 38.0,
      color: '#67e8f9',
      labelBn: 'ক্র্যাব পালসার উইন্ড সিনক্রোট্রন টরাস ও তন্তুময় নীহারিকা',
    },
    defaultCamera: { theta: 0.72, phi: 0.98, radius: 52 },
    planets: [],
    stats: [
      { label: 'দূরত্ব', value: '~৬,৫০০ আলোকবর্ষ' },
      { label: 'ঘূর্ণন স্পন্দন', value: '৩০.২ বার/সেকেন্ড (৩৩ ms)' },
      { label: 'ব্যাস', value: '~২০ কিমি (~১.৪ M☉)' },
      { label: 'চৌম্বক ক্ষেত্র', value: '~৩.৮ × ১০¹² গাউস' },
    ],
    sourceName: 'NASA Chandra & Hubble Crab Pulsar',
    sourceUrl: 'https://chandra.harvard.edu/photo/2018/crab/',
  },

  cygnus_x1: {
    id: 'cygnus_x1',
    name: 'Cygnus X-1 (Black Hole Binary)',
    nameBn: 'সিগনাস এক্স-১ (নাক্ষত্রিক ব্ল্যাক হোল ও নীল সুপারজায়ান্ট)',
    subtitle: '7,200 Light-years • 21.2 M☉ Black Hole + HDE 226868',
    subtitleBn: '৭,২০০ আলোকবর্ষ দূরে • ২১.২ সূর্যভরের ব্ল্যাক হোল ও রশ্মি জেট',
    description:
      'High-mass X-ray binary where a 21.2-solar-mass stellar black hole strips superheated gas off the 40.6-solar-mass blue supergiant HDE 226868 every 5.6 days, forming a glowing accretion disk and relativistic jets.',
    descriptionBn:
      '২১.২ সূর্যভরের নাক্ষত্রিক ব্ল্যাক হোল ও ৪০.৬ সূর্যভরের নীল সুপারজায়ান্ট তারার যুগল ব্যবস্থা; প্রতি ৫.৬ দিনে পরস্পরকে ঘোরার সময় নক্ষত্রটি থেকে উত্তপ্ত প্লাজমা ব্ল্যাক হোলের অ্যাক্রিশন ডিস্কে পতিত হয়।',
    systemKind: 'blackhole-binary',
    distanceLy: 7200,
    star: {
      name: 'Cygnus X-1 (Black Hole)',
      nameBn: 'সিগনাস X-1 (২১.২ M☉ ব্ল্যাক হোল)',
      radius: 2.2,
      color: '#a855f7',
      glowColor: '#7c3aed',
      textureType: 'sun_blue',
      temperature: 10000000,
      spectralClass: 'Stellar Black Hole',
      luminosity: 10000,
      massSolar: 21.2,
      kind: 'black-hole',
    },
    companionStar: {
      name: 'HDE 226868 (Blue Supergiant)',
      nameBn: 'HDE 226868 (নীল সুপারজায়ান্ট)',
      radius: 5.8,
      color: '#93c5fd',
      glowColor: '#3b82f6',
      textureType: 'sun_blue',
      temperature: 31000,
      spectralClass: 'O9.7Iab',
      luminosity: 390000,
      massSolar: 40.6,
      kind: 'blue-supergiant',
      orbitRadius: 21.5,
      orbitPeriodDays: 5.5998,
    },
    defaultCamera: { theta: 0.78, phi: 1.02, radius: 55 },
    planets: [],
    stats: [
      { label: 'ব্ল্যাক হোল ভর', value: '~২১.২ ± ২.২ M☉' },
      { label: 'সহচর নক্ষত্র ভর', value: '~৪০.৬ M☉ (O9.7Iab)' },
      { label: 'কক্ষপথ কাল', value: '৫.৬০ দিন (০.২৪ AU)' },
      { label: 'দূরত্ব', value: '~৭,২০০ আলোকবর্ষ' },
    ],
    sourceName: 'NASA Chandra / Miller-Jones et al. (2021)',
    sourceUrl: 'https://chandra.harvard.edu/xray_sources/cygnusx1.html',
  },

  pegasi51: {
    id: 'pegasi51',
    name: '51 Pegasi (Helvetios)',
    nameBn: '৫১ পেগাসি (হেলভেটিওস · ঐতিহাসিক এক্সোপ্ল্যানেট)',
    subtitle: '50.6 Light-years • First Exoplanet Around a Sun-like Star',
    subtitleBn: '৫০.৬ আলোকবর্ষ দূরে • সূর্য-সদৃশ তারার প্রথম আবিষ্কৃত গ্রহ',
    description:
      'Sun-like G2V star famous for 51 Pegasi b (Dimidium)—the 1995 Nobel-winning discovery of the first exoplanet orbiting a main-sequence star, skimming just 0.0527 AU from its star.',
    descriptionBn:
      '১৯৯৫ সালে নোবেলজয়ী গবেষণায় আবিষ্কৃত সূর্যের মতো নক্ষত্রকে ঘিরে প্রথম বহির্গ্রহ ৫১ পেগাসি b (ডিমিডিয়াম)-এর আবাসস্থল।',
    systemKind: 'planetary',
    distanceLy: 50.6,
    star: {
      name: '51 Pegasi (Helvetios)',
      nameBn: '৫১ পেগাসি (G2IV/V)',
      radius: 4.9,
      color: '#fef08a',
      glowColor: '#f59e0b',
      textureType: 'sun_yellow',
      temperature: 5793,
      spectralClass: 'G2IV/V',
      luminosity: 1.36,
      massSolar: 1.11,
      kind: 'main-sequence',
    },
    habitableZone: { inner: 23.0, outer: 34.0 },
    defaultCamera: { theta: 0.7, phi: 1.0, radius: 38 },
    planets: [
      {
        id: 'pegasi51_b',
        name: '51 Pegasi b (Dimidium)',
        nameBn: '৫১ পেগাসি b (ডিমিডিয়াম · হট জুপিটার)',
        shortName: '51 Peg b',
        shortNameBn: '🔥 ৫১ Peg b',
        orbitRadius: 11.5,
        radius: 2.35,
        speed: 0.92,
        tilt: 0.04,
        rotSpeed: 0.45,
        textureType: 'jupiter',
        color: '#fb923c',
        atmosphereColor: '#fdba74',
        subtitle: 'Historic prototype Hot Jupiter (1995 Nobel discovery)',
        subtitleBn: 'মাত্র ৪.২ দিনে নক্ষত্র প্রদক্ষিণকারী উত্তপ্ত গ্যাস দানব',
        description:
          'Bloated gas giant (~0.46 Jupiter masses, ~1.27 Jupiter radii) tidally locked at ~1,280 K, glowing dimly from intense stellar irradiation.',
        descriptionBn:
          'নক্ষত্র থেকে মাত্র ০.০৫২৭ AU দূরে অবস্থিত উত্তপ্ত (~১,০০০°C+) হট জুপিটার; ১৯৯৫ সালে মেয়র ও কেলোজ এটি আবিষ্কার করেন।',
        orbitPeriodDays: 4.230785,
        eccentricity: 0.013,
        rotationPeriodDays: 4.230785,
        semiMajorAU: 0.0527,
        diameterKm: 177500,
        visualStyle: 'gas',
        stats: [
          { label: 'ভর', value: '~০.৪৬ বৃহস্পতি-ভর' },
          { label: 'কক্ষপথ কাল', value: '৪.২৩ দিন' },
          { label: 'তাপমাত্রা', value: '~১,২৮০ K (~১,০০০°C)' },
          { label: 'দূরত্ব (a)', value: '০.০৫২৭ AU' },
        ],
        sourceName: 'NASA Exoplanet Catalog — 51 Peg b',
        sourceUrl: 'https://science.nasa.gov/exoplanet-catalog/51-pegasi-b/',
      },
    ],
    stats: [
      { label: 'দূরত্ব', value: '৫০.৬ আলোকবর্ষ' },
      { label: 'আবিষ্কার সাল', value: '১৯৯৫ (নোবেল পুরস্কার ২০১৯)' },
      { label: 'পরিচিত গ্রহ', value: '১টি হট জুপিটার (Dimidium)' },
    ],
    sourceName: 'NASA Exoplanet Archive — 51 Pegasi',
    sourceUrl: 'https://science.nasa.gov/exoplanet-catalog/51-pegasi-b/',
  },

  cancri55: {
    id: 'cancri55',
    name: '55 Cancri (Copernicus)',
    nameBn: '৫৫ ক্যানক্রি (কপারনিকাস · লাভা সুপার-আর্থ ও ৫ গ্রহ)',
    subtitle: '41 Light-years • Magma Super-Earth 55 Cancri e + 4 Giants',
    subtitleBn: '৪১ আলোকবর্ষ দূরে • গলিত লাভার সুপার-আর্থ ও ৪ গ্যাসীয় গ্রহ',
    description:
      'A five-planet system anchored by 55 Cancri e (Janssen)—an ultra-short-period rocky super-Earth orbiting every 17.7 hours with a molten magma ocean day side.',
    descriptionBn:
      '৫টি গ্রহসমৃদ্ধ নক্ষত্রমণ্ডল; এর অভ্যন্তরীণ গ্রহ ৫৫ ক্যানক্রি e মাত্র ১৭.৭ ঘণ্টায় নক্ষত্রকে প্রদক্ষিণ করে এবং এর দিন-পৃষ্ঠ গলিত লাভার সমুদ্র!',
    systemKind: 'planetary',
    distanceLy: 41.0,
    star: {
      name: '55 Cancri A (Copernicus)',
      nameBn: '৫৫ ক্যানক্রি A (G8V বামন)',
      radius: 4.5,
      color: '#fed7aa',
      glowColor: '#f59e0b',
      textureType: 'sun_yellow',
      temperature: 5196,
      spectralClass: 'G8V',
      luminosity: 0.582,
      massSolar: 0.905,
      kind: 'main-sequence',
    },
    habitableZone: { inner: 21.0, outer: 29.0 },
    defaultCamera: { theta: 0.72, phi: 1.0, radius: 46 },
    planets: [
      {
        id: 'cancri55_e',
        name: '55 Cancri e (Janssen)',
        nameBn: '৫৫ ক্যানক্রি e (জ্যানসেন · লাভা সুপার-আর্থ)',
        shortName: '55 Cnc e',
        shortNameBn: '🌋 55 Cnc e (লাভা)',
        orbitRadius: 8.6,
        radius: 1.38,
        speed: 1.15,
        tilt: 0.05,
        rotSpeed: 0.5,
        textureType: 't1_b',
        color: '#ef4444',
        atmosphereColor: '#fb923c',
        subtitle: 'Ultra-hot tidally locked lava super-Earth (~2,700 K)',
        subtitleBn: 'গলিত ম্যাগমা-মহাসাগরে ঢাকা সুপার-আর্থ (~২,৪০০°C)',
        description:
          'Orbiting every 17.7 hours at 0.0154 AU, JWST detected a volatile secondary atmosphere over a global magma ocean cracked by glowing silicate lava fissures.',
        descriptionBn:
          'মাত্র ১৭.৭ ঘণ্টায় নক্ষত্রকে ঘোরা ৮.০ পৃথিবী-ভরের সুপার-আর্থ; প্রচণ্ড তাপে এর পৃষ্ঠের শিলা গলে উজ্জ্বল লাভার ফাটল ও ম্যাগমা সাগর তৈরি হয়েছে।',
        orbitPeriodDays: 0.736547,
        eccentricity: 0.05,
        rotationPeriodDays: 0.736547,
        semiMajorAU: 0.01544,
        diameterKm: 23900,
        visualStyle: 'lava',
        stats: [
          { label: 'ভর / ব্যাস', value: '~৮.০ M⊕ / ১.৮৮ R⊕' },
          { label: 'কক্ষপথ কাল', value: '১৭.৭ ঘণ্টা (০.৭৪ দিন)' },
          { label: 'তাপমাত্রা', value: '~২,৭০০ K (লাভা সাগর)' },
          { label: 'দূরত্ব (a)', value: '০.০১৫৪ AU' },
        ],
        sourceName: 'NASA JWST & Exoplanets — 55 Cancri e',
        sourceUrl: 'https://science.nasa.gov/exoplanet-catalog/55-cancri-e/',
      },
      {
        id: 'cancri55_b',
        name: '55 Cancri b (Galileo)',
        nameBn: '৫৫ ক্যানক্রি b (গ্যালিলিও)',
        shortName: '55 Cnc b',
        shortNameBn: '55 Cnc b',
        orbitRadius: 14.5,
        radius: 2.1,
        speed: 0.55,
        tilt: 0.06,
        rotSpeed: 0.5,
        textureType: 'jupiter',
        color: '#f59e0b',
        atmosphereColor: '#fcd34d',
        subtitle: 'Warm Jupiter orbiting every 14.7 days',
        subtitleBn: '১৪.৭ দিনে নক্ষত্র প্রদক্ষিণকারী উষ্ণ গ্যাস দানব',
        description: 'Jupiter-class gas giant (~0.83 M_J) orbiting inside Mercury-equivalent distance.',
        descriptionBn: '০.৮৩ বৃহস্পতি-ভরের উষ্ণ গ্যাসীয় গ্রহ।',
        orbitPeriodDays: 14.6516,
        eccentricity: 0.014,
        rotationPeriodDays: 0.65,
        semiMajorAU: 0.1134,
        diameterKm: 134000,
        visualStyle: 'gas',
        stats: [
          { label: 'ভর', value: '~০.৮৩ বৃহস্পতি-ভর' },
          { label: 'কক্ষপথ কাল', value: '১৪.৬৫ দিন' },
        ],
        sourceName: 'NASA Exoplanet Catalog — 55 Cancri b',
        sourceUrl: 'https://science.nasa.gov/exoplanet-catalog/55-cancri-b/',
      },
      {
        id: 'cancri55_c',
        name: '55 Cancri c (Brahe)',
        nameBn: '৫৫ ক্যানক্রি c (ব্রাহে)',
        shortName: '55 Cnc c',
        shortNameBn: '55 Cnc c',
        orbitRadius: 19.5,
        radius: 1.65,
        speed: 0.36,
        tilt: 0.08,
        rotSpeed: 0.5,
        textureType: 'saturn',
        color: '#eab308',
        subtitle: 'Saturn-mass gas planet',
        subtitleBn: 'শনি-ভরের গ্যাসীয় গ্রহ (৪৪.৪ দিন)',
        description: 'Gas giant (~0.17 M_J) orbiting in a 44.4-day period.',
        descriptionBn: 'প্রায় ৪৪.৪ দিনে নক্ষত্রকে প্রদক্ষিণকারী শনি-সদৃশ গ্রহ।',
        orbitPeriodDays: 44.3989,
        eccentricity: 0.086,
        rotationPeriodDays: 0.6,
        semiMajorAU: 0.2373,
        diameterKm: 94000,
        visualStyle: 'gas',
        stats: [
          { label: 'ভর', value: '~০.১৭ বৃহস্পতি-ভর' },
          { label: 'কক্ষপথ কাল', value: '৪৪.৪ দিন' },
        ],
        sourceName: 'NASA Exoplanet Catalog — 55 Cancri c',
        sourceUrl: 'https://science.nasa.gov/exoplanet-catalog/55-cancri-c/',
      },
      {
        id: 'cancri55_f',
        name: '55 Cancri f (Harriot)',
        nameBn: '৫৫ ক্যানক্রি f (হ্যারিওট · বাসযোগ্য অঞ্চল)',
        shortName: '55 Cnc f',
        shortNameBn: '💧 55 Cnc f',
        orbitRadius: 25.0,
        radius: 1.75,
        speed: 0.2,
        tilt: 0.1,
        rotSpeed: 0.5,
        textureType: 'uranus',
        color: '#38bdf8',
        atmosphereColor: '#7dd3fc',
        subtitle: 'Temperate gas giant in habitable zone',
        subtitleBn: 'বাসযোগ্য অঞ্চলে অবস্থিত নাতিশীতোষ্ণ গ্যাস দানব',
        description: 'Orbits inside 55 Cancri’s habitable zone every 260 days; potential icy/oceanic exomoons could host liquid water.',
        descriptionBn: '২৬০ দিনে বাসযোগ্য অঞ্চল প্রদক্ষিণকারী গ্রহ—এর সম্ভাব্য উপগ্রহে তরল পানি থাকতে পারে।',
        orbitPeriodDays: 259.88,
        eccentricity: 0.08,
        rotationPeriodDays: 0.65,
        semiMajorAU: 0.7708,
        diameterKm: 102000,
        visualStyle: 'gas',
        stats: [
          { label: 'কক্ষপথ কাল', value: '২৫৯.৯ দিন' },
          { label: 'দূরত্ব (a)', value: '০.৭৭ AU' },
        ],
        sourceName: 'NASA Exoplanet Catalog — 55 Cancri f',
        sourceUrl: 'https://science.nasa.gov/exoplanet-catalog/55-cancri-f/',
      },
      {
        id: 'cancri55_d',
        name: '55 Cancri d (Lipperhey)',
        nameBn: '৫৫ ক্যানক্রি d (লিপারহেই)',
        shortName: '55 Cnc d',
        shortNameBn: '55 Cnc d',
        orbitRadius: 36.0,
        radius: 2.3,
        speed: 0.09,
        tilt: 0.07,
        rotSpeed: 0.7,
        textureType: 'jupiter',
        color: '#93c5fd',
        subtitle: 'Outer super-Jupiter on a 15-year orbit',
        subtitleBn: 'বহিঃস্থ সুপার-জুপিটার (~১৫.৩ বছর কক্ষপথ)',
        description: 'Massive outer gas giant (~3.12 M_J) orbiting at ~5.96 AU, analogous to Jupiter in our Solar System.',
        descriptionBn: 'আমাদের বৃহস্পতির অনুরূপ দূরত্বে (~৫.৯৬ AU) অবস্থিত বৃহৎ গ্যাস দানব।',
        orbitPeriodDays: 5574.2,
        eccentricity: 0.13,
        rotationPeriodDays: 0.45,
        semiMajorAU: 5.957,
        diameterKm: 144000,
        visualStyle: 'gas',
        stats: [
          { label: 'ভর', value: '~৩.১২ বৃহস্পতি-ভর' },
          { label: 'কক্ষপথ কাল', value: '~১৫.৩ বছর' },
        ],
        sourceName: 'NASA Exoplanet Catalog — 55 Cancri d',
        sourceUrl: 'https://science.nasa.gov/exoplanet-catalog/55-cancri-d/',
      },
    ],
    stats: [
      { label: 'দূরত্ব', value: '৪১ আলোকবর্ষ' },
      { label: 'মোট গ্রহ', value: '৫টি (e, b, c, f, d)' },
      { label: 'বিশেষত্ব', value: 'লাভা সুপার-আর্থ 55 Cancri e' },
    ],
    sourceName: 'NASA JWST — 55 Cancri e',
    sourceUrl: 'https://science.nasa.gov/exoplanet-catalog/55-cancri-e/',
  },
};

export const EXTRA_ORBIT_PERIOD_DAYS: Record<string, number> = {
  ceres: 1681.63,
  pluto: 90560,
  haumea: 103410,
  makemake: 111845,
  eris: 204199,
  pegasi51_b: 4.230785,
  cancri55_e: 0.736547,
  cancri55_b: 14.6516,
  cancri55_c: 44.3989,
  cancri55_f: 259.88,
  cancri55_d: 5574.2,
};

export const EXTRA_ORBIT_ECCENTRICITY: Record<string, number> = {
  ceres: 0.0758,
  pluto: 0.2488,
  haumea: 0.1964,
  makemake: 0.1613,
  eris: 0.4361,
  pegasi51_b: 0.013,
  cancri55_e: 0.05,
  cancri55_b: 0.014,
  cancri55_c: 0.086,
  cancri55_f: 0.08,
  cancri55_d: 0.13,
};

export const EXTRA_ROTATION_PERIOD_DAYS: Record<string, number> = {
  ceres: 0.3781,
  pluto: 6.3872,
  haumea: 0.1631,
  makemake: 0.9511,
  eris: 1.079,
  pegasi51_b: 4.230785,
  cancri55_e: 0.736547,
  cancri55_b: 0.65,
  cancri55_c: 0.6,
  cancri55_f: 0.65,
  cancri55_d: 0.45,
};

export const EXTRA_SEMI_MAJOR_AU: Record<string, number> = {
  ceres: 2.769,
  pluto: 39.482,
  haumea: 43.116,
  makemake: 45.43,
  eris: 67.864,
  pegasi51_b: 0.0527,
  cancri55_e: 0.01544,
  cancri55_b: 0.1134,
  cancri55_c: 0.2373,
  cancri55_f: 0.7708,
  cancri55_d: 5.957,
};

export const EXTRA_STAR_MASS_SOLAR: Record<string, number> = {
  sirius: 2.063,
  betelgeuse: 16.5,
  vega: 2.135,
  crab_pulsar: 1.4,
  cygnus_x1: 21.2,
  pegasi51: 1.11,
  cancri55: 0.905,
};

export const EXTRA_PLANET_DIAMETER_KM: Record<string, number> = {
  ceres: 939,
  pluto: 2377,
  haumea: 1560,
  makemake: 1430,
  eris: 2326,
  pegasi51_b: 177500,
  cancri55_e: 23900,
  cancri55_b: 134000,
  cancri55_c: 94000,
  cancri55_f: 102000,
  cancri55_d: 144000,
};

export interface CometData {
  id: string;
  name: string;
  nameBn: string;
  subtitle: string;
  subtitleBn: string;
  semiMajorAU: number;
  eccentricity: number;
  orbitPeriodYears: number;
  inclinationDeg: number;
  visualSemiMajor: number;
  visualEccentricity: number;
  color: string;
  dustColor: string;
  description: string;
  descriptionBn: string;
  sourceName: string;
  sourceUrl: string;
}

export const SOLAR_COMETS: CometData[] = [
  {
    id: 'halley_comet',
    name: "1P/Halley (Halley's Comet)",
    nameBn: '☄️ হ্যালির ধূমকেতু (1P/Halley)',
    subtitle: 'Periodic Comet • 75.3-year Retrograde Orbit',
    subtitleBn: 'প্রতি ৭৫.৩ বছরে সূর্য প্রদক্ষিণকারী সক্রিয় ধূমকেতু (নীল আয়ন ও ধূলি-লেজ)',
    semiMajorAU: 17.834,
    eccentricity: 0.967,
    orbitPeriodYears: 75.3,
    inclinationDeg: 162.3,
    visualSemiMajor: 38.0,
    visualEccentricity: 0.78,
    color: '#38bdf8',
    dustColor: '#fde68a',
    description:
      'Most famous short-period comet (~15×8 km icy nucleus), developing twin tails near the Sun: a straight blue ionized plasma tail blown radially by solar wind and a curved yellowish dust tail.',
    descriptionBn:
      'সবচেয়ে প্রসিদ্ধ স্বল্প-মেয়াদী ধূমকেতু (~১৫×৮ কিমি বরফ-নিউক্লিয়াস); সূর্যের কাছে এলে এর থেকে সূর্যবিমুখী সোজা নীল আয়ন-লেজ ও সামান্য বাঁকা সোনালি ধূলি-লেজ নির্গত হয়।',
    sourceName: 'NASA Solar System — 1P/Halley',
    sourceUrl: 'https://science.nasa.gov/solar-system/comets/1p-halley/',
  },
];

export interface SolarBeltData {
  id: string;
  name: string;
  nameBn: string;
  spanLabelBn: string;
  color: string;
  description: string;
  descriptionBn: string;
  sourceName: string;
  sourceUrl: string;
}

export const SOLAR_BELTS_CATALOG: SolarBeltData[] = [
  {
    id: 'asteroid_belt',
    name: 'Main Asteroid Belt',
    nameBn: 'প্রধান গ্রহাণু বলয় (Asteroid Belt)',
    spanLabelBn: '২.২ – ৩.৩ AU (মঙ্গল ও বৃহস্পতির মাঝে)',
    color: '#a8a29e',
    description:
      'Circumstellar disc of rocky and metallic remnants between Mars and Jupiter, anchored by dwarf planet Ceres (~1/3 of the belt’s mass), Vesta, Pallas, and Hygiea.',
    descriptionBn:
      'মঙ্গল ও বৃহস্পতির কক্ষপথের মধ্যবর্তী পাথুরে ও ধাতব গ্রহাণুর বলয়; এর মোট ভরের প্রায় এক-তৃতীয়াংশ একাই বামন গ্রহ সেরেসের মধ্যে রয়েছে।',
    sourceName: 'NASA Asteroids & Belts',
    sourceUrl: 'https://science.nasa.gov/solar-system/asteroids/',
  },
  {
    id: 'kuiper_belt',
    name: 'Kuiper Belt',
    nameBn: 'কুইপার বেল্ট ক্লাউড (Kuiper Belt)',
    spanLabelBn: '৩০ – ৫০ AU (নেপচুনের বাইরে বরফ-বলয়)',
    color: '#7dd3fc',
    description:
      'Vast doughnut-shaped ring of icy bodies beyond Neptune’s orbit (~30–50 AU), home to Pluto–Charon, Haumea, Makemake, Arrokoth, and short-period comets.',
    descriptionBn:
      'নেপচুনের কক্ষপথের বাইরে (~৩০–৫০ AU) অবস্থিত বিশাল বরফাচ্ছন্ন মহাজাগতিক বলয়; প্লুটো-শ্যারন, হাউমিয়া, মাকেমাকে ও আরোকথ এখানে অবস্থিত।',
    sourceName: 'NASA Kuiper Belt Exploration',
    sourceUrl: 'https://science.nasa.gov/solar-system/kuiper-belt/',
  },
  {
    id: 'oort_cloud',
    name: 'Oort Cloud',
    nameBn: 'ওর্ট ক্লাউড (বরফ-গোলক)',
    spanLabelBn: '~২,০০০ – ১,০০,০০০ AU (সৌরজগতের বহিঃসীমা)',
    color: '#93c5fd',
    description:
      'Theoretical spherical shell of trillions of icy planetesimals enveloping the Solar System up to ~1.5 light-years out, source of long-period comets.',
    descriptionBn:
      'সৌরজগতকে ঘিরে থাকা ট্রিলিয়ন ট্রিলিয়ন বরফপিণ্ডের গোলাকার খোলস (~২,০০০ থেকে ১,০০,০০০ AU), যা দীর্ঘ-মেয়াদী ধূমকেতুর উৎস।',
    sourceName: 'NASA Oort Cloud',
    sourceUrl: 'https://science.nasa.gov/solar-system/oort-cloud/',
  },
];
