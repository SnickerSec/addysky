import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { ReadingLink } from './ReadingLink';
import { topicByReading } from '@/data/uaCourse';
import { readingSection } from '@/data/units';

/** The topics behind missed questions, each with its activity and textbook section. */
export function TopicsToReview({ readings }: { readings: string[] }) {
  if (readings.length === 0) return null;
  return (
    <div className="rounded-3xl border border-card-line bg-card p-4">
      <h2 className="font-semibold text-white">Topics to review</h2>
      <ul className="mt-2 divide-y divide-card-line">
        {readings.map((r) => {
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
  );
}
