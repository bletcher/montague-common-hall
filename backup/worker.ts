/**
 * The nightly backup, started by Cloudflare (the Cron Trigger in wrangler.jsonc). It copies the
 * database to db/db-<date>.sql.gz in the private backups bucket, and new photos and PDFs to files/.
 * If either fails twice, it emails ALERT_TO. Restoring is in RUNBOOK.md. The logs have counts only.
 */
import { backUpFiles } from '../scripts/backup-files.mjs'
import { dumpDatabase } from './database'

export type Env = {
  DB: D1Database
  MEDIA: R2Bucket
  BACKUPS: R2Bucket
  EMAIL: SendEmail
  ALERT_TO: string
}

const through = (data: BodyInit, change: CompressionStream | DecompressionStream) =>
  new Response(new Response(data).body!.pipeThrough(change))

async function backUpDatabase(env: Env, date: string) {
  const { sql, tables, rows } = await dumpDatabase(env.DB)
  const key = `db/db-${date}.sql.gz`
  const zipped = await through(sql, new CompressionStream('gzip')).arrayBuffer()
  await env.BACKUPS.put(key, zipped, { httpMetadata: { contentType: 'application/gzip' } })

  const saved = await env.BACKUPS.get(key)
  const back =
    saved && (await through(await saved.arrayBuffer(), new DecompressionStream('gzip')).text())
  if (back !== sql) throw new Error('The saved database backup doesn’t match the database')
  return `Database: ${tables} tables, ${rows} rows`
}

/** A bucket as scripts/backup-files.mjs uses one. */
const bucket = (r2: R2Bucket) => ({
  async list(prefix = '') {
    const found = []
    let cursor: string | undefined
    do {
      const page = await r2.list({ prefix, cursor, include: ['httpMetadata'] })
      for (const o of page.objects)
        found.push({ key: o.key, etag: o.etag, size: o.size, type: o.httpMetadata?.contentType })
      cursor = page.truncated ? page.cursor : undefined
    } while (cursor)
    return found
  },
  async get(key: string) {
    const object = await r2.get(key)
    if (!object) throw new Error('A file disappeared during the backup')
    return Buffer.from(await object.arrayBuffer())
  },
  async put(key: string, body: Buffer, type?: string) {
    await r2.put(key, body, { httpMetadata: { contentType: type } })
  },
})

async function backUpUploads(env: Env, date: string) {
  const done = await backUpFiles(bucket(env.MEDIA), bucket(env.BACKUPS), date)
  return `Photos and PDFs: ${done.uploads} on the site, ${done.added} new, ${done.replaced} replaced`
}

export async function runBackup(env: Env, date: string, retryAfterMs = 10_000) {
  const problems: string[] = []
  // One failing doesn't stop the other.
  for (const [what, job] of [
    ['the database', backUpDatabase],
    ['photos and PDFs', backUpUploads],
  ] as const) {
    try {
      const summary = await job(env, date).catch(async (err) => {
        console.warn(`Trying ${what} again:`, err instanceof Error ? err.message : err)
        await new Promise((resolve) => setTimeout(resolve, retryAfterMs))
        return job(env, date)
      })
      console.log(summary)
    } catch (err) {
      problems.push(`${what}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  if (problems.length === 0) return

  await env.EMAIL.send({
    from: { email: 'website@mail.montaguecommonhall.org', name: 'Montague Common Hall website' },
    to: env.ALERT_TO,
    subject: `The website's nightly backup failed (${date})`,
    text: [
      'The website is still running, but last night’s backup didn’t finish. Please pass this on to the website maintainer.',
      '',
      ...problems.map((p) => `- ${p}`),
      '',
      'Earlier backups are safe. For the maintainer: ask Claude to look at the logs of the montague-common-hall-backup Worker, and see "Backups and restore" in RUNBOOK.md.',
    ].join('\n'),
  }).catch((err) => console.error('The alert email failed too:', err))
  // Marks the run as failed in Cloudflare.
  throw new Error(`Backup failed. ${problems.join('; ')}`)
}

const worker = {
  async scheduled(controller: ScheduledController, env: Env) {
    await runBackup(env, new Date(controller.scheduledTime).toISOString().slice(0, 10))
  },
}

export default worker
