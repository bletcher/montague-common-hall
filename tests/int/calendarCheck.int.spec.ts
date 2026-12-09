import { describe, expect, it } from 'vitest'

import { parseHallInUse, type HallEvent } from '@/lib/calendar'
import { dayEntries, eventsOnDay, overlaps, summarizeDay } from '@/lib/calendarCheck'
import { calendarTitle, googleCalendarLink, hallInUseLine } from '@/lib/calendarLink'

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

describe('hall in use (setup and cleanup)', () => {
  it('reads the line from a calendar description and takes it out', () => {
    expect(parseHallInUse('Hall rental.\nHall in use: 5:30 pm – 10:30 pm')).toEqual({
      hallInUse: { from: 17 * 60 + 30, to: 22 * 60 + 30, text: '5:30 pm – 10:30 pm' },
      description: 'Hall rental.',
    })
    expect(parseHallInUse('Hall in use 6pm-11 pm<br>Bring a dish')).toMatchObject({
      hallInUse: { from: 18 * 60, to: 23 * 60 },
      description: 'Bring a dish',
    })
    expect(parseHallInUse('A dance with live music')).toEqual({
      description: 'A dance with live music',
    })
  })

  it('checks new requests against the whole time the hall is in use', () => {
    const party = {
      ...contra,
      title: 'Private event',
      hallInUse: { from: 17 * 60, to: 23 * 60, text: '5 pm – 11 pm' },
    }
    // The event is 7–10 pm, but the renters are in the hall from 5.
    expect(overlaps(party, '2027-02-13', '15:00', '18:00')).toBe(true)
    expect(overlaps(contra, '2027-02-13', '15:00', '18:00')).toBe(false)
    const [entry] = dayEntries([party], '2027-02-13')
    expect(entry).toMatchObject({ from: 17 * 60, to: 23 * 60, inUse: '5 pm – 11 pm' })
    expect(summarizeDay([party], '2027-02-13', null, null, 'Dec 3')).toContain(
      '(hall in use 5 pm – 11 pm)',
    )
  })

  it('puts a public event’s times on the calendar and the hall times in the description', () => {
    const r = {
      day: '2027-02-13',
      start: '14:00',
      end: '19:30',
      eventStart: '15:00',
      eventEnd: '18:00',
      isPublic: true,
    }
    const url = new URL(googleCalendarLink(r))
    expect(url.searchParams.get('dates')).toBe('20270213T150000/20270213T180000')
    expect(url.searchParams.get('details')).toBe('Hall in use: 2 pm – 7:30 pm')
    expect(hallInUseLine({ ...r, start: '15:00', end: '18:00' })).toBeNull()
    expect(parseHallInUse(url.searchParams.get('details')!).hallInUse).toMatchObject({
      from: 14 * 60,
      to: 19 * 60 + 30,
    })
  })
})

describe('private events on the calendar', () => {
  it('span the whole time the hall is booked, setup and cleanup included', () => {
    const url = new URL(
      googleCalendarLink({
        day: '2027-02-13',
        start: '14:30',
        end: '18:30',
        eventStart: '15:00',
        eventEnd: '18:00',
      }),
    )
    expect(url.searchParams.get('dates')).toBe('20270213T143000/20270213T183000')
    expect(url.searchParams.get('details')).toBe('Hall rental.')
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
    const smith = { ...rental, organization: 'Smith family', eventTitle: 'Ann Smith’s 40th' }
    expect(calendarTitle(smith)).toBe('Private event')
    expect(calendarTitle({ ...rental, held: true })).toBe('Private event (hold)')
    const url = new URL(googleCalendarLink(smith))
    expect(url.searchParams.get('text')).toBe('Private event')
    expect(url.toString()).not.toContain('Smith')
  })

  it('lists public events under their title', () => {
    const contra = { ...rental, isPublic: true, eventType: 'dance', eventTitle: ' Winter Contra ' }
    expect(calendarTitle(contra)).toBe('Winter Contra')
    expect(calendarTitle({ ...contra, held: true })).toBe('Winter Contra (hold)')
    expect(new URL(googleCalendarLink(contra)).searchParams.get('text')).toBe('Winter Contra')
  })

  it('names untitled public events after the group', () => {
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

  it('opens in the account that owns the hall calendar', () => {
    const chooser = new URL(googleCalendarLink(rental, 'admin@montaguecommonhall.org'))
    expect(chooser.origin + chooser.pathname).toBe('https://accounts.google.com/AccountChooser')
    expect(chooser.searchParams.get('Email')).toBe('admin@montaguecommonhall.org')
    const url = new URL(chooser.searchParams.get('continue')!)
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render')
    expect(url.searchParams.get('authuser')).toBe('admin@montaguecommonhall.org')
    expect(url.searchParams.get('dates')).toBe('20270213T140000/20270213T190000')
    // A shared calendar's ID is not a Google account.
    const shared = googleCalendarLink(rental, 'abc123@group.calendar.google.com')
    expect(shared.startsWith('https://calendar.google.com/calendar/render?')).toBe(true)
  })
})
