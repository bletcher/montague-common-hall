// Makes a database export restorable: those from the Back up now workflow, and nightly ones up to
// December 10, 2026. (Later nightly ones are already in order.) `wrangler d1 export` writes tables in the order they were
// created, so a table can come before the one it points at (users_sessions before users), and D1
// refuses the file with "no such table: main.users". This writes the same statements in a working
// order: every table, then the rows (parents before children), then indexes. See RUNBOOK.md.
//
//   node scripts/order-backup.mjs db-2026-12-10.sql restore.sql
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** Splits SQL at semicolons that aren't inside quotes. Exports contain no comments or triggers. */
export function splitStatements(sql) {
  const statements = []
  let start = 0
  let quote = null
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i]
    if (quote) {
      // A doubled quote ('') closes and reopens, which comes out right.
      if (c === quote) quote = null
    } else if (c === "'" || c === '"' || c === '`') quote = c
    else if (c === ';') {
      statements.push(sql.slice(start, i + 1).trim())
      start = i + 1
    }
  }
  if (quote || sql.slice(start).trim()) throw new Error('The backup file is cut off.')
  return statements
}

const NAME = '[`"]?(\\w+)[`"]?'
const TABLE = new RegExp(`^CREATE TABLE (?:IF NOT EXISTS )?${NAME}`, 'i')
const INSERT = new RegExp(`^INSERT INTO ${NAME}`, 'i')

export function orderBackup(sql) {
  const pragmas = []
  const tables = new Map()
  const rows = new Map()
  const rest = []
  for (const statement of splitStatements(sql)) {
    const table = statement.match(TABLE)?.[1]
    const into = statement.match(INSERT)?.[1]
    if (table) tables.set(table, statement)
    else if (into) rows.set(into, [...(rows.get(into) ?? []), statement])
    else if (/^PRAGMA/i.test(statement)) pragmas.push(statement)
    else rest.push(statement)
  }

  const ordered = []
  const seen = new Set()
  const visit = (table) => {
    if (seen.has(table) || !tables.has(table)) return
    seen.add(table)
    for (const [, parent] of tables.get(table).matchAll(new RegExp(`REFERENCES ${NAME}`, 'gi')))
      visit(parent)
    ordered.push(table)
  }
  for (const table of tables.keys()) visit(table)
  // SQLite's own tables (sqlite_stat1, its notes on the indexes) exist only after the ANALYZE in `rest`.
  const others = [...rows.keys()].filter((table) => !tables.has(table))

  return [
    ...pragmas,
    ...ordered.map((table) => tables.get(table)),
    ...ordered.flatMap((table) => rows.get(table) ?? []),
    ...rest,
    ...others.flatMap((table) => rows.get(table)),
  ]
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [from, to] = process.argv.slice(2)
  if (!from || !to) {
    console.error('Usage: node scripts/order-backup.mjs <backup.sql> <restore.sql>')
    process.exit(1)
  }
  const statements = orderBackup(readFileSync(from, 'utf8'))
  writeFileSync(to, statements.join('\n') + '\n')
  console.log(`Wrote ${statements.length} statements to ${to}`)
}
