'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ClipboardCheck, Flame, Undo2 } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { TopicsToReview } from '@/components/TopicsToReview';
import { PRACTICE_SETS, questionsFor, type PracticeSet } from '@/data/uaPractice';
import { EXAM_LENGTHS, buildExam, examPoolSize, gradeExam, type ExamQuestion, type ExamResult } from '@/lib/practiceExam';
import { optionOrder } from '@/lib/review';
import { play } from '@/lib/audio';

interface Exam {
  sets: PracticeSet[];
  questions: ExamQuestion[];
  /** Changes the order of the options from one exam to the next. */
  salt: string;
}

const toTop = () => window.scrollTo({ top: 0 });

/** A mock exam: no answers until the end. Nothing is saved until it's finished. */
export default function ExamPage() {
  const { recordPracticeAnswers, finishPracticeSet } = useStore();
  const [exam, setExam] = useState<Exam | null>(null);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [streakExtended, setStreakExtended] = useState(false);

  const start = (sets: PracticeSet[], length: number) => {
    play('tap');
    setResult(null);
    setExam({ sets, questions: buildExam(sets, length), salt: String(Date.now()) });
    toTop();
  };
  const finish = (picks: Record<string, number>) => {
    if (!exam) return;
    play('tap');
    const graded = gradeExam(exam.questions, exam.sets, picks);
    recordPracticeAnswers(graded.answers);
    setStreakExtended(graded.answers.length > 0 && finishPracticeSet().streakExtended);
    setResult(graded);
    toTop();
  };
  const leave = () => {
    play('tap');
    setExam(null);
    setResult(null);
    toTop();
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-5 md:pt-8">
      {exam && result ? (
        <Results exam={exam} result={result} streakExtended={streakExtended} onNew={leave} />
      ) : exam ? (
        <Questions exam={exam} onFinish={finish} onLeave={leave} />
      ) : (
        <Setup onStart={start} />
      )}
    </div>
  );
}

