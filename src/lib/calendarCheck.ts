/**
 * What the hall's Google Calendar already has on a rental's date, so a scheduler can see at a
 * glance whether the date is free. Saved on the rental as text when the request arrives and
 * whenever its date or times change.
 */
import { formatTimeRange, getEvents, TIME_ZONE, type HallEvent } from './calendar'

/** Minutes after midnight, in the hall's time zone. */
const minutes = (d: Date) => {
  const [h, m] = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(d)
    .split(':')
    .map(Number)
  return h * 60 + m
}
const dayOf = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
const hhmm = (t?: string | null) => {
  const m = t?.match(/^(\d{1,2}):(\d{2})$/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

/** Whether an event on `day` overlaps the requested times (all-day events always do). */
export function overlaps(e: HallEvent, day: string, start?: string | null, end?: string | null) {
  if (e.allDay) return true
  const from = hhmm(start)
  const to = hhmm(end)
  if (from === null || to === null) return false
  const eFrom = dayOf(e.start) < day ? 0 : minutes(e.start)
  const eTo = dayOf(e.end) > day ? 24 * 60 : minutes(e.end)
  return eFrom < to && from < eTo
}

/** Events that fall on `day` (YYYY-MM-DD, hall time), including ones that run across it. */
export function eventsOnDay(events: HallEvent[], day: string) {
  return events.filter((e) => {
    const first = dayOf(e.start)
    // An all-day event's end is the following day (Google's end date is exclusive).
    const last = e.allDay ? dayOf(new Date(e.end.getTime() - 86_400_000)) : dayOf(e.end)
    return first <= day && day <= last
  })
}

export type DayEntry = { title: string; time: string; from: number; to: number }

/**
 * The day's events as plain data for the rental form: title, time and the minutes (after
 * midnight, hall time) the event covers on that day, so the form can mark overlaps.
 */
export function dayEntries(events: HallEvent[], day: string): DayEntry[] {
  return eventsOnDay(events, day).map((e) => ({
    title: e.title,
    time: formatTimeRange(e),
    from: e.allDay || dayOf(e.start) < day ? 0 : minutes(e.start),
    to: e.allDay || dayOf(e.end) > day ? 24 * 60 : minutes(e.end),
  }))
}

/** A day's search window, wider than the day so time zones and all-day events fit inside. */
export function dayWindow(day: string) {
  const from = new Date(`${day}T00:00:00Z`)
  from.setUTCDate(from.getUTCDate() - 1)
  const to = new Date(`${day}T00:00:00Z`)
  to.setUTCDate(to.getUTCDate() + 2)
  return { from, to }
}

export function summarizeDay(
  events: HallEvent[],
  day: string,
  start: string | null | undefined,
  end: string | null | undefined,
  checkedOn: string,
): string {
  const onDay = eventsOnDay(events, day)
  if (onDay.length === 0) return `Nothing on the hall calendar that day (checked ${checkedOn}).`
  const list = onDay.map(
    (e) => `${e.title}, ${formatTimeRange(e)}${overlaps(e, day, start, end) ? ' (overlaps)' : ''}`,
  )
  return `On the hall calendar that day (checked ${checkedOn}): ${list.join('; ')}.`
}

export const CHECK_FAILED = 'Could not check the hall calendar'

/** Looks up the day on Google Calendar and describes it. Never throws. */
export async function checkCalendar(
  calendarId: string | null | undefined,
  day: string,
  start?: string | null,
  end?: string | null,
): Promise<string> {
  const checkedOn = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: TIME_ZONE,
  })
  const { from, to } = dayWindow(day)
  try {
    const result = await getEvents(calendarId, from, to)
    if (result.status !== 'ok') return `${CHECK_FAILED} (checked ${checkedOn}).`
    return summarizeDay(result.events, day, start, end, checkedOn)
  } catch {
    return `${CHECK_FAILED} (checked ${checkedOn}).`
  }
}
