/**
 * The ready-written replies a scheduler sends a renter from the rental record. They open in the
 * scheduler's own mail program (or are copied), so the scheduler can edit them before sending.
 * Pure: the admin button component gathers the details and calls these.
 */
import { formatDay, formatTime, greeting } from './confirmations'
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
  /** e.g. "PO Box 223, Montague, MA 01351" */
  mailingAddress: string
  /** The site's address, e.g. https://montaguecommonhall.org */
  siteUrl: string
  docs: { agreement?: string; checklist?: string; heating?: string; cooling?: string }
  /** The renter's private link to the online checklist (the rental's checklistLink). */
  checklistUrl?: string | null
  signer?: string | null
}

export const PAYEE = 'Friends of the Montague Common Hall'
export const CHECKLIST_DROP = 'the mailbox at 17 Main Street, Montague Center'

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

/** October 2 to April 30 is the heating season in the rates. */
const heatingSeason = (day: string) => {
  const md = Number(day.slice(5, 7)) * 100 + Number(day.slice(8, 10))
  return md >= 1002 || md <= 430
}

const signOff = (c: ReplyContext) =>
  ['Thank you,', c.signer?.trim(), PAYEE].filter(Boolean).join('\n')

const mailTo = (c: ReplyContext) => `${PAYEE}\n${c.mailingAddress}`

export function rentalReply(key: ReplyKey, c: ReplyContext): { subject: string; body: string } {
  const agreement = link(c.siteUrl, c.docs.agreement)
  // The online checklist, or the paper one where the link isn't available.
  const online = c.checklistUrl || ''
  const checklist = online || link(c.siteUrl, c.docs.checklist)
  const lines: (string | false | undefined | null)[] = [greeting(c.name), '']

  switch (key) {
    case 'available': {
      const rent =
        typeof c.rent === 'number'
          ? `The rent is ${money(c.rent)}${!c.priceByHand && c.priceBreakdown ? ` (${c.priceBreakdown})` : ''}`
          : 'I will confirm the rent shortly'
      lines.push(
        `Good news: the hall is available for your ${c.eventTypeLabel.toLowerCase()} on ${when(c)}.`,
        '',
        `${rent}, plus a separate ${money(c.deposit ?? 100)} security deposit check.`,
        '',
        'To book it:',
        `1. Print and sign the rental agreement${agreement ? `: ${agreement}` : '.'}`,
        '2. Mail it with two checks, one for the rent and one for the deposit, made out to',
        `   ${PAYEE}, to:`,
        '',
        mailTo(c),
        '',
        'The date is yours once the signed agreement and both checks arrive.',
        ...(c.fullDay ? ['', `A full day means ${FULL_DAY_HOURS}. ${QUIET_RULE}`] : []),
        ...(c.alcohol && c.alcoholPolicy?.trim()
          ? ['', `About serving alcohol: ${c.alcoholPolicy.trim()}`]
          : []),
        ...(checklist
          ? ['', `Please also look over the renter checklist before your event: ${checklist}`]
          : []),
        '',
        'If you have any questions, just reply to this email.',
      )
      return {
        subject: 'The Montague Common Hall is available for your date',
        body: finish(lines, c),
      }
    }
    case 'taken':
      lines.push(
        `Thank you for asking about the Montague Common Hall for ${formatDay(c.day)}. I'm sorry, but the hall is already booked then.`,
        '',
        `If another date would work, reply with it and I'll check. You can see what's already on at the hall at ${link(c.siteUrl, '/calendar')}.`,
      )
      return { subject: 'Your request for the Montague Common Hall', body: finish(lines, c) }
    case 'paperwork': {
      const missing = [
        !c.agreementReceived && 'the signed rental agreement',
        !c.rentReceived &&
          `the rent check${typeof c.rent === 'number' ? ` (${money(c.rent)})` : ''}`,
        !c.depositReceived && `the security deposit check (${money(c.deposit ?? 100)})`,
        c.alcohol &&
          !c.insuranceRiderReceived &&
          'a copy of the liability insurance rider for serving alcohol, naming the Friends of the Montague Common Hall as additional insured',
      ].filter(Boolean) as string[]
      lines.push(
        `We're holding ${when(c)} for your ${c.eventTypeLabel.toLowerCase()}. We haven't yet received:`,
        '',
        ...missing.map((m) => `- ${m}`),
        '',
        `Please mail ${missing.length > 1 ? 'them' : 'it'}, with checks made out to ${PAYEE}, to:`,
        '',
        mailTo(c),
        ...(!c.agreementReceived && agreement
          ? ['', `The rental agreement is here: ${agreement}`]
          : []),
        '',
        'If you have already sent everything, thank you, and please ignore this reminder.',
      )
      return {
        subject: `Paperwork for your Montague Common Hall rental on ${formatDay(c.day)}`,
        body: finish(lines, c),
      }
    }
    case 'before': {
      const heatOrCool = heatingSeason(c.day)
        ? c.docs.heating && `How to run the heat: ${link(c.siteUrl, c.docs.heating)}`
        : c.docs.cooling && `How to run the cooling: ${link(c.siteUrl, c.docs.cooling)}`
      lines.push(
        `Your rental is confirmed for ${when(c)}. Here's what you need for the day.`,
        '',
        ...(c.access === 'key'
          ? [
              'Getting in: a board member will hand you the key in person. Reply to this email to arrange a time.',
              '',
              `After your event: ${KEY_RETURN}`,
            ]
          : [
              `Getting in: the key is in the lock box at the hall. The combination is ${c.lockBoxCode || '[combination]'}. Please put the key back in the lock box and close it when you leave.`,
            ]),
        ...(heatOrCool ? ['', heatOrCool] : []),
        '',
        online
          ? `Before you leave, please go through the renter checklist and fill it in online (your phone is fine): ${online}`
          : `Before you leave, please go through the renter checklist${checklist ? ` (${checklist})` : ''} and drop the completed checklist in ${CHECKLIST_DROP}.`,
        '',
        'If anything is wrong when you arrive, please tell us right away, with photos if you can.',
        '',
        'Have a wonderful event!',
      )
      return {
        subject: `Before your event at the Montague Common Hall on ${formatDay(c.day)}`,
        body: finish(lines, c),
      }
    }
    case 'thanks': {
      const todo = [
        !c.checklistReturned &&
          (online
            ? `fill in the renter checklist online: ${online}`
            : `drop the completed renter checklist in ${CHECKLIST_DROP}`),
        !c.keyReturned &&
          (c.access === 'key'
            ? 'return the key to the dropbox on the inside of the fence at 17 Main Street, Montague'
            : 'make sure the key is back in the lock box'),
      ].filter(Boolean) as string[]
      lines.push(
        `Thank you for using the Montague Common Hall for your ${c.eventTypeLabel.toLowerCase()}. We hope it went well.`,
        ...(todo.length > 0 ? ['', `If you haven't yet, please ${todo.join(', and ')}.`] : []),
        '',
        "Once we've checked the hall and have your checklist, we'll shred your deposit check, or mail it back if you sent a stamped, self-addressed envelope.",
        '',
        'We would love to see you at the hall again.',
      )
      return { subject: 'Thank you for renting the Montague Common Hall', body: finish(lines, c) }
    }
  }
}

function finish(lines: (string | false | undefined | null)[], c: ReplyContext) {
  return [...lines.filter((l): l is string => typeof l === 'string'), '', signOff(c)].join('\n')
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
