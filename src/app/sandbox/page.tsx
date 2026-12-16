'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Atom,
  Award,
  ChartScatter,
  Check,
  Compass,
  Globe2,
  Hourglass,
  Link2,
  Moon,
  Orbit,
  Radio,
  RotateCcw,
  Sparkles,
  Sun,
  SunDim,
  Telescope,
} from 'lucide-react';
import { CURRICULUM, type SimulatorType } from '@/data/curriculum';
import {
  EXOPLANET_SOURCE_URL,
  ORBIT_PLANETS,
  TRANSIT_PLANETS,
  measuredFacts,
  orbitParams,
  transitParams,
} from '@/data/exoplanets';
import { GAIA_URL, REAL_STARS } from '@/data/realStars';
import { SimControls, SimStage, WIDE_TRANSIT_SLIDERS, describeOutcome, type SimParams } from '@/components/sims/Simulator';
import { useStore } from '@/components/StoreProvider';
import { isMastered } from '@/lib/retentionStore';
import { buildSandboxUrl, paramsMatch, parseSandboxQuery } from '@/lib/sandboxUrl';
import { play } from '@/lib/audio';

interface Preset {
  name: string;
  note: string;
  params: SimParams;
  /** Real measurements, for presets that are known exoplanets. */
  measured?: string;
}

const TABS: Array<{ id: SimulatorType; label: string; Icon: typeof Orbit; subtitle: string }> = [
  { id: 'orbital_sandbox', label: 'Orbits', Icon: Orbit, subtitle: 'Two-body Newtonian gravity (velocity-Verlet)' },
  { id: 'stellar_spectra', label: 'Spectra', Icon: Sparkles, subtitle: 'Planck blackbody + Boltzmann–Saha absorption lines' },
  { id: 'exoplanet_transit', label: 'Transits', Icon: SunDim, subtitle: 'Exact disk overlap + Kepler III timing' },
  { id: 'hr_diagram', label: 'H-R', Icon: ChartScatter, subtitle: 'Brightness from size and temperature (L = R² × T⁴)' },
  { id: 'stellar_life', label: 'Lives', Icon: Hourglass, subtitle: 'Approximate lifetimes and endings by starting mass' },
  { id: 'doppler_redshift', label: 'Doppler', Icon: Radio, subtitle: 'Balmer spectral shifts & Hubble’s expanding universe' },
  { id: 'seasons_tilt', label: 'Seasons', Icon: Sun, subtitle: 'Axial tilt, solar declination, beam angle & daylight hours' },
  { id: 'moon_eclipses', label: 'Moon', Icon: Moon, subtitle: 'Lunar phases & 5° orbital inclination eclipse alignment' },
  { id: 'habitable_tides', label: 'Habitable', Icon: Globe2, subtitle: 'Habitable zones, albedo energy balance, tidal bulges & Roche limit' },
  { id: 'telescope_optics', label: 'Optics', Icon: Telescope, subtitle: 'Mirror light-gathering power (D²), Rayleigh diffraction & atmospheric seeing' },
  { id: 'kepler_orbits', label: 'Kepler', Icon: Atom, subtitle: 'Elliptical orbits, equal-area sweeps (Kepler II), P² = a³/M & comet tails' },
];

