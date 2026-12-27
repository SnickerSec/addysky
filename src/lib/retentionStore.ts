import type { MathMode } from '@/data/curriculum';
import { isValidRun } from '@/lib/spire/validRun';
import type { SpireBackupData, SpireCareer } from '@/lib/spire/types';
import { notifyProgressSaved } from '@/lib/saveEvents';
import { sanitizeProfile, type PlayerProfile } from '@/lib/profile';
import {
  BOOSTER_PACKS,
  GEMS_PER_CARD,
  PAID_WINS_PER_DAY,
  WIN_GEMS,
  cardsInNextPack,
  drawPack,
  emptyCollection,
  sanitizeCollection,
  type CardCounts,
  type ClashCollection,
} from '@/lib/clash';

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
  /** Days the player practised, oldest first, for the activity calendar. Keeps the last ACTIVITY_DAYS days. */
  activeDays: string[];
  /** Missed days a Nebula Shield covered, oldest first. */
  shieldedDays: string[];
  xpBoostExpiresAt: number | null; // Epoch ms
  completedNodeIds: string[];
  /** Which levels ('intuition' | 'class' | 'deep_dive') have been solved per node ID. */
  completedModes: Record<string, MathMode[]>;
  missedConcepts: string[]; // Node IDs missed, used to prioritise review questions
  dailyQuests: DailyQuest[];
  soundEnabled: boolean;
  // ---- bookkeeping for date-aware resets ----
  questDate: string | null; // day the current quests belong to
  dailySkyDate: string | null; // last day Daily Sky was completed
  brokenStreak: { count: number; date: string } | null; // repairable for the day it broke
  notices: Notice[];
  bestStreak: number;
  /** Optional nickname and icon, shown only to the player. */
  profile: PlayerProfile | null;
  /** Astral Clash cards from booster packs, and the decks built with them. */
  clash: ClashCollection;
  /** The latest answer to each course-guide practice question, by question ID. */
  practice: Record<string, PracticeAnswer>;
  /** Textbook readings opened from the app or marked as read, by OpenStax reading slug. */
  readings: Record<string, ReadingProgress>;
  /** AY 102 lab activities on /course/labs, by activity ID, once a round has been checked. */
  labs: Record<string, LabResult>;
}

export interface LabResult {
  /** When a round was last checked, epoch ms. */
  doneAt: number;
  /** Whether any round has been answered completely right. */
  allRight: boolean;
}

const MAX_LABS = 50;

export interface ReadingProgress {
  /** When the reading was last opened from the app, epoch ms. Opening alone doesn't mark it read. */
  openedAt: number | null;
  /** Ticked by the player. */
  read: boolean;
  /** When `read` was last changed, so two devices keep the newer choice. */
  readChangedAt: number | null;
}

export const MAX_READINGS = 500;

export interface PracticeAnswer {
  right: boolean;
  /** Epoch ms, so two devices' answers can be merged by keeping the newer one. */
  at: number;
  /**
   * How many reviews in a row were right, each after its gap had passed; sets the next gap in
   * REVIEW_GAP_DAYS. Left out for 1, which is also what answers saved before reviews existed mean.
   */
  step?: number;
}

/** Days until a question comes back: after a first right answer, a second, and so on. */
export const REVIEW_GAP_DAYS = [3, 7, 16, 35, 75] as const;

/** The first day an answered question should be asked again. Wrong answers come back the next day. */
export function reviewDueDay(a: PracticeAnswer): string {
  const gap = a.right ? REVIEW_GAP_DAYS[Math.min(a.step ?? 1, REVIEW_GAP_DAYS.length) - 1] : 1;
  return shiftKey(dateKey(new Date(a.at)), gap);
}

export const isReviewDue = (a: PracticeAnswer, now: Date = new Date()): boolean => reviewDueDay(a) <= dateKey(now);

/** More than the question bank holds, so a damaged save can't grow without limit. */
export const MAX_PRACTICE_ANSWERS = 1000;

export type Notice =
  | { kind: 'shield_used'; shields: number; id: string }
  | { kind: 'streak_broken'; lost: number; id: string };

