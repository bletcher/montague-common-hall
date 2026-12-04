import { describe, expect, it, vi } from 'vitest'

import {
  addToGivebutter,
  contactBody,
  failureReason,
  GIVEBUTTER_CONTACTS_URL,
  retryDelay,
  splitName,
} from '@/lib/givebutter'

describe('givebutter', () => {
  it('splits a name into first and last', () => {
    expect(splitName('Jane Q. Smith')).toEqual({ first_name: 'Jane Q.', last_name: 'Smith' })
    expect(splitName('  Cher ')).toEqual({ first_name: 'Cher' })
    expect(splitName('')).toEqual({})
    expect(splitName(null)).toEqual({})
  })

  it('sends the signup as a subscribed, tagged contact', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
    const ok = await addToGivebutter('jane@example.test', 'Jane Smith', { apiKey: 'k', fetch })
    expect(ok).toBe(true)
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe(GIVEBUTTER_CONTACTS_URL)
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Bearer k')
    expect(JSON.parse(init.body)).toEqual(contactBody('jane@example.test', 'Jane Smith'))
    expect(JSON.parse(init.body)).toMatchObject({
      first_name: 'Jane',
      last_name: 'Smith',
      primary_email: 'jane@example.test',
      email_subscription: true,
      tags: ['Website signup'],
    })
    // Givebutter refuses "emails" as a list of plain strings (HTTP 422), so only primary_email.
    expect(JSON.parse(init.body)).not.toHaveProperty('emails')
  })

  it('reports failure without throwing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const rejected = vi.fn().mockResolvedValue(new Response('{}', { status: 422 }))
    expect(await addToGivebutter('a@example.test', '', { apiKey: 'k', fetch: rejected })).toBe(
      false,
    )
    const down = vi.fn().mockRejectedValue(new TypeError('network'))
    expect(await addToGivebutter('a@example.test', '', { apiKey: 'k', fetch: down })).toBe(false)
    error.mockRestore()
  })

  it('does nothing without an API key', async () => {
    const fetch = vi.fn()
    expect(await addToGivebutter('a@example.test', 'A', { apiKey: '', fetch })).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('explains a refusal without the person’s details', async () => {
    const res = new Response(
      JSON.stringify({
        message: 'The given data was invalid.',
        errors: { primary_email: ['jane@example.test is taken'] },
      }),
      { status: 422 },
    )
    const reason = await failureReason(res)
    expect(reason).toBe('HTTP 422 The given data was invalid. (fields: primary_email)')
    expect(reason).not.toContain('jane')
    expect(await failureReason(new Response('<html>', { status: 403 }))).toBe(
      'HTTP 403 no JSON body',
    )
  })

  it('tries once more after a rate limit', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 429, headers: { 'Retry-After': '0' } }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }))
    expect(await addToGivebutter('a@example.test', 'A', { apiKey: 'k', fetch })).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(error.mock.calls[0][0]).toContain('Retry-After=0')
    error.mockRestore()
    expect(retryDelay('3')).toBe(3000)
    expect(retryDelay('60')).toBe(5000)
    expect(retryDelay(null)).toBe(2000)
  })
})
