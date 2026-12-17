'use client'

import { useAuth, useField, useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { eventTypes } from '@/lib/options'
import { alcoholPolicy } from '@/lib/rentalRules'
import { readWorkflow, sentLine } from '@/lib/rentalWorkflow'
import {
  gmailDraftLink,
  rentalReply,
  replyLabels,
  type ReplyContext,
  type ReplyKey,
  type ReplyTemplates,
} from '@/lib/rentalReplies'
import type { Rental, SiteSetting, User } from '@/payload-types'

import { useSetStage } from './useStage'

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })

type Lookups = {
  siteUrl: string
  /** The hall's own Google account (info@), which the replies are sent from. */
  hallEmail: string
  mailingAddress: string
  lockBoxCode?: string | null
  rentPaymentUrl?: string | null
  alcoholPolicy: string
  paVideoUrl?: string | null
  docs: ReplyContext['docs']
  /** The wording under Content → Rental emails. */
  templates: ReplyTemplates | null
}

/** Loaded once per page, however many steps show replies. */
let lookupsOnce: Promise<Lookups> | null = null

function loadLookups(): Promise<Lookups> {
  const get = <T,>(path: string): Promise<T> =>
    fetch(`/api/globals/${path}`, { credentials: 'include' }).then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json()
    })
  lookupsOnce ??= Promise.all([
    get<SiteSetting>('site-settings?depth=0'),
    get<Rental>('rentals?depth=1'),
    get<ReplyTemplates>('rental-emails?depth=0').catch((): null => null),
  ]).then(([settings, rentals, templates]) => {
    const doc = (pattern: RegExp) => {
      const d = rentals.documents?.find((x) => pattern.test(x.label))
      return d && typeof d.file === 'object' ? (d.file.url ?? undefined) : undefined
    }
    return {
      siteUrl: window.location.origin,
      hallEmail: settings.email,
      mailingAddress: settings.mailingAddress,
      lockBoxCode: settings.lockBoxCode,
      rentPaymentUrl: settings.rentPaymentUrl,
      alcoholPolicy: alcoholPolicy(settings.alcoholPolicy),
      paVideoUrl: rentals.paVideoUrl,
      docs: {
        agreement: doc(/agreement/i),
        checklist: doc(/checklist/i),
        heating: doc(/heating/i),
        cooling: doc(/cooling/i),
      },
      templates,
    }
  })
  lookupsOnce.catch(() => {
    lookupsOnce = null
  })
  return lookupsOnce
}

/** Schedulers and admins write to renters and move rentals along. */
export const useCanSchedule = () => {
  const { user } = useAuth<User>()
  return Boolean(user?.roleAdmin || user?.roleScheduler)
}

/**
 * Ready-written replies to the renter, shown in the step they belong to. "Draft in Gmail" opens
 * the reply as a new message from the hall's info@ account in Gmail, to edit and send there;
 * "Copy" puts it on the clipboard instead. Using a reply also fills in the record (stage, lock
 * box combination sent), to be kept with Save.
 *
 * `detailsChanged` says the date, times or rent have been edited but not saved: the rent is worked
 * out on saving, so a reply written now could have the old one.
 */
