'use client'

import {
  RenderFields,
  useAuth,
  useField,
  useForm,
  useFormFields,
  useFormModified,
} from '@payloadcms/ui'
import type { ClientField } from 'payload'
import { useEffect, useId, useState, type ReactNode } from 'react'

import { CHECK_FAILED } from '@/lib/calendarCheck'
import { formatDay, formatTime } from '@/lib/confirmations'
import { eventTypes, spaces } from '@/lib/options'
import { hallToday } from '@/lib/rentalsPanel'
import {
  readHandlers,
  rentalProgress,
  turnLabel,
  type Step,
  type StepHandlers,
  type StepKey,
} from '@/lib/rentalSteps'
import { FULL_DAY_HOURS } from '@/lib/rentalTimes'
import { readWorkflow, sentLine, type Access } from '@/lib/rentalWorkflow'
import type { User } from '@/payload-types'

import { CalendarButton } from './AddToCalendar'
import { ReplyButtons, useCanSchedule } from './RentalReplies'

/** Opens a section of the rental (a step, or Details) from elsewhere on the page. */
const OPEN = 'rental-section:open'
const openSection = (id: string) => window.dispatchEvent(new CustomEvent(OPEN, { detail: id }))

const money = (n?: number | null) =>
  typeof n === 'number' ? `$${Number.isInteger(n) ? n : n.toFixed(2)}` : null
const time = (t?: unknown) => (typeof t === 'string' && t ? formatTime(t) || t : '')
const span = (a?: unknown, b?: unknown) => (time(a) && time(b) ? `${time(a)} to ${time(b)}` : '')

/** The rental as the steps need it, read from the form so it follows unsaved changes. */
function useRental() {
  return useFormFields(([fields]) => {
    const get = (path: string) => fields[path]?.value as unknown
    return {
      status: String(get('status') ?? 'new'),
      day: String(get('bookedDate') || get('preferredDate') || '').slice(0, 10),
      fullDay: Boolean(get('fullDay')),
      hallFrom: get('bookedStart') || get('startTime'),
      hallTo: get('bookedEnd') || get('endTime'),
      eventFrom: get('bookedEventStart') || get('eventStart'),
      eventTo: get('bookedEventEnd') || get('eventEnd'),
      eventType: String(get('eventType') ?? ''),
      isPublic: Boolean(get('isPublic')),
      attendance: get('attendance') as number | null,
      spaces: (get('spaces') as string[] | null) ?? [],
      needsPA: Boolean(get('needsPA')),
      alcohol: Boolean(get('alcohol')),
      insuranceRiderReceived: Boolean(get('insuranceRiderReceived')),
      message: String(get('message') ?? '').trim(),
      rent: get('rentDue') as number | null,
      deposit: get('depositDue') as number | null,
      priceBreakdown: String(get('priceBreakdown') ?? ''),
      calendarCheck: String(get('calendarCheck') ?? ''),
      onCalendar: Boolean(get('onCalendar')),
      agreementReceived: get('agreementReceived'),
      rentReceived: get('rentReceived'),
      depositReceived: get('depositReceived'),
      lockBoxCodeSent: (get('lockBoxCodeSent') as string | null) ?? null,
      keyReturned: Boolean(get('keyReturned')),
      checklistReturned: Boolean(get('checklistReturned')),
      depositOutcome: (get('depositOutcome') as string | null) ?? null,
    }
  })
}
type Rental = ReturnType<typeof useRental>

/** For fields the steps show in their own way (the stage, who handled each step). */
export const NotShown = (): null => null

type BoardMember = Pick<
  User,
  'id' | 'name' | 'email' | 'roleAdmin' | 'roleScheduler' | 'roleTreasurer'
