/** Planck blackbody radiation, Wien's law, spectral classes and absorption-line physics. */
const H = 6.62607015e-34;
const C = 2.99792458e8;
const K = 1.380649e-23;
export const WIEN_B_NM_K = 2.897771955e6; // nm·K
export const SUN_TEMP = 5772;

/** Spectral radiance B_λ(T) in SI (W·sr⁻¹·m⁻³). */
export function planck(lambdaNm: number, T: number): number {
  const l = lambdaNm * 1e-9;
  const x = (H * C) / (l * K * T);
  if (x > 700) return 0;
  return (2 * H * C * C) / (l ** 5 * Math.expm1(x));
}

export function wienPeakNm(T: number): number {
  return WIEN_B_NM_K / T;
}

export function spectralClass(T: number): 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M' {
  if (T >= 30000) return 'O';
  if (T >= 10000) return 'B';
  if (T >= 7500) return 'A';
  if (T >= 6000) return 'F';
  if (T >= 5200) return 'G';
  if (T >= 3700) return 'K';
  return 'M';
}

/** Kelvin → perceived sRGB colour (fit to blackbody chromaticity, Helland approximation). */
export function kelvinToRgb(T: number): [number, number, number] {
  const t = Math.min(40000, Math.max(1000, T)) / 100;
  let r: number;
  let g: number;
  let b: number;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v)));
  return [c(r), c(g), c(b)];
}

export function rgbString([r, g, b]: [number, number, number], a = 1): string {
  return `rgba(${r},${g},${b},${a})`;
}

/** Visible wavelength → approximate sRGB (Bruton). */
export function wavelengthToRgb(nm: number): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / 60;
    b = 1;
  } else if (nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm < 510) {
    g = 1;
    b = -(nm - 510) / 20;
  } else if (nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm < 645) {
    r = 1;
    g = -(nm - 645) / 65;
  } else if (nm <= 750) {
    r = 1;
  }
  let f = 0;
  if (nm >= 380 && nm < 420) f = 0.3 + (0.7 * (nm - 380)) / 40;
  else if (nm >= 420 && nm <= 700) f = 1;
  else if (nm > 700 && nm <= 750) f = 0.3 + (0.7 * (750 - nm)) / 50;
  const gamma = 0.8;
  const c = (v: number) => Math.round(255 * Math.pow(v * f, gamma));
  return [c(r), c(g), c(b)];
}

export type ElementId = 'hydrogen' | 'helium' | 'calcium' | 'sodium';

export interface ElementLines {
  id: ElementId;
  label: string;
  short: string;
  color: string;
  /** Temperature at which these lines are strongest (K). */
  peakTemp: number;
  /** Width of the strength curve in log10(T). */
  logWidth: number;
  lines: Array<{ nm: number; weight: number; label: string }>;
  /** Visual half-width of each line in nm. */
  widthNm: number;
  why: string;
}

export const ELEMENTS: ElementLines[] = [
  {
    id: 'hydrogen',
    label: 'Hydrogen Balmer',
    short: 'H',
    color: '#F472B6',
    peakTemp: 9500,
    logWidth: 0.2,
    widthNm: 4.2,
    lines: [
      { nm: 656.3, weight: 1, label: 'Hα' },
      { nm: 486.1, weight: 0.9, label: 'Hβ' },
      { nm: 434.0, weight: 0.8, label: 'Hγ' },
      { nm: 410.2, weight: 0.7, label: 'Hδ' },
      { nm: 397.0, weight: 0.55, label: 'Hε' },
    ],
    why: 'Balmer lines need electrons parked in hydrogen’s 2nd energy level. Too cool and few atoms are excited; too hot and hydrogen is fully ionised — the sweet spot is ~9,500 K (A-type stars like Vega).',
  },
  {
    id: 'helium',
    label: 'Helium',
    short: 'He',
    color: '#67E8F9',
    peakTemp: 22000,
    logWidth: 0.13,
    widthNm: 2.6,
    lines: [
      { nm: 447.1, weight: 0.9, label: 'He I' },
      { nm: 468.6, weight: 0.7, label: 'He II' },
      { nm: 587.6, weight: 1, label: 'He I' },
      { nm: 667.8, weight: 0.6, label: 'He I' },
    ],
    why: 'Helium holds its electrons tightly, so only scorching O and B stars (20,000 K+) can excite it enough to absorb visible light.',
  },
  {
    id: 'calcium',
    label: 'Calcium II',
    short: 'Ca',
    color: '#A78BFA',
    peakTemp: 5000,
    logWidth: 0.13,
    widthNm: 3.2,
    lines: [
      { nm: 393.4, weight: 1, label: 'K' },
      { nm: 396.8, weight: 0.95, label: 'H' },
      { nm: 849.8, weight: 0.45, label: 'Ca IR' },
      { nm: 854.2, weight: 0.6, label: 'Ca IR' },
      { nm: 866.2, weight: 0.5, label: 'Ca IR' },
    ],
    why: 'Singly-ionised calcium dominates in Sun-like G and K stars (~5,000 K). Its H & K lines are the deepest notches in the Sun’s violet light.',
  },
  {
    id: 'sodium',
    label: 'Sodium D',
    short: 'Na',
    color: '#FBBF24',
    peakTemp: 3800,
    logWidth: 0.12,
    widthNm: 2.8,
    lines: [
      { nm: 589.0, weight: 1, label: 'D₂' },
      { nm: 589.6, weight: 0.9, label: 'D₁' },
    ],
    why: 'Neutral sodium is fragile — it ionises easily — so its D lines only survive in cool K and M stars (~3,800 K and below).',
  },
];

/** Relative absorption strength (0–1) of an element's lines at temperature T. */
export function lineStrength(el: ElementLines, T: number): number {
  const d = (Math.log10(T) - Math.log10(el.peakTemp)) / el.logWidth;
  return Math.exp(-d * d);
}

/** Absorption transmission factor (0–1) at wavelength for the enabled element set. */
export function absorptionAt(lambdaNm: number, T: number, enabled: ElementId[]): number {
  let trans = 1;
  for (const el of ELEMENTS) {
    if (!enabled.includes(el.id)) continue;
    const s = lineStrength(el, T);
    if (s < 0.01) continue;
    for (const ln of el.lines) {
      const d = (lambdaNm - ln.nm) / el.widthNm;
      if (Math.abs(d) > 4) continue;
      trans *= 1 - 0.85 * s * ln.weight * Math.exp(-d * d);
    }
  }
  return trans;
}

export function describeSpectrum(T: number): string {
  const peak = wienPeakNm(T);
  const cls = spectralClass(T);
  const where =
    peak < 380 ? 'in the ultraviolet' : peak > 750 ? 'in the infrared' : 'inside the visible band';
  return `Telemetry: at ${Math.round(T).toLocaleString()} K the curve peaks at ${peak.toFixed(0)} nm (${where}) — a ${cls}-type star.`;
}
