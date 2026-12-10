// @vitest-environment node
import { createRequire } from 'node:module'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'

import { dumpDatabase } from '../../backup/database'
import { runBackup, type Env } from '../../backup/worker'
import { splitStatements } from '../../scripts/order-backup.mjs'

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite')

function database(sql: string) {
  const db = new DatabaseSync(':memory:')
  db.exec(sql)
  const prepare = (q: string) => ({ all: async () => ({ results: db.prepare(q).all() }) })
  const d1 = {
    prepare,
    batch: (all: ReturnType<typeof prepare>[]) => Promise.all(all.map((s) => s.all())),
  }
  return { db, d1: d1 as unknown as D1Database }
}

// The child table comes first, as in the real database, and the values are awkward ones.
const SITE = `
CREATE TABLE \`sessions\` (\`id\` text PRIMARY KEY, \`user_id\` integer NOT NULL, FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`));
CREATE TABLE \`users\` (\`id\` integer PRIMARY KEY, \`order\` numeric, \`name\` text, \`data\` text);
CREATE TABLE \`empty\` (\`id\` integer PRIMARY KEY);
CREATE UNIQUE INDEX \`name_idx\` ON \`users\` (\`name\`);
INSERT INTO users VALUES (1, 0.1, 'It''s; a
"name" — \`é\`', '{"a":"b\\n"}'), (2, NULL, '', NULL), (3, 12345678901, '007', '--');
INSERT INTO sessions VALUES ('a', 1);`

function bucket(files: Record<string, string> = {}) {
  const store = new Map(Object.entries(files).map(([k, v]) => [k, Buffer.from(v)]))
  const object = (key: string, body: Buffer) => ({
    key,
    etag: body.toString('hex'),
    size: body.length,
    httpMetadata: {},
    arrayBuffer: async () => new Uint8Array(body).buffer,
  })
  return {
    store,
    list: async ({ prefix = '' }) => ({
      truncated: false,
      objects: [...store].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => object(k, v)),
    }),
    get: async (key: string) => (store.has(key) ? object(key, store.get(key)!) : null),
    put: async (key: string, body: ArrayBuffer): Promise<void> => {
      store.set(key, Buffer.from(body))
    },
  }
}
const setUp = (d1: D1Database) => {
  const backups = bucket()
  const send = vi.fn(async () => {})
  const env = {
    DB: d1,
    MEDIA: bucket({ 'hall.jpg': 'hall', 'sized/480/x.webp': 'small' }),
    BACKUPS: backups,
    EMAIL: { send },
    ALERT_TO: 'alerts@example.org',
  } as unknown as Env
  return { env, backups, send }
}

describe('the nightly backup', () => {
  it('writes the database so that it loads as it is, with every value the same', async () => {
    const { db, d1 } = database(SITE)
    const { sql, tables, rows } = await dumpDatabase(d1)
    expect({ tables, rows }).toEqual({ tables: 3, rows: 4 })
    const restored = new DatabaseSync(':memory:')
    restored.exec('PRAGMA foreign_keys=ON')
    for (const statement of splitStatements(sql)) restored.exec(statement)
    for (const q of [
      'SELECT *, typeof("order") t FROM users ORDER BY id',
      'SELECT * FROM sessions',
      'SELECT type, name, sql FROM sqlite_master ORDER BY name',
    ])
      expect(restored.prepare(q).all()).toEqual(db.prepare(q).all())
  })

  it('saves the database and the uploads, and emails no one', async () => {
    const { env, backups, send } = setUp(database(SITE).d1)
    await runBackup(env, '2027-01-01', 0)
    expect([...backups.store.keys()]).toEqual(['db/db-2027-01-01.sql.gz', 'files/hall.jpg'])
    expect(gunzipSync(backups.store.get('db/db-2027-01-01.sql.gz')!).toString()).toContain("'007'")
    expect(send).not.toHaveBeenCalled()
  })

  it('emails if the database fails, and still backs up the uploads', async () => {
    const { env, backups, send } = setUp(database('').d1)
    await expect(runBackup(env, '2027-01-01', 0)).rejects.toThrow('no tables')
    expect([...backups.store.keys()]).toEqual(['files/hall.jpg'])
    expect(send).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'alerts@example.org' }))
  })
})
