import { describe, expect, it } from 'vitest';
import { PRACTICE_SETS, questionsFor } from '@/data/uaPractice';
import { buildExam, examPoolSize, gradeExam } from '../practiceExam';

const ay101 = PRACTICE_SETS.filter((s) => s.course === 'AY 101');
const chosen = ay101.slice(0, 3);

describe('buildExam', () => {
  it('has the length asked for, no repeats, and only the chosen modules', () => {
    const exam = buildExam(chosen, 10);
    expect(exam).toHaveLength(10);
    expect(new Set(exam.map((q) => q.question.id)).size).toBe(10);
    for (const q of exam) expect(questionsFor(chosen.find((s) => s.id === q.setId)!)).toContainEqual(q.question);
  });

  it('shares the questions out evenly between modules', () => {
    const exam = buildExam(chosen, 9);
    for (const s of chosen) expect(exam.filter((q) => q.setId === s.id)).toHaveLength(3);
  });

  it('covers different topics before asking a second question on one', () => {
    const [set] = chosen;
    const readings = new Set(questionsFor(set).map((q) => q.reading)).size;
    const exam = buildExam([set], readings);
    expect(new Set(exam.map((q) => q.question.reading)).size).toBe(readings);
  });

  it('stops at every question there is, counting shared ones once', () => {
    const all = [...PRACTICE_SETS];
    const exam = buildExam(all, 10_000);
    expect(exam).toHaveLength(examPoolSize(all));
    expect(new Set(exam.map((q) => q.question.id)).size).toBe(exam.length);
  });
});

describe('gradeExam', () => {
  const exam = buildExam(chosen, 9);

  it('scores by module and lists what was missed', () => {
    const [wrong, blank] = exam;
    const picks = Object.fromEntries(exam.map((q) => [q.question.id, 0]));
    picks[wrong.question.id] = 2;
    delete picks[blank.question.id];
    const r = gradeExam(exam, chosen, picks);
    expect([r.right, r.total, r.blank]).toEqual([7, 9, 1]);
    expect(r.modules.reduce((n, m) => n + m.right, 0)).toBe(7);
    expect(r.modules.reduce((n, m) => n + m.total, 0)).toBe(9);
    expect(r.missed).toEqual([
      { question: wrong.question, picked: 2 },
      { question: blank.question, picked: null },
    ]);
    expect(r.topics).toEqual([...new Set([wrong.question.reading, blank.question.reading])]);
  });

  it('saves answered questions only, so a blank never counts as a wrong answer', () => {
    const r = gradeExam(exam, chosen, { [exam[0].question.id]: 0, [exam[1].question.id]: 3 });
    expect(r.answers).toEqual([
      { id: exam[0].question.id, right: true },
      { id: exam[1].question.id, right: false },
    ]);
  });
});
