import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

import { MONTHS } from '../lib/checkerDuty'
import { textToLexical } from '../lib/emailTemplates'
import { preferFolderView } from '../lib/folderView'
import { DEFAULT_RECEIVED } from '../lib/rentalEmailDefaults'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const CHANGED = [
  'roles',
  'rentals-overview',
  'rentals-check',
  'board-members',
  'rental-emails',
  'media',
]

/**
 * - Hall checker duty: any board member, and more than one a month. Each month's choice moves
 *   from its column into hall_checker_duty_rels. The old month columns stay, unused: dropping
 *   them means rebuilding the table, and on D1 (where foreign keys can't be turned off) dropping
 *   the old table would cascade-delete the rows just copied.
 * - The Hall checker role goes (being on the duty list is what makes a checker), and so does
 *   the guide's "Hall checkers" audience: sections for it are for everyone now.
 * - Content → Rental emails → Request received: the email the website sends by itself when the
 *   Rent the Hall form arrives, starting as the wording it used until now.
 * - Photos & files opens in its folders for board members who haven't chosen the list (new
 *   sign-ins get the same from the Users afterLogin hook).
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`hall_checker_duty_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`hall_checker_duty\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_rels_order_idx\` ON \`hall_checker_duty_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_rels_parent_idx\` ON \`hall_checker_duty_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_rels_path_idx\` ON \`hall_checker_duty_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_rels_users_id_idx\` ON \`hall_checker_duty_rels\` (\`users_id\`);`)
  for (const m of MONTHS) {
    await db.run(
      sql.raw(
        `INSERT INTO hall_checker_duty_rels ("order", parent_id, path, users_id) SELECT 1, id, '${m}', ${m}_id FROM hall_checker_duty WHERE ${m}_id IS NOT NULL AND ${m}_id IN (SELECT id FROM users);`,
      ),
    )
  }

  await db.run(sql`ALTER TABLE \`users\` DROP COLUMN \`role_checker\`;`)

  // Guide sections that were for hall checkers only are for everyone now.
  await db.run(sql`UPDATE \`user_guide_sections_audience\` SET \`value\` = 'everyone'
    WHERE \`value\` = 'checker' AND \`parent_id\` NOT IN (
      SELECT \`parent_id\` FROM \`user_guide_sections_audience\` WHERE \`value\` = 'everyone'
    );`)
  await db.run(sql`DELETE FROM \`user_guide_sections_audience\` WHERE \`value\` = 'checker';`)

  await db.run(sql`ALTER TABLE \`rental_emails\` ADD \`received_subject\` text;`)
  await db.run(sql`ALTER TABLE \`rental_emails\` ADD \`received_body\` text;`)
  await db.run(sql`UPDATE \`rental_emails\` SET
    \`received_subject\` = ${DEFAULT_RECEIVED.subject},
    \`received_body\` = ${JSON.stringify(textToLexical(DEFAULT_RECEIVED.body))}
    WHERE \`received_body\` IS NULL;`)

  // Board members' IDs straight from the table: reading users through Payload here would break
  // on a fresh database once later migrations add user columns.
  const users = (await db.all(sql`SELECT \`id\` FROM \`users\`;`)) as { id: number }[]
  for (const u of users) await preferFolderView(payload, u.id, req)

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((x) => CHANGED.includes(x.key)),
    req,
  )
}

/** Left empty: the new table and columns are harmless, and rebuilding tables on D1 isn't. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
