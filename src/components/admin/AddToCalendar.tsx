'use client'

import { useField, useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { googleCalendarLink } from '@/lib/calendarLink'
import { readListing } from '@/lib/rentalListing'
import { FULL_DAY } from '@/lib/rentalTimes'
import type { SiteSetting } from '@/payload-types'

import { useCanSchedule } from './RentalReplies'

/**
 * Opens Google Calendar with the rental already filled in, and ticks "Added to the Google
 * Calendar" (kept with Save). Shown in the rental's calendar step once the date is held.
 */
export function CalendarButton() {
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
      eventTitle: get('eventTitle') as string | undefined,
      organization: get('organization') as string | undefined,
      eventType: get('eventType') as string | undefined,
      listing: readListing(get('listing')),
    }
  })
  const onCalendar = useField<boolean>({ path: 'onCalendar' })
  const [clicked, setClicked] = useState(false)
  // The Google account that owns the hall calendar (Site settings → Calendar ID).
  const [calendarId, setCalendarId] = useState<string | null>(null)
  const canAdd = useCanSchedule()
  useEffect(() => {
    if (!canAdd) return
    let active = true
    fetch('/api/globals/site-settings?depth=0', { credentials: 'include' })
      .then((r) => r.json() as Promise<SiteSetting>)
      .then((s) => active && setCalendarId(s.googleCalendarId ?? null))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [canAdd])

  if (!canAdd) return null
  if (!v.day || !['held', 'confirmed', 'after'].includes(v.status)) {
    return (
      <p className="rs-text">
        The <strong>Add to Google Calendar</strong> button appears here once the date is held.
      </p>
    )
  }

  // A full-day rental has the hall from 8 am to 11 pm.
  const times = v.fullDay
    ? { start: FULL_DAY.from, end: FULL_DAY.to, eventStart: null, eventEnd: null }
    : {}
  const href = googleCalendarLink({ ...v, ...times, held: v.status === 'held' }, calendarId)
  const account = calendarId?.includes('@') ? calendarId : 'the hall’s account'
  return (
    <div className="rs-actions">
      <div className="rs-buttons">
        <a
          className={`btn btn--size-small ${onCalendar.value ? 'btn--style-secondary' : 'btn--style-primary'}`}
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
      </div>
      <p className="rs-muted">
        {clicked ? (
          <>
            In Google Calendar, check the account at the top right is <strong>{account}</strong>,
            then click <strong>Save</strong> there. Then save the rental here.
          </>
        ) : (
          <>
            Opens the hall’s Google Calendar as {account} (sign in to it if asked).{' '}
            <strong>Nothing is added until you click Save in Google Calendar.</strong>
            {v.status === 'held' && ' It goes in as a hold, with “(hold)” at the end of the title.'}
          </>
        )}
      </p>
    </div>
  )
}
