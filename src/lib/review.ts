import { REVIEW_BANK, type ReviewQuestion } from '@/data/curriculum';
import { spectralClass, wienPeakNm } from './physics/blackbody';
import { circularVelocityKms, escapeVelocityKms } from './physics/orbital';
import { hashString, mulberry32 } from './retentionStore';

/**
 * Generates deterministic, parameterized astronomy questions from a seed so Daily Sky
 * and Calibration Review stay fresh beyond the static review bank.
 */
export function generateProceduralQuestions(seed: string): ReviewQuestion[] {
  const rng = mulberry32(hashString('proc:' + seed));
  const out: ReviewQuestion[] = [];

  // 1. Wien's displacement law (node 2.1)
  const wienTemps = [3000, 4000, 5000, 6000, 7500, 10000, 12000, 15000];
  const T = wienTemps[Math.floor(rng() * wienTemps.length)];
  const peak = Math.round(wienPeakNm(T));
  const cls = spectralClass(T);
  const wienDistractors = Array.from(
    new Set([Math.round(peak * 0.5), Math.round(peak * 1.5), Math.round(peak * 2), Math.round(peak * 0.7)]),
  )
    .filter((v) => Math.abs(v - peak) > 35)
    .slice(0, 3);
  out.push({
    id: `proc-wien-${seed}-${T}`,
    nodeId: '2.1',
    sky: true,
    prompt: `A ${cls}-type star has a surface temperature of ${T.toLocaleString()} K. Using Wien’s law (b ≈ 2.90 × 10⁶ nm·K), its spectrum peaks closest to…`,
    options: [`~${peak} nm`, ...wienDistractors.map((v) => `~${v} nm`)],
    correct: 0,
    explanation: `λ_peak = 2.898 × 10⁶ / ${T.toLocaleString()} ≈ ${peak} nm (${peak < 380 ? 'ultraviolet' : peak > 750 ? 'infrared' : 'visible light'}).`,
  });

  // 2. Transit depth scaling (node 3.1)
  const ratios = [
    { frac: '1/20', k: 0.05, pct: '0.25%', wrong: ['5%', '0.5%', '2.5%'] },
    { frac: '1/5', k: 0.2, pct: '4%', wrong: ['20%', '2%', '0.4%'] },
    { frac: '1/25', k: 0.04, pct: '0.16%', wrong: ['4%', '0.4%', '1.6%'] },
    { frac: '1/50', k: 0.02, pct: '0.04%', wrong: ['2%', '0.2%', '0.02%'] },
    { frac: '1/100', k: 0.01, pct: '0.01%', wrong: ['1%', '0.1%', '0.001%'] },
  ];
  const rPick = ratios[Math.floor(rng() * ratios.length)];
  out.push({
    id: `proc-transit-${seed}-${rPick.frac}`,
    nodeId: '3.1',
    sky: true,
    prompt: `An exoplanet whose radius is ${rPick.frac} of its star’s radius causes a transit dip of…`,
    options: [rPick.pct, ...rPick.wrong],
    correct: 0,
    explanation: `Transit depth scales with area: δ = (Rp/R★)² = (${rPick.k})² = ${(rPick.k * rPick.k * 100).toFixed(2).replace(/\.00$/, '')}%.`,
  });

  // 3. Kepler's third law (node 3.2)
  const keplerCases = [
    { a: 1, p: 1, wrong: ['0.5 years', '2 years', '3 years'] },
    { a: 4, p: 8, wrong: ['4 years', '16 years', '2 years'] },
    { a: 9, p: 27, wrong: ['9 years', '18 years', '81 years'] },
    { a: 16, p: 64, wrong: ['16 years', '32 years', '4 years'] },
    { a: 0.25, p: 0.125, wrong: ['0.25 years', '0.5 years', '1 year'] },
  ];
  const kPick = keplerCases[Math.floor(rng() * keplerCases.length)];
  out.push({
    id: `proc-kepler-${seed}-${kPick.a}`,
    nodeId: '3.2',
    prompt: `By Kepler’s third law (P² = a³ for a 1 M☉ star), a planet orbiting at ${kPick.a} AU has an orbital period of…`,
    options: [`${kPick.p} ${kPick.p === 1 ? 'year' : 'years'}`, ...kPick.wrong],
    correct: 0,
    explanation: `P = a^(3/2) = ${kPick.a}^(3/2) = ${kPick.p} ${kPick.p === 1 ? 'year' : 'years'}.`,
  });

  // 4. Circular & escape velocity scaling (node 1.1 / 1.2)
  const dists = [0.25, 4, 9];
  const dPick = dists[Math.floor(rng() * dists.length)];
  const vCirc = circularVelocityKms(1, dPick);
  const vEsc = escapeVelocityKms(1, dPick);
  const factor = Math.round((vCirc / circularVelocityKms(1, 1)) * 100) / 100;
  out.push({
    id: `proc-orbit-${seed}-${dPick}`,
    nodeId: dPick === 4 ? '1.2' : '1.1',
    sky: true,
    prompt:
      dPick === 4
        ? `At 4 AU from a Sun-like star, circular speed is ~${vCirc.toFixed(1)} km/s. Roughly what speed is needed to escape completely?`
        : `Compared with Earth at 1 AU (~29.8 km/s), a planet in a circular orbit at ${dPick} AU from the Sun moves…`,
    options:
      dPick === 4
        ? [`~${vEsc.toFixed(1)} km/s`, `~${(vCirc * 2).toFixed(1)} km/s`, `~${(vCirc * 0.7).toFixed(1)} km/s`, `~${vCirc.toFixed(1)} km/s`]
        : [
            factor > 1 ? `${factor}× faster (~${vCirc.toFixed(0)} km/s)` : `${Math.round(1 / factor)}× slower (~${vCirc.toFixed(0)} km/s)`,
            factor > 1 ? `${factor}× slower` : `${Math.round(1 / factor)}× faster`,
            'At the exact same speed',
            `${Math.max(4, Math.round(Math.max(factor, 1 / factor) ** 2))}× faster`,
          ],
    correct: 0,
    explanation:
      dPick === 4
        ? `Escape speed is always √2 ≈ 1.414× circular speed: ${vCirc.toFixed(1)} × √2 ≈ ${vEsc.toFixed(1)} km/s.`
        : `Circular speed follows v = √(GM/r) ∝ 1/√r, giving ~${vCirc.toFixed(1)} km/s at ${dPick} AU.`,
  });

  return out;
}

/** Pick a review question, prioritising missed concepts, then completed ones, then anything. */
export function pickReviewQuestion(missed: string[], completed: string[], exclude: string[] = []): ReviewQuestion {
  const combined = [...REVIEW_BANK, ...generateProceduralQuestions(`cal-${exclude.length}-${missed.join(',')}`)];
  const pool = combined.filter((q) => !exclude.includes(q.id));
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
 * then concepts completed, then fresh ones (blending handcrafted + procedural daily questions) —
 * stable for the whole day.
 */
export function dailySkyQuestions(day: string, missed: string[], completed: string[]): ReviewQuestion[] {
  const rng = mulberry32(hashString('sky:' + day));
  const procedural = generateProceduralQuestions(day).filter((q) => q.sky);
  const sky = [...REVIEW_BANK.filter((q) => q.sky), ...procedural];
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
