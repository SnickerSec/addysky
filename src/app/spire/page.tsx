'use client';

import { useEffect, useState } from 'react';
import { Crown, Flag, Heart, Layers, Play, RotateCcw, Sparkles, Swords } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { Celebration } from '@/components/Celebration';
import { BottomSheet } from '@/components/BottomSheet';
import { CombatView } from '@/components/spire/CombatView';
import {
  DeckViewerSheet,
  EventView,
  RestView,
  RewardView,
  RunEndView,
  ShopView,
  StarMapView,
} from '@/components/spire/MapAndRooms';
import { CARDS, RELICS } from '@/lib/spire/content';
import {
  TOTAL_FLOORS,
  claimRewardRelic,
  claimRewardStardust,
  createNewRun,
  endTurn,
  enterNode,
  leaveEvent,
  leaveReward,
  leaveShop,
  loadSpireCareer,
  loadSpireRun,
  pickRewardCard,
  playCard,
  recordCareerProgress,
  resolveEventChoice,
  restHeal,
  restUpgradeCard,
  saveSpireRun,
  selectTarget,
  shopBuyCard,
  shopBuyRelic,
  shopRemoveCard,
} from '@/lib/spire/engine';
import type { CardInstance, SpireCareer, SpireRun } from '@/lib/spire/types';
import { haptic, play } from '@/lib/audio';

