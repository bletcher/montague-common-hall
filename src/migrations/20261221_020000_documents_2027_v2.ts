import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'
import path from 'path'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const DOCUMENTS = [
  {
    was: 'MCH-Rental-Agreement-2027.pdf',
    wasAlt: 'Old rental agreement 2027, asking for the rent by check',
    now: 'MCH-Rental-Agreement-2027-v2.pdf',
    alt: 'Rental agreement 2027, with rent paid online or by check',
  },
  {
    was: 'MCH-Renter-Checklist-2027.pdf',
    wasAlt: 'Old renter checklist 2027, without a name and date',
    now: 'MCH-Renter-Checklist-2027-v2.pdf',
    alt: 'Renter checklist 2027, with a name and date',
  },
]

const REFUNDS = {
  question: 'Can we get a refund if we cancel?',
  answer:
    'Yes, we refund the rental fee if you cancel at least one week before your event. To cancel, write to info@montaguecommonhall.org.',
}

/**
 * Content only: the 2027 agreement says how to pay as the emails do; the paper checklist has a
 * name and date, and the right place for the key; the FAQ gives the agreement's refund rule. The
 * PDFs they replace are kept, because emails may link to them.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const rentals = await payload.findGlobal({ slug: 'rentals', depth: 0, req })
  let documents = rentals.documents ?? []
  let replaced = 0

  for (const doc of DOCUMENTS) {
    const old = (
      await payload.find({
        collection: 'media',
        where: { filename: { equals: doc.was } },
        limit: 1,
        depth: 0,
        req,
      })
    ).docs[0]
    if (!old || !documents.some((d) => d.file === old.id)) continue
    const file = await payload.create({
      collection: 'media',
      data: { alt: doc.alt, folder: old.folder },
      // Migrations are run from the project's folder.
      filePath: path.resolve('src/migrations/files', doc.now),
      req,
    })
    documents = documents.map((d) => (d.file === old.id ? { ...d, file: file.id } : d))
    await payload.update({ collection: 'media', id: old.id, data: { alt: doc.wasAlt }, req })
    replaced++
  }

  // Unless the board has added one of its own, or this is a new, empty site (the seed adds it there).
  const faq = rentals.faq ?? []
  const addRefunds = faq.length > 0 && !faq.some((f) => /refund|cancel/i.test(f.question))
  if (replaced || addRefunds) {
    await payload.updateGlobal({
      slug: 'rentals',
      data: { documents, faq: addRefunds ? [...faq, REFUNDS] : faq },
      depth: 0,
      req,
    })
  }
  payload.logger.info(
    `Replaced ${replaced} of 2 documents; refund question ${addRefunds ? '' : 'not '}added`,
  )

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => s.key === 'rentals-paperwork'),
    req,
  )
}

export async function down(): Promise<void> {}