export const MAX_SHIELDS = 2;
export const SHIELD_COST = 50;
export const BOOST_COST = 30;
export const BOOST_MS = 10 * 60 * 1000;
/** How many days of activity history a save keeps. */
export const ACTIVITY_DAYS = 400;
export const STORAGE_KEY = 'addysky.retention.v1';
/** Pre-rebrand (AstraCase) identifiers, still read so existing saves and backups keep working. */
export const LEGACY_STORAGE_KEY = 'astracase.retention.v1';
const BACKUP_APP_NAMES: unknown[] = ['AddySky', 'AstraCase'];
const MATH_MODES: MathMode[] = ['intuition', 'class', 'deep_dive'];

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
  { id: 'spire_combats', label: 'Win 2 Starspire sectors', target: 2, gemReward: 15 },
  { id: 'spire_cards', label: 'Play 12 Starspire cards', target: 12, gemReward: 10 },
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
    mathMode: 'class',
    xp: 0,
    gems: 40,
    streakCount: 0,
    nebulaShields: 1,
    lastActiveDate: null,
    activeDays: [],
    shieldedDays: [],
    xpBoostExpiresAt: null,
    completedNodeIds: [],
    completedModes: {},
    missedConcepts: [],
    dailyQuests: questsForDay(today),
    soundEnabled: true,
    questDate: today,
    dailySkyDate: null,
    brokenStreak: null,
    notices: [],
    bestStreak: 0,
    profile: null,
    clash: emptyCollection(),
    practice: {},
    readings: {},
    labs: {},
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const asDate = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

function isQuest(q: unknown): q is DailyQuest {
  return (
    isObject(q) &&
    typeof q.id === 'string' &&
    typeof q.label === 'string' &&
    typeof q.claimed === 'boolean' &&
    [q.target, q.progress, q.gemReward].every(Number.isFinite)
  );
}

function isNotice(n: unknown): n is Notice {
  if (!isObject(n) || typeof n.id !== 'string') return false;
  return (n.kind === 'shield_used' && Number.isFinite(n.shields)) || (n.kind === 'streak_broken' && Number.isFinite(n.lost));
}

/** Sorted, de-duplicated day keys, trimmed to the last ACTIVITY_DAYS days. */
export function cleanDays(days: unknown, now: Date = new Date()): string[] {
  if (!Array.isArray(days)) return [];
  const today = dateKey(now);
  const oldest = shiftKey(today, -(ACTIVITY_DAYS - 1));
  const keep = days.filter((d): d is string => asDate(d) !== null && d >= oldest && d <= today);
  return Array.from(new Set(keep)).sort();
}

/**
 * Saves from before the activity calendar know only the current streak, so fill in its days.
 * Some of them may have been covered by a shield rather than played; there is no way to tell.
 */
function backfillStreakDays(streakCount: number, lastActiveDate: string | null): string[] {
  if (!lastActiveDate || streakCount <= 0) return [];
  const n = Math.min(streakCount, ACTIVITY_DAYS);
  return Array.from({ length: n }, (_, i) => shiftKey(lastActiveDate, i - n + 1));
}

export function sanitizePractice(raw: unknown): Record<string, PracticeAnswer> {
  if (!isObject(raw)) return {};
  const ok = Object.entries(raw).filter(
    (e): e is [string, PracticeAnswer] =>
      e[0].length <= 80 && isObject(e[1]) && typeof e[1].right === 'boolean' && Number.isFinite(e[1].at),
  );
  const clean = ({ right, at, step }: PracticeAnswer): PracticeAnswer =>
    right && Number.isInteger(step) && step! > 1 ? { right, at, step: Math.min(step!, REVIEW_GAP_DAYS.length) } : { right, at };
  // Keep the newest answers if there are too many.
  ok.sort((a, b) => b[1].at - a[1].at);
  return Object.fromEntries(ok.slice(0, MAX_PRACTICE_ANSWERS).map(([id, a]) => [id, clean(a)]));
}

const asTime = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

