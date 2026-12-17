import { describe, expect, it } from 'vitest';
import { UA_COURSES, courseTopics } from '../uaCourse';
import { CURRICULUM } from '../curriculum';
import { UNITS, searchTopics } from '../units';

const allReadings = UNITS.flatMap((u) => u.topics).map((t) => t.reading);

describe('UA course guide', () => {
  it('every reading it lists is a topic on the Study page', () => {
    for (const c of UA_COURSES) for (const m of c.modules) for (const r of m.readings) expect(allReadings).toContain(r);
  });
  it('no module repeats a topic', () => {
    for (const c of UA_COURSES) for (const m of c.modules) expect(new Set(m.readings).size).toBe(m.readings.length);
  });
  it('AY 101 covers every Study topic and every interactive case', () => {
    const covered = new Set(UA_COURSES[0].modules.flatMap((m) => m.readings));
    for (const r of allReadings) expect(covered).toContain(r);
    const nodes = new Set(UA_COURSES[0].modules.flatMap(courseTopics).map((t) => t.nodeId));
    for (const n of CURRICULUM) expect(nodes).toContain(n.id);
  });
  it('Study topics have unique readings, so the guide can find each one', () => {
    expect(new Set(allReadings).size).toBe(allReadings.length);
  });
  it('new topics are searchable', () => {
    expect(searchTopics('quasars')[0].topic.title).toBe('Quasars');
    expect(searchTopics('pulsar')[0].topic.title).toBe('Neutron stars and pulsars');
    expect(searchTopics('galileo')[0].topic.title).toBe('Copernicus and Galileo');
  });
});

describe('AY 102 labs', () => {
  it('lists all twelve lab subjects from the course page', () => {
    expect(UA_COURSES[1].modules).toHaveLength(12);
  });
  it('Olbers’ paradox is searchable', () => {
    expect(searchTopics('olbers')[0].topic.title).toBe('Why is the sky dark at night?');
  });
});

describe('AY 101 course questions', () => {
  it('has all eleven, each answered by a topic in the course', () => {
    const qs = UA_COURSES[0].questions!;
    expect(qs).toHaveLength(11);
    const covered = new Set(UA_COURSES[0].modules.flatMap((m) => m.readings));
    for (const q of qs) expect(covered).toContain(q.reading);
  });
});

describe('AY 102 lab schedule', () => {
  it('marks the three quizzes, with the last one on the make-up lab', () => {
    const labs = UA_COURSES[1].modules;
    const quizLabs = labs.flatMap((m, i) => (m.note?.startsWith('Quiz') ? [i + 1] : []));
    expect(quizLabs).toEqual([4, 8, 12]);
    expect(labs[11].title).toBe('The orbital motion of planets');
  });
});

describe('UA practice questions', () => {
  it('every Study topic has at least two questions', async () => {
    const { PRACTICE } = await import('../uaPractice');
    for (const r of allReadings) expect(PRACTICE.filter((q) => q.reading === r).length, r).toBeGreaterThanOrEqual(2);
  });
  it('questions are well formed', async () => {
    const { PRACTICE } = await import('../uaPractice');
    expect(new Set(PRACTICE.map((q) => q.id)).size).toBe(PRACTICE.length);
    for (const q of PRACTICE) {
      expect(allReadings, q.id).toContain(q.reading);
      expect(new Set(q.options).size, q.id).toBe(4);
      expect(q.prompt.length && q.explanation.length, q.id).toBeTruthy();
    }
  });
  it('every set has enough questions, and the lab quizzes cover their labs', async () => {
    const { PRACTICE_SETS, questionsFor } = await import('../uaPractice');
    expect(PRACTICE_SETS.filter((s) => s.course === 'AY 101')).toHaveLength(UA_COURSES[0].modules.length);
    for (const s of PRACTICE_SETS) expect(questionsFor(s).length, s.id).toBeGreaterThanOrEqual(s.course === 'AY 102' ? 12 : 4);
  });
});

describe('practice progress', () => {
  it('counts the latest answers and lists what is left to do', async () => {
    const { PRACTICE_SETS, questionsFor, setProgress } = await import('../uaPractice');
    const set = PRACTICE_SETS[0];
    const [a, b, ...rest] = questionsFor(set);
    const p = setProgress(set, { [a.id]: { right: true, at: 10 }, [b.id]: { right: false, at: 20 }, other: { right: true, at: 99 } });
    expect(p).toMatchObject({ total: rest.length + 2, answered: 2, right: 1, lastAt: 20 });
    expect(p.toDo.map((q) => q.id)).toEqual([b, ...rest].map((q) => q.id));
  });
});
