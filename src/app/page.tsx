'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, BookOpen, Check, ChevronDown, Play, Search, X } from 'lucide-react';
import { RestoreLink } from '@/components/PasskeyControls';
import { useStore } from '@/components/StoreProvider';
import { getNode, nextInvestigation } from '@/data/curriculum';
import { UNITS, readingSection, readingUrl, searchTopics, topicForNode, type Topic } from '@/data/units';

export default function StudyPage() {
  const { state, hydrated } = useStore();
  const [query, setQuery] = useState('');
  const completed = state.completedNodeIds;
  const searching = query.trim() !== '';
  const results = searchTopics(query);
  const next = nextInvestigation(completed, completed[completed.length - 1]);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-6 pt-5 md:pt-8">
      <h1 className="font-display text-3xl text-white md:text-4xl">What are you studying?</h1>

      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-haze" aria-hidden />
        <input
          type="text"
          role="searchbox"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Search topics"
          placeholder="Try “moon phases”"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          className="h-14 w-full rounded-2xl border border-slate-500 bg-ink-700 pl-12 pr-14 text-base text-white placeholder:text-slate-400"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-xl text-haze hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      <p className="sr-only" role="status">
        {searching ? `${results.length} ${results.length === 1 ? 'topic' : 'topics'} found` : ''}
      </p>

      {searching ? (
        <section className="mt-5" aria-label="Search results">
          {results.length ? (
            <ul className="divide-y divide-card-line rounded-3xl border border-card-line bg-card px-4">
              {results.map(({ unit, topic }) => (
                <TopicRow key={topic.reading} topic={topic} unitTitle={unit.title} done={isDone(topic, completed)} />
              ))}
            </ul>
          ) : (
            <p className="rounded-3xl border border-card-line bg-card p-5 text-slate-300">
              Nothing matches “{query.trim()}”. Try a shorter word, or clear the search to browse all seven units.
            </p>
          )}
        </section>
      ) : (
        <>
          {next && (
            <Link
              href={`/case/${next.id}`}
              className="mt-5 flex min-h-16 items-center gap-4 rounded-3xl bg-gold p-4 text-ink active:scale-[0.99]"
            >
              <Play className="h-7 w-7 shrink-0 fill-ink" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{completed.length ? 'Continue with' : 'Start with'}</span>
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

          <h2 className="mb-3 mt-6 font-display text-2xl text-white">Browse by unit</h2>
          <div className="space-y-3">
            {UNITS.map((u) => {
              const activities = u.topics.filter((t) => t.nodeId).length;
              return (
                <details key={u.id} className="group rounded-3xl border border-card-line bg-card">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-3xl p-4 [&::-webkit-details-marker]:hidden">
                    <span className="w-6 shrink-0 text-center font-display text-2xl text-nebula">{u.id}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-white">{u.title}</span>
                      <span className="block text-sm text-haze">{u.blurb}</span>
                      <span className={`mt-1 block text-xs font-semibold ${activities ? 'text-mint' : 'text-haze'}`}>
                        {activities ? `${activities} interactive activities` : 'Readings only, activities coming soon'}
                      </span>
                    </span>
                    <ChevronDown className="h-5 w-5 shrink-0 text-haze transition group-open:rotate-180" aria-hidden />
                  </summary>
                  <ul className="divide-y divide-card-line border-t border-card-line px-4">
                    {u.topics.map((t) => (
                      <TopicRow key={t.reading} topic={t} done={isDone(t, completed)} />
                    ))}
                  </ul>
                </details>
              );
            })}
          </div>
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

function TopicRow({ topic, unitTitle, done }: { topic: Topic; unitTitle?: string; done: boolean }) {
  const node = topic.nodeId ? getNode(topic.nodeId) : undefined;
  return (
    <li className="py-4">
      {unitTitle && <p className="text-xs font-semibold text-nebula-soft">{unitTitle}</p>}
      <h3 className="flex items-center gap-2 font-semibold text-white">
        {topic.title}
        {done && (
          <span className="flex items-center gap-1 text-xs font-semibold text-mint">
            <Check className="h-4 w-4" aria-hidden /> Done
          </span>
        )}
      </h3>
      <p className="mt-0.5 text-sm text-slate-300">{topic.blurb}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {node && (
          <Link
            href={`/case/${node.id}`}
            aria-label={`${done ? 'Redo' : 'Start'} activity: ${topic.title}`}
            className="flex min-h-11 items-center gap-2 rounded-xl bg-gold px-4 text-sm font-bold text-ink"
          >
            <Play className="h-4 w-4 fill-ink" aria-hidden /> {done ? 'Redo activity' : 'Start activity'}
          </Link>
        )}
        <a
          href={readingUrl(topic.reading)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Read about ${topic.title}, OpenStax section ${readingSection(topic.reading)}, opens in a new tab`}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200 hover:border-white"
        >
          <BookOpen className="h-4 w-4" aria-hidden /> Read {readingSection(topic.reading)}
        </a>
        {!node && <span className="text-xs text-haze">Activity coming soon</span>}
      </div>
    </li>
  );
}
