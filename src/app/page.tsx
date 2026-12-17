'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Compass,
  Map as MapIcon,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { RestoreLink } from '@/components/PasskeyControls';
import { TopicRow, isDone, isTopicMastered } from '@/components/TopicRow';
import { useStore } from '@/components/StoreProvider';
import { CURRICULUM, nextInvestigation } from '@/data/curriculum';
import { UNITS, searchTopics, topicForNode } from '@/data/units';
import { isMastered } from '@/lib/retentionStore';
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
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> Every topic in intro astronomy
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

          {/* ---------- Feature cards: the star map and the atlas ---------- */}
          <section className="mt-4 grid grid-cols-2 gap-2.5" aria-label="Explore">
            <Link
              href="/sky"
              onClick={() => play('tap')}
              className="relative flex min-h-40 flex-col justify-end overflow-hidden rounded-3xl border border-nebula/45 bg-gradient-to-b from-[#1a1f45] to-card p-4 transition hover:border-nebula/80 active:scale-[0.98]"
            >
              <svg aria-hidden viewBox="0 0 120 70" className="pointer-events-none absolute inset-x-3 top-3 h-16 text-nebula-soft">
                <g stroke="currentColor" strokeOpacity="0.45" strokeWidth="0.8" fill="none">
                  <path d="M14 52 L34 30 L58 38 L80 18 L104 26" />
                  <path d="M58 38 L66 58" />
                </g>
                <g fill="white">
                  <circle cx="14" cy="52" r="1.6" />
                  <circle cx="34" cy="30" r="2.2" />
                  <circle cx="58" cy="38" r="1.8" />
                  <circle cx="80" cy="18" r="2.6" />
                  <circle cx="104" cy="26" r="1.6" />
                  <circle cx="66" cy="58" r="1.4" />
                  <circle cx="92" cy="50" r="0.9" opacity="0.6" />
                  <circle cx="22" cy="12" r="0.9" opacity="0.6" />
                </g>
                <circle cx="80" cy="18" r="6" stroke="#fbbf24" strokeWidth="1" fill="none" />
              </svg>
              <span className="relative flex items-center gap-1.5 font-display text-xl text-white">
                <Sparkles className="h-4 w-4 text-nebula-soft" aria-hidden /> Star map
              </span>
              <span className="relative mt-0.5 text-xs leading-snug text-slate-300">Point your phone at the sky to name what you see</span>
            </Link>
            <Link
              href="/atlas"
              onClick={() => play('tap')}
              className="relative flex min-h-40 flex-col justify-end overflow-hidden rounded-3xl border border-gold/40 bg-gradient-to-b from-gold/15 to-card p-4 transition hover:border-gold/75 active:scale-[0.98]"
            >
              <svg aria-hidden viewBox="0 0 120 70" className="pointer-events-none absolute inset-x-3 top-3 h-16 text-gold">
                <g stroke="currentColor" strokeOpacity="0.4" strokeWidth="0.8" strokeDasharray="2 2" fill="none">
                  <path d="M12 40 L36 22 L60 44 L86 28 L108 46" />
                </g>
                <g fill="currentColor">
                  <circle cx="12" cy="40" r="3" />
                  <circle cx="36" cy="22" r="3" />
                  <circle cx="60" cy="44" r="3" fillOpacity="0.35" />
                  <circle cx="86" cy="28" r="3" fillOpacity="0.35" />
                  <circle cx="108" cy="46" r="3" fillOpacity="0.35" />
                </g>
              </svg>
              <span className="relative flex items-center gap-1.5 font-display text-xl text-white">
                <MapIcon className="h-4 w-4 text-gold" aria-hidden /> Atlas
              </span>
              <span className="relative mt-0.5 text-xs leading-snug text-slate-300">
                Your cases as a constellation{hydrated ? ` · ${completed.length}/${totalCases} solved` : ''}
              </span>
            </Link>
            <Link
              href="/sandbox"
              onClick={() => play('tap')}
              className="col-span-2 flex min-h-12 items-center gap-3 rounded-2xl border border-card-line bg-card px-4 py-2.5 transition hover:border-mint/60 active:scale-[0.99]"
            >
              <Compass className="h-5 w-5 shrink-0 text-mint" aria-hidden />
              <span className="min-w-0 flex-1 text-sm">
                <span className="font-semibold text-white">Free Lab</span>
                <span className="text-haze"> · 11 live simulators</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-haze" aria-hidden />
            </Link>
          </section>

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
