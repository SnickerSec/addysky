import { hashString, isMastered, mulberry32 } from '@/lib/retentionStore';
import type { MathMode } from '@/data/curriculum';
import {
  BOSS_ENCOUNTERS,
  CARDS,
  COLLECTIBLE_RELIC_IDS,
  COSMIC_EVENTS,
  DAILY_MODIFIER_LIST,
  ELITE_ENCOUNTERS,
  ENEMIES,
  EXPEDITION_LOADOUTS,
  LOADOUT_LIST,
  MAX_ASCENSION,
  NORMAL_ENCOUNTERS,
  REWARD_CARD_IDS,
} from './content';
import type {
  CardDef,
  CardInstance,
  CombatReward,
  CombatState,
  DailyChallengeDef,
  DailyModifierId,
  EnemyInstance,
  EnemyIntent,
  EnemyTier,
  LoadoutId,
  MapNode,
  NodeKind,
  ShopInventory,
  SpireCareer,
  SpireRun,
  Statuses,
} from './types';
import { notifyProgressSaved } from '@/lib/saveEvents';

export const SPIRE_RUN_KEY = 'addysky.spire.run.v1';
export const SPIRE_CAREER_KEY = 'addysky.spire.career.v1';
export const SPIRE_SYNC_EVENT = 'addysky:spire-sync';
export const MAX_HAND_SIZE = 10;
export const BASE_HAND_DRAW = 5;
export const BASE_MAX_ENERGY = 3;
export const TOTAL_FLOORS = 8;

export function emptyStatuses(): Statuses {
  return {
    strength: 0,
    dexterity: 0,
    vulnerable: 0,
    weak: 0,
    burn: 0,
    orbitShield: 0,
    accretion: 0,
  };
}

export function cardCost(def: CardDef, upgraded: boolean): number {
  return upgraded && def.upgradedCost !== undefined ? def.upgradedCost : def.cost;
}

export function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function nextUid(run: SpireRun, prefix: string): { uid: string; uidCounter: number } {
  const uidCounter = run.uidCounter + 1;
  return { uid: `${prefix}-${uidCounter}`, uidCounter };
}

/* -------------------------------------------------------------------------- */
/*                             DAMAGE & BLOCK MATH                            */
/* -------------------------------------------------------------------------- */

