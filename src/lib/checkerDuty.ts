/**
 * The hall checker duty list: one board member for each month of the year, who checks the hall
 * the day after each event that month. Pure, so it can be tested.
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

/** The checker on duty for a day, by user ID, from the duty list as stored. */
export function checkerOnDuty(duty: Partial<Record<Month, Ref>> | null | undefined, day: string) {
  const month = monthOf(day)
  return month && duty ? idOf(duty[month]) : null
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
