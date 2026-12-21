import { describe, expect, it } from 'vitest'

import { gmailDraftLink, mailtoLink, rentalReply, type ReplyContext } from '@/lib/rentalReplies'
import { readWorkflow, sentLine } from '@/lib/rentalWorkflow'
import { fillIn, fillInLine, lexicalToText, textToLexical } from '@/lib/emailTemplates'
import { DEFAULT_REPLIES } from '@/lib/rentalEmailDefaults'

const base: ReplyContext = {
  name: 'Jane Smith',
  eventTypeLabel: 'Party or celebration',
  day: '2027-02-13',
  start: '14:00',
  end: '19:00',
  rent: 220,
  priceBreakdown: 'Fall and winter; 5 hours × $40 = $200; PA system $20',
  deposit: 100,
  mailingAddress: 'PO Box 223, Montague, MA 01351',
  siteUrl: 'https://montaguecommonhall.org',
  docs: {
    agreement: '/api/media/file/MCH-Rental-Agreement-2026.pdf',
    checklist: '/api/media/file/MCH-Renter-Checklist-2026.pdf',
    heating: '/api/media/file/hall_heating_2026.pdf',
    cooling: '/api/media/file/hall_cooling_2026.pdf',
  },
  signer: 'Ann Board',
}

describe('rental replies', () => {
  it('date available: price, agreement link and where to bring the checks', () => {
    const { subject, body } = rentalReply('available', base)
    expect(subject).toContain('available')
    expect(body).toMatch(/^Hello Jane,\n/)
    expect(body).toContain('party or celebration on Saturday, February 13, 2027.')
    expect(body).toContain(
      'Rental hours: 2–7 pm\nRent: $220 (Fall and winter; 5 hours at $40/hour; PA system $20)\nSecurity deposit: $100 (uncashed check)',
    )
    expect(body).toContain(
      'https://montaguecommonhall.org/api/media/file/MCH-Rental-Agreement-2026.pdf',
    )
    expect(body).toContain('Friends of the Montague Common Hall\nPO Box 223, Montague, MA 01351')
    expect(body).toMatch(/Thank you,\nAnn Board\nFriends of the Montague Common Hall$/)
    expect(body).not.toMatch(/\n\n\n/)
  })

  it('gives the event’s own times when the hall is booked for longer', () => {
    const c = { ...base, eventStart: '15:00', eventEnd: '18:00' }
    expect(rentalReply('available', c).body).toContain(
      'Rental hours: 2–7 pm\nEvent hours: 3–6 pm\nRent:',
    )
    expect(rentalReply('paperwork', c).body).toContain(
      'Saturday, February 13, 2027, 2:00 pm to 7:00 pm (the event itself 3:00 pm to 6:00 pm)',
    )
    expect(rentalReply('available', { ...c, start: '10:30' }).body).toContain(
      'Rental hours: 10:30 am–7 pm\n',
    )
  })

  it('gives the full-day hours and the noise rule for a full-day rental', () => {
    const { body } = rentalReply('available', { ...base, fullDay: true })
    expect(body).toContain('Rental hours: 8 am to 11 pm (full day)\nRent:')
    expect(body).toContain('A full day means 8 am to 11 pm. No loud music or noise after 10 pm.')
    expect(rentalReply('available', base).body).not.toContain('noise')
  })

  it('includes the alcohol policy when alcohol will be served', () => {
    const policy = 'Wine and beer only, with an insurance rider.'
    const { body } = rentalReply('available', { ...base, alcohol: true, alcoholPolicy: policy })
    expect(body).toContain(`About serving alcohol: ${policy}`)
    expect(rentalReply('available', { ...base, alcoholPolicy: policy }).body).not.toContain(policy)
  })

  it('leaves out the working when the rent was set by hand', () => {
    const { body } = rentalReply('available', { ...base, rent: 100, priceByHand: true })
    expect(body).toContain('Rent: $100\n')
  })

  it('gives the working of the rent in plain words', () => {
    const rent = (r: number, priceBreakdown: string) =>
      /^Rent: (.*)$/m.exec(rentalReply('available', { ...base, rent: r, priceBreakdown }).body)?.[1]
    expect(rent(150, '3 hours × $50 = $150')).toBe('$150 (3 hours at $50/hour)')
    expect(rent(100, '2 hours × $50 = $100 (2-hour minimum)')).toBe(
      '$100 (2 hours at $50/hour, our minimum)',
    )
    expect(rent(300, 'Full day $300')).toBe('$300 (full-day rate)')
    expect(rent(320, '7.5 hours: full-day rate $300; PA system $20')).toBe(
      '$320 (full-day rate $300; PA system $20)',
    )
  })

  it('gives the link to pay online only when there is rent to pay', () => {
    const rentPaymentUrl = 'https://www.zeffy.com/example'
    const c = { ...base, rentPaymentUrl }
    expect(rentalReply('available', c).body).toContain(
      `through Zeffy at ${rentPaymentUrl} by entering your rental amount of $220.`,
    )
    expect(rentalReply('paperwork', c).body).toContain(
      `go to ${rentPaymentUrl} and enter $220 as the amount`,
    )
    expect(rentalReply('paperwork', { ...c, rentReceived: true }).body).not.toContain('Zeffy')
    for (const without of [base, { ...c, rent: null }, { ...c, rent: 0 }]) {
      const { body } = rentalReply('available', without)
      expect(body).not.toMatch(/zeffy|\{|\n\n\n/i)
      expect(body).toContain('pay by check')
    }
  })

  it('paperwork reminder lists only what is missing', () => {
    const { body } = rentalReply('paperwork', {
      ...base,
      agreementReceived: true,
      rentReceived: true,
    })
    expect(body).toContain('- the security deposit check ($100)')
    expect(body).not.toContain('- the signed rental agreement')
    expect(body).not.toContain('The rental agreement is here')
    expect(body).not.toContain('photo or PDF')
    expect(body).toContain('in the mailbox at 17 Main Street')
    expect(body).not.toMatch(/\{|\n\n\n/)
    const missing = rentalReply('paperwork', base).body
    expect(missing).toMatch(
      /replying to this email with a photo or PDF of it.*The rental agreement is here: http/,
    )
  })

  it('before your event: the combination and the right season’s instructions', () => {
    const winter = rentalReply('before', { ...base, lockBoxCode: '2468' }).body
    expect(winter).toContain('The combination is 2468.')
    expect(winter).toContain('hall_heating_2026.pdf')
    expect(winter).toContain('fill it in online')
    expect(winter).not.toContain('After your event')
    const summer = rentalReply('before', { ...base, day: '2027-07-04', lockBoxCode: '2468' }).body
    expect(summer).toContain('hall_cooling_2026.pdf')
    expect(summer).not.toContain('heating')
  })

  it('before your event: the PA video only for renters using the PA system', () => {
    const paVideoUrl = 'https://www.youtube.com/watch?v=example'
    const line = `How to use the PA system (a short video): ${paVideoUrl}`
    expect(rentalReply('before', { ...base, needsPA: true, paVideoUrl }).body).toContain(line)
    expect(rentalReply('before', { ...base, paVideoUrl }).body).not.toContain('PA system')
    expect(rentalReply('before', { ...base, needsPA: true }).body).not.toContain('PA system')
  })

  it('thank you asks only for what has not come back', () => {
    const { body } = rentalReply('thanks', { ...base, keyReturned: true })
    expect(body).toContain('please fill in the renter checklist online')
    expect(body).not.toContain('lock box')
  })

  it('builds a Gmail draft from the hall’s account', () => {
    const chooser = new URL(
      gmailDraftLink('info@montaguecommonhall.org', 'renter@example.test', {
        subject: 'Hi & bye',
        body: 'Line 1\nLine 2',
      }),
    )
    // Google's account chooser first, so the draft can't open in someone's personal account.
    expect(chooser.origin + chooser.pathname).toBe('https://accounts.google.com/AccountChooser')
    expect(chooser.searchParams.get('Email')).toBe('info@montaguecommonhall.org')
    const url = new URL(chooser.searchParams.get('continue')!)
    expect(url.origin + url.pathname).toBe('https://mail.google.com/mail/')
    expect(url.searchParams.get('authuser')).toBe('info@montaguecommonhall.org')
    expect(url.searchParams.get('view')).toBe('cm')
    expect(url.searchParams.get('to')).toBe('renter@example.test')
    expect(url.searchParams.get('su')).toBe('Hi & bye')
    expect(url.searchParams.get('body')).toBe('Line 1\nLine 2')
  })

  it('builds a mailto link', () => {
    const link = mailtoLink('renter@example.test', { subject: 'Hi & bye', body: 'Line 1\nLine 2' })
    expect(link).toBe('mailto:renter@example.test?subject=Hi%20%26%20bye&body=Line%201%0ALine%202')
  })
})

describe('lock box or key', () => {
  it('asks to arrange the key handover and says where it goes back', () => {
    const { body } = rentalReply('before', { ...base, access: 'key', lockBoxCode: '1234' })
    expect(body).toContain('a board member will hand you the key in person')
    expect(body).toContain(
      'Return the key to the dropbox on the inside of the fence at 17 Main Street, Montague.',
    )
    expect(body).not.toContain('1234')
    expect(rentalReply('before', { ...base, lockBoxCode: '1234' }).body).toContain(
      'The combination is 1234',
    )
    expect(rentalReply('thanks', { ...base, access: 'key' }).body).toContain(
      'return the key to the dropbox on the inside of the fence',
    )
  })

  it('asks for the insurance rider when alcohol will be served', () => {
    const { body } = rentalReply('paperwork', { ...base, alcohol: true })
    expect(body).toContain('insurance rider')
    expect(
      rentalReply('paperwork', { ...base, alcohol: true, insuranceRiderReceived: true }).body,
    ).not.toContain('insurance rider')
  })
})

describe('emails noted as sent', () => {
  it('reads what was sent and ignores anything else', () => {
    const wf = readWorkflow({
      access: 'key',
      sent: { available: { at: '2026-12-08T15:00:00Z', by: 3, name: 'Ann' }, bogus: { at: 'x' } },
    })
    expect(wf.access).toBe('key')
    expect(Object.keys(wf.sent)).toEqual(['available'])
    expect(sentLine(wf.sent.available)).toBe('Sent Dec 8 by Ann')
    expect(readWorkflow(null)).toEqual({ access: 'lockbox', sent: {} })
  })
})

describe('rental emails as board members word them', () => {
  it('fills in, drops lines with nothing to fill in, and leaves unknown fill-ins', () => {
    const out = fillIn('Hi {First  Name}!\nAlcohol: {alcohol}\n\n{gone}\n\nKeep {mystery}.', {
      'first name': 'Jane',
      alcohol: '',
      gone: '',
    })
    expect(out).toBe('Hi Jane!\n\nKeep {mystery}.')
    expect(fillInLine('Rental on {date} {nothing}', { date: 'Feb 13', nothing: '' })).toBe(
      'Rental on Feb 13',
    )
  })

  it('reads the editor’s paragraphs, line breaks, lists and links', () => {
    const doc = {
      root: {
        children: [
          {
            type: 'paragraph',
            children: [
              { type: 'text', text: 'Hello' },
              { type: 'linebreak' },
              { type: 'text', text: 'there ' },
              {
                type: 'link',
                fields: { url: 'https://example.org', linkType: 'custom' },
                children: [{ type: 'text', text: 'our site' }],
              },
            ],
          },
          {
            type: 'list',
            listType: 'number',
            children: [
              { type: 'listitem', children: [{ type: 'text', text: 'One' }] },
              { type: 'listitem', children: [{ type: 'text', text: 'Two' }] },
            ],
          },
        ],
      },
    }
    expect(lexicalToText(doc)).toBe('Hello\nthere our site (https://example.org)\n\n1. One\n2. Two')
    expect(lexicalToText(textToLexical('A\nB\n\nC'))).toBe('A\nB\n\nC')
    expect(lexicalToText(null)).toBe('')
  })

  it('uses the saved wording, and the starting wording where none is saved', () => {
    const saved = {
      taken: { subject: 'Sorry about {date}', body: textToLexical('{greeting}\n\nIt’s booked.') },
    }
    expect(rentalReply('taken', base, saved)).toEqual({
      subject: 'Sorry about Saturday, February 13, 2027',
      body: 'Hello Jane,\n\nIt’s booked.',
    })
    expect(rentalReply('available', base, saved)).toEqual(rentalReply('available', base))
  })

  it('starts every email from text the editor can hold', () => {
    for (const { body } of Object.values(DEFAULT_REPLIES)) {
      expect(lexicalToText(textToLexical(body))).toBe(body)
    }
  })
})
