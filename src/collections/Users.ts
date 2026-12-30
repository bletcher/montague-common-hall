import { APIError, type CollectionConfig, type PayloadRequest } from 'payload'

import { isAdmin, isAdminField, isAdminOrSelf, isLoggedIn } from '../access'
import { boardRoles, rolesText, ROLES_HELP } from '../lib/boardRoles'
import { checkersOnDuty } from '../lib/checkerDuty'
import { preferFolderView } from '../lib/folderView'
import { inviteEndpoints } from '../lib/memberInvite'
import { RESET_LINK_HOURS, RESET_SUBJECT, resetEmailHTML, resetLink } from '../lib/passwordReset'
import { hallToday } from '../lib/rentalsPanel'

const otherAdmins = async (req: PayloadRequest, id: number | string) => {
  const { totalDocs } = await req.payload.count({
    collection: 'users',
    where: { and: [{ roleAdmin: { equals: true } }, { id: { not_equals: id } }] },
    overrideAccess: true,
    req,
  })
  return totalDocs
}

/** This month's hall checkers, by user ID, looked up once for a whole list of members. */
const checkersNow = (req: PayloadRequest): Promise<number[]> => {
  const looked = req.context as { checkersNow?: Promise<number[]> }
  looked.checkersNow ??= req.payload
    .findGlobal({ slug: 'hall-checker-duty', depth: 0, overrideAccess: true })
    .then((duty) => checkersOnDuty(duty, hallToday()))
    .catch((): number[] => [])
  return looked.checkersNow
}

/**
 * Schedulers are also in the Schedulers group in Google Workspace, which the website can't change.
 * When someone gains or loses the tick, put a reminder on the to-do list.
 */
const schedulerGroupTodo = async (
  req: PayloadRequest,
  member: { name?: string | null; email?: string | null },
  change: 'add' | 'remove',
) => {
  if (!req.user) return
  const who = member.name || member.email || 'this board member'
  const title =
    change === 'add'
      ? `Add ${who} to the Schedulers group in Google Workspace`
      : `Remove ${who} from the Schedulers group in Google Workspace`
  const why =
    change === 'add'
      ? `${who} was made a scheduler in Admin → Board members by ${req.user.name || req.user.email}.`
      : `${who} stopped being a scheduler in Admin → Board members (changed by ${req.user.name || req.user.email}).`
  await req.payload
    .create({
      collection: 'tasks',
      data: {
        title,
        notes: [
          why,
          `${change === 'add' ? 'Add' : 'Remove'} ${member.email || 'them'} in the Google Admin console (admin.google.com, signed in as admin@montaguecommonhall.org), under Directory → Groups → Schedulers → Members.`,
          'Tick this off when it’s done.',
        ].join('\n\n'),
      },
      overrideAccess: true,
      req,
    })
    .catch(() => req.payload.logger.warn('Could not add the Schedulers group reminder'))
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
    // Adding someone asks for no password: they're emailed a link to choose their own.
    components: {
      views: {
        edit: {
          default: { Component: '/components/admin/BoardMemberView#BoardMemberView' },
        },
      },
    },
  },
  endpoints: inviteEndpoints,
  auth: {
    forgotPassword: {
      expiration: RESET_LINK_HOURS * 60 * 60 * 1000,
      // One email a minute per person, however often the button is clicked.
      minRequestInterval: 60 * 1000,
      generateEmailSubject: () => RESET_SUBJECT,
      generateEmailHTML: (args) =>
        resetEmailHTML({
          name: (args?.user as { name?: string } | undefined)?.name,
          url: resetLink(args?.token ?? ''),
        }),
    },
  },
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
      name: 'emailPasswordLink',
      type: 'ui',
      admin: { components: { Field: '/components/admin/BoardMemberView#EmailPasswordLink' } },
    },
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      type: 'collapsible',
      label: 'Roles',
      admin: { description: ROLES_HELP },
      fields: boardRoles.map((r) => ({
        name: r.name,
        label: r.label,
        type: 'checkbox' as const,
        defaultValue: r.name === 'roleEditor',
        access: { create: isAdminField, update: isAdminField },
        admin: { description: r.description },
      })),
    },
    {
      name: 'dayAfterEmail',
      label: 'When I’m on hall checker duty, email me the morning after each event',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        description:
          'For your months on Board → Hall checker duty (or a rental whose step 7 you’re handling), with a link to the rental.',
      },
    },
    {
      // Shown in the Board members list, e.g. "Admin, Scheduler, Hall checker". Hall checker comes
      // from this month's duty list, not a tick box.
      name: 'roles',
      type: 'text',
      virtual: true,
      admin: { readOnly: true, condition: () => false },
      hooks: {
        afterRead: [
          async ({ siblingData, findMany, req }) =>
            rolesText(
              siblingData,
              // Only for lists: this hook also runs each time someone signed in loads a page.
              Boolean(findMany && req.user) &&
                (await checkersNow(req)).includes(Number(siblingData?.id)),
            ),
        ],
      },
    },
  ],
  hooks: {
    // Photos & files opens in its folders unless they've chosen the list (src/lib/folderView).
    afterLogin: [({ req, user }) => preferFolderView(req.payload, user.id, req)],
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
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        const was = operation === 'update' && Boolean(previousDoc?.roleScheduler)
        const now = Boolean(doc.roleScheduler)
        if (now !== was) await schedulerGroupTodo(req, doc, now ? 'add' : 'remove')
        return doc
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        if (doc?.roleScheduler) await schedulerGroupTodo(req, doc, 'remove')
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
