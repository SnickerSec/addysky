import { CARDS, DAILY_MODIFIERS, ENEMIES, EXPEDITION_LOADOUTS, RELICS } from './content';
import type { RunPhase, SpireRun } from './types';

const PHASES: RunPhase[] = ['map', 'combat', 'reward', 'rest', 'event', 'shop', 'victory', 'defeat'];

type Fields = Record<string, unknown>;
const isObject = (v: unknown): v is Fields => !!v && typeof v === 'object' && !Array.isArray(v);
const known = (table: object, id: unknown) => typeof id === 'string' && Object.hasOwn(table, id);
const numbers = (o: Fields, keys: string[]) => keys.every((k) => Number.isFinite(o[k]));
const listOf = (v: unknown, ok: (item: unknown) => boolean) => Array.isArray(v) && v.every(ok);

const isCard = (c: unknown) => isObject(c) && typeof c.uid === 'string' && known(CARDS, c.defId);
const isRoom = (n: unknown) =>
  isObject(n) && typeof n.id === 'string' && typeof n.kind === 'string' && numbers(n, ['floor', 'col']) && Array.isArray(n.nextIds);
const isEnemy = (e: unknown) =>
  isObject(e) &&
  typeof e.uid === 'string' &&
  known(ENEMIES, e.defId) &&
  numbers(e, ['hp', 'maxHp', 'block', 'intentIndex']) &&
  isObject(e.statuses) &&
  isObject(e.intent);

const isCombat = (c: unknown) =>
  isObject(c) &&
  numbers(c, ['turn', 'energy', 'maxEnergy', 'block']) &&
  isObject(c.statuses) &&
  [c.drawPile, c.hand, c.discardPile, c.exhaustPile].every((pile) => listOf(pile, isCard)) &&
  listOf(c.enemies, isEnemy) &&
  Array.isArray(c.log);

const isReward = (r: unknown) =>
  isObject(r) && listOf(r.cards, (id) => known(CARDS, id)) && (r.relicId == null || known(RELICS, r.relicId));

const isShop = (s: unknown) =>
  isObject(s) &&
  listOf(s.cards, (c) => isObject(c) && known(CARDS, c.defId)) &&
  (s.relic == null || (isObject(s.relic) && known(RELICS, s.relic.id)));

/** True when the Starspire screens can show this run. A damaged one would crash them on every visit. */
export function isValidRun(run: unknown): run is SpireRun {
  if (!isObject(run) || !PHASES.includes(run.phase as RunPhase)) return false;
  return (
    numbers(run, ['seed', 'floor', 'hp', 'maxHp', 'stardust']) &&
    listOf(run.deck, isCard) &&
    listOf(run.relicIds, (id) => known(RELICS, id)) &&
    listOf(run.map, isRoom) &&
    (run.loadoutId === undefined || known(EXPEDITION_LOADOUTS, run.loadoutId)) &&
    (run.dailyModifier === undefined || known(DAILY_MODIFIERS, run.dailyModifier)) &&
    (run.combat == null ? run.phase !== 'combat' : isCombat(run.combat)) &&
    (run.reward == null ? run.phase !== 'reward' : isReward(run.reward)) &&
    (run.shop == null ? run.phase !== 'shop' : isShop(run.shop))
  );
}