export function sanitizeReadings(raw: unknown): Record<string, ReadingProgress> {
  if (!isObject(raw)) return {};
  const out: Array<[string, ReadingProgress]> = [];
  for (const [slug, r] of Object.entries(raw)) {
    if (slug.length > 120 || !isObject(r)) continue;
    const entry = { openedAt: asTime(r.openedAt), read: r.read === true, readChangedAt: asTime(r.readChangedAt) };
    if (entry.openedAt !== null || entry.readChangedAt !== null) out.push([slug, entry]);
  }
  const latest = (r: ReadingProgress) => Math.max(r.openedAt ?? 0, r.readChangedAt ?? 0);
  out.sort((a, b) => latest(b[1]) - latest(a[1]));
  return Object.fromEntries(out.slice(0, MAX_READINGS));
}

/** The latest open from either device, and the newer read/unread choice. */
export function mergeReadings(
  a: Record<string, ReadingProgress>,
  b: Record<string, ReadingProgress>,
): Record<string, ReadingProgress> {
  const out = { ...a };
  for (const [slug, r] of Object.entries(b)) {
    const mine = out[slug];
    if (!mine) {
      out[slug] = r;
      continue;
    }
    const newerChoice = (r.readChangedAt ?? 0) > (mine.readChangedAt ?? 0) ? r : mine;
    out[slug] = {
      openedAt: Math.max(mine.openedAt ?? 0, r.openedAt ?? 0) || null,
      read: newerChoice.read,
      readChangedAt: newerChoice.readChangedAt,
    };
  }
  return sanitizeReadings(out);
}

export function sanitizeLabs(raw: unknown): Record<string, LabResult> {
  if (!isObject(raw)) return {};
  const ok: Array<[string, LabResult]> = [];
  for (const [id, r] of Object.entries(raw)) {
    const doneAt = isObject(r) ? asTime(r.doneAt) : null;
    if (id.length <= 40 && isObject(r) && doneAt !== null) ok.push([id, { doneAt, allRight: r.allRight === true }]);
  }
  return Object.fromEntries(ok.sort((a, b) => b[1].doneAt - a[1].doneAt).slice(0, MAX_LABS));
}

/** A lab done on either device is done, and right on either is right. */
export function mergeLabs(a: Record<string, LabResult>, b: Record<string, LabResult>): Record<string, LabResult> {
  const out = { ...a };
  for (const [id, r] of Object.entries(b)) {
    const mine = out[id];
    out[id] = mine ? { doneAt: Math.max(mine.doneAt, r.doneAt), allRight: mine.allRight || r.allRight } : r;
  }
  return sanitizeLabs(out);
}

/** Keeps the newer answer to each question. */
export function mergePractice(a: Record<string, PracticeAnswer>, b: Record<string, PracticeAnswer>): Record<string, PracticeAnswer> {
  const out = { ...a };
  for (const [id, ans] of Object.entries(b)) if (!out[id] || ans.at > out[id].at) out[id] = ans;
  return sanitizePractice(out);
}

