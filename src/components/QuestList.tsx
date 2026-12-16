'use client';

import { useEffect, useState } from 'react';
import { Check, Gem } from 'lucide-react';
import type { DailyQuest } from '@/lib/retentionStore';

interface Props {
  quests: DailyQuest[];
  /** If provided, bars animate from these values up to `quests`. */
  from?: DailyQuest[];
  onClaim?: (id: string) => void;
}

export function QuestList({ quests, from, onClaim }: Props) {
  const [animated, setAnimated] = useState(!from);
  useEffect(() => {
    if (!from) return;
    const t = window.setTimeout(() => setAnimated(true), 350);
    return () => window.clearTimeout(t);
  }, [from]);
  return (
    <ul className="space-y-2.5">
      {quests.map((q) => {
        const prev = from?.find((p) => p.id === q.id);
        const progress = animated ? q.progress : (prev?.progress ?? q.progress);
        const pct = Math.min(100, (progress / q.target) * 100);
        const done = q.progress >= q.target;
        const ticked = prev && prev.progress < q.progress;
        return (
          <li key={q.id} className="rounded-2xl border border-card-line bg-ink-700/60 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className={`text-sm font-medium ${done ? 'text-white' : 'text-slate-300'}`}>
                {q.label}
                {ticked && animated && <span className="ml-2 animate-fade text-xs font-bold text-mint">+{q.progress - prev.progress}</span>}
              </span>
              {q.claimed ? (
                <span className="flex items-center gap-1 text-xs font-semibold text-mint">
                  <Check className="h-4 w-4" /> Claimed
                </span>
              ) : done && onClaim ? (
                <button
                  onClick={() => onClaim(q.id)}
                  className="flex min-h-11 items-center gap-1 rounded-xl bg-gold px-3 text-xs font-bold text-ink active:scale-95"
                >
                  Claim <Gem className="h-3.5 w-3.5" /> {q.gemReward}
                </button>
              ) : (
                <span className="flex items-center gap-1 text-xs text-sky-300">
                  <Gem className="h-3.5 w-3.5" /> {q.gemReward}
                </span>
              )}
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-card-line">
              <div
                className={`h-full rounded-full transition-[width] duration-700 ease-out ${done ? 'bg-mint' : 'bg-gold'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-1 text-right font-mono text-[11px] text-haze">
              {Math.min(progress, q.target)}/{q.target}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
