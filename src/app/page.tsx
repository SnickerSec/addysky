'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  Compass,
  Orbit,
  Play,
  Search,
  Sparkles,
  Swords,
  Telescope,
  X,
} from 'lucide-react';
import { RestoreLink } from '@/components/PasskeyControls';
import { useStore } from '@/components/StoreProvider';
import { CURRICULUM, getNode, nextInvestigation } from '@/data/curriculum';
import { UNITS, readingSection, readingUrl, searchTopics, topicForNode, type Topic } from '@/data/units';
import { dateKey, isMastered, type MathMode } from '@/lib/retentionStore';
import { buildSandboxUrl } from '@/lib/sandboxUrl';
import { play } from '@/lib/audio';

type UnitFilter = 'all' | 'interactive' | 'remaining';

const QUICK_SEARCHES = ['Moon phases', 'Black holes', 'Habitable zone', 'Exoplanets', 'Redshift'];

const HERO_STARS = [
  { left: '8%', top: '20%', size: 2 },
  { left: '22%', top: '72%', size: 1.5 },
  { left: '46%', top: '14%', size: 2 },
  { left: '74%', top: '24%', size: 2.5 },
  { left: '88%', top: '66%', size: 1.5 },
  { left: '93%', top: '18%', size: 2 },
];

export default function StudyPage() {
  const { state, hydrated } = useStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<UnitFilter>('all');
  const completed = state.completedNodeIds;
  const completedModes = state.completedModes;
  const searching = query.trim() !== '';
  const results = searchTopics(query);
  const next = nextInvestigation(completed, completed[completed.length - 1]);
  const skyDue = state.dailySkyDate !== dateKey();
  const totalCases = CURRICULUM.length;
  const pct = totalCases > 0 ? Math.round((completed.length / totalCases) * 100) : 0;
  const masteredCount = CURRICULUM.filter((n) => isMastered(completedModes[n.id])).length;

  const visibleUnits = UNITS.map((u) => {
    const topics =
      filter === 'all'
        ? u.topics
        : filter === 'interactive'
          ? u.topics.filter((t) => Boolean(t.nodeId))
          : u.topics.filter((t) => Boolean(t.nodeId) && !completed.includes(t.nodeId!));
    return { unit: u, topics };
  }).filter(({ topics }) => topics.length > 0);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-5 md:pt-8">
      {/* ---------- Cosmic Header & Search ---------- */}
      <section className="relative overflow-hidden rounded-3xl border border-card-line bg-gradient-to-b from-[#131932] via-card to-card p-5 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0 opacity-60"
            style={{
              background:
                'radial-gradient(ellipse 75% 65% at 88% 0%, rgba(129,140,248,0.2), transparent 65%), radial-gradient(ellipse 55% 50% at 8% 100%, rgba(251,191,36,0.09), transparent 65%)',
            }}
          />
          {HERO_STARS.map((st, i) => (
            <span
              key={i}
              className="absolute rounded-full bg-white/75"
              style={{ left: st.left, top: st.top, width: `${st.size}px`, height: `${st.size}px` }}
            />
          ))}
        </div>

        <div className="relative z-10">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-gold">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> Visual-First Astronomy
          </p>
          <h1 className="mt-1 font-display text-3xl text-white md:text-4xl">What are you studying?</h1>

          {/* Course progress summary */}
          <div className="mt-3 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-gold to-nebula transition-[width] duration-700"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="shrink-0 font-mono text-xs text-slate-300 tabular-nums">
              {completed.length}/{totalCases} cases
              {masteredCount > 0 ? ` · ${masteredCount} mastered` : ''}
            </span>
          </div>

          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-haze" aria-hidden />
            <input
              type="text"
              role="searchbox"
              enterKeyHint="search"
              autoComplete="off"
              aria-label="Search topics"
              placeholder="Try “moon phases”, “black holes”, or “tides”"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
              className="h-14 w-full rounded-2xl border border-slate-500/80 bg-ink-700/95 pl-12 pr-14 text-base text-white placeholder:text-slate-400 focus:border-gold focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-xl text-haze hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          {!searching && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5" aria-label="Quick topic suggestions">
              <span className="mr-0.5 text-[11px] font-semibold text-haze">Popular:</span>
              {QUICK_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    play('tap');
                    setQuery(term);
                  }}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-gold/50 hover:bg-gold/10 hover:text-gold-soft"
                >
                  {term}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <p className="sr-only" role="status">
        {searching ? `${results.length} ${results.length === 1 ? 'topic' : 'topics'} found` : ''}
      </p>

      {searching ? (
        <section className="mt-5" aria-label="Search results">
          {results.length ? (
            <ul className="divide-y divide-card-line rounded-3xl border border-card-line bg-card px-4">
              {results.map(({ unit, topic }) => (
                <TopicRow
                  key={topic.reading}
                  topic={topic}
                  unitTitle={unit.title}
                  done={isDone(topic, completed)}
                  mastered={isTopicMastered(topic, completedModes)}
                />
              ))}
            </ul>
          ) : (
            <div className="rounded-3xl border border-card-line bg-card p-5 text-slate-300">
              <p>Nothing matches “{query.trim()}”. Try a shorter word, or clear the search to browse all seven units.</p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-3 inline-flex min-h-10 items-center rounded-xl border border-gold/50 bg-gold/10 px-3.5 text-xs font-semibold text-gold-soft hover:bg-gold/15"
              >
                Clear search
              </button>
            </div>
          )}
        </section>
      ) : (
        <>
          {next && (
            <Link
              href={`/case/${next.id}`}
              onClick={() => play('tap')}
              className="mt-4 flex min-h-16 items-center gap-4 rounded-3xl bg-gold p-4 text-ink shadow-[0_12px_32px_rgba(251,191,36,0.22)] transition hover:brightness-105 active:scale-[0.99]"
            >
              <Play className="h-7 w-7 shrink-0 fill-ink" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wider opacity-75">
                  {completed.length ? 'Continue investigation' : 'Start your first case'} · Case {next.id}
                </span>
                <span className="block text-lg font-bold leading-tight">{topicForNode(next.id)?.title ?? next.title}</span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0" aria-hidden />
            </Link>
          )}
          {state.isFirstVisit && (
            <Link href="/start" className="mt-2 flex min-h-12 items-center justify-center gap-2 text-sm font-semibold text-gold-soft underline underline-offset-4">
              New here? Try the one-minute intro
            </Link>
          )}
          {hydrated && state.isFirstVisit && <RestoreLink />}

          {/* Quick-access cosmic destinations */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5" aria-label="Explore AddySky">
            <Link
              href="/daily"
              onClick={() => play('tap')}
              className="group relative flex flex-col justify-between rounded-2xl border border-nebula/35 bg-gradient-to-br from-nebula/15 to-card p-3 transition hover:border-nebula/70 active:scale-[0.98]"
            >
              <div className="flex items-center justify-between gap-1">
                <Telescope className="h-4 w-4 text-nebula-soft" aria-hidden />
                {skyDue && (
                  <span className="rounded-full bg-coral/20 px-1.5 py-0.5 text-[10px] font-bold text-coral-soft">
                    Ready
                  </span>
                )}
              </div>
              <div className="mt-2">
                <p className="text-sm font-semibold text-white">Daily Sky</p>
                <p className="text-[11px] leading-snug text-haze">3-question sky check</p>
              </div>
            </Link>

            <Link
              href="/spire"
              onClick={() => play('tap')}
              className="group relative flex flex-col justify-between rounded-2xl border border-gold/35 bg-gradient-to-br from-gold/15 to-card p-3 transition hover:border-gold/70 active:scale-[0.98]"
            >
              <Swords className="h-4 w-4 text-gold" aria-hidden />
              <div className="mt-2">
                <p className="text-sm font-semibold text-white">Starspire</p>
                <p className="text-[11px] leading-snug text-haze">Cosmic deckbuilder</p>
              </div>
            </Link>

            <Link
              href="/sandbox"
              onClick={() => play('tap')}
              className="group relative flex flex-col justify-between rounded-2xl border border-card-line bg-card p-3 transition hover:border-mint/60 active:scale-[0.98]"
            >
              <Compass className="h-4 w-4 text-mint" aria-hidden />
              <div className="mt-2">
                <p className="text-sm font-semibold text-white">Free Lab</p>
                <p className="text-[11px] leading-snug text-haze">11 live simulators</p>
              </div>
            </Link>

            {/* A standalone page in public/, so it needs a full page load rather than <Link>. */}
            <a
              href="/astral-clash.html"
              onClick={() => play('tap')}
              className="group relative flex flex-col justify-between rounded-2xl border border-coral/35 bg-gradient-to-br from-coral/15 to-card p-3 transition hover:border-coral/70 active:scale-[0.98]"
            >
              <Orbit className="h-4 w-4 text-coral-soft" aria-hidden />
              <div className="mt-2">
                <p className="text-sm font-semibold text-white">Astral Clash</p>
                <p className="text-[11px] leading-snug text-haze">Card battles vs. AI</p>
              </div>
            </a>
          </div>

          {/* ---------- Browse by Unit + Filter ---------- */}
          <div className="mb-3 mt-7 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl text-white">Browse by unit</h2>
            <div
              role="group"
              aria-label="Filter topics"
              className="inline-flex rounded-xl border border-card-line bg-ink-700 p-0.5 text-xs font-semibold"
            >
              {(
                [
                  ['all', 'All'],
                  ['interactive', 'Interactive'],
                  ['remaining', 'To do'],
                ] as const
              ).map(([id, label]) => {
                const active = filter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      play('toggle');
                      setFilter(id);
                    }}
                    className={`min-h-8 rounded-lg px-2.5 transition ${
                      active ? 'bg-gold text-ink' : 'text-haze hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {visibleUnits.length === 0 ? (
            <div className="rounded-3xl border border-mint/35 bg-mint/10 p-5 text-center">
              <p className="font-display text-lg text-white">Every interactive case is solved!</p>
              <p className="mt-1 text-sm text-slate-300">
                Switch to <b className="text-white">All</b> to revisit readings, replay at Deep Dive level, or climb the Starspire.
              </p>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-gold px-4 text-xs font-bold text-ink"
              >
                Show all units
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleUnits.map(({ unit: u, topics }) => {
                const interactiveTopics = u.topics.filter((t) => t.nodeId);
                const activities = interactiveTopics.length;
                const doneCount = interactiveTopics.filter((t) => completed.includes(t.nodeId!)).length;
                const unitComplete = activities > 0 && doneCount === activities;
                const hasUpNext = Boolean(next && u.topics.some((t) => t.nodeId === next.id));
                const unitPct = activities > 0 ? Math.round((doneCount / activities) * 100) : 0;

                return (
                  <details
                    key={u.id}
                    open={filter !== 'all'}
                    className={`group rounded-3xl border bg-card transition-colors ${
                      unitComplete
                        ? 'border-mint/35'
                        : hasUpNext
                          ? 'border-gold/35'
                          : 'border-card-line'
                    }`}
                  >
                    <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-3xl p-4 [&::-webkit-details-marker]:hidden">
                      <span
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl font-display text-xl ${
                          unitComplete
                            ? 'bg-mint/15 text-mint'
                            : hasUpNext
                              ? 'bg-gold/15 text-gold'
                              : 'bg-nebula/10 text-nebula'
                        }`}
                      >
                        {unitComplete ? <Check className="h-5 w-5" strokeWidth={2.75} /> : u.id}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-semibold text-white">{u.title}</span>
                          {hasUpNext && (
                            <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold">
                              Up next
                            </span>
                          )}
                        </span>
                        <span className="block text-sm text-haze">{u.blurb}</span>
                        <span className="mt-1.5 flex items-center gap-2.5">
                          <span className={`text-xs font-semibold ${activities ? (unitComplete ? 'text-mint' : 'text-mint-soft') : 'text-haze'}`}>
                            {activities
                              ? doneCount > 0
                                ? `${doneCount}/${activities} activities done`
                                : `${activities} interactive ${activities === 1 ? 'activity' : 'activities'}`
                              : 'Readings only · activities coming soon'}
                          </span>
                          {activities > 0 && (
                            <span className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10" aria-hidden>
                              <span
                                className={`block h-full rounded-full transition-[width] duration-500 ${
                                  unitComplete ? 'bg-mint' : 'bg-gold'
                                }`}
                                style={{ width: `${unitPct}%` }}
                              />
                            </span>
                          )}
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
                          mastered={isTopicMastered(t, completedModes)}
                        />
                      ))}
                    </ul>
                  </details>
                );
              })}
            </div>
          )}

          <p className="mt-5 text-sm leading-relaxed text-haze">
            Readings open in OpenStax <i>Astronomy 2e</i>, a free college textbook. Your class book may order topics differently, so search is
            the quickest way to find one.
          </p>
        </>
      )}
    </div>
  );
}

