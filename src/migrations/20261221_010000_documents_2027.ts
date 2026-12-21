import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'
import path from 'path'

import { DEFAULT_CHECKLIST } from '../lib/renterChecklist'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const DOCUMENTS = [
  {
    was: 'MCH-Rental-Agreement-2026-12-17.pdf',
    wasAlt: 'Old rental agreement, from December 17, 2026',
    now: 'MCH-Rental-Agreement-2027.pdf',
    alt: 'Rental agreement 2027',
    label: 'Rental agreement (2027)',
  },
  {
    was: 'MCH-Renter-Checklist-2026.pdf',
    wasAlt: 'Old renter checklist, from 2026',
    now: 'MCH-Renter-Checklist-2027.pdf',
    alt: 'Renter checklist 2027',
    label: 'Renter checklist (2027)',
  },
]

// The online checklist as it was, so it's left alone if the board has changed it since.
const OLD_CHECKLIST = [
  'Remove all trash, particularly food garbage and bathroom trash from your event. Replacement bags are in the upstairs utility closet or on the kitchen counter. Please take your recyclables with you as well.',
  'Dry mop the main hall floor before and after your event, then vacuum the mop. The dry mop and vacuum cleaner are in the utility closet. Sweep and vacuum the front hall and cloakroom. If mud got tracked in, wet mop with the Bona mop in the utility closet.',
  'In cooler months, read the heating instructions by the thermostat in the main hall and follow them carefully. Please do not change the heat in the basement.',
  'Turn off the hot water heater (behind the door in the bathroom next to the kitchen). Make sure the oven and all stovetop burners are off, coffeemakers are unplugged, all coffee and grounds are emptied, and carafes are cleaned. Empty and clean any pots or dishes used, and empty the teakettle.',
  'Leave all the doors downstairs open, so the dehumidifier can do its work. Let us know below if anything seems wrong with the dehumidifier.',
  'Bathrooms: make sure the toilets are flushed, clean and not running. Empty the trash. Replacement bags are on the kitchen counter.',
  'Turn off all the lights. Double-check the bathroom, kitchen and furnace room lights. Close and check all doors and windows.',
  'Lock the front door by pulling up on the vertical rod above the push bar. Make sure the top and bottom locks have engaged.',
]

/**
 * Content only: the board's 2027 rental agreement and renter checklist, the online checklist to
 * match, and the hall checkers' section of the User's guide. The old PDFs are kept, because emails
 * already sent link to them.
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
    documents = documents.map((d) =>
      d.file === old.id ? { ...d, file: file.id, label: doc.label } : d,
    )
    await payload.update({ collection: 'media', id: old.id, data: { alt: doc.wasAlt }, req })
    replaced++
  }

  const items = (rentals.checklist ?? []).map((i) => i.text?.trim())
  const sameChecklist = JSON.stringify(items) === JSON.stringify(OLD_CHECKLIST)
  if (replaced || sameChecklist) {
    await payload.updateGlobal({
      slug: 'rentals',
      data: {
        documents,
        ...(sameChecklist ? { checklist: DEFAULT_CHECKLIST.map((text) => ({ text })) } : {}),
      },
      depth: 0,
      req,
    })
  }
  payload.logger.info(
    `Replaced ${replaced} of 2 documents; online checklist ${sameChecklist ? '' : 'not '}changed`,
  )

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => s.key === 'hall-checkers'),
    req,
  )
}

export async function down(): Promise<void> {}
