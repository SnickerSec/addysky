import type { OrbitFate } from '@/lib/physics/orbital';

export function Badge({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'gold' | 'violet' | 'coral' }) {
  const color = tone === 'gold' ? 'text-gold' : tone === 'violet' ? 'text-nebula-soft' : tone === 'coral' ? 'text-coral-soft' : 'text-white';
  return (
    <span className="inline-flex items-baseline gap-1 rounded-lg border border-white/10 bg-black/45 px-2 py-1 font-mono text-xs leading-none backdrop-blur-sm">
      <span className="text-haze">{label}</span>
      <span className={`tabular-nums ${color}`}>{value}</span>
    </span>
  );
}

const FATE: Record<OrbitFate, { text: string; cls: string }> = {
  circular: { text: '● Circular orbit', cls: 'bg-mint/15 text-mint border-mint/30' },
  ellipse: { text: '◌ Elliptical orbit', cls: 'bg-nebula/15 text-nebula-soft border-nebula/30' },
  crash: { text: '✸ Star-crash course', cls: 'bg-coral/15 text-coral border-coral/30' },
  escape: { text: '➚ Escape trajectory', cls: 'bg-gold/15 text-gold border-gold/30' },
};

export function FateTag({ fate }: { fate: OrbitFate }) {
  const f = FATE[fate];
  return <span className={`rounded-lg border px-2 py-1 text-xs font-semibold backdrop-blur-sm ${f.cls}`}>{f.text}</span>;
}
