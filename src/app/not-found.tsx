import Link from 'next/link';
import { Compass, Map } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center px-5 text-center">
      <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-gold">404 · Uncharted Space</p>
      <h1 className="mt-2 font-display text-3xl text-white">That star isn’t on any chart.</h1>
      <p className="mt-2 text-sm leading-relaxed text-haze">
        The coordinates you followed drift beyond our mapped constellations. Head back to the Sky Atlas or explore freely in the Observatory Lab.
      </p>
      <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">
        <Link
          href="/atlas"
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-gold px-4 text-sm font-bold text-ink"
        >
          <Map className="h-4 w-4" /> Sky Atlas
        </Link>
        <Link
          href="/sandbox"
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-card-line bg-card px-4 text-sm font-semibold text-white"
        >
          <Compass className="h-4 w-4 text-nebula-soft" /> Observatory Lab
        </Link>
      </div>
    </div>
  );
}
