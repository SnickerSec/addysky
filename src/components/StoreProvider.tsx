'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as S from '@/lib/retentionStore';
import {
  SPIRE_CAREER_KEY,
  SPIRE_RUN_KEY,
  SPIRE_SYNC_EVENT,
  loadSpireCareer,
  loadSpireRun,
  saveSpireCareer,
  saveSpireRun,
} from '@/lib/spire/engine';
import { PROGRESS_SAVED_EVENT } from '@/lib/saveEvents';
import { SYNC_META_KEY, createProgressSync, parseMeta, withoutCountingAsPlay, type SyncMeta, type SyncStatus } from '@/lib/progressSync';
import { createPasskey, removeAllPasskeys, askForPasskey } from '@/lib/passkeyClient';
import type { PlayerProfile } from '@/lib/profile';
import type { CardCounts } from '@/lib/clash';
import type { MathMode } from '@/data/curriculum';
import { installAudioUnlock, play, setSoundEnabled } from '@/lib/audio';

type Updater = (s: S.RetentionState) => S.RetentionState;

interface UI {
  fieldKitOpen: boolean;
  repairOpen: boolean;
}

interface StoreApi {
  state: S.RetentionState;
  hydrated: boolean;
  ui: UI;
  setUi: (patch: Partial<UI>) => void;
  update: (fn: Updater) => S.RetentionState;
  setMathMode: (m: MathMode) => void;
  toggleSound: () => void;
  completeFirstVisit: () => void;
  skipFirstVisit: () => void;
  completeInvestigation: (nodeId: string, xpReward: number, isSpectra: boolean, mode?: MathMode) => S.CompletionSummary;
  recordMiss: (nodeId: string) => void;
  markSpectraInspected: () => void;
  claimQuest: (id: string) => void;
  buyShield: () => boolean;
  buyBoost: () => boolean;
  finishDailySky: (
    correct: number,
    missed: string[],
    cleared: string[],
  ) => { xpGained: number; gemsGained: number; streakExtended: boolean };
  awardSpireReward: (baseXp: number, gemsGained: number) => { xpGained: number; gemsGained: number; streakExtended: boolean };
  recordSpireCardPlayed: (count?: number) => void;
  recordPracticeAnswer: (questionId: string, right: boolean) => void;
  /** Saves a finished exam's answers together. */
  recordPracticeAnswers: (answers: Array<{ id: string; right: boolean }>) => void;
  finishPracticeSet: () => { streakExtended: boolean };
  recordReadingOpened: (slug: string) => void;
  recordLabDone: (id: string, allRight: boolean) => void;
  setReadingRead: (slug: string, read: boolean) => void;
  /** Returns the cards from the pack, or null if it couldn't be bought. */
  buyClashPack: (packId: string) => string[] | null;
  setClashDeck: (deckId: string, list: CardCounts | null) => void;
  recordClashWin: () => { gems: number; paidWinsLeft: number };
  repairStreak: () => void;
  dismissNotice: (id: string) => void;
  importBackup: (raw: string) => { ok: true } | { ok: false; error: string };
  /** Clears progress but keeps the profile, which has its own remove button. */
  resetAll: () => void;
  setProfile: (profile: PlayerProfile | null) => void;
  onlineSave: { status: SyncStatus; savedAt: number | null; protected: boolean };
  /** Deletes the online copy and turns online saving off; resolves false if the server couldn't be reached. */
  deleteOnlineSave: () => Promise<boolean>;
  turnOnOnlineSave: () => void;
  /** These throw a PasskeyError when they don't succeed. */
  protectWithPasskey: () => Promise<void>;
  restoreWithPasskey: () => Promise<void>;
  removePasskeys: () => Promise<void>;
}

let memoryMeta: string | null = null; // Used when the browser blocks localStorage.

function readMeta(): SyncMeta {
  try {
    return parseMeta(window.localStorage.getItem(SYNC_META_KEY) ?? memoryMeta);
  } catch {
    return parseMeta(memoryMeta);
  }
}

function writeMeta(meta: SyncMeta): void {
  memoryMeta = JSON.stringify(meta);
  try {
    window.localStorage.setItem(SYNC_META_KEY, memoryMeta);
  } catch {
    /* kept in memory for this visit */
  }
}

/** Uses the stored text, so an update that adds a field with a default doesn't look like new play. */
function storedFingerprint(fallback: S.RetentionState): number {
  try {
    const stored = [S.STORAGE_KEY, SPIRE_CAREER_KEY, SPIRE_RUN_KEY].map((k) => window.localStorage.getItem(k));
    if (stored[0] !== null) return S.hashString(JSON.stringify(stored));
  } catch {
    /* storage is blocked */
  }
  return S.hashString(JSON.stringify(fallback));
}

