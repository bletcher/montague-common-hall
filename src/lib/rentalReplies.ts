/**
 * The ready-written replies a scheduler sends a renter from the rental record. They open in the
 * scheduler's own mail program (or are copied), so the scheduler can edit them before sending.
 * The wording is under Content → Rental emails (starting from src/lib/rentalEmailDefaults.ts),
 * with fill-ins worked out here. Pure: the admin button component gathers the details and calls
 * these.
 */
import { formatDay, formatTime, greeting } from './confirmations'
import { fillIn, fillInLine, lexicalToText, type FillIns } from './emailTemplates'
import { DEFAULT_REPLIES } from './rentalEmailDefaults'
import { FULL_DAY_HOURS, QUIET_RULE } from './rentalTimes'
import { KEY_RETURN, type Access } from './rentalWorkflow'

export type ReplyKey = 'available' | 'taken' | 'paperwork' | 'before' | 'thanks'

export type ReplyContext = {
  name: string
  eventTypeLabel: string
  /** YYYY-MM-DD */
  day: string
  start?: string | null
  end?: string | null
  eventStart?: string | null
  eventEnd?: string | null
  fullDay?: boolean
  /** The renter said alcohol will be served. */
  alcohol?: boolean
  /** Site settings → Rentals. */
  alcoholPolicy?: string | null
  rent?: number | null
  priceBreakdown?: string | null
  priceByHand?: boolean | null
  deposit?: number | null
  agreementReceived?: boolean
  rentReceived?: boolean
  depositReceived?: boolean
  keyReturned?: boolean | null
  checklistReturned?: boolean | null
  lockBoxCode?: string | null
  /** How the renter gets in: the lock box combination (the default) or a key handed over. */
  access?: Access
  /** Asked for when alcohol will be served. */
  insuranceRiderReceived?: boolean | null
  /** Site settings → Rentals: the Hall's Zeffy page for rent. */
  rentPaymentUrl?: string | null
  /** e.g. "PO Box 223, Montague, MA 01351" */
  mailingAddress: string
  /** The site's address, e.g. https://montaguecommonhall.org */
  siteUrl: string
  /** The renter asked to use the PA system. */
  needsPA?: boolean
  /** Rental rates & FAQ → PA system video. */
  paVideoUrl?: string | null
  docs: { agreement?: string; checklist?: string; heating?: string; cooling?: string }
  /** The renter's private link to the online checklist (the rental's checklistLink). */
  checklistUrl?: string | null
  signer?: string | null
}

export const PAYEE = 'Friends of the Montague Common Hall'

export const replyLabels: Record<ReplyKey, string> = {
  available: 'Date available',
  taken: 'Date taken',
  paperwork: 'Paperwork reminder',
  before: 'Before your event',
  thanks: 'Thank you',
}

