'use client';

import { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { closeEnough, sunspotLongitude, sunspotRound } from '@/lib/labActivities';
import { play } from '@/lib/audio';
import { NumberField, parseAnswer } from './NumberField';

const C = 150;
const R = 128;
const rad = (d: number) => (d * Math.PI) / 180;

/** Called when she checks a round; `allRight` says whether every answer was right. */
export function SunspotLab({ onDone }: { onDone?: (allRight: boolean) => void } = {}) {
  const [round, setRound] = useState(0);
  const [day, setDay] = useState(0);
  const [moved, setMoved] = useState('');
  const [rate, setRate] = useState('');
  const [period, setPeriod] = useState('');
  const [checked, setChecked] = useState(false);
  const r = sunspotRound(round);
  const travel = r.degPerDay * r.days;
  const truePeriod = 360 / r.degPerDay;

  const movedOk = closeEnough(parseAnswer(moved), travel, 0, 4);
  const rateOk = closeEnough(parseAnswer(rate), r.degPerDay, 0.08);
  const rateMath = closeEnough(parseAnswer(rate), parseAnswer(moved) / r.days, 0.03);
  const periodOk = closeEnough(parseAnswer(period), truePeriod, 0.08);
  const periodMath = closeEnough(parseAnswer(period), 360 / parseAnswer(rate), 0.03);
  const allOk = movedOk && rateOk && periodOk;

  const spot = (d: number) => {
    const lon = rad(sunspotLongitude(r, d));
    const lat = rad(r.latitude);
    return { x: C + R * Math.cos(lat) * Math.sin(lon), y: C - R * Math.sin(lat), squash: Math.cos(lon) };
  };
  const now = spot(day);
  const first = spot(0);

  return (
    <div>
      <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-slate-300 marker:text-haze">
        <li>
          These are photos of the Sun taken a day apart, with lines of solar longitude every 10° drawn on. Move the slider to step through the days
          and watch the sunspot ride across as the Sun turns.
        </li>
        <li>Read how many degrees of longitude the spot crossed between the first and last day.</li>
        <li>Divide by the number of days to get degrees per day, then work out how many days a full 360° turn takes.</li>
      </ol>

      <div className="mx-auto mt-3 max-w-sm overflow-hidden rounded-2xl border border-card-line bg-ink-900">
        <svg viewBox="0 0 300 300" className="block w-full" role="img" aria-label={`The Sun on day ${day}, with a sunspot`}>
          <defs>
            <radialGradient id="sun-limb">
              <stop offset="0%" stopColor="#FFE9A8" />
              <stop offset="75%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#C2610C" />
            </radialGradient>
          </defs>
          <circle cx={C} cy={C} r={R} fill="url(#sun-limb)" />
          <g fill="none" stroke="#7C2D12" strokeOpacity={0.45} strokeWidth={0.8}>
            {[10, 20, 30, 40, 50, 60, 70, 80].map((l) => (
              <ellipse key={l} cx={C} cy={C} rx={R * Math.sin(rad(l))} ry={R} strokeWidth={l % 30 === 0 ? 1.2 : 0.7} />
            ))}
            <line x1={C} y1={C - R} x2={C} y2={C + R} strokeWidth={1.2} />
            <line x1={C - R} y1={C} x2={C + R} y2={C} strokeWidth={1.2} />
          </g>
          {[-60, -30, 0, 30, 60].map((l) => (
            <text key={l} x={C + R * Math.sin(rad(l))} y={C + 12} fill="#7C2D12" fontSize={9} fontWeight={700} textAnchor="middle">
              {l === 0 ? '0°' : `${l > 0 ? '+' : '−'}${Math.abs(l)}°`}
            </text>
          ))}
          {day > 0 && (
            <ellipse cx={first.x} cy={first.y} rx={6 * first.squash} ry={6} fill="none" stroke="#7C2D12" strokeDasharray="2 2" strokeWidth={1} />
          )}
          <ellipse cx={now.x} cy={now.y} rx={7 * now.squash} ry={7} fill="#9A3412" opacity={0.75} />
          <ellipse cx={now.x} cy={now.y} rx={3.6 * now.squash} ry={3.6} fill="#1C0A02" />
          <text x={10} y={20} fill="#94A3B8" fontSize={12} fontWeight={700}>
            Day {day}
          </text>
        </svg>
      </div>

      <label className="mt-3 block text-sm font-semibold text-white">
        Day {day} of {r.days}
        <input
          type="range"
          min={0}
          max={r.days}
          step={1}
          value={day}
          onChange={(e) => {
            play('toggle');
            setDay(Number(e.target.value));
          }}
          className="mt-1 block w-full accent-gold"
        />
      </label>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <NumberField label={`Moved in ${r.days} days`} unit="°" value={moved} onChange={setMoved} result={checked ? movedOk : undefined} />
        <NumberField label="Speed" unit="°/day" value={rate} onChange={setRate} result={checked ? rateOk : undefined} />
        <NumberField label="One full turn" unit="days" value={period} onChange={setPeriod} result={checked ? periodOk : undefined} />
      </div>

      {checked && (
        <div className={`mt-3 rounded-2xl border p-3 text-sm leading-relaxed ${allOk ? 'border-mint/40 bg-mint/10 text-mint-soft' : 'border-coral/40 bg-coral/10 text-coral-soft'}`}>
          <p className="flex gap-2">
            {allOk ? <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
            <span>
              {allOk
                ? `Right. The spot crossed about ${Math.round(travel)}° in ${r.days} days, ${r.degPerDay.toFixed(1)}° a day, so the Sun turns once in about ${Math.round(truePeriod)} days.`
                : !movedOk
                  ? 'Check the degrees moved: find which longitude lines the spot sits between on the first and last day (the dashed circle marks day 0), and subtract.'
                  : !rateOk
                    ? rateMath
                      ? 'Your division is right, but the degrees moved are off.'
                      : `Divide the degrees moved by ${r.days} days.`
                    : periodMath
                      ? 'Your division is right, but redo it with the corrected speed.'
                      : 'A full turn is 360°. Divide 360 by the degrees per day.'}
            </span>
          </p>
          {allOk && (
            <p className="mt-2 text-slate-300">
              This spot is {Math.abs(r.latitude)}° {r.latitude >= 0 ? 'north' : 'south'} of the Sun’s equator. The Sun isn’t solid, so it doesn’t
              turn all in one piece: near the equator it takes about 26 days as seen from Earth, and about 28 days 30° north or south.
              Measured against the stars it’s about 2 days quicker, because Earth moves partway along its orbit while we watch.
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
            if ([moved, rate, period].every((v) => v.trim() !== '')) onDone?.(allOk);
          }}
          className="min-h-11 rounded-xl bg-mint px-4 text-sm font-bold text-ink"
        >
          Check
        </button>
        <button
          type="button"
          onClick={() => {
            play('tap');
            setRound((n) => n + 1);
            setDay(0);
            setMoved('');
            setRate('');
            setPeriod('');
            setChecked(false);
          }}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200"
        >
          <RotateCcw className="h-4 w-4" aria-hidden /> Another spot
        </button>
      </div>
    </div>
  );
}
