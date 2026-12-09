'use client'

import { useActionState } from 'react'

import { submitChecklist } from '@/app/(frontend)/checklist/actions'
import type { FormState } from '@/app/(frontend)/actions'
import { ANSWERS } from '@/lib/renterChecklist'

const initial: FormState = { status: 'idle' }

/** The renter's checklist: each item Done or Doesn't apply, then anything that needs attention. */
export function RenterChecklistForm({
  rental,
  token,
  items,
  name,
  canSend,
}: {
  rental: number
  token: string
  items: string[]
  name: string
  canSend: boolean
}) {
  const [state, action, pending] = useActionState(submitChecklist, initial)

  if (state.status === 'sent') {
    return (
      <div className="form-done" role="status">
        <h3>Thank you, we have your checklist.</h3>
        <p>
          A board member checks the hall after each event; once that’s done, we settle your
          deposit. We hope to see you at the hall again.
        </p>
      </div>
    )
  }

  return (
    <form action={action} className="form cl-form">
      <input type="hidden" name="rental" value={rental} />
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="count" value={items.length} />
      <ol className="cl-items">
        {items.map((text, i) => (
          <li key={i}>
            <fieldset className="rf-yesno cl-item">
              <legend>{text}</legend>
              <div className="rf-switch">
                {ANSWERS.map((a) => (
                  <label key={a.value}>
                    <input type="radio" name={`item-${i}`} value={a.value} required />
                    <span>{a.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </li>
        ))}
      </ol>
      <label>
        Anything broken, or needing attention at the hall?
        <textarea name="notes" rows={4} maxLength={3000} />
      </label>
      <label>
        <span className="label-text">
          Your name <span className="req">required</span>
        </span>
        <input name="name" required defaultValue={name} autoComplete="name" />
      </label>
      {state.status === 'error' && (
        <p className="form-error" role="alert">
          {state.message}
        </p>
      )}
      <button type="submit" className="button" disabled={pending || !canSend}>
        {pending ? 'Sending…' : 'Send the checklist'}
      </button>
    </form>
  )
}