const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`
const link = (siteUrl: string, path?: string) =>
  path ? (/^https?:/.test(path) ? path : `${siteUrl.replace(/\/$/, '')}${path}`) : ''

/**
 * "Saturday, February 13, 2027, 2:00 pm to 7:00 pm", with the event's own times added when the
 * hall is booked for longer: "… 2:00 pm to 7:00 pm (the event itself 3:00 pm to 6:00 pm)".
 */
const when = (c: ReplyContext) => {
  if (c.fullDay) return `${formatDay(c.day)}, full day (${FULL_DAY_HOURS})`
  const start = formatTime(c.start ?? '')
  const end = formatTime(c.end ?? '')
  const eventStart = formatTime(c.eventStart ?? '')
  const eventEnd = formatTime(c.eventEnd ?? '')
  const event =
    eventStart && eventEnd && (eventStart !== start || eventEnd !== end)
      ? ` (the event itself ${eventStart} to ${eventEnd})`
      : ''
  return `${formatDay(c.day)}${start && end ? `, ${start} to ${end}${event}` : ''}`
}

/** "6:30–9:30 pm", or "11 am–2 pm" across noon. Empty if either time is missing. */
const hours = (from?: string | null, to?: string | null) => {
  const [start, end] = [from, to].map((t) => formatTime(t ?? '').replace(':00', ''))
  if (!start || !end) return ''
  return start.slice(-2) === end.slice(-2) ? `${start.slice(0, -3)}–${end}` : `${start}–${end}`
}

/** How the rent was worked out, as a renter would say it: "3 hours at $50/hour; PA system $20". */
const working = (breakdown: string) => {
  const parts = breakdown.split('; ')
  return parts
    .map((part) => {
      const hourly = /^(.+ hours) × (\$[\d.]+) = \$[\d.]+( \(.*minimum\))?$/.exec(part)
      if (hourly) return `${hourly[1]} at ${hourly[2]}/hour${hourly[3] ? ', our minimum' : ''}`
      const fullDay = /^(?:Full day|.*full-day rate) (\$[\d.]+)$/.exec(part)
      if (fullDay) return parts.length === 1 ? 'full-day rate' : `full-day rate ${fullDay[1]}`
      return part
    })
    .join('; ')
}

/** October 2 to April 30, when renters need the heating instructions rather than the cooling ones. */
const heatingSeason = (day: string) => {
  const md = Number(day.slice(5, 7)) * 100 + Number(day.slice(8, 10))
  return md >= 1002 || md <= 430
}

const mailTo = (c: ReplyContext) => `${PAYEE}\n${c.mailingAddress}`

/** What each fill-in comes out as for a rental. */
export function replyFillIns(c: ReplyContext): FillIns {
  const agreement = link(c.siteUrl, c.docs.agreement)
  // The online checklist, or the paper one where the link isn't available.
  const checklist = c.checklistUrl || link(c.siteUrl, c.docs.checklist)
  const heatOrCool = heatingSeason(c.day)
    ? c.docs.heating && `How to run the heat: ${link(c.siteUrl, c.docs.heating)}`
    : c.docs.cooling && `How to run the cooling: ${link(c.siteUrl, c.docs.cooling)}`
  // Nothing to pay online until the rent is known, or once it's in.
  const payOnline = Boolean(c.rentPaymentUrl?.trim() && c.rent && !c.rentReceived)
  const missing = [
    !c.agreementReceived && 'the signed rental agreement',
    !c.rentReceived && `the rent${typeof c.rent === 'number' ? ` (${money(c.rent)})` : ''}`,
    !c.depositReceived && `the security deposit check (${money(c.deposit ?? 100)})`,
    c.alcohol &&
      !c.insuranceRiderReceived &&
      'a copy of the liability insurance rider for serving alcohol, naming the Friends of the Montague Common Hall as additional insured',
  ].filter(Boolean) as string[]
  const stillToDo = [
    !c.checklistReturned && checklist && `fill in the renter checklist online: ${checklist}`,
    !c.keyReturned &&
      (c.access === 'key'
        ? 'return the key to the dropbox on the inside of the fence at 17 Main Street, Montague'
        : 'make sure the key is back in the lock box'),
  ].filter(Boolean) as string[]

  const rentalHours = c.fullDay ? `${FULL_DAY_HOURS} (full day)` : hours(c.start, c.end)
  const eventHours = c.fullDay ? '' : hours(c.eventStart, c.eventEnd)

  return {
    greeting: greeting(c.name),
    'first name':
      greeting(c.name)
        .replace(/^Hello ?/, '')
        .replace(/,$/, '') || 'there',
    event: c.eventTypeLabel.toLowerCase(),
    when: when(c),
    date: formatDay(c.day),
    'rental hours': rentalHours,
    'event hours': eventHours === rentalHours ? '' : eventHours,
    'rent details':
      typeof c.rent === 'number'
        ? `${money(c.rent)}${!c.priceByHand && c.priceBreakdown ? ` (${working(c.priceBreakdown)})` : ''}`
        : 'to be confirmed',
    'the rent':
      typeof c.rent === 'number'
        ? `The rent is ${money(c.rent)}${!c.priceByHand && c.priceBreakdown ? ` (${c.priceBreakdown})` : ''}`
        : 'I will confirm the rent shortly',
    'rent amount': c.rent ? money(c.rent) : '',
    'payment link': payOnline ? (c.rentPaymentUrl?.trim() ?? '') : '',
    deposit: money(c.deposit ?? 100),
    agreement,
    'agreement if needed': c.agreementReceived ? '' : agreement,
    payee: PAYEE,
    'mailing address': mailTo(c),
    'full day hours': c.fullDay ? FULL_DAY_HOURS : '',
    'quiet rule': QUIET_RULE,
    'alcohol policy': c.alcohol ? (c.alcoholPolicy?.trim() ?? '') : '',
    missing: missing.map((m) => `- ${m}`).join('\n'),
    'getting in':
      c.access === 'key'
        ? 'a board member will hand you the key in person. Reply to this email to arrange a time.'
        : `the key is in the lock box at the Hall. The combination is ${c.lockBoxCode || '[combination]'}. Please put the key back in the lock box and close it when you leave.`,
    'key return': c.access === 'key' ? KEY_RETURN : '',
    'heating or cooling': heatOrCool || '',
    'PA video link': c.needsPA ? (c.paVideoUrl?.trim() ?? '') : '',
    'checklist link': checklist,
    'still to do': stillToDo.join(', and '),
    'calendar link': link(c.siteUrl, '/calendar'),
    'your name': c.signer?.trim() ?? '',
  }
}

/** The wording board members can change (Content → Rental emails), as saved there. */
export type ReplyTemplates = Partial<
  Record<ReplyKey, { subject?: string | null; body?: unknown } | null | undefined>
>

/**
 * A reply, from the wording under Content → Rental emails, or the starting wording for any email
 * left empty there.
 */
export function rentalReply(
  key: ReplyKey,
  c: ReplyContext,
  templates?: ReplyTemplates | null,
): { subject: string; body: string } {
  const saved = templates?.[key]
  const subject = saved?.subject?.trim() || DEFAULT_REPLIES[key].subject
  const body = lexicalToText(saved?.body) || DEFAULT_REPLIES[key].body
  const values = replyFillIns(c)
  return { subject: fillInLine(subject, values), body: fillIn(body, values) }
}

/** A mailto: link that opens the reply in the scheduler's own mail program. */
/**
 * Gmail's compose window, filled in, in the hall's Google account (info@), so the scheduler can
 * edit the reply and send it from info@. It goes through Google's account chooser first: Gmail
 * on its own quietly falls back to whichever account is signed in (a personal one, say), but the
 * chooser asks for info@ and signs in to it if needed.
 */
export const gmailDraftLink = (
  account: string,
  to: string,
  reply: { subject: string; body: string },
) => {
  const compose =
    `https://mail.google.com/mail/?authuser=${encodeURIComponent(account)}&view=cm&fs=1` +
    `&to=${encodeURIComponent(to)}&su=${encodeURIComponent(reply.subject)}` +
    `&body=${encodeURIComponent(reply.body)}`
  return (
    `https://accounts.google.com/AccountChooser?Email=${encodeURIComponent(account)}` +
    `&continue=${encodeURIComponent(compose)}`
  )
}

export const mailtoLink = (to: string, reply: { subject: string; body: string }) =>
  `mailto:${to}?subject=${encodeURIComponent(reply.subject)}&body=${encodeURIComponent(reply.body)}`
