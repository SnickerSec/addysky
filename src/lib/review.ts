import { REVIEW_BANK, type ReviewQuestion } from '@/data/curriculum';
import { hashString, mulberry32 } from './retentionStore';

/** Pick a review question, prioritising missed concepts, then completed ones, then anything. */
export function pickReviewQuestion(missed: string[], completed: string[], exclude: string[] = []): ReviewQuestion {
  const pool = REVIEW_BANK.filter((q) => !exclude.includes(q.id));
  const tiers = [
    pool.filter((q) => missed.includes(q.nodeId)),
    pool.filter((q) => completed.includes(q.nodeId)),
    pool,
  ];
  const chosen = tiers.find((t) => t.length > 0) ?? REVIEW_BANK;
  return chosen[Math.floor(Math.random() * chosen.length)];
}

/**
 * Daily Sky: 3 sky-phenomena questions chosen with simple spaced repetition — missed concepts first,
 * then concepts she has completed, then fresh ones — stable for the whole day.
 */
export function dailySkyQuestions(day: string, missed: string[], completed: string[]): ReviewQuestion[] {
  const rng = mulberry32(hashString('sky:' + day));
  const sky = REVIEW_BANK.filter((q) => q.sky);
  const score = (q: ReviewQuestion) =>
    (missed.includes(q.nodeId) ? 2 : 0) + (completed.includes(q.nodeId) ? 1 : 0) + rng();
  const ranked = [...sky].sort((a, b) => score(b) - score(a));
  const picks: ReviewQuestion[] = [];
  for (const q of ranked) {
    if (picks.length === 3) break;
    if (picks.filter((p) => p.nodeId === q.nodeId).length >= 1 && ranked.length - picks.length > 3) continue;
    picks.push(q);
  }
  // Fill from general bank if needed
  for (const q of REVIEW_BANK) {
    if (picks.length >= 3) break;
    if (!picks.includes(q)) picks.push(q);
  }
  return picks;
}

/** Shuffle options so answers aren't always in the same slot; returns display order of indices. */
export function optionOrder(qid: string, n: number, salt = ''): number[] {
  const rng = mulberry32(hashString(qid + salt));
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}
