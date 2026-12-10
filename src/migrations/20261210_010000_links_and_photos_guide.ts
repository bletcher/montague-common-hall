import { MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'

import { repairLinks } from '../lib/siteLinks'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** Page text, and the saved versions the editor opens. */
const TEXT = [
  ['pages', 'content'],
  ['news', 'content'],
  ['_pages_v', 'version_content'],
  ['_news_v', 'version_content'],
] as const

/**
 * Repairs links in page text before the site moves to montaguecommonhall.org: links to the test
 * address, and the fundraiser post's "Donate now", which had no address. Only those links change.
 * Also updates the User's guide: large photos are now made smaller for visitors.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  for (const [table, column] of TEXT) {
    const t = sql.identifier(table)
    const c = sql.identifier(column)
    const rows = await db.all<{ id: number; text: string }>(
      sql`SELECT id, ${c} AS text FROM ${t} WHERE ${c} LIKE '%workers.dev%' OR ${c} LIKE '%"url":"https://"%'`,
    )
    let links = 0
    for (const row of rows) {
      const content = JSON.parse(row.text)
      const changed = content?.root ? repairLinks(content.root) : 0
      if (!changed) continue
      links += changed
      await db.run(sql`UPDATE ${t} SET ${c} = ${JSON.stringify(content)} WHERE id = ${row.id}`)
    }
    payload.logger.info(`Repaired ${links} links in ${table}`)
  }
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => s.title === 'Photos and files'),
    req,
  )
}

export async function down(): Promise<void> {}
