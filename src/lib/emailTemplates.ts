/**
 * Email text with fill-ins, such as "Hello {first name}": the rental emails' wording, which board
 * members edit under Content → Rental emails in the same editor as the web pages. Pure (no
 * database), so it runs in the admin and in tests.
 *
 * - A fill-in's name is matched without regard to case or extra spaces.
 * - A line with a fill-in that has nothing to fill in for this rental (say {alcohol policy} when
 *   no alcohol is served) is left out, and so is a paragraph left with no lines.
 * - A fill-in the website doesn't know is left as it is, so it shows up in the draft.
 */

export type FillIns = Record<string, string>

const norm = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ')
const FILL_IN = /\{([^{}\n]+)\}/g

/** Fills in one line, or returns null if a known fill-in in it has nothing to fill in. */
function fillLine(line: string, values: Map<string, string>): string | null {
  let empty = false
  const out = line.replace(FILL_IN, (whole, name: string) => {
    const v = values.get(norm(name))
    if (v === undefined) return whole
    if (!v.trim()) empty = true
    return v
  })
  return empty ? null : out
}

export function fillIn(text: string, fillIns: FillIns): string {
  const values = new Map(Object.entries(fillIns).map(([k, v]) => [norm(k), v]))
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((para) =>
      para
        .split('\n')
        .map((line) => fillLine(line, values))
        .filter((line): line is string => line !== null)
        .join('\n')
        .replace(/\s+$/, ''),
    )
    .filter((para) => para.trim() !== '')
    .join('\n\n')
}

/** A subject line: fill-ins with nothing to fill in just disappear. */
export const fillInLine = (text: string, fillIns: FillIns) => {
  const values = new Map(Object.entries(fillIns).map(([k, v]) => [norm(k), v]))
  return text
    .replace(FILL_IN, (whole, name: string) => values.get(norm(name)) ?? whole)
    .replace(/\s{2,}/g, ' ')
    .trim()
}

// ---------- The editor's content (Lexical JSON) as plain text, and back ----------

type LexNode = {
  type?: string
  text?: string
  url?: string
  fields?: { url?: string; linkType?: string }
  listType?: string
  tag?: string
  children?: LexNode[]
}

function inline(nodes: LexNode[] = []): string {
  return nodes
    .map((n) => {
      if (n.type === 'linebreak') return '\n'
      if (n.type === 'tab') return '\t'
      if (n.type === 'link' || n.type === 'autolink') {
        const text = inline(n.children)
        const url = n.fields?.url ?? n.url ?? ''
        return url && url !== text && n.fields?.linkType !== 'internal' ? `${text} (${url})` : text
      }
      if (typeof n.text === 'string') return n.text
      return inline(n.children)
    })
    .join('')
}

function block(n: LexNode): string {
  if (n.type === 'list') {
    return (n.children ?? [])
      .map((item, i) => {
        const nested = (item.children ?? []).filter((c) => c.type === 'list').map(block)
        const own = inline((item.children ?? []).filter((c) => c.type !== 'list'))
        const mark = n.listType === 'number' ? `${i + 1}. ` : '- '
        return [`${mark}${own}`, ...nested.map((t) => t.replace(/^/gm, '   '))].join('\n')
      })
      .join('\n')
  }
  return inline(n.children)
}

/** The editor's content as plain text, for an email: paragraphs, lists and links (as "text (url)"). */
export function lexicalToText(value: unknown): string {
  const root = (value as { root?: LexNode } | null)?.root
  if (!root?.children) return ''
  return root.children
    .map(block)
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const text = (t: string) => ({
  type: 'text',
  text: t,
  format: 0,
  style: '',
  mode: 'normal',
  detail: 0,
  version: 1,
})

/** Plain text (paragraphs separated by blank lines) as the editor's content. */
export function textToLexical(plain: string) {
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: plain
        .replace(/\r\n/g, '\n')
        .split(/\n{2,}/)
        .map((para) => ({
          type: 'paragraph',
          format: '',
          indent: 0,
          version: 1,
          direction: 'ltr',
          textFormat: 0,
          textStyle: '',
          children: para
            .split('\n')
            .flatMap((line, i) => [...(i ? [{ type: 'linebreak', version: 1 }] : []), text(line)]),
        })),
    },
  }
}
