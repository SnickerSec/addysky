'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ArrowRight,
  Check,
  Crown,
  Flame,
  Gem,
  Heart,
  HelpCircle,
  RotateCcw,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Wrench,
} from 'lucide-react';
import { CARDS, COSMIC_EVENTS, DAILY_MODIFIERS, EXPEDITION_LOADOUTS, RELICS } from '@/lib/spire/content';
import { TOTAL_FLOORS, availableNodeIds } from '@/lib/spire/engine';
import type { CardInstance, MapNode, NodeKind, SpireRun } from '@/lib/spire/types';
import { SpireCard } from './SpireCard';
import { BottomSheet } from '@/components/BottomSheet';
import { RollingNumber } from '@/components/RollingNumber';
import { ShareButton } from '@/components/ShareButton';
import { spireRunCard } from '@/lib/shareCard';

const MAP_STARS = [
  { left: '9%', top: '8%', size: 2, dur: '3.2s', delay: '0.1s' },
  { left: '84%', top: '12%', size: 2.5, dur: '3.9s', delay: '0.8s' },
  { left: '15%', top: '28%', size: 1.5, dur: '4.3s', delay: '1.4s' },
  { left: '91%', top: '34%', size: 2, dur: '2.8s', delay: '0.5s' },
  { left: '7%', top: '54%', size: 2.5, dur: '3.6s', delay: '1.9s' },
  { left: '88%', top: '61%', size: 1.5, dur: '4.1s', delay: '0.3s' },
  { left: '12%', top: '79%', size: 2, dur: '3.4s', delay: '1.1s' },
  { left: '86%', top: '88%', size: 2.5, dur: '3.7s', delay: '1.6s' },
  { left: '48%', top: '4%', size: 2, dur: '2.9s', delay: '0.9s' },
];

const NODE_META: Record<NodeKind, { label: string; Icon: typeof Swords; cls: string }> = {
  combat: { label: 'Skirmish', Icon: Swords, cls: 'text-coral-soft border-coral/40 bg-coral/10' },
  elite: { label: 'Elite', Icon: Flame, cls: 'text-orange-300 border-orange-400/50 bg-orange-500/15' },
  rest: { label: 'Observatory', Icon: Wrench, cls: 'text-mint-soft border-mint/40 bg-mint/10' },
  event: { label: 'Anomaly', Icon: HelpCircle, cls: 'text-nebula-soft border-nebula/40 bg-nebula/10' },
  shop: { label: 'Outpost', Icon: ShoppingBag, cls: 'text-gold-soft border-gold/40 bg-gold/10' },
  boss: { label: 'Cosmic Boss', Icon: Crown, cls: 'text-gold border-gold bg-gold/20' },
};

/* -------------------------------------------------------------------------- */
/*                                 STAR MAP                                   */
/* -------------------------------------------------------------------------- */

