import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

import { DEFAULT_CHECKLIST } from '../lib/renterChecklist'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** The guide sections that describe what changed. */
const CHANGED = [
  'roles',
  'dashboard',
  'rentals-overview',
  'rentals-before',
  'rentals-check',
  'rentals-after',
  'board-members',
]

/**
 * The hall checker and the online renter checklist:
 * - board members gain the Hall checker role and "Email me the day after each event";
 * - Board → Hall checker duty: a checker for each month;
 * - Inbox → Renter checklists, sent from the renter's private link;
 * - Rental rates & FAQ → Checklist, starting with the items of the 2026 paper checklist;
 * - a rental's "Condition of the hall" notes move into the hall check (step 6), in the workflow
 *   field, and the column goes (a plain column, so SQLite drops it without rebuilding the table).
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`renter_checklists_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	\`answer\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`renter_checklists\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`renter_checklists_items_order_idx\` ON \`renter_checklists_items\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`renter_checklists_items_parent_id_idx\` ON \`renter_checklists_items\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`renter_checklists\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`rental_id\` integer,
  	\`name\` text NOT NULL,
  	\`submitted_at\` text NOT NULL,
  	\`notes\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`rental_id\`) REFERENCES \`rental_inquiries\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`renter_checklists_rental_idx\` ON \`renter_checklists\` (\`rental_id\`);`)
  await db.run(sql`CREATE INDEX \`renter_checklists_updated_at_idx\` ON \`renter_checklists\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`renter_checklists_created_at_idx\` ON \`renter_checklists\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`rentals_checklist\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`rentals\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`rentals_checklist_order_idx\` ON \`rentals_checklist\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`rentals_checklist_parent_id_idx\` ON \`rentals_checklist\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`hall_checker_duty\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`january_id\` integer,
  	\`february_id\` integer,
  	\`march_id\` integer,
  	\`april_id\` integer,
  	\`may_id\` integer,
  	\`june_id\` integer,
  	\`july_id\` integer,
  	\`august_id\` integer,
  	\`september_id\` integer,
  	\`october_id\` integer,
  	\`november_id\` integer,
  	\`december_id\` integer,
  	\`updated_at\` text,
  	\`created_at\` text,
  	FOREIGN KEY (\`january_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`february_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`march_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`april_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`may_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`june_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`july_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`august_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`september_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`october_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`november_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`december_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_january_idx\` ON \`hall_checker_duty\` (\`january_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_february_idx\` ON \`hall_checker_duty\` (\`february_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_march_idx\` ON \`hall_checker_duty\` (\`march_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_april_idx\` ON \`hall_checker_duty\` (\`april_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_may_idx\` ON \`hall_checker_duty\` (\`may_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_june_idx\` ON \`hall_checker_duty\` (\`june_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_july_idx\` ON \`hall_checker_duty\` (\`july_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_august_idx\` ON \`hall_checker_duty\` (\`august_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_september_idx\` ON \`hall_checker_duty\` (\`september_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_october_idx\` ON \`hall_checker_duty\` (\`october_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_november_idx\` ON \`hall_checker_duty\` (\`november_id\`);`)
  await db.run(sql`CREATE INDEX \`hall_checker_duty_december_idx\` ON \`hall_checker_duty\` (\`december_id\`);`)
  await db.run(sql`ALTER TABLE \`users\` ADD \`role_checker\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`users\` ADD \`day_after_email\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`renter_checklists_id\` integer REFERENCES renter_checklists(id) ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_renter_checklists_id_idx\` ON \`payload_locked_documents_rels\` (\`renter_checklists_id\`);`)
  await db.run(sql`
    UPDATE \`rental_inquiries\`
    SET \`workflow\` = json_set(coalesce(\`workflow\`, '{}'), '$.hallCheck', json_object('notes', \`hall_condition\`))
    WHERE \`hall_condition\` IS NOT NULL AND trim(\`hall_condition\`) <> '';`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` DROP COLUMN \`hall_condition\`;`)

  // The starting checklist, if the rates exist yet (on a new database the seed comes later, and
  // the website uses the same items when the list is empty).
  for (const [i, text] of DEFAULT_CHECKLIST.entries()) {
    await db.run(sql`
      INSERT INTO \`rentals_checklist\` (\`_order\`, \`_parent_id\`, \`id\`, \`text\`)
      SELECT ${i + 1}, \`id\`, lower(hex(randomblob(12))), ${text} FROM \`rentals\` LIMIT 1;`)
  }

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => CHANGED.includes(s.key)).map((s) =>
      s.key === 'rentals-check' ? { ...s, after: 'rentals-before' } : s,
    ),
    req,
  )
}

/** Left empty: the new tables and columns are harmless, and rebuilding tables on D1 isn't. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
