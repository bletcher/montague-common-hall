import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { lexicalToText, textToLexical } from '../lib/emailTemplates'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const LINE = 'How to use the PA system (a short video): {PA video link}'

/**
 * Adds the PA system video to the Before your event email, after the heating or cooling
 * instructions, keeping any other wording the board has changed. Updates the User's guide.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const emails = await payload.findGlobal({ slug: 'rental-emails', depth: 0, req })
  const body = emails.before?.body
  // An empty email uses the standard wording, which has the line already.
  if (body?.root && !/\{\s*pa video link\s*\}/i.test(lexicalToText(body))) {
    const children = [...body.root.children]
    const text = (node: unknown) => lexicalToText({ root: { children: [node] } })
    const has = (pattern: RegExp) => children.findIndex((n) => pattern.test(text(n)))
    const heating = has(/\{heating or cooling\}/i)
    const checklist = has(/\{checklist link\}/i)
    const at = heating >= 0 ? heating + 1 : checklist
    if (at >= 0) {
      children.splice(at, 0, ...(textToLexical(LINE).root.children as typeof children))
      await payload.updateGlobal({
        slug: 'rental-emails',
        data: {
          before: { ...emails.before, body: { ...body, root: { ...body.root, children } } },
        },
        depth: 0,
        req,
      })
      payload.logger.info('Added the PA system video to Before your event')
    }
  }

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => ['rentals-before', 'rentals-rent'].includes(s.key)),
    req,
  )
}

export async function down(): Promise<void> {}
