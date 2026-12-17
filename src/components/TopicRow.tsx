'use client';

import Link from 'next/link';
import { Award, BookOpen, Check, Compass, Play } from 'lucide-react';
import { getNode } from '@/data/curriculum';
import { readingSection, type Topic } from '@/data/units';
import { ReadToggle, ReadingLink } from './ReadingLink';
import { isMastered, type MathMode } from '@/lib/retentionStore';
import { buildSandboxUrl } from '@/lib/sandboxUrl';
import { play } from '@/lib/audio';

export function isDone(topic: Topic, completed: string[]): boolean {
  return !!topic.nodeId && completed.includes(topic.nodeId);
}

export function isTopicMastered(topic: Topic, completedModes: Record<string, MathMode[]>): boolean {
  return !!topic.nodeId && isMastered(completedModes[topic.nodeId]);
}

export function TopicRow({
  topic,
  unitTitle,
  done,
  mastered,
  hasOtherActivity = false,
}: {
  topic: Topic;
  unitTitle?: string;
  done: boolean;
  mastered: boolean;
  /** The list shows another activity for this topic, so don't say one is coming. */
  hasOtherActivity?: boolean;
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
        <ReadingLink
          reading={topic.reading}
          aria-label={`Read about ${topic.title}, OpenStax section ${readingSection(topic.reading)}, opens in a new tab`}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200 transition hover:border-white"
        >
          <BookOpen className="h-4 w-4" aria-hidden /> Read {readingSection(topic.reading)}
        </ReadingLink>
        <ReadToggle reading={topic.reading} title={topic.title} />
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
        {!node && !hasOtherActivity && <span className="text-xs text-haze">Activity coming soon</span>}
      </div>
    </li>
  );
}
