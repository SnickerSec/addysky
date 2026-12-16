/** Exoplanet transit geometry: exact circle–circle overlap and Kepler's third law. */
export const EARTH_RADII_PER_SUN = 109.076;
export const SUN_RADII_PER_AU = 215.032;

export interface TransitParams {
  planetRadius: number; // R⊕
  starRadius: number; // R☉
  inclination: number; // degrees
  orbitalDistance: number; // AU
}

/** Area of intersection of two circles with radii r1, r2 whose centres are d apart. */
export function circleOverlapArea(r1: number, r2: number, d: number): number {
  if (d >= r1 + r2) return 0;
  const rMin = Math.min(r1, r2);
  const rMax = Math.max(r1, r2);
  if (d <= rMax - rMin) return Math.PI * rMin * rMin;
  const a1 = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1));
  const a2 = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
  const tri = 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  return a1 + a2 - tri;
}

export interface TransitGeometry {
  k: number; // Rp / R*
  aOverR: number; // a / R*
  impact: number; // b, in stellar radii
  depth: number; // maximum fractional dip
  periodDays: number; // assuming a 1 M☉ host
  durationHours: number;
  transits: boolean;
}

export function transitGeometry(p: TransitParams): TransitGeometry {
  const k = p.planetRadius / (EARTH_RADII_PER_SUN * p.starRadius);
  const aOverR = (p.orbitalDistance * SUN_RADII_PER_AU) / p.starRadius;
  const impact = aOverR * Math.cos((p.inclination * Math.PI) / 180);
  const depth = 1 - relativeFlux(0, impact, k);
  const periodYears = Math.sqrt(p.orbitalDistance ** 3); // 1 M☉ host
  const periodDays = periodYears * 365.25;
  const transits = impact < 1 + k;
  let durationHours = 0;
  if (transits) {
    const chord = Math.sqrt(Math.max(0, (1 + k) ** 2 - impact * impact));
    const sinI = Math.sin((p.inclination * Math.PI) / 180);
    durationHours = ((periodDays * 24) / Math.PI) * Math.asin(Math.min(1, chord / (aOverR * sinI)));
  }
  return { k, aOverR, impact, depth, periodDays, durationHours, transits };
}

/** F/F₀ for a uniform stellar disk of radius 1 with the planet at sky position (x, y). */
export function relativeFlux(x: number, y: number, k: number): number {
  const d = Math.hypot(x, y);
  return 1 - circleOverlapArea(1, k, d) / Math.PI;
}

export function radiusFromDepth(depth: number, starRadius: number): number {
  return Math.sqrt(depth) * starRadius * EARTH_RADII_PER_SUN;
}

export function describeTransit(p: TransitParams): string {
  const g = transitGeometry(p);
  if (!g.transits) {
    return `Telemetry: impact parameter b = ${g.impact.toFixed(2)} stellar radii — the planet sails past above the star’s edge, so we see no dip at all.`;
  }
  return `Telemetry: dip depth ${(g.depth * 100).toFixed(3)}% (Rp/R★ = ${g.k.toFixed(3)}), repeating every ${g.periodDays.toFixed(1)} days.`;
}
