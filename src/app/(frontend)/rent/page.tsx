import type { Metadata } from 'next'
import Link from 'next/link'

import { PageIntro } from '@/components/PageIntro'
import { getPage, pageMetadata } from '@/lib/pages'
import { getClient, getSettings } from '@/lib/payload'
import { PA_VIDEO_TEXT } from '@/lib/paVideo'
import { FULL_DAY_HOURS } from '@/lib/rentalTimes'

export const generateMetadata = (): Promise<Metadata> =>
  pageMetadata('rent', {
    title: 'Rent the Hall',
    description: 'Rates, policies, and common questions about renting the Montague Common Hall.',
  })

export default async function RentPage() {
  const payload = await getClient()
  const [page, rentals, settings] = await Promise.all([
    getPage('rent'),
    payload.findGlobal({ slug: 'rentals', depth: 1 }),
    getSettings(),
  ])

  return (
    <>
      <section className="section">
        <PageIntro
          page={page}
          fallbackTitle="Rent the Hall"
          fallbackImage={{
            src: '/images/hall-front.jpg',
            alt: 'Front of the Montague Common Hall with its gothic windows',
          }}
        />
      </section>

      <section className="band band-blush">
        <div className="container">
          <h2>Rates</h2>
          <div className="rate-grid">
            <div className="rate-card">
              <h3>By the hour</h3>
              <p className="rate-price">
                <span className="num">${rentals.hourlyRate}</span>/hour
                <span className="rate-sub">for up to {rentals.hourlyLimit} hours</span>
              </p>
            </div>
            <div className="rate-card">
              <h3>Full day</h3>
              <p className="rate-price">
                <span className="num">${rentals.dayRate}</span>/day
                <span className="rate-sub">
                  for more than {rentals.hourlyLimit} hours, or the whole day ({FULL_DAY_HOURS})
                </span>
              </p>
            </div>
          </div>
          {rentals.extras && rentals.extras.length > 0 && (
            <table className="extras">
              <caption>Other charges</caption>
              <tbody>
                {rentals.extras.map((x) => (
                  <tr key={x.id}>
                    <th scope="row">{x.item}</th>
                    <td>{x.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {rentals.rateNotes && rentals.rateNotes.length > 0 && (
            <ul className="tick-list">
              {rentals.rateNotes.map((n) => (
                <li key={n.id}>{n.text}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* The form was here until December 2026, so old links to /rent#request find its button. */}
      <section className="section band-sage-light" id="request">
        <div className="container narrow">
          <h2>Ready to get started?</h2>
          <p>
            Tell us about your event and we&apos;ll get back to you. Questions first? Write to{' '}
            <a href={`mailto:${settings.email}`}>{settings.email}</a>.
          </p>
          <Link href="/request-a-date" className="button">
            Start a rental request
          </Link>
        </div>
      </section>

      <section className="section">
        <div className="container narrow">
          {rentals.faq && rentals.faq.length > 0 && (
            <>
              <h2 id="faq">Frequently asked questions</h2>
              <div className="faq">
                {rentals.faq.map((q) => (
                  <details key={q.id}>
                    <summary>{q.question}</summary>
                    <p>{q.answer}</p>
                  </details>
                ))}
              </div>
            </>
          )}
          {rentals.documents && rentals.documents.length > 0 && (
            <>
              <h3>Documents</h3>
              <ul className="doc-list">
                {rentals.documents.map((d) =>
                  typeof d.file === 'object' && d.file?.url ? (
                    <li key={d.id}>
                      <a href={d.file.url}>{d.label}</a> <span className="small">(PDF)</span>
                    </li>
                  ) : null,
                )}
              </ul>
            </>
          )}
          <h3 id="pa-system">Using the PA system</h3>
          <p>{rentals.paVideoText || PA_VIDEO_TEXT}</p>
          <p>
            {rentals.paVideoUrl ? (
              <a href={rentals.paVideoUrl}>Watch the PA system video</a>
            ) : (
              <em>Video coming soon.</em>
            )}
          </p>
        </div>
      </section>
    </>
  )
}
