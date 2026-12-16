import type { LeagueTier, MathMode } from '@/data/curriculum';

export type { LeagueTier, MathMode } from '@/data/curriculum';

export interface DailyQuest {
  id: string;
  label: string;
  target: number;
  progress: number;
  claimed: boolean;
  gemReward: number;
}

export interface RetentionState {
  isFirstVisit: boolean;
  mathMode: MathMode;
  xp: number;
  weeklyLeagueXp: number;
  leagueTier: LeagueTier;
  gems: number;
  streakCount: number;
  nebulaShields: number; // 0 to 2
  lastActiveDate: string | null; // YYYY-MM-DD local date
  charges: number; // 0 to 5
  xpBoostExpiresAt: number | null; // Epoch ms
  completedNodeIds: string[];
  /** Tracks which modes ('intuition' | 'deep_dive') have been mastered per node ID. */
  completedModes: Record<string, MathMode[]>;
  missedConcepts: string[]; // Node IDs missed, used for Charge Calibration Review
  dailyQuests: DailyQuest[];
  soundEnabled: boolean;
  // ---- bookkeeping for date-aware resets ----
  questDate: string | null; // day the current quests belong to
  dailySkyDate: string | null; // last day Daily Sky was completed
  leagueWeekId: string | null; // Monday (YYYY-MM-DD) of the current league week
  brokenStreak: { count: number; date: string } | null; // repairable for the day it broke
  notices: Notice[];
  bestStreak: number;
}

export type Notice =
  | { kind: 'shield_used'; shields: number; id: string }
  | { kind: 'streak_broken'; lost: number; id: string }
  | { kind: 'league_result'; result: 'promoted' | 'demoted' | 'stayed'; tier: LeagueTier; rank: number; id: string };

export const MAX_CHARGES = 5;
export const MAX_SHIELDS = 2;
export const SHIELD_COST = 50;
export const BOOST_COST = 30;
export const BOOST_MS = 10 * 60 * 1000;
export const STORAGE_KEY = 'addysky.retention.v1';
/** Pre-rebrand (AstraCase) identifiers, still read so existing saves and backups keep working. */
export const LEGACY_STORAGE_KEY = 'astracase.retention.v1';
const BACKUP_APP_NAMES: unknown[] = ['AddySky', 'AstraCase'];
export const TIERS: LeagueTier[] = ['Protostar', 'Main Sequence', 'Blue Supergiant', 'Pulsar'];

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

export function weekStart(d: Date = new Date()): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (s.getDay() + 6) % 7; // Monday = 0
  s.setDate(s.getDate() - dow);
  return s;
}

export function weekId(d: Date = new Date()): string {
  return dateKey(weekStart(d));
}

/** 0 → Monday 00:00, 1 → next Monday 00:00 */
export function weekProgress(d: Date = new Date()): number {
  const start = weekStart(d).getTime();
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return Math.min(1, Math.max(0, (d.getTime() - start) / (end.getTime() - start)));
}

export function msUntilWeekEnd(d: Date = new Date()): number {
  const end = weekStart(d);
  end.setDate(end.getDate() + 7);
  return end.getTime() - d.getTime();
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
  { id: 'solve_4_charges', label: 'Solve with 4+ Charges left', target: 1, gemReward: 10 },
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
    weeklyLeagueXp: 0,
    leagueTier: 'Protostar',
    gems: 40,
    streakCount: 0,
    nebulaShields: 1,
    lastActiveDate: null,
    charges: MAX_CHARGES,
    xpBoostExpiresAt: null,
    completedNodeIds: [],
    completedModes: {},
    missedConcepts: [],
    dailyQuests: questsForDay(today),
    soundEnabled: true,
    questDate: today,
    dailySkyDate: null,
    leagueWeekId: weekId(now),
    brokenStreak: null,
    notices: [],
    bestStreak: 0,
  };
}

