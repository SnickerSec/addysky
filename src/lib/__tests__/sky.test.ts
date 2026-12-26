import { describe, expect, it } from 'vitest';
import {
  bodyPosition,
  dot,
  julianDay,
  localSiderealTime,
  precession,
  project,
  riseSet,
  bodyHorizontal,
  skyVector,
  toHorizontal,
  turnView,
  viewAngles,
  viewFromAngles,
  viewFromDevice,
  type Vec3,
} from '../sky';
import { CONSTELLATIONS, STARS, STAR_CONSTELLATIONS, STAR_LABELS } from '@/data/skyCatalog';

const near = (a: number, b: number, tol: number) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(tol);
const angleNear = (a: number, b: number, tol: number) => near(Math.abs((((a - b) % 360) + 540) % 360 - 180), 0, tol);

describe('time and coordinates', () => {
  it('matches the J2000 epoch', () => {
    expect(julianDay(new Date(Date.UTC(2000, 0, 1, 12)))).toBeCloseTo(2451545.0, 6);
    angleNear(localSiderealTime(new Date(Date.UTC(2000, 0, 1, 12)), 0), 280.46, 0.01);
  });

  it('turns right ascension and declination into altitude and azimuth (Meeus example 13.b)', () => {
    // Venus from the US Naval Observatory, 1987 April 10, 19:21 UT.
    const date = new Date(Date.UTC(1987, 3, 10, 19, 21, 0));
    const h = toHorizontal(347.3193, -6.719892, 38.9213889, localSiderealTime(date, -77.0655556));
    near(h.alt, 15.1249, 0.02);
    // Meeus measures azimuth from the south: 68.0337° west of south is 248.03° from north.
    angleNear(h.az, 248.0337, 0.02);
  });
});

describe('precession', () => {
  it('leaves J2000 positions alone at J2000', () => {
    const [ra, dec] = precession(new Date(Date.UTC(2000, 0, 1, 12)))(68.98, 16.509);
    near(ra, 68.98, 1e-9);
    near(dec, 16.509, 1e-9);
  });

  it('matches Meeus (example 21.b, Theta Persei in 2028)', () => {
    const [ra, dec] = precession(new Date(Date.UTC(2028, 10, 13, 4, 33, 36)))(41.054063, 49.22775);
    near(ra, 41.547214, 0.0001);
    near(dec, 49.348483, 0.0001);
  });

  it('matches JPL Horizons, which gives both J2000 and current coordinates', () => {
    const cases = [
      [Date.UTC(2026, 11, 26), 60.052976, 20.441284, 60.455272, 20.518974],
      [Date.UTC(2036, 11, 25), 109.173651, 22.714656, 109.730438, 22.644162],
    ];
    for (const [time, ra0, dec0, ra1, dec1] of cases) {
      const [ra, dec] = precession(new Date(time))(ra0, dec0);
      // What's left is nutation and aberration, about 0.01°.
      angleNear(ra, ra1, 0.015);
      near(dec, dec1, 0.015);
    }
  });
});

describe('Sun, Moon and planets', () => {
  it('puts the Sun where it was at J2000', () => {
    const p = bodyPosition('sun', new Date(Date.UTC(2000, 0, 1, 12)));
    angleNear(p.ra, 281.29, 0.05);
    near(p.dec, -23.03, 0.05);
  });

  it('puts the Moon where Meeus does (example 47.a, 1992 April 12)', () => {
    const p = bodyPosition('moon', new Date(Date.UTC(1992, 3, 12, 0, 0, 0)));
    angleNear(p.ra, 134.688, 0.2);
    near(p.dec, 13.768, 0.2);
  });

  it('puts Venus where Meeus does (example 33.a, 1992 December 20)', () => {
    const p = bodyPosition('venus', new Date(Date.UTC(1992, 11, 20, 0, 0, 0)));
    angleNear(p.ra, 316.1729, 0.1);
    near(p.dec, -18.8880, 0.1);
  });

  it('puts Uranus and Neptune where JPL Horizons does', () => {
    const cases = [
      ['uranus', Date.UTC(2026, 11, 26), 60.45527, 20.51897],
      ['uranus', Date.UTC(2036, 11, 25), 109.73044, 22.64416],
      ['neptune', Date.UTC(2026, 11, 26), 2.07477, -0.60655],
      ['neptune', Date.UTC(2036, 11, 25), 22.94301, 7.74569],
    ] as const;
    for (const [id, time, ra, dec] of cases) {
      const p = bodyPosition(id, new Date(time));
      angleNear(p.ra, ra, 0.1);
      near(p.dec, dec, 0.1);
    }
  });

  it('keeps the planets near the ecliptic', () => {
    const date = new Date(Date.UTC(2026, 11, 17, 3));
    for (const id of ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] as const) {
      const p = bodyPosition(id, date);
      // Ecliptic latitude from RA/Dec.
      const r = Math.PI / 180;
      const ecl = 23.4393 * r;
      const sinB = Math.sin(p.dec * r) * Math.cos(ecl) - Math.cos(p.dec * r) * Math.sin(ecl) * Math.sin(p.ra * r);
      expect(Math.abs(Math.asin(sinB) / r), id).toBeLessThan(8);
    }
  });
});

