import { describe, expect, it } from 'vitest'

import {
  formatDay,
  formatTime,
  greeting,
  messageConfirmation,
  rentalConfirmation,
} from '@/lib/confirmations'

describe('visitor confirmation emails', () => {
  it('greets by first name, but not with anything that looks like a link', () => {
    expect(greeting('Jane Smith')).toBe('Hello Jane,')
    expect(greeting('www.spam.example buy now')).toBe('Hello,')
    expect(greeting('https://spam.example')).toBe('Hello,')
    expect(greeting('')).toBe('Hello,')
  })

  it('formats dates and times', () => {
    expect(formatDay('2027-02-13')).toBe('Saturday, February 13, 2027')
    expect(formatDay('not a date')).toBe('not a date')
    expect(formatTime('14:00')).toBe('2:00 pm')
    expect(formatTime('00:30')).toBe('12:30 am')
    expect(formatTime('25:00')).toBe('')
  })

  it('repeats the checked details of a rental request but never free text', () => {
    const { subject, text } = rentalConfirmation({
      name: 'Jane Smith',
      eventTypeLabel: 'Private party or celebration',
      isPublic: false,
      preferredDate: '2027-02-13',
      startTime: '14:00',
      endTime: '19:00',
      eventStart: '15:00',
      eventEnd: '18:00',
      attendance: 60,
      spaceLabels: ['Main hall (stage and piano)'],
      needsPA: true,
      alcohol: false,
      contactEmail: 'info@montaguecommonhall.org',
    })
    expect(subject).toContain('rental request')
    expect(text).toContain('Hello Jane,')
    expect(text).toContain('Saturday, February 13, 2027')
    expect(text).toContain('Event time: 3:00 pm to 6:00 pm')
    expect(text).toContain('Time in the hall, including setup and cleanup: 2:00 pm to 7:00 pm')
    expect(text).toContain('the PA system')
    expect(text).toContain('does not reserve the date')
    expect(text).toContain('info@montaguecommonhall.org')
  })

  it('confirms a full-day request that serves alcohol', () => {
    const { text } = rentalConfirmation({
      name: 'Jane Smith',
      eventTypeLabel: 'Wedding or reception',
      isPublic: false,
      preferredDate: '2027-06-12',
      fullDay: true,
      startTime: '',
      endTime: '',
      spaceLabels: [],
      needsPA: false,
      alcohol: true,
      alcoholPolicy: 'Wine and beer only, with an insurance rider.',
      contactEmail: 'info@montaguecommonhall.org',
    })
    expect(text).toContain('  Time: full day, 8 am to 11 pm. No loud music or noise after 10 pm.')
    expect(text).not.toContain('Time in the hall')
    expect(text).toContain('serving alcohol (see the alcohol policy below)')
    expect(text).toContain(
      ['Alcohol policy', '', 'Wine and beer only, with an insurance rider.', ''].join('\n'),
    )
  })

  it('confirms a contact message without repeating it', () => {
    const { text } = messageConfirmation({
      name: 'Sam',
      contactEmail: 'info@montaguecommonhall.org',
    })
    expect(text).toContain('Hello Sam,')
    expect(text).toContain('info@montaguecommonhall.org')
  })
})