function Setup({ onStart }: { onStart: (sets: PracticeSet[], length: number) => void }) {
  const [course, setCourse] = useState<PracticeSet['course']>('AY 101');
  const [chosen, setChosen] = useState<string[]>([]);
  const [wanted, setWanted] = useState(20);
  const available = PRACTICE_SETS.filter((s) => s.course === course);
  const sets = available.filter((s) => chosen.includes(s.id));
  const pool = examPoolSize(sets);
  const length = Math.min(wanted, pool);
  const lengths = [...EXAM_LENGTHS.filter((n) => n < pool), pool];
  const all = sets.length === available.length;

  return (
    <>
      <Link href="/course/practice" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-haze hover:text-white">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Practice questions
      </Link>
      <h1 className="mt-1 flex items-center gap-2 font-display text-3xl text-white">
        <ClipboardCheck className="h-7 w-7 text-gold" aria-hidden /> Practice exam
      </h1>
      <p className="mt-1 text-sm text-slate-300">Pick what’s on your exam. You won’t see any answers until you finish.</p>

      <div role="group" aria-label="Course" className="mt-5 grid grid-cols-2 gap-1 rounded-2xl border border-card-line bg-ink-700 p-1">
        {(['AY 101', 'AY 102'] as const).map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={c === course}
            onClick={() => {
              play('toggle');
              setCourse(c);
              setChosen([]);
            }}
            className={`min-h-11 rounded-xl px-3 text-sm font-bold transition ${c === course ? 'bg-gold text-ink' : 'text-haze hover:text-white'}`}
          >
            {c === 'AY 101' ? 'AY 101 modules' : 'AY 102 quizzes'}
          </button>
        ))}
      </div>

      <fieldset className="mt-3 rounded-3xl border border-card-line bg-card px-4 pb-1">
        <legend className="sr-only">{course === 'AY 101' ? 'Modules to include' : 'Quizzes to include'}</legend>
        <div className="flex justify-end border-b border-card-line">
          <button
            type="button"
            onClick={() => setChosen(all ? [] : available.map((s) => s.id))}
            className="min-h-11 px-1 text-sm font-semibold text-gold"
          >
            {all ? 'Clear all' : 'Select all'}
          </button>
        </div>
        <div className="divide-y divide-card-line">
          {available.map((s) => (
            <label key={s.id} className="flex min-h-14 cursor-pointer items-center gap-3 py-2.5">
              <input
                type="checkbox"
                checked={chosen.includes(s.id)}
                onChange={(e) => setChosen(e.target.checked ? [...chosen, s.id] : chosen.filter((id) => id !== s.id))}
                className="h-5 w-5 shrink-0 accent-gold"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-white">{s.title}</span>
                <span className="block text-xs text-haze">
                  {s.subtitle} · {questionsFor(s).length} questions
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {pool > 0 && (
        <div role="group" aria-label="Number of questions" className="mt-4 flex flex-wrap gap-2">
          {lengths.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={n === length}
              onClick={() => {
                play('toggle');
                setWanted(n === pool ? Infinity : n);
              }}
              className={`min-h-11 flex-1 whitespace-nowrap rounded-xl border px-3 text-sm font-semibold ${
                n === length ? 'border-gold bg-gold/15 text-gold' : 'border-slate-500 text-slate-200 hover:border-white'
              }`}
            >
              {n === pool ? `All ${n}` : n}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        disabled={pool === 0}
        onClick={() => onStart(sets, length)}
        className="mt-4 min-h-12 w-full rounded-2xl bg-gold font-bold text-ink disabled:bg-white/10 disabled:text-haze"
      >
        {pool === 0 ? `Pick at least one ${course === 'AY 101' ? 'module' : 'quiz'}` : `Start ${length}-question exam`}
      </button>
    </>
  );
}

function Questions({ exam, onFinish, onLeave }: { exam: Exam; onFinish: (picks: Record<string, number>) => void; onLeave: () => void }) {
  const { questions, salt } = exam;
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [leaving, setLeaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { question } = questions[index];
  const blanks = questions.flatMap((q, i) => (picks[q.question.id] === undefined ? [i] : []));
  const last = index === questions.length - 1;

  // Start each question at its prompt, for keyboards, screen readers and small screens.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    toTop();
  }, [index]);

  const go = (i: number) => {
    play('tap');
    setChecking(false);
    setIndex(i);
  };

  return (
    <>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-coral-soft">Practice exam</p>
        {leaving ? (
          <span className="flex items-center gap-3 text-sm">
            <button type="button" onClick={onLeave} className="min-h-11 font-semibold text-coral-soft">
              Discard exam
            </button>
            <button type="button" onClick={() => setLeaving(false)} className="min-h-11 font-semibold text-slate-200">
              Keep going
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => (blanks.length === questions.length ? onLeave() : setLeaving(true))}
            className="min-h-11 text-sm font-semibold text-haze hover:text-white"
          >
            Leave
          </button>
        )}
      </div>

      <section className="mt-2 rounded-3xl border border-card-line bg-card p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
            <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
          </div>
          <span className="font-mono text-xs tabular-nums text-haze">
            {index + 1}/{questions.length}
          </span>
        </div>
        <h1 ref={heading} tabIndex={-1} id="exam-prompt" className="mb-4 text-balance text-[17px] font-medium leading-snug text-white outline-none">
          {question.prompt}
        </h1>
        <div role="group" aria-labelledby="exam-prompt" className="space-y-2.5">
          {optionOrder(question.id, question.options.length, salt).map((i) => {
            const on = picks[question.id] === i;
            return (
              <button
                key={`${question.id}-${i}`}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  play('toggle');
                  setChecking(false);
                  setPicks({ ...picks, [question.id]: i });
                }}
                className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-[15px] transition active:scale-[0.99] ${
                  on ? 'border-gold bg-gold/15 text-white' : 'border-card-line bg-ink-700 text-slate-200 hover:border-nebula/50'
                }`}
              >
                {question.options[i]}
                {on && <Check className="h-5 w-5 shrink-0 text-gold" aria-hidden />}
              </button>
            );
          })}
        </div>

        {checking ? (
          <div className="mt-5" role="alert">
            <p className="text-sm text-slate-200">
              {blanks.length === 1 ? '1 question is blank and will count' : `${blanks.length} questions are blank and will count`} as missed.
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => go(blanks[0])} className="min-h-12 flex-1 rounded-2xl bg-gold px-3 font-bold text-ink">
                Go to {blanks.length === 1 ? 'it' : 'the first'}
              </button>
              <button type="button" onClick={() => onFinish(picks)} className="min-h-12 flex-1 rounded-2xl border border-slate-500 px-3 font-semibold text-slate-200">
                Finish anyway
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => go(index - 1)}
              className="min-h-12 flex-1 rounded-2xl border border-slate-500 font-semibold text-slate-200 disabled:opacity-40"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => (!last ? go(index + 1) : blanks.length > 0 ? setChecking(true) : onFinish(picks))}
              className="min-h-12 flex-[2] rounded-2xl bg-gold font-bold text-ink"
            >
              {last ? 'Finish exam' : picks[question.id] === undefined ? 'Skip for now' : 'Next question'}
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function Results({ exam, result, streakExtended, onNew }: { exam: Exam; result: ExamResult; streakExtended: boolean; onNew: () => void }) {
  const { right, total, blank, modules, missed, topics } = result;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <div className="space-y-4">
      <div className={`rounded-3xl border p-5 text-center ${missed.length === 0 ? 'border-mint/40 bg-mint/10' : 'border-card-line bg-card'}`}>
        <h1 ref={heading} tabIndex={-1} className="text-xs font-bold uppercase tracking-[0.18em] text-coral-soft outline-none">
          Exam results
        </h1>
        <p className="mt-2 font-display text-5xl tabular-nums text-white">{Math.round((right / total) * 100)}%</p>
        <p className="mt-1 text-sm text-slate-300">
          {right} of {total} right{blank > 0 && ` · ${blank} left blank`}
        </p>
        {streakExtended && (
          <p className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-orange-300">
            <Flame className="h-4 w-4 fill-orange-400 text-orange-400" aria-hidden /> Streak kept for today
          </p>
        )}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {missed.length > blank && (
            <Link href="/course/practice#missed" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-gold px-4 text-sm font-bold text-ink">
              <Undo2 className="h-4 w-4" aria-hidden /> Practice what I got wrong
            </Link>
          )}
          <button type="button" onClick={onNew} className="min-h-11 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200 hover:border-white">
            New exam
          </button>
        </div>
      </div>

      <div className="rounded-3xl border border-card-line bg-card p-4">
        <h2 className="font-semibold text-white">{exam.sets[0].course === 'AY 101' ? 'Score by module' : 'Score by quiz'}</h2>
        <ul className="mt-2 divide-y divide-card-line">
          {modules.map((m) => (
            <li key={m.set.id} className="py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-sm text-slate-200">{m.set.title}</span>
                <span className={`shrink-0 font-mono text-sm tabular-nums ${m.right === m.total ? 'text-mint' : 'text-slate-200'}`}>
                  {m.right}/{m.total}
                </span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
                <div className={`h-full rounded-full ${m.right === m.total ? 'bg-mint' : 'bg-gold'}`} style={{ width: `${(m.right / m.total) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <TopicsToReview readings={topics} />

      {missed.length > 0 && (
        <div className="rounded-3xl border border-card-line bg-card p-4">
          <h2 className="font-semibold text-white">Questions you missed</h2>
          <ul className="mt-2 divide-y divide-card-line">
            {missed.map(({ question: q, picked }) => (
              <li key={q.id} className="space-y-1.5 py-3 text-sm">
                <p className="font-medium text-white">{q.prompt}</p>
                <p className="text-coral-soft">{picked === null ? 'You left this blank' : `You said: ${q.options[picked]}`}</p>
                <p className="text-mint-soft">Answer: {q.options[0]}</p>
                <p className="leading-relaxed text-slate-300">{q.explanation}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
