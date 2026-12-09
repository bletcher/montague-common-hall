import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * The event's title, asked for first on the Rent the Hall form. SQLite can't add a NOT NULL
 * column without a default, so it starts empty; the next migration gives existing rentals one.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`event_title\` text NOT NULL DEFAULT '';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`rental_inquiries\` DROP COLUMN \`event_title\`;`)
}
