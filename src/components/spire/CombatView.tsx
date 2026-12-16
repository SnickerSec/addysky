'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import {
  Crown,
  Flame,
  Heart,
  HelpCircle,
  Keyboard,
  Layers,
  ScrollText,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Sparkles,
  Swords,
  Target,
  Trash2,
  Zap,
} from 'lucide-react';
import { CARDS, RELICS } from '@/lib/spire/content';
import {
  cardCost,
  computeCardBlock,
  computeCardDamage,
  endTurn as computeEndTurn,
  playCard as computePlayCard,
} from '@/lib/spire/engine';
import {
  computeIncomingSummary,
  describeEnemyIntent,
  hasUnspentPlayableCard,
  nextLivingEnemyUid,
} from '@/lib/spire/combatHelpers';
import type { CardDef, CardInstance, CombatState, EnemyInstance, SpireRun, Statuses } from '@/lib/spire/types';
import { haptic, play, type Cue } from '@/lib/audio';
import { EnemyArt } from './CosmicArt';
import { SpireCard } from './SpireCard';
import { CombatVfxCanvas, type CombatVfxHandle, type Point } from './CombatVfx';
import { TargetingArc } from './TargetingArc';
import { CombatRelicStrip, RelicProcCallouts, type RelicProcToast } from './RelicBar';
import { BottomSheet } from '@/components/BottomSheet';

type FloatTone = 'damage' | 'burn' | 'block' | 'blocked' | 'heal' | 'buff' | 'debuff';

interface FloatText {
  id: number;
  anchor: string; // enemy uid or 'player'
  text: string;
  tone: FloatTone;
  driftX: number;
  offsetY: number;
}

type EnemyMotion = 'idle' | 'hit' | 'lunge' | 'buff' | 'collapse';

interface DragState {
  cardUid: string;
  card: CardInstance;
  def: CardDef;
  origin: Point;
  pointer: Point;
  deltaX: number;
  deltaY: number;
  hoveredEnemyUid: string | null;
  inPlayZone: boolean;
}

interface PendingDrag {
  cardUid: string;
  card: CardInstance;
  def: CardDef;
  startClientX: number;
  startClientY: number;
  pointerType: string;
  active: boolean;
  lastHoveredEnemyUid: string | null;
}

interface EnemyPreview {
  damageText: string | null;
  lethal: boolean;
  tags: string[];
}

const FLOAT_TONE_CLASS: Record<FloatTone, string> = {
  damage: 'text-lg sm:text-xl font-black text-white drop-shadow-[0_2px_10px_rgba(251,113,133,0.95)] [text-shadow:0_0_12px_rgba(251,113,133,0.8)]',
  burn: 'text-base sm:text-lg font-black text-orange-200 drop-shadow-[0_2px_10px_rgba(251,146,60,0.95)]',
  block: 'text-sm sm:text-base font-extrabold text-sky-200 drop-shadow-[0_2px_8px_rgba(56,189,248,0.85)]',
  blocked: 'text-sm font-extrabold uppercase tracking-wider text-sky-200 drop-shadow-[0_2px_8px_rgba(56,189,248,0.85)]',
  heal: 'text-base font-extrabold text-mint-soft drop-shadow-[0_2px_8px_rgba(52,211,153,0.85)]',
  buff: 'text-xs sm:text-sm font-extrabold text-gold-soft drop-shadow-[0_2px_8px_rgba(251,191,36,0.85)]',
  debuff: 'text-xs sm:text-sm font-extrabold text-amber-200 drop-shadow-[0_2px_8px_rgba(251,191,36,0.7)]',
};

const ARENA_STARS = [
  { left: '8%', top: '18%', size: 2, dur: '3.4s', delay: '0.2s' },
  { left: '21%', top: '76%', size: 1.5, dur: '4.1s', delay: '1.1s' },
  { left: '34%', top: '12%', size: 2.5, dur: '2.9s', delay: '0.6s' },
  { left: '52%', top: '84%', size: 2, dur: '3.7s', delay: '1.5s' },
  { left: '68%', top: '16%', size: 1.5, dur: '3.1s', delay: '0.4s' },
  { left: '83%', top: '72%', size: 2.5, dur: '4.4s', delay: '0.9s' },
  { left: '92%', top: '26%', size: 2, dur: '3.5s', delay: '1.8s' },
  { left: '14%', top: '48%', size: 1.5, dur: '3.9s', delay: '2.1s' },
];

function cardVfxPalette(def: CardDef): { color: string; trail: string } {
  switch (def.icon) {
    case 'flare':
    case 'supernova':
      return { color: '#FBBF24', trail: '#FB7185' };
    case 'flame':
      return { color: '#FB923C', trail: '#F97316' };
    case 'gravity':
    case 'eclipse':
      return { color: '#C084FC', trail: '#818CF8' };
    case 'beam':
    case 'prism':
      return { color: '#38BDF8', trail: '#818CF8' };
    case 'shield':
      return { color: '#38BDF8', trail: '#7DD3FC' };
    case 'energy':
      return { color: '#FDE68A', trail: '#FBBF24' };
    default:
      if (def.type === 'attack') return { color: '#FB7185', trail: '#F43F5E' };
      if (def.type === 'power') return { color: '#FBBF24', trail: '#F59E0B' };
      return { color: '#818CF8', trail: '#6366F1' };
  }
}

