import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const CHANGED = [
  'rentals-overview',
  'rentals-form',
  'rentals-rent',
  'rental-emails',
  'pages',
  'site-settings',
  'maintainer-claude',
]

type Node = { type?: string; fields?: { url?: string }; children?: Node[] }

/** Points links to the form's old place at its new page. Returns how many it changed. */
function moveLinks(node: Node): number {
  let moved = 0
  for (const child of node.children ?? []) {
    if (child.fields?.url && /^(\/rent)?#request$/.test(child.fields.url)) {
      child.fields.url = '/request-a-date'
      moved++
    }
    moved += moveLinks(child)
  }
  return moved
}

/**
 * The rental request form moved from Rent the Hall to a page of its own. Adds that page's title and
 * introduction under Pages, moves the links to the form, and updates the User's guide.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const { docs } = await payload.find({
    collection: 'pages',
    depth: 0,
    pagination: false,
    req,
  })

  for (const page of docs) {
    const content = structuredClone(page.content)
    const moved = content?.root ? moveLinks(content.root as Node) : 0
    if (!moved) continue
    await payload.update({
      collection: 'pages',
      id: page.id,
      data: { content, _status: page._status },
      req,
    })
    payload.logger.info(`Moved ${moved} link(s) on ${page.slug}`)
  }

  if (!docs.some((p) => p.slug === 'request-a-date')) {
    await payload.create({
      collection: 'pages',
      data: {
        title: 'Request a date',
        slug: 'request-a-date',
        summary:
          'Tell us about your event, and a board member will reply by email, usually within a few days.',
        _status: 'published',
      },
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
