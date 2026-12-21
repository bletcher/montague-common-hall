import type { Access, GlobalConfig, Tab } from 'payload'

import { hasRole, isLoggedIn } from '../access'
import { DEFAULT_RECEIVED, DEFAULT_REPLIES } from '../lib/rentalEmailDefaults'
import { replyLabels, type ReplyKey } from '../lib/rentalReplies'

/** Editors (the website's wording) and schedulers (who send these). */
const canEdit: Access = ({ req }) =>
  hasRole(req.user, 'editor') || hasRole(req.user, 'scheduler')

/** The emails here: the one sent by itself when the form arrives, then the steps' replies. */
export type EmailKey = 'received' | ReplyKey

const when: Record<EmailKey, string> = {
  received: 'Sent by itself to the renter as soon as they send the Request a date form.',
  available: 'Sent from step 1, when the date is free.',
  taken: 'Sent from step 1, when the date is already booked.',
  paperwork: 'Sent from step 4, when the agreement, rent or deposit is slow to arrive.',
  before: 'Sent from step 5, about a week before the event.',
  thanks: 'Sent from step 6, after the event.',
}

const tab = (key: EmailKey): Tab => ({
  name: key,
  label: key === 'received' ? 'Request received' : replyLabels[key],
  description: when[key],
  fields: [
    {
      name: 'fillIns',
      type: 'ui',
      admin: {
        components: {
          Field: { path: '/components/admin/FillInHelp#FillInHelp', clientProps: { emailKey: key } },
        },
      },
    },
    {
      name: 'subject',
      type: 'text',
      admin: {
        placeholder: key === 'received' ? DEFAULT_RECEIVED.subject : DEFAULT_REPLIES[key].subject,
        description: 'Leave empty for the standard subject shown here.',
      },
    },
    {
      name: 'body',
      label: 'Email',
      type: 'richText',
      admin: {
        description:
          key === 'received'
            ? 'Leave empty to go back to the standard wording. It’s sent as plain text: bold and italics don’t carry over, and a link shows as its text followed by the address.'
            : 'Leave empty to go back to the standard wording. The email opens in Gmail as plain text: bold and italics don’t carry over, and a link shows as its text followed by the address.',
      },
    },
  ],
})

/**
 * The wording of the emails renters get: Request received, sent by itself when the form arrives
 * (src/lib/confirmations), and the replies schedulers send from each rental's steps
 * (src/lib/rentalReplies). Each starts as the wording in src/lib/rentalEmailDefaults.ts (seeded
 * by the migrations); the scheduler can still change any reply in Gmail before sending it.
 */
export const RentalEmails: GlobalConfig = {
  slug: 'rental-emails',
  label: 'Rental emails',
  admin: {
    group: 'Content',
    description:
      'The emails renters get. Words in {braces} are filled in for each rental. Editors and schedulers can change these; the scheduler can still change any reply in Gmail before sending it.',
  },
  access: { read: isLoggedIn, update: canEdit },
  fields: [
    {
      type: 'tabs',
      tabs: (['received', ...Object.keys(replyLabels)] as EmailKey[]).map(tab),
    },
  ],
}
