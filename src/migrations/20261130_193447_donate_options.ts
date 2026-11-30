import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(
    sql`ALTER TABLE \`site_settings\` ADD \`one_time_heading\` text DEFAULT 'Make a one-time gift';`,
  )
  await db.run(
    sql`ALTER TABLE \`site_settings\` ADD \`one_time_text\` text DEFAULT 'Help bring our accessibility plans to life and support future improvements to the Hall.';`,
  )
  await db.run(
    sql`ALTER TABLE \`site_settings\` ADD \`one_time_note\` text DEFAULT 'Donors of $500 or more may request a personalized engraved brick.';`,
  )
  await db.run(
    sql`ALTER TABLE \`site_settings\` ADD \`one_time_button_label\` text DEFAULT 'Donate now';`,
  )
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`one_time_link\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`one_time_widget_id\` text;`)
  await db.run(
    sql`ALTER TABLE \`site_settings\` ADD \`monthly_heading\` text DEFAULT 'Become a sustaining member';`,
  )
  await db.run(
    sql`ALTER TABLE \`site_settings\` ADD \`monthly_text\` text DEFAULT 'Help cover the everyday costs of keeping the Hall open, welcoming, and affordable.';`,
  )
  await db.run(
    sql`ALTER TABLE \`site_settings\` ADD \`monthly_note\` text DEFAULT 'Members giving $10 or more per month receive four free rental hours a year after their first year.';`,
  )
  await db.run(
    sql`ALTER TABLE \`site_settings\` ADD \`monthly_button_label\` text DEFAULT 'Give monthly';`,
  )
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`monthly_link\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`monthly_widget_id\` text;`)
  // The old single "Donation link" becomes the one-time gift's link (the next migration drops it).
  await db.run(
    sql`UPDATE \`site_settings\` SET \`one_time_link\` = \`donate_url\` WHERE \`donate_url\` IS NOT NULL;`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`one_time_heading\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`one_time_text\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`one_time_note\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`one_time_button_label\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`one_time_link\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`one_time_widget_id\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`monthly_heading\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`monthly_text\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`monthly_note\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`monthly_button_label\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`monthly_link\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`monthly_widget_id\`;`)
}
