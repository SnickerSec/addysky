import type { SimulatorType } from '@/data/curriculum';
import { ELEMENTS } from '@/lib/physics/blackbody';
import { SLIDERS, WIDE_TRANSIT_SLIDERS, type SimParams, type SliderDef } from '@/components/sims/sliders';

export const SIMULATOR_TYPES: readonly SimulatorType[] = [
  'orbital_sandbox',
  'stellar_spectra',
  'exoplanet_transit',
  'hr_diagram',
  'stellar_life',
  'doppler_redshift',
  'seasons_tilt',
  'moon_eclipses',
  'habitable_tides',
  'telescope_optics',
  'kepler_orbits',
] as const;

export function isSimulatorType(value: string | null | undefined): value is SimulatorType {
  return typeof value === 'string' && (SIMULATOR_TYPES as readonly string[]).includes(value);
}

export function labSlidersFor(sim: SimulatorType): SliderDef[] {
  return sim === 'exoplanet_transit' ? WIDE_TRANSIT_SLIDERS : SLIDERS[sim];
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function formatQueryNumber(v: number): string {
  if (!Number.isFinite(v)) return '0';
  const rounded = Number(v.toFixed(4));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

/**
 * Build a tidy, shareable `/sandbox` URL for a simulator and optional parameters.
 * Only known slider keys (plus spectral element toggles) are serialized.
 */
export function buildSandboxUrl(sim: SimulatorType, params?: SimParams): string {
  const qs = new URLSearchParams();
  qs.set('sim', sim);

  if (params) {
    for (const s of labSlidersFor(sim)) {
      const raw = params[s.key];
      if (typeof raw === 'number' && Number.isFinite(raw)) {
        qs.set(s.key, formatQueryNumber(clamp(raw, s.min, s.max)));
      }
    }
    if (sim === 'stellar_spectra') {
      for (const el of ELEMENTS) {
        const key = `el_${el.id}`;
        const raw = params[key];
        if (typeof raw === 'number' && Number.isFinite(raw)) {
          qs.set(key, raw > 0 ? '1' : '0');
        }
      }
    }
  }

  return `/sandbox?${qs.toString()}`;
}

export interface ParsedSandboxQuery {
  sim: SimulatorType;
  params: SimParams;
  hasCustomParams: boolean;
}

/**
 * Parse a `/sandbox` query string into a validated simulator type and clamped parameters.
 * Returns null if no valid `sim` parameter is present.
 */
export function parseSandboxQuery(
  search: string,
  defaultsBySim: Record<SimulatorType, SimParams>,
): ParsedSandboxQuery | null {
  const qs = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawSim = qs.get('sim');
  if (!isSimulatorType(rawSim)) return null;

  const base = defaultsBySim[rawSim];
  const next: SimParams = { ...base };
  let hasCustomParams = false;

  for (const s of labSlidersFor(rawSim)) {
    const raw = qs.get(s.key);
    if (raw === null || raw.trim() === '') continue;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) continue;
    const clamped = clamp(parsed, s.min, s.max);
    if (Math.abs(clamped - (base[s.key] ?? 0)) > 1e-4) hasCustomParams = true;
    next[s.key] = clamped;
  }

  if (rawSim === 'stellar_spectra') {
    for (const el of ELEMENTS) {
      const key = `el_${el.id}`;
      const raw = qs.get(key);
      if (raw === null || raw.trim() === '') continue;
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) continue;
      const flag = parsed > 0 ? 1 : 0;
      if (flag !== ((base[key] ?? 0) > 0 ? 1 : 0)) hasCustomParams = true;
      next[key] = flag;
    }
  }

  return { sim: rawSim, params: next, hasCustomParams };
}

/** Compare two simulator parameter objects across all user-editable controls for `sim`. */
export function paramsMatch(sim: SimulatorType, a: SimParams, b: SimParams): boolean {
  for (const s of labSlidersFor(sim)) {
    const va = a[s.key];
    const vb = b[s.key];
    if (typeof va !== 'number' || typeof vb !== 'number') continue;
    if (Math.abs(va - vb) > 1e-4) return false;
  }
  if (sim === 'stellar_spectra') {
    for (const el of ELEMENTS) {
      const key = `el_${el.id}`;
      if (((a[key] ?? 0) > 0) !== ((b[key] ?? 0) > 0)) return false;
    }
  }
  return true;
}
