import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'

import { backUpFiles, restoreFiles } from '../../scripts/backup-files.mjs'

function bucket(files: Record<string, string>) {
  const store = new Map(Object.entries(files).map(([k, v]) => [k, Buffer.from(v)]))
  const puts: string[] = []
  return {
    store,
    puts,
    list: async (prefix = '') =>
      [...store]
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, body]) => ({
          key,
          etag: createHash('md5').update(body).digest('hex'),
          size: body.length,
          type: 'image/jpeg',
        })),
    get: async (key: string) => store.get(key)!,
    put: async (key: string, body: Buffer) => {
      puts.push(key)
      store.set(key, body)
    },
  }
}
const text = (b: ReturnType<typeof bucket>) =>
  Object.fromEntries([...b.store].map(([k, v]) => [k, v.toString()]))

describe('backing up photos and PDFs', () => {
  it('copies uploads once, and not the site’s own smaller copies', async () => {
    const site = bucket({ 'hall.jpg': 'hall', 'plan (1).pdf': 'plan', 'sized/480/x.webp': 'small' })
    const backup = bucket({ 'db/db.sql.gz': 'db' })
    expect(await backUpFiles(site, backup, '2027-01-01')).toMatchObject({ uploads: 2, added: 2 })
    expect(text(backup)).toEqual({
      'db/db.sql.gz': 'db',
      'files/hall.jpg': 'hall',
      'files/plan (1).pdf': 'plan',
    })
    expect(await backUpFiles(site, backup, '2027-01-02')).toMatchObject({ added: 0, replaced: 0 })
    expect(backup.puts).toHaveLength(2)
  })

  it('keeps deleted files, and the earlier copy of a replaced one', async () => {
    const site = bucket({ 'hall.jpg': 'new!' })
    const backup = bucket({ 'files/hall.jpg': 'old!', 'files/gone.jpg': 'gone' })
    expect(await backUpFiles(site, backup, '2027-01-01')).toMatchObject({ added: 0, replaced: 1 })
    expect(text(backup)).toEqual({
      'files/hall.jpg': 'new!',
      'files/gone.jpg': 'gone',
      'files-replaced/2027-01-01/hall.jpg': 'old!',
    })
  })

  it('fails if a file didn’t arrive', async () => {
    const backup = { ...bucket({}), put: async () => {} }
    await expect(backUpFiles(bucket({ 'a.jpg': 'a' }), backup, '2027-01-01')).rejects.toThrow(
      '1 of 1',
    )
  })

  it('puts back only what is missing', async () => {
    const site = bucket({ 'hall.jpg': 'now' })
    const backup = bucket({ 'files/hall.jpg': 'before', 'files/gone.jpg': 'gone', 'db/x': 'db' })
    expect(await restoreFiles(site, backup)).toEqual({ restored: 1 })
    expect(text(site)).toEqual({ 'hall.jpg': 'now', 'gone.jpg': 'gone' })
  })
})
