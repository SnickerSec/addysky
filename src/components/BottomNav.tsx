'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Compass, Map, Swords, Telescope } from 'lucide-react';
import { useStore } from './StoreProvider';
import { dateKey } from '@/lib/retentionStore';
import { play } from '@/lib/audio';

export function BottomNav() {
  const pathname = usePathname();
  const { state } = useStore();
  const skyDue = state.dailySkyDate !== dateKey();
  const tabs = [
    { href: '/', label: 'Study', Icon: BookOpen, dot: false, match: (p: string) => p === '/' || p.startsWith('/start') || p.startsWith('/case') || p.startsWith('/course') },
    { href: '/atlas', label: 'Atlas', Icon: Map, dot: false, match: (p: string) => p.startsWith('/atlas') },
    { href: '/spire', label: 'Spire', Icon: Swords, dot: false, match: (p: string) => p.startsWith('/spire') },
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
      </div>
    </nav>
  );
}
