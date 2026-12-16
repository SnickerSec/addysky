/**
 * Kepler's Laws of Planetary Motion, Newton's Generalized Harmonic Law, and Vis-Viva Orbital Speed.
 * Used by Case 9 (Laws of Planetary Motion), the Observatory Lab, and procedural Daily Sky questions.
 */

/** Earth's mean orbital speed around a 1 M☉ star at 1 AU (km/s). */
export const EARTH_ORBITAL_SPEED_KMS = 29.7847;

export interface KeplerOrbitParams {
  /** Semi-major axis a in Astronomical Units (0.3 .. 20 AU). */
  semiMajorAxis: number;
  /** Orbital eccentricity e (0 = circle .. 0.97 = Halley-like comet). */
  eccentricity: number;
  /** Central star mass M in solar masses (0.2 .. 4.0 M☉). */
  starMass: number;
}

/** Closest approach to the host star (AU): q = a (1 − e). */
export function perihelionAu(a: number, e: number): number {
  const ecc = Math.max(0, Math.min(0.98, e));
  return Math.max(0.05, a) * (1 - ecc);
}

/** Farthest distance from the host star (AU): Q = a (1 + e). */
export function aphelionAu(a: number, e: number): number {
  const ecc = Math.max(0, Math.min(0.98, e));
  return Math.max(0.05, a) * (1 + ecc);
}

/** Semi-minor axis (AU): b = a √(1 − e²). */
export function semiMinorAxisAu(a: number, e: number): number {
  const ecc = Math.max(0, Math.min(0.98, e));
  return Math.max(0.05, a) * Math.sqrt(1 - ecc * ecc);
}

/**
 * Newton's generalized Kepler's Third Law (orbital period in Earth years):
 *   P = √(a³ / M)
 */
export function orbitalPeriodYears(a: number, starMassSolar = 1): number {
  const semi = Math.max(0.05, a);
  const m = Math.max(0.05, starMassSolar);
  return Math.sqrt((semi * semi * semi) / m);
}

/**
 * Vis-viva orbital speed (km/s) at instantaneous distance r (AU):
 *   v = 29.7847 × √(M × (2/r − 1/a))
 */
export function orbitalSpeedKms(rAu: number, a: number, starMassSolar = 1): number {
  const semi = Math.max(0.05, a);
  const r = Math.max(0.005, rAu);
  const m = Math.max(0.05, starMassSolar);
  const term = Math.max(0, m * (2 / r - 1 / semi));
  return EARTH_ORBITAL_SPEED_KMS * Math.sqrt(term);
}

/** Maximum orbital speed at perihelion (km/s). */
export function perihelionSpeedKms(a: number, e: number, starMassSolar = 1): number {
  return orbitalSpeedKms(perihelionAu(a, e), a, starMassSolar);
}

/** Minimum orbital speed at aphelion (km/s). */
export function aphelionSpeedKms(a: number, e: number, starMassSolar = 1): number {
  return orbitalSpeedKms(aphelionAu(a, e), a, starMassSolar);
}

/** Exact ratio of perihelion speed to aphelion speed from angular momentum conservation: (1 + e) / (1 − e). */
export function speedRatioPeriToAph(e: number): number {
  const ecc = Math.max(0, Math.min(0.98, e));
  return (1 + ecc) / (1 - ecc);
}

/**
 * Solve Kepler's Equation M = E − e sin(E) for eccentric anomaly E (radians)
 * using Newton-Raphson iteration. Converges to < 1e-10 even at e = 0.97.
 */
export function solveEccentricAnomaly(meanAnomalyRad: number, e: number): number {
  const ecc = Math.max(0, Math.min(0.98, e));
  const twoPi = Math.PI * 2;
  const M = ((meanAnomalyRad % twoPi) + twoPi) % twoPi;
  let E = ecc > 0.8 ? Math.PI : M + ecc * Math.sin(M);
  for (let i = 0; i < 10; i++) {
    const f = E - ecc * Math.sin(E) - M;
    const fp = 1 - ecc * Math.cos(E);
    const delta = f / fp;
    E -= delta;
    if (Math.abs(delta) < 1e-10) break;
  }
  return E;
}

/** Position (x, y in AU, with the star at the origin (0, 0) and perihelion at (+q, 0)) plus distance r and speed v. */
export function keplerStateAtMeanAnomaly(
  meanAnomalyRad: number,
  a: number,
  e: number,
  starMassSolar = 1,
): { xAu: number; yAu: number; rAu: number; speedKms: number; trueAnomalyRad: number } {
  const ecc = Math.max(0, Math.min(0.98, e));
  const semi = Math.max(0.05, a);
  const b = semi * Math.sqrt(1 - ecc * ecc);
  const E = solveEccentricAnomaly(meanAnomalyRad, ecc);
  const xAu = semi * (Math.cos(E) - ecc);
  const yAu = b * Math.sin(E);
  const rAu = Math.hypot(xAu, yAu);
  const speedKms = orbitalSpeedKms(rAu, semi, starMassSolar);
  const trueAnomalyRad = Math.atan2(yAu, xAu);
  return { xAu, yAu, rAu, speedKms, trueAnomalyRad };
}

/** Total area of the orbital ellipse (AU²): π a b. */
export function orbitAreaAu2(a: number, e: number): number {
  return Math.PI * Math.max(0.05, a) * semiMinorAxisAu(a, e);
}

/** Classify the orbit shape for telemetry & visuals. */
export function orbitShapeLabel(e: number): string {
  if (e < 0.04) return 'Nearly circular';
  if (e < 0.25) return 'Mild ellipse';
  if (e < 0.65) return 'Eccentric ellipse';
  return 'Comet-like plunge';
}

export function describeKeplerOrbit(p: KeplerOrbitParams): string {
  const q = perihelionAu(p.semiMajorAxis, p.eccentricity);
  const Q = aphelionAu(p.semiMajorAxis, p.eccentricity);
  const P = orbitalPeriodYears(p.semiMajorAxis, p.starMass);
  const vp = perihelionSpeedKms(p.semiMajorAxis, p.eccentricity, p.starMass);
  const va = aphelionSpeedKms(p.semiMajorAxis, p.eccentricity, p.starMass);
  const ratio = speedRatioPeriToAph(p.eccentricity);
  const periodStr = P >= 10 ? `${P.toFixed(1)} yr` : `${P.toFixed(2)} yr`;
  return `${orbitShapeLabel(p.eccentricity)} · P = ${periodStr} · q = ${q.toFixed(2)} AU, Q = ${Q.toFixed(2)} AU · v_peri ${vp.toFixed(1)} vs v_aph ${va.toFixed(1)} km/s (${ratio.toFixed(1)}× faster)`;
}
