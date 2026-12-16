'use client';

import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center px-5 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-coral/15 text-coral">
        <AlertTriangle className="h-8 w-8" />
      </span>
      <h1 className="mt-4 font-display text-3xl text-white">Telemetry glitch detected</h1>
      <p className="mt-2 text-sm leading-relaxed text-haze">
        Something unexpected interrupted this instrument. Your saved progress is safe on this device.
      </p>
      <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={reset}
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-gold px-4 text-sm font-bold text-ink"
        >
          <RotateCcw className="h-4 w-4" /> Try again
        </button>
        <Link
          href="/atlas"
          className="flex min-h-12 flex-1 items-center justify-center rounded-2xl border border-card-line bg-card px-4 text-sm font-semibold text-white"
        >
          Back to Atlas
        </Link>
      </div>
    </div>
  );
}
