import type { Access, GlobalConfig, Tab } from 'payload'

import { hasRole, isLoggedIn } from '../access'
import { DEFAULT_REPLIES } from '../lib/rentalEmailDefaults'
import { replyLabels, type ReplyKey } from '../lib/rentalReplies'

/** Editors (the website's wording) and schedulers (who send these). */
const canEdit: Access = ({ req }) =>
  hasRole(req.user, 'editor') || hasRole(req.user, 'scheduler')

const when: Record<ReplyKey, string> = {
  available: 'Step 1, when the date is free.',
  taken: 'Step 1, when the date is already booked.',
  paperwork: 'Step 4, when the agreement or checks are slow to arrive.',
  before: 'Step 5, about a week before the event.',
  thanks: 'Step 7, after the event.',
}

const tab = (key: ReplyKey): Tab => ({
  name: key,
  label: replyLabels[key],
  description: `Sent from ${when[key][0].toLowerCase()}${when[key].slice(1)}`,
  fields: [
    {
      name: 'fillIns',
      type: 'ui',
      admin: {
        components: {
          Field: { path: '/components/admin/FillInHelp#FillInHelp', clientProps: { replyKey: key } },
        },
      },
    },
    {
      name: 'subject',
      type: 'text',
      admin: {
        placeholder: DEFAULT_REPLIES[key].subject,
        description: 'Leave empty for the standard subject shown here.',
      },
    },
    {
      name: 'body',
      label: 'Email',
      type: 'richText',
      admin: {
        description:
          'Leave empty to go back to the standard wording. The email opens in Gmail as plain text: bold and italics don’t carry over, and a link shows as its text followed by the address.',
      },
    },
  ],
})

/**
 * The wording of the emails schedulers send renters from each rental's steps. Each starts as the
 * wording in src/lib/rentalEmailDefaults.ts (seeded by the migration); the scheduler can still
 * change any email in Gmail before sending it.
 */
export const RentalEmails: GlobalConfig = {
  slug: 'rental-emails',
  label: 'Rental emails',
  admin: {
    group: 'Content',
    description:
      'The emails schedulers send renters from each rental’s steps. Words in {braces} are filled in for each rental. Editors and schedulers can change these; the scheduler can still change any email in Gmail before sending it.',
  },
  access: { read: isLoggedIn, update: canEdit },
  fields: [{ type: 'tabs', tabs: (Object.keys(replyLabels) as ReplyKey[]).map(tab) }],
}
