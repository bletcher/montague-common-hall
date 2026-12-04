import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`user_guide_sections_audience\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` text NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`user_guide_sections\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`user_guide_sections_audience_order_idx\` ON \`user_guide_sections_audience\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`user_guide_sections_audience_parent_idx\` ON \`user_guide_sections_audience\` (\`parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`user_guide_sections\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`title\` text NOT NULL,
  	\`body\` text,
  	\`key\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`user_guide\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`user_guide_sections_order_idx\` ON \`user_guide_sections\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`user_guide_sections_parent_id_idx\` ON \`user_guide_sections\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`user_guide\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`CREATE TABLE \`_user_guide_v_version_sections_audience\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_user_guide_v_version_sections\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_user_guide_v_version_sections_audience_order_idx\` ON \`_user_guide_v_version_sections_audience\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_user_guide_v_version_sections_audience_parent_idx\` ON \`_user_guide_v_version_sections_audience\` (\`parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_user_guide_v_version_sections\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title\` text NOT NULL,
  	\`body\` text,
  	\`key\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_user_guide_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_user_guide_v_version_sections_order_idx\` ON \`_user_guide_v_version_sections\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_user_guide_v_version_sections_parent_id_idx\` ON \`_user_guide_v_version_sections\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_user_guide_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_user_guide_v_created_at_idx\` ON \`_user_guide_v\` (\`created_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_user_guide_v_updated_at_idx\` ON \`_user_guide_v\` (\`updated_at\`);`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`user_guide_sections_audience\`;`)
  await db.run(sql`DROP TABLE \`user_guide_sections\`;`)
  await db.run(sql`DROP TABLE \`user_guide\`;`)
  await db.run(sql`DROP TABLE \`_user_guide_v_version_sections_audience\`;`)
  await db.run(sql`DROP TABLE \`_user_guide_v_version_sections\`;`)
  await db.run(sql`DROP TABLE \`_user_guide_v\`;`)
}