/** One online save at a time across open tabs; older browsers without locks go one tab at a time. */
function tabLock<T>(job: () => Promise<T>): Promise<T> {
  return navigator.locks ? (navigator.locks.request('addysky-sync', job) as Promise<T>) : job();
}

const Ctx = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<S.RetentionState>(() => S.createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [ui, setUiState] = useState<UI>({ fieldKitOpen: false, repairOpen: false });
  const ref = useRef(state);
  const [onlineSave, setOnlineSave] = useState<StoreApi['onlineSave']>({ status: 'checking', savedAt: null, protected: false });
  const syncRef = useRef<ReturnType<typeof createProgressSync> | null>(null);

  const commit = useCallback((next: S.RetentionState) => {
    ref.current = next;
    setState(next);
    S.saveState(next);
    return next;
  }, []);

  const localFingerprint = useCallback(() => storedFingerprint(ref.current), []);
  const commitQuietly = useCallback(
    (next: S.RetentionState) =>
      withoutCountingAsPlay({ fingerprint: localFingerprint, readMeta, writeMeta }, () => commit(next)),
    [commit, localFingerprint],
  );

  const update = useCallback((fn: Updater) => commit(fn(ref.current)), [commit]);

  // Hydrate from localStorage, then keep the daily rollover current.
  useEffect(() => {
    commitQuietly(S.rollover(S.loadState()));
    setHydrated(true);
    const tick = () => {
      const rolled = S.rollover(ref.current);
      if (rolled !== ref.current) commitQuietly(rolled);
    };
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    const iv = window.setInterval(tick, 30_000);
    const removeUnlock = installAudioUnlock();
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(iv);
      removeUnlock();
    };
  }, [commitQuietly]);

  // Mirror progress online. Runs after the hydration effect above, so local progress is loaded first.
  useEffect(() => {
    const sync = createProgressSync({
      // Prefer localStorage: every tab shares it, while this tab's memory may be out of date.
      read: () => ({ state: S.loadState(ref.current), spire: { career: loadSpireCareer(), activeRun: loadSpireRun() } }),
      apply: (save) => {
        commit(S.rollover(save.state));
        saveSpireCareer(save.spire.career);
        saveSpireRun(save.spire.activeRun);
        window.dispatchEvent(new Event(SPIRE_SYNC_EVENT));
      },
      fingerprint: localFingerprint,
      readMeta,
      writeMeta,
      fetch: (...args) => window.fetch(...args),
      lock: tabLock,
      onStatus: (status, meta) => setOnlineSave({ status, savedAt: meta.savedAt, protected: meta.protected }),
    });
    syncRef.current = sync;
    const onHide = () => (document.visibilityState === 'hidden' ? void sync.sync(true) : sync.resumed());
    // Another tab saved: follow it, so this tab can't later overwrite newer progress.
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return; // A page restored by the back button missed any storage events.
      ref.current = S.loadState(ref.current);
      setState(ref.current);
      window.dispatchEvent(new Event(SPIRE_SYNC_EVENT));
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === S.STORAGE_KEY && e.newValue) {
        ref.current = S.loadState(ref.current);
        setState(ref.current);
      } else if (e.key === SPIRE_RUN_KEY || e.key === SPIRE_CAREER_KEY) {
        window.dispatchEvent(new Event(SPIRE_SYNC_EVENT));
      }
    };
    window.addEventListener(PROGRESS_SAVED_EVENT, sync.changed);
    window.addEventListener('online', sync.online);
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onHide);
    void sync.sync();
    return () => {
      sync.stop();
      window.removeEventListener(PROGRESS_SAVED_EVENT, sync.changed);
      window.removeEventListener('online', sync.online);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [commit, localFingerprint]);

  useEffect(() => setSoundEnabled(state.soundEnabled), [state.soundEnabled]);

  const setUi = useCallback((patch: Partial<UI>) => setUiState((u) => ({ ...u, ...patch })), []);

  const api = useMemo<StoreApi>(
    () => ({
      state,
      hydrated,
      ui,
      setUi,
      update,
      setMathMode: (m) => {
        play('toggle');
        update((s) => ({ ...s, mathMode: m }));
      },
      toggleSound: () => {
        const next = !ref.current.soundEnabled;
        setSoundEnabled(next);
        update((s) => ({ ...s, soundEnabled: next }));
        if (next) play('toggle');
      },
      completeFirstVisit: () => update(S.finishFirstVisit),
      skipFirstVisit: () => update((s) => ({ ...s, isFirstVisit: false })),
      completeInvestigation: (nodeId, xpReward, isSpectra, mode) => {
        const { state: next, summary } = S.completeInvestigation(ref.current, nodeId, xpReward, isSpectra, mode ?? ref.current.mathMode);
        commit(next);
        return summary;
      },
      recordMiss: (nodeId) => update((s) => S.recordMiss(s, nodeId)),
      markSpectraInspected: () => {
        const q = ref.current.dailyQuests.find((x) => x.id === 'inspect_spectra');
        if (q && q.progress < q.target) update((s) => S.bumpQuest(s, 'inspect_spectra'));
      },
      claimQuest: (id) => {
        const { state: next, gems } = S.claimQuest(ref.current, id);
        if (gems > 0) {
          play('gem');
          commit(next);
        }
      },
      buyShield: () => {
        const next = S.buyShield(ref.current);
        if (!next) return false;
        play('gem');
        commit(next);
        return true;
      },
      buyBoost: () => {
        const next = S.buyBoost(ref.current);
        if (!next) return false;
        play('whoosh');
        commit(next);
        return true;
      },
      finishDailySky: (correct, missed, cleared) => {
        const r = S.finishDailySky(ref.current, correct, missed, cleared);
        commit(r.state);
        return { xpGained: r.xpGained, gemsGained: r.gemsGained, streakExtended: r.streakExtended };
      },
      awardSpireReward: (baseXp, gemsGained) => {
        const r = S.awardSpireReward(ref.current, baseXp, gemsGained);
        commit(r.state);
        return { xpGained: r.xpGained, gemsGained: r.gemsGained, streakExtended: r.streakExtended };
      },
      recordLabDone: (id, allRight) => {
        commit(S.recordLabDone(ref.current, id, allRight).state);
      },
      recordReadingOpened: (slug) => update((s) => S.recordReadingOpened(s, slug)),
      setReadingRead: (slug, read) => update((s) => S.setReadingRead(s, slug, read)),
      recordPracticeAnswer: (questionId, right) => update((s) => S.recordPracticeAnswer(s, questionId, right)),
      recordPracticeAnswers: (answers) => update((s) => answers.reduce((next, a) => S.recordPracticeAnswer(next, a.id, a.right), s)),
      finishPracticeSet: () => {
        const r = S.finishPracticeSet(ref.current);
        commit(r.state);
        return { streakExtended: r.streakExtended };
      },
      recordSpireCardPlayed: (count = 1) => {
        const q = ref.current.dailyQuests.find((x) => x.id === 'spire_cards');
        if (q && q.progress < q.target) update((s) => S.recordSpireCardPlayed(s, count));
      },
      buyClashPack: (packId) => {
        const bought = S.buyClashPack(ref.current, packId);
        if (!bought) return null;
        commit(bought.state);
        return bought.cards;
      },
      setClashDeck: (deckId, list) => void update((s) => S.setClashDeck(s, deckId, list)),
      recordClashWin: () => {
        const { state: next, gems, paidWinsLeft } = S.recordClashWin(ref.current);
        commit(next);
        return { gems, paidWinsLeft };
      },
      repairStreak: () => update(S.repairStreak),
      dismissNotice: (id) => update((s) => ({ ...s, notices: s.notices.filter((n) => n.id !== id) })),
      importBackup: (raw) => {
        const res = S.importStateJson(raw);
        if (!res.ok) return res;
        syncRef.current?.replaceOnline();
        commit({ ...res.state, profile: res.state.profile ?? ref.current.profile });
        if (res.spire) {
          saveSpireCareer(res.spire.career);
          saveSpireRun(res.spire.activeRun);
          if (typeof window !== 'undefined') window.dispatchEvent(new Event(SPIRE_SYNC_EVENT));
        }
        return { ok: true };
      },
      setProfile: (profile) => void update((s) => ({ ...s, profile })),
      resetAll: () => {
        syncRef.current?.replaceOnline();
        commit({ ...S.createInitialState(), profile: ref.current.profile });
        saveSpireRun(null);
        saveSpireCareer({ runsPlayed: 0, wins: 0, bestFloor: 0 });
        try {
          window.localStorage.removeItem('addysky.dailyResult.v1');
        } catch {
          // ignore storage errors
        }
        if (typeof window !== 'undefined') window.dispatchEvent(new Event(SPIRE_SYNC_EVENT));
      },
      onlineSave,
      deleteOnlineSave: () => syncRef.current?.deleteOnline() ?? Promise.resolve(false),
      turnOnOnlineSave: () => void syncRef.current?.turnOn(),
      protectWithPasskey: async () => {
        await createPasskey();
        syncRef.current?.setProtected(true);
      },
      restoreWithPasskey: async () => {
        const verify = await askForPasskey();
        await syncRef.current?.signIn(verify);
      },
      removePasskeys: async () => {
        await removeAllPasskeys();
        syncRef.current?.setProtected(false);
      },
    }),
    [state, hydrated, ui, setUi, update, commit, onlineSave],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore(): StoreApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside <StoreProvider>');
  return v;
}

/** Re-renders every `ms` so countdowns stay live. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(iv);
  }, [ms]);
  return now;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}:${String(s).padStart(2, '0')}`;
}
