/**
 * Sorts open rentals into what needs doing, for the Rentals panel on the admin dashboard.
 * Pure (no database), so it can be tested; RentalsPanel does the fetching.
 */
import { eventTypes } from './options'
import { checkRentPaid } from './rentalPrice'
import { replyLabels } from './rentalReplies'
import { hallCheckDone, readWorkflow } from './rentalWorkflow'

export type PanelRental = {
  id: number
  eventTitle?: string | null
  name: string
  eventType: string
  status: string
  preferredDate: string
  bookedDate?: string | null
  createdAt: string
  handledByName?: string | null
  onCalendar?: boolean | null
  agreementReceived?: string | null
  rentReceived?: string | null
  rentAmountReceived?: number | null
  rentDue?: number | null
  priceByHand?: boolean | null
  agreedRent?: number | null
  depositReceived?: string | null
  lockBoxCodeSent?: string | null
  keyReturned?: boolean | null
  checklistReturned?: boolean | null
  depositOutcome?: string | null
  /** Emails sent to the renter, how they get in and the calendar check (src/lib/rentalWorkflow). */
  workflow?: unknown
}

export type Tick = { label: string; done: boolean }
export type Row = {
  id: number
  title: string
  when: string
  detail: string
  ticks?: Tick[]
  late?: boolean
  /** Something to look at before answering, such as a clash on the hall calendar. */
  warning?: string
}
export type Group = { key: string; heading: string; hint: string; rows: Row[] }

const DAY = 86_400_000
/** "2027-02-13…" → whole days since 1970, using the calendar date as written. */
const dayNumber = (iso: string) =>
  Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY

/** Today's date in the hall's time zone, as YYYY-MM-DD. */
export const hallToday = (now = new Date()) =>
  now.toLocaleDateString('en-CA', { timeZone: 'America/New_York' })

/** A timestamp's date in the hall's time zone, as YYYY-MM-DD. */
const hallDate = (iso: string) => hallToday(new Date(iso))

const eventDay = (r: PanelRental) => (r.bookedDate || r.preferredDate).slice(0, 10)

export const formatDay = (day: string, today: string) => {
  const d = new Date(`${day}T12:00:00Z`)
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  })
}

const relative = (day: string, today: string) => {
  const n = dayNumber(day) - dayNumber(today)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  return n > 0 ? `in ${n} days` : `${-n} days ago`
}

const age = (createdAt: string, today: string) => {
  const n = dayNumber(today) - dayNumber(hallDate(createdAt))
  return n <= 0 ? 'came in today' : n === 1 ? 'came in yesterday' : `came in ${n} days ago`
}

const typeLabel = (value: string) => eventTypes.find((t) => t.value === value)?.label ?? value

/** The last email noted as sent to the renter: "Date available sent Dec 8". */
export function lastSent(workflow: unknown, today: string): string | null {
  const sent = Object.entries(readWorkflow(workflow).sent).sort(([, a], [, b]) =>
    (b?.at ?? '').localeCompare(a?.at ?? ''),
  )[0]
  if (!sent?.[1]) return null
  const [key, rec] = sent
  return `${replyLabels[key as keyof typeof replyLabels]} sent ${formatDay(hallDate(rec.at), today)}`
}

export const COMING_UP_DAYS = 30
/** A new request unanswered for longer than this is flagged. */
export const REPLY_WITHIN_DAYS = 2

