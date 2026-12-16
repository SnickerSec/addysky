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

  it('includes Daily Climb date/modifier and Ascension tier in Starspire share cards', () => {
    const daily = createDailyRun('2026-12-16');
    const dailyCard = spireRunCard({ ...daily, phase: 'victory', floor: 8, combatsWon: 6, cardsPlayed: 74 });
    expect(dailyCard.eyebrow).toBe('Starspire Daily · 2026-12-16');
    expect(dailyCard.fileName).toBe('addysky-starspire-2026-12-16.png');
    expect(dailyCard.text).toContain('Daily (2026-12-16)');

    const ascRun = createNewRun(42, { ascension: 3 });
    const ascCard = spireRunCard({ ...ascRun, phase: 'victory', floor: 8, combatsWon: 6, cardsPlayed: 81 });
    expect(ascCard.eyebrow).toBe('Starspire · Ascension 3');
    expect(ascCard.fileName).toBe('addysky-starspire-a3.png');
    expect(ascCard.text).toContain('Ascension 3');
  });

  it('handles old saved runs that have no loadout', () => {
    expect(spireRunCard({ ...createNewRun(1), loadoutId: undefined, phase: 'defeat', floor: 2 }).text).toContain('Floor 2');
  });
});
