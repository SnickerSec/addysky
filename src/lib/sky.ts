/**
 * Where things are in the sky, for the star map. Angles are in degrees.
 *
 * The star catalog is J2000, so `precession` turns star positions to the date shown, to match the planets.
 * The Sun, Moon and planets use Paul Schlyter's low-precision orbits
 * ("How to compute planetary positions"), good to a few arcminutes.
 */

const RAD = Math.PI / 180;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);
const atan2 = (y: number, x: number) => Math.atan2(y, x) / RAD;
const norm = (d: number) => ((d % 360) + 360) % 360;

export function julianDay(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

/** Local sidereal time in degrees: the right ascension crossing the meridian. */
export function localSiderealTime(date: Date, longitude: number): number {
  const d = julianDay(date) - 2451545.0;
  return norm(280.46061837 + 360.98564736629 * d + longitude);
}

/**
 * Turns J2000 right ascension and declination into the coordinates of `date`, allowing for the slow
 * wobble of Earth's axis (Meeus, Astronomical Algorithms, chapter 21). It changes by about 0.014° a
 * year, so one of these is good for a whole night.
 */
export function precession(date: Date): (ra: number, dec: number) => [number, number] {
  const t = (julianDay(date) - 2451545.0) / 36525;
  const zeta = (2306.2181 * t + 0.30188 * t * t + 0.017998 * t ** 3) / 3600;
  const z = (2306.2181 * t + 1.09468 * t * t + 0.018203 * t ** 3) / 3600;
  const theta = (2004.3109 * t - 0.42665 * t * t - 0.041833 * t ** 3) / 3600;
  const ct = cos(theta);
  const st = sin(theta);
  return (ra, dec) => {
    const a = cos(dec) * sin(ra + zeta);
    const b = ct * cos(dec) * cos(ra + zeta) - st * sin(dec);
    const c = st * cos(dec) * cos(ra + zeta) + ct * sin(dec);
    return [norm(atan2(a, b) + z), atan2(c, Math.hypot(a, b))];
  };
}

export interface Horizontal {
  /** Degrees above the horizon. */
  alt: number;
  /** Compass bearing: 0 north, 90 east. */
  az: number;
}

export function toHorizontal(ra: number, dec: number, latitude: number, lst: number): Horizontal {
  const h = lst - ra;
  const sinAlt = sin(dec) * sin(latitude) + cos(dec) * cos(latitude) * cos(h);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) / RAD;
  const y = -cos(dec) * sin(h);
  const x = sin(dec) * cos(latitude) - cos(dec) * sin(latitude) * cos(h);
  return { alt, az: norm(atan2(y, x)) };
}

/** Unit vector pointing at a spot in the sky: x east, y north, z up. */
export function skyVector({ alt, az }: Horizontal): [number, number, number] {
  return [cos(alt) * sin(az), cos(alt) * cos(az), sin(alt)];
}

// ---------- Sun, Moon and planets ----------

export type BodyId = 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune';

interface Elements {
  N: number;
  i: number;
  w: number;
  a: number;
  e: number;
  M: number;
}

const ELEMENTS: Record<Exclude<BodyId, 'sun' | 'moon'>, (d: number) => Elements> = {
  mercury: (d) => ({ N: 48.3313 + 3.24587e-5 * d, i: 7.0047 + 5.0e-8 * d, w: 29.1241 + 1.01444e-5 * d, a: 0.387098, e: 0.205635 + 5.59e-10 * d, M: 168.6562 + 4.0923344368 * d }),
  venus: (d) => ({ N: 76.6799 + 2.4659e-5 * d, i: 3.3946 + 2.75e-8 * d, w: 54.891 + 1.38374e-5 * d, a: 0.72333, e: 0.006773 - 1.302e-9 * d, M: 48.0052 + 1.6021302244 * d }),
  mars: (d) => ({ N: 49.5574 + 2.11081e-5 * d, i: 1.8497 - 1.78e-8 * d, w: 286.5016 + 2.92961e-5 * d, a: 1.523688, e: 0.093405 + 2.516e-9 * d, M: 18.6021 + 0.5240207766 * d }),
  jupiter: (d) => ({ N: 100.4542 + 2.76854e-5 * d, i: 1.303 - 1.557e-7 * d, w: 273.8777 + 1.64505e-5 * d, a: 5.20256, e: 0.048498 + 4.469e-9 * d, M: 19.895 + 0.0830853001 * d }),
  saturn: (d) => ({ N: 113.6634 + 2.3898e-5 * d, i: 2.4886 - 1.081e-7 * d, w: 339.3939 + 2.97661e-5 * d, a: 9.55475, e: 0.055546 - 9.499e-9 * d, M: 316.967 + 0.0334442282 * d }),
  uranus: (d) => ({ N: 74.0005 + 1.3978e-5 * d, i: 0.7733 + 1.9e-8 * d, w: 96.6612 + 3.0565e-5 * d, a: 19.18171 - 1.55e-8 * d, e: 0.047318 + 7.45e-9 * d, M: 142.5905 + 0.011725806 * d }),
  neptune: (d) => ({ N: 131.7806 + 3.0173e-5 * d, i: 1.77 - 2.55e-7 * d, w: 272.8461 - 6.027e-6 * d, a: 30.05826 + 3.313e-8 * d, e: 0.008606 + 2.15e-9 * d, M: 260.2471 + 0.005995147 * d }),
};

