import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/**
 * "Check shredded" and "Check destroyed" were the same thing, so the Deposit menu keeps only
 * "Check destroyed". Any rental marked shredded moves across.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`deposit_outcome\` = 'destroyed' WHERE \`deposit_outcome\` = 'shredded';`,
  )
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => s.key === 'rentals-after'),
    req,
  )
}

/** Nothing to undo: "destroyed" is still a valid choice either way. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
