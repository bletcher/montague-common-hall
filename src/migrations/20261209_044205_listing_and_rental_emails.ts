import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

import { textToLexical } from '../lib/emailTemplates'
import { DEFAULT_REPLIES } from '../lib/rentalEmailDefaults'
import type { ReplyKey } from '../lib/rentalReplies'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const CHANGED = ['rentals-form', 'rentals-reply', 'rentals-hold', 'rental-emails']

/**
 * - Content → Rental emails: the wording of the emails schedulers send renters, editable by
 *   editors and schedulers, starting as the wording the website used until now;
 * - a rental's `listing`: a public event's note for the hall calendar and its tickets, from the
 *   Rent the Hall form (one JSON column: the rentals table is at D1's column limit).
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`rental_emails\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`available_subject\` text,
  	\`available_body\` text,
  	\`taken_subject\` text,
  	\`taken_body\` text,
  	\`paperwork_subject\` text,
  	\`paperwork_body\` text,
  	\`before_subject\` text,
  	\`before_body\` text,
  	\`thanks_subject\` text,
  	\`thanks_body\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`ALTER TABLE \`rental_inquiries\` ADD \`listing\` text;`)

  // The emails as the website wrote them until now, for the board to edit.
  const s = (k: ReplyKey) => DEFAULT_REPLIES[k].subject
  const b = (k: ReplyKey) => JSON.stringify(textToLexical(DEFAULT_REPLIES[k].body))
  const now = new Date().toISOString()
  await db.run(sql`INSERT INTO \`rental_emails\` (
    \`available_subject\`, \`available_body\`, \`taken_subject\`, \`taken_body\`,
    \`paperwork_subject\`, \`paperwork_body\`, \`before_subject\`, \`before_body\`,
    \`thanks_subject\`, \`thanks_body\`, \`updated_at\`, \`created_at\`
  ) SELECT ${s('available')}, ${b('available')}, ${s('taken')}, ${b('taken')},
    ${s('paperwork')}, ${b('paperwork')}, ${s('before')}, ${b('before')},
    ${s('thanks')}, ${b('thanks')}, ${now}, ${now}
  WHERE NOT EXISTS (SELECT 1 FROM \`rental_emails\`);`)

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((x) => CHANGED.includes(x.key)).map((x) =>
      x.key === 'rental-emails' ? { ...x, after: 'rentals-rent' } : x,
    ),
    req,
  )
}

/** Left empty: the new table and column are harmless, and rebuilding tables on D1 isn't. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
