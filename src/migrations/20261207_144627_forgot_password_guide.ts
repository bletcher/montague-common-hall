import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** "Forgot password?" now sends an email with a link. No database change. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => ['getting-started', 'board-members'].includes(s.key)),
    req,
  )
}

/** The earlier wording is under Versions if needed. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
