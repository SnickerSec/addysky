/**
 * Two-body orbital mechanics in solar-system units:
 * distance = AU, time = years, mass = solar masses.
 * In these units G·M☉ = 4π² AU³/yr².
 */
export const KMS_PER_AU_YR = 4.740470463533348;
export const MU_SUN = 4 * Math.PI * Math.PI;
/** A planet that comes closer than this (≈ 9 solar radii) is treated as a star-crash. */
export const CRASH_RADIUS_AU = 0.045;
export const ESCAPE_RADIUS_FACTOR = 14;

export interface OrbitalParams {
  starMass: number; // M☉
  distance: number; // AU
  velocity: number; // km/s (tangential, at start)
}

export type OrbitFate = 'circular' | 'ellipse' | 'crash' | 'escape';

export interface OrbitElements {
  mu: number;
  energy: number; // specific orbital energy, AU²/yr²
  energyKms: number; // specific orbital energy, km²/s²
  h: number; // specific angular momentum
  eccentricity: number;
  semiMajor: number | null; // AU (null when unbound)
  periapsis: number;
  apoapsis: number | null;
  periodYears: number | null;
  vCircKms: number;
  vEscKms: number;
  fate: OrbitFate;
}

export function circularVelocityKms(starMass: number, distance: number): number {
  return Math.sqrt((MU_SUN * starMass) / distance) * KMS_PER_AU_YR;
}

export function escapeVelocityKms(starMass: number, distance: number): number {
  return Math.sqrt((2 * MU_SUN * starMass) / distance) * KMS_PER_AU_YR;
}

export function orbitElements(p: OrbitalParams): OrbitElements {
  const mu = MU_SUN * p.starMass;
  const r = p.distance;
  const v = p.velocity / KMS_PER_AU_YR;
  const energy = (v * v) / 2 - mu / r;
  const h = r * v; // launch is purely tangential
  const eccentricity = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / (mu * mu)));
  const periapsis = (h * h) / (mu * (1 + eccentricity));
  let semiMajor: number | null = null;
  let apoapsis: number | null = null;
  let periodYears: number | null = null;
  if (energy < 0) {
    semiMajor = -mu / (2 * energy);
    apoapsis = semiMajor * (1 + eccentricity);
    periodYears = 2 * Math.PI * Math.sqrt((semiMajor * semiMajor * semiMajor) / mu);
  }
  let fate: OrbitFate;
  if (periapsis < CRASH_RADIUS_AU) fate = 'crash';
  else if (energy >= 0) fate = 'escape';
  else if (eccentricity < 0.05) fate = 'circular';
  else fate = 'ellipse';
  return {
    mu,
    energy,
    energyKms: energy * KMS_PER_AU_YR * KMS_PER_AU_YR,
    h,
    eccentricity,
    semiMajor,
    periapsis,
    apoapsis,
    periodYears,
    vCircKms: circularVelocityKms(p.starMass, r),
    vEscKms: escapeVelocityKms(p.starMass, r),
    fate,
  };
}

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
}

export function initialBody(p: OrbitalParams): Body {
  const mu = MU_SUN * p.starMass;
  const x = p.distance;
  const y = 0;
  const r3 = x * x * x;
  return { x, y, vx: 0, vy: p.velocity / KMS_PER_AU_YR, ax: (-mu * x) / r3, ay: 0 };
}

/**
 * Advance the body by `dt` years with velocity-Verlet, internally sub-stepping so that each
 * step is a small fraction of the local dynamical time (keeps close passes stable).
 */
export function verletAdvance(b: Body, mu: number, dt: number, baseStep: number): void {
  let remaining = dt;
  let guard = 0;
  while (remaining > 1e-12 && guard < 4000) {
    guard++;
    const r = Math.hypot(b.x, b.y);
    const dyn = 0.01 * Math.sqrt((r * r * r) / mu);
    const h = Math.min(remaining, baseStep, Math.max(dyn, 1e-7));
    // half-kick + drift
    b.x += b.vx * h + 0.5 * b.ax * h * h;
    b.y += b.vy * h + 0.5 * b.ay * h * h;
    const r2 = b.x * b.x + b.y * b.y;
    const rn = Math.sqrt(r2);
    const inv = -mu / (r2 * rn);
    const nax = inv * b.x;
    const nay = inv * b.y;
    b.vx += 0.5 * (b.ax + nax) * h;
    b.vy += 0.5 * (b.ay + nay) * h;
    b.ax = nax;
    b.ay = nay;
    remaining -= h;
  }
}

export function describeOrbit(p: OrbitalParams): string {
  const el = orbitElements(p);
  switch (el.fate) {
    case 'crash':
      return `Telemetry: closest approach ${el.periapsis.toFixed(3)} AU — inside the star's danger zone. The planet plunged into its sun.`;
    case 'escape':
      return `Telemetry: orbital energy ε = +${el.energyKms.toFixed(0)} km²/s² (positive), so gravity can never pull it back — it escaped.`;
    case 'circular':
      return `Telemetry: eccentricity e = ${el.eccentricity.toFixed(3)} — a near-perfect circle with period ${el.periodYears!.toFixed(2)} yr.`;
    default:
      return `Telemetry: eccentricity e = ${el.eccentricity.toFixed(2)} — a stretched ellipse swinging between ${el.periapsis.toFixed(2)} and ${el.apoapsis!.toFixed(2)} AU.`;
  }
}
