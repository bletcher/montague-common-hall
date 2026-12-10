import type { GlobalConfig } from 'payload'

import { isEditor, isLoggedIn } from '../access'
import { editedByField, versionsWithAuthor } from '../fields/editedBy'
import { AUDIENCES } from '../lib/userGuide/audiences'

/**
 * The board's User's guide: readable on the Read tab (with a Website maintainer tab for whoever
 * looks after the code), editable by editors and admins on the Change the guide tab. Its first edition, and later updates when the website changes, are loaded by migrations
 * (src/lib/userGuide).
 */
export const UserGuide: GlobalConfig = {
  slug: 'user-guide',
  label: 'User’s guide',
  admin: { group: 'Board', components: { views: { edit: versionsWithAuthor } } },
  access: { read: isLoggedIn, update: isEditor },
  versions: { max: 50 },
  fields: [
    editedByField,
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Read',
          fields: [
            {
              name: 'reader',
              type: 'ui',
              admin: { components: { Field: '/components/admin/UserGuide#UserGuideReader' } },
            },
          ],
        },
        {
          label: 'Website maintainer',
          fields: [
            {
              name: 'maintainerReader',
              type: 'ui',
              admin: { components: { Field: '/components/admin/UserGuide#MaintainerGuideReader' } },
            },
          ],
        },
        {
          label: 'Change the guide',
          description:
            'Editors and admins can change the guide here. Drag sections to reorder them, then click Save. The reading tabs show your changes straight away; earlier versions are kept under Versions.',
          fields: [
            {
              name: 'sections',
              type: 'array',
              labels: { singular: 'section', plural: 'sections' },
              admin: {
                initCollapsed: true,
                components: { RowLabel: '/components/admin/UserGuide#GuideRowLabel' },
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'title', type: 'text', required: true, admin: { width: '60%' } },
                    {
                      name: 'audience',
                      label: 'Who it’s for',
                      type: 'select',
                      hasMany: true,
                      defaultValue: ['everyone'],
                      options: [...AUDIENCES],
                      admin: { width: '40%' },
                    },
                  ],
                },
                { name: 'body', label: 'Text', type: 'richText' },
                {
                  name: 'key',
                  type: 'text',
                  admin: {
                    description:
                      'Lets the maintainers update this section when the website changes. Leave it as it is; leave it empty on a section you add.',
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
