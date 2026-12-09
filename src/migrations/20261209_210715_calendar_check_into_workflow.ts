import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

import { eventTypes } from '../lib/options'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const CHANGED = ['dashboard', 'rentals-overview', 'rentals-form', 'rentals-hold']

/**
 * - Existing rentals get an event title: a public one the title its calendar entry had (the
 *   group and the kind of event), a private one the kind of event and who it's for (only the
 *   board sees a private event's title). Schedulers can change them.
 * - The calendar check moves into the workflow JSON field, and its column goes, to keep the
 *   rentals table at 50 columns with the new title (tests/int/rentalColumns.int.spec.ts). A
 *   plain column with no index or key, so SQLite drops it without rebuilding the table.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  const label = sql.raw(
    `CASE event_type ${eventTypes
      .map((t) => `WHEN '${t.value}' THEN '${t.label.replaceAll("'", "''")}'`)
      .join(' ')} ELSE 'Event' END`,
  )
  await db.run(sql`
    UPDATE rental_inquiries SET event_title = CASE
      WHEN is_public = 1 AND trim(coalesce(organization, '')) <> ''
        THEN trim(organization) || ': ' || ${label}
      WHEN is_public = 1 THEN ${label}
      ELSE ${label} || ' (' || coalesce(nullif(trim(organization), ''), trim(name)) || ')'
    END
    WHERE trim(event_title) = ''`)

  await db.run(sql`
    UPDATE rental_inquiries
    SET workflow = json_set(
      CASE WHEN json_valid(workflow) AND json_type(workflow) = 'object' THEN workflow ELSE '{}' END,
      '$.calendarCheck',
      calendar_check
    )
    WHERE calendar_check IS NOT NULL AND calendar_check <> ''`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` DROP COLUMN \`calendar_check\`;`)

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => CHANGED.includes(s.key)),
    req,
  )
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`calendar_check\` text;`)
}
