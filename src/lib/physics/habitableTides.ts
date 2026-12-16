/**
 * Habitable Zone, Planetary Energy Balance, Tidal Bulge & Roche Limit physics.
 * Used by Case 7 (Gravity, Tides & Habitable Zones), the Lab Sandbox, and procedural Daily Sky questions.
 */

export const HZ_INNER_SOLAR_AU = 0.95;
export const HZ_OUTER_SOLAR_AU = 1.67;
/** Zero-albedo blackbody equilibrium temperature (K) at 1 AU from a 1 L☉ star. */
export const SOLAR_EQ_TEMP_K = 278.5;
/** Earth's natural greenhouse warming (K), lifting ~255 K equilibrium to ~288 K surface. */
export const EARTH_GREENHOUSE_K = 33;
/** Default planet & moon bulk densities (g/cm³) — Earth (5.51) and Moon (3.34). */
export const EARTH_DENSITY_GCM3 = 5.51;
export const MOON_DENSITY_GCM3 = 3.34;
/** Fluid Roche limit for a rocky moon orbiting an Earth-density planet (≈ 2.88 R⊕). */
export const ROCHE_LIMIT_RP = 2.44 * Math.cbrt(EARTH_DENSITY_GCM3 / MOON_DENSITY_GCM3);

export type ClimateZone = 'scorched' | 'habitable' | 'frozen';

export interface HabitableTidesParams {
  /** Host star luminosity in solar luminosities (L☉). */
  starLuminosity: number;
  /** Planet orbital semi-major axis in AU. */
  planetDistance: number;
  /** Planetary Bond albedo (0..0.95, Earth ≈ 0.30). */
  albedo: number;
  /** Moon orbital distance in planet radii (R⊕). */
  moonDistance: number;
}

/** Conservative Habitable Zone inner edge (AU): r_in = 0.95 × √L. */
export function hzInnerAu(luminositySolar: number): number {
  return HZ_INNER_SOLAR_AU * Math.sqrt(Math.max(0.0001, luminositySolar));
}

/** Conservative Habitable Zone outer edge (AU): r_out = 1.67 × √L. */
export function hzOuterAu(luminositySolar: number): number {
  return HZ_OUTER_SOLAR_AU * Math.sqrt(Math.max(0.0001, luminositySolar));
}

/** Earth-equivalent stellar insolation orbit (AU): r_eq = √L. */
export function hzCenterAu(luminositySolar: number): number {
  return Math.sqrt(Math.max(0.0001, luminositySolar));
}

/** Incident stellar flux in Earth solar constants (S / S⊕ = L / a²). */
export function stellarFluxEarth(luminositySolar: number, distanceAu: number): number {
  const a = Math.max(0.005, distanceAu);
  return Math.max(0.0001, luminositySolar) / (a * a);
}

/**
 * Planetary radiative equilibrium temperature (K) with Bond albedo A:
 *   T_eq = 278.5 × (L × (1 − A))^(1/4) / √a
 */
export function equilibriumTempK(luminositySolar: number, distanceAu: number, albedo: number): number {
  const L = Math.max(0.0001, luminositySolar);
  const a = Math.max(0.005, distanceAu);
  const A = Math.max(0, Math.min(0.95, albedo));
  return (SOLAR_EQ_TEMP_K * Math.pow(L * (1 - A), 0.25)) / Math.sqrt(a);
}

/** Estimated surface temperature (K) assuming an Earth-like atmosphere (+33 K greenhouse). */
export function surfaceTempK(luminositySolar: number, distanceAu: number, albedo: number, greenhouseK = EARTH_GREENHOUSE_K): number {
  return equilibriumTempK(luminositySolar, distanceAu, albedo) + greenhouseK;
}

/** Classifies a world's water phase using estimated surface temperature. */
export function climateZone(luminositySolar: number, distanceAu: number, albedo: number): ClimateZone {
  const tSurf = surfaceTempK(luminositySolar, distanceAu, albedo);
  if (tSurf > 345) return 'scorched';
  if (tSurf < 265) return 'frozen';
  return 'habitable';
}

/** Fluid Roche limit in planet radii: d_R = 2.44 × (ρ_p / ρ_m)^(1/3). */
export function rocheLimitRadii(planetDensity = EARTH_DENSITY_GCM3, moonDensity = MOON_DENSITY_GCM3): number {
  return 2.44 * Math.cbrt(Math.max(0.1, planetDensity) / Math.max(0.1, moonDensity));
}

/** True when a rocky moon orbits inside the planet's Roche limit and shreds into rings. */
export function isInsideRocheLimit(moonDistanceRp: number, planetDensity = EARTH_DENSITY_GCM3, moonDensity = MOON_DENSITY_GCM3): boolean {
  return moonDistanceRp < rocheLimitRadii(planetDensity, moonDensity);
}

/**
 * Tidal force ratio relative to a reference moon orbit using the inverse-cube law:
 *   F_tidal / F_ref = (d_ref / d)³
 */
export function relativeTidalForce(moonDistanceRp: number, referenceDistanceRp = 6.0): number {
  return Math.pow(referenceDistanceRp / Math.max(1.2, moonDistanceRp), 3);
}

/** Illustrative open-ocean tidal amplitude (m) scaled by inverse cube from a 10 R⊕ baseline (~2 m). */
export function tidalAmplitudeMeters(moonDistanceRp: number): number {
  return 2.0 * Math.pow(10 / Math.max(1.5, moonDistanceRp), 3);
}

/** Approximate main-sequence star surface temperature (K) from luminosity for rendering host star color. */
export function approxStarTempK(luminositySolar: number): number {
  const raw = 5778 * Math.pow(Math.max(0.001, luminositySolar), 0.14);
  return Math.max(2800, Math.min(14000, raw));
}

export function describeHabitableTides(p: HabitableTidesParams): string {
  const tEq = Math.round(equilibriumTempK(p.starLuminosity, p.planetDistance, p.albedo));
  const tSurfC = Math.round(surfaceTempK(p.starLuminosity, p.planetDistance, p.albedo) - 273.15);
  const zone = climateZone(p.starLuminosity, p.planetDistance, p.albedo);
  const roche = rocheLimitRadii();
  const zoneLabel =
    zone === 'habitable'
      ? 'Habitable Zone (liquid water)'
      : zone === 'scorched'
        ? 'Too hot (runaway steam)'
        : 'Too cold (frozen ice world)';
  const tideLabel = isInsideRocheLimit(p.moonDistance)
    ? `Inside Roche limit (${roche.toFixed(2)} R⊕) — moon shreds into planetary rings`
    : `Moon at ${p.moonDistance.toFixed(1)} R⊕ · ${relativeTidalForce(p.moonDistance, 6).toFixed(1)}× baseline tides`;
  return `${zoneLabel} · T_eq ${tEq} K (surface ~${tSurfC >= 0 ? '+' : ''}${tSurfC}°C) · ${tideLabel}`;
}
