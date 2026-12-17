import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { MAINTAINER_SECTIONS } from '../lib/userGuide/maintainer'
import { updateGuideSections } from '../lib/userGuide/update'

const OLD = 'copies can stay in our backups after we remove something.'
const NEW = 'copies can stay in our backups for about a year after we remove something.'

/**
 * Content only: database backups are now deleted after a year. Says so on the Privacy page (only if
 * that sentence hasn't been reworded) and in the maintainer's guide.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const { docs } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: 'privacy' } },
    depth: 0,
    limit: 1,
    req,
  })
  const before = JSON.stringify(docs[0]?.content ?? null)
  if (before.includes(OLD)) {
    await payload.update({
      collection: 'pages',
      id: docs[0].id,
      data: { content: JSON.parse(before.replace(OLD, NEW)), _status: 'published' },
      req,
    })
  }

  await updateGuideSections(
    payload,
    MAINTAINER_SECTIONS.filter((s) => s.key === 'maintainer-routine'),
    req,
  )
}

export async function down(): Promise<void> {}
