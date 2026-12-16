import { describe, expect, it } from 'vitest';
import { GET } from '@/app/api/reminder/route';
import { calendarFileUrl, firstReminderDay, googleCalendarUrl, isReminder, reminderIcs } from '../calendarReminder';

const r = { start: '2026-12-31', time: '23:58' };

describe('daily reminder', () => {
  it('starts today only when the time is ahead and the quiz is not done', () => {
    const now = new Date(2026, 11, 31, 18, 0);
    expect(firstReminderDay(now, '19:00', false)).toBe('2026-12-31');
    expect(firstReminderDay(now, '19:00', true)).toBe('2027-01-01');
    expect(firstReminderDay(now, '17:00', false)).toBe('2027-01-01');
  });

  it('rejects anything that is not a real date and time', () => {
    expect(isReminder(r)).toBe(true);
    for (const bad of [
      { start: '2026-02-30', time: '19:00' },
      { start: '2026-13-01', time: '19:00' },
      { start: '2026-12-31', time: '24:00' },
      { start: '2026-12-31', time: '19:00\r\nX:1' },
      { start: null, time: null },
    ]) expect(isReminder(bad)).toBe(false);
  });

  it('writes a daily event with an alert, in local time', () => {
    const ics = reminderIcs(r, new Date('2026-12-16T10:00:00Z'));
    const lines = ics.split('\r\n');
    expect(lines).toContain('DTSTART:20261231T235800');
    expect(lines).toContain('RRULE:FREQ=DAILY');
    expect(lines).toContain('DTSTAMP:20261216T100000Z');
    expect(lines).toContain('BEGIN:VALARM');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(ics.replace(/\r\n /g, '')).toContain('https://addysky.com/daily\r\n');
  });

  it('fills in Google Calendar, including past midnight', () => {
    const q = new URL(googleCalendarUrl(r)).searchParams;
    expect(q.get('dates')).toBe('20261231T235800/20270101T000300');
    expect(q.get('recur')).toBe('RRULE:FREQ=DAILY');
  });

  it('serves the file, and refuses bad input', async () => {
    const ok = GET(new Request(`https://addysky.com${calendarFileUrl(r)}`));
    expect(ok.headers.get('content-type')).toContain('text/calendar');
    expect(await ok.text()).toContain('DTSTART:20261231T235800');
    expect(GET(new Request('https://addysky.com/api/reminder?time=99:99')).status).toBe(400);
  });
});
