import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * "Last changed by" on the User's guide. Added in December 2026, but dated here so a fresh
 * database has the columns before the guide's first edition is saved (20261204_031100).
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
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
}

/** Not undone automatically; see 20261208_232631_folders_and_authors. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
