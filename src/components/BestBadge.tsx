/** A saved practice-set score, mint when perfect. */
export function BestBadge({ best, total }: { best: number; total: number }) {
  const perfect = best === total;
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
        perfect ? 'bg-mint/15 text-mint' : 'bg-gold/15 text-gold'
      }`}
    >
      <span className="sr-only">Best score </span>
      {best}/{total}
    </span>
  );
}