export function sanitizeLoadedState(parsed: Partial<RetentionState>, now: Date = new Date()): RetentionState {
  const base = createInitialState(now);
  const completedNodeIds = Array.isArray(parsed.completedNodeIds)
    ? parsed.completedNodeIds.filter((id): id is string => typeof id === 'string')
    : [];
  const rawModes =
    parsed.completedModes && typeof parsed.completedModes === 'object' && !Array.isArray(parsed.completedModes)
      ? parsed.completedModes
      : {};
  const completedModes: Record<string, MathMode[]> = {};
  for (const [k, v] of Object.entries(rawModes)) {
    if (Array.isArray(v)) {
      const clean = v.filter((m): m is MathMode => m === 'intuition' || m === 'deep_dive');
      if (clean.length > 0) completedModes[k] = Array.from(new Set(clean));
    }
  }
  // Backfill older saves that recorded completedNodeIds before completedModes existed.
  for (const id of completedNodeIds) {
    if (!completedModes[id] || completedModes[id].length === 0) {
      completedModes[id] = [parsed.mathMode === 'deep_dive' ? 'deep_dive' : 'intuition'];
    }
  }
  const leagueTier = TIERS.includes(parsed.leagueTier as LeagueTier) ? (parsed.leagueTier as LeagueTier) : base.leagueTier;
  const mathMode: MathMode = parsed.mathMode === 'deep_dive' ? 'deep_dive' : 'intuition';
  return {
    ...base,
    ...parsed,
    mathMode,
    leagueTier,
    xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.round(parsed.xp)) : base.xp,
    weeklyLeagueXp:
      typeof parsed.weeklyLeagueXp === 'number' && Number.isFinite(parsed.weeklyLeagueXp)
        ? Math.max(0, Math.round(parsed.weeklyLeagueXp))
        : base.weeklyLeagueXp,
    gems: typeof parsed.gems === 'number' && Number.isFinite(parsed.gems) ? Math.max(0, Math.round(parsed.gems)) : base.gems,
    streakCount:
      typeof parsed.streakCount === 'number' && Number.isFinite(parsed.streakCount) ? Math.max(0, Math.round(parsed.streakCount)) : base.streakCount,
    bestStreak:
      typeof parsed.bestStreak === 'number' && Number.isFinite(parsed.bestStreak) ? Math.max(0, Math.round(parsed.bestStreak)) : base.bestStreak,
    nebulaShields:
      typeof parsed.nebulaShields === 'number' && Number.isFinite(parsed.nebulaShields)
        ? Math.max(0, Math.min(MAX_SHIELDS, Math.round(parsed.nebulaShields)))
        : base.nebulaShields,
    charges:
      typeof parsed.charges === 'number' && Number.isFinite(parsed.charges)
        ? Math.max(0, Math.min(MAX_CHARGES, Math.round(parsed.charges)))
        : base.charges,
    completedNodeIds,
    completedModes,
    missedConcepts: Array.isArray(parsed.missedConcepts)
      ? parsed.missedConcepts.filter((id): id is string => typeof id === 'string').slice(-12)
      : [],
    dailyQuests: Array.isArray(parsed.dailyQuests) && parsed.dailyQuests.length > 0 ? parsed.dailyQuests : base.dailyQuests,
    notices: Array.isArray(parsed.notices) ? parsed.notices : [],
  };
}

export function loadState(): RetentionState {
  const base = createInitialState();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<RetentionState>;
    return sanitizeLoadedState(parsed);
  } catch {
    return base;
  }
}

export function exportStateJson(s: RetentionState): string {
  return JSON.stringify(
    {
      app: 'AddySky',
      version: 1,
      exportedAt: new Date().toISOString(),
      state: s,
    },
    null,
    2,
  );
}

export function importStateJson(
  raw: string,
  now: Date = new Date(),
): { ok: true; state: RetentionState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'Backup file is not a valid JSON object.' };
    const candidate =
      BACKUP_APP_NAMES.includes(parsed.app) && parsed.state && typeof parsed.state === 'object'
        ? (parsed.state as Partial<RetentionState>)
        : 'completedNodeIds' in parsed || 'xp' in parsed
          ? (parsed as Partial<RetentionState>)
          : null;
    if (!candidate) return { ok: false, error: 'This does not look like an AddySky save backup.' };
    const sanitized = rollover(sanitizeLoadedState(candidate, now), now);
    return { ok: true, state: sanitized };
  } catch {
    return { ok: false, error: 'Could not read JSON — check that the full backup text was pasted.' };
  }
}

