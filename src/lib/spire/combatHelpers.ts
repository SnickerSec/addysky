import { CARDS } from './content';
import { cardCost, computeEnemyIntentDamage } from './engine';
import type { CombatState, EnemyInstance, Statuses } from './types';

export interface EnemyIntentBreakdown {
  enemyUid: string;
  enemyName: string;
  label: string;
  diesToBurn: boolean;
  burnDamage: number;
  perHitDamage: number;
  hits: number;
  totalDamage: number;
  lines: string[];
  tooltip: string;
}

/**
 * Compute a clear tactical breakdown of a single enemy's upcoming turn,
 * mirroring the exact resolution order in `endTurn`:
 * Solar Burn -> Intent Block / Radiance -> Attack hits -> Debuffs.
 */
export function describeEnemyIntent(
  enemy: EnemyInstance,
  playerStatuses: Statuses,
): EnemyIntentBreakdown {
  const intent = enemy.intent;
  const burnDamage = enemy.statuses.burn;
  const diesToBurn = burnDamage >= enemy.hp;

  if (diesToBurn) {
    const line = `Takes ${burnDamage} Solar Burn before acting and burns out (0 incoming damage).`;
    return {
      enemyUid: enemy.uid,
      enemyName: enemy.name,
      label: intent.label,
      diesToBurn: true,
      burnDamage,
      perHitDamage: 0,
      hits: 0,
      totalDamage: 0,
      lines: [line],
      tooltip: `${enemy.name}: ${line}`,
    };
  }

  const lines: string[] = [];
  if (burnDamage > 0) {
    lines.push(`Takes ${burnDamage} Solar Burn first (${enemy.hp - burnDamage} HP remaining).`);
  }

  const effectiveStatuses: Statuses = {
    ...enemy.statuses,
    strength: enemy.statuses.strength + (intent.gainStrength ?? 0),
  };

  if (intent.block) {
    lines.push(`Gains +${intent.block} Block.`);
  }
  if (intent.gainStrength) {
    lines.push(`Gains +${intent.gainStrength} Radiance (increases Attack damage).`);
  }

  let perHitDamage = 0;
  let hits = 0;
  let totalDamage = 0;

  if (intent.damage) {
    hits = intent.hits ?? 1;
    perHitDamage = computeEnemyIntentDamage(intent, effectiveStatuses, playerStatuses);
    totalDamage = perHitDamage * hits;

    const mods: string[] = [`base ${intent.damage}`];
    if (effectiveStatuses.strength !== 0) {
      mods.push(`${effectiveStatuses.strength > 0 ? '+' : ''}${effectiveStatuses.strength} Radiance`);
    }
    if (enemy.statuses.weak > 0) mods.push('−25% Redshift');
    if (playerStatuses.vulnerable > 0) mods.push('+50% Grav Well');

    const hitText = hits > 1 ? `${perHitDamage} × ${hits} = ${totalDamage}` : `${totalDamage}`;
    const modText = mods.length > 1 ? ` (${mods.join(', ')})` : '';
    lines.push(`Attacks for ${hitText} damage${modText}.`);
  }

  if (intent.applyVulnerable) {
    lines.push(`Inflicts ${intent.applyVulnerable} Gravity Well (+50% Attack damage taken).`);
  }
  if (intent.applyWeak) {
    lines.push(`Inflicts ${intent.applyWeak} Redshift (−25% Attack damage dealt).`);
  }

  if (lines.length === 0) {
    lines.push(`Uses ${intent.label}.`);
  }

  return {
    enemyUid: enemy.uid,
    enemyName: enemy.name,
    label: intent.label,
    diesToBurn: false,
    burnDamage,
    perHitDamage,
    hits,
    totalDamage,
    lines,
    tooltip: `${intent.label}: ${lines.join(' ')}`,
  };
}

export interface IncomingSummary {
  totalDamage: number;
  effectiveBlock: number;
  unblockedDamage: number;
  attackingCount: number;
}

/**
 * Total incoming attack damage this turn vs. the player's effective Block at end of turn
 * (current Block + Asteroid Belt `orbitShield` + Horizon Lens burn-kill bonus if applicable).
 */
export function computeIncomingSummary(
  combat: CombatState,
  relicIds: string[] = [],
): IncomingSummary {
  let totalDamage = 0;
  let attackingCount = 0;
  let burnKills = 0;

  // Track cumulative Gravity Well if an earlier enemy applies it before a later enemy attacks
  const simPlayerStatuses: Statuses = { ...combat.statuses };

  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0) continue;
    const info = describeEnemyIntent(enemy, simPlayerStatuses);
    if (info.diesToBurn) {
      burnKills += 1;
      continue;
    }
    if (info.totalDamage > 0) {
      totalDamage += info.totalDamage;
      attackingCount += 1;
    }
    if (enemy.intent.applyVulnerable) {
      simPlayerStatuses.vulnerable += enemy.intent.applyVulnerable;
    }
    if (enemy.intent.applyWeak) {
      simPlayerStatuses.weak += enemy.intent.applyWeak;
    }
  }

  const horizonBonus = relicIds.includes('horizon_lens') ? burnKills * 6 : 0;
  const effectiveBlock = combat.block + combat.statuses.orbitShield + horizonBonus;
  const unblockedDamage = Math.max(0, totalDamage - effectiveBlock);

  return {
    totalDamage,
    effectiveBlock,
    unblockedDamage,
    attackingCount,
  };
}

/** True when ending turn would leave at least one playable card in hand while enemies still live. */
export function hasUnspentPlayableCard(combat: CombatState): boolean {
  if (!combat.enemies.some((e) => e.hp > 0)) return false;
  return combat.hand.some((c) => {
    const def = CARDS[c.defId];
    return Boolean(def && combat.energy >= cardCost(def, c.upgraded));
  });
}

/** Return the next living enemy UID in circular order (for Tab target cycling). */
export function nextLivingEnemyUid(enemies: EnemyInstance[], currentUid: string | null): string | null {
  const living = enemies.filter((e) => e.hp > 0);
  if (living.length === 0) return null;
  if (living.length === 1) return living[0].uid;
  const idx = living.findIndex((e) => e.uid === currentUid);
  return living[(idx + 1) % living.length].uid;
}
