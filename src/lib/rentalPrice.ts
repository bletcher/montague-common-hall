/**
 * Works out a rental's rent and deposit from the rates in admin (Content → Rental rates & FAQ),
 * so a quote always matches what the Rent the Hall page says.
 *
 * Rules, from the rates and the 2026 rental agreement:
 * - A full-day rental is the full-day rate.
 * - Otherwise, up to the hourly limit (6 hours), rent is per hour with a 2-hour minimum; longer
 *   than that, it is the full-day rate.
 * - The PA system and the deposit come from the "Other charges" list.
 * Cloakroom-only rentals have their own pricing and are left for a person to work out.
 */

export const MINIMUM_HOURS = 2
export const DEFAULT_HOURLY_LIMIT = 6

type Extra = { item: string; price: string }
export type Rates = {
  hourlyRate?: number | null
  /** The hourly rate is for bookings up to this many hours. */
  hourlyLimit?: number | null
  dayRate?: number | null
  extras?: Extra[] | null
}

export type PriceInput = {
  date?: string | null
  startTime?: string | null
  endTime?: string | null
  /** Booked for the whole day at the full-day rate, so no times are needed. */
  fullDay?: boolean | null
  needsPA?: boolean | null
  spaces?: string[] | null
}

export type Price =
  | { ok: true; rent: number; deposit: number | null; breakdown: string }
  | { ok: false; deposit: number | null; breakdown: string }

/** "14:30" → 14.5 */
const hourOf = (time?: string | null): number | null => {
  const m = time?.match(/^(\d{1,2}):(\d{2})/)
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null
  return Number(m[1]) + Number(m[2]) / 60
}

const dollars = (text?: string) => {
  const m = text?.match(/\$\s*(\d+(?:\.\d+)?)/)
  return m ? Number(m[1]) : null
}

const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`
const hoursText = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(2).replace(/0$/, '')} hours`

/**
 * Whether two versions of a rental would be priced alike, so the rent a renter was told doesn't
 * change by itself when the rates do.
 */
export function samePriceInput(a: PriceInput, b: PriceInput): boolean {
  const key = (p: PriceInput) =>
    JSON.stringify([
      p.date?.slice(0, 10) ?? '',
      p.startTime ?? '',
      p.endTime ?? '',
      Boolean(p.fullDay),
      Boolean(p.needsPA),
      [...(p.spaces ?? [])].sort(),
    ])
  return key(a) === key(b)
}

export function rentalPrice(rates: Rates, input: PriceInput): Price {
  const deposit = dollars(rates.extras?.find((e) => /deposit/i.test(e.item))?.price)

  if (input.spaces?.length === 1 && input.spaces[0] === 'cloakroom') {
    return { ok: false, deposit, breakdown: 'Cloakroom only: work out the price by hand.' }
  }

  const day = input.date ? new Date(input.date) : null
  if (!day || Number.isNaN(day.getTime())) {
    return { ok: false, deposit, breakdown: 'Needs a date to work out the price.' }
  }
  const start = hourOf(input.startTime)
  const end = hourOf(input.endTime)
  if (!input.fullDay && (start === null || end === null || end <= start)) {
    return { ok: false, deposit, breakdown: 'Needs start and end times to work out the price.' }
  }

  const { hourlyRate, dayRate } = rates
  if (typeof hourlyRate !== 'number' || typeof dayRate !== 'number') {
    return {
      ok: false,
      deposit,
      breakdown: 'The rates are missing. An admin can set them under Rental rates & FAQ.',
    }
  }

  const hours = (end ?? 0) - (start ?? 0)
  const limit = rates.hourlyLimit ?? DEFAULT_HOURLY_LIMIT
  const lines: string[] = []
  let rent: number
  if (input.fullDay) {
    rent = dayRate
    lines.push(`Full day ${money(rent)}`)
  } else if (hours > limit) {
    rent = dayRate
    lines.push(`${hoursText(hours)}: full-day rate ${money(rent)}`)
  } else {
    const billed = Math.max(hours, MINIMUM_HOURS)
    rent = billed * hourlyRate
    const minimum = billed > hours ? ` (${MINIMUM_HOURS}-hour minimum)` : ''
    lines.push(`${hoursText(billed)} × ${money(hourlyRate)} = ${money(rent)}${minimum}`)
  }

  if (input.needsPA) {
    const pa = dollars(rates.extras?.find((e) => /^PA\b|PA system/i.test(e.item))?.price)
    if (pa === null) lines.push('PA system: price not found in Other charges, add it by hand')
    else {
      rent += pa
      lines.push(`PA system ${money(pa)}`)
    }
  }

  return { ok: true, rent, deposit, breakdown: lines.join('; ') }
}

export type RentPaid = {
  rentDue?: number | null
  priceByHand?: boolean | null
  agreedRent?: number | null
  rentReceived?: unknown
  rentAmountReceived?: number | null
}

export type RentCheck = {
  result: 'match' | 'short' | 'over' | 'no-amount'
  due: number
  /** How much too little or too much came in. */
  by: number
  /** "Received $250, but the rent is $300: $50 short" */
  text: string
}

/**
 * Compares the rent received with the rent agreed for the rental (worked out from the rates, or
 * set by hand). Null when there's nothing to compare yet.
 */
export function checkRentPaid(v: RentPaid): RentCheck | null {
  const due = v.priceByHand && typeof v.agreedRent === 'number' ? v.agreedRent : v.rentDue
  if (typeof due !== 'number') return null
  const paid = v.rentAmountReceived
  if (typeof paid !== 'number') {
    if (!v.rentReceived || due === 0) return null
    return {
      result: 'no-amount',
      due,
      by: 0,
      text: `No amount given. The rent is ${money(due)}`,
    }
  }
  // In cents, so that 0.1 + 0.2 and the like don't raise a flag.
  const cents = Math.round(paid * 100) - Math.round(due * 100)
  const by = Math.abs(cents) / 100
  if (!cents) return { result: 'match', due, by, text: `The full rent (${money(due)}) came in` }
  return {
    result: cents < 0 ? 'short' : 'over',
    due,
    by,
    text: `Received ${money(paid)}, but the rent is ${money(due)}: ${money(by)} ${cents < 0 ? 'short' : 'too much'}`,
  }
}
