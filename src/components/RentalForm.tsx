'use client'

import Link from 'next/link'
import { useActionState, useState, type ReactNode } from 'react'

import { submitRentalInquiry, type FormState } from '@/app/(frontend)/actions'
import { formatTime } from '@/lib/confirmations'
import { EVENT_TITLE_MAX, eventTypes } from '@/lib/options'
import { LIMITS } from '@/lib/rentalListing'
import { rentalPrice, seasonFor, type Rates } from '@/lib/rentalPrice'
import {
  CLEANUP_CHOICES,
  DEFAULT_PREP,
  FULL_DAY,
  FULL_DAY_HOURS,
  hallTimes,
  PREP_CHOICES,
  prepLabel,
  QUIET_RULE,
} from '@/lib/rentalTimes'
import { HallCalendarDay } from './HallCalendarDay'
import { keepFormOnSubmit, Turnstile } from './Turnstile'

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
/** "3 hours", "2 hours 45 minutes". */
const hoursBetween = (a: string, b: string) => {
  const total = toMinutes(b) - toMinutes(a)
  const h = Math.floor(total / 60)
  const m = total % 60
  return [h && `${h} ${h === 1 ? 'hour' : 'hours'}`, m && `${m} minutes`].filter(Boolean).join(' ')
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
 * A question answered No or Yes, starting at No: two radio buttons drawn as one switch, so the
 * answer is always visible and never set by a stray click.
 */
function YesNo({
  name,
  question,
  detail,
  value,
  onChange,
}: {
  name: string
  question: string
  detail?: string
  value: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <fieldset className="rf-yesno">
      <legend>
        {question}
        {detail && <span className="rf-yesno-detail">{detail}</span>}
      </legend>
      <div className="rf-switch">
        {(['no', 'yes'] as const).map((v) => (
          <label key={v}>
            <input
              type="radio"
              name={name}
              value={v}
              checked={value === (v === 'yes')}
              onChange={() => onChange(v === 'yes')}
            />
            <span>{v === 'yes' ? 'Yes' : 'No'}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function PrepSelect({
  label,
  name,
  value,
  onChange,
  choices = PREP_CHOICES,
}: {
  label: string
  name: string
  value: number
  onChange: (value: number) => void
  choices?: readonly number[]
}) {
  return (
    <label>
      {label}
      <select name={name} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {choices.map((m) => (
          <option key={m} value={m}>
            {prepLabel(m)}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * The renter's time in the hall, to scale: setup, the event, cleanup. Each part is named with
 * its times underneath, so the bar never has to fit words into a sliver.
 */
function TimeBar({
  arrive,
  eventStart,
  eventEnd,
  leave,
}: {
  arrive: string
  eventStart: string
  eventEnd: string
  leave: string
}) {
  const parts = [
    { key: 'setup', label: 'Setup', from: arrive, to: eventStart },
    { key: 'event', label: 'Event', from: eventStart, to: eventEnd },
    { key: 'cleanup', label: 'Cleanup', from: eventEnd, to: leave },
  ].filter((p) => toMinutes(p.to) > toMinutes(p.from))
  return (
    <div className="rf-bar">
      <div className="rf-bar-track" aria-hidden="true">
        {parts.map((p) => (
          <span
            key={p.key}
            className={`rf-bar-part rf-bar-${p.key}`}
            style={{ flexGrow: toMinutes(p.to) - toMinutes(p.from) }}
          />
        ))}
      </div>
      <div className="rf-bar-ends" aria-hidden="true">
        <span>Arrive {short(arrive)}</span>
        <span>Leave {short(leave)}</span>
      </div>
      <ul className="rf-bar-key">
        {parts.map((p) => (
          <li key={p.key} className={`rf-key rf-key-${p.key}`}>
            <strong>{p.label}</strong> {short(p.from)} to {short(p.to)}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function RentalInquiryForm({
  siteKey,
  email,
  rates,
  maxAttendance,
  alcoholPolicy,
}: {
  siteKey: string
  email: string
  rates: Rates
  /** The most people allowed in the hall (Site settings → Rentals). */
  maxAttendance: number
  /** Shown when the renter says alcohol will be served (Site settings → Rentals). */
  alcoholPolicy: string
}) {
  const [state, action, pending] = useActionState(submitRentalInquiry, initial)
  const [audience, setAudience] = useState<'private' | 'public'>('private')
  const [eventType, setEventType] = useState('')
  const [length, setLength] = useState<'hourly' | 'full'>('hourly')
  const [day, setDay] = useState('')
  const [needsPA, setNeedsPA] = useState(false)
  const [alcohol, setAlcohol] = useState(false)
  const [tickets, setTickets] = useState(false)

  // The event starts at 7 pm and, until its end is changed by hand, lasts two hours. The renter
  // arrives half an hour before to set up and leaves half an hour after to clean up, unless they
  // choose otherwise.
  const [eventStart, setEventStart] = useState('19:00')
  const [endChosen, setEventEnd] = useState<string>()
  const [setup, setSetup] = useState(DEFAULT_PREP)
  const [cleanup, setCleanup] = useState(DEFAULT_PREP)
  // A private party is never open to the public, so the form doesn't ask who it's for.
  const privateParty = eventType === 'private-party'
  const isPublic = audience === 'public' && !privateParty
  const eventEnd = endChosen ?? later(eventStart, 2)
  const hall = hallTimes(eventStart, eventEnd, setup, cleanup)
  const arrive = hall.ok ? hall.arrive : eventStart
  const leave = hall.ok ? hall.leave : eventEnd

  const fullDay = length === 'full'
  const timesWrong = !fullDay && !hall.ok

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
    <form onSubmit={keepFormOnSubmit(action)} className="form rental-form">
      <Step n={1} title="Your event">
        <label>
          <span className="label-text">
            Event title <span className="req">required</span>
          </span>
          <input
            name="eventTitle"
            required
            maxLength={EVENT_TITLE_MAX}
            autoComplete="off"
            placeholder="For example, Winter Contra Dance, or Sam’s 40th birthday"
          />
          <span className="rf-hint rf-field-note">
            A public event is listed on the hall calendar under this title. A private one shows
            there only as “Private event.”
          </span>
        </label>
        <div className="form-row">
          <label>
            <span className="label-text">
              Type of event <span className="req">required</span>
            </span>
            <select
              name="eventType"
              required
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
            >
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
            <span className="label-text">
              Expected attendance <span className="rf-hint">up to {maxAttendance}</span>
            </span>
            <input
              name="attendance"
              type="number"
              min={1}
              max={maxAttendance}
              inputMode="numeric"
            />
          </label>
        </div>
        {!privateParty && (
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
              detail="Listed on the hall calendar with its title and times."
            />
          </fieldset>
        )}
        {isPublic && (
          <fieldset className="rf-public">
            <legend>For the hall calendar</legend>
            <p className="rf-public-note">
              Everything in this box goes on the public hall calendar, for anyone to see.
            </p>
            <label>
              <span className="label-text">
                About your event{' '}
                <span className="rf-hint">optional, up to {LIMITS.calendarNote} characters</span>
              </span>
              <textarea
                name="calendarNote"
                rows={3}
                maxLength={LIMITS.calendarNote}
                placeholder="What should people know? For example, who is performing, or who it’s for."
              />
            </label>
            <YesNo
              name="sellsTickets"
              question="Will you sell tickets?"
              value={tickets}
              onChange={setTickets}
            />
            {tickets && (
              <div className="form-row">
                <label>
                  <span className="label-text">Ticket price</span>
                  <input
                    name="ticketPrice"
                    maxLength={LIMITS.ticketPrice}
                    placeholder="For example, $15, $10 students"
                  />
                </label>
                <label>
                  <span className="label-text">
                    Where to buy them <span className="rf-hint">a web address</span>
                  </span>
                  <input
                    name="ticketUrl"
                    type="text"
                    inputMode="url"
                    maxLength={LIMITS.ticketUrl}
                    placeholder="https://"
                  />
                </label>
              </div>
            )}
          </fieldset>
        )}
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
            start={fullDay ? FULL_DAY.from : arrive}
            end={fullDay ? FULL_DAY.to : leave}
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
            detail={`The hall is yours from ${FULL_DAY_HOURS}. ${QUIET_RULE}`}
          />
        </fieldset>
        {!season && rates.seasons && rates.seasons.length > 1 && (
          <p className="form-note">Rates depend on the season. Choose a date to see yours.</p>
        )}

        {!fullDay && (
          <div className="rf-times">
            <div className="form-row">
              <TimeSelect
                label="Event starts"
                name="eventStart"
                value={eventStart}
                onChange={setEventStart}
              />
              <TimeSelect
                label="Event ends"
                name="eventEnd"
                value={eventEnd}
                onChange={setEventEnd}
              />
            </div>
            <div className="form-row">
              <PrepSelect
                label="Setup before the event"
                name="setupMinutes"
                value={setup}
                onChange={setSetup}
              />
              <PrepSelect
                label="Cleanup after the event"
                name="cleanupMinutes"
                value={cleanup}
                onChange={setCleanup}
                choices={CLEANUP_CHOICES}
              />
            </div>
            {!hall.ok ? (
              <p className="rf-warning" role="alert">
                {hall.problem === 'order'
                  ? 'The event has to end after it starts.'
                  : 'Cleanup would run past midnight. Choose an earlier end or less cleanup time.'}
              </p>
            ) : (
              <>
                <TimeBar
                  arrive={arrive}
                  eventStart={eventStart}
                  eventEnd={eventEnd}
                  leave={leave}
                />
                <p className="rf-summary">
                  You have the hall from {formatTime(arrive)} to {formatTime(leave)},{' '}
                  {hoursBetween(arrive, leave)} in all. The rent covers setup and cleanup.{' '}
                  {isPublic
                    ? `The hall calendar lists your event from ${short(eventStart)} to ${short(eventEnd)}, and notes that the hall is in use from ${short(arrive)} to ${short(leave)}.`
                    : `The hall calendar shows “Private event” from ${short(arrive)} to ${short(leave)}.`}
                </p>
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
          <YesNo
            name="needsPA"
            question="Will you use the PA system?"
            detail={paPrice ? `${money(paPrice)} extra` : undefined}
            value={needsPA}
            onChange={setNeedsPA}
          />
          <YesNo
            name="alcohol"
            question="Will alcohol be served?"
            value={alcohol}
            onChange={setAlcohol}
          />
          {alcohol && (
            <p className="rf-notice">
              {alcoholPolicy} <a href={`mailto:${email}`}>Contact us</a> with any questions.
            </p>
          )}
        </div>
        <label>
          <span className="label-text">
            Notes for the board <span className="rf-hint">only the board sees these</span>
          </span>
          <textarea
            name="message"
            rows={4}
            maxLength={3000}
            placeholder="Questions, or anything we should know to get the hall ready"
          />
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
            <span className="label-text">
              Phone <span className="req">required</span>
            </span>
            <input name="phone" type="tel" required autoComplete="tel" />
          </label>
        </div>
      </Step>

      <div className="rf-send">
        <Turnstile siteKey={siteKey} resetOn={state} />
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
