import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/**
 * The guide sections that describe the rental form's times, the calendar entry, the menu order
 * (Home page first under Content) and links between pages.
 */
const CHANGED = ['rentals-form', 'rentals-hold', 'getting-started', 'pages']

/**
 * The rental form now asks for the event's times plus setup and cleanup (half an hour each by
 * default), and asks "Will alcohol be served?" with No chosen. Internal links in page text now
 * work. No change to the database.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => CHANGED.includes(s.key)),
    req,
  )
}

/** The earlier wording described the old times; restore a version under Versions if needed. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
