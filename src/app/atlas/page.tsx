'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Award, Check, ChevronRight, Compass, Lock, Sparkles, Star, Swords, Telescope, Wrench, Zap } from 'lucide-react';
import { formatCountdown, useNow, useStore } from '@/components/StoreProvider';
import { BottomSheet } from '@/components/BottomSheet';
import { CASE_META, CURRICULUM, STAR_CHART, getNode, isUnlocked, type ChartStar, type InvestigationNode } from '@/data/curriculum';
import { dateKey, isBoostActive } from '@/lib/retentionStore';
import { play } from '@/lib/audio';

type NodeState = 'done' | 'open' | 'locked';
type ConstellationKey = keyof typeof STAR_CHART;

export default function AtlasPage() {
  const { state, setUi } = useStore();
  const router = useRouter();
  const now = useNow(1000);
  const [toast, setToast] = useState<string | null>(null);
  const [inspectConstellation, setInspectConstellation] = useState<ConstellationKey | null>(null);
  const completed = state.completedNodeIds;
  const completedModes = state.completedModes;
  const statusOf = (n: InvestigationNode): NodeState =>
    completed.includes(n.id) ? 'done' : isUnlocked(n, completed) ? 'open' : 'locked';
  const isMastered = (id: string) => {
    const m = completedModes[id] ?? [];
    return m.includes('intuition') && m.includes('deep_dive');
  };
  const masteredCount = CURRICULUM.filter((n) => isMastered(n.id)).length;
  const boost = isBoostActive(state, now);
  const skyDone = state.dailySkyDate === dateKey();
  const pct = Math.round((completed.length / CURRICULUM.length) * 100);

  const onNode = (n: InvestigationNode) => {
    const st = statusOf(n);
    if (st === 'locked') {
      play('wrong');
      const missing = n.prerequisites.filter((p) => !completed.includes(p)).map((p) => getNode(p)?.title ?? p);
      setToast(`Solve “${missing.join('” and “')}” to unlock this star.`);
      window.setTimeout(() => setToast(null), 2600);
      return;
    }
    play('tap');
    router.push(`/case/${n.id}`);
  };

  return (
    <div className="px-4 pb-6 pt-4 md:px-8 md:pt-8">
      <section className="mb-5 animate-rise">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Personal Sky Atlas</p>
        <h1 className="mt-1 font-display text-3xl text-white md:text-4xl">Your constellation of cases</h1>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-card-line">
            <div className="h-full rounded-full bg-gradient-to-r from-gold to-nebula transition-[width] duration-700" style={{ width: `${pct}%` }} />
          </div>
          <span className="font-mono text-xs text-haze">
            {completed.length}/{CURRICULUM.length} lit{masteredCount > 0 ? ` · ${masteredCount} mastered` : ''}
          </span>
        </div>
      </section>

      <div className="mb-6 grid gap-3 md:grid-cols-2">
        {state.brokenStreak && (
          <button
            onClick={() => setUi({ repairOpen: true })}
            className="flex min-h-14 items-center gap-3 rounded-2xl border border-gold/40 bg-gold/10 p-3 text-left"
          >
            <Wrench className="h-6 w-6 shrink-0 text-gold" />
            <span className="flex-1 text-sm text-gold-soft">
              Streak Repair: restore your <b className="text-white">{state.brokenStreak.count}-day</b> streak with 2 quick questions.
            </span>
            <ChevronRight className="h-5 w-5 text-gold" />
          </button>
        )}
        {boost && (
          <div className="flex min-h-14 items-center gap-3 rounded-2xl border border-gold/40 bg-gradient-to-r from-gold/20 to-transparent p-3">
            <Zap className="h-6 w-6 shrink-0 fill-gold text-gold" />
            <span className="flex-1 text-sm text-gold-soft">
              <b className="text-white">2× XP Boost</b> active — every case pays double.
            </span>
            <span className="font-mono text-lg font-bold tabular-nums text-gold">
              {formatCountdown((state.xpBoostExpiresAt ?? now) - now)}
            </span>
          </div>
        )}
        {!skyDone && (
          <Link href="/daily" className="flex min-h-14 items-center gap-3 rounded-2xl border border-nebula/40 bg-nebula/10 p-3">
            <Telescope className="h-6 w-6 shrink-0 text-nebula" />
            <span className="flex-1 text-sm text-nebula-soft">
              <b className="text-white">Daily Sky</b> is ready — 3 quick questions to protect your streak.
            </span>
            <ChevronRight className="h-5 w-5 text-nebula" />
          </Link>
        )}
        <Link href="/spire" className="flex min-h-14 items-center gap-3 rounded-2xl border border-gold/40 bg-gradient-to-r from-gold/15 to-card p-3 transition hover:border-gold/70">
          <Swords className="h-6 w-6 shrink-0 text-gold" />
          <span className="flex-1 text-sm text-gold-soft">
            <b className="text-white">Starspire Deckbuilder</b> — climb 8 cosmic floors, draft astronomy cards & relics.
          </span>
          <ChevronRight className="h-5 w-5 text-gold" />
        </Link>
        <Link href="/sandbox" className="flex min-h-14 items-center gap-3 rounded-2xl border border-card-line bg-card p-3 transition hover:border-gold/40">
          <Compass className="h-6 w-6 shrink-0 text-gold" />
          <span className="flex-1 text-sm text-slate-300">
            <b className="text-white">Observatory Lab</b> — free sandbox with all sliders unlocked & real star presets.
          </span>
          <ChevronRight className="h-5 w-5 text-haze" />
        </Link>
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
        {/* ---------- star path ---------- */}
        <section aria-label="Investigation path" className="relative mx-auto w-full max-w-md lg:max-w-none">
          <StarPath statusOf={statusOf} isMastered={isMastered} onNode={onNode} />
          <div aria-live="polite" aria-atomic="true">
            {toast && (
              <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--nav-h)+var(--safe-bottom)+16px)] z-50 flex justify-center px-4">
                <p className="animate-rise rounded-2xl border border-card-line bg-card px-4 py-3 text-sm text-slate-200 shadow-xl">{toast}</p>
              </div>
            )}
          </div>
        </section>

        {/* ---------- sky chart + cards ---------- */}
        <div className="mt-8 lg:mt-0">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl text-white">Personal sky chart</h2>
            <span className="text-xs text-haze">Tap a constellation to explore stars</span>
          </div>
          <div className="grid grid-cols-3 gap-2 md:gap-3">
            {(['Lyra', 'Orion', 'Cygnus'] as const).map((c, i) => {
              const nodes = CURRICULUM.filter((n) => n.caseNumber === i + 1);
              const lit = nodes.filter((n) => completed.includes(n.id)).length / nodes.length;
              return (
                <ConstellationMap
                  key={c}
                  name={c}
                  lit={lit}
                  onInspect={() => {
                    play('tap');
                    setInspectConstellation(c);
                  }}
                />
              );
            })}
          </div>

          <h2 className="mb-1 mt-8 font-display text-2xl text-white">Constellation collector cards</h2>
          <p className="mb-3 text-sm text-haze">Swipe through — each solved investigation unlocks a real night-sky spotting tip.</p>
          <CollectorCards completed={completed} />
        </div>
      </div>

      {inspectConstellation && (
        <ConstellationSheet
          name={inspectConstellation}
          completed={completed}
          onClose={() => setInspectConstellation(null)}
          onOpenNode={(n) => {
            setInspectConstellation(null);
            onNode(n);
          }}
        />
      )}
    </div>
  );
}

