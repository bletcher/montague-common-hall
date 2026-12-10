import { describe, expect, it } from 'vitest'

import { repairLinks, siteHref } from '@/lib/siteLinks'

const TEST = 'https://montague-common-hall.montaguecommonhall.workers.dev'
const link = (url: string, text?: string) => ({
  type: 'link',
  fields: { url, linkType: 'custom' },
  children: text ? [{ type: 'text', text }] : [],
})

describe('links in page text', () => {
  it('turns the test address into a link within the site, and leaves others alone', () => {
    expect(siteHref(`${TEST}/rent`)).toBe('/rent')
    expect(siteHref(`${TEST}/directions#parking`)).toBe('/directions#parking')
    expect(siteHref(TEST)).toBe('/')
    expect(siteHref(`${TEST}.example.com/x`)).toBe(`${TEST}.example.com/x`)
    expect(siteHref('https://example.com/rent')).toBe('https://example.com/rent')
    expect(siteHref('/rent')).toBe('/rent')
  })

  it('repairs saved text, wherever the links are', () => {
    const other = link('https://example.com', 'Elsewhere')
    const root = {
      children: [
        { type: 'paragraph', children: [link(`${TEST}/rent`, 'rent the Hall'), link(`${TEST}/donate`), other] },
        { type: 'list', children: [{ type: 'listitem', children: [link('https://', 'Donate now')] }] },
      ],
    }
    expect(repairLinks(root)).toBe(3)
    expect(root.children[0].children).toEqual([link('/rent', 'rent the Hall'), link('https://example.com', 'Elsewhere')])
    expect(root.children[1].children[0]).toEqual({ type: 'listitem', children: [link('/donate', 'Donate now')] })
    expect(repairLinks(root)).toBe(0)
  })

  it("doesn't guess where other unfinished links should go", () => {
    expect(repairLinks({ children: [link('https://', 'See the plans')] })).toBe(0)
  })
})
