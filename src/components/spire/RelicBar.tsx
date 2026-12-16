'use client';

import { Atom, Eye, Flame, Orbit, Shield, Sparkles, Sun, Zap } from 'lucide-react';
import { RELICS } from '@/lib/spire/content';
import type { CombatState } from '@/lib/spire/types';

export interface RelicProcToast {
  id: number;
  relicId: string;
  name: string;
  effect: string;
}

export function RelicGlyph({ icon, className = 'h-3.5 w-3.5' }: { icon: string; className?: string }) {
  switch (icon) {
    case 'sun':
      return <Sun className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'orbit':
      return <Orbit className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'eye':
      return <Eye className={className} />;
    case 'core':
      return <Atom className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export function CombatRelicStrip({
  relicIds,
  combat,
  pulseSeq,
}: {
  relicIds: string[];
  combat: CombatState;
  pulseSeq: Record<string, number>;
}) {
  if (relicIds.length === 0) return null;

  return (
    <div aria-label="Active Relics" className="flex flex-wrap items-center gap-1.5">
      {relicIds.map((id) => {
        const rel = RELICS[id];
        if (!rel) return null;
        const seq = pulseSeq[id] ?? 0;

        let badge: { text: string; armed: boolean } | null = null;
        if (id === 'nebula_capacitor') {
          const count = combat.attacksPlayedThisCombat % 3;
          badge = { text: `${count}/3`, armed: count === 2 };
        } else if (id === 'helium_flash') {
          if (combat.turn < 3) {
            badge = { text: combat.turn === 2 ? 'Next' : 'T3', armed: combat.turn === 2 };
          }
        }

        const isRare = rel.rarity === 'rare';
        return (
          <span
            key={`${id}-${seq}`}
            title={`${rel.name}: ${rel.description}`}
            className={`relative inline-flex h-7 items-center gap-1 rounded-lg border px-1.5 text-[10px] font-bold transition ${
              seq > 0 ? 'spire-relic-proc border-gold bg-gold/25 text-gold-soft' : ''
            } ${
              seq === 0
                ? badge?.armed
                  ? 'border-gold/70 bg-gold/15 text-gold-soft shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                  : isRare
                    ? 'border-gold/35 bg-gold/10 text-gold-soft'
                    : 'border-nebula/35 bg-nebula/10 text-nebula-soft'
                : ''
            }`}
          >
            {seq > 0 && (
              <span
                aria-hidden
                className="spire-shield-ripple pointer-events-none absolute inset-0 rounded-lg border-2 border-gold"
              />
            )}
            <RelicGlyph icon={rel.icon} className="h-3.5 w-3.5 shrink-0" />
            {badge && (
              <span
                className={`font-mono text-[9.5px] leading-none ${
                  badge.armed ? 'text-gold' : 'text-slate-300'
                }`}
              >
                {badge.text}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

export function RelicProcCallouts({ toasts }: { toasts: RelicProcToast[] }) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-10 z-30 flex flex-col items-center gap-1.5 px-3 max-md:top-2"
    >
      {toasts.map((toast) => {
        const rel = RELICS[toast.relicId];
        return (
          <div
            key={toast.id}
            className="spire-relic-toast inline-flex items-center gap-2 rounded-full border border-gold/65 bg-ink-900/92 px-3 py-1 text-xs shadow-[0_6px_24px_rgba(251,191,36,0.3)] backdrop-blur-md"
          >
            <span className="grid h-5 w-5 place-items-center rounded-full bg-gold/20 text-gold">
              <RelicGlyph icon={rel?.icon ?? 'spark'} className="h-3 w-3" />
            </span>
            <span className="font-display font-semibold text-gold-soft">{toast.name}</span>
            <span className="font-mono text-[11px] font-bold text-white">{toast.effect}</span>
          </div>
        );
      })}
    </div>
  );
}
