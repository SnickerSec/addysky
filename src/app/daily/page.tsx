'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Award, Calendar, Check, ChevronRight, Flame, Gem, Moon, Sparkles, Telescope, Timer, X } from 'lucide-react';
import { formatCountdown, useNow, useStore } from '@/components/StoreProvider';
import { QuizCard } from '@/components/QuizCard';
import { Celebration } from '@/components/Celebration';
import { MoonDisk } from '@/components/MoonDisk';
import { ObservatoryPanel } from '@/components/ObservatoryPanel';
import { ReminderButton } from '@/components/ReminderButton';
import { ShareButton } from '@/components/ShareButton';
import { dailySkyCard, formatElapsed } from '@/lib/shareCard';
import { dailySkyQuestions } from '@/lib/review';
import { asReviewQuestion, dailyCourseQuestions } from '@/data/uaPractice';
import { dateKey, msUntilMidnight } from '@/lib/retentionStore';
import { activeMeteorShower, moonPhaseInfo, skySeasonInfo, tonightHighlights } from '@/lib/physics/ephemeris';
import { computeObservatorySummary } from '@/lib/observatory';
import { SPIRE_SYNC_EVENT, loadSpireCareer } from '@/lib/spire/engine';
import type { SpireCareer } from '@/lib/spire/types';
import { play } from '@/lib/audio';

type Result = { id: string; nodeId: string; correct: boolean; course: boolean };
type Tab = 'sky' | 'observatory';
type SavedDailyResult = { date: string; marks: boolean[]; seconds: number };

const DAILY_RESULT_KEY = 'addysky.dailyResult.v1';

function loadSavedDailyResult(today: string): SavedDailyResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DAILY_RESULT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedDailyResult>;
    if (
      parsed.date === today &&
      Array.isArray(parsed.marks) &&
      parsed.marks.length > 0 &&
      parsed.marks.every((m) => typeof m === 'boolean') &&
      typeof parsed.seconds === 'number' &&
      Number.isFinite(parsed.seconds)
    ) {
      return { date: parsed.date, marks: parsed.marks, seconds: Math.max(0, Math.floor(parsed.seconds)) };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveDailyResult(entry: SavedDailyResult): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DAILY_RESULT_KEY, JSON.stringify(entry));
  } catch {
    // ignore storage errors
  }
}

/**
 * The page is built ahead of time, when neither the reader's date nor their save is known. Wait for
 * both, so the date and Moon are never the server's and the quiz knows which concepts were missed.
 */
export default function DailySkyPage() {
  const { hydrated } = useStore();
  if (hydrated) return <DailySky />;
  return (
    <div className="mx-auto max-w-3xl px-4 pb-8 pt-4" aria-busy="true">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-nebula">Daily Sky</p>
      <h1 className="mt-1 font-display text-3xl text-white">What’s up there tonight?</h1>
      <div className="mt-5 h-80 rounded-3xl border border-card-line bg-card" aria-hidden />
    </div>
  );
}

