import type { GlobalConfig } from 'payload'

import { isLoggedIn, isScheduler } from '../access'
import { MONTHS, monthLabel } from '../lib/checkerDuty'

/**
 * Who checks the hall the day after events, month by month. A rental's hall check (step 6) is
 * assigned to the checker for its month, and they're emailed the morning after the event.
 */
export const HallCheckerDuty: GlobalConfig = {
  slug: 'hall-checker-duty',
  label: 'Hall checker duty',
  admin: {
    group: 'Board',
    description:
      'Choose a hall checker for each month. They check the hall the morning after each event that month, and are emailed a link to the rental if they’ve asked for it. Only board members ticked as Hall checker are listed. Schedulers can change this.',
  },
  access: { read: isLoggedIn, update: isScheduler },
  fields: [
    {
      type: 'row',
      fields: MONTHS.slice(0, 6).map((m) => ({
        name: m,
        label: monthLabel(m),
        type: 'relationship' as const,
        relationTo: 'users' as const,
        filterOptions: { roleChecker: { equals: true } },
        admin: { width: '33%', allowCreate: false },
      })),
    },
    {
      type: 'row',
      fields: MONTHS.slice(6).map((m) => ({
        name: m,
        label: monthLabel(m),
        type: 'relationship' as const,
        relationTo: 'users' as const,
        filterOptions: { roleChecker: { equals: true } },
        admin: { width: '33%', allowCreate: false },
      })),
    },
  ],
}
