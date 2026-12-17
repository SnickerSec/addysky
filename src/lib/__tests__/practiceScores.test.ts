import { describe, expect, it } from 'vitest';
import { hasProgress, mergeSaves, normalizeSave, type ProgressSave } from '@/lib/progressSave';
import { createInitialState, recordPractice, sanitizeLoadedState, sanitizePracticeScores } from '@/lib/retentionStore';
import { PRACTICE_SETS } from '@/data/uaPractice';

const now = new Date(2026, 11, 17, 12);
const save = (state = createInitialState(now)): ProgressSave => ({
  state,
  spire: { career: { runsPlayed: 0, wins: 0, bestFloor: 0 }, activeRun: null },
});

describe('practice scores', () => {
  it('every practice set ID is one the save accepts', () => {
    for (const s of PRACTICE_SETS) expect(Object.keys(sanitizePracticeScores({ [s.id]: { best: 1, total: 2, date: '2026-12-17' } }))).toEqual([s.id]);
  });

  it('drops damaged entries but keeps good ones', () => {
    expect(
      sanitizePracticeScores({
        'ay101-1': { best: 7, total: 8, date: '2026-12-17' },
        'ay101-2': { best: 9, total: 8, date: '2026-12-17' },
        'ay101-3': { best: 1, total: 0, date: '2026-12-17' },
        'ay101-4': { best: 1, total: 2, date: 'yesterday' },
        'Bad Key!': { best: 1, total: 2, date: '2026-12-17' },
      }),
    ).toEqual({ 'ay101-1': { best: 7, total: 8, date: '2026-12-17' } });
    expect(sanitizePracticeScores('nonsense')).toEqual({});
    expect(sanitizeLoadedState({}, now).practiceScores).toEqual({});
  });

  it('keeps only a better score, and counts a run as practice for the day', () => {
    let r = recordPractice(createInitialState(now), 'ay101-1', 5, 8, now);
    expect(r.newBest).toBe(true);
    expect(r.state.practiceScores['ay101-1']).toEqual({ best: 5, total: 8, date: '2026-12-17' });
    expect(r.state.activeDays).toContain('2026-12-17');
    expect(r.state.streakCount).toBe(1);
    r = recordPractice(r.state, 'ay101-1', 4, 8, now);
    expect(r.newBest).toBe(false);
    expect(r.state.practiceScores['ay101-1'].best).toBe(5);
    r = recordPractice(r.state, 'ay101-1', 8, 8, now);
    expect(r.state.practiceScores['ay101-1'].best).toBe(8);
  });

  it('survives the server’s clean-up and counts as progress', () => {
    const state = recordPractice(createInitialState(now), 'ay102-quiz1', 10, 14, now).state;
    const normalized = normalizeSave(JSON.parse(JSON.stringify(save(state))));
    expect(normalized?.state.practiceScores).toEqual({ 'ay102-quiz1': { best: 10, total: 14, date: '2026-12-17' } });
    expect(hasProgress(save({ ...createInitialState(now), practiceScores: { 'ay101-1': { best: 1, total: 8, date: '2026-12-17' } } }))).toBe(true);
  });

  it('merging two devices keeps the better score for each set', () => {
    const a = { ...createInitialState(now), isFirstVisit: false, xp: 50, practiceScores: { 'ay101-1': { best: 6, total: 8, date: '2026-12-16' }, 'ay101-2': { best: 3, total: 8, date: '2026-12-16' } } };
    const b = { ...createInitialState(now), isFirstVisit: false, xp: 10, practiceScores: { 'ay101-2': { best: 8, total: 8, date: '2026-12-17' }, 'ay101-3': { best: 2, total: 6, date: '2026-12-17' } } };
    const merged = mergeSaves(save(a), save(b), now).state.practiceScores;
    expect(merged).toEqual({
      'ay101-1': { best: 6, total: 8, date: '2026-12-16' },
      'ay101-2': { best: 8, total: 8, date: '2026-12-17' },
      'ay101-3': { best: 2, total: 6, date: '2026-12-17' },
    });
  });
});
