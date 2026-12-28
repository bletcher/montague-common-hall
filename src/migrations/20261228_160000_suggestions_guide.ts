import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** Content only: the User's guide explains Board → Suggestions, and the dashboard's new box. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => s.key === 'dashboard' || s.key === 'suggestions').map((s) =>
      s.key === 'suggestions' ? { ...s, after: 'dashboard' } : s,
    ),
    req,
  )
}

export async function down(): Promise<void> {}
