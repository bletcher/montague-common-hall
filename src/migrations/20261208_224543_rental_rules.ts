import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/**
 * Site settings → Rentals gains the attendance limit (120) and the alcohol policy, both changeable
 * by schedulers. The guide describes them, the full-day hours (8 am to 11 pm, quiet after 10 pm),
 * the half-hour minimum cleanup and the required phone number.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`max_attendance\` numeric DEFAULT 120;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`alcohol_policy\` text DEFAULT 'Alcohol is allowed only by special arrangement, and only wine and beer at private events. If we approve alcohol for your event, you must get liability insurance (usually a one-day rider on a homeowner’s policy) naming the Friends of the Montague Common Hall as additional insured, and send us a copy. Alcohol can never be sold or made on the premises.';`)
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) =>
      ['roles', 'rentals-form', 'rentals-reply', 'site-settings'].includes(s.key),
    ),
    req,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`max_attendance\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`alcohol_policy\`;`)
}