/** Position in the orbit's own ecliptic frame: x, y, z in the orbit's distance units. */
function orbitPosition({ N, i, w, a, e, M }: Elements): [number, number, number] {
  let E = M + (e / RAD) * sin(M) * (1 + e * cos(M));
  for (let k = 0; k < 8; k++) E = E - (E - (e / RAD) * sin(E) - M) / (1 - e * cos(E));
  const xv = a * (cos(E) - e);
  const yv = a * Math.sqrt(1 - e * e) * sin(E);
  const v = atan2(yv, xv);
  const r = Math.hypot(xv, yv);
  return [
    r * (cos(N) * cos(v + w) - sin(N) * sin(v + w) * cos(i)),
    r * (sin(N) * cos(v + w) + cos(N) * sin(v + w) * cos(i)),
    r * sin(v + w) * sin(i),
  ];
}

export interface Equatorial {
  ra: number;
  dec: number;
  /** Distance: AU, or Earth radii for the Moon. */
  dist: number;
}

function eclipticToEquatorial([x, y, z]: [number, number, number], d: number): Equatorial {
  const ecl = 23.4393 - 3.563e-7 * d;
  const ye = y * cos(ecl) - z * sin(ecl);
  const ze = y * sin(ecl) + z * cos(ecl);
  return { ra: norm(atan2(ye, x)), dec: atan2(ze, Math.hypot(x, ye)), dist: Math.hypot(x, y, z) };
}

/** Geocentric right ascension and declination of the Sun, Moon or a planet. */
export function bodyPosition(id: BodyId, date: Date): Equatorial {
  const d = julianDay(date) - 2451543.5;
  const sunW = 282.9404 + 4.70935e-5 * d;
  const sunM = 356.047 + 0.9856002585 * d;
  const sun = orbitPosition({ N: 0, i: 0, w: sunW, a: 1, e: 0.016709 - 1.151e-9 * d, M: sunM });
  if (id === 'sun') return eclipticToEquatorial(sun, d);
  if (id === 'moon') {
    const el = {
      N: 125.1228 - 0.0529538083 * d,
      i: 5.1454,
      w: 318.0634 + 0.1643573223 * d,
      a: 60.2666,
      e: 0.0549,
      M: 115.3654 + 13.0649929509 * d,
    };
    const [x, y, z] = orbitPosition(el);
    let lon = atan2(y, x);
    let lat = atan2(z, Math.hypot(x, y));
    const r = Math.hypot(x, y, z);
    const Ms = sunM;
    const Mm = el.M;
    const D = Mm + el.w + el.N - (Ms + sunW);
    const F = Mm + el.w;
    lon +=
      -1.274 * sin(Mm - 2 * D) + 0.658 * sin(2 * D) - 0.186 * sin(Ms) - 0.059 * sin(2 * Mm - 2 * D) - 0.057 * sin(Mm - 2 * D + Ms) +
      0.053 * sin(Mm + 2 * D) + 0.046 * sin(2 * D - Ms) + 0.041 * sin(Mm - Ms) - 0.035 * sin(D) - 0.031 * sin(Mm + Ms) -
      0.015 * sin(2 * F - 2 * D) + 0.011 * sin(Mm - 4 * D);
    lat += -0.173 * sin(F - 2 * D) - 0.055 * sin(Mm - F - 2 * D) - 0.046 * sin(Mm + F - 2 * D) + 0.033 * sin(F + 2 * D) + 0.017 * sin(2 * Mm + F);
    return eclipticToEquatorial([r * cos(lat) * cos(lon), r * cos(lat) * sin(lon), r * sin(lat)], d);
  }
  const [xh, yh, zh] = orbitPosition(ELEMENTS[id](d));
  return eclipticToEquatorial([xh + sun[0], yh + sun[1], zh], d);
}

/** Where a body appears from a spot on Earth, allowing for the Moon being close enough to shift. */
export function bodyHorizontal(id: BodyId, date: Date, latitude: number, longitude: number): Horizontal {
  const p = bodyPosition(id, date);
  const h = toHorizontal(p.ra, p.dec, latitude, localSiderealTime(date, longitude));
  // Seen from Earth's surface instead of its center, the Moon sits up to 1° lower.
  if (id === 'moon') h.alt -= (Math.asin(1 / p.dist) / RAD) * cos(h.alt);
  return h;
}

