import { describe, expect, it } from 'vitest'

import { rentalPrice, seasonFor, type Rates } from '@/lib/rentalPrice'

// The rates as entered on the live site in December 2026.
const rates: Rates = {
  seasons: [
    {
      name: 'Spring and summer',
      dates: 'May 1 – October 1',
      hourly: 30,
      hourlyLimit: 6,
      dayRate: 200,
    },
    {
      name: 'Fall and winter',
      dates: 'October 2 – April 30',
      hourly: 40,
      hourlyLimit: 6,
      dayRate: 275,
    },
  ],
  extras: [
    { item: 'PA system (for music performances)', price: '$20 per event' },
    { item: 'Cloakroom only', price: '$20 for the first hour, $10 each additional hour' },
    { item: 'Security and cleaning deposit (separate check)', price: '$100' },
  ],
}
const winterParty = { date: '2027-02-13T00:00:00.000Z', startTime: '14:00', endTime: '19:00' }

describe('rental price', () => {
  it('charges by the hour in the right season, plus the PA', () => {
    const p = rentalPrice(rates, { ...winterParty, needsPA: true })
    expect(p).toMatchObject({ ok: true, rent: 220, deposit: 100 })
    expect(p.breakdown).toBe('Fall and winter; 5 hours × $40 = $200; PA system $20')
  })

  it('charges the day rate for a full day, with no times needed', () => {
    const p = rentalPrice(rates, { date: '2027-07-04', fullDay: true, needsPA: true })
    expect(p).toMatchObject({ ok: true, rent: 220 })
    expect(p.breakdown).toBe('Spring and summer; Full day $200; PA system $20')
    expect(seasonFor(rates, '2027-02-13')?.name).toBe('Fall and winter')
    expect(seasonFor(rates, '')).toBeUndefined()
  })

  it('uses the summer rate and its season boundaries', () => {
    expect(rentalPrice(rates, { ...winterParty, date: '2027-10-01' })).toMatchObject({ rent: 150 })
    expect(rentalPrice(rates, { ...winterParty, date: '2027-10-02' })).toMatchObject({ rent: 200 })
    expect(rentalPrice(rates, { ...winterParty, date: '2027-12-31' })).toMatchObject({ rent: 200 })
  })

  it('applies the 2-hour minimum and the full-day rate', () => {
    const short = rentalPrice(rates, { ...winterParty, startTime: '18:00', endTime: '19:00' })
    expect(short).toMatchObject({ rent: 80 })
    expect(short.breakdown).toContain('2-hour minimum')
    expect(
      rentalPrice(rates, { ...winterParty, startTime: '09:00', endTime: '15:00' }),
    ).toMatchObject({
      rent: 240,
    })
    expect(
      rentalPrice(rates, { ...winterParty, startTime: '09:00', endTime: '15:30' }),
    ).toMatchObject({
      rent: 275,
    })
  })

  it('handles half hours', () => {
    expect(rentalPrice(rates, { ...winterParty, endTime: '18:30' })).toMatchObject({ rent: 180 })
  })

  it('leaves cloakroom-only rentals and missing details for a person', () => {
    expect(rentalPrice(rates, { ...winterParty, spaces: ['cloakroom'] })).toMatchObject({
      ok: false,
      deposit: 100,
    })
    expect(rentalPrice(rates, { ...winterParty, endTime: '' })).toMatchObject({ ok: false })
    expect(rentalPrice(rates, { ...winterParty, endTime: '13:00' })).toMatchObject({ ok: false })
    expect(rentalPrice(rates, { startTime: '14:00', endTime: '19:00' })).toMatchObject({
      ok: false,
    })
  })
})
