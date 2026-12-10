import { orderBackup } from '../scripts/order-backup.mjs'

const name = (s: string) => `"${s.replaceAll('"', '""')}"`

/**
 * The whole database as SQL that D1 can load as it is: tables, then rows (parents before children),
 * then indexes. SQLite's quote() writes the values, so they come back exactly. The rows are read in
 * one batch, which D1 runs as a transaction, so a change made meanwhile can't be half in the backup.
 */
export async function dumpDatabase(db: D1Database) {
  // Not SQLite's and Cloudflare's own tables (sqlite_…, _cf_…).
  const ours = `name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' AND sql IS NOT NULL`
  const { results: schema } = await db
    .prepare(`SELECT type, name, sql FROM sqlite_master WHERE ${ours}`)
    .all<{ type: string; name: string; sql: string }>()
  const tables = schema.filter((s) => s.type === 'table').map((s) => s.name)
  if (tables.length === 0) throw new Error('The database has no tables')

  const { results: columns } = await db
    .prepare(
      `SELECT m.name AS tbl, c.name AS col FROM sqlite_master m, pragma_table_info(m.name) c
       WHERE m.type = 'table' AND m.${ours.replaceAll(' AND ', ' AND m.')} ORDER BY m.name, c.cid`,
    )
    .all<{ tbl: string; col: string }>()
  const columnsOf = (table: string) => columns.filter((c) => c.tbl === table).map((c) => c.col)

  const contents = await db.batch<Record<string, string>>(
    tables.map((table) =>
      db.prepare(
        `SELECT ${columnsOf(table)
          .map((col, i) => `quote(${name(col)}) AS c${i}`)
          .join(', ')} FROM ${name(table)}`,
      ),
    ),
  )

  let rows = 0
  const inserts = tables.flatMap((table, t) => {
    const cols = columnsOf(table)
    const into = `INSERT INTO ${name(table)} (${cols.map(name).join(',')}) VALUES(`
    rows += contents[t].results.length
    return contents[t].results.map(
      (row) => `${into}${cols.map((_, i) => row[`c${i}`]).join(',')});`,
    )
  })

  const statements = orderBackup(
    ['PRAGMA defer_foreign_keys=TRUE;', ...schema.map((s) => `${s.sql};`), ...inserts].join('\n'),
  )
  return { sql: statements.join('\n') + '\n', tables: tables.length, rows }
}