function isDone(topic: Topic, completed: string[]): boolean {
  return !!topic.nodeId && completed.includes(topic.nodeId);
}

function isTopicMastered(topic: Topic, completedModes: Record<string, MathMode[]>): boolean {
  return !!topic.nodeId && isMastered(completedModes[topic.nodeId]);
}

function TopicRow({
  topic,
  unitTitle,
  done,
  mastered,
}: {
  topic: Topic;
  unitTitle?: string;
  done: boolean;
  mastered: boolean;
}) {
  const node = topic.nodeId ? getNode(topic.nodeId) : undefined;
  return (
    <li className="py-4">
      {unitTitle && <p className="text-xs font-semibold text-nebula-soft">{unitTitle}</p>}
      <h3 className="flex flex-wrap items-center gap-2 font-semibold text-white">
        {topic.title}
        {mastered ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-xs font-semibold text-gold">
            <Award className="h-3.5 w-3.5" aria-hidden /> Mastered
          </span>
        ) : done ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-mint/15 px-2 py-0.5 text-xs font-semibold text-mint">
            <Check className="h-3.5 w-3.5" aria-hidden /> Done
          </span>
        ) : null}
      </h3>
      <p className="mt-0.5 text-sm text-slate-300">{topic.blurb}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {node && (
          <Link
            href={`/case/${node.id}`}
            onClick={() => play('tap')}
            aria-label={`${done ? 'Redo' : 'Start'} activity: ${topic.title}`}
            className="flex min-h-11 items-center gap-2 rounded-xl bg-gold px-4 text-sm font-bold text-ink transition hover:brightness-105"
          >
            <Play className="h-4 w-4 fill-ink" aria-hidden /> {done ? 'Redo activity' : 'Start activity'}
          </Link>
        )}
        <a
          href={readingUrl(topic.reading)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Read about ${topic.title}, OpenStax section ${readingSection(topic.reading)}, opens in a new tab`}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200 transition hover:border-white"
        >
          <BookOpen className="h-4 w-4" aria-hidden /> Read {readingSection(topic.reading)}
        </a>
        {node && (
          <Link
            href={buildSandboxUrl(node.simulator)}
            onClick={() => play('tap')}
            aria-label={`Open ${topic.title} simulator in Observatory Lab`}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-card-line bg-ink-700 px-3 text-xs font-semibold text-haze transition hover:border-nebula/50 hover:text-white"
          >
            <Compass className="h-3.5 w-3.5 text-mint" aria-hidden /> Lab
          </Link>
        )}
        {!node && <span className="text-xs text-haze">Activity coming soon</span>}
      </div>
    </li>
  );
}
