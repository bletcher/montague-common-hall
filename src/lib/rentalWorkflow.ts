/**
 * Small workflow facts about a rental, kept together in one JSON field (`workflow`) because the
 * rentals table is at the database's column limit (see tests/int/rentalColumns.int.spec.ts):
 * - which emails a scheduler has sent the renter, when and by whom, so nobody sends one twice;
 * - how the renter gets in: the lock box combination, or a key handed over in person.
 */
import type { ReplyKey } from './rentalReplies'

export type Access = 'lockbox' | 'key'
export type SentRecord = { at: string; by?: number; name?: string }
export type Workflow = { access: Access; sent: Partial<Record<ReplyKey, SentRecord>> }

const REPLIES: ReplyKey[] = ['available', 'taken', 'paperwork', 'before', 'thanks']

/** Reads the field as stored, ignoring anything unexpected. */
export function readWorkflow(value: unknown): Workflow {
  const v = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  const raw = v as { access?: unknown; sent?: unknown }
  const sent: Workflow['sent'] = {}
  if (raw.sent && typeof raw.sent === 'object') {
    for (const [k, r] of Object.entries(raw.sent as Record<string, unknown>)) {
      if (!REPLIES.includes(k as ReplyKey) || !r || typeof r !== 'object') continue
      const rec = r as Record<string, unknown>
      if (typeof rec.at !== 'string') continue
      sent[k as ReplyKey] = {
        at: rec.at,
        ...(typeof rec.by === 'number' ? { by: rec.by } : {}),
        ...(typeof rec.name === 'string' ? { name: rec.name } : {}),
      }
    }
  }
  return { access: raw.access === 'key' ? 'key' : 'lockbox', sent }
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
