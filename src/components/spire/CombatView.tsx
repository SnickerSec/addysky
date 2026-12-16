'use client';

import { useState } from 'react';
import {
  Flame,
  Heart,
  HelpCircle,
  Layers,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trash2,
  Zap,
} from 'lucide-react';
import { CARDS } from '@/lib/spire/content';
import { cardCost, computeEnemyIntentDamage } from '@/lib/spire/engine';
import type { CardInstance, CombatState, EnemyInstance, SpireRun, Statuses } from '@/lib/spire/types';
import { EnemyArt } from './CosmicArt';
import { SpireCard } from './SpireCard';
import { BottomSheet } from '@/components/BottomSheet';

function StatusPills({ statuses }: { statuses: Statuses }) {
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
    <div className="flex flex-wrap justify-center gap-1">
      {pills.map((p) => (
        <span
          key={p.label}
          title={p.title}
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${p.cls}`}
        >
          {p.label} {p.value > 0 && (p.label === 'Radiance' || p.label === 'Magnetics') ? `+${p.value}` : p.value}
        </span>
      ))}
    </div>
  );
}

function IntentBadge({ enemy, playerStatuses }: { enemy: EnemyInstance; playerStatuses: Statuses }) {
  const intent = enemy.intent;
  const dmg = computeEnemyIntentDamage(intent, enemy.statuses, playerStatuses);
  const hits = intent.hits ?? 1;
  const isAttack = Boolean(intent.damage);

  return (
    <div
      title={`${intent.label}${isAttack ? ` — ${dmg}${hits > 1 ? ` × ${hits}` : ''} incoming damage` : ''}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold shadow ${
        isAttack
          ? 'border-coral/50 bg-coral/15 text-coral-soft'
          : intent.kind === 'defend'
            ? 'border-sky-400/50 bg-sky-400/15 text-sky-200'
            : 'border-nebula/50 bg-nebula/15 text-nebula-soft'
      }`}
    >
      {isAttack ? (
        <Swords className="h-3.5 w-3.5 text-coral" />
      ) : intent.kind === 'defend' ? (
        <Shield className="h-3.5 w-3.5 text-sky-300" />
      ) : (
        <Sparkles className="h-3.5 w-3.5 text-nebula-soft" />
      )}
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
    </div>
  );
}

interface Props {
  run: SpireRun;
  combat: CombatState;
  onSelectTarget: (enemyUid: string) => void;
  onPlayCard: (cardUid: string) => void;
  onEndTurn: () => void;
  onInspectPile: (title: string, cards: CardInstance[]) => void;
}

export function CombatView({ run, combat, onSelectTarget, onPlayCard, onEndTurn, onInspectPile }: Props) {
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const selectedEnemy =
    combat.enemies.find((e) => e.uid === combat.selectedTargetUid && e.hp > 0) ??
    combat.enemies.find((e) => e.hp > 0);
  const hpPct = Math.round((run.hp / run.maxHp) * 100);

  return (
    <div className="space-y-4">
      {/* ---------- Enemy Arena ---------- */}
      <section
        aria-label="Enemies"
        className="relative overflow-hidden rounded-3xl border border-card-line bg-gradient-to-b from-[#0E1326] via-[#0B0F1E] to-card p-4"
      >
        <div className="mb-3 flex items-center justify-between gap-2 text-xs text-haze">
          <span className="font-mono uppercase tracking-widest text-gold">
            Turn {combat.turn} · {combat.tier === 'boss' ? 'Cosmic Boss' : combat.tier === 'elite' ? 'Elite Anomaly' : 'Skirmish'}
          </span>
          <button
            type="button"
            onClick={() => setGlossaryOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-haze hover:bg-white/5 hover:text-white"
          >
            <HelpCircle className="h-3.5 w-3.5" /> Keywords
          </button>
        </div>

        <div className="flex flex-wrap items-stretch justify-center gap-3 sm:gap-5">
          {combat.enemies.map((enemy) => {
            const dead = enemy.hp <= 0;
            const targeted = !dead && selectedEnemy?.uid === enemy.uid;
            const enemyPct = Math.round((enemy.hp / enemy.maxHp) * 100);
            return (
              <button
                key={enemy.uid}
                type="button"
                disabled={dead}
                onClick={() => onSelectTarget(enemy.uid)}
                aria-label={`${enemy.name}, ${enemy.hp} of ${enemy.maxHp} HP${targeted ? ', currently targeted' : ''}`}
                className={`relative flex w-full max-w-[230px] flex-1 flex-col items-center rounded-2xl border p-3 text-center transition ${
                  dead
                    ? 'border-white/5 bg-black/20 opacity-30'
                    : targeted
                      ? 'border-gold/70 bg-gold/[0.06] shadow-[0_0_24px_rgba(251,191,36,0.18)]'
                      : 'border-card-line bg-ink-700/70 hover:border-nebula/50'
                }`}
              >
                {targeted && !dead && (
                  <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-gold">
                    <Target className="h-3 w-3" /> Target
                  </span>
                )}

                {!dead && (
                  <div className="mb-2">
                    <IntentBadge enemy={enemy} playerStatuses={combat.statuses} />
                  </div>
                )}

                <div className="my-1">
                  <EnemyArt art={enemy.art} size={enemy.tier === 'boss' ? 112 : 88} />
                </div>

                <p className="font-display text-base font-semibold text-white">{enemy.name}</p>
                <p className="text-[11px] text-haze">{enemy.subtitle}</p>

                {/* HP + Block bar */}
                <div className="mt-2.5 w-full">
                  <div className="mb-1 flex items-center justify-between font-mono text-xs">
                    <span className="text-coral-soft">
                      {enemy.hp}/{enemy.maxHp}
                    </span>
                    {enemy.block > 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-sky-400/20 px-1.5 py-0.5 text-[11px] font-bold text-sky-200">
                        <Shield className="h-3 w-3" /> {enemy.block}
                      </span>
                    )}
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-black/45">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-coral to-rose-400 transition-[width] duration-300"
                      style={{ width: `${enemyPct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-2 min-h-[20px]">
                  <StatusPills statuses={enemy.statuses} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Last action ticker */}
        {combat.log.length > 0 && (
          <p aria-live="polite" className="mt-3 text-center font-mono text-[11px] text-haze">
            {combat.log[combat.log.length - 1]}
          </p>
        )}
      </section>

      {/* ---------- Player Bar & Controls ---------- */}
      <section className="rounded-3xl border border-card-line bg-card p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Energy Orb + Hull + Block */}
          <div className="flex flex-wrap items-center gap-3">
            <div
              aria-label={`${combat.energy} of ${combat.maxEnergy} Starlight Energy`}
              className="flex h-12 min-w-12 items-center justify-center gap-1 rounded-2xl border border-gold/60 bg-gradient-to-br from-gold/30 to-amber-600/15 px-3 shadow-[0_0_20px_rgba(251,191,36,0.2)]"
            >
              <Zap className="h-5 w-5 fill-gold text-gold" />
              <span className="font-mono text-lg font-bold text-white">
                {combat.energy}
                <span className="text-xs text-gold-soft">/{combat.maxEnergy}</span>
              </span>
            </div>

            <div className="min-w-[130px]">
              <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-1 text-coral-soft">
                  <Heart className="h-3.5 w-3.5 fill-coral text-coral" /> Hull
                </span>
                <span className="font-mono text-white">
                  {run.hp}/{run.maxHp}
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-ink-700">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-coral to-gold transition-[width] duration-300"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            <div
              aria-label={`${combat.block} Magnetosphere Block`}
              className={`flex h-11 items-center gap-1.5 rounded-xl border px-3 font-mono text-sm font-bold ${
                combat.block > 0
                  ? 'border-sky-400/50 bg-sky-400/15 text-sky-200'
                  : 'border-card-line bg-ink-700 text-haze'
              }`}
            >
              <Shield className="h-4 w-4 text-sky-300" />
              {combat.block}
            </div>
          </div>

          {/* Piles + End Turn */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onInspectPile('Draw Pile', combat.drawPile)}
              className="flex h-11 items-center gap-1.5 rounded-xl border border-card-line bg-ink-700 px-3 font-mono text-xs font-semibold text-slate-200 hover:border-nebula/50"
            >
              <Layers className="h-4 w-4 text-nebula-soft" /> Draw {combat.drawPile.length}
            </button>
            <button
              type="button"
              onClick={() => onInspectPile('Discard Pile', combat.discardPile)}
              className="flex h-11 items-center gap-1.5 rounded-xl border border-card-line bg-ink-700 px-3 font-mono text-xs font-semibold text-slate-200 hover:border-gold/50"
            >
              Discard {combat.discardPile.length}
            </button>
            {combat.exhaustPile.length > 0 && (
              <button
                type="button"
                onClick={() => onInspectPile('Exhausted', combat.exhaustPile)}
                className="flex h-11 items-center gap-1 rounded-xl border border-card-line bg-ink-700 px-2.5 font-mono text-xs text-haze hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" /> {combat.exhaustPile.length}
              </button>
            )}
            <button
              type="button"
              onClick={onEndTurn}
              className="h-11 rounded-xl bg-gold px-4 text-sm font-bold text-ink shadow-[0_6px_22px_rgba(251,191,36,0.3)] transition hover:brightness-105 active:scale-[0.98]"
            >
              End Turn
            </button>
          </div>
        </div>

        <div className="mt-2.5">
          <StatusPills statuses={combat.statuses} />
        </div>
      </section>

      {/* ---------- Hand ---------- */}
      <section aria-label="Your hand">
        <div className="mb-2 flex items-center justify-between px-1">
          <p className="text-xs font-bold uppercase tracking-widest text-haze">
            Hand ({combat.hand.length}) — tap a card to play
          </p>
          {combat.enemies.filter((e) => e.hp > 0).length > 1 && (
            <p className="text-xs text-gold-soft">Tap an enemy above to switch target</p>
          )}
        </div>
        {combat.hand.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-card-line py-8 text-center text-sm text-haze">
            Hand empty — press <b className="text-gold">End Turn</b> to draw 5 fresh cards.
          </div>
        ) : (
          <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-3 pt-2 md:mx-0 md:flex-wrap md:justify-center md:overflow-visible md:px-0">
            {combat.hand.map((card) => {
              const def = CARDS[card.defId];
              const cost = cardCost(def, card.upgraded);
              const canPlay = combat.energy >= cost;
              return (
                <SpireCard
                  key={card.uid}
                  card={card}
                  playable={canPlay}
                  playerStatuses={combat.statuses}
                  playerBlock={combat.block}
                  targetStatuses={def.target === 'enemy' ? selectedEnemy?.statuses : undefined}
                  disabledReason={!canPlay ? `Requires ${cost} Starlight Energy` : undefined}
                  onClick={() => onPlayCard(card.uid)}
                />
              );
            })}
          </div>
        )}
      </section>

      <BottomSheet open={glossaryOpen} onClose={() => setGlossaryOpen(false)} title="Cosmic Keywords">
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
      </BottomSheet>
    </div>
  );
}
