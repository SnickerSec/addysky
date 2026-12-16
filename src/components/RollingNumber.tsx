'use client';

import { useEffect, useRef, useState } from 'react';

/** Animated roll-up counter (ease-out) that pops when the value increases. */
export function RollingNumber({ value, className = '', duration = 700 }: { value: number; className?: string; duration?: number }) {
  const [shown, setShown] = useState(value);
  const [bump, setBump] = useState(0);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (value > start) setBump((b) => b + 1);
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      const v = Math.round(start + (value - start) * e);
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, duration]);
  return (
    <span key={bump} className={`inline-block tabular-nums ${bump ? 'animate-pop' : ''} ${className}`}>
      {shown.toLocaleString()}
    </span>
  );
}
