/**
 * Telescope Optics, Aperture Light-Gathering, Rayleigh Diffraction & Atmospheric Seeing physics.
 * Used by Case 8 (Eyes on the Cosmos), the Observatory Lab, and procedural Daily Sky questions.
 */

/** Dark-adapted human eye pupil diameter in meters (7 mm). */
export const HUMAN_EYE_APERTURE_M = 0.007;
/** Dark-sky naked-eye limiting apparent magnitude. */
export const NAKED_EYE_MAG = 6.0;
/** Arcseconds per radian (180 / π × 3600). */
export const ARCSEC_PER_RADIAN = 206_264.806;

export type ResolutionStatus = 'resolved' | 'marginal' | 'blended';

export interface TelescopeOpticsParams {
  /** Primary mirror or lens diameter in meters (0.05 m .. 30 m). */
  aperture: number;
  /** Observing wavelength in micrometers (0.38 µm UV-violet .. 10 µm mid-IR). */
  wavelengthUm: number;
  /** True angular separation of the target binary star pair in arcseconds. */
  separation: number;
  /** Atmospheric seeing FWHM in arcseconds (0 = space telescope, 0.5 = mountain summit, 1.5 = backyard). */
  seeing: number;
}

/** Circular collecting area in square meters: A = π (D / 2)². */
export function collectingAreaM2(apertureM: number): number {
  const d = Math.max(0.001, apertureM);
  const r = d / 2;
  return Math.PI * r * r;
}

/**
 * Light-gathering power relative to a reference aperture (default: 7 mm human pupil):
 *   LGP = (D / D_ref)²
 */
export function lightGatheringPower(apertureM: number, refApertureM = HUMAN_EYE_APERTURE_M): number {
  const ratio = Math.max(0.001, apertureM) / Math.max(0.0005, refApertureM);
  return ratio * ratio;
}

/**
 * Faintest apparent magnitude reachable under dark skies:
 *   m_lim = 6.0 + 5 log10(D / 0.007 m)
 */
export function limitingMagnitude(apertureM: number): number {
  const ratio = Math.max(0.001, apertureM) / HUMAN_EYE_APERTURE_M;
  return NAKED_EYE_MAG + 5 * Math.log10(ratio);
}

/**
 * Rayleigh diffraction limit in arcseconds:
 *   θ = 1.22 × (λ / D) × 206,264.8"
 * where λ is in micrometers (10⁻⁶ m) and D is in meters.
 */
export function diffractionLimitArcsec(apertureM: number, wavelengthUm: number): number {
  const d = Math.max(0.005, apertureM);
  const lambdaM = Math.max(0.1, wavelengthUm) * 1e-6;
  return 1.22 * (lambdaM / d) * ARCSEC_PER_RADIAN;
}

/**
 * Minimum aperture (meters) required to reach a target angular resolution θ (arcsec)
 * at wavelength λ (µm) in space (diffraction-limited):
 *   D = 1.22 × λ × 206,264.8 / θ
 */
export function requiredApertureMeters(targetArcsec: number, wavelengthUm: number): number {
  const theta = Math.max(0.001, targetArcsec);
  const lambdaM = Math.max(0.1, wavelengthUm) * 1e-6;
  return (1.22 * lambdaM * ARCSEC_PER_RADIAN) / theta;
}

/**
 * Combined effective angular resolution (arcseconds) adding diffraction and atmospheric seeing in quadrature:
 *   θ_eff = √(θ_diff² + θ_seeing²)
 */
export function effectiveResolutionArcsec(
  apertureM: number,
  wavelengthUm: number,
  seeingArcsec: number,
): number {
  const diff = diffractionLimitArcsec(apertureM, wavelengthUm);
  const see = Math.max(0, seeingArcsec);
  return Math.hypot(diff, see);
}

/** Whether a binary star pair of separation `sep` is resolved at effective resolution `thetaEff`. */
export function resolutionStatus(separationArcsec: number, effectiveArcsec: number): ResolutionStatus {
  const ratio = separationArcsec / Math.max(0.0005, effectiveArcsec);
  if (ratio >= 1.1) return 'resolved';
  if (ratio >= 0.85) return 'marginal';
  return 'blended';
}

/** Inverse-square flux ratio when distance changes by a factor `distanceRatio`: F / F0 = 1 / d². */
export function inverseSquareFlux(distanceRatio: number): number {
  const d = Math.max(0.01, distanceRatio);
  return 1 / (d * d);
}

