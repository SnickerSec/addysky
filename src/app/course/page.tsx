'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Check, ChevronDown, FlaskConical, GraduationCap } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { TopicRow, isDone, isTopicMastered } from '@/components/TopicRow';
import { UA_COURSES, courseTopics, type Course } from '@/data/uaCourse';
import { play } from '@/lib/audio';

export default function CoursePage() {
  const { state } = useStore();
  const [code, setCode] = useState<Course['code']>(UA_COURSES[0].code);
  const course = UA_COURSES.find((c) => c.code === code) ?? UA_COURSES[0];
  const completed = state.completedNodeIds;
  const isLab = course.code === 'AY 102';

  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-5 md:pt-8">
      <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-haze hover:text-white">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Study
      </Link>

      <section className="mt-1 rounded-3xl border border-[#9e1b32]/50 bg-gradient-to-b from-[#9e1b32]/20 via-card to-card p-5">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-coral-soft">
          <GraduationCap className="h-4 w-4" aria-hidden /> University of Alabama
        </p>
        <h1 className="mt-1 font-display text-3xl text-white">Course guide</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          AY 101 is the lecture and AY 102 is the lab that goes with it. Here is every topic they cover, in course order, with a free
          reading and an activity where there is one.
        </p>

        <div role="tablist" aria-label="Course" className="mt-4 grid grid-cols-2 gap-1 rounded-2xl border border-card-line bg-ink-700 p-1">
          {UA_COURSES.map((c) => {
            const on = c.code === course.code;
            return (
              <button
                key={c.code}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  play('toggle');
                  setCode(c.code);
                }}
                className={`min-h-12 rounded-xl px-3 text-left transition ${on ? 'bg-gold text-ink' : 'text-haze hover:text-white'}`}
              >
                <span className="block text-sm font-bold">{c.code}</span>
                <span className={`block text-xs ${on ? 'text-ink/75' : ''}`}>{c.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div role="tabpanel" aria-label={`${course.code} ${course.name}`}>
        <div className="mt-4 rounded-3xl border border-card-line bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-nebula-soft">{course.credits}</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-300">{course.catalog}</p>
          <p className="mt-3 flex gap-2 text-sm leading-relaxed text-slate-300">
            {isLab ? (
              <>
                <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-mint" aria-hidden />
                <span>
                  Before each lab, open the matching simulator in the{' '}
                  <Link href="/sandbox" className="font-semibold text-mint underline underline-offset-2">
                    Free Lab
                  </Link>
                  . The star spectra and H-R diagram simulators match two of the labs closely.
                </span>
              </>
            ) : (
              <>
                <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
                <span>
                  AY 101 uses very little math, so the <b className="text-white">Intuition</b> level of each activity matches it best. Try{' '}
                  <b className="text-white">Class</b> level when you want practice problems.
                </span>
              </>
            )}
          </p>
        </div>

        <ol className="mt-4 space-y-3">
          {course.modules.map((m, i) => {
            const topics = courseTopics(m);
            const activities = topics.filter((t) => t.nodeId);
            const done = activities.filter((t) => isDone(t, completed)).length;
            const complete = activities.length > 0 && done === activities.length;
            return (
              <li key={m.title}>
                <details className={`group rounded-3xl border bg-card ${complete ? 'border-mint/35' : 'border-card-line'}`}>
                  <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-3xl p-4 [&::-webkit-details-marker]:hidden">
                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl font-display text-lg ${
                        complete ? 'bg-mint/15 text-mint' : 'bg-nebula/10 text-nebula'
                      }`}
                    >
                      {complete ? <Check className="h-5 w-5" strokeWidth={2.75} aria-label="Complete" /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-white">{m.title}</span>
                      <span className="block text-sm text-haze">{m.summary}</span>
                      <span className="mt-1 block text-xs font-semibold text-mint-soft">
                        {topics.length} {topics.length === 1 ? 'topic' : 'topics'}
                        {activities.length > 0 && ` · ${done}/${activities.length} activities done`}
                      </span>
                    </span>
                    <ChevronDown className="h-5 w-5 shrink-0 text-haze transition group-open:rotate-180" aria-hidden />
                  </summary>
                  <ul className="divide-y divide-card-line border-t border-card-line px-4">
                    {topics.map((t) => (
                      <TopicRow key={t.reading} topic={t} done={isDone(t, completed)} mastered={isTopicMastered(t, state.completedModes)} />
                    ))}
                  </ul>
                </details>
              </li>
            );
          })}
        </ol>

        <p className="mt-5 text-sm leading-relaxed text-haze">
          Built from UA’s course catalog and past AY 101 syllabi. Your instructor may cover topics in a different order or use a different
          textbook, so go by your own syllabus for dates and exams.
        </p>
      </div>
    </div>
  );
}
