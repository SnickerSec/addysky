'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useStore } from './StoreProvider';
import { HUD } from './HUD';
import { BottomNav } from './BottomNav';
import { FieldKit } from './FieldKit';
import { CalibrationSheet, StreakRepairSheet } from './RecoverySheets';
import { Notices } from './Notices';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { state } = useStore();
  const pathname = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  // First-touch onboarding on `/` renders full-bleed without the HUD/nav chrome.
  // Direct visits to /atlas, /sandbox, /daily, /league, or /case/* render immediately for SSR & deep-linking.
  if (pathname === '/' && state.isFirstVisit) {
    return <div className="min-h-dvh pb-[var(--safe-bottom)] pt-[var(--safe-top)]">{children}</div>;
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
