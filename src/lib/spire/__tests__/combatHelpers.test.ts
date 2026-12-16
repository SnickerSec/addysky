import { describe, expect, it } from 'vitest';
import {
  computeIncomingSummary,
  describeEnemyIntent,
  hasUnspentPlayableCard,
  nextLivingEnemyUid,
} from '@/lib/spire/combatHelpers';
import type { CombatState, EnemyInstance, Statuses } from '@/lib/spire/types';

function emptyStatuses(overrides: Partial<Statuses> = {}): Statuses {
  return {
    strength: 0,
    dexterity: 0,
    vulnerable: 0,
    weak: 0,
    burn: 0,
    orbitShield: 0,
    accretion: 0,
    ...overrides,
  };
}

function makeEnemy(overrides: Partial<EnemyInstance> = {}): EnemyInstance {
  return {
    uid: 'e1',
    defId: 'solar_flare',
    name: 'Solar Flare',
    subtitle: 'Coronal burst',
    tier: 'normal',
    art: 'comet',
    hp: 30,
    maxHp: 30,
    block: 0,
    statuses: emptyStatuses(),
    intentIndex: 0,
    intent: { kind: 'attack', label: 'Coronal Lash', damage: 10 },
    ...overrides,
  };
}

function makeCombat(overrides: Partial<CombatState> = {}): CombatState {
  return {
    turn: 1,
    tier: 'normal',
    energy: 3,
    maxEnergy: 3,
    block: 0,
    statuses: emptyStatuses(),
    drawPile: [],
    hand: [],
    discardPile: [],
    exhaustPile: [],
    enemies: [makeEnemy()],
    selectedTargetUid: 'e1',
    log: [],
    attacksPlayedThisCombat: 0,
    lastHitEnemyUid: null,
    lastPlayerHit: 0,
    ...overrides,
  };
}

describe('spire combatHelpers', () => {
  it('describes multi-hit enemy attacks with Radiance, Redshift, and Gravity Well', () => {
    const enemy = makeEnemy({
      statuses: emptyStatuses({ strength: 2, weak: 1 }),
      intent: { kind: 'attack', label: 'Twin Flare', damage: 8, hits: 2 },
    });
    // (8 + 2) * 0.75 = 7.5 -> 7; * 1.5 (vulnerable) = 10.5 -> 10 per hit -> 20 total
    const breakdown = describeEnemyIntent(enemy, emptyStatuses({ vulnerable: 1 }));
    expect(breakdown.diesToBurn).toBe(false);
    expect(breakdown.perHitDamage).toBe(10);
    expect(breakdown.hits).toBe(2);
    expect(breakdown.totalDamage).toBe(20);
    expect(breakdown.lines.join(' ')).toContain('10 × 2 = 20');
    expect(breakdown.lines.join(' ')).toContain('+2 Radiance');
    expect(breakdown.lines.join(' ')).toContain('−25% Redshift');
    expect(breakdown.lines.join(' ')).toContain('+50% Grav Well');
  });

  it('marks enemies that die to Solar Burn before acting as 0 incoming damage', () => {
    const enemy = makeEnemy({
      hp: 5,
      statuses: emptyStatuses({ burn: 6 }),
      intent: { kind: 'attack', label: 'Superflare', damage: 25 },
    });
    const breakdown = describeEnemyIntent(enemy, emptyStatuses());
    expect(breakdown.diesToBurn).toBe(true);
    expect(breakdown.totalDamage).toBe(0);
    expect(breakdown.lines[0]).toContain('burns out');
  });

  it('computes total incoming damage against Block, Asteroid Belt, and Horizon Lens burn kills', () => {
    const burningEnemy = makeEnemy({
      uid: 'e1',
      hp: 4,
      statuses: emptyStatuses({ burn: 5 }),
      intent: { kind: 'attack', label: 'Flare', damage: 12 },
    });
    const attacker = makeEnemy({
      uid: 'e2',
      hp: 30,
      intent: { kind: 'attack', label: 'Crush', damage: 18 },
    });
    const combat = makeCombat({
      block: 8,
      statuses: emptyStatuses({ orbitShield: 4 }),
      enemies: [burningEnemy, attacker],
    });

    // Without horizon_lens: 8 Block + 4 Belt = 12 effective Block vs 18 incoming -> 6 unblocked
    const withoutLens = computeIncomingSummary(combat, []);
    expect(withoutLens.totalDamage).toBe(18);
    expect(withoutLens.effectiveBlock).toBe(12);
    expect(withoutLens.unblockedDamage).toBe(6);
    expect(withoutLens.attackingCount).toBe(1);

    // With horizon_lens: +6 Block from burningEnemy dying to burn -> 18 effective Block -> 0 unblocked
    const withLens = computeIncomingSummary(combat, ['horizon_lens']);
    expect(withLens.effectiveBlock).toBe(18);
    expect(withLens.unblockedDamage).toBe(0);
  });

  it('detects unspent playable cards accurately', () => {
    const combatPlayable = makeCombat({
      energy: 1,
      hand: [{ uid: 'c1', defId: 'solar_flare', upgraded: false }],
    });
    expect(hasUnspentPlayableCard(combatPlayable)).toBe(true);

    const combatNoEnergy = makeCombat({
      energy: 0,
      hand: [{ uid: 'c1', defId: 'solar_flare', upgraded: false }],
    });
    expect(hasUnspentPlayableCard(combatNoEnergy)).toBe(false);
  });

  it('cycles targets cleanly across living enemies only', () => {
    const enemies = [
      makeEnemy({ uid: 'e1', hp: 10 }),
      makeEnemy({ uid: 'e2', hp: 0 }),
      makeEnemy({ uid: 'e3', hp: 15 }),
    ];
    expect(nextLivingEnemyUid(enemies, 'e1')).toBe('e3');
    expect(nextLivingEnemyUid(enemies, 'e3')).toBe('e1');
    expect(nextLivingEnemyUid(enemies, null)).toBe('e1');
  });
});
