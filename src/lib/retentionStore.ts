import type { MathMode } from '@/data/curriculum';

export type { MathMode } from '@/data/curriculum';

export interface DailyQuest {
  id: string;
  label: string;
  target: number;
  progress: number;
  claimed: boolean;
  gemReward: number;
}

export interface RetentionState {
  isFirstVisit: boolean; // true until the optional intro case is finished
  mathMode: MathMode;
  xp: number;
  gems: number;
  streakCount: number;
  nebulaShields: number; // 0 to 2
  lastActiveDate: string | null; // YYYY-MM-DD local date
  xpBoostExpiresAt: number | null; // Epoch ms
  completedNodeIds: string[];
  missedConcepts: string[]; // Node IDs missed, used to prioritise review questions
  dailyQuests: DailyQuest[];
  soundEnabled: boolean;
  // ---- bookkeeping for date-aware resets ----
  questDate: string | null; // day the current quests belong to
  dailySkyDate: string | null; // last day Daily Sky was completed
  brokenStreak: { count: number; date: string } | null; // repairable for the day it broke
  notices: Notice[];
  bestStreak: number;
}

export type Notice =
  | { kind: 'shield_used'; shields: number; id: string }
  | { kind: 'streak_broken'; lost: number; id: string };

export const MAX_SHIELDS = 2;
export const SHIELD_COST = 50;
export const BOOST_COST = 30;
export const BOOST_MS = 10 * 60 * 1000;
export const STORAGE_KEY = 'astracase.retention.v1';

/* ----------------------------- date helpers ------------------------------ */

export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function keyToUtc(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((keyToUtc(toKey) - keyToUtc(fromKey)) / 86400000);
}

export function shiftKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + days));
}

export function msUntilMidnight(d: Date = new Date()): number {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return t.getTime() - d.getTime();
}

/* ------------------------------ seeded rng ------------------------------- */

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------ daily quests ----------------------------- */

const QUEST_POOL: Array<Omit<DailyQuest, 'progress' | 'claimed'>> = [
  { id: 'inspect_spectra', label: 'Inspect a Spectra', target: 1, gemReward: 10 },
  { id: 'earn_xp', label: 'Earn 60 XP', target: 60, gemReward: 15 },
  { id: 'daily_sky', label: 'Finish the Daily Sky', target: 1, gemReward: 10 },
  { id: 'correct_answers', label: 'Answer 4 questions right', target: 4, gemReward: 10 },
];

export function questsForDay(day: string): DailyQuest[] {
  const rng = mulberry32(hashString('quests:' + day));
  const pool = [...QUEST_POOL];
  const picks: typeof pool = [];
  while (picks.length < 2) {
    picks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return [
    { id: 'complete_investigation', label: 'Complete 1 Investigation', target: 1, gemReward: 15, progress: 0, claimed: false },
    ...picks.map((q) => ({ ...q, progress: 0, claimed: false })),
  ];
}

export function bumpQuest(state: RetentionState, id: string, amount = 1): RetentionState {
  if (!state.dailyQuests.some((q) => q.id === id)) return state;
  return {
    ...state,
    dailyQuests: state.dailyQuests.map((q) =>
      q.id === id ? { ...q, progress: Math.min(q.target, q.progress + amount) } : q,
    ),
  };
}

/* ------------------------------ initial state ---------------------------- */

export function createInitialState(now: Date = new Date()): RetentionState {
  const today = dateKey(now);
  return {
    isFirstVisit: true,
    mathMode: 'intuition',
    xp: 0,
    gems: 40,
    streakCount: 0,
    nebulaShields: 1,
    lastActiveDate: null,
    xpBoostExpiresAt: null,
    completedNodeIds: [],
    missedConcepts: [],
    dailyQuests: questsForDay(today),
    soundEnabled: true,
    questDate: today,
    dailySkyDate: null,
    brokenStreak: null,
    notices: [],
    bestStreak: 0,
  };
}

export function loadState(): RetentionState {
  const base = createInitialState();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<RetentionState>;
    const merged = { ...base, ...parsed };
    // Saves from before the league and charges were removed may still carry their notices and quest.
    const notices = Array.isArray(parsed.notices) ? parsed.notices : [];
    const quests = Array.isArray(merged.dailyQuests) ? merged.dailyQuests : base.dailyQuests;
    return {
      ...merged,
      notices: notices.filter((n) => n.kind === 'shield_used' || n.kind === 'streak_broken'),
      dailyQuests: quests.filter((q) => q.id !== 'solve_4_charges'),
    };
  } catch {
    return base;
  }
}

