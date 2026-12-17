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
