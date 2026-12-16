'use client';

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
  /** Optional live combat context to preview dynamically modified damage/block numbers. */
  playerStatuses?: Statuses;
  playerBlock?: number;
  targetStatuses?: Statuses;
  onClick?: () => void;
  priceTag?: number;
  disabledReason?: string;
}

const TYPE_STYLE = {
  attack: {
    border: 'border-coral/45',
    bg: 'from-[#2A1522] via-card to-[#161020]',
    badge: 'bg-coral/20 text-coral-soft',
    icon: 'text-coral',
  },
  skill: {
    border: 'border-nebula/45',
    bg: 'from-[#161E3A] via-card to-[#101628]',
    badge: 'bg-nebula/20 text-nebula-soft',
    icon: 'text-nebula-soft',
  },
  power: {
    border: 'border-gold/50',
    bg: 'from-[#2B2012] via-card to-[#1C1428]',
    badge: 'bg-gold/20 text-gold-soft',
    icon: 'text-gold',
  },
} as const;

const RARITY_DOT = {
  starter: 'bg-slate-400',
  common: 'bg-slate-200',
  uncommon: 'bg-sky-400',
  rare: 'bg-gold',
} as const;

export function SpireCard({
  card,
  playable = true,
  selected = false,
  compact = false,
  playerStatuses,
  playerBlock,
  targetStatuses,
  onClick,
  priceTag,
  disabledReason,
}: Props) {
  const def = CARDS[card.defId];
  const cost = cardCost(def, card.upgraded);
  const eff = card.upgraded ? def.upgraded : def.base;
  const style = TYPE_STYLE[def.type];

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

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick || !playable}
      aria-label={`${def.name}${card.upgraded ? ' upgraded' : ''}, ${cost} energy, ${def.type}. ${desc}`}
      title={disabledReason ?? def.flavor}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-gradient-to-b text-left transition ${style.border} ${style.bg} ${
        compact ? 'min-h-[158px] w-full p-2.5' : 'min-h-[188px] w-[148px] shrink-0 p-3 sm:w-[162px]'
      } ${
        selected
          ? 'ring-2 ring-gold -translate-y-2 shadow-[0_12px_30px_rgba(251,191,36,0.3)]'
          : playable && onClick
            ? 'hover:-translate-y-1.5 hover:border-gold/70 hover:shadow-[0_10px_28px_rgba(0,0,0,0.5)] active:scale-[0.98]'
            : 'opacity-55'
      }`}
    >
      {/* Top row: Energy orb + Name */}
      <div className="flex items-start justify-between gap-1.5">
        <span
          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border font-mono text-sm font-bold shadow ${
            playable
              ? 'border-gold/70 bg-gold text-ink'
              : 'border-slate-600 bg-ink-700 text-slate-400'
          }`}
        >
          {cost}
        </span>
        <div className="min-w-0 flex-1">
          <p className={`truncate font-display text-[13px] font-semibold leading-tight ${card.upgraded ? 'text-mint-soft' : 'text-white'}`}>
            {def.name}
            {card.upgraded ? '+' : ''}
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.badge}`}>
              {def.type}
            </span>
            <span className={`h-1.5 w-1.5 rounded-full ${RARITY_DOT[def.rarity]}`} title={def.rarity} />
          </div>
        </div>
      </div>

      {/* Emblem */}
      <div className="my-2 flex items-center justify-center">
        <span className={`grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-black/30 ${style.icon}`}>
          <CardGlyph icon={def.icon} className="h-5 w-5" />
        </span>
      </div>

      {/* Rules text */}
      <p
        className={`text-center text-[11.5px] leading-snug ${
          isBuffed ? 'text-mint-soft' : isNerfed ? 'text-coral-soft' : 'text-slate-200'
        }`}
      >
        {desc}
      </p>

      {/* Optional shop price */}
      {priceTag !== undefined && (
        <div className="mt-2 rounded-lg bg-gold/15 py-1 text-center font-mono text-xs font-bold text-gold">
          ✦ {priceTag} Stardust
        </div>
      )}
    </button>
  );
}
