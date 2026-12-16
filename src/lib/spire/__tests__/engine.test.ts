import { describe, expect, it } from 'vitest';
import { CARDS } from '../content';
import {
  BASE_HAND_DRAW,
  BASE_MAX_ENERGY,
  TOTAL_FLOORS,
  availableNodeIds,
  claimRewardStardust,
  computeCardBlock,
  computeCardDamage,
  createNewRun,
  emptyStatuses,
  endTurn,
  enterNode,
  leaveReward,
  pickRewardCard,
  playCard,
  resolveEventChoice,
  restHeal,
  restUpgradeCard,
  shopBuyCard,
  shopRemoveCard,
} from '../engine';
import type { SpireRun } from '../types';

describe('Starspire roguelike deckbuilder engine', () => {
  it('generates a valid 8-floor connected star map ending in a Cosmic Boss', () => {
    const run = createNewRun(42);
    expect(run.deck).toHaveLength(10);
    expect(run.relicIds).toContain('solar_sail');
    const floors = new Set(run.map.map((n) => n.floor));
    expect(floors.size).toBe(TOTAL_FLOORS);

    const bossNodes = run.map.filter((n) => n.floor === TOTAL_FLOORS);
    expect(bossNodes).toHaveLength(1);
    expect(bossNodes[0].kind).toBe('boss');

    // Every floor 1 node is available initially
    const avail = availableNodeIds(run);
    expect(avail).toHaveLength(3);
    // Every non-boss node has at least one forward path
    for (const n of run.map) {
      if (n.floor < TOTAL_FLOORS) expect(n.nextIds.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('calculates Radiance, Magnetics, Gravity Well, and Redshift modifiers accurately', () => {
    const atk = { ...emptyStatuses(), strength: 2 };
    const vuln = { ...emptyStatuses(), vulnerable: 2 };
    const weakAtk = { ...emptyStatuses(), weak: 1 };
    const dex = { ...emptyStatuses(), dexterity: 3 };

    expect(computeCardDamage(6, atk)).toBe(8);
    expect(computeCardDamage(6, atk, vuln)).toBe(12); // floor((6+2)*1.5)
    expect(computeCardDamage(8, weakAtk)).toBe(6); // floor(8*0.75)
    expect(computeCardBlock(5, dex)).toBe(8);
  });

  it('draws 5 cards, spends energy, applies damage/block, and ends turn cleanly', () => {
    let run = createNewRun(101);
    const firstNode = availableNodeIds(run)[0];
    run = enterNode(run, firstNode);
    expect(run.phase).toBe('combat');
    expect(run.combat!.hand).toHaveLength(BASE_HAND_DRAW);
    expect(run.combat!.energy).toBe(BASE_MAX_ENERGY);

    // Play a Solar Flare or Magnetosphere from hand
    const flare = run.combat!.hand.find((c) => c.defId === 'solar_flare');
    const shield = run.combat!.hand.find((c) => c.defId === 'magnetosphere');

    if (flare) {
      const targetBefore = run.combat!.enemies[0].hp;
      run = playCard(run, flare.uid);
      expect(run.combat!.energy).toBe(BASE_MAX_ENERGY - 1);
      expect(run.combat!.enemies[0].hp).toBe(targetBefore - 6);
    }
    if (shield) {
      run = playCard(run, shield.uid);
      expect(run.combat!.block).toBe(5);
    }

    const turnBefore = run.combat!.turn;
    run = endTurn(run);
    expect(run.phase).toBe('combat');
    expect(run.combat!.turn).toBe(turnBefore + 1);
    expect(run.combat!.energy).toBe(BASE_MAX_ENERGY);
    expect(run.combat!.hand).toHaveLength(BASE_HAND_DRAW);
    expect(run.combat!.block).toBe(0);
  });

  it('applies Solar Burn DoT, resolves combat victory with Solar Sail heal and rewards', () => {
    let run = createNewRun(77);
    run = enterNode(run, availableNodeIds(run)[0]);
    // Put a single low-HP enemy and give player Corona Ignition in hand
    const lowEnemy = { ...run.combat!.enemies[0], hp: 8, maxHp: 8 };
    const coronaCard = { uid: 'test-corona', defId: 'corona_ignition', upgraded: false };
    run = {
      ...run,
      hp: 50,
      combat: {
        ...run.combat!,
        enemies: [lowEnemy],
        selectedTargetUid: lowEnemy.uid,
        hand: [coronaCard],
      },
    };

    // Deal 5 dmg + apply 4 Solar Burn -> enemy has 3 HP and 4 Burn
    run = playCard(run, coronaCard.uid);
    expect(run.combat!.enemies[0].hp).toBe(3);
    expect(run.combat!.enemies[0].statuses.burn).toBe(4);

    // End turn -> Solar Burn ticks 4 dmg and kills enemy -> triggers victory + Solar Sail (+6 Hull)
    run = endTurn(run);
    expect(run.phase).toBe('reward');
    expect(run.hp).toBe(56);
    expect(run.reward).not.toBeNull();
    expect(run.reward!.cards).toHaveLength(3);

    const dustBefore = run.stardust;
    const dustGain = run.reward!.stardust;
    run = claimRewardStardust(run);
    expect(run.stardust).toBe(dustBefore + dustGain);

    const pickId = run.reward!.cards[0];
    run = pickRewardCard(run, pickId);
    expect(run.deck.some((c) => c.defId === pickId)).toBe(true);

    run = leaveReward(run);
    expect(run.phase).toBe('map');
  });

  it('supports Observatory rest heal and card upgrade', () => {
    const base: SpireRun = { ...createNewRun(9), hp: 40, phase: 'rest' };
    const healed = restHeal(base);
    expect(healed.hp).toBe(61); // 40 + round(70*0.3) = 61
    expect(healed.phase).toBe('map');

    const cardUid = base.deck[0].uid;
    const upgraded = restUpgradeCard(base, cardUid);
    expect(upgraded.deck[0].upgraded).toBe(true);
    expect(upgraded.phase).toBe('map');
  });

  it('supports Nebula Outpost shop purchasing and card removal', () => {
    const run = createNewRun(15);
    const shopNode = run.map.find((n) => n.kind === 'shop')!;
    const ready: SpireRun = {
      ...run,
      stardust: 300,
      currentNodeId: null,
      map: run.map.map((n) => (n.id === shopNode.id ? { ...n, floor: 1 } : n)),
    };
    let inShop = enterNode(ready, shopNode.id);
    expect(inShop.phase).toBe('shop');
    const deckCount = inShop.deck.length;
    const price = inShop.shop!.cards[0].price;

    inShop = shopBuyCard(inShop, 0);
    expect(inShop.deck).toHaveLength(deckCount + 1);
    expect(inShop.stardust).toBe(300 - price);
    expect(inShop.shop!.cards[0].sold).toBe(true);

    const removeUid = inShop.deck[0].uid;
    inShop = shopRemoveCard(inShop, removeUid);
    expect(inShop.deck).toHaveLength(deckCount);
    expect(inShop.shop!.removedUsed).toBe(true);
  });

  it('resolves Cosmic Anomaly events and keeps all card definitions valid', () => {
    const run: SpireRun = { ...createNewRun(22), phase: 'event', activeEventId: 'comet_harvest', eventOutcome: null };
    const after = resolveEventChoice(run, 'mine');
    expect(after.stardust).toBe(run.stardust + 70);
    expect(after.eventOutcome).toBeTruthy();

    for (const def of Object.values(CARDS)) {
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.cost).toBeGreaterThanOrEqual(0);
    }
  });
});
