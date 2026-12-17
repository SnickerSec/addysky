'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Backpack, BookOpen, Compass, Flame, Gem, GraduationCap, Lightbulb, Map, Shield, Sigma, Sparkles, Swords, Telescope, Volume2, VolumeX, Zap } from 'lucide-react';
import { formatCountdown, useNow, useStore } from './StoreProvider';
import { RollingNumber } from './RollingNumber';
import { BottomSheet } from './BottomSheet';
import { ActivityCalendar } from './ActivityCalendar';
import { MAX_SHIELDS, dateKey, isBoostActive } from '@/lib/retentionStore';
import { play } from '@/lib/audio';
import { nextHudScroll, type HudScroll } from '@/lib/hudVisibility';

export function MathDial() {
  const { state, setMathMode } = useStore();
  const opts = [
    { id: 'intuition' as const, label: 'Intuition', Icon: Lightbulb, on: 'bg-gold text-ink' },
    { id: 'class' as const, label: 'Class', Icon: GraduationCap, on: 'bg-mint text-ink' },
    { id: 'deep_dive' as const, label: 'Deep Dive', Icon: Sigma, on: 'bg-nebula text-ink' },
  ];
  return (
    <div role="group" aria-label="Math level" className="flex w-full items-center rounded-full border border-card-line bg-ink-700 p-0.5">
      {opts.map(({ id, label, Icon, on: onClass }) => {
        const on = state.mathMode === id;
        return (
          <button
            key={id}
            aria-pressed={on}
            onClick={() => !on && setMathMode(id)}
            className={`flex h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-semibold transition xl:px-3 ${
              on ? onClass : 'text-haze hover:text-white'
            }`}
          >
            <Icon className="hidden h-4 w-4 min-[380px]:block" aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}

function StreakStat({ onOpen }: { onOpen: () => void }) {
  const { state } = useStore();
  const today = dateKey();
  const lit = state.lastActiveDate === today && state.streakCount > 0;
  return (
    <button
      onClick={onOpen}
      aria-label={`Streak ${state.streakCount} days, ${state.nebulaShields} Nebula Shields`}
      className="relative flex h-11 min-w-11 items-center gap-1 rounded-xl px-1.5 hover:bg-white/5"
    >
      <Flame className={`h-5 w-5 shrink-0 ${lit ? 'fill-orange-400 text-orange-400 animate-flicker' : 'text-slate-500'}`} />
      <span className={`text-sm font-bold tabular-nums ${lit ? 'text-orange-300' : 'text-slate-400'}`}>{state.streakCount}</span>
    </button>
  );
}

function GemStat() {
  const { state, setUi } = useStore();
  const claimable = state.dailyQuests.some((q) => q.progress >= q.target && !q.claimed);
  return (
    <button
      onClick={() => setUi({ fieldKitOpen: true })}
      aria-label={`${state.gems} Starlight Gems — open Field Kit${claimable ? ', quest reward claimable' : ''}`}
      className="relative flex h-11 min-w-11 items-center gap-1 rounded-xl px-1.5 hover:bg-white/5"
    >
      <Gem className="h-5 w-5 shrink-0 text-sky-300" />
      <RollingNumber value={state.gems} className="text-sm font-bold text-sky-200" />
      {claimable && <span className="absolute right-0.5 top-1.5 h-2 w-2 rounded-full bg-gold ring-2 ring-ink lg:hidden" />}
    </button>
  );
}

function XpStat() {
  const { state } = useStore();
  const now = useNow(1000);
  const boost = isBoostActive(state, now);
  return (
    <div
      className={`flex h-11 items-center gap-1 rounded-xl px-1.5 ${boost ? 'bg-gold/10 ring-1 ring-gold/40' : ''}`}
      aria-label={`${state.xp} XP${boost ? ', 2x boost active' : ''}`}
    >
      {boost ? <Zap className="h-4 w-4 shrink-0 fill-gold text-gold" /> : <Sparkles className="h-4 w-4 shrink-0 text-gold" />}
      <span className="flex flex-col items-start leading-none">
        <RollingNumber value={state.xp} className="text-sm font-bold text-gold-soft" />
        {boost && (
          <span className="mt-0.5 whitespace-nowrap text-xs font-bold tabular-nums text-gold">
            2× {formatCountdown((state.xpBoostExpiresAt ?? now) - now)}
          </span>
        )}
      </span>
    </div>
  );
}

const NAV = [
  { href: '/', label: 'Study', Icon: BookOpen },
  { href: '/atlas', label: 'Atlas', Icon: Map },
  { href: '/spire', label: 'Starspire', Icon: Swords },
  { href: '/daily', label: 'Daily Sky', Icon: Telescope },
  { href: '/sandbox', label: 'Lab', Icon: Compass },
];

function showHud() {
  delete document.documentElement.dataset.hud;
}

/** Sets data-hud on <html> while the bar should be away. Only the phone styles act on it. */
function useHideOnScroll(pathname: string) {
  useEffect(() => {
    let scroll: HudScroll = { hidden: false, anchor: window.scrollY };
    showHud();
    const onScroll = () => {
      const root = document.documentElement;
      // Keyboard focus can bring the bar back without scrolling, so start from what's on screen.
      const hidden = root.dataset.hud === 'hidden';
      scroll = nextHudScroll({ ...scroll, hidden }, window.scrollY, root.scrollHeight - window.innerHeight);
      if (scroll.hidden) root.dataset.hud = 'hidden';
      else showHud();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      showHud();
    };
  }, [pathname]);
}

export function HUD() {
  const { state, toggleSound, setUi } = useStore();
  const pathname = usePathname();
  const [sheet, setSheet] = useState<null | 'streak'>(null);
  useHideOnScroll(pathname);
  const skyDue = state.dailySkyDate !== dateKey();
  const claimable = state.dailyQuests.some((q) => q.progress >= q.target && !q.claimed);

  return (
    <>
      <header onFocus={showHud} className="hud-bar fixed inset-x-0 top-0 z-40 border-b border-white/5 bg-ink/95 pt-[var(--safe-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-[var(--hud-h)] max-w-6xl items-center justify-between gap-1 px-2 sm:px-4">
          <Link
            href="/"
            aria-label="AddySky home"
            className="group relative hidden min-h-11 shrink-0 flex-col items-start justify-center rounded-xl px-1 py-0.5 transition min-[360px]:inline-flex xl:px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <span className="font-brand bg-gradient-to-r from-gold-soft via-white to-nebula-soft bg-clip-text px-0.5 pb-1 text-[26px] xl:text-[32px] font-normal leading-none tracking-normal text-transparent [-webkit-text-stroke:0.6px_transparent] transition-[filter] duration-200 group-hover:drop-shadow-[0_0_12px_rgba(251,191,36,0.45)]">
              AddySky
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 112 10"
              fill="none"
              className="-mt-1 h-2.5 w-[94px] xl:w-[116px] overflow-visible opacity-80 transition duration-200 group-hover:opacity-100"
            >
              <defs>
                <linearGradient id="addysky-trail" x1="0" y1="7" x2="102" y2="2" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#818CF8" stopOpacity="0" />
                  <stop offset="55%" stopColor="#C7D2FE" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#FDE68A" stopOpacity="1" />
                </linearGradient>
              </defs>
              <path
                d="M2 7.5C34 5.5 68 3.5 101 3"
                stroke="url(#addysky-trail)"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M104 0.5L105 2.6L107.2 3.2L105 3.9L104 6L103 3.9L100.8 3.2L103 2.6L104 0.5Z"
                fill="#FDE68A"
                className="origin-center [transform-box:fill-box] transition-transform duration-300 group-hover:scale-125"
              />
            </svg>
          </Link>
          <nav className="hidden items-center gap-0.5 md:flex xl:gap-1" aria-label="Primary">
            {NAV.map(({ href, label, Icon }) => {
              const on = href === '/' ? pathname === '/' || pathname.startsWith('/case') || pathname.startsWith('/start') || pathname.startsWith('/course') : pathname.startsWith(href);
              const showDot = href === '/daily' && skyDue;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={on ? 'page' : undefined}
                  className={`flex h-11 items-center gap-2 whitespace-nowrap rounded-xl px-2 text-sm font-medium lg:px-3 ${
                    on ? 'bg-white/10 text-white' : 'text-haze hover:text-white'
                  }`}
                >
                  <Icon className="hidden h-4 w-4 lg:block" aria-hidden />
                  {label}
                  {showDot && <span role="img" aria-label="Ready today" className="h-2 w-2 rounded-full bg-coral" />}
                </Link>
              );
            })}
            <button
              onClick={() => setUi({ fieldKitOpen: true })}
              className="hidden h-11 items-center gap-2 lg:flex whitespace-nowrap rounded-xl px-2 text-sm font-medium lg:px-3 text-haze hover:text-white"
            >
              <Backpack className="h-4 w-4" /> Field Kit
              {claimable && <span role="img" aria-label="Quest reward claimable" className="h-2 w-2 rounded-full bg-gold" />}
            </button>
          </nav>
          <div className="flex min-w-0 flex-1 items-center justify-between gap-0.5 min-[360px]:flex-none min-[360px]:justify-end xl:gap-2">
            <StreakStat onOpen={() => setSheet('streak')} />
            <GemStat />
            <XpStat />
            <button
              onClick={toggleSound}
              aria-label={state.soundEnabled ? 'Mute sounds' : 'Unmute sounds'}
              className="hidden h-11 w-11 place-items-center rounded-xl text-haze hover:bg-white/5 hover:text-white md:grid"
            >
              {state.soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      <BottomSheet open={sheet === 'streak'} onClose={() => setSheet(null)} title="Your streak">
        <StreakDetails onClose={() => setSheet(null)} />
      </BottomSheet>
    </>
  );
}

function StreakDetails({ onClose }: { onClose: () => void }) {
  const { state, setUi } = useStore();
  const lit = state.lastActiveDate === dateKey();
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-orange-500/20 to-gold/5 p-4">
        <Flame className={`h-12 w-12 ${lit ? 'fill-orange-400 text-orange-400' : 'text-slate-500'}`} />
        <div>
          <p className="font-display text-3xl text-white">{state.streakCount} day{state.streakCount === 1 ? '' : 's'}</p>
          <p className="text-sm text-haze">
            {lit ? 'Streak secured for today ✓' : 'Finish an investigation or the Daily Sky to keep it alive.'}
          </p>
          <p className="text-xs text-haze">Best: {state.bestStreak} days</p>
        </div>
      </div>
      <ActivityCalendar />
      <div className="rounded-2xl border border-card-line p-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="font-semibold text-white">Nebula Shields</p>
          <div className="flex gap-1">
            {Array.from({ length: MAX_SHIELDS }, (_, i) => (
              <Shield key={i} className={`h-6 w-6 ${i < state.nebulaShields ? 'fill-nebula/40 text-nebula' : 'text-slate-600'}`} />
            ))}
          </div>
        </div>
        <p className="text-sm text-slate-300">
          Miss a day and a shield automatically absorbs it, keeping your streak intact. Hold up to {MAX_SHIELDS}.
        </p>
        {state.nebulaShields < MAX_SHIELDS && (
          <button
            onClick={() => {
              onClose();
              setUi({ fieldKitOpen: true });
            }}
            className="mt-3 min-h-11 w-full rounded-xl bg-nebula/15 text-sm font-semibold text-nebula-soft"
          >
            Get a shield in the Field Kit
          </button>
        )}
      </div>
      {state.brokenStreak && (
        <button
          onClick={() => {
            play('tap');
            onClose();
            setUi({ repairOpen: true });
          }}
          className="min-h-12 w-full rounded-2xl bg-gold font-semibold text-ink"
        >
          Repair my {state.brokenStreak.count}-day streak
        </button>
      )}
    </div>
  );
}
