'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'

import { submitMessage, subscribe, type FormState } from '@/app/(frontend)/actions'
import { keepFormOnSubmit, Turnstile } from './Turnstile'

const initial: FormState = { status: 'idle' }

export { RentalInquiryForm } from './RentalForm'

function Status({ state }: { state: FormState }) {
  if (state.status !== 'error') return null
  return (
    <p className="form-error" role="alert">
      {state.message}
    </p>
  )
}

export function ContactForm({ siteKey }: { siteKey: string }) {
  const [state, action, pending] = useActionState(submitMessage, initial)

  if (state.status === 'sent') {
    return (
      <div className="form-done" role="status">
        <h3>Thank you — your message is on its way.</h3>
        <p>A board member will reply by email.</p>
      </div>
    )
  }

  return (
    <form onSubmit={keepFormOnSubmit(action)} className="form">
      <div className="form-row">
        <label>
          <span className="label-text">
            Your name <span className="req">required</span>
          </span>
          <input name="name" required autoComplete="name" />
        </label>
        <label>
          <span className="label-text">
            Email <span className="req">required</span>
          </span>
          <input name="email" type="email" required autoComplete="email" />
        </label>
      </div>
      <label>
        Phone
        <input name="phone" type="tel" autoComplete="tel" />
      </label>
      <label>
        <span className="label-text">
          Message <span className="req">required</span>
        </span>
        <textarea name="message" rows={6} required maxLength={3000} />
      </label>
      <label className="check">
        <input type="checkbox" name="wantsNewsletter" /> Send me occasional news and event
        announcements
      </label>
      <Turnstile siteKey={siteKey} resetOn={state} />
      <Status state={state} />
      <button type="submit" className="button" disabled={pending}>
        {pending ? 'Sending…' : 'Send message'}
      </button>
      <p className="form-note">
        <Link href="/privacy">How we use your information</Link>
      </p>
    </form>
  )
}

export function SubscribeForm({ siteKey }: { siteKey: string }) {
  // A new key starts a fresh form, with a fresh spam check, for another address.
  const [round, setRound] = useState(0)
  return <SubscribeRound key={round} siteKey={siteKey} again={() => setRound((r) => r + 1)} />
}

function SubscribeRound({ siteKey, again }: { siteKey: string; again: () => void }) {
  const [state, action, pending] = useActionState(subscribe, initial)

  if (state.status === 'sent') {
    return (
      <p className="subscribe-done" role="status">
        You&apos;re on the list. Thank you! Want to do more?{' '}
        <Link href="/donate">Support the Hall</Link>{' '}
        <button type="button" className="subscribe-again" onClick={again}>
          Sign up another address
        </button>
      </p>
    )
  }

  return (
    <form action={action} className="subscribe">
      <label htmlFor="subscribe-email">Get news and event announcements by email</label>
      <div className="subscribe-row">
        <input
          id="subscribe-email"
          name="email"
          type="email"
          required
          placeholder="you@example.com"
          autoComplete="email"
        />
        <button type="submit" className="button button-small" disabled={pending}>
          {pending ? 'Adding…' : 'Sign up'}
        </button>
      </div>
      <Turnstile siteKey={siteKey} />
      <Status state={state} />
    </form>
  )
}
