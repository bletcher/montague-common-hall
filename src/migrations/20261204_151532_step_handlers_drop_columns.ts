import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** The guide sections that describe who handles each step. */
const CHANGED = ['rentals-overview', 'rentals-before']

/**
 * Retires the handled_by_id and lock_box_code_sent_by_id columns, now copied into
 * step_handlers. Payload no longer writes them (which keeps a rental's save under D1's limit of
 * 100 values a query), but they stay in the table, emptied:
 *   - rebuilding the table would drop it, and on D1 that deletes every rental's spaces
 *     (rental_inquiries_spaces cascades, and D1 ignores PRAGMA foreign_keys=OFF);
 *   - SQLite can't DROP COLUMN a column with a foreign key.
 * Emptying them means a board member who handled a rental can still be deleted.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`handled_by_id\` = NULL, \`lock_box_code_sent_by_id\` = NULL;`,
  )
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => CHANGED.includes(s.key)),
    req,
  )
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`handled_by_id\` = json_extract(\`step_handlers\`, '$.reply'), \`lock_box_code_sent_by_id\` = json_extract(\`step_handlers\`, '$.lockbox');`,
  )
}
