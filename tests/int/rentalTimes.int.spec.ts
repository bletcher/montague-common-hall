import { describe, expect, it } from 'vitest'

import { CLEANUP_CHOICES, DEFAULT_PREP, hallTimes, prepLabel, readPrep } from '@/lib/rentalTimes'

describe('setup and cleanup around the event', () => {
  it('gives half an hour each side unless the renter chooses otherwise', () => {
    expect(DEFAULT_PREP).toBe(30)
    expect(hallTimes('19:00', '21:00', DEFAULT_PREP, DEFAULT_PREP)).toEqual({
      ok: true,
      arrive: '18:30',
      leave: '21:30',
    })
    expect(hallTimes('19:00', '21:00', 90, 0)).toEqual({ ok: true, arrive: '17:30', leave: '21:00' })
  })

  it('refuses an event that ends before it starts, or cleanup past midnight', () => {
    expect(hallTimes('21:00', '19:00', 30, 30)).toEqual({ ok: false, problem: 'order' })
    expect(hallTimes('21:00', '21:00', 30, 30)).toEqual({ ok: false, problem: 'order' })
    expect(hallTimes('20:00', '23:45', 30, 30)).toEqual({ ok: false, problem: 'midnight' })
    expect(hallTimes('20:00', '23:30', 30, 15)).toMatchObject({ ok: true, leave: '23:45' })
  })

  it('reads only the choices on the form', () => {
    expect(readPrep('45')).toBe(45)
    expect(readPrep('0')).toBe(0)
    expect(readPrep('17')).toBe(DEFAULT_PREP)
    expect(readPrep(null)).toBe(DEFAULT_PREP)
  })

  it('allows at least half an hour of cleanup', () => {
    expect(CLEANUP_CHOICES[0]).toBe(30)
    expect(readPrep('0', CLEANUP_CHOICES)).toBe(DEFAULT_PREP)
    expect(readPrep('15', CLEANUP_CHOICES)).toBe(DEFAULT_PREP)
    expect(readPrep('60', CLEANUP_CHOICES)).toBe(60)
  })

  it('names the choices plainly', () => {
    expect([0, 15, 60, 90, 120].map(prepLabel)).toEqual([
      'None',
      '15 minutes',
      '1 hour',
      '1½ hours',
      '2 hours',
    ])
  })
})
