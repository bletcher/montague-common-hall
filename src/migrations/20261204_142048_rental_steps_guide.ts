import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** The guide sections that describe a rental record, rewritten for its numbered steps. */
const CHANGED = [
  'rentals-overview',
  'rentals-reply',
  'rentals-hold',
  'rentals-paperwork',
  'rentals-before',
  'rentals-after',
  'rentals-rent',
]

/** The rental record now shows numbered steps (layout only: no change to the database). */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => CHANGED.includes(s.key)),
    req,
  )
}

/** The earlier wording described the old tabs; restore a version under Versions if needed. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
