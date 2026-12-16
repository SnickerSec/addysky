'use client';

import Link from 'next/link';
import { Award, Check, ChevronRight, Crown, Flame, Gem, Lock, Sparkles, Swords } from 'lucide-react';
import { ProfileIcon } from './ProfileCard';
import type { ObservatorySummary } from '@/lib/observatory';
import type { RetentionState } from '@/lib/retentionStore';

const BADGE_STYLE = {
  gold: 'border-gold/50 bg-gold/10 text-gold-soft',
  nebula: 'border-nebula/50 bg-nebula/10 text-nebula-soft',
  mint: 'border-mint/50 bg-mint/10 text-mint-soft',
  coral: 'border-coral/50 bg-coral/10 text-coral-soft',
} as const;

export function ObservatoryPanel({
  state,
  summary,
}: {
  state: RetentionState;
  summary: ObservatorySummary;
}) {
  const xpToNext = summary.rank.nextXp !== null ? Math.max(0, summary.rank.nextXp - state.xp) : 0;

  return (
    <div className="space-y-5 animate-rise">
      {/* ---------- Astronomer Rank & Core Stats ---------- */}
      <section className="rounded-3xl border border-gold/30 bg-gradient-to-b from-[#171C36] via-card to-ink-700 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {state.profile && (
              <p className="mb-3 flex items-center gap-2.5 font-display text-lg text-white">
                <ProfileIcon id={state.profile.icon} className="h-9 w-9" />
                <span className="min-w-0 break-words">{state.profile.nickname}</span>
              </p>
            )}
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Observatory Log</p>
            <h2 className="mt-1 font-display text-3xl text-white">{summary.rank.title}</h2>
            <p className="mt-1 text-xs text-haze">
              {summary.rank.nextTitle
                ? `${xpToNext.toLocaleString()} XP to reach ${summary.rank.nextTitle}`
                : 'Highest astronomer rank achieved'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-gold/10 px-3 py-1 font-mono text-xs font-semibold text-gold-soft">
            <Award className="h-3.5 w-3.5" /> {summary.earnedBadgeCount}/{summary.badges.length} badges
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-card-line bg-ink-700/80 p-3">
            <p className="flex items-center gap-1 text-[11px] uppercase text-haze">
              <Sparkles className="h-3.5 w-3.5 text-gold" /> Total XP
            </p>
            <p className="mt-1 font-display text-2xl text-gold">{state.xp.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-card-line bg-ink-700/80 p-3">
            <p className="flex items-center gap-1 text-[11px] uppercase text-haze">
              <Flame className="h-3.5 w-3.5 text-orange-400" /> Best Streak
            </p>
            <p className="mt-1 font-display text-2xl text-orange-300">{state.bestStreak}d</p>
          </div>
          <div className="rounded-2xl border border-card-line bg-ink-700/80 p-3">
            <p className="flex items-center gap-1 text-[11px] uppercase text-haze">
              <Award className="h-3.5 w-3.5 text-mint" /> Mastered
            </p>
            <p className="mt-1 font-display text-2xl text-mint-soft">
              {summary.masteredCount}/{summary.totalNodes}
            </p>
          </div>
          <div className="rounded-2xl border border-card-line bg-ink-700/80 p-3">
            <p className="flex items-center gap-1 text-[11px] uppercase text-haze">
              <Crown className="h-3.5 w-3.5 text-nebula" /> Spire Wins
            </p>
            <p className="mt-1 font-display text-2xl text-nebula-soft">{summary.spire.wins}</p>
          </div>
        </div>
      </section>

      {/* ---------- Per-Case Atlas Progress ---------- */}
      <section className="rounded-3xl border border-card-line bg-card p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-xl text-white">Atlas mastery</h3>
            <p className="text-xs text-haze">
              {summary.solvedCount} of {summary.totalNodes} investigations solved ({summary.overallPct}%) · solve at 2 math levels to master
            </p>
          </div>
          <Link href="/atlas" className="text-xs font-semibold text-gold-soft hover:underline">
            Open Atlas →
          </Link>
        </div>

        <div className="space-y-2.5">
          {summary.cases.map((c) => {
            const pct = Math.round((c.solved / c.total) * 100);
            return (
              <Link
                key={c.caseNumber}
                href={`/case/${c.nextNodeId}`}
                className="group block rounded-2xl border border-card-line bg-ink-700/75 p-3 transition hover:border-gold/45"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-haze">
                      Case {c.caseNumber} · {c.constellation}
                    </p>
                    <p className="truncate text-sm font-semibold text-white group-hover:text-gold-soft">{c.title}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs text-slate-300">
                      {c.solved}/{c.total}
                    </span>
                    {c.fullyMastered ? (
                      <span className="rounded-full bg-mint/15 px-2 py-0.5 text-[10px] font-bold text-mint-soft">Mastered</span>
                    ) : c.complete ? (
                      <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold-soft">Solved</span>
                    ) : null}
                    <ChevronRight className="h-4 w-4 text-haze group-hover:text-white" />
                  </div>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                  <div
                    className={`h-full rounded-full transition-all ${c.fullyMastered ? 'bg-mint' : c.complete ? 'bg-gold' : 'bg-nebula'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {c.mastered > 0 && !c.fullyMastered && (
                  <p className="mt-1.5 text-[11px] text-mint-soft/90">
                    {c.mastered}/{c.total} mastered at 2+ levels
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      </section>

      {/* ---------- Starspire Career Snapshot ---------- */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-card-line bg-card p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gold/15 text-gold">
            <Swords className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-white">Starspire Expeditions</p>
            <p className="text-xs text-haze">
              {summary.spire.runsPlayed} runs · Best Floor F{summary.spire.bestFloor} · {summary.spire.unlockedLoadouts}/{summary.spire.totalLoadouts} decks unlocked
            </p>
          </div>
        </div>
        <Link
          href="/spire"
          className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-gold/40 bg-gold/10 px-3 text-xs font-semibold text-gold-soft hover:bg-gold/15"
        >
          Play Starspire <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </section>

      {/* ---------- Observatory Badges ---------- */}
      <section className="rounded-3xl border border-card-line bg-card p-5">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h3 className="font-display text-xl text-white">Observatory milestones</h3>
          <span className="flex items-center gap-1 font-mono text-xs text-sky-300">
            <Gem className="h-3.5 w-3.5" /> {state.gems} gems
          </span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {summary.badges.map((b) => (
            <div
              key={b.id}
              className={`rounded-2xl border p-3.5 transition ${
                b.earned ? BADGE_STYLE[b.tone] : 'border-card-line bg-ink-700/50 opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className={`text-sm font-semibold ${b.earned ? 'text-white' : 'text-slate-300'}`}>{b.name}</p>
                {b.earned ? (
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mint text-ink">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                ) : (
                  <Lock className="h-4 w-4 shrink-0 text-haze" />
                )}
              </div>
              <p className="mt-1 text-xs leading-snug text-slate-300/90">{b.description}</p>
              <p className="mt-2 font-mono text-[11px] text-haze">{b.earned ? 'Unlocked' : b.progressText}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
