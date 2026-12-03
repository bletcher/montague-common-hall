'use client'

import { useAuth, useField, useFormFields, useFormModified } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { eventTypes } from '@/lib/options'
import {
  gmailDraftLink,
  rentalReply,
  repliesForStage,
  replyLabels,
  type ReplyContext,
  type ReplyKey,
} from '@/lib/rentalReplies'
import type { Rental, SiteSetting, User } from '@/payload-types'

const ALL: ReplyKey[] = ['available', 'taken', 'paperwork', 'before', 'thanks']
const muted = { color: 'var(--theme-elevation-500)', fontSize: '0.85em' } as const
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })

type Lookups = {
  siteUrl: string
  /** The hall's own Google account (info@), which the replies are sent from. */
  hallEmail: string
  mailingAddress: string
  lockBoxCode?: string | null
  docs: ReplyContext['docs']
}

async function loadLookups(): Promise<Lookups> {
  const get = (path: string) =>
    fetch(`/api/globals/${path}`, { credentials: 'include' }).then((r) => r.json())
  const [settings, rentals] = (await Promise.all([
    get('site-settings?depth=0'),
    get('rentals?depth=1'),
  ])) as [SiteSetting, Rental]
  const doc = (pattern: RegExp) => {
    const d = rentals.documents?.find((x) => pattern.test(x.label))
    return d && typeof d.file === 'object' ? (d.file.url ?? undefined) : undefined
  }
  return {
    siteUrl: window.location.origin,
    hallEmail: settings.email,
    mailingAddress: settings.mailingAddress,
    lockBoxCode: settings.lockBoxCode,
    docs: {
      agreement: doc(/agreement/i),
      checklist: doc(/checklist/i),
      heating: doc(/heating/i),
      cooling: doc(/cooling/i),
    },
  }
}

/**
 * Ready-written replies to the renter, in the rental record's sidebar. "Draft in Gmail" opens the
 * reply as a new message from the hall's info@ account in Gmail, to edit and send there; "Copy"
 * puts it on the clipboard instead. Using a reply also fills in the record (stage, lock box
 * combination sent), to be kept with Save.
 */
