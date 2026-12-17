import { describe, expect, it } from 'vitest'

import {
  checkRentPaid,
  rentalPrice,
  samePriceInput,
  type PriceInput,
  type Rates,
} from '@/lib/rentalPrice'

// The rates the board set in December 2026.
const rates: Rates = {
  hourlyRate: 50,
  hourlyLimit: 6,
  dayRate: 300,
  extras: [
    { item: 'PA system (for music performances)', price: '$20 per event' },
    { item: 'Cloakroom only', price: '$20 for the first hour, $10 each additional hour' },
    { item: 'Security and cleaning deposit (separate check)', price: '$100' },
  ],
}
const winterParty = { date: '2027-02-13T00:00:00.000Z', startTime: '14:00', endTime: '19:00' }

describe('rental price', () => {
  it('charges by the hour, the same all year, plus the PA', () => {
    const p = rentalPrice(rates, { ...winterParty, needsPA: true })
    expect(p).toMatchObject({ ok: true, rent: 270, deposit: 100 })
    expect(p.breakdown).toBe('5 hours × $50 = $250; PA system $20')
    expect(rentalPrice(rates, { ...winterParty, date: '2027-07-04' })).toMatchObject({ rent: 250 })
  })

  it('charges the day rate for a full day, with no times needed', () => {
    const p = rentalPrice(rates, { date: '2027-07-04', fullDay: true, needsPA: true })
    expect(p).toMatchObject({ ok: true, rent: 320 })
    expect(p.breakdown).toBe('Full day $300; PA system $20')
  })

  it('applies the 2-hour minimum and the full-day rate', () => {
    const short = rentalPrice(rates, { ...winterParty, startTime: '18:00', endTime: '19:00' })
    expect(short).toMatchObject({ rent: 100 })
    expect(short.breakdown).toContain('2-hour minimum')
    const morning = { ...winterParty, startTime: '09:00' }
    expect(rentalPrice(rates, { ...morning, endTime: '14:30' })).toMatchObject({ rent: 275 })
    expect(rentalPrice(rates, { ...morning, endTime: '15:00' })).toMatchObject({ rent: 300 })
    expect(rentalPrice(rates, { ...morning, endTime: '15:30' })).toMatchObject({ rent: 300 })
    expect(rentalPrice(rates, { ...morning, endTime: '23:00' })).toMatchObject({ rent: 300 })
  })

  it('says so if the rates are missing', () => {
    expect(rentalPrice({ extras: rates.extras }, winterParty)).toMatchObject({ ok: false })
  })

  it('knows when a saved rental would be priced the same, so its rent can stay as it was', () => {
    const saved: PriceInput = {
      ...winterParty,
      fullDay: null,
      needsPA: false,
      spaces: ['main', 'kitchen'],
    }
    const same = { ...saved, date: '2027-02-13T12:00:00.000Z', spaces: ['kitchen', 'main'] }
    expect(samePriceInput(saved, { ...same, fullDay: false, needsPA: null })).toBe(true)
    expect(samePriceInput(saved, { ...same, endTime: '20:00' })).toBe(false)
    expect(samePriceInput(saved, { ...same, date: '2027-02-14' })).toBe(false)
    expect(samePriceInput(saved, { ...same, needsPA: true })).toBe(false)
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

describe('checking the rent that came in', () => {
  const paid = (rentAmountReceived: number | null, rest = {}) =>
    checkRentPaid({ rentDue: 300, rentReceived: '2027-01-05', rentAmountReceived, ...rest })

  it('flags too little and too much', () => {
    expect(paid(300)?.result).toBe('match')
    expect(paid(250)).toMatchObject({
      result: 'short',
      by: 50,
      text: 'Received $250, but the rent is $300: $50 short',
    })
    expect(paid(320.5)).toMatchObject({ result: 'over', by: 20.5 })
    expect(paid(0)?.result).toBe('short')
  })

  it('uses the rent set by hand', () => {
    expect(paid(250, { priceByHand: true, agreedRent: 250 })?.result).toBe('match')
    expect(paid(300, { priceByHand: true, agreedRent: 0 })?.result).toBe('over')
    expect(paid(300, { priceByHand: false, agreedRent: 250 })?.result).toBe('match')
  })

  it('asks for an amount only once the rent is in, and compares only known rents', () => {
    expect(paid(null)?.result).toBe('no-amount')
    expect(paid(null, { rentReceived: null })).toBeNull()
    expect(paid(null, { rentDue: 0 })).toBeNull()
    expect(paid(300, { rentDue: null })).toBeNull()
  })
})