// ---------- Pointing the phone ----------

export type Vec3 = [number, number, number];

export interface View {
  /** Where the middle of the screen points. */
  forward: Vec3;
  /** Toward the top and right of the screen. */
  up: Vec3;
  right: Vec3;
}

/**
 * Turns the phone's orientation (DeviceOrientationEvent, with alpha measured from north) into the
 * direction the back camera looks. `screenAngle` is screen.orientation.angle, for landscape.
 */
export function viewFromDevice(alpha: number, beta: number, gamma: number, screenAngle = 0): View {
  const [ca, sa, cb, sb, cg, sg] = [cos(alpha), sin(alpha), cos(beta), sin(beta), cos(gamma), sin(gamma)];
  // R = Rz(alpha) · Rx(beta) · Ry(gamma), the W3C device-to-Earth rotation.
  const R = [
    [ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg],
    [sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg],
    [-cb * sg, sb, cb * cg],
  ];
  const apply = (v: Vec3): Vec3 => [
    R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2],
    R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2],
    R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2],
  ];
  const c = cos(screenAngle);
  const s = sin(screenAngle);
  return { forward: apply([0, 0, -1]), up: apply([s, c, 0]), right: apply([c, -s, 0]) };
}

/** A view looking at a compass bearing and altitude, with the horizon level. */
export function viewFromAngles(az: number, alt: number): View {
  const forward: Vec3 = [cos(alt) * sin(az), cos(alt) * cos(az), sin(alt)];
  const right: Vec3 = [cos(az), -sin(az), 0];
  return { forward, right, up: cross(right, forward) };
}

/** Spins a view around the vertical, to correct a compass that's off. */
export function turnView(v: View, degrees: number): View {
  const c = cos(degrees);
  const s = sin(degrees);
  const t = ([x, y, z]: Vec3): Vec3 => [x * c + y * s, -x * s + y * c, z];
  return { forward: t(v.forward), up: t(v.up), right: t(v.right) };
}

/** Compass bearing and altitude of the middle of a view. */
export function viewAngles(v: View): Horizontal {
  const [x, y, z] = v.forward;
  return { alt: Math.asin(Math.max(-1, Math.min(1, z))) / RAD, az: norm(atan2(x, y)) };
}

/** Eases a view toward a new one, to steady a jittery compass. */
export function blendView(from: View, to: View, k: number): View {
  const mix = (a: Vec3, b: Vec3) => unit([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
  const forward = mix(from.forward, to.forward);
  const up0 = mix(from.up, to.up);
  // Keep the axes square to each other.
  const right = unit(cross(forward, up0));
  return { forward, right, up: cross(right, forward) };
}

/**
 * Screen position of a sky direction, or null when it's behind the viewer. `focal` is in pixels:
 * (height / 2) / tan(vertical field of view / 2).
 */
export function project(v: View, s: Vec3, cx: number, cy: number, focal: number): [number, number] | null {
  const z = dot(s, v.forward);
  if (z <= 0.01) return null;
  return [cx + (focal * dot(s, v.right)) / z, cy - (focal * dot(s, v.up)) / z];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(v: Vec3): Vec3 {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
}

// ---------- Rising and setting ----------

export interface RiseSet {
  /** Next time it comes up over the horizon, within the window. */
  rise: Date | null;
  /** Next time it goes down. */
  set: Date | null;
  /** When it neither rises nor sets in the window: up all the time, or never up. */
  always: 'up' | 'down' | null;
}

/**
 * Finds the next rising and setting within `hours` of `start`. `altAt` gives the altitude at a time;
 * `h0` is the altitude that counts as the horizon (−0.833° for the Sun's top edge with refraction).
 */
export function riseSet(altAt: (d: Date) => number, start: Date, h0 = 0, hours = 24): RiseSet {
  const STEP = 10 * 60_000;
  const t0 = start.getTime();
  let prevT = t0;
  let prev = altAt(start) - h0;
  let rise: Date | null = null;
  let set: Date | null = null;
  for (let t = t0 + STEP; t <= t0 + hours * 3_600_000 && !(rise && set); t += STEP) {
    const cur = altAt(new Date(t)) - h0;
    if ((prev < 0 && cur >= 0 && !rise) || (prev >= 0 && cur < 0 && !set)) {
      let lo = prevT;
      let hi = t;
      for (let k = 0; k < 14; k++) {
        const mid = (lo + hi) / 2;
        const m = altAt(new Date(mid)) - h0;
        if (m >= 0 === prev >= 0) lo = mid;
        else hi = mid;
      }
      if (prev < 0) rise = new Date(hi);
      else set = new Date(hi);
    }
    prev = cur;
    prevT = t;
  }
  const always = !rise && !set ? (altAt(start) >= h0 ? 'up' : 'down') : null;
  return { rise, set, always };
}
