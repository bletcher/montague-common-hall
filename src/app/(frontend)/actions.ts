'use server'

import { getEvents } from '@/lib/calendar'
import { dayEntries, dayWindow, type DayEntry } from '@/lib/calendarCheck'
import { getClient, getSettings } from '@/lib/payload'
import { sendMail } from '@/lib/email'
import { formatTime, messageConfirmation, rentalConfirmation } from '@/lib/confirmations'
import { LIMITS, listingLines, ticketLink, type Listing } from '@/lib/rentalListing'
import { alcoholPolicy, attendanceLimit } from '@/lib/rentalRules'
import { CLEANUP_CHOICES, FULL_DAY_HOURS, hallTimes, readPrep } from '@/lib/rentalTimes'
import { verifyTurnstile } from '@/lib/turnstile'
import { EVENT_TITLE_MAX, eventTypes, spaces } from '@/lib/options'
import { readWorkflow } from '@/lib/rentalWorkflow'
import type { RentalInquiry } from '@/payload-types'

export type FormState = { status: 'idle' | 'sent' | 'error'; message?: string }

const text = (form: FormData, key: string, max = 500) => {
  const value = form.get(key)
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
const SPAM_MESSAGE = 'We could not confirm you are a person. Please reload the page and try again.'
const adminUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SITE_URL || ''}/admin/collections/${path}`

/**
 * A form date (2027-02-13) saved as noon UTC, as the admin's date picker does. Saved as midnight
 * UTC, the admin showed it a day early in US Eastern time.
 */
const atNoon = (day: string) => (/^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day}T12:00:00.000Z` : day)

