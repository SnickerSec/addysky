'use client';

import { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { craterField, type Crater, type Terrain } from '@/lib/labActivities';
import { play } from '@/lib/audio';

const LOOK: Record<Terrain, { ground: string; floor: string; rim: string }> = {
  highlands: { ground: '#B9B5AC', floor: '#8E8A82', rim: '#E4E1DA' },
  mare: { ground: '#5E5D5A', floor: '#45443F', rim: '#8A8985' },
};

/** Called when she checks a round; `allRight` says whether every answer was right. */
export function CraterLab({ onDone }: { onDone?: (allRight: boolean) => void } = {}) {
  const [round, setRound] = useState(0);
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [pick, setPick] = useState<'A' | 'B' | null>(null);
  // Which region is the highlands changes from round to round.
  const regions: Array<{ name: 'A' | 'B'; terrain: Terrain }> =
    round % 2 === 0
      ? [
          { name: 'A', terrain: 'mare' },
          { name: 'B', terrain: 'highlands' },
        ]
      : [
          { name: 'A', terrain: 'highlands' },
          { name: 'B', terrain: 'mare' },
        ];
  const fields = regions.map((g) => ({ ...g, craters: craterField(round, g.terrain) }));
  const countFor = (name: string) => [...marked].filter((k) => k.startsWith(`${name}-`)).length;
  const older = fields.find((f) => f.terrain === 'highlands')!;
  const younger = fields.find((f) => f.terrain === 'mare')!;
  const ratio = older.craters.length / younger.craters.length;

  const toggle = (key: string) => {
    if (pick) return;
    play('tap');
    setMarked((m) => {
      const n = new Set(m);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  };

  return (
    <div>
      <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-slate-300 marker:text-haze">
        <li>These are two patches of the Moon the same size. Tap every crater in both to count it. Tap again to unmark one.</li>
        <li>Craters pile up over time, so the surface with more craters per area has been exposed longer.</li>
        <li>Then pick which surface is older.</li>
      </ol>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {fields.map((f) => (
          <figure key={f.name}>
            <svg viewBox="0 0 100 100" className="block w-full touch-manipulation rounded-xl" role="group" aria-label={`Region ${f.name}: tap craters to count them`}>
              <rect width={100} height={100} fill={LOOK[f.terrain].ground} />
              {f.craters.map((c, i) => (
                <CraterMark key={i} crater={c} look={LOOK[f.terrain]} on={marked.has(`${f.name}-${i}`)} onTap={() => toggle(`${f.name}-${i}`)} />
              ))}
            </svg>
            <figcaption className="mt-1 text-center text-sm font-semibold text-white">
              Region {f.name}: <span className="text-gold">{countFor(f.name)}</span> counted
            </figcaption>
          </figure>
        ))}
      </div>

      <p className="mt-4 text-sm font-semibold text-white">Which surface is older?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(['A', 'B'] as const).map((name) => (
          <button
            key={name}
            type="button"
            disabled={!!pick}
            onClick={() => {
              setPick(name);
              play(name === older.name ? 'correct' : 'wrong');
              onDone?.(name === older.name);
            }}
            className={`min-h-11 rounded-xl px-5 text-sm font-bold transition ${
              pick === name ? (name === older.name ? 'bg-mint text-ink' : 'bg-coral text-ink') : 'bg-gold text-ink disabled:opacity-50'
            }`}
          >
            Region {name}
          </button>
        ))}
      </div>

      {pick && (
        <div
          className={`mt-3 rounded-2xl border p-3 text-sm leading-relaxed ${
            pick === older.name ? 'border-mint/40 bg-mint/10 text-mint-soft' : 'border-coral/40 bg-coral/10 text-coral-soft'
          }`}
        >
          <p className="flex gap-2">
            {pick === older.name ? <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
            <span>
              Region {older.name} is older. It has {older.craters.length} craters to region {younger.name}’s {younger.craters.length}, about{' '}
              {Math.round(ratio)} times as many
              {countFor('A') + countFor('B') < older.craters.length + younger.craters.length && ' (some were left uncounted)'}.
            </span>
          </p>
          <p className="mt-2 text-slate-300">
            Region {older.name} is like the bright lunar <b className="text-white">highlands</b>, about 4.4 billion years old. Region {younger.name} is
            like a dark <b className="text-white">mare</b>, where lava flooded older craters about 3–3.9 billion years ago and wiped the count clean.
            Having {Math.round(ratio)} times the craters doesn’t mean {Math.round(ratio)} times the age: impacts were far more common early in the
            solar system, so the oldest surfaces collected most of their craters in their first few hundred million years.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          play('tap');
          setRound((n) => n + 1);
          setMarked(new Set());
          setPick(null);
        }}
        className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200"
      >
        <RotateCcw className="h-4 w-4" aria-hidden /> New photos
      </button>
    </div>
  );
}

function CraterMark({ crater: c, look, on, onTap }: { crater: Crater; look: (typeof LOOK)[Terrain]; on: boolean; onTap: () => void }) {
  return (
    <g onClick={onTap} className="cursor-pointer">
      {/* Lit from the upper left: a bright rim on the far side, a shadowed floor. */}
      <circle cx={c.x} cy={c.y} r={c.r} fill={look.floor} />
      <circle cx={c.x + c.r * 0.18} cy={c.y + c.r * 0.18} r={c.r * 0.82} fill="none" stroke={look.rim} strokeWidth={Math.max(0.5, c.r * 0.16)} opacity={0.8} />
      {on && <circle cx={c.x} cy={c.y} r={c.r + 1.2} fill="none" stroke="#FBBF24" strokeWidth={1.1} />}
      {/* Bigger invisible target so small craters are easy to tap. */}
      <circle cx={c.x} cy={c.y} r={Math.max(c.r + 1, 4.5)} fill="transparent" />
    </g>
  );
}
