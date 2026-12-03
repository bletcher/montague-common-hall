import { getCloudflareContext } from '@opennextjs/cloudflare'

/**
 * Sends notification email through Cloudflare Email Sending, using the `EMAIL` binding in
 * wrangler.jsonc (no API key). The sending domain mail.montaguecommonhall.org is onboarded in the
 * Cloudflare dashboard under Email Service → Email Sending. Where the binding isn't available
 * (local `next dev`), the message is logged instead. Submissions are always saved in the admin
 * panel first, so a failed email never loses a request.
 */
type Mail = { to: string | string[]; subject: string; text: string; replyTo?: string }

const FROM = { email: 'website@mail.montaguecommonhall.org', name: 'Montague Common Hall website' }

export async function sendMail({ to, subject, text, replyTo }: Mail): Promise<boolean> {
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
    await binding.send({ from: FROM, to, subject, text, ...(replyTo ? { replyTo } : {}) })
    return true
  } catch (err) {
    const code = err instanceof Error && 'code' in err ? err.code : undefined
    console.error('Email sending failed', code, err instanceof Error ? err.message : err)
    return false
  }
}