export function StarMapView({ run, onSelectNode }: { run: SpireRun; onSelectNode: (id: string) => void }) {
  const openIds = new Set(availableNodeIds(run));
  const byFloor = Array.from({ length: TOTAL_FLOORS }, (_, i) =>
    run.map.filter((n) => n.floor === i + 1).sort((a, b) => a.col - b.col),
  );

  const rowH = 86;
  const height = TOTAL_FLOORS * rowH + 36;
  const mapRef = useRef<HTMLDivElement>(null);

  // Phones show part of the chart at a time, so bring the next choices into view.
  useEffect(() => {
    if (run.floor < 1 || !window.matchMedia('(max-width: 767px)').matches) return;
    mapRef.current?.querySelector('button:not(:disabled)')?.scrollIntoView({ block: 'center' });
  }, [run.floor]);

  const pos = (n: MapNode) => ({
    x: n.floor === TOTAL_FLOORS ? 50 : n.col === 0 ? 22 : n.col === 1 ? 50 : 78,
    y: (n.floor - 1) * rowH + 44,
  });

  return (
    <section className="animate-rise relative overflow-hidden rounded-3xl border border-card-line bg-gradient-to-b from-[#0E1326] to-card p-4 max-md:p-3 sm:p-6">
      {/* Subtle twinkling starfield */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {MAP_STARS.map((st, i) => (
          <span
            key={i}
            className="spire-twinkle absolute rounded-full bg-white/75"
            style={
              {
                left: st.left,
                top: st.top,
                width: `${st.size}px`,
                height: `${st.size}px`,
                '--twinkle-dur': st.dur,
                '--twinkle-delay': st.delay,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Sector Chart</p>
          <h2 className="font-display text-2xl text-white max-md:text-lg">Choose your next star system</h2>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] text-haze max-md:hidden">
          <span className="inline-flex items-center gap-1"><Swords className="h-3.5 w-3.5 text-coral" /> Skirmish</span>
          <span className="inline-flex items-center gap-1"><Flame className="h-3.5 w-3.5 text-orange-400" /> Elite</span>
          <span className="inline-flex items-center gap-1"><Wrench className="h-3.5 w-3.5 text-mint" /> Rest</span>
          <span className="inline-flex items-center gap-1"><ShoppingBag className="h-3.5 w-3.5 text-gold" /> Shop</span>
          <span className="inline-flex items-center gap-1"><HelpCircle className="h-3.5 w-3.5 text-nebula" /> Event</span>
        </div>
      </div>

      <div ref={mapRef} className="relative mx-auto h-[520px] w-full max-w-md md:h-[724px]">
        <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden>
          {run.map.flatMap((from) =>
            from.nextIds.map((tid) => {
              const to = run.map.find((x) => x.id === tid);
              if (!to) return null;
              const a = pos(from);
              const b = pos(to);
              const activePath = from.id === run.currentNodeId && openIds.has(to.id);
              const traversed = from.visited && to.visited;
              return (
                <line
                  key={`${from.id}-${to.id}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={traversed ? '#FBBF24' : activePath ? '#818CF8' : '#262D44'}
                  strokeWidth={traversed ? 2.5 : activePath ? 2.4 : 1.4}
                  strokeDasharray={traversed ? undefined : activePath ? '6 3' : '4 5'}
                  vectorEffect="non-scaling-stroke"
                  className={activePath ? 'spire-path-active' : undefined}
                />
              );
            }),
          )}
        </svg>

        {byFloor.map((row, idx) => (
          <div key={idx} className="pointer-events-none absolute left-0 text-[10px] font-mono text-haze" style={{ top: `${((idx * rowH + 38) / height) * 100}%` }}>
            F{idx + 1}
          </div>
        ))}

        {run.map.map((node) => {
          const p = pos(node);
          const meta = NODE_META[node.kind];
          const Icon = meta.Icon;
          const isOpen = openIds.has(node.id);
          const isCurrent = run.currentNodeId === node.id;
          return (
            <button
              key={node.id}
              type="button"
              disabled={!isOpen}
              onClick={() => onSelectNode(node.id)}
              aria-label={`Floor ${node.floor} ${meta.label}${isOpen ? ' — available' : node.visited ? ' — visited' : ''}`}
              className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
              style={{ left: `${p.x}%`, top: `${(p.y / height) * 100}%` }}
            >
              <span className="relative grid h-12 w-12 place-items-center max-md:h-11 max-md:w-11">
                {isOpen && <span className="absolute inset-0 animate-pulseRing rounded-full bg-gold/35" />}
                <span
                  className={`relative grid h-12 w-12 place-items-center rounded-full border-2 max-md:h-11 max-md:w-11 transition-transform duration-200 ease-out ${
                    isCurrent
                      ? 'border-gold bg-gold text-ink shadow-[0_0_24px_rgba(251,191,36,0.5)]'
                      : node.visited
                        ? 'border-gold/40 bg-gold/15 text-gold'
                        : isOpen
                          ? `${meta.cls} shadow-lg group-hover:scale-110 group-active:scale-95`
                          : 'border-card-line bg-ink-700 text-slate-500 opacity-65'
                  }`}
                >
                  {node.visited && !isCurrent ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                </span>
              </span>
              <span className={`mt-1 text-[11px] font-semibold max-md:mt-0.5 max-md:leading-none ${isOpen || isCurrent ? 'text-white' : 'text-haze'}`}>
                {meta.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                               REWARD SCREEN                                */
/* -------------------------------------------------------------------------- */

export function RewardView({
  run,
  onClaimStardust,
  onClaimRelic,
  onPickCard,
  onContinue,
}: {
  run: SpireRun;
  onClaimStardust: () => void;
  onClaimRelic: () => void;
  onPickCard: (defId: string) => void;
  onContinue: () => void;
}) {
  const r = run.reward;
  if (!r) return null;
  const relic = r.relicId ? RELICS[r.relicId] : null;

  return (
    <section className="mx-auto max-w-2xl animate-rise rounded-3xl border border-gold/35 bg-card p-5 max-md:p-3.5">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Sector Cleared</p>
      <h2 className="mt-1 font-display text-3xl text-white max-md:text-2xl">Spoils of the cosmos</h2>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-3 py-1 font-semibold text-gold">
          <Sparkles className="h-3.5 w-3.5" /> +{r.xpAwarded} AddySky XP
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/15 px-3 py-1 font-semibold text-sky-200">
          <Gem className="h-3.5 w-3.5" /> +{r.gemsAwarded} Gems
        </span>
        {run.relicIds.includes('solar_sail') && (
          <span className="inline-flex items-center gap-1 rounded-full bg-mint/15 px-3 py-1 font-semibold text-mint-soft">
            <Heart className="h-3.5 w-3.5" /> Solar Sail +6 Hull
          </span>
        )}
      </div>

      <div className="mt-4 space-y-2.5 max-md:mt-3 max-md:space-y-2">
        <button
          type="button"
          disabled={r.stardustClaimed}
          onClick={onClaimStardust}
          className={`flex min-h-12 w-full items-center justify-between rounded-2xl border px-4 text-sm font-semibold transition ${
            r.stardustClaimed
              ? 'border-mint/30 bg-mint/10 text-mint-soft'
              : 'border-gold/40 bg-gold/10 text-gold-soft hover:bg-gold/15'
          }`}
        >
          <span>✦ {r.stardust} Stardust</span>
          <span key={String(r.stardustClaimed)} className={r.stardustClaimed ? 'animate-pop' : ''}>
            {r.stardustClaimed ? 'Claimed ✓' : 'Collect'}
          </span>
        </button>

        {relic && (
          <button
            type="button"
            disabled={r.relicClaimed}
            onClick={onClaimRelic}
            className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-2 text-left text-sm transition active:scale-[0.99] ${
              r.relicClaimed
                ? 'border-mint/30 bg-mint/10 text-mint-soft'
                : 'border-nebula/50 bg-nebula/15 text-white hover:bg-nebula/20'
            }`}
          >
            <div>
              <p className="font-semibold text-gold-soft">Relic: {relic.name}</p>
              <p className="text-xs text-slate-300">{relic.description}</p>
            </div>
            <span key={String(r.relicClaimed)} className={`shrink-0 font-semibold ${r.relicClaimed ? 'animate-pop' : ''}`}>
              {r.relicClaimed ? 'Equipped ✓' : 'Claim'}
            </span>
          </button>
        )}
      </div>

      <div className="mt-5 max-md:mt-3">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-haze">
          {r.cardPicked ? 'Card added to your deck' : 'Draft 1 card to add to your deck (or skip)'}
        </h3>
        {!r.cardPicked ? (
          <div className="grid grid-cols-1 gap-3 max-sm:gap-2 sm:grid-cols-3">
            {r.cards.map((defId, idx) => (
              <SpireCard
                key={defId}
                compact
                row
                card={{ uid: `rew-${defId}`, defId, upgraded: false }}
                entrance="reveal"
                entranceDelayMs={idx * 90}
                onClick={() => onPickCard(defId)}
              />
            ))}
          </div>
        ) : (
          <p className="animate-pop rounded-2xl bg-mint/10 p-3 text-center text-sm text-mint-soft">Draft complete ✓</p>
        )}
      </div>

      <button
        type="button"
        onClick={onContinue}
        className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gold text-sm font-bold text-ink transition hover:brightness-105 active:scale-[0.98] max-md:mt-3"
      >
        Continue to Star Map <ArrowRight className="h-4 w-4" />
      </button>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                           OBSERVATORY REST SITE                            */
/* -------------------------------------------------------------------------- */

export function RestView({
  run,
  onHeal,
  onUpgrade,
}: {
  run: SpireRun;
  onHeal: () => void;
  onUpgrade: (cardUid: string) => void;
}) {
  const [picking, setPicking] = useState(false);
  const healAmt = Math.round(run.maxHp * 0.3);
  const upgradable = run.deck.filter((c) => !c.upgraded);

  return (
    <section className="mx-auto max-w-2xl animate-rise rounded-3xl border border-mint/35 bg-card p-5 max-md:p-3.5">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-mint">Orbital Observatory</p>
      <h2 className="mt-1 font-display text-3xl text-white max-md:text-2xl">Quiet anchor between storms</h2>
      <p className="mt-1 text-sm text-slate-300">Take a moment to repair your vessel or calibrate one card to its upgraded `+` version.</p>

      {!picking ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onHeal}
            className="flex flex-col items-start rounded-2xl border border-mint/40 bg-mint/10 p-4 text-left transition hover:bg-mint/15"
          >
            <Heart className="h-7 w-7 text-mint" />
            <p className="mt-2 font-display text-xl text-white">Repair Hull</p>
            <p className="mt-1 text-xs text-slate-300">
              Restore +{healAmt} Hull ({Math.min(run.maxHp, run.hp + healAmt)}/{run.maxHp}).
            </p>
          </button>

          <button
            type="button"
            disabled={upgradable.length === 0}
            onClick={() => setPicking(true)}
            className="flex flex-col items-start rounded-2xl border border-gold/40 bg-gold/10 p-4 text-left transition hover:bg-gold/15 disabled:opacity-50"
          >
            <Wrench className="h-7 w-7 text-gold" />
            <p className="mt-2 font-display text-xl text-white">Calibrate a Card</p>
            <p className="mt-1 text-xs text-slate-300">
              {upgradable.length > 0
                ? `Upgrade 1 of ${upgradable.length} cards to a stronger + version.`
                : 'Every card in your deck is already calibrated.'}
            </p>
          </button>
        </div>
      ) : (
        <div className="mt-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-widest text-gold">Pick a card to upgrade to +</p>
            <button type="button" onClick={() => setPicking(false)} className="min-h-10 shrink-0 px-2 text-xs font-semibold text-haze hover:text-white">
              ← Back
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {upgradable.map((c, idx) => (
              <SpireCard
                key={c.uid}
                compact
                card={{ ...c, upgraded: true }}
                entrance="reveal"
                entranceDelayMs={Math.min(idx, 8) * 45}
                onClick={() => onUpgrade(c.uid)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                            NEBULA OUTPOST SHOP                             */
/* -------------------------------------------------------------------------- */

export function ShopView({
  run,
  onBuyCard,
  onBuyRelic,
  onRemoveCard,
  onLeave,
}: {
  run: SpireRun;
  onBuyCard: (index: number) => void;
  onBuyRelic: () => void;
  onRemoveCard: (uid: string) => void;
  onLeave: () => void;
}) {
  const [removing, setRemoving] = useState(false);
  const shop = run.shop;
  if (!shop) return null;
  const relicDef = shop.relic ? RELICS[shop.relic.id] : null;

  return (
    <section className="mx-auto max-w-3xl animate-rise rounded-3xl border border-gold/35 bg-card p-5 max-md:p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Nebula Outpost</p>
          <h2 className="mt-1 font-display text-3xl text-white max-md:text-2xl">Astronomer’s Exchange</h2>
        </div>
        <span className="rounded-full bg-gold/15 px-3.5 py-1.5 font-mono text-sm font-bold text-gold">
          ✦ <RollingNumber value={run.stardust} duration={450} /> Stardust
        </span>
      </div>

      {!removing ? (
        <>
          <h3 className="mb-2 mt-5 text-xs font-bold uppercase tracking-widest text-haze">Cards for sale</h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {shop.cards.map((item, i) => (
              <SpireCard
                key={`${item.defId}-${i}`}
                compact
                card={{ uid: `shop-${i}`, defId: item.defId, upgraded: false }}
                playable={!item.sold && run.stardust >= item.price}
                priceTag={item.sold ? undefined : item.price}
                disabledReason={item.sold ? 'Sold' : run.stardust < item.price ? 'Not enough Stardust' : undefined}
                entrance="reveal"
                entranceDelayMs={i * 70}
                onClick={() => onBuyCard(i)}
              />
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {shop.relic && relicDef && (
              <button
                type="button"
                disabled={shop.relic.sold || run.stardust < shop.relic.price}
                onClick={onBuyRelic}
                className="flex items-center justify-between gap-3 rounded-2xl border border-nebula/40 bg-nebula/10 p-3.5 text-left transition hover:bg-nebula/15 disabled:opacity-50"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{relicDef.name}</p>
                  <p className="text-xs text-slate-300">{relicDef.description}</p>
                </div>
                <span className="shrink-0 rounded-xl bg-gold/15 px-2.5 py-1 font-mono text-xs font-bold text-gold">
                  {shop.relic.sold ? 'Sold' : `✦ ${shop.relic.price}`}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={shop.removedUsed || run.stardust < shop.removePrice || run.deck.length <= 5}
              onClick={() => setRemoving(true)}
              className="flex items-center justify-between gap-3 rounded-2xl border border-coral/40 bg-coral/10 p-3.5 text-left transition hover:bg-coral/15 disabled:opacity-50"
            >
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  <Trash2 className="h-4 w-4 text-coral" /> Purge a Card
                </p>
                <p className="text-xs text-slate-300">Remove a card permanently to draw your best combos faster.</p>
              </div>
              <span className="shrink-0 rounded-xl bg-gold/15 px-2.5 py-1 font-mono text-xs font-bold text-gold">
                {shop.removedUsed ? 'Used' : `✦ ${shop.removePrice}`}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onLeave}
            className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gold text-sm font-bold text-ink"
          >
            Leave Outpost <ArrowRight className="h-4 w-4" />
          </button>
        </>
      ) : (
        <div className="mt-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-widest text-coral-soft">
              Choose a card to purge (✦ {shop.removePrice})
            </p>
            <button type="button" onClick={() => setRemoving(false)} className="min-h-10 shrink-0 px-2 text-xs font-semibold text-haze hover:text-white">
              ← Back to shop
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {run.deck.map((c) => (
              <SpireCard
                key={c.uid}
                compact
                card={c}
                onClick={() => {
                  onRemoveCard(c.uid);
                  setRemoving(false);
                }}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                           COSMIC ANOMALY EVENT                             */
/* -------------------------------------------------------------------------- */

export function EventView({
  run,
  onChoose,
  onLeave,
}: {
  run: SpireRun;
  onChoose: (choiceId: string) => void;
  onLeave: () => void;
}) {
  const ev = COSMIC_EVENTS.find((e) => e.id === run.activeEventId);
  if (!ev) return null;

  return (
    <section className="mx-auto max-w-xl animate-rise rounded-3xl border border-nebula/40 bg-card p-5 max-md:p-3.5">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-nebula">{ev.eyebrow}</p>
      <h2 className="mt-1 font-display text-3xl text-white max-md:text-2xl">{ev.title}</h2>
      <p className="mt-3 text-[15px] leading-relaxed text-slate-300">{ev.description}</p>

      {!run.eventOutcome ? (
        <div className="mt-5 space-y-2.5">
          {ev.choices.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => onChoose(ch.id)}
              className="flex w-full flex-col rounded-2xl border border-card-line bg-ink-700 p-3.5 text-left transition hover:border-gold/50 hover:bg-card-hi"
            >
              <span className="text-sm font-semibold text-white">{ch.label}</span>
              <span className="mt-0.5 text-xs text-gold-soft">{ch.hint}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-5 animate-rise space-y-4">
          <div className="rounded-2xl border border-mint/30 bg-mint/10 p-4 text-sm text-mint-soft">{run.eventOutcome}</div>
          <button
            type="button"
            onClick={onLeave}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gold text-sm font-bold text-ink transition hover:brightness-105 active:scale-[0.98]"
          >
            Continue to Star Map <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                              VICTORY / DEFEAT                              */
/* -------------------------------------------------------------------------- */

export function RunEndView({ run, onNewRun }: { run: SpireRun; onNewRun: () => void }) {
  const won = run.phase === 'victory';
  const loadoutName = EXPEDITION_LOADOUTS[run.loadoutId ?? 'standard'].name;
  const modName = run.dailyModifier ? DAILY_MODIFIERS[run.dailyModifier]?.name : null;
  const asc = run.ascension && run.ascension > 0 ? run.ascension : 0;
  return (
    <section
      className={`mx-auto max-w-xl animate-rise rounded-3xl border p-6 text-center ${
        won ? 'border-gold/50 bg-gradient-to-b from-gold/15 to-card' : 'border-coral/40 bg-gradient-to-b from-coral/10 to-card'
      }`}
    >
      <span
        className={`spire-float mx-auto grid h-16 w-16 place-items-center rounded-2xl ${
          won ? 'bg-gold/20 text-gold shadow-[0_0_28px_rgba(251,191,36,0.3)]' : 'bg-coral/20 text-coral'
        }`}
      >
        {won ? <Crown className="h-9 w-9" /> : <Skull className="h-9 w-9" />}
      </span>
      <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-gold">
        {won ? 'Starspire Conquered!' : 'Vessel Lost in Deep Space'}
      </p>
      <h2 className="mt-1 font-display text-3xl text-white max-md:text-2xl">
        {won ? 'You tamed the Cosmic Boss' : `Reached Floor ${run.floor} of ${TOTAL_FLOORS}`}
      </h2>
      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-xs">
        <span className="rounded-full border border-card-line bg-ink-700/80 px-2.5 py-0.5 font-semibold text-slate-200">
          {loadoutName}
        </span>
        {run.dailyDate && (
          <span className="rounded-full bg-nebula/20 px-2.5 py-0.5 font-semibold text-nebula-soft">
            Daily · {modName ?? run.dailyDate}
          </span>
        )}
        {asc > 0 && (
          <span className="rounded-full bg-coral/20 px-2.5 py-0.5 font-mono font-bold text-coral-soft">
            Ascension {asc}
          </span>
        )}
      </div>
      <p className="mt-2 text-sm text-slate-300">
        {won
          ? 'Your deck harnessed gravity, starlight, and fusion to conquer the entire sector.'
          : 'Every expedition refines your instincts — draft tighter synergies and watch enemy intents.'}
      </p>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-white/5 p-3">
          <p className="font-display text-2xl text-white">
            <RollingNumber value={run.combatsWon} duration={650} />
          </p>
          <p className="text-[11px] uppercase text-haze">Victories</p>
        </div>
        <div className="rounded-2xl bg-gold/10 p-3">
          <p className="font-display text-2xl text-gold">
            +<RollingNumber value={run.totalXpEarned} duration={800} />
          </p>
          <p className="text-[11px] uppercase text-haze">AddySky XP</p>
        </div>
        <div className="rounded-2xl bg-sky-400/10 p-3">
          <p className="font-display text-2xl text-sky-200">
            +<RollingNumber value={run.totalGemsEarned} duration={800} />
          </p>
          <p className="text-[11px] uppercase text-haze">Gems</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onNewRun}
        className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold text-base font-bold text-ink shadow-[0_8px_30px_rgba(251,191,36,0.3)] transition hover:brightness-105 active:scale-[0.98]"
      >
        <RotateCcw className="h-5 w-5" /> Launch New Expedition
      </button>
      <ShareButton card={spireRunCard(run)} className="mt-2.5 w-full" />
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                              DECK/PILE VIEWER                              */
/* -------------------------------------------------------------------------- */

export function DeckViewerSheet({
  open,
  title,
  cards,
  onClose,
}: {
  open: boolean;
  title: string;
  cards: CardInstance[];
  onClose: () => void;
}) {
  const sorted = [...cards].sort((a, b) => CARDS[a.defId].name.localeCompare(CARDS[b.defId].name));
  return (
    <BottomSheet open={open} onClose={onClose} title={`${title} (${cards.length})`}>
      {sorted.length === 0 ? (
        <p className="py-6 text-center text-sm text-haze">No cards in this pile.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {sorted.map((c) => (
            <SpireCard key={c.uid} compact card={c} />
          ))}
        </div>
      )}
    </BottomSheet>
  );
}
