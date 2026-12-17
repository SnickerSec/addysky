import {
  cleanDays,
  createInitialState,
  mergePractice,
  mergeReadings,
  mergeLabs,
  dateKey,
  recordActivity,
  rollover,
  sanitizeLoadedState,
  sanitizeSpireBackup,
  type DailyQuest,
  type MathMode,
  type RetentionState,
} from '@/lib/retentionStore';
import type { SpireBackupData, SpireCareer, SpireRun } from '@/lib/spire/types';

/** Everything that is saved online: game progress only. Shared by the browser and the server. */
export interface ProgressSave {
  state: RetentionState;
  spire: SpireBackupData;
}

/** Browsers refuse to send more than 64 KB while a page closes; a normal save is far smaller. */
export const MAX_SAVE_BYTES = 256 * 1024;

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Validates an untrusted save and drops any field the game doesn't know. Returns null if it isn't a save. */
export function normalizeSave(raw: unknown): ProgressSave | null {
  if (!isObject(raw) || !isObject(raw.state)) return null;
  if (!Array.isArray(raw.state.completedNodeIds) || typeof raw.state.xp !== 'number') return null;
  try {
    const clean = sanitizeLoadedState(raw.state as Partial<RetentionState>) as unknown as Record<string, unknown>;
    const state = Object.fromEntries(Object.keys(createInitialState()).map((k) => [k, clean[k]]));
    return {
      state: state as unknown as RetentionState,
      spire: sanitizeSpireBackup(raw.spire) ?? { career: { runsPlayed: 0, wins: 0, bestFloor: 0 }, activeRun: null },
    };
  } catch {
    return null;
  }
}

/** False for a brand-new visitor, whose blank state must never replace a real save. */
export function hasProgress({ state, spire }: ProgressSave): boolean {
  return (
    !state.isFirstVisit ||
    state.profile !== null ||
    state.xp > 0 ||
    state.bestStreak > 0 ||
    state.completedNodeIds.length > 0 ||
    Object.keys(state.practice).length > 0 ||
    Object.keys(state.readings).length > 0 ||
    Object.keys(state.labs).length > 0 ||
    state.missedConcepts.length > 0 ||
    state.clash.packsOpened > 0 ||
    state.clash.wins > 0 ||
    Object.keys(state.clash.decks).length > 0 ||
    spire.activeRun !== null ||
    spire.career.runsPlayed > 0 ||
    spire.career.bestFloor > 0
  );
}

function mergeQuests(base: DailyQuest[], other: DailyQuest[]): DailyQuest[] {
  return base.map((q) => {
    const o = other.find((x) => x.id === q.id);
    return o ? { ...q, progress: Math.max(q.progress, o.progress), claimed: q.claimed || o.claimed } : q;
  });
}

const union = (a: string[] = [], b: string[] = []) => Array.from(new Set([...a, ...b]));

function mergeRuns(local: SpireBackupData, remote: SpireBackupData): SpireRun | null {
  const a = local.activeRun;
  const b = remote.activeRun;
  // No run here: either it was finished here, or the other device started one.
  if (!a) return local.career.runsPlayed > remote.career.runsPlayed ? null : b;
  if (!b || a.seed !== b.seed) return a;
  // The same run on both: keep the one that got further.
  const ahead = b.floor - a.floor || b.combatsWon - a.combatsWon || b.cardsPlayed - a.cardsPlayed;
  return ahead > 0 ? b : a;
}

/** `Required` makes a newly added career field a type error here until it is merged too. */
function mergeCareers(a: SpireCareer, b: SpireCareer): Required<SpireCareer> {
  return {
    runsPlayed: Math.max(a.runsPlayed, b.runsPlayed),
    wins: Math.max(a.wins, b.wins),
    bestFloor: Math.max(a.bestFloor, b.bestFloor),
    maxAscensionUnlocked: Math.max(a.maxAscensionUnlocked ?? 0, b.maxAscensionUnlocked ?? 0),
    dailyWins: Math.max(a.dailyWins ?? 0, b.dailyWins ?? 0),
    lastDailyCompletedDate: latestDate(a.lastDailyCompletedDate, b.lastDailyCompletedDate),
    seenCardIds: union(a.seenCardIds, b.seenCardIds),
    seenRelicIds: union(a.seenRelicIds, b.seenRelicIds),
  };
}

/** Dates are YYYY-MM-DD, so they sort as text. */
const latestDate = (a?: string | null, b?: string | null): string | null =>
  [a, b].filter((d): d is string => !!d).sort().pop() ?? null;

/**
 * Combines two saves that changed separately, keeping the best of both. Spendable things (gems,
 * shields), and the Astral Clash cards bought with them, come from the save that is further ahead,
 * so merging can't refund or duplicate them.
 */
export function mergeSaves(local: ProgressSave, remote: ProgressSave, now: Date = new Date()): ProgressSave {
  if (!hasProgress(local)) return remote;
  if (!hasProgress(remote)) return local;
  // Astral Clash earns no XP, so packs opened and then wins settle a tie.
  const ahead =
    local.state.xp - remote.state.xp ||
    local.state.clash.packsOpened - remote.state.clash.packsOpened ||
    local.state.clash.wins - remote.state.clash.wins;
  const localAhead = ahead >= 0;
  let base = rollover(localAhead ? local.state : remote.state, now);
  const other = rollover(localAhead ? remote.state : local.state, now);

  // Keep the longer streak that is still alive, then count today if either side practised.
  if (other.streakCount > base.streakCount) {
    const { streakCount, lastActiveDate, brokenStreak } = other;
    if (base.lastActiveDate === dateKey(now)) base = recordActivity({ ...base, streakCount, lastActiveDate, brokenStreak }, now).state;
    else base = { ...base, streakCount, lastActiveDate, brokenStreak };
  } else if (other.lastActiveDate === dateKey(now)) {
    base = recordActivity(base, now).state;
  }

  const completedModes: Record<string, MathMode[]> = { ...other.completedModes };
  for (const [id, modes] of Object.entries(base.completedModes)) {
    completedModes[id] = Array.from(new Set([...modes, ...(completedModes[id] ?? [])]));
  }
  const state: RetentionState = {
    ...base,
    isFirstVisit: false,
    profile: local.state.profile ?? remote.state.profile,
    bestStreak: Math.max(base.bestStreak, other.bestStreak),
    completedNodeIds: Array.from(new Set([...base.completedNodeIds, ...other.completedNodeIds])),
    completedModes,
    dailyQuests: mergeQuests(base.dailyQuests, other.dailyQuests),
    dailySkyDate: latestDate(base.dailySkyDate, other.dailySkyDate),
    practice: mergePractice(base.practice, other.practice),
    readings: mergeReadings(base.readings, other.readings),
    labs: mergeLabs(base.labs, other.labs),
    activeDays: cleanDays(union(base.activeDays, other.activeDays), now),
    // A day played on one device wasn't missed, even if the other device spent a shield on it.
    shieldedDays: cleanDays(union(base.shieldedDays, other.shieldedDays), now).filter(
      (d) => !base.activeDays.includes(d) && !other.activeDays.includes(d),
    ),
  };
  return {
    state,
    spire: {
      career: mergeCareers(local.spire.career, remote.spire.career),
      activeRun: mergeRuns(local.spire, remote.spire),
    },
  };
}
