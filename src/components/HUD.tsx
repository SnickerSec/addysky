'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Backpack, BatteryCharging, Compass, Flame, Gem, Lightbulb, Map, Shield, Sigma, Sparkles, Swords, Telescope, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { formatCountdown, useNow, useStore } from './StoreProvider';
import { RollingNumber } from './RollingNumber';
import { BottomSheet } from './BottomSheet';
import { MAX_CHARGES, MAX_SHIELDS, dateKey, isBoostActive } from '@/lib/retentionStore';
import { play } from '@/lib/audio';

export function MathDial({ compact = false }: { compact?: boolean }) {
  const { state, setMathMode } = useStore();
  const opts = [
    { id: 'intuition' as const, label: 'Intuition', Icon: Lightbulb },
    { id: 'deep_dive' as const, label: 'Deep Dive', Icon: Sigma },
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Math Dial"
      className="flex shrink-0 items-center rounded-full border border-card-line bg-ink-700 p-0.5"
    >
      {opts.map(({ id, label, Icon }, idx) => {
        const on = state.mathMode === id;
        return (
          <button
            key={id}
            role="radio"
            aria-checked={on}
            aria-label={label}
            tabIndex={on ? 0 : -1}
            onClick={() => !on && setMathMode(id)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const next = opts[(idx + 1) % opts.length];
                setMathMode(next.id);
                const sibling = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[(idx + 1) % opts.length];
                sibling?.focus();
              }
            }}
            className={`flex h-11 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
              compact ? 'w-11' : 'px-3'
            } ${on ? (id === 'intuition' ? 'bg-gold text-ink' : 'bg-nebula text-ink') : 'text-haze hover:text-white'}`}
          >
            <Icon className="h-4 w-4" />
            {!compact && label}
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
      <Flame className={`h-5 w-5 ${lit ? 'fill-orange-400 text-orange-400 animate-flicker' : 'text-slate-500'}`} />
      <span className={`text-sm font-bold tabular-nums ${lit ? 'text-orange-300' : 'text-slate-400'}`}>{state.streakCount}</span>
      {state.nebulaShields > 0 && (
        <span className="absolute -right-0.5 top-0.5 flex items-center rounded-full bg-nebula/25 px-1 text-[9px] font-bold text-nebula-soft">
          <Shield className="mr-px h-2.5 w-2.5" />
          {state.nebulaShields}
        </span>
      )}
    </button>
  );
}

function ChargeStat({ onOpen }: { onOpen: () => void }) {
  const { state } = useStore();
  const low = state.charges <= 1;
  return (
    <button
      onClick={onOpen}
      aria-label={`${state.charges} of ${MAX_CHARGES} Telemetry Charges`}
      className="flex h-11 min-w-11 items-center gap-1 rounded-xl px-1.5 hover:bg-white/5"
    >
      <BatteryCharging className={`h-5 w-5 ${low ? 'text-coral' : 'text-coral/90'}`} />
      <span key={state.charges} className={`animate-pop text-sm font-bold tabular-nums ${low ? 'text-coral' : 'text-rose-200'}`}>
        {state.charges}
      </span>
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
      <Gem className="h-5 w-5 text-sky-300" />
      <RollingNumber value={state.gems} className="text-sm font-bold text-sky-200" />
      {claimable && <span className="absolute right-0.5 top-1.5 h-2 w-2 rounded-full bg-gold ring-2 ring-ink md:hidden" />}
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
      {boost ? <Zap className="h-4 w-4 fill-gold text-gold" /> : <Sparkles className="h-4 w-4 text-gold" />}
      <span className="flex flex-col items-start leading-none">
        <RollingNumber value={state.xp} className="text-sm font-bold text-gold-soft" />
        {boost && (
          <span className="mt-0.5 text-[9px] font-bold tabular-nums text-gold">
            2× {formatCountdown((state.xpBoostExpiresAt ?? now) - now)}
          </span>
        )}
      </span>
    </div>
  );
}

const NAV = [
  { href: '/atlas', label: 'Atlas', Icon: Map },
  { href: '/spire', label: 'Starspire', Icon: Swords },
  { href: '/daily', label: 'Daily Sky', Icon: Telescope },
  { href: '/sandbox', label: 'Lab', Icon: Compass },
  { href: '/league', label: 'League', Icon: Trophy },
];

export function HUD() {
  const { state, toggleSound, setUi } = useStore();
  const pathname = usePathname();
  const [sheet, setSheet] = useState<null | 'streak' | 'charges'>(null);
  const skyDue = state.dailySkyDate !== dateKey();
  const claimable = state.dailyQuests.some((q) => q.progress >= q.target && !q.claimed);

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/5 bg-ink/95 pt-[var(--safe-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-[var(--hud-h)] max-w-6xl items-center justify-between gap-1 px-2 sm:px-4">
          <Link href="/atlas" className="hidden items-center gap-2 md:flex" aria-label="AstraCase home">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-gold to-nebula text-ink">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="font-display text-xl tracking-tight text-white">AstraCase</span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {NAV.map(({ href, label, Icon }) => {
              const on = href === '/atlas' ? pathname.startsWith('/atlas') || pathname.startsWith('/case') : pathname.startsWith(href);
              const showDot = href === '/daily' && skyDue;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`relative flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium ${
                    on ? 'bg-white/10 text-white' : 'text-haze hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                  {showDot && <span aria-label="Ready today" className="h-2 w-2 rounded-full bg-coral" />}
                </Link>
              );
            })}
            <button
              onClick={() => setUi({ fieldKitOpen: true })}
              className="relative flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-haze hover:text-white"
            >
              <Backpack className="h-4 w-4" /> Field Kit
              {claimable && <span aria-label="Quest reward claimable" className="h-2 w-2 rounded-full bg-gold" />}
            </button>
          </nav>
          <div className="flex min-w-0 flex-1 items-center justify-between gap-0.5 md:flex-none md:justify-end md:gap-2">
            <StreakStat onOpen={() => setSheet('streak')} />
            <ChargeStat onOpen={() => (state.charges <= 0 ? setUi({ calibrationOpen: true }) : setSheet('charges'))} />
            <GemStat />
            <XpStat />
            <div className="md:hidden">
              <MathDial compact />
            </div>
            <div className="hidden md:block">
              <MathDial />
            </div>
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
      <BottomSheet open={sheet === 'charges'} onClose={() => setSheet(null)} title="Telemetry Charges">
        <div className="space-y-4 text-sm text-slate-300">
          <div className="flex justify-center gap-2 py-2">
            {Array.from({ length: MAX_CHARGES }, (_, i) => (
              <span
                key={i}
                className={`h-8 w-5 rounded-md border ${i < state.charges ? 'border-coral bg-coral shadow-[0_0_12px_rgba(251,113,133,0.6)]' : 'border-card-line bg-ink-700'}`}
              />
            ))}
          </div>
          <p>
            Each wrong answer in an investigation drains one charge. Run out and you’ll get a single{' '}
            <b className="text-white">Quick Calibration Review</b> question — answer it to recharge fully. You’re never locked out.
          </p>
          <p className="text-haze">Charges also refill completely at the start of each day.</p>
        </div>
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
