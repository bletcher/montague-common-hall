import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** Content only: the User's guide explains the Schedulers group reminder on the to-do list. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => s.key === 'roles' || s.key === 'board-members'),
    req,
  )
}

export async function down(): Promise<void> {}
