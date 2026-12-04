import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`step_handlers\` text;`)
  // Who handled each step now lives in one field: copy in the two that had columns of their
  // own (the next migration drops those columns).
  await db.run(sql`UPDATE \`rental_inquiries\` SET \`step_handlers\` = '{}';`)
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`step_handlers\` = json_set(\`step_handlers\`, '$.reply', \`handled_by_id\`) WHERE \`handled_by_id\` IS NOT NULL;`,
  )
  await db.run(
    sql`UPDATE \`rental_inquiries\` SET \`step_handlers\` = json_set(\`step_handlers\`, '$.lockbox', \`lock_box_code_sent_by_id\`) WHERE \`lock_box_code_sent_by_id\` IS NOT NULL;`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`rental_inquiries\` DROP COLUMN \`step_handlers\`;`)
}
