/**
 * The seven steps a rental goes through, and where a rental is among them, for the
 * rental record in the admin. Pure (no React, no database), so it can be tested.
 */
import { formatDay as panelDay } from './rentalsPanel'
import type { ReplyKey } from './rentalReplies'
import { hallCheckDone, hallCheckSummary, workflowChanges, type HallCheck } from './rentalWorkflow'

export type StepKey = 'reply' | 'yes' | 'calendar' | 'paperwork' | 'lockbox' | 'check' | 'after'
export type StepState = 'done' | 'now' | 'later'
/** Whose move it is at the current step: the scheduler's, or nobody's until something happens. */
export type Turn = 'you' | 'renter' | 'wait'

export const STEPS: { key: StepKey; title: string }[] = [
  { key: 'reply', title: 'Check the date and reply' },
  { key: 'yes', title: 'Hold the date when they say yes' },
  { key: 'calendar', title: 'Put the hold on the calendar' },
  { key: 'paperwork', title: 'Collect the agreement, rent and deposit' },
  { key: 'lockbox', title: 'Lock box combination or key' },
  { key: 'after', title: 'Checklist and key' },
  { key: 'check', title: 'Check the hall and settle the deposit' },
]

/** What happened to the deposit check, in a few words. */
export const DEPOSIT_OUTCOMES: Record<string, string> = {
  destroyed: 'check destroyed',
  returned: 'check mailed back',
  'part-kept': 'part kept',
  kept: 'kept in full',
}

/**
 * Who handled each step, by user ID, kept together in one field (stepHandlers) because the
 * rentals table is at the database's column limit (see tests/int/rentalColumns.int.spec.ts).
 */
export type StepHandlers = Partial<Record<StepKey, number>>

/** Reads stepHandlers as stored, ignoring anything that isn't a step and a user ID. */
export function readHandlers(value: unknown): StepHandlers {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(
      ([k, v]) => STEPS.some((s) => s.key === k) && typeof v === 'number' && v > 0,
    ),
  ) as StepHandlers
}

/** The step each email to the renter is sent from. */
const STEP_OF_REPLY: Record<ReplyKey, StepKey> = {
  available: 'reply',
  taken: 'reply',
  paperwork: 'paperwork',
  before: 'lockbox',
  thanks: 'after',
}

/** Whether two field values are the same, counting every kind of empty (and unticked) as one. */
export function sameValue(a: unknown, b: unknown): boolean {
  const key = (v: unknown) =>
    v === undefined || v === null || v === '' || v === false ? '' : JSON.stringify(v)
  return key(a) === key(b)
}

type Shared = { stepHandlers?: unknown; workflow?: unknown }

/**
 * Whether a step's share of the fields the steps have in common (who handled it, the emails sent
 * from it, how the renter gets in, the hall check) has changed. Its own fields, and the stage,
 * are looked at separately.
 */
export function stepChanged(step: StepKey, saved: Shared, now: Shared): boolean {
  if (readHandlers(saved.stepHandlers)[step] !== readHandlers(now.stepHandlers)[step]) return true
  const { sent, access, hallCheck } = workflowChanges(saved.workflow, now.workflow)
  return (
    sent.some((k) => STEP_OF_REPLY[k] === step) ||
    (step === 'lockbox' && access) ||
    (step === 'check' && hallCheck)
  )
}

/**
 * Who is handling a rental now: whoever is down for the current step, or else the last person
 * to handle an earlier one.
 */
export function currentHandler<T>(
  progress: Progress,
  handlers: Partial<Record<StepKey, T | null | undefined>>,
): T | null {
  const upTo = progress.current
    ? STEPS.findIndex((s) => s.key === progress.current)
    : STEPS.length - 1
  for (let i = upTo; i >= 0; i--) {
    const who = handlers[STEPS[i].key]
    if (who) return who
  }
  return null
}

export type StepValues = {
  status: string
  /** YYYY-MM-DD: the booked date (or the requested one). */
  day: string
  onCalendar?: boolean | null
  agreementReceived?: unknown
  rentReceived?: unknown
  depositReceived?: unknown
  lockBoxCodeSent?: string | null
  keyReturned?: boolean | null
  checklistReturned?: boolean | null
  depositOutcome?: string | null
  /** The hall checker's report (workflow.hallCheck). */
  hallCheck?: HallCheck
}

export type Step = {
  key: StepKey
  n: number
  title: string
  state: StepState
  /** For the current step: whose move it is. */
  turn?: Turn
  /** A few words on how the step stands, e.g. "2 of 3 in". */
  summary?: string
}

export type Progress = {
  /** The step to work on next, or null when the rental is closed or declined. */
  current: StepKey | null
  steps: Step[]
  /** Closed or declined: the whole rental is finished. */
  finished?: 'closed' | 'declined'
}

