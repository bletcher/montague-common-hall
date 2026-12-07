import { getCloudflareContext } from '@opennextjs/cloudflare'
import type { EmailAdapter } from 'payload'

/**
 * Sends notification email through Cloudflare Email Sending, using the `EMAIL` binding in
 * wrangler.jsonc (no API key). The sending domain mail.montaguecommonhall.org is onboarded in the
 * Cloudflare dashboard under Email Service → Email Sending. Where the binding isn't available
 * (local `next dev`), the message is logged instead. Submissions are always saved in the admin
 * panel first, so a failed email never loses a request.
 */
type Mail = { to: string | string[]; subject: string; text: string; html?: string; replyTo?: string }

const FROM = { email: 'website@mail.montaguecommonhall.org', name: 'Montague Common Hall website' }

export async function sendMail({ to, subject, text, html, replyTo }: Mail): Promise<boolean> {
  let binding: SendEmail | undefined
  try {
    binding = (await getCloudflareContext({ async: true })).env.EMAIL
  } catch {
    binding = undefined
  }

  if (!binding) {
    console.log(`[email not configured] to=${to} subject=${subject}\n${text}`)
    return false
  }

  try {
    await binding.send({
      from: FROM,
      to,
      subject,
      text,
      ...(html ? { html } : {}),
      ...(replyTo ? { replyTo } : {}),
    })
    return true
  } catch (err) {
    const code = err instanceof Error && 'code' in err ? err.code : undefined
    console.error('Email sending failed', code, err instanceof Error ? err.message : err)
    return false
  }
}

const decode = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')

/** Plain text for an HTML email: links become their address, paragraphs become blank lines. */
export function htmlToText(html: string): string {
  return decode(
    html
      .replace(/<a\s[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gis, (_, href: string, label: string) =>
        label.trim() === href ? href : `${label.trim()} (${href})`,
      )
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>\s*/gi, '\n\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

type Address = string | { address: string; name?: string }
const addresses = (to: unknown): string[] =>
  (Array.isArray(to) ? to : to ? [to] : []).map((a: Address) =>
    typeof a === 'string' ? a : a.address,
  )

/**
 * Lets Payload send its own emails (such as "Forgot password?") the same way as the rest of the
 * site. Payload's messages are HTML; a plain-text copy is added for mail apps that want one.
 */
export const payloadEmailAdapter: EmailAdapter = () => ({
  name: 'cloudflare-email-sending',
  defaultFromAddress: FROM.email,
  defaultFromName: FROM.name,
  sendEmail: async (message) => {
    const html = typeof message.html === 'string' ? message.html : undefined
    const text = typeof message.text === 'string' ? message.text : htmlToText(html ?? '')
    const sent = await sendMail({
      to: addresses(message.to),
      subject: message.subject ?? '',
      text,
      html,
    })
    // On the live site, say so rather than claim an email went out. (Locally it is logged instead.)
    if (!sent && process.env.NODE_ENV === 'production')
      throw new Error('The email could not be sent.')
  },
})
