'use client';

import Link from 'next/link';
import { BookOpen, FlaskConical, PartyPopper, Play, Target } from 'lucide-react';
import { useStore } from './StoreProvider';
import { ReadToggle, ReadingLink } from './ReadingLink';
import { courseProgress, nextStep, type Tally } from '@/data/studyPlan';
import type { Course } from '@/data/uaCourse';
import { readingSection } from '@/data/units';
import { play } from '@/lib/audio';

function Bar({ label, tally, tone }: { label: string; tally: Tally; tone: string }) {
  const pct = tally.total > 0 ? (tally.done / tally.total) * 100 : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-semibold text-slate-200">{label}</span>
        <span className="font-mono tabular-nums text-haze">
          {tally.done}/{tally.total}
        </span>
      </div>
      <div
        className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-label={`${label}: ${tally.done} of ${tally.total}`}
        aria-valuemin={0}
        aria-valuemax={tally.total}
        aria-valuenow={tally.done}
      >
        <div className={`h-full rounded-full transition-[width] duration-500 ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Course progress and the next unfinished reading, activity or practice set, in course order. */
export function StudyPlanCard({ course }: { course: Course }) {
  const { state, hydrated } = useStore();
  if (!hydrated) return <div className="mt-4 h-48 rounded-3xl border border-card-line bg-card" aria-hidden />;

  const progress = courseProgress(course, state);
  const step = nextStep(course, state);
  const m = step ? course.modules[step.moduleIndex] : null;
  const where = m ? `${course.moduleLabel ?? 'Module'} ${step!.moduleIndex + 1}: ${m.title}` : '';

  return (
    <section aria-labelledby="study-plan" className="mt-4 rounded-3xl border border-gold/40 bg-gradient-to-b from-gold/10 to-card p-4">
      <h2 id="study-plan" className="font-display text-xl text-white">
        Your {course.code} progress
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Bar label="Readings" tally={progress.readings} tone="bg-mint" />
        <Bar label="Activities" tally={progress.activities} tone="bg-gold" />
        <Bar label="Practice right" tally={progress.practice} tone="bg-nebula" />
      </div>

      <div className="mt-4 rounded-2xl border border-card-line bg-ink-700/60 p-3.5">
        {step ? (
          <>
            <p className="text-xs font-bold uppercase tracking-wider text-gold">Up next</p>
            <p className="mt-0.5 text-xs text-haze">{where}</p>
            {step.kind === 'read' && (
              <>
                <p className="mt-1 font-semibold text-white">Read: {step.topic.title}</p>
                <p className="text-sm text-slate-300">{step.topic.blurb}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <ReadingLink
                    reading={step.topic.reading}
                    aria-label={`Read ${step.topic.title}, OpenStax section ${readingSection(step.topic.reading)}, opens in a new tab`}
                    className="flex min-h-11 items-center gap-2 rounded-xl bg-gold px-4 text-sm font-bold text-ink transition hover:brightness-105"
                  >
                    <BookOpen className="h-4 w-4" aria-hidden /> Read {readingSection(step.topic.reading)}
                  </ReadingLink>
                  <ReadToggle reading={step.topic.reading} title={step.topic.title} />
                </div>
              </>
            )}
            {step.kind === 'activity' && (
              <>
                <p className="mt-1 font-semibold text-white">Activity: {step.topic.title}</p>
                <p className="text-sm text-slate-300">{step.topic.blurb}</p>
                <Link
                  href={`/case/${step.topic.nodeId}`}
                  onClick={() => play('tap')}
                  className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-gold px-4 text-sm font-bold text-ink transition hover:brightness-105"
                >
                  <Play className="h-4 w-4 fill-ink" aria-hidden /> Start activity
                </Link>
              </>
            )}
            {step.kind === 'lab' && (
              <>
                <p className="mt-1 font-semibold text-white">Lab activity: {step.activity.label}</p>
                <p className="text-sm text-slate-300">A hands-on version of this lab. Try it before the real one.</p>
                <Link
                  href={step.activity.href}
                  onClick={() => play('tap')}
                  className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-gold px-4 text-sm font-bold text-ink transition hover:brightness-105"
                >
                  <FlaskConical className="h-4 w-4" aria-hidden /> Start lab activity
                </Link>
              </>
            )}
            {step.kind === 'practice' && (
              <>
                <p className="mt-1 font-semibold text-white">
                  Practice: {step.set.title}
                  {course.code === 'AY 102' && ` (${step.set.subtitle})`}
                </p>
                <p className="text-sm text-slate-300">
                  {step.toGo} {step.toGo === 1 ? 'question' : 'questions'} not answered right yet.
                </p>
                <Link
                  href={`/course/practice#${step.set.id}/todo`}
                  onClick={() => play('tap')}
                  className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-gold px-4 text-sm font-bold text-ink transition hover:brightness-105"
                >
                  <Target className="h-4 w-4" aria-hidden /> Practise the {step.toGo} to go
                </Link>
              </>
            )}
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm text-slate-200">
            <PartyPopper className="h-5 w-5 shrink-0 text-gold" aria-hidden />
            Everything in {course.code} is read, done and practised. Retake a practice set before an exam to keep it fresh.
          </p>
        )}
      </div>
    </section>
  );
}
