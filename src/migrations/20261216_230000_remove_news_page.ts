import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const CHANGED = [
  'getting-started',
  'roles',
  'dashboard',
  'pages',
  'home-page',
  'media',
  'maintainer-start',
  'maintainer-trouble',
]

/**
 * The News page gave way to Get Involved in the menu. Removes its entry under Pages (a title and one
 * line) and its section of the User's guide. The posts stay, at their own addresses.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await payload.delete({ collection: 'pages', where: { slug: { equals: 'news' } }, req })

  const guide = await payload.findGlobal({ slug: 'user-guide', depth: 0, req })
  const sections = guide.sections ?? []
  if (sections.some((s) => s.key === 'news')) {
    await payload.updateGlobal({
      slug: 'user-guide',
      data: { sections: sections.filter((s) => s.key !== 'news') },
      depth: 0,
      req,
    })
  }
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => CHANGED.includes(s.key)),
    req,
  )
}

export async function down(): Promise<void> {}
