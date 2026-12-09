import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const CHANGED = ['getting-started', 'board-members']

/** The User's guide: new board members are emailed a link to choose their own password. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => CHANGED.includes(s.key)),
    req,
  )
}

export async function down(): Promise<void> {}