function cardHitCue(def: CardDef): Cue {
  switch (def.icon) {
    case 'gravity':
    case 'eclipse':
    case 'lens':
      return 'gravity_hit';
    case 'beam':
    case 'prism':
    case 'flare':
    case 'supernova':
      return 'beam_hit';
    default:
      return 'plasma_hit';
  }
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/** HP bar with delayed trailing damage ghost bar for tactile hit weight. */
function TrailingHealthBar({
  pct,
  fillClass,
  trackClass = 'bg-black/45',
}: {
  pct: number;
  fillClass: string;
  trackClass?: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  const [ghostPct, setGhostPct] = useState(clamped);

  useEffect(() => {
    if (clamped >= ghostPct) {
      setGhostPct(clamped);
      return;
    }
    const id = window.setTimeout(() => setGhostPct(clamped), 190);
    return () => window.clearTimeout(id);
  }, [clamped, ghostPct]);

  return (
    <div className={`relative h-2.5 flex-1 overflow-hidden rounded-full ${trackClass}`}>
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-gold-soft/70 transition-[width] duration-500 ease-out"
        style={{ width: `${ghostPct}%` }}
      />
      <div
        className={`relative h-full rounded-full transition-[width] duration-200 ease-out ${fillClass}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

/** `oneLine` keeps the pills on a single sideways-scrolling row on phones. */
function StatusPills({ statuses, oneLine = false }: { statuses: Statuses; oneLine?: boolean }) {
  const pills: Array<{ label: string; value: number; cls: string; title: string }> = [];
  if (statuses.strength !== 0) {
    pills.push({
      label: 'Radiance',
      value: statuses.strength,
      cls: 'bg-gold/15 text-gold-soft border-gold/30',
      title: 'Increases all Attack damage dealt',
    });
  }
  if (statuses.dexterity !== 0) {
    pills.push({
      label: 'Magnetics',
      value: statuses.dexterity,
      cls: 'bg-sky-400/15 text-sky-200 border-sky-400/30',
      title: 'Increases all Block gained from cards',
    });
  }
  if (statuses.orbitShield > 0) {
    pills.push({
      label: 'Belt',
      value: statuses.orbitShield,
      cls: 'bg-nebula/15 text-nebula-soft border-nebula/30',
      title: 'Gain this much Block at the end of every turn',
    });
  }
  if (statuses.accretion > 0) {
    pills.push({
      label: 'Accretion',
      value: statuses.accretion,
      cls: 'bg-fuchsia-400/15 text-fuchsia-200 border-fuchsia-400/30',
      title: 'Gain this much Radiance at the start of every turn',
    });
  }
  if (statuses.vulnerable > 0) {
    pills.push({
      label: 'Grav Well',
      value: statuses.vulnerable,
      cls: 'bg-coral/15 text-coral-soft border-coral/30',
      title: 'Takes 50% more Attack damage',
    });
  }
  if (statuses.weak > 0) {
    pills.push({
      label: 'Redshift',
      value: statuses.weak,
      cls: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
      title: 'Deals 25% less Attack damage',
    });
  }
  if (statuses.burn > 0) {
    pills.push({
      label: 'Burn',
      value: statuses.burn,
      cls: 'bg-orange-500/20 text-orange-200 border-orange-400/40',
      title: 'Takes this much damage (ignoring Block) each turn, then decays by 1',
    });
  }
  if (pills.length === 0) return null;
  return (
    <div
      className={`flex flex-wrap justify-center gap-1 ${
        oneLine ? 'no-scrollbar max-md:flex-nowrap max-md:justify-start max-md:overflow-x-auto' : ''
      }`}
    >
      {pills.map((p) => (
        <span
          key={`${p.label}-${p.value}`}
          title={p.title}
          className={`animate-pop inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${p.cls}`}
        >
          {p.label} {p.value > 0 && (p.label === 'Radiance' || p.label === 'Magnetics') ? `+${p.value}` : p.value}
        </span>
      ))}
    </div>
  );
}

function IntentBadge({ enemy, playerStatuses }: { enemy: EnemyInstance; playerStatuses: Statuses }) {
  const intent = enemy.intent;
  const breakdown = describeEnemyIntent(enemy, playerStatuses);
  const dmg = breakdown.perHitDamage;
  const hits = intent.hits ?? 1;
  const isAttack = Boolean(intent.damage) && !breakdown.diesToBurn;

  return (
    <div
      key={`${enemy.intentIndex}-${dmg}-${breakdown.diesToBurn ? 'burn' : 'live'}`}
      title={breakdown.tooltip}
      className={`animate-fade inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold shadow transition-transform ${
        breakdown.diesToBurn
          ? 'border-orange-400/50 bg-orange-500/15 text-orange-200'
          : isAttack
            ? 'border-coral/50 bg-coral/15 text-coral-soft'
            : intent.kind === 'defend'
              ? 'border-sky-400/50 bg-sky-400/15 text-sky-200'
              : 'border-nebula/50 bg-nebula/15 text-nebula-soft'
      }`}
    >
      {breakdown.diesToBurn ? (
        <Flame className="h-3.5 w-3.5 text-orange-400" />
      ) : isAttack ? (
        <Swords className="h-3.5 w-3.5 text-coral" />
      ) : intent.kind === 'defend' ? (
        <Shield className="h-3.5 w-3.5 text-sky-300" />
      ) : (
        <Sparkles className="h-3.5 w-3.5 text-nebula-soft" />
      )}
      {breakdown.diesToBurn ? (
        <span className="font-mono text-[11px]">Burn Lethal</span>
      ) : (
        <>
          <span>
            {isAttack && (
              <span className="font-mono">
                {dmg}
                {hits > 1 ? `×${hits}` : ''}
              </span>
            )}
            {intent.block ? <span className="ml-1 font-mono text-sky-200">+{intent.block}🛡</span> : null}
            {intent.gainStrength ? <span className="ml-1 font-mono text-gold-soft">+{intent.gainStrength}✦</span> : null}
            {intent.applyVulnerable || intent.applyWeak ? <span className="ml-1 text-amber-200">Debuff</span> : null}
          </span>
          <span className="hidden text-[10px] font-medium opacity-80 sm:inline">· {intent.label}</span>
        </>
      )}
    </div>
  );
}

interface Props {
  run: SpireRun;
  combat: CombatState;
  onSelectTarget: (enemyUid: string) => void;
  onPlayCard: (cardUid: string, targetUid?: string) => void;
  onEndTurn: () => void;
  onInspectPile: (title: string, cards: CardInstance[]) => void;
}

function previewCardOnEnemy(
  card: CardInstance,
  enemy: EnemyInstance,
  combat: CombatState,
  relicIds: string[],
): EnemyPreview {
  const def = CARDS[card.defId];
  const eff = card.upgraded ? def.upgraded : def.base;
  let damageText: string | null = null;
  let lethal = false;

  if (eff.damageEqualsBlock || eff.damage !== undefined) {
    const hits = eff.hits ?? 1;
    const blockNow =
      combat.block + (eff.block !== undefined ? computeCardBlock(eff.block, combat.statuses) : 0);
    const baseDmg = eff.damageEqualsBlock
      ? blockNow
      : (eff.damage ?? 0) + (eff.bonusIfBurn && enemy.statuses.burn > 0 ? eff.bonusIfBurn : 0);
    const perHit = computeCardDamage(baseDmg, combat.statuses, enemy.statuses);
    const total = perHit * hits;
    damageText = hits > 1 ? `−${perHit}×${hits}` : `−${perHit}`;
    lethal = total >= enemy.hp + enemy.block;
  }

  const tags: string[] = [];
  if (eff.applyVulnerable) tags.push(`+${eff.applyVulnerable} Grav Well`);
  if (eff.applyWeak) tags.push(`+${eff.applyWeak} Redshift`);
  if (eff.applyBurn) {
    const bonus = relicIds.includes('wien_thermometer') ? 2 : 0;
    tags.push(`+${eff.applyBurn + bonus} Burn`);
  }
  if (eff.doubleBurn && enemy.statuses.burn > 0) tags.push(`Burn ×2`);

  return { damageText, lethal, tags };
}

function previewSelfCastLabel(card: CardInstance, combat: CombatState): string {
  const def = CARDS[card.defId];
  const eff = card.upgraded ? def.upgraded : def.base;
  const parts: string[] = [];
  if (eff.block !== undefined) parts.push(`+${computeCardBlock(eff.block, combat.statuses)} Block`);
  if (eff.draw) parts.push(`Draw ${eff.draw}`);
  if (eff.energy) parts.push(`+${eff.energy} Energy`);
  if (eff.heal) parts.push(`+${eff.heal} Hull`);
  if (eff.gainStrength) parts.push(`+${eff.gainStrength} Radiance`);
  if (eff.gainDexterity) parts.push(`+${eff.gainDexterity} Magnetics`);
  if (eff.gainOrbitShield) parts.push(`+${eff.gainOrbitShield} Belt`);
  if (eff.gainAccretion) parts.push(`+${eff.gainAccretion} Accretion`);
  return parts.length > 0 ? `Release to cast · ${parts.join(' · ')}` : `Release to cast ${def.name}`;
}

export function CombatView({ run, combat, onSelectTarget, onPlayCard, onEndTurn, onInspectPile }: Props) {
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [confirmEndTurn, setConfirmEndTurn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [playingCardUid, setPlayingCardUid] = useState<string | null>(null);
  const [discardingHand, setDiscardingHand] = useState(false);
  const [enemyMotion, setEnemyMotion] = useState<Record<string, { state: EnemyMotion; seq: number }>>({});
  const [slashSeq, setSlashSeq] = useState<Record<string, number>>({});
  const [floats, setFloats] = useState<FloatText[]>([]);
  const [turnBanner, setTurnBanner] = useState<{ label: string; tone: 'player' | 'enemy'; seq: number } | null>(null);
  const [playerShakeSeq, setPlayerShakeSeq] = useState(0);
  const [playerDamageFlashSeq, setPlayerDamageFlashSeq] = useState(0);
  const [shieldRippleSeq, setShieldRippleSeq] = useState(0);
  const [powerWaveSeq, setPowerWaveSeq] = useState(0);
  const [arenaShakeSeq, setArenaShakeSeq] = useState(0);
  const [introBanner, setIntroBanner] = useState<{
    tier: 'boss' | 'elite';
    title: string;
    subtitle: string;
  } | null>(null);
  const [relicPulseSeq, setRelicPulseSeq] = useState<Record<string, number>>({});
  const [relicToasts, setRelicToasts] = useState<RelicProcToast[]>([]);
  const [reshufflePulseSeq, setReshufflePulseSeq] = useState(0);
  const [exhaustPulseSeq, setExhaustPulseSeq] = useState(0);
  const [finishingEnemies, setFinishingEnemies] = useState<EnemyInstance[] | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const vfxRef = useRef<CombatVfxHandle>(null);
  const enemyRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const playerBarRef = useRef<HTMLElement>(null);
  const handSectionRef = useRef<HTMLElement>(null);
  const blockBadgeRef = useRef<HTMLDivElement>(null);
  const energyOrbRef = useRef<HTMLDivElement>(null);
  const drawDesktopRef = useRef<HTMLButtonElement>(null);
  const discardDesktopRef = useRef<HTMLButtonElement>(null);
  const exhaustDesktopRef = useRef<HTMLButtonElement>(null);
  const drawMobileRef = useRef<HTMLButtonElement>(null);
  const discardMobileRef = useRef<HTMLButtonElement>(null);
  const exhaustMobileRef = useRef<HTMLButtonElement>(null);
  const timersRef = useRef<number[]>([]);
  const floatIdRef = useRef(0);
  const relicToastIdRef = useRef(0);
  const seenHandRef = useRef<Set<string>>(new Set());
  const prevTurnRef = useRef<number>(combat.turn);
  const turnComboRef = useRef<number>(0);
  const pendingDragRef = useRef<PendingDrag | null>(null);
  const suppressClickRef = useRef(false);
  const confirmEndTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(confirmEndTimerRef.current), []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
    };
  }, []);

  // Track newly arrived cards per turn so only freshly drawn cards play the draw cascade
  const newCardUids = useMemo(() => {
    const fresh = new Set<string>();
    for (const c of combat.hand) {
      if (!seenHandRef.current.has(`${combat.turn}:${c.uid}`)) fresh.add(c.uid);
    }
    return fresh;
  }, [combat.hand, combat.turn]);

  useEffect(() => {
    seenHandRef.current = new Set(combat.hand.map((c) => `${combat.turn}:${c.uid}`));
  }, [combat.hand, combat.turn]);

  const triggerRelic = useCallback(
    (relicId: string, effect: string, delayMs = 0) => {
      const rel = RELICS[relicId];
      if (!rel) return;
      const fire = () => {
        relicToastIdRef.current += 1;
        const id = relicToastIdRef.current;
        setRelicPulseSeq((prev) => ({ ...prev, [relicId]: (prev[relicId] ?? 0) + 1 }));
        setRelicToasts((prev) => [...prev.slice(-2), { id, relicId, name: rel.name, effect }]);
        play('gem', { gain: 0.72, pitch: 1.04 });
        schedule(() => {
          setRelicToasts((prev) => prev.filter((t) => t.id !== id));
        }, 1750);
      };
      if (delayMs > 0) schedule(fire, delayMs);
      else fire();
    },
    [schedule],
  );

  // Show dramatic non-blocking entrance banner for Cosmic Boss & Elite encounters on Turn 1
  // and flash Turn 1 opener relics (Spectrometer Prism, Magnetar Core, Kepler's Orrery, Binary Stabilizer)
  useEffect(() => {
    if (combat.turn !== 1) return;
    const isBossOrElite = combat.tier === 'boss' || combat.tier === 'elite';
    if ((combat.tier === 'boss' || combat.tier === 'elite') && !prefersReducedMotion()) {
      const lead = combat.enemies[0];
      if (lead) {
        setIntroBanner({
          tier: combat.tier,
          title: combat.enemies.length > 1 ? combat.enemies.map((e) => e.name).join(' & ') : lead.name,
          subtitle: lead.subtitle,
        });
        schedule(() => setIntroBanner(null), 1700);
      }
    }

    const openers: Array<{ id: string; effect: string }> = [];
    if (run.relicIds.includes('spectrometer_prism')) openers.push({ id: 'spectrometer_prism', effect: '+2 Radiance' });
    if (run.relicIds.includes('magnetar_core')) openers.push({ id: 'magnetar_core', effect: '+10 Block' });
    if (run.relicIds.includes('kepler_orrery')) openers.push({ id: 'kepler_orrery', effect: '+1 Energy' });
    if (run.relicIds.includes('binary_stabilizer')) openers.push({ id: 'binary_stabilizer', effect: '+2 Draw' });
    const baseDelay = isBossOrElite && !prefersReducedMotion() ? 1050 : 280;
    openers.forEach((op, idx) => {
      triggerRelic(op.id, op.effect, baseDelay + idx * 240);
    });
    // Intentionally run once on encounter mount (CombatView is keyed per encounter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show turn banner and reset combo pitch escalation when turn increments
  useEffect(() => {
    if (combat.turn !== prevTurnRef.current) {
      prevTurnRef.current = combat.turn;
      turnComboRef.current = 0;
      setTurnBanner((prev) => ({ label: `Turn ${combat.turn}`, tone: 'player', seq: (prev?.seq ?? 0) + 1 }));
    }
  }, [combat.turn]);

  const relativeCenter = useCallback((el: Element | null | undefined): Point | null => {
    const root = rootRef.current;
    if (!root || !el) return null;
    const r = root.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (b.width === 0 && b.height === 0) return null;
    return {
      x: b.left - r.left + b.width / 2,
      y: b.top - r.top + b.height / 2,
    };
  }, []);

  const pileCenter = useCallback(
    (kind: 'draw' | 'discard' | 'exhaust'): Point | null => {
      if (kind === 'draw') {
        return relativeCenter(drawDesktopRef.current) ?? relativeCenter(drawMobileRef.current);
      }
      if (kind === 'discard') {
        return relativeCenter(discardDesktopRef.current) ?? relativeCenter(discardMobileRef.current);
      }
      return (
        relativeCenter(exhaustDesktopRef.current) ??
        relativeCenter(exhaustMobileRef.current) ??
        relativeCenter(discardDesktopRef.current) ??
        relativeCenter(discardMobileRef.current)
      );
    },
    [relativeCenter],
  );

  const spawnFloat = useCallback(
    (anchor: string, text: string, tone: FloatTone, delayMs = 0, offsetY = 0) => {
      const add = () => {
        floatIdRef.current += 1;
        const id = floatIdRef.current;
        const driftX = Math.round((Math.random() - 0.5) * 34);
        setFloats((prev) => [...prev, { id, anchor, text, tone, driftX, offsetY }]);
        schedule(() => {
          setFloats((prev) => prev.filter((f) => f.id !== id));
        }, 960);
      };
      if (delayMs > 0) schedule(add, delayMs);
      else add();
    },
    [schedule],
  );

  const triggerEnemyMotion = useCallback(
    (uid: string, state: EnemyMotion, resetAfterMs?: number) => {
      setEnemyMotion((prev) => ({
        ...prev,
        [uid]: { state, seq: (prev[uid]?.seq ?? 0) + 1 },
      }));
      if (resetAfterMs) {
        schedule(() => {
          setEnemyMotion((prev) =>
            prev[uid]?.state === state ? { ...prev, [uid]: { state: 'idle', seq: prev[uid].seq } } : prev,
          );
        }, resetAfterMs);
      }
    },
    [schedule],
  );

  const displayedEnemies = finishingEnemies ?? combat.enemies;
  const selectedEnemy =
    displayedEnemies.find((e) => e.uid === combat.selectedTargetUid && e.hp > 0) ??
    displayedEnemies.find((e) => e.hp > 0);

  const hasPlayableCard = hasUnspentPlayableCard(combat);
  const incoming = useMemo(() => computeIncomingSummary(combat, run.relicIds), [combat, run.relicIds]);
  const livingEnemyBreakdowns = useMemo(
    () =>
      displayedEnemies
        .filter((e) => e.hp > 0)
        .map((e) => describeEnemyIntent(e, combat.statuses)),
    [displayedEnemies, combat.statuses],
  );
  const hpPct = Math.round((run.hp / run.maxHp) * 100);

  // Clear pending End Turn confirmation whenever turn changes or no playable cards remain
  useEffect(() => {
    setConfirmEndTurn(false);
    window.clearTimeout(confirmEndTimerRef.current);
  }, [combat.turn, hasPlayableCard]);

  const handlePlayCard = useCallback((cardUid: string, explicitTargetUid?: string, customOrigin?: Point) => {
    if (busy) return;
    setConfirmEndTurn(false);
    window.clearTimeout(confirmEndTimerRef.current);
    const card = combat.hand.find((c) => c.uid === cardUid);
    if (!card) return;
    const def = CARDS[card.defId];
    const cost = cardCost(def, card.upgraded);
    if (combat.energy < cost) return;

    const next = computePlayCard(run, cardUid, explicitTargetUid);
    if (next === run) return;

    const eff = card.upgraded ? def.upgraded : def.base;
    const comboStep = turnComboRef.current;
    turnComboRef.current += 1;

    if (prefersReducedMotion()) {
      if (def.type === 'attack') play(cardHitCue(def), { combo: comboStep });
      else if (def.type === 'power') play('power_activate');
      else if (eff.block !== undefined) play('shield_up', { combo: Math.min(comboStep, 3) });
      else if (eff.energy) play('gem', { combo: comboStep });
      else if (eff.applyBurn || eff.doubleBurn) play('burn_tick');
      else play('debuff_cast');
      onPlayCard(cardUid, explicitTargetUid);
      return;
    }

    const palette = cardVfxPalette(def);
    const livingBefore = combat.enemies.filter((e) => e.hp > 0);
    const requestedUid = explicitTargetUid ?? combat.selectedTargetUid;
    const targetUid =
      def.target === 'enemy'
        ? livingBefore.some((e) => e.uid === requestedUid)
          ? requestedUid!
          : livingBefore[0]?.uid
        : null;
    const targetsBefore =
      def.target === 'all_enemies'
        ? livingBefore
        : def.target === 'enemy'
          ? livingBefore.filter((e) => e.uid === targetUid)
          : [];

    const winsCombat = next.phase === 'reward' || next.phase === 'victory';
    const cardOrigin =
      customOrigin ??
      relativeCenter(cardRefs.current[cardUid]) ??
      relativeCenter(playerBarRef.current) ?? { x: 240, y: 420 };
    const playerCenter = relativeCenter(playerBarRef.current) ?? { x: 240, y: 310 };
    const blockCenter = relativeCenter(blockBadgeRef.current) ?? playerCenter;
    const energyCenter = relativeCenter(energyOrbRef.current) ?? playerCenter;

    setBusy(true);
    setPlayingCardUid(cardUid);

    // Fire card projectiles / visual effects right as card launches
    if (def.type === 'attack' && targetsBefore.length > 0) {
      play('whoosh');
      const hits = eff.hits ?? 1;
      targetsBefore.forEach((tgt, tIdx) => {
        const tgtPt = relativeCenter(enemyRefs.current[tgt.uid]);
        if (!tgtPt) return;
        for (let h = 0; h < hits; h++) {
          schedule(() => {
            vfxRef.current?.launchBolt(cardOrigin, tgtPt, {
              color: palette.color,
              trail: palette.trail,
              duration: 0.16,
              impactParticles: winsCombat ? 32 : 18,
            });
          }, h * 85 + tIdx * 35);
        }
      });
    } else if (def.type === 'power') {
      play('power_activate');
      vfxRef.current?.powerSurge(playerCenter, palette.color);
      setPowerWaveSeq((s) => s + 1);
    } else if (eff.block !== undefined) {
      play('shield_up');
      vfxRef.current?.shieldDome(blockCenter);
      setShieldRippleSeq((s) => s + 1);
    } else if (eff.energy) {
      play('gem');
      vfxRef.current?.burst(energyCenter, { color: '#FBBF24', count: 16, radius: 34 });
    } else if (targetsBefore.length > 0) {
      play('whoosh');
      // Debuff skill targeting enemy/all_enemies
      targetsBefore.forEach((tgt, tIdx) => {
        const tgtPt = relativeCenter(enemyRefs.current[tgt.uid]);
        if (!tgtPt) return;
        schedule(() => {
          vfxRef.current?.launchBolt(cardOrigin, tgtPt, {
            color: palette.color,
            trail: palette.trail,
            duration: 0.18,
            impactParticles: 16,
          });
        }, tIdx * 40);
      });
    } else {
      play('card_draw');
    }

    // Impact beat at 140ms
    schedule(() => {
      // Player stat popups
      if (eff.block !== undefined) {
        const gainedBlock = computeCardBlock(eff.block, combat.statuses);
        if (gainedBlock > 0) spawnFloat('player', `+${gainedBlock} Block`, 'block', 0, -6);
      }
      if (eff.heal && next.hp > run.hp) {
        play('gem');
        spawnFloat('player', `+${next.hp - run.hp} Hull`, 'heal', 40, -16);
      }
      if (eff.energy) {
        spawnFloat('player', `+${eff.energy} Energy`, 'buff', 30, -18);
      }
      if (eff.draw) {
        schedule(() => play('card_draw'), 60);
      }
      if (eff.gainStrength) spawnFloat('player', `+${eff.gainStrength} Radiance`, 'buff', 20, -22);
      if (eff.gainDexterity) spawnFloat('player', `+${eff.gainDexterity} Magnetics`, 'block', 50, -26);
      if (eff.gainOrbitShield) spawnFloat('player', `+${eff.gainOrbitShield} Belt`, 'buff', 40, -24);
      if (eff.gainAccretion) spawnFloat('player', `+${eff.gainAccretion} Accretion`, 'buff', 40, -24);

      // Enemy hit feedback, synced audio & floating numbers
      const hits = eff.hits ?? 1;
      const isDamageCard = eff.damageEqualsBlock || eff.damage !== undefined;
      if (isDamageCard && targetsBefore.length > 0) {
        const cue = cardHitCue(def);
        for (let h = 0; h < hits; h++) {
          schedule(() => play(cue, { combo: comboStep + h }), h * 85);
        }
      } else if (targetsBefore.length > 0) {
        if (eff.applyBurn || eff.doubleBurn) play('burn_tick');
        else if (eff.applyVulnerable || eff.applyWeak) play('debuff_cast');
      }

      let anyCollapsed = false;
      let enemiesKilledCount = 0;
      let heavyHitTriggered = false;
      for (const prevEnemy of targetsBefore) {
        const nextEnemy = next.combat?.enemies.find((e) => e.uid === prevEnemy.uid);
        const died = winsCombat || (nextEnemy ? nextEnemy.hp <= 0 : false);
        if (died) {
          anyCollapsed = true;
          enemiesKilledCount += 1;
        }
        const enemyPt = relativeCenter(enemyRefs.current[prevEnemy.uid]);

        if (isDamageCard) {
          const blockNow =
            combat.block + (eff.block !== undefined ? computeCardBlock(eff.block, combat.statuses) : 0);
          const baseDmg = eff.damageEqualsBlock
            ? blockNow
            : (eff.damage ?? 0) + (eff.bonusIfBurn && prevEnemy.statuses.burn > 0 ? eff.bonusIfBurn : 0);
          const perHit = computeCardDamage(baseDmg, combat.statuses, prevEnemy.statuses);
          const isHeavy = perHit * hits >= 14 || (died && prevEnemy.tier !== 'normal');
          if (isHeavy) heavyHitTriggered = true;

          for (let h = 0; h < hits; h++) {
            schedule(() => {
              setSlashSeq((prev) => ({ ...prev, [prevEnemy.uid]: (prev[prevEnemy.uid] ?? 0) + 1 }));
              triggerEnemyMotion(prevEnemy.uid, died && h === hits - 1 ? 'collapse' : 'hit', died ? undefined : 420);
              spawnFloat(prevEnemy.uid, `-${perHit}`, 'damage', 0, h * -10);
              if (died && h === hits - 1 && enemyPt) {
                if (prevEnemy.tier === 'boss' || prevEnemy.tier === 'elite') {
                  vfxRef.current?.supernova(enemyPt, prevEnemy.tier === 'boss' ? '#FBBF24' : '#FB923C');
                } else {
                  vfxRef.current?.burst(enemyPt, { color: '#FBBF24', count: 34, radius: 68, ring: true });
                }
              }
            }, h * 85);
          }
        }

        // Enemy debuffs applied
        if (!died) {
          let debuffOffset = 14;
          if (eff.applyVulnerable) {
            spawnFloat(prevEnemy.uid, `+${eff.applyVulnerable} Grav Well`, 'debuff', 90, debuffOffset);
            debuffOffset += 16;
          }
          if (eff.applyWeak) {
            spawnFloat(prevEnemy.uid, `+${eff.applyWeak} Redshift`, 'debuff', 110, debuffOffset);
            debuffOffset += 16;
          }
          if (eff.applyBurn) {
            const burnTotal = eff.applyBurn + (run.relicIds.includes('wien_thermometer') ? 2 : 0);
            spawnFloat(prevEnemy.uid, `+${burnTotal} Burn`, 'burn', 90, debuffOffset);
            if (isDamageCard) schedule(() => play('burn_tick'), 90);
            if (enemyPt) vfxRef.current?.burst(enemyPt, { color: '#FB923C', count: 14, radius: 38, ring: false });
          }
          if (eff.doubleBurn && prevEnemy.statuses.burn > 0) {
            spawnFloat(prevEnemy.uid, `Burn ×2!`, 'burn', 90, debuffOffset);
            if (enemyPt) vfxRef.current?.burst(enemyPt, { color: '#FB923C', count: 22, radius: 52, ring: true });
          }
        }
      }

      if (heavyHitTriggered) {
        setArenaShakeSeq((s) => s + 1);
      }

      // Relic trigger callouts during card resolution
      if (def.type === 'attack' && run.relicIds.includes('nebula_capacitor') && (combat.attacksPlayedThisCombat + 1) % 3 === 0) {
        triggerRelic('nebula_capacitor', '+1 Energy', 40);
        spawnFloat('player', '+1 Energy', 'buff', 50, -24);
        vfxRef.current?.burst(energyCenter, { color: '#FBBF24', count: 18, radius: 38 });
      }
      if (eff.applyBurn && targetsBefore.length > 0 && run.relicIds.includes('wien_thermometer')) {
        triggerRelic('wien_thermometer', '+2 Bonus Burn', 75);
      }
      if (enemiesKilledCount > 0 && run.relicIds.includes('horizon_lens')) {
        triggerRelic('horizon_lens', `+${6 * enemiesKilledCount} Block · Draw ${enemiesKilledCount}`, 110);
        setShieldRippleSeq((s) => s + 1);
        vfxRef.current?.shieldDome(blockCenter);
      }
      if (winsCombat && run.relicIds.includes('solar_sail') && run.hp < run.maxHp) {
        triggerRelic('solar_sail', `+${Math.min(6, run.maxHp - run.hp)} Hull`, 140);
      }

      // Exhaust dissolve trail, normal discard zip, and mid-turn deck reshuffle stream
      const isExhausted = Boolean(def.exhaust || def.type === 'power');
      const discardPt = pileCenter('discard');
      const drawPt = pileCenter('draw');
      const exhaustPt = pileCenter('exhaust');

      if (isExhausted && exhaustPt) {
        const exhaustColor = def.type === 'power' ? '#FBBF24' : '#C084FC';
        vfxRef.current?.exhaustTrail(cardOrigin, exhaustPt, exhaustColor);
        setExhaustPulseSeq((s) => s + 1);
        if (def.exhaust) {
          play('card_purge', { gain: 0.75 });
          spawnFloat('player', 'Exhausted', 'debuff', 65, -28);
        }
      } else if (discardPt && !winsCombat) {
        vfxRef.current?.cardZip(cardOrigin, discardPt, palette.color);
      }

      const hadDiscardToShuffle = combat.discardPile.length + (isExhausted ? 0 : 1) > 0;
      const didReshuffle = Boolean(next.combat && hadDiscardToShuffle && next.combat.discardPile.length === 0);
      if (didReshuffle && discardPt && drawPt) {
        schedule(() => {
          vfxRef.current?.deckReshuffle(discardPt, drawPt, Math.min(7, Math.max(4, combat.discardPile.length + 1)));
          setReshufflePulseSeq((s) => s + 1);
          play('card_shuffle');
          spawnFloat('player', 'Deck Reshuffled', 'buff', 30, -32);
        }, 90);
      }

      if (anyCollapsed) {
        schedule(() => play('enemy_collapse'), (hits - 1) * 85 + 20);
      }

      if (winsCombat) {
        // Hold briefly so the player enjoys the final blow & enemy collapse before Reward/Victory opens
        haptic(combat.tier === 'boss' ? 65 : 45);
        setFinishingEnemies(
          combat.enemies.map((e) => (targetsBefore.some((t) => t.uid === e.uid) ? { ...e, hp: 0, block: 0 } : e)),
        );
        setPlayingCardUid(null);
        schedule(() => {
          setFinishingEnemies(null);
          setBusy(false);
          onPlayCard(cardUid, explicitTargetUid);
        }, combat.tier === 'boss' ? 660 : 540);
      } else {
        setPlayingCardUid(null);
        setBusy(false);
        onPlayCard(cardUid, explicitTargetUid);
      }
    }, 140);
  }, [busy, combat, onPlayCard, pileCenter, relativeCenter, run, schedule, spawnFloat, triggerEnemyMotion, triggerRelic]);

  const hitTestEnemy = useCallback(
    (clientX: number, clientY: number): string | null => {
      const pad = 18;
      let bestUid: string | null = null;
      let bestDist = Infinity;
      for (const enemy of combat.enemies) {
        if (enemy.hp <= 0) continue;
        const el = enemyRefs.current[enemy.uid];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (
          clientX >= rect.left - pad &&
          clientX <= rect.right + pad &&
          clientY >= rect.top - pad &&
          clientY <= rect.bottom + pad
        ) {
          const d = Math.hypot(clientX - (rect.left + rect.width / 2), clientY - (rect.top + rect.height / 2));
          if (d < bestDist) {
            bestDist = d;
            bestUid = enemy.uid;
          }
        }
      }
      return bestUid;
    },
    [combat.enemies],
  );

  const cardTopOrigin = useCallback((cardUid: string): Point => {
    const root = rootRef.current;
    const el = cardRefs.current[cardUid];
    if (!root || !el) return { x: 240, y: 420 };
    const r = root.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    return {
      x: b.left - r.left + b.width / 2,
      y: b.top - r.top + 14,
  };
  }, []);

  const cancelDrag = useCallback(() => {
    if (pendingDragRef.current?.active) play('card_cancel');
    pendingDragRef.current = null;
    setDrag(null);
  }, []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const p = pendingDragRef.current;
      if (!p) return;

      const dx = e.clientX - p.startClientX;
      const dy = e.clientY - p.startClientY;

      if (!p.active) {
        if (p.pointerType === 'touch') {
          // Preserve horizontal scrolling in the hand on touch devices
          if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy)) {
            pendingDragRef.current = null;
            return;
          }
          if (!(dy < -12 && Math.abs(dy) > Math.abs(dx) * 1.15)) return;
        } else if (Math.hypot(dx, dy) < 9) {
          return;
        }
        p.active = true;
        suppressClickRef.current = true;
        play('card_pickup');
      }

      if (e.cancelable) e.preventDefault();
      const root = rootRef.current;
      if (!root) return;
      const r = root.getBoundingClientRect();
      const pointer: Point = { x: e.clientX - r.left, y: e.clientY - r.top };
      const hoveredEnemyUid = p.def.target === 'enemy' ? hitTestEnemy(e.clientX, e.clientY) : null;

      if (hoveredEnemyUid && hoveredEnemyUid !== p.lastHoveredEnemyUid) {
        play('card_lock');
      }
      p.lastHoveredEnemyUid = hoveredEnemyUid;

      const handRect = handSectionRef.current?.getBoundingClientRect();
      const inPlayZone = handRect ? e.clientY < handRect.top + 20 : dy < -72;

      setDrag({
        cardUid: p.cardUid,
        card: p.card,
        def: p.def,
        origin: cardTopOrigin(p.cardUid),
        pointer,
        deltaX: dx,
        deltaY: dy,
        hoveredEnemyUid,
        inPlayZone,
      });
    };

    const onPointerUp = (e: PointerEvent) => {
      const p = pendingDragRef.current;
      if (!p) return;
      pendingDragRef.current = null;

      if (p.active) {
        const root = rootRef.current;
        const r = root?.getBoundingClientRect();
        const dropPt = r ? { x: e.clientX - r.left, y: e.clientY - r.top } : undefined;
        const handRect = handSectionRef.current?.getBoundingClientRect();
        const inPlayZone = handRect ? e.clientY < handRect.top + 20 : e.clientY - p.startClientY < -72;

        let played = false;
        if (p.def.target === 'enemy') {
          const targetUid = hitTestEnemy(e.clientX, e.clientY);
          if (targetUid) {
            played = true;
            handlePlayCard(p.cardUid, targetUid, cardTopOrigin(p.cardUid));
          }
        } else if (inPlayZone) {
          played = true;
          handlePlayCard(p.cardUid, undefined, dropPt);
        }
        if (!played) play('card_cancel');

        setDrag(null);
        schedule(() => {
          suppressClickRef.current = false;
        }, 60);
      } else {
        setDrag(null);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pendingDragRef.current) {
        cancelDrag();
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (pendingDragRef.current?.active) {
        e.preventDefault();
        cancelDrag();
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', cancelDrag);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('contextmenu', onContextMenu);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', cancelDrag);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('contextmenu', onContextMenu);
    };
  }, [cancelDrag, cardTopOrigin, handlePlayCard, hitTestEnemy, schedule]);

  const startCardPointerDown = (card: CardInstance, canPlay: boolean) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!canPlay || busy) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pendingDragRef.current = {
      cardUid: card.uid,
      card,
      def: CARDS[card.defId],
      startClientX: e.clientX,
      startClientY: e.clientY,
      pointerType: e.pointerType,
      active: false,
      lastHoveredEnemyUid: null,
    };
  };

  // Compute snapped target point for curved aiming arc
  const arcTargetPoint = useMemo(() => {
    if (!drag || drag.def.target !== 'enemy') return null;
    if (drag.hoveredEnemyUid) {
      const snapped = relativeCenter(enemyRefs.current[drag.hoveredEnemyUid]);
      if (snapped) return snapped;
    }
    return drag.pointer;
  }, [drag, relativeCenter]);

  const hoveredEnemy = useMemo(
    () => (drag?.hoveredEnemyUid ? displayedEnemies.find((e) => e.uid === drag.hoveredEnemyUid && e.hp > 0) : undefined),
    [drag?.hoveredEnemyUid, displayedEnemies],
  );

  const handleEndTurn = useCallback(() => {
    if (busy) return;
    setConfirmEndTurn(false);
    window.clearTimeout(confirmEndTimerRef.current);
    const next = computeEndTurn(run);
    if (next === run) return;

    const livingEnemies = combat.enemies.filter((e) => e.hp > 0);
    const playerHitTotal =
      next.phase === 'defeat'
        ? Math.max(run.hp, next.combat?.lastPlayerHit ?? 0)
        : (next.combat?.lastPlayerHit ?? 0);
    const anyEnemyAttacked = livingEnemies.some((e) => e.statuses.burn < e.hp && Boolean(e.intent.damage));

    if (prefersReducedMotion()) {
      if (playerHitTotal > 0) {
        play('hull_hit');
        haptic(35);
      } else if (anyEnemyAttacked) {
        play('shield_block');
      } else {
        play('turn_banner');
      }
      onEndTurn();
      return;
    }

    setBusy(true);
    setDiscardingHand(true);
    setTurnBanner((prev) => ({ label: 'Enemy Turn', tone: 'enemy', seq: (prev?.seq ?? 0) + 1 }));
    play('card_draw');

    const playerCenter = relativeCenter(playerBarRef.current) ?? { x: 240, y: 310 };
    const blockCenter = relativeCenter(blockBadgeRef.current) ?? playerCenter;

    if (combat.statuses.orbitShield > 0) {
      play('shield_up');
      vfxRef.current?.shieldDome(blockCenter);
      setShieldRippleSeq((s) => s + 1);
      spawnFloat('player', `+${combat.statuses.orbitShield} Belt`, 'block', 60, -8);
    }

    // Enemy actions beat at 210ms
    schedule(() => {
      livingEnemies.forEach((enemy, idx) => {
        const enemyPt = relativeCenter(enemyRefs.current[enemy.uid]);
        const stagger = idx * 110;
        const burnDmg = enemy.statuses.burn;
        const diesToBurn = burnDmg >= enemy.hp;

        if (burnDmg > 0) {
          schedule(() => {
            play(diesToBurn ? 'enemy_collapse' : 'burn_tick');
            triggerEnemyMotion(enemy.uid, diesToBurn ? 'collapse' : 'hit', diesToBurn ? undefined : 380);
            spawnFloat(enemy.uid, `-${burnDmg} Burn`, 'burn', 0, -4);
            if (diesToBurn && run.relicIds.includes('horizon_lens')) {
              triggerRelic('horizon_lens', '+6 Block', 60);
              setShieldRippleSeq((s) => s + 1);
            }
            if (enemyPt) {
              vfxRef.current?.burst(enemyPt, {
                color: '#FB923C',
                count: diesToBurn ? 30 : 16,
                radius: diesToBurn ? 62 : 40,
                ring: true,
              });
            }
          }, stagger);
        }

        if (diesToBurn) return;

        const actionDelay = stagger + (burnDmg > 0 ? 110 : 0);
        schedule(() => {
          const intent = enemy.intent;
          if (intent.damage) {
            play('whoosh');
            triggerEnemyMotion(enemy.uid, 'lunge', 440);
            if (enemyPt) {
              vfxRef.current?.enemyStrike(enemyPt, playerCenter, playerHitTotal === 0, enemy.tier !== 'normal');
            }
          } else {
            play(intent.block ? 'shield_up' : 'debuff_cast');
            triggerEnemyMotion(enemy.uid, 'buff', 480);
            if (intent.block) spawnFloat(enemy.uid, `+${intent.block} Block`, 'block', 40, -6);
            if (intent.gainStrength) spawnFloat(enemy.uid, `+${intent.gainStrength} Radiance`, 'buff', 40, -14);
          }
        }, actionDelay);
      });
    }, 210);

    // Player impact feedback at 430ms
    schedule(() => {
      if (playerHitTotal > 0) {
        play('hull_hit');
        haptic(combat.tier === 'boss' ? 58 : 40);
        setPlayerShakeSeq((s) => s + 1);
        setPlayerDamageFlashSeq((s) => s + 1);
        if (combat.tier === 'boss' || combat.tier === 'elite' || playerHitTotal >= 12) {
          setArenaShakeSeq((s) => s + 1);
        }
        spawnFloat('player', `-${playerHitTotal} Hull`, 'damage', 0, -10);
        vfxRef.current?.burst(playerCenter, { color: '#FB7185', count: combat.tier === 'boss' ? 32 : 24, radius: 56, ring: true });
      } else if (anyEnemyAttacked) {
        play('shield_block');
        haptic(18);
        setShieldRippleSeq((s) => s + 1);
        vfxRef.current?.shieldDome(blockCenter);
        spawnFloat('player', 'Blocked!', 'blocked', 0, -10);
      }
    }, 430);

    // Commit turn resolution at 680ms
    schedule(() => {
      setDiscardingHand(false);
      setBusy(false);
      if (next.phase === 'combat') {
        play('turn_banner');
        schedule(() => play('card_shuffle'), 55);
        const hadDiscardToShuffle = combat.discardPile.length + combat.hand.length > 0;
        const didReshuffle = Boolean(next.combat && hadDiscardToShuffle && next.combat.discardPile.length === 0);
        if (didReshuffle) {
          const discardPt = pileCenter('discard');
          const drawPt = pileCenter('draw');
          if (discardPt && drawPt) {
            vfxRef.current?.deckReshuffle(discardPt, drawPt, Math.min(8, Math.max(4, combat.discardPile.length + combat.hand.length)));
          }
          setReshufflePulseSeq((s) => s + 1);
          spawnFloat('player', 'Deck Reshuffled', 'buff', 40, -24);
        }
        if (next.combat?.turn === 3 && run.relicIds.includes('helium_flash')) {
          triggerRelic('helium_flash', '+2 Radiance · Draw 2', 110);
          setPowerWaveSeq((s) => s + 1);
          vfxRef.current?.powerSurge(playerCenter, '#FB923C');
        }
      } else if ((next.phase === 'reward' || next.phase === 'victory') && run.relicIds.includes('solar_sail') && run.hp < run.maxHp) {
        triggerRelic('solar_sail', `+${Math.min(6, run.maxHp - run.hp)} Hull`);
      }
      onEndTurn();
    }, 680);
  }, [busy, combat, onEndTurn, pileCenter, relativeCenter, run, schedule, spawnFloat, triggerEnemyMotion, triggerRelic]);

  /** Unspent-energy safeguard: ask for a quick second tap/press when playable cards remain. */
  const requestEndTurn = useCallback(() => {
    if (busy) return;
    if (hasPlayableCard && !confirmEndTurn) {
      play('tap');
      setConfirmEndTurn(true);
      window.clearTimeout(confirmEndTimerRef.current);
      confirmEndTimerRef.current = window.setTimeout(() => setConfirmEndTurn(false), 2600);
      return;
    }
    handleEndTurn();
  }, [busy, confirmEndTurn, handleEndTurn, hasPlayableCard]);

  // Desktop keyboard shortcuts: 1-9/0 play card, Tab cycles target, E ends turn, L log, D draw, X discard, ? keywords
  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (glossaryOpen || logOpen || busy || drag) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        const card = combat.hand[idx];
        if (card) {
          const def = CARDS[card.defId];
          if (combat.energy >= cardCost(def, card.upgraded)) {
            e.preventDefault();
            handlePlayCard(card.uid);
          }
        }
        return;
      }
      if (e.key === '0') {
        const card = combat.hand[9];
        if (card) {
          const def = CARDS[card.defId];
          if (combat.energy >= cardCost(def, card.upgraded)) {
            e.preventDefault();
            handlePlayCard(card.uid);
          }
        }
        return;
      }
      if (e.key === 'Tab') {
        const livingCount = combat.enemies.filter((en) => en.hp > 0).length;
        if (livingCount > 1) {
          const nextUid = nextLivingEnemyUid(combat.enemies, selectedEnemy?.uid ?? null);
          if (nextUid) {
            e.preventDefault();
            play('tap');
            onSelectTarget(nextUid);
          }
        }
        return;
      }
      const lower = e.key.toLowerCase();
      if (lower === 'e') {
        e.preventDefault();
        requestEndTurn();
      } else if (lower === 'l') {
        e.preventDefault();
        play('tap');
        setLogOpen(true);
      } else if (lower === 'd') {
        e.preventDefault();
        onInspectPile('Draw Pile', combat.drawPile);
      } else if (lower === 'x') {
        e.preventDefault();
        onInspectPile('Discard Pile', combat.discardPile);
      } else if (e.key === '?') {
        e.preventDefault();
        play('tap');
        setGlossaryOpen(true);
      }
    };

    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [
    busy,
    combat.discardPile,
    combat.drawPile,
    combat.enemies,
    combat.energy,
    combat.hand,
    drag,
    glossaryOpen,
    handlePlayCard,
    logOpen,
    onInspectPile,
    onSelectTarget,
    requestEndTurn,
    selectedEnemy?.uid,
  ]);

  return (
    <div ref={rootRef} className="relative space-y-4 max-md:space-y-2">
      {/* 60fps Combat VFX Canvas Overlay */}
      <CombatVfxCanvas ref={vfxRef} />

      {/* Curved Aiming Arc when dragging single-target cards */}
      {drag && drag.def.target === 'enemy' && arcTargetPoint && (
        <TargetingArc
          from={drag.origin}
          to={arcTargetPoint}
          locked={Boolean(drag.hoveredEnemyUid)}
          tone={drag.def.type}
        />
      )}

      {/* Floating Drag Ghost for AoE / Self cards (never clipped by mobile hand scroll) */}
      {drag && drag.def.target !== 'enemy' && (
        <div
          aria-hidden
          className="pointer-events-none absolute z-50"
          style={{
            left: `${drag.pointer.x}px`,
            top: `${drag.pointer.y}px`,
            transform: `translate(-50%, -55%) rotate(${Math.max(-12, Math.min(12, drag.deltaX * 0.04)).toFixed(1)}deg) scale(${drag.inPlayZone ? 1.08 : 1.03})`,
          }}
        >
          <SpireCard
            card={drag.card}
            playable
            selected={drag.inPlayZone}
            playerStatuses={combat.statuses}
            playerBlock={combat.block}
          />
        </div>
      )}

      {/* ---------- Enemy Arena ---------- */}
      <section
        aria-label="Enemies"
        className={`relative overflow-hidden rounded-3xl border bg-gradient-to-b p-4 max-md:rounded-2xl max-md:p-2 ${
          combat.tier === 'boss'
            ? 'border-gold/50 from-[#1C0F24] via-[#120D22] to-card shadow-[0_0_40px_rgba(251,191,36,0.12)]'
            : combat.tier === 'elite'
              ? 'border-orange-400/40 from-[#1B1228] via-[#101024] to-card shadow-[0_0_32px_rgba(251,146,60,0.1)]'
              : 'border-card-line from-[#0E1326] via-[#0B0F1E] to-card'
        } ${
          arenaShakeSeq > 0 ? (arenaShakeSeq % 2 === 0 ? 'spire-arena-shake' : 'spire-arena-shake-alt') : ''
        }`}
      >
        {/* Boss / Elite ambient pulsing nebula aura */}
        {combat.tier !== 'normal' && (
          <div
            aria-hidden
            className="spire-boss-aura pointer-events-none absolute inset-0"
            style={{
              background:
                combat.tier === 'boss'
                  ? 'radial-gradient(ellipse 68% 60% at 50% 42%, rgba(251,191,36,0.16), rgba(251,113,133,0.1) 45%, transparent 75%)'
                  : 'radial-gradient(ellipse 65% 58% at 50% 42%, rgba(251,146,60,0.14), rgba(129,140,248,0.09) 48%, transparent 76%)',
            }}
          />
        )}

        {/* Ambient twinkling starfield */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {ARENA_STARS.map((st, i) => (
            <span
              key={i}
              className={`spire-twinkle absolute rounded-full ${
                combat.tier === 'boss' ? 'bg-gold-soft/85' : combat.tier === 'elite' ? 'bg-orange-200/80' : 'bg-white/80'
              }`}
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

        {/* Dramatic non-blocking Boss / Elite entrance ribbon */}
        {introBanner && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-1/2 z-40 flex -translate-y-1/2 justify-center px-3"
          >
            <div
              className={`spire-boss-intro flex flex-col items-center rounded-2xl border px-6 py-3 text-center backdrop-blur-md ${
                introBanner.tier === 'boss'
                  ? 'border-gold/75 bg-ink-900/90 shadow-[0_0_48px_rgba(251,191,36,0.42)]'
                  : 'border-orange-400/70 bg-ink-900/90 shadow-[0_0_38px_rgba(251,146,60,0.36)]'
              }`}
            >
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-black uppercase tracking-[0.26em] ${
                  introBanner.tier === 'boss' ? 'text-gold' : 'text-orange-300'
                }`}
              >
                {introBanner.tier === 'boss' ? <Crown className="h-3.5 w-3.5" /> : <Flame className="h-3.5 w-3.5" />}
                {introBanner.tier === 'boss' ? 'Cosmic Boss' : 'Elite Anomaly'}
              </span>
              <p className="mt-0.5 font-display text-xl font-bold text-white sm:text-2xl">{introBanner.title}</p>
              <p className="text-xs text-slate-300">{introBanner.subtitle}</p>
            </div>
          </div>
        )}

        {/* Floating Relic trigger callouts */}
        <RelicProcCallouts toasts={relicToasts} />

        {/* Turn transition banner */}
        {turnBanner && (
          <div
            key={turnBanner.seq}
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-1/2 z-30 flex -translate-y-1/2 justify-center"
          >
            <div
              className={`spire-turn-banner rounded-full border px-6 py-1.5 font-display text-sm font-bold uppercase tracking-[0.22em] backdrop-blur-md ${
                turnBanner.tone === 'enemy'
                  ? 'border-coral/50 bg-coral/20 text-coral-soft shadow-[0_0_28px_rgba(251,113,133,0.35)]'
                  : 'border-gold/50 bg-gold/20 text-gold-soft shadow-[0_0_28px_rgba(251,191,36,0.35)]'
              }`}
            >
              {turnBanner.label}
            </div>
          </div>
        )}

        <div className="spire-arena-head relative z-10 mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-haze max-md:mb-1 max-md:justify-center">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono uppercase tracking-widest text-gold">
              Turn {combat.turn} · {combat.tier === 'boss' ? 'Cosmic Boss' : combat.tier === 'elite' ? 'Elite Anomaly' : 'Skirmish'}
            </span>
            <CombatRelicStrip relicIds={run.relicIds} combat={combat} pulseSeq={relicPulseSeq} />
          </div>
          <div className="flex items-center gap-1 max-md:hidden">
            <button
              type="button"
              onClick={() => {
                play('tap');
                setLogOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-haze transition hover:bg-white/5 hover:text-white"
              title="Inspect enemy intents and combat log (L)"
            >
              <ScrollText className="h-3.5 w-3.5" /> Log & Intents
            </button>
            <button
              type="button"
              onClick={() => {
                play('tap');
                setGlossaryOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-haze transition hover:bg-white/5 hover:text-white"
              title="Keywords and keyboard shortcuts (?)"
            >
              <HelpCircle className="h-3.5 w-3.5" /> Keywords
            </button>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-stretch justify-center gap-3 max-md:gap-2 sm:gap-5">
          {displayedEnemies.map((enemy) => {
            const dead = enemy.hp <= 0;
            const targeted = !dead && selectedEnemy?.uid === enemy.uid;
            const isAimed =
              !dead &&
              Boolean(
                drag &&
                  ((drag.def.target === 'enemy' && drag.hoveredEnemyUid === enemy.uid) ||
                    (drag.def.target === 'all_enemies' && drag.inPlayZone)),
              );
            const aimPreview =
              isAimed && drag ? previewCardOnEnemy(drag.card, enemy, combat, run.relicIds) : null;
            const enemyPct = Math.round((enemy.hp / enemy.maxHp) * 100);
            const motion = enemyMotion[enemy.uid];
            const motionCls =
              motion?.state === 'collapse'
                ? 'spire-enemy-collapse'
                : motion?.state === 'hit'
                  ? motion.seq % 2 === 0
                    ? 'spire-enemy-hit'
                    : 'spire-enemy-hit-alt'
                  : motion?.state === 'lunge'
                    ? 'spire-enemy-lunge z-20'
                    : motion?.state === 'buff'
                      ? 'spire-enemy-buff'
                      : '';
            const enemyFloats = floats.filter((f) => f.anchor === enemy.uid);
            const slash = slashSeq[enemy.uid] ?? 0;

            return (
              <button
                key={enemy.uid}
                ref={(el) => {
                  enemyRefs.current[enemy.uid] = el;
                }}
                type="button"
                disabled={dead || busy}
                onClick={() => onSelectTarget(enemy.uid)}
                aria-label={`${enemy.name}, ${enemy.hp} of ${enemy.maxHp} HP${targeted ? ', currently targeted' : ''}`}
                className={`relative flex w-full max-w-[230px] flex-1 flex-col items-center rounded-2xl border p-3 text-center max-md:p-2 transition-[border-color,background-color,box-shadow,transform] duration-200 ${motionCls} ${
                  dead && motion?.state !== 'collapse'
                    ? 'border-white/5 bg-black/20 opacity-30 grayscale'
                    : isAimed
                      ? 'scale-[1.03] border-coral bg-coral/[0.12] ring-2 ring-gold/80 shadow-[0_0_34px_rgba(251,113,133,0.38)]'
                      : drag && drag.def.target === 'enemy'
                        ? 'border-coral/40 bg-ink-700/80'
                    : targeted
                      ? 'border-gold/75 bg-gold/[0.07] shadow-[0_0_28px_rgba(251,191,36,0.2)]'
                      : 'border-card-line bg-ink-700/70 hover:-translate-y-0.5 hover:border-nebula/55'
                }`}
              >
                {/* Live Drag Damage / Lethal Preview Pill */}
                {aimPreview && (aimPreview.damageText || aimPreview.tags.length > 0) && (
                  <div
                    aria-hidden
                    className="animate-pop pointer-events-none absolute -top-3.5 left-1/2 max-md:top-0.5 z-30 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-gold/80 bg-ink-900/95 px-2.5 py-0.5 font-mono text-xs font-extrabold shadow-[0_4px_18px_rgba(0,0,0,0.65)]"
                  >
                    {aimPreview.damageText && (
                      <span className={aimPreview.lethal ? 'text-gold' : 'text-coral-soft'}>
                        {aimPreview.damageText}
                      </span>
                    )}
                    {aimPreview.lethal && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-coral/25 px-1 py-0.2 text-[10px] font-black uppercase tracking-wider text-coral-soft">
                        <Skull className="h-3 w-3" /> Lethal
                      </span>
                    )}
                    {!aimPreview.lethal && aimPreview.tags.length > 0 && (
                      <span className="text-[10px] font-semibold text-amber-200">{aimPreview.tags[0]}</span>
                    )}
                  </div>
                )}
                {/* Floating combat text anchored over enemy */}
                {enemyFloats.length > 0 && (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/3 z-30">
                    {enemyFloats.map((f) => (
                      <span
                        key={f.id}
                        className={`spire-float-text absolute left-1/2 whitespace-nowrap font-mono ${FLOAT_TONE_CLASS[f.tone]}`}
                        style={
                          {
                            top: `${f.offsetY}px`,
                            '--drift-x': `${f.driftX}px`,
                          } as CSSProperties
                        }
                      >
                        {f.text}
                      </span>
                    ))}
                  </div>
                )}

                {enemy.tier !== 'normal' && !dead && (
                  <span
                    className={`absolute left-2 top-2 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider max-md:hidden ${
                      enemy.tier === 'boss'
                        ? 'bg-gold/20 text-gold ring-1 ring-gold/40'
                        : 'bg-orange-500/20 text-orange-200 ring-1 ring-orange-400/40'
                    }`}
                  >
                    {enemy.tier === 'boss' ? <Crown className="h-2.5 w-2.5" /> : <Flame className="h-2.5 w-2.5" />}
                    {enemy.tier}
                  </span>
                )}

                {targeted && !dead && (
                  <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-gold spire-target-tag max-md:right-1 max-md:top-10 max-md:px-1 max-md:py-1">
                    <Target className="h-3 w-3" /> <span className="max-md:hidden">Target</span>
                  </span>
                )}

                {!dead && (
                  <div className="spire-enemy-intent mb-2 max-md:mb-0.5">
                    <IntentBadge enemy={enemy} playerStatuses={combat.statuses} />
                  </div>
                )}

                <div className="spire-enemy-art relative my-1">
                  {enemy.tier !== 'normal' && !dead && (
                    <span
                      aria-hidden
                      className={`pointer-events-none absolute -inset-1.5 rounded-full border border-dashed ${
                        enemy.tier === 'boss'
                          ? 'spire-spin-slow border-gold/45 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                          : 'spire-spin-reverse border-orange-400/40 shadow-[0_0_18px_rgba(251,146,60,0.22)]'
                      }`}
                    />
                  )}
                  <EnemyArt art={enemy.art} size={enemy.tier === 'boss' ? 112 : 88} dead={dead} />
                  {slash > 0 && (
                    <span
                      key={slash}
                      aria-hidden
                      className="spire-slash pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-24 rounded-full bg-gradient-to-r from-transparent via-white to-coral shadow-[0_0_16px_rgba(251,113,133,0.9)]"
                    />
                  )}
                </div>

                <p className="font-display text-base font-semibold text-white max-md:text-sm max-md:leading-tight">{enemy.name}</p>
                <p className="text-[11px] text-haze max-md:hidden">{enemy.subtitle}</p>

                {/* HP + Block bar */}
                <div className="mt-2.5 w-full max-md:mt-1 max-md:flex max-md:items-center max-md:gap-1.5">
                  <div className="mb-1 flex items-center justify-between font-mono text-xs max-md:mb-0 max-md:gap-1">
                    <span className="tabular-nums text-coral-soft">
                      {enemy.hp}/{enemy.maxHp}
                    </span>
                    {enemy.block > 0 && (
                      <span
                        key={enemy.block}
                        className="animate-pop inline-flex items-center gap-0.5 rounded bg-sky-400/20 px-1.5 py-0.5 text-[11px] font-bold text-sky-200"
                      >
                        <Shield className="h-3 w-3" /> {enemy.block}
                      </span>
                    )}
                  </div>
                  <TrailingHealthBar pct={enemyPct} fillClass="bg-gradient-to-r from-coral to-rose-400" />
                </div>

                <div className="mt-2 min-h-[20px] max-md:mt-1 max-md:min-h-0">
                  <StatusPills statuses={enemy.statuses} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Last action ticker (tap to open full combat log & intent breakdown) */}
        {combat.log.length > 0 && (
          <div className="spire-arena-log relative z-10 mt-3 flex justify-center max-md:mt-1">
            <button
              key={`${combat.log.length}-${combat.log[combat.log.length - 1]}`}
              type="button"
              onClick={() => {
                play('tap');
                setLogOpen(true);
              }}
              aria-live="polite"
              title="Open full combat log & enemy intent breakdown"
              className="animate-fade max-w-full truncate rounded-lg px-2 py-0.5 text-center font-mono text-[11px] text-haze transition hover:bg-white/5 hover:text-slate-200"
            >
              {combat.log[combat.log.length - 1]}
            </button>
          </div>
        )}
      </section>

      <div className="spire-dock space-y-4 max-md:-mx-3 max-md:space-y-0 max-md:border-t max-md:border-white/10 max-md:bg-ink/95 max-md:px-3 max-md:pt-2">
        {/* ---------- Player Bar & Controls ---------- */}
        <section
          ref={playerBarRef}
          className={`relative overflow-hidden rounded-3xl border bg-card p-3.5 transition-[border-color,box-shadow] duration-200 max-md:rounded-2xl max-md:p-2 ${
            drag && drag.def.target === 'self' && drag.inPlayZone
              ? drag.def.type === 'power'
                ? 'border-gold ring-2 ring-gold/70 shadow-[0_0_32px_rgba(251,191,36,0.3)]'
                : 'border-sky-400 ring-2 ring-sky-400/70 shadow-[0_0_32px_rgba(56,189,248,0.28)]'
              : 'border-card-line'
          } ${
            playerShakeSeq > 0 ? (playerShakeSeq % 2 === 0 ? 'animate-shake' : 'animate-shakeAlt') : ''
          }`}
        >
        {/* Self-cast release preview banner */}
        {drag && drag.def.target === 'self' && drag.inPlayZone && (
          <div
            aria-hidden
            className="animate-fade pointer-events-none absolute inset-x-0 top-1.5 z-30 flex justify-center"
          >
            <span className="rounded-full border border-gold/60 bg-ink-900/95 px-3 py-0.5 font-mono text-[11px] font-bold text-gold-soft shadow-lg">
              {previewSelfCastLabel(drag.card, combat)}
            </span>
          </div>
        )}
          {/* Damage vignette flash on player hit */}
          {playerDamageFlashSeq > 0 && (
            <span
              key={playerDamageFlashSeq}
              aria-hidden
              className="spire-damage-flash pointer-events-none absolute inset-0 z-20 rounded-3xl border-2 border-coral bg-coral/20"
            />
          )}

          {/* Power surge wave */}
          {powerWaveSeq > 0 && (
            <span
              key={powerWaveSeq}
              aria-hidden
              className="spire-power-wave pointer-events-none absolute left-1/2 top-1/2 z-10 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-gold/80 bg-gold/10"
            />
          )}

          {/* Player floating combat text */}
          {floats.some((f) => f.anchor === 'player') && (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 z-30">
              {floats
                .filter((f) => f.anchor === 'player')
                .map((f) => (
                  <span
                    key={f.id}
                    className={`spire-float-text absolute left-1/3 whitespace-nowrap font-mono ${FLOAT_TONE_CLASS[f.tone]}`}
                    style={
                      {
                        top: `${f.offsetY}px`,
                        '--drift-x': `${f.driftX}px`,
                      } as CSSProperties
                    }
                  >
                    {f.text}
                  </span>
                ))}
            </div>
          )}

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 max-md:flex-nowrap max-md:gap-2">
            {/* Energy Orb + Hull + Block */}
            <div className="flex flex-wrap items-center gap-3 max-md:min-w-0 max-md:flex-1 max-md:flex-nowrap max-md:gap-2">
              <div
                ref={energyOrbRef}
                key={`energy-${combat.energy}`}
                aria-label={`${combat.energy} of ${combat.maxEnergy} Starlight Energy`}
                className={`animate-pop flex h-12 min-w-12 items-center justify-center gap-1 rounded-2xl border px-3 transition-shadow max-md:h-11 max-md:rounded-xl max-md:px-2 ${
                  combat.energy > 0
                    ? 'border-gold/70 bg-gradient-to-br from-gold/30 to-amber-600/15 shadow-[0_0_22px_rgba(251,191,36,0.28)]'
                    : 'border-card-line bg-ink-700/80 opacity-75'
                }`}
              >
                <Zap className={`h-5 w-5 shrink-0 ${combat.energy > 0 ? 'fill-gold text-gold' : 'text-haze'}`} />
                <span className="font-mono text-lg font-bold tabular-nums text-white">
                  {combat.energy}
                  <span className="text-xs text-gold-soft">/{combat.maxEnergy}</span>
                </span>
              </div>

              <div className="min-w-[130px] max-md:min-w-0 max-md:flex-1">
                <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1 text-coral-soft">
                    <Heart className="h-3.5 w-3.5 fill-coral text-coral" /> <span className="max-md:sr-only">Hull</span>
                  </span>
                  <span className="font-mono tabular-nums text-white">
                    {run.hp}/{run.maxHp}
                  </span>
                </div>
                <TrailingHealthBar
                  pct={hpPct}
                  fillClass="bg-gradient-to-r from-coral to-gold"
                  trackClass="bg-ink-700"
                />
              </div>

              <div
                ref={blockBadgeRef}
                key={`block-${combat.block}`}
                aria-label={`${combat.block} Magnetosphere Block`}
                className={`relative flex h-11 items-center gap-1.5 rounded-xl border px-3 font-mono text-sm font-bold tabular-nums transition-colors max-md:gap-1 max-md:px-2 ${
                  combat.block > 0
                    ? 'animate-pop border-sky-400/60 bg-sky-400/15 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                    : 'border-card-line bg-ink-700 text-haze'
                }`}
              >
                {shieldRippleSeq > 0 && (
                  <span
                    key={shieldRippleSeq}
                    aria-hidden
                    className="spire-shield-ripple pointer-events-none absolute inset-0 rounded-xl border-2 border-sky-300"
                  />
                )}
                <Shield className="h-4 w-4 shrink-0 text-sky-300" />
                {combat.block}
              </div>

              {incoming.totalDamage > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    play('tap');
                    setLogOpen(true);
                  }}
                  title={
                    incoming.unblockedDamage === 0
                      ? `All ${incoming.totalDamage} incoming damage blocked (${incoming.effectiveBlock} effective Block). Click for intent details.`
                      : `${incoming.totalDamage} total incoming damage vs ${incoming.effectiveBlock} effective Block → ${incoming.unblockedDamage} unblocked Hull damage. Click for intent details.`
                  }
                  aria-label={
                    incoming.unblockedDamage === 0
                      ? `All ${incoming.totalDamage} incoming damage blocked`
                      : `${incoming.totalDamage} incoming damage, ${incoming.unblockedDamage} unblocked`
                  }
                  className={`flex h-11 items-center gap-1 rounded-xl border px-2.5 font-mono text-xs font-bold tabular-nums transition active:scale-95 max-md:px-2 ${
                    incoming.unblockedDamage === 0
                      ? 'border-mint/50 bg-mint/15 text-mint-soft hover:border-mint'
                      : 'border-coral/50 bg-coral/15 text-coral-soft hover:border-coral'
                  }`}
                >
                  {incoming.unblockedDamage === 0 ? (
                    <>
                      <ShieldCheck className="h-4 w-4 shrink-0 text-mint" />
                      <span className="max-sm:hidden">Safe</span>
                      <span className="sm:hidden">{incoming.totalDamage}</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-4 w-4 shrink-0 text-coral" />
                      <span>−{incoming.unblockedDamage}</span>
                      <span className="hidden text-[10px] font-medium opacity-80 xl:inline">
                        ({incoming.totalDamage} in)
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Piles + End Turn */}
            <div className="flex flex-wrap items-center gap-2 max-md:shrink-0">
              <button
                ref={drawDesktopRef}
                type="button"
                onClick={() => onInspectPile('Draw Pile', combat.drawPile)}
                className="relative flex h-11 items-center gap-1.5 rounded-xl border border-card-line bg-ink-700 px-3 font-mono text-xs font-semibold text-slate-200 transition hover:border-nebula/50 active:scale-95 max-md:hidden"
              >
                {reshufflePulseSeq > 0 && (
                  <span
                    key={reshufflePulseSeq}
                    aria-hidden
                    className="spire-shield-ripple pointer-events-none absolute inset-0 rounded-xl border-2 border-nebula"
                  />
                )}
                <Layers className="h-4 w-4 text-nebula-soft" /> Draw{' '}
                <span key={combat.drawPile.length} className="animate-pop inline-block tabular-nums">
                  {combat.drawPile.length}
                </span>
              </button>
              <button
                ref={discardDesktopRef}
                type="button"
                onClick={() => onInspectPile('Discard Pile', combat.discardPile)}
                className="flex h-11 items-center gap-1.5 rounded-xl border border-card-line bg-ink-700 px-3 font-mono text-xs font-semibold text-slate-200 transition hover:border-gold/50 active:scale-95 max-md:hidden"
              >
                Discard{' '}
                <span key={combat.discardPile.length} className="animate-pop inline-block tabular-nums">
                  {combat.discardPile.length}
                </span>
              </button>
              {combat.exhaustPile.length > 0 && (
                <button
                  ref={exhaustDesktopRef}
                  type="button"
                  onClick={() => onInspectPile('Exhausted', combat.exhaustPile)}
                  className="relative flex h-11 items-center gap-1 rounded-xl border border-card-line bg-ink-700 px-2.5 font-mono text-xs text-haze transition hover:text-white active:scale-95 max-md:hidden"
                >
                  {exhaustPulseSeq > 0 && (
                    <span
                      key={exhaustPulseSeq}
                      aria-hidden
                      className="spire-shield-ripple pointer-events-none absolute inset-0 rounded-xl border-2 border-fuchsia-400"
                    />
                  )}
                  <Trash2 className="h-3.5 w-3.5" /> {combat.exhaustPile.length}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={requestEndTurn}
                title={
                  confirmEndTurn
                    ? 'You still have playable cards — press again to end turn anyway (E)'
                    : hasPlayableCard
                      ? 'End Turn (E) — will ask once if cards are still playable'
                      : 'End Turn (E)'
                }
                className={`relative flex h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-sm font-bold max-md:px-3 transition active:scale-[0.97] disabled:opacity-60 ${
                  confirmEndTurn
                    ? 'animate-pop border border-amber-300/80 bg-amber-400 text-ink shadow-[0_0_26px_rgba(251,191,36,0.7)] ring-2 ring-amber-200/70'
                    : !hasPlayableCard && !busy
                      ? 'bg-gold text-ink shadow-[0_0_28px_rgba(251,191,36,0.65)] ring-2 ring-gold-soft/75 hover:brightness-105'
                      : 'bg-gold text-ink shadow-[0_6px_22px_rgba(251,191,36,0.3)] hover:brightness-105'
                }`}
              >
                <span>{confirmEndTurn ? 'End anyway?' : 'End Turn'}</span>
                {!confirmEndTurn && (
                  <kbd
                    aria-hidden
                    className="hidden rounded border border-ink/25 bg-ink/10 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-ink/80 md:inline-block"
                  >
                    E
                  </kbd>
                )}
              </button>
            </div>
          </div>

          <div className="relative z-10 mt-2.5 empty:hidden max-md:mt-1.5">
            <StatusPills statuses={combat.statuses} oneLine />
          </div>
        </section>

        {/* ---------- Hand ---------- */}
        <section ref={handSectionRef} aria-label="Your hand">
          {/* Phones: piles sit beside the hand so the control bar stays on one line */}
          <div className="flex items-center justify-between gap-1 font-mono text-xs font-semibold md:hidden">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  play('tap');
                  setLogOpen(true);
                }}
                className="inline-flex h-10 items-center gap-1 px-1.5 text-haze active:text-white"
              >
                <ScrollText className="h-4 w-4" /> Log
              </button>
              <button
                type="button"
                onClick={() => {
                  play('tap');
                  setGlossaryOpen(true);
                }}
                className="inline-flex h-10 items-center gap-1 px-1.5 text-haze active:text-white"
              >
                <HelpCircle className="h-4 w-4" /> Info
              </button>
            </div>
            <div className="flex items-center">
              {(
                [
                  ['Draw', 'Draw Pile', combat.drawPile],
                  ['Discard', 'Discard Pile', combat.discardPile],
                  ['Exhaust', 'Exhausted', combat.exhaustPile],
                ] as const
              ).map(([label, title, pile]) =>
                label === 'Exhaust' && pile.length === 0 ? null : (
                  <button
                    key={label}
                    ref={label === 'Draw' ? drawMobileRef : label === 'Discard' ? discardMobileRef : exhaustMobileRef}
                    type="button"
                    onClick={() => onInspectPile(title, pile)}
                    className="relative h-10 px-2 text-slate-300 active:text-white"
                  >
                    {label === 'Draw' && reshufflePulseSeq > 0 && (
                      <span
                        key={reshufflePulseSeq}
                        aria-hidden
                        className="spire-shield-ripple pointer-events-none absolute inset-0 rounded-lg border border-nebula"
                      />
                    )}
                    {label === 'Exhaust' && exhaustPulseSeq > 0 && (
                      <span
                        key={exhaustPulseSeq}
                        aria-hidden
                        className="spire-shield-ripple pointer-events-none absolute inset-0 rounded-lg border border-fuchsia-400"
                      />
                    )}
                    {label} <span className="tabular-nums text-white">{pile.length}</span>
                  </button>
                ),
              )}
            </div>
          </div>
          <div className="mb-1 flex items-center justify-between px-1 max-md:hidden">
            <p className="text-xs font-bold uppercase tracking-widest text-haze">
            {drag
              ? drag.def.target === 'enemy'
                ? drag.hoveredEnemyUid
                  ? `Release to cast ${drag.def.name} on ${hoveredEnemy?.name ?? 'target'}`
                  : `Aim ${drag.def.name} at an enemy (Esc to cancel)`
                : drag.inPlayZone
                  ? `Release to play ${drag.def.name}`
                  : `Drag upward to play ${drag.def.name}`
              : `Hand (${combat.hand.length}) — tap or drag a card to play`}
            </p>
          {!drag && combat.enemies.filter((e) => e.hp > 0).length > 1 && (
            <p className="text-xs text-gold-soft">Drag onto any enemy or tap to target</p>
            )}
          </div>
          {combat.hand.length === 0 ? (
            <div className="animate-fade rounded-2xl border border-dashed border-card-line py-8 text-center text-sm text-haze">
              Hand empty — press <b className="text-gold">End Turn</b> to draw 5 fresh cards.
            </div>
          ) : (
            <div className="spire-hand no-scrollbar -mx-3 flex gap-2 overflow-x-auto overscroll-x-contain px-3 pb-2 pt-1 md:mx-0 md:gap-2.5 md:pb-5 md:pt-4 md:flex-wrap md:justify-center md:overflow-visible md:px-0">
              {combat.hand.map((card, index) => {
                const def = CARDS[card.defId];
                const cost = cardCost(def, card.upgraded);
                const canPlay = !busy && combat.energy >= cost;
                const isFresh = newCardUids.has(card.uid);
                const total = combat.hand.length;
                const mid = (total - 1) / 2;
                const offset = index - mid;
                // Gentle cosmic fan arc when hand has 2..7 cards
                const fanDeg = total >= 2 && total <= 7 ? Number((offset * 1.65).toFixed(2)) : 0;
                const fanY = total >= 2 && total <= 7 ? Math.round(Math.abs(offset) * Math.abs(offset) * 1.5) : 0;
                const motionState =
                  playingCardUid === card.uid ? 'playing' : discardingHand ? 'discarding' : 'idle';
              const isThisDragged = drag?.cardUid === card.uid;
              const isGhostInHand = isThisDragged && def.target !== 'enemy';
              const activeTargetStatuses =
                def.target === 'enemy'
                  ? isThisDragged && hoveredEnemy
                    ? hoveredEnemy.statuses
                    : selectedEnemy?.statuses
                  : undefined;

                return (
                  <div
                    key={`${combat.turn}-${card.uid}`}
                    ref={(el) => {
                      cardRefs.current[card.uid] = el;
                    }}
                  className={`shrink-0 transition-opacity duration-150 ${isGhostInHand ? 'opacity-25' : ''}`}
                  >
                    <SpireCard
                      card={card}
                      playable={canPlay}
                    selected={isThisDragged && def.target === 'enemy'}
                      playerStatuses={combat.statuses}
                      playerBlock={combat.block}
                    targetStatuses={activeTargetStatuses}
                      disabledReason={!canPlay && !busy ? `Requires ${cost} Starlight Energy` : undefined}
                      entrance={isFresh ? 'draw' : 'none'}
                      entranceDelayMs={isFresh ? Math.min(index, 6) * 48 : 0}
                      motionState={motionState}
                      fanDeg={fanDeg}
                      fanY={fanY}
                      hotkey={index < 9 ? String(index + 1) : index === 9 ? '0' : undefined}
                      onHover={() => play('card_hover', { pitch: 0.96 + index * 0.02 })}
                      onPointerDown={startCardPointerDown(card, canPlay)}
                    onClick={() => {
                      if (suppressClickRef.current) return;
                      handlePlayCard(card.uid);
                    }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <BottomSheet open={logOpen} onClose={() => setLogOpen(false)} title="Combat Log & Intents">
        <div className="space-y-4">
          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-widest text-gold">Enemy Intents · Turn {combat.turn}</h3>
              {incoming.totalDamage > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                    incoming.unblockedDamage === 0
                      ? 'bg-mint/15 text-mint-soft'
                      : 'bg-coral/15 text-coral-soft'
                  }`}
                >
                  {incoming.totalDamage} in · {incoming.effectiveBlock} Block
                  {incoming.unblockedDamage > 0 ? ` (−${incoming.unblockedDamage} Hull)` : ' (All blocked)'}
                </span>
              )}
            </div>
            <div className="space-y-2">
              {livingEnemyBreakdowns.map((b) => (
                <div key={b.enemyUid} className="rounded-2xl border border-card-line bg-ink-700 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-semibold text-white">{b.enemyName}</p>
                    <span
                      className={`font-mono text-xs font-bold ${
                        b.diesToBurn ? 'text-orange-300' : b.totalDamage > 0 ? 'text-coral-soft' : 'text-nebula-soft'
                      }`}
                    >
                      {b.diesToBurn ? 'Burn Lethal' : b.label}
                    </span>
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-slate-300">
                    {b.lines.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-haze">
              Recent Actions ({combat.log.length})
            </h3>
            {combat.log.length === 0 ? (
              <p className="rounded-2xl border border-card-line bg-ink-700 p-3 text-xs text-haze">
                No actions recorded yet this battle.
              </p>
            ) : (
              <ol className="max-h-60 space-y-1.5 overflow-y-auto rounded-2xl border border-card-line bg-ink-700 p-3 font-mono text-xs text-slate-300">
                {[...combat.log].reverse().map((entry, i) => (
                  <li
                    key={`${combat.log.length - i}-${entry}`}
                    className={`border-b border-white/5 pb-1.5 last:border-b-0 last:pb-0 ${
                      i === 0 ? 'font-semibold text-white' : 'text-slate-300'
                    }`}
                  >
                    {entry}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </BottomSheet>

      <BottomSheet open={glossaryOpen} onClose={() => setGlossaryOpen(false)} title="Cosmic Keywords & Shortcuts">
        <dl className="space-y-3 text-sm">
          <div className="rounded-2xl border border-card-line bg-ink-700 p-3">
            <dt className="font-semibold text-gold-soft">Radiance (Strength)</dt>
            <dd className="mt-0.5 text-slate-300">Adds +X damage to every Attack hit — multiplies with multi-hit cards like Pulsar Beam.</dd>
          </div>
          <div className="rounded-2xl border border-card-line bg-ink-700 p-3">
            <dt className="font-semibold text-sky-200">Magnetics (Dexterity) & Magnetosphere (Block)</dt>
            <dd className="mt-0.5 text-slate-300">Block absorbs incoming damage until your next turn. Magnetics adds +X Block to every Skill card.</dd>
          </div>
          <div className="rounded-2xl border border-card-line bg-ink-700 p-3">
            <dt className="font-semibold text-coral-soft">Gravity Well (Vulnerable)</dt>
            <dd className="mt-0.5 text-slate-300">Affected targets take 50% more damage from all Attacks.</dd>
          </div>
          <div className="rounded-2xl border border-card-line bg-ink-700 p-3">
            <dt className="font-semibold text-amber-200">Redshift (Weak)</dt>
            <dd className="mt-0.5 text-slate-300">Affected targets deal 25% less damage with Attacks.</dd>
          </div>
          <div className="rounded-2xl border border-card-line bg-ink-700 p-3">
            <dt className="flex items-center gap-1.5 font-semibold text-orange-200">
              <Flame className="h-4 w-4 text-orange-400" /> Solar Burn
            </dt>
            <dd className="mt-0.5 text-slate-300">Deals damage equal to stacks at the start of the enemy’s turn (ignoring Block), then drops by 1.</dd>
          </div>
        </dl>
        <div className="mt-4 hidden rounded-2xl border border-nebula/30 bg-nebula/10 p-3 md:block">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-nebula-soft">
            <Keyboard className="h-3.5 w-3.5" /> Keyboard Shortcuts
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-200">
            <p><kbd className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-gold-soft">1–9, 0</kbd> Play card in hand</p>
            <p><kbd className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-gold-soft">Tab</kbd> Switch enemy target</p>
            <p><kbd className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-gold-soft">E</kbd> End Turn</p>
            <p><kbd className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-gold-soft">L</kbd> Log & Enemy Intents</p>
            <p><kbd className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-gold-soft">D</kbd> / <kbd className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-gold-soft">X</kbd> Draw / Discard pile</p>
            <p><kbd className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-gold-soft">?</kbd> Open this guide</p>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
