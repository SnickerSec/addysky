import { describe, expect, it } from 'vitest';
import { spectralClass, wienPeakNm } from '@/lib/physics/blackbody';
import { H_ALPHA_NM, hubbleDistanceMpc, velocityFromWavelengthKms } from '@/lib/physics/doppler';
import { extraSynodicDegrees, moonCycleDay, moonIlluminationPct, noonSunAltitudeDeg, sunMoonDiameterRatio } from '@/lib/physics/skyGeometry';
import { equilibriumTempK, hzCenterAu, relativeTidalForce } from '@/lib/physics/habitableTides';
import { aphelionAu, orbitalPeriodYears, perihelionAu, speedRatioPeriToAph } from '@/lib/physics/kepler';
import { lightGatheringRatio, rayleighLimitArcsec } from '@/lib/physics/optics';
import { circularVelocityKms, escapeVelocityKms } from '@/lib/physics/orbital';
import { eventHorizonKm, lifeStages, luminosity, mainSequenceLifetimeYears, mainSequenceLuminosity, stageAt, starGroup } from '@/lib/physics/stars';
import { transitGeometry } from '@/lib/physics/transit';
import { CLASS_CONTENT } from '../classLevel';
import { CURRICULUM, REVIEW_BANK, STAR_CHART, getNode } from '../curriculum';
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
  it('the H-R diagram', () => {
    within(luminosity(target('4.1').expectedValue, 2886), 100, 0.5);
    const deep = getNode('4.1')!.content.deep_dive.question.numericTarget!;
    within(luminosity(deep.expectedValue, 12100), 120000, 0.5);
    within(luminosity(44, 3900), 400, 2);
  });
  it('star lifetimes', () => {
    within(target('4.2').expectedValue, mainSequenceLifetimeYears(4) / 1e6, 0.5);
    const { intuition, deep_dive } = getNode('4.2')!.content;
    within(mainSequenceLifetimeYears(intuition.question.numericTarget!.expectedValue), 4e9, 0.5);
    within(mainSequenceLuminosity(2), 11.3, 0.5);
    within(deep_dive.question.numericTarget!.expectedValue, mainSequenceLifetimeYears(2) / 1e9, 0.5);
  });
  it('black holes', () => {
    within(target('4.3').expectedValue, eventHorizonKm(6), 0.5);
    within(getNode('4.3')!.content.deep_dive.question.numericTarget!.expectedValue, eventHorizonKm(6.5e9) / 1.496e8, 0.5);
  });
  it('Doppler and Hubble expansion', () => {
    within(target('5.1').expectedValue, velocityFromWavelengthKms(689.1, H_ALPHA_NM), 0.5);
    within(target('5.2').expectedValue, hubbleDistanceMpc(21000), 0.5);
  });
  it('seasons, Moon phases, and eclipses', () => {
    within(target('6.1').expectedValue, noonSunAltitudeDeg(40, 23.5, 90), 0.5);
    within(getNode('6.1')!.content.deep_dive.question.numericTarget!.expectedValue, noonSunAltitudeDeg(40, 23.5, 270), 0.5);
    within(target('6.2').expectedValue, moonCycleDay(90), 0.5);
    within(getNode('6.2')!.content.deep_dive.question.numericTarget!.expectedValue, moonIlluminationPct(120), 0.5);
    within(target('6.3').expectedValue, sunMoonDiameterRatio(), 0.5);
    within(getNode('6.3')!.content.deep_dive.question.numericTarget!.expectedValue, extraSynodicDegrees(), 0.5);
  });
  it('habitable zones, albedo energy balance, and tides', () => {
    within(target('7.1').expectedValue, hzCenterAu(2.25), 0.5);
    within(getNode('7.1')!.content.deep_dive.question.numericTarget!.expectedValue, hzCenterAu(4), 0.5);
    within(target('7.2').expectedValue, equilibriumTempK(1, 1, 0.3), 0.5);
    within(getNode('7.2')!.content.deep_dive.question.numericTarget!.expectedValue, equilibriumTempK(1, 1, 0.1), 0.5);
    within(target('7.3').expectedValue, relativeTidalForce(3, 6), 0.5);
    within(getNode('7.3')!.content.deep_dive.question.numericTarget!.expectedValue, relativeTidalForce(3, 9), 0.5);
  });
  it('telescope aperture and diffraction resolution', () => {
    within(target('8.1').expectedValue, lightGatheringRatio(2.4, 0.2), 0.5);
    within(getNode('8.1')!.content.deep_dive.question.numericTarget!.expectedValue, lightGatheringRatio(6.5, 2.4), 0.5);
    within(target('8.2').expectedValue, rayleighLimitArcsec(550, 2.4), 0.5);
    within(getNode('8.2')!.content.deep_dive.question.numericTarget!.expectedValue, rayleighLimitArcsec(2000, 6.5), 0.5);
  });
  it('Kepler’s laws, harmonic period, and comet orbits', () => {
    within(target('9.1').expectedValue, perihelionAu(4.0, 0.5), 0.5);
    within(getNode('9.1')!.content.deep_dive.question.numericTarget!.expectedValue, speedRatioPeriToAph(0.6), 0.5);
    within(target('9.2').expectedValue, orbitalPeriodYears(9.0, 1.0), 0.5);
    // 9.2 deep dive solves M = a^3 / P^2 = 4^3 / 4^2 = 4 M☉
    within(orbitalPeriodYears(4.0, getNode('9.2')!.content.deep_dive.question.numericTarget!.expectedValue), 4.0, 0.5);
    within(target('9.3').expectedValue, aphelionAu(17.8, 0.967), 0.5);
    within(getNode('9.3')!.content.deep_dive.question.numericTarget!.expectedValue, orbitalPeriodYears(17.8, 1.0), 0.5);
  });
});