export function computeCardDamage(base: number, attacker: Statuses, defender?: Statuses): number {
  let dmg = base + attacker.strength;
  if (attacker.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (defender && defender.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

export function computeCardBlock(base: number, player: Statuses): number {
  return Math.max(0, base + player.dexterity);
}

export function computeEnemyIntentDamage(intent: EnemyIntent, enemy: Statuses, player: Statuses): number {
  if (!intent.damage) return 0;
  return computeCardDamage(intent.damage, enemy, player);
}

/* -------------------------------------------------------------------------- */
/*                           STAR-MAP GENERATION                              */
/* -------------------------------------------------------------------------- */

export function generateStarMap(seed: number): MapNode[] {
  const rng = mulberry32(seed ^ 0x51a7f3);
  const nodes: MapNode[] = [];
  const byFloor: MapNode[][] = [];

  for (let floor = 1; floor <= TOTAL_FLOORS; floor++) {
    const row: MapNode[] = [];
    if (floor === TOTAL_FLOORS) {
      const boss: MapNode = { id: `f${floor}-1`, floor, col: 1, kind: 'boss', nextIds: [], visited: false };
      row.push(boss);
      nodes.push(boss);
    } else {
      const cols = floor === 1 || floor === 7 ? [0, 1, 2] : [0, 1, 2];
      for (const col of cols) {
        let kind: NodeKind = 'combat';
        if (floor === 1) {
          kind = 'combat';
        } else if (floor === 7) {
          kind = col === 1 ? 'rest' : rng() < 0.65 ? 'rest' : 'shop';
        } else if (floor === 4) {
          kind = col === 1 ? 'elite' : col === 0 ? 'rest' : 'event';
        } else if (floor === 5) {
          kind = col === 2 ? 'shop' : col === 0 ? 'elite' : 'combat';
        } else if (floor === 2) {
          const r = rng();
          kind = r < 0.55 ? 'combat' : r < 0.85 ? 'event' : 'shop';
        } else {
          const r = rng();
          kind = r < 0.4 ? 'combat' : r < 0.65 ? 'event' : r < 0.82 ? 'elite' : r < 0.92 ? 'rest' : 'shop';
        }
        const n: MapNode = { id: `f${floor}-${col}`, floor, col, kind, nextIds: [], visited: false };
        row.push(n);
        nodes.push(n);
      }
    }
    byFloor.push(row);
  }

  // Wire forward edges so every node connects to 1–2 adjacent nodes on the next floor,
  // and every node on floor f+1 has at least one incoming path.
  for (let f = 0; f < byFloor.length - 1; f++) {
    const cur = byFloor[f];
    const next = byFloor[f + 1];
    if (next.length === 1) {
      for (const n of cur) n.nextIds = [next[0].id];
      continue;
    }
    const incoming = new Set<string>();
    for (const n of cur) {
      const candidates = next.filter((m) => Math.abs(m.col - n.col) <= 1);
      const primary = candidates.find((m) => m.col === n.col) ?? candidates[0];
      const links = new Set<string>([primary.id]);
      incoming.add(primary.id);
      for (const c of candidates) {
        if (c.id !== primary.id && rng() < 0.48) {
          links.add(c.id);
          incoming.add(c.id);
        }
      }
      n.nextIds = Array.from(links);
    }
    // Guarantee reachability of every next-floor node
    for (const target of next) {
      if (!incoming.has(target.id)) {
        const parent = cur.find((p) => Math.abs(p.col - target.col) <= 1) ?? cur[0];
        parent.nextIds.push(target.id);
      }
    }
  }

  return nodes;
}

export function availableNodeIds(run: SpireRun): string[] {
  if (run.phase !== 'map') return [];
  if (!run.currentNodeId) {
    return run.map.filter((n) => n.floor === 1).map((n) => n.id);
  }
  const cur = run.map.find((n) => n.id === run.currentNodeId);
  return cur ? cur.nextIds : [];
}

/* -------------------------------------------------------------------------- */
/*                           ATLAS MASTERY UNLOCKS                            */
/* -------------------------------------------------------------------------- */

export interface AtlasSpireUnlocks {
  unlockedLoadoutIds: LoadoutId[];
  masteredLoadoutIds: LoadoutId[];
  unlockedCardIds: string[];
  masteredNodeCount: number;
}

export function getAtlasSpireUnlocks(
  completedNodeIds: string[],
  completedModes: Record<string, MathMode[]>,
): AtlasSpireUnlocks {
  const solvedSet = new Set(completedNodeIds);
  const masteredNodeCount = Object.values(completedModes).filter((modes) => isMastered(modes)).length;
  const unlockedLoadoutIds: LoadoutId[] = [];
  const masteredLoadoutIds: LoadoutId[] = [];
  const unlockedCardIds: string[] = [];

  for (const loadout of LOADOUT_LIST) {
    if (loadout.requiredNodes.length === 0) {
      unlockedLoadoutIds.push(loadout.id);
      if (masteredNodeCount >= 3) masteredLoadoutIds.push(loadout.id);
      continue;
    }
    const unlocked = loadout.requiredNodes.every((id) => solvedSet.has(id));
    if (unlocked) {
      unlockedLoadoutIds.push(loadout.id);
      if (loadout.unlockedCardId) unlockedCardIds.push(loadout.unlockedCardId);
    }
    const mastered = loadout.requiredNodes.every((id) => isMastered(completedModes[id]));
    if (mastered) masteredLoadoutIds.push(loadout.id);
  }

  return { unlockedLoadoutIds, masteredLoadoutIds, unlockedCardIds, masteredNodeCount };
}

export interface CreateRunOptions {
  loadoutId?: LoadoutId;
  unlockedCardIds?: string[];
  mastered?: boolean;
  ascension?: number;
  dailyDate?: string;
  dailyModifier?: DailyModifierId;
}

/** Deterministic shared Daily Seeded Run configuration for a given YYYY-MM-DD local date key. */
export function dailyChallengeForDate(dayKey: string): DailyChallengeDef {
  const rng = mulberry32(hashString(`spire-daily:${dayKey}`));
  const seed = (hashString(`spire-daily-seed:${dayKey}`) & 0x7fffffff) || 1;
  const loadout = LOADOUT_LIST[Math.floor(rng() * LOADOUT_LIST.length)];
  const modifier = DAILY_MODIFIER_LIST[Math.floor(rng() * DAILY_MODIFIER_LIST.length)];
  return {
    dateKey: dayKey,
    seed,
    loadoutId: loadout.id,
    modifier,
  };
}

/** Launch today's deterministic Daily Seeded Climb (any player can try today's featured loadout). */
export function createDailyRun(dayKey: string, unlockedCardIds: string[] = []): SpireRun {
  const daily = dailyChallengeForDate(dayKey);
  const loadout = EXPEDITION_LOADOUTS[daily.loadoutId];
  const dailyUnlocked = loadout.unlockedCardId
    ? Array.from(new Set([...unlockedCardIds, loadout.unlockedCardId]))
    : unlockedCardIds;
  return createNewRun(daily.seed, {
    loadoutId: daily.loadoutId,
    unlockedCardIds: dailyUnlocked,
    ascension: 0,
    dailyDate: daily.dateKey,
    dailyModifier: daily.modifier.id,
  });
}

/* -------------------------------------------------------------------------- */
/*                               RUN LIFECYCLE                                */
/* -------------------------------------------------------------------------- */

export function createNewRun(seed: number = Date.now() & 0x7fffffff, options: CreateRunOptions = {}): SpireRun {
  const loadoutId: LoadoutId = options.loadoutId && EXPEDITION_LOADOUTS[options.loadoutId] ? options.loadoutId : 'standard';
  const loadout = EXPEDITION_LOADOUTS[loadoutId];
  const ascension = Math.max(0, Math.min(MAX_ASCENSION, Math.round(options.ascension ?? 0)));
  const dailyModifier = options.dailyModifier;
  const unlockedCardIds = Array.from(
    new Set((options.unlockedCardIds ?? []).filter((id) => Boolean(CARDS[id]) && CARDS[id].rarity !== 'starter')),
  );

  let uidCounter = 0;
  let upgradedSignature = false;
  let deck: CardInstance[] = loadout.deckIds.map((defId) => {
    uidCounter += 1;
    const upgradeNow = Boolean(options.mastered && !upgradedSignature && defId === loadout.signatureCardId);
    if (upgradeNow) upgradedSignature = true;
    return { uid: `c-${uidCounter}`, defId, upgraded: upgradeNow };
  });

  if (dailyModifier === 'upgraded_arsenal') {
    const rng = mulberry32(hashString(`daily-upg:${seed}`));
    const indices = deck.map((_, i) => i).filter((i) => !deck[i].upgraded);
    const picks = shuffle(indices, rng).slice(0, 2);
    deck = deck.map((c, i) => (picks.includes(i) ? { ...c, upgraded: true } : c));
  }

  let maxHp = loadout.maxHp;
  if (ascension >= 2) maxHp = Math.max(40, maxHp - 6);
  if (dailyModifier === 'fragile_hull') maxHp = Math.max(40, maxHp - 10);

  let stardust = ascension >= 4 ? 50 : 75;
  if (dailyModifier === 'binary_surge') stardust = 120;

  return {
    seed,
    loadoutId,
    ascension,
    ...(options.dailyDate ? { dailyDate: options.dailyDate } : {}),
    ...(dailyModifier ? { dailyModifier } : {}),
    unlockedCardIds,
    phase: 'map',
    floor: 0,
    hp: maxHp,
    maxHp,
    stardust,
    deck,
    relicIds: [loadout.starterRelicId],
    map: generateStarMap(seed),
    currentNodeId: null,
    combat: null,
    reward: null,
    activeEventId: null,
    eventOutcome: null,
    shop: null,
    combatsWon: 0,
    cardsPlayed: 0,
    totalXpEarned: 0,
    totalGemsEarned: 0,
    uidCounter,
  };
}

function drawCards(
  combat: CombatState,
  count: number,
  rng: () => number,
): { drawPile: CardInstance[]; hand: CardInstance[]; discardPile: CardInstance[] } {
  let drawPile = [...combat.drawPile];
  const hand = [...combat.hand];
  let discardPile = [...combat.discardPile];

  for (let i = 0; i < count; i++) {
    if (hand.length >= MAX_HAND_SIZE) break;
    if (drawPile.length === 0) {
      if (discardPile.length === 0) break;
      drawPile = shuffle(discardPile, rng);
      discardPile = [];
    }
    const next = drawPile.pop();
    if (next) hand.push(next);
  }
  return { drawPile, hand, discardPile };
}

function spawnEncounter(run: SpireRun, tier: EnemyTier, floor: number): { enemies: EnemyInstance[]; uidCounter: number } {
  const rng = mulberry32(hashString(`enc:${run.seed}:${floor}:${tier}:${run.combatsWon}`));
  const pool = tier === 'boss' ? BOSS_ENCOUNTERS : tier === 'elite' ? ELITE_ENCOUNTERS : NORMAL_ENCOUNTERS;
  const ids = pool[Math.floor(rng() * pool.length)];
  const asc = run.ascension ?? 0;
  // Gentle HP scaling on deeper floors + Ascension & Daily Modifier scaling
  let hpScale = tier === 'normal' ? 1 + Math.max(0, floor - 1) * 0.08 : 1;
  if (asc >= 1 && tier !== 'boss') hpScale *= 1.15;
  if (asc >= 5 && tier === 'boss') hpScale *= 1.25;
  if (run.dailyModifier === 'supercharged') hpScale *= 1.12;

  const bonusEnemyStrength = (asc >= 3 ? 1 : 0) + (asc >= 5 && tier === 'boss' ? 1 : 0);

  let uidCounter = run.uidCounter;
  const enemies: EnemyInstance[] = ids.map((id) => {
    const def = ENEMIES[id];
    uidCounter += 1;
    const maxHp = Math.round(def.maxHp * hpScale);
    const enemyStatuses = emptyStatuses();
    if (bonusEnemyStrength > 0) enemyStatuses.strength += bonusEnemyStrength;
    return {
      uid: `e-${uidCounter}`,
      defId: def.id,
      name: def.name,
      subtitle: def.subtitle,
      tier: def.tier,
      art: def.art,
      hp: maxHp,
      maxHp,
      block: 0,
      statuses: enemyStatuses,
      intentIndex: 0,
      intent: def.intents[0],
    };
  });
  return { enemies, uidCounter };
}

function startCombat(run: SpireRun, tier: EnemyTier, floor: number): SpireRun {
  const rng = mulberry32(hashString(`combat:${run.seed}:${floor}:${run.combatsWon}`));
  const { enemies, uidCounter } = spawnEncounter(run, tier, floor);
  const statuses = emptyStatuses();
  if (run.relicIds.includes('spectrometer_prism')) statuses.strength += 2;
  if (run.dailyModifier === 'supercharged') statuses.strength += 1;
  const startBlock = run.relicIds.includes('magnetar_core') ? 10 : 0;
  const startEnergy = BASE_MAX_ENERGY + (run.relicIds.includes('kepler_orrery') ? 1 : 0);
  const initialDrawCount =
    BASE_HAND_DRAW +
    (run.relicIds.includes('binary_stabilizer') ? 2 : 0) +
    (run.dailyModifier === 'binary_surge' ? 1 : 0);

  const initialCombat: CombatState = {
    tier,
    turn: 1,
    energy: startEnergy,
    maxEnergy: BASE_MAX_ENERGY,
    block: startBlock,
    statuses,
    drawPile: shuffle(run.deck, rng),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    enemies,
    selectedTargetUid: enemies[0]?.uid ?? null,
    attacksPlayedThisCombat: 0,
    log: [`Encountered ${enemies.map((e) => e.name).join(' & ')}.`],
    lastHitEnemyUid: null,
    lastPlayerHit: 0,
  };
  const drawn = drawCards(initialCombat, initialDrawCount, rng);
  return {
    ...run,
    phase: 'combat',
    floor,
    uidCounter,
    combat: { ...initialCombat, ...drawn },
    reward: null,
    activeEventId: null,
    eventOutcome: null,
    shop: null,
  };
}

function activeRewardPool(unlockedCardIds?: string[]): string[] {
  if (!unlockedCardIds || unlockedCardIds.length === 0) return REWARD_CARD_IDS;
  const extra = unlockedCardIds.filter((id) => Boolean(CARDS[id]) && !REWARD_CARD_IDS.includes(id));
  return extra.length > 0 ? [...REWARD_CARD_IDS, ...extra] : REWARD_CARD_IDS;
}

function pickDistinctCards(rng: () => number, count: number, boostRare = false, unlockedCardIds?: string[]): string[] {
  const pool = activeRewardPool(unlockedCardIds);
  const commons = pool.filter((id) => CARDS[id].rarity === 'common');
  const uncommons = pool.filter((id) => CARDS[id].rarity === 'uncommon');
  const rares = pool.filter((id) => CARDS[id].rarity === 'rare');
  const picked: string[] = [];
  let guard = 0;
  while (picked.length < count && guard < 40) {
    guard++;
    const roll = rng();
    const bucket =
      roll < (boostRare ? 0.35 : 0.14)
        ? rares
        : roll < (boostRare ? 0.78 : 0.56)
          ? uncommons
          : commons;
    const id = bucket[Math.floor(rng() * bucket.length)];
    if (!picked.includes(id)) picked.push(id);
  }
  return picked;
}

function pickNewRelic(owned: string[], rng: () => number): string | null {
  const available = COLLECTIBLE_RELIC_IDS.filter((id) => !owned.includes(id));
  if (available.length === 0) return null;
  return available[Math.floor(rng() * available.length)];
}

function buildShop(run: SpireRun, floor: number): ShopInventory {
  const rng = mulberry32(hashString(`shop:${run.seed}:${floor}`));
  const priceScale = (run.ascension ?? 0) >= 4 ? 1.15 : 1;
  const cardIds = pickDistinctCards(rng, 4, floor >= 5, run.unlockedCardIds);
  const cards = cardIds.map((defId) => {
    const r = CARDS[defId].rarity;
    const basePrice = r === 'rare' ? 115 : r === 'uncommon' ? 75 : 50;
    const price = Math.round((basePrice + Math.floor(rng() * 15)) * priceScale);
    return { defId, price, sold: false };
  });
  const relicId = pickNewRelic(run.relicIds, rng);
  return {
    cards,
    relic: relicId ? { id: relicId, price: Math.round(120 * priceScale), sold: false } : null,
    removePrice: Math.round(60 * priceScale),
    removedUsed: false,
  };
}

export function enterNode(run: SpireRun, nodeId: string): SpireRun {
  if (!availableNodeIds(run).includes(nodeId)) return run;
  const node = run.map.find((n) => n.id === nodeId);
  if (!node) return run;
  const map = run.map.map((n) => (n.id === nodeId ? { ...n, visited: true } : n));
  const base: SpireRun = { ...run, map, currentNodeId: nodeId, floor: node.floor };

  if (node.kind === 'combat') return startCombat(base, 'normal', node.floor);
  if (node.kind === 'elite') return startCombat(base, 'elite', node.floor);
  if (node.kind === 'boss') return startCombat(base, 'boss', node.floor);
  if (node.kind === 'rest') return { ...base, phase: 'rest' };
  if (node.kind === 'shop') return { ...base, phase: 'shop', shop: buildShop(base, node.floor) };

  // Cosmic Anomaly event
  const rng = mulberry32(hashString(`event:${run.seed}:${node.floor}:${nodeId}`));
  const ev = COSMIC_EVENTS[Math.floor(rng() * COSMIC_EVENTS.length)];
  return { ...base, phase: 'event', activeEventId: ev.id, eventOutcome: null };
}

/* -------------------------------------------------------------------------- */
/*                               COMBAT ACTIONS                               */
/* -------------------------------------------------------------------------- */

export function selectTarget(run: SpireRun, enemyUid: string): SpireRun {
  if (!run.combat) return run;
  const target = run.combat.enemies.find((e) => e.uid === enemyUid && e.hp > 0);
  if (!target) return run;
  return { ...run, combat: { ...run.combat, selectedTargetUid: enemyUid } };
}

function applyDamageToEnemy(enemy: EnemyInstance, rawDamage: number): { enemy: EnemyInstance; hpLost: number } {
  const blocked = Math.min(enemy.block, rawDamage);
  const hpLost = Math.max(0, rawDamage - blocked);
  return {
    enemy: { ...enemy, block: enemy.block - blocked, hp: Math.max(0, enemy.hp - hpLost) },
    hpLost,
  };
}

function finalizeCombatVictory(run: SpireRun, combat: CombatState): SpireRun {
  const rng = mulberry32(hashString(`reward:${run.seed}:${run.floor}:${run.combatsWon}`));
  const healedHp = run.relicIds.includes('solar_sail') ? Math.min(run.maxHp, run.hp + 6) : run.hp;
  const combatsWon = run.combatsWon + 1;

  const ascBonus = 1 + (run.ascension ?? 0) * 0.1;
  const dailyBonus = run.dailyModifier === 'fragile_hull' ? 1.5 : 1;

  if (combat.tier === 'boss') {
    const xpAwarded = Math.round(120 * ascBonus * dailyBonus);
    const gemsAwarded = Math.round(30 * dailyBonus);
    return {
      ...run,
      phase: 'victory',
      hp: healedHp,
      combat: null,
      combatsWon,
      totalXpEarned: run.totalXpEarned + xpAwarded,
      totalGemsEarned: run.totalGemsEarned + gemsAwarded,
      reward: {
        stardust: 0,
        cards: [],
        relicId: null,
        xpAwarded,
        gemsAwarded,
        cardPicked: true,
        relicClaimed: true,
        stardustClaimed: true,
      },
    };
  }

  const isElite = combat.tier === 'elite';
  const stardust = isElite ? 55 + Math.floor(rng() * 18) : 28 + Math.floor(rng() * 14);
  const cards = pickDistinctCards(rng, 3, isElite, run.unlockedCardIds);
  const relicId = isElite ? pickNewRelic(run.relicIds, rng) : null;
  const xpAwarded = Math.round((isElite ? 45 : 20) * ascBonus * dailyBonus);
  const gemsAwarded = Math.round((isElite ? 12 : 4) * dailyBonus);

  const reward: CombatReward = {
    stardust,
    cards,
    relicId,
    xpAwarded,
    gemsAwarded,
    cardPicked: false,
    relicClaimed: !relicId,
    stardustClaimed: false,
  };
  return {
    ...run,
    phase: 'reward',
    hp: healedHp,
    combat: null,
    reward,
    combatsWon,
    totalXpEarned: run.totalXpEarned + xpAwarded,
    totalGemsEarned: run.totalGemsEarned + gemsAwarded,
  };
}

export function playCard(run: SpireRun, cardUid: string, explicitTargetUid?: string): SpireRun {
  if (run.phase !== 'combat' || !run.combat) return run;
  const c = run.combat;
  const cardIdx = c.hand.findIndex((x) => x.uid === cardUid);
  if (cardIdx === -1) return run;
  const card = c.hand[cardIdx];
  const def = CARDS[card.defId];
  const cost = cardCost(def, card.upgraded);
  if (c.energy < cost) return run;

  const livingEnemies = c.enemies.filter((e) => e.hp > 0);
  if (livingEnemies.length === 0) return run;

  let targetUid = explicitTargetUid ?? c.selectedTargetUid;
  if (def.target === 'enemy') {
    if (!targetUid || !livingEnemies.some((e) => e.uid === targetUid)) {
      targetUid = livingEnemies[0].uid;
    }
  }

  const eff = card.upgraded ? def.upgraded : def.base;
  const rng = mulberry32(hashString(`play:${run.seed}:${run.floor}:${c.turn}:${run.cardsPlayed}:${cardUid}`));

  let energy = c.energy - cost + (eff.energy ?? 0);
  let block = c.block;
  let hp = run.hp;
  const statuses: Statuses = { ...c.statuses };
  let enemies = c.enemies.map((e) => ({ ...e, statuses: { ...e.statuses } }));
  const hand = c.hand.filter((x) => x.uid !== cardUid);
  const discardPile = [...c.discardPile];
  const exhaustPile = [...c.exhaustPile];
  let drawPile = [...c.drawPile];
  let attacksPlayedThisCombat = c.attacksPlayedThisCombat;
  const log = [...c.log];
  let lastHitEnemyUid: string | null = null;
  let bonusDraws = eff.draw ?? 0;

  // Player defense & healing
  if (eff.block !== undefined) {
    block += computeCardBlock(eff.block, statuses);
  }
  if (eff.heal) {
    hp = Math.min(run.maxHp, hp + eff.heal);
  }

  // Player powers/buffs
  if (eff.gainStrength) statuses.strength += eff.gainStrength;
  if (eff.gainDexterity) statuses.dexterity += eff.gainDexterity;
  if (eff.gainOrbitShield) statuses.orbitShield += eff.gainOrbitShield;
  if (eff.gainAccretion) statuses.accretion += eff.gainAccretion;

  // Nebula Capacitor relic: every 3rd Attack grants +1 Energy
  if (def.type === 'attack') {
    attacksPlayedThisCombat += 1;
    if (run.relicIds.includes('nebula_capacitor') && attacksPlayedThisCombat % 3 === 0) {
      energy += 1;
      log.push('Nebula Capacitor pulsed: +1 Energy!');
    }
  }

  // Resolve enemy-targeted effects
  const targets =
    def.target === 'all_enemies'
      ? enemies.filter((e) => e.hp > 0)
      : def.target === 'enemy'
        ? enemies.filter((e) => e.uid === targetUid && e.hp > 0)
        : [];

  const burnBonus = run.relicIds.includes('wien_thermometer') ? 2 : 0;
  let enemiesKilledThisCard = 0;

  for (const tgt of targets) {
    const idx = enemies.findIndex((e) => e.uid === tgt.uid);
    let e = enemies[idx];
    const wasAlive = e.hp > 0;

    if (eff.damageEqualsBlock || eff.damage !== undefined) {
      const hits = eff.hits ?? 1;
      const baseDmg = eff.damageEqualsBlock
        ? block
        : (eff.damage ?? 0) + (eff.bonusIfBurn && e.statuses.burn > 0 ? eff.bonusIfBurn : 0);
      for (let h = 0; h < hits; h++) {
        if (e.hp <= 0) break;
        const dmg = computeCardDamage(baseDmg, statuses, e.statuses);
        const res = applyDamageToEnemy(e, dmg);
        e = res.enemy;
        lastHitEnemyUid = e.uid;
      }
    }

    if (e.hp > 0) {
      if (eff.applyVulnerable) e.statuses.vulnerable += eff.applyVulnerable;
      if (eff.applyWeak) e.statuses.weak += eff.applyWeak;
      if (eff.applyBurn) e.statuses.burn += eff.applyBurn + burnBonus;
      if (eff.doubleBurn && e.statuses.burn > 0) e.statuses.burn *= 2;
    }

    if (wasAlive && e.hp <= 0) {
      enemiesKilledThisCard += 1;
      log.push(`${e.name} collapsed!`);
    }
    enemies[idx] = e;
  }

  // Horizon Lens relic: gain 6 Block & draw 1 card per defeated enemy
  if (enemiesKilledThisCard > 0 && run.relicIds.includes('horizon_lens')) {
    block += 6 * enemiesKilledThisCard;
    bonusDraws += enemiesKilledThisCard;
    log.push(`Horizon Lens triggered: +${6 * enemiesKilledThisCard} Block & draw ${enemiesKilledThisCard}.`);
  }

  // Place played card into discard or exhaust (Power cards stay active out of piles)
  if (def.type === 'power') {
    exhaustPile.push(card);
  } else if (def.exhaust) {
    exhaustPile.push(card);
  } else {
    discardPile.push(card);
  }

  log.push(`Played ${def.name}${card.upgraded ? '+' : ''}.`);

  let nextCombat: CombatState = {
    ...c,
    energy,
    block,
    statuses,
    enemies,
    hand,
    drawPile,
    discardPile,
    exhaustPile,
    attacksPlayedThisCombat,
    lastHitEnemyUid,
    log: log.slice(-24),
  };

  // Update selected target if current one died
  const nextAlive = nextCombat.enemies.find((e) => e.hp > 0);
  if (!nextAlive) {
    return finalizeCombatVictory({ ...run, hp, cardsPlayed: run.cardsPlayed + 1 }, nextCombat);
  }
  if (!nextCombat.enemies.some((e) => e.uid === nextCombat.selectedTargetUid && e.hp > 0)) {
    nextCombat = { ...nextCombat, selectedTargetUid: nextAlive.uid };
  }

  if (bonusDraws > 0) {
    const drawn = drawCards(nextCombat, bonusDraws, rng);
    nextCombat = { ...nextCombat, ...drawn };
  }

  return {
    ...run,
    hp,
    cardsPlayed: run.cardsPlayed + 1,
    combat: nextCombat,
  };
}

export function endTurn(run: SpireRun): SpireRun {
  if (run.phase !== 'combat' || !run.combat) return run;
  const c = run.combat;
  const rng = mulberry32(hashString(`turn:${run.seed}:${run.floor}:${c.turn}`));

  let playerBlock = c.block + c.statuses.orbitShield;
  let hp = run.hp;
  const playerStatuses: Statuses = { ...c.statuses };
  const log = [...c.log];
  let totalPlayerDamage = 0;

  // Discard remaining hand
  const discardPile = [...c.discardPile, ...c.hand];
  const enemies = c.enemies.map((e) => ({ ...e, statuses: { ...e.statuses } }));

  // Enemy turn resolution
  for (let i = 0; i < enemies.length; i++) {
    let e = enemies[i];
    if (e.hp <= 0) continue;

    // Reset enemy's previous turn block
    e.block = 0;

    // Solar Burn ticks before enemy acts (ignores block)
    if (e.statuses.burn > 0) {
      const burnDmg = e.statuses.burn;
      e.hp = Math.max(0, e.hp - burnDmg);
      e.statuses.burn = Math.max(0, e.statuses.burn - 1);
      log.push(`${e.name} took ${burnDmg} Solar Burn.`);
      if (e.hp <= 0) {
        log.push(`${e.name} burned out!`);
        if (run.relicIds.includes('horizon_lens')) {
          playerBlock += 6;
        }
        enemies[i] = e;
        continue;
      }
    }

    // Execute intent
    const intent = e.intent;
    if (intent.block) {
      e.block += intent.block;
    }
    if (intent.gainStrength) {
      e.statuses.strength += intent.gainStrength;
      log.push(`${e.name} used ${intent.label} (+${intent.gainStrength} Radiance).`);
    }
    if (intent.damage) {
      const hits = intent.hits ?? 1;
      let dealt = 0;
      for (let h = 0; h < hits; h++) {
        const raw = computeEnemyIntentDamage(intent, e.statuses, playerStatuses);
        const absorbed = Math.min(playerBlock, raw);
        const through = Math.max(0, raw - absorbed);
        playerBlock -= absorbed;
        hp = Math.max(0, hp - through);
        dealt += through;
      }
      totalPlayerDamage += dealt;
      log.push(`${e.name} used ${intent.label}${dealt > 0 ? ` (−${dealt} Hull)` : ' (Blocked!)'}.`);
    }
    if (intent.applyVulnerable) {
      playerStatuses.vulnerable += intent.applyVulnerable;
      log.push(`${e.name} inflicted ${intent.applyVulnerable} Gravity Well.`);
    }
    if (intent.applyWeak) {
      playerStatuses.weak += intent.applyWeak;
      log.push(`${e.name} inflicted ${intent.applyWeak} Redshift.`);
    }

    // Decay enemy debuffs & cycle to next intent
    if (e.statuses.vulnerable > 0) e.statuses.vulnerable -= 1;
    if (e.statuses.weak > 0) e.statuses.weak -= 1;
    const def = ENEMIES[e.defId];
    const nextIdx = (e.intentIndex + 1) % def.intents.length;
    e.intentIndex = nextIdx;
    e.intent = def.intents[nextIdx];
    enemies[i] = e;
  }

  // Did all enemies die from Solar Burn?
  if (enemies.every((e) => e.hp <= 0)) {
    return finalizeCombatVictory({ ...run, hp }, { ...c, enemies, hand: [], discardPile, log: log.slice(-24) });
  }

  // Did the player fall?
  if (hp <= 0) {
    return {
      ...run,
      hp: 0,
      phase: 'defeat',
      combat: { ...c, enemies, hand: [], discardPile, block: 0, lastPlayerHit: totalPlayerDamage, log: log.slice(-24) },
    };
  }

  // Start of player's next turn
  const nextTurn = c.turn + 1;
  if (playerStatuses.vulnerable > 0) playerStatuses.vulnerable -= 1;
  if (playerStatuses.weak > 0) playerStatuses.weak -= 1;
  if (playerStatuses.accretion > 0) {
    playerStatuses.strength += playerStatuses.accretion;
    log.push(`Accretion Disk: +${playerStatuses.accretion} Radiance.`);
  }
  let extraDraw = 0;
  if (nextTurn === 3 && run.relicIds.includes('helium_flash')) {
    playerStatuses.strength += 2;
    extraDraw += 2;
    log.push('Helium Flash ignited: +2 Radiance & draw 2 extra cards!');
  }

  const nextSelected = enemies.some((e) => e.uid === c.selectedTargetUid && e.hp > 0)
    ? c.selectedTargetUid
    : (enemies.find((e) => e.hp > 0)?.uid ?? null);

  const preDraw: CombatState = {
    ...c,
    turn: nextTurn,
    energy: c.maxEnergy,
    block: 0,
    statuses: playerStatuses,
    hand: [],
    discardPile,
    enemies,
    selectedTargetUid: nextSelected,
    lastHitEnemyUid: null,
    lastPlayerHit: totalPlayerDamage,
    log: log.slice(-24),
  };
  const drawn = drawCards(preDraw, BASE_HAND_DRAW + extraDraw, rng);

  return {
    ...run,
    hp,
    combat: { ...preDraw, ...drawn },
  };
}

/* -------------------------------------------------------------------------- */
/*                         REWARDS, REST, SHOP, EVENTS                        */
/* -------------------------------------------------------------------------- */

function grantRelic(run: SpireRun, relicId: string): SpireRun {
  if (run.relicIds.includes(relicId)) return run;
  let next: SpireRun = { ...run, relicIds: [...run.relicIds, relicId] };
  if (relicId === 'dyson_fragment') {
    next = { ...next, maxHp: next.maxHp + 15, hp: Math.min(next.maxHp + 15, next.hp + 15) };
  }
  return next;
}

export function claimRewardStardust(run: SpireRun): SpireRun {
  if (!run.reward || run.reward.stardustClaimed) return run;
  return {
    ...run,
    stardust: run.stardust + run.reward.stardust,
    reward: { ...run.reward, stardustClaimed: true },
  };
}

export function claimRewardRelic(run: SpireRun): SpireRun {
  if (!run.reward || run.reward.relicClaimed || !run.reward.relicId) return run;
  const withRelic = grantRelic(run, run.reward.relicId);
  return {
    ...withRelic,
    reward: { ...run.reward, relicClaimed: true },
  };
}

export function pickRewardCard(run: SpireRun, defId: string): SpireRun {
  if (!run.reward || run.reward.cardPicked || !run.reward.cards.includes(defId)) return run;
  const { uid, uidCounter } = nextUid(run, 'c');
  return {
    ...run,
    uidCounter,
    deck: [...run.deck, { uid, defId, upgraded: false }],
    reward: { ...run.reward, cardPicked: true },
  };
}

export function leaveReward(run: SpireRun): SpireRun {
  if (run.phase !== 'reward') return run;
  let next = run;
  if (next.reward && !next.reward.stardustClaimed) next = claimRewardStardust(next);
  if (next.reward && !next.reward.relicClaimed && next.reward.relicId) next = claimRewardRelic(next);
  return { ...next, phase: 'map', reward: null };
}

export function restHeal(run: SpireRun): SpireRun {
  if (run.phase !== 'rest') return run;
  const amount = Math.round(run.maxHp * 0.3);
  return { ...run, hp: Math.min(run.maxHp, run.hp + amount), phase: 'map' };
}

export function restUpgradeCard(run: SpireRun, cardUid: string): SpireRun {
  if (run.phase !== 'rest') return run;
  const target = run.deck.find((c) => c.uid === cardUid && !c.upgraded);
  if (!target) return run;
  return {
    ...run,
    deck: run.deck.map((c) => (c.uid === cardUid ? { ...c, upgraded: true } : c)),
    phase: 'map',
  };
}

export function shopBuyCard(run: SpireRun, index: number): SpireRun {
  if (run.phase !== 'shop' || !run.shop) return run;
  const item = run.shop.cards[index];
  if (!item || item.sold || run.stardust < item.price) return run;
  const { uid, uidCounter } = nextUid(run, 'c');
  return {
    ...run,
    uidCounter,
    stardust: run.stardust - item.price,
    deck: [...run.deck, { uid, defId: item.defId, upgraded: false }],
    shop: {
      ...run.shop,
      cards: run.shop.cards.map((c, i) => (i === index ? { ...c, sold: true } : c)),
    },
  };
}

export function shopBuyRelic(run: SpireRun): SpireRun {
  if (run.phase !== 'shop' || !run.shop?.relic) return run;
  const r = run.shop.relic;
  if (r.sold || run.stardust < r.price) return run;
  const withRelic = grantRelic({ ...run, stardust: run.stardust - r.price }, r.id);
  return {
    ...withRelic,
    shop: { ...run.shop, relic: { ...r, sold: true } },
  };
}

export function shopRemoveCard(run: SpireRun, cardUid: string): SpireRun {
  if (run.phase !== 'shop' || !run.shop || run.shop.removedUsed) return run;
  if (run.stardust < run.shop.removePrice || run.deck.length <= 5) return run;
  if (!run.deck.some((c) => c.uid === cardUid)) return run;
  return {
    ...run,
    stardust: run.stardust - run.shop.removePrice,
    deck: run.deck.filter((c) => c.uid !== cardUid),
    shop: { ...run.shop, removedUsed: true },
  };
}

export function leaveShop(run: SpireRun): SpireRun {
  if (run.phase !== 'shop') return run;
  return { ...run, phase: 'map', shop: null };
}

function upgradeRandomCards(deck: CardInstance[], count: number, rng: () => number): { deck: CardInstance[]; upgradedNames: string[] } {
  const upgradable = deck.filter((c) => !c.upgraded);
  const picks = shuffle(upgradable, rng).slice(0, count);
  const pickUids = new Set(picks.map((p) => p.uid));
  const nextDeck = deck.map((c) => (pickUids.has(c.uid) ? { ...c, upgraded: true } : c));
  return { deck: nextDeck, upgradedNames: picks.map((p) => `${CARDS[p.defId].name}+`) };
}

export function resolveEventChoice(run: SpireRun, choiceId: string): SpireRun {
  if (run.phase !== 'event' || !run.activeEventId || run.eventOutcome) return run;
  const rng = mulberry32(hashString(`evres:${run.seed}:${run.floor}:${run.activeEventId}:${choiceId}`));
  let next = { ...run };
  let outcome = '';

  switch (`${run.activeEventId}:${choiceId}`) {
    case 'dying_red_giant:harvest': {
      next.hp = Math.max(1, next.hp - 10);
      const relicId = pickNewRelic(next.relicIds, rng);
      if (relicId) {
        next = grantRelic(next, relicId);
        outcome = `Thermal surge scorched 10 Hull, but you recovered a Cosmic Relic!`;
      } else {
        next.stardust += 80;
        outcome = 'Thermal surge scorched 10 Hull — you salvaged 80 Stardust.';
      }
      break;
    }
    case 'dying_red_giant:calibrate': {
      const res = upgradeRandomCards(next.deck, 1, rng);
      next.deck = res.deck;
      outcome = res.upgradedNames.length
        ? `Spectral calibration upgraded ${res.upgradedNames.join(', ')}!`
        : 'All cards are already calibrated — gained 35 Stardust instead.';
      if (!res.upgradedNames.length) next.stardust += 35;
      break;
    }
    case 'dying_red_giant:drift':
      next.stardust += 45;
      outcome = 'You safely skimmed the stellar wind for +45 Stardust.';
      break;

    case 'dyson_relay:repair':
      next.hp = Math.min(next.maxHp, next.hp + 20);
      outcome = 'Nanite drones patched your plating (+20 Hull).';
      break;
    case 'dyson_relay:overcharge':
      next.maxHp += 8;
      next.hp = Math.min(next.maxHp, next.hp + 8);
      outcome = 'Core capacitor reinforced your frame (+8 Max Hull, +8 Hull).';
      break;
    case 'dyson_relay:salvage': {
      next.hp = Math.max(1, next.hp - 6);
      const rares = activeRewardPool(next.unlockedCardIds).filter((id) => CARDS[id].rarity === 'rare');
      const defId = rares[Math.floor(rng() * rares.length)];
      const { uid, uidCounter } = nextUid(next, 'c');
      next.uidCounter = uidCounter;
      next.deck = [...next.deck, { uid, defId, upgraded: false }];
      outcome = `Arc discharge cost 6 Hull, but you added ${CARDS[defId].name} (Rare) to your deck!`;
      break;
    }

    case 'comet_harvest:mine':
      next.stardust += 70;
      outcome = 'Rich cometary ice yielded +70 Stardust.';
      break;
    case 'comet_harvest:jettison': {
      const basic = next.deck.find((c) => c.defId === 'solar_flare' || c.defId === 'magnetosphere');
      if (basic && next.deck.length > 5) {
        next.deck = next.deck.filter((c) => c.uid !== basic.uid);
        outcome = `Jettisoned ${CARDS[basic.defId].name} — your deck draws tighter now.`;
      } else {
        next.stardust += 40;
        outcome = 'Your deck is already lean — collected +40 Stardust instead.';
      }
      break;
    }
    case 'comet_harvest:collect':
      next.hp = Math.min(next.maxHp, next.hp + 14);
      outcome = 'Cryo-coolant restored +14 Hull.';
      break;

    case 'gravitational_lens:focus': {
      next.hp = Math.max(1, next.hp - 8);
      const res = upgradeRandomCards(next.deck, 2, rng);
      next.deck = res.deck;
      outcome = res.upgradedNames.length
        ? `Tidal stress cost 8 Hull, upgrading ${res.upgradedNames.join(' & ')}!`
        : 'All cards already upgraded — gained +60 Stardust.';
      if (!res.upgradedNames.length) next.stardust += 60;
      break;
    }
    case 'gravitational_lens:chart':
      next.stardust += 40;
      next.hp = Math.min(next.maxHp, next.hp + 8);
      outcome = 'Recorded crisp Einstein ring telemetry (+40 Stardust, +8 Hull).';
      break;
    default:
      outcome = 'You chart the anomaly and continue onward.';
  }

  return { ...next, eventOutcome: outcome };
}

export function leaveEvent(run: SpireRun): SpireRun {
  if (run.phase !== 'event') return run;
  return { ...run, phase: 'map', activeEventId: null, eventOutcome: null };
}

/* -------------------------------------------------------------------------- */
/*                                PERSISTENCE                                 */
/* -------------------------------------------------------------------------- */

export function loadSpireRun(): SpireRun | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SPIRE_RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SpireRun;
    if (!parsed || !Array.isArray(parsed.deck) || !Array.isArray(parsed.map)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSpireRun(run: SpireRun | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!run) window.localStorage.removeItem(SPIRE_RUN_KEY);
    else window.localStorage.setItem(SPIRE_RUN_KEY, JSON.stringify(run));
  } catch {
    /* ignore storage errors */
  }
  notifyProgressSaved();
}

export function loadSpireCareer(): SpireCareer {
  const empty: SpireCareer = {
    runsPlayed: 0,
    wins: 0,
    bestFloor: 0,
    maxAscensionUnlocked: 0,
    dailyWins: 0,
    lastDailyCompletedDate: null,
    seenCardIds: [],
    seenRelicIds: [],
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(SPIRE_CAREER_KEY);
    if (!raw) return empty;
    const p = JSON.parse(raw) as Partial<SpireCareer>;
    return {
      runsPlayed: typeof p.runsPlayed === 'number' ? p.runsPlayed : 0,
      wins: typeof p.wins === 'number' ? p.wins : 0,
      bestFloor: typeof p.bestFloor === 'number' ? p.bestFloor : 0,
      maxAscensionUnlocked:
        typeof p.maxAscensionUnlocked === 'number'
          ? Math.max(0, Math.min(MAX_ASCENSION, Math.round(p.maxAscensionUnlocked)))
          : 0,
      dailyWins: typeof p.dailyWins === 'number' ? Math.max(0, Math.round(p.dailyWins)) : 0,
      lastDailyCompletedDate: typeof p.lastDailyCompletedDate === 'string' ? p.lastDailyCompletedDate : null,
      seenCardIds: Array.isArray(p.seenCardIds) ? p.seenCardIds.filter((id): id is string => typeof id === 'string') : [],
      seenRelicIds: Array.isArray(p.seenRelicIds) ? p.seenRelicIds.filter((id): id is string => typeof id === 'string') : [],
    };
  } catch {
    return empty;
  }
}

export function saveSpireCareer(career: SpireCareer): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SPIRE_CAREER_KEY, JSON.stringify(career));
  } catch {
    /* ignore */
  }
  notifyProgressSaved();
}

