'use client'

import Link from 'next/link'
import { useActionState, useState, type ReactNode } from 'react'

import { submitRentalInquiry, type FormState } from '@/app/(frontend)/actions'
import { formatTime } from '@/lib/confirmations'
import { eventTypes } from '@/lib/options'
import { rentalPrice, seasonFor, type Rates } from '@/lib/rentalPrice'
import { HallCalendarDay } from './HallCalendarDay'
import { Turnstile } from './Turnstile'

const initial: FormState = { status: 'idle' }

/** Quarter-hour choices from 6 am to 11:45 pm, as "HH:MM". */
const TIMES = Array.from({ length: (24 - 6) * 4 }, (_, i) => {
  const minutes = 6 * 60 + i * 15
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
})
const LAST = TIMES[TIMES.length - 1]
const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
/** "19:00" + 2 hours → "21:00", never past the last choice. */
const later = (t: string, hours: number) => {
  const m = Math.min(toMinutes(t) + hours * 60, toMinutes(LAST))
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
const hoursBetween = (a: string, b: string) => {
  const h = (toMinutes(b) - toMinutes(a)) / 60
  return `${Number.isInteger(h) ? h : h.toFixed(2).replace(/0$/, '')} ${h === 1 ? 'hour' : 'hours'}`
}
const short = (t: string) => formatTime(t).replace(':00', '')
const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`
const dollars = (text?: string) => {
  const m = text?.match(/\$\s*(\d+(?:\.\d+)?)/)
  return m ? Number(m[1]) : null
}
/** "$40" or "$35–$40" across the seasons. */
const range = (values: number[]) => {
  if (values.length === 0) return null
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  return lo === hi ? money(lo) : `${money(lo)}–${money(hi)}`
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="rf-step" aria-labelledby={`rf-step-${n}`}>
      <h3 className="rf-step-title" id={`rf-step-${n}`}>
        <span className="rf-step-num" aria-hidden="true">
          {n}
        </span>
        {title}
      </h3>
      <div className="rf-step-body">{children}</div>
    </section>
  )
}

function Choice({
  name,
  value,
  checked,
  onChange,
  title,
  detail,
  price,
}: {
  name: string
  value: string
  checked: boolean
  onChange: () => void
  title: string
  detail: string
  price?: string | null
}) {
  return (
    <label className="rf-choice">
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} />
      <span className="rf-choice-title">{title}</span>
      {price && <span className="rf-choice-price">{price}</span>}
      <span className="rf-choice-detail">{detail}</span>
    </label>
  )
}

function TimeSelect({
  label,
  name,
  value,
  onChange,
}: {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label>
      {label}
      <select name={name} value={value} onChange={(e) => onChange(e.target.value)}>
        {TIMES.map((t) => (
          <option key={t} value={t}>
            {formatTime(t)}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * The day at a glance: the bar is the time the renter has the hall; the darker part is the event.
 */
function TimeBar({
  arrive,
  leave,
  event,
}: {
  arrive: string
  leave: string
  event?: [string, string]
}) {
  const from = toMinutes(arrive)
  const span = Math.max(toMinutes(leave) - from, 1)
  const at = (t: string) => `${Math.min(Math.max(((toMinutes(t) - from) / span) * 100, 0), 100)}%`
  return (
    <div className="rf-bar" aria-hidden="true">
      <div className="rf-bar-track">
        {event && (
          <span
            className="rf-bar-event"
            style={{ left: at(event[0]), right: `calc(100% - ${at(event[1])})` }}
          />
        )}
      </div>
      <div className="rf-bar-labels">
        <span>{short(arrive)}</span>
        <span>{short(leave)}</span>
      </div>
      <div className="rf-bar-key">
        <span className="rf-key rf-key-hall">Hall booked</span>
        {event && (
          <span className="rf-key rf-key-event">
            Event {short(event[0])}–{short(event[1])}
          </span>
        )}
      </div>
    </div>
  )
}

export function RentalInquiryForm({
  siteKey,
  email,
  rates,
}: {
  siteKey: string
  email: string
  rates: Rates
}) {
  const [state, action, pending] = useActionState(submitRentalInquiry, initial)
  const [audience, setAudience] = useState<'private' | 'public'>('private')
  const [length, setLength] = useState<'hourly' | 'full'>('hourly')
  const [day, setDay] = useState('')
  const [needsPA, setNeedsPA] = useState(false)
  const [alcohol, setAlcohol] = useState(false)

  // Times start at 7 pm. Until changed by hand, each one follows the others: the event ends two
  // hours after it starts, and arrival and leaving match the event (or two hours, if private).
  const [set, setSet] = useState<{
    eventStart: string
    eventEnd?: string
    arrive?: string
    leave?: string
  }>({ eventStart: '19:00' })
  const isPublic = audience === 'public'
  const eventStart = set.eventStart
  const eventEnd = set.eventEnd ?? later(eventStart, 2)
  const arrive = set.arrive ?? (isPublic ? eventStart : '19:00')
  const leave = set.leave ?? (isPublic ? eventEnd : later(arrive, 2))
  const change = (key: keyof typeof set) => (value: string) =>
    setSet((s) => ({ ...s, [key]: value }))

  const fullDay = length === 'full'
  const timesWrong = !fullDay && toMinutes(leave) <= toMinutes(arrive)
  const eventOutside =
    !fullDay &&
    isPublic &&
    (toMinutes(arrive) > toMinutes(eventStart) ||
      toMinutes(leave) < toMinutes(eventEnd) ||
      toMinutes(eventEnd) <= toMinutes(eventStart))

  const season = seasonFor(rates, day)
  const seasons = season ? [season] : (rates.seasons ?? [])
  const hourly = range(seasons.map((s) => s.hourly))
  const dayRate = range(seasons.map((s) => s.dayRate))
  const limit = season?.hourlyLimit ?? rates.seasons?.[0]?.hourlyLimit ?? 6
  const paPrice = dollars(rates.extras?.find((e) => /^PA\b|PA system/i.test(e.item))?.price)
  const estimate =
    day && !timesWrong
      ? rentalPrice(rates, { date: day, startTime: arrive, endTime: leave, fullDay, needsPA })
      : null

  if (state.status === 'sent') {
    return (
      <div className="form-done" role="status">
        <h3>Thank you — your request is in.</h3>
        <p>
          A board member will reply by email, usually within a few days. The hall is run entirely by
          volunteers, so if you have not heard back in a week, please write to{' '}
          <a href={`mailto:${email}`}>{email}</a>.
        </p>
        <p className="form-done-extra">
          <strong>Renting often?</strong> Sustaining members giving $10 or more a month receive four
          free rental hours a year after their first year, and help keep the hall open.{' '}
          <Link href="/donate">Become a sustaining member</Link>
        </p>
      </div>
    )
  }

  return (
    <form action={action} className="form rental-form">
      <Step n={1} title="Your event">
        <div className="form-row">
          <label>
            <span className="label-text">
              Type of event <span className="req">required</span>
            </span>
            <select name="eventType" required defaultValue="">
              <option value="" disabled>
                Choose one
              </option>
              {eventTypes.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Expected attendance
            <input name="attendance" type="number" min={1} max={500} inputMode="numeric" />
          </label>
        </div>
        <fieldset className="rf-choices">
          <legend>Who is it for?</legend>
          <Choice
            name="audience"
            value="private"
            checked={!isPublic}
            onChange={() => setAudience('private')}
            title="Private event"
            detail="Just your guests. The hall calendar shows it only as “Private event.”"
          />
          <Choice
            name="audience"
            value="public"
            checked={isPublic}
            onChange={() => setAudience('public')}
            title="Open to the public"
            detail="Listed on the hall calendar with its name and times."
          />
        </fieldset>
      </Step>

      <Step n={2} title="Date and time">
        <div className="rf-date">
          <label>
            <span className="label-text">
              Date <span className="req">required</span>
            </span>
            <input
              name="preferredDate"
              type="date"
              required
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
          <HallCalendarDay
            day={day}
            start={fullDay ? '00:00' : arrive}
            end={fullDay ? '24:00' : leave}
          />
        </div>

        <fieldset className="rf-choices">
          <legend>How long?</legend>
          <Choice
            name="length"
            value="hourly"
            checked={!fullDay}
            onChange={() => setLength('hourly')}
            title="By the hour"
            price={hourly && `${hourly} an hour`}
            detail={`At least 2 hours. Past ${limit} hours, the full-day rate applies.`}
          />
          <Choice
            name="length"
            value="full"
            checked={fullDay}
            onChange={() => setLength('full')}
            title="Full day"
            price={dayRate && `${dayRate} for the day`}
            detail="The hall is yours for the whole day."
          />
        </fieldset>
        {!season && rates.seasons && rates.seasons.length > 1 && (
          <p className="form-note">Rates depend on the season. Choose a date to see yours.</p>
        )}

        {!fullDay && (
          <div className="rf-times">
            {isPublic && (
              <div className="form-row">
                <TimeSelect
                  label="Event starts"
                  name="eventStart"
                  value={eventStart}
                  onChange={change('eventStart')}
                />
                <TimeSelect
                  label="Event ends"
                  name="eventEnd"
                  value={eventEnd}
                  onChange={change('eventEnd')}
                />
              </div>
            )}
            <div className="form-row">
              <TimeSelect
                label={isPublic ? 'Arrive for setup' : 'Arrive'}
                name="startTime"
                value={arrive}
                onChange={change('arrive')}
              />
              <TimeSelect
                label={isPublic ? 'Leave after cleanup' : 'Leave'}
                name="endTime"
                value={leave}
                onChange={change('leave')}
              />
            </div>
            {timesWrong ? (
              <p className="rf-warning" role="alert">
                Leaving has to be after arriving.
              </p>
            ) : (
              <>
                <TimeBar
                  arrive={arrive}
                  leave={leave}
                  event={isPublic ? [eventStart, eventEnd] : undefined}
                />
                <p className="rf-summary">
                  You have the hall from {formatTime(arrive)} to {formatTime(leave)} (
                  {hoursBetween(arrive, leave)}), including setup and cleanup.
                  {isPublic && ' The calendar shows the event times.'}
                </p>
                {eventOutside && (
                  <p className="rf-warning" role="alert">
                    The event should start after you arrive and end before you leave.
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {estimate?.ok && (
          <p className="rf-estimate">
            <span className="rf-estimate-amount">Estimated rent {money(estimate.rent)}</span>
            <span>
              {estimate.breakdown.split('; ').slice(1).join(', ')}.
              {estimate.deposit ? ` Plus a ${money(estimate.deposit)} security deposit.` : ''} We
              confirm the price when we reply.
            </span>
          </p>
        )}
      </Step>

      <Step n={3} title="Anything else">
        <div className="rf-checks">
          <label className="check">
            <input
              type="checkbox"
              name="needsPA"
              checked={needsPA}
              onChange={(e) => setNeedsPA(e.target.checked)}
            />{' '}
            Use the PA system{paPrice ? ` (${money(paPrice)})` : ''}
          </label>
          <label className="check">
            <input
              type="checkbox"
              name="alcohol"
              checked={alcohol}
              onChange={(e) => setAlcohol(e.target.checked)}
            />{' '}
            Alcohol
          </label>
          {alcohol && (
            <p className="rf-notice">
              Events serving alcohol require an insurance rider.{' '}
              <a href={`mailto:${email}`}>Contact us</a> for more information.
            </p>
          )}
        </div>
        <label>
          Tell us about your event
          <textarea name="message" rows={4} maxLength={3000} />
        </label>
      </Step>

      <Step n={4} title="Your details">
        <div className="form-row">
          <label>
            <span className="label-text">
              Your name <span className="req">required</span>
            </span>
            <input name="name" required autoComplete="name" />
          </label>
          <label>
            Group or organization
            <input name="organization" autoComplete="organization" />
          </label>
        </div>
        <div className="form-row">
          <label>
            <span className="label-text">
              Email <span className="req">required</span>
            </span>
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <label>
            Phone
            <input name="phone" type="tel" autoComplete="tel" />
          </label>
        </div>
      </Step>

      <div className="rf-send">
        <Turnstile siteKey={siteKey} />
        {state.status === 'error' && (
          <p className="form-error" role="alert">
            {state.message}
          </p>
        )}
        <button type="submit" className="button" disabled={pending || timesWrong}>
          {pending ? 'Sending…' : 'Send rental request'}
        </button>
        <p className="form-note">
          Sending this form doesn&apos;t reserve the date. A board member will confirm availability
          with you.
        </p>
      </div>
    </form>
  )
}
