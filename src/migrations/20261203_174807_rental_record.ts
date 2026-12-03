import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(
    sql`ALTER TABLE \`rental_inquiries\` ADD \`handled_by_id\` integer REFERENCES users(id);`,
  )
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`on_calendar\` integer;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`booked_date\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`booked_start\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`booked_end\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`rent_due\` numeric;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`deposit_due\` numeric;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`price_breakdown\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`price_by_hand\` integer;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`agreed_rent\` numeric;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`price_reason\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`agreement_received\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`rent_received\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`rent_check_number\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`rent_amount_received\` numeric;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`deposit_received\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`deposit_check_number\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`lock_box_code_sent\` text;`)
  await db.run(
    sql`ALTER TABLE \`rental_inquiries\` ADD \`lock_box_code_sent_by_id\` integer REFERENCES users(id);`,
  )
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`key_returned\` integer;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`checklist_returned\` integer;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`hall_condition\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`deposit_outcome\` text;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`deposit_kept\` numeric;`)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`deposit_note\` text;`)
  await db.run(
    sql`CREATE INDEX \`rental_inquiries_handled_by_idx\` ON \`rental_inquiries\` (\`handled_by_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`rental_inquiries_lock_box_code_sent_by_idx\` ON \`rental_inquiries\` (\`lock_box_code_sent_by_id\`);`,
  )

  // Old stages → new ones. "closed" used to mean declined; now it means a finished rental.
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`status\` = 'declined' WHERE \`status\` = 'closed';`,
  )
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`status\` = 'replied' WHERE \`status\` = 'in-progress';`,
  )
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`status\` = 'confirmed' WHERE \`status\` = 'booked';`,
  )
  // Dates from the website form were saved at midnight UTC, which the admin shows as the day
  // before in US Eastern time. Move them to noon UTC, as the admin's own date picker saves them.
  for (const column of ['preferred_date', 'alternate_date']) {
    await db.run(
      sql.raw(
        `UPDATE \`rental_inquiries\` SET \`${column}\` = substr(\`${column}\`, 1, 10) || 'T12:00:00.000Z' WHERE \`${column}\` LIKE '%T00:00:00.000Z';`,
      ),
    )
  }
  // The booking starts as what was requested. The rent fills in the next time a record is saved.
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`booked_date\` = \`preferred_date\`, \`booked_start\` = \`start_time\`, \`booked_end\` = \`end_time\` WHERE \`booked_date\` IS NULL;`,
  )
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Columns are dropped one by one rather than by rebuilding the table: on D1, dropping the table
  // would also delete each request's spaces.
  await db.run(sql`DROP INDEX IF EXISTS \`rental_inquiries_handled_by_idx\`;`)
  await db.run(sql`DROP INDEX IF EXISTS \`rental_inquiries_lock_box_code_sent_by_idx\`;`)
  for (const column of [
    'handled_by_id',
    'lock_box_code_sent_by_id',
    'on_calendar',
    'booked_date',
    'booked_start',
    'booked_end',
    'rent_due',
    'deposit_due',
    'price_breakdown',
    'price_by_hand',
    'agreed_rent',
    'price_reason',
    'agreement_received',
    'rent_received',
    'rent_check_number',
    'rent_amount_received',
    'deposit_received',
    'deposit_check_number',
    'lock_box_code_sent',
    'key_returned',
    'checklist_returned',
    'hall_condition',
    'deposit_outcome',
    'deposit_kept',
    'deposit_note',
  ]) {
    await db.run(sql.raw(`ALTER TABLE \`rental_inquiries\` DROP COLUMN \`${column}\`;`))
  }
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`status\` = 'booked' WHERE \`status\` IN ('confirmed', 'after', 'closed');`,
  )
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`status\` = 'in-progress' WHERE \`status\` IN ('replied', 'held');`,
  )
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`status\` = 'closed' WHERE \`status\` = 'declined';`,
  )
}
