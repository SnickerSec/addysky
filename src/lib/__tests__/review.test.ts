import { describe, expect, it } from 'vitest';
import { dailySkyQuestions, generateProceduralQuestions, optionOrder, pickReviewQuestion } from '../review';

describe('review bank & procedural question generator', () => {
  it('generates valid deterministic procedural questions with 4 unique options', () => {
    const a = generateProceduralQuestions('2026-12-16');
    const b = generateProceduralQuestions('2026-12-16');
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThanOrEqual(4);
    for (const q of a) {
      expect(q.options.length).toBe(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.correct).toBeGreaterThanOrEqual(0);
      expect(q.correct).toBeLessThan(q.options.length);
    }
  });

  it('picks 3 stable Daily Sky questions per day and prioritises missed concepts', () => {
    const q1 = dailySkyQuestions('2026-12-16', ['3.1'], ['1.1']);
    const q2 = dailySkyQuestions('2026-12-16', ['3.1'], ['1.1']);
    expect(q1.map((q) => q.id)).toEqual(q2.map((q) => q.id));
    expect(q1.length).toBe(3);
    expect(q1.some((q) => q.nodeId === '3.1')).toBe(true);
  });

  it('respects exclusions in pickReviewQuestion and produces valid option permutations', () => {
    const picked = pickReviewQuestion(['2.1'], [], ['r-2.1-a']);
    expect(picked.id).not.toBe('r-2.1-a');
    const perm = optionOrder('test-q', 4, 'salt');
    expect(perm.sort()).toEqual([0, 1, 2, 3]);
  });
});
