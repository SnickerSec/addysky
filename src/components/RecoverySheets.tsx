'use client';

import { useEffect, useState } from 'react';
import { Flame, Wrench } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { QuizCard } from './QuizCard';
import { useStore } from './StoreProvider';
import { pickReviewQuestion } from '@/lib/review';
import type { ReviewQuestion } from '@/data/curriculum';
import { play } from '@/lib/audio';

/** Broken streak → answer 2 review questions correctly (retries allowed) to restore it. */
export function StreakRepairSheet() {
  const { state, ui, setUi, repairStreak } = useStore();
  const [q, setQ] = useState<ReviewQuestion | null>(null);
  const [right, setRight] = useState(0);
  const [seen, setSeen] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const open = ui.repairOpen;
  const need = 2;
  useEffect(() => {
    if (open && !q && !done) setQ(pickReviewQuestion([], state.completedNodeIds));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, q, done]);
  const question = q;

  const close = () => {
    setUi({ repairOpen: false });
    setQ(null);
    setRight(0);
    setSeen([]);
    setDone(false);
  };

  return (
    <BottomSheet open={open} onClose={close} title="Streak Repair">
      {done ? (
        <div className="animate-rise py-4 text-center">
          <Flame className="mx-auto h-16 w-16 animate-flicker fill-orange-400 text-orange-400" />
          <p className="mt-3 font-display text-3xl text-white">{state.streakCount}-day streak restored!</p>
          <p className="mt-1 text-sm text-haze">Keep it alive with one investigation or the Daily Sky today.</p>
          <button onClick={close} className="mt-6 min-h-12 w-full rounded-2xl bg-gold font-semibold text-ink">
            Back to the sky
          </button>
        </div>
      ) : !state.brokenStreak ? (
        <p className="text-sm text-haze">Your streak is intact — nothing to repair.</p>
      ) : (
        <>
          <div className="mb-4 flex items-center gap-3 rounded-2xl bg-gold/10 p-3 text-sm text-gold-soft">
            <Wrench className="h-6 w-6 shrink-0 text-gold" />
            <p>
              Your <b className="text-white">{state.brokenStreak.count}-day</b> streak slipped. Get {need} review questions right to
              weld it back together. ({right}/{need})
            </p>
          </div>
          {question && (
            <QuizCard
              key={question.id + seen.length}
              question={question}
              focusOnMount={seen.length > 0}
              onAnswered={() => undefined}
              continueLabel={(ok) => (ok && right + 1 >= need ? 'Restore my streak' : 'Next question')}
              onContinue={(ok) => {
                const nextRight = right + (ok ? 1 : 0);
                if (nextRight >= need) {
                  repairStreak();
                  play('streak');
                  setDone(true);
                  return;
                }
                setRight(nextRight);
                const nextSeen = [...seen, question.id];
                setSeen(nextSeen);
                setQ(pickReviewQuestion([], state.completedNodeIds, nextSeen));
              }}
            />
          )}
        </>
      )}
    </BottomSheet>
  );
}
