/**
 * A Google Calendar "new event" link for a rental, already filled in. Private rentals are titled
 * "Private event" with no personal details, because the hall calendar is public.
 */
import { eventTypes } from './options'

export const HALL_LOCATION = 'Montague Common Hall, 34 Main Street, Montague Center, MA 01351'

export type CalendarLinkInput = {
  day: string // YYYY-MM-DD
  start?: string | null // HH:MM
  end?: string | null
  isPublic?: boolean | null
  organization?: string | null
  eventType?: string | null
  held?: boolean
}

export function calendarTitle(r: CalendarLinkInput) {
  const type = eventTypes.find((t) => t.value === r.eventType)?.label
  const title = r.isPublic
    ? [r.organization?.trim(), type].filter(Boolean).join(': ') || 'Public event'
    : 'Private event'
  return r.held ? `${title} (hold)` : title
}

const compact = (day: string) => day.replaceAll('-', '')
const time = (t?: string | null) => {
  const m = t?.match(/^(\d{1,2}):(\d{2})$/)
  return m ? `${m[1].padStart(2, '0')}${m[2]}00` : null
}

export function googleCalendarLink(r: CalendarLinkInput) {
  const start = time(r.start)
  const end = time(r.end)
  let dates: string
  if (start && end) {
    dates = `${compact(r.day)}T${start}/${compact(r.day)}T${end}`
  } else {
    const next = new Date(`${r.day}T12:00:00Z`)
    next.setUTCDate(next.getUTCDate() + 1)
    dates = `${compact(r.day)}/${compact(next.toISOString().slice(0, 10))}`
  }
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: calendarTitle(r),
    dates,
    ctz: 'America/New_York',
    location: HALL_LOCATION,
    details: r.isPublic ? '' : 'Hall rental.',
  })
  return `https://calendar.google.com/calendar/render?${params}`
}
