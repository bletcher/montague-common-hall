import type { PayloadRequest } from 'payload'
import { describe, expect, it, vi } from 'vitest'

import { htmlToText } from '@/lib/email'
import { inviteEmailHTML, inviteEndpoints, readInvite } from '@/lib/memberInvite'

describe('inviting a board member', () => {
  it('emails a link to choose a password', () => {
    const url = 'https://hall.example/admin/reset/abc123'
    const html = inviteEmailHTML({
      name: 'Pat <Board>',
      email: 'pat@example.test',
      url,
      base: 'https://hall.example/',
    })
    expect(html).toContain('Hello Pat &lt;Board&gt;,')
    const text = htmlToText(html)
    expect(text).toContain(`within the next 7 days:\n\n${url}\n\n`)
    expect(text).toContain('sign in at https://hall.example/admin with this email address')
  })

  it('takes a name, an email and roles, and nothing else', () => {
    expect(
      readInvite({
        name: ' Pat ',
        email: ' Pat@Example.test ',
        roleScheduler: true,
        roleAdmin: 'yes',
        password: 'chosen-by-admin',
        id: 1,
      }),
    ).toEqual({
      data: {
        name: 'Pat',
        email: 'pat@example.test',
        roleAdmin: false,
        roleEditor: false,
        roleScheduler: true,
        roleTreasurer: false,
      },
    })
    expect(readInvite({ email: 'pat@example.test' }).error).toMatch(/name/)
    expect(readInvite({ name: 'Pat', email: 'pat' }).error).toMatch(/email/)
    expect(readInvite(null).error).toBeTruthy()
  })

  it('is for admins only', async () => {
    const create = vi.fn()
    for (const user of [null, { collection: 'users', id: 2, roleEditor: true }])
      for (const e of inviteEndpoints)
        await expect(
          (async () => e.handler({ user, payload: { create } } as unknown as PayloadRequest))(),
        ).rejects.toMatchObject({ status: 403 })
    expect(create).not.toHaveBeenCalled()
  })
})
