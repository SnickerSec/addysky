'use client';

import type { CSSProperties, PointerEventHandler } from 'react';
import {
  Atom,
  Flame,
  Moon,
  Orbit,
  Radiation,
  Shield,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { CARDS, describeCardEffect } from '@/lib/spire/content';
import { cardCost, computeCardBlock, computeCardDamage } from '@/lib/spire/engine';
import type { CardInstance, Statuses } from '@/lib/spire/types';

function CardGlyph({ icon, className = 'h-5 w-5' }: { icon: string; className?: string }) {
  switch (icon) {
    case 'flare':
      return <Sun className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'gravity':
      return <Atom className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'eclipse':
      return <Moon className={className} />;
    case 'energy':
      return <Zap className={className} />;
    case 'supernova':
      return <Radiation className={className} />;
    case 'orbit':
    case 'escape':
      return <Orbit className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

interface Props {
  card: CardInstance;
  playable?: boolean;
  selected?: boolean;
  compact?: boolean;
  /** On phones, lay the card out as a full-width row (used when choosing between a few cards). */
  row?: boolean;
  /** Optional live combat context to preview dynamically modified damage/block numbers. */
  playerStatuses?: Statuses;
  playerBlock?: number;
  targetStatuses?: Statuses;
  onClick?: () => void;
  onPointerDown?: PointerEventHandler<HTMLButtonElement>;
  onHover?: () => void;
  priceTag?: number;
  disabledReason?: string;
  /** Entrance animation style. */
  entrance?: 'draw' | 'reveal' | 'none';
  /** Delay in ms for staggered draw/reveal. */
  entranceDelayMs?: number;
  /** Active play or discard transition state. */
  motionState?: 'idle' | 'playing' | 'discarding';
  /** Optional subtle hand fan rotation (degrees) & vertical arc offset (px). */
  fanDeg?: number;
  fanY?: number;
  /** Optional desktop keyboard shortcut hint (e.g. "1".."9"). */
  hotkey?: string;
}

const TYPE_STYLE = {
  attack: {
    border: 'border-coral/45',
    hoverBorder: 'hover:border-coral/90',
    hoverGlow: 'hover:shadow-[0_16px_34px_rgba(251,113,133,0.28),0_0_0_1px_rgba(251,113,133,0.35)]',
    bg: 'from-[#2A1522] via-card to-[#161020]',
    badge: 'bg-coral/20 text-coral-soft',
    icon: 'text-coral',
    emblemGlow: 'group-hover:border-coral/50 group-hover:shadow-[0_0_18px_rgba(251,113,133,0.35)]',
  },
  skill: {
    border: 'border-nebula/45',
    hoverBorder: 'hover:border-nebula/90',
    hoverGlow: 'hover:shadow-[0_16px_34px_rgba(129,140,248,0.28),0_0_0_1px_rgba(129,140,248,0.35)]',
    bg: 'from-[#161E3A] via-card to-[#101628]',
    badge: 'bg-nebula/20 text-nebula-soft',
    icon: 'text-nebula-soft',
    emblemGlow: 'group-hover:border-nebula/55 group-hover:shadow-[0_0_18px_rgba(129,140,248,0.35)]',
  },
  power: {
    border: 'border-gold/55',
    hoverBorder: 'hover:border-gold',
    hoverGlow: 'hover:shadow-[0_16px_36px_rgba(251,191,36,0.32),0_0_0_1px_rgba(251,191,36,0.45)]',
    bg: 'from-[#2B2012] via-card to-[#1C1428]',
    badge: 'bg-gold/20 text-gold-soft',
    icon: 'text-gold',
    emblemGlow: 'group-hover:border-gold/60 group-hover:shadow-[0_0_20px_rgba(251,191,36,0.4)]',
  },
} as const;

const RARITY_DOT = {
  starter: 'bg-slate-400',
  common: 'bg-slate-200',
  uncommon: 'bg-sky-400',
  rare: 'bg-gold shadow-[0_0_8px_rgba(251,191,36,0.85)]',
} as const;

export function SpireCard({
  card,
  playable = true,
  selected = false,
  compact = false,
  row = false,
  playerStatuses,
  playerBlock,
  targetStatuses,
  onClick,
  onPointerDown,
  onHover,
  priceTag,
  disabledReason,
  entrance = 'none',
  entranceDelayMs = 0,
  motionState = 'idle',
  fanDeg = 0,
  fanY = 0,
  hotkey,
}: Props) {
  const def = CARDS[card.defId];
  const cost = cardCost(def, card.upgraded);
  const eff = card.upgraded ? def.upgraded : def.base;
  const style = TYPE_STYLE[def.type];
  // Cards in the hand shrink on phones so about three fit side by side.
  const inHand = !compact;

  let liveDmg: number | undefined;
  let liveBlock: number | undefined;
  if (playerStatuses) {
    if (eff.damageEqualsBlock) {
      liveDmg = computeCardDamage(playerBlock ?? 0, playerStatuses, targetStatuses);
    } else if (eff.damage !== undefined) {
      liveDmg = computeCardDamage(eff.damage, playerStatuses, targetStatuses);
    }
    if (eff.block !== undefined) {
      liveBlock = computeCardBlock(eff.block, playerStatuses);
    }
  }

  const desc = describeCardEffect(def, card.upgraded, liveDmg, liveBlock);
  const isBuffed =
    (eff.damage !== undefined && liveDmg !== undefined && liveDmg > eff.damage) ||
    (eff.block !== undefined && liveBlock !== undefined && liveBlock > eff.block);
  const isNerfed =
    (eff.damage !== undefined && liveDmg !== undefined && liveDmg < eff.damage) ||
    (eff.block !== undefined && liveBlock !== undefined && liveBlock < eff.block);

  const interactive = Boolean(playable && onClick && motionState === 'idle');
  const isRareOrUpgraded = def.rarity === 'rare' || card.upgraded;

  const motionClass =
    motionState === 'playing'
      ? 'spire-card-play z-30'
      : motionState === 'discarding'
        ? 'spire-card-discard'
        : entrance === 'draw'
          ? 'spire-card-draw'
          : entrance === 'reveal'
            ? 'spire-card-reveal'
            : '';

  const cardStyle = {
    '--fan-rot': `${fanDeg}deg`,
    '--fan-y': `${fanY}px`,
    animationDelay: motionState === 'idle' && entrance !== 'none' ? `${entranceDelayMs}ms` : undefined,
  } as CSSProperties;

  return (
    <button
      type="button"
      onClick={onClick}
      onPointerDown={onPointerDown}
      onMouseEnter={interactive && onHover ? onHover : undefined}
      disabled={!onClick || !playable || motionState !== 'idle'}
      aria-label={`${def.name}${card.upgraded ? ' upgraded' : ''}, ${cost} energy, ${def.type}. ${desc}`}
      title={disabledReason ?? def.flavor}
      style={cardStyle}
      className={`group spire-card-sheen relative flex select-none flex-col justify-between overflow-hidden rounded-2xl border bg-gradient-to-b text-left transition-[transform,box-shadow,border-color,opacity,filter] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${style.border} ${style.bg} ${
        row
          ? 'min-h-[158px] w-full p-2.5 max-sm:min-h-[72px] max-sm:flex-row max-sm:items-center max-sm:gap-3'
          : compact
            ? 'min-h-[158px] w-full p-2.5'
            : 'h-full min-h-[192px] w-[162px] shrink-0 p-3 max-md:min-h-[128px] max-md:w-[104px] max-md:rounded-xl max-md:p-1.5'
      } ${motionState === 'idle' ? 'spire-card-rest' : ''} ${motionClass} ${
        selected
          ? 'spire-card-selected z-30 ring-2 ring-gold shadow-[0_14px_34px_rgba(251,191,36,0.38)]'
          : interactive
            ? `spire-card-interactive cursor-grab hover:z-20 focus-visible:z-20 active:cursor-grabbing ${style.hoverBorder} ${style.hoverGlow}`
            : !playable && motionState === 'idle'
              ? 'opacity-55 saturate-75'
              : ''
      }`}
    >
      {/* Subtle top foil rim for rare / upgraded cards */}
      {isRareOrUpgraded && (
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
            card.upgraded
              ? 'bg-gradient-to-r from-transparent via-mint-soft to-transparent'
              : 'bg-gradient-to-r from-transparent via-gold-soft to-transparent'
          }`}
        />
      )}

      {/* Top row: Energy orb + Name */}
      <div
        className={`relative z-10 flex items-start justify-between gap-1.5 ${
          inHand ? 'max-md:flex-wrap max-md:items-center' : row ? 'max-sm:w-[46%] max-sm:shrink-0' : ''
        }`}
      >
        <span
          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border font-mono text-sm font-bold shadow transition-transform duration-200 group-hover:scale-110 ${
            playable
              ? 'border-gold/80 bg-gradient-to-br from-gold-soft via-gold to-gold-deep text-ink shadow-[0_0_12px_rgba(251,191,36,0.45)]'
              : 'border-slate-600 bg-ink-700 text-slate-400'
          }`}
        >
          {cost}
        </span>
        {inHand && <CardGlyph icon={def.icon} className={`h-5 w-5 md:hidden ${style.icon}`} />}
        <div className={`min-w-0 flex-1 ${inHand ? 'max-md:basis-full' : ''}`}>
          <p
            className={`break-words font-display text-[13px] font-semibold leading-tight ${inHand ? 'max-md:text-[11px] max-md:leading-tight' : ''} ${
              card.upgraded ? 'text-mint-soft' : 'text-white'
            }`}
          >
            {def.name}
            {card.upgraded ? '+' : ''}
          </p>
          <div className={`mt-1 flex items-center gap-1.5 ${inHand ? 'max-md:hidden' : ''}`}>
            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.badge}`}>
              {def.type}
            </span>
            <span className={`h-1.5 w-1.5 rounded-full ${RARITY_DOT[def.rarity]}`} title={def.rarity} />
          </div>
        </div>
      </div>

      {/* Emblem */}
      <div
        className={`relative z-10 my-2 flex items-center justify-center ${inHand ? 'max-md:hidden' : row ? 'max-sm:hidden' : ''}`}
      >
        <span
          className={`grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-black/35 transition-all duration-200 group-hover:scale-110 ${style.icon} ${style.emblemGlow}`}
        >
          <CardGlyph icon={def.icon} className="h-5 w-5" />
        </span>
      </div>

      {/* Rules text */}
      <p
        className={`relative z-10 text-center text-[11.5px] leading-snug transition-colors ${
          inHand ? 'max-md:my-auto max-md:text-[11px]' : row ? 'max-sm:flex-1 max-sm:text-left max-sm:text-xs' : ''
        } ${
          isBuffed ? 'font-medium text-mint-soft' : isNerfed ? 'text-coral-soft' : 'text-slate-200'
        }`}
      >
        {desc}
      </p>

      {/* Optional shop price */}
      {priceTag !== undefined && (
        <div className="relative z-10 mt-2 rounded-lg bg-gold/15 py-1 text-center font-mono text-xs font-bold text-gold">
          ✦ {priceTag} Stardust
        </div>
      )}

      {/* Subtle desktop keyboard shortcut badge */}
      {hotkey && inHand && (
        <kbd
          aria-hidden
          className={`pointer-events-none absolute bottom-1.5 right-1.5 z-10 hidden h-5 min-w-5 items-center justify-center rounded border px-1 font-mono text-[10px] font-bold md:inline-flex ${
            playable
              ? 'border-white/15 bg-black/45 text-slate-300 group-hover:border-gold/50 group-hover:text-gold-soft'
              : 'border-white/5 bg-black/25 text-slate-500'
          }`}
        >
          {hotkey}
        </kbd>
      )}
    </button>
  );
}
