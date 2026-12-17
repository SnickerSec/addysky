import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { BOOSTER_PACKS, MAX_COPIES, PACK_ONLY, PACK_SIZE, cardsInNextPack, drawPack, emptyCollection, sanitizeCollection, type CardCounts } from '@/lib/clash';
import { hasProgress, mergeSaves, normalizeSave, type ProgressSave } from '@/lib/progressSave';
import { buyClashPack, createInitialState, mulberry32, recordClashWin, sanitizeLoadedState, setClashDeck, type RetentionState } from '@/lib/retentionStore';

/* The game is a standalone page, so load its rules engine straight from the file. */
interface GameCard { kind: string; type?: string; from?: string[] }
interface Engine {
  CARDS: Record<string, GameCard>;
  DECKS: Record<string, { list: CardCounts }>;
  MAX_COPIES: number;
  deckProblem: (list: CardCounts, deck: string, owned: CardCounts) => string | null;
  Game: new (decks: string[], rng: () => number, lists: (CardCounts | null)[]) => {
    phase: string; cur: number; winner: number | null; promo: number[];
    p: { deck: { id: string }[]; hand: { id: string }[] }[];
    act: (a: unknown) => string | null;
  };
  AI: { setup: (g: unknown, p: number) => unknown; next: (g: unknown) => unknown };
}
const html = readFileSync(path.resolve(import.meta.dirname, '../../../public/astral-clash.html'), 'utf8');
const source = html.match(/<script id="engine">([\s\S]*?)<\/script>/)![1];
const { CARDS, DECKS, Game, AI, deckProblem, MAX_COPIES: GAME_MAX_COPIES } = new Function(
  `${source}; return { CARDS, DECKS, Game, AI, deckProblem, MAX_COPIES };`,
)() as Engine;

const pack = BOOSTER_PACKS[0];
const full = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, MAX_COPIES]));
const withGems = (gems: number): RetentionState => ({ ...createInitialState(), gems });

describe('booster packs match the game', () => {
  it('only contains real cards, and covers everything except free Energy', () => {
    const inPacks = new Set(BOOSTER_PACKS.flatMap((p) => [...p.common, ...p.rare, p.cover]));
    const expected = Object.keys(CARDS).filter((id) => CARDS[id].kind !== 'energy');
    expect([...inPacks].sort()).toEqual(expected.sort());
    expect(GAME_MAX_COPIES).toBe(MAX_COPIES);
  });

  it('knows which cards no starter deck has, and every card has art', () => {
    const inStarters = new Set(Object.values(DECKS).flatMap((d) => Object.keys(d.list)));
    expect(Object.keys(CARDS).filter((id) => !inStarters.has(id)).sort()).toEqual([...PACK_ONLY].sort());
    for (const id of Object.keys(CARDS)) expect(html).toMatch(new RegExp(`\\n  ${id}\\(c, t\\)`));
    for (const c of Object.values(CARDS)) for (const f of c.from ?? []) expect(CARDS[f]).toBeDefined();
  });
});

describe('opening packs', () => {
  it('gives five cards including a rare', () => {
    for (const p of BOOSTER_PACKS) {
      for (let seed = 0; seed < 50; seed++) {
        const cards = drawPack(p, {}, mulberry32(seed));
        expect(cards).toHaveLength(PACK_SIZE);
        expect(cards.some((id) => p.rare.includes(id))).toBe(true);
      }
    }
  });

  it('takes the gems and adds the cards', () => {
    const r = buyClashPack(withGems(50), pack.id)!;
    expect(r.state.gems).toBe(10);
    expect(r.state.clash.packsOpened).toBe(1);
    expect(Object.values(r.state.clash.cards).reduce((a, b) => a + b, 0)).toBe(5);
  });

  it('refuses a pack the player cannot afford, or that does not exist', () => {
    expect(buyClashPack(withGems(39), pack.id)).toBeNull();
    expect(buyClashPack(withGems(500), 'nope')).toBeNull();
  });

  it('can complete every pack, never going over the limit or charging for nothing', () => {
    let s = withGems(100_000);
    for (const p of BOOSTER_PACKS) {
      for (let r = buyClashPack(s, p.id); r; r = buyClashPack(s, p.id)) {
        expect(s.gems - r.state.gems).toBe(r.cards.length * 8);
        s = r.state;
      }
      expect(cardsInNextPack(p, s.clash.cards)).toBe(0);
    }
    expect(new Set(Object.values(s.clash.cards))).toEqual(new Set([MAX_COPIES]));
  });
});

