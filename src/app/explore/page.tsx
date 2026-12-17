'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Compass, FlaskConical, Gamepad2, Map as MapIcon, Orbit, Sparkles, Swords } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { loadSpireCareer } from '@/lib/spire/engine';
import type { SpireCareer } from '@/lib/spire/types';
import { CURRICULUM } from '@/data/curriculum';
import { play } from '@/lib/audio';

export default function ExplorePage() {
  const { state, hydrated } = useStore();
  const [career, setCareer] = useState<SpireCareer | null>(null);
  useEffect(() => setCareer(loadSpireCareer()), []);

  const spireStats =
    career && career.runsPlayed > 0
      ? `${career.runsPlayed} ${career.runsPlayed === 1 ? 'run' : 'runs'} · ${career.wins} ${career.wins === 1 ? 'win' : 'wins'} · best floor ${career.bestFloor}`
      : null;
  const completed = state.completedNodeIds;
  const totalCases = CURRICULUM.length;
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
        <Compass className="h-7 w-7 text-gold" aria-hidden /> Explore
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">Find things in tonight&apos;s sky, try the simulators, or take a break with a game.</p>
      {/* The star map and the atlas get the big cards. */}
      <section className="mt-5 grid grid-cols-2 gap-2.5" aria-label="Sky tools">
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
          <FlaskConical className="h-5 w-5 shrink-0 text-mint" aria-hidden />
          <span className="min-w-0 flex-1 text-sm">
            <span className="font-semibold text-white">Free Lab</span>
            <span className="text-haze"> · 11 live simulators</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-haze" aria-hidden />
        </Link>
      </section>

      <h2 className="mt-7 flex items-center gap-2 font-display text-2xl text-white">
        <Gamepad2 className="h-6 w-6 text-coral-soft" aria-hidden /> Games
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-haze">For a break from studying. Starspire wins count toward your daily streak.</p>

      <ul className="mt-3 space-y-3">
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
