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
  try {
    const res = await (options.fetch ?? fetch)(GIVEBUTTER_CONTACTS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(contactBody(email, name)),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) {
      // The status only: the body can echo the person's details back.
      console.error(`Givebutter did not add a contact (HTTP ${res.status})`)
      return false
    }
    return true
  } catch (error) {
    console.error('Givebutter could not be reached', error instanceof Error ? error.name : '')
    return false
  }
}
