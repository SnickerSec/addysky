'use client';

import { useId } from 'react';
import { Check, X } from 'lucide-react';

/** Reads a typed number, accepting a comma as the decimal point. NaN when blank or not a number. */
export function parseAnswer(text: string): number {
  const t = text.trim().replace(',', '.');
  return t === '' ? NaN : Number(t);
}

export function NumberField({
  label,
  unit,
  value,
  onChange,
  result,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  /** Set after checking: true when right, false when wrong. */
  result?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-haze">
        {label}
      </label>
      <div
        className={`mt-1 flex min-h-11 items-center rounded-xl border bg-ink-700 pr-3 ${
          result === undefined ? 'border-card-line' : result ? 'border-mint' : 'border-coral'
        }`}
      >
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base text-white outline-none"
        />
        <span className="text-sm text-haze">{unit}</span>
        {result !== undefined &&
          (result ? (
            <Check className="ml-2 h-4 w-4 text-mint" aria-label="Right" />
          ) : (
            <X className="ml-2 h-4 w-4 text-coral" aria-label="Not yet" />
          ))}
      </div>
    </div>
  );
}