/** Repairs a saved state field by field, so one damaged value can't crash the app or cost the rest. */
export function sanitizeLoadedState(parsed: Partial<RetentionState>, now: Date = new Date()): RetentionState {
  const base = createInitialState(now);
  const completedNodeIds = Array.isArray(parsed.completedNodeIds)
    ? parsed.completedNodeIds.filter((id): id is string => typeof id === 'string')
    : [];
  const rawModes =
    parsed.completedModes && typeof parsed.completedModes === 'object' && !Array.isArray(parsed.completedModes)
      ? parsed.completedModes
      : {};
  const savedMode = MATH_MODES.find((m) => m === parsed.mathMode);
  const completedModes: Record<string, MathMode[]> = {};
  for (const [k, v] of Object.entries(rawModes)) {
    if (Array.isArray(v)) {
      const clean = v.filter((m): m is MathMode => MATH_MODES.includes(m));
      if (clean.length > 0) completedModes[k] = Array.from(new Set(clean));
    }
  }
  // Backfill older saves that recorded completedNodeIds before completedModes existed.
  for (const id of completedNodeIds) {
    if (!completedModes[id] || completedModes[id].length === 0) {
      completedModes[id] = [savedMode ?? 'intuition'];
    }
  }
  // Saves from before the league and charges were removed may still carry their notices and quest.
  const dailyQuests = Array.isArray(parsed.dailyQuests) ? parsed.dailyQuests.filter((q) => isQuest(q) && q.id !== 'solve_4_charges') : [];
  return {
    ...base,
    ...parsed,
    profile: sanitizeProfile(parsed.profile),
    clash: sanitizeCollection(parsed.clash),
    practice: sanitizePractice(parsed.practice),
    readings: sanitizeReadings(parsed.readings),
    labs: sanitizeLabs(parsed.labs),
    mathMode: savedMode ?? base.mathMode,
    xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.round(parsed.xp)) : base.xp,
    gems: typeof parsed.gems === 'number' && Number.isFinite(parsed.gems) ? Math.max(0, Math.round(parsed.gems)) : base.gems,
    streakCount:
      typeof parsed.streakCount === 'number' && Number.isFinite(parsed.streakCount) ? Math.max(0, Math.round(parsed.streakCount)) : base.streakCount,
    bestStreak:
      typeof parsed.bestStreak === 'number' && Number.isFinite(parsed.bestStreak) ? Math.max(0, Math.round(parsed.bestStreak)) : base.bestStreak,
    nebulaShields:
      typeof parsed.nebulaShields === 'number' && Number.isFinite(parsed.nebulaShields)
        ? Math.max(0, Math.min(MAX_SHIELDS, Math.round(parsed.nebulaShields)))
        : base.nebulaShields,
    completedNodeIds,
    completedModes,
    missedConcepts: Array.isArray(parsed.missedConcepts)
      ? parsed.missedConcepts.filter((id): id is string => typeof id === 'string').slice(-12)
      : [],
    dailyQuests: dailyQuests.length > 0 ? dailyQuests : base.dailyQuests,
    notices: Array.isArray(parsed.notices) ? parsed.notices.filter(isNotice) : [],
    isFirstVisit: typeof parsed.isFirstVisit === 'boolean' ? parsed.isFirstVisit : base.isFirstVisit,
    soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : base.soundEnabled,
    lastActiveDate: asDate(parsed.lastActiveDate),
    activeDays: cleanDays(
      parsed.activeDays === undefined ? backfillStreakDays(Number(parsed.streakCount) || 0, asDate(parsed.lastActiveDate)) : parsed.activeDays,
      now,
    ),
    shieldedDays: cleanDays(parsed.shieldedDays, now),
    questDate: asDate(parsed.questDate),
    dailySkyDate: asDate(parsed.dailySkyDate),
    xpBoostExpiresAt: Number.isFinite(parsed.xpBoostExpiresAt) ? (parsed.xpBoostExpiresAt as number) : null,
    brokenStreak:
      isObject(parsed.brokenStreak) && Number.isFinite(parsed.brokenStreak.count) && asDate(parsed.brokenStreak.date)
        ? parsed.brokenStreak
        : null,
  };
}

export function loadState(base: RetentionState = createInitialState()): RetentionState {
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

export function sanitizeSpireBackup(raw: unknown): SpireBackupData | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const rawCareer = obj.career && typeof obj.career === 'object' ? (obj.career as Partial<SpireCareer>) : null;
  const career: SpireCareer = {
    runsPlayed:
      typeof rawCareer?.runsPlayed === 'number' && Number.isFinite(rawCareer.runsPlayed)
        ? Math.max(0, Math.round(rawCareer.runsPlayed))
        : 0,
    wins:
      typeof rawCareer?.wins === 'number' && Number.isFinite(rawCareer.wins)
        ? Math.max(0, Math.round(rawCareer.wins))
        : 0,
    bestFloor:
      typeof rawCareer?.bestFloor === 'number' && Number.isFinite(rawCareer.bestFloor)
        ? Math.max(0, Math.min(8, Math.round(rawCareer.bestFloor)))
        : 0,
    ...(typeof rawCareer?.maxAscensionUnlocked === 'number' && Number.isFinite(rawCareer.maxAscensionUnlocked)
      ? { maxAscensionUnlocked: Math.max(0, Math.min(5, Math.round(rawCareer.maxAscensionUnlocked))) }
      : {}),
    ...(typeof rawCareer?.dailyWins === 'number' && Number.isFinite(rawCareer.dailyWins)
      ? { dailyWins: Math.max(0, Math.round(rawCareer.dailyWins)) }
      : {}),
    ...(typeof rawCareer?.lastDailyCompletedDate === 'string'
      ? { lastDailyCompletedDate: rawCareer.lastDailyCompletedDate }
      : {}),
    ...(Array.isArray(rawCareer?.seenCardIds)
      ? { seenCardIds: rawCareer.seenCardIds.filter((id): id is string => typeof id === 'string') }
      : {}),
    ...(Array.isArray(rawCareer?.seenRelicIds)
      ? { seenRelicIds: rawCareer.seenRelicIds.filter((id): id is string => typeof id === 'string') }
      : {}),
  };
  const candidateRun = obj.activeRun;
  const activeRun = isValidRun(candidateRun) ? candidateRun : null;
  return { career, activeRun };
}

