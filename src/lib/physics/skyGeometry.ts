/**
 * Pure geometry & physics for Unit 1 ("The sky"):
 * - Seasons, solar declination, noon Sun altitude, beam intensity, and daylight duration
 * - Lunar phases, synodic/sidereal angle math, and solar/lunar eclipse alignment
 */

import { SYNODIC_MONTH_DAYS, type MoonPhaseName } from './ephemeris';

export const SIDEREAL_MONTH_DAYS = 27.321661;
export const SUN_DIAMETER_KM = 1_392_700;
export const MOON_DIAMETER_KM = 3_474.8;

const DEG = Math.PI / 180;

export interface SeasonsParams {
  /** Orbital angle around the Sun in degrees: 0 = Mar Equinox, 90 = Jun Solstice, 180 = Sep Equinox, 270 = Dec Solstice. */
  orbitAngle: number;
  /** Earth's axial obliquity in degrees (Earth = 23.5°). */
  axialTilt: number;
  /** Observer latitude in degrees north (0° = Equator, 40° = mid-northern). */
  latitude: number;
}

/** Subsolar declination in degrees: δ = tilt * sin(orbitAngle). */
export function solarDeclinationDeg(orbitAngleDeg: number, axialTiltDeg: number): number {
  return axialTiltDeg * Math.sin(orbitAngleDeg * DEG);
}

/** Maximum noon altitude of the Sun above the horizon in degrees (0..90). */
export function noonSunAltitudeDeg(latitudeDeg: number, axialTiltDeg: number, orbitAngleDeg: number): number {
  const decl = solarDeclinationDeg(orbitAngleDeg, axialTiltDeg);
  return Math.max(0, 90 - Math.abs(latitudeDeg - decl));
}

/** Relative sunlight energy per square meter at local noon: sin(noonAltitude). */
export function beamIntensityPct(latitudeDeg: number, axialTiltDeg: number, orbitAngleDeg: number): number {
  const alt = noonSunAltitudeDeg(latitudeDeg, axialTiltDeg, orbitAngleDeg);
  return Math.round(Math.sin(alt * DEG) * 100);
}

/** Approximate hours of daylight at given latitude and solar declination. */
export function daylightHours(latitudeDeg: number, axialTiltDeg: number, orbitAngleDeg: number): number {
  const decl = solarDeclinationDeg(orbitAngleDeg, axialTiltDeg);
  const x = -Math.tan(latitudeDeg * DEG) * Math.tan(decl * DEG);
  if (x <= -1) return 24;
  if (x >= 1) return 0;
  return (24 / Math.PI) * Math.acos(x);
}

/** Northern Hemisphere season & calendar milestone label for an orbital angle (0..360°). */
export function orbitSeasonLabel(orbitAngleDeg: number): string {
  const a = ((orbitAngleDeg % 360) + 360) % 360;
  if (a < 15 || a >= 345) return 'March Equinox';
  if (a < 75) return 'Spring (North)';
  if (a <= 105) return 'June Solstice';
  if (a < 165) return 'Summer (North)';
  if (a <= 195) return 'Sept Equinox';
  if (a < 255) return 'Autumn (North)';
  if (a <= 285) return 'Dec Solstice';
  return 'Winter (North)';
}

export function describeSeasons(p: SeasonsParams): string {
  const alt = noonSunAltitudeDeg(p.latitude, p.axialTilt, p.orbitAngle);
  const hrs = daylightHours(p.latitude, p.axialTilt, p.orbitAngle);
  const intensity = beamIntensityPct(p.latitude, p.axialTilt, p.orbitAngle);
  return `${orbitSeasonLabel(p.orbitAngle)} at ${Math.round(p.latitude)}°N · Noon Sun ${alt.toFixed(1)}° · ${hrs.toFixed(1)}h daylight · ${intensity}% beam intensity`;
}

/* ----------------------------- Moon & Eclipses ----------------------------- */

export interface MoonEclipseParams {
  /** Moon's elongation angle around Earth (0° = New Moon, 90° = First Quarter, 180° = Full Moon, 270° = Last Quarter). */
  moonAngle: number;
  /** Moon's vertical offset from the ecliptic plane in degrees (-5°..+5°; 0° = orbital node alignment). */
  nodeTilt: number;
}

export type EclipseKind = 'None' | 'Total Solar Eclipse' | 'Partial Solar Eclipse' | 'Total Lunar Eclipse' | 'Partial Lunar Eclipse';

/** Illuminated percentage of the lunar disk (0..100) from elongation angle θ in degrees. */
export function moonIlluminationPct(moonAngleDeg: number): number {
  const frac = (1 - Math.cos(moonAngleDeg * DEG)) / 2;
  return Math.round(frac * 100);
}

/** Synodic cycle day (0..29.53) corresponding to elongation angle (0..360°). */
export function moonCycleDay(moonAngleDeg: number): number {
  const norm = ((moonAngleDeg % 360) + 360) % 360;
  return (norm / 360) * SYNODIC_MONTH_DAYS;
}

/** Phase name from Moon orbital elongation angle (0..360°). */
export function moonPhaseNameFromAngle(moonAngleDeg: number): MoonPhaseName {
  const a = ((moonAngleDeg % 360) + 360) % 360;
  if (a < 12 || a >= 348) return 'New Moon';
  if (a < 78) return 'Waxing Crescent';
  if (a <= 102) return 'First Quarter';
  if (a < 168) return 'Waxing Gibbous';
  if (a <= 192) return 'Full Moon';
  if (a < 258) return 'Waning Gibbous';
  if (a <= 282) return 'Last Quarter';
  return 'Waning Crescent';
}

/** Check whether Earth, Sun, and Moon are aligned closely enough for a solar or lunar eclipse. */
export function eclipseStatus(moonAngleDeg: number, nodeTiltDeg: number): EclipseKind {
  const a = ((moonAngleDeg % 360) + 360) % 360;
  const tilt = Math.abs(nodeTiltDeg);
  const nearNew = Math.min(a, 360 - a);
  const nearFull = Math.abs(a - 180);

  if (nearNew <= 6 && tilt <= 0.6) return 'Total Solar Eclipse';
  if (nearNew <= 12 && tilt <= 1.3) return 'Partial Solar Eclipse';
  if (nearFull <= 7 && tilt <= 0.9) return 'Total Lunar Eclipse';
  if (nearFull <= 14 && tilt <= 1.6) return 'Partial Lunar Eclipse';
  return 'None';
}

/** Extra orbital degrees the Moon must travel after one sidereal month to return to New Moon. */
export function extraSynodicDegrees(): number {
  return ((SYNODIC_MONTH_DAYS - SIDEREAL_MONTH_DAYS) / SIDEREAL_MONTH_DAYS) * 360;
}

/** Ratio of Sun diameter to Moon diameter (~400.8). */
export function sunMoonDiameterRatio(): number {
  return SUN_DIAMETER_KM / MOON_DIAMETER_KM;
}

export function describeMoonEclipse(p: MoonEclipseParams): string {
  const phase = moonPhaseNameFromAngle(p.moonAngle);
  const lit = moonIlluminationPct(p.moonAngle);
  const day = moonCycleDay(p.moonAngle);
  const eclipse = eclipseStatus(p.moonAngle, p.nodeTilt);
  const ecTxt = eclipse === 'None' ? 'No eclipse (shadow misses)' : eclipse;
  return `${phase} (${lit}% lit, Day ${day.toFixed(1)}) · Tilt ${p.nodeTilt >= 0 ? '+' : ''}${p.nodeTilt.toFixed(1)}° · ${ecTxt}`;
}
