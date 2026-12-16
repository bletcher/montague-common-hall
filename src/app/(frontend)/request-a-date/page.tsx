import type { Metadata } from 'next'
import Link from 'next/link'

import { RentalInquiryForm } from '@/components/Forms'
import { PageIntro } from '@/components/PageIntro'
import { getPage, pageMetadata } from '@/lib/pages'
import { getClient, getSettings } from '@/lib/payload'
import { alcoholPolicy, attendanceLimit } from '@/lib/rentalRules'
import { turnstileSiteKey } from '@/lib/turnstile'

export const generateMetadata = (): Promise<Metadata> =>
  pageMetadata('request-a-date', {
    title: 'Request a date',
    description: 'Ask to rent the Montague Common Hall for your event.',
  })

export default async function RequestPage() {
  const payload = await getClient()
  const [page, rentals, settings] = await Promise.all([
    getPage('request-a-date'),
    payload.findGlobal({ slug: 'rentals', depth: 0 }),
    getSettings(),
  ])

  return (
    <section className="section band-sage-light request-page">
      <div className="container narrow">
        <PageIntro page={page} fallbackTitle="Request a date" bare>
          <p>
            Questions first? See the <Link href="/rent">rates and FAQs</Link>, or write to{' '}
            <a href={`mailto:${settings.email}`}>{settings.email}</a>.
          </p>
        </PageIntro>
        <RentalInquiryForm
          siteKey={turnstileSiteKey()}
          email={settings.email}
          rates={{
            hourlyRate: rentals.hourlyRate,
            hourlyLimit: rentals.hourlyLimit,
            dayRate: rentals.dayRate,
            extras: rentals.extras,
          }}
          maxAttendance={attendanceLimit(settings.maxAttendance)}
          alcoholPolicy={alcoholPolicy(settings.alcoholPolicy)}
        />
      </div>
    </section>
  )
}