/** Human-readable electromagnetic band label for a wavelength in micrometers. */
export function wavelengthBandLabel(wavelengthUm: number): string {
  if (wavelengthUm < 0.42) return 'Near-UV / Violet';
  if (wavelengthUm < 0.49) return 'Blue visible';
  if (wavelengthUm < 0.58) return 'Green-yellow visible';
  if (wavelengthUm < 0.7) return 'Red visible';
  if (wavelengthUm < 2.5) return 'Near-infrared';
  return 'Mid-infrared';
}

/**
 * False-color RGB for rendering the observed wavelength cleanly on the eyepiece canvas:
 * real visible hues for 0.38–0.70 µm, transitioning smoothly to warm IR crimson/gold beyond 0.70 µm.
 */
export function wavelengthColorRgb(wavelengthUm: number): [number, number, number] {
  if (wavelengthUm < 0.44) return [150, 140, 255]; // violet-blue
  if (wavelengthUm < 0.5) return [110, 195, 255]; // blue
  if (wavelengthUm < 0.58) return [245, 248, 220]; // crisp white-yellow visible
  if (wavelengthUm < 0.7) return [255, 165, 115]; // deep red visible
  if (wavelengthUm < 2.5) return [255, 120, 95]; // near-IR false color
  return [251, 146, 60]; // mid-IR amber
}

/**
 * Normalized 1D point-spread intensity of a single star at offset `dx` (arcsec)
 * combining an Airy-like diffraction core + faint first ring with Gaussian atmospheric seeing.
 */
export function starPsfIntensity(dxArcsec: number, diffArcsec: number, seeingArcsec: number): number {
  const eff = Math.hypot(Math.max(0.001, diffArcsec), Math.max(0, seeingArcsec));
  // Match Rayleigh criterion: FWHM ≈ 0.84 * theta_Rayleigh => sigma ≈ 0.36 * theta_eff
  const sigma = 0.36 * eff;
  const u = dxArcsec / sigma;
  const core = Math.exp(-0.5 * u * u);

  // Subtle first diffraction ring only when diffraction dominates over atmospheric seeing
  const diffShare = diffArcsec / Math.max(0.001, eff);
  if (diffShare < 0.45) return core;
  const ringR = 1.635 * diffArcsec;
  const ringW = 0.24 * diffArcsec;
  const ring = 0.065 * diffShare * Math.exp(-0.5 * Math.pow((Math.abs(dxArcsec) - ringR) / ringW, 2));
  return Math.min(1, core + ring);
}

/** Combined 1D intensity profile of an equal-brightness binary pair centered at ±separation/2. */
export function binaryIntensityAt(
  xArcsec: number,
  separationArcsec: number,
  diffArcsec: number,
  seeingArcsec: number,
): number {
  const half = separationArcsec / 2;
  const a = starPsfIntensity(xArcsec + half, diffArcsec, seeingArcsec);
  const b = starPsfIntensity(xArcsec - half, diffArcsec, seeingArcsec);
  return Math.min(1.35, a + b);
}

export function formatArcsec(arcsec: number): string {
  if (arcsec < 0.01) return `${(arcsec * 1000).toFixed(1)} mas`;
  if (arcsec < 0.1) return `${arcsec.toFixed(3)}″`;
  if (arcsec < 1) return `${arcsec.toFixed(2)}″`;
  return `${arcsec.toFixed(1)}″`;
}

export function formatLightPower(lgp: number): string {
  if (lgp >= 1_000_000) return `${(lgp / 1_000_000).toFixed(1)}M×`;
  if (lgp >= 10_000) return `${Math.round(lgp / 1000).toLocaleString()}k×`;
  return `${Math.round(lgp).toLocaleString()}×`;
}

export function describeOptics(p: TelescopeOpticsParams): string {
  const diff = diffractionLimitArcsec(p.aperture, p.wavelengthUm);
  const eff = effectiveResolutionArcsec(p.aperture, p.wavelengthUm, p.seeing);
  const status = resolutionStatus(p.separation, eff);
  const lgp = lightGatheringPower(p.aperture);
  const limMag = limitingMagnitude(p.aperture);
  const verdict =
    status === 'resolved'
      ? 'Binary cleanly resolved'
      : status === 'marginal'
        ? 'Right at Rayleigh limit'
        : 'Blended into one blur';
  const limitNote =
    p.seeing > diff * 1.4
      ? `seeing-limited (${formatArcsec(p.seeing)} air blur > ${formatArcsec(diff)} diffraction)`
      : `diffraction-limited (${formatArcsec(diff)})`;
  return `${verdict} · ${formatLightPower(lgp)} eye light (mag ${limMag.toFixed(1)}) · ${limitNote}`;
}
