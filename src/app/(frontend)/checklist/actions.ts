'use server'

import { formatDay } from '@/lib/confirmations'
import { sendMail } from '@/lib/email'
import { eventTypes } from '@/lib/options'
import { getClient } from '@/lib/payload'
import { siteUrl } from '@/lib/passwordReset'
import { checklistItems, checklistOpen, type Answer } from '@/lib/renterChecklist'
import { hallToday } from '@/lib/rentalsPanel'
import { readWorkflow } from '@/lib/rentalWorkflow'
import { schedulerEmails } from '@/lib/schedulers'
import { checklistTokenOk } from '@/lib/signedLinks'

import type { FormState } from '../actions'

/**
 * The renter's checklist, sent from their private link. The link's token is checked again here,
 * so nobody else can send one; each rental takes one checklist.
 */
export async function submitChecklist(_prev: FormState, form: FormData): Promise<FormState> {
  const id = Number(form.get('rental'))
  if (!Number.isInteger(id) || id <= 0 || !checklistTokenOk(id, form.get('token'))) {
    return { status: 'error', message: 'This checklist link doesn’t work. Please use the link in our email.' }
  }
  const payload = await getClient()
  const rental = await payload
    .findByID({ collection: 'rental-inquiries', id, depth: 0, overrideAccess: true })
    .catch((): null => null)
  if (!rental) return { status: 'error', message: 'This checklist link doesn’t work.' }

  const day = (rental.bookedDate || rental.preferredDate || '').slice(0, 10)
  const open = checklistOpen(rental.status ?? 'new', day, hallToday())
  if (open !== 'open') {
    return {
      status: 'error',
      message:
        open === 'early'
          ? 'You can send the checklist from the day of your event.'
          : 'This checklist is closed. Please email us if something needs saying.',
    }
  }
  const { totalDocs } = await payload.count({
    collection: 'renter-checklists',
    where: { rental: { equals: id } },
    overrideAccess: true,
  })
  if (totalDocs > 0) return { status: 'sent' }

  const rates = await payload.findGlobal({ slug: 'rentals', depth: 0, overrideAccess: true })
  const wf = readWorkflow(rental.workflow)
  const items = checklistItems(rates.checklist, wf.access)
  if (Number(form.get('count')) !== items.length) {
    return {
      status: 'error',
      message: 'The checklist has changed since you opened it. Please reload the page.',
    }
  }
  const answers = items.map((_, i) => form.get(`item-${i}`))
  if (answers.some((a) => a !== 'done' && a !== 'na')) {
    return { status: 'error', message: 'Please mark every item Done or Doesn’t apply.' }
  }
  const name = String(form.get('name') ?? '').trim().slice(0, 120)
  if (!name) return { status: 'error', message: 'Please give your name.' }
  const notes = String(form.get('notes') ?? '').trim().slice(0, 3000)

  await payload.create({
    collection: 'renter-checklists',
    data: {
      rental: id,
      name,
      submittedAt: new Date().toISOString(),
      items: items.map((text, i) => ({ text, answer: answers[i] as Answer })),
      notes,
    },
    overrideAccess: true,
  })
  await payload.update({
    collection: 'rental-inquiries',
    id,
    data: { checklistReturned: true },
    depth: 0,
    overrideAccess: true,
  })

  const type = eventTypes.find((t) => t.value === rental.eventType)?.label ?? 'Event'
  const skipped = items.filter((_, i) => answers[i] === 'na')
  await sendMail({
    to: await schedulerEmails(payload),
    subject: `Checklist in: ${type.toLowerCase()} on ${formatDay(day)}`,
    text: [
      `${name} filled in the renter checklist for the ${type.toLowerCase()} on ${formatDay(day)}.`,
      '',
      notes ? `Anything broken or needing attention:\n${notes}` : 'Nothing broken or needing attention.',
      ...(skipped.length ? ['', 'Marked “Doesn’t apply”:', ...skipped.map((t) => `- ${t}`)] : []),
      '',
      `The rental: ${siteUrl().replace(/\/$/, '')}/admin/collections/rental-inquiries/${id}`,
    ].join('\n'),
  })
  return { status: 'sent' }
}
