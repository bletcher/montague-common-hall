/**
 * A Google Calendar "new event" link for a rental, already filled in. A public event is listed
 * under the title the renter gave it. Private rentals are titled "Private event" with no
 * personal details, because the hall calendar is public.
 *
 * A public event's calendar entry spans the event itself, which is what people coming to it need.
 * When the renter has the hall for longer (setup and cleanup), a "Hall in use: …" line goes in the
 * description; the website reads it back to show both times and to check new requests against
 * the whole time the hall is busy.
 *
 * A public event's description also has the renter's note for the calendar and its tickets,
 * which the website shows when someone clicks the event.
 *
 * A private event's entry spans the whole time the hall is booked, setup and cleanup included:
 * no one else comes to it, so all the calendar needs to say is when the hall is taken.
 */
import { eventTypes } from './options'
import { listingLines, type Listing } from './rentalListing'

export const HALL_LOCATION = 'Montague Common Hall, 34 Main Street, Montague Center, MA 01351'

export type CalendarLinkInput = {
  day: string // YYYY-MM-DD
  /** When the renter has the hall (HH:MM, setup and cleanup included). */
  start?: string | null
  end?: string | null
  /** When the event itself starts and ends (HH:MM). */
  eventStart?: string | null
  eventEnd?: string | null
  isPublic?: boolean | null
  /** What the renter calls the event: the calendar title of a public event. */
  eventTitle?: string | null
  organization?: string | null
  eventType?: string | null
  held?: boolean
  /** A public event's note for the calendar, and its tickets. */
  listing?: Listing
}

export function calendarTitle(r: CalendarLinkInput) {
  const type = eventTypes.find((t) => t.value === r.eventType)?.label
  const title = r.isPublic
    ? r.eventTitle?.trim() ||
      [r.organization?.trim(), type].filter(Boolean).join(': ') ||
      'Public event'
    : 'Private event'
  return r.held ? `${title} (hold)` : title
}

const parts = (t?: string | null) => {
  const m = t?.match(/^(\d{1,2}):(\d{2})$/)
  return m ? { h: Number(m[1]), m: m[2] } : null
}
const compact = (day: string) => day.replaceAll('-', '')
const stamp = (t?: string | null) => {
  const p = parts(t)
  return p ? `${String(p.h).padStart(2, '0')}${p.m}00` : null
}
/** "17:30" → "5:30 pm", "19:00" → "7 pm" (as the website's calendar writes times). */
export const clock = (t?: string | null) => {
  const p = parts(t)
  if (!p) return null
  return `${p.h % 12 || 12}${p.m === '00' ? '' : `:${p.m}`} ${p.h < 12 ? 'am' : 'pm'}`
}

/** "Hall in use: 5:30 pm – 10:30 pm", when the hall is booked for longer than the event. */
export function hallInUseLine(r: CalendarLinkInput) {
  const from = clock(r.start)
  const to = clock(r.end)
  if (!from || !to) return null
  if (r.start === (r.eventStart || r.start) && r.end === (r.eventEnd || r.end)) return null
  return `Hall in use: ${from} – ${to}`
}

/**
 * Sends the link through Google's account chooser for the account that owns the hall calendar,
 * so the event lands on the hall's calendar and not on whichever personal account the browser
 * is signed in to. A shared calendar's ID (…@group.calendar.google.com) is not an account, so
 * the plain link is kept for one of those.
 */
export function inGoogleAccount(account: string | null | undefined, url: string) {
  if (!account || !account.includes('@') || account.endsWith('calendar.google.com')) return url
  const target = new URL(url)
  target.searchParams.set('authuser', account)
  return (
    `https://accounts.google.com/AccountChooser?Email=${encodeURIComponent(account)}` +
    `&continue=${encodeURIComponent(target.toString())}`
  )
}

export function googleCalendarLink(input: CalendarLinkInput, calendarAccount?: string | null) {
  const r = input.isPublic ? input : { ...input, eventStart: null, eventEnd: null }
  const hasEventTimes = Boolean(stamp(r.eventStart) && stamp(r.eventEnd))
  const start = stamp(hasEventTimes ? r.eventStart : r.start)
  const end = stamp(hasEventTimes ? r.eventEnd : r.end)
  let dates: string
  if (start && end) {
    dates = `${compact(r.day)}T${start}/${compact(r.day)}T${end}`
  } else {
    const next = new Date(`${r.day}T12:00:00Z`)
    next.setUTCDate(next.getUTCDate() + 1)
    dates = `${compact(r.day)}/${compact(next.toISOString().slice(0, 10))}`
  }
  // A public event's description is public: the renter's note and tickets, then the hall's
  // times. A private one says nothing about the renter.
  const details = r.isPublic
    ? [...listingLines(r.listing ?? {}), hallInUseLine(r)].filter(Boolean)
    : ['Hall rental.', hallInUseLine(r)].filter(Boolean)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: calendarTitle(r),
    dates,
    ctz: 'America/New_York',
    location: HALL_LOCATION,
    details: details.join('\n'),
  })
  return inGoogleAccount(calendarAccount, `https://calendar.google.com/calendar/render?${params}`)
}
