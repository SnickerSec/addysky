/** Speed of light in km/s (exact). */
export const C_KMS = 299792.458;

/** Standard intro-astronomy Hubble constant in km/s/Mpc. */
export const HUBBLE_H0 = 70;

/** Rest wavelength of Hydrogen-alpha (Balmer n=3 → 2) in nm. */
export const H_ALPHA_NM = 656.28;

export interface BalmerLine {
  label: string;
  restNm: number;
}

export const BALMER_LINES: BalmerLine[] = [
  { label: 'Hδ', restNm: 410.17 },
  { label: 'Hγ', restNm: 434.05 },
  { label: 'Hβ', restNm: 486.13 },
  { label: 'Hα', restNm: 656.28 },
];

export interface DopplerParams {
  /** Radial velocity in km/s. Positive = receding (redshift), negative = approaching (blueshift). */
  velocity: number;
}

/** Non-relativistic Doppler shift z = v / c (standard for v << c in intro astronomy). */
export function dopplerZ(velocityKms: number): number {
  return velocityKms / C_KMS;
}

/** Exact special-relativistic longitudinal Doppler shift: 1 + z = sqrt((1 + β) / (1 - β)). */
export function relativisticZ(velocityKms: number): number {
  const beta = Math.max(-0.95, Math.min(0.95, velocityKms / C_KMS));
  return Math.sqrt((1 + beta) / (1 - beta)) - 1;
}

/** Observed wavelength in nm given rest wavelength and radial velocity in km/s. */
export function observedWavelengthNm(restNm: number, velocityKms: number): number {
  return restNm * (1 + dopplerZ(velocityKms));
}

/** Wavelength shift Δλ = λ_obs - λ_0 in nm. */
export function deltaLambdaNm(restNm: number, velocityKms: number): number {
  return restNm * dopplerZ(velocityKms);
}

/** Velocity in km/s implied by a measured wavelength shift Δλ / λ_0. */
export function velocityFromWavelengthKms(observedNm: number, restNm: number = H_ALPHA_NM): number {
  return ((observedNm - restNm) / restNm) * C_KMS;
}

/** Hubble's Law distance in megaparsecs (Mpc) for a receding galaxy (0 if approaching/at rest). */
export function hubbleDistanceMpc(velocityKms: number, h0: number = HUBBLE_H0): number {
  if (velocityKms <= 0) return 0;
  return velocityKms / h0;
}

/** Hubble's Law recession velocity in km/s for a given distance in Mpc. */
export function hubbleVelocityKms(distanceMpc: number, h0: number = HUBBLE_H0): number {
  return distanceMpc * h0;
}

export function motionLabel(velocityKms: number): 'Blueshift (approaching)' | 'At rest' | 'Redshift (receding)' {
  if (Math.abs(velocityKms) < 50) return 'At rest';
  return velocityKms > 0 ? 'Redshift (receding)' : 'Blueshift (approaching)';
}

export function describeDoppler(p: DopplerParams): string {
  const z = dopplerZ(p.velocity);
  const obsHa = observedWavelengthNm(H_ALPHA_NM, p.velocity);
  const dMpc = hubbleDistanceMpc(p.velocity);
  const dir = motionLabel(p.velocity);
  const hubble = dMpc > 0 ? ` · Hubble d ≈ ${Math.round(dMpc)} Mpc` : '';
  return `${dir} · v = ${Math.round(p.velocity).toLocaleString()} km/s · Hα = ${obsHa.toFixed(1)} nm (z = ${z >= 0 ? '+' : ''}${z.toFixed(4)})${hubble}`;
}