const PRESETS: Record<SimulatorType, Preset[]> = {
  orbital_sandbox: [
    {
      name: 'Earth @ 1 AU',
      note: 'Nearly circular 1-year orbit around a 1 M☉ star.',
      params: { starMass: 1, distance: 1, velocity: 29.8 },
    },
    {
      name: 'Comet Ellipse',
      note: 'Slow launch creates a dramatic diving ellipse.',
      params: { starMass: 1, distance: 2.5, velocity: 10.5 },
    },
    {
      name: 'Voyager Escape',
      note: 'Positive orbital energy (ε > 0) — leaves the star forever.',
      params: { starMass: 1, distance: 1, velocity: 45 },
    },
    {
      name: 'Heavy Blue Star',
      note: '2.5 M☉ host demands ~47 km/s for a circular 1 AU orbit.',
      params: { starMass: 2.5, distance: 1, velocity: 47.1 },
    },
    {
      name: 'Star-Grazer',
      note: 'Too little sideways speed sends the planet plunging inward.',
      params: { starMass: 1.4, distance: 1.2, velocity: 6.5 },
    },
    ...ORBIT_PLANETS.map((p) => ({ name: p.name, note: p.note, params: orbitParams(p), measured: measuredFacts(p) })),
  ],
  stellar_spectra: [
    {
      name: 'Our Sun (G2)',
      note: '5,772 K — peaks near 502 nm; strong Ca II H & K lines.',
      params: { temperature: 5772, el_hydrogen: 1, el_helium: 0, el_calcium: 1, el_sodium: 1 },
    },
    {
      name: 'Vega / Sirius (A0)',
      note: '9,600 K — the sweet spot for deep Hydrogen Balmer lines.',
      params: { temperature: 9600, el_hydrogen: 1, el_helium: 1, el_calcium: 1, el_sodium: 0 },
    },
    {
      name: 'Betelgeuse (M1)',
      note: '3,500 K — peaks in the infrared (~830 nm); strong Sodium D.',
      params: { temperature: 3500, el_hydrogen: 0, el_helium: 0, el_calcium: 1, el_sodium: 1 },
    },
    {
      name: 'Rigel (B8)',
      note: '12,100 K — blue-white supergiant peaking in the ultraviolet.',
      params: { temperature: 12100, el_hydrogen: 1, el_helium: 1, el_calcium: 0, el_sodium: 0 },
    },
    {
      name: 'Scorching O-Star',
      note: '26,000 K — hydrogen ionises away while helium dominates.',
      params: { temperature: 26000, el_hydrogen: 1, el_helium: 1, el_calcium: 0, el_sodium: 0 },
    },
  ],
  exoplanet_transit: [
    {
      name: 'Hot Jupiter',
      note: '11 R⊕ giant hugging a Sun-like star at 0.05 AU (~1% dip).',
      params: { planetRadius: 11, starRadius: 1, starMass: 1, inclination: 90, orbitalDistance: 0.05, ghostDepth: 0, referenceDepth: 0.01 },
    },
    {
      name: 'Earth Twin',
      note: '1 R⊕ at 1 AU — tiny 0.008% dip repeating once a year.',
      params: { planetRadius: 1, starRadius: 1, starMass: 1, inclination: 90, orbitalDistance: 1, ghostDepth: 0, referenceDepth: 0 },
    },
    {
      name: 'Mini-Neptune',
      note: '6.4 R⊕ at 0.215 AU — 0.34% dip every 36.5 days.',
      params: { planetRadius: 6.36, starRadius: 1, starMass: 1, inclination: 90, orbitalDistance: 0.215, ghostDepth: 0, referenceDepth: 0 },
    },
    {
      name: 'Red Dwarf World',
      note: 'A 2 R⊕ super-Earth makes a huge dip across a small 0.5 R☉ star.',
      params: { planetRadius: 2, starRadius: 0.5, starMass: 0.5, inclination: 90, orbitalDistance: 0.08, ghostDepth: 0, referenceDepth: 0 },
    },
    {
      name: 'Grazing Chord',
      note: 'Tilted orbit clips the star’s edge, creating a V-shaped dip.',
      params: { planetRadius: 10, starRadius: 1, starMass: 1, inclination: 85.1, orbitalDistance: 0.05, ghostDepth: 0, referenceDepth: 0 },
    },
    ...TRANSIT_PLANETS.map((p) => ({ name: p.name, note: p.note, params: transitParams(p), measured: measuredFacts(p) })),
  ],
  hr_diagram: [
    { name: 'The Sun', note: 'An ordinary main-sequence star, and the yardstick for all the others.', params: { temperature: 5772, radius: 1 } },
    { name: 'Aldebaran', note: 'Cooler than the Sun but about 400 times as luminous, because it’s so big.', params: { temperature: 3900, radius: 44 } },
    { name: 'Betelgeuse', note: 'A red supergiant more than 700 times as wide as the Sun.', params: { temperature: 3500, radius: 764 } },
    { name: 'Rigel', note: 'A blue supergiant, both hot and huge.', params: { temperature: 12100, radius: 79 } },
    { name: 'Sirius B', note: 'A white dwarf: very hot, but only about the size of Earth.', params: { temperature: 25000, radius: 0.0084 } },
    { name: 'Proxima Centauri', note: 'The nearest star to the Sun, and too faint to see without a telescope.', params: { temperature: 3040, radius: 0.154 } },
  ],
  stellar_life: [
    { name: 'The Sun', note: 'About 10 billion years on the main sequence. It’s nearly halfway through.', params: { mass: 1, life: 32 } },
    { name: 'Red dwarf', note: 'The smallest stars far outlast the universe’s current age.', params: { mass: 0.15, life: 40 } },
    { name: 'Dying Sun', note: 'Near the end, the Sun will swell into a red giant.', params: { mass: 1, life: 70 } },
    { name: 'Supernova', note: 'A star of 20 solar masses explodes and leaves a neutron star.', params: { mass: 20, life: 82 } },
    { name: 'Black hole', note: 'What’s left of a star that started with 60 solar masses.', params: { mass: 60, life: 95 } },
  ],
  doppler_redshift: [
    {
      name: 'Lab Rest Frame',
      note: 'v = 0 km/s — observed Hydrogen Balmer lines align with lab wavelengths.',
      params: { velocity: 0 },
    },
    {
      name: 'Andromeda (Blueshift)',
      note: 'Approaching galaxy — local gravity pulls M31 toward the Milky Way.',
      params: { velocity: -3000 },
    },
    {
      name: 'Virgo Cluster (M87)',
      note: 'Receding at ~1,300 km/s — nearby cosmic expansion (~19 Mpc).',
      params: { velocity: 1300 },
    },
    {
      name: 'Coma Cluster',
      note: 'v ≈ 7,000 km/s (z ≈ 0.023) — ~100 Mpc away.',
      params: { velocity: 7000 },
    },
    {
      name: 'Distant Galaxy (z = 0.10)',
      note: '30,000 km/s pushes Hα past 720 nm — ~429 Mpc (~1.4 billion ly) out.',
      params: { velocity: 30000 },
    },
  ],
  seasons_tilt: [
    {
      name: 'June Solstice (40°N)',
      note: 'North Pole leans toward the Sun — high 73.5° noon Sun & ~15h daylight.',
      params: { orbitAngle: 90, axialTilt: 23.5, latitude: 40 },
    },
    {
      name: 'Dec Solstice (40°N)',
      note: 'North Pole leans away — low 26.5° noon Sun & ~9h daylight.',
      params: { orbitAngle: 270, axialTilt: 23.5, latitude: 40 },
    },
    {
      name: 'Arctic Midnight Sun',
      note: 'At 70°N in June, the Sun stays above the horizon all 24 hours!',
      params: { orbitAngle: 90, axialTilt: 23.5, latitude: 70 },
    },
    {
      name: 'Zero-Tilt Earth',
      note: 'Set Axial Tilt to 0° — seasons vanish and every day has 12h daylight.',
      params: { orbitAngle: 90, axialTilt: 0, latitude: 40 },
    },
    {
      name: 'Uranus-Like Tilt (45°)',
      note: 'Extreme axial tilt creates blistering summers and dark polar winters.',
      params: { orbitAngle: 90, axialTilt: 45, latitude: 40 },
    },
  ],
  moon_eclipses: [
    {
      name: 'First Quarter',
      note: '90° from the Sun (~Day 7.4) — half-lit right disk high at sunset.',
      params: { moonAngle: 90, nodeTilt: 3.5 },
    },
    {
      name: 'Full Moon (No Eclipse)',
      note: 'Opposite the Sun at 180°, but 3.5° above Earth’s shadow cone.',
      params: { moonAngle: 180, nodeTilt: 3.5 },
    },
    {
      name: 'Total Lunar Eclipse',
      note: 'Full Moon (180°) aligned at 0° node — Earth’s shadow turns it copper-red.',
      params: { moonAngle: 180, nodeTilt: 0 },
    },
    {
      name: 'Total Solar Eclipse',
      note: 'New Moon (0°) aligned at 0° node — lunar disk covers the Sun’s photosphere.',
      params: { moonAngle: 0, nodeTilt: 0 },
    },
    {
      name: 'Waxing Gibbous (120°)',
      note: '120° elongation — exactly 75% illuminated by (1 − cos θ)/2.',
      params: { moonAngle: 120, nodeTilt: -2.0 },
    },
  ],
  habitable_tides: [
    {
      name: 'Earth Twin (1 L☉)',
      note: '1.0 AU with 30% Bond albedo — T_eq ≈ 255 K (+33 K greenhouse = +15°C oceans).',
      params: { starLuminosity: 1.0, planetDistance: 1.0, albedo: 0.3, moonDistance: 6.0 },
    },
    {
      name: 'Red Dwarf HZ (0.04 L☉)',
      note: 'A faint M-dwarf pulls the Goldilocks band tight to ~0.20 AU.',
      params: { starLuminosity: 0.04, planetDistance: 0.2, albedo: 0.25, moonDistance: 6.0 },
    },
    {
      name: 'Bright F-Star (4 L☉)',
      note: '4× solar luminosity doubles the habitable orbit to 2.0 AU (r ∝ √L).',
      params: { starLuminosity: 4.0, planetDistance: 2.0, albedo: 0.3, moonDistance: 6.0 },
    },
    {
      name: 'Snowball Earth (A = 0.72)',
      note: 'Bright ice reflects 72% of sunlight, freezing a 1 AU ocean world solid.',
      params: { starLuminosity: 1.0, planetDistance: 1.0, albedo: 0.72, moonDistance: 6.0 },
    },
    {
      name: 'Roche Limit Ring-Maker',
      note: 'Pull the moon inside 2.88 R⊕ — differential gravity shreds it into planetary rings!',
      params: { starLuminosity: 1.0, planetDistance: 1.0, albedo: 0.3, moonDistance: 2.3 },
    },
  ],
  telescope_optics: [
    {
      name: 'Hubble Space Telescope',
      note: '2.4 m mirror above Earth’s air at 550 nm — sharp 0.058" diffraction limit!',
      params: { aperture: 2.4, wavelength: 550, separation: 0.12, seeing: 0 },
    },
    {
      name: 'James Webb (JWST · Near-IR)',
      note: '6.5 m gold hexagon mirror collects 7.3× Hubble’s light, observing infrared at 2,000 nm.',
      params: { aperture: 6.5, wavelength: 2000, separation: 0.12, seeing: 0 },
    },
    {
      name: 'Backyard 8" Dobsonian (0.20 m)',
      note: 'Gathers ~816× the human eye’s light; splits 1" double stars cleanly on calm nights.',
      params: { aperture: 0.2, wavelength: 550, separation: 1.2, seeing: 0.5 },
    },
    {
      name: 'Keck 10 m (Ground Seeing)',
      note: 'Huge 10 m segmented mirror collects 2 million× eye light, yet 1.0" air blurs fine detail without adaptive optics.',
      params: { aperture: 10.0, wavelength: 550, separation: 0.2, seeing: 1.0 },
    },
    {
      name: '50 mm Binoculars',
      note: '0.05 m lenses gather ~51× eye light — great for star clusters, but diffraction blurs tight pairs.',
      params: { aperture: 0.05, wavelength: 550, separation: 1.5, seeing: 0.6 },
    },
  ],
  kepler_orbits: [
    {
      name: 'Earth (1 AU)',
      note: 'Nearly circular orbit (e = 0.017) completing 1.00 year at ~29.8 km/s.',
      params: { semiMajorAxis: 1.0, eccentricity: 0.02, starMass: 1.0 },
    },
    {
      name: 'Mercury (Elliptical)',
      note: 'Most eccentric major planet (e = 0.21) — whips from 38.9 km/s up to 59.0 km/s at perihelion.',
      params: { semiMajorAxis: 0.39, eccentricity: 0.21, starMass: 1.0 },
    },
    {
      name: 'Jupiter (11.9 yr)',
      note: 'Orbits at a = 5.20 AU with an 11.9-year period by Kepler’s Third Law (5.2³ ≈ 11.9²).',
      params: { semiMajorAxis: 5.2, eccentricity: 0.05, starMass: 1.0 },
    },
    {
      name: 'Halley’s Comet (75 yr)',
      note: 'Extreme e = 0.97 ellipse plunges from beyond Neptune (35 AU) to 0.59 AU, lighting twin solar-wind tails!',
      params: { semiMajorAxis: 17.8, eccentricity: 0.97, starMass: 1.0 },
    },
    {
      name: 'Eccentric Exoplanet',
      note: 'At e = 0.60, perihelion speed is exactly 4× aphelion speed — compare the gold vs. indigo equal-area wedges!',
      params: { semiMajorAxis: 2.5, eccentricity: 0.6, starMass: 1.0 },
    },
    {
      name: 'Heavy Blue Star (4 M☉)',
      note: 'Quadrupling star mass cuts the orbital period in half (P = √(a³ / M)).',
      params: { semiMajorAxis: 4.0, eccentricity: 0.35, starMass: 4.0 },
    },
  ],
};

