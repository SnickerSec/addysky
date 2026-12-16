export type CardType = 'attack' | 'skill' | 'power';
export type CardRarity = 'starter' | 'common' | 'uncommon' | 'rare';
export type CardTarget = 'enemy' | 'all_enemies' | 'self';

export interface CardEffect {
  damage?: number;
  hits?: number;
  block?: number;
  draw?: number;
  energy?: number;
  heal?: number;
  /** Bonus damage if target currently has Solar Burn. */
  bonusIfBurn?: number;
  /** Deal damage equal to player's current Block (Magnetosphere). */
  damageEqualsBlock?: boolean;
  /** Double target's current Solar Burn. */
  doubleBurn?: boolean;
  /** Apply to target(s). */
  applyVulnerable?: number; // Gravity Well
  applyWeak?: number; // Redshift
  applyBurn?: number; // Solar Burn
  /** Apply to player. */
  gainStrength?: number; // Radiance
  gainDexterity?: number; // Magnetics
  gainOrbitShield?: number; // End-of-turn Block (Metallicize)
  gainAccretion?: number; // Start-of-turn Radiance (Demon Form)
}

export interface CardDef {
  id: string;
  name: string;
  type: CardType;
  rarity: CardRarity;
  target: CardTarget;
  cost: number;
  upgradedCost?: number;
  exhaust?: boolean;
  /** Optional Atlas Case (1..9) that unlocks this card for Starspire drafts & shops. */
  unlockedByCase?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  icon: string;
  flavor: string;
  base: CardEffect;
  upgraded: CardEffect;
}

export interface CardInstance {
  uid: string;
  defId: string;
  upgraded: boolean;
}

export interface Statuses {
  strength: number; // Radiance (+atk dmg)
  dexterity: number; // Magnetics (+block)
  vulnerable: number; // Gravity Well (+50% dmg taken)
  weak: number; // Redshift (-25% dmg dealt)
  burn: number; // Solar Burn (end-of-turn dmg ignoring block)
  orbitShield: number; // End-of-turn Block
  accretion: number; // Start-of-turn Radiance
}

export type IntentKind = 'attack' | 'defend' | 'buff' | 'debuff' | 'attack_debuff' | 'attack_defend';

export interface EnemyIntent {
  kind: IntentKind;
  label: string;
  damage?: number;
  hits?: number;
  block?: number;
  gainStrength?: number;
  applyVulnerable?: number;
  applyWeak?: number;
}

export type EnemyTier = 'normal' | 'elite' | 'boss';

export interface EnemyDef {
  id: string;
  name: string;
  subtitle: string;
  tier: EnemyTier;
  art: 'comet' | 'rogue' | 'dwarf' | 'wisp' | 'binary' | 'magnetar' | 'hypergiant' | 'blackhole' | 'pulsar';
  maxHp: number;
  intents: EnemyIntent[];
}

export interface EnemyInstance {
  uid: string;
  defId: string;
  name: string;
  subtitle: string;
  tier: EnemyTier;
  art: EnemyDef['art'];
  hp: number;
  maxHp: number;
  block: number;
  statuses: Statuses;
  intentIndex: number;
  intent: EnemyIntent;
}

export interface RelicDef {
  id: string;
  name: string;
  icon: string;
  rarity: 'starter' | 'common' | 'rare';
  description: string;
}

export type NodeKind = 'combat' | 'elite' | 'rest' | 'event' | 'shop' | 'boss';

export interface MapNode {
  id: string;
  floor: number; // 1..8
  col: number; // 0..2
  kind: NodeKind;
  nextIds: string[];
  visited: boolean;
}

export interface EventChoice {
  id: string;
  label: string;
  hint: string;
  tone?: 'gold' | 'nebula' | 'coral' | 'neutral';
}

export interface CosmicEventDef {
  id: string;
  title: string;
  eyebrow: string;
  description: string;
  choices: EventChoice[];
}

export interface ShopInventory {
  cards: Array<{ defId: string; price: number; sold: boolean }>;
  relic: { id: string; price: number; sold: boolean } | null;
  removePrice: number;
  removedUsed: boolean;
}

