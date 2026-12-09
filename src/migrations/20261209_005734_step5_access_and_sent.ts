import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** The guide sections that describe what changed. */
const CHANGED = [
  'dashboard',
  'rentals-overview',
  'rentals-reply',
  'rentals-paperwork',
  'rentals-before',
  'rentals-after',
]

/**
 * - Rentals gain `workflow` (JSON: lock box or key in step 5, and which emails were noted as
 *   sent) and `insurance_rider_received` (step 4, when alcohol is served).
 * - `alternate_date` goes: the form stopped asking for one, and no rental has one. A plain
 *   column, so SQLite drops it in place, without rebuilding the table.
 * - The two cloakroom rows leave the Other charges table on the Rent the Hall page.
 * - The guide describes the changes.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`workflow\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`insurance_rider_received\` integer;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` DROP COLUMN \`alternate_date\`;`)
  await db.run(sql`DELETE FROM \`rentals_extras\` WHERE \`item\` LIKE 'Cloakroom%';`)
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => CHANGED.includes(s.key)),
    req,
  )
}

/** Left empty: the new columns are harmless, and the old data isn't worth putting back. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
