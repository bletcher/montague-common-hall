'use client'

import { useField, useFormFields } from '@payloadcms/ui'

import { LIMITS, readListing, ticketLink, type Listing } from '@/lib/rentalListing'

/**
 * A public event's note for the hall calendar and its tickets, kept in the rental's `listing`
 * JSON field. Shown for public events only (or if something was saved before the event was made
 * private), so schedulers can tidy what the renter wrote before it goes on the calendar.
 */
export function ListingField(props: { path?: string; readOnly?: boolean }) {
  const path = props.path ?? 'listing'
  const field = useField<unknown>({ path })
  const isPublic = useFormFields(([fields]) => Boolean(fields.isPublic?.value))
  const raw = (field.value && typeof field.value === 'object' ? field.value : {}) as Listing
  const saved = readListing(field.value)
  const hasAny = Boolean(saved.calendarNote || saved.ticketPrice || saved.ticketUrl)
  if (!isPublic && !hasAny) return null

  const set = (patch: Partial<Listing>) => {
    const next: Listing = { ...raw, ...patch }
    for (const k of Object.keys(next) as (keyof Listing)[]) if (!next[k]) delete next[k]
    field.setValue(Object.keys(next).length ? next : null)
  }
  const badLink = Boolean(raw.ticketUrl?.trim()) && !ticketLink(raw.ticketUrl ?? '')

  return (
    <fieldset className="rs-access rs-listing" disabled={props.readOnly}>
      <legend>For the public calendar</legend>
      {!isPublic && (
        <p className="rs-muted">
          This event isn’t marked Open to the public, so none of this goes on the calendar.
        </p>
      )}
      <label className="rs-field">
        <span>About the event</span>
        <textarea
          rows={4}
          maxLength={LIMITS.calendarNote}
          value={raw.calendarNote ?? ''}
          placeholder="What the public calendar says about the event"
          onChange={(e) => set({ calendarNote: e.target.value })}
        />
      </label>
      <div className="rs-listing-row">
        <label className="rs-field">
          <span>Ticket price</span>
          <input
            type="text"
            maxLength={LIMITS.ticketPrice}
            value={raw.ticketPrice ?? ''}
            placeholder="e.g. $15, $10 students"
            onChange={(e) => set({ ticketPrice: e.target.value })}
          />
        </label>
        <label className="rs-field">
          <span>Where to buy tickets</span>
          <input
            type="text"
            inputMode="url"
            maxLength={LIMITS.ticketUrl}
            value={raw.ticketUrl ?? ''}
            placeholder="https://…"
            onChange={(e) => set({ ticketUrl: e.target.value })}
          />
        </label>
      </div>
      {badLink && (
        <p className="rs-muted rs-listing-bad">
          That doesn’t look like a web address, so it won’t go on the calendar.
        </p>
      )}
      <p className="rs-muted">
        This goes at the top of the event’s description when you add it to the calendar (step 3).
      </p>
    </fieldset>
  )
}
