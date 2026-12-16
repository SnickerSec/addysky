'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { ReviewQuestion } from '@/data/curriculum';
import { optionOrder } from '@/lib/review';
import { Announcer, shakeClass } from './feedback';
import { haptic, play } from '@/lib/audio';

interface Props {
  question: ReviewQuestion;
  onAnswered: (correct: boolean) => void;
  /** Called when the learner taps Continue after seeing feedback. */
  onContinue: (correct: boolean) => void;
  continueLabel?: (correct: boolean) => string;
  salt?: string;
  /** Move keyboard focus to the prompt when this question replaces another one. */
  focusOnMount?: boolean;
}

/** Full-width, thumb-sized multiple choice with shake + explanation feedback. */
export function QuizCard({ question, onAnswered, onContinue, continueLabel, salt = '', focusOnMount = false }: Props) {
  const promptRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (focusOnMount) promptRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const order = useMemo(() => optionOrder(question.id, question.options.length, salt), [question, salt]);
  const [picked, setPicked] = useState<number | null>(null);
  const [shake, setShake] = useState(0);
  const answered = picked !== null;
  const correct = picked === question.correct;

  const choose = (i: number) => {
    if (answered) return;
    setPicked(i);
    const ok = i === question.correct;
    if (ok) play('correct');
    else {
      play('wrong');
      haptic(40);
      setShake((s) => s + 1);
    }
    onAnswered(ok);
  };

  return (
    <div className={shakeClass(shake)}>
      <Announcer message={answered ? `${correct ? 'Correct.' : `Not quite. The answer is ${question.options[question.correct]}.`} ${question.explanation}` : ''} />
      <p ref={promptRef} tabIndex={-1} className="outline-none mb-4 text-[17px] font-medium leading-snug text-white text-balance">{question.prompt}</p>
      <div className="space-y-2.5">
        {order.map((i) => {
          const isPicked = picked === i;
          const isRight = i === question.correct;
          let cls = 'border-card-line bg-ink-700 text-slate-200 hover:border-nebula/50';
          if (answered && isRight) cls = 'border-mint/60 bg-mint/10 text-mint-soft';
          else if (answered && isPicked) cls = 'border-coral/60 bg-coral/10 text-coral-soft';
          else if (answered) cls = 'border-card-line bg-ink-700 text-slate-400';
          return (
            <button
              key={i}
              type="button"
              aria-disabled={answered}
              onClick={() => choose(i)}
              className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-[15px] transition active:scale-[0.99] ${cls}`}
            >
              <span>{question.options[i]}</span>
              {answered && isRight && <><Check className="h-5 w-5 shrink-0" /><span className="sr-only">Correct answer</span></>}
              {answered && isPicked && !isRight && <><X className="h-5 w-5 shrink-0" /><span className="sr-only">Your answer, not correct</span></>}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="mt-4 animate-rise">
          <div
            className={`rounded-2xl border p-4 text-sm leading-relaxed ${
              correct ? 'border-mint/30 bg-mint/5 text-mint-soft' : 'border-coral/30 bg-coral/5 text-coral-soft'
            }`}
          >
            <p className="mb-1 font-semibold">{correct ? 'Nicely calibrated.' : 'Not quite — here’s what happens:'}</p>
            <p className="text-slate-300">{question.explanation}</p>
          </div>
          <button
            type="button"
            onClick={() => onContinue(correct)}
            className={`mt-4 min-h-12 w-full rounded-2xl font-semibold transition active:scale-[0.99] ${
              correct ? 'bg-gold text-ink' : 'bg-nebula text-ink'
            }`}
          >
            {continueLabel ? continueLabel(correct) : 'Continue'}
          </button>
        </div>
      )}
    </div>
  );
}
