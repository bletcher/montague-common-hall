import { describe, expect, it } from 'vitest'

import type { HallEvent } from '@/lib/calendar'
import { dayEntries, eventsOnDay, overlaps, summarizeDay } from '@/lib/calendarCheck'
import { calendarTitle, googleCalendarLink } from '@/lib/calendarLink'

// Times in the hall's time zone (EST in winter, UTC−5).
const ev = (title: string, start: string, end: string, allDay = false): HallEvent => ({
  id: title,
  title,
  start: new Date(start),
  end: new Date(end),
  allDay,
})
const contra = ev('Contra dance', '2027-02-13T19:00:00-05:00', '2027-02-13T22:00:00-05:00')
const morning = ev('Yoga', '2027-02-13T09:00:00-05:00', '2027-02-13T10:30:00-05:00')
const nextDay = ev('Sunday market', '2027-02-14T10:00:00-05:00', '2027-02-14T13:00:00-05:00')
const fair = ev('Winter fair', '2027-02-13T12:00:00Z', '2027-02-14T12:00:00Z', true)

describe('calendar check', () => {
  it('finds the events on the day, including all-day ones', () => {
    expect(eventsOnDay([contra, morning, nextDay, fair], '2027-02-13').map((e) => e.title)).toEqual(
      ['Contra dance', 'Yoga', 'Winter fair'],
    )
    expect(eventsOnDay([fair], '2027-02-14')).toEqual([])
  })

  it('knows when times overlap', () => {
    expect(overlaps(contra, '2027-02-13', '14:00', '19:00')).toBe(false)
    expect(overlaps(contra, '2027-02-13', '18:00', '19:30')).toBe(true)
    expect(overlaps(morning, '2027-02-13', '10:00', '12:00')).toBe(true)
    expect(overlaps(fair, '2027-02-13', '14:00', '15:00')).toBe(true)
    expect(overlaps(contra, '2027-02-13', null, null)).toBe(false)
  })

  it('describes the day', () => {
    expect(summarizeDay([nextDay], '2027-02-13', '14:00', '19:00', 'Dec 3')).toBe(
      'Nothing on the hall calendar that day (checked Dec 3).',
    )
    const text = summarizeDay([contra, morning], '2027-02-13', '18:00', '21:00', 'Dec 3')
    expect(text).toMatch(/^On the hall calendar that day \(checked Dec 3\): /)
    expect(text).toContain('Contra dance, 7')
    expect(text).toMatch(/Contra dance, [^;]+\(overlaps\)/)
    expect(text).not.toMatch(/Yoga, [^;]+\(overlaps\)/)
  })
})

describe('rental form preview', () => {
  it('gives each event’s minutes on the day', () => {
    expect(dayEntries([contra, fair, nextDay], '2027-02-13')).toEqual([
      expect.objectContaining({ title: 'Contra dance', from: 19 * 60, to: 22 * 60 }),
      { title: 'Winter fair', time: 'All day', from: 0, to: 24 * 60 },
    ])
  })
})

describe('Add to Google Calendar link', () => {
  const rental = { day: '2027-02-13', start: '14:00', end: '19:00', eventType: 'private-party' }

  it('keeps private rentals private', () => {
    expect(calendarTitle({ ...rental, organization: 'Smith family' })).toBe('Private event')
    expect(calendarTitle({ ...rental, held: true })).toBe('Private event (hold)')
    const url = new URL(googleCalendarLink({ ...rental, organization: 'Smith family' }))
    expect(url.searchParams.get('text')).toBe('Private event')
    expect(url.toString()).not.toContain('Smith')
  })

  it('names public events after the group', () => {
    expect(
      calendarTitle({ ...rental, isPublic: true, organization: 'Montague Morris', eventType: '' }),
    ).toBe('Montague Morris')
  })

  it('fills in the date and times in the hall’s time zone', () => {
    const url = new URL(googleCalendarLink(rental))
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render')
    expect(url.searchParams.get('action')).toBe('TEMPLATE')
    expect(url.searchParams.get('dates')).toBe('20270213T140000/20270213T190000')
    expect(url.searchParams.get('ctz')).toBe('America/New_York')
    expect(url.searchParams.get('location')).toContain('34 Main Street')
  })

  it('makes an all-day event when the times are missing', () => {
    const url = new URL(googleCalendarLink({ day: '2027-02-28' }))
    expect(url.searchParams.get('dates')).toBe('20270228/20270301')
  })
})