export function saveState(s: RetentionState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked (private mode) — progress stays in memory */
  }
}

/* -------------------------------- rollover ------------------------------- */

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Bring a persisted state up to date with the current clock: new-day quest reset and
 * streak shields / breaks.
 */
export function rollover(s: RetentionState, now: Date = new Date()): RetentionState {
  const today = dateKey(now);
  let next = s;

  // --- new day: fresh quests
  if (next.questDate !== today) {
    next = { ...next, questDate: today, dailyQuests: questsForDay(today) };
  }

  // --- streak continuity
  if (next.lastActiveDate && next.streakCount > 0) {
    const gap = daysBetween(next.lastActiveDate, today);
    if (gap >= 2) {
      const missed = gap - 1;
      if (next.nebulaShields >= missed) {
        next = {
          ...next,
          nebulaShields: next.nebulaShields - missed,
          lastActiveDate: shiftKey(today, -1), // frozen days count as kept
          notices: [...next.notices, { kind: 'shield_used', shields: missed, id: uid() }],
        };
      } else {
        next = {
          ...next,
          brokenStreak: { count: next.streakCount, date: today },
          streakCount: 0,
          notices: [...next.notices, { kind: 'streak_broken', lost: next.streakCount, id: uid() }],
        };
      }
    }
  }
  if (next.brokenStreak && next.brokenStreak.date !== today) {
    next = { ...next, brokenStreak: null };
  }

  if (next.xpBoostExpiresAt && next.xpBoostExpiresAt < now.getTime()) {
    next = { ...next, xpBoostExpiresAt: null };
  }
  return next;
}

/* ------------------------------- mutations ------------------------------- */

export function isBoostActive(s: RetentionState, now = Date.now()): boolean {
  return !!s.xpBoostExpiresAt && s.xpBoostExpiresAt > now;
}

export function awardXp(s: RetentionState, base: number): { state: RetentionState; gained: number } {
  const gained = isBoostActive(s) ? base * 2 : base;
  const state = bumpQuest({ ...s, xp: s.xp + gained }, 'earn_xp', gained);
  return { state, gained };
}

/** Registers a learning activity today; extends the streak if this is the first today. */
export function recordActivity(s: RetentionState, now: Date = new Date()): { state: RetentionState; extended: boolean } {
  const today = dateKey(now);
  if (s.lastActiveDate === today && s.streakCount > 0) return { state: s, extended: false };
  const continues = s.lastActiveDate !== null && daysBetween(s.lastActiveDate, today) === 1 && s.streakCount > 0;
  const streakCount = continues ? s.streakCount + 1 : 1;
  return {
    state: {
      ...s,
      streakCount,
      bestStreak: Math.max(s.bestStreak, streakCount),
      lastActiveDate: today,
      brokenStreak: streakCount > 1 ? null : s.brokenStreak,
    },
    extended: true,
  };
}

export interface CompletionSummary {
  xpGained: number;
  gemsGained: number;
  streakExtended: boolean;
  streakCount: number;
  questsBefore: DailyQuest[];
  questsAfter: DailyQuest[];
  boostGranted: boolean;
  boostExpiresAt: number | null;
  firstClear: boolean;
}

