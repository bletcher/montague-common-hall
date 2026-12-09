/**
 * Links that only the right person can make, signed with the site's secret (PAYLOAD_SECRET),
 * so nothing extra has to be stored:
 * - a renter's private checklist link, one per rental;
 * - the daily job's key, which changes every day.
 * Server only.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'

import { siteUrl } from './passwordReset'

const sign = (what: string, secret = process.env.PAYLOAD_SECRET || '') => {
  if (!secret) throw new Error('PAYLOAD_SECRET is not set')
  return createHmac('sha256', secret).update(what).digest('hex')
}

const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/** 32 hex characters: unguessable, and short enough for an email. */
export const checklistToken = (rentalId: number | string, secret?: string) =>
  sign(`renter-checklist:${rentalId}`, secret).slice(0, 32)

export const checklistUrl = (rentalId: number | string, base = siteUrl(), secret?: string) =>
  `${base.replace(/\/$/, '')}/checklist/${rentalId}/${checklistToken(rentalId, secret)}`

export const checklistTokenOk = (rentalId: number | string, token: unknown, secret?: string) =>
  typeof token === 'string' && same(token, checklistToken(rentalId, secret))

/** The daily job's key for a day (YYYY-MM-DD). See custom-worker.ts, which makes the same one. */
export const dailyJobKey = (day: string, secret?: string) => sign(`daily-job:${day}`, secret)

export const dailyJobKeyOk = (day: string, key: unknown, secret?: string) =>
  typeof key === 'string' && same(key, dailyJobKey(day, secret))
