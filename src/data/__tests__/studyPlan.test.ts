import { describe, expect, it } from 'vitest';
import { AY101, AY102, courseTopics } from '../uaCourse';
import { questionsFor } from '../uaPractice';
import { courseProgress, modulePracticeSet, nextStep, type StudyState } from '../studyPlan';

const blank = (): StudyState => ({ readings: {}, completedNodeIds: [], practice: {} });
const read = (s: StudyState, slug: string) => ({
  ...s,
  readings: { ...s.readings, [slug]: { openedAt: 1, read: true, readChangedAt: 1 } },
});

describe('study plan', () => {
  it('starts with the first reading of the first module', () => {
    const step = nextStep(AY101, blank());
    expect(step).toMatchObject({ kind: 'read', moduleIndex: 0, topic: courseTopics(AY101.modules[0])[0] });
  });

  it('goes reading, then activity, then the module practice set', () => {
    // Find a module whose first topic has an activity.
    const mi = AY101.modules.findIndex((m) => courseTopics(m)[0]?.nodeId);
    let s = blank();
    for (const m of AY101.modules.slice(0, mi)) {
      for (const t of courseTopics(m)) {
        s = read(s, t.reading);
        if (t.nodeId) s = { ...s, completedNodeIds: [...s.completedNodeIds, t.nodeId] };
      }
      const set = modulePracticeSet(AY101, AY101.modules.indexOf(m))!;
      for (const q of questionsFor(set)) s = { ...s, practice: { ...s.practice, [q.id]: { right: true, at: 1 } } };
    }
    const first = courseTopics(AY101.modules[mi])[0];
    expect(nextStep(AY101, s)).toMatchObject({ kind: 'read', moduleIndex: mi, topic: first });
    s = read(s, first.reading);
    expect(nextStep(AY101, s)).toMatchObject({ kind: 'activity', moduleIndex: mi, topic: first });

    for (const t of courseTopics(AY101.modules[mi])) {
      s = read(s, t.reading);
      if (t.nodeId) s = { ...s, completedNodeIds: [...s.completedNodeIds, t.nodeId] };
    }
    const set = modulePracticeSet(AY101, mi)!;
    const [q1, ...rest] = questionsFor(set);
    s = { ...s, practice: { ...s.practice, [q1.id]: { right: true, at: 1 } } };
    expect(nextStep(AY101, s)).toMatchObject({ kind: 'practice', moduleIndex: mi, set, toGo: rest.length });
  });

  it('is finished when everything is read, done and answered right', () => {
    let s = blank();
    for (const [i, m] of AY102.modules.entries()) {
      for (const t of courseTopics(m)) {
        s = read(s, t.reading);
        if (t.nodeId) s = { ...s, completedNodeIds: [...s.completedNodeIds, t.nodeId] };
      }
      const set = modulePracticeSet(AY102, i);
      if (set) for (const q of questionsFor(set)) s = { ...s, practice: { ...s.practice, [q.id]: { right: true, at: 1 } } };
    }
    expect(nextStep(AY102, s)).toBeNull();
    const p = courseProgress(AY102, s);
    expect(p.readings.done).toBe(p.readings.total);
    expect(p.activities.done).toBe(p.activities.total);
    expect(p.practice.done).toBe(p.practice.total);
  });

  it('counts a reading listed in two modules once', () => {
    const all = AY102.modules.flatMap(courseTopics).map((t) => t.reading);
    expect(courseProgress(AY102, blank()).readings.total).toBe(new Set(all).size);
  });

  it('gives AY 102 practice only on quiz weeks, one set per quiz', () => {
    const sets = AY102.modules.map((_, i) => modulePracticeSet(AY102, i)?.id).filter(Boolean);
    expect(sets).toEqual(['ay102-quiz1', 'ay102-quiz2', 'ay102-quiz3']);
    expect(AY101.modules.every((_, i) => modulePracticeSet(AY101, i))).toBe(true);
  });
});
