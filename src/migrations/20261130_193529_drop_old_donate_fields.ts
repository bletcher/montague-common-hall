import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`donate_url\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`givebutter_campaign_code\`;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`donate_url\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`givebutter_campaign_code\` text;`)
}
