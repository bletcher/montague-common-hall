/**
 * What a public event's renter wants on the hall calendar: a note about the event, and the
 * ticket price and where to buy tickets. Kept together in one JSON field (`listing`) because the
 * rentals table is at the database's column limit. Pure, so it can be tested.
 */

export type Listing = { calendarNote?: string; ticketPrice?: string; ticketUrl?: string }

export const LIMITS = { calendarNote: 600, ticketPrice: 80, ticketUrl: 300 }

/** An http(s) address, or null. A bare "example.org/tickets" gets https:// in front. */
export function ticketLink(value: string): string | null {
  const v = value.trim()
  if (!v) return null
  const withScheme = /^https?:\/\//i.test(v) ? v : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(v) ? `https://${v}` : ''
  try {
    const url = new URL(withScheme)
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') ? url.toString() : null
  } catch {
    return null
  }
}

/** Reads the field as stored, ignoring anything unexpected. */
export function readListing(value: unknown): Listing {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const raw = value as Record<string, unknown>
  const str = (k: keyof Listing) =>
    typeof raw[k] === 'string' && (raw[k] as string).trim()
      ? (raw[k] as string).trim().slice(0, LIMITS[k])
      : undefined
  const listing: Listing = {}
  const note = str('calendarNote')
  const price = str('ticketPrice')
  const url = str('ticketUrl')
  if (note) listing.calendarNote = note
  if (price) listing.ticketPrice = price
  if (url && ticketLink(url)) listing.ticketUrl = ticketLink(url) ?? undefined
  return listing
}

/** "Tickets: $15, $10 students. Buy them at https://…" */
export function ticketLine(l: Listing): string | null {
  if (!l.ticketPrice && !l.ticketUrl) return null
  return [
    l.ticketPrice ? `Tickets: ${l.ticketPrice.replace(/\.$/, '')}.` : 'Tickets on sale.',
    l.ticketUrl ? `Buy them at ${l.ticketUrl}` : null,
  ]
    .filter(Boolean)
    .join(' ')
}

/** The lines a public event's calendar description starts with. */
export const listingLines = (l: Listing) =>
  [l.calendarNote, ticketLine(l)].filter((x): x is string => Boolean(x))

/**
 * A Google Calendar description as plain text for the website: line breaks kept, tags removed,
 * the common entities decoded. Google stores links typed into a description as <a> tags.
 */
export function descriptionText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, (_, href: string, text: string) =>
      text.replace(/<[^>]+>/g, '').trim() === href ? href : `${text} (${href})`,
    )
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Splits text into plain parts and http(s) links, for showing links as links. */
export function withLinks(text: string): { text: string; href?: string }[] {
  const parts: { text: string; href?: string }[] = []
  let last = 0
  for (const m of text.matchAll(/https?:\/\/[^\s<>()"]+[^\s<>()".,;:!?]/g)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) })
    parts.push({ text: m[0], href: m[0] })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}
