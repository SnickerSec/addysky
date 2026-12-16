'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarPlus, Download, ExternalLink } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { play } from '@/lib/audio';
import {
  DEFAULT_REMINDER_TIME,
  calendarFileUrl,
  firstReminderDay,
  googleCalendarUrl,
  isReminder,
} from '@/lib/calendarReminder';

/** Puts a repeating Daily Sky reminder in the player's own calendar. */
export function ReminderButton({ doneToday, className = '' }: { doneToday: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState(DEFAULT_REMINDER_TIME);
  const reminder = { time, start: time ? firstReminderDay(new Date(), time, doneToday) : null };
  const ready = isReminder(reminder) ? reminder : null;
  const link = 'flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm';

  return (
    <>
      <button
        type="button"
        onClick={() => {
          play('tap');
          setOpen(true);
        }}
        className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-card-line bg-card px-4 text-sm font-semibold text-white transition hover:border-nebula/50 ${className}`}
      >
        <CalendarPlus className="h-4 w-4 text-nebula" aria-hidden /> Remind me every day
      </button>
      {open && createPortal(
        <BottomSheet open onClose={() => setOpen(false)} title="Daily reminder">
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-300">
              Add Daily Sky to your calendar, and your calendar app will remind you each day.
            </p>
            <label className="flex items-center justify-between gap-3 rounded-2xl bg-ink-700 p-3 text-sm font-semibold text-white">
              Remind me at
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="min-h-11 rounded-xl border border-card-line bg-card px-3 font-mono text-base text-white"
              />
            </label>
            {ready ? (
              <div className="grid gap-2">
                <a
                  href={googleCalendarUrl(ready)}
                  target="_blank"
                  rel="noreferrer"
                  className={`${link} bg-gold font-bold text-ink`}
                >
                  <ExternalLink className="h-4 w-4" aria-hidden /> Google Calendar
                </a>
                <a
                  href={calendarFileUrl(ready)}
                  className={`${link} border border-card-line bg-ink-700 font-semibold text-white`}
                >
                  <Download className="h-4 w-4" aria-hidden /> Apple, Outlook or another calendar
                </a>
              </div>
            ) : (
              <p role="status" className="text-sm text-haze">Pick a time to continue.</p>
            )}
            <p className="text-xs leading-relaxed text-haze">
              To change or stop the reminder later, edit or delete it in your calendar.
            </p>
          </div>
        </BottomSheet>,
        document.body,
      )}
    </>
  );
}