export function saveState(s: RetentionState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked (private mode) — progress stays in memory */
  }
}

/* ------------------------------ league logic ----------------------------- */

const PEER_NAMES = [
  'Maya R.', 'Diego Alvarez', 'Priya K.', 'Leo Okafor', 'Hana S.', 'nova.kai', 'Sam Tran', 'Inès M.',
  'Jonah B.', 'Aisha Bello', 'Tomás P.', 'Wren', 'Yuki A.', 'Elif D.', 'Marcus Lee', 'Zara Patel',
  'Kofi Mensah', 'Lena V.', 'Ravi S.', 'Chloe W.', 'Mateo G.', 'Sofia N.', 'Arjun', 'Freya L.',
  'Noah K.', 'Amara O.', 'Felix H.', 'Mina J.',
];

const TIER_MULT: Record<LeagueTier, number> = {
  Protostar: 1,
  'Main Sequence': 1.45,
  'Blue Supergiant': 2.05,
  Pulsar: 2.8,
};

export interface LeagueEntry {
  id: string;
  name: string;
  xp: number;
  isUser: boolean;
  isRival: boolean;
  hue: number;
}

/**
 * 14 seeded peers. Each has a weekly XP target; their visible XP grows with the fraction of the
 * week elapsed (with a little daily jitter) so the board feels alive. One peer is the "rival" who
 * stays just ahead of the user until the user puts in a strong week.
 */
export function leagueBoard(tier: LeagueTier, wk: string, userXp: number, progress: number): LeagueEntry[] {
  const rng = mulberry32(hashString(`league:${tier}:${wk}`));
  const names = [...PEER_NAMES];
  const mult = TIER_MULT[tier];
  const peers: LeagueEntry[] = [];
  const dayIdx = Math.floor(progress * 7);
  for (let i = 0; i < 14; i++) {
    const name = names.splice(Math.floor(rng() * names.length), 1)[0];
    const weeklyTarget = Math.round((40 + Math.pow(rng(), 1.6) * 560) * mult);
    const pace = 0.75 + rng() * 0.5; // early birds vs weekend crammers
    const curve = Math.min(1, Math.pow(progress, pace));
    const jitter = 1 + (mulberry32(hashString(`${wk}:${name}:${dayIdx}`))() - 0.5) * 0.08;
    peers.push({
      id: `peer-${i}`,
      name,
      xp: Math.max(0, Math.round(weeklyTarget * curve * jitter)),
      isUser: false,
      isRival: false,
      hue: Math.floor(rng() * 360),
    });
  }
  // Rival: always an achievable step ahead, capped so a strong week overtakes them.
  const rivalIdx = Math.floor(rng() * 14);
  const rivalCeiling = Math.round((120 + 260 * progress) * mult);
  const gap = 8 + Math.floor(rng() * 22);
  const rival = peers[rivalIdx];
  rival.isRival = true;
  rival.xp = userXp + gap <= rivalCeiling ? userXp + gap : rivalCeiling;
  const all: LeagueEntry[] = [...peers, { id: 'me', name: 'You', xp: userXp, isUser: true, isRival: false, hue: 45 }];
  all.sort((a, b) => b.xp - a.xp || (a.isUser ? -1 : b.isUser ? 1 : 0));
  return all;
}

/* -------------------------------- rollover ------------------------------- */

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Bring a persisted state up to date with the current clock: new-day quest reset, charge refill,
 * streak shields / breaks, and weekly league promotion/demotion.
 */
