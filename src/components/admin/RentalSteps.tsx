'use client'

import {
  RenderFields,
  useAuth,
  useDocumentInfo,
  useField,
  useForm,
  useFormFields,
  useFormModified,
} from '@payloadcms/ui'
import type { ClientField } from 'payload'
import { useEffect, useId, useState, type ReactNode } from 'react'

import { CHECK_FAILED } from '@/lib/calendarCheck'
import { checkersOnDuty, dayAfter, monthLabel, monthOf, type Duty } from '@/lib/checkerDuty'
import { formatDay, formatTime } from '@/lib/confirmations'
import { eventTypes, spaces } from '@/lib/options'
import { hallToday } from '@/lib/rentalsPanel'
import {
  readHandlers,
  rentalProgress,
  sameValue,
  stepChanged,
  turnLabel,
  type Step,
  type StepHandlers,
  type StepKey,
} from '@/lib/rentalSteps'
import { listingLines, readListing } from '@/lib/rentalListing'
import { checkRentPaid } from '@/lib/rentalPrice'
import { FULL_DAY_HOURS } from '@/lib/rentalTimes'
import {
  CONDITIONS,
  hallCheckDone,
  readWorkflow,
  sentLine,
  type Access,
  type Condition,
  type HallCheck,
} from '@/lib/rentalWorkflow'
import { ANSWERS } from '@/lib/renterChecklist'
import type { RenterChecklist, User } from '@/payload-types'

import { CalendarButton } from './AddToCalendar'
import { ReplyButtons, useCanSchedule } from './RentalReplies'
import { useSetStage, useStageUnsaved } from './useStage'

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
      listing: readListing(get('listing')),
      rent: get('rentDue') as number | null,
      deposit: get('depositDue') as number | null,
      priceBreakdown: String(get('priceBreakdown') ?? ''),
      calendarCheck: readWorkflow(get('workflow')).calendarCheck ?? '',
      onCalendar: Boolean(get('onCalendar')),
      agreementReceived: get('agreementReceived'),
      rentReceived: get('rentReceived'),
      rentCheck: checkRentPaid({
        rentDue: get('rentDue') as number | null,
        priceByHand: Boolean(get('priceByHand')),
        agreedRent: get('agreedRent') as number | null,
        rentReceived: get('rentReceived'),
        rentAmountReceived: get('rentAmountReceived') as number | null,
      }),
      depositReceived: get('depositReceived'),
      lockBoxCodeSent: (get('lockBoxCodeSent') as string | null) ?? null,
      keyReturned: Boolean(get('keyReturned')),
      checklistReturned: Boolean(get('checklistReturned')),
      depositOutcome: (get('depositOutcome') as string | null) ?? null,
      hallCheck: readWorkflow(get('workflow')).hallCheck,
      checklistLink: (get('checklistLink') as string | null) ?? null,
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

/** The hall checker duty list (Board → Hall checker duty), loaded once a page. */
let dutyOnce: Promise<Duty> | null = null
const loadDuty = () => {
  dutyOnce ??= fetch('/api/globals/hall-checker-duty?depth=0', { credentials: 'include' }).then(
    (r) => (r.ok ? (r.json() as Promise<Duty>) : {}),
  )
  dutyOnce.catch(() => {
    dutyOnce = null
  })
  return dutyOnce
}

/** Who's on hall checker duty for the rental's month: their IDs, and their names as one line. */
function useCheckerOnDuty(day: string) {
  const [state, setState] = useState<{ ids: number[]; name: string | null } | null>(null)
  useEffect(() => {
    let active = true
    Promise.all([loadDuty(), loadBoard()]).then(
      ([duty, board]) => {
        const ids = checkersOnDuty(duty, day)
        const names = ids
          .map((id) => board.find((u) => u.id === id))
          .filter(Boolean)
          .map(nameOf)
        const name = names.length ? names.join(' and ').replace(/ and (?=.* and )/g, ', ') : null
        if (active) setState({ ids, name })
      },
      () => {},
    )
    return () => {
      active = false
    }
  }, [day])
  return state
}

/** The paperwork and the deposit are the treasurer's to record too. */
const TREASURER_STEPS: StepKey[] = ['paperwork', 'after']

/** Whether this board member can choose who handles a step (and so handle it themselves). */
const canHandle = (user: User | null | undefined, step: StepKey) =>
  Boolean(
    user?.roleAdmin ||
    user?.roleScheduler ||
    (TREASURER_STEPS.includes(step) && user?.roleTreasurer),
  )

