import type { GlobalConfig } from 'payload'

import { anyone, isAdmin } from '../access'
import { PA_VIDEO_TEXT } from '../lib/paVideo'
import { httpsOnly } from '../lib/validate'

export const Rentals: GlobalConfig = {
  slug: 'rentals',
  label: 'Rental rates & FAQ',
  admin: {
    group: 'Content',
    description:
      'The rates, other charges, FAQ, documents and PA system video on the Rent the Hall page, and the renter’s checklist. Only admins can change these. The page title, introduction, and photo are under Pages → Rent the Hall.',
  },
  access: { read: anyone, update: isAdmin },
  fields: [
    // Retired: the Rent the Hall introduction and photo now live in Pages → Rent the Hall.
    // Kept (hidden, unused) because removing them would rebuild the rentals table, and on D1
    // dropping that table cascades and deletes the rates, FAQ, and documents stored under it.
    { name: 'intro', type: 'textarea', required: true, admin: { hidden: true } },
    { name: 'image', type: 'upload', relationTo: 'media', admin: { hidden: true } },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Rates',
          fields: [
            // Before December 2026 there were summer and winter rates, in the table rentals_seasons.
            // It's still in the database, unused.
            {
              type: 'row',
              fields: [
                {
                  name: 'hourlyRate',
                  label: 'Per hour ($)',
                  type: 'number',
                  required: true,
                  min: 0,
                  defaultValue: 50,
                },
                {
                  name: 'hourlyLimit',
                  label: 'Hourly rate applies up to … hours',
                  type: 'number',
                  required: true,
                  min: 2,
                  defaultValue: 6,
                },
                {
                  name: 'dayRate',
                  label: 'Full day, and anything longer ($)',
                  type: 'number',
                  required: true,
                  min: 0,
                  defaultValue: 300,
                },
              ],
            },
            {
              name: 'extras',
              label: 'Other charges',
              type: 'array',
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'item', type: 'text', required: true },
                    { name: 'price', type: 'text', required: true },
                  ],
                },
              ],
            },
            {
              name: 'rateNotes',
              label: 'Rate notes',
              type: 'array',
              fields: [{ name: 'text', type: 'text', required: true }],
            },
          ],
        },
        {
          label: 'FAQ',
          fields: [
            {
              name: 'faq',
              label: 'Questions renters ask',
              type: 'array',
              fields: [
                { name: 'question', type: 'text', required: true },
                { name: 'answer', type: 'textarea', required: true },
              ],
            },
          ],
        },
        {
          label: 'Documents',
          fields: [
            {
              name: 'documents',
              type: 'array',
              fields: [
                { name: 'label', type: 'text', required: true },
                { name: 'file', type: 'upload', relationTo: 'media', required: true },
              ],
            },
          ],
        },
        {
          label: 'PA system video',
          description:
            'Shown on the Rent the Hall page, under the documents. Until there’s a link, the page says the video is coming soon. Renters who asked to use the PA system also get the link in the Before your event email.',
          fields: [
            {
              name: 'paVideoUrl',
              label: 'Link to the video',
              type: 'text',
              validate: httpsOnly,
              admin: { description: 'For example, its address on YouTube or Google Drive.' },
            },
            {
              name: 'paVideoText',
              label: 'About the video',
              type: 'textarea',
              defaultValue: PA_VIDEO_TEXT,
            },
          ],
        },
        {
          label: 'Checklist',
          description:
            'The renter’s checklist, filled in online after the event from the link in the Before your event and Thank you emails. Renters mark each item Done or Doesn’t apply. A last item about the key (back in the lock box, or to the dropbox at 17 Main Street) is added by itself.',
          fields: [
            {
              name: 'checklist',
              label: 'Checklist items',
              type: 'array',
              labels: { singular: 'Item', plural: 'Items' },
              fields: [{ name: 'text', label: 'Item', type: 'textarea', required: true }],
            },
          ],
        },
      ],
    },
  ],
}
