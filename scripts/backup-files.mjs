// Copies uploaded photos and PDFs to the private backups bucket, under files/. Used by the
// nightly backup (backup/worker.ts) and the Back up now workflow. Nothing is ever removed from the backup: a file deleted on the site
// stays, and when a file is replaced, the earlier one moves to files-replaced/<date>/.
//
//   node scripts/backup-files.mjs             copy new and changed uploads to the backup
//   node scripts/backup-files.mjs --restore   put back files missing from the site (see RUNBOOK.md)
//
// Needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. Prints counts only: the repo's logs are public.
import { pathToFileURL } from 'node:url'

const FILES = 'files/'
/** Smaller copies the site makes itself (src/app/photos). It makes them again when needed. */
const MADE_BY_SITE = 'sized/'

/** One R2 bucket, through Cloudflare's API (Wrangler can't list what's in a bucket). */
export function r2Bucket(name, { account, token }) {
  const base = `https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets/${name}/objects`
  const call = async (url, init = {}) => {
    const res = await fetch(url, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
    })
    if (!res.ok) throw new Error(`Cloudflare answered ${res.status} for the bucket ${name}`)
    return res
  }
  const address = (key) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}`
  return {
    async list(prefix = '') {
      const found = []
      let cursor
      do {
        const query = new URLSearchParams({ per_page: '1000' })
        if (prefix) query.set('prefix', prefix)
        if (cursor) query.set('cursor', cursor)
        const page = await (await call(`${base}?${query}`)).json()
        found.push(
          ...page.result.map((o) => ({
            key: o.key,
            etag: o.etag,
            size: Number(o.size),
            type: o.http_metadata?.contentType,
          })),
        )
        cursor = page.result_info?.cursor
      } while (cursor)
      return found
    },
    get: async (key) => Buffer.from(await (await call(address(key))).arrayBuffer()),
    put: async (key, body, type = 'application/octet-stream') => {
      await call(address(key), { method: 'PUT', headers: { 'Content-Type': type }, body })
    },
  }
}

export async function backUpFiles(site, backup, date) {
  const uploads = (await site.list()).filter((o) => !o.key.startsWith(MADE_BY_SITE))
  const kept = new Map((await backup.list(FILES)).map((o) => [o.key, o]))
  const counts = { uploads: uploads.length, added: 0, replaced: 0 }
  for (const file of uploads) {
    const key = FILES + file.key
    const old = kept.get(key)
    if (old && old.etag === file.etag && old.size === file.size) continue
    const body = await site.get(file.key)
    if (old) {
      // A file uploaded in parts has a different etag from its copy, so compare the files themselves.
      const before = await backup.get(key)
      if (before.equals(body)) continue
      await backup.put(`files-replaced/${date}/${file.key}`, before, old.type)
      counts.replaced++
    } else counts.added++
    await backup.put(key, body, file.type)
  }

  const now = new Map((await backup.list(FILES)).map((o) => [o.key, o.size]))
  const missing = uploads.filter((o) => now.get(FILES + o.key) !== o.size).length
  if (missing) throw new Error(`${missing} of ${uploads.length} files are not in the backup`)
  return counts
}

/** Only fills gaps: a file that is on the site now is never overwritten. */
export async function restoreFiles(site, backup) {
  const present = new Set((await site.list()).map((o) => o.key))
  const missing = (await backup.list(FILES)).filter((o) => !present.has(o.key.slice(FILES.length)))
  for (const file of missing)
    await site.put(file.key.slice(FILES.length), await backup.get(file.key), file.type)
  return { restored: missing.length }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env
  if (!account || !token) throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN')
  const site = r2Bucket('montague-common-hall-media', { account, token })
  const backup = r2Bucket('montague-common-hall-backups', { account, token })
  if (process.argv.includes('--restore')) {
    const { restored } = await restoreFiles(site, backup)
    console.log(`Put back ${restored} files`)
  } else {
    const { uploads, added, replaced } = await backUpFiles(
      site,
      backup,
      new Date().toISOString().slice(0, 10),
    )
    console.log(`Photos and PDFs: ${uploads} on the site, ${added} new, ${replaced} replaced`)
  }
}
