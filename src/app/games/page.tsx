'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Gamepad2, Orbit, Swords } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { loadSpireCareer } from '@/lib/spire/engine';
import type { SpireCareer } from '@/lib/spire/types';
import { play } from '@/lib/audio';

export default function GamesPage() {
  const { state, hydrated } = useStore();
  const [career, setCareer] = useState<SpireCareer | null>(null);
  useEffect(() => setCareer(loadSpireCareer()), []);

  const spireStats =
    career && career.runsPlayed > 0
      ? `${career.runsPlayed} ${career.runsPlayed === 1 ? 'run' : 'runs'} · ${career.wins} ${career.wins === 1 ? 'win' : 'wins'} · best floor ${career.bestFloor}`
      : null;
  const clash = state.clash;
  const clashStats =
    hydrated && (clash.wins > 0 || clash.packsOpened > 0)
      ? `${clash.wins} ${clash.wins === 1 ? 'win' : 'wins'} · ${clash.packsOpened} ${clash.packsOpened === 1 ? 'pack' : 'packs'} opened`
      : null;

  const games = [
    {
      href: '/spire',
      title: 'Starspire',
      blurb: 'A cosmic deckbuilder. Climb the spire with cards built on real astronomy.',
      stats: spireStats,
      Icon: Swords,
      tone: 'border-gold/35 from-gold/15 hover:border-gold/70',
      iconTone: 'bg-gold/15 text-gold',
    },
    {
      href: '/clash',
      title: 'Astral Clash',
      blurb: 'Card battles against the computer. Win gems and open booster packs.',
      stats: clashStats,
      Icon: Orbit,
      tone: 'border-coral/35 from-coral/15 hover:border-coral/70',
      iconTone: 'bg-coral/15 text-coral-soft',
    },
  ];

  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-5 md:pt-8">
      <h1 className="flex items-center gap-2 font-display text-3xl text-white">
        <Gamepad2 className="h-7 w-7 text-gold" aria-hidden /> Games
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">For a break from studying. Starspire wins count toward your daily streak.</p>

      <ul className="mt-5 space-y-3">
        {games.map(({ href, title, blurb, stats, Icon, tone, iconTone }) => (
          <li key={href}>
            <Link
              href={href}
              onClick={() => play('tap')}
              className={`flex min-h-24 items-center gap-4 rounded-3xl border bg-gradient-to-br to-card p-4 transition active:scale-[0.99] ${tone}`}
            >
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${iconTone}`}>
                <Icon className="h-6 w-6" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-xl text-white">{title}</span>
                <span className="block text-sm leading-snug text-slate-300">{blurb}</span>
                {stats && <span className="mt-1 block text-xs font-semibold text-haze">{stats}</span>}
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 text-haze" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
