import { describe, expect, it } from 'vitest';
import { ATLAS_UNLOCK_CARD_IDS, CARDS, EXPEDITION_LOADOUTS, REWARD_CARD_IDS } from '../content';
import {
  BASE_HAND_DRAW,
  BASE_MAX_ENERGY,
  TOTAL_FLOORS,
  availableNodeIds,
  claimRewardStardust,
  computeCardBlock,
  computeCardDamage,
  createDailyRun,
  createNewRun,
  dailyChallengeForDate,
  emptyStatuses,
  endTurn,
  enterNode,
  getAtlasSpireUnlocks,
  leaveReward,
  pickRewardCard,
  playCard,
  recordCareerProgress,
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

  it('ties Atlas case completion and mastery to Starspire loadouts, signature upgrades, and rare unlocks', () => {
    // Fresh player: only Standard Probe unlocked, no Atlas rare cards yet
    const fresh = getAtlasSpireUnlocks([], {});
    expect(fresh.unlockedLoadoutIds).toEqual(['standard']);
    expect(fresh.masteredLoadoutIds).toEqual([]);
    expect(fresh.unlockedCardIds).toEqual([]);
    for (const id of ATLAS_UNLOCK_CARD_IDS) {
      expect(REWARD_CARD_IDS).not.toContain(id);
    }

    // Solve Case 1 (1.1 & 1.2) and master both nodes across 2 math levels
    const progressed = getAtlasSpireUnlocks(['1.1', '1.2', '2.1'], {
      '1.1': ['intuition', 'class'],
      '1.2': ['class', 'deep_dive'],
      '2.1': ['class'],
    });
    expect(progressed.unlockedLoadoutIds).toEqual(['standard', 'orbital']);
    expect(progressed.masteredLoadoutIds).toEqual(['orbital']);
    expect(progressed.unlockedCardIds).toEqual(['lagrange_anchor']);

    // Launching Mastered Orbital Pilot gives Kepler's Orrery, 74 HP, and upgraded Kepler Resonance+
    const run = createNewRun(55, {
      loadoutId: 'orbital',
      unlockedCardIds: progressed.unlockedCardIds,
      mastered: true,
    });
    expect(run.loadoutId).toBe('orbital');
    expect(run.maxHp).toBe(EXPEDITION_LOADOUTS.orbital.maxHp);
    expect(run.relicIds).toEqual(['kepler_orrery']);
    expect(run.unlockedCardIds).toEqual(['lagrange_anchor']);
    const sig = run.deck.find((c) => c.defId === EXPEDITION_LOADOUTS.orbital.signatureCardId);
    expect(sig?.upgraded).toBe(true);

    // Playing Atlas-unlocked Rare cards works cleanly in combat
    let combatRun = enterNode(run, availableNodeIds(run)[0]);
    const customHand = [
      { uid: 'u-1', defId: 'lagrange_anchor', upgraded: false },
      { uid: 'u-2', defId: 'fraunhofer_prism', upgraded: false },
      { uid: 'u-3', defId: 'kepler_photometer', upgraded: false },
    ];
    combatRun = {
      ...combatRun,
      combat: {
        ...combatRun.combat!,
        energy: 5,
        hand: customHand,
      },
    };
    combatRun = playCard(combatRun, 'u-1');
    expect(combatRun.combat!.block).toBeGreaterThanOrEqual(9);
    expect(combatRun.combat!.statuses.orbitShield).toBe(2);

    combatRun = playCard(combatRun, 'u-2');
    expect(combatRun.combat!.statuses.strength).toBe(2);
    expect(combatRun.combat!.enemies.every((e) => e.statuses.burn >= 3)).toBe(true);

    combatRun = playCard(combatRun, 'u-3');
    expect(combatRun.combat!.enemies.every((e) => e.statuses.vulnerable >= 2 && e.statuses.weak >= 2)).toBe(true);
  });

  it('unlocks Case 4 & Case 5 Starspire loadouts, rare cards, and triggers Helium Flash on Turn 3', () => {
    const unlocked = getAtlasSpireUnlocks(['4.1', '4.2', '4.3', '5.1', '5.2'], {
      '4.1': ['intuition', 'class'],
      '4.2': ['class', 'deep_dive'],
      '4.3': ['intuition', 'class'],
      '5.1': ['class'],
      '5.2': ['class'],
    });
    expect(unlocked.unlockedLoadoutIds).toContain('supergiant');
    expect(unlocked.unlockedLoadoutIds).toContain('redshift');
    expect(unlocked.masteredLoadoutIds).toContain('supergiant');
    expect(unlocked.unlockedCardIds).toContain('chandrasekhar_limit');
    expect(unlocked.unlockedCardIds).toContain('hubble_horizon');

    // Red Giant Core starts with 82 Hull, Helium Flash relic, and upgraded Fusion Core+
    let run = createNewRun(88, {
      loadoutId: 'supergiant',
      unlockedCardIds: unlocked.unlockedCardIds,
      mastered: true,
    });
    expect(run.maxHp).toBe(82);
    expect(run.relicIds).toEqual(['helium_flash']);
    expect(run.deck.some((c) => c.defId === 'fusion_core' && c.upgraded)).toBe(true);

    // Enter combat and advance to Turn 3 -> Helium Flash grants +2 Radiance & +2 extra draw (7 cards)
    run = enterNode(run, availableNodeIds(run)[0]);
    expect(run.combat!.turn).toBe(1);
    run = endTurn(run); // Turn 2
    expect(run.combat!.turn).toBe(2);
    expect(run.combat!.statuses.strength).toBe(0);
    run = endTurn(run); // Turn 3
    expect(run.combat!.turn).toBe(3);
    expect(run.combat!.statuses.strength).toBe(2);
    expect(run.combat!.hand).toHaveLength(BASE_HAND_DRAW + 2);
  });

  it('unlocks Case 6 Eclipse Seer loadout and Syzygy Alignment rare power', () => {
    const unlocked = getAtlasSpireUnlocks(['6.1', '6.2', '6.3'], {
      '6.1': ['intuition', 'class'],
      '6.2': ['class', 'deep_dive'],
      '6.3': ['intuition', 'class'],
    });
    expect(unlocked.unlockedLoadoutIds).toContain('eclipse');
    expect(unlocked.masteredLoadoutIds).toContain('eclipse');
    expect(unlocked.unlockedCardIds).toContain('syzygy_alignment');

    let run = createNewRun(99, {
      loadoutId: 'eclipse',
      unlockedCardIds: unlocked.unlockedCardIds,
      mastered: true,
    });
    expect(run.relicIds).toEqual(['horizon_lens']);
    expect(run.deck.some((c) => c.defId === 'tidal_lock' && c.upgraded)).toBe(true);

    run = enterNode(run, availableNodeIds(run)[0]);
    run = {
      ...run,
      combat: {
        ...run.combat!,
        hand: [{ uid: 'syz-1', defId: 'syzygy_alignment', upgraded: false }],
      },
    };
    run = playCard(run, 'syz-1');
    expect(run.combat!.statuses.dexterity).toBe(2);
    expect(run.combat!.statuses.orbitShield).toBe(3);
  });

  it('unlocks Case 7 Tidal Voyager loadout and Goldilocks Surge rare skill', () => {
    const unlocked = getAtlasSpireUnlocks(['7.1', '7.2', '7.3'], {
      '7.1': ['intuition', 'class'],
      '7.2': ['class', 'deep_dive'],
      '7.3': ['intuition', 'class'],
    });
    expect(unlocked.unlockedLoadoutIds).toContain('tidal');
    expect(unlocked.masteredLoadoutIds).toContain('tidal');
    expect(unlocked.unlockedCardIds).toContain('goldilocks_surge');

    let run = createNewRun(107, {
      loadoutId: 'tidal',
      unlockedCardIds: unlocked.unlockedCardIds,
      mastered: true,
    });
    expect(run.maxHp).toBe(76);
    expect(run.relicIds).toEqual(['nebula_capacitor']);
    expect(run.deck.some((c) => c.defId === 'roche_limit' && c.upgraded)).toBe(true);

    run = enterNode({ ...run, hp: 60 }, availableNodeIds(run)[0]);
    const beforeEnergy = run.combat!.energy;
    run = {
      ...run,
      combat: {
        ...run.combat!,
        hand: [{ uid: 'gld-1', defId: 'goldilocks_surge', upgraded: false }],
      },
    };
    run = playCard(run, 'gld-1');
    expect(run.hp).toBe(64);
    expect(run.combat!.block).toBeGreaterThanOrEqual(10);
    expect(run.combat!.energy).toBe(beforeEnergy); // costs 1, refunds 1
    expect(run.combat!.exhaustPile.some((c) => c.uid === 'gld-1')).toBe(true);
  });

  it('unlocks Case 8 Deep-Field Observer loadout and Airy Focus rare attack', () => {
    const unlocked = getAtlasSpireUnlocks(['8.1', '8.2'], {
      '8.1': ['intuition', 'class'],
      '8.2': ['class', 'deep_dive'],
    });
    expect(unlocked.unlockedLoadoutIds).toContain('optics');
    expect(unlocked.masteredLoadoutIds).toContain('optics');
    expect(unlocked.unlockedCardIds).toContain('airy_focus');

    let run = createNewRun(108, {
      loadoutId: 'optics',
      unlockedCardIds: unlocked.unlockedCardIds,
      mastered: true,
    });
    expect(run.maxHp).toBe(74);
    expect(run.relicIds).toEqual(['spectrometer_prism']);
    expect(run.deck.some((c) => c.defId === 'dark_matter_lens' && c.upgraded)).toBe(true);

    run = enterNode(run, availableNodeIds(run)[0]);
    expect(run.combat!.statuses.strength).toBe(2); // Spectrometer Prism +2 Radiance
    const target = run.combat!.enemies[0];
    const startHp = target.hp;
    run = {
      ...run,
      combat: {
        ...run.combat!,
        hand: [{ uid: 'air-1', defId: 'airy_focus', upgraded: false }],
      },
    };
    run = playCard(run, 'air-1', target.uid);
    expect(run.combat!.enemies[0].hp).toBe(startHp - 13); // 11 base + 2 Radiance
    expect(run.combat!.enemies[0].statuses.vulnerable).toBe(2);
    expect(run.combat!.hand.length).toBe(2);
  });

  it('unlocks Case 9 Keplerian Navigator loadout and Perihelion Whip rare attack', () => {
    const unlocked = getAtlasSpireUnlocks(['9.1', '9.2', '9.3'], {
      '9.1': ['intuition', 'class'],
      '9.2': ['class', 'deep_dive'],
      '9.3': ['intuition', 'class'],
    });
    expect(unlocked.unlockedLoadoutIds).toContain('kepler');
    expect(unlocked.masteredLoadoutIds).toContain('kepler');
    expect(unlocked.unlockedCardIds).toContain('perihelion_whip');

    let run = createNewRun(109, {
      loadoutId: 'kepler',
      unlockedCardIds: unlocked.unlockedCardIds,
      mastered: true,
    });
    expect(run.maxHp).toBe(74);
    expect(run.relicIds).toEqual(['kepler_orrery']);
    expect(run.deck.some((c) => c.defId === 'kepler_resonance' && c.upgraded)).toBe(true);

    run = enterNode(run, availableNodeIds(run)[0]);
    const target = run.combat!.enemies[0];
    const startHp = target.hp;
    const beforeEnergy = run.combat!.energy;
    run = {
      ...run,
      combat: {
        ...run.combat!,
        hand: [{ uid: 'whip-1', defId: 'perihelion_whip', upgraded: false }],
      },
    };
    run = playCard(run, 'whip-1', target.uid);
    expect(run.combat!.enemies[0].hp).toBe(startHp - 12);
    expect(run.combat!.energy).toBe(beforeEnergy); // costs 1, refunds 1
    expect(run.combat!.hand.length).toBe(1); // draws 1
  });

  it('generates deterministic Daily Seeded Runs and applies Ascension 1–5 scaling and progression', () => {
    const d1 = dailyChallengeForDate('2026-12-16');
    const d2 = dailyChallengeForDate('2026-12-16');
    const dNext = dailyChallengeForDate('2026-12-17');
    expect(d1).toEqual(d2);
    expect(d1.seed).not.toBe(dNext.seed);

    const dailyRun = createDailyRun('2026-12-16');
    expect(dailyRun.dailyDate).toBe('2026-12-16');
    expect(dailyRun.seed).toBe(d1.seed);
    expect(dailyRun.loadoutId).toBe(d1.loadoutId);

    // Ascension 4: −6 Max Hull, 50 Stardust, enemies have +15% HP & +1 Radiance
    const stdRun = enterNode(createNewRun(77, { ascension: 0 }), availableNodeIds(createNewRun(77))[0]);
    const asc4 = createNewRun(77, { ascension: 4 });
    expect(asc4.maxHp).toBe(64);
    expect(asc4.stardust).toBe(50);
    const asc4Combat = enterNode(asc4, availableNodeIds(asc4)[0]);
    expect(asc4Combat.combat!.enemies[0].maxHp).toBeGreaterThan(stdRun.combat!.enemies[0].maxHp);
    expect(asc4Combat.combat!.enemies[0].statuses.strength).toBe(1);

    // Winning at Ascension 0 unlocks Ascension 1 and records seen cards & relics
    const wonStd: SpireRun = { ...createNewRun(12, { ascension: 0 }), phase: 'victory', floor: 8 };
    const careerAfterStd = recordCareerProgress({ runsPlayed: 0, wins: 0, bestFloor: 0 }, wonStd, true);
    expect(careerAfterStd.maxAscensionUnlocked).toBe(1);
    expect(careerAfterStd.seenCardIds).toContain('solar_flare');
    expect(careerAfterStd.seenRelicIds).toContain('solar_sail');

    // Winning a Daily Run increments dailyWins without advancing standard Ascension
    const wonDaily: SpireRun = { ...dailyRun, phase: 'victory', floor: 8 };
    const careerAfterDaily = recordCareerProgress(careerAfterStd, wonDaily, true);
    expect(careerAfterDaily.dailyWins).toBe(1);
    expect(careerAfterDaily.lastDailyCompletedDate).toBe('2026-12-16');
    expect(careerAfterDaily.maxAscensionUnlocked).toBe(1);
  });
});