export function rollover(s: RetentionState, now: Date = new Date()): RetentionState {
  const today = dateKey(now);
  let next = s;

  // --- new day: fresh quests + full charges
  if (next.questDate !== today) {
    next = { ...next, questDate: today, dailyQuests: questsForDay(today), charges: MAX_CHARGES };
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

  // --- weekly league
  const wk = weekId(now);
  if (next.leagueWeekId !== wk) {
    if (next.leagueWeekId) {
      const board = leagueBoard(next.leagueTier, next.leagueWeekId, next.weeklyLeagueXp, 1);
      const rank = board.findIndex((e) => e.isUser) + 1;
      const idx = TIERS.indexOf(next.leagueTier);
      let tier = next.leagueTier;
      let result: 'promoted' | 'demoted' | 'stayed' = 'stayed';
      if (rank <= 3 && idx < TIERS.length - 1) {
        tier = TIERS[idx + 1];
        result = 'promoted';
      } else if (rank >= 13 && idx > 0) {
        tier = TIERS[idx - 1];
        result = 'demoted';
      }
      next = {
        ...next,
        leagueTier: tier,
        notices: [...next.notices, { kind: 'league_result', result, tier, rank, id: uid() }],
      };
    }
    next = { ...next, leagueWeekId: wk, weeklyLeagueXp: 0 };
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
  const state = bumpQuest({ ...s, xp: s.xp + gained, weeklyLeagueXp: s.weeklyLeagueXp + gained }, 'earn_xp', gained);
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
  firstModeClear: boolean;
  bothModesMastered: boolean;
  mode: MathMode;
}

export function completeInvestigation(
  s: RetentionState,
  nodeId: string,
  xpReward: number,
  isSpectra: boolean,
  mode: MathMode = s.mathMode,
): { state: RetentionState; summary: CompletionSummary } {
  const firstClear = !s.completedNodeIds.includes(nodeId);
  const existingModes = s.completedModes[nodeId] ?? [];
  const firstModeClear = !existingModes.includes(mode);
  const nextNodeModes: MathMode[] = firstModeClear ? [...existingModes, mode] : existingModes;
  const bothModesMastered = nextNodeModes.includes('intuition') && nextNodeModes.includes('deep_dive');
  const questsBefore = s.dailyQuests;
  const base = firstClear ? xpReward : firstModeClear ? Math.round(xpReward * 0.75) : Math.round(xpReward / 2);
  let { state, gained } = awardXp(s, base);
  const gemsGained = firstClear ? 10 : firstModeClear ? 8 : 3;
  state = {
    ...state,
    gems: state.gems + gemsGained,
    completedNodeIds: firstClear ? [...state.completedNodeIds, nodeId] : state.completedNodeIds,
    completedModes: { ...state.completedModes, [nodeId]: nextNodeModes },
    missedConcepts: state.missedConcepts,
  };
  state = bumpQuest(state, 'complete_investigation');
  state = bumpQuest(state, 'correct_answers');
  if (s.charges >= 4) state = bumpQuest(state, 'solve_4_charges');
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
      firstModeClear,
      bothModesMastered,
      mode,
    },
  };
}

export function loseCharge(s: RetentionState, nodeId: string): RetentionState {
  const missed = s.missedConcepts.includes(nodeId) ? s.missedConcepts : [...s.missedConcepts, nodeId].slice(-12);
  return { ...s, charges: Math.max(0, s.charges - 1), missedConcepts: missed };
}

export function restoreCharges(s: RetentionState, conceptId: string | null): RetentionState {
  return {
    ...s,
    charges: MAX_CHARGES,
    missedConcepts: conceptId ? s.missedConcepts.filter((c) => c !== conceptId) : s.missedConcepts,
  };
}

export function finishFirstVisit(s: RetentionState): RetentionState {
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

export function awardSpireReward(
  s: RetentionState,
  baseXp: number,
  gemsGained: number,
): { state: RetentionState; xpGained: number; gemsGained: number; streakExtended: boolean } {
  const { state: xpState, gained } = awardXp(s, baseXp);
  const withGems: RetentionState = { ...xpState, gems: xpState.gems + gemsGained };
  const act = recordActivity(withGems);
  return { state: act.state, xpGained: gained, gemsGained, streakExtended: act.extended };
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
