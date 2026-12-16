import { describe, expect, it } from 'vitest';
import { ORBIT_PLANETS, TRANSIT_PLANETS, measuredFacts, orbitParams, transitParams } from '../exoplanets';
import { SLIDERS, WIDE_TRANSIT_SLIDERS } from '@/components/sims/sliders';
import { orbitElements } from '@/lib/physics/orbital';
import { inclinationSliderMin, transitGeometry } from '@/lib/physics/transit';

const off = (got: number, want: number) => Math.abs(got / want - 1);
const inRange = (params: Record<string, number>, sliders: typeof WIDE_TRANSIT_SLIDERS) => {
  for (const s of sliders) {
    expect(params[s.key], s.key).toBeGreaterThanOrEqual(s.min);
    expect(params[s.key], s.key).toBeLessThanOrEqual(s.max);
  }
};

describe('real exoplanets', () => {
  it.each(TRANSIT_PLANETS)('$name: the transit model matches the measurements', (p) => {
    const params = transitParams(p);
    const g = transitGeometry(params);
    expect(g.impact).toBeCloseTo(p.impact, 5);
    expect(off(g.periodDays, p.periodDays)).toBeLessThan(0.05);
    expect(off(g.depth * 100, p.depthPercent)).toBeLessThan(0.15);
    inRange(params, WIDE_TRANSIT_SLIDERS);
    expect(params.inclination).toBeGreaterThanOrEqual(inclinationSliderMin(params.orbitalDistance, params.starRadius));
  });

  it.each(ORBIT_PLANETS)('$name: the launch reproduces the measured orbit', (p) => {
    const params = orbitParams(p);
    const el = orbitElements(params);
    expect(el.eccentricity).toBeCloseTo(p.eccentricity, 5);
    expect(el.semiMajor).toBeCloseTo(p.semiMajor, 5);
    expect(off(el.periodYears! * 365.25, p.periodDays)).toBeLessThan(0.05);
    expect(['circular', 'ellipse']).toContain(el.fate);
    inRange(params, SLIDERS.orbital_sandbox);
  });

  it('describes the real measurements', () => {
    expect(measuredFacts(TRANSIT_PLANETS[0])).toBe('Measured: 0.501% dip every 6.10 days. 41 light-years away, discovered in 2017.');
  });
});
