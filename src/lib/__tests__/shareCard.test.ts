import { describe, expect, it } from 'vitest';
import { dailySkyCard, spireRunCard } from '../shareCard';
import { createDailyRun, createNewRun } from '../spire/engine';

describe('share cards', () => {
  it('sums up a Daily Sky without the questions', () => {
    const card = dailySkyCard({
      dateKey: '2026-12-16', dateLabel: 'Wed, Dec 16', marks: [true, false, true], seconds: 72, streak: 4, moonName: 'First Quarter',
    });
    expect(card.headline).toBe('2/3');
    expect(card.text).toBe('AddySky Daily Sky · Wed, Dec 16\n🟩🟥🟩 2/3 in 1m 12s\n🔥 4-day streak\nhttps://addysky.com/daily');
    expect(card.fileName).toBe('addysky-daily-2026-12-16.png');
  });

  it('sums up won and lost Starspire runs', () => {
    const run = createNewRun(1);
    const lost = spireRunCard({ ...run, phase: 'defeat', floor: 5, combatsWon: 1, cardsPlayed: 38 });
    expect(lost.headline).toBe('Floor 5/8');
    expect(lost.text).toContain('Reached Floor 5 of 8');
    expect(lost.text).toContain('1 battle won, 38 cards played');
    const won = spireRunCard({ ...run, phase: 'victory', floor: 8, combatsWon: 6, cardsPlayed: 90 });
    expect(won.headline).toBe('Victory');
    expect(won.text).toContain('Cosmic Boss defeated');
    expect(won.text).toContain('https://addysky.com/spire');
  });

  it('names the day and special rule of a daily run', () => {
    const run = { ...createDailyRun('2026-12-16'), dailyModifier: 'fragile_hull' as const, loadoutId: 'orbital' as const };
    const card = spireRunCard({ ...run, phase: 'victory', floor: 8, combatsWon: 6, cardsPlayed: 90 });
    expect(card.eyebrow).toBe('Starspire Daily · Wed, Dec 16');
    expect(card.detail).toContain('Glass Observatory');
    expect(card.fileName).toBe('addysky-starspire-daily-2026-12-16.png');
    expect(card.text.split('\n')).toHaveLength(5);
    expect(card.text).toContain('AddySky Starspire Daily · Wed, Dec 16\n👑 Cosmic Boss defeated\n🃏 ');
  });

  it('shows the Ascension level only when there is one', () => {
    const at = (ascension: number) => spireRunCard({ ...createNewRun(1, { ascension }), phase: 'defeat', floor: 3 }).eyebrow;
    expect(at(0)).toBe('Starspire');
    expect(at(3)).toBe('Starspire · Ascension 3');
  });

  it('handles old saved runs that have no loadout', () => {
    expect(spireRunCard({ ...createNewRun(1), loadoutId: undefined, phase: 'defeat', floor: 2 }).text).toContain('Floor 2');
  });
});
