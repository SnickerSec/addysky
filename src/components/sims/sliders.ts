import type { SimulatorType } from '@/data/curriculum';
import { formatWide, stageAt } from '@/lib/physics/stars';
import { orbitSeasonLabel } from '@/lib/physics/skyGeometry';

export type SimParams = Record<string, number>;

export interface SliderDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  /** Gets all the parameters too, for readouts that depend on more than this slider. */
  format?: (v: number, p: SimParams) => string;
  hint?: string;
  /** Slide through powers of ten. `min` and `max` stay in real units; `step` is in log10 units. */
  log?: boolean;
}

export const SLIDERS: Record<SimulatorType, SliderDef[]> = {
  orbital_sandbox: [
    { key: 'starMass', label: 'Star Mass', min: 0.5, max: 3, step: 0.05, unit: 'M☉', format: (v) => v.toFixed(2) },
    { key: 'distance', label: 'Distance', min: 0.5, max: 5, step: 0.05, unit: 'AU', format: (v) => v.toFixed(2) },
    {
      key: 'velocity',
      label: 'Tangential Velocity',
      min: 5,
      max: 60,
      step: 0.1,
      unit: 'km/s',
      format: (v) => v.toFixed(1),
    },
  ],
  stellar_spectra: [
    {
      key: 'temperature',
      label: 'Surface Temperature',
      min: 2500,
      max: 30000,
      step: 25,
      unit: 'K',
      format: (v) => Math.round(v).toLocaleString(),
    },
  ],
  exoplanet_transit: [
    { key: 'planetRadius', label: 'Planet Radius', min: 0.5, max: 15, step: 0.05, unit: 'R⊕', format: (v) => v.toFixed(2) },
    { key: 'starRadius', label: 'Star Radius', min: 0.5, max: 2, step: 0.01, unit: 'R☉', format: (v) => v.toFixed(2) },
    { key: 'inclination', label: 'Inclination', min: 80, max: 90, step: 0.05, unit: '°', format: (v) => v.toFixed(2) },
    {
      key: 'orbitalDistance',
      label: 'Orbital Distance',
      min: 0.05,
      max: 1,
      step: 0.0025,
      unit: 'AU',
      format: (v) => v.toFixed(3),
    },
  ],
  hr_diagram: [
    { key: 'temperature', label: 'Surface Temperature', min: 2500, max: 40000, step: 0.004, unit: 'K', format: (v) => Math.round(v).toLocaleString('en-US'), log: true },
    { key: 'radius', label: 'Star Radius', min: 0.005, max: 1000, step: 0.005, unit: 'R☉', format: formatWide, log: true },
  ],
  stellar_life: [
    { key: 'mass', label: 'Starting Mass', min: 0.1, max: 100, step: 0.005, unit: 'M☉', format: formatWide, log: true },
    { key: 'life', label: 'Life Stage', min: 0, max: 100, step: 1, unit: '', format: (v, p) => stageAt(p.mass, v).name },
  ],
  doppler_redshift: [
    {
      key: 'velocity',
      label: 'Radial Velocity',
      min: -15000,
      max: 45000,
      step: 100,
      unit: 'km/s',
      format: (v) => `${v > 0 ? '+' : ''}${Math.round(v).toLocaleString()}`,
      hint: 'Negative = approaching (blueshift) · Positive = receding (redshift)',
    },
  ],
  seasons_tilt: [
    {
      key: 'orbitAngle',
      label: 'Earth Orbit Position',
      min: 0,
      max: 360,
      step: 5,
      unit: '',
      format: (v) => `${Math.round(v)}° (${orbitSeasonLabel(v)})`,
    },
    {
      key: 'axialTilt',
      label: 'Axial Tilt',
      min: 0,
      max: 45,
      step: 0.5,
      unit: '°',
      format: (v) => v.toFixed(1),
    },
    {
      key: 'latitude',
      label: 'Observer Latitude',
      min: 0,
      max: 75,
      step: 1,
      unit: '°N',
      format: (v) => Math.round(v).toString(),
    },
  ],
  moon_eclipses: [
    {
      key: 'moonAngle',
      label: 'Moon Orbit Angle',
      min: 0,
      max: 360,
      step: 5,
      unit: '°',
      format: (v) => Math.round(v).toString(),
    },
    {
      key: 'nodeTilt',
      label: 'Ecliptic Offset (5° Tilt)',
      min: -5,
      max: 5,
      step: 0.1,
      unit: '°',
      format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`,
      hint: '0° lines up with the Sun-Earth shadow plane for eclipses',
    },
  ],
  habitable_tides: [
    {
      key: 'starLuminosity',
      label: 'Star Luminosity',
      min: 0.01,
      max: 10,
      step: 0.01,
      unit: 'L☉',
      log: true,
      format: (v) => (v < 0.1 ? v.toFixed(3) : v < 5 ? v.toFixed(2) : v.toFixed(1)),
      hint: 'Sets how far out the emerald Habitable Zone sits (r_HZ ∝ √L)',
    },
    {
      key: 'planetDistance',
      label: 'Planet Orbit Distance',
      min: 0.05,
      max: 4.5,
      step: 0.008,
      unit: 'AU',
      log: true,
      format: (v) => (v < 0.3 ? v.toFixed(3) : v.toFixed(2)),
    },
    {
      key: 'albedo',
      label: 'Surface Reflectivity (Albedo)',
      min: 0.05,
      max: 0.8,
      step: 0.01,
      unit: '',
      format: (v) => `${Math.round(v * 100)}% (A = ${v.toFixed(2)})`,
      hint: 'Higher reflectivity bounces sunlight away, cooling the world',
    },
    {
      key: 'moonDistance',
      label: 'Moon Distance',
      min: 1.8,
      max: 12,
      step: 0.1,
      unit: 'R⊕',
      format: (v) => v.toFixed(1),
      hint: 'Below 2.88 R⊕ (Roche limit), tidal stretching shreds the moon into rings',
    },
  ],
  telescope_optics: [
    {
      key: 'aperture',
      label: 'Mirror / Lens Diameter',
      min: 0.05,
      max: 10,
      step: 0.01,
      unit: 'm',
      log: true,
      format: (v) => (v < 0.5 ? v.toFixed(2) : v < 3 ? v.toFixed(2) : v.toFixed(1)),
      hint: 'Collecting area scales as D², while diffraction blur shrinks as 1 / D',
    },
    {
      key: 'wavelength',
      label: 'Observing Wavelength',
      min: 200,
      max: 4000,
      step: 0.008,
      unit: 'nm',
      log: true,
      format: (v) => `${Math.round(v).toLocaleString()}`,
      hint: 'Shorter wavelengths (UV/visible) resolve finer detail than long infrared waves',
    },
    {
      key: 'separation',
      label: 'Binary Star Separation',
      min: 0.04,
      max: 2.0,
      step: 0.01,
      unit: '"',
      log: true,
      format: (v) => (v < 0.2 ? v.toFixed(3) : v.toFixed(2)),
    },
    {
      key: 'seeing',
      label: 'Atmospheric Seeing',
      min: 0,
      max: 2.0,
      step: 0.05,
      unit: '"',
      format: (v) => (v <= 0.02 ? '0.00 (Space)' : v.toFixed(2)),
      hint: 'Set to 0.00" to launch above Earth’s turbulent air like Hubble or JWST',
    },
  ],
  kepler_orbits: [
    {
      key: 'semiMajorAxis',
      label: 'Semi-Major Axis (a)',
      min: 0.3,
      max: 20,
      step: 0.008,
      unit: 'AU',
      log: true,
      format: (v) => (v < 1 ? v.toFixed(2) : v < 10 ? v.toFixed(2) : v.toFixed(1)),
      hint: 'Average orbital distance — sets the orbital period via P² = a³ / M',
    },
    {
      key: 'eccentricity',
      label: 'Eccentricity (e)',
      min: 0,
      max: 0.97,
      step: 0.01,
      unit: '',
      format: (v) => v.toFixed(2),
      hint: '0.00 = perfect circle · 0.60+ = diving comet orbit with blazing perihelion whip',
    },
    {
      key: 'starMass',
      label: 'Star Mass (M)',
      min: 0.2,
      max: 4.0,
      step: 0.05,
      unit: 'M☉',
      format: (v) => v.toFixed(2),
      hint: 'Heavier stars pull harder, shortening orbital period (P = √(a³ / M))',
    },
  ],
};

/** Transit sliders for the Lab: wide enough for real planets, plus star mass, which sets the period. */
export const WIDE_TRANSIT_SLIDERS: SliderDef[] = [
  { key: 'planetRadius', label: 'Planet Radius', min: 0.5, max: 18, step: 0.05, unit: 'R⊕', format: (v) => v.toFixed(2) },
  { key: 'starRadius', label: 'Star Radius', min: 0.1, max: 2, step: 0.01, unit: 'R☉', format: (v) => v.toFixed(2) },
  { key: 'starMass', label: 'Star Mass', min: 0.08, max: 2, step: 0.01, unit: 'M☉', format: (v) => v.toFixed(2) },
  ...SLIDERS.exoplanet_transit.filter((s) => s.key === 'inclination'),
  { key: 'orbitalDistance', label: 'Orbital Distance', min: 0.01, max: 1.1, step: 0.0025, unit: 'AU', format: (v) => v.toFixed(3) },
];
