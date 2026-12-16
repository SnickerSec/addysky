import { dateKey } from './retentionStore';

const TITLE = 'Daily Sky on AddySky';
const LINK = 'https://addysky.com/daily';
const DETAILS = `Three quick questions about tonight’s sky: ${LINK}`;
const MINUTES = 5;

export const DEFAULT_REMINDER_TIME = '19:00';

/** A reminder's first day (YYYY-MM-DD) and its time of day (HH:MM), both on the player's own clock. */
export type Reminder = { start: string; time: string };

export function isReminder(r: { start: string | null; time: string | null }): r is Reminder {
  if (!r.time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)) return false;
  if (!r.start || !/^20\d\d-\d\d-\d\d$/.test(r.start)) return false;
  const d = new Date(`${r.start}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(r.start); // rejects 30 February
}

/** Today if the time is still to come and today's quiz isn't done, otherwise tomorrow. */
export function firstReminderDay(now: Date, time: string, doneToday: boolean): string {
  const [h, m] = time.split(':').map(Number);
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return dateKey(!doneToday && at > now ? now : tomorrow);
}

/** "20261216T190000". With no time zone, calendars use the player's own, even when they travel. */
function localStamp({ start, time }: Reminder, addMinutes = 0): string {
  const d = new Date(`${start}T${time}:00Z`);
  d.setUTCMinutes(d.getUTCMinutes() + addMinutes);
  return d.toISOString().slice(0, 19).replace(/[-:]/g, '');
}

export function googleCalendarUrl(r: Reminder): string {
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: TITLE,
    details: DETAILS,
    dates: `${localStamp(r)}/${localStamp(r, MINUTES)}`,
    recur: 'RRULE:FREQ=DAILY',
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

export function calendarFileUrl(r: Reminder): string {
  return `/api/reminder?${new URLSearchParams(r)}`;
}

/** The reminder as an iCalendar (.ics) file. */
export function reminderIcs(r: Reminder, now: Date = new Date()): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AddySky//Daily Sky//EN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:daily-sky@addysky.com', // always the same, so adding it again can replace the old one
    `DTSTAMP:${now.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`,
    `DTSTART:${localStamp(r)}`,
    `DURATION:PT${MINUTES}M`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${TITLE}`,
    `DESCRIPTION:${DETAILS}`,
    `URL:${LINK}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${TITLE}`,
    'TRIGGER:PT0S',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].flatMap(fold).join('\r\n');
}

/** Calendar files limit lines to 75 bytes; longer ones continue on a line starting with a space. */
function fold(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > 75) {
      out.push(cur);
      cur = ' ';
    }
    cur += ch;
  }
  return [...out, cur];
}