const DEFAULT_PARAMS_BY_SIM: Record<SimulatorType, SimParams> = {
  orbital_sandbox: { ...PRESETS.orbital_sandbox[0].params },
  stellar_spectra: { ...PRESETS.stellar_spectra[0].params },
  exoplanet_transit: { ...PRESETS.exoplanet_transit[0].params },
  hr_diagram: { ...PRESETS.hr_diagram[0].params },
  stellar_life: { ...PRESETS.stellar_life[0].params },
  doppler_redshift: { ...PRESETS.doppler_redshift[0].params },
  seasons_tilt: { ...PRESETS.seasons_tilt[0].params },
  moon_eclipses: { ...PRESETS.moon_eclipses[0].params },
  habitable_tides: { ...PRESETS.habitable_tides[0].params },
  telescope_optics: { ...PRESETS.telescope_optics[0].params },
  kepler_orbits: { ...PRESETS.kepler_orbits[0].params },
};

export default function SandboxPage() {
  const { state, markSpectraInspected } = useStore();
  const [sim, setSim] = useState<SimulatorType>('orbital_sandbox');
  const [presetIdx, setPresetIdx] = useState<Record<SimulatorType, number>>({
    orbital_sandbox: 0,
    stellar_spectra: 0,
    exoplanet_transit: 0,
    hr_diagram: 0,
    stellar_life: 0,
    doppler_redshift: 0,
    seasons_tilt: 0,
    moon_eclipses: 0,
    habitable_tides: 0,
    telescope_optics: 0,
    kepler_orbits: 0,
  });
  const [allParams, setAllParams] = useState<Record<SimulatorType, SimParams>>(() => ({
    orbital_sandbox: { ...DEFAULT_PARAMS_BY_SIM.orbital_sandbox },
    stellar_spectra: { ...DEFAULT_PARAMS_BY_SIM.stellar_spectra },
    exoplanet_transit: { ...DEFAULT_PARAMS_BY_SIM.exoplanet_transit },
    hr_diagram: { ...DEFAULT_PARAMS_BY_SIM.hr_diagram },
    stellar_life: { ...DEFAULT_PARAMS_BY_SIM.stellar_life },
    doppler_redshift: { ...DEFAULT_PARAMS_BY_SIM.doppler_redshift },
    seasons_tilt: { ...DEFAULT_PARAMS_BY_SIM.seasons_tilt },
    moon_eclipses: { ...DEFAULT_PARAMS_BY_SIM.moon_eclipses },
    habitable_tides: { ...DEFAULT_PARAMS_BY_SIM.habitable_tides },
    telescope_optics: { ...DEFAULT_PARAMS_BY_SIM.telescope_optics },
    kepler_orbits: { ...DEFAULT_PARAMS_BY_SIM.kepler_orbits },
  }));
  const [shareState, setShareState] = useState<'idle' | 'copied' | 'error'>('idle');
  const shareTimerRef = useRef<number | undefined>(undefined);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Hydrate initial simulator + parameters from shareable URL query params (e.g. /sandbox?sim=hr_diagram&temperature=3500)
  useEffect(() => {
    const parsed = parseSandboxQuery(window.location.search, DEFAULT_PARAMS_BY_SIM);
    if (!parsed) return;
    setSim(parsed.sim);
    setAllParams((prev) => ({ ...prev, [parsed.sim]: parsed.params }));
    const matchIdx = PRESETS[parsed.sim].findIndex((p) => paramsMatch(parsed.sim, parsed.params, p.params));
    setPresetIdx((prev) => ({ ...prev, [parsed.sim]: matchIdx >= 0 ? matchIdx : 0 }));
  }, []);

  useEffect(() => () => window.clearTimeout(shareTimerRef.current), []);

  const params = allParams[sim];
  const presets = PRESETS[sim];
  const activePreset = presets[presetIdx[sim]] ?? presets[0];
  const tabMeta = TABS.find((t) => t.id === sim)!;
  const isCustom = !paramsMatch(sim, params, activePreset.params);
  const relatedCases = useMemo(() => CURRICULUM.filter((n) => n.simulator === sim), [sim]);

  const selectSim = (nextSim: SimulatorType) => {
    play('toggle');
    setSim(nextSim);
    setShareState('idle');
    try {
      window.history.replaceState(null, '', buildSandboxUrl(nextSim));
    } catch {
      // ignore history errors in restricted contexts
    }
  };

  const setParam = (key: string, v: number) => {
    setAllParams((prev) => ({
      ...prev,
      [sim]: { ...prev[sim], [key]: v },
    }));
    if (sim === 'stellar_spectra') markSpectraInspected();
  };

  const applyPreset = (idx: number) => {
    play('tap');
    setPresetIdx((prev) => ({ ...prev, [sim]: idx }));
    setAllParams((prev) => ({ ...prev, [sim]: { ...presets[idx].params } }));
  };

  const copyShareLink = async () => {
    const path = buildSandboxUrl(sim, params);
    const fullUrl = `${window.location.origin}${path}`;
    try {
      window.history.replaceState(null, '', path);
    } catch {
      // ignore
    }
    try {
      await navigator.clipboard.writeText(fullUrl);
      play('chime');
      setShareState('copied');
    } catch {
      play('tap');
      setShareState('error');
    }
    window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => setShareState('idle'), 2200);
  };

  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    const target = TABS[nextIdx];
    selectSim(target.id);
    tabRefs.current[target.id]?.focus();
  };

  const presetButton = (p: Preset) => {
    const i = presets.indexOf(p);
    const selected = presetIdx[sim] === i && !isCustom;
    return (
      <button
        key={p.name}
        type="button"
        aria-pressed={selected}
        onClick={() => applyPreset(i)}
        className={`min-h-10 rounded-xl border px-3 text-xs font-semibold transition ${
          selected
            ? 'border-gold/60 bg-gold/15 text-gold-soft'
            : 'border-card-line bg-ink-700 text-slate-300 hover:border-nebula/50 hover:text-white'
        }`}
      >
        {p.name}
      </button>
    );
  };
  const realPlanets = presets.filter((p) => p.measured);

  return (
    <div className="px-4 pb-6 pt-4 lg:px-6 lg:pt-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-nebula">
            <Compass className="h-3.5 w-3.5" /> Free Observatory Lab
          </p>
          <h1 className="mt-1 font-display text-3xl text-white">Experiment with every instrument</h1>
        </div>
        <div
          role="tablist"
          aria-label="Choose simulator"
          className="no-scrollbar flex max-w-full flex-nowrap gap-1 overflow-x-auto rounded-2xl border border-card-line bg-ink-700 p-1 sm:flex-wrap sm:overflow-visible"
        >
          {TABS.map(({ id, label, Icon }, idx) => {
            const on = sim === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[id] = el;
                }}
                role="tab"
                aria-selected={on}
                tabIndex={on ? 0 : -1}
                type="button"
                onClick={() => selectSim(id)}
                onKeyDown={(e) => onTabKeyDown(e, idx)}
                className={`flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-sm font-semibold transition min-[360px]:px-3 ${
                  on ? 'bg-gold text-ink shadow-sm' : 'text-haze hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-6">
        {/* Stage */}
        <div className="sim-pinned sticky top-[calc(var(--hud-shown)+var(--safe-top))] z-20 -mx-2 bg-ink px-2 pb-2 pt-1 lg:order-2 lg:top-[calc(var(--hud-h)+24px)] lg:mx-0 lg:self-start lg:p-0">
          <div className="relative h-[42dvh] overflow-hidden rounded-3xl border border-white/10 bg-ink-900 shadow-[0_20px_60px_rgba(0,0,0,0.45)] lg:h-[calc(100dvh-var(--hud-h)-120px)]">
            <SimStage type={sim} params={params} realStars />
          </div>
        </div>

        {/* Presets + Controls */}
        <div className="mt-3 space-y-3 lg:order-1 lg:mt-0">
          <section className="rounded-3xl border border-card-line bg-card p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-bold uppercase tracking-widest text-haze">Presets</h2>
                {isCustom && (
                  <span className="rounded-full bg-nebula/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-nebula-soft">
                    Custom
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={copyShareLink}
                  className={`flex min-h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition ${
                    shareState === 'copied'
                      ? 'border-mint/50 bg-mint/15 text-mint-soft'
                      : 'border-card-line bg-ink-700 text-slate-200 hover:border-gold/50 hover:text-gold-soft'
                  }`}
                >
                  {shareState === 'copied' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden /> Link copied
                    </>
                  ) : shareState === 'error' ? (
                    <>
                      <Link2 className="h-3.5 w-3.5" aria-hidden /> URL updated
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" aria-hidden /> Share setup
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset(presetIdx[sim])}
                  className="flex min-h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-gold-soft hover:bg-white/5"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">{presets.filter((p) => !p.measured).map(presetButton)}</div>
            {realPlanets.length > 0 && (
              <>
                <h3 className="mb-2 mt-4 text-xs font-bold uppercase tracking-widest text-haze">Real exoplanets</h3>
                <div className="flex flex-wrap gap-2">{realPlanets.map(presetButton)}</div>
              </>
            )}
            <p className="mt-3 text-xs leading-relaxed text-haze">{activePreset.note}</p>
            {activePreset.measured && (
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {activePreset.measured} The simulator is simplified, so its numbers come close but won’t match exactly. Data:{' '}
                <a href={EXOPLANET_SOURCE_URL} target="_blank" rel="noreferrer" className="text-gold-soft underline">
                  NASA Exoplanet Archive
                </a>
              </p>
            )}
            {sim === 'hr_diagram' && (
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                The small dots are {REAL_STARS.length} real stars measured by the Gaia space telescope. They’re picked to show each
                group, so they don’t show how common each kind is: most real stars are red dwarfs. Data:{' '}
                <a href={GAIA_URL} target="_blank" rel="noreferrer" className="text-gold-soft underline">
                  ESA/Gaia/DPAC
                </a>
                ; white dwarfs from Gentile Fusillo et al. 2021.
              </p>
            )}
          </section>

          <section className="rounded-3xl border border-card-line bg-card p-4">
            <div className="mb-4">
              <h2 className="text-xs font-bold uppercase tracking-widest text-haze">Instrument controls</h2>
              <p className="mt-0.5 text-xs text-slate-400">{tabMeta.subtitle}</p>
            </div>
            <SimControls
              type={sim}
              params={params}
              locked={[]}
              sliders={sim === 'exoplanet_transit' ? WIDE_TRANSIT_SLIDERS : undefined}
              setParam={setParam}
              onInspect={sim === 'stellar_spectra' ? markSpectraInspected : undefined}
            />
          </section>

          <section className="rounded-3xl border border-nebula/30 bg-nebula/10 p-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-nebula-soft">Live telemetry</h2>
            <p className="mt-1.5 font-mono text-xs leading-relaxed text-slate-200">{describeOutcome(sim, params)}</p>
          </section>

          {relatedCases.length > 0 && (
            <section className="rounded-3xl border border-card-line bg-card p-4">
              <h2 className="mb-2.5 text-xs font-bold uppercase tracking-widest text-haze">
                Related {relatedCases.length === 1 ? 'investigation' : 'investigations'}
              </h2>
              <div className="space-y-2">
                {relatedCases.map((n) => {
                  const done = state.completedNodeIds.includes(n.id);
                  const mastered = isMastered(state.completedModes[n.id]);
                  return (
                    <Link
                      key={n.id}
                      href={`/case/${n.id}`}
                      onClick={() => play('tap')}
                      className="flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-card-line bg-ink-700 px-3.5 py-2.5 transition hover:border-gold/50"
                    >
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-white">
                          <span className="font-mono text-xs text-gold">{n.id}</span>
                          <span>{n.title}</span>
                          {mastered ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-gold/15 px-1.5 py-0.5 text-[10px] font-semibold text-gold">
                              <Award className="h-3 w-3" aria-hidden /> Mastered
                            </span>
                          ) : done ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-mint/15 px-1.5 py-0.5 text-[10px] font-semibold text-mint">
                              <Check className="h-3 w-3" aria-hidden /> Solved
                            </span>
                          ) : null}
                        </p>
                        <p className="truncate text-xs text-haze">
                          Case {n.caseNumber} · {n.caseTitle}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-gold" aria-hidden />
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