/**
 * Puts the signed-in board member in Handled by for the step the rental is at, if no one was
 * chosen, so it's saved with their next Save. Not the hall check, which falls to the checker on
 * duty. Treated as already saved, so it doesn't ask to be saved by itself or flag the step as
 * changed; choosing someone else (or Nobody yet) in the step is an ordinary change.
 */
function useDefaultHandler(steps: Step[]) {
  const { user } = useAuth<User>()
  const { dispatchFields } = useForm()
  const field = useField<StepHandlers | null>({ path: 'stepHandlers' })
  const now = steps
    .filter((s) => s.state === 'now' && s.key !== 'check')
    .map((s) => s.key)
    .join(',')
  // The form loads its saved state just after the page's own code first runs (and again after each
  // save), so this waits a moment, and runs again whenever the value changes. It stops once
  // anything on the page has been changed, so that choosing Nobody yet sticks.
  const modified = useFormModified()
  const value = JSON.stringify(field.value ?? null)
  const initial = field.initialValue
  useEffect(() => {
    if (!user?.id || !now || modified) return
    const handlers = readHandlers(JSON.parse(value))
    const mine = (now.split(',') as StepKey[]).filter((k) => !handlers[k] && canHandle(user, k))
    if (!mine.length) return
    const withMe = (h: StepHandlers) => ({
      ...h,
      ...Object.fromEntries(mine.map((k) => [k, user.id])),
    })
    const timer = setTimeout(() =>
      dispatchFields({
        type: 'UPDATE',
        path: 'stepHandlers',
        value: withMe(handlers),
        initialValue: withMe(readHandlers(initial)),
      }),
    )
    return () => clearTimeout(timer)
  }, [user, now, value, modified, initial, dispatchFields])
}

