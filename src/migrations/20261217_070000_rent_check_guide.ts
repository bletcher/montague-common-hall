import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** Content only: the reminder to save shows only where it's needed, and the rent is checked. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) =>
      ['dashboard', 'rentals-overview', 'rentals-paperwork'].includes(s.key),
    ),
    req,
  )
}

export async function down(): Promise<void> {}
