import type { Access, FieldAccess, PayloadRequest } from 'payload'

/**
 * Board members have five tick-box roles (see the Users collection). Admin covers everything.
 * A board member with no boxes ticked can still sign in, see everything, use the to-do list,
 * add notes to rental requests, and change their own account.
 */
type Role = 'admin' | 'editor' | 'scheduler' | 'treasurer' | 'checker'
const roleField = {
  admin: 'roleAdmin',
  editor: 'roleEditor',
  scheduler: 'roleScheduler',
  treasurer: 'roleTreasurer',
  checker: 'roleChecker',
} as const

export const hasRole = (user: PayloadRequest['user'], role: Role): boolean => {
  if (!user || user.collection !== 'users') return false
  return Boolean(user.roleAdmin || user[roleField[role]])
}

export const anyone: Access = () => true

export const isLoggedIn: Access = ({ req }) => Boolean(req.user)

export const isAdmin: Access = ({ req }) => hasRole(req.user, 'admin')

export const isAdminField: FieldAccess = ({ req }) => hasRole(req.user, 'admin')

/** Website content: pages, news, the home page, photos, messages and the newsletter list. */
export const isEditor: Access = ({ req }) => hasRole(req.user, 'editor')

/** Rental requests: approving, declining and everything the renter sent. */
export const isScheduler: Access = ({ req }) => hasRole(req.user, 'scheduler')

export const isSchedulerField: FieldAccess = ({ req }) => hasRole(req.user, 'scheduler')

/** Rental money (rent and deposit checks, income summary): used by the rental records to come. */
export const isTreasurerField: FieldAccess = ({ req }) => hasRole(req.user, 'treasurer')

/** Checks received and their numbers: recorded by whoever opens the mail. */
export const isSchedulerOrTreasurerField: FieldAccess = ({ req }) =>
  hasRole(req.user, 'scheduler') || hasRole(req.user, 'treasurer')

/** The hall checker's report on a rental: checkers, and schedulers who stand in for them. */
export const isCheckerOrSchedulerField: FieldAccess = ({ req }) =>
  hasRole(req.user, 'checker') || hasRole(req.user, 'scheduler')

/** Emails sent, access and the hall check (the workflow field): see RentalInquiries. */
export const isWorkflowEditorField: FieldAccess = ({ req }) =>
  hasRole(req.user, 'scheduler') || hasRole(req.user, 'treasurer') || hasRole(req.user, 'checker')

export const isAdminOrSelf: Access = ({ req }) => {
  if (!req.user) return false
  if (hasRole(req.user, 'admin')) return true
  return { id: { equals: req.user.id } }
}

/** Visitors see published documents; signed-in board members also see drafts. */
export const publishedOrLoggedIn: Access = ({ req }) => {
  if (req.user) return true
  return { _status: { equals: 'published' } }
}
