import { describe, expect, it } from 'vitest'

import { orderBackup } from '../../scripts/order-backup.mjs'

// The shape of a real export: a child table first, and SQLite's own table before its ANALYZE.
const backup = `PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE \`users_sessions\` (\`_parent_id\` integer, FOREIGN KEY (\`_parent_id\`) REFERENCES \`users\`(\`id\`));
INSERT INTO "users_sessions" ("_parent_id") VALUES(1);
CREATE TABLE IF NOT EXISTS "users" (\`id\` integer PRIMARY KEY, \`name\` text);
INSERT INTO "users" ("id","name") VALUES(1,'It''s; a
name');
INSERT INTO "sqlite_stat1" ("tbl") VALUES('users');
ANALYZE sqlite_schema;
CREATE INDEX \`name_idx\` ON \`users\` (\`name\`);
`

describe('restoring a backup', () => {
  it('puts tables first, then parents’ rows before children’s, and keeps every statement', () => {
    expect(orderBackup(backup).map((s: string) => s.slice(0, 29))).toEqual([
      'PRAGMA defer_foreign_keys=TRU',
      'CREATE TABLE IF NOT EXISTS "u',
      'CREATE TABLE `users_sessions`',
      'INSERT INTO "users" ("id","na',
      'INSERT INTO "users_sessions" ',
      'ANALYZE sqlite_schema;',
      'CREATE INDEX `name_idx` ON `u',
      'INSERT INTO "sqlite_stat1" ("',
    ])
    expect(orderBackup(backup)[3]).toContain("'It''s; a\nname'")
  })

  it('refuses a file that is cut off', () => {
    expect(() => orderBackup(backup.slice(0, -5))).toThrow('cut off')
  })
})
