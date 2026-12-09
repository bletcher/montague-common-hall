import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'
import type { Payload, PayloadRequest } from 'payload'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/**
 * Two requests from the scheduler meeting:
 * - Photos & files get folders: Images (sorted into The hall, Events, Repairs and improvements,
 *   Maps and graphics) and Files (Rental documents, Posters and notices).
 * - Pages, news posts and the User's guide record who saved each version ("Last changed by").
 *
 * Only new tables and columns; nothing is rebuilt.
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

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`payload_folders_folder_type\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_folders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`payload_folders_folder_type_order_idx\` ON \`payload_folders_folder_type\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_folders_folder_type_parent_idx\` ON \`payload_folders_folder_type\` (\`parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`payload_folders\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`folder_id\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`folder_id\`) REFERENCES \`payload_folders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`payload_folders_name_idx\` ON \`payload_folders\` (\`name\`);`)
  await db.run(
    sql`CREATE INDEX \`payload_folders_folder_idx\` ON \`payload_folders\` (\`folder_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_folders_updated_at_idx\` ON \`payload_folders\` (\`updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_folders_created_at_idx\` ON \`payload_folders\` (\`created_at\`);`,
  )
  await db.run(
    sql`ALTER TABLE \`pages\` ADD \`edited_by_id\` integer REFERENCES users(id) ON DELETE set null;`,
  )
  await db.run(sql`CREATE INDEX \`pages_edited_by_idx\` ON \`pages\` (\`edited_by_id\`);`)
  await db.run(
    sql`ALTER TABLE \`_pages_v\` ADD \`version_edited_by_id\` integer REFERENCES users(id) ON DELETE set null;`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_version_version_edited_by_idx\` ON \`_pages_v\` (\`version_edited_by_id\`);`,
  )
  await db.run(
    sql`ALTER TABLE \`news\` ADD \`edited_by_id\` integer REFERENCES users(id) ON DELETE set null;`,
  )
  await db.run(sql`CREATE INDEX \`news_edited_by_idx\` ON \`news\` (\`edited_by_id\`);`)
  await db.run(
    sql`ALTER TABLE \`_news_v\` ADD \`version_edited_by_id\` integer REFERENCES users(id) ON DELETE set null;`,
  )
  await db.run(
    sql`CREATE INDEX \`_news_v_version_version_edited_by_idx\` ON \`_news_v\` (\`version_edited_by_id\`);`,
  )
  await db.run(
    sql`ALTER TABLE \`media\` ADD \`folder_id\` integer REFERENCES payload_folders(id) ON DELETE set null;`,
  )
  await db.run(sql`CREATE INDEX \`media_folder_idx\` ON \`media\` (\`folder_id\`);`)
  await db.run(
    sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`payload_folders_id\` integer REFERENCES payload_folders(id) ON DELETE cascade;`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_payload_folders_id_idx\` ON \`payload_locked_documents_rels\` (\`payload_folders_id\`);`,
  )
  await db.run(
    sql`ALTER TABLE \`user_guide\` ADD \`edited_by_id\` integer REFERENCES users(id) ON DELETE set null;`,
  )
  await db.run(sql`CREATE INDEX \`user_guide_edited_by_idx\` ON \`user_guide\` (\`edited_by_id\`);`)
  await db.run(
    sql`ALTER TABLE \`_user_guide_v\` ADD \`version_edited_by_id\` integer REFERENCES users(id) ON DELETE set null;`,
  )
  await db.run(
    sql`CREATE INDEX \`_user_guide_v_version_version_edited_by_idx\` ON \`_user_guide_v\` (\`version_edited_by_id\`);`,
  )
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
