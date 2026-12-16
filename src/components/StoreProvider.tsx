'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as S from '@/lib/retentionStore';
import type { MathMode } from '@/data/curriculum';
import { installAudioUnlock, play, setSoundEnabled } from '@/lib/audio';

type Updater = (s: S.RetentionState) => S.RetentionState;

interface UI {
  fieldKitOpen: boolean;
  calibrationOpen: boolean;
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
  loseCharge: (nodeId: string) => number;
  restoreCharges: (conceptId: string | null) => void;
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
  repairStreak: () => void;
  dismissNotice: (id: string) => void;
  importBackup: (raw: string) => { ok: true } | { ok: false; error: string };
  resetAll: () => void;
}

const Ctx = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<S.RetentionState>(() => S.createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [ui, setUiState] = useState<UI>({ fieldKitOpen: false, calibrationOpen: false, repairOpen: false });
  const ref = useRef(state);

  const commit = useCallback((next: S.RetentionState) => {
    ref.current = next;
    setState(next);
    S.saveState(next);
    return next;
  }, []);

  const update = useCallback((fn: Updater) => commit(fn(ref.current)), [commit]);

  // Hydrate from localStorage, then keep the day/week rollover current.
  useEffect(() => {
    commit(S.rollover(S.loadState()));
    setHydrated(true);
    const tick = () => {
      const rolled = S.rollover(ref.current);
      if (rolled !== ref.current) commit(rolled);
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
  }, [commit]);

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
      loseCharge: (nodeId) => update((s) => S.loseCharge(s, nodeId)).charges,
      restoreCharges: (conceptId) => update((s) => S.restoreCharges(s, conceptId)),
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
      repairStreak: () => update(S.repairStreak),
      dismissNotice: (id) => update((s) => ({ ...s, notices: s.notices.filter((n) => n.id !== id) })),
      importBackup: (raw) => {
        const res = S.importStateJson(raw);
        if (!res.ok) return res;
        commit(res.state);
        return { ok: true };
      },
      resetAll: () => {
        commit(S.createInitialState());
      },
    }),
    [state, hydrated, ui, setUi, update, commit],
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
