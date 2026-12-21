import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'

import { lexicalToText, textToLexical } from '../lib/emailTemplates'
import { DEFAULT_REPLIES } from '../lib/rentalEmailDefaults'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const THANK_YOU = `## Completing your reservation

If you haven’t already done so, please submit your signed rental agreement and security deposit check.

We’ll confirm your reservation once we’ve received all three items.

We look forward to welcoming you to the Montague Common Hall!`

/** Part of the Paperwork reminder being replaced, so a reminder the board has rewritten is left alone. */
const OLD_PAPERWORK = 'Please put the agreement and any checks, made out to {payee}, in the mailbox'

/** The answers as they were, so one the board has changed since is left alone. */
const ANSWERS: { question: string; was: string; now: string }[] = [
  {
    question: 'How do we pay?',
    was: 'Please wait for our email saying your date is available. It gives the exact rent and a link to pay it online. If you’d rather pay the rent by check, you can. The $100 security deposit is always a separate check. Make checks out to Friends of the Montague Common Hall, and put them in the mailbox at 17 Main Street, Montague Center, just inside the front gate, with your signed rental agreement. If you can’t get there, mail them to PO Box 223, Montague, MA 01351. The date is yours once the agreement, the rent and the deposit have all arrived.',
    now: 'Please wait for our email saying your date is available. It gives the exact rent and a link to pay it online. If you’d rather pay the rent by check, you can. The $100 security deposit is always a separate check. Make checks out to Friends of the Montague Common Hall, and put them in the mailbox at 17 Main Street, Montague Center, just inside the front gate, or mail them to PO Box 223, Montague, MA 01351. You can return the signed rental agreement with your checks, or by replying to our email with a photo or PDF of it. Your reservation is confirmed once the agreement, the rent and the deposit have all arrived.',
  },
  {
    question: 'How does the security deposit work?',
    was: 'The deposit is a separate $100 check, even if you pay the rent online. Put it in the mailbox at 17 Main Street, Montague Center, just inside the front gate, along with your signed rental agreement. We shred the check once we’re satisfied the Hall was left in good order, or mail it back if you include a stamped, self-addressed envelope. If the Hall is a mess when you arrive, tell us right away with photos.',
    now: 'The deposit is a separate $100 check, even if you pay the rent online. Put it in the mailbox at 17 Main Street, Montague Center, just inside the front gate, or mail it to PO Box 223, Montague, MA 01351. We hold it without cashing it, and shred it once we’re satisfied the Hall was left in good order, or mail it back if you include a stamped, self-addressed envelope. If the Hall is a mess when you arrive, tell us right away with photos.',
  },
]

/**
 * Content only: the page Zeffy sends renters to after paying, the Paperwork reminder and two
 * answers on Rent the Hall (the agreement can now come back by email), and the User's guide.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const { totalDocs } = await payload.count({
    collection: 'pages',
    where: { slug: { equals: 'rental-thank-you' } },
    req,
  })
  if (!totalDocs) {
    const editorConfig = await editorConfigFactory.default({ config: payload.config })
    await payload.create({
      collection: 'pages',
      data: {
        title: 'Thank you for your rental payment!',
        slug: 'rental-thank-you',
        summary: 'A payment receipt has been sent to your email address.',
        content: convertMarkdownToLexical({ editorConfig, markdown: THANK_YOU }) as never,
        _status: 'published',
      },
      req,
    })
  }

  const emails = await payload.findGlobal({ slug: 'rental-emails', depth: 0, req })
  const oldReminder = lexicalToText(emails.paperwork?.body).includes(OLD_PAPERWORK)
  if (oldReminder) {
    await payload.updateGlobal({
      slug: 'rental-emails',
      data: {
        paperwork: { ...emails.paperwork, body: textToLexical(DEFAULT_REPLIES.paperwork.body) },
      } as never,
      depth: 0,
      req,
    })
  }

  // On a new, empty site there are no answers yet (the seed adds the new ones).
  const rentals = await payload.findGlobal({ slug: 'rentals', depth: 0, req })
  const answer = (f: { question: string; answer: string }) =>
    ANSWERS.find((a) => a.question === f.question.trim() && a.was === f.answer.trim())?.now
  const answers = (rentals.faq ?? []).filter(answer).length
  if (answers) {
    await payload.updateGlobal({
      slug: 'rentals',
      data: { faq: rentals.faq?.map((f) => ({ ...f, answer: answer(f) ?? f.answer })) },
      depth: 0,
      req,
    })
  }
  payload.logger.info(
    `Thank-you page ${totalDocs ? 'already there' : 'added'}; Paperwork reminder ${oldReminder ? '' : 'not '}changed; ${answers} of 2 answers changed`,
  )

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => ['rentals-paperwork', 'pages'].includes(s.key)),
    req,
  )
}

export async function down(): Promise<void> {}
