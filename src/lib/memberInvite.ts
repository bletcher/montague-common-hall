import { randomBytes } from 'crypto'
import { APIError, type Endpoint, type Payload, type PayloadRequest } from 'payload'

import { hasRole } from '../access'
import type { User } from '../payload-types'
import { boardRoles, type RoleName } from './boardRoles'
import { escapeHTML, INVITE_DAYS, resetLink, siteUrl } from './passwordReset'

/**
 * New board members choose their own passwords. An admin gives a name, an email and roles; the
 * site emails the new member a link. No admin ever types someone else's password, which browsers
 * would offer to save as the admin's own sign-in (and then sign them in as that person).
 *
 * The link is Payload's own "reset password" link, only with longer to use it. Once it has run
 * out, "Forgot password?" on the sign-in page does the same job.
 */
export const INVITE_SUBJECT = 'Choose your password for the Montague Common Hall website'

export function inviteEmailHTML({
  name,
  email,
  url,
  base = siteUrl(),
}: {
  name?: string | null
  email: string
  url: string
  base?: string
}) {
  const link = (to: string) => `<a href="${escapeHTML(to)}">${escapeHTML(to)}</a>`
  const admin = `${base.replace(/\/+$/, '')}/admin`
  return [
    `<p>${name?.trim() ? `Hello ${escapeHTML(name.trim())},` : 'Hello,'}</p>`,
    `<p>You have a board member account on the Montague Common Hall website. To choose your password, open this link within the next ${INVITE_DAYS} days:</p>`,
    `<p>${link(url)}</p>`,
    `<p>After that, sign in at ${link(admin)} with this email address (${escapeHTML(email)}) and the password you chose.</p>`,
    `<p>If the link has stopped working, click "Forgot password?" on the sign-in page to get a new one.</p>`,
  ].join('\n')
}

/** Emails a member a link to choose a password. Their current password works until they use it. */
export async function sendInvite(
  payload: Payload,
  user: Pick<User, 'id' | 'name' | 'email'>,
  req?: PayloadRequest,
) {
  const token = randomBytes(20).toString('hex')
  await payload.update({
    collection: 'users',
    id: user.id,
    data: {
      resetPasswordToken: token,
      resetPasswordExpiration: new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString(),
    },
    depth: 0,
    overrideAccess: true,
    req,
  })
  await payload.sendEmail({
    to: user.email,
    subject: INVITE_SUBJECT,
    html: inviteEmailHTML({ name: user.name, email: user.email, url: resetLink(token) }),
  })
}

/** What the Add a board member form may set: a name, an email and roles, and nothing else. */
export function readInvite(body: unknown) {
  const raw = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  const name = str(raw.name, 120)
  const email = str(raw.email, 200).toLowerCase()
  if (!name) return { error: 'Please enter their name.' } as const
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { error: 'Please enter a valid email address.' } as const
  const roles = Object.fromEntries(boardRoles.map((r) => [r.name, raw[r.name] === true])) as Record<
    RoleName,
    boolean
  >
  return { data: { name, email, ...roles } } as const
}

const adminOnly = (req: PayloadRequest) => {
  if (!hasRole(req.user, 'admin'))
    throw new APIError('Only admins can add board members.', 403, null, true)
}

/** Sends the link, and says whether it went: the account stands either way. */
const trySend = async (req: PayloadRequest, user: Pick<User, 'id' | 'name' | 'email'>) => {
  try {
    await sendInvite(req.payload, user, req)
    return true
  } catch (err) {
    req.payload.logger.error({ err, msg: 'Could not email a link to choose a password' })
    return false
  }
}

export const inviteEndpoints: Omit<Endpoint, 'root'>[] = [
  {
    // POST /api/users/invite: adds a board member and emails them the link.
    path: '/invite',
    method: 'post',
    handler: async (req) => {
      adminOnly(req)
      const invite = readInvite(await req.json?.().catch((): null => null))
      if (invite.error !== undefined) throw new APIError(invite.error, 400, null, true)
      const user = await req.payload.create({
        collection: 'users',
        // Payload needs a password to make the account: a random one nobody ever sees.
        data: { ...invite.data, password: randomBytes(32).toString('hex') },
        depth: 0,
        overrideAccess: false,
        req,
      })
      return Response.json({ id: user.id, emailed: await trySend(req, user) }, { status: 201 })
    },
  },
  {
    // POST /api/users/:id/invite: emails an existing member a new link.
    path: '/:id/invite',
    method: 'post',
    handler: async (req) => {
      adminOnly(req)
      const user = await req.payload.findByID({
        collection: 'users',
        id: Number(req.routeParams?.id),
        depth: 0,
        disableErrors: true,
        overrideAccess: false,
        req,
      })
      if (!user) throw new APIError('That board member no longer exists.', 404, null, true)
      return Response.json({ emailed: await trySend(req, user) })
    },
  },
]
