'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useStore } from './StoreProvider';
import { BOOSTER_PACKS, GEMS_PER_CARD, PAID_WINS_PER_DAY, WIN_GEMS, cardsInNextPack, type CardCounts } from '@/lib/clash';

type FromGame = { app: 'astral-clash' } & (
  | { type: 'ready' }
  | { type: 'buyPack'; pack: string }
  | { type: 'won' }
  | { type: 'saveDeck'; deck: string; list: CardCounts | null }
);

/**
 * Runs the standalone card game and gives it access to the player's gems and cards. The game asks;
 * every change is made here, through the store, so it is saved like the rest of their progress.
 */
export function ClashFrame() {
  const { state, hydrated, buyClashPack, setClashDeck, recordClashWin } = useStore();
  const frame = useRef<HTMLIFrameElement>(null);
  const { gems, clash } = state;

  const send = useCallback((message: object) => {
    frame.current?.contentWindow?.postMessage({ app: 'addysky', ...message }, window.location.origin);
  }, []);

  const sendState = useCallback(() => {
    if (!hydrated) return;
    const packs = BOOSTER_PACKS.map((p) => {
      const size = cardsInNextPack(p, clash.cards);
      return { ...p, size, price: size * GEMS_PER_CARD };
    });
    send({ type: 'state', gems, clash, packs, winGems: WIN_GEMS, paidWins: PAID_WINS_PER_DAY });
  }, [hydrated, gems, clash, send]);

  useEffect(sendState, [sendState]);

  useEffect(() => {
    const onMessage = (e: MessageEvent<FromGame>) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow || e.data?.app !== 'astral-clash') return;
      if (e.data.type === 'ready') sendState();
      if (!hydrated) return;
      // The new totals follow in their own message once the store has updated.
      if (e.data.type === 'buyPack') send({ type: 'opened', cards: buyClashPack(e.data.pack) });
      if (e.data.type === 'won') send({ type: 'reward', ...recordClashWin() });
      if (e.data.type === 'saveDeck') setClashDeck(e.data.deck, e.data.list);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [hydrated, send, sendState, buyClashPack, setClashDeck, recordClashWin]);

  return (
    <div className="fixed inset-x-0 top-0 h-dvh bg-[#0b0d17] pb-[var(--safe-bottom)] pt-[var(--safe-top)]">
      <iframe ref={frame} src="/astral-clash.html" title="Astral Clash" className="block h-full w-full border-0" />
    </div>
  );
}
