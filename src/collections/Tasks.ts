import type { CollectionConfig } from 'payload'

import { isLoggedIn } from '../access'
import { INTERNAL } from './Suggestions'

/** The board's to-do list, shown on the admin dashboard with checkboxes. */
export const Tasks: CollectionConfig = {
  slug: 'tasks',
  labels: { singular: 'To-do', plural: 'To-do list' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'done', 'owner', 'due'],
    group: 'Board',
    description: 'Open items also appear on the dashboard, where you can tick them off.',
  },
  defaultSort: 'due',
  access: {
    read: isLoggedIn,
    create: isLoggedIn,
    update: isLoggedIn,
    delete: isLoggedIn,
  },
  fields: [
    { name: 'title', label: 'Task', type: 'text', required: true },
    { name: 'done', type: 'checkbox', defaultValue: false },
    { name: 'owner', label: 'Who', type: 'text' },
    { name: 'due', label: 'Due', type: 'date', admin: { date: { pickerAppearance: 'dayOnly' } } },
    { name: 'notes', type: 'textarea' },
    {
      name: 'completedOn',
      type: 'date',
      admin: { readOnly: true, position: 'sidebar', date: { pickerAppearance: 'dayOnly' } },
    },
    {
      name: 'suggestion',
      label: 'From the suggestion',
      type: 'relationship',
      relationTo: 'suggestions',
      admin: { readOnly: true, position: 'sidebar', condition: (data) => Boolean(data?.suggestion) },
    },
  ],
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        if (data.done && !originalDoc?.done) data.completedOn = new Date().toISOString()
        if (data.done === false) data.completedOn = null
        // Set by the website when a suggestion goes on the list; a page opened earlier keeps it.
        if (originalDoc?.suggestion) data.suggestion = originalDoc.suggestion
        return data
      },
    ],
    afterChange: [
      // Ticking off a to-do that came from a suggestion marks the suggestion done.
      async ({ doc, previousDoc, req }) => {
        const suggestion =
          doc.suggestion && typeof doc.suggestion === 'object' ? doc.suggestion.id : doc.suggestion
        if (doc.done && !previousDoc?.done && suggestion) {
          await req.payload
            .update({
              collection: 'suggestions',
              id: suggestion,
              data: { status: 'done' },
              overrideAccess: true,
              context: INTERNAL,
              req,
            })
            .catch(() => req.payload.logger.warn('Could not mark a suggestion done'))
        }
        return doc
      },
    ],
  },
}
