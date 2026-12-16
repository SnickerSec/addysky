'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { useStore } from './StoreProvider';
import { HUD } from './HUD';
import { BottomNav } from './BottomNav';
import { FieldKit } from './FieldKit';
import { CalibrationSheet, StreakRepairSheet } from './RecoverySheets';
import { Notices } from './Notices';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { state, hydrated } = useStore();
  const pathname = usePathname();
  const router = useRouter();

  // First-touch: everything funnels into Case 00 until it's solved.
  useEffect(() => {
    if (hydrated && state.isFirstVisit && pathname !== '/') router.replace('/');
  }, [hydrated, state.isFirstVisit, pathname, router]);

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

  if (state.isFirstVisit) {
    return <div className="min-h-dvh pb-[var(--safe-bottom)] pt-[var(--safe-top)]">{pathname === '/' ? children : null}</div>;
  }

  return (
    <>
      <HUD />
      <Notices />
      <main className="mx-auto min-h-dvh max-w-6xl pb-[calc(var(--nav-h)+var(--safe-bottom)+16px)] pt-[calc(var(--hud-h)+var(--safe-top))] md:pb-10">
        {children}
      </main>
      <BottomNav />
      <FieldKit />
      <CalibrationSheet />
      <StreakRepairSheet />
    </>
  );
}