export async function submitRentalInquiry(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await verifyTurnstile(form.get('cf-turnstile-response'))))
    return { status: 'error', message: SPAM_MESSAGE }

  const name = text(form, 'name', 120)
  const email = text(form, 'email', 200)
  const preferredDate = text(form, 'preferredDate', 20)
  const eventType = text(form, 'eventType', 40)
  const eventTitle = text(form, 'eventTitle', EVENT_TITLE_MAX).replace(/\s+/g, ' ')
  const phone = text(form, 'phone', 40)
  if (
    !eventTitle ||
    !name ||
    !isEmail(email) ||
    // A phone number: at least seven digits, however it is written.
    phone.replace(/\D/g, '').length < 7 ||
    !preferredDate ||
    !eventTypes.some((t) => t.value === eventType)
  ) {
    return {
      status: 'error',
      message:
        'Please fill in the event title, your name, a valid email, a phone number, the type of event, and a preferred date.',
    }
  }
  const settings = await getSettings()
  const maxAttendance = attendanceLimit(settings.maxAttendance)
  const attendance = Number(text(form, 'attendance', 6))
  if (Number.isFinite(attendance) && attendance > maxAttendance) {
    return {
      status: 'error',
      message: `The hall holds at most ${maxAttendance} people. Please check the expected attendance.`,
    }
  }

  // Full day (the day rate, no times) or by the hour. By the hour, the renter gives the event's
  // times and how long they need to set up before and clean up after; the hall is booked, and
  // the rent charged, from arrival to leaving.
  const fullDay = form.get('length') === 'full'
  // A private party is never open to the public: the form doesn't ask.
  const isPublic = form.get('audience') === 'public' && eventType !== 'private-party'
  const clockTime = (key: string) => {
    const t = text(form, key, 5)
    return !fullDay && /^\d{2}:\d{2}$/.test(t) ? t : ''
  }
  let eventStart = clockTime('eventStart')
  let eventEnd = clockTime('eventEnd')
  let startTime = ''
  let endTime = ''
  if (!fullDay) {
    if (form.has('setupMinutes')) {
      const hall = hallTimes(
        eventStart,
        eventEnd,
        readPrep(form.get('setupMinutes')),
        readPrep(form.get('cleanupMinutes'), CLEANUP_CHOICES),
      )
      if (!hall.ok) {
        return {
          status: 'error',
          message:
            hall.problem === 'order'
              ? 'Please check the times: the event has to end after it starts.'
              : 'Please check the times: cleanup would run past midnight.',
        }
      }
      startTime = hall.arrive
      endTime = hall.leave
    } else {
      // A page loaded before the form asked for setup and cleanup sends arrival and leaving
      // (and, for a public event, the event's own times).
      if (!isPublic) eventStart = eventEnd = ''
      startTime = clockTime('startTime') || eventStart
      endTime = clockTime('endTime') || eventEnd
      if (
        !startTime ||
        !endTime ||
        endTime <= startTime ||
        (eventStart && eventEnd && (eventStart < startTime || eventEnd > endTime))
      ) {
        return {
          status: 'error',
          message: 'Please check the times: arrive before the event starts and leave after it ends.',
        }
      }
    }
  }

  // A public event's note for the hall calendar, and its tickets. Not kept for a private event.
  const listing: Listing = {}
  if (isPublic) {
    const note = text(form, 'calendarNote', LIMITS.calendarNote + 50)
      .replace(/\r\n?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .slice(0, LIMITS.calendarNote)
    if (note) listing.calendarNote = note
    if (form.get('sellsTickets') === 'yes') {
      const price = text(form, 'ticketPrice', LIMITS.ticketPrice)
      const where = text(form, 'ticketUrl', LIMITS.ticketUrl)
      const url = where ? ticketLink(where) : null
      if (where && !url) {
        return {
          status: 'error',
          message:
            'Please check where to buy tickets: it should be a web address, like https://example.org/tickets.',
        }
      }
      if (price) listing.ticketPrice = price
      if (url) listing.ticketUrl = url
    }
  }

  const chosenSpaces = form
    .getAll('spaces')
    .filter((s): s is string => typeof s === 'string' && spaces.some((o) => o.value === s))
  const data = {
    status: 'new' as const,
    eventTitle,
    name,
    email,
    eventType: eventType as RentalInquiry['eventType'],
    preferredDate: atNoon(preferredDate),
    organization: text(form, 'organization', 200),
    phone,
    isPublic,
    fullDay,
    startTime,
    eventStart,
    eventEnd,
    endTime,
    attendance: Number.isFinite(attendance) && attendance > 0 ? attendance : undefined,
    spaces: chosenSpaces as RentalInquiry['spaces'],
    needsPA: ['yes', 'on'].includes(String(form.get('needsPA'))),
    // Only a definite yes: the form's answer defaults to no.
    alcohol: ['yes', 'on'].includes(String(form.get('alcohol'))),
    message: text(form, 'message', 3000),
    listing: Object.keys(listing).length ? listing : undefined,
  }

  const payload = await getClient()
  const doc = await payload.create({ collection: 'rental-inquiries', data, overrideAccess: true })
  const calendarCheck = readWorkflow(doc.workflow).calendarCheck

  const typeLabel = eventTypes.find((t) => t.value === eventType)?.label ?? eventType
  const alert = sendMail({
    to: await rentalAlertRecipients(),
    replyTo: email,
    subject: `Rental inquiry: ${eventTitle} on ${preferredDate} — ${name}`,
    text: [
      `${name}${data.organization ? ` (${data.organization})` : ''} <${email}>${data.phone ? `, ${data.phone}` : ''}`,
      `Event: ${eventTitle} (${typeLabel.toLowerCase()}${data.isPublic ? ', open to the public' : ', private'})`,
      `Date: ${preferredDate}${fullDay ? `, full day (${FULL_DAY_HOURS})` : ''}`,
      ...(eventStart ? [`Event: ${formatTime(eventStart)} to ${formatTime(eventEnd)}`] : []),
      ...(fullDay
        ? []
        : [`In the hall (setup to cleanup): ${formatTime(startTime)} to ${formatTime(endTime)}`]),
      ...(data.attendance ? [`About ${data.attendance} people`] : []),
      ...(data.needsPA || data.alcohol
        ? [
            `Also: ${[data.needsPA && 'PA system', data.alcohol && 'serving alcohol (insurance rider)'].filter(Boolean).join('; ')}`,
          ]
        : []),
      ...(calendarCheck ? ['', calendarCheck] : []),
      ...(listingLines(listing).length
        ? ['', 'For the public calendar:', ...listingLines(listing)]
        : []),
      ...(data.message ? ['', 'Notes for the board:', data.message] : []),
      '',
      `Open in the admin panel: ${adminUrl(`rental-inquiries/${doc.id}`)}`,
      'Reply to this email to answer the renter directly.',
    ].join('\n'),
  })
  // The wording under Content → Rental emails → Request received (the standard wording if that
  // can't be read).
  const received = await payload
    .findGlobal({ slug: 'rental-emails', depth: 0, overrideAccess: true })
    .then(
      (g) => g.received,
      (): null => null,
    )
  const copy = sendMail({
    to: email,
    replyTo: settings.notificationEmail,
    ...rentalConfirmation({
      name,
      eventTypeLabel: typeLabel,
      isPublic: data.isPublic,
      preferredDate,
      fullDay,
      startTime,
      endTime,
      eventStart,
      eventEnd,
      attendance: data.attendance,
      spaceLabels: chosenSpaces.map((v) => spaces.find((o) => o.value === v)?.label ?? v),
      needsPA: data.needsPA,
      alcohol: data.alcohol,
      alcoholPolicy: alcoholPolicy(settings.alcoholPolicy),
      contactEmail: settings.notificationEmail,
    }, received),
  })
  await Promise.all([alert, copy])

  return { status: 'sent' }
}