export function RentalReplies() {
  const { user } = useAuth<User>()
  const modified = useFormModified()
  const v = useFormFields(([fields]) => {
    const get = (path: string) => fields[path]?.value as unknown
    return {
      name: String(get('name') ?? ''),
      email: String(get('email') ?? ''),
      eventType: String(get('eventType') ?? ''),
      status: String(get('status') ?? 'new'),
      day: String(get('bookedDate') || get('preferredDate') || '').slice(0, 10),
      start: (get('bookedStart') || get('startTime')) as string | undefined,
      end: (get('bookedEnd') || get('endTime')) as string | undefined,
      fullDay: Boolean(get('fullDay')),
      eventStart: (get('bookedEventStart') || get('eventStart')) as string | undefined,
      eventEnd: (get('bookedEventEnd') || get('eventEnd')) as string | undefined,
      rent: get('rentDue') as number | null,
      priceBreakdown: get('priceBreakdown') as string | null,
      priceByHand: Boolean(get('priceByHand')),
      deposit: get('depositDue') as number | null,
      agreementReceived: Boolean(get('agreementReceived')),
      rentReceived: Boolean(get('rentReceived')),
      depositReceived: Boolean(get('depositReceived')),
      keyReturned: Boolean(get('keyReturned')),
      checklistReturned: Boolean(get('checklistReturned')),
    }
  })
  const status = useField<string>({ path: 'status' })
  const codeSent = useField<string>({ path: 'lockBoxCodeSent' })
  const [lookups, setLookups] = useState<Lookups | null>(null)
  const [note, setNote] = useState('')
  const [showAll, setShowAll] = useState(false)

  const canReply = Boolean(user?.roleAdmin || user?.roleScheduler)
  useEffect(() => {
    if (!canReply) return
    let active = true
    loadLookups().then(
      (l) => active && setLookups(l),
      () => active && setNote('Could not load the rental documents. Reload the page to try again.'),
    )
    return () => {
      active = false
    }
  }, [canReply])

  if (!canReply) return null
  if (!v.email || !v.day) return null
  if (!lookups) {
    return <p style={muted}>{note || 'Loading the replies…'}</p>
  }

  const context: ReplyContext = {
    ...v,
    eventTypeLabel: eventTypes.find((t) => t.value === v.eventType)?.label ?? 'event',
    mailingAddress: lookups.mailingAddress,
    lockBoxCode: lookups.lockBoxCode,
    siteUrl: lookups.siteUrl,
    docs: lookups.docs,
    signer: user?.name,
  }

  const suggested = repliesForStage(v.status)
  const shown = showAll ? ALL : suggested

  /** What sending a reply records on the rental (kept when the scheduler saves). */
  const record = (key: ReplyKey) => {
    if (key === 'available' && v.status === 'new') {
      status.setValue('replied')
      setNote('Stage set to Replied. Click Save to keep it.')
    } else if (key === 'taken' && ['new', 'replied'].includes(v.status)) {
      status.setValue('declined')
      setNote('Stage set to Declined. Click Save to keep it.')
    } else if (key === 'before' && !codeSent.value) {
      codeSent.setValue(`${today()}T12:00:00.000Z`)
      setNote('Lock box combination marked as sent today. Click Save to keep it.')
    }
  }

  return (
    <div style={{ marginBottom: 'calc(var(--base) * 1.5)' }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>Reply to the renter</div>
      {modified && (
        <p style={{ ...muted, color: 'var(--theme-warning-800)' }}>
          You have unsaved changes. Save first if the reply should include them.
        </p>
      )}
      <p style={{ ...muted, margin: '0 0 6px' }}>
        “Draft in Gmail” asks Google for the {lookups.hallEmail} account (sign in to it if asked),
        then opens the reply ready to edit.{' '}
        <strong>Check the From line shows {lookups.hallEmail} before you send.</strong>
      </p>
      {shown.length === 0 && <p style={muted}>No reply is due at this stage.</p>}
      {shown.map((key) => {
        const reply = rentalReply(key, context)
        const needsCode = key === 'before' && !lookups.lockBoxCode
        return (
          <div
            key={key}
            style={{ padding: '6px 0', borderTop: '1px solid var(--theme-elevation-100)' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ flex: 1, minWidth: 120 }}>{replyLabels[key]}</span>
              <a
                className="btn btn--style-primary btn--size-small"
                style={{
                  margin: 0,
                  pointerEvents: needsCode ? 'none' : undefined,
                  opacity: needsCode ? 0.5 : 1,
                }}
                href={gmailDraftLink(lookups.hallEmail, v.email, reply)}
                target="_blank"
                rel="noreferrer"
                onClick={() => record(key)}
                aria-disabled={needsCode}
                title={`Opens a draft from ${lookups.hallEmail} in Gmail, to edit and send`}
              >
                Draft in Gmail
              </a>
              <button
                type="button"
                className="btn btn--style-secondary btn--size-small"
                style={{ margin: 0, opacity: needsCode ? 0.5 : 1 }}
                disabled={needsCode}
                onClick={async () => {
                  await navigator.clipboard.writeText(`${reply.subject}\n\n${reply.body}`)
                  record(key)
                  setNote((n) => `${n ? `${n} ` : ''}Copied. Paste it into an email to ${v.email}.`)
                }}
              >
                Copy
              </button>
            </div>
            {needsCode && (
              <p style={{ ...muted, margin: '4px 0 0' }}>
                Add the lock box combination under Site settings → Rentals first.
              </p>
            )}
          </div>
        )
      })}
      <button
        type="button"
        onClick={() => setShowAll((s) => !s)}
        style={{
          ...muted,
          background: 'none',
          border: 0,
          padding: 0,
          cursor: 'pointer',
          textDecoration: 'underline',
        }}
      >
        {showAll ? 'Show only the replies for this stage' : 'Show all replies'}
      </button>
      {note && <p style={{ ...muted, marginTop: 6 }}>{note}</p>}
    </div>
  )
}
