'use client';

import { useMemo } from 'react';
import { ChevronDown, ChevronUp, Crown, Swords, Timer } from 'lucide-react';
import { useNow, useStore } from '@/components/StoreProvider';
import { TIERS, leagueBoard, msUntilWeekEnd, weekId, weekProgress, type LeagueEntry } from '@/lib/retentionStore';
import type { LeagueTier } from '@/data/curriculum';

const TIER_STYLE: Record<LeagueTier, { color: string; glow: string; blurb: string }> = {
  Protostar: { color: '#FB923C', glow: 'from-orange-500/30', blurb: 'A collapsing cloud, just starting to glow.' },
  'Main Sequence': { color: '#FBBF24', glow: 'from-gold/30', blurb: 'Steady hydrogen fusion — consistent and bright.' },
  'Blue Supergiant': { color: '#60A5FA', glow: 'from-sky-400/30', blurb: 'Huge, hot and luminous.' },
  Pulsar: { color: '#C084FC', glow: 'from-fuchsia-400/30', blurb: 'Spinning neutron star — the elite.' },
};

function fmtWeekLeft(ms: number) {
  const h = Math.floor(ms / 3600000);
  const d = Math.floor(h / 24);
  return d > 0 ? `${d}d ${h % 24}h` : `${h}h ${Math.floor((ms % 3600000) / 60000)}m`;
}

export default function LeaguePage() {
  const { state } = useStore();
  const now = useNow(30000);
  const date = new Date(now);
  const tier = state.leagueTier;
  const tierIdx = TIERS.indexOf(tier);
  const board = useMemo(
    () => leagueBoard(tier, state.leagueWeekId ?? weekId(date), state.weeklyLeagueXp, weekProgress(date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tier, state.leagueWeekId, state.weeklyLeagueXp, now],
  );
  const myRank = board.findIndex((e) => e.isUser) + 1;
  const ahead = myRank > 1 ? board[myRank - 2] : null;
  const canPromote = tierIdx < TIERS.length - 1;
  const canDemote = tierIdx > 0;
  const style = TIER_STYLE[tier];

  return (
    <div className="mx-auto max-w-2xl px-4 pt-4">
      <section className={`rounded-3xl border border-card-line bg-gradient-to-br ${style.glow} to-card p-5`}>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-haze">Starlight League · this week</p>
        <h1 className="mt-1 font-display text-3xl" style={{ color: style.color }}>
          {tier} League
        </h1>
        <p className="text-sm text-slate-300">{style.blurb}</p>
        <div className="mt-4 flex items-center gap-1.5" aria-label="League tiers">
          {TIERS.map((t, i) => (
            <div key={t} className="flex-1">
              <div
                className="h-2 rounded-full"
                style={{ background: i <= tierIdx ? TIER_STYLE[t].color : '#262D44', opacity: i === tierIdx ? 1 : i < tierIdx ? 0.5 : 1 }}
              />
              <p className={`mt-1 truncate text-[10px] ${i === tierIdx ? 'font-bold text-white' : 'text-haze'}`}>{t}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 text-slate-200">
            <Timer className="h-4 w-4 text-gold" /> Ends in {fmtWeekLeft(msUntilWeekEnd(date))}
          </span>
          <span className="rounded-full bg-black/30 px-3 py-1.5 font-mono text-slate-200">You: #{myRank} · {state.weeklyLeagueXp} XP</span>
        </div>
        {ahead && (() => {
          const xpGap = Math.max(1, ahead.xp - state.weeklyLeagueXp + 1);
          const estCases = Math.max(1, Math.ceil(xpGap / 50));
          return (
            <p className="mt-3 flex items-center gap-2 text-sm text-gold-soft">
              <Swords className="h-4 w-4 shrink-0 text-gold" />
              <span>
                <b className="text-white">{xpGap} XP</b> to pass {ahead.name} — about{' '}
                {estCases === 1 ? 'one investigation' : `${estCases} investigations`}.
              </span>
            </p>
          );
        })()}
      </section>

      <ol className="mt-4 space-y-1.5" aria-label="Leaderboard">
        {board.map((e, i) => (
          <Row
            key={e.id}
            entry={e}
            rank={i + 1}
            total={board.length}
            promo={i < 3}
            demo={i >= board.length - 3}
            canPromote={canPromote}
            canDemote={canDemote}
            gap={e.isRival ? e.xp - state.weeklyLeagueXp : 0}
          />
        ))}
      </ol>
      <p className="mt-4 text-center text-xs text-haze">
        Top 3 {canPromote ? 'promote' : 'keep the Pulsar crown'} · bottom 3 {canDemote ? 'drop a tier' : 'stay in Protostar'} when the week resets on Monday.
      </p>
    </div>
  );
}

function Row({
  entry,
  rank,
  total,
  promo,
  demo,
  canPromote,
  canDemote,
  gap,
}: {
  entry: LeagueEntry;
  rank: number;
  total: number;
  promo: boolean;
  demo: boolean;
  canPromote: boolean;
  canDemote: boolean;
  gap: number;
}) {
  const zone = promo ? 'border-mint/30 bg-mint/[0.07]' : demo ? 'border-coral/30 bg-coral/[0.07]' : 'border-transparent bg-card/60';
  const initials = entry.name
    .replace(/[^A-Za-z ]/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <>
      {rank === 1 && (
        <li className="flex items-center gap-2 px-1 text-[11px] font-bold uppercase tracking-widest text-mint">
          <ChevronUp className="h-4 w-4" /> {canPromote ? 'Promotion zone' : 'Crown zone'}
        </li>
      )}
      {rank === total - 2 && (
        <li className="flex items-center gap-2 px-1 pt-2 text-[11px] font-bold uppercase tracking-widest text-coral">
          <ChevronDown className="h-4 w-4" /> {canDemote ? 'Demotion zone' : 'Danger zone (no demotion from Protostar)'}
        </li>
      )}
      <li
        className={`flex min-h-14 items-center gap-3 rounded-2xl border px-3 py-2 ${zone} ${
          entry.isUser ? '!border-gold/70 !bg-gold/15 shadow-[0_0_24px_rgba(251,191,36,0.2)]' : ''
        }`}
      >
        <span className={`w-6 text-center font-mono text-sm font-bold ${promo ? 'text-mint' : demo ? 'text-coral' : 'text-haze'}`}>
          {rank === 1 ? <Crown className="mx-auto h-4 w-4 text-gold" /> : rank}
        </span>
        <span
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold text-ink"
          style={{ background: entry.isUser ? '#FBBF24' : `hsl(${entry.hue} 70% 72%)` }}
        >
          {entry.isUser ? 'You' : initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-semibold ${entry.isUser ? 'text-gold-soft' : 'text-white'}`}>{entry.name}</span>
          {entry.isRival && gap > 0 && <span className="text-[11px] text-gold">Your rival · {gap} XP ahead</span>}
        </span>
        <span className="font-mono text-sm tabular-nums text-slate-200">{entry.xp} XP</span>
      </li>
    </>
  );
}
