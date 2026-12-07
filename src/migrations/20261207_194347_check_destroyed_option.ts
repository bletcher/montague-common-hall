import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** The Deposit menu in step 6 gains "Check destroyed". No database change. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => s.key === 'rentals-after'),
    req,
  )
}

/** The earlier wording is under Versions if needed. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
