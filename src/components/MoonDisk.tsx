'use client';

import { useId } from 'react';

interface MoonDiskProps {
  /** Lunar phase in [0, 1): 0 = New, 0.25 = First Quarter, 0.5 = Full, 0.75 = Last Quarter. */
  phase: number;
  label: string;
  size?: number;
}

/**
 * Renders an astronomically accurate Northern-Hemisphere Moon disk with a curved terminator
 * and subtle lunar maria craters masked inside the illuminated region.
 */
export function MoonDisk({ phase, label, size = 84 }: MoonDiskProps) {
  const uid = useId().replace(/:/g, '');
  const r = 42;
  const cx = 50;
  const cy = 50;
  const topY = cy - r;
  const botY = cy + r;

  const norm = ((phase % 1) + 1) % 1;
  const isNew = norm < 0.015 || norm > 0.985;
  const isFull = Math.abs(norm - 0.5) < 0.015;
  const waxing = norm < 0.5;
  const cosP = Math.cos(norm * 2 * Math.PI);
  const rx = Math.max(0.2, Math.abs(cosP) * r);

  let litPath = '';
  if (!isNew && !isFull) {
    if (waxing) {
      const sweepTerm = cosP > 0 ? 0 : 1;
      litPath = `M ${cx} ${topY} A ${r} ${r} 0 0 1 ${cx} ${botY} A ${rx.toFixed(2)} ${r} 0 0 ${sweepTerm} ${cx} ${topY} Z`;
    } else {
      const sweepTerm = cosP < 0 ? 0 : 1;
      litPath = `M ${cx} ${topY} A ${r} ${r} 0 0 0 ${cx} ${botY} A ${rx.toFixed(2)} ${r} 0 0 ${sweepTerm} ${cx} ${topY} Z`;
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={label}
      className="shrink-0 overflow-visible"
    >
      <defs>
        <radialGradient id={`moon-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="#FDE68A" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`moon-lit-${uid}`} cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="65%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#E5C07B" />
        </radialGradient>
        <clipPath id={`moon-clip-${uid}`}>
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
      </defs>

      {/* Soft atmospheric halo */}
      {!isNew && <circle cx={cx} cy={cy} r={49} fill={`url(#moon-glow-${uid})`} />}

      {/* Dark Earthshine side */}
      <circle cx={cx} cy={cy} r={r} fill="#141928" stroke="#334155" strokeWidth="1.2" />

      {/* Illuminated lunar surface */}
      <g clipPath={`url(#moon-clip-${uid})`}>
        {isFull && <circle cx={cx} cy={cy} r={r} fill={`url(#moon-lit-${uid})`} />}
        {litPath && <path d={litPath} fill={`url(#moon-lit-${uid})`} />}

        {/* Subtle lunar maria */}
        <g opacity={isNew ? 0.14 : 0.22} fill="#64748B">
          <ellipse cx="38" cy="36" rx="11" ry="8" transform="rotate(-18 38 36)" />
          <ellipse cx="56" cy="40" rx="8" ry="6" transform="rotate(14 56 40)" />
          <ellipse cx="64" cy="52" rx="7" ry="9" transform="rotate(-10 64 52)" />
          <ellipse cx="44" cy="57" rx="9" ry="6" transform="rotate(12 44 57)" />
          <circle cx="54" cy="68" r="4" />
        </g>
      </g>
    </svg>
  );
}
