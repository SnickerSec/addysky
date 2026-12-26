import { describe, expect, it } from 'vitest';
import { clockTime, isZone, nightStart, weekday, zoneNote } from '@/lib/zoneTime';

const HI = 'Pacific/Honolulu';
const AL = 'America/Chicago';
const at = (iso: string) => new Date(iso);

describe('star map clock', () => {
  it('shows the time and day where the sky is, not where the device is', () => {
    // 6:22 AM Saturday in Alabama is 2:22 AM in Hawaii.
    expect(clockTime(at('2026-12-26T12:22:00Z'), HI)).toMatch(/^0?2:22/);
    expect(clockTime(at('2026-12-26T12:22:00Z'), AL)).toMatch(/^0?6:22/);
    expect(weekday(at('2026-12-26T08:00:00Z'), HI)).not.toBe(weekday(at('2026-12-26T08:00:00Z'), AL));
  });

  it('starts nights at noon in the zone', () => {
    // 2:22 AM on the 26th in Hawaii belongs to the night that began at noon on the 25th.
    expect(nightStart(at('2026-12-26T12:22:00Z'), HI).toISOString()).toBe('2026-12-25T22:00:00.000Z');
    expect(nightStart(at('2026-12-26T22:00:00Z'), HI).toISOString()).toBe('2026-12-26T22:00:00.000Z');
    expect(nightStart(at('2026-12-26T12:22:00Z'), HI, 7).toISOString()).toBe('2027-01-01T22:00:00.000Z');
  });

  it('keeps noon at noon when the clocks change', () => {
    // US clocks go forward on 2027 March 14.
    expect(nightStart(at('2027-03-13T20:00:00Z'), AL).toISOString()).toBe('2027-03-13T18:00:00.000Z');
    expect(nightStart(at('2027-03-13T20:00:00Z'), AL, 1).toISOString()).toBe('2027-03-14T17:00:00.000Z');
  });

  it('names the zone only when its clock differs from the device', () => {
    expect(zoneNote(at('2026-12-26T12:22:00Z'), HI, AL)).toBe('HST');
    expect(zoneNote(at('2026-12-26T12:22:00Z'), HI, HI)).toBe('');
  });

  it('recognises real zones', () => {
    expect(isZone(HI)).toBe(true);
    expect(isZone('Not/AZone')).toBe(false);
    expect(isZone(5)).toBe(false);
  });
});
