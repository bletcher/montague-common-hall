import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'
import path from 'path'

const OLD_AGREEMENT = 'MCH-Rental-Agreement-2026.pdf'
const NEW_AGREEMENT = 'MCH-Rental-Agreement-2026-12.pdf'

const addDimensions = (text: string) =>
  /\bfeet\b/.test(text)
    ? text
    : text.replace(
        /\b(a large (?:main )?hall) with a small stage\b/i,
        '$1 (50 by 33 feet) with a small stage (10 by 14 feet)',
      )

/**
 * Content only: the rental agreement with the single year-round rate, and the size of the main hall
 * and the stage on the home and Rent the Hall pages. Each part is skipped if the board has already
 * changed what it would replace.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const rentals = await payload.findGlobal({ slug: 'rentals', depth: 0, req })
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
  if (old && documents.some((d) => d.file === old.id)) {
    const agreement = await payload.create({
      collection: 'media',
      data: { alt: 'Rental agreement 2026, with the $50 an hour rate', folder: old.folder },
      // Migrations are run from the project's folder.
      filePath: path.resolve('src/migrations/files', NEW_AGREEMENT),
      req,
    })
    await payload.updateGlobal({
      slug: 'rentals',
      data: {
        documents: documents.map((d) => (d.file === old.id ? { ...d, file: agreement.id } : d)),
      },
      depth: 0,
      req,
    })
    // Kept, because emails already sent link to it.
    await payload.update({
      collection: 'media',
      id: old.id,
      data: {
        alt: 'Old rental agreement, with the summer and winter rates used until December 2026',
      },
      req,
    })
    payload.logger.info('Replaced the rental agreement')
  }

  const home = await payload.findGlobal({ slug: 'home', depth: 0, req })
  const spaces = home.spaces ?? []
  if (spaces.some((s) => s.text && addDimensions(s.text) !== s.text)) {
    await payload.updateGlobal({
      slug: 'home',
      data: { spaces: spaces.map((s) => ({ ...s, text: s.text && addDimensions(s.text) })) },
      depth: 0,
      req,
    })
    payload.logger.info('Added the dimensions to the home page')
  }

  const rent = (
    await payload.find({
      collection: 'pages',
      where: { slug: { equals: 'rent' } },
      limit: 1,
      depth: 0,
      req,
    })
  ).docs[0]
  if (rent?.summary && addDimensions(rent.summary) !== rent.summary) {
    await payload.update({
      collection: 'pages',
      id: rent.id,
      data: { summary: addDimensions(rent.summary), _status: 'published' },
      req,
    })
    payload.logger.info('Added the dimensions to Rent the Hall')
  }
}

export async function down(): Promise<void> {}