export async function submitMessage(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await verifyTurnstile(form.get('cf-turnstile-response'))))
    return { status: 'error', message: SPAM_MESSAGE }

  const name = text(form, 'name', 120)
  const email = text(form, 'email', 200)
  const message = text(form, 'message', 3000)
  if (!name || !isEmail(email) || !message) {
    return { status: 'error', message: 'Please fill in your name, a valid email, and a message.' }
  }
  const wantsNewsletter = form.get('wantsNewsletter') === 'on'

  const payload = await getClient()
  const doc = await payload.create({
    collection: 'messages',
    data: { status: 'new', name, email, message, phone: text(form, 'phone', 40), wantsNewsletter },
    overrideAccess: true,
  })
  if (wantsNewsletter) await addSubscriber(email, name, 'contact')

  const settings = await getSettings()
  await Promise.all([
    sendMail({
      to: settings.notificationEmail,
      replyTo: email,
      subject: `Website message from ${name}`,
      text: `${name} <${email}>\n\n${message}\n\nOpen in the admin panel: ${adminUrl(`messages/${doc.id}`)}`,
    }),
    sendMail({
      to: email,
      replyTo: settings.notificationEmail,
      ...messageConfirmation({ name, contactEmail: settings.notificationEmail }),
    }),
  ])

  return { status: 'sent' }
}

export async function subscribe(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await verifyTurnstile(form.get('cf-turnstile-response'))))
    return { status: 'error', message: SPAM_MESSAGE }
  const email = text(form, 'email', 200)
  if (!isEmail(email)) return { status: 'error', message: 'Please enter a valid email address.' }
  await addSubscriber(email, text(form, 'name', 120), 'footer')
  return { status: 'sent' }
}

/** Board members ticked as Scheduler get rental alerts; with none ticked, the site's notification address does. */
async function rentalAlertRecipients(): Promise<string[]> {
  const payload = await getClient()
  const { docs } = await payload.find({
    collection: 'users',
    where: { roleScheduler: { equals: true } },
    limit: 20,
    depth: 0,
    overrideAccess: true,
  })
  const schedulers = docs.map((u) => u.email).filter(Boolean)
  return schedulers.length > 0 ? schedulers : [(await getSettings()).notificationEmail]
}

async function addSubscriber(email: string, name: string, source: 'footer' | 'contact') {
  const payload = await getClient()
  const existing = await payload.find({
    collection: 'subscribers',
    where: { email: { equals: email.toLowerCase() } },
    limit: 1,
    overrideAccess: true,
  })
  if (existing.totalDocs > 0) return
  await payload.create({
    collection: 'subscribers',
    data: { email: email.toLowerCase(), name, source },
    overrideAccess: true,
  })
}

/**
 * What is already on the hall's (public) Google Calendar on a day, for the rental form, so
 * renters can pick a free date. Only titles and times, which the Calendar page shows anyway.
 */
export async function hallCalendarDay(
  day: string,
): Promise<{ status: 'ok' | 'unavailable'; entries: DayEntry[] }> {
  const unavailable = { status: 'unavailable' as const, entries: [] as DayEntry[] }
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return unavailable
  const when = Date.parse(`${day}T12:00:00Z`)
  const now = Date.now()
  if (!(when > now - 2 * 86_400_000 && when < now + 3 * 366 * 86_400_000)) return unavailable

  const settings = await getSettings()
  const { from, to } = dayWindow(day)
  const result = await getEvents(settings.googleCalendarId, from, to)
  // Outside production the sample events stand in for an unconfigured calendar.
  const usable =
    result.status === 'ok' ||
    (result.status === 'not-configured' && process.env.NODE_ENV !== 'production')
  return usable ? { status: 'ok', entries: dayEntries(result.events, day) } : unavailable
}
