import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'
import type { Payload, PayloadRequest } from 'payload'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/**
 * Two requests from the scheduler meeting:
 * - Photos & files get folders: Images (sorted into The hall, Events, Repairs and improvements,
 *   Maps and graphics) and Files (Rental documents, Posters and notices).
 * - Pages, news posts and the User's guide record who saved each version ("Last changed by").
 *
 * The tables and columns are added by 20261006_215950_folders_and_authors_schema and
 * 20261204_031050_user_guide_edited_by, dated earlier so a fresh database gets them before older
 * migrations save pages, photos and the guide. This one sorts the photos and files into folders
 * and updates the guide.
 */

/** Where each existing photo or file goes, by file name. Anything not listed stays at the top. */
const FOLDERS: { name: string; folders: { name: string; files: string[] }[] }[] = [
  {
    name: 'Images',
    folders: [
      {
        name: 'The hall',
        files: [
          '2026_04_20_iphone_9786.jpg',
          'photo_4.jpg',
          '2026_04_20_iphone_9785.jpg',
          '2016_10_20_iphone_9517_small.jpg',
          '2026_06_07_iphone_0069-1.jpg',
          'page_page_63_small.jpg',
        ],
      },
      {
        name: 'Events',
        files: [
          'calendar_19508_small.jpg',
          '2026_10_05_iphone_0896.jpg',
          '2026_06_07_iphone_0069.jpg',
          '2006_11_11_D80_0185_small.jpg',
          '2013_09_28_D80_1215_small.jpg',
          'Screen_Shot_2018-01-05_at_3.12.12_PM.png',
          '2023_05_06_iphone_4460.jpg',
        ],
      },
      {
        name: 'Repairs and improvements',
        files: [
          'before-after-floor_large.jpg',
          'IMG_2113_small_large.jpg',
          'before-after-windows_small.jpg',
          'access_improvements-1.png',
        ],
      },
      { name: 'Maps and graphics', files: ['mch-parking-map.png', 'thermometer.jpg'] },
    ],
  },
  {
    name: 'Files',
    folders: [
      {
        name: 'Rental documents',
        files: [
          'MCH-Rental-Agreement-2026.pdf',
          'MCH-Renter-Checklist-2026.pdf',
          'hall_heating_2026.pdf',
          'hall_cooling_2026.pdf',
        ],
      },
      { name: 'Posters and notices', files: ['ramp_update_poster.pdf'] },
    ],
  },
]

/** A folder for photos and files, made if it isn't there yet. */
async function folder(payload: Payload, req: PayloadRequest, name: string, parent?: number) {
  const found = await payload.find({
    collection: 'payload-folders',
    where: {
      and: [
        { name: { equals: name } },
        parent ? { folder: { equals: parent } } : { folder: { exists: false } },
      ],
    },
    limit: 1,
    depth: 0,
    req,
  })
  if (found.docs[0]) return found.docs[0].id as number
  const made = await payload.create({
    collection: 'payload-folders',
    data: { name, folder: parent, folderType: ['media'] },
    depth: 0,
    req,
  })
  return made.id as number
}

async function sortPhotosAndFiles(payload: Payload, req: PayloadRequest) {
  for (const top of FOLDERS) {
    const topId = await folder(payload, req, top.name)
    for (const sub of top.folders) {
      const subId = await folder(payload, req, sub.name, topId)
      await payload.update({
        collection: 'media',
        where: { filename: { in: sub.files } },
        data: { folder: subId },
        depth: 0,
        req,
      })
    }
  }
}

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await sortPhotosAndFiles(payload, req)
  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => ['media', 'pages', 'help'].includes(s.key)),
    req,
  )
}

/**
 * Not undone automatically: Payload's generated "down" rebuilds the pages, news, media and guide
 * tables, and on D1 dropping a table deletes the rows that point at it. Remove the folders and the
 * new columns by hand if ever needed.
 */
export async function down(_args: MigrateDownArgs): Promise<void> {}