export default function SpirePage() {
  const { awardSpireReward } = useStore();
  const [run, setRun] = useState<SpireRun | null>(null);
  const [career, setCareer] = useState<SpireCareer>({ runsPlayed: 0, wins: 0, bestFloor: 0 });
  const [loaded, setLoaded] = useState(false);
  const [pileView, setPileView] = useState<{ title: string; cards: CardInstance[] } | null>(null);
  const [relicSheetOpen, setRelicSheetOpen] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [burst, setBurst] = useState(0);

  useEffect(() => {
    setRun(loadSpireRun());
    setCareer(loadSpireCareer());
    setLoaded(true);
  }, []);

  const commitRun = (next: SpireRun | null, prev?: SpireRun | null) => {
    setRun(next);
    saveSpireRun(next);
    if (!next) return;

    // Award AstraCase XP & Gems when transitioning out of combat into reward or victory
    const justWonCombat = prev?.phase === 'combat' && (next.phase === 'reward' || next.phase === 'victory');
    if (justWonCombat && next.reward) {
      awardSpireReward(next.reward.xpAwarded, next.reward.gemsAwarded);
      play(next.phase === 'victory' ? 'chime' : 'streak');
      if (next.phase === 'victory') setBurst((b) => b + 1);
    }

    // Track career progress & run completion
    const justEnded =
      (prev?.phase !== 'victory' && next.phase === 'victory') ||
      (prev?.phase !== 'defeat' && next.phase === 'defeat');
    if (justEnded) {
      if (next.phase === 'defeat') {
        play('wrong');
        haptic(50);
      }
      setCareer((c) => recordCareerProgress(c, next, true));
    } else if (next.floor > career.bestFloor) {
      setCareer((c) => recordCareerProgress(c, next, false));
    }
  };

  const launchNewRun = () => {
    play('whoosh');
    setConfirmAbandon(false);
    commitRun(createNewRun());
  };

  if (!loaded || !run) {
    return (
      <div className="mx-auto max-w-2xl px-4 pb-8 pt-6">
        <section className="animate-rise rounded-3xl border border-gold/35 bg-gradient-to-b from-[#171B36] via-card to-ink-700 p-6 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-gold to-nebula text-ink shadow-[0_0_32px_rgba(251,191,36,0.35)]">
            <Swords className="h-8 w-8" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-gold">Astronomy Roguelike Deckbuilder</p>
          <h1 className="mt-1 font-display text-4xl text-white">Starspire</h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-slate-300">
            Chart an 8-sector climb toward a Galactic Boss. Draft cosmic cards built around gravity, spectra, and stellar physics,
            read enemy intents, collect relics, and forge unstoppable synergies.
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl border border-card-line bg-ink-700/80 p-3">
              <p className="font-display text-2xl text-white">{career.runsPlayed}</p>
              <p className="text-[11px] uppercase text-haze">Runs</p>
            </div>
            <div className="rounded-2xl border border-card-line bg-ink-700/80 p-3">
              <p className="font-display text-2xl text-gold">{career.wins}</p>
              <p className="text-[11px] uppercase text-haze">Boss Kills</p>
            </div>
            <div className="rounded-2xl border border-card-line bg-ink-700/80 p-3">
              <p className="font-display text-2xl text-nebula-soft">F{career.bestFloor}</p>
              <p className="text-[11px] uppercase text-haze">Best Floor</p>
            </div>
          </div>

          <div className="mt-5 grid gap-2 text-left text-xs text-slate-300 sm:grid-cols-3">
            <div className="rounded-2xl border border-card-line bg-black/25 p-3">
              <p className="font-semibold text-coral-soft">Read Enemy Intents</p>
              <p className="mt-0.5 text-haze">See incoming attacks & buffs ahead of time and raise Magnetosphere Block.</p>
            </div>
            <div className="rounded-2xl border border-card-line bg-black/25 p-3">
              <p className="font-semibold text-gold-soft">Draft Cosmic Combos</p>
              <p className="mt-0.5 text-haze">Stack Solar Burn, scale Radiance for multi-hit Pulsar Beams, or slam Block with Transit Eclipse.</p>
            </div>
            <div className="rounded-2xl border border-card-line bg-black/25 p-3">
              <p className="font-semibold text-nebula-soft">Earn AstraCase XP</p>
              <p className="mt-0.5 text-haze">Every sector victory feeds your XP, Starlight League, Gems, and daily streak.</p>
            </div>
          </div>

          <button
            type="button"
            onClick={launchNewRun}
            className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold text-base font-bold text-ink shadow-[0_10px_32px_rgba(251,191,36,0.35)] transition hover:brightness-105 active:scale-[0.99]"
          >
            <Play className="h-5 w-5 fill-current" /> Launch Expedition
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-8 pt-4">
      <Celebration trigger={burst} />

      {/* ---------- Persistent Run Bar ---------- */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-card-line bg-card/90 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Swords className="h-4 w-4 text-gold" />
            <h1 className="font-display text-lg font-semibold text-white">Starspire</h1>
          </div>
          <span className="rounded-lg bg-white/5 px-2 py-1 font-mono text-xs font-semibold text-slate-200">
            Floor {run.floor}/{TOTAL_FLOORS}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-coral-soft">
            <Heart className="h-3.5 w-3.5 fill-coral text-coral" /> {run.hp}/{run.maxHp}
          </span>
          <span className="font-mono text-xs font-semibold text-gold">✦ {run.stardust}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRelicSheetOpen(true)}
            className="flex min-h-9 items-center gap-1 rounded-xl border border-nebula/35 bg-nebula/10 px-2.5 text-xs font-semibold text-nebula-soft hover:bg-nebula/15"
          >
            <Sparkles className="h-3.5 w-3.5" /> Relics ({run.relicIds.length})
          </button>
          <button
            type="button"
            onClick={() => setPileView({ title: 'Your Full Deck', cards: run.deck })}
            className="flex min-h-9 items-center gap-1 rounded-xl border border-card-line bg-ink-700 px-2.5 text-xs font-semibold text-slate-200 hover:border-gold/50"
          >
            <Layers className="h-3.5 w-3.5 text-gold" /> Deck ({run.deck.length})
          </button>
          {run.phase !== 'victory' && run.phase !== 'defeat' && (
            <button
              type="button"
              onClick={() => setConfirmAbandon(true)}
              aria-label="Abandon run"
              className="flex min-h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-haze hover:bg-white/5 hover:text-coral"
            >
              <Flag className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ---------- Active Phase ---------- */}
      {run.phase === 'map' && (
        <StarMapView
          run={run}
          onSelectNode={(id) => {
            play('tap');
            commitRun(enterNode(run, id), run);
          }}
        />
      )}

      {run.phase === 'combat' && run.combat && (
        <CombatView
          run={run}
          combat={run.combat}
          onSelectTarget={(uid) => {
            play('tap');
            commitRun(selectTarget(run, uid), run);
          }}
          onPlayCard={(cardUid) => {
            const card = run.combat?.hand.find((c) => c.uid === cardUid);
            const def = card ? CARDS[card.defId] : null;
            if (def?.type === 'attack') play('correct');
            else if (def?.type === 'power') play('whoosh');
            else play('tap');
            commitRun(playCard(run, cardUid), run);
          }}
          onEndTurn={() => {
            const next = endTurn(run);
            if (next.combat && next.combat.lastPlayerHit > 0) {
              play('wrong');
              haptic(35);
            } else {
              play('toggle');
            }
            commitRun(next, run);
          }}
          onInspectPile={(title, cards) => setPileView({ title, cards })}
        />
      )}

      {run.phase === 'reward' && (
        <RewardView
          run={run}
          onClaimStardust={() => {
            play('gem');
            commitRun(claimRewardStardust(run), run);
          }}
          onClaimRelic={() => {
            play('chime');
            commitRun(claimRewardRelic(run), run);
          }}
          onPickCard={(defId) => {
            play('correct');
            commitRun(pickRewardCard(run, defId), run);
          }}
          onContinue={() => {
            play('tap');
            commitRun(leaveReward(run), run);
          }}
        />
      )}

      {run.phase === 'rest' && (
        <RestView
          run={run}
          onHeal={() => {
            play('chime');
            commitRun(restHeal(run), run);
          }}
          onUpgrade={(uid) => {
            play('streak');
            commitRun(restUpgradeCard(run, uid), run);
          }}
        />
      )}

      {run.phase === 'shop' && (
        <ShopView
          run={run}
          onBuyCard={(i) => {
            play('gem');
            commitRun(shopBuyCard(run, i), run);
          }}
          onBuyRelic={() => {
            play('chime');
            commitRun(shopBuyRelic(run), run);
          }}
          onRemoveCard={(uid) => {
            play('whoosh');
            commitRun(shopRemoveCard(run, uid), run);
          }}
          onLeave={() => {
            play('tap');
            commitRun(leaveShop(run), run);
          }}
        />
      )}

      {run.phase === 'event' && (
        <EventView
          run={run}
          onChoose={(cid) => {
            play('whoosh');
            commitRun(resolveEventChoice(run, cid), run);
          }}
          onLeave={() => {
            play('tap');
            commitRun(leaveEvent(run), run);
          }}
        />
      )}

      {(run.phase === 'victory' || run.phase === 'defeat') && (
        <RunEndView run={run} onNewRun={launchNewRun} />
      )}

      {/* ---------- Modals ---------- */}
      <DeckViewerSheet
        open={Boolean(pileView)}
        title={pileView?.title ?? 'Deck'}
        cards={pileView?.cards ?? []}
        onClose={() => setPileView(null)}
      />

      <BottomSheet open={relicSheetOpen} onClose={() => setRelicSheetOpen(false)} title="Cosmic Relics">
        <div className="space-y-2.5">
          {run.relicIds.map((id) => {
            const rel = RELICS[id];
            if (!rel) return null;
            return (
              <div key={id} className="rounded-2xl border border-card-line bg-ink-700 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-base font-semibold text-gold-soft">{rel.name}</p>
                  <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] uppercase text-haze">{rel.rarity}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{rel.description}</p>
              </div>
            );
          })}
        </div>
      </BottomSheet>

      <BottomSheet open={confirmAbandon} onClose={() => setConfirmAbandon(false)} title="Abandon expedition?">
        <p className="text-sm text-slate-300">
          Your current Starspire deck and progress on Floor {run.floor} will be cleared (all AstraCase XP and Gems already earned are kept).
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setConfirmAbandon(false)}
            className="min-h-11 flex-1 rounded-xl bg-white/5 text-sm font-semibold text-white"
          >
            Keep climbing
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmAbandon(false);
              setCareer((c) => recordCareerProgress(c, run, true));
              commitRun(null);
            }}
            className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-coral text-sm font-bold text-ink"
          >
            <RotateCcw className="h-4 w-4" /> Abandon
          </button>
        </div>
      </BottomSheet>

      {career.wins > 0 && run.phase === 'map' && (
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-haze">
          <Crown className="h-3.5 w-3.5 text-gold" /> Career Starspire victories: {career.wins}
        </p>
      )}
    </div>
  );
}
