import type { GlobalConfig } from 'payload'

import { isLoggedIn, isScheduler } from '../access'
import { MONTHS, monthLabel } from '../lib/checkerDuty'

/**
 * Who checks the hall the day after events, month by month: any board member, one or more a
 * month. A rental's hall check (step 6) falls to the month's checkers, who are emailed the
 * morning after the event; being on duty is what lets a board member record the check.
 */
export const HallCheckerDuty: GlobalConfig = {
  slug: 'hall-checker-duty',
  label: 'Hall checker duty',
  admin: {
    group: 'Board',
    description:
      'Choose who checks the hall each month: any board member, and more than one if you like. They check the hall the morning after each event that month, are emailed a link to the rental (unless they’ve turned that off on their account), and can record the check in the rental’s step 6. Schedulers can change this.',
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
        hasMany: true,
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
        hasMany: true,
        admin: { width: '33%', allowCreate: false },
      })),
    },
  ],
}
