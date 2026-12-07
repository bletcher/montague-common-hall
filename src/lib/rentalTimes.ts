/**
 * A renter gives their event's times and how long they need before it to set up and after it to
 * clean up. The hall is theirs (and the rent covers) from arrival to leaving.
 */

/** Setup and cleanup choices, in minutes. */
export const PREP_CHOICES = [0, 15, 30, 45, 60, 90, 120, 180] as const
/** Half an hour each side, unless the renter says otherwise. */
export const DEFAULT_PREP = 30

export const prepLabel = (minutes: number) =>
  minutes === 0
    ? 'None'
    : minutes < 60
      ? `${minutes} minutes`
      : minutes === 60
        ? '1 hour'
        : `${minutes % 60 ? `${Math.floor(minutes / 60)}½` : minutes / 60} hours`

/** A setup or cleanup choice from a form, or the default for anything not on the list. */
export const readPrep = (value: unknown) => {
  if (typeof value !== 'string' || value.trim() === '') return DEFAULT_PREP
  const n = Number(value)
  return (PREP_CHOICES as readonly number[]).includes(n) ? n : DEFAULT_PREP
}

/** "19:30" → 1170. Null for anything that isn't a time of day. */
export const toMinutes = (t?: string | null) => {
  const m = t?.match(/^(\d{1,2}):(\d{2})$/)
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null
  return Number(m[1]) * 60 + Number(m[2])
}
/** 1170 → "19:30". */
export const fromMinutes = (n: number) =>
  `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`

export type HallTimes =
  | { ok: true; arrive: string; leave: string; problem?: never }
  | { ok: false; problem: 'order' | 'midnight'; arrive?: never; leave?: never }

/** When the renter arrives and leaves, from the event's times and the setup and cleanup. */
export function hallTimes(
  eventStart: string,
  eventEnd: string,
  setup: number,
  cleanup: number,
): HallTimes {
  const from = toMinutes(eventStart)
  const to = toMinutes(eventEnd)
  if (from === null || to === null || to <= from) return { ok: false, problem: 'order' }
  const arrive = from - setup
  const leave = to + cleanup
  if (arrive < 0 || leave >= 24 * 60) return { ok: false, problem: 'midnight' }
  return { ok: true, arrive: fromMinutes(arrive), leave: fromMinutes(leave) }
}
