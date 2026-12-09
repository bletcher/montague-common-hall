import type { CollectionConfig } from 'payload'

import { isAdmin, isLoggedIn } from '../access'
import { ANSWERS } from '../lib/renterChecklist'

/**
 * The checklists renters fill in online after their event, from the private link in their
 * emails (src/app/(frontend)/checklist). Written only by that page; the rental shows the answers
 * in step 7.
 */
export const RenterChecklists: CollectionConfig = {
  slug: 'renter-checklists',
  labels: { singular: 'Renter checklist', plural: 'Renter checklists' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'rental', 'submittedAt'],
    group: 'Inbox',
    description:
      'Checklists renters filled in online after their events. Each one also shows on its rental, in step 7.',
  },
  defaultSort: '-submittedAt',
  access: {
    read: isLoggedIn,
    create: () => false,
    update: () => false,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'rental',
      type: 'relationship',
      relationTo: 'rental-inquiries',
      // Not required, so deleting a rental (which empties this) still works.
      index: true,
      admin: { readOnly: true },
    },
    { name: 'name', label: 'Filled in by', type: 'text', required: true, admin: { readOnly: true } },
    {
      name: 'submittedAt',
      label: 'Sent',
      type: 'date',
      required: true,
      admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'items',
      type: 'array',
      admin: { readOnly: true },
      fields: [
        { name: 'text', label: 'Item', type: 'textarea', required: true },
        { name: 'answer', type: 'select', required: true, options: [...ANSWERS] },
      ],
    },
    {
      name: 'notes',
      label: 'Anything broken or needing attention',
      type: 'textarea',
      admin: { readOnly: true },
    },
  ],
}
