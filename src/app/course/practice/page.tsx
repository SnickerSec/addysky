'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Award, BookOpen, ChevronRight, RotateCcw, Target } from 'lucide-react';
import { BestBadge } from '@/components/BestBadge';
import { useStore } from '@/components/StoreProvider';
import { QuizCard } from '@/components/QuizCard';
import { topicByReading } from '@/data/uaCourse';
import { PRACTICE_SETS, asReviewQuestion, practiceSet, questionsFor, type PracticeQuestion, type PracticeSet } from '@/data/uaPractice';
import { readingSection, readingUrl } from '@/data/units';
import { play } from '@/lib/audio';

interface Session {
  set: PracticeSet;
  questions: PracticeQuestion[];
  index: number;
  missed: PracticeQuestion[];
  attempt: number;
  /** Only a run through the whole set counts toward the saved best score. */
  full: boolean;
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

  const start = (set: PracticeSet, questions = questionsFor(set), attempt = 0) => {
    play('tap');
    const full = questions.length === questionsFor(set).length;
    setSession({ set, questions: shuffle(questions), index: 0, missed: [], attempt, full });
    window.scrollTo({ top: 0 });
  };

  // /course/practice#ay101-3 opens that set straight away.
  useEffect(() => {
    const set = practiceSet(window.location.hash.slice(1));
    if (set) setSession({ set, questions: shuffle(questionsFor(set)), index: 0, missed: [], attempt: 0, full: true });
  }, []);

  if (!session) return <SetPicker onPick={(s) => start(s)} />;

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
            onAnswered={() => undefined}
            continueLabel={() => (index + 1 < questions.length ? 'Next question' : 'See results')}
            onContinue={(correct) =>
              setSession({ ...session, index: index + 1, missed: correct ? missed : [...missed, questions[index]] })
            }
          />
        </section>
      ) : (
        <Results session={session} onRetry={(qs) => start(set, qs, attempt + 1)} />
      )}
    </div>
  );
}

function Results({ session, onRetry }: { session: Session; onRetry: (qs: PracticeQuestion[]) => void }) {
  const { set, questions, missed, full } = session;
  const score = questions.length - missed.length;
  const { recordPractice, state } = useStore();
  const [newBest, setNewBest] = useState(false);
  const recorded = useRef(false);
  useEffect(() => {
    if (!full || recorded.current) return;
    recorded.current = true;
    setNewBest(recordPractice(set.id, score, questions.length).newBest);
  }, [full, recordPractice, set.id, score, questions.length]);
  const best = state.practiceScores[set.id];
  const perfect = missed.length === 0;
  const missedReadings = [...new Set(missed.map((q) => q.reading))];
  return (
    <section className="mt-4 space-y-4" aria-live="polite">
      <div className={`rounded-3xl border p-5 text-center ${perfect ? 'border-mint/40 bg-mint/10' : 'border-card-line bg-card'}`}>
        <p className="font-display text-4xl text-white tabular-nums">
          {score}/{questions.length}
        </p>
        {full && newBest ? (
          <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-bold text-gold">
            <Award className="h-3.5 w-3.5" aria-hidden /> New best
          </p>
        ) : (
          best && (
            <p className="mt-1 text-xs font-semibold text-haze">
              Your best: {best.best}/{best.total}
            </p>
          )
        )}
        {!full && <p className="mt-1 text-xs text-haze">Retries of missed questions don’t change your saved best.</p>}
        <p className="mt-1 text-sm text-slate-300">
          {perfect ? 'Every one right. You could explain this module to someone else.' : 'Review the topics below, then try the ones you missed again.'}
        </p>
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
                  <a
                    href={readingUrl(r)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Read about ${topic?.title ?? r}, OpenStax section ${readingSection(r)}, opens in a new tab`}
                    className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-500 px-3 text-xs font-semibold text-slate-200 hover:border-white"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden /> Read {readingSection(r)}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function SetPicker({ onPick }: { onPick: (s: PracticeSet) => void }) {
  const { state } = useStore();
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
            {PRACTICE_SETS.filter((s) => s.course === course).map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => onPick(s)} className="flex min-h-14 w-full items-center gap-3 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-white">{s.title}</span>
                    <span className="block text-xs text-haze">
                      {s.subtitle} · {questionsFor(s).length} questions
                    </span>
                  </span>
                  {state.practiceScores[s.id] && (
                    <BestBadge best={state.practiceScores[s.id].best} total={state.practiceScores[s.id].total} />
                  )}
                  <ChevronRight className="h-5 w-5 shrink-0 text-haze" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
