/**
 * The email a board member gets after clicking "Forgot password?" on the admin sign-in page.
 */

/** How long the link in the email works. */
export const RESET_LINK_HOURS = 1

/** How long a new board member's link to choose a password works (src/lib/memberInvite). */
export const INVITE_DAYS = 7

/**
 * The site's own address, set when the site is built. The link is never built from the address a
 * request claims to come from, so nobody can make the email point somewhere else.
 */
export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const resetLink = (token: string, base = siteUrl()) =>
  `${base.replace(/\/+$/, '')}/admin/reset/${encodeURIComponent(token)}`

export const escapeHTML = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const RESET_SUBJECT = 'Reset your Montague Common Hall password'

export function resetEmailHTML({ name, url }: { name?: string | null; url: string }) {
  const hello = name?.trim() ? `Hello ${escapeHTML(name.trim())},` : 'Hello,'
  const href = escapeHTML(url)
  return [
    `<p>${hello}</p>`,
    `<p>Someone asked to reset your password for the Montague Common Hall website. To choose a new one, open this link within the next hour:</p>`,
    `<p><a href="${href}">${href}</a></p>`,
    `<p>If you didn't ask for this, you can ignore this email. Your password stays the same.</p>`,
  ].join('\n')
}
