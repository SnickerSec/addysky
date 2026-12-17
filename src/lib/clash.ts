/*
 * Astral Clash booster packs and the player's card collection. The cards themselves, and the rules
 * for a legal deck, live in public/astral-clash.html; a test keeps the two in step.
 */

/** Cards in packs that no starter deck has. */
export const PACK_ONLY = ['cepheid', 'wolfrayet', 'blackwidow', 'lmc', 'elliptical', 'hotjupiter'];

/** Card IDs and how many of each. */
export type CardCounts = Record<string, number>;

export interface ClashCollection {
  /** Cards from booster packs, on top of the ones every starter deck includes. */
  cards: CardCounts;
  /** The player's version of a starter deck, keyed by starter deck ID. */
  decks: Record<string, CardCounts>;
  packsOpened: number;
  /** Matches won against the AI. */
  wins: number;
  /** The day of the last win that paid gems, and how many wins have paid that day. */
  paidDate: string | null;
  paidWins: number;
}

export interface BoosterPack {
  id: string;
  name: string;
  /** Card type that sets the color. */
  type: 'stellar' | 'compact' | 'galactic' | 'planetary';
  /** Card whose art goes on the front. */
  cover: string;
  blurb: string;
  common: string[];
  rare: string[];
}

export const PACK_SIZE = 5;
export const GEMS_PER_CARD = 8;
/** Gems for beating the AI, for the first few wins each day. */
export const WIN_GEMS = 5;
export const PAID_WINS_PER_DAY = 3;
/** A deck can't use more copies than this, so packs never hand out more either. */
export const MAX_COPIES = 3;

export const BOOSTER_PACKS: BoosterPack[] = [
  {
    id: 'nursery', name: 'Stellar Nursery', type: 'stellar', cover: 'pillars',
    blurb: 'Stars from birth to their final moments.',
    common: ['pillars', 'reddwarf', 'sunlike', 'bluesuper', 'cepheid', 'timelapse', 'accretion'],
    rare: ['redgiant', 'supernova', 'whitedwarf', 'wolfrayet', 'dyson', 'grb'],
  },
  {
    id: 'remnants', name: 'Dead Stars', type: 'compact', cover: 'magnetar',
    blurb: 'Pulsars, magnetars and the pull of a black hole.',
    common: ['neutron', 'pulsar', 'magnetar', 'lensing', 'ligo', 'timelapse'],
    rare: ['blackhole', 'blackwidow', 'void', 'jwst'],
  },
  {
    id: 'deepsky', name: 'Deep Sky', type: 'galactic', cover: 'spiral',
    blurb: 'Galaxies, dark matter and the early universe.',
    common: ['dwarfgalaxy', 'halo', 'lmc', 'spiral', 'tidal', 'hubble', 'timelapse'],
    rare: ['quasar', 'elliptical', 'inflation', 'jwst'],
  },
  {
    id: 'farworlds', name: 'Far Worlds', type: 'planetary', cover: 'gasgiant',
    blurb: 'Planets and comets that run on any Energy.',
    common: ['rogue', 'gasgiant', 'comet', 'hubble', 'lensing', 'accretion', 'ligo'],
    rare: ['browndwarf', 'hotjupiter', 'cmb', 'jwst'],
  },
];

export const emptyCollection = (): ClashCollection => ({
  cards: {}, decks: {}, packsOpened: 0, wins: 0, paidDate: null, paidWins: 0,
});

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const ID = /^[a-z][a-z0-9_]{0,23}$/;

function sanitizeCounts(raw: unknown, max: number): CardCounts {
  if (!isObject(raw)) return {};
  const clean = Object.entries(raw)
    .filter((e): e is [string, number] => ID.test(e[0]) && typeof e[1] === 'number' && Number.isFinite(e[1]) && e[1] >= 1)
    .slice(0, 200)
    .map(([id, n]) => [id, Math.min(max, Math.floor(n))]);
  return Object.fromEntries(clean);
}

/** Repairs a saved collection. Whether a deck is legal is checked by the game when it is used. */
export function sanitizeCollection(raw: unknown): ClashCollection {
  if (!isObject(raw)) return emptyCollection();
  const decks: ClashCollection['decks'] = {};
  for (const [id, list] of Object.entries(isObject(raw.decks) ? raw.decks : {}).slice(0, 20)) {
    const clean = sanitizeCounts(list, 20);
    if (ID.test(id) && Object.keys(clean).length > 0) decks[id] = clean;
  }
  const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  return {
    cards: sanitizeCounts(raw.cards, MAX_COPIES),
    decks,
    packsOpened: count(raw.packsOpened),
    wins: count(raw.wins),
    paidDate: typeof raw.paidDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.paidDate) ? raw.paidDate : null,
    paidWins: count(raw.paidWins),
  };
}

/** How many cards the next pack of this kind holds: fewer once the player nearly has them all. */
export function cardsInNextPack(pack: BoosterPack, owned: CardCounts): number {
  const left = [...pack.common, ...pack.rare].reduce((n, id) => n + MAX_COPIES - (owned[id] ?? 0), 0);
  return Math.max(0, Math.min(PACK_SIZE, left));
}

/** Draws one pack. It includes a rare card, and never a card the player already has every copy of. */
export function drawPack(pack: BoosterPack, owned: CardCounts, rng: () => number = Math.random): string[] {
  const drawn: string[] = [];
  const have = { ...owned };
  const size = cardsInNextPack(pack, owned);
  while (drawn.length < size) {
    const open = (ids: string[]) => ids.filter((id) => (have[id] ?? 0) < MAX_COPIES);
    const [first, second] = drawn.length === size - 1 ? [pack.rare, pack.common] : [pack.common, pack.rare];
    const pool = open(first).length > 0 ? open(first) : open(second);
    const fresh = pool.filter((id) => !drawn.includes(id)); // avoid repeats in one pack
    const from = fresh.length > 0 ? fresh : pool;
    const id = from[Math.floor(rng() * from.length)];
    drawn.push(id);
    have[id] = (have[id] ?? 0) + 1;
  }
  return drawn;
}
