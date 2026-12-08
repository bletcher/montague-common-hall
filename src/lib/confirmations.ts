/**
 * The email copy a visitor gets after sending the rental or contact form.
 *
 * These go to whatever address was typed into the form, so they deliberately leave out the
 * visitor's free-text message: otherwise anyone could use the forms to send their own text to a
 * stranger from the hall's address. Only checked values (dates, times, choices from our own
 * lists) are repeated back.
 */

import { FULL_DAY_HOURS, QUIET_RULE } from './rentalTimes'

const SITE = 'https://montaguecommonhall.org'

/** "Hello Jane," using the first name, or plain "Hello," if the name looks like a link or address. */
export function greeting(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? ''
  if (!first || first.length > 40 || /[:/.@<>]/.test(first)) return 'Hello,'
  return `Hello ${first},`
}

/** "2027-02-13" → "Saturday, February 13, 2027". Returns the input unchanged if it isn't a date. */
export function formatDay(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate) || Number.isNaN(d.getTime())) return isoDate
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/** "14:00" → "2:00 pm". Returns '' for anything that isn't a 24-hour time. */
export function formatTime(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (!m) return ''
  const h = Number(m[1])
  if (h > 23 || Number(m[2]) > 59) return ''
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`
}

type RentalCopy = {
  name: string
  eventTypeLabel: string
  isPublic: boolean
  preferredDate: string
  alternateDate?: string
  fullDay?: boolean
  startTime: string
  endTime: string
  eventStart?: string
  eventEnd?: string
  attendance?: number
  spaceLabels: string[]
  needsPA: boolean
  alcohol: boolean
  /** Sent when alcohol will be served (Site settings → Rentals). */
  alcoholPolicy?: string
  contactEmail: string
}

const span = (from: string, to: string) => {
  const start = formatTime(from)
  const end = formatTime(to)
  return start && end
    ? `${start} to ${end}`
    : start
      ? `from ${start}`
      : end
        ? `until ${end}`
        : 'not given'
}

export function rentalConfirmation(r: RentalCopy): { subject: string; text: string } {
  const time = span(r.startTime, r.endTime)
  const eventTime = span(r.eventStart ?? '', r.eventEnd ?? '')
  const extras = [
    r.needsPA && 'the PA system',
    r.alcohol && 'serving alcohol (see the alcohol policy below)',
  ].filter(Boolean)

  const lines = [
    greeting(r.name),
    '',
    'Thank you for your request to rent the Montague Common Hall. Here is what you sent:',
    '',
    `  Event: ${r.eventTypeLabel}${r.isPublic ? ' (open to the public)' : ''}`,
    `  Date: ${formatDay(r.preferredDate)}${r.alternateDate ? `, or ${formatDay(r.alternateDate)}` : ''}`,
    ...(r.fullDay
      ? [`  Time: full day, ${FULL_DAY_HOURS}. ${QUIET_RULE}`]
      : [
          ...(eventTime !== 'not given' && eventTime !== time
            ? [`  Event time: ${eventTime}`]
            : []),
          `  Time in the hall, including setup and cleanup: ${time}`,
        ]),
    ...(r.attendance ? [`  Expected attendance: about ${r.attendance}`] : []),
    ...(r.spaceLabels.length ? [`  Spaces: ${r.spaceLabels.join(', ')}`] : []),
    ...(extras.length ? [`  Also: ${extras.join('; ')}`] : []),
    '',
    ...(r.alcohol && r.alcoholPolicy ? ['Alcohol policy', '', r.alcoholPolicy, ''] : []),
    'What happens next',
    '',
    'This request does not reserve the date yet. A board member will check the calendar and reply by',
    'email, usually within a few days, with the price and the rental agreement. The date is yours once',
    'the signed agreement and checks arrive.',
    '',
    `The hall is run entirely by volunteers. If you have not heard back in a week, or need to change`,
    `anything, reply to this email or write to ${r.contactEmail}.`,
    '',
    `Rates, the rental agreement and common questions: ${SITE}/rent`,
    '',
    'Friends of the Montague Common Hall',
    '34 Main Street, Montague Center, MA',
  ]
  return { subject: 'Your rental request for the Montague Common Hall', text: lines.join('\n') }
}

export function messageConfirmation(m: { name: string; contactEmail: string }): {
  subject: string
  text: string
} {
  const lines = [
    greeting(m.name),
    '',
    'Thank you for writing to the Montague Common Hall. Your message reached us, and a board member',
    'will reply by email. The hall is run entirely by volunteers, so it may take a few days.',
    '',
    `If it is urgent, or you need to add something, reply to this email or write to ${m.contactEmail}.`,
    '',
    `Events at the hall: ${SITE}/calendar`,
    '',
    'Friends of the Montague Common Hall',
    '34 Main Street, Montague Center, MA',
  ]
  return { subject: 'We received your message — Montague Common Hall', text: lines.join('\n') }
}
