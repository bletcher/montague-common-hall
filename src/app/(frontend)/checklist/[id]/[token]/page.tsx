import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { RenterChecklistForm } from '@/components/RenterChecklistForm'
import { formatDay } from '@/lib/confirmations'
import { eventTypes } from '@/lib/options'
import { getClient } from '@/lib/payload'
import { ANSWERS, checklistItems, checklistOpen } from '@/lib/renterChecklist'
import { hallToday } from '@/lib/rentalsPanel'
import { readWorkflow } from '@/lib/rentalWorkflow'
import { checklistTokenOk } from '@/lib/signedLinks'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Renter checklist',
  robots: { index: false, follow: false },
}

/**
 * A renter's checklist for their event, from the private link in our emails. The link carries a
 * token made from the rental and the site's secret, so only the renter has it.
 */
export default async function ChecklistPage({
  params,
}: {
  params: Promise<{ id: string; token: string }>
}) {
  const { id: rawId, token } = await params
  const id = Number(rawId)
  if (!Number.isInteger(id) || id <= 0 || !checklistTokenOk(id, token)) notFound()

  const payload = await getClient()
  const rental = await payload
    .findByID({ collection: 'rental-inquiries', id, depth: 0, overrideAccess: true })
    .catch((): null => null)
  if (!rental) notFound()

  const day = (rental.bookedDate || rental.preferredDate || '').slice(0, 10)
  const type = eventTypes.find((t) => t.value === rental.eventType)?.label ?? 'Event'
  const { docs } = await payload.find({
    collection: 'renter-checklists',
    where: { rental: { equals: id } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const sent = docs[0]
  const rates = await payload.findGlobal({ slug: 'rentals', depth: 0, overrideAccess: true })
  const items = checklistItems(rates.checklist, readWorkflow(rental.workflow).access)
  const open = checklistOpen(rental.status ?? 'new', day, hallToday())
  const answerLabel = (a: string) => ANSWERS.find((x) => x.value === a)?.label ?? a

  return (
    <section className="section">
      <div className="container narrow">
        <h1>Renter checklist</h1>
        <p className="lede">
          {type} on {formatDay(day)}
        </p>

        {sent ? (
          <div className="form-done" role="status">
            <h3>Thank you, we have your checklist.</h3>
            <p>
              {sent.name} sent it on{' '}
              {new Date(sent.submittedAt).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                timeZone: 'America/New_York',
              })}
              . A board member checks the hall after each event; once that’s done, we settle your
              deposit.
            </p>
            <ul className="cl-sent">
              {(sent.items ?? []).map((item, i) => (
                <li key={item.id ?? i}>
                  <strong>{answerLabel(item.answer)}:</strong> {item.text}
                </li>
              ))}
            </ul>
            {sent.notes && (
              <p>
                <strong>You told us:</strong> {sent.notes}
              </p>
            )}
          </div>
        ) : open === 'closed' ? (
          <p>This checklist is closed. If something needs saying, please email us.</p>
        ) : (
          <>
            <p>
              The Montague Common Hall is looked after by volunteers. Thank you for leaving it as
              clean as you found it, or cleaner, for the next renter.
            </p>
            <p>
              Before you leave, go through each item and mark it <strong>Done</strong>, or{' '}
              <strong>Doesn’t apply</strong> if it didn’t apply to your event, then send the
              checklist. Your phone is fine.
            </p>
            {open === 'early' && (
              <p className="form-note">
                You can read it now and send it from the day of your event ({formatDay(day)}).
              </p>
            )}
            <RenterChecklistForm
              rental={id}
              token={token}
              items={items}
              name={rental.name}
              canSend={open === 'open'}
            />
          </>
        )}
        <p className="form-note">
          34 Main Street, Montague Center. Questions? Email{' '}
          <a href="mailto:info@montaguecommonhall.org">info@montaguecommonhall.org</a>.
        </p>
      </div>
    </section>
  )
}
