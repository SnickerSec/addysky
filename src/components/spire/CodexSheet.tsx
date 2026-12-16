'use client';

import { useMemo, useState } from 'react';
import { BookOpen, Check, Lock, Sparkles, Swords } from 'lucide-react';
import { BottomSheet } from '@/components/BottomSheet';
import { SpireCard } from './SpireCard';
import { CARDS, LOADOUT_LIST, RELICS } from '@/lib/spire/content';
import type { CardType, LoadoutId, SpireCareer } from '@/lib/spire/types';
import { play } from '@/lib/audio';

type CodexTab = 'cards' | 'relics' | 'loadouts';
type CardFilter = 'all' | CardType;

interface Props {
  open: boolean;
  onClose: () => void;
  career: SpireCareer;
  unlockedLoadoutIds: LoadoutId[];
  masteredLoadoutIds: LoadoutId[];
  unlockedCardIds: string[];
}

export function CodexSheet({
  open,
  onClose,
  career,
  unlockedLoadoutIds,
  masteredLoadoutIds,
  unlockedCardIds,
}: Props) {
  const [tab, setTab] = useState<CodexTab>('cards');
  const [filter, setFilter] = useState<CardFilter>('all');
  const [showUpgraded, setShowUpgraded] = useState(false);

  const allCards = useMemo(() => Object.values(CARDS), []);
  const allRelics = useMemo(() => Object.values(RELICS), []);
  const seenCards = useMemo(() => new Set(career.seenCardIds ?? []), [career.seenCardIds]);
  const seenRelics = useMemo(() => new Set(career.seenRelicIds ?? []), [career.seenRelicIds]);

  const filteredCards = useMemo(
    () => (filter === 'all' ? allCards : allCards.filter((c) => c.type === filter)),
    [allCards, filter],
  );

  return (
    <BottomSheet open={open} onClose={onClose} title="Starspire Codex">
      {/* ---------- Tabs ---------- */}
      <div role="tablist" aria-label="Codex sections" className="mb-4 grid grid-cols-3 gap-1 rounded-2xl border border-card-line bg-ink-700 p-1">
        {(
          [
            { id: 'cards', label: `Cards (${allCards.length})`, Icon: BookOpen },
            { id: 'relics', label: `Relics (${allRelics.length})`, Icon: Sparkles },
            { id: 'loadouts', label: `Decks (${LOADOUT_LIST.length})`, Icon: Swords },
          ] as const
        ).map(({ id, label, Icon }) => {
          const on = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                play('toggle');
                setTab(id);
              }}
              className={`flex min-h-10 items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold transition ${
                on ? 'bg-gold text-ink' : 'text-haze hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* ---------- Cards Tab ---------- */}
      {tab === 'cards' && (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'attack', 'skill', 'power'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    play('tap');
                    setFilter(f);
                  }}
                  className={`min-h-8 rounded-lg border px-2.5 text-xs font-semibold capitalize transition ${
                    filter === f
                      ? 'border-gold/60 bg-gold/15 text-gold-soft'
                      : 'border-card-line bg-ink-700 text-haze hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={showUpgraded}
              onClick={() => {
                play('toggle');
                setShowUpgraded((u) => !u);
              }}
              className={`min-h-8 rounded-lg border px-2.5 text-xs font-semibold transition ${
                showUpgraded
                  ? 'border-mint/60 bg-mint/15 text-mint-soft'
                  : 'border-card-line bg-ink-700 text-haze hover:text-white'
              }`}
            >
              {showUpgraded ? 'Showing Upgraded (+)' : 'Preview Upgraded (+)'}
            </button>
          </div>

          <p className="mb-3 text-xs text-haze">
            Discovered in runs: <b className="text-white">{seenCards.size}</b>/{allCards.length} cards
          </p>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {filteredCards.map((def) => {
              const atlasLocked = def.unlockedByCase !== undefined && !unlockedCardIds.includes(def.id);
              const discovered = seenCards.has(def.id);
              return (
                <div key={def.id} className={`flex flex-col ${atlasLocked ? 'opacity-70' : ''}`}>
                  <SpireCard
                    card={{ uid: `codex-${def.id}`, defId: def.id, upgraded: showUpgraded }}
                    playable={!atlasLocked}
                    compact
                  />
                  <div className="mt-1 flex items-center justify-between px-1 text-[10px]">
                    <span className="capitalize text-haze">{def.rarity}</span>
                    {atlasLocked ? (
                      <span className="inline-flex items-center gap-0.5 text-amber-300">
                        <Lock className="h-2.5 w-2.5" /> Case {def.unlockedByCase}
                      </span>
                    ) : discovered ? (
                      <span className="inline-flex items-center gap-0.5 text-mint-soft">
                        <Check className="h-2.5 w-2.5" /> Seen
                      </span>
                    ) : (
                      <span className="text-slate-500">In pool</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------- Relics Tab ---------- */}
      {tab === 'relics' && (
        <div className="space-y-2.5">
          <p className="text-xs text-haze">
            Collected in runs: <b className="text-white">{seenRelics.size}</b>/{allRelics.length} cosmic relics
          </p>
          {allRelics.map((rel) => {
            const owner = LOADOUT_LIST.find((l) => l.starterRelicId === rel.id);
            const seen = seenRelics.has(rel.id);
            return (
              <div key={rel.id} className="rounded-2xl border border-card-line bg-ink-700 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-base font-semibold text-gold-soft">{rel.name}</p>
                  <div className="flex items-center gap-1.5">
                    {owner && (
                      <span className="rounded-full bg-nebula/15 px-2 py-0.5 text-[10px] font-semibold text-nebula-soft">
                        {owner.name}
                      </span>
                    )}
                    <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] uppercase text-haze">
                      {rel.rarity}
                    </span>
                    {seen && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-mint/15 px-2 py-0.5 text-[10px] font-semibold text-mint-soft">
                        <Check className="h-2.5 w-2.5" /> Seen
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{rel.description}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* ---------- Expeditions Tab ---------- */}
      {tab === 'loadouts' && (
        <div className="space-y-2.5">
          {LOADOUT_LIST.map((l) => {
            const unlocked = unlockedLoadoutIds.includes(l.id);
            const mastered = masteredLoadoutIds.includes(l.id);
            const relic = RELICS[l.starterRelicId];
            const bonus = l.unlockedCardId ? CARDS[l.unlockedCardId] : null;
            const sig = CARDS[l.signatureCardId];
            const uniqueDeckCards = Array.from(new Set(l.deckIds)).map((id) => ({
              name: CARDS[id]?.name ?? id,
              count: l.deckIds.filter((x) => x === id).length,
            }));

            return (
              <div key={l.id} className="rounded-2xl border border-card-line bg-ink-700 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-base font-semibold text-white">{l.name}</p>
                    <p className="text-[11px] text-haze">{l.title}</p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      mastered
                        ? 'bg-mint/15 text-mint-soft'
                        : unlocked
                          ? 'bg-gold/15 text-gold-soft'
                          : 'bg-white/5 text-haze'
                    }`}
                  >
                    {mastered ? '★ Mastered' : unlocked ? 'Unlocked' : `Solve Case ${l.caseNumber}`}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-300">{l.summary}</p>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-lg bg-black/35 px-2 py-0.5 font-mono text-coral-soft">♥ {l.maxHp}</span>
                  {relic && <span className="rounded-lg bg-black/35 px-2 py-0.5 text-slate-200">{relic.name}</span>}
                  {sig && <span className="rounded-lg bg-mint/10 px-2 py-0.5 text-mint-soft">Mastery: {sig.name}+</span>}
                  {bonus && <span className="rounded-lg bg-gold/10 px-2 py-0.5 text-gold-soft">Rare: {bonus.name}</span>}
                </div>
                <p className="mt-2 text-[11px] text-haze">
                  Deck: {uniqueDeckCards.map((c) => (c.count > 1 ? `${c.count}× ${c.name}` : c.name)).join(' · ')}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </BottomSheet>
  );
}
