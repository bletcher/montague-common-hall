import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const CHANGED = ['maintainer-routine', 'maintainer-rules', 'maintainer-handover']

/** The User's guide: Cloudflare starts the nightly backup, so it's checked there, not on GitHub. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => CHANGED.includes(s.key)),
    req,
  )
}

export async function down(): Promise<void> {}
