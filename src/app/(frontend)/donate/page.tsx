import type { Metadata } from 'next'
import Script from 'next/script'
import { createElement } from 'react'

import { CampaignProgress } from '@/components/CampaignProgress'
import { PageIntro } from '@/components/PageIntro'
import { RichText } from '@/components/RichText'
import { getPage, pageMetadata } from '@/lib/pages'
import { getClient, getSettings } from '@/lib/payload'
import type { SiteSetting } from '@/payload-types'

export const generateMetadata = (): Promise<Metadata> =>
  pageMetadata('donate', {
    title: 'Donate',
    description:
      'Support the Montague Common Hall with a one-time gift or a monthly sustaining membership. All gifts are tax-deductible.',
  })

type Option = NonNullable<SiteSetting['oneTime']>

/**
 * One of the two ways to give. With a Givebutter button widget ID (and the account ID) the button
 * is Givebutter's own, opening its checkout in a pop-up; otherwise it is a plain link to the
 * campaign page.
 */
function GiveOption({
  option,
  link,
  widgets,
}: {
  option: Option
  link?: string | null
  widgets: boolean
}) {
  const widget = widgets && option.widgetId
  return (
    <div className="give-option">
      <h2>{option.heading}</h2>
      {option.text && <p>{option.text}</p>}
      {option.note && <p className="small">{option.note}</p>}
      <div className="give-action">
        {widget ? (
          <>
            {createElement('givebutter-widget', { id: option.widgetId, align: 'center' })}
            {link && (
              <p className="small">
                Trouble with the form? <a href={link}>Give on Givebutter directly</a>.
              </p>
            )}
          </>
        ) : (
          link && (
            <a href={link} className="button give-button">
              {option.buttonLabel || 'Donate'}
            </a>
          )
        )}
      </div>
    </div>
  )
}

export default async function DonatePage() {
  const payload = await getClient()
  const [page, settings, home] = await Promise.all([
    getPage('donate'),
    getSettings(),
    payload.findGlobal({ slug: 'home', depth: 0 }),
  ])
  const goal = home.campaignOn ? (home.campaignGoal ?? 0) : 0

  const oneTime = settings.oneTime ?? {}
  const monthly = settings.monthly ?? {}
  // Until there is a separate monthly campaign, the monthly button uses the one-time campaign,
  // whose form also offers monthly giving.
  const monthlyLink = monthly.link || oneTime.link
  const widgets = Boolean(settings.givebutterAccountId && (oneTime.widgetId || monthly.widgetId))
  const online = Boolean(oneTime.link || monthly.link || widgets)

  return (
    <section className="section">
      <PageIntro
        page={page ? { ...page, content: null } : null}
        fallbackTitle="Donate"
        fallbackImage={{
          src: '/images/donation-box.jpg',
          alt: 'The yellow donation box at the Hall, stenciled "Donate here"',
        }}
      >
        <CampaignProgress
          raised={home.campaignRaised ?? 0}
          goal={goal}
          heading={home.campaignHeading || 'Fundraising campaign'}
        />
      </PageIntro>

      <div className="container">
        {widgets && (
          <Script
            src={`https://widgets.givebutter.com/latest.umd.cjs?acct=${encodeURIComponent(settings.givebutterAccountId!)}`}
            strategy="afterInteractive"
          />
        )}
        {online ? (
          <div className="give-options">
            <GiveOption option={monthly} link={monthlyLink} widgets={widgets} />
            <GiveOption option={oneTime} link={oneTime.link} widgets={widgets} />
            {settings.tipNote && <p className="give-tip">{settings.tipNote}</p>}
          </div>
        ) : (
          <p className="notice">
            Online giving is being set up. In the meantime, please mail a check to{' '}
            {settings.mailingAddress}, or write to{' '}
            <a href={`mailto:${settings.email}`}>{settings.email}</a>.
          </p>
        )}
        {page?.content && (
          <div className="prose give-after">
            <RichText data={page.content} />
          </div>
        )}
      </div>
    </section>
  )
}