describe('star physics', () => {
  it('puts well-known stars in the right group', () => {
    expect(starGroup(1, 5772)).toBe('Main sequence');
    expect(starGroup(1.71, 9940)).toBe('Main sequence');
    expect(starGroup(0.154, 3040)).toBe('Main sequence');
    expect(starGroup(44, 3900)).toBe('Giant');
    expect(starGroup(40, 2886)).toBe('Giant');
    expect(starGroup(764, 3500)).toBe('Supergiant');
    expect(starGroup(79, 12100)).toBe('Supergiant');
    expect(starGroup(0.0084, 25000)).toBe('White dwarf');
  });
  it('lifetimes are close to the textbook table', () => {
    // OpenStax Astronomy 2e, Table 22.1 (mass, years)
    for (const [m, years] of [[40, 1e6], [16, 1e7], [3.3, 5e8], [1.7, 2.7e9], [1.1, 9e9], [0.8, 14e9]]) within(mainSequenceLifetimeYears(m), years, 26);
  });
  it('stages cover the whole slider and end correctly', () => {
    for (const [m, end] of [[0.15, 'white_dwarf'], [1, 'white_dwarf'], [9, 'white_dwarf'], [20, 'neutron_star'], [60, 'black_hole']] as const) {
      const s = lifeStages(m);
      expect(s[0].from).toBe(0);
      s.slice(1).forEach((x, i) => expect(x.from).toBe(s[i].to));
      expect(s.at(-1)!.to).toBe(100);
      expect(stageAt(m, 100).id).toBe(end);
    }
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
  it('every multiple-choice option has feedback, and every investigation has review questions and a star chart', () => {
    for (const n of CURRICULUM) {
      for (const { question: q } of [...Object.values(n.content), CLASS_CONTENT[n.id]]) for (const o of q.options ?? []) expect(q.consequenceFeedback[o]).toBeTruthy();
      expect(REVIEW_BANK.filter((r) => r.nodeId === n.id).length).toBeGreaterThanOrEqual(2);
      expect(Object.keys(STAR_CHART)).toContain(n.constellationName);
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
