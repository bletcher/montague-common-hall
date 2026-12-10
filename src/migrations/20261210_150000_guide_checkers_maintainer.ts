import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const CHANGED = ['roles', 'rentals-check', 'help']

/**
 * The User's guide: a Hall checkers category, and the Website maintainer tab for whoever takes over
 * looking after the website with VS Code and Claude.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter(
      (s) =>
        CHANGED.includes(s.key) || s.key === 'hall-checkers' || s.key.startsWith('maintainer-'),
    ).map((s) => (s.key === 'hall-checkers' ? { ...s, after: 'rentals-before' } : s)),
    req,
  )
}

export async function down(): Promise<void> {}
