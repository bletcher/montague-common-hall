'use client'

import { useAuth, useDocumentInfo } from '@payloadcms/ui'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'

import type { User } from '@/payload-types'

type Person = { id: number; name?: string | null } | number | null | undefined
type Comment = { id: number; text: string; createdAt: string; author?: Person }
type Suggestion = {
  id: number
  title: string
  where?: string | null
  createdAt: string
  commentCount?: number | null
  suggestedBy?: Person
}

const api = (path: string, init?: RequestInit) =>
  fetch(`/api/${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })

async function fetchComments(id: number | string | undefined): Promise<Comment[] | null> {
  if (!id) return null
  const res = await api(`suggestion-comments?where[suggestion][equals]=${id}&sort=createdAt&limit=500&depth=1`)
  if (!res.ok) throw new Error(String(res.status))
  return ((await res.json()) as { docs: Comment[] }).docs
}

async function fetchOpen(): Promise<{ docs: Suggestion[]; totalDocs: number }> {
  const res = await api('suggestions?where[status][equals]=open&sort=-createdAt&limit=8&depth=1')
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

const nameOf =(p: Person) => (p && typeof p === 'object' && p.name) || 'A board member'
const idOf = (p: Person) => (p && typeof p === 'object' ? p.id : (p ?? null))
const when = (iso: string, withTime = false) =>
  new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'America/New_York',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  })

const muted = { fontSize: '0.85em', color: 'var(--theme-elevation-500)' } as const
const box = {
  width: '100%',
  padding: '8px 12px',
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 4,
  background: 'var(--theme-input-bg)',
  color: 'var(--theme-text)',
  font: 'inherit',
} as const

/**
 * The discussion on a suggestion's page. Comments are saved as soon as they're added, separately
 * from the suggestion, so they don't wait for (or get lost with) the page's Save button.
 */
export function SuggestionDiscussion() {
  const { id } = useDocumentInfo()
  const { user } = useAuth<User>()
  const [comments, setComments] = useState<Comment[] | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(
    () =>
      fetchComments(id).then(setComments, () =>
        setError('Could not load the discussion. Reload the page to try again.'),
      ),
    [id],
  )

  useEffect(() => {
    let active = true
    fetchComments(id).then(
      (docs) => active && setComments(docs),
      () => active && setError('Could not load the discussion. Reload the page to try again.'),
    )
    return () => {
      active = false
    }
  }, [id])

  if (!id) {
    return (
      <div style={{ margin: '24px 0' }}>
        <h3 style={{ marginBottom: 4 }}>Discussion</h3>
        <p style={muted}>Once you save the suggestion, the board can discuss it here.</p>
      </div>
    )
  }

  async function add() {
    if (!text.trim() || busy) return
    setBusy(true)
    setError('')
    const res = await api('suggestion-comments', {
      method: 'POST',
      body: JSON.stringify({ suggestion: id, text: text.trim() }),
    })
    if (res.ok) setText('')
    else setError('Could not add your comment. Copy it somewhere safe and reload the page.')
    await load()
    setBusy(false)
  }

  async function remove(c: Comment) {
    if (!window.confirm('Delete this comment?')) return
    const res = await api(`suggestion-comments/${c.id}`, { method: 'DELETE' })
    if (!res.ok) setError('Could not delete the comment. Reload the page to try again.')
    await load()
  }

  const canDelete = (c: Comment) => Boolean(user && (user.roleAdmin || idOf(c.author) === user.id))

  return (
    <div style={{ margin: '24px 0' }}>
      <h3 style={{ marginBottom: 4 }}>Discussion</h3>
      <p style={{ ...muted, marginTop: 0 }}>Comments are saved as soon as you add them. No need to press Save.</p>
      {error && <p style={{ color: 'var(--theme-error-500)' }}>{error}</p>}
      {comments === null ? (
        <p>Loading…</p>
      ) : comments.length === 0 ? (
        <p style={muted}>No comments yet.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {comments.map((c) => (
            <li key={c.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--theme-elevation-100)' }}>
              <div style={muted}>
                <strong style={{ color: 'var(--theme-text)' }}>{nameOf(c.author)}</strong> · {when(c.createdAt, true)}
                {canDelete(c) && (
                  <>
                    {' · '}
                    <button
                      type="button"
                      onClick={() => remove(c)}
                      style={{ background: 'none', border: 0, padding: 0, color: 'inherit', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
              <div style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>{c.text}</div>
            </li>
          ))}
        </ul>
      )}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add a comment"
        aria-label="New comment"
        rows={3}
        style={{ ...box, marginTop: 12, resize: 'vertical' }}
      />
      <button
        type="button"
        onClick={add}
        disabled={busy || !text.trim()}
        className="btn btn--style-secondary btn--size-small"
        style={{ margin: '8px 0 0' }}
      >
        {busy ? 'Adding…' : 'Add comment'}
      </button>
    </div>
  )
}

/** On the dashboard: suggest a change in a few words, and the latest open suggestions. */
export function SuggestionsDashboard() {
  const router = useRouter()
  const [open, setOpen] = useState<Suggestion[] | null>(null)
  const [openCount, setOpenCount] = useState(0)
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetchOpen().then(
      (j) => {
        if (!active) return
        setOpen(j.docs)
        setOpenCount(j.totalDocs)
      },
      () => active && setError('Could not load the suggestions. Reload the page to try again.'),
    )
    return () => {
      active = false
    }
  }, [])

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const res = await api('suggestions', { method: 'POST', body: JSON.stringify({ title: title.trim() }) })
    if (!res.ok) return setError('Could not add the suggestion. Reload the page to try again.')
    const { doc } = (await res.json()) as { doc: { id: number } }
    // Straight to the new suggestion, to add where and what.
    router.push(`/admin/collections/suggestions/${doc.id}`)
  }

  return (
    <section style={{ marginBottom: 'calc(var(--base) * 2)' }}>
      <h2 style={{ marginBottom: 'calc(var(--base) / 2)' }}>Suggestions</h2>
      <p style={{ ...muted, marginTop: 0 }}>Ideas for changing the website. Open one to discuss it.</p>
      {error && <p style={{ color: 'var(--theme-error-500)' }}>{error}</p>}
      {open === null ? (
        !error && <p>Loading…</p>
      ) : open.length === 0 ? (
        <p>No open suggestions.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {open.map((s) => (
            <li key={s.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--theme-elevation-100)' }}>
              <Link href={`/admin/collections/suggestions/${s.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                {s.title}
              </Link>
              <span style={{ ...muted, display: 'block' }}>
                {[
                  nameOf(s.suggestedBy),
                  when(s.createdAt),
                  s.where,
                  s.commentCount ? `${s.commentCount} comment${s.commentCount === 1 ? '' : 's'}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Suggest a change to the website"
          aria-label="New suggestion"
          style={{ ...box, flex: 1 }}
        />
        <button type="submit" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }}>
          Suggest
        </button>
      </form>
      <p style={{ marginTop: 8, fontSize: '0.85em' }}>
        <Link href="/admin/collections/suggestions">See all suggestions</Link>
        {open && openCount > open.length ? ` (${openCount} open)` : ''}
      </p>
    </section>
  )
}
