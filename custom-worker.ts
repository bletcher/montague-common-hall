/**
 * The Worker Cloudflare runs: the site as OpenNext builds it (.open-next/worker.js), plus the
 * morning job, run by the Cron Trigger in wrangler.jsonc. See
 * https://opennext.js.org/cloudflare/howtos/custom-worker
 *
 * The job itself is in src/lib/dailyJob.ts, behind POST /api/daily. It's called here with a key
 * made from the day and the site's secret (src/lib/signedLinks.ts makes the same one to check
 * it), so no one else can run it.
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- the file may not exist yet
// @ts-ignore `.open-next/worker.js` is generated at build time
import { default as handler } from './.open-next/worker.js'

type Env = CloudflareEnv & { PAYLOAD_SECRET?: string }

/** Today in the hall's time zone, as YYYY-MM-DD. */
const hallToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })

async function dailyJobKey(day: string, secret: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`daily-job:${day}`))
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export default {
  fetch: handler.fetch,

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    if (!env.PAYLOAD_SECRET) {
      console.error('Daily job: PAYLOAD_SECRET is not set')
      return
    }
    const request = new Request('https://montague-common-hall.internal/api/daily', {
      method: 'POST',
      headers: { 'x-daily-key': await dailyJobKey(hallToday(), env.PAYLOAD_SECRET) },
    })
    const response: Response = await handler.fetch(request, env, ctx)
    console.log(`Daily job: ${response.status} ${await response.text()}`)
  },
}
