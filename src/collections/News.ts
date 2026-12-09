import type { CollectionConfig } from 'payload'

import { isEditor, publishedOrLoggedIn } from '../access'
import { editedByField, versionsWithAuthor } from '../fields/editedBy'
import { slugField } from '../fields/slug'

export const News: CollectionConfig = {
  slug: 'news',
  labels: { singular: 'News post', plural: 'News' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'publishedDate', '_status'],
    group: 'Content',
    components: { views: { edit: versionsWithAuthor } },
  },
  defaultSort: '-publishedDate',
  versions: { drafts: true, maxPerDoc: 25 },
  access: {
    read: publishedOrLoggedIn,
    create: isEditor,
    update: isEditor,
    delete: isEditor,
  },
  fields: [
    editedByField,
    { name: 'title', type: 'text', required: true },
    slugField(),
    {
      name: 'publishedDate',
      type: 'date',
      required: true,
      defaultValue: () => new Date().toISOString(),
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayOnly' } },
    },
    {
      name: 'excerpt',
      type: 'textarea',
      admin: { description: 'A short summary shown on the News page and the home page.' },
    },
    {
      name: 'image',
      label: 'Photo or PDF',
      type: 'upload',
      relationTo: 'media',
      admin: {
        description: 'Shown above the post. A PDF, such as a flyer, is shown on the page with a link to open it.',
      },
    },
    { name: 'content', type: 'richText', required: true },
  ],
}
