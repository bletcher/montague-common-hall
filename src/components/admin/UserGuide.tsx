'use client'

import { useAuth, useFormFields, useRowLabel } from '@payloadcms/ui'
import { RichText } from '@payloadcms/richtext-lexical/react'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { useMemo, useState } from 'react'

import { AUDIENCES, type Audience } from '@/lib/userGuide/audiences'
import type { User } from '@/payload-types'

type Section = {
  id: string
  key: string
  title: string
  audience: Audience[]
  body?: SerializedEditorState
  text: string
}

type Node = { text?: string; children?: Node[] }
const plainText = (node?: Node): string =>
  [node?.text ?? '', ...(node?.children ?? []).map(plainText)].join(' ')

const labelOf = (a: string) => AUDIENCES.find((x) => x.value === a)?.label ?? a
const colours: Record<string, string> = {
  everyone: 'elevation',
  editor: 'success',
  scheduler: 'warning',
  treasurer: 'warning',
  checker: 'success',
  admin: 'error',
}

/** Who a board member is, for "For me". Anyone can be a hall checker. Admins see everything. */
const myAudiences = (user?: User | null): Audience[] | null => {
  if (!user) return null
  if (user.roleAdmin) return null
  return [
    'everyone',
    'checker',
    ...(user.roleEditor ? (['editor'] as const) : []),
    ...(user.roleScheduler ? (['scheduler'] as const) : []),
    ...(user.roleTreasurer ? (['treasurer'] as const) : []),
  ]
}

const css = `
.ug { max-width: 1100px; }
.ug-tools { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: calc(var(--base) * 1.25); }
.ug-tools input { flex: 1 1 220px; padding: 8px 12px; border: 1px solid var(--theme-elevation-150); border-radius: 4px; background: var(--theme-input-bg); color: var(--theme-text); }
.ug-chip { border: 1px solid var(--theme-elevation-200); background: var(--theme-bg); color: var(--theme-text); border-radius: 999px; padding: 4px 12px; cursor: pointer; font-size: 0.9em; }
.ug-chip[aria-pressed='true'] { background: var(--theme-elevation-800); border-color: var(--theme-elevation-800); color: var(--theme-elevation-0); }
.ug-layout { display: grid; grid-template-columns: minmax(180px, 240px) 1fr; gap: calc(var(--base) * 2); align-items: start; }
@media (max-width: 900px) { .ug-layout { grid-template-columns: 1fr; } }
.ug-toc { position: sticky; top: calc(var(--base) * 4); font-size: 0.9em; border-left: 3px solid var(--theme-elevation-100); padding-left: 12px; }
.ug-toc ol { list-style: none; margin: 0; padding: 0; }
.ug-toc li { margin: 0 0 6px; }
.ug-toc a { color: var(--theme-elevation-700); text-decoration: none; }
.ug-toc a:hover { color: var(--theme-text); text-decoration: underline; }
.ug-section { padding: calc(var(--base) * 1.25) 0; border-top: 1px solid var(--theme-elevation-100); scroll-margin-top: calc(var(--base) * 4); }
.ug-section:first-child { border-top: 0; padding-top: 0; }
.ug-section > h2 { margin: 0 0 6px; }
.ug-badges { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 12px; }
.ug-badge { font-size: 0.75em; font-weight: 600; border-radius: 999px; padding: 2px 10px; }
.ug-body { line-height: 1.6; max-width: 72ch; }
.ug-body h3 { margin: 1.2em 0 0.4em; font-size: 1.1em; }
.ug-body p { margin: 0 0 0.8em; }
.ug-body ul, .ug-body ol { margin: 0 0 0.8em; padding-left: 1.4em; }
.ug-body ul { list-style: disc; }
.ug-body ol { list-style: decimal; }
.ug-body li { margin: 0 0 0.3em; }
.ug-body li > ul, .ug-body li > ol { margin: 0.3em 0 0.4em; padding-left: 1.8em; }
.ug-body ul ul { list-style: circle; }
.ug-body a { text-decoration: underline; }
.ug-body blockquote { margin: 0 0 1em; padding: 10px 14px; border-left: 3px solid var(--theme-success-400); background: var(--theme-success-50); color: var(--theme-text); }
.ug-body a { overflow-wrap: anywhere; }
.ug-empty { color: var(--theme-elevation-500); }
`

/** Sections for the maintainer alone are on the Website maintainer tab, not the Read tab. */
const maintainerOnly = (s: Section) =>
  s.audience.length > 0 && s.audience.every((a) => a === 'maintainer')

