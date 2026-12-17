import { describe, expect, it } from 'vitest';
import {
  CENTER_KPC,
  CLUSTER_VIEW,
  PARALLAX_FIELD,
  closeEnough,
  clusterRound,
  craterField,
  distanceParsecs,
  ellipticalClass,
  galaxyDeck,
  GALAXY_TYPES,
  parallaxRound,
  sunspotDegPerDay,
  sunspotLongitude,
  sunspotRound,
} from '../labActivities';
import { AY102 } from '@/data/uaCourse';
import { isSimulatorType } from '../sandboxUrl';
import { readFileSync } from 'fs';
import path from 'path';

const ROUNDS = Array.from({ length: 40 }, (_, i) => i);

describe('parallax lab', () => {
  it('is the same every time for a round', () => {
    expect(parallaxRound(3)).toEqual(parallaxRound(3));
  });

  it('uses parallaxes the scale can measure, with the shift kept on the photo', () => {
    for (const r of ROUNDS) {
      const { parallax, background } = parallaxRound(r);
      expect(parallax).toBeGreaterThanOrEqual(0.1);
      expect(parallax).toBeLessThanOrEqual(0.5);
      expect(Math.round(parallax * 100) % 5).toBe(0);
      // The scale runs from −1″ to +1″ and the star sits at ±parallax.
      expect(parallax).toBeLessThan(1);
      for (const s of background) expect(Math.abs(s.x)).toBeLessThanOrEqual(PARALLAX_FIELD.width / 2);
    }
  });

  it('turns parallax into distance', () => {
    expect(distanceParsecs(0.25)).toBe(4);
    expect(distanceParsecs(0.1)).toBeCloseTo(10);
  });

  it('checks answers with a tolerance', () => {
    expect(closeEnough(4.1, 4, 0.05)).toBe(true);
    expect(closeEnough(4.5, 4, 0.05)).toBe(false);
    expect(closeEnough(0.21, 0.2, 0, 0.013)).toBe(true);
    expect(closeEnough(0.25, 0.2, 0, 0.013)).toBe(false);
    expect(closeEnough(NaN, 4)).toBe(false);
  });
});

describe('crater lab', () => {
  it('gives the highlands several times the craters of the mare', () => {
    for (const r of ROUNDS) {
      const old = craterField(r, 'highlands').length;
      const young = craterField(r, 'mare').length;
      expect(young).toBeGreaterThanOrEqual(4);
      expect(old / young).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps craters inside the photo and apart, so each can be tapped', () => {
    for (const r of ROUNDS) {
      for (const terrain of ['highlands', 'mare'] as const) {
        const cs = craterField(r, terrain);
        for (const c of cs) {
          expect(c.x - c.r).toBeGreaterThan(0);
          expect(c.y - c.r).toBeGreaterThan(0);
          expect(c.x + c.r).toBeLessThan(100);
          expect(c.y + c.r).toBeLessThan(100);
        }
        for (let i = 0; i < cs.length; i++) {
          for (let j = i + 1; j < cs.length; j++) {
            expect(Math.hypot(cs[i].x - cs[j].x, cs[i].y - cs[j].y)).toBeGreaterThan(cs[i].r + cs[j].r + 4);
          }
        }
      }
    }
  });
});

describe('globular cluster lab', () => {
  it('centers the clusters near the real distance to the galactic center', () => {
    for (const r of ROUNDS) {
      const { clusters, center } = clusterRound(r);
      expect(clusters).toHaveLength(40);
      expect(Math.abs(center.x - CENTER_KPC)).toBeLessThan(2);
      expect(Math.abs(center.y)).toBeLessThan(2);
      for (const c of clusters) {
        expect(c.x).toBeGreaterThan(CLUSTER_VIEW.minX);
        expect(c.x).toBeLessThan(CLUSTER_VIEW.maxX);
        expect(Math.abs(c.y)).toBeLessThan(CLUSTER_VIEW.maxY);
      }
    }
  });
});

describe('sunspot lab', () => {
  it('turns about once in 26 days at the equator, slower farther north or south', () => {
    expect(360 / sunspotDegPerDay(0)).toBeGreaterThan(25.8);
    expect(360 / sunspotDegPerDay(0)).toBeLessThan(26.6);
    expect(360 / sunspotDegPerDay(30)).toBeCloseTo(27.6, 0);
    expect(sunspotDegPerDay(30)).toBeLessThan(sunspotDegPerDay(10));
    expect(sunspotDegPerDay(-20)).toBeCloseTo(sunspotDegPerDay(20));
  });

  it('keeps the spot on the visible disk for every day', () => {
    for (const r of ROUNDS) {
      const s = sunspotRound(r);
      expect(Math.abs(s.latitude)).toBeGreaterThanOrEqual(5);
      expect(Math.abs(s.latitude)).toBeLessThanOrEqual(30);
      for (let d = 0; d <= s.days; d++) {
        const lon = sunspotLongitude(s, d);
        expect(lon).toBeGreaterThanOrEqual(-70);
        expect(lon).toBeLessThanOrEqual(70);
      }
    }
  });
});

describe('galaxy lab', () => {
  it('deals two of each type', () => {
    for (const r of ROUNDS) {
      const deck = galaxyDeck(r);
      expect(deck).toHaveLength(8);
      for (const t of GALAXY_TYPES) expect(deck.filter((g) => g.type === t)).toHaveLength(2);
    }
  });

  it('gives ellipticals E numbers from E0 to E7', () => {
    expect(ellipticalClass(1)).toBe('E0');
    expect(ellipticalClass(0.3)).toBe('E7');
    for (const r of ROUNDS) {
      for (const g of galaxyDeck(r).filter((x) => x.type === 'Elliptical')) {
        expect(ellipticalClass(g.axisRatio)).toMatch(/^E[0-7]$/);
      }
    }
  });
});

describe('AY 102 lab activity links', () => {
  const labsPage = readFileSync(path.join(__dirname, '../../app/course/labs/page.tsx'), 'utf8');

  it('point at a real simulator or lab activity', () => {
    const links = AY102.modules.flatMap((m) => m.activities ?? []);
    expect(links.length).toBeGreaterThanOrEqual(9);
    for (const { href } of links) {
      const sim = href.match(/^\/sandbox\?sim=(\w+)$/)?.[1];
      const lab = href.match(/^\/course\/labs#(\w+)$/)?.[1];
      expect(sim || lab, href).toBeTruthy();
      if (sim) expect(isSimulatorType(sim), href).toBe(true);
      if (lab) expect(labsPage, href).toContain(`id: '${lab}'`);
    }
  });

  it('give every lab at least one activity', () => {
    for (const m of AY102.modules) expect(m.activities?.length, m.title).toBeGreaterThan(0);
  });

  it('give the parallax, crater and cluster labs their activities', () => {
    const byTitle = (t: string) => AY102.modules.find((m) => m.title === t)?.activities?.map((a) => a.href) ?? [];
    expect(byTitle('Parallax')).toContain('/course/labs#parallax');
    expect(byTitle('Lunar surface')).toContain('/course/labs#craters');
    expect(byTitle('Distribution of clusters in the galaxy')).toContain('/course/labs#clusters');
  });
});
