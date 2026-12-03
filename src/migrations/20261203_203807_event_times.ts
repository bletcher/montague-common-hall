import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`event_start\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`event_end\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`booked_event_start\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`booked_event_end\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`rental_inquiries\` DROP COLUMN \`event_start\`;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` DROP COLUMN \`event_end\`;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` DROP COLUMN \`booked_event_start\`;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` DROP COLUMN \`booked_event_end\`;`)
}
