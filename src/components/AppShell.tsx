'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { HUD } from './HUD';
import { BottomNav } from './BottomNav';
import { FieldKit } from './FieldKit';
import { StreakRepairSheet } from './RecoverySheets';
import { Notices } from './Notices';
import '@/lib/installPrompt'; // Starts listening for Chrome's install event on every page.

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  // Astral Clash and the star map fill the screen and have their own header and way back.
  if (pathname === '/clash' || pathname === '/sky') return <main id="main">{children}</main>;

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
