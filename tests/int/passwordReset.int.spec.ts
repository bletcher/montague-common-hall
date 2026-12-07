import { describe, expect, it } from 'vitest'

import { htmlToText } from '@/lib/email'
import { resetEmailHTML, resetLink } from '@/lib/passwordReset'

describe('forgot password email', () => {
  const url = resetLink('abc123', 'https://hall.example/')

  it('links to the admin reset page on the site’s own address', () => {
    expect(url).toBe('https://hall.example/admin/reset/abc123')
  })

  it('greets the member and gives the link', () => {
    const html = resetEmailHTML({ name: 'Pat <Board>', url })
    expect(html).toContain('Hello Pat &lt;Board&gt;,')
    expect(html).toContain(`<a href="${url}">${url}</a>`)
    expect(resetEmailHTML({ name: '', url })).toContain('<p>Hello,</p>')
  })

  it('has a plain-text copy with the link written out', () => {
    const text = htmlToText(resetEmailHTML({ name: 'Pat', url }))
    expect(text).toBe(
      [
        'Hello Pat,',
        'Someone asked to reset your password for the Montague Common Hall website. To choose a new one, open this link within the next hour:',
        url,
        "If you didn't ask for this, you can ignore this email. Your password stays the same.",
      ].join('\n\n'),
    )
    expect(htmlToText('<p>See <a href="https://x.example/a?b=1&amp;c=2">the page</a></p>')).toBe(
      'See the page (https://x.example/a?b=1&c=2)',
    )
  })
})
