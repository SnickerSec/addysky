import { describe, expect, it } from 'vitest';
import { PRACTICE, PRACTICE_SETS, dailyCourseQuestions, dueQuestions, missedQuestions, nextPracticeSet, questionsFor } from '../uaPractice';

const ay101 = PRACTICE_SETS.filter((s) => s.course === 'AY 101');
const right = (at: number) => ({ right: true, at });
const wrong = (at: number) => ({ right: false, at });

describe('nextPracticeSet', () => {
  it('starts with module 1 on a fresh save', () => {
    expect(nextPracticeSet({})?.set.id).toBe('ay101-1');
    expect(nextPracticeSet({}, 'AY 102')?.set.id).toBe('ay102-quiz1');
  });

  it('picks up an AY 102 quiz when that was practised last', () => {
    // A quiz session answers questions from several modules at once.
    const quiz = questionsFor(PRACTICE_SETS.find((s) => s.id === 'ay102-quiz2')!);
    const byReading = [...new Map(quiz.map((q) => [q.reading, q])).values()].slice(0, 3);
    expect(byReading.length).toBe(3);
    expect(nextPracticeSet(Object.fromEntries(byReading.map((q) => [q.id, right(9)])))?.set.id).toBe('ay102-quiz2');
  });

  it('picks up the most recently practised set that has questions to go', () => {
    const [m3] = questionsFor(ay101[2]);
    const [m5] = questionsFor(ay101[4]);
    const next = nextPracticeSet({ [m3.id]: right(1), [m5.id]: wrong(2) });
    expect(next?.set.id).toBe('ay101-5');
    expect(next?.progress.toDo).toContainEqual(m5);
  });

  it('skips finished sets and moves to the first one not started', () => {
    const answers = Object.fromEntries(questionsFor(ay101[0]).map((q) => [q.id, right(5)]));
    expect(nextPracticeSet(answers)?.set.id).toBe('ay101-2');
  });

  it('is undefined once every set is right', () => {
    const answers = Object.fromEntries(ay101.flatMap(questionsFor).map((q) => [q.id, right(1)]));
    expect(nextPracticeSet(answers)).toBeUndefined();
  });

  it('stays on a module rather than the quiz that shares its questions', () => {
    const [q] = questionsFor(ay101[1]);
    expect(PRACTICE_SETS.find((s) => s.id === 'ay102-quiz1')!.readings).toContain(q.reading);
    expect(nextPracticeSet({ [q.id]: wrong(9) })?.set.id).toBe('ay101-2');
  });

  it('moves on from an older sitting to the set practised today', () => {
    const day = 24 * 60 * 60 * 1000;
    const [old] = questionsFor(ay101[0]);
    const [recent] = questionsFor(ay101[8]);
    expect(nextPracticeSet({ [old.id]: wrong(1), [recent.id]: right(2 * day) })?.set.id).toBe('ay101-9');
  });
});

describe('missedQuestions', () => {
  it('lists wrong latest answers across sets, most recent first', () => {
    const [a, b] = questionsFor(ay101[0]);
    const [c] = questionsFor(ay101[6]);
    expect(missedQuestions({ [a.id]: wrong(1), [b.id]: right(2), [c.id]: wrong(3) }).map((q) => q.id)).toEqual([c.id, a.id]);
  });

  it('ignores answers to questions that no longer exist', () => {
    expect(missedQuestions({ 'ua-99.9-1': wrong(1) })).toEqual([]);
  });
});

describe('spaced review', () => {
  const now = new Date(2026, 5, 20, 9);
  const daysAgo = (d: number) => new Date(2026, 5, 20 - d, 21).getTime();
  const [a, b, c, d] = PRACTICE;

  it('lists right answers whose gap has passed, longest-waiting first', () => {
    const answers = { [a.id]: right(daysAgo(3)), [b.id]: right(daysAgo(9)), [c.id]: right(daysAgo(2)), [d.id]: { ...right(daysAgo(5)), step: 2 } };
    expect(dueQuestions(answers, now).map((q) => q.id)).toEqual([b.id, a.id]);
  });

  it('leaves wrong answers to missedQuestions, but the Daily quiz takes both', () => {
    const answers = { [a.id]: wrong(daysAgo(1)), [b.id]: right(daysAgo(3)), [c.id]: wrong(now.getTime()) };
    expect(dueQuestions(answers, now).map((q) => q.id)).toEqual([b.id]);
    expect(dailyCourseQuestions(answers, now).map((q) => q.id).sort()).toEqual([a.id, b.id].sort());
  });

  it('gives the Daily quiz two at most, and none on a fresh save', () => {
    const answers = Object.fromEntries(PRACTICE.slice(0, 8).map((q) => [q.id, right(daysAgo(30))]));
    expect(dailyCourseQuestions(answers, now)).toHaveLength(2);
    expect(dailyCourseQuestions({}, now)).toEqual([]);
  });
});

describe('answer options', () => {
  const lengths = PRACTICE.map((q) => ({ id: q.id, right: q.options[0].length, wrong: q.options.slice(1).map((o) => o.length) }));

  it('has four different options for every question', () => {
    expect(PRACTICE.filter((q) => new Set(q.options).size !== 4).map((q) => q.id)).toEqual([]);
  });

  it('doesn’t give the right answer away by its length', () => {
    // Guessing among four gets about a quarter right, so neither rule of thumb should do much better.
    const longest = lengths.filter((l) => l.right > Math.max(...l.wrong)).length;
    const shortest = lengths.filter((l) => l.right < Math.min(...l.wrong)).length;
    expect(longest / PRACTICE.length).toBeLessThan(0.3);
    expect(shortest / PRACTICE.length).toBeLessThan(0.3);
  });

  it('has no right answer that is much longer than the others', () => {
    expect(lengths.filter((l) => l.right > Math.max(...l.wrong) * 1.25 + 3).map((l) => l.id)).toEqual([]);
  });
});
