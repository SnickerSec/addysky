import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BOOST_COST,
  LEGACY_STORAGE_KEY,
  SHIELD_COST,
  STORAGE_KEY,
  ACTIVITY_DAYS,
  activitySummary,
  calendarWeeks,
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
  recordActivity,
  recordPracticeAnswer,
  reviewDueDay,
  finishPracticeSet,
  sanitizePractice,
  sanitizeReadings,
  recordReadingOpened,
  setReadingRead,
  recordLabDone,
  sanitizeLabs,
  rollover,
  sanitizeLoadedState,
  saveState,
  shiftKey,
} from '../retentionStore';

describe('lab activities', () => {
  it('records a checked round, remembers ever getting it all right, and counts as studying', () => {
    const day = new Date(2026, 5, 1, 12);
    let r = recordLabDone(createInitialState(), 'parallax', true, day);
    expect(r.streakExtended).toBe(true);
    r = recordLabDone(r.state, 'parallax', false, new Date(day.getTime() + 1000));
    expect(r.state.labs.parallax).toEqual({ doneAt: day.getTime() + 1000, allRight: true });
    expect(r.state.activeDays).toEqual(['2026-06-01']);
  });

  it('drops damaged entries when loading', () => {
    expect(sanitizeLabs({ a: { doneAt: 5, allRight: 1 }, b: { allRight: true }, c: 'x' })).toEqual({ a: { doneAt: 5, allRight: false } });
    expect(sanitizeLoadedState({}).labs).toEqual({});
  });
});

describe('readings', () => {
  it('remembers opening a reading without marking it read', () => {
    let s = recordReadingOpened(createInitialState(), '4-2-the-seasons', new Date(1000));
    expect(s.readings['4-2-the-seasons']).toEqual({ openedAt: 1000, read: false, readChangedAt: null });
    s = setReadingRead(s, '4-2-the-seasons', true, new Date(2000));
    s = recordReadingOpened(s, '4-2-the-seasons', new Date(3000));
    // Opening it again later doesn't undo the tick.
    expect(s.readings['4-2-the-seasons']).toEqual({ openedAt: 3000, read: true, readChangedAt: 2000 });
    s = setReadingRead(s, '4-2-the-seasons', false, new Date(4000));
    expect(s.readings['4-2-the-seasons'].read).toBe(false);
    // Reading progress doesn't count toward the streak.
    expect(s.activeDays).toEqual([]);
  });

  it('drops damaged entries when loading', () => {
    expect(
      sanitizeReadings({ a: { openedAt: 5, read: 'yes' }, b: { read: true }, c: 4, d: { readChangedAt: 9, read: true } }),
    ).toEqual({ a: { openedAt: 5, read: false, readChangedAt: null }, d: { openedAt: null, read: true, readChangedAt: 9 } });
    expect(sanitizeLoadedState({}).readings).toEqual({});
  });
});

