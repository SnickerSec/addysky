'use client';

import { useId, useState, type ReactNode } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { GALAXY_TYPES, ellipticalClass, galaxyDeck, type Galaxy, type GalaxyType } from '@/lib/labActivities';
import { hashString, mulberry32 } from '@/lib/retentionStore';
import { play } from '@/lib/audio';

const HINT: Record<GalaxyType, string> = {
  Elliptical: 'A smooth, featureless oval of old stars, brightest in the middle, with no arms or dust.',
  Spiral: 'A bright bulge with arms winding out of it in a flat disk.',
  'Barred spiral': 'The arms start from the ends of a straight bar of stars through the middle.',
  Irregular: 'No clear shape: patchy clumps, often with bright blue knots of new stars.',
};

/** Called when she checks a round; `allRight` says whether every answer was right. */
export function GalaxyLab({ onDone }: { onDone?: (allRight: boolean) => void } = {}) {
  const [round, setRound] = useState(0);
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<GalaxyType[]>([]);
  const deck = galaxyDeck(round);
  const done = index >= deck.length;
  const g = deck[Math.min(index, deck.length - 1)];
  const pick = picks[index];
  const score = picks.filter((p, i) => p === deck[i].type).length;

  return (
    <div>
      <p className="text-sm leading-relaxed text-slate-300">
        Sort each galaxy into one of Hubble’s types. For ellipticals, the E number says how stretched it is: E0 is round and E7 is the flattest.
      </p>

      {done ? (
        <div className="mt-3 rounded-2xl border border-card-line bg-ink-700 p-4 text-center">
          <p className="font-display text-3xl text-white">
            {score}/{deck.length}
          </p>
          <p className="mt-1 text-sm text-haze">{score === deck.length ? 'Every one right.' : 'Try a new set to practise more.'}</p>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {deck.map((d, i) => (
              <div key={i} className={`overflow-hidden rounded-xl border ${picks[i] === d.type ? 'border-mint' : 'border-coral'}`}>
                <GalaxyPicture galaxy={d} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-haze">
            Galaxy {index + 1} of {deck.length}
          </p>
          <div className="mx-auto mt-1 max-w-[16rem] overflow-hidden rounded-2xl border border-card-line">
            <GalaxyPicture key={`${round}-${index}`} galaxy={g} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {GALAXY_TYPES.map((t) => {
              const chosen = pick === t;
              const right = t === g.type;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={!!pick}
                  onClick={() => {
                    setPicks((p) => {
                      const n = [...p];
                      n[index] = t;
                      return n;
                    });
                    play(right ? 'correct' : 'wrong');
                    // The round is done with the last galaxy.
                    if (index === deck.length - 1) onDone?.(score + (right ? 1 : 0) === deck.length);
                  }}
                  className={`min-h-12 rounded-xl border px-3 text-sm font-bold transition ${
                    chosen
                      ? right
                        ? 'border-mint bg-mint/15 text-mint-soft'
                        : 'border-coral bg-coral/15 text-coral-soft'
                      : pick && right
                        ? 'border-mint text-mint-soft'
                        : 'border-card-line bg-ink-700 text-slate-200'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
          {pick && (
            <div className={`mt-3 rounded-2xl border p-3 text-sm leading-relaxed ${pick === g.type ? 'border-mint/40 bg-mint/10 text-mint-soft' : 'border-coral/40 bg-coral/10 text-coral-soft'}`}>
              <p className="flex gap-2">
                {pick === g.type ? <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
                <span>
                  {g.type === 'Elliptical' ? `Elliptical, ${ellipticalClass(g.axisRatio)}. ` : `${g.type}. `}
                  {HINT[g.type]}
                </span>
              </p>
            </div>
          )}
          {pick && (
            <button
              type="button"
              onClick={() => {
                play('tap');
                setIndex((i) => i + 1);
              }}
              className="mt-3 min-h-11 rounded-xl bg-gold px-5 text-sm font-bold text-ink"
            >
              {index + 1 < deck.length ? 'Next galaxy' : 'See score'}
            </button>
          )}
        </>
      )}

      {(done || index > 0) && (
        <button
          type="button"
          onClick={() => {
            play('tap');
            setRound((r) => r + 1);
            setIndex(0);
            setPicks([]);
          }}
          className="ml-2 mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200"
        >
          <RotateCcw className="h-4 w-4" aria-hidden /> New galaxies
        </button>
      )}
    </div>
  );
}

/** A made-up telescope picture of a galaxy of the given type. */
function GalaxyPicture({ galaxy: g }: { galaxy: Galaxy }) {
  const id = useId().replace(/:/g, '');
  const rng = mulberry32(g.seed);
  const blur = `blur-${id}`;
  const glow = `glow-${id}`;

  let body: ReactNode;
  if (g.type === 'Elliptical') {
    body = <ellipse cx={0} cy={0} rx={70} ry={70 * g.axisRatio} fill={`url(#${glow})`} />;
  } else if (g.type === 'Irregular') {
    const blobs = Array.from({ length: 7 }, () => ({
      x: (rng() - 0.5) * 90,
      y: (rng() - 0.5) * 70,
      r: 10 + rng() * 22,
      blue: rng() < 0.45,
    }));
    body = (
      <g filter={`url(#${blur})`}>
        {blobs.map((b, i) => (
          <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={b.blue ? '#A5B4FC' : '#E2E8F0'} opacity={0.45} />
        ))}
        {blobs.slice(0, 4).map((b, i) => (
          <circle key={`k${i}`} cx={b.x + (rng() - 0.5) * 10} cy={b.y + (rng() - 0.5) * 10} r={3} fill="#DBEAFE" />
        ))}
      </g>
    );
  } else {
    const barred = g.type === 'Barred spiral';
    const core = 10 + g.bulge * 10;
    const start = barred ? core * 2.6 : core * 0.9;
    // More turns for tighter arms.
    const turns = Math.PI * (1.1 + (0.4 - g.winding) * 4);
    const b = Math.log(88 / start) / turns;
    const arms = [0, Math.PI].map((phase) => {
      const pts: string[] = [];
      for (let i = 0; i <= 60; i++) {
        const t = (turns * i) / 60;
        const r = start * Math.exp(b * t);
        pts.push(`${(r * Math.cos(t + phase)).toFixed(1)},${(r * Math.sin(t + phase)).toFixed(1)}`);
      }
      return pts.join(' ');
    });
    const knots = Array.from({ length: 10 }, () => {
      const t = rng() * turns;
      const r = start * Math.exp(b * t);
      const phase = rng() < 0.5 ? 0 : Math.PI;
      return { x: r * Math.cos(t + phase), y: r * Math.sin(t + phase) };
    });
    body = (
      <g transform={`scale(1 ${g.axisRatio.toFixed(2)})`}>
        <ellipse cx={0} cy={0} rx={70} ry={70} fill="#818CF8" opacity={0.1} filter={`url(#${blur})`} />
        <g filter={`url(#${blur})`} fill="none" strokeLinecap="round">
          {arms.map((d, i) => (
            <polyline key={i} points={d} stroke="#C7D2FE" strokeWidth={9} opacity={0.55} />
          ))}
        </g>
        {knots.map((k, i) => (
          <circle key={i} cx={k.x} cy={k.y} r={1.8} fill="#DBEAFE" />
        ))}
        {barred && <ellipse cx={0} cy={0} rx={start + 2} ry={core * 0.55} fill="#FDE68A" opacity={0.75} filter={`url(#${blur})`} />}
        <circle cx={0} cy={0} r={core} fill={`url(#${glow})`} />
      </g>
    );
  }

  return (
    <svg viewBox="-100 -100 200 200" className="block w-full bg-ink-900" role="img" aria-label="A galaxy to classify">
      <defs>
        <filter id={blur} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={4} />
        </filter>
        <radialGradient id={glow}>
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="35%" stopColor="#FDE68A" stopOpacity={0.8} />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity={0} />
        </radialGradient>
      </defs>
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={`s${i}`} cx={(rng() - 0.5) * 196} cy={(rng() - 0.5) * 196} r={0.5 + rng() * 0.7} fill="#CBD5E1" />
      ))}
      <g transform={`rotate(${g.angle})`}>{body}</g>
    </svg>
  );
}
