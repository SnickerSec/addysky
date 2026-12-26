/** Clock times and nights in a given place's time zone, for the star map. */

export function deviceZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function isZone(zone: unknown): zone is string {
  if (typeof zone !== 'string' || !zone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** How far a zone's clock is ahead of UTC at a moment, in milliseconds. */
export function zoneOffset(d: Date, zone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(d);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return wall - Math.floor(d.getTime() / 1000) * 1000;
}

/** Noon, in the zone, at the start of the night that `d` is in, or `days` nights later. Nights run noon to noon. */
export function nightStart(d: Date, zone: string, days = 0): Date {
  const wall = new Date(d.getTime() + zoneOffset(d, zone) - 12 * 3_600_000);
  const noon = Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + days, 12);
  // Look up the offset again near that noon, in case the clocks change in between.
  const guess = new Date(noon - zoneOffset(d, zone));
  return new Date(noon - zoneOffset(guess, zone));
}

export function clockTime(d: Date, zone: string): string {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: zone });
}

export function weekday(d: Date, zone: string, style: 'short' | 'long' = 'short'): string {
  return d.toLocaleDateString([], { weekday: style, timeZone: zone });
}

/** The zone's short name, like "HST", when its clock differs from this device's; otherwise empty. */
export function zoneNote(d: Date, zone: string, device = deviceZone()): string {
  if (zoneOffset(d, zone) === zoneOffset(d, device)) return '';
  return new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' }).formatToParts(d).find((p) => p.type === 'timeZoneName')?.value ?? '';
}