describe('practice answers', () => {
  it('keeps the latest answer to each question', () => {
    let s = createInitialState();
    s = recordPracticeAnswer(s, 'q1', false, new Date(1000));
    s = recordPracticeAnswer(s, 'q1', true, new Date(2000));
    s = recordPracticeAnswer(s, 'q2', false, new Date(3000));
    expect(s.practice).toEqual({ q1: { right: true, at: 2000 }, q2: { right: false, at: 3000 } });
    // Answering alone doesn't keep the streak; finishing the set does.
    expect(s.activeDays).toEqual([]);
    const done = finishPracticeSet(s, new Date(2026, 5, 1, 12));
    expect(done.streakExtended).toBe(true);
    expect(done.state.activeDays).toEqual(['2026-06-01']);
  });

  it('brings right answers back after growing gaps, up to a limit', () => {
    let s = createInitialState();
    const day = new Date(2026, 0, 1, 21);
    const gaps: number[] = [];
    for (let i = 0; i < 7; i++) {
      s = recordPracticeAnswer(s, 'q', true, day);
      const due = new Date(`${reviewDueDay(s.practice.q)}T08:00:00`);
      gaps.push(Math.round((due.getTime() - new Date(day).setHours(8, 0, 0, 0)) / 86_400_000));
      day.setTime(due.getTime());
    }
    expect(gaps).toEqual([3, 7, 16, 35, 75, 75, 75]);
  });

  it('doesn’t lengthen the gap for repeating a question early, and starts over after a miss', () => {
    const at = (d: number, h = 12) => new Date(2026, 5, d, h);
    let s = recordPracticeAnswer(createInitialState(), 'q', true, at(1));
    s = recordPracticeAnswer(s, 'q', true, at(1, 13));
    expect(reviewDueDay(s.practice.q)).toBe('2026-06-04');
    s = recordPracticeAnswer(s, 'q', true, at(4));
    expect(s.practice.q.step).toBe(2);
    expect(reviewDueDay(s.practice.q)).toBe('2026-06-11');
    s = recordPracticeAnswer(s, 'q', false, at(11));
    expect(reviewDueDay(s.practice.q)).toBe('2026-06-12');
    s = recordPracticeAnswer(s, 'q', true, at(12));
    expect(reviewDueDay(s.practice.q)).toBe('2026-06-15');
  });

  it('keeps review steps through a save, and cleans damaged ones', () => {
    const loaded = sanitizeLoadedState({
      practice: { a: { right: true, at: 5, step: 3 }, b: { right: true, at: 5, step: 99 }, c: { right: true, at: 5, step: 'x' }, d: { right: false, at: 5, step: 4 } },
    } as never);
    expect(loaded.practice).toEqual({ a: { right: true, at: 5, step: 3 }, b: { right: true, at: 5, step: 5 }, c: { right: true, at: 5 }, d: { right: false, at: 5 } });
  });

  it('drops damaged answers when loading', () => {
    expect(sanitizePractice({ a: { right: true, at: 5 }, b: { right: 'yes', at: 5 }, c: { right: false }, d: 3 })).toEqual({
      a: { right: true, at: 5 },
    });
    expect(sanitizePractice([1, 2])).toEqual({});
    expect(sanitizeLoadedState({}).practice).toEqual({});
  });
});

describe('activity history', () => {
  const day = (d: number) => new Date(2026, 5, d, 12, 0, 0);

  it('records each day practised once', () => {
    let s = createInitialState(day(1));
    s = recordActivity(s, day(1)).state;
    s = recordActivity(s, day(1)).state;
    s = recordActivity(s, day(2)).state;
    expect(s.activeDays).toEqual(['2026-06-01', '2026-06-02']);
    expect(activitySummary(s, day(2))).toEqual({ last30: 2, lastYear: 2, activeToday: true });
    expect(activitySummary(s, day(3)).activeToday).toBe(false);
  });

  it('marks the days a Nebula Shield covered', () => {
    const s = { ...createInitialState(day(1)), streakCount: 4, nebulaShields: 2, lastActiveDate: '2026-06-01', activeDays: ['2026-06-01'] };
    const next = rollover(s, day(4));
    expect(next.shieldedDays).toEqual(['2026-06-02', '2026-06-03']);
    expect(next.activeDays).toEqual(['2026-06-01']);
  });

  it('fills in the current streak for saves made before the calendar', () => {
    const old = sanitizeLoadedState({ streakCount: 3, lastActiveDate: '2026-06-10' } as never, day(11));
    expect(old.activeDays).toEqual(['2026-06-08', '2026-06-09', '2026-06-10']);
    // An empty calendar that was saved stays empty.
    expect(sanitizeLoadedState({ streakCount: 3, lastActiveDate: '2026-06-10', activeDays: [] }, day(11)).activeDays).toEqual([]);
  });

  it('cleans damaged history and keeps only recent days', () => {
    const now = day(20);
    const tooOld = shiftKey('2026-06-20', -ACTIVITY_DAYS);
    const s = sanitizeLoadedState({ activeDays: ['2026-06-05', 'nope', 7, '2026-06-03', '2026-06-05', '2026-07-01', tooOld] as never }, now);
    expect(s.activeDays).toEqual(['2026-06-03', '2026-06-05']);
  });

  it('lays out whole weeks from Sunday, ending with this week', () => {
    const days = calendarWeeks(2, new Date(2026, 11, 17, 9)); // a Thursday
    expect(days).toHaveLength(14);
    expect(days[0]).toBe('2026-12-06');
    expect(days[13]).toBe('2026-12-19');
  });
});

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
