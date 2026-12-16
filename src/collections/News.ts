import type { CollectionConfig } from 'payload'

import { isEditor, publishedOrLoggedIn } from '../access'
import { editedByField, versionsWithAuthor } from '../fields/editedBy'
import { slugField } from '../fields/slug'

/**
 * The old site's newsletters and the few posts since. The News page went in December 2026, but each
 * post keeps its own address, because old links and bookmarks go to them. No new ones are made.
 */
export const News: CollectionConfig = {
  slug: 'news',
  labels: { singular: 'Old news post', plural: 'Old news posts' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'publishedDate', '_status'],
    group: 'Content',
    description:
      'The website no longer has a News page, and nothing on it links to these. Each published post still opens at its own address, so old links keep working.',
    components: { views: { edit: versionsWithAuthor } },
  },
  defaultSort: '-publishedDate',
  versions: { drafts: true, maxPerDoc: 25 },
  access: {
    read: publishedOrLoggedIn,
    create: () => false,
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
      admin: { description: 'A short summary, used by search engines.' },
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