export function groupRentals(rentals: PanelRental[], today: string): Group[] {
  const byDate = [...rentals].sort((a, b) => eventDay(a).localeCompare(eventDay(b)))
  const row = (r: PanelRental, when: string, extra: Partial<Row> = {}): Row => ({
    id: r.id,
    // The event's title, with who it's for underneath; older rentals have no title.
    title: r.eventTitle?.trim() || `${r.name} · ${typeLabel(r.eventType)}`,
    when,
    detail: [
      r.eventTitle?.trim() && `${r.name} · ${typeLabel(r.eventType)}`,
      formatDay(eventDay(r), today),
      r.handledByName && `handled by ${r.handledByName}`,
      lastSent(r.workflow, today),
    ]
      .filter(Boolean)
      .join(' · '),
    ...(['new', 'replied'].includes(r.status) &&
    readWorkflow(r.workflow).calendarCheck?.includes('(overlaps)')
      ? { warning: 'Clashes with something on the hall calendar' }
      : {}),
    ...extra,
  })
  const future = (r: PanelRental) => dayNumber(eventDay(r)) >= dayNumber(today)

  const groups: Group[] = [
    {
      key: 'offCalendar',
      heading: 'Take off the calendar',
      hint: 'Withdrawn or declined, but still on the Google Calendar. Delete the entry there.',
      rows: byDate
        .filter((r) => r.status === 'declined' && r.onCalendar)
        .map((r) => row(r, relative(eventDay(r), today), { late: true })),
    },
    {
      key: 'rent',
      heading: 'Check the rent',
      hint: 'What came in isn’t the agreed rent. Open step 4 to see what to do.',
      rows: byDate.flatMap((r) => {
        const rent = r.status === 'declined' ? null : checkRentPaid(r)
        return rent?.result === 'short' || rent?.result === 'over'
          ? [row(r, relative(eventDay(r), today), { warning: rent.text })]
          : []
      }),
    },
    {
      key: 'reply',
      heading: 'Needs a reply',
      hint: 'New requests. Oldest first.',
      rows: [...rentals]
        .filter((r) => r.status === 'new')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((r) =>
          row(r, age(r.createdAt, today), {
            late: dayNumber(today) - dayNumber(hallDate(r.createdAt)) > REPLY_WITHIN_DAYS,
          }),
        ),
    },
    {
      key: 'replied',
      heading: 'Waiting to hear back',
      hint: 'Replied to; hold the date once the renter says yes.',
      rows: byDate
        .filter((r) => r.status === 'replied')
        .map((r) => row(r, relative(eventDay(r), today), { late: !future(r) })),
    },
    {
      key: 'paperwork',
      heading: 'Waiting on paperwork',
      hint: 'Date held. Confirmed once all three are in.',
      rows: byDate
        .filter((r) => r.status === 'held')
        .map((r) =>
          row(r, relative(eventDay(r), today), {
            late: dayNumber(eventDay(r)) - dayNumber(today) < 7,
            ticks: [
              { label: 'Agreement', done: Boolean(r.agreementReceived) },
              { label: 'Rent', done: Boolean(r.rentReceived) },
              { label: 'Deposit check', done: Boolean(r.depositReceived) },
            ],
          }),
        ),
    },
    {
      key: 'coming',
      heading: `Coming up (next ${COMING_UP_DAYS} days)`,
      hint: 'Confirmed. Send the Before your event email the week before.',
      rows: byDate
        .filter(
          (r) =>
            r.status === 'confirmed' &&
            future(r) &&
            dayNumber(eventDay(r)) - dayNumber(today) <= COMING_UP_DAYS,
        )
        .map((r) =>
          row(r, relative(eventDay(r), today), {
            ticks: [
              { label: 'On the calendar', done: Boolean(r.onCalendar) },
              { label: 'Email sent', done: Boolean(r.lockBoxCodeSent) },
            ],
          }),
        ),
    },
    {
      key: 'after',
      heading: 'After the event',
      hint: 'The hall is checked the next morning. Closes once the key, checklist and deposit are done.',
      rows: byDate
        .filter((r) => r.status === 'after' || (r.status === 'confirmed' && !future(r)))
        .map((r) =>
          row(r, relative(eventDay(r), today), {
            late: dayNumber(today) - dayNumber(eventDay(r)) > 14,
            ticks: [
              { label: 'Key back', done: Boolean(r.keyReturned) },
              { label: 'Checklist', done: Boolean(r.checklistReturned) },
              { label: 'Hall checked', done: hallCheckDone(readWorkflow(r.workflow).hallCheck) },
              { label: 'Deposit settled', done: Boolean(r.depositOutcome) },
            ],
          }),
        ),
    },
  ]
  return groups.filter((g) => g.rows.length > 0)
}

export type MoneyRental = {
  status: string
  rentReceived?: string | null
  rentAmountReceived?: number | null
  rentDue?: number | null
  depositReceived?: string | null
  depositOutcome?: string | null
  depositDue?: number | null
}

/** Rent received in the last 12 months, and deposit checks held but not yet settled. */
export function moneySummary(rentals: MoneyRental[], today: string) {
  const since = dayNumber(today) - 365
  const paid = rentals.filter((r) => r.rentReceived && dayNumber(r.rentReceived) > since)
  const held = rentals.filter(
    (r) => r.depositReceived && !r.depositOutcome && !['declined'].includes(r.status),
  )
  return {
    rentals: paid.length,
    rent: paid.reduce((sum, r) => sum + (r.rentAmountReceived ?? r.rentDue ?? 0), 0),
    depositsHeld: held.length,
    deposits: held.reduce((sum, r) => sum + (r.depositDue ?? 0), 0),
  }
}

/** The date n days before a YYYY-MM-DD date. */
export const daysBefore = (day: string, n: number) =>
  new Date((dayNumber(day) - n) * DAY).toISOString().slice(0, 10)
