/**
 * The starting wording of the rental emails. Board members change it under Content → Rental
 * emails; an email left empty there uses this. Fill-ins in {braces} are worked out for each
 * rental (src/lib/rentalReplies.ts → replyFillIns); see src/lib/emailTemplates.ts for the rules.
 */
import type { ReplyKey } from './rentalReplies'

const PAY_ONLINE = `To pay the rent online, go to {payment link} and enter {rent amount} as the amount. Zeffy, the service that takes the payment, may suggest a tip for itself. The tip is optional: choose Other and enter 0 to leave it out.`

const SIGN_OFF = `Thank you,
{your name}
Friends of the Montague Common Hall`

export const DEFAULT_REPLIES: Record<ReplyKey, { subject: string; body: string }> = {
  available: {
    subject: 'The Montague Common Hall is available for your date',
    body: `{greeting}

Good news! The Hall is available for your {event} on {date}.

Your rental details

Rental hours: {rental hours}
Event hours: {event hours}
Rent: {rent details}
Security deposit: {deposit} (uncashed check)

To confirm your reservation, please complete these three steps:

1. Sign the rental agreement.

Download and sign the rental agreement: {agreement}
You can return it with your security deposit check or simply reply to this email with a photo or PDF of the signed agreement.

2. Pay the rent.

Pay online through Zeffy at {payment link} by entering your rental amount of {rent amount}. Zeffy may suggest an optional contribution to support its service. To skip this, select “Other” and enter $0.

If you prefer to pay by check, you can submit it along with your security deposit check.

3. Submit your security deposit.

Write a separate check for {deposit}. We hold this check without cashing it and shred it after confirming that the Hall has been left in good condition. If you prefer to have your check returned, please include a self-addressed, stamped envelope.

All checks should be made payable to {payee}. You can drop them off in the mailbox at 17 Main Street, Montague Center, just inside the front gate, or mail them to:

{mailing address}

Your reservation will be confirmed once we receive your signed agreement, rental payment and security deposit check.

A full day means {full day hours}. {quiet rule}

About serving alcohol: {alcohol policy}

Before your event, please review our renter checklist: {checklist link}

If you have any questions, just reply to this email.

${SIGN_OFF}`,
  },
  taken: {
    subject: 'Your request for the Montague Common Hall',
    body: `{greeting}

Thank you for asking about the Montague Common Hall for {date}. I'm sorry, but the Hall is already booked then.

If another date would work, reply with it and I'll check. You can see what's already on at the Hall at {calendar link}.

${SIGN_OFF}`,
  },
  paperwork: {
    subject: 'Paperwork for your Montague Common Hall rental on {date}',
    body: `{greeting}

We're holding {when} for your {event}. We haven't yet received:

{missing}

${PAY_ONLINE}

You can return the signed agreement by replying to this email with a photo or PDF of it, or on paper with your checks. The rental agreement is here: {agreement if needed}

All checks should be made payable to {payee}. You can drop them off in the mailbox at 17 Main Street, Montague Center, just inside the front gate, or mail them to:

{mailing address}

If you have already sent everything, thank you, and please ignore this reminder.

${SIGN_OFF}`,
  },
  before: {
    subject: 'Before your event at the Montague Common Hall on {date}',
    body: `{greeting}

Your rental is confirmed for {when}. Here's what you need for the day.

Getting in: {getting in}

After your event: {key return}

{heating or cooling}

How to use the PA system (a short video): {PA video link}

Before you leave, please go through the renter checklist and fill it in online (your phone is fine): {checklist link}

If anything is wrong when you arrive, please tell us right away, with photos if you can.

Have a wonderful event!

${SIGN_OFF}`,
  },
  thanks: {
    subject: 'Thank you for renting the Montague Common Hall',
    body: `{greeting}

Thank you for using the Montague Common Hall for your {event}. We hope it went well.

If you haven't yet, please {still to do}.

Once we've checked the Hall and have your checklist, we'll shred your deposit check, or mail it back if you sent a stamped, self-addressed envelope.

We would love to see you at the Hall again.

${SIGN_OFF}`,
  },
}

