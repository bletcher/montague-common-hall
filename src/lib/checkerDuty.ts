/**
 * The hall checker duty list: for each month of the year, the board member (or members) who check
 * the hall the day after each event that month. Any board member can be on it; being on it for
 * the month is what makes someone the hall checker. Pure, so it can be tested.
 */

export const MONTHS = [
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
] as const
export type Month = (typeof MONTHS)[number]

export const monthLabel = (m: Month) => m[0].toUpperCase() + m.slice(1)

/** The month field for a YYYY-MM-DD day. */
export const monthOf = (day: string): Month | null => {
  const n = Number(day.slice(5, 7))
  return n >= 1 && n <= 12 ? MONTHS[n - 1] : null
}

type Ref = number | { id: number } | null | undefined
const idOf = (r: Ref) => (typeof r === 'number' ? r : (r?.id ?? null))
export type Duty = Partial<Record<Month, Ref | Ref[]>>

/** The checkers on duty for a day, by user ID, from the duty list as stored. */
export function checkersOnDuty(duty: Duty | null | undefined, day: string): number[] {
  const month = monthOf(day)
  const value = month && duty ? duty[month] : null
  const refs = Array.isArray(value) ? value : [value]
  return [...new Set(refs.map(idOf).filter((id): id is number => id !== null))]
}

/**
 * Who checks the hall after a rental: whoever was chosen in its step 6 Handled by, or else
 * everyone on duty for its month.
 */
export function rentalCheckers(
  handlers: { check?: number },
  duty: Duty | null | undefined,
  day: string,
): number[] {
  return handlers.check ? [handlers.check] : checkersOnDuty(duty, day)
}

/** The day after a YYYY-MM-DD day. */
export const dayAfter = (day: string) => {
  const d = new Date(`${day.slice(0, 10)}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** The day before a YYYY-MM-DD day. */
export const dayBefore = (day: string) => {
  const d = new Date(`${day.slice(0, 10)}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}