export function completeInvestigation(
  s: RetentionState,
  nodeId: string,
  xpReward: number,
  isSpectra: boolean,
): { state: RetentionState; summary: CompletionSummary } {
  const firstClear = !s.completedNodeIds.includes(nodeId);
  const questsBefore = s.dailyQuests;
  const base = firstClear ? xpReward : Math.round(xpReward / 2);
  let { state, gained } = awardXp(s, base);
  const gemsGained = firstClear ? 10 : 3;
  state = {
    ...state,
    gems: state.gems + gemsGained,
    completedNodeIds: firstClear ? [...state.completedNodeIds, nodeId] : state.completedNodeIds,
    missedConcepts: state.missedConcepts,
  };
  state = bumpQuest(state, 'complete_investigation');
  state = bumpQuest(state, 'correct_answers');
  if (isSpectra) state = bumpQuest(state, 'inspect_spectra');
  const act = recordActivity(state);
  state = act.state;
  let boostGranted = false;
  if (!isBoostActive(state)) {
    state = { ...state, xpBoostExpiresAt: Date.now() + BOOST_MS };
    boostGranted = true;
  }
  return {
    state,
    summary: {
      xpGained: gained,
      gemsGained,
      streakExtended: act.extended,
      streakCount: state.streakCount,
      questsBefore,
      questsAfter: state.dailyQuests,
      boostGranted,
      boostExpiresAt: state.xpBoostExpiresAt,
      firstClear,
    },
  };
}

/** Remember a missed concept so Daily Sky and Streak Repair can bring it back. Costs nothing. */
export function recordMiss(s: RetentionState, nodeId: string): RetentionState {
  const missed = s.missedConcepts.includes(nodeId) ? s.missedConcepts : [...s.missedConcepts, nodeId].slice(-12);
  return { ...s, missedConcepts: missed };
}

export function finishFirstVisit(s: RetentionState): RetentionState {
  if (!s.isFirstVisit) return s;
  const { state } = awardXp(s, 25);
  const act = recordActivity(state);
  return { ...act.state, isFirstVisit: false };
}

export function finishDailySky(
  s: RetentionState,
  correct: number,
  missedNodeIds: string[],
  clearedNodeIds: string[],
): { state: RetentionState; xpGained: number; gemsGained: number; streakExtended: boolean } {
  const base = correct * 5 + 15;
  let { state, gained } = awardXp(s, base);
  const gemsGained = 5 + correct * 3;
  const missed = [...state.missedConcepts.filter((c) => !clearedNodeIds.includes(c))];
  for (const m of missedNodeIds) if (!missed.includes(m)) missed.push(m);
  state = { ...state, gems: state.gems + gemsGained, dailySkyDate: dateKey(), missedConcepts: missed.slice(-12) };
  state = bumpQuest(state, 'daily_sky');
  state = bumpQuest(state, 'correct_answers', correct);
  const act = recordActivity(state);
  return { state: act.state, xpGained: gained, gemsGained, streakExtended: act.extended };
}

export function repairStreak(s: RetentionState): RetentionState {
  if (!s.brokenStreak) return s;
  const today = dateKey();
  // If they already practised today (streak = 1), fold today into the restored streak.
  const activeToday = s.lastActiveDate === today && s.streakCount > 0;
  const restored = s.brokenStreak.count + (activeToday ? 1 : 0);
  return {
    ...s,
    streakCount: restored,
    bestStreak: Math.max(s.bestStreak, restored),
    lastActiveDate: activeToday ? today : shiftKey(today, -1),
    brokenStreak: null,
  };
}

export function buyShield(s: RetentionState): RetentionState | null {
  if (s.gems < SHIELD_COST || s.nebulaShields >= MAX_SHIELDS) return null;
  return { ...s, gems: s.gems - SHIELD_COST, nebulaShields: s.nebulaShields + 1 };
}

export function buyBoost(s: RetentionState, now = Date.now()): RetentionState | null {
  if (s.gems < BOOST_COST) return null;
  const from = s.xpBoostExpiresAt && s.xpBoostExpiresAt > now ? s.xpBoostExpiresAt : now;
  return { ...s, gems: s.gems - BOOST_COST, xpBoostExpiresAt: from + BOOST_MS };
}

export function claimQuest(s: RetentionState, id: string): { state: RetentionState; gems: number } {
  const q = s.dailyQuests.find((x) => x.id === id);
  if (!q || q.claimed || q.progress < q.target) return { state: s, gems: 0 };
  return {
    state: {
      ...s,
      gems: s.gems + q.gemReward,
      dailyQuests: s.dailyQuests.map((x) => (x.id === id ? { ...x, claimed: true } : x)),
    },
    gems: q.gemReward,
  };
}
