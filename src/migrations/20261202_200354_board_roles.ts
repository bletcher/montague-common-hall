import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`users\` ADD \`role_admin\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`users\` ADD \`role_editor\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`users\` ADD \`role_scheduler\` integer DEFAULT false;`)
  // Everyone keeps editing (the new column defaults to ticked); admins stay admins.
  await db.run(sql`UPDATE \`users\` SET \`role_admin\` = true WHERE \`role\` = 'admin';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`users\` DROP COLUMN \`role_admin\`;`)
  await db.run(sql`ALTER TABLE \`users\` DROP COLUMN \`role_editor\`;`)
  await db.run(sql`ALTER TABLE \`users\` DROP COLUMN \`role_scheduler\`;`)
}
