'use client';

import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { MILKY_WAY_PARTS, type MilkyWayPart } from '@/lib/labActivities';
import { hashString, mulberry32 } from '@/lib/retentionStore';
import { play } from '@/lib/audio';

/** Edge-on view: 1 kpc = 9 px, so the 30 kpc disk spans 270 px. */
const KPC = 9;
const CX = 180;
const CY = 110;

/** Numbered spots on the side view, and what each one is. */
const SPOTS: Array<{ n: number; part: MilkyWayPart; x: number; y: number; why: string }> = [
  { n: 1, part: 'Halo', x: CX - 105, y: CY - 62, why: 'A huge, faint, round cloud of old stars around everything else.' },
  { n: 2, part: 'Globular cluster', x: CX + 70, y: CY - 70, why: 'A tight ball of old stars. About 150 of them orbit in the halo.' },
  { n: 3, part: 'Bulge', x: CX, y: CY - 22, why: 'The thick, crowded middle, mostly old stars, with a black hole at the very center.' },
  { n: 4, part: 'Disk', x: CX - 120, y: CY, why: 'The thin, flat part with the spiral arms, young stars, gas and dust.' },
  { n: 5, part: 'Sun', x: CX + 8.2 * KPC, y: CY, why: 'In the disk, about 8 kpc (27,000 light-years) from the center, between two arms.' },
];

const CLUSTERS = (() => {
  const rng = mulberry32(hashString('milky-way-clusters'));
  return Array.from({ length: 22 }, () => {
    const a = rng() * Math.PI * 2;
    const d = 20 + rng() * 75;
    return { x: CX + Math.cos(a) * d * 1.45, y: CY + Math.sin(a) * d * 0.9 };
  }).filter((c) => Math.abs(c.y - CY) > 8);
})();

const SKY_STARS = (() => {
  const rng = mulberry32(hashString('milky-way-sky'));
  return Array.from({ length: 260 }, () => {
    const x = rng() * 360;
    // Most stars crowd toward the band, and more toward the center.
    const spread = 6 + rng() * 40;
    const y = 55 + (rng() - 0.5) * spread;
    return { x, y, s: 0.3 + rng() * 0.9 };
  });
})();

const DUST_PATH =
  'M0 54 C40 50 70 58 110 53 S160 48 180 56 S230 60 260 52 S320 50 360 55 L360 60 C320 58 290 63 260 59 S210 66 180 62 S130 57 110 60 S50 64 0 60 Z';

