import { expect, it } from 'vitest';
import { mulberry32 } from '@/lib/retentionStore';
import { CARDS, COSMIC_EVENTS, LOADOUT_LIST } from '../content';
import * as E from '../engine';
import type { SpireRun } from '../types';
import { isValidRun } from '../validRun';

/** Takes one random legal step, with extra health so runs reach every floor. */
function step(run: SpireRun, rng: () => number): SpireRun {
  const pick = <T,>(list: T[]) => list[Math.floor(rng() * list.length)];
  const next = ((): SpireRun => {
    switch (run.phase) {
      case 'map':
        return E.enterNode(run, pick(E.availableNodeIds(run)));
      case 'combat': {
        const card = pick(run.combat!.hand);
        const target = pick(run.combat!.enemies.filter((e) => e.hp > 0));
        const played = card && rng() < 0.85 ? E.playCard(run, card.uid, target?.uid) : run;
        return played === run ? E.endTurn(run) : played;
      }
      case 'reward': {
        const r = E.claimRewardRelic(E.claimRewardStardust(run));
        return E.leaveReward(r.reward!.cards.length ? E.pickRewardCard(r, pick(r.reward!.cards)) : r);
      }
      case 'rest':
        return rng() < 0.5 ? E.restHeal(run) : E.restUpgradeCard(run, pick(run.deck).uid);
      case 'shop':
        return E.leaveShop(E.shopRemoveCard(E.shopBuyRelic(E.shopBuyCard({ ...run, stardust: 999 }, 0)), pick(run.deck).uid));
      case 'event':
        return run.eventOutcome ? E.leaveEvent(run) : E.resolveEventChoice(run, pick(COSMIC_EVENTS.find((e) => e.id === run.activeEventId)!.choices).id);
      default:
        return run;
    }
  })();
  return next.phase === 'defeat' ? next : { ...next, hp: Math.max(next.hp, 60) };
}

it('accepts every state a real run can reach', () => {
  const phases = new Set<string>();
  let states = 0;
  for (let seed = 1; seed <= 64; seed++) {
    const rng = mulberry32(seed);
    const loadoutId = LOADOUT_LIST[seed % LOADOUT_LIST.length].id;
    let run =
      seed % 8 === 0
        ? E.createDailyRun(`2026-12-${String((seed / 8) + 10)}`)
        : E.createNewRun(seed, { loadoutId, unlockedCardIds: Object.keys(CARDS), ascension: seed % 6 });
    for (let i = 0; i < 600 && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
      phases.add(run.phase);
      states++;
      if (!isValidRun(JSON.parse(JSON.stringify(run)))) throw new Error(`Rejected seed ${seed}, step ${i}, ${run.phase}`);
      run = step(run, rng);
    }
    phases.add(run.phase);
    expect(isValidRun(JSON.parse(JSON.stringify(run)))).toBe(true);
  }
  expect(states).toBeGreaterThan(2_000);
  expect([...phases]).toEqual(expect.arrayContaining(['map', 'combat', 'reward', 'rest', 'shop', 'event', 'victory']));
});
