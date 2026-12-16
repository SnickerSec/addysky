import { describe, expect, it } from 'vitest';
import { spectralClass, wienPeakNm } from '@/lib/physics/blackbody';
import { circularVelocityKms, escapeVelocityKms } from '@/lib/physics/orbital';
import { transitGeometry } from '@/lib/physics/transit';
import { CLASS_CONTENT } from '../classLevel';
import { CURRICULUM } from '../curriculum';
import { UNITS, searchTopics } from '../units';

const target = (id: string) => CLASS_CONTENT[id].question.numericTarget!;
const within = (got: number, truth: number, percent: number) => expect((Math.abs(got - truth) / truth) * 100).toBeLessThan(percent);

describe('Class level answers match the simulators', () => {
  it('orbits', () => {
    within(target('1.1').expectedValue, circularVelocityKms(1, 4), 0.5);
    within(target('1.2').expectedValue, escapeVelocityKms(1, 2.25), 0.5);
  });
  it('starlight', () => {
    within(target('2.1').expectedValue, wienPeakNm(400), 0.5); // T and λ swap symmetrically in Wien's law
    const q = CLASS_CONTENT['2.2'].question;
    expect(q.options![q.correctOption!]).toBe(spectralClass(wienPeakNm(520)));
  });
  it('transits', () => {
    const base = { starRadius: 1, inclination: 90 };
    within(target('3.1').expectedValue, transitGeometry({ ...base, planetRadius: 3.9, orbitalDistance: 0.05 }).depth * 100, 0.5);
    within(transitGeometry({ ...base, planetRadius: 2, orbitalDistance: target('3.2').expectedValue }).periodDays, 88, 0.5);
  });
});

describe('content is complete', () => {
  it('every investigation has Class content and a topic on the Study page', () => {
    const linked = UNITS.flatMap((u) => u.topics).map((t) => t.nodeId);
    for (const n of CURRICULUM) {
      expect(CLASS_CONTENT[n.id].hints).toHaveLength(3);
      expect(CLASS_CONTENT[n.id].practice).toHaveLength(3);
      expect(linked).toContain(n.id);
    }
  });
  it('every practice problem has exactly one answer type', () => {
    for (const p of Object.values(CLASS_CONTENT).flatMap((c) => c.practice)) expect(!!p.numeric).toBe(!p.choices);
  });
  it('search forgives punctuation', () => {
    expect(searchTopics('keplers')[0].topic.title).toBe('Kepler’s laws');
    expect(searchTopics('hr diagram')[0].topic.title).toBe('The H-R diagram');
    expect(searchTopics('zzz')).toEqual([]);
  });
});
