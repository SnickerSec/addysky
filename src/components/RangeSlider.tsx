'use client';

import { Lock } from 'lucide-react';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  locked?: boolean;
  accent?: string;
  hint?: string;
}

/** Unit symbols spelled out, because screen readers skip or garble them. */
const SPOKEN_UNIT: Record<string, string> = {
  'km/s': 'kilometers per second',
  AU: 'astronomical units',
  K: 'kelvin',
  'M☉': 'solar masses',
  'R☉': 'solar radii',
  'R⊕': 'Earth radii',
  '°': 'degrees',
  'L☉': 'solar luminosities',
  '%': 'percent',
};

export function RangeSlider({ label, value, min, max, step, unit, onChange, format, locked, accent = '#FBBF24', hint }: Props) {
  const pct = ((value - min) / (max - min)) * 100;
  const shown = format ? format(value) : value.toString();
  return (
    <label className={`block select-none ${locked ? 'opacity-60' : ''}`}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[13px] font-medium text-slate-300">
          {locked && <Lock className="h-3.5 w-3.5 text-haze" aria-hidden />}
          {label}
        </span>
        <span className="font-mono text-sm tabular-nums text-white">
          {shown}
          <span className="ml-1 text-xs text-haze">{unit}</span>
        </span>
      </div>
      <input
        type="range"
        className="addysky-range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={locked}
        aria-label={label}
        aria-valuetext={`${shown} ${SPOKEN_UNIT[unit] ?? unit}`}
        onChange={(e) => onChange(Number(e.target.value))}
        style={
          {
            '--pct': `${pct}%`,
            '--accent': accent,
          } as React.CSSProperties
        }
      />
      {hint && <p className="mt-1 text-xs leading-snug text-haze">{hint}</p>}
    </label>
  );
}
