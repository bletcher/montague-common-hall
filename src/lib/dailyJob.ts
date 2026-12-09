/**
 * What the site does by itself each morning (a Cloudflare Cron Trigger: see custom-worker.ts):
 * - moves confirmed rentals whose date has passed to "After the event";
 * - emails the hall checker for each event held yesterday, with a link to the rental, or tells
 *   the schedulers if no checker is on duty that month.
 * Each rental's checker is emailed once (workflow.checkerNotified).
 */
import type { Payload } from 'payload'

import { checkerOnDuty, dayBefore, monthLabel, monthOf } from './checkerDuty'
import { formatDay, formatTime, greeting } from './confirmations'
import { sendMail } from './email'
import { eventTypes } from './options'
import { siteUrl } from './passwordReset'
import { readHandlers } from './rentalSteps'
import { FULL_DAY_HOURS } from './rentalTimes'
import { readWorkflow } from './rentalWorkflow'
import { schedulerEmails } from './schedulers'
import type { RentalInquiry, User } from '../payload-types'

const rentalLink = (id: number) => `${siteUrl().replace(/\/$/, '')}/admin/collections/rental-inquiries/${id}`

const whenHeld = (r: RentalInquiry, day: string) => {
  if (r.fullDay) return `${formatDay(day)}, full day (${FULL_DAY_HOURS})`
  const from = formatTime(r.bookedStart ?? '')
  const to = formatTime(r.bookedEnd ?? '')
  return `${formatDay(day)}${from && to ? `, ${from} to ${to}` : ''}`
}

export function checkerEmail(r: RentalInquiry, day: string, checker: Pick<User, 'name'>) {
  const type = eventTypes.find((t) => t.value === r.eventType)?.label ?? 'event'
  const month = monthOf(day)
  return {
    subject: `Hall check today: ${type.toLowerCase()} on ${formatDay(day)}`,
    text: [
      greeting(checker.name ?? ''),
      '',
      `There was a ${type.toLowerCase()} at the hall yesterday, ${whenHeld(r, day)}.${month ? ` You're the hall checker for ${monthLabel(month)}.` : ''}`,
      '',
      'Please check the hall today, then record how it was left (Good, Fair or Bad, with any notes) in step 6, Check the hall, of the rental:',
      rentalLink(r.id),
      '',
      'The deposit goes back only once you’ve said it’s OK.',
      '',
      `You get this email because "Email me the day after each event I’m checking" is ticked on your account. To stop them, untick it at ${siteUrl().replace(/\/$/, '')}/admin/account`,
    ].join('\n'),
  }
}

export function noCheckerEmail(r: RentalInquiry, day: string) {
  const type = eventTypes.find((t) => t.value === r.eventType)?.label ?? 'event'
  const month = monthOf(day)
  return {
    subject: `No hall checker for yesterday's ${type.toLowerCase()}`,
    text: [
      `There was a ${type.toLowerCase()} at the hall yesterday, ${whenHeld(r, day)}, but no hall checker is on duty for ${month ? monthLabel(month) : 'that month'}.`,
      '',
      'Please arrange for someone to check the hall, and record it in step 6 of the rental:',
      rentalLink(r.id),
      '',
      'Choose a checker for each month under Board → Hall checker duty.',
    ].join('\n'),
  }
}

export async function runDailyJob(payload: Payload, today: string) {
  const result = { movedToAfter: 0, checkersEmailed: 0, noChecker: 0 }

  const moved = await payload.update({
    collection: 'rental-inquiries',
    where: {
      and: [
        { status: { equals: 'confirmed' } },
        { bookedDate: { less_than: `${today}T00:00:00.000Z` } },
      ],
    },
    data: { status: 'after' },
    depth: 0,
    overrideAccess: true,
  })
  result.movedToAfter = moved.docs.length

  const yesterday = dayBefore(today)
  const { docs } = await payload.find({
    collection: 'rental-inquiries',
    where: {
      and: [
        { status: { in: ['confirmed', 'after', 'closed'] } },
        { bookedDate: { greater_than_equal: `${yesterday}T00:00:00.000Z` } },
        { bookedDate: { less_than: `${today}T00:00:00.000Z` } },
      ],
    },
    depth: 0,
    limit: 50,
    overrideAccess: true,
  })
  if (docs.length === 0) return result

  const duty = await payload.findGlobal({ slug: 'hall-checker-duty', depth: 0, overrideAccess: true })
  for (const r of docs) {
    const wf = readWorkflow(r.workflow)
    if (wf.checkerNotified || wf.hallCheck?.condition) continue
    const checkerId = readHandlers(r.stepHandlers).check ?? checkerOnDuty(duty, yesterday)
    let checker: User | null = null
    if (checkerId) {
      try {
        checker = await payload.findByID({
          collection: 'users',
          id: checkerId,
          depth: 0,
          overrideAccess: true,
        })
      } catch {
        checker = null
      }
    }

    if (checker) {
      if (checker.dayAfterEmail !== false && checker.email) {
        const sent = await sendMail({ to: checker.email, ...checkerEmail(r, yesterday, checker) })
        if (sent) result.checkersEmailed++
      }
    } else {
      const to = await schedulerEmails(payload)
      if (to.length) await sendMail({ to, ...noCheckerEmail(r, yesterday) })
      result.noChecker++
    }

    await payload.update({
      collection: 'rental-inquiries',
      id: r.id,
      data: { workflow: { ...wf, checkerNotified: new Date().toISOString() } },
      depth: 0,
      overrideAccess: true,
    })
  }
  return result
}
