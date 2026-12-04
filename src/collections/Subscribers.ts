import type { CollectionConfig } from 'payload'

import { isAdmin, isEditor, isLoggedIn } from '../access'
import { addToGivebutter } from '../lib/givebutter'

export const Subscribers: CollectionConfig = {
  slug: 'subscribers',
  labels: { singular: 'Mailing list signup', plural: 'Mailing list signups' },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'source', 'addedToGivebutter', 'createdAt'],
    group: 'Inbox',
    description:
      'People who asked for news by email. New signups are added to Givebutter Contacts automatically, tagged "Website signup", and ticked "Added to Givebutter". One left unticked could not be added: add it in Givebutter by hand, then tick it.',
  },
  defaultSort: '-createdAt',
  hooks: {
    beforeChange: [
      async ({ data, operation }) => {
        // Imported lists were uploaded to Givebutter as a file.
        if (
          operation === 'create' &&
          data.email &&
          data.source !== 'import' &&
          !data.addedToGivebutter
        ) {
          data.addedToGivebutter = await addToGivebutter(data.email, data.name)
        }
        return data
      },
    ],
  },
  access: {
    create: isEditor,
    read: isLoggedIn,
    update: isEditor,
    delete: isAdmin,
  },
  fields: [
    { name: 'email', type: 'email', required: true, unique: true },
    { name: 'name', type: 'text' },
    {
      name: 'source',
      type: 'select',
      defaultValue: 'footer',
      options: [
        { label: 'Signup box', value: 'footer' },
        { label: 'Contact form', value: 'contact' },
        { label: 'Imported', value: 'import' },
      ],
    },
    {
      name: 'addedToGivebutter',
      type: 'checkbox',
      admin: {
        position: 'sidebar',
        description: 'Ticked by the website when it adds the signup to Givebutter.',
      },
    },
  ],
}
