'use client';

/**
 * Screen-reader-only live region. Keep it mounted while the message changes; `nonce` makes
 * an identical message (same wrong answer twice) get announced again.
 */
export function Announcer({ message, nonce = 0 }: { message: string; nonce?: number }) {
  return (
    <p className="sr-only" role="status">
      {message}
      {message && nonce % 2 === 1 ? ' ' : ''}
    </p>
  );
}

/** Alternates two identical animations so the shake replays without remounting (which would drop focus). */
export function shakeClass(count: number): string {
  if (count === 0) return '';
  return count % 2 ? 'animate-shake' : 'animate-shakeAlt';
}
