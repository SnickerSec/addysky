'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarClock, Check, ChevronRight, Flame, Play, RotateCcw, Target, Undo2 } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { QuizCard } from '@/components/QuizCard';
import { topicByReading } from '@/data/uaCourse';
import {
  PRACTICE,
  PRACTICE_SETS,
  REVIEW_SESSION_SIZE,
  asReviewQuestion,
  dueQuestions,
  missedQuestions,
  nextPracticeSet,
  practiceSet,
  progressOf,
  questionsFor,
  setProgress,
  type PracticeQuestion,
  type PracticeSet,
} from '@/data/uaPractice';
import { readingSection } from '@/data/units';
import { ReadingLink } from '@/components/ReadingLink';
import { play } from '@/lib/audio';

interface Session {
  /** A set ID, 'missed' for the review of wrong answers across every set, or 'due' for spaced review. */
  key: string;
  eyebrow: string;
  title: string;
  /** Every question in the set or review; "Whole set again" starts these over. */
  pool: PracticeQuestion[];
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
  }, [finished, session?.attempt, session?.key]);

  const begin = (base: Omit<Session, 'questions' | 'index' | 'missed' | 'attempt'>, questions: PracticeQuestion[], attempt = 0) => {
    setSession({ ...base, questions: shuffle(questions), index: 0, missed: [], attempt });
    window.scrollTo({ top: 0 });
  };
  const setSessionBase = (set: PracticeSet) => ({
    key: set.id,
    eyebrow: `${set.course} · ${set.subtitle}`,
    title: set.title,
    pool: questionsFor(set),
  });
  const missedBase = (qs: PracticeQuestion[]) => ({ key: 'missed', eyebrow: 'Review', title: 'Questions you missed', pool: qs });
  const dueBase = (qs: PracticeQuestion[]) => ({ key: 'due', eyebrow: 'Review', title: 'Due for review', pool: qs });
  const pickSet = (set: PracticeSet, questions = questionsFor(set)) => {
    play('tap');
    begin(setSessionBase(set), questions);
  };
  const pickMissed = (qs: PracticeQuestion[]) => {
    play('tap');
    begin(missedBase(qs), qs);
  };

  const pickDue = (qs: PracticeQuestion[]) => {
    play('tap');
    begin(dueBase(qs), qs);
  };

  // /course/practice#ay101-3 opens that set straight away; #ay101-3/todo opens only the questions
  // not yet answered right; #missed reviews every wrong answer. Waits for the save, which knows
  // which those are.
  useEffect(() => {
    if (!hydrated) return;
    const [id, mode] = window.location.hash.slice(1).split('/');
    if (id === 'missed') {
      const qs = missedQuestions(state.practice);
      if (qs.length > 0) begin(missedBase(qs), qs);
      return;
    }
    const set = practiceSet(id);
    if (!set) return;
    const toDo = mode === 'todo' ? setProgress(set, state.practice).toDo : [];
    begin(setSessionBase(set), toDo.length > 0 ? toDo : questionsFor(set));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  if (!session) return <SetPicker onPick={pickSet} onReviewMissed={pickMissed} onReviewDue={pickDue} />;

  const { questions, index, missed, attempt } = session;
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
        {session.eyebrow}
      </p>
      <h1 className="font-display text-2xl text-white">{session.title}</h1>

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
        <Results session={session} streakExtended={streakExtended} onRetry={(qs) => {
            play('tap');
            begin(session, qs, attempt + 1);
          }} />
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
  const { pool, questions, missed } = session;
  const progress = progressOf(pool, state.practice);
  const review = session.key === 'missed' || session.key === 'due';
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
          {perfect ? (session.key === 'due' ? 'Every one right. They’ll come back after a longer gap.' : 'Every one right. You could explain this module to someone else.') : 'Review the topics below, then try the ones you missed again.'}
        </p>
        {(questions.length !== progress.total || progress.right !== score) && (
          <p className="mt-2 text-xs text-haze">
            {progress.right} of {progress.total} {review ? 'in this review' : 'in this set'} answered right so far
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
            onClick={() => onRetry(pool)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200 hover:border-white"
          >
            <RotateCcw className="h-4 w-4" aria-hidden /> {review ? 'All of them again' : 'Whole set again'}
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

function SetPicker({
  onPick,
  onReviewMissed,
  onReviewDue,
}: {
  onPick: (s: PracticeSet, questions?: PracticeQuestion[]) => void;
  onReviewMissed: (questions: PracticeQuestion[]) => void;
  onReviewDue: (questions: PracticeQuestion[]) => void;
}) {
  const { state, hydrated } = useStore();
  const [course, setCourse] = useState<PracticeSet['course']>('AY 101');
  const answers = hydrated ? state.practice : {};
  const overall = progressOf(PRACTICE, answers);
  const missed = missedQuestions(answers);
  const due = dueQuestions(answers);
  const dueNow = due.slice(0, REVIEW_SESSION_SIZE);
  const next = nextPracticeSet(answers);
  const nextLeft = next?.progress.toDo.length ?? 0;
  const nextStarted = (next?.progress.answered ?? 0) > 0;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-5 md:pt-8">
      <Link href="/course" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-haze hover:text-white">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Course guide
      </Link>
      <h1 className="mt-1 flex items-center gap-2 font-display text-3xl text-white">
        <Target className="h-7 w-7 text-gold" aria-hidden /> Practice questions
      </h1>
      <p className="mt-1 text-sm text-slate-300">
        Questions on <i>why</i> things happen, the way UA writes its exams. Each answer is explained.
      </p>

      <section aria-labelledby="practice-next" className="mt-4 rounded-3xl border border-gold/30 bg-gradient-to-b from-gold/10 to-card p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="practice-next" className="text-xs font-bold uppercase tracking-[0.18em] text-gold">
            {next ? (nextStarted ? 'Keep going' : 'Up next') : 'All done'}
          </h2>
          <span className="shrink-0 whitespace-nowrap font-mono text-xs tabular-nums text-haze">
            {overall.right}/{overall.total} right
          </span>
        </div>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-label={`All practice questions: ${overall.right} of ${overall.total} right`}
          aria-valuemin={0}
          aria-valuemax={overall.total}
          aria-valuenow={overall.right}
        >
          <div className="h-full rounded-full bg-gold" style={{ width: `${(overall.right / overall.total) * 100}%` }} />
        </div>
        {next ? (
          <button
            type="button"
            onClick={() => onPick(next.set, nextStarted ? next.progress.toDo : undefined)}
            className="mt-3 flex min-h-14 w-full items-center gap-3 rounded-2xl bg-gold px-4 py-2 text-left text-ink"
          >
            <Play className="h-5 w-5 shrink-0 fill-ink" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{next.set.title}</span>
              <span className="block text-xs text-ink/75">
                {next.set.course} {next.set.subtitle} · {nextStarted ? `${nextLeft} to go` : `${next.progress.total} questions`}
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0" aria-hidden />
          </button>
        ) : (
          <p className="mt-3 text-sm text-slate-200">Every set answered right. Questions come back here for review as they’re due.</p>
        )}
        {due.length > 0 && (
          <button
            type="button"
            onClick={() => onReviewDue(dueNow)}
            className="mt-2 flex min-h-11 w-full items-center gap-2 rounded-2xl border border-mint/50 bg-mint/10 px-4 text-sm font-semibold text-mint-soft hover:border-mint"
          >
            <CalendarClock className="h-4 w-4 shrink-0" aria-hidden />
            <span className="flex-1 text-left">
              Review {dueNow.length} due {dueNow.length === 1 ? 'question' : 'questions'}
            </span>
            <span className="text-xs text-haze">{due.length > dueNow.length ? `${due.length} due in all` : 'keep them fresh'}</span>
          </button>
        )}
        {missed.length > 0 && (
          <button
            type="button"
            onClick={() => onReviewMissed(missed)}
            className="mt-2 flex min-h-11 w-full items-center gap-2 rounded-2xl border border-slate-500 px-4 text-sm font-semibold text-slate-200 hover:border-white"
          >
            <Undo2 className="h-4 w-4 shrink-0" aria-hidden />
            <span className="flex-1 text-left">Review the {missed.length === 1 ? 'one' : missed.length} I got wrong</span>
            <span className="text-xs text-haze">all sets</span>
          </button>
        )}
      </section>

      <div role="tablist" aria-label="Course" className="mt-5 grid grid-cols-2 gap-1 rounded-2xl border border-card-line bg-ink-700 p-1">
        {(['AY 101', 'AY 102'] as const).map((c) => {
          const on = c === course;
          return (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                play('toggle');
                setCourse(c);
              }}
              className={`min-h-11 rounded-xl px-3 text-sm font-bold transition ${on ? 'bg-gold text-ink' : 'text-haze hover:text-white'}`}
            >
              {c === 'AY 101' ? 'AY 101 modules' : 'AY 102 quizzes'}
            </button>
          );
        })}
      </div>

      <ul role="tabpanel" aria-label={course} className="mt-3 divide-y divide-card-line rounded-3xl border border-card-line bg-card px-4">
        {PRACTICE_SETS.filter((s) => s.course === course).map((s) => {
          const p = setProgress(s, answers);
          const started = p.answered > 0;
          const left = p.toDo.length;
          const complete = left === 0;
          // A half-done set opens on the questions still to go; the results screen offers the whole set.
          const openToDo = started && !complete;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onPick(s, openToDo ? p.toDo : undefined)}
                className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <span className="truncate">{s.title}</span>
                    {complete && <Check className="h-4 w-4 shrink-0 text-mint" aria-label="all right" />}
                  </span>
                  <span className="block text-xs text-haze">
                    {s.subtitle} ·{' '}
                    {!started
                      ? `${p.total} questions`
                      : complete
                        ? `all ${p.total} right`
                        : `${left} to go`}
                    {started && p.lastAt !== null && ` · practised ${lastPractised(p.lastAt)}`}
                  </span>
                  {started && (
                    <span
                      className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/10"
                      role="progressbar"
                      aria-label={`${s.title}: ${p.right} of ${p.total} right`}
                      aria-valuemin={0}
                      aria-valuemax={p.total}
                      aria-valuenow={p.right}
                    >
                      <span
                        className={`block h-full rounded-full ${complete ? 'bg-mint' : 'bg-gold'}`}
                        style={{ width: `${(p.right / p.total) * 100}%` }}
                      />
                    </span>
                  )}
                </span>
                {started && (
                  <span className={`shrink-0 font-mono text-sm tabular-nums ${complete ? 'text-mint' : 'text-slate-200'}`}>
                    {p.right}/{p.total}
                  </span>
                )}
                <ChevronRight className="h-5 w-5 shrink-0 text-haze" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