/** The guide, laid out for reading, on its Read tab. */
export function UserGuideReader() {
  return <Reader />
}

/** How to look after the website with VS Code and Claude, on the Website maintainer tab. */
export function MaintainerGuideReader() {
  return <Reader maintainer />
}

/** Shows unsaved edits too. */
function Reader({ maintainer = false }: { maintainer?: boolean }) {
  const { user } = useAuth<User>()
  const sections = useFormFields(([fields]) => {
    const rows = (fields.sections?.rows ?? []) as { id: string }[]
    return rows.map((row, i): Section => {
      const get = (name: string) => fields[`sections.${i}.${name}`]?.value as unknown
      const body = get('body') as SerializedEditorState | undefined
      const title = String(get('title') ?? '')
      return {
        id: row.id,
        key: String(get('key') || row.id),
        title,
        audience: ((get('audience') as Audience[] | null) ?? []).filter(Boolean),
        body,
        text: `${title} ${plainText(body?.root as Node)}`.toLowerCase(),
      }
    })
  })
  const mine = myAudiences(user)
  const [filter, setFilter] = useState<'all' | 'mine' | Audience>('all')
  const [query, setQuery] = useState('')

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return sections.filter((s) => {
      if (maintainer ? !s.audience.includes('maintainer') : maintainerOnly(s)) return false
      const audience: Audience[] = s.audience.length ? s.audience : ['everyone']
      if (filter === 'mine' && mine && !audience.some((a) => mine.includes(a))) return false
      if (filter !== 'all' && filter !== 'mine' && !audience.includes(filter)) return false
      return words.every((w) => s.text.includes(w))
    })
  }, [sections, filter, query, mine, maintainer])

  const anchor = (s: Section) => `guide-${s.key}`

  return (
    <div className="ug">
      <style>{css}</style>
      <div className="ug-tools">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the guide"
          aria-label="Search the guide"
        />
        {!maintainer && (
          <span
            role="group"
            aria-label="Show"
            style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
          >
            <button
              type="button"
              className="ug-chip"
              aria-pressed={filter === 'all'}
              onClick={() => setFilter('all')}
            >
              Everything
            </button>
            {mine && (
              <button
                type="button"
                className="ug-chip"
                aria-pressed={filter === 'mine'}
                onClick={() => setFilter('mine')}
              >
                For me
              </button>
            )}
            {AUDIENCES.filter((a) => a.value !== 'everyone' && a.value !== 'maintainer').map(
              (a) => (
                <button
                  key={a.value}
                  type="button"
                  className="ug-chip"
                  aria-pressed={filter === a.value}
                  onClick={() => setFilter(a.value)}
                >
                  {a.label}
                </button>
              ),
            )}
          </span>
        )}
      </div>

      {sections.length === 0 ? (
        <p className="ug-empty">
          The guide is empty. Editors and admins can add sections on the Change the guide tab.
        </p>
      ) : shown.length === 0 ? (
        <p className="ug-empty">
          Nothing here matches. Try fewer words{maintainer ? '' : ', or Everything'}.
        </p>
      ) : (
        <div className="ug-layout">
          <nav className="ug-toc" aria-label="Contents">
            <ol>
              {shown.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${anchor(s)}`}
                    onClick={(e) => {
                      e.preventDefault()
                      document.getElementById(anchor(s))?.scrollIntoView({ behavior: 'smooth' })
                    }}
                  >
                    {s.title || 'Untitled section'}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div>
            {shown.map((s) => (
              <section key={s.id} id={anchor(s)} className="ug-section">
                <h2>{s.title || 'Untitled section'}</h2>
                {!maintainer && (
                  <div className="ug-badges">
                    {(s.audience.length ? s.audience : ['everyone']).map((a) => (
                      <span
                        key={a}
                        className="ug-badge"
                        style={{
                          background: `var(--theme-${colours[a] ?? 'elevation'}-100)`,
                          color: `var(--theme-${colours[a] ?? 'elevation'}-800)`,
                        }}
                      >
                        {a === 'everyone' ? 'For everyone' : labelOf(a)}
                      </span>
                    ))}
                  </div>
                )}
                <div className="ug-body">{s.body?.root && <RichText data={s.body} />}</div>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** Shows each section's title, not "Section 01", on the Change the guide tab. */
export function GuideRowLabel() {
  const { data, rowNumber } = useRowLabel<{ title?: string }>()
  return <span>{data?.title || `Section ${(rowNumber ?? 0) + 1}`}</span>
}
