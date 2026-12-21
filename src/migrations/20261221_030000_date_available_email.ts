import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { lexicalToText, textToLexical } from '../lib/emailTemplates'
import { DEFAULT_REPLIES } from '../lib/rentalEmailDefaults'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** Part of the wording being replaced, so an email the board has rewritten is left alone. */
const OLD_PART = 'To book it, we need three things:'

/** Content only: the board's new Date available email, in three steps, and the User's guide. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const emails = await payload.findGlobal({ slug: 'rental-emails', depth: 0, req })
  const isOld = lexicalToText(emails.available?.body).includes(OLD_PART)
  if (isOld) {
    await payload.updateGlobal({
      slug: 'rental-emails',
      data: {
        available: { ...emails.available, body: textToLexical(DEFAULT_REPLIES.available.body) },
      } as never,
      depth: 0,
      req,
    })
  }
  payload.logger.info(`Date available email ${isOld ? '' : 'not '}changed`)

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => ['rentals-reply', 'rentals-paperwork'].includes(s.key)),
    req,
  )
}

export async function down(): Promise<void> {}