function StarPath({
  statusOf,
  isMastered,
  onNode,
}: {
  statusOf: (n: InvestigationNode) => NodeState;
  isMastered: (id: string) => boolean;
  onNode: (n: InvestigationNode) => void;
}) {
  const ROW = 128;
  const height = CURRICULUM.length * ROW + 40;
  const pos = (n: InvestigationNode) => ({ x: n.coordinates.x, y: (n.coordinates.y / 100) * (height - 120) + 50 });
  const edges = useMemo(
    () =>
      CURRICULUM.flatMap((n) =>
        n.prerequisites.map((p) => {
          const from = getNode(p)!;
          return { from, to: n };
        }),
      ),
    [],
  );
  return (
    <div className="relative w-full" style={{ height }}>
      <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden>
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {edges.map(({ from, to }) => {
          const a = pos(from);
          const b = pos(to);
          const lit = statusOf(from) === 'done' && statusOf(to) === 'done';
          const open = statusOf(from) === 'done';
          const midY = (a.y + b.y) / 2;
          return (
            <path
              key={from.id + to.id}
              d={`M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`}
              fill="none"
              stroke={lit ? '#FBBF24' : open ? '#818CF8' : '#262D44'}
              strokeOpacity={lit ? 0.9 : open ? 0.6 : 1}
              strokeWidth={lit ? 3 : 2}
              strokeDasharray={lit ? undefined : '6 7'}
              vectorEffect="non-scaling-stroke"
              filter={lit ? 'url(#glow)' : undefined}
            />
          );
        })}
      </svg>
      {/* case labels */}
      {([1, 2, 3] as const).map((c) => {
        const first = CURRICULUM.find((n) => n.caseNumber === c)!;
        const y = pos(first).y - 22;
        const left = first.coordinates.x < 50;
        return (
          <div
            key={c}
            className="pointer-events-none absolute"
            style={{ top: y, left: left ? '54%' : 0, right: left ? 0 : '54%', textAlign: left ? 'left' : 'right' }}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-haze">
              Case {c} · {CASE_META[c].constellation}
            </p>
            <p className="font-display text-sm text-slate-300">{CASE_META[c].title}</p>
          </div>
        );
      })}
      {CURRICULUM.map((n) => {
        const p = pos(n);
        const st = statusOf(n);
        const mastered = isMastered(n.id);
        return (
          <button
            key={n.id}
            onClick={() => onNode(n)}
            aria-label={`${n.title} — ${mastered ? 'mastered in both modes' : st === 'done' ? 'completed' : st === 'open' ? 'available' : 'locked'}`}
            className="group absolute flex w-36 -translate-x-1/2 -translate-y-8 flex-col items-center"
            style={{ left: `${p.x}%`, top: p.y }}
          >
            <span className="relative grid h-16 w-16 place-items-center">
              {st === 'open' && <span className="absolute inset-0 animate-pulseRing rounded-full bg-gold/40" />}
              {mastered && <span className="absolute -inset-1.5 rounded-full border border-gold/60" />}
              <span
                className={`relative grid h-16 w-16 place-items-center rounded-full border-2 transition group-active:scale-95 ${
                  st === 'done'
                    ? 'border-gold bg-gradient-to-br from-gold to-amber-600 text-ink shadow-[0_0_30px_rgba(251,191,36,0.55)]'
                    : st === 'open'
                      ? 'border-gold/70 bg-card text-gold shadow-[0_0_24px_rgba(251,191,36,0.25)]'
                      : 'border-card-line bg-ink-700 text-slate-400'
                }`}
              >
                {st === 'done' ? <Check className="h-7 w-7" strokeWidth={3} /> : st === 'open' ? <Star className="h-7 w-7 fill-gold/30" /> : <Lock className="h-6 w-6" />}
              </span>
              {mastered && (
                <span
                  title="Mastered in Intuition & Deep Dive"
                  className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full border border-gold bg-ink text-gold shadow-md"
                >
                  <Award className="h-3.5 w-3.5" />
                </span>
              )}
            </span>
            <span className={`mt-2 text-center text-[13px] font-semibold leading-tight ${st === 'locked' ? 'text-slate-400' : 'text-white'}`}>
              {n.title}
            </span>
            <span className="font-mono text-[11px] text-haze">
              {n.id} · {mastered ? 'Mastered' : `${n.xpReward} XP`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function ConstellationMap({
  name,
  lit,
  onInspect,
}: {
  name: ConstellationKey;
  lit: number;
  onInspect: () => void;
}) {
  const chart = STAR_CHART[name];
  const litLines = Math.round(chart.lines.length * lit);
  const litStars = new Set<number>();
  chart.lines.slice(0, litLines).forEach(([a, b]) => {
    litStars.add(a);
    litStars.add(b);
  });
  return (
    <button
      type="button"
      onClick={onInspect}
      aria-label={`Inspect ${name} constellation (${Math.round(lit * 100)}% illuminated)`}
      className="group rounded-2xl border border-card-line bg-gradient-to-b from-[#10152A] to-ink-700 p-2 text-left transition hover:border-gold/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      <svg viewBox="0 0 100 100" className="aspect-square w-full" aria-hidden>
        {chart.lines.map(([a, b], i) => {
          const on = i < litLines;
          return (
            <line
              key={i}
              x1={chart.stars[a].x}
              y1={chart.stars[a].y}
              x2={chart.stars[b].x}
              y2={chart.stars[b].y}
              stroke={on ? '#FBBF24' : '#262D44'}
              strokeWidth={on ? 1.4 : 0.8}
              strokeDasharray={on ? undefined : '2 2'}
              style={on ? { filter: 'drop-shadow(0 0 2px rgba(251,191,36,0.9))' } : undefined}
            />
          );
        })}
        {chart.stars.map((s, i) => {
          const on = litStars.has(i);
          const r = Math.max(1.4, 3.6 - s.mag * 0.55);
          return (
            <circle
              key={s.name}
              cx={s.x}
              cy={s.y}
              r={r}
              fill={on ? '#FFF7D6' : '#64748B'}
              style={on ? { filter: 'drop-shadow(0 0 3px rgba(253,230,138,1))' } : undefined}
            />
          );
        })}
      </svg>
      <p className={`mt-1 text-center text-xs font-semibold ${lit > 0 ? 'text-gold' : 'text-haze'} group-hover:text-white`}>{name}</p>
    </button>
  );
}

function ConstellationSheet({
  name,
  completed,
  onClose,
  onOpenNode,
}: {
  name: ConstellationKey;
  completed: string[];
  onClose: () => void;
  onOpenNode: (n: InvestigationNode) => void;
}) {
  const chart = STAR_CHART[name];
  const [selected, setSelected] = useState<ChartStar>(chart.stars[0]);
  const caseNodes = CURRICULUM.filter((n) => n.constellationName === name);
  const lit = caseNodes.filter((n) => completed.includes(n.id)).length / caseNodes.length;
  const litLines = Math.round(chart.lines.length * lit);

  return (
    <BottomSheet open onClose={onClose} title={name}>
      <p className="text-xs font-semibold uppercase tracking-widest text-gold">{chart.season}</p>
      <p className="mt-1 text-sm text-slate-300">{chart.summary}</p>

      <div className="mt-4 rounded-2xl border border-card-line bg-gradient-to-b from-[#0C1022] to-ink-900 p-3">
        <svg viewBox="0 0 100 100" className="mx-auto aspect-square w-full max-w-[260px]" role="img" aria-label={`Interactive ${name} star chart`}>
          {chart.lines.map(([a, b], i) => {
            const on = i < litLines;
            return (
              <line
                key={i}
                x1={chart.stars[a].x}
                y1={chart.stars[a].y}
                x2={chart.stars[b].x}
                y2={chart.stars[b].y}
                stroke={on ? '#FBBF24' : '#334155'}
                strokeWidth={on ? 1.5 : 0.9}
                strokeDasharray={on ? undefined : '2 2'}
              />
            );
          })}
          {chart.stars.map((s) => {
            const active = selected.name === s.name;
            const r = Math.max(2, 4 - s.mag * 0.5);
            return (
              <g key={s.name} className="cursor-pointer" onClick={() => { play('tap'); setSelected(s); }}>
                <circle cx={s.x} cy={s.y} r={8} fill="transparent" />
                {active && <circle cx={s.x} cy={s.y} r={r + 3.2} fill="none" stroke="#FBBF24" strokeWidth="1" />}
                <circle cx={s.x} cy={s.y} r={r} fill={active ? '#FBBF24' : '#FFF7D6'} />
                <text
                  x={s.x}
                  y={s.y > 82 ? s.y - r - 3 : s.y + r + 6}
                  textAnchor="middle"
                  fill={active ? '#FDE68A' : '#94A3B8'}
                  fontSize="4.2"
                  fontWeight={active ? '700' : '500'}
                >
                  {s.name}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          {chart.stars.map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => { play('tap'); setSelected(s); }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                selected.name === s.name ? 'bg-gold text-ink' : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-gold/30 bg-gold/5 p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg text-white">{selected.name}</h3>
          <span className="font-mono text-xs text-gold-soft">
            mag {selected.mag.toFixed(1)} · {selected.spectral}
          </span>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-slate-300">{selected.note}</p>
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-haze">Investigations in {name}</p>
        {caseNodes.map((n) => {
          const done = completed.includes(n.id);
          const open = isUnlocked(n, completed);
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => onOpenNode(n)}
              className="flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border border-card-line bg-ink-700 px-3.5 py-2.5 text-left transition hover:border-gold/40"
            >
              <div>
                <p className="text-sm font-semibold text-white">
                  {n.id} {n.title}
                </p>
                <p className="text-xs text-haze">{done ? 'Completed — tap to replay or try Deep Dive' : open ? 'Ready to investigate' : 'Locked'}</p>
              </div>
              {done ? <Check className="h-5 w-5 text-mint" /> : open ? <ChevronRight className="h-5 w-5 text-gold" /> : <Lock className="h-4 w-4 text-slate-400" />}
            </button>
          );
        })}
      </div>
    </BottomSheet>
  );
}

function CollectorCards({ completed }: { completed: string[] }) {
  return (
    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
      {CURRICULUM.map((n) => {
        const unlocked = completed.includes(n.id);
        return (
          <article
            key={n.id}
            className={`relative w-[78vw] max-w-[300px] shrink-0 snap-center overflow-hidden rounded-3xl border p-4 ${
              unlocked ? 'border-gold/40 bg-gradient-to-br from-[#1E2140] via-card to-[#2A1E12]' : 'border-card-line bg-ink-700'
            }`}
          >
            {unlocked ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-gold">
                    {n.constellationName}
                  </span>
                  <Sparkles className="h-4 w-4 text-gold" />
                </div>
                <h3 className="mt-3 font-display text-xl text-white">{n.featuredStar}</h3>
                <p className="text-xs text-haze">
                  from “{n.title}” · Case {n.caseNumber}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className="rounded-lg bg-white/5 px-2 py-0.5 text-[11px] font-medium text-slate-300">{n.viewingSeason}</span>
                  <span className="rounded-lg bg-nebula/15 px-2 py-0.5 text-[11px] font-medium text-nebula-soft">{n.viewingGear}</span>
                </div>
                <p className="mt-3 text-[13px] leading-relaxed text-slate-300">{n.skyTip}</p>
              </>
            ) : (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center">
                <Lock className="h-7 w-7 text-slate-400" />
                <p className="mt-2 font-display text-lg text-slate-300">{n.constellationName} · ???</p>
                <p className="mt-1 text-xs text-slate-400">Solve “{n.title}” to reveal this card.</p>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
