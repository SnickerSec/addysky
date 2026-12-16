'use client';

import { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { useStore } from './StoreProvider';
import { HUD } from './HUD';
import { BottomNav } from './BottomNav';
import { FieldKit } from './FieldKit';
import { StreakRepairSheet } from './RecoverySheets';
import { Notices } from './Notices';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { hydrated } = useStore();

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  if (!hydrated) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <div className="flex flex-col items-center gap-3">
          <span className="relative grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-gold to-nebula text-ink">
            <span className="absolute inset-0 animate-pulseRing rounded-2xl bg-gold/40" />
            <Sparkles className="h-8 w-8" />
          </span>
          <span className="font-display text-xl text-white">AstraCase</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-xl focus:bg-gold focus:px-4 focus:py-3 focus:font-semibold focus:text-ink"
      >
        Skip to content
      </a>
      <HUD />
      <Notices />
      <main id="main" tabIndex={-1} className="outline-none mx-auto min-h-dvh max-w-6xl pb-[calc(var(--nav-h)+var(--safe-bottom)+16px)] pt-[calc(var(--hud-h)+var(--safe-top))] md:pb-10">
        {children}
      </main>
      <BottomNav />
      <FieldKit />
      <StreakRepairSheet />
    </>
  );
}
