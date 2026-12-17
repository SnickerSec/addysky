'use client';

import { Flame, Shield } from 'lucide-react';
import { useStore } from './StoreProvider';
import { activitySummary, calendarWeeks, dateKey } from '@/lib/retentionStore';

const WEEKS = 6;
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function ActivityCalendar() {
  const { state } = useStore();
  const now = new Date();
  const today = dateKey(now);
  const active = new Set(state.activeDays);
  const shielded = new Set(state.shieldedDays);
  const { last30, lastYear } = activitySummary(state, now);
  const label = (d: string) =>
    new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div className="rounded-2xl border border-card-line p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold text-white">Activity</p>
        <p className="text-xs text-haze">
          {last30} of the last 30 days · {lastYear} in the past year
        </p>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center" role="group" aria-label="Days you practised">
        {WEEKDAYS.map((w, i) => (
          <span key={i} className="text-[10px] font-semibold text-haze" aria-hidden>
            {w}
          </span>
        ))}
        {calendarWeeks(WEEKS, now).map((d) => {
          const future = d > today;
          const played = active.has(d);
          const kept = !played && shielded.has(d);
          const status = played ? 'practised' : kept ? 'covered by a Nebula Shield' : future ? 'upcoming' : 'no practice';
          return (
            <span
              key={d}
              role="img"
              aria-label={`${label(d)}: ${status}`}
              title={`${label(d)}: ${status}`}
              className={`grid aspect-square place-items-center rounded-lg text-[11px] tabular-nums ${
                played
                  ? 'bg-orange-500/25 text-orange-200'
                  : kept
                    ? 'bg-nebula/20 text-nebula-soft'
                    : future
                      ? 'text-slate-700'
                      : 'bg-white/[0.03] text-slate-500'
              } ${d === today ? 'ring-1 ring-orange-300/70' : ''}`}
            >
              {played ? (
                <Flame className="h-3.5 w-3.5 fill-orange-400 text-orange-400" aria-hidden />
              ) : kept ? (
                <Shield className="h-3.5 w-3.5 text-nebula" aria-hidden />
              ) : (
                Number(d.slice(8))
              )}
            </span>
          );
        })}
      </div>
      <div className="mt-3 flex gap-4 text-[11px] text-haze">
        <span className="flex items-center gap-1">
          <Flame className="h-3 w-3 fill-orange-400 text-orange-400" aria-hidden /> Practised
        </span>
        <span className="flex items-center gap-1">
          <Shield className="h-3 w-3 text-nebula" aria-hidden /> Shield kept the streak
        </span>
      </div>
    </div>
  );
}
