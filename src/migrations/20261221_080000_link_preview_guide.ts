import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** Content only: the User's guide says the home page photo is also the link preview photo. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => s.key === 'home-page'),
    req,
  )
}

export async function down(): Promise<void> {}
