/**
 * What the site does by itself each morning (a Cloudflare Cron Trigger: see custom-worker.ts):
 * - moves confirmed rentals whose date has passed to "After the event";
 * - emails the hall checkers for each event held yesterday (step 7's Handled by, or everyone on
 *   duty that month), with a link to the rental, or tells the schedulers if no one is on duty.
 * Each rental's checker is emailed once (workflow.checkerNotified).
 */
import type { Payload } from 'payload'

import { dayBefore, monthLabel, monthOf, rentalCheckers, type Duty } from './checkerDuty'
import { formatDay, formatTime, greeting } from './confirmations'
import { sendMail } from './email'
import { eventTypes } from './options'
import { siteUrl } from './passwordReset'
import { readHandlers } from './rentalSteps'
import { FULL_DAY_HOURS } from './rentalTimes'
import { readWorkflow } from './rentalWorkflow'
import { schedulerEmails } from './schedulers'
import type { RentalInquiry, User } from '../payload-types'

const rentalLink = (id: number) =>
  `${siteUrl().replace(/\/$/, '')}/admin/collections/rental-inquiries/${id}`

const whenHeld = (r: RentalInquiry, day: string) => {
  if (r.fullDay) return `${formatDay(day)}, full day (${FULL_DAY_HOURS})`
  const from = formatTime(r.bookedStart ?? '')
  const to = formatTime(r.bookedEnd ?? '')
  return `${formatDay(day)}${from && to ? `, ${from} to ${to}` : ''}`
}

/** "a dance, Winter Contra," or "a dance" for an older rental with no title. */
const what = (r: RentalInquiry, type: string) =>
  `a ${type.toLowerCase()}${r.eventTitle?.trim() ? `, ${r.eventTitle.trim()},` : ''}`

export function checkerEmail(
  r: RentalInquiry,
  day: string,
  checker: Pick<User, 'name'>,
  /** The other checkers emailed about the same event, by name. */
  others: string[] = [],
) {
  const type = eventTypes.find((t) => t.value === r.eventType)?.label ?? 'event'
  const month = monthOf(day)
  return {
    subject: `Hall check today: ${r.eventTitle?.trim() || type.toLowerCase()} on ${formatDay(day)}`,
    text: [
      greeting(checker.name ?? ''),
      '',
      `There was ${what(r, type)} at the hall yesterday, ${whenHeld(r, day)}.${month ? ` You're on hall checker duty for ${monthLabel(month)}.` : ''}`,
      ...(others.length
        ? [
            '',
            `${others.join(' and ')} ${others.length > 1 ? 'are' : 'is'} on duty too. Only one of you needs to check.`,
          ]
        : []),
      '',
      'Please check the hall today, then record how it was left (Good, Fair or Bad, with any notes) in step 7 of the rental, Check the hall and settle the deposit:',
      rentalLink(r.id),
      '',
      'The deposit is settled once you’ve recorded the check.',
      '',
      `You get this email because "When I’m on hall checker duty, email me the morning after each event" is ticked on your account. To stop them, untick it at ${siteUrl().replace(/\/$/, '')}/admin/account`,
    ].join('\n'),
  }
}

export function noCheckerEmail(r: RentalInquiry, day: string) {
  const type = eventTypes.find((t) => t.value === r.eventType)?.label ?? 'event'
  const month = monthOf(day)
  return {
    subject: `No hall checker for yesterday's ${r.eventTitle?.trim() || type.toLowerCase()}`,
    text: [
      `There was ${what(r, type)} at the hall yesterday, ${whenHeld(r, day)}, but no hall checker is on duty for ${month ? monthLabel(month) : 'that month'}.`,
      '',
      'Please arrange for someone to check the hall, and record it in step 7 of the rental:',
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

  const duty = (await payload.findGlobal({
    slug: 'hall-checker-duty',
    depth: 0,
    overrideAccess: true,
  })) as Duty
  for (const r of docs) {
    const wf = readWorkflow(r.workflow)
    if (wf.checkerNotified || wf.hallCheck?.condition) continue
    const ids = rentalCheckers(readHandlers(r.stepHandlers), duty, yesterday)
    const checkers: User[] = ids.length
      ? (
          await payload.find({
            collection: 'users',
            where: { id: { in: ids } },
            depth: 0,
            limit: ids.length,
            overrideAccess: true,
          })
        ).docs
      : []

    if (checkers.length) {
      const nameOf = (u: User) => u.name || u.email
      for (const checker of checkers) {
        if (checker.dayAfterEmail === false || !checker.email) continue
        const others = checkers.filter((u) => u.id !== checker.id).map(nameOf)
        const sent = await sendMail({
          to: checker.email,
          ...checkerEmail(r, yesterday, checker, others),
        })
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
