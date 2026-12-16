import { describe, expect, it } from 'vitest';
import { CURRICULUM, getNode } from '@/data/curriculum';
import {
  NEW_MOON_EPOCH_MS,
  SYNODIC_MONTH_DAYS,
  activeMeteorShower,
  moonPhaseInfo,
  skySeasonInfo,
  tonightHighlights,
} from '../physics/ephemeris';
import { computeAstronomerRank, computeObservatorySummary } from '../observatory';
import { completeInvestigation, createInitialState } from '../retentionStore';

describe('offline astronomy ephemeris', () => {
  it('computes accurate Moon phases and illumination across a synodic month', () => {
    const dayMs = 86_400_000;
    const newMoon = moonPhaseInfo(new Date(NEW_MOON_EPOCH_MS));
    expect(newMoon.name).toBe('New Moon');
    expect(newMoon.illuminationPct).toBe(0);
    expect(newMoon.daysToNewMoon).toBe(0);

    const firstQuarter = moonPhaseInfo(new Date(NEW_MOON_EPOCH_MS + (SYNODIC_MONTH_DAYS / 4) * dayMs));
    expect(firstQuarter.name).toBe('First Quarter');
    expect(firstQuarter.illuminationPct).toBe(50);
    expect(firstQuarter.isWaxing).toBe(true);

    const fullMoon = moonPhaseInfo(new Date(NEW_MOON_EPOCH_MS + (SYNODIC_MONTH_DAYS / 2) * dayMs));
    expect(fullMoon.name).toBe('Full Moon');
    expect(fullMoon.illuminationPct).toBe(100);
    expect(fullMoon.daysToFullMoon).toBe(0);

    const lastQuarter = moonPhaseInfo(new Date(NEW_MOON_EPOCH_MS + (SYNODIC_MONTH_DAYS * 0.75) * dayMs));
    expect(lastQuarter.name).toBe('Last Quarter');
    expect(lastQuarter.illuminationPct).toBe(50);
    expect(lastQuarter.isWaxing).toBe(false);
  });

  it('determines astronomical seasons, solstice/equinox countdowns, and meteor shower windows', () => {
    const dec16 = new Date(Date.UTC(2026, 11, 16, 21, 0, 0));
    const autumn = skySeasonInfo(dec16);
    expect(autumn.season).toBe('Autumn');
    expect(autumn.nextEvent.name).toBe('December Solstice');
    expect(autumn.nextEvent.daysAway).toBe(5);
    expect(activeMeteorShower(dec16)?.name).toBe('Geminids');

    const aug12 = new Date(Date.UTC(2026, 7, 12, 21, 0, 0));
    expect(skySeasonInfo(aug12).season).toBe('Summer');
    expect(activeMeteorShower(aug12)?.name).toBe('Perseids');

    const mar10 = new Date(Date.UTC(2026, 2, 10, 21, 0, 0));
    expect(skySeasonInfo(mar10).season).toBe('Winter');
    expect(activeMeteorShower(mar10)).toBeNull();
  });

  it('links every seasonal sky highlight to a valid investigation node', () => {
    const sampleDates = [
      new Date(Date.UTC(2026, 0, 15)),
      new Date(Date.UTC(2026, 3, 15)),
      new Date(Date.UTC(2026, 6, 15)),
      new Date(Date.UTC(2026, 9, 15)),
    ];
    for (const d of sampleDates) {
      const list = tonightHighlights(d);
      expect(list).toHaveLength(3);
      for (const h of list) {
        expect(getNode(h.nodeId)).toBeDefined();
      }
    }
  });
});

describe('Observatory stats, mastery, and badges', () => {
  it('computes astronomer ranks, per-case mastery, and earned milestones accurately', () => {
    expect(computeAstronomerRank(0).title).toBe('Stargazer');
    expect(computeAstronomerRank(600).title).toBe('Astrophysicist');
    expect(computeAstronomerRank(2000).nextTitle).toBeNull();

    const fresh = computeObservatorySummary(createInitialState(), { runsPlayed: 0, wins: 0, bestFloor: 0 });
    expect(fresh.totalNodes).toBe(CURRICULUM.length);
    expect(fresh.cases).toHaveLength(8);
    expect(fresh.earnedBadgeCount).toBe(0);

    // Solve and master Case 1 (1.1 & 1.2) across 2 math modes, plus a 4-day streak and 1 Starspire boss kill
    let s = createInitialState();
    s = completeInvestigation(s, '1.1', 40, false, 'intuition').state;
    s = completeInvestigation(s, '1.1', 40, false, 'class').state;
    s = completeInvestigation(s, '1.2', 45, false, 'class').state;
    s = completeInvestigation(s, '1.2', 45, false, 'deep_dive').state;
    s = { ...s, bestStreak: 4, streakCount: 4 };

    const summary = computeObservatorySummary(s, { runsPlayed: 3, wins: 1, bestFloor: 8 });
    expect(summary.solvedCount).toBe(2);
    expect(summary.masteredCount).toBe(2);
    expect(summary.cases[0].complete).toBe(true);
    expect(summary.cases[0].fullyMastered).toBe(true);

    const earnedIds = summary.badges.filter((b) => b.earned).map((b) => b.id);
    expect(earnedIds).toEqual(
      expect.arrayContaining(['first_light', 'dual_lens', 'constellation_keeper', 'steady_observer', 'spire_victor']),
    );
    expect(earnedIds).not.toContain('grand_atlas');
  });
});
