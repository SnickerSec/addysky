'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Backpack, BookOpen, Compass, Map, Telescope } from 'lucide-react';
import { useStore } from './StoreProvider';
import { dateKey } from '@/lib/retentionStore';
import { play } from '@/lib/audio';

export function BottomNav() {
  const pathname = usePathname();
  const { state, setUi } = useStore();
  const skyDue = state.dailySkyDate !== dateKey();
  const claimable = state.dailyQuests.some((q) => q.progress >= q.target && !q.claimed);
  const tabs = [
    { href: '/', label: 'Study', Icon: BookOpen, dot: false, match: (p: string) => p === '/' || p.startsWith('/start') || p.startsWith('/case') },
    { href: '/atlas', label: 'Atlas', Icon: Map, dot: false, match: (p: string) => p.startsWith('/atlas') },
    { href: '/daily', label: 'Daily', Icon: Telescope, dot: skyDue, match: (p: string) => p.startsWith('/daily') },
    { href: '/sandbox', label: 'Lab', Icon: Compass, dot: false, match: (p: string) => p.startsWith('/sandbox') },
  ];
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/5 bg-ink/90 pb-[var(--safe-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid h-[var(--nav-h)] max-w-md grid-cols-5">
        {tabs.map(({ href, label, Icon, dot, match }) => {
          const on = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={on ? 'page' : undefined}
              onClick={() => play('tap')}
              className={`relative flex min-h-11 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                on ? 'text-gold' : 'text-haze'
              }`}
            >
              <span className={`relative grid h-8 w-12 place-items-center rounded-full transition ${on ? 'bg-gold/15' : ''}`}>
                <Icon className="h-5 w-5" />
                {dot && <span className="absolute right-2 top-0.5 h-2 w-2 rounded-full bg-coral ring-2 ring-ink" />}
              </span>
              {label}
              {dot && <span className="sr-only">, new today</span>}
            </Link>
          );
        })}
        <button
          onClick={() => {
            play('tap');
            setUi({ fieldKitOpen: true });
          }}
          className="relative flex min-h-11 flex-col items-center justify-center gap-0.5 text-xs font-medium text-haze"
        >
          <span className="relative grid h-8 w-12 place-items-center rounded-full">
            <Backpack className="h-5 w-5" />
            {claimable && <span className="absolute right-2 top-0.5 h-2 w-2 rounded-full bg-gold ring-2 ring-ink" />}
          </span>
          Kit
          {claimable && <span className="sr-only">, reward ready</span>}
        </button>
      </div>
    </nav>
  );
}