describe('custom decks', () => {
  const starter = DECKS.wanderers.list;

  it('accepts every starter deck', () => {
    for (const [id, d] of Object.entries(DECKS)) expect(deckProblem(d.list, id, {})).toBeNull();
  });

  it('needs the cards, 20 of them, and enough Basics', () => {
    const swapped = { ...starter, e_grav: 2, comet: 1 };
    expect(deckProblem(swapped, 'wanderers', {})).toMatch(/don’t have/);
    expect(deckProblem(swapped, 'wanderers', { comet: 1 })).toBeNull();
    expect(deckProblem({ ...starter, e_grav: 2 }, 'wanderers', {})).toBe('Add 1 card.');
    expect(deckProblem({ ...starter, e_grav: 5 }, 'wanderers', {})).toBe('Remove 2 cards.');
    expect(deckProblem({ rogue: 1, e_grav: 19 }, 'wanderers', {})).toMatch(/Basic/);
    expect(deckProblem({ ...starter, constructor: 1 }, 'wanderers', {})).toMatch(/don’t have/);
  });

  it('plays full matches with one', () => {
    const list = { ...starter, e_grav: 2, hubble: 0, comet: 2 };
    for (let seed = 0; seed < 40; seed++) {
      const g = new Game(['wanderers', 'remnants'], mulberry32(seed), [list, null]);
      const mine = [...g.p[0].deck, ...g.p[0].hand].map((c) => c.id);
      expect(mine).toHaveLength(20);
      expect(mine.filter((id) => id === 'comet')).toHaveLength(2);
      expect(mine).not.toContain('hubble');
      g.act(AI.setup(g, 0));
      g.act(AI.setup(g, 1));
      for (let i = 0; i < 2000 && g.phase !== 'over'; i++) expect(g.act(AI.next(g))).toBeNull();
      expect(g.phase).toBe('over');
    }
  });

  it('plays matches with every pack-only card', () => {
    const lists: Record<string, CardCounts> = {
      lifecycle: { ...DECKS.lifecycle.list, cepheid: 2, wolfrayet: 1, bluesuper: 2, halo: 0, grb: 0, jwst: 0, dyson: 0 },
      remnants: { ...DECKS.remnants.list, blackwidow: 2, pulsar: 2, magnetar: 0, void: 0, accretion: 0 },
      deepfield: { ...DECKS.deepfield.list, lmc: 2, elliptical: 1, reddwarf: 0, inflation: 0 },
      wanderers: { ...DECKS.wanderers.list, hotjupiter: 2, browndwarf: 1, cmb: 0 },
    };
    const used = new Set<string>();
    for (const [deck, list] of Object.entries(lists)) {
      expect(deckProblem(list, deck, { ...Object.fromEntries(PACK_ONLY.map((id) => [id, 3])), bluesuper: 1, pulsar: 1 })).toBeNull();
      for (let seed = 0; seed < 25; seed++) {
        const g = new Game([deck, 'deepfield'], mulberry32(seed), [list, null]);
        g.act(AI.setup(g, 0));
        g.act(AI.setup(g, 1));
        for (let i = 0; i < 2000 && g.phase !== 'over'; i++) {
          const a = AI.next(g) as { t: string; uid?: number };
          const card = a.uid && g.p[g.cur].hand.find((c) => (c as { uid?: number }).uid === a.uid);
          if (card && g.cur === 0 && PACK_ONLY.includes(card.id)) used.add(card.id);
          expect(g.act(a)).toBeNull();
        }
        expect(g.phase).toBe('over');
      }
    }
    expect([...used].sort()).toEqual([...PACK_ONLY].sort());
  });

  it('saves a deck, and goes back to the starter', () => {
    const s = setClashDeck(createInitialState(), 'wanderers', { rogue: 3, hubble: 0 });
    expect(s.clash.decks).toEqual({ wanderers: { rogue: 3 } });
    expect(setClashDeck(s, 'wanderers', null).clash.decks).toEqual({});
  });
});

