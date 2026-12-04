import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** Loads the first edition of the User's guide. From here on the board edits it in the admin. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(payload, GUIDE_SECTIONS, req)
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  await payload.updateGlobal({
    slug: 'user-guide',
    data: { sections: [] },
    overrideAccess: true,
    req,
  })
}