export interface CombatReward {
  stardust: number;
  cards: string[];
  relicId: string | null;
  xpAwarded: number;
  gemsAwarded: number;
  cardPicked: boolean;
  relicClaimed: boolean;
  stardustClaimed: boolean;
}

export interface CombatState {
  tier: EnemyTier;
  turn: number;
  energy: number;
  maxEnergy: number;
  block: number;
  statuses: Statuses;
  drawPile: CardInstance[];
  hand: CardInstance[];
  discardPile: CardInstance[];
  exhaustPile: CardInstance[];
  enemies: EnemyInstance[];
  selectedTargetUid: string | null;
  attacksPlayedThisCombat: number;
  log: string[];
  lastHitEnemyUid: string | null;
  lastPlayerHit: number;
}

export type RunPhase = 'map' | 'combat' | 'reward' | 'rest' | 'event' | 'shop' | 'victory' | 'defeat';

export type LoadoutId = 'standard' | 'orbital' | 'spectra' | 'transit' | 'supergiant' | 'redshift' | 'eclipse' | 'tidal' | 'optics' | 'kepler';

export interface LoadoutDef {
  id: LoadoutId;
  name: string;
  title: string;
  /** Curriculum Case number required to unlock (null = always unlocked). */
  caseNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | null;
  /** Node IDs required to unlock this expedition (empty = always unlocked). */
  requiredNodes: string[];
  summary: string;
  maxHp: number;
  starterRelicId: string;
  deckIds: string[];
  /** Signature card that starts Upgraded (+) when this loadout's Atlas case is mastered. */
  signatureCardId: string;
  /** Rare card unlocked into the Starspire draft & shop pool alongside this expedition. */
  unlockedCardId: string | null;
  accent: 'gold' | 'nebula' | 'coral' | 'mint';
}

export type DailyModifierId = 'supercharged' | 'binary_surge' | 'fragile_hull' | 'upgraded_arsenal';

export interface DailyModifierDef {
  id: DailyModifierId;
  name: string;
  description: string;
}

export interface DailyChallengeDef {
  dateKey: string;
  seed: number;
  loadoutId: LoadoutId;
  modifier: DailyModifierDef;
}

export interface AscensionTierDef {
  level: number;
  name: string;
  summary: string;
}

export interface SpireRun {
  seed: number;
  loadoutId?: LoadoutId;
  /** Ascension difficulty tier (0..5). */
  ascension?: number;
  /** Set when this run is a shared Daily Seeded Climb (YYYY-MM-DD). */
  dailyDate?: string;
  dailyModifier?: DailyModifierId;
  /** Atlas-unlocked card IDs active in this run's draft & shop pools. */
  unlockedCardIds?: string[];
  phase: RunPhase;
  floor: number; // 0 before first node, 1..8
  hp: number;
  maxHp: number;
  stardust: number;
  deck: CardInstance[];
  relicIds: string[];
  map: MapNode[];
  currentNodeId: string | null;
  combat: CombatState | null;
  reward: CombatReward | null;
  activeEventId: string | null;
  eventOutcome: string | null;
  shop: ShopInventory | null;
  combatsWon: number;
  cardsPlayed: number;
  totalXpEarned: number;
  totalGemsEarned: number;
  uidCounter: number;
}

export interface SpireCareer {
  runsPlayed: number;
  wins: number;
  bestFloor: number;
  /** Highest Ascension tier unlocked (0..5). */
  maxAscensionUnlocked?: number;
  /** Total Daily Seeded Climbs won. */
  dailyWins?: number;
  /** Most recent YYYY-MM-DD Daily Seeded Climb completed with a boss kill. */
  lastDailyCompletedDate?: string | null;
  /** Card definition IDs discovered in decks during runs. */
  seenCardIds?: string[];
  /** Relic IDs collected during runs. */
  seenRelicIds?: string[];
}

export interface SpireBackupData {
  career: SpireCareer;
  activeRun: SpireRun | null;
}
