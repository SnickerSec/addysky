import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BOOST_COST,
  LEGACY_STORAGE_KEY,
  SHIELD_COST,
  STORAGE_KEY,
  awardSpireReward,
  buyBoost,
  buyShield,
  claimQuest,
  completeInvestigation,
  createInitialState,
  dateKey,
  exportStateJson,
  finishDailySky,
  importStateJson,
  loadState,
  recordMiss,
  recordSpireCardPlayed,
  repairStreak,
  rollover,
  sanitizeLoadedState,
  saveState,
} from '../retentionStore';

describe('retentionStore rollover, streaks, and progression', () => {
  it('consumes a Nebula Shield to protect a streak when 1 day is missed', () => {
    const day1 = new Date(2026, 5, 1, 12, 0, 0);
    const day3 = new Date(2026, 5, 3, 12, 0, 0);
    const s = {
      ...createInitialState(day1),
      streakCount: 5,
      bestStreak: 5,
      nebulaShields: 1,
      lastActiveDate: dateKey(day1),
    };
    const next = rollover(s, day3);
    expect(next.streakCount).toBe(5);
    expect(next.nebulaShields).toBe(0);
    expect(next.notices.some((n) => n.kind === 'shield_used')).toBe(true);
  });

  it('breaks streak and enables repair when missed days exceed shields', () => {
    const day1 = new Date(2026, 5, 1, 12, 0, 0);
    const day4 = new Date(2026, 5, 4, 12, 0, 0);
    const s = {
      ...createInitialState(day1),
      streakCount: 7,
      bestStreak: 7,
      nebulaShields: 1,
      lastActiveDate: dateKey(day1),
    };
    const broken = rollover(s, day4);
    expect(broken.streakCount).toBe(0);
    expect(broken.nebulaShields).toBe(1); // not wasted
    expect(broken.brokenStreak?.count).toBe(7);

    const repaired = repairStreak(broken);
    expect(repaired.streakCount).toBe(7);
    expect(repaired.brokenStreak).toBeNull();
  });

  it('tracks Intuition and Deep Dive dual-mode mastery with appropriate XP rewards', () => {
    let s = createInitialState();
    const first = completeInvestigation(s, '1.1', 40, false, 'intuition');
    expect(first.summary.firstClear).toBe(true);
    expect(first.summary.firstModeClear).toBe(true);
    expect(first.summary.mastered).toBe(false);
    expect(first.summary.xpGained).toBe(40);
    expect(first.state.completedModes['1.1']).toEqual(['intuition']);

    // Clearing Deep Dive on the same node masters both modes (2x boost is active from first clear!)
    const second = completeInvestigation(first.state, '1.1', 40, false, 'deep_dive');
    expect(second.summary.firstClear).toBe(false);
    expect(second.summary.firstModeClear).toBe(true);
    expect(second.summary.mastered).toBe(true);
    expect(second.summary.xpGained).toBe(Math.round(40 * 0.75) * 2); // 30 * 2x boost
    expect(second.state.completedModes['1.1']).toEqual(['intuition', 'deep_dive']);
  });

  it('handles missed concepts, shop purchases, and Daily Sky rewards', () => {
    let s = createInitialState();
    s = recordMiss(s, '1.1');
    expect(s.missedConcepts).toContain('1.1');

    s = { ...s, gems: SHIELD_COST + BOOST_COST, nebulaShields: 1 };
    const afterShield = buyShield(s)!;
    expect(afterShield.nebulaShields).toBe(2);
    expect(afterShield.gems).toBe(BOOST_COST);

    const afterBoost = buyBoost(afterShield)!;
    expect(afterBoost.gems).toBe(0);
    expect(afterBoost.xpBoostExpiresAt).toBeGreaterThan(Date.now());

    const daily = finishDailySky(afterBoost, 3, [], ['1.1']);
    expect(daily.xpGained).toBe((3 * 5 + 15) * 2); // 2x boost active
    expect(daily.gemsGained).toBe(14);
    expect(daily.state.missedConcepts).not.toContain('1.1');
  });

  it('keeps the Class level through a reload and counts it toward mastery', () => {
    const first = completeInvestigation(createInitialState(), '1.1', 40, false, 'class').state;
    const reloaded = sanitizeLoadedState(JSON.parse(JSON.stringify(first)));
    expect(reloaded.mathMode).toBe('class');
    expect(reloaded.completedModes['1.1']).toEqual(['class']);
    expect(completeInvestigation(reloaded, '1.1', 40, false, 'deep_dive').summary.mastered).toBe(true);
  });

  it('drops league notices and the charges quest from older saves', () => {
    const old = {
      xp: 310,
      charges: 0,
      notices: [{ kind: 'league_result', id: 'x' }],
      dailyQuests: [{ id: 'solve_4_charges', label: '', target: 1, progress: 0, claimed: false, gemReward: 10 }],
    };
    const s = sanitizeLoadedState(old as unknown as Parameters<typeof sanitizeLoadedState>[0]);
    expect(s.xp).toBe(310);
    expect(s.notices).toEqual([]);
    expect(s.dailyQuests.length).toBeGreaterThan(0);
    expect(s.dailyQuests.some((q) => q.id === 'solve_4_charges')).toBe(false);
  });

  it('claims completed quests only once', () => {
    const s = createInitialState();
    const q = s.dailyQuests[0];
    const ready = {
      ...s,
      dailyQuests: s.dailyQuests.map((x, i) => (i === 0 ? { ...x, progress: x.target } : x)),
    };
    const claimed = claimQuest(ready, q.id);
    expect(claimed.gems).toBe(q.gemReward);
    const secondClaim = claimQuest(claimed.state, q.id);
    expect(secondClaim.gems).toBe(0);
  });

  it('exports and imports save backups cleanly and migrates legacy saves', () => {
    const s = completeInvestigation(createInitialState(), '1.1', 40, false, 'intuition').state;
    const raw = exportStateJson(s);
    const res = importStateJson(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.state.completedNodeIds).toEqual(['1.1']);
      expect(res.state.completedModes['1.1']).toEqual(['intuition']);
      expect(res.state.xp).toBe(s.xp);
    }

    // Legacy save without completedModes gets backfilled
    const legacy = sanitizeLoadedState({ completedNodeIds: ['1.1', '2.1'], xp: 85 });
    expect(legacy.completedModes['1.1']).toEqual(['intuition']);
    expect(legacy.completedModes['2.1']).toEqual(['intuition']);

    // Rejects invalid backups
    expect(importStateJson('not json').ok).toBe(false);
    expect(importStateJson('{"hello":"world"}').ok).toBe(false);
  });

  it('tracks Starspire daily quests and round-trips Starspire progress in Field Kit backups', () => {
    const base = {
      ...createInitialState(),
      dailyQuests: [
        { id: 'spire_combats', label: 'Win 2 Starspire sectors', target: 2, progress: 0, claimed: false, gemReward: 15 },
        { id: 'spire_cards', label: 'Play 12 Starspire cards', target: 12, progress: 0, claimed: false, gemReward: 10 },
      ],
    };
    const afterWin = awardSpireReward(base, 25, 4);
    expect(afterWin.state.dailyQuests[0].progress).toBe(1);
    expect(afterWin.state.gems).toBe(base.gems + 4);
    expect(afterWin.state.streakCount).toBe(1);

    const afterCards = recordSpireCardPlayed(afterWin.state, 5);
    expect(afterCards.dailyQuests[1].progress).toBe(5);

    const spirePayload = {
      career: {
        runsPlayed: 4,
        wins: 2,
        bestFloor: 8,
        maxAscensionUnlocked: 2,
        dailyWins: 1,
        lastDailyCompletedDate: '2026-12-16',
        seenCardIds: ['solar_flare', 'lagrange_anchor'],
        seenRelicIds: ['solar_sail'],
      },
      activeRun: null,
    };
    const backup = exportStateJson(afterCards, spirePayload);
    const restored = importStateJson(backup);
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.spire).toEqual(spirePayload);
      expect(restored.state.xp).toBe(afterCards.xp);
    }
  });
});

describe('AstraCase → AddySky rebrand compatibility', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads progress saved under the old key, then prefers the new key', () => {
    const store = new Map([[LEGACY_STORAGE_KEY, JSON.stringify({ ...createInitialState(), xp: 120 })]]);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
      },
    });
    const loaded = loadState();
    expect(loaded.xp).toBe(120);

    saveState({ ...loaded, xp: 150 });
    expect(store.has(STORAGE_KEY)).toBe(true);
    expect(loadState().xp).toBe(150);
  });

  it('imports backups exported before the rebrand', () => {
    const raw = JSON.stringify({ app: 'AstraCase', version: 1, state: { ...createInitialState(), xp: 120 } });
    const res = importStateJson(raw);
    expect(res.ok && res.state.xp).toBe(120);
  });
});