/** A week before the event is the time to send the lock box combination. */
export const LOCKBOX_DAYS_BEFORE = 7

const DAY = 86_400_000
const dayNumber = (iso: string) =>
  Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY
const shift = (day: string, n: number) =>
  new Date((dayNumber(day) + n) * DAY).toISOString().slice(0, 10)

const AFTER_REPLY = ['replied', 'held', 'confirmed', 'after', 'closed']
const HELD = ['held', 'confirmed', 'after', 'closed']
const CONFIRMED = ['confirmed', 'after', 'closed']

export function rentalProgress(v: StepValues, today: string): Progress {
  const status = v.status || 'new'
  const hasDay = /^\d{4}-\d{2}-\d{2}/.test(v.day)
  const when = (day: string) => panelDay(day, today)
  const paperwork = [v.agreementReceived, v.rentReceived, v.depositReceived].filter(Boolean).length
  const returned = [v.keyReturned, v.checklistReturned].filter(Boolean).length
  const eventPassed = hasDay && dayNumber(v.day) < dayNumber(today)
  const checked = hallCheckDone(v.hallCheck)
  const deposit = v.depositOutcome ? DEPOSIT_OUTCOMES[v.depositOutcome] : undefined

  const done: Record<StepKey, boolean> = {
    reply: AFTER_REPLY.includes(status),
    yes: HELD.includes(status),
    calendar: Boolean(v.onCalendar),
    paperwork: CONFIRMED.includes(status) || paperwork === 3,
    lockbox: Boolean(v.lockBoxCodeSent),
    after: status === 'closed' || returned === 2,
    check: status === 'closed' || (checked && Boolean(v.depositOutcome)),
  }
  const summaries: Record<StepKey, string | undefined> = {
    reply: done.reply ? 'Replied' : undefined,
    yes: done.yes ? 'Date held' : undefined,
    calendar: done.calendar ? 'On the calendar' : undefined,
    paperwork: done.paperwork ? 'Agreement, rent and deposit in' : `${paperwork} of 3 in`,
    lockbox: v.lockBoxCodeSent ? `Sent ${when(v.lockBoxCodeSent.slice(0, 10))}` : undefined,
    after: done.after ? 'Key and checklist in' : returned ? `${returned} of 2 in` : undefined,
    check:
      [hallCheckSummary(v.hallCheck), deposit && `deposit ${deposit}`].filter(Boolean).join('; ') ||
      (hasDay ? `The day after, ${when(shift(v.day, 1))}` : undefined),
  }
  if (!done.after && !returned && hasDay) summaries.after = `On ${when(v.day)}`

  const finished = status === 'closed' ? 'closed' : status === 'declined' ? 'declined' : undefined
  const current = finished ? null : (STEPS.find((s) => !done[s.key])?.key ?? null)

  let turn: Turn = 'you'
  if (current === 'yes' || (current === 'paperwork' && status === 'held')) turn = 'renter'
  if (current === 'lockbox' && hasDay) {
    const from = shift(v.day, -LOCKBOX_DAYS_BEFORE)
    if (dayNumber(from) > dayNumber(today)) {
      turn = 'wait'
      summaries.lockbox = `From ${when(from)}, a week before the event`
    }
  }
  // The key and checklist come back after the event, and the hall is checked the day after.
  if (current === 'after' && hasDay && !eventPassed && status !== 'after') {
    turn = 'wait'
    summaries.after = `On ${when(v.day)}`
  }
  if (current === 'check' && hasDay && !eventPassed) turn = 'wait'
  // Once the event is over, the hall check is due too, even while the key or the checklist is
  // still to come, so the checker finds it open.
  const checkDueToo = current === 'after' && eventPassed && !checked
  if (finished === 'declined') {
    summaries.reply = 'Declined or withdrawn'
  }

  const at = current ? STEPS.findIndex((s) => s.key === current) : -1
  return {
    current,
    finished,
    steps: STEPS.map((s, i) => ({
      ...s,
      n: i + 1,
      state:
        finished === 'declined'
          ? i === 0
            ? 'done'
            : 'later'
          : done[s.key] || finished
            ? 'done'
            : i === at || (s.key === 'check' && checkDueToo)
              ? 'now'
              : 'later',
      ...(i === at ? { turn } : s.key === 'check' && checkDueToo ? { turn: 'you' as Turn } : {}),
      summary: summaries[s.key],
    })),
  }
}

/** What the pill beside the current step says. */
export const turnLabel: Record<Turn, string> = {
  you: 'Your turn',
  renter: 'Waiting for the renter',
  wait: 'Not yet',
}
