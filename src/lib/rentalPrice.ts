/**
 * Works out a rental's rent and deposit from the rates in admin (Content → Rental rates & FAQ),
 * so a quote always matches what the Rent the Hall page says.
 *
 * Rules, from the rates and the 2026 rental agreement:
 * - The season is the one whose dates (e.g. "October 2 – April 30") include the event date.
 * - A full-day rental is the season's full-day rate.
 * - Otherwise, up to the season's hourly limit (6 hours), rent is per hour with a 2-hour
 *   minimum; longer than that, it is the full-day rate.
 * - The PA system and the deposit come from the "Other charges" list.
 * Cloakroom-only rentals have their own pricing and are left for a person to work out.
 */

export const MINIMUM_HOURS = 2

export type Season = {
  name: string
  dates: string
  hourly: number
  hourlyLimit?: number | null
  dayRate: number
}
type Extra = { item: string; price: string }
export type Rates = { seasons?: Season[] | null; extras?: Extra[] | null }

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

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]

/** "October 2" → 1002, so dates compare as numbers within a year. */
const monthDay = (text: string): number | null => {
  const m = text.trim().match(/^([a-z]+)\.?\s+(\d{1,2})$/i)
  if (!m) return null
  const month = MONTHS.findIndex((name) => name.startsWith(m[1].toLowerCase().slice(0, 3)))
  return month < 0 ? null : (month + 1) * 100 + Number(m[2])
}

/** Whether a season's dates ("May 1 – October 1") include the given month-day number. */
const seasonIncludes = (dates: string, md: number): boolean | null => {
  const parts = dates.split(/\s*[–—-]\s*|\s+to\s+/i)
  if (parts.length !== 2) return null
  const from = monthDay(parts[0])
  const to = monthDay(parts[1])
  if (from === null || to === null) return null
  return from <= to ? md >= from && md <= to : md >= from || md <= to // wraps past New Year
}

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

/** The season whose dates include the day ("2027-02-13…"), if any. */
export function seasonFor(rates: Rates, date?: string | null): Season | undefined {
  const day = date ? new Date(date.length === 10 ? `${date}T12:00:00Z` : date) : null
  if (!day || Number.isNaN(day.getTime())) return undefined
  const md = (day.getUTCMonth() + 1) * 100 + day.getUTCDate()
  return rates.seasons?.find((s) => seasonIncludes(s.dates, md)) ?? undefined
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

  const season = seasonFor(rates, input.date)
  if (!season) {
    return {
      ok: false,
      deposit,
      breakdown:
        'No season in the rates covers this date. Check the season dates under Rental rates.',
    }
  }

  const hours = (end ?? 0) - (start ?? 0)
  const limit = season.hourlyLimit ?? 6
  const lines: string[] = [season.name]
  let rent: number
  if (input.fullDay) {
    rent = season.dayRate
    lines.push(`Full day ${money(rent)}`)
  } else if (hours > limit) {
    rent = season.dayRate
    lines.push(`${hoursText(hours)}: full-day rate ${money(rent)}`)
  } else {
    const billed = Math.max(hours, MINIMUM_HOURS)
    rent = billed * season.hourly
    const minimum = billed > hours ? ` (${MINIMUM_HOURS}-hour minimum)` : ''
    lines.push(`${hoursText(billed)} × ${money(season.hourly)} = ${money(rent)}${minimum}`)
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
