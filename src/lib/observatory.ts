import { CASE_META, CURRICULUM, type CaseNumber } from '@/data/curriculum';
import { isMastered, type RetentionState } from './retentionStore';
import { LOADOUT_LIST } from './spire/content';
import { getAtlasSpireUnlocks } from './spire/engine';
import type { SpireCareer } from './spire/types';

export interface CaseProgressItem {
  caseNumber: CaseNumber;
  title: string;
  constellation: string;
  solved: number;
  mastered: number;
  total: number;
  complete: boolean;
  fullyMastered: boolean;
  nextNodeId: string;
}

export interface ObservatoryBadge {
  id: string;
  name: string;
  description: string;
  earned: boolean;
  progressText: string;
  tone: 'gold' | 'nebula' | 'mint' | 'coral';
}

export interface ObservatoryRank {
  title: string;
  nextTitle: string | null;
  nextXp: number | null;
}

export interface ObservatorySummary {
  rank: ObservatoryRank;
  solvedCount: number;
  masteredCount: number;
  totalNodes: number;
  overallPct: number;
  cases: CaseProgressItem[];
  spire: {
    runsPlayed: number;
    wins: number;
    bestFloor: number;
    unlockedLoadouts: number;
    masteredLoadouts: number;
    totalLoadouts: number;
  };
  badges: ObservatoryBadge[];
  earnedBadgeCount: number;
}

const RANKS: Array<{ minXp: number; title: string }> = [
  { minXp: 0, title: 'Stargazer' },
  { minXp: 100, title: 'Field Observer' },
  { minXp: 250, title: 'Celestial Navigator' },
  { minXp: 500, title: 'Astrophysicist' },
  { minXp: 900, title: 'Observatory Fellow' },
  { minXp: 1500, title: 'Master of the Cosmos' },
];

export function computeAstronomerRank(xp: number): ObservatoryRank {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) idx = i;
  }
  const next = RANKS[idx + 1] ?? null;
  return {
    title: RANKS[idx].title,
    nextTitle: next ? next.title : null,
    nextXp: next ? next.minXp : null,
  };
}

export function computeObservatorySummary(state: RetentionState, spireCareer: SpireCareer): ObservatorySummary {
  const solvedSet = new Set(state.completedNodeIds);
  const totalNodes = CURRICULUM.length;
  const solvedCount = CURRICULUM.filter((n) => solvedSet.has(n.id)).length;
  const masteredCount = CURRICULUM.filter((n) => isMastered(state.completedModes[n.id])).length;
  const overallPct = totalNodes > 0 ? Math.round((solvedCount / totalNodes) * 100) : 0;

  const caseNumbers: CaseNumber[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const cases: CaseProgressItem[] = caseNumbers.map((caseNumber) => {
    const nodes = CURRICULUM.filter((n) => n.caseNumber === caseNumber);
    const solved = nodes.filter((n) => solvedSet.has(n.id)).length;
    const mastered = nodes.filter((n) => isMastered(state.completedModes[n.id])).length;
    const nextUnsolved = nodes.find((n) => !solvedSet.has(n.id));
    const nextUnmastered = nodes.find((n) => !isMastered(state.completedModes[n.id]));
    const nextNodeId = (nextUnsolved ?? nextUnmastered ?? nodes[0]).id;
    return {
      caseNumber,
      title: CASE_META[caseNumber].title,
      constellation: CASE_META[caseNumber].constellation,
      solved,
      mastered,
      total: nodes.length,
      complete: nodes.length > 0 && solved === nodes.length,
      fullyMastered: nodes.length > 0 && mastered === nodes.length,
      nextNodeId,
    };
  });

  const spireUnlocks = getAtlasSpireUnlocks(state.completedNodeIds, state.completedModes);
  const completedCases = cases.filter((c) => c.complete).length;

  const badges: ObservatoryBadge[] = [
    {
      id: 'first_light',
      name: 'First Light',
      description: 'Complete your first astronomy investigation.',
      earned: solvedCount >= 1,
      progressText: `${Math.min(1, solvedCount)}/1`,
      tone: 'gold',
    },
    {
      id: 'dual_lens',
      name: 'Dual-Lens Scholar',
      description: 'Master any investigation across two math levels.',
      earned: masteredCount >= 1,
      progressText: `${Math.min(1, masteredCount)}/1`,
      tone: 'mint',
    },
    {
      id: 'constellation_keeper',
      name: 'Constellation Keeper',
      description: 'Illuminate every investigation in a full Case.',
      earned: completedCases >= 1,
      progressText: `${Math.min(1, completedCases)}/1 case`,
      tone: 'nebula',
    },
    {
      id: 'steady_observer',
      name: 'Steady Observer',
      description: 'Hold an observing streak for 3 days.',
      earned: state.bestStreak >= 3,
      progressText: `${Math.min(3, state.bestStreak)}/3 days`,
      tone: 'coral',
    },
    {
      id: 'spire_victor',
      name: 'Spire Conqueror',
      description: 'Defeat a Galactic Boss in Starspire.',
      earned: spireCareer.wins >= 1,
      progressText: `${Math.min(1, spireCareer.wins)}/1 win`,
      tone: 'gold',
    },
    {
      id: 'fleet_commander',
      name: 'Fleet Commander',
      description: 'Unlock 3 Starspire Expedition loadouts via the Atlas.',
      earned: spireUnlocks.unlockedLoadoutIds.length >= 3,
      progressText: `${Math.min(3, spireUnlocks.unlockedLoadoutIds.length)}/3 decks`,
      tone: 'nebula',
    },
    {
      id: 'grand_atlas',
      name: 'Grand Atlas',
      description: `Solve all ${totalNodes} investigations across all ${caseNumbers.length} Cases.`,
      earned: solvedCount >= totalNodes,
      progressText: `${solvedCount}/${totalNodes}`,
      tone: 'gold',
    },
    {
      id: 'observatory_fellow',
      name: 'Observatory Fellow',
      description: 'Master 5 investigations across multiple math levels.',
      earned: masteredCount >= 5,
      progressText: `${Math.min(5, masteredCount)}/5 mastered`,
      tone: 'mint',
    },
  ];

  return {
    rank: computeAstronomerRank(state.xp),
    solvedCount,
    masteredCount,
    totalNodes,
    overallPct,
    cases,
    spire: {
      runsPlayed: spireCareer.runsPlayed,
      wins: spireCareer.wins,
      bestFloor: spireCareer.bestFloor,
      unlockedLoadouts: spireUnlocks.unlockedLoadoutIds.length,
      masteredLoadouts: spireUnlocks.masteredLoadoutIds.length,
      totalLoadouts: LOADOUT_LIST.length,
    },
    badges,
    earnedBadgeCount: badges.filter((b) => b.earned).length,
  };
}
