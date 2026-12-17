import { describe, expect, it } from 'vitest'

import { groupRentals, hallToday, moneySummary, type PanelRental } from '@/lib/rentalsPanel'

const today = '2027-01-01'
let next = 1
const rental = (r: Partial<PanelRental>): PanelRental => ({
  id: next++,
  name: 'Renter',
  eventType: 'private-party',
  status: 'new',
  preferredDate: '2027-02-13T12:00:00.000Z',
  createdAt: '2026-12-31T15:00:00.000Z',
  ...r,
})
const keys = (rs: PanelRental[]) => groupRentals(rs, today).map((g) => g.key)

describe('rentals panel', () => {
  it('lists rentals whose rent isn’t the agreed rent, whatever their stage', () => {
    const rent = { rentReceived: '2026-12-30', rentDue: 300 }
    const groups = groupRentals(
      [
        rental({ name: 'Short', status: 'confirmed', ...rent, rentAmountReceived: 250 }),
        rental({ name: 'Right', status: 'confirmed', ...rent, rentAmountReceived: 300 }),
        rental({ name: 'Blank', status: 'confirmed', ...rent }),
        rental({ name: 'Off', status: 'declined', ...rent, rentAmountReceived: 250 }),
      ],
      today,
    )
    expect(groups.map((g) => g.key)).toEqual(['rent'])
    expect(groups[0].rows).toHaveLength(1)
    expect(groups[0].rows[0].warning).toBe('Received $250, but the rent is $300: $50 short')
  })

  it('uses the hall’s time zone for today', () => {
    // 2 am UTC on 1 January is still 31 December in Montague.
    expect(hallToday(new Date('2027-01-01T02:00:00Z'))).toBe('2026-12-31')
  })

  it('lists new requests oldest first and flags slow replies', () => {
    const [g] = groupRentals(
      [
        rental({ name: 'Newer', createdAt: '2026-12-31T15:00:00.000Z' }),
        rental({ name: 'Older', createdAt: '2026-12-20T15:00:00.000Z' }),
      ],
      today,
    )
    expect(g.key).toBe('reply')
    expect(g.rows.map((r) => r.title)).toEqual([
      'Older · Party or celebration',
      'Newer · Party or celebration',
    ])
    expect(g.rows[0]).toMatchObject({ when: 'came in 12 days ago', late: true })
    expect(g.rows[1]).toMatchObject({ when: 'came in yesterday', late: false })
    expect(g.rows[0].detail).toBe('Sat, Feb 13')
  })

  it('leads with the event’s title', () => {
    const [g] = groupRentals(
      [rental({ name: 'Ann', eventTitle: 'Winter Contra', eventType: 'dance' })],
      today,
    )
    expect(g.rows[0].title).toBe('Winter Contra')
    expect(g.rows[0].detail).toBe('Ann · Dance · Sat, Feb 13')
  })

  it('flags a request that clashes with the hall calendar', () => {
    const clash =
      'On the hall calendar that day (checked Dec 3): Contra dance, 7 – 10 pm (overlaps).'
    const [g] = groupRentals(
      [
        rental({ name: 'Clash', workflow: { calendarCheck: clash } }),
        rental({
          name: 'Free',
          workflow: { calendarCheck: 'Nothing on the hall calendar that day.' },
        }),
        rental({ name: 'Held', status: 'held', workflow: { calendarCheck: clash } }),
      ],
      today,
    )
    expect(g.rows.map((r) => r.warning)).toEqual([
      'Clashes with something on the hall calendar',
      undefined,
    ])
    expect(
      groupRentals([rental({ status: 'held', workflow: { calendarCheck: clash } })], today)[0]
        .rows[0].warning,
    ).toBeUndefined()
  })

  it('shows what paperwork is missing', () => {
    const [g] = groupRentals(
      [rental({ status: 'held', agreementReceived: '2026-12-20', handledByName: 'Ann' })],
      today,
    )
    expect(g.key).toBe('paperwork')
    expect(g.rows[0].ticks).toEqual([
      { label: 'Agreement', done: true },
      { label: 'Rent', done: false },
      { label: 'Deposit check', done: false },
    ])
    expect(g.rows[0].detail).toBe('Sat, Feb 13 · handled by Ann')
  })

  it('shows confirmed rentals only within 30 days, and past ones as after the event', () => {
    expect(keys([rental({ status: 'confirmed', bookedDate: '2027-01-20T12:00:00.000Z' })])).toEqual(
      ['coming'],
    )
    expect(keys([rental({ status: 'confirmed', bookedDate: '2027-03-20T12:00:00.000Z' })])).toEqual(
      [],
    )
    expect(keys([rental({ status: 'confirmed', bookedDate: '2026-12-30T12:00:00.000Z' })])).toEqual(
      ['after'],
    )
    const [after] = groupRentals(
      [rental({ status: 'after', bookedDate: '2026-12-10T12:00:00.000Z', keyReturned: true })],
      today,
    )
    expect(after.rows[0]).toMatchObject({ when: '22 days ago', late: true })
  })

  it('leaves out closed and declined rentals', () => {
    expect(keys([rental({ status: 'closed' }), rental({ status: 'declined' })])).toEqual([])
  })

  it('totals rent received in the last year and deposits held', () => {
    expect(
      moneySummary(
        [
          { status: 'closed', rentReceived: '2026-06-01', rentAmountReceived: 200 },
          {
            status: 'confirmed',
            rentReceived: '2026-12-01',
            rentDue: 160,
            depositReceived: '2026-12-01',
            depositDue: 100,
          },
          { status: 'closed', rentReceived: '2025-06-01', rentAmountReceived: 999 },
          {
            status: 'closed',
            depositReceived: '2026-05-01',
            depositOutcome: 'destroyed',
            depositDue: 100,
          },
        ],
        today,
      ),
    ).toEqual({ rentals: 2, rent: 360, depositsHeld: 1, deposits: 100 })
  })
})