/** Called when she checks a round; `allRight` says whether every answer was right. */
export function MilkyWayLab({ onDone }: { onDone?: (allRight: boolean) => void } = {}) {
  const [answers, setAnswers] = useState<Record<number, MilkyWayPart | ''>>({});
  const [checked, setChecked] = useState(false);
  const [infrared, setInfrared] = useState(false);
  const [dustPick, setDustPick] = useState<string | null>(null);
  const right = SPOTS.filter((s) => answers[s.n] === s.part).length;

  return (
    <div>
      <h3 className="text-sm font-bold uppercase tracking-wider text-haze">1. Name the parts</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-300">
        This is our galaxy seen edge-on, from far outside. Name each numbered part.
      </p>
      <div className="mt-3 overflow-hidden rounded-2xl border border-card-line bg-ink-900">
        <svg viewBox="0 0 360 220" className="block w-full" role="img" aria-label="The Milky Way seen edge-on, with five numbered parts">
          <defs>
            <radialGradient id="mw-halo">
              <stop offset="0%" stopColor="#818CF8" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#818CF8" stopOpacity={0} />
            </radialGradient>
            <radialGradient id="mw-bulge">
              <stop offset="0%" stopColor="#FFF7E0" />
              <stop offset="60%" stopColor="#FDE68A" stopOpacity={0.85} />
              <stop offset="100%" stopColor="#FDE68A" stopOpacity={0} />
            </radialGradient>
            <linearGradient id="mw-disk" x1="0" x2="1">
              <stop offset="0%" stopColor="#C7D2FE" stopOpacity={0} />
              <stop offset="20%" stopColor="#C7D2FE" stopOpacity={0.7} />
              <stop offset="50%" stopColor="#E0E7FF" stopOpacity={1} />
              <stop offset="80%" stopColor="#C7D2FE" stopOpacity={0.7} />
              <stop offset="100%" stopColor="#C7D2FE" stopOpacity={0} />
            </linearGradient>
          </defs>
          <ellipse cx={CX} cy={CY} rx={160} ry={100} fill="url(#mw-halo)" />
          {CLUSTERS.map((c, i) => (
            <circle key={i} cx={c.x} cy={c.y} r={1.6} fill="#C7D2FE" opacity={0.75} />
          ))}
          <ellipse cx={CX} cy={CY} rx={15 * KPC} ry={4} fill="url(#mw-disk)" />
          <ellipse cx={CX} cy={CY} rx={15 * KPC * 0.9} ry={1} fill="#1E1B2E" opacity={0.7} />
          <ellipse cx={CX} cy={CY} rx={30} ry={20} fill="url(#mw-bulge)" />
          <circle cx={CX + 8.2 * KPC} cy={CY} r={2.4} fill="#FBBF24" />
          {SPOTS.map((s) => {
            const lx = s.x + (s.n === 5 ? 6 : s.n === 4 ? -2 : 10);
            const ly = s.y + (s.n === 4 || s.n === 5 ? 20 : -2);
            const state = checked ? (answers[s.n] === s.part ? '#34D399' : '#FB7185') : '#FBBF24';
            return (
              <g key={s.n}>
                <line x1={s.x} y1={s.y} x2={lx} y2={ly - 6} stroke={state} strokeWidth={0.8} />
                <circle cx={lx} cy={ly} r={8} fill="#0B0E17" stroke={state} strokeWidth={1.5} />
                <text x={lx} y={ly + 3.5} fill={state} fontSize={10} fontWeight={800} textAnchor="middle">
                  {s.n}
                </text>
              </g>
            );
          })}
          <g stroke="#94A3B8" strokeWidth={1}>
            <line x1={20} y1={205} x2={20 + 10 * KPC} y2={205} />
            <line x1={20} y1={201} x2={20} y2={209} />
            <line x1={20 + 10 * KPC} y1={201} x2={20 + 10 * KPC} y2={209} />
          </g>
          <text x={20 + 5 * KPC} y={198} fill="#94A3B8" fontSize={9} textAnchor="middle">
            10 kpc
          </text>
        </svg>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {SPOTS.map((s) => (
          <label key={s.n} className="flex items-center gap-2 text-sm font-semibold text-white">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-gold text-xs text-gold">{s.n}</span>
            <select
              value={answers[s.n] ?? ''}
              disabled={checked}
              onChange={(e) => setAnswers((a) => ({ ...a, [s.n]: e.target.value as MilkyWayPart }))}
              className={`min-h-11 flex-1 rounded-xl border bg-ink-700 px-3 text-base text-white ${
                checked ? (answers[s.n] === s.part ? 'border-mint' : 'border-coral') : 'border-card-line'
              }`}
            >
              <option value="">Choose…</option>
              {MILKY_WAY_PARTS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      {checked && (
        <ul className="mt-3 space-y-1.5 rounded-2xl border border-card-line bg-ink-700 p-3 text-sm leading-relaxed text-slate-300">
          <li className={`font-semibold ${right === SPOTS.length ? 'text-mint-soft' : 'text-coral-soft'}`}>
            {right} of {SPOTS.length} right.
          </li>
          {SPOTS.map((s) => (
            <li key={s.n} className="flex gap-2">
              {answers[s.n] === s.part ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint" aria-label="Right" />
              ) : (
                <X className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-label="Wrong" />
              )}
              <span>
                <b className="text-white">
                  {s.n}. {s.part}:
                </b>{' '}
                {s.why}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={checked}
          onClick={() => {
            setChecked(true);
            play(right === SPOTS.length ? 'correct' : 'wrong');
            onDone?.(right === SPOTS.length);
          }}
          className="min-h-11 rounded-xl bg-mint px-4 text-sm font-bold text-ink disabled:opacity-50"
        >
          Check
        </button>
        {checked && (
          <button
            type="button"
            onClick={() => {
              play('tap');
              setAnswers({});
              setChecked(false);
            }}
            className="min-h-11 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200"
          >
            Try again
          </button>
        )}
      </div>

      <h3 className="mt-6 text-sm font-bold uppercase tracking-wider text-haze">2. Look through the dust</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-300">
        From inside the disk, the galaxy is a band of light across the sky, with the center in the middle of this view. Switch between visible and
        infrared light.
      </p>
      <div className="mt-3 overflow-hidden rounded-2xl border border-card-line bg-ink-900">
        <svg viewBox="0 0 360 110" className="block w-full" role="img" aria-label={`The Milky Way band in ${infrared ? 'infrared' : 'visible'} light`}>
          <defs>
            <radialGradient id="mw-ir-bulge">
              <stop offset="0%" stopColor="#FFF1D6" />
              <stop offset="100%" stopColor="#FDBA74" stopOpacity={0} />
            </radialGradient>
            <linearGradient id="mw-band" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C7D2FE" stopOpacity={0} />
              <stop offset="50%" stopColor={infrared ? '#FDBA74' : '#C7D2FE'} stopOpacity={infrared ? 0.55 : 0.4} />
              <stop offset="100%" stopColor="#C7D2FE" stopOpacity={0} />
            </linearGradient>
          </defs>
          <rect x={0} y={30} width={360} height={50} fill="url(#mw-band)" />
          {SKY_STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.s} fill={infrared ? '#FED7AA' : '#E2E8F0'} opacity={0.8} />
          ))}
          {infrared ? (
            <ellipse cx={180} cy={56} rx={34} ry={14} fill="url(#mw-ir-bulge)" />
          ) : (
            <path d={DUST_PATH} fill="#05060A" opacity={0.92} transform="translate(0 -1) scale(1 1)" />
          )}
          <text x={8} y={16} fill="#94A3B8" fontSize={11} fontWeight={700}>
            {infrared ? 'Infrared' : 'Visible light'}
          </text>
          <text x={180} y={104} fill="#94A3B8" fontSize={9} textAnchor="middle">
            toward the center
          </text>
        </svg>
      </div>
      <div role="group" aria-label="Kind of light" className="mt-2 inline-grid grid-cols-2 gap-1 rounded-xl border border-card-line bg-ink-700 p-1">
        {[false, true].map((ir) => (
          <button
            key={String(ir)}
            type="button"
            aria-pressed={infrared === ir}
            onClick={() => {
              play('toggle');
              setInfrared(ir);
            }}
            className={`min-h-10 rounded-lg px-4 text-sm font-semibold ${infrared === ir ? 'bg-gold text-ink' : 'text-haze'}`}
          >
            {ir ? 'Infrared' : 'Visible'}
          </button>
        ))}
      </div>

      <p className="mt-4 text-sm font-semibold text-white">Why is there a dark lane through the band in visible light?</p>
      <div className="mt-2 grid gap-2">
        {DUST_CHOICES.map((c) => {
          const picked = dustPick === c.text;
          return (
            <button
              key={c.text}
              type="button"
              disabled={!!dustPick}
              onClick={() => {
                setDustPick(c.text);
                play(c.right ? 'correct' : 'wrong');
              }}
              className={`min-h-11 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition ${
                picked ? (c.right ? 'border-mint bg-mint/15 text-mint-soft' : 'border-coral bg-coral/15 text-coral-soft') : dustPick && c.right ? 'border-mint text-mint-soft' : 'border-card-line text-slate-200'
              }`}
            >
              {c.text}
            </button>
          );
        })}
      </div>
      {dustPick && (
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          Dust in the disk absorbs visible light, so we can only see a few thousand light-years along the band. Infrared light has longer waves that get
          through the dust, so infrared cameras can see the crowded bulge around the center.
          {dustPick !== DUST_CHOICES.find((c) => c.right)?.text && ' Switch to infrared to see what the dust was hiding.'}
        </p>
      )}
    </div>
  );
}

const DUST_CHOICES = [
  { text: 'There are no stars in that part of the galaxy.', right: false },
  { text: 'Dust in the disk blocks the light of the stars behind it.', right: true },
  { text: 'It’s the gap between two spiral arms.', right: false },
  { text: 'The black hole at the center swallows the light.', right: false },
];