export function recordCareerProgress(career: SpireCareer, run: SpireRun, ended = false): SpireCareer {
  const won = ended && run.phase === 'victory';
  const curAscMax = career.maxAscensionUnlocked ?? 0;
  const runAsc = run.ascension ?? 0;
  const unlockedNextAsc = won && !run.dailyDate && runAsc >= curAscMax ? Math.min(MAX_ASCENSION, curAscMax + 1) : curAscMax;
  const isNewDailyWin = Boolean(won && run.dailyDate && career.lastDailyCompletedDate !== run.dailyDate);

  const seenCards = new Set([...(career.seenCardIds ?? []), ...run.deck.map((c) => c.defId)]);
  const seenRelics = new Set([...(career.seenRelicIds ?? []), ...run.relicIds]);

  const next: SpireCareer = {
    runsPlayed: ended ? career.runsPlayed + 1 : career.runsPlayed,
    wins: won ? career.wins + 1 : career.wins,
    bestFloor: Math.max(career.bestFloor, run.floor),
    maxAscensionUnlocked: unlockedNextAsc,
    dailyWins: isNewDailyWin ? (career.dailyWins ?? 0) + 1 : (career.dailyWins ?? 0),
    lastDailyCompletedDate: isNewDailyWin ? (run.dailyDate ?? null) : (career.lastDailyCompletedDate ?? null),
    seenCardIds: Array.from(seenCards),
    seenRelicIds: Array.from(seenRelics),
  };
  saveSpireCareer(next);
  return next;
}
