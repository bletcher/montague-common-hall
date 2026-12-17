import { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'

import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

const TEXT = `## What we collect

- **When you ask to rent the Hall**: your name, email address, phone number and the details of your event. As the rental goes ahead, we also keep a record of your paperwork, your payments and your checklist.
- **When you write to us from the Contact page**: your name, email address and message, and your phone number if you give it.
- **When you sign up for news**: your email address, and your name if you give it.

We never see or keep your card details. Online rent payments are handled by Zeffy and donations by Givebutter.

## How we use it

We use it to answer you, to arrange your rental, and to send you news if you asked for it. We don't sell it, or give it to anyone for advertising.

## What is public

If your event is open to the public, its title, its times, and what you write for our calendar and tickets appear on our public calendar. A private event is listed only as "Private event", with its times.

## Who can see it

The Hall's board members, and the volunteers who look after this website. We also rely on a few services to run the Hall:

- **Cloudflare** runs this website, sends its emails, and checks that our forms are filled in by people rather than spam programs. To do that, it looks at things like your browser and internet address.
- **Google** runs our email and calendar.
- **Givebutter** handles donations and sends our newsletter.
- **Zeffy** handles rent paid online.

Each has a privacy policy of its own.

## Cookies and tracking

We don't use advertising or tracking cookies, and we don't track who visits. Other websites we link to, including the pages for donating and paying rent, may use their own cookies.

## Changing or removing your information

To stop getting our news, use the unsubscribe link in any newsletter. To see, correct or remove what we have about you, write to [info@montaguecommonhall.org](mailto:info@montaguecommonhall.org). We may need to keep some records, such as payments, for our accounts, and copies can stay in our backups after we remove something.

Last updated December 2026.`

/** Adds the Privacy page, linked from the footer and the forms, and updates the User's guide. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const { totalDocs } = await payload.count({
    collection: 'pages',
    where: { slug: { equals: 'privacy' } },
    req,
  })
  if (!totalDocs) {
    const editorConfig = await editorConfigFactory.default({ config: payload.config })
    await payload.create({
      collection: 'pages',
      data: {
        title: 'Privacy',
        slug: 'privacy',
        summary:
          'What we collect on this website, what we do with it, and how to have it corrected or removed.',
        content: convertMarkdownToLexical({ editorConfig, markdown: TEXT }) as never,
        _status: 'published',
      },
      req,
    })
  }

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => s.key === 'pages'),
    req,
  )
}

export async function down(): Promise<void> {}
