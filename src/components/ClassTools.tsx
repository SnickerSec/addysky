'use client';

import { useState } from 'react';
import { Check, ChevronDown, Lightbulb, PencilLine, X } from 'lucide-react';
import type { PracticeProblem, WorkedExample } from '@/data/classLevel';
import { haptic, play } from '@/lib/audio';
import { Announcer, shakeClass } from './feedback';

/** Accepts "7,250", "0.128", ".5" and "1.2e4"; returns null for anything that isn't a plain number. */
export function parseAnswer(text: string): number | null {
  const clean = text.replace(/[,\s]/g, '');
  if (!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(clean)) return null;
  return Number(clean);
}

export function WorkedExampleCard({ example }: { example: WorkedExample }) {
  return (
    <details className="group mt-3 rounded-3xl border border-card-line bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-3xl px-4 py-3 [&::-webkit-details-marker]:hidden">
        <PencilLine className="h-5 w-5 shrink-0 text-mint" aria-hidden />
        <span className="flex-1 text-[15px] font-semibold text-white">See a worked example</span>
        <ChevronDown className="h-5 w-5 shrink-0 text-haze transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-card-line p-4">
        <p className="text-[15px] font-medium leading-relaxed text-white">{example.problem}</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-slate-200 marker:text-haze">
          {example.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p className="mt-3 rounded-2xl bg-mint/10 p-3 text-[15px] leading-relaxed text-mint-soft">{example.answer}</p>
      </div>
    </details>
  );
}

export function Hints({ hints }: { hints: string[] }) {
  const [shown, setShown] = useState(0);
  return (
    <div className="mt-4">
      <ol className="space-y-2" aria-live="polite">
        {hints.slice(0, shown).map((h, i) => (
          <li key={h} className="rounded-2xl bg-gold/10 p-3 text-sm leading-relaxed text-gold-soft">
            <b className="text-gold">Hint {i + 1}:</b> {h}
          </li>
        ))}
      </ol>
      <button
        onClick={() => shown < hints.length && setShown(shown + 1)}
        aria-disabled={shown >= hints.length}
        className="mt-2 flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-gold-soft aria-disabled:text-haze"
      >
        <Lightbulb className="h-4 w-4" aria-hidden />
        {shown === 0 ? 'Show a hint' : shown < hints.length ? `Show hint ${shown + 1} of ${hints.length}` : 'That’s every hint'}
      </button>
    </div>
  );
}

export function PracticeSet({ problems }: { problems: PracticeProblem[] }) {
  return (
    <section className="mt-3 rounded-3xl border border-card-line bg-card p-4" aria-labelledby="practice">
      <h2 id="practice" tabIndex={-1} className="font-display text-2xl text-white outline-none">
        Practice problems
      </h2>
      <p className="mt-1 text-sm text-haze">Try as many times as you like. Round to two or three digits.</p>
      <ol className="divide-y divide-card-line">
        {problems.map((p, i) => (
          <Problem key={p.prompt} problem={p} number={i + 1} />
        ))}
      </ol>
    </section>
  );
}

function Problem({ problem, number }: { problem: PracticeProblem; number: number }) {
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<'right' | 'wrong' | 'invalid' | null>(null);
  const [tries, setTries] = useState(0);
  const [shake, setShake] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const right = result === 'right';

  const grade = (ok: boolean) => {
    setTries((t) => t + 1);
    setResult(ok ? 'right' : 'wrong');
    if (ok) {
      play('correct');
      setRevealed(true);
    } else {
      play('wrong');
      haptic(40);
      setShake((s) => s + 1);
    }
  };

  const message = right ? 'Correct.' : result === 'wrong' ? 'Not quite. Try again, or look at the solution.' : result === 'invalid' ? 'Enter your answer as a plain number.' : '';

  return (
    <li className="py-5 last:pb-1">
      <Announcer message={message} nonce={tries} />
      <p className="text-[15px] font-medium leading-relaxed text-white" id={`practice-${number}`}>
        {number}. {problem.prompt}
      </p>
      <div className={shakeClass(shake)}>
        {problem.numeric && (
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (right) return;
              const v = parseAnswer(typed);
              if (v === null) return setResult('invalid');
              const { value, tolerancePercent } = problem.numeric!;
              grade(Math.abs(v - value) <= Math.abs(value) * (tolerancePercent / 100));
            }}
          >
            <div className="relative min-w-0 flex-1">
              <input
                inputMode="decimal"
                autoComplete="off"
                aria-label={`Answer in ${problem.numeric.unit}`}
                aria-describedby={`practice-${number}`}
                value={typed}
                readOnly={right}
                onChange={(e) => {
                  setTyped(e.target.value);
                  setResult(null);
                }}
                className="h-12 w-full rounded-2xl border border-slate-500 bg-ink-700 pl-4 pr-16 font-mono text-base text-white"
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-haze">{problem.numeric.unit}</span>
            </div>
            <button type="submit" aria-disabled={right} className="h-12 shrink-0 rounded-2xl bg-nebula px-5 font-bold text-ink aria-disabled:opacity-60">
              Check
            </button>
          </form>
        )}
        {problem.choices && (
          <div className="mt-3 space-y-2" role="group" aria-labelledby={`practice-${number}`}>
            {problem.choices.options.map((o, i) => {
              const isPicked = picked === i;
              return (
                <button
                  key={o}
                  aria-pressed={isPicked}
                  aria-disabled={right}
                  onClick={() => {
                    if (right) return;
                    setPicked(i);
                    grade(i === problem.choices!.correct);
                  }}
                  className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-left text-[15px] ${
                    isPicked ? (right ? 'border-mint/60 bg-mint/10 text-mint-soft' : 'border-coral/60 bg-coral/10 text-coral-soft') : 'border-card-line bg-ink-700 text-slate-200'
                  }`}
                >
                  {o}
                  {isPicked && (right ? <Check className="h-5 w-5 shrink-0" aria-hidden /> : <X className="h-5 w-5 shrink-0" aria-hidden />)}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {message && (
        <p aria-hidden className={`mt-2 text-sm font-semibold ${right ? 'text-mint' : 'text-coral-soft'}`}>
          {message}
        </p>
      )}
      {!right && (
        <button
          onClick={() => setRevealed((r) => !r)}
          aria-expanded={revealed}
          className="mt-1 min-h-11 rounded-xl px-2 text-sm font-semibold text-nebula-soft"
        >
          {revealed ? 'Hide solution' : 'Show solution'}
        </button>
      )}
      {revealed && <p className="mt-2 rounded-2xl bg-nebula/10 p-3 text-[15px] leading-relaxed text-nebula-soft">{problem.solution}</p>}
    </li>
  );
}
