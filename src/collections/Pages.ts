import { APIError, type CollectionConfig } from 'payload'

import { isEditor, publishedOrLoggedIn } from '../access'
import { editedByField, versionsWithAuthor } from '../fields/editedBy'
import { slugField } from '../fields/slug'
import { SYSTEM_PAGES } from '../lib/system-pages'

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'Page', plural: 'Pages' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    group: 'Content',
    components: { views: { edit: versionsWithAuthor } },
    description:
      'Every page on the site except Home (edit that under Home page). On Rent the Hall, Request a date, Calendar, Donate, and Contact, your text appears at the top and the rates, calendar, donation button, or form is added below it automatically.',
  },
  versions: { drafts: true, maxPerDoc: 25 },
  access: {
    read: publishedOrLoggedIn,
    create: isEditor,
    update: isEditor,
    delete: isEditor,
  },
  hooks: {
    beforeChange: [
      ({ originalDoc, data }) => {
        const original = originalDoc?.slug
        if (original && SYSTEM_PAGES[original] && data.slug && data.slug !== original) {
          throw new APIError(
            `The web address of "${SYSTEM_PAGES[original]}" can't be changed — the site links to /${original}.`,
            400,
            undefined,
            true,
          )
        }
        return data
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const doc = await req.payload.findByID({ collection: 'pages', id, depth: 0, req, draft: true })
        if (doc?.slug && SYSTEM_PAGES[doc.slug]) {
          throw new APIError(
            `"${SYSTEM_PAGES[doc.slug]}" is one of the site's main pages and can't be deleted. You can change its text instead.`,
            400,
            undefined,
            true,
          )
        }
      },
    ],
  },
  fields: [
    editedByField,
    { name: 'title', type: 'text', required: true },
    slugField(),
    {
      name: 'summary',
      label: 'Introduction',
      type: 'textarea',
      admin: { description: 'Shown in larger type under the title, and used by search engines.' },
    },
    { name: 'image', label: 'Photo', type: 'upload', relationTo: 'media' },
    {
      name: 'imageSize',
      label: 'Photo size',
      type: 'select',
      defaultValue: 'side',
      options: [
        { label: 'Beside the text', value: 'side' },
        { label: 'Wide, above the text', value: 'wide' },
      ],
      admin: { description: 'Wide suits landscape photos such as a full hall.' },
    },
    {
      name: 'content',
      label: 'Page text',
      type: 'richText',
      admin: { description: 'Optional on pages that already have a form, calendar, or list below.' },
    },
  ],
}