describe('gems for winning', () => {
  it('pays the first three wins each day, and no XP or streak', () => {
    const day = new Date(2026, 11, 17, 12);
    let s = withGems(0);
    const paid = [1, 2, 3, 4].map(() => {
      const r = recordClashWin(s, day);
      s = r.state;
      return [r.gems, r.paidWinsLeft];
    });
    expect(paid).toEqual([[5, 2], [5, 1], [5, 0], [0, 0]]);
    expect([s.gems, s.xp, s.streakCount, s.clash.wins]).toEqual([15, 0, 0, 4]);
    const next = recordClashWin(s, new Date(2026, 11, 18, 0, 1));
    expect([next.gems, next.paidWinsLeft, next.state.gems]).toEqual([5, 2, 20]);
  });
});

describe('saving the collection', () => {
  const save = (patch: Partial<RetentionState>): ProgressSave => ({
    state: { ...createInitialState(), ...patch },
    spire: { career: { runsPlayed: 0, wins: 0, bestFloor: 0 }, activeRun: null },
  });

  it('loads older saves and repairs damaged ones', () => {
    expect(sanitizeLoadedState({ xp: 5 }).clash).toEqual(emptyCollection());
    expect(sanitizeCollection({ cards: { comet: 99, rogue: -1, 'Bad id': 1, halo: 'x' }, decks: { a: 3, b: { comet: 2 } }, packsOpened: NaN, wins: 2.5, paidDate: 'x', paidWins: -4 })).toEqual({
      cards: { comet: 3 }, decks: { b: { comet: 2 } }, packsOpened: 0, wins: 2, paidDate: null, paidWins: 0,
    });
  });

  it('is kept online, even for a player who has only opened a pack', () => {
    const s = save({ clash: { ...emptyCollection(), cards: { comet: 1 }, packsOpened: 1 } });
    expect(hasProgress(s)).toBe(true);
    expect(normalizeSave(JSON.parse(JSON.stringify(s)))?.state.clash).toEqual(s.state.clash);
  });

  it('keeps a win made on either device when they merge', () => {
    const before = save({ isFirstVisit: false, xp: 100, gems: 40 });
    const after = { ...before, state: recordClashWin(before.state).state };
    for (const m of [mergeSaves(before, after), mergeSaves(after, before)]) expect([m.state.gems, m.state.clash.wins]).toEqual([45, 1]);
    expect(hasProgress(save({ clash: { ...emptyCollection(), wins: 1 } }))).toBe(true);
  });

  it('keeps gems and the cards they bought together when devices merge', () => {
    const before = save({ isFirstVisit: false, xp: 100, gems: 40 });
    const after = { ...before, state: buyClashPack(before.state, pack.id)!.state };
    for (const merged of [mergeSaves(before, after), mergeSaves(after, before)]) {
      expect(merged.state.gems).toBe(0);
      expect(merged.state.clash).toEqual(after.state.clash);
    }
    const ahead = save({ isFirstVisit: false, xp: 200, gems: 70, clash: { ...emptyCollection(), cards: full(['comet']) } });
    const merged = mergeSaves(after, ahead).state;
    expect([merged.gems, merged.clash]).toEqual([70, ahead.state.clash]);
  });
});
