'use client';

import { useId } from 'react';
import type { EnemyDef } from '@/lib/spire/types';

export function EnemyArt({
  art,
  size = 96,
  dead = false,
}: {
  art: EnemyDef['art'];
  size?: number;
  dead?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${uid}-${name}`;
  const anim = (cls: string) => (dead ? undefined : cls);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden
      className={`mx-auto overflow-visible drop-shadow-[0_0_18px_rgba(129,140,248,0.3)] ${
        dead ? '' : 'spire-float'
      }`}
    >
      <defs>
        <radialGradient id={id('comet')} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0369A1" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('dwarf')} cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#9F1239" />
        </radialGradient>
        <radialGradient id={id('rogue')} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="55%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </radialGradient>
        <radialGradient id={id('magnetar')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor="#A5B4FC" />
          <stop offset="75%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#312E81" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('hyper')} cx="45%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="40%" stopColor="#FBBF24" />
          <stop offset="75%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#7C2D12" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('bh-ring')} cx="50%" cy="50%" r="50%">
          <stop offset="45%" stopColor="#000000" />
          <stop offset="62%" stopColor="#F59E0B" />
          <stop offset="80%" stopColor="#FB7185" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#4F46E5" stopOpacity="0" />
        </radialGradient>
      </defs>

      {art === 'comet' && (
        <g className={anim('spire-comet-glide')}>
          <path d="M22 72 Q54 44 88 18 Q62 56 34 80 Z" fill="#38BDF8" opacity="0.28" className={anim('spire-pulse-glow')} />
          <path d="M24 70 Q56 48 80 26 Q58 54 32 76 Z" fill="#BAE6FD" opacity="0.45" />
          <circle cx="30" cy="70" r="18" fill={`url(#${id('comet')})`} />
          <circle cx="30" cy="70" r="9" fill="#E0F2FE" className={anim('spire-pulse-glow')} />
        </g>
      )}

      {art === 'rogue' && (
        <>
          <ellipse
            cx="50"
            cy="54"
            rx="42"
            ry="12"
            fill="none"
            stroke="#818CF8"
            strokeOpacity="0.5"
            strokeWidth="3"
            transform="rotate(-18 50 54)"
          />
          <circle cx="50" cy="50" r="26" fill={`url(#${id('rogue')})`} />
          <path d="M26 45 Q50 54 74 42" fill="none" stroke="#CBD5E1" strokeOpacity="0.3" strokeWidth="3" />
          <path d="M28 57 Q50 65 72 54" fill="none" stroke="#64748B" strokeOpacity="0.45" strokeWidth="3" />
          <ellipse
            cx="50"
            cy="54"
            rx="42"
            ry="12"
            fill="none"
            stroke="#C7D2FE"
            strokeOpacity="0.72"
            strokeWidth="2.2"
            strokeDasharray="36 90"
            transform="rotate(-18 50 54)"
            className={anim('spire-path-active')}
          />
        </>
      )}

      {art === 'dwarf' && (
        <>
          <circle cx="50" cy="50" r="36" fill="#FB7185" opacity="0.18" className={anim('spire-pulse-glow')} />
          <g className={anim('spire-pulse-glow')}>
            <path d="M74 38 C90 22, 92 50, 76 58" fill="none" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M24 62 C10 74, 14 48, 26 42" fill="none" stroke="#FB7185" strokeWidth="3" strokeLinecap="round" />
          </g>
          <circle cx="50" cy="50" r="24" fill={`url(#${id('dwarf')})`} />
        </>
      )}

      {art === 'wisp' && (
        <>
          <circle
            cx="50"
            cy="50"
            r="34"
            fill="none"
            stroke="#A78BFA"
            strokeOpacity="0.5"
            strokeWidth="2.5"
            strokeDasharray="16 8"
            className={anim('spire-spin-slow')}
          />
          <circle
            cx="50"
            cy="50"
            r="24"
            fill="none"
            stroke="#F472B6"
            strokeOpacity="0.75"
            strokeWidth="3"
            strokeDasharray="24 10"
            className={anim('spire-spin-reverse')}
          />
          <circle cx="50" cy="50" r="13" fill="#FDE68A" className={anim('spire-pulse-glow')} />
          <circle cx="50" cy="50" r="7" fill="#FFFFFF" />
        </>
      )}

      {art === 'binary' && (
        <>
          <ellipse
            cx="50"
            cy="50"
            rx="36"
            ry="20"
            fill="none"
            stroke="#818CF8"
            strokeOpacity="0.4"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            transform="rotate(-22 50 50)"
          />
          <g className={anim('spire-spin-slow')}>
            <circle cx="34" cy="46" r="15" fill={`url(#${id('hyper')})`} />
            <circle cx="67" cy="54" r="12" fill={`url(#${id('magnetar')})`} />
            <path d="M46 48 Q54 45 58 51" fill="none" stroke="#FDE68A" strokeWidth="2" strokeDasharray="2 2" />
          </g>
        </>
      )}

      {art === 'magnetar' && (
        <>
          <g className={anim('spire-spin-slow')}>
            <ellipse cx="50" cy="50" rx="42" ry="20" fill="none" stroke="#818CF8" strokeWidth="2" opacity="0.55" />
            <ellipse cx="50" cy="50" rx="42" ry="20" fill="none" stroke="#38BDF8" strokeWidth="2" opacity="0.55" transform="rotate(60 50 50)" />
            <ellipse cx="50" cy="50" rx="42" ry="20" fill="none" stroke="#C084FC" strokeWidth="2" opacity="0.55" transform="rotate(120 50 50)" />
          </g>
          <circle cx="50" cy="50" r="22" fill={`url(#${id('magnetar')})`} className={anim('spire-pulse-glow')} />
          <circle cx="50" cy="50" r="9" fill="#FFFFFF" />
        </>
      )}

      {art === 'hypergiant' && (
        <>
          <circle cx="50" cy="50" r="44" fill={`url(#${id('hyper')})`} opacity="0.9" className={anim('spire-pulse-glow')} />
          <circle cx="50" cy="50" r="26" fill="#FDE68A" opacity="0.85" />
          <circle cx="50" cy="50" r="14" fill="#FFFFFF" />
          <path
            d="M50 6 L53 20 L47 20 Z M50 94 L53 80 L47 80 Z M6 50 L20 47 L20 53 Z M94 50 L80 47 L80 53 Z"
            fill="#FDE68A"
            opacity="0.85"
            className={anim('spire-spin-slow')}
          />
        </>
      )}

      {art === 'blackhole' && (
        <>
          <circle cx="50" cy="50" r="46" fill={`url(#${id('bh-ring')})`} className={anim('spire-pulse-glow')} />
          <ellipse
            cx="50"
            cy="52"
            rx="44"
            ry="11"
            fill="none"
            stroke="#FBBF24"
            strokeWidth="3.5"
            strokeDasharray="52 14"
            opacity="0.92"
            transform="rotate(-14 50 52)"
            className={anim('spire-path-active')}
          />
          <ellipse
            cx="50"
            cy="52"
            rx="34"
            ry="8"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="2"
            opacity="0.8"
            transform="rotate(-14 50 52)"
          />
          <circle cx="50" cy="50" r="19" fill="#04050A" stroke="#FBBF24" strokeWidth="1.5" />
        </>
      )}

      {art === 'pulsar' && (
        <>
          <g className={anim('spire-pulsar-sweep')}>
            <polygon points="50,50 18,4 34,4" fill="#38BDF8" opacity="0.6" />
            <polygon points="50,50 82,96 66,96" fill="#38BDF8" opacity="0.6" />
          </g>
          <ellipse
            cx="50"
            cy="50"
            rx="38"
            ry="14"
            fill="none"
            stroke="#C084FC"
            strokeWidth="2"
            strokeDasharray="24 8"
            opacity="0.7"
            transform="rotate(24 50 50)"
            className={anim('spire-path-active')}
          />
          <circle cx="50" cy="50" r="22" fill={`url(#${id('magnetar')})`} className={anim('spire-pulse-glow')} />
          <circle cx="50" cy="50" r="10" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
}
