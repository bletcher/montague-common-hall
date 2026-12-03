'use client'

import { useAuth, useField, useFormFields } from '@payloadcms/ui'
import { useState } from 'react'

import { googleCalendarLink } from '@/lib/calendarLink'
import type { User } from '@/payload-types'

const muted = { color: 'var(--theme-elevation-500)', fontSize: '0.85em' } as const

/**
 * Opens Google Calendar with the rental already filled in, and ticks "On the Google Calendar"
 * (kept with Save). Shown once the date is held.
 */
export function AddToCalendar() {
  const { user } = useAuth<User>()
  const v = useFormFields(([fields]) => {
    const get = (path: string) => fields[path]?.value as unknown
    return {
      status: String(get('status') ?? 'new'),
      day: String(get('bookedDate') || get('preferredDate') || '').slice(0, 10),
      start: (get('bookedStart') || get('startTime')) as string | undefined,
      end: (get('bookedEnd') || get('endTime')) as string | undefined,
      eventStart: (get('bookedEventStart') || get('eventStart')) as string | undefined,
      eventEnd: (get('bookedEventEnd') || get('eventEnd')) as string | undefined,
      isPublic: Boolean(get('isPublic')),
      fullDay: Boolean(get('fullDay')),
      organization: get('organization') as string | undefined,
      eventType: get('eventType') as string | undefined,
    }
  })
  const onCalendar = useField<boolean>({ path: 'onCalendar' })
  const [clicked, setClicked] = useState(false)

  if (!(user?.roleAdmin || user?.roleScheduler)) return null
  if (!v.day || !['held', 'confirmed'].includes(v.status)) {
    if (!['new', 'replied'].includes(v.status)) return null
    return (
      <p style={{ ...muted, margin: '0 0 calc(var(--base) * 1.5)' }}>
        An <strong>Add to Google Calendar</strong> button appears here once the stage is Date held.
      </p>
    )
  }

  // A full-day rental goes on the calendar as an all-day event.
  const times = v.fullDay ? { start: null, end: null, eventStart: null, eventEnd: null } : {}
  const href = googleCalendarLink({ ...v, ...times, held: v.status === 'held' })
  return (
    <div style={{ marginBottom: 'calc(var(--base) * 1.5)' }}>
      <a
        className={`btn btn--size-small ${onCalendar.value ? 'btn--style-secondary' : 'btn--style-primary'}`}
        style={{ margin: 0 }}
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={() => {
          onCalendar.setValue(true)
          setClicked(true)
        }}
      >
        {onCalendar.value ? 'Add to Google Calendar again' : 'Add to Google Calendar'}
      </a>
      <p style={{ ...muted, margin: '6px 0 0' }}>
        {clicked
          ? 'In Google Calendar, check the calendar is the hall’s (admin@), then Save there. Then click Save here to keep the tick.'
          : v.status === 'held'
            ? 'Adds it as a hold. Remove “(hold)” from the title once it’s confirmed.'
            : 'Opens Google Calendar with the event times, the hall-in-use times and a title filled in.'}
      </p>
    </div>
  )
}
