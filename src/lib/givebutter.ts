/** Givebutter's contacts API: https://docs.givebutter.com/api-reference/contacts/create-a-contact */
export const GIVEBUTTER_CONTACTS_URL = 'https://api.givebutter.com/v1/contacts'
export const SIGNUP_TAG = 'Website signup'

/** "Jane Q. Smith" → Jane Q. / Smith; one word is a first name. */
export function splitName(name: string | null | undefined): {
  first_name?: string
  last_name?: string
} {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return {}
  if (words.length === 1) return { first_name: words[0] }
  return { first_name: words.slice(0, -1).join(' '), last_name: words[words.length - 1] }
}

export function contactBody(email: string, name?: string | null) {
  return {
    ...splitName(name),
    primary_email: email,
    emails: [email],
    email_subscription: true,
    tags: [SIGNUP_TAG],
  }
}

/**
 * Adds a newsletter signup to Givebutter's contacts, tagged "Website signup". Givebutter matches
 * an existing contact by email rather than making a second one. Returns whether it worked; it
 * never throws, so a Givebutter outage can't stop someone signing up on the site.
 */
export async function addToGivebutter(
  email: string,
  name?: string | null,
  options: { apiKey?: string; fetch?: typeof fetch } = {},
): Promise<boolean> {
  const apiKey = options.apiKey ?? process.env.GIVEBUTTER_API_KEY
  if (!apiKey) return false
  const send = () =>
    (options.fetch ?? fetch)(GIVEBUTTER_CONTACTS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'MontagueCommonHall-website/1.0',
      },
      body: JSON.stringify(contactBody(email, name)),
      signal: AbortSignal.timeout(8000),
    })
  try {
    let res = await send()
    // "Too many requests": wait as long as Givebutter asks (up to a few seconds) and try once more.
    if (res.status === 429) {
      console.error(`Givebutter asked us to slow down: ${await failureReason(res)}`)
      await new Promise((r) => setTimeout(r, retryDelay(res.headers.get('Retry-After'))))
      res = await send()
    }
    if (!res.ok) {
      console.error(`Givebutter did not add a contact: ${await failureReason(res)}`)
      return false
    }
    return true
  } catch (error) {
    console.error(
      'Givebutter could not be reached:',
      error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    )
    return false
  }
}

/** Retry-After in seconds, as milliseconds, kept between 1 and 5 seconds. */
export const retryDelay = (retryAfter: string | null) => {
  const seconds = retryAfter ? Number(retryAfter) : NaN
  return Math.min(Math.max(Number.isFinite(seconds) ? seconds : 2, 1), 5) * 1000
}

/**
 * Why Givebutter said no, for the Worker log: the status, its message, and the names of the
 * fields it objected to. Never the values, which are the person's details.
 */
export async function failureReason(res: Response): Promise<string> {
  let detail = ''
  try {
    const body = (await res.json()) as { message?: unknown; errors?: unknown }
    if (typeof body.message === 'string') detail = body.message.slice(0, 200)
    if (body.errors && typeof body.errors === 'object') {
      detail += ` (fields: ${Object.keys(body.errors).join(', ')})`
    }
  } catch {
    detail = 'no JSON body'
  }
  const limits = ['Retry-After', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'CF-Ray', 'Server']
    .map((h) => (res.headers.get(h) ? `${h}=${res.headers.get(h)}` : ''))
    .filter(Boolean)
    .join(' ')
  return `HTTP ${res.status} ${detail} ${limits}`.trim()
}
