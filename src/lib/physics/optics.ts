/**
 * Telescope Optics physics: light-gathering power (area ∝ D²), Rayleigh diffraction limit
 * (θ = 1.22 λ / D), atmospheric seeing blur, and binary-star resolution.
 * Used by Case 8 (Telescopes, Light Gathering & Resolution), Lab Sandbox, and Daily Sky.
 */

/** Dark-adapted human pupil diameter in meters (7 mm). */
export const EYE_PUPIL_M = 0.007;
/** Arcseconds per radian: (180 / π) × 3600 ≈ 206,264.8. */
export const ARCSEC_PER_RAD = (180 / Math.PI) * 3600;
/** Rayleigh criterion coefficient for a circular aperture. */
export const RAYLEIGH_COEFF = 1.22;

export interface OpticsParams {
  /** Primary mirror / lens diameter in meters (0.05..10 m). */
  aperture: number;
  /** Observing wavelength in nanometers (200..4000 nm). */
  wavelength: number;
  /** Target binary star angular separation in arcseconds (0.04..2.0"). */
  separation: number;
  /** Atmospheric seeing blur in arcseconds (0 = space / adaptive optics, ~1" = ground). */
  seeing: number;
}

/** Circular collecting area in square meters: A = π (D / 2)². */
export function collectingAreaM2(apertureM: number): number {
  const r = Math.max(0.001, apertureM) / 2;
  return Math.PI * r * r;
}

/** Light-gathering power ratio of apertureA vs apertureB: (D_A / D_B)². */
export function lightGatheringRatio(apertureA: number, apertureB = EYE_PUPIL_M): number {
  const ratio = Math.max(0.001, apertureA) / Math.max(0.0005, apertureB);
  return ratio * ratio;
}

/** Approximate visual magnitude gain over a 7 mm dark-adapted eye (naked eye ≈ mag 6.0). */
export function limitingMagnitude(apertureM: number): number {
  return 6.0 + 2.5 * Math.log10(lightGatheringRatio(apertureM, EYE_PUPIL_M));
}

/**
 * Diffraction-limited angular resolution in arcseconds (Rayleigh criterion):
 *   θ = 1.22 × (λ / D) × 206,265"
 */
export function rayleighLimitArcsec(wavelengthNm: number, apertureM: number): number {
  const lambdaM = Math.max(10, wavelengthNm) * 1e-9;
  const dM = Math.max(0.005, apertureM);
  return (RAYLEIGH_COEFF * lambdaM) / dM * ARCSEC_PER_RAD;
}

/** Combined angular resolution including atmospheric seeing turbulence in quadrature. */
export function effectiveResolutionArcsec(wavelengthNm: number, apertureM: number, seeingArcsec = 0): number {
  const diff = rayleighLimitArcsec(wavelengthNm, apertureM);
  const see = Math.max(0, seeingArcsec);
  return Math.hypot(diff, see);
}

/** True when a binary pair at `separationArcsec` exceeds the telescope's effective resolution limit. */
export function isBinaryResolved(
  separationArcsec: number,
  wavelengthNm: number,
  apertureM: number,
  seeingArcsec = 0,
): boolean {
  return separationArcsec >= effectiveResolutionArcsec(wavelengthNm, apertureM, seeingArcsec);
}

export function wavelengthBandName(wavelengthNm: number): string {
  if (wavelengthNm < 380) return 'Ultraviolet';
  if (wavelengthNm <= 750) return 'Visible';
  if (wavelengthNm <= 5000) return 'Near-IR';
  return 'Mid-IR';
}

export function describeOptics(p: OpticsParams): string {
  const diff = rayleighLimitArcsec(p.wavelength, p.aperture);
  const eff = effectiveResolutionArcsec(p.wavelength, p.aperture, p.seeing);
  const resolved = isBinaryResolved(p.separation, p.wavelength, p.aperture, p.seeing);
  const eyeX = Math.round(lightGatheringRatio(p.aperture, EYE_PUPIL_M));
  const env = p.seeing <= 0.02 ? 'Space (diffraction-limited)' : `Ground (${p.seeing.toFixed(1)}" seeing)`;
  return `${p.aperture.toFixed(2)} m ${wavelengthBandName(p.wavelength)} · ${eyeX.toLocaleString()}× human eye · θ_diff ${diff.toFixed(3)}" (${env}, eff ${eff.toFixed(2)}") · Binary ${resolved ? 'Resolved' : 'Blended'}`;
}
