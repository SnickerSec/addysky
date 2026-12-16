import { isReminder, reminderIcs } from '@/lib/calendarReminder';

/** A calendar file for the Daily Sky reminder. Served from a real address because iPhones open those in Calendar. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const reminder = { start: q.get('start'), time: q.get('time') };
  if (!isReminder(reminder)) return new Response('Not a valid reminder.', { status: 400 });
  return new Response(reminderIcs(reminder), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="addysky-daily-sky.ics"',
      'Cache-Control': 'no-store',
    },
  });
}
