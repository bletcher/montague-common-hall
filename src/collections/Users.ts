import { APIError, type CollectionConfig, type PayloadRequest } from 'payload'

import { isAdmin, isAdminField, isAdminOrSelf, isLoggedIn } from '../access'

const roles = [
  {
    name: 'roleAdmin',
    label: 'Admin',
    description: 'Everything, including settings, rates and board members.',
  },
  {
    name: 'roleEditor',
    label: 'Editor',
    description:
      'Website content: pages, news, the home page, photos, messages and the newsletter list.',
  },
  {
    name: 'roleScheduler',
    label: 'Scheduler',
    description: 'Rental requests: gets the email alerts, and approves or declines.',
  },
  {
    name: 'roleTreasurer',
    label: 'Treasurer',
    description:
      'Rental money: will record rent and deposit checks and see the income summary once rental records are built. For now, the same as no role.',
  },
] as const

const otherAdmins = async (req: PayloadRequest, id: number | string) => {
  const { totalDocs } = await req.payload.count({
    collection: 'users',
    where: { and: [{ roleAdmin: { equals: true } }, { id: { not_equals: id } }] },
    overrideAccess: true,
    req,
  })
  return totalDocs
}

const LAST_ADMIN =
  'At least one board member must stay an admin, or nobody could change settings or add board members.'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Board member', plural: 'Board members' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'roles'],
    group: 'Admin',
  },
  auth: true,
  access: {
    read: isLoggedIn,
    create: isAdmin,
    update: isAdminOrSelf,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'logOut',
      type: 'ui',
      admin: { components: { Field: '/components/admin/LogOutButton#LogOutButton' } },
    },
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      type: 'collapsible',
      label: 'Roles',
      admin: {
        description:
          'Tick any that apply. With none ticked, a board member can still see everything, use the to-do list and add notes to rental requests.',
      },
      fields: roles.map((r) => ({
        name: r.name,
        label: r.label,
        type: 'checkbox' as const,
        defaultValue: r.name === 'roleEditor',
        access: { create: isAdminField, update: isAdminField },
        admin: { description: r.description },
      })),
    },
    {
      // Shown in the Board members list, e.g. "Admin, Scheduler".
      name: 'roles',
      type: 'text',
      virtual: true,
      admin: { readOnly: true, condition: () => false },
      hooks: {
        afterRead: [
          ({ siblingData }) =>
            roles
              .filter((r) => siblingData?.[r.name])
              .map((r) => r.label)
              .join(', ') || 'None',
        ],
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        // The very first account created becomes an admin, so the site can't be locked out.
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({
            collection: 'users',
            overrideAccess: true,
            req,
          })
          if (totalDocs === 0) return { ...data, roleAdmin: true }
          return data
        }
        // Don't let the last admin untick themselves (checked only for people signed in to the admin).
        if (req.user && originalDoc?.roleAdmin && data.roleAdmin === false) {
          if ((await otherAdmins(req, originalDoc.id)) === 0)
            throw new APIError(LAST_ADMIN, 400, null, true)
        }
        return data
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        if (!req.user) return
        const doc = await req.payload.findByID({
          collection: 'users',
          id,
          overrideAccess: true,
          req,
          depth: 0,
        })
        if (doc.roleAdmin && (await otherAdmins(req, id)) === 0)
          throw new APIError(LAST_ADMIN, 400, null, true)
      },
    ],
  },
}