export function ReplyButtons({
  keys,
  intro,
  detailsChanged,
}: {
  keys: ReplyKey[]
  intro?: string
  detailsChanged?: boolean
}) {
  const { user } = useAuth<User>()
  const canReply = useCanSchedule()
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
      alcohol: Boolean(get('alcohol')),
      needsPA: Boolean(get('needsPA')),
      insuranceRiderReceived: Boolean(get('insuranceRiderReceived')),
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
      checklistUrl: (get('checklistLink') as string | null) ?? null,
    }
  })
  // Only step 1's emails change the stage.
  const setStage = useSetStage('reply')
  const codeSent = useField<string>({ path: 'lockBoxCodeSent' })
  const workflowField = useField<unknown>({ path: 'workflow' })
  const workflow = readWorkflow(workflowField.value)
  /** The reply just drafted or copied, waiting for "Yes, it's sent". */
  const [asking, setAsking] = useState<ReplyKey | null>(null)
  const [lookups, setLookups] = useState<Lookups | null>(null)
  const [note, setNote] = useState('')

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

  if (!canReply || !v.email || !v.day) return null
  if (!lookups) return <p className="rs-muted">{note || 'Loading the replies…'}</p>

  const context: ReplyContext = {
    ...v,
    eventTypeLabel: eventTypes.find((t) => t.value === v.eventType)?.label ?? 'event',
    mailingAddress: lookups.mailingAddress,
    lockBoxCode: lookups.lockBoxCode,
    rentPaymentUrl: lookups.rentPaymentUrl,
    access: workflow.access,
    alcoholPolicy: lookups.alcoholPolicy,
    paVideoUrl: lookups.paVideoUrl,
    siteUrl: lookups.siteUrl,
    docs: lookups.docs,
    signer: user?.name,
  }

  /** What sending a reply records on the rental (kept when the scheduler saves). */
  const record = (key: ReplyKey) => {
    if (key === 'available' && v.status === 'new') {
      setStage('replied')
      setNote('Marked as replied.')
    } else if (key === 'taken' && ['new', 'replied'].includes(v.status)) {
      setStage('declined')
      setNote('Marked as declined.')
    } else if (key === 'before' && !codeSent.value) {
      codeSent.setValue(`${today()}T12:00:00.000Z`)
      setNote('Before your event email marked as sent today.')
    }
    setAsking(key)
  }

  /** Keeps a note that the email went out, so nobody sends it again. */
  const markSent = (key: ReplyKey) => {
    workflowField.setValue({
      ...workflow,
      sent: {
        ...workflow.sent,
        [key]: { at: new Date().toISOString(), by: user?.id, name: user?.name ?? undefined },
      },
    })
    setAsking(null)
    setNote(`Noted that ${replyLabels[key]} was sent.`)
  }

  return (
    <div className="rs-replies">
      {intro && <p className="rs-text">{intro}</p>}
      {keys.map((key, i) => {
        const reply = rentalReply(key, context, lookups.templates)
        const needsCode = key === 'before' && workflow.access === 'lockbox' && !lookups.lockBoxCode
        const sent = sentLine(workflow.sent[key])
        return (
          <div key={key} className="rs-reply">
            <span className="rs-reply-name">{replyLabels[key]}</span>
            <a
              className={`btn btn--size-small ${i === 0 ? 'btn--style-primary' : 'btn--style-secondary'}`}
              href={needsCode ? undefined : gmailDraftLink(lookups.hallEmail, v.email, reply)}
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
              disabled={needsCode}
              onClick={async () => {
                await navigator.clipboard.writeText(`${reply.subject}\n\n${reply.body}`)
                record(key)
                setNote((n) => `${n ? `${n} ` : ''}Copied. Paste it into an email to ${v.email}.`)
              }}
            >
              Copy
            </button>
            {sent && (
              <span className="rs-sent" title="Check with whoever sent it before sending again">
                {sent}
              </span>
            )}
            {asking === key && (
              <span className="rs-ask">
                Did you send it?{' '}
                <button type="button" className="rs-link" onClick={() => markSent(key)}>
                  Yes, it’s sent
                </button>{' '}
                <button type="button" className="rs-link" onClick={() => setAsking(null)}>
                  Not yet
                </button>
              </span>
            )}
            {needsCode && (
              <p className="rs-muted rs-reply-note">
                Add the lock box combination under Site settings → Rentals first.
              </p>
            )}
          </div>
        )
      })}
      <p className="rs-muted">
        Gmail opens as {lookups.hallEmail} (sign in to it if asked).{' '}
        <strong>Check the From line shows {lookups.hallEmail} before you send.</strong>
        {detailsChanged &&
          ' You’ve changed the Details below but not saved them: save first, so the reply has them.'}
      </p>
      {note && (
        <p className="rs-note" role="status">
          {note}
        </p>
      )}
    </div>
  )
}