/** The fill-ins, for the Rental emails page. Those marked * may be empty, which drops their line. */
export const FILL_IN_HELP: { name: string; means: string; in?: ReplyKey[] }[] = [
  { name: 'greeting', means: '“Hello Jane,” (just “Hello,” if the name looks odd)' },
  { name: 'first name', means: 'the renter’s first name' },
  { name: 'event', means: 'the kind of event, e.g. “party or celebration”' },
  { name: 'when', means: 'the date and times, e.g. “Saturday, February 13, 2027, 2:00 pm to 7:00 pm”' },
  { name: 'date', means: 'the date alone' },
  { name: 'rental hours', means: 'when they have the Hall, e.g. “2–7 pm” *', in: ['available'] },
  { name: 'event hours', means: 'the event’s own times, if the Hall is booked for longer *', in: ['available'] },
  { name: 'rent details', means: 'the rent and how it was worked out, e.g. “$150 (3 hours at $50/hour)”', in: ['available'] },
  { name: 'the rent', means: '“The rent is $220 (how it was worked out)”', in: ['available'] },
  { name: 'rent amount', means: 'the rent alone, e.g. “$220” *', in: ['available', 'paperwork'] },
  {
    name: 'payment link',
    means: 'the link for paying the rent online (Site settings → Rentals), only once the rent is worked out and until it’s paid *',
    in: ['available', 'paperwork'],
  },
  { name: 'deposit', means: 'the deposit, e.g. “$100”' },
  { name: 'agreement', means: 'link to the rental agreement *' },
  { name: 'agreement if needed', means: 'the same link, only while the agreement hasn’t arrived *', in: ['paperwork'] },
  { name: 'payee', means: '“Friends of the Montague Common Hall”' },
  { name: 'mailing address', means: 'the payee and the Hall’s mailing address, on two lines' },
  { name: 'full day hours', means: '“8 am to 11 pm”, for a full-day rental only *', in: ['available'] },
  { name: 'quiet rule', means: '“No loud music or noise after 10 pm.”' },
  { name: 'alcohol policy', means: 'the alcohol policy, only if they’re serving alcohol *', in: ['available'] },
  { name: 'missing', means: 'a list of what hasn’t arrived yet', in: ['paperwork'] },
  { name: 'getting in', means: 'the lock box combination, or that a board member will hand over the key', in: ['before'] },
  { name: 'key return', means: 'where the key goes back, when a key was handed over *', in: ['before'] },
  { name: 'heating or cooling', means: 'link to the heating (Oct–Apr) or cooling instructions *', in: ['before'] },
  {
    name: 'PA video link',
    means: 'link to the PA system video, only if they asked to use the PA system *',
    in: ['before'],
  },
  { name: 'checklist link', means: 'the renter’s private link to the online checklist' },
  { name: 'still to do', means: 'filling in the checklist and returning the key, whichever are still to do *', in: ['thanks'] },
  { name: 'calendar link', means: 'link to the Hall calendar on the website' },
  { name: 'your name', means: 'the name of the board member sending it *' },
]

/**
 * The email a renter gets by itself as soon as they send the Request a date form. It goes to
 * whatever address was typed into the form, so its fill-ins repeat only checked values (dates,
 * times, choices from our own lists), never the renter's own words (see src/lib/confirmations).
 */
export const DEFAULT_RECEIVED = {
  subject: 'Your rental request for the Montague Common Hall',
  body: `{greeting}

Thank you for your request to rent the Montague Common Hall. Here is what you sent:

Event: {event}
Date: {date}
{times}
Expected attendance: {attendance}
Spaces: {spaces}
Also: {also}

Alcohol policy: {alcohol policy}

What happens next

This request does not reserve the date yet. A board member will check the calendar and reply by email, usually within a few days, with the price and the rental agreement. The date is yours once the signed agreement, the rent and the security deposit have all arrived.

The Hall is run entirely by volunteers. If you have not heard back in a week, or need to change anything, reply to this email or write to {contact email}.

Rates, the rental agreement and common questions: {rates link}

Friends of the Montague Common Hall
34 Main Street, Montague Center, MA`,
}

export const RECEIVED_FILL_IN_HELP: { name: string; means: string }[] = [
  { name: 'greeting', means: '“Hello Jane,” (just “Hello,” if the name looks odd)' },
  { name: 'event', means: 'the kind of event, with “(open to the public)” for a public one' },
  { name: 'date', means: 'the date they asked for, e.g. “Saturday, February 13, 2027”' },
  {
    name: 'times',
    means: 'for a full day, “Time: full day, 8 am to 11 pm.” and the noise rule; otherwise the event’s times and the time in the Hall, on two lines',
  },
  { name: 'attendance', means: '“about 60” *' },
  { name: 'spaces', means: 'the spaces they chose *' },
  { name: 'also', means: 'the PA system and serving alcohol, whichever they asked for *' },
  { name: 'alcohol policy', means: 'the alcohol policy, only if they’re serving alcohol *' },
  { name: 'contact email', means: 'the Hall’s email address' },
  { name: 'rates link', means: 'link to the Rent the Hall page' },
]
