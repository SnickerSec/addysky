'use client';

import { ArrowRight, Award, Flame, Gem, Map, PencilLine, Sparkles, Zap } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { InstallCard } from './InstallCard';
import { QuestList } from './QuestList';
import { RollingNumber } from './RollingNumber';
import { formatCountdown, useNow, useStore } from './StoreProvider';
import { nextInvestigation, type InvestigationNode } from '@/data/curriculum';
import { topicForNode } from '@/data/units';
import type { CompletionSummary } from '@/lib/retentionStore';

interface Props {
  open: boolean;
  node: InvestigationNode;
  summary: CompletionSummary;
  onClose: () => void;
  /** Offered when this level has practice problems. */
  onPractice?: () => void;
  onNext: (nodeId: string | null) => void;
}

export function CompletionSheet({ open, node, summary, onClose, onPractice, onNext }: Props) {
  const { state, claimQuest, setUi } = useStore();
  const now = useNow(1000);
  const next = nextInvestigation(state.completedNodeIds, node.id);
  const nextTitle = next && (topicForNode(next.id)?.title ?? next.title);
  const boostLeft = summary.boostExpiresAt ? summary.boostExpiresAt - now : 0;
  const boostOn = boostLeft > 0;

  return (
    <BottomSheet open={open} onClose={onClose} label="Investigation complete">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
          {summary.mastered && summary.firstModeClear ? 'Case mastered' : 'Investigation complete'}
        </p>
        <h2 className="mt-1 font-display text-3xl text-white">{node.title}</h2>
        {summary.firstClear ? (
          <p className="mt-1 text-sm text-haze">
            A new star ignites in <b className="text-gold">{node.constellationName}</b> — collector card unlocked: {node.featuredStar}.
          </p>
        ) : summary.mastered && summary.firstModeClear ? (
          <p className="mt-1 inline-flex items-center justify-center gap-1.5 text-sm text-gold-soft">
            <Award className="h-4 w-4 text-gold" /> Solved at two different levels!
          </p>
        ) : (
          <p className="mt-1 text-sm text-haze">
            Solve this at a second level to master it.
          </p>
        )}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-gold/10 p-3 text-center">
          <Sparkles className="mx-auto h-5 w-5 text-gold" />
          <p className="mt-1 font-display text-2xl text-gold">
            +<RollingNumber value={open ? summary.xpGained : 0} duration={1000} />
          </p>
          <p className="text-xs uppercase tracking-wider text-haze">XP</p>
        </div>
        <div className="rounded-2xl bg-sky-400/10 p-3 text-center">
          <Gem className="mx-auto h-5 w-5 text-sky-300" />
          <p className="mt-1 font-display text-2xl text-sky-200">
            +<RollingNumber value={open ? summary.gemsGained : 0} duration={1000} />
          </p>
          <p className="text-xs uppercase tracking-wider text-haze">Gems</p>
        </div>
        <div className="rounded-2xl bg-orange-500/10 p-3 text-center">
          <Flame className={`mx-auto h-5 w-5 fill-orange-400 text-orange-400 ${summary.streakExtended ? 'animate-flicker' : ''}`} />
          <p className="mt-1 font-display text-2xl text-orange-300">{summary.streakCount}</p>
          <p className="text-xs uppercase tracking-wider text-haze">{summary.streakExtended ? 'Streak +1!' : 'Day streak'}</p>
        </div>
      </div>

      {boostOn && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-gold/50 bg-gradient-to-r from-gold/25 via-gold/10 to-transparent p-3">
          <div className="flex items-center gap-3">
            <Zap className="h-7 w-7 shrink-0 fill-gold text-gold" />
            <div className="flex-1">
              <p className="text-sm font-bold text-white">{summary.boostGranted ? '2× XP Boost unlocked!' : '2× XP Boost still running'}</p>
              <p className="text-xs text-gold-soft">Start your next case now to earn double XP.</p>
            </div>
            <span className="font-mono text-2xl font-bold tabular-nums text-gold">{formatCountdown(boostLeft)}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/30">
            <div className="h-full rounded-full bg-gold transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, (boostLeft / 600000) * 100)}%` }} />
          </div>
        </div>
      )}

      <h3 className="mb-2 mt-5 text-xs font-bold uppercase tracking-widest text-haze">Daily Quests</h3>
      <QuestList quests={state.dailyQuests} from={open ? summary.questsBefore : undefined} onClaim={claimQuest} />

      <div className="mt-5 space-y-2">
        {onPractice && (
          <button onClick={onPractice} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-mint px-4 text-base font-bold text-ink active:scale-[0.99]">
            <PencilLine className="h-5 w-5" /> Try the practice problems
          </button>
        )}
        {next ? (
          <button
            onClick={() => onNext(next.id)}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold px-4 text-base font-bold text-ink shadow-[0_8px_30px_rgba(251,191,36,0.35)] active:scale-[0.99]"
          >
            Next: {nextTitle} <ArrowRight className="h-5 w-5" />
          </button>
        ) : (
          <p className="rounded-2xl bg-mint/10 p-3 text-center text-sm text-mint-soft">
            Every investigation in this chapter is solved. Keep your streak with the Daily Sky!
          </p>
        )}
        <button
          onClick={() => onNext(null)}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white/5 text-sm font-semibold text-white"
        >
          <Map className="h-4 w-4" /> Back to Sky Atlas
        </button>
      </div>

      <InstallCard
        onOpenFieldKit={() => {
          onClose();
          setUi({ fieldKitOpen: true });
        }}
      />
    </BottomSheet>
  );
}