function DailySky() {
  const { state, finishDailySky, recordPracticeAnswer } = useStore();
  const today = dateKey();
  const now = useNow(1000);
  const [tab, setTab] = useState<Tab>('sky');
  const [spireCareer, setSpireCareer] = useState<SpireCareer>({ runsPlayed: 0, wins: 0, bestFloor: 0 });
  const [savedResult, setSavedResult] = useState<SavedDailyResult | null>(null);
  // Freeze today's set at mount so answering doesn't reshuffle it.
  const [{ questions, courseIds }] = useState(() => {
    // One or two course questions due for review take the last places; the sky questions put missed concepts first.
    const course = dailyCourseQuestions(state.practice);
    const sky = dailySkyQuestions(today, state.missedConcepts, state.completedNodeIds).slice(0, 3 - course.length);
    return { questions: [...sky, ...course.map(asReviewQuestion)], courseIds: new Set(course.map((q) => q.id)) };
  });
  const [phase, setPhase] = useState<'intro' | 'quiz' | 'done'>('intro');
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [reward, setReward] = useState<{ xpGained: number; gemsGained: number; streakExtended: boolean } | null>(null);
  const [burst, setBurst] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [finalSeconds, setFinalSeconds] = useState(0);

  useEffect(() => {
    const sync = () => {
      setSpireCareer(loadSpireCareer());
      setSavedResult(loadSavedDailyResult(today));
    };
    sync();
    window.addEventListener(SPIRE_SYNC_EVENT, sync);
    return () => window.removeEventListener(SPIRE_SYNC_EVENT, sync);
  }, [today]);

  const alreadyDone = state.dailySkyDate === today && phase !== 'done';
  const correctCount = results.filter((r) => r.correct).length;
  const elapsed = useMemo(() => (startedAt ? Math.floor((now - startedAt) / 1000) : 0), [now, startedAt]);

  // Real-date offline astronomy calculations anchored to today's local date
  const almanacDate = useMemo(() => new Date(`${today}T21:00:00`), [today]);
  const moon = useMemo(() => moonPhaseInfo(almanacDate), [almanacDate]);
  const seasonInfo = useMemo(() => skySeasonInfo(almanacDate), [almanacDate]);
  const shower = useMemo(() => activeMeteorShower(almanacDate), [almanacDate]);
  const highlights = useMemo(() => tonightHighlights(almanacDate), [almanacDate]);
  const observatory = useMemo(() => computeObservatorySummary(state, spireCareer), [state, spireCareer]);

  const dateLabel = useMemo(
    () =>
      almanacDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
    [almanacDate],
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pb-8 pt-4">
      <Celebration trigger={burst} />

      {/* ---------- Page Header & Tab Switcher ---------- */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-nebula">
            Daily Sky · {dateLabel}
          </p>
          <h1 className="mt-1 font-display text-3xl text-white">
            {tab === 'sky' ? 'What’s up there tonight?' : 'Your Observatory'}
          </h1>
        </div>
        <div
          role="tablist"
          aria-label="Daily Sky views"
          className="flex rounded-2xl border border-card-line bg-ink-700 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'sky'}
            onClick={() => {
              play('toggle');
              setTab('sky');
            }}
            className={`flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition sm:text-sm ${
              tab === 'sky' ? 'bg-nebula text-ink' : 'text-haze hover:text-white'
            }`}
          >
            <Telescope className="h-4 w-4" /> Tonight’s Sky
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'observatory'}
            onClick={() => {
              play('toggle');
              setTab('observatory');
            }}
            className={`flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition sm:text-sm ${
              tab === 'observatory' ? 'bg-gold text-ink' : 'text-haze hover:text-white'
            }`}
          >
            <Award className="h-4 w-4" /> Observatory
          </button>
        </div>
      </div>

      {tab === 'observatory' ? (
        <div className="mt-5">
          <ObservatoryPanel state={state} summary={observatory} />
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* ---------- Live Moon Phase & Seasonal Almanac ---------- */}
          <section
            aria-label="Tonight's Moon phase and sky almanac"
            className="animate-rise rounded-3xl border border-card-line bg-gradient-to-br from-[#141A33] via-card to-ink-700 p-5"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <MoonDisk phase={moon.phase} label={`${moon.name}, ${moon.illuminationPct}% illuminated`} size={88} />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-gold-soft">Live Lunar Phase</p>
                  <h2 className="font-display text-2xl text-white">{moon.name}</h2>
                  <p className="mt-0.5 font-mono text-xs text-slate-300">
                    {moon.illuminationPct}% lit · Day {moon.ageDays.toFixed(1)} of 29.5
                  </p>
                </div>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-2 text-xs sm:ml-auto sm:max-w-[264px]">
                <div className="rounded-2xl border border-card-line bg-black/25 p-2.5">
                  <p className="text-[10px] uppercase text-haze">
                    {moon.daysToFullMoon === 0 ? 'Peak phase' : 'Next Full Moon'}
                  </p>
                  <p className="mt-0.5 whitespace-nowrap font-mono text-sm font-bold text-gold-soft">
                    {moon.daysToFullMoon === 0 ? 'Tonight!' : `${moon.daysToFullMoon}d`}
                  </p>
                </div>
                <div className="rounded-2xl border border-card-line bg-black/25 p-2.5">
                  <p className="text-[10px] uppercase text-haze">{seasonInfo.season} Sky</p>
                  <p className="mt-0.5 whitespace-nowrap font-mono text-sm font-bold text-nebula-soft">
                    {seasonInfo.nextEvent.daysAway === 0
                      ? seasonInfo.nextEvent.name
                      : `${seasonInfo.nextEvent.daysAway}d · ${seasonInfo.nextEvent.dateLabel}`}
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-3.5 text-sm leading-relaxed text-slate-300">{moon.observingTip}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-haze">
              <span className="inline-flex items-center gap-1 rounded-full border border-card-line bg-ink-700/80 px-2.5 py-1">
                <Calendar className="h-3.5 w-3.5 text-nebula" />
                Next: <b className="text-slate-200">{seasonInfo.nextEvent.name}</b> ({seasonInfo.nextEvent.dateLabel})
              </span>
              {moon.daysToNewMoon > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-card-line bg-ink-700/80 px-2.5 py-1">
                  <Moon className="h-3.5 w-3.5 text-slate-400" />
                  Darkest sky (New Moon) in <b className="text-slate-200">{moon.daysToNewMoon}d</b>
                </span>
              )}
            </div>

            {shower && (
              <div className="mt-4 rounded-2xl border border-gold/40 bg-gold/10 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold">
                    <Sparkles className="h-4 w-4" /> Active Meteor Shower: {shower.name}
                  </p>
                  <span className="font-mono text-[11px] text-gold-soft">
                    Peak {shower.peakLabel} · {shower.rate}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  Radiant in <b className="text-white">{shower.radiant}</b> — {shower.tip}
                </p>
              </div>
            )}
          </section>

          {/* ---------- Daily Sky 3-Question Quiz ---------- */}
          {alreadyDone ? (
            <section className="rounded-3xl border border-nebula/30 bg-card p-6 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-nebula/15">
                <Check className="h-7 w-7 text-nebula" />
              </span>
              <h2 className="mt-3 font-display text-2xl text-white">Tonight’s quiz is logged</h2>
              <p className="mt-1 text-sm text-haze">Your streak is safe. A fresh Daily Sky appears in</p>
              <p className="mt-1 font-mono text-2xl font-bold text-gold">{formatCountdown(msUntilMidnight(new Date(now)))}</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500/10 px-3 py-2 text-sm text-orange-200">
                  <Flame className="h-4 w-4 fill-orange-400 text-orange-400" /> {state.streakCount}-day streak
                </span>
                <button
                  type="button"
                  onClick={() => {
                    play('tap');
                    setTab('observatory');
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/10 px-3.5 text-sm font-semibold text-gold-soft hover:bg-gold/15"
                >
                  <Award className="h-4 w-4" /> View Observatory ({observatory.earnedBadgeCount}/{observatory.badges.length} badges)
                </button>
              </div>
              {savedResult && (
                <div className="mx-auto mt-4 max-w-sm space-y-2.5 border-t border-card-line pt-4">
                  <p className="text-xs text-haze">
                    Today’s score:{' '}
                    <b className="text-white">
                      {savedResult.marks.filter(Boolean).length}/{savedResult.marks.length}
                    </b>{' '}
                    in {formatElapsed(savedResult.seconds)}
                  </p>
                  <ShareButton
                    card={dailySkyCard({
                      dateKey: today,
                      dateLabel,
                      marks: savedResult.marks,
                      seconds: savedResult.seconds,
                      streak: state.streakCount,
                      moonName: moon.name,
                    })}
                    className="w-full"
                  />
                </div>
              )}
            </section>
          ) : (
            <section>
              {phase === 'intro' && (
                <div className="animate-rise space-y-3">
                  <div className="rounded-3xl border border-card-line bg-card p-5">
                    <div className="flex items-start gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-nebula/15 text-nebula">
                        <Telescope className="h-6 w-6" />
                      </span>
                      <div>
                        <h2 className="font-display text-xl text-white">Daily Sky Challenge</h2>
                        <p className="mt-1 text-sm leading-relaxed text-slate-300">
                          {courseIds.size > 0
                            ? `Three rapid-fire questions: ${3 - courseIds.size} about the sky and ${courseIds.size} from your course that ${courseIds.size === 1 ? 'is' : 'are'} due for review. Takes under 3 minutes.`
                            : 'Three rapid-fire questions about tonight’s sky, tailored to reinforce concepts you’ve missed. Takes under 3 minutes.'}
                        </p>
                      </div>
                    </div>
                    <ul className="mt-4 flex flex-wrap gap-3 text-xs text-slate-300">
                      <li className="flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-gold" /> Up to {3 * 5 + 15} XP
                      </li>
                      <li className="flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-1.5">
                        <Gem className="h-3.5 w-3.5 text-sky-300" /> Up to 14 gems
                      </li>
                      <li className="flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-1.5">
                        <Flame className="h-3.5 w-3.5 text-orange-400" /> Protects your streak
                      </li>
                    </ul>
                    <button
                      onClick={() => {
                        play('whoosh');
                        setStartedAt(Date.now());
                        setPhase('quiz');
                      }}
                      className="mt-4 min-h-12 w-full rounded-2xl bg-nebula text-sm font-bold text-ink transition hover:brightness-105 active:scale-[0.99]"
                    >
                      Start tonight’s 3-question quiz
                    </button>
                  </div>
                </div>
              )}

              {phase === 'quiz' && (
                <div>
                  <div className="mb-3 flex items-center gap-3">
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
                    {courseIds.has(questions[idx].id) && (
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-gold">From your course · review</p>
                    )}
                    <QuizCard
                      key={questions[idx].id}
                      question={questions[idx]}
                      salt={today}
                      focusOnMount
                      onAnswered={(ok) => {
                        const { id, nodeId } = questions[idx];
                        const course = courseIds.has(id);
                        setResults((r) => [...r, { id, nodeId, correct: ok, course }]);
                        if (course) recordPracticeAnswer(id, ok);
                      }}
                      continueLabel={() => (idx < questions.length - 1 ? 'Next question' : 'See results')}
                      onContinue={() => {
                        if (idx < questions.length - 1) {
                          setIdx(idx + 1);
                          return;
                        }
                        // Course answers are already saved by question; missed concepts are investigations only.
                        const sky = results.filter((r) => !r.course);
                        const missed = sky.filter((r) => !r.correct).map((r) => r.nodeId);
                        const cleared = sky.filter((r) => r.correct).map((r) => r.nodeId);
                        const totalSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
                        setReward(finishDailySky(correctCount, missed, cleared));
                        const entry: SavedDailyResult = { date: today, marks: results.map((r) => r.correct), seconds: totalSec };
                        saveDailyResult(entry);
                        setSavedResult(entry);
                        play('chime');
                        setBurst((b) => b + 1);
                        setFinalSeconds(totalSec);
                        setPhase('done');
                      }}
                    />
                  </div>
                </div>
              )}

              {phase === 'done' && reward && (
                <div className="animate-rise space-y-4">
                  <div className="rounded-3xl border border-mint/30 bg-card p-5 text-center">
                    <p className="font-display text-4xl text-white">
                      {correctCount}/{questions.length}
                    </p>
                    <p className="text-sm text-haze">answered in {formatElapsed(finalSeconds)}</p>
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
                    <ShareButton
                      card={dailySkyCard({
                        dateKey: today,
                        dateLabel,
                        marks: results.map((r) => r.correct),
                        seconds: finalSeconds,
                        streak: state.streakCount,
                        moonName: moon.name,
                      })}
                      className="mt-4 w-full"
                    />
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
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        play('tap');
                        setTab('observatory');
                      }}
                      className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-card-line bg-card text-sm font-semibold text-white hover:border-gold/50"
                    >
                      <Award className="h-4 w-4 text-gold" /> Observatory
                    </button>
                    <Link
                      href="/atlas"
                      className="flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-gold text-sm font-bold text-ink"
                    >
                      Back to Atlas
                    </Link>
                  </div>
                </div>
              )}
            </section>
          )}

          {phase !== 'quiz' && <ReminderButton doneToday={state.dailySkyDate === today} className="w-full" />}

          {/* ---------- Seasonal Real-Sky Highlights ---------- */}
          {phase !== 'quiz' && (
            <section>
              <div className="mb-2.5 flex items-baseline justify-between gap-2">
                <h2 className="font-display text-xl text-white">Visible in the {seasonInfo.season.toLowerCase()} sky</h2>
                <span className="text-xs text-haze">Northern Hemisphere evenings</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {highlights.map((h) => (
                  <Link
                    key={h.title}
                    href={`/case/${h.nodeId}`}
                    className="group flex flex-col justify-between rounded-2xl border border-card-line bg-card p-4 transition hover:border-gold/50"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold uppercase tracking-wider text-gold-soft">{h.constellation}</span>
                        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-haze">{h.gear}</span>
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-semibold text-white group-hover:text-gold-soft">
                        {h.title}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-nebula-soft">{h.direction}</p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-300">{h.tip}</p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-gold-soft">
                      Explore investigation {h.nodeId} <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
