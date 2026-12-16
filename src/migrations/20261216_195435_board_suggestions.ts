import { MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'

import { capitalizeHall } from '../lib/hallName'
import { GUIDE_SECTIONS } from '../lib/userGuide/sections'
import { updateGuideSections } from '../lib/userGuide/update'

/** Visitors' and renters' text. Not the old newsletters, which stay as they were sent. */
const TEXT: [table: string, columns: string[], where?: string][] = [
  ['pages', ['summary', 'content']],
  // The copy the editor opens. Earlier versions are left as they were.
  ['_pages_v', ['version_summary', 'version_content'], 'latest = 1'],
  ['home', ['hero_text', 'campaign_heading', 'campaign_text', 'campaign_recognition']],
  ['home_spaces', ['text']],
  ['home_campaign_projects', ['item']],
  ['rentals_faq', ['question', 'answer']],
  ['rentals_rate_notes', ['text']],
  ['rentals_checklist', ['text']],
  [
    'site_settings',
    ['one_time_text', 'one_time_note', 'monthly_text', 'monthly_note', 'alcohol_policy'],
  ],
  ['site_settings', ['announcement_text']],
  [
    'rental_emails',
    ['received', 'available', 'taken', 'paperwork', 'before', 'thanks'].flatMap((email) => [
      `${email}_subject`,
      `${email}_body`,
    ]),
  ],
  ['media', ['alt']],
]

type Node = { type: string; fields?: { url?: string }; children?: Node[] }

/**
 * The board's suggestions of December 2026: one hourly rate all year ($50, or $300 for more than 6
 * hours), a place for the PA system video, a note about Givebutter's tip, "the Hall" capitalized,
 * and a link to the FAQs on the Contact page.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // The old summer and winter rates stay in rentals_seasons, unused.
  await db.run(sql`ALTER TABLE \`rentals\` ADD \`hourly_rate\` numeric DEFAULT 50 NOT NULL;`)
  await db.run(sql`ALTER TABLE \`rentals\` ADD \`hourly_limit\` numeric DEFAULT 6 NOT NULL;`)
  await db.run(sql`ALTER TABLE \`rentals\` ADD \`day_rate\` numeric DEFAULT 300 NOT NULL;`)
  await db.run(sql`ALTER TABLE \`rentals\` ADD \`pa_video_url\` text;`)
  await db.run(
    sql`ALTER TABLE \`rentals\` ADD \`pa_video_text\` text DEFAULT 'A short video shows how to use the Hall’s PA system. If you’ll be using it, please watch the video before your event.';`,
  )
  await db.run(
    sql`ALTER TABLE \`site_settings\` ADD \`tip_note\` text DEFAULT 'About the tip: Givebutter, the service that handles our online donations, suggests adding a tip when you check out. The tip goes to Givebutter, not to the Hall, and it’s optional. You can change it or remove it before you pay.';`,
  )

  let capitalized = 0
  for (const [table, columns, where] of TEXT) {
    for (const column of columns) {
      const t = sql.identifier(table)
      const c = sql.identifier(column)
      const rows = await db.all<{ id: number | string; text: string }>(
        sql`SELECT id, ${c} AS text FROM ${t} WHERE ${c} LIKE '%hall%' AND ${sql.raw(where ?? '1')}`,
      )
      for (const row of rows) {
        const text = capitalizeHall(row.text)
        if (text === row.text) continue
        await db.run(sql`UPDATE ${t} SET ${c} = ${text} WHERE id = ${row.id}`)
        capitalized++
      }
    }
  }
  payload.logger.info(`Capitalized "the Hall" in ${capitalized} places`)

  // "Heat included" was a note on the winter rate.
  const rentals = await payload.findGlobal({ slug: 'rentals', depth: 0, req })
  const notes = rentals.rateNotes ?? []
  if (notes.length > 0 && !notes.some((n) => /\bheat\b/i.test(n.text))) {
    await payload.updateGlobal({
      slug: 'rentals',
      data: { rateNotes: [...notes, { text: 'Heat is included.' }] },
      depth: 0,
      req,
    })
  }

  const contact = (
    await payload.find({
      collection: 'pages',
      where: { slug: { equals: 'contact' } },
      limit: 1,
      depth: 0,
      req,
    })
  ).docs[0]
  if (contact && !JSON.stringify(contact.content ?? {}).includes('/rent#faq')) {
    const text = (words: string) => ({
      type: 'text',
      text: words,
      format: 0,
      style: '',
      mode: 'normal',
      detail: 0,
      version: 1,
    })
    const block = { format: '', indent: 0, direction: 'ltr' }
    const note = {
      ...block,
      type: 'paragraph',
      version: 1,
      textFormat: 0,
      textStyle: '',
      children: [
        text('Have a question? '),
        {
          ...block,
          type: 'link',
          version: 3,
          fields: { linkType: 'custom', url: '/rent#faq', newTab: false },
          children: [text('Check out our FAQs')],
        },
        text(
          ' first. They cover how many people the Hall holds, food and drink, music, deposits and more.',
        ),
      ],
    }
    const root = contact.content?.root ?? {
      ...block,
      type: 'root',
      version: 1,
      children: [] as Node[],
    }
    await payload.update({
      collection: 'pages',
      id: contact.id,
      data: {
        content: { root: { ...root, children: [...(root.children as Node[]), note] } } as never,
        _status: 'published',
      },
      req,
    })
  }

  await updateGuideSections(
    payload,
    GUIDE_SECTIONS.filter((s) => ['rentals-rent', 'donations'].includes(s.key)),
    req,
  )
}

export async function down(): Promise<void> {}
