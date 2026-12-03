'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { hallCalendarDay } from '@/app/(frontend)/actions'
import type { DayEntry } from '@/lib/calendarCheck'

const minutes = (t: string) => {
  const m = t.match(/^(\d{1,2}):(\d{2})/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

type Looked = { day: string; status: 'ok' | 'unavailable'; entries: DayEntry[] }

/**
 * Under a date on the rental form: what the hall calendar already has that day, with anything
 * that overlaps the renter's times marked, so people can choose a free date from the start.
 */
export function HallCalendarDay({ day, start, end }: { day: string; start: string; end: string }) {
  const [looked, setLooked] = useState<Looked | null>(null)

  useEffect(() => {
    if (!day) return
    let active = true
    hallCalendarDay(day).then(
      (r) => active && setLooked({ day, ...r }),
      () => active && setLooked({ day, status: 'unavailable', entries: [] }),
    )
    return () => {
      active = false
    }
  }, [day])

  if (!day) return null
  if (!looked || looked.day !== day) {
    return (
      <p className="day-check" aria-live="polite">
        Checking the hall calendar…
      </p>
    )
  }
  if (looked.status !== 'ok') {
    return (
      <p className="day-check" aria-live="polite">
        Couldn’t check the hall calendar just now. See the <Link href="/calendar">calendar</Link>.
      </p>
    )
  }
  if (looked.entries.length === 0) {
    return (
      <p className="day-check day-check-free" aria-live="polite">
        Nothing on the hall calendar that day yet.
      </p>
    )
  }

  const from = minutes(start)
  const to = minutes(end)
  const clash = (e: DayEntry) => from !== null && to !== null && e.from < to && from < e.to
  const anyClash = looked.entries.some(clash)
  return (
    <div className="day-check" aria-live="polite">
      <p>Already on the hall calendar that day:</p>
      <ul>
        {looked.entries.map((e, i) => (
          <li key={i} className={clash(e) ? 'day-check-clash' : undefined}>
            {e.title}, {e.time}
            {e.inUse && ` (hall in use ${e.inUse})`}
            {clash(e) && ' (overlaps your times)'}
          </li>
        ))}
      </ul>
      {anyClash && <p>Try other times or another date, or tell us in the message below.</p>}
    </div>
  )
}