export function exportStateJson(s: RetentionState, spire?: SpireBackupData): string {
  return JSON.stringify(
    {
      app: 'AddySky',
      version: 2,
      exportedAt: new Date().toISOString(),
      state: s,
      ...(spire ? { spire } : {}),
    },
    null,
    2,
  );
}

export function importStateJson(
  raw: string,
  now: Date = new Date(),
): { ok: true; state: RetentionState; spire?: SpireBackupData } | { ok: false; error: string } {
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
    const spire = sanitizeSpireBackup(parsed.spire);
    return spire ? { ok: true, state: sanitized, spire } : { ok: true, state: sanitized };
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
  notifyProgressSaved();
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
          shieldedDays: cleanDays(
            [...next.shieldedDays, ...Array.from({ length: missed }, (_, i) => shiftKey(next.lastActiveDate as string, i + 1))],
            now,
          ),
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
  if (!s.activeDays.includes(today)) s = { ...s, activeDays: cleanDays([...s.activeDays, today], now) };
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

/** A case is mastered once it has been solved at two different levels. */
export function isMastered(modes: MathMode[] = []): boolean {
  return new Set(modes).size >= 2;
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
  mastered: boolean;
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
  const mastered = isMastered(nextNodeModes);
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
      mastered,
      mode,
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

/**
 * Remembers the answer to one practice question. Doesn't count as the day's practice on its own.
 * A right answer lengthens the gap only when the question was due: repeating a set straight away
 * doesn't show it will be remembered. A wrong answer starts the gaps over.
 */
export function recordPracticeAnswer(s: RetentionState, questionId: string, right: boolean, now: Date = new Date()): RetentionState {
  const prev = s.practice[questionId];
  const step = right && prev?.right ? (prev.step ?? 1) + (isReviewDue(prev, now) ? 1 : 0) : 1;
  return { ...s, practice: sanitizePractice({ ...s.practice, [questionId]: { right, at: now.getTime(), step } }) };
}

/** A lab activity round was checked. Like an investigation, it counts as studying today. */
export function recordLabDone(
  s: RetentionState,
  id: string,
  allRight: boolean,
  now: Date = new Date(),
): { state: RetentionState; streakExtended: boolean } {
  const prev = s.labs[id];
  const labs = sanitizeLabs({ ...s.labs, [id]: { doneAt: now.getTime(), allRight: allRight || !!prev?.allRight } });
  const act = recordActivity({ ...s, labs }, now);
  return { state: act.state, streakExtended: act.extended };
}

export function recordReadingOpened(s: RetentionState, slug: string, now: Date = new Date()): RetentionState {
  const prev = s.readings[slug] ?? { openedAt: null, read: false, readChangedAt: null };
  return { ...s, readings: sanitizeReadings({ ...s.readings, [slug]: { ...prev, openedAt: now.getTime() } }) };
}

export function setReadingRead(s: RetentionState, slug: string, read: boolean, now: Date = new Date()): RetentionState {
  const prev = s.readings[slug] ?? { openedAt: null, read: false, readChangedAt: null };
  return { ...s, readings: sanitizeReadings({ ...s.readings, [slug]: { ...prev, read, readChangedAt: now.getTime() } }) };
}

/** Finishing a practice set counts as studying today, like the Daily Sky. */
export function finishPracticeSet(s: RetentionState, now: Date = new Date()): { state: RetentionState; streakExtended: boolean } {
  const act = recordActivity(s, now);
  return { state: act.state, streakExtended: act.extended };
}

export interface ActivitySummary {
  /** Days practised in the last 30 days, today included. */
  last30: number;
  /** Days practised in the last 365 days, today included. */
  lastYear: number;
  activeToday: boolean;
}

export function activitySummary(s: RetentionState, now: Date = new Date()): ActivitySummary {
  const today = dateKey(now);
  const since = (days: number) => {
    const from = shiftKey(today, -(days - 1));
    return s.activeDays.filter((d) => d >= from && d <= today).length;
  };
  return { last30: since(30), lastYear: since(365), activeToday: s.activeDays.includes(today) };
}

/** Day keys for the last `weeks` weeks, Sunday to Saturday, ending with the current week. */
export function calendarWeeks(weeks: number, now: Date = new Date()): string[] {
  const start = shiftKey(dateKey(now), -(now.getDay() + (weeks - 1) * 7));
  return Array.from({ length: weeks * 7 }, (_, i) => shiftKey(start, i));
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

/** Buys and opens an Astral Clash booster pack. Null if it costs too much or has nothing left to give. */
export function buyClashPack(
  s: RetentionState,
  packId: string,
  rng?: () => number,
): { state: RetentionState; cards: string[] } | null {
  const pack = BOOSTER_PACKS.find((p) => p.id === packId);
  if (!pack) return null;
  const price = cardsInNextPack(pack, s.clash.cards) * GEMS_PER_CARD;
  if (price === 0 || s.gems < price) return null;
  const cards = drawPack(pack, s.clash.cards, rng);
  const owned = { ...s.clash.cards };
  for (const id of cards) owned[id] = (owned[id] ?? 0) + 1;
  return {
    state: { ...s, gems: s.gems - price, clash: { ...s.clash, cards: owned, packsOpened: s.clash.packsOpened + 1 } },
    cards,
  };
}

/** Records an Astral Clash win. The first few each day pay gems; none give XP or count as study. */
export function recordClashWin(
  s: RetentionState,
  now: Date = new Date(),
): { state: RetentionState; gems: number; paidWinsLeft: number } {
  const today = dateKey(now);
  const paid = s.clash.paidDate === today ? s.clash.paidWins : 0;
  const clash = { ...s.clash, wins: s.clash.wins + 1 };
  if (paid >= PAID_WINS_PER_DAY) return { state: { ...s, clash }, gems: 0, paidWinsLeft: 0 };
  return {
    state: { ...s, gems: s.gems + WIN_GEMS, clash: { ...clash, paidDate: today, paidWins: paid + 1 } },
    gems: WIN_GEMS,
    paidWinsLeft: PAID_WINS_PER_DAY - paid - 1,
  };
}

/** Saves the player's version of a starter deck. Null goes back to the starter. */
export function setClashDeck(s: RetentionState, deckId: string, list: CardCounts | null): RetentionState {
  const { [deckId]: _old, ...others } = s.clash.decks;
  return { ...s, clash: sanitizeCollection({ ...s.clash, decks: list ? { ...others, [deckId]: list } : others }) };
}

export function awardSpireReward(
  s: RetentionState,
  baseXp: number,
  gemsGained: number,
  combatsWon = 1,
): { state: RetentionState; xpGained: number; gemsGained: number; streakExtended: boolean } {
  const { state: xpState, gained } = awardXp(s, baseXp);
  let next: RetentionState = { ...xpState, gems: xpState.gems + gemsGained };
  if (combatsWon > 0) next = bumpQuest(next, 'spire_combats', combatsWon);
  const act = recordActivity(next);
  return { state: act.state, xpGained: gained, gemsGained, streakExtended: act.extended };
}

export function recordSpireCardPlayed(s: RetentionState, count = 1): RetentionState {
  if (count <= 0) return s;
  return bumpQuest(s, 'spire_cards', count);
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
