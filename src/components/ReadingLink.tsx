'use client';

import { useStore } from './StoreProvider';
import { readingUrl } from '@/data/units';

/** Opens an OpenStax reading in a new tab and remembers that it was opened. */
export function ReadingLink({
  reading,
  className,
  'aria-label': ariaLabel,
  children,
}: {
  reading: string;
  className?: string;
  'aria-label'?: string;
  children: React.ReactNode;
}) {
  const { recordReadingOpened } = useStore();
  const opened = () => recordReadingOpened(reading);
  return (
    <a
      href={readingUrl(reading)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      onClick={opened}
      // Middle-click also opens it.
      onAuxClick={(e) => e.button === 1 && opened()}
      className={className}
    >
      {children}
    </a>
  );
}

/** "Mark as read" toggle for one reading. */
export function ReadToggle({ reading, title }: { reading: string; title: string }) {
  const { state, hydrated, setReadingRead } = useStore();
  const r = hydrated ? state.readings[reading] : undefined;
  const read = !!r?.read;
  const opened = !read && !!r?.openedAt;
  return (
    <button
      type="button"
      aria-pressed={read}
      aria-label={`${title}: ${read ? 'marked as read' : 'mark as read'}`}
      onClick={() => setReadingRead(reading, !read)}
      className={`flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
        read
          ? 'bg-mint/15 text-mint'
          : opened
            ? 'border border-mint/50 text-mint-soft hover:border-mint'
            : 'border border-card-line text-haze hover:border-slate-400 hover:text-white'
      }`}
    >
      <BookCheckIcon read={read} />
      {read ? 'Read' : opened ? 'Opened · mark read' : 'Mark as read'}
    </button>
  );
}

function BookCheckIcon({ read }: { read: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid h-4 w-4 place-items-center rounded-full border ${read ? 'border-mint bg-mint text-ink' : 'border-current'}`}
    >
      {read && (
        <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={2.5}>
          <path d="M2.5 6.2 5 8.5l4.5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}
