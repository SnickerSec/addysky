'use client';

import { Flame, Shield, TrendingDown, TrendingUp, Trophy, X } from 'lucide-react';
import { useStore } from './StoreProvider';

/** One-at-a-time toast for rollover events (shield used, streak broken, league result). */
export function Notices() {
  const { state, dismissNotice, setUi } = useStore();
  const n = state.notices[0];
  if (!n || state.isFirstVisit) return null;
  let Icon = Shield;
  let tone = 'border-nebula/40 bg-nebula/15';
  let text: React.ReactNode = null;
  let action: React.ReactNode = null;
  if (n.kind === 'shield_used') {
    text = (
      <>
        A Nebula Shield absorbed {n.shields === 1 ? 'a missed day' : `${n.shields} missed days`} — your {state.streakCount}-day streak is safe.
      </>
    );
  } else if (n.kind === 'streak_broken') {
    Icon = Flame;
    tone = 'border-gold/40 bg-gold/10';
    text = <>Your {n.lost}-day streak cooled off.</>;
    if (state.brokenStreak)
      action = (
        <button
          onClick={() => {
            dismissNotice(n.id);
            setUi({ repairOpen: true });
          }}
          className="min-h-11 shrink-0 rounded-xl bg-gold px-3 text-xs font-bold text-ink"
        >
          Repair
        </button>
      );
  } else {
    Icon = n.result === 'promoted' ? TrendingUp : n.result === 'demoted' ? TrendingDown : Trophy;
    tone = n.result === 'promoted' ? 'border-mint/40 bg-mint/10' : n.result === 'demoted' ? 'border-coral/40 bg-coral/10' : 'border-card-line bg-card';
    text =
      n.result === 'promoted' ? (
        <>Finished #{n.rank} — promoted to the {n.tier} League!</>
      ) : n.result === 'demoted' ? (
        <>Finished #{n.rank} last week — back to {n.tier}. A fresh week starts now.</>
      ) : (
        <>Finished #{n.rank} — holding steady in {n.tier}.</>
      );
  }
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--hud-h)+var(--safe-top)+8px)] z-50 flex justify-center px-3">
      <div className={`pointer-events-auto flex w-full max-w-md animate-rise items-center gap-3 rounded-2xl border p-3 shadow-xl backdrop-blur-xl ${tone}`}>
        <Icon className="h-6 w-6 shrink-0 text-white" />
        <p className="flex-1 text-sm text-slate-100">{text}</p>
        {action}
        <button onClick={() => dismissNotice(n.id)} aria-label="Dismiss" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-haze">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
