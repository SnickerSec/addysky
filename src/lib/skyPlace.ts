import { isZone } from './zoneTime';

/**
 * The star map's last known location, kept on this device only. It is a separate
 * localStorage key, so online saving (which mirrors only the progress save) never sends it.
 * Rounded to 0.01° (about 1 km): far finer than the sky needs, coarse enough not to pin a house.
 */
export const SKY_PLACE_KEY = 'addysky.skyPlace.v1';

export interface SavedPlace {
  lat: number;
  lon: number;
  /** Time zone there. Missing from places saved before the map kept it. */
  zone?: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function encodePlace(lat: number, lon: number, zone?: string): string {
  return JSON.stringify({ lat: round2(lat), lon: round2(lon), zone });
}

export function decodePlace(raw: string | null): SavedPlace | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<SavedPlace>;
    const { lat, lon, zone } = v;
    if (typeof lat !== 'number' || typeof lon !== 'number') return null;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return isZone(zone) ? { lat, lon, zone } : { lat, lon };
  } catch {
    return null;
  }
}

export function loadPlace(): SavedPlace | null {
  try {
    return decodePlace(window.localStorage.getItem(SKY_PLACE_KEY));
  } catch {
    return null;
  }
}

export function savePlace(lat: number, lon: number, zone: string): void {
  try {
    window.localStorage.setItem(SKY_PLACE_KEY, encodePlace(lat, lon, zone));
  } catch {
    // Private mode or full storage: the map still works, it just won't remember.
  }
}
