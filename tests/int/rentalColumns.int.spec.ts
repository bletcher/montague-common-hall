import type { CollectionConfig, Field } from 'payload'
import { describe, expect, it } from 'vitest'

import { Messages } from '@/collections/Messages'
import { RentalInquiries } from '@/collections/RentalInquiries'

/**
 * Payload saves a document's main row with one INSERT … ON CONFLICT DO UPDATE that sends every
 * column twice, and D1 allows at most 100 values in a query. So a collection's main table can
 * have at most 50 columns, or saving fails ("too many SQL variables"). Rentals came close.
 */
const D1_MAX_VALUES = 100

/** Columns of the main table: named fields, flattened through rows, collapsibles and groups. */
function columns(fields: Field[]): number {
  return fields.reduce((n, f) => {
    if (f.type === 'ui') return n
    // Worked out when read, never stored.
    if ('virtual' in f && f.virtual) return n
    if (f.type === 'row' || f.type === 'collapsible') return n + columns(f.fields)
    if (f.type === 'tabs') return n + f.tabs.reduce((m, t) => m + columns(t.fields), 0)
    if (f.type === 'group') return n + columns(f.fields)
    // These live in tables of their own.
    if (f.type === 'array' || f.type === 'blocks' || f.type === 'join') return n
    if ('hasMany' in f && f.hasMany) return n
    return n + 1
  }, 0)
}

const mainColumns = (c: CollectionConfig) => columns(c.fields) + 3 // id, createdAt, updatedAt

describe('collection tables stay under D1’s query limit', () => {
  for (const c of [RentalInquiries, Messages]) {
    it(`${c.slug} can be saved in one query`, () => {
      expect(mainColumns(c) * 2).toBeLessThanOrEqual(D1_MAX_VALUES)
    })
  }

  it('counts the rentals table as it is', () => {
    // 47 fields of its own, plus id and the two timestamps: at the limit. New rental data has to
    // go inside an existing JSON field (like workflow or listing) or a collection of its own.
    // Update this when fields change.
    expect(mainColumns(RentalInquiries)).toBe(50)
  })
})
