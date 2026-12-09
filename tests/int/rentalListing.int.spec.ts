import { describe, expect, it } from 'vitest'

import { parseHallInUse } from '@/lib/calendar'
import { googleCalendarLink } from '@/lib/calendarLink'
import {
  descriptionText,
  listingLines,
  readListing,
  ticketLine,
  ticketLink,
  withLinks,
} from '@/lib/rentalListing'

describe('a public event’s note and tickets', () => {
  it('accepts web addresses, with or without https://', () => {
    expect(ticketLink('https://example.org/tickets')).toBe('https://example.org/tickets')
    expect(ticketLink('  example.org/tickets ')).toBe('https://example.org/tickets')
    expect(ticketLink('www.brownpapertickets.com')).toBe('https://www.brownpapertickets.com/')
    expect(ticketLink('')).toBeNull()
    expect(ticketLink('at the door')).toBeNull()
    expect(ticketLink('javascript:alert(1)')).toBeNull()
    expect(ticketLink('ftp://example.org/x')).toBeNull()
    expect(ticketLink('https://localhost/x')).toBeNull()
  })

  it('reads only what it expects, trimmed and within the limits', () => {
    expect(readListing(null)).toEqual({})
    expect(readListing('x')).toEqual({})
    expect(readListing([])).toEqual({})
    expect(
      readListing({ calendarNote: '  Folk duo  ', ticketPrice: ' ', ticketUrl: 'nope', other: 1 }),
    ).toEqual({ calendarNote: 'Folk duo' })
    expect(readListing({ calendarNote: 'x'.repeat(700) }).calendarNote).toHaveLength(600)
    expect(readListing({ ticketUrl: 'example.org/t' })).toEqual({
      ticketUrl: 'https://example.org/t',
    })
  })

  it('writes the ticket line', () => {
    expect(ticketLine({})).toBeNull()
    expect(ticketLine({ ticketPrice: '$15, $10 students.' })).toBe('Tickets: $15, $10 students.')
    expect(ticketLine({ ticketPrice: '$15', ticketUrl: 'https://example.org/t' })).toBe(
      'Tickets: $15. Buy them at https://example.org/t',
    )
    expect(ticketLine({ ticketUrl: 'https://example.org/t' })).toBe(
      'Tickets on sale. Buy them at https://example.org/t',
    )
    expect(listingLines({ calendarNote: 'A folk duo.', ticketPrice: '$15' })).toEqual([
      'A folk duo.',
      'Tickets: $15.',
    ])
  })

  it('starts a public event’s calendar description, before the hall-in-use line', () => {
    const r = {
      day: '2027-02-13',
      start: '14:00',
      end: '19:30',
      eventStart: '15:00',
      eventEnd: '18:00',
      isPublic: true,
      listing: { calendarNote: 'A folk duo.', ticketPrice: '$15', ticketUrl: 'https://example.org/t' },
    }
    const details = new URL(googleCalendarLink(r)).searchParams.get('details')!
    expect(details).toBe(
      'A folk duo.\nTickets: $15. Buy them at https://example.org/t\nHall in use: 2 pm – 7:30 pm',
    )
    const parsed = parseHallInUse(details)
    expect(parsed.hallInUse).toMatchObject({ from: 14 * 60, to: 19 * 60 + 30 })
    expect(parsed.description).toBe('A folk duo.\nTickets: $15. Buy them at https://example.org/t')
  })

  it('never goes on a private event', () => {
    const url = new URL(
      googleCalendarLink({
        day: '2027-02-13',
        start: '14:00',
        end: '19:00',
        listing: { calendarNote: 'Jane’s 40th' },
      }),
    )
    expect(url.searchParams.get('details')).toBe('Hall rental.')
  })
})

describe('event descriptions on the Calendar page', () => {
  it('turns Google’s HTML into plain text, keeping line breaks and links', () => {
    expect(
      descriptionText(
        'A folk duo.<br>Tickets: $15 &amp; up. Buy them at <a href="https://example.org/t">https://example.org/t</a>',
      ),
    ).toBe('A folk duo.\nTickets: $15 & up. Buy them at https://example.org/t')
    expect(descriptionText('<a href="https://example.org">Our site</a>')).toBe(
      'Our site (https://example.org)',
    )
    expect(descriptionText('<b>Bold</b> &lt;script&gt;')).toBe('Bold <script>')
  })

  it('finds the links in text, leaving end punctuation out', () => {
    expect(withLinks('Buy at https://example.org/t. Thanks')).toEqual([
      { text: 'Buy at ' },
      { text: 'https://example.org/t', href: 'https://example.org/t' },
      { text: '. Thanks' },
    ])
    expect(withLinks('no links')).toEqual([{ text: 'no links' }])
    expect(withLinks('javascript:alert(1)')).toEqual([{ text: 'javascript:alert(1)' }])
  })
})