>
let boardOnce: Promise<BoardMember[]> | null = null
const loadBoard = () => {
  boardOnce ??= fetch(
    '/api/users?limit=200&depth=0&sort=name&select[name]=true&select[email]=true&select[roleAdmin]=true&select[roleScheduler]=true&select[roleTreasurer]=true',
    { credentials: 'include' },
  )
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json() as Promise<{ docs: BoardMember[] }>
    })
    .then((j) => j.docs)
  boardOnce.catch(() => {
    boardOnce = null
  })
  return boardOnce
}
const nameOf = (u?: BoardMember) => u?.name || u?.email || 'someone'

/** The paperwork and the deposit are the treasurer's to record too. */
const TREASURER_STEPS: StepKey[] = ['paperwork', 'after']

/** A small "Handled by" choice in a step's heading. */
function HandlerPicker({ step }: { step: StepKey }) {
  const { user } = useAuth<User>()
  const field = useField<StepHandlers | null>({ path: 'stepHandlers' })
  const [board, setBoard] = useState<BoardMember[]>([])
  useEffect(() => {
    let active = true
    loadBoard().then(
      (b) => active && setBoard(b),
      () => {},
    )
    return () => {
      active = false
    }
  }, [])

  const handlers = readHandlers(field.value)
  const id = handlers[step] ?? null
  const treasurerToo = TREASURER_STEPS.includes(step)
  const canEdit = Boolean(
    user?.roleAdmin || user?.roleScheduler || (treasurerToo && user?.roleTreasurer),
  )
  const chosen = board.find((u) => u.id === id)

  if (!canEdit) {
    return id ? <span className="rs-handler">Handled by {nameOf(chosen)}</span> : null
  }
  const suits = (u: BoardMember) =>
    u.roleAdmin || u.roleScheduler || (treasurerToo && u.roleTreasurer)
  const choices = board.some(suits) ? board.filter((u) => suits(u) || u.id === id) : board
  return (
    <label className="rs-handler">
      <span>Handled by</span>
      <select
        value={id ?? ''}
        onChange={(e) => {
          const next = { ...handlers }
          if (e.target.value) next[step] = Number(e.target.value)
          else delete next[step]
          field.setValue(next)
        }}
      >
        <option value="">Nobody yet</option>
        {id && !chosen && <option value={id}>Loading…</option>}
        {choices.map((u) => (
          <option key={u.id} value={u.id}>
            {nameOf(u)}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Moves the rental back a stage, to undo a button pressed by mistake. */
function MoveBack({ to, children }: { to: string; children: ReactNode }) {
  const status = useField<string>({ path: 'status' })
  return (
    <p className="rs-muted">
      <button type="button" className="rs-link" onClick={() => status.setValue(to)}>
        {children}
      </button>
    </p>
  )
}

/** A Save button beside the steps, shown while there are unsaved changes. */
function SaveNow() {
  const modified = useFormModified()
  const { submit } = useForm()
  if (!modified) return null
  return (
    <div className="rs-save" role="status">
      <span>You have changes that aren’t saved yet.</span>
      <button
        type="button"
        className="btn btn--style-primary btn--size-small"
        onClick={() => void submit()}
      >
        Save
      </button>
    </div>
  )
}

function DetailsLink({ children }: { children: ReactNode }) {
  return (
    <button type="button" className="rs-link" onClick={() => openSection('details-booking')}>
      {children}
    </button>
  )
}

/** What the hall calendar has that day, said plainly. */
function CalendarDay({ text }: { text: string }) {
  if (!text) {
    return (
      <div className="rs-callout">
        <strong>The hall calendar hasn’t been checked yet.</strong> It’s checked when you save.
      </div>
    )
  }
  const failed = text.startsWith(CHECK_FAILED)
  const clash = text.includes('(overlaps)')
  const free = text.startsWith('Nothing on the hall calendar')
  return (
    <div
      className={`rs-callout ${clash || failed ? 'rs-callout--warn' : free ? 'rs-callout--ok' : ''}`}
    >
      <strong>
        {clash
          ? 'Something on the hall calendar overlaps these times.'
          : failed
            ? 'The hall calendar couldn’t be checked.'
            : free
              ? 'The hall calendar is free that day.'
              : 'Other things are on the hall calendar that day, but nothing overlaps.'}
      </strong>{' '}
      {failed ? (
        <>
          Look at the{' '}
          <a href="/calendar" target="_blank" rel="noreferrer">
            hall calendar
          </a>{' '}
          yourself before replying.
        </>
      ) : (
        !free && text
      )}
    </div>
  )
}

/** The instructions and buttons for each step, above its fields. */
function StepGuide({ step, r }: { step: Step; r: Rental }) {
  const canSchedule = useCanSchedule()
  const status = useField<string>({ path: 'status' })
  const workflowField = useField<unknown>({ path: 'workflow' })
  const wf = readWorkflow(workflowField.value)
  const setAccess = (access: Access) => workflowField.setValue({ ...wf, access })
  const modified = useFormModified()
  const [note, setNote] = useState('')

  switch (step.key) {
    case 'reply':
      return (
        <>
          <CalendarDay text={r.calendarCheck} />
          {r.message && (
            <figure className="rs-quote">
              <figcaption>They wrote:</figcaption>
              <blockquote>{r.message}</blockquote>
            </figure>
          )}
          {canSchedule && r.status !== 'declined' && (
            <ReplyButtons
              keys={['available', 'taken']}
              intro="If the date is free, send Date available. It gives the rent, the deposit, a link to the agreement and where to mail the checks. If it isn’t, send Date taken."
            />
          )}
          <p className="rs-muted">
            Changing the times, or setting the rent by hand? Do it in{' '}
            <DetailsLink>Details</DetailsLink> and save before you reply, so the reply has it.
          </p>
          {canSchedule && r.status === 'replied' && (
            <MoveBack to="new">Not replied after all? Move the rental back to this step.</MoveBack>
          )}
        </>
      )
    case 'yes':
      return (
        <>
          <p className={`rs-sent-line${wf.sent.available ? '' : ' rs-sent-line--none'}`}>
            {wf.sent.available
              ? `Date available email: ${sentLine(wf.sent.available)}. No need to send it again.`
              : 'No Date available email has been noted as sent yet. Send it from step 1.'}
          </p>
          <p className="rs-text">
            Wait for the renter to answer. When they say yes, hold the date. If they’ve changed the
            date or times, change them in <DetailsLink>Details</DetailsLink> first.
          </p>
          {canSchedule && ['new', 'replied'].includes(r.status) && (
            <div className="rs-buttons">
              <button
                type="button"
                className="btn btn--style-primary btn--size-small"
                onClick={() => {
                  status.setValue('held')
                  setNote('Date held. Save, then put it on the calendar in step 3.')
                }}
              >
                They said yes: hold the date
              </button>
              <button
                type="button"
                className="btn btn--style-secondary btn--size-small"
                onClick={() => {
                  status.setValue('declined')
                  setNote('Marked as withdrawn. Save to keep it.')
                }}
              >
                They said no
              </button>
            </div>
          )}
          {note && modified && (
            <p className="rs-note" role="status">
              {note}
            </p>
          )}
          {canSchedule && r.status === 'held' && (
            <MoveBack to="replied">Not held after all? Move the rental back to this step.</MoveBack>
          )}
        </>
      )
    case 'calendar':
      return (
        <>
          <CalendarButton />
          <p className="rs-muted">
            Private events are titled “Private event”, never with the renter’s name: the calendar is
            public.
          </p>
        </>
      )
    case 'paperwork':
      return (
        <>
          <p className="rs-text">
            The renter mails the signed agreement and two checks: the rent and the deposit. Fill in
            the date each one arrives. When all three are in, the rental is confirmed by itself.
          </p>
          {r.alcohol && (
            <p className={r.insuranceRiderReceived ? 'rs-text' : 'rs-sent-line rs-sent-line--none'}>
              {r.insuranceRiderReceived
                ? 'Alcohol insurance rider received.'
                : 'They’re serving alcohol: also wait for a copy of their insurance rider, and tick Alcohol insurance rider received below when it comes.'}
            </p>
          )}
          {canSchedule && ['held', 'replied'].includes(r.status) && (
            <ReplyButtons
              keys={['paperwork']}
              intro="Something slow to arrive? The reminder lists only what’s still missing."
            />
          )}
        </>
      )
    case 'lockbox':
      return (
        <>
          <fieldset className="rs-access">
            <legend>How will they get in?</legend>
            <label>
              <input
                type="radio"
                name="rs-access"
                checked={wf.access === 'lockbox'}
                disabled={!canSchedule}
                onChange={() => setAccess('lockbox')}
              />{' '}
              Lock box combination, by email
            </label>
            <label>
              <input
                type="radio"
                name="rs-access"
                checked={wf.access === 'key'}
                disabled={!canSchedule}
                onChange={() => setAccess('key')}
              />{' '}
              A board member hands them the key
            </label>
          </fieldset>
          <p className="rs-text">
            {wf.access === 'key'
              ? `About a week before the event, send the Before your event email. It asks them to reply to arrange the key handover, says where the key goes back (the dropbox inside the fence at 17 Main Street), and has the heating or cooling instructions and the renter checklist.`
              : 'About a week before the event, send the Before your event email. It has the lock box combination, the heating or cooling instructions and the renter checklist.'}
          </p>
          {r.onCalendar && ['confirmed', 'after'].includes(r.status) && (
            <p className="rs-text">
              It’s confirmed, so open the event in Google Calendar and delete “(hold)” from its
              title, if you haven’t already.
            </p>
          )}
          {canSchedule && <ReplyButtons keys={['before']} />}
        </>
      )
    case 'after':
      return (
        <>
          <p className="rs-text">
            After the event, tick each item as it’s done. When the key, the checklist and the
            deposit are all done, the rental closes by itself.
          </p>
          {canSchedule && ['confirmed', 'after'].includes(r.status) && (
            <ReplyButtons
              keys={['thanks']}
              intro="The Thank you email asks only for whatever hasn’t come back yet."
            />
          )}
        </>
      )
  }
}

/** The names of the fields inside a section, to open it when one of them has an error. */
const namesIn = (fields: ClientField[] = []): string[] =>
  fields.flatMap((f) =>
    'name' in f && f.name
      ? [f.name]
      : 'fields' in f && Array.isArray(f.fields)
        ? namesIn(f.fields as ClientField[])
        : [],
  )

type SectionProps = {
  /** A numbered step… */
  step?: StepKey
  /** …or a section of Details, by id. */
  details?: string
  /** The first Details section carries the Details heading. */
  first?: boolean
  field?: { label?: unknown; fields?: ClientField[]; admin?: { description?: unknown } }
  indexPath?: string
  parentPath?: string
  parentSchemaPath?: string
  permissions?: unknown
  readOnly?: boolean
}

/**
 * One step of a rental (or one section of its Details): a numbered heading like the steps of the
 * Rent the Hall form, that opens to show what to do and the step's own fields. The step the
 * rental is at is open and marked; finished steps fold away to a line.
 */
export function RentalSection(props: SectionProps) {
  const { step: key, details, first, field, indexPath, parentPath, parentSchemaPath } = props
  const r = useRental()
  const progress = rentalProgress(r, hallToday())
  const step = key ? progress.steps.find((s) => s.key === key) : undefined
  const id = key ?? details ?? 'section'
  const bodyId = useId()

  const names = namesIn(field?.fields)
  const hasError = useFormFields(([fields]) => names.some((n) => fields[n]?.valid === false))

  const isNow = step?.state === 'now'
  const [open, setOpen] = useState(isNow)
  // Open the step the rental has reached (e.g. after a save moves it on), and any section with
  // a field that needs fixing.
  const [seen, setSeen] = useState({ isNow, hasError })
  if (seen.isNow !== isNow || seen.hasError !== hasError) {
    setSeen({ isNow, hasError })
    if ((isNow && !seen.isNow) || (hasError && !seen.hasError)) setOpen(true)
  }
  useEffect(() => {
    const onOpen = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) return
      setOpen(true)
      requestAnimationFrame(() =>
        document.getElementById(`rs-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      )
    }
    window.addEventListener(OPEN, onOpen)
    return () => window.removeEventListener(OPEN, onOpen)
  }, [id])

  const title = step?.title ?? (typeof field?.label === 'string' ? field.label : '')
  const fieldsHere = field?.fields?.length ? (
    <RenderFields
      fields={field.fields}
      margins="small"
      parentIndexPath={indexPath ?? ''}
      parentPath={parentPath ?? ''}
      parentSchemaPath={parentSchemaPath ?? ''}
      permissions={props.permissions as never}
      readOnly={props.readOnly}
    />
  ) : null

  const classes = [
    'rs-section',
    step ? `rs-step rs-step--${step.state}` : 'rs-details',
    step?.turn ? `rs-turn--${step.turn}` : '',
    step?.n === 6 ? 'rs-step--last' : '',
    open ? 'rs-open' : '',
    hasError ? 'rs-has-error' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      {first && <h3 className="rs-details-heading">Details</h3>}
      <section className={classes} id={`rs-${id}`} aria-label={title}>
        {step && (
          <span className="rs-num" aria-hidden="true">
            {step.state === 'done' ? '✓' : step.n}
          </span>
        )}
        <div className="rs-panel">
          <div className="rs-head-row">
            <button
              type="button"
              className="rs-head"
              aria-expanded={open}
              aria-controls={bodyId}
              onClick={() => setOpen((o) => !o)}
            >
              <span className="rs-title">
                {step && <span className="rs-visually-hidden">Step {step.n}: </span>}
                {title}
              </span>
              {step?.turn && <span className="rs-pill">{turnLabel[step.turn]}</span>}
              {step?.summary && <span className="rs-summary">{step.summary}</span>}
              {step?.state === 'done' && <span className="rs-visually-hidden">(done)</span>}
              {hasError && <span className="rs-error">Needs fixing</span>}
            </button>
            {step && <HandlerPicker step={step.key} />}
            <button
              type="button"
              className="rs-toggle"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => setOpen((o) => !o)}
            >
              <span className="rs-chevron" />
            </button>
          </div>
          <div className="rs-body" id={bodyId} hidden={!open}>
            {step && <StepGuide step={step} r={r} />}
            {typeof field?.admin?.description === 'string' && (
              <p className="rs-muted">{field.admin.description}</p>
            )}
            {fieldsHere}
            {open && <SaveNow />}
          </div>
        </div>
      </section>
    </>
  )
}

/**
 * The top of a rental: the booking in plain words, and whether the rental is finished. The steps
 * follow it.
 */
export function RentalOverview() {
  const r = useRental()
  const canSchedule = useCanSchedule()
  const status = useField<string>({ path: 'status' })
  const [changed, setChanged] = useState(false)
  const setStatus = (to: string) => {
    status.setValue(to)
    setChanged(true)
  }
  const progress = rentalProgress(r, hallToday())
  const type = eventTypes.find((t) => t.value === r.eventType)?.label
  const asked = [
    ...r.spaces.map((s) => spaces.find((x) => x.value === s)?.label ?? s),
    r.needsPA && 'The PA system',
    r.alcohol && 'Alcohol (needs an insurance rider)',
  ].filter(Boolean) as string[]
  const hall = r.fullDay ? `Full day, ${FULL_DAY_HOURS}` : span(r.hallFrom, r.hallTo)
  const event = r.fullDay ? '' : span(r.eventFrom, r.eventTo)

  return (
    <div className="rs-overview">
      {progress.finished === 'closed' && (
        <p className="rs-banner rs-banner--done">
          <strong>All done.</strong> This rental is closed.
        </p>
      )}
      {progress.finished === 'declined' && (
        <div className="rs-banner">
          <strong>Declined or withdrawn.</strong>{' '}
          {r.onCalendar ? 'Take it off the calendar (below).' : 'Nothing more to do.'}{' '}
          {canSchedule && (
            <button type="button" className="rs-link" onClick={() => setStatus('new')}>
              Take it up again
            </button>
          )}
        </div>
      )}
      {progress.finished === 'declined' && r.onCalendar && <OffTheCalendar day={r.day} />}
      <dl className="rs-glance">
        <div>
          <dt>When</dt>
          <dd>
            <strong>{r.day ? formatDay(r.day) : 'No date yet'}</strong>
            {hall && <span>Hall: {hall}</span>}
            {event && <span>Event: {event}</span>}
          </dd>
        </div>
        <div>
          <dt>Event</dt>
          <dd>
            <strong>{type ?? 'Not given'}</strong>
            <span>{r.isPublic ? 'Open to the public' : 'Private'}</span>
            {typeof r.attendance === 'number' && <span>About {r.attendance} people</span>}
          </dd>
        </div>
        <div>
          <dt>Asked for</dt>
          <dd>
            {asked.length ? asked.map((a) => <span key={a}>{a}</span>) : <span>Nothing extra</span>}
          </dd>
        </div>
        <div>
          <dt>Rent</dt>
          <dd>
            <strong>{money(r.rent) ?? 'Not worked out'}</strong>
            {money(r.deposit) && <span>Deposit {money(r.deposit)}</span>}
            {r.priceBreakdown && <span className="rs-muted">{r.priceBreakdown}</span>}
          </dd>
        </div>
      </dl>
      <p className="rs-glance-foot">
        <DetailsLink>Change the date, times, rent or request</DetailsLink>
        {canSchedule && !progress.finished && (
          <button type="button" className="rs-link" onClick={() => setStatus('declined')}>
            The renter withdrew, or we said no
          </button>
        )}
      </p>
      {changed && <SaveNow />}
    </div>
  )
}

/**
 * A declined or withdrawn rental that was put on the Google Calendar: the website can't delete
 * calendar entries, so this says where to delete it and records that it's gone.
 */
function OffTheCalendar({ day }: { day: string }) {
  const canSchedule = useCanSchedule()
  const onCalendar = useField<boolean>({ path: 'onCalendar' })
  const [account, setAccount] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    fetch('/api/globals/site-settings?depth=0', { credentials: 'include' })
      .then((res) => res.json() as Promise<{ googleCalendarId?: string | null }>)
      .then((s) => active && setAccount(s.googleCalendarId ?? null))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  const [y, m, d] = day.split('-').map(Number)
  const dayView = `https://calendar.google.com/calendar/r/day/${y}/${m}/${d}`
  const href = account?.includes('@')
    ? `https://accounts.google.com/AccountChooser?Email=${encodeURIComponent(account)}&continue=${encodeURIComponent(`${dayView}?authuser=${encodeURIComponent(account)}`)}`
    : dayView
  return (
    <div className="rs-banner rs-banner--warn">
      <p>
        <strong>It’s still on the Google Calendar,</strong> so the website’s calendar still shows
        it. Open that day in the hall’s calendar, click the entry and delete it.
      </p>
      {canSchedule && (
        <div className="rs-buttons">
          <a
            className="btn btn--style-primary btn--size-small"
            href={href}
            target="_blank"
            rel="noreferrer"
          >
            Open the calendar on {formatDay(day)}
          </a>
          <button
            type="button"
            className="btn btn--style-secondary btn--size-small"
            onClick={() => onCalendar.setValue(false)}
          >
            It’s off the calendar
          </button>
        </div>
      )}
      <p className="rs-muted">Then click Save.</p>
    </div>
  )
}
