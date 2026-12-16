import { describe, expect, it } from 'vitest';
import type { SimulatorType } from '@/data/curriculum';
import {
  SIMULATOR_TYPES,
  buildSandboxUrl,
  isSimulatorType,
  paramsMatch,
  parseSandboxQuery,
} from '@/lib/sandboxUrl';
import type { SimParams } from '@/components/sims/sliders';

const DEFAULTS: Record<SimulatorType, SimParams> = {
  orbital_sandbox: { starMass: 1, distance: 1, velocity: 29.8 },
  stellar_spectra: { temperature: 5772, el_hydrogen: 1, el_helium: 0, el_calcium: 1, el_sodium: 1 },
  exoplanet_transit: { planetRadius: 11, starRadius: 1, starMass: 1, inclination: 90, orbitalDistance: 0.05 },
  hr_diagram: { temperature: 5772, radius: 1 },
  stellar_life: { mass: 1, life: 32 },
  doppler_redshift: { velocity: 0 },
  seasons_tilt: { orbitAngle: 90, axialTilt: 23.5, latitude: 40 },
  moon_eclipses: { moonAngle: 90, nodeTilt: 3.5 },
  habitable_tides: { starLuminosity: 1, planetDistance: 1, albedo: 0.3, moonDistance: 6 },
  telescope_optics: { aperture: 2.4, wavelength: 550, separation: 0.12, seeing: 0 },
  kepler_orbits: { semiMajorAxis: 1.0, eccentricity: 0.02, starMass: 1.0 },
};

describe('sandboxUrl', () => {
  it('recognizes all 11 simulator types and rejects invalid strings', () => {
    expect(SIMULATOR_TYPES).toHaveLength(11);
    for (const sim of SIMULATOR_TYPES) {
      expect(isSimulatorType(sim)).toBe(true);
    }
    expect(isSimulatorType('unknown')).toBe(false);
    expect(isSimulatorType(null)).toBe(false);
    expect(isSimulatorType(undefined)).toBe(false);
  });

  it('builds clean shareable URLs and strips non-slider keys', () => {
    expect(buildSandboxUrl('hr_diagram')).toBe('/sandbox?sim=hr_diagram');
    const url = buildSandboxUrl('orbital_sandbox', {
      starMass: 2.5,
      distance: 1.25,
      velocity: 42.1,
      extraIgnored: 999,
    });
    expect(url).toBe('/sandbox?sim=orbital_sandbox&starMass=2.5&distance=1.25&velocity=42.1');
  });

  it('clamps out-of-range values during serialization and parsing', () => {
    const url = buildSandboxUrl('orbital_sandbox', { starMass: 99, distance: -5, velocity: 500 });
    expect(url).toBe('/sandbox?sim=orbital_sandbox&starMass=3&distance=0.5&velocity=60');

    const parsed = parseSandboxQuery('?sim=habitable_tides&starLuminosity=999&albedo=-2&moonDistance=notanumber', DEFAULTS);
    expect(parsed).not.toBeNull();
    expect(parsed!.sim).toBe('habitable_tides');
    expect(parsed!.params.starLuminosity).toBe(10);
    expect(parsed!.params.albedo).toBe(0.05);
    // Invalid numeric string falls back to default
    expect(parsed!.params.moonDistance).toBe(6);
    expect(parsed!.hasCustomParams).toBe(true);
  });

  it('round-trips stellar_spectra temperature and element flags', () => {
    const params: SimParams = {
      temperature: 9600,
      el_hydrogen: 1,
      el_helium: 1,
      el_calcium: 0,
      el_sodium: 0,
    };
    const url = buildSandboxUrl('stellar_spectra', params);
    const query = url.slice(url.indexOf('?'));
    const parsed = parseSandboxQuery(query, DEFAULTS);
    expect(parsed).not.toBeNull();
    expect(parsed!.sim).toBe('stellar_spectra');
    expect(paramsMatch('stellar_spectra', parsed!.params, params)).toBe(true);
    expect(paramsMatch('stellar_spectra', parsed!.params, DEFAULTS.stellar_spectra)).toBe(false);
  });

  it('returns null when sim is absent or invalid', () => {
    expect(parseSandboxQuery('', DEFAULTS)).toBeNull();
    expect(parseSandboxQuery('?sim=bogus&velocity=10', DEFAULTS)).toBeNull();
  });
});
