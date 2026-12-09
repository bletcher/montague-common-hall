import { describe, expect, it } from 'vitest'

import { checkerOnDuty, dayAfter, dayBefore, monthOf } from '@/lib/checkerDuty'
import { checkerEmail, noCheckerEmail } from '@/lib/dailyJob'
import { checklistItems, checklistOpen, DEFAULT_CHECKLIST } from '@/lib/renterChecklist'
import { rentalReply, type ReplyContext } from '@/lib/rentalReplies'
import { hallCheckSummary, mergeWorkflow, readWorkflow } from '@/lib/rentalWorkflow'
import {
  checklistToken,
  checklistTokenOk,
  checklistUrl,
  dailyJobKey,
  dailyJobKeyOk,
} from '@/lib/signedLinks'
import type { RentalInquiry } from '@/payload-types'

const SECRET = 'test-secret'

describe('hall checker duty', () => {
  it('finds the checker for the event’s month', () => {
    const duty = { march: 4, april: { id: 7 }, may: null as number | null }
    expect(monthOf('2027-03-20')).toBe('march')
    expect(checkerOnDuty(duty, '2027-03-20')).toBe(4)
    expect(checkerOnDuty(duty, '2027-04-01')).toBe(7)
    expect(checkerOnDuty(duty, '2027-05-01')).toBeNull()
    expect(checkerOnDuty(null, '2027-03-20')).toBeNull()
    expect(dayAfter('2027-02-28')).toBe('2027-03-01')
    expect(dayBefore('2027-03-01')).toBe('2027-02-28')
  })

  it('writes the day-after emails', () => {
    const r = {
      id: 12,
      eventType: 'private-party',
      bookedStart: '17:30',
      bookedEnd: '22:30',
    } as RentalInquiry
    const email = checkerEmail(r, '2027-03-20', { name: 'Ann Board' })
    expect(email.subject).toContain('Hall check today')
    expect(email.text).toContain('Hello Ann,')
    expect(email.text).toContain('Saturday, March 20, 2027, 5:30 pm to 10:30 pm')
    expect(email.text).toContain("You're the hall checker for March.")
    expect(email.text).toContain('/admin/collections/rental-inquiries/12')
    expect(noCheckerEmail(r, '2027-03-20').text).toContain('no hall checker is on duty for March')
  })
})

describe('the hall check', () => {
  it('summarises the report', () => {
    expect(hallCheckSummary({ condition: 'good', approved: true })).toBe(
      'Good, OK to return the deposit',
    )
    expect(hallCheckSummary({ condition: 'bad' })).toBe('Bad, not OK to return the deposit')
    expect(hallCheckSummary({ notes: 'just notes' })).toBeUndefined()
  })

  it('keeps emails noted as sent elsewhere, and stamps a changed report', () => {
    const before = {
      access: 'key',
      sent: { available: { at: '2027-01-01T00:00:00Z' } },
      checkerNotified: '2027-03-21T13:00:00Z',
    }
    const incoming = {
      access: 'key',
      sent: { before: { at: '2027-03-10T00:00:00Z' } },
      hallCheck: { condition: 'fair', notes: 'Trash left' },
    }
    const merged = mergeWorkflow(before, incoming, { user: { id: 3, name: 'Ann' } })
    expect(Object.keys(merged.sent).sort()).toEqual(['available', 'before'])
    expect(merged.checkerNotified).toBe('2027-03-21T13:00:00Z')
    expect(merged.hallCheck).toMatchObject({ condition: 'fair', by: 3, name: 'Ann' })
    expect(merged.hallCheck?.at).toBeTruthy()
  })

  it('lets a hall checker change only the report', () => {
    const before = { access: 'key', sent: { available: { at: '2027-01-01T00:00:00Z' } } }
    const incoming = { access: 'lockbox', sent: {}, hallCheck: { condition: 'good', approved: true } }
    const merged = mergeWorkflow(before, incoming, { hallCheckOnly: true, user: { id: 5 } })
    expect(merged.access).toBe('key')
    expect(Object.keys(merged.sent)).toEqual(['available'])
    expect(merged.hallCheck).toMatchObject({ condition: 'good', approved: true, by: 5 })
  })

  it('ignores a report that isn’t one', () => {
    expect(readWorkflow({ hallCheck: { condition: 'sparkling' } }).hallCheck).toBeUndefined()
  })
})

describe('the renter’s checklist', () => {
  it('ends with where the key goes', () => {
    const items = checklistItems([], 'key')
    expect(items).toHaveLength(DEFAULT_CHECKLIST.length + 1)
    expect(items.at(-1)).toContain('dropbox on the inside of the fence')
    expect(checklistItems([{ text: ' Sweep ' }, { text: '' }], 'lockbox')).toEqual([
      'Sweep',
      'Put the key back in the lock box and close it.',
    ])
  })

  it('opens on the day of the event and closes with the rental', () => {
    expect(checklistOpen('confirmed', '2027-03-20', '2027-03-19')).toBe('early')
    expect(checklistOpen('confirmed', '2027-03-20', '2027-03-20')).toBe('open')
    expect(checklistOpen('after', '2027-03-20', '2027-03-25')).toBe('open')
    expect(checklistOpen('held', '2027-03-20', '2027-03-25')).toBe('early')
    expect(checklistOpen('closed', '2027-03-20', '2027-03-25')).toBe('closed')
    expect(checklistOpen('declined', '2027-03-20', '2027-03-25')).toBe('closed')
  })

  it('has a private link only the site can make', () => {
    const token = checklistToken(12, SECRET)
    expect(token).toMatch(/^[0-9a-f]{32}$/)
    expect(checklistTokenOk(12, token, SECRET)).toBe(true)
    expect(checklistTokenOk(13, token, SECRET)).toBe(false)
    expect(checklistTokenOk(12, token.replace(/.$/, '0'), 'other')).toBe(false)
    expect(checklistTokenOk(12, undefined, SECRET)).toBe(false)
    expect(checklistUrl(12, 'https://example.org/', SECRET)).toBe(
      `https://example.org/checklist/12/${token}`,
    )
  })

  it('goes in the Before your event and Thank you emails', () => {
    const c: ReplyContext = {
      name: 'Jane',
      eventTypeLabel: 'Private party or celebration',
      day: '2027-03-20',
      mailingAddress: 'PO Box 223, Montague, MA 01351',
      siteUrl: 'https://montaguecommonhall.org',
      docs: {},
      checklistUrl: 'https://montaguecommonhall.org/checklist/12/abc',
    }
    expect(rentalReply('before', c).body).toContain(
      'fill it in online (your phone is fine): https://montaguecommonhall.org/checklist/12/abc',
    )
    expect(rentalReply('thanks', c).body).toContain(
      'fill in the renter checklist online: https://montaguecommonhall.org/checklist/12/abc',
    )
    expect(rentalReply('thanks', { ...c, checklistReturned: true }).body).not.toContain(
      'checklist online',
    )
  })
})

describe('the daily job’s key', () => {
  it('changes every day', async () => {
    const key = dailyJobKey('2027-03-21', SECRET)
    expect(dailyJobKeyOk('2027-03-21', key, SECRET)).toBe(true)
    expect(dailyJobKeyOk('2027-03-22', key, SECRET)).toBe(false)
  })

  it('matches the one the Cron Trigger makes with Web Crypto', async () => {
    const k = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    )
    const mac = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('daily-job:2027-03-21'))
    const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('')
    expect(hex).toBe(dailyJobKey('2027-03-21', SECRET))
  })
})
