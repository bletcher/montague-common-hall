'use client'

import {
  Button,
  CheckboxInput,
  DefaultEditView,
  Gutter,
  TextInput,
  toast,
  useAuth,
  useConfig,
  useDocumentInfo,
  useDocumentTitle,
  useStepNav,
} from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import type { DocumentViewClientProps } from 'payload'
import { formatAdminURL } from 'payload/shared'
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'

import { boardRoles, ROLES_HELP, type RoleName } from '@/lib/boardRoles'
import { INVITE_DAYS } from '@/lib/passwordReset'
import type { User } from '@/payload-types'

type Answer = {
  id?: number
  emailed?: boolean
  errors?: { message?: string; data?: { errors?: { message?: string }[] } }[]
}

async function post(url: string, body?: object): Promise<Answer> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    })
    const answer = (await res.json()) as Answer
    return res.ok || answer.errors ? answer : { errors: [{}] }
  } catch {
    return { errors: [{}] }
  }
}
const problem = (a: Answer) =>
  a.errors
    ? a.errors[0]?.data?.errors?.[0]?.message ||
      a.errors[0]?.message ||
      'Something went wrong. Please try again.'
    : null

const ADD_TITLE = 'Add a board member'

/**
 * Adding a board member: a name, an email and roles, with no password to make up. They're
 * emailed a link to choose their own (src/lib/memberInvite).
 */
function AddBoardMember() {
  const { config } = useConfig()
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [roles, setRoles] = useState<Partial<Record<RoleName, boolean>>>({ roleEditor: true })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // The heading and the trail above it, which Payload's own page would otherwise set.
  const { title, setDocumentTitle } = useDocumentTitle()
  const { setStepNav } = useStepNav()
  const list = formatAdminURL({ adminRoute: config.routes.admin, path: '/collections/users' })
  useEffect(() => {
    if (title === ADD_TITLE) return
    // After Payload's own effect, which sets "[Untitled]" in the same pass as this one.
    const timer = setTimeout(() => setDocumentTitle(ADD_TITLE))
    return () => clearTimeout(timer)
  }, [title, setDocumentTitle])
  useEffect(() => {
    setStepNav([{ label: 'Board members', url: list }, { label: ADD_TITLE }])
  }, [setStepNav, list])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const answer = await post(`${config.routes.api}/users/invite`, { name, email, ...roles })
    const wrong = problem(answer)
    if (wrong || !answer.id) {
      setError(wrong)
      setBusy(false)
      return
    }
    if (answer.emailed) toast.success(`${name.trim()} is added, and has been emailed a link.`)
    else
      toast.error(
        `${name.trim()} is added, but the email couldn’t be sent. Try again with “Email them a link” on this page.`,
        { duration: 15000 },
      )
    router.push(
      formatAdminURL({
        adminRoute: config.routes.admin,
        path: `/collections/users/${answer.id}`,
      }),
    )
  }

  return (
    <Gutter>
      <form className="add-member" onSubmit={submit} noValidate>
        <p className="add-member__intro">
          They’ll get an email with a link to choose their own password.
        </p>
        <TextInput
          path="name"
          label="Name"
          required
          value={name}
          htmlAttributes={{ autoComplete: 'off' }}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
        />
        <TextInput
          path="email"
          label="Email"
          required
          value={email}
          htmlAttributes={{ autoComplete: 'off' }}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
        />
        <fieldset className="add-member__roles">
          <legend>Roles</legend>
          <p className="add-member__help">{ROLES_HELP}</p>
          {boardRoles.map((r) => (
            <div key={r.name}>
              <CheckboxInput
                id={`field-${r.name}`}
                name={r.name}
                label={r.label}
                checked={Boolean(roles[r.name])}
                onToggle={() => setRoles((was) => ({ ...was, [r.name]: !was[r.name] }))}
              />
              <p className="add-member__help add-member__help--role">{r.description}</p>
            </div>
          ))}
        </fieldset>
        {error && (
          <p className="add-member__error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} margin={false}>
          {busy ? 'Adding…' : 'Add and email them a link'}
        </Button>
      </form>
    </Gutter>
  )
}

/** The Board members page: our own form to add someone, Payload's page for everyone else. */
export function BoardMemberView(props: DocumentViewClientProps) {
  const { id } = useDocumentInfo()
  return id ? <DefaultEditView {...props} /> : <AddBoardMember />
}

/** On someone else's account, for admins: email them a link to choose a password. */
export function EmailPasswordLink() {
  const { user } = useAuth<User>()
  const { config } = useConfig()
  const { id, savedDocumentData } = useDocumentInfo()
  const [state, setState] = useState<'ready' | 'busy' | 'sent'>('ready')
  if (!id || !user?.roleAdmin || String(id) === String(user.id)) return null

  const send = async () => {
    setState('busy')
    const answer = await post(`${config.routes.api}/users/${id}/invite`)
    if (answer.emailed) {
      setState('sent')
      return
    }
    setState('ready')
    toast.error(problem(answer) ?? 'The email couldn’t be sent. Please try again in a minute.')
  }
  return (
    <div className="password-link">
      <Button
        buttonStyle="secondary"
        size="small"
        margin={false}
        disabled={state !== 'ready'}
        onClick={() => void send()}
      >
        {state === 'busy' ? 'Sending…' : 'Email them a link to choose a password'}
      </Button>
      <span className="password-link__note" role="status">
        {state === 'sent'
          ? `Sent to ${String(savedDocumentData?.email ?? 'them')}. The link works for ${INVITE_DAYS} days.`
          : 'For a new member who hasn’t signed in yet, or a forgotten password. Any password they have now works until they choose another.'}
      </span>
    </div>
  )
}
