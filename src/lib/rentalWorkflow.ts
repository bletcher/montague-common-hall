/**
 * Small workflow facts about a rental, kept together in one JSON field (`workflow`) because the
 * rentals table is at the database's column limit (see tests/int/rentalColumns.int.spec.ts):
 * - which emails a scheduler has sent the renter, when and by whom, so nobody sends one twice;
 * - how the renter gets in: the lock box combination, or a key handed over in person;
 * - the hall checker's report, the day after the event;
 * - when the checker was emailed about it (by the daily job), so it happens once;
 * - what the hall calendar had on the day when the request came in (src/lib/calendarCheck).
 */
import type { ReplyKey } from './rentalReplies'

export type Access = 'lockbox' | 'key'
export type SentRecord = { at: string; by?: number; name?: string }

export type Condition = 'good' | 'fair' | 'bad'
export const CONDITIONS: { value: Condition; label: string }[] = [
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'bad', label: 'Bad' },
]

/** The hall checker's report. Done once the condition is chosen. */
export type HallCheck = {
  condition?: Condition
  notes?: string
  /** The checker is happy for the deposit to go back. */
  approved?: boolean
  /** When it was recorded, and by whom. */
  at?: string
  by?: number
  name?: string
}

export type Workflow = {
  access: Access
  sent: Partial<Record<ReplyKey, SentRecord>>
  hallCheck?: HallCheck
  /** When the day-after email went to the checker (ISO). */
  checkerNotified?: string
  /** What the hall calendar has that day, in words: written only by the rental's save hook. */
  calendarCheck?: string
}

const REPLIES: ReplyKey[] = ['available', 'taken', 'paperwork', 'before', 'thanks']

const isObject = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === 'object' && !Array.isArray(v)

function readSent(value: unknown): Workflow['sent'] {
  const sent: Workflow['sent'] = {}
  if (!isObject(value)) return sent
  for (const [k, rec] of Object.entries(value)) {
    if (!REPLIES.includes(k as ReplyKey) || !isObject(rec) || typeof rec.at !== 'string') continue
    sent[k as ReplyKey] = {
      at: rec.at,
      ...(typeof rec.by === 'number' ? { by: rec.by } : {}),
      ...(typeof rec.name === 'string' ? { name: rec.name } : {}),
    }
  }
  return sent
}

function readHallCheck(value: unknown): HallCheck | undefined {
  if (!isObject(value)) return undefined
  const check: HallCheck = {}
  if (CONDITIONS.some((c) => c.value === value.condition))
    check.condition = value.condition as Condition
  if (typeof value.notes === 'string' && value.notes.trim())
    check.notes = value.notes.slice(0, 5000)
  if (typeof value.approved === 'boolean') check.approved = value.approved
  if (typeof value.at === 'string') check.at = value.at
  if (typeof value.by === 'number') check.by = value.by
  if (typeof value.name === 'string') check.name = value.name
  return Object.keys(check).length ? check : undefined
}

/** Reads the field as stored, ignoring anything unexpected. */
export function readWorkflow(value: unknown): Workflow {
  const raw = isObject(value) ? value : {}
  const hallCheck = readHallCheck(raw.hallCheck)
  return {
    access: raw.access === 'key' ? 'key' : 'lockbox',
    sent: readSent(raw.sent),
    ...(hallCheck ? { hallCheck } : {}),
    ...(typeof raw.checkerNotified === 'string' ? { checkerNotified: raw.checkerNotified } : {}),
    ...(typeof raw.calendarCheck === 'string' ? { calendarCheck: raw.calendarCheck } : {}),
  }
}

/** The parts of the workflow field that differ between two versions of it. */
export function workflowChanges(
  before: unknown,
  after: unknown,
): { sent: ReplyKey[]; access: boolean; hallCheck: boolean } {
  const a = readWorkflow(before)
  const b = readWorkflow(after)
  const differ = (x: unknown, y: unknown) => JSON.stringify(x) !== JSON.stringify(y)
  return {
    sent: REPLIES.filter((k) => differ(a.sent[k], b.sent[k])),
    access: a.access !== b.access,
    hallCheck: differ(a.hallCheck, b.hallCheck),
  }
}

/** The hall check is done once the checker has said what condition the hall was in. */
export const hallCheckDone = (check?: HallCheck) => Boolean(check?.condition)

/** "Good, OK to return the deposit" */
export function hallCheckSummary(check?: HallCheck): string | undefined {
  if (!check?.condition) return undefined
  const label = CONDITIONS.find((c) => c.value === check.condition)?.label
  return `${label}, ${check.approved ? 'OK to return the deposit' : 'not OK to return the deposit'}`
}

/**
 * What a save keeps, when the rental page sends the field back: the page may have been open a
 * while, so emails noted as sent and a hall check recorded elsewhere in the meantime are kept
 * (neither can be removed from the page), and so are the daily job's record of the checker's
 * email and the calendar check (both written only on the server). Who saves decides what changes: the hall check only if they `mayCheck` (schedulers, and
 * the rental's hall checker), the rest only if they `mayEditRest` (schedulers and the treasurer).
 */
export function mergeWorkflow(
  before: unknown,
  incoming: unknown,
  opts: {
    mayCheck?: boolean
    mayEditRest?: boolean
    user?: { id: number; name?: string | null }
  } = {},
): Workflow {
  const { mayCheck = true, mayEditRest = true } = opts
  const was = readWorkflow(before)
  const now = readWorkflow(incoming)
  const merged: Workflow = mayEditRest ? { ...now, sent: { ...was.sent, ...now.sent } } : { ...was }
  merged.hallCheck = mayCheck ? (now.hallCheck ?? was.hallCheck) : was.hallCheck
  if (was.checkerNotified) merged.checkerNotified = was.checkerNotified
  // Written only by the save hook, never by the page.
  if (was.calendarCheck) merged.calendarCheck = was.calendarCheck
  else delete merged.calendarCheck
  if (!merged.hallCheck) delete merged.hallCheck
  // A new or changed report is stamped with who recorded it and when.
  const changed = (a?: HallCheck, b?: HallCheck) =>
    a?.condition !== b?.condition || a?.notes !== b?.notes || a?.approved !== b?.approved
  if (merged.hallCheck && changed(was.hallCheck, merged.hallCheck) && opts.user) {
    merged.hallCheck = {
      ...merged.hallCheck,
      at: new Date().toISOString(),
      by: opts.user.id,
      ...(opts.user.name ? { name: opts.user.name } : {}),
    }
  }
  return merged
}

/** "Sent Dec 8 by Ann Board" */
export function sentLine(r: SentRecord | undefined): string | null {
  if (!r) return null
  const d = new Date(r.at)
  if (Number.isNaN(d.getTime())) return null
  const day = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'America/New_York',
  })
  return `Sent ${day}${r.name ? ` by ${r.name}` : ''}`
}

/** Where a key handed over in person goes back. */
export const KEY_RETURN =
  'Return the key to the dropbox on the inside of the fence at 17 Main Street, Montague.'
