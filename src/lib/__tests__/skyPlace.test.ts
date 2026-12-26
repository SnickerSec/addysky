import { describe, expect, it } from 'vitest';
import { decodePlace, encodePlace } from '@/lib/skyPlace';

describe('saved star map location', () => {
  it('rounds to about a kilometre and reads back', () => {
    expect(decodePlace(encodePlace(33.209812, -87.569234))).toEqual({ lat: 33.21, lon: -87.57 });
  });

  it('keeps the time zone, and drops one it does not know', () => {
    expect(decodePlace(encodePlace(33.21, -87.57, 'America/Chicago'))).toEqual({ lat: 33.21, lon: -87.57, zone: 'America/Chicago' });
    expect(decodePlace('{"lat":33.21,"lon":-87.57,"zone":"Not/AZone"}')).toEqual({ lat: 33.21, lon: -87.57 });
  });

  it('ignores missing, broken or impossible values', () => {
    expect(decodePlace(null)).toBeNull();
    expect(decodePlace('not json')).toBeNull();
    expect(decodePlace('{"lat":"33","lon":-87}')).toBeNull();
    expect(decodePlace('{"lat":95,"lon":-87}')).toBeNull();
    expect(decodePlace('{"lat":33,"lon":200}')).toBeNull();
  });
});
