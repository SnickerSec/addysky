/**
 * Pure offline astronomy ephemeris helpers for Daily Sky:
 * - Live Moon phase, illumination, lunar age, and countdowns to Full / New Moon
 * - Astronomical season & next solstice / equinox countdown
 * - Seasonal night-sky highlights & active annual meteor shower windows
 */

/** Known J2000-era New Moon reference: 2000-01-06 18:14 UTC. */
export const NEW_MOON_EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

/** Mean lunar synodic month in days. */
export const SYNODIC_MONTH_DAYS = 29.530588853;

export type MoonPhaseName =
  | 'New Moon'
  | 'Waxing Crescent'
  | 'First Quarter'
  | 'Waxing Gibbous'
  | 'Full Moon'
  | 'Waning Gibbous'
  | 'Last Quarter'
  | 'Waning Crescent';

export interface MoonPhaseInfo {
  /** Fraction of lunar cycle in [0, 1): 0 = New, 0.25 = First Quarter, 0.5 = Full, 0.75 = Last Quarter. */
  phase: number;
  /** Days elapsed since last New Moon in [0, 29.53). */
  ageDays: number;
  /** Illuminated fraction of the lunar disk in [0, 1]. */
  illumination: number;
  /** Rounded illumination percentage (0..100). */
  illuminationPct: number;
  isWaxing: boolean;
  name: MoonPhaseName;
  observingTip: string;
  daysToFullMoon: number;
  daysToNewMoon: number;
}

