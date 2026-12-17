import { hashString, mulberry32 } from './retentionStore';

/**
 * Generators and checks for the AY 102 lab activities on /course/labs. Everything is seeded,
 * so a round looks the same on the server and in the browser.
 */

// ---------- Parallax ----------

export interface ParallaxRound {
  /** True parallax angle in arcseconds. */
  parallax: number;
  /** Background stars, in arcseconds from the field center. */
  background: Array<{ x: number; y: number; size: number }>;
  /** Where the target star sits halfway between the two photos. */
  target: { x: number; y: number };
}

/** How much sky the parallax photos show, in arcseconds. */
export const PARALLAX_FIELD = { width: 2.1, height: 0.8 } as const;

/** Light-years in one parsec. */
export const LY_PER_PC = 3.26;

export function parallaxRound(round: number): ParallaxRound {
  const rng = mulberry32(hashString(`lab-parallax:${round}`));
  // 0.10″ to 0.50″ in steps of 0.05″, so the shift lands on the scale's half-ticks.
  const parallax = (2 + Math.floor(rng() * 9)) * 0.05;
  const background = Array.from({ length: 22 }, () => ({
    x: (rng() - 0.5) * PARALLAX_FIELD.width,
    y: (rng() - 0.5) * PARALLAX_FIELD.height,
    size: 0.6 + rng() * 1.2,
  }));
  return { parallax: round2(parallax), background, target: { x: 0, y: (rng() - 0.5) * 0.3 } };
}

export function distanceParsecs(parallax: number): number {
  return 1 / parallax;
}

/** Whether `answer` is within `fraction` of `truth`, or within `floor` of it for small values. */
export function closeEnough(answer: number, truth: number, fraction = 0.05, floor = 0): boolean {
  if (!Number.isFinite(answer)) return false;
  return Math.abs(answer - truth) <= Math.max(Math.abs(truth) * fraction, floor);
}

// ---------- Crater counting ----------

export interface Crater {
  x: number;
  y: number;
  r: number;
}

export type Terrain = 'highlands' | 'mare';

/** Craters in a 100 × 100 patch. Highlands are older, so they have several times as many. */
export function craterField(round: number, terrain: Terrain): Crater[] {
  const rng = mulberry32(hashString(`lab-craters:${terrain}:${round}`));
  const want = terrain === 'highlands' ? 26 + Math.floor(rng() * 8) : 4 + Math.floor(rng() * 4);
  const craters: Crater[] = [];
  for (let tries = 0; craters.length < want && tries < 4000; tries++) {
    // Small craters far outnumber big ones.
    const r = 2.2 + 9 * Math.pow(rng(), 3);
    const x = r + 1 + rng() * (98 - 2 * r);
    const y = r + 1 + rng() * (98 - 2 * r);
    // Keep them apart so each one can be tapped.
    if (craters.every((c) => Math.hypot(c.x - x, c.y - y) > c.r + r + 4.5)) craters.push({ x, y, r });
  }
  return craters;
}

// ---------- Globular clusters ----------

/** Galactic center's distance from the Sun used to place the simulated clusters, in kiloparsecs. */
export const CENTER_KPC = 8.2;
export const LY_PER_KPC = 3260;

export interface ClusterRound {
  /** Positions in kiloparsecs, seen from above the disk. The Sun is at (0, 0). */
  clusters: Array<{ x: number; y: number }>;
  /** Average position of the clusters, the answer to aim for. */
  center: { x: number; y: number };
}

export function clusterRound(round: number): ClusterRound {
  const rng = mulberry32(hashString(`lab-clusters:${round}`));
  const gauss = () => {
    // Box–Muller.
    const u = Math.max(rng(), 1e-9);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
  };
  const clusters: Array<{ x: number; y: number }> = [];
  while (clusters.length < 40) {
    const x = CENTER_KPC + gauss() * 3.2;
    const y = gauss() * 3.2;
    if (x > CLUSTER_VIEW.minX + 0.5 && x < CLUSTER_VIEW.maxX - 0.5 && Math.abs(y) < CLUSTER_VIEW.maxY - 0.5) clusters.push({ x, y });
  }
  const center = {
    x: clusters.reduce((s, c) => s + c.x, 0) / clusters.length,
    y: clusters.reduce((s, c) => s + c.y, 0) / clusters.length,
  };
  return { clusters, center };
}

/** The part of the galaxy the cluster map shows, in kiloparsecs. */
export const CLUSTER_VIEW = { minX: -4, maxX: 20, maxY: 10 } as const;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
