import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * The table for the renter's checklist under Rental rates & FAQ. Added in December 2026 (with
 * 20261209_032143_hall_checks_and_checklist), but dated here so a fresh database has it before
 * 20261006_220000_system_pages, which reads the rates through Payload, and so every table they
 * have.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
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
}

/** Left empty, like the migration it belongs to. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