export function moonPhaseInfo(date: Date = new Date()): MoonPhaseInfo {
  const daysSince = (date.getTime() - NEW_MOON_EPOCH_MS) / 86_400_000;
  const ageDays = ((daysSince % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS;
  const phase = ageDays / SYNODIC_MONTH_DAYS;
  const illumination = (1 - Math.cos(phase * 2 * Math.PI)) / 2;
  const illuminationPct = Math.round(illumination * 100);
  const isWaxing = phase < 0.5;

  let name: MoonPhaseName;
  let observingTip: string;
  if (phase < 0.03 || phase >= 0.97) {
    name = 'New Moon';
    observingTip = 'Darkest skies of the month — prime night for faint nebulae, star clusters, and distant galaxies.';
  } else if (phase < 0.22) {
    name = 'Waxing Crescent';
    observingTip = 'Slim silver arc low in the west after sunset; look closely for soft Earthshine lighting the dark side.';
  } else if (phase < 0.28) {
    name = 'First Quarter';
    observingTip = 'Half-lit and high at dusk — razor-sharp crater shadows stretch along the lunar terminator.';
  } else if (phase < 0.47) {
    name = 'Waxing Gibbous';
    observingTip = 'Bright evening Moon climbing across the south — great for lunar maria and bright ray craters.';
  } else if (phase < 0.53) {
    name = 'Full Moon';
    observingTip = 'Rises at sunset opposite the Sun — bright moonlight washes out faint stars, ideal for planets and double stars.';
  } else if (phase < 0.72) {
    name = 'Waning Gibbous';
    observingTip = 'Rises later in the evening, leaving early twilight dark for constellations and Milky Way bands.';
  } else if (phase < 0.78) {
    name = 'Last Quarter';
    observingTip = 'Rises near midnight — crisp crater shadows along the western limb for early-morning observers.';
  } else {
    name = 'Waning Crescent';
    observingTip = 'Delicate crescent before dawn in the east, with dark evening skies for deep-sky stargazing.';
  }

  const rawFull = ((0.5 - phase + 1) % 1) * SYNODIC_MONTH_DAYS;
  const rawNew = ((1 - phase) % 1) * SYNODIC_MONTH_DAYS;
  const daysToFullMoon = name === 'Full Moon' ? 0 : Math.round(rawFull * 10) / 10;
  const daysToNewMoon = name === 'New Moon' ? 0 : Math.round(rawNew * 10) / 10;

  return {
    phase,
    ageDays: Math.round(ageDays * 10) / 10,
    illumination,
    illuminationPct,
    isWaxing,
    name,
    observingTip,
    daysToFullMoon,
    daysToNewMoon,
  };
}

export type SkySeason = 'Winter' | 'Spring' | 'Summer' | 'Autumn';

export interface SeasonEvent {
  name: string;
  dateLabel: string;
  daysAway: number;
}

export interface SkySeasonInfo {
  season: SkySeason;
  nextEvent: SeasonEvent;
}

const SEASON_MARKERS: Array<{ month: number; day: number; name: string; label: string }> = [
  { month: 2, day: 20, name: 'March Equinox', label: 'Mar 20' },
  { month: 5, day: 21, name: 'June Solstice', label: 'Jun 21' },
  { month: 8, day: 22, name: 'September Equinox', label: 'Sep 22' },
  { month: 11, day: 21, name: 'December Solstice', label: 'Dec 21' },
];

export function skySeasonInfo(date: Date = new Date()): SkySeasonInfo {
  const y = date.getUTCFullYear();
  const todayUtc = Date.UTC(y, date.getUTCMonth(), date.getUTCDate());

  const mar = Date.UTC(y, 2, 20);
  const jun = Date.UTC(y, 5, 21);
  const sep = Date.UTC(y, 8, 22);
  const dec = Date.UTC(y, 11, 21);

  let season: SkySeason;
  if (todayUtc >= mar && todayUtc < jun) season = 'Spring';
  else if (todayUtc >= jun && todayUtc < sep) season = 'Summer';
  else if (todayUtc >= sep && todayUtc < dec) season = 'Autumn';
  else season = 'Winter';

  const candidates = [
    ...SEASON_MARKERS.map((m) => ({ ...m, ms: Date.UTC(y, m.month, m.day) })),
    { ...SEASON_MARKERS[0], ms: Date.UTC(y + 1, SEASON_MARKERS[0].month, SEASON_MARKERS[0].day) },
  ];
  const upcoming = candidates.find((c) => c.ms >= todayUtc) ?? candidates[candidates.length - 1];
  const daysAway = Math.max(0, Math.round((upcoming.ms - todayUtc) / 86_400_000));

  return {
    season,
    nextEvent: {
      name: upcoming.name,
      dateLabel: upcoming.label,
      daysAway,
    },
  };
}

export interface MeteorShowerAlert {
  name: string;
  radiant: string;
  peakLabel: string;
  rate: string;
  tip: string;
}

interface ShowerWindow {
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
  alert: MeteorShowerAlert;
}

const METEOR_SHOWERS: ShowerWindow[] = [
  {
    startMonth: 0,
    startDay: 1,
    endMonth: 0,
    endDay: 5,
    alert: {
      name: 'Quadrantids',
      radiant: 'Boötes',
      peakLabel: 'Jan 3–4',
      rate: 'up to 80–120/hr',
      tip: 'Sharp, brief peak best viewed in the hours before dawn looking northeast.',
    },
  },
  {
    startMonth: 3,
    startDay: 19,
    endMonth: 3,
    endDay: 25,
    alert: {
      name: 'Lyrids',
      radiant: 'Lyra (near Vega)',
      peakLabel: 'Apr 22',
      rate: '15–20/hr',
      tip: 'Fast, bright meteors streaking out from near Vega after midnight.',
    },
  },
  {
    startMonth: 4,
    startDay: 2,
    endMonth: 4,
    endDay: 9,
    alert: {
      name: 'Eta Aquariids',
      radiant: 'Aquarius',
      peakLabel: 'May 5–6',
      rate: '20–50/hr',
      tip: 'Debris left by Halley’s Comet — best seen low in the east before sunrise.',
    },
  },
  {
    startMonth: 7,
    startDay: 8,
    endMonth: 7,
    endDay: 16,
    alert: {
      name: 'Perseids',
      radiant: 'Perseus',
      peakLabel: 'Aug 12–13',
      rate: '50–100/hr',
      tip: 'Summer’s favorite shower — warm nights and frequent bright green-white fireballs.',
    },
  },
  {
    startMonth: 9,
    startDay: 18,
    endMonth: 9,
    endDay: 25,
    alert: {
      name: 'Orionids',
      radiant: 'Orion',
      peakLabel: 'Oct 21–22',
      rate: '15–25/hr',
      tip: 'Halley’s Comet’s autumn return — swift meteors radiating just north of Betelgeuse.',
    },
  },
  {
    startMonth: 10,
    startDay: 15,
    endMonth: 10,
    endDay: 20,
    alert: {
      name: 'Leonids',
      radiant: 'Leo',
      peakLabel: 'Nov 17–18',
      rate: '10–15/hr',
      tip: 'Ultra-fast meteors leaving glowing persistent trails after midnight.',
    },
  },
  {
    startMonth: 11,
    startDay: 10,
    endMonth: 11,
    endDay: 17,
    alert: {
      name: 'Geminids',
      radiant: 'Gemini (near Castor)',
      peakLabel: 'Dec 13–14',
      rate: 'up to 100–120/hr',
      tip: 'One of the year’s richest, brightest showers — visible even in early evening skies.',
    },
  },
];

export function activeMeteorShower(date: Date = new Date()): MeteorShowerAlert | null {
  const m = date.getUTCMonth();
  const d = date.getUTCDate();
  const hit = METEOR_SHOWERS.find(
    (s) =>
      (m > s.startMonth || (m === s.startMonth && d >= s.startDay)) &&
      (m < s.endMonth || (m === s.endMonth && d <= s.endDay)),
  );
  return hit ? hit.alert : null;
}

export interface SkyHighlight {
  title: string;
  constellation: string;
  direction: string;
  gear: 'Naked eye' | 'Binoculars' | 'Small telescope';
  tip: string;
  nodeId: string;
}

const SEASONAL_HIGHLIGHTS: Record<SkySeason, SkyHighlight[]> = {
  Winter: [
    {
      title: 'Betelgeuse & Rigel Contrast',
      constellation: 'Orion',
      direction: 'High in the south after dark',
      gear: 'Naked eye',
      tip: 'Compare orange-red Betelgeuse (~3,500 K) at Orion’s shoulder with blazing blue-white Rigel (~12,100 K) at his foot — a live Wien’s law demo.',
      nodeId: '2.1',
    },
    {
      title: 'Aldebaran & the Pleiades (M45)',
      constellation: 'Taurus',
      direction: 'High south-southwest',
      gear: 'Naked eye',
      tip: 'Follow Orion’s Belt up-right to orange giant Aldebaran (44 R☉), then keep going to the young blue Seven Sisters cluster.',
      nodeId: '4.1',
    },
    {
      title: 'The Orion Nebula (M42)',
      constellation: 'Orion',
      direction: 'Orion’s Sword below the Belt',
      gear: 'Binoculars',
      tip: 'Look at the fuzzy middle “star” of Orion’s Sword — a 1,340 light-year distant nursery where new stars and planets are forming tonight.',
      nodeId: '4.2',
    },
  ],
  Spring: [
    {
      title: 'Spica — Binary Doppler Beacon',
      constellation: 'Virgo',
      direction: 'South-southeast after dusk',
      gear: 'Naked eye',
      tip: 'Follow the Big Dipper’s handle (“arc to Arcturus, speed on to Spica”) to reach a scorching B1V double star orbiting every 4 days.',
      nodeId: '5.1',
    },
    {
      title: 'Virgo Galaxy Cluster (M87)',
      constellation: 'Virgo',
      direction: 'High south in spring evenings',
      gear: 'Small telescope',
      tip: 'Sweep between Denebola and Vindemiatrix to glimpse fuzzy elliptical galaxies receding at ~1,300 km/s in cosmic expansion.',
      nodeId: '5.2',
    },
    {
      title: 'Regulus & Leo’s Sickle',
      constellation: 'Leo',
      direction: 'High overhead to the south',
      gear: 'Naked eye',
      tip: 'Spot the backwards question mark of Leo anchored by Regulus, a fast-spinning blue-white star flattened into an oval.',
      nodeId: '2.2',
    },
  ],
  Summer: [
    {
      title: 'Vega & the Summer Triangle',
      constellation: 'Lyra',
      direction: 'Nearly overhead after dark',
      gear: 'Naked eye',
      tip: 'Brilliant blue-white Vega (9,600 K) anchors Lyra and forms the Summer Triangle with Deneb in Cygnus and Altair in Aquila.',
      nodeId: '1.1',
    },
    {
      title: 'Kepler’s Exoplanet Patch',
      constellation: 'Cygnus',
      direction: 'High east to overhead',
      gear: 'Binoculars',
      tip: 'Scan just west of Cygnus’s wing — NASA’s Kepler stared at this single patch of Milky Way to find thousands of transiting worlds.',
      nodeId: '3.1',
    },
    {
      title: 'Albireo’s Gold & Sapphire Double',
      constellation: 'Cygnus',
      direction: 'Southern beak of the Swan',
      gear: 'Small telescope',
      tip: 'Split Albireo into a warm golden K-giant (~4,300 K) beside a vivid sapphire B-star (~13,000 K) — temperature made visible.',
      nodeId: '2.1',
    },
  ],
  Autumn: [
    {
      title: 'Andromeda Galaxy (M31)',
      constellation: 'Andromeda',
      direction: 'High in the east-northeast',
      gear: 'Binoculars',
      tip: 'The farthest object visible to the naked eye (2.5 million ly) — and one of the few galaxies blueshifted as gravity pulls it toward us.',
      nodeId: '5.1',
    },
    {
      title: 'Cygnus & the Northern Cross',
      constellation: 'Cygnus',
      direction: 'High in the west after sunset',
      gear: 'Naked eye',
      tip: 'Deneb (~200,000 L☉) still shines near the zenith in autumn evenings as the Milky Way arches overhead.',
      nodeId: '3.2',
    },
    {
      title: 'Rising Pleiades (M45)',
      constellation: 'Taurus',
      direction: 'Climbing in the east',
      gear: 'Naked eye',
      tip: 'A crisp cluster of hot young B-type stars ~100 million years old — signaling winter skies on the way.',
      nodeId: '4.2',
    },
  ],
};

export function tonightHighlights(date: Date = new Date()): SkyHighlight[] {
  const { season } = skySeasonInfo(date);
  return SEASONAL_HIGHLIGHTS[season];
}
