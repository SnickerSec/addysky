'use client';

import type { CardType } from '@/lib/spire/types';
import type { Point } from './CombatVfx';

interface Props {
  from: Point;
  to: Point;
  locked: boolean;
  tone: CardType;
}

const ARC_COLORS: Record<CardType, { main: string; glow: string; locked: string }> = {
  attack: {
    main: '#FB7185',
    glow: 'rgba(251, 113, 133, 0.45)',
    locked: '#FBBF24',
  },
  skill: {
    main: '#818CF8',
    glow: 'rgba(129, 140, 248, 0.45)',
    locked: '#38BDF8',
  },
  power: {
    main: '#FBBF24',
    glow: 'rgba(251, 191, 36, 0.45)',
    locked: '#FDE68A',
  },
};

function quadPoint(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

export function TargetingArc({ from, to, locked, tone }: Props) {
  const palette = ARC_COLORS[tone];
  const strokeColor = locked ? palette.locked : palette.main;

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const arcLift = Math.max(64, Math.min(180, dist * 0.34));
  const ctrl: Point = {
    x: (from.x + to.x) / 2,
    y: Math.min(from.y, to.y) - arcLift,
  };

  // Tangent at t=1 is (to - ctrl)
  const angleDeg = (Math.atan2(to.y - ctrl.y, to.x - ctrl.x) * 180) / Math.PI;
  const pathD = `M ${from.x} ${from.y} Q ${ctrl.x} ${ctrl.y} ${to.x} ${to.y}`;
  const nodes = [0.18, 0.36, 0.54, 0.72, 0.88].map((t) => ({
    pt: quadPoint(from, ctrl, to, t),
    r: 2.2 + t * 2.8,
    opacity: 0.45 + t * 0.55,
  }));

  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 z-50 h-full w-full overflow-visible"
      style={{ filter: `drop-shadow(0 0 10px ${palette.glow})` }}
    >
      {/* Origin anchor pulse */}
      <circle cx={from.x} cy={from.y} r="6" fill={strokeColor} opacity="0.45" />
      <circle cx={from.x} cy={from.y} r="3" fill="#FFFFFF" opacity="0.9" />

      {/* Outer soft glow stroke */}
      <path
        d={pathD}
        fill="none"
        stroke={strokeColor}
        strokeWidth={locked ? 9 : 6}
        strokeLinecap="round"
        opacity={locked ? 0.32 : 0.2}
      />

      {/* Animated dashed cosmic beam */}
      <path
        d={pathD}
        fill="none"
        stroke={strokeColor}
        strokeWidth={locked ? 3.5 : 2.6}
        strokeLinecap="round"
        strokeDasharray="10 8"
        className="spire-path-active"
      />

      {/* Energy beads along the curve */}
      {nodes.map((n, i) => (
        <circle
          key={i}
          cx={n.pt.x}
          cy={n.pt.y}
          r={locked ? n.r * 1.15 : n.r}
          fill={i === nodes.length - 1 ? '#FFFFFF' : strokeColor}
          opacity={n.opacity}
        />
      ))}

      {/* Locked reticle ring around target */}
      {locked && (
        <g transform={`translate(${to.x} ${to.y})`}>
          <circle
            r="26"
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeDasharray="12 8"
            opacity="0.9"
            className="spire-spin-slow"
          />
          <circle r="15" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.6" />
        </g>
      )}

      {/* Glowing directional arrowhead */}
      <g transform={`translate(${to.x} ${to.y}) rotate(${angleDeg})`}>
        <polygon
          points="10,0 -8,-8 -4,0 -8,8"
          fill={locked ? '#FFFFFF' : strokeColor}
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
