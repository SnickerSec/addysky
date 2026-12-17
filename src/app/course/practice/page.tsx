'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronRight, Flame, RotateCcw, Target } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { QuizCard } from '@/components/QuizCard';
import { topicByReading } from '@/data/uaCourse';
import {
  PRACTICE_SETS,
  asReviewQuestion,
  practiceSet,
  questionsFor,
  setProgress,
  type PracticeQuestion,
  type PracticeSet,
} from '@/data/uaPractice';
import { readingSection } from '@/data/units';
import { ReadingLink } from '@/components/ReadingLink';
import { play } from '@/lib/audio';

interface Session {
  set: PracticeSet;
  questions: PracticeQuestion[];
  index: number;
  missed: PracticeQuestion[];
  attempt: number;
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function PracticePage() {
  const [session, setSession] = useState<Session | null>(null);
  const { state, hydrated, recordPracticeAnswer, finishPracticeSet } = useStore();
  const [streakExtended, setStreakExtended] = useState(false);
  const finished = !!session && session.index >= session.questions.length;

  // Finishing any set, or a retry, counts as studying today.
  useEffect(() => {
    if (finished) setStreakExtended(finishPracticeSet().streakExtended);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, session?.attempt, session?.set.id]);

  const start = (set: PracticeSet, questions = questionsFor(set), attempt = 0) => {
    play('tap');
    setSession({ set, questions: shuffle(questions), index: 0, missed: [], attempt });
    window.scrollTo({ top: 0 });
  };

  // /course/practice#ay101-3 opens that set straight away; #ay101-3/todo opens only the questions
  // not yet answered right. Waits for the save, which knows which those are.
  useEffect(() => {
    if (!hydrated) return;
    const [id, mode] = window.location.hash.slice(1).split('/');
    const set = practiceSet(id);
    if (!set) return;
    const toDo = mode === 'todo' ? setProgress(set, state.practice).toDo : [];
    setSession({ set, questions: shuffle(toDo.length > 0 ? toDo : questionsFor(set)), index: 0, missed: [], attempt: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  if (!session) return <SetPicker onPick={(s, qs) => start(s, qs)} />;

  const { set, questions, index, missed, attempt } = session;
  const done = index >= questions.length;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-5 md:pt-8">
      <button
        type="button"
        onClick={() => {
          play('tap');
          history.replaceState(null, '', '/course/practice');
          setSession(null);
        }}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-haze hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> All practice sets
      </button>
      <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-coral-soft">
        {set.course} · {set.subtitle}
      </p>
      <h1 className="font-display text-2xl text-white">{set.title}</h1>

      {!done ? (
        <section className="mt-4 rounded-3xl border border-card-line bg-card p-5">
          <div className="mb-4 flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
              <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${(index / questions.length) * 100}%` }} />
            </div>
            <span className="font-mono text-xs tabular-nums text-haze">
              {index + 1}/{questions.length}
            </span>
          </div>
          <QuizCard
            key={`${questions[index].id}-${attempt}`}
            question={asReviewQuestion(questions[index])}
            salt={String(attempt)}
            focusOnMount={index > 0}
            onAnswered={(correct) => recordPracticeAnswer(questions[index].id, correct)}
            continueLabel={() => (index + 1 < questions.length ? 'Next question' : 'See results')}
            onContinue={(correct) =>
              setSession({ ...session, index: index + 1, missed: correct ? missed : [...missed, questions[index]] })
            }
          />
        </section>
      ) : (
        <Results session={session} streakExtended={streakExtended} onRetry={(qs) => start(set, qs, attempt + 1)} />
      )}
    </div>
  );
}

function Results({
  session,
  streakExtended,
  onRetry,
}: {
  session: Session;
  streakExtended: boolean;
  onRetry: (qs: PracticeQuestion[]) => void;
}) {
  const { state } = useStore();
  const { set, questions, missed } = session;
  const progress = setProgress(set, state.practice);
  const score = questions.length - missed.length;
  const perfect = missed.length === 0;
  const missedReadings = [...new Set(missed.map((q) => q.reading))];
  return (
    <section className="mt-4 space-y-4" aria-live="polite">
      <div className={`rounded-3xl border p-5 text-center ${perfect ? 'border-mint/40 bg-mint/10' : 'border-card-line bg-card'}`}>
        <p className="font-display text-4xl text-white tabular-nums">
          {score}/{questions.length}
        </p>
        <p className="mt-1 text-sm text-slate-300">
          {perfect ? 'Every one right. You could explain this module to someone else.' : 'Review the topics below, then try the ones you missed again.'}
        </p>
        {(questions.length !== progress.total || progress.right !== score) && (
          <p className="mt-2 text-xs text-haze">
            {progress.right} of {progress.total} in this set answered right so far
          </p>
        )}
        {streakExtended && (
          <p className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-orange-300">
            <Flame className="h-4 w-4 fill-orange-400 text-orange-400" aria-hidden /> Streak kept for today
          </p>
        )}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {!perfect && (
            <button type="button" onClick={() => onRetry(missed)} className="min-h-11 rounded-xl bg-gold px-4 text-sm font-bold text-ink">
              Retry the {missed.length} I missed
            </button>
          )}
          <button
            type="button"
            onClick={() => onRetry(questionsFor(set))}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200 hover:border-white"
          >
            <RotateCcw className="h-4 w-4" aria-hidden /> Whole set again
          </button>
        </div>
      </div>

      {missedReadings.length > 0 && (
        <div className="rounded-3xl border border-card-line bg-card p-4">
          <h2 className="font-semibold text-white">Topics to review</h2>
          <ul className="mt-2 divide-y divide-card-line">
            {missedReadings.map((r) => {
              const topic = topicByReading(r);
              return (
                <li key={r} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1 text-sm text-slate-200">{topic?.title ?? r}</span>
                  {topic?.nodeId && (
                    <Link href={`/case/${topic.nodeId}`} className="min-h-10 shrink-0 rounded-xl bg-gold/15 px-3 py-2.5 text-xs font-bold text-gold">
                      Activity
                    </Link>
                  )}
                  <ReadingLink
                    reading={r}
                    aria-label={`Read about ${topic?.title ?? r}, OpenStax section ${readingSection(r)}, opens in a new tab`}
                    className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-500 px-3 text-xs font-semibold text-slate-200 hover:border-white"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden /> Read {readingSection(r)}
                  </ReadingLink>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function lastPractised(at: number, now = Date.now()): string {
  const days = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function SetPicker({ onPick }: { onPick: (s: PracticeSet, questions?: PracticeQuestion[]) => void }) {
  const { state, hydrated } = useStore();
  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-5 md:pt-8">
      <Link href="/course" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-haze hover:text-white">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Course guide
      </Link>
      <h1 className="mt-1 flex items-center gap-2 font-display text-3xl text-white">
        <Target className="h-7 w-7 text-gold" aria-hidden /> Practice questions
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">
        These test whether you understand <i>why</i> things happen, not whether you’ve memorized numbers, which is how UA’s astronomy
        instructors say they write exam questions. Each answer comes with an explanation.
      </p>

      {(['AY 102', 'AY 101'] as const).map((course) => (
        <section key={course} className="mt-6">
          <h2 className="font-display text-xl text-white">{course === 'AY 102' ? 'AY 102 lab quizzes' : 'AY 101 modules'}</h2>
          <ul className="mt-2 divide-y divide-card-line rounded-3xl border border-card-line bg-card px-4">
            {PRACTICE_SETS.filter((s) => s.course === course).map((s) => {
              const p = setProgress(s, hydrated ? state.practice : {});
              const started = p.answered > 0;
              const left = p.toDo.length;
              return (
                <li key={s.id} className="py-3">
                  <button type="button" onClick={() => onPick(s)} className="flex min-h-11 w-full items-center gap-3 text-left">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-white">{s.title}</span>
                      <span className="block text-xs text-haze">
                        {s.subtitle} · {p.total} questions
                        {started && p.lastAt !== null && ` · last practised ${lastPractised(p.lastAt)}`}
                      </span>
                    </span>
                    {started && (
                      <span className={`shrink-0 font-mono text-sm tabular-nums ${left === 0 ? 'text-mint' : 'text-slate-200'}`}>
                        {p.right}/{p.total}
                      </span>
                    )}
                    <ChevronRight className="h-5 w-5 shrink-0 text-haze" aria-hidden />
                  </button>
                  {started && (
                    <div className="mt-2 flex items-center gap-3">
                      <div
                        className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"
                        role="progressbar"
                        aria-label={`${s.title}: ${p.right} of ${p.total} right`}
                        aria-valuemin={0}
                        aria-valuemax={p.total}
                        aria-valuenow={p.right}
                      >
                        <div className={`h-full rounded-full ${left === 0 ? 'bg-mint' : 'bg-gold'}`} style={{ width: `${(p.right / p.total) * 100}%` }} />
                      </div>
                      {left > 0 && (
                        <button
                          type="button"
                          onClick={() => onPick(s, p.toDo)}
                          className="min-h-9 shrink-0 rounded-lg bg-gold/15 px-3 text-xs font-bold text-gold"
                        >
                          {left === p.total - p.answered ? `Try the ${left} new` : `Practise the ${left} to go`}
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
