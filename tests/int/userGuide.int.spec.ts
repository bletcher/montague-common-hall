import { describe, expect, it } from 'vitest'

import { AUDIENCES } from '@/lib/userGuide/audiences'
import { GUIDE_SECTIONS } from '@/lib/userGuide/sections'

describe("the User's guide", () => {
  it('gives every section a unique key and a known audience', () => {
    const keys = GUIDE_SECTIONS.map((s) => s.key)
    expect(new Set(keys).size).toBe(keys.length)
    const known = AUDIENCES.map((a) => a.value as string)
    for (const s of GUIDE_SECTIONS) {
      expect(s.key).toMatch(/^[a-z0-9-]+$/)
      expect(s.title.trim()).not.toBe('')
      expect(s.audience.length).toBeGreaterThan(0)
      for (const a of s.audience) expect(known).toContain(a)
    }
  })

  it('uses markdown the admin editor can load', () => {
    for (const s of GUIDE_SECTIONS) {
      // No tables: the editor has none.
      expect(s.markdown).not.toMatch(/^\s*\|/m)
      // Nested list items must be indented by 4 spaces, or they come out flat, and only under
      // a bulleted item: bullets under a numbered step come out as a separate list.
      const lines = s.markdown.split('\n')
      lines.forEach((line, i) => {
        const indent = line.match(/^( +)(?:[-*]|\d+\.) /)?.[1].length
        if (!indent) return
        expect(indent % 4, `${s.key}: "${line.trim()}"`).toBe(0)
        const parent = lines
          .slice(0, i)
          .reverse()
          .find((l) => /^(?:[-*]|\d+\.) /.test(l))
        expect(parent, `${s.key}: "${line.trim()}" is under a numbered step`).toMatch(/^[-*] /)
      })
    }
  })
})