/** A small "Handled by" choice in a step's heading. */
function HandlerPicker({ step, day }: { step: StepKey; day: string }) {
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

  const onDuty = useCheckerOnDuty(step === 'check' ? day : '')
  const handlers = readHandlers(field.value)
  const id = handlers[step] ?? null
  const treasurerToo = TREASURER_STEPS.includes(step)
  const isCheck = step === 'check'
  // The hall check falls to the checker on duty that month, unless someone else is chosen.
  const nobody = isCheck && onDuty?.name ? `On duty: ${onDuty.name}` : 'Nobody yet'
  const canEdit = canHandle(user, step)
  const chosen = board.find((u) => u.id === id)

  if (!canEdit) {
    if (id) return <span className="rs-handler">Handled by {nameOf(chosen)}</span>
    return isCheck && onDuty?.name ? <span className="rs-handler">{nobody}</span> : null
  }
  // Any board member can check the hall.
  const suits = (u: BoardMember) =>
    isCheck || u.roleAdmin || u.roleScheduler || (treasurerToo && u.roleTreasurer)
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
        <option value="">{nobody}</option>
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
function MoveBack({ from, to, children }: { from: StepKey; to: string; children: ReactNode }) {
  const setStage = useSetStage(from)
  return (
    <p className="rs-muted">
      <button type="button" className="rs-link" onClick={() => setStage(to)}>
        {children}
      </button>
    </p>
  )
}

/** Whether any of these fields differ from what's saved. */
const useUnsaved = (names: string[]) => {
  const changed = useFormFields(([fields]) =>
    names.some((n) => !sameValue(fields[n]?.initialValue, fields[n]?.value)),
  )
  return useFormModified() && changed
}

/** Whether this step (its fields, its emails, who handles it) has changes that aren't saved. */
function useStepUnsaved(step: StepKey | undefined, names: string[]) {
  const own = useUnsaved(names)
  const stage = useStageUnsaved(step ?? '')
  const modified = useFormModified()
  const shared = useFormFields(([fields]) =>
    step
      ? stepChanged(
          step,
          {
            stepHandlers: fields.stepHandlers?.initialValue,
            workflow: fields.workflow?.initialValue,
          },
          { stepHandlers: fields.stepHandlers?.value, workflow: fields.workflow?.value },
        )
      : false,
  )
  return own || (modified && (stage || shared))
}

/**
 * A reminder to save, with a Save button. Shown only in the part of the page that was changed, so
 * it's clear what hasn't been saved. (Save keeps every change on the page.)
 */
function SaveNow({ what }: { what: string }) {
  const { submit } = useForm()
  return (
    <div className="rs-save" role="status">
      <span>{what} changes that aren’t saved yet.</span>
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

/** Under the Board notes box: the reminder to save, when the notes have changed. */
export const UnsavedNotes = () =>
  useUnsaved(['boardNotes']) ? <SaveNow what="The notes have" /> : null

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

/** The details that replies are written from, and the rent is worked out from on saving. */
const PRICED = [
  'bookedDate',
  'bookedStart',
  'bookedEnd',
  'bookedEventStart',
  'bookedEventEnd',
  'fullDay',
  'needsPA',
  'alcohol',
  'spaces',
  'depositDue',
  'priceByHand',
  'agreedRent',
]

/** Says whether the rent that came in is the agreed rent, and what to do if it isn't. */
function RentCheckNote({ r }: { r: Rental }) {
  const check = r.rentCheck
  if (!check) return null
  if (check.result === 'match') return <p className="rs-sent-line">{check.text}.</p>
  if (check.result === 'no-amount') {
    return (
      <p className="rs-sent-line rs-sent-line--none">
        Fill in the rent’s <strong>Amount</strong> too, so it can be checked against the agreed rent
        ({money(check.due)}).
      </p>
    )
  }
  return (
    <div className="rs-callout rs-callout--warn" role="status">
      <strong>{check.text}.</strong> First check the amount below is what came in.{' '}
      {check.result === 'short'
        ? 'If it is, ask the renter for the rest, then change the amount to the total.'
        : 'If it is, refund the extra, then change the amount to what the Hall kept.'}{' '}
      If a different rent was agreed, set it by hand in <DetailsLink>Details</DetailsLink>.
    </div>
  )
}

/** The instructions and buttons for each step, above its fields. */
function StepGuide({ step, r }: { step: Step; r: Rental }) {
  const canSchedule = useCanSchedule()
  const setStage = useSetStage(step.key)
  const stageUnsaved = useStageUnsaved(step.key)
  const detailsChanged = useUnsaved(PRICED)
  const workflowField = useField<unknown>({ path: 'workflow' })
  const wf = readWorkflow(workflowField.value)
  const setAccess = (access: Access) => workflowField.setValue({ ...wf, access })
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
          <ListingQuote r={r} />
          {canSchedule && r.status !== 'declined' && (
            <ReplyButtons
              keys={['available', 'taken']}
              detailsChanged={detailsChanged}
              intro="If the date is free, send Date available. It gives the rent and how to pay it, the deposit, a link to the agreement and where to bring everything. If it isn’t, send Date taken."
            />
          )}
          <p className="rs-muted">
            Changing the times, or setting the rent by hand? Do it in{' '}
            <DetailsLink>Details</DetailsLink> and save before you reply, so the reply has it.
          </p>
          {canSchedule && r.status === 'replied' && (
            <MoveBack from="reply" to="new">
              Not replied after all? Move the rental back to this step.
            </MoveBack>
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
                  setStage('held')
                  setNote('Date held. Save, then put it on the calendar in step 3.')
                }}
              >
                They said yes: hold the date
              </button>
              <button
                type="button"
                className="btn btn--style-secondary btn--size-small"
                onClick={() => {
                  setStage('declined')
                  setNote('Marked as withdrawn. Save to keep it.')
                }}
              >
                They said no
              </button>
            </div>
          )}
          {note && stageUnsaved && (
            <p className="rs-note" role="status">
              {note}
            </p>
          )}
          {canSchedule && r.status === 'held' && (
            <MoveBack from="yes" to="replied">
              Not held after all? Move the rental back to this step.
            </MoveBack>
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
            {r.isPublic &&
              ' For a public event, the description starts with what the renter wrote for the calendar and the tickets. Tidy it in Details first if it needs it.'}
          </p>
          <ListingQuote r={r} />
        </>
      )
    case 'paperwork':
      return (
        <>
          <p className="rs-text">
            The renter pays the rent online or by check, returns the signed agreement (by email, or
            on paper), and brings or mails a separate deposit check. Fill in the date each one
            arrives. When all three are in, the rental is confirmed by itself.
          </p>
          <p className="rs-text">
            Online payments show in the Hall’s Zeffy account, not here. Renters type the amount
            themselves, so fill in exactly what came in: it’s checked against the agreed rent
            {money(r.rent) ? ` (${money(r.rent)})` : ''}.
          </p>
          <RentCheckNote r={r} />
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
              detailsChanged={detailsChanged}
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
              ? `About a week before the event, send the Before your event email. It asks them to reply to arrange the key handover, says where the key goes back (the dropbox inside the fence at 17 Main Street), and has the heating or cooling instructions and the renter’s link to the online checklist.`
              : 'About a week before the event, send the Before your event email. It has the lock box combination, the heating or cooling instructions and the renter’s link to the online checklist.'}
          </p>
          {r.onCalendar && ['confirmed', 'after'].includes(r.status) && (
            <p className="rs-text">
              It’s confirmed, so open the event in Google Calendar and delete “(hold)” from its
              title, if you haven’t already.
            </p>
          )}
          {canSchedule && <ReplyButtons keys={['before']} detailsChanged={detailsChanged} />}
        </>
      )
    case 'check':
      return <HallCheckForm r={r} />
    case 'after':
      return (
        <>
          <p className="rs-text">
            After the event, tick each item as it’s done. The renter fills in the checklist online,
            from the link in the Before your event and Thank you emails, and it’s ticked by itself
            when they do. When the key, the checklist and the deposit are all done, the rental
            closes by itself.
          </p>
          <ChecklistAnswers r={r} />
          <DepositReady r={r} />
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

/** What a public event's renter wrote for the calendar, and the tickets. */
function ListingQuote({ r }: { r: Rental }) {
  const lines = r.isPublic ? listingLines(r.listing) : []
  if (!lines.length) return null
  return (
    <figure className="rs-quote">
      <figcaption>For the public calendar:</figcaption>
      <blockquote>{lines.join('\n\n')}</blockquote>
    </figure>
  )
}

/** Step 6: the hall checker's report, the morning after the event. Kept with the rental's Save. */
function HallCheckForm({ r }: { r: Rental }) {
  const { user } = useAuth<User>()
  const field = useField<unknown>({ path: 'workflow' })
  const wf = readWorkflow(field.value)
  const check: HallCheck = wf.hallCheck ?? {}
  const onDuty = useCheckerOnDuty(r.day)
  const handlers = readHandlers(useField<StepHandlers | null>({ path: 'stepHandlers' }).value)
  // Schedulers, and the rental's checker: whoever handles step 6, or else whoever is on duty.
  const checkers = handlers.check ? [handlers.check] : (onDuty?.ids ?? [])
  const canCheck = Boolean(
    user?.roleAdmin || user?.roleScheduler || (user && checkers.includes(user.id)),
  )
  const set = (patch: Partial<HallCheck>) =>
    field.setValue({ ...wf, hallCheck: { ...check, ...patch } })
  const month = monthOf(r.day)
  const from = r.day ? formatDay(dayAfter(r.day)) : null

  return (
    <>
      <p className="rs-text">
        The morning after the event{from ? ` (${from})` : ''}, the hall checker looks over the hall
        and records how it was left. The deposit goes back only once they’ve said it’s OK.
      </p>
      {month && onDuty && (
        <p className="rs-muted">
          {onDuty.name
            ? onDuty.ids.length > 1
              ? `${onDuty.name} are on hall checker duty for ${monthLabel(month)}, and are emailed the morning after the event unless they’ve turned that off. Only one of them needs to check.`
              : `${onDuty.name} is on hall checker duty for ${monthLabel(month)}, and is emailed the morning after the event unless they’ve turned that off.`
            : `No one is on hall checker duty for ${monthLabel(month)}. Choose someone under Board → Hall checker duty, or in Handled by above.`}
        </p>
      )}
      {wf.checkerNotified && (
        <p className="rs-muted">
          The checker was emailed {sentLine({ at: wf.checkerNotified })?.slice(5)}.
        </p>
      )}
      <fieldset className="rs-access rs-condition" disabled={!canCheck}>
        <legend>How was the hall left?</legend>
        {CONDITIONS.map((c) => (
          <label key={c.value}>
            <input
              type="radio"
              name="rs-condition"
              checked={check.condition === c.value}
              onChange={() => set({ condition: c.value as Condition })}
            />{' '}
            {c.label}
          </label>
        ))}
      </fieldset>
      <label className="rs-field">
        <span>What did you find?</span>
        <textarea
          rows={3}
          value={check.notes ?? ''}
          disabled={!canCheck}
          placeholder="Anything broken, left behind or not cleaned"
          onChange={(e) => set({ notes: e.target.value })}
        />
      </label>
      <label className="rs-check">
        <input
          type="checkbox"
          checked={Boolean(check.approved)}
          disabled={!canCheck || !check.condition}
          onChange={(e) => set({ approved: e.target.checked })}
        />{' '}
        OK to return the deposit
      </label>
      {check.at && (
        <p className="rs-muted">
          Recorded {sentLine({ at: check.at, name: check.name })?.slice(5)}.
        </p>
      )}
      {!canCheck && (
        <p className="rs-muted">
          Only the hall checker on duty (or whoever handles this step) and schedulers can record the
          hall check.
        </p>
      )}
    </>
  )
}

/** What the renter sent from the online checklist, for step 7. */
function ChecklistAnswers({ r }: { r: Rental }) {
  const { id } = useDocumentInfo()
  const [sent, setSent] = useState<RenterChecklist | null | undefined>(undefined)
  useEffect(() => {
    if (!id) return
    let active = true
    fetch(`/api/renter-checklists?where[rental][equals]=${id}&limit=1&depth=0`, {
      credentials: 'include',
    })
      .then((res) => res.json() as Promise<{ docs?: RenterChecklist[] }>)
      .then((j) => active && setSent(j.docs?.[0] ?? null))
      .catch(() => active && setSent(null))
    return () => {
      active = false
    }
  }, [id])

  if (sent === undefined) return null
  if (!sent) {
    return (
      <p className="rs-muted">
        The renter hasn’t filled in the online checklist yet.
        {r.checklistLink && (
          <>
            {' '}
            Their private link:{' '}
            <a href={r.checklistLink} target="_blank" rel="noreferrer">
              {r.checklistLink}
            </a>
          </>
        )}
      </p>
    )
  }
  const label = (a: string) => ANSWERS.find((x) => x.value === a)?.label ?? a
  return (
    <figure className="rs-quote rs-checklist">
      <figcaption>
        Checklist from {sent.name}, {sentLine({ at: sent.submittedAt })?.slice(5)}:
      </figcaption>
      <ul>
        {(sent.items ?? []).map((item, i) => (
          <li key={item.id ?? i} className={item.answer === 'na' ? 'rs-na' : undefined}>
            <strong>{label(item.answer)}</strong> {item.text}
          </li>
        ))}
      </ul>
      {sent.notes ? (
        <blockquote>
          <strong>Anything broken or needing attention:</strong> {sent.notes}
        </blockquote>
      ) : (
        <p className="rs-muted">Nothing reported broken or needing attention.</p>
      )}
    </figure>
  )
}

/** Says what's still needed before the deposit can be settled. */
function DepositReady({ r }: { r: Rental }) {
  if (r.depositOutcome) return null
  const done = hallCheckDone(r.hallCheck)
  const missing = [
    !done && 'the hall check (step 6)',
    done && !r.hallCheck?.approved && 'the hall checker’s OK',
    !r.checklistReturned && 'the renter’s checklist',
  ].filter(Boolean)
  if (missing.length === 0) {
    return (
      <p className="rs-sent-line">
        The hall check and the checklist are in: the deposit can be settled.
      </p>
    )
  }
  return (
    <p className="rs-sent-line rs-sent-line--none">
      The deposit goes back once these are in: {missing.join(', ')}.
      {done &&
        !r.hallCheck?.approved &&
        ' Without the checker’s OK, it can only be kept, in part or in full.'}
    </p>
  )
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
 * Request a date form, that opens to show what to do and the step's own fields. The step the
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

  const unsaved = useStepUnsaved(key, names)
  const rentIsOff =
    key === 'paperwork' && (r.rentCheck?.result === 'short' || r.rentCheck?.result === 'over')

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
    step?.n === 7 ? 'rs-step--last' : '',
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
              {rentIsOff && <span className="rs-error">Check the rent amount</span>}
              {hasError && <span className="rs-error">Needs fixing</span>}
            </button>
            {step && <HandlerPicker step={step.key} day={r.day} />}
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
          </div>
          {/* Outside the fold, so a change made in a step that's then closed still shows. */}
          {unsaved && <SaveNow what={step ? 'This step has' : 'These details have'} />}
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
  const setStatus = useSetStage('overview')
  const stageUnsaved = useStageUnsaved('overview')
  const modified = useFormModified()
  const progress = rentalProgress(r, hallToday())
  useDefaultHandler(progress.steps)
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
      {modified && stageUnsaved && <SaveNow what="You have" />}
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
