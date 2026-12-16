'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Check, Flame, Gem, Moon, Sparkles, Telescope, Timer, X } from 'lucide-react';
import { formatCountdown, useNow, useStore } from '@/components/StoreProvider';
import { QuizCard } from '@/components/QuizCard';
import { Celebration } from '@/components/Celebration';
import { dailySkyQuestions } from '@/lib/review';
import { dateKey, msUntilMidnight } from '@/lib/retentionStore';
import { play } from '@/lib/audio';

type Result = { id: string; nodeId: string; correct: boolean };

export default function DailySkyPage() {
  const { state, finishDailySky } = useStore();
  const today = dateKey();
  const now = useNow(1000);
  // Freeze today's set at mount so answering doesn't reshuffle it.
  const [questions] = useState(() => dailySkyQuestions(today, state.missedConcepts, state.completedNodeIds));
  const [phase, setPhase] = useState<'intro' | 'quiz' | 'done'>('intro');
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [reward, setReward] = useState<{ xpGained: number; gemsGained: number; streakExtended: boolean } | null>(null);
  const [burst, setBurst] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const alreadyDone = state.dailySkyDate === today && phase !== 'done';
  const correctCount = results.filter((r) => r.correct).length;
  const elapsed = useMemo(() => (startedAt ? Math.floor((now - startedAt) / 1000) : 0), [now, startedAt]);

  if (alreadyDone) {
    return (
      <div className="mx-auto max-w-lg px-5 pt-10 text-center">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-nebula/15">
          <Moon className="h-10 w-10 text-nebula" />
        </span>
        <h1 className="mt-4 font-display text-3xl text-white">Tonight’s sky is logged</h1>
        <p className="mt-2 text-sm text-haze">Your streak is safe. A fresh Daily Sky appears in</p>
        <p className="mt-1 font-mono text-3xl font-bold text-gold">{formatCountdown(msUntilMidnight(new Date(now)))}</p>
        <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl bg-orange-500/10 p-3 text-orange-200">
          <Flame className="h-5 w-5 fill-orange-400 text-orange-400" /> {state.streakCount}-day streak
        </div>
        <Link href="/atlas" className="mt-6 flex min-h-12 items-center justify-center rounded-2xl bg-gold font-semibold text-ink">
          Crack another case
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 pt-4">
      <Celebration trigger={burst} />
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-nebula">Daily Sky</p>
      <h1 className="mt-1 font-display text-3xl text-white">What’s up there tonight?</h1>

      {phase === 'intro' && (
        <div className="mt-5 animate-rise space-y-4">
          <div className="rounded-3xl border border-card-line bg-card p-5">
            <Telescope className="h-8 w-8 text-nebula" />
            <p className="mt-3 text-[15px] leading-relaxed text-slate-300">
              Three rapid-fire questions about things you can actually see in the night sky, picked to revisit concepts you’ve missed.
              Finishing protects your streak — it takes under 3 minutes.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-slate-300">
              <li className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-gold" /> Up to {3 * 5 + 15} XP
              </li>
              <li className="flex items-center gap-2">
                <Gem className="h-4 w-4 text-sky-300" /> Up to 14 gems
              </li>
              <li className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-orange-400" /> Keeps your streak burning
              </li>
            </ul>
          </div>
          <button
            onClick={() => {
              play('whoosh');
              setStartedAt(Date.now());
              setPhase('quiz');
            }}
            className="min-h-14 w-full rounded-2xl bg-nebula text-base font-bold text-ink active:scale-[0.99]"
          >
            Start tonight’s sky
          </button>
        </div>
      )}

      {phase === 'quiz' && (
        <div className="mt-4">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex flex-1 gap-1.5">
              {questions.map((q, i) => {
                const r = results[i];
                return (
                  <span
                    key={q.id}
                    className={`h-2.5 flex-1 rounded-full transition-colors ${
                      r ? (r.correct ? 'bg-mint' : 'bg-coral') : i === idx ? 'bg-nebula' : 'bg-card-line'
                    }`}
                  />
                );
              })}
            </div>
            <span className="flex items-center gap-1 font-mono text-xs text-haze">
              <Timer className="h-3.5 w-3.5" />
              {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="rounded-3xl border border-card-line bg-card p-4">
            <QuizCard
              key={questions[idx].id}
              question={questions[idx]}
              salt={today}
              focusOnMount
              onAnswered={(ok) => setResults((r) => [...r, { id: questions[idx].id, nodeId: questions[idx].nodeId, correct: ok }])}
              continueLabel={() => (idx < questions.length - 1 ? 'Next question' : 'See results')}
              onContinue={() => {
                if (idx < questions.length - 1) {
                  setIdx(idx + 1);
                  return;
                }
                const missed = results.filter((r) => !r.correct).map((r) => r.nodeId);
                const cleared = results.filter((r) => r.correct).map((r) => r.nodeId);
                setReward(finishDailySky(correctCount, missed, cleared));
                play('chime');
                setBurst((b) => b + 1);
                setPhase('done');
              }}
            />
          </div>
        </div>
      )}

      {phase === 'done' && reward && (
        <div className="mt-5 animate-rise space-y-4">
          <div className="rounded-3xl border border-mint/30 bg-card p-5 text-center">
            <p className="font-display text-4xl text-white">
              {correctCount}/{questions.length}
            </p>
            <p className="text-sm text-haze">answered in {Math.floor(elapsed / 60)}m {elapsed % 60}s</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-gold/10 p-3">
                <p className="font-display text-xl text-gold">+{reward.xpGained}</p>
                <p className="text-xs uppercase text-haze">XP</p>
              </div>
              <div className="rounded-2xl bg-sky-400/10 p-3">
                <p className="font-display text-xl text-sky-200">+{reward.gemsGained}</p>
                <p className="text-xs uppercase text-haze">Gems</p>
              </div>
              <div className="rounded-2xl bg-orange-500/10 p-3">
                <p className="font-display text-xl text-orange-300">{state.streakCount}</p>
                <p className="text-xs uppercase text-haze">{reward.streakExtended ? 'Streak +1' : 'Streak safe'}</p>
              </div>
            </div>
          </div>
          <ul className="space-y-2">
            {questions.map((q, i) => {
              const ok = results[i]?.correct;
              return (
                <li key={q.id} className="rounded-2xl border border-card-line bg-ink-700 p-3 text-sm text-slate-300">
                  <div className="flex items-start gap-2">
                    {ok ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint" aria-label="Correct" />
                    ) : (
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-label="Incorrect" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-200">{q.prompt}</p>
                      {!ok && (
                        <p className="mt-1.5 text-xs leading-relaxed text-haze">
                          <span className="font-semibold text-mint-soft">Answer: {q.options[q.correct]}</span> — {q.explanation}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <Link href="/atlas" className="flex min-h-14 items-center justify-center rounded-2xl bg-gold text-base font-bold text-ink">
            Back to the Atlas
          </Link>
        </div>
      )}
    </div>
  );
}
