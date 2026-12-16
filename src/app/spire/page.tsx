'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Crown,
  Flag,
  Flame,
  Heart,
  Layers,
  Lock,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { Celebration } from '@/components/Celebration';
import { BottomSheet } from '@/components/BottomSheet';
import { RollingNumber } from '@/components/RollingNumber';
import { CombatView } from '@/components/spire/CombatView';
import { CodexSheet } from '@/components/spire/CodexSheet';
import {
  DeckViewerSheet,
  EventView,
  RestView,
  RewardView,
  RunEndView,
  ShopView,
  StarMapView,
} from '@/components/spire/MapAndRooms';
import { ASCENSION_TIERS, CARDS, DAILY_MODIFIERS, EXPEDITION_LOADOUTS, LOADOUT_LIST, RELICS } from '@/lib/spire/content';
import {
  SPIRE_SYNC_EVENT,
  TOTAL_FLOORS,
  claimRewardRelic,
  claimRewardStardust,
  createDailyRun,
  createNewRun,
  dailyChallengeForDate,
  endTurn,
  enterNode,
  getAtlasSpireUnlocks,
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
import { dateKey } from '@/lib/retentionStore';
import type { CardInstance, LoadoutId, SpireCareer, SpireRun } from '@/lib/spire/types';
import { haptic, play, unlockAudio } from '@/lib/audio';
import { spireMusic, type SpireMusicMood } from '@/lib/spireMusic';

const ACCENT_RING = {
  gold: 'border-gold/70 bg-gold/10',
  nebula: 'border-nebula/70 bg-nebula/10',
  coral: 'border-coral/70 bg-coral/10',
  mint: 'border-mint/70 bg-mint/10',
} as const;

const ACCENT_TEXT = {
  gold: 'text-gold-soft',
  nebula: 'text-nebula-soft',
  coral: 'text-coral-soft',
  mint: 'text-mint-soft',
} as const;

export default function SpirePage() {
  const { state, awardSpireReward, recordSpireCardPlayed, toggleSound } = useStore();
  const [run, setRun] = useState<SpireRun | null>(null);
  const [career, setCareer] = useState<SpireCareer>({ runsPlayed: 0, wins: 0, bestFloor: 0 });
  const [selectedLoadout, setSelectedLoadout] = useState<LoadoutId>('standard');
  const [selectedAscension, setSelectedAscension] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [pileView, setPileView] = useState<{ title: string; cards: CardInstance[] } | null>(null);
  const [relicSheetOpen, setRelicSheetOpen] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [burst, setBurst] = useState(0);
  const [musicOn, setMusicOn] = useState(true);

  const today = dateKey();
  const dailyChallenge = useMemo(() => dailyChallengeForDate(today), [today]);
  const maxAscUnlocked = career.maxAscensionUnlocked ?? 0;

  const unlocks = useMemo(
    () => getAtlasSpireUnlocks(state.completedNodeIds, state.completedModes),
    [state.completedNodeIds, state.completedModes],
  );

  useEffect(() => {
    const sync = () => {
      setRun(loadSpireRun());
      setCareer(loadSpireCareer());
    };
    sync();
    setMusicOn(spireMusic.isMusicEnabled() && spireMusic.getMusicVolume() > 0);
    setLoaded(true);
    spireMusic.setActive(true);
    const unsubMusic = spireMusic.subscribe(() => {
      setMusicOn(spireMusic.isMusicEnabled() && spireMusic.getMusicVolume() > 0);
    });
    window.addEventListener(SPIRE_SYNC_EVENT, sync);
    return () => {
      unsubMusic();
      window.removeEventListener(SPIRE_SYNC_EVENT, sync);
      spireMusic.setActive(false);
    };
  }, []);

  // Adaptive Starspire soundtrack mood synced to active room & encounter tier
  const musicMood: SpireMusicMood = !run
    ? 'map'
    : run.phase === 'combat'
      ? run.combat?.tier === 'boss'
        ? 'boss'
        : run.combat?.tier === 'elite'
          ? 'elite'
          : 'combat'
      : run.phase === 'reward' || run.phase === 'rest'
        ? 'reward'
        : run.phase === 'victory' || run.phase === 'defeat'
          ? 'silent'
          : 'map';

  useEffect(() => {
    spireMusic.setMood(musicMood);
  }, [musicMood]);

  const musicAudible = musicOn && state.soundEnabled;

  const toggleMusic = () => {
    unlockAudio();
    if (!state.soundEnabled) {
      toggleSound();
      if (spireMusic.getMusicVolume() <= 0) spireMusic.setMusicVolume(0.75);
      setMusicOn(true);
      spireMusic.setMusicEnabled(true);
      play('toggle');
      return;
    }
    if (!musicOn && spireMusic.getMusicVolume() <= 0) {
      spireMusic.setMusicVolume(0.75);
    }
    const next = !musicOn;
    setMusicOn(next);
    spireMusic.setMusicEnabled(next);
    play('toggle');
  };

  useEffect(() => {
    if (!unlocks.unlockedLoadoutIds.includes(selectedLoadout)) {
      setSelectedLoadout('standard');
    }
  }, [unlocks.unlockedLoadoutIds, selectedLoadout]);

  useEffect(() => {
    if (selectedAscension > maxAscUnlocked) setSelectedAscension(maxAscUnlocked);
  }, [selectedAscension, maxAscUnlocked]);

  // On phones each new room starts at the top; the map scrolls itself to the current floor.
  const phase = run?.phase;
  useEffect(() => {
    if (!phase || phase === 'map' || !window.matchMedia('(max-width: 767px)').matches) return;
    window.scrollTo(0, 0);
  }, [phase]);

  const commitRun = (next: SpireRun | null, prev?: SpireRun | null) => {
    setRun(next);
    saveSpireRun(next);
    if (!next) return;

    // Award AddySky XP & Gems when transitioning out of combat into reward or victory
    const justWonCombat = prev?.phase === 'combat' && (next.phase === 'reward' || next.phase === 'victory');
    if (justWonCombat && next.reward) {
      awardSpireReward(next.reward.xpAwarded, next.reward.gemsAwarded);
      play(next.phase === 'victory' ? 'victory_fanfare' : 'streak');
      if (next.phase === 'victory' || prev?.combat?.tier === 'elite') setBurst((b) => b + 1);
    }

    // Track career progress & run completion
    const justEnded =
      (prev?.phase !== 'victory' && next.phase === 'victory') ||
      (prev?.phase !== 'defeat' && next.phase === 'defeat');
    if (justEnded) {
      if (next.phase === 'defeat') {
        play('defeat_sting');
        haptic(50);
      }
      setCareer((c) => recordCareerProgress(c, next, true));
    } else if (
      next.floor > career.bestFloor ||
      (prev && (next.deck.length !== prev.deck.length || next.relicIds.length !== prev.relicIds.length))
    ) {
      setCareer((c) => recordCareerProgress(c, next, false));
    }
  };

  const launchNewRun = (overrideLoadout?: LoadoutId, overrideAscension?: number) => {
    const requested = overrideLoadout ?? selectedLoadout;
    const loadoutId: LoadoutId = unlocks.unlockedLoadoutIds.includes(requested) ? requested : 'standard';
    const asc = Math.min(maxAscUnlocked, Math.max(0, overrideAscension ?? selectedAscension));
    play('whoosh');
    setConfirmAbandon(false);
    commitRun(
      createNewRun(undefined, {
        loadoutId,
        unlockedCardIds: unlocks.unlockedCardIds,
        mastered: unlocks.masteredLoadoutIds.includes(loadoutId),
        ascension: asc,
      }),
    );
  };

  const launchDailyRun = () => {
    play('whoosh');
    setConfirmAbandon(false);
    commitRun(createDailyRun(today, unlocks.unlockedCardIds));
  };

  if (!loaded || !run) {
    const activeLoadout = EXPEDITION_LOADOUTS[selectedLoadout];
    const dailyLoadout = EXPEDITION_LOADOUTS[dailyChallenge.loadoutId];
    const dailyWonToday = career.lastDailyCompletedDate === today;
    const activeAscTier = ASCENSION_TIERS[selectedAscension] ?? ASCENSION_TIERS[0];
    const solvedSet = new Set(state.completedNodeIds);
    return (
      <div className="mx-auto max-w-3xl px-4 pb-8 pt-6">
        <section className="relative animate-rise rounded-3xl border border-gold/35 bg-gradient-to-b from-[#171B36] via-card to-ink-700 p-6 text-center">
          <button
            type="button"
            onClick={toggleMusic}
            aria-pressed={musicAudible}
            aria-label={musicAudible ? 'Pause Starspire music' : 'Play Starspire music'}
            title={musicAudible ? 'Music On' : state.soundEnabled ? 'Music Off' : 'Sound Muted — tap to enable music'}
            className={`absolute right-4 top-4 inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition ${
              musicAudible
                ? 'border-gold/40 bg-gold/10 text-gold-soft hover:bg-gold/15'
                : 'border-card-line bg-ink-700/80 text-haze hover:text-white'
            }`}
          >
            <Music className={`h-3.5 w-3.5 ${musicAudible ? '' : 'opacity-45'}`} />
            <span>{musicAudible ? 'Music' : 'Muted'}</span>
          </button>
          <span className="spire-float mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-gold to-nebula text-ink shadow-[0_0_32px_rgba(251,191,36,0.35)]">
            <Swords className="h-8 w-8" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-gold">Astronomy Roguelike Deckbuilder</p>
          <h1 className="mt-1 font-display text-4xl text-white">Starspire</h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-slate-300">
            Chart an 8-sector climb toward a Galactic Boss. Draft cosmic cards built around gravity, spectra, and stellar physics,
            read enemy intents, collect relics, and forge unstoppable synergies.
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2.5 text-center sm:grid-cols-4">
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
            <button
              type="button"
              onClick={() => {
                play('tap');
                setCodexOpen(true);
              }}
              className="col-span-3 flex flex-col items-center justify-center rounded-2xl border border-nebula/40 bg-nebula/10 p-3 transition hover:border-nebula/70 hover:bg-nebula/15 sm:col-span-1"
            >
              <BookOpen className="h-6 w-6 text-nebula-soft" />
              <p className="mt-1 text-[11px] font-bold uppercase text-nebula-soft">Codex</p>
            </button>
          </div>

          {/* ---------- Daily Seeded Climb ---------- */}
          <div className="mt-5 rounded-2xl border border-nebula/45 bg-gradient-to-r from-nebula/15 via-card to-ink-700 p-4 text-left">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-nebula-soft">
                  <Calendar className="h-3.5 w-3.5" /> Daily Seeded Climb · {today}
                </p>
                <p className="mt-1 font-display text-lg text-white">
                  {dailyLoadout.name} · <span className="text-gold-soft">{dailyChallenge.modifier.name}</span>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                  {dailyChallenge.modifier.description} Anyone can try today’s featured deck — same seed for everyone.
                </p>
              </div>
              {dailyWonToday && (
                <span className="inline-flex items-center gap-1 rounded-full bg-mint/15 px-2.5 py-1 text-xs font-bold text-mint-soft">
                  <Check className="h-3.5 w-3.5" /> Cleared today
                </span>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-haze">
                Seed #{dailyChallenge.seed.toString(16).toUpperCase().slice(0, 6)} · Daily wins: {career.dailyWins ?? 0}
              </span>
              <button
                type="button"
                onClick={launchDailyRun}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nebula px-4 text-xs font-bold text-ink transition hover:brightness-110 active:scale-[0.98]"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> {dailyWonToday ? 'Replay Daily Climb' : 'Play Daily Climb'}
              </button>
            </div>
          </div>

          {/* ---------- Atlas-Unlocked Expedition Loadouts ---------- */}
          <div className="mt-6 text-left">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-gold">Choose Expedition</p>
                <p className="text-xs text-haze">
                  Solve Atlas cases to unlock themed decks &amp; rare cards. Master a case (2 levels) to start with its signature card upgraded.
                </p>
              </div>
              <span className="rounded-full border border-card-line bg-ink-700 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                {unlocks.unlockedLoadoutIds.length}/{LOADOUT_LIST.length} unlocked
              </span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {LOADOUT_LIST.map((loadout) => {
                const unlocked = unlocks.unlockedLoadoutIds.includes(loadout.id);
                const mastered = unlocks.masteredLoadoutIds.includes(loadout.id);
                const selected = selectedLoadout === loadout.id;
                const relic = RELICS[loadout.starterRelicId];
                const sigCard = CARDS[loadout.signatureCardId];
                const bonusCard = loadout.unlockedCardId ? CARDS[loadout.unlockedCardId] : null;
                const solvedCount = loadout.requiredNodes.filter((id) => solvedSet.has(id)).length;
                const nextUnsolved = loadout.requiredNodes.find((id) => !solvedSet.has(id)) ?? loadout.requiredNodes[0];

                if (!unlocked) {
                  return (
                    <div
                      key={loadout.id}
                      className="flex flex-col justify-between rounded-2xl border border-card-line bg-black/25 p-3.5 opacity-85"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="flex items-center gap-1.5 font-display text-base font-semibold text-slate-300">
                              <Lock className="h-3.5 w-3.5 text-haze" /> {loadout.name}
                            </p>
                            <p className="text-[11px] text-haze">{loadout.title}</p>
                          </div>
                          <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                            {solvedCount}/{loadout.requiredNodes.length} solved
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-400">{loadout.summary}</p>
                        <p className="mt-2 text-[11px] text-slate-400">
                          Starts with <span className="text-slate-200">{relic?.name}</span>
                          {bonusCard && (
                            <>
                              {' '}· unlocks <span className="text-gold-soft">{bonusCard.name}</span> (Rare)
                            </>
                          )}
                        </p>
                      </div>
                      {nextUnsolved && (
                        <Link
                          href={`/case/${nextUnsolved}`}
                          className="mt-3 inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border border-card-line bg-ink-700 px-3 text-xs font-semibold text-gold-soft hover:border-gold/50"
                        >
                          Solve Case {loadout.caseNumber} <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  );
                }

                return (
                  <button
                    key={loadout.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      play('tap');
                      setSelectedLoadout(loadout.id);
                    }}
                    className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? `${ACCENT_RING[loadout.accent]} shadow-[0_8px_24px_rgba(0,0,0,0.35)]`
                        : 'border-card-line bg-ink-700/70 hover:border-white/25'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className={`font-display text-base font-semibold ${selected ? ACCENT_TEXT[loadout.accent] : 'text-white'}`}>
                            {loadout.name}
                          </p>
                          <p className="text-[11px] text-haze">{loadout.title}</p>
                        </div>
                        <span
                          className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${
                            selected ? 'border-gold bg-gold text-ink' : 'border-card-line bg-black/30 text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-300">{loadout.summary}</p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-lg bg-black/35 px-2 py-0.5 font-mono text-coral-soft">
                        ♥ {loadout.maxHp}
                      </span>
                      {relic && (
                        <span className="rounded-lg bg-black/35 px-2 py-0.5 text-slate-200">
                          {relic.name}
                        </span>
                      )}
                      {bonusCard && (
                        <span className="rounded-lg bg-gold/15 px-2 py-0.5 text-gold-soft">
                          +{bonusCard.name} in pool
                        </span>
                      )}
                      {mastered && sigCard && (
                        <span className="rounded-lg bg-mint/15 px-2 py-0.5 font-semibold text-mint-soft">
                          ★ Mastered · {sigCard.name}+
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ---------- Ascension Difficulty Tier ---------- */}
          <div className="mt-5 rounded-2xl border border-card-line bg-black/25 p-4 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-coral-soft">
                <Flame className="h-3.5 w-3.5" /> Ascension Level
              </p>
              <span className="font-mono text-[11px] text-haze">
                {maxAscUnlocked === 0 ? 'Beat Floor 8 to unlock Ascension 1' : `Unlocked up to A${maxAscUnlocked}/5`}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {ASCENSION_TIERS.map((tier) => {
                const locked = tier.level > maxAscUnlocked;
                const on = selectedAscension === tier.level;
                return (
                  <button
                    key={tier.level}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      play('tap');
                      setSelectedAscension(tier.level);
                    }}
                    className={`flex min-h-9 items-center gap-1 rounded-xl border px-3 font-mono text-xs font-bold transition ${
                      on
                        ? 'border-coral bg-coral/20 text-coral-soft'
                        : locked
                          ? 'border-card-line bg-ink-700/40 text-slate-500 opacity-60'
                          : 'border-card-line bg-ink-700 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {locked && <Lock className="h-3 w-3" />}
                    {tier.level === 0 ? 'Std' : `A${tier.level}`}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-slate-300">
              <b className="text-white">{activeAscTier.name}:</b> {activeAscTier.summary}
            </p>
          </div>

          <button
            type="button"
            onClick={() => launchNewRun()}
            className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold text-base font-bold text-ink shadow-[0_10px_32px_rgba(251,191,36,0.35)] transition hover:brightness-105 active:scale-[0.99]"
          >
            <Play className="h-5 w-5 fill-current" /> Launch {activeLoadout.name}
            {selectedAscension > 0 ? ` (A${selectedAscension})` : ''}
          </button>
        </section>

        <CodexSheet
          open={codexOpen}
          onClose={() => setCodexOpen(false)}
          career={career}
          unlockedLoadoutIds={unlocks.unlockedLoadoutIds}
          masteredLoadoutIds={unlocks.masteredLoadoutIds}
          unlockedCardIds={unlocks.unlockedCardIds}
        />
      </div>
    );
  }

  const runLoadout = EXPEDITION_LOADOUTS[run.loadoutId ?? 'standard'];
  const activeModifier = run.dailyModifier ? DAILY_MODIFIERS[run.dailyModifier] : null;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-8 pt-4 max-md:px-3 max-md:pb-2 max-md:pt-2">
      <Celebration trigger={burst} />

      {/* ---------- Persistent Run Bar ---------- */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-card-line bg-card/90 px-3.5 py-2.5 max-md:mb-2 max-md:flex-nowrap max-md:gap-1 max-md:py-0.5 max-md:pl-2 max-md:pr-1">
        <div className="flex flex-wrap items-center gap-3 max-md:flex-nowrap max-md:gap-2">
          <div className="flex items-center gap-1.5 max-md:sr-only">
            <Swords className="h-4 w-4 text-gold" />
            <h1 className="font-display text-lg font-semibold text-white">Starspire</h1>
          </div>
          <span className={`hidden rounded-lg bg-white/5 px-2 py-1 text-xs font-semibold sm:inline ${ACCENT_TEXT[runLoadout.accent]}`}>
            {runLoadout.name}
          </span>
          {run.dailyDate && (
            <span
              title={activeModifier?.description}
              className="hidden rounded-lg bg-nebula/20 px-2 py-1 text-xs font-semibold text-nebula-soft md:inline"
            >
              Daily · {activeModifier?.name ?? run.dailyDate}
            </span>
          )}
          {(run.ascension ?? 0) > 0 && (
            <span className="rounded-lg bg-coral/20 px-1.5 py-1 font-mono text-xs font-bold text-coral-soft">
              A{run.ascension}
            </span>
          )}
          <span className="rounded-lg bg-white/5 px-2 py-1 font-mono text-xs font-semibold text-slate-200">
            <span className="max-md:hidden">Floor </span>
            <span aria-hidden className="md:hidden">F</span>
            {run.floor}/{TOTAL_FLOORS}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-coral-soft">
            <Heart className="h-3.5 w-3.5 fill-coral text-coral" /> {run.hp}/{run.maxHp}
          </span>
          <span className="font-mono text-xs font-semibold text-gold">
            ✦ <RollingNumber value={run.stardust} duration={450} />
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 max-md:shrink-0 max-md:flex-nowrap max-md:gap-1">
          <button
            type="button"
            onClick={toggleMusic}
            aria-pressed={musicAudible}
            aria-label={musicAudible ? 'Pause Starspire music' : 'Play Starspire music'}
            title={musicAudible ? 'Music On' : state.soundEnabled ? 'Music Off' : 'Sound Muted — tap to enable music'}
            className={`flex min-h-9 max-md:min-h-10 items-center gap-1 rounded-xl border px-2 text-xs font-semibold transition ${
              musicAudible
                ? 'border-gold/35 bg-gold/10 text-gold-soft hover:bg-gold/15'
                : 'border-card-line bg-ink-700 text-haze hover:text-white'
            }`}
          >
            <Music className={`h-3.5 w-3.5 ${musicAudible ? '' : 'opacity-45'}`} />
            <span className="hidden lg:inline">{musicAudible ? 'Music' : 'Muted'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              play('tap');
              setCodexOpen(true);
            }}
            aria-label="Open Starspire Codex"
            className="hidden min-h-9 items-center gap-1 rounded-xl border border-card-line bg-ink-700 px-2.5 text-xs font-semibold text-slate-200 hover:border-nebula/50 sm:flex"
          >
            <BookOpen className="h-3.5 w-3.5 text-nebula-soft" /> Codex
          </button>
          <button
            type="button"
            onClick={() => setRelicSheetOpen(true)}
            aria-label={`Relics (${run.relicIds.length})`}
            className="flex min-h-9 max-md:min-h-10 items-center gap-1 rounded-xl border border-nebula/35 bg-nebula/10 px-2.5 text-xs font-semibold text-nebula-soft hover:bg-nebula/15"
          >
            <Sparkles className="h-3.5 w-3.5" /> <span className="max-md:hidden">Relics</span>
            <span className="md:hidden">{run.relicIds.length}</span>
            <span className="max-md:hidden">({run.relicIds.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setPileView({ title: 'Your Full Deck', cards: run.deck })}
            aria-label={`Deck (${run.deck.length})`}
            className="flex min-h-9 max-md:min-h-10 items-center gap-1 rounded-xl border border-card-line bg-ink-700 px-2.5 text-xs font-semibold text-slate-200 hover:border-gold/50"
          >
            <Layers className="h-3.5 w-3.5 text-gold" /> <span className="max-md:hidden">Deck</span>
            <span className="md:hidden">{run.deck.length}</span>
            <span className="max-md:hidden">({run.deck.length})</span>
          </button>
          {run.phase !== 'victory' && run.phase !== 'defeat' && (
            <button
              type="button"
              onClick={() => setConfirmAbandon(true)}
              aria-label="Abandon run"
              className="flex min-h-9 max-md:min-h-10 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-haze hover:bg-white/5 hover:text-coral"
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
            const node = run.map.find((n) => n.id === id);
            if (node?.kind === 'boss' || node?.kind === 'elite') play('boss_enter');
            else if (node?.kind === 'combat') play('card_shuffle');
            else play('tap');
            commitRun(enterNode(run, id), run);
          }}
        />
      )}

      {run.phase === 'combat' && run.combat && (
        <div key={`combat-${run.floor}-${run.combatsWon}`} className="animate-rise">
          <CombatView
            run={run}
            combat={run.combat}
            onSelectTarget={(uid) => {
              play('card_lock');
              commitRun(selectTarget(run, uid), run);
            }}
            onPlayCard={(cardUid, targetUid) => {
              const next = playCard(run, cardUid, targetUid);
              if (next.cardsPlayed > run.cardsPlayed) {
                recordSpireCardPlayed(next.cardsPlayed - run.cardsPlayed);
              }
              commitRun(next, run);
            }}
            onEndTurn={() => {
              const next = endTurn(run);
              commitRun(next, run);
            }}
            onInspectPile={(title, cards) => setPileView({ title, cards })}
          />
        </div>
      )}

      {run.phase === 'reward' && (
        <RewardView
          run={run}
          onClaimStardust={() => {
            play('gem');
            commitRun(claimRewardStardust(run), run);
          }}
          onClaimRelic={() => {
            play('relic_equip');
            commitRun(claimRewardRelic(run), run);
          }}
          onPickCard={(defId) => {
            play('card_draw');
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
            play('card_upgrade');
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
            play('relic_equip');
            commitRun(shopBuyRelic(run), run);
          }}
          onRemoveCard={(uid) => {
            play('card_purge');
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
        <div className="space-y-3">
          <RunEndView
            run={run}
            onNewRun={() => (run.dailyDate ? launchDailyRun() : launchNewRun(run.loadoutId, run.ascension))}
          />
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                play('tap');
                commitRun(null);
              }}
              className="min-h-10 rounded-xl px-4 text-xs font-semibold text-haze hover:bg-white/5 hover:text-white"
            >
              Change expedition or ascension
            </button>
          </div>
        </div>
      )}

      {/* ---------- Modals ---------- */}
      <CodexSheet
        open={codexOpen}
        onClose={() => setCodexOpen(false)}
        career={career}
        unlockedLoadoutIds={unlocks.unlockedLoadoutIds}
        masteredLoadoutIds={unlocks.masteredLoadoutIds}
        unlockedCardIds={unlocks.unlockedCardIds}
      />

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
          Your current Starspire deck and progress on Floor {run.floor} will be cleared (all AddySky XP and Gems already earned are kept).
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
