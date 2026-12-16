import { MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'
import path from 'path'

import { lexicalToText, textToLexical } from '../lib/emailTemplates'
import { DEFAULT_RECEIVED, DEFAULT_REPLIES } from '../lib/rentalEmailDefaults'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const PAYMENT_PAGE = 'https://www.zeffy.com/en-US/ticketing/hall-rental-11'
const OLD_AGREEMENT = 'MCH-Rental-Agreement-2026-12.pdf'
const NEW_AGREEMENT = 'MCH-Rental-Agreement-2026-12-17.pdf'

const GUIDE_CHANGED = [
  'roles',
  'dashboard',
  'rentals-overview',
  'rentals-reply',
  'rentals-paperwork',
  'rental-emails',
  'site-settings',
  'maintainer-accounts',
]

/** The answers as they were, so one the board has changed since is left alone. */
const ANSWERS: { question: string; was: string; now: string }[] = [
  {
    question: 'Who cleans up?',
    was: 'We have no paid custodian, so renters are responsible for completing the renter’s checklist (see below), packing out all garbage and recycling, and return the checklist and key to the mailbox at 17 Main Street, Montague Center, just inside the front gate.',
    now: 'Renters do, as we have no paid custodian. Before you leave, complete the renter’s checklist (we’ll email you a link to fill it in online, and there’s a copy below), pack out all garbage and recycling, and return the key as our email explains. We shred your $100 security deposit check once we’re satisfied the Hall was left in good order.',
  },
  {
    question: 'How does the security deposit work?',
    was: 'Include a separate $100 check. We shred it once we’re satisfied the Hall was left in good order, or mail it back if you include a stamped, self-addressed envelope. If the Hall is a mess when you arrive, tell us right away with photos.',
    now: 'The deposit is a separate $100 check, even if you pay the rent online. Put it in the mailbox at 17 Main Street, Montague Center, just inside the front gate, along with your signed rental agreement. We shred the check once we’re satisfied the Hall was left in good order, or mail it back if you include a stamped, self-addressed envelope. If the Hall is a mess when you arrive, tell us right away with photos.',
  },
  {
    question: 'How do we pay?',
    was: 'Once we confirm your date, mail the signed rental agreement with two separate checks — one for the rent and one for the deposit — to Friends of the Montague Common Hall, PO Box 223, Montague, MA 01351.',
    now: 'Please wait for our email saying your date is available. It gives the exact rent and a link to pay it online. If you’d rather pay the rent by check, you can. The $100 security deposit is always a separate check. Make checks out to Friends of the Montague Common Hall, and put them in the mailbox at 17 Main Street, Montague Center, just inside the front gate, with your signed rental agreement. If you can’t get there, mail them to PO Box 223, Montague, MA 01351. The date is yours once the agreement, the rent and the deposit have all arrived.',
  },
]

// The emails as they were. Their wording before this change, shortened to the part that changed.
const OLD_EMAIL_PARTS = {
  available: 'Mail it with two checks, one for the rent and one for the deposit, made out to {payee}, to:',
  paperwork: "Please mail what's missing, with checks made out to {payee}, to:",
  received: 'The date is yours once the signed agreement and checks arrive.',
}

/**
 * Rent can be paid online, on the Hall's Zeffy page, or by check; the deposit stays a separate
 * check. Adds the payment link to Site settings, and changes the emails to renters, three answers
 * on the Rent the Hall page, the rental agreement and the User's guide to match.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`rent_payment_url\` text;`)
  await db.run(sql`UPDATE \`site_settings\` SET \`rent_payment_url\` = ${PAYMENT_PAGE};`)

  const emails = await payload.findGlobal({ slug: 'rental-emails', depth: 0, req })
  const now = {
    available: DEFAULT_REPLIES.available.body,
    paperwork: DEFAULT_REPLIES.paperwork.body,
    received: DEFAULT_RECEIVED.body,
  }
  const changed = (['available', 'paperwork', 'received'] as const).filter((key) =>
    lexicalToText(emails[key]?.body).includes(OLD_EMAIL_PARTS[key]),
  )
  if (changed.length) {
    await payload.updateGlobal({
      slug: 'rental-emails',
      data: Object.fromEntries(
        changed.map((key) => [key, { ...emails[key], body: textToLexical(now[key]) }]),
      ) as never,
      depth: 0,
      req,
    })
  }
  payload.logger.info(`Changed ${changed.length} of 3 emails`)

  const rentals = await payload.findGlobal({ slug: 'rentals', depth: 0, req })
  const answer = (f: { question: string; answer: string }) =>
    ANSWERS.find((a) => a.question === f.question.trim() && a.was === f.answer.trim())?.now
  const answers = (rentals.faq ?? []).filter(answer).length

  const old = (
    await payload.find({
      collection: 'media',
      where: { filename: { equals: OLD_AGREEMENT } },
      limit: 1,
      depth: 0,
      req,
    })
  ).docs[0]
  const documents = rentals.documents ?? []
  const agreement =
    old && documents.some((d) => d.file === old.id)
      ? await payload.create({
          collection: 'media',
          data: { alt: 'Rental agreement, with rent paid online or by check', folder: old.folder },
          // Migrations are run from the project's folder.
          filePath: path.resolve('src/migrations/files', NEW_AGREEMENT),
          req,
        })
      : null

  if (answers || agreement) {
    await payload.updateGlobal({
      slug: 'rentals',
      data: {
        faq: rentals.faq?.map((f) => ({ ...f, answer: answer(f) ?? f.answer })),
        documents: documents.map((d) =>
          agreement && d.file === old.id ? { ...d, file: agreement.id } : d,
        ),
      },
      depth: 0,
      req,
    })
  }
  if (agreement) {
    // Kept, because emails already sent link to it.
    await payload.update({
      collection: 'media',
      id: old.id,
      data: { alt: 'Old rental agreement, from December 2026, with rent paid only by check' },
      req,
    })
  }
  payload.logger.info(`Changed ${answers} of 3 answers; agreement ${agreement ? '' : 'not '}replaced`)

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => GUIDE_CHANGED.includes(s.key)),
    req,
  )
}

export async function down(): Promise<void> {}