describe('rising and setting', () => {
  it('finds sunrise and sunset in London on the 2000 summer solstice', () => {
    // Published times: sunrise 03:43 UT, sunset 20:21 UT.
    const r = riseSet((d) => bodyHorizontal('sun', d, 51.4769, 0).alt, new Date(Date.UTC(2000, 5, 21, 0)), -0.833);
    const minutes = (d: Date | null) => (d ? d.getUTCHours() * 60 + d.getUTCMinutes() : NaN);
    near(minutes(r.rise), 3 * 60 + 43, 3);
    near(minutes(r.set), 20 * 60 + 21, 3);
    expect(r.always).toBeNull();
  });

  it('knows stars that never set or never rise', () => {
    const date = new Date(Date.UTC(2026, 11, 17));
    const polaris = (d: Date) => toHorizontal(37.95, 89.26, 33.2, localSiderealTime(d, -87.57)).alt;
    expect(riseSet(polaris, date).always).toBe('up');
    const southPole = (d: Date) => toHorizontal(0, -85, 33.2, localSiderealTime(d, -87.57)).alt;
    expect(riseSet(southPole, date).always).toBe('down');
  });
});

describe('pointing the phone', () => {
  const close = (a: Vec3, b: Vec3) => a.forEach((v, i) => near(v, b[i], 1e-9));

  it('looks north at the horizon when held upright facing north', () => {
    const v = viewFromDevice(0, 90, 0);
    close(v.forward, [0, 1, 0]);
    close(v.up, [0, 0, 1]);
    close(v.right, [1, 0, 0]);
  });

  it('looks east when turned to face east, and straight up when lying flat', () => {
    // alpha counts counterclockwise, so facing east is alpha = 270.
    close(viewFromDevice(270, 90, 0).forward, [1, 0, 0]);
    close(viewFromDevice(0, 0, 0).forward, [0, 0, -1]);
  });

  it('handles landscape screens', () => {
    const v = viewFromDevice(0, 90, 0, 90);
    close(v.forward, [0, 1, 0]);
    // Turned on its side, the screen's top is the phone's right edge, so up stays level and right points down or up.
    near(v.up[2], 0, 1e-9);
    near(Math.abs(v.right[2]), 1, 1e-9);
  });

  it('builds a level view from angles and projects the middle to the center', () => {
    const v = viewFromAngles(135, 30);
    const a = viewAngles(v);
    near(a.az, 135, 1e-9);
    near(a.alt, 30, 1e-9);
    near(v.up[2] > 0 ? 1 : 0, 1, 0);
    const p = project(v, skyVector({ alt: 30, az: 135 }), 200, 300, 500)!;
    near(p[0], 200, 1e-6);
    near(p[1], 300, 1e-6);
    // Something higher appears higher on the screen; something to the right, further right.
    expect(project(v, skyVector({ alt: 35, az: 135 }), 200, 300, 500)![1]).toBeLessThan(300);
    expect(project(v, skyVector({ alt: 30, az: 140 }), 200, 300, 500)![0]).toBeGreaterThan(200);
    expect(project(v, skyVector({ alt: -30, az: 315 }), 200, 300, 500)).toBeNull();
  });

  it('turns a view around the vertical', () => {
    const v = turnView(viewFromAngles(0, 10), 90);
    angleNear(viewAngles(v).az, 90, 1e-9);
    near(dot(v.up, v.forward), 0, 1e-9);
  });
});

describe('star catalog', () => {
  it('has the bright stars, brightest first, with sensible numbers', () => {
    expect(STARS.length % 4).toBe(0);
    const n = STARS.length / 4;
    expect(n).toBeGreaterThan(1500);
    for (let i = 0; i < n; i++) {
      const [ra, dec, mag] = STARS.slice(i * 4, i * 4 + 3);
      expect(ra).toBeGreaterThanOrEqual(0);
      expect(ra).toBeLessThan(360);
      expect(Math.abs(dec)).toBeLessThanOrEqual(90);
      if (i > 0) expect(mag).toBeGreaterThanOrEqual(STARS[(i - 1) * 4 + 2]);
    }
    expect(STAR_CONSTELLATIONS).toHaveLength(n);
    const ids = new Set(CONSTELLATIONS.map((c) => c.id));
    expect(STAR_CONSTELLATIONS.filter((c) => c && !ids.has(c))).toEqual([]);
    const sirius = STAR_LABELS.find(([, name]) => name === 'Sirius')!;
    expect(STAR_CONSTELLATIONS[sirius[0]]).toBe('CMa');
    angleNear(STARS[sirius[0] * 4], 101.29, 0.05);
    near(STARS[sirius[0] * 4 + 1], -16.72, 0.05);
  });

  it('has all 88 constellations, plus the Serpens split', () => {
    expect(CONSTELLATIONS.length).toBeGreaterThanOrEqual(88);
    expect(CONSTELLATIONS.find((c) => c.id === 'Ori')?.name).toBe('Orion');
    const uma = CONSTELLATIONS.find((c) => c.id === 'UMa')!;
    expect([uma.name, uma.en]).toEqual(['Ursa Major', 'Great Bear']);
    for (const c of CONSTELLATIONS) expect(c.name + c.en).not.toMatch(/[\u2005\u2009]/);
    for (const c of CONSTELLATIONS) for (const l of c.lines) expect(l.length % 2).toBe(0);
  });
});
