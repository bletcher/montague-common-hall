import { MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const GUIDE_CHANGED = [
  'roles',
  'dashboard',
  'rentals-overview',
  'hall-checkers',
  'rentals-check',
  'rentals-after',
]

type Node = { type?: string; text?: string; children?: Node[] }

/** The capital plan's build year, 1835 in the board's draft, is 1834. */
function fixYear(node: Node): number {
  let fixed = 0
  if (typeof node.text === 'string') {
    const text = node.text.replace('built in 1835', 'built in 1834')
    const year = text === '1835' ? '1834' : text
    if (year !== node.text) {
      node.text = year
      fixed++
    }
  }
  for (const child of node.children ?? []) fixed += fixYear(child)
  return fixed
}

/**
 * The end of a rental becomes step 6, Checklist and key, then step 7, Check the hall and settle
 * the deposit; the hall checker's "OK to return the deposit" goes. Content and data only:
 * - rentals whose renter sent the checklist online, but whose Checklist returned box was unticked
 *   by a save from a page opened before it came, are ticked again;
 * - the capital plan page gives the build year as 1834, like the About page;
 * - the User's guide follows the new steps.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`UPDATE \`rental_inquiries\` SET \`checklist_returned\` = 1
    WHERE (\`checklist_returned\` IS NULL OR \`checklist_returned\` = 0)
      AND \`id\` IN (SELECT \`rental_id\` FROM \`renter_checklists\`);`)

  const plan = (
    await payload.find({
      collection: 'pages',
      where: { slug: { equals: 'capital-plan' } },
      limit: 1,
      depth: 0,
      req,
    })
  ).docs[0]
  const content = plan?.content as { root?: Node } | null | undefined
  const fixed = content?.root ? fixYear(content.root) : 0
  if (plan && fixed) {
    await payload.update({
      collection: 'pages',
      id: plan.id,
      data: { content: content as never, _status: 'published' },
      req,
    })
  }
  payload.logger.info(`Capital plan: build year fixed in ${fixed} places`)

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => GUIDE_CHANGED.includes(s.key)),
    req,
  )
}

export async function down(): Promise<void> {}
