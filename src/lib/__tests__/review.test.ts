import { describe, expect, it } from 'vitest';
import { CURRICULUM, REVIEW_BANK } from '@/data/curriculum';
import { dailySkyQuestions, generateProceduralQuestions, optionOrder, pickReviewQuestion } from '../review';

const VALID_NODE_IDS = new Set(CURRICULUM.map((n) => n.id));

describe('review bank & procedural question generator', () => {
  it('doesn’t give written questions’ answers away by their length', () => {
    const lengths = REVIEW_BANK.map((q) => ({
      id: q.id,
      right: q.options[q.correct].length,
      wrong: q.options.filter((_, i) => i !== q.correct).map((o) => o.length),
    }));
    const share = (test: (l: (typeof lengths)[number]) => boolean) => lengths.filter(test).length / lengths.length;
    expect(share((l) => l.right > Math.max(...l.wrong))).toBeLessThan(0.3);
    expect(share((l) => l.right < Math.min(...l.wrong))).toBeLessThan(0.3);
    expect(lengths.filter((l) => l.right > Math.max(...l.wrong) * 1.25 + 3).map((l) => l.id)).toEqual([]);
  });

  it('generates 16 deterministic procedural questions spanning all 9 cases', () => {
    const a = generateProceduralQuestions('2026-12-16');
    const b = generateProceduralQuestions('2026-12-16');
    expect(a).toEqual(b);
    expect(a.length).toBe(16);

    const casePrefixes = new Set(a.map((q) => q.nodeId.split('.')[0]));
    expect(casePrefixes).toEqual(new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9']));

    for (const q of a) {
      expect(VALID_NODE_IDS.has(q.nodeId)).toBe(true);
      expect(q.options.length).toBe(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.correct).toBeGreaterThanOrEqual(0);
      expect(q.correct).toBeLessThan(q.options.length);
      expect(q.explanation.trim().length).toBeGreaterThan(0);
    }
  });

  it('always produces 4 unique options and valid curriculum nodes across 100 seeds', () => {
    const seenIds = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const qs = generateProceduralQuestions(`seed-2026-${i}`);
      expect(qs.length).toBe(16);
      for (const q of qs) {
        seenIds.add(q.id.replace(`seed-2026-${i}-`, ''));
        expect(VALID_NODE_IDS.has(q.nodeId)).toBe(true);
        expect(q.options.length).toBe(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.correct).toBe(0);
      }
    }
    // Across 100 seeds we should see variety across the parameter space
    expect(seenIds.size).toBeGreaterThan(60);
  });

  it('picks 3 stable Daily Sky questions per day and prioritises missed concepts across all cases', () => {
    const q1 = dailySkyQuestions('2026-12-16', ['3.1'], ['1.1']);
    const q2 = dailySkyQuestions('2026-12-16', ['3.1'], ['1.1']);
    expect(q1.map((q) => q.id)).toEqual(q2.map((q) => q.id));
    expect(q1.length).toBe(3);
    expect(q1.some((q) => q.nodeId === '3.1')).toBe(true);

    for (const nodeId of ['4.1', '4.3', '5.1', '5.2', '6.1', '6.2', '7.1', '7.3', '8.1', '8.2', '9.1', '9.2', '9.3']) {
      const missedPick = dailySkyQuestions('2026-12-16', [nodeId], []);
      expect(missedPick.length).toBe(3);
      expect(missedPick.some((q) => q.nodeId === nodeId)).toBe(true);
    }
  });

  it('respects exclusions in pickReviewQuestion and produces valid option permutations', () => {
    const picked = pickReviewQuestion(['2.1'], [], ['r-2.1-a']);
    expect(picked.id).not.toBe('r-2.1-a');
    const perm = optionOrder('test-q', 4, 'salt');
    expect(perm.sort()).toEqual([0, 1, 2, 3]);
  });
});
