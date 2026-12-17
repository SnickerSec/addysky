'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, BookOpen, Check, ChevronDown, ExternalLink, FlaskConical, GraduationCap, HelpCircle, Info, Play, Target } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { TopicRow, isDone, isTopicMastered } from '@/components/TopicRow';
import { UA_COURSES, courseTopics, topicByReading, type Course } from '@/data/uaCourse';
import { setProgress } from '@/data/uaPractice';
import { isLabDone, labActivityId, modulePracticeSet } from '@/data/studyPlan';
import { StudyPlanCard } from '@/components/StudyPlanCard';
import { readingSection } from '@/data/units';
import { ReadingLink } from '@/components/ReadingLink';
import { play } from '@/lib/audio';
import { BottomSheet } from '@/components/BottomSheet';

export default function CoursePage() {
  const { state } = useStore();
  const [code, setCode] = useState<Course['code']>(UA_COURSES[0].code);
  const [aboutOpen, setAboutOpen] = useState(false);
  const course = UA_COURSES.find((c) => c.code === code) ?? UA_COURSES[0];
  const completed = state.completedNodeIds;
  const isLab = course.code === 'AY 102';
  /** A course question is covered once its activity is done, or, with no activity, its reading is marked read. */
  const questionCovered = (topic: NonNullable<ReturnType<typeof topicByReading>>) =>
    topic.nodeId ? isDone(topic, completed) : !!state.readings[topic.reading]?.read;
  const questionTopics = (course.questions ?? []).map((q) => topicByReading(q.reading)).filter((t) => !!t);
  const courseQuestionCount = questionTopics.length;
  const questionsCovered = questionTopics.filter(questionCovered).length;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-5 md:pt-8">
      <section className="rounded-3xl border border-[#9e1b32]/50 bg-gradient-to-b from-[#9e1b32]/20 via-card to-card p-5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-coral-soft">
              <GraduationCap className="h-4 w-4" aria-hidden /> University of Alabama
            </p>
            <h1 className="mt-1 font-display text-3xl text-white">Course guide</h1>
          </div>
          {/* Course facts for the selected tab: credits, catalog description, study tips. */}
          <button
            type="button"
            onClick={() => {
              play('tap');
              setAboutOpen(true);
            }}
            aria-label={`About ${course.code}: credits and course details`}
            className="-mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-haze transition hover:bg-white/10 hover:text-white"
          >
            <Info className="h-5 w-5" aria-hidden />
          </button>
        </div>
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

      <BottomSheet open={aboutOpen} onClose={() => setAboutOpen(false)} title={`About ${course.code}`}>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-haze">
          {course.name} · {course.credits}
        </p>
        <div className="mt-2">
          <p className="text-sm leading-relaxed text-slate-300">{course.catalog}</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-300 marker:text-haze">
            {course.details.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
          <p className="mt-3 flex gap-2 text-sm leading-relaxed text-slate-300">
            {isLab ? (
              <>
                <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-mint" aria-hidden />
                <span>
                  Every lab below has a hands-on activity: try it before the lab. Six are{' '}
                  <Link href="/course/labs" className="font-semibold text-mint underline underline-offset-2">
                    lab activities
                  </Link>{' '}
                  that work like the lab’s own exercises, and the rest open the matching simulator in the Free Lab. The{' '}
                  <b className="text-white">Class</b> level practice problems are good prep for the lab quizzes. Your own section’s syllabus is in UA’s{' '}
                  <a href="https://syllabi.ua.edu/front/#/Browse" target="_blank" rel="noopener noreferrer" className="font-semibold text-mint underline underline-offset-2">
                    syllabus repository
                  </a>
                  .
                </span>
              </>
            ) : (
              <>
                <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
                <span>
                  AY 101 uses very little math, so the <b className="text-white">Intuition</b> level of each activity matches it best. Try{' '}
                  <b className="text-white">Class</b> level when you want practice problems. For exam prep, see{' '}
                  <a
                    href="https://pages.astronomy.ua.edu/keel/ay101/hints.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-gold underline underline-offset-2"
                  >
                    how to study for AY 101, from a UA astronomy professor
                  </a>
                  .
                </span>
              </>
            )}
          </p>
        </div>
      </BottomSheet>

      <div role="tabpanel" aria-label={`${course.code} ${course.name}`}>
        <StudyPlanCard course={course} />

        <Link
          href="/course/practice"
          onClick={() => play('tap')}
          className="mt-4 flex min-h-16 items-center gap-3 rounded-3xl border border-gold/40 bg-gradient-to-r from-gold/15 to-card p-4 transition hover:border-gold/70 active:scale-[0.99]"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold/20 text-gold">
            <Target className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-white">Practice questions</span>
            <span className="block text-xs text-haze">{isLab ? 'Practice for Quiz 1, 2 and 3' : 'A practice set for every module'}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-haze" aria-hidden />
        </Link>

        {course.questions && (
          // Closed by default; the count says how many are covered.
          <details className="group mt-4 rounded-3xl border border-gold/30 bg-card">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-3xl px-4 py-2 [&::-webkit-details-marker]:hidden">
              <HelpCircle className="h-5 w-5 shrink-0 text-gold" aria-hidden />
              <span className="min-w-0 flex-1 text-sm font-semibold text-white">
                Questions {course.code} answers{' '}
                <span className="font-normal text-haze">
                  · {questionsCovered}/{courseQuestionCount} covered
                </span>
              </span>
              <ChevronDown className="h-5 w-5 shrink-0 text-haze transition group-open:rotate-180" aria-hidden />
            </summary>
            <div className="border-t border-card-line px-4 pb-2 pt-3">
              <p className="text-sm text-haze">From the course profile. If you can explain each one, you know the course.</p>
              <ul className="mt-2 divide-y divide-card-line">
                {course.questions.map(({ prompt, reading }) => {
                  const topic = topicByReading(reading);
                  if (!topic) return null;
                  const done = isDone(topic, completed);
                  const covered = questionCovered(topic);
                  return (
                    <li key={prompt} className="flex items-center gap-3 py-2.5">
                      <span className="min-w-0 flex-1 text-sm font-medium leading-snug text-white">
                        {prompt}
                        {covered && (
                          <Check
                            className="ml-1.5 inline h-4 w-4 text-mint"
                            strokeWidth={2.75}
                            aria-label={topic.nodeId ? 'Activity done' : 'Reading marked as read'}
                          />
                        )}
                      </span>
                      {topic.nodeId ? (
                        <Link
                          href={`/case/${topic.nodeId}`}
                          onClick={() => play('tap')}
                          aria-label={`Activity for: ${prompt}`}
                          className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gold px-3 text-xs font-bold text-ink transition hover:brightness-105"
                        >
                          <Play className="h-3.5 w-3.5 fill-ink" aria-hidden /> {done ? 'Redo' : 'Activity'}
                        </Link>
                      ) : (
                        <ReadingLink
                          reading={reading}
                          aria-label={`Read about: ${prompt}, OpenStax section ${readingSection(reading)}, opens in a new tab`}
                          className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-500 px-3 text-xs font-semibold text-slate-200 transition hover:border-white"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden /> Read {readingSection(reading)}
                        </ReadingLink>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>
        )}

        {course.scheduleNote && <p className="mt-4 text-sm leading-relaxed text-haze">{course.scheduleNote}</p>}
        <ol className="mt-4 space-y-3">
          {course.modules.map((m, i) => {
            const topics = courseTopics(m);
            const labs = (m.activities ?? []).filter((a) => labActivityId(a));
            const activities = topics.filter((t) => t.nodeId);
            const done = activities.filter((t) => isDone(t, completed)).length + labs.filter((a) => isLabDone(state, a)).length;
            const activityCount = activities.length + labs.length;
            const readCount = topics.filter((t) => state.readings[t.reading]?.read).length;
            const complete = activityCount > 0 && done === activityCount;
            const practice = modulePracticeSet(course, i);
            const pp = practice ? setProgress(practice, state.practice) : null;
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
                      <span className="block text-base font-semibold text-white">
                        {course.moduleLabel && <span className="text-haze">{course.moduleLabel} {i + 1}: </span>}
                        {m.title}
                      </span>
                      <span className="block text-sm text-haze">{m.summary}</span>
                      {m.note && <span className="mt-1 block text-xs font-semibold text-gold">{m.note}</span>}
                      <span className="mt-1 block text-xs font-semibold text-mint-soft">
                        {topics.length} {topics.length === 1 ? 'topic' : 'topics'}
                        {activityCount > 0 && ` · ${done}/${activityCount} activities done`}
                        {readCount > 0 && ` · ${readCount}/${topics.length} read`}
                      </span>
                    </span>
                    <ChevronDown className="h-5 w-5 shrink-0 text-haze transition group-open:rotate-180" aria-hidden />
                  </summary>
                  <ul className="divide-y divide-card-line border-t border-card-line px-4">
                    {topics.map((t) => (
                      <TopicRow
                        key={t.reading}
                        topic={t}
                        done={isDone(t, completed)}
                        mastered={isTopicMastered(t, state.completedModes)}
                        hasOtherActivity={!!m.activities?.length}
                      />
                    ))}
                  </ul>
                  {m.activities?.map((a) => (
                    <Link
                      key={a.href}
                      href={a.href}
                      onClick={() => play('tap')}
                      className="flex min-h-12 items-center gap-2 border-t border-card-line px-4 text-sm font-semibold text-mint hover:text-mint-soft"
                    >
                      <FlaskConical className="h-4 w-4 shrink-0" aria-hidden />
                      {a.label}
                      {isLabDone(state, a) && <Check className="h-4 w-4 shrink-0" strokeWidth={2.75} aria-label="Done" />}
                    </Link>
                  ))}
                  {practice && (
                    <Link
                      href={`/course/practice#${practice.id}`}
                      onClick={() => play('tap')}
                      className="flex min-h-12 items-center gap-2 border-t border-card-line px-4 text-sm font-semibold text-gold hover:text-gold-soft"
                    >
                      <Target className="h-4 w-4" aria-hidden />
                      {isLab ? `${practice.title} (${practice.subtitle})` : 'Practice this module'} ·{' '}
                      {pp && pp.answered > 0 ? `${pp.right}/${pp.total} right` : `${pp?.total} questions`}
                    </Link>
                  )}
                </details>
              </li>
            );
          })}
        </ol>

        <div className="mt-5 flex flex-wrap gap-2">
          <a href={course.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200 transition hover:border-white">
            <ExternalLink className="h-4 w-4" aria-hidden /> Official {course.code} course page
          </a>
          <a href={course.pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200 transition hover:border-white">
            <ExternalLink className="h-4 w-4" aria-hidden /> Syllabus PDF
          </a>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-haze">
          Built from the Physics &amp; Astronomy department’s course pages; AY 101’s module order follows past syllabi. Each instructor posts the section’s calendar,
          exam dates and grading in Blackboard Learn, so go by that for dates.
        </p>
      </div>
    </div>
  );
}
