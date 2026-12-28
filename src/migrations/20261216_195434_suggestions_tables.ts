import { MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * Board → Suggestions: the suggestions, their discussion, and a link from a to-do back to its
 * suggestion. Written on Dec 28, 2026, but placed here on purpose.
 *
 * Whenever a migration changes a page or a file through Payload, Payload clears that document's
 * edit lock, and that query names a column in payload_locked_documents_rels, and a table, for
 * every collection the website has now. On a new, empty database (the CI check builds one) the
 * migrations from 20261216_195435 on do that, so the suggestions tables must exist before them.
 * The schema snapshot stays with 20261228_155345_suggestions, which does nothing else.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`suggestions\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title\` text NOT NULL,
  	\`where\` text,
  	\`details\` text,
  	\`status\` text DEFAULT 'open' NOT NULL,
  	\`suggested_by_id\` integer,
  	\`task_id\` integer,
  	\`comment_count\` numeric DEFAULT 0,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`suggested_by_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`task_id\`) REFERENCES \`tasks\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`suggestions_suggested_by_idx\` ON \`suggestions\` (\`suggested_by_id\`);`)
  await db.run(sql`CREATE INDEX \`suggestions_task_idx\` ON \`suggestions\` (\`task_id\`);`)
  await db.run(sql`CREATE INDEX \`suggestions_updated_at_idx\` ON \`suggestions\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`suggestions_created_at_idx\` ON \`suggestions\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`suggestion_comments\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`suggestion_id\` integer,
  	\`author_id\` integer,
  	\`text\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`suggestion_id\`) REFERENCES \`suggestions\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`author_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`suggestion_comments_suggestion_idx\` ON \`suggestion_comments\` (\`suggestion_id\`);`)
  await db.run(sql`CREATE INDEX \`suggestion_comments_author_idx\` ON \`suggestion_comments\` (\`author_id\`);`)
  await db.run(sql`CREATE INDEX \`suggestion_comments_updated_at_idx\` ON \`suggestion_comments\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`suggestion_comments_created_at_idx\` ON \`suggestion_comments\` (\`created_at\`);`)
  await db.run(sql`ALTER TABLE \`tasks\` ADD \`suggestion_id\` integer REFERENCES suggestions(id) ON DELETE set null;`)
  await db.run(sql`CREATE INDEX \`tasks_suggestion_idx\` ON \`tasks\` (\`suggestion_id\`);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`suggestions_id\` integer REFERENCES suggestions(id) ON DELETE cascade;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`suggestion_comments_id\` integer REFERENCES suggestion_comments(id) ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_suggestions_id_idx\` ON \`payload_locked_documents_rels\` (\`suggestions_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_suggestion_comments_id_idx\` ON \`payload_locked_documents_rels\` (\`suggestion_comments_id\`);`)
}

// Rebuilding tables can delete rows on D1 (CLAUDE.md), so there's no automatic undo.
export async function down(): Promise<void> {}
