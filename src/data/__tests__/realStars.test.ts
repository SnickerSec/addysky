import { describe, expect, it } from 'vitest';
import { REAL_STARS } from '../realStars';
import { luminosity, starGroup } from '@/lib/physics/stars';

describe('real stars on the H-R diagram', () => {
  it('all fit on the chart', () => {
    for (const [T, R] of REAL_STARS) {
      expect(T).toBeGreaterThan(2400);
      expect(T).toBeLessThan(42000);
      expect(Math.log10(luminosity(R, T))).toBeGreaterThan(-5);
      expect(Math.log10(luminosity(R, T))).toBeLessThan(6.5);
    }
  });

  it('land in the groups the diagram labels', () => {
    const count = (g: string) => REAL_STARS.filter(([T, R]) => starGroup(R, T) === g).length;
    expect(count('Main sequence')).toBeGreaterThan(200);
    expect(count('Giant')).toBeGreaterThan(50);
    expect(count('White dwarf')).toBe(54);
  });
});
