'use client';

import { useEffect, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { LY_PER_PC, closeEnough, distanceParsecs, parallaxRound } from '@/lib/labActivities';
import { play } from '@/lib/audio';
import { NumberField, parseAnswer } from './NumberField';

/** Pixels per arcsecond in the photos. */
const SCALE = 160;
const W = 360;
const CX = W / 2;
const CY = 72;
const RULER_Y = 168;

type Photo = 'jan' | 'jul';

/** Called when she checks a round; `allRight` says whether every answer was right. */
export function ParallaxLab({ onDone }: { onDone?: (allRight: boolean) => void } = {}) {
  const [round, setRound] = useState(0);
  const [photo, setPhoto] = useState<Photo>('jan');
  const [blinking, setBlinking] = useState(false);
  const [both, setBoth] = useState(false);
  const [shift, setShift] = useState('');
  const [angle, setAngle] = useState('');
  const [dist, setDist] = useState('');
  const [checked, setChecked] = useState(false);
  const r = parallaxRound(round);
  const p = r.parallax;

  useEffect(() => {
    if (!blinking) return;
    const id = window.setInterval(() => setPhoto((f) => (f === 'jan' ? 'jul' : 'jan')), 700);
    return () => window.clearInterval(id);
  }, [blinking]);

  const shiftOk = closeEnough(parseAnswer(shift), 2 * p, 0, 0.026);
  const angleOk = closeEnough(parseAnswer(angle), p, 0, 0.013);
  const distOk = closeEnough(parseAnswer(dist), distanceParsecs(p), 0.05);
  const distFromTheirAngle = closeEnough(parseAnswer(dist), 1 / parseAnswer(angle), 0.05);
  const allOk = shiftOk && angleOk && distOk;

  const next = () => {
    play('tap');
    setRound((n) => n + 1);
    setShift('');
    setAngle('');
    setDist('');
    setChecked(false);
    setBoth(false);
  };

  const starX = (ph: Photo) => CX + (ph === 'jan' ? -p : p) * SCALE;
  const starY = CY + r.target.y * SCALE;

  return (
    <div>
      <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-slate-300 marker:text-haze">
        <li>
          These two photos of the same patch of sky were taken six months apart, from opposite sides of Earth’s orbit. Blink between them: the
          faraway background stars stay put, but the nearby star in the circle shifts.
        </li>
        <li>Use the scale under the photo to measure how far the star moved, in arcseconds (″).</li>
        <li>
          The parallax angle is <b className="text-white">half</b> that shift, because the baseline that counts is 1 AU, the Sun to Earth, not
          the full width of the orbit.
        </li>
        <li>
          Distance in parsecs = 1 ÷ parallax. A parsec is {LY_PER_PC} light-years.
        </li>
      </ol>

      <div className="mt-3 overflow-hidden rounded-2xl border border-card-line bg-ink-900">
        <svg viewBox={`0 0 ${W} 200`} className="block w-full" role="img" aria-label={`Star field photographed in ${photo === 'jan' ? 'January' : 'July'}`}>
          {r.background.map((s, i) => (
            <circle key={i} cx={CX + s.x * SCALE} cy={CY + s.y * SCALE} r={s.size} fill="#cbd5e1" />
          ))}
          {(both ? (['jan', 'jul'] as const) : [photo]).map((ph) => (
            <g key={ph}>
              <circle cx={starX(ph)} cy={starY} r={2.6} fill={both ? (ph === 'jan' ? '#C7D2FE' : '#FDE68A') : '#ffffff'} />
              <circle cx={starX(ph)} cy={starY} r={9} fill="none" stroke="#FB7185" strokeWidth={1} opacity={both ? 0.5 : 0.9} />
              {both && (
                <line x1={starX(ph)} y1={starY + 10} x2={starX(ph)} y2={RULER_Y} stroke={ph === 'jan' ? '#C7D2FE' : '#FDE68A'} strokeDasharray="2 3" strokeWidth={0.8} />
              )}
            </g>
          ))}
          <text x={8} y={16} fill="#94A3B8" fontSize={11} fontWeight={700}>
            {both ? 'January + July' : photo === 'jan' ? 'January' : 'July'}
          </text>
          <Ruler />
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            play('toggle');
            setBoth(false);
            setBlinking(false);
            setPhoto((f) => (f === 'jan' ? 'jul' : 'jan'));
          }}
          className="min-h-11 rounded-xl bg-gold px-4 text-sm font-bold text-ink"
        >
          Show {photo === 'jan' ? 'July' : 'January'}
        </button>
        <button
          type="button"
          aria-pressed={blinking}
          onClick={() => {
            play('toggle');
            setBoth(false);
            setBlinking((b) => !b);
          }}
          className={`min-h-11 rounded-xl border px-4 text-sm font-semibold ${blinking ? 'border-gold text-gold' : 'border-slate-500 text-slate-200'}`}
        >
          {blinking ? 'Stop blinking' : 'Blink'}
        </button>
        <button
          type="button"
          aria-pressed={both}
          onClick={() => {
            play('toggle');
            setBlinking(false);
            setBoth((b) => !b);
          }}
          className={`min-h-11 rounded-xl border px-4 text-sm font-semibold ${both ? 'border-gold text-gold' : 'border-slate-500 text-slate-200'}`}
        >
          Overlay both
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <NumberField label="Shift between photos" unit="″" value={shift} onChange={setShift} result={checked ? shiftOk : undefined} />
        <NumberField label="Parallax angle" unit="″" value={angle} onChange={setAngle} result={checked ? angleOk : undefined} />
        <NumberField label="Distance" unit="pc" value={dist} onChange={setDist} result={checked ? distOk : undefined} />
      </div>

      {checked && (
        <div className={`mt-3 rounded-2xl border p-3 text-sm leading-relaxed ${allOk ? 'border-mint/40 bg-mint/10 text-mint-soft' : 'border-coral/40 bg-coral/10 text-coral-soft'}`}>
          {allOk ? (
            <p className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                Right. The star shifted {fmt(2 * p)}″, so its parallax is {fmt(p)}″ and it’s {fmt(distanceParsecs(p), 1)} parsecs away, about{' '}
                {fmt(distanceParsecs(p) * LY_PER_PC, 1)} light-years. A smaller shift would mean a more distant star.
              </span>
            </p>
          ) : (
            <p className="flex gap-2">
              <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                {!shiftOk
                  ? 'Check the shift: turn on Overlay both and read where each dashed line meets the scale. The shift is the gap between them.'
                  : !angleOk
                    ? 'The shift is right. The parallax angle is half of it.'
                    : distFromTheirAngle
                      ? 'Your division is right, but redo it with the corrected parallax angle.'
                      : 'Divide 1 by the parallax angle to get parsecs.'}
              </span>
            </p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setChecked(true);
            play(allOk ? 'correct' : 'wrong');
            // Only a filled-in round counts as done.
            if ([shift, angle, dist].every((v) => v.trim() !== '')) onDone?.(allOk);
          }}
          className="min-h-11 rounded-xl bg-mint px-4 text-sm font-bold text-ink"
        >
          Check
        </button>
        <button type="button" onClick={next} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200">
          <RotateCcw className="h-4 w-4" aria-hidden /> Another star
        </button>
      </div>
    </div>
  );
}

/** Scale from −1″ to +1″, with ticks every 0.05″. */
function Ruler() {
  const ticks = Array.from({ length: 41 }, (_, i) => Math.round((i - 20) * 5) / 100);
  return (
    <g>
      <line x1={CX - SCALE} y1={RULER_Y} x2={CX + SCALE} y2={RULER_Y} stroke="#94A3B8" strokeWidth={1} />
      {ticks.map((t, i) => {
        const x = CX + t * SCALE;
        const major = i % 2 === 0;
        const label = i % 4 === 0;
        return (
          <g key={t}>
            <line x1={x} y1={RULER_Y} x2={x} y2={RULER_Y + (label ? 9 : major ? 6 : 3)} stroke="#94A3B8" strokeWidth={label ? 1 : 0.7} />
            {label && (
              <text x={x} y={RULER_Y + 21} fill="#94A3B8" fontSize={9.5} textAnchor="middle">
                {t === 0 ? '0' : `${t > 0 ? '+' : '−'}${Math.abs(t).toFixed(1)}″`}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

function fmt(n: number, digits = 2): string {
  return String(Number(n.toFixed(digits)));
}
